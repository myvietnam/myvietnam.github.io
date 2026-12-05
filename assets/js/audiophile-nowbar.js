/* Audiophile shelf — persistent now-playing bar + section scroll-spy.
   The bar mirrors the two existing players (#ap-player audio and
   #arc-audio). It never drives playback directly: play/pause, prev/next
   and seeking all go through the players' own controls or audio element,
   so both players keep working exactly as before. Starting playback in
   one player pauses the other, so two tracks never overlap. */
(function () {
  'use strict';

  var bar = document.getElementById('nowbar');
  if (!bar) return;

  var apRoot = document.getElementById('ap-player');
  var apAudio = apRoot ? apRoot.querySelector('audio') : null;
  var arcAudio = document.getElementById('arc-audio');

  var titleEl = document.getElementById('nowbar-title');
  var artistEl = document.getElementById('nowbar-artist');
  var imgEl = document.getElementById('nowbar-img');
  var coverEl = document.getElementById('nowbar-cover');
  var coverGlyph = coverEl ? coverEl.querySelector('span') : null;
  var playBtn = document.getElementById('nowbar-play');
  var prevBtn = document.getElementById('nowbar-prev');
  var nextBtn = document.getElementById('nowbar-next');
  var seekEl = document.getElementById('nowbar-seek');
  var timeEl = document.getElementById('nowbar-time');
  var closeBtn = document.getElementById('nowbar-close');
  var topBtn = document.getElementById('nowbar-top');

  var active = null; // 'ap' | 'arc'
  var dismissed = false;

  function isEnglish() {
    return document.documentElement.getAttribute('lang') === 'en';
  }

  function player(kind) {
    if (kind === 'ap' && apRoot && apAudio) {
      return {
        audio: apAudio,
        title: apRoot.querySelector('[data-ap="title"]'),
        artist: apRoot.querySelector('[data-ap="artist"]'),
        cover: null,
        prev: apRoot.querySelector('[data-ap="prev"]'),
        next: apRoot.querySelector('[data-ap="next"]')
      };
    }
    if (kind === 'arc' && arcAudio) {
      return {
        audio: arcAudio,
        title: document.getElementById('arc-title'),
        artist: document.getElementById('arc-artist'),
        cover: document.getElementById('arc-cover'),
        prev: document.querySelector('[data-arc="prev"]'),
        next: document.querySelector('[data-arc="next"]')
      };
    }
    return null;
  }

  function fmt(s) {
    if (!isFinite(s) || s == null) return '0:00';
    var m = Math.floor(s / 60), r = Math.floor(s % 60);
    return m + ':' + (r < 10 ? '0' : '') + r;
  }

  function show() {
    if (dismissed) return;
    bar.hidden = false;
    document.body.classList.add('has-nowbar');
  }

  function updateProgress() {
    var p = player(active);
    if (!p) return;
    var a = p.audio;
    if (isFinite(a.duration) && a.duration > 0) {
      seekEl.value = Math.round(a.currentTime / a.duration * 100);
      timeEl.textContent = fmt(a.currentTime) + ' / ' + fmt(a.duration);
    } else {
      seekEl.value = 0;
      timeEl.textContent = fmt(a.currentTime) + ' / 0:00';
    }
  }

  function sync() {
    var p = player(active);
    if (!p) return;
    var playing = !p.audio.paused;
    if (titleEl && p.title) titleEl.textContent = p.title.textContent || '—';
    if (artistEl && p.artist) artistEl.textContent = p.artist.textContent || '';
    var coverSrc = p.cover ? p.cover.getAttribute('src') : '';
    if (coverSrc) {
      imgEl.src = coverSrc;
      imgEl.hidden = false;
      if (coverGlyph) coverGlyph.hidden = true;
    } else {
      imgEl.removeAttribute('src');
      imgEl.hidden = true;
      if (coverGlyph) coverGlyph.hidden = false;
    }
    playBtn.textContent = playing ? '❚❚' : '▶';
    playBtn.setAttribute('aria-pressed', playing ? 'true' : 'false');
    playBtn.setAttribute('aria-label', playing
      ? (isEnglish() ? 'Pause' : 'Tạm dừng')
      : (isEnglish() ? 'Play' : 'Phát'));
    updateProgress();
  }

  function activate(kind) {
    active = kind;
    dismissed = false;
    show();
    sync();
  }

  function otherAudio(kind) {
    return kind === 'ap' ? arcAudio : apAudio;
  }

  [['ap', apAudio], ['arc', arcAudio]].forEach(function (pair) {
    var kind = pair[0], audio = pair[1];
    if (!audio) return;
    audio.addEventListener('play', function () {
      active = kind;
      var other = otherAudio(kind);
      if (other && !other.paused) other.pause();
      activate(kind);
    });
    audio.addEventListener('pause', function () { if (active === kind) sync(); });
    audio.addEventListener('ended', function () { if (active === kind) sync(); });
    audio.addEventListener('loadedmetadata', function () { if (active === kind) sync(); });
    audio.addEventListener('timeupdate', function () { if (active === kind) updateProgress(); });
  });

  // Track changes rewrite the players' own title nodes; follow them so
  // the bar updates on prev/next and on auto-advance.
  var apTitle = apRoot ? apRoot.querySelector('[data-ap="title"]') : null;
  var arcTitle = document.getElementById('arc-title');
  if ('MutationObserver' in window) {
    var mo = new MutationObserver(function () { if (active) sync(); });
    if (apTitle) mo.observe(apTitle, { childList: true, characterData: true, subtree: true });
    if (arcTitle) mo.observe(arcTitle, { childList: true, characterData: true, subtree: true });
  }

  playBtn.addEventListener('click', function () {
    var p = player(active);
    if (!p) return;
    if (p.audio.paused) {
      var pr = p.audio.play();
      if (pr && pr.catch) pr.catch(function () { /* user can press play */ });
    } else {
      p.audio.pause();
    }
  });
  prevBtn.addEventListener('click', function () {
    var p = player(active);
    if (p && p.prev) p.prev.click();
  });
  nextBtn.addEventListener('click', function () {
    var p = player(active);
    if (p && p.next) p.next.click();
  });
  seekEl.addEventListener('input', function () {
    var p = player(active);
    if (p && isFinite(p.audio.duration) && p.audio.duration > 0) {
      p.audio.currentTime = p.audio.duration * Number(seekEl.value) / 100;
    }
  });
  closeBtn.addEventListener('click', function () {
    dismissed = true;
    bar.hidden = true;
    document.body.classList.remove('has-nowbar');
  });
  topBtn.addEventListener('click', function () {
    window.scrollTo({ top: 0, behavior: 'smooth' });
  });

  // The nav's "Top" link points at #top, which is the sticky header
  // itself — already in view, so a plain anchor jump does nothing.
  // Scroll explicitly instead, like the bar's own top button.
  var navTop = document.querySelector('.page-nav-top');
  if (navTop) {
    navTop.addEventListener('click', function (ev) {
      ev.preventDefault();
      window.scrollTo({ top: 0, behavior: 'smooth' });
    });
  }

  // Fade cue only when the section nav actually overflows. The short
  // labels fit on most phones, so a permanent fade would dim the Top
  // link for nothing. Re-check on resize and after a language switch
  // (labels change width then).
  var navInner = document.querySelector('.page-nav-inner');
  function syncNavFade() {
    if (!navInner) return;
    navInner.classList.toggle('is-scrollable', navInner.scrollWidth > navInner.clientWidth + 1);
  }
  window.addEventListener('resize', syncNavFade);
  Array.prototype.forEach.call(document.querySelectorAll('.lang-toggle button'), function (b) {
    b.addEventListener('click', function () { setTimeout(syncNavFade, 0); });
  });
  syncNavFade();

  // Scroll-spy: highlight the section link for the section in view.
  var links = Array.prototype.slice.call(document.querySelectorAll('.page-nav [data-nav]'));
  var sections = links
    .map(function (a) { return document.getElementById(a.getAttribute('data-nav')); })
    .filter(function (s) { return !!s; });
  function mark(id) {
    links.forEach(function (a) {
      if (a.getAttribute('data-nav') === id) a.setAttribute('aria-current', 'true');
      else a.removeAttribute('aria-current');
    });
  }
  if ('IntersectionObserver' in window && sections.length) {
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (entry.isIntersecting) mark(entry.target.id);
      });
    }, { rootMargin: '-25% 0px -65% 0px' });
    sections.forEach(function (s) { io.observe(s); });
  }
})();
