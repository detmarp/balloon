import { roundRect, hitTest } from '../core/ui.js';

const PAINT_W = 680;
const BAR_X = PAINT_W;
const BAR_W = 120;
const BTN_X = BAR_X + 18;
const BTN_W = 84;

const COLORS = [
  { id: 'black', label: 'Black', hex: '#111111' },
  { id: 'red', label: 'Red', hex: '#ef4444' },
  { id: 'blue', label: 'Blue', hex: '#2563eb' },
  { id: 'yellow', label: 'Yellow', hex: '#facc15' },
];

const BRUSHES = [
  { id: 'small', label: 'Small', radius: 6, previewR: 7 },
  { id: 'big', label: 'Big', radius: 22, previewR: 22 },
];

function arcPts(cx, cy, rx, ry, a0, a1, steps = 16) {
  const out = [];
  for (let i = 0; i <= steps; i++) {
    const a = a0 + ((a1 - a0) * i) / steps;
    out.push([cx + Math.cos(a) * rx, cy + Math.sin(a) * ry]);
  }
  return out;
}

function buildDemoDrawings() {
  const horse = [
    // Ground & sun
    { color: 'blue', brush: 'small', pts: [[50, 608], [210, 600], [420, 610], [630, 602]] },
    { color: 'yellow', brush: 'big', pts: arcPts(140, 155, 36, 36, 0, Math.PI * 2, 14) },
    // Body
    { color: 'black', brush: 'big', pts: [[210, 415], [270, 395], [370, 398], [435, 415]] },
    { color: 'black', brush: 'big', pts: [[215, 445], [320, 455], [430, 440]] },
    // Neck & head
    { color: 'black', brush: 'big', pts: [[425, 410], [462, 330], [492, 265], [525, 275], [568, 320]] },
    // Ears
    { color: 'black', brush: 'small', pts: [[482, 248], [472, 200], [500, 232]] },
    { color: 'black', brush: 'small', pts: [[500, 236], [512, 198], [524, 244]] },
    // Legs
    { color: 'black', brush: 'small', pts: [[220, 445], [198, 520], [180, 598]] },
    { color: 'black', brush: 'small', pts: [[260, 450], [272, 525], [292, 598]] },
    { color: 'black', brush: 'small', pts: [[395, 445], [385, 525], [378, 598]] },
    { color: 'black', brush: 'small', pts: [[432, 438], [456, 515], [478, 596]] },
    // Tail & mane
    { color: 'black', brush: 'small', pts: [[195, 405], [140, 425], [116, 488], [134, 540]] },
    { color: 'black', brush: 'small', pts: [[468, 250], [442, 290], [420, 345], [408, 382]] },
    // Red saddle blanket
    { color: 'red', brush: 'big', pts: [[295, 392], [358, 392]] },
    { color: 'red', brush: 'small', pts: [[290, 415], [362, 415]] },
  ];

  const landscape = [
    // Sun & rays
    { color: 'yellow', brush: 'big', pts: arcPts(520, 175, 42, 42, 0, Math.PI * 2, 14) },
    { color: 'yellow', brush: 'small', pts: [[520, 95], [520, 65]] },
    { color: 'yellow', brush: 'small', pts: [[445, 130], [422, 108]] },
    { color: 'yellow', brush: 'small', pts: [[595, 130], [618, 108]] },
    { color: 'yellow', brush: 'small', pts: [[432, 175], [400, 175]] },
    { color: 'yellow', brush: 'small', pts: [[608, 175], [640, 175]] },
    // Blue mountains
    { color: 'blue', brush: 'big', pts: [[30, 490], [180, 290], [315, 465], [435, 255], [650, 490]] },
    // Winding river
    { color: 'blue', brush: 'big', pts: [[355, 490], [300, 560], [390, 645], [320, 745]] },
    // Cabin walls, red roof, yellow window
    { color: 'black', brush: 'small', pts: [[100, 520], [100, 635], [220, 635], [220, 520], [100, 520]] },
    { color: 'red', brush: 'big', pts: [[92, 522], [160, 460], [228, 522]] },
    { color: 'yellow', brush: 'small', pts: [[142, 558], [178, 558], [178, 594], [142, 594], [142, 558]] },
    // Pine trees
    { color: 'black', brush: 'small', pts: [[530, 640], [530, 535]] },
    { color: 'black', brush: 'small', pts: [[490, 595], [530, 525], [570, 595]] },
    { color: 'black', brush: 'small', pts: [[498, 560], [530, 500], [562, 560]] },
    // Birds
    { color: 'black', brush: 'small', pts: [[180, 185], [202, 168], [224, 185], [246, 168], [268, 185]] },
    { color: 'black', brush: 'small', pts: [[260, 235], [278, 222], [296, 235]] },
  ];

  const petals = [];
  for (let p = 0; p < 6; p++) {
    const a = (p / 6) * Math.PI * 2;
    const cx = 340 + Math.cos(a) * 112;
    const cy = 310 + Math.sin(a) * 112;
    petals.push({ color: 'red', brush: 'big', pts: arcPts(cx, cy, 48, 48, 0, Math.PI * 2, 12) });
  }
  const flower = [
    // Stem & leaves
    { color: 'blue', brush: 'big', pts: [[340, 395], [326, 520], [344, 650], [338, 725]] },
    { color: 'blue', brush: 'small', pts: [[332, 560], [235, 510], [205, 565], [326, 588]] },
    { color: 'blue', brush: 'small', pts: [[338, 598], [442, 540], [472, 595], [344, 622]] },
    ...petals,
    // Yellow center
    { color: 'yellow', brush: 'big', pts: arcPts(340, 310, 56, 56, 0, Math.PI * 2, 14) },
    { color: 'yellow', brush: 'big', pts: [[318, 310], [362, 310]] },
    // Black spiral smile
    { color: 'black', brush: 'small', pts: arcPts(340, 312, 32, 32, 0.25, Math.PI - 0.25, 10) },
    { color: 'black', brush: 'small', pts: [[322, 294], [322, 294]] },
    { color: 'black', brush: 'small', pts: [[358, 294], [358, 294]] },
  ];

  return [horse, landscape, flower];
}

