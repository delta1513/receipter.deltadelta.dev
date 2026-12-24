export type WorkerIn =
  | { type: "encode"; blob: Blob; quality: number }
  | { type: "ocr"; blob: Blob; autoCrop: boolean; quality: number };

export type WorkerOut =
  | { type: "encoded"; result: EncodeResult }
  | { type: "ocred"; result: OcrJobResult }
  | { type: "error"; name: string; message: string; stack?: string };

/** Days after the save time at which a receipt is deleted. */
export type KeepDays = 30 | 90 | 365;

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
  /** Encode quality (1 to 100) used at capture. Used again when the background OCR crops the image. */
  quality?: number;
  /** OCR state. "done": text found. "none": OCR ran and found no text. Missing: OCR has not run yet. */
  ocr?: "done" | "none";
  /** "Delete after" setting. Missing: never. */
  keepDays?: KeepDays;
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

/** Result of the background OCR for one receipt. `crop` is set only when the cropped image is smaller. */
export type OcrJobResult = {
  text: string;
  crop: EncodeResult | null;
};

export type Settings = {
  autoCrop: boolean;
  theme: "light" | "dark" | "system";
};
