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

  function richContent(opt) {
    var portrait = opt.getAttribute('data-portrait') || '';
    var pos = opt.getAttribute('data-pos') || '';
    var posIcon = opt.getAttribute('data-pos-icon') || '';
    var el = opt.getAttribute('data-el') || '';
    var elIcon = opt.getAttribute('data-el-icon') || '';
    if (!portrait && !pos && !el) return '';
    var label = opt.textContent.trim();
    var avatar = portrait
      ? '<img class="picker-avatar" src="' + escHtml(portrait) + '" alt="">'
      : '<span class="picker-avatar picker-avatar--empty" aria-hidden="true">' + escHtml((label.slice(0, 1) || '?').toUpperCase()) + '</span>';
    var chips = '';
    if (pos) {
      chips += '<span class="picker-chip">' + (posIcon ? '<img src="' + escHtml(posIcon) + '" alt="">' : '') + escHtml(pos) + '</span>';
    }
    if (el) {
      chips += '<span class="picker-chip">' + (elIcon ? '<img src="' + escHtml(elIcon) + '" alt="">' : '') + escHtml(el) + '</span>';
    }
    return (
      avatar +
      '<span class="picker-rich-text"><span class="picker-rich-name">' + escHtml(label) + '</span>' +
      (chips ? '<span class="picker-rich-meta">' + chips + '</span>' : '') +
      '</span>'
    );
  }

  function optionHtml(opt, rich) {
    if (rich) {
      var content = richContent(opt);
      if (content) return { html: content, rich: true };
    }
    var icon = opt.getAttribute('data-icon') || '';
    return {
      html:
        (icon ? '<img class="picker-icon" src="' + escHtml(icon) + '" alt="">' : '') +
        '<span class="picker-text">' + escHtml(opt.textContent.trim()) + '</span>',
      rich: false,
    };
  }

  function updateButton(select, wrap) {
    var btn = wrap.querySelector('.picker-btn');
    if (!btn) return;
    var opt = selectedOption(select);
    var rich = select.hasAttribute('data-picker-rich');
    var rendered = opt ? optionHtml(opt, rich) : { html: '<span class="picker-text"></span>', rich: false };
    var label = opt ? opt.textContent.trim() : '';
    btn.classList.toggle('picker-btn--rich', rendered.rich);
    btn.innerHTML = rendered.html + '<span class="picker-arrow" aria-hidden="true">▾</span>';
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

  function optionSearchText(opt) {
    return [opt.textContent.trim(), opt.getAttribute('data-pos') || '', opt.getAttribute('data-el') || '']
      .join(' ')
      .toLowerCase();
  }

  function buildMenu(select, menu, query) {
    menu.innerHTML = '';
    var searchable = select.hasAttribute('data-picker-search');
    var input = null;
    var empty = null;
    if (searchable) {
      var bar = document.createElement('div');
      bar.className = 'picker-search-wrap';
      input = document.createElement('input');
      input.type = 'search';
      input.className = 'picker-search';
      input.placeholder =
        select.getAttribute('data-picker-search-placeholder') || 'search by name, position, or element…';
      input.setAttribute('aria-label', 'Search options');
      input.value = query || '';
      bar.appendChild(input);
      menu.appendChild(bar);
      empty = document.createElement('p');
      empty.className = 'picker-empty';
      empty.textContent = 'no matches.';
      empty.hidden = true;
      menu.appendChild(empty);
    }
    var items = [];
    var opts = select.options || [];
    for (var i = 0; i < opts.length; i++) {
      var opt = opts[i];
      if (opt.disabled) continue;
      var item = document.createElement('button');
      item.type = 'button';
      var rendered = optionHtml(opt, select.hasAttribute('data-picker-rich'));
      item.className =
        'picker-option' +
        (rendered.rich ? ' picker-option--rich' : '') +
        (opt.value === select.value ? ' is-selected' : '');
      item.setAttribute('role', 'option');
      item.setAttribute('aria-selected', opt.value === select.value ? 'true' : 'false');
      item.setAttribute('data-value', opt.value);
      item.setAttribute('data-search', optionSearchText(opt));
      item.innerHTML = rendered.html;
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
      items.push(item);
    }
    var applyFilter = function () {
      var parts = (input ? input.value : '').trim().toLowerCase().split(/\s+/).filter(Boolean);
      var shown = 0;
      for (var j = 0; j < items.length; j++) {
        var hay = items[j].getAttribute('data-search') || '';
        var ok = parts.every(function (part) {
          return hay.indexOf(part) !== -1;
        });
        items[j].hidden = !ok;
        if (ok) shown++;
      }
      if (empty) empty.hidden = shown !== 0;
    };
    if (input) {
      input.addEventListener('input', applyFilter);
      input.addEventListener('keydown', function (event) {
        if (event.key === 'ArrowDown' || event.key === 'Enter') {
          var first = null;
          for (var k = 0; k < items.length; k++) {
            if (!items[k].hidden) {
              first = items[k];
              break;
            }
          }
          if (event.key === 'Enter') {
            event.preventDefault();
            if (first) first.click();
          } else if (first) {
            event.preventDefault();
            first.focus();
          }
        } else if (event.key === 'Escape') {
          event.preventDefault();
          closeMenu();
          var btn = select._pickerWrap ? select._pickerWrap.querySelector('.picker-btn') : null;
          if (btn) btn.focus();
        }
      });
      applyFilter();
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
    buildMenu(select, menu, '');
    menu.hidden = false;
    btn.setAttribute('aria-expanded', 'true');
    openWrap = wrap;
    var searchInput = menu.querySelector('.picker-search');
    if (searchInput) searchInput.focus();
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
        var input = menu.querySelector('.picker-search');
        if (input) {
          if (event.key === 'ArrowUp') {
            var visible = Array.prototype.slice.call(menu.querySelectorAll('.picker-option')).filter(function (item) {
              return !item.hidden;
            });
            if (visible.length) visible[visible.length - 1].focus();
          }
          return;
        }
        var items = Array.prototype.slice.call(menu.querySelectorAll('.picker-option')).filter(function (item) {
          return !item.hidden;
        });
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
      var items = Array.prototype.slice.call(menu.querySelectorAll('.picker-option')).filter(function (item) {
        return !item.hidden;
      });
      var current = items.indexOf(document.activeElement);
      var input = menu.querySelector('.picker-search');
      if (event.key === 'Escape') {
        event.preventDefault();
        closeMenu();
        btn.focus();
      } else if (event.key === 'ArrowDown') {
        event.preventDefault();
        if (!items.length) return;
        if (current === -1) items[0].focus();
        else items[(current + 1) % items.length].focus();
      } else if (event.key === 'ArrowUp') {
        event.preventDefault();
        if (current === 0 && input) {
          input.focus();
        } else if (items.length) {
          items[(current - 1 + items.length) % items.length].focus();
        } else if (input) {
          input.focus();
        }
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
