import { Pulsar } from '../../pulsar/index.js';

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
    const tiles = registered.map((scene) => ({
      scene,
      label: scene.config?.label || scene.title || scene.name,
    }));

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

    this._destroyed = false;
    scroll.appendChild(grid);
    page.append(header, scroll);
    ctx.el.appendChild(page);

    scroll.scrollTop = scroll.scrollHeight;
    if (typeof requestAnimationFrame === 'function') {
      requestAnimationFrame(() => {
        if (!this._destroyed) {
          scroll.scrollTop = scroll.scrollHeight;
        }
      });
    }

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
      try {
        child.start();
        this.children.push(child);
      } catch (err) {
        if (typeof console !== 'undefined' && console.error) {
          console.error(`Tile "${scene.name}" failed to start:`, err);
        }
      }
    }
  }

  draw(dt) {
    for (const child of this.children) {
      try {
        child.step(dt);
      } catch (_) {}
    }
  }

  destroy() {
    this._destroyed = true;
    for (const child of this.children) {
      try {
        child.destroy();
      } catch (_) {}
    }
    this.children = [];
  }
}