const DEMO_DRAWINGS = buildDemoDrawings();

function buildButtons() {
  const buttons = [];

  COLORS.forEach((c, i) => {
    buttons.push({
      kind: 'color',
      id: c.id,
      label: c.label,
      hex: c.hex,
      x: BTN_X,
      y: 24 + i * 88,
      w: BTN_W,
      h: 74,
    });
  });

  BRUSHES.forEach((b, i) => {
    buttons.push({
      kind: 'brush',
      id: b.id,
      label: b.label,
      radius: b.radius,
      previewR: b.previewR,
      x: BTN_X,
      y: 412 + i * 94,
      w: BTN_W,
      h: 78,
    });
  });

  buttons.push({
    kind: 'trash',
    id: 'trash',
    label: 'Clear',
    x: BTN_X,
    y: 692,
    w: BTN_W,
    h: 84,
  });

  return buttons;
}

export class PaintApp {
  constructor(fw) {
    this.fw = fw;
    this.buttons = buildButtons();
    this.color = COLORS[0];
    this.brush = BRUSHES[1];
    this.paintingPointers = new Map();
    this.trashFlash = 0;
    this.lastHudKey = '';

    // Allow low-res offscreen buffer in demo mode while keeping logical 680x800 coordinates
    this.bufferScale = fw.demo ? 0.5 : 1;
    this.buffer = document.createElement('canvas');
    this.buffer.width = Math.max(1, Math.round(PAINT_W * this.bufferScale));
    this.buffer.height = Math.max(1, Math.round(fw.height * this.bufferScale));
    this.bctx = this.buffer.getContext('2d');
    if (this.bctx.setTransform) {
      this.bctx.setTransform(this.bufferScale, 0, 0, this.bufferScale, 0, 0);
    }
    this.clearCanvas();

    fw.hud.innerHTML = `
      <div class="fw-meta">
        <div class="fw-stat">
          <span class="fw-label">Color</span>
          <span class="fw-value"><span class="fw-swatch" data-swatch></span><span data-color>Black</span></span>
        </div>
        <div class="fw-stat">
          <span class="fw-label">Brush</span>
          <span class="fw-value" data-brush>Big</span>
        </div>
      </div>
    `;

    this.swatchEl = fw.hud.querySelector('[data-swatch]');
    this.colorEl = fw.hud.querySelector('[data-color]');
    this.brushEl = fw.hud.querySelector('[data-brush]');
    this.updateHud();

    // Demo playback state
    this.demoDrawingIdx = 0;
    this.demoStrokeIdx = 0;
    this.demoSegIdx = 0;
    this.demoSegStep = 0.045;
    this.demoFlip = false;
    this.demoTimer = 0;
    this.demoPause = 0;
    this.demoClearPending = false;

    this.initialScreen = 'play';
    this.screens = {
      play: (dt, time, fingers) => this.drawPlay(dt, fingers),
      demo: {
        enter: () => this.resetDemo(Math.floor(Math.random() * DEMO_DRAWINGS.length)),
        draw: (dt) => this.drawDemo(dt),
      },
    };
  }

  clearCanvas() {
    const bg = this.fw.palette ? this.fw.palette.bg : '#ffffff';
    this.lastDemoBg = bg;
    this.bctx.fillStyle = bg;
    this.bctx.fillRect(0, 0, PAINT_W, this.fw.height);
    this.paintingPointers.clear();
  }

