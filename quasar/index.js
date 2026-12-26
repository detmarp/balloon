function getNowMs() {
  return typeof performance !== 'undefined' && typeof performance.now === 'function'
    ? performance.now()
    : Date.now();
}

export class Quasar {
  constructor(el, options = {}) {
    if (!el) {
      throw new Error('Quasar requires a parent DOM element.');
    }

    const {
      context = '2d',
      shortEdge = null,
      maxBuffer = null,
      interactive = true,
      input = interactive,
      alpha = true,
      allowSecondaryButton = false,
    } = options;

    this.el = el;
    this.contextType = context;
    this.shortEdge = shortEdge ? Math.max(1, Number(shortEdge)) : null;
    this.maxBuffer = maxBuffer ? Math.max(1, Number(maxBuffer)) : null;
    this.interactive = Boolean(interactive);
    this.inputEnabled = Boolean(input);
    this.allowSecondaryButton = Boolean(allowSecondaryButton);

    this.cssWidth = 0;
    this.cssHeight = 0;
    this.width = 0;
    this.height = 0;
    this.dpr = 1;
    this.scale = 1;
    this.logicalWidth = 0;
    this.logicalHeight = 0;
    this._destroyed = false;

    this._pointers = new Map();
    this._released = [];
    this._wheelY = 0;
    this._boundEvents = [];
    this._savedElStyles = null;
    this._regions = new Map();
    this._lastTouch = { fingers: [], down: [], up: [], count: 0, wheelY: 0 };

    if (this.interactive) {
      this._lockContainer();
    }

    const canvas = document.createElement('canvas');
    canvas.className = 'quasar-canvas';
    canvas.style.position = 'absolute';
    canvas.style.top = '0';
    canvas.style.left = '0';
    canvas.style.right = '0';
    canvas.style.bottom = '0';
    canvas.style.width = '100%';
    canvas.style.height = '100%';
    canvas.style.display = 'block';
    canvas.style.userSelect = 'none';
    canvas.style.webkitUserSelect = 'none';
    canvas.style.webkitTouchCallout = 'none';
    canvas.style.webkitTapHighlightColor = 'transparent';
    canvas.style.touchAction = this.interactive ? 'none' : 'pan-y';
    canvas.style.pointerEvents = this.interactive ? 'auto' : 'none';

    el.appendChild(canvas);
    this.canvas = canvas;
    this.ctx = context === '2d' ? canvas.getContext('2d', { alpha }) : null;

    this.resize();
    if (this.inputEnabled) {
      this._attachInput();
    }
  }

  /**
   * Poll container dimensions and DPR (no resize listeners).
   * Resizes the backing buffer only when needed and syncs the 2D transform.
   * Returns true if the backing buffer dimensions changed.
   */
  resize() {
    if (this._destroyed || !this.el || !this.canvas) return false;

    const rect = typeof this.el.getBoundingClientRect === 'function'
      ? this.el.getBoundingClientRect()
      : { width: this.el.clientWidth || 0, height: this.el.clientHeight || 0 };

    const cssW = Math.max(1, Math.round(rect.width || this.el.clientWidth || 1));
    const cssH = Math.max(1, Math.round(rect.height || this.el.clientHeight || 1));
    const rawDpr = typeof window !== 'undefined' && window.devicePixelRatio
      ? window.devicePixelRatio
      : 1;

    if (this.shortEdge) {
      this.scale = Math.min(cssW, cssH) / this.shortEdge;
      this.logicalWidth = cssW / this.scale;
      this.logicalHeight = cssH / this.scale;
    } else {
      this.scale = 1;
      this.logicalWidth = cssW;
      this.logicalHeight = cssH;
    }

    let bufW = Math.max(1, Math.round(cssW * rawDpr));
    let bufH = Math.max(1, Math.round(cssH * rawDpr));

    if (this.shortEdge) {
      const nativeShort = Math.min(bufW, bufH);
      if (nativeShort > this.shortEdge) {
        bufW = Math.max(1, Math.round(this.logicalWidth));
        bufH = Math.max(1, Math.round(this.logicalHeight));
      }
    }

    if (this.maxBuffer && Math.max(bufW, bufH) > this.maxBuffer) {
      const cap = this.maxBuffer / Math.max(bufW, bufH);
      bufW = Math.max(1, Math.round(bufW * cap));
      bufH = Math.max(1, Math.round(bufH * cap));
    }

    const resized = bufW !== this.canvas.width || bufH !== this.canvas.height;
    if (resized) {
      this.canvas.width = bufW;
      this.canvas.height = bufH;
    }

    this.cssWidth = cssW;
    this.cssHeight = cssH;
    this.width = bufW;
    this.height = bufH;
    this.dpr = rawDpr;

    if (this.ctx && typeof this.ctx.setTransform === 'function') {
      const sx = bufW / this.logicalWidth;
      const sy = bufH / this.logicalHeight;
      this.ctx.setTransform(sx, 0, 0, sy, 0, 0);
    }

    return resized;
  }

