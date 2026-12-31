const CACHE_NAME = "ssq-blindbox-v41";
const CORE_ASSETS = [
  "./",
  "./index.html",
  "./styles.css",
  "./visual-refresh.css",
  "./app.js",
  "./poster.html",
  "./poster.css",
  "./poster.js",
  "./manifest.webmanifest",
  "./assets/icon.svg",
  "./assets/brand/qianmi-horizontal.png",
  "./assets/fonts/MaShanZheng-Regular-v18.ttf",
  "./assets/fonts/SmileySans-Oblique.woff2",
  "./assets/vendor/qrcode.js",
  "./assets/vendor/canvas-confetti.js",
  ...Array.from({ length: 36 }, (_, index) => {
    const id = String(index + 1).padStart(2, "0");
    return `./assets/fortune-final/${id}.jpg`;
  }),
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(CACHE_NAME)
      .then((cache) => cache.addAll(CORE_ASSETS))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((key) => key !== CACHE_NAME).map((key) => caches.delete(key))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener("fetch", (event) => {
  if (event.request.method !== "GET") return;
  const requestUrl = new URL(event.request.url);
  if (requestUrl.origin !== self.location.origin) return;
  if (requestUrl.pathname.startsWith("/api/") || requestUrl.pathname.endsWith(".mp3")) return;

  event.respondWith(
    caches.match(event.request).then((cached) => {
      if (cached) return cached;
      return fetch(event.request)
        .then((response) => {
          if (!response || response.status !== 200 || response.type === "opaque") return response;
          const copy = response.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(event.request, copy));
          return response;
        })
        .catch(() => {
          if (event.request.mode === "navigate") return caches.match("./index.html");
          return Response.error();
        });
    }),
  );
});
