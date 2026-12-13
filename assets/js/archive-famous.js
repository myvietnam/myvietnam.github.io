/* Audiophile shelf — "Most famous songs" section.
   Mirrors the karaoke page's famous-songs section (karaoke/index.html),
   but links each entry to a track on THIS shelf instead of the karaoke
   catalog: release by id == entry.albumId, track by 1-based trackNo,
   guarded by a folded-title or archive.org src match. Entries whose
   album is not on the shelf fall back to a folded song-title search
   across all shelf tracks (preferring a version by one of the entry's
   singers). Only linked entries are shown. Playback goes through the
   shelf's own player (window.ARC_PLAYER from archive-audiophile.js) —
   no second audio element. */
(function () {
  'use strict';

  var countEl = document.getElementById('arc-famous-count');
  var tracksEl = document.getElementById('arc-famous-tracks');
  var langSel = document.getElementById('arc-famous-lang');
  var decSel = document.getElementById('arc-famous-decade');
  var compSel = document.getElementById('arc-famous-composer');
  var audio = document.getElementById('arc-audio');
  if (!countEl || !tracksEl || !langSel || !decSel || !compSel) return;

  var data = window.ARCHIVE_AUDIOPHILE;
  var releases = (data && data.releases) || [];
  var FAMOUS = []; // verified entries: {e, ri, ti, via}
  // Active shuffle pool: { current, played: {key:true}, history: [x] }.
  // The pool is the currently filtered famous list; it stays active until
  // a song is played from outside the famous section (the player clears
  // its pool on any load not made through loadFromPool).
  var pool = null;

  function keyOf(x) { return x.ri + ':' + x.ti; }

  function filteredFamous() {
    var lang = langSel.value, dec = decSel.value, comp = compSel.value;
    return FAMOUS.filter(function (x) {
      var e = x.e;
      return (!lang || e.language === lang) && (!dec || e.decade === dec) && (!comp || e.composer === comp);
    });
  }

  function markCurrent(x) {
    tracksEl.querySelectorAll('.arc-famous-track.is-current').forEach(function (n) { n.classList.remove('is-current'); });
    if (!x) return;
    var row = tracksEl.querySelector('.arc-famous-track[data-ri="' + x.ri + '"][data-ti="' + x.ti + '"]');
    if (row) row.classList.add('is-current');
  }

  // Shuffle-bag advance over the CURRENTLY filtered list, so the pool
  // follows the filters even mid-play. No song repeats until every other
  // song in the pool has played, then the bag reshuffles; never the same
  // song twice in a row while the pool has more than one song. A
  // one-song pool replays that song. Returns null when it cannot advance.
  function poolNext() {
    if (!pool) return null;
    var list = filteredFamous();
    if (!list.length) return null;
    if (list.length === 1) return list[0];
    var cur = keyOf(pool.current);
    var fresh = list.filter(function (x) { return keyOf(x) !== cur && !pool.played[keyOf(x)]; });
    if (!fresh.length) {
      pool.played = {}; // bag exhausted: reshuffle, except the song just heard
      fresh = list.filter(function (x) { return keyOf(x) !== cur; });
    }
    if (!fresh.length) return null;
    return fresh[Math.floor(Math.random() * fresh.length)];
  }

  function poolAdvanceTo(x, isBack) {
    pool.current = x;
    pool.played[keyOf(x)] = true;
    if (!isBack) pool.history.push(x);
    var p = window.ARC_PLAYER;
    if (p && typeof p.loadFromPool === 'function') p.loadFromPool(x.ri, x.ti);
    else if (p) p.load(x.ri, x.ti, true);
    markCurrent(x);
  }

  // Handlers installed on the player via ARC_PLAYER.setPool. Each returns
  // true when it loaded the next track, so the shelf's own advance is skipped.
  var poolHandlers = {
    onEnded: function () {
      var next = poolNext();
      if (!next) return false;
      poolAdvanceTo(next, false);
      return true;
    },
    onStep: function (delta) {
      if (!pool) return false;
      if (delta > 0) {
        var next = poolNext();
        if (!next) return false;
        poolAdvanceTo(next, false);
        return true;
      }
      // Prev: restart the current song if more than ~3s in; otherwise the
      // previous pool song from the history, or restart if there is none.
      if (audio && audio.currentTime > 3) {
        audio.currentTime = 0;
        if (audio.paused) { var pr = audio.play(); if (pr && pr.catch) pr.catch(function () {}); }
        return true;
      }
      if (pool.history.length > 1) {
        pool.history.pop(); // drop current
        var prev = pool.history[pool.history.length - 1];
        poolAdvanceTo(prev, true); // already in history; don't push twice
        return true;
      }
      if (audio) {
        audio.currentTime = 0;
        if (audio.paused) { var pr2 = audio.play(); if (pr2 && pr2.catch) pr2.catch(function () {}); }
      }
      return true;
    }
  };

  function startPool(x) {
    pool = { current: x, played: {}, history: [x] };
    pool.played[keyOf(x)] = true;
    var p = window.ARC_PLAYER;
    if (p && typeof p.setPool === 'function') p.setPool(poolHandlers);
  }

  function fold(s) {
    return String(s || '').toLowerCase().normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd').trim();
  }
  function esc(s) {
    return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;')
      .replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }
  function clean(s) { return String(s || '').replace(/\s+/g, ' ').trim(); }

  function linkEntry(e) {
    var byId = null;
    for (var i = 0; i < releases.length; i++) {
      if (releases[i].id === e.albumId) { byId = i; break; }
    }
    if (byId !== null) {
      var rel = releases[byId];
      var t = rel.tracks && rel.tracks[(e.trackNo || 1) - 1];
      if (t && (t.src === e.src || fold(t.title) === fold(e.trackTitle) || fold(t.title) === fold(e.song))) {
        return { e: e, ri: byId, ti: (e.trackNo || 1) - 1, via: 'album' };
      }
    }
    // Fallback: folded song-title search across all shelf tracks. When the
    // song exists on several albums, prefer a version by one of the
    // entry's singers; otherwise take the first title match.
    var fSong = fold(e.song), fTitle = fold(e.trackTitle);
    var singers = (e.singer || []).map(fold);
    var first = null;
    for (var a = 0; a < releases.length; a++) {
      var r = releases[a];
      for (var k = 0; k < (r.tracks || []).length; k++) {
        var tr = r.tracks[k];
        if (fold(tr.title) === fSong || fold(tr.title) === fTitle) {
          if (singers.indexOf(fold(r.creator)) !== -1) {
            return { e: e, ri: a, ti: k, via: 'title' };
          }
          if (!first) first = { e: e, ri: a, ti: k, via: 'title' };
        }
      }
    }
    return first;
  }

  function loadFamous() {
    if (!releases.length) {
      countEl.textContent = 'Không tải được dữ liệu audiophile nên chưa thể liên kết các bài nổi tiếng. / Could not load the audiophile data, so the famous songs cannot be linked yet.';
      tracksEl.innerHTML = '';
      return;
    }
    fetch('/karaoke/famous-1000.json', { cache: 'no-cache' }).then(function (r) {
      if (!r.ok) throw new Error('HTTP ' + r.status);
      return r.json();
    }).then(function (json) {
      var list = Array.isArray(json) ? json : (json.songs || []);
      FAMOUS = [];
      list.forEach(function (e) {
        if (!e) return;
        var linked = linkEntry(e);
        if (linked) FAMOUS.push(linked);
      });
      buildFilters();
      renderFamous();
    }).catch(function () {
      countEl.textContent = 'Không tải được danh sách bài nổi tiếng — thử tải lại trang. / Could not load the famous-songs list — try reloading the page.';
      tracksEl.innerHTML = '';
    });
  }

  function buildFilters() {
    var decades = {}, composers = {};
    FAMOUS.forEach(function (x) {
      var e = x.e;
      if (e.decade) decades[e.decade] = (decades[e.decade] || 0) + 1;
      if (e.composer) composers[e.composer] = (composers[e.composer] || 0) + 1;
    });
    var decList = Object.keys(decades).sort();
    decSel.innerHTML = '<option value="">— Thập niên · Decade —</option>' +
      decList.map(function (d) {
        return '<option value="' + esc(d) + '">' + esc(d) + ' (' + decades[d] + ')</option>';
      }).join('');
    var compList = Object.keys(composers).sort(function (a, b) {
      return composers[b] - composers[a] || a.localeCompare(b);
    });
    compSel.innerHTML = '<option value="">— Nhạc sĩ · Composer (' + compList.length + ') —</option>' +
      compList.map(function (c) {
        return '<option value="' + esc(c) + '">' + esc(c) + ' (' + composers[c] + ')</option>';
      }).join('');
  }

  function playLinked(x) {
    var p = window.ARC_PLAYER;
    if (!p || typeof p.load !== 'function') return;
    if (p.current) {
      var cur = p.current();
      if (cur && cur.release === x.ri && cur.track === x.ti && !cur.paused && audio) {
        audio.pause();
        return;
      }
    }
    // Tapping a famous song starts (or restarts) the shuffle pool from the
    // currently filtered list, with this song as current.
    startPool(x);
    if (typeof p.loadFromPool === 'function') p.loadFromPool(x.ri, x.ti);
    else p.load(x.ri, x.ti, true);
    markCurrent(x);
  }

  function rowHTML(x) {
    var e = x.e;
    var singers = (e.singer || []).filter(function (s) { return clean(s); });
    var by = (singers.length ? singers.join(' · ') : clean(releases[x.ri].creator) || '—');
    if (e.composer) by += ' · ' + e.composer;
    by += ' · ' + (e.albumTitle || releases[x.ri].title || '');
    return '<button type="button" class="arc-famous-track" data-ri="' + x.ri + '" data-ti="' + x.ti + '"' +
      ' title="Nghe / Play">' +
      '<span class="af-no" aria-hidden="true">▶</span>' +
      '<span><span class="arc-famous-name">' + esc(e.song) + '</span>' +
      '<span class="arc-famous-by">' + esc(by) + '</span></span></button>';
  }

  function renderFamous() {
    var list = filteredFamous();
    var vi = FAMOUS.filter(function (x) { return x.e.language === 'VI'; }).length;
    var en = FAMOUS.length - vi;
    countEl.textContent = list.length === FAMOUS.length
      ? FAMOUS.length + ' bài hát nổi tiếng đã kiểm chứng (' + vi + ' bài Việt · ' + en + ' bài quốc tế) — bấm ▶ để nghe. / ' +
        FAMOUS.length + ' verified famous songs (' + vi + ' Vietnamese · ' + en + ' Western) — press ▶ to play.'
      : 'Đang hiện ' + list.length + ' / ' + FAMOUS.length + ' bài · Showing ' + list.length + ' of ' + FAMOUS.length + ' songs';
    tracksEl.innerHTML = list.map(rowHTML).join('') ||
      '<p class="arc-famous-empty">Không có bài nào khớp bộ lọc. / No songs match these filters.</p>';
    // A filter change re-renders the rows: keep the highlight on the song
    // that is still playing, if it is still in the list.
    markCurrent(pool ? pool.current : null);
  }

  tracksEl.addEventListener('click', function (ev) {
    var btn = ev.target.closest ? ev.target.closest('.arc-famous-track') : null;
    if (!btn) return;
    var ri = Number(btn.getAttribute('data-ri'));
    var ti = Number(btn.getAttribute('data-ti'));
    var x = null;
    for (var i = 0; i < FAMOUS.length; i++) {
      if (FAMOUS[i].ri === ri && FAMOUS[i].ti === ti) { x = FAMOUS[i]; break; }
    }
    if (!x) return;
    playLinked(x);
  });

  if (audio) {
    audio.addEventListener('play', function () {
      // Reconcile the highlight (and the pool) with what is actually
      // playing: a shelf track loaded outside the famous section ends the
      // pool, so drop the local pool and the highlight then.
      if (!pool) return;
      var p = window.ARC_PLAYER;
      var cur = p && p.current ? p.current() : null;
      if (cur && (cur.release !== pool.current.ri || cur.track !== pool.current.ti)) {
        pool = null;
        markCurrent(null);
        return;
      }
      markCurrent(pool.current);
    });
    audio.addEventListener('pause', function () {
      tracksEl.querySelectorAll('.arc-famous-track.is-current').forEach(function (n) { n.classList.remove('is-current'); });
    });
    audio.addEventListener('ended', function () {
      // When the pool is active the player's ended handler already
      // advanced to the next pool song (the 'play' event re-marks the
      // highlight); only clear it when there is no pool to advance.
      if (pool) return;
      tracksEl.querySelectorAll('.arc-famous-track.is-current').forEach(function (n) { n.classList.remove('is-current'); });
    });
  }

  [langSel, decSel, compSel].forEach(function (sel) {
    sel.addEventListener('change', renderFamous);
  });

  loadFamous();
})();
