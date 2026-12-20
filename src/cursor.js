// Luna Snow-inspired ice-skating cursor wake.
// One canvas overlay draws a smooth tapered ribbon (Chaikin corner cutting)
// and small frost sparkles. Colors come from the active theme CSS variables.
// Touch-only devices and reduced-motion users get no trail.

(function () {
  'use strict';

  if (!window.matchMedia || !document.createElement('canvas').getContext) return;

  var finePointer = window.matchMedia('(hover: hover) and (pointer: fine)');
  var reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  if (!finePointer.matches || reducedMotion.matches) return;

  var TRAIL_KEY = 'zay-cursor-trail';
  var enabled = true;
  try {
    enabled = localStorage.getItem(TRAIL_KEY) !== 'off';
  } catch (error) {}
  var destroyed = false;

  var MAX_AGE = 290;
  var MAX_POINTS = 48;
  var MAX_PARTICLES = 150;
  var MAX_WIDTH = 11;
  var CORE_RATIO = 0.4;
  var CHAIKIN_PASSES = 2;

  var canvas = document.createElement('canvas');
  canvas.className = 'cursor-trail';
  canvas.setAttribute('aria-hidden', 'true');
  document.body.appendChild(canvas);
  var ctx = canvas.getContext('2d');

  var points = [];
  var particles = [];
  var lastX = null;
  var lastY = null;
  var lastT = 0;
  var rafId = 0;
  var viewW = 0;
  var viewH = 0;
  var dpr = 1;

  var palette = {
    outer: 'rgba(56, 224, 255, 0.78)',
    glow: '#38e0ff',
    glowRgb: [56, 224, 255],
    core: 'rgba(235, 252, 255, 0.95)',
    sparkles: ['rgba(160, 240, 255, 1)', 'rgba(235, 252, 255, 1)', 'rgba(190, 220, 255, 1)'],
  };

  /* ---------- color helpers ---------- */

  function parseColor(value) {
    var text = String(value || '').trim();
    if (!text) return null;
    var hex = text.match(/^#([0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/);
    if (hex) {
      var h = hex[1];
      if (h.length === 3) h = h[0] + h[0] + h[1] + h[1] + h[2] + h[2];
      return [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16)];
    }
    var rgb = text.match(/^rgba?\(\s*([0-9.]+)[,\s]+([0-9.]+)[,\s]+([0-9.]+)/i);
    if (rgb) {
      return [Math.round(Number(rgb[1])), Math.round(Number(rgb[2])), Math.round(Number(rgb[3]))];
    }
    return null;
  }

  function mix(a, b, amount) {
    return [
      Math.round(a[0] + (b[0] - a[0]) * amount),
      Math.round(a[1] + (b[1] - a[1]) * amount),
      Math.round(a[2] + (b[2] - a[2]) * amount),
    ];
  }

  function rgba(rgb, alpha) {
    return 'rgba(' + rgb[0] + ', ' + rgb[1] + ', ' + rgb[2] + ', ' + alpha + ')';
  }

  function readVar(name) {
    try {
      return getComputedStyle(document.documentElement).getPropertyValue(name).trim();
    } catch (error) {
      return '';
    }
  }

  function refreshPalette() {
    var accent = parseColor(readVar('--accent')) || [56, 224, 255];
    var secondary = parseColor(readVar('--secondary')) || accent;
    var primary = parseColor(readVar('--primary')) || accent;
    var white = [255, 255, 255];

    palette = {
      outer: rgba(mix(secondary, white, 0.22), 0.78),
      glow: rgba(secondary, 0.92),
      glowRgb: secondary,
      core: rgba(mix(secondary, white, 0.84), 0.95),
      sparkles: [
        rgba(mix(secondary, white, 0.35), 1),
        rgba(mix(white, secondary, 0.12), 1),
        rgba(mix(accent, white, 0.35), 1),
        rgba(mix(primary, white, 0.45), 1),
      ],
    };
  }

  /* ---------- canvas size ---------- */

  function resize() {
    var w = window.innerWidth || document.documentElement.clientWidth || 1;
    var h = window.innerHeight || document.documentElement.clientHeight || 1;
    var ratio = window.devicePixelRatio || 1;
    var pw = Math.max(1, Math.round(w * ratio));
    var ph = Math.max(1, Math.round(h * ratio));
    if (canvas.width !== pw || canvas.height !== ph) {
      canvas.width = pw;
      canvas.height = ph;
    }
    if (viewW !== w || viewH !== h || dpr !== ratio) {
      viewW = w;
      viewH = h;
      dpr = ratio;
    }
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
  }

  /* ---------- Chaikin smoothing and ribbon geometry ---------- */

  function chaikin(input) {
    if (input.length < 2) return input.slice();
    var current = input;
    for (var pass = 0; pass < CHAIKIN_PASSES; pass++) {
      var next = [current[0]];
      for (var i = 0; i < current.length - 1; i++) {
        var a = current[i];
        var b = current[i + 1];
        next.push({
          x: a.x * 0.75 + b.x * 0.25,
          y: a.y * 0.75 + b.y * 0.25,
        });
        next.push({
          x: a.x * 0.25 + b.x * 0.75,
          y: a.y * 0.25 + b.y * 0.75,
        });
      }
      next.push(current[current.length - 1]);
      current = next;
    }
    return current;
  }

  function buildOffsets(pts, maxWidth) {
    var n = pts.length;
    var left = new Array(n);
    var right = new Array(n);
    for (var i = 0; i < n; i++) {
      var prev = pts[i > 0 ? i - 1 : i];
      var next = pts[i < n - 1 ? i + 1 : i];
      var tx = next.x - prev.x;
      var ty = next.y - prev.y;
      var len = Math.sqrt(tx * tx + ty * ty) || 1;
      var nx = -ty / len;
      var ny = tx / len;
      var u = n > 1 ? i / (n - 1) : 1;
      var half = (maxWidth * Math.pow(u, 0.9)) / 2;
      left[i] = { x: pts[i].x + nx * half, y: pts[i].y + ny * half };
      right[i] = { x: pts[i].x - nx * half, y: pts[i].y - ny * half };
    }
    return { left: left, right: right };
  }

  function fillRibbon(offsets) {
    var left = offsets.left;
    var right = offsets.right;
    if (left.length < 2) return;
    ctx.beginPath();
    ctx.moveTo(left[0].x, left[0].y);
    for (var i = 1; i < left.length; i++) ctx.lineTo(left[i].x, left[i].y);
    for (var j = right.length - 1; j >= 0; j--) ctx.lineTo(right[j].x, right[j].y);
    ctx.closePath();
    ctx.fill();
  }

  function drawRibbon() {
    if (points.length < 2) return;
    var raw = [];
    for (var i = 0; i < points.length; i++) raw.push({ x: points[i].x, y: points[i].y });
    var smooth = chaikin(raw);
    if (smooth.length < 2) return;

    var outer = buildOffsets(smooth, MAX_WIDTH);
    var core = buildOffsets(smooth, MAX_WIDTH * CORE_RATIO);

    ctx.save();
    ctx.fillStyle = palette.outer;
    ctx.shadowColor = palette.glow;
    ctx.shadowBlur = 16 * dpr;
    fillRibbon(outer);
    ctx.restore();

    ctx.save();
    ctx.fillStyle = palette.core;
    fillRibbon(core);
    ctx.restore();
  }

  /* ---------- ice sparkles ---------- */

  function spawnParticles(x0, y0, x1, y1, now, speed) {
    var dx = x1 - x0;
    var dy = y1 - y0;
    var dist = Math.sqrt(dx * dx + dy * dy);
    if (dist < 1) return;
    var room = MAX_PARTICLES - particles.length;
    if (room <= 0) return;

    var spacing = speed > 1 ? 13 : speed > 0.45 ? 18 : 26;
    var base = Math.floor(dist / spacing);
    var extra = Math.random() < (speed > 0.8 ? 0.7 : 0.35) ? 1 : 0;
    var count = Math.min(7, base + extra, room);
    if (count <= 0) return;

    var nx = -dy / dist;
    var ny = dx / dist;

    for (var i = 0; i < count; i++) {
      var t = (i + Math.random()) / count;
      var spread = (Math.random() - 0.5) * 8;
      var side = Math.random() < 0.5 ? -1 : 1;
      var outward = 0.012 + Math.random() * 0.05;
      var diamond = Math.random() < 0.42;
      particles.push({
        x: x0 + dx * t + nx * spread,
        y: y0 + dy * t + ny * spread,
        vx: nx * side * outward + (Math.random() - 0.5) * 0.02,
        vy: ny * side * outward - (0.018 + Math.random() * 0.045),
        size: diamond ? 2.6 + Math.random() * 2.6 : 0.9 + Math.random() * 1.3,
        angle: Math.random() * Math.PI,
        spin: (Math.random() - 0.5) * 0.003,
        born: now,
        life: 350 + Math.random() * 150,
        kind: diamond ? 'diamond' : 'speck',
        color: Math.floor(Math.random() * 4),
        alpha: 0.6 + Math.random() * 0.35,
      });
    }
  }

  function drawParticles(now) {
    if (!particles.length) return;
    var kept = [];
    for (var i = 0; i < particles.length; i++) {
      var p = particles[i];
      var age = now - p.born;
      if (age < 0 || age >= p.life) continue;
      kept.push(p);
      var u = age / p.life;
      var fade = 1 - u;
      var scale = fade;
      var x = p.x + p.vx * age;
      var y = p.y + p.vy * age;
      var color = palette.sparkles[p.color % palette.sparkles.length];

      ctx.save();
      ctx.globalAlpha = fade * p.alpha;
      ctx.fillStyle = color;
      ctx.shadowColor = color;
      ctx.shadowBlur = 6 * dpr;

      if (p.kind === 'diamond') {
        var s = p.size * scale;
        if (s < 0.2) {
          ctx.restore();
          continue;
        }
        ctx.translate(x, y);
        ctx.rotate(p.angle + p.spin * age);
        ctx.beginPath();
        ctx.moveTo(0, -s);
        ctx.lineTo(s * 0.48, 0);
        ctx.lineTo(0, s);
        ctx.lineTo(-s * 0.48, 0);
        ctx.closePath();
        ctx.fill();
      } else {
        var radius = Math.max(0.15, p.size * scale);
        ctx.beginPath();
        ctx.arc(x, y, radius, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }
    particles = kept;
  }

  /* ---------- animation loop ---------- */

  function frame(now) {
    if (!enabled) return;
    rafId = 0;
    resize();
    ctx.clearRect(0, 0, viewW, viewH);

    while (points.length && now - points[0].t > MAX_AGE) points.shift();
    if (points.length > MAX_POINTS) points.splice(0, points.length - MAX_POINTS);

    drawRibbon();
    drawParticles(now);

    if (points.length >= 2 || particles.length) {
      rafId = requestAnimationFrame(frame);
    }
  }

  function ensureLoop() {
    if (enabled && !rafId) rafId = requestAnimationFrame(frame);
  }

  /* ---------- pointer input ---------- */

  function nowMs() {
    return window.performance && performance.now ? performance.now() : Date.now();
  }

  function onMove(event) {
    if (!enabled) return;
    if (event.pointerType && event.pointerType !== 'mouse') return;
    var x = event.clientX;
    var y = event.clientY;
    if (typeof x !== 'number' || typeof y !== 'number') return;
    var now = nowMs();
    var stale =
      !points.length || lastX === null || lastY === null || now - points[points.length - 1].t > MAX_AGE;

    if (stale) {
      points = [{ x: x, y: y, t: now }];
      lastX = x;
      lastY = y;
      lastT = now;
      ensureLoop();
      return;
    }

    var dx = x - lastX;
    var dy = y - lastY;
    var dist = Math.sqrt(dx * dx + dy * dy);
    if (dist < 0.5) return;

    var dt = now - lastT;
    var speed = dt > 0 && dt < 200 ? dist / dt : 0;

    points.push({ x: x, y: y, t: now });
    if (points.length > MAX_POINTS) points.splice(0, points.length - MAX_POINTS);
    spawnParticles(lastX, lastY, x, y, now, speed);

    lastX = x;
    lastY = y;
    lastT = now;
    ensureLoop();
  }

  function reset() {
    points = [];
    lastX = null;
    lastY = null;
    lastT = 0;
  }

  function pause() {
    if (!enabled) return;
    enabled = false;
    if (rafId) {
      cancelAnimationFrame(rafId);
      rafId = 0;
    }
    window.removeEventListener('pointermove', onMove);
    reset();
    particles = [];
    ctx.clearRect(0, 0, viewW, viewH);
  }

  function resume() {
    if (destroyed || enabled) return;
    enabled = true;
    window.addEventListener('pointermove', onMove, { passive: true });
    ensureLoop();
  }

  function stop() {
    if (destroyed) return;
    destroyed = true;
    pause();
    window.removeEventListener('blur', reset);
    document.documentElement.removeEventListener('mouseleave', reset);
    if (canvas.parentNode) canvas.parentNode.removeChild(canvas);
  }

  refreshPalette();
  resize();
  if (enabled) ensureLoop();

  if (window.MutationObserver) {
    var observer = new MutationObserver(refreshPalette);
    observer.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ['data-theme', 'style'],
    });
  }

  if (enabled) window.addEventListener('pointermove', onMove, { passive: true });
  window.addEventListener('blur', reset);
  document.documentElement.addEventListener('mouseleave', reset);
  window.addEventListener('zay-cursor-trail-change', function (event) {
    var on = !!(event.detail && event.detail.on);
    if (on) resume();
    else pause();
  });

  if (reducedMotion.addEventListener) {
    reducedMotion.addEventListener('change', function (event) {
      if (event.matches) stop();
    });
  }
  if (finePointer.addEventListener) {
    finePointer.addEventListener('change', function (event) {
      if (!event.matches) stop();
    });
  }
})();
