// Theme accent-colored cursor trail.
// The Floradinn cursor images are applied with CSS; this script only adds the
// short fading trail. Touch devices and reduced-motion users get no trail.

(function () {
  'use strict';

  if (!window.matchMedia) return;

  var finePointer = window.matchMedia('(hover: hover) and (pointer: fine)');
  var reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  if (!finePointer.matches || reducedMotion.matches) return;

  var MAX_DOTS = 44;
  var MIN_STEP = 2;
  var SPACING = 5;
  var MAX_STEPS = 80;

  var layer = document.createElement('div');
  layer.className = 'cursor-trail';
  layer.setAttribute('aria-hidden', 'true');
  document.body.appendChild(layer);

  var lastX = null;
  var lastY = null;
  var count = 0;
  var active = true;

  function spawn(x, y) {
    if (count >= MAX_DOTS) return;
    var dot = document.createElement('span');
    dot.className = 'cursor-trail-dot';
    dot.style.left = x + 'px';
    dot.style.top = y + 'px';
    layer.appendChild(dot);
    count++;

    var removed = false;
    var remove = function () {
      if (removed) return;
      removed = true;
      count--;
      if (dot.parentNode) dot.parentNode.removeChild(dot);
    };
    dot.addEventListener('animationend', remove);
    window.setTimeout(remove, 900);
  }

  function reset() {
    lastX = null;
    lastY = null;
  }

  function onMove(event) {
    if (!active) return;
    if (event.pointerType === 'touch' || event.pointerType === 'pen') return;

    var x = event.clientX;
    var y = event.clientY;
    if (lastX === null || lastY === null) {
      lastX = x;
      lastY = y;
      return;
    }

    var dx = x - lastX;
    var dy = y - lastY;
    var dist = Math.sqrt(dx * dx + dy * dy);
    if (dist < MIN_STEP) return;

    var steps = Math.ceil(dist / SPACING);
    if (steps < 1) steps = 1;
    if (steps > MAX_STEPS) steps = MAX_STEPS;
    for (var i = 1; i <= steps; i++) {
      spawn(lastX + (dx * i) / steps, lastY + (dy * i) / steps);
    }

    lastX = x;
    lastY = y;
  }

  function stop() {
    if (!active) return;
    active = false;
    window.removeEventListener('pointermove', onMove);
    window.removeEventListener('blur', reset);
    document.documentElement.removeEventListener('mouseleave', reset);
    if (layer.parentNode) layer.parentNode.removeChild(layer);
    count = 0;
  }

  window.addEventListener('pointermove', onMove, { passive: true });
  window.addEventListener('blur', reset);
  document.documentElement.addEventListener('mouseleave', reset);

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
