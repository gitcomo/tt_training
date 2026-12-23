const CACHE_NAME = 'tt-sim-cache-v4';

// 앱 설치 시점에 미리 캐싱할 정적 파일 목록
const ASSETS = [
  './',
  './index.html',
  './style.css',
  './manifest.json',
  './icon-192.png',
  './icon-512.png',
  './js/main.js',
  './js/ui.js',
  './js/core/config.js',
  './js/core/shots.js',
  './js/core/audio.js',
  './js/core/renderer.js',
  './js/core/engine.js',
  './js/scenarios/index.js',
  './js/scenarios/doublesStep.js',
  './js/scenarios/singlesCutDrive.js',
  './js/scenarios/fhBhFootwork.js'
];

// 1. 설치: 필수 모듈 프리캐시 및 즉시 활성화 대기
self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(ASSETS))
  );
  self.skipWaiting();
});

// 2. 활성화: 이전 버전 캐시 삭제 및 열린 탭 즉시 제어
self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(
        keys
          .filter((key) => key !== CACHE_NAME)
          .map((key) => caches.delete(key))
      )
    )
  );
  self.clients.claim();
});

// 3. 요청 처리: Same-Origin GET 요청에 대해 Network-First 적용
self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  event.respondWith(
    //fix for samsung browser: fetch(request)
    fetch(request, { cache: 'no-store' })
      .then((response) => {
        if (response && response.ok) {
          const cloned = response.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(request, cloned));
        }
        return response;
      })
      .catch(async () => {
        const cached = await caches.match(request);
        if (cached) return cached;
        if (request.mode === 'navigate') {
          return caches.match('./index.html');
        }
        return Response.error();
      })
  );
});