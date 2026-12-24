import { Pulsar } from '../pulsar/index.js';

const MENU_TILES = [
  { target: 'scene1', label: 'Scene 1', accent: '#3b82f6', speed: 1.6 },
  { target: 'scene2', label: 'Scene 2', accent: '#10b981', speed: 2.2 },
];

export class TilePreviewScene {
  constructor(ctx) {
    this.ctx = ctx;
    this.speed = ctx.config?.speed ?? 1.8;
    const accent = ctx.config?.accent ?? '#93c5fd';

    const wrap = document.createElement('div');
    wrap.className = 'pd-preview';

    this.ring = document.createElement('div');
    this.ring.className = 'pd-preview-ring';
    this.ring.style.borderColor = accent;

    this.meta = document.createElement('div');
    this.meta.className = 'pd-preview-meta';
    this.meta.textContent = '0.0s';

    wrap.append(this.ring, this.meta);
    ctx.el.appendChild(wrap);
  }

  draw(_dt, time) {
    const wave = 0.5 + 0.5 * Math.sin(time * this.speed);
    const scale = 0.72 + wave * 0.42;
    const opacity = 0.22 + wave * 0.48;
    this.ring.style.transform = `translate(-50%, -50%) scale(${scale.toFixed(3)})`;
    this.ring.style.opacity = opacity.toFixed(3);
    this.meta.textContent = `${time.toFixed(1)}s`;
  }
}

export class MenuScene {
  constructor(ctx) {
    this.ctx = ctx;
    this.children = [];

    const page = document.createElement('div');
    page.className = 'pd-page';

    const header = document.createElement('div');
    header.className = 'pd-header';
    header.textContent = 'Pulsar Demo';

    const scroll = document.createElement('div');
    scroll.className = 'pd-scroll';

    const grid = document.createElement('div');
    grid.className = 'pd-grid';

    for (const item of MENU_TILES) {
      const tile = document.createElement('div');
      tile.className = 'pd-tile';

      const stage = document.createElement('div');
      stage.className = 'pd-tile-stage';
      stage.setAttribute('aria-hidden', 'true');

      const overlay = document.createElement('button');
      overlay.type = 'button';
      overlay.className = 'pd-tile-overlay';
      overlay.textContent = item.label;
      overlay.addEventListener('click', () => {
        ctx.pulsar.goto(item.target);
      });

      tile.append(stage, overlay);
      grid.appendChild(tile);

      // Each tile runs its own embedded Pulsar driven by the outer Pulsar's rAF
      const child = new Pulsar({
        el: stage,
        root: 'preview',
        router: false,
        externalRaf: true,
      });
      child.register('preview', TilePreviewScene, {
        config: { accent: item.accent, speed: item.speed },
      });
      child.start();
      this.children.push(child);
    }

    scroll.appendChild(grid);
    page.append(header, scroll);
    ctx.el.appendChild(page);
  }

  draw(dt) {
    for (const child of this.children) {
      child.step(dt);
    }
  }

  destroy() {
    for (const child of this.children) {
      child.destroy();
    }
    this.children = [];
  }
}

function buildScreen(ctx, { title, backTarget = null, extraButtons = [] }) {
  const screen = document.createElement('div');
  screen.className = 'pd-screen';

  const heading = document.createElement('h1');
  heading.className = 'pd-screen-title';
  heading.textContent = title;

  const actions = document.createElement('div');
  actions.className = 'pd-actions';

  const backBtn = document.createElement('button');
  backBtn.type = 'button';
  backBtn.className = 'pd-btn';
  backBtn.textContent = 'Back';
  backBtn.addEventListener('click', () => {
    if (backTarget) {
      ctx.pulsar.goto(backTarget);
    } else {
      ctx.pulsar.home();
    }
  });
  actions.appendChild(backBtn);

  for (const btnSpec of extraButtons) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'pd-btn';
    btn.textContent = btnSpec.label;
    btn.addEventListener('click', () => {
      ctx.pulsar.goto(btnSpec.target);
    });
    actions.appendChild(btn);
  }

  screen.append(heading, actions);
  ctx.el.appendChild(screen);
}

export class Scene1 {
  constructor(ctx) {
    buildScreen(ctx, {
      title: 'Scene 1',
      extraButtons: [
        { label: 'Go to 1A', target: 'scene1a' },
        { label: 'Go to 1B', target: 'scene1b' },
      ],
    });
  }
}

export class Scene2 {
  constructor(ctx) {
    buildScreen(ctx, {
      title: 'Scene 2',
    });
  }
}

export class Scene1A {
  constructor(ctx) {
    buildScreen(ctx, {
      title: 'Scene 1A',
      backTarget: 'scene1',
    });
  }
}

export class Scene1B {
  constructor(ctx) {
    buildScreen(ctx, {
      title: 'Scene 1B',
      backTarget: 'scene1',
    });
  }
}
