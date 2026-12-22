/* Inline-player spectrum: auto-show above the control bar on play.
   Henry Dec 22: playing a song in an inline player automatically
   displays the stereo spectrum (GE-4030 default, peak hold, taller
   bands) in the space above the control bar; checkbox toggle off,
   remembered (prefs in stereo-spectrum.js localStorage).
   Covers #arc-audio + #ext-audio (audiophile) and #mp-audio
   (music / audiobooks). Only CORS-safe sources (archive.org /
   same-origin) are routed through Web Audio; others show the idle
   display and playback is never silenced. */
(function () {
  'use strict';
  if (!window.MVSpectrum) return;
  var TARGETS = ['arc-audio', 'ext-audio', 'mp-audio'];
  var ctx = null, anL = null, anR = null, splitter = null, routed = {};

  function corsSafe(el) {
    try {
      var u = new URL(el.currentSrc || el.src, location.href);
      return u.origin === location.origin || u.hostname === 'archive.org' || /\.archive\.org$/.test(u.hostname);
    } catch (e) { return false; }
  }
  function route(el) {
    if (routed[el.id] || !corsSafe(el)) return;
    var AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    try {
      if (!ctx) {
        ctx = new AC();
        splitter = ctx.createChannelSplitter(2);
        anL = ctx.createAnalyser(); anL.fftSize = 2048; anL.smoothingTimeConstant = 0.72;
        anR = ctx.createAnalyser(); anR.fftSize = 2048; anR.smoothingTimeConstant = 0.72;
        splitter.connect(anL, 0); splitter.connect(anR, 1);
      }
      var src = ctx.createMediaElementSource(el);
      src.connect(ctx.destination);
      src.connect(splitter);
      routed[el.id] = true;
    } catch (e) { /* leave unrouted: playback untouched */ }
    if (ctx && ctx.state === 'suspended') { var p = ctx.resume(); if (p && p.catch) p.catch(function () {}); }
  }

  TARGETS.forEach(function (id) {
    var audio = document.getElementById(id);
    if (!audio) return;
    audio.crossOrigin = 'anonymous';
    /* Space above the control bar: the .ap-controls row right after
       the audio element, else the native-controls audio itself. */
    var controls = audio.parentElement ? audio.parentElement.querySelector('.ap-controls') : null;
    var anchor = controls || audio;
    var mount = document.createElement('div');
    mount.id = id + '-spectrum';
    mount.hidden = true; /* auto-shows on first play */
    anchor.parentNode.insertBefore(mount, anchor);
    var spec = null;
    audio.addEventListener('play', function () {
      route(audio);
      if (!spec) {
        spec = window.MVSpectrum.mount(mount, {
          label: 'Spectrum · Phổ âm',
          idleText: '— no signal · chưa có tín hiệu —',
          getSource: function () {
            if (!anL || !anR || audio.paused) return (anL && anR) ? { left: anL, right: anR } : null;
            return { left: anL, right: anR };
          }
        });
      }
      mount.hidden = false; /* header stays visible even if toggled off, so the checkbox can re-enable */
      if (spec && spec.kick) spec.kick();
    });
  });
})();
