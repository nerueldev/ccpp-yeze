// Replaces the old Godot export's service worker ONLY for this app's scope.
// Cleans only exact Yeze-deployment caches so sibling apps on the same GitHub Pages
// origin are never disrupted, and unregisters cleanly without navigating live tabs.
const OWNED_CACHE_NAMES = new Set(['ccpp-yeze-cache', 'yeze-cache']);

self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter((k) => OWNED_CACHE_NAMES.has(k)).map((k) => caches.delete(k)));
    await self.registration.unregister();
  })());
});
