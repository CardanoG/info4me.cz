/* Progressive enhancement only: the page is fully usable without this file.
   1) topic filter: tabs are plain anchors (jump to section); here they become a filter.
   2) freshness: static HTML is rendered at build time; after midnight the "today" wording
      would be wrong, so elements with data-fresh-date are toggled against today's date in Prague. */
(function () {
  'use strict';

  var bar = document.querySelector('[data-filter]');
  if (bar) {
    var tabs = Array.prototype.slice.call(bar.querySelectorAll('a[data-topic]'));
    var sections = Array.prototype.slice.call(document.querySelectorAll('section[data-topic]'));

    var apply = function (id) {
      var known = id === 'all' || sections.some(function (s) { return s.getAttribute('data-topic') === id; });
      if (!known) id = 'all';
      sections.forEach(function (s) { s.hidden = id !== 'all' && s.getAttribute('data-topic') !== id; });
      tabs.forEach(function (p) {
        var on = p.getAttribute('data-topic') === id;
        p.classList.toggle('tab-on', on);
        p.setAttribute('aria-pressed', on ? 'true' : 'false');
        if (on) {
          // The tabs are one scrollable row: keep the active one visible.
          var r = p.getBoundingClientRect(), b = bar.getBoundingClientRect();
          if (r.left < b.left || r.right > b.right) bar.scrollLeft += r.left - b.left - 4;
        }
      });
    };

    tabs.forEach(function (p) {
      p.setAttribute('role', 'button');
      p.addEventListener('click', function (e) {
        e.preventDefault();
        var id = p.getAttribute('data-topic');
        apply(id);
        if (window.history && history.replaceState) history.replaceState(null, '', id === 'all' ? '#temata' : '#t-' + id);
      });
    });

    var m = /^#t-(.+)$/.exec(location.hash), initial = 'all';
    try { if (m) initial = decodeURIComponent(m[1]); } catch (e) { /* malformed hash: show all */ }
    apply(initial);
  }

  var fresh = document.querySelectorAll('[data-fresh-date]');
  if (fresh.length) {
    var today = null;
    try {
      today = new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Prague', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());
    } catch (e) { /* keep the build-time state */ }
    if (today && /^\d{4}-\d{2}-\d{2}$/.test(today)) {
      Array.prototype.forEach.call(fresh, function (el) {
        var isFresh = el.getAttribute('data-fresh-date') >= today;
        el.hidden = (el.getAttribute('data-fresh-when') === 'fresh') !== isFresh;
      });
    }
  }
})();
