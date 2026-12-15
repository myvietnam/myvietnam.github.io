/* MyVietnam Audio Player — service worker.
   App shell: cache-first (installable + opens offline).
   RSS feeds: network-first so the library stays fresh, with the last good
   copy as an offline fallback.
   Audio streams: never cached (too large, and range requests must pass
   through untouched). Bump CACHE below whenever the shell files change. */
var CACHE = 'myvn-player-v8';
var SHELL = ['./', 'index.html', 'manifest.json', 'icon-192.png', 'icon-512.png'];
var FEED_HOSTS = ['myvietnam.github.io', 'media.rss.com', 'protennis-player.github.io'];

self.addEventListener('install', function (e) {
  e.waitUntil(
    caches.open(CACHE).then(function (c) { return c.addAll(SHELL); })
      .then(function () { return self.skipWaiting(); })
  );
});

self.addEventListener('activate', function (e) {
  e.waitUntil(
    caches.keys().then(function (keys) {
      return Promise.all(keys.filter(function (k) { return k !== CACHE; })
        .map(function (k) { return caches.delete(k); }));
    }).then(function () { return self.clients.claim(); })
  );
});

function isFeed(url) {
  return FEED_HOSTS.indexOf(url.hostname) !== -1 && /\.xml($|\?)/.test(url.pathname);
}

function isAudio(url) {
  return /\.(mp3|m4a|flac|wav|ogg|aac)($|\?)/i.test(url.pathname);
}

self.addEventListener('fetch', function (e) {
  if (e.request.method !== 'GET') return;
  var url = new URL(e.request.url);
  if (isAudio(url)) return; // audio streams on demand, never cached
  if (isFeed(url)) {
    /* Cache under the bare feed URL (strip ?_mv= cache-bust) so the
       offline fallback actually hits. Only cache good responses. */
    var key = url.origin + url.pathname;
    e.respondWith(
      fetch(e.request).then(function (res) {
        if (res.ok) {
          var copy = res.clone();
          caches.open(CACHE).then(function (c) { c.put(key, copy); });
        }
        return res;
      }).catch(function () { return caches.match(key); })
    );
    return;
  }
  if (url.origin === self.location.origin && url.pathname.indexOf('/player/') === 0) {
    e.respondWith(
      caches.match(e.request).then(function (hit) { return hit || fetch(e.request); })
    );
  }
});
