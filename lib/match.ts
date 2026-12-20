// Compares the OCR text of a compressed image with the baseline text.

const NUMBER_RE = /\d[\d.,:/-]*\d|\d/g;

export function numericTokens(text: string): string[] {
  return (text.match(NUMBER_RE) ?? []).map((t) => t.replace(/[.,:/-]+$/, ""));
}

function normalize(text: string): string {
  return text.toLowerCase().replace(/\s+/g, " ").trim().slice(0, 6000);
}

// Levenshtein ratio: 1 means equal, 0 means nothing in common.
export function similarity(a: string, b: string): number {
  const x = normalize(a);
  const y = normalize(b);
  if (!x.length && !y.length) return 1;
  if (!x.length || !y.length) return 0;
  let prev = new Uint32Array(y.length + 1);
  let cur = new Uint32Array(y.length + 1);
  for (let j = 0; j <= y.length; j++) prev[j] = j;
  for (let i = 1; i <= x.length; i++) {
    cur[0] = i;
    for (let j = 1; j <= y.length; j++) {
      const cost = x.charCodeAt(i - 1) === y.charCodeAt(j - 1) ? 0 : 1;
      cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + cost);
    }
    [prev, cur] = [cur, prev];
  }
  return 1 - prev[y.length] / Math.max(x.length, y.length);
}

// Every number of the baseline must appear in the candidate (as a multiset).
export function numbersPreserved(baseline: string, candidate: string): boolean {
  const counts = new Map<string, number>();
  for (const t of numericTokens(candidate)) counts.set(t, (counts.get(t) ?? 0) + 1);
  for (const t of numericTokens(baseline)) {
    const n = counts.get(t) ?? 0;
    if (n === 0) return false;
    counts.set(t, n - 1);
  }
  return true;
}

export function matches(baseline: string, candidate: string, tolerance: number) {
  const sim = similarity(baseline, candidate);
  return { ok: numbersPreserved(baseline, candidate) && sim >= tolerance, similarity: sim };
}
