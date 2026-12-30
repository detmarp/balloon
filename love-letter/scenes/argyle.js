export class ArgyleScene {
  constructor(ctx) {
    this.ctx = ctx;
    this._lastText = '';

    const wrap = document.createElement('div');
    wrap.className = 'pd-plain pd-argyle';

    const title = document.createElement('div');
    title.textContent = 'Argyle';

    const tagline = document.createElement('div');
    tagline.className = 'pd-tagline';
    tagline.textContent = 'Pulsar, HTML, Size';

    const backRow = document.createElement('div');
    const backBtn = document.createElement('button');
    backBtn.type = 'button';
    backBtn.className = 'pd-etch-btn';
    backBtn.textContent = 'Back';
    backBtn.addEventListener('click', () => {
      ctx.pulsar.back();
    });
    backRow.appendChild(backBtn);

    if (ctx.pulsar.previousName && ctx.pulsar.previousName !== ctx.pulsar.root) {
      const menuBtn = document.createElement('button');
      menuBtn.type = 'button';
      menuBtn.className = 'pd-etch-btn';
      menuBtn.textContent = 'Menu';
      menuBtn.style.marginLeft = '8px';
      menuBtn.addEventListener('click', () => {
        ctx.pulsar.home();
      });
      backRow.appendChild(menuBtn);
    }

    this.sizeLine = document.createElement('div');
    this.sizeLine.className = 'pd-readout';

    this.physLine = document.createElement('div');
    this.physLine.className = 'pd-readout';

    this.timeLine = document.createElement('div');
    this.timeLine.className = 'pd-readout';

    wrap.append(title, tagline, backRow, this.sizeLine, this.physLine, this.timeLine);
    ctx.el.appendChild(wrap);
  }

  draw(dt, time) {
    const el = this.ctx.el;
    const rect = typeof el.getBoundingClientRect === 'function'
      ? el.getBoundingClientRect()
      : { width: el.clientWidth || 0, height: el.clientHeight || 0 };
    const w = Math.round(rect.width);
    const h = Math.round(rect.height);
    const dpr = typeof window !== 'undefined' && window.devicePixelRatio ? window.devicePixelRatio : 1;
    const pw = Math.round(w * dpr);
    const ph = Math.round(h * dpr);
    const key = `${w}x${h}@${dpr}`;
    if (key !== this._lastText) {
      this._lastText = key;
      this.sizeLine.textContent = `${w} × ${h} px`;
      this.physLine.textContent = `${pw} × ${ph} dev (${dpr.toFixed(2)}x)`;
    }
    this.timeLine.textContent = `dt: ${dt.toFixed(4)}  time: ${time.toFixed(3)}`;
  }
}
