import { roundRect } from '../core/ui.js';
import { CanvasButtonGroup } from '../shared/buttons.js';
import { drawItemIcon } from './icons.js';

const VALID_MODES = new Set(['game', 'tree']);

// Finalized 61-item Caveman -> Modern tree (57 recipes, zero TBD items)
// (5 true primitives, 45 intermediates, 11 leaves)
const ITEMS = [
  // True primitives (5)
  { id: 'dirt', name: 'Dirt', tier: 'starter' },
  { id: 'plant', name: 'Plant', tier: 'starter' },
  { id: 'rabbit', name: 'Rabbit', tier: 'starter' },
  { id: 'stone', name: 'Stone', tier: 'starter' },
  { id: 'water', name: 'Water', tier: 'starter' },

  // Intermediates (45)
  { id: 'airplane', name: 'Airplane', tier: 'intermediate' },
  { id: 'boar', name: 'Boar', tier: 'intermediate' },
  { id: 'brick', name: 'Brick', tier: 'intermediate' },
  { id: 'bronze', name: 'Bronze', tier: 'intermediate' },
  { id: 'campfire', name: 'Campfire', tier: 'intermediate' },
  { id: 'cart', name: 'Cart', tier: 'intermediate' },
  { id: 'city', name: 'City', tier: 'intermediate' },
  { id: 'coal', name: 'Coal', tier: 'intermediate' },
  { id: 'computer', name: 'Computer', tier: 'intermediate' },
  { id: 'copper', name: 'Copper', tier: 'intermediate' },
  { id: 'cow', name: 'Cow', tier: 'intermediate' },
  { id: 'deer', name: 'Deer', tier: 'intermediate' },
  { id: 'electricity', name: 'Electricity', tier: 'intermediate' },
  { id: 'electronics', name: 'Electronics', tier: 'intermediate' },
  { id: 'engine', name: 'Engine', tier: 'intermediate' },
  { id: 'factory', name: 'Factory', tier: 'intermediate' },
  { id: 'flint', name: 'Flint', tier: 'intermediate' },
  { id: 'forest', name: 'Forest', tier: 'intermediate' },
  { id: 'fuel', name: 'Fuel', tier: 'intermediate' },
  { id: 'furnace', name: 'Furnace', tier: 'intermediate' },
  { id: 'gear', name: 'Gear', tier: 'intermediate' },
  { id: 'grain', name: 'Grain', tier: 'intermediate' },
  { id: 'horse', name: 'Horse', tier: 'intermediate' },
  { id: 'hut', name: 'Hut', tier: 'intermediate' },
  { id: 'iron', name: 'Iron', tier: 'intermediate' },
  { id: 'milk', name: 'Milk', tier: 'intermediate' },
  { id: 'mud', name: 'Mud', tier: 'intermediate' },
  { id: 'oil', name: 'Oil', tier: 'intermediate' },
  { id: 'pinball', name: 'Pinball Machine', tier: 'intermediate' },
  { id: 'plow', name: 'Plow', tier: 'intermediate' },
  { id: 'road', name: 'Road', tier: 'intermediate' },
  { id: 'roast', name: 'Roast', tier: 'intermediate' },
  { id: 'rocket', name: 'Rocket', tier: 'intermediate' },
  { id: 'rope', name: 'Rope', tier: 'intermediate' },
  { id: 'sand', name: 'Sand', tier: 'intermediate' },
  { id: 'spark', name: 'Spark', tier: 'intermediate' },
  { id: 'steam', name: 'Steam', tier: 'intermediate' },
  { id: 'steel', name: 'Steel', tier: 'intermediate' },
  { id: 'stick', name: 'Stick', tier: 'intermediate' },
  { id: 'town', name: 'Town', tier: 'intermediate' },
  { id: 'tree', name: 'Tree', tier: 'intermediate' },
  { id: 'village', name: 'Village', tier: 'intermediate' },
  { id: 'wheel', name: 'Wheel', tier: 'intermediate' },
  { id: 'wire', name: 'Wire', tier: 'intermediate' },
  { id: 'wolf', name: 'Wolf', tier: 'intermediate' },

  // Leaves (11)
  { id: 'ai', name: 'AI', tier: 'leaf' },
  { id: 'arcade', name: 'Arcade Cabinet', tier: 'leaf' },
  { id: 'bread', name: 'Bread', tier: 'leaf' },
  { id: 'car', name: 'Car', tier: 'leaf' },
  { id: 'cat', name: 'Cat', tier: 'leaf' },
  { id: 'cave_art', name: 'Cave Art', tier: 'leaf' },
  { id: 'clothing', name: 'Clothing', tier: 'leaf' },
  { id: 'dog', name: 'Dog', tier: 'leaf' },
  { id: 'glass', name: 'Glass', tier: 'leaf' },
  { id: 'mammoth', name: 'Mammoth', tier: 'leaf' },
  { id: 'moon_base', name: 'Moon Base', tier: 'leaf' },
];

const RECIPES = [
  // Stone, plants, fire & shelter
  ['dirt', 'water', 'mud'],
  ['stone', 'stone', 'flint'],
  ['flint', 'stone', 'spark'],
  ['flint', 'plant', 'stick'],
  ['plant', 'stone', 'rope'],
  ['plant', 'rope', 'clothing'],
  ['plant', 'plant', 'tree'],
  ['tree', 'tree', 'forest'],
  ['plant', 'spark', 'campfire'],
  ['stone', 'water', 'sand'],
  ['campfire', 'sand', 'glass'],
  ['mud', 'stone', 'cave_art'],
  ['campfire', 'mud', 'brick'],
  ['brick', 'campfire', 'furnace'],
  ['stick', 'stone', 'plow'],
  ['plant', 'plow', 'grain'],
  ['campfire', 'grain', 'bread'],
  ['stick', 'stick', 'hut'],
  ['hut', 'hut', 'village'],
  ['village', 'village', 'town'],
  ['town', 'town', 'city'],

  // Animal ladder & domestication
  ['rabbit', 'rabbit', 'deer'],
  ['deer', 'rabbit', 'boar'],
  ['boar', 'rabbit', 'wolf'],
  ['deer', 'deer', 'cow'],
  ['cow', 'rabbit', 'horse'],
  ['cow', 'horse', 'mammoth'],
  ['campfire', 'cow', 'roast'],
  ['campfire', 'deer', 'roast'],
  ['roast', 'wolf', 'dog'],
  ['cow', 'hut', 'milk'],
  ['milk', 'rabbit', 'cat'],

  // Metal, steam, power & transport
  ['campfire', 'stone', 'copper'],
  ['copper', 'copper', 'bronze'],
  ['campfire', 'forest', 'coal'],
  ['bronze', 'coal', 'iron'],
  ['coal', 'iron', 'steel'],
  ['coal', 'dirt', 'oil'],
  ['furnace', 'oil', 'fuel'],
  ['rope', 'stick', 'wheel'],
  ['stick', 'wheel', 'cart'],
  ['cart', 'horse', 'road'],
  ['bronze', 'wheel', 'gear'],
  ['campfire', 'water', 'steam'],
  ['gear', 'steam', 'engine'],
  ['engine', 'road', 'car'],

  // Electricity, tech, fun & space
  ['copper', 'rope', 'wire'],
  ['spark', 'wire', 'electricity'],
  ['electricity', 'electricity', 'electronics'],
  ['furnace', 'gear', 'factory'],
  ['electronics', 'factory', 'computer'],
  ['computer', 'computer', 'ai'],
  ['electricity', 'gear', 'pinball'],
  ['computer', 'pinball', 'arcade'],
  ['engine', 'steel', 'airplane'],
  ['airplane', 'fuel', 'rocket'],
  ['city', 'rocket', 'moon_base'],
];

const ITEMS_BY_ID = new Map(ITEMS.map((it, idx) => [it.id, { ...it, order: idx }]));
const INITIAL_POOL = ITEMS.filter((it) => it.tier === 'starter' || it.previewInPool).map((it) => it.id);
const MAX_ITEMS = ITEMS.length;

function pairKey(a, b) {
  return a < b ? `${a}+${b}` : `${b}+${a}`;
}

const RECIPE_MAP = new Map();
const RECIPES_BY_OUTPUT = new Map(ITEMS.map((it) => [it.id, []]));
const OUTPUTS_BY_INPUT = new Map(ITEMS.map((it) => [it.id, new Set()]));
for (const [a, b, out] of RECIPES) {
  RECIPE_MAP.set(pairKey(a, b), out);
  RECIPES_BY_OUTPUT.get(out).push([a, b]);
  OUTPUTS_BY_INPUT.get(a).add(out);
  OUTPUTS_BY_INPUT.get(b).add(out);
}

function getItem(id) {
  return ITEMS_BY_ID.get(id) || null;
}

function getItemName(id) {
  const it = ITEMS_BY_ID.get(id);
  return it ? it.name : String(id);
}

function getItemOrder(id) {
  const it = ITEMS_BY_ID.get(id);
  return it ? it.order : 999;
}

function isStarterItem(id) {
  const it = ITEMS_BY_ID.get(id);
  return !!it && it.tier === 'starter';
}

function isLeafItem(id) {
  const it = ITEMS_BY_ID.get(id);
  return !!it && it.tier === 'leaf';
}

function lookupRecipe(a, b) {
  return RECIPE_MAP.get(pairKey(a, b)) || null;
}

// Layout inside logical 800×800 canvas
const POOL_X = 576;
const POOL_W = 800 - POOL_X; // 224
const POOL_COLS = 2;
const POOL_PAD_X = 16;
const POOL_PAD_Y = 18;
const POOL_GAP = 12;
const POOL_TILE_SIZE = 88; // 592..680 and 692..780 (leaves 20px on right for scrollbar)

const ITEM_W = 104;
const ITEM_H = 84;
const COMBINE_DIST = 82;
const REPEL_DIST = 96;

// Invisible protection zone under the Clear button (20, 736, 112×44)
const CLEAR_GUARD = { x: 0, y: 724, w: 146, h: 76 };

