/* 로또 6/45 번호 생성기 — 오프라인 캐시 서비스워커
   캐시 이름의 버전을 올리면 새 파일이 배포됩니다. */
var CACHE_VERSION = 'lotto45-v1';
var ASSETS = [
  './',
  './index.html',
  './manifest.json',
  './guide.html',
  './privacy.html',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/favicon-64.png'
];

self.addEventListener('install', function (event) {
  event.waitUntil(
    caches.open(CACHE_VERSION).then(function (cache) {
      return cache.addAll(ASSETS);
    }).then(function () {
      return self.skipWaiting();
    })
  );
});

self.addEventListener('activate', function (event) {
  event.waitUntil(
    caches.keys().then(function (keys) {
      return Promise.all(keys.map(function (key) {
        if (key !== CACHE_VERSION) return caches.delete(key);
        return null;
      }));
    }).then(function () {
      return self.clients.claim();
    })
  );
});

self.addEventListener('fetch', function (event) {
  var req = event.request;
  if (req.method !== 'GET') return;
  var url = new URL(req.url);
  if (url.origin !== self.location.origin) return;   /* 광고·외부 스크립트는 캐시하지 않음 */

  event.respondWith(
    caches.match(req).then(function (cached) {
      if (cached) {
        /* 백그라운드에서 최신본으로 갱신 (stale-while-revalidate) */
        fetch(req).then(function (res) {
          if (res && res.status === 200) {
            caches.open(CACHE_VERSION).then(function (cache) { cache.put(req, res.clone()); });
          }
        })['catch'](function () {});
        return cached;
      }
      return fetch(req).then(function (res) {
        if (res && res.status === 200 && res.type === 'basic') {
          var clone = res.clone();
          caches.open(CACHE_VERSION).then(function (cache) { cache.put(req, clone); });
        }
        return res;
      })['catch'](function () {
        return caches.match('./index.html');
      });
    })
  );
});
