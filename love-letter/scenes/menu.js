import { createStage } from './stage.js';
import { loadCurrentGame, loadStats, formatRecord } from '../preferences.js';
import { MoodA } from '../mood-a.js';

export class MenuScene {
  constructor(ctx) {
    this.ctx = ctx;
    this._destroyed = false;
    this.mood = (ctx.pulsar && ctx.pulsar.mood) || new MoodA();
    this._input = this.mood.createInput();
    this._recordText = formatRecord(loadStats(ctx.pulsar).combined);

    const current = loadCurrentGame(ctx.pulsar);
    const canContinue = Boolean(current && current.core && current.core.phase !== 'game_over');

    const defs = [];
    if (canContinue) {
      defs.push({ id: 'continue', label: 'Continue', variant: 'primary', action: () => ctx.pulsar.goto('game') });
    }
    defs.push(
      { id: 'play', label: 'Play', variant: !canContinue ? 'primary' : 'secondary', action: () => ctx.pulsar.goto('setup') },
      { id: 'settings', label: 'Settings', variant: 'secondary', action: () => ctx.pulsar.goto('settings') },
      { id: 'title', label: 'Mood Board', variant: 'secondary', action: () => ctx.pulsar.goto('main') },
    );

    const btnW = 360;
    const btnH = 84;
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

    const targets = {};
    for (const b of this._buttons) {
      targets[b.id] = { x: b.x, y: b.y, w: b.w, h: b.h };
    }
    this._input.setTargets(targets);

    const bg = this.mood.palette.bg;
    this.stage = createStage(ctx, {
      fill: bg,
      border: bg,
      label: '',
      onDraw: (g) => this._draw(g),
    });

    if (document.fonts && document.fonts.ready) {
      document.fonts.ready.then(() => {
        if (!this._destroyed) this.stage.requestDraw();
      });
    }

    const canvas = this.stage.canvas;
    this._onPointerDown = (e) => {
      const pt = this._toLogical(e.clientX, e.clientY);
      if (this._input.onDown(pt.x, pt.y, e.pointerId)) {
        this.stage.requestDraw();
      }
    };
    this._onPointerMove = (e) => {
      const pt = this._toLogical(e.clientX, e.clientY);
      if (this._input.onMove(pt.x, pt.y, e.pointerId)) {
        this.stage.requestDraw();
      }
    };
    this._onPointerUp = (e) => {
      const pt = this._toLogical(e.clientX, e.clientY);
      const { changed, activated } = this._input.onUp(pt.x, pt.y, e.pointerId);
      if (!changed) return;
      this.stage.requestDraw();
      const hit = this._buttons.find((b) => b.id === activated);
      if (hit) hit.action();
    };
    this._onPointerCancel = (e) => {
      if (this._input.onCancel(e.pointerId)) {
        this.stage.requestDraw();
      }
    };

    canvas.addEventListener('pointerdown', this._onPointerDown);
    window.addEventListener('pointermove', this._onPointerMove);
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
    const mood = this.mood;
    mood.drawHeaderBar(g, 0, 0, 800, 78, {
      title: 'Love Letter',
      showBack: false,
      showMenu: false,
    });

    // Upper-left combined record card
    {
      const p = mood.palette;
      const cardX = 32;
      const cardY = 108;
      const cardW = 248;
      const cardH = 88;
      mood.drawFloatingBox(g, cardX, cardY, cardW, cardH, { flourish: mood.flourish });
      mood.drawLabel(g, cardX + 18, cardY + 30, 'Record', { color: p.border, size: 15 });
      g.save();
      g.fillStyle = p.dark;
      g.font = `700 30px ${p.fontDisplay}`;
      g.textAlign = 'left';
      g.textBaseline = 'middle';
      g.fillText(this._recordText, cardX + 18, cardY + 58);
      g.restore();
    }

    if (this._buttons.length > 0) {
      const first = this._buttons[0];
      const last = this._buttons[this._buttons.length - 1];
      const padX = 48;
      const padTop = 44;
      const padBot = 52;
      mood.drawFloatingBox(
        g,
        first.x - padX,
        first.y - padTop,
        first.w + padX * 2,
        last.y + last.h - first.y + padTop + padBot,
        { flourish: mood.flourish }
      );
    }

    for (const b of this._buttons) {
      mood.drawLargeButton(g, b.x, b.y, b.w, b.h, {
        label: b.label,
        variant: b.variant,
        touchState: this._input.getState(b.id),
      });
    }

    return false;
  }

  destroy() {
    this._destroyed = true;
    const canvas = this.stage.canvas;
    canvas.removeEventListener('pointerdown', this._onPointerDown);
    window.removeEventListener('pointermove', this._onPointerMove);
    window.removeEventListener('pointerup', this._onPointerUp);
    window.removeEventListener('pointercancel', this._onPointerCancel);
    this.stage.destroy();
  }
}