// Top-center toast capsule settings
const TOAST_LIFE = 4.0;
const TOAST_FADE = 0.6;

// Inventory quick-tap vs long-press recipe card thresholds (seconds)
const POOL_TAP_MAX = 0.30;
const POOL_LONG_PRESS = 0.42;

// Static wide landscape Caveman -> Modern tree layout & camera bounds
const TREE_WORLD_W = 2740;
const TREE_TILE_SIZE = 88;
const TREE_MIN_ZOOM = 0.18;
const TREE_MAX_ZOOM = 3.5;

function buildItemTree() {
  const starters = ITEMS.filter((it) => it.tier === 'starter');
  const craftedInters = ITEMS.filter((it) => it.tier === 'intermediate' && (RECIPES_BY_OUTPUT.get(it.id) || []).length > 0);
  const tbdInters = ITEMS.filter((it) => it.tier === 'intermediate' && (RECIPES_BY_OUTPUT.get(it.id) || []).length === 0);
  const craftedLeaves = ITEMS.filter((it) => it.tier === 'leaf' && (RECIPES_BY_OUTPUT.get(it.id) || []).length > 0);
  const tbdLeaves = ITEMS.filter((it) => it.tier === 'leaf' && (RECIPES_BY_OUTPUT.get(it.id) || []).length === 0);

  const cards = [];
  const headers = [];
  let cursorY = 188;

  const layoutGrid = (list, label, color, opts) => {
    if (list.length === 0) return;
    headers.push({ text: label, color, x: 64, y: cursorY });
    cursorY += 28;
    const rows = Math.ceil(list.length / opts.cols);
    for (let r = 0; r < rows; r++) {
      const slice = list.slice(r * opts.cols, (r + 1) * opts.cols);
      const startX = (TREE_WORLD_W - (slice.length * opts.w + (slice.length - 1) * opts.gap)) / 2;
      slice.forEach((it, i) => {
        const recipes = RECIPES_BY_OUTPUT.get(it.id) || [];
        cards.push({
          id: it.id,
          tier: opts.tierFn(it, recipes),
          recipes,
          x: startX + i * (opts.w + opts.gap),
          y: cursorY,
          w: opts.w,
          h: opts.h,
        });
      });
      cursorY += opts.h + (r < rows - 1 ? opts.rowGap : 0);
    }
    cursorY += 50;
  };

  layoutGrid(starters, 'TRUE PRIMITIVES (TEAL)', '#0F766E', {
    cols: 5, w: 296, h: 158, gap: 40, rowGap: 24,
    tierFn: () => 'starter',
  });

  layoutGrid(craftedInters, `INTERMEDIATES — CRAFTED (${craftedInters.length})`, '#5B21B6', {
    cols: 5, w: 500, h: 172, gap: 28, rowGap: 24,
    tierFn: () => 'intermediate',
  });

  layoutGrid(tbdInters, `MODERN HUBS — RECIPE TBD (IN POOL · ${tbdInters.length})`, '#5B21B6', {
    cols: 5, w: 492, h: 144, gap: 28, rowGap: 22,
    tierFn: () => 'intermediate-tbd',
  });

  layoutGrid(craftedLeaves, `LEAVES (${craftedLeaves.length})`, '#B45309', {
    cols: 5, w: 500, h: 172, gap: 28, rowGap: 24,
    tierFn: () => 'leaf',
  });

  layoutGrid(tbdLeaves, `LEAVES — RECIPE TBD (${tbdLeaves.length})`, '#B45309', {
    cols: 5, w: 440, h: 144, gap: 36, rowGap: 22,
    tierFn: () => 'leaf-tbd',
  });

  return {
    cards,
    headers,
    worldW: TREE_WORLD_W,
    worldH: cursorY + 12,
    starterCount: starters.length,
    intermediateCount: craftedInters.length + tbdInters.length,
    tbdIntermediateCount: tbdInters.length,
    leafCount: craftedLeaves.length + tbdLeaves.length,
    craftedLeafCount: craftedLeaves.length,
    tbdLeafCount: tbdLeaves.length,
    recipeCount: RECIPES.length,
  };
}

const ITEM_TREE = buildItemTree();

function sanitizeMode(raw) {
  return VALID_MODES.has(raw) ? raw : 'game';
}

function readModeFromUrl() {
  try {
    const g = typeof window !== 'undefined' ? window : globalThis;
    const search = g && g.location && typeof g.location.search === 'string' ? g.location.search : '';
    if (!search) return null;
    const params = new URLSearchParams(search);
    const mode = params.get('mode');
    if (mode && VALID_MODES.has(mode)) return mode;
    if (params.has('tree')) {
      const val = params.get('tree');
      if (val === '' || val === '1' || val === 'true') return 'tree';
      if (val === '0' || val === 'false') return 'game';
    }
  } catch (_) {
    // Ignore invalid URL environments
  }
  return null;
}

function clamp(v, min, max) {
  return Math.max(min, Math.min(max, v));
}

function contrastInk(p) {
  const [r, g, b] = typeof p.rgb === 'function' ? p.rgb('bg') : [154, 134, 254];
  const lum = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
  return lum < 0.5 ? (p.bright || '#FFFFFF') : (p.dark || '#1E1B4B');
}

function drawLeafGlyph(ctx, x, y, size, fill = '#16A34A', vein = '#DCFCE7') {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(-0.45);
  ctx.beginPath();
  ctx.moveTo(0, -size);
  ctx.quadraticCurveTo(size * 0.95, -size * 0.15, 0, size);
  ctx.quadraticCurveTo(-size * 0.95, -size * 0.15, 0, -size);
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.fill();
  ctx.strokeStyle = vein;
  ctx.lineWidth = Math.max(1.2, size * 0.16);
  ctx.beginPath();
  ctx.moveTo(0, -size * 0.65);
  ctx.lineTo(0, size * 0.8);
  ctx.stroke();
  ctx.restore();
}

function drawDoneBadge(ctx, x, y, r) {
  ctx.save();
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fillStyle = '#64748B';
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(x - r * 0.45, y + r * 0.04);
  ctx.lineTo(x - r * 0.1, y + r * 0.38);
  ctx.lineTo(x + r * 0.48, y - r * 0.32);
  ctx.strokeStyle = '#FFFFFF';
  ctx.lineWidth = Math.max(1.8, r * 0.28);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.stroke();
  ctx.restore();
}

export class AlchemyApp {
  constructor(fw) {
    this.fw = fw;
    this.mode = 'game';
    this.lastHudKey = '';
    this.simTime = 0;

    // Discovered numbers shown in right-hand scrollable pool
    this.pool = INITIAL_POOL.slice();
    this.scrollY = 0;
    this.scrollVel = 0;
    this.poolGesture = null; // { pointerId, index, value, startX, startY, lastY, startScroll, mode }
    this.scrollPointer = null; // { pointerId, lastY }
    this.debugPoolIndex = null;

    // Workspace items in left crafting area
    this.nextItemId = 1;
    this.items = []; // { id, value, x, y, tx, ty, scale, isLeaf }
    this.drag = null; // { pointerId, item, fromPool, offsetX, offsetY }
    this.hoverTargetId = null;
    this.hoverTrash = false;
    this.bursts = []; // { x, y, age, life, isNew, isLeaf, label, sparks[] }
    this.clearingItems = []; // { value, startX, startY, age, life }
    this.toast = null; // { value, label, isNew, isLeaf, timer }
    this.recipeCard = null; // { id, age }
    this.modalSwallowIds = new Set();
    this.seenPointers = new Set();

    // Tree view camera (pixel-exact 1-finger pan + 2-finger pinch/pan)
    this.treeCam = { zoom: 1, panX: 0, panY: 0 };
    this.treeTrackedIds = [];
    this.treeAnchor = null;
    this.fitTreeView();

    // Demo state
    this.demoPhase = 'init';
    this.demoTimer = 0;
    this.demoItems = [];

    if (!fw.demo) {
      const g = typeof window !== 'undefined' ? window : globalThis;
      const urlMode = readModeFromUrl();
      if (urlMode) {
        this.mode = urlMode;
      } else {
        this.mode = sanitizeMode(g.__ALCHEMY_DEFAULT_MODE__);
        if (fw.storage && typeof fw.storage.load === 'function') {
          const saved = fw.storage.load(null);
          if (saved && typeof saved === 'object') {
            this.mode = sanitizeMode(saved.mode);
          }
        }
      }
    }

    this.buttonGroup = new CanvasButtonGroup([
      {
        id: 'clear',
        label: 'Clear',
        x: 20,
        y: 736,
        w: 112,
        h: 44,
        radius: 14,
        hitPad: 10,
        onClick: () => this.clearWorkspace(),
      },
    ]);
    this.clearBtn = this.buttonGroup.buttons[0];
    this.syncButtons();

    if (fw.hud) {
      fw.hud.innerHTML = `
        <div class="fw-meta">
          <div class="fw-stat">
            <span class="fw-label">Found</span>
            <span class="fw-value" data-found>${INITIAL_POOL.length}/${MAX_ITEMS}</span>
          </div>
          <button type="button" class="fw-close" data-reset style="width:auto;flex:0 0 auto;padding:0 10px;font-size:12px;font-weight:600;">Reset</button>
          <button type="button" class="fw-close" data-fill-all style="width:auto;flex:0 0 auto;padding:0 10px;font-size:12px;font-weight:600;">All</button>
          <button type="button" class="fw-close" data-mode-toggle style="width:auto;flex:0 0 auto;padding:0 10px;font-size:12px;font-weight:600;"></button>
        </div>
      `;
      this.foundEl = fw.hud.querySelector('[data-found]');
      this.resetBtn = fw.hud.querySelector('[data-reset]');
      this.fillAllBtn = fw.hud.querySelector('[data-fill-all]');
      this.toggleBtn = fw.hud.querySelector('[data-mode-toggle]');
      if (this.resetBtn && typeof this.resetBtn.addEventListener === 'function') {
        this.resetBtn.addEventListener('click', () => this.resetGame());
      }
      if (this.fillAllBtn && typeof this.fillAllBtn.addEventListener === 'function') {
        this.fillAllBtn.addEventListener('click', () => this.fillAllInventory());
      }
      if (this.toggleBtn && typeof this.toggleBtn.addEventListener === 'function') {
        this.toggleBtn.addEventListener('click', () => this.toggleMode());
      }
    } else {
      this.foundEl = null;
      this.resetBtn = null;
      this.fillAllBtn = null;
      this.toggleBtn = null;
    }

    this.updateHud();

    this.initialScreen = 'play';
    this.screens = {
      play: (dt, _time, fingers) => this.drawPlay(dt, fingers),
      demo: {
        enter: () => this.resetDemo(),
        draw: (dt) => this.drawDemo(dt),
      },
    };
  }

