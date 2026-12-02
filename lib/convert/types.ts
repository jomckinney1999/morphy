/** One file a conversion produced. Some produce several (a PDF's pages, a zip's contents). */
export type Output = { name: string; blob: Blob };

export type RunContext = {
  /** 0..1, or null when the engine can't say how far along it is. */
  onProgress: (fraction: number | null) => void;
  /** A short line about what's happening right now ("Loading the video engine · 31 MB, once"). */
  onStage: (stage: string) => void;
  signal: AbortSignal;
};

export type Converter = (file: File, ctx: RunContext) => Promise<Output[]>;

/** Strip the extension: "Holiday clip.MOV" → "Holiday clip". */
export function baseName(name: string): string {
  const dot = name.lastIndexOf(".");
  return dot > 0 ? name.slice(0, dot) : name;
}

export function extOf(name: string): string {
  const dot = name.lastIndexOf(".");
  return dot > 0 ? name.slice(dot + 1).toLowerCase() : "";
}

/** A message we can show a person, rather than a stack trace. */
export class FriendlyError extends Error {}

export function throwIfAborted(signal: AbortSignal) {
  if (signal.aborted) throw new DOMException("Cancelled", "AbortError");
}
