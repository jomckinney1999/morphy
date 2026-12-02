// Copies the in-browser engines into public/vendor so the site serves them
// itself: no CDN to go down, and nothing about a visitor's files touches a
// third party. Runs before dev and build; the copies are gitignored.
import { cpSync, mkdirSync } from "node:fs";

const out = "public/vendor";
mkdirSync(`${out}/ffmpeg`, { recursive: true });
cpSync("node_modules/@ffmpeg/core/dist/esm/ffmpeg-core.js", `${out}/ffmpeg/ffmpeg-core.js`);
cpSync("node_modules/@ffmpeg/core/dist/esm/ffmpeg-core.wasm", `${out}/ffmpeg/ffmpeg-core.wasm`);
// ffmpeg's own worker, served as-is: bundled, webpack rewrites its import() of the core and it breaks.
cpSync("node_modules/@ffmpeg/ffmpeg/dist/esm", `${out}/ffmpeg/worker`, { recursive: true });
cpSync("node_modules/pdfjs-dist/build/pdf.worker.min.mjs", `${out}/pdf.worker.min.mjs`);
console.log("copied ffmpeg core and pdf.js worker into public/vendor");
