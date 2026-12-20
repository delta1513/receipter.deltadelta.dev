// Squoosh codecs (jSquash) used in the worker. The single-thread AVIF encoder is used on purpose:
// the multi-thread build needs cross-origin isolation, which a static host does not give by default.
import avifEncModule from "@jsquash/avif/codec/enc/avif_enc.js";
import { initEmscriptenModule } from "@jsquash/avif/utils.js";
import { defaultOptions as avifDefaults } from "@jsquash/avif/meta.js";
import avifDecode from "@jsquash/avif/decode.js";
import webpEncode from "@jsquash/webp/encode.js";

/* eslint-disable @typescript-eslint/no-explicit-any */
let enc: Promise<any> | null = null;

export async function encodeAvif(img: ImageData, quality: number): Promise<Uint8Array> {
  enc ??= initEmscriptenModule(avifEncModule as any, undefined, undefined);
  const m = await enc;
  const out = m.encode(new Uint8Array(img.data.buffer), img.width, img.height, {
    ...avifDefaults,
    quality,
    speed: 8,
  });
  if (!out) throw new Error("AVIF encoding failed");
  return new Uint8Array(out.buffer);
}

export async function decodeAvif(bytes: Uint8Array): Promise<ImageData> {
  const copy = bytes.slice().buffer;
  return (await avifDecode(copy as ArrayBuffer)) as ImageData;
}

export async function encodeWebp(img: ImageData, quality: number): Promise<Uint8Array> {
  return new Uint8Array(await webpEncode(img, { quality }));
}
