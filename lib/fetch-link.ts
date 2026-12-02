import { extOf, FriendlyError } from "./convert/types";

/**
 * Fetch a file from a link, straight from that site into this tab.
 * There's no proxy: nothing passes through a server of ours, which keeps
 * "nothing uploaded" true. The price is that the browser only allows it
 * when the site sends CORS headers (GitHub raw, Wikimedia, most CDNs and
 * public buckets do; many ordinary websites don't), and we say so plainly
 * when one doesn't.
 */

const EXT_FOR_TYPE: Record<string, string> = {
  "image/png": "png", "image/jpeg": "jpg", "image/webp": "webp", "image/gif": "gif", "image/avif": "avif",
  "image/bmp": "bmp", "image/svg+xml": "svg", "image/x-icon": "ico", "image/vnd.microsoft.icon": "ico",
  "image/heic": "heic", "image/heif": "heif", "image/tiff": "tiff",
  "video/mp4": "mp4", "video/webm": "webm", "video/quicktime": "mov", "video/x-matroska": "mkv",
  "video/x-msvideo": "avi", "video/mpeg": "mpeg", "video/ogg": "ogv", "video/3gpp": "3gp",
  "audio/mpeg": "mp3", "audio/mp3": "mp3", "audio/wav": "wav", "audio/x-wav": "wav", "audio/wave": "wav",
  "audio/mp4": "m4a", "audio/x-m4a": "m4a", "audio/aac": "aac", "audio/ogg": "ogg", "audio/flac": "flac",
  "audio/x-flac": "flac", "audio/opus": "opus", "audio/aiff": "aiff", "audio/x-aiff": "aiff",
  "application/pdf": "pdf", "application/json": "json", "text/csv": "csv", "text/tab-separated-values": "tsv",
  "application/yaml": "yaml", "text/yaml": "yaml", "text/markdown": "md", "text/html": "html", "text/plain": "txt",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document": "docx",
  "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet": "xlsx",
  "application/zip": "zip", "application/x-zip-compressed": "zip", "application/gzip": "gz", "application/x-gzip": "gz",
};

/** "https://example.com/a/b" → a URL, or null if it isn't a web link. Bare "example.com/x.pdf" gets https://. */
export function parseLink(text: string): URL | null {
  const t = text.trim();
  if (!t || /\s/.test(t)) return null;
  try {
    // "example.com:8080/a.pdf" has a colon but no scheme, so only "xyz://" counts as one.
    const u = new URL(/^[a-z][a-z0-9+.-]*:\/\//i.test(t) ? t : `https://${t}`);
    if (u.protocol !== "https:" && u.protocol !== "http:") return null;
    if (!u.hostname.includes(".") && u.hostname !== "localhost") return null;
    return u;
  } catch {
    return null;
  }
}

function nameFrom(url: URL, res: Response): string {
  // Content-Disposition: attachment; filename*=UTF-8''Report%202024.pdf  (only visible if the site exposes it)
  const cd = res.headers.get("content-disposition") ?? "";
  const star = /filename\*\s*=\s*(?:UTF-8'')?([^;]+)/i.exec(cd);
  const plain = /filename\s*=\s*"?([^";]+)"?/i.exec(cd);
  let name = "";
  try {
    name = star ? decodeURIComponent(star[1].trim().replace(/^"|"$/g, "")) : plain ? plain[1].trim() : "";
  } catch {
    name = plain ? plain[1].trim() : "";
  }
  if (!name) {
    const last = url.pathname.split("/").filter(Boolean).pop() ?? "";
    try { name = decodeURIComponent(last); } catch { name = last; }
  }
  name = name.replace(/[\\/:*?"<>|]+/g, "_").slice(0, 180) || url.hostname.replace(/^www\./, "");
  // No extension (or a page-ish one like .php)? Take it from the content type.
  const type = (res.headers.get("content-type") ?? "").split(";")[0].trim().toLowerCase();
  const fromType = EXT_FOR_TYPE[type];
  const ext = extOf(name);
  if (fromType && (!ext || /^(php|aspx?|jsp|cgi)$/.test(ext) || ext.length > 5)) name = `${name}.${fromType}`;
  return name;
}

export async function fetchLink(
  url: URL,
  opts: { signal: AbortSignal; onProgress: (received: number, total: number | null) => void },
): Promise<File> {
  let res: Response;
  try {
    res = await fetch(url.href, {
      signal: opts.signal,
      mode: "cors",
      credentials: "omit", // never send the visitor's cookies for that site
      referrerPolicy: "no-referrer", // and don't tell it where the request came from
      redirect: "follow",
    });
  } catch (e) {
    if ((e as Error).name === "AbortError") throw e;
    throw new FriendlyError(
      `${url.hostname} doesn't let other websites fetch its files (or it couldn't be reached), so Morphy can't grab this one. Open the link, save the file, then drop it on Morphy: it works exactly the same.`,
    );
  }
  if (!res.ok) {
    throw new FriendlyError(
      res.status === 404
        ? "That link leads nowhere (404). Check it's the right address."
        : res.status === 401 || res.status === 403
          ? `${url.hostname} wants you signed in to get this file. Download it in a normal tab, then drop it on Morphy.`
          : `${url.hostname} answered with an error (${res.status}). Try again later, or download the file and drop it here.`,
    );
  }
  const type = (res.headers.get("content-type") ?? "").split(";")[0].trim().toLowerCase();
  const name = nameFrom(url, res);
  if (type === "text/html" && !/\.html?$/i.test(new URL(res.url || url.href).pathname)) {
    throw new FriendlyError(
      "That link opens a web page, not a file. Find the page's download link (right-click it and choose Copy link) and paste that instead.",
    );
  }
  const total = Number(res.headers.get("content-length")) || null;
  const chunks: Uint8Array[] = [];
  let received = 0;
  if (res.body) {
    const reader = res.body.getReader();
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      chunks.push(value);
      received += value.byteLength;
      opts.onProgress(received, total);
    }
  } else {
    const buf = new Uint8Array(await res.arrayBuffer());
    chunks.push(buf);
    received = buf.byteLength;
  }
  if (!received) throw new FriendlyError("That link gave back an empty file.");
  return new File(chunks as BlobPart[], name, { type: type || undefined });
}
