/* External archive.org link catalogue — links only, nothing copied.
   Cards link to the original archive.org item; Play streams audio
   directly from archive.org (metadata fetched lazily on click). */
(function () {
  'use strict';
  var data = window.ARCHIVE_EXTERNAL;
  var grid = document.getElementById('ext-grid');
  if (!data || !grid || !data.entries.length) return;
  var entries = data.entries;
  var search = document.getElementById('ext-search');
  var chips = document.getElementById('ext-chips');
  var countEl = document.getElementById('ext-total');
  var audio = document.getElementById('ext-audio');
  var nowEl = document.getElementById('ext-now');
  var state = { category: 'all', query: '' };
  var current = null; // {entry, tracks, idx}

  var CATS = [
    ['all', 'Tất cả', 'All'],
    ['vietnamese', 'Việt Nam', 'Vietnamese'],
    ['jazz', 'Jazz', 'Jazz'],
    ['international-audiophile', 'Audiophile quốc tế', 'International audiophile'],
    ['classical', 'Cổ điển', 'Classical']
  ];
  function isEn() { return document.documentElement.getAttribute('lang') === 'en'; }
  function fold(s) {
    return (s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '')
      .replace(/đ/g, 'd').replace(/Đ/g, 'D').toLowerCase();
  }
  function el(tag, cls, text) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text != null) n.textContent = text;
    return n;
  }

  CATS.forEach(function (c) {
    var n = c[0] === 'all' ? entries.length
      : entries.filter(function (e) { return e.cat === c[0]; }).length;
    if (!n) return;
    var b = el('button', 'arc-chip' + (c[0] === 'all' ? ' is-active' : ''),
      (isEn() ? c[2] : c[1]) + ' (' + n + ')');
    b.type = 'button';
    b.addEventListener('click', function () {
      state.category = c[0];
      chips.querySelectorAll('.arc-chip').forEach(function (x) { x.classList.remove('is-active'); });
      b.classList.add('is-active');
      render();
    });
    chips.appendChild(b);
  });
  if (search) search.addEventListener('input', function () {
    state.query = fold(search.value.trim());
    render();
  });

  var AUDIO_RE = /\.(mp3|ogg|m4a|flac|wav)$/i;
  var PREF = { mp3: 0, ogg: 1, m4a: 2, flac: 3, wav: 4 };
  function playEntry(entry, btn) {
    if (current && current.entry === entry && !audio.paused) { audio.pause(); return; }
    if (current && current.entry === entry && audio.src) { audio.play(); return; }
    btn.disabled = true;
    btn.textContent = isEn() ? 'Loading…' : 'Đang tải…';
    fetch('https://archive.org/metadata/' + encodeURIComponent(entry.id))
      .then(function (r) { return r.json(); })
      .then(function (d) {
        var files = (d.files || []).filter(function (f) {
          return AUDIO_RE.test(f.name) && (+f.size || 0) > 100000;
        });
        // Prefer streamable derivatives; keep one format family, in name order.
        files.sort(function (a, b) {
          var pa = PREF[a.name.split('.').pop().toLowerCase()];
          var pb = PREF[b.name.split('.').pop().toLowerCase()];
          return pa - pb || a.name.localeCompare(b.name);
        });
        if (files.length) {
          var best = files[0].name.split('.').pop().toLowerCase();
          files = files.filter(function (f) {
            return f.name.split('.').pop().toLowerCase() === best;
          }).sort(function (a, b) { return a.name.localeCompare(b.name); });
        }
        if (!files.length) throw new Error('no audio');
        current = { entry: entry, tracks: files, idx: 0, btn: btn };
        startTrack();
      })
      .catch(function () {
        btn.disabled = false;
        btn.textContent = isEn() ? '▶ Play' : '▶ Phát';
        if (nowEl) nowEl.textContent = isEn()
          ? 'Could not stream — open the archive.org link instead.'
          : 'Không phát trực tiếp được — hãy mở liên kết archive.org.';
      });
  }
  function startTrack() {
    var f = current.tracks[current.idx];
    audio.src = 'https://archive.org/download/' + encodeURIComponent(current.entry.id) +
      '/' + f.name.split('/').map(encodeURIComponent).join('/');
    audio.play();
    if (nowEl) nowEl.textContent = '▶ ' + current.entry.title + ' — ' +
      f.name.replace(/\.[^.]+$/, '') + ' (' + (current.idx + 1) + '/' + current.tracks.length + ')';
    document.querySelectorAll('.ext-play').forEach(function (b) {
      b.disabled = false;
      b.textContent = (b === current.btn) ? '❚❚' : (isEn() ? '▶ Play' : '▶ Phát');
    });
  }
  audio.addEventListener('ended', function () {
    if (current && current.idx + 1 < current.tracks.length) {
      current.idx += 1; startTrack();
    }
  });
  audio.addEventListener('pause', function () {
    if (current && current.btn) current.btn.textContent = isEn() ? '▶ Play' : '▶ Phát';
  });

  function render() {
    var list = entries.filter(function (e) {
      if (state.category !== 'all' && e.cat !== state.category) return false;
      if (state.query && fold(e.title + ' ' + (e.originalTitle || '') + ' ' + (e.creator || '')).indexOf(state.query) < 0) return false;
      return true;
    });
    if (countEl) countEl.textContent = list.length + ' / ' + entries.length +
      (isEn() ? ' external discs' : ' đĩa liên kết ngoài');
    grid.textContent = '';
    var frag = document.createDocumentFragment();
    list.slice(0, 600).forEach(function (e) {
      var card = el('article', 'disc-card arc-card');
      var thumb = el('a', 'arc-thumb');
      thumb.href = 'https://archive.org/details/' + encodeURIComponent(e.id);
      thumb.target = '_blank'; thumb.rel = 'noopener noreferrer';
      var img = document.createElement('img');
      img.loading = 'lazy'; img.alt = e.originalTitle || e.title;
      img.src = 'https://archive.org/services/img/' + encodeURIComponent(e.id);
      img.addEventListener('error', function () {
        img.replaceWith(el('span', 'arc-thumb-ph', '♪'));
      });
      thumb.appendChild(img);
      card.appendChild(thumb);
      var info = el('div', 'arc-info');
      var h = el('h3');
      var a = el('a', null, e.title);
      a.href = thumb.href; a.target = '_blank'; a.rel = 'noopener noreferrer';
      if (e.originalTitle) a.title = e.originalTitle;
      h.appendChild(a);
      info.appendChild(h);
      if (e.creator) info.appendChild(el('p', 'arc-meta', e.creator));
      info.appendChild(el('p', 'arc-meta',
        e.tracks + (isEn() ? ' tracks · ' : ' bản nhạc · ') +
        (e.formats || []).join('/').toUpperCase() +
        (e.date ? ' · ' + e.date.slice(0, 4) : '') + ' · archive.org ↗'));
      var actions = el('div', 'arc-actions');
      var btn = el('button', 'arc-play ext-play', isEn() ? '▶ Play' : '▶ Phát');
      btn.type = 'button';
      btn.addEventListener('click', function () { playEntry(e, btn); });
      actions.appendChild(btn);
      info.appendChild(actions);
      card.appendChild(info);
      frag.appendChild(card);
    });
    grid.appendChild(frag);
    if (list.length > 600) {
      grid.appendChild(el('p', 'arc-meta', isEn()
        ? 'Showing first 600 — search or pick a category to narrow down.'
        : 'Hiển thị 600 đầu tiên — tìm kiếm hoặc chọn thể loại để thu hẹp.'));
    }
  }
  render();
})();
