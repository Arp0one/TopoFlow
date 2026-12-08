// TopoFlow service worker: keeps every file of the app in the browser cache so the installed app
// starts and works offline. It never sees project data (that stays in IndexedDB).
//
// This is a template: the Vite build (pwaPlugin in vite.config.ts) fills in VERSION and FILES
// and writes the result to dist/sw.js. It is only registered by production builds.
//
// Updates: a new deploy changes the version, so the browser installs a new worker beside the
// running one. It waits until the page asks it to take over (« Mettre à jour » in the app) or
// until every TopoFlow tab is closed; the open page keeps the files of its own version until then.

const VERSION = "filled in by the build";
const FILES = /* filled in by the build */ [];
const CACHE = `topoflow-${VERSION}`;
/** Past this delay, a page load falls back to the cached copy (slow or lost connection). */
const NETWORK_TIMEOUT_MS = 4000;

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE).then((cache) => cache.addAll(FILES.map((file) => new Request(file, { cache: "reload" })))),
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((key) => key.startsWith("topoflow-") && key !== CACHE).map((key) => caches.delete(key))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener("message", (event) => {
  if (event.data?.type === "SKIP_WAITING") self.skipWaiting();
});

self.addEventListener("fetch", (event) => {
  const request = event.request;
  if (request.method !== "GET" || new URL(request.url).origin !== self.location.origin) return;
  // Pages: the network first, so an online visit always gets the deployed version. Offline, the
  // presentation pages are not kept: they lead to the app, which is.
  if (request.mode === "navigate") {
    event.respondWith(
      new Promise((resolve) => {
        const fallback = () =>
          new URL(request.url).pathname.startsWith("/app")
            ? caches.match("/app/", { cacheName: CACHE }).then((cached) => resolve(cached ?? Response.error()))
            : resolve(Response.redirect("/app/"));
        const timer = setTimeout(fallback, NETWORK_TIMEOUT_MS);
        fetch(request)
          .then((response) => {
            clearTimeout(timer);
            resolve(response);
          })
          .catch(() => {
            clearTimeout(timer);
            fallback();
          });
      }),
    );
    return;
  }
  // Files: built names change with their content, so the cached copy is always right.
  event.respondWith(caches.match(request, { cacheName: CACHE }).then((cached) => cached ?? fetch(request)));
});