  getMaxScroll() {
    const rows = Math.ceil(this.pool.length / POOL_COLS);
    const contentH =
      POOL_PAD_Y * 2 +
      rows * POOL_TILE_SIZE +
      Math.max(0, rows - 1) * POOL_GAP;
    return Math.max(0, contentH - this.fw.height);
  }

  getPoolTileRect(index) {
    const col = index % POOL_COLS;
    const row = Math.floor(index / POOL_COLS);
    return {
      x: POOL_X + POOL_PAD_X + col * (POOL_TILE_SIZE + POOL_GAP),
      y: POOL_PAD_Y + row * (POOL_TILE_SIZE + POOL_GAP) - this.scrollY,
      w: POOL_TILE_SIZE,
      h: POOL_TILE_SIZE,
    };
  }

  hitTestPool(x, y) {
    if (x < POOL_X || x > this.fw.width || y < 0 || y > this.fw.height) return null;
    const col = x < POOL_X + POOL_W / 2 ? 0 : 1;
    const pitch = POOL_TILE_SIZE + POOL_GAP;
    const row = Math.floor((y + this.scrollY - (POOL_PAD_Y - POOL_GAP / 2)) / pitch);
    if (row < 0) return null;
    const index = row * POOL_COLS + col;
    if (index < 0 || index >= this.pool.length) return null;
    return { index, value: this.pool[index], rect: this.getPoolTileRect(index) };
  }

  hitTestItem(x, y, excludeId = null) {
    for (let i = this.items.length - 1; i >= 0; i--) {
      const item = this.items[i];
      if (item.id === excludeId) continue;
      const hw = (ITEM_W * item.scale) / 2 + 8;
      const hh = (ITEM_H * item.scale) / 2 + 8;
      if (x >= item.x - hw && x <= item.x + hw && y >= item.y - hh && y <= item.y + hh) {
        return item;
      }
    }
    return null;
  }

  makeItem(value, x, y, extra = {}) {
    return {
      id: this.nextItemId++,
      value,
      x,
      y,
      tx: x,
      ty: y,
      scale: extra.scale ?? 1,
      isLeaf: isLeafItem(value),
    };
  }

  spawnBurst(x, y, value, isNew) {
    const isLeaf = isLeafItem(value);
    const count = isLeaf ? 22 : isNew ? 16 : 10;
    const colors = isLeaf
      ? ['#FACC15', '#F59E0B', '#22C55E', '#FEF08A', '#FFFFFF']
      : isNew
        ? ['#F59E0B', '#FDE047', '#A78BFA', '#FFFFFF']
        : ['#E9D5FF', '#FDE68A', '#FFFFFF'];
    const sparks = [];
    for (let i = 0; i < count; i++) {
      const angle = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.25;
      const speed = (isLeaf ? 165 : isNew ? 130 : 88) * (0.65 + Math.random() * 0.55);
      sparks.push({
        dx: Math.cos(angle) * speed,
        dy: Math.sin(angle) * speed,
        r: (isLeaf ? 5.5 : isNew ? 4.5 : 3.5) * (0.7 + Math.random() * 0.55),
        color: colors[i % colors.length],
      });
    }
    this.bursts.push({
      x,
      y,
      age: 0,
      life: isLeaf ? 0.78 : isNew ? 0.62 : 0.42,
      isNew,
      isLeaf,
      label: isLeaf ? `${getItemName(value)}!` : isNew ? 'NEW!' : '',
      sparks,
    });
  }

  addToPool(value) {
    if (!getItem(value)) return false;
    if (this.pool.includes(value)) return false;
    this.pool.push(value);
    this.pool.sort((a, b) => getItemOrder(a) - getItemOrder(b));
    this.updateHud();
    return true;
  }

  findCombineTarget(item) {
    let best = null;
    let bestDist = COMBINE_DIST;
    for (const other of this.items) {
      if (other.id === item.id) continue;
      const d = Math.hypot(other.x - item.x, other.y - item.y);
      if (d <= bestDist) {
        bestDist = d;
        best = other;
      }
    }
    return best;
  }

  canCombine(a, b) {
    return !!a && !!b && a.id !== b.id && lookupRecipe(a.value, b.value) !== null;
  }

  showToast(value, isNew = false, withBurst = false, labelOverride = null) {
    const isLeaf = isLeafItem(value);
    this.toast = {
      value,
      label: labelOverride || getItemName(value),
      isNew: !!isNew,
      isLeaf,
      timer: TOAST_LIFE,
      burstAge: withBurst ? 0 : -1,
      burstLife: isLeaf ? 0.78 : isNew ? 0.62 : 0.42,
    };
  }

  getRecipeCardRect(id) {
    const recipes = RECIPES_BY_OUTPUT.get(id) || [];
    const w = recipes.length > 0 ? 488 : 300;
    const h = recipes.length > 1 ? 148 + recipes.length * 100 : recipes.length === 1 ? 236 : 244;
    const cx = POOL_X / 2;
    const cy = 392;
    return { x: cx - w / 2, y: cy - h / 2, w, h, cx, cy };
  }

  showRecipeCard(id) {
    if (!getItem(id)) return;
    this.recipeCard = { id, age: 0 };
    if (this.toast && this.toast.value === id) this.toast = null;
  }

  dismissRecipeCard() {
    this.recipeCard = null;
  }

  combineItems(dragged, target) {
    if (!this.canCombine(dragged, target)) return false;
    const result = lookupRecipe(dragged.value, target.value);
    if (!result) return false;
    const mx = target.x;
    const my = target.y;
    const isNew = this.addToPool(result);
    const created = this.makeItem(result, mx, my, { scale: isNew || isLeafItem(result) ? 1.38 : 1.24 });

    this.items = this.items.filter((it) => it.id !== dragged.id && it.id !== target.id);
    this.items.push(created);
    this.spawnBurst(mx, my, result, isNew);
    const craftLabel = `${getItemName(dragged.value)} + ${getItemName(target.value)} = ${getItemName(result)}`;
    this.showToast(result, isNew, true, craftLabel);
    this.syncButtons();
    return true;
  }

  repelFromClearGuard(x, y) {
    const g = CLEAR_GUARD;
    const left = x - ITEM_W / 2;
    const right = x + ITEM_W / 2;
    const top = y - ITEM_H / 2;
    const bottom = y + ITEM_H / 2;
    if (right > g.x && left < g.x + g.w && bottom > g.y && top < g.y + g.h) {
      const pushUp = bottom - g.y;
      const pushRight = g.x + g.w - left;
      if (pushUp <= pushRight) {
        y = g.y - ITEM_H / 2 - 6;
      } else {
        x = g.x + g.w + ITEM_W / 2 + 6;
      }
    }
    return { x, y };
  }

  clampToWorkspace(x, y) {
    const cx = clamp(x, ITEM_W / 2 + 12, POOL_X - ITEM_W / 2 - 12);
    const cy = clamp(y, ITEM_H / 2 + 12, this.fw.height - ITEM_H / 2 - 12);
    return this.repelFromClearGuard(cx, cy);
  }

  spawnFromTap(value) {
    const cx = POOL_X * 0.5;
    const cy = this.fw.height * 0.48;
    const maxR = Math.min(POOL_X * 0.5 - ITEM_W * 0.5 - 20, 210);
    const ang = Math.random() * Math.PI * 2;
    const rad = Math.sqrt(Math.random()) * maxR;
    const chosen = this.clampToWorkspace(cx + Math.cos(ang) * rad, cy + Math.sin(ang) * rad);
    const item = this.makeItem(value, chosen.x, chosen.y, { scale: 1.22 });
    this.items.push(item);
    this.showToast(value, false);
    this.syncButtons();
    return item;
  }

  clearWorkspace() {
    for (const item of this.items) {
      this.clearingItems.push({
        value: item.value,
        startX: item.x,
        startY: item.y,
        age: 0,
        life: 0.33,
      });
    }
    this.items = [];
    this.drag = null;
    this.hoverTargetId = null;
    this.hoverTrash = false;
    this.recipeCard = null;
    this.syncButtons();
  }

  resetGame() {
    this.pool = INITIAL_POOL.slice();
    this.items = [];
    this.bursts = [];
    this.clearingItems = [];
    this.toast = null;
    this.recipeCard = null;
    this.drag = null;
    this.poolGesture = null;
    this.scrollPointer = null;
    this.debugPoolIndex = null;
    this.hoverTargetId = null;
    this.hoverTrash = false;
    this.scrollY = 0;
    this.scrollVel = 0;
    if (this.mode === 'tree') this.fitTreeView();
    this.syncButtons();
    this.updateHud();
  }

  fitTreeView() {
    const pad = 28;
    const zx = (this.fw.width - pad * 2) / ITEM_TREE.worldW;
    const zy = (this.fw.height - pad * 2) / ITEM_TREE.worldH;
    const zoom = clamp(Math.min(zx, zy), TREE_MIN_ZOOM, TREE_MAX_ZOOM);
    this.treeCam = {
      zoom,
      panX: (this.fw.width - ITEM_TREE.worldW * zoom) / 2,
      panY: (this.fw.height - ITEM_TREE.worldH * zoom) / 2,
    };
    this.treeTrackedIds = [];
    this.treeAnchor = null;
  }

