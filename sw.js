const CACHE_PREFIX = 'tt-sim-cache-';
const CACHE_NAME = `${CACHE_PREFIX}v7`; // 코드 수정 후 재배포 시 숫자 증가

// 1개라도 빠지면 앱이 깨지는 필수 파일 (실패 시 설치 중단 -> 기존 정상 캐시 보호)
const CORE_ASSETS = [
  './index.html',
  './style.css',
  './manifest.json',
  './players.json',
  './js/main.js',
  './js/ui.js',
  './js/core/config.js',
  './js/core/shots.js',
  './js/core/audio.js',
  './js/core/renderer.js',
  './js/core/engine.js',
  './js/core/players.js',
  './js/scenarios/index.js',
  './js/scenarios/doublesStep.js',
  './js/scenarios/singlesCutDrive.js',
  './js/scenarios/fhBhFootwork.js'
];

// 없어도 앱 구동에는 지장 없는 선택 파일
const OPTIONAL_ASSETS = [
  './icon-192.png',
  './icon-512.png'
];

const toAbsUrl = (path) => new URL(path, self.location.href).href;

async function precacheAsset(cache, path) {
  const absUrl = toAbsUrl(path);
  const res = await fetch(absUrl, { cache: 'reload' });
  if (res.status !== 200) {
    throw new Error(`${path} -> HTTP ${res.status}`);
  }
  await cache.put(absUrl, res);
}

// 1. 설치: 필수 파일 전체 프리캐시 후 즉시 활성화 대기
self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then(async (cache) => {
        await Promise.all(CORE_ASSETS.map((path) => precacheAsset(cache, path)));

        const optResults = await Promise.allSettled(
          OPTIONAL_ASSETS.map((path) => precacheAsset(cache, path))
        );
        optResults.forEach((r) => {
          if (r.status === 'rejected') {
            console.warn('[SW] 선택 리소스 프리캐시 실패:', r.reason);
          }
        });
      })
      .then(() => self.skipWaiting())
  );
});

// 2. 활성화: 이 앱(tt-sim-cache-)의 구버전 캐시만 삭제 후 제어권 인수
self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((key) => key.startsWith(CACHE_PREFIX) && key !== CACHE_NAME)
            .map((key) => caches.delete(key))
        )
      )
      .then(() => self.clients.claim())
  );
});

// 3. 요청 처리: 현재 버전 캐시 우선 (Atomic Cache-First)
self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;
  if (request.headers.has('range')) return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;
  if (url.pathname.endsWith('/sw.js')) return;

  const isNavigate = request.mode === 'navigate';

  event.respondWith(
    (async () => {
      const cache = await caches.open(CACHE_NAME);

      if (isNavigate) {
        const cachedPage = await cache.match(toAbsUrl('./index.html'));
        if (cachedPage) return cachedPage;

        try {
          const networkPage = await fetch(request);
          if (networkPage && networkPage.status === 200) {
            await cache.put(toAbsUrl('./index.html'), networkPage.clone());
          }
          return networkPage;
        } catch {
          return new Response('오프라인 상태이며 캐시된 페이지가 없습니다.', {
            status: 503,
            headers: { 'Content-Type': 'text/plain; charset=utf-8' }
          });
        }
      }

      const cachedAsset = await cache.match(url.origin + url.pathname, { ignoreSearch: true });
      if (cachedAsset) return cachedAsset;

      try {
        const networkRes = await fetch(request);
        if (networkRes && networkRes.status === 200) {
          await cache.put(url.origin + url.pathname, networkRes.clone());
        }
        return networkRes;
      } catch {
        return Response.error();
      }
    })()
  );
});