// Afta 10 service worker. Its only job: show a friendly offline page when a page can't load.
// It never stores pages, prices, orders or anything private: every request still goes to the server.
const CACHE = "afta10-offline-v2";
const OFFLINE_FILES = ["/offline.html"]; // the logo is built into the page

self.addEventListener("install", (event) => {
  event.waitUntil(caches.open(CACHE).then((c) => c.addAll(OFFLINE_FILES)).then(() => self.skipWaiting()));
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener("fetch", (event) => {
  // Only page loads; everything else (pictures, data, forms) is left to the browser as normal.
  if (event.request.mode !== "navigate") return;
  event.respondWith(fetch(event.request).catch(() => caches.match("/offline.html", { cacheName: CACHE })));
});
