// Main-thread handles for the pipeline workers.
// The capture worker encodes images. The OCR worker reads stored receipts in the background.
// They are separate so that leaving the Camera tab (which cancels the capture worker) never stops the OCR queue.
import type { EncodeResult, OcrJobResult, WorkerIn, WorkerOut } from "./types";

let captureWorker: Worker | null = null;
let ocrWorker: Worker | null = null;

const make = () => new Worker(new URL("./pipeline.worker.ts", import.meta.url), { type: "module" });

export function cancelProcessing() {
  captureWorker?.terminate();
  captureWorker = null;
}

type ResultOf<T extends "encoded" | "ocred"> = Extract<WorkerOut, { type: T }> extends { result: infer R } ? R : never;

function request<T extends "encoded" | "ocred">(w: Worker, msg: WorkerIn, type: T, onFail: () => void): Promise<ResultOf<T>> {
  return new Promise((resolve, reject) => {
    const done = () => {
      w.removeEventListener("message", onMsg);
      w.removeEventListener("error", onErr);
    };
    const onMsg = (e: MessageEvent<WorkerOut>) => {
      const m = e.data;
      if (m.type === type) { done(); resolve((m as unknown as { result: ResultOf<T> }).result); }
      else if (m.type === "error") { done(); reject(Object.assign(new Error(m.message), { name: m.name, stack: m.stack })); }
    };
    const onErr = (e: ErrorEvent) => {
      done();
      onFail();
      // A crashed worker sends no stack trace, only a script position.
      const err = new Error(e.message || "Worker failed");
      if (e.filename) err.stack = `in the worker at ${e.filename}:${e.lineno}:${e.colno}`;
      reject(err);
    };

    w.addEventListener("message", onMsg);
    w.addEventListener("error", onErr);
    w.postMessage(msg);
  });
}

/** Encode the original image once at the given quality (1 to 100) in the worker. */
export function encodeImage(blob: Blob, quality: number): Promise<EncodeResult> {
  captureWorker ??= make();
  return request(captureWorker, { type: "encode", blob, quality }, "encoded", () => { captureWorker = null; });
}

/** Find the text of a stored receipt image. Crops to the text when `autoCrop` is on and the crop is smaller. */
export function ocrImage(blob: Blob, autoCrop: boolean, quality: number): Promise<OcrJobResult> {
  ocrWorker ??= make();
  return request(ocrWorker, { type: "ocr", blob, autoCrop, quality }, "ocred", () => { ocrWorker?.terminate(); ocrWorker = null; });
}

/** Free the OCR worker (and its models) when the queue is empty. */
export function releaseOcrWorker() {
  ocrWorker?.terminate();
  ocrWorker = null;
}
