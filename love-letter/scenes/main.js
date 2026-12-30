import { createStage } from './stage.js';

export class MainScene {
  constructor(ctx) {
    this.ctx = ctx;
    this.stage = createStage(ctx, {
      fill: '#7f1d1d',
      border: '#f87171',
      label: 'Title (800 × 1067)',
    });

    const wrap = document.createElement('div');
    wrap.style.cssText = 'display:flex;flex-direction:column;align-items:center;justify-content:center;width:100%;height:100%;gap:calc(40 * var(--u));pointer-events:none;color:#f8fafc;';

    const title = document.createElement('h1');
    title.textContent = 'Love Letter';
    title.style.cssText = 'margin:0;font-size:calc(72 * var(--u));letter-spacing:0.04em;';

    const menuBtn = document.createElement('button');
    menuBtn.type = 'button';
    menuBtn.textContent = 'Menu';
    menuBtn.style.cssText = 'pointer-events:auto;min-width:calc(280 * var(--u));padding:calc(22 * var(--u)) calc(48 * var(--u));font-size:calc(30 * var(--u));cursor:pointer;';
    menuBtn.addEventListener('click', () => {
      ctx.pulsar.goto('menu');
    });

    wrap.append(title, menuBtn);
    this.stage.overlay.appendChild(wrap);
  }

  destroy() {
    this.stage.destroy();
  }
}
