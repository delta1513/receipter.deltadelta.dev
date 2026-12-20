// Copies the OCR models and the ONNX Runtime files from node_modules into public/.
// The copies are git-ignored. This script runs before `dev` and `build`.
import { copyFileSync, mkdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const copy = (from, toDir, name) => {
  mkdirSync(join(root, "public", toDir), { recursive: true });
  copyFileSync(join(root, "node_modules", from), join(root, "public", toDir, name ?? from.split("/").pop()));
};

for (const f of ["ch_PP-OCRv4_det_infer.onnx", "ch_PP-OCRv4_rec_infer.onnx", "ppocr_keys_v1.txt"]) {
  copy(`@gutenye/ocr-models/assets/${f}`, "models");
}
for (const f of ["ort.wasm.min.mjs", "ort-wasm-simd-threaded.mjs", "ort-wasm-simd-threaded.wasm"]) {
  copy(`onnxruntime-web/dist/${f}`, "ort");
}
console.log("copy-assets: done");
