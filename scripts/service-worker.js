/* Build placeholders are replaced by pwa.ts; this file is never served directly. */
const CACHE = __APP_CACHE__;
const BUILD = __APP_BUILD__;
const BASE = __APP_BASE__;
const URLS = __APP_URLS__;
const PREFIX = "workout-tracker-app-";

self.addEventListener("install", (event) => {
  event.waitUntil(
    (async () => {
      const cache = await caches.open(CACHE);
      try {
        for (const url of URLS) {
          const response = await fetch(new Request(url, { cache: "reload" }));
          const type = response.headers.get("content-type") || "";
          const expected = url.endsWith(".js")
            ? "javascript"
            : url.endsWith(".css")
              ? "text/css"
              : url.endsWith(".html")
                ? "text/html"
                : url.endsWith(".png")
                  ? "image/png"
                  : url.endsWith(".webmanifest")
                    ? "json"
                    : "";
          if (
            response.status !== 200 ||
            response.redirected ||
            response.type === "opaque" ||
            !expected ||
            !type.includes(expected)
          ) {
            throw new Error(`Unsuitable precache response: ${url}`);
          }
          await cache.put(url, response);
        }
      } catch (error) {
        // The cache name also includes this worker's source: a failed update cannot
        // remove the active build's complete cache.
        await caches.delete(CACHE);
        throw error;
      }
      const keys = await caches.keys();
      // The legacy app has no update UI. Claim after the whole successor is cached,
      // without reloading its page or interrupting input. Its next navigation is fresh.
      if (
        keys.includes("workout-tracker-v1") &&
        !keys.some((key) => key.startsWith(PREFIX) && key !== CACHE)
      )
        await self.skipWaiting();
    })(),
  );
});
self.addEventListener("activate", (event) => {
  event.waitUntil(
    (async () => {
      const keys = await caches.keys();
      await Promise.all(
        keys
          .filter(
            (key) =>
              (key.startsWith(PREFIX) || key === "workout-tracker-v1") &&
              key !== CACHE,
          )
          .map((key) => caches.delete(key)),
      );
      await self.clients.claim();
    })(),
  );
});
self.addEventListener("message", (event) => {
  if (event.data?.type === "ACTIVATE") event.waitUntil(self.skipWaiting());
  if (event.data?.type === "READY")
    event.waitUntil(
      (async () => {
        const cache = await caches.open(CACHE);
        const entries = await Promise.all(URLS.map((url) => cache.match(url)));
        event.ports[0]?.postMessage({
          ready: entries.every(Boolean),
          build: BUILD,
        });
      })(),
    );
});
self.addEventListener("fetch", (event) => {
  const url = new URL(event.request.url);
  if (
    event.request.method !== "GET" ||
    url.origin !== self.location.origin ||
    !url.pathname.startsWith(BASE)
  )
    return;
  if (event.request.mode === "navigate") {
    event.respondWith(
      (async () => {
        try {
          const response = await fetch(event.request);
          if (
            response.ok &&
            !response.redirected &&
            (response.headers.get("content-type") || "").includes("text/html")
          )
            return response;
        } catch {
          /* Offline: use this build's complete shell. */
        }
        return (
          (await (await caches.open(CACHE)).match(BASE + "index.html")) ||
          Response.error()
        );
      })(),
    );
  } else if (URLS.includes(url.pathname)) {
    event.respondWith(
      (async () =>
        (await (await caches.open(CACHE)).match(url.pathname)) ||
        fetch(event.request))(),
    );
  }
  // Unknown assets use the network, never HTML fallback or unbounded runtime caching.
});
