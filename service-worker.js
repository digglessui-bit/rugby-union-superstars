/* service-worker.js */
const CACHE_NAME = 'rugbysuperstar-final-v1';
const FILES = ['./','./index.html','./app.css','./ui.js','./game.js','./manifest.webmanifest','./assets/icon-192.png','./assets/icon-512.png','./assets/player.png'];
self.addEventListener('install', evt=>{ evt.waitUntil(caches.open(CACHE_NAME).then(cache=>cache.addAll(FILES))); self.skipWaiting(); });
self.addEventListener('activate', evt=>{ evt.waitUntil(clients.claim()); });
self.addEventListener('fetch', evt=>{ evt.respondWith(caches.match(evt.request).then(resp=>resp || fetch(evt.request))); });
