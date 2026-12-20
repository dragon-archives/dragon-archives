// Shimeji: a second, darker Bengal cat that wanders around the page.
// It walks, idles, grooms, sleeps, climbs the side edges, sometimes rolls
// onto its back, and shows pixel hearts when the pointer rubs its head or
// belly. Same oneko-layout sprite sheet style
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
  var WALK_SPEED = 64;
  var CLIMB_SPEED = 76;
  var FOLLOW_SPEED = 125;
  var FOLLOW_STOP = 46;
  var PAD = 14;
  var HALF_SECTOR = 22.5;
  var TURN_HYSTERESIS = 3;
  var RUB_TRIGGER = 48;
  var RUB_COOLDOWN = 900;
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
    wash: [7, 0],
    belly1: [2, 2], belly2: [2, 3]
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
  var bellyUntil = 0;
  var pointerX = 0;
  var pointerY = 0;
  var hasPointer = false;
  var lastRubX = null;
  var lastRubT = 0;
  var rubEnergy = 0;
  var rubCooldownUntil = 0;
  var petHoldUntil = 0;
  var lastT = 0;
  var rafId = 0;
  var active = true;

  function updateBounds() {
    viewW = window.innerWidth || document.documentElement.clientWidth || 1;
    viewH = window.innerHeight || document.documentElement.clientHeight || 1;
    maxX = Math.max(0, viewW - SIZE);
    maxY = Math.max(0, viewH - SIZE);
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

  function renderPosition(rotation) {
    var value = 'translate3d(' + Math.round(posX) + 'px, ' + Math.round(posY) + 'px, 0)';
    if (rotation) value += ' rotate(' + rotation.toFixed(1) + 'deg)';
    cat.style.transform = value;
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

  function startBelly(now) {
    mode = 'belly';
    bellyUntil = now + rand(5500, 9000);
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
    var pick = Math.random();
    if (pick < 0.28) startBelly(now);
    else if (pick < 0.60) startClimb();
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

  function overBelly(x, y) {
    return (
      x >= posX + SIZE * 0.2 &&
      x <= posX + SIZE * 0.8 &&
      y >= posY + SIZE * 0.42 &&
      y <= posY + SIZE * 0.94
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

  function burstHearts(now, centerX, centerY) {
    for (var i = 0; i < 5; i++) {
      spawnHeart(centerX + rand(-16, 16), centerY + rand(-2, 6) - i * 3, i * 130 + rand(0, 40));
    }
    petHoldUntil = now + 900;
  }

  function update(now, dt) {
    var inBelly = mode === 'belly';
    var hovering = hasPointer && (inBelly ? overBelly(pointerX, pointerY) : overHead(pointerX, pointerY));
    if (now < petHoldUntil || hovering) {
      if (inBelly) {
        setSprite('belly2');
        bellyUntil += dt * 1000;
        renderPosition(0);
        return;
      }
      setSprite('awake');
      if (mode === 'idle') {
        idleStart += dt * 1000;
        idleUntil += dt * 1000;
      }
      renderPosition();
      return;
    }

    var tilt = 0;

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
        var step = Math.min(WALK_SPEED * dt, dist);
        posX = clamp(posX + (dx / dist) * step, 0, maxX);
        posY = clamp(posY + (dy / dist) * step, 0, maxY);
        var angle = ((Math.atan2(dy, dx) * 180 / Math.PI) + 360) % 360;
        direction = pickDirection(angle, direction);
        setSprite(direction + (Math.floor(now / 160) % 2 ? '1' : '2'));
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
          var followStep = Math.min(FOLLOW_SPEED * dt, Math.max(0, followDist - FOLLOW_STOP));
          posX = clamp(posX + (fx / followDist) * followStep, 0, maxX);
          posY = clamp(posY + (fy / followDist) * followStep, 0, maxY);
          var followAngle = ((Math.atan2(fy, fx) * 180 / Math.PI) + 360) % 360;
          direction = pickDirection(followAngle, direction);
          setSprite(direction + (Math.floor(now / 150) % 2 ? '1' : '2'));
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
          var edgeStep = Math.min(WALK_SPEED * dt, edgeDist);
          posX = clamp(posX + (ex / edgeDist) * edgeStep, 0, maxX);
          posY = clamp(posY + (ey / edgeDist) * edgeStep, 0, maxY);
          var edgeAngle = ((Math.atan2(ey, ex) * 180 / Math.PI) + 360) % 360;
          direction = pickDirection(edgeAngle, direction);
          setSprite(direction + (Math.floor(now / 160) % 2 ? '1' : '2'));
        }
      } else {
        var upDy = targetY - posY;
        if (Math.abs(upDy) <= 2 || now >= climbUntil) {
          beginIdle(now);
        } else {
          var sideDx = climbEdgeX - posX;
          var sideStep = Math.min(CLIMB_SPEED * dt, Math.abs(sideDx));
          posX = clamp(posX + (sideDx < 0 ? -1 : 1) * sideStep, 0, maxX);
          var climbStep = Math.min(CLIMB_SPEED * dt, Math.abs(upDy));
          posY = clamp(posY + (upDy < 0 ? -1 : 1) * climbStep, 0, maxY);
          direction = upDy < 0 ? 'up' : 'down';
          setSprite(direction + (Math.floor(now / 190) % 2 ? '1' : '2'));
        }
      }
    } else if (mode === 'belly') {
      if (now >= bellyUntil) {
        beginIdle(now);
        setSprite('awake');
      } else {
        tilt = Math.sin(now / 260) * 6;
        setSprite(Math.floor(now / 420) % 2 ? 'belly2' : 'belly1');
      }
    }

    renderPosition(tilt);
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
    pointerX = x;
    pointerY = y;
    hasPointer = true;

    var now = nowMs();
    var inBelly = mode === 'belly';
    var onPet = inBelly ? overBelly(x, y) : overHead(x, y);
    if (!onPet) {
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
      if (inBelly) {
        bellyUntil = Math.max(bellyUntil, now + 1500);
        burstHearts(now, posX + SIZE / 2, posY + SIZE * 0.6);
      } else {
        burstHearts(now, posX + SIZE / 2, posY + 8);
      }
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
