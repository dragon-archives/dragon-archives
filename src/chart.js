// Relationship chart renderer and pan/zoom.
// Used by /chart/ (viewer) and /chart/edit/ (editor).

(function () {
  'use strict';

  var NS = 'http://www.w3.org/2000/svg';

  var TYPES = [
    { id: 'love', label: 'Love', color: '#F0507A', symbol: '♥' },
    { id: 'best-friends', label: 'Best Friends', color: '#E5396B', symbol: '♥' },
    { id: 'friends', label: 'Friends', color: '#F47C93', symbol: '♡' },
    { id: 'family', label: 'Family', color: '#3E8ED0', symbol: '★' },
    { id: 'rivals', label: 'Rivals', color: '#F26A45', symbol: '✕' },
    { id: 'roommates', label: 'Roommates', color: '#9589EE', symbol: '⌂' },
    { id: 'acquaintances', label: 'Acquaintances', color: '#3FB98F', symbol: '◆' },
    { id: 'hate', label: 'Hate', color: '#232329', symbol: '✕' },
    { id: 'other', label: 'Other', color: '#8A7F9E', symbol: '●' },
  ];

  var NODE_PALETTE = ['#F2B8CC', '#CDBBF2', '#B9DCF2', '#F2DCA6', '#BEE6CC', '#F2C4A4', '#E6B8D8'];
  var GROUP_PALETTE = ['#CDBBF2', '#F6B3C8', '#F2DDA2', '#B7DCF3', '#BDE8CD', '#F3C6A6', '#D9D4E8'];

  function typeOf(id) {
    var key = String(id || '').toLowerCase();
    for (var i = 0; i < TYPES.length; i++) {
      if (TYPES[i].id === key) return TYPES[i];
    }
    return TYPES[TYPES.length - 1];
  }

  function clamp(value, min, max) {
    return Math.max(min, Math.min(max, value));
  }

  function f(n) {
    return (Math.round(n * 10) / 10).toString();
  }

  function normalize(x, y) {
    var len = Math.sqrt(x * x + y * y) || 1;
    return { x: x / len, y: y / len };
  }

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

  function svgEl(name, attrs) {
    var el = document.createElementNS(NS, name);
    if (attrs) {
      for (var key in attrs) {
        if (Object.prototype.hasOwnProperty.call(attrs, key)) {
          el.setAttribute(key, attrs[key]);
        }
      }
    }
    return el;
  }

  function normalizeChart(data) {
    if (!data || typeof data !== 'object') data = {};
    data.width = clamp(Number(data.width) || 1300, 600, 2400);
    data.height = clamp(Number(data.height) || 850, 400, 1800);
    if (!Array.isArray(data.nodes)) data.nodes = [];
    if (!Array.isArray(data.groups)) data.groups = [];
    if (!Array.isArray(data.links)) data.links = [];
    data.nodes.forEach(function (node) {
      node.slug = String(node.slug || '');
      node.x = Number(node.x) || 0;
      node.y = Number(node.y) || 0;
      if (typeof node.note !== 'string') node.note = node.note == null ? '' : String(node.note);
    });
    data.groups.forEach(function (group, index) {
      if (!group.id) group.id = 'group-' + (index + 1);
      group.id = String(group.id);
      group.label = String(group.label || '');
      group.color = isHex(group.color) ? String(group.color) : GROUP_PALETTE[index % GROUP_PALETTE.length];
      if (!Array.isArray(group.members)) group.members = [];
      group.members = group.members.map(String).filter(Boolean);
    });
    data.links.forEach(function (link) {
      link.from = String(link.from || '');
      link.to = String(link.to || '');
      link.label = String(link.label || '');
      link.type = typeOf(link.type).id;
      link.arrows = link.arrows === 'both' || link.arrows === 'none' ? link.arrows : 'to';
    });
    return data;
  }

  function convexHull(points) {
    var pts = points.slice().sort(function (a, b) {
      return a.x - b.x || a.y - b.y;
    });
    if (pts.length <= 2) return pts;
    var cross = function (o, a, b) {
      return (a.x - o.x) * (b.y - o.y) - (a.y - o.y) * (b.x - o.x);
    };
    var lower = [];
    pts.forEach(function (p) {
      while (lower.length >= 2 && cross(lower[lower.length - 2], lower[lower.length - 1], p) <= 0) {
        lower.pop();
      }
      lower.push(p);
    });
    var upper = [];
    for (var i = pts.length - 1; i >= 0; i--) {
      var p = pts[i];
      while (upper.length >= 2 && cross(upper[upper.length - 2], upper[upper.length - 1], p) <= 0) {
        upper.pop();
      }
      upper.push(p);
    }
    lower.pop();
    upper.pop();
    return lower.concat(upper);
  }

  function smoothClosedPath(pts) {
    var count = pts.length;
    if (count < 3) return '';
    var mid = function (a, b) {
      return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
    };
    var start = mid(pts[count - 1], pts[0]);
    var d = 'M ' + f(start.x) + ' ' + f(start.y);
    for (var i = 0; i < count; i++) {
      var p = pts[i];
      var m = mid(p, pts[(i + 1) % count]);
      d += ' Q ' + f(p.x) + ' ' + f(p.y) + ' ' + f(m.x) + ' ' + f(m.y);
    }
    return d + ' Z';
  }

  function addPill(parent, cx, cy, text, bg, fg, opts) {
    opts = opts || {};
    var g = svgEl('g', { class: opts.className || '' });
    var fontSize = opts.fontSize || 12;
    var label = svgEl('text', {
      x: cx,
      y: cy,
      'text-anchor': 'middle',
      'dominant-baseline': 'central',
      'font-size': fontSize,
      'font-weight': opts.weight || 600,
      fill: fg,
      'letter-spacing': '0.01em',
    });
    label.textContent = text;
    g.appendChild(label);
    parent.appendChild(g);
    var w = 0;
    try {
      w = label.getComputedTextLength();
    } catch (error) {
      w = 0;
    }
    if (!w) w = text.length * 6.4 * (fontSize / 12);
    var padX = opts.padX != null ? opts.padX : 13;
    var h = opts.height || 24;
    var rect = svgEl('rect', {
      x: cx - w / 2 - padX,
      y: cy - h / 2,
      width: w + padX * 2,
      height: h,
      rx: h / 2,
      ry: h / 2,
      fill: bg,
      stroke: opts.stroke || bg,
      'stroke-width': opts.strokeWidth || 1.4,
    });
    g.insertBefore(rect, label);
    return g;
  }

  function addArrow(parent, tip, dir, color) {
    var len = 11;
    var half = 5.5;
    var bx = tip.x - dir.x * len;
    var by = tip.y - dir.y * len;
    var px = -dir.y;
    var py = dir.x;
    var points = [
      f(tip.x) + ',' + f(tip.y),
      f(bx + px * half) + ',' + f(by + py * half),
      f(bx - px * half) + ',' + f(by - py * half),
    ].join(' ');
    parent.appendChild(svgEl('polygon', { points: points, fill: color }));
  }

  function nodeSubtitle(node, char) {
    return String(node.note || char.subtitle || char.role || '').trim();
  }

  function mount(stage, opts) {
    opts = opts || {};
    var editor = !!opts.editor;
    var chart = normalizeChart({});
    var chars = {};
    var svg = null;
    var gGroups = null;
    var gLinks = null;
    var nodesLayer = null;
    var placed = {};
    var nodeEls = {};
    var selectedSlug = '';

    function initDom() {
      stage.innerHTML = '';
      stage.classList.add('chart-stage');
      svg = svgEl('svg', { class: 'chart-svg', 'aria-hidden': 'true' });
      gGroups = svgEl('g', { class: 'chart-groups' });
      gLinks = svgEl('g', { class: 'chart-links' });
      svg.appendChild(gGroups);
      svg.appendChild(gLinks);
      stage.appendChild(svg);
      nodesLayer = document.createElement('div');
      nodesLayer.className = 'chart-nodes-layer';
      stage.appendChild(nodesLayer);
    }

    function buildNodeEl(entry) {
      var node = entry.node;
      var char = entry.char;
      var el = document.createElement(editor ? 'div' : 'a');
      el.className = 'chart-node' + (editor ? ' chart-node--edit' : '');
      el.setAttribute('data-chart-node', node.slug);
      if (!editor) {
        el.setAttribute('href', char.href || '/wiki/' + encodeURIComponent(node.slug) + '/');
      }
      var ring = isHex(char.color) ? char.color : NODE_PALETTE[entry.index % NODE_PALETTE.length];
      el.style.setProperty('--ring', ring);
      el.style.setProperty('--tint', tintOf(ring));

      var avatar = document.createElement('span');
      avatar.className = 'chart-node-avatar';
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
      name.className = 'chart-node-name';
      name.textContent = char.name || node.slug;
      el.appendChild(name);

      var sub = document.createElement('span');
      sub.className = 'chart-node-sub';
      var subText = nodeSubtitle(node, char);
      sub.textContent = subText;
      if (!subText) sub.hidden = true;
      el.appendChild(sub);

      el.style.left = node.x + 'px';
      el.style.top = node.y + 'px';
      if (editor) el.style.touchAction = 'none';
      return el;
    }

    function renderNodes() {
      nodesLayer.innerHTML = '';
      placed = {};
      nodeEls = {};
      var placedCount = 0;
      chart.nodes.forEach(function (node) {
        if (!node.slug || placed[node.slug]) return;
        var char = chars[node.slug];
        if (!char) return;
        var entry = { node: node, char: char, index: placedCount };
        placedCount++;
        placed[node.slug] = entry;
        var el = buildNodeEl(entry);
        nodesLayer.appendChild(el);
        nodeEls[node.slug] = el;
      });
    }

    function drawGroups() {
      gGroups.innerHTML = '';
      (chart.groups || []).forEach(function (group) {
        var members = (group.members || []).filter(function (slug) {
          return !!placed[slug];
        });
        if (!members.length) return;
        var points = [];
        members.forEach(function (slug) {
          var node = placed[slug].node;
          for (var k = 0; k < 18; k++) {
            var angle = (Math.PI * 2 * k) / 18;
            points.push({ x: node.x + Math.cos(angle) * 98, y: node.y + Math.sin(angle) * 98 });
          }
        });
        var hull = convexHull(points);
        if (hull.length < 3) return;
        var color = isHex(group.color) ? group.color : GROUP_PALETTE[0];
        gGroups.appendChild(
          svgEl('path', {
            d: smoothClosedPath(hull),
            fill: color,
            'fill-opacity': '0.48',
            stroke: color,
            'stroke-opacity': '0.38',
            'stroke-width': '2',
          })
        );
        var label = String(group.label || '').trim();
        if (!label) return;
        var minX = Infinity;
        var maxX = -Infinity;
        var minY = Infinity;
        hull.forEach(function (p) {
          if (p.x < minX) minX = p.x;
          if (p.x > maxX) maxX = p.x;
          if (p.y < minY) minY = p.y;
        });
        addPill(
          gGroups,
          (minX + maxX) / 2,
          minY + 34,
          label,
          color,
          textColorFor(color),
          { className: 'chart-group-pill', fontSize: 14, weight: 700, height: 28, padX: 16 }
        );
      });
    }

    function drawLinks() {
      gLinks.innerHTML = '';
      var links = chart.links || [];
      var pairMap = {};
      var pairOrder = [];
      links.forEach(function (link) {
        if (!placed[link.from] || !placed[link.to] || link.from === link.to) return;
        var first = link.from < link.to ? link.from : link.to;
        var second = link.from < link.to ? link.to : link.from;
        var key = first + '|' + second;
        if (!pairMap[key]) {
          pairMap[key] = [];
          pairOrder.push(key);
        }
        pairMap[key].push(link);
      });

      pairOrder.forEach(function (key) {
        var list = pairMap[key];
        list.forEach(function (link, idx) {
          var type = typeOf(link.type);
          var a = placed[link.from].node;
          var b = placed[link.to].node;
          var c1 = link.from < link.to ? a : b;
          var c2 = link.from < link.to ? b : a;
          var dx = c2.x - c1.x;
          var dy = c2.y - c1.y;
          var dist = Math.sqrt(dx * dx + dy * dy);
          if (dist < 1) return;
          var ux = dx / dist;
          var uy = dy / dist;
          var nx = -uy;
          var ny = ux;
          var side = list.length > 1 ? (idx % 2 === 0 ? 1 : -1) : 1;
          var bend = dist * (list.length > 1 ? 0.2 : 0.11);
          var ctrl = {
            x: (c1.x + c2.x) / 2 + nx * bend * side,
            y: (c1.y + c2.y) / 2 + ny * bend * side,
          };
          var p1 = { x: a.x, y: a.y };
          var p2 = { x: b.x, y: b.y };
          var r = Math.min(50, Math.max(16, dist * 0.3));
          var d1 = normalize(ctrl.x - p1.x, ctrl.y - p1.y);
          var d2 = normalize(ctrl.x - p2.x, ctrl.y - p2.y);
          var s = { x: p1.x + d1.x * r, y: p1.y + d1.y * r };
          var e = { x: p2.x + d2.x * r, y: p2.y + d2.y * r };
          var color = type.color;
          gLinks.appendChild(
            svgEl('path', {
              d: 'M ' + f(s.x) + ' ' + f(s.y) + ' Q ' + f(ctrl.x) + ' ' + f(ctrl.y) + ' ' + f(e.x) + ' ' + f(e.y),
              fill: 'none',
              stroke: color,
              'stroke-width': '3.2',
              'stroke-linecap': 'round',
            })
          );
          if (link.arrows !== 'none') {
            addArrow(gLinks, e, normalize(e.x - ctrl.x, e.y - ctrl.y), color);
          }
          if (link.arrows === 'both') {
            addArrow(gLinks, s, normalize(s.x - ctrl.x, s.y - ctrl.y), color);
          }
          var label = String(link.label || '').trim();
          if (label) {
            var mx = 0.25 * s.x + 0.5 * ctrl.x + 0.25 * e.x;
            var my = 0.25 * s.y + 0.5 * ctrl.y + 0.25 * e.y;
            addPill(
              gLinks,
              mx,
              my,
              (type.symbol ? type.symbol + ' ' : '') + label,
              '#fffdf9',
              color,
              {
                className: 'chart-link-pill',
                stroke: color,
                strokeWidth: 1.5,
                fontSize: 13,
                height: 26,
                padX: 13,
                weight: 600,
              }
            );
          }
        });
      });
    }

    function redraw() {
      gGroups.innerHTML = '';
      gLinks.innerHTML = '';
      drawGroups();
      drawLinks();
    }

    function selectNode(slug) {
      selectedSlug = String(slug || '');
      Object.keys(nodeEls).forEach(function (key) {
        nodeEls[key].classList.toggle('is-selected', key === selectedSlug);
      });
    }

    function setData(nextChart, nextChars) {
      chart = normalizeChart(nextChart);
      chars = nextChars || {};
      stage.style.width = chart.width + 'px';
      stage.style.height = chart.height + 'px';
      svg.setAttribute('viewBox', '0 0 ' + chart.width + ' ' + chart.height);
      svg.setAttribute('width', chart.width);
      svg.setAttribute('height', chart.height);
      renderNodes();
      redraw();
      selectNode(selectedSlug);
    }

    function updateNode(slug, x, y) {
      var entry = placed[slug];
      if (!entry) return;
      entry.node.x = x;
      entry.node.y = y;
      var el = nodeEls[slug];
      if (el) {
        el.style.left = x + 'px';
        el.style.top = y + 'px';
      }
      redraw();
    }

    function updateNodeNote(slug, note) {
      var entry = placed[slug];
      if (!entry) return;
      entry.node.note = note;
      var el = nodeEls[slug];
      if (!el) return;
      var sub = el.querySelector('.chart-node-sub');
      if (!sub) return;
      var text = nodeSubtitle(entry.node, entry.char);
      sub.textContent = text;
      sub.hidden = !text;
    }

    function getSize() {
      return { width: chart.width, height: chart.height };
    }

    initDom();
    return {
      setData: setData,
      redraw: redraw,
      updateNode: updateNode,
      updateNodeNote: updateNodeNote,
      selectNode: selectNode,
      getSize: getSize,
    };
  }

  function panZoom(viewport, stage, getSize) {
    var frame = (viewport.closest && viewport.closest('[data-chart-frame]')) || viewport.parentNode;
    var zoom = 1;
    var panX = 0;
    var panY = 0;
    var fit = 1;
    var dragging = false;
    var moved = false;
    var pointerId = null;
    var startX = 0;
    var startY = 0;
    var startPanX = 0;
    var startPanY = 0;
    var suppressUntil = 0;

    function apply() {
      var size = getSize();
      var vw = viewport.clientWidth || 1;
      var vh = viewport.clientHeight || 1;
      fit = Math.min(vw / size.width, vh / size.height) || 1;
      if (fit > 1) fit = 1;
      var scale = fit * zoom;
      var maxX = Math.max(0, (size.width * scale - vw) / 2);
      var maxY = Math.max(0, (size.height * scale - vh) / 2);
      panX = clamp(panX, -maxX, maxX);
      panY = clamp(panY, -maxY, maxY);
      var tx = (vw - size.width * scale) / 2 + panX;
      var ty = (vh - size.height * scale) / 2 + panY;
      stage.style.transform =
        'translate(' + tx.toFixed(2) + 'px,' + ty.toFixed(2) + 'px) scale(' + scale.toFixed(4) + ')';
    }

    function setZoom(next) {
      next = clamp(next, 1, 4);
      if (next === zoom) return;
      var ratio = next / zoom;
      panX *= ratio;
      panY *= ratio;
      zoom = next;
      apply();
    }

    function reset() {
      zoom = 1;
      panX = 0;
      panY = 0;
      apply();
    }

    viewport.addEventListener('pointerdown', function (event) {
      if (event.button != null && event.button !== 0) return;
      if (event.target && event.target.closest && event.target.closest('[data-chart-zoom]')) return;
      dragging = true;
      moved = false;
      pointerId = event.pointerId;
      startX = event.clientX;
      startY = event.clientY;
      startPanX = panX;
      startPanY = panY;
      try {
        viewport.setPointerCapture(event.pointerId);
      } catch (error) {
        /* pointer capture is optional */
      }
    });

    viewport.addEventListener('pointermove', function (event) {
      if (!dragging || event.pointerId !== pointerId) return;
      var dx = event.clientX - startX;
      var dy = event.clientY - startY;
      if (!moved && Math.sqrt(dx * dx + dy * dy) < 6) return;
      moved = true;
      viewport.classList.add('is-dragging');
      panX = startPanX + dx;
      panY = startPanY + dy;
      apply();
    });

    function endDrag(event) {
      if (!dragging) return;
      if (event && event.pointerId != null && event.pointerId !== pointerId) return;
      dragging = false;
      pointerId = null;
      viewport.classList.remove('is-dragging');
      if (moved) suppressUntil = Date.now() + 400;
      moved = false;
    }

    viewport.addEventListener('pointerup', endDrag);
    viewport.addEventListener('pointercancel', endDrag);
    viewport.addEventListener(
      'click',
      function (event) {
        if (Date.now() < suppressUntil) {
          event.preventDefault();
          event.stopPropagation();
          suppressUntil = 0;
        }
      },
      true
    );
    viewport.addEventListener(
      'wheel',
      function (event) {
        if (!event.ctrlKey && !event.metaKey) return;
        event.preventDefault();
        setZoom(zoom * (event.deltaY < 0 ? 1.15 : 1 / 1.15));
      },
      { passive: false }
    );

    var zoomIn = frame.querySelector('[data-chart-zoom-in]');
    var zoomOut = frame.querySelector('[data-chart-zoom-out]');
    var zoomReset = frame.querySelector('[data-chart-zoom-reset]');
    if (zoomIn) zoomIn.addEventListener('click', function () { setZoom(zoom * 1.3); });
    if (zoomOut) zoomOut.addEventListener('click', function () { setZoom(zoom / 1.3); });
    if (zoomReset) zoomReset.addEventListener('click', reset);

    if (window.ResizeObserver) {
      new ResizeObserver(function () {
        apply();
      }).observe(viewport);
    } else {
      window.addEventListener('resize', apply);
    }
    apply();

    return { apply: apply, reset: reset, setZoom: setZoom };
  }

  function renderLegend(legendEl, chart) {
    if (!legendEl) return;
    legendEl.innerHTML = '';
    var used = [];
    (chart.links || []).forEach(function (link) {
      var type = typeOf(link.type);
      var found = used.some(function (item) {
        return item.id === type.id;
      });
      if (!found) used.push(type);
    });
    if (!used.length) {
      legendEl.hidden = true;
      return;
    }
    legendEl.hidden = false;
    var title = document.createElement('span');
    title.className = 'chart-legend-title';
    title.textContent = 'arrow colors';
    legendEl.appendChild(title);
    used.forEach(function (type) {
      var item = document.createElement('span');
      item.className = 'chart-legend-item';
      var dot = document.createElement('span');
      dot.className = 'chart-legend-dot';
      dot.style.background = type.color;
      dot.textContent = type.symbol || '';
      item.appendChild(dot);
      var text = document.createElement('span');
      text.textContent = type.label;
      item.appendChild(text);
      legendEl.appendChild(item);
    });
  }

  function initChartPage() {
    var page = document.querySelector('[data-chart-page]');
    if (!page) return;
    var dataEl = document.getElementById('chart-data');
    if (!dataEl) return;
    var payload = null;
    try {
      payload = JSON.parse(dataEl.textContent || '{}');
    } catch (error) {
      payload = null;
    }
    if (!payload) return;
    var stage = page.querySelector('[data-chart-stage]');
    var viewport = page.querySelector('[data-chart-viewport]');
    if (!stage || !viewport) return;
    var view = mount(stage, { editor: false });
    view.setData(payload.chart || {}, payload.chars || {});
    panZoom(viewport, stage, view.getSize);
    renderLegend(page.querySelector('[data-chart-legend]'), payload.chart || {});
  }

  window.ZayChart = {
    TYPES: TYPES,
    GROUP_PALETTE: GROUP_PALETTE,
    typeOf: typeOf,
    mount: mount,
    panZoom: panZoom,
  };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initChartPage);
  } else {
    initChartPage();
  }
})();
