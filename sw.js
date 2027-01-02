/* ============================================================
   🏡 루시의 플레이하우스 — PWA 서비스 워커 (v2.2)
   · HTML · houses.json · analytics.js · manifest · ?v= 붙은 요청
     → 언제나 네트워크 먼저! (절대 낡은 버전을 보여 주지 않습니다)
   · 그림·글꼴 같은 정적 자산 → 캐시 먼저(부드러운 캐시 대체) +
     뒤에서 조용히 새 버전으로 갱신 (stale-while-revalidate)
   · 오프라인일 때는 마지막으로 받아 둔 화면을 보여 줍니다.
   ============================================================ */
const CACHE_NAME = 'lucy-playhouse-v2.2';
const CORE = [
  './',
  './index.html',
  './styles.css?v=2.2',
  './js/playhouse.js?v=2.2',
  './analytics.js?v=2.2',
  './houses.json',
  './manifest.webmanifest',
  './assets/hub-rose-maze.webp',
  './assets/hub-rose-maze-wide.webp',
  './assets/entry-rabbit-hole.webp',
  './assets/lucy-rabbit.webp',
  './assets/thumbs/nj-house.webp',
  './assets/thumbs/fifthave.webp',
  './assets/thumbs/paris.webp',
  './assets/thumbs/cherry.webp',
  './assets/thumbs/como.webp',
  './assets/thumbs/montblanc.webp',
  './assets/favicon-32.png?v=2.2',
  './assets/favicon-48.png?v=2.2',
  './assets/icon-192.png?v=2.2',
  './assets/icon-512.png?v=2.2',
  './assets/icon-maskable-192.png?v=2.2',
  './assets/icon-maskable-512.png?v=2.2',
  './assets/apple-touch-icon.png?v=2.2'
];

/* 항상 최신을 먼저 확인할 경로 (network-first) */
const NETWORK_FIRST = [
  /\/$/,
  /\/index\.html$/,
  /\/houses\.json$/,
  /\/analytics\.js$/,
  /\/manifest\.webmanifest$/
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then((cache) => Promise.all(CORE.map((url) =>
        fetch(url, { cache: 'reload' })
          .then((res) => { if (res && res.ok) return cache.put(url, res); })
          .catch(() => null)
      )))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(
        keys.filter((k) => k.indexOf('lucy-playhouse-') === 0 && k !== CACHE_NAME)
            .map((k) => caches.delete(k))
      ))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;

  let url;
  try { url = new URL(req.url); } catch (e) { return; }
  if (url.origin !== self.location.origin) return;

  const hasQuery = !!(url.search && url.search.length > 1); /* ?v=2.2 · ?ts= 등은 늘 최신 확인 */
  const isNetworkFirst = req.mode === 'navigate' || hasQuery ||
    NETWORK_FIRST.some((rx) => rx.test(url.pathname));

  if (isNetworkFirst) {
    /* 네트워크 먼저 — 성공하면 캐시 갱신, 실패하면 캐시 대체 */
    event.respondWith(
      fetch(req, { cache: 'no-store' })
        .then((res) => {
          if (res && res.ok) {
            const copy = res.clone();
            caches.open(CACHE_NAME).then((c) => c.put(req.url, copy)).catch(() => {});
          }
          return res;
        })
        .catch(() => caches.match(req, { ignoreSearch: true })
          .then((hit) => hit || (req.mode === 'navigate' ? caches.match('./index.html') : undefined)))
    );
    return;
  }

  /* 정적 자산 — 캐시 먼저(부드러운 대체) + 뒤에서 갱신 */
  event.respondWith(
    caches.match(req).then((hit) => {
      const update = fetch(req)
        .then((res) => {
          if (res && res.ok) {
            const copy = res.clone();
            caches.open(CACHE_NAME).then((c) => c.put(req, copy)).catch(() => {});
          }
          return res;
        })
        .catch(() => hit);
      return hit || update;
    })
  );
});