  /**
   * Poll active pointers/touches in Quasar logical coordinates (unclamped).
   * Call once per frame (or use frame() which calls resize() + sample()).
   */
  sample() {
    const nowMs = getNowMs();
    const fingers = [];
    const down = [];

    for (const p of this._pointers.values()) {
      const dx = p.x - p.prevX;
      const dy = p.y - p.prevY;
      p.prevX = p.x;
      p.prevY = p.y;

      const snap = {
        id: p.id,
        slot: p.slot,
        index: p.slot,
        type: p.type,
        button: p.button ?? 0,
        shiftKey: Boolean(p.shiftKey),
        x: p.x,
        y: p.y,
        startX: p.startX,
        startY: p.startY,
        dx,
        dy,
        downTime: Math.max(0, (nowMs - p.downMs) / 1000),
        justDown: p.justDown,
      };
      p.justDown = false;
      fingers.push(snap);
      if (snap.justDown) down.push(snap);
    }

    fingers.sort((a, b) => a.slot - b.slot);
    down.sort((a, b) => a.slot - b.slot);

    const up = this._released.splice(0, this._released.length);
    up.sort((a, b) => a.slot - b.slot);

    const wheelY = this._wheelY;
    this._wheelY = 0;

    const touch = {
      fingers,
      down,
      up,
      count: fingers.length,
      wheelY,
    };
    this._lastTouch = touch;
    return touch;
  }

  /**
   * Convenience top-of-frame call: resizes canvas if needed and returns the touch snapshot.
   */
  frame() {
    const resized = this.resize();
    const touch = this.sample();
    touch.resized = resized;
    return touch;
  }

  /**
   * Evaluate a logical touch rectangle against the current frame's touch snapshot.
   * Tracks pointer capture, drag-inside vs drag-outside, tap-and-release, and fast taps.
   * Quasar never draws the region—scenes render whatever visuals they want.
   */
  rect(id, x, y, w, h, touch = this._lastTouch) {
    const insideRect = (px, py) => px >= x && px <= x + w && py >= y && py <= y + h;
    let state = this._regions.get(id);
    if (!state) {
      state = { pointerId: null };
      this._regions.set(id, state);
    }

    let down = false;
    let justDown = false;
    let inside = false;
    let draggedOutside = false;
    let released = false;
    let tapped = false;
    let releasedOutside = false;
    let pointer = null;

    if (state.pointerId !== null) {
      const active = touch.fingers.find((f) => f.id === state.pointerId);
      if (active) {
        down = true;
        inside = insideRect(active.x, active.y);
        draggedOutside = !inside;
        pointer = active;
      } else {
        const ended = touch.up.find((f) => f.id === state.pointerId);
        state.pointerId = null;
        released = true;
        if (ended) {
          pointer = ended;
          const endedInside = !ended.canceled && insideRect(ended.x, ended.y);
          tapped = endedInside;
          releasedOutside = !endedInside;
        } else {
          releasedOutside = true;
        }
      }
    }

    if (state.pointerId === null && !released) {
      const starter = touch.down.find((f) => insideRect(f.x, f.y));
      if (starter) {
        state.pointerId = starter.id;
        down = true;
        justDown = true;
        inside = true;
        pointer = starter;
      } else {
        // Same-frame fast tap (pointerdown + pointerup between two rAF frames)
        const fastTap = touch.up.find(
          (f) => f.justDown && !f.canceled && insideRect(f.startX, f.startY)
        );
        if (fastTap) {
          released = true;
          pointer = fastTap;
          const endedInside = insideRect(fastTap.x, fastTap.y);
          tapped = endedInside;
          releasedOutside = !endedInside;
        }
      }
    }

    return {
      id,
      x,
      y,
      w,
      h,
      down,
      justDown,
      inside,
      draggedOutside,
      released,
      tapped,
      releasedOutside,
      pointer,
    };
  }

  destroy() {
    if (this._destroyed) return;
    this._destroyed = true;
    this._detachInput();
    this._unlockContainer();
    this._pointers.clear();
    this._released.length = 0;
    this._regions.clear();
    if (this.canvas && this.canvas.parentNode) {
      this.canvas.parentNode.removeChild(this.canvas);
    }
    this.ctx = null;
    this.canvas = null;
    this.el = null;
  }

