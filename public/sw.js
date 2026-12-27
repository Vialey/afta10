// Afta 10 service worker: shows a friendly offline page when a page can't load, and shows phone notifications.
// It never stores pages, prices, orders or anything private: every request still goes to the server.
const CACHE = "afta10-offline-v3";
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

// Phone notifications. The server sends only an order number and what happened (src/lib/pushMessages.ts).
self.addEventListener("push", (event) => {
  let m = {};
  try {
    m = event.data ? event.data.json() : {};
  } catch {
    m = {};
  }
  const title = typeof m.title === "string" ? m.title : "Afta 10";
  event.waitUntil(
    self.registration.showNotification(title, {
      body: typeof m.body === "string" ? m.body : "Tap to open Afta 10.",
      icon: "/app/icon-192.png",
      badge: "/app/icon-192.png",
      tag: typeof m.tag === "string" ? m.tag : undefined,
      renotify: true,
      data: { url: typeof m.url === "string" && m.url.startsWith("/") && !m.url.startsWith("//") ? m.url : "/" },
    }),
  );
});

// Tapping a notification opens (or focuses) Afta 10 on the right page. Only pages on this site.
self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const url = new URL(event.notification.data?.url || "/", self.location.origin).href;
  event.waitUntil(
    self.clients.matchAll({ type: "window", includeUncontrolled: true }).then((wins) => {
      for (const w of wins) if (w.url === url && "focus" in w) return w.focus();
      return self.clients.openWindow(url);
    }),
  );
});
