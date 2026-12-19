// Turns a <select data-picker> into a drop-down that can show an icon and
// text for each option. The real <select> stays in the page (hidden), so the
// rest of the site code can still read and set select.value.

(function () {
  'use strict';

  function escHtml(text) {
    return String(text == null ? '' : text)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function selectedOption(select) {
    var opts = select.options || [];
    for (var i = 0; i < opts.length; i++) {
      if (opts[i].value === select.value) return opts[i];
    }
    return opts[0] || null;
  }

  function updateButton(select, wrap) {
    var btn = wrap.querySelector('.picker-btn');
    if (!btn) return;
    var opt = selectedOption(select);
    var icon = opt ? opt.getAttribute('data-icon') || '' : '';
    var label = opt ? opt.textContent.trim() : '';
    btn.innerHTML =
      (icon ? '<img class="picker-icon" src="' + escHtml(icon) + '" alt="">' : '') +
      '<span class="picker-text">' + escHtml(label) + '</span>' +
      '<span class="picker-arrow" aria-hidden="true">▾</span>';
    var name = select.getAttribute('aria-label') || select.id || 'option';
    btn.setAttribute('aria-label', name + ': ' + label);
  }

  function fireChange(select) {
    var ev;
    try {
      ev = new Event('change', { bubbles: true });
    } catch (error) {
      ev = document.createEvent('Event');
      ev.initEvent('change', true, true);
    }
    select.dispatchEvent(ev);
  }

  function buildMenu(select, menu) {
    menu.innerHTML = '';
    var opts = select.options || [];
    for (var i = 0; i < opts.length; i++) {
      var opt = opts[i];
      if (opt.disabled) continue;
      var item = document.createElement('button');
      item.type = 'button';
      item.className = 'picker-option' + (opt.value === select.value ? ' is-selected' : '');
      item.setAttribute('role', 'option');
      item.setAttribute('aria-selected', opt.value === select.value ? 'true' : 'false');
      item.setAttribute('data-value', opt.value);
      var icon = opt.getAttribute('data-icon') || '';
      item.innerHTML =
        (icon ? '<img class="picker-icon" src="' + escHtml(icon) + '" alt="">' : '') +
        '<span>' + escHtml(opt.textContent.trim()) + '</span>';
      item.addEventListener('click', function (value) {
        return function () {
          select.value = value;
          fireChange(select);
          closeMenu();
          var btn = select._pickerWrap ? select._pickerWrap.querySelector('.picker-btn') : null;
          if (btn) btn.focus();
        };
      }(opt.value));
      menu.appendChild(item);
    }
  }

  var openWrap = null;

  function closeMenu() {
    if (!openWrap) return;
    var menu = openWrap.querySelector('.picker-menu');
    var btn = openWrap.querySelector('.picker-btn');
    if (menu) menu.hidden = true;
    if (btn) btn.setAttribute('aria-expanded', 'false');
    openWrap = null;
  }

  function openPicker(select, wrap) {
    var menu = wrap.querySelector('.picker-menu');
    var btn = wrap.querySelector('.picker-btn');
    if (!menu || !btn) return;
    if (openWrap && openWrap !== wrap) closeMenu();
    buildMenu(select, menu);
    menu.hidden = false;
    btn.setAttribute('aria-expanded', 'true');
    openWrap = wrap;
  }

  function upgradeSelect(select) {
    if (!select || select.dataset.pickerReady === '1') return;
    select.dataset.pickerReady = '1';
    select.hidden = true;

    var wrap = document.createElement('div');
    wrap.className = 'picker-wrap';
    var btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'compose-input picker-btn';
    btn.setAttribute('aria-haspopup', 'listbox');
    btn.setAttribute('aria-expanded', 'false');
    var menu = document.createElement('div');
    menu.className = 'picker-menu';
    menu.setAttribute('role', 'listbox');
    menu.hidden = true;
    wrap.appendChild(btn);
    wrap.appendChild(menu);
    select.parentNode.insertBefore(wrap, select.nextSibling);
    select._pickerWrap = wrap;

    btn.addEventListener('click', function (event) {
      event.preventDefault();
      if (openWrap === wrap) closeMenu();
      else openPicker(select, wrap);
    });
    btn.addEventListener('keydown', function (event) {
      if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
        event.preventDefault();
        openPicker(select, wrap);
        var items = menu.querySelectorAll('.picker-option');
        if (items.length) {
          var idx = event.key === 'ArrowUp' ? items.length - 1 : 0;
          if (select.value) {
            for (var i = 0; i < items.length; i++) {
              if (items[i].getAttribute('data-value') === select.value) idx = i;
            }
          }
          items[idx].focus();
        }
      }
    });
    menu.addEventListener('keydown', function (event) {
      var items = Array.prototype.slice.call(menu.querySelectorAll('.picker-option'));
      var current = items.indexOf(document.activeElement);
      if (event.key === 'Escape') {
        event.preventDefault();
        closeMenu();
        btn.focus();
      } else if (event.key === 'ArrowDown') {
        event.preventDefault();
        if (items.length) items[(current + 1 + items.length) % items.length].focus();
      } else if (event.key === 'ArrowUp') {
        event.preventDefault();
        if (items.length) items[(current - 1 + items.length) % items.length].focus();
      } else if (event.key === 'Tab') {
        closeMenu();
      }
    });
    select.addEventListener('change', function () {
      updateButton(select, wrap);
      if (openWrap === wrap) buildMenu(select, menu);
    });
    updateButton(select, wrap);
  }

  function upgrade(root) {
    var scope = root || document;
    if (scope.matches && scope.matches('select[data-picker]')) upgradeSelect(scope);
    var list = scope.querySelectorAll ? scope.querySelectorAll('select[data-picker]') : [];
    Array.prototype.forEach.call(list, upgradeSelect);
    Array.prototype.forEach.call(scope.querySelectorAll('.picker-wrap'), function (wrap) {
      var all = scope.querySelectorAll ? scope.querySelectorAll('select[data-picker]') : [];
      for (var i = 0; i < all.length; i++) {
        if (all[i]._pickerWrap === wrap) updateButton(all[i], wrap);
      }
    });
  }

  document.addEventListener('click', function (event) {
    if (!openWrap) return;
    if (event.target && event.target.closest && event.target.closest('.picker-wrap') === openWrap) return;
    closeMenu();
  });
  document.addEventListener('keydown', function (event) {
    if (event.key === 'Escape' && openWrap) {
      var btn = openWrap.querySelector('.picker-btn');
      closeMenu();
      if (btn) btn.focus();
    }
  });

  window.zayUpgradePickers = upgrade;
  window.zayRefreshPicker = function (select) {
    if (select && select._pickerWrap) updateButton(select, select._pickerWrap);
  };

  upgrade(document);
})();
