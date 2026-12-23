import { roundRect } from '../core/ui.js';
import { CanvasButtonGroup } from '../shared/buttons.js';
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
} from '../shared/chips.js';

// Top header section (matched to Chips layout)
const TOP_BAR_Y = 14;
const TOP_BAR_H = 104;

// Full-width betting board (0 and 00 across the top row; no "2 to 1" column)
const BOARD_X = 6;
const BOARD_W = 788;
const BOARD_COLS = 12;
const BOARD_ROWS = 3;
const CELL_W = BOARD_W / BOARD_COLS; // ~65.67 px
const ZERO_Y = 134;
const ZERO_H = 56; // 134..190
const CELL_H = 78;
const GRID_Y = ZERO_Y + ZERO_H; // 190
const GRID_H = BOARD_ROWS * CELL_H; // 234 px (190..424)
const DOZEN_Y = GRID_Y + GRID_H; // 424
const DOZEN_H = 52; // 424..476
const OUTSIDE_Y = DOZEN_Y + DOZEN_H; // 476
const OUTSIDE_H = 58; // 476..534

// Bottom chip play area (550..786)
const CHIP_AREA_Y = 550;
const CHIP_AREA_H = 236;
const BUBBLE_BOTTOM_CLEARANCE = CHIP_R + 7 + 34 + 8; // 95
const MAX_PILE_Y = 800 - BUBBLE_BOTTOM_CLEARANCE; // 705
const FREE_MIN_Y = CHIP_AREA_Y + CHIP_R + 6; // 602
const TRAY_Y = 696;
const PLAQUE_REST_Y = 598;
const BOARD_SCALE = 0.5;
const DRAG_OFFSET_Y = -24;
const WIN_GOAL = 1_000_000_000;

const EDGE_SNAP = 13;

const ZERO_BETS = [
  { key: 'num:0', label: '0', payout: 35, numbers: [0], x: BOARD_X, w: BOARD_W / 2 },
  { key: 'num:00', label: '00', payout: 35, numbers: ['00'], x: BOARD_X + BOARD_W / 2, w: BOARD_W / 2 },
];

const RED_NUMS = new Set([
  1, 3, 5, 7, 9, 12, 14, 16, 18,
  19, 21, 23, 25, 27, 30, 32, 34, 36,
]);

// Authentic American 38-pocket double-zero wheel order (clockwise)
export const AMERICAN_WHEEL = [
  0, 28, 9, 26, 30, 11, 7, 20, 32, 17, 5, 22, 34, 15, 3, 24, 36, 13, 1,
  '00', 27, 10, 25, 29, 12, 8, 19, 31, 18, 6, 21, 33, 16, 4, 23, 35, 14, 2,
];
const POCKET_COUNT = AMERICAN_WHEEL.length;
const POCKET_ANGLE = (Math.PI * 2) / POCKET_COUNT;

// Option B side-by-side layout & animated transition constants
const WHEEL_TRANSITION_DURATION = 0.3;
const PLAY_CENTER_Y = 460;
const WHEEL_CX = 598;
const WHEEL_CY = PLAY_CENTER_Y;
const WHEEL_R = 186;
const BALL_TRACK_R = 0.835;
const BALL_POCKET_R = 0.562;

function clamp(v, min, max) {
  return Math.max(min, Math.min(max, v));
}

function easeInOutCubic(t) {
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
}

function numberAt(row, col) {
  return col * 3 + (3 - row);
}

function isRed(n) {
  return RED_NUMS.has(n);
}

const DOZEN_BETS = [
  { key: 'd1', label: '1st 12', payout: 2, start: 1, end: 12, x: BOARD_X, w: BOARD_W / 3 },
  { key: 'd2', label: '2nd 12', payout: 2, start: 13, end: 24, x: BOARD_X + BOARD_W / 3, w: BOARD_W / 3 },
  { key: 'd3', label: '3rd 12', payout: 2, start: 25, end: 36, x: BOARD_X + (BOARD_W * 2) / 3, w: BOARD_W / 3 },
];

const OUTSIDE_BETS = [
  { key: 'low', label: '1–18', payout: 1, match: (n) => n >= 1 && n <= 18 },
  { key: 'even', label: 'EVEN', payout: 1, match: (n) => n % 2 === 0 },
  { key: 'red', label: 'RED', payout: 1, match: (n) => isRed(n) },
  { key: 'black', label: 'BLACK', payout: 1, match: (n) => !isRed(n) },
  { key: 'odd', label: 'ODD', payout: 1, match: (n) => n % 2 === 1 },
  { key: 'high', label: '19–36', payout: 1, match: (n) => n >= 19 && n <= 36 },
].map((b, i) => ({
  ...b,
  x: BOARD_X + (BOARD_W / 6) * i,
  y: OUTSIDE_Y,
  w: BOARD_W / 6,
  h: OUTSIDE_H,
}));

function buildNumbers(start, end) {
  const arr = [];
  for (let n = start; n <= end; n++) arr.push(n);
  return arr;
}

// Resolve a board coordinate to a straight, split, corner, dozen, or even-money bet spot
export function hitTestBetSpot(x, y) {
  if (x < BOARD_X - 4 || x > BOARD_X + BOARD_W + 4) return null;

  // Top 0 / 00 row (plus split right on the seam between them)
  if (y >= ZERO_Y - 4 && y < GRID_Y) {
    const seamX = BOARD_X + BOARD_W / 2;
    if (Math.abs(x - seamX) <= EDGE_SNAP) {
      return {
        key: 'split:0-00',
        kind: 'split',
        label: 'SPLIT 0-00',
        payout: 17,
        numbers: [0, '00'],
        cx: seamX,
        cy: ZERO_Y + ZERO_H / 2,
      };
    }
    const idx = x < seamX ? 0 : 1;
    const z = ZERO_BETS[idx];
    return {
      key: z.key,
      kind: 'straight',
      label: `#${z.label}`,
      payout: z.payout,
      numbers: z.numbers,
      cx: z.x + z.w / 2,
      cy: ZERO_Y + ZERO_H / 2,
    };
  }

  if (y >= GRID_Y - 4 && y <= GRID_Y + GRID_H + 4) {
    const lx = clamp(x - BOARD_X, 0, BOARD_W - 0.01);
    const ly = clamp(y - GRID_Y, 0, GRID_H - 0.01);
    const colF = lx / CELL_W;
    const rowF = ly / CELL_H;
    const col = clamp(Math.floor(colF), 0, BOARD_COLS - 1);
    const row = clamp(Math.floor(rowF), 0, BOARD_ROWS - 1);

    const dxLeft = (colF - col) * CELL_W;
    const dxRight = (col + 1 - colF) * CELL_W;
    const dyTop = (rowF - row) * CELL_H;
    const dyBot = (row + 1 - rowF) * CELL_H;

    const nearLeft = col > 0 && dxLeft <= EDGE_SNAP;
    const nearRight = col < BOARD_COLS - 1 && dxRight <= EDGE_SNAP;
    const nearTop = row > 0 && dyTop <= EDGE_SNAP;
    const nearBot = row < BOARD_ROWS - 1 && dyBot <= EDGE_SNAP;

    if ((nearLeft || nearRight) && (nearTop || nearBot)) {
      const c0 = nearLeft ? col - 1 : col;
      const r0 = nearTop ? row - 1 : row;
      const nums = [
        numberAt(r0 + 1, c0),
        numberAt(r0, c0),
        numberAt(r0 + 1, c0 + 1),
        numberAt(r0, c0 + 1),
      ].sort((a, b) => a - b);
      return {
        key: `corner:${nums.join('-')}`,
        kind: 'corner',
        label: `CORNER ${nums.join(',')}`,
        payout: 8,
        numbers: nums,
        cx: BOARD_X + (c0 + 1) * CELL_W,
        cy: GRID_Y + (r0 + 1) * CELL_H,
      };
    }

    if (nearLeft || nearRight) {
      const c0 = nearLeft ? col - 1 : col;
      const nums = [numberAt(row, c0), numberAt(row, c0 + 1)].sort((a, b) => a - b);
      return {
        key: `split:${nums.join('-')}`,
        kind: 'split',
        label: `SPLIT ${nums.join('-')}`,
        payout: 17,
        numbers: nums,
        cx: BOARD_X + (c0 + 1) * CELL_W,
        cy: GRID_Y + (row + 0.5) * CELL_H,
      };
    }

    if (nearTop || nearBot) {
      const r0 = nearTop ? row - 1 : row;
      const nums = [numberAt(r0, col), numberAt(r0 + 1, col)].sort((a, b) => a - b);
      return {
        key: `split:${nums.join('-')}`,
        kind: 'split',
        label: `SPLIT ${nums.join('-')}`,
        payout: 17,
        numbers: nums,
        cx: BOARD_X + (col + 0.5) * CELL_W,
        cy: GRID_Y + (r0 + 1) * CELL_H,
      };
    }

    const num = numberAt(row, col);
    return {
      key: `num:${num}`,
      kind: 'straight',
      label: `#${num}`,
      payout: 35,
      numbers: [num],
      cx: BOARD_X + (col + 0.5) * CELL_W,
      cy: GRID_Y + (row + 0.5) * CELL_H,
    };
  }

  if (y > DOZEN_Y && y <= DOZEN_Y + DOZEN_H) {
    const idx = clamp(Math.floor((x - BOARD_X) / (BOARD_W / 3)), 0, 2);
    const d = DOZEN_BETS[idx];
    return {
      key: d.key,
      kind: 'dozen',
      label: d.label,
      payout: d.payout,
      numbers: buildNumbers(d.start, d.end),
      cx: d.x + d.w / 2,
      cy: DOZEN_Y + DOZEN_H / 2,
    };
  }

  if (y > OUTSIDE_Y && y <= OUTSIDE_Y + OUTSIDE_H) {
    const idx = clamp(Math.floor((x - BOARD_X) / (BOARD_W / 6)), 0, 5);
    const b = OUTSIDE_BETS[idx];
    const nums = [];
    for (let n = 1; n <= 36; n++) {
      if (b.match(n)) nums.push(n);
    }
    return {
      key: b.key,
      kind: 'outside',
      label: b.label,
      payout: b.payout,
      numbers: nums,
      cx: b.x + b.w / 2,
      cy: OUTSIDE_Y + OUTSIDE_H / 2,
    };
  }

  return null;
}

