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
  | { type: "process"; blob: Blob; autoCrop: boolean; tolerance: number };

export type WorkerOut =
  | { type: "warm" }
  | { type: "progress"; text: string }
  | { type: "done"; result: ProcessResult }
  | { type: "error"; message: string };

export type Receipt = {
  id: string;
  createdAt: number;
  image: Blob;
  mime: string;
  thumb: Blob;
  text: string;
  width: number;
  height: number;
  bytes: number;
};

export type Settings = {
  autoCrop: boolean;
  tolerance: number; // 0.70 to 0.99
  theme: "light" | "dark" | "system";
};
