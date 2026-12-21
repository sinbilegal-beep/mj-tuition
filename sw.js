/* 엠앤제이 교육비 문자 서비스 워커 (v17)
 * 화면 껍데기(HTML·CSS·JS·아이콘)만 캐시합니다. 데이터 API(script.google.com)는 캐시하지 않습니다.
 * v8 — 네트워크 우선(network-first): 온라인이면 HTML·CSS·JS 는 HTTP 캐시를 거치지 않고
 *      서버의 최신본을 먼저 받아 캐시도 갱신하고, 오프라인일 때만 캐시로 폴백합니다.
 *      아이콘·매니페스트 같은 정적 에셋은 캐시 우선입니다.
 *      ?v=17 버전 쿼리를 그대로 캐시 키로 구분합니다. */
var CACHE_NAME = 'mjt-shell-v17';
var SHELL = [
  './',
  'index.html',
  'css/app.css?v=17',
  'js/core.js?v=17',
  'js/app.js?v=17',
  'manifest.json',
  'icons/icon-192.png',
  'icons/icon-512.png'
];

self.addEventListener('install', function (e) {
  e.waitUntil(
    caches.open(CACHE_NAME).then(function (c) {
      // HTTP 캐시를 우회(no-cache)해 서버의 최신본만 받아 저장합니다
      return Promise.all(SHELL.map(function (u) {
        return fetch(new Request(u, { cache: 'no-cache' })).then(function (res) {
          if (!res || !res.ok) throw new Error('shell fetch failed: ' + u);
          return c.put(u, res.clone());
        });
      }));
    }).then(function () { return self.skipWaiting(); })
  );
});

self.addEventListener('activate', function (e) {
  e.waitUntil(
    caches.keys().then(function (keys) {
      return Promise.all(keys.filter(function (k) { return k !== CACHE_NAME; }).map(function (k) { return caches.delete(k); }));
    }).then(function () { return self.clients.claim(); })
  );
});

/* 앱 껍데기(HTML · JS · CSS) 요청인지 판별 — 이 요청들은 네트워크 우선 */
function isAppShell(url, req) {
  var p = url.pathname;
  if (p.slice(-1) === '/' || p.slice(-5) === '.html' || p.slice(-3) === '.js' || p.slice(-4) === '.css') return true;
  if (req.mode === 'navigate') return true;
  if (req.destination === 'document' || req.destination === 'script' || req.destination === 'style') return true;
  return false;
}

/* 네트워크 우선: fetch(no-cache) 성공 → 최신본 반환 + 캐시 갱신 · 실패(오프라인) → 캐시 폴백 */
function networkFirst(req) {
  return fetch(req, { cache: 'no-cache' }).then(function (res) {
    if (res && res.ok) {
      var copy = res.clone();
      return caches.open(CACHE_NAME).then(function (c) { return c.put(req, copy); }).catch(function () {}).then(function () { return res; });
    }
    return res;
  }).catch(function () {
    return caches.match(req).then(function (hit) {
      if (hit) return hit;
      if (req.mode === 'navigate') {
        return caches.match('index.html').then(function (shell) { return shell || caches.match('./'); });
      }
      return Response.error();
    });
  });
}

/* 캐시 우선(아이콘·매니페스트 등 정적 에셋): 캐시에 있으면 그대로, 없으면 네트워크 → 캐시 저장 */
function cacheFirst(req) {
  return caches.match(req).then(function (hit) {
    if (hit) return hit;
    return fetch(req).then(function (res) {
      if (res && res.ok) {
        var copy = res.clone();
        return caches.open(CACHE_NAME).then(function (c) { return c.put(req, copy); }).catch(function () {}).then(function () { return res; });
      }
      return res;
    });
  });
}

self.addEventListener('fetch', function (e) {
  var req = e.request;
  if (req.method !== 'GET') return;
  var url;
  try { url = new URL(req.url); } catch (err) { return; }
  if (url.origin !== self.location.origin) return;   // Apps Script API 등은 그대로 통과
  if (isAppShell(url, req)) {
    e.respondWith(networkFirst(req));
  } else {
    e.respondWith(cacheFirst(req));
  }
});
