import { roundRect, hitTest } from '../core/ui.js';

const SLOTS = [
  { id: 'bg1', label: 'BG 1', css: '--bg-1', isAnchor: true },
  { id: 'bg2', label: 'BG 2', css: '--bg-2', isAnchor: false },
  { id: 'header', label: 'Header', css: '--header', isAnchor: false },
  { id: 'border', label: 'Border', css: '--border', isAnchor: false },
  { id: 'primary1', label: 'Pri 1', css: '--primary-1', isAnchor: false },
  { id: 'primary2', label: 'Pri 2', css: '--primary-2', isAnchor: false },
  { id: 'bright', label: 'Bright', css: '--bright', isAnchor: false },
  { id: 'dark', label: 'Dark', css: '--dark', isAnchor: false },
];

const DEFAULT_ANCHOR = { h: 218, s: 41, l: 20 }; // Cozy twilight slate

const DEMO_PRESETS = [
  { bg1: { h: 218, s: 41, l: 20 }, primary1: null },
  { bg1: { h: 16, s: 48, l: 24 }, primary1: { h: 42, s: 86, l: 60 } },
  { bg1: { h: 152, s: 36, l: 20 }, primary1: { h: 86, s: 72, l: 58 } },
  { bg1: { h: 38, s: 52, l: 88 }, primary1: { h: 14, s: 76, l: 54 } },
  { bg1: { h: 274, s: 36, l: 22 }, primary1: { h: 332, s: 78, l: 62 } },
  { bg1: { h: 194, s: 50, l: 22 }, primary1: { h: 46, s: 90, l: 58 } },
];

// 2x2 quadrant geometry inside logical 800x800 canvas
const PAD = 16;
const GAP = 16;
const Q_SIZE = (800 - PAD * 2 - GAP) / 2; // 376
const Q1 = { x: PAD, y: PAD, w: Q_SIZE, h: Q_SIZE };                 // Upper-left: live preview
const Q2 = { x: PAD + Q_SIZE + GAP, y: PAD, w: Q_SIZE, h: Q_SIZE };  // Upper-right: hex + tap to copy
const Q3 = { x: PAD, y: PAD + Q_SIZE + GAP, w: Q_SIZE, h: Q_SIZE };  // Lower-left: 8 color slots
const Q4 = { x: PAD + Q_SIZE + GAP, y: PAD + Q_SIZE + GAP, w: Q_SIZE, h: Q_SIZE }; // Lower-right: HSL picker

function clamp(v, min, max) {
  return Math.max(min, Math.min(max, v));
}

function wrapHue(h) {
  const m = h % 360;
  return m < 0 ? m + 360 : m;
}

function lerpAngle(a, b, t) {
  let diff = ((b - a + 540) % 360) - 180;
  return wrapHue(a + diff * t);
}

function lerpHsl(a, b, t) {
  return {
    h: lerpAngle(a.h, b.h, t),
    s: a.s + (b.s - a.s) * t,
    l: a.l + (b.l - a.l) * t,
  };
}

function hslToRgb(h, s, l) {
  const hn = wrapHue(h) / 360;
  const sn = clamp(s, 0, 100) / 100;
  const ln = clamp(l, 0, 100) / 100;
  if (sn === 0) {
    const v = Math.round(ln * 255);
    return [v, v, v];
  }
  const q = ln < 0.5 ? ln * (1 + sn) : ln + sn - ln * sn;
  const p = 2 * ln - q;
  const hue2rgb = (t) => {
    let tt = t;
    if (tt < 0) tt += 1;
    if (tt > 1) tt -= 1;
    if (tt < 1 / 6) return p + (q - p) * 6 * tt;
    if (tt < 1 / 2) return q;
    if (tt < 2 / 3) return p + (q - p) * (2 / 3 - tt) * 6;
    return p;
  };
  return [
    Math.round(hue2rgb(hn + 1 / 3) * 255),
    Math.round(hue2rgb(hn) * 255),
    Math.round(hue2rgb(hn - 1 / 3) * 255),
  ];
}

function rgbToHex(rgb) {
  return '#' + rgb.map((v) => clamp(Math.round(v), 0, 255).toString(16).padStart(2, '0')).join('').toUpperCase();
}

function hslToHex(hsl) {
  return rgbToHex(hslToRgb(hsl.h, hsl.s, hsl.l));
}

function relativeLuminance(rgb) {
  const lin = rgb.map((v) => {
    const c = v / 255;
    return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
  });
  return 0.2126 * lin[0] + 0.7152 * lin[1] + 0.0722 * lin[2];
}

function contrastInk(rgb) {
  return relativeLuminance(rgb) > 0.42 ? '#0f172a' : '#f8fafc';
}

