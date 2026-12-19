// Fake chat maker on /chart/chat/.
// Make a direct or group chat with wiki characters or custom people.
// Download the chat as a PNG image. History stays in this browser (last 3).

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

  var state = {
    seq: 0,
    type: 'direct',
    phone: 'light',
    groupName: '',
    groupImage: null,
    members: [],
    messages: [],
    customPerson: null,
    editing: null,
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

  function findMessage(id) {
    for (var i = 0; i < state.messages.length; i++) {
      if (state.messages[i].id === id) return state.messages[i];
    }
    return null;
  }

  function replyInfo(msg) {
    if (!msg || !msg.replyTo) return null;
    var target = findMessage(msg.replyTo);
    if (!target || target.kind !== 'message') return null;
    var sender = memberById(target.senderId);
    return { name: sender ? sender.name : 'unknown', text: target.text || '' };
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
      '<div class="compose-field">' +
      '<span class="compose-label">chat type</span>' +
      '<div class="chat-seg-row" data-chat-type-group>' +
      '<button type="button" class="btn btn-ghost btn-small chat-toggle-btn" data-chat-type="direct">direct chat</button>' +
      '<button type="button" class="btn btn-ghost btn-small chat-toggle-btn" data-chat-type="group">group chat</button>' +
      '</div>' +
      '<p class="compose-hint">A direct chat has 2 people. A group chat can have more.</p>' +
      '</div>' +
      '<div class="compose-field">' +
      '<span class="compose-label">phone look</span>' +
      '<div class="chat-seg-row" data-chat-phone-group>' +
      '<button type="button" class="btn btn-ghost btn-small chat-toggle-btn" data-chat-phone="light">light phone</button>' +
      '<button type="button" class="btn btn-ghost btn-small chat-toggle-btn" data-chat-phone="dark">dark phone</button>' +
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
      '<p class="compose-hint">Pick a wiki character, or choose <strong>other</strong> to upload your own photo and write a name. In a direct chat, the first person is on the left and the second is on the right.</p>' +
      '<div class="compose-field">' +
      '<label class="compose-label" for="chat-person">add a person</label>' +
      '<div class="chat-actions-row">' +
      '<select class="compose-input compose-select" id="chat-person" data-chat-person data-picker data-picker-rich data-picker-search>' +
      '<option value="">choose a character or Other…</option>' +
      ocOptions +
      '<option value="__custom">other (custom photo + name)</option>' +
      '</select>' +
      '<button type="button" class="btn btn-ghost btn-small" data-chat-person-add>add person</button>' +
      '</div>' +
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
      '<p class="compose-hint">Write messages in order. Times and replies are optional. A system line shows in the middle, like “Zayn joined the chat”. Use edit to change a line, and the arrows to move it up or down.</p>' +
      '<div class="chat-form-row">' +
      '<div class="compose-field">' +
      '<label class="compose-label" for="chat-sender">from</label>' +
      '<select class="compose-input compose-select" id="chat-sender" data-chat-sender></select>' +
      '</div>' +
      '<div class="compose-field">' +
      '<label class="compose-label" for="chat-reply">reply to <span class="compose-opt">(optional)</span></label>' +
      '<select class="compose-input compose-select" id="chat-reply" data-chat-reply></select>' +
      '</div>' +
      '</div>' +
      '<div class="compose-field">' +
      '<label class="compose-label" for="chat-text">message</label>' +
      '<textarea class="compose-input compose-textarea" id="chat-text" rows="2" maxlength="400" placeholder="write the message" data-chat-text></textarea>' +
      '</div>' +
      '<div class="chat-form-row">' +
      '<div class="compose-field">' +
      '<label class="compose-label" for="chat-time">time <span class="compose-opt">(optional)</span></label>' +
      '<input class="compose-input" id="chat-time" type="text" maxlength="12" placeholder="10:24" data-chat-time>' +
      '</div>' +
      '<div class="compose-field chat-add-cell">' +
      '<div class="chat-actions-row">' +
      '<button type="button" class="btn btn-ghost btn-small" data-chat-message-add>add message</button>' +
      '<button type="button" class="link-btn" data-chat-message-cancel hidden>cancel edit</button>' +
      '</div>' +
      '</div>' +
      '</div>' +
      '<div class="chat-system-row">' +
      '<div class="compose-field">' +
      '<label class="compose-label" for="chat-system-text">system line <span class="compose-opt">(optional)</span></label>' +
      '<input class="compose-input" id="chat-system-text" type="text" maxlength="120" placeholder="like Zayn joined the chat" data-chat-system-text>' +
      '</div>' +
      '<div class="compose-field">' +
      '<label class="compose-label" for="chat-system-time">time</label>' +
      '<input class="compose-input" id="chat-system-time" type="text" maxlength="12" placeholder="10:24" data-chat-system-time>' +
      '</div>' +
      '</div>' +
      '<div class="chat-actions-row">' +
      '<button type="button" class="btn btn-ghost btn-small" data-chat-system-add>add system line</button>' +
      '<button type="button" class="link-btn" data-chat-system-cancel hidden>cancel edit</button>' +
      '</div>' +
      '<ul class="chat-messages-list" data-chat-messages-list hidden></ul>' +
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

  /* ---------- control sync ---------- */

  function syncSetupUi() {
    Array.prototype.forEach.call(controlsEl.querySelectorAll('[data-chat-type]'), function (btn) {
      var on = btn.getAttribute('data-chat-type') === state.type;
      btn.classList.toggle('is-active', on);
      btn.setAttribute('aria-pressed', on ? 'true' : 'false');
    });
    Array.prototype.forEach.call(controlsEl.querySelectorAll('[data-chat-phone]'), function (btn) {
      var on = btn.getAttribute('data-chat-phone') === state.phone;
      btn.classList.toggle('is-active', on);
      btn.setAttribute('aria-pressed', on ? 'true' : 'false');
    });
    var groupFields = q('[data-chat-group-fields]');
    var groupPicField = q('[data-chat-group-picture-field]');
    if (groupFields) groupFields.hidden = state.type !== 'group';
    if (groupPicField) groupPicField.hidden = state.type !== 'group';
    var groupNameInput = q('[data-chat-group-name]');
    if (groupNameInput && document.activeElement !== groupNameInput) groupNameInput.value = state.groupName || '';
    syncGroupPictureUi();
  }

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
    var show = select && select.value === '__custom';
    if (other) other.hidden = !show;
    var note = q('[data-chat-person-photo-note]');
    var clear = q('[data-chat-person-photo-clear]');
    if (note) {
      note.hidden = !state.customPerson;
      note.textContent = state.customPerson ? 'photo added.' : '';
      note.className = 'compose-hint' + (state.customPerson ? ' is-ok' : '');
    }
    if (clear) clear.hidden = !state.customPerson;
  }

  function resetCustomPerson() {
    state.customPerson = null;
    var nameInput = q('[data-chat-person-name]');
    var photoInput = q('[data-chat-person-photo]');
    if (nameInput) nameInput.value = '';
    if (photoInput) photoInput.value = '';
    var select = q('[data-chat-person]');
    if (select) {
      select.value = '';
      if (window.zayRefreshPicker) window.zayRefreshPicker(select);
    }
    syncCustomPersonUi();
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
      .map(function (member, index) {
        var img = memberImageSrc(member);
        var initial = (member.name || '?').trim().slice(0, 1).toUpperCase() || '?';
        var thumb = img
          ? '<img class="chat-list-thumb" src="' + esc(img) + '" alt="">'
          : '<span class="chat-list-thumb chat-list-thumb--fallback" aria-hidden="true">' + esc(initial) + '</span>';
        var side = index % 2 === 1 ? 'right' : 'left';
        return (
          '<li class="chat-list-item">' +
          thumb +
          '<span class="chat-list-name">' +
          esc(member.name) +
          '</span>' +
          '<span class="chat-list-meta">' +
          (member.source === 'oc' ? 'wiki' : 'custom') +
          ' · ' +
          side +
          '</span>' +
          '<button type="button" class="link-btn" data-chat-remove-person="' +
          esc(member.id) +
          '">remove</button>' +
          '</li>'
        );
      })
      .join('');
  }

  function renderMessagesList() {
    var list = q('[data-chat-messages-list]');
    if (!list) return;
    if (!state.messages.length) {
      list.hidden = true;
      list.innerHTML = '';
      return;
    }
    list.hidden = false;
    list.innerHTML = state.messages
      .map(function (msg, index) {
        var isEditing = !!(state.editing && state.editing.id === msg.id);
        var first = index === 0;
        var last = index === state.messages.length - 1;
        var tools =
          '<span class="chat-msg-tools">' +
          '<button type="button" class="chat-msg-tool" data-chat-msg-move="up" data-chat-msg-id="' +
          esc(msg.id) +
          '" title="Move up" aria-label="Move up"' +
          (first ? ' disabled' : '') +
          '>↑</button>' +
          '<button type="button" class="chat-msg-tool" data-chat-msg-move="down" data-chat-msg-id="' +
          esc(msg.id) +
          '" title="Move down" aria-label="Move down"' +
          (last ? ' disabled' : '') +
          '>↓</button>' +
          '<button type="button" class="chat-msg-tool chat-msg-tool--text" data-chat-msg-edit="' +
          esc(msg.id) +
          '" title="Edit line" aria-label="Edit line">' +
          (isEditing ? 'editing' : 'edit') +
          '</button>' +
          '<button type="button" class="link-btn" data-chat-msg-remove="' +
          esc(msg.id) +
          '">remove</button>' +
          '</span>';
        var editingClass = isEditing ? ' chat-msg-item--editing' : '';
        if (msg.kind === 'system') {
          return (
            '<li class="chat-msg-item chat-msg-item--system' +
            editingClass +
            '">' +
            '<span class="chat-list-thumb chat-list-thumb--fallback" aria-hidden="true">sys</span>' +
            '<span class="chat-msg-text">' +
            '<span class="chat-msg-top"><strong>system line</strong>' +
            (msg.time ? '<span class="chat-msg-meta">' + esc(msg.time) + '</span>' : '') +
            '</span>' +
            '<span class="chat-msg-line">' +
            esc(msg.text) +
            '</span>' +
            '</span>' +
            tools +
            '</li>'
          );
        }
        var sender = memberById(msg.senderId);
        var img = memberImageSrc(sender);
        var initial = ((sender && sender.name) || '?').trim().slice(0, 1).toUpperCase() || '?';
        var thumb = img
          ? '<img class="chat-list-thumb" src="' + esc(img) + '" alt="">'
          : '<span class="chat-list-thumb chat-list-thumb--fallback" aria-hidden="true">' + esc(initial) + '</span>';
        var meta = [];
        if (msg.time) meta.push(msg.time);
        var reply = replyInfo(msg);
        if (reply) meta.push('reply to ' + reply.name);
        return (
          '<li class="chat-msg-item' +
          editingClass +
          '">' +
          thumb +
          '<span class="chat-msg-text">' +
          '<span class="chat-msg-top"><strong>' +
          esc(sender ? sender.name : 'unknown') +
          '</strong>' +
          (meta.length ? '<span class="chat-msg-meta">' + esc(meta.join(' · ')) + '</span>' : '') +
          '</span>' +
          '<span class="chat-msg-line">' +
          esc(msg.text) +
          '</span>' +
          '</span>' +
          tools +
          '</li>'
        );
      })
      .join('');
  }

  function syncEditUi() {
    var msgBtn = q('[data-chat-message-add]');
    var msgCancel = q('[data-chat-message-cancel]');
    var sysBtn = q('[data-chat-system-add]');
    var sysCancel = q('[data-chat-system-cancel]');
    var editingMsg = !!(state.editing && state.editing.kind === 'message');
    var editingSys = !!(state.editing && state.editing.kind === 'system');
    if (msgBtn) msgBtn.textContent = editingMsg ? 'save changes' : 'add message';
    if (msgCancel) msgCancel.hidden = !editingMsg;
    if (sysBtn) sysBtn.textContent = editingSys ? 'save changes' : 'add system line';
    if (sysCancel) sysCancel.hidden = !editingSys;
  }

  function editingMessage() {
    if (!state.editing) return null;
    var msg = findMessage(state.editing.id);
    if (!msg) {
      state.editing = null;
      syncEditUi();
      return null;
    }
    return msg;
  }

  function resetEditForms() {
    var msgText = q('[data-chat-text]');
    var msgTime = q('[data-chat-time]');
    var replySel = q('[data-chat-reply]');
    var sysText = q('[data-chat-system-text]');
    var sysTime = q('[data-chat-system-time]');
    if (msgText) msgText.value = '';
    if (msgTime) msgTime.value = '';
    if (replySel) replySel.value = '';
    if (sysText) sysText.value = '';
    if (sysTime) sysTime.value = '';
  }

  function cancelEdit() {
    if (!state.editing) return;
    state.editing = null;
    resetEditForms();
    syncEditUi();
    syncReplyOptions();
    renderMessagesList();
    setMsg('');
  }

  function setEditing(id) {
    var msg = findMessage(id);
    if (!msg) return;
    if (state.editing && state.editing.id !== id) resetEditForms();
    state.editing = { id: id, kind: msg.kind };
    syncEditUi();
    if (msg.kind === 'message') {
      syncSenderOptions();
      syncReplyOptions();
      var senderSel = q('[data-chat-sender]');
      if (senderSel) senderSel.value = msg.senderId || '';
      var replySel = q('[data-chat-reply]');
      if (replySel) replySel.value = msg.replyTo || '';
      var textEl = q('[data-chat-text]');
      if (textEl) {
        textEl.value = msg.text || '';
        textEl.focus();
      }
      var timeEl = q('[data-chat-time]');
      if (timeEl) timeEl.value = msg.time || '';
      setMsg('Editing a message. Change the fields, then press save changes.');
    } else {
      var sysText = q('[data-chat-system-text]');
      if (sysText) {
        sysText.value = msg.text || '';
        sysText.focus();
      }
      var sysTime = q('[data-chat-system-time]');
      if (sysTime) sysTime.value = msg.time || '';
      setMsg('Editing a system line. Change the fields, then press save changes.');
    }
    renderMessagesList();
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
    syncReplyOptions();
    renderMessagesList();
    renderPreview();
  }

  function syncSenderOptions() {
    var select = q('[data-chat-sender]');
    if (!select) return;
    var current = select.value;
    select.innerHTML = state.members.length
      ? state.members
          .map(function (member) {
            return '<option value="' + esc(member.id) + '">' + esc(member.name) + '</option>';
          })
          .join('')
      : '<option value="">add a person first</option>';
    var found = false;
    Array.prototype.forEach.call(select.options, function (opt) {
      if (opt.value === current) found = true;
    });
    select.value = found ? current : select.options.length ? select.options[0].value : '';
  }

  function syncReplyOptions() {
    var select = q('[data-chat-reply]');
    if (!select) return;
    var current = select.value;
    var editingId = state.editing && state.editing.kind === 'message' ? state.editing.id : '';
    var opts = ['<option value="">no reply</option>'];
    state.messages.forEach(function (msg) {
      if (msg.kind !== 'message') return;
      if (msg.id === editingId) return;
      var sender = memberById(msg.senderId);
      var name = sender ? sender.name : 'unknown';
      var preview = String(msg.text || '').replace(/\s+/g, ' ').slice(0, 28);
      opts.push(
        '<option value="' +
          esc(msg.id) +
          '">' +
          esc(name + ': ' + preview + (String(msg.text || '').length > 28 ? '…' : '')) +
          '</option>'
      );
    });
    select.innerHTML = opts.join('');
    var found = false;
    Array.prototype.forEach.call(select.options, function (opt) {
      if (opt.value === current) found = true;
    });
    select.value = found ? current : '';
  }

  function syncAllControls() {
    syncSetupUi();
    syncCustomPersonUi();
    renderPeopleList();
    syncSenderOptions();
    syncReplyOptions();
    syncEditUi();
    renderMessagesList();
  }

  /* ---------- preview ---------- */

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
    var other = state.members[1] || state.members[0] || null;
    return {
      title: other ? other.name : 'Chat',
      subtitle: 'direct chat',
      image: other ? memberImageSrc(other) : '',
    };
  }

  function renderPreview() {
    if (!previewEl) return;
    var head = chatHeader();
    var initial = (head.title || '?').trim().slice(0, 1).toUpperCase() || '?';
    var headPic = head.image
      ? '<img src="' + esc(head.image) + '" alt="">'
      : '<span aria-hidden="true">' + esc(initial) + '</span>';

    var bodyHtml = state.messages.length
      ? state.messages
          .map(function (msg) {
            if (msg.kind === 'system') {
              return (
                '<div class="chat-sys"><span>' +
                esc(msg.text) +
                (msg.time ? ' · ' + esc(msg.time) : '') +
                '</span></div>'
              );
            }
            var sender = memberById(msg.senderId);
            var idx = memberIndex(msg.senderId);
            var side = idx >= 0 && idx % 2 === 1 ? 'right' : 'left';
            var name = sender ? sender.name : 'unknown';
            var img = memberImageSrc(sender);
            var letter = (name || '?').trim().slice(0, 1).toUpperCase() || '?';
            var avatar = img
              ? '<img src="' + esc(img) + '" alt="">'
              : '<span aria-hidden="true">' + esc(letter) + '</span>';
            var reply = replyInfo(msg);
            var replyHtml = reply
              ? '<span class="chat-reply"><strong>' +
                esc(reply.name) +
                '</strong><span class="chat-reply-text">' +
                esc(reply.text) +
                '</span></span>'
              : '';
            return (
              '<div class="chat-msg chat-msg--' +
              side +
              '">' +
              '<span class="chat-msg-avatar">' +
              avatar +
              '</span>' +
              '<div class="chat-msg-body">' +
              (state.type === 'group' ? '<span class="chat-msg-name">' + esc(name) + '</span>' : '') +
              '<div class="chat-bubble">' +
              replyHtml +
              '<span class="chat-bubble-text">' +
              esc(msg.text) +
              '</span>' +
              (msg.time ? '<span class="chat-bubble-time">' + esc(msg.time) + '</span>' : '') +
              '</div>' +
              '</div>' +
              '</div>'
            );
          })
          .join('')
      : '<p class="chat-empty">Add people and messages to see the chat here.</p>';

    previewEl.innerHTML =
      '<div class="chat-phone chat-phone--' +
      state.phone +
      '">' +
      '<div class="chat-phone-head">' +
      '<span class="chat-phone-back" aria-hidden="true">‹</span>' +
      '<span class="chat-phone-pic">' +
      headPic +
      '</span>' +
      '<span class="chat-phone-headtext">' +
      '<span class="chat-phone-title">' +
      esc(head.title) +
      '</span>' +
      '<span class="chat-phone-sub">' +
      esc(head.subtitle) +
      '</span>' +
      '</span>' +
      '<span class="chat-phone-dots" aria-hidden="true">⋮</span>' +
      '</div>' +
      '<div class="chat-phone-body" data-chat-phone-body>' +
      bodyHtml +
      '</div>' +
      '</div>';

    var body = previewEl.querySelector('[data-chat-phone-body]');
    if (body) body.scrollTop = body.scrollHeight;
  }

  /* ---------- state actions ---------- */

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
    setMsg('');
    syncSetupUi();
    syncClearTypeButtons();
    renderPreview();
  }

  function syncClearTypeButtons() {
    Array.prototype.forEach.call(controlsEl.querySelectorAll('[data-chat-type]'), function (btn) {
      var on = btn.getAttribute('data-chat-type') === state.type;
      btn.classList.toggle('is-active', on);
      btn.setAttribute('aria-pressed', on ? 'true' : 'false');
    });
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
    if (value === '__custom') {
      var nameInput = q('[data-chat-person-name]');
      var name = nameInput ? nameInput.value.trim() : '';
      if (!name) {
        setMsg('Write a name for the custom person.', true);
        if (nameInput) nameInput.focus();
        return;
      }
      var cp = state.customPerson;
      state.members.push({
        id: nextId('p'),
        source: 'custom',
        oc: '',
        name: name,
        image: '',
        url: cp ? cp.url : '',
        blob: cp ? cp.blob : null,
        ext: cp ? cp.ext : '',
        href: '',
      });
      if (cp) {
        state.customPerson = null;
      }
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
      state.members.push({
        id: nextId('p'),
        source: 'oc',
        oc: oc.slug,
        name: oc.name,
        image: oc.portrait || '',
        url: '',
        blob: null,
        ext: '',
        href: oc.href || '',
      });
      select.value = '';
      if (window.zayRefreshPicker) window.zayRefreshPicker(select);
      syncCustomPersonUi();
    } else {
      setMsg('That choice is not valid. Pick a character or Other.', true);
      return;
    }
    setMsg('');
    renderPeopleList();
    syncSenderOptions();
    renderPreview();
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
    if (state.editing && removedMsgIds[state.editing.id]) {
      state.editing = null;
      resetEditForms();
      syncEditUi();
    }
    setMsg('');
    if (state.type === 'direct' && state.members.length < 2) {
      // still a valid direct chat with 0 or 1 people
    }
    syncAllControls();
    renderPreview();
  }

  function addMessage() {
    if (!state.members.length) {
      setMsg('Add a person first.', true);
      return;
    }
    var senderSel = q('[data-chat-sender]');
    var textEl = q('[data-chat-text]');
    var timeEl = q('[data-chat-time]');
    var replySel = q('[data-chat-reply]');
    var senderId = senderSel ? senderSel.value : '';
    var text = textEl ? textEl.value.trim() : '';
    if (!senderId || !memberById(senderId)) {
      setMsg('Pick who sends the message.', true);
      return;
    }
    if (!text) {
      setMsg('Write a message first.', true);
      if (textEl) textEl.focus();
      return;
    }
    var editing = editingMessage();
    if (editing && editing.kind === 'message') {
      var editReply = replySel ? replySel.value : '';
      if (editReply === editing.id) editReply = '';
      editing.senderId = senderId;
      editing.text = text;
      editing.time = timeEl ? timeEl.value.trim() : '';
      editing.replyTo = editReply;
      state.editing = null;
      resetEditForms();
      syncEditUi();
      setMsg('Message updated.', false);
      syncReplyOptions();
      renderMessagesList();
      renderPreview();
      return;
    }
    if (state.editing) cancelEdit();
    state.messages.push({
      id: nextId('m'),
      kind: 'message',
      senderId: senderId,
      text: text,
      time: timeEl ? timeEl.value.trim() : '',
      replyTo: replySel ? replySel.value : '',
    });
    if (textEl) textEl.value = '';
    if (timeEl) timeEl.value = '';
    if (replySel) replySel.value = '';
    setMsg('');
    syncReplyOptions();
    renderMessagesList();
    renderPreview();
  }

  function addSystem() {
    var textEl = q('[data-chat-system-text]');
    var timeEl = q('[data-chat-system-time]');
    var text = textEl ? textEl.value.trim() : '';
    if (!text) {
      setMsg('Write a system line first.', true);
      if (textEl) textEl.focus();
      return;
    }
    var time = timeEl ? timeEl.value.trim() : '';
    var editing = editingMessage();
    if (editing && editing.kind === 'system') {
      editing.text = text;
      editing.time = time;
      state.editing = null;
      resetEditForms();
      syncEditUi();
      setMsg('System line updated.', false);
      renderMessagesList();
      renderPreview();
      return;
    }
    if (state.editing) cancelEdit();
    state.messages.push({
      id: nextId('m'),
      kind: 'system',
      text: text,
      time: time,
    });
    if (textEl) textEl.value = '';
    if (timeEl) timeEl.value = '';
    setMsg('');
    renderMessagesList();
    renderPreview();
  }

  function removeMessage(id) {
    var wasEditing = !!(state.editing && state.editing.id === id);
    state.messages = state.messages.filter(function (msg) {
      return msg.id !== id;
    });
    state.messages.forEach(function (msg) {
      if (msg.replyTo === id) msg.replyTo = '';
    });
    if (wasEditing) {
      state.editing = null;
      resetEditForms();
      syncEditUi();
    }
    setMsg('');
    syncReplyOptions();
    renderMessagesList();
    renderPreview();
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

  function getAccent() {
    var cs = getComputedStyle(document.documentElement);
    var accent = (cs.getPropertyValue('--accent') || '').trim() || '#2f55ba';
    if (!/^#[0-9a-fA-F]{3,8}$/.test(accent)) accent = '#2f55ba';
    var ink = (cs.getPropertyValue('--accent-ink') || '').trim() || '#ffffff';
    if (!/^#[0-9a-fA-F]{3,8}$/.test(ink)) ink = '#ffffff';
    return { accent: accent, ink: ink };
  }

  function mixHex(hex, withHex, amount) {
    function parse(value) {
      var h = String(value || '').replace('#', '');
      if (h.length === 3) h = h[0] + h[0] + h[1] + h[1] + h[2] + h[2];
      if (h.length !== 6) return [47, 85, 186];
      return [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16)];
    }
    var a = parse(hex);
    var b = parse(withHex);
    var out = a.map(function (channel, index) {
      return Math.round(channel + (b[index] - channel) * amount);
    });
    return 'rgb(' + out.join(', ') + ')';
  }

  function palette(theme, accent, ink) {
    if (theme === 'dark') {
      return {
        bg: '#0f1620',
        header: accent,
        headerInk: ink,
        inBg: '#1e293b',
        inInk: '#e5e7eb',
        outBg: accent,
        outInk: ink,
        borderIn: '',
        name: mixHex(accent, '#ffffff', 0.45),
        timeIn: '#94a3b8',
        timeOut: 'rgba(255,255,255,0.78)',
        sysBg: 'rgba(255,255,255,0.1)',
        sysInk: '#cbd5e1',
        quoteIn: 'rgba(255,255,255,0.08)',
        quoteOut: 'rgba(255,255,255,0.18)',
        empty: '#94a3b8',
      };
    }
    return {
      bg: '#eef2f7',
      header: accent,
      headerInk: ink,
      inBg: '#ffffff',
      inInk: '#1f2937',
      outBg: accent,
      outInk: ink,
      borderIn: '#dbe3ee',
      name: accent,
      timeIn: '#6b7280',
      timeOut: 'rgba(255,255,255,0.78)',
      sysBg: 'rgba(15,23,42,0.08)',
      sysInk: '#475569',
      quoteIn: 'rgba(15,23,42,0.06)',
      quoteOut: 'rgba(255,255,255,0.18)',
      empty: '#64748b',
    };
  }

  function buildModel() {
    var head = chatHeader();
    var messages = state.messages.map(function (msg) {
      if (msg.kind === 'system') {
        return { kind: 'system', text: msg.text || '', time: msg.time || '' };
      }
      var sender = memberById(msg.senderId);
      var idx = memberIndex(msg.senderId);
      var side = idx >= 0 && idx % 2 === 1 ? 'right' : 'left';
      var image = sender ? memberImageSrc(sender) : '';
      return {
        kind: 'message',
        side: side,
        name: sender ? sender.name : 'unknown',
        image: image || '',
        text: msg.text || '',
        time: msg.time || '',
        reply: replyInfo(msg),
      };
    });
    return {
      type: state.type,
      theme: state.phone,
      title: head.title,
      subtitle: head.subtitle,
      headerImage: head.image || '',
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

  function drawAvatar(ctx, img, name, x, y, size, accent, font) {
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
      ctx.fillStyle = accent.accent;
      ctx.fillRect(x, y, size, size);
      ctx.fillStyle = accent.ink;
      ctx.font = '700 13px ' + font;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(((name || '?').trim().slice(0, 1) || '?').toUpperCase(), cx, cy + 1);
    }
    ctx.restore();
  }

  function drawChatCanvas(model, imgs) {
    var W = 680;
    var PAD = 22;
    var HEAD = 96;
    var BODY_TOP = 14;
    var MAX_BUBBLE = 380;
    var BUBBLE_PAD = 12;
    var BUBBLE_TEXT_MAX = MAX_BUBBLE - BUBBLE_PAD * 2;
    var FONT = '"Funnel Sans", "Segoe UI", Arial, sans-serif';
    var accent = getAccent();
    var pal = palette(model.theme, accent.accent, accent.ink);
    var measure = document.createElement('canvas').getContext('2d');

    var items = [];
    var total = HEAD + BODY_TOP;

    model.messages.forEach(function (msg) {
      if (msg.kind === 'system') {
        measure.font = '600 12px ' + FONT;
        var rawSys = msg.text + (msg.time ? ' · ' + msg.time : '');
        var sysText = fitText(measure, rawSys, W - PAD * 2 - 40);
        items.push({ kind: 'system', text: sysText, h: 28 });
        total += 28 + 12;
        return;
      }
      measure.font = '16px ' + FONT;
      var lines = wrapText(measure, msg.text, BUBBLE_TEXT_MAX);
      var textW = 0;
      lines.forEach(function (line) {
        textW = Math.max(textW, measure.measureText(line).width);
      });
      measure.font = '700 12px ' + FONT;
      var nameW = measure.measureText(msg.name).width;
      measure.font = '10px ' + FONT;
      var timeW = msg.time ? measure.measureText(msg.time).width : 0;
      var replyW = 0;
      if (msg.reply) {
        measure.font = '12px ' + FONT;
        replyW = Math.max(replyW, Math.min(BUBBLE_TEXT_MAX - 22, measure.measureText(msg.reply.text).width + 12));
        measure.font = '700 11px ' + FONT;
        replyW = Math.max(replyW, Math.min(BUBBLE_TEXT_MAX - 22, measure.measureText(msg.reply.name).width + 12));
      }
      var contentW = Math.max(textW, timeW, replyW, 44);
      var bubbleW = Math.min(MAX_BUBBLE, Math.max(70, Math.ceil(contentW) + BUBBLE_PAD * 2 + 2));
      var replyBoxH = msg.reply ? 36 : 0;
      var replyGap = msg.reply ? 6 : 0;
      var nameH = model.type === 'group' ? 16 : 0;
      var linesH = lines.length * 22;
      var timeH = msg.time ? 14 : 0;
      var bubbleH = 10 + replyBoxH + replyGap + linesH + timeH + 9;
      var rowH = nameH + bubbleH + 12;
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
        side: msg.side,
      });
      total += rowH;
    });

    var finalH = Math.max(470, Math.ceil(total + 6));
    var scale = 2;
    var canvas = document.createElement('canvas');
    canvas.width = W * scale;
    canvas.height = finalH * scale;
    var ctx = canvas.getContext('2d');
    ctx.scale(scale, scale);
    ctx.textBaseline = 'top';
    ctx.textAlign = 'left';

    ctx.fillStyle = pal.bg;
    ctx.fillRect(0, 0, W, finalH);

    // header
    ctx.fillStyle = pal.header;
    ctx.fillRect(0, 0, W, HEAD);
    ctx.fillStyle = pal.headerInk;
    ctx.font = '30px ' + FONT;
    ctx.fillText('‹', 22, HEAD / 2 - 19);

    var cx = 74;
    var cy = HEAD / 2;
    var r = 21;
    ctx.save();
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.closePath();
    ctx.clip();
    var headerImg = model.headerImage ? imgs[model.headerImage] : null;
    if (headerImg && headerImg.naturalWidth) {
      drawCover(ctx, headerImg, cx - r, cy - r, r * 2, r * 2);
    } else {
      ctx.fillStyle = 'rgba(255,255,255,0.22)';
      ctx.fillRect(cx - r, cy - r, r * 2, r * 2);
      ctx.fillStyle = pal.headerInk;
      ctx.font = '700 18px ' + FONT;
      ctx.textAlign = 'center';
      ctx.fillText(((model.title || '?').trim().slice(0, 1) || '?').toUpperCase(), cx, cy - 10);
      ctx.textAlign = 'left';
    }
    ctx.restore();

    ctx.fillStyle = pal.headerInk;
    ctx.font = '700 19px ' + FONT;
    ctx.fillText(fitText(ctx, model.title, W - 112 - 54), 106, HEAD / 2 - 21);
    ctx.globalAlpha = 0.85;
    ctx.font = '12px ' + FONT;
    ctx.fillText(fitText(ctx, model.subtitle, W - 112 - 54), 106, HEAD / 2 + 5);
    ctx.globalAlpha = 1;
    ctx.font = '700 18px ' + FONT;
    ctx.fillText('⋮', W - 42, HEAD / 2 - 11);

    // body
    var y = HEAD + BODY_TOP;
    if (!items.length) {
      ctx.fillStyle = pal.empty;
      ctx.font = '14px ' + FONT;
      ctx.textAlign = 'center';
      ctx.fillText(fitText(ctx, model.emptyText, W - PAD * 2), W / 2, HEAD + finalH / 2 - 40);
      ctx.textAlign = 'left';
    }

    items.forEach(function (item) {
      if (item.kind === 'system') {
        ctx.font = '600 12px ' + FONT;
        var tw = ctx.measureText(item.text).width;
        var pw = Math.min(W - PAD * 2, tw + 26);
        var px = (W - pw) / 2;
        roundRect(ctx, px, y, pw, 28, 14);
        ctx.fillStyle = pal.sysBg;
        ctx.fill();
        ctx.fillStyle = pal.sysInk;
        ctx.textAlign = 'center';
        ctx.fillText(item.text, W / 2, y + 7);
        ctx.textAlign = 'left';
        y += 28 + 12;
        return;
      }

      var m = item.msg;
      var isRight = item.side === 'right';
      var avatarSize = 34;
      var avX = isRight ? W - PAD - avatarSize : PAD;
      var avY = y + item.nameH + item.bubbleH - avatarSize;
      drawAvatar(ctx, m.image ? imgs[m.image] : null, m.name, avX, avY, avatarSize, accent, FONT);

      var bX = isRight ? W - PAD - 10 - item.bubbleW : PAD + avatarSize + 10;
      var bY = y + item.nameH;

      if (model.type === 'group') {
        ctx.font = '700 12px ' + FONT;
        ctx.fillStyle = pal.name;
        ctx.textAlign = isRight ? 'right' : 'left';
        ctx.fillText(
          fitText(ctx, m.name, Math.max(80, item.bubbleW)),
          isRight ? bX + item.bubbleW : bX,
          y + 1
        );
        ctx.textAlign = 'left';
      }

      roundRect(ctx, bX, bY, item.bubbleW, item.bubbleH, 15);
      ctx.fillStyle = isRight ? pal.outBg : pal.inBg;
      ctx.fill();
      if (!isRight && pal.borderIn) {
        ctx.strokeStyle = pal.borderIn;
        ctx.lineWidth = 1;
        ctx.stroke();
      }

      var innerX = bX + BUBBLE_PAD;
      var innerW = item.bubbleW - BUBBLE_PAD * 2;
      var cyText = bY + 10;

      if (m.reply) {
        roundRect(ctx, innerX, cyText, innerW, item.replyBoxH, 6);
        ctx.fillStyle = isRight ? pal.quoteOut : pal.quoteIn;
        ctx.fill();
        ctx.fillStyle = isRight ? pal.outInk : pal.name;
        ctx.fillRect(innerX, cyText + 2, 3, item.replyBoxH - 4);
        ctx.save();
        ctx.beginPath();
        ctx.rect(innerX + 4, cyText, innerW - 8, item.replyBoxH);
        ctx.clip();
        ctx.fillStyle = isRight ? pal.outInk : pal.inInk;
        ctx.globalAlpha = 0.95;
        ctx.font = '700 11px ' + FONT;
        ctx.fillText(fitText(ctx, m.reply.name, innerW - 20), innerX + 10, cyText + 5);
        ctx.globalAlpha = 0.8;
        ctx.font = '12px ' + FONT;
        ctx.fillText(fitText(ctx, m.reply.text, innerW - 20), innerX + 10, cyText + 19);
        ctx.restore();
        cyText += item.replyBoxH + item.replyGap;
      }

      ctx.fillStyle = isRight ? pal.outInk : pal.inInk;
      ctx.font = '16px ' + FONT;
      item.lines.forEach(function (line) {
        ctx.fillText(line, innerX, cyText);
        cyText += 22;
      });

      if (m.time) {
        ctx.font = '10px ' + FONT;
        ctx.fillStyle = isRight ? pal.timeOut : pal.timeIn;
        ctx.textAlign = 'right';
        ctx.fillText(fitText(ctx, m.time, innerW), bX + item.bubbleW - BUBBLE_PAD, cyText + 2);
        ctx.textAlign = 'left';
      }

      y += item.rowH;
    });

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
      var raw = localStorage.getItem(HISTORY_KEY);
      var list = raw ? JSON.parse(raw) : [];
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
      entry.type || '',
      entry.phone || '',
      entry.groupName || '',
      entry.groupImage || '',
      (entry.members || []).map(function (m) {
        return [m.source || '', m.oc || '', m.name || '', m.image || ''];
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
    return Promise.all(jobs).then(function () {
      return {
        at: Date.now(),
        seq: state.seq,
        type: state.type,
        phone: state.phone,
        groupName: state.groupName || '',
        groupImage: groupImage,
        members: members,
        messages: state.messages.map(function (msg) {
          var copy = {};
          Object.keys(msg).forEach(function (key) {
            copy[key] = msg[key];
          });
          return copy;
        }),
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
        if (entry.type === 'group') title = String(entry.groupName || '').trim() || 'Group chat';
        else {
          var other = entry.members[1] || entry.members[0];
          title = other ? other.name : 'Chat';
        }
        var meta =
          (entry.type === 'group' ? 'group chat' : 'direct chat') +
          ' · ' +
          (entry.phone === 'dark' ? 'dark phone' : 'light phone') +
          ' · ' +
          entry.messages.length +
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

  function syncGroupNameInput() {
    var input = q('[data-chat-group-name]');
    if (input) input.value = state.groupName || '';
  }

  function loadEntry(entry) {
    state.type = entry.type === 'group' ? 'group' : 'direct';
    state.phone = entry.phone === 'dark' ? 'dark' : 'light';
    state.groupName = entry.groupName || '';
    state.groupImage = entry.groupImage
      ? { blob: null, ext: '', url: entry.groupImage, name: 'group picture' }
      : null;
    state.members = entry.members.map(function (member) {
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
    state.editing = null;
    resetEditForms();
    var groupPicInput = q('[data-chat-group-picture]');
    if (groupPicInput) groupPicInput.value = '';
    var personPhotoInput = q('[data-chat-person-photo]');
    if (personPhotoInput) personPhotoInput.value = '';
    var personNameInput = q('[data-chat-person-name]');
    if (personNameInput) personNameInput.value = '';
    var personSelect = q('[data-chat-person]');
    if (personSelect) {
      personSelect.value = '';
      if (window.zayRefreshPicker) window.zayRefreshPicker(personSelect);
    }
    syncGroupNameInput();
    syncAllControls();
    syncClearTypeButtons();
    renderPreview();
    setMsg('chat loaded from history.', false);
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
        var phone = phoneBtn.getAttribute('data-chat-phone');
        state.phone = phone === 'dark' ? 'dark' : 'light';
        setMsg('');
        syncSetupUi();
        renderPreview();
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
      if (target.closest('[data-chat-message-cancel]') || target.closest('[data-chat-system-cancel]')) {
        cancelEdit();
        return;
      }
      var editMsgBtn = target.closest('[data-chat-msg-edit]');
      if (editMsgBtn) {
        setEditing(editMsgBtn.getAttribute('data-chat-msg-edit'));
        return;
      }
      var moveMsgBtn = target.closest('[data-chat-msg-move]');
      if (moveMsgBtn) {
        if (!moveMsgBtn.disabled) {
          moveMessage(moveMsgBtn.getAttribute('data-chat-msg-id'), moveMsgBtn.getAttribute('data-chat-msg-move'));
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
      if (!target) return;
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
    });

    controlsEl.addEventListener('input', function (event) {
      var target = event.target;
      if (target && target.matches('[data-chat-group-name]')) {
        state.groupName = target.value;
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
    if (!state.messages.length) {
      setMsg('Add at least one message or system line first.', true);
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
  syncClearTypeButtons();
  syncEditUi();
  renderPreview();
  renderHistory();
})();
