import type { Converter } from "./convert/types";
import { extOf } from "./convert/types";

/**
 * The whole catalogue: what Morphy reads, what it can turn each one into,
 * and which engine does it. The page's format table and the per-file
 * choices are both read from here, so they can't disagree.
 */
export type Kind = "image" | "video" | "audio" | "data" | "document" | "archive" | "other";

export type Target = { ext: string; label?: string; load: () => Promise<Converter>; heavy?: boolean };

export const KIND_LABEL: Record<Kind, string> = {
  image: "Images",
  video: "Video",
  audio: "Audio",
  data: "Data & spreadsheets",
  document: "Documents",
  archive: "Archives",
  other: "Anything else",
};

/** Accent per kind: Morphy turns this colour while he works on one. */
export const KIND_TONE: Record<Kind, "violet" | "coral" | "sky" | "lime" | "sun"> = {
  image: "sky",
  video: "coral",
  audio: "sun",
  data: "lime",
  document: "violet",
  archive: "violet",
  other: "violet",
};

const img = (t: "png" | "jpg" | "webp" | "bmp" | "ico" | "pdf"): Target => ({
  ext: t,
  load: async () => (await import("./convert/image")).imageTo(t),
});
type M = import("./convert/media").MediaTarget;
const media = (t: M, label?: string): Target => ({
  ext: t,
  label,
  heavy: true,
  load: async () => (await import("./convert/media")).mediaTo(t),
});
const data = (t: "csv" | "tsv" | "json" | "yaml" | "xlsx"): Target => ({
  ext: t,
  load: async () => (await import("./convert/data")).dataTo(t),
});

const IMAGE_OUT = ["png", "jpg", "webp", "bmp", "ico", "pdf"] as const;
const VIDEO_OUT: Target[] = [
  media("mp4"), media("webm"), media("mov"), media("mkv"), media("avi"), media("gif"),
  media("mp3", "MP3 (audio only)"), media("wav", "WAV (audio only)"), media("m4a", "M4A (audio only)"),
];
const AUDIO_OUT: M[] = ["mp3", "wav", "m4a", "ogg", "flac", "opus"];
const DATA_OUT = ["csv", "tsv", "json", "yaml", "xlsx"] as const;

type Entry = { kind: Kind; name: string; targets: Target[] };

function imageEntry(name: string, self: string, extra: Target[] = []): Entry {
  return { kind: "image", name, targets: [...IMAGE_OUT.filter((t) => t !== self).map(img), ...extra] };
}

const CATALOGUE: Record<string, Entry> = {
  png: imageEntry("PNG image", "png"),
  jpg: imageEntry("JPEG photo", "jpg"),
  jpeg: imageEntry("JPEG photo", "jpg"),
  webp: imageEntry("WebP image", "webp"),
  avif: imageEntry("AVIF image", ""),
  bmp: imageEntry("Bitmap", "bmp"),
  // Only Safari decodes TIFF; elsewhere the reader says so plainly.
  tiff: imageEntry("TIFF image", ""),
  tif: imageEntry("TIFF image", ""),
  ico: imageEntry("Icon", "ico"),
  svg: imageEntry("SVG drawing", ""),
  heic: imageEntry("iPhone photo (HEIC)", ""),
  heif: imageEntry("HEIF photo", ""),
  // A GIF is usually an animation, so it gets the video shapes as well as a still.
  gif: imageEntry("GIF", "", [media("mp4", "MP4 (keeps the animation)"), media("webm", "WebM (keeps the animation)")]),

  ...Object.fromEntries(
    ["mp4", "mov", "m4v", "webm", "mkv", "avi", "wmv", "flv", "mpeg", "mpg", "3gp", "ts", "mts", "ogv"].map((e) => [
      e,
      { kind: "video", name: `${e.toUpperCase()} video`, targets: VIDEO_OUT.filter((t) => t.ext !== e) } as Entry,
    ]),
  ),
  ...Object.fromEntries(
    ["mp3", "wav", "m4a", "aac", "ogg", "oga", "flac", "opus", "wma", "aiff", "aif", "amr"].map((e) => [
      e,
      { kind: "audio", name: `${e.toUpperCase()} audio`, targets: AUDIO_OUT.filter((t) => t !== e).map((t) => media(t)) } as Entry,
    ]),
  ),

  ...Object.fromEntries(
    (["csv", "tsv", "json", "yaml", "yml", "xlsx"] as const).map((e) => [
      e,
      {
        kind: "data",
        name: { csv: "CSV table", tsv: "TSV table", json: "JSON", yaml: "YAML", yml: "YAML", xlsx: "Excel workbook" }[e],
        targets: DATA_OUT.filter((t) => t !== e && !(e === "yml" && t === "yaml")).map(data),
      } as Entry,
    ]),
  ),

  pdf: {
    kind: "document",
    name: "PDF",
    targets: [
      { ext: "png", label: "PNG (one per page)", load: async () => (await import("./convert/docs")).pdfToImages("png") },
      { ext: "jpg", label: "JPG (one per page)", load: async () => (await import("./convert/docs")).pdfToImages("jpg") },
      { ext: "txt", label: "TXT (the text)", load: async () => (await import("./convert/docs")).pdfToText },
    ],
  },
  docx: {
    kind: "document",
    name: "Word document",
    targets: [
      { ext: "html", load: async () => (await import("./convert/docs")).docxTo("html") },
      { ext: "txt", load: async () => (await import("./convert/docs")).docxTo("txt") },
    ],
  },
  md: {
    kind: "document",
    name: "Markdown",
    targets: [
      { ext: "html", load: async () => (await import("./convert/docs")).markdownToHtml },
      { ext: "pdf", load: async () => (await import("./convert/docs")).textToPdf },
    ],
  },
  html: {
    kind: "document",
    name: "Web page",
    targets: [{ ext: "txt", load: async () => (await import("./convert/docs")).htmlToText }],
  },
  txt: {
    kind: "document",
    name: "Text",
    targets: [{ ext: "pdf", load: async () => (await import("./convert/docs")).textToPdf }],
  },

  zip: {
    kind: "archive",
    name: "Zip archive",
    targets: [{ ext: "files", label: "Unzip (all files)", load: async () => (await import("./convert/archive")).unzip }],
  },
  gz: {
    kind: "archive",
    name: "Gzip file",
    targets: [{ ext: "unpacked", label: "Unpack", load: async () => (await import("./convert/archive")).gunzip }],
  },
};
CATALOGUE.markdown = CATALOGUE.md;
CATALOGUE.htm = CATALOGUE.html;

