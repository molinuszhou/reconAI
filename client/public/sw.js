const CACHE_NAME = "reconai-field-pilot-v3";
const STATIC_PRECACHE = [
  "/field-pilot",
  "/manifest.webmanifest",
  "/brand/reconai-icon.png",
  "/brand/reconai-horizontal-dark.png",
  "/brand/reconai-horizontal-light.png",
];

const MEDIA_EXT_RE = /\.(?:mp4|webm|m3u8|ts)$/i;

self.addEventListener("install", event => {
  event.waitUntil(
    caches.open(CACHE_NAME).then(cache => cache.addAll(STATIC_PRECACHE).catch(() => undefined))
  );
  self.skipWaiting();
});

self.addEventListener("activate", event => {
  event.waitUntil(
    caches.keys().then(keys =>
      Promise.all(keys.filter(k => k !== CACHE_NAME).map(k => caches.delete(k)))
    )
  );
  self.clients.claim();
});

self.addEventListener("fetch", event => {
  const req = event.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);

  // Never intercept Range requests, storage/media routes, or video streams
  if (
    req.headers.has("range") ||
    url.pathname.startsWith("/media/") ||
    url.pathname.startsWith("/storage/") ||
    url.pathname.startsWith("/manus-storage/") ||
    MEDIA_EXT_RE.test(url.pathname)
  ) {
    return;
  }

  // Network-first for HTML navigations and API/tRPC queries
  if (req.mode === "navigate" || url.pathname.startsWith("/api/")) {
    event.respondWith(
      fetch(req)
        .then(res => {
          if (res.status === 200 && url.origin === self.location.origin) {
            const copy = res.clone();
            caches.open(CACHE_NAME).then(c => c.put(req, copy));
          }
          return res;
        })
        .catch(() => caches.match(req))
    );
    return;
  }

  // Stale-while-revalidate for static assets & Field Pilot shell (200 only, never 206)
  event.respondWith(
    caches.match(req).then(cached => {
      const networkFetch = fetch(req)
        .then(res => {
          if (res.status === 200 && url.origin === self.location.origin) {
            const copy = res.clone();
            caches.open(CACHE_NAME).then(c => c.put(req, copy));
          }
          return res;
        })
        .catch(() => cached);
      return cached || networkFetch;
    })
  );
});
