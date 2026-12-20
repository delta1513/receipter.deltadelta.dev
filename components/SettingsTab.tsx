"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { buildBackup, canShareFile, downloadFile, importBackup } from "@/lib/backup";
import { clearReceipts } from "@/lib/db";
import { EXPERIMENTAL_FLAGS } from "@/lib/settings";
import type { Settings } from "@/lib/types";
import InstallCard from "./InstallCard";
import Tip from "./Tip";
import {
  BackupIcon, ChevronIcon, CropIcon, FlaskIcon, ImportIcon, InfoIcon, ShareIcon, TextScanIcon, ThemeIcon, TrashIcon, UploadIcon,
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
  settings,
  onChange,
  onDataChanged,
  toast,
}: {
  settings: Settings;
  onChange: (s: Settings) => void;
  onDataChanged: () => void;
  toast: (msg: string) => void;
}) {
  const importRef = useRef<HTMLInputElement>(null);
  const [canShare, setCanShare] = useState(false);
  const [confirmClear, setConfirmClear] = useState(false);
  const [busy, setBusy] = useState(false);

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
      toast(`Imported ${added} receipt${added === 1 ? "" : "s"}${skipped ? `, skipped ${skipped} already here` : ""}.`);
    });
  };

  return (
    <section className="screen settings" aria-label="Settings">
      <h1>Settings</h1>

      <div className="panel">
        <label className="row-between">
          <Title icon={<CropIcon size={20} />}><strong>Auto-crop</strong><Tip label="Auto-crop" text="Trim the photo to the receipt text." /></Title>
          <input
            type="checkbox"
            className="switch"
            checked={settings.autoCrop}
            onChange={(e) => onChange({ ...settings, autoCrop: e.target.checked })}
          />
        </label>

        <div className="field">
          <div className="row-between">
            <Title icon={<TextScanIcon size={20} />}><strong>OCR tolerance</strong><Tip label="OCR tolerance" text="How much of the original text must still be readable after compression. Higher keeps more detail but makes bigger files. Numbers (totals, dates) must always match exactly." /></Title>
            <span className="value">{Math.round(settings.tolerance * 100)}%</span>
          </div>
          <input
            type="range"
            min={70}
            max={99}
            step={1}
            value={Math.round(settings.tolerance * 100)}
            onChange={(e) => onChange({ ...settings, tolerance: Number(e.target.value) / 100 })}
            aria-label="OCR tolerance"
          />
        </div>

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
        </button>
        <Link href="/about" className="btn wide">
          <InfoIcon /> About <ChevronIcon className="push" />
        </Link>
      </div>

      <div className="panel">
        <Title icon={<FlaskIcon size={26} />}><strong>Experimental</strong></Title>
        {(Object.keys(EXPERIMENTAL_FLAGS) as (keyof typeof EXPERIMENTAL_FLAGS)[]).map((key) => {
          const flag = EXPERIMENTAL_FLAGS[key];
          return (
            <label key={key} className="field">
              <span className="title-tip"><strong>{flag.label}</strong><Tip label={flag.label} text={flag.help} /></span>
              <select
                className="select"
                value={settings.experimental[key]}
                onChange={(e) =>
                  onChange({ ...settings, experimental: { ...settings.experimental, [key]: e.target.value as Settings["experimental"][typeof key] } })
                }
              >
                {flag.options.map((o) => (
                  <option key={o.value} value={o.value}>{o.label}</option>
                ))}
              </select>
            </label>
          );
        })}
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
