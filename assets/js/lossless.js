/* Lossless Việt Nam catalogue — search, label filter, incremental rendering.
   Data: assets/js/lossless-data.js (window.LOSSLESS_VN). */
(function () {
  'use strict';

  var data = window.LOSSLESS_VN;
  var grid = document.getElementById('ll-grid');
  if (!data || !grid) return;

  var COVER = 'https://blogger.googleusercontent.com/img/b/';
  var POST = 'https://losslessvietnam.blogspot.com/';
  var PAGE = 48;

  var input = document.getElementById('ll-search');
  var chips = document.getElementById('ll-chips');
  var countEl = document.getElementById('ll-count');
  var moreBtn = document.getElementById('ll-more');
  var empty = document.getElementById('ll-empty');

  var labels = data.labels;
  var items = data.items;
  var state = { q: '', label: -1, shown: PAGE, hits: items.slice() };
  var chipMap = [];

  var counts = labels.map(function () { return 0; });
  items.forEach(function (item) { counts[item[3]] = (counts[item[3]] || 0) + 1; });

  function fold(s) {
    return (s || '')
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/đ/g, 'd')
      .replace(/Đ/g, 'D')
      .toLowerCase();
  }

  function matches(item) {
    if (state.label >= 0 && item[3] !== state.label) return false;
    if (!state.q) return true;
    return (fold(item[0]) + ' ' + fold(labels[item[3]]) + ' ' + fold(item[2])).indexOf(state.q) !== -1;
  }

  function number(n) {
    return n.toLocaleString('vi-VN');
  }

  function card(item) {
    var cover = item[4] ? (item[4].charAt(0) === '/' ? item[4] : COVER + item[4]) : '';
    var url = item[5].indexOf('http') === 0 ? item[5] : POST + item[5];
    var meta = [item[1] || '', item[2] || '', labels[item[3]] || ''].filter(Boolean).join(' · ');

    var el = document.createElement('article');
    el.className = 'll-card';
    el.innerHTML =
      '<a class="ll-thumb" href="' + url + '" target="_blank" rel="noopener noreferrer">' +
        (cover
          ? '<img src="' + cover + '" alt="" loading="lazy" width="320" height="320">'
          : '<span class="ll-noimg" aria-hidden="true">♪</span>') +
      '</a>' +
      '<div class="ll-info"><h3><a href="' + url + '" target="_blank" rel="noopener noreferrer"></a></h3>' +
      '<p class="ll-meta"></p></div>';
    el.querySelector('h3 a').textContent = item[0];
    el.querySelector('.ll-meta').textContent = meta;
    return el;
  }

  function renderCount() {
    var total = items.length;
    var hits = state.hits.length;
    var shown = Math.min(hits, grid.children.length);
    countEl.innerHTML =
      '<span data-lang="vi">' + number(hits) + ' / ' + number(total) + ' đĩa · đang hiện ' + number(shown) + '</span>' +
      '<span data-lang="en">' + number(hits) + ' of ' + number(total) + ' discs · showing ' + number(shown) + '</span>';
  }

  function render(reset) {
    if (reset) {
      state.hits = items.filter(matches);
      state.shown = PAGE;
      grid.innerHTML = '';
    }
    var from = grid.children.length;
    var to = Math.min(state.hits.length, state.shown);
    if (to > from) {
      var frag = document.createDocumentFragment();
      state.hits.slice(from, to).forEach(function (item) { frag.appendChild(card(item)); });
      grid.appendChild(frag);
    }
    renderCount();
    empty.hidden = state.hits.length !== 0;
    moreBtn.hidden = state.shown >= state.hits.length;
  }

  function syncChips() {
    Array.prototype.forEach.call(chips.children, function (btn, i) {
      var on = i === 0 ? state.label === -1 : chipMap[i - 1] === state.label;
      btn.setAttribute('aria-pressed', String(on));
    });
  }

  (function buildChips() {
    var all = document.createElement('button');
    all.type = 'button';
    all.className = 'll-chip';
    all.setAttribute('aria-pressed', 'true');
    all.innerHTML = '<span data-lang="vi">Tất cả</span><span data-lang="en">All</span>';
    all.addEventListener('click', function () { state.label = -1; syncChips(); render(true); });
    chips.appendChild(all);

    labels.forEach(function (label, index) {
      if (!counts[index]) return;
      chipMap.push(index);
      var btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'll-chip';
      btn.setAttribute('aria-pressed', 'false');
      btn.textContent = label + ' · ' + counts[index];
      btn.addEventListener('click', function () { state.label = index; syncChips(); render(true); });
      chips.appendChild(btn);
    });
  })();

  input.addEventListener('input', function () {
    state.q = fold(input.value.trim());
    render(true);
  });

  moreBtn.addEventListener('click', function () {
    state.shown += PAGE;
    render(false);
  });

  render(true);
})();
