import { openDB, type DBSchema } from "idb";
import { isExpired } from "./retention";
import { receiptDate, type Receipt } from "./types";

interface ReceipterDB extends DBSchema {
  receipts: { key: string; value: Receipt; indexes: { createdAt: number } };
}

const dbPromise = () =>
  openDB<ReceipterDB>("receipter", 2, {
    async upgrade(db, oldVersion, _newVersion, tx) {
      if (oldVersion < 1) db.createObjectStore("receipts", { keyPath: "id" }).createIndex("createdAt", "createdAt");
      if (oldVersion >= 1 && oldVersion < 2) {
        // Receipts that already have text are done. The others wait for the background OCR.
        let cur = await tx.objectStore("receipts").openCursor();
        while (cur) {
          if (cur.value.ocr === undefined && cur.value.text.trim()) await cur.update({ ...cur.value, ocr: "done" });
          cur = await cur.continue();
        }
      }
    },
  });

export async function requestPersistence() {
  try {
    if (navigator.storage?.persist && !(await navigator.storage.persisted())) await navigator.storage.persist();
  } catch {
    /* not supported */
  }
}

export async function saveReceipt(r: Receipt) {
  await (await dbPromise()).put("receipts", r);
  void requestPersistence();
}

export async function listReceipts(): Promise<Receipt[]> {
  const all = await (await dbPromise()).getAll("receipts");
  return all.sort((a, b) => receiptDate(b) - receiptDate(a) || b.createdAt - a.createdAt);
}

export async function existingIds(): Promise<Set<string>> {
  return new Set(await (await dbPromise()).getAllKeys("receipts"));
}

export async function clearReceipts() {
  await (await dbPromise()).clear("receipts");
}

export async function deleteReceipt(id: string) {
  await (await dbPromise()).delete("receipts", id);
}

/** Delete every receipt whose "Delete after" time has passed. Returns how many were deleted. */
export async function deleteExpiredReceipts(): Promise<number> {
  const db = await dbPromise();
  const tx = db.transaction("receipts", "readwrite");
  const now = Date.now();
  let count = 0;
  for (let cur = await tx.store.openCursor(); cur; cur = await cur.continue()) {
    if (!isExpired(cur.value, now)) continue;
    await cur.delete();
    count++;
  }
  await tx.done;
  return count;
}

/** Receipts that the background OCR has not read yet, oldest first. */
export async function pendingReceipts(): Promise<Receipt[]> {
  const all = await (await dbPromise()).getAll("receipts");
  return all.filter((r) => r.ocr === undefined).sort((a, b) => a.createdAt - b.createdAt);
}

/** Change fields of one receipt. Reads the latest record first, so edits made meanwhile (such as the date) are kept. */
export async function patchReceipt(id: string, patch: Partial<Receipt>): Promise<Receipt | null> {
  const db = await dbPromise();
  const tx = db.transaction("receipts", "readwrite");
  const r = await tx.store.get(id);
  if (!r) return null;
  const next = { ...r, ...patch };
  await tx.store.put(next);
  await tx.done;
  return next;
}
