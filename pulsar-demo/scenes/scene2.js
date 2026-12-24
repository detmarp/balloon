export class Scene2 {
  constructor(ctx) {
    const wrap = document.createElement('div');
    wrap.className = 'pd-plain';

    const title = document.createElement('div');
    title.textContent = 'Scene 2';

    const tagline = document.createElement('div');
    tagline.className = 'pd-tagline';
    tagline.textContent = 'Pulsar, HTML';

    const backRow = document.createElement('div');
    const backBtn = document.createElement('button');
    backBtn.type = 'button';
    backBtn.textContent = 'Back';
    backBtn.addEventListener('click', () => {
      ctx.pulsar.back();
    });
    backRow.appendChild(backBtn);

    if (ctx.pulsar.previousName && ctx.pulsar.previousName !== ctx.pulsar.root) {
      const menuBtn = document.createElement('button');
      menuBtn.type = 'button';
      menuBtn.textContent = 'Menu';
      menuBtn.style.marginLeft = '8px';
      menuBtn.addEventListener('click', () => {
        ctx.pulsar.home();
      });
      backRow.appendChild(menuBtn);
    }

    this.readout = document.createElement('div');
    this.readout.className = 'pd-readout';

    wrap.append(title, tagline, backRow, this.readout);
    ctx.el.appendChild(wrap);
  }

  draw(dt, time) {
    this.readout.textContent = `dt: ${dt.toFixed(4)}  time: ${time.toFixed(3)}`;
  }
}
