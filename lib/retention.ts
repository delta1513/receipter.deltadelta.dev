// "Delete after" setting of a receipt. The time counts from when the receipt was saved (`createdAt`),
// not from the date that the user can edit.
import type { KeepDays, Receipt } from "./types";

export const KEEP_OPTIONS: { days: KeepDays | undefined; label: string }[] = [
  { days: 30, label: "30 days" },
  { days: 90, label: "90 days" },
  { days: 365, label: "1 year" },
  { days: undefined, label: "Never" },
];

const DAY_MS = 24 * 60 * 60 * 1000;

/** When the receipt is to be deleted. Undefined: never. */
export const expiresAt = (r: Pick<Receipt, "createdAt" | "keepDays">) =>
  r.keepDays ? r.createdAt + r.keepDays * DAY_MS : undefined;

export const isExpired = (r: Pick<Receipt, "createdAt" | "keepDays">, now = Date.now()) => {
  const at = expiresAt(r);
  return at !== undefined && at <= now;
};
