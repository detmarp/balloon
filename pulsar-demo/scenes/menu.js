import { Pulsar } from '../../pulsar/index.js';

const TILE_COUNT = 20;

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

    const registered = ctx.pulsar.listScenes({ includeRoot: false });
    const tiles = registered.length > 0
      ? Array.from({ length: TILE_COUNT }, (_, i) => {
          const scene = registered[i % registered.length];
          return {
            scene,
            label: scene.config?.label || scene.title || scene.name,
          };
        })
      : [];

    const pendingChildren = [];
    for (const item of tiles) {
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
        ctx.pulsar.goto(item.scene.name);
      });

      tile.append(stage, overlay);
      grid.appendChild(tile);
      pendingChildren.push({ stage, scene: item.scene });
    }

    scroll.appendChild(grid);
    page.append(header, scroll);
    ctx.el.appendChild(page);

    for (const { stage, scene } of pendingChildren) {
      // Each tile runs an actual instance of the registered scene in an embedded Pulsar
      const child = new Pulsar({
        el: stage,
        root: scene.name,
        router: false,
        externalRaf: true,
      });
      child.register(scene.name, scene.SceneClass, {
        config: scene.config,
      });
      child.start();
      this.children.push(child);
    }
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
