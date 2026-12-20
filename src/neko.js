// Neko: a small pixel cat that mostly chases the mouse cursor.
// It takes short wander breaks now and then, sometimes rolls onto its back,
// and shows pixel hearts when the pointer rubs its head or belly. Uses a
// Bengal-pattern recolor of the oneko-layout
// sprite sheet (8x4 grid of 32px cells) from crgimenes/neko (BSD-2-Clause,
// see assets/images/neko-bengal.LICENSE.txt).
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
  var WANDER_SPEED = 72;
  var STOP_DISTANCE = 46;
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
  var mode = 'follow';
  var idleStart = 0;
  var targetX = 24;
  var targetY = posY;
  var wanderPhase = '';
  var wanderUntil = 0;
  var wanderPauseUntil = 0;
  var wanderReadyAt = 0;
  var bellyUntil = 0;
  var lastRubX = null;
  var lastRubT = 0;
  var rubEnergy = 0;
  var rubCooldownUntil = 0;
  var petHoldUntil = 0;
  var lastT = 0;
  var rafId = 0;
  var active = true;

  function nowMs() {
    return window.performance && performance.now ? performance.now() : Date.now();
  }

  function clamp(value, low, high) {
    return Math.min(Math.max(value, low), high);
  }

  function rand(min, max) {
    return min + Math.random() * (max - min);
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
    if (elapsed < 1500) return 'awake';
    if (elapsed < 3200) return Math.floor(elapsed / 240) % 2 ? 'scratch2' : 'scratch1';
    if (elapsed < 4400) return 'wash';
    if (elapsed < 6400) return Math.floor(elapsed / 520) % 2 ? 'yawn2' : 'yawn1';
    return Math.floor(elapsed / 800) % 2 ? 'sleep2' : 'sleep1';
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

  function pickWanderTarget() {
    var maxX = Math.max(0, viewW - SIZE);
    var maxY = Math.max(0, viewH - SIZE);
    var minX = Math.min(14, maxX);
    var minY = Math.min(14, maxY);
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

  function startWanderBreak(now) {
    mode = 'wander';
    wanderPhase = 'walk';
    wanderUntil = now + rand(4000, 8000);
    wanderReadyAt = now + rand(20000, 42000);
    pickWanderTarget();
  }

  function startBellyBreak(now) {
    mode = 'belly';
    bellyUntil = now + rand(5500, 9000);
    wanderReadyAt = now + rand(20000, 42000);
  }

  function spawnHeart(x, y, delay) {
    var heart = document.createElement('span');
    heart.className = 'pet-heart';
    heart.setAttribute('data-neko-heart', '');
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
    var hoveringBelly = inBelly && hasMouse && overBelly(mouseX, mouseY);
    var hoveringHead = !inBelly && hasMouse && overHead(mouseX, mouseY);
    if (now < petHoldUntil || hoveringBelly || hoveringHead) {
      if (inBelly) {
        setSprite('belly2');
        bellyUntil += dt * 1000;
        wanderReadyAt += dt * 1000;
        renderPosition(0);
        return;
      }
      setSprite('awake');
      if (mode === 'follow') {
        if (idleStart) {
          idleStart += dt * 1000;
          wanderReadyAt += dt * 1000;
        }
      } else {
        wanderUntil += dt * 1000;
        wanderPauseUntil += dt * 1000;
        wanderReadyAt += dt * 1000;
      }
      renderPosition();
      return;
    }

    var maxX = Math.max(0, viewW - SIZE);
    var maxY = Math.max(0, viewH - SIZE);

    if (mode === 'belly') {
      if (now >= bellyUntil) {
        mode = 'follow';
        idleStart = now;
        if (wanderReadyAt < now + 5000) wanderReadyAt = now + rand(12000, 24000);
        setSprite('awake');
        renderPosition();
      } else {
        var rock = Math.sin(now / 260) * 6;
        setSprite(Math.floor(now / 420) % 2 ? 'belly2' : 'belly1');
        renderPosition(rock);
      }
      return;
    }

    if (mode === 'wander') {
      if (now >= wanderUntil) {
        mode = 'follow';
        idleStart = now;
      } else if (wanderPhase === 'walk') {
        var wdx = targetX - posX;
        var wdy = targetY - posY;
        var wdist = Math.sqrt(wdx * wdx + wdy * wdy);
        if (wdist <= 2) {
          wanderPhase = 'wait';
          wanderPauseUntil = now + rand(450, 1300);
          setSprite('awake');
        } else {
          var wstep = Math.min(WANDER_SPEED * dt, wdist);
          posX = clamp(posX + (wdx / wdist) * wstep, 0, maxX);
          posY = clamp(posY + (wdy / wdist) * wstep, 0, maxY);
          var wangle = ((Math.atan2(wdy, wdx) * 180 / Math.PI) + 360) % 360;
          direction = pickDirection(wangle, direction);
          setSprite(direction + (Math.floor(now / 150) % 2 ? '1' : '2'));
        }
      } else if (now >= wanderPauseUntil) {
        wanderPhase = 'walk';
        pickWanderTarget();
      } else {
        setSprite('awake');
      }
      renderPosition();
      return;
    }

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
      posX = clamp(posX + (dx / distance) * step, 0, maxX);
      posY = clamp(posY + (dy / distance) * step, 0, maxY);
      setSprite(direction + (Math.floor(now / 140) % 2 ? '1' : '2'));
    } else {
      if (!idleStart) {
        idleStart = now;
        if (wanderReadyAt < now + 5000) wanderReadyAt = now + rand(12000, 24000);
      }
      if (now >= wanderReadyAt) {
        var pick = Math.random();
        if (pick < 0.32) {
          startBellyBreak(now);
          setSprite('belly1');
        } else if (pick < 0.65) {
          startWanderBreak(now);
          setSprite('awake');
        } else {
          wanderReadyAt = now + rand(5000, 11000);
          setSprite(idleSprite(now - idleStart));
        }
      } else {
        setSprite(idleSprite(now - idleStart));
      }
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
    hasMouse = false;
    lastRubX = null;
    rubEnergy = 0;
  }

  function onResize() {
    viewW = window.innerWidth || document.documentElement.clientWidth || 1;
    viewH = window.innerHeight || document.documentElement.clientHeight || 1;
    var maxX = Math.max(0, viewW - SIZE);
    var maxY = Math.max(0, viewH - SIZE);
    posX = clamp(posX, 0, maxX);
    posY = clamp(posY, 0, maxY);
    targetX = clamp(targetX, 0, maxX);
    targetY = clamp(targetY, 0, maxY);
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
    var hearts = document.querySelectorAll('[data-neko-heart]');
    for (var i = 0; i < hearts.length; i++) {
      if (hearts[i].parentNode) hearts[i].parentNode.removeChild(hearts[i]);
    }
    if (cat.parentNode) cat.parentNode.removeChild(cat);
  }

  cat.style.backgroundImage = 'url("' + SHEET_URL + '")';
  renderPosition();
  setSprite('awake');
  idleStart = nowMs();
  wanderReadyAt = idleStart + rand(12000, 24000);
  targetX = posX;
  targetY = posY;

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
