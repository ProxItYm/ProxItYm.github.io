'use strict';

/* Kill switch. The 3cUE Web build was removed, but the worker that cached it is
   still installed on browsers that visited /app/ and would serve the deleted
   page from cache forever. This build deletes every cache, unregisters itself
   and lets the page's own script bounce visitors to the site root. */

self.addEventListener('install', () => {
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    try {
      const keys = await caches.keys();
      await Promise.all(keys.map((key) => caches.delete(key)));
    } catch {
      /* no caches */
    }
    try {
      await self.registration.unregister();
    } catch {
      /* already gone */
    }
    const clients = await self.clients.matchAll({ type: 'window' });
    for (const client of clients) {
      try {
        client.navigate(client.url);
      } catch {
        /* client is gone */
      }
    }
  })());
});

self.addEventListener('fetch', () => {
  /* Network only: nothing here is cached any more. */
});
