/* Annual Budget PWA Service Worker — Offline-First Stale-While-Revalidate */
'use strict';

var CACHE_NAME = 'annual-budget-pwa-v1';
var PRECACHE_URLS = [
  './',
  './index.html',
  './manifest.json',
  './icons/icon-180.png',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/icon-maskable-512.png'
];

self.addEventListener('install', function (event) {
  event.waitUntil(
    caches.open(CACHE_NAME).then(function (cache) {
      return cache.addAll(PRECACHE_URLS);
    }).then(function () {
      return self.skipWaiting();
    })
  );
});

self.addEventListener('activate', function (event) {
  event.waitUntil(
    caches.keys().then(function (keys) {
      return Promise.all(
        keys.filter(function (key) {
          return key.indexOf('annual-budget-pwa-') === 0 && key !== CACHE_NAME;
        }).map(function (oldKey) {
          return caches.delete(oldKey);
        })
      );
    }).then(function () {
      return self.clients.claim();
    })
  );
});

self.addEventListener('message', function (event) {
  if (event.data && event.data.type === 'SKIP_WAITING') {
    self.skipWaiting();
  }
});

function shouldBypassRequest(request) {
  if (!request || request.method !== 'GET') return true;
  var url;
  try {
    url = new URL(request.url);
  } catch (e) {
    return true;
  }
  if (url.protocol !== 'http:' && url.protocol !== 'https:') return true;

  var host = url.hostname.toLowerCase();
  if (
    host === 'script.google.com' ||
    host === 'script.googleusercontent.com' ||
    host.endsWith('.googleusercontent.com')
  ) {
    return true;
  }

  // Only cache same-origin app assets
  if (self.location && url.origin !== self.location.origin) {
    return true;
  }
  return false;
}

self.addEventListener('fetch', function (event) {
  var request = event.request;
  if (shouldBypassRequest(request)) {
    return;
  }

  var isNavigation = request.mode === 'navigate';

  event.respondWith(
    caches.open(CACHE_NAME).then(function (cache) {
      return cache.match(request).then(function (cachedResponse) {
        var networkFetch = fetch(request).then(function (networkResponse) {
          if (networkResponse && networkResponse.ok && networkResponse.type === 'basic') {
            cache.put(request, networkResponse.clone());
          }
          return networkResponse;
        }).catch(function () {
          if (isNavigation) {
            return cache.match('./index.html');
          }
          return cachedResponse;
        });

        if (cachedResponse) {
          event.waitUntil(networkFetch);
          return cachedResponse;
        }
        return networkFetch;
      });
    })
  );
});
