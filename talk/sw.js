/* 톡피드 — 오프라인 캐시 서비스워커
   캐시 이름의 버전을 올리면 새 파일이 배포됩니다. (v2: 2026-12-16 프로필 신고 내역 가로 넘침 수정) */
var CACHE_VERSION = 'talkfeed-v2';
var ASSETS = [
  './',
  './index.html',
  './talk.css',
  './app.js',
  './store.js',
  './manifest.webmanifest',
  './guide.html',
  './privacy.html',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/favicon-64.png',
  './icons/apple-touch-icon.png'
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
  if (url.origin !== self.location.origin) return;   /* 외부 요청(향후 Supabase API 등)은 캐시하지 않음 */

  var accept = req.headers.get('accept') || '';
  var isHTML = req.mode === 'navigate' || accept.indexOf('text/html') !== -1;

  if (isHTML) {
    /* 페이지 문서는 네트워크 우선: 새 배포가 바로 보이고, 오프라인일 때만 캐시 사용 */
    event.respondWith(
      fetch(req).then(function (res) {
        if (res && res.status === 200) {
          var clone = res.clone();
          caches.open(CACHE_VERSION).then(function (cache) { cache.put(req, clone); });
        }
        return res;
      })['catch'](function () {
        return caches.match(req, { ignoreSearch: true }).then(function (hit) {
          return hit || caches.match('./index.html');
        });
      })
    );
    return;
  }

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
