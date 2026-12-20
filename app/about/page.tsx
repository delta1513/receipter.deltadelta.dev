import Link from "next/link";
import type { Metadata } from "next";

export const metadata: Metadata = { title: "About · Receipter" };

export default function About() {
  return (
    <main className="doc">
      <Link href="/" className="back">← Back to Receipter</Link>
      <h1>About</h1>
      <p>
        One day when I wanted to claim some insurance on a parcel I sent, I got asked for a receipt so that I can show proof of the value of the item I was sending. I don&apos;t store receipts, so I wasn&apos;t able to finish the claim. I was far from devastated, more closer to mildly annoyed. From then-on I had this idea to make a totally self-hosted receipt tracking app without all the bloat of a full-stack application. Something that&apos;s static and runs locally on your phone is great, and even better if it&apos;s just a plain web app, so here it is!
      </p>
      <p>
        Receipter is an offline-first receipt-tracking web-app that aims to store images locally as efficiently as possible and allow you to search them to get back to them when you need to.
      </p>
      <p>
        This app is totally vibe-coded by myself and can run completely offline with a very tiny impact on storage. You can find the source code{" "}
        <a href="https://github.com/delta1513/receipter.deltadelta.dev">here</a> and you can visit my homepage at{" "}
        <a href="https://deltadelta.dev">deltadelta.dev</a> to browse all the other stuff that I make.
      </p>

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
