// Relationship chart editor on /chart/edit/.
// Uses the wiki characters already saved in the repo, and saves the layout to
// content/chart.json with the same GitHub token that /compose/ uses.

(function () {
  'use strict';

  var root = document.querySelector('[data-chart-editor]');
  if (!root) return;

  var REPO = root.getAttribute('data-repo') || '';
  var BRANCH = root.getAttribute('data-branch') || 'main';
  var TOKEN_KEY = 'zay-compose-token';
  var DRAFT_KEY = 'zay-chart-draft';

  var app = root.querySelector('[data-chart-editor-app]');
  var modeNote = root.querySelector('[data-chart-editor-mode]');
  var resetBtn = root.querySelector('[data-chart-editor-reset]');
  var whoEl = root.querySelector('[data-chart-editor-who]');
  var downloadBtn = root.querySelector('[data-chart-editor-download]');
  var stage = root.querySelector('[data-chart-stage]');
  var viewport = root.querySelector('[data-chart-viewport]');
  var saveBtn = root.querySelector('[data-chart-editor-save]');
  var statusEl = root.querySelector('[data-chart-editor-status]');
  var userEl = root.querySelector('[data-chart-editor-user]');
  var wikiList = root.querySelector('[data-chart-wiki-list]');
  var wikiSearch = root.querySelector('[data-chart-wiki-search]');
  var wikiSuggest = root.querySelector('[data-chart-wiki-suggest]');
  var nodePanel = root.querySelector('[data-chart-node-panel]');
  var nodeNameEl = root.querySelector('[data-chart-node-name]');
  var noteInput = root.querySelector('[data-chart-node-note]');
  var nodeRemoveBtn = root.querySelector('[data-chart-node-remove]');
  var groupAddBtn = root.querySelector('[data-chart-group-add]');
  var groupsList = root.querySelector('[data-chart-groups-list]');
  var groupsEmpty = root.querySelector('[data-chart-groups-empty]');
  var linkFrom = root.querySelector('[data-chart-link-from]');
  var linkTo = root.querySelector('[data-chart-link-to]');
  var linkLabel = root.querySelector('[data-chart-link-label]');
  var linkType = root.querySelector('[data-chart-link-type]');
  var linkArrows = root.querySelector('[data-chart-link-arrows]');
  var linkAddBtn = root.querySelector('[data-chart-link-add]');
  var linksList = root.querySelector('[data-chart-links-list]');
  var linksEmpty = root.querySelector('[data-chart-links-empty]');

  var dataEl = document.getElementById('chart-editor-data');
  var payload = { chart: {}, chars: {}, wiki: [] };
  try {
    payload = JSON.parse((dataEl && dataEl.textContent) || '{}');
  } catch (error) {
    payload = { chart: {}, chars: {}, wiki: [] };
  }

  function prepareChart(raw) {
    var chart = raw && typeof raw === 'object' ? raw : {};
    chart.width = Number(chart.width) > 0 ? Number(chart.width) : 1300;
    chart.height = Number(chart.height) > 0 ? Number(chart.height) : 850;
    chart.nodes = Array.isArray(chart.nodes) ? chart.nodes : [];
    chart.groups = Array.isArray(chart.groups) ? chart.groups : [];
    chart.links = Array.isArray(chart.links) ? chart.links : [];
    chart.nodes = chart.nodes
      .filter(function (node) {
        return node && node.slug;
      })
      .map(function (node) {
        return {
          slug: String(node.slug),
          x: Number(node.x) || 0,
          y: Number(node.y) || 0,
          note: node.note ? String(node.note) : '',
        };
      });
    chart.groups = chart.groups.map(function (group, index) {
      var offset = group.labelOffset && typeof group.labelOffset === 'object' ? group.labelOffset : {};
      return {
        id: String(group.id || 'group-' + (index + 1)),
        label: String(group.label || ''),
        color: /^#[0-9a-fA-F]{6}$/.test(String(group.color || ''))
          ? String(group.color)
          : window.ZayChart.GROUP_PALETTE[index % window.ZayChart.GROUP_PALETTE.length],
        members: Array.isArray(group.members) ? group.members.map(String) : [],
        showName: group.showName !== false,
        labelOffset: {
          dx: Number(offset.dx) || 0,
          dy: Number(offset.dy) || 0,
        },
      };
    });
    chart.links = chart.links
      .filter(function (link) {
        return link && link.from && link.to;
      })
      .map(function (link) {
        return {
          from: String(link.from),
          to: String(link.to),
          label: String(link.label || ''),
          type: window.ZayChart.typeOf(link.type).id,
          arrows: link.arrows === 'both' || link.arrows === 'none' ? link.arrows : 'to',
        };
      });
    return chart;
  }

  function cloneSiteChart() {
    return prepareChart(JSON.parse(JSON.stringify(payload.chart || {})));
  }

  var state = {
    token: storedToken(),
    owner: false,
    linkColor: 'red',
    chart: cloneSiteChart(),
    chars: payload.chars || {},
    wiki: Array.isArray(payload.wiki) ? payload.wiki : [],
    wikiQuery: '',
    selected: '',
    dirty: false,
    saving: false,
    ready: false,
  };

  var view = null;
  var pz = null;

  function storedToken() {
    try {
      return localStorage.getItem(TOKEN_KEY) || '';
    } catch (error) {
      return '';
    }
  }

  function readDraft() {
    try {
      var raw = localStorage.getItem(DRAFT_KEY);
      if (!raw) return null;
      var data = JSON.parse(raw);
      if (!data || typeof data !== 'object') return null;
      return prepareChart(data);
    } catch (error) {
      return null;
    }
  }

  function saveDraft() {
    try {
      localStorage.setItem(DRAFT_KEY, JSON.stringify(exportChart()));
      return true;
    } catch (error) {
      return false;
    }
  }

  function clearDraft() {
    try {
      localStorage.removeItem(DRAFT_KEY);
    } catch (error) {
      /* storage can be blocked */
    }
  }

  function clamp(value, min, max) {
    return Math.max(min, Math.min(max, value));
  }

  function findNode(slug) {
    for (var i = 0; i < state.chart.nodes.length; i++) {
      if (state.chart.nodes[i].slug === slug) return state.chart.nodes[i];
    }
    return null;
  }

  function placedNodes() {
    return state.chart.nodes.filter(function (node) {
      return !!state.chars[node.slug];
    });
  }

  function charName(slug) {
    var char = state.chars[slug];
    return (char && char.name) || slug;
  }

  function setStatus(text, kind) {
    if (!statusEl) return;
    statusEl.textContent = text || '';
    statusEl.className = 'chart-editor-status' + (kind ? ' is-' + kind : '');
  }

  function markDirty() {
    if (state.owner) {
      state.dirty = true;
      setStatus('unsaved changes', '');
      return;
    }
    state.dirty = false;
    var saved = saveDraft();
    setStatus(saved ? 'saved in this browser only' : 'could not save your draft in this browser', saved ? '' : 'error');
  }

  /* ---------- GitHub API ---------- */

  function utf8ToBase64(text) {
    var bytes = new TextEncoder().encode(text);
    var bin = '';
    for (var i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
    return btoa(bin);
  }

  function api(path, options) {
    options = options || {};
    var headers = {
      Accept: 'application/vnd.github+json',
      'X-GitHub-Api-Version': '2022-11-28',
    };
    if (state.token) headers.Authorization = 'Bearer ' + state.token;
    if (options.body) headers['Content-Type'] = 'application/json';
    return fetch('https://api.github.com' + path, {
      method: options.method || 'GET',
      headers: headers,
      body: options.body ? JSON.stringify(options.body) : undefined,
    }).then(function (res) {
      return res.text().then(function (text) {
        var data = null;
        try {
          data = text ? JSON.parse(text) : null;
        } catch (error) {
          data = null;
        }
        return { ok: res.ok, status: res.status, data: data };
      });
    });
  }

  function saveError(res) {
    if (res.status === 401) {
      return 'GitHub did not accept the token. Open the compose editor to reconnect.';
    }
    if (res.status === 403) {
      return 'GitHub refused the save (403). The token needs Contents read and write access.';
    }
    if (res.status === 404) {
      return 'Could not open ' + REPO + '. Check the token and repo access.';
    }
    if (res.status === 409) {
      return 'The chart file changed since you opened the editor. Reload this page, then save again.';
    }
    var detail = res.data && res.data.message ? ' GitHub says: ' + res.data.message : '';
    return 'GitHub request failed (' + res.status + ').' + detail;
  }

  function getFileSha() {
    return api('/repos/' + REPO + '/contents/content/chart.json?ref=' + encodeURIComponent(BRANCH)).then(function (res) {
      if (res.status === 404) return null;
      if (!res.ok) throw new Error(saveError(res));
      return res.data && res.data.sha;
    });
  }

  function exportChart() {
    return {
      width: state.chart.width,
      height: state.chart.height,
      nodes: state.chart.nodes.map(function (node) {
        return {
          slug: node.slug,
          x: Math.round(node.x),
          y: Math.round(node.y),
          note: String(node.note || '').trim(),
        };
      }),
      groups: state.chart.groups.map(function (group) {
        var offset = group.labelOffset || { dx: 0, dy: 0 };
        return {
          id: group.id,
          label: String(group.label || '').trim(),
          color: group.color,
          members: group.members.slice(),
          showName: group.showName !== false,
          labelOffset: {
            dx: Math.round(Number(offset.dx) || 0),
            dy: Math.round(Number(offset.dy) || 0),
          },
        };
      }),
      links: state.chart.links.map(function (link) {
        return {
          from: link.from,
          to: link.to,
          label: String(link.label || '').trim(),
          type: link.type,
          arrows: link.arrows || 'to',
        };
      }),
    };
  }

  function save() {
    if (!state.owner || state.saving) return;
    state.saving = true;
    if (saveBtn) saveBtn.disabled = true;
    setStatus('saving…', '');
    var text = JSON.stringify(exportChart(), null, 2) + '\n';
    getFileSha()
      .then(function (sha) {
        var body = {
          message: 'Update relationship chart',
          content: utf8ToBase64(text),
          branch: BRANCH,
        };
        if (sha) body.sha = sha;
        return api('/repos/' + REPO + '/contents/content/chart.json', { method: 'PUT', body: body });
      })
      .then(function (res) {
        state.saving = false;
        if (saveBtn) saveBtn.disabled = false;
        if (!res.ok) {
          setStatus(saveError(res), 'error');
          return;
        }
        state.dirty = false;
        setStatus('saved! the live site updates in about a minute.', 'ok');
      })
      .catch(function (error) {
        state.saving = false;
        if (saveBtn) saveBtn.disabled = false;
        setStatus(
          error && error.message ? error.message : 'Could not reach GitHub. Check your internet connection and try again.',
          'error'
        );
      });
  }

  /* ---------- rendering ---------- */

  function wikiQueryParts() {
    return String(state.wikiQuery || '')
      .trim()
      .toLowerCase()
      .split(/\s+/)
      .filter(Boolean);
  }

  function matchingWiki() {
    var parts = wikiQueryParts();
    if (!parts.length) return state.wiki;
    return state.wiki.filter(function (char) {
      var hay = [char.name || '', char.role || '', char.short || '', char.slug || ''].join(' ').toLowerCase();
      return parts.every(function (part) {
        return hay.indexOf(part) !== -1;
      });
    });
  }

  var wikiSuggestItems = [];
  var wikiSuggestActive = -1;

  function hideWikiSuggest() {
    if (!wikiSuggest) return;
    wikiSuggest.hidden = true;
    wikiSuggest.innerHTML = '';
    wikiSuggestItems = [];
    wikiSuggestActive = -1;
    if (wikiSearch) wikiSearch.setAttribute('aria-expanded', 'false');
  }

  function setWikiSuggestActive(index) {
    if (!wikiSuggestItems.length) return;
    wikiSuggestActive = (index + wikiSuggestItems.length) % wikiSuggestItems.length;
    wikiSuggestItems.forEach(function (item, i) {
      var on = i === wikiSuggestActive;
      item.classList.toggle('is-active', on);
      if (on && item.scrollIntoView) item.scrollIntoView({ block: 'nearest' });
      if (on && item.parentNode) item.parentNode.setAttribute('aria-selected', 'true');
      else if (item.parentNode) item.parentNode.setAttribute('aria-selected', 'false');
    });
  }

  function clearWikiSearch() {
    state.wikiQuery = '';
    if (wikiSearch) wikiSearch.value = '';
    hideWikiSuggest();
    renderWikiList();
  }

  function pickWikiChar(slug) {
    clearWikiSearch();
    addOrSelect(slug);
    if (wikiSearch) wikiSearch.focus();
  }

  function renderWikiSuggest() {
    if (!wikiSuggest || !wikiSearch) return;
    var q = String(state.wikiQuery || '').trim().toLowerCase();
    if (!q) {
      hideWikiSuggest();
      return;
    }
    var matches = matchingWiki().slice();
    var rank = function (char) {
      var name = String(char.name || '').toLowerCase();
      if (name.indexOf(q) === 0) return 0;
      if (name.indexOf(q) !== -1) return 1;
      return 2;
    };
    matches.sort(function (a, b) {
      return rank(a) - rank(b) || String(a.name || '').localeCompare(String(b.name || ''));
    });
    matches = matches.slice(0, 8);
    wikiSuggest.innerHTML = '';
    wikiSuggestItems = [];
    wikiSuggestActive = -1;
    if (!matches.length) {
      hideWikiSuggest();
      return;
    }
    matches.forEach(function (char, index) {
      var li = document.createElement('li');
      li.setAttribute('role', 'option');
      li.setAttribute('aria-selected', 'false');
      var link = document.createElement('a');
      link.className = 'wiki-suggest-item';
      link.href = char.href || '#';
      link.setAttribute('data-chart-wiki-suggest-index', String(index));
      link.setAttribute('data-chart-wiki-suggest-slug', char.slug || '');
      var thumb = document.createElement('span');
      thumb.className = 'wiki-suggest-thumb';
      if (char.portrait) {
        var img = document.createElement('img');
        img.src = char.portrait;
        img.alt = '';
        img.loading = 'lazy';
        thumb.appendChild(img);
      } else {
        var fallback = document.createElement('span');
        fallback.className = 'wiki-suggest-fallback';
        fallback.textContent = String(char.name || '?').trim().slice(0, 1).toUpperCase() || '?';
        thumb.appendChild(fallback);
      }
      link.appendChild(thumb);
      var text = document.createElement('span');
      text.className = 'wiki-suggest-text';
      var nameEl = document.createElement('span');
      nameEl.className = 'wiki-suggest-name';
      nameEl.textContent = char.name || char.slug;
      text.appendChild(nameEl);
      var sub = char.role || char.short || '';
      if (sub) {
        var roleEl = document.createElement('span');
        roleEl.className = 'wiki-suggest-role';
        roleEl.textContent = sub;
        text.appendChild(roleEl);
      }
      link.appendChild(text);
      link.addEventListener('click', function (event) {
        event.preventDefault();
        pickWikiChar(char.slug);
      });
      li.appendChild(link);
      wikiSuggest.appendChild(li);
      wikiSuggestItems.push(link);
    });
    wikiSuggest.hidden = false;
    wikiSearch.setAttribute('aria-expanded', 'true');
  }

  function bindWikiSearch() {
    if (wikiSuggest) {
      wikiSuggest.addEventListener('mousedown', function (event) {
        event.preventDefault();
      });
    }
    if (!wikiSearch) return;
    wikiSearch.addEventListener('input', function () {
      state.wikiQuery = wikiSearch.value || '';
      renderWikiList();
    });
    wikiSearch.addEventListener('keydown', function (event) {
      if (wikiSuggest && !wikiSuggest.hidden && wikiSuggestItems.length) {
        if (event.key === 'ArrowDown') {
          event.preventDefault();
          setWikiSuggestActive(wikiSuggestActive + 1);
          return;
        }
        if (event.key === 'ArrowUp') {
          event.preventDefault();
          setWikiSuggestActive(wikiSuggestActive - 1);
          return;
        }
        if (event.key === 'Enter') {
          var pick = wikiSuggestItems[wikiSuggestActive] || wikiSuggestItems[0];
          if (pick) {
            event.preventDefault();
            pickWikiChar(pick.getAttribute('data-chart-wiki-suggest-slug'));
          }
          return;
        }
      }
      if (event.key === 'Escape' && (wikiSearch.value || state.wikiQuery)) {
        event.preventDefault();
        clearWikiSearch();
      }
    });
    wikiSearch.addEventListener('focus', function () {
      if ((state.wikiQuery || '').trim()) renderWikiSuggest();
    });
    wikiSearch.addEventListener('blur', function () {
      setTimeout(hideWikiSuggest, 120);
    });
  }

  function renderWikiList() {
    if (!wikiList) return;
    wikiList.innerHTML = '';
    if (!state.wiki.length) {
      var none = document.createElement('p');
      none.className = 'compose-hint';
      none.textContent = 'No characters in the wiki yet. Add one in the compose editor first.';
      wikiList.appendChild(none);
      hideWikiSuggest();
      return;
    }
    var shown = matchingWiki();
    if (!shown.length) {
      var empty = document.createElement('p');
      empty.className = 'compose-hint';
      empty.textContent = 'no characters match "' + String(state.wikiQuery || '').trim() + '".';
      wikiList.appendChild(empty);
      renderWikiSuggest();
      return;
    }
    shown.forEach(function (char) {
      var onChart = !!findNode(char.slug);
      var btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'chart-wiki-btn' + (onChart ? ' is-on' : '');
      btn.setAttribute('data-chart-wiki', char.slug);

      var thumb = document.createElement('span');
      thumb.className = 'chart-wiki-thumb';
      if (char.portrait) {
        var img = document.createElement('img');
        img.src = char.portrait;
        img.alt = '';
        img.loading = 'lazy';
        thumb.appendChild(img);
      } else {
        thumb.textContent = String(char.name || '?').trim().slice(0, 1).toUpperCase();
      }
      btn.appendChild(thumb);

      var info = document.createElement('span');
      info.className = 'chart-wiki-text';
      var strong = document.createElement('strong');
      strong.textContent = char.name || char.slug;
      info.appendChild(strong);
      if (char.role || char.short) {
        var small = document.createElement('small');
        small.textContent = char.role || char.short;
        info.appendChild(small);
      }
      btn.appendChild(info);

      var stateEl = document.createElement('span');
      stateEl.className = 'chart-wiki-state';
      stateEl.textContent = onChart ? 'on chart' : '+ add';
      btn.appendChild(stateEl);

      btn.addEventListener('click', function () {
        addOrSelect(char.slug);
      });
      wikiList.appendChild(btn);
    });
    renderWikiSuggest();
  }

  function renderNodePanel() {
    if (!nodePanel) return;
    var node = state.selected ? findNode(state.selected) : null;
    if (!node) {
      nodePanel.hidden = true;
      return;
    }
    nodePanel.hidden = false;
    var char = state.chars[node.slug] || {};
    if (nodeNameEl) nodeNameEl.textContent = char.name || node.slug;
    if (noteInput) {
      noteInput.value = node.note || '';
      noteInput.placeholder = char.subtitle || char.role || 'like Moroccan, or team captain';
    }
  }

  function renderGroups() {
    if (!groupsList) return;
    groupsList.innerHTML = '';
    if (groupsEmpty) groupsEmpty.hidden = state.chart.groups.length > 0;
    var nodes = placedNodes();
    state.chart.groups.forEach(function (group) {
      var row = document.createElement('div');
      row.className = 'chart-group-row';

      var head = document.createElement('div');
      head.className = 'chart-group-head';
      var colorInput = document.createElement('input');
      colorInput.type = 'color';
      colorInput.className = 'chart-color-input';
      colorInput.value = group.color;
      colorInput.setAttribute('aria-label', 'Group color');
      colorInput.addEventListener('input', function () {
        group.color = colorInput.value;
        view.redraw();
        markDirty();
      });
      head.appendChild(colorInput);

      var labelInput = document.createElement('input');
      labelInput.type = 'text';
      labelInput.className = 'compose-input chart-group-label';
      labelInput.maxLength = 40;
      labelInput.placeholder = 'group name';
      labelInput.value = group.label;
      labelInput.addEventListener('input', function () {
        group.label = labelInput.value;
        view.redraw();
        markDirty();
      });
      head.appendChild(labelInput);

      var del = document.createElement('button');
      del.type = 'button';
      del.className = 'link-btn chart-row-delete';
      del.textContent = 'remove';
      del.addEventListener('click', function () {
        state.chart.groups = state.chart.groups.filter(function (item) {
          return item !== group;
        });
        renderGroups();
        view.redraw();
        markDirty();
      });
      head.appendChild(del);
      row.appendChild(head);

      var options = document.createElement('div');
      options.className = 'chart-group-options';
      var showLabel = document.createElement('label');
      showLabel.className = 'chart-member-chip chart-group-showname';
      var showBox = document.createElement('input');
      showBox.type = 'checkbox';
      showBox.checked = group.showName !== false;
      showBox.addEventListener('change', function () {
        group.showName = showBox.checked;
        view.redraw();
        markDirty();
      });
      showLabel.appendChild(showBox);
      var showText = document.createElement('span');
      showText.textContent = 'show name on chart';
      showLabel.appendChild(showText);
      options.appendChild(showLabel);
      row.appendChild(options);

      var members = document.createElement('div');
      members.className = 'chart-group-members';
      if (!nodes.length) {
        var hint = document.createElement('p');
        hint.className = 'compose-hint';
        hint.textContent = 'Add characters to the chart first.';
        members.appendChild(hint);
      } else {
        nodes.forEach(function (node) {
          var label = document.createElement('label');
          label.className = 'chart-member-chip';
          var box = document.createElement('input');
          box.type = 'checkbox';
          box.checked = group.members.indexOf(node.slug) !== -1;
          box.addEventListener('change', function () {
            if (box.checked) {
              if (group.members.indexOf(node.slug) === -1) group.members.push(node.slug);
            } else {
              group.members = group.members.filter(function (slug) {
                return slug !== node.slug;
              });
            }
            view.redraw();
            markDirty();
          });
          label.appendChild(box);
          var span = document.createElement('span');
          span.textContent = charName(node.slug);
          label.appendChild(span);
          members.appendChild(label);
        });
      }
      row.appendChild(members);
      groupsList.appendChild(row);
    });
  }

  function fillLinkSelect(select, nodes, fallbackIndex) {
    if (!select) return;
    var previous = select.value;
    select.innerHTML = '';
    nodes.forEach(function (node) {
      var option = document.createElement('option');
      option.value = node.slug;
      option.textContent = charName(node.slug);
      select.appendChild(option);
    });
    var stillThere = nodes.some(function (node) {
      return node.slug === previous;
    });
    if (previous && stillThere) {
      select.value = previous;
    } else if (nodes[fallbackIndex <= nodes.length - 1 ? fallbackIndex : 0]) {
      select.value = nodes[fallbackIndex <= nodes.length - 1 ? fallbackIndex : 0].slug;
    }
    if (window.zayRefreshPicker) window.zayRefreshPicker(select);
  }

  function renderLinkControls() {
    var nodes = placedNodes();
    fillLinkSelect(linkFrom, nodes, 0);
    fillLinkSelect(linkTo, nodes, nodes.length > 1 ? 1 : 0);
    if (linkTo && linkFrom && nodes.length > 1 && linkTo.value === linkFrom.value) {
      linkTo.value = nodes[0].slug === linkFrom.value ? nodes[1].slug : nodes[0].slug;
      if (window.zayRefreshPicker) window.zayRefreshPicker(linkTo);
    }
    if (linkAddBtn) linkAddBtn.disabled = nodes.length < 2;
  }

  function renderLinks() {
    if (!linksList) return;
    linksList.innerHTML = '';
    if (linksEmpty) linksEmpty.hidden = state.chart.links.length > 0;
    state.chart.links.forEach(function (link) {
      var row = document.createElement('div');
      row.className = 'chart-link-row';
      var type = window.ZayChart.typeOf(link.type);
      var who = document.createElement('span');
      who.className = 'chart-link-who';
      var arrow = link.arrows === 'both' ? '↔' : link.arrows === 'none' ? '—' : '→';
      who.textContent = charName(link.from) + ' ' + arrow + ' ' + charName(link.to);
      row.appendChild(who);

      var tag = document.createElement('span');
      tag.className = 'chart-link-tag';
      var dot = document.createElement('span');
      dot.className = 'chart-link-dot';
      dot.style.background = type.color;
      tag.appendChild(dot);
      var text = document.createElement('span');
      text.textContent = (link.label || type.label) + ' · ' + type.label.toLowerCase();
      text.style.color = type.ink;
      tag.appendChild(text);
      row.appendChild(tag);

      var del = document.createElement('button');
      del.type = 'button';
      del.className = 'link-btn chart-row-delete';
      del.textContent = 'remove';
      del.addEventListener('click', function () {
        state.chart.links = state.chart.links.filter(function (item) {
          return item !== link;
        });
        renderLinks();
        view.redraw();
        markDirty();
      });
      row.appendChild(del);
      linksList.appendChild(row);
    });
  }

  function renderSidebars() {
    renderWikiList();
    renderNodePanel();
    renderGroups();
    renderLinkControls();
    renderLinks();
  }

  function renderAll() {
    view.setData(state.chart, state.chars);
    if (pz) pz.apply();
    renderSidebars();
  }

  function selectNode(slug) {
    state.selected = slug || '';
    if (view) view.selectNode(state.selected);
    renderNodePanel();
  }

  function addOrSelect(slug) {
    if (findNode(slug)) {
      selectNode(slug);
      return;
    }
    var char = state.chars[slug];
    if (!char) return;
    var count = state.chart.nodes.length;
    var cols = 4;
    var x = state.chart.width / 2 + ((count % cols) - (cols - 1) / 2) * 200;
    var y = state.chart.height / 2 + ((Math.floor(count / cols) % 3) - 1) * 170;
    x = clamp(x, 90, state.chart.width - 90);
    y = clamp(y, 90, state.chart.height - 90);
    state.chart.nodes.push({ slug: slug, x: x, y: y, note: '' });
    state.selected = slug;
    renderAll();
    selectNode(slug);
    markDirty();
  }

  function removeSelected() {
    var slug = state.selected;
    if (!slug) return;
    state.chart.nodes = state.chart.nodes.filter(function (node) {
      return node.slug !== slug;
    });
    state.chart.groups.forEach(function (group) {
      group.members = group.members.filter(function (member) {
        return member !== slug;
      });
    });
    state.chart.links = state.chart.links.filter(function (link) {
      return link.from !== slug && link.to !== slug;
    });
    state.selected = '';
    renderAll();
    markDirty();
  }

  /* ---------- events ---------- */

  var drag = null;

  function bindControls() {
    if (noteInput) {
      noteInput.addEventListener('input', function () {
        var node = state.selected ? findNode(state.selected) : null;
        if (!node) return;
        node.note = noteInput.value;
        view.updateNodeNote(node.slug, node.note);
        markDirty();
      });
    }
    if (nodeRemoveBtn) nodeRemoveBtn.addEventListener('click', removeSelected);
    if (groupAddBtn) {
      groupAddBtn.addEventListener('click', function () {
        var colors = window.ZayChart.GROUP_PALETTE;
        var group = {
          id: 'group-' + Date.now().toString(36) + Math.floor(Math.random() * 1000),
          label: 'New group',
          color: colors[state.chart.groups.length % colors.length],
          members: state.selected ? [state.selected] : [],
          showName: true,
          labelOffset: { dx: 0, dy: 0 },
        };
        state.chart.groups.push(group);
        renderGroups();
        view.redraw();
        markDirty();
      });
    }
    if (linkAddBtn) {
      linkAddBtn.addEventListener('click', function () {
        var from = linkFrom ? linkFrom.value : '';
        var to = linkTo ? linkTo.value : '';
        if (!from || !to) {
          setStatus('pick two characters first.', 'error');
          return;
        }
        if (from === to) {
          setStatus('pick two different characters for an arrow.', 'error');
          return;
        }
        state.chart.links.push({
          from: from,
          to: to,
          label: linkLabel ? linkLabel.value.trim() : '',
          type: window.ZayChart.typeOf(state.linkColor).id,
          arrows: linkArrows ? linkArrows.value : 'to',
        });
        if (linkLabel) linkLabel.value = '';
        renderLinks();
        view.redraw();
        markDirty();
      });
    }
    if (saveBtn) saveBtn.addEventListener('click', save);
    if (downloadBtn) {
      downloadBtn.addEventListener('click', function () {
        if (downloadBtn.disabled) return;
        downloadBtn.disabled = true;
        setStatus('making image…', '');
        window.ZayChart.downloadImage(state.chart, state.chars, { filename: 'relationship-chart.png' })
          .then(function () {
            downloadBtn.disabled = false;
            if (state.owner && state.dirty) setStatus('image downloaded. unsaved changes remain.', 'ok');
            else setStatus('image downloaded.', 'ok');
          })
          .catch(function (error) {
            downloadBtn.disabled = false;
            setStatus(error && error.message ? error.message : 'could not make the image.', 'error');
          });
      });
    }
    if (resetBtn) {
      resetBtn.addEventListener('click', function () {
        if (state.owner && state.dirty && !window.confirm('Discard your changes and load the site chart again?')) return;
        if (!state.owner) clearDraft();
        state.chart = cloneSiteChart();
        state.selected = '';
        state.dirty = false;
        renderAll();
        setStatus(state.owner ? 'loaded the site chart.' : 'loaded the site chart. your draft was cleared.', '');
      });
    }

    stage.addEventListener('pointerdown', function (event) {
      var el = event.target && event.target.closest ? event.target.closest('[data-chart-node]') : null;
      if (!el) return;
      var slug = el.getAttribute('data-chart-node');
      var node = findNode(slug);
      if (!node) return;
      event.preventDefault();
      event.stopPropagation();
      selectNode(slug);
      var rect = stage.getBoundingClientRect();
      var scale = rect.width / state.chart.width || 1;
      var lx = (event.clientX - rect.left) / scale;
      var ly = (event.clientY - rect.top) / scale;
      drag = {
        slug: slug,
        pointerId: event.pointerId,
        offsetX: lx - node.x,
        offsetY: ly - node.y,
      };
      try {
        el.setPointerCapture(event.pointerId);
      } catch (error) {
        /* pointer capture is optional */
      }
    });

    stage.addEventListener('pointermove', function (event) {
      if (!drag || event.pointerId !== drag.pointerId) return;
      var node = findNode(drag.slug);
      if (!node) return;
      var rect = stage.getBoundingClientRect();
      var scale = rect.width / state.chart.width || 1;
      var lx = (event.clientX - rect.left) / scale;
      var ly = (event.clientY - rect.top) / scale;
      var x = clamp(lx - drag.offsetX, 90, state.chart.width - 90);
      var y = clamp(ly - drag.offsetY, 90, state.chart.height - 90);
      x = Math.round(x);
      y = Math.round(y);
      if (x === node.x && y === node.y) return;
      view.updateNode(drag.slug, x, y);
      markDirty();
    });

    function endDrag(event) {
      if (!drag) return;
      if (event && event.pointerId != null && event.pointerId !== drag.pointerId) return;
      drag = null;
    }
    stage.addEventListener('pointerup', endDrag);
    stage.addEventListener('pointercancel', endDrag);

    window.addEventListener('beforeunload', function (event) {
      if (!state.dirty) return;
      event.preventDefault();
      event.returnValue = '';
    });
  }

  function selectLinkColor(id) {
    state.linkColor = window.ZayChart.typeOf(id).id;
    if (!linkType) return;
    Array.prototype.slice.call(linkType.querySelectorAll('[data-chart-color]')).forEach(function (btn) {
      var on = btn.getAttribute('data-chart-color') === state.linkColor;
      btn.classList.toggle('is-active', on);
      btn.setAttribute('aria-checked', on ? 'true' : 'false');
    });
  }

  function buildTypeOptions() {
    if (!linkType) return;
    linkType.innerHTML = '';
    window.ZayChart.TYPES.forEach(function (type) {
      var btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'chart-swatch';
      btn.setAttribute('data-chart-color', type.id);
      btn.setAttribute('role', 'radio');
      btn.setAttribute('aria-checked', 'false');
      btn.setAttribute('aria-label', type.label + ' arrow color');
      btn.title = type.label;
      btn.style.setProperty('--swatch', type.color);
      var dot = document.createElement('span');
      dot.className = 'chart-swatch-dot';
      btn.appendChild(dot);
      var name = document.createElement('span');
      name.className = 'chart-swatch-name';
      name.textContent = type.label;
      btn.appendChild(name);
      btn.addEventListener('click', function () {
        selectLinkColor(type.id);
      });
      linkType.appendChild(btn);
    });
    selectLinkColor(state.linkColor);
  }

  function initEditor() {
    view = window.ZayChart.mount(stage, {
      editor: true,
      onGroupLabelMove: function () {
        markDirty();
      },
    });
    view.setData(state.chart, state.chars);
    pz = window.ZayChart.panZoom(viewport, stage, view.getSize);
    buildTypeOptions();
    bindControls();
    bindWikiSearch();
    renderAll();
    setStatus('', '');
  }

  function applyVisitorUi(draftLoaded) {
    state.owner = false;
    if (saveBtn) saveBtn.hidden = true;
    if (whoEl) whoEl.hidden = true;
    if (downloadBtn) {
      downloadBtn.classList.add('btn-primary');
      downloadBtn.classList.remove('btn-ghost');
    }
    if (modeNote) {
      modeNote.textContent = draftLoaded
        ? 'You\'re editing your own copy from a saved draft in this browser and it\'s not saved to the site. Press download image when you are done.'
        : 'Drag characters, add groups and arrows, then press download image when you\'re done.';
    }
    state.dirty = false;
  }

  function applyOwnerUi() {
    state.owner = true;
    if (saveBtn) saveBtn.hidden = false;
    if (whoEl) whoEl.hidden = false;
    if (downloadBtn) {
      downloadBtn.classList.remove('btn-primary');
      downloadBtn.classList.add('btn-ghost');
    }
    if (modeNote) {
      modeNote.textContent = 'Connected as the site editor. Press save chart to update the live chart, or download image to save a picture.';
    }
  }

  function fallbackToVisitor() {
    var draft = readDraft();
    if (draft) {
      state.chart = draft;
      state.selected = '';
      renderAll();
    }
    applyVisitorUi(!!draft);
    setStatus('', '');
  }

  function boot() {
    state.token = storedToken();
    if (app) app.hidden = false;
    if (!state.token) {
      var draft = readDraft();
      if (draft) state.chart = draft;
      applyVisitorUi(!!draft);
      initEditor();
      return;
    }
    applyVisitorUi(false);
    initEditor();
    api('/repos/' + REPO)
      .then(function (res) {
        if (!res.ok) {
          state.token = '';
          fallbackToVisitor();
          return;
        }
        applyOwnerUi();
        if (pz) pz.apply();
        api('/user')
          .then(function (userRes) {
            if (userRes.ok && userRes.data && userRes.data.login && userEl) {
              userEl.textContent = userRes.data.login;
            }
          })
          .catch(function () {
            /* name is optional */
          });
      })
      .catch(function () {
        state.token = '';
        fallbackToVisitor();
      });
  }

  boot();
})();
