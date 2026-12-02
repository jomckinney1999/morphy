import { baseName, extOf, FriendlyError, type Converter, type Output } from "./types";

type Row = Record<string, unknown>;
/** Every data format is read into named sheets of rows, then written back out. */
type Book = { sheets: { name: string; rows: Row[] }[] };

/** RFC 4180: quoted fields, doubled quotes, newlines inside quotes. */
export function parseDelimited(text: string, delim: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let field = "";
  let quoted = false;
  if (text.charCodeAt(0) === 0xfeff) text = text.slice(1); // Excel's BOM
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (quoted) {
      if (c === '"') {
        if (text[i + 1] === '"') { field += '"'; i++; }
        else quoted = false;
      } else field += c;
    } else if (c === '"' && field === "") quoted = true;
    else if (c === delim) { row.push(field); field = ""; }
    else if (c === "\n" || c === "\r") {
      if (c === "\r" && text[i + 1] === "\n") i++;
      row.push(field); rows.push(row); row = []; field = "";
    } else field += c;
  }
  if (field !== "" || row.length) { row.push(field); rows.push(row); }
  return rows.filter((r) => !(r.length === 1 && r[0] === ""));
}

function rowsFromTable(table: string[][]): Row[] {
  const [head, ...body] = table;
  if (!head) return [];
  const keys = head.map((h, i) => h.trim() || `column_${i + 1}`);
  return body.map((r) => Object.fromEntries(keys.map((k, i) => [k, typed(r[i] ?? "")])));
}

/** "42" → 42 and "true" → true, so JSON comes out with real types. Leading zeros stay text (zip codes). */
function typed(s: string): unknown {
  if (s === "") return null;
  if (/^-?(0|[1-9]\d*)(\.\d+)?([eE][+-]?\d+)?$/.test(s) && s.length < 16) return Number(s);
  if (s === "true" || s === "false") return s === "true";
  return s;
}

function cell(v: unknown): string {
  if (v === null || v === undefined) return "";
  if (v instanceof Date) return v.toISOString();
  if (typeof v === "object") return JSON.stringify(v);
  return String(v);
}

function columns(rows: Row[]): string[] {
  const seen = new Set<string>();
  for (const r of rows) for (const k of Object.keys(r)) seen.add(k);
  return [...seen];
}

function writeDelimited(rows: Row[], delim: string): string {
  const cols = columns(rows);
  const esc = (s: string) =>
    s.includes(delim) || s.includes('"') || s.includes("\n") || s.includes("\r") ? `"${s.replace(/"/g, '""')}"` : s;
  return [cols.map(esc).join(delim), ...rows.map((r) => cols.map((c) => esc(cell(r[c]))).join(delim))].join("\r\n") + "\r\n";
}

/** JSON or YAML: an array of objects is one sheet; an object of arrays is several. */
function bookFromValue(value: unknown): Book {
  const asRows = (v: unknown): Row[] | null =>
    Array.isArray(v) ? v.map((x) => (x && typeof x === "object" && !Array.isArray(x) ? (x as Row) : { value: x })) : null;
  const direct = asRows(value);
  if (direct) return { sheets: [{ name: "Sheet1", rows: direct }] };
  if (value && typeof value === "object") {
    const entries = Object.entries(value as Row);
    if (entries.length && entries.every(([, v]) => Array.isArray(v))) {
      return { sheets: entries.map(([name, v]) => ({ name, rows: asRows(v)! })) };
    }
    return { sheets: [{ name: "Sheet1", rows: [value as Row] }] };
  }
  throw new FriendlyError("There's no table in this file to convert: it's a single value.");
}

