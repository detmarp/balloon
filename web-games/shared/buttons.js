import { roundRect, hitTest } from '../core/ui.js';

// Reusable canvas button with release-to-fire, drag-away cancel, highlight,
// doubled border on press, subtle text lift, and lower-right drop shadow.
export class CanvasButton {
  constructor(opts = {}) {
    this.id = opts.id ?? '';
    this.label = opts.label ?? '';
    this.x = opts.x ?? 0;
    this.y = opts.y ?? 0;
    this.w = opts.w ?? 120;
    this.h = opts.h ?? 44;
    this.radius = opts.radius ?? this.h / 2;
    this.borderWidth = opts.borderWidth ?? 2;
    this.font = opts.font ?? '700 16px system-ui, -apple-system, sans-serif';
    this.onClick = opts.onClick ?? null;
    this.disabled = !!opts.disabled;

    // Optional style overrides
    this.fill = opts.fill ?? null;
    this.pressedFill = opts.pressedFill ?? null;
    this.stroke = opts.stroke ?? null;
    this.pressedStroke = opts.pressedStroke ?? null;
    this.textColor = opts.textColor ?? null;

    this.pointerId = null;
    this.pressed = false;
    this.cancelled = false;
    this.hitPad = opts.hitPad ?? 4;
  }

  contains(x, y) {
    const pad = this.hitPad;
    if (pad <= 0) return hitTest(this, x, y);
    return hitTest(
      { x: this.x - pad, y: this.y - pad, w: this.w + pad * 2, h: this.h + pad * 2 },
      x,
      y
    );
  }

  draw(ctx, palette) {
    const p = palette || {};
    const isPressed = this.pressed && !this.cancelled && !this.disabled;
    const rgba = (k, a, fallback) => (typeof p.rgba === 'function' ? p.rgba(k, a) : fallback);

    ctx.save();

    // Lower-right drop shadow (tightens slightly when pressed)
    const sx = isPressed ? 1 : 3;
    const sy = isPressed ? 1.5 : 4;
    roundRect(ctx, this.x + sx, this.y + sy, this.w, this.h, this.radius);
    ctx.fillStyle = isPressed ? 'rgba(0, 0, 0, 0.24)' : 'rgba(0, 0, 0, 0.36)';
    ctx.fill();

    // Main button body
    roundRect(ctx, this.x, this.y, this.w, this.h, this.radius);
    if (this.disabled) {
      ctx.fillStyle = 'rgba(0, 0, 0, 0.16)';
    } else if (isPressed) {
      ctx.fillStyle = this.pressedFill ?? 'rgba(255, 255, 255, 0.22)';
    } else {
      ctx.fillStyle = this.fill ?? 'rgba(0, 0, 0, 0.36)';
    }
    ctx.fill();

    // Subtle crisp border — doubles in width while pressed
    ctx.lineWidth = isPressed ? this.borderWidth * 2 : this.borderWidth;
    if (this.disabled) {
      ctx.strokeStyle = rgba('bright', 0.12, 'rgba(255, 255, 255, 0.12)');
    } else if (isPressed) {
      ctx.strokeStyle = this.pressedStroke ?? rgba('bright', 0.85, 'rgba(255, 255, 255, 0.85)');
    } else {
      ctx.strokeStyle = this.stroke ?? rgba('bright', 0.28, 'rgba(255, 255, 255, 0.28)');
    }
    ctx.stroke();

    // Label lifted up slightly when pressed
    const textLift = isPressed ? -1.5 : 0;
    ctx.fillStyle = this.disabled
      ? rgba('bright', 0.35, 'rgba(255, 255, 255, 0.35)')
      : (this.textColor ?? p.bright ?? '#F8FAFC');
    ctx.font = this.font;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(this.label, this.x + this.w / 2, this.y + this.h / 2 + 1 + textLift);

    ctx.restore();
  }
}

// Manages release-to-fire and drag-away cancel across a set of CanvasButtons.
export class CanvasButtonGroup {
  constructor(buttons = []) {
    this.buttons = buttons.map((b) => (b instanceof CanvasButton ? b : new CanvasButton(b)));
    this.activePointers = new Set();
    this.ownedPointers = new Set();
  }

  // Updates button states from active touches.
  // Returns { fired: string[], unclaimedNew: touch[] } so other handlers skip button touches.
  handleInput(touches = []) {
    const currentIds = new Set();
    const newTouches = [];
    for (const t of touches) {
      currentIds.add(t.id);
      if (!this.activePointers.has(t.id)) {
        newTouches.push(t);
      }
      this.activePointers.add(t.id);
    }

    const unclaimedNew = [];
    for (const t of newTouches) {
      const hit = this.buttons.find((b) => !b.disabled && b.pointerId === null && b.contains(t.x, t.y));
      if (hit) {
        hit.pointerId = t.id;
        hit.pressed = true;
        hit.cancelled = false;
        this.ownedPointers.add(t.id);
      } else {
        unclaimedNew.push(t);
      }
    }

    const fired = [];
    for (const b of this.buttons) {
      if (b.pointerId === null) continue;
      const t = touches.find((pt) => pt.id === b.pointerId);
      if (t) {
        // Cancel immediately once the finger drags off the button
        if (!b.cancelled && !b.contains(t.x, t.y)) {
          b.cancelled = true;
          b.pressed = false;
        }
      } else {
        const shouldFire = !b.cancelled && !b.disabled;
        const pid = b.pointerId;
        b.pointerId = null;
        b.pressed = false;
        b.cancelled = false;
        this.ownedPointers.delete(pid);
        if (shouldFire) {
          fired.push(b.id);
          if (typeof b.onClick === 'function') b.onClick(b);
        }
      }
    }

    for (const id of Array.from(this.activePointers)) {
      if (!currentIds.has(id)) {
        this.activePointers.delete(id);
        this.ownedPointers.delete(id);
      }
    }

    return { fired, unclaimedNew };
  }

  draw(ctx, palette) {
    for (const b of this.buttons) {
      b.draw(ctx, palette);
    }
  }
}
