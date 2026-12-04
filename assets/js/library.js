(function () {
  'use strict';

  var groups = window.VN_LIBRARY || [];

  groups.forEach(function (group) {
    var container = document.querySelector('[data-library="' + group.section + '"]');
    if (!container) return;

    group.books.forEach(function (book) {
      var card = document.createElement('article');
      card.className = 'lib-book';
      card.setAttribute('data-searchable', (book.title + ' ' + (book.author || '')).toLowerCase());

      var title = document.createElement('h4');
      title.textContent = book.title;
      card.appendChild(title);

      if (book.author) {
        var author = document.createElement('p');
        author.className = 'lib-author';
        author.textContent = book.author;
        card.appendChild(author);
      }

      if (book.source) {
        var source = document.createElement('p');
        source.className = 'lib-source';
        source.textContent = book.source;
        card.appendChild(source);
      }

      var link = document.createElement('a');
      link.className = 'lib-link';
      link.href = book.url;
      link.target = '_blank';
      link.rel = 'noopener noreferrer';

      var vi = document.createElement('span');
      vi.setAttribute('data-lang', 'vi');
      vi.textContent = 'Đọc tại nguồn →';
      var en = document.createElement('span');
      en.setAttribute('data-lang', 'en');
      en.textContent = 'Open at source →';
      link.appendChild(vi);
      link.appendChild(en);
      card.appendChild(link);

      container.appendChild(card);
    });
  });
})();
