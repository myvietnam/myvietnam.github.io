/* music.html — one shared player for the whole listening library.
   Same component and behaviour as the audiophile shelf: a full panel at
   the top of the page (cover, now-playing, track chips, transport, seek)
   plus a slim fixed bar that stays reachable while the page scrolls.
   Every archive.org item on the page feeds it through [data-embed]:
   jukebox rows (.jb-play) and disc cards (.disc-play). */
(function () {
  'use strict';

  var data = window.MUSIC_PLAYER_DATA;
  var root = document.getElementById('mp-player');
  if (!data || !root || !data.items) return;

  var items = data.items;

  var cover = document.getElementById('mp-cover');
  var titleEl = document.getElementById('mp-title');
  var artistEl = document.getElementById('mp-artist');
  var countEl = document.getElementById('mp-count');
  var chips = document.getElementById('mp-tracks');
  var audio = document.getElementById('mp-audio');
  var seek = root.querySelector('[data-mp="seek"]');
  var timeEl = root.querySelector('[data-mp="time"]');
  var playBtn = root.querySelector('[data-mp="play"]');
  var statusEl = root.querySelector('[data-mp="status"]');
  var prevBtn = root.querySelector('[data-mp="prev"]');
  var nextBtn = root.querySelector('[data-mp="next"]');

  var bar = document.getElementById('nowbar');
  var barTitle = document.getElementById('nowbar-title');
  var barArtist = document.getElementById('nowbar-artist');
  var barImg = document.getElementById('nowbar-img');
  var barCover = document.getElementById('nowbar-cover');
  var barGlyph = barCover ? barCover.querySelector('span') : null;
  var barPlay = document.getElementById('nowbar-play');
  var barPrev = document.getElementById('nowbar-prev');
  var barNext = document.getElementById('nowbar-next');
  var barSeek = document.getElementById('nowbar-seek');
  var barTime = document.getElementById('nowbar-time');
  var barClose = document.getElementById('nowbar-close');
  var barTop = document.getElementById('nowbar-top');

  var state = { id: null, index: 0, title: '', artist: '' };
  var started = false;
  var dismissed = false;

  /* The page opens on the audiobook: ten spoken chapters hosted on GitHub
     Releases (see music-player-data.js). Everything else stays a click away. */
  var BOOT_ITEM = {
    id: 'audiobook-nghe-lai-mot-the-ky',
    title: 'Nghe lại một thế kỷ',
    artistVi: 'Sách nói · mười chương',
    artistEn: 'Audiobook · ten chapters'
  };
  /* English section: same audiobook, English chapters (yeu voice).
     Vietnamese section keeps the Vietnamese chapters untouched. */
  var BOOT_ITEM_EN = {
    id: 'audiobook-nghe-lai-mot-the-ky-en',
    title: 'Listening Back Across a Century',
    artistVi: 'Sách nói · mười chương',
    artistEn: 'Audiobook · ten chapters'
  };

  function bootItem() { return isEnglish() ? BOOT_ITEM_EN : BOOT_ITEM; }
  function isBootId(id) { return id === BOOT_ITEM.id || id === BOOT_ITEM_EN.id; }

  function isEnglish() {
    return document.documentElement.getAttribute('lang') === 'en';
  }

  function fmt(sec) {
    if (!isFinite(sec) || sec == null) return '0:00';
    var m = Math.floor(sec / 60), s = Math.floor(sec % 60);
    return m + ':' + (s < 10 ? '0' : '') + s;
  }

  function item(id) {
    var it = items[id];
    return it && it.t && it.t.length ? it : null;
  }

  /* ---- fixed bar ------------------------------------------------ */

  function showBar() {
    if (!bar || dismissed) return;
    bar.hidden = false;
    document.body.classList.add('has-nowbar');
  }

  function syncBar() {
    if (!bar || bar.hidden) return;
    var playing = !audio.paused;
    if (barTitle) barTitle.textContent = state.title || '—';
    if (barArtist) barArtist.textContent = state.artist || '';
    if (barImg) {
      if (cover && cover.getAttribute('src')) {
        barImg.src = cover.getAttribute('src');
        barImg.hidden = false;
        if (barGlyph) barGlyph.hidden = true;
      } else {
        barImg.removeAttribute('src');
        barImg.hidden = true;
        if (barGlyph) barGlyph.hidden = false;
      }
    }
    if (barPlay) {
      barPlay.textContent = playing ? '❚❚' : '▶';
      barPlay.setAttribute('aria-pressed', playing ? 'true' : 'false');
      barPlay.setAttribute('aria-label', playing
        ? (isEnglish() ? 'Pause' : 'Tạm dừng')
        : (isEnglish() ? 'Play' : 'Phát'));
    }
  }

  function syncProgress() {
    var d = audio.duration;
    if (seek && isFinite(d) && d > 0) seek.value = Math.round(audio.currentTime / d * 100);
    if (timeEl) timeEl.textContent = fmt(audio.currentTime) + ' / ' + fmt(d);
    if (barSeek && isFinite(d) && d > 0) barSeek.value = Math.round(audio.currentTime / d * 100);
    if (barTime) barTime.textContent = fmt(audio.currentTime) + ' / ' + fmt(d);
  }

  /* ---- panel ---------------------------------------------------- */

  function setPlayUi(playing) {
    if (playBtn) {
      playBtn.textContent = playing ? '❚❚' : '▶';
      playBtn.setAttribute('aria-pressed', playing ? 'true' : 'false');
      playBtn.setAttribute('aria-label', playing
        ? (isEnglish() ? 'Pause' : 'Tạm dừng')
        : (isEnglish() ? 'Play' : 'Phát'));
      playBtn.classList.toggle('is-playing', playing);
    }
    if (statusEl) {
      statusEl.textContent = playing ? 'Đang phát / Playing'
        : (started ? 'Tạm dừng / Paused' : 'Sẵn sàng / Ready');
    }
    syncBar();
  }

  function scrollChipIntoView(btn) {
    if (!chips || !btn) return;
    var top = btn.offsetTop - chips.offsetTop;
    var bottom = top + btn.offsetHeight;
    if (top < chips.scrollTop) chips.scrollTop = top - 4;
    else if (bottom > chips.scrollTop + chips.clientHeight) {
      chips.scrollTop = bottom - chips.clientHeight + 4;
    }
  }

  function renderChips() {
    if (!chips) return;
    chips.innerHTML = '';
    var it = item(state.id);
    if (!it) return;
    it.t.forEach(function (tr, k) {
      var b = document.createElement('button');
      b.type = 'button';
      b.textContent = (k + 1) + '. ' + tr[0];
      b.setAttribute('title', tr[0]);
      if (k === state.index) b.className = 'is-current';
      b.addEventListener('click', function () { play(state.id, k, true); });
      chips.appendChild(b);
    });
    scrollChipIntoView(chips.querySelector('.is-current'));
    // Two rows of chips, measured rather than guessed: titles wrap, so the
    // row height varies from disc to disc.
    var btns = chips.querySelectorAll('button');
    var h = 0;
    for (var i = 0; i < Math.min(btns.length, 4); i++) h = Math.max(h, btns[i].offsetHeight);
    if (h) {
      var rows = window.matchMedia && window.matchMedia('(max-width: 640px)').matches ? 3 : 2;
      chips.style.maxHeight = (h * rows + 6) + 'px';
    }
  }

  function markTriggers() {
    var nodes = document.querySelectorAll('[data-embed]');
    Array.prototype.forEach.call(nodes, function (n) {
      var on = n.getAttribute('data-embed') === state.id;
      n.classList.toggle('is-playing', on && !audio.paused);
      n.classList.toggle('is-current', on);
      var card = n.closest ? n.closest('.disc-card') : null;
      if (card) card.classList.toggle('is-current', on);
    });
    // Chapter rows (audiobooks.html): the loaded chapter is marked.
    Array.prototype.forEach.call(document.querySelectorAll('[data-mp-jump]'), function (n) {
      var on = isBootId(n.getAttribute('data-mp-item') || bootItem().id) === isBootId(state.id) &&
               (isBootId(state.id) || (n.getAttribute('data-mp-item') || '') === state.id) &&
               Number(n.getAttribute('data-mp-jump')) === state.index;
      n.classList.toggle('is-current', on);
    });
  }

  function dockFor(node, id) {
    var key = node && node.getAttribute ? node.getAttribute('data-box') : '';
    var box = key ? document.getElementById('jukebox-' + key)
      : (node && node.closest ? node.closest('.jukebox') : null);
    if (!box) return;
    var t = box.querySelector('.jukebox-title');
    var c = box.querySelector('.jb-cover');
    if (t) t.textContent = state.title || '—';
    if (c && items[id]) {
      c.src = items[id].c;
      c.alt = state.title || '';
      c.hidden = false;
    }
  }

  /* Each section dock opens with the disc its list starts with. */
  function initDocks() {
    Array.prototype.forEach.call(document.querySelectorAll('.jukebox'), function (box) {
      var key = box.getAttribute('data-jukebox');
      var row = key ? document.querySelector('.jb-play[data-box="' + key + '"]') : null;
      if (!row) return;
      var it = items[row.getAttribute('data-embed')];
      var c = box.querySelector('.jb-cover');
      if (it && c) {
        c.src = it.c;
        c.alt = '';
        c.hidden = false;
      }
    });
  }

  function play(id, index, autoplay) {
    var it = item(id);
    if (!it) return false;
    state.id = id;
    state.index = Math.max(0, Math.min(index || 0, it.t.length - 1));
    var tr = it.t[state.index];
    audio.src = tr[1];
    if (cover) {
      cover.src = it.c;
      cover.alt = state.title;
    }
    if (titleEl) titleEl.textContent = state.title;
    if (artistEl) artistEl.textContent = state.artist;
    if (countEl) countEl.textContent = (state.index + 1) + ' / ' + it.t.length;
    renderChips();
    markTriggers();
    setPlayUi(false);
    if (autoplay) {
      var p = audio.play();
      if (p && p.catch) p.catch(function () { /* autoplay blocked */ });
    }
    return true;
  }

  function step(delta) {
    var it = item(state.id);
    if (!it) return;
    var j = state.index + delta;
    if (j < 0) j = it.t.length - 1;
    if (j >= it.t.length) j = 0;
    play(state.id, j, true);
  }

  if (audio) {
    audio.addEventListener('play', function () {
      started = true;
      showBar();
      setPlayUi(true);
      markTriggers();
    });
    audio.addEventListener('pause', function () {
      setPlayUi(false);
      markTriggers();
    });
    audio.addEventListener('ended', function () { step(1); });
    audio.addEventListener('error', function () {
      if (state.id === BOOT_ITEM_EN.id && !state.enFallback) {
        state.enFallback = true;
        var wasPlaying = started && !audio.paused;
        var idx = state.index;
        state.id = BOOT_ITEM.id;
        play(BOOT_ITEM.id, idx, wasPlaying);
      }
    }, true);
    audio.addEventListener('timeupdate', syncProgress);
    audio.addEventListener('loadedmetadata', syncProgress);
  }

  if (playBtn) playBtn.addEventListener('click', function () {
    if (!state.id) return;
    if (audio.paused) { var p = audio.play(); if (p && p.catch) p.catch(function () {}); }
    else audio.pause();
  });
  if (prevBtn) prevBtn.addEventListener('click', function () { step(-1); });
  if (nextBtn) nextBtn.addEventListener('click', function () { step(1); });
  if (seek) seek.addEventListener('input', function () {
    if (audio.duration) audio.currentTime = audio.duration * seek.value / 100;
  });

  /* ---- triggers (jukebox rows + disc cards) ---------------------- */

  function artistOf(node) {
    var a = node.getAttribute('data-artist');
    if (a) return a;
    var w = node.querySelector('.jb-writer span[data-lang="vi"]') || node.querySelector('.jb-writer');
    return w ? (w.textContent || '').split('·')[0].trim() : '';
  }

  document.addEventListener('click', function (ev) {
    var jump = ev.target.closest ? ev.target.closest('[data-mp-jump]') : null;
    if (jump) {
      ev.preventDefault();
      var jid = jump.getAttribute('data-mp-item') || bootItem().id;
      if (isBootId(jid)) jid = bootItem().id;
      var jdx = parseInt(jump.getAttribute('data-mp-jump'), 10) || 0;
      var jt = jump.getAttribute('data-title');
      if (isBootId(jid)) { state.title = bootItem().title; state.artist = isEnglish() ? bootItem().artistEn : bootItem().artistVi; }
      else if (jt) state.title = jt;
      var ja = jump.getAttribute('data-artist');
      if (ja) state.artist = ja;
      if (state.id === jid && state.index === jdx) {
        if (audio.paused) {
          var rp = audio.play();
          if (rp && rp.catch) rp.catch(function () {});
        } else {
          audio.pause();
        }
        return;
      }
      play(jid, jdx, true);
      return;
    }
    var node = ev.target.closest ? ev.target.closest('[data-embed]') : null;
    if (!node) return;
    var id = node.getAttribute('data-embed');
    if (!id) return;
    ev.preventDefault();
    state.title = node.getAttribute('data-title') || state.title || id;
    state.artist = artistOf(node) || state.artist;

    if (state.id === id) {
      if (audio.paused) {
        var p = audio.play();
        if (p && p.catch) p.catch(function () {});
      } else {
        audio.pause();
      }
      return;
    }
    if (!play(id, 0, true)) {
      window.open('https://archive.org/details/' + id, '_blank', 'noopener');
      return;
    }
    dockFor(node, id);
  });

  /* ---- fixed bar controls --------------------------------------- */

  if (barPlay) barPlay.addEventListener('click', function () {
    if (!state.id) return;
    if (audio.paused) { var p = audio.play(); if (p && p.catch) p.catch(function () {}); }
    else audio.pause();
  });
  if (barPrev) barPrev.addEventListener('click', function () { step(-1); });
  if (barNext) barNext.addEventListener('click', function () { step(1); });
  if (barSeek) barSeek.addEventListener('input', function () {
    if (audio.duration) audio.currentTime = audio.duration * barSeek.value / 100;
  });
  if (barClose) barClose.addEventListener('click', function () {
    dismissed = true;
    bar.hidden = true;
    document.body.classList.remove('has-nowbar');
  });
  if (barTop) barTop.addEventListener('click', function () {
    window.scrollTo({ top: 0, behavior: 'smooth' });
  });

  /* ---- language toggle: swap the boot audiobook's language ------- */

  Array.prototype.forEach.call(document.querySelectorAll('.lang-toggle button'), function (btn) {
    btn.addEventListener('click', function () {
      setTimeout(function () {
        if (!isBootId(state.id)) return;
        var target = bootItem();
        if (state.id === target.id) {
          state.title = target.title;
          state.artist = isEnglish() ? target.artistEn : target.artistVi;
          if (titleEl) titleEl.textContent = state.title;
          if (artistEl) artistEl.textContent = state.artist;
          syncBar();
          return;
        }
        var wasPlaying = !audio.paused;
        var idx = state.index;
        state.enFallback = false;
        state.title = target.title;
        state.artist = isEnglish() ? target.artistEn : target.artistVi;
        play(target.id, idx, wasPlaying);
      }, 0);
    });
  });

  /* ---- boot: show the first disc, ready but silent --------------- */

  var first = document.querySelector('[data-embed]');
  initDocks();
  if (item(bootItem().id)) {
    state.title = bootItem().title;
    state.artist = isEnglish() ? bootItem().artistEn : bootItem().artistVi;
    play(bootItem().id, 0, false);
  } else if (first) {
    state.title = first.getAttribute('data-title') || '';
    state.artist = artistOf(first);
    if (!play(first.getAttribute('data-embed'), 0, false)) {
      state.title = '';
      state.artist = '';
    } else {
      dockFor(first, first.getAttribute('data-embed'));
    }
  }
})();
