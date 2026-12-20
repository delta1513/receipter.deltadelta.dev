// PaddleOCR (PP-OCRv4 det + rec) on ONNX Runtime Web. Runs inside the pipeline worker.
// Boxes are axis-aligned, which is enough for upright receipt photos.

export type Rgba = { data: Uint8ClampedArray; width: number; height: number };
export type OcrLine = { x0: number; y0: number; x1: number; y1: number; text: string; score: number };
export type OcrResult = { lines: OcrLine[]; text: string };

/* eslint-disable @typescript-eslint/no-explicit-any */
type Ort = any;
type Session = any;

const DET_MAX_SIDE = 1536;
const DET_THRESHOLD = 0.3;
const DET_BOX_SCORE = 0.5;
const UNCLIP_RATIO = 1.5;
const REC_HEIGHT = 48;
const REC_MIN_SCORE = 0.5;

let ortPromise: Promise<{ ort: Ort; det: Session; rec: Session; dict: string[] }> | null = null;

export function loadOcr() {
  if (!ortPromise) {
    ortPromise = (async () => {
      const ortUrl = "/ort/ort.wasm.min.mjs";
      const ort: Ort = await import(/* webpackIgnore: true */ /* turbopackIgnore: true */ ortUrl);
      ort.env.wasm.wasmPaths = "/ort/";
      ort.env.wasm.numThreads = 1;
      ort.env.wasm.proxy = false;
      const get = async (url: string) => {
        const res = await fetch(url);
        if (!res.ok) throw new Error(`Could not load ${url}`);
        return res;
      };
      const [detBuf, recBuf, dictText] = await Promise.all([
        get("/models/ch_PP-OCRv4_det_infer.onnx").then((r) => r.arrayBuffer()),
        get("/models/ch_PP-OCRv4_rec_infer.onnx").then((r) => r.arrayBuffer()),
        get("/models/ppocr_keys_v1.txt").then((r) => r.text()),
      ]);
      const opts = { executionProviders: ["wasm"], graphOptimizationLevel: "all" };
      const det = await ort.InferenceSession.create(new Uint8Array(detBuf), opts);
      const rec = await ort.InferenceSession.create(new Uint8Array(recBuf), opts);
      // Index 0 is the CTC blank. The dictionary file has one character per line. A space is added last.
      const dict = ["", ...dictText.split("\n").filter((l) => l.length > 0), " "];
      return { ort, det, rec, dict };
    })();
    ortPromise.catch(() => (ortPromise = null));
  }
  return ortPromise;
}

function makeCanvas(w: number, h: number) {
  const c = new OffscreenCanvas(w, h);
  const ctx = c.getContext("2d", { willReadFrequently: true })!;
  ctx.imageSmoothingQuality = "high";
  return { c, ctx };
}

export function toCanvas(img: Rgba) {
  const { c, ctx } = makeCanvas(img.width, img.height);
  ctx.putImageData(new ImageData(img.data as Uint8ClampedArray<ArrayBuffer>, img.width, img.height), 0, 0);
  return c;
}

async function detect(
  { ort, det }: { ort: Ort; det: Session },
  src: OffscreenCanvas,
): Promise<{ x0: number; y0: number; x1: number; y1: number }[]> {
  const scale = Math.min(1, DET_MAX_SIDE / Math.max(src.width, src.height));
  const w = Math.max(32, Math.ceil((src.width * scale) / 32) * 32);
  const h = Math.max(32, Math.ceil((src.height * scale) / 32) * 32);
  const { ctx } = makeCanvas(w, h);
  ctx.drawImage(src, 0, 0, w, h);
  const px = ctx.getImageData(0, 0, w, h).data;
  const plane = w * h;
  const input = new Float32Array(3 * plane);
  // Channel order is BGR. The mean and the std are the ImageNet values from the PaddleOCR config.
  const mean = [0.485, 0.456, 0.406];
  const std = [0.229, 0.224, 0.225];
  for (let i = 0; i < plane; i++) {
    input[i] = (px[i * 4 + 2] / 255 - mean[0]) / std[0];
    input[plane + i] = (px[i * 4 + 1] / 255 - mean[1]) / std[1];
    input[2 * plane + i] = (px[i * 4] / 255 - mean[2]) / std[2];
  }
  const out = await det.run({ [det.inputNames[0]]: new ort.Tensor("float32", input, [1, 3, h, w]) });
  const prob = out[det.outputNames[0]].data as Float32Array;

  const seen = new Uint8Array(plane);
  const stack = new Int32Array(plane);
  const boxes: { x0: number; y0: number; x1: number; y1: number }[] = [];
  const sx = src.width / w;
  const sy = src.height / h;
  for (let start = 0; start < plane; start++) {
    if (seen[start] || prob[start] <= DET_THRESHOLD) continue;
    let sp = 0;
    stack[sp++] = start;
    seen[start] = 1;
    let minX = w, minY = h, maxX = 0, maxY = 0, sum = 0, n = 0;
    while (sp > 0) {
      const p = stack[--sp];
      const x = p % w;
      const y = (p - x) / w;
      sum += prob[p];
      n++;
      if (x < minX) minX = x;
      if (x > maxX) maxX = x;
      if (y < minY) minY = y;
      if (y > maxY) maxY = y;
      if (x > 0 && !seen[p - 1] && prob[p - 1] > DET_THRESHOLD) { seen[p - 1] = 1; stack[sp++] = p - 1; }
      if (x < w - 1 && !seen[p + 1] && prob[p + 1] > DET_THRESHOLD) { seen[p + 1] = 1; stack[sp++] = p + 1; }
      if (y > 0 && !seen[p - w] && prob[p - w] > DET_THRESHOLD) { seen[p - w] = 1; stack[sp++] = p - w; }
      if (y < h - 1 && !seen[p + w] && prob[p + w] > DET_THRESHOLD) { seen[p + w] = 1; stack[sp++] = p + w; }
    }
    const bw = maxX - minX + 1;
    const bh = maxY - minY + 1;
    if (Math.min(bw, bh) < 3 || sum / n < DET_BOX_SCORE) continue;
    // Unclip: the model output is a shrunk text region, so grow it again.
    const d = (bw * bh * UNCLIP_RATIO) / (2 * (bw + bh));
    boxes.push({
      x0: Math.max(0, (minX - d) * sx),
      y0: Math.max(0, (minY - d) * sy),
      x1: Math.min(src.width, (maxX + 1 + d) * sx),
      y1: Math.min(src.height, (maxY + 1 + d) * sy),
    });
  }
  return boxes;
}

