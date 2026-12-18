// Service worker: keeps page HTML fresh.
// Nekoweb sends "Cache-Control: max-age=432000" (5 days), so browsers can show
// old pages after a deploy. This worker fetches every page from the network
// with the HTTP cache skipped, and keeps the last copy only for offline use.

var CACHE = 'zay-pages-v1';

self.addEventListener('install', function () {
  self.skipWaiting();
});

self.addEventListener('activate', function (event) {
  event.waitUntil(
    caches
      .keys()
      .then(function (keys) {
        return Promise.all(
          keys
            .filter(function (key) {
              return key !== CACHE;
            })
            .map(function (key) {
              return caches.delete(key);
            })
        );
      })
      .then(function () {
        return self.clients.claim();
      })
  );
});

self.addEventListener('fetch', function (event) {
  var request = event.request;
  if (request.method !== 'GET' || request.mode !== 'navigate') return;
  var url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  event.respondWith(
    fetch(request.url, { cache: 'no-store', credentials: 'same-origin' })
      .then(function (response) {
        if (response && response.ok) {
          var copy = response.clone();
          event.waitUntil(
            caches.open(CACHE).then(function (cache) {
              return cache.put(request.url, copy);
            })
          );
        }
        return response;
      })
      .catch(function () {
        return caches.match(request.url).then(function (cached) {
          return (
            cached ||
            new Response('Offline', {
              status: 503,
              headers: { 'content-type': 'text/plain; charset=utf-8' },
            })
          );
        });
      })
  );
});