  rollDemoParams(nextIdx) {
    this.demoDrawingIdx = nextIdx % DEMO_DRAWINGS.length;
    this.demoStrokeIdx = 0;
    this.demoSegIdx = 0;
    this.demoTimer = 0;
    this.demoSegStep = 0.028 + Math.random() * 0.04;
    this.demoFlip = Math.random() < 0.5;
  }

  resetDemo(startIdx = 0) {
    this.rollDemoParams(startIdx);
    this.demoPause = 0;
    this.demoClearPending = false;
    this.trashFlash = 0;
    this.clearCanvas();
  }

  updateHud() {
    const key = `${this.color.id}|${this.brush.id}`;
    if (key === this.lastHudKey) return;
    this.lastHudKey = key;
    if (this.swatchEl) this.swatchEl.style.background = this.color.hex;
    if (this.colorEl) this.colorEl.textContent = this.color.label;
    if (this.brushEl) this.brushEl.textContent = this.brush.label;
  }

  strokeSegment(x0, y0, x1, y1) {
    const bctx = this.bctx;
    bctx.strokeStyle = this.color.hex;
    bctx.fillStyle = this.color.hex;
    bctx.lineWidth = this.brush.radius * 2;
    bctx.lineCap = 'round';
    bctx.lineJoin = 'round';

    if (x0 === x1 && y0 === y1) {
      bctx.beginPath();
      bctx.arc(x0, y0, this.brush.radius, 0, Math.PI * 2);
      bctx.fill();
    } else {
      bctx.beginPath();
      bctx.moveTo(x0, y0);
      bctx.lineTo(x1, y1);
      bctx.stroke();
    }
  }

  handleInput(fingers) {
    for (const r of fingers.released) {
      this.paintingPointers.delete(r.pointerId);
    }

    for (const t of fingers.touches) {
      if (t.down) {
        if (t.x >= BAR_X) {
          for (const btn of this.buttons) {
            if (!hitTest(btn, t.x, t.y)) continue;
            if (btn.kind === 'color') {
              this.color = COLORS.find((c) => c.id === btn.id);
              this.updateHud();
            } else if (btn.kind === 'brush') {
              this.brush = BRUSHES.find((b) => b.id === btn.id);
              this.updateHud();
            } else if (btn.kind === 'trash') {
              this.clearCanvas();
              this.trashFlash = 0.18;
            }
            break;
          }
        } else {
          this.paintingPointers.set(t.pointerId, { x: t.x, y: t.y });
          this.strokeSegment(t.x, t.y, t.x, t.y);
        }
        continue;
      }

      const prev = this.paintingPointers.get(t.pointerId);
      if (prev) {
        this.strokeSegment(prev.x, prev.y, t.x, t.y);
        prev.x = t.x;
        prev.y = t.y;
      }
    }
  }

  advanceDemo(dt) {
    if (this.demoPause > 0) {
      this.demoPause -= dt;
      if (this.demoPause <= 0 && this.demoClearPending) {
        this.demoClearPending = false;
        this.trashFlash = 0.22;
        this.clearCanvas();
        const offset = 1 + Math.floor(Math.random() * Math.max(1, DEMO_DRAWINGS.length - 1));
        this.rollDemoParams((this.demoDrawingIdx + offset) % DEMO_DRAWINGS.length);
      }
      return;
    }

    const drawing = DEMO_DRAWINGS[this.demoDrawingIdx];
    this.demoTimer += dt;
    while (this.demoTimer >= this.demoSegStep) {
      this.demoTimer -= this.demoSegStep;
      const stroke = drawing[this.demoStrokeIdx];
      if (!stroke) {
        this.demoPause = 0.85 + Math.random() * 0.95;
        this.demoClearPending = true;
        return;
      }

      const nextColor = COLORS.find((c) => c.id === stroke.color);
      const nextBrush = BRUSHES.find((b) => b.id === stroke.brush);
      if (nextColor) this.color = nextColor;
      if (nextBrush) this.brush = nextBrush;

      const fx = (x) => (this.demoFlip ? PAINT_W - x : x);
      const pts = stroke.pts;
      if (pts.length === 1) {
        const px = fx(pts[0][0]);
        this.strokeSegment(px, pts[0][1], px, pts[0][1]);
        this.demoStrokeIdx += 1;
        this.demoSegIdx = 0;
      } else {
        const a = pts[this.demoSegIdx];
        const b = pts[this.demoSegIdx + 1];
        this.strokeSegment(fx(a[0]), a[1], fx(b[0]), b[1]);
        this.demoSegIdx += 1;
        if (this.demoSegIdx >= pts.length - 1) {
          this.demoStrokeIdx += 1;
          this.demoSegIdx = 0;
        }
      }
    }
  }

