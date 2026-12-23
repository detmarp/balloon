// Demo sandbox for iterating on shared chip mechanics and reusable canvas controls.
import { roundRect } from '../core/ui.js';
import {
  CHIP_R,
  STACK_STEP_Y,
  CHIP_DEFS,
  ChipTable,
  chipClamp,
  formatChipValue,
  sumChips,
  sortChipsLargestFirst,
  amountToChips,
  drawChip,
} from '../shared/chips.js';
import { CanvasButtonGroup } from '../shared/buttons.js';

// Vertical board sections (800×800 logical canvas)
const TOP_BAR_Y = 14;
const TOP_BAR_H = 104;

const BUCKETS_Y = 132;
const BUCKETS_H = 276;
const BUCKET_GAP = 16;
const BUCKET_PAD_X = 20;
const BUCKET_W = (800 - BUCKET_PAD_X * 2 - BUCKET_GAP * 2) / 3;
const BUCKET_CHIP_SCALE = 0.5;
const BUCKET_CHIP_R = CHIP_R * BUCKET_CHIP_SCALE; // 23 px
const BUCKET_INSET_X = BUCKET_CHIP_R + 10; // 33 px from left/right bucket border
const BUCKET_INSET_TOP = BUCKET_CHIP_R + 20; // 43 px from top border (room for stack height)
const BUCKET_INSET_BOT = BUCKET_CHIP_R + 7 + 34 + 34; // 98 px from bottom (bubble + label clearance)

const BUCKETS = [
  { id: 'lose', label: 'lose', mult: 0, tint: 'rgba(220, 38, 38, 0.16)', stroke: 'rgba(248, 113, 113, 0.44)' },
  { id: 'x2', label: 'x2', mult: 2, tint: 'rgba(234, 179, 8, 0.14)', stroke: 'rgba(250, 204, 21, 0.44)' },
  { id: 'x10', label: 'x10', mult: 10, tint: 'rgba(34, 197, 94, 0.15)', stroke: 'rgba(74, 222, 128, 0.44)' },
].map((b, i) => ({
  ...b,
  x: BUCKET_PAD_X + i * (BUCKET_W + BUCKET_GAP),
  y: BUCKETS_Y,
  w: BUCKET_W,
  h: BUCKETS_H,
  inner: {
    minX: BUCKET_PAD_X + i * (BUCKET_W + BUCKET_GAP) + BUCKET_INSET_X,
    maxX: BUCKET_PAD_X + i * (BUCKET_W + BUCKET_GAP) + BUCKET_W - BUCKET_INSET_X,
    minY: BUCKETS_Y + BUCKET_INSET_TOP,
    maxY: BUCKETS_Y + BUCKETS_H - BUCKET_INSET_BOT,
  },
}));

const BUCKET_MAP = new Map(BUCKETS.map((b) => [b.id, b]));
const HOLD_LINE_Y = BUCKETS_Y + BUCKETS_H + 10; // 418
const HOLD_DURATION = 1.0;
const WIN_GOAL = 1000000000;
const MAX_CHIPS_PER_PAYOUT_PILE = 14;
const MAX_CHIPS_PER_SORT_PILE = 12;
const SORT_GLIDE_DURATION = 0.25;

// High-value rectangular plaques (max 2 on board, multiples of 10,000)
const PLAQUE_W = 148;
const PLAQUE_H = 74;
const PLAQUE_STEP = 10000;
const PLAQUE_MINT_THRESHOLD = 100000;
const PLAQUE_KEEP_CHIPS = 30000;
const PLAQUE_BREAK_THRESHOLD = 50000;
const MAX_PLAQUES = 2;
const PLAQUE_REST_Y = 532;
const PLAQUE_DOUBLE_TAP_WINDOW = 0.36;
const PLAQUE_TAP_MOVE_LIMIT = 14;
const PLAQUE_MERGE_DIST = 72;

// Keep up to this many chips per denomination before folding excess groups into the next chip up
const SORT_MAX_KEEP = new Map([
  [1, 5],
  [5, 5],
  [25, 4],
  [100, 5],
  [500, 3],
  [1000, 5],
]);

// Keep bottom value bubbles fully visible: radius (46) + gap (7) + pill height (34) + margin (8) = 95
const BUBBLE_BOTTOM_CLEARANCE = CHIP_R + 7 + 34 + 8;
const MAX_PILE_Y = 800 - BUBBLE_BOTTOM_CLEARANCE; // 705
const PLAYER_MIN_Y = HOLD_LINE_Y + CHIP_R + 14; // 478 (below hold line & bucket edges)
const TRAY_Y = 696;

function findBucketAt(x, y) {
  for (const b of BUCKETS) {
    if (x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h) {
      return b;
    }
  }
  return null;
}

function formatPlaqueShort(val) {
  if (val >= 1000000000) {
    const b = val / 1000000000;
    return `${Number.isInteger(b) ? b : +b.toFixed(2)}B`;
  }
  if (val >= 1000000) {
    const m = val / 1000000;
    return `${Number.isInteger(m) ? m : +m.toFixed(2)}M`;
  }
  const k = Math.round(val / 1000);
  return `${k}K`;
}

function getPlaqueInnerBounds(bucket) {
  const halfW = (PLAQUE_W * BUCKET_CHIP_SCALE) / 2; // 37
  const halfH = (PLAQUE_H * BUCKET_CHIP_SCALE) / 2; // 18.5
  return {
    minX: bucket.x + halfW + 10,
    maxX: bucket.x + bucket.w - halfW - 10,
    minY: bucket.y + halfH + 22,
    maxY: bucket.y + bucket.h - halfH - 76,
  };
}