async function read(file: File): Promise<Book> {
  const ext = extOf(file.name);
  if (ext === "xlsx") {
    const ExcelJS = (await import("exceljs")).default;
    const wb = new ExcelJS.Workbook();
    await wb.xlsx.load(await file.arrayBuffer());
    return {
      sheets: wb.worksheets.map((ws) => {
        const table: string[][] = [];
        const raw: unknown[][] = [];
        ws.eachRow({ includeEmpty: false }, (row) => {
          const vals = (row.values as unknown[]).slice(1).map((v) => {
            if (v && typeof v === "object" && "result" in (v as object)) return (v as { result: unknown }).result;
            if (v && typeof v === "object" && "text" in (v as object)) return (v as { text: unknown }).text;
            if (v && typeof v === "object" && "richText" in (v as object))
              return (v as { richText: { text: string }[] }).richText.map((t) => t.text).join("");
            return v;
          });
          raw.push(vals);
          table.push(vals.map((x) => cell(x)));
        });
        const head = (table[0] ?? []).map((h, i) => h.trim() || `column_${i + 1}`);
        const rows = raw.slice(1).map((r) => Object.fromEntries(head.map((k, i) => [k, r[i] ?? null])));
        return { name: ws.name, rows };
      }),
    };
  }
  const text = await file.text();
  try {
    if (ext === "csv") return { sheets: [{ name: "Sheet1", rows: rowsFromTable(parseDelimited(text, ",")) }] };
    if (ext === "tsv") return { sheets: [{ name: "Sheet1", rows: rowsFromTable(parseDelimited(text, "\t")) }] };
    if (ext === "json") return bookFromValue(JSON.parse(text));
    if (ext === "yaml" || ext === "yml") {
      const yaml = await import("js-yaml");
      return bookFromValue(yaml.load(text));
    }
  } catch (e) {
    if (e instanceof FriendlyError) throw e;
    throw new FriendlyError(`This ${ext.toUpperCase()} file has a mistake in it, so it can't be read: ${(e as Error).message.split("\n")[0]}`);
  }
  throw new FriendlyError("Unknown data format.");
}

export function dataTo(target: "csv" | "tsv" | "json" | "yaml" | "xlsx"): Converter {
  return async (file, ctx) => {
    ctx.onStage("Reading the rows");
    const book = await read(file);
    const base = baseName(file.name);
    ctx.onStage("Writing it out");
    if (target === "xlsx") {
      const ExcelJS = (await import("exceljs")).default;
      const wb = new ExcelJS.Workbook();
      for (const s of book.sheets) {
        const ws = wb.addWorksheet(s.name.slice(0, 31) || "Sheet1");
        const cols = columns(s.rows);
        ws.addRow(cols).font = { bold: true };
        for (const r of s.rows) ws.addRow(cols.map((c) => (typeof r[c] === "object" && r[c] !== null ? cell(r[c]) : r[c])));
        ws.columns.forEach((c, i) => (c.width = Math.min(40, Math.max(10, (cols[i] ?? "").length + 2))));
      }
      const buf = await wb.xlsx.writeBuffer();
      return [{ name: `${base}.xlsx`, blob: new Blob([buf], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" }) }];
    }
    if (target === "json" || target === "yaml") {
      const value = book.sheets.length === 1 ? book.sheets[0].rows : Object.fromEntries(book.sheets.map((s) => [s.name, s.rows]));
      let text: string;
      if (target === "json") text = JSON.stringify(value, null, 2) + "\n";
      else text = (await import("js-yaml")).dump(value, { lineWidth: 120 });
      return [{ name: `${base}.${target}`, blob: new Blob([text], { type: target === "json" ? "application/json" : "text/yaml" }) }];
    }
    // CSV and TSV hold one table: a workbook with several sheets becomes one file per sheet.
    const delim = target === "csv" ? "," : "\t";
    const outs: Output[] = book.sheets.map((s) => ({
      name: book.sheets.length === 1 ? `${base}.${target}` : `${base} - ${s.name}.${target}`,
      blob: new Blob([writeDelimited(s.rows, delim)], { type: target === "csv" ? "text/csv" : "text/tab-separated-values" }),
    }));
    return outs;
  };
}
