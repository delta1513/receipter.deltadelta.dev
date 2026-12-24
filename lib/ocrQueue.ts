// Background OCR queue. Reads receipts that have no OCR result, one at a time, in the OCR worker.
import { patchReceipt, pendingReceipts } from "./db";
import { ocrImage, releaseOcrWorker } from "./processor";
import { loadSettings } from "./settings";
import type { Receipt } from "./types";

const DEFAULT_QUALITY = 60;

type Listener = (r: Receipt) => void;
const listeners = new Set<Listener>();

/** Get each receipt record after the queue changed it. Returns an unsubscribe function. */
export function onReceiptUpdated(fn: Listener) {
  listeners.add(fn);
  return () => void listeners.delete(fn);
}

let running = false;
let again = false;
const failed = new Set<string>(); // receipts that failed in this session are not tried again

const held = new Set<string>(); // receipts that can still change on the confirmation screen

/** Keep the queue away from a receipt until releaseOcr() is called. */
export function holdOcr(id: string) {
  held.add(id);
}

export function releaseOcr(id: string) {
  held.delete(id);
  void startOcrQueue();
}

/** Start the queue. Does nothing when it already runs (the running queue will see new receipts). */
export async function startOcrQueue() {
  if (running) {
    again = true;
    return;
  }
  running = true;
  try {
    do {
      again = false;
      for (;;) {
        const next = (await pendingReceipts()).find((r) => !failed.has(r.id) && !held.has(r.id));
        if (!next) break;
        try {
          const res = await ocrImage(next.image, loadSettings().autoCrop, next.quality ?? DEFAULT_QUALITY);
          const patch: Partial<Receipt> = { text: res.text, ocr: res.text.trim() ? "done" : "none" };
          if (res.crop) {
            const c = res.crop;
            Object.assign(patch, { image: c.image, mime: c.mime, thumb: c.thumb, width: c.width, height: c.height, bytes: c.bytes });
          }
          const updated = await patchReceipt(next.id, patch);
          if (updated) listeners.forEach((fn) => fn(updated));
        } catch (e) {
          console.warn("[receipter] OCR failed for a receipt", e);
          failed.add(next.id);
        }
      }
    } while (again);
  } finally {
    running = false;
    releaseOcrWorker();
  }
}
