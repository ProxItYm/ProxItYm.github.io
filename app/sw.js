'use strict';

/* Shell cache so 3cUE Web opens instantly and still loads on a bad connection.
   Answers are never cached here — the page keeps its own short-lived cache. */

const SHELL = '3cue-web-v1';
const ASSETS = [
  './',
  './index.html',
  './web.css',
  './web.js',
  './manifest.webmanifest',
  '../assets/icon-64.png',
  '../assets/icon.png',
  '../assets/lion.png',
  '../assets/wordmark.png'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(SHELL)
      .then((cache) => cache.addAll(ASSETS))
      .then(() => self.skipWaiting())
      .catch(() => {})
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((key) => key !== SHELL).map((key) => caches.delete(key))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const request = event.request;
  if (request.method !== 'GET') return;

  const url = new URL(request.url);
  const sameOrigin = url.origin === self.location.origin;

  if (!sameOrigin) return; // answers and search go straight to the network

  event.respondWith(
    caches.match(request).then((cached) => {
      const network = fetch(request)
        .then((response) => {
          if (response && response.ok) {
            const copy = response.clone();
            caches.open(SHELL).then((cache) => cache.put(request, copy)).catch(() => {});
          }
          return response;
        })
        .catch(() => cached);
      return cached || network;
    })
  );
});
