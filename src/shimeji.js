// Boba: the darker Bengal pixel cat that wanders around the page.
// It walks, idles, grooms, sleeps, climbs the side edges, and shows pixel
// hearts when the pointer rubs its head. Same oneko-layout sprite sheet style
// as neko.js (BSD-2-Clause, see assets/images/neko-bengal.LICENSE.txt).
// Touch-only devices get a resting Boba (no cursor following or edge climbing).
// The desktop "cats" toggle in the extras menu can also put Boba in rest mode.
// Reduced-motion users get no shimeji.

(function () {
  'use strict';

  if (!window.matchMedia) return;

  var finePointer = window.matchMedia('(hover: hover) and (pointer: fine)');
  var reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  if (reducedMotion.matches) return;

  // The "cats" toggle is saved in localStorage (key zay-cats, value 'off').
  // When off, the cats stay in rest mode after every load or refresh.
  var CATS_KEY = 'zay-cats';
  function catsOffByUser() {
    try {
      return localStorage.getItem(CATS_KEY) === 'off';
    } catch (error) {
      return false;
    }
  }
  var touchOnly = !finePointer.matches;
  var restMode = touchOnly || catsOffByUser();

  var SHEET_URL = '/assets/images/neko-shimeji.png';
  var SIZE = 48;
  var WALK_SPEED = 64;
  var CLIMB_SPEED = 76;
  var FOLLOW_SPEED = 125;
  var FOLLOW_STOP = 46;
  var PAD = 14;
  var HALF_SECTOR = 22.5;
  var TURN_HYSTERESIS = 3;
  var RUB_TRIGGER = 16;
  var RUB_COOLDOWN = 900;
  var REST_MARGIN = 22;
  var REST_ZONE_W = 190;
  var REST_ZONE_H = 140;
  var REST_OFFSET_X = 60;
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

  function restZone() {
    var left = Math.min(REST_MARGIN + REST_OFFSET_X, maxX);
    var bottom = Math.max(0, maxY - Math.min(REST_MARGIN, maxY));
    return {
      left: left,
      right: Math.min(maxX, left + REST_ZONE_W),
      top: Math.max(0, bottom - REST_ZONE_H),
      bottom: bottom
    };
  }

  function restHome() {
    var zone = restZone();
    return { x: zone.left, y: zone.bottom };
  }

  function startRestGo() {
    if (!restMode) return;
    var home = restHome();
    targetX = home.x;
    targetY = home.y;
    mode = 'restGo';
    direction = '';
  }

  function beginIdle(now) {
    mode = 'idle';
    idleStart = now;
    idleUntil = now + (restMode ? rand(9000, 22000) : rand(4200, 8600));
  }

  function applyRestMode(next, now) {
    next = !!next;
    if (restMode === next) return;
    restMode = next;
    if (restMode) {
      releasePointer();
      rubEnergy = 0;
      lastRubX = null;
      startRestGo();
    } else {
      beginIdle(now);
    }
    renderPosition();
  }

  function startWander() {
    mode = 'walk';
    if (restMode) {
      var zone = restZone();
      targetX = zone.left + Math.random() * Math.max(0, zone.right - zone.left);
      targetY = zone.top + Math.random() * Math.max(0, zone.bottom - zone.top);
      return;
    }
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
    if (restMode) {
      beginIdle(now);
      return;
    }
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

  function isSleeping() {
    return spriteName === 'sleep1' || spriteName === 'sleep2';
  }

  function update(now, dt) {
    var sleeping = restMode && isSleeping();
    var paused = !sleeping && (now < petHoldUntil || (hasPointer && overHead(pointerX, pointerY)));
    if (paused) {
      setSprite('awake');
      if (mode === 'idle') {
        idleStart += dt * 1000;
        idleUntil += dt * 1000;
      }
      renderPosition();
      return;
    }

    if (mode === 'restGo') {
      var rx = targetX - posX;
      var ry = targetY - posY;
      var rdist = Math.sqrt(rx * rx + ry * ry);
      if (rdist <= 2 || !restMode) {
        beginIdle(now);
      } else {
        var rstep = Math.min(FOLLOW_SPEED * dt, rdist);
        posX = clamp(posX + (rx / rdist) * rstep, 0, maxX);
        posY = clamp(posY + (ry / rdist) * rstep, 0, maxY);
        var rangle = ((Math.atan2(ry, rx) * 180 / Math.PI) + 360) % 360;
        direction = pickDirection(rangle, direction);
        setSprite(direction + (Math.floor(now / 160) % 2 ? '1' : '2'));
      }
    } else if (mode === 'idle') {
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
    var isMouse = !event.pointerType || event.pointerType === 'mouse';
    if (!isMouse && !restMode) return;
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
      if (restMode && isSleeping()) {
        spawnHeart(posX + SIZE / 2 + rand(-10, 10), posY + 8 + rand(-2, 4), 0);
      } else {
        burstHearts(now);
      }
    }
  }

  function releasePointer() {
    hasPointer = false;
    lastRubX = null;
    rubEnergy = 0;
  }

  function onPointerEnd(event) {
    if (!event.pointerType || event.pointerType === 'mouse') return;
    releasePointer();
  }

  function onResize() {
    updateBounds();
    posX = clamp(posX, 0, maxX);
    posY = clamp(posY, 0, maxY);
    targetX = clamp(targetX, 0, maxX);
    targetY = clamp(targetY, 0, maxY);
    climbEdgeX = clamp(climbEdgeX, 0, maxX);
    if (restMode && (mode === 'idle' || mode === 'walk')) startRestGo();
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
    window.removeEventListener('pointerup', onPointerEnd);
    window.removeEventListener('pointercancel', onPointerEnd);
    window.removeEventListener('blur', releasePointer);
    window.removeEventListener('resize', onResize);
    window.removeEventListener('zay-cats-rest-change', onRestChange);
    document.documentElement.removeEventListener('mouseleave', releasePointer);
    var hearts = document.querySelectorAll('[data-shimeji-heart]');
    for (var i = 0; i < hearts.length; i++) {
      if (hearts[i].parentNode) hearts[i].parentNode.removeChild(hearts[i]);
    }
    if (cat.parentNode) cat.parentNode.removeChild(cat);
  }

  function onRestChange(event) {
    var rest = !!(event && event.detail && event.detail.rest);
    if (touchOnly || catsOffByUser()) rest = true;
    applyRestMode(rest, nowMs());
  }

  updateBounds();
  if (restMode) {
    var home = restHome();
    posX = home.x;
    posY = home.y;
  } else {
    posX = clamp(viewW - 128, 0, maxX);
    posY = clamp(viewH - 170, 0, maxY);
  }
  targetX = posX;
  targetY = posY;
  idleStart = nowMs();
  idleUntil = idleStart + 1100;
  followReadyAt = idleStart + rand(8000, 18000);

  cat.style.backgroundImage = 'url("' + SHEET_URL + '")';
  renderPosition();
  setSprite('awake');

  window.addEventListener('pointermove', onMove, { passive: true });
  window.addEventListener('pointerup', onPointerEnd, { passive: true });
  window.addEventListener('pointercancel', onPointerEnd, { passive: true });
  window.addEventListener('blur', releasePointer);
  window.addEventListener('resize', onResize);
  window.addEventListener('zay-cats-rest-change', onRestChange);
  document.documentElement.addEventListener('mouseleave', releasePointer);

  if (reducedMotion.addEventListener) {
    reducedMotion.addEventListener('change', function (event) {
      if (event.matches) stop();
    });
  }
  if (finePointer.addEventListener) {
    finePointer.addEventListener('change', function () {
      touchOnly = !finePointer.matches;
      applyRestMode(touchOnly || catsOffByUser(), nowMs());
    });
  }

  rafId = requestAnimationFrame(frame);
})();
