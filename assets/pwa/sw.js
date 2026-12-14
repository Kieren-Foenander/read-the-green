// Keeps the last version you opened playable offline. Online visits always get fresh pages.
const cacheName = "read-the-green-1";
const limit = 60;

self.addEventListener("install", () => self.skipWaiting());

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((names) =>
        Promise.all(
          names.map((name) => name !== cacheName && caches.delete(name)),
        ),
      )
      .then(() => self.clients.claim()),
  );
});

async function remember(request, response) {
  if (!response.ok) return;
  const cache = await caches.open(cacheName);
  await cache.put(request, response);
  // Hashed files from old releases pile up. Entries are listed oldest first.
  const keys = await cache.keys();
  await Promise.all(
    keys
      .slice(0, Math.max(0, keys.length - limit))
      .map((key) => cache.delete(key)),
  );
}

async function page(event) {
  try {
    const response = await fetch(event.request);
    event.waitUntil(remember("/", response.clone()));

    return response;
  } catch {
    return (await caches.match("/")) ?? Response.error();
  }
}

async function file(event) {
  const saved = await caches.match(event.request);

  if (saved) return saved;
  const response = await fetch(event.request);
  event.waitUntil(remember(event.request, response.clone()));

  return response;
}

self.addEventListener("fetch", (event) => {
  const { request } = event,
    url = new URL(request.url);

  if (request.method !== "GET" || url.origin !== location.origin) return;

  if (request.mode === "navigate" && url.pathname === "/")
    event.respondWith(page(event));
  // Build output carries a content hash, so a saved copy never goes stale.
  else if (url.pathname.startsWith("/assets/")) event.respondWith(file(event));
});
