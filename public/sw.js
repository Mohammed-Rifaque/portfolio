/*
 * Offline support for the portfolio.
 * - Pages: network first (always fresh when online), cached copy when offline,
 *   then a bilingual offline page if that page was never visited.
 * - Static files and images: served from cache instantly, refreshed in the background.
 * - Never touches the dashboard, APIs, auth or tracking.
 */
const VERSION = "v1";
const PAGES = `pages-${VERSION}`;
const ASSETS = `assets-${VERSION}`;
const PRECACHE = ["/en", "/ar", "/offline.html", "/icon.svg"];

self.addEventListener("install", (event) => {
  event.waitUntil(caches.open(PAGES).then((c) => c.addAll(PRECACHE)).then(() => self.skipWaiting()));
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

self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET") return;
  const url = new URL(request.url);

  if (request.mode === "navigate") {
    if (url.origin !== location.origin || skip(url)) return;
    event.respondWith(
      fetch(request)
        .then((res) => {
          if (res.ok) caches.open(PAGES).then((c) => c.put(request, res.clone()));
          return res;
        })
        .catch(async () => (await caches.match(request)) || (await caches.match("/offline.html"))),
    );
    return;
  }

  const isStatic = url.origin === location.origin && (url.pathname.startsWith("/_next/static/") || url.pathname.startsWith("/_next/image"));
  const isCmsMedia = url.hostname.endsWith("ctfassets.net");
  if (isStatic || isCmsMedia) {
    event.respondWith(
      caches.open(ASSETS).then(async (cache) => {
        const cached = await cache.match(request);
        const network = fetch(request)
          .then((res) => {
            if (res.ok || res.type === "opaque") cache.put(request, res.clone());
            return res;
          })
          .catch(() => cached);
        return cached || network;
      }),
    );
  }
});
