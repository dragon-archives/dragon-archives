// Fake chat maker on /chart/chat/.
// iMessage-style builder: edit on the left, live iPhone preview on the right,
// click a bubble to edit it, then download only the phone screen as a 2x PNG.

(function () {
  'use strict';

  var root = document.querySelector('[data-chat-builder]');
  if (!root) return;

  var data = { ocs: [] };
  try {
    var raw = (document.getElementById('chat-data') || {}).textContent || '{}';
    var parsed = JSON.parse(raw);
    if (parsed && Array.isArray(parsed.ocs)) data.ocs = parsed.ocs;
  } catch (error) {}

  var controlsEl = root.querySelector('[data-chat-controls]');
  var previewEl = root.querySelector('[data-chat-preview]');
  var inspectorEl = root.querySelector('[data-chat-inspector]');
  var msgEl = root.querySelector('[data-chat-msg]');
  var downloadBtn = root.querySelector('[data-chat-download]');
  var historyWrap = root.querySelector('[data-chat-history]');
  var historyList = root.querySelector('[data-chat-history-list]');

  var HISTORY_KEY = 'zay-chat-history';
  var MIN_EXPORT_H = 844;
  var MAX_EXPORT_H = 3000; // 6000 px tall at 2x export scale
  var HISTORY_LIMIT = 3;
  var MAX_PEOPLE = 16;
  var REACTIONS = [
    { id: 'heart', symbol: '❤️', label: 'heart' },
    { id: 'like', symbol: '👍', label: 'thumbs up' },
    { id: 'dislike', symbol: '👎', label: 'thumbs down' },
    { id: 'haha', symbol: 'HA HA', label: 'HA HA' },
    { id: 'emphasize', symbol: '‼️', label: 'exclamation' },
    { id: 'question', symbol: '❓', label: 'question' },
  ];
  var WAVE_BARS = [6, 10, 15, 9, 18, 12, 7, 14, 19, 10, 6, 13, 17, 9, 12, 7, 16, 11, 8, 14, 18, 10, 13, 8, 15, 9];

  var SIGNAL_SVG =
    '<svg viewBox="0 0 18 12" aria-hidden="true"><rect x="0" y="8" width="3" height="4" rx="1"/><rect x="5" y="6" width="3" height="6" rx="1"/><rect x="10" y="3.5" width="3" height="8.5" rx="1"/><rect x="15" y="1" width="3" height="11" rx="1"/></svg>';
  var WIFI_SVG =
    '<svg viewBox="0 0 18 12" aria-hidden="true"><path d="M1.4 4.2a10.8 10.8 0 0 1 15.2 0" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/><path d="M4.3 7.2a6.7 6.7 0 0 1 9.4 0" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/><circle cx="9" cy="10.3" r="1.4"/></svg>';
  var BACK_SVG =
    '<svg viewBox="0 0 12 22" aria-hidden="true"><path d="M10.2 1.8 2 11l8.2 9.2" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  var CHEVRON_SVG =
    '<svg viewBox="0 0 6 10" aria-hidden="true"><path d="m1 1 4 4-4 4" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  var VIDEO_SVG =
    '<svg viewBox="0 0 30 22" aria-hidden="true"><rect x="1.5" y="4" width="18" height="14" rx="4" fill="none" stroke="currentColor" stroke-width="2"/><path d="M20.5 9.2 27.5 5v12l-7-4.2" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/></svg>';
  var CAMERA_SVG =
    '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7.4h3.1L8.4 5.3h7.2l1.3 2.1H20a2 2 0 0 1 2 2v8.2a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2v-8.2a2 2 0 0 1 2-2Z"/><circle cx="12" cy="13.4" r="3.5" fill="var(--chat-screen)"/></svg>';
  var APPS_SVG =
    '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="10"/><path d="M7 16.5 11 7h2l4 9.5h-2.2l-.8-2H10l-.8 2H7Zm3.6-3.6h2.8L12 9.4l-1.4 3.5Z" fill="var(--chat-screen)"/></svg>';
  var WAVE_SVG =
    '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="11" fill="currentColor"/><g fill="var(--chat-screen)"><rect x="7" y="10" width="1.8" height="4" rx=".9"/><rect x="10" y="7.5" width="1.8" height="9" rx=".9"/><rect x="13" y="9" width="1.8" height="6" rx=".9"/><rect x="16" y="10.5" width="1.8" height="3" rx=".9"/></g></svg>';
  var PLAY_SVG =
    '<svg viewBox="0 0 12 14" aria-hidden="true"><path d="M1.5 1.4 10.5 7l-9 5.6Z" fill="currentColor"/></svg>';

  var state = {
    seq: 0,
    type: 'direct',
    phone: 'light',
    bubbles: 'blue',
    statusTime: '',
    battery: 82,
    showSignal: true,
    network: 'wifi',
    island: 'island',
    unread: '',
    chatName: '',
    headerPhoto: null,
    members: [],
    messages: [],
    customPerson: null,
    selectedId: null,
  };

  function esc(text) {
    return String(text == null ? '' : text)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function q(selector) {
    return controlsEl.querySelector(selector);
  }

  function setMsg(text, isError) {
    if (!msgEl) return;
    msgEl.textContent = text || '';
    msgEl.className = 'compose-hint chat-preview-msg' + (isError ? ' is-error' : text ? ' is-ok' : '');
  }

  function nextId(prefix) {
    state.seq += 1;
    return prefix + state.seq;
  }

  function clampBattery(value) {
    var n = parseInt(value, 10);
    if (!isFinite(n)) return 82;
    return Math.max(0, Math.min(100, n));
  }

  function batteryPercent() {
    return clampBattery(state.battery);
  }

  function statusTimeText() {
    return String(state.statusTime || '').trim() || '9:41';
  }

  function initialOf(name) {
    return String(name || '?')
      .trim()
      .slice(0, 1)
      .toUpperCase() || '?';
  }

  function reactionById(id) {
    for (var i = 0; i < REACTIONS.length; i++) {
      if (REACTIONS[i].id === id) return REACTIONS[i];
    }
    return null;
  }

  function memberById(id) {
    for (var i = 0; i < state.members.length; i++) {
      if (state.members[i].id === id) return state.members[i];
    }
    return null;
  }

  function memberIndex(id) {
    for (var i = 0; i < state.members.length; i++) {
      if (state.members[i].id === id) return i;
    }
    return -1;
  }

  function memberImageSrc(member) {
    if (!member) return '';
    return member.source === 'custom' ? member.url || member.image || '' : member.image || '';
  }

  function sideOfMemberAt(member, index) {
    if (member && (member.side === 'left' || member.side === 'right')) return member.side;
    return index >= 0 && index % 2 === 1 ? 'right' : 'left';
  }

  function sideOfMember(member) {
    if (!member) return 'left';
    return sideOfMemberAt(member, memberIndex(member.id));
  }

  function sideOfMessage(msg) {
    if (!msg) return 'left';
    if (msg.kind === 'typing') return 'left';
    var member = memberById(msg.senderId);
    return member ? sideOfMember(member) : 'left';
  }

  function memberNickname(member) {
    return member ? String(member.nickname || '').trim() : '';
  }

  function senderDisplayName(member) {
    if (!member) return '';
    var nickname = memberNickname(member);
    return state.type === 'group' && nickname ? nickname : member.name;
  }

  function findMessage(id) {
    for (var i = 0; i < state.messages.length; i++) {
      if (state.messages[i].id === id) return state.messages[i];
    }
    return null;
  }

  function photoSrc(msg) {
    return msg && msg.photo ? msg.photo.url || msg.photo.image || '' : '';
  }

  function isRenderable(msg) {
    if (!msg) return false;
    if (msg.kind === 'timestamp' || msg.kind === 'system') return !!String(msg.text || '').trim();
    if (msg.kind === 'typing') return true;
    if (msg.kind === 'photo') return !!(photoSrc(msg) || String(msg.text || '').trim());
    if (msg.kind === 'voice') return true;
    return String(msg.text || '').trim() !== '';
  }

  function visibleMessages() {
    return state.messages.filter(isRenderable);
  }

  function revokeIfBlob(url) {
    if (url && String(url).indexOf('blob:') === 0) {
      try {
        URL.revokeObjectURL(url);
      } catch (error) {}
    }
  }

  /* ---------- controls markup ---------- */

  function renderControls() {
    var ocOptions = data.ocs
      .map(function (oc) {
        return (
          '<option value="oc:' +
          esc(oc.slug) +
          '" data-portrait="' +
          esc(oc.portrait || '') +
          '">' +
          esc(oc.name) +
          '</option>'
        );
      })
      .join('');

    controlsEl.innerHTML =
      '<div class="chat-block">' +
      '<div class="chat-block-head"><span class="chat-block-title">chat setup</span><span class="chat-block-note">live preview updates as you edit</span></div>' +
      '<div class="chat-field chat-field--full"><span class="compose-label">chat type</span><div class="chat-segment" data-chat-type-group>' +
      '<button type="button" class="chat-seg-btn" data-chat-type="direct">1-on-1 chat</button>' +
      '<button type="button" class="chat-seg-btn" data-chat-type="group">group chat</button>' +
      '</div></div>' +
      '<div class="chat-field-grid">' +
      '<div class="chat-field"><span class="compose-label">theme</span><div class="chat-segment" data-chat-phone-group>' +
      '<button type="button" class="chat-seg-btn" data-chat-phone="light">light</button>' +
      '<button type="button" class="chat-seg-btn" data-chat-phone="dark">dark</button>' +
      '</div></div>' +
      '<div class="chat-field"><span class="compose-label">bubbles</span><div class="chat-segment" data-chat-bubbles-group>' +
      '<button type="button" class="chat-seg-btn" data-chat-bubbles="blue">iMessage</button>' +
      '<button type="button" class="chat-seg-btn" data-chat-bubbles="green">SMS</button>' +
      '</div></div>' +
      '<div class="chat-field"><label class="compose-label" for="chat-status-time">status time</label>' +
      '<input class="compose-input chat-input" id="chat-status-time" type="text" maxlength="8" placeholder="9:41" data-chat-status-time></div>' +
      '<div class="chat-field"><label class="compose-label" for="chat-battery">battery %</label>' +
      '<input class="compose-input chat-input" id="chat-battery" type="number" min="0" max="100" step="1" value="82" data-chat-battery></div>' +
      '<div class="chat-field"><span class="compose-label">status bar style</span><div class="chat-segment" data-chat-island-group>' +
      '<button type="button" class="chat-seg-btn" data-chat-island="island">dynamic island</button>' +
      '<button type="button" class="chat-seg-btn" data-chat-island="notch">notch</button>' +
      '</div></div>' +
      '<div class="chat-field"><span class="compose-label">network icons</span><div class="chat-segment" data-chat-network-group>' +
      '<button type="button" class="chat-seg-btn" data-chat-network="wifi">wi-fi</button>' +
      '<button type="button" class="chat-seg-btn" data-chat-network="5g">5G</button>' +
      '<button type="button" class="chat-seg-btn" data-chat-network="off">off</button>' +
      '</div><label class="chat-check"><input type="checkbox" data-chat-signal> signal bars</label></div>' +
      '</div></div>' +

      '<div class="chat-block">' +
      '<div class="chat-block-head"><span class="chat-block-title">chat header</span></div>' +
      '<div class="chat-field-grid">' +
      '<div class="chat-field"><label class="compose-label" for="chat-chat-name">contact / group name</label>' +
      '<input class="compose-input chat-input" id="chat-chat-name" type="text" maxlength="50" placeholder="Emine or group therapy" data-chat-chat-name></div>' +
      '<div class="chat-field"><label class="compose-label" for="chat-unread">unread badge <span class="compose-opt">(optional)</span></label>' +
      '<input class="compose-input chat-input" id="chat-unread" type="text" maxlength="5" placeholder="12" data-chat-unread></div>' +
      '<div class="chat-field chat-field--full"><label class="compose-label" for="chat-header-photo">contact / group photo <span class="compose-opt">(optional)</span></label>' +
      '<input class="compose-file" id="chat-header-photo" type="file" accept="image/png,image/jpeg,image/webp,image/gif" data-chat-header-photo>' +
      '<p class="compose-hint" data-chat-header-photo-note hidden></p>' +
      '<button type="button" class="link-btn" data-chat-header-photo-clear hidden>remove photo</button>' +
      '</div></div></div>' +

      '<div class="chat-block">' +
      '<div class="chat-block-head"><span class="chat-block-title">people</span><span class="chat-block-note">left side = incoming gray bubbles, right side = sent bubbles</span></div>' +
      '<p class="compose-hint">Pick a wiki character, or choose <strong>other</strong> for your own photo and name. Press a person\'s <strong>←</strong> or <strong>→</strong> button to choose their side. In a 1-on-1 chat, the two people swap sides.</p>' +
      '<div class="chat-person-add-row">' +
      '<div class="compose-field"><label class="compose-label" for="chat-person">add a person</label>' +
      '<select class="compose-input compose-select" id="chat-person" data-chat-person data-picker data-picker-rich data-picker-search>' +
      '<option value="">choose a character or Other…</option>' +
      ocOptions +
      '<option value="__custom">other (custom photo + name)</option>' +
      '</select></div>' +
      '<button type="button" class="btn btn-ghost btn-small" data-chat-person-add>add person</button>' +
      '</div>' +
      '<div class="chat-person-other" data-chat-person-other hidden>' +
      '<div class="compose-field"><label class="compose-label" for="chat-person-name">name <span class="compose-opt">(required)</span></label>' +
      '<input class="compose-input" id="chat-person-name" type="text" maxlength="40" placeholder="write the name" data-chat-person-name></div>' +
      '<div class="compose-field"><label class="compose-label" for="chat-person-photo">photo <span class="compose-opt">(optional)</span></label>' +
      '<input class="compose-file" id="chat-person-photo" type="file" accept="image/png,image/jpeg,image/webp,image/gif" data-chat-person-photo>' +
      '<p class="compose-hint" data-chat-person-photo-note hidden></p>' +
      '<button type="button" class="link-btn" data-chat-person-photo-clear hidden>remove picture</button>' +
      '</div></div>' +
      '<ul class="chat-people-list" data-chat-people-list hidden></ul>' +
      '</div>' +

      '<div class="chat-block">' +
      '<div class="chat-block-head"><span class="chat-block-title">messages</span><span class="chat-block-note">click any bubble in the preview to edit it</span></div>' +
      '<p class="compose-hint">Each row can be text, a photo, a voice note, a typing indicator, a centered timestamp, or a centered system message. Receipts show under sent bubbles only. Hold a row\'s drag handle to reorder.</p>' +
      '<ul class="chat-rows" data-chat-rows hidden></ul>' +
      '<div class="chat-rows-empty" data-chat-rows-empty><p>No messages yet. Add a person, then press <strong>+ message</strong>.</p></div>' +
      '<div class="chat-add-row">' +
      '<button type="button" class="chat-add-btn" data-chat-add-kind="text">+ message</button>' +
      '<button type="button" class="chat-add-btn" data-chat-add-kind="photo">+ photo</button>' +
      '<button type="button" class="chat-add-btn" data-chat-add-kind="voice">+ voice</button>' +
      '<button type="button" class="chat-add-btn" data-chat-add-kind="typing">+ typing</button>' +
      '<button type="button" class="chat-add-btn" data-chat-add-kind="timestamp">+ timestamp</button>' +
      '<button type="button" class="chat-add-btn" data-chat-add-kind="system">+ system</button>' +
      '</div></div>';

    if (window.zayUpgradePickers) window.zayUpgradePickers(controlsEl);
  }

  /* ---------- file helpers ---------- */

  function prepareFile(file) {
    return new Promise(function (resolve, reject) {
      if (!file || !/^image\//.test(file.type || '')) {
        reject(new Error('Pick an image file (PNG, JPG, WebP, or GIF).'));
        return;
      }
      var url = URL.createObjectURL(file);
      var img = new Image();
      img.onload = function () {
        var max = 900;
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

  function imageToDataUrl(blob, max) {
    return new Promise(function (resolve) {
      var url = URL.createObjectURL(blob);
      var img = new Image();
      img.onload = function () {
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
        try {
          resolve(canvas.toDataURL('image/jpeg', 0.84));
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

  /* ---------- setup controls ---------- */

  function syncHeaderPhotoUi() {
    var note = q('[data-chat-header-photo-note]');
    var clear = q('[data-chat-header-photo-clear]');
    if (note) {
      note.hidden = !state.headerPhoto;
      note.textContent = state.headerPhoto ? 'photo added.' : '';
      note.className = 'compose-hint' + (state.headerPhoto ? ' is-ok' : '');
    }
    if (clear) clear.hidden = !state.headerPhoto;
  }

  function syncCustomPersonUi() {
    var other = q('[data-chat-person-other]');
    var select = q('[data-chat-person]');
    if (other) other.hidden = !(select && select.value === '__custom');
    var note = q('[data-chat-person-photo-note]');
    var clear = q('[data-chat-person-photo-clear]');
    if (note) {
      note.hidden = !state.customPerson;
      note.textContent = state.customPerson ? 'photo added.' : '';
      note.className = 'compose-hint' + (state.customPerson ? ' is-ok' : '');
    }
    if (clear) clear.hidden = !state.customPerson;
  }

  function resetPersonPicker() {
    var select = q('[data-chat-person]');
    if (!select) return;
    select.value = '';
    if (window.zayRefreshPicker) window.zayRefreshPicker(select);
  }

  function resetCustomPerson() {
    state.customPerson = null;
    var nameInput = q('[data-chat-person-name]');
    var photoInput = q('[data-chat-person-photo]');
    if (nameInput) nameInput.value = '';
    if (photoInput) photoInput.value = '';
    resetPersonPicker();
    syncCustomPersonUi();
  }

  function syncSetupUi() {
    function setActive(attr, value) {
      var buttons = controlsEl.querySelectorAll('[' + attr + ']');
      Array.prototype.forEach.call(buttons, function (btn) {
        var on = btn.getAttribute(attr) === value;
        btn.classList.toggle('is-active', on);
        btn.setAttribute('aria-pressed', on ? 'true' : 'false');
      });
    }
    setActive('data-chat-type', state.type);
    setActive('data-chat-phone', state.phone);
    setActive('data-chat-bubbles', state.bubbles);
    setActive('data-chat-island', state.island);
    setActive('data-chat-network', state.network);
    var map = [
      ['[data-chat-chat-name]', state.chatName || ''],
      ['[data-chat-status-time]', state.statusTime || ''],
      ['[data-chat-battery]', batteryPercent()],
      ['[data-chat-unread]', state.unread || ''],
    ];
    map.forEach(function (pair) {
      var input = q(pair[0]);
      if (input && document.activeElement !== input) input.value = pair[1];
    });
    var signal = q('[data-chat-signal]');
    if (signal) signal.checked = !!state.showSignal;
    syncHeaderPhotoUi();
  }

  /* ---------- people ---------- */

  function nextSideForNewMember() {
    if (state.type === 'direct' && state.members.length >= 1) {
      return sideOfMember(state.members[0]) === 'left' ? 'right' : 'left';
    }
    var left = 0;
    var right = 0;
    state.members.forEach(function (member) {
      if (sideOfMember(member) === 'right') right += 1;
      else left += 1;
    });
    return left <= right ? 'left' : 'right';
  }

  function renderPeopleList() {
    var list = q('[data-chat-people-list]');
    if (!list) return;
    if (!state.members.length) {
      list.hidden = true;
      list.innerHTML = '';
      return;
    }
    list.hidden = false;
    list.innerHTML = state.members
      .map(function (member) {
        var side = sideOfMember(member);
        var next = side === 'left' ? 'right' : 'left';
        var img = memberImageSrc(member);
        var thumb = img
          ? '<img class="chat-person-avatar" src="' + esc(img) + '" alt="">'
          : '<span class="chat-person-avatar" aria-hidden="true">' + esc(initialOf(member.name)) + '</span>';
        return (
          '<li class="chat-person-item">' +
          thumb +
          '<span class="chat-person-info"><strong>' + esc(member.name) + '</strong><span class="chat-person-meta">' +
          (member.source === 'oc' ? 'wiki character' : 'custom person') + ' · ' + (side === 'left' ? 'incoming' : 'sent') +
          '</span></span>' +
          '<button type="button" class="chat-side-btn chat-side-btn--' + side + '" data-chat-person-side="' + esc(member.id) +
          '" title="Switch ' + esc(member.name) + ' to the ' + next + ' side" aria-label="' + esc(member.name) + ' is on the ' +
          side + '. Switch to the ' + next + ' side.">' + (side === 'left' ? '←' : '→') + '</button>' +
          '<button type="button" class="link-btn" data-chat-remove-person="' + esc(member.id) + '">remove</button>' +
          '<input class="compose-input chat-person-nickname" type="text" maxlength="40" placeholder="group chat nickname (optional)" value="' + esc(member.nickname || '') + '" data-chat-person-nickname="' + esc(member.id) + '" aria-label="Group chat nickname for ' + esc(member.name) + '">' +
          '</li>'
        );
      })
      .join('');
  }

  function toggleMemberSide(id) {
    var member = memberById(id);
    if (!member) return;
    var current = sideOfMember(member);
    var next = current === 'left' ? 'right' : 'left';
    if (state.type === 'direct') {
      state.members.forEach(function (item) {
        item.side = item.id === id ? next : next === 'left' ? 'right' : 'left';
      });
    } else {
      member.side = next;
    }
    setMsg('');
    renderPeopleList();
    renderPreview();
    renderInspector();
  }

  function addPerson() {
    var select = q('[data-chat-person]');
    if (!select) return;
    var value = select.value;
    if (!value) {
      setMsg('Pick a character or choose Other first.', true);
      return;
    }
    if (state.type === 'direct' && state.members.length >= 2) {
      setMsg('A 1-on-1 chat has 2 people. Switch to group chat to add more, or remove someone first.', true);
      return;
    }
    if (state.members.length >= MAX_PEOPLE) {
      setMsg('A chat can have up to ' + MAX_PEOPLE + ' people.', true);
      return;
    }
    var member = null;
    if (value === '__custom') {
      var nameInput = q('[data-chat-person-name]');
      var name = nameInput ? nameInput.value.trim() : '';
      if (!name) {
        setMsg('Write a name for the custom person.', true);
        if (nameInput) nameInput.focus();
        return;
      }
      var cp = state.customPerson;
      member = {
        id: nextId('p'), source: 'custom', oc: '', name: name, nickname: '', image: '',
        url: cp ? cp.url : '', blob: cp ? cp.blob : null, ext: cp ? cp.ext : '', href: '',
        side: nextSideForNewMember(),
      };
      state.members.push(member);
      state.customPerson = null;
      resetCustomPerson();
    } else if (value.indexOf('oc:') === 0) {
      var slug = value.slice(3);
      var oc = null;
      data.ocs.forEach(function (item) {
        if (item.slug === slug) oc = item;
      });
      if (!oc) {
        setMsg('That character was not found.', true);
        return;
      }
      member = {
        id: nextId('p'), source: 'oc', oc: oc.slug, name: oc.name, nickname: '', image: oc.portrait || '',
        url: '', blob: null, ext: '', href: oc.href || '', side: nextSideForNewMember(),
      };
      state.members.push(member);
      resetPersonPicker();
      syncCustomPersonUi();
    } else {
      setMsg('That choice is not valid. Pick a character or Other.', true);
      return;
    }
    setMsg('');
    renderPeopleList();
    if (!state.messages.length) {
      var rowId = nextId('m');
      state.messages.push({
        id: rowId, kind: 'text', senderId: member.id, text: '', photo: null, duration: '', reaction: '', receipt: '',
      });
      renderRows();
      renderPreview();
      focusRow(rowId);
    } else {
      refreshSenderSelects();
      renderPreview();
      renderInspector();
    }
  }

  function removePerson(id) {
    var before = state.members.length;
    state.members = state.members.filter(function (member) {
      return member.id !== id;
    });
    if (state.members.length === before) return;
    state.messages = state.messages.filter(function (msg) {
      return !(msg.kind !== 'timestamp' && msg.kind !== 'system' && msg.senderId === id);
    });
    setMsg('');
    renderPeopleList();
    renderRows();
    renderPreview();
    renderInspector();
  }

  function handleHeaderPhoto(file) {
    if (!file) return;
    var input = q('[data-chat-header-photo]');
    setMsg('preparing picture…');
    prepareFile(file)
      .then(function (out) {
        if (state.headerPhoto) revokeIfBlob(state.headerPhoto.url);
        state.headerPhoto = { blob: out.blob, ext: out.ext, url: URL.createObjectURL(out.blob), name: file.name || 'chat photo' };
        if (input) input.value = '';
        setMsg('');
        syncHeaderPhotoUi();
        renderPreview();
      })
      .catch(function (error) {
        if (input) input.value = '';
        setMsg((error && error.message) || 'Could not read that image.', true);
      });
  }

  function handlePersonPhoto(file) {
    if (!file) return;
    var input = q('[data-chat-person-photo]');
    setMsg('preparing picture…');
    prepareFile(file)
      .then(function (out) {
        if (state.customPerson) revokeIfBlob(state.customPerson.url);
        state.customPerson = { blob: out.blob, ext: out.ext, url: URL.createObjectURL(out.blob), name: file.name || 'person photo' };
        if (input) input.value = '';
        setMsg('');
        syncCustomPersonUi();
      })
      .catch(function (error) {
        if (input) input.value = '';
        setMsg((error && error.message) || 'Could not read that image.', true);
      });
  }

  function setChatType(type) {
    if (type !== 'direct' && type !== 'group') return;
    if (type === 'direct' && state.members.length > 2) {
      setMsg('A 1-on-1 chat has 2 people. Remove extra people first, or keep group chat.', true);
      return;
    }
    state.type = type;
    if (type === 'direct' && state.members.length === 2) {
      var firstSide = sideOfMember(state.members[0]);
      if (sideOfMember(state.members[1]) === firstSide) state.members[1].side = firstSide === 'left' ? 'right' : 'left';
    }
    setMsg('');
    syncSetupUi();
    renderPeopleList();
    refreshSenderSelects();
    renderPreview();
    renderInspector();
  }

  /* ---------- inline message rows ---------- */

  function senderOptionsHtml(selectedId) {
    if (!state.members.length) return '<option value="">add a person first</option>';
    var id = selectedId;
    if (!memberById(id)) id = state.members[0].id;
    return state.members
      .map(function (member) {
        var nickname = memberNickname(member);
        var label = member.name + (state.type === 'group' && nickname ? ' · ' + nickname : '');
        var portrait = memberImageSrc(member);
        return '<option value="' + esc(member.id) + '" data-portrait="' + esc(portrait) + '"' + (member.id === id ? ' selected' : '') + '>' + esc(label) + '</option>';
      })
      .join('');
  }

  function refreshSenderSelects() {
    Array.prototype.forEach.call(controlsEl.querySelectorAll('[data-chat-row-sender]'), function (select) {
      select.innerHTML = senderOptionsHtml(select.value);
      if (window.zayRefreshPicker) window.zayRefreshPicker(select);
    });
  }

  function reactionOptionsHtml(selected) {
    return (
      '<option value="">none</option>' +
      REACTIONS.map(function (r) {
        return '<option value="' + r.id + '"' + (r.id === selected ? ' selected' : '') + '>' + esc(r.symbol) + '</option>';
      }).join('')
    );
  }

  function rowToolsHtml(msg, index) {
    return (
      '<span class="chat-row-tools">' +
      '<button type="button" class="chat-row-tool chat-row-handle" data-chat-msg-drag="' + esc(msg.id) + '" title="Hold and drag to reorder" aria-label="Reorder message ' + (index + 1) + '. Hold and drag, or use arrow keys.">' +
      '<svg viewBox="0 0 12 12" width="12" height="12" aria-hidden="true" focusable="false"><path d="M1.5 3h9M1.5 6h9M1.5 9h9" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/></svg>' +
      '</button>' +
      '<button type="button" class="chat-row-remove" data-chat-msg-remove="' + esc(msg.id) + '" title="Delete" aria-label="Delete message">✕</button>' +
      '</span>'
    );
  }

  function renderRows() {
    var list = q('[data-chat-rows]');
    var empty = q('[data-chat-rows-empty]');
    if (!list) return;
    if (!state.messages.length) {
      list.hidden = true;
      list.innerHTML = '';
      if (empty) empty.hidden = false;
      return;
    }
    if (empty) empty.hidden = true;
    list.hidden = false;
    list.innerHTML = state.messages
      .map(function (msg, index) {
        var kind = msg.kind || 'text';
        if (kind === 'timestamp' || kind === 'system') {
          var isSystem = kind === 'system';
          return (
            '<li class="chat-row chat-row--' + kind + '" data-chat-row="' + esc(msg.id) + '">' +
            '<div class="chat-row-top"><span class="chat-row-kind-label">' + kind + '</span>' + rowToolsHtml(msg, index) + '</div>' +
            '<input class="compose-input chat-row-text" type="text" maxlength="' + (isSystem ? '200' : '60') + '" placeholder="' +
            (isSystem ? 'Aimé Quintet added Bailong to the group.' : 'Today 9:41 AM') + '" value="' + esc(msg.text || '') + '" data-chat-row-text aria-label="' + (isSystem ? 'System message text' : 'Timestamp text') + '">' +
            '</li>'
          );
        }
        var kindOptions = [
          ['text', 'text'], ['photo', 'photo'], ['voice', 'voice note'], ['typing', 'typing'],
        ]
          .map(function (k) {
            return '<option value="' + k[0] + '"' + (kind === k[0] ? ' selected' : '') + '>' + k[1] + '</option>';
          })
          .join('');
        var body = '';
        if (kind === 'photo') {
          var src = photoSrc(msg);
          body =
            '<div class="chat-row-photo">' +
            (src ? '<img class="chat-row-photo-thumb" src="' + esc(src) + '" alt=""><button type="button" class="link-btn" data-chat-row-photo-clear="' + esc(msg.id) + '">remove photo</button>' : '') +
            '<input class="compose-file chat-row-file" type="file" accept="image/png,image/jpeg,image/webp,image/gif" data-chat-row-photo aria-label="Upload photo">' +
            '</div>' +
            '<textarea class="compose-input compose-textarea chat-row-text" rows="1" maxlength="200" placeholder="caption (optional)" data-chat-row-text aria-label="Photo caption">' + esc(msg.text || '') + '</textarea>';
        } else if (kind === 'voice') {
          body =
            '<div class="chat-row-inline"><label class="compose-label" for="chat-dur-' + esc(msg.id) + '">duration</label>' +
            '<input class="compose-input chat-row-duration" id="chat-dur-' + esc(msg.id) + '" type="text" maxlength="8" placeholder="0:14" value="' + esc(msg.duration || '0:14') + '" data-chat-row-duration aria-label="Voice note duration"></div>';
        } else if (kind === 'typing') {
          body = '<p class="compose-hint chat-row-hint">Shows as an animated gray typing bubble on the left with three dots.</p>';
        } else {
          body = '<textarea class="compose-input compose-textarea chat-row-text" rows="1" maxlength="400" placeholder="write the message…" data-chat-row-text aria-label="Message text">' + esc(msg.text || '') + '</textarea>';
        }
        var foot =
          '<div class="chat-row-foot">' +
          '<label class="chat-inline-field"><span>sender</span><select class="compose-input compose-select chat-row-sender" data-chat-row-sender data-picker data-picker-rich aria-label="Sender">' + senderOptionsHtml(msg.senderId) + '</select></label>' +
          (kind === 'typing' ? '' : '<label class="chat-inline-field"><span>tapback</span><select class="compose-input compose-select chat-row-reaction" data-chat-row-reaction aria-label="Tapback reaction">' + reactionOptionsHtml(msg.reaction) + '</select></label>') +
          (kind === 'typing' ? '' : '<label class="chat-inline-field chat-inline-field--grow"><span>receipt</span><input class="compose-input chat-row-receipt" type="text" maxlength="24" placeholder="Delivered / Read 9:42 AM" value="' + esc(msg.receipt || '') + '" data-chat-row-receipt aria-label="Read receipt"></label>') +
          '</div>';
        return (
          '<li class="chat-row" data-chat-row="' + esc(msg.id) + '">' +
          '<div class="chat-row-top"><select class="compose-input compose-select chat-row-kind" data-chat-row-kind aria-label="Message type">' + kindOptions + '</select>' + rowToolsHtml(msg, index) + '</div>' +
          body + foot +
          '</li>'
        );
      })
      .join('');
    if (window.zayUpgradePickers) window.zayUpgradePickers(list);
    autoGrowAll();
  }

  function autoGrow(el) {
    if (!el || el.tagName !== 'TEXTAREA') return;
    el.style.height = 'auto';
    el.style.height = Math.min(160, Math.max(36, el.scrollHeight)) + 'px';
  }

  function autoGrowAll() {
    Array.prototype.forEach.call(controlsEl.querySelectorAll('.chat-row-text'), autoGrow);
  }

  function focusRow(id) {
    var input = controlsEl.querySelector('[data-chat-row="' + id + '"] [data-chat-row-text]');
    if (!input) return;
    try {
      input.focus({ preventScroll: true });
      if (input.scrollIntoView) input.scrollIntoView({ block: 'nearest' });
    } catch (error) {
      input.focus();
    }
  }

  function defaultSenderForKind(kind) {
    if (!state.members.length) return null;
    if (kind === 'typing') {
      var incoming = null;
      state.members.forEach(function (member) {
        if (!incoming && sideOfMember(member) === 'left') incoming = member;
      });
      return incoming || state.members[0];
    }
    var last = null;
    for (var i = state.messages.length - 1; i >= 0; i--) {
      if (state.messages[i].kind !== 'timestamp' && state.messages[i].kind !== 'system') {
        last = state.messages[i];
        break;
      }
    }
    if (!last) return state.members[0];
    var lastSide = sideOfMessage(last);
    var opposite = null;
    state.members.forEach(function (member) {
      if (!opposite && sideOfMember(member) !== lastSide) opposite = member;
    });
    var lastSender = memberById(last.senderId);
    return opposite || lastSender || state.members[0];
  }

  function addMessage(kind) {
    if (kind === 'timestamp' || kind === 'system') {
      var tid = nextId('m');
      var isSystem = kind === 'system';
      state.messages.push({
        id: tid, kind: kind, text: isSystem ? '' : 'Today 9:41 AM', reaction: '', receipt: '', duration: '', photo: null,
      });
      setMsg('');
      renderRows();
      renderPreview();
      focusRow(tid);
      return;
    }
    if (!state.members.length) {
      setMsg('Add a person first.', true);
      return;
    }
    var sender = defaultSenderForKind(kind);
    var id = nextId('m');
    state.messages.push({
      id: id,
      kind: kind || 'text',
      senderId: sender ? sender.id : '',
      text: '',
      photo: null,
      duration: kind === 'voice' ? '0:14' : '',
      reaction: '',
      receipt: '',
    });
    setMsg('');
    renderRows();
    renderPreview();
    if (kind === 'text') focusRow(id);
  }

  function removeMessage(id) {
    state.messages = state.messages.filter(function (msg) {
      return msg.id !== id;
    });
    if (state.selectedId === id) state.selectedId = null;
    setMsg('');
    renderRows();
    renderPreview();
    renderInspector();
  }

  function moveMessage(id, direction) {
    var idx = -1;
    for (var i = 0; i < state.messages.length; i++) {
      if (state.messages[i].id === id) {
        idx = i;
        break;
      }
    }
    if (idx < 0) return;
    var to = direction === 'up' ? idx - 1 : idx + 1;
    if (to < 0 || to >= state.messages.length) return;
    var tmp = state.messages[to];
    state.messages[to] = state.messages[idx];
    state.messages[idx] = tmp;
    setMsg('');
    renderRows();
    renderPreview();
    renderInspector();
  }

  /* ---------- drag to reorder message rows ---------- */

  var rowDrag = null;
  var ROW_DRAG_HOLD_MS = 180;
  var ROW_DRAG_TOLERANCE = 6;

  function rowDragStopListeners() {
    window.removeEventListener('pointermove', onRowDragMove);
    window.removeEventListener('pointerup', onRowDragEnd);
    window.removeEventListener('pointercancel', onRowDragCancel);
  }

  function rowDragUpdateSlot(clientY) {
    if (!rowDrag || !rowDrag.active) return;
    var list = rowDrag.row.parentNode;
    var ph = rowDrag.placeholder;
    if (!list || !ph) return;
    var before = null;
    var kids = list.children;
    for (var i = 0; i < kids.length; i++) {
      var el = kids[i];
      if (el === ph || el === rowDrag.row || !el.classList.contains('chat-row')) continue;
      var rect = el.getBoundingClientRect();
      if (clientY < rect.top + rect.height / 2) {
        before = el;
        break;
      }
    }
    if (before) {
      if (ph.nextSibling !== before) list.insertBefore(ph, before);
    } else if (ph !== list.lastElementChild) {
      list.appendChild(ph);
    }
  }

  function rowDragAutoScroll() {
    if (!rowDrag || !rowDrag.active) return;
    var edge = 72;
    var speed = 0;
    if (rowDrag.lastY < edge) speed = -Math.ceil((edge - rowDrag.lastY) / 5);
    else if (rowDrag.lastY > window.innerHeight - edge) speed = Math.ceil((rowDrag.lastY - (window.innerHeight - edge)) / 5);
    if (speed) {
      var scrollBefore = window.scrollY;
      window.scrollBy(0, Math.max(-16, Math.min(16, speed)));
      if (window.scrollY !== scrollBefore) {
        rowDrag.row.style.top = (rowDrag.lastY - rowDrag.grabOffsetY) + 'px';
        rowDragUpdateSlot(rowDrag.lastY);
      }
    }
    rowDrag.raf = window.requestAnimationFrame(rowDragAutoScroll);
  }

  function activateRowDrag() {
    if (!rowDrag || rowDrag.active) return;
    rowDrag.timer = null;
    var row = rowDrag.row;
    var handle = rowDrag.handle;
    var list = row.parentNode;
    if (!list) return;
    var rect = row.getBoundingClientRect();
    rowDrag.grabOffsetY = rowDrag.lastY - rect.top;
    var ph = document.createElement('li');
    ph.className = 'chat-row-placeholder';
    ph.setAttribute('aria-hidden', 'true');
    ph.style.height = rect.height + 'px';
    list.insertBefore(ph, row);
    rowDrag.placeholder = ph;
    rowDrag.active = true;
    handle.classList.remove('is-pressing');
    handle.classList.add('is-dragging');
    row.classList.add('chat-row--dragging');
    row.style.position = 'fixed';
    row.style.left = rect.left + 'px';
    row.style.top = rect.top + 'px';
    row.style.width = rect.width + 'px';
    row.style.margin = '0';
    row.style.zIndex = '1000';
    document.body.classList.add('chat-row-dragging');
    try {
      if (handle.setPointerCapture) handle.setPointerCapture(rowDrag.pointerId);
    } catch (error) {}
    if (window.requestAnimationFrame) rowDrag.raf = window.requestAnimationFrame(rowDragAutoScroll);
  }

  function startRowDrag(event) {
    if (rowDrag) return;
    var target = event.target;
    var handle = target && target.closest ? target.closest('[data-chat-msg-drag]') : null;
    if (!handle) return;
    if (event.pointerType === 'mouse' && event.button !== 0) return;
    var id = handle.getAttribute('data-chat-msg-drag');
    var row = null;
    var rows = controlsEl.querySelectorAll('[data-chat-row]');
    for (var i = 0; i < rows.length; i++) {
      if (rows[i].getAttribute('data-chat-row') === id) {
        row = rows[i];
        break;
      }
    }
    if (!row) return;
    event.preventDefault();
    try {
      handle.focus({ preventScroll: true });
    } catch (error) {
      try { handle.focus(); } catch (error2) {}
    }
    var originalIndex = -1;
    for (var j = 0; j < state.messages.length; j++) {
      if (state.messages[j].id === id) {
        originalIndex = j;
        break;
      }
    }
    rowDrag = {
      id: id, row: row, handle: handle, pointerId: event.pointerId,
      startX: event.clientX, startY: event.clientY, lastY: event.clientY,
      originalIndex: originalIndex, active: false, timer: null,
      placeholder: null, raf: 0, grabOffsetY: 0,
    };
    handle.classList.add('is-pressing');
    rowDrag.timer = setTimeout(activateRowDrag, ROW_DRAG_HOLD_MS);
    window.addEventListener('pointermove', onRowDragMove);
    window.addEventListener('pointerup', onRowDragEnd);
    window.addEventListener('pointercancel', onRowDragCancel);
  }

  function onRowDragMove(event) {
    if (!rowDrag || event.pointerId !== rowDrag.pointerId) return;
    rowDrag.lastY = event.clientY;
    if (!rowDrag.active) {
      if (Math.abs(event.clientX - rowDrag.startX) > ROW_DRAG_TOLERANCE ||
          Math.abs(event.clientY - rowDrag.startY) > ROW_DRAG_TOLERANCE) {
        if (rowDrag.timer) clearTimeout(rowDrag.timer);
        rowDrag.timer = null;
        rowDrag.handle.classList.remove('is-pressing');
        rowDragStopListeners();
        rowDrag = null;
      }
      return;
    }
    if (event.cancelable) event.preventDefault();
    rowDrag.row.style.top = (event.clientY - rowDrag.grabOffsetY) + 'px';
    rowDragUpdateSlot(event.clientY);
  }

  function finishRowDrag(commit) {
    if (!rowDrag) return;
    var drag = rowDrag;
    rowDrag = null;
    if (drag.timer) clearTimeout(drag.timer);
    drag.timer = null;
    rowDragStopListeners();
    if (!drag.active) {
      drag.handle.classList.remove('is-pressing');
      return;
    }
    if (drag.raf) window.cancelAnimationFrame(drag.raf);
    var list = drag.row.parentNode;
    var ph = drag.placeholder;
    var target = drag.originalIndex;
    if (commit && ph && list) {
      target = 0;
      for (var i = 0; i < list.children.length; i++) {
        var child = list.children[i];
        if (child === ph) break;
        if (child !== drag.row && child.classList.contains('chat-row')) target++;
      }
    }
    try {
      if (drag.handle.releasePointerCapture && drag.handle.hasPointerCapture && drag.handle.hasPointerCapture(drag.pointerId)) {
        drag.handle.releasePointerCapture(drag.pointerId);
      }
    } catch (error) {}
    drag.handle.classList.remove('is-dragging', 'is-pressing');
    drag.row.classList.remove('chat-row--dragging');
    drag.row.removeAttribute('style');
    if (ph && ph.parentNode) ph.parentNode.removeChild(ph);
    document.body.classList.remove('chat-row-dragging');
    if (!commit || drag.originalIndex < 0) return;
    if (target > state.messages.length - 1) target = state.messages.length - 1;
    if (target < 0) target = 0;
    if (target === drag.originalIndex) return;
    var moved = state.messages.splice(drag.originalIndex, 1)[0];
    state.messages.splice(target, 0, moved);
    setMsg('');
    renderRows();
    renderPreview();
    renderInspector();
    var nextHandle = controlsEl.querySelector('[data-chat-msg-drag="' + drag.id + '"]');
    if (nextHandle) {
      try { nextHandle.focus({ preventScroll: true }); } catch (error) {
        try { nextHandle.focus(); } catch (error2) {}
      }
    }
  }

  function onRowDragEnd(event) {
    if (!rowDrag || event.pointerId !== rowDrag.pointerId) return;
    if (event.cancelable) event.preventDefault();
    finishRowDrag(true);
  }

  function onRowDragCancel(event) {
    if (!rowDrag || event.pointerId !== rowDrag.pointerId) return;
    finishRowDrag(false);
  }

  function setMessageKind(msg, kind) {
    if (!msg || msg.kind === kind) return;
    var allowed = { text: true, photo: true, voice: true, typing: true };
    if (!allowed[kind]) return;
    msg.kind = kind;
    if (!msg.senderId && state.members.length) {
      var sender = defaultSenderForKind(kind);
      msg.senderId = sender ? sender.id : state.members[0].id;
    }
    if (kind === 'voice' && !String(msg.duration || '').trim()) msg.duration = '0:14';
    if (kind === 'typing') {
      msg.reaction = '';
      msg.receipt = '';
    }
    renderRows();
    renderPreview();
    renderInspector();
  }

  function handleRowPhoto(msg, file) {
    if (!msg || !file) return;
    var input = controlsEl.querySelector('[data-chat-row="' + msg.id + '"] [data-chat-row-photo]');
    setMsg('preparing picture…');
    prepareFile(file)
      .then(function (out) {
        if (msg.photo) revokeIfBlob(msg.photo.url);
        msg.photo = { blob: out.blob, ext: out.ext, url: URL.createObjectURL(out.blob), name: file.name || 'photo' };
        if (input) input.value = '';
        setMsg('');
        renderRows();
        renderPreview();
        renderInspector();
      })
      .catch(function (error) {
        if (input) input.value = '';
        setMsg((error && error.message) || 'Could not read that image.', true);
      });
  }

  function clearRowPhoto(id) {
    var msg = findMessage(id);
    if (!msg) return;
    if (msg.photo) revokeIfBlob(msg.photo.url);
    msg.photo = null;
    renderRows();
    renderPreview();
    renderInspector();
  }

  function syncEditorField(msg, dataAttr, value) {
    var field = controlsEl.querySelector('[data-chat-row="' + msg.id + '"] [' + dataAttr + ']');
    if (field && field.value !== value) field.value = value;
    autoGrow(field);
  }

  /* ---------- live preview ---------- */

  function headerInfo() {
    var override = String(state.chatName || '').trim();
    var headerImg = state.headerPhoto ? state.headerPhoto.url || state.headerPhoto.image || '' : '';
    if (state.type === 'group') {
      var title = override || 'Group chat';
      var avatars = headerImg
        ? []
        : state.members.slice(0, 3).map(function (member) {
            return { name: member.name, image: memberImageSrc(member) };
          });
      if (!avatars.length && !headerImg) avatars.push({ name: title, image: '' });
      return { title: title, image: headerImg, avatars: avatars, group: true };
    }
    var contact = null;
    state.members.forEach(function (member) {
      if (!contact && sideOfMember(member) === 'left') contact = member;
    });
    if (!contact) contact = state.members[0] || null;
    var title = override || (contact ? contact.name : 'Chat');
    var image = headerImg || (contact ? memberImageSrc(contact) : '');
    return { title: title, image: image, avatars: [], group: false };
  }

  function buildRenderItems() {
    var list = visibleMessages();
    return list.map(function (msg, i) {
      if (msg.kind === 'timestamp' || msg.kind === 'system') {
        return { type: msg.kind === 'system' ? 'system' : 'timestamp', msg: msg, id: msg.id };
      }
      var side = sideOfMessage(msg);
      var sender = memberById(msg.senderId);
      var prev = list[i - 1];
      var next = list[i + 1];
      var key = side + '|' + (msg.senderId || '');
      function keyOf(item) {
        if (!item || item.kind === 'timestamp' || item.kind === 'system') return '';
        return sideOfMessage(item) + '|' + (item.senderId || '');
      }
      var first = keyOf(prev) !== key;
      var last = keyOf(next) !== key;
      return { type: 'message', msg: msg, id: msg.id, side: side, sender: sender, first: first, last: last };
    });
  }

  function reactionTapHtml(msg, side) {
    var reaction = reactionById(msg.reaction);
    if (!reaction) return '';
    return (
      '<button type="button" class="chat-tapback chat-tapback--' + side +
      (reaction.id === 'haha' ? ' chat-tapback--text chat-tapback--haha' : '') +
      '" data-chat-tapback-remove="' + esc(msg.id) + '" title="Remove ' + esc(reaction.label) + ' tapback" aria-label="Remove ' + esc(reaction.label) + ' tapback">' +
      esc(reaction.symbol) + '</button>'
    );
  }

  function bubbleContentHtml(msg) {
    if (msg.kind === 'typing') {
      return '<span class="chat-typing" aria-label="typing"><span></span><span></span><span></span></span>';
    }
    if (msg.kind === 'photo') {
      var src = photoSrc(msg);
      var caption = String(msg.text || '').trim();
      return (
        (src ? '<img class="chat-photo-img" src="' + esc(src) + '" alt="" draggable="false">' : '<span class="chat-photo-missing">Photo</span>') +
        (caption ? '<span class="chat-photo-caption">' + esc(caption) + '</span>' : '')
      );
    }
    if (msg.kind === 'voice') {
      var bars = WAVE_BARS.map(function (h) {
        return '<i style="height:' + h + 'px"></i>';
      }).join('');
      return (
        '<span class="chat-voice">' +
        '<span class="chat-voice-play">' + PLAY_SVG + '</span>' +
        '<span class="chat-voice-wave">' + bars + '</span>' +
        '<span class="chat-voice-dur">' + esc(String(msg.duration || '').trim() || '0:14') + '</span>' +
        '</span>'
      );
    }
    return '<span class="chat-bubble-text">' + esc(msg.text || '') + '</span>';
  }

  function messageHtml(item) {
    var msg = item.msg;
    var side = item.side;
    var isGroup = state.type === 'group';
    if (msg.kind === 'timestamp') {
      return '<div class="chat-timestamp"><span>' + esc(String(msg.text || '').trim()) + '</span></div>';
    }
    if (msg.kind === 'system') {
      return '<div class="chat-system"><span>' + esc(String(msg.text || '').trim()) + '</span></div>';
    }
    var showName = isGroup && side === 'left' && item.first;
    var showAvatar = isGroup && side === 'left' && item.last;
    var reserveAvatar = isGroup && side === 'left';
    var sender = item.sender;
    var avatar = '';
    if (reserveAvatar) {
      if (showAvatar) {
        var img = memberImageSrc(sender);
        avatar = img
          ? '<span class="chat-msg-avatar"><img src="' + esc(img) + '" alt=""></span>'
          : '<span class="chat-msg-avatar" aria-hidden="true">' + esc(initialOf(sender ? sender.name : '?')) + '</span>';
      } else {
        avatar = '<span class="chat-msg-avatar chat-msg-avatar--ghost" aria-hidden="true"></span>';
      }
    }
    var tailClass = item.last ? ' chat-bubble--tail-' + side : '';
    var selected = state.selectedId === msg.id ? ' is-selected' : '';
    var receipt = side === 'right' && msg.kind !== 'typing' ? String(msg.receipt || '').trim() : '';
    var wrapClass = 'chat-bubble-wrap chat-bubble-wrap--' + side + (reactionById(msg.reaction) ? ' chat-bubble-wrap--has-reaction' : '');
    return (
      '<div class="chat-line chat-line--' + side + (item.first ? '' : ' chat-line--same') + (showAvatar ? ' chat-line--has-avatar' : '') + (showName ? ' chat-line--named' : '') + (isGroup ? ' chat-line--group' : '') + '">' +
      avatar +
      '<div class="chat-msg-body">' +
      (showName ? '<span class="chat-msg-name">' + esc(sender ? senderDisplayName(sender) : '') + '</span>' : '') +
      '<div class="' + wrapClass + '">' +
      '<div class="chat-bubble chat-bubble--' + esc(msg.kind) + tailClass + selected + '" role="button" tabindex="0" data-chat-bubble-id="' + esc(msg.id) + '" aria-label="Edit message from ' + esc(sender ? senderDisplayName(sender) : 'chat') + '">' +
      bubbleContentHtml(msg) +
      '</div>' + reactionTapHtml(msg, side) +
      '</div>' +
      (receipt ? '<span class="chat-receipt">' + esc(receipt) + '</span>' : '') +
      '</div></div>'
    );
  }

  function statusBarHtml() {
    var net = '';
    if (state.network === 'wifi') net = WIFI_SVG;
    else if (state.network === '5g') net = '<span class="chat-network-text">5G</span>';
    var signal = state.showSignal ? '<span class="chat-status-signal">' + SIGNAL_SVG + '</span>' : '';
    var pct = batteryPercent();
    return (
      '<div class="chat-statusbar">' +
      '<span class="chat-status-time">' + esc(statusTimeText()) + '</span>' +
      '<span class="chat-island" aria-hidden="true"></span>' +
      '<span class="chat-status-icons">' + signal +
      (net ? '<span class="chat-status-network">' + net + '</span>' : '') +
      '<span class="chat-battery" aria-hidden="true"><span class="chat-battery-shell"><span class="chat-battery-fill" style="width:' + pct + '%"></span></span><span class="chat-battery-cap"></span></span>' +
      '</span></div>'
    );
  }

  function headerHtml(head) {
    var pics;
    if (head.group && !head.image && head.avatars.length > 1) {
      pics =
        '<span class="chat-phone-pic chat-phone-pic--group">' +
        head.avatars.map(function (a) {
          return a.image
            ? '<span class="chat-pic-avatar"><img src="' + esc(a.image) + '" alt=""></span>'
            : '<span class="chat-pic-avatar chat-pic-avatar--initial">' + esc(initialOf(a.name)) + '</span>';
        }).join('') +
        '</span>';
    } else {
      pics =
        '<span class="chat-phone-pic">' +
        (head.image ? '<img src="' + esc(head.image) + '" alt="">' : '<span aria-hidden="true">' + esc(initialOf(head.title)) + '</span>') +
        '</span>';
    }
    var unread = String(state.unread || '').trim();
    return (
      '<div class="chat-phone-head">' +
      '<span class="chat-phone-back" aria-hidden="true">' + BACK_SVG + (unread ? '<span class="chat-unread">' + esc(unread) + '</span>' : '') + '</span>' +
      '<div class="chat-phone-contact">' + pics +
      '<span class="chat-phone-title"><span class="chat-phone-title-text">' + esc(head.title) + '</span><span class="chat-title-chevron">' + CHEVRON_SVG + '</span></span>' +
      '</div>' +
      '<span class="chat-phone-video" aria-hidden="true">' + VIDEO_SVG + '</span>' +
      '</div>'
    );
  }

  function inputBarHtml() {
    var label = state.bubbles === 'green' ? 'Text Message' : 'iMessage';
    return (
      '<div class="chat-phone-input" aria-hidden="true">' +
      '<span class="chat-input-icon chat-input-camera">' + CAMERA_SVG + '</span>' +
      '<span class="chat-input-icon chat-input-apps">' + APPS_SVG + '</span>' +
      '<span class="chat-input-field"><span class="chat-input-placeholder">' + esc(label) + '</span><span class="chat-input-wave">' + WAVE_SVG + '</span></span>' +
      '<span class="chat-home-bar"></span>' +
      '</div>'
    );
  }

  function renderPreview() {
    if (!previewEl) return;
    var head = headerInfo();
    var items = buildRenderItems();
    var bodyHtml = items.length
      ? items.map(messageHtml).join('')
      : '<p class="chat-empty">Add people and messages to see the chat here.</p>';
    var cls = 'chat-phone chat-phone--' + state.phone + ' chat-phone--' + (state.bubbles === 'green' ? 'green' : 'blue') + ' chat-phone--' + state.island;
    previewEl.innerHTML =
      '<div class="' + cls + '" data-chat-phone-screen>' +
      statusBarHtml() +
      headerHtml(head) +
      '<div class="chat-phone-body" data-chat-phone-body>' + bodyHtml + '</div>' +
      inputBarHtml() +
      '</div>';
    var body = previewEl.querySelector('[data-chat-phone-body]');
    if (body) body.scrollTop = body.scrollHeight;
  }

  function selectMessage(id) {
    if (!findMessage(id)) return;
    state.selectedId = id;
    renderPreview();
    renderInspector();
  }

  function renderInspector() {
    if (!inspectorEl) return;
    var msg = state.selectedId ? findMessage(state.selectedId) : null;
    if (!msg) {
      inspectorEl.hidden = true;
      inspectorEl.innerHTML = '';
      return;
    }
    inspectorEl.hidden = false;
    var sender = memberById(msg.senderId);
    var who = msg.kind === 'timestamp' ? 'timestamp' : sender ? sender.name : 'message';
    var fields = '';
    if (msg.kind === 'voice') {
      fields =
        '<div class="chat-field"><label class="compose-label" for="chat-inspect-duration">voice duration</label>' +
        '<input class="compose-input chat-input" id="chat-inspect-duration" type="text" maxlength="8" placeholder="0:14" value="' + esc(msg.duration || '0:14') + '" data-chat-inspect-duration></div>';
    } else if (msg.kind === 'typing') {
      fields = '<p class="compose-hint chat-row-hint">Typing bubbles animate automatically. Change the sender in the editor row.</p>';
    } else {
      fields =
        '<div class="chat-field"><label class="compose-label" for="chat-inspect-text">' + (msg.kind === 'photo' ? 'photo caption' : msg.kind === 'timestamp' ? 'timestamp text' : 'message text') + '</label>' +
        '<textarea class="compose-input compose-textarea chat-inspect-text" id="chat-inspect-text" rows="2" maxlength="400" placeholder="' + (msg.kind === 'photo' ? 'caption (optional)' : 'write the message…') + '" data-chat-inspect-text>' + esc(msg.text || '') + '</textarea></div>';
    }
    var reactions = '';
    if (msg.kind !== 'timestamp') {
      reactions =
        '<div class="chat-inspector-reactions"><span class="compose-label">tapback <span class="compose-opt">(click again to remove)</span></span><div class="chat-reaction-row">' +
        REACTIONS.map(function (r) {
          var on = msg.reaction === r.id;
          return '<button type="button" class="chat-reaction-btn chat-reaction-btn--' + r.id + (on ? ' is-active' : '') + '" data-chat-inspect-reaction="' + r.id + '" aria-pressed="' + (on ? 'true' : 'false') + '" title="' + esc(r.label) + '">' + esc(r.symbol) + '</button>';
        }).join('') +
        '</div></div>';
    }
    var index = -1;
    for (var i = 0; i < state.messages.length; i++) {
      if (state.messages[i].id === msg.id) {
        index = i;
        break;
      }
    }
    inspectorEl.innerHTML =
      '<div class="chat-inspector-head"><span><strong>editing</strong> ' + esc(who) + '</span><button type="button" class="chat-inspector-close" data-chat-inspect-close aria-label="Close editor">✕</button></div>' +
      fields + reactions +
      '<div class="chat-inspector-actions">' +
      '<button type="button" class="btn btn-ghost btn-small" data-chat-inspect-move="up"' + (index <= 0 ? ' disabled' : '') + '>↑ Move up</button>' +
      '<button type="button" class="btn btn-ghost btn-small" data-chat-inspect-move="down"' + (index < 0 || index >= state.messages.length - 1 ? ' disabled' : '') + '>↓ Move down</button>' +
      '<button type="button" class="btn btn-ghost btn-small chat-inspector-delete" data-chat-inspect-delete>Delete</button>' +
      '</div>';
  }

  /* ---------- PNG export ---------- */

  function slugify(text) {
    return (
      String(text || '')
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-+|-+$/g, '')
        .slice(0, 40) || 'chat'
    );
  }

  function exportPalette(theme, bubbles) {
    var blue = bubbles === 'green' ? (theme === 'dark' ? '#30d158' : '#34c759') : theme === 'dark' ? '#0a84ff' : '#007aff';
    if (theme === 'dark') {
      return {
        screen: '#000000', ink: '#ffffff', muted: '#8e8e93', line: '#2c2c2e',
        inBg: '#262629', inInk: '#ffffff', outBg: blue, outInk: '#ffffff',
        fieldLine: '#3a3a3c', back: '#0a84ff', avatarBg: '#3a3a3c', avatarInk: '#ffffff',
      };
    }
    return {
      screen: '#ffffff', ink: '#000000', muted: '#8e8e93', line: '#c6c6c8',
      inBg: '#e9e9eb', inInk: '#000000', outBg: blue, outInk: '#ffffff',
      fieldLine: '#c6c6c8', back: '#007aff', avatarBg: '#d1d1d6', avatarInk: '#48484a',
    };
  }

  function buildModel() {
    var head = headerInfo();
    var items = buildRenderItems();
    var messages = items.map(function (item) {
      if (item.type === 'timestamp' || item.type === 'system') {
        return { type: item.type, text: String(item.msg.text || '').trim() };
      }
      var msg = item.msg;
      var sender = item.sender;
      return {
        type: 'message', kind: msg.kind, side: item.side, first: item.first, last: item.last,
        senderName: sender ? senderDisplayName(sender) : '', senderImage: sender ? memberImageSrc(sender) : '',
        text: String(msg.text || '').trim(),
        photo: msg.kind === 'photo' ? photoSrc(msg) : '',
        reaction: msg.reaction || '',
        receipt: item.side === 'right' && msg.kind !== 'typing' ? String(msg.receipt || '').trim() : '',
        duration: String(msg.duration || '').trim() || '0:14',
      };
    });
    return {
      type: state.type,
      theme: state.phone,
      bubbles: state.bubbles,
      statusTime: statusTimeText(),
      battery: batteryPercent(),
      showSignal: !!state.showSignal,
      network: state.network,
      island: state.island,
      unread: String(state.unread || '').trim(),
      title: head.title,
      headerImage: head.image || '',
      groupAvatars: head.group ? head.avatars.map(function (a) {
        return { name: a.name, image: a.image || '' };
      }) : [],
      messages: messages,
      inputLabel: state.bubbles === 'green' ? 'Text Message' : 'iMessage',
    };
  }

  function loadModelImages(model) {
    var srcs = [];
    if (model.headerImage) srcs.push(model.headerImage);
    (model.groupAvatars || []).forEach(function (a) {
      if (a.image) srcs.push(a.image);
    });
    model.messages.forEach(function (msg) {
      if (msg.type !== 'message') return;
      if (msg.senderImage) srcs.push(msg.senderImage);
      if (msg.photo) srcs.push(msg.photo);
    });
    var unique = srcs.filter(function (src, index, list) {
      return src && list.indexOf(src) === index;
    });
    var map = {};
    return Promise.all(
      unique.map(function (src) {
        return new Promise(function (resolve) {
          var img = new Image();
          img.onload = function () {
            map[src] = img;
            resolve();
          };
          img.onerror = function () {
            resolve();
          };
          img.src = src;
        });
      })
    ).then(function () {
      return map;
    });
  }

  function wrapText(ctx, text, maxW) {
    var lines = [];
    String(text == null ? '' : text)
      .split(/\n/)
      .forEach(function (para) {
        if (!para) {
          lines.push('');
          return;
        }
        var line = '';
        para.split(/\s+/).forEach(function (word) {
          var test = line ? line + ' ' + word : word;
          if (ctx.measureText(test).width <= maxW) {
            line = test;
            return;
          }
          if (line) {
            lines.push(line);
            line = '';
          }
          if (ctx.measureText(word).width <= maxW) {
            line = word;
            return;
          }
          var chunk = '';
          for (var i = 0; i < word.length; i++) {
            var next = chunk + word[i];
            if (ctx.measureText(next).width <= maxW || !chunk) chunk = next;
            else {
              lines.push(chunk);
              chunk = word[i];
            }
          }
          line = chunk;
        });
        lines.push(line);
      });
    if (!lines.length) lines.push('');
    return lines;
  }

  function fitText(ctx, text, maxW) {
    var s = String(text == null ? '' : text);
    if (ctx.measureText(s).width <= maxW) return s;
    var out = s;
    while (out.length > 1 && ctx.measureText(out + '…').width > maxW) out = out.slice(0, -1);
    return out + '…';
  }

  function roundRect(ctx, x, y, w, h, r) {
    var radius = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + radius, y);
    ctx.arcTo(x + w, y, x + w, y + h, radius);
    ctx.arcTo(x + w, y + h, x, y + h, radius);
    ctx.arcTo(x, y + h, x, y, radius);
    ctx.arcTo(x, y, x + w, y, radius);
    ctx.closePath();
  }

  function bubblePath(ctx, x, y, w, h, side, tail) {
    var r = 19;
    ctx.beginPath();
    if (!tail) {
      ctx.moveTo(x + r, y);
      ctx.arcTo(x + w, y, x + w, y + h, r);
      ctx.arcTo(x + w, y + h, x, y + h, r);
      ctx.arcTo(x, y + h, x, y, r);
      ctx.arcTo(x, y, x + w, y, r);
      ctx.closePath();
      return;
    }
    if (side === 'right') {
      ctx.moveTo(x + r, y);
      ctx.arcTo(x + w, y, x + w, y + h, r);
      ctx.lineTo(x + w, y + h - 13);
      ctx.bezierCurveTo(x + w + 2, y + h - 5, x + w + 4, y + h + 1, x + w + 8, y + h + 7);
      ctx.bezierCurveTo(x + w + 2, y + h + 5, x + w - 6, y + h + 2, x + w - 14, y + h);
      ctx.lineTo(x + r, y + h);
      ctx.arcTo(x, y + h, x, y, r);
      ctx.lineTo(x, y + r);
      ctx.arcTo(x, y, x + w, y, r);
    } else {
      ctx.moveTo(x + r, y);
      ctx.arcTo(x + w, y, x + w, y + h, r);
      ctx.lineTo(x + w, y + h - r);
      ctx.arcTo(x + w, y + h, x, y + h, r);
      ctx.lineTo(x + 14, y + h);
      ctx.bezierCurveTo(x + 6, y + h + 2, x - 2, y + h + 5, x - 8, y + h + 7);
      ctx.bezierCurveTo(x - 4, y + h + 1, x - 2, y + h - 5, x, y + h - 13);
      ctx.lineTo(x, y + r);
      ctx.arcTo(x, y, x + w, y, r);
    }
    ctx.closePath();
  }

  function drawCover(ctx, img, x, y, w, h) {
    var iw = img.naturalWidth || img.width || 1;
    var ih = img.naturalHeight || img.height || 1;
    var s = Math.max(w / iw, h / ih);
    var sw = w / s;
    var sh = h / s;
    ctx.drawImage(img, (iw - sw) / 2, (ih - sh) / 2, sw, sh, x, y, w, h);
  }

  function drawAvatar(ctx, img, name, cx, cy, r, bg, ink, font) {
    ctx.save();
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.closePath();
    ctx.clip();
    if (img && img.naturalWidth) drawCover(ctx, img, cx - r, cy - r, r * 2, r * 2);
    else {
      ctx.fillStyle = bg;
      ctx.fillRect(cx - r, cy - r, r * 2, r * 2);
      ctx.fillStyle = ink;
      ctx.font = '700 ' + Math.round(r * 0.85) + 'px ' + font;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(initialOf(name), cx, cy + 1);
    }
    ctx.restore();
  }

  function drawBattery(ctx, rightX, cy, pct, color) {
    var bw = 25, bh = 12, bx = rightX - bw, by = cy - bh / 2;
    ctx.save();
    ctx.strokeStyle = color;
    ctx.lineWidth = 1.2;
    roundRect(ctx, bx, by, bw, bh, 3.4);
    ctx.stroke();
    ctx.fillStyle = color;
    roundRect(ctx, bx + 2, by + 2, Math.max(0, (bw - 4) * (pct / 100)), bh - 4, 1.7);
    if (pct > 0) ctx.fill();
    roundRect(ctx, bx + bw + 1.5, cy - 2.2, 1.8, 4.4, 1);
    ctx.fill();
    ctx.restore();
  }

  function drawSignalBars(ctx, leftX, cy, color) {
    var heights = [4, 6, 8.5, 11];
    ctx.save();
    ctx.fillStyle = color;
    for (var i = 0; i < 4; i++) {
      roundRect(ctx, leftX + i * 4.6, cy + 5.5 - heights[i], 3, heights[i], 0.9);
      ctx.fill();
    }
    ctx.restore();
  }

  function drawWifi(ctx, cx, cy, color) {
    ctx.save();
    ctx.strokeStyle = color;
    ctx.fillStyle = color;
    ctx.lineWidth = 1.7;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.arc(cx, cy + 4, 6.2, Math.PI * 1.25, Math.PI * 1.75);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(cx, cy + 4, 3.6, Math.PI * 1.25, Math.PI * 1.75);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(cx, cy + 4, 1.1, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  function drawStatusBarCanvas(ctx, model, pal, FONT, W, STATUS_H) {
    var cy = 33;
    ctx.fillStyle = pal.ink;
    ctx.font = '600 16px ' + FONT;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(fitText(ctx, model.statusTime, 110), 30, cy + 1);

    var right = W - 26;
    drawBattery(ctx, right, cy, model.battery, pal.ink);
    var cursor = right - 25 - 8;
    if (model.network === 'wifi') {
      drawWifi(ctx, cursor - 8, cy, pal.ink);
      cursor -= 22;
    } else if (model.network === '5g') {
      ctx.font = '700 11px ' + FONT;
      ctx.textAlign = 'right';
      ctx.textBaseline = 'middle';
      ctx.fillText('5G', cursor, cy + 1);
      cursor -= 23;
    }
    if (model.showSignal) drawSignalBars(ctx, cursor - 18, cy, pal.ink);

    // Dynamic Island or notch
    ctx.fillStyle = '#000000';
    if (model.island === 'notch') {
      var nw = 164, nh = 31, nx = (W - nw) / 2;
      ctx.beginPath();
      ctx.moveTo(nx, 0);
      ctx.lineTo(nx + nw, 0);
      ctx.lineTo(nx + nw, nh - 16);
      ctx.quadraticCurveTo(nx + nw, nh, nx + nw - 16, nh);
      ctx.lineTo(nx + 16, nh);
      ctx.quadraticCurveTo(nx, nh, nx, nh - 16);
      ctx.closePath();
      ctx.fill();
    } else {
      roundRect(ctx, W / 2 - 61, 11, 122, 34, 17);
      ctx.fill();
    }
  }

  function drawFacetime(ctx, rightX, cy, color) {
    ctx.save();
    ctx.strokeStyle = color;
    ctx.lineWidth = 2;
    ctx.lineJoin = 'round';
    var w = 19, h = 14, x = rightX - 29, y = cy - 7;
    roundRect(ctx, x, y, w, h, 3.5);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(x + w + 1.5, cy - 2.8);
    ctx.lineTo(x + w + 7.5, cy - 6.5);
    ctx.lineTo(x + w + 7.5, cy + 6.5);
    ctx.lineTo(x + w + 1.5, cy + 2.8);
    ctx.stroke();
    ctx.restore();
  }

  function drawHeaderCanvas(ctx, model, imgs, pal, FONT, W, STATUS_H, HEAD_H) {
    var headMid = STATUS_H + 47;
    // back chevron
    ctx.save();
    ctx.strokeStyle = pal.back;
    ctx.lineWidth = 2.6;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(28, headMid - 10);
    ctx.lineTo(19, headMid);
    ctx.lineTo(28, headMid + 10);
    ctx.stroke();
    ctx.restore();
    if (model.unread) {
      ctx.fillStyle = pal.back;
      ctx.font = '500 16px ' + FONT;
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.fillText(fitText(ctx, model.unread, 34), 36, headMid + 1);
    }
    drawFacetime(ctx, W - 18, headMid, pal.back);

    var avY = STATUS_H + 31;
    var headerImg = model.headerImage ? imgs[model.headerImage] : null;
    if (model.type === 'group' && !model.headerImage) {
      var list = model.groupAvatars || [];
      if (!list.length) list = [{ name: model.title, image: '' }];
      if (list.length === 1) {
        drawAvatar(ctx, list[0].image ? imgs[list[0].image] : null, list[0].name, W / 2, avY, 22, pal.avatarBg, pal.avatarInk, FONT);
      } else {
        var shown = list.slice(0, 3);
        var r = 19;
        var step = 18;
        var total = r * 2 + step * (shown.length - 1);
        var startX = W / 2 - total / 2 + r;
        for (var i = shown.length - 1; i >= 0; i--) {
          var cx = startX + i * step;
          ctx.fillStyle = pal.screen;
          ctx.beginPath();
          ctx.arc(cx, avY, r + 3, 0, Math.PI * 2);
          ctx.fill();
          drawAvatar(ctx, shown[i].image ? imgs[shown[i].image] : null, shown[i].name, cx, avY, r, pal.avatarBg, pal.avatarInk, FONT);
        }
      }
    } else {
      drawAvatar(ctx, headerImg, model.title, W / 2, avY, 23, pal.avatarBg, pal.avatarInk, FONT);
    }

    ctx.fillStyle = pal.ink;
    ctx.font = '600 15px ' + FONT;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    var title = fitText(ctx, model.title, 220);
    var tw = ctx.measureText(title).width;
    var totalW = tw + 12;
    var startTitle = W / 2 - totalW / 2;
    ctx.fillText(title, startTitle, STATUS_H + 61);
    ctx.fillStyle = pal.muted;
    ctx.font = '600 17px ' + FONT;
    ctx.fillText('›', startTitle + tw + 3, STATUS_H + 58);

    ctx.fillStyle = pal.line;
    ctx.fillRect(0, STATUS_H + HEAD_H - 1, W, 1);
  }

  function drawInputCanvas(ctx, model, pal, FONT, W, H, INPUT_H) {
    var top = H - INPUT_H;
    ctx.fillStyle = pal.screen;
    ctx.fillRect(0, top, W, INPUT_H);
    ctx.fillStyle = pal.line;
    ctx.fillRect(0, top, W, 1);
    var cy = top + 32;

    // camera icon
    ctx.save();
    ctx.fillStyle = pal.muted;
    var camX = 20;
    roundRect(ctx, camX, cy - 11, 27, 22, 5.5);
    ctx.fill();
    var bumpX = camX + 8;
    roundRect(ctx, bumpX, cy - 14, 11, 6, 2);
    ctx.fill();
    ctx.fillStyle = pal.screen;
    ctx.beginPath();
    ctx.arc(camX + 13.5, cy, 5.6, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = pal.muted;
    ctx.beginPath();
    ctx.arc(camX + 13.5, cy, 3.1, 0, Math.PI * 2);
    ctx.fill();

    // app store icon
    var appX = 70;
    ctx.fillStyle = pal.muted;
    ctx.beginPath();
    ctx.arc(appX, cy, 15, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = pal.screen;
    ctx.font = '700 17px ' + FONT;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('A', appX, cy + 1);
    ctx.restore();

    // input pill
    var fieldX = 101, fieldW = W - fieldX - 18, fieldH = 38, fieldY = cy - fieldH / 2;
    roundRect(ctx, fieldX, fieldY, fieldW, fieldH, 19);
    ctx.strokeStyle = pal.fieldLine;
    ctx.lineWidth = 1.2;
    ctx.stroke();
    ctx.fillStyle = pal.muted;
    ctx.font = '15px ' + FONT;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(fitText(ctx, model.inputLabel, fieldW - 62), fieldX + 15, cy + 1);

    // waveform button inside pill
    var waveX = fieldX + fieldW - 23;
    ctx.fillStyle = pal.muted;
    ctx.beginPath();
    ctx.arc(waveX, cy, 14, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = pal.screen;
    var wb = [[-7, 4], [-3.5, 8], [0, 6], [3.5, 4]];
    wb.forEach(function (bar) {
      roundRect(ctx, waveX + bar[0] - 0.9, cy - bar[1] / 2, 1.8, bar[1], 0.9);
      ctx.fill();
    });

    // home indicator
    ctx.fillStyle = pal.ink;
    roundRect(ctx, W / 2 - 67, H - 13, 134, 5, 2.5);
    ctx.fill();
  }

  function drawTapbackCanvas(ctx, m, bx, by, bw, fill, ink, screen, FONT) {
    var reaction = reactionById(m.reaction);
    if (!reaction) return;
    var emoji = reaction.id === 'heart' || reaction.id === 'like' || reaction.id === 'dislike';
    if (reaction.id === 'haha') {
      fill = '#ffffff';
      ink = '#0a84ff';
    }
    ctx.save();
    ctx.font = emoji ? '13px "Segoe UI Emoji", "Apple Color Emoji", sans-serif' : '700 11px ' + FONT;
    var tw = ctx.measureText(reaction.symbol).width;
    var pw = Math.max(28, Math.ceil(tw) + 16);
    var ph = 26;
    var px = bx + bw - 16 - pw / 2;
    var py = by - 13;
    roundRect(ctx, px, py, pw, ph, 13);
    ctx.fillStyle = fill;
    ctx.fill();
    ctx.strokeStyle = screen;
    ctx.lineWidth = 2.5;
    ctx.stroke();
    ctx.fillStyle = ink;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(reaction.symbol, px + pw / 2, py + ph / 2 + 1);
    ctx.restore();
  }

  function drawChatCanvas(model, imgs) {
    var W = 390, STATUS_H = 54, HEADER_H = 96, TOP = STATUS_H + HEADER_H, INPUT_H = 92;
    var PAD = 16, MAXW = 282, GROUP_LEFT_MAX = 246;
    var FONT = '-apple-system, BlinkMacSystemFont, "Segoe UI", "Funnel Sans", Arial, sans-serif';
    var pal = exportPalette(model.theme, model.bubbles);
    var measure = document.createElement('canvas').getContext('2d');
    var items = [];
    var cursor = 0;
    var prevKey = '';

    model.messages.forEach(function (m) {
      if (m.type === 'timestamp' || m.type === 'system') {
        var tGap = cursor === 0 ? 2 : 6;
        if (m.type === 'system') {
          measure.font = '12px ' + FONT;
          var sysLines = wrapText(measure, m.text || '', W - 64);
          if (!sysLines.length) sysLines = [''];
          var sysH = sysLines.length * 17 + 12;
          items.push({ type: 'system', lines: sysLines, text: m.text, gap: tGap, h: sysH });
          cursor += tGap + sysH;
        } else {
          items.push({ type: 'timestamp', lines: [m.text], text: m.text, gap: tGap, h: 26 });
          cursor += tGap + 26;
        }
        prevKey = '';
        return;
      }
      var key = m.side + '|' + (m.senderName || '');
      var same = prevKey === key && key !== '';
      var gap = cursor === 0 ? 4 : same ? 3 : 11;
      var maxW = model.type === 'group' && m.side === 'left' ? GROUP_LEFT_MAX : MAXW;
      var item = { type: 'message', m: m, gap: gap, maxW: maxW };

      if (m.kind === 'typing') {
        item.bubbleW = 58;
        item.bubbleH = 36;
      } else if (m.kind === 'photo') {
        var img = m.photo ? imgs[m.photo] : null;
        var iw = 214, ih = 190;
        if (img && img.naturalWidth) {
          var s = Math.min(214 / img.naturalWidth, 256 / img.naturalHeight);
          iw = img.naturalWidth * s;
          ih = img.naturalHeight * s;
        }
        item.img = img;
        item.imgW = iw;
        item.imgH = ih;
        measure.font = '16px ' + FONT;
        var capLines = m.text ? wrapText(measure, m.text, Math.max(80, maxW - 26)) : [];
        var capW = 0;
        capLines.forEach(function (line) {
          capW = Math.max(capW, measure.measureText(line).width);
        });
        item.capLines = capLines;
        item.bubbleW = Math.min(maxW, Math.max(iw + 4, capLines.length ? Math.ceil(capW) + 26 : 0));
        item.bubbleH = ih + 4 + (capLines.length ? capLines.length * 20 + 10 : 0);
      } else if (m.kind === 'voice') {
        item.bubbleW = 210;
        item.bubbleH = 42;
      } else {
        measure.font = '16px ' + FONT;
        var lines = wrapText(measure, m.text, maxW - 26);
        var lineW = 0;
        lines.forEach(function (line) {
          lineW = Math.max(lineW, measure.measureText(line).width);
        });
        item.lines = lines;
        item.bubbleW = Math.min(maxW, Math.max(38, Math.ceil(lineW) + 26));
        item.bubbleH = lines.length * 21 + 16;
      }

      item.showName = model.type === 'group' && m.side === 'left' && m.first;
      item.showAvatar = model.type === 'group' && m.side === 'left' && m.last;
      var hasReaction = !!reactionById(m.reaction);
      item.reactPad = hasReaction && m.kind !== 'photo' && m.kind !== 'voice' && m.kind !== 'typing' ? 7 : 0;
      if (item.reactPad) item.bubbleH += item.reactPad;
      item.nameH = item.showName ? 17 : 0;
      item.tapH = hasReaction ? Math.max(0, 13 - item.nameH) : 0;
      item.receiptH = m.receipt ? 16 : 0;
      item.h = item.nameH + item.tapH + item.bubbleH + item.receiptH;
      items.push(item);
      cursor += gap + item.h;
      prevKey = key;
    });

    var offsets = [];
    var running = 0;
    items.forEach(function (it) {
      offsets.push(running);
      running += it.gap + it.h;
    });
    cursor = running;
    var contentNeeded = TOP + 16 + cursor + 16 + INPUT_H;
    var H = Math.max(MIN_EXPORT_H, Math.ceil(contentNeeded));
    var clamped = H > MAX_EXPORT_H;
    if (clamped) H = MAX_EXPORT_H;
    var BODY_BOTTOM = H - INPUT_H;
    var BODY_H = BODY_BOTTOM - TOP;
    var startY = TOP + 16;
    var startIndex = 0;
    if (TOP + 16 + cursor > BODY_BOTTOM - 16) {
      var avail = BODY_H - 32;
      startIndex = Math.max(0, items.length - 1);
      for (var si = 0; si < items.length; si++) {
        if (cursor - offsets[si] - items[si].gap <= avail) {
          startIndex = si;
          break;
        }
      }
    }

    var canvas = document.createElement('canvas');
    canvas.width = W * 2;
    canvas.height = H * 2;
    var ctx = canvas.getContext('2d');
    ctx.scale(2, 2);
    ctx.textBaseline = 'top';
    ctx.textAlign = 'left';
    ctx.fillStyle = pal.screen;
    ctx.fillRect(0, 0, W, H);

    drawStatusBarCanvas(ctx, model, pal, FONT, W, STATUS_H);
    drawHeaderCanvas(ctx, model, imgs, pal, FONT, W, STATUS_H, HEADER_H);

    ctx.save();
    ctx.beginPath();
    ctx.rect(0, TOP, W, BODY_H);
    ctx.clip();
    var y = startY - (startIndex > 0 && items[startIndex] ? items[startIndex].gap : 0);
    for (var itemIdx = startIndex; itemIdx < items.length; itemIdx++) {
      var item = items[itemIdx];
      y += item.gap;
      if (item.type === 'timestamp' || item.type === 'system') {
        ctx.fillStyle = pal.muted;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        if (item.type === 'system') {
          ctx.font = '12px ' + FONT;
          var sysStart = y + item.h / 2 - (item.lines.length - 1) * 8.5;
          item.lines.forEach(function (line, lineIdx) {
            ctx.fillText(line, W / 2, sysStart + lineIdx * 17);
          });
        } else {
          ctx.font = '11.5px ' + FONT;
          ctx.fillText(fitText(ctx, item.text, W - 52), W / 2, y + 13);
        }
        ctx.textAlign = 'left';
        ctx.textBaseline = 'top';
        y += item.h;
        continue;
      }
      var m = item.m;
      var isRight = m.side === 'right';
      var fill = isRight ? pal.outBg : pal.inBg;
      var ink = isRight ? pal.outInk : pal.inInk;
      var groupLeft = model.type === 'group' && m.side === 'left';
      var bx = isRight ? W - PAD - item.bubbleW : groupLeft ? PAD + 26 + 8 : PAD;
      var by = y + item.nameH + item.tapH;

      if (item.showAvatar) {
        drawAvatar(ctx, m.senderImage ? imgs[m.senderImage] : null, m.senderName, PAD + 13, by + item.bubbleH - 13, 13, pal.avatarBg, pal.avatarInk, FONT);
      }
      if (item.showName) {
        ctx.font = '12px ' + FONT;
        ctx.fillStyle = pal.muted;
        ctx.textAlign = 'left';
        ctx.textBaseline = 'top';
        ctx.fillText(fitText(ctx, m.senderName, W - PAD - bx - 8), bx + 8, y + 1);
      }

      bubblePath(ctx, bx, by, item.bubbleW, item.bubbleH, m.side, m.last);
      ctx.fillStyle = fill;
      ctx.fill();

      if (m.kind === 'typing') {
        var dotY = by + item.bubbleH / 2;
        var alphas = [0.45, 0.7, 0.95];
        for (var d = 0; d < 3; d++) {
          ctx.save();
          ctx.globalAlpha = alphas[d];
          ctx.fillStyle = pal.muted;
          ctx.beginPath();
          ctx.arc(bx + item.bubbleW / 2 - 9 + d * 9, dotY, 3.4, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        }
      } else if (m.kind === 'photo') {
        var px = bx + 2, py = by + 2;
        ctx.save();
        roundRect(ctx, px, py, item.imgW, item.imgH, 16);
        ctx.clip();
        if (item.img) drawCover(ctx, item.img, px, py, item.imgW, item.imgH);
        else {
          ctx.fillStyle = pal.avatarBg;
          ctx.fillRect(px, py, item.imgW, item.imgH);
        }
        ctx.restore();
        if (item.capLines && item.capLines.length) {
          ctx.fillStyle = ink;
          ctx.font = '16px ' + FONT;
          ctx.textAlign = 'left';
          ctx.textBaseline = 'top';
          var capY = py + item.imgH + 7;
          item.capLines.forEach(function (line, idx) {
            ctx.fillText(line, bx + 10, capY + idx * 20);
          });
        }
      } else if (m.kind === 'voice') {
        var midY = by + item.bubbleH / 2;
        ctx.save();
        ctx.strokeStyle = ink;
        ctx.fillStyle = ink;
        ctx.globalAlpha = 0.92;
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.arc(bx + 21, midY, 12, 0, Math.PI * 2);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(bx + 18.5, midY - 5);
        ctx.lineTo(bx + 26, midY);
        ctx.lineTo(bx + 18.5, midY + 5);
        ctx.closePath();
        ctx.fill();
        var barX = bx + 40;
        for (var b = 0; b < WAVE_BARS.length; b++) {
          var bh = WAVE_BARS[b] * 0.82;
          roundRect(ctx, barX, midY - bh / 2, 2.2, bh, 1.1);
          ctx.fill();
          barX += 4.3;
        }
        ctx.textAlign = 'right';
        ctx.textBaseline = 'middle';
        ctx.font = '12px ' + FONT;
        ctx.fillText(fitText(ctx, m.duration, 38), bx + item.bubbleW - 12, midY + 1);
        ctx.restore();
      } else {
        ctx.fillStyle = ink;
        ctx.font = '16px ' + FONT;
        ctx.textAlign = 'left';
        ctx.textBaseline = 'top';
        item.lines.forEach(function (line, idx) {
          ctx.fillText(line, bx + 13, by + 8 + (item.reactPad || 0) + idx * 21);
        });
      }

      drawTapbackCanvas(ctx, m, bx, by, item.bubbleW, fill, ink, pal.screen, FONT);

      if (m.receipt) {
        ctx.font = '11px ' + FONT;
        ctx.fillStyle = pal.muted;
        ctx.textAlign = 'right';
        ctx.textBaseline = 'top';
        ctx.fillText(fitText(ctx, m.receipt, item.bubbleW + 18), bx + item.bubbleW, by + item.bubbleH + 5);
        ctx.textAlign = 'left';
      }
      y += item.h;
    }
    ctx.restore();

    drawInputCanvas(ctx, model, pal, FONT, W, H, INPUT_H);
    canvas.chatClamped = clamped;
    canvas.chatHeight = H * 2;
    return canvas;
  }

  function exportModel(model) {
    return loadModelImages(model).then(function (imgs) {
      return new Promise(function (resolve, reject) {
        var canvas = drawChatCanvas(model, imgs);
        canvas.toBlob(function (blob) {
          if (!blob) {
            reject(new Error('Could not make the image. Try again.'));
            return;
          }
          resolve({ blob: blob, clamped: !!canvas.chatClamped, height: canvas.chatHeight });
        }, 'image/png');
      });
    });
  }

  /* ---------- browser history ---------- */

  function readHistory() {
    try {
      var rawHistory = localStorage.getItem(HISTORY_KEY);
      var list = rawHistory ? JSON.parse(rawHistory) : [];
      if (!Array.isArray(list)) return [];
      return list
        .filter(function (entry) {
          return entry && (entry.type === 'direct' || entry.type === 'group') && Array.isArray(entry.members) && Array.isArray(entry.messages);
        })
        .slice(0, HISTORY_LIMIT);
    } catch (error) {
      return [];
    }
  }

  function writeHistory(list) {
    var trimmed = list.slice(0, HISTORY_LIMIT);
    try {
      localStorage.setItem(HISTORY_KEY, JSON.stringify(trimmed));
    } catch (error) {
      try {
        localStorage.setItem(HISTORY_KEY, JSON.stringify(trimmed.slice(0, 1)));
      } catch (error2) {}
    }
  }

  function historySignature(entry) {
    return JSON.stringify([
      entry.type, entry.phone, entry.bubbles, entry.statusTime, entry.battery, entry.showSignal,
      entry.network, entry.island, entry.unread, entry.chatName || entry.groupName || '',
      entry.headerPhoto || entry.groupImage || '',
      (entry.members || []).map(function (m) { return [m.source, m.oc, m.name, m.nickname || '', m.image, m.side]; }),
      (entry.messages || []).map(function (m) {
        return [m.kind, m.senderId || '', m.text || '', m.reaction || '', m.receipt || '', m.duration || '', m.photo || ''];
      }),
    ]);
  }

  function serializeEntry() {
    var jobs = [];
    var headerPhoto = '';
    if (state.headerPhoto) {
      var hp = state.headerPhoto;
      if (hp.blob) {
        jobs.push(imageToDataUrl(hp.blob, 260).then(function (data) { headerPhoto = data; }));
      } else {
        headerPhoto = hp.url || hp.image || '';
      }
    }
    var members = state.members.map(function (member) {
      var out = {
        id: member.id, source: member.source, oc: member.oc || '', name: member.name, nickname: member.nickname || '', image: '',
        href: member.href || '', side: sideOfMember(member),
      };
      if (member.source === 'oc') {
        out.image = member.image || '';
      } else if (member.blob) {
        jobs.push(imageToDataUrl(member.blob, 200).then(function (data) { out.image = data; }));
      } else {
        out.image = member.url || member.image || '';
      }
      return out;
    });
    var messages = [];
    visibleMessages().forEach(function (msg) {
      if (msg.kind === 'timestamp' || msg.kind === 'system') {
        messages.push({ id: msg.id, kind: msg.kind, text: msg.text || '' });
        return;
      }
      var copy = {
        id: msg.id, kind: msg.kind || 'text', senderId: msg.senderId || '', text: msg.text || '',
        reaction: msg.reaction || '', receipt: msg.receipt || '',
        duration: msg.duration || '', photo: photoSrc(msg) || '',
      };
      if (msg.photo && msg.photo.blob) {
        jobs.push(imageToDataUrl(msg.photo.blob, 640).then(function (data) { copy.photo = data; }));
      }
      messages.push(copy);
    });
    return Promise.all(jobs).then(function () {
      return {
        at: Date.now(), seq: state.seq, type: state.type, phone: state.phone, bubbles: state.bubbles,
        statusTime: state.statusTime || '', battery: batteryPercent(), showSignal: !!state.showSignal,
        network: state.network, island: state.island, unread: state.unread || '', chatName: state.chatName || '',
        headerPhoto: headerPhoto, members: members, messages: messages,
      };
    });
  }

  function addToHistory() {
    return serializeEntry().then(function (entry) {
      var list = readHistory();
      if (list.length && historySignature(list[0]) === historySignature(entry)) list[0] = entry;
      else list.unshift(entry);
      writeHistory(list);
      renderHistory();
    });
  }

  function formatDate(ms) {
    var date = new Date(ms || Date.now());
    try {
      return date.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
    } catch (error) {
      return '';
    }
  }

  function entrySide(member, index) {
    if (member && (member.side === 'left' || member.side === 'right')) return member.side;
    return index % 2 === 1 ? 'right' : 'left';
  }

  function renderHistory() {
    if (!historyWrap || !historyList) return;
    var list = readHistory();
    if (!list.length) {
      historyWrap.hidden = true;
      historyList.innerHTML = '';
      return;
    }
    historyWrap.hidden = false;
    historyList.innerHTML = list
      .map(function (entry, index) {
        var title = 'Chat';
        if (entry.type === 'group') {
          title = String(entry.chatName || entry.groupName || '').trim() || 'Group chat';
        } else {
          var contact = null;
          entry.members.forEach(function (member, memberIdx) {
            if (!contact && entrySide(member, memberIdx) === 'left') contact = member;
          });
          if (!contact) contact = entry.members[0];
          title = (entry.chatName || '') || (contact ? contact.name : 'Chat');
        }
        var lines = entry.messages.filter(function (msg) { return msg.kind !== 'timestamp'; }).length;
        var meta =
          (entry.type === 'group' ? 'group chat' : '1-on-1 chat') + ' · ' +
          (entry.phone === 'dark' ? 'dark' : 'light') + ' · ' +
          (entry.bubbles === 'green' ? 'SMS' : 'iMessage') + ' · ' + lines + ' messages · ' + formatDate(entry.at);
        return (
          '<li class="fm-history-item">' +
          '<span class="fm-history-info"><strong>' + esc(title) + '</strong><span class="compose-hint">' + esc(meta) + '</span></span>' +
          '<span class="chat-history-actions">' +
          '<button type="button" class="btn btn-ghost btn-small" data-chat-history-load="' + index + '">load</button>' +
          '<button type="button" class="link-btn" data-chat-history-remove="' + index + '">remove</button>' +
          '</span></li>'
        );
      })
      .join('');
  }

  function maxIdNumber() {
    var max = 0;
    function scan(id) {
      var n = parseInt(String(id || '').replace(/[^0-9]/g, ''), 10);
      if (isFinite(n) && n > max) max = n;
    }
    state.members.forEach(function (member) { scan(member.id); });
    state.messages.forEach(function (msg) { scan(msg.id); });
    return max;
  }

  function loadEntry(entry) {
    state.type = entry.type === 'group' ? 'group' : 'direct';
    state.phone = entry.phone === 'dark' ? 'dark' : 'light';
    state.bubbles = entry.bubbles === 'green' ? 'green' : 'blue';
    state.statusTime = entry.statusTime || '';
    state.battery = entry.battery !== undefined ? clampBattery(entry.battery) : 82;
    state.showSignal = entry.showSignal !== false;
    state.network = entry.network === '5g' || entry.network === 'off' ? entry.network : 'wifi';
    state.island = entry.island === 'notch' ? 'notch' : 'island';
    state.unread = entry.unread || '';
    state.chatName = entry.chatName || entry.groupName || '';
    var headerSrc = entry.headerPhoto || entry.groupImage || '';
    state.headerPhoto = headerSrc ? { blob: null, ext: '', url: headerSrc, name: 'chat photo' } : null;
    state.members = entry.members.map(function (member, index) {
      var side = entrySide(member, index);
      if (member.source === 'oc') {
        return {
          id: member.id || nextId('p'), source: 'oc', oc: member.oc || '', name: member.name || 'Character',
          nickname: member.nickname || '', image: member.image || '', url: '', blob: null, ext: '', href: member.href || '', side: side,
        };
      }
      return {
        id: member.id || nextId('p'), source: 'custom', oc: '', name: member.name || 'Person', nickname: member.nickname || '', image: '',
        url: member.image || member.url || '', blob: null, ext: '', href: '', side: side,
      };
    });
    state.messages = entry.messages.map(function (msg) {
      var kind = msg.kind;
      if (kind === 'timestamp' || kind === 'system') {
        return { id: msg.id || nextId('m'), kind: kind, text: msg.text || '', photo: null, duration: '', reaction: '', receipt: '' };
      }
      if (kind !== 'photo' && kind !== 'voice' && kind !== 'typing') kind = 'text';
      var photo = '';
      if (kind === 'photo') photo = msg.photo || (msg.photoUrl || '');
      return {
        id: msg.id || nextId('m'), kind: kind, senderId: msg.senderId || '', text: msg.text || '',
        photo: photo ? { blob: null, ext: '', url: photo, name: 'photo' } : null,
        duration: msg.duration || (kind === 'voice' ? '0:14' : ''),
        reaction: reactionById(msg.reaction) ? msg.reaction : '',
        receipt: msg.receipt || '',
      };
    });
    state.seq = Math.max(Number(entry.seq) || 0, maxIdNumber());
    state.customPerson = null;
    state.selectedId = null;
    ['[data-chat-group-picture]', '[data-chat-person-photo]', '[data-chat-person-name]', '[data-chat-header-photo]'].forEach(function (sel) {
      var input = q(sel);
      if (input) input.value = '';
    });
    resetPersonPicker();
    syncAllControls();
    setMsg('chat loaded from history.', false);
  }

  function syncAllControls() {
    syncSetupUi();
    syncCustomPersonUi();
    renderPeopleList();
    renderRows();
    renderPreview();
    renderInspector();
  }

  /* ---------- events ---------- */

  function bindEvents() {
    controlsEl.addEventListener('pointerdown', startRowDrag);
    controlsEl.addEventListener('contextmenu', function (event) {
      var target = event.target;
      if (target && target.closest && target.closest('[data-chat-msg-drag]')) event.preventDefault();
    });
    controlsEl.addEventListener('keydown', function (event) {
      var target = event.target;
      var handle = target && target.closest ? target.closest('[data-chat-msg-drag]') : null;
      if (!handle) return;
      if (event.key !== 'ArrowUp' && event.key !== 'ArrowDown') return;
      if (rowDrag) return;
      event.preventDefault();
      var handleId = handle.getAttribute('data-chat-msg-drag');
      moveMessage(handleId, event.key === 'ArrowUp' ? 'up' : 'down');
      var nextHandle = controlsEl.querySelector('[data-chat-msg-drag="' + handleId + '"]');
      if (nextHandle) {
        try { nextHandle.focus({ preventScroll: true }); } catch (error) {}
      }
    });

    controlsEl.addEventListener('click', function (event) {
      var target = event.target;
      if (!target || !target.closest) return;
      var typeBtn = target.closest('[data-chat-type]');
      if (typeBtn) {
        setChatType(typeBtn.getAttribute('data-chat-type'));
        return;
      }
      var phoneBtn = target.closest('[data-chat-phone]');
      if (phoneBtn) {
        state.phone = phoneBtn.getAttribute('data-chat-phone') === 'dark' ? 'dark' : 'light';
        setMsg('');
        syncSetupUi();
        renderPreview();
        return;
      }
      var bubblesBtn = target.closest('[data-chat-bubbles]');
      if (bubblesBtn) {
        state.bubbles = bubblesBtn.getAttribute('data-chat-bubbles') === 'green' ? 'green' : 'blue';
        setMsg('');
        syncSetupUi();
        renderPreview();
        return;
      }
      var islandBtn = target.closest('[data-chat-island]');
      if (islandBtn) {
        state.island = islandBtn.getAttribute('data-chat-island') === 'notch' ? 'notch' : 'island';
        syncSetupUi();
        renderPreview();
        return;
      }
      var netBtn = target.closest('[data-chat-network]');
      if (netBtn) {
        var net = netBtn.getAttribute('data-chat-network');
        state.network = net === '5g' || net === 'off' ? net : 'wifi';
        syncSetupUi();
        renderPreview();
        return;
      }
      var sideBtn = target.closest('[data-chat-person-side]');
      if (sideBtn) {
        toggleMemberSide(sideBtn.getAttribute('data-chat-person-side'));
        return;
      }
      if (target.closest('[data-chat-person-add]')) {
        addPerson();
        return;
      }
      var removePersonBtn = target.closest('[data-chat-remove-person]');
      if (removePersonBtn) {
        removePerson(removePersonBtn.getAttribute('data-chat-remove-person'));
        return;
      }
      var addBtn = target.closest('[data-chat-add-kind]');
      if (addBtn) {
        addMessage(addBtn.getAttribute('data-chat-add-kind'));
        return;
      }
      var removeMsgBtn = target.closest('[data-chat-msg-remove]');
      if (removeMsgBtn) {
        removeMessage(removeMsgBtn.getAttribute('data-chat-msg-remove'));
        return;
      }
      if (target.closest('[data-chat-header-photo-clear]')) {
        if (state.headerPhoto) revokeIfBlob(state.headerPhoto.url);
        state.headerPhoto = null;
        var hpi = q('[data-chat-header-photo]');
        if (hpi) hpi.value = '';
        syncHeaderPhotoUi();
        renderPreview();
        return;
      }
      var rowPhotoClear = target.closest('[data-chat-row-photo-clear]');
      if (rowPhotoClear) {
        clearRowPhoto(rowPhotoClear.getAttribute('data-chat-row-photo-clear'));
        return;
      }
      if (target.closest('[data-chat-person-photo-clear]')) {
        if (state.customPerson) revokeIfBlob(state.customPerson.url);
        state.customPerson = null;
        var ppi = q('[data-chat-person-photo]');
        if (ppi) ppi.value = '';
        syncCustomPersonUi();
        return;
      }
    });

    controlsEl.addEventListener('change', function (event) {
      var target = event.target;
      if (!target || !target.matches) return;
      if (target.matches('[data-chat-signal]')) {
        state.showSignal = !!target.checked;
        renderPreview();
        return;
      }
      if (target.matches('[data-chat-person]')) {
        syncCustomPersonUi();
        setMsg('');
        return;
      }
      if (target.matches('[data-chat-header-photo]')) {
        handleHeaderPhoto(target.files && target.files[0]);
        return;
      }
      if (target.matches('[data-chat-person-photo]')) {
        handlePersonPhoto(target.files && target.files[0]);
        return;
      }
      if (target.matches('[data-chat-row-photo]')) {
        var photoRow = target.closest('[data-chat-row]');
        var photoMsg = photoRow ? findMessage(photoRow.getAttribute('data-chat-row')) : null;
        handleRowPhoto(photoMsg, target.files && target.files[0]);
        return;
      }
      if (target.matches('[data-chat-row-sender]')) {
        var senderRow = target.closest('[data-chat-row]');
        var senderMsg = senderRow ? findMessage(senderRow.getAttribute('data-chat-row')) : null;
        if (!senderMsg) return;
        senderMsg.senderId = target.value;
        renderPreview();
        renderInspector();
        return;
      }
      if (target.matches('[data-chat-row-kind]')) {
        var kindRow = target.closest('[data-chat-row]');
        var kindMsg = kindRow ? findMessage(kindRow.getAttribute('data-chat-row')) : null;
        if (kindMsg) setMessageKind(kindMsg, target.value);
        return;
      }
      if (target.matches('[data-chat-row-reaction]')) {
        var reactionRow = target.closest('[data-chat-row]');
        var reactionMsg = reactionRow ? findMessage(reactionRow.getAttribute('data-chat-row')) : null;
        if (!reactionMsg) return;
        reactionMsg.reaction = target.value;
        renderPreview();
        renderInspector();
        return;
      }
    });

    controlsEl.addEventListener('input', function (event) {
      var target = event.target;
      if (!target || !target.matches) return;
      if (target.matches('[data-chat-chat-name]')) {
        state.chatName = target.value;
        renderPreview();
        return;
      }
      if (target.matches('[data-chat-unread]')) {
        state.unread = target.value;
        renderPreview();
        return;
      }
      if (target.matches('[data-chat-status-time]')) {
        state.statusTime = target.value;
        renderPreview();
        return;
      }
      if (target.matches('[data-chat-battery]')) {
        state.battery = clampBattery(target.value);
        renderPreview();
        return;
      }
      if (target.matches('[data-chat-person-nickname]')) {
        var nickMember = memberById(target.getAttribute('data-chat-person-nickname'));
        if (nickMember) {
          nickMember.nickname = target.value;
          refreshSenderSelects();
          renderPreview();
          renderInspector();
        }
        return;
      }
      var row = target.closest('[data-chat-row]');
      var msg = row ? findMessage(row.getAttribute('data-chat-row')) : null;
      if (!msg) return;
      if (target.matches('[data-chat-row-text]')) {
        msg.text = target.value;
        autoGrow(target);
        renderPreview();
        if (state.selectedId === msg.id) {
          var inspectText = inspectorEl ? inspectorEl.querySelector('[data-chat-inspect-text]') : null;
          if (inspectText && inspectText.value !== msg.text) inspectText.value = msg.text;
        }
        return;
      }
      if (target.matches('[data-chat-row-duration]')) {
        msg.duration = target.value;
        renderPreview();
        if (state.selectedId === msg.id) {
          var inspectDur = inspectorEl ? inspectorEl.querySelector('[data-chat-inspect-duration]') : null;
          if (inspectDur && inspectDur.value !== msg.duration) inspectDur.value = msg.duration;
        }
        return;
      }
      if (target.matches('[data-chat-row-receipt]')) {
        msg.receipt = target.value;
        renderPreview();
      }
    });

    previewEl.addEventListener('click', function (event) {
      var target = event.target;
      if (!target || !target.closest) return;
      var tap = target.closest('[data-chat-tapback-remove]');
      if (tap) {
        var tapMsg = findMessage(tap.getAttribute('data-chat-tapback-remove'));
        if (tapMsg) {
          tapMsg.reaction = '';
          renderRows();
          renderPreview();
          renderInspector();
        }
        return;
      }
      var bubble = target.closest('[data-chat-bubble-id]');
      if (bubble) selectMessage(bubble.getAttribute('data-chat-bubble-id'));
    });

    previewEl.addEventListener('keydown', function (event) {
      if (event.key !== 'Enter' && event.key !== ' ') return;
      var target = event.target;
      if (!target || !target.closest) return;
      var bubble = target.closest('[data-chat-bubble-id]');
      if (!bubble) return;
      event.preventDefault();
      selectMessage(bubble.getAttribute('data-chat-bubble-id'));
    });

    if (inspectorEl) {
      inspectorEl.addEventListener('click', function (event) {
        var target = event.target;
        if (!target || !target.closest) return;
        if (target.closest('[data-chat-inspect-close]')) {
          state.selectedId = null;
          renderPreview();
          renderInspector();
          return;
        }
        var msg = state.selectedId ? findMessage(state.selectedId) : null;
        if (!msg) return;
        var reactionBtn = target.closest('[data-chat-inspect-reaction]');
        if (reactionBtn) {
          var rid = reactionBtn.getAttribute('data-chat-inspect-reaction');
          msg.reaction = msg.reaction === rid ? '' : rid;
          renderRows();
          renderPreview();
          renderInspector();
          return;
        }
        var move = target.closest('[data-chat-inspect-move]');
        if (move) {
          if (!move.disabled) moveMessage(msg.id, move.getAttribute('data-chat-inspect-move'));
          return;
        }
        if (target.closest('[data-chat-inspect-delete]')) {
          removeMessage(msg.id);
        }
      });

      inspectorEl.addEventListener('input', function (event) {
        var target = event.target;
        if (!target || !target.matches) return;
        var msg = state.selectedId ? findMessage(state.selectedId) : null;
        if (!msg) return;
        if (target.matches('[data-chat-inspect-text]')) {
          msg.text = target.value;
          syncEditorField(msg, 'data-chat-row-text', msg.text);
          renderPreview();
          return;
        }
        if (target.matches('[data-chat-inspect-duration]')) {
          msg.duration = target.value;
          syncEditorField(msg, 'data-chat-row-duration', msg.duration);
          renderPreview();
        }
      });
    }

    if (downloadBtn) downloadBtn.addEventListener('click', onDownload);

    if (historyWrap) {
      historyWrap.addEventListener('click', function (event) {
        var target = event.target;
        if (!target || !target.closest) return;
        if (target.closest('[data-chat-history-clear]')) {
          try { localStorage.removeItem(HISTORY_KEY); } catch (error) {}
          renderHistory();
          setMsg('chat history cleared.', false);
          return;
        }
        var loadBtn = target.closest('[data-chat-history-load]');
        if (loadBtn) {
          var list = readHistory();
          var entry = list[parseInt(loadBtn.getAttribute('data-chat-history-load'), 10)];
          if (entry) loadEntry(entry);
          return;
        }
        var removeBtn = target.closest('[data-chat-history-remove]');
        if (removeBtn) {
          var idx = parseInt(removeBtn.getAttribute('data-chat-history-remove'), 10);
          var entries = readHistory();
          if (!isFinite(idx)) return;
          entries.splice(idx, 1);
          writeHistory(entries);
          renderHistory();
        }
      });
    }
  }

  function onDownload() {
    if (!state.members.length) {
      setMsg('Add at least one person first.', true);
      return;
    }
    if (!visibleMessages().length) {
      setMsg('Add at least one message, photo, voice note, typing bubble, or timestamp first.', true);
      return;
    }
    if (downloadBtn) downloadBtn.disabled = true;
    setMsg('making the screenshot…');
    var model = buildModel();
    exportModel(model)
      .then(function (out) {
        var blob = out.blob;
        var url = URL.createObjectURL(blob);
        var link = document.createElement('a');
        link.href = url;
        link.download = slugify(model.title) + '-chat.png';
        document.body.appendChild(link);
        link.click();
        link.remove();
        setTimeout(function () { URL.revokeObjectURL(url); }, 1500);
        return addToHistory().then(function () {
          if (downloadBtn) downloadBtn.disabled = false;
          setMsg(out.clamped
            ? 'screenshot downloaded (oldest part trimmed at the ' + (MAX_EXPORT_H * 2) + ' px limit). history updated.'
            : 'screenshot downloaded. history updated.', false);
        });
      })
      .catch(function (error) {
        if (downloadBtn) downloadBtn.disabled = false;
        setMsg((error && error.message) || 'Could not make the image. Try again.', true);
      });
  }

  renderControls();
  bindEvents();
  syncAllControls();
  renderHistory();
})();
