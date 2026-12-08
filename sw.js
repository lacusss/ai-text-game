/* 离线缓存：让「AI 文游」第一次打开后，以后不访问 GitHub 也能秒开（和 AI 对话仍然需要网络）。
 *
 * 做法：
 * 1. 打开时直接用手机里存好的版本，不等网络——在国内 GitHub 常常卡住不回应，等它会白等几十秒。
 * 2. 同时在后台悄悄检查有没有新版（最多等 15 秒）。有新版就把所有文件一起下载完，
 *    再一次性换上，下次打开生效；任何一个文件没下载成功，就继续用旧版，不会新旧混用。
 * 3. 只处理本网站自己的文件；发给 AI 服务商的请求一律不经过这里。 */
const CACHE_PREFIX = `ai-text-game:${self.registration.scope}:`;
const CACHE_NAME = `${CACHE_PREFIX}app`;
const scope = new URL(self.registration.scope);
const scopedUrl = (path) => new URL(path, scope).href;
const indexUrl = scopedUrl('index.html');
const TIMEOUT = 30000;        // 更新时每个文件最多等 30 秒
const INSTALL_TIMEOUT = 60000; // 第一次安装时每个文件最多等 60 秒

// 网站本身的全部文件（一起更新）
const SHELL = [
  indexUrl,
  scopedUrl('style.css'),
  scopedUrl('app.js'),
  scopedUrl('parser.js'),
  scopedUrl('lore.js'),
  scopedUrl('i18n.js'),
  scopedUrl('i18n-en.js'),
  scopedUrl('manifest.webmanifest'),
  scopedUrl('icons/icon-192.png'),
  scopedUrl('icons/icon-512.png'),
  scopedUrl('icons/icon-maskable-512.png'),
  scopedUrl('icons/apple-touch-icon.png'),
];
const SHELL_SET = new Set(SHELL);

function fetchWithTimeout(url, ms = TIMEOUT) {
  const ctl = new AbortController();
  const timer = setTimeout(() => ctl.abort(), ms);
  return fetch(new Request(url, { cache: 'no-store' }), { signal: ctl.signal })
    .finally(() => clearTimeout(timer));
}

// 下载全部文件；全部成功才写进缓存（一次性换上）
let updating = null;
function downloadAll() {
  if (updating) return updating;
  updating = (async () => {
    const responses = await Promise.all(SHELL.map(async (url) => {
      const res = await fetchWithTimeout(url);
      if (!res.ok || res.type !== 'basic') throw new Error('download failed: ' + url);
      return [url, res];
    }));
    const cache = await caches.open(CACHE_NAME);
    await Promise.all(responses.map(([url, res]) => cache.put(url, res)));
    return true;
  })().finally(() => { updating = null; });
  return updating;
}

// 后台检查：首页内容和手机里存的不一样，就说明有新版
async function checkForUpdate() {
  try {
    const cache = await caches.open(CACHE_NAME);
    const cached = await cache.match(indexUrl);
    const res = await fetchWithTimeout(indexUrl);
    if (!res.ok) return;
    const fresh = await res.text();
    const old = cached ? await cached.text() : '';
    if (fresh === old) {
      // 版本没变，但第一次安装时可能有文件没存上：把缺的补上
      await Promise.all(SHELL.map(async (url) => {
        if (await cache.match(url)) return;
        try {
          const r = await fetchWithTimeout(url);
          if (r.ok && r.type === 'basic') await cache.put(url, r);
        } catch { /* 下次再补 */ }
      }));
      return;
    }
    await downloadAll();
    // 告诉打开着的页面：新版已经下载好，下次打开生效
    const clients = await self.clients.matchAll({ type: 'window' });
    clients.forEach((c) => c.postMessage({ type: 'update-ready' }));
  } catch {
    // 连不上（比如在国内没翻墙）：继续用手机里的版本，什么都不做
  }
}

self.addEventListener('install', (event) => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE_NAME);
    const hasOld = await cache.match(indexUrl);
    if (hasOld) {
      // 已经有旧版：新的全部下载好才换（不会新旧混用）；没下载成功就继续用旧的
      try { await downloadAll(); } catch { /* 下次打开时再试 */ }
    } else {
      // 第一次安装：手机里什么都没有，能存一个是一个（网络慢时也尽量存上）
      await Promise.all(SHELL.map(async (url) => {
        try {
          const res = await fetchWithTimeout(url, INSTALL_TIMEOUT);
          if (res.ok && res.type === 'basic') await cache.put(url, res);
        } catch { /* 打开网页时再补 */ }
      }));
    }
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    // 删掉旧版本留下的缓存（以前按版本号分开存）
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
  url.hash = '';
  const isPage = request.mode === 'navigate' || url.href === scope.href || url.href === indexUrl;
  const key = isPage ? indexUrl : url.href;
  if (!SHELL_SET.has(key)) return;

  event.respondWith((async () => {
    const cache = await caches.open(CACHE_NAME);
    const cached = await cache.match(key);
    if (isPage) event.waitUntil(checkForUpdate());
    if (cached) return cached;
    // 手机里还没有（第一次打开）：只能联网拿
    try {
      const res = await fetch(request);
      if (res.ok && res.type === 'basic') cache.put(key, res.clone()).catch(() => {});
      return res;
    } catch {
      return Response.error();
    }
  })());
});
