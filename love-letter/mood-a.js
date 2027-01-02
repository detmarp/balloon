// Reusable canvas UI mood board class ("MoodA").
// Pure canvas drawing helpers with zero DOM/HTML dependencies and no hardcoded viewport width.
// Alternative mood boards can implement the same class API so scenes can swap themes cleanly.

export const MOOD_A_DEFAULT_PALETTE = Object.freeze({
  primary: '#D92B2B',
  secondary: '#FFAE19',
  header: '#EAD8B5',
  border: '#8A5E38',
  bg: '#F7EFE0',
  surface: '#DBC499',
  bright: '#FFFDF7',
  dark: '#3D2314',
  highlight: '#0B5EC7',
  fontDisplay: '"Averia Serif Libre", Georgia, serif',
  fontBody: '"Cantarell", system-ui, -apple-system, sans-serif',
});
// Phone readability note: ~32px in 800x1067 logical coords (main menu Continue/Play/Settings buttons)
// is the practical minimum font size on a phone screen.

// ---- Color helpers (algorithmic derivation from the base palette) ----

function parseHex(hex) {
  const h = hex.replace('#', '');
  const full = h.length === 3 ? h.split('').map((c) => c + c).join('') : h;
  const n = parseInt(full, 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

function toHex(r, g, b) {
  const clamp = (v) => Math.max(0, Math.min(255, Math.round(v)));
  return '#' + [clamp(r), clamp(g), clamp(b)].map((v) => v.toString(16).padStart(2, '0')).join('');
}

export function mixHex(hexA, hexB, t) {
  const [r1, g1, b1] = parseHex(hexA);
  const [r2, g2, b2] = parseHex(hexB);
  return toHex(r1 + (r2 - r1) * t, g1 + (g2 - g1) * t, b1 + (b2 - b1) * t);
}

export function withAlpha(hex, alpha) {
  const [r, g, b] = parseHex(hex);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

// Shifts lightness/saturation of a hex color in HSL space (derived strictly from its own RGB).
export function brightenHex(hex, { lBoost = 0.16, sBoost = 0.10 } = {}) {
  const [r0, g0, b0] = parseHex(hex).map((v) => v / 255);
  const max = Math.max(r0, g0, b0);
  const min = Math.min(r0, g0, b0);
  let h = 0;
  let s = 0;
  let l = (max + min) / 2;
  if (max !== min) {
    const d = max - min;
    s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
    if (max === r0) h = ((g0 - b0) / d + (g0 < b0 ? 6 : 0)) / 6;
    else if (max === g0) h = ((b0 - r0) / d + 2) / 6;
    else h = ((r0 - g0) / d + 4) / 6;
  }
  s = Math.max(0, Math.min(1, s + sBoost));
  l = Math.max(0, Math.min(1, l + lBoost));
  const hue2rgb = (p, q, t) => {
    let tt = t;
    if (tt < 0) tt += 1;
    if (tt > 1) tt -= 1;
    if (tt < 1 / 6) return p + (q - p) * 6 * tt;
    if (tt < 1 / 2) return q;
    if (tt < 2 / 3) return p + (q - p) * (2 / 3 - tt) * 6;
    return p;
  };
  let r, g, b;
  if (s === 0) {
    r = g = b = l;
  } else {
    const q = l < 0.5 ? l * (1 + s) : l + s - l * s;
    const p = 2 * l - q;
    r = hue2rgb(p, q, h + 1 / 3);
    g = hue2rgb(p, q, h);
    b = hue2rgb(p, q, h - 1 / 3);
  }
  return toHex(r * 255, g * 255, b * 255);
}

export function deriveMoodColors(palette) {
  const p = palette;
  const ctaSwirl = brightenHex(p.highlight, { lBoost: 0.16, sBoost: 0.12 });
  const ctaSwirlBright = brightenHex(p.highlight, { lBoost: 0.25, sBoost: 0.15 });
  return Object.freeze({
    highlightBright: p.highlight,
    highlightSubdued: withAlpha(p.highlight, 0.58),
    highlightGlow: withAlpha(p.highlight, 0.65),
    highlightHalo: withAlpha(ctaSwirl, 0.20),
    ctaSwirl,
    ctaSwirlBright,

    primaryPressed: mixHex(p.primary, p.dark, 0.20),
    primaryAway: mixHex(p.primary, p.bg, 0.34),

    secondaryPressed: mixHex(p.secondary, p.dark, 0.16),
    secondaryAway: mixHex(p.secondary, p.bg, 0.30),

    headerPressed: mixHex(p.header, p.border, 0.28),
    headerAway: mixHex(p.header, p.bright, 0.35),

    brightPressed: mixHex(p.bright, p.surface, 0.45),
    brightAway: mixHex(p.bright, p.bg, 0.45),

    textAwayDark: withAlpha(p.dark, 0.56),
    textAwayBright: withAlpha(p.bright, 0.72),
    pulpFringe: withAlpha(p.bright, 0.50),
    insetBorder: withAlpha(p.border, 0.36),
    toggleBorder: withAlpha(p.border, 0.52),
    slotFill: withAlpha(p.dark, 0.08),
    slotStroke: withAlpha(p.dark, 0.32),
  });
}

// ---- Geometry & text helpers ----

export function roundRect(g, x, y, w, h, r) {
  const rr = Math.min(r, w / 2, h / 2);
  g.beginPath();
  g.moveTo(x + rr, y);
  g.lineTo(x + w - rr, y);
  g.quadraticCurveTo(x + w, y, x + w, y + rr);
  g.lineTo(x + w, y + h - rr);
  g.quadraticCurveTo(x + w, y + h, x + w - rr, y + h);
  g.lineTo(x + rr, y + h);
  g.quadraticCurveTo(x, y + h, x, y + h - rr);
  g.lineTo(x, y + rr);
  g.quadraticCurveTo(x, y, x + rr, y);
  g.closePath();
}

export function pointInRect(px, py, r) {
  return Boolean(r) && px >= r.x && px <= r.x + r.w && py >= r.y && py <= r.y + r.h;
}

function wrapLines(g, text, maxWidth) {
  const words = text.split(/\s+/);
  const lines = [];
  let current = '';
  for (const word of words) {
    const test = current ? `${current} ${word}` : word;
    if (g.measureText(test).width <= maxWidth) {
      current = test;
    } else {
      if (current) lines.push(current);
      current = word;
    }
  }
  if (current) lines.push(current);
  return lines;
}

function hashNoise(i, seed = 1) {
  const n = Math.sin(i * 127.1 + seed * 311.7) * 43758.5453123;
  return n - Math.floor(n); // 0..1
}

// Continuous macro tear profile so coarse shadow and fine fiber edge stay aligned.
function macroTear(s, amp, seed) {
  const w1 = Math.sin(s * 0.043 + seed * 1.7) * amp * 0.55;
  const w2 = Math.sin(s * 0.117 + seed * 4.3) * amp * 0.30;
  const w3 = Math.cos(s * 0.231 + seed * 2.9) * amp * 0.15;
  return w1 + w2 + w3;
}

// Traces a torn-paper edge from (xStart, yStart) to (xEnd, yEnd).
// detail: 'coarse' (macro silhouette for drop shadow) | 'fine' (macro + fine construction-paper fibers)
function traceTornEdge(g, xStart, yStart, xEnd, yEnd, { amp = 3.6, seed = 1, detail = 'fine' } = {}) {
  const dx = xEnd - xStart;
  const dy = yEnd - yStart;
  const dist = Math.hypot(dx, dy);
  const step = detail === 'coarse' ? 14 : 2.5;
  const segs = Math.max(6, Math.round(dist / step));
  for (let i = 1; i < segs; i++) {
    const t = i / segs;
    const s = t * dist;
    const baseX = xStart + dx * t;
    const baseY = yStart + dy * t;
    let off = macroTear(s, amp, seed);
    if (detail === 'fine') {
      const med = (hashNoise(Math.floor(s / 7), seed + 5) - 0.5) * amp * 0.65;
      const fiber = (hashNoise(i, seed + 13) - 0.5) * amp * 0.58;
      // Occasional tiny jagged paper tuft
      const tuftSeed = hashNoise(i * 2 + 11, seed + 23);
      const tuft = tuftSeed > 0.86 ? (tuftSeed - 0.86) * 14 * (hashNoise(i, seed + 31) > 0.5 ? 1 : -1) : 0;
      off += med + fiber + tuft;
    }
    g.lineTo(baseX, baseY + off);
  }
  g.lineTo(xEnd, yEnd);
}

// Traces a tapered elliptical swirl ribbon: pointy front tip (t=1), slightly split tail (t=0).
function traceSwirlSegment(g, rx, ry, startAngle, endAngle, maxHalfW, steps = 28) {
  const outer = [];
  const inner = [];
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const a = startAngle + (endAngle - startAngle) * t;
    const ca = Math.cos(a);
    const sa = Math.sin(a);
    // Swell gently through the middle, taper sharply to a point at the front (t = 1)
    const widthFactor = t < 0.72
      ? 0.58 + 0.42 * Math.sin((t / 0.72) * (Math.PI / 2))
      : Math.pow(Math.max(0, (1 - t) / 0.28), 0.85);
    const hw = maxHalfW * widthFactor;

    // Outward normal on ellipse (rx*cos a, ry*sin a) is (ry*cos a, rx*sin a)
    const nx0 = ry * ca;
    const ny0 = rx * sa;
    const nLen = Math.hypot(nx0, ny0) || 1;
    const nx = nx0 / nLen;
    const ny = ny0 / nLen;

    const px = rx * ca;
    const py = ry * sa;
    outer.push([px + nx * hw, py + ny * hw]);
    inner.push([px - nx * hw, py - ny * hw]);
  }

  // Slightly split swallowtail notch indented forward along the midline at t=0
  const notchAngle = startAngle + (endAngle - startAngle) * 0.085;
  const notch = [rx * Math.cos(notchAngle), ry * Math.sin(notchAngle)];

  g.beginPath();
  g.moveTo(outer[0][0], outer[0][1]);
  for (let i = 1; i < outer.length; i++) g.lineTo(outer[i][0], outer[i][1]);
  for (let i = inner.length - 2; i >= 0; i--) g.lineTo(inner[i][0], inner[i][1]);
  g.lineTo(notch[0], notch[1]);
  g.closePath();
}

// ---- Reusable touch-state tracker for canvas controls ----

export class ControlInput {
  constructor() {
    this._targets = new Map(); // id -> rect
    this._active = null; // { id, pointerId, state: 'pressed' | 'away' }
  }

  // Replace the map of hit targets (called after each draw pass).
  setTargets(targets = {}) {
    this._targets.clear();
    for (const [id, rect] of Object.entries(targets)) {
      if (rect) this._targets.set(id, rect);
    }
  }

  getState(id) {
    return this._active && this._active.id === id ? this._active.state : 'idle';
  }

  isActive() {
    return Boolean(this._active);
  }

  // Returns true if state changed and caller should redraw.
  onDown(x, y, pointerId) {
    if (this._active) return false;
    for (const [id, rect] of this._targets.entries()) {
      if (pointInRect(x, y, rect)) {
        this._active = { id, pointerId, state: 'pressed' };
        return true;
      }
    }
    return false;
  }

  // Returns true if state changed and caller should redraw.
  onMove(x, y, pointerId) {
    if (!this._active || this._active.pointerId !== pointerId) return false;
    const rect = this._targets.get(this._active.id);
    const next = pointInRect(x, y, rect) ? 'pressed' : 'away';
    if (next !== this._active.state) {
      this._active.state = next;
      return true;
    }
    return false;
  }

  // Returns { changed, activated } where activated is the control id if released inside its rect.
  onUp(x, y, pointerId) {
    if (!this._active || this._active.pointerId !== pointerId) {
      return { changed: false, activated: null };
    }
    const { id } = this._active;
    const rect = this._targets.get(id);
    const activated = pointInRect(x, y, rect) ? id : null;
    this._active = null;
    return { changed: true, activated };
  }

  onCancel(pointerId) {
    if (!this._active || this._active.pointerId !== pointerId) return false;
    this._active = null;
    return true;
  }

  reset() {
    const had = Boolean(this._active);
    this._active = null;
    return had;
  }
}

// ---- MoodA class ----

export class MoodA {
  constructor(paletteOverrides = {}, { flourish = true } = {}) {
    this.palette = Object.freeze({ ...MOOD_A_DEFAULT_PALETTE, ...paletteOverrides });
    this.colors = deriveMoodColors(this.palette);
    this.flourish = Boolean(flourish);
  }

  // Shared helper methods on the instance for swappable mood boards
  roundRect(g, x, y, w, h, r) {
    return roundRect(g, x, y, w, h, r);
  }

  pointInRect(px, py, r) {
    return pointInRect(px, py, r);
  }

  createInput() {
    return new ControlInput();
  }

  _shadow(alpha) {
    return withAlpha(this.palette.dark, alpha);
  }

  drawLabel(g, x, y, text, opts = {}) {
    const {
      color = this.palette.border,
      align = 'left',
      size = 13,
    } = opts;
    g.save();
    g.fillStyle = color;
    g.font = `700 ${size}px ${this.palette.fontBody}`;
    g.textAlign = align;
    g.textBaseline = 'bottom';
    g.fillText(text.toUpperCase(), x, y);
    g.restore();
  }

  drawHeaderBar(g, x, y, w, h, {
    title = 'Header Bar',
    backState = 'idle',
    menuState = 'idle',
    showBack = true,
    showMenu = true,
    backLabel = 'Back',
    flourish = this.flourish,
  } = {}) {
    const p = this.palette;
    const c = this.colors;
    g.save();

    if (flourish) {
      // Pass 1: Drop shadow true to the torn macro edge (less detail)
      g.save();
      g.shadowColor = this._shadow(0.28);
      g.shadowBlur = 10;
      g.shadowOffsetX = 0;
      g.shadowOffsetY = 5;
      g.beginPath();
      g.moveTo(x, y);
      g.lineTo(x + w, y);
      g.lineTo(x + w, y + h);
      traceTornEdge(g, x + w, y + h, x, y + h, { amp: 3.4, seed: 3, detail: 'coarse' });
      g.closePath();
      g.fillStyle = p.header;
      g.fill();
      g.restore();

      // Pass 2: Fine fiber torn paper edge on top
      g.beginPath();
      g.moveTo(x, y);
      g.lineTo(x + w, y);
      g.lineTo(x + w, y + h);
      traceTornEdge(g, x + w, y + h, x, y + h, { amp: 3.4, seed: 3, detail: 'fine' });
      g.closePath();
      g.fillStyle = p.header;
      g.fill();

      // Subtle pale pulp fringe along the torn bottom edge
      g.save();
      g.beginPath();
      g.moveTo(x + w, y + h);
      traceTornEdge(g, x + w, y + h, x, y + h, { amp: 3.4, seed: 3, detail: 'fine' });
      g.strokeStyle = c.pulpFringe;
      g.lineWidth = 1;
      g.stroke();
      g.restore();
    } else {
      g.save();
      g.shadowColor = this._shadow(0.22);
      g.shadowBlur = 8;
      g.shadowOffsetX = 0;
      g.shadowOffsetY = 3;
      g.fillStyle = p.header;
      g.fillRect(x, y, w, h);
      g.restore();
    }

    const padX = Math.max(20, Math.round(w * 0.035));
    const cy = y + h / 2;
    const btnH = Math.round(h * 0.68);

    // Optional Back button on left
    let backRect = null;
    if (showBack) {
      const backW = 132;
      backRect = { x: x + padX - 10, y: cy - btnH / 2, w: backW, h: btnH };

      if (backState !== 'idle') {
        g.save();
        roundRect(g, backRect.x, backRect.y, backRect.w, backRect.h, 10);
        g.fillStyle = backState === 'pressed' ? c.headerPressed : c.headerAway;
        g.fill();
        g.restore();
      }

      const backFg = backState === 'away' ? c.textAwayDark : p.dark;
      g.strokeStyle = backFg;
      g.lineWidth = Math.max(3.5, Math.round(h * 0.056));
      g.lineCap = 'round';
      g.lineJoin = 'round';
      const chH = Math.round(h * 0.27);
      const chW = Math.round(chH * 0.58);
      const bx = x + padX;
      g.beginPath();
      g.moveTo(bx + chW, cy - chH);
      g.lineTo(bx, cy);
      g.lineTo(bx + chW, cy + chH);
      g.stroke();

      g.fillStyle = backFg;
      g.font = `700 ${Math.round(h * 0.41)}px ${p.fontBody}`;
      g.textAlign = 'left';
      g.textBaseline = 'middle';
      g.fillText(backLabel, bx + chW + 10, cy + 1);
    }

    // Centered title
    if (title) {
      g.fillStyle = p.dark;
      g.font = `700 ${Math.round(h * 0.56)}px ${p.fontDisplay}`;
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.fillText(title, x + w / 2, cy + 1);
    }

    // Optional Hamburger menu button on right
    let menuRect = null;
    if (showMenu) {
      const iconW = Math.round(h * 0.42);
      const barH = Math.max(3, Math.round(h * 0.058));
      const gap = Math.round(h * 0.13);
      const ix = x + w - padX - iconW;
      const menuPad = 12;
      menuRect = {
        x: ix - menuPad,
        y: cy - btnH / 2,
        w: iconW + menuPad * 2,
        h: btnH,
      };

      if (menuState !== 'idle') {
        g.save();
        roundRect(g, menuRect.x, menuRect.y, menuRect.w, menuRect.h, 10);
        g.fillStyle = menuState === 'pressed' ? c.headerPressed : c.headerAway;
        g.fill();
        g.restore();
      }

      g.fillStyle = menuState === 'away' ? c.textAwayDark : p.dark;
      for (let i = -1; i <= 1; i++) {
        roundRect(g, ix, cy + i * gap - barH / 2, iconW, barH, barH / 2);
        g.fill();
      }
    }

    g.restore();
    return { backRect, menuRect };
  }

  // Classic 4-point hypocycloid starburst (concave diamond).
  drawStarburst(g, cx, cy, r, { color = this.palette.secondary, rot = 0 } = {}) {
    g.save();
    g.translate(cx, cy);
    if (rot) g.rotate(rot);
    g.beginPath();
    g.moveTo(0, -r);
    g.quadraticCurveTo(0, 0, r, 0);
    g.quadraticCurveTo(0, 0, 0, r);
    g.quadraticCurveTo(0, 0, -r, 0);
    g.quadraticCurveTo(0, 0, 0, -r);
    g.closePath();
    g.fillStyle = color;
    g.fill();
    g.restore();
  }

  // Pair of starbursts (small + even smaller) with optional periodic dance animation.
  drawStarburstPair(g, x, y, r = 11, {
    color = this.palette.secondary,
    now = 0,
    dance = false,
    phase = 0,
    dx = 12,
    dy = 10,
  } = {}) {
    let scaleA = 1;
    let rotA = 0;
    let bobA = 0;
    let scaleB = 1;
    let rotB = 0.12;
    let bobB = 0;

    if (dance) {
      const period = 2800;
      const local = ((now || 0) + phase) % period;
      if (local < 750) {
        const p = local / 750;
        const env = Math.sin(p * Math.PI);
        scaleA = 1 + env * 0.24 * (0.7 + 0.3 * Math.sin(p * Math.PI * 4));
        rotA = env * 0.32 * Math.sin(p * Math.PI * 6);
        bobA = -env * 2.5 * Math.abs(Math.sin(p * Math.PI * 2));

        const pB = Math.max(0, Math.min(1, (local - 120) / 630));
        const envB = Math.sin(pB * Math.PI);
        scaleB = 1 + envB * 0.30 * (0.65 + 0.35 * Math.sin(pB * Math.PI * 4));
        rotB = 0.12 - envB * 0.38 * Math.sin(pB * Math.PI * 6);
        bobB = -envB * 2 * Math.abs(Math.sin(pB * Math.PI * 2));
      }
    }

    this.drawStarburst(g, x, y + bobA, r * scaleA, { color, rot: rotA });
    this.drawStarburst(g, x + dx, y + dy + bobB, r * 0.56 * scaleB, { color, rot: rotB });
  }

  // touchState: 'idle' | 'pressed' | 'away'
  // variant: 'primary' | 'secondary' (secondary keeps bevel flourish but omits starbursts)
  drawLargeButton(g, x, y, w, h, {
    label = '',
    touchState = 'idle',
    flourish = this.flourish,
    variant = 'primary',
    fontSize = null,
  } = {}) {
    const p = this.palette;
    const c = this.colors;
    const r = Math.min(18, h * 0.24);
    const isPressed = touchState === 'pressed';
    const isAway = touchState === 'away';
    const isSecondary = variant === 'secondary';
    const dy = isPressed ? 4 : isAway ? 1 : 0;

    g.save();

    if (isPressed) {
      g.shadowColor = this._shadow(0.26);
      g.shadowBlur = 5;
      g.shadowOffsetX = 0;
      g.shadowOffsetY = 2;
    } else if (isAway) {
      g.shadowColor = this._shadow(0.12);
      g.shadowBlur = 4;
      g.shadowOffsetX = 0;
      g.shadowOffsetY = 1;
    } else {
      g.shadowColor = this._shadow(0.28);
      g.shadowBlur = 12;
      g.shadowOffsetX = 0;
      g.shadowOffsetY = 5;
    }

    roundRect(g, x, y + dy, w, h, r);
    if (isSecondary) {
      if (isPressed) g.fillStyle = c.secondaryPressed;
      else if (isAway) g.fillStyle = c.secondaryAway;
      else g.fillStyle = p.secondary;
    } else {
      if (isPressed) g.fillStyle = c.primaryPressed;
      else if (isAway) g.fillStyle = c.primaryAway;
      else g.fillStyle = p.primary;
    }
    g.fill();
    g.shadowColor = 'transparent';

    // Flourish: crisp top/left light bevel and bottom/right shaded bevel
    if (flourish) {
      g.save();
      roundRect(g, x, y + dy, w, h, r);
      g.clip();

      g.fillStyle = withAlpha(p.bright, isSecondary ? 0.44 : 0.30);
      g.fillRect(x, y + dy, w, 4);
      g.fillRect(x, y + dy, 4, h);

      g.fillStyle = this._shadow(isSecondary ? 0.22 : 0.28);
      g.fillRect(x, y + dy + h - 5, w, 5);
      g.fillRect(x + w - 5, y + dy, 5, h);
      g.restore();

      // Corner starburst pairs on primary button only
      if (!isSecondary) {
        this.drawStarburstPair(g, x + w - 26, y + dy + 20, 9, {
          color: p.secondary,
          dx: 10,
          dy: 8,
        });
        this.drawStarburstPair(g, x + 26, y + dy + h - 22, 7.5, {
          color: p.bright,
          dx: -9,
          dy: -8,
        });
      }
    }

    if (label) {
      if (isSecondary) {
        g.fillStyle = isAway ? c.textAwayDark : p.dark;
      } else {
        g.fillStyle = isAway ? c.textAwayBright : p.bright;
      }
      const fs = fontSize || Math.round(Math.min(h * 0.38, w * 0.16));
      g.font = `700 ${fs}px ${p.fontDisplay}`;
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.fillText(label, x + w / 2, y + dy + h / 2 + 1);
    }
    g.restore();
  }

  drawTextArea(g, x, y, w, h, { display = '', body = '', flourish = this.flourish } = {}) {
    const p = this.palette;
    const c = this.colors;
    const pad = Math.max(20, Math.round(w * 0.035));
    g.save();

    roundRect(g, x, y, w, h, 14);
    g.fillStyle = p.bright;
    g.fill();

    // Flourish: subtle inset inner border
    if (flourish) {
      roundRect(g, x + 9, y + 9, w - 18, h - 18, 9);
      g.lineWidth = 1;
      g.strokeStyle = c.insetBorder;
      g.stroke();
    }

    let cy = y + pad;
    if (display) {
      const displaySize = Math.round(Math.min(38, Math.max(24, w * 0.052)));
      g.fillStyle = p.dark;
      g.font = `700 ${displaySize}px ${p.fontDisplay}`;
      g.textAlign = 'left';
      g.textBaseline = 'top';
      g.fillText(display, x + pad, cy);
      cy += displaySize + 10;

      if (flourish) {
        // Single slightly curved tapered paintbrush stroke
        const uw = Math.min(126, w * 0.32);
        const sx = x + pad;
        const by = cy + 3;
        g.save();
        g.beginPath();
        g.moveTo(sx, by);
        g.quadraticCurveTo(sx + uw * 0.45, by - 4.5, sx + uw, by + 1.5);
        g.quadraticCurveTo(sx + uw * 0.50, by + 1.5, sx, by + 4.8);
        g.closePath();
        g.fillStyle = p.secondary;
        g.fill();
        g.restore();
        cy += 19;
      } else {
        g.fillStyle = p.secondary;
        g.fillRect(x + pad, cy, Math.min(82, w * 0.16), 4);
        cy += 18;
      }
    }

    if (body) {
      const bodySize = Math.round(Math.min(20, Math.max(15, w * 0.028)));
      const lineH = Math.round(bodySize * 1.48);
      g.fillStyle = p.dark;
      g.font = `400 ${bodySize}px ${p.fontBody}`;
      g.textAlign = 'left';
      g.textBaseline = 'top';
      const lines = wrapLines(g, body, w - pad * 2);
      for (const line of lines) {
        if (cy + lineH > y + h - pad / 2) break;
        g.fillText(line, x + pad, cy);
        cy += lineH;
      }
    }
    g.restore();
  }

  drawPlaySurface(g, x, y, w, h) {
    const p = this.palette;
    const r = 20;
    g.save();

    roundRect(g, x, y, w, h, r);
    g.fillStyle = p.surface;
    g.fill();

    const cx = x + w / 2;
    const cy = y + h / 2;
    const rad = g.createRadialGradient(cx, cy, Math.min(w, h) * 0.1, cx, cy, Math.max(w, h) * 0.68);
    rad.addColorStop(0, withAlpha(p.bright, 0.16));
    rad.addColorStop(1, this._shadow(0.14));
    g.fillStyle = rad;
    g.fill();

    g.restore();
  }

  drawSlotBox(g, x, y, w, h, { label = '' } = {}) {
    const p = this.palette;
    const c = this.colors;
    g.save();
    roundRect(g, x, y, w, h, 14);
    g.fillStyle = c.slotFill;
    g.fill();
    g.lineWidth = 1;
    g.strokeStyle = c.slotStroke;
    g.stroke();

    if (label) {
      g.fillStyle = p.dark;
      g.font = `700 16px ${p.fontBody}`;
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.fillText(label, x + w / 2, y + h / 2);
    }
    g.restore();
  }

  drawFloatingBox(g, x, y, w, h, { label = '', flourish = this.flourish } = {}) {
    const p = this.palette;
    const c = this.colors;
    g.save();

    if (flourish) {
      // Crisp corners casually cut with scissors (percentage-based so large cards stay noticeably off-kilter)
      const tlx = x - w * 0.012;
      const tly = y + h * 0.020;
      const trx = x + w + w * 0.016;
      const try_ = y - h * 0.014;
      const brx = x + w - w * 0.012;
      const bry = y + h + h * 0.014;
      const blx = x + w * 0.016;
      const bly = y + h - h * 0.014;
      const tearAmp = Math.max(3.4, h * 0.012);

      // Pass 1: Drop shadow true to the torn macro edge (less detail)
      g.save();
      g.shadowColor = this._shadow(0.34);
      g.shadowBlur = 18;
      g.shadowOffsetX = 0;
      g.shadowOffsetY = 9;
      g.beginPath();
      g.moveTo(tlx, tly);
      g.lineTo(trx, try_);
      g.lineTo(brx, bry);
      traceTornEdge(g, brx, bry, blx, bly, { amp: tearAmp, seed: 9, detail: 'coarse' });
      g.closePath();
      g.fillStyle = p.bright;
      g.fill();
      g.restore();

      // Pass 2: Fine fiber torn paper edge on top
      g.beginPath();
      g.moveTo(tlx, tly);
      g.lineTo(trx, try_);
      g.lineTo(brx, bry);
      traceTornEdge(g, brx, bry, blx, bly, { amp: tearAmp, seed: 9, detail: 'fine' });
      g.closePath();
      g.fillStyle = p.bright;
      g.fill();

      // Subtle pale pulp fringe along the torn bottom edge
      g.save();
      g.beginPath();
      g.moveTo(brx, bry);
      traceTornEdge(g, brx, bry, blx, bly, { amp: tearAmp, seed: 9, detail: 'fine' });
      g.strokeStyle = c.pulpFringe;
      g.lineWidth = 1;
      g.stroke();
      g.restore();
    } else {
      g.save();
      g.shadowColor = this._shadow(0.26);
      g.shadowBlur = 14;
      g.shadowOffsetX = 0;
      g.shadowOffsetY = 6;
      roundRect(g, x, y, w, h, 14);
      g.fillStyle = p.bright;
      g.fill();
      g.restore();
    }

    if (label) {
      g.fillStyle = p.dark;
      g.font = `700 18px ${p.fontDisplay}`;
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.fillText(label, x + w / 2, y + h / 2);
    }
    g.restore();
  }

  // touchState: 'idle' | 'pressed' | 'away'
  drawToggle(g, x, y, w, h, {
    on = false,
    touchState = 'idle',
    stateLabel = '',
    flourish = this.flourish,
  } = {}) {
    const p = this.palette;
    const c = this.colors;
    const r = h / 2;
    const isPressed = touchState === 'pressed';
    const isAway = touchState === 'away';
    const dy = isPressed ? 2 : 0;

    g.save();

    roundRect(g, x, y + dy, w, h, r);
    if (on) {
      g.fillStyle = isPressed ? c.secondaryPressed : isAway ? c.secondaryAway : p.secondary;
    } else {
      g.fillStyle = isPressed ? c.headerPressed : isAway ? c.headerAway : p.header;
    }
    g.fill();

    // Flourish: subtle outline around the toggle track
    if (flourish) {
      g.lineWidth = 1.5;
      g.strokeStyle = c.toggleBorder;
      g.stroke();
    }

    const pad = 5;
    const thumbR = h / 2 - pad;
    const baseThumbX = on ? x + w - pad - thumbR : x + pad + thumbR;
    const thumbX = isPressed ? baseThumbX + (on ? -4 : 4) : baseThumbX;
    const thumbY = y + dy + h / 2;

    g.shadowColor = this._shadow(isPressed ? 0.24 : 0.30);
    g.shadowBlur = isPressed ? 4 : 6;
    g.shadowOffsetX = 0;
    g.shadowOffsetY = isPressed ? 1 : 2;

    g.beginPath();
    g.arc(thumbX, thumbY, isPressed ? thumbR - 1 : thumbR, 0, Math.PI * 2);
    g.fillStyle = isAway ? withAlpha(p.bright, 0.80) : p.bright;
    g.fill();
    g.shadowColor = 'transparent';

    if (stateLabel) {
      g.fillStyle = p.dark;
      g.font = `700 17px ${p.fontBody}`;
      g.textAlign = 'left';
      g.textBaseline = 'middle';
      g.fillText(stateLabel, x + w + 12, thumbY + 1);
    }
    g.restore();
  }

  // Draws an elliptical orbiting highlight swirl (usable on squares, rects, or oblong buttons).
  // When flourish is false, renders a clean thick highlight ellipse instead.
  drawCtaSwirl(g, cx, cy, rx, ry, now = 0, { flourish = this.flourish } = {}) {
    const p = this.palette;
    const c = this.colors;

    g.save();
    g.translate(cx, cy);

    if (!flourish) {
      g.beginPath();
      g.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
      g.strokeStyle = c.ctaSwirl;
      g.lineWidth = 6.5;
      g.stroke();
      g.restore();
      return;
    }

    const spin = (now || 0) * 0.0038;

    // Faint elliptical guide halo
    g.save();
    g.beginPath();
    g.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
    g.strokeStyle = c.highlightHalo;
    g.lineWidth = 6;
    g.stroke();
    g.restore();

    const segments = [
      { start: spin, end: spin + Math.PI * 0.96, hw: 5.2, color: c.ctaSwirlBright, highlights: [[0.56, 0.72], [0.22, 0.31]] },
      { start: spin + Math.PI * 1.18, end: spin + Math.PI * 1.82, hw: 4.3, color: c.ctaSwirl, highlights: [[0.52, 0.68]] },
    ];

    // Major tapered segments with subtle drop shadow
    for (const seg of segments) {
      g.save();
      g.shadowColor = this._shadow(0.34);
      g.shadowBlur = 7;
      g.shadowOffsetX = 0;
      g.shadowOffsetY = 3;
      traceSwirlSegment(g, rx, ry, seg.start, seg.end, seg.hw);
      g.fillStyle = seg.color;
      g.fill();
      g.restore();

      // Tiny lighter/brighter highlight strokes near the crest of the stroke
      g.save();
      g.strokeStyle = withAlpha(p.bright, 0.88);
      g.lineCap = 'round';
      for (const [t0, t1] of seg.highlights) {
        g.beginPath();
        const s = 10;
        for (let i = 0; i <= s; i++) {
          const t = t0 + (t1 - t0) * (i / s);
          const a = seg.start + (seg.end - seg.start) * t;
          const ca = Math.cos(a);
          const sa = Math.sin(a);
          const nx0 = ry * ca;
          const ny0 = rx * sa;
          const nLen = Math.hypot(nx0, ny0) || 1;
          const offset = seg.hw * 0.34;
          const px = rx * ca + (nx0 / nLen) * offset;
          const py = ry * sa + (ny0 / nLen) * offset;
          if (i === 0) g.moveTo(px, py);
          else g.lineTo(px, py);
        }
        g.lineWidth = 1.7;
        g.stroke();
      }
      g.restore();
    }

    g.restore();
  }

  // Generalized highlight button/box for squares, oblong buttons, cards, or circular avatars.
  // style: 'cta-emph' | 'cta-subdued' | 'toggle-choice' | 'toggle-selected'
  // shape: 'rect' | 'ellipse'
  drawHighlightRect(g, x, y, w, h, {
    style,
    label = '',
    now = 0,
    touchState = 'idle',
    subdued = false,
    flourish = this.flourish,
    shape = 'rect',
    radius = 14,
    fontSize = 17,
  } = {}) {
    const p = this.palette;
    const c = this.colors;
    const cx = x + w / 2;
    const cy = y + h / 2;

    g.save();

    const isPressed = touchState === 'pressed';
    const isAway = touchState === 'away';
    const dy = !subdued ? (isPressed ? 4 : isAway ? 1 : 0) : 0;

    const traceShape = (px, py, pw, ph, pr) => {
      if (shape === 'ellipse') {
        g.beginPath();
        g.ellipse(px + pw / 2, py + ph / 2, pw / 2, ph / 2, 0, 0, Math.PI * 2);
      } else {
        roundRect(g, px, py, pw, ph, pr);
      }
    };

    g.save();
    if (subdued) {
      // Subdued flat button style: no drop shadow, no motion — background color only
      traceShape(x, y, w, h, radius);
      if (isPressed) g.fillStyle = c.brightPressed;
      else if (isAway) g.fillStyle = c.brightAway;
      else g.fillStyle = p.bright;
      g.fill();
    } else {
      if (isPressed) {
        g.shadowColor = this._shadow(0.26);
        g.shadowBlur = 5;
        g.shadowOffsetX = 0;
        g.shadowOffsetY = 2;
      } else if (isAway) {
        g.shadowColor = this._shadow(0.12);
        g.shadowBlur = 4;
        g.shadowOffsetX = 0;
        g.shadowOffsetY = 1;
      } else {
        g.shadowColor = this._shadow(0.28);
        g.shadowBlur = 12;
        g.shadowOffsetX = 0;
        g.shadowOffsetY = 5;
      }
      traceShape(x, y + dy, w, h, radius);
      if (isPressed) g.fillStyle = c.primaryPressed;
      else if (isAway) g.fillStyle = c.primaryAway;
      else g.fillStyle = p.primary;
      g.fill();
    }
    g.restore();

    // Border highlight styles
    if (style === 'cta-subdued') {
      traceShape(x - 3, y + dy - 3, w + 6, h + 6, radius + 3);
      g.lineWidth = 3.5;
      g.strokeStyle = c.highlightSubdued;
      g.stroke();
    } else if (style === 'toggle-choice') {
      traceShape(x - 3, y + dy - 3, w + 6, h + 6, radius + 3);
      g.setLineDash([8, 6]);
      g.lineDashOffset = flourish ? -(((now || 0) * 0.025) % 14) : 0;
      g.lineWidth = 3;
      g.strokeStyle = p.highlight;
      g.stroke();
      g.setLineDash([]);
      g.lineDashOffset = 0;
    } else if (style === 'toggle-selected') {
      g.save();
      traceShape(x - 7, y + dy - 7, w + 14, h + 14, radius + 7);
      g.lineWidth = 8.5;
      g.strokeStyle = c.highlightBright;
      g.shadowColor = c.highlightGlow;
      g.shadowBlur = 16;
      g.stroke();
      g.restore();
    }

    // Button text
    if (label) {
      if (subdued) {
        g.fillStyle = isAway ? c.textAwayDark : p.dark;
      } else {
        g.fillStyle = isAway ? c.textAwayBright : p.bright;
      }
      g.font = `700 ${fontSize}px ${p.fontDisplay}`;
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      const lines = label.split('\n');
      const lh = Math.round(fontSize * 1.22);
      const startY = cy + dy - ((lines.length - 1) * lh) / 2;
      lines.forEach((line, i) => g.fillText(line, cx, startY + i * lh));
    }

    // Foreground elliptical swirl rendered on TOP of the button
    if (style === 'cta-emph') {
      this.drawCtaSwirl(g, cx, cy + dy, w * 0.58, h * 0.58, now, { flourish });
    }

    // Flourish: dancing starburst pair inset inside the "Selected" corner
    if (flourish && style === 'toggle-selected') {
      this.drawStarburstPair(g, x + w - 18, y + dy + 23, 9.5, {
        color: p.highlight,
        now,
        dance: true,
        dx: -11,
        dy: -9,
      });
    }

    g.restore();
  }

  drawHighlightSquare(g, x, y, size, opts = {}) {
    return this.drawHighlightRect(g, x, y, size, size, opts);
  }
}
