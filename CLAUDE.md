# Morphy

Free, in-browser file converter. Next.js 15 static export (`output: "export"`), no backend. See README.md for the map.

## The promises are product requirements

The page promises: nothing uploaded, nothing stored, no account, no paid plan, no watermark, no tracking (no cookies, no analytics). Every one of those is true of the code. Don't add anything that breaks one (an upload endpoint, analytics, a cookie, an ad script, a "pro" tier, saved history) without the owner deciding to change the promise and the copy with it. The only thing in localStorage is the theme choice.

Being upfront about limits is also a requirement: when a conversion can't be done, say so plainly (`NOT_YET` in `lib/formats.ts`, `FriendlyError` messages), and never claim support we don't have.

## Things that will bite

- **ffmpeg's worker must not be bundled.** Webpack rewrites its `import()` of the core and loading fails with "Cannot find module". `scripts/copy-assets.mjs` copies `@ffmpeg/ffmpeg/dist/esm` to `public/vendor/ffmpeg/worker/`, and `lib/convert/media.ts` passes it as `classWorkerURL`.
- **TypeScript must stay on 5.x.** With TypeScript 7, Next 15 can't resolve the `@/` paths.
- **SVG ids are page-global.** Morphy uses `useId()` for his gradient. Without it, every Morphy takes the first one's colour.
- ffmpeg runs one job at a time (`exclusive()` in media.ts). Cancelling terminates the worker, and the next job reloads it.
- Video output has to fit in about 2 GB of WebAssembly memory. Input is mounted with WORKERFS, so a big input doesn't count against that.

## Checking a change

`npm run build`, serve `out/`, and run real conversions in Playwright, including one video so the ffmpeg path is exercised. Also check the network log has no non-GET or off-site requests.