  _lockContainer() {
    const el = this.el;
    if (!el || !el.style) return;
    const props = [
      'userSelect',
      'webkitUserSelect',
      'webkitTouchCallout',
      'webkitTapHighlightColor',
      'touchAction',
      'overscrollBehavior',
      'overflowX',
      'overflowY',
    ];
    const saved = {};
    for (const k of props) {
      saved[k] = el.style[k] ?? '';
    }
    this._savedElStyles = saved;

    el.style.userSelect = 'none';
    el.style.webkitUserSelect = 'none';
    el.style.webkitTouchCallout = 'none';
    el.style.webkitTapHighlightColor = 'transparent';
    el.style.touchAction = 'none';
    el.style.overscrollBehavior = 'none';
    el.style.overflowX = 'hidden';
    el.style.overflowY = 'hidden';
    el.scrollTop = 0;
    el.scrollLeft = 0;

    const prevent = (ev) => {
      if (typeof ev.preventDefault === 'function') ev.preventDefault();
    };
    this._listen(el, 'selectstart', prevent);
    this._listen(el, 'contextmenu', prevent);
    this._listen(el, 'gesturestart', prevent, { passive: false });
    this._listen(el, 'gesturechange', prevent, { passive: false });
  }

  _unlockContainer() {
    if (!this._savedElStyles || !this.el || !this.el.style) return;
    for (const [k, v] of Object.entries(this._savedElStyles)) {
      this.el.style[k] = v;
    }
    this._savedElStyles = null;
  }

  _nextFreeSlot() {
    const used = new Set();
    for (const p of this._pointers.values()) {
      used.add(p.slot);
    }
    let slot = 0;
    while (used.has(slot)) slot += 1;
    return slot;
  }

  _toLogical(ev) {
    const rect = this.canvas && typeof this.canvas.getBoundingClientRect === 'function'
      ? this.canvas.getBoundingClientRect()
      : { left: 0, top: 0, width: this.cssWidth || 1, height: this.cssHeight || 1 };
    const rw = rect.width || this.cssWidth || 1;
    const rh = rect.height || this.cssHeight || 1;
    const lw = this.logicalWidth || rw;
    const lh = this.logicalHeight || rh;
    return {
      x: (((ev.clientX ?? 0) - rect.left) / rw) * lw,
      y: (((ev.clientY ?? 0) - rect.top) / rh) * lh,
    };
  }

  _listen(target, type, fn, opts) {
    if (!target || typeof target.addEventListener !== 'function') return;
    target.addEventListener(type, fn, opts);
    this._boundEvents.push({ target, type, fn, opts });
  }

