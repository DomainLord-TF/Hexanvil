// Hexanvil service worker. client/build.mjs fills in VERSION and PRECACHE.
// Every file of the built page is cached on install, so the app opens and
// works with no network. The fonts are part of the stylesheet, so nothing
// from another site is needed.
const VERSION = "__VERSION__";
const PRECACHE = __PRECACHE__;
const CACHE = "hexanvil-" + VERSION;
const scoped = (p) => new URL(p, self.registration.scope).href;

self.addEventListener("install", (event) => {
  event.waitUntil(caches.open(CACHE).then((c) => c.addAll(PRECACHE.map((p) => new Request(scoped(p), { cache: "reload" })))));
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k.startsWith("hexanvil-") && k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

// The page asks the waiting worker to take over when the person presses Reload.
self.addEventListener("message", (event) => {
  if (event.data === "skip-waiting") self.skipWaiting();
});

self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  if (url.origin === self.location.origin) {
    if (!url.href.startsWith(self.registration.scope)) return;
    if (req.mode === "navigate") {
      event.respondWith(caches.match(scoped("./index.html"), { cacheName: CACHE }).then((hit) => hit || fetch(req)));
      return;
    }
    event.respondWith(caches.match(req, { cacheName: CACHE, ignoreSearch: true }).then((hit) => hit || fetch(req)));
    return;
  }
});
