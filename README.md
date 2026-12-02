# Morphy

A free file converter that runs entirely in your browser. Nothing is uploaded, nothing is stored, there's no account and no paid plan.

Morphy is a static site: the converting is done on the visitor's own device by open-source engines compiled for the browser.

| Files | Engine |
|---|---|
| Video and audio | [ffmpeg.wasm](https://github.com/ffmpegwasm/ffmpeg.wasm) (self-hosted in `public/vendor/ffmpeg`) |
| Images | the browser's canvas, plus [heic2any](https://github.com/alexcorvi/heic2any) for iPhone photos |
| PDF | [pdf.js](https://github.com/mozilla/pdf.js) to read, [pdf-lib](https://github.com/Hopding/pdf-lib) to write |
| Word | [mammoth](https://github.com/mwilliamson/mammoth.js) |
| Spreadsheets and data | [ExcelJS](https://github.com/exceljs/exceljs), [js-yaml](https://github.com/nodeca/js-yaml) |
| Zip and gzip | [fflate](https://github.com/101arrowz/fflate) |

## Run it

```bash
npm install
npm run dev      # http://localhost:3000
npm run build    # static site in out/
```

`predev`/`prebuild` copy the ffmpeg core, ffmpeg's worker and the pdf.js worker into `public/vendor/` (gitignored), so the site serves its own engines and never calls a CDN.

## Deploy

Import the repo in Vercel. It's detected as Next.js and exported as static files.

One optional environment variable: `NEXT_PUBLIC_COFFEE_URL`, your Buy Me a Coffee page (for example `https://buymeacoffee.com/yourname`). Set it and the tip links appear; leave it unset and there are none.

## Where things live

- `lib/formats.ts`: the catalogue. Every input format, what it can become, and which converter does it. The page's format table and each file's choices are both read from here.
- `lib/convert/*`: one module per engine. They're loaded only when someone converts that kind of file.
- `components/workbench.tsx`: the drop zone and the file queue.
- `components/morphy.tsx`: the mascot and his moods (idle, hungry, chewing, happy, confused).
- `app/page.tsx`: the page copy, including the promises, the limits and the FAQ.
