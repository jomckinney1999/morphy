import type { FFmpeg } from "@ffmpeg/ffmpeg";
import { baseName, extOf, FriendlyError, type Converter } from "./types";

/**
 * Video and audio go through ffmpeg compiled to WebAssembly, the same ffmpeg
 * the paid sites run on their servers, running in a worker in this tab.
 * The engine is ~31 MB and is fetched from our own domain the first time
 * someone converts a video or a song, never on page load.
 */
let engine: Promise<FFmpeg> | null = null;
let current: FFmpeg | null = null;

async function getEngine(onStage: (s: string) => void): Promise<FFmpeg> {
  if (!engine) {
    onStage("Loading the video engine · about 31 MB, only the first time");
    engine = (async () => {
      const { FFmpeg } = await import("@ffmpeg/ffmpeg");
      const ff = new FFmpeg();
      const base = new URL("/vendor/ffmpeg/", window.location.origin).href;
      await ff.load({
        coreURL: `${base}ffmpeg-core.js`,
        wasmURL: `${base}ffmpeg-core.wasm`,
        classWorkerURL: `${base}worker/worker.js`,
      });
      current = ff;
      return ff;
    })().catch((e) => {
      engine = null;
      throw e;
    });
  }
  return engine;
}

/** Cancelling a run means stopping the worker; the next run loads a fresh one. */
function resetEngine() {
  current?.terminate();
  current = null;
  engine = null;
}

// Only one ffmpeg job at a time: they share one worker and one memory.
let queue: Promise<unknown> = Promise.resolve();
function exclusive<T>(fn: () => Promise<T>): Promise<T> {
  const run = queue.then(fn, fn);
  queue = run.catch(() => undefined);
  return run;
}

export type MediaTarget =
  | "mp4" | "webm" | "mov" | "mkv" | "avi" | "gif"
  | "mp3" | "wav" | "m4a" | "ogg" | "flac" | "opus";

const EVEN = "scale=trunc(iw/2)*2:trunc(ih/2)*2"; // H.264 needs even dimensions

/** The full re-encode for each target. */
function encodeArgs(target: MediaTarget): string[] {
  switch (target) {
    case "mp4":
    case "mov":
      return ["-vf", EVEN, "-c:v", "libx264", "-preset", "veryfast", "-crf", "23", "-pix_fmt", "yuv420p",
        "-c:a", "aac", "-b:a", "160k", ...(target === "mp4" ? ["-movflags", "+faststart"] : [])];
    case "webm":
      return ["-c:v", "libvpx", "-b:v", "2M", "-deadline", "realtime", "-cpu-used", "8",
        "-c:a", "libvorbis", "-q:a", "5"];
    case "mkv":
      return ["-c:v", "libx264", "-preset", "veryfast", "-crf", "23", "-c:a", "aac", "-b:a", "160k"];
    case "avi":
      return ["-c:v", "mpeg4", "-q:v", "4", "-c:a", "libmp3lame", "-q:a", "3"];
    case "gif":
      return ["-vf", "fps=12,scale='min(480,iw)':-1:flags=lanczos,split[a][b];[a]palettegen[p];[b][p]paletteuse",
        "-loop", "0"];
    case "mp3":
      return ["-vn", "-c:a", "libmp3lame", "-q:a", "2"];
    case "wav":
      return ["-vn", "-c:a", "pcm_s16le"];
    case "m4a":
      return ["-vn", "-c:a", "aac", "-b:a", "192k"];
    case "ogg":
      return ["-vn", "-c:a", "libvorbis", "-q:a", "5"];
    case "flac":
      return ["-vn", "-c:a", "flac"];
    case "opus":
      return ["-vn", "-c:a", "libopus", "-b:a", "128k"];
  }
}

/**
 * Container swaps (mp4 ↔ mov ↔ mkv) usually don't need re-encoding at all:
 * try copying the streams as they are first. It takes seconds instead of
 * minutes and loses nothing. If the codecs don't fit the new box, ffmpeg
 * fails and we re-encode.
 */
const COPY_FIRST = new Set<MediaTarget>(["mp4", "mov", "mkv"]);

export function mediaTo(target: MediaTarget): Converter {
  return (file, ctx) =>
    exclusive(async () => {
      const ff = await getEngine(ctx.onStage);
      const onProgress = ({ progress }: { progress: number }) =>
        ctx.onProgress(Number.isFinite(progress) && progress >= 0 ? Math.min(progress, 1) : null);
      const onAbort = () => resetEngine();
      ctx.signal.addEventListener("abort", onAbort);

      // Mount the file instead of copying it into memory, so a big input costs
      // no extra memory; only the output has to fit.
      const dir = `/in${Math.random().toString(36).slice(2, 8)}`;
      const outPath = `/out.${target}`;
      const inPath = `${dir}/${file.name}`;
      await ff.createDir(dir);
      await ff.mount("WORKERFS" as never, { files: [file] }, dir);
      ff.on("progress", onProgress);
      try {
        let code = 1;
        const sameKind = extOf(file.name) === target;
        if (COPY_FIRST.has(target) && !sameKind) {
          ctx.onStage("Swapping the container (no re-encode)");
          code = await ff.exec(["-i", inPath, "-c", "copy", "-map", "0", "-y", outPath]);
        }
        if (code !== 0) {
          ctx.onStage(target === "gif" ? "Painting the frames" : "Re-encoding · this is the slow part");
          ctx.onProgress(0);
          code = await ff.exec(["-i", inPath, ...encodeArgs(target), "-y", outPath]);
        }
        if (code !== 0) {
          throw new FriendlyError(
            "ffmpeg couldn't convert this one. The file may be damaged, use a codec the browser build doesn't have, or have no audio to extract.",
          );
        }
        const data = (await ff.readFile(outPath)) as Uint8Array;
        await ff.deleteFile(outPath).catch(() => undefined);
        return [{ name: `${baseName(file.name)}.${target}`, blob: new Blob([data as BlobPart], { type: mimeFor(target) }) }];
      } catch (e) {
        if (ctx.signal.aborted) throw new DOMException("Cancelled", "AbortError");
        if (e instanceof FriendlyError) throw e;
        // The usual cause: the output didn't fit in the 2 GB a browser tab gives WebAssembly.
        resetEngine();
        throw new FriendlyError(
          "The video engine ran out of memory. Browser tabs give it about 2 GB, so very long or very sharp videos can be too big. Try a shorter clip, or GIF/audio, which come out smaller.",
        );
      } finally {
        ctx.signal.removeEventListener("abort", onAbort);
        if (current === ff) {
          ff.off("progress", onProgress);
          await ff.unmount(dir).catch(() => undefined);
          await ff.deleteDir(dir).catch(() => undefined);
        }
      }
    });
}

function mimeFor(t: MediaTarget): string {
  return (
    {
      mp4: "video/mp4", webm: "video/webm", mov: "video/quicktime", mkv: "video/x-matroska",
      avi: "video/x-msvideo", gif: "image/gif", mp3: "audio/mpeg", wav: "audio/wav",
      m4a: "audio/mp4", ogg: "audio/ogg", flac: "audio/flac", opus: "audio/opus",
    } as const
  )[t];
}
