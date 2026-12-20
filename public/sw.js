// Receipter service worker: caches the app shell, the models and the wasm files so the app works offline.
const VERSION = "v1";
const CACHE = `receipter-${VERSION}`;
const PRECACHE = ["/", "/about/", "/manifest.webmanifest", "/icons/icon.svg", "/icons/icon-192.png"];
const HEAVY = ["/models/ch_PP-OCRv4_det_infer.onnx", "/models/ch_PP-OCRv4_rec_infer.onnx", "/models/ppocr_keys_v1.txt", "/ort/ort.wasm.min.mjs", "/ort/ort-wasm-simd-threaded.mjs", "/ort/ort-wasm-simd-threaded.wasm"];

self.addEventListener("install", (event) => {
  event.waitUntil(
    (async () => {
      const cache = await caches.open(CACHE);
      await cache.addAll(PRECACHE).catch(() => {});
      // Heavy files are cached in the background and never block the install.
      Promise.all(HEAVY.map((u) => cache.add(u).catch(() => {})));
      self.skipWaiting();
    })(),
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    (async () => {
      for (const k of await caches.keys()) if (k !== CACHE) await caches.delete(k);
      await self.clients.claim();
    })(),
  );
});

self.addEventListener("fetch", (event) => {
  const req = event.request;
  const url = new URL(req.url);
  if (req.method !== "GET" || url.origin !== location.origin) return;
  const immutable = url.pathname.startsWith("/_next/static/") || url.pathname.startsWith("/models/") || url.pathname.startsWith("/ort/");
  event.respondWith(
    (async () => {
      const cache = await caches.open(CACHE);
      const hit = await cache.match(req, { ignoreSearch: true });
      if (immutable && hit) return hit;
      try {
        const res = await fetch(req);
        if (res.ok) cache.put(req, res.clone());
        return res;
      } catch (e) {
        if (hit) return hit;
        if (req.mode === "navigate") return (await cache.match("/")) ?? Response.error();
        throw e;
      }
    })(),
  );
});
