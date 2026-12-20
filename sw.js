/* 엠앤제이 교육비 문자 서비스 워커 (v5)
 * 화면 껍데기(HTML·CSS·JS·아이콘)만 캐시합니다. 데이터 API(script.google.com)는 캐시하지 않습니다. */
var CACHE_NAME = 'mjt-shell-v5';
var SHELL = [
  './',
  'index.html',
  'css/app.css?v=5',
  'js/core.js?v=5',
  'js/app.js?v=5',
  'manifest.json',
  'icons/icon-192.png',
  'icons/icon-512.png'
];

self.addEventListener('install', function (e) {
  e.waitUntil(
    caches.open(CACHE_NAME).then(function (c) { return c.addAll(SHELL); }).then(function () { return self.skipWaiting(); })
  );
});

self.addEventListener('activate', function (e) {
  e.waitUntil(
    caches.keys().then(function (keys) {
      return Promise.all(keys.filter(function (k) { return k !== CACHE_NAME; }).map(function (k) { return caches.delete(k); }));
    }).then(function () { return self.clients.claim(); })
  );
});

self.addEventListener('fetch', function (e) {
  var req = e.request;
  if (req.method !== 'GET') return;
  var url;
  try { url = new URL(req.url); } catch (err) { return; }
  if (url.origin !== self.location.origin) return;   // Apps Script API 등은 그대로 통과
  e.respondWith(
    caches.match(req, { ignoreSearch: true }).then(function (hit) {
      if (hit) return hit;
      return fetch(req).then(function (res) {
        if (res && res.ok) {
          var copy = res.clone();
          caches.open(CACHE_NAME).then(function (c) { c.put(req, copy); });
        }
        return res;
      }).catch(function () { return caches.match('index.html'); });
    })
  );
});
