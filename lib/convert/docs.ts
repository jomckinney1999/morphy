import { baseName, FriendlyError, throwIfAborted, type Converter, type Output } from "./types";

async function pdfjs() {
  const lib = await import("pdfjs-dist");
  lib.GlobalWorkerOptions.workerSrc = "/vendor/pdf.worker.min.mjs";
  return lib;
}

async function openPdf(file: File) {
  const lib = await pdfjs();
  try {
    return await lib.getDocument({ data: new Uint8Array(await file.arrayBuffer()) }).promise;
  } catch (e) {
    if ((e as Error).name === "PasswordException") {
      throw new FriendlyError("This PDF is password-protected. Open it, save a copy without the password, then try again.");
    }
    throw new FriendlyError("This PDF couldn't be opened. It may be damaged.");
  }
}

/** Every page as a picture, at twice PDF size so text stays sharp. */
export function pdfToImages(target: "png" | "jpg"): Converter {
  return async (file, ctx) => {
    const doc = await openPdf(file);
    const outs: Output[] = [];
    const pad = String(doc.numPages).length;
    for (let n = 1; n <= doc.numPages; n++) {
      throwIfAborted(ctx.signal);
      ctx.onStage(`Drawing page ${n} of ${doc.numPages}`);
      ctx.onProgress((n - 1) / doc.numPages);
      const page = await doc.getPage(n);
      const viewport = page.getViewport({ scale: 2 });
      const canvas = document.createElement("canvas");
      canvas.width = Math.floor(viewport.width);
      canvas.height = Math.floor(viewport.height);
      const g = canvas.getContext("2d")!;
      g.fillStyle = "#ffffff";
      g.fillRect(0, 0, canvas.width, canvas.height);
      await page.render({ canvas, canvasContext: g, viewport }).promise;
      const blob = await new Promise<Blob>((res, rej) =>
        canvas.toBlob((b) => (b ? res(b) : rej(new FriendlyError("Couldn't draw a page."))), target === "jpg" ? "image/jpeg" : "image/png", 0.92),
      );
      outs.push({ name: `${baseName(file.name)} - page ${String(n).padStart(pad, "0")}.${target}`, blob });
      page.cleanup();
    }
    await doc.cleanup();
    return outs;
  };
}

export const pdfToText: Converter = async (file, ctx) => {
  const doc = await openPdf(file);
  const parts: string[] = [];
  for (let n = 1; n <= doc.numPages; n++) {
    throwIfAborted(ctx.signal);
    ctx.onStage(`Reading page ${n} of ${doc.numPages}`);
    ctx.onProgress((n - 1) / doc.numPages);
    const page = await doc.getPage(n);
    const content = await page.getTextContent();
    let line = "";
    const lines: string[] = [];
    for (const item of content.items) {
      if (!("str" in item)) continue;
      line += item.str;
      if (item.hasEOL) { lines.push(line); line = ""; }
    }
    if (line) lines.push(line);
    parts.push(lines.join("\n"));
  }
  await doc.cleanup();
  const text = parts.join("\n\n\f\n\n").trim();
  if (!text) {
    throw new FriendlyError("This PDF has no text to pull out: its pages are pictures (a scan). Reading text from pictures (OCR) isn't something Morphy does yet.");
  }
  return [{ name: `${baseName(file.name)}.txt`, blob: new Blob([text + "\n"], { type: "text/plain" }) }];
};

const HTML_SHELL = (title: string, body: string) => `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${title.replace(/</g, "&lt;")}</title>
<style>
  body { max-width: 46rem; margin: 3rem auto; padding: 0 1.25rem; font: 17px/1.6 system-ui, sans-serif; color: #1d1b22; }
  img { max-width: 100%; } table { border-collapse: collapse; } td, th { border: 1px solid #ccc; padding: .3rem .6rem; }
  pre { background: #f4f2f7; padding: 1rem; overflow-x: auto; border-radius: 8px; } code { font-size: .92em; }
</style>
</head>
<body>
${body}
</body>
</html>
`;

export function docxTo(target: "html" | "txt"): Converter {
  return async (file, ctx) => {
    ctx.onStage("Opening the document");
    const mammoth = await import("mammoth");
    const arrayBuffer = await file.arrayBuffer();
    try {
      if (target === "txt") {
        const { value } = await mammoth.extractRawText({ arrayBuffer });
        return [{ name: `${baseName(file.name)}.txt`, blob: new Blob([value], { type: "text/plain" }) }];
      }
      const { value } = await mammoth.convertToHtml({ arrayBuffer });
      return [{ name: `${baseName(file.name)}.html`, blob: new Blob([HTML_SHELL(baseName(file.name), value)], { type: "text/html" }) }];
    } catch {
      throw new FriendlyError("This doesn't look like a Word document Morphy can read. Old .doc files (Word 97–2003) aren't supported, only .docx.");
    }
  };
}

export const markdownToHtml: Converter = async (file) => {
  const { marked } = await import("marked");
  const body = await marked.parse(await file.text());
  return [{ name: `${baseName(file.name)}.html`, blob: new Blob([HTML_SHELL(baseName(file.name), body)], { type: "text/html" }) }];
};

export const htmlToText: Converter = async (file) => {
  const doc = new DOMParser().parseFromString(await file.text(), "text/html");
  doc.querySelectorAll("script, style, noscript").forEach((n) => n.remove());
  const text = (doc.body?.innerText ?? doc.body?.textContent ?? "").replace(/\n{3,}/g, "\n\n").trim();
  return [{ name: `${baseName(file.name)}.txt`, blob: new Blob([text + "\n"], { type: "text/plain" }) }];
};

/** Plain text laid out on A4 pages. */
export const textToPdf: Converter = async (file, ctx) => {
  const { PDFDocument, StandardFonts } = await import("pdf-lib");
  ctx.onStage("Setting the type");
  const doc = await PDFDocument.create();
  const font = await doc.embedFont(StandardFonts.Helvetica);
  const size = 11;
  const lead = 15;
  const [W, H] = [595.28, 841.89];
  const margin = 56;
  const maxWidth = W - margin * 2;
  // The built-in PDF font only covers Western European letters; anything else becomes "?".
  const safe = (s: string) => [...s].map((ch) => { try { font.encodeText(ch); return ch; } catch { return "?"; } }).join("");
  const lines: string[] = [];
  for (const para of (await file.text()).replace(/\t/g, "    ").split(/\r?\n/)) {
    let line = "";
    for (const word of safe(para).split(/(\s+)/)) {
      if (font.widthOfTextAtSize(line + word, size) > maxWidth && line.trim()) {
        lines.push(line.trimEnd());
        line = word.trimStart();
      } else line += word;
    }
    lines.push(line);
  }
  const perPage = Math.floor((H - margin * 2) / lead);
  for (let i = 0; i < Math.max(lines.length, 1); i += perPage) {
    const page = doc.addPage([W, H]);
    lines.slice(i, i + perPage).forEach((l, j) => page.drawText(l, { x: margin, y: H - margin - size - j * lead, size, font }));
  }
  return [{ name: `${baseName(file.name)}.pdf`, blob: new Blob([(await doc.save()) as BlobPart], { type: "application/pdf" }) }];
};
