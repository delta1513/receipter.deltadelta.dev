<p align="center"><img src="public/icons/icon-192.png" alt="Receipter icon" width="96" height="96"></p>

# Receipter

Receipter is a free, open-source, offline-first receipt tracker. It is an installable web app (PWA) that keeps your receipts on your own device, stores the photos as small as it can, and lets you search the text on them to find a receipt when you need it. There is no account and nothing is uploaded.

Live site: https://receipter.deltadelta.dev · Source: https://github.com/delta1513/receipter.deltadelta.dev · For AI agents: [`/llms.txt`](public/llms.txt)

1. Take a photo of a receipt, or upload one.
2. The photo is compressed to AVIF (Squoosh codecs, jSquash) at 20% quality. Press Less compression to raise the quality or More compression to lower it, until the photo looks good. Press the check to save.
3. The image and a thumbnail are saved in IndexedDB. The app asks the browser for persistent storage.
4. In the background, one receipt at a time, PaddleOCR (PP-OCRv4, running in your browser with ONNX Runtime Web) reads the text. With Auto-crop on, the image is also cropped to the text when that makes the file smaller. A pill on each receipt in Storage shows the OCR state (blue: waiting, green: text found, red: no text).

Each receipt can be set to delete itself 30 days, 90 days or 1 year after it was saved (the default is never). Choose this on the "Receipt saved" screen or later in the edit dialog. The deletion happens when the app is open or the next time you open it.

You can browse and search saved receipts, and export or import a backup file (also with the system share sheet) from Settings.

## Run it

```bash
npm install
npm run dev      # development server
npm run build    # static site in out/
npm run preview  # build, then serve with wrangler
```

`npm run dev` and `npm run build` first copy the OCR models and the ONNX Runtime files from `node_modules/` to `public/models/` and `public/ort/` (`scripts/copy-assets.mjs`). Git ignores those copies.

## Stack

Next.js 16 (static export), TypeScript, Cloudflare Workers static assets, `onnxruntime-web`, `@jsquash/avif`, `@jsquash/webp`, `idb`. See `AGENTS.md` for the architecture and the deploy rules.

## Deploy

Push to `main`. Cloudflare builds and deploys. The Worker name is `receipter`.
