/* Stereo spectrum analyzer display — classic hi-fi 31-band segmented LED
   style (green -> yellow -> red, peak-hold caps, separate L/R rows),
   like rack / desktop spectrum-analyzer products.
   Shared by MV audio player (player/) and karaoke page (karaoke/).

   Usage:
     var spec = MVSpectrum.mount(el, {
       getSource: function () { return {left: analyserL, right: analyserR} || null; },
       label: 'Spectrum'
     });
   The host page owns the AudioContext graph (so CORS-unsafe sources are
   never routed through Web Audio and never silenced); this module only
   reads AnalyserNodes. No source / no signal -> flat idle display.
   Toggle + mode persist in localStorage. Rendering pauses when the
   display is off-screen, the tab is hidden, or it is toggled off. */
(function () {
  'use strict';
  var STORE_KEY = 'mvSpectrum.v1';
  var BANDS = 31, LEVELS = 16;
  var FREQ_LABELS = { 0: '25', 4: '63', 8: '160', 12: '400', 15: '1k', 19: '2.5k', 23: '6.3k', 27: '16k' };
  var prefs = { on: true, mode: 'stereo', theme: 'ge4030' }; /* default: Kenwood GE-4030 color (Henry Dec 22) */ /* stereo | mirror */
  /* Skins, Winamp/Foobar-inspired: classic hi-fi LED, Winamp, Foobar2000,
     amber VFD (rack units), phosphor cyan. */
  var THEMES = {
    classic:  { name: 'Classic',  bg: '#050807', low: '#22e06c', mid: '#ffd60a', high: '#ff3b30', peak: '#b8ffd2', dim: '#123524', label: '#6fae86' },
    winamp:   { name: 'Winamp',   bg: '#0a0a18', low: '#00e676', mid: '#ffee58', high: '#ff1744', peak: '#ffffff', dim: '#1a1a3a', label: '#8e9bff' },
    foobar:   { name: 'Foobar',   bg: '#101418', low: '#3d9bdc', mid: '#7cc4f5', high: '#d6efff', peak: '#ffffff', dim: '#1c2a36', label: '#7fa6c4' },
    amber:    { name: 'Amber VFD',bg: '#140c02', low: '#ff9f1a', mid: '#ffc53d', high: '#ff5a1f', peak: '#ffe9b8', dim: '#38240a', label: '#d8a860' },
    phosphor: { name: 'Phosphor', bg: '#02100f', low: '#00e5cc', mid: '#5ff2e0', high: '#d8fff8', peak: '#ffffff', dim: '#0a2e2a', label: '#5fb8ac' },
    /* 1990s Kenwood GE-7030: black brushed-metal chassis, glowing
       blue-green VFD, 27-band analyzer, Peak Hold ~0.5s suspending
       the highest spike above each bouncing column. */
    kenwood:  { name: 'Kenwood GE-7030', bg: '#020a0c', low: '#00d8c8', mid: '#2ff2d8', high: '#b8fff4', peak: '#eafffb', dim: '#07332f', label: '#4fd8c8', bands: 27, peakHoldFrames: 15, vfd: true },
    /* Kenwood GE-4030 (video 8TMxzAAiz54): dual 7-band L/R displays,
       icy white / pale blue-white segmented columns on pure black,
       floating white Peak Hold cap above each column (~0.5s),
       tiny red indicator at the top of the scale. */
    ge4030:   { name: 'Kenwood GE-4030', bg: '#010203', low: '#e8f2ff', mid: '#ffffff', high: '#ff2a1e', peak: '#ffffff', dim: '#161d26', label: '#cfe3f5', bands: 7, levels: 20, peakHoldFrames: 15, vfd: true, ge4030: true, dbText: 'GE-4030 · dual 7-band · PEAK HOLD', freqLabels: ['60','150','400','1k','2.4k','6k','15k'] }
  };
  var THEME_ORDER = ['ge4030', 'kenwood', 'classic', 'winamp', 'foobar', 'amber', 'phosphor'];
  try {
    var saved = JSON.parse(localStorage.getItem(STORE_KEY) || 'null');
    if (saved && typeof saved.on === 'boolean') prefs.on = saved.on;
    if (saved && (saved.mode === 'stereo' || saved.mode === 'mirror')) prefs.mode = saved.mode;
    if (saved && THEMES[saved.theme]) prefs.theme = saved.theme;
  } catch (e) {}
  function savePrefs() { try { localStorage.setItem(STORE_KEY, JSON.stringify(prefs)); } catch (e) {} }

  var styleInjected = false;
  function injectStyle() {
    if (styleInjected) return; styleInjected = true;
    var css =
      '.mv-spec{background:#050807;border:1px solid #1d2b22;border-radius:12px;padding:8px 10px 4px;margin:10px 0;' +
      'box-shadow:inset 0 0 24px rgba(0,255,140,.06),0 2px 10px rgba(0,0,0,.35);color:#9fd8b4;' +
      'font-family:ui-monospace,SFMono-Regular,Menlo,Consolas,monospace}' +
      '.mv-spec-head{display:flex;align-items:center;gap:8px;font-size:11px;letter-spacing:.14em;text-transform:uppercase;margin-bottom:2px}' +
      '.mv-spec-head .mv-spec-title{color:#c9f5d8;font-weight:700}' +
      '.mv-spec-head .mv-spec-db{opacity:.55;letter-spacing:.05em;text-transform:none}' +
      '.mv-spec-head .mv-spec-spacer{flex:1}' +
      '.mv-spec-btn{background:#0b1510;color:#9fd8b4;border:1px solid #24402f;border-radius:999px;' +
      'padding:3px 10px;font:inherit;font-size:11px;cursor:pointer;min-height:26px}' +
      '.mv-spec-btn[aria-pressed="true"]{background:#12351f;color:#d8ffe4;border-color:#2f7a4a}' +
      '.mv-spec canvas{display:block;width:100%;height:200px}' +
      '.mv-spec.mv-spec-off canvas{display:none}' +
      '.mv-spec-check{display:inline-flex;align-items:center;gap:4px;cursor:pointer;font-size:11px;min-height:26px}' +
      '.mv-spec-check input{width:16px;height:16px;accent-color:#2f7a4a;cursor:pointer;margin:0}' +
      '.mv-spec.mv-spec-kenwood{background:linear-gradient(180deg,#2a2d2f,#111314 18%,#050707 55%,#171a1b);border:1px solid #3a3f42;border-radius:6px;box-shadow:inset 0 1px 0 rgba(255,255,255,.18),inset 0 0 28px rgba(0,216,200,.14),0 3px 12px rgba(0,0,0,.6);color:#4fd8c8}' +
      '.mv-spec.mv-spec-kenwood .mv-spec-title{color:#b8fff4;letter-spacing:.22em;text-shadow:0 0 8px rgba(0,216,200,.9)}' +
      '.mv-spec.mv-spec-kenwood .mv-spec-btn{background:linear-gradient(180deg,#34383b,#141617);color:#9ff5e8;border:1px solid #4a5054;border-radius:3px;box-shadow:0 2px 0 #000,inset 0 1px 0 rgba(255,255,255,.25);letter-spacing:.08em;text-transform:uppercase}' +
      '.mv-spec.mv-spec-kenwood .mv-spec-btn:active{transform:translateY(1px);box-shadow:0 1px 0 #000}' +
      '.mv-spec.mv-spec-kenwood .mv-spec-btn[aria-pressed="true"]{background:#07332f;color:#eafffb;border-color:#00d8c8;text-shadow:0 0 6px rgba(0,216,200,.9)}' +
      '.mv-spec.mv-spec-ge4030{background:linear-gradient(180deg,#26282a,#0c0d0e 20%,#000 55%,#141617);border:1px solid #33373b;border-radius:6px;box-shadow:inset 0 1px 0 rgba(255,255,255,.16),inset 0 0 30px rgba(210,230,255,.10),0 3px 12px rgba(0,0,0,.65);color:#cfe3f5}' +
      '.mv-spec.mv-spec-ge4030 .mv-spec-title{color:#fff;letter-spacing:.22em;text-shadow:0 0 8px rgba(220,238,255,.95)}' +
      '.mv-spec.mv-spec-ge4030 .mv-spec-btn{background:linear-gradient(180deg,#2e3134,#101112);color:#e8f2ff;border:1px solid #454b51;border-radius:3px;box-shadow:0 2px 0 #000,inset 0 1px 0 rgba(255,255,255,.22);letter-spacing:.08em;text-transform:uppercase}' +
      '.mv-spec.mv-spec-ge4030 .mv-spec-btn:active{transform:translateY(1px);box-shadow:0 1px 0 #000}' +
      '.mv-spec.mv-spec-ge4030 .mv-spec-btn[aria-pressed="true"]{background:#1a2634;color:#fff;border-color:#e8f2ff;text-shadow:0 0 6px rgba(220,238,255,.95)}' +
      '@media (max-width:560px){.mv-spec canvas{height:160px}}';
    var s = document.createElement('style'); s.textContent = css;
    document.head.appendChild(s);
  }

  /* Log-spaced band edges 25 Hz .. 16 kHz, mapped to FFT bins per sample rate. */
  function bandBins(sampleRate, fftSize) {
    var bins = [], binHz = sampleRate / fftSize;
    for (var i = 0; i < BANDS; i++) {
      var f0 = 25 * Math.pow(16000 / 25, i / BANDS);
      var f1 = 25 * Math.pow(16000 / 25, (i + 1) / BANDS);
      var b0 = Math.max(1, Math.floor(f0 / binHz));
      var b1 = Math.max(b0 + 1, Math.round(f1 / binHz));
      bins.push([b0, Math.min(b1, fftSize / 2 - 1)]);
    }
    return bins;
  }

  function mount(el, opts) {
    opts = opts || {};
    injectStyle();
    el.classList.add('mv-spec');
    el.innerHTML =
      '<div class="mv-spec-head"><span class="mv-spec-title">' + (opts.label || 'Spectrum · Phổ âm') + '</span>' +
      '<span class="mv-spec-db" data-spec-db>31-band · L/R · dB</span><span class="mv-spec-spacer"></span>' +
      '<button type="button" class="mv-spec-btn" data-spec-theme aria-label="Spectrum skin"></button>' +
      '<button type="button" class="mv-spec-btn" data-spec-mode aria-label="Spectrum mode"></button>' +
      '<label class="mv-spec-check"><input type="checkbox" data-spec-toggle aria-label="Show spectrum display">✓ Spectrum</label></div>' +
      '<canvas role="img" aria-label="Stereo spectrum analyzer"></canvas>';
    var canvas = el.querySelector('canvas');
    var ctx2d = canvas.getContext('2d');
    var btnToggle = el.querySelector('[data-spec-toggle]');
    var btnMode = el.querySelector('[data-spec-mode]');
    var btnTheme = el.querySelector('[data-spec-theme]');

    var raf = 0, visible = true, destroyed = false, lastDraw = 0;
    var peaks = [new Float32Array(BANDS), new Float32Array(BANDS)];
    var peakHold = [new Float32Array(BANDS), new Float32Array(BANDS)];
    var smooth = [new Float32Array(BANDS), new Float32Array(BANDS)];
    var freqData = [null, null], binsCache = null, binsKey = '';

    function syncButtons() {
      btnToggle.checked = prefs.on; /* checkbox toggle, remembered */
      btnTheme.textContent = THEMES[prefs.theme].name;
      btnMode.textContent = prefs.mode === 'stereo' ? 'Stereo L/R' : 'Mirror';
      btnMode.setAttribute('aria-pressed', prefs.mode === 'mirror' ? 'true' : 'false');
      el.classList.toggle('mv-spec-off', !prefs.on);
      var th = THEMES[prefs.theme];
      el.classList.toggle('mv-spec-kenwood', !!th.vfd && !th.ge4030);
      el.classList.toggle('mv-spec-ge4030', !!th.ge4030);
      var db = el.querySelector('[data-spec-db]');
      if (db) db.textContent = th.dbText || (th.vfd ? 'GE-7030 · 27-band VFD · PEAK HOLD' : '31-band · L/R · dB');
    }
    btnToggle.addEventListener('change', function () {
      prefs.on = btnToggle.checked; savePrefs(); syncButtons(); kick(); try{window.dispatchEvent(new Event('mv-spec-prefs'));}catch(e){}
    });
    btnMode.addEventListener('click', function () {
      prefs.mode = prefs.mode === 'stereo' ? 'mirror' : 'stereo';
      savePrefs(); syncButtons(); kick();
    });
    btnTheme.addEventListener('click', function () {
      var i = THEME_ORDER.indexOf(prefs.theme);
      prefs.theme = THEME_ORDER[(i + 1) % THEME_ORDER.length];
      savePrefs(); syncButtons(); kick();
    });
    canvas.addEventListener('click', function () { btnMode.click(); });

    var io = null;
    if ('IntersectionObserver' in window) {
      io = new IntersectionObserver(function (en) { visible = en[0].isIntersecting; kick(); }, { threshold: 0.05 });
      io.observe(el);
    }
    function onVis() { kick(); }
    document.addEventListener('visibilitychange', onVis);
    window.addEventListener('mv-spec-prefs', function(){syncButtons();kick();});

    function resize() {
      var dpr = Math.min(window.devicePixelRatio || 1, 1.5);
      var w = canvas.clientWidth, h = canvas.clientHeight;
      if (!w || !h) return false;
      var W = Math.round(w * dpr), H = Math.round(h * dpr);
      if (canvas.width !== W || canvas.height !== H) { canvas.width = W; canvas.height = H; }
      return true;
    }

    function readBands(analyser, ch) {
      var out = smooth[ch];
      if (!analyser) { for (var i = 0; i < BANDS; i++) out[i] *= 0.9; return out; }
      var key = analyser.context.sampleRate + '/' + analyser.fftSize;
      if (key !== binsKey) { binsKey = key; binsCache = bandBins(analyser.context.sampleRate, analyser.fftSize); }
      if (!freqData[ch] || freqData[ch].length !== analyser.frequencyBinCount) {
        freqData[ch] = new Float32Array(analyser.frequencyBinCount);
      }
      analyser.getFloatFrequencyData(freqData[ch]); /* dB, -inf..0 */
      for (var b = 0; b < BANDS; b++) {
        var lo = binsCache[b][0], hi = binsCache[b][1], max = -Infinity;
        for (var k = lo; k <= hi; k++) if (freqData[ch][k] > max) max = freqData[ch][k];
        /* Map -72..-6 dBFS to 0..1 with a little treble lift so the
           right side keeps moving in bass-heavy mixes (product AGC feel). */
        var lift = 1 + (b / BANDS) * 0.35;
        var v = ((max + 72) / 66) * lift;
        v = v < 0 ? 0 : (v > 1 ? 1 : v);
        out[b] = v > out[b] ? v : out[b] * 0.82 + v * 0.18; /* fast attack, smooth fall */
      }
      return out;
    }

    function drawRow(vals, ch, x0, yBase, w, rowH, mirrored) {
      var th0 = THEMES[prefs.theme];
      var bands = th0.bands || BANDS;
      var gap = Math.max(1, w * 0.004);
      var bw = (w - gap * (bands - 1)) / bands;
      var levels = th0.levels || LEVELS;
      var segGap = Math.max(1, rowH * 0.045);
      var segH = (rowH - segGap * (levels - 1)) / levels;
      for (var b = 0; b < bands; b++) {
        var srcB = Math.floor(b * BANDS / bands);
        var v = vals[srcB];
        if (v >= peaks[ch][b]) { peaks[ch][b] = v; peakHold[ch][b] = th0.peakHoldFrames || 15 /* ~0.5s at 30fps, all skins */; }
        else if (peakHold[ch][b] > 0) peakHold[ch][b]--;
        else peaks[ch][b] = Math.max(v, peaks[ch][b] - 0.012);
        var lit = Math.round(v * levels);
        var peakSeg = Math.min(levels - 1, Math.round(peaks[ch][b] * levels));
        var x = x0 + b * (bw + gap);
        for (var sIdx = 0; sIdx < levels; sIdx++) {
          var frac = sIdx / (levels - 1);
          var y = mirrored
            ? yBase + sIdx * (segH + segGap)
            : yBase - (sIdx + 1) * segH - sIdx * segGap;
          var th = THEMES[prefs.theme];
          if (sIdx < lit) {
            ctx2d.fillStyle = frac > 0.86 ? th.high : (frac > 0.66 ? th.mid : th.low);
            ctx2d.globalAlpha = 0.55 + frac * 0.45;
          } else if (sIdx === peakSeg && peaks[ch][b] > 0.03) {
            ctx2d.fillStyle = (frac > 0.86 && !th.ge4030) ? th.high : th.peak;
            ctx2d.globalAlpha = 0.95;
          } else {
            ctx2d.fillStyle = th.dim;
            ctx2d.globalAlpha = 0.5;
          }
          if (th.vfd && (sIdx < lit || sIdx === peakSeg)) { ctx2d.shadowColor = th.low; ctx2d.shadowBlur = 6; } else ctx2d.shadowBlur = 0;
          ctx2d.fillRect(x, y, bw, segH); ctx2d.shadowBlur = 0;
        }
      }
      ctx2d.globalAlpha = 1;
    }

    function draw(now) {
      raf = 0;
      if (destroyed || !prefs.on || !visible || document.hidden) return;
      raf = requestAnimationFrame(draw);
      if (now - lastDraw < 33) return; /* ~30 fps: smooth, cheap */
      lastDraw = now;
      if (!resize()) return;
      var src = null;
      try { src = opts.getSource ? opts.getSource() : null; } catch (e) { src = null; }
      var L = readBands(src && src.left, 0);
      var R = readBands(src && src.right, 1);
      var W = canvas.width, H = canvas.height;
      var dpr = Math.min(window.devicePixelRatio || 1, 1.5);
      var labelH = 13 * dpr, sideW = 16 * dpr;
      ctx2d.clearRect(0, 0, W, H);
      ctx2d.fillStyle = THEMES[prefs.theme].bg; ctx2d.fillRect(0, 0, W, H);
      var plotW = W - sideW - 4 * dpr;
      var plotH = H - labelH;
      ctx2d.font = (9 * dpr) + 'px ui-monospace,monospace';
      ctx2d.fillStyle = THEMES[prefs.theme].label;
      if (prefs.mode === 'mirror') {
        var mid = plotH / 2;
        drawRow(L, 0, sideW, mid - 2 * dpr, plotW, mid - 6 * dpr, false);
        drawRow(R, 1, sideW, mid + 2 * dpr, plotW, mid - 6 * dpr, true);
        ctx2d.fillText('L', 3 * dpr, mid - 4 * dpr);
        ctx2d.fillText('R', 3 * dpr, mid + 11 * dpr);
      } else {
        var rowH = (plotH - 8 * dpr) / 2;
        drawRow(L, 0, sideW, rowH, plotW, rowH, false);
        drawRow(R, 1, sideW, plotH, plotW, rowH, false);
        ctx2d.fillText('L', 3 * dpr, rowH - 2 * dpr);
        ctx2d.fillText('R', 3 * dpr, plotH - 2 * dpr);
      }
      /* Frequency labels */
      ctx2d.fillStyle = THEMES[prefs.theme].label; ctx2d.globalAlpha = 0.75;
      var bands = THEMES[prefs.theme].bands || BANDS;
      var gap = Math.max(1, plotW * 0.004), bw = (plotW - gap * (bands - 1)) / bands;
      var fl = THEMES[prefs.theme].freqLabels;
      for (var b = 0; b < bands; b++) {
        var lab = fl ? fl[b] : FREQ_LABELS[Math.floor(b * BANDS / bands)];
        if (!lab) continue;
        var x = sideW + b * (bw + gap);
        ctx2d.fillText(lab, x, H - 2 * dpr);
      }
      if (!src) {
        ctx2d.fillStyle = 'rgba(159,216,180,.65)';
        ctx2d.font = (10 * dpr) + 'px ui-monospace,monospace';
        var msg = opts.idleText || '— no signal · chưa có tín hiệu —';
        ctx2d.fillText(msg, sideW + 6 * dpr, 12 * dpr);
      }
    }
    function kick() { if (!raf && !destroyed) raf = requestAnimationFrame(draw); }
    syncButtons(); kick();

    return {
      kick: kick,
      isOn: function () { return prefs.on; },
      destroy: function () {
        destroyed = true;
        if (raf) cancelAnimationFrame(raf);
        if (io) io.disconnect();
        document.removeEventListener('visibilitychange', onVis);
      }
    };
  }

  window.MVSpectrum = { mount: mount, prefs: function () { return prefs; } };
})();
