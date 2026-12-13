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
    p.load(x.ri, x.ti, true);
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
    var lang = langSel.value, dec = decSel.value, comp = compSel.value;
    var list = FAMOUS.filter(function (x) {
      var e = x.e;
      return (!lang || e.language === lang) && (!dec || e.decade === dec) && (!comp || e.composer === comp);
    });
    var vi = FAMOUS.filter(function (x) { return x.e.language === 'VI'; }).length;
    var en = FAMOUS.length - vi;
    countEl.textContent = list.length === FAMOUS.length
      ? FAMOUS.length + ' bài hát nổi tiếng đã kiểm chứng (' + vi + ' bài Việt · ' + en + ' bài quốc tế) — bấm ▶ để nghe. / ' +
        FAMOUS.length + ' verified famous songs (' + vi + ' Vietnamese · ' + en + ' Western) — press ▶ to play.'
      : 'Đang hiện ' + list.length + ' / ' + FAMOUS.length + ' bài · Showing ' + list.length + ' of ' + FAMOUS.length + ' songs';
    tracksEl.innerHTML = list.map(rowHTML).join('') ||
      '<p class="arc-famous-empty">Không có bài nào khớp bộ lọc. / No songs match these filters.</p>';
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
    tracksEl.querySelectorAll('.arc-famous-track').forEach(function (n) { n.classList.remove('is-current'); });
    btn.classList.add('is-current');
    playLinked(x);
  });

  if (audio) {
    audio.addEventListener('pause', function () {
      tracksEl.querySelectorAll('.arc-famous-track.is-current').forEach(function (n) { n.classList.remove('is-current'); });
    });
    audio.addEventListener('ended', function () {
      tracksEl.querySelectorAll('.arc-famous-track.is-current').forEach(function (n) { n.classList.remove('is-current'); });
    });
  }

  [langSel, decSel, compSel].forEach(function (sel) {
    sel.addEventListener('change', renderFamous);
  });

  loadFamous();
})();