function drawPlaque(ctx, plaque, isDragged = false, isMergeTarget = false, isWin = false) {
  const scale = isDragged ? Math.max(plaque.scale, 0.94) * 1.05 : plaque.scale;
  const isBig = plaque.value >= 1000000;
  const isBillion = plaque.value >= 100000000;
  const body = isBillion ? '#3B0764' : isBig ? '#1E3A5F' : '#134E4A';
  const rim = isBillion ? '#F59E0B' : isBig ? '#FACC15' : '#5EEAD4';
  const skirt = isBillion ? '#1E0333' : isBig ? '#0F1D30' : '#092B29';
  const label = formatPlaqueShort(plaque.value);

  ctx.save();
  ctx.translate(plaque.x, plaque.y);
  ctx.scale(scale, scale);

  const hw = PLAQUE_W / 2;
  const hh = PLAQUE_H / 2;

  // Drop shadow
  roundRect(ctx, -hw + (isDragged ? 4 : 2), -hh + (isDragged ? 12 : 7), PLAQUE_W, PLAQUE_H, 14);
  ctx.fillStyle = isDragged ? 'rgba(0, 0, 0, 0.36)' : 'rgba(0, 0, 0, 0.28)';
  ctx.fill();

  if (isMergeTarget) {
    roundRect(ctx, -hw - 8, -hh - 8, PLAQUE_W + 16, PLAQUE_H + 16, 18);
    ctx.strokeStyle = 'rgba(250, 204, 21, 0.95)';
    ctx.lineWidth = 4;
    ctx.stroke();
  } else if (isWin) {
    roundRect(ctx, -hw - 8, -hh - 8, PLAQUE_W + 16, PLAQUE_H + 16, 18);
    ctx.strokeStyle = '#4ADE80';
    ctx.lineWidth = 5;
    ctx.stroke();
  }

  // Side thickness skirt
  roundRect(ctx, -hw, -hh + 6, PLAQUE_W, PLAQUE_H, 14);
  ctx.fillStyle = skirt;
  ctx.fill();

  // Main plaque face
  roundRect(ctx, -hw, -hh, PLAQUE_W, PLAQUE_H, 14);
  ctx.fillStyle = body;
  ctx.fill();
  ctx.lineWidth = 3;
  ctx.strokeStyle = rim;
  ctx.stroke();

  // Inner casino inlay border
  roundRect(ctx, -hw + 8, -hh + 8, PLAQUE_W - 16, PLAQUE_H - 16, 9);
  ctx.lineWidth = 1.5;
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.42)';
  ctx.stroke();

  // Side decorative stripe notches
  ctx.fillStyle = rim;
  ctx.fillRect(-hw + 3, -12, 4, 24);
  ctx.fillRect(hw - 7, -12, 4, 24);

  // Short crisp face value
  ctx.fillStyle = '#F8FAFC';
  const fs = label.length >= 6 ? 24 : label.length >= 5 ? 28 : 32;
  ctx.font = `800 ${fs}px system-ui, -apple-system, sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, 0, 1);

  ctx.restore();
}

function drawPlaqueBubble(ctx, plaque) {
  const totalStr = formatChipValue(plaque.value);
  const fs = 21;
  const pillW = Math.max(88, totalStr.length * 14 + 24);
  const pillH = 34;
  const cx = chipClamp(plaque.x, pillW / 2 + 8, 800 - pillW / 2 - 8);
  const py = plaque.y + (PLAQUE_H * plaque.scale) / 2 + 7;

  roundRect(ctx, cx - pillW / 2, py, pillW, pillH, pillH / 2);
  ctx.fillStyle = 'rgba(0, 0, 0, 0.78)';
  ctx.fill();
  ctx.lineWidth = 1.5;
  ctx.strokeStyle = 'rgba(250, 204, 21, 0.42)';
  ctx.stroke();
  ctx.fillStyle = '#F8FAFC';
  ctx.font = `700 ${fs}px ui-monospace, SFMono-Regular, Menlo, monospace`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(totalStr, cx, py + pillH / 2 + 1);
}

export class ChipsApp {
  constructor(fw) {
    this.fw = fw;
    this.state = 'betting'; // 'betting' | 'hold' | 'collect' | 'gameover'
    this.holdTimer = 0;
    this.gameOverReason = '';
    this.roundSummary = new Map(); // bucketId -> { stake, payout, net }
    this.winningPileIds = new Set();
    this.losingPileIds = new Set();

    this.table = new ChipTable({
      chipR: CHIP_R,
      stackStepY: STACK_STEP_Y,
      trayX: (i) => 76 + i * 108,
      trayY: TRAY_Y,
      minX: CHIP_R + 14,
      maxX: 800 - CHIP_R - 14,
      minY: PLAYER_MIN_Y,
      maxY: MAX_PILE_Y,
      fullSizeBubbles: true,
      scaleForPile: (pile) => (pile.bucket ? BUCKET_CHIP_SCALE : 1),
      zoneForPile: (pile) => pile.bucket || 'player',
      repelDistForPile: (pile) => (pile.bucket ? 58 : CHIP_R * 2 + 12),
      isLocked: (pile) => !!pile.bucket && this.state !== 'betting',
      isWin: (pile) => this.winningPileIds.has(pile.id),
      canInteract: () => this.state === 'betting' || this.state === 'hold',
      canDragPile: (pile) => {
        if (this.state === 'betting') return true;
        if (this.state === 'hold') return !pile.bucket;
        return false;
      },
      boundsForPile: (pile) => {
        if (pile.bucket) {
          const b = BUCKET_MAP.get(pile.bucket);
          if (b) return b.inner;
        }
        return {
          minX: CHIP_R + 14,
          maxX: 800 - CHIP_R - 14,
          minY: PLAYER_MIN_Y,
          maxY: MAX_PILE_Y,
        };
      },
      popTarget: (pile) => {
        if (pile.bucket) {
          const b = BUCKET_MAP.get(pile.bucket);
          if (b) {
            const dir = pile.x > b.x + b.w / 2 ? -1 : 1;
            return {
              x: chipClamp(pile.x + dir * 64, b.inner.minX, b.inner.maxX),
              y: chipClamp(pile.y, b.inner.minY, b.inner.maxY),
            };
          }
        }
        return {
          x: chipClamp(pile.x, CHIP_R + 14, 800 - CHIP_R - 14),
          y: chipClamp(pile.y - 116, PLAYER_MIN_Y, 560),
        };
      },
      onDragMove: (pile) => {
        if (!pile || (this.state !== 'betting' && this.state !== 'hold') || sumChips(pile.chips) < PLAQUE_STEP) {
          this.hoverPlaqueId = null;
          return;
        }
        const pl = this.hitTestFreePlaque(pile.x, pile.y);
        this.hoverPlaqueId = pl ? pl.id : null;
      },
      onDropPile: (pile) => {
        this.hoverPlaqueId = null;
        // Drop >=10,000 chips onto a free plaque: add 10,000 multiples, keep <10,000 change as chips
        if (this.state === 'betting' || this.state === 'hold') {
          const hitPlaque = this.hitTestFreePlaque(pile.x, pile.y);
          if (hitPlaque) {
            const total = sumChips(pile.chips);
            const add = Math.floor(total / PLAQUE_STEP) * PLAQUE_STEP;
            if (add > 0) {
              const change = total - add;
              hitPlaque.value += add;
              pile.chips = [];
              if (change > 0) {
                const changeX = chipClamp(hitPlaque.x, CHIP_R + 14, 800 - CHIP_R - 14);
                const changeY = chipClamp(hitPlaque.y + PLAQUE_H / 2 + CHIP_R + 24, PLAYER_MIN_Y, MAX_PILE_Y);
                const changePile = this.makePile(hitPlaque.x, hitPlaque.y + 18, amountToChips(change, Infinity), { bucket: null });
                changePile.tx = changeX;
                changePile.ty = changeY;
                this.table.piles.push(changePile);
              }
              return true;
            }
          }
        }
        const hitBucket = this.state === 'betting' ? findBucketAt(pile.x, pile.y) : null;
        if (hitBucket) {
          pile.bucket = hitBucket.id;
          // Merge if dropped close to another pile inside the same bucket
          const target = this.table.piles.find(
            (other) =>
              other !== pile &&
              other.bucket === hitBucket.id &&
              other.chips.length > 0 &&
              Math.hypot(pile.x - other.x, pile.y - other.y) < 42
          );
          if (target) {
            target.chips.push(...pile.chips);
            sortChipsLargestFirst(target.chips);
            pile.chips = [];
          } else {
            // Pull gently inside the bucket edges
            pile.tx = chipClamp(pile.x, hitBucket.inner.minX, hitBucket.inner.maxX);
            pile.ty = chipClamp(pile.y, hitBucket.inner.minY, hitBucket.inner.maxY);
          }
          return true;
        }
        // Outside buckets (or above hold line during hold): return to player area
        pile.bucket = null;
        return false;
      },
    });

    // Patch popTopChip wrapper behavior so popped bucket chips stay in the same bucket
    const origPop = this.table.popTopChip.bind(this.table);
    this.table.popTopChip = (pile) => {
      const popped = origPop(pile);
      if (popped && pile.bucket) {
        popped.bucket = pile.bucket;
        popped.scale = BUCKET_CHIP_SCALE;
      }
      return popped;
    };

    this.flying = []; // Demo animated chips
    this.sortGlides = []; // Visual-only 0.25s glide tweens after Sort
    this.plaques = []; // Up to 2 high-value rectangular plaques
    this.nextPlaqueId = 1;
    this.plaqueDrag = null;
    this.hoverPlaqueId = null;
    this.plaquePointers = new Set();
    this.lastPlaqueTap = { time: -10, x: 0, y: 0, plaqueId: null };
    this.winningPlaqueIds = new Set();
    this.simTime = 0;
    this.lastHudKey = '';
    this.demoTimer = 0;
    this.demoStep = 0;

    // Top section buttons: Play, Collect, Sort, Reset
    const btnW = 136;
    const btnH = 44;
    const gap = 16;
    const totalW = btnW * 4 + gap * 3;
    const startX = (800 - totalW) / 2;
    const btnY = TOP_BAR_Y + 12;
    this.buttonGroup = new CanvasButtonGroup([
      {
        id: 'play',
        label: 'Play',
        x: startX,
        y: btnY,
        w: btnW,
        h: btnH,
        fill: 'rgba(22, 163, 74, 0.55)',
        pressedFill: 'rgba(34, 197, 94, 0.72)',
        stroke: 'rgba(134, 239, 172, 0.65)',
        onClick: () => this.startPlay(),
      },
      {
        id: 'collect',
        label: 'Collect',
        x: startX + btnW + gap,
        y: btnY,
        w: btnW,
        h: btnH,
        fill: 'rgba(202, 138, 4, 0.58)',
        pressedFill: 'rgba(234, 179, 8, 0.75)',
        stroke: 'rgba(254, 240, 138, 0.72)',
        onClick: () => this.collectWinnings(),
      },
      {
        id: 'sort',
        label: 'Sort',
        x: startX + (btnW + gap) * 2,
        y: btnY,
        w: btnW,
        h: btnH,
        fill: 'rgba(37, 99, 235, 0.52)',
        pressedFill: 'rgba(59, 130, 246, 0.72)',
        stroke: 'rgba(147, 197, 253, 0.68)',
        onClick: () => this.sortChips(),
      },
      {
        id: 'reset',
        label: 'Reset',
        x: startX + (btnW + gap) * 3,
        y: btnY,
        w: btnW,
        h: btnH,
        onClick: () => this.resetBankroll(),
      },
    ]);
    this.buttons = this.buttonGroup.buttons;
    this.playBtn = this.buttons[0];
    this.collectBtn = this.buttons[1];
    this.sortBtn = this.buttons[2];
    this.resetBtn = this.buttons[3];

    this.resetBankroll();

    fw.hud.innerHTML = `
      <div class="fw-meta">
        <div class="fw-stat">
          <span class="fw-label">Total</span>
          <span class="fw-value" data-total>0</span>
        </div>
        <div class="fw-stat">
          <span class="fw-label">Bet</span>
          <span class="fw-value" data-table>0</span>
        </div>
        <div class="fw-stat">
          <span class="fw-label">State</span>
          <span class="fw-value" data-state>Bet</span>
        </div>
      </div>
    `;
    this.totalEl = fw.hud.querySelector('[data-total]');
    this.tableEl = fw.hud.querySelector('[data-table]');
    this.stateEl = fw.hud.querySelector('[data-state]');
    this.syncButtons();
    this.updateHud();

    this.initialScreen = 'play';
    this.screens = {
      play: (dt, time, fingers) => this.drawPlay(dt, time, fingers),
      demo: {
        enter: () => this.resetDemo(),
        draw: (dt) => this.drawDemo(dt),
      },
    };
  }

  get piles() {
    return this.table.piles;
  }

  set piles(val) {
    this.table.piles = val;
  }

  get drag() {
    return this.table.drag;
  }

  makePile(x, y, chips, extra = {}) {
    const opts = typeof extra === 'object' && extra !== null ? extra : { homeDenom: extra };
    return this.table.makePile(x, y, chips, opts);
  }

  popTopChip(pile) {
    return this.table.popTopChip(pile);
  }

  tryConvertPile(pile) {
    return this.table.tryConvertPile(pile);
  }

  makePlaque(x, y, value, bucket = null) {
    const scale = bucket ? BUCKET_CHIP_SCALE : 1;
    return {
      id: this.nextPlaqueId++,
      x,
      y,
      tx: x,
      ty: y,
      scale,
      value,
      bucket,
    };
  }

  getPlaqueBounds(plaque) {
    if (plaque.bucket) {
      const b = BUCKET_MAP.get(plaque.bucket);
      if (b) return getPlaqueInnerBounds(b);
    }
    const hw = PLAQUE_W / 2;
    const hh = PLAQUE_H / 2;
    return {
      minX: hw + 14,
      maxX: 800 - hw - 14,
      minY: HOLD_LINE_Y + hh + 12,
      maxY: 800 - (hh + 7 + 34 + 8),
    };
  }

  hitTestPlaque(x, y) {
    const ordered = this.plaques.slice().sort((a, b) => b.y - a.y || b.id - a.id);
    for (const pl of ordered) {
      const hw = (PLAQUE_W * pl.scale) / 2 + 8;
      const hh = (PLAQUE_H * pl.scale) / 2 + 8;
      if (x >= pl.x - hw && x <= pl.x + hw && y >= pl.y - hh && y <= pl.y + hh) {
        return pl;
      }
    }
    return null;
  }

  hitTestFreePlaque(x, y) {
    const ordered = this.plaques
      .filter((pl) => !pl.bucket)
      .sort((a, b) => b.y - a.y || b.id - a.id);
    for (const pl of ordered) {
      const hw = (PLAQUE_W * pl.scale) / 2 + 10;
      const hh = (PLAQUE_H * pl.scale) / 2 + 10;
      if (x >= pl.x - hw && x <= pl.x + hw && y >= pl.y - hh && y <= pl.y + hh) {
        return pl;
      }
    }
    return null;
  }

  spawnLooseChipAmount(amount, originX = 400, originY = PLAQUE_REST_Y + 70) {
    const chips = amountToChips(amount, Infinity);
    for (let i = 0; i < chips.length; i += MAX_CHIPS_PER_PAYOUT_PILE) {
      const chunk = chips.slice(i, i + MAX_CHIPS_PER_PAYOUT_PILE);
      const offsetX = ((Math.floor(i / MAX_CHIPS_PER_PAYOUT_PILE) % 5) - 2) * 86;
      const pile = this.makePile(originX, originY, chunk, { bucket: null });
      pile.tx = chipClamp(originX + offsetX, CHIP_R + 14, 800 - CHIP_R - 14);
      pile.ty = chipClamp(PLAYER_MIN_Y + 120, PLAYER_MIN_Y, MAX_PILE_Y);
      this.table.piles.push(pile);
    }
  }

  // Enforce hard plaque bounds on free piles: dissolve <50K plaques, mint/top up at >=100K chips
  autoMintPlaques() {
    let changed = false;

    // Hard min: dissolve any free plaque below 50,000 back into regular chips
    const keptPlaques = [];
    for (const pl of this.plaques) {
      if (!pl.bucket && pl.value < PLAQUE_BREAK_THRESHOLD) {
        this.spawnLooseChipAmount(pl.value, pl.x, TRAY_Y - 24);
        changed = true;
      } else {
        keptPlaques.push(pl);
      }
    }
    this.plaques = keptPlaques;

    let freeChipTotal = 0;
    const betPiles = [];
    for (const p of this.table.piles) {
      if (p.bucket) betPiles.push(p);
      else freeChipTotal += sumChips(p.chips);
    }
    if (freeChipTotal < PLAQUE_MINT_THRESHOLD) return changed;

    const freePlaques = this.plaques.filter((pl) => !pl.bucket);
    if (freePlaques.length === 0 && this.plaques.length >= MAX_PLAQUES) {
      // Both plaques are currently seated in betting buckets; never invent a 3rd plaque
      return changed;
    }

    const mint = Math.floor((freeChipTotal - PLAQUE_KEEP_CHIPS) / PLAQUE_STEP) * PLAQUE_STEP;
    if (mint <= 0) return changed;
    const leftover = freeChipTotal - mint;

    if (freePlaques.length > 0) {
      const target = freePlaques.slice().sort((a, b) => b.value - a.value)[0];
      target.value += mint;
    } else {
      const pl = this.makePlaque(400, PLAQUE_REST_Y, mint, null);
      this.plaques.push(pl);
    }

    this.table.piles = betPiles;
    if (leftover > 0) {
      this.spawnLooseChipAmount(leftover, 400, TRAY_Y - 24);
    }
    return true;
  }

  // Double-tap splits a plaque in half (disabled if any plaque is in a betting area)
  doubleTapPlaque(plaque) {
    if (!plaque || this.state !== 'betting') return false;
    if (this.plaques.some((pl) => !!pl.bucket)) return false;

    const units = Math.round(plaque.value / PLAQUE_STEP);
    const halfSmall = Math.floor(units / 2) * PLAQUE_STEP;
    const halfLarge = plaque.value - halfSmall;
    if (halfSmall <= 0) return false;

    if (this.plaques.length === 1) {
      if (halfSmall >= PLAQUE_BREAK_THRESHOLD) {
        plaque.value = halfLarge;
        plaque.tx = chipClamp(plaque.x - 92, PLAQUE_W / 2 + 14, 800 - PLAQUE_W / 2 - 14);
        const second = this.makePlaque(plaque.x, plaque.y, halfSmall, null);
        second.tx = chipClamp(plaque.x + 92, PLAQUE_W / 2 + 14, 800 - PLAQUE_W / 2 - 14);
        second.ty = plaque.y;
        this.plaques.push(second);
      } else if (halfLarge >= PLAQUE_BREAK_THRESHOLD) {
        plaque.value = halfLarge;
        this.spawnLooseChipAmount(halfSmall, plaque.x, TRAY_Y - 24);
      } else {
        this.plaques = this.plaques.filter((pl) => pl.id !== plaque.id);
        this.spawnLooseChipAmount(plaque.value, plaque.x, TRAY_Y - 24);
      }
      return true;
    }

    // Two free plaques already exist: send larger half to the other plaque
    const other = this.plaques.find((pl) => pl.id !== plaque.id);
    if (!other) return false;
    other.value += halfLarge;
    if (halfSmall >= PLAQUE_BREAK_THRESHOLD) {
      plaque.value = halfSmall;
    } else {
      this.plaques = this.plaques.filter((pl) => pl.id !== plaque.id);
      this.spawnLooseChipAmount(halfSmall, plaque.x, TRAY_Y - 24);
    }
    return true;
  }

  canDragPlaque(plaque) {
    if (this.state === 'betting') return true;
    if (this.state === 'hold') return !plaque.bucket;
    return false;
  }

  handlePlaqueInput(touches) {
    const currentIds = new Set(touches.map((t) => t.id));
    const newTouches = [];
    for (const t of touches) {
      if (!this.plaquePointers.has(t.id)) {
        newTouches.push(t);
      }
      this.plaquePointers.add(t.id);
    }

    const unclaimed = [];
    const canPick = (this.state === 'betting' || this.state === 'hold') && !this.plaqueDrag && !this.table.drag;
    for (const t of newTouches) {
      if (canPick) {
        const hit = this.hitTestPlaque(t.x, t.y);
        if (hit && this.canDragPlaque(hit)) {
          this.plaqueDrag = {
            pointerId: t.id,
            plaque: hit,
            startX: t.x,
            startY: t.y,
            offsetX: hit.x - t.x,
            offsetY: hit.y - t.y,
            moved: false,
            mergeTargetId: null,
          };
          continue;
        }
      }
      unclaimed.push(t);
    }

    if (this.plaqueDrag) {
      const d = this.plaqueDrag;
      const pl = d.plaque;
      const pt = touches.find((t) => t.id === d.pointerId);
      if (pt) {
        if (Math.hypot(pt.x - d.startX, pt.y - d.startY) > PLAQUE_TAP_MOVE_LIMIT) {
          d.moved = true;
        }
        pl.x = pt.x + d.offsetX;
        pl.y = pt.y + d.offsetY;
        pl.tx = pl.x;
        pl.ty = pl.y;
        const mergeTarget = d.moved
          ? this.plaques.find(
              (other) =>
                other !== pl &&
                this.canDragPlaque(other) &&
                Math.hypot(pl.x - other.x, pl.y - other.y) <= PLAQUE_MERGE_DIST
            )
          : null;
        d.mergeTargetId = mergeTarget ? mergeTarget.id : null;
      } else {
        if (!d.moved) {
          const dtTap = this.simTime - this.lastPlaqueTap.time;
          if (dtTap <= PLAQUE_DOUBLE_TAP_WINDOW && this.lastPlaqueTap.plaqueId === pl.id) {
            this.doubleTapPlaque(pl);
            this.lastPlaqueTap = { time: -10, x: 0, y: 0, plaqueId: null };
          } else {
            this.lastPlaqueTap = { time: this.simTime, x: d.startX, y: d.startY, plaqueId: pl.id };
          }
        } else {
          // Plaque onto plaque merges into one; never merges with regular chips
          const mergeTarget = this.plaques.find(
            (other) =>
              other !== pl &&
              this.canDragPlaque(other) &&
              Math.hypot(pl.x - other.x, pl.y - other.y) <= PLAQUE_MERGE_DIST
          );
          if (mergeTarget) {
            mergeTarget.value += pl.value;
            this.plaques = this.plaques.filter((item) => item.id !== pl.id);
          } else {
            const hitBucket = this.state === 'betting' ? findBucketAt(pl.x, pl.y) : null;
            pl.bucket = hitBucket ? hitBucket.id : null;
            const b = this.getPlaqueBounds(pl);
            pl.tx = chipClamp(pl.x, b.minX, b.maxX);
            pl.ty = chipClamp(pl.y, b.minY, b.maxY);
          }
        }
        this.plaqueDrag = null;
      }
    }

    for (const id of Array.from(this.plaquePointers)) {
      if (!currentIds.has(id)) this.plaquePointers.delete(id);
    }

    return unclaimed;
  }

  updatePlaques(dt) {
    const ease = 1 - Math.exp(-14 * dt);
    const dragged = this.plaqueDrag ? this.plaqueDrag.plaque : null;
    for (const pl of this.plaques) {
      if (pl === dragged) continue;
      const b = this.getPlaqueBounds(pl);
      pl.tx = chipClamp(pl.tx, b.minX, b.maxX);
      pl.ty = chipClamp(pl.ty, b.minY, b.maxY);
      pl.x += (pl.tx - pl.x) * ease;
      pl.y += (pl.ty - pl.y) * ease;
      const targetScale = pl.bucket ? BUCKET_CHIP_SCALE : 1;
      pl.scale += (targetScale - pl.scale) * ease;
    }
    // Keep 2 free plaques from sitting directly on top of each other
    if (this.plaques.length === 2) {
      const [a, b] = this.plaques;
      if (a !== dragged && b !== dragged && !a.bucket && !b.bucket && this.state === 'betting') {
        const dx = b.tx - a.tx;
        const dy = b.ty - a.ty;
        const minX = PLAQUE_W + 18;
        if (Math.abs(dy) < PLAQUE_H && Math.abs(dx) < minX) {
          const push = (minX - Math.abs(dx)) * Math.min(1, 8 * dt) * 0.5;
          const sign = dx >= 0 ? 1 : -1;
          const ba = this.getPlaqueBounds(a);
          const bb = this.getPlaqueBounds(b);
          a.tx = chipClamp(a.tx - sign * push, ba.minX, ba.maxX);
          b.tx = chipClamp(b.tx + sign * push, bb.minX, bb.maxX);
        }
      }
    }
  }

  getTableTotal() {
    let total = 0;
    for (const p of this.table.piles) {
      if (p.bucket) total += sumChips(p.chips);
    }
    for (const pl of this.plaques) {
      if (pl.bucket) total += pl.value;
    }
    return total;
  }

  getTotalValue() {
    let total = this.table.getTotalValue();
    for (const pl of this.plaques) total += pl.value;
    return total;
  }

  hasFreeChips() {
    return (
      this.table.piles.some((p) => !p.bucket && p.chips.length > 0) ||
      this.plaques.some((pl) => !pl.bucket)
    );
  }

  sortChips() {
    if (this.state === 'gameover') return false;
    const betPiles = this.table.piles.filter((p) => p.bucket && p.chips.length > 0);
    const counts = new Map(CHIP_DEFS.map((d) => [d.value, 0]));
    const oldChips = [];
    let freeCount = 0;
    for (const p of this.table.piles) {
      if (p.bucket) continue;
      for (let i = 0; i < p.chips.length; i++) {
        const v = p.chips[i];
        counts.set(v, (counts.get(v) || 0) + 1);
        oldChips.push({ value: v, x: p.x, y: p.y - i * STACK_STEP_Y, used: false });
        freeCount += 1;
      }
    }
    if (freeCount === 0) return false;

    // Consolidate excess lower denominations upward while keeping comfortable change stacks
    for (let i = 0; i < CHIP_DEFS.length - 1; i++) {
      const def = CHIP_DEFS[i];
      const next = CHIP_DEFS[i + 1];
      const maxKeep = SORT_MAX_KEEP.get(def.value) ?? 5;
      const ratio = Math.round(next.value / def.value);
      const count = counts.get(def.value) || 0;
      if (count > maxKeep && count >= ratio) {
        const excess = count - maxKeep;
        const groups = Math.ceil(excess / ratio);
        const usableGroups = Math.min(groups, Math.floor(count / ratio));
        if (usableGroups > 0) {
          counts.set(def.value, count - usableGroups * ratio);
          counts.set(next.value, (counts.get(next.value) || 0) + usableGroups);
        }
      }
    }

    // Build tidy stacks (split very tall top-denomination stacks across neat rows)
    const freeStacks = [];
    for (const def of CHIP_DEFS) {
      let remaining = counts.get(def.value) || 0;
      while (remaining > 0) {
        const chunk = Math.min(remaining, MAX_CHIPS_PER_SORT_PILE);
        freeStacks.push({ value: def.value, chips: Array(chunk).fill(def.value) });
        remaining -= chunk;
      }
    }

    const rowCap = 7;
    const newFreePiles = [];
    const takeSource = (value, tx, ty) => {
      let bestIdx = -1;
      let bestDist = Infinity;
      // Prefer same denomination first
      for (let i = 0; i < oldChips.length; i++) {
        const oc = oldChips[i];
        if (oc.used || oc.value !== value) continue;
        const d = (oc.x - tx) * (oc.x - tx) + (oc.y - ty) * (oc.y - ty);
        if (d < bestDist) {
          bestDist = d;
          bestIdx = i;
        }
      }
      // Fall back to nearest unused chip (for consolidated higher-value stacks)
      if (bestIdx === -1) {
        for (let i = 0; i < oldChips.length; i++) {
          const oc = oldChips[i];
          if (oc.used) continue;
          const d = (oc.x - tx) * (oc.x - tx) + (oc.y - ty) * (oc.y - ty);
          if (d < bestDist) {
            bestDist = d;
            bestIdx = i;
          }
        }
      }
      if (bestIdx === -1) return null;
      oldChips[bestIdx].used = true;
      return oldChips[bestIdx];
    };

    const nextGlides = [];
    for (let idx = 0; idx < freeStacks.length; idx++) {
      const row = Math.floor(idx / rowCap);
      const col = idx % rowCap;
      const rowCount = Math.min(rowCap, freeStacks.length - row * rowCap);
      const spacing = rowCount <= 7 ? 108 : 96;
      const startX = 400 - ((rowCount - 1) * spacing) / 2;
      const tx = chipClamp(startX + col * spacing, CHIP_R + 14, 800 - CHIP_R - 14);
      const ty = chipClamp(TRAY_Y - row * 124, PLAYER_MIN_Y, MAX_PILE_Y);
      const s = freeStacks[idx];
      const p = this.makePile(tx, ty, s.chips, { homeDenom: s.value, bucket: null });
      p.tx = tx;
      p.ty = ty;
      newFreePiles.push(p);

      // Build per-chip visual glide tweens; skip piles whose chips didn't move
      const pileGlides = [];
      let anyMoved = false;
      for (let i = 0; i < s.chips.length; i++) {
        const destY = ty - i * STACK_STEP_Y;
        const src = takeSource(s.value, tx, destY);
        const sx = src ? src.x : tx;
        const sy = src ? src.y : destY;
        if (Math.hypot(sx - tx, sy - destY) > 1.5) anyMoved = true;
        pileGlides.push({
          pileId: p.id,
          value: s.chips[i],
          sx,
          sy,
          tx,
          ty: destY,
          isTop: i === s.chips.length - 1,
          hasBelow: i > 0,
          consumed: false,
          t: 0,
          dur: SORT_GLIDE_DURATION,
        });
      }
      if (anyMoved) {
        nextGlides.push(...pileGlides);
      }
    }

    // Also glide a capped number of absorbed lower chips into the nearest consolidated pile
    const leftovers = oldChips.filter((oc) => !oc.used).slice(0, 24);
    for (const oc of leftovers) {
      let bestPile = null;
      let bestDist = Infinity;
      for (const p of newFreePiles) {
        if (p.homeDenom <= oc.value) continue;
        const d = (p.x - oc.x) * (p.x - oc.x) + (p.y - oc.y) * (p.y - oc.y);
        if (d < bestDist) {
          bestDist = d;
          bestPile = p;
        }
      }
      if (bestPile) {
        nextGlides.unshift({
          pileId: null,
          value: oc.value,
          sx: oc.x,
          sy: oc.y,
          tx: bestPile.x,
          ty: bestPile.y,
          isTop: true,
          hasBelow: false,
          consumed: true,
          t: 0,
          dur: SORT_GLIDE_DURATION,
        });
      }
    }

    this.table.drag = null;
    this.table.piles = betPiles.concat(newFreePiles);
    this.sortGlides = nextGlides;
    // Automatically sweep excess loose chips > 100K into a plaque on Sort
    if (this.autoMintPlaques()) {
      this.sortGlides = [];
    }
    const freePlaques = this.plaques.filter((pl) => !pl.bucket);
    if (freePlaques.length === 1) {
      freePlaques[0].tx = 400;
      freePlaques[0].ty = PLAQUE_REST_Y;
    } else if (freePlaques.length === 2) {
      freePlaques[0].tx = 300;
      freePlaques[0].ty = PLAQUE_REST_Y;
      freePlaques[1].tx = 500;
      freePlaques[1].ty = PLAQUE_REST_Y;
    }
    this.syncButtons();
    return true;
  }

  syncButtons() {
    const hasBet = this.getTableTotal() > 0;
    this.playBtn.disabled = this.state !== 'betting' || !hasBet;
    this.collectBtn.disabled = this.state !== 'collect';
    this.sortBtn.disabled = this.state === 'gameover' || !this.hasFreeChips();
    this.resetBtn.disabled = false;
  }

  resetBankroll() {
    this.state = 'betting';
    this.holdTimer = 0;
    this.gameOverReason = '';
    this.roundSummary.clear();
    this.winningPileIds.clear();
    this.losingPileIds.clear();
    this.winningPlaqueIds.clear();
    this.plaques = [];
    this.plaqueDrag = null;
    this.lastPlaqueTap = { time: -10, x: 0, y: 0, plaqueId: null };
    this.flying = [];
    this.sortGlides = [];
    this.table.resetBankroll();
    this.syncButtons();
  }

  startPlay() {
    if (this.state !== 'betting' || this.getTableTotal() <= 0) return false;
    this.state = 'hold';
    this.holdTimer = HOLD_DURATION;
    this.roundSummary.clear();
    this.winningPileIds.clear();
    this.losingPileIds.clear();
    this.winningPlaqueIds.clear();
    this.sortGlides = [];
    this.table.drag = null;
    this.plaqueDrag = null;
    this.syncButtons();
    return true;
  }

  enterCollect() {
    this.state = 'collect';
    this.holdTimer = 0;
    this.table.drag = null;
    this.plaqueDrag = null;
    this.roundSummary.clear();
    this.winningPileIds.clear();
    this.losingPileIds.clear();
    this.winningPlaqueIds.clear();

    for (const b of BUCKETS) {
      let stake = 0;
      for (const p of this.table.piles) {
        if (p.bucket !== b.id) continue;
        stake += sumChips(p.chips);
        if (b.mult === 0) this.losingPileIds.add(p.id);
        else this.winningPileIds.add(p.id);
      }
      for (const pl of this.plaques) {
        if (pl.bucket !== b.id) continue;
        stake += pl.value;
        if (b.mult > 0) this.winningPlaqueIds.add(pl.id);
      }
      if (stake > 0) {
        const payout = stake * b.mult;
        this.roundSummary.set(b.id, { stake, payout, net: payout - stake });
      }
    }
    this.syncButtons();
  }

  collectWinnings() {
    if (this.state !== 'collect') return false;
    const kept = [];
    const bonusPiles = [];
    let pendingChipProfit = 0;

    // Resolve plaques directly as plaques (never turn a 1B plaque win into 200,000 chips)
    const keptPlaques = [];
    for (const pl of this.plaques) {
      if (!pl.bucket) {
        keptPlaques.push(pl);
        continue;
      }
      const b = BUCKET_MAP.get(pl.bucket);
      if (!b || b.mult === 0) {
        continue;
      }
      pl.value *= b.mult;
      pl.bucket = null;
      pl.tx = chipClamp(pl.x, PLAQUE_W / 2 + 14, 800 - PLAQUE_W / 2 - 14);
      pl.ty = PLAQUE_REST_Y;
      keptPlaques.push(pl);
    }
    this.plaques = keptPlaques;

    for (const p of this.table.piles) {
      if (!p.bucket) {
        kept.push(p);
        continue;
      }
      const b = BUCKET_MAP.get(p.bucket);
      if (!b || b.mult === 0) {
        continue;
      }
      const stake = sumChips(p.chips);
      const profit = stake * (b.mult - 1);
      p.bucket = null;
      p.tx = chipClamp(p.x, CHIP_R + 14, 800 - CHIP_R - 14);
      p.ty = TRAY_Y - 12;
      kept.push(p);
      pendingChipProfit += profit;
    }

    // If chip profit alone exceeds plaque threshold, fold excess directly into a plaque
    if (pendingChipProfit > PLAQUE_MINT_THRESHOLD) {
      const mint = Math.floor((pendingChipProfit - PLAQUE_KEEP_CHIPS) / PLAQUE_STEP) * PLAQUE_STEP;
      const freePlaques = this.plaques.filter((pl) => !pl.bucket);
      if (freePlaques.length > 0) {
        freePlaques.slice().sort((a, b) => b.value - a.value)[0].value += mint;
        pendingChipProfit -= mint;
      } else if (this.plaques.length < MAX_PLAQUES) {
        this.plaques.push(this.makePlaque(400, PLAQUE_REST_Y, mint, null));
        pendingChipProfit -= mint;
      }
    }

    if (pendingChipProfit > 0) {
      const winChips = amountToChips(pendingChipProfit, Infinity);
      for (let i = 0; i < winChips.length; i += MAX_CHIPS_PER_PAYOUT_PILE) {
        const chunk = winChips.slice(i, i + MAX_CHIPS_PER_PAYOUT_PILE);
        const offsetX = ((Math.floor(i / MAX_CHIPS_PER_PAYOUT_PILE) % 5) - 2) * 86;
        const pile = this.makePile(400, 320, chunk, { bucket: null });
        pile.tx = chipClamp(400 + offsetX, CHIP_R + 14, 800 - CHIP_R - 14);
        pile.ty = chipClamp(PLAYER_MIN_Y + 95, PLAYER_MIN_Y, MAX_PILE_Y);
        bonusPiles.push(pile);
      }
    }

    this.table.piles = kept.concat(bonusPiles);
    this.autoMintPlaques();

    this.roundSummary.clear();
    this.winningPileIds.clear();
    this.losingPileIds.clear();
    this.winningPlaqueIds.clear();
    this.sortGlides = [];

    const total = this.getTotalValue();
    if (total <= 0) {
      this.state = 'gameover';
      this.gameOverReason = 'BROKE';
    } else if (total >= WIN_GOAL) {
      this.state = 'gameover';
      this.gameOverReason = formatChipValue(WIN_GOAL);
    } else {
      this.state = 'betting';
    }
    this.syncButtons();
    return true;
  }

  handleInput(dt, fingers) {
    const touches = fingers.touches || [];
    const { unclaimedNew } = this.buttonGroup.handleInput(touches);
    const afterPlaques = this.handlePlaqueInput(touches);
    const chipStarts = unclaimedNew.filter((t) => afterPlaques.includes(t));
    this.table.handleInput(dt, touches, this.simTime, chipStarts);
    if (this.table.drag && this.sortGlides.length > 0) {
      const draggedId = this.table.drag.pile.id;
      this.sortGlides = this.sortGlides.filter((g) => g.pileId !== draggedId);
    }
  }

  updateState(dt) {
    if (this.state === 'hold') {
      this.holdTimer -= dt;
      if (this.holdTimer <= 0) {
        this.enterCollect();
      }
    }
    if (this.sortGlides.length > 0) {
      for (let i = this.sortGlides.length - 1; i >= 0; i--) {
        const g = this.sortGlides[i];
        g.t += dt / g.dur;
        if (g.t >= 1) this.sortGlides.splice(i, 1);
      }
    }
    this.updatePlaques(dt);
    this.syncButtons();
  }

  updateHud() {
    const total = this.getTotalValue();
    const onTable = this.getTableTotal();
    const labelMap = {
      betting: 'Bet',
      hold: 'Hold',
      collect: 'Collect',
      gameover: 'Over',
    };
    const st = labelMap[this.state] || this.state;
    const key = `${total}|${onTable}|${st}`;
    if (key === this.lastHudKey) return;
    this.lastHudKey = key;

    if (this.totalEl) this.totalEl.textContent = formatChipValue(total);
    if (this.tableEl) this.tableEl.textContent = formatChipValue(onTable);
    if (this.stateEl) this.stateEl.textContent = st;
  }

  resetDemo() {
    this.state = 'betting';
    this.holdTimer = 0;
    this.roundSummary.clear();
    this.winningPileIds.clear();
    this.losingPileIds.clear();
    this.table.drag = null;
    this.table.effects = [];
    this.flying = [];
    this.sortGlides = [];
    this.demoStep = 0;
    this.demoTimer = 0.25;
    this.table.piles = [
      this.makePile(180, 210, [100, 100]),
      this.makePile(400, 210, [500, 500]),
      this.makePile(620, 210, [5000]),
      this.makePile(140, 680, [1, 1, 1, 5, 5]),
      this.makePile(315, 680, [25, 25, 25, 100]),
      this.makePile(490, 680, [500, 500, 1000]),
      this.makePile(665, 680, [5000, 5000, 1000]),
    ];
  }

  drawDemo(dt) {
    this.demoTimer -= dt;
    if (this.demoTimer <= 0) {
      if (this.demoStep < 6) {
        const srcIdx = 3 + (this.demoStep % 4);
        const dstIdx = this.demoStep % 3;
        const src = this.table.piles[srcIdx];
        const dst = this.table.piles[dstIdx];
        if (src && dst && src.chips.length > 0) {
          const val = src.chips.pop();
          this.flying.push({
            value: val,
            sx: src.x,
            sy: src.y - src.chips.length * STACK_STEP_Y,
            tx: dst.x,
            ty: dst.y - dst.chips.length * STACK_STEP_Y,
            x: src.x,
            y: src.y,
            t: 0,
            dur: 0.55,
            targetPileId: dst.id,
          });
        }
        this.demoStep += 1;
        this.demoTimer = 0.68;
      } else if (this.demoStep === 6) {
        this.demoStep += 1;
        this.demoTimer = 1.6;
      } else {
        this.resetDemo();
      }
    }

    for (let i = this.flying.length - 1; i >= 0; i--) {
      const f = this.flying[i];
      f.t += dt / f.dur;
      const p = Math.min(1, f.t);
      const ease = 1 - Math.pow(1 - p, 3);
      f.x = f.sx + (f.tx - f.sx) * ease;
      f.y = f.sy + (f.ty - f.sy) * ease - Math.sin(p * Math.PI) * 58;
      if (p >= 1) {
        const dst = this.table.piles.find((pl) => pl.id === f.targetPileId);
        if (dst) {
          dst.chips.push(f.value);
          sortChipsLargestFirst(dst.chips);
        }
        this.flying.splice(i, 1);
      }
    }

    this.table.update(dt);
    this.renderBoard(false);
  }

  drawPlay(dt, _time, fingers) {
    this.simTime += dt;
    this.handleInput(dt, fingers);
    this.updateState(dt);
    this.table.update(dt);
    this.updateHud();
    this.renderBoard(true);
  }

  renderBoard(showControls) {
    const { ctx, width, height, palette: p } = this.fw;

    // Felt table background with soft center glow
    ctx.fillStyle = p.bg;
    ctx.fillRect(0, 0, width, height);
    if (typeof ctx.createRadialGradient === 'function') {
      const grad = ctx.createRadialGradient(400, 320, 40, 400, 400, 520);
      grad.addColorStop(0, p.surface);
      grad.addColorStop(1, p.bg);
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, width, height);
    }

    if (showControls) {
      // Section 1: top button strip + centered total below buttons
      roundRect(ctx, 20, TOP_BAR_Y, width - 40, TOP_BAR_H, 18);
      ctx.fillStyle = 'rgba(0, 0, 0, 0.22)';
      ctx.fill();
      ctx.lineWidth = 1.5;
      ctx.strokeStyle = p.rgba('bright', 0.14);
      ctx.stroke();

      ctx.fillStyle = '#F8FAFC';
      ctx.font = '700 24px ui-monospace, SFMono-Regular, Menlo, monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(formatChipValue(this.getTotalValue()), width / 2, TOP_BAR_Y + TOP_BAR_H - 23);

      // Section 2: three drop buckets (lose, x2, x10)
      for (const b of BUCKETS) {
        const sum = this.roundSummary.get(b.id);
        roundRect(ctx, b.x, b.y, b.w, b.h, 22);
        ctx.fillStyle = b.tint;
        ctx.fill();
        ctx.lineWidth = this.state === 'hold' ? 3 : 2;
        ctx.strokeStyle = this.state === 'collect' && sum
          ? (b.mult === 0 ? '#F87171' : '#4ADE80')
          : b.stroke;
        ctx.stroke();

        // Outcome tag at top of bucket during Collect
        if (this.state === 'collect' && sum) {
          const text = b.mult === 0 ? 'LOST' : `+${formatChipValue(sum.net)}`;
          ctx.fillStyle = b.mult === 0 ? '#FCA5A5' : '#86EFAC';
          ctx.font = '800 18px ui-monospace, SFMono-Regular, Menlo, monospace';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(text, b.x + b.w / 2, b.y + 22);
        }

        // Bucket label at bottom
        ctx.fillStyle = p.rgba('bright', this.state === 'hold' ? 0.55 : 0.9);
        ctx.font = '700 20px system-ui, -apple-system, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(b.label, b.x + b.w / 2, b.y + b.h - 22);
      }

      // Hold line + countdown progress bar when betting is locked
      if (this.state === 'hold') {
        const frac = chipClamp(this.holdTimer / HOLD_DURATION, 0, 1);
        ctx.save();
        roundRect(ctx, 24, HOLD_LINE_Y, width - 48, 6, 3);
        ctx.fillStyle = 'rgba(0, 0, 0, 0.35)';
        ctx.fill();
        roundRect(ctx, 24, HOLD_LINE_Y, (width - 48) * frac, 6, 3);
        ctx.fillStyle = '#FACC15';
        ctx.fill();
        ctx.restore();
      }

      // Section 4: bottom floating chip area (tall enough to keep value bubbles inside view)
      roundRect(ctx, 20, 608, width - 40, 182, 22);
      ctx.fillStyle = 'rgba(0, 0, 0, 0.20)';
      ctx.fill();
      ctx.lineWidth = 1.5;
      ctx.strokeStyle = p.rgba('bright', 0.12);
      ctx.stroke();
    } else {
      ctx.save();
      roundRect(ctx, 26, 26, width - 52, height - 52, 34);
      ctx.lineWidth = 2;
      ctx.strokeStyle = p.rgba('bright', 0.16);
      ctx.stroke();
      ctx.restore();
    }

    const glidingIds = new Set();
    for (const g of this.sortGlides) {
      if (g.pileId !== null) glidingIds.add(g.pileId);
    }
    const origPiles = this.table.piles;
    if (glidingIds.size > 0) {
      this.table.piles = origPiles.filter((pl) => !glidingIds.has(pl.id));
    }
    try {
      this.table.renderPiles(ctx, (c) => {
        for (const f of this.flying) {
          c.save();
          c.beginPath();
          c.arc(f.x + 4, f.y + 12, CHIP_R, 0, Math.PI * 2);
          c.fillStyle = 'rgba(0, 0, 0, 0.26)';
          c.fill();
          c.restore();
          drawChip(c, f.x, f.y, CHIP_R, f.value, true, false, STACK_STEP_Y);
        }
        for (const g of this.sortGlides) {
          const prog = chipClamp(g.t, 0, 1);
          const ease = 1 - Math.pow(1 - prog, 3);
          const x = g.sx + (g.tx - g.sx) * ease;
          const y = g.sy + (g.ty - g.sy) * ease;
          if (!g.hasBelow) {
            c.save();
            c.beginPath();
            c.arc(x + 2, y + 9, CHIP_R, 0, Math.PI * 2);
            c.fillStyle = g.consumed ? 'rgba(0, 0, 0, 0.16)' : 'rgba(0, 0, 0, 0.24)';
            c.fill();
            c.restore();
          }
          if (g.consumed) {
            c.save();
            c.globalAlpha = Math.max(0, 1 - prog);
            drawChip(c, x, y, CHIP_R, g.value, true, false, STACK_STEP_Y);
            c.restore();
          } else {
            drawChip(c, x, y, CHIP_R, g.value, g.isTop, g.hasBelow, STACK_STEP_Y);
          }
        }
      });
    } finally {
      this.table.piles = origPiles;
    }

    // Draw plaques (Y-sorted; dragged plaque always on top) and exact clamped value bubbles
    if (this.plaques.length > 0) {
      const draggedPlaque = this.plaqueDrag ? this.plaqueDrag.plaque : null;
      const mergeId = this.plaqueDrag ? this.plaqueDrag.mergeTargetId : null;
      const plaqueOrder = this.plaques
        .filter((pl) => pl !== draggedPlaque)
        .sort((a, b) => a.y - b.y || a.id - b.id);
      for (const pl of plaqueOrder) {
        drawPlaque(ctx, pl, false, pl.id === mergeId || pl.id === this.hoverPlaqueId, this.winningPlaqueIds.has(pl.id));
      }
      if (draggedPlaque) {
        drawPlaque(ctx, draggedPlaque, true, false, false);
      }
      for (const pl of plaqueOrder) {
        drawPlaqueBubble(ctx, pl);
      }
      if (draggedPlaque) {
        drawPlaqueBubble(ctx, draggedPlaque);
      }
    }

    if (showControls && this.state === 'gameover') {
      roundRect(ctx, 130, 178, 540, 148, 26);
      ctx.fillStyle = 'rgba(0, 0, 0, 0.82)';
      ctx.fill();
      ctx.lineWidth = 3;
      ctx.strokeStyle = this.gameOverReason === 'BROKE' ? '#F87171' : '#FACC15';
      ctx.stroke();

      ctx.fillStyle = '#F8FAFC';
      ctx.font = '800 34px system-ui, -apple-system, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('GAME OVER', 400, 228);

      ctx.fillStyle = this.gameOverReason === 'BROKE' ? '#FCA5A5' : '#FDE047';
      ctx.font = '700 22px ui-monospace, SFMono-Regular, Menlo, monospace';
      ctx.fillText(this.gameOverReason, 400, 278);
    }

    if (showControls) {
      this.buttonGroup.draw(ctx, p);
    }
  }
}

export const APP_OPTIONS = {
  title: 'Chips',
  backUrl: '../',
  paletteKey: 'chips',
};
