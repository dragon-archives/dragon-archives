// Tier list maker on /tierlist/.
// Uses the wiki characters already saved in the repo, keeps the current list
// as a browser draft, and downloads a PNG of the finished tiers.

(function () {
  'use strict';

  var root = document.querySelector('[data-tierlist]');
  if (!root) return;

  var DRAFT_KEY = 'zay-tierlist-draft';
  var MAX_TIERS = 20;
  var MAX_NAME = 40;

  var TIER_PALETTE = [
    '#ff9aa2',
    '#ffbd8a',
    '#ffe58f',
    '#a8e6b0',
    '#9ccff5',
    '#c9b6f2',
    '#f4b0d8',
    '#a9e2d8',
    '#f5c9a8',
    '#d6d1e8',
  ];

  var DEFAULT_TIERS = [
    { name: 'S', color: '#ff9aa2' },
    { name: 'A', color: '#ffbd8a' },
    { name: 'B', color: '#ffe58f' },
    { name: 'C', color: '#a8e6b0' },
    { name: 'D', color: '#9ccff5' },
  ];

  var CARD_PALETTE = ['#F2B8CC', '#CDBBF2', '#B9DCF2', '#F2DCA6', '#BEE6CC', '#F2C4A4', '#E6B8D8'];

  function isHex(value) {
    return /^#[0-9a-fA-F]{6}$/.test(String(value || ''));
  }

  function hexToRgb(hex) {
    var h = String(hex || '').replace('#', '');
    if (h.length === 3) h = h[0] + h[0] + h[1] + h[1] + h[2] + h[2];
    if (!/^[0-9a-fA-F]{6}$/.test(h)) return [205, 187, 242];
    return [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16)];
  }

  // Light pastel made from any hex color, for avatar backgrounds.
  function tintOf(hex) {
    var rgb = hexToRgb(hex);
    var mix = function (c) {
      return Math.round(c * 0.28 + 255 * 0.72);
    };
    return 'rgb(' + mix(rgb[0]) + ',' + mix(rgb[1]) + ',' + mix(rgb[2]) + ')';
  }

  function textColorFor(hex) {
    var rgb = hexToRgb(hex);
    var lum = (0.2126 * rgb[0] + 0.7152 * rgb[1] + 0.0722 * rgb[2]) / 255;
    return lum > 0.6 ? '#2c2638' : '#ffffff';
  }

  var idCounter = 0;
  function newId() {
    idCounter += 1;
    return 'tier-' + Date.now().toString(36) + '-' + idCounter;
  }

  function makeDefaultTiers() {
    return DEFAULT_TIERS.map(function (tier) {
      return { id: newId(), name: tier.name, color: tier.color, members: [] };
    });
  }

  /* ---------- data ---------- */

  var dataEl = document.getElementById('tierlist-data');
  var payload = { chars: [] };
  try {
    payload = JSON.parse((dataEl && dataEl.textContent) || '{}');
  } catch (error) {
    payload = { chars: [] };
  }

  var chars = [];
  var charsBySlug = {};
  (Array.isArray(payload.chars) ? payload.chars : []).forEach(function (raw) {
    if (!raw || !raw.slug || charsBySlug[raw.slug]) return;
    var ring = isHex(raw.color) ? String(raw.color).toLowerCase() : CARD_PALETTE[chars.length % CARD_PALETTE.length];
    var char = {
      slug: String(raw.slug),
      name: String(raw.name || raw.slug),
      portrait: String(raw.portrait || ''),
      href: String(raw.href || ''),
      ring: ring,
      tint: tintOf(ring),
    };
    chars.push(char);
    charsBySlug[char.slug] = char;
  });

  function sanitizeTiers(raw) {
    var list = raw && Array.isArray(raw.tiers) ? raw.tiers : [];
    var seenIds = {};
    var seenSlugs = {};
    var tiers = [];
    list.slice(0, MAX_TIERS).forEach(function (item) {
      if (!item || typeof item !== 'object') return;
      var id = String(item.id || newId());
      while (seenIds[id]) id = newId();
      seenIds[id] = true;
      var name = item.name == null ? 'Tier ' + (tiers.length + 1) : String(item.name).slice(0, MAX_NAME);
      var color = isHex(item.color) ? String(item.color).toLowerCase() : TIER_PALETTE[tiers.length % TIER_PALETTE.length];
      var members = [];
      if (Array.isArray(item.members)) {
        item.members.forEach(function (slug) {
          slug = String(slug);
          if (charsBySlug[slug] && !seenSlugs[slug]) {
            seenSlugs[slug] = true;
            members.push(slug);
          }
        });
      }
      tiers.push({ id: id, name: name, color: color, members: members });
    });
    return tiers;
  }

  function readDraft() {
    try {
      var raw = localStorage.getItem(DRAFT_KEY);
      if (!raw) return null;
      var data = JSON.parse(raw);
      if (!data || typeof data !== 'object') return null;
      var clean = sanitizeTiers(data);
      return clean.length ? clean : null;
    } catch (error) {
      return null;
    }
  }

  var board = root.querySelector('[data-tierlist-board]');
  var poolEl = root.querySelector('[data-tierlist-pool]');
  var poolCount = root.querySelector('[data-tierlist-pool-count]');
  var emptyNote = root.querySelector('[data-tierlist-empty]');
  var statusEl = root.querySelector('[data-tierlist-status]');
  var addBtn = root.querySelector('[data-tierlist-add]');
  var resetBtn = root.querySelector('[data-tierlist-reset]');
  var downloadBtn = root.querySelector('[data-tierlist-download]');

  var initialDraft = readDraft();
  var state = {
    tiers: initialDraft || makeDefaultTiers(),
  };

  function setStatus(text, kind) {
    if (!statusEl) return;
    var msg = text || '';
    if (statusEl.textContent !== msg) statusEl.textContent = msg;
    statusEl.className = 'tierlist-status' + (kind ? ' is-' + kind : '');
  }

  function saveDraft() {
    try {
      localStorage.setItem(DRAFT_KEY, JSON.stringify({ tiers: state.tiers }));
      setStatus('saved in this browser only', '');
    } catch (error) {
      setStatus('could not save the draft in this browser', 'error');
    }
  }

  function findTier(id) {
    for (var i = 0; i < state.tiers.length; i++) {
      if (state.tiers[i].id === id) return state.tiers[i];
    }
    return null;
  }

  function removeSlugEverywhere(slug) {
    var changed = false;
    state.tiers.forEach(function (tier) {
      var index = tier.members.indexOf(slug);
      if (index !== -1) {
        tier.members.splice(index, 1);
        changed = true;
      }
    });
    return changed;
  }

  function unrankedChars() {
    var used = {};
    state.tiers.forEach(function (tier) {
      tier.members.forEach(function (slug) {
        used[slug] = true;
      });
    });
    return chars.filter(function (char) {
      return !used[char.slug];
    });
  }

  function applyTierStyle(el, tier) {
    el.style.setProperty('--tier-color', tier.color);
    el.style.setProperty('--tier-ink', textColorFor(tier.color));
  }

  /* ---------- rendering ---------- */

  function makeCard(char) {
    var el = document.createElement('div');
    el.className = 'tier-card';
    el.setAttribute('data-tier-card', char.slug);
    el.setAttribute('role', 'listitem');
    el.setAttribute('aria-label', char.name);
    el.title = char.name + ' — drag to move';
    el.style.setProperty('--ring', char.ring);
    el.style.setProperty('--tint', char.tint);

    var avatar = document.createElement('span');
    avatar.className = 'tier-card-avatar';
    if (char.portrait) {
      var img = document.createElement('img');
      img.src = char.portrait;
      img.alt = '';
      img.loading = 'lazy';
      img.draggable = false;
      avatar.appendChild(img);
    } else {
      avatar.textContent = String(char.name || '?').trim().slice(0, 1).toUpperCase();
    }
    el.appendChild(avatar);

    var name = document.createElement('span');
    name.className = 'tier-card-name';
    name.textContent = char.name;
    el.appendChild(name);
    return el;
  }

  function updateAddButton() {
    if (!addBtn) return;
    var full = state.tiers.length >= MAX_TIERS;
    addBtn.disabled = full;
    addBtn.title = full ? 'You can have up to 20 tiers.' : 'Add a tier';
  }

  function renderBoard() {
    if (!board) return;
    board.innerHTML = '';
    state.tiers.forEach(function (tier, index) {
      var row = document.createElement('div');
      row.className = 'tier-row';
      row.setAttribute('data-tier-row', tier.id);

      var label = document.createElement('div');
      label.className = 'tier-label';
      applyTierStyle(label, tier);

      var input = document.createElement('input');
      input.type = 'text';
      input.className = 'tier-name-input';
      input.value = tier.name;
      input.maxLength = MAX_NAME;
      input.placeholder = 'tier name';
      input.setAttribute('aria-label', 'Tier ' + (index + 1) + ' name');
      input.addEventListener('input', function () {
        tier.name = input.value;
        saveDraft();
      });
      label.appendChild(input);
      row.appendChild(label);

      var cells = document.createElement('div');
      cells.className = 'tier-cells';
      cells.setAttribute('data-tier-drop', tier.id);
      cells.setAttribute('role', 'list');
      cells.setAttribute('aria-label', 'Tier ' + (index + 1) + ' characters');
      tier.members.forEach(function (slug) {
        var char = charsBySlug[slug];
        if (char) cells.appendChild(makeCard(char));
      });
      row.appendChild(cells);

      var tools = document.createElement('div');
      tools.className = 'tier-tools';

      var colorInput = document.createElement('input');
      colorInput.type = 'color';
      colorInput.className = 'tier-color-input';
      colorInput.value = tier.color;
      colorInput.title = 'Tier color';
      colorInput.setAttribute('aria-label', 'Color for tier ' + (index + 1));
      colorInput.addEventListener('input', function () {
        if (isHex(colorInput.value)) tier.color = colorInput.value.toLowerCase();
        applyTierStyle(label, tier);
        saveDraft();
      });
      tools.appendChild(colorInput);

      var del = document.createElement('button');
      del.type = 'button';
      del.className = 'tier-delete';
      del.textContent = '✕';
      del.title = state.tiers.length > 1 ? 'Remove tier' : 'Keep at least one tier';
      del.setAttribute('aria-label', 'Remove tier ' + (index + 1));
      del.disabled = state.tiers.length <= 1;
      del.addEventListener('click', function () {
        removeTier(tier.id);
      });
      tools.appendChild(del);

      row.appendChild(tools);
      board.appendChild(row);
    });
    updateAddButton();
  }

  function renderPool() {
    if (!poolEl) return;
    poolEl.innerHTML = '';
    var unranked = unrankedChars();
    if (poolCount) poolCount.textContent = unranked.length ? unranked.length + ' unranked' : '';
    if (!unranked.length) {
      var note = document.createElement('p');
      note.className = 'tierlist-pool-note';
      note.textContent = chars.length
        ? 'All wiki characters are ranked. Drop a character here to remove it from its tier.'
        : 'Characters from the wiki will show up here.';
      poolEl.appendChild(note);
      return;
    }
    unranked.forEach(function (char) {
      poolEl.appendChild(makeCard(char));
    });
  }

  function renderAll() {
    if (emptyNote) emptyNote.hidden = chars.length > 0;
    renderBoard();
    renderPool();
  }

  /* ---------- tier actions ---------- */

  function nextTierName() {
    var used = {};
    state.tiers.forEach(function (tier) {
      used[String(tier.name || '').trim().toLowerCase()] = true;
    });
    var number = state.tiers.length + 1;
    while (used['tier ' + number]) number++;
    return 'Tier ' + number;
  }

  function addTier() {
    if (state.tiers.length >= MAX_TIERS) {
      setStatus('You can have up to 20 tiers.', 'error');
      return;
    }
    var index = state.tiers.length;
    state.tiers.push({
      id: newId(),
      name: nextTierName(),
      color: TIER_PALETTE[index % TIER_PALETTE.length],
      members: [],
    });
    renderAll();
    saveDraft();
  }

  function removeTier(id) {
    if (state.tiers.length <= 1) return;
    state.tiers = state.tiers.filter(function (tier) {
      return tier.id !== id;
    });
    renderAll();
    saveDraft();
  }

  /* ---------- drag and drop ---------- */

  var pointerDrag = null;
  var autoScrollSpeed = 0;
  var autoScrollFrame = null;

  function stopAutoScroll() {
    autoScrollSpeed = 0;
    if (autoScrollFrame) {
      cancelAnimationFrame(autoScrollFrame);
      autoScrollFrame = null;
    }
  }

  function autoScrollStep() {
    autoScrollFrame = null;
    if (!pointerDrag || !pointerDrag.started || !autoScrollSpeed) return;
    var before = window.scrollY;
    window.scrollBy({ top: autoScrollSpeed, left: 0, behavior: 'instant' });
    if (window.scrollY !== before) updateDropTarget(pointerDrag, pointerDrag.lastX, pointerDrag.lastY);
    if (autoScrollSpeed) autoScrollFrame = requestAnimationFrame(autoScrollStep);
  }

  function updateAutoScroll(clientY) {
    if (!pointerDrag) return;
    var topbar = document.querySelector('.topbar');
    var top = topbar ? topbar.getBoundingClientRect().bottom : 0;
    var edge = 72;
    var viewport = window.innerHeight || document.documentElement.clientHeight || 0;
    var speed = 0;
    if (clientY < top + edge) {
      speed = -Math.max(4, Math.min(18, (top + edge - clientY) / 4));
    } else if (clientY > viewport - edge) {
      speed = Math.max(4, Math.min(18, (clientY - (viewport - edge)) / 4));
    }
    autoScrollSpeed = speed;
    if (speed && !autoScrollFrame) autoScrollFrame = requestAnimationFrame(autoScrollStep);
    if (!speed && autoScrollFrame) stopAutoScroll();
  }

  function moveGhost(drag, clientX, clientY) {
    if (!drag.ghost) return;
    drag.ghost.style.transform =
      'translate3d(' + Math.round(clientX - drag.offsetX) + 'px,' + Math.round(clientY - drag.offsetY) + 'px,0)';
  }

  function clearDropHighlight(drag) {
    if (drag.dropEl) {
      drag.dropEl.classList.remove('is-drop-target');
      drag.dropEl = null;
    }
    drag.dropTierId = null;
    drag.beforeSlug = null;
  }

  function updateDropTarget(drag, clientX, clientY) {
    var hit = document.elementFromPoint(clientX, clientY);
    var dropEl = hit && hit.closest ? hit.closest('[data-tier-drop], [data-pool-drop]') : null;
    if (!dropEl) {
      clearDropHighlight(drag);
      return;
    }
    if (dropEl !== drag.dropEl) {
      if (drag.dropEl) drag.dropEl.classList.remove('is-drop-target');
      drag.dropEl = dropEl;
      drag.dropEl.classList.add('is-drop-target');
    }
    if (dropEl.hasAttribute('data-pool-drop')) {
      drag.dropTierId = '';
      drag.beforeSlug = null;
      return;
    }
    drag.dropTierId = dropEl.getAttribute('data-tier-drop');
    drag.beforeSlug = null;
    var cards = dropEl.querySelectorAll('[data-tier-card]');
    for (var i = 0; i < cards.length; i++) {
      var card = cards[i];
      if (card.getAttribute('data-tier-card') === drag.slug) continue;
      var rect = card.getBoundingClientRect();
      if (clientX < rect.left + rect.width / 2) {
        drag.beforeSlug = card.getAttribute('data-tier-card');
        break;
      }
    }
  }

  function startPointerDrag(drag) {
    var rect = drag.card.getBoundingClientRect();
    drag.offsetX = drag.startX - rect.left;
    drag.offsetY = drag.startY - rect.top;
    var ghost = drag.card.cloneNode(true);
    ghost.classList.add('tier-card-ghost');
    ghost.classList.remove('is-dragging');
    ghost.style.width = rect.width + 'px';
    ghost.style.height = rect.height + 'px';
    document.body.appendChild(ghost);
    drag.ghost = ghost;
    drag.card.classList.add('is-dragging');
    document.body.classList.add('tierlist-dragging');
    drag.started = true;
    moveGhost(drag, drag.startX, drag.startY);
  }

  function cleanupDrag(drag) {
    stopAutoScroll();
    if (drag.ghost && drag.ghost.parentNode) drag.ghost.parentNode.removeChild(drag.ghost);
    if (drag.card) drag.card.classList.remove('is-dragging');
    if (drag.dropEl) drag.dropEl.classList.remove('is-drop-target');
    document.body.classList.remove('tierlist-dragging');
    if (pointerDrag === drag) pointerDrag = null;
  }

  function commitDrop(slug, tierId, beforeSlug) {
    var target = findTier(tierId);
    if (!target) return;
    var source = null;
    state.tiers.forEach(function (tier) {
      if (tier.members.indexOf(slug) !== -1) source = tier;
    });
    if (source && source.id === target.id) {
      var next = target.members.slice();
      var from = next.indexOf(slug);
      if (from === -1) return;
      next.splice(from, 1);
      if (beforeSlug) {
        var at = next.indexOf(beforeSlug);
        if (at !== -1) next.splice(at, 0, slug);
        else next.push(slug);
      } else {
        next.push(slug);
      }
      if (next.join('\u0000') === target.members.join('\u0000')) return;
      target.members = next;
    } else {
      removeSlugEverywhere(slug);
      if (beforeSlug) {
        var index = target.members.indexOf(beforeSlug);
        if (index !== -1) target.members.splice(index, 0, slug);
        else target.members.push(slug);
      } else {
        target.members.push(slug);
      }
    }
    renderAll();
    saveDraft();
  }

  function endPointerDrag(event, commit) {
    if (!pointerDrag) return;
    if (event && event.pointerId != null && event.pointerId !== pointerDrag.pointerId) return;
    var drag = pointerDrag;
    var upX = drag.lastX;
    var upY = drag.lastY;
    if (event && typeof event.clientX === 'number') {
      upX = event.clientX;
      upY = event.clientY;
    }
    if (drag.started && commit) updateDropTarget(drag, upX, upY);
    var dropEl = drag.dropEl;
    var dropTierId = drag.dropTierId;
    var beforeSlug = drag.beforeSlug;
    var started = drag.started;
    cleanupDrag(drag);
    if (!started || !commit || !dropEl) return;
    if (dropEl.hasAttribute('data-pool-drop')) {
      if (removeSlugEverywhere(drag.slug)) {
        renderAll();
        saveDraft();
      }
      return;
    }
    if (!dropTierId) return;
    commitDrop(drag.slug, dropTierId, beforeSlug);
  }

  /* ---------- image export ---------- */

  var EXPORT_FONT = 'Georgia, "Times New Roman", serif';
  var EXPORT = {
    width: 1280,
    margin: 24,
    labelW: 156,
    cardW: 94,
    cardH: 88,
    portrait: 72,
    gapX: 8,
    gapY: 8,
    padX: 12,
    padY: 10,
    minRowH: 108,
    scale: 2,
  };

  var portraitCache = {};

  function loadPortraitData(url) {
    if (!url) return Promise.resolve('');
    if (portraitCache[url]) return portraitCache[url];
    portraitCache[url] = fetch(url, { credentials: 'same-origin' })
      .then(function (res) {
        if (!res.ok) throw new Error('portrait');
        return res.blob();
      })
      .then(function (blob) {
        return new Promise(function (resolve, reject) {
          var reader = new FileReader();
          reader.onload = function () {
            resolve(String(reader.result || ''));
          };
          reader.onerror = function () {
            reject(new Error('portrait'));
          };
          reader.readAsDataURL(blob);
        });
      })
      .catch(function () {
        return '';
      });
    return portraitCache[url];
  }

  function loadImage(src) {
    return new Promise(function (resolve) {
      var img = new Image();
      img.onload = function () {
        resolve(img);
      };
      img.onerror = function () {
        resolve(null);
      };
      img.src = src;
    });
  }

  function roundedPath(ctx, x, y, w, h, r) {
    r = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }

  function drawCover(ctx, img, x, y, w, h) {
    var iw = img.naturalWidth || img.width || w;
    var ih = img.naturalHeight || img.height || h;
    var scale = Math.max(w / iw, h / ih);
    var sw = w / scale;
    var sh = h / scale;
    var sx = (iw - sw) / 2;
    var sy = (ih - sh) / 2;
    ctx.drawImage(img, sx, sy, sw, sh, x, y, w, h);
  }

  function fitText(ctx, text, maxWidth) {
    var str = String(text);
    if (ctx.measureText(str).width <= maxWidth) return str;
    var ellipsis = '…';
    var lo = 0;
    var hi = str.length;
    while (lo < hi) {
      var mid = Math.ceil((lo + hi) / 2);
      if (ctx.measureText(str.slice(0, mid) + ellipsis).width <= maxWidth) lo = mid;
      else hi = mid - 1;
    }
    return (lo > 0 ? str.slice(0, lo).replace(/\s+$/, '') : '') + ellipsis;
  }

  function drawTierLabel(ctx, text, cx, cy, maxWidth, ink) {
    var label = String(text || '').trim();
    if (!label) return;
    var size = 34;
    ctx.font = '700 ' + size + 'px ' + EXPORT_FONT;
    while (size > 11 && ctx.measureText(label).width > maxWidth) {
      size -= 1;
      ctx.font = '700 ' + size + 'px ' + EXPORT_FONT;
    }
    var shown = fitText(ctx, label, maxWidth);
    ctx.fillStyle = ink;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(shown, cx, cy + 1);
  }

  function drawExportCard(ctx, char, x, y, img) {
    var portrait = EXPORT.portrait;
    var ring = char.ring;
    var px = x + (EXPORT.cardW - portrait) / 2;

    roundedPath(ctx, px, y, portrait, portrait, 14);
    ctx.fillStyle = char.tint;
    ctx.fill();

    if (img) {
      ctx.save();
      roundedPath(ctx, px, y, portrait, portrait, 14);
      ctx.clip();
      drawCover(ctx, img, px, y, portrait, portrait);
      ctx.restore();
    } else {
      ctx.save();
      ctx.fillStyle = '#5b4a63';
      ctx.font = '700 30px ' + EXPORT_FONT;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(String(char.name || '?').trim().slice(0, 1).toUpperCase(), px + portrait / 2, y + portrait / 2 + 1);
      ctx.restore();
    }

    roundedPath(ctx, px, y, portrait, portrait, 14);
    ctx.strokeStyle = '#fffdf9';
    ctx.lineWidth = 3;
    ctx.stroke();
    roundedPath(ctx, px - 1.5, y - 1.5, portrait + 3, portrait + 3, 15.5);
    ctx.strokeStyle = ring;
    ctx.lineWidth = 2.5;
    ctx.stroke();

    var name = String(char.name || char.slug || '').trim() || '?';
    var fontSize = 13;
    var maxTextW = EXPORT.cardW - 22;
    ctx.font = '600 ' + fontSize + 'px ' + EXPORT_FONT;
    var shown = fitText(ctx, name, maxTextW);
    var textW = ctx.measureText(shown).width;
    var pillW = Math.min(EXPORT.cardW, Math.max(26, Math.round(textW + 18)));
    var pillH = 23;
    var pillX = x + (EXPORT.cardW - pillW) / 2;
    var pillY = y + portrait - 8;

    roundedPath(ctx, pillX, pillY, pillW, pillH, pillH / 2);
    ctx.fillStyle = '#fffdf9';
    ctx.fill();
    ctx.strokeStyle = ring;
    ctx.lineWidth = 1.5;
    ctx.stroke();

    ctx.fillStyle = '#2c2638';
    ctx.font = '600 ' + fontSize + 'px ' + EXPORT_FONT;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(shown, x + EXPORT.cardW / 2, pillY + pillH / 2 + 0.5);
  }

  function drawTierList(tiers, charMap, imageByUrl) {
    var width = EXPORT.width;
    var margin = EXPORT.margin;
    var tableW = width - margin * 2;
    var cellsW = tableW - EXPORT.labelW;
    var cols = Math.max(
      1,
      Math.floor((cellsW - EXPORT.padX * 2 + EXPORT.gapX) / (EXPORT.cardW + EXPORT.gapX))
    );

    var heights = tiers.map(function (tier) {
      var rows = Math.max(1, Math.ceil(tier.members.length / cols));
      return Math.max(
        EXPORT.minRowH,
        EXPORT.padY * 2 + rows * EXPORT.cardH + (rows - 1) * EXPORT.gapY
      );
    });
    var tableH = heights.reduce(function (sum, value) {
      return sum + value;
    }, 0);
    var height = margin * 2 + tableH;

    // Keep the PNG within common mobile canvas limits. Normal lists stay at 2x.
    var scale = EXPORT.scale;
    var maxPixels = 15000000;
    var maxSide = 8192;
    scale = Math.min(scale, maxSide / width, maxSide / height);
    if (width * height * scale * scale > maxPixels) {
      scale = Math.sqrt(maxPixels / (width * height));
    }
    scale = Math.max(0.5, scale);
    var canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(width * scale));
    canvas.height = Math.max(1, Math.round(height * scale));
    var ctx = canvas.getContext('2d');
    if (!ctx) return Promise.reject(new Error('Could not make the image.'));
    ctx.scale(canvas.width / width, canvas.height / height);

    ctx.fillStyle = '#fdf7ee';
    ctx.fillRect(0, 0, width, height);

    var tx = margin;
    var ty = margin;
    roundedPath(ctx, tx, ty, tableW, tableH, 18);
    ctx.save();
    ctx.clip();
    ctx.fillStyle = '#fffdf9';
    ctx.fillRect(tx, ty, tableW, tableH);

    var y = ty;
    tiers.forEach(function (tier, index) {
      var rowHeight = heights[index];
      ctx.fillStyle = tier.color;
      ctx.fillRect(tx, y, EXPORT.labelW, rowHeight);
      drawTierLabel(
        ctx,
        tier.name,
        tx + EXPORT.labelW / 2,
        y + rowHeight / 2,
        EXPORT.labelW - 24,
        textColorFor(tier.color)
      );

      var startX = tx + EXPORT.labelW + EXPORT.padX;
      var startY = y + EXPORT.padY;
      tier.members.forEach(function (slug, memberIndex) {
        var char = charMap[slug];
        if (!char) return;
        var col = memberIndex % cols;
        var row = Math.floor(memberIndex / cols);
        var cx = startX + col * (EXPORT.cardW + EXPORT.gapX);
        var cy = startY + row * (EXPORT.cardH + EXPORT.gapY);
        drawExportCard(ctx, char, cx, cy, char.portrait ? imageByUrl[char.portrait] : null);
      });

      if (index < tiers.length - 1) {
        ctx.beginPath();
        ctx.moveTo(tx + EXPORT.labelW, y + rowHeight);
        ctx.lineTo(tx + tableW, y + rowHeight);
        ctx.strokeStyle = '#eadbc9';
        ctx.lineWidth = 1.5;
        ctx.stroke();
      }
      y += rowHeight;
    });
    ctx.restore();

    roundedPath(ctx, tx, ty, tableW, tableH, 18);
    ctx.strokeStyle = '#eadbc9';
    ctx.lineWidth = 2;
    ctx.stroke();

    return new Promise(function (resolve, reject) {
      if (!canvas.toBlob) {
        reject(new Error('Could not make the image.'));
        return;
      }
      canvas.toBlob(function (blob) {
        if (blob) resolve(blob);
        else reject(new Error('Could not make the image.'));
      }, 'image/png');
    });
  }

  function prepareExportChars(charsData) {
    var list = Array.isArray(charsData) ? charsData : [];
    var map = {};
    var out = [];
    list.forEach(function (raw) {
      if (!raw || !raw.slug || map[raw.slug]) return;
      var ring = isHex(raw.color) ? String(raw.color).toLowerCase() : CARD_PALETTE[out.length % CARD_PALETTE.length];
      var char = {
        slug: String(raw.slug),
        name: String(raw.name || raw.slug),
        portrait: String(raw.portrait || ''),
        ring: ring,
        tint: tintOf(ring),
      };
      map[char.slug] = char;
      out.push(char);
    });
    return { map: map };
  }

  function prepareExportTiers(tiersData, charMap) {
    var list = Array.isArray(tiersData) ? tiersData.slice(0, MAX_TIERS) : [];
    var seen = {};
    return list
      .map(function (raw, index) {
        var members = [];
        if (raw && Array.isArray(raw.members)) {
          raw.members.forEach(function (slug) {
            slug = String(slug);
            if (charMap[slug] && !seen[slug]) {
              seen[slug] = true;
              members.push(slug);
            }
          });
        }
        return {
          name: raw && raw.name != null ? String(raw.name).slice(0, MAX_NAME) : '',
          color: raw && isHex(raw.color) ? String(raw.color).toLowerCase() : TIER_PALETTE[index % TIER_PALETTE.length],
          members: members,
        };
      })
      .filter(function (tier) {
        return tier.members.length > 0 || tier.name;
      });
  }

  function imageBlob(tiersData, charsData) {
    var prepared = prepareExportChars(charsData);
    var tiers = prepareExportTiers(tiersData, prepared.map);
    if (!tiers.length) return Promise.reject(new Error('Add at least one tier first.'));
    var ranked = 0;
    var portraitUrls = [];
    tiers.forEach(function (tier) {
      tier.members.forEach(function (slug) {
        ranked++;
        var char = prepared.map[slug];
        if (char.portrait && portraitUrls.indexOf(char.portrait) === -1) portraitUrls.push(char.portrait);
      });
    });
    if (!ranked) return Promise.reject(new Error('Put at least one character in a tier first.'));

    return Promise.all(
      portraitUrls.map(function (url) {
        return loadPortraitData(url).then(function (dataUrl) {
          return dataUrl ? loadImage(dataUrl) : null;
        });
      })
    ).then(function (images) {
      var imageByUrl = {};
      portraitUrls.forEach(function (url, index) {
        imageByUrl[url] = images[index];
      });
      return drawTierList(tiers, prepared.map, imageByUrl);
    });
  }

  function downloadImage(tiersData, charsData, opts) {
    opts = opts || {};
    return imageBlob(tiersData, charsData).then(function (blob) {
      var url = URL.createObjectURL(blob);
      var a = document.createElement('a');
      a.href = url;
      a.download = opts.filename || 'tier-list.png';
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(function () {
        URL.revokeObjectURL(url);
      }, 5000);
      return blob;
    });
  }

  /* ---------- events ---------- */

  if (addBtn) addBtn.addEventListener('click', addTier);

  if (resetBtn) {
    resetBtn.addEventListener('click', function () {
      var ok = true;
      if (window.confirm) {
        ok = window.confirm('Reset the tier list to the default five tiers? All characters will go back to unranked.');
      }
      if (!ok) return;
      try {
        localStorage.removeItem(DRAFT_KEY);
      } catch (error) {
        /* storage can be blocked */
      }
      state.tiers = makeDefaultTiers();
      renderAll();
      setStatus('tier list reset.', '');
    });
  }

  if (downloadBtn) {
    downloadBtn.addEventListener('click', function () {
      if (downloadBtn.disabled) return;
      var oldLabel = downloadBtn.textContent;
      downloadBtn.disabled = true;
      downloadBtn.textContent = 'making image…';
      setStatus('', '');
      window.ZayTierList.downloadImage(state.tiers, chars, { filename: 'tier-list.png' })
        .then(function () {
          downloadBtn.disabled = false;
          downloadBtn.textContent = oldLabel;
          setStatus('image downloaded.', 'ok');
        })
        .catch(function (error) {
          downloadBtn.disabled = false;
          downloadBtn.textContent = oldLabel;
          setStatus((error && error.message) || 'Could not make the image.', 'error');
        });
    });
  }

  root.addEventListener('pointerdown', function (event) {
    if (event.button != null && event.button !== 0) return;
    var target = event.target;
    var card = target && target.closest ? target.closest('[data-tier-card]') : null;
    if (!card) return;
    if (board && board.contains(card)) {
      /* allowed */
    } else if (!poolEl || !poolEl.contains(card)) {
      return;
    }
    var rect = card.getBoundingClientRect();
    pointerDrag = {
      slug: card.getAttribute('data-tier-card'),
      pointerId: event.pointerId,
      startX: event.clientX,
      startY: event.clientY,
      lastX: event.clientX,
      lastY: event.clientY,
      offsetX: event.clientX - rect.left,
      offsetY: event.clientY - rect.top,
      card: card,
      started: false,
      ghost: null,
      dropEl: null,
      dropTierId: null,
      beforeSlug: null,
    };
    if (event.pointerType === 'mouse') event.preventDefault();
  });

  window.addEventListener(
    'pointermove',
    function (event) {
      if (!pointerDrag || event.pointerId !== pointerDrag.pointerId) return;
      var dx = event.clientX - pointerDrag.startX;
      var dy = event.clientY - pointerDrag.startY;
      if (!pointerDrag.started) {
        if (Math.sqrt(dx * dx + dy * dy) < 7) return;
        startPointerDrag(pointerDrag);
      }
      if (event.cancelable) event.preventDefault();
      pointerDrag.lastX = event.clientX;
      pointerDrag.lastY = event.clientY;
      moveGhost(pointerDrag, event.clientX, event.clientY);
      updateDropTarget(pointerDrag, event.clientX, event.clientY);
      updateAutoScroll(event.clientY);
    },
    { passive: false }
  );

  window.addEventListener('pointerup', function (event) {
    endPointerDrag(event, true);
  });

  window.addEventListener('pointercancel', function (event) {
    endPointerDrag(event, false);
  });

  window.addEventListener('blur', function () {
    if (pointerDrag) cleanupDrag(pointerDrag);
  });

  window.ZayTierList = {
    MAX_TIERS: MAX_TIERS,
    imageBlob: imageBlob,
    downloadImage: downloadImage,
  };

  renderAll();
  setStatus(initialDraft ? 'loaded your saved draft from this browser' : '', '');
})();
