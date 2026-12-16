// Offline: ưu tiên mạng cho mọi thứ (luôn lấy bản mới nhất), mất mạng thì dùng bản đã lưu.
// Tăng C khi đổi CSS/JS để xoá bộ nhớ cũ trên máy người dùng.
const C = 'camnang-v10';
const CORE = ['./', './manifest.webmanifest', './assets/css/byt.css', './assets/js/app.js', './search/tim.json'];
self.addEventListener('install', e => {
  // cache: 'reload' bỏ qua bộ nhớ HTTP của trình duyệt, tránh lưu lại bản JS/CSS cũ
  e.waitUntil(caches.open(C).then(c => c.addAll(CORE.map(u => new Request(u, { cache: 'reload' })))).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== C).map(k => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', e => {
  const r = e.request;
  if (r.method !== 'GET' || new URL(r.url).origin !== location.origin) return;
  e.respondWith(fetch(r, { cache: 'no-cache' }).then(res => {
    if (res.ok) { const cp = res.clone(); caches.open(C).then(c => c.put(r, cp)); }
    return res;
  }).catch(() => caches.match(r).then(m => m || (r.mode === 'navigate' ? caches.match('./') : undefined))));
});
