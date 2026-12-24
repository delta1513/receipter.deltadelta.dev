"use client";

import { useState } from "react";
import KeepPicker from "./KeepPicker";
import { expiresAt, isExpired } from "@/lib/retention";
import { receiptDate, type KeepDays, type Receipt } from "@/lib/types";

/** Local date as yyyy-mm-dd for <input type="date">. */
const toInput = (ms: number) => {
  const d = new Date(ms);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};
/** yyyy-mm-dd to local noon, so a time zone change never moves the day. */
const fromInput = (v: string) => {
  const [y, m, d] = v.split("-").map(Number);
  return new Date(y, m - 1, d, 12).getTime();
};

export function DeleteDialog({ onCancel, onConfirm }: { onCancel: () => void; onConfirm: () => void }) {
  return (
    <div className="modal-backdrop fade-in" role="dialog" aria-modal="true" aria-label="Confirm delete" onClick={onCancel}>
      <div className="modal rise" onClick={(e) => e.stopPropagation()}>
        <h2>Delete this receipt?</h2>
        <p className="muted">It will be removed from this device. This cannot be undone.</p>
        <div className="row">
          <button className="btn" onClick={onCancel}>Cancel</button>
          <button className="btn danger" onClick={onConfirm}>Delete</button>
        </div>
      </div>
    </div>
  );
}

export function EditDialog({
  receipt,
  thumb,
  onCancel,
  onSave,
}: {
  receipt: Receipt;
  thumb?: string;
  onCancel: () => void;
  onSave: (date: number, keepDays?: KeepDays) => void;
}) {
  const [value, setValue] = useState(() => toInput(receiptDate(receipt)));
  const [keepDays, setKeepDays] = useState(receipt.keepDays);
  const [now] = useState(() => Date.now());
  const today = toInput(now);
  const retention = { createdAt: receipt.createdAt, keepDays };
  const deleteOn = expiresAt(retention);
  const expired = isExpired(retention, now);
  return (
    <div className="modal-backdrop fade-in" role="dialog" aria-modal="true" aria-label="Edit receipt" onClick={onCancel}>
      <form
        className="modal rise"
        onClick={(e) => e.stopPropagation()}
        onSubmit={(e) => {
          e.preventDefault();
          if (value) onSave(fromInput(value), keepDays);
        }}
      >
        <h2>Edit receipt</h2>
        {thumb && (
          // eslint-disable-next-line @next/next/no-img-element
          <img className="edit-thumb" src={thumb} alt="" />
        )}
        <label className="field">
          <strong>Date</strong>
          <input className="input" type="date" required value={value} max={today} onChange={(e) => setValue(e.target.value)} />
        </label>
        <div className="field">
          <strong>Delete after</strong>
          <KeepPicker value={keepDays} onChange={setKeepDays} />
          {deleteOn !== undefined && (
            <small className={expired ? "warn" : "muted"} role="status">
              {expired
                ? "You saved this receipt longer ago than that. It will be deleted when you press the button below."
                : `Will be deleted on ${new Date(deleteOn).toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" })}.`}
            </small>
          )}
        </div>
        <div className="row">
          <button type="button" className="btn" onClick={onCancel}>Cancel</button>
          <button type="submit" className={expired ? "btn danger" : "btn primary"} disabled={!value}>
            {expired ? "Save and delete" : "Save"}
          </button>
        </div>
      </form>
    </div>
  );
}
