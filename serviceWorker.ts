import type { Plugin } from "vite";

/** What the built game is made of beyond the bundle: the files `public/` copies as they are. */
const PUBLIC = [
  "/manifest.webmanifest", "/icon.svg", "/icon-192.png", "/icon-512.png", "/apple-touch-icon.png",
  // The repair shop's look and the decoder its meshes need (DSM-55).
  "/models/repair-shop.glb", "/draco/draco_wasm_wrapper.js", "/draco/draco_decoder.wasm",
  // The Metro, the Muscle car's look (src/parts/car/metro.ts).
  "/models/geo-metro.glb",
];

/**
 * The service worker's code: it keeps every file of this build, so the game installed on a phone
 * plays with no signal. A page is asked of the network first (a new build shows when online);
 * everything else, its name hashed, comes from the cache. A new build's version drops the old cache.
 */
export const swSource = (files: string[], version: string) => `const CACHE = "drift-sim-${version}";
const FILES = ${JSON.stringify(files)};
self.addEventListener("install", (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(FILES)));
  self.skipWaiting();
});
self.addEventListener("activate", (e) => {
  e.waitUntil(
    caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim()),
  );
});
self.addEventListener("fetch", (e) => {
  const r = e.request;
  if (r.method !== "GET" || new URL(r.url).origin !== location.origin) return;
  if (r.mode === "navigate") {
    e.respondWith(
      fetch(r)
        .then((res) => {
          const copy = res.clone();
          caches.open(CACHE).then((c) => c.put(r, copy));
          return res;
        })
        .catch(() => caches.match(r, { ignoreVary: true }).then((m) => m || caches.match("/index.html", { ignoreVary: true }))),
    );
    return;
  }
  // Module scripts are asked with an Origin header, the cached copies without; Vary would keep them apart.
  e.respondWith(caches.match(r, { ignoreVary: true }).then((m) => m || fetch(r)));
});
`;

/** Writes `sw.js` into the build, listing that build's files. */
export const serviceWorker = (): Plugin => ({
  name: "service-worker",
  apply: "build",
  // After Vite has added the HTML pages to the bundle.
  enforce: "post",
  generateBundle(_, bundle) {
    const files = ["/", ...Object.keys(bundle).map((f) => `/${f}`), ...PUBLIC].sort();
    let hash = 0;
    for (const ch of files.join()) hash = (hash * 31 + ch.charCodeAt(0)) | 0;
    this.emitFile({ type: "asset", fileName: "sw.js", source: swSource(files, (hash >>> 0).toString(36)) });
  },
});