  _attachInput() {
    const c = this.canvas;
    if (!c) return;

    const onDown = (ev) => {
      if (this._destroyed) return;
      if (ev.pointerType === 'mouse') {
        const okBtn = ev.button === 0 || (this.allowSecondaryButton && ev.button === 2);
        if (!okBtn) return;
      }
      if (typeof ev.preventDefault === 'function') ev.preventDefault();

      const id = ev.pointerId ?? 0;
      const pos = this._toLogical(ev);
      const nowMs = getNowMs();
      const existing = this._pointers.get(id);
      const slot = existing ? existing.slot : this._nextFreeSlot();

      this._pointers.set(id, {
        id,
        slot,
        type: ev.pointerType || 'touch',
        button: ev.button ?? 0,
        shiftKey: Boolean(ev.shiftKey),
        x: pos.x,
        y: pos.y,
        prevX: pos.x,
        prevY: pos.y,
        startX: pos.x,
        startY: pos.y,
        downMs: nowMs,
        justDown: true,
      });

      if (ev.pointerType === 'mouse' && typeof c.setPointerCapture === 'function') {
        try {
          c.setPointerCapture(id);
        } catch (_) {}
      }
    };

    const onMove = (ev) => {
      if (this._destroyed) return;
      const id = ev.pointerId ?? 0;
      const p = this._pointers.get(id);
      if (!p) return;
      if (typeof ev.preventDefault === 'function') ev.preventDefault();
      const pos = this._toLogical(ev);
      p.x = pos.x;
      p.y = pos.y;
      if (typeof ev.shiftKey === 'boolean') p.shiftKey = ev.shiftKey;
    };

    const finishPointer = (ev, isCancel) => {
      if (this._destroyed) return;
      const id = ev.pointerId ?? 0;
      const p = this._pointers.get(id);
      if (!p) return;
      const pos = this._toLogical(ev);
      p.x = pos.x;
      p.y = pos.y;
      const nowMs = getNowMs();
      this._pointers.delete(id);
      this._released.push({
        id: p.id,
        slot: p.slot,
        index: p.slot,
        type: p.type,
        button: p.button ?? 0,
        shiftKey: Boolean(p.shiftKey),
        x: p.x,
        y: p.y,
        startX: p.startX,
        startY: p.startY,
        dx: p.x - p.prevX,
        dy: p.y - p.prevY,
        downTime: Math.max(0, (nowMs - p.downMs) / 1000),
        justDown: p.justDown,
        canceled: Boolean(isCancel),
      });
    };

    const flushAll = () => {
      if (this._destroyed || this._pointers.size === 0) return;
      const nowMs = getNowMs();
      for (const p of this._pointers.values()) {
        this._released.push({
          id: p.id,
          slot: p.slot,
          index: p.slot,
          type: p.type,
          button: p.button ?? 0,
          shiftKey: Boolean(p.shiftKey),
          x: p.x,
          y: p.y,
          startX: p.startX,
          startY: p.startY,
          dx: p.x - p.prevX,
          dy: p.y - p.prevY,
          downTime: Math.max(0, (nowMs - p.downMs) / 1000),
          justDown: p.justDown,
          canceled: true,
        });
      }
      this._pointers.clear();
    };

    const onUp = (ev) => finishPointer(ev, false);
    const onCancel = (ev) => finishPointer(ev, true);
    const onLostCapture = (ev) => {
      if (ev.pointerType === 'mouse') finishPointer(ev, true);
    };
    const onVisibilityChange = () => {
      if (typeof document !== 'undefined' && document.hidden) flushAll();
    };
    const onWheel = (ev) => {
      if (this._destroyed) return;
      if (typeof ev.preventDefault === 'function') ev.preventDefault();
      if (typeof ev.stopPropagation === 'function') ev.stopPropagation();
      let dy = ev.deltaY ?? 0;
      if (ev.deltaMode === 1) dy *= 16;
      else if (ev.deltaMode === 2) dy *= 400;
      this._wheelY += dy;
    };
    const blockEvent = (ev) => {
      if (typeof ev.preventDefault === 'function') ev.preventDefault();
      if (typeof ev.stopPropagation === 'function') ev.stopPropagation();
    };
    const onWindowTouchMove = (ev) => {
      if (this._pointers.size > 0) blockEvent(ev);
    };

    this._listen(c, 'pointerdown', onDown, { passive: false });
    this._listen(c, 'pointermove', onMove, { passive: false });
    this._listen(c, 'pointerup', onUp, { passive: false });
    this._listen(c, 'pointercancel', onCancel, { passive: false });
    this._listen(c, 'lostpointercapture', onLostCapture);
    this._listen(c, 'wheel', onWheel, { passive: false, capture: true });

    // Capture-phase + stopPropagation + preventDefault signals Android WebView to call
    // requestDisallowInterceptTouchEvent(true) so parent scrollers/pinch-zoom don't
    // cancel remaining active fingers when lifting one finger of a multi-touch gesture.
    const passiveBlocked = [
      'touchstart',
      'touchmove',
      'touchend',
      'touchcancel',
      'gesturestart',
      'gesturechange',
      'gestureend',
    ];
    for (const evt of passiveBlocked) {
      this._listen(c, evt, blockEvent, { passive: false, capture: true });
    }
    for (const evt of ['contextmenu', 'dblclick', 'selectstart', 'dragstart']) {
      this._listen(c, evt, blockEvent, { capture: true });
    }

    if (typeof window !== 'undefined') {
      this._listen(window, 'pointermove', onMove, { passive: false });
      this._listen(window, 'pointerrawupdate', onMove, { passive: false });
      this._listen(window, 'pointerup', onUp, { passive: false });
      this._listen(window, 'pointercancel', onCancel, { passive: false });
      this._listen(window, 'touchmove', onWindowTouchMove, { passive: false, capture: true });
      this._listen(window, 'blur', flushAll);
    }
    if (typeof document !== 'undefined') {
      this._listen(document, 'visibilitychange', onVisibilityChange);
    }
  }

  _detachInput() {
    for (const { target, type, fn, opts } of this._boundEvents) {
      if (target && typeof target.removeEventListener === 'function') {
        target.removeEventListener(type, fn, opts);
      }
    }
    this._boundEvents.length = 0;
  }
}
