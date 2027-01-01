import { createStage } from './stage.js';
import { MoodA } from '../mood-a.js';

function hexToHsl(hex) {
  const n = parseInt(hex.slice(1), 16);
  const r = ((n >> 16) & 255) / 255;
  const g = ((n >> 8) & 255) / 255;
  const b = (n & 255) / 255;
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const l = (max + min) / 2;
  let h = 0;
  let s = 0;
  if (max !== min) {
    const d = max - min;
    s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
    if (max === r) h = ((g - b) / d + (g < b ? 6 : 0)) / 6;
    else if (max === g) h = ((b - r) / d + 2) / 6;
    else h = ((r - g) / d + 4) / 6;
  }
  return [h * 360, s * 100, l * 100];
}

function addHslGradientStops(grad, hexA, hexB, steps = 8) {
  const [h1, s1, l1] = hexToHsl(hexA);
  const [h2, s2, l2] = hexToHsl(hexB);
  let dh = h2 - h1;
  if (dh > 180) dh -= 360;
  if (dh < -180) dh += 360;
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const h = (h1 + dh * t + 360) % 360;
    const s = s1 + (s2 - s1) * t;
    const l = l1 + (l2 - l1) * t;
    grad.addColorStop(t, `hsl(${h.toFixed(1)} ${s.toFixed(1)}% ${l.toFixed(1)}%)`);
  }
}

function drawSampleSwatches(mood, g, x, y, w, h) {
  const p = mood.palette;
  g.save();
  g.fillStyle = p.bg;
  g.fillRect(x, y, w, h);

  const items = [
    { label: 'Primary', fill: p.primary, fg: p.bright },
    { label: 'Secondary', fill: p.secondary, fg: p.dark },
    { label: 'Header', fill: p.header, fg: p.dark },
    { label: 'Surface', fill: p.surface, fg: p.dark, bordered: true },
    { label: 'Bright text', fill: p.dark, fg: p.bright },
    { label: 'Dark text', fill: p.bright, fg: p.dark },
    { label: 'Pri → Sec', grad: [p.primary, p.secondary], fg: p.dark },
    { label: 'Bg → Surf', grad: [p.bg, p.surface], fg: p.dark, bordered: true },
  ];

  const cols = 2;
  const rows = Math.ceil(items.length / cols);
  const gapX = 8;
  const gapY = 8;
  const swW = (w - gapX * (cols - 1)) / cols;
  const swH = (h - gapY * (rows - 1)) / rows;
  const r = Math.min(8, swH * 0.24);

  items.forEach((item, i) => {
    const col = i % cols;
    const row = Math.floor(i / cols);
    const sx = x + col * (swW + gapX);
    const sy = y + row * (swH + gapY);

    mood.roundRect(g, sx, sy, swW, swH, r);
    if (item.grad) {
      const grad = g.createLinearGradient(sx, sy, sx + swW, sy);
      addHslGradientStops(grad, item.grad[0], item.grad[1], 10);
      g.fillStyle = grad;
    } else {
      g.fillStyle = item.fill;
    }
    g.fill();

    if (item.bordered) {
      g.lineWidth = 1;
      g.strokeStyle = p.border;
      g.stroke();
    }

    g.fillStyle = item.fg;
    g.font = `700 ${Math.round(Math.min(13, Math.max(11, swW * 0.12)))}px ${p.fontBody}`;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText(item.label, sx + swW / 2, sy + swH / 2 + 0.5);
  });

  g.restore();
}

