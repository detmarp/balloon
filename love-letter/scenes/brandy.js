import { Quasar } from '../../quasar/index.js';

export class BrandyScene {
  constructor(ctx) {
    this.ctx = ctx;
    const isApp = ctx.pulsar.mode === 'app';

    this.q = new Quasar(ctx.el, {
      context: '2d',
      shortEdge: 800,
      interactive: isApp,
    });

    this._hudEl = null;
    if (isApp) {
      const hud = document.createElement('div');
      hud.className = 'pd-canvas-hud';

      const backBtn = document.createElement('button');
      backBtn.type = 'button';
      backBtn.className = 'pd-etch-btn';
      backBtn.textContent = 'Back';
      backBtn.addEventListener('click', () => {
        ctx.pulsar.back();
      });
      hud.appendChild(backBtn);

      if (ctx.pulsar.previousName && ctx.pulsar.previousName !== ctx.pulsar.root) {
        const menuBtn = document.createElement('button');
        menuBtn.type = 'button';
        menuBtn.className = 'pd-etch-btn';
        menuBtn.textContent = 'Menu';
        menuBtn.addEventListener('click', () => {
          ctx.pulsar.home();
        });
        hud.appendChild(menuBtn);
      }

      ctx.el.appendChild(hud);
      this._hudEl = hud;
    }
  }

  draw(dt, time) {
    this.q.resize();

    const g = this.q.ctx;
    if (!g) return;

    const w = this.q.logicalWidth;
    const h = this.q.logicalHeight;
    const aspect = this.q.cssWidth / Math.max(1, this.q.cssHeight);

    // Pastel lemon background
    g.fillStyle = '#fff7ae';
    g.fillRect(0, 0, w, h);

    const pad = 28;
    const lineGap = 46;

    g.fillStyle = '#111827';
    g.textBaseline = 'top';
    g.textAlign = 'left';

    g.font = '700 42px system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif';
    g.fillText('Brandy', pad, pad);

    g.fillStyle = '#374151';
    g.font = '500 30px system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif';
    g.fillText('Pulsar, Quasar, Canvas', pad, pad + lineGap * 1.05);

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
  }

  destroy() {
    if (this.q) {
      this.q.destroy();
      this.q = null;
    }
    this._hudEl = null;
  }
}
