import { roundRect, hitTest } from '../core/ui.js';

const SLOTS = [
  { id: 'primary1', label: 'Primary', css: '--primary' },
  { id: 'primary2', label: 'Secondary', css: '--secondary' },
  { id: 'header', label: 'Header', css: '--header' },
  { id: 'border', label: 'Border', css: '--border' },
  { id: 'bg1', label: 'Background', css: '--bg' },
  { id: 'bg2', label: 'Surface', css: '--surface' },
  { id: 'bright', label: 'Bright', css: '--bright' },
  { id: 'dark', label: 'Dark', css: '--dark' },
];

const MAX_UNDO = 50;

const DEMO_PRESETS = [
  { bg1: { h: 218, s: 41, l: 20 }, primary1: null },
  { bg1: { h: 16, s: 48, l: 24 }, primary1: { h: 42, s: 86, l: 60 } },
  { bg1: { h: 152, s: 36, l: 20 }, primary1: { h: 86, s: 72, l: 58 } },
  { bg1: { h: 38, s: 52, l: 88 }, primary1: { h: 14, s: 76, l: 54 } },
  { bg1: { h: 274, s: 36, l: 22 }, primary1: { h: 332, s: 78, l: 62 } },
  { bg1: { h: 194, s: 50, l: 22 }, primary1: { h: 46, s: 90, l: 58 } },
];

// Layout inside logical 800x800 canvas:
// Top half: upper-left 2x4 color capsules, upper-right live showcase
// Bottom half: left 20% vertical action buttons, right 80% giant HSL picker
const PAD = 8;
const GAP = 8;
const HALF_W = (800 - PAD * 2 - GAP) / 2;       // 388
const HALF_H = (800 - PAD * 2 - GAP) / 2;       // 388
const BOT_Y = PAD + HALF_H + GAP;               // 404
const BOT_USABLE = 800 - PAD * 2 - GAP;         // 776
const ACTIONS_W = Math.round(BOT_USABLE * 0.20); // 155
const PICKER_W = BOT_USABLE - ACTIONS_W;         // 621

const Q_LIST = { x: PAD, y: PAD, w: HALF_W, h: HALF_H };
const Q_PREVIEW = { x: PAD + HALF_W + GAP, y: PAD, w: HALF_W, h: HALF_H };
const Q_ACTIONS = { x: PAD, y: BOT_Y, w: ACTIONS_W, h: HALF_H };
const Q_PICKER = { x: PAD + ACTIONS_W + GAP, y: BOT_Y, w: PICKER_W, h: HALF_H };

const SAFE_LIGHT = '#f1f5f9';
const SAFE_DARK = '#111827';

function clamp(v, min, max) {
  return Math.max(min, Math.min(max, v));
}

function wrapHue(h) {
  const m = h % 360;
  return m < 0 ? m + 360 : m;
}