function derivePalette(bg1, manualPrimary1 = null) {
  const isLight = bg1.l >= 58;
  const bg2 = {
    h: wrapHue(bg1.h + 24),
    s: clamp(bg1.s + (isLight ? 4 : -4), 8, 92),
    l: clamp(bg1.l + (isLight ? -10 : -8), 5, 95),
  };
  const header = {
    h: wrapHue(bg1.h + 6),
    s: clamp(bg1.s - 2, 6, 85),
    l: clamp(bg1.l + (isLight ? 8 : 11), 8, 97),
  };
  const border = {
    h: wrapHue(bg1.h + 12),
    s: clamp(bg1.s + (isLight ? -8 : 10), 10, 75),
    l: clamp(bg1.l + (isLight ? -28 : 29), 18, 86),
  };
  const primary1 = manualPrimary1 || {
    h: wrapHue(bg1.h + 162),
    s: clamp(Math.max(66, bg1.s + 24), 56, 92),
    l: isLight ? 46 : 60,
  };
  const primary2 = {
    h: wrapHue(primary1.h + 52),
    s: clamp(Math.max(58, primary1.s - 4), 48, 92),
    l: isLight ? 50 : 62,
  };
  const bright = {
    h: wrapHue(primary1.h - 8),
    s: isLight ? 35 : 32,
    l: 93,
  };
  const dark = {
    h: wrapHue(bg1.h - 4),
    s: clamp(bg1.s + 8, 12, 65),
    l: 10,
  };
  return { bg1: { ...bg1 }, bg2, header, border, primary1, primary2, bright, dark };
}

function makeDefaultState() {
  const slots = {};
  for (const s of SLOTS) {
    slots[s.id] = {
      mode: s.isAnchor ? 'manual' : 'auto',
      h: DEFAULT_ANCHOR.h,
      s: DEFAULT_ANCHOR.s,
      l: DEFAULT_ANCHOR.l,
    };
  }
  return { activeId: 'bg1', slots };
}

function isValidHsl(obj) {
  return (
    obj &&
    typeof obj === 'object' &&
    Number.isFinite(obj.h) &&
    Number.isFinite(obj.s) &&
    Number.isFinite(obj.l)
  );
}

function sanitizeState(raw) {
  const base = makeDefaultState();
  if (!raw || typeof raw !== 'object') return base;
  if (typeof raw.activeId === 'string' && SLOTS.some((s) => s.id === raw.activeId)) {
    base.activeId = raw.activeId;
  }
  if (raw.slots && typeof raw.slots === 'object') {
    for (const s of SLOTS) {
      const entry = raw.slots[s.id];
      if (!entry || !isValidHsl(entry)) continue;
      base.slots[s.id] = {
        mode: s.isAnchor ? 'manual' : (entry.mode === 'manual' ? 'manual' : 'auto'),
        h: wrapHue(entry.h),
        s: clamp(entry.s, 0, 100),
        l: clamp(entry.l, 0, 100),
      };
    }
  }
  return base;
}

function copyTextWithStatus(text, onResult) {
  // Try synchronous execCommand first so user activation is never lost across WebViews
  try {
    if (typeof document !== 'undefined' && typeof document.createElement === 'function' && document.body) {
      const ta = document.createElement('textarea');
      ta.value = text;
      ta.setAttribute('readonly', '');
      ta.contentEditable = 'true';
      ta.style.position = 'fixed';
      ta.style.top = '0';
      ta.style.left = '-9999px';
      ta.style.opacity = '0';
      ta.style.fontSize = '16px';
      document.body.appendChild(ta);
      ta.focus();
      ta.select();
      if (typeof ta.setSelectionRange === 'function') {
        ta.setSelectionRange(0, text.length);
      }
      const ok = typeof document.execCommand === 'function' ? document.execCommand('copy') : false;
      ta.remove();
      if (ok) {
        onResult(true);
        return;
      }
    }
  } catch (_) {}

  try {
    if (typeof navigator !== 'undefined' && navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
      navigator.clipboard.writeText(text).then(
        () => onResult(true),
        () => onResult(false)
      );
      return;
    }
  } catch (_) {}

  onResult(false);
}

function drawSafeText(ctx, text, x, y, color, font, align = 'left', baseline = 'middle', shadow = true) {
  ctx.save();
  ctx.font = font;
  ctx.textAlign = align;
  ctx.textBaseline = baseline;
  if (shadow) {
    const isLightText = color === '#f8fafc' || color === '#ffffff';
    ctx.shadowColor = isLightText ? 'rgba(0, 0, 0, 0.55)' : 'rgba(255, 255, 255, 0.45)';
    ctx.shadowBlur = 4;
    ctx.shadowOffsetY = 1;
  }
  ctx.fillStyle = color;
  ctx.fillText(text, x, y);
  ctx.restore();
}

