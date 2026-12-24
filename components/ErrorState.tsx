"use client";

import { useState } from "react";
import { CheckIcon, CopyIcon } from "./icons";

/** Full screen shown when a step fails. The user can copy the report for a coding agent. */
export default function ErrorState({ message, report, onRetry }: { message: string; report: string; onRetry: () => void }) {
  const [copy, setCopy] = useState<"idle" | "copied" | "failed">("idle");

  const copyReport = async () => {
    try {
      await navigator.clipboard.writeText(report);
      setCopy("copied");
    } catch {
      setCopy("failed");
    }
  };

  return (
    <div className="center error-state fade-in">
      <h2>That did not work</h2>
      <p className="muted" role="alert">{message}</p>
      <button className="btn primary large" onClick={onRetry}>
        Try again
      </button>
      <button className="btn" onClick={copyReport}>
        {copy === "copied" ? <CheckIcon size={20} /> : <CopyIcon size={20} />}
        <span aria-live="polite">{copy === "copied" ? "Copied" : "Copy error details"}</span>
      </button>
      <p className="muted small">Technical details only. No photos or receipt text.</p>
      {copy === "failed" && (
        <>
          <p className="warn small" role="alert">Could not copy. Select the text below and copy it.</p>
          <textarea readOnly value={report} rows={8} aria-label="Error details" onFocus={(e) => e.target.select()} />
        </>
      )}
    </div>
  );
}
