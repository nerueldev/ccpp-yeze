// The site used to be a Godot export whose service worker cached the old
// page. This file replaces that worker at the same address: it clears the
// old caches, removes itself and reloads open tabs onto the web version.
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.map((k) => caches.delete(k)));
    await self.registration.unregister();
    const tabs = await self.clients.matchAll({ type: 'window' });
    tabs.forEach((c) => c.navigate(c.url).catch(() => {}));
  })());
});