  handleTreeInput(touches) {
    const byId = new Map();
    for (const t of touches) byId.set(t.id, t);
    if (!this.treeIgnoredIds) this.treeIgnoredIds = new Set();

    // Purge lifted ignored pointers
    for (const id of Array.from(this.treeIgnoredIds)) {
      if (!byId.has(id)) this.treeIgnoredIds.delete(id);
    }

    // Keep surviving tracked pointers (max 2); permanently ignore any 3rd+ finger until it lifts
    const nextIds = this.treeTrackedIds.filter((id) => byId.has(id));
    for (const t of touches) {
      if (nextIds.includes(t.id) || this.treeIgnoredIds.has(t.id)) continue;
      if (nextIds.length < 2) {
        nextIds.push(t.id);
      } else {
        this.treeIgnoredIds.add(t.id);
      }
    }

    const changed =
      nextIds.length !== this.treeTrackedIds.length ||
      nextIds.some((id, i) => id !== this.treeTrackedIds[i]);
    this.treeTrackedIds = nextIds;

    const cam = this.treeCam;
    if (nextIds.length === 0) {
      this.treeAnchor = null;
      return;
    }

    if (nextIds.length === 1) {
      const p1 = byId.get(nextIds[0]);
      if (changed || !this.treeAnchor || this.treeAnchor.mode !== 'pan') {
        this.treeAnchor = {
          mode: 'pan',
          world1: {
            x: (p1.x - cam.panX) / cam.zoom,
            y: (p1.y - cam.panY) / cam.zoom,
          },
        };
        return;
      }
      // Keep the exact world pixel glued under the finger
      cam.panX = p1.x - this.treeAnchor.world1.x * cam.zoom;
      cam.panY = p1.y - this.treeAnchor.world1.y * cam.zoom;
      return;
    }

    // Two tracked fingers: pixel-exact pinch zoom + midpoint pan (ignoring rotation)
    const p1 = byId.get(nextIds[0]);
    const p2 = byId.get(nextIds[1]);
    const midX = (p1.x + p2.x) * 0.5;
    const midY = (p1.y + p2.y) * 0.5;
    const dist = Math.max(8, Math.hypot(p2.x - p1.x, p2.y - p1.y));

    if (changed || !this.treeAnchor || this.treeAnchor.mode !== 'pinch') {
      this.treeAnchor = {
        mode: 'pinch',
        startDist: dist,
        startZoom: cam.zoom,
        worldMid: {
          x: (midX - cam.panX) / cam.zoom,
          y: (midY - cam.panY) / cam.zoom,
        },
      };
      return;
    }

    const nextZoom = clamp(this.treeAnchor.startZoom * (dist / this.treeAnchor.startDist), TREE_MIN_ZOOM, TREE_MAX_ZOOM);
    cam.zoom = nextZoom;
    cam.panX = midX - this.treeAnchor.worldMid.x * nextZoom;
    cam.panY = midY - this.treeAnchor.worldMid.y * nextZoom;
  }

  fillAllInventory() {
    for (const it of ITEMS) {
      if (!this.pool.includes(it.id)) this.pool.push(it.id);
    }
    this.pool.sort((a, b) => getItemOrder(a) - getItemOrder(b));
    this.updateHud();
  }

  syncButtons() {
    this.clearBtn.disabled = this.items.length === 0;
  }

  setMode(nextMode, persist = true) {
    const mode = sanitizeMode(nextMode);
    this.mode = mode;
    this.treeTrackedIds = [];
    this.treeAnchor = null;
    if (persist && !this.fw.demo && this.fw.storage && typeof this.fw.storage.save === 'function') {
      this.fw.storage.save({ mode });
    }
    this.updateHud();
    return mode;
  }

  toggleMode() {
    return this.setMode(this.mode === 'game' ? 'tree' : 'game', true);
  }

  updateHud() {
    const key = `${this.mode}|${this.pool.length}`;
    if (key === this.lastHudKey) return;
    this.lastHudKey = key;
    if (this.toggleBtn) {
      this.toggleBtn.textContent = this.mode === 'game' ? 'Tree view' : 'Game mode';
    }
    if (this.foundEl) {
      this.foundEl.textContent = `${this.pool.length}/${MAX_ITEMS}`;
    }
  }

  dropDraggedItem(drag) {
    const item = drag.item;
    if (item.x >= POOL_X - 6) {
      this.items = this.items.filter((it) => it.id !== item.id);
      this.syncButtons();
      return;
    }

    const target = this.findCombineTarget(item);
    if (target) {
      if (this.canCombine(item, target)) {
        this.combineItems(item, target);
        return;
      }
      // Gently bounce apart if pair has no recipe or includes a leaf
      const dx = item.x - target.x || 1;
      const dy = item.y - target.y || 0;
      const dist = Math.hypot(dx, dy) || 1;
      const push = REPEL_DIST - dist;
      if (push > 0) {
        const clamped = this.clampToWorkspace(
          item.x + (dx / dist) * (push + 14),
          item.y + (dy / dist) * (push + 14)
        );
        item.tx = clamped.x;
        item.ty = clamped.y;
      }
    } else {
      const clamped = this.clampToWorkspace(item.x, item.y);
      item.tx = clamped.x;
      item.ty = clamped.y;
    }
    this.syncButtons();
  }

  handleInput(dt, touches, unclaimedNew) {
    const activeById = new Map();
    for (const t of touches) activeById.set(t.id, t);

    // 1. Continue active workspace/spawned drag
    if (this.drag) {
      const pt = activeById.get(this.drag.pointerId);
      if (pt) {
        this.drag.item.x = pt.x + this.drag.offsetX;
        this.drag.item.y = pt.y + this.drag.offsetY;
        this.drag.item.tx = this.drag.item.x;
        this.drag.item.ty = this.drag.item.y;
        this.hoverTrash = this.drag.item.x >= POOL_X - 6;
        const target = !this.hoverTrash ? this.findCombineTarget(this.drag.item) : null;
        this.hoverTargetId = target ? target.id : null;
      } else {
        this.dropDraggedItem(this.drag);
        this.drag = null;
        this.hoverTargetId = null;
        this.hoverTrash = false;
      }
    }

    // 2. Continue pending pool gesture (scroll vs drag-out vs quick tap vs long-press recipe card)
    if (this.poolGesture) {
      const pt = activeById.get(this.poolGesture.pointerId);
      if (pt) {
        const dx = pt.x - this.poolGesture.startX;
        const dy = pt.y - this.poolGesture.startY;
        if (this.poolGesture.mode === 'pending') {
          this.poolGesture.holdTime += dt;
          if ((dx < -14 && Math.abs(dx) > Math.abs(dy) * 0.85) || pt.x < POOL_X) {
            const spawned = this.makeItem(this.poolGesture.value, pt.x, pt.y, { scale: 1.08 });
            this.items.push(spawned);
            this.drag = {
              pointerId: this.poolGesture.pointerId,
              item: spawned,
              fromPool: true,
              offsetX: 0,
              offsetY: 0,
            };
            this.poolGesture = null;
            this.showToast(spawned.value, false);
            this.syncButtons();
          } else if (Math.abs(dy) > 10 && Math.abs(dy) >= Math.abs(dx)) {
            this.poolGesture.mode = 'scroll';
            this.poolGesture.lastY = pt.y;
            this.scrollY = clamp(this.poolGesture.startScroll - dy, 0, this.getMaxScroll());
            this.scrollVel = dt > 0 ? (-dy / dt) : 0;
          } else if (this.poolGesture.holdTime >= POOL_LONG_PRESS) {
            this.poolGesture.mode = 'card';
            this.showRecipeCard(this.poolGesture.value);
          }
        } else if (this.poolGesture.mode === 'scroll') {
          const stepY = pt.y - this.poolGesture.lastY;
          this.poolGesture.lastY = pt.y;
          this.scrollY = clamp(this.scrollY - stepY, 0, this.getMaxScroll());
          this.scrollVel = dt > 0 ? (-stepY / dt) : 0;
        }
      } else {
        if (this.poolGesture.mode === 'pending' && this.poolGesture.holdTime < POOL_TAP_MAX) {
          this.spawnFromTap(this.poolGesture.value);
        }
        this.poolGesture = null;
      }
    }

    // 3. Continue empty-rail scroll gesture
    if (this.scrollPointer) {
      const pt = activeById.get(this.scrollPointer.pointerId);
      if (pt) {
        const stepY = pt.y - this.scrollPointer.lastY;
        this.scrollPointer.lastY = pt.y;
        this.scrollY = clamp(this.scrollY - stepY, 0, this.getMaxScroll());
        this.scrollVel = dt > 0 ? (-stepY / dt) : 0;
      } else {
        this.scrollPointer = null;
      }
    }

    // 4. Start new pointer interactions
    const newTouches = unclaimedNew || touches.filter((t) => !this.seenPointers.has(t.id));
    for (const t of newTouches) {
      if (this.drag || this.poolGesture || this.scrollPointer) break;
      if (t.x >= POOL_X) {
        this.scrollVel = 0;
        const hit = this.hitTestPool(t.x, t.y);
        if (hit) {
          this.poolGesture = {
            pointerId: t.id,
            index: hit.index,
            value: hit.value,
            startX: t.x,
            startY: t.y,
            lastY: t.y,
            startScroll: this.scrollY,
            holdTime: 0,
            mode: 'pending',
          };
          this.showToast(hit.value, false);
        } else {
          this.scrollPointer = { pointerId: t.id, lastY: t.y };
        }
        continue;
      }

      const item = this.hitTestItem(t.x, t.y);
      if (item) {
        // Bring touched item to top draw order
        this.items = this.items.filter((it) => it.id !== item.id);
        this.items.push(item);
        this.drag = {
          pointerId: t.id,
          item,
          fromPool: false,
          offsetX: item.x - t.x,
          offsetY: item.y - t.y,
        };
        this.showToast(item.value, false);
      }
    }

    // Track occupied inventory cell currently under any finger for red-border debug highlight
    let dbgIdx = null;
    if (!this.drag) {
      for (const t of touches) {
        const hit = this.hitTestPool(t.x, t.y);
        if (hit) {
          dbgIdx = hit.index;
          break;
        }
      }
    }
    this.debugPoolIndex = dbgIdx;

    this.seenPointers = new Set(touches.map((t) => t.id));
  }

