"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { listReceipts } from "@/lib/db";
import { formatBytes } from "@/lib/format";
import type { Receipt } from "@/lib/types";
import { SearchIcon, StorageIcon } from "./icons";

type Group = { key: string; label: string; year: number; items: Receipt[] };

export default function StorageTab({ active, version }: { active: boolean; version: number }) {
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

  const q = query.trim().toLowerCase();
  const filtered = useMemo(
    () => (receipts ?? []).filter((r) => !q || r.text.toLowerCase().includes(q)),
    [receipts, q],
  );

  const groups = useMemo(() => {
    const out: Group[] = [];
    for (const r of filtered) {
      const d = new Date(r.createdAt);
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
                    <button key={r.id} className="card" onClick={() => open(r)} aria-label={`Open receipt from ${new Date(r.createdAt).toLocaleDateString()}`}>
                      <div className="card-img">
                        {thumbs[r.id] && (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img src={thumbs[r.id]} alt="" loading="lazy" />
                        )}
                      </div>
                      <div className="card-meta">
                        <span>{new Date(r.createdAt).toLocaleDateString(undefined, { day: "numeric", month: "short" })}</span>
                        <span className="muted">{formatBytes(r.bytes)}</span>
                      </div>
                    </button>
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
    </section>
  );
}
