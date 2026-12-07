/* Dart Browser Tools service worker — offline support for the tools app only.
   Marketing pages (browser.html, blog, …) are never intercepted. */
const V = 'dart-tools-__VERSION__';
const SHELL = __SHELL__;
const ROUTES = __ROUTES__;
const BASE = new URL('./', self.location).pathname;

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(V).then((c) => c.addAll(SHELL.map((p) => BASE + p))).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  // also removes the Workbox caches left by the previous (v30) tools app
  e.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== V).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});

function isAppNavigation(url) {
  const p = '/' + url.pathname.slice(BASE.length);
  if (p === '/' || p === '/index.html') return true;
  return ROUTES.includes(p.split('/')[1]);
}

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;

  if (req.mode === 'navigate') {
    if (!isAppNavigation(url)) return;
    e.respondWith(
      fetch(req)
        .then((res) => {
          if (res.ok) { const copy = res.clone(); caches.open(V).then((c) => c.put(req, copy)); }
          return res;
        })
        .catch(() => caches.match(req, { ignoreSearch: true }).then((r) => r || caches.match(BASE + 'index.html')))
    );
    return;
  }

  if (url.pathname.startsWith(BASE + 'app/')) {
    const immutable = /\/app\/(vendor|fonts|data)\//.test(url.pathname);
    e.respondWith(
      caches.open(V).then((c) =>
        c.match(req, { ignoreSearch: true }).then((hit) => {
          const net = fetch(req)
            .then((res) => { if (res.ok) c.put(req, res.clone()); return res; })
            .catch(() => hit || Response.error());
          if (hit) { if (!immutable) e.waitUntil(net.catch(() => {})); return hit; }
          return net;
        })
      )
    );
  }
});

self.addEventListener('message', (e) => {
  const d = e.data || {};
  if (d.type !== 'cache-all') return;
  const list = d.list || [];
  const src = e.source;
  e.waitUntil(
    caches.open(V).then(async (c) => {
      for (let i = 0; i < list.length; i += 6) {
        await Promise.all(
          list.slice(i, i + 6).map((u) =>
            c.match(u, { ignoreSearch: true }).then((h) => h || fetch(u).then((r) => (r.ok ? c.put(u, r) : null))).catch(() => null)
          )
        );
        if (src) src.postMessage({ type: 'cache-progress', done: Math.min(list.length, i + 6), total: list.length });
      }
      if (src) src.postMessage({ type: 'cache-done', total: list.length });
    })
  );
});
