/* Reader — renders a book PDF from pdfs/ with pdf.js.
   One book per page load: reader.html?book=<slug>&page=<n> */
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
    zoom: document.querySelector('.reader-zoom'),
    prev: document.getElementById('prev'),
    next: document.getElementById('next'),
    page: document.getElementById('page'),
    pageTotal: document.getElementById('page-total'),
    zoomIn: document.getElementById('zoom-in'),
    zoomOut: document.getElementById('zoom-out'),
    stage: document.getElementById('stage'),
    pageWrap: document.getElementById('page-wrap'),
    canvas: document.getElementById('canvas'),
    overlay: document.getElementById('overlay'),
    statusVi: document.getElementById('status-vi'),
    statusEn: document.getElementById('status-en'),
    loadbar: document.getElementById('loadbar'),
    loadbarFill: document.getElementById('loadbar-fill'),
    overlayLink: document.getElementById('overlay-link'),
    progress: document.getElementById('progress'),
    progressFill: document.getElementById('progress-fill')
  };

  var ctx = el.canvas.getContext('2d');
  var pdf = null;
  var pageNo = 1;
  var zoom = 1;
  var token = 0;
  var renderTask = null;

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

  function setProgress(ratio) {
    if (ratio == null) {
      el.loadbar.classList.add('is-indeterminate');
      el.loadbarFill.style.width = '100%';
      return;
    }
    el.loadbar.classList.remove('is-indeterminate');
    el.loadbarFill.style.width = Math.max(4, Math.round(ratio * 100)) + '%';
  }

  function syncUrl() {
    var query = '?book=' + encodeURIComponent(slug) + (pageNo > 1 ? '&page=' + pageNo : '');
    try { history.replaceState(null, '', 'reader.html' + query); } catch (e) { /* file:// */ }
  }

  function draw() {
    if (!pdf) return;
    var current = ++token;
    if (renderTask) { try { renderTask.cancel(); } catch (e) { /* already done */ } }

    pdf.getPage(pageNo).then(function (page) {
      if (current !== token) return null;
      var base = page.getViewport({ scale: 1 });
      var availableW = Math.max(240, el.stage.clientWidth - 36);
      var availableH = Math.max(240, el.stage.clientHeight - 36);
      var fit = Math.min(availableW / base.width, availableH / base.height);
      var viewport = page.getViewport({ scale: fit * zoom });
      var dpr = Math.min(window.devicePixelRatio || 1, 2);

      el.canvas.width = Math.round(viewport.width * dpr);
      el.canvas.height = Math.round(viewport.height * dpr);
      el.canvas.style.width = Math.round(viewport.width) + 'px';
      el.canvas.style.height = Math.round(viewport.height) + 'px';

      renderTask = page.render({
        canvasContext: ctx,
        viewport: viewport,
        transform: dpr !== 1 ? [dpr, 0, 0, dpr, 0, 0] : null
      });
      return renderTask.promise;
    }).then(function () {
      if (current !== token) return;
      el.pageWrap.hidden = false;
      el.page.value = pageNo;
      el.pageTotal.textContent = '/ ' + pdf.numPages;
      el.prev.disabled = pageNo <= 1;
      el.next.disabled = pageNo >= pdf.numPages;
      hideOverlay();
      syncUrl();
    }).catch(function (error) {
      if (error && error.name === 'RenderingCancelledException') return;
      showMessage('Không hiển thị được trang này. Hãy thử trang khác hoặc tải PDF.',
                  'This page could not be rendered. Try another page or download the PDF.', true);
    });
  }

  function goTo(next) {
    if (!pdf) return;
    var target = Math.min(pdf.numPages, Math.max(1, next));
    if (target === pageNo) { el.page.value = pageNo; return; }
    pageNo = target;
    el.stage.scrollTop = 0;
    draw();
  }

  function zoomBy(delta) {
    zoom = Math.min(3, Math.max(0.5, Math.round((zoom + delta) * 100) / 100));
    draw();
  }

  if (!book) {
    el.titleVi.textContent = 'Trình đọc sách';
    el.titleEn.textContent = 'Book reader';
    el.pager.hidden = true;
    el.zoom.hidden = true;
    el.download.hidden = true;
    showMessage('Không tìm thấy đầu sách này trong thư viện.',
                'That title is not in the library.', true);
    return;
  }

  el.titleVi.textContent = book.vi;
  el.titleEn.textContent = book.en;
  el.metaVi.textContent = book.pages + ' trang · ' + megabytes(book.bytes, 'vi') + ' · PDF';
  el.metaEn.textContent = book.pages + ' pages · ' + megabytes(book.bytes, 'en') + ' · PDF';
  document.title = book.vi + ' — Văn hóa Việt';

  if (book.file) {
    el.download.href = book.file;
    el.download.setAttribute('download', book.file.split('/').pop());
  } else {
    el.download.href = book.download;
    el.download.removeAttribute('download');
    el.pager.hidden = true;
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

  window.pdfjsLib.GlobalWorkerOptions.workerSrc = 'assets/vendor/pdfjs/pdf.worker.min.js';

  var requested = parseInt(params.get('page'), 10);
  if (requested > 0) pageNo = requested;

  el.loadbar.hidden = false;
  setProgress(null);

  window.pdfjsLib.getDocument({ url: book.file, rangeChunkSize: 65536 * 4 }).promise.then(function (doc) {
    pdf = doc;
    el.page.max = doc.numPages;
    el.pageTotal.textContent = '/ ' + doc.numPages;
    if (pageNo > doc.numPages) pageNo = 1;
    el.loadbar.hidden = true;
    draw();
  }).catch(function () {
    showMessage('Không mở được tệp PDF. Hãy tải tệp để đọc ngoài trình duyệt.',
                'The PDF could not be opened. Please download the file to read it offline.', true);
  });

  el.prev.addEventListener('click', function () { goTo(pageNo - 1); });
  el.next.addEventListener('click', function () { goTo(pageNo + 1); });
  el.zoomIn.addEventListener('click', function () { zoomBy(0.15); });
  el.zoomOut.addEventListener('click', function () { zoomBy(-0.15); });
  el.page.addEventListener('change', function () {
    var value = parseInt(el.page.value, 10);
    goTo(isNaN(value) ? pageNo : value);
  });

  document.addEventListener('keydown', function (event) {
    if (event.target && /^(INPUT|TEXTAREA|SELECT)$/.test(event.target.tagName)) return;
    if (!pdf) return;
    if (event.key === 'ArrowRight' || event.key === 'PageDown' || event.key === ' ') {
      goTo(pageNo + 1);
      event.preventDefault();
    } else if (event.key === 'ArrowLeft' || event.key === 'PageUp') {
      goTo(pageNo - 1);
      event.preventDefault();
    } else if (event.key === 'Home') {
      goTo(1);
      event.preventDefault();
    } else if (event.key === 'End') {
      goTo(pdf.numPages);
      event.preventDefault();
    } else if (event.key === '+' || event.key === '=') {
      zoomBy(0.15);
    } else if (event.key === '-') {
      zoomBy(-0.15);
    }
  });

  var resizeTimer = null;
  window.addEventListener('resize', function () {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(draw, 160);
  });
})();