function drawMoodBoard(mood, g, width, height, input, activePick, flourish, now = 0) {
  const p = mood.palette;
  g.save();
  g.fillStyle = p.bg;
  g.fillRect(0, 0, width, height);
  g.restore();

  const pad = Math.round(Math.min(width, height) * 0.04);
  const innerW = width - pad * 2;
  const headerH = Math.round(Math.max(58, Math.min(82, height * 0.072)));

  // 1. Header bar
  const { backRect, menuRect } = mood.drawHeaderBar(g, 0, 0, width, headerH, {
    title: 'Header Bar',
    backState: input.getState('back'),
    menuState: input.getState('menu'),
    flourish,
  });

  let curY = headerH + 28;

  // 2. Primary + Secondary buttons side by side, with Flourish toggle on right
  const btnH = Math.round(Math.max(66, Math.min(84, height * 0.074)));
  const toggleW = 82;
  const toggleH = 44;
  const hasInlineToggle = innerW >= 620;
  const toggleReserve = hasInlineToggle ? 216 : 0;
  const btnGap = 16;
  const pairW = innerW - toggleReserve;
  const btnW = Math.round((pairW - btnGap) / 2);

  const buttonRect = { x: pad, y: curY, w: btnW, h: btnH };
  const secondaryButtonRect = { x: pad + btnW + btnGap, y: curY, w: btnW, h: btnH };

  mood.drawLargeButton(g, buttonRect.x, buttonRect.y, buttonRect.w, buttonRect.h, {
    label: 'Primary',
    touchState: input.getState('primary'),
    flourish,
    variant: 'primary',
  });

  mood.drawLargeButton(g, secondaryButtonRect.x, secondaryButtonRect.y, secondaryButtonRect.w, secondaryButtonRect.h, {
    label: 'Secondary',
    touchState: input.getState('secondary'),
    flourish,
    variant: 'secondary',
  });

  let toggleRect = null;
  if (hasInlineToggle) {
    const tx = secondaryButtonRect.x + secondaryButtonRect.w + 22;
    const ty = buttonRect.y + Math.round((btnH - toggleH) / 2);
    toggleRect = { x: tx, y: ty, w: toggleW, h: toggleH };
    mood.drawToggle(g, toggleRect.x, toggleRect.y, toggleRect.w, toggleRect.h, {
      on: flourish,
      touchState: input.getState('toggle'),
      stateLabel: flourish ? 'Flourish On' : 'Flourish Off',
      flourish,
    });
  }
  curY = buttonRect.y + btnH + 34;

  // 3. Text area (2/3 width on left) + Palette sample area (1/3 width on right)
  const rowGap = Math.round(Math.max(16, innerW * 0.025));
  const textW = Math.round((innerW - rowGap) * (2 / 3));
  const sampleW = innerW - rowGap - textW;
  const textH = Math.round(Math.max(210, Math.min(232, height * 0.21)));

  mood.drawLabel(g, pad + textW + rowGap, curY, 'Palette samples');
  curY += 10;

  mood.drawTextArea(g, pad, curY, textW, textH, {
    display: 'Text Area',
    body: 'Each player begins with one secret letter in hand. On your turn, draw a second card from the deck and choose one to play onto the table.',
    flourish,
  });
  drawSampleSwatches(mood, g, pad + textW + rowGap, curY, sampleW, textH);

  curY += textH + 30;

  // 4. Split bottom half: Play surface (LEFT) | Highlight tests (RIGHT)
  const colGap = Math.round(Math.max(20, innerW * 0.035));
  const halfW = Math.round((innerW - colGap) / 2);
  const bottomReserve = toggleRect ? 28 : 104;
  const sectionH = Math.max(300, height - curY - bottomReserve);

  const feltY = curY;
  mood.drawPlaySurface(g, pad, feltY, halfW, sectionH);
  mood.drawLabel(g, pad + 16, feltY + 22, 'Play surface', {
    color: p.dark,
    size: 13,
  });

  const slotGap = 32;
  const boxW = Math.min(188, halfW - 56);
  const boxH = Math.min(148, Math.round((sectionH - 88 - slotGap) / 2));
  const boxX = pad + Math.round((halfW - boxW) / 2);
  const slotY = feltY + Math.round((sectionH - (boxH * 2 + slotGap)) / 2) + 12;

  mood.drawSlotBox(g, boxX, slotY, boxW, boxH, { label: 'Drop here' });

  const floatY = slotY + boxH + slotGap;
  mood.drawFloatingBox(g, boxX, floatY, boxW, boxH, { label: 'Floating Card', flourish });

  const rightX = pad + halfW + colGap;
  const fmtCaption = (base, st) => (st === 'idle' ? base : `${base} — ${st}`);
  const gridItems = [
    {
      id: 'cta0',
      style: 'cta-emph',
      label: 'Main\nCTA',
      caption: fmtCaption('CTA swirl', input.getState('cta0')),
      subdued: false,
    },
    {
      id: 'cta1',
      style: 'cta-subdued',
      label: 'Subdued\nCTA',
      caption: fmtCaption('CTA subdued', input.getState('cta1')),
      subdued: false,
    },
    {
      id: 'pick0',
      style: activePick === 0 ? 'toggle-selected' : 'toggle-choice',
      label: activePick === 0 ? 'Picked' : 'Pick\nMe',
      caption: fmtCaption(activePick === 0 ? 'Selected' : 'Can select', input.getState('pick0')),
      subdued: true,
    },
    {
      id: 'pick1',
      style: activePick === 1 ? 'toggle-selected' : 'toggle-choice',
      label: activePick === 1 ? 'Picked' : 'Pick\nMe',
      caption: fmtCaption(activePick === 1 ? 'Selected' : 'Can select', input.getState('pick1')),
      subdued: true,
    },
  ];

  const sqGapX = 36;
  const sqGapY = 58;
  const sqSize = Math.min(116, Math.round((halfW - sqGapX - 24) / 2), Math.round((sectionH - sqGapY - 70) / 2));
  const gridW = sqSize * 2 + sqGapX;
  const gridH = sqSize * 2 + sqGapY;
  const gridX = rightX + Math.round((halfW - gridW) / 2);
  const gridY = feltY + Math.round((sectionH - gridH) / 2) + 12;

  const targets = {
    back: backRect,
    menu: menuRect,
    primary: buttonRect,
    secondary: secondaryButtonRect,
    toggle: toggleRect,
  };

  gridItems.forEach((item, i) => {
    const col = i % 2;
    const row = Math.floor(i / 2);
    const sx = gridX + col * (sqSize + sqGapX);
    const sy = gridY + row * (sqSize + sqGapY);
    targets[item.id] = { x: sx, y: sy, w: sqSize, h: sqSize };

    mood.drawLabel(g, sx + sqSize / 2, sy - (item.style === 'cta-emph' ? 20 : 12), item.caption, {
      color: p.border,
      align: 'center',
      size: 11,
    });
    mood.drawHighlightSquare(g, sx, sy, sqSize, {
      style: item.style,
      label: item.label,
      now,
      touchState: input.getState(item.id),
      subdued: item.subdued,
      flourish,
    });
  });

  // Narrow-layout toggle fallback below split section
  if (!toggleRect) {
    const ty = feltY + sectionH + 38;
    toggleRect = { x: pad, y: ty, w: toggleW, h: toggleH };
    targets.toggle = toggleRect;
    mood.drawToggle(g, toggleRect.x, toggleRect.y, toggleRect.w, toggleRect.h, {
      on: flourish,
      touchState: input.getState('toggle'),
      stateLabel: flourish ? 'Flourish On' : 'Flourish Off',
      flourish,
    });
  }

  return targets;
}

