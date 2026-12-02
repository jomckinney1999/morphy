# Morphy

Free, in-browser file converter. Next.js 15 static export (`output: "export"`), no backend. See README.md for the map.

## The promises are product requirements

The page promises: nothing uploaded, nothing stored, no account, no paid plan (ever: that one is the owner's decision, 2026-12-02), no watermark, no tracking (no cookies, no analytics). Every one of those is true of the code. Don't add anything that breaks one (an upload endpoint, analytics, a cookie, a tracking script, a "pro" tier, saved history) without the owner deciding to change the promise and the copy with it. The only thing in localStorage is the theme choice.

The page deliberately does **not** promise "no ads"; the owner wants to keep that open. Don't write it into the copy. Any ad that ever goes on must still not track or break the promises above.

**Tips, never a toll:** a Buy Me a Coffee link (`lib/site.ts`, `components/coffee.tsx`) appears on the page, in the footer and once on the newest finished conversion. It's a plain link, never their widget script (that would track every visitor), and it unlocks nothing. The page is https://buymeacoffee.com/jojodoesdata (the default in `lib/site.ts`); `NEXT_PUBLIC_COFFEE_URL` overrides it, and an empty value hides every coffee link.

**Links are fetched by the visitor's browser, never by us** (`lib/fetch-link.ts`, decided 2026-12-02). A pasted or dragged-in link is fetched straight from that site with `credentials: "omit"` and `referrerPolicy: "no-referrer"`, so it only works where the site sends CORS headers, and a blocked one gets a plain "download it and drop it in". Don't add a proxy: it would put files through a server and break "nothing uploaded". Video-site links (YouTube, TikTok, Instagram) are out of scope on purpose: terms of service and copyright, and they'd need a server.

Being upfront about limits is also a requirement: when a conversion can't be done, say so plainly (`NOT_YET` in `lib/formats.ts`, `FriendlyError` messages), and never claim support we don't have.

## Things that will bite

- **ffmpeg's worker must not be bundled.** Webpack rewrites its `import()` of the core and loading fails with "Cannot find module". `scripts/copy-assets.mjs` copies `@ffmpeg/ffmpeg/dist/esm` to `public/vendor/ffmpeg/worker/`, and `lib/convert/media.ts` passes it as `classWorkerURL`.
- **TypeScript must stay on 5.x.** With TypeScript 7, Next 15 can't resolve the `@/` paths.
- **SVG ids are page-global.** Morphy uses `useId()` for his gradient. Without it, every Morphy takes the first one's colour.
- ffmpeg runs one job at a time (`exclusive()` in media.ts). Cancelling terminates the worker, and the next job reloads it.
- Video output has to fit in about 2 GB of WebAssembly memory. Input is mounted with WORKERFS, so a big input doesn't count against that.

## Checking a change

`npm run build`, serve `out/`, and run real conversions in Playwright, including one video so the ffmpeg path is exercised. Also check the network log has no non-GET or off-site requests.
