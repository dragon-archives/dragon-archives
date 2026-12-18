// Marks chapters as read in this browser, and strikes them out on the story page.
// Read chapters are stored in localStorage. No dependencies. Loaded with defer.

(function () {
  'use strict';

  var KEY = 'zay-read-chapters';

  function loadRead() {
    try {
      var raw = JSON.parse(localStorage.getItem(KEY) || '[]');
      return Array.isArray(raw)
        ? raw.filter(function (v) {
            return typeof v === 'string';
          })
        : [];
    } catch (e) {
      return [];
    }
  }

  function saveRead(list) {
    try {
      localStorage.setItem(KEY, JSON.stringify(list));
    } catch (e) {}
  }

  function currentPath() {
    var p = location.pathname.replace(/index\.html$/, '');
    if (p.charAt(p.length - 1) !== '/') p += '/';
    return p;
  }

  function markRead(path) {
    var list = loadRead();
    if (list.indexOf(path) === -1) {
      list.push(path);
      saveRead(list);
    }
  }

  function applyReadState() {
    var rows = document.querySelectorAll('.chapter-row[href]');
    if (!rows.length) return;
    var read = loadRead();
    Array.prototype.forEach.call(rows, function (row) {
      var href = row.getAttribute('href');
      if (href && read.indexOf(href) !== -1) {
        row.classList.add('is-read');
        row.setAttribute('data-read', 'true');
      } else {
        row.classList.remove('is-read');
        row.removeAttribute('data-read');
      }
    });
  }

  applyReadState();
  window.addEventListener('pageshow', applyReadState);
  window.addEventListener('storage', function (e) {
    if (e.key === KEY) applyReadState();
  });

  var reader = document.querySelector('.reader');
  if (!reader) return;

  var prose = reader.querySelector('.prose--reader');
  if (!prose) return;

  var path = currentPath();
  var marked = false;
  var ticking = false;

  function cleanup() {
    window.removeEventListener('scroll', onScroll);
    window.removeEventListener('resize', onScroll);
  }

  function finish() {
    if (marked) return;
    marked = true;
    markRead(path);
    cleanup();
  }

  function check() {
    if (marked) return;
    var target = prose.lastElementChild || prose;
    var rect = target.getBoundingClientRect();
    var vh = window.innerHeight || document.documentElement.clientHeight;
    if (rect.bottom <= vh + 24) finish();
  }

  function onScroll() {
    if (ticking) return;
    ticking = true;
    requestAnimationFrame(function () {
      ticking = false;
      check();
    });
  }

  window.addEventListener('scroll', onScroll, { passive: true });
  window.addEventListener('resize', onScroll);

  // Also mark the chapter as read when the reader opens a link at the end.
  reader.addEventListener('click', function (e) {
    var link = e.target && e.target.closest ? e.target.closest('.reader-nav a, .reader-back a') : null;
    if (link) finish();
  });

  // Short chapters that fit on one screen count as read at once.
  check();
})();
