# Receipter

Receipter is an installable web app (PWA) that keeps your receipts on your own device. There is no account and nothing is uploaded.

1. Take a photo of a receipt, or upload one.
2. PaddleOCR (PP-OCRv4, running in your browser with ONNX Runtime Web) reads the photo.
3. The photo is cropped to the text, with a margin.
4. The image is compressed to AVIF with the Squoosh codecs (jSquash). A binary search finds the smallest quality where the OCR text still matches the original. Numbers such as totals and dates must always match.
5. The image, a thumbnail, and the text are saved in IndexedDB. The app asks the browser for persistent storage.

The Experimental card in Settings has a Compression method option: Progressive (default) starts at the smallest file (5% quality) and lets you press Less compression to raise the quality step by step until the photo looks good (More compression goes back down), or AI (the OCR search above).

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
