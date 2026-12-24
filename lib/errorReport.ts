// The text that the user copies from the error screen and gives to a coding agent.
// It holds technical data only. Do not add photos, receipt text, or other user content.

const SOURCE = "https://github.com/delta1513/receipter.deltadelta.dev";

export function errorReport(error: unknown, step: string, details: Record<string, string | number> = {}): string {
  const e = error instanceof Error ? error : new Error(String(error));
  const lines = (entries: Record<string, string | number>) => Object.entries(entries).map(([k, v]) => `- ${k}: ${v}`);
  return [
    "Receipter error report. Find the cause of this error and fix it.",
    "",
    `Source code: ${SOURCE}`,
    `Build commit: ${process.env.NEXT_PUBLIC_COMMIT}`,
    `Time: ${new Date().toISOString()}`,
    `Failed step: ${step}`,
    `Error: ${e.name}: ${e.message}`,
    "",
    "Stack trace (minified). The last line of each script names its source map, in the same folder (until the next deploy):",
    e.stack || "not available",
    "",
    "Details:",
    ...lines(details),
    "",
    "Environment:",
    ...lines({
      Page: location.origin + location.pathname,
      "User agent": navigator.userAgent,
      Window: `${window.innerWidth}x${window.innerHeight} at ${window.devicePixelRatio}x`,
      "Installed app": window.matchMedia("(display-mode: standalone)").matches ? "yes" : "no",
      Online: navigator.onLine ? "yes" : "no",
    }),
  ].join("\n");
}
