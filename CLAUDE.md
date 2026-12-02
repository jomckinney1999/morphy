# Morphy

Free, in-browser file converter. Next.js 15 static export (`output: "export"`), no backend. See README.md for the map.

## The promises are product requirements

The page promises: nothing uploaded, nothing stored, no account, no paid plan (ever: that one is the owner's decision, 2026-12-02), no watermark, no tracking (no cookies, no analytics). Every one of those is true of the code. Don't add anything that breaks one (an upload endpoint, analytics, a cookie, a tracking script, a "pro" tier, saved history on a server) without the owner deciding to change the promise and the copy with it. localStorage holds exactly two things: the theme choice and the resume draft (`morphy.resume.v1`, decided 2026-12-02), and the page says so in those words.

The page deliberately does **not** promise "no ads"; the owner wants to keep that open. Don't write it into the copy. Any ad that ever goes on must still not track or break the promises above.

**Tips, never a toll:** a Buy Me a Coffee link (`lib/site.ts`, `components/coffee.tsx`) appears on the page, in the footer and once on the newest finished conversion. It's a plain link, never their widget script (that would track every visitor), and it unlocks nothing. The page is https://buymeacoffee.com/jojodoesdata (the default in `lib/site.ts`); `NEXT_PUBLIC_COFFEE_URL` overrides it, and an empty value hides every coffee link.

**Links are fetched by the visitor's browser, never by us** (`lib/fetch-link.ts`, decided 2026-12-02). A pasted or dragged-in link is fetched straight from that site with `credentials: "omit"` and `referrerPolicy: "no-referrer"`, so it only works where the site sends CORS headers, and a blocked one gets a plain "download it and drop it in". Don't add a proxy: it would put files through a server and break "nothing uploaded". Video-site links (YouTube, TikTok, Instagram) are out of scope on purpose: terms of service and copyright, and they'd need a server.

Being upfront about limits is also a requirement: when a conversion can't be done, say so plainly (`NOT_YET` in `lib/formats.ts`, `FriendlyError` messages), and never claim support we don't have.

## The resume builder (`/resume`, 2026-12-02)

A free answer to the resume sites that let you build and then charge at the download button. `lib/resume/` holds the data (`model.ts`), the coach and checklist (`coach.ts`), the job-description match (`match.ts`) and the Word export (`docx.ts`); `components/resume/` holds the editor (`studio.tsx`) and the page itself (`paper.tsx`).

- **One data object, every output.** The preview, the PDF, the .docx, the .txt and "Save resume file" (.json) all read the same `Resume`, so they can't disagree.
- **The PDF is the browser's print-to-PDF of the preview,** so it's real selectable text, exactly what's on screen. `usePrintSheet` copies the page into `#print-sheet` on `beforeprint` and hides everything else (`html.printing`), so Ctrl/⌘+P works too; it removes any old sheet first, because the event can fire twice. The `@page` size and margins are a `<style>` rendered from the Paper setting.
- **Every template is single-column real text, no tables, sidebars or text in images,** because that's what applicant tracking systems read. Don't add a two-column template without saying on it that it's less ATS-safe.
- **The paper is white in both themes** and its colours are fixed in `resume.css` (it's a document, not UI).
- **The draft lives in this browser only** and only once someone edits; the example (`sampleResume()`, an invented person) is never saved. "Delete my draft" removes the key.
- **No AI writing, on purpose:** it would send resumes to a third party and cost money. The coach and the job match are plain rules; their copy says what they are and isn't any company's real filter. The cover-letter draft fills in facts from the resume and leaves [brackets] for the person to write.
- **The comparison table speaks of "a typical resume builder", never a named competitor.** Keep claims about others general and true.

## Things that will bite

- **ffmpeg's worker must not be bundled.** Webpack rewrites its `import()` of the core and loading fails with "Cannot find module". `scripts/copy-assets.mjs` copies `@ffmpeg/ffmpeg/dist/esm` to `public/vendor/ffmpeg/worker/`, and `lib/convert/media.ts` passes it as `classWorkerURL`.
- **TypeScript must stay on 5.x.** With TypeScript 7, Next 15 can't resolve the `@/` paths.
- **SVG ids are page-global.** Morphy uses `useId()` for his gradient. Without it, every Morphy takes the first one's colour.
- ffmpeg runs one job at a time (`exclusive()` in media.ts). Cancelling terminates the worker, and the next job reloads it.
- Video output has to fit in about 2 GB of WebAssembly memory. Input is mounted with WORKERFS, so a big input doesn't count against that.

## Checking a change

`npm run build`, serve `out/`, and run real conversions in Playwright, including one video so the ffmpeg path is exercised. Also check the network log has no non-GET or off-site requests.
