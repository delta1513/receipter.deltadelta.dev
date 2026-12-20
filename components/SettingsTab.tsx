"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { buildBackup, canShareFile, downloadFile, importBackup } from "@/lib/backup";
import { clearReceipts, listReceipts } from "@/lib/db";
import { formatBytes } from "@/lib/format";
import { onReceiptUpdated } from "@/lib/ocrQueue";
import type { Settings } from "@/lib/types";
import InstallCard from "./InstallCard";
import Tip from "./Tip";
import {
  BackupIcon, ChevronIcon, CropIcon, ImportIcon, InfoIcon, ShareIcon, ThemeIcon, TrashIcon, UploadIcon,
} from "./icons";
import type { ReactNode } from "react";

function Title({ icon, children }: { icon: ReactNode; children: ReactNode }) {
  return (
    <span className="title-tip">
      <span className="title-icon">{icon}</span>
      {children}
    </span>
  );
}

export default function SettingsTab({
  version,
  settings,
  onChange,
  onDataChanged,
  toast,
}: {
  version: number;
  settings: Settings;
  onChange: (s: Settings) => void;
  onDataChanged: () => void;
  toast: (msg: string) => void;
}) {
  const importRef = useRef<HTMLInputElement>(null);
  const [canShare, setCanShare] = useState(false);
  const [confirmClear, setConfirmClear] = useState(false);
  const [busy, setBusy] = useState(false);
  const [used, setUsed] = useState<number | null>(null);

  const refreshUsed = () =>
    listReceipts().then((rs) => setUsed(rs.reduce((n, r) => n + r.bytes, 0))).catch(() => {});

  useEffect(() => {
    void refreshUsed();
    return onReceiptUpdated(() => void refreshUsed());
  }, [version]);

  useEffect(() => {
    const ok = canShareFile(new File(["{}"], "x.json", { type: "application/json" }));
    void Promise.resolve().then(() => setCanShare(ok));
  }, []);

  const run = async (fn: () => Promise<void>) => {
    setBusy(true);
    try {
      await fn();
    } catch (e) {
      if (e instanceof DOMException && e.name === "AbortError") return;
      toast(e instanceof Error ? e.message : "Something went wrong.");
    } finally {
      setBusy(false);
    }
  };

  const doExport = () => run(async () => { downloadFile(await buildBackup()); toast("Backup downloaded."); });
  const doShare = () =>
    run(async () => {
      const file = await buildBackup();
      await navigator.share({ files: [file], title: "Receipter backup" });
    });
  const doImport = (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    e.target.value = "";
    if (!f) return;
    void run(async () => {
      const { added, skipped } = await importBackup(f);
      onDataChanged();
      void refreshUsed();
      toast(`Imported ${added} receipt${added === 1 ? "" : "s"}${skipped ? `, skipped ${skipped} already here` : ""}.`);
    });
  };

  return (
    <section className="screen settings" aria-label="Settings">
      <h1>Settings</h1>

      <div className="panel">
        <label className="row-between">
          <Title icon={<CropIcon size={20} />}><strong>Auto-crop</strong><Tip label="Auto-crop" text="After a receipt is saved, the app reads its text in the background. With Auto-crop on, it also trims the image to the text when that makes the file smaller." /></Title>
          <input
            type="checkbox"
            className="switch"
            checked={settings.autoCrop}
            onChange={(e) => onChange({ ...settings, autoCrop: e.target.checked })}
          />
        </label>

        <div className="field">
          <Title icon={<ThemeIcon size={20} />}><strong>Theme</strong></Title>
          <div className="segmented" role="radiogroup" aria-label="Theme">
            {(["light", "dark", "system"] as const).map((t) => (
              <button
                key={t}
                role="radio"
                aria-checked={settings.theme === t}
                className={settings.theme === t ? "on" : ""}
                onClick={() => onChange({ ...settings, theme: t })}
              >
                {t[0].toUpperCase() + t.slice(1)}
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className="panel">
        <Title icon={<BackupIcon size={20} />}><strong>Backup</strong><Tip label="Backup" text="Save all receipts and their text to one file, or restore them from one." /></Title>
        <input ref={importRef} type="file" accept="application/json,.json" hidden onChange={doImport} />
        <div className="btn-grid">
          <button className="btn" disabled={busy} onClick={doExport}>
            <UploadIcon /> Export
          </button>
          {canShare && (
            <button className="btn" disabled={busy} onClick={doShare}>
              <ShareIcon /> Share
            </button>
          )}
          <button className="btn" disabled={busy} onClick={() => importRef.current?.click()}>
            <ImportIcon /> Import
          </button>
        </div>
      </div>

      <InstallCard toast={toast} />

      <div className="panel">
        <button className="btn danger wide" onClick={() => setConfirmClear(true)}>
          <TrashIcon /> Clear all storage
          {used !== null && <span className="push">{formatBytes(used)}</span>}
        </button>
        <Link href="/about" className="btn wide">
          <InfoIcon /> About <ChevronIcon className="push" />
        </Link>
      </div>

      {confirmClear && (
        <div className="modal-backdrop fade-in" role="dialog" aria-modal="true" aria-label="Confirm clear">
          <div className="modal rise">
            <h2>Delete all receipts?</h2>
            <p className="muted">This removes every saved receipt from this device. Export a backup first if you may need them.</p>
            <div className="row">
              <button className="btn" onClick={() => setConfirmClear(false)}>Cancel</button>
              <button
                className="btn danger"
                onClick={() =>
                  run(async () => {
                    await clearReceipts();
                    setConfirmClear(false);
                    onDataChanged();
      void refreshUsed();
                    toast("All receipts deleted.");
                  })
                }
              >
                Delete all
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
