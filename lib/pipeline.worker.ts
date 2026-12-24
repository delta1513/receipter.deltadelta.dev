// Worker: plain encode at a given quality (capture), and background OCR with optional crop (stored receipts).
import { loadOcr, runOcr, toCanvas } from "./ocr";
import { decodeAvif, encodeAvif, encodeWebp } from "./codec";
import type { WorkerIn, WorkerOut, EncodeResult, OcrJobResult } from "./types";

const MAX_SIDE = 2400;
const THUMB_W = 320;
const THUMB_MAX_H = 640;
const MARGIN = 0.08;

const post = (m: WorkerOut) => (self as unknown as Worker).postMessage(m);

async function loadWorkingCanvas(blob: Blob) {
  const bmp = await createImageBitmap(blob, { imageOrientation: "from-image" });
  const s = Math.min(1, MAX_SIDE / Math.max(bmp.width, bmp.height));
  const w = Math.max(1, Math.round(bmp.width * s));
  const h = Math.max(1, Math.round(bmp.height * s));
  const c = new OffscreenCanvas(w, h);
  const ctx = c.getContext("2d")!;
  ctx.fillStyle = "#fff";
  ctx.fillRect(0, 0, w, h);
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(bmp, 0, 0, w, h);
  bmp.close();
  return c;
}

function crop(src: OffscreenCanvas, boxes: { x0: number; y0: number; x1: number; y1: number }[]) {
  if (!boxes.length) return src;
  const mx = src.width * MARGIN;
  const my = src.height * MARGIN;
  const x0 = Math.max(0, Math.floor(Math.min(...boxes.map((b) => b.x0)) - mx));
  const y0 = Math.max(0, Math.floor(Math.min(...boxes.map((b) => b.y0)) - my));
  const x1 = Math.min(src.width, Math.ceil(Math.max(...boxes.map((b) => b.x1)) + mx));
  const y1 = Math.min(src.height, Math.ceil(Math.max(...boxes.map((b) => b.y1)) + my));
  const w = x1 - x0;
  const h = y1 - y0;
  if (w < 16 || h < 16 || (w >= src.width * 0.98 && h >= src.height * 0.98)) return src;
  const c = new OffscreenCanvas(w, h);
  c.getContext("2d")!.drawImage(src, x0, y0, w, h, 0, 0, w, h);
  return c;
}

function imageData(c: OffscreenCanvas) {
  return c.getContext("2d", { willReadFrequently: true })!.getImageData(0, 0, c.width, c.height);
}

async function thumbnail(c: OffscreenCanvas): Promise<Blob> {
  const w = Math.min(THUMB_W, c.width);
  const fullH = Math.round((c.height * w) / c.width);
  const h = Math.min(THUMB_MAX_H, fullH);
  const t = new OffscreenCanvas(w, h);
  const ctx = t.getContext("2d", { willReadFrequently: true })!;
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(c, 0, 0, c.width, (h * c.width) / w, 0, 0, w, h);
  try {
    const bytes = await encodeWebp(ctx.getImageData(0, 0, w, h), 80);
    return new Blob([bytes as BlobPart], { type: "image/webp" });
  } catch {
    return t.convertToBlob({ type: "image/jpeg", quality: 0.8 });
  }
}

// Progressive compression: encode the original photo once at a given quality. No OCR, no crop.
let cachedSrc: { blob: Blob; canvas: OffscreenCanvas } | null = null;

async function encodeCanvas(canvas: OffscreenCanvas, quality: number): Promise<EncodeResult> {
  const data = imageData(canvas);
  let bytes: Uint8Array;
  let mime = "image/avif";
  try {
    bytes = await encodeAvif(data, quality);
  } catch (e) {
    console.warn("AVIF failed, using WebP", e);
    bytes = await encodeWebp(data, quality);
    mime = "image/webp";
  }
  const image = new Blob([bytes as BlobPart], { type: mime });
  return { image, mime, thumb: await thumbnail(canvas), width: canvas.width, height: canvas.height, bytes: image.size, quality };
}

async function encodeOnce(blob: Blob, quality: number): Promise<EncodeResult> {
  if (cachedSrc?.blob !== blob) cachedSrc = { blob, canvas: await loadWorkingCanvas(blob) };
  return encodeCanvas(cachedSrc.canvas, quality);
}

// Background OCR for one stored receipt: find the text, crop to it when that saves space, read the text.
async function loadStored(blob: Blob) {
  try {
    return await loadWorkingCanvas(blob);
  } catch (e) {
    if (blob.type !== "image/avif") throw e;
    return toCanvas(await decodeAvif(new Uint8Array(await blob.arrayBuffer())));
  }
}

async function ocrOne(blob: Blob, autoCrop: boolean, quality: number): Promise<OcrJobResult> {
  await loadOcr();
  const work = await loadStored(blob);
  const res = await runOcr(work);
  let cropped: EncodeResult | null = null;
  if (autoCrop && res.lines.length) {
    const c = crop(work, res.lines);
    if (c !== work) {
      const r = await encodeCanvas(c, quality);
      if (r.bytes < blob.size) cropped = r;
    }
  }
  return { text: res.text, crop: cropped };
}

self.onmessage = async (e: MessageEvent<WorkerIn>) => {
  const m = e.data;
  try {
    if (m.type === "encode") {
      post({ type: "encoded", result: await encodeOnce(m.blob, m.quality) });
    } else if (m.type === "ocr") {
      post({ type: "ocred", result: await ocrOne(m.blob, m.autoCrop, m.quality) });
    }
  } catch (err) {
    const { name, message, stack } = err instanceof Error ? err : new Error(String(err));
    post({ type: "error", name, message, stack });
  }
};
