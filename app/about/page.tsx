import Link from "next/link";
import type { Metadata } from "next";

export const metadata: Metadata = { title: "About · Receipter" };

export default function About() {
  return (
    <main className="doc">
      <Link href="/" className="back">← Back to Receipter</Link>
      <h1>About</h1>
      <p className="muted">Under construction</p>

      <h2>Credits</h2>
      <ul>
        <li>
          <a href="https://github.com/PaddlePaddle/PaddleOCR">PaddleOCR</a> (PP-OCRv4 text detection and recognition models), Apache-2.0. Model files are packaged by{" "}
          <a href="https://github.com/gutenye/ocr">@gutenye/ocr-models</a>.
        </li>
        <li>
          <a href="https://github.com/microsoft/onnxruntime">ONNX Runtime Web</a>, MIT.
        </li>
        <li>
          <a href="https://github.com/GoogleChromeLabs/squoosh">Squoosh</a> codecs through{" "}
          <a href="https://github.com/jamsinclair/jSquash">jSquash</a> (AVIF and WebP), Apache-2.0.
        </li>
        <li>
          <a href="https://github.com/jakearchibald/idb">idb</a>, ISC.
        </li>
      </ul>
    </main>
  );
}
