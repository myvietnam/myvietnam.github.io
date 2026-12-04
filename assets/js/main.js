(function () {
  'use strict';

  var root = document.documentElement;
  var STORAGE_KEY = 'vnculture-lang';

  function currentLang() {
    return root.getAttribute('lang') === 'en' ? 'en' : 'vi';
  }

  function setLang(lang, persist) {
    lang = lang === 'en' ? 'en' : 'vi';
    root.setAttribute('lang', lang);
    root.dataset.lang = lang;

    document.querySelectorAll('[data-lang-ui]').forEach(function (node) {
      node.textContent = node.getAttribute('data-lang-ui-' + lang) || node.textContent;
    });

    document.querySelectorAll('[data-i18n-title]').forEach(function (node) {
      node.setAttribute('title', node.getAttribute('data-i18n-title-' + lang) || '');
    });

    document.querySelectorAll('[data-i18n-aria]').forEach(function (node) {
      node.setAttribute('aria-label', node.getAttribute('data-i18n-aria-' + lang) || '');
    });

    document.querySelectorAll('.lang-toggle button').forEach(function (btn) {
      btn.setAttribute('aria-pressed', btn.dataset.langChoice === lang ? 'true' : 'false');
    });

    if (persist) {
      try { localStorage.setItem(STORAGE_KEY, lang); } catch (e) { /* storage disabled */ }
    }
  }

  var saved = null;
  try { saved = localStorage.getItem(STORAGE_KEY); } catch (e) { /* storage disabled */ }
  var initial = saved || ((navigator.language || '').toLowerCase().indexOf('vi') === 0 ? 'vi' : 'en');
  setLang(initial, false);

  document.querySelectorAll('.lang-toggle button').forEach(function (btn) {
    btn.addEventListener('click', function () { setLang(btn.dataset.langChoice, true); });
  });

  var menuBtn = document.querySelector('.menu-toggle');
  var nav = document.querySelector('.site-nav');
  if (menuBtn && nav) {
    menuBtn.addEventListener('click', function () {
      var open = nav.classList.toggle('is-open');
      menuBtn.setAttribute('aria-expanded', open ? 'true' : 'false');
    });
    nav.querySelectorAll('a').forEach(function (link) {
      link.addEventListener('click', function () {
        nav.classList.remove('is-open');
        menuBtn.setAttribute('aria-expanded', 'false');
      });
    });
  }

  var search = document.querySelector('#site-search');
  var cards = Array.prototype.slice.call(document.querySelectorAll('[data-searchable]'));
  var emptyStates = Array.prototype.slice.call(document.querySelectorAll('.empty'));
  if (search && cards.length) {
    search.addEventListener('input', function () {
      var q = search.value.trim().toLowerCase();
      var visible = 0;
      cards.forEach(function (card) {
        var haystack = (card.getAttribute('data-searchable') || '').toLowerCase();
        var show = !q || haystack.indexOf(q) !== -1;
        card.hidden = !show;
        if (show) visible += 1;
      });
      emptyStates.forEach(function (node) { node.hidden = visible !== 0; });
    });
  }

  Array.prototype.forEach.call(document.querySelectorAll('.jukebox'), function (box) {
    var frame = box.querySelector('.jukebox-frame iframe');
    var nowTitle = box.querySelector('.jukebox-title');
    if (!frame) return;
    var key = box.getAttribute('data-jukebox') || '';
    var buttons = Array.prototype.slice.call(
      document.querySelectorAll('.jb-play[data-box="' + key + '"]'));
    buttons.forEach(function (btn) {
      btn.addEventListener('click', function () {
        frame.src = 'https://archive.org/embed/' + btn.getAttribute('data-embed');
        if (nowTitle) nowTitle.textContent = btn.getAttribute('data-title') || '';
        buttons.forEach(function (other) { other.classList.remove('is-playing'); });
        btn.classList.add('is-playing');
      });
    });
  });

  var year = document.querySelector('#year');
  if (year) year.textContent = String(new Date().getFullYear());
})();