export class MainScene {
  constructor(ctx) {
    this.ctx = ctx;
    this._destroyed = false;
    this.mood = (ctx.pulsar && ctx.pulsar.mood) || new MoodA();
    this._input = this.mood.createInput();
    this._flourish = this.mood.flourish;
    this._activePick = 1; // 0 | 1 (starts on bottom-right)

    this.stage = createStage(ctx, {
      fill: this.mood.palette.bg,
      border: this.mood.palette.bg,
      label: '',
      onDraw: (g, now, { stageW, stageH }) => {
        const targets = drawMoodBoard(
          this.mood,
          g,
          stageW,
          stageH,
          this._input,
          this._activePick,
          this._flourish,
          now
        );
        this._input.setTargets(targets);
        return true;
      },
    });

    // Redraw once Google Fonts (Averia Serif Libre & Cantarell) finish loading
    if (document.fonts && document.fonts.ready) {
      document.fonts.ready.then(() => {
        if (!this._destroyed) this.stage.requestDraw();
      });
    }

    const canvas = this.stage.canvas;
    this._onPointerDown = (e) => {
      const pt = this._toLogical(e.clientX, e.clientY);
      if (this._input.onDown(pt.x, pt.y, e.pointerId)) {
        this.stage.requestDraw();
      }
    };

    this._onPointerMove = (e) => {
      const pt = this._toLogical(e.clientX, e.clientY);
      if (this._input.onMove(pt.x, pt.y, e.pointerId)) {
        this.stage.requestDraw();
      }
    };

    this._onPointerUp = (e) => {
      const pt = this._toLogical(e.clientX, e.clientY);
      const { changed, activated } = this._input.onUp(pt.x, pt.y, e.pointerId);
      if (!changed) return;

      if (activated === 'back') {
        this.ctx.pulsar.goto('menu');
        return;
      }
      if (activated === 'toggle') {
        this._flourish = !this._flourish;
      } else if (activated === 'pick0') {
        this._activePick = 0;
      } else if (activated === 'pick1') {
        this._activePick = 1;
      }
      this.stage.requestDraw();
    };

    this._onPointerCancel = (e) => {
      if (this._input.onCancel(e.pointerId)) {
        this.stage.requestDraw();
      }
    };

    canvas.addEventListener('pointerdown', this._onPointerDown);
    window.addEventListener('pointermove', this._onPointerMove);
    window.addEventListener('pointerup', this._onPointerUp);
    window.addEventListener('pointercancel', this._onPointerCancel);
    this.stage.requestDraw();
  }

  _toLogical(clientX, clientY) {
    const rect = this.stage.canvas.getBoundingClientRect();
    const { boxX, boxY, scale } = this.stage.getRect();
    return {
      x: (clientX - rect.left - boxX) / scale,
      y: (clientY - rect.top - boxY) / scale,
    };
  }

  destroy() {
    this._destroyed = true;
    const canvas = this.stage.canvas;
    canvas.removeEventListener('pointerdown', this._onPointerDown);
    window.removeEventListener('pointermove', this._onPointerMove);
    window.removeEventListener('pointerup', this._onPointerUp);
    window.removeEventListener('pointercancel', this._onPointerCancel);
    this.stage.destroy();
  }
}