export class ColorsApp {
  constructor(fw) {
    this.fw = fw;
    this.state = makeDefaultState();
    this.resolved = {};
    this.dragSlider = null; // { pointerId, channel: 'h'|'s'|'l' }
    this.copyTimer = 0;
    this.copyStatus = 'idle'; // 'idle' | 'copied' | 'blocked'
    this.saveTimer = 0;
    this.saveDirty = false;
    this.saveStatus = fw.demo ? '—' : 'Ready';
    this.lastHudKey = '';

    // Demo interpolation state
    this.demoFromIdx = 0;
    this.demoToIdx = 1;
    this.demoProgress = 0;
    this.demoHold = 0;
    this.demoHoldDur = 1.6;
    this.demoSlideDur = 1.2;

    // Precomputed hit regions (logical 800x800)
    this.slotRects = this.buildSlotRects();
    this.sliderRects = this.buildSliderRects();
    this.btnRects = this.buildButtonRects();

    if (!fw.demo && fw.storage) {
      const loaded = fw.storage.load(null);
      if (loaded) {
        this.state = sanitizeState(loaded);
        this.saveStatus = 'Loaded';
      }
    }
    this.recompute();

    fw.hud.innerHTML = `
      <div class="fw-meta">
        <div class="fw-stat">
          <span class="fw-label">Active</span>
          <span class="fw-value"><span class="fw-swatch" data-swatch></span><span data-active>—</span></span>
        </div>
        <div class="fw-stat">
          <span class="fw-label">Hex</span>
          <span class="fw-value" data-hex>—</span>
        </div>
        <div class="fw-stat">
          <span class="fw-label">Manual</span>
          <span class="fw-value" data-manual>—</span>
        </div>
        <div class="fw-stat">
          <span class="fw-label">Storage</span>
          <span class="fw-value" data-save>—</span>
        </div>
        <button type="button" class="fw-close" data-copy style="width:auto;padding:0 10px;font-size:12px;font-weight:600;">Copy CSS</button>
      </div>
    `;
    this.swatchEl = fw.hud.querySelector('[data-swatch]');
    this.activeEl = fw.hud.querySelector('[data-active]');
    this.hexEl = fw.hud.querySelector('[data-hex]');
    this.manualEl = fw.hud.querySelector('[data-manual]');
    this.saveEl = fw.hud.querySelector('[data-save]');
    this.copyBtn = fw.hud.querySelector('[data-copy]');
    if (this.copyBtn && typeof this.copyBtn.addEventListener === 'function') {
      this.copyBtn.addEventListener('click', () => this.triggerCopy());
    }
    this.updateHud();

    this.initialScreen = 'play';
    this.screens = {
      play: (dt, time, fingers) => this.drawPlay(dt, fingers),
      demo: {
        enter: () => this.resetDemo(),
        draw: (dt) => this.drawDemo(dt),
      },
    };
  }

  buildSlotRects() {
    const rects = {};
    const innerPad = 14;
    const cols = 2;
    const rows = 4;
    const gapX = 10;
    const gapY = 10;
    const headerH = 34;
    const availW = Q3.w - innerPad * 2 - gapX * (cols - 1);
    const availH = Q3.h - innerPad * 2 - headerH - gapY * (rows - 1);
    const cellW = availW / cols;
    const cellH = availH / rows;

    SLOTS.forEach((slot, i) => {
      const col = i % cols;
      const row = Math.floor(i / cols);
      rects[slot.id] = {
        x: Q3.x + innerPad + col * (cellW + gapX),
        y: Q3.y + innerPad + headerH + row * (cellH + gapY),
        w: cellW,
        h: cellH,
      };
    });
    return rects;
  }

  buildSliderRects() {
    const innerPad = 16;
    const x = Q4.x + innerPad + 28;
    const w = Q4.w - innerPad * 2 - 28;
    const h = 44;
    const startY = Q4.y + 84;
    const stepY = 66;
    return {
      h: { x, y: startY, w, h, label: 'H', max: 360 },
      s: { x, y: startY + stepY, w, h, label: 'S', max: 100 },
      l: { x, y: startY + stepY * 2, w, h, label: 'L', max: 100 },
    };
  }

  buildButtonRects() {
    const innerPad = 16;
    const gap = 10;
    const y = Q4.y + Q4.h - innerPad - 46;
    const h = 46;
    const w = (Q4.w - innerPad * 2 - gap * 2) / 3;
    return {
      auto: { x: Q4.x + innerPad, y, w, h, label: 'Auto' },
      shuffle: { x: Q4.x + innerPad + w + gap, y, w, h, label: 'Shuffle' },
      reset: { x: Q4.x + innerPad + (w + gap) * 2, y, w, h, label: 'Reset' },
    };
  }

  recompute() {
    const bg1 = this.state.slots.bg1;
    const manualPri1 = this.state.slots.primary1.mode === 'manual' ? this.state.slots.primary1 : null;
    const derived = derivePalette(bg1, manualPri1);
    const out = {};
    for (const s of SLOTS) {
      const entry = this.state.slots[s.id];
      const hsl = entry.mode === 'manual' ? { h: entry.h, s: entry.s, l: entry.l } : derived[s.id];
      const rgb = hslToRgb(hsl.h, hsl.s, hsl.l);
      out[s.id] = { hsl, rgb, hex: rgbToHex(rgb), mode: entry.mode };
    }
    this.resolved = out;
  }

  scheduleSave(immediate = false) {
    if (this.fw.demo || !this.fw.storage) return;
    this.saveDirty = true;
    this.saveTimer = immediate ? 0 : 0.25;
    if (immediate) this.flushSave();
  }