  update(dt) {
    // Gentle scroll inertia
    if (!this.scrollPointer && (!this.poolGesture || this.poolGesture.mode !== 'scroll')) {
      if (Math.abs(this.scrollVel) > 4) {
        const maxS = this.getMaxScroll();
        this.scrollY = clamp(this.scrollY + this.scrollVel * dt, 0, maxS);
        this.scrollVel *= Math.exp(-9 * dt);
        if (this.scrollY <= 0 || this.scrollY >= maxS) this.scrollVel = 0;
      } else {
        this.scrollVel = 0;
      }
    } else {
      this.scrollY = clamp(this.scrollY, 0, this.getMaxScroll());
    }

    // Smooth workspace item settle & scale pop-in
    const moveK = 1 - Math.exp(-16 * dt);
    const scaleK = 1 - Math.exp(-14 * dt);
    for (const item of this.items) {
      if (!this.drag || this.drag.item.id !== item.id) {
        const safe = this.repelFromClearGuard(item.tx, item.ty);
        item.tx = safe.x;
        item.ty = safe.y;
        item.x += (item.tx - item.x) * moveK;
        item.y += (item.ty - item.y) * moveK;
      }
      const targetScale = this.drag && this.drag.item.id === item.id ? 1.07 : 1;
      item.scale += (targetScale - item.scale) * scaleK;
    }

    // Update burst particles
    const alive = [];
    for (const b of this.bursts) {
      b.age += dt;
      if (b.age < b.life) alive.push(b);
    }
    this.bursts = alive;

    // Update clear-to-inventory zip animations
    const activeClears = [];
    for (const c of this.clearingItems) {
      c.age += dt;
      if (c.age < c.life) activeClears.push(c);
    }
    this.clearingItems = activeClears;

    // Update top-center toast capsule (stays solid while holding an item or pressing a pool tile)
    if (this.toast) {
      if (this.toast.burstAge >= 0) {
        this.toast.burstAge += dt;
        if (this.toast.burstAge >= this.toast.burstLife) {
          this.toast.burstAge = -1;
        }
      }
      const holdingDrag = this.drag && this.toast.value === this.drag.item.value;
      const holdingPool = this.poolGesture && this.poolGesture.mode === 'pending' && this.toast.value === this.poolGesture.value;
      if (holdingDrag || holdingPool) {
        this.toast.timer = TOAST_LIFE;
      } else {
        this.toast.timer -= dt;
        if (this.toast.timer <= 0) this.toast = null;
      }
    }

    if (this.recipeCard) {
      this.recipeCard.age += dt;
    }
  }

  resetDemo() {
    this.pool = INITIAL_POOL.slice();
    this.items = [];
    this.bursts = [];
    this.clearingItems = [];
    this.toast = null;
    this.recipeCard = null;
    this.drag = null;
    this.debugPoolIndex = null;
    this.hoverTargetId = null;
    this.hoverTrash = false;
    this.scrollY = 0;
    this.scrollVel = 0;
    this.demoPhase = 'spawn1';
    this.demoTimer = 0.65;
  }

  drawDemo(dt) {
    this.simTime += dt;
    this.demoTimer -= dt;

    const demoY = 220;
    if (this.demoPhase === 'spawn1' && this.demoTimer <= 0) {
      const a = this.makeItem('flint', 180, demoY, { scale: 1.25 });
      const b = this.makeItem('stone', 396, demoY, { scale: 1.25 });
      this.items = [a, b];
      this.demoPhase = 'merge1';
      this.demoTimer = 1.1;
    } else if (this.demoPhase === 'merge1' && this.demoTimer <= 0) {
      const [a, b] = this.items;
      if (a && b) {
        a.tx = 288;
        b.tx = 288;
      }
      this.demoPhase = 'combine1';
      this.demoTimer = 0.36;
    } else if (this.demoPhase === 'combine1' && this.demoTimer <= 0) {
      if (this.items.length >= 2) this.combineItems(this.items[0], this.items[1]);
      this.demoPhase = 'spawn2';
      this.demoTimer = 1.15;
    } else if (this.demoPhase === 'spawn2' && this.demoTimer <= 0) {
      const plant = this.makeItem('plant', 430, demoY, { scale: 1.25 });
      this.items.push(plant);
      this.demoPhase = 'merge2';
      this.demoTimer = 0.95;
    } else if (this.demoPhase === 'merge2' && this.demoTimer <= 0) {
      if (this.items.length >= 2) {
        this.items[0].tx = 288;
        this.items[1].tx = 288;
      }
      this.demoPhase = 'combine2';
      this.demoTimer = 0.36;
    } else if (this.demoPhase === 'combine2' && this.demoTimer <= 0) {
      if (this.items.length >= 2) this.combineItems(this.items[0], this.items[1]);
      this.demoPhase = 'pause';
      this.demoTimer = 2.6;
    } else if (this.demoPhase === 'pause' && this.demoTimer <= 0) {
      this.resetDemo();
    }

    this.update(dt);
    this.renderGame(false);
  }

  drawPlay(dt, fingers) {
    this.simTime += dt;
    const touches = fingers && fingers.touches ? fingers.touches : [];
    if (this.mode === 'tree') {
      this.handleTreeInput(touches);
      this.renderTree();
      return;
    }

    // Purge lifted pointers that were swallowed when dismissing the modal
    const liveIds = new Set(touches.map((t) => t.id));
    for (const id of Array.from(this.modalSwallowIds)) {
      if (!liveIds.has(id)) this.modalSwallowIds.delete(id);
    }

    // Modal recipe card blocks all underlying UI; any new tap anywhere dismisses it
    if (this.recipeCard) {
      const hasNew = touches.some((t) => !this.seenPointers.has(t.id));
      if (hasNew) {
        this.dismissRecipeCard();
        for (const t of touches) this.modalSwallowIds.add(t.id);
        this.poolGesture = null;
        this.drag = null;
        this.scrollPointer = null;
        this.debugPoolIndex = null;
      }
      this.seenPointers = liveIds;
      this.update(dt);
      this.renderGame(true);
      return;
    }

    const activeTouches = this.modalSwallowIds.size > 0
      ? touches.filter((t) => !this.modalSwallowIds.has(t.id))
      : touches;
    const { unclaimedNew } = this.buttonGroup.handleInput(activeTouches);
    this.handleInput(dt, activeTouches, unclaimedNew);
    this.seenPointers = liveIds;
    this.update(dt);
    this.renderGame(true);
  }

  isItemExhausted(id) {
    if (isLeafItem(id)) return false;
    const outputs = OUTPUTS_BY_INPUT.get(id);
    if (!outputs || outputs.size === 0) return false;
    for (const out of outputs) {
      if (!this.pool.includes(out)) return false;
    }
    return true;
  }

  drawTile(ctx, x, y, w, h, value, opts = {}) {
    const p = this.fw.palette;
    const isLeaf = isLeafItem(value);
    const isDone = !isLeaf && !!opts.exhausted;
    const isStarter = !isLeaf && !isDone && isStarterItem(value);
    const compact = w <= 92;
    const r = 16;

    ctx.save();
    ctx.translate(x, y);
    if (opts.scale && opts.scale !== 1) ctx.scale(opts.scale, opts.scale);

    // Subtle drop shadow
    roundRect(ctx, -w / 2 + 2, -h / 2 + (opts.lifted ? 8 : 4), w, h, r);
    ctx.fillStyle = opts.lifted ? 'rgba(0, 0, 0, 0.28)' : (isDone ? 'rgba(0, 0, 0, 0.10)' : 'rgba(0, 0, 0, 0.16)');
    ctx.fill();

    // Hover ring preview when another tile is dragged over this one
    if (opts.hoverValid || opts.hoverInvalid) {
      roundRect(ctx, -w / 2 - 5, -h / 2 - 5, w + 10, h + 10, r + 4);
      ctx.strokeStyle = opts.hoverValid ? '#4ADE80' : '#F87171';
      ctx.lineWidth = 4;
      ctx.stroke();
    }

    // Tile body (leaves: warm gold; done non-leaves: muted dashed slate; true primitives: teal double-border; active intermediates: white)
    roundRect(ctx, -w / 2, -h / 2, w, h, r);
    ctx.fillStyle = isLeaf ? '#FEF3C7' : isDone ? '#E2E8F0' : isStarter ? '#99F6E4' : (p.surface || '#FFFFFF');
    ctx.fill();
    ctx.save();
    ctx.lineWidth = isLeaf ? 3.5 : isDone ? 2.4 : isStarter ? 3.5 : 2;
    ctx.strokeStyle = isLeaf ? '#D97706' : isDone ? '#94A3B8' : isStarter ? '#0F766E' : (p.border || '#C4B5FD');
    if (isDone && typeof ctx.setLineDash === 'function') ctx.setLineDash([7, 5]);
    ctx.stroke();
    ctx.restore();

    if (isLeaf) {
      roundRect(ctx, -w / 2 + 5, -h / 2 + 5, w - 10, h - 10, r - 4);
      ctx.lineWidth = 1.5;
      ctx.strokeStyle = 'rgba(217, 119, 6, 0.55)';
      ctx.stroke();
      const gx = compact ? w / 2 - 14 : w / 2 - 17;
      const gy = compact ? -h / 2 + 14 : -h / 2 + 17;
      drawLeafGlyph(ctx, gx, gy, compact ? 6.2 : 8, '#16A34A', '#DCFCE7');
    } else if (isDone) {
      const gx = compact ? w / 2 - 14 : w / 2 - 17;
      const gy = compact ? -h / 2 + 14 : -h / 2 + 17;
      drawDoneBadge(ctx, gx, gy, compact ? 8.5 : 10);
    } else if (isStarter) {
      roundRect(ctx, -w / 2 + 5, -h / 2 + 5, w - 10, h - 10, r - 4);
      ctx.lineWidth = 1.5;
      ctx.strokeStyle = 'rgba(15, 118, 110, 0.4)';
      ctx.stroke();
      const gx = compact ? w / 2 - 14 : w / 2 - 17;
      const gy = compact ? -h / 2 + 14 : -h / 2 + 17;
      const ds = compact ? 5.5 : 7;
      ctx.beginPath();
      ctx.moveTo(gx, gy - ds);
      ctx.lineTo(gx + ds, gy);
      ctx.lineTo(gx, gy + ds);
      ctx.lineTo(gx - ds, gy);
      ctx.closePath();
      ctx.fillStyle = '#0F766E';
      ctx.fill();
    }

    const iconSize = Math.min(w, h) * 0.72;
    if (isDone) {
      ctx.save();
      ctx.globalAlpha = 0.68;
      drawItemIcon(ctx, 0, 1, iconSize, value);
      ctx.restore();
    } else {
      drawItemIcon(ctx, 0, 1, iconSize, value);
    }

    ctx.restore();
  }

