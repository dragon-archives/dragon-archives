// Formation builder on /formations/. Build a line-up on the pitch with wiki
// characters or custom photos, then save it to content/formations/<slug>.json
// with the same GitHub token that /compose/ uses.

(function () {
  'use strict';

  var root = document.querySelector('[data-fm-builder]');
  if (!root) return;

  var REPO = root.getAttribute('data-repo') || 'dragon-archives/dragon-archives';
  var BRANCH = 'main';
  var TOKEN_KEY = 'zay-compose-token';

  var data = { shapes: [], positions: [], elements: [], ocs: [] };
  try {
    var raw = document.getElementById('formations-data');
    var parsed = JSON.parse((raw && raw.textContent) || '{}');
    if (Array.isArray(parsed.shapes)) data.shapes = parsed.shapes;
    if (Array.isArray(parsed.positions)) data.positions = parsed.positions;
    if (Array.isArray(parsed.elements)) data.elements = parsed.elements;
    if (Array.isArray(parsed.ocs)) data.ocs = parsed.ocs;
  } catch (error) {}

  var controlsEl = root.querySelector('[data-fm-controls]');
  var previewEl = root.querySelector('[data-fm-preview]');
  var saveBtn = root.querySelector('[data-fm-save]');
  var msgEl = root.querySelector('[data-fm-msg]');
  var clearSavedBtn = document.querySelector('[data-fm-clear-saved]');
  var savedListEl = document.querySelector('[data-fm-saved-list]');
  var clearSavedArmed = false;
  var clearingSaved = false;

  if (!data.shapes.length) {
    if (controlsEl) controlsEl.innerHTML = '<p class="compose-hint">The formation list could not load.</p>';
    return;
  }

  var state = {
    shapeId: data.shapes[0].id,
    name: '',
    coach: null,
    slots: new Array(11).fill(null),
    reserves: [],
    captainKey: '',
    saving: false,
  };

  function esc(text) {
    return String(text == null ? '' : text)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function getStored(key) {
    try {
      return localStorage.getItem(key) || '';
    } catch (error) {
      return '';
    }
  }

  function slugify(text) {
    return String(text || '')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '');
  }

  function shapeFor(id) {
    for (var i = 0; i < data.shapes.length; i++) {
      if (data.shapes[i].id === id) return data.shapes[i];
    }
    return data.shapes[0];
  }

  function shapeSlots(shape) {
    var list = [];
    shape.rows.forEach(function (row) {
      row.forEach(function (label) {
        list.push(label);
      });
    });
    return list;
  }

  function optionFor(list, value) {
    var text = String(value || '').trim().toLowerCase();
    if (!text) return null;
    for (var i = 0; i < list.length; i++) {
      var item = list[i];
      if (String(item.value).toLowerCase() === text) return item;
      if (item.short && String(item.short).toLowerCase() === text) return item;
      if (text === 'goalkeeper' && item.short === 'GK') return item;
      if (text === 'defender' && item.short === 'DF') return item;
      if (text === 'midfielder' && item.short === 'MF') return item;
      if (text === 'forward' && item.short === 'FW') return item;
    }
    return null;
  }

  function ocBySlug(slug) {
    for (var i = 0; i < data.ocs.length; i++) {
      if (data.ocs[i].slug === slug) return data.ocs[i];
    }
    return null;
  }

  function playerImage(player) {
    if (!player) return '';
    return player.url || player.image || '';
  }

  function markUploaded(player, path) {
    if (!player || player.source !== 'custom' || !path) return;
    player.image = path;
    if (player.url) {
      try {
        URL.revokeObjectURL(player.url);
      } catch (error) {}
    }
    player.url = '';
    player.blob = null;
    player.ext = '';
  }

  function cardHtml(player, opts) {
    opts = opts || {};
    var p = player || {};
    var image = playerImage(p);
    var label = p.name || opts.slotLabel || 'player';
    var photo = image
      ? '<img src="' + esc(image) + '" alt="' + esc(label) + '">'
      : p.name
        ? '<span class="fm-card-fallback" aria-hidden="true">' + esc(String(label).slice(0, 1).toUpperCase() || '?') + '</span>'
        : '<span class="fm-card-fallback fm-card-fallback--pos" aria-hidden="true">' + esc(opts.slotLabel || '?') + '</span>';
    var nameInner = p.name
      ? p.href
        ? '<a class="fm-card-link" href="' + esc(p.href) + '">' + esc(p.name) + '</a>'
        : esc(p.name)
      : '<span class="fm-card-empty">' + esc(opts.slotLabel || '') + '</span>';
    var meta = [];
    if (p.position) {
      var posOpt = optionFor(data.positions, p.position);
      meta.push(
        '<span class="fm-card-meta-item" title="' + esc(p.position) + '">' +
          (posOpt ? '<img src="' + esc(posOpt.icon) + '" alt="">' : '') +
          '<span>' + esc(p.position) + '</span></span>'
      );
    }
    if (p.element) {
      var elOpt = optionFor(data.elements, p.element);
      meta.push(
        '<span class="fm-card-meta-item" title="' + esc(p.element) + '">' +
          (elOpt ? '<img src="' + esc(elOpt.icon) + '" alt="">' : '') +
          '<span>' + esc(p.element) + '</span></span>'
      );
    }
    return (
      '<article class="fm-card' +
      (p.name || image ? '' : ' fm-card--empty') +
      (opts.captain ? ' is-captain' : '') +
      '">' +
      '<div class="fm-card-photo">' + photo + '</div>' +
      '<div class="fm-card-plate">' +
      '<span class="fm-card-name">' + nameInner + (opts.captain ? '<span class="fm-star" aria-label="captain" title="captain">★</span>' : '') + '</span>' +
      (meta.length ? '<span class="fm-card-meta">' + meta.join('') + '</span>' : '') +
      '</div>' +
      '</article>'
    );
  }

  /* ---------- preview ---------- */

  function captainName() {
    if (!state.captainKey) return '';
    var parts = state.captainKey.split(':');
    var list = parts[0] === 'reserve' ? state.reserves : state.slots;
    var player = list[Number(parts[1])];
    return player && player.name ? player.name : '';
  }

  function renderPreview() {
    if (!previewEl) return;
    var shape = shapeFor(state.shapeId);
    var labels = shapeSlots(shape);
    var slotIndex = 0;
    var rowsHtml = shape.rows
      .map(function (row) {
        return (
          '<div class="fm-row">' +
          row
            .map(function (slotLabel) {
              var i = slotIndex++;
              var player = state.slots[i];
              return cardHtml(player, {
                slotLabel: slotLabel,
                captain: state.captainKey === 'slot:' + i,
              });
            })
            .join('') +
          '</div>'
        );
      })
      .join('');
    var reservesHtml = state.reserves.length
      ? '<div class="fm-reserves"><span class="fm-panel-pill">reserves</span><div class="fm-reserves-row">' +
        state.reserves
          .map(function (player, i) {
            return cardHtml(player, {
              slotLabel: 'SUB',
              captain: state.captainKey === 'reserve:' + i,
            });
          })
          .join('') +
        '</div></div>'
      : '';
    var coach = state.coach;
    var coachHtml =
      coach && (coach.name || playerImage(coach))
        ? '<div class="fm-coach"><span class="fm-panel-pill fm-panel-pill--manager">manager</span><div class="fm-row">' +
          cardHtml({ name: coach.name || 'coach', image: playerImage(coach), href: coach.href, position: 'Coach' }) +
          '</div></div>'
        : '';
    var title = state.name.trim() || shape.id;
    previewEl.innerHTML =
      '<div class="fm-board">' +
      '<p class="fm-preview-board-title">' + esc(title) + '</p>' +
      '<div class="fm-pitch"><div class="fm-pitch-rows">' + rowsHtml + '</div></div>' +
      reservesHtml +
      coachHtml +
      '</div>';
    void labels;
  }

  /* ---------- player editor ---------- */

  function playerFor(kind, index) {
    if (kind === 'coach') return state.coach;
    if (kind === 'reserve') return state.reserves[index] || null;
    return state.slots[index] || null;
  }

  function setPlayer(kind, index, player) {
    if (kind === 'coach') state.coach = player;
    else if (kind === 'reserve') state.reserves[index] = player;
    else state.slots[index] = player;
  }

  function iconOptions(list, withOther, selected) {
    return (
      list
        .map(function (opt) {
          return (
            '<option value="' + esc(opt.value) + '" data-icon="' + esc(opt.icon) + '"' +
            (selected === opt.value ? ' selected' : '') +
            '>' + esc(opt.value) + '</option>'
          );
        })
        .join('') +
      (withOther
        ? '<option value="__other"' + (selected === '__other' ? ' selected' : '') + '>Other</option>'
        : '')
    );
  }

  function metaFieldsHtml(player) {
    var p = player || {};
    var posKnown = optionFor(data.positions, p.position);
    var elKnown = optionFor(data.elements, p.element);
    var posValue = p.position ? (posKnown ? posKnown.value : '__other') : '';
    var elValue = p.element ? (elKnown ? elKnown.value : '__other') : '';
    return (
      '<div class="fm-editor-field"><label class="compose-label">position</label>' +
      '<select class="compose-input compose-select" data-fm-position data-picker>' +
      '<option value=""' + (posValue === '' ? ' selected' : '') + '>no position</option>' +
      iconOptions(data.positions, true, posValue) + '</select>' +
      '<input class="compose-input compose-other-input" type="text" maxlength="40" data-fm-position-other placeholder="write the position" value="' +
      esc(!posKnown && p.position ? p.position : '') + '"' + (posValue === '__other' ? '' : ' hidden') + '></div>' +
      '<div class="fm-editor-field"><label class="compose-label">element</label>' +
      '<select class="compose-input compose-select" data-fm-element data-picker>' +
      '<option value=""' + (elValue === '' ? ' selected' : '') + '>no element</option>' +
      iconOptions(data.elements, true, elValue) + '</select>' +
      '<input class="compose-input compose-other-input" type="text" maxlength="40" data-fm-element-other placeholder="write the element" value="' +
      esc(!elKnown && p.element ? p.element : '') + '"' + (elValue === '__other' ? '' : ' hidden') + '></div>'
    );
  }

  function customFieldsHtml(player) {
    var p = player || {};
    return (
      '<div class="fm-custom-fields">' +
      '<div class="fm-editor-field"><label class="compose-label">photo</label>' +
      '<input class="compose-file" type="file" accept="image/png,image/jpeg,image/webp,image/gif" data-fm-photo>' +
      (playerImage(p) ? '<img class="fm-editor-thumb" src="' + esc(playerImage(p)) + '" alt="">' : '') +
      '</div>' +
      '<div class="fm-editor-field"><label class="compose-label">name</label>' +
      '<input class="compose-input" type="text" maxlength="60" data-fm-name placeholder="name" value="' + esc(p.name || '') + '"></div>' +
      metaFieldsHtml(p) +
      '</div>'
    );
  }

  function editorInnerHtml(kind, index, player) {
    var sourceValue = '';
    if (player) sourceValue = player.source === 'oc' ? 'oc:' + player.oc : '__custom';
    var ocOptions = data.ocs
      .map(function (oc) {
        var posOpt = oc.position ? optionFor(data.positions, oc.position) : null;
        var elOpt = oc.element ? optionFor(data.elements, oc.element) : null;
        return (
          '<option value="oc:' + esc(oc.slug) + '"' +
          (sourceValue === 'oc:' + oc.slug ? ' selected' : '') +
          ' data-portrait="' + esc(oc.portrait || '') + '"' +
          ' data-pos="' + esc(oc.position || '') + '"' +
          (posOpt ? ' data-pos-icon="' + esc(posOpt.icon) + '"' : '') +
          ' data-el="' + esc(oc.element || '') + '"' +
          (elOpt ? ' data-el-icon="' + esc(elOpt.icon) + '"' : '') +
          '>' + esc(oc.name) + '</option>'
        );
      })
      .join('');
    var html =
      '<select class="compose-input compose-select fm-source-select" data-fm-source data-picker data-picker-rich data-picker-search>' +
      '<option value=""' + (sourceValue === '' ? ' selected' : '') + '>empty</option>' +
      ocOptions +
      '<option value="__custom"' + (sourceValue === '__custom' ? ' selected' : '') + '>other (custom photo + name)</option>' +
      '</select>';
    if (player && player.source === 'oc') {
      var oc = ocBySlug(player.oc);
      html +=
        '<p class="compose-hint fm-oc-note">from the wiki: ' +
        esc(oc ? oc.name : player.name || '') +
        '</p>' +
        '<div class="fm-custom-fields fm-meta-fields">' +
        metaFieldsHtml(player) +
        '</div>';
    } else if (player && player.source === 'custom') {
      html += customFieldsHtml(player);
    }
    return html;
  }

  function renderEditor(kind, index) {
    var box = controlsEl.querySelector('.fm-editor[data-kind="' + kind + '"][data-index="' + index + '"]');
    if (!box) return;
    var player = playerFor(kind, index);
    var body = box.querySelector('[data-fm-editor-body]');
    if (!body) return;
    body.innerHTML = editorInnerHtml(kind, index, player);
    var sourceSelect = body.querySelector('[data-fm-source]');
    var player2 = playerFor(kind, index);
    if (player2) sourceSelect.value = player2.source === 'oc' ? 'oc:' + player2.oc : '__custom';
    else sourceSelect.value = '';
    if (window.zayUpgradePickers) window.zayUpgradePickers(body);
    var otherInputs = body.querySelectorAll('.compose-other-input');
    Array.prototype.forEach.call(otherInputs, function (input) {
      var select = input.previousElementSibling;
      // The picker wraps the select, so find the select inside the wrap instead.
      var wrap = input.parentNode.querySelector('.picker-wrap');
      if (!wrap) return;
      var pickerSelect = wrap.previousElementSibling;
      if (pickerSelect && pickerSelect.tagName === 'SELECT') {
        input.hidden = pickerSelect.value !== '__other';
      }
    });
    void otherInputs;
  }

  function editorHtml(kind, index, slotLabel) {
    var label = kind === 'coach' ? 'coach' : kind === 'reserve' ? 'reserve ' + (index + 1) : slotLabel + ' slot';
    var removeBtn =
      kind === 'reserve'
        ? '<button type="button" class="link-btn fm-editor-remove" data-fm-remove-reserve="' + index + '">remove</button>'
        : '';
    return (
      '<div class="fm-editor" data-kind="' + kind + '" data-index="' + index + '">' +
      '<div class="fm-editor-head"><span class="fm-editor-label">' + esc(label) + '</span>' + removeBtn + '</div>' +
      '<div data-fm-editor-body>' +
      editorInnerHtml(kind, index, playerFor(kind, index)) +
      '</div></div>'
    );
  }

  function renderSlots() {
    var wrap = controlsEl.querySelector('[data-fm-slots]');
    if (!wrap) return;
    var labels = shapeSlots(shapeFor(state.shapeId));
    wrap.innerHTML = labels
      .map(function (slotLabel, index) {
        return editorHtml('slot', index, slotLabel);
      })
      .join('');
    if (window.zayUpgradePickers) window.zayUpgradePickers(wrap);
  }

  function renderCoach() {
    var wrap = controlsEl.querySelector('[data-fm-coach]');
    if (!wrap) return;
    wrap.innerHTML = editorHtml('coach', 0, '');
    if (window.zayUpgradePickers) window.zayUpgradePickers(wrap);
  }

  function renderReserves() {
    var wrap = controlsEl.querySelector('[data-fm-reserves]');
    if (!wrap) return;
    wrap.innerHTML = state.reserves
      .map(function (_, index) {
        return editorHtml('reserve', index, '');
      })
      .join('');
    if (window.zayUpgradePickers) window.zayUpgradePickers(wrap);
  }

  function syncCaptainOptions() {
    var select = controlsEl.querySelector('#fm-captain');
    if (!select) return;
    var shape = shapeFor(state.shapeId);
    var labels = shapeSlots(shape);
    var options = ['<option value="">no captain</option>'];
    var found = false;
    state.slots.forEach(function (player, index) {
      if (!player || !player.name) return;
      var key = 'slot:' + index;
      if (key === state.captainKey) found = true;
      options.push('<option value="' + key + '">' + esc(player.name) + ' (' + esc(labels[index] || 'slot') + ')</option>');
    });
    state.reserves.forEach(function (player, index) {
      if (!player || !player.name) return;
      var key = 'reserve:' + index;
      if (key === state.captainKey) found = true;
      options.push('<option value="' + key + '">' + esc(player.name) + ' (reserve)</option>');
    });
    if (!found) state.captainKey = '';
    select.innerHTML = options.join('');
    select.value = state.captainKey;
    if (window.zayRefreshPicker) window.zayRefreshPicker(select);
  }

  function afterChange(rebuildEditorKind) {
    if (rebuildEditorKind) {
      var box = controlsEl.querySelector('.fm-editor[data-kind="' + rebuildEditorKind.kind + '"][data-index="' + rebuildEditorKind.index + '"]');
      var body = box ? box.querySelector('[data-fm-editor-body]') : null;
      if (body) {
        body.innerHTML = editorInnerHtml(rebuildEditorKind.kind, rebuildEditorKind.index, playerFor(rebuildEditorKind.kind, rebuildEditorKind.index));
        if (window.zayUpgradePickers) window.zayUpgradePickers(body);
      }
    }
    syncCaptainOptions();
    renderPreview();
  }

  /* ---------- controls markup ---------- */

  function renderControls() {
    if (!controlsEl) return;
    controlsEl.innerHTML =
      '<div class="compose-field">' +
      '<label class="compose-label" for="fm-shape">formation</label>' +
      '<select class="compose-input compose-select" id="fm-shape" data-picker>' +
      data.shapes
        .map(function (shape) {
          return '<option value="' + esc(shape.id) + '">' + esc(shape.id) + '</option>';
        })
        .join('') +
      '</select></div>' +
      '<div class="compose-field">' +
      '<label class="compose-label" for="fm-name">formation name <span class="compose-opt">(optional)</span></label>' +
      '<input class="compose-input" id="fm-name" type="text" maxlength="80" placeholder="leave blank to use the number">' +
      '<p class="compose-hint">If left blank, the number formation (like 4-4-2) is the name.</p></div>' +
      '<div class="compose-field"><span class="compose-label">starting eleven</span>' +
      '<p class="compose-hint">Pick a wiki character, or choose <strong>other</strong> to upload a photo and write a name, position, and element.</p>' +
      '<div class="fm-slot-list" data-fm-slots></div></div>' +
      '<div class="compose-field">' +
      '<label class="compose-label" for="fm-captain">captain</label>' +
      '<select class="compose-input compose-select" id="fm-captain" data-picker><option value="">no captain</option></select>' +
      '<p class="compose-hint">The captain gets a star beside their name.</p></div>' +
      '<div class="compose-field"><span class="compose-label">coach <span class="compose-opt">(optional)</span></span>' +
      '<div data-fm-coach></div></div>' +
      '<div class="compose-field"><span class="compose-label">reserves <span class="compose-opt">(optional)</span></span>' +
      '<div class="fm-reserve-list" data-fm-reserves></div>' +
      '<button type="button" class="btn btn-ghost btn-small" data-fm-add-reserve>+ add reserve</button></div>';
    if (window.zayUpgradePickers) window.zayUpgradePickers(controlsEl);
    var shapeSelect = controlsEl.querySelector('#fm-shape');
    var nameInput = controlsEl.querySelector('#fm-name');
    var captainSelect = controlsEl.querySelector('#fm-captain');
    var addReserveBtn = controlsEl.querySelector('[data-fm-add-reserve]');

    shapeSelect.addEventListener('change', function () {
      state.shapeId = shapeSelect.value;
      renderSlots();
      afterChange();
    });
    nameInput.addEventListener('input', function () {
      state.name = nameInput.value;
      renderPreview();
    });
    captainSelect.addEventListener('change', function () {
      state.captainKey = captainSelect.value;
      renderPreview();
    });
    addReserveBtn.addEventListener('click', function () {
      state.reserves.push(null);
      renderReserves();
      renderPreview();
    });

    controlsEl.addEventListener('change', onControlChange);
    controlsEl.addEventListener('input', onControlInput);
    controlsEl.addEventListener('click', onControlClick);
  }

  function editorContext(target) {
    var box = target.closest ? target.closest('.fm-editor') : null;
    if (!box) return null;
    return { box: box, kind: box.getAttribute('data-kind'), index: Number(box.getAttribute('data-index')) || 0 };
  }

  function onControlClick(event) {
    var btn = event.target.closest ? event.target.closest('[data-fm-remove-reserve]') : null;
    if (!btn) return;
    var idx = Number(btn.getAttribute('data-fm-remove-reserve'));
    state.reserves.splice(idx, 1);
    if (state.captainKey.indexOf('reserve:') === 0) state.captainKey = '';
    renderReserves();
    afterChange();
  }

  function onControlChange(event) {
    var el = event.target;
    if (!el || !el.matches) return;
    var ctx = editorContext(el);
    if (!ctx) return;

    if (el.matches('[data-fm-source]')) {
      var value = el.value;
      if (!value) {
        setPlayer(ctx.kind, ctx.index, null);
      } else if (value.indexOf('oc:') === 0) {
        var oc = ocBySlug(value.slice(3));
        setPlayer(ctx.kind, ctx.index, {
          source: 'oc',
          oc: value.slice(3),
          name: oc ? oc.name : value.slice(3),
          image: oc ? oc.portrait : '',
          href: oc ? oc.href : '',
          position: oc ? oc.position : '',
          element: oc ? oc.element : '',
        });
      } else {
        var existing = playerFor(ctx.kind, ctx.index);
        setPlayer(ctx.kind, ctx.index, {
          source: 'custom',
          oc: '',
          name: existing && existing.source === 'custom' ? existing.name : '',
          image: '',
          href: '',
          position: existing && existing.source === 'custom' ? existing.position : '',
          element: existing && existing.source === 'custom' ? existing.element : '',
          blob: existing && existing.source === 'custom' ? existing.blob : null,
          ext: existing && existing.source === 'custom' ? existing.ext : '',
          url: existing && existing.source === 'custom' ? existing.url : '',
        });
      }
      afterChange({ kind: ctx.kind, index: ctx.index });
      return;
    }

    var player = playerFor(ctx.kind, ctx.index);
    if (el.matches('[data-fm-name]')) {
      if (!player) return;
      player.name = el.value;
      syncCaptainOptions();
      renderPreview();
      return;
    }
    if (el.matches('[data-fm-position]')) {
      if (!player) return;
      var other = ctx.box.querySelector('[data-fm-position-other]');
      if (el.value === '__other') {
        if (other) other.hidden = false;
        player.position = other ? other.value.replace(/\s+/g, ' ').trim() : '';
      } else {
        if (other) {
          other.hidden = true;
          other.value = '';
        }
        player.position = el.value;
      }
      renderPreview();
      return;
    }
    if (el.matches('[data-fm-element]')) {
      if (!player) return;
      var otherEl = ctx.box.querySelector('[data-fm-element-other]');
      if (el.value === '__other') {
        if (otherEl) otherEl.hidden = false;
        player.element = otherEl ? otherEl.value.replace(/\s+/g, ' ').trim() : '';
      } else {
        if (otherEl) {
          otherEl.hidden = true;
          otherEl.value = '';
        }
        player.element = el.value;
      }
      renderPreview();
      return;
    }
    if (el.matches('[data-fm-photo]')) {
      if (!player) return;
      var file = el.files && el.files[0];
      if (!file) return;
      if (!/^image\//.test(file.type)) {
        setMsg('That file is not an image. Pick a JPG, PNG, WebP, or GIF.', true);
        el.value = '';
        return;
      }
      setMsg('preparing photo…', false);
      prepareFile(file)
        .then(function (out) {
          if (player.url) {
            try {
              URL.revokeObjectURL(player.url);
            } catch (error) {}
          }
          player.blob = out.blob;
          player.ext = out.ext;
          player.url = URL.createObjectURL(out.blob);
          player.image = '';
          setMsg('', false);
          renderEditor(ctx.kind, ctx.index);
          renderPreview();
        })
        .catch(function (error) {
          setMsg(error && error.message ? error.message : 'Could not read that image.', true);
          el.value = '';
        });
    }
  }

  function onControlInput(event) {
    var el = event.target;
    if (!el || !el.matches) return;
    var ctx = editorContext(el);
    if (!ctx) return;
    var player = playerFor(ctx.kind, ctx.index);
    if (!player) return;
    if (el.matches('[data-fm-name]')) {
      player.name = el.value;
      syncCaptainOptions();
      renderPreview();
    } else if (el.matches('[data-fm-position-other]')) {
      var posSelect = ctx.box.querySelector('[data-fm-position]');
      if (posSelect && posSelect.value === '__other') {
        player.position = el.value.replace(/\s+/g, ' ').trim();
        renderPreview();
      }
    } else if (el.matches('[data-fm-element-other]')) {
      var elSelect = ctx.box.querySelector('[data-fm-element]');
      if (elSelect && elSelect.value === '__other') {
        player.element = el.value.replace(/\s+/g, ' ').trim();
        renderPreview();
      }
    }
  }

  /* ---------- download image ---------- */

  function currentModel() {
    var shape = shapeFor(state.shapeId);
    var slotIndex = 0;
    var rows = shape.rows.map(function (row) {
      return row.map(function (slotLabel) {
        var i = slotIndex++;
        var p = state.slots[i] || {};
        return {
          slotLabel: slotLabel,
          name: p.name || '',
          image: playerImage(p),
          position: p.position || '',
          element: p.element || '',
          captain: state.captainKey === 'slot:' + i,
        };
      });
    });
    var reserves = [];
    state.reserves.forEach(function (p, i) {
      if (!p) return;
      reserves.push({
        slotLabel: 'SUB',
        name: p.name || '',
        image: playerImage(p),
        position: p.position || '',
        element: p.element || '',
        captain: state.captainKey === 'reserve:' + i,
      });
    });
    var coach = state.coach && (state.coach.name || playerImage(state.coach))
      ? { name: state.coach.name || 'coach', image: playerImage(state.coach) }
      : null;
    return { title: state.name.trim() || shape.id, rows: rows, reserves: reserves, coach: coach };
  }

  function loadImage(src) {
    return new Promise(function (resolve) {
      if (!src) {
        resolve(null);
        return;
      }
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

  function roundRect(ctx, x, y, w, h, r) {
    var rr = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + rr, y);
    ctx.arcTo(x + w, y, x + w, y + h, rr);
    ctx.arcTo(x + w, y + h, x, y + h, rr);
    ctx.arcTo(x, y + h, x, y, rr);
    ctx.arcTo(x, y, x + w, y, rr);
    ctx.closePath();
  }

  function ellipsize(ctx, text, maxW) {
    var value = String(text == null ? '' : text);
    if (ctx.measureText(value).width <= maxW) return value;
    while (value.length > 1 && ctx.measureText(value + '…').width > maxW) value = value.slice(0, -1);
    return value + '…';
  }

  function collectCardImages(card, srcs) {
    if (!card) return;
    if (card.image && !Object.prototype.hasOwnProperty.call(srcs, card.image)) srcs[card.image] = null;
    var pos = card.position ? optionFor(data.positions, card.position) : null;
    if (pos && pos.icon && !Object.prototype.hasOwnProperty.call(srcs, pos.icon)) srcs[pos.icon] = null;
    var el = card.element ? optionFor(data.elements, card.element) : null;
    if (el && el.icon && !Object.prototype.hasOwnProperty.call(srcs, el.icon)) srcs[el.icon] = null;
  }

  function drawCard(ctx, x, y, w, h, card, srcs) {
    ctx.save();
    roundRect(ctx, x, y, w, h, 8);
    ctx.clip();
    ctx.fillStyle = '#ffe11a';
    ctx.fillRect(x, y, w, h);
    var photo = card.image ? srcs[card.image] : null;
    if (photo) {
      var iw = photo.naturalWidth || photo.width || 1;
      var ih = photo.naturalHeight || photo.height || 1;
      var side = Math.min(iw, ih);
      var sx = (iw - side) / 2;
      var sy = (ih - side) / 2;
      ctx.drawImage(photo, sx, sy, side, side, x, y, w, w);
    } else {
      ctx.fillStyle = '#ffe11a';
      ctx.fillRect(x, y, w, w);
      ctx.fillStyle = '#8a6d00';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      var fallback = card.name ? String(card.name).slice(0, 1).toUpperCase() : card.slotLabel || '?';
      ctx.font = '700 ' + (card.name ? Math.round(w * 0.34) : Math.max(11, Math.round(w * 0.19))) + 'px "Lexend", "Funnel Sans", sans-serif';
      ctx.fillText(fallback, x + w / 2, y + w / 2);
    }
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(x, y + w, w, h - w);
    ctx.restore();

    var plateTop = y + w;
    var plateH = h - w;
    var nameFont = Math.max(10, Math.round(w * 0.125));
    ctx.font = '700 ' + nameFont + 'px "Funnel Sans", "Segoe UI", sans-serif';
    var items = [];
    var pos = card.position ? optionFor(data.positions, card.position) : null;
    if (card.position) items.push({ icon: pos ? pos.icon : '', text: card.position });
    var el = card.element ? optionFor(data.elements, card.element) : null;
    if (card.element) items.push({ icon: el ? el.icon : '', text: card.element });
    var hasMeta = items.length > 0;
    var nameY = hasMeta ? plateTop + 13 : plateTop + plateH / 2;
    var maxW = w - 10;
    var starText = card.captain ? ' ★' : '';
    var starW = card.captain ? ctx.measureText(starText).width : 0;
    var nameText = ellipsize(ctx, card.name || card.slotLabel || '', Math.max(10, maxW - starW));
    var nameW = ctx.measureText(nameText).width;
    var startX = x + (w - (nameW + starW)) / 2;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = card.name ? '#1f2733' : '#8a6d00';
    ctx.fillText(nameText, startX, nameY);
    if (card.captain) {
      ctx.fillStyle = '#d99a00';
      ctx.fillText(starText, startX + nameW, nameY);
    }
    if (hasMeta) {
      ctx.font = '500 9px "Funnel Sans", "Segoe UI", sans-serif';
      var metaY = plateTop + 29;
      var iconSize = 12;
      var gap = 6;
      var widths = items.map(function (item) {
        var textW = ctx.measureText(item.text).width;
        var labelW = Math.min(textW, w - 20);
        return (item.icon ? iconSize + 2 : 0) + labelW;
      });
      var totalW = widths.reduce(function (a, b) { return a + b; }, 0) + gap * (items.length - 1);
      var mx = x + Math.max(3, (w - totalW) / 2);
      items.forEach(function (item, index) {
        var icon = item.icon ? srcs[item.icon] : null;
        if (item.icon) {
          if (icon) ctx.drawImage(icon, mx, metaY - iconSize / 2, iconSize, iconSize);
          mx += iconSize + 2;
        }
        ctx.fillStyle = '#4b5563';
        ctx.textAlign = 'left';
        ctx.textBaseline = 'middle';
        var label = ellipsize(ctx, item.text, w - 20);
        ctx.fillText(label, mx, metaY);
        mx += widths[index] - (item.icon ? iconSize + 2 : 0) + gap;
      });
    }
  }

  function drawPill(ctx, text, cx, cy, fill, color, borderColor) {
    ctx.font = '700 11px "Gabarito", "Funnel Sans", sans-serif';
    var label = String(text || '').toUpperCase();
    var tw = ctx.measureText(label).width;
    var w = tw + 30;
    var h = 22;
    ctx.save();
    roundRect(ctx, cx - w / 2, cy - h / 2, w, h, 11);
    ctx.fillStyle = fill;
    ctx.fill();
    if (borderColor) {
      ctx.lineWidth = 2;
      ctx.strokeStyle = borderColor;
      ctx.stroke();
    }
    ctx.fillStyle = color;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(label, cx, cy + 0.5);
    ctx.restore();
  }

  function renderFormationCanvas(model, srcs) {
    var W = 760;
    var PAD = 28;
    var rows = model.rows || [];
    var maxCount = 1;
    rows.forEach(function (row) {
      maxCount = Math.max(maxCount, row.length);
    });
    var cardW = Math.round(Math.min(112, (W - PAD * 2 - 26 - 10 * (maxCount - 1)) / maxCount));
    var cardH = cardW + 42;
    var rowGap = 16;
    var pitchPad = 22;
    var pitchH = pitchPad * 2 + rows.length * cardH + Math.max(0, rows.length - 1) * rowGap;
    var titleH = model.title ? 50 : 10;
    var reserveCards = (model.reserves || []).filter(function (c) {
      return c && (c.name || c.image);
    });
    var resCardW = Math.min(cardW, 92);
    var resCardH = resCardW + 42;
    var resRows = reserveCards.length ? Math.ceil(reserveCards.length / 5) : 0;
    var reservesH = reserveCards.length ? 26 + resRows * (resCardH + 10) : 0;
    var coach = model.coach && (model.coach.name || model.coach.image) ? model.coach : null;
    var coachH = coach ? 44 + cardH : 0;
    var pitchY = PAD + titleH;
    var reservesY = pitchY + pitchH + 26;
    var coachY = reservesY + (reserveCards.length ? reservesH : -26) + 28;
    var H = Math.ceil(coachY + (coach ? coachH : 0) + PAD);
    var scale = 2;
    var canvas = document.createElement('canvas');
    canvas.width = W * scale;
    canvas.height = H * scale;
    var ctx = canvas.getContext('2d');
    ctx.scale(scale, scale);

    ctx.fillStyle = '#4fb356';
    ctx.fillRect(0, 0, W, H);
    for (var sy = 0; sy < H; sy += 108) {
      ctx.fillStyle = 'rgba(255, 255, 255, 0.06)';
      ctx.fillRect(0, sy, W, 54);
    }
    if (model.title) {
      ctx.fillStyle = '#ffffff';
      ctx.font = '700 25px "Lexend", "Funnel Sans", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(ellipsize(ctx, model.title, W - PAD * 2), W / 2, PAD + 20);
    }

    var pitchX = PAD;
    var pitchW = W - PAD * 2;
    ctx.save();
    roundRect(ctx, pitchX, pitchY, pitchW, pitchH, 16);
    ctx.clip();
    ctx.fillStyle = '#48ad4f';
    ctx.fillRect(pitchX, pitchY, pitchW, pitchH);
    for (var py = pitchY; py < pitchY + pitchH; py += 88) {
      ctx.fillStyle = 'rgba(255, 255, 255, 0.06)';
      ctx.fillRect(pitchX, py, pitchW, 44);
      ctx.fillStyle = 'rgba(0, 0, 0, 0.04)';
      ctx.fillRect(pitchX, py + 44, pitchW, 44);
    }
    ctx.strokeStyle = 'rgba(19, 64, 24, 0.35)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(pitchX, pitchY + pitchH / 2);
    ctx.lineTo(pitchX + pitchW, pitchY + pitchH / 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(W / 2, pitchY + pitchH / 2, 45, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
    roundRect(ctx, pitchX, pitchY, pitchW, pitchH, 16);
    ctx.strokeStyle = '#2f7d36';
    ctx.lineWidth = 3;
    ctx.stroke();

    rows.forEach(function (row, r) {
      var count = row.length;
      var rowW = count * cardW + (count - 1) * 10;
      var startX = (W - rowW) / 2;
      var cy = pitchY + pitchPad + r * (cardH + rowGap);
      row.forEach(function (card, c) {
        drawCard(ctx, startX + c * (cardW + 10), cy, cardW, cardH, card, srcs);
      });
    });

    if (reserveCards.length) {
      roundRect(ctx, PAD, reservesY, W - PAD * 2, reservesH, 14);
      ctx.fillStyle = '#2f7d36';
      ctx.fill();
      drawPill(ctx, 'reserves', W / 2, reservesY, '#1f4f25', '#ffffff');
      reserveCards.forEach(function (card, index) {
        var line = Math.floor(index / 5);
        var inLine = index % 5;
        var lineCount = Math.min(5, reserveCards.length - line * 5);
        var lineW = lineCount * resCardW + (lineCount - 1) * 10;
        var lineX = (W - lineW) / 2;
        var cxp = lineX + inLine * (resCardW + 10);
        var cyp = reservesY + 28 + line * (resCardH + 10);
        drawCard(ctx, cxp, cyp, resCardW, resCardH, card, srcs);
      });
    }

    if (coach) {
      var coachPanelW = 380;
      var coachX = (W - coachPanelW) / 2;
      roundRect(ctx, coachX, coachY, coachPanelW, coachH, 14);
      ctx.fillStyle = '#2f7d36';
      ctx.fill();
      drawPill(ctx, 'manager', W / 2, coachY, '#ffffff', '#a86f00', '#e0a100');
      drawCard(ctx, W / 2 - cardW / 2, coachY + 24, cardW, cardH, {
        slotLabel: 'COACH',
        name: coach.name || '',
        image: coach.image || '',
        position: 'Coach',
        element: '',
        captain: false,
      }, srcs);
    }

    return new Promise(function (resolve, reject) {
      if (!canvas.toBlob) {
        reject(new Error('This browser cannot make the image.'));
        return;
      }
      canvas.toBlob(function (blob) {
        if (!blob) {
          reject(new Error('Could not make the image.'));
          return;
        }
        resolve(blob);
      }, 'image/png');
    });
  }

  function drawFormationImage(model) {
    var srcs = {};
    (model.rows || []).forEach(function (row) {
      row.forEach(function (card) {
        collectCardImages(card, srcs);
      });
    });
    (model.reserves || []).forEach(function (card) {
      collectCardImages(card, srcs);
    });
    if (model.coach) collectCardImages(model.coach, srcs);
    var keys = Object.keys(srcs);
    return Promise.all(
      keys.map(function (src) {
        return loadImage(src).then(function (img) {
          srcs[src] = img;
        });
      })
    ).then(function () {
      return renderFormationCanvas(model, srcs);
    });
  }

  function downloadModel(model) {
    return drawFormationImage(model).then(function (blob) {
      var url = URL.createObjectURL(blob);
      var link = document.createElement('a');
      link.href = url;
      link.download = (slugify(model.title) || 'formation') + '.png';
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      setTimeout(function () {
        try {
          URL.revokeObjectURL(url);
        } catch (error) {}
      }, 4000);
    });
  }

  function hookSavedDownloads() {
    Array.prototype.forEach.call(document.querySelectorAll('.fm-saved'), function (article) {
      var btn = article.querySelector('[data-fm-download-saved]');
      var modelEl = article.querySelector('[data-fm-saved-model]');
      if (!btn || !modelEl) return;
      btn.addEventListener('click', function () {
        if (btn.disabled) return;
        var model;
        try {
          model = JSON.parse(modelEl.textContent || '{}');
        } catch (error) {
          setMsg('Could not read this formation.', true);
          return;
        }
        var oldLabel = btn.textContent;
        btn.disabled = true;
        btn.textContent = 'making image…';
        downloadModel(model)
          .then(function () {
            btn.disabled = false;
            btn.textContent = oldLabel;
          })
          .catch(function (error) {
            btn.disabled = false;
            btn.textContent = oldLabel;
            setMsg(error && error.message ? error.message : 'Could not make the image.', true);
          });
      });
    });
  }

  /* ---------- browser history (last 3) ---------- */

  var HISTORY_KEY = 'zay-formation-history';
  var HISTORY_LIMIT = 3;

  function readHistory() {
    try {
      var raw = localStorage.getItem(HISTORY_KEY);
      var list = raw ? JSON.parse(raw) : [];
      return Array.isArray(list)
        ? list.filter(function (entry) {
            return entry && typeof entry === 'object';
          }).slice(0, HISTORY_LIMIT)
        : [];
    } catch (error) {
      return [];
    }
  }

  function writeHistory(list) {
    var trimmed = list.slice(0, HISTORY_LIMIT);
    try {
      if (trimmed.length) localStorage.setItem(HISTORY_KEY, JSON.stringify(trimmed));
      else localStorage.removeItem(HISTORY_KEY);
    } catch (error) {
      try {
        if (trimmed.length > 1) localStorage.setItem(HISTORY_KEY, JSON.stringify(trimmed.slice(0, 1)));
      } catch (error2) {}
    }
  }

  function historySignature(entry) {
    var card = function (p) {
      return p ? [p.source || '', p.oc || '', p.name || '', p.position || '', p.element || ''] : null;
    };
    return JSON.stringify([
      entry.shape || '',
      entry.name || '',
      entry.captainKey || '',
      (entry.slots || []).map(card),
      (entry.reserves || []).map(card),
      entry.coach ? [entry.coach.source || '', entry.coach.oc || '', entry.coach.name || ''] : null,
    ]);
  }

  function dataUrlThumb(blob) {
    return new Promise(function (resolve) {
      var url = URL.createObjectURL(blob);
      var img = new Image();
      img.onload = function () {
        var max = 160;
        var w = img.naturalWidth || 1;
        var h = img.naturalHeight || 1;
        var scale = Math.min(1, max / Math.max(w, h));
        var cw = Math.max(1, Math.round(w * scale));
        var ch = Math.max(1, Math.round(h * scale));
        var canvas = document.createElement('canvas');
        canvas.width = cw;
        canvas.height = ch;
        var ctx = canvas.getContext('2d');
        ctx.fillStyle = '#ffe11a';
        ctx.fillRect(0, 0, cw, ch);
        ctx.drawImage(img, 0, 0, cw, ch);
        URL.revokeObjectURL(url);
        try {
          resolve(canvas.toDataURL('image/jpeg', 0.72));
        } catch (error) {
          resolve('');
        }
      };
      img.onerror = function () {
        URL.revokeObjectURL(url);
        resolve('');
      };
      img.src = url;
    });
  }

  function historyPlayer(player) {
    if (!player) return Promise.resolve(null);
    if (player.source === 'oc') {
      return Promise.resolve({
        source: 'oc',
        oc: player.oc || '',
        name: player.name || '',
        image: player.image || '',
        href: player.href || '',
        position: player.position || '',
        element: player.element || '',
      });
    }
    var base = {
      source: 'custom',
      oc: '',
      name: player.name || '',
      image: player.image || '',
      href: '',
      position: player.position || '',
      element: player.element || '',
    };
    if (player.blob) {
      return dataUrlThumb(player.blob).then(function (thumb) {
        if (thumb) base.image = thumb;
        return base;
      });
    }
    if (player.url && player.url.indexOf('data:') === 0) base.image = player.url;
    else if (player.image && player.image.indexOf('data:') !== 0 && player.image.indexOf('blob:') !== 0) base.image = player.image;
    else base.image = '';
    return Promise.resolve(base);
  }

  function serializeState() {
    var slots = state.slots.map(historyPlayer);
    var reserves = state.reserves.map(historyPlayer);
    return Promise.all(slots.concat(reserves, [historyPlayer(state.coach)])).then(function (players) {
      var total = state.slots.length;
      return {
        shape: state.shapeId,
        name: state.name,
        captainKey: state.captainKey,
        slots: players.slice(0, total),
        reserves: players.slice(total, total + reserves.length),
        coach: players[players.length - 1],
        savedAt: Date.now(),
      };
    });
  }

  function parseHistoryPlayer(entry) {
    if (!entry || typeof entry !== 'object') return null;
    if (entry.source === 'oc') {
      return {
        source: 'oc',
        oc: entry.oc || '',
        name: entry.name || '',
        image: entry.image || '',
        href: entry.href || '',
        position: entry.position || '',
        element: entry.element || '',
      };
    }
    var img = typeof entry.image === 'string' ? entry.image : '';
    var isData = img.indexOf('data:') === 0;
    return {
      source: 'custom',
      oc: '',
      name: entry.name || '',
      image: isData ? '' : img,
      url: isData ? img : '',
      href: '',
      position: entry.position || '',
      element: entry.element || '',
      blob: null,
      ext: '',
    };
  }

  function syncControlsFromState() {
    var shapeSelect = controlsEl.querySelector('#fm-shape');
    var nameInput = controlsEl.querySelector('#fm-name');
    if (shapeSelect) {
      shapeSelect.value = state.shapeId;
      if (window.zayRefreshPicker) window.zayRefreshPicker(shapeSelect);
    }
    if (nameInput) nameInput.value = state.name;
    renderSlots();
    renderCoach();
    renderReserves();
    syncCaptainOptions();
    renderPreview();
  }

  function loadHistoryEntry(index) {
    var list = readHistory();
    var entry = list[index];
    if (!entry) return;
    state.shapeId = shapeFor(entry.shape).id;
    state.name = typeof entry.name === 'string' ? entry.name : '';
    state.captainKey = typeof entry.captainKey === 'string' ? entry.captainKey : '';
    var total = shapeSlots(shapeFor(state.shapeId)).length;
    var slots = [];
    for (var i = 0; i < total; i++) slots.push(parseHistoryPlayer((entry.slots || [])[i]));
    state.slots = slots;
    state.reserves = Array.isArray(entry.reserves) ? entry.reserves.map(parseHistoryPlayer) : [];
    state.coach = parseHistoryPlayer(entry.coach);
    syncControlsFromState();
    setMsg('loaded from formation history.', false);
  }

  function formatHistoryTime(ts) {
    var d = new Date(Number(ts) || Date.now());
    if (isNaN(d.getTime())) return '';
    return d.toLocaleDateString(undefined, { month: 'short', day: 'numeric' }) + ' ' + d.toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' });
  }

  var historyWrap = root.querySelector('[data-fm-history]');
  var historyList = root.querySelector('[data-fm-history-list]');

  function renderHistory() {
    if (!historyWrap || !historyList) return;
    var list = readHistory();
    historyWrap.hidden = !list.length;
    historyList.innerHTML = '';
    list.forEach(function (entry, index) {
      var li = document.createElement('li');
      li.className = 'fm-history-item';
      var info = document.createElement('span');
      info.className = 'fm-history-info';
      var title = document.createElement('strong');
      title.textContent = String(entry.name || '').trim() || entry.shape || 'formation';
      info.appendChild(title);
      var meta = document.createElement('span');
      meta.className = 'compose-hint';
      meta.textContent = (entry.shape || '') + ' · ' + formatHistoryTime(entry.savedAt);
      info.appendChild(meta);
      li.appendChild(info);
      var loadBtn = document.createElement('button');
      loadBtn.type = 'button';
      loadBtn.className = 'btn btn-ghost btn-small';
      loadBtn.textContent = 'load';
      loadBtn.setAttribute('data-fm-history-load', String(index));
      li.appendChild(loadBtn);
      historyList.appendChild(li);
    });
  }

  function addToHistory() {
    return serializeState()
      .then(function (entry) {
        var list = readHistory();
        var sig = historySignature(entry);
        list = list.filter(function (item) {
          return historySignature(item) !== sig;
        });
        list.unshift(entry);
        writeHistory(list);
        renderHistory();
      })
      .catch(function () {});
  }

  function initHistory() {
    renderHistory();
    if (!historyWrap) return;
    historyWrap.addEventListener('click', function (event) {
      var loadBtn = event.target && event.target.closest ? event.target.closest('[data-fm-history-load]') : null;
      if (loadBtn) {
        loadHistoryEntry(Number(loadBtn.getAttribute('data-fm-history-load')));
        return;
      }
      if (event.target && event.target.closest && event.target.closest('[data-fm-history-clear]')) {
        try {
          localStorage.removeItem(HISTORY_KEY);
        } catch (error) {}
        renderHistory();
        setMsg('formation history cleared.', false);
      }
    });
  }

  /* ---------- save ---------- */

  function setMsg(text, isError) {
    if (!msgEl) return;
    msgEl.textContent = text || '';
    msgEl.className = 'compose-hint' + (isError ? ' is-error' : text ? ' is-ok' : '');
  }

  function syncSavedClearButton() {
    if (clearSavedBtn) clearSavedBtn.hidden = !getStored(TOKEN_KEY);
  }

  function syncSaveButton() {
    var token = getStored(TOKEN_KEY);
    if (saveBtn) saveBtn.hidden = !token;
    syncSavedClearButton();
    if (!token) setMsg('Connect on the compose page to save a formation to the site.', false);
  }

  function prepareFile(file) {
    return new Promise(function (resolve, reject) {
      var url = URL.createObjectURL(file);
      var img = new Image();
      img.onload = function () {
        var max = 800;
        var w = img.naturalWidth || 1;
        var h = img.naturalHeight || 1;
        var scale = Math.min(1, max / Math.max(w, h));
        var cw = Math.max(1, Math.round(w * scale));
        var ch = Math.max(1, Math.round(h * scale));
        var canvas = document.createElement('canvas');
        canvas.width = cw;
        canvas.height = ch;
        canvas.getContext('2d').drawImage(img, 0, 0, cw, ch);
        URL.revokeObjectURL(url);
        var ext = file.type === 'image/png' ? 'png' : 'jpg';
        var mime = ext === 'png' ? 'image/png' : 'image/jpeg';
        canvas.toBlob(
          function (blob) {
            if (!blob) {
              reject(new Error('Could not read that image. Try another file.'));
              return;
            }
            resolve({ blob: blob, ext: ext });
          },
          mime,
          0.9
        );
      };
      img.onerror = function () {
        URL.revokeObjectURL(url);
        reject(new Error('Could not read that image. Try another file.'));
      };
      img.src = url;
    });
  }

  function blobToBase64(blob) {
    return new Promise(function (resolve, reject) {
      var reader = new FileReader();
      reader.onload = function () {
        var result = String(reader.result || '');
        var comma = result.indexOf(',');
        resolve(comma === -1 ? result : result.slice(comma + 1));
      };
      reader.onerror = function () {
        reject(new Error('Could not read the image file.'));
      };
      reader.readAsDataURL(blob);
    });
  }

  function utf8ToBase64(text) {
    var bytes = new TextEncoder().encode(String(text));
    var binary = '';
    for (var i = 0; i < bytes.length; i++) binary += String.fromCharCode(bytes[i]);
    return btoa(binary);
  }

  function api(path, options) {
    var token = getStored(TOKEN_KEY);
    var headers = {
      Accept: 'application/vnd.github+json',
      'X-GitHub-Api-Version': '2022-11-28',
      Authorization: 'Bearer ' + token,
    };
    if (options && options.body) headers['Content-Type'] = 'application/json';
    return fetch('https://api.github.com' + path, {
      method: (options && options.method) || 'GET',
      headers: headers,
      body: options && options.body ? JSON.stringify(options.body) : undefined,
    });
  }

  function ghError(res) {
    if (res.status === 401) return 'GitHub did not accept the token. Open the compose editor to reconnect.';
    if (res.status === 403) return 'GitHub refused the save (403). The token needs Contents read and write access.';
    if (res.status === 404) return 'Could not open ' + REPO + '. Check the token and repo access.';
    return 'GitHub answered ' + res.status + '. Try again.';
  }

  function fileExists(path) {
    return api('/repos/' + REPO + '/contents/' + encodeURI(path) + '?ref=' + encodeURIComponent(BRANCH)).then(function (res) {
      if (res.status === 404) return false;
      if (res.ok) return true;
      throw new Error(ghError(res));
    });
  }

  function uploadBlob(blob, path, message) {
    return blobToBase64(blob).then(function (content) {
      return api('/repos/' + REPO + '/contents/' + encodeURI(path), {
        method: 'PUT',
        body: { message: message, content: content, branch: BRANCH },
      }).then(function (res) {
        if (!res.ok) throw new Error(ghError(res));
      });
    });
  }

  function putText(path, text, message) {
    return api('/repos/' + REPO + '/contents/' + encodeURI(path), {
      method: 'PUT',
      body: { message: message, content: utf8ToBase64(text), branch: BRANCH },
    }).then(function (res) {
      if (!res.ok) throw new Error(ghError(res));
    });
  }

  function saveFormation() {
    if (state.saving) return;
    if (state.teamSaveBlocked) return;
    state.saving = true;
    if (saveBtn) saveBtn.disabled = true;
    setMsg('saving formation…', false);
    var title = state.name.trim() || state.shapeId;
    var base = slugify(state.name.trim() || state.shapeId) || 'formation';
    var chosen = '';
    var fileCounter = 0;

    function chooseSlug(attempt) {
      var candidate = attempt === 1 ? base : base + '-' + attempt;
      return fileExists('content/formations/' + candidate + '.json').then(function (found) {
        if (found) return chooseSlug(attempt + 1);
        chosen = candidate;
      });
    }

    function ensurePlayerBlob(player) {
      if (!player || player.source !== 'custom' || player.blob) return Promise.resolve();
      var src = player.url && player.url.indexOf('data:') === 0 ? player.url : player.image && player.image.indexOf('data:') === 0 ? player.image : '';
      if (!src) return Promise.resolve();
      return fetch(src)
        .then(function (res) {
          return res.blob();
        })
        .then(function (blob) {
          player.blob = blob;
          player.ext = 'jpg';
        });
    }

    function uploadPlayerPhoto(player) {
      if (!player || player.source !== 'custom') return Promise.resolve(player ? player.image || '' : '');
      return ensurePlayerBlob(player).then(function () {
        if (!player.blob) return player.image || '';
        var ext = player.ext || 'jpg';
        var path = 'assets/images/formation-' + chosen + '-' + (fileCounter + 1) + '.' + ext;
        fileCounter++;
        return uploadBlob(player.blob, path, 'Add formation photo for ' + title).then(function () {
          return '/' + path;
        });
      });
    }

    function cleanPlayer(player) {
      if (!player) return null;
      var has = player.name || playerImage(player);
      if (!has) return null;
      return {
        name: player.name || '',
        oc: player.source === 'oc' ? player.oc || '' : '',
        image: player.image || '',
        position: player.position || '',
        element: player.element || '',
      };
    }

    var payload = {
      name: state.name.trim(),
      shape: state.shapeId,
      captain: captainName(),
      coach: null,
      players: [],
      reserves: [],
    };

    chooseSlug(1)
      .then(function () {
        var chain = Promise.resolve();
        state.slots.forEach(function (player, index) {
          chain = chain.then(function () {
            if (!player) return null;
            return uploadPlayerPhoto(player).then(function (path) {
              markUploaded(player, path);
              payload.players[index] = cleanPlayer(player);
            });
          });
        });
        state.reserves.forEach(function (player, index) {
          chain = chain.then(function () {
            if (!player) return null;
            return uploadPlayerPhoto(player).then(function (path) {
              markUploaded(player, path);
              payload.reserves[index] = cleanPlayer(player);
            });
          });
        });
        chain = chain.then(function () {
          if (!state.coach) return null;
          return uploadPlayerPhoto(state.coach).then(function (path) {
            markUploaded(state.coach, path);
            payload.coach = cleanPlayer(state.coach);
          });
        });
        return chain;
      })
      .then(function () {
        var total = shapeSlots(shapeFor(state.shapeId)).length;
        var players = [];
        for (var i = 0; i < total; i++) players.push(payload.players[i] || null);
        payload.players = players;
        payload.reserves = payload.reserves.filter(Boolean);
        return putText('content/formations/' + chosen + '.json', JSON.stringify(payload, null, 2) + '\n', 'Add formation: ' + title);
      })
      .then(function () {
        state.saving = false;
        if (saveBtn) saveBtn.disabled = false;
        setMsg('formation saved! the formations page updates in about a minute.', false);
        if (msgEl) {
          msgEl.innerHTML =
            'formation saved! the formations page updates in about a minute. <a class="text-link" href="/formations/">open formations</a>';
        }
        addToHistory();
      })
      .catch(function (error) {
        state.saving = false;
        if (saveBtn) saveBtn.disabled = false;
        setMsg(error && error.message ? error.message : 'Something went wrong. Try again.', true);
      });
  }

  /* ---------- clear all saved formations ---------- */

  function resetClearSaved() {
    clearSavedArmed = false;
    if (!clearSavedBtn) return;
    clearSavedBtn.classList.remove('is-armed');
    clearSavedBtn.disabled = false;
    clearSavedBtn.textContent = 'clear all saved formations';
  }

  function listGithubDir(path) {
    return api('/repos/' + REPO + '/contents/' + encodeURI(path) + '?ref=' + encodeURIComponent(BRANCH)).then(
      function (res) {
        if (res.status === 404) return [];
        if (!res.ok) throw new Error(ghError(res));
        return res.json().then(function (data) {
          return Array.isArray(data)
            ? data.filter(function (entry) {
                return entry && entry.type === 'file';
              })
            : [];
        });
      }
    );
  }

  function deleteGithubFile(path, sha, message) {
    return api('/repos/' + REPO + '/contents/' + encodeURI(path), {
      method: 'DELETE',
      body: { message: message, sha: sha, branch: BRANCH },
    }).then(function (res) {
      if (res.status === 404) return;
      if (!res.ok) throw new Error(ghError(res));
    });
  }

  function clearAllSavedFormations() {
    if (clearingSaved) return;
    if (!clearSavedArmed) {
      clearSavedArmed = true;
      if (clearSavedBtn) {
        clearSavedBtn.classList.add('is-armed');
        clearSavedBtn.textContent = 'confirm clear all';
      }
      setMsg(
        'Press "confirm clear all" again to delete every saved formation and its uploaded photos. This cannot be undone from this page.',
        false
      );
      return;
    }
    clearingSaved = true;
    clearSavedArmed = false;
    if (clearSavedBtn) {
      clearSavedBtn.disabled = true;
      clearSavedBtn.textContent = 'clearing…';
    }
    setMsg('clearing saved formations…', false);
    listGithubDir('content/formations')
      .then(function (entries) {
        var files = entries.filter(function (entry) {
          return /\.json$/i.test(entry.name);
        });
        if (!files.length) return { count: 0 };
        var slugs = files.map(function (entry) {
          return String(entry.name)
            .replace(/\.json$/i, '')
            .toLowerCase();
        });
        return listGithubDir('assets/images')
          .catch(function () {
            return [];
          })
          .then(function (images) {
            var photos = images.filter(function (entry) {
              var base = String(entry.name || '').toLowerCase();
              if (base.indexOf('formation-') !== 0) return false;
              return slugs.some(function (slug) {
                return base.indexOf('formation-' + slug + '-') === 0;
              });
            });
            var jobs = [];
            files.forEach(function (entry) {
              jobs.push({
                path: entry.path,
                sha: entry.sha,
                message: 'Delete formation: ' + entry.name.replace(/\.json$/i, ''),
              });
            });
            photos.forEach(function (entry) {
              jobs.push({
                path: entry.path,
                sha: entry.sha,
                message: 'Delete formation photo: ' + entry.name,
              });
            });
            return jobs
              .reduce(function (chain, job) {
                return chain.then(function () {
                  return deleteGithubFile(job.path, job.sha, job.message);
                });
              }, Promise.resolve())
              .then(function () {
                return { count: files.length };
              });
          });
      })
      .then(function (result) {
        clearingSaved = false;
        resetClearSaved();
        if (!result.count) {
          setMsg('no saved formations to clear.', false);
          return;
        }
        if (savedListEl) {
          var count = savedListEl.querySelector('.section-count');
          if (count) count.textContent = '0';
          var grid = savedListEl.querySelector('.fm-saved-grid');
          if (grid) {
            var empty = document.createElement('p');
            empty.className = 'empty-note';
            empty.textContent = 'no formations yet. build one above and save it.';
            grid.parentNode.replaceChild(empty, grid);
          }
        }
        if (clearSavedBtn) clearSavedBtn.hidden = true;
        if (msgEl) {
          msgEl.innerHTML =
            'all saved formations cleared! the page updates in about a minute. <a class="text-link" href="/formations/">open formations</a>';
        }
      })
      .catch(function (error) {
        clearingSaved = false;
        resetClearSaved();
        setMsg(error && error.message ? error.message : 'Could not clear saved formations. Try again.', true);
      });
  }

  renderControls();
  renderSlots();
  renderCoach();
  renderReserves();
  syncCaptainOptions();
  renderPreview();
  syncSaveButton();
  if (saveBtn) saveBtn.addEventListener('click', saveFormation);
  if (clearSavedBtn) clearSavedBtn.addEventListener('click', clearAllSavedFormations);

  var downloadBtn = root.querySelector('[data-fm-download]');
  if (downloadBtn) {
    downloadBtn.addEventListener('click', function () {
      if (downloadBtn.disabled) return;
      var oldLabel = downloadBtn.textContent;
      downloadBtn.disabled = true;
      downloadBtn.textContent = 'making image…';
      setMsg('making image…', false);
      downloadModel(currentModel())
        .then(function () {
          downloadBtn.disabled = false;
          downloadBtn.textContent = oldLabel;
          setMsg('image downloaded.', false);
          addToHistory();
        })
        .catch(function (error) {
          downloadBtn.disabled = false;
          downloadBtn.textContent = oldLabel;
          setMsg(error && error.message ? error.message : 'Could not make the image.', true);
        });
    });
  }
  hookSavedDownloads();
  initHistory();
})();
