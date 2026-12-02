import { baseName, extOf, FriendlyError, type Converter, type Output } from "./types";

/** Any file at all can be zipped. It's the one shape Morphy never says no to. */
export const zipIt: Converter = async (file, ctx) => {
  ctx.onStage("Zipping");
  const { zip } = await import("fflate");
  const data = new Uint8Array(await file.arrayBuffer());
  // Already-compressed media barely shrinks; don't spend time trying.
  const level = /^(jpe?g|png|webp|gif|mp4|mov|mkv|webm|mp3|m4a|aac|ogg|opus|zip|gz|7z|rar|heic|avif|pdf|docx|xlsx|pptx)$/.test(extOf(file.name)) ? 0 : 6;
  const out = await new Promise<Uint8Array>((res, rej) =>
    zip({ [file.name]: [data, { level }] }, (err, z) => (err ? rej(err) : res(z))),
  );
  return [{ name: `${baseName(file.name)}.zip`, blob: new Blob([out as BlobPart], { type: "application/zip" }) }];
};

export const gzipIt: Converter = async (file) => {
  const { gzip } = await import("fflate");
  const data = new Uint8Array(await file.arrayBuffer());
  const out = await new Promise<Uint8Array>((res, rej) => gzip(data, { filename: file.name }, (e, z) => (e ? rej(e) : res(z))));
  return [{ name: `${file.name}.gz`, blob: new Blob([out as BlobPart], { type: "application/gzip" }) }];
};

export const unzip: Converter = async (file, ctx) => {
  ctx.onStage("Unpacking");
  const fflate = await import("fflate");
  const data = new Uint8Array(await file.arrayBuffer());
  const files = await new Promise<Record<string, Uint8Array>>((res, rej) =>
    fflate.unzip(data, (e, f) => (e ? rej(new FriendlyError("This zip is damaged or uses encryption, which isn't supported.")) : res(f))),
  );
  const outs: Output[] = Object.entries(files)
    .filter(([name]) => !name.endsWith("/") && !name.startsWith("__MACOSX/"))
    .map(([name, bytes]) => ({ name, blob: new Blob([bytes as BlobPart]) }));
  if (!outs.length) throw new FriendlyError("This zip is empty.");
  return outs;
};

export const gunzip: Converter = async (file) => {
  const { gunzip } = await import("fflate");
  const data = new Uint8Array(await file.arrayBuffer());
  const out = await new Promise<Uint8Array>((res, rej) =>
    gunzip(data, (e, d) => (e ? rej(new FriendlyError("This .gz file is damaged.")) : res(d))),
  );
  const name = file.name.replace(/\.gz$/i, "") || "file";
  return [{ name, blob: new Blob([out as BlobPart]) }];
};

/** Several outputs (a PDF's pages, a sheet per tab) handed over as one zip. */
export async function bundle(outputs: Output[]): Promise<Blob> {
  const { zip } = await import("fflate");
  const entries: Record<string, [Uint8Array, { level: 0 }]> = {};
  for (const o of outputs) {
    let n = o.name;
    for (let i = 2; entries[n]; i++) n = o.name.replace(/(\.[^.]+)?$/, ` (${i})$1`);
    entries[n] = [new Uint8Array(await o.blob.arrayBuffer()), { level: 0 }];
  }
  const out = await new Promise<Uint8Array>((res, rej) => zip(entries, (e, z) => (e ? rej(e) : res(z))));
  return new Blob([out as BlobPart], { type: "application/zip" });
}
