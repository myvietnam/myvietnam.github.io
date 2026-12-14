/* archive.org audiophile shelf — progressive card grid + one shared player. */
(function () {
  'use strict';

  var data = window.ARCHIVE_AUDIOPHILE;
  var grid = document.getElementById('arc-grid');
  if (!data || !grid || !data.releases.length) return;

  var releases = data.releases;
  var audio = document.getElementById('arc-audio');
  var nowCover = document.getElementById('arc-cover');
  var coverWrap = document.getElementById('arc-cover-wrap');
  // No cover (or a cover URL that 404s) shows the ♪ tile, never a broken-image icon.
  function setCover(src) {
    if (!nowCover) return;
    if (src) {
      nowCover.src = src;
      nowCover.hidden = false;
    } else {
      nowCover.removeAttribute('src');
      nowCover.hidden = true;
    }
  }
  if (nowCover) nowCover.addEventListener('error', function () { setCover(''); });
  var nowTitle = document.getElementById('arc-title');
  var nowArtist = document.getElementById('arc-artist');
  var nowCount = document.getElementById('arc-count');
  var trackBox = document.getElementById('arc-tracks');
  var seek = document.querySelector('[data-arc="seek"]');
  var timeEl = document.querySelector('[data-arc="time"]');
  var search = document.getElementById('arc-search');
  var chips = document.getElementById('arc-chips');
  var countEl = document.getElementById('arc-total');
  var playBtn = document.querySelector('[data-arc="play"]');
  var playState = document.querySelector('[data-arc="status"]');

  var state = { release: -1, track: 0, category: 'all', query: '' };
  var cardEls = [];
  var started = false;
  // Shuffle pool for the "Most famous songs" section (archive-famous.js):
  // { onEnded(), onStep(delta) } — either returns true when it loaded the
  // next track, in which case the shelf's own advance is skipped.
  var pool = null;
  var fromPool = false; // true only while load() runs on the pool's behalf

  function el(tag, cls, text) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text != null) n.textContent = text;
    return n;
  }

  function fmt(sec) {
    if (!isFinite(sec)) return '0:00';
    var m = Math.floor(sec / 60), s = Math.floor(sec % 60);
    return m + ':' + (s < 10 ? '0' : '') + s;
  }

  function fold(s) {
    return (s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '')
      .replace(/đ/g, 'd').replace(/Đ/g, 'D').toLowerCase();
  }

  function isEnglish() {
    return document.documentElement.getAttribute('lang') === 'en';
  }

  function setPlayUi(playing) {
    if (playBtn) {
      playBtn.textContent = playing ? '❚❚' : '▶';
      playBtn.setAttribute('aria-label', playing ? 'Pause / Tạm dừng' : 'Play / Phát');
      playBtn.setAttribute('aria-pressed', playing ? 'true' : 'false');
      playBtn.classList.toggle('is-playing', playing);
    }
    if (playState) {
      playState.textContent = playing ? 'Đang phát / Playing'
        : (started ? 'Tạm dừng / Paused' : 'Sẵn sàng / Ready');
    }
    cardEls.forEach(function (card) {
      var btn = card.querySelector('.arc-play');
      if (!btn) return;
      var isCurrent = Number(card.getAttribute('data-release')) === state.release;
      var active = isCurrent && playing;
      btn.textContent = active
        ? (isEnglish() ? '❚❚ Pause' : '❚❚ Tạm dừng')
        : (isEnglish() ? '▶ Play' : '▶ Nghe');
      btn.classList.toggle('is-playing', active);
      btn.classList.toggle('is-current', isCurrent);
      btn.setAttribute('aria-label', active ? 'Pause / Tạm dừng' : 'Play / Phát');
    });
  }

  function renderTracks() {
    if (!trackBox) return;
    trackBox.innerHTML = '';
    if (state.release < 0) return;
    var rel_tracks = releases[state.release].tracks;
    rel_tracks.forEach(function (tr, k) {
      var b = el('button', k === state.track ? 'is-current' : '', (k + 1) + '. ' + tr.title);
      b.type = 'button';
      b.setAttribute('title', tr.title);
      b.addEventListener('click', function () { load(state.release, k, true); });
      trackBox.appendChild(b);
    });
    var cur = trackBox.querySelector('.is-current');
    if (cur && cur.scrollIntoView) cur.scrollIntoView({ block: 'nearest' });
  }

  function load(i, j, autoplay) {
    var fp = fromPool;
    fromPool = false;
    if (!releases[i] || !releases[i].tracks[j]) return;
    // Any load not made on the pool's behalf ends pool play: a shelf track,
    // a card play button, step(), or an external ARC_PLAYER.load call.
    if (!fp) pool = null;
    state.release = i;
    state.track = j;
    var rel = releases[i];
    var tr = rel.tracks[j];
    audio.src = tr.mp3 || tr.src;
    setCover(rel.cover);
    if (nowTitle) nowTitle.textContent = rel.title;
    if (nowArtist) nowArtist.textContent = rel.creator;
    if (nowCount) nowCount.textContent = (j + 1) + ' / ' + rel.tracks.length;
    renderTracks();
    cardEls.forEach(function (card) {
      card.classList.toggle('is-current', Number(card.getAttribute('data-release')) === i);
    });
    setPlayUi(false);
    if (autoplay) {
      var p = audio.play();
      if (p && p.catch) p.catch(function () { /* autoplay blocked */ });
    }
  }

  function step(delta) {
    if (state.release < 0) { load(0, 0, true); return; }
    var rel = releases[state.release];
    var j = state.track + delta;
    if (j >= rel.tracks.length) {
      var next = (state.release + 1) % releases.length;
      load(next, 0, true);
    } else if (j < 0) {
      var prev = (state.release - 1 + releases.length) % releases.length;
      load(prev, releases[prev].tracks.length - 1, true);
    } else {
      load(state.release, j, true);
    }
  }

  if (audio) {
    audio.addEventListener('play', function () { started = true; setPlayUi(true); });
    audio.addEventListener('pause', function () { setPlayUi(false); });
    audio.addEventListener('ended', function () {
      setPlayUi(false);
      if (pool && typeof pool.onEnded === 'function' && pool.onEnded()) return;
      step(1);
    });
    audio.addEventListener('emptied', function () { setPlayUi(false); });
    audio.addEventListener('timeupdate', function () {
      if (seek && audio.duration) seek.value = Math.round(audio.currentTime / audio.duration * 100);
      if (timeEl) timeEl.textContent = fmt(audio.currentTime) + ' / ' + fmt(audio.duration);
    });
  }
  if (playBtn) playBtn.addEventListener('click', function () {
    if (state.release < 0) { load(0, 0, true); return; }
    if (audio.paused) { var p = audio.play(); if (p && p.catch) p.catch(function () {}); }
    else audio.pause();
  });
  var prevBtn = document.querySelector('[data-arc="prev"]');
  if (prevBtn) prevBtn.addEventListener('click', function () {
    if (pool && typeof pool.onStep === 'function' && pool.onStep(-1)) return;
    step(-1);
  });
  var nextBtn = document.querySelector('[data-arc="next"]');
  if (nextBtn) nextBtn.addEventListener('click', function () {
    if (pool && typeof pool.onStep === 'function' && pool.onStep(1)) return;
    step(1);
  });
  if (seek) seek.addEventListener('input', function () {
    if (audio.duration) audio.currentTime = audio.duration * seek.value / 100;
  });

  var categoryNames = {
    'nhac-vang': 'Nhạc Vàng / Golden Age',
    'vietnam-1975': 'VN sau 1975 · Trữ Tình & Bolero / Modern Vietnam',
    'quoc-te': 'Nhạc Quốc Tế / International',
    'classical': 'Cổ điển & Giao hưởng / Classical & Symphony',
    'nhac-khong-loi': 'Nhạc Không Lời / Instrumental'
  };
  var categories = [
    ['all', 'Tất cả / All'],
    ['nhac-vang', categoryNames['nhac-vang']],
    ['vietnam-1975', categoryNames['vietnam-1975']],
    ['quoc-te', categoryNames['quoc-te']],
    ['classical', categoryNames['classical']],
    ['nhac-khong-loi', categoryNames['nhac-khong-loi']],
  ];
  if (chips) {
    categories.forEach(function (pair, idx) {
      var b = el('button', 'arc-chip' + (idx === 0 ? ' is-active' : ''), pair[1]);
      b.type = 'button';
      b.setAttribute('data-cat', pair[0]);
      b.addEventListener('click', function () {
        state.category = pair[0];
        chips.querySelectorAll('.arc-chip').forEach(function (n) { n.classList.remove('is-active'); });
        b.classList.add('is-active');
        render();
      });
      chips.appendChild(b);
    });
  }
  if (search) search.addEventListener('input', function () {
    state.query = fold(search.value.trim());
    render();
  });

  function card(rel, i) {
    var a = el('article', 'card arc-card');
    a.setAttribute('data-release', String(i));
    a.setAttribute('data-searchable', fold(rel.title + ' ' + (rel.originalTitle || '') + ' ' + rel.creator + ' ' + rel.category));
    var link = el('a', 'arc-thumb');
    link.href = rel.item;
    link.target = '_blank';
    link.rel = 'noopener noreferrer';
    if (rel.cover) {
      var img = el('img');
      img.src = rel.cover;
      img.alt = rel.originalTitle || rel.title;
      img.loading = 'lazy';
      img.width = 320;
      img.height = 320;
      img.addEventListener('error', function () {
        var ph = el('span', 'arc-thumb-ph', '♪');
        ph.setAttribute('aria-hidden', 'true');
        if (img.parentNode) img.parentNode.replaceChild(ph, img);
      });
      link.appendChild(img);
    } else {
      var ph = el('span', 'arc-thumb-ph', '♪');
      ph.setAttribute('aria-hidden', 'true');
      link.appendChild(ph);
    }
    a.appendChild(link);
    var info = el('div', 'arc-info');
    var h = el('h3');
    var titleLink = el('a', null, rel.title);
    titleLink.href = rel.item;
    titleLink.target = '_blank';
    titleLink.rel = 'noopener noreferrer';
    if (rel.originalTitle) titleLink.title = rel.originalTitle;
    h.appendChild(titleLink);
    info.appendChild(h);
    info.appendChild(el('p', 'card-index', rel.creator));
    var meta = el('p', 'arc-meta');
    meta.textContent = rel.tracks.length + ' track' + (rel.tracks.length === 1 ? '' : 's') +
      (rel.year ? ' · ' + rel.year : '') + ' · ' + (categoryNames[rel.category] || rel.category);
    info.appendChild(meta);
    var btns = el('div', 'arc-actions');
    var play = el('button', 'btn btn-ghost arc-play');
    play.type = 'button';
    play.textContent = isEnglish() ? '▶ Play' : '▶ Nghe';
    play.setAttribute('aria-label', 'Play / Phát');
    play.addEventListener('click', function () {
      if (state.release === i && audio && !audio.paused) { audio.pause(); return; }
      load(i, 0, true);
    });
    btns.appendChild(play);
    var open = el('a', 'arc-open');
    open.href = rel.item;
    open.target = '_blank';
    open.rel = 'noopener noreferrer';
    open.textContent = 'archive.org →';
    btns.appendChild(open);
    info.appendChild(btns);
    var bios = window.ARCHIVE_SINGER_BIOS;
    var bio = bios && bios[fold(rel.creator)];
    if (bio) {
      var det = el('details', 'arc-bio');
      var sum = el('summary');
      var sumVi = el('span', null, 'Tiểu sử');
      sumVi.setAttribute('data-lang', 'vi');
      var sumEn = el('span', null, 'Biography');
      sumEn.setAttribute('data-lang', 'en');
      sum.appendChild(sumVi);
      sum.appendChild(sumEn);
      det.appendChild(sum);
      var pVi = el('p', null, bio.vi);
      pVi.setAttribute('data-lang', 'vi');
      var pEn = el('p', null, bio.en);
      pEn.setAttribute('data-lang', 'en');
      det.appendChild(pVi);
      det.appendChild(pEn);
      var src = el('p', 'arc-bio-src');
      var srcVi = el('a', null, 'Nguồn: Wikipedia');
      srcVi.href = bio.url;
      srcVi.target = '_blank';
      srcVi.rel = 'noopener noreferrer';
      srcVi.setAttribute('data-lang', 'vi');
      var srcEn = el('a', null, 'Source: Wikipedia');
      srcEn.href = bio.url;
      srcEn.target = '_blank';
      srcEn.rel = 'noopener noreferrer';
      srcEn.setAttribute('data-lang', 'en');
      src.appendChild(srcVi);
      src.appendChild(srcEn);
      det.appendChild(src);
      info.appendChild(det);
    }
    a.appendChild(info);
    return a;
  }

  function render() {
    grid.innerHTML = '';
    cardEls = [];
    var hits = 0;
    releases.forEach(function (rel, i) {
      if (state.category !== 'all' && rel.category !== state.category) return;
      if (state.query && fold(rel.title + ' ' + (rel.originalTitle || '') + ' ' + rel.creator + ' ' + rel.note).indexOf(state.query) === -1) return;
      var c = card(rel, i);
      grid.appendChild(c);
      cardEls.push(c);
      hits++;
    });
    if (countEl) countEl.textContent = hits + ' / ' + releases.length;
    if (state.release >= 0 && releases[state.release]) {
      var curCard = grid.querySelector('.arc-card[data-release="' + state.release + '"]');
      if (curCard) curCard.classList.add('is-current');
    }
    setPlayUi(audio ? !audio.paused : false);
  }

  render();
  load(0, 0, false);

  // Exposed for the "Most famous songs" section (assets/js/archive-famous.js):
  // play any shelf track through this same player — the now-bar follows
  // #arc-audio, so it lights up exactly as if the track came from a card.
  window.ARC_PLAYER = {
    load: load,
    current: function () {
      return { release: state.release, track: state.track, paused: audio ? audio.paused : true };
    },
    // Pool hook for the "Most famous songs" section (archive-famous.js).
    // setPool installs { onEnded(), onStep(delta) }; either returns true
    // when it loaded the next track, and the shelf's own advance is then
    // skipped. loadFromPool is the only load path that keeps the pool
    // alive — every other load() clears it (see load() above).
    setPool: function (p) { pool = p || null; },
    clearPool: function () { pool = null; },
    loadFromPool: function (i, j) { fromPool = true; load(i, j, true); }
  };
})();
