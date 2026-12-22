import { roundRect, hitTest } from '../core/ui.js';

const SLOTS = [
  { id: 'bg1', label: 'BG 1', css: '--bg-1' },
  { id: 'bg2', label: 'BG 2', css: '--bg-2' },
  { id: 'header', label: 'Header', css: '--header' },
  { id: 'border', label: 'Border', css: '--border' },
  { id: 'primary1', label: 'Pri 1', css: '--primary-1' },
  { id: 'primary2', label: 'Pri 2', css: '--primary-2' },
  { id: 'bright', label: 'Bright', css: '--bright' },
  { id: 'dark', label: 'Dark', css: '--dark' },
];

const DEFAULT_ANCHOR = { h: 218, s: 41, l: 20 }; // Cozy twilight slate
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
// Top half: upper-left merged 8-color list+hex+copy, upper-right live showcase
// Bottom half: left 80% giant HSL picker, right 20% vertical action button column
const PAD = 16;
const GAP = 16;
const HALF_W = (800 - PAD * 2 - GAP) / 2;   // 376
const HALF_H = (800 - PAD * 2 - GAP) / 2;   // 376
const BOT_Y = PAD + HALF_H + GAP;           // 408
const BOT_USABLE = 800 - PAD * 2 - GAP;     // 752
const PICKER_W = Math.round(BOT_USABLE * 0.80); // 602
const ACTIONS_W = BOT_USABLE - PICKER_W;        // 150

const Q_LIST = { x: PAD, y: PAD, w: HALF_W, h: HALF_H };
const Q_PREVIEW = { x: PAD + HALF_W + GAP, y: PAD, w: HALF_W, h: HALF_H };
const Q_PICKER = { x: PAD, y: BOT_Y, w: PICKER_W, h: HALF_H };
const Q_ACTIONS = { x: PAD + PICKER_W + GAP, y: BOT_Y, w: ACTIONS_W, h: HALF_H };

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
      mode: 'auto',
      h: DEFAULT_ANCHOR.h,
      s: DEFAULT_ANCHOR.s,
      l: DEFAULT_ANCHOR.l,
    };
  }
  return { activeId: 'bg1', slots };
}

function snapshotSlots(slots) {
  const snap = {};
  for (const s of SLOTS) {
    const e = slots[s.id];
    snap[s.id] = {
      mode: e.mode === 'manual' ? 'manual' : 'auto',
      h: Math.round(wrapHue(e.h)),
      s: Math.round(clamp(e.s, 0, 100)),
      l: Math.round(clamp(e.l, 0, 100)),
    };
  }
  return snap;
}

