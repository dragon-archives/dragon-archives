// Fake chat maker on /chart/chat/.
// iMessage-style builder: type messages straight into inline rows, choose
// which side each person is on, and download the phone screen as a PNG.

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
  var msgEl = root.querySelector('[data-chat-msg]');
  var downloadBtn = root.querySelector('[data-chat-download]');
  var historyWrap = root.querySelector('[data-chat-history]');
  var historyList = root.querySelector('[data-chat-history-list]');

  var HISTORY_KEY = 'zay-chat-history';
  var HISTORY_LIMIT = 3;
  var MAX_PEOPLE = 16;

  var SIGNAL_SVG =
    '<svg viewBox="0 0 18 12" aria-hidden="true"><rect x="0" y="8" width="3" height="4" rx="1" fill="currentColor"/><rect x="5" y="6" width="3" height="6" rx="1" fill="currentColor"/><rect x="10" y="3.5" width="3" height="8.5" rx="1" fill="currentColor"/><rect x="15" y="1" width="3" height="11" rx="1" fill="currentColor"/></svg>';
  var WIFI_SVG =
    '<svg viewBox="0 0 18 12" aria-hidden="true"><path d="M1.4 4.2a10.8 10.8 0 0 1 15.2 0" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"/><path d="M4.3 7.2a6.7 6.7 0 0 1 9.4 0" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"/><circle cx="9" cy="10.3" r="1.3" fill="currentColor"/></svg>';
  var BATTERY_SVG =
    '<svg viewBox="0 0 26 12" aria-hidden="true"><rect x="0.8" y="0.8" width="22" height="10.4" rx="3" fill="none" stroke="currentColor" stroke-width="1.4"/><rect x="2.6" y="2.6" width="15.5" height="6.8" rx="1.5" fill="currentColor"/><rect x="23.8" y="4" width="2" height="4" rx="1" fill="currentColor"/></svg>';
  var VIDEO_SVG =
    '<svg viewBox="0 0 24 16" aria-hidden="true"><rect x="1" y="2" width="15" height="12" rx="3.2" fill="currentColor"/><path d="M17.5 5.5 22.5 2.6v10.8l-5-2.9z" fill="currentColor"/></svg>';

  var state = {
    seq: 0,
    type: 'direct',
    phone: 'light',
    bubbles: 'blue',
    statusTime: '',
    groupName: '',
    groupImage: null,
    members: [],
    messages: [],
    customPerson: null,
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
    msgEl.className = 'compose-hint' + (isError ? ' is-error' : text ? ' is-ok' : '');
  }

  function nextId(prefix) {
    state.seq += 1;
    return prefix + state.seq;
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

  function senderName(id) {
    var member = memberById(id);
    return member ? member.name : 'unknown';
  }

  function snippet(text) {
    var flat = String(text == null ? '' : text)
      .replace(/\s+/g, ' ')
      .trim();
    if (!flat) return '(empty)';
    return flat.length > 28 ? flat.slice(0, 28) + '…' : flat;
  }

  function findMessage(id) {
    for (var i = 0; i < state.messages.length; i++) {
      if (state.messages[i].id === id) return state.messages[i];
    }
    return null;
  }

  function visibleMessages() {
    return state.messages.filter(function (msg) {
      return String(msg.text || '').trim() !== '';
    });
  }

  function replyInfo(msg) {
    if (!msg || !msg.replyTo) return null;
    var target = findMessage(msg.replyTo);
    if (!target || target.kind !== 'message' || !String(target.text || '').trim()) return null;
    return { name: senderName(target.senderId), text: String(target.text || '').trim() };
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
      '<span class="chat-block-title">chat setup</span>' +
      '<div class="chat-option-grid">' +
      '<div class="compose-field">' +
      '<span class="compose-label">chat type</span>' +
      '<div class="chat-seg-row" data-chat-type-group>' +
      '<button type="button" class="btn btn-ghost btn-small chat-toggle-btn" data-chat-type="direct">direct chat</button>' +
      '<button type="button" class="btn btn-ghost btn-small chat-toggle-btn" data-chat-type="group">group chat</button>' +
      '</div>' +
      '</div>' +
      '<div class="compose-field">' +
      '<span class="compose-label">phone look</span>' +
      '<div class="chat-seg-row" data-chat-phone-group>' +
      '<button type="button" class="btn btn-ghost btn-small chat-toggle-btn" data-chat-phone="light">light</button>' +
      '<button type="button" class="btn btn-ghost btn-small chat-toggle-btn" data-chat-phone="dark">dark</button>' +
      '</div>' +
      '</div>' +
      '</div>' +
      '<div class="chat-option-grid">' +
      '<div class="compose-field">' +
      '<span class="compose-label">bubble colour</span>' +
      '<div class="chat-seg-row" data-chat-bubbles-group>' +
      '<button type="button" class="btn btn-ghost btn-small chat-toggle-btn" data-chat-bubbles="blue">blue · iMessage</button>' +
      '<button type="button" class="btn btn-ghost btn-small chat-toggle-btn" data-chat-bubbles="green">green · text</button>' +
      '</div>' +
      '</div>' +
      '<div class="compose-field chat-status-time-field">' +
      '<label class="compose-label" for="chat-status-time">status bar time <span class="compose-opt">(optional)</span></label>' +
      '<input class="compose-input" id="chat-status-time" type="text" maxlength="8" placeholder="9:41" data-chat-status-time>' +
      '</div>' +
      '</div>' +
      '<div class="compose-field" data-chat-group-fields hidden>' +
      '<label class="compose-label" for="chat-group-name">group name <span class="compose-opt">(optional)</span></label>' +
      '<input class="compose-input" id="chat-group-name" type="text" maxlength="50" placeholder="like Storm Squad" data-chat-group-name>' +
      '</div>' +
      '<div class="compose-field" data-chat-group-picture-field hidden>' +
      '<label class="compose-label" for="chat-group-picture">group picture <span class="compose-opt">(optional)</span></label>' +
      '<input class="compose-file" id="chat-group-picture" type="file" accept="image/png,image/jpeg,image/webp,image/gif" data-chat-group-picture>' +
      '<p class="compose-hint" data-chat-group-picture-note hidden></p>' +
      '<button type="button" class="link-btn" data-chat-group-picture-clear hidden>remove picture</button>' +
      '</div>' +
      '</div>' +
      '<div class="chat-block">' +
      '<span class="chat-block-title">people</span>' +
      '<p class="compose-hint">Pick a wiki character, or choose <strong>other</strong> for your own photo and name. Press a person\'s <strong>left</strong> or <strong>right</strong> button to choose their side. In a direct chat, the two people swap sides.</p>' +
      '<div class="chat-person-add-row">' +
      '<div class="compose-field">' +
      '<label class="compose-label" for="chat-person">add a person</label>' +
      '<select class="compose-input compose-select" id="chat-person" data-chat-person data-picker data-picker-rich data-picker-search>' +
      '<option value="">choose a character or Other…</option>' +
      ocOptions +
      '<option value="__custom">other (custom photo + name)</option>' +
      '</select>' +
      '</div>' +
      '<button type="button" class="btn btn-ghost btn-small" data-chat-person-add>add person</button>' +
      '</div>' +
      '<div class="chat-person-other" data-chat-person-other hidden>' +
      '<div class="compose-field">' +
      '<label class="compose-label" for="chat-person-name">name <span class="compose-opt">(required)</span></label>' +
      '<input class="compose-input" id="chat-person-name" type="text" maxlength="40" placeholder="write the name" data-chat-person-name>' +
      '</div>' +
      '<div class="compose-field">' +
      '<label class="compose-label" for="chat-person-photo">photo <span class="compose-opt">(optional)</span></label>' +
      '<input class="compose-file" id="chat-person-photo" type="file" accept="image/png,image/jpeg,image/webp,image/gif" data-chat-person-photo>' +
      '<p class="compose-hint" data-chat-person-photo-note hidden></p>' +
      '<button type="button" class="link-btn" data-chat-person-photo-clear hidden>remove picture</button>' +
      '</div>' +
      '</div>' +
      '<ul class="chat-people-list" data-chat-people-list hidden></ul>' +
      '</div>' +
      '<div class="chat-block">' +
      '<span class="chat-block-title">messages</span>' +
      '<p class="compose-hint">Type each line right in the list. The preview updates as you type. Use <strong>↑</strong> and <strong>↓</strong> to move a line. Time and reply are optional.</p>' +
      '<ul class="chat-rows" data-chat-rows hidden></ul>' +
      '<div class="chat-rows-empty" data-chat-rows-empty>' +
      '<p>No lines yet. Add a person, then press <strong>+ add message</strong>.</p>' +
      '</div>' +
      '<div class="chat-actions-row">' +
      '<button type="button" class="btn btn-ghost btn-small" data-chat-message-add>+ add message</button>' +
      '<button type="button" class="btn btn-ghost btn-small" data-chat-system-add>+ add system line</button>' +
      '</div>' +
      '</div>';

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
        canvas.getContext('2d').drawImage(img, 0, 0, cw, ch);
        URL.revokeObjectURL(url);
        try {
          resolve(canvas.toDataURL('image/png'));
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

  function syncGroupPictureUi() {
    var note = q('[data-chat-group-picture-note]');
    var clear = q('[data-chat-group-picture-clear]');
    if (note) {
      note.hidden = !state.groupImage;
      note.textContent = state.groupImage ? 'group picture added.' : '';
      note.className = 'compose-hint' + (state.groupImage ? ' is-ok' : '');
    }
    if (clear) clear.hidden = !state.groupImage;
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
    var typeButtons = controlsEl.querySelectorAll('[data-chat-type]');
    Array.prototype.forEach.call(typeButtons, function (btn) {
      var on = btn.getAttribute('data-chat-type') === state.type;
      btn.classList.toggle('is-active', on);
      btn.setAttribute('aria-pressed', on ? 'true' : 'false');
    });
    var phoneButtons = controlsEl.querySelectorAll('[data-chat-phone]');
    Array.prototype.forEach.call(phoneButtons, function (btn) {
      var on = btn.getAttribute('data-chat-phone') === state.phone;
      btn.classList.toggle('is-active', on);
      btn.setAttribute('aria-pressed', on ? 'true' : 'false');
    });
    var bubbleButtons = controlsEl.querySelectorAll('[data-chat-bubbles]');
    Array.prototype.forEach.call(bubbleButtons, function (btn) {
      var on = btn.getAttribute('data-chat-bubbles') === state.bubbles;
      btn.classList.toggle('is-active', on);
      btn.setAttribute('aria-pressed', on ? 'true' : 'false');
    });
    var groupFields = q('[data-chat-group-fields]');
    var groupPicField = q('[data-chat-group-picture-field]');
    if (groupFields) groupFields.hidden = state.type !== 'group';
    if (groupPicField) groupPicField.hidden = state.type !== 'group';
    var groupNameInput = q('[data-chat-group-name]');
    if (groupNameInput) groupNameInput.value = state.groupName || '';
    var statusInput = q('[data-chat-status-time]');
    if (statusInput) statusInput.value = state.statusTime || '';
    syncGroupPictureUi();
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
        var initial = (member.name || '?').trim().slice(0, 1).toUpperCase() || '?';
        var thumb = img
          ? '<img class="chat-person-avatar" src="' + esc(img) + '" alt="">'
          : '<span class="chat-person-avatar" aria-hidden="true">' + esc(initial) + '</span>';
        var sideLabel = side === 'left' ? '← left' : 'right →';
        return (
          '<li class="chat-person-item">' +
          thumb +
          '<span class="chat-person-info"><strong>' +
          esc(member.name) +
          '</strong><span class="chat-person-meta">' +
          (member.source === 'oc' ? 'wiki character' : 'custom person') +
          '</span></span>' +
          '<button type="button" class="chat-side-btn chat-side-btn--' +
          side +
          '" data-chat-person-side="' +
          esc(member.id) +
          '" title="Switch ' +
          esc(member.name) +
          ' to the ' +
          next +
          ' side" aria-label="' +
          esc(member.name) +
          ' is on the ' +
          side +
          '. Switch to the ' +
          next +
          ' side.">' +
          sideLabel +
          '</button>' +
          '<button type="button" class="link-btn" data-chat-remove-person="' +
          esc(member.id) +
          '">remove</button>' +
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
      setMsg('A direct chat has 2 people. Switch to group chat to add more, or remove someone first.', true);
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
        id: nextId('p'),
        source: 'custom',
        oc: '',
        name: name,
        image: '',
        url: cp ? cp.url : '',
        blob: cp ? cp.blob : null,
        ext: cp ? cp.ext : '',
        href: '',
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
        id: nextId('p'),
        source: 'oc',
        oc: oc.slug,
        name: oc.name,
        image: oc.portrait || '',
        url: '',
        blob: null,
        ext: '',
        href: oc.href || '',
        side: nextSideForNewMember(),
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
        id: rowId,
        kind: 'message',
        senderId: member.id,
        text: '',
        time: '',
        replyTo: '',
      });
      renderRows();
      renderPreview();
      focusRow(rowId);
    } else {
      renderPreview();
    }
  }

  function removePerson(id) {
    var before = state.members.length;
    state.members = state.members.filter(function (member) {
      return member.id !== id;
    });
    if (state.members.length === before) return;
    var removedMsgIds = {};
    state.messages.forEach(function (msg) {
      if (msg.kind === 'message' && msg.senderId === id) removedMsgIds[msg.id] = true;
    });
    state.messages = state.messages.filter(function (msg) {
      return !(msg.kind === 'message' && msg.senderId === id);
    });
    state.messages.forEach(function (msg) {
      if (msg.replyTo && removedMsgIds[msg.replyTo]) msg.replyTo = '';
    });
    setMsg('');
    renderPeopleList();
    renderRows();
    renderPreview();
  }

  function handleGroupPicture(file) {
    if (!file) return;
    var input = q('[data-chat-group-picture]');
    setMsg('preparing picture…');
    prepareFile(file)
      .then(function (out) {
        if (state.groupImage) revokeIfBlob(state.groupImage.url);
        state.groupImage = {
          blob: out.blob,
          ext: out.ext,
          url: URL.createObjectURL(out.blob),
          name: file.name || 'group picture',
        };
        if (input) input.value = '';
        setMsg('');
        syncGroupPictureUi();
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
        state.customPerson = {
          blob: out.blob,
          ext: out.ext,
          url: URL.createObjectURL(out.blob),
          name: file.name || 'person photo',
        };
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
      setMsg('A direct chat has 2 people. Remove extra people first, or keep group chat.', true);
      return;
    }
    state.type = type;
    if (type === 'direct' && state.members.length === 2) {
      var firstSide = sideOfMember(state.members[0]);
      if (sideOfMember(state.members[1]) === firstSide) {
        state.members[1].side = firstSide === 'left' ? 'right' : 'left';
      }
    }
    setMsg('');
    syncSetupUi();
    renderPeopleList();
    renderPreview();
  }

  /* ---------- inline message rows ---------- */

  function senderOptionsHtml(selectedId) {
    if (!state.members.length) return '<option value="">add a person first</option>';
    return state.members
      .map(function (member) {
        return (
          '<option value="' +
          esc(member.id) +
          '"' +
          (member.id === selectedId ? ' selected' : '') +
          '>' +
          esc(member.name) +
          '</option>'
        );
      })
      .join('');
  }

  function replyOptionsHtml(msg) {
    var opts = ['<option value="">reply to…</option>'];
    state.messages.forEach(function (item) {
      if (item.kind !== 'message' || item.id === msg.id) return;
      opts.push(
        '<option value="' +
          esc(item.id) +
          '"' +
          (item.id === msg.replyTo ? ' selected' : '') +
          '>' +
          esc(senderName(item.senderId) + ': ' + snippet(item.text)) +
          '</option>'
      );
    });
    return opts.join('');
  }

  function rowToolsHtml(msg, index) {
    var first = index === 0;
    var last = index === state.messages.length - 1;
    return (
      '<span class="chat-row-tools">' +
      '<button type="button" class="chat-row-tool" data-chat-msg-move="up" data-chat-msg-id="' +
      esc(msg.id) +
      '" title="Move up" aria-label="Move line up"' +
      (first ? ' disabled' : '') +
      '>↑</button>' +
      '<button type="button" class="chat-row-tool" data-chat-msg-move="down" data-chat-msg-id="' +
      esc(msg.id) +
      '" title="Move down" aria-label="Move line down"' +
      (last ? ' disabled' : '') +
      '>↓</button>' +
      '<button type="button" class="chat-row-remove" data-chat-msg-remove="' +
      esc(msg.id) +
      '" title="Remove line" aria-label="Remove line">✕</button>' +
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
        if (msg.kind === 'system') {
          return (
            '<li class="chat-row chat-row--system" data-chat-row="' +
            esc(msg.id) +
            '">' +
            '<span class="chat-row-badge">system</span>' +
            '<input class="compose-input chat-row-system-text" type="text" maxlength="120" placeholder="like Zayn joined the chat" value="' +
            esc(msg.text || '') +
            '" data-chat-row-text aria-label="System line text">' +
            '<input class="compose-input chat-row-time" type="text" maxlength="12" placeholder="time" value="' +
            esc(msg.time || '') +
            '" data-chat-row-time aria-label="Time">' +
            rowToolsHtml(msg, index) +
            '</li>'
          );
        }
        return (
          '<li class="chat-row" data-chat-row="' +
          esc(msg.id) +
          '">' +
          '<textarea class="compose-input compose-textarea chat-row-text" rows="1" maxlength="400" placeholder="write the message…" data-chat-row-text aria-label="Message text">' +
          esc(msg.text || '') +
          '</textarea>' +
          '<div class="chat-row-foot">' +
          '<select class="compose-input compose-select chat-row-sender" data-chat-row-sender aria-label="Sender">' +
          senderOptionsHtml(msg.senderId) +
          '</select>' +
          '<input class="compose-input chat-row-time" type="text" maxlength="12" placeholder="time" value="' +
          esc(msg.time || '') +
          '" data-chat-row-time aria-label="Time">' +
          '<select class="compose-input compose-select chat-row-reply" data-chat-row-reply aria-label="Reply to">' +
          replyOptionsHtml(msg) +
          '</select>' +
          rowToolsHtml(msg, index) +
          '</div>' +
          '</li>'
        );
      })
      .join('');
    autoGrowAll();
  }

  function autoGrow(el) {
    if (!el || el.tagName !== 'TEXTAREA') return;
    el.style.height = 'auto';
    el.style.height = Math.min(180, Math.max(38, el.scrollHeight)) + 'px';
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

  function updateReplyOptionLabels(msg) {
    if (!msg || msg.kind !== 'message') return;
    var label = senderName(msg.senderId) + ': ' + snippet(msg.text);
    var selects = controlsEl.querySelectorAll('[data-chat-row-reply]');
    Array.prototype.forEach.call(selects, function (select) {
      Array.prototype.forEach.call(select.options, function (opt) {
        if (opt.value === msg.id) opt.textContent = label;
      });
    });
  }

  function addMessage() {
    if (!state.members.length) {
      setMsg('Add a person first.', true);
      return;
    }
    var sender = state.members[0];
    var last = null;
    for (var i = state.messages.length - 1; i >= 0; i--) {
      if (state.messages[i].kind === 'message') {
        last = state.messages[i];
        break;
      }
    }
    if (last) {
      var lastSender = memberById(last.senderId);
      var lastSide = lastSender ? sideOfMember(lastSender) : 'left';
      var opposite = null;
      state.members.forEach(function (member) {
        if (!opposite && sideOfMember(member) !== lastSide) opposite = member;
      });
      if (opposite) sender = opposite;
      else if (lastSender) sender = lastSender;
    }
    var id = nextId('m');
    state.messages.push({
      id: id,
      kind: 'message',
      senderId: sender.id,
      text: '',
      time: '',
      replyTo: '',
    });
    setMsg('');
    renderRows();
    renderPreview();
    focusRow(id);
  }

  function addSystem() {
    var id = nextId('m');
    state.messages.push({
      id: id,
      kind: 'system',
      text: '',
      time: '',
    });
    setMsg('');
    renderRows();
    renderPreview();
    focusRow(id);
  }

  function removeMessage(id) {
    state.messages = state.messages.filter(function (msg) {
      return msg.id !== id;
    });
    state.messages.forEach(function (msg) {
      if (msg.replyTo === id) msg.replyTo = '';
    });
    setMsg('');
    renderRows();
    renderPreview();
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
  }

  /* ---------- preview ---------- */

  function statusTimeText() {
    return String(state.statusTime || '').trim() || '9:41';
  }

  function chatHeader() {
    if (state.type === 'group') {
      var title = (state.groupName || '').trim() || 'Group chat';
      var image = state.groupImage ? state.groupImage.url || state.groupImage.image || '' : '';
      if (!image && state.members.length) image = memberImageSrc(state.members[0]);
      var count = state.members.length;
      return {
        title: title,
        subtitle: count ? count + (count === 1 ? ' member' : ' members') : 'group chat',
        image: image,
      };
    }
    var contact = null;
    state.members.forEach(function (member) {
      if (!contact && sideOfMember(member) === 'left') contact = member;
    });
    if (!contact) contact = state.members[0] || null;
    return {
      title: contact ? contact.name : 'Chat',
      subtitle: state.bubbles === 'green' ? 'Text Message' : 'iMessage',
      image: contact ? memberImageSrc(contact) : '',
    };
  }

  function statusBarHtml(time) {
    return (
      '<div class="chat-statusbar" aria-hidden="true">' +
      '<span class="chat-status-time">' +
      esc(time) +
      '</span>' +
      '<span class="chat-status-icons">' +
      '<span class="chat-status-signal">' +
      SIGNAL_SVG +
      '</span>' +
      '<span class="chat-status-wifi">' +
      WIFI_SVG +
      '</span>' +
      '<span class="chat-status-battery">' +
      BATTERY_SVG +
      '</span>' +
      '</span>' +
      '</div>'
    );
  }

  function renderPreview() {
    if (!previewEl) return;
    var head = chatHeader();
    var bubbleMode = state.bubbles === 'green' ? 'green' : 'blue';
    var initial = (head.title || '?').trim().slice(0, 1).toUpperCase() || '?';
    var headPic = head.image
      ? '<img src="' + esc(head.image) + '" alt="">'
      : '<span aria-hidden="true">' + esc(initial) + '</span>';
    var inputLabel = bubbleMode === 'green' ? 'Text Message' : 'iMessage';
    var visible = visibleMessages();
    var bodyHtml;

    if (!visible.length) {
      bodyHtml = '<p class="chat-empty">Add people and messages to see the chat here.</p>';
    } else {
      bodyHtml = visible
        .map(function (msg) {
          if (msg.kind === 'system') {
            var sysTime = String(msg.time || '').trim();
            return (
              '<div class="chat-sys"><span>' +
              esc(String(msg.text || '').trim()) +
              (sysTime ? ' · ' + esc(sysTime) : '') +
              '</span></div>'
            );
          }
          var sender = memberById(msg.senderId);
          var side = sender ? sideOfMember(sender) : 'left';
          var name = sender ? sender.name : 'unknown';
          var img = memberImageSrc(sender);
          var letter = (name || '?').trim().slice(0, 1).toUpperCase() || '?';
          var showAvatar = state.type === 'group' && side === 'left';
          var avatar = img
            ? '<span class="chat-msg-avatar"><img src="' + esc(img) + '" alt=""></span>'
            : '<span class="chat-msg-avatar" aria-hidden="true">' + esc(letter) + '</span>';
          var reply = replyInfo(msg);
          var replyHtml = reply
            ? '<span class="chat-reply"><strong>' +
              esc(reply.name) +
              '</strong><span class="chat-reply-text">' +
              esc(reply.text) +
              '</span></span>'
            : '';
          var time = String(msg.time || '').trim();
          return (
            '<div class="chat-msg chat-msg--' +
            side +
            '">' +
            (showAvatar ? avatar : '') +
            '<div class="chat-msg-body">' +
            (state.type === 'group' && side === 'left'
              ? '<span class="chat-msg-name">' + esc(name) + '</span>'
              : '') +
            '<div class="chat-bubble">' +
            replyHtml +
            '<span class="chat-bubble-text">' +
            esc(msg.text || '') +
            '</span>' +
            (time ? '<span class="chat-bubble-time">' + esc(time) + '</span>' : '') +
            '</div>' +
            '</div>' +
            '</div>'
          );
        })
        .join('');
    }

    previewEl.innerHTML =
      '<div class="chat-phone chat-phone--' +
      state.phone +
      ' chat-phone--' +
      bubbleMode +
      '">' +
      statusBarHtml(statusTimeText()) +
      '<div class="chat-phone-head">' +
      '<span class="chat-phone-back" aria-hidden="true">‹</span>' +
      '<div class="chat-phone-contact">' +
      '<span class="chat-phone-pic">' +
      headPic +
      '</span>' +
      '<span class="chat-phone-title">' +
      esc(head.title) +
      '</span>' +
      '<span class="chat-phone-sub">' +
      esc(head.subtitle) +
      '</span>' +
      '</div>' +
      '<span class="chat-phone-video" aria-hidden="true">' +
      VIDEO_SVG +
      '</span>' +
      '</div>' +
      '<div class="chat-phone-body" data-chat-phone-body>' +
      bodyHtml +
      '</div>' +
      '<div class="chat-phone-input" aria-hidden="true">' +
      '<span class="chat-phone-field">' +
      esc(inputLabel) +
      '</span>' +
      '<span class="chat-phone-send">↑</span>' +
      '</div>' +
      '</div>';

    var body = previewEl.querySelector('[data-chat-phone-body]');
    if (body) body.scrollTop = body.scrollHeight;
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

  function palette(theme, bubbles) {
    var blue = bubbles === 'green' ? (theme === 'dark' ? '#30d158' : '#34c759') : theme === 'dark' ? '#0a84ff' : '#007aff';
    if (theme === 'dark') {
      return {
        screen: '#000000',
        header: '#1c1c1e',
        headerLine: '#2c2c2e',
        headerInk: '#ffffff',
        muted: '#8e8e93',
        inBg: '#26252a',
        inInk: '#ffffff',
        outBg: blue,
        outInk: '#ffffff',
        fieldBg: '#000000',
        fieldLine: '#3a3a3c',
        fieldText: '#8e8e93',
        sysBg: 'rgba(255,255,255,0.1)',
        sysInk: '#98989f',
        quoteIn: 'rgba(255,255,255,0.12)',
        quoteOut: 'rgba(255,255,255,0.22)',
        timeIn: 'rgba(255,255,255,0.45)',
        timeOut: 'rgba(255,255,255,0.7)',
        avatarBg: '#3a3a3c',
        avatarInk: '#ffffff',
        back: '#0a84ff',
        empty: '#8e8e93',
      };
    }
    return {
      screen: '#ffffff',
      header: '#f7f7f9',
      headerLine: '#c6c6c8',
      headerInk: '#111111',
      muted: '#8e8e93',
      inBg: '#e9e9eb',
      inInk: '#111111',
      outBg: blue,
      outInk: '#ffffff',
      fieldBg: '#ffffff',
      fieldLine: '#c6c6c8',
      fieldText: '#8e8e93',
      sysBg: 'rgba(0,0,0,0.055)',
      sysInk: '#8e8e93',
      quoteIn: 'rgba(0,0,0,0.07)',
      quoteOut: 'rgba(255,255,255,0.22)',
      timeIn: 'rgba(0,0,0,0.42)',
      timeOut: 'rgba(255,255,255,0.72)',
      avatarBg: '#d1d1d6',
      avatarInk: '#48484a',
      back: '#007aff',
      empty: '#8e8e93',
    };
  }

  function buildModel() {
    var head = chatHeader();
    var messages = visibleMessages().map(function (msg) {
      if (msg.kind === 'system') {
        return { kind: 'system', text: String(msg.text || '').trim(), time: String(msg.time || '').trim() };
      }
      var sender = memberById(msg.senderId);
      var side = sender ? sideOfMember(sender) : 'left';
      return {
        kind: 'message',
        side: side,
        name: sender ? sender.name : 'unknown',
        image: sender ? memberImageSrc(sender) : '',
        text: String(msg.text || '').trim(),
        time: String(msg.time || '').trim(),
        reply: replyInfo(msg),
      };
    });
    return {
      type: state.type,
      theme: state.phone,
      bubbles: state.bubbles === 'green' ? 'green' : 'blue',
      statusTime: statusTimeText(),
      title: head.title,
      subtitle: head.subtitle,
      headerImage: head.image || '',
      inputLabel: state.bubbles === 'green' ? 'Text Message' : 'iMessage',
      messages: messages,
      emptyText: 'Add people and messages to see the chat here.',
    };
  }

  function loadModelImages(model) {
    var srcs = [];
    if (model.headerImage) srcs.push(model.headerImage);
    model.messages.forEach(function (msg) {
      if (msg.kind === 'message' && msg.image) srcs.push(msg.image);
    });
    var unique = srcs.filter(function (src, index, list) {
      return list.indexOf(src) === index;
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
        var words = para.split(/\s+/);
        var line = '';
        words.forEach(function (word) {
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
            if (ctx.measureText(next).width <= maxW || !chunk) {
              chunk = next;
            } else {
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
    while (out.length > 1 && ctx.measureText(out + '…').width > maxW) {
      out = out.slice(0, -1);
    }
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

  function drawCover(ctx, img, x, y, w, h) {
    var iw = img.naturalWidth || img.width || 1;
    var ih = img.naturalHeight || img.height || 1;
    var s = Math.max(w / iw, h / ih);
    var sw = w / s;
    var sh = h / s;
    var sx = (iw - sw) / 2;
    var sy = (ih - sh) / 2;
    ctx.drawImage(img, sx, sy, sw, sh, x, y, w, h);
  }

  function drawAvatar(ctx, img, name, x, y, size, bg, ink, font) {
    var r = size / 2;
    var cx = x + r;
    var cy = y + r;
    ctx.save();
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.closePath();
    ctx.clip();
    if (img && img.naturalWidth) {
      drawCover(ctx, img, x, y, size, size);
    } else {
      ctx.fillStyle = bg;
      ctx.fillRect(x, y, size, size);
      ctx.fillStyle = ink;
      ctx.font = '700 ' + Math.round(size * 0.42) + 'px ' + font;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(((name || '?').trim().slice(0, 1) || '?').toUpperCase(), cx, cy + 1);
    }
    ctx.restore();
  }

  function drawStatusIcons(ctx, rightX, centerY, color) {
    ctx.save();
    // battery
    var bw = 26;
    var bh = 13;
    var bx = rightX - bw;
    var by = centerY - bh / 2;
    ctx.strokeStyle = color;
    ctx.lineWidth = 1.5;
    roundRect(ctx, bx, by, bw, bh, 3.6);
    ctx.stroke();
    ctx.fillStyle = color;
    roundRect(ctx, bx + 2.3, by + 2.3, (bw - 4.6) * 0.82, bh - 4.6, 1.8);
    ctx.fill();
    roundRect(ctx, bx + bw + 2, by + 3.8, 2.4, bh - 7.6, 1.2);
    ctx.fill();
    // wifi
    var wx = bx - 18;
    var wy = centerY + 4;
    ctx.strokeStyle = color;
    ctx.lineWidth = 1.7;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.arc(wx, wy, 7.6, Math.PI * 1.25, Math.PI * 1.75);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(wx, wy, 4.7, Math.PI * 1.25, Math.PI * 1.75);
    ctx.stroke();
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(wx, wy, 1.4, 0, Math.PI * 2);
    ctx.fill();
    // signal bars
    var sx = wx - 14;
    var bottoms = centerY + 5.5;
    var bars = [
      [sx - 16, 4.5],
      [sx - 11, 6.8],
      [sx - 6, 9.2],
      [sx - 1, 11.5],
    ];
    bars.forEach(function (bar) {
      roundRect(ctx, bar[0], bottoms - bar[1], 3.2, bar[1], 1);
      ctx.fill();
    });
    ctx.restore();
  }

  function drawChatCanvas(model, imgs) {
    var W = 680;
    var PAD = 26;
    var STATUS_H = 44;
    var HEAD_H = 104;
    var TOP_H = STATUS_H + HEAD_H;
    var INPUT_H = 76;
    var BODY_TOP = 16;
    var BODY_BOTTOM = 16;
    var MAX_BUBBLE = 420;
    var BUBBLE_PAD = 14;
    var BUBBLE_TEXT_MAX = MAX_BUBBLE - BUBBLE_PAD * 2;
    var FONT = '-apple-system, BlinkMacSystemFont, "Segoe UI", "Funnel Sans", Arial, sans-serif';
    var pal = palette(model.theme, model.bubbles);
    var measure = document.createElement('canvas').getContext('2d');

    var items = [];
    var total = TOP_H + BODY_TOP;

    model.messages.forEach(function (msg) {
      if (msg.kind === 'system') {
        measure.font = '700 12px ' + FONT;
        var rawSys = msg.text + (msg.time ? ' · ' + msg.time : '');
        var sysText = fitText(measure, rawSys, W - PAD * 2 - 40);
        items.push({ kind: 'system', text: sysText, h: 26 });
        total += 26 + 12;
        return;
      }
      measure.font = '18px ' + FONT;
      var lines = wrapText(measure, msg.text, BUBBLE_TEXT_MAX);
      var textW = 0;
      lines.forEach(function (line) {
        textW = Math.max(textW, measure.measureText(line).width);
      });
      measure.font = '10px ' + FONT;
      var timeW = msg.time ? measure.measureText(msg.time).width : 0;
      var replyW = 0;
      if (msg.reply) {
        measure.font = '14px ' + FONT;
        replyW = Math.max(replyW, Math.min(BUBBLE_TEXT_MAX - 22, measure.measureText(msg.reply.text).width + 12));
        measure.font = '700 12px ' + FONT;
        replyW = Math.max(replyW, Math.min(BUBBLE_TEXT_MAX - 22, measure.measureText(msg.reply.name).width + 12));
      }
      var contentW = Math.max(textW, timeW, replyW, 46);
      var bubbleW = Math.min(MAX_BUBBLE, Math.max(74, Math.ceil(contentW) + BUBBLE_PAD * 2 + 2));
      var replyBoxH = msg.reply ? 40 : 0;
      var replyGap = msg.reply ? 7 : 0;
      var showName = model.type === 'group' && msg.side === 'left';
      var nameH = showName ? 17 : 0;
      var linesH = lines.length * 24;
      var timeH = msg.time ? 15 : 0;
      var bubbleH = 11 + replyBoxH + replyGap + linesH + timeH + 9;
      var rowH = nameH + bubbleH + 11;
      items.push({
        kind: 'message',
        msg: msg,
        lines: lines,
        bubbleW: bubbleW,
        bubbleH: bubbleH,
        replyBoxH: replyBoxH,
        replyGap: replyGap,
        nameH: nameH,
        rowH: rowH,
        showAvatar: model.type === 'group' && msg.side === 'left',
      });
      total += rowH;
    });

    var finalH = Math.max(560, Math.ceil(total + BODY_BOTTOM + INPUT_H));
    var scale = 2;
    var canvas = document.createElement('canvas');
    canvas.width = W * scale;
    canvas.height = finalH * scale;
    var ctx = canvas.getContext('2d');
    ctx.scale(scale, scale);
    ctx.textBaseline = 'top';
    ctx.textAlign = 'left';

    ctx.fillStyle = pal.screen;
    ctx.fillRect(0, 0, W, finalH);

    // top area: status bar + contact header
    ctx.fillStyle = pal.header;
    ctx.fillRect(0, 0, W, TOP_H);

    // status bar
    ctx.fillStyle = pal.headerInk;
    ctx.font = '700 15px ' + FONT;
    ctx.fillText(fitText(ctx, model.statusTime, 120), PAD, STATUS_H / 2 - 8);
    drawStatusIcons(ctx, W - PAD, STATUS_H / 2 + 1, pal.headerInk);

    // back chevron
    var backY = STATUS_H + HEAD_H / 2;
    ctx.strokeStyle = pal.back;
    ctx.lineWidth = 3.2;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(PAD + 8, backY - 11);
    ctx.lineTo(PAD - 1, backY);
    ctx.lineTo(PAD + 8, backY + 11);
    ctx.stroke();

    // video icon
    var vx = W - PAD - 22;
    var vy = STATUS_H + HEAD_H / 2 - 8;
    ctx.fillStyle = pal.back;
    roundRect(ctx, vx, vy, 16, 15, 3.4);
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(vx + 18, vy + 4.5);
    ctx.lineTo(vx + 24.5, vy + 0.5);
    ctx.lineTo(vx + 24.5, vy + 14.5);
    ctx.lineTo(vx + 18, vy + 10.5);
    ctx.closePath();
    ctx.fill();

    // contact avatar
    var cy = STATUS_H + 25;
    var r = 18;
    ctx.save();
    ctx.beginPath();
    ctx.arc(W / 2, cy, r, 0, Math.PI * 2);
    ctx.closePath();
    ctx.clip();
    var headerImg = model.headerImage ? imgs[model.headerImage] : null;
    if (headerImg && headerImg.naturalWidth) {
      drawCover(ctx, headerImg, W / 2 - r, cy - r, r * 2, r * 2);
    } else {
      ctx.fillStyle = pal.avatarBg;
      ctx.fillRect(W / 2 - r, cy - r, r * 2, r * 2);
      ctx.fillStyle = pal.avatarInk;
      ctx.font = '700 15px ' + FONT;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(((model.title || '?').trim().slice(0, 1) || '?').toUpperCase(), W / 2, cy + 1);
    }
    ctx.restore();

    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    ctx.fillStyle = pal.headerInk;
    ctx.font = '700 16px ' + FONT;
    ctx.fillText(fitText(ctx, model.title, W - 150), W / 2, STATUS_H + 48);
    ctx.fillStyle = pal.muted;
    ctx.font = '12px ' + FONT;
    ctx.fillText(fitText(ctx, model.subtitle, W - 150), W / 2, STATUS_H + 70);
    ctx.textAlign = 'left';

    // header line
    ctx.fillStyle = pal.headerLine;
    ctx.fillRect(0, TOP_H - 1, W, 1);

    // body
    var y = TOP_H + BODY_TOP;
    if (!items.length) {
      ctx.fillStyle = pal.empty;
      ctx.font = '15px ' + FONT;
      ctx.textAlign = 'center';
      ctx.fillText(fitText(ctx, model.emptyText, W - PAD * 2), W / 2, TOP_H + 110);
      ctx.textAlign = 'left';
    }

    items.forEach(function (item) {
      if (item.kind === 'system') {
        ctx.font = '700 12px ' + FONT;
        var tw = ctx.measureText(item.text).width;
        var pw = Math.min(W - PAD * 2, tw + 24);
        var px = (W - pw) / 2;
        roundRect(ctx, px, y, pw, 26, 13);
        ctx.fillStyle = pal.sysBg;
        ctx.fill();
        ctx.fillStyle = pal.sysInk;
        ctx.textAlign = 'center';
        ctx.fillText(item.text, W / 2, y + 6);
        ctx.textAlign = 'left';
        y += 26 + 12;
        return;
      }

      var m = item.msg;
      var isRight = m.side === 'right';
      var avatarSize = 30;
      var bodyLeft = PAD;
      var bubbleX;
      if (item.showAvatar) {
        var avX = bodyLeft;
        var avY = y + item.nameH + item.bubbleH - avatarSize;
        drawAvatar(
          ctx,
          m.image ? imgs[m.image] : null,
          m.name,
          avX,
          avY,
          avatarSize,
          pal.avatarBg,
          pal.avatarInk,
          FONT
        );
        bubbleX = bodyLeft + avatarSize + 8;
      } else if (isRight) {
        bubbleX = W - PAD - item.bubbleW;
      } else {
        bubbleX = bodyLeft;
      }
      var bY = y + item.nameH;

      if (item.showAvatar) {
        ctx.font = '700 11px ' + FONT;
        ctx.fillStyle = pal.muted;
        ctx.fillText(fitText(ctx, m.name, Math.max(80, item.bubbleW)), bubbleX + 4, y);
      }

      roundRect(ctx, bubbleX, bY, item.bubbleW, item.bubbleH, 18);
      ctx.fillStyle = isRight ? pal.outBg : pal.inBg;
      ctx.fill();

      var innerX = bubbleX + BUBBLE_PAD;
      var innerW = item.bubbleW - BUBBLE_PAD * 2;
      var cyText = bY + 11;

      if (m.reply) {
        roundRect(ctx, innerX, cyText, innerW, item.replyBoxH, 7);
        ctx.fillStyle = isRight ? pal.quoteOut : pal.quoteIn;
        ctx.fill();
        ctx.fillStyle = isRight ? pal.outInk : pal.inInk;
        ctx.globalAlpha = 0.7;
        ctx.fillRect(innerX, cyText + 4, 3, item.replyBoxH - 8);
        ctx.globalAlpha = 1;
        ctx.save();
        ctx.beginPath();
        ctx.rect(innerX + 4, cyText, innerW - 8, item.replyBoxH);
        ctx.clip();
        ctx.fillStyle = isRight ? pal.outInk : pal.inInk;
        ctx.font = '700 12px ' + FONT;
        ctx.fillText(fitText(ctx, m.reply.name, innerW - 22), innerX + 11, cyText + 5);
        ctx.globalAlpha = 0.82;
        ctx.font = '14px ' + FONT;
        ctx.fillText(fitText(ctx, m.reply.text, innerW - 22), innerX + 11, cyText + 20);
        ctx.restore();
        cyText += item.replyBoxH + item.replyGap;
      }

      ctx.fillStyle = isRight ? pal.outInk : pal.inInk;
      ctx.font = '18px ' + FONT;
      item.lines.forEach(function (line) {
        ctx.fillText(line, innerX, cyText);
        cyText += 24;
      });

      if (m.time) {
        ctx.font = '10px ' + FONT;
        ctx.fillStyle = isRight ? pal.timeOut : pal.timeIn;
        ctx.textAlign = 'right';
        ctx.fillText(fitText(ctx, m.time, innerW), bubbleX + item.bubbleW - BUBBLE_PAD, cyText + 2);
        ctx.textAlign = 'left';
      }

      y += item.rowH;
    });

    // bottom input bar
    var inputY = finalH - INPUT_H;
    ctx.fillStyle = pal.header;
    ctx.fillRect(0, inputY, W, INPUT_H);
    ctx.fillStyle = pal.headerLine;
    ctx.fillRect(0, inputY, W, 1);

    var fieldX = PAD;
    var fieldW = W - PAD * 2 - 48;
    var fieldH = 46;
    var fieldY = inputY + (INPUT_H - fieldH) / 2;
    roundRect(ctx, fieldX, fieldY, fieldW, fieldH, 23);
    ctx.fillStyle = pal.fieldBg;
    ctx.fill();
    ctx.strokeStyle = pal.fieldLine;
    ctx.lineWidth = 1.2;
    ctx.stroke();
    ctx.fillStyle = pal.fieldText;
    ctx.font = '15px ' + FONT;
    ctx.fillText(fitText(ctx, model.inputLabel, fieldW - 28), fieldX + 16, fieldY + 14);

    var sendX = W - PAD - 19;
    var sendY = inputY + INPUT_H / 2;
    ctx.fillStyle = pal.outBg;
    ctx.beginPath();
    ctx.arc(sendX, sendY, 18, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 2.6;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(sendX, sendY + 7);
    ctx.lineTo(sendX, sendY - 6);
    ctx.moveTo(sendX - 6, sendY);
    ctx.lineTo(sendX, sendY - 6);
    ctx.lineTo(sendX + 6, sendY);
    ctx.stroke();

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
          resolve(blob);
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
          return (
            entry &&
            (entry.type === 'direct' || entry.type === 'group') &&
            Array.isArray(entry.members) &&
            Array.isArray(entry.messages)
          );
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
      entry.type || '',
      entry.phone || '',
      entry.bubbles || '',
      entry.statusTime || '',
      entry.groupName || '',
      entry.groupImage || '',
      (entry.members || []).map(function (m) {
        return [m.source || '', m.oc || '', m.name || '', m.image || '', m.side || ''];
      }),
      (entry.messages || []).map(function (m) {
        return [m.kind || '', m.senderId || '', m.text || '', m.time || '', m.replyTo || ''];
      }),
    ]);
  }

  function serializeEntry() {
    var jobs = [];
    var groupImage = '';
    if (state.groupImage) {
      if (state.groupImage.blob) {
        jobs.push(
          dataUrlThumb(state.groupImage.blob).then(function (data) {
            groupImage = data;
          })
        );
      } else {
        groupImage = state.groupImage.url || state.groupImage.image || '';
      }
    }
    var members = state.members.map(function (member) {
      var out = {
        id: member.id,
        source: member.source,
        oc: member.oc || '',
        name: member.name,
        image: '',
        href: member.href || '',
        side: sideOfMember(member),
      };
      if (member.source === 'oc') {
        out.image = member.image || '';
      } else if (member.blob) {
        jobs.push(
          dataUrlThumb(member.blob).then(function (data) {
            out.image = data;
          })
        );
      } else {
        out.image = member.url || member.image || '';
      }
      return out;
    });
    var kept = state.messages.filter(function (msg) {
      return String(msg.text || '').trim() !== '';
    });
    var keptIds = {};
    kept.forEach(function (msg) {
      keptIds[msg.id] = true;
    });
    var messages = kept.map(function (msg) {
      var copy = {
        id: msg.id,
        kind: msg.kind,
        text: msg.text,
        time: msg.time || '',
      };
      if (msg.kind === 'message') {
        copy.senderId = msg.senderId || '';
        copy.replyTo = msg.replyTo && keptIds[msg.replyTo] ? msg.replyTo : '';
      }
      return copy;
    });
    return Promise.all(jobs).then(function () {
      return {
        at: Date.now(),
        seq: state.seq,
        type: state.type,
        phone: state.phone,
        bubbles: state.bubbles,
        statusTime: state.statusTime || '',
        groupName: state.groupName || '',
        groupImage: groupImage,
        members: members,
        messages: messages,
      };
    });
  }

  function addToHistory() {
    return serializeEntry().then(function (entry) {
      var list = readHistory();
      if (list.length && historySignature(list[0]) === historySignature(entry)) {
        list[0] = entry;
      } else {
        list.unshift(entry);
      }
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
          title = String(entry.groupName || '').trim() || 'Group chat';
        } else {
          var contact = null;
          entry.members.forEach(function (member, memberIdx) {
            if (!contact && entrySide(member, memberIdx) === 'left') contact = member;
          });
          if (!contact) contact = entry.members[0];
          title = contact ? contact.name : 'Chat';
        }
        var lines = entry.messages.filter(function (msg) {
          return String(msg.text || '').trim() !== '';
        }).length;
        var meta =
          (entry.type === 'group' ? 'group chat' : 'direct chat') +
          ' · ' +
          (entry.phone === 'dark' ? 'dark phone' : 'light phone') +
          ' · ' +
          (entry.bubbles === 'green' ? 'green bubbles' : 'blue bubbles') +
          ' · ' +
          lines +
          ' lines · ' +
          formatDate(entry.at);
        return (
          '<li class="fm-history-item">' +
          '<span class="fm-history-info"><strong>' +
          esc(title) +
          '</strong><span class="compose-hint">' +
          esc(meta) +
          '</span></span>' +
          '<span class="chat-history-actions">' +
          '<button type="button" class="btn btn-ghost btn-small" data-chat-history-load="' +
          index +
          '">load</button>' +
          '<button type="button" class="link-btn" data-chat-history-remove="' +
          index +
          '">remove</button>' +
          '</span>' +
          '</li>'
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
    state.members.forEach(function (member) {
      scan(member.id);
    });
    state.messages.forEach(function (msg) {
      scan(msg.id);
    });
    return max;
  }

  function loadEntry(entry) {
    state.type = entry.type === 'group' ? 'group' : 'direct';
    state.phone = entry.phone === 'dark' ? 'dark' : 'light';
    state.bubbles = entry.bubbles === 'green' ? 'green' : 'blue';
    state.statusTime = entry.statusTime || '';
    state.groupName = entry.groupName || '';
    state.groupImage = entry.groupImage
      ? { blob: null, ext: '', url: entry.groupImage, name: 'group picture' }
      : null;
    state.members = entry.members.map(function (member, index) {
      var side = entrySide(member, index);
      if (member.source === 'oc') {
        return {
          id: member.id || nextId('p'),
          source: 'oc',
          oc: member.oc || '',
          name: member.name || 'Character',
          image: member.image || '',
          url: '',
          blob: null,
          ext: '',
          href: member.href || '',
          side: side,
        };
      }
      return {
        id: member.id || nextId('p'),
        source: 'custom',
        oc: '',
        name: member.name || 'Person',
        image: '',
        url: member.image || '',
        blob: null,
        ext: '',
        href: '',
        side: side,
      };
    });
    state.messages = entry.messages.map(function (msg) {
      if (msg.kind === 'system') {
        return {
          id: msg.id || nextId('m'),
          kind: 'system',
          text: msg.text || '',
          time: msg.time || '',
        };
      }
      return {
        id: msg.id || nextId('m'),
        kind: 'message',
        senderId: msg.senderId || '',
        text: msg.text || '',
        time: msg.time || '',
        replyTo: msg.replyTo || '',
      };
    });
    state.seq = Math.max(Number(entry.seq) || 0, maxIdNumber());
    state.customPerson = null;
    var groupPicInput = q('[data-chat-group-picture]');
    if (groupPicInput) groupPicInput.value = '';
    var personPhotoInput = q('[data-chat-person-photo]');
    if (personPhotoInput) personPhotoInput.value = '';
    var personNameInput = q('[data-chat-person-name]');
    if (personNameInput) personNameInput.value = '';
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
  }

  /* ---------- events ---------- */

  function bindEvents() {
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
      if (target.closest('[data-chat-message-add]')) {
        addMessage();
        return;
      }
      if (target.closest('[data-chat-system-add]')) {
        addSystem();
        return;
      }
      var moveBtn = target.closest('[data-chat-msg-move]');
      if (moveBtn) {
        if (!moveBtn.disabled) {
          moveMessage(moveBtn.getAttribute('data-chat-msg-id'), moveBtn.getAttribute('data-chat-msg-move'));
        }
        return;
      }
      var removeMsgBtn = target.closest('[data-chat-msg-remove]');
      if (removeMsgBtn) {
        removeMessage(removeMsgBtn.getAttribute('data-chat-msg-remove'));
        return;
      }
      if (target.closest('[data-chat-group-picture-clear]')) {
        if (state.groupImage) revokeIfBlob(state.groupImage.url);
        state.groupImage = null;
        var gpi = q('[data-chat-group-picture]');
        if (gpi) gpi.value = '';
        syncGroupPictureUi();
        renderPreview();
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
      if (target.matches('[data-chat-person]')) {
        syncCustomPersonUi();
        setMsg('');
        return;
      }
      if (target.matches('[data-chat-group-picture]')) {
        handleGroupPicture(target.files && target.files[0]);
        return;
      }
      if (target.matches('[data-chat-person-photo]')) {
        handlePersonPhoto(target.files && target.files[0]);
        return;
      }
      if (target.matches('[data-chat-row-sender]')) {
        var senderRow = target.closest('[data-chat-row]');
        var senderMsg = senderRow ? findMessage(senderRow.getAttribute('data-chat-row')) : null;
        if (!senderMsg) return;
        senderMsg.senderId = target.value;
        updateReplyOptionLabels(senderMsg);
        renderPreview();
        return;
      }
      if (target.matches('[data-chat-row-reply]')) {
        var replyRow = target.closest('[data-chat-row]');
        var replyMsg = replyRow ? findMessage(replyRow.getAttribute('data-chat-row')) : null;
        if (!replyMsg) return;
        replyMsg.replyTo = target.value;
        renderPreview();
        return;
      }
    });

    controlsEl.addEventListener('input', function (event) {
      var target = event.target;
      if (!target || !target.matches) return;
      if (target.matches('[data-chat-group-name]')) {
        state.groupName = target.value;
        renderPreview();
        return;
      }
      if (target.matches('[data-chat-status-time]')) {
        state.statusTime = target.value;
        renderPreview();
        return;
      }
      if (target.matches('[data-chat-row-text]')) {
        var row = target.closest('[data-chat-row]');
        var msg = row ? findMessage(row.getAttribute('data-chat-row')) : null;
        if (!msg) return;
        msg.text = target.value;
        autoGrow(target);
        updateReplyOptionLabels(msg);
        renderPreview();
        return;
      }
      if (target.matches('[data-chat-row-time]')) {
        var timeRow = target.closest('[data-chat-row]');
        var timeMsg = timeRow ? findMessage(timeRow.getAttribute('data-chat-row')) : null;
        if (!timeMsg) return;
        timeMsg.time = target.value;
        renderPreview();
      }
    });

    if (downloadBtn) downloadBtn.addEventListener('click', onDownload);

    if (historyWrap) {
      historyWrap.addEventListener('click', function (event) {
        var target = event.target;
        if (!target || !target.closest) return;
        if (target.closest('[data-chat-history-clear]')) {
          try {
            localStorage.removeItem(HISTORY_KEY);
          } catch (error) {}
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
          return;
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
      setMsg('Add at least one message with text first.', true);
      return;
    }
    if (downloadBtn) downloadBtn.disabled = true;
    setMsg('making the image…');
    var model = buildModel();
    exportModel(model)
      .then(function (blob) {
        var url = URL.createObjectURL(blob);
        var link = document.createElement('a');
        link.href = url;
        link.download = slugify(model.title) + '-chat.png';
        document.body.appendChild(link);
        link.click();
        link.remove();
        setTimeout(function () {
          URL.revokeObjectURL(url);
        }, 1500);
        return addToHistory().then(function () {
          if (downloadBtn) downloadBtn.disabled = false;
          setMsg('chat image downloaded. history updated.', false);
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
