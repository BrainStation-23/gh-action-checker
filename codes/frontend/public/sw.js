// Keeps one copy of the page, so the address still opens when the server is down and can say so. It never answers for the
// API and never prefers its copy: the server's own files win whenever it answers.
const KEPT = "gac-outage-1";
const PAGE = "/index.html";

async function save() {
  const fresh = await fetch(PAGE, { cache: "no-store" });
  if (!fresh.ok) return;
  const cache = await caches.open(KEPT);
  const text = await fresh.clone().text();
  const before = await cache.match(PAGE);
  if (before && (await before.text()) === text) return;
  const files = [...new Set([...text.matchAll(/(?:src|href)="(\/[^"]+)"/g)].map((found) => found[1]))];
  await cache.addAll(files);
  await cache.put(PAGE, fresh);
  const old = (await cache.keys()).filter(({ url }) => ![PAGE, ...files].includes(new URL(url).pathname));
  await Promise.all(old.map((request) => cache.delete(request)));
}
const kept = async (path) => (await (await caches.open(KEPT)).match(path)) ?? Response.error();

self.addEventListener("install", (event) => {
  self.skipWaiting();
  event.waitUntil(save());
});
self.addEventListener("activate", (event) => event.waitUntil(self.clients.claim()));
self.addEventListener("fetch", (event) => {
  const { request } = event;
  const { origin, pathname } = new URL(request.url);
  if (request.method !== "GET" || origin !== self.location.origin || pathname.startsWith("/api/")) return;
  if (request.mode !== "navigate") {
    event.respondWith(fetch(request).catch(() => kept(pathname)));
    return;
  }
  const answer = fetch(request);
  event.respondWith(answer.catch(() => kept(PAGE)));
  event.waitUntil(answer.then(save).catch(() => undefined));
});
