"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { CameraIcon, CheckIcon, CloseIcon, LessCompressionIcon, MoreCompressionIcon, RetakeIcon, UploadIcon } from "./icons";
import ErrorState from "./ErrorState";
import KeepPicker from "./KeepPicker";
import { cancelProcessing, encodeImage } from "@/lib/processor";
import { patchReceipt, saveReceipt } from "@/lib/db";
import { errorReport } from "@/lib/errorReport";
import { formatBytes } from "@/lib/format";
import { startOcrQueue } from "@/lib/ocrQueue";
import type { EncodeResult, KeepDays } from "@/lib/types";

type Saved = { originalBytes: number; bytes: number };

/** Progressive compression: quality levels from the most to the least compressed. The first image uses the first level. */
const QUALITY_STEPS = [5, 10, 20, 40, 60, 80];
const START_INDEX = QUALITY_STEPS.indexOf(20);

type Step = EncodeResult & { url: string };

/** `steps` has one slot for each quality level. A level that was not encoded is empty or `undefined`. */
const revokeSteps = (steps: (Step | undefined)[]) => steps.forEach((s) => s && URL.revokeObjectURL(s.url));

type Phase =
  | { kind: "progressive"; original: Blob; steps: Step[]; index: number; busy: boolean }
  | { kind: "idle" }
  | { kind: "live" }
  | { kind: "review"; blob: Blob; url: string; fromCamera: boolean }
  | { kind: "processing"; url: string }
  | { kind: "success"; id: string; result: Saved; keepDays?: KeepDays; failed?: boolean }
  | { kind: "error"; message: string; report: string };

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

  const stopStream = useCallback(() => {
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
  }, []);

  const setUrl = (blob: Blob | null) => {
    if (urlRef.current) URL.revokeObjectURL(urlRef.current);
    urlRef.current = blob ? URL.createObjectURL(blob) : null;
    return urlRef.current;
  };

  // Cleanup when this tab is cancelled (the parent changes the key) or closed.
  useEffect(
    () => () => {
      stopStream();
      cancelProcessing();
      if (urlRef.current) URL.revokeObjectURL(urlRef.current);
      revokeSteps(stepsRef.current);
    },
    [stopStream],
  );

  // Leaving the Camera tab closes the live camera.
  useEffect(() => {
    if (!active && phase.kind === "live") {
      stopStream();
      queueMicrotask(() => setPhase({ kind: "idle" }));
    }
  }, [active, phase.kind, stopStream]);

  // Attach the stream once the video element exists.
  useEffect(() => {
    if (phase.kind === "live" && videoRef.current && streamRef.current) {
      videoRef.current.srcObject = streamRef.current;
      void videoRef.current.play().catch(() => {});
    }
  }, [phase.kind]);

  const fail = (e: unknown, step: string, details?: Record<string, string | number>) =>
    setPhase({
      kind: "error",
      message: e instanceof Error ? e.message : "Something went wrong.",
      report: errorReport(e, step, details),
    });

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

  const setSteps = (steps: Step[]) => {
    stepsRef.current = steps;
  };

  const discardSteps = () => {
    revokeSteps(stepsRef.current);
    setSteps([]);
  };

  const makeStep = (r: EncodeResult): Step => ({ ...r, url: URL.createObjectURL(r.image) });

  const startProgressive = async (blob: Blob, url: string) => {
    setPhase({ kind: "processing", url });
    try {
      const first = makeStep(await encodeImage(blob, QUALITY_STEPS[START_INDEX]));
      const steps: Step[] = [];
      steps[START_INDEX] = first;
      setSteps(steps);
      setUrl(null);
      setPhase({ kind: "progressive", original: blob, steps, index: START_INDEX, busy: false });
    } catch (e) {
      fail(e, "compress the photo", { quality: QUALITY_STEPS[START_INDEX], "photo type": blob.type, "photo bytes": blob.size });
    }
  };

  /** Move to another quality level. Levels that were encoded before show at once. */
  const goToLevel = async (index: number) => {
    if (phase.kind !== "progressive" || phase.busy) return;
    if (index < 0 || index >= QUALITY_STEPS.length) return;
    const { original } = phase;
    if (stepsRef.current[index]) {
      setPhase({ ...phase, index });
      return;
    }
    setPhase({ ...phase, busy: true });
    try {
      const step = makeStep(await encodeImage(original, QUALITY_STEPS[index]));
      const steps = [...stepsRef.current];
      steps[index] = step;
      setSteps(steps);
      setPhase({ kind: "progressive", original, steps, index, busy: false });
    } catch (e) {
      discardSteps();
      fail(e, "change the compression", { quality: QUALITY_STEPS[index], "photo type": original.type, "photo bytes": original.size });
    }
  };

  const leaveProgressive = () => {
    if (phase.kind !== "progressive" || phase.busy) return;
    discardSteps();
    setPhase({ kind: "idle" });
  };

  const saveProgressive = async () => {
    if (phase.kind !== "progressive" || phase.busy) return;
    const { original, steps, index } = phase;
    const cur = steps[index];
    setPhase({ ...phase, busy: true });
    try {
      const id = crypto.randomUUID();
      await saveReceipt({
        id,
        createdAt: Date.now(),
        image: cur.image,
        mime: cur.mime,
        thumb: cur.thumb,
        text: "",
        width: cur.width,
        height: cur.height,
        bytes: cur.bytes,
        quality: cur.quality,
      });
      onSaved();
      void startOcrQueue();
      discardSteps();
      setPhase({
        kind: "success",
        id,
        result: { bytes: cur.bytes, originalBytes: original.size },
      });
    } catch (e) {
      fail(e, "save the receipt", { quality: cur.quality, "image type": cur.mime, "image bytes": cur.bytes });
    }
  };

  /** The receipt is saved already. This changes its "Delete after" setting. */
  const chooseKeep = async (keepDays?: KeepDays) => {
    if (phase.kind !== "success") return;
    const { id, keepDays: before } = phase;
    const update = (patch: { keepDays?: KeepDays; failed: boolean }) =>
      setPhase((p) => (p.kind === "success" && p.id === id ? { ...p, ...patch } : p));
    update({ keepDays, failed: false });
    try {
      await patchReceipt(id, { keepDays });
    } catch {
      update({ keepDays: before, failed: true });
    }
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
                <button className="pg-retake" onClick={leaveProgressive} disabled={phase.busy} aria-label="Retake">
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
              {phase.busy && (
                <div className="pg-busy" role="status" aria-label="Compressing">
                  <div className="spinner" />
                </div>
              )}
            </div>
            <div className="pg-actions">
              <button className="btn" onClick={() => goToLevel(phase.index + 1)} disabled={phase.busy || phase.index >= QUALITY_STEPS.length - 1}>
                <LessCompressionIcon /> Less compression
              </button>
              <button className="btn primary" onClick={saveProgressive} disabled={phase.busy} aria-label="Save">
                <CheckIcon size={28} /> Save
              </button>
              <button className="btn" onClick={() => goToLevel(phase.index - 1)} disabled={phase.busy || phase.index <= 0}>
                <MoreCompressionIcon /> More compression
              </button>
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
          <div className="keep-field">
            <strong>Delete after</strong>
            <KeepPicker value={phase.keepDays} onChange={chooseKeep} />
            {phase.failed && (
              <p className="warn small" role="alert">Could not change this setting. The receipt is saved.</p>
            )}
          </div>
          <button className="btn primary large" onClick={() => setPhase({ kind: "idle" })}>
            <CameraIcon /> Take another
          </button>
        </div>
      )}

      {phase.kind === "error" && (
        <ErrorState message={phase.message} report={phase.report} onRetry={() => setPhase({ kind: "idle" })} />
      )}
    </section>
  );
}
