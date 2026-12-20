// Boba: the darker Bengal pixel cat that wanders around the page.
// It walks, idles, grooms, sleeps, climbs the side edges, and shows pixel
// hearts when the pointer rubs its head. Same oneko-layout sprite sheet style
// as neko.js (BSD-2-Clause, see assets/images/neko-bengal.LICENSE.txt).
// Touch-only devices and reduced-motion users get no shimeji.

(function () {
  'use strict';

  if (!window.matchMedia) return;

  var finePointer = window.matchMedia('(hover: hover) and (pointer: fine)');
  var reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  if (!finePointer.matches || reducedMotion.matches) return;

  var SHEET_URL = '/assets/images/neko-shimeji.png';
  var SIZE = 48;
  var TICK_MS = 80;
  var WALK_STEP = 5;
  var CLIMB_STEP = 6;
  var FOLLOW_STEP = 9;
  var FOLLOW_STOP = 46;
  var PAD = 14;
  var RUB_TRIGGER = 48;
  var RUB_COOLDOWN = 900;
  var DIR_VECTORS = {
    right: [1, 0],
    left: [-1, 0],
    up: [0, -1],
    down: [0, 1],
    upright: [Math.SQRT1_2, -Math.SQRT1_2],
    upleft: [-Math.SQRT1_2, -Math.SQRT1_2],
    downright: [Math.SQRT1_2, Math.SQRT1_2],
    downleft: [-Math.SQRT1_2, Math.SQRT1_2]
  };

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

  function nowMs() {
    return window.performance && performance.now ? performance.now() : Date.now();
  }

  function clamp(value, low, high) {
    return Math.min(Math.max(value, low), high);
  }

  function rand(min, max) {
    return min + Math.random() * (max - min);
  }

  var cat = document.createElement('div');
  cat.className = 'neko-shimeji';
  cat.setAttribute('aria-hidden', 'true');
  document.body.appendChild(cat);

  var viewW = 1;
  var viewH = 1;
  var maxX = 0;
  var maxY = 0;
  var posX = 0;
  var posY = 0;
  var targetX = 0;
  var targetY = 0;
  var direction = '';
  var spriteName = '';
  var mode = 'idle';
  var idleStart = 0;
  var idleUntil = 0;
  var climbPhase = '';
  var climbEdgeX = 0;
  var climbUntil = 0;
  var followReadyAt = 0;
  var followUntil = 0;
  var pointerX = 0;
  var pointerY = 0;
  var hasPointer = false;
  var lastRubX = null;
  var lastRubT = 0;
  var rubEnergy = 0;
  var rubCooldownUntil = 0;
  var petHoldUntil = 0;
  var lastT = 0;
  var tickAcc = 0;
  var stepFrame = 0;
  var rafId = 0;
  var active = true;

  function updateBounds() {
    viewW = window.innerWidth || document.documentElement.clientWidth || 1;
    viewH = window.innerHeight || document.documentElement.clientHeight || 1;
    maxX = Math.max(0, viewW - SIZE);
    maxY = Math.max(0, viewH - SIZE);
  }

  // Pick a facing like oneko: diagonal only near a true 45 degree angle,
  // otherwise straight up, down, left, or right.
  function faceDirection(dx, dy, distance) {
    var horizontal = dx / distance > 0.5 ? 'right' : dx / distance < -0.5 ? 'left' : '';
    var vertical = dy / distance > 0.5 ? 'down' : dy / distance < -0.5 ? 'up' : '';
    return vertical + horizontal;
  }

  // Move along the facing direction so the sprite never slides sideways.
  function stepMove(dx, dy, maxStep) {
    var distance = Math.sqrt(dx * dx + dy * dy);
    if (!distance) return { x: 0, y: 0, dir: '' };
    var dir = faceDirection(dx, dy, distance);
    var vec = DIR_VECTORS[dir];
    var limit = maxStep;
    if (vec[0]) limit = Math.min(limit, Math.abs(dx) / Math.abs(vec[0]));
    if (vec[1]) limit = Math.min(limit, Math.abs(dy) / Math.abs(vec[1]));
    return { x: vec[0] * limit, y: vec[1] * limit, dir: dir };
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
    if (elapsed < 1100) return 'awake';
    if (elapsed < 2500) return Math.floor(elapsed / 240) % 2 ? 'scratch2' : 'scratch1';
    if (elapsed < 3600) return 'wash';
    if (elapsed < 5200) return Math.floor(elapsed / 520) % 2 ? 'yawn2' : 'yawn1';
    return Math.floor(elapsed / 800) % 2 ? 'sleep2' : 'sleep1';
  }

  function beginIdle(now) {
    mode = 'idle';
    idleStart = now;
    idleUntil = now + rand(4200, 8600);
  }

  function startWander() {
    mode = 'walk';
    var minX = Math.min(PAD, maxX);
    var minY = Math.min(PAD, maxY);
    var spanX = Math.max(0, maxX - minX * 2);
    var spanY = Math.max(0, maxY - minY * 2);
    for (var i = 0; i < 6; i++) {
      targetX = minX + Math.random() * spanX;
      targetY = minY + Math.random() * spanY;
      var dx = targetX - posX;
      var dy = targetY - posY;
      if (dx * dx + dy * dy > 70 * 70) break;
    }
    targetX = clamp(targetX, 0, maxX);
    targetY = clamp(targetY, 0, maxY);
  }

  function startClimb() {
    mode = 'climb';
    climbPhase = 'toEdge';
    climbEdgeX = Math.random() < 0.5 ? 0 : maxX;
    targetX = climbEdgeX;
    targetY = clamp(posY, Math.min(8, maxY), Math.max(Math.min(8, maxY), maxY - 8));
    climbUntil = nowMs() + 9000;
  }

  function startClimbAlong(now) {
    climbPhase = 'along';
    var minY = Math.min(8, maxY);
    var high = Math.max(minY, maxY - 8);
    var span = rand(90, 200);
    var up = Math.random() < 0.5;
    var dest = clamp(posY + (up ? -span : span), minY, high);
    if (Math.abs(dest - posY) < 45) {
      dest = clamp(posY + (posY > (minY + high) / 2 ? -span : span), minY, high);
    }
    targetY = dest;
    climbUntil = now + 6500;
  }

  function startFollow(now) {
    mode = 'follow';
    followUntil = now + rand(4500, 9500);
  }

  function chooseNextAction(now) {
    if (hasPointer && now >= followReadyAt) {
      if (Math.random() < 0.65) {
        startFollow(now);
        followReadyAt = now + rand(16000, 42000);
        return;
      }
      followReadyAt = now + rand(4000, 10000);
    }
    if (Math.random() < 0.38) startClimb();
    else startWander();
  }

  function overHead(x, y) {
    return (
      x >= posX + 4 &&
      x <= posX + SIZE - 4 &&
      y >= posY - 4 &&
      y <= posY + SIZE * 0.62
    );
  }

  function spawnHeart(x, y, delay) {
    var heart = document.createElement('span');
    heart.className = 'pet-heart';
    heart.setAttribute('data-shimeji-heart', '');
    heart.setAttribute('aria-hidden', 'true');
    x = clamp(x, 12, Math.max(12, viewW - 12));
    y = clamp(y, 26, Math.max(26, viewH - 16));
    var drift = rand(-14, 14);
    if (x + drift < 12) drift = 12 - x;
    if (x + drift > viewW - 12) drift = viewW - 12 - x;
    var rise = Math.min(52, Math.max(10, y - 12));
    heart.style.left = Math.round(x) + 'px';
    heart.style.top = Math.round(y) + 'px';
    heart.style.setProperty('--drift', drift.toFixed(1) + 'px');
    heart.style.setProperty('--rise', rise.toFixed(1) + 'px');
    heart.style.animationDelay = Math.round(delay) + 'ms';
    document.body.appendChild(heart);
    heart.addEventListener('animationend', function () {
      if (heart.parentNode) heart.parentNode.removeChild(heart);
    });
  }

  function burstHearts(now) {
    var headX = posX + SIZE / 2;
    var headY = posY + 8;
    for (var i = 0; i < 5; i++) {
      spawnHeart(headX + rand(-16, 16), headY + rand(-2, 6) - i * 3, i * 130 + rand(0, 40));
    }
    petHoldUntil = now + 900;
  }

  function update(now, dt) {
    var paused = now < petHoldUntil || (hasPointer && overHead(pointerX, pointerY));
    if (paused) {
      setSprite('awake');
      if (mode === 'idle') {
        idleStart += dt * 1000;
        idleUntil += dt * 1000;
      }
      renderPosition();
      return;
    }

    // Step in short 80 ms jumps like oneko on nekoweb, not every frame.
    tickAcc += dt * 1000;
    if (tickAcc < TICK_MS) return;
    tickAcc = Math.min(tickAcc - TICK_MS, TICK_MS);
    stepFrame = stepFrame ? 0 : 1;

    if (mode === 'idle') {
      setSprite(idleSprite(now - idleStart));
      if (now >= idleUntil) {
        chooseNextAction(now);
      }
    } else if (mode === 'walk') {
      var dx = targetX - posX;
      var dy = targetY - posY;
      var dist = Math.sqrt(dx * dx + dy * dy);
      if (dist <= 2) {
        beginIdle(now);
      } else {
        var step = stepMove(dx, dy, WALK_STEP);
        posX = clamp(posX + step.x, 0, maxX);
        posY = clamp(posY + step.y, 0, maxY);
        direction = step.dir;
        setSprite(direction + (stepFrame ? '1' : '2'));
      }
    } else if (mode === 'follow') {
      if (!hasPointer || now >= followUntil) {
        beginIdle(now);
      } else {
        var fx = pointerX - (posX + SIZE / 2);
        var fy = pointerY - (posY + SIZE / 2);
        var followDist = Math.sqrt(fx * fx + fy * fy);
        if (followDist <= FOLLOW_STOP) {
          setSprite('awake');
        } else {
          var followMove = stepMove(fx, fy, FOLLOW_STEP);
          posX = clamp(posX + followMove.x, 0, maxX);
          posY = clamp(posY + followMove.y, 0, maxY);
          direction = followMove.dir;
          setSprite(direction + (stepFrame ? '1' : '2'));
        }
      }
    } else if (mode === 'climb') {
      if (climbPhase === 'toEdge') {
        var ex = climbEdgeX - posX;
        var ey = targetY - posY;
        var edgeDist = Math.sqrt(ex * ex + ey * ey);
        if (edgeDist <= 2) {
          startClimbAlong(now);
        } else {
          var edgeStep = stepMove(ex, ey, WALK_STEP);
          posX = clamp(posX + edgeStep.x, 0, maxX);
          posY = clamp(posY + edgeStep.y, 0, maxY);
          direction = edgeStep.dir;
          setSprite(direction + (stepFrame ? '1' : '2'));
        }
      } else {
        var upDy = targetY - posY;
        if (Math.abs(upDy) <= 2 || now >= climbUntil) {
          beginIdle(now);
        } else {
          var sideDx = climbEdgeX - posX;
          var sideStep = Math.min(CLIMB_STEP, Math.abs(sideDx));
          posX = clamp(posX + (sideDx < 0 ? -1 : 1) * sideStep, 0, maxX);
          var climbStep = Math.min(CLIMB_STEP, Math.abs(upDy));
          posY = clamp(posY + (upDy < 0 ? -1 : 1) * climbStep, 0, maxY);
          direction = upDy < 0 ? 'up' : 'down';
          setSprite(direction + (stepFrame ? '1' : '2'));
        }
      }
    }

    renderPosition();
  }

  function frame(now) {
    if (!active) return;
    var dt = lastT ? Math.min(100, Math.max(0, now - lastT)) / 1000 : 0;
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
    pointerX = x;
    pointerY = y;
    hasPointer = true;

    var now = nowMs();
    if (!overHead(x, y)) {
      lastRubX = null;
      rubEnergy = 0;
      return;
    }

    if (lastRubX !== null && now - lastRubT < 260) {
      var moved = Math.abs(x - lastRubX);
      if (moved >= 0.8) rubEnergy += Math.min(moved, 16);
    }
    lastRubX = x;
    lastRubT = now;

    if (rubEnergy >= RUB_TRIGGER && now >= rubCooldownUntil) {
      rubEnergy = 0;
      rubCooldownUntil = now + RUB_COOLDOWN;
      burstHearts(now);
    }
  }

  function releasePointer() {
    hasPointer = false;
    lastRubX = null;
    rubEnergy = 0;
  }

  function onResize() {
    updateBounds();
    posX = clamp(posX, 0, maxX);
    posY = clamp(posY, 0, maxY);
    targetX = clamp(targetX, 0, maxX);
    targetY = clamp(targetY, 0, maxY);
    climbEdgeX = clamp(climbEdgeX, 0, maxX);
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
    window.removeEventListener('blur', releasePointer);
    window.removeEventListener('resize', onResize);
    document.documentElement.removeEventListener('mouseleave', releasePointer);
    var hearts = document.querySelectorAll('[data-shimeji-heart]');
    for (var i = 0; i < hearts.length; i++) {
      if (hearts[i].parentNode) hearts[i].parentNode.removeChild(hearts[i]);
    }
    if (cat.parentNode) cat.parentNode.removeChild(cat);
  }

  updateBounds();
  posX = clamp(viewW - 128, 0, maxX);
  posY = clamp(viewH - 170, 0, maxY);
  targetX = posX;
  targetY = posY;
  idleStart = nowMs();
  idleUntil = idleStart + 1100;
  followReadyAt = idleStart + rand(8000, 18000);

  cat.style.backgroundImage = 'url("' + SHEET_URL + '")';
  renderPosition();
  setSprite('awake');

  window.addEventListener('pointermove', onMove, { passive: true });
  window.addEventListener('blur', releasePointer);
  window.addEventListener('resize', onResize);
  document.documentElement.addEventListener('mouseleave', releasePointer);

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