  flushSave() {
    if (this.fw.demo || !this.fw.storage || !this.saveDirty) return;
    this.saveDirty = false;
    this.saveTimer = 0;
    const payload = {
      activeId: this.state.activeId,
      slots: {},
    };
    for (const s of SLOTS) {
      const e = this.state.slots[s.id];
      payload.slots[s.id] = {
        mode: e.mode,
        h: Math.round(e.h * 10) / 10,
        s: Math.round(e.s * 10) / 10,
        l: Math.round(e.l * 10) / 10,
      };
    }
    this.saveStatus = this.fw.storage.save(payload) ? 'Saved' : 'Blocked';
  }

  getCssExport() {
    const lines = [':root {'];
    for (const s of SLOTS) {
      lines.push(`  ${s.css}: ${this.resolved[s.id].hex};`);
    }
    lines.push('}');
    return lines.join('\n');
  }

  getManualCount() {
    let n = 0;
    for (const s of SLOTS) {
      if (this.state.slots[s.id].mode === 'manual') n += 1;
    }
    return n;
  }

  setChannelFromX(channel, x) {
    const rect = this.sliderRects[channel];
    const t = clamp((x - rect.x) / rect.w, 0, 1);
    const id = this.state.activeId;
    const slotMeta = SLOTS.find((s) => s.id === id);
    const cur = this.resolved[id].hsl;
    const next = {
      mode: 'manual',
      h: cur.h,
      s: cur.s,
      l: cur.l,
    };
    next[channel] = t * rect.max;
    if (slotMeta && slotMeta.isAnchor) next.mode = 'manual';
    this.state.slots[id] = next;
    this.recompute();
    this.scheduleSave(false);
  }

  resetActiveToAuto() {
    const id = this.state.activeId;
    const slotMeta = SLOTS.find((s) => s.id === id);
    if (!slotMeta || slotMeta.isAnchor) return;
    if (this.state.slots[id].mode === 'auto') return;
    this.state.slots[id].mode = 'auto';
    this.recompute();
    this.scheduleSave(true);
  }

  shuffleAnchor() {
    const h = Math.round(Math.random() * 360);
    const lightTheme = Math.random() < 0.25;
    const s = lightTheme ? Math.round(28 + Math.random() * 30) : Math.round(28 + Math.random() * 34);
    const l = lightTheme ? Math.round(84 + Math.random() * 10) : Math.round(14 + Math.random() * 18);
    this.state.slots.bg1 = { mode: 'manual', h, s, l };
    this.recompute();
    this.scheduleSave(true);
  }

  resetAll() {
    this.state = makeDefaultState();
    this.recompute();
    this.scheduleSave(true);
  }

  handleInput(fingers) {
    if (this.dragSlider) {
      const activeTouch = fingers.touches.find((t) => t.pointerId === this.dragSlider.pointerId);
      if (activeTouch) {
        this.setChannelFromX(this.dragSlider.channel, activeTouch.x);
      } else {
        this.dragSlider = null;
        this.flushSave();
      }
    }

    for (const t of fingers.touches) {
      if (!t.down) continue;

      // Sliders (lower-right)
      let hitSlider = false;
      for (const ch of ['h', 's', 'l']) {
        const r = this.sliderRects[ch];
        const expanded = { x: r.x - 10, y: r.y - 8, w: r.w + 20, h: r.h + 16 };
        if (hitTest(expanded, t.x, t.y)) {
          this.dragSlider = { pointerId: t.pointerId, channel: ch };
          this.setChannelFromX(ch, t.x);
          hitSlider = true;
          break;
        }
      }
      if (hitSlider) continue;

      // Action buttons (lower-right)
      if (hitTest(this.btnRects.auto, t.x, t.y)) {
        this.resetActiveToAuto();
        continue;
      }
      if (hitTest(this.btnRects.shuffle, t.x, t.y)) {
        this.shuffleAnchor();
        continue;
      }
      if (hitTest(this.btnRects.reset, t.x, t.y)) {
        this.resetAll();
        continue;
      }

      // Slot selector (lower-left)
      let pickedSlot = false;
      for (const s of SLOTS) {
        if (hitTest(this.slotRects[s.id], t.x, t.y)) {
          this.state.activeId = s.id;
          this.scheduleSave(true);
          pickedSlot = true;
          break;
        }
      }
      if (pickedSlot) continue;

    }
  }

  triggerCopy() {
    copyTextWithStatus(this.getCssExport(), (ok) => {
      this.copyStatus = ok ? 'copied' : 'blocked';
      this.copyTimer = 1.8;
      this.updateHud();
    });
  }

  onPointerUp(x, y) {
    if (this.fw.screen !== 'play' || this.dragSlider) return;
    if (hitTest(Q2, x, y)) {
      this.triggerCopy();
    }
  }

  updateHud() {
    const id = this.state.activeId;
    const meta = SLOTS.find((s) => s.id === id);
    const info = this.resolved[id];
    const manualCount = this.getManualCount();
    const key = `${id}|${info.hex}|${info.mode}|${manualCount}|${this.saveStatus}|${this.copyStatus}`;
    if (key === this.lastHudKey) return;
    this.lastHudKey = key;

    if (this.swatchEl) this.swatchEl.style.background = info.hex;
    if (this.activeEl) this.activeEl.textContent = `${meta.label} (${info.mode === 'manual' ? 'M' : 'A'})`;
    if (this.hexEl) this.hexEl.textContent = info.hex;
    if (this.manualEl) this.manualEl.textContent = `${manualCount}/${SLOTS.length}`;
    if (this.saveEl) this.saveEl.textContent = this.saveStatus;
    if (this.copyBtn) {
      this.copyBtn.textContent = this.copyStatus === 'copied'
        ? 'Copied!'
        : this.copyStatus === 'blocked'
          ? 'Blocked'
          : 'Copy CSS';
    }
  }