  drawBursts(ctx) {
    for (const b of this.bursts) {
      const t = clamp(b.age / b.life, 0, 1);
      const fade = 1 - t;
      const ease = 1 - Math.pow(1 - t, 3);

      ctx.save();
      ctx.globalAlpha = fade;

      const ringR = (b.isLeaf ? 118 : b.isNew ? 92 : 66) * ease + 24;
      ctx.beginPath();
      ctx.arc(b.x, b.y, ringR, 0, Math.PI * 2);
      ctx.strokeStyle = b.isLeaf ? '#FACC15' : b.isNew ? '#F59E0B' : '#FFFFFF';
      ctx.lineWidth = (b.isLeaf ? 7 : 5) * (1 - t * 0.65);
      ctx.stroke();

      if (b.isLeaf || b.isNew) {
        ctx.beginPath();
        ctx.arc(b.x, b.y, ringR * 0.68, 0, Math.PI * 2);
        ctx.strokeStyle = b.isLeaf ? '#4ADE80' : '#FFFFFF';
        ctx.lineWidth = 3 * fade;
        ctx.stroke();
      }

      for (const s of b.sparks) {
        const sx = b.x + s.dx * ease * 0.65;
        const sy = b.y + s.dy * ease * 0.65;
        ctx.beginPath();
        ctx.arc(sx, sy, s.r * (0.4 + 0.6 * fade), 0, Math.PI * 2);
        ctx.fillStyle = s.color;
        ctx.fill();
      }

      if (b.label) {
        ctx.fillStyle = b.isLeaf ? '#FEF08A' : '#FFFFFF';
        ctx.font = '800 28px system-ui, -apple-system, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(b.label, b.x, b.y - 54 - 38 * ease);
      }

      ctx.restore();
    }
  }

