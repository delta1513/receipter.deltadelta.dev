import { existingIds, listReceipts, saveReceipt } from "./db";
import { isExpired, KEEP_OPTIONS } from "./retention";
import type { Receipt } from "./types";

type BackupItem = Omit<Receipt, "image" | "thumb"> & { image: string; thumb: string };
type Backup = { app: "receipter"; version: 1; exportedAt: number; receipts: BackupItem[] };

const toDataUrl = (b: Blob) =>
  new Promise<string>((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(r.result as string);
    r.onerror = () => reject(r.error);
    r.readAsDataURL(b);
  });
const fromDataUrl = async (u: string) => (await fetch(u)).blob();

export async function buildBackup(): Promise<File> {
  const receipts = await listReceipts();
  const items: BackupItem[] = [];
  for (const r of receipts) {
    items.push({ ...r, image: await toDataUrl(r.image), thumb: await toDataUrl(r.thumb) });
  }
  const backup: Backup = { app: "receipter", version: 1, exportedAt: Date.now(), receipts: items };
  const stamp = new Date().toISOString().slice(0, 10);
  return new File([JSON.stringify(backup)], `receipter-backup-${stamp}.json`, { type: "application/json" });
}

export async function importBackup(file: File): Promise<{ added: number; skipped: number }> {
  let data: Backup;
  try {
    data = JSON.parse(await file.text());
  } catch {
    throw new Error("This file is not a valid backup.");
  }
  if (data?.app !== "receipter" || !Array.isArray(data.receipts)) throw new Error("This file is not a Receipter backup.");
  const have = await existingIds();
  let added = 0;
  let skipped = 0;
  for (const it of data.receipts) {
    if (have.has(it.id)) { skipped++; continue; }
    // Items without an OCR state wait for the background OCR, unless they already have text.
    const ocr = it.ocr ?? (it.text?.trim() ? "done" : undefined);
    // A receipt that is past its "Delete after" time is kept: the user asked to restore it.
    const keepDays = KEEP_OPTIONS.some((o) => o.days === it.keepDays) && !isExpired(it) ? it.keepDays : undefined;
    await saveReceipt({ ...it, text: it.text ?? "", ocr, keepDays, image: await fromDataUrl(it.image), thumb: await fromDataUrl(it.thumb) });
    added++;
  }
  return { added, skipped };
}

export function downloadFile(file: File) {
  const url = URL.createObjectURL(file);
  const a = document.createElement("a");
  a.href = url;
  a.download = file.name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 10000);
}

export function canShareFile(file: File) {
  return typeof navigator.canShare === "function" && navigator.canShare({ files: [file] });
}
