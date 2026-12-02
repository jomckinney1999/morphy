import { baseName, extOf, FriendlyError, type Converter, type Output } from "./types";

/** Browsers refuse to draw a canvas past roughly this many pixels; we say so before trying. */
const MAX_PIXELS = 16384 * 16384;

type Drawable = { source: CanvasImageSource; width: number; height: number; close?: () => void };

async function loadViaImgTag(blob: Blob): Promise<Drawable> {
  const url = URL.createObjectURL(blob);
  try {
    const img = new Image();
    img.decoding = "async";
    img.src = url;
    await img.decode();
    let width = img.naturalWidth;
    let height = img.naturalHeight;
    // An SVG with no width/height has no natural size; give it a sensible one.
    if (!width || !height) {
      width = 1024;
      height = 1024;
    }
    return { source: img, width, height, close: () => URL.revokeObjectURL(url) };
  } catch {
    URL.revokeObjectURL(url);
    throw new FriendlyError("Your browser couldn't open this image. It may be damaged, or a kind your browser can't read.");
  }
}

async function decode(file: File): Promise<Drawable> {
  const ext = extOf(file.name);
  let blob: Blob = file;
  if (ext === "heic" || ext === "heif") {
    // iPhone photos. Only Safari reads HEIC natively, so decode it ourselves.
    const { default: heic2any } = await import("heic2any");
    const out = await heic2any({ blob: file, toType: "image/png" });
    blob = Array.isArray(out) ? out[0] : out;
  }
  if (ext === "svg") return loadViaImgTag(blob);
  try {
    const bmp = await createImageBitmap(blob);
    return { source: bmp, width: bmp.width, height: bmp.height, close: () => bmp.close() };
  } catch {
    return loadViaImgTag(blob);
  }
}

function draw(img: Drawable, opts: { background?: string; maxSide?: number } = {}) {
  let { width, height } = img;
  if (opts.maxSide && Math.max(width, height) > opts.maxSide) {
    const k = opts.maxSide / Math.max(width, height);
    width = Math.max(1, Math.round(width * k));
    height = Math.max(1, Math.round(height * k));
  }
  if (width * height > MAX_PIXELS) {
    throw new FriendlyError(
      `This image is ${img.width.toLocaleString()} × ${img.height.toLocaleString()} pixels, more than a browser can draw at once.`,
    );
  }
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const g = canvas.getContext("2d");
  if (!g) throw new FriendlyError("Your browser ran out of room to draw this image.");
  if (opts.background) {
    g.fillStyle = opts.background;
    g.fillRect(0, 0, width, height);
  }
  g.drawImage(img.source, 0, 0, width, height);
  return { canvas, g, width, height };
}

function toBlob(canvas: HTMLCanvasElement, type: string, quality?: number): Promise<Blob> {
  return new Promise((resolve, reject) =>
    canvas.toBlob(
      (b) => (b ? resolve(b) : reject(new FriendlyError("Your browser couldn't write this image."))),
      type,
      quality,
    ),
  );
}

/** 32-bit BMP with alpha (BITMAPV4HEADER), which every image viewer reads. */
function encodeBmp(g: CanvasRenderingContext2D, width: number, height: number): Blob {
  const { data } = g.getImageData(0, 0, width, height);
  const headerSize = 14 + 108;
  const rowBytes = width * 4;
  const buf = new ArrayBuffer(headerSize + rowBytes * height);
  const v = new DataView(buf);
  v.setUint16(0, 0x4d42, true); // "BM"
  v.setUint32(2, buf.byteLength, true);
  v.setUint32(10, headerSize, true);
  v.setUint32(14, 108, true);
  v.setInt32(18, width, true);
  v.setInt32(22, -height, true); // negative: rows run top to bottom
  v.setUint16(26, 1, true);
  v.setUint16(28, 32, true);
  v.setUint32(30, 3, true); // BI_BITFIELDS
  v.setUint32(34, rowBytes * height, true);
  v.setUint32(54, 0x00ff0000, true); // red mask
  v.setUint32(58, 0x0000ff00, true); // green
  v.setUint32(62, 0x000000ff, true); // blue
  v.setUint32(66, 0xff000000, true); // alpha
  v.setUint32(70, 0x73524742, true); // "sRGB"
  const px = new Uint8Array(buf, headerSize);
  for (let i = 0; i < width * height; i++) {
    px[i * 4] = data[i * 4 + 2];
    px[i * 4 + 1] = data[i * 4 + 1];
    px[i * 4 + 2] = data[i * 4];
    px[i * 4 + 3] = data[i * 4 + 3];
  }
  return new Blob([buf], { type: "image/bmp" });
}

/** An .ico holding one PNG, the way modern favicons are made. Icons top out at 256px. */
async function encodeIco(img: Drawable): Promise<Blob> {
  const { canvas, width, height } = draw(img, { maxSide: 256 });
  const png = new Uint8Array(await (await toBlob(canvas, "image/png")).arrayBuffer());
  const head = new ArrayBuffer(6 + 16);
  const v = new DataView(head);
  v.setUint16(2, 1, true); // type: icon
  v.setUint16(4, 1, true); // one image
  v.setUint8(6, width >= 256 ? 0 : width);
  v.setUint8(7, height >= 256 ? 0 : height);
  v.setUint16(10, 1, true);
  v.setUint16(12, 32, true);
  v.setUint32(14, png.byteLength, true);
  v.setUint32(18, 22, true);
  return new Blob([head, png], { type: "image/x-icon" });
}

async function encodePdf(img: Drawable): Promise<Blob> {
  const { canvas, width, height } = draw(img);
  const { PDFDocument } = await import("pdf-lib");
  const doc = await PDFDocument.create();
  const png = await doc.embedPng(await (await toBlob(canvas, "image/png")).arrayBuffer());
  // One image pixel = one PDF point keeps the page the image's own shape.
  const page = doc.addPage([width, height]);
  page.drawImage(png, { x: 0, y: 0, width, height });
  return new Blob([(await doc.save()) as BlobPart], { type: "application/pdf" });
}

export function imageTo(target: "png" | "jpg" | "webp" | "bmp" | "ico" | "pdf"): Converter {
  return async (file, ctx) => {
    ctx.onStage("Reading the image");
    const img = await decode(file);
    try {
      ctx.onStage("Reshaping");
      let blob: Blob;
      if (target === "ico") blob = await encodeIco(img);
      else if (target === "pdf") blob = await encodePdf(img);
      else {
        // JPEG has no transparency: flatten onto white rather than black.
        const { canvas, g, width, height } = draw(img, target === "jpg" ? { background: "#ffffff" } : {});
        if (target === "bmp") blob = encodeBmp(g, width, height);
        else {
          const type = target === "jpg" ? "image/jpeg" : `image/${target}`;
          blob = await toBlob(canvas, type, target === "png" ? undefined : 0.92);
          if (blob.type !== type) {
            throw new FriendlyError(`This browser can't write ${target.toUpperCase()} files. Chrome, Edge and Firefox can.`);
          }
        }
      }
      const out: Output = { name: `${baseName(file.name)}.${target}`, blob };
      return [out];
    } finally {
      img.close?.();
    }
  };
}
