"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { BackIcon, CameraIcon, CheckIcon, CompressIcon, RetakeIcon, UploadIcon } from "./icons";
import { cancelProcessing, encodeImage, processImage } from "@/lib/processor";
import { saveReceipt } from "@/lib/db";
import { formatBytes } from "@/lib/format";
import type { EncodeResult, ProcessResult, Settings } from "@/lib/types";

/** Progressive compression: quality of the first image, and the steps after it. */
const FIRST_QUALITY = 80;
const QUALITY_STEPS = [80, 60, 40, 20, 10, 5];

type Step = EncodeResult & { url: string };

type Phase =
  | { kind: "progressive"; original: Blob; steps: Step[]; busy: boolean }
  | { kind: "idle" }
  | { kind: "live" }
  | { kind: "review"; blob: Blob; url: string; fromCamera: boolean }
  | { kind: "processing"; url: string; status: string }
  | { kind: "success"; result: ProcessResult }
  | { kind: "error"; message: string };

export default function CameraTab({
  settings,
  active,
  onSaved,
}: {
  settings: Settings;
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
      stepsRef.current.forEach((s) => URL.revokeObjectURL(s.url));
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
    stepsRef.current.forEach((s) => URL.revokeObjectURL(s.url));
    setSteps([]);
  };

  const makeStep = (r: EncodeResult): Step => ({ ...r, url: URL.createObjectURL(r.image) });

  const startProgressive = async (blob: Blob, url: string) => {
    setPhase({ kind: "processing", url, status: "Compressing…" });
    try {
      const first = makeStep(await encodeImage(blob, FIRST_QUALITY));
      setSteps([first]);
      setUrl(null);
      setPhase({ kind: "progressive", original: blob, steps: [first], busy: false });
    } catch (e) {
      setPhase({ kind: "error", message: e instanceof Error ? e.message : "Something went wrong." });
    }
  };

  const nextQuality = (steps: Step[]) => {
    const i = QUALITY_STEPS.indexOf(steps[steps.length - 1].quality);
    return QUALITY_STEPS[i + 1] as number | undefined;
  };

  const compressMore = async () => {
    if (phase.kind !== "progressive" || phase.busy) return;
    const { original, steps } = phase;
    const q = nextQuality(steps);
    if (q === undefined) return;
    setPhase({ ...phase, busy: true });
    try {
      const next = [...steps, makeStep(await encodeImage(original, q))];
      setSteps(next);
      setPhase({ kind: "progressive", original, steps: next, busy: false });
    } catch (e) {
      discardSteps();
      setPhase({ kind: "error", message: e instanceof Error ? e.message : "Something went wrong." });
    }
  };

  const stepBack = () => {
    if (phase.kind !== "progressive" || phase.busy) return;
    if (phase.steps.length <= 1) {
      discardSteps();
      setPhase({ kind: "idle" });
      return;
    }
    const steps = phase.steps.slice(0, -1);
    URL.revokeObjectURL(phase.steps[phase.steps.length - 1].url);
    setSteps(steps);
    setPhase({ ...phase, steps });
  };

  const saveProgressive = async () => {
    if (phase.kind !== "progressive" || phase.busy) return;
    const { original, steps } = phase;
    const cur = steps[steps.length - 1];
    setPhase({ ...phase, busy: true });
    try {
      await saveReceipt({
        id: crypto.randomUUID(),
        createdAt: Date.now(),
        image: cur.image,
        mime: cur.mime,
        thumb: cur.thumb,
        text: "",
        width: cur.width,
        height: cur.height,
        bytes: cur.bytes,
      });
      onSaved();
      discardSteps();
      setPhase({
        kind: "success",
        result: {
          image: cur.image, mime: cur.mime, thumb: cur.thumb, text: "", width: cur.width, height: cur.height,
          bytes: cur.bytes, originalBytes: original.size, quality: cur.quality, cropped: false, note: "",
        },
      });
    } catch (e) {
      setPhase({ kind: "error", message: e instanceof Error ? e.message : "Something went wrong." });
    }
  };

  const accept = async () => {
    if (phase.kind !== "review") return;
    const { blob, url } = phase;
    if (settings.experimental.compressionMethod === "progressive") return startProgressive(blob, url);
    setPhase({ kind: "processing", url, status: "Starting…" });
    try {
      const result = await processImage(
        blob,
        { autoCrop: settings.autoCrop, tolerance: settings.tolerance },
        (status) => setPhase((p) => (p.kind === "processing" ? { ...p, status } : p)),
      );
      await saveReceipt({
        id: crypto.randomUUID(),
        createdAt: Date.now(),
        image: result.image,
        mime: result.mime,
        thumb: result.thumb,
        text: result.text,
        width: result.width,
        height: result.height,
        bytes: result.bytes,
      });
      onSaved();
      setUrl(null);
      setPhase({ kind: "success", result });
    } catch (e) {
      setPhase({ kind: "error", message: e instanceof Error ? e.message : "Something went wrong." });
    }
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
        const cur = phase.steps[phase.steps.length - 1];
        const saved = Math.round((1 - cur.bytes / phase.original.size) * 100);
        const canCompress = nextQuality(phase.steps) !== undefined;
        return (
          <div className="pg fade-in">
            <div className="pg-stage">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={cur.url} alt="Compressed receipt" />
              <div className="pg-bar" aria-live="polite">
                <span>Quality {cur.quality}%</span>
                <span>
                  {formatBytes(cur.bytes)}
                  {saved !== 0 && ` (${saved > 0 ? "−" : "+"}${Math.abs(saved)}%)`}
                </span>
              </div>
              {phase.busy && (
                <div className="pg-busy" role="status" aria-label="Compressing">
                  <div className="spinner" />
                </div>
              )}
            </div>
            <div className="pg-actions">
              <button className="btn" onClick={stepBack} disabled={phase.busy} aria-label={phase.steps.length > 1 ? "Back to previous image" : "Back to capture"}>
                <BackIcon /> Back
              </button>
              <button className="btn primary" onClick={saveProgressive} disabled={phase.busy} aria-label="Save">
                <CheckIcon /> Save
              </button>
              <button className="btn" onClick={compressMore} disabled={phase.busy || !canCompress} aria-label="Compress more">
                <CompressIcon /> Compress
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
          <p className="muted">{phase.status}</p>
          {settings.experimental.compressionMethod === "ai" && (
            <p className="muted small">The first run downloads the text reader, so it can take a moment.</p>
          )}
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
          {phase.result.note && <p className="muted small">{phase.result.note}</p>}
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
