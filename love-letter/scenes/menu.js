import { createStage } from './stage.js';
import { loadCurrentGame } from '../preferences.js';

function roundRect(g, x, y, w, h, r) {
  const rr = Math.min(r, w / 2, h / 2);
  g.beginPath();
  g.moveTo(x + rr, y);
  g.lineTo(x + w - rr, y);
  g.quadraticCurveTo(x + w, y, x + w, y + rr);
  g.lineTo(x + w, y + h - rr);
  g.quadraticCurveTo(x + w, y + h, x + w - rr, y + h);
  g.lineTo(x + rr, y + h);
  g.quadraticCurveTo(x, y + h, x, y + h - rr);
  g.lineTo(x, y + rr);
  g.quadraticCurveTo(x, y, x + rr, y);
  g.closePath();
}

function pointInRect(px, py, r) {
  return px >= r.x && px <= r.x + r.w && py >= r.y && py <= r.y + r.h;
}

export class MenuScene {
  constructor(ctx) {
    this.ctx = ctx;
    this._pressedId = null;

    const current = loadCurrentGame(ctx.pulsar);
    const canContinue = Boolean(current && current.core && current.core.phase !== 'game_over');

    const defs = [];
    if (canContinue) {
      defs.push({ id: 'continue', label: 'Continue', primary: true, action: () => ctx.pulsar.goto('game') });
    }
    defs.push(
      { id: 'play', label: 'Play', primary: !canContinue, action: () => ctx.pulsar.goto('setup') },
      { id: 'settings', label: 'Settings', primary: false, action: () => ctx.pulsar.goto('settings') },
      { id: 'title', label: 'Mood Board', primary: false, action: () => ctx.pulsar.goto('main') },
    );

    const btnW = 340;
    const btnH = 78;
    const gap = 28;
    const totalH = defs.length * btnH + (defs.length - 1) * gap;
    const startY = Math.round(560 - totalH / 2);
    const startX = (800 - btnW) / 2;

    this._buttons = defs.map((def, i) => ({
      ...def,
      x: startX,
      y: startY + i * (btnH + gap),
      w: btnW,
      h: btnH,
    }));

    this.stage = createStage(ctx, {
      fill: '#581c87',
      border: '#c084fc',
      label: '',
      onDraw: (g) => this._draw(g),
    });

    const canvas = this.stage.canvas;
    this._onPointerDown = (e) => {
      const pt = this._toLogical(e.clientX, e.clientY);
      const hit = this._buttons.find((b) => pointInRect(pt.x, pt.y, b));
      if (hit) {
        this._pressedId = hit.id;
        this.stage.requestDraw();
      }
    };
    this._onPointerUp = (e) => {
      if (!this._pressedId) return;
      const pt = this._toLogical(e.clientX, e.clientY);
      const hit = this._buttons.find((b) => b.id === this._pressedId && pointInRect(pt.x, pt.y, b));
      this._pressedId = null;
      this.stage.requestDraw();
      if (hit) hit.action();
    };
    this._onPointerCancel = () => {
      if (this._pressedId) {
        this._pressedId = null;
        this.stage.requestDraw();
      }
    };

    canvas.addEventListener('pointerdown', this._onPointerDown);
    window.addEventListener('pointerup', this._onPointerUp);
    window.addEventListener('pointercancel', this._onPointerCancel);
    this.stage.requestDraw();
  }

  _toLogical(clientX, clientY) {
    const rect = this.stage.canvas.getBoundingClientRect();
    const { boxX, boxY, scale } = this.stage.getRect();
    return {
      x: (clientX - rect.left - boxX) / scale,
      y: (clientY - rect.top - boxY) / scale,
    };
  }

  _draw(g) {
    // Heading
    g.save();
    g.fillStyle = '#f8fafc';
    g.font = '800 60px system-ui, -apple-system, sans-serif';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText('Menu', 400, 260);
    g.restore();

    // Buttons
    for (const b of this._buttons) {
      const pressed = this._pressedId === b.id;
      const dy = pressed ? 3 : 0;

      g.save();
      roundRect(g, b.x, b.y + dy, b.w, b.h, 16);
      if (b.primary) {
        g.fillStyle = pressed ? '#14532d' : 'rgba(20, 83, 45, 0.94)';
        g.fill();
        g.lineWidth = 4;
        g.strokeStyle = '#4ade80';
      } else {
        g.fillStyle = pressed ? '#cbd5e1' : 'rgba(248, 250, 252, 0.94)';
        g.fill();
        g.lineWidth = 3;
        g.strokeStyle = '#e9d5ff';
      }
      g.stroke();

      g.fillStyle = b.primary ? '#f0fdf4' : '#0f172a';
      g.font = '700 32px system-ui, -apple-system, sans-serif';
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.fillText(b.label, b.x + b.w / 2, b.y + dy + b.h / 2 + 1);
      g.restore();
    }

    return false;
  }

  destroy() {
    const canvas = this.stage.canvas;
    canvas.removeEventListener('pointerdown', this._onPointerDown);
    window.removeEventListener('pointerup', this._onPointerUp);
    window.removeEventListener('pointercancel', this._onPointerCancel);
    this.stage.destroy();
  }
}
