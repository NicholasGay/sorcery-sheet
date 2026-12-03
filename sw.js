// Keeps every Adventure Sheet working offline.
// To add a book, add its page to PAGES and change VERSION.
const VERSION = 'sheets-v1';
const PAGES = [
  './index.html',
  './sorcery/index.html',
  './city-of-thieves/index.html'
];
const CORE = PAGES.concat(['./manifest.webmanifest', './icon-192.png', './icon-512.png', './apple-touch-icon.png']);

// "/x/" and "/x/index.html" are the same page.
function pageKey(url) {
  const u = new URL(url);
  u.search = ''; u.hash = '';
  if (u.pathname.endsWith('/')) u.pathname += 'index.html';
  return u.href;
}

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(VERSION).then((c) => c.addAll(CORE)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys()
      // remove this site's older caches (including the old Sorcery!-only and City of Thieves ones)
      .then((keys) => Promise.all(keys.filter((k) => k !== VERSION && (k.startsWith('sheets-') || k.startsWith('sorcery-') || k.startsWith('cot-'))).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  if (req.mode === 'navigate') {
    const key = pageKey(req.url);
    // Online: get the latest page and keep a copy. Offline: use the copy.
    e.respondWith(
      fetch(req)
        .then((res) => { if (res.ok) { const copy = res.clone(); caches.open(VERSION).then((c) => c.put(key, copy)); } return res; })
        .catch(() => caches.open(VERSION).then((c) => c.match(key)).then((r) => r || caches.open(VERSION).then((c) => c.match('./index.html'))))
    );
    return;
  }
  // Icons, fonts and the like: use the saved copy, and save anything new.
  e.respondWith(
    caches.open(VERSION).then((c) => c.match(req)).then((hit) => hit || fetch(req).then((res) => {
      if (res && (res.ok || res.type === 'opaque')) { const copy = res.clone(); caches.open(VERSION).then((c) => c.put(req, copy)); }
      return res;
    }).catch(() => hit))
  );
});
