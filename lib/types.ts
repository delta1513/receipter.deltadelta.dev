export type ProcessResult = {
  image: Blob;
  mime: string;
  thumb: Blob;
  text: string;
  width: number;
  height: number;
  bytes: number;
  originalBytes: number;
  quality: number;
  cropped: boolean;
  note: string;
};

export type WorkerIn =
  | { type: "warm" }
  | { type: "process"; blob: Blob; autoCrop: boolean; tolerance: number }
  | { type: "encode"; blob: Blob; quality: number };

export type WorkerOut =
  | { type: "warm" }
  | { type: "progress"; text: string }
  | { type: "done"; result: ProcessResult }
  | { type: "encoded"; result: EncodeResult }
  | { type: "error"; message: string };

export type Receipt = {
  id: string;
  createdAt: number;
  /** The date the receipt is filed under. Set by the user. Falls back to createdAt. */
  date?: number;
  image: Blob;
  mime: string;
  thumb: Blob;
  text: string;
  width: number;
  height: number;
  bytes: number;
};

/** The date used to sort and group a receipt. */
export const receiptDate = (r: Pick<Receipt, "date" | "createdAt">) => r.date ?? r.createdAt;

/** Result of one plain encode (progressive compression). No OCR is run. */
export type EncodeResult = {
  image: Blob;
  mime: string;
  thumb: Blob;
  width: number;
  height: number;
  bytes: number;
  quality: number;
};

export type CompressionMethod = "ai" | "progressive";

/** Experimental feature flags. Define each flag in `EXPERIMENTAL_FLAGS` in lib/settings.ts. */
export type ExperimentalSettings = {
  compressionMethod: CompressionMethod;
};

export type Settings = {
  autoCrop: boolean;
  tolerance: number; // 0.70 to 0.99
  theme: "light" | "dark" | "system";
  experimental: ExperimentalSettings;
};
