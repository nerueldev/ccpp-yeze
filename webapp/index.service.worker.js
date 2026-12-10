// Replaces the old Godot export's service worker ONLY for this app's scope.
// Cleans only Yeze/Godot-owned caches so sibling apps on the same GitHub Pages
// origin (e.g. nerueldev.github.io/other-app) are never disrupted.
const OWNED_CACHE_RE = /(yeze|godot|ccpp-yeze)/i;

self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter((k) => OWNED_CACHE_RE.test(k)).map((k) => caches.delete(k)));
    await self.registration.unregister();
    const tabs = await self.clients.matchAll({ type: 'window' });
    const scope = self.registration.scope;
    tabs.forEach((c) => {
      if (c.url.startsWith(scope)) c.navigate(c.url).catch(() => {});
    });
  })());
});
