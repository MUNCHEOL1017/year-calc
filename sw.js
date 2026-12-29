/*
 * 연말정산 막차 계산기 — Service Worker
 *  · install  : 앱 셸(HTML·JS·설정·매니페스트·아이콘)을 한 번에 프리캐시
 *  · activate : 이전 버전(year-calc-*) 캐시 삭제 + 곧바로 페이지 제어(clients.claim)
 *  · fetch    : 페이지 이동은 네트워크 우선(오프라인이면 캐시된 index.html)
 *               정적 자산은 캐시 우선 + 뒤에서 조용히 최신본으로 갱신
 *  · 정적 파일을 바꿔 배포할 때는 CACHE_VERSION 숫자를 올린다.
 */
var CACHE_VERSION = "v7";
var CACHE_NAME = "year-calc-" + CACHE_VERSION;
var CACHE_PREFIX = "year-calc-";

var PRECACHE_URLS = [
  "./",
  "./index.html",
  "./assets/app.v6.js",
  "./assets/app-icon.svg",
  "./config/affiliates.js",
  "./manifest.webmanifest",
  "./icons/icon-192.png",
  "./icons/icon-512.png",
  "./icons/icon-512-maskable.png",
  "./icons/apple-touch-icon-180.png"
];

self.addEventListener("install", function (event) {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then(function (cache) { return cache.addAll(PRECACHE_URLS); })
      .then(function () { return self.skipWaiting(); })
  );
});

self.addEventListener("activate", function (event) {
  event.waitUntil(
    caches.keys()
      .then(function (keys) {
        return Promise.all(
          keys
            .filter(function (key) { return key.indexOf(CACHE_PREFIX) === 0 && key !== CACHE_NAME; })
            .map(function (key) { return caches.delete(key); })
        );
      })
      .then(function () { return self.clients.claim(); })
  );
});

self.addEventListener("fetch", function (event) {
  var req = event.request;
  if (req.method !== "GET") return;

  var url = new URL(req.url);
  if (url.origin !== self.location.origin) return; // 외부 요청은 가로채지 않는다

  // 1) 페이지 이동 — 네트워크 우선, 실패하면 캐시된 index.html (오프라인 폴백)
  if (req.mode === "navigate") {
    event.respondWith(
      fetch(req).then(function (res) {
        if (res && res.ok) {
          var copy = res.clone();
          caches.open(CACHE_NAME).then(function (cache) { cache.put("./index.html", copy); });
        }
        return res;
      }).catch(function () {
        return caches.match("./index.html").then(function (cached) {
          if (cached) return cached;
          return caches.match("./").then(function (root) {
            return root || new Response(
              "<!doctype html><meta charset=\"utf-8\"><title>오프라인</title><p>오프라인 상태입니다. 인터넷에 연결한 뒤 다시 열어 주세요.</p>",
              { status: 503, headers: { "Content-Type": "text/html; charset=utf-8" } }
            );
          });
        });
      })
    );
    return;
  }

  // 2) 정적 자산 — 캐시 우선 + 백그라운드 갱신 (stale-while-revalidate)
  event.respondWith(
    caches.match(req, { ignoreSearch: true }).then(function (cached) {
      var network = fetch(req).then(function (res) {
        if (res && res.ok) {
          var copy = res.clone();
          caches.open(CACHE_NAME).then(function (cache) { cache.put(req, copy); });
        }
        return res;
      }).catch(function () { return null; });

      if (cached) {
        event.waitUntil(network);
        return cached;
      }
      return network.then(function (res) {
        return res || new Response("오프라인 상태입니다. 인터넷에 연결한 뒤 다시 열어 주세요.", {
          status: 503,
          headers: { "Content-Type": "text/plain; charset=utf-8" }
        });
      });
    })
  );
});
