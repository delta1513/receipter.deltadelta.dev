"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { CameraIcon, CheckIcon, CloseIcon, LessCompressionIcon, MoreCompressionIcon, RetakeIcon, UploadIcon } from "./icons";
import KeepPicker from "./KeepPicker";
import { cancelProcessing, encodeImage } from "@/lib/processor";
import { deleteReceipt, patchReceipt, saveReceipt } from "@/lib/db";
import { formatBytes } from "@/lib/format";
import { holdOcr, releaseOcr, startOcrQueue } from "@/lib/ocrQueue";
import type { EncodeResult, KeepDays } from "@/lib/types";

type Saved = { originalBytes: number; bytes: number };

/** Progressive compression: quality levels from the most to the least compressed. The first image uses the first level. */
const QUALITY_STEPS = [5, 10, 20, 40, 60, 80];
const START_INDEX = QUALITY_STEPS.indexOf(20);

type Step = EncodeResult & { url: string };

/** The confirmation screen. The receipt `id` is already saved and always holds the image that is shown. */
type Progressive = {
  kind: "progressive";
  id: string;
  original: Blob;
  steps: Step[];
  index: number;
  busy: "encode" | "save" | null;
  keepDays?: KeepDays;
  note?: string;
};

type Phase =
  | Progressive
  | { kind: "idle" }
  | { kind: "live" }
  | { kind: "review"; blob: Blob; url: string; fromCamera: boolean }
  | { kind: "processing"; url: string }
  | { kind: "success"; result: Saved }
  | { kind: "error"; message: string };

