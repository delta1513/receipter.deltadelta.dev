# Receipter

Receipter is an installable web app (PWA) that keeps your receipts on your own device. There is no account and nothing is uploaded.

1. Take a photo of a receipt, or upload one.
2. The photo is compressed to AVIF (Squoosh codecs, jSquash) at 5% quality. Press Less compression to raise the quality step by step until the photo looks good (More compression goes back down). Press the check to save.
3. The image and a thumbnail are saved in IndexedDB. The app asks the browser for persistent storage.
4. In the background, one receipt at a time, PaddleOCR (PP-OCRv4, running in your browser with ONNX Runtime Web) reads the text. With Auto-crop on, the image is also cropped to the text when that makes the file smaller. A pill on each receipt in Storage shows the OCR state (blue: waiting, green: text found, red: no text).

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
