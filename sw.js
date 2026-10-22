// Service Worker for „გონების სავარჯიშო“ (Mind Gym)
// Cache-first strategy for full offline capability

const CACHE_NAME = 'gonis-v21';

const PRECACHE_ASSETS = [
  './',
  './index.html',
  './style.css',
  './manifest.json',
  './favicon.ico',
  './icons/favicon-32.png',
  './icons/favicon-16.png',
  './icons/apple-touch-icon.png',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/icon-maskable-192.png',
  './icons/icon-maskable-512.png',
  './icons/icon.svg',
  './icons/logo.png',
  './icons/splash/splash-dark-1290x2796.png',
  './icons/splash/splash-light-1290x2796.png',
  './icons/splash/splash-dark-1179x2556.png',
  './icons/splash/splash-light-1179x2556.png',
  './icons/splash/splash-dark-1170x2532.png',
  './icons/splash/splash-light-1170x2532.png',
  './icons/splash/splash-dark-1284x2778.png',
  './icons/splash/splash-light-1284x2778.png',
  './icons/splash/splash-dark-1242x2688.png',
  './icons/splash/splash-light-1242x2688.png',
  './icons/splash/splash-dark-828x1792.png',
  './icons/splash/splash-light-828x1792.png',
  './icons/splash/splash-dark-750x1334.png',
  './icons/splash/splash-light-750x1334.png',
  './icons/splash/splash-dark-2048x2732.png',
  './icons/splash/splash-light-2048x2732.png',
  './icons/splash/splash-dark-1668x2388.png',
  './icons/splash/splash-light-1668x2388.png',
  './js/levels.js',
  './js/i18n.js',
  './js/db.js',
  './js/engine.js',
  './js/fit.js',
  './js/pwa.js',
  './js/ui.js',
  './js/tutorial.js',
  './js/game-visuals.js',
  './js/games/base.js',
  './js/games/memory.js',
  './js/games/attention.js',
  './js/games/speed.js',
  './js/games/logic.js',
  './js/games/spatial.js',
  './js/games/flexibility.js',
  './js/games/math.js',
  './js/games/nback.js',
  './js/games/divided.js',
  './js/games/language.js',
  './js/games/visual_search.js',
  './js/games/memory_faces.js',
  './js/games/inhibition.js',
  './js/games/spatial_path.js',
  './js/games/estimation.js',
  './js/games/word_chains.js',
  './js/games/color_flow.js',
  './js/games/rhythm_tempo.js',
  './js/games/spatial_folding.js',
  './js/games/prioritizer.js',
  './js/games/tower.js',
  './js/games/raven.js',
  './js/games/mot.js',
  './js/games/codebreaker.js',
  './js/games/ospan.js',
  './js/games/syllogism.js',
  './js/games/set_game.js',
  './js/games/cube_net.js',
  './js/games/pasat.js',
  './js/games/simon.js'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then((cache) => cache.addAll(PRECACHE_ASSETS))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => {
        return Promise.all(
          keys.map((key) => {
            if (key !== CACHE_NAME) {
              return caches.delete(key);
            }
          })
        );
      })
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  // Only handle GET requests
  if (event.request.method !== 'GET') return;

  const url = new URL(event.request.url);
  // Only handle same-origin requests
  if (url.origin !== self.location.origin) return;

  // Network-first for code and app shell to ensure users always receive latest version
  event.respondWith(
    fetch(event.request)
      .then((networkResponse) => {
        if (networkResponse && networkResponse.status === 200) {
          const responseToCache = networkResponse.clone();
          caches.open(CACHE_NAME).then((cache) => {
            cache.put(event.request, responseToCache);
          });
        }
        return networkResponse;
      })
      .catch(() => {
        // Fallback to cache when offline
        return caches.match(event.request);
      })
  );
});
