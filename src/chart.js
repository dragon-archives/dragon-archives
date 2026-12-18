// Relationship chart renderer and pan/zoom.
// Used by /chart/ (viewer) and /chart/edit/ (editor).

(function () {
  'use strict';

  var NS = 'http://www.w3.org/2000/svg';

  var TYPES = [
    { id: 'red', label: 'red', color: '#EA6161' },
    { id: 'orange', label: 'orange', color: '#FEB15B' },
    { id: 'yellow', label: 'yellow', color: '#FFF889' },
    { id: 'green', label: 'green', color: '#92E554' },
    { id: 'mint', label: 'mint', color: '#24CF92' },
    { id: 'blue', label: 'blue', color: '#3697DD' },
    { id: 'purple', label: 'purple', color: '#B06EEC' },
    { id: 'pink', label: 'pink', color: '#FF8FE1' },
  ];

  // Old relationship types from earlier charts map to the new color names.
  var LEGACY_TYPES = {
    love: 'red',
    'best-friends': 'pink',
    friends: 'orange',
    family: 'yellow',
    rivals: 'red',
    roommates: 'purple',
    acquaintances: 'mint',
    hate: 'red',
    other: 'blue',
  };

  TYPES.forEach(function (type) {
    type.symbol = '';
    type.ink = readableInk(type.color);
  });

  var NODE_PALETTE = ['#F2B8CC', '#CDBBF2', '#B9DCF2', '#F2DCA6', '#BEE6CC', '#F2C4A4', '#E6B8D8'];
  var GROUP_PALETTE = ['#CDBBF2', '#F6B3C8', '#F2DDA2', '#B7DCF3', '#BDE8CD', '#F3C6A6', '#D9D4E8'];

  function typeOf(id) {
    var key = String(id || '').toLowerCase();
    for (var i = 0; i < TYPES.length; i++) {
      if (TYPES[i].id === key) return TYPES[i];
    }
    var legacy = LEGACY_TYPES[key];
    if (legacy) {
      for (var j = 0; j < TYPES.length; j++) {
        if (TYPES[j].id === legacy) return TYPES[j];
      }
    }
    return TYPES[0];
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

  function relativeLuminance(rgb) {
    var channel = function (value) {
      var v = value / 255;
      return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4);
    };
    return 0.2126 * channel(rgb[0]) + 0.7152 * channel(rgb[1]) + 0.0722 * channel(rgb[2]);
  }

  // Keep text in the same color, but darken very light colors so they read on white.
  function readableInk(hex) {
    var rgb = hexToRgb(hex);
    var bgLum = relativeLuminance([255, 253, 249]);
    var fgLum = relativeLuminance(rgb);
    if ((bgLum + 0.05) / (fgLum + 0.05) >= 3) return hex;
    var lo = 0;
    var hi = 1;
    for (var i = 0; i < 24; i++) {
      var mid = (lo + hi) / 2;
      var scaled = [rgb[0] * mid, rgb[1] * mid, rgb[2] * mid];
      if ((bgLum + 0.05) / (relativeLuminance(scaled) + 0.05) >= 3) lo = mid;
      else hi = mid;
    }
    var parts = rgb.map(function (value) {
      var part = Math.round(value * lo).toString(16);
      return part.length < 2 ? '0' + part : part;
    });
    return '#' + parts.join('');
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
      group.showName = group.showName !== false;
      var offset = group.labelOffset && typeof group.labelOffset === 'object' ? group.labelOffset : {};
      group.labelOffset = {
        dx: Number.isFinite(Number(offset.dx)) ? Number(offset.dx) : 0,
        dy: Number.isFinite(Number(offset.dy)) ? Number(offset.dy) : 0,
      };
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

  /* ---------- group slime shape ---------- */

  // Groups are one soft blob. Each member gets a round halo, and a thick
  // spoke joins every member to the group's center, like the AMIX tool.
  var SLIME_NODE_R = 55;
  var SLIME_BAND_R = 35;
  var SLIME_BLEND = 26;
  var SLIME_CELL = 4;
  var SLIME_MAX_CELLS = 50000;

  // Edges for marching squares: 0 = top, 1 = right, 2 = bottom, 3 = left.
  var SLIME_TABLE = [
    [], [[3, 0]], [[0, 1]], [[3, 1]], [[1, 2]], [[3, 0], [1, 2]], [[0, 2]], [[3, 2]],
    [[2, 3]], [[0, 2]], [[0, 1], [2, 3]], [[1, 2]], [[1, 3]], [[0, 1]], [[3, 0]], [],
  ];

  function smoothMin(a, b, k) {
    var h = clamp(0.5 + (0.5 * (b - a)) / k, 0, 1);
    return b + (a - b) * h - k * h * (1 - h);
  }

  function segmentDistance(px, py, x1, y1, x2, y2) {
    var vx = x2 - x1;
    var vy = y2 - y1;
    var len2 = vx * vx + vy * vy;
    var t = len2 > 0 ? clamp(((px - x1) * vx + (py - y1) * vy) / len2, 0, 1) : 0;
    var dx = px - (x1 + vx * t);
    var dy = py - (y1 + vy * t);
    return Math.sqrt(dx * dx + dy * dy);
  }

  function slimePrimitives(nodes) {
    var prims = nodes.map(function (node) {
      return { type: 'circle', x: node.x, y: node.y, r: SLIME_NODE_R };
    });
    if (nodes.length < 2) return prims;
    // Every member gets a thick spoke to the average center of the group.
    // This lets spread-out groups read as one shape.
    var cx = 0;
    var cy = 0;
    nodes.forEach(function (node) {
      cx += node.x;
      cy += node.y;
    });
    cx /= nodes.length;
    cy /= nodes.length;
    nodes.forEach(function (node) {
      prims.push({
        type: 'band',
        x1: node.x,
        y1: node.y,
        x2: cx,
        y2: cy,
        r: SLIME_BAND_R,
      });
    });
    return prims;
  }

  // The group name sits at the top center of the members' area.
  function groupLabelBase(nodes) {
    var minX = Infinity;
    var maxX = -Infinity;
    var minY = Infinity;
    nodes.forEach(function (node) {
      if (node.x - SLIME_NODE_R < minX) minX = node.x - SLIME_NODE_R;
      if (node.x + SLIME_NODE_R > maxX) maxX = node.x + SLIME_NODE_R;
      if (node.y - SLIME_NODE_R < minY) minY = node.y - SLIME_NODE_R;
    });
    return { x: (minX + maxX) / 2, y: minY + 12 };
  }

  // Distance to the blob edge. Negative values are inside the blob.
  function slimeField(prims, x, y) {
    var value = Infinity;
    for (var i = 0; i < prims.length; i++) {
      var prim = prims[i];
      var dist;
      if (prim.type === 'circle') {
        var dx = x - prim.x;
        var dy = y - prim.y;
        dist = Math.sqrt(dx * dx + dy * dy) - prim.r;
      } else {
        dist = segmentDistance(x, y, prim.x1, prim.y1, prim.x2, prim.y2) - prim.r;
      }
      value = value === Infinity ? dist : smoothMin(value, dist, SLIME_BLEND);
    }
    return value;
  }

  function slimeShape(nodes) {
    if (!nodes || !nodes.length) return null;
    var prims = slimePrimitives(nodes);
    var minX = Infinity;
    var maxX = -Infinity;
    var minY = Infinity;
    var maxY = -Infinity;
    nodes.forEach(function (node) {
      if (node.x - SLIME_NODE_R < minX) minX = node.x - SLIME_NODE_R;
      if (node.x + SLIME_NODE_R > maxX) maxX = node.x + SLIME_NODE_R;
      if (node.y - SLIME_NODE_R < minY) minY = node.y - SLIME_NODE_R;
      if (node.y + SLIME_NODE_R > maxY) maxY = node.y + SLIME_NODE_R;
    });
    var pad = 16;
    minX -= pad;
    maxX += pad;
    minY -= pad;
    maxY += pad;

    var step = Math.max(
      SLIME_CELL,
      Math.sqrt(((maxX - minX) * (maxY - minY)) / SLIME_MAX_CELLS)
    );
    var nx = Math.max(2, Math.ceil((maxX - minX) / step));
    var ny = Math.max(2, Math.ceil((maxY - minY) / step));
    var cols = nx + 1;
    var values = new Float64Array(cols * (ny + 1));
    var i;
    var j;
    for (j = 0; j <= ny; j++) {
      var y = minY + j * step;
      for (i = 0; i <= nx; i++) {
        values[j * cols + i] = slimeField(prims, minX + i * step, y);
      }
    }

    var points = {};
    var segments = [];
    function edgePoint(key, va, vb, xa, ya, xb, yb) {
      if (!points[key]) {
        var t = va / (va - vb);
        if (!isFinite(t)) t = 0.5;
        t = clamp(t, 0, 1);
        points[key] = { x: xa + (xb - xa) * t, y: ya + (yb - ya) * t };
      }
      return key;
    }

    for (j = 0; j < ny; j++) {
      var y0 = minY + j * step;
      var y1 = y0 + step;
      for (i = 0; i < nx; i++) {
        var a = values[j * cols + i];
        var b = values[j * cols + i + 1];
        var c = values[(j + 1) * cols + i + 1];
        var d = values[(j + 1) * cols + i];
        var idx = (a < 0 ? 1 : 0) | (b < 0 ? 2 : 0) | (c < 0 ? 4 : 0) | (d < 0 ? 8 : 0);
        var pairs = SLIME_TABLE[idx];
        if (!pairs.length) continue;
        var x0 = minX + i * step;
        var x1 = x0 + step;
        var keys = [null, null, null, null];
        if ((a < 0) !== (b < 0)) {
          keys[0] = edgePoint('h' + i + ',' + j, a, b, x0, y0, x1, y0);
        }
        if ((b < 0) !== (c < 0)) {
          keys[1] = edgePoint('v' + (i + 1) + ',' + j, b, c, x1, y0, x1, y1);
        }
        if ((d < 0) !== (c < 0)) {
          keys[2] = edgePoint('h' + i + ',' + (j + 1), d, c, x0, y1, x1, y1);
        }
        if ((a < 0) !== (d < 0)) {
          keys[3] = edgePoint('v' + i + ',' + j, a, d, x0, y0, x0, y1);
        }
        for (var p = 0; p < pairs.length; p++) {
          var k0 = keys[pairs[p][0]];
          var k1 = keys[pairs[p][1]];
          if (k0 && k1) segments.push([k0, k1]);
        }
      }
    }

    var adjacency = {};
    segments.forEach(function (segment, index) {
      [segment[0], segment[1]].forEach(function (key) {
        if (!adjacency[key]) adjacency[key] = [];
        adjacency[key].push(index);
      });
    });
    var visited = {};
    var loops = [];
    segments.forEach(function (segment, index) {
      if (visited[index]) return;
      var startKey = segment[0];
      var currentKey = segment[1];
      visited[index] = true;
      var loop = [points[startKey], points[currentKey]];
      var guard = 0;
      while (currentKey !== startKey && guard++ < segments.length + 4) {
        var around = adjacency[currentKey] || [];
        var nextIndex = -1;
        for (var n = 0; n < around.length; n++) {
          if (!visited[around[n]]) {
            nextIndex = around[n];
            break;
          }
        }
        if (nextIndex === -1) break;
        visited[nextIndex] = true;
        var nextSegment = segments[nextIndex];
        currentKey = nextSegment[0] === currentKey ? nextSegment[1] : nextSegment[0];
        loop.push(points[currentKey]);
      }
      if (loop.length > 1) {
        var first = loop[0];
        var last = loop[loop.length - 1];
        if (Math.abs(first.x - last.x) < 0.01 && Math.abs(first.y - last.y) < 0.01) loop.pop();
      }
      if (loop.length >= 3) loops.push(loop);
    });
    if (!loops.length) return null;

    var mid = function (a, b) {
      return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
    };
    var path = '';
    loops.forEach(function (loop) {
      var count = loop.length;
      var start = mid(loop[count - 1], loop[0]);
      path += 'M ' + f(start.x) + ' ' + f(start.y);
      for (var k = 0; k < count; k++) {
        var point = loop[k];
        var next = mid(point, loop[(k + 1) % count]);
        path += ' Q ' + f(point.x) + ' ' + f(point.y) + ' ' + f(next.x) + ' ' + f(next.y);
      }
      path += ' Z';
    });
    return { d: path };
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

  /* ---------- image export ---------- */

  var EXPORT_FONT = 'Georgia, "Times New Roman", serif';
  var portraitCache = {};

  function escXml(value) {
    return String(value == null ? '' : value)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function measureText(text, weight, size) {
    try {
      var canvas = document.createElement('canvas');
      var ctx = canvas.getContext('2d');
      ctx.font = weight + ' ' + size + 'px ' + EXPORT_FONT;
      var width = ctx.measureText(String(text)).width;
      if (width > 0) return width;
    } catch (error) {
      /* use the estimate below */
    }
    return String(text).length * size * 0.58;
  }

  function exportPill(cx, cy, text, opts) {
    var fontSize = opts.fontSize || 13;
    var weight = opts.weight || 600;
    var padX = opts.padX != null ? opts.padX : 13;
    var width = measureText(text, weight, fontSize) + padX * 2;
    var height = opts.height || 26;
    var out = '<g>';
    out += '<rect x="' + f(cx - width / 2) + '" y="' + f(cy - height / 2) + '" width="' + f(width) + '" height="' + height + '" rx="' + f(height / 2) + '" fill="' + opts.bg + '"';
    if (opts.bgOpacity != null) out += ' fill-opacity="' + opts.bgOpacity + '"';
    if (opts.stroke) out += ' stroke="' + opts.stroke + '" stroke-width="' + (opts.strokeWidth || 1.4) + '"';
    out += '/>';
    out += '<text x="' + f(cx) + '" y="' + f(cy) + '" text-anchor="middle" dominant-baseline="central" font-family="' + escXml(EXPORT_FONT) + '" font-size="' + fontSize + '" font-weight="' + weight + '" fill="' + opts.fg + '">' + escXml(text) + '</text>';
    out += '</g>';
    return out;
  }

  function exportArrow(tip, dir, color) {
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
    return '<polygon points="' + points + '" fill="' + color + '"/>';
  }

  function buildExportSvg(chart, placed, portraits) {
    var width = chart.width;
    var height = chart.height;
    var out = [];
    out.push('<svg xmlns="http://www.w3.org/2000/svg" width="' + width * 2 + '" height="' + height * 2 + '" viewBox="0 0 ' + width + ' ' + height + '">');
    out.push('<defs>');
    out.push('<pattern id="chart-dots" width="16" height="16" patternUnits="userSpaceOnUse"><circle cx="8" cy="8" r="1.15" fill="#e7d6c3"/></pattern>');
    placed.forEach(function (entry, index) {
      out.push('<clipPath id="chart-clip-' + index + '"><circle cx="' + f(entry.node.x) + '" cy="' + f(entry.node.y) + '" r="41"/></clipPath>');
    });
    out.push('</defs>');
    out.push('<rect width="' + width + '" height="' + height + '" fill="#fdf7ee"/>');
    out.push('<rect width="' + width + '" height="' + height + '" fill="url(#chart-dots)"/>');

    (chart.groups || []).forEach(function (group) {
      var members = placed.filter(function (entry) {
        return (group.members || []).indexOf(entry.node.slug) !== -1;
      });
      if (!members.length) return;
      var shape = slimeShape(
        members.map(function (entry) {
          return entry.node;
        })
      );
      if (!shape) return;
      var color = isHex(group.color) ? group.color : GROUP_PALETTE[0];
      out.push('<path d="' + shape.d + '" fill="' + color + '" fill-opacity="0.42"/>');
    });

    var placedBySlug = {};
    placed.forEach(function (entry) {
      placedBySlug[entry.node.slug] = entry;
    });
    var pairMap = {};
    var pairOrder = [];
    (chart.links || []).forEach(function (link) {
      if (!placedBySlug[link.from] || !placedBySlug[link.to] || link.from === link.to) return;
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
        var a = placedBySlug[link.from].node;
        var b = placedBySlug[link.to].node;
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
        out.push('<path d="M ' + f(s.x) + ' ' + f(s.y) + ' Q ' + f(ctrl.x) + ' ' + f(ctrl.y) + ' ' + f(e.x) + ' ' + f(e.y) + '" fill="none" stroke="' + color + '" stroke-width="3.2" stroke-linecap="round"/>');
        if (link.arrows !== 'none') {
          out.push(exportArrow(e, normalize(e.x - ctrl.x, e.y - ctrl.y), color));
        }
        if (link.arrows === 'both') {
          out.push(exportArrow(s, normalize(s.x - ctrl.x, s.y - ctrl.y), color));
        }
        var label = String(link.label || '').trim();
        if (label) {
          var mx = 0.25 * s.x + 0.5 * ctrl.x + 0.25 * e.x;
          var my = 0.25 * s.y + 0.5 * ctrl.y + 0.25 * e.y;
          out.push(
            exportPill(mx, my, label, {
              fontSize: 13,
              weight: 600,
              height: 26,
              padX: 13,
              bg: '#fffdf9',
              fg: type.ink,
              stroke: color,
              strokeWidth: 1.5,
            })
          );
        }
      });
    });

    placed.forEach(function (entry, index) {
      var node = entry.node;
      var char = entry.char;
      var ring = isHex(char.color) ? char.color : NODE_PALETTE[index % NODE_PALETTE.length];
      out.push('<g>');
      out.push('<circle cx="' + f(node.x) + '" cy="' + f(node.y) + '" r="47" fill="' + ring + '"/>');
      out.push('<circle cx="' + f(node.x) + '" cy="' + f(node.y) + '" r="44" fill="#fffdf9"/>');
      out.push('<circle cx="' + f(node.x) + '" cy="' + f(node.y) + '" r="41" fill="' + tintOf(ring) + '"/>');
      var dataUrl = char.portrait ? portraits[char.portrait] : '';
      if (dataUrl) {
        out.push('<image href="' + dataUrl + '" x="' + f(node.x - 41) + '" y="' + f(node.y - 41) + '" width="82" height="82" preserveAspectRatio="xMidYMid slice" clip-path="url(#chart-clip-' + index + ')"/>');
      } else {
        var initial = String(char.name || '?').trim().slice(0, 1).toUpperCase();
        out.push('<text x="' + f(node.x) + '" y="' + f(node.y) + '" text-anchor="middle" dominant-baseline="central" font-family="' + escXml(EXPORT_FONT) + '" font-size="34" font-weight="700" fill="#5b4a63">' + escXml(initial) + '</text>');
      }
      var name = char.name || node.slug;
      var nameW = measureText(name, 600, 15) + 28;
      out.push('<rect x="' + f(node.x - nameW / 2) + '" y="' + f(node.y + 30) + '" width="' + f(nameW) + '" height="28" rx="14" fill="#fffdf9" stroke="' + ring + '" stroke-width="1.5"/>');
      out.push('<text x="' + f(node.x) + '" y="' + f(node.y + 44) + '" text-anchor="middle" dominant-baseline="central" font-family="' + escXml(EXPORT_FONT) + '" font-size="15" font-weight="600" fill="#2c2638">' + escXml(name) + '</text>');
      var sub = nodeSubtitle(node, char);
      if (sub) {
        var subW = measureText(sub, 500, 12.5) + 18;
        out.push('<rect x="' + f(node.x - subW / 2) + '" y="' + f(node.y + 59) + '" width="' + f(subW) + '" height="19" rx="6" fill="#fffdf9" fill-opacity="0.82"/>');
        out.push('<text x="' + f(node.x) + '" y="' + f(node.y + 68.5) + '" text-anchor="middle" dominant-baseline="central" font-family="' + escXml(EXPORT_FONT) + '" font-size="12.5" font-weight="500" fill="#75677f">' + escXml(sub) + '</text>');
      }
      out.push('</g>');
    });

    // Group name pills sit on top of every node and arrow.
    (chart.groups || []).forEach(function (group) {
      if (group.showName === false) return;
      var label = String(group.label || '').trim();
      if (!label) return;
      var members = placed.filter(function (entry) {
        return (group.members || []).indexOf(entry.node.slug) !== -1;
      });
      if (!members.length) return;
      var color = isHex(group.color) ? group.color : GROUP_PALETTE[0];
      var base = groupLabelBase(
        members.map(function (entry) {
          return entry.node;
        })
      );
      var offset = group.labelOffset || { dx: 0, dy: 0 };
      out.push(
        exportPill(base.x + (offset.dx || 0), base.y + (offset.dy || 0), label, {
          fontSize: 13,
          weight: 700,
          height: 26,
          padX: 14,
          bg: color,
          fg: textColorFor(color),
          stroke: '#fffdf9',
          strokeWidth: 3,
        })
      );
    });
    out.push('</svg>');
    return out.join('');
  }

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

  function svgToPngBlob(svg, width, height, scale) {
    return new Promise(function (resolve, reject) {
      var img = new Image();
      img.onload = function () {
        try {
          var canvas = document.createElement('canvas');
          canvas.width = Math.round(width * scale);
          canvas.height = Math.round(height * scale);
          var ctx = canvas.getContext('2d');
          ctx.fillStyle = '#fdf7ee';
          ctx.fillRect(0, 0, canvas.width, canvas.height);
          ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
          if (!canvas.toBlob) {
            reject(new Error('Could not make the image.'));
            return;
          }
          canvas.toBlob(function (blob) {
            if (blob) resolve(blob);
            else reject(new Error('Could not make the image.'));
          }, 'image/png');
        } catch (error) {
          reject(new Error('Could not make the image.'));
        }
      };
      img.onerror = function () {
        reject(new Error('Could not make the image.'));
      };
      img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
    });
  }

  function imageBlob(chartData, charsData) {
    var chart = normalizeChart(chartData || {});
    var chars = charsData || {};
    var placed = [];
    var seen = {};
    chart.nodes.forEach(function (node) {
      if (!node.slug || seen[node.slug]) return;
      var char = chars[node.slug];
      if (!char) return;
      seen[node.slug] = true;
      placed.push({ node: node, char: char, index: placed.length });
    });
    if (!placed.length) {
      return Promise.reject(new Error('Add at least one character first.'));
    }
    var portraitUrls = [];
    placed.forEach(function (entry) {
      if (entry.char.portrait && portraitUrls.indexOf(entry.char.portrait) === -1) {
        portraitUrls.push(entry.char.portrait);
      }
    });
    return Promise.all(portraitUrls.map(loadPortraitData)).then(function (dataUrls) {
      var portraits = {};
      portraitUrls.forEach(function (url, index) {
        portraits[url] = dataUrls[index] || '';
      });
      var svg = buildExportSvg(chart, placed, portraits);
      return svgToPngBlob(svg, chart.width, chart.height, 2);
    });
  }

  function downloadImage(chartData, charsData, opts) {
    opts = opts || {};
    return imageBlob(chartData, charsData).then(function (blob) {
      var url = URL.createObjectURL(blob);
      var a = document.createElement('a');
      a.href = url;
      a.download = opts.filename || 'relationship-chart.png';
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(function () {
        URL.revokeObjectURL(url);
      }, 5000);
      return blob;
    });
  }

  function mount(stage, opts) {
    opts = opts || {};
    var editor = !!opts.editor;
    var chart = normalizeChart({});
    var chars = {};
    var svg = null;
    var gGroups = null;
    var gLinks = null;
    var labelsSvg = null;
    var gGroupLabels = null;
    var nodesLayer = null;
    var placed = {};
    var nodeEls = {};
    var groupLabelBases = {};
    var labelDrag = null;
    var selectedSlug = '';

    function findGroup(id) {
      var groups = chart.groups || [];
      for (var i = 0; i < groups.length; i++) {
        if (groups[i].id === id) return groups[i];
      }
      return null;
    }

    function placeGroupLabel(id, offset) {
      var el = gGroupLabels.querySelector('[data-chart-group-label="' + id + '"]');
      var base = groupLabelBases[id];
      if (!el || !base) return;
      var dx = offset && Number.isFinite(Number(offset.dx)) ? Number(offset.dx) : 0;
      var dy = offset && Number.isFinite(Number(offset.dy)) ? Number(offset.dy) : 0;
      el.setAttribute('transform', 'translate(' + f(base.x + dx) + ',' + f(base.y + dy) + ')');
    }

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
      labelsSvg = svgEl('svg', { class: 'chart-svg chart-labels-svg', 'aria-hidden': 'true' });
      gGroupLabels = svgEl('g', { class: 'chart-group-labels' });
      labelsSvg.appendChild(gGroupLabels);
      stage.appendChild(labelsSvg);

      if (editor) {
        labelsSvg.addEventListener('pointerdown', function (event) {
          var el =
            event.target && event.target.closest
              ? event.target.closest('[data-chart-group-label]')
              : null;
          if (!el || (event.button != null && event.button !== 0)) return;
          var id = el.getAttribute('data-chart-group-label');
          var group = findGroup(id);
          if (!group) return;
          event.preventDefault();
          event.stopPropagation();
          var offset = group.labelOffset || { dx: 0, dy: 0 };
          labelDrag = {
            id: id,
            pointerId: event.pointerId,
            startX: event.clientX,
            startY: event.clientY,
            offsetX: offset.dx || 0,
            offsetY: offset.dy || 0,
          };
          try {
            labelsSvg.setPointerCapture(event.pointerId);
          } catch (error) {
            /* pointer capture is optional */
          }
        });

        labelsSvg.addEventListener('pointermove', function (event) {
          if (!labelDrag || event.pointerId !== labelDrag.pointerId) return;
          var group = findGroup(labelDrag.id);
          if (!group) return;
          var rect = stage.getBoundingClientRect();
          var scale = rect.width / chart.width || 1;
          var dx = Math.round(labelDrag.offsetX + (event.clientX - labelDrag.startX) / scale);
          var dy = Math.round(labelDrag.offsetY + (event.clientY - labelDrag.startY) / scale);
          if (group.labelOffset && group.labelOffset.dx === dx && group.labelOffset.dy === dy) return;
          group.labelOffset = { dx: dx, dy: dy };
          placeGroupLabel(group.id, group.labelOffset);
          if (opts.onGroupLabelMove) opts.onGroupLabelMove(group);
        });

        function endLabelDrag(event) {
          if (!labelDrag) return;
          if (event && event.pointerId != null && event.pointerId !== labelDrag.pointerId) return;
          try {
            labelsSvg.releasePointerCapture(labelDrag.pointerId);
          } catch (error) {
            /* pointer capture is optional */
          }
          labelDrag = null;
        }
        labelsSvg.addEventListener('pointerup', endLabelDrag);
        labelsSvg.addEventListener('pointercancel', endLabelDrag);
      }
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
        var shape = slimeShape(
          members.map(function (slug) {
            return placed[slug].node;
          })
        );
        if (!shape) return;
        var color = isHex(group.color) ? group.color : GROUP_PALETTE[0];
        gGroups.appendChild(
          svgEl('path', {
            d: shape.d,
            fill: color,
            'fill-opacity': '0.42',
          })
        );
      });
    }

    function drawGroupLabels() {
      gGroupLabels.innerHTML = '';
      groupLabelBases = {};
      (chart.groups || []).forEach(function (group) {
        if (group.showName === false) return;
        var label = String(group.label || '').trim();
        if (!label) return;
        var members = (group.members || []).filter(function (slug) {
          return !!placed[slug];
        });
        if (!members.length) return;
        var base = groupLabelBase(
          members.map(function (slug) {
            return placed[slug].node;
          })
        );
        groupLabelBases[group.id] = base;
        var offset = group.labelOffset || { dx: 0, dy: 0 };
        var wrap = svgEl('g', {
          class: 'chart-group-label' + (editor ? ' is-editable' : ''),
          transform: 'translate(' + f(base.x + (offset.dx || 0)) + ',' + f(base.y + (offset.dy || 0)) + ')',
        });
        if (editor) wrap.setAttribute('data-chart-group-label', group.id);
        var color = isHex(group.color) ? group.color : GROUP_PALETTE[0];
        addPill(wrap, 0, 0, label, color, textColorFor(color), {
          className: 'chart-group-pill',
          stroke: '#fffdf9',
          strokeWidth: 3,
          fontSize: 13,
          weight: 700,
          height: 26,
          padX: 14,
        });
        gGroupLabels.appendChild(wrap);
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
              label,
              '#fffdf9',
              type.ink,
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
      gGroupLabels.innerHTML = '';
      groupLabelBases = {};
      drawGroups();
      drawLinks();
      drawGroupLabels();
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
      labelsSvg.setAttribute('viewBox', '0 0 ' + chart.width + ' ' + chart.height);
      labelsSvg.setAttribute('width', chart.width);
      labelsSvg.setAttribute('height', chart.height);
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
      item.appendChild(dot);
      var text = document.createElement('span');
      text.textContent = type.label;
      text.style.color = type.ink;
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

    var downloadBtn = page.querySelector('[data-chart-download]');
    if (downloadBtn) {
      downloadBtn.addEventListener('click', function () {
        if (downloadBtn.disabled) return;
        var oldLabel = downloadBtn.textContent;
        downloadBtn.disabled = true;
        downloadBtn.textContent = 'making image…';
        downloadImage(payload.chart || {}, payload.chars || {}, { filename: 'relationship-chart.png' })
          .then(function () {
            downloadBtn.disabled = false;
            downloadBtn.textContent = oldLabel;
          })
          .catch(function (error) {
            downloadBtn.disabled = false;
            downloadBtn.textContent = oldLabel;
            if (window.alert) window.alert((error && error.message) || 'Could not make the image.');
          });
      });
    }
  }

  window.ZayChart = {
    TYPES: TYPES,
    GROUP_PALETTE: GROUP_PALETTE,
    typeOf: typeOf,
    mount: mount,
    panZoom: panZoom,
    imageBlob: imageBlob,
    downloadImage: downloadImage,
  };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initChartPage);
  } else {
    initChartPage();
  }
})();
