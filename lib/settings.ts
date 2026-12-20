import type { ExperimentalSettings, Settings } from "./types";

/**
 * Experimental feature flags. To add a flag: add it to `ExperimentalSettings` in lib/types.ts,
 * then add one entry here. The Settings screen reads this list to draw the controls.
 */
export const EXPERIMENTAL_FLAGS = {
  compressionMethod: {
    label: "Compression method",
    help: "AI reads the text and searches for the smallest quality that keeps it readable. Progressive starts at the smallest file (5% quality). Press Less compression to step the quality up until the photo looks good, then save.",
    default: "progressive",
    options: [
      { value: "ai", label: "AI" },
      { value: "progressive", label: "Progressive" },
    ],
  },
} as const satisfies Record<
  keyof ExperimentalSettings,
  {
    label: string;
    help: string;
    default: string;
    options: readonly { value: string; label: string }[];
  }
>;

export const DEFAULT_EXPERIMENTAL = Object.fromEntries(
  Object.entries(EXPERIMENTAL_FLAGS).map(([k, f]) => [k, f.default]),
) as ExperimentalSettings;

export const DEFAULT_SETTINGS: Settings = {
  autoCrop: true,
  tolerance: 0.95,
  theme: "light",
  experimental: DEFAULT_EXPERIMENTAL,
};
const KEY = "receipter.settings";

/** Keep only known flags with valid values. Older stored settings have no `experimental` key. */
function mergeExperimental(stored: unknown): ExperimentalSettings {
  const out: Record<string, string> = { ...DEFAULT_EXPERIMENTAL };
  if (stored && typeof stored === "object") {
    for (const [k, flag] of Object.entries(EXPERIMENTAL_FLAGS)) {
      const v = (stored as Record<string, unknown>)[k];
      if (flag.options.some((o) => o.value === v)) out[k] = v as string;
    }
  }
  return out as ExperimentalSettings;
}

export function loadSettings(): Settings {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) {
      const stored = JSON.parse(raw);
      return { ...DEFAULT_SETTINGS, ...stored, experimental: mergeExperimental(stored?.experimental) };
    }
  } catch {
    /* use defaults */
  }
  return DEFAULT_SETTINGS;
}

export function saveSettings(s: Settings) {
  localStorage.setItem(KEY, JSON.stringify(s));
}

export function applyTheme(theme: Settings["theme"]) {
  const dark = theme === "dark" || (theme === "system" && matchMedia("(prefers-color-scheme: dark)").matches);
  document.documentElement.dataset.theme = dark ? "dark" : "light";
  document.querySelector('meta[name="theme-color"]')?.setAttribute("content", dark ? "#121212" : "#fafaf7");
}
