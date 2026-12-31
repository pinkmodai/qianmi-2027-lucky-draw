const CACHE_NAME = "ssq-blindbox-v55";
const MAX_DYNAMIC_ENTRIES = 96;
const CORE_ASSETS = [
  "./",
  "./index.html",
  "./styles.css?v=55",
  "./visual-refresh.css?v=55",
  "./app.js?v=55",
  "./shared/fortunes.js",
  "./src/scenes.js",
  "./src/analytics.js",
  "./src/audio.js",
  "./src/share-card.js",
  "./src/utils.js",
  "./poster.html",
  "./poster.css",
  "./poster.js",
  "./manifest.webmanifest",
  "./assets/icon.svg",
  "./assets/brand/qianmi-horizontal.png",
  "./assets/fonts/MaShanZheng-subset.woff2",
  "./assets/fonts/SmileySans-subset.woff2",
  "./assets/vendor/qrcode.js",
  "./assets/vendor/canvas-confetti.js",
];
const CORE_URLS = new Set(CORE_ASSETS.map((asset) => new URL(asset, self.location.href).href));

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

async function trimDynamicCache() {
  const cache = await caches.open(CACHE_NAME);
  const keys = await cache.keys();
  // 只清理动态缓存，不淘汰 CORE_ASSETS（否则离线壳会被先删掉）
  const dynamicKeys = keys.filter(
    (request) => new URL(request.url).origin === self.location.origin && !CORE_URLS.has(request.url),
  );
  if (dynamicKeys.length <= MAX_DYNAMIC_ENTRIES) return;
  const overflow = dynamicKeys.length - MAX_DYNAMIC_ENTRIES;
  await Promise.all(dynamicKeys.slice(0, overflow).map((request) => cache.delete(request)));
}

self.addEventListener("fetch", (event) => {
  if (event.request.method !== "GET") return;
  const requestUrl = new URL(event.request.url);
  if (requestUrl.origin !== self.location.origin) return;
  if (
    requestUrl.pathname.startsWith("/api/") ||
    requestUrl.pathname.endsWith(".mp3") ||
    requestUrl.pathname.endsWith(".m4a")
  ) {
    return;
  }

  // 页面导航走网络优先：在线时总能拿到最新 HTML，离线再回退缓存
  if (event.request.mode === "navigate") {
    const isHomePage = requestUrl.pathname.endsWith("/") || requestUrl.pathname.endsWith("/index.html");
    event.respondWith(
      fetch(event.request)
        .then((response) => {
          if (response && response.status === 200) {
            const copy = response.clone();
            // 只有抽签首页才写入离线壳 ./index.html，其它页面（poster/admin 等）按自身 URL 缓存
            const cacheKey = isHomePage ? "./index.html" : event.request;
            caches.open(CACHE_NAME).then((cache) => cache.put(cacheKey, copy));
          }
          return response;
        })
        .catch(async () => {
          const cached = await caches.match(isHomePage ? "./index.html" : event.request);
          return cached || caches.match("./index.html");
        }),
    );
    return;
  }

  event.respondWith(
    caches.match(event.request).then((cached) => {
      if (cached) return cached;
      return fetch(event.request)
        .then((response) => {
          if (!response || response.status !== 200 || response.type === "opaque") return response;
          const copy = response.clone();
          caches.open(CACHE_NAME).then((cache) => {
            cache.put(event.request, copy).then(trimDynamicCache).catch(() => {});
          });
          return response;
        })
        .catch(() => {
          if (event.request.mode === "navigate") return caches.match("./index.html");
          return Response.error();
        });
    }),
  );
});
