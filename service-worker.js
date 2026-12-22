
const CACHE_NAME = "lbs-hr-shell-v1";

const APP_FILES = [
  "./",
  "./index.html",
  "./style.css",
  "./manifest.webmanifest",
  "./images/lbs-round-icon-192.png",
  "./images/lbs-round-icon-512.png"
];

// Install: cache only basic application resources.
self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => {
      return cache.addAll(APP_FILES);
    })
  );

  self.skipWaiting();
});

// Activate: remove old versions of the app shell.
self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(
        keys
          .filter((key) => key.startsWith("lbs-hr-shell-") && key !== CACHE_NAME)
          .map((key) => caches.delete(key))
      )
    )
  );

  self.clients.claim();
});

// Do not cache API requests, authentication, or dynamic data.
self.addEventListener("fetch", (event) => {
  const request = event.request;
  const url = new URL(request.url);

  if (
    request.method !== "GET" ||
    url.origin !== self.location.origin ||
    url.pathname.includes("/api/") ||
    url.pathname.includes("/exec") ||
    url.pathname.includes("/auth")
  ) {
    return;
  }

  // Network-first for application files.
  event.respondWith(
    fetch(request).catch(() => {
      return caches.match(request);
    })
  );
});