export class RouletteApp {
  constructor(fw) {
    this.fw = fw;
    this.lastHudKey = '';
    this.demoTimer = 0;
    this.demoPhase = 'bet';
    this.demoBets = [];
    this.simTime = 0;
    this.hoverBet = null;

    // 4-state game loop: 'idle' | 'spinning' | 'result' | 'gameover'
    this.spinState = 'idle';
    this.spinDuration = 1.8;
    this.flickInterval = 0.05;
    this.spinTimer = 0;
    this.flickTimer = 0;
    this.spinDisplay = null;
    this.spinResult = null;
    this.targetResult = null;
    this.forcedResult = null;
    this.wheelProgress = 0;
    this.wheelAngle = 0;
    this.wheelStartAngle = 0;
    this.wheelTargetAngle = 0;
    this.ballAngle = -Math.PI / 2;
    this.ballStartAngle = -Math.PI / 2;
    this.ballTargetAngle = -Math.PI / 2;
    this.ballRadiusFactor = BALL_POCKET_R;
    this.winningPileIds = new Set();
    this.losingPileIds = new Set();
    this.winningPlaqueIds = new Set();
    this.losingPlaqueIds = new Set();
    this.roundSummary = null; // { stake, returnTotal, net }
    this.gameOverReason = '';

    // Shared ChipTable engine with plaques enabled
    this.table = new ChipTable({
      chipR: CHIP_R,
      stackStepY: STACK_STEP_Y,
      snapDist: 28,
      trayX: (i) => 76 + i * 108,
      trayY: TRAY_Y,
      minX: CHIP_R + 14,
      maxX: 800 - CHIP_R - 14,
      minY: FREE_MIN_Y,
      maxY: MAX_PILE_Y,
      clampDrag: true,
      dragMinX: 28,
      dragMaxX: 772,
      dragMinY: ZERO_Y + 8,
      dragMaxY: 752,
      enablePlaques: true,
      plaqueRestY: PLAQUE_REST_Y,
      scaleForPile: (pile) => (pile.bet ? BOARD_SCALE : 1),
      plaqueScaleFor: (plaque) => (plaque.bet ? BOARD_SCALE : 1),
      isPileFree: (pile) => !pile.bet,
      isPlaqueFree: (plaque) => !plaque.bet,
      isLocked: (pile) => !!pile.bet,
      isWin: (pile) => this.spinState === 'result' && this.winningPileIds.has(pile.id),
      isPlaqueWin: (plaque) => this.spinState === 'result' && this.winningPlaqueIds.has(plaque.id),
      canInteract: () => this.spinState === 'idle' && this.wheelProgress <= 0.001,
      isPlaqueSplitBlocked: () => this.spinState !== 'idle' || this.wheelProgress > 0.001 || this.table.plaques.some((pl) => !!pl.bet),
      plaqueBoundsFor: (plaque) => {
        if (plaque.bet) {
          return { minX: plaque.bet.cx, maxX: plaque.bet.cx, minY: plaque.bet.cy, maxY: plaque.bet.cy };
        }
        return {
          minX: PLAQUE_W / 2 + 14,
          maxX: 800 - PLAQUE_W / 2 - 14,
          minY: CHIP_AREA_Y + PLAQUE_H / 2 + 8,
          maxY: 800 - (PLAQUE_H / 2 + 7 + 34 + 8),
        };
      },
      popTarget: (pile) => {
        if (pile.bet) {
          // Pop chips off a betting spot cleanly down into the chip area
          return {
            x: chipClamp(pile.x, CHIP_R + 14, 800 - CHIP_R - 14),
            y: chipClamp(CHIP_AREA_Y + 62, FREE_MIN_Y, MAX_PILE_Y),
          };
        }
        return {
          x: chipClamp(pile.x, CHIP_R + 14, 800 - CHIP_R - 14),
          y: chipClamp(pile.y - 96, FREE_MIN_Y, MAX_PILE_Y),
        };
      },
      onPop: (_pile, popped) => {
        popped.bet = null;
        popped.scale = 1;
        this.syncButtons();
      },
      onDragMove: (pile) => {
        if (!pile) {
          this.hoverBet = null;
          return;
        }
        this.hoverBet = pile.y < CHIP_AREA_Y + 14
          ? hitTestBetSpot(pile.x, pile.y + DRAG_OFFSET_Y)
          : null;
      },
      onDropPile: (pile) => {
        const betTarget = pile.y < CHIP_AREA_Y + 14
          ? hitTestBetSpot(pile.x, pile.y + DRAG_OFFSET_Y)
          : null;
        if (betTarget) {
          const existing = this.table.piles.find(
            (other) => other !== pile && other.bet && other.bet.key === betTarget.key
          );
          if (existing) {
            existing.chips.push(...pile.chips);
            sortChipsLargestFirst(existing.chips);
            pile.chips = [];
          } else {
            pile.bet = betTarget;
            pile.tx = betTarget.cx;
            pile.ty = betTarget.cy;
          }
          this.syncButtons();
          return true;
        }
        pile.bet = null;
        this.syncButtons();
        return false;
      },
      onDropPlaque: (plaque) => {
        const betTarget = plaque.y < CHIP_AREA_Y + 14
          ? hitTestBetSpot(plaque.x, plaque.y + DRAG_OFFSET_Y)
          : null;
        if (betTarget) {
          const existing = this.table.plaques.find(
            (other) => other !== plaque && other.bet && other.bet.key === betTarget.key
          );
          if (existing) {
            existing.value += plaque.value;
            this.table.plaques = this.table.plaques.filter((item) => item.id !== plaque.id);
          } else {
            plaque.bet = betTarget;
            plaque.tx = betTarget.cx;
            plaque.ty = betTarget.cy;
          }
          this.syncButtons();
          return true;
        }
        plaque.bet = null;
        const b = this.table.getPlaqueBounds(plaque);
        plaque.tx = chipClamp(plaque.x, b.minX, b.maxX);
        plaque.ty = chipClamp(plaque.y, b.minY, b.maxY);
        this.syncButtons();
        return true;
      },
    });

    // Upper-right square SPIN / result display box
    const spinSize = 84;
    this.spinRect = {
      x: 780 - 12 - spinSize,
      y: TOP_BAR_Y + (TOP_BAR_H - spinSize) / 2,
      w: spinSize,
      h: spinSize,
    };

    // Left-side button row: Collect, Sort, Cancel, Reset, plus green cheat 00 button
    const leftAreaW = this.spinRect.x - 16 - 20;
    const btnW = 122;
    const cheatW = 70;
    const btnH = 44;
    const gap = 12;
    const totalW = btnW * 4 + cheatW + gap * 4;
    const startX = 20 + (leftAreaW - totalW) / 2;
    const btnY = TOP_BAR_Y + 12;
    this.scoreCenterX = 20 + leftAreaW / 2;

    this.buttonGroup = new CanvasButtonGroup([
      {
        id: 'collect',
        label: 'Collect',
        x: startX,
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
        x: startX + btnW + gap,
        y: btnY,
        w: btnW,
        h: btnH,
        fill: 'rgba(37, 99, 235, 0.52)',
        pressedFill: 'rgba(59, 130, 246, 0.72)',
        stroke: 'rgba(147, 197, 253, 0.68)',
        onClick: () => this.sortChips(),
      },
      {
        id: 'cancel',
        label: 'Cancel',
        x: startX + (btnW + gap) * 2,
        y: btnY,
        w: btnW,
        h: btnH,
        fill: 'rgba(220, 38, 38, 0.45)',
        pressedFill: 'rgba(239, 68, 68, 0.68)',
        stroke: 'rgba(252, 165, 165, 0.68)',
        onClick: () => this.cancelBets(),
      },
      {
        id: 'reset',
        label: 'Reset',
        x: startX + (btnW + gap) * 3,
        y: btnY,
        w: btnW,
        h: btnH,
        onClick: () => this.resetGame(),
      },
      {
        id: 'cheat00',
        label: '00',
        x: startX + (btnW + gap) * 4,
        y: btnY,
        w: cheatW,
        h: btnH,
        font: '800 18px system-ui, -apple-system, sans-serif',
        fill: 'rgba(21, 128, 61, 0.85)',
        pressedFill: 'rgba(22, 163, 74, 0.95)',
        stroke: 'rgba(134, 239, 172, 0.82)',
        onClick: () => this.startSpin('00'),
      },
      {
        id: 'spin',
        label: 'SPIN',
        x: this.spinRect.x,
        y: this.spinRect.y,
        w: this.spinRect.w,
        h: this.spinRect.h,
        radius: 16,
        font: '800 22px system-ui, -apple-system, sans-serif',
        fill: 'rgba(22, 163, 74, 0.68)',
        pressedFill: 'rgba(34, 197, 94, 0.85)',
        stroke: 'rgba(134, 239, 172, 0.78)',
        onClick: () => this.startSpin(),
      },
    ]);
    this.buttons = this.buttonGroup.buttons;
    this.collectBtn = this.buttons[0];
    this.sortBtn = this.buttons[1];
    this.cancelBtn = this.buttons[2];
    this.resetBtn = this.buttons[3];
    this.cheat00Btn = this.buttons[4];
    this.spinBtn = this.buttons[5];

    this.table.resetBankroll();
    this.syncButtons();

    fw.hud.innerHTML = `
      <div class="fw-meta">
        <div class="fw-stat">
          <span class="fw-label">Total</span>
          <span class="fw-value" data-total>0</span>
        </div>
        <div class="fw-stat">
          <span class="fw-label">Bet</span>
          <span class="fw-value" data-bet>0</span>
        </div>
      </div>
    `;
    this.totalEl = fw.hud.querySelector('[data-total]');
    this.betEl = fw.hud.querySelector('[data-bet]');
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

  getTotalValue() {
    return this.table.getTotalValue();
  }

  getBetTotal() {
    let bet = 0;
    for (const p of this.table.piles) {
      if (p.bet) bet += sumChips(p.chips);
    }
    for (const pl of this.table.plaques) {
      if (pl.bet) bet += pl.value;
    }
    return bet;
  }

  hasFreeItems() {
    return this.table.piles.some((p) => !p.bet) || this.table.plaques.some((pl) => !pl.bet);
  }

  clearRoundState() {
    this.winningPileIds.clear();
    this.losingPileIds.clear();
    this.winningPlaqueIds.clear();
    this.losingPlaqueIds.clear();
    this.roundSummary = null;
  }

  syncButtons() {
    const isIdle = this.spinState === 'idle';
    const isResult = this.spinState === 'result';
    const hasBet = this.getBetTotal() > 0;
    const hasFree = this.hasFreeItems();

    this.collectBtn.disabled = !isResult;
    this.sortBtn.disabled = !isIdle || !hasFree;
    this.cancelBtn.disabled = !isIdle || !hasBet;
    this.resetBtn.disabled = false;
    this.cheat00Btn.disabled = !isIdle || !hasBet;
    this.spinBtn.disabled = !isIdle || !hasBet;
  }

  sortChips() {
    if (this.spinState !== 'idle') return false;
    const ok = this.table.sortSmart();
    this.syncButtons();
    return ok;
  }

  cancelBets() {
    if (this.spinState !== 'idle') return false;
    for (const p of this.table.piles) p.bet = null;
    for (const pl of this.table.plaques) pl.bet = null;
    this.table.sortSmart();
    this.hoverBet = null;
    this.syncButtons();
    return true;
  }

  resetGame() {
    this.table.resetBankroll();
    this.hoverBet = null;
    this.gameOverReason = '';
    this.resetSpinState();
  }

  updateHud() {
    const total = this.getTotalValue();
    const bet = this.getBetTotal();
    const key = `${total}|${bet}`;
    if (key === this.lastHudKey) return;
    this.lastHudKey = key;
    if (this.totalEl) this.totalEl.textContent = formatChipValue(total);
    if (this.betEl) this.betEl.textContent = formatChipValue(bet);
  }

  pickRandomPocket(exclude = null) {
    let pick = null;
    for (let i = 0; i < 6; i++) {
      const idx = Math.floor(Math.random() * 38);
      pick = idx === 0 ? 0 : idx === 1 ? '00' : idx - 1;
      if (pick !== exclude) break;
    }
    return pick;
  }

  getPocketCenterAngle(val, wheelAngle = this.wheelAngle) {
    const idx = AMERICAN_WHEEL.indexOf(val);
    if (idx < 0) return wheelAngle - Math.PI / 2;
    return wheelAngle + idx * POCKET_ANGLE - Math.PI / 2;
  }

  getPocketAtBall() {
    const twoPi = Math.PI * 2;
    let rel = (this.ballAngle - this.wheelAngle + Math.PI / 2) % twoPi;
    if (rel < 0) rel += twoPi;
    const idx = Math.floor((rel + POCKET_ANGLE / 2) / POCKET_ANGLE) % POCKET_COUNT;
    return AMERICAN_WHEEL[idx];
  }

  getPocketColor(val) {
    if (val === 0 || val === '00') return '#15803D';
    return isRed(val) ? '#C81E1E' : '#18181B';
  }

  getPocketColorLabel(val) {
    if (val === 0 || val === '00') return 'GREEN';
    return isRed(val) ? 'RED' : 'BLACK';
  }

  startSpin(forcedResult = null) {
    if (this.spinState !== 'idle' || this.getBetTotal() <= 0) return false;
    const target = forcedResult !== null ? forcedResult : this.pickRandomPocket(null);
    this.spinState = 'spinning';
    this.spinTimer = this.spinDuration;
    this.flickTimer = this.flickInterval;
    this.spinResult = null;
    this.targetResult = target;
    this.forcedResult = forcedResult;

    // Wheel rotates clockwise ~2.5-3.2 turns; ball orbits counter-clockwise ~4.5 turns
    // and lands dead-center inside targetResult's pocket wedge.
    this.wheelStartAngle = this.wheelAngle;
    this.wheelTargetAngle = this.wheelStartAngle + Math.PI * 2 * (2.5 + Math.random() * 0.7);
    const finalPocketAngle = this.getPocketCenterAngle(target, this.wheelTargetAngle);
    const desiredDelta = -Math.PI * 2 * 4.5;
    const rawDiff = finalPocketAngle - this.ballAngle;
    const turns = Math.round((rawDiff - desiredDelta) / (Math.PI * 2));
    this.ballStartAngle = this.ballAngle;
    this.ballTargetAngle = finalPocketAngle - turns * Math.PI * 2;
    this.ballRadiusFactor = BALL_TRACK_R;

    this.spinDisplay = this.getPocketAtBall();
    this.clearRoundState();
    this.table.drag = null;
    this.table.plaqueDrag = null;
    this.table.lastTap.pileId = null;
    this.table.lastPlaqueTap.plaqueId = null;
    this.hoverBet = null;
    this.syncButtons();
    return true;
  }

  resetSpinState() {
    this.spinState = 'idle';
    this.spinTimer = 0;
    this.flickTimer = 0;
    this.spinDisplay = null;
    this.spinResult = null;
    this.targetResult = null;
    this.forcedResult = null;
    this.clearRoundState();
    this.syncButtons();
  }

  enterResult() {
    this.spinTimer = 0;
    this.spinState = 'result';
    this.spinResult = this.forcedResult !== null
      ? this.forcedResult
      : (this.targetResult ?? this.spinDisplay ?? this.pickRandomPocket(null));
    this.targetResult = this.spinResult;
    this.spinDisplay = this.spinResult;

    // Snap wheel and ball cleanly into the winning pocket center
    this.wheelAngle = this.wheelTargetAngle;
    this.ballAngle = this.ballTargetAngle;
    this.ballRadiusFactor = BALL_POCKET_R;

    this.clearRoundState();
    let stake = 0;
    let returnTotal = 0;

    for (const p of this.table.piles) {
      if (!p.bet) continue;
      const amt = sumChips(p.chips);
      stake += amt;
      if (p.bet.numbers.includes(this.spinResult)) {
        this.winningPileIds.add(p.id);
        returnTotal += amt * (p.bet.payout + 1);
      } else {
        this.losingPileIds.add(p.id);
      }
    }

    for (const pl of this.table.plaques) {
      if (!pl.bet) continue;
      stake += pl.value;
      if (pl.bet.numbers.includes(this.spinResult)) {
        this.winningPlaqueIds.add(pl.id);
        returnTotal += pl.value * (pl.bet.payout + 1);
      } else {
        this.losingPlaqueIds.add(pl.id);
      }
    }

    this.roundSummary = { stake, returnTotal, net: returnTotal - stake };
    this.syncButtons();
  }

  collectWinnings() {
    if (this.spinState !== 'result') return false;

    const keptPlaques = [];
    for (const pl of this.table.plaques) {
      if (!pl.bet) {
        keptPlaques.push(pl);
        continue;
      }
      if (!pl.bet.numbers.includes(this.spinResult)) continue;
      pl.value *= (pl.bet.payout + 1);
      pl.bet = null;
      pl.tx = chipClamp(pl.x, PLAQUE_W / 2 + 14, 800 - PLAQUE_W / 2 - 14);
      pl.ty = PLAQUE_REST_Y;
      keptPlaques.push(pl);
    }
    this.table.plaques = keptPlaques;

    const keptPiles = [];
    let pendingChipProfit = 0;
    for (const p of this.table.piles) {
      if (!p.bet) {
        keptPiles.push(p);
        continue;
      }
      if (!p.bet.numbers.includes(this.spinResult)) continue;
      const stake = sumChips(p.chips);
      pendingChipProfit += stake * p.bet.payout;
      p.bet = null;
      p.tx = chipClamp(p.x, CHIP_R + 14, 800 - CHIP_R - 14);
      p.ty = TRAY_Y - 12;
      keptPiles.push(p);
    }

    // Fold huge chip profit straight into a plaque before spawning loose chip piles
    if (pendingChipProfit >= PLAQUE_MINT_THRESHOLD) {
      const mint = Math.floor((pendingChipProfit - PLAQUE_KEEP_CHIPS) / PLAQUE_STEP) * PLAQUE_STEP;
      const freePlaques = this.table.plaques.filter((pl) => !pl.bet);
      if (freePlaques.length > 0) {
        freePlaques.slice().sort((a, b) => b.value - a.value)[0].value += mint;
        pendingChipProfit -= mint;
      } else if (this.table.plaques.length < MAX_PLAQUES) {
        this.table.plaques.push(this.table.makePlaque(400, PLAQUE_REST_Y, mint, { bet: null }));
        pendingChipProfit -= mint;
      }
    }

    const bonusPiles = [];
    if (pendingChipProfit > 0) {
      const winChips = amountToChips(pendingChipProfit, Infinity);
      for (let i = 0; i < winChips.length; i += MAX_CHIPS_PER_PAYOUT_PILE) {
        const chunk = winChips.slice(i, i + MAX_CHIPS_PER_PAYOUT_PILE);
        const offsetX = ((Math.floor(i / MAX_CHIPS_PER_PAYOUT_PILE) % 5) - 2) * 86;
        const pile = this.table.makePile(400, 360, chunk, { bet: null });
        pile.tx = chipClamp(400 + offsetX, CHIP_R + 14, 800 - CHIP_R - 14);
        pile.ty = chipClamp(FREE_MIN_Y + 62, FREE_MIN_Y, MAX_PILE_Y);
        bonusPiles.push(pile);
      }
    }

    this.table.piles = keptPiles.concat(bonusPiles);
    this.table.autoMintPlaques();
    this.table.clearSortGlides();
    this.clearRoundState();

    const total = this.getTotalValue();
    if (total <= 0) {
      this.spinState = 'gameover';
      this.gameOverReason = 'BROKE';
      this.syncButtons();
    } else if (total >= WIN_GOAL) {
      this.spinState = 'gameover';
      this.gameOverReason = formatChipValue(WIN_GOAL);
      this.syncButtons();
    } else {
      this.gameOverReason = '';
      this.resetSpinState();
    }
    return true;
  }

  updateWheelLayout(dt) {
    const target = (this.spinState === 'spinning' || this.spinState === 'result') ? 1 : 0;
    const step = dt / WHEEL_TRANSITION_DURATION;
    if (this.wheelProgress < target) {
      this.wheelProgress = Math.min(target, this.wheelProgress + step);
    } else if (this.wheelProgress > target) {
      this.wheelProgress = Math.max(target, this.wheelProgress - step);
    }
  }

  updateSpin(dt) {
    this.updateWheelLayout(dt);
    if (this.spinState !== 'spinning') return;

    this.spinTimer -= dt;
    this.flickTimer -= dt;
    if (this.spinTimer <= 0) {
      this.enterResult();
      return;
    }

    const t = clamp(1 - this.spinTimer / this.spinDuration, 0, 1);
    const wheelEase = 1 - Math.pow(1 - t, 3);
    const ballEase = 1 - Math.pow(1 - t, 2.7);
    this.wheelAngle = this.wheelStartAngle + (this.wheelTargetAngle - this.wheelStartAngle) * wheelEase;
    this.ballAngle = this.ballStartAngle + (this.ballTargetAngle - this.ballStartAngle) * ballEase;

    // Ball orbits on outer track, spirals smoothly into the pocket, and settles cleanly with a tiny bounce
    if (t < 0.48) {
      this.ballRadiusFactor = BALL_TRACK_R;
    } else if (t < 0.88) {
      const dropT = (t - 0.48) / 0.4;
      const easedDrop = easeInOutCubic(dropT);
      this.ballRadiusFactor = BALL_TRACK_R + (BALL_POCKET_R - BALL_TRACK_R) * easedDrop;
    } else {
      const bounceT = (t - 0.88) / 0.12;
      const bounce = Math.sin(bounceT * Math.PI * 2) * (1 - bounceT) * 0.018;
      this.ballRadiusFactor = BALL_POCKET_R + Math.max(0, bounce);
    }

    this.spinDisplay = this.getPocketAtBall();
  }

  pickDemoBetTarget(kind = 'any') {
    const candidates = [
      () => OUTSIDE_BETS[Math.floor(Math.random() * OUTSIDE_BETS.length)],
      () => DOZEN_BETS[Math.floor(Math.random() * DOZEN_BETS.length)],
    ];
    if (kind === 'outside' || (kind === 'any' && Math.random() < 0.45)) {
      const pick = candidates[Math.floor(Math.random() * candidates.length)]();
      return hitTestBetSpot(pick.x + pick.w / 2, (pick.y ?? DOZEN_Y) + (pick.h ?? DOZEN_H) / 2);
    }
    const rx = BOARD_X + 20 + Math.random() * (BOARD_W - 40);
    const ry = ZERO_Y + 12 + Math.random() * (DOZEN_Y - ZERO_Y - 24);
    return hitTestBetSpot(rx, ry);
  }

  pickUniqueDemoTarget(kind = 'any') {
    const usedKeys = new Set(
      this.table.piles.filter((p) => p.bet).map((p) => p.bet.key)
    );
    for (let tries = 0; tries < 10; tries++) {
      const candidate = this.pickDemoBetTarget(kind);
      if (candidate && !usedKeys.has(candidate.key)) return candidate;
    }
    return this.pickDemoBetTarget(kind);
  }

  placeDemoBet(kind = 'any') {
    const target = this.pickUniqueDemoTarget(kind);
    if (!target) return false;
    const freePiles = this.table.piles.filter((p) => !p.bet && p.chips.length > 0);
    if (freePiles.length === 0) return false;
    const src = freePiles[Math.floor(Math.random() * freePiles.length)];
    const value = src.chips.pop();
    if (src.chips.length === 0) {
      this.table.piles = this.table.piles.filter((p) => p !== src);
    }
    const pile = this.table.makePile(src.x, src.y, [value], { bet: target });
    pile.tx = target.cx;
    pile.ty = target.cy;
    this.table.piles.push(pile);
    this.syncButtons();
    return true;
  }

  moveRandomDemoBet() {
    const betPiles = this.table.piles.filter((p) => p.bet);
    if (betPiles.length === 0) return this.placeDemoBet('outside');
    const pile = betPiles[Math.floor(Math.random() * betPiles.length)];
    const target = this.pickUniqueDemoTarget('any');
    if (!target) return false;
    pile.bet = target;
    pile.tx = target.cx;
    pile.ty = target.cy;
    this.syncButtons();
    return true;
  }

  resetDemoRound() {
    this.resetGame();
    this.wheelProgress = 0;
    this.demoPhase = 'bet';
    this.demoTimer = 20.0;
    this.demoActionTimer = 2.5;
    this.demoBets = [];
    this.placeDemoBet('outside');
  }

  resetDemo() {
    this.resetDemoRound();
  }

  drawDemo(dt) {
    this.simTime += dt;
    this.updateSpin(dt);
    this.table.update(dt);

    if (this.demoPhase === 'bet') {
      this.demoTimer -= dt;
      this.demoActionTimer -= dt;
      if (this.demoTimer <= 0) {
        if (this.getBetTotal() > 0) {
          this.startSpin();
          this.demoPhase = 'spin';
        } else {
          this.resetDemoRound();
        }
      } else if (this.demoActionTimer <= 0) {
        this.demoActionTimer = 2.5;
        const betCount = this.table.piles.filter((p) => p.bet).length;
        if (betCount < 4) {
          this.placeDemoBet(betCount === 0 ? 'outside' : 'any');
        } else {
          this.moveRandomDemoBet();
        }
      }
    } else if (this.demoPhase === 'spin') {
      if (this.spinState === 'result') {
        this.demoPhase = 'result';
        this.demoTimer = 10.0;
      }
    } else if (this.demoPhase === 'result') {
      this.demoTimer -= dt;
      if (this.demoTimer <= 0) {
        this.collectWinnings();
        this.demoPhase = 'collect';
        this.demoTimer = 2.0;
      }
    } else if (this.demoPhase === 'collect') {
      this.demoTimer -= dt;
      if (this.demoTimer <= 0) {
        this.resetDemoRound();
      }
    }

    this.render(false);
  }

  drawPlay(dt, _time, fingers) {
    this.simTime += dt;
    const touches = fingers && fingers.touches ? fingers.touches : [];
    const { unclaimedNew } = this.buttonGroup.handleInput(touches);
    this.table.handleInput(dt, touches, this.simTime, unclaimedNew);
    this.updateSpin(dt);
    this.table.update(dt);
    this.updateHud();
    this.render(true);
  }

  drawTopBar(ctx) {
    const p = this.fw.palette;
    roundRect(ctx, 20, TOP_BAR_Y, 760, TOP_BAR_H, 18);
    ctx.fillStyle = 'rgba(0, 0, 0, 0.22)';
    ctx.fill();
    ctx.lineWidth = 1.5;
    ctx.strokeStyle = p.rgba('bright', 0.14);
    ctx.stroke();

    const showResultCard = this.spinState === 'spinning' || this.spinState === 'result';
    for (const b of this.buttons) {
      if (b.id === 'spin' && showResultCard) continue;
      b.draw(ctx, p);
      if (b.id === 'spin') this.drawSpinButtonWheel(ctx, b);
    }

    if (showResultCard) {
      const r = this.spinRect;
      const val = this.spinDisplay ?? 0;
      const isFinal = this.spinState === 'result';

      roundRect(ctx, r.x + 2, r.y + 3, r.w, r.h, 16);
      ctx.fillStyle = 'rgba(0, 0, 0, 0.36)';
      ctx.fill();

      roundRect(ctx, r.x, r.y, r.w, r.h, 16);
      ctx.fillStyle = this.getPocketColor(val);
      ctx.fill();
      ctx.lineWidth = isFinal ? 3.5 : 2;
      ctx.strokeStyle = isFinal ? '#FACC15' : 'rgba(255, 255, 255, 0.55)';
      ctx.stroke();

      ctx.fillStyle = '#FFFFFF';
      ctx.font = '800 38px system-ui, -apple-system, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(String(val), r.x + r.w / 2, r.y + r.h / 2 + 2);
    }

    let readout = formatChipValue(this.getTotalValue());
    let readoutColor = '#F8FAFC';
    if (this.hoverBet) {
      readout = `${this.hoverBet.label}  (${this.hoverBet.payout}:1)`;
      readoutColor = '#FDE047';
    } else if (this.spinState === 'result' && this.roundSummary) {
      const net = this.roundSummary.net;
      if (net > 0) {
        readout = `+${formatChipValue(net)}`;
        readoutColor = '#4ADE80';
      } else if (net < 0) {
        readout = `-${formatChipValue(Math.abs(net))}`;
        readoutColor = '#FCA5A5';
      } else {
        readout = '0';
        readoutColor = '#CBD5E1';
      }
    }
    ctx.fillStyle = readoutColor;
    ctx.font = '700 24px ui-monospace, SFMono-Regular, Menlo, monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(readout, this.scoreCenterX, TOP_BAR_Y + TOP_BAR_H - 23);
  }

  drawBoard(ctx, highlightNum = null) {
    const totalH = ZERO_H + GRID_H + DOZEN_H + OUTSIDE_H;
    roundRect(ctx, BOARD_X - 2, ZERO_Y - 2, BOARD_W + 4, totalH + 4, 10);
    ctx.fillStyle = 'rgba(0, 0, 0, 0.28)';
    ctx.fill();
    ctx.lineWidth = 3;
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.85)';
    ctx.stroke();

    // Top 0 / 00 row
    for (const z of ZERO_BETS) {
      const isLit = highlightNum === z.numbers[0];
      ctx.fillStyle = isLit ? '#CA8A04' : 'transparent';
      ctx.fillRect(z.x, ZERO_Y, z.w, ZERO_H);

      roundRect(ctx, z.x + 5, ZERO_Y + 5, z.w - 10, ZERO_H - 10, 9);
      ctx.fillStyle = '#15803D';
      ctx.fill();
      ctx.lineWidth = isLit ? 3 : 1.5;
      ctx.strokeStyle = isLit ? '#FEF08A' : 'rgba(255, 255, 255, 0.28)';
      ctx.stroke();

      ctx.fillStyle = '#FFFFFF';
      ctx.font = '800 34px system-ui, -apple-system, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(z.label, z.x + z.w / 2, ZERO_Y + ZERO_H / 2 + 1);

      ctx.strokeStyle = 'rgba(255, 255, 255, 0.72)';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(z.x, ZERO_Y, z.w, ZERO_H);
    }

    // 3×12 number grid (1–36)
    for (let row = 0; row < BOARD_ROWS; row++) {
      for (let col = 0; col < BOARD_COLS; col++) {
        const n = numberAt(row, col);
        const cx = BOARD_X + col * CELL_W;
        const cy = GRID_Y + row * CELL_H;
        const red = isRed(n);
        const isLit = highlightNum === n;

        ctx.fillStyle = isLit ? '#CA8A04' : 'transparent';
        ctx.fillRect(cx, cy, CELL_W, CELL_H);

        roundRect(ctx, cx + 4, cy + 5, CELL_W - 8, CELL_H - 10, 9);
        ctx.fillStyle = red ? '#C81E1E' : '#18181B';
        ctx.fill();
        ctx.lineWidth = isLit ? 3 : 1.5;
        ctx.strokeStyle = isLit ? '#FEF08A' : 'rgba(255, 255, 255, 0.22)';
        ctx.stroke();

        ctx.fillStyle = '#FFFFFF';
        ctx.font = '800 34px system-ui, -apple-system, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(String(n), cx + CELL_W / 2, cy + CELL_H / 2 + 1);

        ctx.strokeStyle = 'rgba(255, 255, 255, 0.72)';
        ctx.lineWidth = 1.5;
        ctx.strokeRect(cx, cy, CELL_W, CELL_H);
      }
    }

    // Dozens row
    for (const d of DOZEN_BETS) {
      ctx.fillStyle = 'rgba(0, 0, 0, 0.14)';
      ctx.fillRect(d.x, DOZEN_Y, d.w, DOZEN_H);
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.72)';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(d.x, DOZEN_Y, d.w, DOZEN_H);

      ctx.fillStyle = '#FFFFFF';
      ctx.font = '800 28px system-ui, -apple-system, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(d.label, d.x + d.w / 2, DOZEN_Y + DOZEN_H / 2 + 1);
    }

