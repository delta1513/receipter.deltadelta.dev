"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { deleteExpiredReceipts, deleteReceipt, listReceipts, patchReceipt } from "@/lib/db";
import { formatBytes } from "@/lib/format";
import { isExpired } from "@/lib/retention";
import { receiptDate, type Receipt } from "@/lib/types";
import { onReceiptUpdated } from "@/lib/ocrQueue";
import { CheckIcon, CloseIcon, PencilIcon, SearchIcon, SpinnerIcon, StorageIcon, TrashIcon } from "./icons";
import { DeleteDialog, EditDialog } from "./ReceiptDialogs";

function OcrPill({ state }: { state: Receipt["ocr"] }) {
  const kind = state === "done" ? "done" : state === "none" ? "none" : "wait";
  const label = kind === "done" ? "Text found" : kind === "none" ? "No text found" : "Reading text";
  return (
    <span className={`ocr-pill ${kind}`} role="img" aria-label={`OCR: ${label}`}>
      OCR
      {kind === "done" ? <CheckIcon size={13} /> : kind === "none" ? <CloseIcon size={13} /> : <SpinnerIcon size={13} />}
    </span>
  );
}

type Group = { key: string; label: string; year: number; items: Receipt[] };

export default function StorageTab({ active, version, onDataChanged, toast }: { active: boolean; version: number; onDataChanged: () => void; toast: (m: string) => void }) {
  const [deleting, setDeleting] = useState<Receipt | null>(null);
  const [editing, setEditing] = useState<Receipt | null>(null);
  const [receipts, setReceipts] = useState<Receipt[] | null>(null);
  const [query, setQuery] = useState("");
  const [thumbs, setThumbs] = useState<Record<string, string>>({});
  const scroller = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!active) return;
    let cancelled = false;
    let urls: Record<string, string> = {};
    void listReceipts().then((r) => {
      if (cancelled) return;
      for (const x of r) urls[x.id] = URL.createObjectURL(x.thumb);
      setReceipts(r);
      setThumbs(urls);
    });
    return () => {
      cancelled = true;
      Object.values(urls).forEach((u) => URL.revokeObjectURL(u));
      urls = {};
    };
  }, [active, version]);

  // Live updates from the background OCR queue.
  useEffect(
    () =>
      onReceiptUpdated((u) => {
        setReceipts((list) => list && list.map((r) => (r.id === u.id ? { ...u, date: r.date } : r)));
        setThumbs((t) => {
          if (!t[u.id]) return t;
          URL.revokeObjectURL(t[u.id]);
          return { ...t, [u.id]: URL.createObjectURL(u.thumb) };
        });
      }),
    [],
  );

  const q = query.trim().toLowerCase();
  const filtered = useMemo(
    () => (receipts ?? []).filter((r) => !q || r.text.toLowerCase().includes(q)),
    [receipts, q],
  );

  const groups = useMemo(() => {
    const out: Group[] = [];
    for (const r of filtered) {
      const d = new Date(receiptDate(r));
      const key = `${d.getFullYear()}-${d.getMonth()}`;
      let g = out[out.length - 1];
      if (!g || g.key !== key) {
        g = { key, label: d.toLocaleString(undefined, { month: "long", year: "numeric" }), year: d.getFullYear(), items: [] };
        out.push(g);
      }
      g.items.push(r);
    }
    return out;
  }, [filtered]);

  const years = useMemo(() => [...new Set(groups.map((g) => g.year))], [groups]);

  const open = (r: Receipt) => {
    const url = URL.createObjectURL(r.image);
    window.open(url, "_blank");
    setTimeout(() => URL.revokeObjectURL(url), 10 * 60 * 1000);
  };

  const jump = (year: number) => {
    const el = scroller.current?.querySelector<HTMLElement>(`[data-year="${year}"]`);
    el?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  const seenYears = new Set<number>();

  return (
    <section className="screen storage" aria-label="Storage">
      <div className="searchbar">
        <SearchIcon size={20} />
        <input
          type="search"
          placeholder="Search receipts"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          aria-label="Search receipts"
        />
      </div>
      <div className="list-wrap">
        <div className="list" ref={scroller}>
          {receipts && receipts.length === 0 && (
            <div className="empty fade-in">
              <StorageIcon size={56} />
              <h2>No receipts yet</h2>
              <p className="muted">Snap or upload a receipt and it will show up here.</p>
            </div>
          )}
          {receipts && receipts.length > 0 && groups.length === 0 && (
            <div className="empty fade-in">
              <SearchIcon size={48} />
              <p className="muted">Nothing matches “{query}”.</p>
            </div>
          )}
          {groups.map((g) => {
            const first = !seenYears.has(g.year);
            seenYears.add(g.year);
            return (
              <div key={g.key} className="group fade-in" data-year={first ? g.year : undefined}>
                <h3>{g.label}</h3>
                <div className="grid">
                  {g.items.map((r) => (
                    <div key={r.id} className="card">
                      <button className="card-open" onClick={() => open(r)} aria-label={`Open receipt from ${new Date(receiptDate(r)).toLocaleDateString()}`}>
                      <div className="card-img">
                        {thumbs[r.id] && (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img src={thumbs[r.id]} alt="" loading="lazy" />
                        )}
                        <OcrPill state={r.ocr} />
                      </div>
                      <div className="card-meta">
                        <span>{new Date(receiptDate(r)).toLocaleDateString(undefined, { day: "numeric", month: "short" })}</span>
                        <span className="muted">{formatBytes(r.bytes)}</span>
                      </div>
                      </button>
                      <div className="card-actions">
                        <button className="card-del" onClick={() => setDeleting(r)} aria-label="Delete receipt">
                          <TrashIcon size={18} />
                        </button>
                        <button className="card-edit" onClick={() => setEditing(r)} aria-label="Edit receipt">
                          <PencilIcon size={18} />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            );
          })}
        </div>
        {years.length > 0 && (
          <nav className="years" aria-label="Jump to year">
            {years.map((y) => (
              <button key={y} onClick={() => jump(y)}>
                {y}
              </button>
            ))}
          </nav>
        )}
      </div>
      {deleting && (
        <DeleteDialog
          onCancel={() => setDeleting(null)}
          onConfirm={async () => {
            await deleteReceipt(deleting.id);
            setDeleting(null);
            onDataChanged();
            toast("Receipt deleted.");
          }}
        />
      )}
      {editing && (
        <EditDialog
          receipt={editing}
          thumb={thumbs[editing.id]}
          onCancel={() => setEditing(null)}
          onSave={async (date, keepDays) => {
            await patchReceipt(editing.id, { date, keepDays });
            const gone = isExpired({ createdAt: editing.createdAt, keepDays });
            if (gone) await deleteExpiredReceipts();
            setEditing(null);
            onDataChanged();
            toast(gone ? "Receipt deleted." : "Receipt updated.");
          }}
        />
      )}
    </section>
  );
}
