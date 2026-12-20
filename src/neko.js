// Neko: a small pixel cat that chases the mouse cursor.
// Uses a Bengal-pattern recolor of the oneko-layout sprite sheet (8x4 grid
// of 32px cells) from crgimenes/neko (BSD-2-Clause, see
// assets/images/neko-bengal.LICENSE.txt).
// Touch-only devices and reduced-motion users get no cat.

(function () {
  'use strict';

  if (!window.matchMedia) return;

  var finePointer = window.matchMedia('(hover: hover) and (pointer: fine)');
  var reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  if (!finePointer.matches || reducedMotion.matches) return;

  var SHEET_URL = '/assets/images/neko-bengal.png';
  var SIZE = 48;
  var SPEED = 190;
  var STOP_DISTANCE = 46;
  var HALF_SECTOR = 22.5;
  var TURN_HYSTERESIS = 3;
  var DIRECTIONS = ['right', 'downright', 'down', 'downleft', 'left', 'upleft', 'up', 'upright'];

  // Column and row of each frame in the 8x4 sheet (32px cells).
  var CELLS = {
    up1: [1, 2], up2: [1, 3],
    upright1: [0, 2], upright2: [0, 3],
    right1: [3, 0], right2: [3, 1],
    downright1: [5, 1], downright2: [5, 2],
    down1: [6, 3], down2: [7, 2],
    downleft1: [5, 3], downleft2: [6, 1],
    left1: [4, 2], left2: [4, 3],
    upleft1: [1, 0], upleft2: [1, 1],
    awake: [7, 3],
    sleep1: [2, 0], sleep2: [2, 1],
    yawn1: [3, 2], yawn2: [3, 3],
    scratch1: [5, 0], scratch2: [6, 0],
    wash: [7, 0]
  };

  var cat = document.createElement('div');
  cat.className = 'neko-cat';
  cat.setAttribute('aria-hidden', 'true');
  document.body.appendChild(cat);

  var viewW = window.innerWidth || document.documentElement.clientWidth || 1;
  var viewH = window.innerHeight || document.documentElement.clientHeight || 1;
  var posX = 24;
  var posY = Math.max(0, viewH - SIZE - 48);
  var mouseX = 0;
  var mouseY = 0;
  var hasMouse = false;
  var direction = '';
  var spriteName = '';
  var idleStart = 0;
  var lastT = 0;
  var rafId = 0;
  var active = true;

  function nowMs() {
    return window.performance && performance.now ? performance.now() : Date.now();
  }

  function clamp(value, low, high) {
    return Math.min(Math.max(value, low), high);
  }

  function angularDistance(a, b) {
    var diff = Math.abs(a - b);
    return Math.min(diff, 360 - diff);
  }

  function pickDirection(angle, previous) {
    var previousIndex = DIRECTIONS.indexOf(previous);
    if (previousIndex >= 0) {
      var center = previousIndex * 45;
      if (angularDistance(angle, center) <= HALF_SECTOR + TURN_HYSTERESIS) return previous;
    }
    var index = Math.ceil((angle - HALF_SECTOR) / 45);
    index = ((index % DIRECTIONS.length) + DIRECTIONS.length) % DIRECTIONS.length;
    return DIRECTIONS[index];
  }

  function setSprite(name) {
    if (name === spriteName) return;
    var cell = CELLS[name];
    if (!cell) return;
    spriteName = name;
    cat.style.backgroundPosition = (-cell[0] * SIZE) + 'px ' + (-cell[1] * SIZE) + 'px';
  }

  function renderPosition() {
    cat.style.transform = 'translate3d(' + Math.round(posX) + 'px, ' + Math.round(posY) + 'px, 0)';
  }

  function idleSprite(elapsed) {
    if (elapsed < 1500) return 'awake';
    if (elapsed < 3200) return Math.floor(elapsed / 240) % 2 ? 'scratch2' : 'scratch1';
    if (elapsed < 4400) return 'wash';
    if (elapsed < 6400) return Math.floor(elapsed / 520) % 2 ? 'yawn2' : 'yawn1';
    return Math.floor(elapsed / 800) % 2 ? 'sleep2' : 'sleep1';
  }

  function update(now, dt) {
    var centerX = posX + SIZE / 2;
    var centerY = posY + SIZE / 2;
    var dx = mouseX - centerX;
    var dy = mouseY - centerY;
    var distance = Math.sqrt(dx * dx + dy * dy);

    if (hasMouse && distance > STOP_DISTANCE) {
      idleStart = 0;
      var angle = ((Math.atan2(dy, dx) * 180 / Math.PI) + 360) % 360;
      direction = pickDirection(angle, direction);
      var step = Math.min(SPEED * dt, distance);
      posX = clamp(posX + (dx / distance) * step, 0, Math.max(0, viewW - SIZE));
      posY = clamp(posY + (dy / distance) * step, 0, Math.max(0, viewH - SIZE));
      setSprite(direction + (Math.floor(now / 140) % 2 ? '1' : '2'));
    } else {
      if (!idleStart) idleStart = now;
      setSprite(idleSprite(now - idleStart));
    }

    renderPosition();
  }

  function frame(now) {
    if (!active) return;
    var dt = lastT ? Math.min(50, Math.max(0, now - lastT)) / 1000 : 0;
    lastT = now;
    update(now, dt);
    rafId = requestAnimationFrame(frame);
  }

  function onMove(event) {
    if (!active) return;
    if (event.pointerType && event.pointerType !== 'mouse') return;
    var x = event.clientX;
    var y = event.clientY;
    if (typeof x !== 'number' || typeof y !== 'number') return;
    mouseX = x;
    mouseY = y;
    hasMouse = true;
  }

  function onResize() {
    viewW = window.innerWidth || document.documentElement.clientWidth || 1;
    viewH = window.innerHeight || document.documentElement.clientHeight || 1;
    posX = clamp(posX, 0, Math.max(0, viewW - SIZE));
    posY = clamp(posY, 0, Math.max(0, viewH - SIZE));
    renderPosition();
  }

  function stop() {
    if (!active) return;
    active = false;
    if (rafId) {
      cancelAnimationFrame(rafId);
      rafId = 0;
    }
    window.removeEventListener('pointermove', onMove);
    window.removeEventListener('resize', onResize);
    if (cat.parentNode) cat.parentNode.removeChild(cat);
  }

  cat.style.backgroundImage = 'url("' + SHEET_URL + '")';
  renderPosition();
  setSprite('awake');
  idleStart = nowMs();

  window.addEventListener('pointermove', onMove, { passive: true });
  window.addEventListener('resize', onResize);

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

  rafId = requestAnimationFrame(frame);
})();
