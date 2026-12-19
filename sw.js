// オフラインでも画面を開けるように本体ファイルをキャッシュする。データはシート正本＋端末内キャッシュ。
const CACHE = 'juken-v36';
const FILES = ['./', './index.html', './styles.css', './app.js', './config.js', './manifest.webmanifest', './icons/icon-192.png', './icons/icon-512.png', './icons/apple-touch-icon.png'];
self.addEventListener('install', e => { e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES.map(f => new Request(f, { cache: 'reload' }))))); self.skipWaiting(); });
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k))))); self.clients.claim(); });
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (u.origin !== location.origin || e.request.method !== 'GET' || u.pathname.endsWith('version.json') || u.searchParams.has('r')) return; // Google API・版確認・取り直しは常にネットワーク
  // 本体は「ネット優先・失敗時キャッシュ」。正常な応答（200）だけを保存し、エラーページを保存しない
  // GitHub Pagesは10分間ブラウザに保存させるため、毎回サーバーに更新の有無を確かめる（no-cache）
  e.respondWith(fetch(u.href, { cache: 'no-cache', credentials: 'same-origin' }).then(r => {
    if (r.ok && r.type === 'basic') { const c = r.clone(); caches.open(CACHE).then(cc => cc.put(e.request, c)); return r; }
    return caches.match(e.request, { ignoreSearch: true }).then(m => m || r);
  }).catch(() => caches.match(e.request, { ignoreSearch: true }).then(m => m || Response.error())));
});
