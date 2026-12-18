// Theme picker, feed tag filter, fanart filters, and lightbox.
// No dependencies. Loaded with defer on every page.

(function () {
  'use strict';

  var KEY = 'zay-theme';
  var FONTS = ['default', 'serif', 'mono'];
  var KEYS = ['primary', 'secondary', 'accent'];

  // Keep in sync with src/ui.js and src/styles.css.
  var PRESETS = {
    rose: { primary: '#C94A72', secondary: '#6C4A8F', accent: '#B5792A' },
    clay: { primary: '#C2603A', secondary: '#D9A441', accent: '#2F6F73' },
    lilac: { primary: '#7B4BD6', secondary: '#C9A7F0', accent: '#4A3BB5' },
    blue: { primary: '#189E7E', secondary: '#8A54B8', accent: '#2F55BA' },
    marigold: { primary: '#E3A51A', secondary: '#2F3E6E', accent: '#6C8CC7' },
    midnight: { primary: '#3DD6C6', secondary: '#FF9ECB', accent: '#FFC857' },
  };

  var root = document.documentElement;
  var defaults = {
    preset: PRESETS[root.dataset.theme] ? root.dataset.theme : 'blue',
    font: FONTS.indexOf(root.dataset.font) !== -1 ? root.dataset.font : 'serif',
  };

  function normalize(input) {
    var state = { preset: defaults.preset, font: defaults.font, colors: null };
    if (!input || typeof input !== 'object') return state;
    if (PRESETS[input.preset]) state.preset = input.preset;
    if (FONTS.indexOf(input.font) !== -1) state.font = input.font;
    if (
      input.colors &&
      typeof input.colors === 'object' &&
      KEYS.every(function (key) {
        return /^#[0-9a-fA-F]{6}$/.test(input.colors[key] || '');
      })
    ) {
      state.colors = {};
      KEYS.forEach(function (key) {
        state.colors[key] = input.colors[key].toLowerCase();
      });
    }
    return state;
  }

  function load() {
    try {
      return normalize(JSON.parse(localStorage.getItem(KEY) || 'null'));
    } catch (error) {
      return normalize(null);
    }
  }

  var state = load();

  function luminance(hex) {
    var h = hex.replace('#', '');
    if (h.length === 3) {
      h = h[0] + h[0] + h[1] + h[1] + h[2] + h[2];
    }
    var rgb = [0, 2, 4].map(function (i) {
      var value = parseInt(h.substr(i, 2), 16) / 255;
      return value <= 0.03928 ? value / 12.92 : Math.pow((value + 0.055) / 1.055, 2.4);
    });
    return 0.2126 * rgb[0] + 0.7152 * rgb[1] + 0.0722 * rgb[2];
  }

  function inkFor(hex) {
    return luminance(hex) > 0.4 ? '#0D120F' : '#FFFFFF';
  }

  function currentColors() {
    return state.colors || PRESETS[state.preset];
  }

  function syncUI() {
    var colors = currentColors();

    Array.prototype.forEach.call(document.querySelectorAll('[data-preset]'), function (button) {
      var active = button.getAttribute('data-preset') === state.preset;
      button.classList.toggle('is-active', active);
      button.setAttribute('aria-pressed', active ? 'true' : 'false');
    });

    Array.prototype.forEach.call(document.querySelectorAll('[data-font-option]'), function (button) {
      var active = button.getAttribute('data-font-option') === state.font;
      button.classList.toggle('is-active', active);
      button.setAttribute('aria-pressed', active ? 'true' : 'false');
    });

    Array.prototype.forEach.call(document.querySelectorAll('[data-color]'), function (input) {
      var key = input.getAttribute('data-color');
      if (colors[key]) input.value = colors[key];
    });
  }

  function apply() {
    root.dataset.theme = state.preset;
    root.dataset.font = state.font;
    var colors = currentColors();
    KEYS.forEach(function (key) {
      root.style.setProperty('--' + key, colors[key]);
      root.style.setProperty('--' + key + '-ink', inkFor(colors[key]));
    });
    syncUI();
  }

  function save() {
    try {
      localStorage.setItem(KEY, JSON.stringify(state));
    } catch (error) {
      /* storage can be blocked; the theme still applies for this visit */
    }
  }

  function commit() {
    apply();
    save();
  }

  /* ---------- theme panel ---------- */

  var panel = document.getElementById('theme-panel');
  var overlay = document.getElementById('theme-overlay');
  var openBtn = document.getElementById('theme-open');
  var closeBtn = document.getElementById('theme-close');
  var lastFocus = null;

  function openPanel() {
    if (!panel) return;
    lastFocus = document.activeElement;
    panel.classList.add('is-open');
    panel.setAttribute('aria-hidden', 'false');
    if (overlay) overlay.hidden = false;
    document.body.classList.add('theme-open');
    if (openBtn) openBtn.setAttribute('aria-expanded', 'true');
    if (closeBtn) closeBtn.focus();
  }

  function closePanel() {
    if (!panel) return;
    panel.classList.remove('is-open');
    panel.setAttribute('aria-hidden', 'true');
    if (overlay) overlay.hidden = true;
    document.body.classList.remove('theme-open');
    if (openBtn) openBtn.setAttribute('aria-expanded', 'false');
    if (lastFocus && typeof lastFocus.focus === 'function') lastFocus.focus();
  }

  if (openBtn) openBtn.addEventListener('click', openPanel);
  Array.prototype.forEach.call(document.querySelectorAll('.js-open-theme'), function (button) {
    button.addEventListener('click', openPanel);
  });
  if (closeBtn) closeBtn.addEventListener('click', closePanel);
  if (overlay) overlay.addEventListener('click', closePanel);
  document.addEventListener('keydown', function (event) {
    if (event.key === 'Escape' && panel && panel.classList.contains('is-open')) {
      closePanel();
    }
  });

  Array.prototype.forEach.call(document.querySelectorAll('[data-preset]'), function (button) {
    button.addEventListener('click', function () {
      var preset = button.getAttribute('data-preset');
      if (!PRESETS[preset]) return;
      state.preset = preset;
      state.colors = null; // back to the preset's own colors
      commit();
    });
  });

  Array.prototype.forEach.call(document.querySelectorAll('[data-font-option]'), function (button) {
    button.addEventListener('click', function () {
      var font = button.getAttribute('data-font-option');
      if (FONTS.indexOf(font) === -1) return;
      state.font = font;
      commit();
    });
  });

  Array.prototype.forEach.call(document.querySelectorAll('[data-color]'), function (input) {
    input.addEventListener('input', function () {
      var key = input.getAttribute('data-color');
      if (KEYS.indexOf(key) === -1) return;
      var value = String(input.value || '').toLowerCase();
      if (!/^#[0-9a-f]{6}$/.test(value)) return;
      state.colors = Object.assign({}, currentColors());
      state.colors[key] = value;
      commit();
    });
  });

  var resetColorsBtn = document.getElementById('reset-colors');
  if (resetColorsBtn) {
    resetColorsBtn.addEventListener('click', function () {
      state.colors = null;
      commit();
    });
  }

  var resetAllBtn = document.getElementById('theme-reset');
  if (resetAllBtn) {
    resetAllBtn.addEventListener('click', function () {
      state = normalize(null);
      try {
        localStorage.removeItem(KEY);
      } catch (error) {}
      apply();
    });
  }

  /* ---------- feed tag filter ---------- */

  var feed = document.querySelector('[data-feed]');
  if (feed) {
    var posts = Array.prototype.slice.call(feed.querySelectorAll('[data-post]'));
    var bar = document.querySelector('[data-filter-bar]');
    var filterLabel = document.querySelector('[data-filter-label]');
    var filterCount = document.querySelector('[data-filter-count]');
    var clearFilter = document.querySelector('[data-filter-clear]');
    var feedEmpty = document.querySelector('[data-feed-empty]');
    var tagButtons = Array.prototype.slice.call(document.querySelectorAll('.js-tag'));
    var activeTag = null;

    var readTags = function (element) {
      try {
        return JSON.parse(element.getAttribute('data-tags') || '[]');
      } catch (error) {
        return [];
      }
    };

    var applyFilter = function (tag, updateUrl) {
      activeTag = tag || null;
      var shown = 0;

      posts.forEach(function (post) {
        var visible = !activeTag || readTags(post).indexOf(activeTag) !== -1;
        post.hidden = !visible;
        if (visible) shown++;
      });

      tagButtons.forEach(function (button) {
        var on = button.getAttribute('data-tag') === activeTag;
        button.classList.toggle('is-active', on);
        button.setAttribute('aria-pressed', on ? 'true' : 'false');
      });

      if (bar) bar.hidden = !activeTag;
      if (filterLabel) filterLabel.textContent = activeTag || '';
      if (filterCount) {
        filterCount.textContent = activeTag ? shown + ' of ' + posts.length + ' posts' : '';
      }
      if (feedEmpty) feedEmpty.hidden = !(activeTag && shown === 0);

      if (updateUrl) {
        var base = location.pathname + location.search;
        try {
          history.replaceState(
            null,
            '',
            activeTag ? base + '#tag=' + encodeURIComponent(activeTag) : base
          );
        } catch (error) {}
      }
    };

    tagButtons.forEach(function (button) {
      button.addEventListener('click', function () {
        var tag = button.getAttribute('data-tag');
        applyFilter(activeTag === tag ? null : tag, true);
      });
    });

    if (clearFilter) {
      clearFilter.addEventListener('click', function () {
        applyFilter(null, true);
      });
    }

    var readHash = function () {
      var match = /(?:^|[#&])tag=([^&]+)/.exec(location.hash || '');
      if (!match) return null;
      try {
        return decodeURIComponent(match[1]);
      } catch (error) {
        return null;
      }
    };

    window.addEventListener('hashchange', function () {
      applyFilter(readHash(), false);
    });

    applyFilter(readHash(), false);
  }

  /* ---------- fanart wall ---------- */

  var wall = document.querySelector('[data-art-wall]');
  if (wall) {
    var artCards = Array.prototype.slice.call(wall.querySelectorAll('[data-art-card]'));
    var artFilters = Array.prototype.slice.call(document.querySelectorAll('[data-art-filter]'));
    var artEmpty = document.querySelector('[data-art-empty]');

    var readArtTags = function (card) {
      try {
        return JSON.parse(card.getAttribute('data-tags') || '[]');
      } catch (error) {
        return [];
      }
    };

    artFilters.forEach(function (button) {
      button.addEventListener('click', function () {
        var tag = button.getAttribute('data-art-filter');
        var shown = 0;

        artCards.forEach(function (card) {
          var visible = tag === 'all' || readArtTags(card).indexOf(tag) !== -1;
          card.hidden = !visible;
          if (visible) shown++;
        });

        artFilters.forEach(function (other) {
          var on = other === button;
          other.classList.toggle('is-active', on);
          other.setAttribute('aria-pressed', on ? 'true' : 'false');
        });

        if (artEmpty) artEmpty.hidden = shown !== 0;
      });
    });

  }

  /* ---------- wiki search and filters ---------- */

  var wikiTools = document.querySelector('[data-wiki-tools]');
  if (wikiTools) {
    var wikiCards = Array.prototype.slice.call(document.querySelectorAll('[data-wiki-card]'));
    var wikiSearch = wikiTools.querySelector('[data-wiki-search]');
    var wikiToggle = wikiTools.querySelector('[data-wiki-filter-toggle]');
    var wikiPanel = document.querySelector('[data-wiki-filters]');
    var wikiEmpty = document.querySelector('[data-wiki-empty]');
    var wikiCount = wikiTools.querySelector('[data-wiki-filter-count]');
    var wikiFilterButtons = Array.prototype.slice.call(document.querySelectorAll('[data-wiki-filter]'));
    var wikiState = { story: '', kind: '', creator: '', query: '' };

    var applyWiki = function () {
      var shown = 0;
      var q = wikiState.query.trim().toLowerCase();
      var parts = q ? q.split(/\s+/) : [];
      wikiCards.forEach(function (card) {
        var ok = true;
        if (wikiState.story && card.getAttribute('data-story') !== wikiState.story) ok = false;
        if (wikiState.kind && card.getAttribute('data-kind') !== wikiState.kind) ok = false;
        if (wikiState.creator && card.getAttribute('data-creator') !== wikiState.creator) ok = false;
        if (ok && parts.length) {
          var hay = (card.getAttribute('data-search') || '').toLowerCase();
          ok = parts.every(function (part) {
            return hay.indexOf(part) !== -1;
          });
        }
        card.hidden = !ok;
        if (ok) shown++;
      });
      if (wikiEmpty) wikiEmpty.hidden = shown !== 0;
      var active =
        (wikiState.story ? 1 : 0) + (wikiState.kind ? 1 : 0) + (wikiState.creator ? 1 : 0);
      if (wikiCount) {
        wikiCount.hidden = active === 0;
        wikiCount.textContent = String(active);
      }
      if (wikiToggle) wikiToggle.classList.toggle('is-active', active > 0);
      wikiFilterButtons.forEach(function (button) {
        var group = button.getAttribute('data-wiki-filter');
        var value = button.getAttribute('data-wiki-value') || '';
        var on = (wikiState[group] || '') === value;
        button.classList.toggle('is-active', on);
        button.setAttribute('aria-pressed', on ? 'true' : 'false');
      });
    };

    if (wikiSearch) {
      wikiSearch.addEventListener('input', function () {
        wikiState.query = wikiSearch.value || '';
        applyWiki();
      });
    }
    if (wikiToggle && wikiPanel) {
      wikiToggle.addEventListener('click', function () {
        var open = wikiPanel.hidden;
        wikiPanel.hidden = !open;
        wikiToggle.setAttribute('aria-expanded', open ? 'true' : 'false');
      });
    }
    wikiFilterButtons.forEach(function (button) {
      button.addEventListener('click', function () {
        var group = button.getAttribute('data-wiki-filter');
        if (!group) return;
        wikiState[group] = button.getAttribute('data-wiki-value') || '';
        applyWiki();
      });
    });
    applyWiki();
  }

  /* ---------- image viewer ---------- */

  var galleryDialog = document.getElementById('gallery-lightbox');
  if (galleryDialog) {
    var galleryView = galleryDialog.querySelector('[data-gallery-view]');
    var galleryCap = galleryDialog.querySelector('[data-gallery-cap]');
    var galleryTitle = galleryDialog.querySelector('[data-gallery-title]');
    var galleryDesc = galleryDialog.querySelector('[data-gallery-desc]');
    var galleryClose = galleryDialog.querySelector('[data-gallery-close]');
    var galleryPrev = galleryDialog.querySelector('[data-gallery-prev]');
    var galleryNext = galleryDialog.querySelector('[data-gallery-next]');
    var galleryCount = galleryDialog.querySelector('[data-gallery-count]');
    var galleryShots = [];
    var galleryIndex = 0;

    var closeGallery = function () {
      if (typeof galleryDialog.close === 'function') galleryDialog.close();
      else galleryDialog.removeAttribute('open');
    };

    var showGalleryShot = function (index) {
      if (!galleryShots.length) return;
      galleryIndex = (index + galleryShots.length) % galleryShots.length;
      galleryShots.forEach(function (figure, i) {
        figure.hidden = i !== galleryIndex;
      });
      var many = galleryShots.length > 1;
      if (galleryCount) {
        galleryCount.hidden = !many;
        galleryCount.textContent = many ? galleryIndex + 1 + ' / ' + galleryShots.length : '';
      }
      if (galleryPrev) galleryPrev.hidden = !many;
      if (galleryNext) galleryNext.hidden = !many;
    };

    document.addEventListener('click', function (event) {
      var trigger = event.target.closest ? event.target.closest('[data-gallery-open]') : null;
      if (!trigger || !galleryView) return;

      var shots = [];
      var wrap = trigger.closest('[data-gallery]');
      if (wrap) {
        Array.prototype.forEach.call(wrap.querySelectorAll('[data-gallery-open]'), function (el) {
          shots.push({
            src: el.getAttribute('data-full'),
            alt: el.getAttribute('data-alt') || 'artwork',
          });
        });
      } else {
        shots.push({
          src: trigger.getAttribute('data-full'),
          alt: trigger.getAttribute('data-alt') || 'artwork',
        });
      }
      var extraAttr = trigger.getAttribute('data-extra');
      if (extraAttr) {
        try {
          var extra = JSON.parse(extraAttr);
          if (Array.isArray(extra)) {
            extra.forEach(function (src) {
              if (typeof src === 'string' && src) {
                shots.push({ src: src, alt: trigger.getAttribute('data-alt') || 'artwork' });
              }
            });
          }
        } catch (error) {}
      }
      shots = shots.filter(function (shot) {
        return shot.src;
      });
      if (!shots.length) return;

      galleryView.innerHTML = '';
      galleryShots = [];
      shots.forEach(function (shot) {
        var figure = document.createElement('figure');
        figure.className = 'gallery-shot';
        var img = document.createElement('img');
        img.src = shot.src;
        img.alt = shot.alt;
        figure.appendChild(img);
        galleryView.appendChild(figure);
        galleryShots.push(figure);
      });

      var startIndex = 0;
      if (wrap) {
        Array.prototype.forEach.call(wrap.querySelectorAll('[data-gallery-open]'), function (el, i) {
          if (el === trigger) startIndex = i;
        });
      }

      var capTitle = trigger.getAttribute('data-title') || '';
      var capDesc = trigger.getAttribute('data-caption') || '';
      if (galleryCap) {
        galleryCap.hidden = !capTitle && !capDesc;
        if (galleryTitle) galleryTitle.textContent = capTitle;
        if (galleryDesc) galleryDesc.textContent = capDesc;
      }
      showGalleryShot(startIndex);
      if (typeof galleryDialog.showModal === 'function') galleryDialog.showModal();
      else galleryDialog.setAttribute('open', '');
    });

    if (galleryClose) galleryClose.addEventListener('click', closeGallery);
    if (galleryPrev) {
      galleryPrev.addEventListener('click', function () {
        showGalleryShot(galleryIndex - 1);
      });
    }
    if (galleryNext) {
      galleryNext.addEventListener('click', function () {
        showGalleryShot(galleryIndex + 1);
      });
    }
    var touchStartX = 0;
    var touchStartY = 0;
    var touchActive = false;
    galleryView.addEventListener(
      'touchstart',
      function (event) {
        if (galleryShots.length < 2 || event.touches.length !== 1) {
          touchActive = false;
          return;
        }
        touchActive = true;
        touchStartX = event.touches[0].clientX;
        touchStartY = event.touches[0].clientY;
      },
      { passive: true }
    );
    galleryView.addEventListener(
      'touchend',
      function (event) {
        if (!touchActive || !event.changedTouches.length) return;
        touchActive = false;
        var dx = event.changedTouches[0].clientX - touchStartX;
        var dy = event.changedTouches[0].clientY - touchStartY;
        if (Math.abs(dx) < 40 || Math.abs(dx) <= Math.abs(dy)) return;
        showGalleryShot(galleryIndex + (dx < 0 ? 1 : -1));
      },
      { passive: true }
    );
    galleryView.addEventListener(
      'touchcancel',
      function () {
        touchActive = false;
      },
      { passive: true }
    );
    galleryDialog.addEventListener('keydown', function (event) {
      if (galleryShots.length < 2) return;
      if (event.key === 'ArrowLeft') {
        event.preventDefault();
        showGalleryShot(galleryIndex - 1);
      } else if (event.key === 'ArrowRight') {
        event.preventDefault();
        showGalleryShot(galleryIndex + 1);
      }
    });
    galleryDialog.addEventListener('click', function (event) {
      if (event.target === galleryDialog) closeGallery();
    });
  }

  /* ---------- OC infobox: float top-right inside the article on tablet/mobile ---------- */

  var ocLayout = document.querySelector('.oc-layout');
  if (ocLayout) {
    var ocArticle = ocLayout.querySelector('.oc-article');
    var ocInfobox = ocLayout.querySelector('.infobox');
    var ocHead = ocArticle ? ocArticle.querySelector('.oc-head') : null;
    var compactQuery = window.matchMedia('(max-width: 960px)');

    var placeInfobox = function () {
      if (!ocArticle || !ocInfobox || !ocHead) return;
      if (compactQuery.matches) {
        if (ocInfobox.parentNode !== ocArticle || ocInfobox.previousElementSibling !== ocHead) {
          ocHead.insertAdjacentElement('afterend', ocInfobox);
        }
        ocInfobox.classList.add('infobox--inline');
      } else {
        if (ocInfobox.parentNode !== ocLayout) ocLayout.appendChild(ocInfobox);
        ocInfobox.classList.remove('infobox--inline');
      }
    };

    placeInfobox();
    if (compactQuery.addEventListener) compactQuery.addEventListener('change', placeInfobox);
    else if (compactQuery.addListener) compactQuery.addListener(placeInfobox);
  }

  /* ---------- service worker: always load fresh page HTML ---------- */

  if ('serviceWorker' in navigator) {
    window.addEventListener('load', function () {
      navigator.serviceWorker
        .register('/sw.js', { updateViaCache: 'none' })
        .catch(function () {});
    });
  }

  apply();
})();
