import { Quasar } from '../../quasar/index.js';

const CRAYON_COLORS = [
  { fill: '#ef4444', ink: '#ffffff' }, // 0: red
  { fill: '#f97316', ink: '#ffffff' }, // 1: orange
  { fill: '#eab308', ink: '#111827' }, // 2: yellow
  { fill: '#22c55e', ink: '#ffffff' }, // 3: green
  { fill: '#06b6d4', ink: '#ffffff' }, // 4: cyan
  { fill: '#4f46e5', ink: '#ffffff' }, // 5: indigo
  { fill: '#8b5cf6', ink: '#ffffff' }, // 6: violet
  { fill: '#ec4899', ink: '#ffffff' }, // 7: pink
  { fill: '#92400e', ink: '#ffffff' }, // 8: brown
  { fill: '#475569', ink: '#ffffff' }, // 9: slate
];

function drawCanvasButton(g, btn, label) {
  const { x, y, w, h, down, inside, draggedOutside } = btn;
  const r = 16;

  g.beginPath();
  if (typeof g.roundRect === 'function') {
    g.roundRect(x, y, w, h, r);
  } else {
    g.rect(x, y, w, h);
  }

  if (down && inside) {
    g.fillStyle = '#dbeafe';
  } else if (draggedOutside) {
    g.fillStyle = 'rgba(255, 255, 255, 0.55)';
  } else {
    g.fillStyle = '#ffffff';
  }
  g.fill();

  g.strokeStyle = draggedOutside ? '#6b7280' : '#111827';
  g.lineWidth = down && inside ? 5 : 3.5;
  g.stroke();

  g.fillStyle = draggedOutside ? '#4b5563' : '#111827';
  g.font = '700 30px system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText(label, x + w / 2, y + h / 2 + (down && inside ? 2 : 0));
}

export class CandyScene {
  constructor(ctx) {
    this.ctx = ctx;
    const isApp = ctx.pulsar.mode === 'app';

    this.q = new Quasar(ctx.el, {
      context: '2d',
      shortEdge: 800,
      interactive: isApp,
    });
  }

  draw(dt, time) {
    const touch = this.q.frame();

    const g = this.q.ctx;
    if (!g) return;

    const w = this.q.logicalWidth;
    const h = this.q.logicalHeight;
    const aspect = this.q.cssWidth / Math.max(1, this.q.cssHeight);
    const pad = 28;

    // Evaluate canvas-backed Quasar touch buttons in full-app mode
    let backBtn = null;
    let menuBtn = null;
    if (this.ctx.pulsar.mode === 'app') {
      const btnW = 148;
      const btnH = 74;
      backBtn = this.q.rect('back', w - pad - btnW, pad, btnW, btnH, touch);
      if (backBtn.tapped) {
        this.ctx.pulsar.back();
        return;
      }

      if (this.ctx.pulsar.previousName && this.ctx.pulsar.previousName !== this.ctx.pulsar.root) {
        menuBtn = this.q.rect('menu', w - pad - btnW * 2 - 16, pad, btnW, btnH, touch);
        if (menuBtn.tapped) {
          this.ctx.pulsar.home();
          return;
        }
      }
    }

    // Pale chartreuse background
    g.fillStyle = '#e9f7a8';
    g.fillRect(0, 0, w, h);

    // Draw touch circles + black anchor lines underneath text
    for (const f of touch.fingers) {
      const swatch = CRAYON_COLORS[f.slot % CRAYON_COLORS.length];

      g.strokeStyle = '#111827';
      g.lineWidth = 4;
      g.beginPath();
      g.moveTo(f.startX, f.startY);
      g.lineTo(f.x, f.y);
      g.stroke();

      g.fillStyle = '#111827';
      g.beginPath();
      g.arc(f.startX, f.startY, 9, 0, Math.PI * 2);
      g.fill();

      g.fillStyle = swatch.fill;
      g.beginPath();
      g.arc(f.x, f.y, 124, 0, Math.PI * 2);
      g.fill();

      g.strokeStyle = '#111827';
      g.lineWidth = 4;
      g.stroke();

      g.fillStyle = swatch.ink;
      g.font = '700 34px system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif';
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.fillText(String(f.index), f.x, f.y);
    }

    // Draw canvas-backed Back / Menu buttons
    if (backBtn) drawCanvasButton(g, backBtn, 'Back');
    if (menuBtn) drawCanvasButton(g, menuBtn, 'Menu');

    // Draw HUD text on top
    const lineGap = 46;

    g.fillStyle = '#111827';
    g.textBaseline = 'top';
    g.textAlign = 'left';

    g.font = '700 42px system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif';
    g.fillText('Candy', pad, pad);

    g.fillStyle = '#374151';
    g.font = '500 30px system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif';
    g.fillText('Pulsar, Quasar, Canvas, Touch', pad, pad + lineGap * 1.05);

    g.fillStyle = '#111827';
    g.font = '32px ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace';
    g.fillText(`css: ${this.q.cssWidth} × ${this.q.cssHeight}`, pad, pad + lineGap * 2.1);
    g.fillText(
      `buf: ${this.q.width} × ${this.q.height} (${this.q.dpr.toFixed(2)}x)`,
      pad,
      pad + lineGap * 3.1
    );
    g.fillText(`log: ${Math.round(w)} × ${Math.round(h)}`, pad, pad + lineGap * 4.1);
    g.fillText(`aspect: ${aspect.toFixed(2)}`, pad, pad + lineGap * 5.1);
    g.fillText(`dt: ${dt.toFixed(4)}  time: ${time.toFixed(3)}`, pad, pad + lineGap * 6.1);
    g.fillText(`touches: ${touch.count}`, pad, pad + lineGap * 7.1);

    let rowY = pad + lineGap * 8.1;
    const boxSize = 36;
    for (const f of touch.fingers) {
      const swatch = CRAYON_COLORS[f.slot % CRAYON_COLORS.length];

      g.fillStyle = swatch.fill;
      g.fillRect(pad, rowY - 2, boxSize, boxSize);
      g.strokeStyle = '#111827';
      g.lineWidth = 2.5;
      g.strokeRect(pad, rowY - 2, boxSize, boxSize);

      g.fillStyle = swatch.ink;
      g.font = '700 24px system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif';
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.fillText(String(f.index), pad + boxSize / 2, rowY - 2 + boxSize / 2);

      g.fillStyle = '#111827';
      g.font = '32px ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace';
      g.textAlign = 'left';
      g.textBaseline = 'top';
      g.fillText(
        `(${Math.round(f.x)}, ${Math.round(f.y)}) ${f.downTime.toFixed(2)}s`,
        pad + boxSize + 12,
        rowY
      );
      rowY += lineGap * 0.95;
    }
  }

  destroy() {
    if (this.q) {
      this.q.destroy();
      this.q = null;
    }
  }
}
