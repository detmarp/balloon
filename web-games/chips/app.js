// Demo sandbox for iterating on shared chip mechanics and reusable canvas controls.
import { roundRect } from '../core/ui.js';
import {
  CHIP_R,
  STACK_STEP_Y,
  PLAQUE_W,
  PLAQUE_H,
  PLAQUE_STEP,
  PLAQUE_MINT_THRESHOLD,
  PLAQUE_KEEP_CHIPS,
  MAX_PLAQUES,
  MAX_CHIPS_PER_PAYOUT_PILE,
  ChipTable,
  chipClamp,
  formatChipValue,
  sumChips,
  sortChipsLargestFirst,
  amountToChips,
  getPlaqueInnerBounds,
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
const PLAQUE_REST_Y = 532;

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

export class ChipsApp {
  constructor(fw) {
    this.fw = fw;
    this.state = 'betting'; // 'betting' | 'hold' | 'collect' | 'gameover'
    this.holdTimer = 0;
    this.gameOverReason = '';
    this.roundSummary = new Map(); // bucketId -> { stake, payout, net }
    this.winningPileIds = new Set();
    this.losingPileIds = new Set();
    this.winningPlaqueIds = new Set();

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
      enablePlaques: true,
      plaqueRestY: PLAQUE_REST_Y,
      scaleForPile: (pile) => (pile.bucket ? BUCKET_CHIP_SCALE : 1),
      plaqueScaleFor: (plaque) => (plaque.bucket ? BUCKET_CHIP_SCALE : 1),
      zoneForPile: (pile) => pile.bucket || 'player',
      repelDistForPile: (pile) => (pile.bucket ? 58 : CHIP_R * 2 + 12),
      isLocked: (pile) => !!pile.bucket && this.state !== 'betting',
      isWin: (pile) => this.winningPileIds.has(pile.id),
      isPlaqueWin: (plaque) => this.winningPlaqueIds.has(plaque.id),
      canInteract: () => this.state === 'betting' || this.state === 'hold',
      canDragPile: (pile) => {
        if (this.state === 'betting') return true;
        if (this.state === 'hold') return !pile.bucket;
        return false;
      },
      canDragPlaque: (plaque) => {
        if (this.state === 'betting') return true;
        if (this.state === 'hold') return !plaque.bucket;
        return false;
      },
      isPlaqueSplitBlocked: () => this.state !== 'betting' || this.table.plaques.some((pl) => !!pl.bucket),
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
      plaqueBoundsFor: (plaque) => {
        if (plaque.bucket) {
          const b = BUCKET_MAP.get(plaque.bucket);
          if (b) return getPlaqueInnerBounds(b, BUCKET_CHIP_SCALE);
        }
        return {
          minX: PLAQUE_W / 2 + 14,
          maxX: 800 - PLAQUE_W / 2 - 14,
          minY: HOLD_LINE_Y + PLAQUE_H / 2 + 12,
          maxY: 800 - (PLAQUE_H / 2 + 7 + 34 + 8),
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
      onPop: (pile, popped) => {
        if (pile.bucket) {
          popped.bucket = pile.bucket;
          popped.scale = BUCKET_CHIP_SCALE;
        }
      },
      onDropPile: (pile) => {
        const hitBucket = this.state === 'betting' ? findBucketAt(pile.x, pile.y) : null;
        if (hitBucket) {
          pile.bucket = hitBucket.id;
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
            pile.tx = chipClamp(pile.x, hitBucket.inner.minX, hitBucket.inner.maxX);
            pile.ty = chipClamp(pile.y, hitBucket.inner.minY, hitBucket.inner.maxY);
          }
          return true;
        }
        pile.bucket = null;
        return false;
      },
      onDropPlaque: (plaque) => {
        const hitBucket = this.state === 'betting' ? findBucketAt(plaque.x, plaque.y) : null;
        plaque.bucket = hitBucket ? hitBucket.id : null;
        const b = this.table.getPlaqueBounds(plaque);
        plaque.tx = chipClamp(plaque.x, b.minX, b.maxX);
        plaque.ty = chipClamp(plaque.y, b.minY, b.maxY);
        return true;
      },
    });

    this.flying = []; // Demo animated chips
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

  get plaques() {
    return this.table.plaques;
  }

  set plaques(val) {
    this.table.plaques = val;
  }

  get sortGlides() {
    return this.table.sortGlides;
  }

  get drag() {
    return this.table.drag;
  }

  makePile(x, y, chips, extra = {}) {
    const opts = typeof extra === 'object' && extra !== null ? extra : { homeDenom: extra };
    return this.table.makePile(x, y, chips, opts);
  }

  makePlaque(x, y, value, bucket = null) {
    return this.table.makePlaque(x, y, value, { bucket });
  }

  popTopChip(pile) {
    return this.table.popTopChip(pile);
  }

  tryConvertPile(pile) {
    return this.table.tryConvertPile(pile);
  }

  autoMintPlaques() {
    return this.table.autoMintPlaques();
  }

  doubleTapPlaque(plaque) {
    return this.table.doubleTapPlaque(plaque);
  }

  getTableTotal() {
    let total = 0;
    for (const p of this.table.piles) {
      if (p.bucket) total += sumChips(p.chips);
    }
    for (const pl of this.table.plaques) {
      if (pl.bucket) total += pl.value;
    }
    return total;
  }

  getTotalValue() {
    return this.table.getTotalValue();
  }

  sortChips() {
    if (this.state === 'gameover') return false;
    const ok = this.table.sortSmart();
    this.syncButtons();
    return ok;
  }

  syncButtons() {
    const hasBet = this.getTableTotal() > 0;
    this.playBtn.disabled = this.state !== 'betting' || !hasBet;
    this.collectBtn.disabled = this.state !== 'collect';
    this.sortBtn.disabled = this.state === 'gameover' || !this.table.hasFreeItems();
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
    this.flying = [];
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
    this.table.clearSortGlides();
    this.table.drag = null;
    this.table.plaqueDrag = null;
    this.syncButtons();
    return true;
  }

  enterCollect() {
    this.state = 'collect';
    this.holdTimer = 0;
    this.table.drag = null;
    this.table.plaqueDrag = null;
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
      for (const pl of this.table.plaques) {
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

    // Resolve plaques directly as plaques
    const keptPlaques = [];
    for (const pl of this.table.plaques) {
      if (!pl.bucket) {
        keptPlaques.push(pl);
        continue;
      }
      const b = BUCKET_MAP.get(pl.bucket);
      if (!b || b.mult === 0) continue;
      pl.value *= b.mult;
      pl.bucket = null;
      pl.tx = chipClamp(pl.x, PLAQUE_W / 2 + 14, 800 - PLAQUE_W / 2 - 14);
      pl.ty = PLAQUE_REST_Y;
      keptPlaques.push(pl);
    }
    this.table.plaques = keptPlaques;

    for (const p of this.table.piles) {
      if (!p.bucket) {
        kept.push(p);
        continue;
      }
      const b = BUCKET_MAP.get(p.bucket);
      if (!b || b.mult === 0) continue;
      const stake = sumChips(p.chips);
      const profit = stake * (b.mult - 1);
      p.bucket = null;
      p.tx = chipClamp(p.x, CHIP_R + 14, 800 - CHIP_R - 14);
      p.ty = TRAY_Y - 12;
      kept.push(p);
      pendingChipProfit += profit;
    }

    // Fold huge chip profit straight into a plaque before spawning chips
    if (pendingChipProfit >= PLAQUE_MINT_THRESHOLD) {
      const mint = Math.floor((pendingChipProfit - PLAQUE_KEEP_CHIPS) / PLAQUE_STEP) * PLAQUE_STEP;
      const freePlaques = this.table.plaques.filter((pl) => !pl.bucket);
      if (freePlaques.length > 0) {
        freePlaques.slice().sort((a, b) => b.value - a.value)[0].value += mint;
        pendingChipProfit -= mint;
      } else if (this.table.plaques.length < MAX_PLAQUES) {
        this.table.plaques.push(this.makePlaque(400, PLAQUE_REST_Y, mint, null));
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
    this.table.autoMintPlaques();

    this.roundSummary.clear();
    this.winningPileIds.clear();
    this.losingPileIds.clear();
    this.winningPlaqueIds.clear();
    this.table.clearSortGlides();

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
    this.table.handleInput(dt, touches, this.simTime, unclaimedNew);
  }

  updateState(dt) {
    if (this.state === 'hold') {
      this.holdTimer -= dt;
      if (this.holdTimer <= 0) {
        this.enterCollect();
      }
    }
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
    this.winningPlaqueIds.clear();
    this.table.plaques = [];
    this.table.plaqueDrag = null;
    this.table.drag = null;
    this.table.effects = [];
    this.table.clearSortGlides();
    this.flying = [];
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

        if (this.state === 'collect' && sum) {
          const text = b.mult === 0 ? 'LOST' : `+${formatChipValue(sum.net)}`;
          ctx.fillStyle = b.mult === 0 ? '#FCA5A5' : '#86EFAC';
          ctx.font = '800 18px ui-monospace, SFMono-Regular, Menlo, monospace';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(text, b.x + b.w / 2, b.y + 22);
        }

        ctx.fillStyle = p.rgba('bright', this.state === 'hold' ? 0.55 : 0.9);
        ctx.font = '700 20px system-ui, -apple-system, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(b.label, b.x + b.w / 2, b.y + b.h - 22);
      }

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
    });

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
