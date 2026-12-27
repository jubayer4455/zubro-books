const PAGE_CACHE = "zubro-pages-v2";
const ASSET_CACHE = "zubro-assets-v2";
const MAX_ASSET_ITEMS = 80;

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(PAGE_CACHE)
      .then((cache) => cache.addAll(["/", "/about", "/manifest.webmanifest"]).catch(() => {}))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((k) => k !== PAGE_CACHE && k !== ASSET_CACHE)
            .map((k) => caches.delete(k))
        )
      )
      .then(() => self.clients.claim())
  );
});

async function trimAssetCache() {
  const cache = await caches.open(ASSET_CACHE);
  const keys = await cache.keys();
  if (keys.length > MAX_ASSET_ITEMS) {
    const excess = keys.length - MAX_ASSET_ITEMS;
    for (let i = 0; i < excess; i++) {
      await cache.delete(keys[i]);
    }
  }
}

self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);

  // Never cache admin, engagement mutations, or raw streaming API routes
  if (
    url.pathname.startsWith("/admin") ||
    url.pathname.startsWith("/api/admin") ||
    url.pathname.startsWith("/api/engage") ||
    url.pathname.startsWith("/api/notes")
  ) {
    return;
  }

  // Cache-first for immutable Supabase pre-generated radio audio & versioned covers
  const isImmutableMedia =
    (url.hostname.endsWith(".supabase.co") &&
      url.pathname.includes("/zubro-radio-audio/")) ||
    url.pathname.startsWith("/api/cover/");

  if (isImmutableMedia) {
    event.respondWith(
      caches.match(req).then((cached) => {
        if (cached) return cached;
        return fetch(req).then((res) => {
          if (res.ok && res.status === 200) {
            const copy = res.clone();
            caches.open(ASSET_CACHE).then((c) => c.put(req, copy)).then(trimAssetCache);
          }
          return res;
        });
      })
    );
    return;
  }

  // Network-first with offline cache fallback for HTML book & shelf pages
  if (url.origin === self.location.origin && req.mode === "navigate") {
    event.respondWith(
      fetch(req)
        .then((res) => {
          if (res.ok) {
            const copy = res.clone();
            caches.open(PAGE_CACHE).then((c) => c.put(req, copy));
          }
          return res;
        })
        .catch(() =>
          caches.match(req).then((hit) => hit || caches.match("/"))
        )
    );
  }
});
