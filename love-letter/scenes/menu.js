import { createStage } from './stage.js';

export class MenuScene {
  constructor(ctx) {
    this.ctx = ctx;
    this.stage = createStage(ctx, {
      fill: '#581c87',
      border: '#c084fc',
      label: 'Menu (800 × 1067)',
    });

    const wrap = document.createElement('div');
    wrap.style.cssText = 'display:flex;flex-direction:column;align-items:center;justify-content:center;width:100%;height:100%;gap:calc(28 * var(--u));pointer-events:none;color:#f8fafc;';

    const heading = document.createElement('h2');
    heading.textContent = 'Menu';
    heading.style.cssText = 'margin:0 0 calc(16 * var(--u)) 0;font-size:calc(52 * var(--u));';

    const makeBtn = (label, onClick) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.textContent = label;
      btn.style.cssText = 'pointer-events:auto;min-width:calc(300 * var(--u));padding:calc(20 * var(--u)) calc(40 * var(--u));font-size:calc(28 * var(--u));cursor:pointer;';
      btn.addEventListener('click', onClick);
      return btn;
    };

    const playBtn = makeBtn('Play', () => ctx.pulsar.goto('setup'));
    const settingsBtn = makeBtn('Settings', () => ctx.pulsar.goto('settings'));
    const titleBtn = makeBtn('Title', () => ctx.pulsar.goto('main'));

    wrap.append(heading, playBtn, settingsBtn, titleBtn);
    this.stage.overlay.appendChild(wrap);
  }

  destroy() {
    this.stage.destroy();
  }
}