async function recognize(
  { ort, rec, dict }: { ort: Ort; rec: Session; dict: string[] },
  src: OffscreenCanvas,
  b: { x0: number; y0: number; x1: number; y1: number },
): Promise<{ text: string; score: number }> {
  const bw = b.x1 - b.x0;
  const bh = b.y1 - b.y0;
  const w = Math.max(16, Math.min(2400, Math.round((REC_HEIGHT * bw) / bh)));
  const { ctx } = makeCanvas(w, REC_HEIGHT);
  ctx.fillStyle = "#fff";
  ctx.fillRect(0, 0, w, REC_HEIGHT);
  ctx.drawImage(src, b.x0, b.y0, bw, bh, 0, 0, w, REC_HEIGHT);
  const px = ctx.getImageData(0, 0, w, REC_HEIGHT).data;
  const plane = w * REC_HEIGHT;
  const input = new Float32Array(3 * plane);
  for (let i = 0; i < plane; i++) {
    input[i] = (px[i * 4 + 2] / 255 - 0.5) / 0.5;
    input[plane + i] = (px[i * 4 + 1] / 255 - 0.5) / 0.5;
    input[2 * plane + i] = (px[i * 4] / 255 - 0.5) / 0.5;
  }
  const out = await rec.run({ [rec.inputNames[0]]: new ort.Tensor("float32", input, [1, 3, REC_HEIGHT, w]) });
  const t = out[rec.outputNames[0]];
  const steps = t.dims[1] as number;
  const classes = t.dims[2] as number;
  const data = t.data as Float32Array;
  let text = "";
  let last = -1;
  let sum = 0;
  let count = 0;
  for (let s = 0; s < steps; s++) {
    let best = 0;
    let bestV = -Infinity;
    const o = s * classes;
    for (let c = 0; c < classes; c++) {
      if (data[o + c] > bestV) { bestV = data[o + c]; best = c; }
    }
    if (best !== 0 && best !== last) {
      text += dict[best] ?? "";
      sum += bestV;
      count++;
    }
    last = best;
  }
  return { text, score: count ? sum / count : 0 };
}

// Joins boxes that sit on the same row into one text line, top to bottom.
function layout(lines: OcrLine[]): string {
  const sorted = [...lines].sort((a, b) => (a.y0 + a.y1) / 2 - (b.y0 + b.y1) / 2);
  const rows: OcrLine[][] = [];
  for (const l of sorted) {
    const mid = (l.y0 + l.y1) / 2;
    const row = rows.find((r) => {
      const ref = r[0];
      const h = Math.min(ref.y1 - ref.y0, l.y1 - l.y0);
      return Math.abs((ref.y0 + ref.y1) / 2 - mid) < h / 2;
    });
    if (row) row.push(l);
    else rows.push([l]);
  }
  return rows.map((r) => r.sort((a, b) => a.x0 - b.x0).map((l) => l.text).join(" ")).join("\n");
}

export async function runOcr(img: OffscreenCanvas, signal?: { aborted: boolean }): Promise<OcrResult> {
  const m = await loadOcr();
  const boxes = await detect(m, img);
  const lines: OcrLine[] = [];
  for (const b of boxes) {
    if (signal?.aborted) throw new Error("aborted");
    const r = await recognize(m, img, b);
    if (r.score >= REC_MIN_SCORE && r.text.trim()) lines.push({ ...b, text: r.text.trim(), score: r.score });
  }
  return { lines, text: layout(lines) };
}
