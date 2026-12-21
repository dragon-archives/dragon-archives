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
      if (typeof renderSuggest === 'function') renderSuggest();
    };

    var wikiSuggest = wikiTools.querySelector('[data-wiki-suggest]');
    var wikiEntries = wikiCards.map(function (card) {
      var nameEl = card.querySelector('.oc-card-name');
      var roleEl = card.querySelector('.chip-role');
      var img = card.querySelector('.oc-card-portrait img');
      return {
        card: card,
        name: nameEl ? nameEl.textContent.trim() : '',
        role: roleEl ? roleEl.textContent.trim() : '',
        href: card.getAttribute('href') || '',
        portrait: img ? img.getAttribute('src') || '' : '',
      };
    });
    var wikiSuggestItems = [];
    var wikiSuggestActive = -1;

    var setSuggestActive = function (index) {
      if (!wikiSuggestItems.length) return;
      wikiSuggestActive = (index + wikiSuggestItems.length) % wikiSuggestItems.length;
      wikiSuggestItems.forEach(function (item, i) {
        var on = i === wikiSuggestActive;
        item.classList.toggle('is-active', on);
        if (on && item.scrollIntoView) item.scrollIntoView({ block: 'nearest' });
        if (on && item.parentNode) item.parentNode.setAttribute('aria-selected', 'true');
        else if (item.parentNode) item.parentNode.setAttribute('aria-selected', 'false');
      });
    };

    var hideSuggest = function () {
      if (!wikiSuggest) return;
      wikiSuggest.hidden = true;
      wikiSuggest.innerHTML = '';
      wikiSuggestItems = [];
      wikiSuggestActive = -1;
      if (wikiSearch) wikiSearch.setAttribute('aria-expanded', 'false');
    };

    var renderSuggest = function () {
      if (!wikiSuggest || !wikiSearch) return;
      var q = (wikiState.query || '').trim().toLowerCase();
      if (!q) {
        hideSuggest();
        return;
      }
      var parts = q.split(/\s+/);
      var matches = wikiEntries.filter(function (entry) {
        var card = entry.card;
        if (wikiState.story && card.getAttribute('data-story') !== wikiState.story) return false;
        if (wikiState.kind && card.getAttribute('data-kind') !== wikiState.kind) return false;
        if (wikiState.creator && card.getAttribute('data-creator') !== wikiState.creator) return false;
        var hay = (entry.name + ' ' + entry.role).toLowerCase();
        return parts.every(function (part) {
          return hay.indexOf(part) !== -1;
        });
      });
      var rank = function (entry) {
        var name = entry.name.toLowerCase();
        if (name.indexOf(q) === 0) return 0;
        if (name.indexOf(q) !== -1) return 1;
        return 2;
      };
      matches.sort(function (a, b) {
        return rank(a) - rank(b) || a.name.localeCompare(b.name);
      });
      matches = matches.slice(0, 8);
      wikiSuggest.innerHTML = '';
      wikiSuggestItems = [];
      wikiSuggestActive = -1;
      if (!matches.length) {
        wikiSuggest.hidden = true;
        wikiSearch.setAttribute('aria-expanded', 'false');
        return;
      }
      matches.forEach(function (entry, index) {
        var li = document.createElement('li');
        li.setAttribute('role', 'option');
        li.setAttribute('aria-selected', 'false');
        var link = document.createElement('a');
        link.className = 'wiki-suggest-item';
        link.href = entry.href;
        link.setAttribute('data-wiki-suggest-index', String(index));
        var thumb = document.createElement('span');
        thumb.className = 'wiki-suggest-thumb';
        if (entry.portrait) {
          var img = document.createElement('img');
          img.src = entry.portrait;
          img.alt = '';
          img.loading = 'lazy';
          thumb.appendChild(img);
        } else {
          var fallback = document.createElement('span');
          fallback.className = 'wiki-suggest-fallback';
          fallback.textContent = (entry.name || '?').slice(0, 1);
          thumb.appendChild(fallback);
        }
        link.appendChild(thumb);
        var text = document.createElement('span');
        text.className = 'wiki-suggest-text';
        var nameEl = document.createElement('span');
        nameEl.className = 'wiki-suggest-name';
        nameEl.textContent = entry.name;
        text.appendChild(nameEl);
        if (entry.role) {
          var roleEl = document.createElement('span');
          roleEl.className = 'wiki-suggest-role';
          roleEl.textContent = entry.role;
          text.appendChild(roleEl);
        }
        link.appendChild(text);
        li.appendChild(link);
        wikiSuggest.appendChild(li);
        wikiSuggestItems.push(link);
      });
      wikiSuggest.hidden = false;
      wikiSearch.setAttribute('aria-expanded', 'true');
    };

    if (wikiSuggest) {
      wikiSuggest.addEventListener('mousedown', function (event) {
        event.preventDefault();
      });
    }

    if (wikiSearch) {
      wikiSearch.addEventListener('input', function () {
        wikiState.query = wikiSearch.value || '';
        applyWiki();
      });
      wikiSearch.addEventListener('keydown', function (event) {
        if (!wikiSuggest || wikiSuggest.hidden || !wikiSuggestItems.length) return;
        if (event.key === 'ArrowDown') {
          event.preventDefault();
          setSuggestActive(wikiSuggestActive + 1);
        } else if (event.key === 'ArrowUp') {
          event.preventDefault();
          setSuggestActive(wikiSuggestActive - 1);
        } else if (event.key === 'Enter') {
          var pick = wikiSuggestItems[wikiSuggestActive] || wikiSuggestItems[0];
          if (pick) {
            event.preventDefault();
            window.location.href = pick.getAttribute('href');
          }
        } else if (event.key === 'Escape') {
          hideSuggest();
        }
      });
      wikiSearch.addEventListener('focus', function () {
        if (wikiState.query && (wikiState.query || '').trim()) renderSuggest();
      });
    }

    wikiTools.addEventListener('focusout', function (event) {
      if (!wikiTools.contains(event.relatedTarget)) hideSuggest();
    });

    wikiTools.addEventListener('click', function (event) {
      if (!event.target || !event.target.closest) return;
      if (event.target.closest('[data-wiki-filter]')) {
        // Filter clicks are handled by the filter buttons; this closes any open list.
        hideSuggest();
      }
    });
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
    var galleryMeta = [];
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
      var shot = galleryMeta[galleryIndex] || {};
      var shotTitle = shot.title || '';
      var shotCaption = shot.caption || '';
      if (galleryCap) {
        galleryCap.hidden = !shotTitle && !shotCaption;
        if (galleryTitle) galleryTitle.textContent = shotTitle;
        if (galleryDesc) galleryDesc.textContent = shotCaption;
      }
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
            title: el.getAttribute('data-title') || '',
            caption: el.getAttribute('data-caption') || '',
          });
        });
      } else {
        shots.push({
          src: trigger.getAttribute('data-full'),
          alt: trigger.getAttribute('data-alt') || 'artwork',
          title: trigger.getAttribute('data-title') || '',
          caption: trigger.getAttribute('data-caption') || '',
        });
      }
      var extraAttr = trigger.getAttribute('data-extra');
      if (extraAttr) {
        try {
          var extra = JSON.parse(extraAttr);
          if (Array.isArray(extra)) {
            extra.forEach(function (src) {
              if (typeof src === 'string' && src) {
                shots.push({
                  src: src,
                  alt: trigger.getAttribute('data-alt') || 'artwork',
                  title: trigger.getAttribute('data-title') || '',
                  caption: trigger.getAttribute('data-caption') || '',
                });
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
      galleryMeta = [];
      shots.forEach(function (shot) {
        var figure = document.createElement('figure');
        figure.className = 'gallery-shot';
        var img = document.createElement('img');
        img.src = shot.src;
        img.alt = shot.alt;
        figure.appendChild(img);
        galleryView.appendChild(figure);
        galleryShots.push(figure);
        galleryMeta.push({ title: shot.title || '', caption: shot.caption || '' });
      });

      var startIndex = 0;
      if (wrap) {
        Array.prototype.forEach.call(wrap.querySelectorAll('[data-gallery-open]'), function (el, i) {
          if (el === trigger) startIndex = i;
        });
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
    var ocAside = ocLayout.querySelector('.oc-aside');
    var ocHead = ocArticle ? ocArticle.querySelector('.oc-head') : null;
    var compactQuery = window.matchMedia('(max-width: 960px)');
    var ocPinned = false;
    var ocInfoHeight = 0;
    var ocStickTop = 76;

    var clearOcPin = function () {
      ocPinned = false;
      if (ocInfobox) {
        ocInfobox.classList.remove('is-pinned');
        ocInfobox.style.top = '';
        ocInfobox.style.left = '';
        ocInfobox.style.width = '';
      }
      if (ocAside) ocAside.style.height = '';
    };

    var updateOcAside = function () {
      if (!ocInfobox || !ocAside) return;
      if (compactQuery.matches) {
        clearOcPin();
        return;
      }
      if (!ocPinned) ocInfoHeight = ocInfobox.offsetHeight;
      if (!ocInfoHeight) return;
      var fitsWindow = ocInfoHeight <= window.innerHeight - ocStickTop - 24;
      if (!fitsWindow) {
        clearOcPin();
        return;
      }
      var layoutRect = ocLayout.getBoundingClientRect();
      var asideRect = ocAside.getBoundingClientRect();
      var layoutTop = layoutRect.top + window.pageYOffset;
      var pastTop = window.pageYOffset + ocStickTop >= layoutTop;
      if (pastTop && layoutRect.bottom > 0) {
        if (!ocPinned) {
          ocAside.style.height = ocInfoHeight + 'px';
          ocInfobox.classList.add('is-pinned');
          ocPinned = true;
        }
        var top = Math.min(ocStickTop, layoutRect.bottom - ocInfoHeight);
        ocInfobox.style.top = Math.round(top) + 'px';
        ocInfobox.style.left = Math.round(asideRect.left) + 'px';
        ocInfobox.style.width = Math.round(asideRect.width) + 'px';
      } else if (ocPinned) {
        clearOcPin();
      }
    };

    var placeInfobox = function () {
      if (!ocArticle || !ocInfobox || !ocHead) return;
      clearOcPin();
      if (compactQuery.matches) {
        if (ocInfobox.parentNode !== ocArticle || ocInfobox.previousElementSibling !== ocHead) {
          ocHead.insertAdjacentElement('afterend', ocInfobox);
        }
        if (ocAside) ocAside.hidden = true;
        ocInfobox.classList.add('infobox--inline');
      } else {
        if (ocAside) {
          if (ocInfobox.parentNode !== ocAside) ocAside.appendChild(ocInfobox);
          ocAside.hidden = false;
        } else if (ocInfobox.parentNode !== ocLayout) ocLayout.appendChild(ocInfobox);
        ocInfobox.classList.remove('infobox--inline');
      }
      updateOcAside();
    };

    placeInfobox();
    if (compactQuery.addEventListener) compactQuery.addEventListener('change', placeInfobox);
    else if (compactQuery.addListener) compactQuery.addListener(placeInfobox);
    window.addEventListener('scroll', updateOcAside, { passive: true });
    window.addEventListener('resize', placeInfobox);
    window.addEventListener('load', placeInfobox);
  }

  /* ---------- service worker: always load fresh page HTML ---------- */

  if ('serviceWorker' in navigator) {
    window.addEventListener('load', function () {
      navigator.serviceWorker
        .register('/sw.js', { updateViaCache: 'none' })
        .catch(function () {});
    });
  }

  /* ---------- nav dropdown (extras submenu) ---------- */

  var navDrops = document.querySelectorAll('[data-nav-drop]');
  var closeNavDrops = function (except) {
    Array.prototype.forEach.call(navDrops, function (drop) {
      if (drop === except) return;
      var btn = drop.querySelector('[data-nav-drop-btn]');
      var menu = drop.querySelector('[data-nav-drop-menu]');
      if (menu) menu.hidden = true;
      if (btn) btn.setAttribute('aria-expanded', 'false');
    });
  };
  Array.prototype.forEach.call(navDrops, function (drop) {
    var btn = drop.querySelector('[data-nav-drop-btn]');
    var menu = drop.querySelector('[data-nav-drop-menu]');
    if (!btn || !menu) return;
    btn.addEventListener('click', function (event) {
      event.stopPropagation();
      var opening = menu.hidden;
      closeNavDrops(drop);
      if (!opening) {
        menu.hidden = true;
        btn.setAttribute('aria-expanded', 'false');
        return;
      }
      menu.hidden = false;
      btn.setAttribute('aria-expanded', 'true');
      var rect = btn.getBoundingClientRect();
      var width = menu.offsetWidth || 200;
      var left = Math.min(rect.left, window.innerWidth - width - 12);
      menu.style.top = Math.round(rect.bottom + 6) + 'px';
      menu.style.left = Math.max(12, Math.round(left)) + 'px';
    });
    menu.addEventListener('click', function () {
      menu.hidden = true;
      btn.setAttribute('aria-expanded', 'false');
    });
  });
  document.addEventListener('click', function (event) {
    var inside = event.target && event.target.closest && event.target.closest('[data-nav-drop]');
    if (!inside) closeNavDrops(null);
  });
  document.addEventListener('keydown', function (event) {
    if (event.key === 'Escape') closeNavDrops(null);
  });
  window.addEventListener('resize', function () {
    closeNavDrops(null);
  });
  window.addEventListener(
    'scroll',
    function () {
      closeNavDrops(null);
    },
    { passive: true }
  );

  /* ---------- cats on/off toggle (desktop only; synced with neko.js and shimeji.js) ---------- */

  // Not saved: every page load and refresh starts with the cats on (default).
  var catsRest = false;
  var catToggles = document.querySelectorAll('[data-cats-toggle]');
  function syncCatToggles() {
    Array.prototype.forEach.call(catToggles, function (btn) {
      btn.textContent = catsRest ? 'cats: off' : 'cats: on';
      btn.setAttribute('aria-checked', catsRest ? 'false' : 'true');
    });
  }
  Array.prototype.forEach.call(catToggles, function (btn) {
    btn.addEventListener('click', function () {
      catsRest = !catsRest;
      syncCatToggles();
      try {
        window.dispatchEvent(new CustomEvent('zay-cats-rest-change', { detail: { rest: catsRest } }));
      } catch (error) {}
    });
  });
  syncCatToggles();

  /* ---------- cursor trail on/off toggle (desktop only; synced with cursor.js) ---------- */

  var TRAIL_KEY = 'zay-cursor-trail';
  var trailOn = true;
  try {
    trailOn = localStorage.getItem(TRAIL_KEY) !== 'off';
  } catch (error) {}
  var trailToggles = document.querySelectorAll('[data-trail-toggle]');
  function syncTrailToggles() {
    Array.prototype.forEach.call(trailToggles, function (btn) {
      btn.textContent = trailOn ? 'trail: on' : 'trail: off';
      btn.setAttribute('aria-checked', trailOn ? 'true' : 'false');
    });
  }
  Array.prototype.forEach.call(trailToggles, function (btn) {
    btn.addEventListener('click', function () {
      trailOn = !trailOn;
      syncTrailToggles();
      try {
        localStorage.setItem(TRAIL_KEY, trailOn ? 'on' : 'off');
      } catch (error) {}
      try {
        window.dispatchEvent(new CustomEvent('zay-cursor-trail-change', { detail: { on: trailOn } }));
      } catch (error) {}
    });
  });
  syncTrailToggles();

  apply();
})();
