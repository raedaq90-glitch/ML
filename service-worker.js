// service-worker.js
const CACHE_NAME = "cop-ksa-v1";
const ASSETS = [
  "./",
  "./index.html",
  "./styles.css",
  "./app.js",
  "./manifest.json",
  "./icons/icon-192.png",
  "./icons/icon-512.png"
];

// أثناء التثبيت: نحفظ الأصول الأساسية (precaching)
self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(ASSETS))
  );
  self.skipWaiting();
});

// أثناء التفعيل: نحذف أي كاش قديم
self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k)))
    )
  );
  self.clients.claim();
});

// أثناء الجلب: نحاول من الكاش أولاً، ثم الشبكة، ونحدّث الكاش للأصول من نفس النطاق
self.addEventListener("fetch", (event) => {
  const req = event.request;

  // دعم التنقلات (SPA): لو فشل، أعد index.html من الكاش
  if (req.mode === "navigate") {
    event.respondWith(
      fetch(req).catch(() => caches.match("./index.html"))
    );
    return;
  }

  event.respondWith(
    caches.match(req).then((cached) => {
      if (cached) return cached;
      return fetch(req).then((res) => {
        // نخزّن فقط الطلبات GET ومن نفس الأصل
        try {
          const url = new URL(req.url);
          if (req.method === "GET" && url.origin === location.origin && res.ok) {
            const clone = res.clone();
            caches.open(CACHE_NAME).then((c) => c.put(req, clone));
          }
        } catch (_) {}
        return res;
      });
    })
  );
});
