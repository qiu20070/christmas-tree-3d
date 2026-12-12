/* 圣诞树 · 离线缓存：第二次打开直接从本地读，不再重复下载 wasm / 模型 */
const CACHE = 'xmas-tree-v1';

const BASE = new URL('./', self.location).href;

const CORE = [
  'index.html',
  'assets/index-v11.js',
  'assets/index-DPqUomeV.css',
  'gesture-worker.js',
  'mediapipe/wasm/vision_wasm_internal.js',
  'mediapipe/wasm/vision_wasm_internal.wasm',
  'mediapipe/gesture_recognizer.task',
].map((p) => BASE + p);

self.addEventListener('install', (e) => {
  self.skipWaiting();
  e.waitUntil(
    (async () => {
      const c = await caches.open(CACHE);
      // 逐个下载，单个失败不影响整体
      await Promise.all(
        CORE.map((u) => c.add(new Request(u, { cache: 'reload' })).catch(() => {}))
      );
    })()
  );
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    (async () => {
      const keys = await caches.keys();
      await Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k)));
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
  const isAsset =
    url.pathname.indexOf('/mediapipe/') >= 0 ||
    url.pathname.indexOf('/assets/') >= 0 ||
    url.pathname.endsWith('/gesture-worker.js');

  if (!isNav && !isAsset) return;

  e.respondWith(
    (async () => {
      const c = await caches.open(CACHE);

      // 资源：缓存优先（离线也能跑）
      if (isAsset) {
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

      // 页面：网络优先，掉线回落缓存
      try {
        const res = await fetch(req);
        if (res && res.ok) c.put(BASE + 'index.html', res.clone()).catch(() => {});
        return res;
      } catch (err) {
        const fb = (await c.match(BASE + 'index.html', { ignoreSearch: true })) || (await c.match(req, { ignoreSearch: true }));
        if (fb) return fb;
        throw err;
      }
    })()
  );
});