/* archive.org audiophile shelf — progressive card grid + one shared player. */
(function () {
  'use strict';

  var data = window.ARCHIVE_AUDIOPHILE;
  var grid = document.getElementById('arc-grid');
  if (!data || !grid || !data.releases.length) return;

  var releases = data.releases;
  var audio = document.getElementById('arc-audio');
  var nowCover = document.getElementById('arc-cover');
  var nowTitle = document.getElementById('arc-title');
  var nowArtist = document.getElementById('arc-artist');
  var nowCount = document.getElementById('arc-count');
  var trackBox = document.getElementById('arc-tracks');
  var seek = document.querySelector('[data-arc="seek"]');
  var timeEl = document.querySelector('[data-arc="time"]');
  var search = document.getElementById('arc-search');
  var chips = document.getElementById('arc-chips');
  var artistBox = document.getElementById('arc-artists');
  var countEl = document.getElementById('arc-total');

  var state = { release: -1, track: 0, category: 'all', query: '' };
  var cardEls = [];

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
    if (!releases[i] || !releases[i].tracks[j]) return;
    state.release = i;
    state.track = j;
    var rel = releases[i];
    var tr = rel.tracks[j];
    audio.src = tr.mp3 || tr.src;
    if (nowCover) nowCover.src = rel.cover;
    if (nowTitle) nowTitle.textContent = rel.title;
    if (nowArtist) nowArtist.textContent = rel.creator;
    if (nowCount) nowCount.textContent = (j + 1) + ' / ' + rel.tracks.length;
    renderTracks();
    cardEls.forEach(function (card, k) { card.classList.toggle('is-current', k === i); });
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
    audio.addEventListener('ended', function () { step(1); });
    audio.addEventListener('timeupdate', function () {
      if (seek && audio.duration) seek.value = Math.round(audio.currentTime / audio.duration * 100);
      if (timeEl) timeEl.textContent = fmt(audio.currentTime) + ' / ' + fmt(audio.duration);
    });
  }
  var playBtn = document.querySelector('[data-arc="play"]');
  if (playBtn) playBtn.addEventListener('click', function () {
    if (state.release < 0) { load(0, 0, true); return; }
    if (audio.paused) { var p = audio.play(); if (p && p.catch) p.catch(function () {}); }
    else audio.pause();
  });
  var prevBtn = document.querySelector('[data-arc="prev"]');
  if (prevBtn) prevBtn.addEventListener('click', function () { step(-1); });
  var nextBtn = document.querySelector('[data-arc="next"]');
  if (nextBtn) nextBtn.addEventListener('click', function () { step(1); });
  if (seek) seek.addEventListener('input', function () {
    if (audio.duration) audio.currentTime = audio.duration * seek.value / 100;
  });

  var categories = [
    ['all', 'Tất cả / All'],
    ['vietnamese', 'Việt Nam / Vietnamese'],
    ['classical', 'Cổ điển / Classical'],
    ['jazz', 'Jazz'],
    ['pop', 'Pop'],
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

  function renderArtists(visibleIds) {
    if (!artistBox) return;
    artistBox.innerHTML = '';
    (data.artists || []).forEach(function (artist) {
      if (/^various artists/i.test(artist.name || '')) return;
      if (!artist.releases.some(function (id) { return visibleIds[id]; })) return;
      var box = el('div', 'arc-artist');
      var h = el('h3');
      h.appendChild(el('span', null, artist.headingVi));
      h.appendChild(el('span', null, artist.headingEn));
      h.children[0].setAttribute('data-lang', 'vi');
      h.children[1].setAttribute('data-lang', 'en');
      box.appendChild(h);
      ['vi', 'en'].forEach(function (lang) {
        (artist[lang] || []).forEach(function (text) {
          var p = el('p');
          p.setAttribute('data-lang', lang);
          p.textContent = text;
          box.appendChild(p);
        });
      });
      var link = el('a', 'section-link');
      link.href = artist.search;
      link.target = '_blank';
      link.rel = 'noopener noreferrer';
      link.appendChild(el('span', null, 'Tìm trên archive.org →'));
      link.appendChild(el('span', null, 'Search archive.org →'));
      link.children[0].setAttribute('data-lang', 'vi');
      link.children[1].setAttribute('data-lang', 'en');
      box.appendChild(link);
      artistBox.appendChild(box);
    });
  }

  function card(rel, i) {
    var a = el('article', 'card arc-card');
    a.setAttribute('data-searchable', fold(rel.title + ' ' + rel.creator + ' ' + rel.category));
    var link = el('a', 'arc-thumb');
    link.href = rel.item;
    link.target = '_blank';
    link.rel = 'noopener noreferrer';
    var img = el('img');
    img.src = rel.cover;
    img.alt = '';
    img.loading = 'lazy';
    img.width = 320;
    img.height = 320;
    link.appendChild(img);
    a.appendChild(link);
    var info = el('div', 'arc-info');
    var h = el('h3');
    var titleLink = el('a', null, rel.title);
    titleLink.href = rel.item;
    titleLink.target = '_blank';
    titleLink.rel = 'noopener noreferrer';
    h.appendChild(titleLink);
    info.appendChild(h);
    info.appendChild(el('p', 'card-index', rel.creator));
    var meta = el('p', 'arc-meta');
    meta.textContent = rel.tracks.length + ' track' + (rel.tracks.length === 1 ? '' : 's') +
      (rel.year ? ' · ' + rel.year : '') + ' · ' + rel.category;
    info.appendChild(meta);
    var btns = el('div', 'arc-actions');
    var play = el('button', 'btn btn-ghost arc-play');
    play.type = 'button';
    play.textContent = '▶ ' + (document.documentElement.getAttribute('lang') === 'en' ? 'Play' : 'Nghe');
    play.addEventListener('click', function () { load(i, 0, true); });
    btns.appendChild(play);
    var open = el('a', 'arc-open');
    open.href = rel.item;
    open.target = '_blank';
    open.rel = 'noopener noreferrer';
    open.textContent = 'archive.org →';
    btns.appendChild(open);
    info.appendChild(btns);
    a.appendChild(info);
    return a;
  }

  function render() {
    grid.innerHTML = '';
    cardEls = [];
    var hits = 0;
    var visibleIds = {};
    releases.forEach(function (rel, i) {
      if (state.category !== 'all' && rel.category !== state.category) return;
      if (state.query && fold(rel.title + ' ' + rel.creator + ' ' + rel.note).indexOf(state.query) === -1) return;
      var c = card(rel, i);
      grid.appendChild(c);
      cardEls.push(c);
      visibleIds[rel.id] = true;
      hits++;
    });
    renderArtists(visibleIds);
    if (countEl) countEl.textContent = hits + ' / ' + releases.length;
    if (state.release >= 0 && releases[state.release]) {
      var idx = cardEls.indexOf(releases[state.release]);
      if (idx >= 0) cardEls[idx].classList.add('is-current');
    }
  }

  render();
  load(0, 0, false);
})();
