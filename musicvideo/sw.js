/* MyVietnam Video Player — service worker.
   App shell: cache-first (installable + opens offline).
   youtube.json: network-first so the playlists stay fresh, with the
   last good copy as an offline fallback.
   archive.org and YouTube streams/embeds: never cached (video data
   must pass through untouched). Bump CACHE below whenever the shell
   files change. */
var CACHE = 'myvn-mvplayer-v10';
var SHELL = ['./', 'index.html', 'manifest.json', 'youtube.json', 'unplayable.json', 'icon-192.png', 'icon-512.png'];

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

function isData(url) {
  return url.origin === self.location.origin && /\/musicvideo\/(youtube|unplayable)\.json($|\?)/.test(url.pathname);
}

function isMedia(url) {
  return /\.(mp4|mp3|m4a|flac|wav|ogg|webm|aac)($|\?)/i.test(url.pathname)
    || url.hostname.indexOf('archive.org') !== -1
    || url.hostname.indexOf('youtube.com') !== -1
    || url.hostname.indexOf('youtu.be') !== -1
    || url.hostname.indexOf('ytimg.com') !== -1;
}

self.addEventListener('fetch', function (e) {
  if (e.request.method !== 'GET') return;
  var url = new URL(e.request.url);
  if (isMedia(url)) return; // video streams and embeds on demand, never cached
  if (isData(url)) {
    e.respondWith(
      fetch(e.request).then(function (res) {
        var copy = res.clone();
        caches.open(CACHE).then(function (c) { c.put(e.request, copy); });
        return res;
      }).catch(function () { return caches.match(e.request); })
    );
    return;
  }
  if (url.origin === self.location.origin && url.pathname.indexOf('/musicvideo/') === 0) {
    e.respondWith(
      caches.match(e.request).then(function (hit) { var net = fetch(e.request).then(function (res) { if (res.ok) { var copy = res.clone(); caches.open(CACHE).then(function (c) { c.put(e.request, copy); }); } return res; }); if (hit) { e.waitUntil(net.catch(function () {})); return hit; } return net; })
    );
  }
});
