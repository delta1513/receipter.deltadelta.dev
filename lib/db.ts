import { openDB, type DBSchema } from "idb";
import { receiptDate, type Receipt } from "./types";

interface ReceipterDB extends DBSchema {
  receipts: { key: string; value: Receipt; indexes: { createdAt: number } };
}

const dbPromise = () =>
  openDB<ReceipterDB>("receipter", 1, {
    upgrade(db) {
      db.createObjectStore("receipts", { keyPath: "id" }).createIndex("createdAt", "createdAt");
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

export async function setReceiptDate(id: string, date: number) {
  const db = await dbPromise();
  const r = await db.get("receipts", id);
  if (r) await db.put("receipts", { ...r, date });
}