function snapshotsEqual(a, b) {
  for (const s of SLOTS) {
    const ea = a[s.id];
    const eb = b[s.id];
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
    this.dragSlider = null; // { pointerId, channel: 'h'|'s'|'l', startSnap }
    this.undoStack = [];
    this.redoStack = [];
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
    this.copyHeaderRect = { x: Q_LIST.x, y: Q_LIST.y, w: Q_LIST.w, h: 52 };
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
    const innerPad = 12;
    const startY = Q_LIST.y + 54;
    const gapY = 5;
    const availH = Q_LIST.y + Q_LIST.h - innerPad - startY - gapY * (SLOTS.length - 1);
    const rowH = availH / SLOTS.length;

    SLOTS.forEach((slot, i) => {
      rects[slot.id] = {
        x: Q_LIST.x + innerPad,
        y: startY + i * (rowH + gapY),
        w: Q_LIST.w - innerPad * 2,
        h: rowH,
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
    const h = 58;
    const startY = Q_PICKER.y + 102;
    const stepY = 86;
    return {
      h: { x, y: startY, w, h, label: 'H', max: 360 },
      s: { x, y: startY + stepY, w, h, label: 'S', max: 100 },
      l: { x, y: startY + stepY * 2, w, h, label: 'L', max: 100 },
    };
  }

  buildButtonRects() {
    const innerPad = 12;
    const gap = 10;
    const items = [
      { key: 'auto', label: 'Auto' },
      { key: 'shuffle', label: 'Shuffle' },
      { key: 'undo', label: 'Undo' },
      { key: 'redo', label: 'Redo' },
      { key: 'reset', label: 'Reset' },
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
    const bg1 = this.state.slots.bg1.mode === 'manual' ? this.state.slots.bg1 : DEFAULT_ANCHOR;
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

  pushUndo(prevSnap) {
    const curSnap = snapshotSlots(this.state.slots);
    if (snapshotsEqual(prevSnap, curSnap)) return false;
    this.undoStack.push(prevSnap);
    if (this.undoStack.length > MAX_UNDO) this.undoStack.shift();
    this.redoStack.length = 0;
    return true;
  }

  undo() {
    if (this.undoStack.length === 0) return;
    this.redoStack.push(snapshotSlots(this.state.slots));
    this.state.slots = this.undoStack.pop();
    this.recompute();
    this.scheduleSave(true);
  }

  redo() {
    if (this.redoStack.length === 0) return;
    this.undoStack.push(snapshotSlots(this.state.slots));
    this.state.slots = this.redoStack.pop();
    this.recompute();
    this.scheduleSave(true);
  }

  commitDragIfActive() {
    if (!this.dragSlider) return;
    const { startSnap } = this.dragSlider;
    this.dragSlider = null;
    this.pushUndo(startSnap);
    this.flushSave();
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
      slots: snapshotSlots(this.state.slots),
    };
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
    const cur = this.resolved[id].hsl;
    const next = {
      mode: 'manual',
      h: cur.h,
      s: cur.s,
      l: cur.l,
    };
    next[channel] = Math.round(t * rect.max);
    this.state.slots[id] = next;
    this.recompute();
    this.scheduleSave(false);
  }

  resetActiveToAuto() {
    const id = this.state.activeId;
    if (this.state.slots[id].mode === 'auto') return;
    const prev = snapshotSlots(this.state.slots);
    this.state.slots[id] = {
      mode: 'auto',
      h: DEFAULT_ANCHOR.h,
      s: DEFAULT_ANCHOR.s,
      l: DEFAULT_ANCHOR.l,
    };
    this.recompute();
    this.pushUndo(prev);
    this.scheduleSave(true);
  }

  shuffleAnchor() {
    const prev = snapshotSlots(this.state.slots);
    const h = Math.round(Math.random() * 360) % 360;
    const lightTheme = Math.random() < 0.25;
    const s = lightTheme ? Math.round(28 + Math.random() * 30) : Math.round(28 + Math.random() * 34);
    const l = lightTheme ? Math.round(84 + Math.random() * 10) : Math.round(14 + Math.random() * 18);
    this.state.slots.bg1 = { mode: 'manual', h, s, l };
    this.recompute();
    this.pushUndo(prev);
    this.scheduleSave(true);
  }

  resetAll() {
    const prev = snapshotSlots(this.state.slots);
    const activeId = this.state.activeId;
    const fresh = makeDefaultState();
    this.state.slots = fresh.slots;
    this.state.activeId = activeId;
    this.recompute();
    if (this.pushUndo(prev)) {
      this.scheduleSave(true);
    }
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

      // Sliders (bottom-left 80%)
      let hitSlider = false;
      for (const ch of ['h', 's', 'l']) {
        const r = this.sliderRects[ch];
        const expanded = { x: r.x - 12, y: r.y - 10, w: r.w + 24, h: r.h + 20 };
        if (hitTest(expanded, t.x, t.y)) {
          this.dragSlider = {
            pointerId: t.pointerId,
            channel: ch,
            startSnap: snapshotSlots(this.state.slots),
          };
          this.setChannelFromX(ch, t.x);
          hitSlider = true;
          break;
        }
      }
      if (hitSlider) continue;

      // Vertical action column (bottom-right 20%)
      if (hitTest(this.btnRects.auto, t.x, t.y)) {
        this.resetActiveToAuto();
        continue;
      }
      if (hitTest(this.btnRects.shuffle, t.x, t.y)) {
        this.shuffleAnchor();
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
      if (hitTest(this.btnRects.reset, t.x, t.y)) {
        this.resetAll();
        continue;
      }

      // Slot selector rows (upper-left merged panel)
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

  onPointerUp(x, y, e) {
    if (this.fw.screen !== 'play') return;
    if (this.dragSlider && (!e || e.pointerId === this.dragSlider.pointerId)) {
      this.commitDragIfActive();
      return;
    }
    if (hitTest(this.copyHeaderRect, x, y)) {
      this.triggerCopy();
    }
  }

  updateHud() {
    const id = this.state.activeId;
    const meta = SLOTS.find((s) => s.id === id);
    const info = this.resolved[id];
    const manualCount = this.getManualCount();
    const key = `${id}|${info.hex}|${info.mode}|${manualCount}|${this.saveStatus}|${this.copyStatus}|${this.undoStack.length}|${this.redoStack.length}`;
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
    const bgRgb = p.header.rgb;
    const isLight = isLightBg(bgRgb);
    const uiInk = contrastInk(bgRgb);
    const uiBorder = safeBorder(bgRgb);

    roundRect(ctx, Q_LIST.x, Q_LIST.y, Q_LIST.w, Q_LIST.h, 22);
    ctx.fillStyle = p.header.hex;
    ctx.fill();
    ctx.lineWidth = 3;
    ctx.strokeStyle = safeBorder(bgRgb, true);
    ctx.stroke();

    drawSafeText(ctx, 'COLORS', Q_LIST.x + 18, Q_LIST.y + 27, uiInk, '700 16px system-ui, sans-serif');

    // Copy pill in header bar (tap header to copy CSS)
    const copied = this.copyStatus === 'copied' && this.copyTimer > 0;
    const blocked = this.copyStatus === 'blocked' && this.copyTimer > 0;
    const pillLabel = copied ? 'Copied!' : blocked ? 'Blocked' : 'Copy CSS';
    const pillW = copied || blocked ? 88 : 96;
    const pillX = Q_LIST.x + Q_LIST.w - 14 - pillW;
    const pillY = Q_LIST.y + 13;
    roundRect(ctx, pillX, pillY, pillW, 28, 14);
    ctx.fillStyle = copied ? p.primary1.hex : blocked ? p.primary2.hex : (isLight ? 'rgba(17, 24, 39, 0.14)' : 'rgba(241, 245, 249, 0.18)');
    ctx.fill();
    ctx.lineWidth = 1.5;
    ctx.strokeStyle = uiBorder;
    ctx.stroke();
    const pillInk = copied ? contrastInk(p.primary1.rgb) : blocked ? contrastInk(p.primary2.rgb) : uiInk;
    drawSafeText(ctx, pillLabel, pillX + pillW / 2, pillY + 14, pillInk, '700 12px system-ui, sans-serif', 'center');

    // 8 unified slot + hex rows
    for (const s of SLOTS) {
      const r = this.slotRects[s.id];
      const info = p[s.id];
      const selected = this.state.activeId === s.id;
      const isManual = info.mode === 'manual';

      roundRect(ctx, r.x, r.y, r.w, r.h, 10);
      ctx.fillStyle = selected
        ? (isLight ? 'rgba(17, 24, 39, 0.14)' : 'rgba(241, 245, 249, 0.18)')
        : 'transparent';
      ctx.fill();
      if (selected) {
        ctx.lineWidth = 2;
        ctx.strokeStyle = SAFE_DARK;
        ctx.stroke();
        ctx.lineWidth = 1.5;
        ctx.strokeStyle = SAFE_LIGHT;
        ctx.stroke();
      }

      // Color swatch
      const sw = r.h - 8;
      roundRect(ctx, r.x + 6, r.y + 4, sw + 10, sw, 8);
      ctx.fillStyle = info.hex;
      ctx.fill();
      ctx.lineWidth = 1.5;
      ctx.strokeStyle = uiBorder;
      ctx.stroke();

      const cy = r.y + r.h / 2;
      drawSafeText(ctx, s.label, r.x + sw + 28, cy, uiInk, '700 16px system-ui, sans-serif');
      drawSafeText(ctx, info.hex, r.x + r.w - 46, cy, uiInk, '600 16px ui-monospace, SFMono-Regular, Menlo, monospace', 'right');

      // A / M badge (same rule for every slot including BG 1)
      roundRect(ctx, r.x + r.w - 36, cy - 11, 28, 22, 6);
      ctx.fillStyle = isManual ? p.primary1.hex : (isLight ? 'rgba(17, 24, 39, 0.14)' : 'rgba(241, 245, 249, 0.18)');
      ctx.fill();
      ctx.lineWidth = 1;
      ctx.strokeStyle = uiBorder;
      ctx.stroke();
      const bInk = isManual ? contrastInk(p.primary1.rgb) : uiInk;
      drawSafeText(ctx, isManual ? 'M' : 'A', r.x + r.w - 22, cy, bInk, '700 12px system-ui, sans-serif', 'center');
    }
  }

  drawPreviewPanel(ctx, p) {
    // Upper-right showcase uses all 8 real palette colors and strictly bright/dark ink
    const Q = Q_PREVIEW;
    ctx.save();
    roundRect(ctx, Q.x, Q.y, Q.w, Q.h, 22);
    const g = ctx.createLinearGradient(Q.x, Q.y, Q.x + Q.w, Q.y + Q.h);
    g.addColorStop(0, p.bg1.hex);
    g.addColorStop(1, p.bg2.hex);
    ctx.fillStyle = g;
    ctx.fill();
    ctx.clip();

    // Header bar
    const hh = 60;
    ctx.fillStyle = p.header.hex;
    ctx.fillRect(Q.x, Q.y, Q.w, hh);
    ctx.strokeStyle = p.border.hex;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(Q.x, Q.y + hh);
    ctx.lineTo(Q.x + Q.w, Q.y + hh);
    ctx.stroke();

    drawSafeText(ctx, 'Web Games', Q.x + 20, Q.y + hh / 2 + 1, paletteInk(p.header.rgb, p), '700 22px system-ui, -apple-system, sans-serif');

    // Accent dots in header
    ctx.fillStyle = p.primary1.hex;
    ctx.beginPath(); ctx.arc(Q.x + Q.w - 50, Q.y + hh / 2, 9, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = p.primary2.hex;
    ctx.beginPath(); ctx.arc(Q.x + Q.w - 26, Q.y + hh / 2, 9, 0, Math.PI * 2); ctx.fill();

    // Mini 3x2 tile grid
    const gx = Q.x + 22;
    const gy = Q.y + hh + 24;
    const gw = Q.w - 44;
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

      const tileInk = paletteInk(i % 2 === 0 ? p.dark.rgb : p.header.rgb, p);
      drawSafeText(ctx, tileTitles[i], cx, ty + tileSize - 15, tileInk, '600 12px system-ui, sans-serif', 'center');
    }

    // Bottom palette swatch strip
    const stripY = Q.y + Q.h - 46;
    const stripW = (Q.w - 44 - 18) / 4;
    const stripItems = [
      { label: 'Pri 1', info: p.primary1 },
      { label: 'Pri 2', info: p.primary2 },
      { label: 'Bright', info: p.bright },
      { label: 'Dark', info: p.dark },
    ];
    stripItems.forEach((item, idx) => {
      const sx = Q.x + 22 + idx * (stripW + 6);
      roundRect(ctx, sx, stripY, stripW, 28, 8);
      ctx.fillStyle = item.info.hex;
      ctx.fill();
      ctx.lineWidth = 1.5;
      ctx.strokeStyle = p.border.hex;
      ctx.stroke();
      drawSafeText(ctx, item.label, sx + stripW / 2, stripY + 14, paletteInk(item.info.rgb, p), '700 11px system-ui, sans-serif', 'center');
    });

    ctx.restore();

    roundRect(ctx, Q.x, Q.y, Q.w, Q.h, 22);
    ctx.lineWidth = 6;
    ctx.strokeStyle = p.border.hex;
    ctx.stroke();
  }

  drawPickerPanel(ctx, p) {
    const bgRgb = p.header.rgb;
    const isLight = isLightBg(bgRgb);
    const uiInk = contrastInk(bgRgb);
    const uiBorder = safeBorder(bgRgb);

    roundRect(ctx, Q_PICKER.x, Q_PICKER.y, Q_PICKER.w, Q_PICKER.h, 22);
    ctx.fillStyle = p.header.hex;
    ctx.fill();
    ctx.lineWidth = 3;
    ctx.strokeStyle = safeBorder(bgRgb, true);
    ctx.stroke();

    const id = this.state.activeId;
    const meta = SLOTS.find((s) => s.id === id);
    const active = p[id];
    const isManual = active.mode === 'manual';

    // Header: large active swatch + label + hex + AUTO/MANUAL pill
    roundRect(ctx, Q_PICKER.x + 22, Q_PICKER.y + 18, 56, 56, 14);
    ctx.fillStyle = active.hex;
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = safeBorder(bgRgb, true);
    ctx.stroke();

    drawSafeText(ctx, meta.label, Q_PICKER.x + 92, Q_PICKER.y + 34, uiInk, '700 24px system-ui, sans-serif');
    drawSafeText(ctx, active.hex, Q_PICKER.x + 92, Q_PICKER.y + 62, uiInk, '600 19px ui-monospace, SFMono-Regular, Menlo, monospace');

    const badgeW = 104;
    const badgeX = Q_PICKER.x + Q_PICKER.w - 22 - badgeW;
    roundRect(ctx, badgeX, Q_PICKER.y + 28, badgeW, 34, 17);
    ctx.fillStyle = isManual ? p.primary1.hex : (isLight ? 'rgba(17, 24, 39, 0.14)' : 'rgba(241, 245, 249, 0.18)');
    ctx.fill();
    ctx.lineWidth = 1.5;
    ctx.strokeStyle = uiBorder;
    ctx.stroke();
    drawSafeText(ctx, isManual ? 'MANUAL' : 'AUTO', badgeX + badgeW / 2, Q_PICKER.y + 45, isManual ? contrastInk(p.primary1.rgb) : uiInk, '700 13px system-ui, sans-serif', 'center');

    // 3 wide HSL bars
    const cur = active.hsl;
    for (const ch of ['h', 's', 'l']) {
      const r = this.sliderRects[ch];
      const val = Math.round(ch === 'h' ? cur.h : ch === 's' ? cur.s : cur.l);
      drawSafeText(ctx, r.label, Q_PICKER.x + 38, r.y + r.h / 2, uiInk, '700 22px system-ui, sans-serif', 'center');

      ctx.save();
      roundRect(ctx, r.x, r.y, r.w, r.h, 14);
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
      ctx.strokeStyle = safeBorder(bgRgb, true);
      ctx.stroke();
      ctx.restore();

      // Thumb marker
      const frac = clamp(val / r.max, 0, 1);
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
    const bgRgb = p.header.rgb;
    const isLight = isLightBg(bgRgb);
    const neutralFill = isLight ? '#e2e8f0' : '#1e293b';
    const neutralInk = isLight ? SAFE_DARK : SAFE_LIGHT;

    roundRect(ctx, Q_ACTIONS.x, Q_ACTIONS.y, Q_ACTIONS.w, Q_ACTIONS.h, 22);
    ctx.fillStyle = p.header.hex;
    ctx.fill();
    ctx.lineWidth = 3;
    ctx.strokeStyle = safeBorder(bgRgb, true);
    ctx.stroke();

    const active = p[this.state.activeId];
    const canAuto = active.mode === 'manual';
    const canUndo = this.undoStack.length > 0;
    const canRedo = this.redoStack.length > 0;

    const defs = [
      { key: 'auto', enabled: canAuto, fill: canAuto ? p.primary1.hex : neutralFill, ink: canAuto ? contrastInk(p.primary1.rgb) : neutralInk },
      { key: 'shuffle', enabled: true, fill: p.primary2.hex, ink: contrastInk(p.primary2.rgb) },
      { key: 'undo', enabled: canUndo, fill: neutralFill, ink: neutralInk },
      { key: 'redo', enabled: canRedo, fill: neutralFill, ink: neutralInk },
      { key: 'reset', enabled: true, fill: neutralFill, ink: neutralInk },
    ];

    for (const d of defs) {
      const r = this.btnRects[d.key];
      ctx.save();
      if (!d.enabled) ctx.globalAlpha = 0.35;
      roundRect(ctx, r.x, r.y, r.w, r.h, 14);
      ctx.fillStyle = d.fill;
      ctx.fill();
      ctx.lineWidth = 2;
      ctx.strokeStyle = safeBorder(bgRgb, true);
      ctx.stroke();
      drawSafeText(ctx, r.label, r.x + r.w / 2, r.y + r.h / 2, d.ink, '700 18px system-ui, sans-serif', 'center');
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
};
