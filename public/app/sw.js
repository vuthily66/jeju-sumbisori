// 숨비소리길 앱 서비스 워커: 한 번 열면 앱 화면·사진을 폰에 저장해 두어 바닷가에서 신호가 약해도 열림.
// 앱 파일을 고치면 VERSION 을 올리세요 (예: v2). 그래야 폰에 있는 옛 파일이 새 파일로 바뀝니다.
const VERSION = 'v4';
const APP_CACHE = 'sumbi-app-' + VERSION;
const RUNTIME_CACHE = 'sumbi-runtime';

const APP_FILES = [
  './', './index.html', './app.css', './app.js', './manifest.json',
  './icons/icon-192.png', './icons/icon-512.png', './icons/maskable-512.png', './icons/apple-touch-icon.png',
  '../js/data.js', '../js/i18n.js', '../js/illustmap.js', '../js/mood.js',
  '../img/village.svg', '../img/stonewall.svg', '../img/hero-haenyeo.jpg', '../img/login-bg.jpg', '../img/splash-bg.jpg',
  '../img/guide/welcome.png', '../img/guide/explain.png', '../img/guide/point.png', '../img/guide/caution.png',
  '../img/guide/dol-hug.png', '../img/guide/dol-shh.png', '../img/guide/dol-wave.png',
  '../img/spots/batdam.jpg', '../img/spots/byeolbangjin.jpg', '../img/spots/museum.jpg', '../img/spots/sehwa-sea.jpg',
  '../img/spots/ref-bulteok.jpg', '../img/spots/ref-bulteok2.jpg', '../img/spots/ref-haenyeo.jpg',
  '../img/spots/ref-hwanhae.jpg', '../img/spots/ref-pogu.jpg', '../img/spots/ref-wondam.jpg',
];

// 인터넷에서 받아 두었다가 다시 쓰는 것: 지도 라이브러리·글꼴·위성 지도 조각
const RUNTIME_HOSTS = ['cdnjs.cloudflare.com', 'fonts.googleapis.com', 'fonts.gstatic.com', 'server.arcgisonline.com'];
const MAX_RUNTIME = 300;

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(APP_CACHE).then((c) => c.addAll(APP_FILES)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k.startsWith('sumbi-app-') && k !== APP_CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

async function trimRuntime() {
  const c = await caches.open(RUNTIME_CACHE);
  const keys = await c.keys();
  for (let i = 0; i < keys.length - MAX_RUNTIME; i++) await c.delete(keys[i]);
}

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);

  if (url.origin === self.location.origin) {
    // 앱 파일: 인터넷이 되면 새 파일, 안 되면 저장해 둔 파일
    e.respondWith(
      fetch(req)
        .then((res) => {
          if (res.ok) { const copy = res.clone(); caches.open(APP_CACHE).then((c) => c.put(req, copy)); }
          return res;
        })
        .catch(() => caches.match(req, { ignoreSearch: true }).then((hit) => hit || (req.mode === 'navigate' ? caches.match('./index.html') : Response.error())))
    );
    return;
  }

  if (RUNTIME_HOSTS.includes(url.hostname)) {
    // 지도·글꼴: 저장해 둔 것을 먼저 보여 주고 뒤에서 새로 받음
    e.respondWith(
      caches.open(RUNTIME_CACHE).then((c) =>
        c.match(req).then((hit) => {
          const net = fetch(req).then((res) => {
            if (res.ok || res.type === 'opaque') { c.put(req, res.clone()); trimRuntime(); }
            return res;
          }).catch(() => hit || Response.error());
          return hit || net;
        })
      )
    );
  }
  // 날씨·유튜브 등 나머지는 그대로 인터넷으로
});