    // Even-money row
    for (const b of OUTSIDE_BETS) {
      ctx.fillStyle = 'rgba(0, 0, 0, 0.14)';
      ctx.fillRect(b.x, b.y, b.w, b.h);
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.72)';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(b.x, b.y, b.w, b.h);

      if (b.key === 'red' || b.key === 'black') {
        const mx = b.x + b.w / 2;
        const my = b.y + b.h / 2;
        ctx.beginPath();
        ctx.moveTo(mx, my - 21);
        ctx.lineTo(mx + 38, my);
        ctx.lineTo(mx, my + 21);
        ctx.lineTo(mx - 38, my);
        ctx.closePath();
        ctx.fillStyle = b.key === 'red' ? '#DC2626' : '#09090B';
        ctx.fill();
        ctx.lineWidth = 2;
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.85)';
        ctx.stroke();
      } else {
        ctx.fillStyle = '#FFFFFF';
        ctx.font = '800 26px system-ui, -apple-system, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(b.label, b.x + b.w / 2, b.y + b.h / 2 + 1);
      }
    }

    // Highlight exact hovered straight/split/corner/outside target during drag
    if (this.hoverBet) {
      ctx.save();
      ctx.strokeStyle = '#FDE047';
      ctx.fillStyle = 'rgba(250, 204, 21, 0.28)';
      ctx.lineWidth = 3;
      const hr = this.hoverBet.kind === 'straight' ? 26 : (this.hoverBet.kind === 'split' || this.hoverBet.kind === 'corner' ? 20 : 24);
      ctx.beginPath();
      ctx.arc(this.hoverBet.cx, this.hoverBet.cy, hr, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }
  }

  drawSpinButtonWheel(ctx, b) {
    const isPressed = b.pressed && !b.cancelled && !b.disabled;
    const liftY = isPressed ? -1.5 : 0;
    const cx = b.x + b.w / 2;
    const cy = b.y + b.h / 2 + liftY - 2;
    const R = 30.5;
    const rot = this.simTime * 0.45;

    ctx.save();
    // Draw a subtle dark backing inside the button so the mini wheel fully covers the base label
    roundRect(ctx, b.x + 3, b.y + 3, b.w - 6, b.h - 6, Math.max(8, (b.radius ?? 16) - 2));
    ctx.fillStyle = b.disabled ? 'rgba(12, 20, 16, 0.72)' : 'rgba(12, 58, 30, 0.90)';
    ctx.fill();

    ctx.globalAlpha = b.disabled ? 0.42 : 1;

    // Outer wood rim & brass trim
    ctx.beginPath();
    ctx.arc(cx, cy, R, 0, Math.PI * 2);
    ctx.fillStyle = '#5B2C13';
    ctx.fill();
    ctx.lineWidth = 1.6;
    ctx.strokeStyle = '#D9A441';
    ctx.stroke();

    // Inner dark pocket bed
    const pocketOuter = R * 0.87;
    const pocketInner = R * 0.44;
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(rot);

    for (let i = 0; i < POCKET_COUNT; i++) {
      const a0 = i * POCKET_ANGLE - Math.PI / 2 - POCKET_ANGLE / 2;
      const a1 = a0 + POCKET_ANGLE;
      ctx.beginPath();
      ctx.moveTo(Math.cos(a0) * pocketInner, Math.sin(a0) * pocketInner);
      ctx.arc(0, 0, pocketOuter, a0, a1);
      ctx.arc(0, 0, pocketInner, a1, a0, true);
      ctx.closePath();
      ctx.fillStyle = this.getPocketColor(AMERICAN_WHEEL[i]);
      ctx.fill();
    }

    // Gold pocket divider rings
    ctx.strokeStyle = 'rgba(234, 197, 108, 0.75)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(0, 0, pocketOuter, 0, Math.PI * 2);
    ctx.stroke();

    // Dark center cone dish
    ctx.beginPath();
    ctx.arc(0, 0, pocketInner, 0, Math.PI * 2);
    ctx.fillStyle = '#36190B';
    ctx.fill();
    ctx.strokeStyle = '#E5BE62';
    ctx.lineWidth = 1.2;
    ctx.stroke();

    // 4-spoke gold turret
    ctx.strokeStyle = '#FACC15';
    ctx.lineWidth = 2;
    for (let k = 0; k < 4; k++) {
      const ang = (k * Math.PI) / 2;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(Math.cos(ang) * (R * 0.36), Math.sin(ang) * (R * 0.36));
      ctx.stroke();
    }

    ctx.beginPath();
    ctx.arc(0, 0, R * 0.16, 0, Math.PI * 2);
    ctx.fillStyle = '#FDE047';
    ctx.fill();
    ctx.strokeStyle = '#92400E';
    ctx.lineWidth = 0.8;
    ctx.stroke();

    ctx.restore();

    // Tiny top pointer marker
    ctx.beginPath();
    ctx.moveTo(cx, cy - R + 3.5);
    ctx.lineTo(cx - 4, cy - R - 2.5);
    ctx.lineTo(cx + 4, cy - R - 2.5);
    ctx.closePath();
    ctx.fillStyle = '#FACC15';
    ctx.fill();

    // Crisp SPIN label badge anchored cleanly over lower wheel so mobile tap target is unmistakable
    ctx.globalAlpha = 1;
    const badgeW = 58;
    const badgeH = 19;
    const badgeX = cx - badgeW / 2;
    const badgeY = b.y + b.h - badgeH - 6 + liftY;
    roundRect(ctx, badgeX, badgeY, badgeW, badgeH, 6);
    ctx.fillStyle = b.disabled ? 'rgba(15, 23, 42, 0.78)' : 'rgba(20, 83, 45, 0.94)';
    ctx.fill();
    ctx.lineWidth = 1.4;
    ctx.strokeStyle = b.disabled ? 'rgba(255, 255, 255, 0.24)' : '#FDE047';
    ctx.stroke();

    ctx.fillStyle = b.disabled ? 'rgba(255, 255, 255, 0.48)' : '#FFFFFF';
    ctx.font = '800 12px system-ui, -apple-system, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('SPIN', cx, badgeY + badgeH / 2 + 0.5);

    ctx.restore();
  }

  drawRouletteWheel(ctx, cx, cy, R, alpha = 1, highlightPocket = null) {
    if (alpha <= 0.001) return;
    const hasRadial = typeof ctx.createRadialGradient === 'function';
    const isFinal = this.spinState === 'result';

    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.translate(cx, cy);

    // 1. Ambient drop shadow beneath bowl
    ctx.beginPath();
    ctx.arc(4, 9, R * 1.02, 0, Math.PI * 2);
    if (hasRadial) {
      const sh = ctx.createRadialGradient(4, 9, R * 0.72, 4, 9, R * 1.03);
      sh.addColorStop(0, 'rgba(0, 0, 0, 0.52)');
      sh.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = sh;
    } else {
      ctx.fillStyle = 'rgba(0, 0, 0, 0.36)';
    }
    ctx.fill();

    // 2. Layered mahogany wood bowl rim
    ctx.beginPath();
    ctx.arc(0, 0, R, 0, Math.PI * 2);
    if (hasRadial) {
      const wood = ctx.createRadialGradient(-R * 0.22, -R * 0.22, R * 0.55, 0, 0, R);
      wood.addColorStop(0, '#8A4620');
      wood.addColorStop(0.75, '#592910');
      wood.addColorStop(1, '#291005');
      ctx.fillStyle = wood;
    } else {
      ctx.fillStyle = '#592910';
    }
    ctx.fill();
    ctx.lineWidth = 2.5;
    ctx.strokeStyle = '#1E0B03';
    ctx.stroke();

    // Outer brass lip ring
    ctx.beginPath();
    ctx.arc(0, 0, R * 0.905, 0, Math.PI * 2);
    ctx.lineWidth = 2;
    ctx.strokeStyle = '#D9A441';
    ctx.stroke();

    // 3. Recessed outer ball track (dark glossy walnut so the ivory ball pops clearly)
    ctx.beginPath();
    ctx.arc(0, 0, R * 0.895, 0, Math.PI * 2);
    if (hasRadial) {
      const track = ctx.createRadialGradient(0, 0, R * 0.76, 0, 0, R * 0.90);
      track.addColorStop(0, '#1C0D06');
      track.addColorStop(0.55, '#34190C');
      track.addColorStop(1, '#1A0B04');
      ctx.fillStyle = track;
    } else {
      ctx.fillStyle = '#281308';
    }
    ctx.fill();

    // Subtle ivory/gold outer track trim lines
    ctx.beginPath();
    ctx.arc(0, 0, R * 0.882, 0, Math.PI * 2);
    ctx.lineWidth = 1.2;
    ctx.strokeStyle = 'rgba(232, 207, 160, 0.55)';
    ctx.stroke();

    // 8 small brass ball deflectors on the outer apron
    const defR = R * 0.802;
    for (let i = 0; i < 8; i++) {
      const ang = (i * Math.PI) / 4 + Math.PI / 8;
      ctx.save();
      ctx.rotate(ang);
      ctx.translate(defR, 0);
      ctx.beginPath();
      ctx.moveTo(-4, 0);
      ctx.lineTo(0, -3);
      ctx.lineTo(4, 0);
      ctx.lineTo(0, 3);
      ctx.closePath();
      ctx.fillStyle = '#E5BE62';
      ctx.fill();
      ctx.lineWidth = 0.8;
      ctx.strokeStyle = '#78350F';
      ctx.stroke();
      ctx.restore();
    }

    // Inner track brass rim
    ctx.beginPath();
    ctx.arc(0, 0, R * 0.782, 0, Math.PI * 2);
    ctx.fillStyle = '#A17424';
    ctx.fill();
    ctx.lineWidth = 1.4;
    ctx.strokeStyle = '#F6DB8A';
    ctx.stroke();

    // 4. Rotating wheel drum (38 American pockets, frets, numbers, winning highlight)
    const rOuter = R * 0.768;
    const rWellOuter = R * 0.608;
    const rInner = R * 0.502;
    const rText = R * 0.688;
    const fontSize = Math.max(9, Math.round(R * 0.068));

    ctx.save();
    ctx.rotate(this.wheelAngle);

    let winIdx = -1;
    for (let i = 0; i < POCKET_COUNT; i++) {
      const val = AMERICAN_WHEEL[i];
      const center = i * POCKET_ANGLE - Math.PI / 2;
      const a0 = center - POCKET_ANGLE / 2;
      const a1 = center + POCKET_ANGLE / 2;

      if (isFinal && val === highlightPocket) winIdx = i;

      // Main pocket wedge
      ctx.beginPath();
      ctx.moveTo(Math.cos(a0) * rInner, Math.sin(a0) * rInner);
      ctx.arc(0, 0, rOuter, a0, a1);
      ctx.arc(0, 0, rInner, a1, a0, true);
      ctx.closePath();
      ctx.fillStyle = this.getPocketColor(val);
      ctx.fill();

      // Recessed inner pocket bed shading where the ball rests
      ctx.beginPath();
      ctx.moveTo(Math.cos(a0) * rInner, Math.sin(a0) * rInner);
      ctx.arc(0, 0, rWellOuter, a0, a1);
      ctx.arc(0, 0, rInner, a1, a0, true);
      ctx.closePath();
      ctx.fillStyle = 'rgba(0, 0, 0, 0.24)';
      ctx.fill();

      // Brass fret divider
      ctx.beginPath();
      ctx.moveTo(Math.cos(a0) * rInner, Math.sin(a0) * rInner);
      ctx.lineTo(Math.cos(a0) * rOuter, Math.sin(a0) * rOuter);
      ctx.strokeStyle = 'rgba(234, 197, 108, 0.85)';
      ctx.lineWidth = 1.25;
      ctx.stroke();

      // Rotated pocket number
      ctx.save();
      ctx.rotate(center + Math.PI / 2);
      ctx.fillStyle = '#FFFFFF';
      ctx.font = `700 ${fontSize}px system-ui, -apple-system, sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(String(val), 0, -rText);
      ctx.restore();
    }

    // Ring separating number band from pocket well
    ctx.beginPath();
    ctx.arc(0, 0, rWellOuter, 0, Math.PI * 2);
    ctx.strokeStyle = 'rgba(246, 219, 138, 0.55)';
    ctx.lineWidth = 1.1;
    ctx.stroke();

    // Winning pocket wedge bright gold glow & border
    if (winIdx >= 0) {
      const center = winIdx * POCKET_ANGLE - Math.PI / 2;
      const a0 = center - POCKET_ANGLE / 2;
      const a1 = center + POCKET_ANGLE / 2;

      ctx.save();
      ctx.beginPath();
      ctx.moveTo(Math.cos(a0) * rInner, Math.sin(a0) * rInner);
      ctx.arc(0, 0, rOuter, a0, a1);
      ctx.arc(0, 0, rInner, a1, a0, true);
      ctx.closePath();
      ctx.fillStyle = 'rgba(250, 204, 21, 0.24)';
      ctx.fill();
      if ('shadowColor' in ctx) {
        ctx.shadowColor = '#FACC15';
        ctx.shadowBlur = 12;
      }
      ctx.strokeStyle = '#FACC15';
      ctx.lineWidth = 4;
      ctx.stroke();
      if ('shadowBlur' in ctx) ctx.shadowBlur = 0;
      ctx.strokeStyle = '#FEF08A';
      ctx.lineWidth = 1.6;
      ctx.stroke();
      ctx.restore();
    }

    // 5. Inner brass bevel
    ctx.beginPath();
    ctx.arc(0, 0, rInner, 0, Math.PI * 2);
    if (hasRadial) {
      const brass = ctx.createRadialGradient(0, 0, R * 0.44, 0, 0, rInner);
      brass.addColorStop(0, '#784A12');
      brass.addColorStop(0.55, '#E5BE62');
      brass.addColorStop(1, '#9E6E1E');
      ctx.fillStyle = brass;
    } else {
      ctx.fillStyle = '#D4AF37';
    }
    ctx.fill();

    // Inner wooden cone dish
    ctx.beginPath();
    ctx.arc(0, 0, R * 0.455, 0, Math.PI * 2);
    if (hasRadial) {
      const cone = ctx.createRadialGradient(-R * 0.1, -R * 0.1, R * 0.05, 0, 0, R * 0.46);
      cone.addColorStop(0, '#75391B');
      cone.addColorStop(0.65, '#411C0A');
      cone.addColorStop(1, '#230D04');
      ctx.fillStyle = cone;
    } else {
      ctx.fillStyle = '#411C0A';
    }
    ctx.fill();
    ctx.lineWidth = 1.4;
    ctx.strokeStyle = '#E5BE62';
    ctx.stroke();

    // 6. Rotating gold 4-spoke turret cone/cap
    const spokeLen = R * 0.35;
    for (let k = 0; k < 4; k++) {
      const ang = (k * Math.PI) / 2;
      ctx.save();
      ctx.rotate(ang);

      // Spoke shadow
      ctx.beginPath();
      ctx.moveTo(2, 3);
      ctx.lineTo(spokeLen + 2, 3);
      ctx.strokeStyle = 'rgba(0, 0, 0, 0.38)';
      ctx.lineWidth = 8;
      ctx.lineCap = 'round';
      ctx.stroke();

      // Spoke arm
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(spokeLen, 0);
      ctx.strokeStyle = '#D4AF37';
      ctx.lineWidth = 7;
      ctx.lineCap = 'round';
      ctx.stroke();

      // Spoke highlight
      ctx.beginPath();
      ctx.moveTo(0, -1.5);
      ctx.lineTo(spokeLen - 2, -1.5);
      ctx.strokeStyle = '#FEF08A';
      ctx.lineWidth = 2;
      ctx.stroke();

      // Finial knob
      ctx.beginPath();
      ctx.arc(spokeLen, 0, R * 0.042, 0, Math.PI * 2);
      ctx.fillStyle = '#FACC15';
      ctx.fill();
      ctx.lineWidth = 1.2;
      ctx.strokeStyle = '#78350F';
      ctx.stroke();

      ctx.restore();
    }

    // Center tiered brass cap
    ctx.beginPath();
    ctx.arc(0, 0, R * 0.148, 0, Math.PI * 2);
    if (hasRadial) {
      const cap = ctx.createRadialGradient(-R * 0.04, -R * 0.04, R * 0.01, 0, 0, R * 0.15);
      cap.addColorStop(0, '#FEF9C3');
      cap.addColorStop(0.45, '#EAB308');
      cap.addColorStop(1, '#78350F');
      ctx.fillStyle = cap;
    } else {
      ctx.fillStyle = '#EAB308';
    }
    ctx.fill();
    ctx.lineWidth = 1.5;
    ctx.strokeStyle = '#451A03';
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(0, 0, R * 0.058, 0, Math.PI * 2);
    ctx.fillStyle = '#FEF9C3';
    ctx.fill();

    ctx.restore(); // end wheelAngle rotation

    // 7. Ivory ball (world angle around wheel center)
    const br = this.ballRadiusFactor * R;
    const bx = Math.cos(this.ballAngle) * br;
    const by = Math.sin(this.ballAngle) * br;
    const ballR = Math.max(4.5, R * 0.042);

    ctx.beginPath();
    ctx.arc(bx + 2, by + 3, ballR * 1.05, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(0, 0, 0, 0.44)';
    ctx.fill();

    ctx.beginPath();
    ctx.arc(bx, by, ballR, 0, Math.PI * 2);
    if (hasRadial) {
      const ballGrad = ctx.createRadialGradient(
        bx - ballR * 0.35,
        by - ballR * 0.35,
        ballR * 0.1,
        bx,
        by,
        ballR
      );
      ballGrad.addColorStop(0, '#FFFFFF');
      ballGrad.addColorStop(0.65, '#F3F4E8');
      ballGrad.addColorStop(1, '#9CA3AF');
      ctx.fillStyle = ballGrad;
    } else {
      ctx.fillStyle = '#FFFDF5';
    }
    ctx.fill();
    ctx.lineWidth = 0.9;
    ctx.strokeStyle = 'rgba(0, 0, 0, 0.3)';
    ctx.stroke();

    // 8. Fixed top pointer marker at 12 o'clock
    ctx.beginPath();
    ctx.moveTo(0, -R * 0.875);
    ctx.lineTo(-9, -R * 0.965);
    ctx.lineTo(9, -R * 0.965);
    ctx.closePath();
    ctx.fillStyle = '#FACC15';
    ctx.fill();
    ctx.lineWidth = 1.6;
    ctx.strokeStyle = '#451A03';
    ctx.stroke();

    // 9. Subtle winning pocket pill under wheel during result state
    if (isFinal && highlightPocket !== null) {
      const pillW = 148;
      const pillH = 34;
      const pillX = -pillW / 2;
      const pillY = R + 12;

      roundRect(ctx, pillX, pillY, pillW, pillH, 17);
      ctx.fillStyle = 'rgba(10, 12, 16, 0.84)';
      ctx.fill();
      ctx.lineWidth = 2;
      ctx.strokeStyle = '#FACC15';
      ctx.stroke();

      ctx.beginPath();
      ctx.arc(pillX + 20, pillY + pillH / 2, 9, 0, Math.PI * 2);
      ctx.fillStyle = this.getPocketColor(highlightPocket);
      ctx.fill();
      ctx.lineWidth = 1.5;
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.72)';
      ctx.stroke();

      ctx.fillStyle = '#F8FAFC';
      ctx.font = '800 15px system-ui, -apple-system, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(
        `${highlightPocket}  ${this.getPocketColorLabel(highlightPocket)}`,
        11,
        pillY + pillH / 2 + 0.5
      );
    }

    ctx.restore();
  }

  render(showControls) {
    const { ctx, width, height, palette: p } = this.fw;

    ctx.fillStyle = p.bg;
    ctx.fillRect(0, 0, width, height);
    if (typeof ctx.createRadialGradient === 'function') {
      const grad = ctx.createRadialGradient(400, 420, 60, 400, 400, 560);
      grad.addColorStop(0, p.surface);
      grad.addColorStop(1, p.bg);
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, width, height);
    }

    if (showControls) this.drawTopBar(ctx);

    const wp = clamp(this.wheelProgress, 0, 1);
    const e = easeInOutCubic(wp);
    const s = 1 - 0.5 * e;   // 1.0 -> 0.5
    const tx = 3 * e;        // 0 -> 3 (keeps left edge near x = 6 at s = 0.5)
    const ty = 230 * e;      // 0 -> 230 (keeps centerY at y = 460 -> y = 297..623 at s = 0.5)

    const boardHighlight = this.spinState === 'result' ? this.spinResult : null;

    // Single non-interactive transform wrapping board, chip tray, and all piles/plaques
    ctx.save();
    ctx.translate(tx, ty);
    ctx.scale(s, s);

    this.drawBoard(ctx, boardHighlight);

    // Bottom chip area container
    roundRect(ctx, 20, CHIP_AREA_Y, width - 40, CHIP_AREA_H, 22);
    ctx.fillStyle = 'rgba(0, 0, 0, 0.20)';
    ctx.fill();
    ctx.lineWidth = 1.5;
    ctx.strokeStyle = p.rgba('bright', 0.12);
    ctx.stroke();

    this.table.renderPiles(ctx);
    ctx.restore();

    // Slide & fade large American wheel cleanly into the right half
    if (e > 0.001) {
      const wheelX = WHEEL_CX + (1 - e) * 140;
      const wheelRadius = WHEEL_R * (0.86 + 0.14 * e);
      this.drawRouletteWheel(ctx, wheelX, WHEEL_CY, wheelRadius, e, boardHighlight);
    }

    if (showControls && this.spinState === 'gameover') {
      roundRect(ctx, 130, 260, 540, 148, 26);
      ctx.fillStyle = 'rgba(0, 0, 0, 0.82)';
      ctx.fill();
      ctx.lineWidth = 3;
      ctx.strokeStyle = this.gameOverReason === 'BROKE' ? '#F87171' : '#FACC15';
      ctx.stroke();

      ctx.fillStyle = '#F8FAFC';
      ctx.font = '800 34px system-ui, -apple-system, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('GAME OVER', 400, 310);

      ctx.fillStyle = this.gameOverReason === 'BROKE' ? '#FCA5A5' : '#FDE047';
      ctx.font = '700 22px ui-monospace, SFMono-Regular, Menlo, monospace';
      ctx.fillText(this.gameOverReason, 400, 360);
    }
  }
}

export const APP_OPTIONS = {
  title: 'Roulette',
  backUrl: '../',
  paletteKey: 'roulette',
};
