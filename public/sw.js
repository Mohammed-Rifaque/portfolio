/*
 * Offline support for the portfolio.
 * - App shell (every language's home page, the offline page and icons) is precached on install.
 * - Pages: network first (always fresh when online), cached copy when offline, then the offline
 *   page (in the visitor's language) if that page was never visited.
 * - Static files, CMS images and the resume PDF: cache first, refreshed in the background.
 * - Never touches the dashboard, APIs, auth or tracking.
 * - A new version waits until the page asks it to take over ("new version" bar → SKIP_WAITING).
 */
const VERSION = "v2";
const PAGES = `pages-${VERSION}`;
const ASSETS = `assets-${VERSION}`;
const LOCALES = ["en", "ar", "hi", "ur", "ta", "ml", "kn"];
const PRECACHE = [...LOCALES.map((l) => `/${l}`), "/offline.html", "/icon.svg", "/icon-192.png", "/icon-512.png"];
const MAX_ASSETS = 150;

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(PAGES)
      // One failing page (e.g. a language switched off) shouldn't stop the rest from caching.
      .then((c) => Promise.allSettled(PRECACHE.map((u) => c.add(u))))
      // First install takes over straight away; updates wait for the page's go-ahead.
      .then(() => (self.registration.active ? undefined : self.skipWaiting())),
  );
});

self.addEventListener("message", (event) => {
  if (event.data === "SKIP_WAITING") self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => ![PAGES, ASSETS].includes(k)).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

const skip = (url) =>
  url.pathname.startsWith("/admin") || url.pathname.startsWith("/api/") || url.searchParams.has("_rsc");

async function trim(cache) {
  const keys = await cache.keys();
  for (const k of keys.slice(0, Math.max(0, keys.length - MAX_ASSETS))) await cache.delete(k);
}

self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET") return;
  const url = new URL(request.url);

  if (request.mode === "navigate") {
    if (url.origin !== location.origin || skip(url)) return;
    event.respondWith(
      fetch(request)
        .then((res) => {
          if (res.ok) {
            const copy = res.clone();
            caches.open(PAGES).then((c) => c.put(request, copy));
          }
          return res;
        })
        .catch(async () => (await caches.match(request, { ignoreSearch: true })) || (await caches.match("/offline.html"))),
    );
    return;
  }

  const isStatic =
    url.origin === location.origin &&
    (url.pathname.startsWith("/_next/static/") || url.pathname.startsWith("/_next/image") || /\.(png|svg|webp|ico|woff2)$/.test(url.pathname));
  const isCmsMedia = url.hostname.endsWith("ctfassets.net"); // project images and the resume PDF
  if (isStatic || isCmsMedia) {
    event.respondWith(
      caches.open(ASSETS).then(async (cache) => {
        const cached = await cache.match(request);
        const network = fetch(request)
          .then((res) => {
            if (res.ok || res.type === "opaque") cache.put(request, res.clone()).then(() => trim(cache));
            return res;
          })
          .catch(() => cached);
        return cached || network;
      }),
    );
  }
});