export default function CameraTab({
  active,
  onSaved,
}: {
  active: boolean;
  onSaved: () => void;
}) {
  const [phase, setPhase] = useState<Phase>({ kind: "idle" });
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const uploadRef = useRef<HTMLInputElement>(null);
  const captureRef = useRef<HTMLInputElement>(null);
  const urlRef = useRef<string | null>(null);
  const stepsRef = useRef<Step[]>([]);
  const savedIdRef = useRef<string | null>(null); // the receipt on the confirmation screen
  const mountedRef = useRef(true);

  const stopStream = useCallback(() => {
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
  }, []);

  /** The user left the confirmation screen: the background OCR can read the receipt now. */
  const release = useCallback(() => {
    if (!savedIdRef.current) return;
    releaseOcr(savedIdRef.current);
    savedIdRef.current = null;
  }, []);

  const setUrl = (blob: Blob | null) => {
    if (urlRef.current) URL.revokeObjectURL(urlRef.current);
    urlRef.current = blob ? URL.createObjectURL(blob) : null;
    return urlRef.current;
  };

  // Cleanup when this tab is cancelled (the parent changes the key) or closed.
  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      stopStream();
      cancelProcessing();
      release();
      if (urlRef.current) URL.revokeObjectURL(urlRef.current);
      stepsRef.current.forEach((s) => URL.revokeObjectURL(s.url));
    };
  }, [stopStream, release]);

  // Leaving the Camera tab closes the live camera and the confirmation screen.
  useEffect(() => {
    if (active || (phase.kind !== "live" && phase.kind !== "progressive")) return;
    stopStream();
    release();
    stepsRef.current.forEach((s) => URL.revokeObjectURL(s.url));
    stepsRef.current = [];
    queueMicrotask(() => setPhase({ kind: "idle" }));
  }, [active, phase.kind, stopStream, release]);

  // Attach the stream once the video element exists.
  useEffect(() => {
    if (phase.kind === "live" && videoRef.current && streamRef.current) {
      videoRef.current.srcObject = streamRef.current;
      void videoRef.current.play().catch(() => {});
    }
  }, [phase.kind]);

  const review = (blob: Blob, fromCamera: boolean) =>
    setPhase({ kind: "review", blob, url: setUrl(blob)!, fromCamera });

  const openCamera = async () => {
    if (!navigator.mediaDevices?.getUserMedia) return captureRef.current?.click();
    try {
      streamRef.current = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: { ideal: "environment" }, width: { ideal: 3840 }, height: { ideal: 2160 } },
        audio: false,
      });
      setPhase({ kind: "live" });
    } catch {
      captureRef.current?.click();
    }
  };

  const shutter = () => {
    const v = videoRef.current;
    if (!v || !v.videoWidth) return;
    const c = document.createElement("canvas");
    c.width = v.videoWidth;
    c.height = v.videoHeight;
    c.getContext("2d")!.drawImage(v, 0, 0);
    c.toBlob(
      (b) => {
        stopStream();
        if (b) review(b, true);
        else setPhase({ kind: "idle" });
      },
      "image/jpeg",
      0.92,
    );
  };

  const onFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    e.target.value = "";
    if (f) review(f, false);
  };

  const retake = () => {
    const again = phase.kind === "review" && phase.fromCamera;
    setUrl(null);
    setPhase({ kind: "idle" });
    if (again) void openCamera();
  };

  const discardSteps = () => {
    stepsRef.current.forEach((s) => URL.revokeObjectURL(s.url));
    stepsRef.current = [];
  };

  const makeStep = (r: EncodeResult): Step => ({ ...r, url: URL.createObjectURL(r.image) });

  /** The fields of a receipt that come from one encode. */
  const imageFields = ({ image, mime, thumb, width, height, bytes, quality }: Step) => ({
    image, mime, thumb, width, height, bytes, quality,
  });

  /** Change the confirmation screen. Does nothing when the user left it in the meantime. */
  const update = (id: string, patch: Partial<Progressive>) =>
    setPhase((p) => (p.kind === "progressive" && p.id === id ? { ...p, ...patch } : p));

  const fail = (e: unknown) => setPhase({ kind: "error", message: e instanceof Error ? e.message : "Something went wrong." });

  /** Encode, then save at once. The confirmation screen only shows a receipt that is already saved. */
  const startProgressive = async (blob: Blob, url: string) => {
    setPhase({ kind: "processing", url });
    try {
      const first = makeStep(await encodeImage(blob, QUALITY_STEPS[START_INDEX]));
      if (!mountedRef.current) return URL.revokeObjectURL(first.url);
      const steps: Step[] = [];
      steps[START_INDEX] = first;
      stepsRef.current = steps;
      const id = crypto.randomUUID();
      holdOcr(id);
      savedIdRef.current = id;
      await saveReceipt({ id, createdAt: Date.now(), text: "", ...imageFields(first) });
      onSaved();
      if (!mountedRef.current) return void startOcrQueue();
      setUrl(null);
      setPhase({ kind: "progressive", id, original: blob, steps, index: START_INDEX, busy: null });
    } catch (e) {
      release();
      discardSteps();
      fail(e);
    }
  };

  /** Move to another quality level and save it. Levels that were encoded before show at once. */
  const goToLevel = async (index: number) => {
    if (phase.kind !== "progressive" || phase.busy) return;
    if (index < 0 || index >= QUALITY_STEPS.length) return;
    const { id, original } = phase;
    let step = stepsRef.current[index];
    update(id, { busy: step ? "save" : "encode", note: undefined });
    try {
      if (!step) {
        step = makeStep(await encodeImage(original, QUALITY_STEPS[index]));
        if (savedIdRef.current !== id) return URL.revokeObjectURL(step.url);
        const next = stepsRef.current.slice(); // slice keeps the empty levels empty, so forEach skips them
        next[index] = step;
        stepsRef.current = next;
      }
      await patchReceipt(id, imageFields(step));
      onSaved();
      update(id, { steps: stepsRef.current, index, busy: null });
    } catch {
      update(id, { busy: null, note: "Could not change the compression. The receipt is saved as shown." });
    }
  };

  const chooseKeep = async (keepDays?: KeepDays) => {
    if (phase.kind !== "progressive") return;
    const { id, keepDays: before } = phase;
    update(id, { keepDays, note: undefined });
    try {
      await patchReceipt(id, { keepDays });
      onSaved();
    } catch {
      update(id, { keepDays: before, note: "Could not change this setting. The receipt is saved." });
    }
  };

  /** Retake: remove the saved receipt and go back to capture. */
  const retakeSaved = async () => {
    if (phase.kind !== "progressive" || phase.busy) return;
    const { id } = phase;
    update(id, { busy: "save", note: undefined });
    try {
      await deleteReceipt(id);
    } catch {
      update(id, { busy: null, note: "Could not remove this receipt. You can delete it in Storage." });
      return;
    }
    onSaved();
    release();
    discardSteps();
    setPhase({ kind: "idle" });
  };

  /** The receipt is saved already. This only closes the confirmation screen. */
  const done = () => {
    if (phase.kind !== "progressive" || phase.busy) return;
    const cur = phase.steps[phase.index];
    release();
    discardSteps();
    setPhase({ kind: "success", result: { bytes: cur.bytes, originalBytes: phase.original.size } });
  };

  const accept = () => {
    if (phase.kind === "review") void startProgressive(phase.blob, phase.url);
  };

  return (
    <section className="screen camera" aria-label="Camera">
      <input ref={uploadRef} type="file" accept="image/*" hidden onChange={onFile} data-testid="upload-input" />
      <input ref={captureRef} type="file" accept="image/*" capture="environment" hidden onChange={onFile} />

      {phase.kind === "idle" && (
        <div className="split fade-in">
          <button className="big-tile" onClick={() => uploadRef.current?.click()}>
            <UploadIcon size={56} />
            <span>Upload</span>
          </button>
          <button className="big-tile accent" onClick={openCamera}>
            <CameraIcon size={56} />
            <span>Capture now</span>
          </button>
        </div>
      )}

      {phase.kind === "live" && (
        <div className="live fade-in">
          <video ref={videoRef} playsInline muted autoPlay />
          <button className="shutter" onClick={shutter} aria-label="Take photo" />
        </div>
      )}

      {phase.kind === "review" && (
        <div className="review fade-in">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={phase.url} alt="Your photo" />
          <div className="prompt rise">
            <p>Looks good?</p>
            <div className="row">
              <button className="btn" onClick={retake}>
                <RetakeIcon /> Retake
              </button>
              <button className="btn primary" onClick={accept}>
                <CheckIcon /> Good
              </button>
            </div>
          </div>
        </div>
      )}

      {phase.kind === "progressive" && (() => {
        const cur = phase.steps[phase.index];
        const saved = Math.round((1 - cur.bytes / phase.original.size) * 100);
        return (
          <div className="pg fade-in">
            <div className="pg-stage">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={cur.url} alt="Compressed receipt" />
              <div className="pg-bar">
                <button className="pg-retake" onClick={retakeSaved} disabled={!!phase.busy} aria-label="Retake">
                  <CloseIcon size={18} /> Retake
                </button>
                <div className="pg-info" aria-live="polite">
                  <span>Quality {cur.quality}%</span>
                  <span>
                    {formatBytes(cur.bytes)}
                    {saved !== 0 && ` (${saved > 0 ? "−" : "+"}${Math.abs(saved)}%)`}
                  </span>
                </div>
              </div>
              {phase.busy === "encode" && (
                <div className="pg-busy" role="status" aria-label="Compressing">
                  <div className="spinner" />
                </div>
              )}
            </div>
            <div className="pg-actions">
              <button className="btn" onClick={() => goToLevel(phase.index + 1)} disabled={!!phase.busy || phase.index >= QUALITY_STEPS.length - 1}>
                <LessCompressionIcon /> Less compression
              </button>
              <button className="btn primary" onClick={done} disabled={!!phase.busy}>
                <CheckIcon size={28} /> Done
              </button>
              <button className="btn" onClick={() => goToLevel(phase.index - 1)} disabled={!!phase.busy || phase.index <= 0}>
                <MoreCompressionIcon /> More compression
              </button>
            </div>
            <div className="pg-keep">
              <span className="muted small">Receipt saved. Delete after:</span>
              <KeepPicker value={phase.keepDays} onChange={chooseKeep} />
              {phase.note && <p className="warn small" role="alert">{phase.note}</p>}
            </div>
          </div>
        );
      })()}

      {phase.kind === "processing" && (
        <div className="center fade-in" role="status">
          <div className="thumb-spin">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={phase.url} alt="" />
            <div className="spinner" />
          </div>
          <h2>Working on it</h2>
        </div>
      )}

      {phase.kind === "success" && (
        <div className="center fade-in">
          <div className="big-check pop">
            <CheckIcon size={72} />
          </div>
          <h2>Receipt saved</h2>
          <p className="muted">
            {formatBytes(phase.result.originalBytes)} → {formatBytes(phase.result.bytes)}
            {phase.result.originalBytes > phase.result.bytes &&
              ` (${Math.round((1 - phase.result.bytes / phase.result.originalBytes) * 100)}% smaller)`}
          </p>
          <button className="btn primary large" onClick={() => setPhase({ kind: "idle" })}>
            <CameraIcon /> Take another
          </button>
        </div>
      )}

      {phase.kind === "error" && (
        <div className="center fade-in" role="alert">
          <h2>That did not work</h2>
          <p className="muted">{phase.message}</p>
          <button className="btn primary large" onClick={() => setPhase({ kind: "idle" })}>
            Try again
          </button>
        </div>
      )}
    </section>
  );
}
