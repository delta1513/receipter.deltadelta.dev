import type { Settings } from "./types";

const KEY = "receipter.settings";

export const DEFAULT_SETTINGS: Settings = {
  autoCrop: true,
  theme: "light",
};

/** Older stored settings can have removed keys. Keep only known keys with valid values. */
export function loadSettings(): Settings {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) {
      const stored = JSON.parse(raw);
      return {
        autoCrop: typeof stored?.autoCrop === "boolean" ? stored.autoCrop : DEFAULT_SETTINGS.autoCrop,
        theme: ["light", "dark", "system"].includes(stored?.theme) ? stored.theme : DEFAULT_SETTINGS.theme,
      };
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
