import { roundRect } from '../core/ui.js';
import { CanvasButtonGroup } from '../shared/buttons.js';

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

// Bottom chip play area (layout placeholder — chip class intentionally not wired yet)
const CHIP_AREA_Y = 550;
const CHIP_AREA_H = 236; // 550..786

const EDGE_SNAP = 13;

const ZERO_BETS = [
  { key: 'num:0', label: '0', payout: 35, numbers: [0], x: BOARD_X, w: BOARD_W / 2 },
  { key: 'num:00', label: '00', payout: 35, numbers: ['00'], x: BOARD_X + BOARD_W / 2, w: BOARD_W / 2 },
];

const RED_NUMS = new Set([
  1, 3, 5, 7, 9, 12, 14, 16, 18,
  19, 21, 23, 25, 27, 30, 32, 34, 36,
]);

function clamp(v, min, max) {
  return Math.max(min, Math.min(max, v));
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
    this.score = 0;
    this.lastHudKey = '';
    this.demoTimer = 0;
    this.demoHighlight = 17;

    // Top button row (intentionally non-functioning while settling layout)
    const btnW = 136;
    const btnH = 44;
    const gap = 16;
    const totalW = btnW * 3 + gap * 2;
    const startX = (800 - totalW) / 2;
    const btnY = TOP_BAR_Y + 12;
    this.buttonGroup = new CanvasButtonGroup([
      {
        id: 'sort',
        label: 'Sort',
        x: startX,
        y: btnY,
        w: btnW,
        h: btnH,
        fill: 'rgba(37, 99, 235, 0.52)',
        pressedFill: 'rgba(59, 130, 246, 0.72)',
        stroke: 'rgba(147, 197, 253, 0.68)',
      },
      {
        id: 'cancel',
        label: 'Cancel',
        x: startX + btnW + gap,
        y: btnY,
        w: btnW,
        h: btnH,
        fill: 'rgba(202, 138, 4, 0.52)',
        pressedFill: 'rgba(234, 179, 8, 0.70)',
        stroke: 'rgba(254, 240, 138, 0.68)',
      },
      {
        id: 'reset',
        label: 'Reset',
        x: startX + (btnW + gap) * 2,
        y: btnY,
        w: btnW,
        h: btnH,
      },
    ]);
    this.buttons = this.buttonGroup.buttons;

    fw.hud.innerHTML = `
      <div class="fw-meta">
        <div class="fw-stat">
          <span class="fw-label">Total</span>
          <span class="fw-value" data-total>0</span>
        </div>
      </div>
    `;
    this.totalEl = fw.hud.querySelector('[data-total]');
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

  updateHud() {
    const key = String(this.score);
    if (key === this.lastHudKey) return;
    this.lastHudKey = key;
    if (this.totalEl) this.totalEl.textContent = this.score.toLocaleString('en-US');
  }

  pickDemoHighlight() {
    const idx = Math.floor(Math.random() * 38);
    if (idx === 0) return 0;
    if (idx === 1) return '00';
    return idx - 1;
  }

  resetDemo() {
    this.demoTimer = 0.75;
    this.demoHighlight = this.pickDemoHighlight();
  }

  drawDemo(dt) {
    this.demoTimer -= dt;
    if (this.demoTimer <= 0) {
      this.demoHighlight = this.pickDemoHighlight();
      this.demoTimer = 0.85;
    }
    this.render(false);
  }

  drawPlay(_dt, _time, fingers) {
    const touches = fingers && fingers.touches ? fingers.touches : [];
    this.buttonGroup.handleInput(touches);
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

    this.buttonGroup.draw(ctx, p);

    ctx.fillStyle = '#F8FAFC';
    ctx.font = '700 24px ui-monospace, SFMono-Regular, Menlo, monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(this.score.toLocaleString('en-US'), 400, TOP_BAR_Y + TOP_BAR_H - 23);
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
    this.drawBoard(ctx, showControls ? null : this.demoHighlight);

    // Bottom chip area container
    roundRect(ctx, 20, CHIP_AREA_Y, width - 40, CHIP_AREA_H, 22);
    ctx.fillStyle = 'rgba(0, 0, 0, 0.20)';
    ctx.fill();
    ctx.lineWidth = 1.5;
    ctx.strokeStyle = p.rgba('bright', 0.12);
    ctx.stroke();
  }
}

export const APP_OPTIONS = {
  title: 'Roulette',
  backUrl: '../',
  paletteKey: 'roulette',
};
