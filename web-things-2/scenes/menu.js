import { Pulsar } from '../../pulsar/index.js';

let menuLastScrollTop = null;

const MENU_PENT = (cx, cy, r, rot) => Array.from({ length: 5 }, (_, k) => {
  const a = ((rot + 72 * k) * Math.PI) / 180;
  return `${(cx + r * Math.cos(a)).toFixed(1)},${(cy + r * Math.sin(a)).toFixed(1)}`;
}).join(' ');

function menuBallIcon() {
  let patches = '';
  let seams = '';
  for (let k = 0; k < 5; k++) {
    const a = ((-90 + 72 * k) * Math.PI) / 180;
    const x1 = 50 + 13 * Math.cos(a);
    const y1 = 50 + 13 * Math.sin(a);
    const x2 = 50 + 27 * Math.cos(a);
    const y2 = 50 + 27 * Math.sin(a);
    seams += `<line x1="${x1.toFixed(1)}" y1="${y1.toFixed(1)}" x2="${x2.toFixed(1)}" y2="${y2.toFixed(1)}"/>`;
    patches += `<polygon points="${MENU_PENT(50 + 42 * Math.cos(a), 50 + 42 * Math.sin(a), 15, -90 + 72 * k + 36)}"/>`;
  }
  return `<svg viewBox="0 0 100 100" class="pd-icon"><defs><clipPath id="pdBallClip"><circle cx="50" cy="50" r="36"/></clipPath></defs>
    <circle cx="50" cy="50" r="36" fill="#fff" stroke="#1f2937" stroke-width="3"/>
    <g clip-path="url(#pdBallClip)" fill="#1f2937" stroke="#1f2937" stroke-width="2.5" stroke-linejoin="round">
      <polygon points="${MENU_PENT(50, 50, 13, -90)}"/>${patches}</g>
    <g stroke="#1f2937" stroke-width="2.5" stroke-linecap="round">${seams}</g></svg>`;
}