  resetDemo() {
    this.demoFromIdx = Math.floor(Math.random() * DEMO_PRESETS.length);
    this.demoToIdx = (this.demoFromIdx + 1 + Math.floor(Math.random() * (DEMO_PRESETS.length - 1))) % DEMO_PRESETS.length;
    this.demoProgress = 0;
    this.demoHold = 0;
    this.demoHoldDur = 1.3 + Math.random() * 0.9;
    this.demoSlideDur = 0.9 + Math.random() * 0.6;
    this.applyDemoBlend(0);
  }

  applyDemoBlend(t) {
    const ease = t * t * (3 - 2 * t);
    const from = DEMO_PRESETS[this.demoFromIdx];
    const to = DEMO_PRESETS[this.demoToIdx];
    const bg1 = lerpHsl(from.bg1, to.bg1, ease);
    this.state.slots.bg1 = { mode: 'manual', ...bg1 };

    const fromP1 = from.primary1 || derivePalette(from.bg1).primary1;
    const toP1 = to.primary1 || derivePalette(to.bg1).primary1;
    if (from.primary1 || to.primary1) {
      this.state.slots.primary1 = { mode: 'manual', ...lerpHsl(fromP1, toP1, ease) };
    } else {
      this.state.slots.primary1.mode = 'auto';
    }
    this.state.activeId = ease < 0.5 ? 'bg1' : 'primary1';
    this.recompute();
  }

  drawPlay(dt, fingers) {
    this.handleInput(fingers);
    if (this.copyTimer > 0) {
      this.copyTimer = Math.max(0, this.copyTimer - dt);
      if (this.copyTimer === 0) this.copyStatus = 'idle';
    }
    if (this.saveDirty) {
      this.saveTimer -= dt;
      if (this.saveTimer <= 0) this.flushSave();
    }
    this.updateHud();
    this.renderBoard();
  }

  drawDemo(dt) {
    if (this.demoHold < this.demoHoldDur) {
      this.demoHold += dt;
    } else {
      this.demoProgress += dt / this.demoSlideDur;
      if (this.demoProgress >= 1) {
        this.demoFromIdx = this.demoToIdx;
        this.demoToIdx = (this.demoToIdx + 1 + Math.floor(Math.random() * (DEMO_PRESETS.length - 1))) % DEMO_PRESETS.length;
        this.demoProgress = 0;
        this.demoHold = 0;
        this.demoHoldDur = 1.3 + Math.random() * 0.9;
        this.demoSlideDur = 0.9 + Math.random() * 0.6;
        this.applyDemoBlend(0);
      } else {
        this.applyDemoBlend(this.demoProgress);
      }
    }
    this.renderBoard();
  }

  renderBoard() {
    const { ctx } = this.fw;
    const p = this.resolved;

    // Live full-square background gradient + subtle rounded outer frame
    const bgGrad = ctx.createLinearGradient(0, 0, 800, 800);
    bgGrad.addColorStop(0, p.bg1.hex);
    bgGrad.addColorStop(1, p.bg2.hex);
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, 800, 800);

    // Subtle divider cross
    ctx.strokeStyle = p.border.hex;
    ctx.lineWidth = 2;
    ctx.globalAlpha = 0.35;
    ctx.beginPath();
    ctx.moveTo(400, 12);
    ctx.lineTo(400, 788);
    ctx.moveTo(12, 400);
    ctx.lineTo(788, 400);
    ctx.stroke();
    ctx.globalAlpha = 1;

