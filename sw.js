/* 离线缓存：让「AI 文游」装到主屏幕后，没网也能打开（和 AI 对话仍然需要网络）。
 * 页面文件先联网取最新的，取不到再用缓存；图标优先用缓存。
 * 只处理本网站自己的文件，发给 AI 服务商的请求一律不经过这里。 */
const CACHE_PREFIX = `ai-text-game:${self.registration.scope}:`;
const CACHE_NAME = `${CACHE_PREFIX}v5`;
const scope = new URL(self.registration.scope);
const scopedUrl = (path) => new URL(path, scope).href;
const indexUrl = scopedUrl('index.html');

const networkFirstUrls = new Set([
  indexUrl,
  scopedUrl('style.css'),
  scopedUrl('app.js'),
  scopedUrl('parser.js'),
  scopedUrl('lore.js'),
  scopedUrl('i18n.js'),
  scopedUrl('i18n-en.js'),
  scopedUrl('manifest.webmanifest'),
]);

const cacheFirstUrls = new Set([
  scopedUrl('icons/icon-192.png'),
  scopedUrl('icons/icon-512.png'),
  scopedUrl('icons/icon-maskable-512.png'),
  scopedUrl('icons/apple-touch-icon.png'),
]);

self.addEventListener('install', (event) => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE_NAME);
    // 逐个缓存：某个文件暂时取不到，不影响其他文件和安装
    await Promise.all([...networkFirstUrls, ...cacheFirstUrls].map(async (url) => {
      try {
        const res = await fetch(new Request(url, { cache: 'reload' }));
        if (res.ok) await cache.put(url, res);
      } catch { /* 下次联网时再缓存 */ }
    }));
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    const names = await caches.keys();
    await Promise.all(names
      .filter((name) => name.startsWith(CACHE_PREFIX) && name !== CACHE_NAME)
      .map((name) => caches.delete(name)));
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  const url = new URL(request.url);
  // 只管本站的 GET 请求；AI 接口（POST、别的网站）完全不碰
  if (request.method !== 'GET' || url.origin !== scope.origin || !url.href.startsWith(scope.href)) return;

  url.search = '';
  const cacheKey = url.href === scope.href ? indexUrl : url.href;
  if (networkFirstUrls.has(cacheKey)) {
    event.respondWith(networkFirst(request, cacheKey));
  } else if (cacheFirstUrls.has(cacheKey)) {
    event.respondWith(cacheFirst(request, cacheKey));
  }
});

async function networkFirst(request, cacheKey) {
  const cache = await caches.open(CACHE_NAME);
  let response;
  try {
    response = await fetch(request, { cache: 'no-cache' });
  } catch {
    return (await cache.match(cacheKey, { ignoreSearch: true })) || Response.error();
  }
  if (response.ok) {
    await saveResponse(cache, cacheKey, response);
    return response;
  }
  return (await cache.match(cacheKey, { ignoreSearch: true })) || response;
}

async function cacheFirst(request, cacheKey) {
  const cache = await caches.open(CACHE_NAME);
  const cached = await cache.match(cacheKey, { ignoreSearch: true });
  if (cached) return cached;
  const response = await fetch(request);
  if (response.ok) await saveResponse(cache, cacheKey, response);
  return response;
}

async function saveResponse(cache, cacheKey, response) {
  if (response.type !== 'basic' || new URL(response.url).origin !== scope.origin) return;
  try {
    await cache.put(cacheKey, response.clone());
  } catch {
    // 缓存写入失败不影响在线使用
  }
}
