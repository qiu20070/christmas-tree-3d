/* 圣诞树 · 缓存层：首次访问边用边存，之后打开直接读本地（不再重复下载 wasm / 模型） */
const CACHE = 'xmas-tree-cache';

const BASE = new URL('./', self.location).href;

const KEEP = [
  'mediapipe/wasm/vision_wasm_internal.js',
  'mediapipe/wasm/vision_wasm_internal.wasm',
  'mediapipe/gesture_recognizer.task',
  'gesture-worker.js',
  'index.html',
].map((p) => BASE + p);

self.addEventListener('install', (e) => {
  self.skipWaiting();
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    (async () => {
      const keys = await caches.keys();
      await Promise.all(keys.filter((k) => k !== CACHE && k.indexOf('xmas-tree') === 0).map((k) => caches.delete(k)));
      await self.clients.claim();
    })()
  );
});

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;

  const isNav = req.mode === 'navigate';
  const isKeep = KEEP.indexOf(url.origin + url.pathname) >= 0;
  const isAsset = isKeep || url.pathname.indexOf('/assets/') >= 0;

  if (!isNav && !isAsset) return;

  e.respondWith(
    (async () => {
      const c = await caches.open(CACHE);

      if (isAsset) {
        // 缓存优先：命中直接返回，首次访问则边下边存（不额外占带宽）
        const hit = await c.match(req, { ignoreSearch: true });
        if (hit) return hit;
        try {
          const res = await fetch(req);
          if (res && (res.ok || res.type === 'opaque')) c.put(req, res.clone()).catch(() => {});
          return res;
        } catch (err) {
          const fb = await c.match(req, { ignoreSearch: true });
          if (fb) return fb;
          throw err;
        }
      }

      // 页面：网络优先（保证能更新），失败回落缓存
      try {
        const res = await fetch(req);
        if (res && res.ok) c.put(BASE + 'index.html', res.clone()).catch(() => {});
        return res;
      } catch (err) {
        const fb =
          (await c.match(BASE + 'index.html', { ignoreSearch: true })) ||
          (await c.match(req, { ignoreSearch: true }));
        if (fb) return fb;
        throw err;
      }
    })()
  );
});