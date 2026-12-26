// EndfieldTextGenerator-web — Service Worker
// Copyright (C) 2024 RSPqfgn
//
// 策略：
//   - 页面与静态资源：cache-first，后台更新（stale-while-revalidate）
//   - 字体与字典这类大文件：cache-first，装一次之后离线可用
//   - 导航请求：网络优先，失败回退到缓存（离线也能打开）

const VERSION = 'v3';
const CORE_CACHE = `endfield-core-${VERSION}`;
const RUNTIME_CACHE = `endfield-runtime-${VERSION}`;

const CORE_ASSETS = [
  './',
  'index.html',
  'css/endfield.css',
  'css/style.css',
  'js/mirrors.js',
  'js/wubi.js',
  'js/state.js',
  'js/backend.js',
  'js/canvas-view.js',
  'js/app.js',
  'js/theme.js',
  'manifest.webmanifest',
];

// 这些资源一旦装好就很少变，值得优先命中缓存
const HEAVY_ASSETS = [
  'assets/fonts/web/Saira.woff2',
  'assets/fonts/web/NotoSansHans-Black-common.woff2',
  'assets/fonts/web/NovecentoWideUltraBold.woff2',
  'assets/fonts/web/EndfieldByButan.woff2',
  'assets/fonts/web/charset.json',
  'wubi_98.json',
];

self.addEventListener('install', (event) => {
  event.waitUntil((async () => {
    const cache = await caches.open(CORE_CACHE);
    // 逐个添加：某个文件失败不至于整个安装失败
    await Promise.all(CORE_ASSETS.map(async (url) => {
      try {
        await cache.add(new Request(url, { cache: 'reload' }));
      } catch (e) {
        // 忽略单个失败
      }
    }));
    self.skipWaiting();
  })());
});

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys
      .filter((k) => k !== CORE_CACHE && k !== RUNTIME_CACHE)
      .map((k) => caches.delete(k)));
    self.clients.claim();
  })());
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;

  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;

  // 导航：网络优先，离线回退缓存
  if (req.mode === 'navigate') {
    event.respondWith((async () => {
      try {
        const fresh = await fetch(req);
        const cache = await caches.open(CORE_CACHE);
        cache.put(req, fresh.clone());
        return fresh;
      } catch (e) {
        const cached = await caches.match(req) || await caches.match('index.html');
        return cached || Response.error();
      }
    })());
    return;
  }

  // 代码类资源（js/css/html）：网络优先。
  // 开发时改了代码必须立刻生效，否则用户会一直看到旧版本。
  const isCode = /\.(?:js|css|html|webmanifest)$/i.test(url.pathname) ||
                 url.pathname.endsWith('/');

  if (isCode) {
    event.respondWith((async () => {
      try {
        const fresh = await fetch(req, { cache: 'no-cache' });
        if (fresh && fresh.ok) {
          const cache = await caches.open(RUNTIME_CACHE);
          cache.put(req, fresh.clone());
        }
        return fresh;
      } catch (e) {
        const cached = await caches.match(req);
        return cached || Response.error();
      }
    })());
    return;
  }

  // 大体积静态资源（字体、字库）：缓存优先，命中后不再重复下载
  event.respondWith((async () => {
    const cached = await caches.match(req);
    if (cached) return cached;

    try {
      const resp = await fetch(req);
      if (resp && resp.ok) {
        const cache = await caches.open(RUNTIME_CACHE);
        cache.put(req, resp.clone());
      }
      return resp;
    } catch (e) {
      return Response.error();
    }
  })());
});
