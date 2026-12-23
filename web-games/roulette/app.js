import { roundRect, hitTest } from '../core/ui.js';
import {
  STACK_STEP_Y,
  ChipTable,
  chipClamp,
  formatChipValue,
  sumChips,
  sortChipsLargestFirst,
  amountToChips,
  drawChip,
} from '../shared/chips.js';

// Full-width betting board (no 0 / 00, no "2 to 1" column)
const BOARD_X = 6;
const BOARD_W = 788;
const BOARD_COLS = 12;
const BOARD_ROWS = 3;
const CELL_W = BOARD_W / BOARD_COLS; // ~65.67 px
const CELL_H = 96;
const GRID_Y = 188;
const GRID_H = BOARD_ROWS * CELL_H; // 288 px (188..476)
const DOZEN_Y = GRID_Y + GRID_H; // 476
const DOZEN_H = 52; // 476..528
const OUTSIDE_Y = DOZEN_Y + DOZEN_H; // 528
const OUTSIDE_H = 56; // 528..584

// Open staging strip between board and tray (y = 584..668)
const STAGE_Y = 626;
const TRAY_TOP = 668;
const TRAY_Y = 720;

const ROULETTE_CHIP_R = 38;
const BOARD_SCALE = 0.62; // ~23.6 px radius when seated on a bet spot
const EDGE_SNAP = 13;
const DRAG_OFFSET_Y = -24;

// Wheel geometry (top-left, 36 pockets with no 0/00)
const WHEEL_CX = 94;
const WHEEL_CY = 94;
const WHEEL_R = 76;

const RED_NUMS = new Set([
  1, 3, 5, 7, 9, 12, 14, 16, 18,
  19, 21, 23, 25, 27, 30, 32, 34, 36,
]);

