/* Audiophile shelf — one audio element, a clickable 19-track playlist. */
(function () {
  'use strict';
  var root = document.getElementById('ap-player');
  if (!root) return;
  var audio = root.querySelector('audio');
  var title = root.querySelector('[data-ap="title"]');
  var artist = root.querySelector('[data-ap="artist"]');
  var play = root.querySelector('[data-ap="play"]');
  var status = root.querySelector('[data-ap="status"]');
  var prev = root.querySelector('[data-ap="prev"]');
  var next = root.querySelector('[data-ap="next"]');
  var seek = root.querySelector('[data-ap="seek"]');
  var time = root.querySelector('[data-ap="time"]');
  var buttons = Array.prototype.slice.call(root.querySelectorAll('[data-ap-track]'));
  var index = 0;
  var started = false;

  function fmt(s) {
    if (!isFinite(s)) return '0:00';
    var m = Math.floor(s / 60), r = Math.floor(s % 60);
    return m + ':' + (r < 10 ? '0' : '') + r;
  }

  function setPlayUi(playing) {
    play.textContent = playing ? '❚❚' : '▶';
    play.setAttribute('aria-label', playing ? 'Pause / Tạm dừng' : 'Play / Phát');
    play.setAttribute('aria-pressed', playing ? 'true' : 'false');
    play.classList.toggle('is-playing', playing);
    if (status) {
      status.textContent = playing ? 'Đang phát / Playing'
        : (started ? 'Tạm dừng / Paused' : 'Sẵn sàng / Ready');
    }
  }

  function load(i, autoplay) {
    if (i < 0) i = buttons.length - 1;
    if (i >= buttons.length) i = 0;
    index = i;
    var b = buttons[i];
    audio.src = b.getAttribute('data-src');
    title.textContent = b.getAttribute('data-title');
    artist.textContent = b.getAttribute('data-artist');
    buttons.forEach(function (x, n) {
      x.classList.toggle('is-current', n === i);
      x.setAttribute('aria-current', n === i ? 'true' : 'false');
    });
    seek.value = 0;
    time.textContent = '0:00 / 0:00';
    setPlayUi(false);
    if (autoplay) {
      var p = audio.play();
      if (p && p.catch) p.catch(function () { /* user can press play */ });
    }
  }

  play.addEventListener('click', function () {
    if (audio.paused) { var p = audio.play(); if (p && p.catch) p.catch(function () {}); }
    else audio.pause();
  });
  audio.addEventListener('play', function () { started = true; setPlayUi(true); });
  audio.addEventListener('pause', function () { setPlayUi(false); });
  audio.addEventListener('ended', function () { setPlayUi(false); });
  audio.addEventListener('emptied', function () { setPlayUi(false); });
  audio.addEventListener('ended', function () { load(index + 1, true); });
  audio.addEventListener('timeupdate', function () {
    if (isFinite(audio.duration)) {
      seek.max = Math.floor(audio.duration);
      seek.value = Math.floor(audio.currentTime);
      time.textContent = fmt(audio.currentTime) + ' / ' + fmt(audio.duration);
    }
  });
  seek.addEventListener('input', function () {
    if (isFinite(audio.duration)) audio.currentTime = Number(seek.value);
  });
  prev.addEventListener('click', function () { load(index - 1, true); });
  next.addEventListener('click', function () { load(index + 1, true); });
  buttons.forEach(function (b, i) {
    b.addEventListener('click', function () { load(i, true); });
  });
  load(0, false);
})();
