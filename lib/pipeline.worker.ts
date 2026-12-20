// Worker: OCR the photo, crop it, and find the smallest AVIF whose OCR text still matches.
import { loadOcr, runOcr, toCanvas } from "./ocr";
import { decodeAvif, encodeAvif, encodeWebp } from "./codec";
import { matches } from "./match";
import type { WorkerIn, WorkerOut, ProcessResult, EncodeResult } from "./types";

const MAX_SIDE = 2400;
const Q_MIN = 20;
const Q_MAX = 90;
const STEPS = 7;
const THUMB_W = 320;
const THUMB_MAX_H = 640;
const MARGIN = 0.08;

const post = (m: WorkerOut) => (self as unknown as Worker).postMessage(m);
const progress = (text: string) => post({ type: "progress", text });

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

type Candidate = { bytes: Uint8Array; mime: string; quality: number };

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

async function process(blob: Blob, autoCrop: boolean, tolerance: number, signal: { aborted: boolean }) {
  progress("Loading text reader…");
  await loadOcr();
  progress("Reading text…");
  const work = await loadWorkingCanvas(blob);
  const base = await runOcr(work, signal);

  let target = work;
  if (autoCrop) {
    progress("Cropping…");
    target = crop(work, base.lines);
  }
  const data = imageData(target);

  // Pick the encoder. AVIF first, WebP when AVIF is not available.
  let useWebp = false;
  const encode = async (q: number): Promise<Candidate> => {
    if (!useWebp) {
      try {
        return { bytes: await encodeAvif(data, q), mime: "image/avif", quality: q };
      } catch (e) {
        console.warn("AVIF failed, using WebP", e);
        useWebp = true;
      }
    }
    return { bytes: await encodeWebp(data, q), mime: "image/webp", quality: q };
  };
  const ocrOf = async (cand: Candidate) => {
    const img =
      cand.mime === "image/avif"
        ? await decodeAvif(cand.bytes)
        : imageData(await bmpToCanvas(new Blob([cand.bytes as BlobPart], { type: cand.mime })));
    return runOcr(toCanvas(img), signal);
  };

  let best: Candidate | null = null;
  let note = "";
  if (!base.text.trim()) {
    progress("No text found, using standard quality…");
    best = await encode(60);
    note = "No text was found, so the image used a standard quality.";
  } else {
    let lo = Q_MIN;
    let hi = Q_MAX;
    for (let step = 1; step <= STEPS && lo <= hi; step++) {
      if (signal.aborted) throw new Error("aborted");
      const q = Math.round((lo + hi) / 2);
      progress(`Compressing (step ${step}/${STEPS})…`);
      const cand = await encode(q);
      const res = await ocrOf(cand);
      const verdict = matches(base.text, res.text, tolerance);
      console.debug(`[receipter] step ${step} quality ${q}: ${cand.bytes.length} bytes, similarity ${verdict.similarity.toFixed(3)}, ${verdict.ok ? "pass" : "fail"}`);
      if (verdict.ok) {
        best = cand;
        hi = q - 1;
      } else {
        lo = q + 1;
      }
    }
    if (!best) {
      progress("Saving at high quality…");
      best = await encode(Q_MAX);
      note = "The text could not be matched at a lower quality, so the image kept a high quality.";
    }
  }

  progress("Saving…");
  const thumb = await thumbnail(target);
  const image = new Blob([best.bytes as BlobPart], { type: best.mime });
  const result: ProcessResult = {
    image,
    mime: best.mime,
    thumb,
    text: base.text,
    width: target.width,
    height: target.height,
    bytes: image.size,
    originalBytes: blob.size,
    quality: best.quality,
    cropped: target !== work,
    note,
  };
  return result;
}

// Progressive compression: encode the original photo once at a given quality. No OCR, no crop.
let cachedSrc: { blob: Blob; data: ImageData; canvas: OffscreenCanvas } | null = null;

async function encodeOnce(blob: Blob, quality: number): Promise<EncodeResult> {
  if (cachedSrc?.blob !== blob) {
    const canvas = await loadWorkingCanvas(blob);
    cachedSrc = { blob, canvas, data: imageData(canvas) };
  }
  const { data, canvas } = cachedSrc;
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

async function bmpToCanvas(b: Blob) {
  const bmp = await createImageBitmap(b);
  const c = new OffscreenCanvas(bmp.width, bmp.height);
  c.getContext("2d")!.drawImage(bmp, 0, 0);
  bmp.close();
  return c;
}

const signal = { aborted: false };
self.onmessage = async (e: MessageEvent<WorkerIn>) => {
  const m = e.data;
  try {
    if (m.type === "warm") {
      await loadOcr();
      post({ type: "warm" });
    } else if (m.type === "encode") {
      post({ type: "encoded", result: await encodeOnce(m.blob, m.quality) });
    } else if (m.type === "process") {
      signal.aborted = false;
      const result = await process(m.blob, m.autoCrop, m.tolerance, signal);
      post({ type: "done", result });
    }
  } catch (err) {
    post({ type: "error", message: err instanceof Error ? err.message : String(err) });
  }
};
