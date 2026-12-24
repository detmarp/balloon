// Reusable multi-pointer tracker with iOS/Android gesture blocking.
// Maps all coordinates into the framework's logical square (default 800x800).
// Hardened with window pointerup/pointercancel and blur/visibilitychange flush.
// Each frame call sample() to get { touches, released, count }.

export const FINGER_COLORS = [
  [239, 68, 68],   // 0: red
  [249, 115, 22],  // 1: orange
  [234, 179, 8],   // 2: yellow
  [34, 197, 94],   // 3: green
  [6, 182, 212],   // 4: cyan
  [59, 130, 246],  // 5: blue
  [99, 102, 241],  // 6: indigo
  [168, 85, 247],  // 7: violet
  [236, 72, 153],  // 8: pink
  [244, 63, 94],   // 9: rose
];

export function rgba(rgb, alpha = 1) {
  return `rgba(${rgb[0]}, ${rgb[1]}, ${rgb[2]}, ${alpha})`;
}

export function getFingerColor(id) {
  return FINGER_COLORS[id % FINGER_COLORS.length];
}

export function createFingerTracker(pad, logicalSize = 800, hooks = {}) {
  const active = new Map(); // pointerId -> internal state
  let pendingReleased = [];

  function nextFreeId() {
    const used = new Set();
    for (const p of active.values()) used.add(p.id);
    let i = 0;
    while (used.has(i)) i++;
    return i;
  }

  const coordEl = (hooks && hooks.coordEl) || (pad && typeof pad.querySelector === 'function' && pad.querySelector('canvas')) || pad;

  function localPoint(e) {
    const rect = coordEl.getBoundingClientRect();
    const w = rect.width || coordEl.offsetWidth || 1;
    const h = rect.height || coordEl.offsetHeight || 1;
    return {
      x: ((e.clientX - rect.left) / w) * logicalSize,
      y: ((e.clientY - rect.top) / h) * logicalSize,
    };
  }

  function releaseEntry(p) {
    pendingReleased.push({
      id: p.id,
      pointerId: p.pointerId,
      x: p.x,
      y: p.y,
      dx: p.x - p.prevX,
      dy: p.y - p.prevY,
      pressure: p.pressure,
      type: p.type,
      touch: false,
      down: false,
      up: true,
    });
  }

  function endPointer(e) {
    const p = active.get(e.pointerId);
    if (!p) return;
    active.delete(e.pointerId);
    releaseEntry(p);
    if (e.type === 'pointerup' && hooks && typeof hooks.onPointerUp === 'function') {
      hooks.onPointerUp(p.x, p.y, e);
    }
  }

  function flushAll() {
    if (active.size === 0) return;
    for (const p of active.values()) releaseEntry(p);
    active.clear();
  }

  const onPointerDown = (e) => {
    e.preventDefault();
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    if (active.has(e.pointerId)) return;
    const { x, y } = localPoint(e);
    active.set(e.pointerId, {
      id: nextFreeId(),
      pointerId: e.pointerId,
      x,
      y,
      prevX: x,
      prevY: y,
      pressure: typeof e.pressure === 'number' ? e.pressure : 0,
      type: e.pointerType || 'pointer',
      isNew: true,
    });
    // Mouse needs explicit capture when dragging outside; touch already has implicit capture
    if (e.pointerType === 'mouse') {
      try {
        pad.setPointerCapture(e.pointerId);
      } catch (_) {}
    }
  };

  const onPointerMove = (e) => {
    const p = active.get(e.pointerId);
    if (!p) return;
    const { x, y } = localPoint(e);
    p.x = x;
    p.y = y;
    if (typeof e.pressure === 'number') p.pressure = e.pressure;
  };

  // Fallback for stationary pressure changes (Android/iOS may emit force on touch events without pointermove)
  const updateTouchForces = (e) => {
    if (active.size === 0 || !e.changedTouches) return;
    for (let i = 0; i < e.changedTouches.length; i++) {
      const ct = e.changedTouches[i];
      if (typeof ct.force !== 'number' || ct.force <= 0) continue;
      const pt = localPoint(ct);
      let best = null;
      let bestDist2 = 120 * 120;
      for (const p of active.values()) {
        if (p.type === 'mouse') continue;
        const dx = p.x - pt.x;
        const dy = p.y - pt.y;
        const d2 = dx * dx + dy * dy;
        if (d2 < bestDist2) {
          bestDist2 = d2;
          best = p;
        }
      }
      if (best) best.pressure = ct.force;
    }
  };

  const onLostCapture = (e) => {
    if (e.pointerType === 'mouse') endPointer(e);
  };

  const onVisibilityChange = () => {
    if (document.hidden) flushAll();
  };

  pad.addEventListener('pointerdown', onPointerDown);
  window.addEventListener('pointermove', onPointerMove);
  window.addEventListener('pointerrawupdate', onPointerMove);

  // Listen on both pad and window so releases outside the square aren't dropped
  pad.addEventListener('pointerup', endPointer);
  pad.addEventListener('pointercancel', endPointer);
  window.addEventListener('pointerup', endPointer);
  window.addEventListener('pointercancel', endPointer);
  pad.addEventListener('lostpointercapture', onLostCapture);

  // Flush stuck touches when leaving the tab, window, or app (e.g. OS edge swipe)
  window.addEventListener('blur', flushAll);
  document.addEventListener('visibilitychange', onVisibilityChange);

  // Inline style hints reinforce CSS for embedded Android WebViews
  pad.style.touchAction = 'none';
  pad.style.overscrollBehavior = 'none';

  // Block browser/OS gestures inside the square on iOS Safari and Android Chrome/WebView.
  // Capture phase + stopPropagation + preventDefault signals Android WebView to call
  // requestDisallowInterceptTouchEvent(true) so parent scrollers don't steal drags.
  const blockEvent = (e) => {
    if (e.type === 'touchmove' || e.type === 'touchforcechange') {
      updateTouchForces(e);
    }
    e.preventDefault();
    e.stopPropagation();
  };
  const passiveBlocked = ['touchstart', 'touchmove', 'touchend', 'touchcancel', 'touchforcechange', 'gesturestart', 'gesturechange', 'gestureend', 'wheel'];
  const captureBlocked = ['contextmenu', 'dblclick', 'selectstart', 'dragstart'];
  for (const evt of passiveBlocked) {
    pad.addEventListener(evt, blockEvent, { passive: false, capture: true });
  }
  for (const evt of captureBlocked) {
    pad.addEventListener(evt, blockEvent, { capture: true });
  }
  // Keep locking touchmove anywhere in the frame while a finger started inside the pad
  const onWindowTouchMove = (e) => {
    if (active.size > 0) {
      updateTouchForces(e);
      e.preventDefault();
      e.stopPropagation();
    }
  };
  window.addEventListener('touchmove', onWindowTouchMove, { passive: false, capture: true });

  return {
    sample() {
      const touches = [];
      for (const p of active.values()) {
        touches.push({
          id: p.id,
          pointerId: p.pointerId,
          x: p.x,
          y: p.y,
          dx: p.x - p.prevX,
          dy: p.y - p.prevY,
          pressure: p.pressure,
          type: p.type,
          touch: true,
          down: p.isNew,
          up: false,
        });
        p.prevX = p.x;
        p.prevY = p.y;
        p.isNew = false;
      }
      touches.sort((a, b) => a.id - b.id);

      const released = pendingReleased;
      pendingReleased = [];

      return {
        touches,
        released,
        count: touches.length,
      };
    },
    destroy() {
      active.clear();
      pendingReleased = [];
      pad.removeEventListener('pointerdown', onPointerDown);
      pad.removeEventListener('pointerup', endPointer);
      pad.removeEventListener('pointercancel', endPointer);
      pad.removeEventListener('lostpointercapture', onLostCapture);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerrawupdate', onPointerMove);
      window.removeEventListener('pointerup', endPointer);
      window.removeEventListener('pointercancel', endPointer);
      window.removeEventListener('blur', flushAll);
      window.removeEventListener('touchmove', onWindowTouchMove, { capture: true });
      document.removeEventListener('visibilitychange', onVisibilityChange);
      for (const evt of passiveBlocked) {
        pad.removeEventListener(evt, blockEvent, { capture: true });
      }
      for (const evt of captureBlocked) {
        pad.removeEventListener(evt, blockEvent, { capture: true });
      }
    },
  };
}