    this.drawPreviewQuad(ctx, p);
    this.drawHexQuad(ctx, p);
    this.drawSlotsQuad(ctx, p);
    this.drawPickerQuad(ctx, p);
  }

  drawPreviewQuad(ctx, p) {
    // Outer miniature Web Games window
    ctx.save();
    roundRect(ctx, Q1.x, Q1.y, Q1.w, Q1.h, 22);
    const g = ctx.createLinearGradient(Q1.x, Q1.y, Q1.x + Q1.w, Q1.y + Q1.h);
    g.addColorStop(0, p.bg1.hex);
    g.addColorStop(1, p.bg2.hex);
    ctx.fillStyle = g;
    ctx.fill();
    ctx.clip();

    // Header bar
    const hh = 60;
    ctx.fillStyle = p.header.hex;
    ctx.fillRect(Q1.x, Q1.y, Q1.w, hh);
    ctx.strokeStyle = p.border.hex;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(Q1.x, Q1.y + hh);
    ctx.lineTo(Q1.x + Q1.w, Q1.y + hh);
    ctx.stroke();

    const headerInk = contrastInk(p.header.rgb);
    drawSafeText(ctx, 'Web Games', Q1.x + 20, Q1.y + hh / 2 + 1, headerInk, '700 22px system-ui, -apple-system, sans-serif');

    // Tiny accent dots in header
    ctx.fillStyle = p.primary1.hex;
    ctx.beginPath(); ctx.arc(Q1.x + Q1.w - 50, Q1.y + hh / 2, 9, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = p.primary2.hex;
    ctx.beginPath(); ctx.arc(Q1.x + Q1.w - 26, Q1.y + hh / 2, 9, 0, Math.PI * 2); ctx.fill();

    // Mini 3x2 tile grid
    const gx = Q1.x + 22;
    const gy = Q1.y + hh + 24;
    const gw = Q1.w - 44;
    const tileGap = 14;
    const tileSize = (gw - tileGap * 2) / 3;
    const tileTitles = ['Othello', 'Life', 'TTT', 'Colors', 'Touch', 'Paint'];

    for (let i = 0; i < 6; i++) {
      const col = i % 3;
      const row = Math.floor(i / 3);
      const tx = gx + col * (tileSize + tileGap);
      const ty = gy + row * (tileSize + tileGap);

      roundRect(ctx, tx, ty, tileSize, tileSize, 14);
      ctx.fillStyle = i % 2 === 0 ? p.dark.hex : p.header.hex;
      ctx.fill();
      ctx.lineWidth = 4;
      ctx.strokeStyle = p.border.hex;
      ctx.stroke();

      // Simple playful mini emblem per tile
      const cx = tx + tileSize / 2;
      const cy = ty + tileSize / 2 - 8;
      if (i === 0) {
        ctx.fillStyle = p.primary1.hex;
        ctx.beginPath(); ctx.arc(cx - 10, cy, 10, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = p.bright.hex;
        ctx.beginPath(); ctx.arc(cx + 10, cy, 10, 0, Math.PI * 2); ctx.fill();
      } else if (i === 1) {
        ctx.fillStyle = p.primary2.hex;
        for (const [ox, oy] of [[-12, -10], [0, -10], [12, 0], [-12, 10], [0, 10]]) {
          ctx.fillRect(cx + ox - 4, cy + oy - 4, 8, 8);
        }
      } else if (i === 2) {
        ctx.strokeStyle = p.primary1.hex;
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.moveTo(cx - 16, cy - 10); ctx.lineTo(cx - 2, cy + 4);
        ctx.moveTo(cx - 2, cy - 10); ctx.lineTo(cx - 16, cy + 4);
        ctx.stroke();
        ctx.strokeStyle = p.primary2.hex;
        ctx.beginPath(); ctx.arc(cx + 12, cy - 3, 8, 0, Math.PI * 2); ctx.stroke();
      } else if (i === 3) {
        const cols = [p.primary1.hex, p.primary2.hex, p.bright.hex, p.border.hex];
        for (let k = 0; k < 4; k++) {
          ctx.fillStyle = cols[k];
          ctx.fillRect(cx - 14 + (k % 2) * 15, cy - 12 + Math.floor(k / 2) * 15, 13, 13);
        }
      } else if (i === 4) {
        ctx.strokeStyle = p.bright.hex;
        ctx.lineWidth = 3;
        ctx.beginPath(); ctx.arc(cx, cy, 14, 0, Math.PI * 2); ctx.stroke();
        ctx.fillStyle = p.primary1.hex;
        ctx.beginPath(); ctx.arc(cx, cy, 6, 0, Math.PI * 2); ctx.fill();
      } else {
        ctx.strokeStyle = p.primary2.hex;
        ctx.lineWidth = 5;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(cx - 16, cy + 6);
        ctx.quadraticCurveTo(cx, cy - 18, cx + 16, cy + 4);
        ctx.stroke();
      }

      const tileInk = contrastInk(i % 2 === 0 ? p.dark.rgb : p.header.rgb);
      drawSafeText(ctx, tileTitles[i], cx, ty + tileSize - 15, tileInk, '600 12px system-ui, sans-serif', 'center');
    }

    // Bottom palette swatch bar showing Bright / Dark / Pri 1 / Pri 2
    const stripY = Q1.y + Q1.h - 46;
    const stripW = (Q1.w - 44 - 18) / 4;
    const stripItems = [
      { label: 'Pri 1', info: p.primary1 },
      { label: 'Pri 2', info: p.primary2 },
      { label: 'Bright', info: p.bright },
      { label: 'Dark', info: p.dark },
    ];
    stripItems.forEach((item, idx) => {
      const sx = Q1.x + 22 + idx * (stripW + 6);
      roundRect(ctx, sx, stripY, stripW, 28, 8);
      ctx.fillStyle = item.info.hex;
      ctx.fill();
      ctx.lineWidth = 1.5;
      ctx.strokeStyle = p.border.hex;
      ctx.stroke();
      drawSafeText(ctx, item.label, sx + stripW / 2, stripY + 14, contrastInk(item.info.rgb), '700 11px system-ui, sans-serif', 'center');
    });

    ctx.restore();

    // Crisp outer border matching the previewed menu frame
    roundRect(ctx, Q1.x, Q1.y, Q1.w, Q1.h, 22);
    ctx.lineWidth = 6;
    ctx.strokeStyle = p.border.hex;
    ctx.stroke();
  }

  drawHexQuad(ctx, p) {
    roundRect(ctx, Q2.x, Q2.y, Q2.w, Q2.h, 22);
    ctx.fillStyle = p.dark.hex;
    ctx.fill();
    ctx.lineWidth = 3;
    ctx.strokeStyle = p.border.hex;
    ctx.stroke();

    const headerInk = contrastInk(p.dark.rgb);
    drawSafeText(ctx, 'HEX VALUES', Q2.x + 20, Q2.y + 30, headerInk, '700 16px system-ui, sans-serif');

    // Copy pill
    const copied = this.copyStatus === 'copied' && this.copyTimer > 0;
    const blocked = this.copyStatus === 'blocked' && this.copyTimer > 0;
    const pillLabel = copied ? 'Copied!' : blocked ? 'Blocked' : 'Tap to copy';
    const pillW = copied || blocked ? 92 : 108;
    const pillX = Q2.x + Q2.w - 18 - pillW;
    const pillY = Q2.y + 16;
    roundRect(ctx, pillX, pillY, pillW, 28, 14);
    ctx.fillStyle = copied ? p.primary1.hex : blocked ? p.primary2.hex : p.header.hex;
    ctx.fill();
    const pillInk = contrastInk(copied ? p.primary1.rgb : blocked ? p.primary2.rgb : p.header.rgb);
    drawSafeText(ctx, pillLabel, pillX + pillW / 2, pillY + 14, pillInk, '700 12px system-ui, sans-serif', 'center', 'middle', false);

    // Hex list
    const startY = Q2.y + 62;
    const rowH = 37;
    SLOTS.forEach((s, i) => {
      const info = p[s.id];
      const ry = startY + i * rowH;
      const isSelected = this.state.activeId === s.id;
      if (isSelected) {
        roundRect(ctx, Q2.x + 12, ry - 2, Q2.w - 24, rowH - 2, 10);
        ctx.fillStyle = p.header.hex;
        ctx.globalAlpha = 0.28;
        ctx.fill();
        ctx.globalAlpha = 1;
      }

      roundRect(ctx, Q2.x + 20, ry + 5, 24, 24, 7);
      ctx.fillStyle = info.hex;
      ctx.fill();
      ctx.lineWidth = 1.5;
      ctx.strokeStyle = p.border.hex;
      ctx.stroke();

      drawSafeText(ctx, s.label, Q2.x + 56, ry + 17, p.bright.hex, '600 16px system-ui, sans-serif', 'left', 'middle', false);
      drawSafeText(ctx, info.hex, Q2.x + Q2.w - 58, ry + 17, p.bright.hex, '600 17px ui-monospace, SFMono-Regular, Menlo, monospace', 'right', 'middle', false);

      // Tiny A/M badge
      const isManual = info.mode === 'manual';
      roundRect(ctx, Q2.x + Q2.w - 46, ry + 7, 26, 20, 6);
      ctx.fillStyle = isManual ? p.primary1.hex : p.header.hex;
      ctx.fill();
      const bInk = contrastInk(isManual ? p.primary1.rgb : p.header.rgb);
      drawSafeText(ctx, isManual ? 'M' : 'A', Q2.x + Q2.w - 33, ry + 17, bInk, '700 12px system-ui, sans-serif', 'center', 'middle', false);
    });
  }

  drawSlotsQuad(ctx, p) {
    roundRect(ctx, Q3.x, Q3.y, Q3.w, Q3.h, 22);
    ctx.fillStyle = p.header.hex;
    ctx.fill();
    ctx.lineWidth = 3;
    ctx.strokeStyle = p.border.hex;
    ctx.stroke();

    const titleInk = contrastInk(p.header.rgb);
    drawSafeText(ctx, 'PALETTE SLOTS', Q3.x + 18, Q3.y + 28, titleInk, '700 15px system-ui, sans-serif');

    for (const s of SLOTS) {
      const r = this.slotRects[s.id];
      const info = p[s.id];
      const selected = this.state.activeId === s.id;
      const ink = contrastInk(info.rgb);

      roundRect(ctx, r.x, r.y, r.w, r.h, 14);
      ctx.fillStyle = info.hex;
      ctx.fill();

      if (selected) {
        ctx.lineWidth = 6;
        ctx.strokeStyle = p.dark.hex;
        ctx.stroke();
        ctx.lineWidth = 3;
        ctx.strokeStyle = p.bright.hex;
        ctx.stroke();
      } else {
        ctx.lineWidth = 2;
        ctx.strokeStyle = p.border.hex;
        ctx.stroke();
      }

      drawSafeText(ctx, s.label, r.x + 14, r.y + r.h / 2 - 11, ink, '700 18px system-ui, sans-serif');
      drawSafeText(ctx, info.hex, r.x + 14, r.y + r.h / 2 + 14, ink, '600 14px ui-monospace, SFMono-Regular, Menlo, monospace');

      // Badge
      const tag = s.isAnchor ? '★' : (info.mode === 'manual' ? 'M' : 'A');
      drawSafeText(ctx, tag, r.x + r.w - 16, r.y + 18, ink, '700 14px system-ui, sans-serif', 'center');
    }
  }

  drawPickerQuad(ctx, p) {
    roundRect(ctx, Q4.x, Q4.y, Q4.w, Q4.h, 22);
    ctx.fillStyle = p.header.hex;
    ctx.fill();
    ctx.lineWidth = 3;
    ctx.strokeStyle = p.border.hex;
    ctx.stroke();

    const id = this.state.activeId;
    const meta = SLOTS.find((s) => s.id === id);
    const active = p[id];
    const titleInk = contrastInk(p.header.rgb);

    // Header row: active swatch + label + hex + mode pill
    roundRect(ctx, Q4.x + 16, Q4.y + 18, 42, 42, 12);
    ctx.fillStyle = active.hex;
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = p.border.hex;
    ctx.stroke();

    drawSafeText(ctx, meta.label, Q4.x + 70, Q4.y + 30, titleInk, '700 20px system-ui, sans-serif');
    drawSafeText(ctx, active.hex, Q4.x + 70, Q4.y + 52, titleInk, '600 15px ui-monospace, SFMono-Regular, Menlo, monospace');

    const statusLabel = meta.isAnchor ? 'ANCHOR' : (active.mode === 'manual' ? 'MANUAL' : 'AUTO');
    const isManual = active.mode === 'manual';
    const badgeW = 86;
    const badgeX = Q4.x + Q4.w - 16 - badgeW;
    roundRect(ctx, badgeX, Q4.y + 25, badgeW, 28, 14);
    ctx.fillStyle = isManual ? p.primary1.hex : p.dark.hex;
    ctx.fill();
    drawSafeText(ctx, statusLabel, badgeX + badgeW / 2, Q4.y + 39, contrastInk(isManual ? p.primary1.rgb : p.dark.rgb), '700 12px system-ui, sans-serif', 'center', 'middle', false);

    // HSL bars
    const cur = active.hsl;
    for (const ch of ['h', 's', 'l']) {
      const r = this.sliderRects[ch];
      const val = ch === 'h' ? cur.h : ch === 's' ? cur.s : cur.l;
      drawSafeText(ctx, r.label, Q4.x + 26, r.y + r.h / 2, titleInk, '700 18px system-ui, sans-serif', 'center');

      ctx.save();
      roundRect(ctx, r.x, r.y, r.w, r.h, 12);
      const grad = ctx.createLinearGradient(r.x, r.y, r.x + r.w, r.y);
      if (ch === 'h') {
        for (let i = 0; i <= 6; i++) {
          grad.addColorStop(i / 6, hslToHex({ h: i * 60, s: 82, l: 55 }));
        }
      } else if (ch === 's') {
        grad.addColorStop(0, hslToHex({ h: cur.h, s: 0, l: cur.l }));
        grad.addColorStop(1, hslToHex({ h: cur.h, s: 100, l: cur.l }));
      } else {
        grad.addColorStop(0, hslToHex({ h: cur.h, s: cur.s, l: 4 }));
        grad.addColorStop(0.5, hslToHex({ h: cur.h, s: cur.s, l: 50 }));
        grad.addColorStop(1, hslToHex({ h: cur.h, s: cur.s, l: 96 }));
      }
      ctx.fillStyle = grad;
      ctx.fill();
      ctx.lineWidth = 2;
      ctx.strokeStyle = p.border.hex;
      ctx.stroke();
      ctx.restore();

      // Thumb marker
      const frac = clamp(val / r.max, 0, 1);
      const kx = r.x + frac * r.w;
      roundRect(ctx, kx - 9, r.y - 5, 18, r.h + 10, 9);
      ctx.fillStyle = active.hex;
      ctx.fill();
      ctx.lineWidth = 4;
      ctx.strokeStyle = p.dark.hex;
      ctx.stroke();
      ctx.lineWidth = 2;
      ctx.strokeStyle = p.bright.hex;
      ctx.stroke();
    }

    // Bottom buttons: Auto / Shuffle / Reset
    const canAuto = !meta.isAnchor && active.mode === 'manual';
    const defs = [
      { key: 'auto', enabled: canAuto, fill: canAuto ? p.primary1 : p.dark },
      { key: 'shuffle', enabled: true, fill: p.primary2 },
      { key: 'reset', enabled: true, fill: p.dark },
    ];
    for (const d of defs) {
      const r = this.btnRects[d.key];
      ctx.save();
      if (!d.enabled) ctx.globalAlpha = 0.35;
      roundRect(ctx, r.x, r.y, r.w, r.h, 12);
      ctx.fillStyle = d.fill.hex;
      ctx.fill();
      ctx.lineWidth = 2;
      ctx.strokeStyle = p.border.hex;
      ctx.stroke();
      drawSafeText(ctx, r.label, r.x + r.w / 2, r.y + r.h / 2, contrastInk(d.fill.rgb), '700 15px system-ui, sans-serif', 'center', 'middle', false);
      ctx.restore();
    }
  }

  destroy() {
    this.flushSave();
  }
}

export const APP_OPTIONS = {
  title: 'Colors',
  backUrl: '../',
  storageKey: 'colors',
};
