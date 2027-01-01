const PREFIX = 'activity-radar-';
const CACHE = PREFIX + 'shell-v6-11-pwa';
const LEGACY = PREFIX + 'shell-v6-10-canonical-entry';
const ENTRY = './';
const ENTRY_ALIAS = './index.html';
const DATA = './events.json';
const SHELL = ["./vendor/leaflet.js", "./vendor/leaflet.css", "./data-land.json", "./release.json", "./icon-192.png", "./icon-512.png", "./model.mjs", "./", "./style.css?v=0611", "./manifest.webmanifest", "./events.json", "./app.mjs?v=0611", "./pwa-update.mjs?v=0611"];

async function valid(response, path) {
  if (!response.ok) return false;
  const type = (response.headers.get('content-type') || '').split(';')[0].trim();
  if (path === ENTRY || path === ENTRY_ALIAS) {
    return type === 'text/html' && (await response.clone().text()).includes('id="app"');
  }
  if (response.redirected) return false;
  const filename = path.split('?')[0];
  if (filename.endsWith('.json') || filename.endsWith('.webmanifest')) {
    if (type !== 'application/json' && !(filename.endsWith('.webmanifest') && type === 'application/manifest+json')) return false;
    try {
      const doc = await response.clone().json();
      if (path === DATA) return Number.isFinite(Date.parse(doc.generatedAt)) &&
        Array.isArray(doc.events) && doc.events.length > 0 &&
        doc.events.every(row => row && typeof row.id === 'string' && Array.isArray(row.categories) && typeof row.start === 'string' && typeof row.end === 'string');
      if (filename === './release.json') return typeof doc.version === 'string';
      return true;
    } catch { return false; }
  }
  if (filename.endsWith('.css')) return type === 'text/css';
  if (filename.endsWith('.png')) return type === 'image/png';
  return /\.m?js$/.test(filename) && ['text/javascript', 'application/javascript'].includes(type);
}

self.addEventListener('install', (event) => event.waitUntil((async () => {
  const entries = await Promise.all(SHELL.map(async (path) => {
    const result = await fetch(path, { cache: 'reload' });
    if (result.redirected || !await valid(result, path)) throw new Error('Invalid shell file: ' + path);
    return [path, result];
  }));
  const entry = entries.find(([path]) => path === ENTRY)[1];
  entries.push([ENTRY_ALIAS, entry.clone()]);
  const cache = await caches.open(CACHE);
  await Promise.all(entries.map(([path, result]) => cache.put(path, result)));
  // The previous production worker has no UI to approve an update. Migrate once
  // when that exact cache is present; later releases use the waiting handshake.
  if (await caches.has(LEGACY)) await self.skipWaiting();
})()));

self.addEventListener('message', (event) => {
  if (event.data === 'SKIP_WAITING') event.waitUntil(self.skipWaiting());
});

self.addEventListener('activate', (event) => event.waitUntil((async () => {
  for (const name of await caches.keys()) {
    if (name.startsWith(PREFIX) && name !== CACHE) await caches.delete(name);
  }
  await self.clients.claim();
})()));

self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET') return;
  const scope = new URL(self.registration.scope);
  const url = new URL(event.request.url);
  if (url.origin !== scope.origin || !url.pathname.startsWith(scope.pathname)) return;
  const path = './' + url.pathname.slice(scope.pathname.length);
  const versionedPath = path + url.search;
  const entry = event.request.mode === 'navigate' && (path === ENTRY || path === ENTRY_ALIAS);
  if (!entry && path !== DATA && !SHELL.includes(versionedPath)) return;

  event.respondWith((async () => {
    const cache = await caches.open(CACHE);
    if (!entry && path !== DATA) return (await cache.match(versionedPath)) || fetch(event.request);
    try {
      const result = await fetch(event.request, { cache: event.request.cache === 'reload' ? 'reload' : 'no-cache' });
      if (entry && result.redirected && new URL(result.url).pathname !== scope.pathname) throw new Error('Unexpected navigation target');
      if (!await valid(result, entry ? ENTRY : DATA)) throw new Error('Invalid network response');
      if (entry) {
        // Keep the installed HTML and asset bundle intact for offline startup.
        return result;
      }
      await cache.put(DATA, result.clone());
      return result;
    } catch {
      const saved = await cache.match(entry ? ENTRY_ALIAS : DATA);
      if (!saved) return new Response('', { status: 503 });
      if (entry) return saved;
      const headers = new Headers(saved.headers);
      headers.set('X-PWA-Cache', 'stale');
      headers.set('X-Activity-Radar-Cache', 'stale');
      return new Response(saved.body, { status: saved.status, headers });
    }
  })());
});