  drawTrashIcon(ctx, cx, cy, color) {
    ctx.save();
    ctx.strokeStyle = color;
    ctx.lineWidth = 4.5;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    ctx.beginPath();
    ctx.moveTo(cx - 8, cy - 17);
    ctx.lineTo(cx - 8, cy - 23);
    ctx.lineTo(cx + 8, cy - 23);
    ctx.lineTo(cx + 8, cy - 17);
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(cx - 22, cy - 16);
    ctx.lineTo(cx + 22, cy - 16);
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(cx - 17, cy - 10);
    ctx.lineTo(cx - 13, cy + 20);
    ctx.quadraticCurveTo(cx - 12, cy + 24, cx - 8, cy + 24);
    ctx.lineTo(cx + 8, cy + 24);
    ctx.quadraticCurveTo(cx + 12, cy + 24, cx + 13, cy + 20);
    ctx.lineTo(cx + 17, cy - 10);
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(cx - 6, cy - 4);
    ctx.lineTo(cx - 5, cy + 16);
    ctx.moveTo(cx + 6, cy - 4);
    ctx.lineTo(cx + 5, cy + 16);
    ctx.stroke();
    ctx.restore();
  }

  drawToolbar(ctx) {
    const p = this.fw.palette;
    ctx.fillStyle = p.header;
    ctx.fillRect(BAR_X, 0, BAR_W, this.fw.height);

    ctx.strokeStyle = p.border;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(BAR_X, 0);
    ctx.lineTo(BAR_X, this.fw.height);
    ctx.stroke();

    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(BAR_X + 18, 388);
    ctx.lineTo(BAR_X + BAR_W - 18, 388);
    ctx.stroke();

    for (const btn of this.buttons) {
      const cx = btn.x + btn.w / 2;
      const cy = btn.y + btn.h / 2;

      if (btn.kind === 'color') {
        const selected = this.color.id === btn.id;
        roundRect(ctx, btn.x, btn.y, btn.w, btn.h, 16);
        ctx.fillStyle = btn.hex;
        ctx.fill();
        ctx.lineWidth = selected ? 7 : 2;
        ctx.strokeStyle = selected ? p.dark : p.rgba('dark', 0.25);
        ctx.stroke();
        if (selected) {
          roundRect(ctx, btn.x + 5, btn.y + 5, btn.w - 10, btn.h - 10, 11);
          ctx.lineWidth = 3;
          ctx.strokeStyle = p.bright;
          ctx.stroke();
        }
      } else if (btn.kind === 'brush') {
        const selected = this.brush.id === btn.id;
        roundRect(ctx, btn.x, btn.y, btn.w, btn.h, 16);
        ctx.fillStyle = selected ? p.bright : p.surface;
        ctx.fill();
        ctx.lineWidth = selected ? 5 : 2;
        ctx.strokeStyle = selected ? p.primary : p.border;
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(cx, cy, btn.previewR, 0, Math.PI * 2);
        ctx.fillStyle = this.color.hex;
        ctx.fill();
        if (this.color.id === 'yellow') {
          ctx.lineWidth = 2;
          ctx.strokeStyle = p.rgba('dark', 0.35);
          ctx.stroke();
        }
      } else if (btn.kind === 'trash') {
        const flashing = this.trashFlash > 0;
        roundRect(ctx, btn.x, btn.y, btn.w, btn.h, 16);
        ctx.fillStyle = flashing ? '#fecaca' : p.bright;
        ctx.fill();
        ctx.lineWidth = flashing ? 5 : 2;
        ctx.strokeStyle = flashing ? p.secondary : p.border;
        ctx.stroke();
        this.drawTrashIcon(ctx, cx, cy, flashing ? p.secondary : p.dark);
      }
    }
  }

  renderFrame() {
    const { ctx } = this.fw;
    ctx.drawImage(this.buffer, 0, 0, PAINT_W, this.fw.height);
    this.drawToolbar(ctx);
  }

  drawPlay(dt, fingers) {
    if (this.trashFlash > 0) {
      this.trashFlash = Math.max(0, this.trashFlash - dt);
    }
    this.handleInput(fingers);
    this.renderFrame();
  }

  drawDemo(dt) {
    const bg = this.fw.palette ? this.fw.palette.bg : '#ffffff';
    if (this.lastDemoBg !== bg) {
      this.clearCanvas();
    }
    if (this.trashFlash > 0) {
      this.trashFlash = Math.max(0, this.trashFlash - dt);
    }
    this.advanceDemo(dt);
    this.renderFrame();
  }
}

export const APP_OPTIONS = {
  title: 'Paint',
  backUrl: '../',
  paletteKey: 'paint',
};
