// 竜紋の騎士団：電波がなくても遊べるようにする仕組み（サービスワーカー）
// - ゲーム本体（index.html）は「まずネットから、だめなら保存してある版」：更新はすぐ届き、圏外でも起動できる
// - 音（m/ s/ v/ の .bin）は「一度読み込んだものを保存して使う」：一度鳴った曲・効果音・声は圏外でも鳴る
const CACHE = 'ryumon-v10'; // 絵（ai/）の中身を入れ替えたら番号を上げる（同じファイル名の古い絵が残らないように）
const CORE = ['./', './index.html', './manifest.webmanifest', './icon-180.png', './icon-512.png'];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(CORE)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== location.origin) return;
  // 過去の版（歴史館）は保存しない（今の版の保存を上書きしないように）
  if (url.pathname.includes('/history/')) return;
  const isPage = req.mode === 'navigate' || url.pathname.endsWith('/') || url.pathname.endsWith('.html');
  if (isPage) {
    // まずネット（新しい版）。圏外なら保存してある版
    e.respondWith(
      fetch(req).then((res) => {
        if (res.ok) { const copy = res.clone(); caches.open(CACHE).then((c) => c.put('./index.html', copy)); }
        return res;
      }).catch(() => caches.match('./index.html').then((r) => r || caches.match('./'))),
    );
    return;
  }
  // 音などは、保存してあればそれを使い、なければ取りに行って保存する
  e.respondWith(
    caches.match(req).then((hit) => hit || fetch(req).then((res) => {
      if (res.ok && /\.(bin|png|webp|jpg|webmanifest)$/.test(url.pathname)) { const copy = res.clone(); caches.open(CACHE).then((c) => c.put(req, copy)); }
      return res;
    })),
  );
});
