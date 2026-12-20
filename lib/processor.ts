// Main-thread handle for the pipeline worker. Cancelling terminates the worker.
import type { EncodeResult, ProcessResult, WorkerIn, WorkerOut } from "./types";

let worker: Worker | null = null;

function getWorker() {
  worker ??= new Worker(new URL("./pipeline.worker.ts", import.meta.url), { type: "module" });
  return worker;
}

export function warmUp() {
  getWorker().postMessage({ type: "warm" } satisfies WorkerIn);
}

export function cancelProcessing() {
  worker?.terminate();
  worker = null;
}

export function processImage(
  blob: Blob,
  opts: { autoCrop: boolean; tolerance: number },
  onProgress: (text: string) => void,
): Promise<ProcessResult> {
  return new Promise((resolve, reject) => {
    const w = getWorker();
    const done = () => {
      w.removeEventListener("message", onMsg);
      w.removeEventListener("error", onErr);
    };
    const onMsg = (e: MessageEvent<WorkerOut>) => {
      const m = e.data;
      if (m.type === "progress") onProgress(m.text);
      else if (m.type === "done") { done(); resolve(m.result); }
      else if (m.type === "error") { done(); reject(new Error(m.message)); }
    };
    const onErr = (e: ErrorEvent) => { done(); reject(new Error(e.message || "Worker failed")); };
    w.addEventListener("message", onMsg);
    w.addEventListener("error", onErr);
    w.postMessage({ type: "process", blob, ...opts } satisfies WorkerIn);
  });
}

/** Encode the original image once at the given quality (1 to 100) in the worker. */
export function encodeImage(blob: Blob, quality: number): Promise<EncodeResult> {
  return new Promise((resolve, reject) => {
    const w = getWorker();
    const done = () => {
      w.removeEventListener("message", onMsg);
      w.removeEventListener("error", onErr);
    };
    const onMsg = (e: MessageEvent<WorkerOut>) => {
      const m = e.data;
      if (m.type === "encoded") { done(); resolve(m.result); }
      else if (m.type === "error") { done(); reject(new Error(m.message)); }
    };
    const onErr = (e: ErrorEvent) => { done(); reject(new Error(e.message || "Worker failed")); };
    w.addEventListener("message", onMsg);
    w.addEventListener("error", onErr);
    w.postMessage({ type: "encode", blob, quality } satisfies WorkerIn);
  });
}