  renderTree() {
    const { ctx, width, height } = this.fw;
    const cam = this.treeCam;

    const drawScaledTile = (x, y, size, id) => {
      const s = size / TREE_TILE_SIZE;
      ctx.save();
      ctx.translate(x, y);
      ctx.scale(s, s);
      this.drawTile(ctx, 0, 0, TREE_TILE_SIZE, TREE_TILE_SIZE, id);
      ctx.restore();
    };

    const drawArrowHead = (x, y, color) => {
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x - 11, y - 7);
      ctx.lineTo(x - 11, y + 7);
      ctx.closePath();
      ctx.fillStyle = color;
      ctx.fill();
    };

    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, width, height);

    ctx.save();
    ctx.translate(cam.panX, cam.panY);
    ctx.scale(cam.zoom, cam.zoom);

    // Wide landscape outer sheet
    roundRect(ctx, 18, 18, ITEM_TREE.worldW - 36, ITEM_TREE.worldH - 36, 28);
    ctx.fillStyle = '#F8FAFC';
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = '#E2E8F0';
    ctx.stroke();

    // Title & legend bar
    ctx.fillStyle = '#0F172A';
    ctx.font = '800 44px system-ui, -apple-system, sans-serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.fillText(`Caveman → Modern Tree (${MAX_ITEMS} Items)`, 64, 50);
    ctx.fillStyle = '#475569';
    ctx.font = '600 22px system-ui, -apple-system, sans-serif';
    const interDesc = ITEM_TREE.tbdIntermediateCount > 0
      ? `${ITEM_TREE.intermediateCount} intermediates (${ITEM_TREE.tbdIntermediateCount} TBD)`
      : `${ITEM_TREE.intermediateCount} intermediates`;
    const leafDesc = ITEM_TREE.tbdLeafCount > 0
      ? `${ITEM_TREE.leafCount} leaves (${ITEM_TREE.craftedLeafCount} crafted, ${ITEM_TREE.tbdLeafCount} TBD)`
      : `${ITEM_TREE.leafCount} leaves`;
    ctx.fillText(
      `${ITEM_TREE.starterCount} true primitives  ·  ${interDesc}  ·  ${leafDesc}  ·  ${ITEM_TREE.recipeCount} recipes`,
      64,
      106
    );

    const rightEdge = ITEM_TREE.worldW - 64;
    const legend = [
      { label: `STARTERS (${ITEM_TREE.starterCount})`, bg: '#CCFBF1', stroke: '#0F766E', text: '#115E59', w: 184 },
      { label: `INTERMEDIATES (${ITEM_TREE.intermediateCount})`, bg: '#F5F3FF', stroke: '#7C3AED', text: '#5B21B6', w: 238 },
      { label: `LEAVES (${ITEM_TREE.leafCount})`, bg: '#FFFBEB', stroke: '#D97706', text: '#92400E', w: 184 },
    ];
    let lx = rightEdge - (legend.reduce((sum, lg) => sum + lg.w, 0) + (legend.length - 1) * 18);
    for (const lg of legend) {
      roundRect(ctx, lx, 76, lg.w, 40, 20);
      ctx.fillStyle = lg.bg;
      ctx.fill();
      ctx.lineWidth = 2;
      ctx.strokeStyle = lg.stroke;
      ctx.stroke();
      ctx.fillStyle = lg.text;
      ctx.font = '800 15px system-ui, -apple-system, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(lg.label, lx + lg.w / 2, 96);
      lx += lg.w + 18;
    }

    // Dynamic section headers
    ctx.font = '800 22px system-ui, -apple-system, sans-serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    for (const h of ITEM_TREE.headers) {
      ctx.fillStyle = h.color;
      ctx.fillText(h.text, h.x, h.y);
    }

    // Draw every item card
    for (const card of ITEM_TREE.cards) {
      const isStarter = card.tier === 'starter';
      const isTbdInter = card.tier === 'intermediate-tbd';
      const isTbdLeaf = card.tier === 'leaf-tbd';
      const isLeaf = card.tier === 'leaf' || isTbdLeaf;
      const accent = isStarter ? '#0F766E' : isLeaf ? '#D97706' : '#7C3AED';
      const lineCol = isStarter ? '#14B8A6' : isLeaf ? '#F59E0B' : '#8B5CF6';
      const cardBg = isTbdLeaf ? '#FFFBEB' : isLeaf ? '#FFFDF5' : isStarter ? '#F0FDFA' : '#FFFFFF';
      const cardStroke = isStarter ? '#5EEAD4' : isTbdLeaf ? '#F59E0B' : isLeaf ? '#FDE68A' : isTbdInter ? '#A78BFA' : '#DDD6FE';

      // Soft shadow & card body
      roundRect(ctx, card.x + 2, card.y + 4, card.w, card.h, 20);
      ctx.fillStyle = 'rgba(15, 23, 42, 0.05)';
      ctx.fill();

      roundRect(ctx, card.x, card.y, card.w, card.h, 20);
      ctx.fillStyle = cardBg;
      ctx.fill();
      ctx.lineWidth = 2.5;
      ctx.strokeStyle = cardStroke;
      ctx.stroke();

      if (isStarter) {
        const cx = card.x + card.w / 2;
        const cy = card.y + 62;
        const sSize = 80;
        drawScaledTile(cx, cy, sSize, card.id);

        ctx.fillStyle = '#0F172A';
        ctx.font = '800 22px system-ui, -apple-system, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'top';
        ctx.fillText(getItemName(card.id), cx, cy + sSize / 2 + 10);
        ctx.fillStyle = '#0F766E';
        ctx.font = '700 14px system-ui, -apple-system, sans-serif';
        ctx.fillText('true primitive', cx, cy + sSize / 2 + 36);
        continue;
      }

      if (isTbdLeaf || isTbdInter) {
        const iconX = card.x + 82;
        const iconY = card.y + card.h / 2;
        drawScaledTile(iconX, iconY, 86, card.id);

        const textX = card.x + 146;
        ctx.textAlign = 'left';
        ctx.textBaseline = 'middle';
        ctx.fillStyle = isTbdLeaf ? '#78350F' : '#1E1B4B';
        ctx.font = '800 26px system-ui, -apple-system, sans-serif';
        ctx.fillText(getItemName(card.id), textX, iconY - 14);
        ctx.fillStyle = isTbdLeaf ? '#B45309' : '#6D28D9';
        ctx.font = '700 15px system-ui, -apple-system, sans-serif';
        ctx.fillText(isTbdLeaf ? 'leaf · recipe TBD' : 'intermediate · recipe TBD (in pool)', textX, iconY + 18);
        continue;
      }

      // Recipe card: [input A] + [input B] ──▶ [output] (supports multiple recipes via bracket)
      const recipes = card.recipes;
      const multi = recipes.length > 1;
      const inSize = multi ? 46 : 68;
      const outSize = 82;
      const outX = card.x + card.w - 82;
      const outY = card.y + card.h / 2 - 14;
      const in1X = card.x + (multi ? 64 : 70);
      const plusX = in1X + (multi ? 56 : 62);
      const in2X = plusX + (multi ? 56 : 62);
      const arrowStartX = in2X + inSize / 2 + 16;
      const arrowEndX = outX - outSize / 2 - 16;

      const rowYs = multi
        ? recipes.map((_, i) => {
            const span = Math.min(card.h - 76, (recipes.length - 1) * 76);
            const startY = card.y + (card.h - span) / 2 - 8;
            return startY + (recipes.length === 1 ? 0 : (span * i) / (recipes.length - 1));
          })
        : [outY];

      // Connector arrow / orthogonal bracket
      ctx.save();
      ctx.strokeStyle = lineCol;
      ctx.lineWidth = multi ? 3.5 : 4;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      if (!multi) {
        ctx.beginPath();
        ctx.moveTo(arrowStartX, rowYs[0]);
        ctx.lineTo(arrowEndX - 6, rowYs[0]);
        ctx.stroke();
        drawArrowHead(arrowEndX, rowYs[0], accent);
      } else {
        const spineX = arrowStartX + (arrowEndX - arrowStartX) * 0.52;
        const topY = rowYs[0];
        const botY = rowYs[rowYs.length - 1];
        const midY = (topY + botY) / 2;
        for (const ry of rowYs) {
          ctx.beginPath();
          ctx.moveTo(arrowStartX, ry);
          ctx.lineTo(spineX, ry);
          ctx.stroke();
        }
        ctx.beginPath();
        ctx.moveTo(spineX, topY);
        ctx.lineTo(spineX, botY);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(spineX, midY);
        ctx.lineTo(arrowEndX - 6, midY);
        ctx.stroke();
        drawArrowHead(arrowEndX, midY, accent);
      }
      ctx.restore();

      // Input tiles + labels for every recipe row
      recipes.forEach(([a, b], i) => {
        const ry = rowYs[i];
        drawScaledTile(in1X, ry, inSize, a);
        drawScaledTile(in2X, ry, inSize, b);
        ctx.fillStyle = '#475569';
        ctx.font = multi
          ? '800 24px system-ui, -apple-system, sans-serif'
          : '800 30px system-ui, -apple-system, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('+', plusX, ry + 1);

        ctx.fillStyle = '#334155';
        ctx.font = multi
          ? '700 13px system-ui, -apple-system, sans-serif'
          : '700 16px system-ui, -apple-system, sans-serif';
        ctx.textBaseline = 'top';
        ctx.fillText(getItemName(a), in1X, ry + inSize / 2 + (multi ? 4 : 9));
        ctx.fillText(getItemName(b), in2X, ry + inSize / 2 + (multi ? 4 : 9));
      });

      // Output tile + name + tier label
      drawScaledTile(outX, outY, outSize, card.id);
      const outName = getItemName(card.id);
      ctx.fillStyle = isLeaf ? '#78350F' : '#0F172A';
      ctx.font = outName.length > 10
        ? '800 16px system-ui, -apple-system, sans-serif'
        : '800 22px system-ui, -apple-system, sans-serif';
      ctx.fillText(outName, outX, outY + outSize / 2 + 8);
      ctx.fillStyle = isLeaf ? '#B45309' : '#6D28D9';
      ctx.font = '600 14px system-ui, -apple-system, sans-serif';
      const tierText = isLeaf ? 'leaf' : 'intermediate';
      ctx.fillText(multi ? `${tierText} · ${recipes.length} ways` : tierText, outX, outY + outSize / 2 + 34);
    }

    ctx.restore();

    // Fixed bottom camera hint & zoom readout
    const pillText = `Drag to pan · Pinch to zoom · ${Math.round(cam.zoom * 100)}%`;
    ctx.save();
    ctx.font = '600 15px system-ui, -apple-system, sans-serif';
    const pw = (typeof ctx.measureText === 'function' ? ctx.measureText(pillText).width : pillText.length * 8) + 28;
    const ph = 32;
    const px = (width - pw) / 2;
    const py = height - ph - 16;
    roundRect(ctx, px, py, pw, ph, ph / 2);
    ctx.fillStyle = 'rgba(15, 23, 42, 0.78)';
    ctx.fill();
    ctx.fillStyle = '#F8FAFC';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(pillText, width / 2, py + ph / 2 + 0.5);
    ctx.restore();
  }

  renderGame(showControls) {
    const { ctx, width, height, palette: p } = this.fw;

    // Left crafting workspace background
    ctx.fillStyle = p.bg;
    ctx.fillRect(0, 0, width, height);

    if (this.items.length === 0) {
      ctx.save();
      ctx.fillStyle = contrastInk(p);
      ctx.globalAlpha = 0.28;
      ctx.font = '700 26px system-ui, -apple-system, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('Drag items here', POOL_X / 2, height / 2);
      ctx.restore();
    }

    // Right-hand scrollable pool rail
    ctx.save();
    ctx.fillStyle = this.hoverTrash ? 'rgba(220, 38, 38, 0.28)' : 'rgba(0, 0, 0, 0.14)';
    ctx.fillRect(POOL_X, 0, POOL_W, height);
    ctx.strokeStyle = this.hoverTrash ? '#F87171' : (typeof p.rgba === 'function' ? p.rgba('bright', 0.28) : 'rgba(255,255,255,0.28)');
    ctx.lineWidth = this.hoverTrash ? 4 : 2;
    ctx.beginPath();
    ctx.moveTo(POOL_X, 0);
    ctx.lineTo(POOL_X, height);
    ctx.stroke();

    ctx.beginPath();
    ctx.rect(POOL_X, 0, POOL_W, height);
    ctx.clip();

    for (let i = 0; i < this.pool.length; i++) {
      const r = this.getPoolTileRect(i);
      if (r.y + r.h < -16 || r.y > height + 16) continue;
      const id = this.pool[i];
      this.drawTile(ctx, r.x + r.w / 2, r.y + r.h / 2, r.w, r.h, id, {
        exhausted: this.isItemExhausted(id),
      });
      if (this.debugPoolIndex === i) {
        roundRect(ctx, r.x - 3, r.y - 3, r.w + 6, r.h + 6, 18);
        ctx.strokeStyle = '#EF4444';
        ctx.lineWidth = 4.5;
        ctx.stroke();
      }
    }

    // Subtle vertical scrollbar thumb when content overflows
    const maxScroll = this.getMaxScroll();
    if (maxScroll > 0) {
      const trackH = height - 24;
      const thumbH = Math.max(48, trackH * (height / (height + maxScroll)));
      const thumbY = 12 + (trackH - thumbH) * (this.scrollY / maxScroll);
      roundRect(ctx, width - 10, thumbY, 6, thumbH, 3);
      ctx.fillStyle = 'rgba(255, 255, 255, 0.45)';
      ctx.fill();
    }
    ctx.restore();

    // Workspace items (draw dragged item last so it floats on top)
    const draggedId = this.drag ? this.drag.item.id : null;
    for (const item of this.items) {
      if (item.id === draggedId) continue;
      const isHover = item.id === this.hoverTargetId;
      const hoverValid = isHover && this.drag && this.canCombine(this.drag.item, item);
      const hoverInvalid = isHover && this.drag && !this.canCombine(this.drag.item, item);
      this.drawTile(ctx, item.x, item.y, ITEM_W, ITEM_H, item.value, {
        scale: item.scale,
        hoverValid,
        hoverInvalid,
        exhausted: this.isItemExhausted(item.value),
      });
    }

    if (this.drag) {
      const item = this.drag.item;
      this.drawTile(ctx, item.x, item.y, ITEM_W, ITEM_H, item.value, {
        scale: item.scale,
        lifted: true,
        exhausted: this.isItemExhausted(item.value),
      });
    }

    // Clear-to-inventory zip animations
    for (const c of this.clearingItems) {
      const t = clamp(c.age / c.life, 0, 1);
      const ease = t * t * t;
      const idx = this.pool.indexOf(c.value);
      let tx = POOL_X + POOL_W / 2;
      let ty = height / 2;
      let tw = POOL_TILE_SIZE;
      let th = POOL_TILE_SIZE;
      if (idx >= 0) {
        const r = this.getPoolTileRect(idx);
        tx = r.x + r.w / 2;
        ty = r.y + r.h / 2;
        tw = r.w;
        th = r.h;
      }
      const x = c.startX + (tx - c.startX) * ease;
      const y = c.startY + (ty - c.startY) * ease;
      const w = ITEM_W + (tw - ITEM_W) * ease;
      const h = ITEM_H + (th - ITEM_H) * ease;
      ctx.save();
      ctx.globalAlpha = t < 0.7 ? 1 : 1 - (t - 0.7) / 0.3 * 0.85;
      this.drawTile(ctx, x, y, w, h, c.value, {
        scale: 1 - ease * 0.14,
        exhausted: this.isItemExhausted(c.value),
      });
      ctx.restore();
    }

    this.drawBursts(ctx);
    this.drawToast(ctx);

    if (showControls) {
      this.buttonGroup.draw(ctx, p);
    }

    this.drawRecipeCard(ctx);
  }

  drawToast(ctx) {
    const t = this.toast;
    if (!t) return;
    const alpha = t.timer >= TOAST_FADE ? 1 : clamp(t.timer / TOAST_FADE, 0, 1);
    if (alpha <= 0.01) return;

    const iconScale = 0.42;
    const iconSize = POOL_TILE_SIZE * iconScale; // ~37px
    const padLeft = 10;
    const gap = 12;
    const padRight = 20;
    const maxW = POOL_X - 28; // 548px inside left workspace
    const maxTextW = maxW - padLeft - iconSize - gap - padRight;

    ctx.save();
    ctx.globalAlpha = alpha;
    let fontSize = 24;
    let font = `700 ${fontSize}px system-ui, -apple-system, sans-serif`;
    ctx.font = font;
    let textW = typeof ctx.measureText === 'function' ? ctx.measureText(t.label).width : t.label.length * fontSize * 0.58;
    while (textW > maxTextW && fontSize > 13) {
      fontSize -= 1;
      font = `700 ${fontSize}px system-ui, -apple-system, sans-serif`;
      ctx.font = font;
      textW = typeof ctx.measureText === 'function' ? ctx.measureText(t.label).width : t.label.length * fontSize * 0.58;
    }
    const clampedTextW = Math.min(textW, maxTextW);

    const h = 50;
    const w = padLeft + iconSize + gap + clampedTextW + padRight;
    const cx = POOL_X / 2;
    const cy = 54;
    const x = cx - w / 2;
    const y = cy - h / 2;

    // Expanding capsule-shaped magic burst on crafting (mirrors workspace circle burst)
    if (t.burstAge >= 0 && t.burstAge < t.burstLife) {
      const bt = clamp(t.burstAge / t.burstLife, 0, 1);
      const bfade = 1 - bt;
      const bease = 1 - Math.pow(1 - bt, 3);
      const pad = (t.isLeaf ? 28 : t.isNew ? 22 : 16) * bease + 2;

      ctx.save();
      ctx.globalAlpha = alpha * bfade;

      const bw = w + pad * 2;
      const bh = h + pad * 2;
      roundRect(ctx, x - pad, y - pad, bw, bh, bh / 2);
      ctx.strokeStyle = t.isLeaf ? '#FACC15' : t.isNew ? '#F59E0B' : '#FFFFFF';
      ctx.lineWidth = (t.isLeaf ? 7 : 5) * (1 - bt * 0.65);
      ctx.stroke();

      if (t.isLeaf || t.isNew) {
        const pad2 = pad * 0.62;
        const bh2 = h + pad2 * 2;
        roundRect(ctx, x - pad2, y - pad2, w + pad2 * 2, bh2, bh2 / 2);
        ctx.strokeStyle = t.isLeaf ? '#4ADE80' : '#FFFFFF';
        ctx.lineWidth = 3 * bfade;
        ctx.stroke();
      }
      ctx.restore();
    }

    // Subtle capsule shadow
    roundRect(ctx, x + 1, y + 3, w, h, h / 2);
    ctx.fillStyle = 'rgba(0, 0, 0, 0.28)';
    ctx.fill();

    // Dark crisp pill capsule for high contrast over any background
    roundRect(ctx, x, y, w, h, h / 2);
    ctx.fillStyle = 'rgba(15, 23, 42, 0.88)';
    ctx.fill();
    ctx.lineWidth = t.isNew ? 3 : 2;
    ctx.strokeStyle = t.isNew ? '#FACC15' : t.isLeaf ? '#D97706' : 'rgba(255, 255, 255, 0.32)';
    ctx.stroke();

    // Tiny replica of the tile's own icon inside the left end of the capsule
    const iconX = x + padLeft + iconSize / 2;
    ctx.save();
    ctx.translate(iconX, cy);
    ctx.scale(iconScale, iconScale);
    this.drawTile(ctx, 0, 0, POOL_TILE_SIZE, POOL_TILE_SIZE, t.value);
    ctx.restore();

    // Item name text
    ctx.fillStyle = t.isNew ? '#FEF08A' : '#F8FAFC';
    ctx.font = font;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(t.label, x + padLeft + iconSize + gap, cy + 1, maxTextW);

    ctx.restore();
  }

  drawRecipeCard(ctx) {
    const rc = this.recipeCard;
    if (!rc) return;
    const id = rc.id;
    const recipes = RECIPES_BY_OUTPUT.get(id) || [];
    const isStarter = isStarterItem(id);
    const isLeaf = isLeafItem(id);
    const cr = this.getRecipeCardRect(id);

    const t = clamp(rc.age / 0.16, 0, 1);
    const ease = 1 - Math.pow(1 - t, 3);
    const scale = 0.86 + 0.14 * ease;

    // Full-screen modal dim scrim above board, pool, and Clear button
    ctx.save();
    ctx.fillStyle = `rgba(15, 23, 42, ${(0.42 * ease).toFixed(3)})`;
    ctx.fillRect(0, 0, this.fw.width, this.fw.height);
    ctx.restore();

    const accent = isStarter ? '#0F766E' : isLeaf ? '#D97706' : '#7C3AED';
    const bg = isStarter ? '#F0FDFA' : isLeaf ? '#FFFDF5' : '#FFFFFF';
    const titleText = isStarter
      ? 'TRUE PRIMITIVE'
      : isLeaf
        ? (recipes.length > 1 ? `LEAF · ${recipes.length} WAYS` : 'LEAF')
        : (recipes.length > 1 ? `INTERMEDIATE · ${recipes.length} WAYS` : 'INTERMEDIATE');

    ctx.save();
    ctx.globalAlpha = ease;
    ctx.translate(cr.cx, cr.cy);
    ctx.scale(scale, scale);
    ctx.translate(-cr.cx, -cr.cy);

    // Drop shadow
    roundRect(ctx, cr.x + 3, cr.y + 8, cr.w, cr.h, 24);
    ctx.fillStyle = 'rgba(15, 23, 42, 0.26)';
    ctx.fill();

    // Card surface & accent border
    roundRect(ctx, cr.x, cr.y, cr.w, cr.h, 24);
    ctx.fillStyle = bg;
    ctx.fill();
    ctx.lineWidth = 3.5;
    ctx.strokeStyle = accent;
    ctx.stroke();

    // Tier label header
    ctx.fillStyle = accent;
    ctx.font = '800 14px system-ui, -apple-system, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(titleText, cr.cx, cr.y + 24);

    if (recipes.length === 0) {
      // Primitive or recipe-TBD item shown by itself
      this.drawTile(ctx, cr.cx, cr.cy - 24, 96, 96, id);
      ctx.fillStyle = '#0F172A';
      ctx.font = '800 26px system-ui, -apple-system, sans-serif';
      ctx.textBaseline = 'top';
      ctx.fillText(getItemName(id), cr.cx, cr.cy + 34);
      ctx.fillStyle = isStarter ? '#0F766E' : '#64748B';
      ctx.font = '600 15px system-ui, -apple-system, sans-serif';
      ctx.fillText(isStarter ? 'Starting element' : 'Recipe TBD', cr.cx, cr.cy + 66);
    } else if (recipes.length === 1) {
      // Classic A + B = C row
      const [a, b] = recipes[0];
      const rowY = cr.cy - 10;
      const inSize = 84;
      const outSize = 92;
      const aX = cr.x + 76;
      const plusX = cr.x + 150;
      const bX = cr.x + 224;
      const eqX = cr.x + 306;
      const outX = cr.x + 404;

      this.drawTile(ctx, aX, rowY, inSize, inSize, a);
      this.drawTile(ctx, bX, rowY, inSize, inSize, b);
      this.drawTile(ctx, outX, rowY, outSize, outSize, id);

      ctx.fillStyle = '#475569';
      ctx.font = '800 34px system-ui, -apple-system, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('+', plusX, rowY + 2);
      ctx.fillText('=', eqX, rowY + 2);

      ctx.fillStyle = '#334155';
      ctx.font = '700 15px system-ui, -apple-system, sans-serif';
      ctx.textBaseline = 'top';
      ctx.fillText(getItemName(a), aX, rowY + inSize / 2 + 10);
      ctx.fillText(getItemName(b), bX, rowY + inSize / 2 + 10);
      const outName = getItemName(id);
      ctx.fillStyle = isLeaf ? '#78350F' : '#0F172A';
      ctx.font = outName.length > 10
        ? '800 15px system-ui, -apple-system, sans-serif'
        : '800 18px system-ui, -apple-system, sans-serif';
      ctx.fillText(outName, outX, rowY + outSize / 2 + 8);
    } else {
      // Multi-recipe card (e.g. Roast = Deer + Campfire / Cow + Campfire)
      const inSize = 68;
      const outSize = 92;
      const aX = cr.x + 68;
      const plusX = cr.x + 132;
      const bX = cr.x + 196;
      const bracketStartX = bX + inSize / 2 + 12;
      const eqX = cr.x + 306;
      const outX = cr.x + 404;
      const outY = cr.cy - 6;

      const span = Math.min(cr.h - 148, (recipes.length - 1) * 114);
      const startY = cr.cy - 10 - span / 2;
      const rowYs = recipes.map((_, i) => startY + (span * i) / (recipes.length - 1));
      const spineX = bracketStartX + 26;
      const topY = rowYs[0];
      const botY = rowYs[rowYs.length - 1];
      const midY = (topY + botY) / 2;

      // Orthogonal bracket joining recipe rows into '='
      ctx.save();
      ctx.strokeStyle = accent;
      ctx.lineWidth = 3.5;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      for (const ry of rowYs) {
        ctx.beginPath();
        ctx.moveTo(bracketStartX, ry);
        ctx.lineTo(spineX, ry);
        ctx.stroke();
      }
      ctx.beginPath();
      ctx.moveTo(spineX, topY);
      ctx.lineTo(spineX, botY);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(spineX, midY);
      ctx.lineTo(eqX - 18, midY);
      ctx.stroke();
      ctx.restore();

      recipes.forEach(([a, b], i) => {
        const ry = rowYs[i];
        this.drawTile(ctx, aX, ry, inSize, inSize, a);
        this.drawTile(ctx, bX, ry, inSize, inSize, b);
        ctx.fillStyle = '#475569';
        ctx.font = '800 28px system-ui, -apple-system, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('+', plusX, ry + 1);
        ctx.fillStyle = '#334155';
        ctx.font = '700 14px system-ui, -apple-system, sans-serif';
        ctx.textBaseline = 'top';
        ctx.fillText(getItemName(a), aX, ry + inSize / 2 + 6);
        ctx.fillText(getItemName(b), bX, ry + inSize / 2 + 6);
      });

      ctx.fillStyle = '#475569';
      ctx.font = '800 34px system-ui, -apple-system, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('=', eqX, midY + 2);

      this.drawTile(ctx, outX, outY, outSize, outSize, id);
      ctx.fillStyle = isLeaf ? '#78350F' : '#0F172A';
      ctx.font = '800 18px system-ui, -apple-system, sans-serif';
      ctx.textBaseline = 'top';
      ctx.fillText(getItemName(id), outX, outY + outSize / 2 + 8);
    }

    // Dismiss hint
    ctx.fillStyle = '#64748B';
    ctx.font = '600 13px system-ui, -apple-system, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('Tap anywhere to dismiss', cr.cx, cr.y + cr.h - 20);

    ctx.restore();
  }
}

export const APP_OPTIONS = {
  title: 'Alchemy',
  backUrl: '../',
  paletteKey: 'alchemy',
};
