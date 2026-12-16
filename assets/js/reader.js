/* Reader — continuous-scroll PDF viewer built on pdf.js.
   One book per load: reader.html?book=<slug>&page=<n>
   Modes: single page / two pages; mouse wheel scrolls, ctrl+wheel zooms. */
(function () {
  'use strict';

  var params = new URLSearchParams(window.location.search);
  var slug = params.get('book') || '';
  var library = window.BOOK_LIBRARY || {};
  var book = Object.prototype.hasOwnProperty.call(library, slug) ? library[slug] : null;

  var el = {
    titleVi: document.getElementById('title-vi'),
    titleEn: document.getElementById('title-en'),
    metaVi: document.getElementById('meta-vi'),
    metaEn: document.getElementById('meta-en'),
    download: document.getElementById('download'),
    pager: document.querySelector('.reader-pager'),
    view: document.querySelector('.reader-view'),
    zoom: document.querySelector('.reader-zoom'),
    prev: document.getElementById('prev'),
    next: document.getElementById('next'),
    page: document.getElementById('page'),
    pageTotal: document.getElementById('page-total'),
    viewOne: document.getElementById('view-one'),
    viewTwo: document.getElementById('view-two'),
    zoomIn: document.getElementById('zoom-in'),
    zoomOut: document.getElementById('zoom-out'),
    stage: document.getElementById('stage'),
    pages: document.getElementById('pages'),
    overlay: document.getElementById('overlay'),
    statusVi: document.getElementById('status-vi'),
    statusEn: document.getElementById('status-en'),
    loadbar: document.getElementById('loadbar'),
    loadbarFill: document.getElementById('loadbar-fill'),
    overlayLink: document.getElementById('overlay-link'),
    progress: document.getElementById('progress'),
    progressFill: document.getElementById('progress-fill')
  };

  var pdf = null;
  var pageCount = 0;
  var baseW = 0;
  var baseH = 0;
  var zoom = 1;
  var mode = 'single';
  var slots = [];
  var perRow = 1;
  var rowHeight = 0;
  var firstTop = 0;
  var pending = [];
  var busy = false;
  var observer = null;
  var current = 1;
  var scrollRaf = 0;
  var firstShown = false;

  try {
    if (localStorage.getItem('vnreader-view') === 'two') mode = 'two';
  } catch (e) { /* storage disabled */ }

  function megabytes(bytes, lang) {
    var value = (bytes / 1048576).toFixed(1);
    return (lang === 'vi' ? value.replace('.', ',') : value) + ' MB';
  }

  function hideOverlay() {
    el.overlay.hidden = true;
    el.progress.hidden = true;
  }

  function showMessage(vi, en, withLink) {
    el.statusVi.textContent = vi;
    el.statusEn.textContent = en;
    el.loadbar.hidden = true;
    el.overlay.hidden = false;
    el.overlayLink.hidden = !withLink;
    el.progress.hidden = true;
  }

  function syncUrl() {
    var query = '?book=' + encodeURIComponent(slug) + (current > 1 ? '&page=' + current : '');
    try { history.replaceState(null, '', 'reader.html' + query); } catch (e) { /* file:// */ }
  }

  function setField(page) {
    if (document.activeElement !== el.page) el.page.value = page;
    el.prev.disabled = page <= 1;
    el.next.disabled = page >= pageCount;
  }

  function currentFromScroll() {
    if (!rowHeight) return 1;
    var maxScroll = el.stage.scrollHeight - el.stage.clientHeight;
    if (maxScroll - el.stage.scrollTop < 4) return pageCount;
    var offset = el.stage.scrollTop - firstTop;
    var row = Math.floor(Math.max(0, offset) / rowHeight);
    return Math.min(pageCount, Math.max(1, row * perRow + 1));
  }

  function goToPage(page, silent) {
    if (!pdf) return;
    var target = Math.min(pageCount, Math.max(1, page));
    var row = Math.floor((target - 1) / perRow);
    el.stage.scrollTop = firstTop + row * rowHeight;
    current = Math.min(pageCount, row * perRow + 1);
    setField(current);
    if (!silent) syncUrl();
  }

  function queue(slot) {
    if (!pdf || slot.rendered || slot.busy) return;
    if (pending.indexOf(slot) === -1) pending.push(slot);
    pump();
  }

  function release(slot) {
    if (!slot.rendered) return;
    slot.canvas.width = 0;
    slot.canvas.height = 0;
    slot.rendered = false;
  }

  function pump() {
    if (busy || !pending.length) return;
    var slot = pending.shift();
    if (slot.rendered) { pump(); return; }
    busy = true;
    slot.busy = true;

    pdf.getPage(slot.index + 1).then(function (page) {
      var base = page.getViewport({ scale: 1 });
      var dpr = Math.min(window.devicePixelRatio || 1, 2);
      // Letterbox: fit the page inside its slot, so a cover with a different trim
      // size is shown whole instead of being cropped by the slot box.
      var fit = Math.min(slot.w / base.width, slot.h / base.height);
      var cssW = Math.round(base.width * fit);
      var cssH = Math.round(base.height * fit);
      var viewport = page.getViewport({ scale: fit * dpr });
      var canvas = slot.canvas;

      canvas.width = Math.round(viewport.width);
      canvas.height = Math.round(viewport.height);
      canvas.style.width = cssW + 'px';
      canvas.style.height = cssH + 'px';

      return page.render({ canvasContext: canvas.getContext('2d'), viewport: viewport }).promise.then(function () {
        slot.rendered = true;
        if (!firstShown) {
          firstShown = true;
          hideOverlay();
        }
      });
    }).catch(function () {
      /* leave the slot blank; a later visit retries */
    }).then(function () {
      slot.busy = false;
      busy = false;
      pump();
    });
  }

  function onIntersect(entries) {
    entries.forEach(function (entry) {
      var slot = entry.target.__slot;
      if (!slot) return;
      if (entry.isIntersecting) queue(slot);
      else release(slot);
    });
  }

  function buildLayout() {
    if (!pdf) return;
    if (observer) { observer.disconnect(); observer = null; }
    pending = [];
    busy = false;
    el.pages.innerHTML = '';
    slots = [];
    perRow = (mode === 'two' && el.stage.clientWidth >= 640) ? 2 : 1;

    var stageW = el.stage.clientWidth - 36;
    var stageH = el.stage.clientHeight - 36;
    var gap = 14;
    var availW = perRow === 2 ? (stageW - gap) / 2 : stageW;
    var fit = Math.min(availW / baseW, stageH / baseH);
    var w = Math.max(140, Math.round(baseW * fit * zoom));
    var h = Math.max(180, Math.round(baseH * fit * zoom));

    for (var i = 0; i < pageCount; i += perRow) {
      var row = document.createElement('div');
      row.className = 'reader-row';
      for (var j = 0; j < perRow && i + j < pageCount; j++) {
        var slot = document.createElement('div');
        slot.className = 'reader-slot';
        slot.style.width = w + 'px';
        slot.style.height = h + 'px';
        var canvas = document.createElement('canvas');
        slot.appendChild(canvas);
        row.appendChild(slot);
        var record = { index: i + j, el: slot, canvas: canvas, rendered: false, busy: false, w: w, h: h };
        slot.__slot = record;
        slots.push(record);
      }
      el.pages.appendChild(row);
    }

    rowHeight = h + gap;
    firstTop = slots.length
      ? slots[0].el.getBoundingClientRect().top - el.stage.getBoundingClientRect().top + el.stage.scrollTop
      : 0;

    if ('IntersectionObserver' in window) {
      observer = new IntersectionObserver(onIntersect, { root: el.stage, rootMargin: '1200px 0px' });
      slots.forEach(function (slot) { observer.observe(slot.el); });
    } else {
      slots.forEach(queue);
    }

    el.viewOne.setAttribute('aria-pressed', mode === 'single' ? 'true' : 'false');
    el.viewTwo.setAttribute('aria-pressed', mode === 'two' ? 'true' : 'false');
    goToPage(current, true);
  }

  function zoomBy(delta) {
    if (!pdf) return;
    current = currentFromScroll();
    zoom = Math.min(3, Math.max(0.5, Math.round((zoom + delta) * 100) / 100));
    buildLayout();
  }

  function setMode(next) {
    if (!pdf || next === mode) return;
    current = currentFromScroll();
    mode = next;
    try { localStorage.setItem('vnreader-view', mode); } catch (e) { /* storage disabled */ }
    buildLayout();
  }

  if (!book) {
    el.titleVi.textContent = 'Trình đọc sách';
    el.titleEn.textContent = 'Book reader';
    el.pager.hidden = true;
    el.view.hidden = true;
    el.zoom.hidden = true;
    el.download.hidden = true;
    showMessage('Không tìm thấy đầu sách này trong thư viện.',
                'That title is not in the library.', true);
    return;
  }

  var compressed = !!book.downloadBytes;
  el.titleVi.textContent = book.vi;
  el.titleEn.textContent = book.en;
  el.metaVi.textContent = book.pages + ' trang · ' + megabytes(book.bytes, 'vi') + ' · PDF' +
    (compressed ? ' · bản đọc nén' : '');
  el.metaEn.textContent = book.pages + ' pages · ' + megabytes(book.bytes, 'en') + ' · PDF' +
    (compressed ? ' · compressed copy' : '');
  document.title = book.vi + ' — Văn hóa Việt';

  if (book.file) {
    var href = book.download || book.file;
    el.download.href = href;
    el.download.setAttribute('download', href.split('/').pop());
    if (compressed) {
      el.download.title = 'Tải bản scan gốc ' + megabytes(book.downloadBytes, 'vi') +
        ' / Download the original ' + megabytes(book.downloadBytes, 'en');
    }
  } else {
    el.download.href = book.download;
    el.download.removeAttribute('download');
    el.pager.hidden = true;
    el.view.hidden = true;
    el.zoom.hidden = true;
    showMessage('Bản scan ' + book.pages + ' trang, ' + megabytes(book.bytes, 'vi') +
                ' — quá lớn để mở trực tuyến. Nút “Tải PDF” ở trên tải bản đầy đủ.',
                'The ' + book.pages + '-page scan is ' + megabytes(book.bytes, 'en') +
                ' — too large to open online. “Download PDF” above fetches the full file.', false);
    return;
  }

  if (!window.pdfjsLib) {
    showMessage('Không tải được bộ đọc PDF. Hãy dùng nút “Tải PDF”.',
                'The PDF engine did not load. Please use “Download PDF”.', true);
    return;
  }

  window.pdfjsLib.GlobalWorkerOptions.workerSrc = 'assets/vendor/pdfjs/pdf.worker.min.js?v=20261215c';

  var requested = parseInt(params.get('page'), 10);
  if (requested > 0) current = requested;

  el.loadbar.hidden = false;
  el.loadbar.classList.add('is-indeterminate');
  el.loadbarFill.style.width = '100%';

  window.pdfjsLib.getDocument({ url: book.file + '?v=20261215c', rangeChunkSize: 65536 * 4 }).promise.then(function (doc) {
    pdf = doc;
    pageCount = doc.numPages;
    el.page.max = pageCount;
    el.pageTotal.textContent = '/ ' + pageCount;
    if (current > pageCount) current = 1;

    // Page 1 is often a cover with its own trim size; size the grid from a body page
    // so every slot matches the book, and letterbox any page that differs.
    var sample = doc.getPage(doc.numPages > 1 ? 2 : 1);
    return sample.then(function (page) {
      var viewport = page.getViewport({ scale: 1 });
      baseW = viewport.width;
      baseH = viewport.height;
      el.loadbar.hidden = true;
      buildLayout();
    });
  }).catch(function () {
    showMessage('Không mở được tệp PDF. Hãy tải tệp để đọc ngoài trình duyệt.',
                'The PDF could not be opened. Please download the file to read it offline.', true);
  });

  el.prev.addEventListener('click', function () { goToPage(current - perRow); });
  el.next.addEventListener('click', function () { goToPage(current + perRow); });
  el.zoomIn.addEventListener('click', function () { zoomBy(0.15); });
  el.zoomOut.addEventListener('click', function () { zoomBy(-0.15); });
  el.viewOne.addEventListener('click', function () { setMode('single'); });
  el.viewTwo.addEventListener('click', function () { setMode('two'); });
  el.page.addEventListener('change', function () {
    var value = parseInt(el.page.value, 10);
    goToPage(isNaN(value) ? current : value);
  });

  el.stage.addEventListener('scroll', function () {
    if (scrollRaf) return;
    scrollRaf = requestAnimationFrame(function () {
      scrollRaf = 0;
      var page = currentFromScroll();
      if (page !== current) {
        current = page;
        setField(page);
        syncUrl();
      }
    });
  }, { passive: true });

  el.stage.addEventListener('wheel', function (event) {
    if (!(event.ctrlKey || event.metaKey)) return;
    event.preventDefault();
    zoomBy(event.deltaY > 0 ? -0.1 : 0.1);
  }, { passive: false });

  document.addEventListener('keydown', function (event) {
    if (event.target && /^(INPUT|TEXTAREA|SELECT)$/.test(event.target.tagName)) return;
    if (!pdf) return;
    if (event.key === 'ArrowRight' || event.key === 'ArrowDown' || event.key === 'PageDown' || event.key === ' ') {
      goToPage(current + perRow);
      event.preventDefault();
    } else if (event.key === 'ArrowLeft' || event.key === 'ArrowUp' || event.key === 'PageUp') {
      goToPage(current - perRow);
      event.preventDefault();
    } else if (event.key === 'Home') {
      goToPage(1);
      event.preventDefault();
    } else if (event.key === 'End') {
      goToPage(pageCount);
      event.preventDefault();
    } else if (event.key === '+' || event.key === '=') {
      zoomBy(0.15);
    } else if (event.key === '-') {
      zoomBy(-0.15);
    } else if (event.key === '1') {
      setMode('single');
    } else if (event.key === '2') {
      setMode('two');
    }
  });

  var resizeTimer = null;
  window.addEventListener('resize', function () {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(function () {
      if (!pdf) return;
      current = currentFromScroll();
      buildLayout();
    }, 180);
  });
})();