const ZIP: Target = { ext: "zip", label: "ZIP (any file)", load: async () => (await import("./convert/archive")).zipIt };
const GZ: Target = { ext: "gz", label: "GZ (any file)", load: async () => (await import("./convert/archive")).gzipIt };

export type Plan = { kind: Kind; name: string; ext: string; targets: Target[]; known: boolean };

/** What Morphy can do with this file. Unknown kinds still get zip and gzip. */
export function planFor(file: File): Plan {
  const ext = extOf(file.name);
  const entry = CATALOGUE[ext];
  const always = ext === "zip" || ext === "gz" ? [] : [ZIP, GZ];
  if (!entry) {
    return { kind: "other", name: ext ? `.${ext} file` : "File", ext, targets: always, known: false };
  }
  return { ...entry, ext, targets: [...entry.targets, ...always], known: true };
}

/** For the format table: every kind, the formats it reads and what it writes. */
export function catalogueByKind() {
  const kinds: Kind[] = ["image", "video", "audio", "data", "document", "archive"];
  return kinds.map((kind) => {
    const inputs = Object.entries(CATALOGUE).filter(([, e]) => e.kind === kind).map(([ext]) => ext);
    const outputs = new Set<string>();
    for (const ext of inputs) for (const t of CATALOGUE[ext].targets) outputs.add(t.ext);
    return { kind, label: KIND_LABEL[kind], inputs, outputs: [...outputs].filter((o) => o !== "files" && o !== "unpacked") };
  });
}

/** Formats people ask about that Morphy can't do yet, said plainly. */
export const NOT_YET: { ext: string; why: string }[] = [
  { ext: "doc · xls (old Office)", why: "Office's pre-2007 formats. Save them as .docx or .xlsx first." },
  { ext: "docx → pdf", why: "Laying out a Word file exactly like Word does needs Word itself. Use Word's own Save as PDF." },
  { ext: "pptx · odt · ods", why: "Slides and OpenDocument files aren't supported yet." },
  { ext: "pages · numbers · key", why: "Apple's formats are closed. Export from the app instead." },
  { ext: "psd · ai · raw (cr2, nef…)", why: "Pro formats that browsers can't decode yet." },
  { ext: "tiff (outside Safari)", why: "Only Safari can open TIFF, so TIFF only converts there." },
  { ext: "rar · 7z", why: "Unpacking these in the browser is on the list." },
  { ext: "scanned pdf → text", why: "That's OCR, reading letters out of pictures. Not yet." },
];
