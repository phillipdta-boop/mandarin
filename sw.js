// Offline cache. Bump VERSION whenever any app file changes so phones pick up the update.
const VERSION = 'v5-2026-12-14';
const AUDIO = 'audio-v1'; // recordings are cached separately as they are played, and kept across versions
const FILES = ['./', 'index.html', 'style.css', 'app.js', 'words.js', 'sentences.js', 'examples.js', 'manifest.json', 'icon-192.png', 'icon-512.png'];
self.addEventListener('install', e => {
  e.waitUntil(caches.open(VERSION).then(c => c.addAll(FILES.map(f => new Request(f, { cache: 'reload' })))).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== VERSION && k !== AUDIO).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
// Safari's media player asks for byte ranges; answer them from the full cached file.
async function audioResponse(req) {
  const cache = await caches.open(AUDIO), url = req.url.split('#')[0];
  let res = await cache.match(url);
  if (!res) {
    res = await fetch(url);
    if (!res.ok) return res;
    await cache.put(url, res.clone());
  }
  const range = req.headers.get('range');
  if (!range) return res;
  const buf = await res.arrayBuffer(), m = /bytes=(\d*)-(\d*)/.exec(range) || [];
  const size = buf.byteLength, start = m[1] ? +m[1] : 0, end = m[2] ? Math.min(+m[2], size - 1) : size - 1;
  return new Response(buf.slice(start, end + 1), { status: 206, headers: {
    'Content-Type': 'audio/mpeg', 'Content-Range': `bytes ${start}-${end}/${size}`, 'Content-Length': String(end - start + 1), 'Accept-Ranges': 'bytes' } });
}
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET') return;
  if (/\/(audio|s)\/[^/]+\.mp3$/.test(new URL(e.request.url).pathname)) { e.respondWith(audioResponse(e.request)); return; }
  e.respondWith(caches.match(e.request, { ignoreSearch: true }).then(r => r || fetch(e.request)));
});