function lerpAngle(a, b, t) {
  const diff = ((b - a + 540) % 360) - 180;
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

function rgbToHsl(r, g, b, fallbackHue = 0) {
  const rn = clamp(r, 0, 255) / 255;
  const gn = clamp(g, 0, 255) / 255;
  const bn = clamp(b, 0, 255) / 255;
  const max = Math.max(rn, gn, bn);
  const min = Math.min(rn, gn, bn);
  const d = max - min;
  const l = (max + min) / 2;
  let h = fallbackHue;
  let s = 0;
  if (d > 0) {
    s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
    if (max === rn) {
      h = ((gn - bn) / d + (gn < bn ? 6 : 0)) * 60;
    } else if (max === gn) {
      h = ((bn - rn) / d + 2) * 60;
    } else {
      h = ((rn - gn) / d + 4) * 60;
    }
  }
  return {
    h: wrapHue(h),
    s: clamp(s * 100, 0, 100),
    l: clamp(l * 100, 0, 100),
  };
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

function isLightBg(rgb) {
  return relativeLuminance(rgb) > 0.42;
}

function contrastInk(rgb) {
  return isLightBg(rgb) ? SAFE_DARK : SAFE_LIGHT;
}

function safeBorder(rgb, strong = false) {
  if (isLightBg(rgb)) {
    return strong ? 'rgba(17, 24, 39, 0.55)' : 'rgba(17, 24, 39, 0.28)';
  }
  return strong ? 'rgba(241, 245, 249, 0.65)' : 'rgba(241, 245, 249, 0.30)';
}

function contrastRatio(rgbA, rgbB) {
  const la = relativeLuminance(rgbA);
  const lb = relativeLuminance(rgbB);
  return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05);
}

function paletteInk(bgRgb, p) {
  return contrastRatio(bgRgb, p.bright.rgb) >= contrastRatio(bgRgb, p.dark.rgb)
    ? p.bright.hex
    : p.dark.hex;
}

const HARMONIES = [
  { name: 'complementary', offset: 180, step: 150 },
  { name: 'split', offset: 150, step: 60 },
  { name: 'triadic', offset: 120, step: 120 },
  { name: 'analogous', offset: 160, step: 38 },
];

const DEFAULT_SEED = {
  baseHue: 218,
  isLight: false,
  bgSat: 41,
  bgLight: 20,
  bgShift: 24,
  headerStep: 11,
  borderStep: 29,
  harmonyIdx: 0,
  p2Dir: 1,
  priSat: 72,
};

function makeRandomSeed() {
  const isLight = Math.random() < 0.28;
  return {
    baseHue: Math.floor(Math.random() * 360),
    isLight,
    bgSat: isLight ? Math.round(24 + Math.random() * 30) : Math.round(26 + Math.random() * 34),
    bgLight: isLight ? Math.round(82 + Math.random() * 11) : Math.round(13 + Math.random() * 16),
    bgShift: Math.round((Math.random() < 0.5 ? -1 : 1) * (16 + Math.random() * 16)),
    headerStep: Math.round(8 + Math.random() * 6),
    borderStep: Math.round(24 + Math.random() * 10),
    harmonyIdx: Math.floor(Math.random() * HARMONIES.length),
    p2Dir: Math.random() < 0.5 ? -1 : 1,
    priSat: Math.round(62 + Math.random() * 26),
  };
}

function sanitizeSeed(raw) {
  if (!raw || typeof raw !== 'object') return { ...DEFAULT_SEED };
  const num = (v, fb, lo, hi) => (Number.isFinite(v) ? clamp(v, lo, hi) : fb);
  return {
    baseHue: wrapHue(Number.isFinite(raw.baseHue) ? raw.baseHue : DEFAULT_SEED.baseHue),
    isLight: typeof raw.isLight === 'boolean' ? raw.isLight : DEFAULT_SEED.isLight,
    bgSat: num(raw.bgSat, DEFAULT_SEED.bgSat, 8, 90),
    bgLight: num(raw.bgLight, DEFAULT_SEED.bgLight, 6, 94),
    bgShift: num(raw.bgShift, DEFAULT_SEED.bgShift, -40, 40),
    headerStep: num(raw.headerStep, DEFAULT_SEED.headerStep, 4, 20),
    borderStep: num(raw.borderStep, DEFAULT_SEED.borderStep, 16, 40),
    harmonyIdx: Math.floor(num(raw.harmonyIdx, DEFAULT_SEED.harmonyIdx, 0, HARMONIES.length - 1)),
    p2Dir: raw.p2Dir === -1 ? -1 : 1,
    priSat: num(raw.priSat, DEFAULT_SEED.priSat, 48, 94),
  };
}

function seedsEqual(a, b) {
  return (
    Math.round(a.baseHue) === Math.round(b.baseHue) &&
    a.isLight === b.isLight &&
    Math.round(a.bgSat) === Math.round(b.bgSat) &&
    Math.round(a.bgLight) === Math.round(b.bgLight) &&
    Math.round(a.bgShift) === Math.round(b.bgShift) &&
    Math.round(a.headerStep) === Math.round(b.headerStep) &&
    Math.round(a.borderStep) === Math.round(b.borderStep) &&
    a.harmonyIdx === b.harmonyIdx &&
    a.p2Dir === b.p2Dir &&
    Math.round(a.priSat) === Math.round(b.priSat)
  );
}

// Deterministic one-pass solver: zero circular loops.
// Any manual slot stays pinned while all auto slots adapt around manual slots + hidden seed.
function solvePalette(slots, seed) {
  const s = sanitizeSeed(seed);
  const harmony = HARMONIES[s.harmonyIdx];
  const isManual = (id) => slots[id] && slots[id].mode === 'manual';

  // 1. Base background & polarity from highest-priority manual surface (or seed)
  let baseBg;
  let isLight = s.isLight;
  if (isManual('bg1')) {
    baseBg = { ...slots.bg1 };
    isLight = baseBg.l >= 55;
  } else if (isManual('bg2')) {
    baseBg = {
      h: wrapHue(slots.bg2.h - s.bgShift),
      s: slots.bg2.s,
      l: clamp(slots.bg2.l + (slots.bg2.l >= 55 ? 9 : 8), 6, 94),
    };
    isLight = baseBg.l >= 55;
  } else if (isManual('header')) {
    const hMan = slots.header;
    isLight = hMan.l >= 58;
    baseBg = {
      h: wrapHue(hMan.h - (s.bgShift >= 0 ? 6 : -6)),
      s: clamp(hMan.s + 2, 8, 88),
      l: clamp(hMan.l + (isLight ? -8 : -s.headerStep), 6, 92),
    };
  } else if (isManual('border')) {
    const bMan = slots.border;
    isLight = bMan.l < 52;
    baseBg = {
      h: wrapHue(bMan.h - (s.bgShift >= 0 ? 12 : -12)),
      s: clamp(bMan.s + (isLight ? 6 : -6), 10, 75),
      l: isLight ? clamp(bMan.l + s.borderStep, 76, 93) : clamp(bMan.l - s.borderStep, 12, 32),
    };
  } else if (isManual('dark') && !isManual('bright')) {
    baseBg = {
      h: wrapHue(slots.dark.h + 4),
      s: clamp(Math.max(20, slots.dark.s), 16, 60),
      l: s.isLight ? s.bgLight : clamp(slots.dark.l + 10, 12, 28),
    };
  } else {
    baseBg = { h: s.baseHue, s: s.bgSat, l: s.bgLight };
    isLight = s.isLight;
  }

  const bgHue = baseBg.h;
  const bg1 = isManual('bg1') ? { ...slots.bg1 } : { ...baseBg };
  const bg2 = isManual('bg2')
    ? { ...slots.bg2 }
    : {
        h: wrapHue(bgHue + s.bgShift),
        s: clamp(baseBg.s + (isLight ? 4 : -4), 8, 92),
        l: clamp(baseBg.l + (isLight ? -10 : -8), 5, 95),
      };
  const header = isManual('header')
    ? { ...slots.header }
    : {
        h: wrapHue(bgHue + (s.bgShift >= 0 ? 6 : -6)),
        s: clamp(baseBg.s - 2, 6, 85),
        l: clamp(baseBg.l + (isLight ? 8 : s.headerStep), 8, 97),
      };
  const border = isManual('border')
    ? { ...slots.border }
    : {
        h: wrapHue(bgHue + (s.bgShift >= 0 ? 12 : -12)),
        s: clamp(baseBg.s + (isLight ? -8 : 10), 10, 78),
        l: clamp(baseBg.l + (isLight ? -s.borderStep : s.borderStep), 18, 86),
      };

  // 2. Accents spin around the wheel from manual accent, bright tint, or baseBg hue
  const p1Light = isLight ? 46 : 60;
  const p2Light = isLight ? 50 : 62;
  let primary1;
  let primary2;
  if (isManual('primary1') && isManual('primary2')) {
    primary1 = { ...slots.primary1 };
    primary2 = { ...slots.primary2 };
  } else if (isManual('primary1')) {
    primary1 = { ...slots.primary1 };
    primary2 = {
      h: wrapHue(primary1.h + harmony.step * s.p2Dir),
      s: clamp(Math.max(54, primary1.s - 4), 48, 92),
      l: p2Light,
    };
  } else if (isManual('primary2')) {
    primary2 = { ...slots.primary2 };
    primary1 = {
      h: wrapHue(primary2.h - harmony.step * s.p2Dir),
      s: clamp(Math.max(58, primary2.s + 4), 52, 92),
      l: p1Light,
    };
  } else {
    const p1Hue = isManual('bright')
      ? wrapHue(slots.bright.h + 8)
      : wrapHue(bgHue + harmony.offset * s.p2Dir);
    primary1 = {
      h: p1Hue,
      s: clamp(Math.max(s.priSat, baseBg.s + 22), 56, 92),
      l: p1Light,
    };
    primary2 = {
      h: wrapHue(p1Hue + harmony.step * s.p2Dir),
      s: clamp(Math.max(54, primary1.s - 6), 48, 92),
      l: p2Light,
    };
  }

  // 3. Ink endpoints subtly harmonized with accent & background hues
  const bright = isManual('bright')
    ? { ...slots.bright }
    : {
        h: wrapHue(primary1.h - 8),
        s: isLight ? 32 : 30,
        l: 93,
      };
  const dark = isManual('dark')
    ? { ...slots.dark }
    : {
        h: wrapHue(bgHue - 4),
        s: clamp(baseBg.s + 8, 12, 65),
        l: 10,
      };

  return { bg1, bg2, header, border, primary1, primary2, bright, dark };
}

function makeDefaultState(seed = DEFAULT_SEED) {
  const cleanSeed = sanitizeSeed(seed);
  const slots = {};
  for (const s of SLOTS) {
    slots[s.id] = {
      mode: 'auto',
      h: cleanSeed.baseHue,
      s: cleanSeed.bgSat,
      l: cleanSeed.bgLight,
    };
  }
  return { activeId: 'primary1', seed: cleanSeed, slots };
}

function snapshotState(state) {
  const slots = {};
  for (const s of SLOTS) {
    const e = state.slots[s.id];
    slots[s.id] = {
      mode: e.mode === 'manual' ? 'manual' : 'auto',
      h: Math.round(wrapHue(e.h)),
      s: Math.round(clamp(e.s, 0, 100)),
      l: Math.round(clamp(e.l, 0, 100)),
    };
  }
  return { seed: sanitizeSeed(state.seed), slots };
}

function snapshotsEqual(a, b) {
  if (!seedsEqual(a.seed, b.seed)) return false;
  for (const s of SLOTS) {
    const ea = a.slots[s.id];
    const eb = b.slots[s.id];
    if (ea.mode !== eb.mode || ea.h !== eb.h || ea.s !== eb.s || ea.l !== eb.l) {
      return false;
    }
  }
  return true;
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
  const base = makeDefaultState(raw && raw.seed ? raw.seed : DEFAULT_SEED);
  if (!raw || typeof raw !== 'object') return base;
  if (typeof raw.activeId === 'string' && SLOTS.some((s) => s.id === raw.activeId)) {
    base.activeId = raw.activeId;
  }
  if (raw.slots && typeof raw.slots === 'object') {
    for (const s of SLOTS) {
      const entry = raw.slots[s.id];
      if (!entry || !isValidHsl(entry)) continue;
      base.slots[s.id] = {
        mode: entry.mode === 'manual' ? 'manual' : 'auto',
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

function drawSafeText(ctx, text, x, y, color, font, align = 'left', baseline = 'middle', shadow = false) {
  ctx.save();
  ctx.font = font;
  ctx.textAlign = align;
  ctx.textBaseline = baseline;
  if (shadow) {
    const isLightText = color === SAFE_LIGHT || color === '#f8fafc' || color === '#ffffff';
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
    this.dragSlider = null; // { pointerId, channel: 'h'|'s'|'l'|'r'|'g'|'b', startSnap }
    this.pickerMode = 'hsl'; // 'hsl' | 'rgb'
    this.undoStack = [];
    this.redoStack = [];
    this.copyTimer = 0;
    this.copyStatus = 'idle'; // 'idle' | 'copied' | 'blocked'
    this.hexCopyTimer = 0;
    this.hexCopyStatus = 'idle'; // 'idle' | 'copied' | 'blocked'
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
    this.modeBtnRect = { x: Q_PICKER.x + 296, y: Q_PICKER.y + 21, w: 128, h: 44 };
    this.hexCopyRect = { x: Q_PICKER.x, y: Q_PICKER.y, w: this.modeBtnRect.x - Q_PICKER.x - 4, h: 86 };

    this.targetKey = 'custom';
    this.customSnap = null;
    if (!fw.demo && fw.storage) {
      const loaded = fw.storage.load(null);
      if (loaded) {
        this.state = sanitizeState(loaded);
        this.saveStatus = 'Loaded';
      } else {
        this.state = makeDefaultState(makeRandomSeed());
      }
    } else if (!fw.demo) {
      this.state = makeDefaultState(makeRandomSeed());
    }
    this.recompute();

    const paletteKeys = fw.palettes && typeof fw.palettes.keys === 'function'
      ? fw.palettes.keys()
      : ['menu', 'apps', 'othello', 'life', 'tictactoe', 'colors', 'fingers', 'paint'];
    const targetOptionsHtml = ['custom', ...paletteKeys]
      .map((k) => `<option value="${k}">${k}</option>`)
      .join('');

    fw.hud.innerHTML = `
      <div class="fw-meta">
        <div class="fw-stat">
          <span class="fw-label">Target</span>
          <select data-target aria-label="Palette target" style="font:inherit;font-size:12px;font-weight:600;padding:2px 6px;border-radius:6px;border:1px solid rgba(128,128,128,0.45);background:transparent;color:inherit;">${targetOptionsHtml}</select>
        </div>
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
    this.targetEl = fw.hud.querySelector('[data-target]');
    this.swatchEl = fw.hud.querySelector('[data-swatch]');
    this.activeEl = fw.hud.querySelector('[data-active]');
    this.hexEl = fw.hud.querySelector('[data-hex]');
    this.manualEl = fw.hud.querySelector('[data-manual]');
    this.saveEl = fw.hud.querySelector('[data-save]');
    this.copyBtn = fw.hud.querySelector('[data-copy]');
    if (this.targetEl && typeof this.targetEl.addEventListener === 'function') {
      this.targetEl.addEventListener('change', (e) => {
        const next = e && e.target ? e.target.value : 'custom';
        this.selectTarget(next);
      });
    }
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
    const innerPad = 8;
    const cols = 2;
    const rows = 4;
    const gapX = 8;
    const gapY = 8;
    const cellW = (Q_LIST.w - innerPad * 2 - gapX * (cols - 1)) / cols;
    const cellH = (Q_LIST.h - innerPad * 2 - gapY * (rows - 1)) / rows;

    SLOTS.forEach((slot, i) => {
      const col = i % cols;
      const row = Math.floor(i / cols);
      rects[slot.id] = {
        x: Q_LIST.x + innerPad + col * (cellW + gapX),
        y: Q_LIST.y + innerPad + row * (cellH + gapY),
        w: cellW,
        h: cellH,
      };
    });
    return rects;
  }

  buildSliderRects() {
    const innerPad = 24;
    const labelW = 36;
    const valW = 54;
    const x = Q_PICKER.x + innerPad + labelW;
    const w = Q_PICKER.w - innerPad * 2 - labelW - valW;
    const h = 60;
    const startY = Q_PICKER.y + 104;
    const stepY = 90;
    return {
      h: { x, y: startY, w, h, label: 'H', max: 360 },
      s: { x, y: startY + stepY, w, h, label: 'S', max: 100 },
      l: { x, y: startY + stepY * 2, w, h, label: 'L', max: 100 },
    };
  }

  buildButtonRects() {
    const innerPad = 10;
    const gap = 8;
    const items = [
      { key: 'copy', label: 'Copy CSS' },
      { key: 'auto', label: 'Auto' },
      { key: 'undo', label: 'Undo' },
      { key: 'redo', label: 'Redo' },
      { key: 'adjust', label: 'Adjust' },
      { key: 'shuffleAll', label: 'Shuffle All' },
    ];
    const h = (Q_ACTIONS.h - innerPad * 2 - gap * (items.length - 1)) / items.length;
    const w = Q_ACTIONS.w - innerPad * 2;
    const out = {};
    items.forEach((it, i) => {
      out[it.key] = {
        x: Q_ACTIONS.x + innerPad,
        y: Q_ACTIONS.y + innerPad + i * (h + gap),
        w,
        h,
        label: it.label,
      };
    });
    return out;
  }

  recompute() {
    const solved = solvePalette(this.state.slots, this.state.seed);
    const out = {};
    for (const s of SLOTS) {
      const entry = this.state.slots[s.id];
      const hsl = solved[s.id];
      const rgb = hslToRgb(hsl.h, hsl.s, hsl.l);
      out[s.id] = { hsl, rgb, hex: rgbToHex(rgb), mode: entry.mode };
    }
    this.resolved = out;
    if (!this.fw.demo && this.targetKey !== 'custom') {
      this.syncTargetOverride(false);
    }
  }

  getCurrentTokens() {
    const tokens = {};
    for (const s of SLOTS) {
      tokens[s.css] = this.resolved[s.id].hex;
    }
    return tokens;
  }

  syncTargetOverride(persist = false) {
    if (this.fw.demo || this.targetKey === 'custom') return false;
    if (!this.fw.palettes || typeof this.fw.palettes.setOverride !== 'function') return false;
    this.fw.palettes.setOverride(this.targetKey, this.getCurrentTokens(), persist);
    return true;
  }

  selectTarget(nextKey) {
    const key = nextKey || 'custom';
    if (key === this.targetKey) return;
    this.commitDragIfActive();
    const prevSnap = snapshotState(this.state);
    if (this.targetKey === 'custom') {
      this.customSnap = prevSnap;
    }
    this.targetKey = key;
    if (key === 'custom') {
      if (this.customSnap) {
        this.state.seed = sanitizeSeed(this.customSnap.seed);
        this.state.slots = snapshotState(this.customSnap).slots;
      }
      this.recompute();
      this.saveStatus = 'Saved';
    } else if (this.fw.palettes && typeof this.fw.palettes.get === 'function') {
      const pal = this.fw.palettes.get(key);
      for (const s of SLOTS) {
        const hex = pal.tokens[s.css];
        const [r, g, b] = this.fw.palettes.hexToRgb(hex);
        const hsl = rgbToHsl(r, g, b, this.resolved[s.id] ? this.resolved[s.id].hsl.h : 0);
        this.state.slots[s.id] = { mode: 'manual', h: hsl.h, s: hsl.s, l: hsl.l };
      }
      this.recompute();
      this.syncTargetOverride(true);
      this.saveStatus = `Live: ${key}`;
    }
    this.pushUndo(prevSnap);
    this.updateHud();
  }

  pushUndo(prevSnap) {
    const curSnap = snapshotState(this.state);
    if (snapshotsEqual(prevSnap, curSnap)) return false;
    this.undoStack.push(prevSnap);
    if (this.undoStack.length > MAX_UNDO) this.undoStack.shift();
    this.redoStack.length = 0;
    return true;
  }

  applySnapshot(snap) {
    this.state.seed = sanitizeSeed(snap.seed);
    this.state.slots = snapshotState(snap).slots;
    this.recompute();
    this.scheduleSave(true);
  }

  undo() {
    if (this.undoStack.length === 0) return;
    this.redoStack.push(snapshotState(this.state));
    this.applySnapshot(this.undoStack.pop());
  }

  redo() {
    if (this.redoStack.length === 0) return;
    this.undoStack.push(snapshotState(this.state));
    this.applySnapshot(this.redoStack.pop());
  }

  commitDragIfActive() {
    if (!this.dragSlider) return;
    const { startSnap } = this.dragSlider;
    this.dragSlider = null;
    this.pushUndo(startSnap);
    this.flushSave();
  }

  scheduleSave(immediate = false) {
    if (this.fw.demo) return;
    if (this.targetKey === 'custom' && !this.fw.storage) return;
    this.saveDirty = true;
    this.saveTimer = immediate ? 0 : 0.25;
    if (immediate) this.flushSave();
  }

  flushSave() {
    if (this.fw.demo || !this.saveDirty) return;
    this.saveDirty = false;
    this.saveTimer = 0;
    if (this.targetKey !== 'custom') {
      this.syncTargetOverride(true);
      this.saveStatus = `Live: ${this.targetKey}`;
      return;
    }
    if (!this.fw.storage) return;
    const snap = snapshotState(this.state);
    this.customSnap = snap;
    const payload = {
      activeId: this.state.activeId,
      seed: snap.seed,
      slots: snap.slots,
    };
    this.saveStatus = this.fw.storage.save(payload) ? 'Saved' : 'Blocked';
  }

  getCssExport() {
    const lines = [];
    if (this.targetKey !== 'custom') {
      lines.push(`/* ${this.targetKey} */`);
    }
    lines.push(':root {');
    for (const s of SLOTS) {
      lines.push(`  ${s.css}: ${this.resolved[s.id].hex};`);
    }
    lines.push('}');
    return lines.join('\n') + '\n';
  }

  getManualCount() {
    let n = 0;
    for (const s of SLOTS) {
      if (this.state.slots[s.id].mode === 'manual') n += 1;
    }
    return n;
  }

  canAdjust() {
    const m = this.getManualCount();
    return m > 0 && m < SLOTS.length;
  }

  getSliderMeta() {
    if (this.pickerMode === 'rgb') {
      return [
        { key: 'r', label: 'R', max: 255, rect: this.sliderRects.h },
        { key: 'g', label: 'G', max: 255, rect: this.sliderRects.s },
        { key: 'b', label: 'B', max: 255, rect: this.sliderRects.l },
      ];
    }
    return [
      { key: 'h', label: 'H', max: 360, rect: this.sliderRects.h },
      { key: 's', label: 'S', max: 100, rect: this.sliderRects.s },
      { key: 'l', label: 'L', max: 100, rect: this.sliderRects.l },
    ];
  }

  getSliderRectForChannel(channel) {
    if (channel === 'r' || channel === 'h') return { rect: this.sliderRects.h, max: channel === 'r' ? 255 : 360 };
    if (channel === 'g' || channel === 's') return { rect: this.sliderRects.s, max: channel === 'g' ? 255 : 100 };
    return { rect: this.sliderRects.l, max: channel === 'b' ? 255 : 100 };
  }

  setChannelFromX(channel, x) {
    const { rect, max } = this.getSliderRectForChannel(channel);
    const t = clamp((x - rect.x) / rect.w, 0, 1);
    const id = this.state.activeId;
    const val = Math.round(t * max);

    if (channel === 'r' || channel === 'g' || channel === 'b') {
      const curRgb = this.resolved[id].rgb;
      const rgb = { r: curRgb[0], g: curRgb[1], b: curRgb[2] };
      rgb[channel] = val;
      const hsl = rgbToHsl(rgb.r, rgb.g, rgb.b, this.resolved[id].hsl.h);
      this.state.slots[id] = { mode: 'manual', h: hsl.h, s: hsl.s, l: hsl.l };
    } else {
      const cur = this.resolved[id].hsl;
      const next = { mode: 'manual', h: cur.h, s: cur.s, l: cur.l };
      next[channel] = val;
      this.state.slots[id] = next;
    }
    this.recompute();
    this.scheduleSave(false);
  }

  toggleActiveMode() {
    const id = this.state.activeId;
    const prev = snapshotState(this.state);
    if (this.state.slots[id].mode === 'auto') {
      const cur = this.resolved[id].hsl;
      this.state.slots[id] = {
        mode: 'manual',
        h: Math.round(wrapHue(cur.h)),
        s: Math.round(clamp(cur.s, 0, 100)),
        l: Math.round(clamp(cur.l, 0, 100)),
      };
    } else {
      this.state.slots[id] = {
        mode: 'auto',
        h: this.state.seed.baseHue,
        s: this.state.seed.bgSat,
        l: this.state.seed.bgLight,
      };
    }
    this.recompute();
    this.pushUndo(prev);
    this.scheduleSave(true);
  }

  // Re-roll only the hidden seed so AUTO slots remix around MANUAL locks.
  // Disabled when either all 8 are AUTO or all 8 are MANUAL.
  adjustAutos() {
    if (!this.canAdjust()) return;
    const prev = snapshotState(this.state);
    let nextSeed = makeRandomSeed();
    if (seedsEqual(nextSeed, this.state.seed)) {
      nextSeed.harmonyIdx = (nextSeed.harmonyIdx + 1) % HARMONIES.length;
      nextSeed.p2Dir = -nextSeed.p2Dir;
    }
    this.state.seed = nextSeed;
    this.recompute();
    this.pushUndo(prev);
    this.scheduleSave(true);
  }

  // Clear all locks back to AUTO and roll a completely fresh random palette.
  shuffleAll() {
    const prev = snapshotState(this.state);
    const activeId = this.state.activeId;
    const fresh = makeDefaultState(makeRandomSeed());
    this.state.seed = fresh.seed;
    this.state.slots = fresh.slots;
    this.state.activeId = activeId;
    this.recompute();
    this.pushUndo(prev);
    this.scheduleSave(true);
  }

  handleInput(fingers) {
    if (this.dragSlider) {
      const activeTouch = fingers.touches.find((t) => t.pointerId === this.dragSlider.pointerId);
      if (activeTouch) {
        this.setChannelFromX(this.dragSlider.channel, activeTouch.x);
      } else {
        this.commitDragIfActive();
      }
    }

    for (const t of fingers.touches) {
      if (!t.down) continue;

      // HSL / RGB toggle button in picker header
      if (hitTest(this.modeBtnRect, t.x, t.y)) {
        this.commitDragIfActive();
        this.pickerMode = this.pickerMode === 'hsl' ? 'rgb' : 'hsl';
        continue;
      }

      // Sliders (bottom-right 80%)
      let hitSlider = false;
      for (const sm of this.getSliderMeta()) {
        const r = sm.rect;
        const expanded = { x: r.x - 12, y: r.y - 10, w: r.w + 24, h: r.h + 20 };
        if (hitTest(expanded, t.x, t.y)) {
          this.dragSlider = {
            pointerId: t.pointerId,
            channel: sm.key,
            startSnap: snapshotState(this.state),
          };
          this.setChannelFromX(sm.key, t.x);
          hitSlider = true;
          break;
        }
      }
      if (hitSlider) continue;

      // Vertical action column (bottom-left 20%)
      if (hitTest(this.btnRects.auto, t.x, t.y)) {
        this.toggleActiveMode();
        continue;
      }
      if (hitTest(this.btnRects.undo, t.x, t.y)) {
        this.undo();
        continue;
      }
      if (hitTest(this.btnRects.redo, t.x, t.y)) {
        this.redo();
        continue;
      }
      if (hitTest(this.btnRects.adjust, t.x, t.y)) {
        this.adjustAutos();
        continue;
      }
      if (hitTest(this.btnRects.shuffleAll, t.x, t.y)) {
        this.shuffleAll();
        continue;
      }

      // Slot selector capsules (upper-left panel)
      for (const s of SLOTS) {
        if (hitTest(this.slotRects[s.id], t.x, t.y)) {
          this.state.activeId = s.id;
          this.scheduleSave(true);
          break;
        }
      }
    }
  }

  triggerCopy() {
    copyTextWithStatus(this.getCssExport(), (ok) => {
      this.copyStatus = ok ? 'copied' : 'blocked';
      this.copyTimer = 1.8;
      this.updateHud();
    });
  }

  triggerHexCopy() {
    copyTextWithStatus(this.resolved[this.state.activeId].hex, (ok) => {
      this.hexCopyStatus = ok ? 'copied' : 'blocked';
      this.hexCopyTimer = 1.6;
    });
  }

  onPointerUp(x, y, e) {
    if (this.fw.screen !== 'play') return;
    if (this.dragSlider && (!e || e.pointerId === this.dragSlider.pointerId)) {
      this.commitDragIfActive();
      return;
    }
    if (hitTest(this.btnRects.copy, x, y)) {
      this.triggerCopy();
      return;
    }
    if (hitTest(this.hexCopyRect, x, y)) {
      this.triggerHexCopy();
    }
  }

  updateHud() {
    const id = this.state.activeId;
    const meta = SLOTS.find((s) => s.id === id);
    const info = this.resolved[id];
    const manualCount = this.getManualCount();
    const key = `${this.targetKey}|${id}|${info.hex}|${info.mode}|${manualCount}|${this.saveStatus}|${this.copyStatus}|${this.undoStack.length}|${this.redoStack.length}`;
    if (key === this.lastHudKey) return;
    this.lastHudKey = key;

    if (this.targetEl && this.targetEl.value !== this.targetKey) this.targetEl.value = this.targetKey;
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

    const fromSolved = solvePalette({ bg1: { mode: 'manual', ...from.bg1 } }, DEFAULT_SEED);
    const toSolved = solvePalette({ bg1: { mode: 'manual', ...to.bg1 } }, DEFAULT_SEED);
    const fromP1 = from.primary1 || fromSolved.primary1;
    const toP1 = to.primary1 || toSolved.primary1;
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
    if (this.hexCopyTimer > 0) {
      this.hexCopyTimer = Math.max(0, this.hexCopyTimer - dt);
      if (this.hexCopyTimer === 0) this.hexCopyStatus = 'idle';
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

    // Live full-square background gradient
    const bgGrad = ctx.createLinearGradient(0, 0, 800, 800);
    bgGrad.addColorStop(0, p.bg1.hex);
    bgGrad.addColorStop(1, p.bg2.hex);
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, 800, 800);

    this.drawListPanel(ctx, p);
    this.drawPreviewPanel(ctx, p);
    this.drawPickerPanel(ctx, p);
    this.drawActionsPanel(ctx, p);
  }

  drawListPanel(ctx, p) {
    roundRect(ctx, Q_LIST.x, Q_LIST.y, Q_LIST.w, Q_LIST.h, 22);
    ctx.fillStyle = p.bg2.hex;
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = p.border.hex;
    ctx.stroke();

    // 8 giant 2x4 color capsules filling the entire upper-left panel
    for (const s of SLOTS) {
      const r = this.slotRects[s.id];
      const info = p[s.id];
      const selected = this.state.activeId === s.id;
      const isManual = info.mode === 'manual';
      const ink = contrastInk(info.rgb);
      const isLight = isLightBg(info.rgb);
      const capBorder = safeBorder(info.rgb);

      roundRect(ctx, r.x, r.y, r.w, r.h, 24);
      ctx.fillStyle = info.hex;
      ctx.fill();

      if (selected) {
        ctx.lineWidth = 6;
        ctx.strokeStyle = SAFE_DARK;
        ctx.stroke();
        ctx.lineWidth = 3;
        ctx.strokeStyle = SAFE_LIGHT;
        ctx.stroke();
      } else {
        ctx.lineWidth = 2;
        ctx.strokeStyle = capBorder;
        ctx.stroke();
      }

      drawSafeText(ctx, s.label, r.x + 14, r.y + r.h * 0.34, ink, '700 16px system-ui, sans-serif');
      drawSafeText(ctx, info.hex, r.x + 14, r.y + r.h * 0.70, ink, '600 17px ui-monospace, SFMono-Regular, Menlo, monospace');

      // A / M badge inside capsule top-right
      const bx = r.x + r.w - 38;
      const by = r.y + 13;
      roundRect(ctx, bx, by, 28, 22, 11);
      ctx.fillStyle = isManual
        ? (isLight ? SAFE_DARK : SAFE_LIGHT)
        : (isLight ? 'rgba(17, 24, 39, 0.14)' : 'rgba(241, 245, 249, 0.18)');
      ctx.fill();
      ctx.lineWidth = 1;
      ctx.strokeStyle = capBorder;
      ctx.stroke();
      const bInk = isManual ? (isLight ? SAFE_LIGHT : SAFE_DARK) : ink;
      drawSafeText(ctx, isManual ? 'M' : 'A', bx + 14, by + 11, bInk, '700 12px system-ui, sans-serif', 'center');
    }
  }

  drawPreviewPanel(ctx, p) {
    // Upper-right showcase uses only real palette colors and strictly Bright/Dark ink
    const Q = Q_PREVIEW;
    ctx.save();
    roundRect(ctx, Q.x, Q.y, Q.w, Q.h, 22);
    ctx.fillStyle = p.bg1.hex;
    ctx.fill();
    ctx.clip();

    // Header bar with larger Primary and Secondary dots
    const hh = 60;
    ctx.fillStyle = p.header.hex;
    ctx.fillRect(Q.x, Q.y, Q.w, hh);
    ctx.strokeStyle = p.border.hex;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(Q.x, Q.y + hh);
    ctx.lineTo(Q.x + Q.w, Q.y + hh);
    ctx.stroke();

    drawSafeText(ctx, 'Example', Q.x + 20, Q.y + hh / 2 + 1, paletteInk(p.header.rgb, p), '700 22px system-ui, -apple-system, sans-serif');

    const dotR = 13;
    const dotY = Q.y + hh / 2;
    for (const [dx, col] of [[64, p.primary1.hex], [30, p.primary2.hex]]) {
      ctx.beginPath();
      ctx.arc(Q.x + Q.w - dx, dotY, dotR, 0, Math.PI * 2);
      ctx.fillStyle = col;
      ctx.fill();
      ctx.lineWidth = 2;
      ctx.strokeStyle = p.border.hex;
      ctx.stroke();
    }

    // 3x2 grid: 5 unique solid palette cards + 1 split Bright / Dark card
    const padX = 16;
    const bodyX = Q.x + padX;
    const bodyW = Q.w - padX * 2;
    const bodyY = Q.y + hh + 14;
    const cardGap = 10;
    const cardW = (bodyW - cardGap * 2) / 3;
    const cardH = 82;

    const cards = [
      { label: 'Primary', info: p.primary1 },
      { label: 'Secondary', info: p.primary2 },
      { label: 'Header', info: p.header },
      { label: 'Background', info: p.bg1 },
      { label: 'Surface', info: p.bg2 },
      { split: true },
    ];

    for (let i = 0; i < cards.length; i++) {
      const col = i % 3;
      const row = Math.floor(i / 3);
      const tx = bodyX + col * (cardW + cardGap);
      const ty = bodyY + row * (cardH + cardGap);
      const c = cards[i];

      if (c.split) {
        ctx.save();
        roundRect(ctx, tx, ty, cardW, cardH, 14);
        ctx.clip();
        ctx.fillStyle = p.bright.hex;
        ctx.fillRect(tx, ty, cardW, cardH / 2);
        ctx.fillStyle = p.dark.hex;
        ctx.fillRect(tx, ty + cardH / 2, cardW, cardH / 2);
        ctx.strokeStyle = p.border.hex;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(tx, ty + cardH / 2);
        ctx.lineTo(tx + cardW, ty + cardH / 2);
        ctx.stroke();
        drawSafeText(ctx, 'Bright', tx + cardW / 2, ty + cardH * 0.25, p.dark.hex, '700 13px system-ui, sans-serif', 'center');
        drawSafeText(ctx, 'Dark', tx + cardW / 2, ty + cardH * 0.75, p.bright.hex, '700 13px system-ui, sans-serif', 'center');
        ctx.restore();
      } else {
        roundRect(ctx, tx, ty, cardW, cardH, 14);
        ctx.fillStyle = c.info.hex;
        ctx.fill();

        // Abstract palette-mixing motif above the label
        const cx = tx + cardW / 2;
        const cy = ty + 31;
        ctx.save();
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        if (i === 0) {
          // Thick sine wave with crest/trough dots
          ctx.beginPath();
          for (let s = 0; s <= 24; s++) {
            const frac = s / 24;
            const wx = cx - 32 + frac * 64;
            const wy = cy - Math.sin(frac * Math.PI * 2) * 11;
            if (s === 0) ctx.moveTo(wx, wy);
            else ctx.lineTo(wx, wy);
          }
          ctx.strokeStyle = p.primary2.hex;
          ctx.lineWidth = 6;
          ctx.stroke();
          ctx.fillStyle = p.bright.hex;
          ctx.beginPath(); ctx.arc(cx - 16, cy - 11, 4.5, 0, Math.PI * 2); ctx.fill();
          ctx.fillStyle = p.dark.hex;
          ctx.beginPath(); ctx.arc(cx + 16, cy + 11, 4.5, 0, Math.PI * 2); ctx.fill();
        } else if (i === 1) {
          // Concentric ring, inner dot, and orbital dots
          ctx.strokeStyle = p.primary1.hex;
          ctx.lineWidth = 4;
          ctx.beginPath(); ctx.arc(cx, cy, 14, 0, Math.PI * 2); ctx.stroke();
          ctx.fillStyle = p.bright.hex;
          ctx.beginPath(); ctx.arc(cx, cy, 6, 0, Math.PI * 2); ctx.fill();
          ctx.fillStyle = p.dark.hex;
          ctx.beginPath(); ctx.arc(cx + 22, cy - 8, 4.5, 0, Math.PI * 2); ctx.fill();
          ctx.fillStyle = p.bg1.hex;
          ctx.beginPath(); ctx.arc(cx - 22, cy + 8, 4.5, 0, Math.PI * 2); ctx.fill();
        } else if (i === 2) {
          // Three rounded accent bars
          const bars = [
            { ox: -22, h: 20, col: p.primary1.hex },
            { ox: -5, h: 32, col: p.primary2.hex },
            { ox: 12, h: 24, col: p.bright.hex },
          ];
          for (const b of bars) {
            roundRect(ctx, cx + b.ox, cy + 16 - b.h, 11, b.h, 5);
            ctx.fillStyle = b.col;
            ctx.fill();
          }
        } else if (i === 3) {
          // Overlapping circles showing accent contrast on Background
          ctx.fillStyle = p.primary1.hex;
          ctx.beginPath(); ctx.arc(cx - 10, cy, 14, 0, Math.PI * 2); ctx.fill();
          ctx.fillStyle = p.primary2.hex;
          ctx.beginPath(); ctx.arc(cx + 10, cy, 14, 0, Math.PI * 2); ctx.fill();
          ctx.fillStyle = p.bright.hex;
          ctx.beginPath(); ctx.arc(cx, cy, 5, 0, Math.PI * 2); ctx.fill();
        } else if (i === 4) {
          // Mini 3x2 palette swatch dots on Surface
          const dots = [p.primary1.hex, p.primary2.hex, p.header.hex, p.bright.hex, p.dark.hex, p.border.hex];
          for (let k = 0; k < 6; k++) {
            const dx = cx - 20 + (k % 3) * 20;
            const dy = cy - 8 + Math.floor(k / 3) * 16;
            ctx.fillStyle = dots[k];
            ctx.beginPath(); ctx.arc(dx, dy, 6.5, 0, Math.PI * 2); ctx.fill();
          }
        }
        ctx.restore();

        drawSafeText(ctx, c.label, cx, ty + cardH - 14, paletteInk(c.info.rgb, p), '700 12px system-ui, sans-serif', 'center');
      }

      roundRect(ctx, tx, ty, cardW, cardH, 14);
      ctx.lineWidth = 2;
      ctx.strokeStyle = p.border.hex;
      ctx.stroke();
    }

    // Two full-width multi-stop HSL gradients (shortest hue arc avoids muddy gray midpoints)
    const gradY0 = bodyY + cardH * 2 + cardGap + 14;
    const gradH = 51;
    const gradDefs = [
      { leftLabel: 'Primary', rightLabel: 'Secondary', from: p.primary1, to: p.primary2 },
      { leftLabel: 'Background', rightLabel: 'Surface', from: p.bg1, to: p.bg2 },
    ];
    const buildHslGradient = (gx, gy, gw, fromHsl, toHsl, steps = 16) => {
      // Pin hue to the more saturated end if one endpoint is near-gray to avoid rainbow banding
      const a = fromHsl.s < 5 ? { ...fromHsl, h: toHsl.h } : fromHsl;
      const b = toHsl.s < 5 ? { ...toHsl, h: fromHsl.h } : toHsl;
      const g = ctx.createLinearGradient(gx, gy, gx + gw, gy);
      for (let s = 0; s <= steps; s++) {
        const t = s / steps;
        g.addColorStop(t, hslToHex(lerpHsl(a, b, t)));
      }
      return g;
    };

    for (let i = 0; i < gradDefs.length; i++) {
      const d = gradDefs[i];
      const gy = gradY0 + i * (gradH + cardGap);
      roundRect(ctx, bodyX, gy, bodyW, gradH, 12);
      ctx.fillStyle = buildHslGradient(bodyX, gy, bodyW, d.from.hsl, d.to.hsl);
      ctx.fill();
      ctx.lineWidth = 2;
      ctx.strokeStyle = p.border.hex;
      ctx.stroke();

      drawSafeText(ctx, d.leftLabel, bodyX + 14, gy + gradH / 2, paletteInk(d.from.rgb, p), '700 13px system-ui, sans-serif', 'left');
      drawSafeText(ctx, d.rightLabel, bodyX + bodyW - 14, gy + gradH / 2, paletteInk(d.to.rgb, p), '700 13px system-ui, sans-serif', 'right');
    }

    ctx.restore();

    roundRect(ctx, Q.x, Q.y, Q.w, Q.h, 22);
    ctx.lineWidth = 2;
    ctx.strokeStyle = p.border.hex;
    ctx.stroke();
  }

  drawPickerPanel(ctx, p) {
    const bgRgb = p.bg2.rgb;
    const uiInk = contrastInk(bgRgb);
    const headerInk = contrastInk(p.header.rgb);
    const headerH = 86;

    ctx.save();
    roundRect(ctx, Q_PICKER.x, Q_PICKER.y, Q_PICKER.w, Q_PICKER.h, 22);
    ctx.fillStyle = p.bg2.hex;
    ctx.fill();
    ctx.clip();

    // Header stripe matching Example panel header usage
    ctx.fillStyle = p.header.hex;
    ctx.fillRect(Q_PICKER.x, Q_PICKER.y, Q_PICKER.w, headerH);
    ctx.strokeStyle = p.border.hex;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(Q_PICKER.x, Q_PICKER.y + headerH);
    ctx.lineTo(Q_PICKER.x + Q_PICKER.w, Q_PICKER.y + headerH);
    ctx.stroke();

    const id = this.state.activeId;
    const meta = SLOTS.find((s) => s.id === id);
    const active = p[id];
    const isManual = active.mode === 'manual';

    // Header: large active swatch + label + hex + plain AUTO/MANUAL label
    roundRect(ctx, Q_PICKER.x + 22, Q_PICKER.y + 15, 56, 56, 14);
    ctx.fillStyle = active.hex;
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = safeBorder(p.header.rgb, true);
    ctx.stroke();

    drawSafeText(ctx, meta.label, Q_PICKER.x + 92, Q_PICKER.y + 31, headerInk, '700 24px system-ui, sans-serif');
    const hexLine = this.hexCopyTimer > 0
      ? (this.hexCopyStatus === 'copied' ? 'Copied!' : 'Blocked')
      : active.hex;
    drawSafeText(ctx, hexLine, Q_PICKER.x + 92, Q_PICKER.y + 59, headerInk, '600 19px ui-monospace, SFMono-Regular, Menlo, monospace');

    // HSL / RGB toggle button in picker header bar (uses palette bg1, border, primary1)
    const mb = this.modeBtnRect;
    const thumbInk = contrastInk(p.primary1.rgb);
    const trackInk = contrastInk(p.bg1.rgb);
    roundRect(ctx, mb.x, mb.y, mb.w, mb.h, 12);
    ctx.fillStyle = p.bg1.hex;
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = p.border.hex;
    ctx.stroke();

    const halfW = (mb.w - 6) / 2;
    const activeX = this.pickerMode === 'hsl' ? mb.x + 3 : mb.x + 3 + halfW;
    roundRect(ctx, activeX, mb.y + 3, halfW, mb.h - 6, 9);
    ctx.fillStyle = p.primary1.hex;
    ctx.fill();
    drawSafeText(ctx, 'HSL', mb.x + 3 + halfW / 2, mb.y + mb.h / 2, this.pickerMode === 'hsl' ? thumbInk : trackInk, '700 14px system-ui, sans-serif', 'center');
    drawSafeText(ctx, 'RGB', mb.x + 3 + halfW * 1.5, mb.y + mb.h / 2, this.pickerMode === 'rgb' ? thumbInk : trackInk, '700 14px system-ui, sans-serif', 'center');

    drawSafeText(ctx, isManual ? 'MANUAL' : 'AUTO', Q_PICKER.x + Q_PICKER.w - 24, Q_PICKER.y + 43, headerInk, '700 15px system-ui, sans-serif', 'right');
    ctx.restore();

    roundRect(ctx, Q_PICKER.x, Q_PICKER.y, Q_PICKER.w, Q_PICKER.h, 22);
    ctx.lineWidth = 2;
    ctx.strokeStyle = p.border.hex;
    ctx.stroke();

    // 3 wide HSL or RGB bars (track and thumb outlines stay safe light/dark outside palette)
    const cur = active.hsl;
    const [cr, cg, cb] = active.rgb;
    for (const sm of this.getSliderMeta()) {
      const r = sm.rect;
      const ch = sm.key;
      const val = Math.round(
        ch === 'h' ? cur.h
          : ch === 's' ? cur.s
            : ch === 'l' ? cur.l
              : ch === 'r' ? cr
                : ch === 'g' ? cg
                  : cb
      );
      drawSafeText(ctx, sm.label, Q_PICKER.x + 38, r.y + r.h / 2, uiInk, '700 22px system-ui, sans-serif', 'center');

      ctx.save();
      roundRect(ctx, r.x, r.y, r.w, r.h, 14);
      const grad = ctx.createLinearGradient(r.x, r.y, r.x + r.w, r.y);
      if (ch === 'h') {
        for (let i = 0; i <= 6; i++) {
          grad.addColorStop(i / 6, hslToHex({ h: i * 60, s: 82, l: 55 }));
        }
      } else if (ch === 's') {
        grad.addColorStop(0, hslToHex({ h: cur.h, s: 0, l: 50 }));
        grad.addColorStop(1, hslToHex({ h: cur.h, s: 100, l: 50 }));
      } else if (ch === 'l') {
        grad.addColorStop(0, hslToHex({ h: cur.h, s: 100, l: 4 }));
        grad.addColorStop(0.5, hslToHex({ h: cur.h, s: 100, l: 50 }));
        grad.addColorStop(1, hslToHex({ h: cur.h, s: 100, l: 96 }));
      } else if (ch === 'r') {
        grad.addColorStop(0, rgbToHex([51, 0, 0]));
        grad.addColorStop(1, rgbToHex([255, 0, 0]));
      } else if (ch === 'g') {
        grad.addColorStop(0, rgbToHex([0, 51, 0]));
        grad.addColorStop(1, rgbToHex([0, 255, 0]));
      } else {
        grad.addColorStop(0, rgbToHex([0, 0, 51]));
        grad.addColorStop(1, rgbToHex([0, 0, 255]));
      }
      ctx.fillStyle = grad;
      ctx.fill();
      ctx.lineWidth = 2;
      ctx.strokeStyle = safeBorder(bgRgb, true);
      ctx.stroke();
      ctx.restore();

      // Thumb marker
      const frac = clamp(val / sm.max, 0, 1);
      const kx = r.x + frac * r.w;
      roundRect(ctx, kx - 11, r.y - 6, 22, r.h + 12, 11);
      ctx.fillStyle = active.hex;
      ctx.fill();
      ctx.lineWidth = 5;
      ctx.strokeStyle = SAFE_DARK;
      ctx.stroke();
      ctx.lineWidth = 2.5;
      ctx.strokeStyle = SAFE_LIGHT;
      ctx.stroke();

      // Numeric readout on right side of bar
      drawSafeText(ctx, String(val), Q_PICKER.x + Q_PICKER.w - 24, r.y + r.h / 2, uiInk, '600 18px ui-monospace, SFMono-Regular, Menlo, monospace', 'right');
    }
  }

  drawActionsPanel(ctx, p) {
    roundRect(ctx, Q_ACTIONS.x, Q_ACTIONS.y, Q_ACTIONS.w, Q_ACTIONS.h, 22);
    ctx.fillStyle = p.bg2.hex;
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = p.border.hex;
    ctx.stroke();

    const active = p[this.state.activeId];
    const isActiveManual = active.mode === 'manual';
    const canUndo = this.undoStack.length > 0;
    const canRedo = this.redoStack.length > 0;
    const canAdjust = this.canAdjust();
    const copied = this.copyStatus === 'copied' && this.copyTimer > 0;
    const blocked = this.copyStatus === 'blocked' && this.copyTimer > 0;
    const copyLabel = copied ? 'Copied!' : blocked ? 'Blocked' : 'Copy CSS';
    const btnFill = p.header.hex;
    const btnInk = contrastInk(p.header.rgb);

    const defs = [
      { key: 'copy', label: copyLabel, enabled: true, fill: p.primary1.hex, ink: contrastInk(p.primary1.rgb) },
      { key: 'auto', label: isActiveManual ? 'Auto' : 'Lock', enabled: true, fill: btnFill, ink: btnInk },
      { key: 'undo', label: 'Undo', enabled: canUndo, fill: btnFill, ink: btnInk },
      { key: 'redo', label: 'Redo', enabled: canRedo, fill: btnFill, ink: btnInk },
      { key: 'adjust', label: 'Adjust', enabled: canAdjust, fill: btnFill, ink: btnInk },
      { key: 'shuffleAll', label: 'Shuffle All', enabled: true, fill: p.primary2.hex, ink: contrastInk(p.primary2.rgb) },
    ];

    for (const d of defs) {
      const r = this.btnRects[d.key];
      ctx.save();
      if (!d.enabled) ctx.globalAlpha = 0.35;
      roundRect(ctx, r.x, r.y, r.w, r.h, 12);
      ctx.fillStyle = d.fill;
      ctx.fill();
      ctx.lineWidth = 2;
      ctx.strokeStyle = p.border.hex;
      ctx.stroke();
      drawSafeText(ctx, d.label, r.x + r.w / 2, r.y + r.h / 2, d.ink, '700 16px system-ui, sans-serif', 'center');
      ctx.restore();
    }
  }

  destroy() {
    this.commitDragIfActive();
    this.flushSave();
  }
}

export const APP_OPTIONS = {
  title: 'Colors',
  backUrl: '../',
  storageKey: 'colors',
  paletteKey: 'colors',
};