// Standard European wheel order with 0 omitted (36 pockets)
const WHEEL_ORDER = [
  32, 15, 19, 4, 21, 2, 25, 17, 34, 6, 27, 13,
  36, 11, 30, 8, 23, 10, 5, 24, 16, 33, 1, 20,
  14, 31, 9, 22, 18, 29, 7, 28, 12, 35, 3, 26,
];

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

  // Inside 3×12 grid
  if (y >= GRID_Y - 4 && y <= GRID_Y + GRID_H + 4) {
    const lx = chipClamp(x - BOARD_X, 0, BOARD_W - 0.01);
    const ly = chipClamp(y - GRID_Y, 0, GRID_H - 0.01);
    const colF = lx / CELL_W;
    const rowF = ly / CELL_H;
    const col = chipClamp(Math.floor(colF), 0, BOARD_COLS - 1);
    const row = chipClamp(Math.floor(rowF), 0, BOARD_ROWS - 1);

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

  // Dozens row
  if (y > DOZEN_Y && y <= DOZEN_Y + DOZEN_H) {
    const idx = chipClamp(Math.floor((x - BOARD_X) / (BOARD_W / 3)), 0, 2);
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

  // Even-money outside row
  if (y > OUTSIDE_Y && y <= OUTSIDE_Y + OUTSIDE_H) {
    const idx = chipClamp(Math.floor((x - BOARD_X) / (BOARD_W / 6)), 0, 5);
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
    this.hoverBet = null;
    this.flying = []; // Demo animated chips
    this.simTime = 0;
    this.lastHudKey = '';

    // Wheel & results
    this.recent = [];
    this.lastWin = 0;
    this.lastResult = null;
    this.winFlash = 0;
    this.winningPileIds = new Set();
    this.wheelAngle = 0;
    this.ballAngle = -Math.PI / 2;
    this.spin = null;

    // Demo state
    this.demoTimer = 0;
    this.demoPhase = 'bet';
    this.demoBetsPlaced = 0;
    this.demoTargetBets = 4;

    // Exact shared ChipTable engine configured with Roulette betting hooks
    this.table = new ChipTable({
      chipR: ROULETTE_CHIP_R,
      stackStepY: STACK_STEP_Y,
      snapDist: 58,
      trayX: (i) => 76 + i * 108,
      trayY: TRAY_Y,
      minX: ROULETTE_CHIP_R + 14,
      maxX: 800 - ROULETTE_CHIP_R - 14,
      minY: STAGE_Y - 12,
      maxY: 754,
      clampDrag: true,
      dragMinX: ROULETTE_CHIP_R * 0.6 + 8,
      dragMaxX: 800 - ROULETTE_CHIP_R * 0.6 - 8,
      dragMinY: GRID_Y,
      dragMaxY: 760,
      scaleForPile: (pile) => (pile.bet ? BOARD_SCALE : 1),
      isLocked: (pile) => !!pile.bet,
      isWin: (pile) => this.winningPileIds.has(pile.id),
      canInteract: () => !this.spin,
      popTarget: (pile) => ({
        x: chipClamp(pile.x, ROULETTE_CHIP_R + 14, 800 - ROULETTE_CHIP_R - 14),
        y: STAGE_Y,
      }),
      onDragMove: (pile) => {
        if (!pile) {
          this.hoverBet = null;
          return;
        }
        this.hoverBet = pile.y < OUTSIDE_Y + OUTSIDE_H + 14
          ? hitTestBetSpot(pile.x, pile.y + DRAG_OFFSET_Y)
          : null;
      },
      onDropPile: (pile) => {
        const betTarget = pile.y < OUTSIDE_Y + OUTSIDE_H + 14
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
          return true;
        }
        pile.bet = null;
        return false; // Let ChipTable run default snap-merge or clamp into staging/tray
      },
    });

    // Top-right controls
    this.buttons = [
      { id: 'spin', label: 'SPIN', x: 604, y: 18, w: 184, h: 92 },
      { id: 'sort', label: 'Sort', x: 604, y: 120, w: 88, h: 52 },
      { id: 'reset', label: 'Reset', x: 700, y: 120, w: 88, h: 52 },
    ];

    this.resetBankroll();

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
        <div class="fw-stat">
          <span class="fw-label">Last</span>
          <span class="fw-value" data-last>0</span>
        </div>
      </div>
    `;
    this.totalEl = fw.hud.querySelector('[data-total]');
    this.betEl = fw.hud.querySelector('[data-bet]');
    this.lastEl = fw.hud.querySelector('[data-last]');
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

  makePile(x, y, chips, bet = null) {
    return this.table.makePile(x, y, chips, { bet });
  }

  popTopChip(pile) {
    return this.table.popTopChip(pile);
  }

  tryConvertPile(pile) {
    return this.table.tryConvertPile(pile);
  }

  resetBankroll() {
    this.table.resetBankroll();
    this.flying = [];
    this.hoverBet = null;
    this.spin = null;
    this.winningPileIds.clear();
    this.winFlash = 0;
    this.lastWin = 0;
  }

  getTotalValue() {
    return this.table.getTotalValue();
  }

  getBetTotal() {
    let bet = 0;
    for (const p of this.table.piles) {
      if (p.bet) bet += sumChips(p.chips);
    }
    return bet;
  }

  sortChips() {
    if (this.spin) return;
    this.table.sortTray((p) => !!p.bet);
  }

  startSpin(forcedNumber = null) {
    if (this.spin) return false;
    this.winningPileIds.clear();
    this.winFlash = 0;

    const targetNum = forcedNumber ?? (1 + Math.floor(Math.random() * 36));
    const pocketIdx = WHEEL_ORDER.indexOf(targetNum);
    const step = (Math.PI * 2) / WHEEL_ORDER.length;
    const pocketOffset = (pocketIdx + 0.5) * step;

    const dur = this.fw.demo ? 1.8 : 2.3;
    const startW = this.wheelAngle;
    const endW = startW + Math.PI * 2 * 2.5;
    const desiredBall = -Math.PI / 2 + pocketOffset + endW;
    const startB = this.ballAngle;
    const turns = 4;
    const endB = desiredBall - Math.PI * 2 * turns - ((desiredBall - startB) % (Math.PI * 2));

    this.spin = { t: 0, dur, startW, endW, startB, endB, targetNum };
    return true;
  }

  finishSpin() {
    if (!this.spin) return;
    const winner = this.spin.targetNum;
    this.wheelAngle = this.spin.endW % (Math.PI * 2);
    this.ballAngle = this.spin.endB;
    this.spin = null;
    this.lastResult = winner;
    this.recent.unshift(winner);
    if (this.recent.length > 10) this.recent.length = 10;

    let payoutTotal = 0;
    this.winningPileIds.clear();

    if (!this.fw.demo) {
      const survivors = [];
      const payoutPiles = [];
      for (const p of this.table.piles) {
        if (!p.bet) {
          survivors.push(p);
          continue;
        }
        if (p.bet.numbers.includes(winner)) {
          const stake = sumChips(p.chips);
          const profit = stake * p.bet.payout;
          payoutTotal += stake + profit;
          p.bet = null;
          p.tx = chipClamp(p.x, ROULETTE_CHIP_R + 14, 800 - ROULETTE_CHIP_R - 14);
          p.ty = STAGE_Y;
          survivors.push(p);
          this.winningPileIds.add(p.id);
          const winChips = amountToChips(profit);
          if (winChips.length > 0) {
            const winPile = this.makePile(p.x, p.y - 24, winChips, null);
            winPile.tx = chipClamp(p.x + 64, ROULETTE_CHIP_R + 14, 800 - ROULETTE_CHIP_R - 14);
            winPile.ty = STAGE_Y;
            this.winningPileIds.add(winPile.id);
            payoutPiles.push(winPile);
          }
        }
      }
      this.table.piles = survivors.concat(payoutPiles);
    } else {
      for (const p of this.table.piles) {
        if (p.bet && p.bet.numbers.includes(winner)) {
          payoutTotal += sumChips(p.chips) * (p.bet.payout + 1);
          this.winningPileIds.add(p.id);
        }
      }
    }

    this.lastWin = payoutTotal;
    this.winFlash = payoutTotal > 0 ? 2.4 : 1.4;
  }

  updateSpin(dt) {
    if (this.winFlash > 0) this.winFlash = Math.max(0, this.winFlash - dt);
    if (!this.spin) return;
    this.spin.t += dt / this.spin.dur;
    const p = chipClamp(this.spin.t, 0, 1);
    const ease = 1 - Math.pow(1 - p, 3.2);
    this.wheelAngle = this.spin.startW + (this.spin.endW - this.spin.startW) * ease;
    this.ballAngle = this.spin.startB + (this.spin.endB - this.spin.startB) * ease;
    if (p >= 1) this.finishSpin();
  }

  handleInput(dt, fingers) {
    const touches = fingers.touches || [];
    const newTouches = [];
    for (const t of touches) {
      if (!this.table.activePointers.has(t.id)) {
        newTouches.push(t);
      }
    }

    const chipStarts = [];
    for (const t of newTouches) {
      const btn = this.buttons.find((b) => hitTest(b, t.x, t.y));
      if (btn) {
        if (btn.id === 'spin') this.startSpin();
        else if (btn.id === 'sort') this.sortChips();
        else if (btn.id === 'reset') this.resetBankroll();
        continue;
      }
      chipStarts.push(t);
    }

    this.table.handleInput(dt, touches, this.simTime, chipStarts);
  }

  updateHud() {
    const total = this.getTotalValue();
    const bet = this.getBetTotal();
    const key = `${total}|${bet}|${this.lastWin}`;
    if (key === this.lastHudKey) return;
    this.lastHudKey = key;
    if (this.totalEl) this.totalEl.textContent = formatChipValue(total);
    if (this.betEl) this.betEl.textContent = formatChipValue(bet);
    if (this.lastEl) this.lastEl.textContent = this.lastWin > 0 ? `+${formatChipValue(this.lastWin)}` : '0';
  }

  resetDemo() {
    this.resetBankroll();
    this.demoPhase = 'bet';
    this.demoBetsPlaced = 0;
    this.demoTargetBets = 4;
    this.demoTimer = 0.25;
    if (this.recent.length === 0) {
      this.recent = [17, 32, 8, 21, 5];
      this.lastResult = 17;
    }
  }

  launchDemoChip() {
    const trayPiles = this.table.piles.filter((p) => !p.bet && p.chips.length > 0);
    if (trayPiles.length === 0) return;
    const src = trayPiles[Math.floor(Math.random() * trayPiles.length)];
    const spots = [
      hitTestBetSpot(BOARD_X + (1 + Math.floor(Math.random() * 9)) * CELL_W + CELL_W / 2, GRID_Y + Math.floor(Math.random() * 3) * CELL_H + CELL_H / 2),
      hitTestBetSpot(BOARD_X + (2 + Math.floor(Math.random() * 8)) * CELL_W, GRID_Y + CELL_H),
      hitTestBetSpot(BOARD_X + (1 + Math.floor(Math.random() * 3)) * 220, DOZEN_Y + DOZEN_H / 2),
      hitTestBetSpot(BOARD_X + (Math.random() < 0.5 ? 2.5 : 3.5) * (BOARD_W / 6), OUTSIDE_Y + OUTSIDE_H / 2),
    ];
    const spot = spots[Math.floor(Math.random() * spots.length)];
    if (!spot) return;

    const val = src.chips.pop();
    this.flying.push({
      value: val,
      sx: src.x,
      sy: src.y - src.chips.length * STACK_STEP_Y,
      tx: spot.cx,
      ty: spot.cy,
      x: src.x,
      y: src.y,
      t: 0,
      dur: 0.55,
      spot,
    });
    this.table.pruneEmptyPiles();
  }

  drawDemo(dt) {
    this.updateSpin(dt);
    this.demoTimer -= dt;

    if (this.demoPhase === 'bet' && this.demoTimer <= 0) {
      if (this.demoBetsPlaced < this.demoTargetBets) {
        this.launchDemoChip();
        this.demoBetsPlaced += 1;
        this.demoTimer = 0.52;
      } else if (this.flying.length === 0) {
        this.demoPhase = 'spin';
        this.startSpin();
      }
    } else if (this.demoPhase === 'spin' && !this.spin) {
      this.demoPhase = 'pause';
      this.demoTimer = 1.6;
    } else if (this.demoPhase === 'pause' && this.demoTimer <= 0) {
      this.resetDemo();
    }

    for (let i = this.flying.length - 1; i >= 0; i--) {
      const f = this.flying[i];
      f.t += dt / f.dur;
      const p = Math.min(1, f.t);
      const ease = 1 - Math.pow(1 - p, 3);
      f.x = f.sx + (f.tx - f.sx) * ease;
      f.y = f.sy + (f.ty - f.sy) * ease - Math.sin(p * Math.PI) * 52;
      if (p >= 1) {
        const existing = this.table.piles.find((pl) => pl.bet && pl.bet.key === f.spot.key);
        if (existing) {
          existing.chips.push(f.value);
          sortChipsLargestFirst(existing.chips);
        } else {
          this.table.piles.push(this.makePile(f.spot.cx, f.spot.cy, [f.value], f.spot));
        }
        this.flying.splice(i, 1);
      }
    }

    this.table.update(dt);
    this.render(false);
  }

  drawPlay(dt, _time, fingers) {
    this.simTime += dt;
    this.handleInput(dt, fingers);
    this.updateSpin(dt);
    this.table.update(dt);
    this.updateHud();
    this.render(true);
  }

  drawWheel(ctx) {
    const step = (Math.PI * 2) / WHEEL_ORDER.length;
    ctx.save();
    ctx.translate(WHEEL_CX, WHEEL_CY);

    ctx.beginPath();
    ctx.arc(0, 0, WHEEL_R + 4, 0, Math.PI * 2);
    ctx.fillStyle = '#3F2A16';
    ctx.fill();
    ctx.lineWidth = 3;
    ctx.strokeStyle = '#CA8A04';
    ctx.stroke();

    ctx.save();
    ctx.rotate(this.wheelAngle);
    for (let i = 0; i < WHEEL_ORDER.length; i++) {
      const n = WHEEL_ORDER[i];
      const a0 = -Math.PI / 2 + i * step;
      const a1 = a0 + step;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.arc(0, 0, WHEEL_R - 2, a0, a1);
      ctx.closePath();
      ctx.fillStyle = isRed(n) ? '#B91C1C' : '#18181B';
      ctx.fill();
      ctx.lineWidth = 0.8;
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.35)';
      ctx.stroke();
    }
    ctx.restore();

    ctx.beginPath();
    ctx.arc(0, 0, WHEEL_R * 0.62, 0, Math.PI * 2);
    ctx.fillStyle = '#1C1917';
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = '#CA8A04';
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(0, -WHEEL_R + 7);
    ctx.lineTo(-5, -WHEEL_R - 5);
    ctx.lineTo(5, -WHEEL_R - 5);
    ctx.closePath();
    ctx.fillStyle = '#FACC15';
    ctx.fill();

    const ballDist = this.spin ? WHEEL_R * 0.8 : WHEEL_R * 0.72;
    const bx = Math.cos(this.ballAngle) * ballDist;
    const by = Math.sin(this.ballAngle) * ballDist;
    ctx.beginPath();
    ctx.arc(bx, by, 5, 0, Math.PI * 2);
    ctx.fillStyle = '#FFFFFF';
    ctx.fill();
    ctx.lineWidth = 1;
    ctx.strokeStyle = '#334155';
    ctx.stroke();

    if (this.lastResult !== null) {
      ctx.beginPath();
      ctx.arc(0, 0, WHEEL_R * 0.44, 0, Math.PI * 2);
      ctx.fillStyle = isRed(this.lastResult) ? '#DC2626' : '#09090B';
      ctx.fill();
      ctx.lineWidth = 2;
      ctx.strokeStyle = this.winFlash > 0 ? '#FACC15' : '#E2E8F0';
      ctx.stroke();

      ctx.fillStyle = '#FFFFFF';
      ctx.font = '800 28px system-ui, -apple-system, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(String(this.lastResult), 0, 1);
    } else {
      ctx.fillStyle = 'rgba(255, 255, 255, 0.7)';
      ctx.font = '700 13px system-ui, -apple-system, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('1–36', 0, 1);
    }

    ctx.restore();
  }

  drawTopBar(ctx, showControls) {
    const p = this.fw.palette;
    this.drawWheel(ctx);

    roundRect(ctx, 188, 18, 400, 154, 16);
    ctx.fillStyle = 'rgba(0, 0, 0, 0.24)';
    ctx.fill();
    ctx.lineWidth = 1.5;
    ctx.strokeStyle = p.rgba('bright', 0.14);
    ctx.stroke();

    ctx.fillStyle = p.rgba('bright', 0.65);
    ctx.font = '700 12px system-ui, -apple-system, sans-serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText('RECENT', 206, 38);

    for (let i = 0; i < Math.min(10, this.recent.length); i++) {
      const n = this.recent[i];
      const col = i % 5;
      const row = Math.floor(i / 5);
      const px = 206 + col * 74;
      const py = 54 + row * 36;
      roundRect(ctx, px, py, 64, 29, 9);
      ctx.fillStyle = isRed(n) ? '#B91C1C' : '#18181B';
      ctx.fill();
      ctx.lineWidth = i === 0 ? 2 : 1;
      ctx.strokeStyle = i === 0 ? '#FACC15' : 'rgba(255,255,255,0.22)';
      ctx.stroke();
      ctx.fillStyle = '#FFFFFF';
      ctx.font = '800 16px system-ui, -apple-system, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(String(n), px + 32, py + 15);
    }

    let status = `BET ${formatChipValue(this.getBetTotal())}`;
    let statusColor = p.bright;
    if (this.hoverBet) {
      status = `${this.hoverBet.label}  (${this.hoverBet.payout}:1)`;
      statusColor = '#FDE047';
    } else if (this.spin) {
      status = 'SPINNING...';
      statusColor = '#FDE047';
    } else if (this.winFlash > 0 && this.lastWin > 0) {
      status = `WIN +${formatChipValue(this.lastWin)}`;
      statusColor = '#4ADE80';
    } else if (this.winFlash > 0 && this.lastResult !== null) {
      status = `HIT ${this.lastResult}`;
      statusColor = p.rgba('bright', 0.85);
    }
    ctx.fillStyle = statusColor;
    ctx.font = '800 19px ui-monospace, SFMono-Regular, Menlo, monospace';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(status, 206, 148);

    if (!showControls) return;

    for (const b of this.buttons) {
      const disabled =
        (b.id === 'spin' && !!this.spin) ||
        (b.id === 'sort' && !!this.spin);

      roundRect(ctx, b.x, b.y, b.w, b.h, b.id === 'spin' ? 20 : 14);
      if (b.id === 'spin') {
        ctx.fillStyle = disabled ? 'rgba(255,255,255,0.12)' : '#CA8A04';
      } else {
        ctx.fillStyle = disabled ? 'rgba(0,0,0,0.16)' : 'rgba(0,0,0,0.34)';
      }
      ctx.fill();
      ctx.lineWidth = 2;
      ctx.strokeStyle = b.id === 'spin' && !disabled ? '#FEF08A' : p.rgba('bright', disabled ? 0.1 : 0.25);
      ctx.stroke();

      ctx.fillStyle = disabled ? p.rgba('bright', 0.35) : (b.id === 'spin' ? '#1C1917' : p.bright);
      ctx.font = b.id === 'spin'
        ? '900 32px system-ui, -apple-system, sans-serif'
        : '700 17px system-ui, -apple-system, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(b.label, b.x + b.w / 2, b.y + b.h / 2 + 1);
    }
  }

  drawBoard(ctx) {
    const winNums = this.winFlash > 0 && this.lastResult !== null ? this.lastResult : null;

    roundRect(ctx, BOARD_X - 2, GRID_Y - 2, BOARD_W + 4, GRID_H + DOZEN_H + OUTSIDE_H + 4, 10);
    ctx.fillStyle = 'rgba(0, 0, 0, 0.28)';
    ctx.fill();
    ctx.lineWidth = 3;
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.85)';
    ctx.stroke();

    // 3×12 number grid
    for (let row = 0; row < BOARD_ROWS; row++) {
      for (let col = 0; col < BOARD_COLS; col++) {
        const n = numberAt(row, col);
        const cx = BOARD_X + col * CELL_W;
        const cy = GRID_Y + row * CELL_H;
        const red = isRed(n);
        const isWinner = winNums === n;

        ctx.fillStyle = isWinner ? '#CA8A04' : 'transparent';
        ctx.fillRect(cx, cy, CELL_W, CELL_H);

        roundRect(ctx, cx + 4, cy + 5, CELL_W - 8, CELL_H - 10, 9);
        ctx.fillStyle = red ? '#C81E1E' : '#18181B';
        ctx.fill();
        ctx.lineWidth = isWinner ? 3 : 1.5;
        ctx.strokeStyle = isWinner ? '#FEF08A' : 'rgba(255, 255, 255, 0.22)';
        ctx.stroke();

        ctx.fillStyle = '#FFFFFF';
        ctx.font = '800 28px system-ui, -apple-system, sans-serif';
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
      const hitWin = winNums !== null && winNums >= d.start && winNums <= d.end;
      ctx.fillStyle = hitWin ? 'rgba(234, 179, 8, 0.35)' : 'rgba(0, 0, 0, 0.14)';
      ctx.fillRect(d.x, DOZEN_Y, d.w, DOZEN_H);
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.72)';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(d.x, DOZEN_Y, d.w, DOZEN_H);

      ctx.fillStyle = '#FFFFFF';
      ctx.font = '800 23px system-ui, -apple-system, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(d.label, d.x + d.w / 2, DOZEN_Y + DOZEN_H / 2 + 1);
    }

    // Even-money row
    for (const b of OUTSIDE_BETS) {
      const hitWin = winNums !== null && b.match(winNums);
      ctx.fillStyle = hitWin ? 'rgba(234, 179, 8, 0.35)' : 'rgba(0, 0, 0, 0.14)';
      ctx.fillRect(b.x, b.y, b.w, b.h);
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.72)';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(b.x, b.y, b.w, b.h);

      if (b.key === 'red' || b.key === 'black') {
        const mx = b.x + b.w / 2;
        const my = b.y + b.h / 2;
        ctx.beginPath();
        ctx.moveTo(mx, my - 19);
        ctx.lineTo(mx + 32, my);
        ctx.lineTo(mx, my + 19);
        ctx.lineTo(mx - 32, my);
        ctx.closePath();
        ctx.fillStyle = b.key === 'red' ? '#DC2626' : '#09090B';
        ctx.fill();
        ctx.lineWidth = 2;
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.85)';
        ctx.stroke();
      } else {
        ctx.fillStyle = '#FFFFFF';
        ctx.font = '800 21px system-ui, -apple-system, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(b.label, b.x + b.w / 2, b.y + b.h / 2 + 1);
      }
    }

    // Highlight hovered bet target during stack drag
    if (this.hoverBet) {
      ctx.save();
      ctx.strokeStyle = '#FDE047';
      ctx.fillStyle = 'rgba(250, 204, 21, 0.28)';
      ctx.lineWidth = 3;
      const hr = this.hoverBet.kind === 'straight' ? 28 : (this.hoverBet.kind === 'split' || this.hoverBet.kind === 'corner' ? 22 : 26);
      ctx.beginPath();
      ctx.arc(this.hoverBet.cx, this.hoverBet.cy, hr, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }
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

    this.drawTopBar(ctx, showControls);
    this.drawBoard(ctx);

    roundRect(ctx, 12, TRAY_TOP, 776, 124, 20);
    ctx.fillStyle = 'rgba(0, 0, 0, 0.24)';
    ctx.fill();
    ctx.lineWidth = 1.5;
    ctx.strokeStyle = p.rgba('bright', 0.14);
    ctx.stroke();

    this.table.renderPiles(ctx, (c) => {
      for (const f of this.flying) {
        c.save();
        c.beginPath();
        c.arc(f.x + 3, f.y + 10, ROULETTE_CHIP_R * BOARD_SCALE, 0, Math.PI * 2);
        c.fillStyle = 'rgba(0, 0, 0, 0.28)';
        c.fill();
        c.restore();
        drawChip(c, f.x, f.y, ROULETTE_CHIP_R * BOARD_SCALE, f.value, true, false, STACK_STEP_Y);
      }
    });

    if (showControls && this.simTime < 10 && !this.table.drag) {
      ctx.fillStyle = p.rgba('bright', 0.55);
      ctx.font = '600 13px system-ui, -apple-system, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('Drag stack  ·  Double-tap to pop  ·  Hold to split / combine', 400, 606);
    }
  }
}

export const APP_OPTIONS = {
  title: 'Roulette',
  backUrl: '../',
  paletteKey: 'roulette',
};
