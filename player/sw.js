/* MyVietnam Audio Player — service worker (v2.0.36).
   App shell: cache-first (installable + opens offline).
   Library index JSON + RSS feeds: stale-while-revalidate — the last
   good copy answers instantly (warm boot <1s), the network copy
   refreshes the cache behind it for the next open. A request with
   ?_mv= (manual Refresh) is network-first so Refresh really is fresh.
   Optional audiophile-tags.json sidecar: same SWR treatment as
   the indexes (a 404 is never cached; absent = no tag UI).
   Audio streams: never cached (too large, and range requests must pass
   through untouched). Bump CACHE below whenever the shell files change. */
var CACHE = 'myvn-player-v26';
var SHELL = ['./', 'index.html', 'manifest.json', 'icon-192.png', 'icon-512.png', '../assets/js/stereo-spectrum.js?v=4'];
var INDEXES = ['index-albums.json', 'index-music.json', 'index-books.json', 'audiophile-parts.json'];
var FEED_HOSTS = ['myvietnam.github.io', 'media.rss.com', 'protennis-player.github.io', 'henryphamduc.github.io', 'taichinow.github.io', 'arts-master.github.io', 'bioworld-life.github.io', 'esotericism-huyenhoc.github.io'];

self.addEventListener('install', function (e) {
  e.waitUntil(
    caches.open(CACHE).then(function (c) {
      return c.addAll(SHELL).then(function () {
        /* Precache the first-paint indexes too, but never let a
           missing one (mid-deploy) fail the whole install. */
        return Promise.all(INDEXES.map(function (u) {
          return c.add(u).catch(function () { /* runtime SWR will fill it */ });
        }));
      });
    }).then(function () { return self.skipWaiting(); })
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

function isIndex(url) {
  return /\/(player\/(index-(albums|music|books)|audiophile-parts)|audiophile-tags)\.json$/.test(url.pathname);
}

function isAudio(url) {
  return /\.(mp3|m4a|flac|wav|ogg|aac)($|\?)/i.test(url.pathname);
}

self.addEventListener('fetch', function (e) {
  if (e.request.method !== 'GET') return;
  var url = new URL(e.request.url);
  if (isAudio(url)) return; // audio streams on demand, never cached
  if (isFeed(url) || isIndex(url)) {
    /* Cache under the bare URL (strip ?_mv= cache-bust) so the
       fallback actually hits. Only cache good responses. */
    var key = url.origin + url.pathname;
    var bust = /[?&]_mv=/.test(url.search);
    var network = fetch(e.request).then(function (res) {
      if (res.ok) {
        var copy = res.clone();
        caches.open(CACHE).then(function (c) { c.put(key, copy); });
      }
      return res;
    });
    if (bust) {
      /* Manual refresh: fresh first, cached copy only if network fails. */
      e.respondWith(network.catch(function () { return caches.match(key); }));
    } else {
      /* Stale-while-revalidate: instant cached copy, refresh behind. */
      e.respondWith(
        caches.match(key).then(function (hit) {
          if (hit) {
            e.waitUntil(network.catch(function () { /* keep stale copy */ }));
            return hit;
          }
          return network;
        })
      );
    }
    return;
  }
  if (url.origin === self.location.origin && url.pathname.indexOf('/player/') === 0) {
    /* Shell HTML network-first (Dec 25): stale-while-revalidate served
       the pre-fix player on Henry's first reload after a deploy, so a
       playback fix looked like it had not worked. Fresh HTML first,
       cached shell only when offline. Other shell files stay SWR. */
    var isShellHtml = e.request.mode === 'navigate' || /\/(index\.html)?$/.test(url.pathname);
    if (isShellHtml) {
      e.respondWith(
        fetch(e.request).then(function (res) {
          if (res.ok) { var copy = res.clone(); caches.open(CACHE).then(function (c) { c.put(e.request, copy); }); }
          return res;
        }).catch(function () { return caches.match(e.request).then(function (hit) { return hit || caches.match('index.html'); }); })
      );
      return;
    }
    e.respondWith(
      caches.match(e.request).then(function (hit) { var net = fetch(e.request).then(function (res) { if (res.ok) { var copy = res.clone(); caches.open(CACHE).then(function (c) { c.put(e.request, copy); }); } return res; }); if (hit) { e.waitUntil(net.catch(function () {})); return hit; } return net; })
    );
  }
});