const MENU_ICONS = {
  etch: () => `<svg viewBox="0 0 100 100" class="pd-icon">
    <polygon points="50,18 82,34 50,50 18,34" fill="#a9bccd"/>
    <polygon points="18,34 50,50 50,84 18,68" fill="#6f8397"/>
    <polygon points="82,34 50,50 50,84 82,68" fill="#4d6074"/></svg>`,
  facet: menuBallIcon,
  gable: () => `<svg viewBox="0 0 100 100" class="pd-icon">
    <rect x="43" y="9" width="14" height="6" rx="2" fill="#f5c518"/>
    <rect x="30" y="14" width="40" height="28" rx="7" fill="#f5c518"/>
    <circle cx="42" cy="28" r="2.6" fill="#1f2937"/><circle cx="58" cy="28" r="2.6" fill="#1f2937"/>
    <path d="M41 35 Q50 41 59 35" stroke="#1f2937" stroke-width="2" fill="none" stroke-linecap="round"/>
    <rect x="28" y="44" width="44" height="26" rx="4" fill="#dc2626"/>
    <rect x="14" y="46" width="13" height="24" rx="6" fill="#dc2626"/><rect x="73" y="46" width="13" height="24" rx="6" fill="#dc2626"/>
    <circle cx="20" cy="73" r="6" fill="#f5c518"/><circle cx="80" cy="73" r="6" fill="#f5c518"/>
    <rect x="29" y="70" width="42" height="9" fill="#2563eb"/>
    <rect x="29" y="79" width="19" height="14" rx="2" fill="#2563eb"/><rect x="52" y="79" width="19" height="14" rx="2" fill="#2563eb"/></svg>`,
  haven: () => `<svg viewBox="0 0 100 100" class="pd-icon">
    <rect x="4" y="76" width="92" height="5" rx="2.5" fill="#86b36b"/>
    <path d="M6 76 Q8 60 20 58 Q32 58 33 76 Z" fill="#8b929c"/>
    <path d="M13 66 Q18 61 24 62" stroke="#b4bac3" stroke-width="2.5" fill="none" stroke-linecap="round"/>
    <rect x="38" y="52" width="28" height="24" fill="#f1d9a8"/>
    <polygon points="34,53 52,34 70,53" fill="#c0463a"/>
    <rect x="48" y="62" width="8" height="14" fill="#7a4b2a"/>
    <rect x="41" y="57" width="6" height="6" fill="#9ccfe8"/>
    <rect x="80" y="58" width="5" height="18" fill="#7a4b2a"/>
    <circle cx="82.5" cy="48" r="13" fill="#4f9d4a"/>
    <circle cx="75" cy="55" r="8" fill="#4f9d4a"/><circle cx="90" cy="55" r="8" fill="#4f9d4a"/></svg>`,
  kudzu: () => {
    const cols = [['#e5e7eb', '#e5e7eb'], ['#dc2626', '#16a34a']];
    const sq = (pts, c) => `<polygon points="${pts}" fill="${c}" stroke="#22262e" stroke-width="2" stroke-linejoin="round"/>`;
    // 2x2 faces: top (white), left (red), right (green) in isometric view
    const top = [['50,14','66,22','50,30','34,22'],['66,22','82,30','66,38','50,30'],['34,22','50,30','34,38','18,30'],['50,30','66,38','50,46','34,38']]
      .map((p) => sq(p, '#f3f4f6')).join('');
    const left = [['18,30','34,38','34,58','18,50'],['34,38','50,46','50,66','34,58'],['18,50','34,58','34,78','18,70'],['34,58','50,66','50,86','34,78']]
      .map((p, i) => sq(p, ['#dc2626', '#dc2626', '#dc2626', '#f59e0b'][i])).join('');
    const right = [['50,46','66,38','66,58','50,66'],['66,38','82,30','82,50','66,58'],['50,66','66,58','66,78','50,86'],['66,58','82,50','82,70','66,78']]
      .map((p, i) => sq(p, ['#2563eb', '#2563eb', '#2563eb', '#16a34a'][i])).join('');
    return `<svg viewBox="0 0 100 100" class="pd-icon"><polygon points="50,12 84,31 84,71 50,90 16,71 16,31" fill="#22262e"/>${top}${left}${right}</svg>`;
  },
  lichen: () => `<svg viewBox="0 0 100 100" class="pd-icon">
    <circle cx="22" cy="50" r="17" fill="#facc15" stroke="#ea580c" stroke-width="2.5"/>
    <circle cx="22" cy="50" r="11" fill="#fef08a" opacity="0.7"/>
    <circle cx="58" cy="50" r="13" fill="#2563eb"/>
    <path d="M51 44 Q57 40 62 45 Q60 51 54 50 Q50 48 51 44 Z" fill="#22c55e"/>
    <path d="M56 54 Q63 52 67 57 Q64 62 57 60 Q54 57 56 54 Z" fill="#22c55e"/>
    <circle cx="85" cy="50" r="7.5" fill="#9ca3af"/>
    <circle cx="83" cy="48" r="1.8" fill="#6b7280"/>
    <circle cx="87.5" cy="52.5" r="1.4" fill="#6b7280"/></svg>`,
  mouse: () => `<svg viewBox="0 0 100 100" class="pd-icon">
    <g transform="rotate(-18 50 50)">
      <path d="M8 50 A42 12 0 0 1 92 50" fill="none" stroke="#d4b483" stroke-width="9" stroke-linecap="round"/>
      <path d="M13 50 A37 9.5 0 0 1 87 50" fill="none" stroke="#a68a64" stroke-width="2.5"/>
    </g>
    <circle cx="50" cy="50" r="24" fill="#e6c78d"/>
    <clipPath id="pdSaturnClip"><circle cx="50" cy="50" r="24"/></clipPath>
    <g clip-path="url(#pdSaturnClip)">
      <rect x="24" y="34" width="52" height="6" fill="#cfa96b"/>
      <rect x="24" y="45" width="52" height="5" fill="#f0d9ab"/>
      <rect x="24" y="55" width="52" height="7" fill="#c29457"/>
      <rect x="24" y="66" width="52" height="6" fill="#b0824a"/>
    </g>
    <g transform="rotate(-18 50 50)">
      <path d="M8 50 A42 12 0 0 0 92 50" fill="none" stroke="#e5cfa2" stroke-width="9" stroke-linecap="round"/>
      <path d="M13 50 A37 9.5 0 0 0 87 50" fill="none" stroke="#a68a64" stroke-width="2.5"/>
    </g></svg>`,
};

export class MenuScene {
  constructor(ctx) {
    this.ctx = ctx;
    this.children = [];

    const page = document.createElement('div');
    page.className = 'pd-page';

    const header = document.createElement('div');
    header.className = 'pd-header';
    header.textContent = 'Web things 2';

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
        menuLastScrollTop = scroll.scrollTop;
        ctx.pulsar.goto(item.scene.name);
      });

      tile.append(stage, overlay);
      grid.appendChild(tile);
      const icon = MENU_ICONS[item.scene.name];
      if (icon) {
        stage.innerHTML = icon();
        stage.classList.add('pd-tile-icon');
        continue;
      }
      pendingChildren.push({ stage, scene: item.scene });
    }

    this._destroyed = false;
    this._scroll = scroll;
    scroll.appendChild(grid);
    page.append(header, scroll);
    ctx.el.appendChild(page);

    const applyScroll = () => {
      scroll.scrollTop = menuLastScrollTop !== null ? menuLastScrollTop : scroll.scrollHeight;
    };
    applyScroll();
    if (typeof requestAnimationFrame === 'function') {
      requestAnimationFrame(() => {
        if (!this._destroyed) {
          applyScroll();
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
    if (this._scroll) {
      menuLastScrollTop = this._scroll.scrollTop;
      this._scroll = null;
    }
    for (const child of this.children) {
      try {
        child.destroy();
      } catch (_) {}
    }
    this.children = [];
  }
}
