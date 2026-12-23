import { roundRect } from '../core/ui.js';

export const CHIP_R = 46;
export const STACK_STEP_Y = 4;
export const SNAP_DIST = 68;
export const DOUBLE_TAP_WINDOW = 0.36;
export const DOUBLE_TAP_DIST = 40;
export const TAP_MOVE_LIMIT = 14;
export const HOLD_CONVERT_TIME = 0.42;
export const REPEL_STRENGTH = 9;

export const MAX_CHIPS_PER_PAYOUT_PILE = 14;
export const MAX_CHIPS_PER_SORT_PILE = 12;
export const SORT_GLIDE_DURATION = 0.25;

// High-value rectangular plaques (max 2 on board, multiples of 10,000)
export const PLAQUE_W = 148;
export const PLAQUE_H = 74;
export const PLAQUE_STEP = 10000;
export const PLAQUE_MINT_THRESHOLD = 100000;
export const PLAQUE_KEEP_CHIPS = 30000;
export const PLAQUE_BREAK_THRESHOLD = 50000;
export const MAX_PLAQUES = 2;
export const PLAQUE_DOUBLE_TAP_WINDOW = 0.36;
export const PLAQUE_TAP_MOVE_LIMIT = 14;
export const PLAQUE_MERGE_DIST = 72;

// Keep up to this many chips per denomination before folding excess groups into the next chip up
export const SORT_MAX_KEEP = new Map([
  [1, 5],
  [5, 5],
  [25, 4],
  [100, 5],
  [500, 3],
  [1000, 5],
]);

// Standard casino chip denominations from 1 white up to 5,000 brown
export const CHIP_DEFS = [
  { value: 1, label: '1', fill: '#F8FAFC', rim: '#CBD5E1', spot: '#475569', text: '#0F172A', start: 5 },
  { value: 5, label: '5', fill: '#DC2626', rim: '#991B1B', spot: '#FEF2F2', text: '#FFFFFF', start: 5 },
  { value: 25, label: '25', fill: '#16A34A', rim: '#166534', spot: '#ECFDF5', text: '#FFFFFF', start: 4 },
  { value: 100, label: '100', fill: '#18181B', rim: '#09090B', spot: '#F4F4F5', text: '#FFFFFF', start: 4 },
  { value: 500, label: '500', fill: '#7E22CE', rim: '#581C87', spot: '#FAF5FF', text: '#FFFFFF', start: 3 },
  { value: 1000, label: '1K', fill: '#EAB308', rim: '#A16207', spot: '#1C1917', text: '#1C1917', start: 2 },
  { value: 5000, label: '5K', fill: '#78350F', rim: '#451A03', spot: '#FDE68A', text: '#FEF3C7', start: 2 },
];

export const CHIP_MAP = new Map(CHIP_DEFS.map((d) => [d.value, d]));

export function chipClamp(v, min, max) {
  return Math.max(min, Math.min(max, v));
}

export function formatChipValue(val) {
  return val.toLocaleString('en-US');
}

export function formatPlaqueShort(val) {
  if (val >= 1000000000) {
    const b = val / 1000000000;
    return `${Number.isInteger(b) ? b : +b.toFixed(2)}B`;
  }
  if (val >= 1000000) {
    const m = val / 1000000;
    return `${Number.isInteger(m) ? m : +m.toFixed(2)}M`;
  }
  const k = Math.round(val / 1000);
  return `${k}K`;
}

export function getPlaqueInnerBounds(bucket, scale = 0.5) {
  const halfW = (PLAQUE_W * scale) / 2;
  const halfH = (PLAQUE_H * scale) / 2;
  return {
    minX: bucket.x + halfW + 10,
    maxX: bucket.x + bucket.w - halfW - 10,
    minY: bucket.y + halfH + 22,
    maxY: bucket.y + bucket.h - halfH - 76,
  };
}

export function sumChips(chips) {
  let total = 0;
  for (const v of chips) total += v;
  return total;
}

// Keep largest denominations on the bottom (index 0) and smallest on top
export function sortChipsLargestFirst(chips) {
  return chips.sort((a, b) => b - a);
}

// Convert a numeric payout into chip denominations (largest first)
export function amountToChips(amount, maxChips = 40) {
  const chips = [];
  let rem = Math.max(0, Math.round(amount));
  for (let i = CHIP_DEFS.length - 1; i >= 0; i--) {
    const val = CHIP_DEFS[i].value;
    while (rem >= val && chips.length < maxChips) {
      chips.push(val);
      rem -= val;
    }
  }
  return sortChipsLargestFirst(chips);
}

export function drawChip(ctx, x, y, r, value, isTop = true, hasBelow = false, stepY = STACK_STEP_Y) {
  const def = CHIP_MAP.get(value) || CHIP_DEFS[0];
  ctx.save();
  ctx.translate(x, y);

  // Side thickness skirt for tactile stacked look
  ctx.beginPath();
  ctx.arc(0, stepY, r, 0, Math.PI * 2);
  ctx.fillStyle = def.rim;
  ctx.fill();

  // Main chip disc
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.fillStyle = def.fill;
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = def.rim;
  ctx.stroke();

  if (isTop) {
    // Six crisp casino edge spots around the rim
    const spotCount = 6;
    const spotInner = r * 0.72;
    const spotOuter = r * 0.99;
    ctx.strokeStyle = def.spot;
    ctx.lineWidth = r * 0.21;
    ctx.lineCap = 'butt';
    for (let i = 0; i < spotCount; i++) {
      const ang = (i * Math.PI * 2) / spotCount - Math.PI / 6;
      const cos = Math.cos(ang);
      const sin = Math.sin(ang);
      ctx.beginPath();
      ctx.moveTo(cos * spotInner, sin * spotInner);
      ctx.lineTo(cos * spotOuter, sin * spotOuter);
      ctx.stroke();
    }

    // Crisp outer rim ring to keep edge spots neatly contained
    ctx.beginPath();
    ctx.arc(0, 0, r - 1, 0, Math.PI * 2);
    ctx.lineWidth = 2;
    ctx.strokeStyle = def.rim;
    ctx.stroke();

    // Inner recessed face circle
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.66, 0, Math.PI * 2);
    ctx.fillStyle = def.fill;
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = def.spot;
    ctx.stroke();

    // Inner dashed ring accent
    ctx.save();
    if (typeof ctx.setLineDash === 'function') ctx.setLineDash([4, 4]);
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.56, 0, Math.PI * 2);
    ctx.lineWidth = 1.4;
    ctx.strokeStyle = def.spot;
    ctx.stroke();
    ctx.restore();

    // Bold centered denomination label
    ctx.fillStyle = def.text;
    const fontSize = def.label.length >= 4 ? Math.round(r * 0.41) : Math.round(r * 0.48);
    ctx.font = `800 ${fontSize}px system-ui, -apple-system, sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(def.label, 0, 1);
  }

  // Crisp white separator curve along the lower rim between stacked chips
  if (hasBelow) {
    ctx.beginPath();
    ctx.arc(0, 0, r, 0.06 * Math.PI, 0.94 * Math.PI);
    ctx.lineWidth = 1.4;
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.92)';
    ctx.stroke();
  }

  ctx.restore();
}

export function drawPile(ctx, pile, opts = {}) {
  const count = pile.chips.length;
  if (count === 0) return;

  const chipR = opts.chipR ?? CHIP_R;
  const stepY = opts.stackStepY ?? STACK_STEP_Y;
  const isDragged = !!opts.isDragged;
  const isSnapTarget = !!opts.isSnapTarget;
  const isWin = !!opts.isWin;
  const baseScale = pile.scale ?? opts.scale ?? 1;
  const liftOffset = isDragged ? 9 : 0;
  const scale = isDragged ? Math.max(baseScale, 0.92) * 1.07 : baseScale;

  ctx.save();
  ctx.translate(pile.x, pile.y);

  // Soft ground shadow beneath the pile
  ctx.beginPath();
  ctx.arc(isDragged ? 5 : 2, (isDragged ? 13 : 8) + 2, chipR * scale, 0, Math.PI * 2);
  ctx.fillStyle = isDragged ? 'rgba(0, 0, 0, 0.36)' : 'rgba(0, 0, 0, 0.24)';
  ctx.fill();

  ctx.scale(scale, scale);

  if (isSnapTarget) {
    ctx.beginPath();
    ctx.arc(0, -(count - 1) * stepY, chipR + 9, 0, Math.PI * 2);
    ctx.lineWidth = 4;
    ctx.strokeStyle = 'rgba(250, 204, 21, 0.85)';
    ctx.stroke();
  } else if (isWin) {
    ctx.beginPath();
    ctx.arc(0, -(count - 1) * stepY, chipR + 9, 0, Math.PI * 2);
    ctx.lineWidth = 5;
    ctx.strokeStyle = '#4ADE80';
    ctx.stroke();
  }

  for (let i = 0; i < count; i++) {
    const dy = -i * stepY - liftOffset;
    drawChip(ctx, 0, dy, chipR, pile.chips[i], i === count - 1, i > 0, stepY);
  }
  ctx.restore();
}

export function drawPileBubble(ctx, pile, opts = {}) {
  const count = pile.chips.length;
  if (count <= 1) return;

  const chipR = opts.chipR ?? CHIP_R;
  const scale = pile.scale ?? opts.scale ?? 1;
  const compact = opts.fullSizeBubble ? false : scale < 0.85;
  const totalStr = formatChipValue(sumChips(pile.chips));
  const fs = compact ? 16 : 21;
  const pillW = Math.max(compact ? 54 : 76, totalStr.length * (compact ? 11 : 14) + (compact ? 16 : 24));
  const pillH = compact ? 24 : 34;
  // Clamp horizontally so wide totals near canvas edges never clip off-screen
  const cx = chipClamp(pile.x, pillW / 2 + 8, 800 - pillW / 2 - 8);
  const py = pile.y + chipR * scale + (compact ? 4 : 7);

  roundRect(ctx, cx - pillW / 2, py, pillW, pillH, pillH / 2);
  ctx.fillStyle = 'rgba(0, 0, 0, 0.72)';
  ctx.fill();
  ctx.lineWidth = 1.5;
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.22)';
  ctx.stroke();
  ctx.fillStyle = '#F8FAFC';
  ctx.font = `700 ${fs}px ui-monospace, SFMono-Regular, Menlo, monospace`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(totalStr, cx, py + pillH / 2 + 1);
}

export function drawPlaque(ctx, plaque, isDragged = false, isMergeTarget = false, isWin = false) {
  const scale = isDragged ? Math.max(plaque.scale, 0.94) * 1.05 : plaque.scale;
  const isBig = plaque.value >= 1000000;
  const isBillion = plaque.value >= 100000000;
  const body = isBillion ? '#3B0764' : isBig ? '#1E3A5F' : '#134E4A';
  const rim = isBillion ? '#F59E0B' : isBig ? '#FACC15' : '#5EEAD4';
  const skirt = isBillion ? '#1E0333' : isBig ? '#0F1D30' : '#092B29';
  const label = formatPlaqueShort(plaque.value);

  ctx.save();
  ctx.translate(plaque.x, plaque.y);
  ctx.scale(scale, scale);

  const hw = PLAQUE_W / 2;
  const hh = PLAQUE_H / 2;

  // Drop shadow
  roundRect(ctx, -hw + (isDragged ? 4 : 2), -hh + (isDragged ? 12 : 7), PLAQUE_W, PLAQUE_H, 14);
  ctx.fillStyle = isDragged ? 'rgba(0, 0, 0, 0.36)' : 'rgba(0, 0, 0, 0.28)';
  ctx.fill();

  if (isMergeTarget) {
    roundRect(ctx, -hw - 8, -hh - 8, PLAQUE_W + 16, PLAQUE_H + 16, 18);
    ctx.strokeStyle = 'rgba(250, 204, 21, 0.95)';
    ctx.lineWidth = 4;
    ctx.stroke();
  } else if (isWin) {
    roundRect(ctx, -hw - 8, -hh - 8, PLAQUE_W + 16, PLAQUE_H + 16, 18);
    ctx.strokeStyle = '#4ADE80';
    ctx.lineWidth = 5;
    ctx.stroke();
  }

  // Side thickness skirt
  roundRect(ctx, -hw, -hh + 6, PLAQUE_W, PLAQUE_H, 14);
  ctx.fillStyle = skirt;
  ctx.fill();

  // Main plaque face
  roundRect(ctx, -hw, -hh, PLAQUE_W, PLAQUE_H, 14);
  ctx.fillStyle = body;
  ctx.fill();
  ctx.lineWidth = 3;
  ctx.strokeStyle = rim;
  ctx.stroke();

  // Inner casino inlay border
  roundRect(ctx, -hw + 8, -hh + 8, PLAQUE_W - 16, PLAQUE_H - 16, 9);
  ctx.lineWidth = 1.5;
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.42)';
  ctx.stroke();

  // Side decorative stripe notches
  ctx.fillStyle = rim;
  ctx.fillRect(-hw + 3, -12, 4, 24);
  ctx.fillRect(hw - 7, -12, 4, 24);

  // Short crisp face value
  ctx.fillStyle = '#F8FAFC';
  const fs = label.length >= 6 ? 24 : label.length >= 5 ? 28 : 32;
  ctx.font = `800 ${fs}px system-ui, -apple-system, sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, 0, 1);

  ctx.restore();
}

export function drawPlaqueBubble(ctx, plaque) {
  const totalStr = formatChipValue(plaque.value);
  const fs = 21;
  const pillW = Math.max(88, totalStr.length * 14 + 24);
  const pillH = 34;
  const cx = chipClamp(plaque.x, pillW / 2 + 8, 800 - pillW / 2 - 8);
  const py = plaque.y + (PLAQUE_H * plaque.scale) / 2 + 7;

  roundRect(ctx, cx - pillW / 2, py, pillW, pillH, pillH / 2);
  ctx.fillStyle = 'rgba(0, 0, 0, 0.78)';
  ctx.fill();
  ctx.lineWidth = 1.5;
  ctx.strokeStyle = 'rgba(250, 204, 21, 0.42)';
  ctx.stroke();
  ctx.fillStyle = '#F8FAFC';
  ctx.font = `700 ${fs}px ui-monospace, SFMono-Regular, Menlo, monospace`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(totalStr, cx, py + pillH / 2 + 1);
}

export function drawEffectRings(ctx, effects) {
  for (const fx of effects) {
    const p = chipClamp(fx.t / fx.dur, 0, 1);
    const ease = 1 - Math.pow(1 - p, 2.5);
    const r = fx.r0 + (fx.r1 - fx.r0) * ease;
    const alpha = Math.max(0, (1 - p) * 0.85);
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.beginPath();
    ctx.arc(fx.x, fx.y, r, 0, Math.PI * 2);
    ctx.lineWidth = 5 * (1 - p * 0.45);
    ctx.strokeStyle = fx.color;
    ctx.stroke();
    ctx.restore();
  }
}

// Reusable tactile chip-stacking engine (with opt-in plaques, smart Sort, and 0.25s glide tweens)
export class ChipTable {
  constructor(opts = {}) {
    this.chipR = opts.chipR ?? CHIP_R;
    this.stackStepY = opts.stackStepY ?? STACK_STEP_Y;
    this.snapDist = opts.snapDist ?? SNAP_DIST;
    this.repelDist = opts.repelDist ?? (this.chipR * 2 + 12);
    this.repelStrength = opts.repelStrength ?? REPEL_STRENGTH;
    this.trayX = opts.trayX ?? ((i) => 76 + i * 108);
    this.trayY = opts.trayY ?? 636;
    this.minX = opts.minX ?? (this.chipR + 14);
    this.maxX = opts.maxX ?? (800 - this.chipR - 14);
    this.minY = opts.minY ?? (this.chipR + 28);
    this.maxY = opts.maxY ?? (690 - this.chipR);
    this.clampDrag = !!opts.clampDrag;
    this.dragMinX = opts.dragMinX ?? this.minX;
    this.dragMaxX = opts.dragMaxX ?? this.maxX;
    this.dragMinY = opts.dragMinY ?? 0;
    this.dragMaxY = opts.dragMaxY ?? 800;

    // Optional integration hooks for host apps (e.g., Chips buckets, Roulette betting spots)
    this.fullSizeBubbles = !!opts.fullSizeBubbles;
    this.scaleForPile = opts.scaleForPile ?? (() => 1);
    this.isLocked = opts.isLocked ?? (() => false);
    this.isWin = opts.isWin ?? (() => false);
    this.canDragPile = opts.canDragPile ?? (() => true);
    this.boundsForPile = opts.boundsForPile ?? null;
    this.zoneForPile = opts.zoneForPile ?? null;
    this.repelDistForPile = opts.repelDistForPile ?? null;
    this.popTarget = opts.popTarget ?? null;
    this.onPop = opts.onPop ?? null;
    this.onDragMove = opts.onDragMove ?? null;
    this.onDropPile = opts.onDropPile ?? null;
    this.canInteract = opts.canInteract ?? (() => true);

    // Smart Sort + visual glide settings
    this.sortMaxKeep = opts.sortMaxKeep ?? SORT_MAX_KEEP;
    this.maxChipsPerSortPile = opts.maxChipsPerSortPile ?? MAX_CHIPS_PER_SORT_PILE;
    this.sortGlideDuration = opts.sortGlideDuration ?? SORT_GLIDE_DURATION;
    this.sortRowCap = opts.sortRowCap ?? 7;
    this.sortRowGapY = opts.sortRowGapY ?? 124;
    this.maxChipsPerPayoutPile = opts.maxChipsPerPayoutPile ?? MAX_CHIPS_PER_PAYOUT_PILE;

    // Opt-in high-value plaque mechanics (max 2 plaques, 50K-100K bounds, 10K rounding)
    this.enablePlaques = !!opts.enablePlaques;
    this.plaqueRestY = opts.plaqueRestY ?? 532;
    this.plaqueMintThreshold = opts.plaqueMintThreshold ?? PLAQUE_MINT_THRESHOLD;
    this.plaqueKeepChips = opts.plaqueKeepChips ?? PLAQUE_KEEP_CHIPS;
    this.plaqueBreakThreshold = opts.plaqueBreakThreshold ?? PLAQUE_BREAK_THRESHOLD;
    this.plaqueStep = opts.plaqueStep ?? PLAQUE_STEP;
    this.maxPlaques = opts.maxPlaques ?? MAX_PLAQUES;
    this.plaqueScaleFor = opts.plaqueScaleFor ?? ((pl) => (pl.bucket ? 0.5 : 1));
    this.plaqueBoundsFor = opts.plaqueBoundsFor ?? null;
    this.canDragPlaque = opts.canDragPlaque ?? ((pl) => this.canDragPile(pl));
    this.isPlaqueWin = opts.isPlaqueWin ?? (() => false);
    this.isPlaqueSplitBlocked = opts.isPlaqueSplitBlocked ?? (() => this.plaques.some((pl) => !!pl.bucket));
    this.onDropPlaque = opts.onDropPlaque ?? null;
    this.isPileFree = opts.isPileFree ?? ((p) => !p.bucket);
    this.isPlaqueFree = opts.isPlaqueFree ?? ((pl) => !pl.bucket);
    this.chipDropToPlaque = opts.chipDropToPlaque ?? this.enablePlaques;

    this.nextPileId = 1;
    this.piles = [];
    this.effects = [];
    this.sortGlides = [];
    this.drag = null; // { pointerId, pile, startX, startY, offsetX, offsetY, holdTime, converted, moved, snapTargetId }
    this.lastTap = { time: -10, x: 0, y: 0, pileId: null };
    this.activePointers = new Map();

    // Plaque runtime state
    this.plaques = [];
    this.nextPlaqueId = 1;
    this.plaqueDrag = null;
    this.hoverPlaqueId = null;
    this.plaquePointers = new Set();
    this.lastPlaqueTap = { time: -10, x: 0, y: 0, plaqueId: null };
  }

  makePile(x, y, chips, extra = {}) {
    const pile = {
      id: this.nextPileId++,
      x,
      y,
      tx: x,
      ty: y,
      chips: sortChipsLargestFirst(chips.slice()),
      ...extra,
    };
    pile.scale = extra.scale ?? this.scaleForPile(pile);
    return pile;
  }

  makePlaque(x, y, value, extra = {}) {
    const plaque = {
      id: this.nextPlaqueId++,
      x,
      y,
      tx: x,
      ty: y,
      value,
      bucket: null,
      ...extra,
    };
    plaque.scale = extra.scale ?? this.plaqueScaleFor(plaque);
    return plaque;
  }

  resetBankroll() {
    this.drag = null;
    this.effects = [];
    this.sortGlides = [];
    this.plaques = [];
    this.plaqueDrag = null;
    this.hoverPlaqueId = null;
    this.lastPlaqueTap = { time: -10, x: 0, y: 0, plaqueId: null };
    this.piles = CHIP_DEFS.map((def, i) => {
      const x = this.trayX(i);
      const chips = Array(def.start).fill(def.value);
      return this.makePile(x, this.trayY, chips, { homeDenom: def.value });
    });
  }

  sortTray(keepPile = () => false) {
    this.drag = null;
    this.sortGlides = [];
    const kept = [];
    const counts = new Map(CHIP_DEFS.map((d) => [d.value, 0]));
    for (const p of this.piles) {
      if (keepPile(p) && p.chips.length > 0) {
        kept.push(p);
        continue;
      }
      for (const v of p.chips) {
        counts.set(v, (counts.get(v) || 0) + 1);
      }
    }
    this.piles = kept;
    CHIP_DEFS.forEach((def, i) => {
      const n = counts.get(def.value) || 0;
      if (n > 0) {
        this.piles.push(
          this.makePile(this.trayX(i), this.trayY, Array(n).fill(def.value), { homeDenom: def.value })
        );
      }
    });
  }

  // Consolidate excess lower denominations upward with 0.25s visual-only glide tweens.
  // Logical piles sit immediately at their final destinations so interaction works mid-glide.
  sortSmart() {
    const betPiles = this.piles.filter((p) => !this.isPileFree(p) && p.chips.length > 0);
    const counts = new Map(CHIP_DEFS.map((d) => [d.value, 0]));
    const oldChips = [];
    let freeCount = 0;

    for (const p of this.piles) {
      if (!this.isPileFree(p)) continue;
      for (let i = 0; i < p.chips.length; i++) {
        const v = p.chips[i];
        counts.set(v, (counts.get(v) || 0) + 1);
        oldChips.push({ value: v, x: p.x, y: p.y - i * this.stackStepY, used: false });
        freeCount += 1;
      }
    }

    const freePlaques = this.enablePlaques ? this.plaques.filter((pl) => this.isPlaqueFree(pl)) : [];
    if (freeCount === 0 && freePlaques.length === 0) return false;

    for (let i = 0; i < CHIP_DEFS.length - 1; i++) {
      const def = CHIP_DEFS[i];
      const next = CHIP_DEFS[i + 1];
      const maxKeep = this.sortMaxKeep.get(def.value) ?? 5;
      const ratio = Math.round(next.value / def.value);
      const count = counts.get(def.value) || 0;
      if (count > maxKeep && count >= ratio) {
        const excess = count - maxKeep;
        const groups = Math.ceil(excess / ratio);
        const usableGroups = Math.min(groups, Math.floor(count / ratio));
        if (usableGroups > 0) {
          counts.set(def.value, count - usableGroups * ratio);
          counts.set(next.value, (counts.get(next.value) || 0) + usableGroups);
        }
      }
    }

    const freeStacks = [];
    for (const def of CHIP_DEFS) {
      let remaining = counts.get(def.value) || 0;
      while (remaining > 0) {
        const chunk = Math.min(remaining, this.maxChipsPerSortPile);
        freeStacks.push({ value: def.value, chips: Array(chunk).fill(def.value) });
        remaining -= chunk;
      }
    }

    const takeSource = (value, tx, ty) => {
      let bestIdx = -1;
      let bestDist = Infinity;
      for (let i = 0; i < oldChips.length; i++) {
        const oc = oldChips[i];
        if (oc.used || oc.value !== value) continue;
        const d = (oc.x - tx) * (oc.x - tx) + (oc.y - ty) * (oc.y - ty);
        if (d < bestDist) {
          bestDist = d;
          bestIdx = i;
        }
      }
      if (bestIdx === -1) {
        for (let i = 0; i < oldChips.length; i++) {
          const oc = oldChips[i];
          if (oc.used) continue;
          const d = (oc.x - tx) * (oc.x - tx) + (oc.y - ty) * (oc.y - ty);
          if (d < bestDist) {
            bestDist = d;
            bestIdx = i;
          }
        }
      }
      if (bestIdx === -1) return null;
      oldChips[bestIdx].used = true;
      return oldChips[bestIdx];
    };

    const newFreePiles = [];
    const nextGlides = [];
    for (let idx = 0; idx < freeStacks.length; idx++) {
      const row = Math.floor(idx / this.sortRowCap);
      const col = idx % this.sortRowCap;
      const rowCount = Math.min(this.sortRowCap, freeStacks.length - row * this.sortRowCap);
      const spacing = rowCount <= 7 ? 108 : 96;
      const startX = 400 - ((rowCount - 1) * spacing) / 2;
      const tx = chipClamp(startX + col * spacing, this.minX, this.maxX);
      const ty = chipClamp(this.trayY - row * this.sortRowGapY, this.minY, this.maxY);
      const s = freeStacks[idx];
      const p = this.makePile(tx, ty, s.chips, { homeDenom: s.value, bucket: null });
      p.tx = tx;
      p.ty = ty;
      newFreePiles.push(p);

      // Build per-chip visual glide tweens; skip piles whose chips didn't move
      const pileGlides = [];
      let anyMoved = false;
      for (let i = 0; i < s.chips.length; i++) {
        const destY = ty - i * this.stackStepY;
        const src = takeSource(s.value, tx, destY);
        const sx = src ? src.x : tx;
        const sy = src ? src.y : destY;
        if (Math.hypot(sx - tx, sy - destY) > 1.5) anyMoved = true;
        pileGlides.push({
          pileId: p.id,
          value: s.chips[i],
          sx,
          sy,
          tx,
          ty: destY,
          isTop: i === s.chips.length - 1,
          hasBelow: i > 0,
          consumed: false,
          t: 0,
          dur: this.sortGlideDuration,
        });
      }
      if (anyMoved) nextGlides.push(...pileGlides);
    }

    // Glide a capped number of absorbed lower chips into the nearest consolidated pile
    const leftovers = oldChips.filter((oc) => !oc.used).slice(0, 24);
    for (const oc of leftovers) {
      let bestPile = null;
      let bestDist = Infinity;
      for (const p of newFreePiles) {
        if (p.homeDenom <= oc.value) continue;
        const d = (p.x - oc.x) * (p.x - oc.x) + (p.y - oc.y) * (p.y - oc.y);
        if (d < bestDist) {
          bestDist = d;
          bestPile = p;
        }
      }
      if (bestPile) {
        nextGlides.unshift({
          pileId: null,
          value: oc.value,
          sx: oc.x,
          sy: oc.y,
          tx: bestPile.x,
          ty: bestPile.y,
          isTop: true,
          hasBelow: false,
          consumed: true,
          t: 0,
          dur: this.sortGlideDuration,
        });
      }
    }

    this.drag = null;
    this.piles = betPiles.concat(newFreePiles);
    this.sortGlides = nextGlides;

    if (this.enablePlaques) {
      if (this.autoMintPlaques()) {
        this.sortGlides = [];
      }
      const remainingFree = this.plaques.filter((pl) => this.isPlaqueFree(pl));
      if (remainingFree.length === 1) {
        remainingFree[0].tx = 400;
        remainingFree[0].ty = this.plaqueRestY;
      } else if (remainingFree.length === 2) {
        remainingFree[0].tx = 300;
        remainingFree[0].ty = this.plaqueRestY;
        remainingFree[1].tx = 500;
        remainingFree[1].ty = this.plaqueRestY;
      }
    }
    return true;
  }

  bringPileToTop(pile) {
    const idx = this.piles.indexOf(pile);
    if (idx >= 0 && idx < this.piles.length - 1) {
      this.piles.splice(idx, 1);
      this.piles.push(pile);
    }
  }

  getTotalValue() {
    let total = 0;
    for (const p of this.piles) total += sumChips(p.chips);
    if (this.enablePlaques) {
      for (const pl of this.plaques) total += pl.value;
    }
    return total;
  }

  hasFreeItems() {
    if (this.piles.some((p) => this.isPileFree(p) && p.chips.length > 0)) return true;
    return this.enablePlaques && this.plaques.some((pl) => this.isPlaqueFree(pl));
  }

  clearSortGlides() {
    this.sortGlides = [];
  }

  cancelGlidesForPile(pileId) {
    if (this.sortGlides.length === 0) return;
    this.sortGlides = this.sortGlides.filter((g) => g.pileId !== pileId);
  }

  updateSortGlides(dt) {
    if (this.sortGlides.length === 0) return;
    for (let i = this.sortGlides.length - 1; i >= 0; i--) {
      const g = this.sortGlides[i];
      g.t += dt / g.dur;
      if (g.t >= 1) this.sortGlides.splice(i, 1);
    }
  }

  hitTestPile(x, y) {
    // Check frontmost (highest Y) stacks first to match 2.5D draw order
    const ordered = this.piles.slice().sort((a, b) => b.y - a.y || b.id - a.id);
    for (const p of ordered) {
      const s = this.scaleForPile(p);
      const r = this.chipR * s;
      const topY = p.y - Math.max(0, p.chips.length - 1) * this.stackStepY * s;
      const distTop = Math.hypot(x - p.x, y - topY);
      const distBase = Math.hypot(x - p.x, y - p.y);
      if (distTop <= r + 10 || distBase <= r + 8) {
        return p;
      }
    }
    return null;
  }

  popTopChip(pile) {
    if (!pile || pile.chips.length <= 1) return null;
    const topVal = pile.chips[pile.chips.length - 1];
    const hasMixed = pile.chips.some((v) => v !== topVal);
    let poppedChips;
    if (hasMixed) {
      let splitIdx = pile.chips.length;
      while (splitIdx > 0 && pile.chips[splitIdx - 1] === topVal) {
        splitIdx -= 1;
      }
      poppedChips = pile.chips.splice(splitIdx);
    } else {
      poppedChips = [pile.chips.pop()];
    }
    const topY = pile.y - pile.chips.length * this.stackStepY;
    const popped = this.makePile(pile.x, topY, poppedChips);
    if (this.onPop) this.onPop(pile, popped);
    if (this.popTarget) {
      const tgt = this.popTarget(pile, popped);
      popped.tx = tgt.x;
      popped.ty = tgt.y;
    } else if (pile.y >= 540) {
      popped.tx = chipClamp(pile.x, this.minX, this.maxX);
      popped.ty = chipClamp(pile.y - (this.repelDist + 20), this.minY, 520);
    } else {
      const dir = pile.x > 620 ? -1 : 1;
      popped.tx = chipClamp(pile.x + dir * (this.repelDist + 6), this.minX, this.maxX);
      popped.ty = chipClamp(pile.y, this.minY, this.maxY);
    }
    this.piles.push(popped);
    return popped;
  }

  findSnapTarget(x, y, excludePile) {
    let best = null;
    let bestDist = this.snapDist;
    for (const p of this.piles) {
      if (p === excludePile || p.chips.length === 0) continue;
      if (!this.canDragPile(p)) continue;
      const topY = p.y - Math.max(0, p.chips.length - 1) * this.stackStepY;
      const d = Math.min(Math.hypot(x - p.x, y - p.y), Math.hypot(x - p.x, y - topY));
      if (d < bestDist) {
        bestDist = d;
        best = p;
      }
    }
    return best;
  }

  pruneEmptyPiles() {
    this.piles = this.piles.filter((p) => p.chips.length > 0);
  }

  getBounds(pile) {
    if (this.boundsForPile) {
      const b = this.boundsForPile(pile);
      if (b) return b;
    }
    return { minX: this.minX, maxX: this.maxX, minY: this.minY, maxY: this.maxY };
  }

  getPlaqueBounds(plaque) {
    if (this.plaqueBoundsFor) {
      const b = this.plaqueBoundsFor(plaque);
      if (b) return b;
    }
    const hw = PLAQUE_W / 2;
    const hh = PLAQUE_H / 2;
    return {
      minX: hw + 14,
      maxX: 800 - hw - 14,
      minY: this.minY,
      maxY: 800 - (hh + 7 + 34 + 8),
    };
  }

  hitTestPlaque(x, y) {
    const ordered = this.plaques.slice().sort((a, b) => b.y - a.y || b.id - a.id);
    for (const pl of ordered) {
      const hw = (PLAQUE_W * pl.scale) / 2 + 8;
      const hh = (PLAQUE_H * pl.scale) / 2 + 8;
      if (x >= pl.x - hw && x <= pl.x + hw && y >= pl.y - hh && y <= pl.y + hh) {
        return pl;
      }
    }
    return null;
  }

  hitTestFreePlaque(x, y) {
    const ordered = this.plaques
      .filter((pl) => this.isPlaqueFree(pl))
      .sort((a, b) => b.y - a.y || b.id - a.id);
    for (const pl of ordered) {
      const hw = (PLAQUE_W * pl.scale) / 2 + 10;
      const hh = (PLAQUE_H * pl.scale) / 2 + 10;
      if (x >= pl.x - hw && x <= pl.x + hw && y >= pl.y - hh && y <= pl.y + hh) {
        return pl;
      }
    }
    return null;
  }

  spawnLooseChipAmount(amount, originX = 400, originY = this.trayY - 24) {
    const chips = amountToChips(amount, Infinity);
    for (let i = 0; i < chips.length; i += this.maxChipsPerPayoutPile) {
      const chunk = chips.slice(i, i + this.maxChipsPerPayoutPile);
      const offsetX = ((Math.floor(i / this.maxChipsPerPayoutPile) % 5) - 2) * 86;
      const pile = this.makePile(originX, originY, chunk, { bucket: null });
      pile.tx = chipClamp(originX + offsetX, this.minX, this.maxX);
      pile.ty = chipClamp(this.minY + 120, this.minY, this.maxY);
      this.piles.push(pile);
    }
  }

  // Enforce hard plaque bounds on free piles: dissolve <50K plaques, mint/top up at >=100K chips
  autoMintPlaques() {
    if (!this.enablePlaques) return false;
    let changed = false;

    const keptPlaques = [];
    for (const pl of this.plaques) {
      if (this.isPlaqueFree(pl) && pl.value < this.plaqueBreakThreshold) {
        this.spawnLooseChipAmount(pl.value, pl.x, this.trayY - 24);
        changed = true;
      } else {
        keptPlaques.push(pl);
      }
    }
    this.plaques = keptPlaques;

    let freeChipTotal = 0;
    const lockedPiles = [];
    for (const p of this.piles) {
      if (!this.isPileFree(p)) lockedPiles.push(p);
      else freeChipTotal += sumChips(p.chips);
    }
    if (freeChipTotal < this.plaqueMintThreshold) return changed;

    const freePlaques = this.plaques.filter((pl) => this.isPlaqueFree(pl));
    if (freePlaques.length === 0 && this.plaques.length >= this.maxPlaques) {
      return changed;
    }

    const mint = Math.floor((freeChipTotal - this.plaqueKeepChips) / this.plaqueStep) * this.plaqueStep;
    if (mint <= 0) return changed;
    const leftover = freeChipTotal - mint;

    if (freePlaques.length > 0) {
      freePlaques.slice().sort((a, b) => b.value - a.value)[0].value += mint;
    } else {
      this.plaques.push(this.makePlaque(400, this.plaqueRestY, mint, { bucket: null }));
    }

    this.piles = lockedPiles;
    if (leftover > 0) {
      this.spawnLooseChipAmount(leftover, 400, this.trayY - 24);
    }
    return true;
  }

  // Double-tap splits a plaque in half (disabled if any plaque is in a betting area)
  doubleTapPlaque(plaque) {
    if (!this.enablePlaques || !plaque) return false;
    if (this.isPlaqueSplitBlocked()) return false;

    const units = Math.round(plaque.value / this.plaqueStep);
    const halfSmall = Math.floor(units / 2) * this.plaqueStep;
    const halfLarge = plaque.value - halfSmall;
    if (halfSmall <= 0) return false;

    if (this.plaques.length === 1) {
      if (halfSmall >= this.plaqueBreakThreshold) {
        plaque.value = halfLarge;
        plaque.tx = chipClamp(plaque.x - 92, PLAQUE_W / 2 + 14, 800 - PLAQUE_W / 2 - 14);
        const second = this.makePlaque(plaque.x, plaque.y, halfSmall, { bucket: null });
        second.tx = chipClamp(plaque.x + 92, PLAQUE_W / 2 + 14, 800 - PLAQUE_W / 2 - 14);
        second.ty = plaque.y;
        this.plaques.push(second);
      } else if (halfLarge >= this.plaqueBreakThreshold) {
        plaque.value = halfLarge;
        this.spawnLooseChipAmount(halfSmall, plaque.x, this.trayY - 24);
      } else {
        this.plaques = this.plaques.filter((pl) => pl.id !== plaque.id);
        this.spawnLooseChipAmount(plaque.value, plaque.x, this.trayY - 24);
      }
      return true;
    }

    const other = this.plaques.find((pl) => pl.id !== plaque.id);
    if (!other) return false;
    other.value += halfLarge;
    if (halfSmall >= this.plaqueBreakThreshold) {
      plaque.value = halfSmall;
    } else {
      this.plaques = this.plaques.filter((pl) => pl.id !== plaque.id);
      this.spawnLooseChipAmount(halfSmall, plaque.x, this.trayY - 24);
    }
    return true;
  }

  // Drop >=10,000 chips onto a free plaque: add 10K multiples, leave <10K change as chips
  tryAbsorbPileIntoPlaque(pile) {
    if (!this.enablePlaques || !this.chipDropToPlaque || !pile) return false;
    const hitPlaque = this.hitTestFreePlaque(pile.x, pile.y);
    if (!hitPlaque) return false;
    const total = sumChips(pile.chips);
    const add = Math.floor(total / this.plaqueStep) * this.plaqueStep;
    if (add <= 0) return false;

    const change = total - add;
    hitPlaque.value += add;
    pile.chips = [];
    if (change > 0) {
      const changeX = chipClamp(hitPlaque.x, this.minX, this.maxX);
      const changeY = chipClamp(hitPlaque.y + PLAQUE_H / 2 + this.chipR + 24, this.minY, this.maxY);
      const changePile = this.makePile(hitPlaque.x, hitPlaque.y + 18, amountToChips(change, Infinity), { bucket: null });
      changePile.tx = changeX;
      changePile.ty = changeY;
      this.piles.push(changePile);
    }
    return true;
  }

  handlePlaqueInput(touches, simTime) {
    if (!this.enablePlaques) return touches;

    const currentIds = new Set(touches.map((t) => t.id));
    const newTouches = [];
    for (const t of touches) {
      if (!this.plaquePointers.has(t.id)) newTouches.push(t);
      this.plaquePointers.add(t.id);
    }

    const unclaimed = [];
    const canPick = this.canInteract() && !this.plaqueDrag && !this.drag;
    for (const t of newTouches) {
      if (canPick) {
        const hit = this.hitTestPlaque(t.x, t.y);
        if (hit && this.canDragPlaque(hit)) {
          this.plaqueDrag = {
            pointerId: t.id,
            plaque: hit,
            startX: t.x,
            startY: t.y,
            offsetX: hit.x - t.x,
            offsetY: hit.y - t.y,
            moved: false,
            mergeTargetId: null,
          };
          continue;
        }
      }
      unclaimed.push(t);
    }

    if (this.plaqueDrag) {
      const d = this.plaqueDrag;
      const pl = d.plaque;
      const pt = touches.find((t) => t.id === d.pointerId);
      if (pt) {
        if (Math.hypot(pt.x - d.startX, pt.y - d.startY) > PLAQUE_TAP_MOVE_LIMIT) {
          d.moved = true;
        }
        pl.x = pt.x + d.offsetX;
        pl.y = pt.y + d.offsetY;
        pl.tx = pl.x;
        pl.ty = pl.y;
        const mergeTarget = d.moved
          ? this.plaques.find(
              (other) =>
                other !== pl &&
                this.canDragPlaque(other) &&
                Math.hypot(pl.x - other.x, pl.y - other.y) <= PLAQUE_MERGE_DIST
            )
          : null;
        d.mergeTargetId = mergeTarget ? mergeTarget.id : null;
      } else {
        if (!d.moved) {
          const dtTap = simTime - this.lastPlaqueTap.time;
          if (dtTap <= PLAQUE_DOUBLE_TAP_WINDOW && this.lastPlaqueTap.plaqueId === pl.id) {
            this.doubleTapPlaque(pl);
            this.lastPlaqueTap = { time: -10, x: 0, y: 0, plaqueId: null };
          } else {
            this.lastPlaqueTap = { time: simTime, x: d.startX, y: d.startY, plaqueId: pl.id };
          }
        } else {
          const mergeTarget = this.plaques.find(
            (other) =>
              other !== pl &&
              this.canDragPlaque(other) &&
              Math.hypot(pl.x - other.x, pl.y - other.y) <= PLAQUE_MERGE_DIST
          );
          if (mergeTarget) {
            mergeTarget.value += pl.value;
            this.plaques = this.plaques.filter((item) => item.id !== pl.id);
          } else if (!this.onDropPlaque || !this.onDropPlaque(pl, d)) {
            const b = this.getPlaqueBounds(pl);
            pl.tx = chipClamp(pl.x, b.minX, b.maxX);
            pl.ty = chipClamp(pl.y, b.minY, b.maxY);
          }
        }
        this.plaqueDrag = null;
      }
    }

    for (const id of Array.from(this.plaquePointers)) {
      if (!currentIds.has(id)) this.plaquePointers.delete(id);
    }

    return unclaimed;
  }

  updatePlaques(dt) {
    if (!this.enablePlaques) return;
    const ease = 1 - Math.exp(-14 * dt);
    const dragged = this.plaqueDrag ? this.plaqueDrag.plaque : null;
    for (const pl of this.plaques) {
      if (pl === dragged) continue;
      const b = this.getPlaqueBounds(pl);
      pl.tx = chipClamp(pl.tx, b.minX, b.maxX);
      pl.ty = chipClamp(pl.ty, b.minY, b.maxY);
      pl.x += (pl.tx - pl.x) * ease;
      pl.y += (pl.ty - pl.y) * ease;
      const targetScale = this.plaqueScaleFor(pl);
      pl.scale += (targetScale - pl.scale) * ease;
    }

    if (this.plaques.length === 2) {
      const [a, b] = this.plaques;
      if (a !== dragged && b !== dragged && this.isPlaqueFree(a) && this.isPlaqueFree(b) && this.canInteract()) {
        const dx = b.tx - a.tx;
        const dy = b.ty - a.ty;
        const minX = PLAQUE_W + 18;
        if (Math.abs(dy) < PLAQUE_H && Math.abs(dx) < minX) {
          const push = (minX - Math.abs(dx)) * Math.min(1, 8 * dt) * 0.5;
          const sign = dx >= 0 ? 1 : -1;
          const ba = this.getPlaqueBounds(a);
          const bb = this.getPlaqueBounds(b);
          a.tx = chipClamp(a.tx - sign * push, ba.minX, ba.maxX);
          b.tx = chipClamp(b.tx + sign * push, bb.minX, bb.maxX);
        }
      }
    }
  }

  applyRepel(dt) {
    const draggedPile = this.drag ? this.drag.pile : null;
    const n = this.piles.length;
    for (let i = 0; i < n; i++) {
      const a = this.piles[i];
      if (a === draggedPile || this.isLocked(a) || a.chips.length === 0) continue;
      const ba = this.getBounds(a);
      const za = this.zoneForPile ? this.zoneForPile(a) : null;
      const ra = this.repelDistForPile ? this.repelDistForPile(a) : this.repelDist;

      a.tx = chipClamp(a.tx, ba.minX, ba.maxX);
      a.ty = chipClamp(a.ty, ba.minY, ba.maxY);

      for (let j = i + 1; j < n; j++) {
        const b = this.piles[j];
        if (b === draggedPile || this.isLocked(b) || b.chips.length === 0) continue;
        const zb = this.zoneForPile ? this.zoneForPile(b) : null;
        if (za !== zb) continue;
        const rb = this.repelDistForPile ? this.repelDistForPile(b) : this.repelDist;
        const pairRepel = Math.max(ra, rb);
        let dx = b.tx - a.tx;
        let dy = b.ty - a.ty;
        let dist = Math.hypot(dx, dy);
        if (dist >= pairRepel) continue;
        if (dist < 0.001) {
          dx = 1;
          dy = 0;
          dist = 1;
        }
        const push = (pairRepel - dist) * Math.min(1, this.repelStrength * dt) * 0.5;
        const nx = dx / dist;
        const ny = dy / dist;
        const bb = this.getBounds(b);
        a.tx = chipClamp(a.tx - nx * push, ba.minX, ba.maxX);
        a.ty = chipClamp(a.ty - ny * push, ba.minY, ba.maxY);
        b.tx = chipClamp(b.tx + nx * push, bb.minX, bb.maxX);
        b.ty = chipClamp(b.ty + ny * push, bb.minY, bb.maxY);
      }
    }
  }

  spawnEffect(pile, kind, chipValue) {
    const def = CHIP_MAP.get(chipValue) || CHIP_DEFS[0];
    const color = chipValue === 100 || chipValue === 5000 ? '#FDE68A' : def.fill;
    const s = this.scaleForPile(pile);
    this.effects.push({
      kind,
      x: pile.x,
      y: pile.y,
      r0: (kind === 'split' ? this.chipR * 0.72 : this.chipR * 2.15) * s,
      r1: (kind === 'split' ? this.chipR * 2.15 : this.chipR * 0.72) * s,
      t: 0,
      dur: kind === 'split' ? 0.32 : 0.30,
      color,
    });
  }

  // Split a single chip (>1) into smaller chips, or combine a stack matching an exact chip value
  tryConvertPile(pile) {
    if (!pile || pile.chips.length === 0) return false;
    if (pile.chips.length > 1) {
      const total = sumChips(pile.chips);
      if (CHIP_MAP.has(total)) {
        pile.chips = [total];
        this.spawnEffect(pile, 'combine', total);
        return true;
      }
      return false;
    }
    const val = pile.chips[0];
    if (val <= 1) return false;
    const idx = CHIP_DEFS.findIndex((d) => d.value === val);
    if (idx <= 0) return false;
    const smaller = CHIP_DEFS[idx - 1];
    const count = Math.round(val / smaller.value);
    pile.chips = Array(count).fill(smaller.value);
    this.spawnEffect(pile, 'split', smaller.value);
    return true;
  }

  updateEffects(dt) {
    for (let i = this.effects.length - 1; i >= 0; i--) {
      const fx = this.effects[i];
      fx.t += dt;
      if (fx.t >= fx.dur) this.effects.splice(i, 1);
    }
  }

  update(dt) {
    this.applyRepel(dt);
    this.updateEffects(dt);
    this.updateSortGlides(dt);
    this.updatePlaques(dt);
    const ease = 1 - Math.exp(-14 * dt);
    const draggedPile = this.drag ? this.drag.pile : null;
    for (const p of this.piles) {
      if (p === draggedPile) continue;
      p.x += (p.tx - p.x) * ease;
      p.y += (p.ty - p.y) * ease;
      const targetScale = this.scaleForPile(p);
      p.scale = (p.scale ?? targetScale) + (targetScale - (p.scale ?? targetScale)) * ease;
    }
  }

  // Handle pointer input for plaques + chips (pass newTouches if caller intercepted buttons first)
  handleInput(dt, touches, simTime, newTouches = null) {
    const currentIds = new Set(touches.map((t) => t.id));
    let starts = newTouches;
    if (!starts) {
      starts = [];
      for (const t of touches) {
        if (!this.activePointers.has(t.id)) starts.push(t);
        this.activePointers.set(t.id, { x: t.x, y: t.y });
      }
    } else {
      for (const t of touches) {
        this.activePointers.set(t.id, { x: t.x, y: t.y });
      }
    }

    if (this.enablePlaques) {
      const afterPlaques = this.handlePlaqueInput(touches, simTime);
      starts = starts.filter((t) => afterPlaques.includes(t));
    }

    if (this.canInteract()) {
      for (const t of starts) {
        if (this.drag || this.plaqueDrag) continue;
        const hit = this.hitTestPile(t.x, t.y);
        if (!hit || hit.chips.length === 0 || !this.canDragPile(hit)) continue;

        this.cancelGlidesForPile(hit.id);
        this.drag = {
          pointerId: t.id,
          pile: hit,
          startX: t.x,
          startY: t.y,
          offsetX: hit.x - t.x,
          offsetY: hit.y - t.y,
          holdTime: 0,
          converted: false,
          moved: false,
          snapTargetId: null,
        };
      }
    }

    if (this.drag) {
      const t = touches.find((pt) => pt.id === this.drag.pointerId);
      const dragged = this.drag.pile;
      if (t) {
        const dist = Math.hypot(t.x - this.drag.startX, t.y - this.drag.startY);
        if (dist > TAP_MOVE_LIMIT) this.drag.moved = true;

        if (!this.drag.moved && !this.drag.converted) {
          this.drag.holdTime += dt;
          if (this.drag.holdTime >= HOLD_CONVERT_TIME) {
            this.drag.converted = true;
            this.tryConvertPile(dragged);
          }
        }

        let nx = t.x + this.drag.offsetX;
        let ny = t.y + this.drag.offsetY;
        if (this.clampDrag) {
          nx = chipClamp(nx, this.dragMinX, this.dragMaxX);
          ny = chipClamp(ny, this.dragMinY, this.dragMaxY);
        }
        dragged.x = nx;
        dragged.y = ny;
        dragged.tx = nx;
        dragged.ty = ny;

        if (this.drag.moved) {
          if (this.enablePlaques && this.chipDropToPlaque && this.canInteract() && sumChips(dragged.chips) >= this.plaqueStep) {
            const pl = this.hitTestFreePlaque(dragged.x, dragged.y);
            this.hoverPlaqueId = pl ? pl.id : null;
          } else {
            this.hoverPlaqueId = null;
          }
          if (this.onDragMove) this.onDragMove(dragged, this.drag);
          const target = this.findSnapTarget(dragged.x, dragged.y, dragged);
          this.drag.snapTargetId = target ? target.id : null;
        }
      } else {
        const d = this.drag;
        this.hoverPlaqueId = null;
        if (!d.moved) {
          if (!d.converted) {
            const dtTap = simTime - this.lastTap.time;
            const distTap = Math.hypot(d.startX - this.lastTap.x, d.startY - this.lastTap.y);
            if (dtTap <= DOUBLE_TAP_WINDOW && distTap <= DOUBLE_TAP_DIST && this.lastTap.pileId === dragged.id) {
              this.popTopChip(dragged);
              this.lastTap = { time: -10, x: 0, y: 0, pileId: null };
            } else {
              this.lastTap = { time: simTime, x: d.startX, y: d.startY, pileId: dragged.id };
            }
          }
        } else {
          const absorbed = this.canInteract() ? this.tryAbsorbPileIntoPlaque(dragged) : false;
          const handled = absorbed || (this.onDropPile ? this.onDropPile(dragged, d) : false);
          if (!handled) {
            const target = this.findSnapTarget(dragged.x, dragged.y, dragged);
            if (target) {
              target.chips.push(...dragged.chips);
              sortChipsLargestFirst(target.chips);
              dragged.chips = [];
            } else {
              const b = this.getBounds(dragged);
              dragged.tx = chipClamp(dragged.x, b.minX, b.maxX);
              dragged.ty = chipClamp(dragged.y, b.minY, b.maxY);
            }
          }
        }
        if (this.onDragMove) this.onDragMove(null, null);
        this.drag = null;
        this.pruneEmptyPiles();
      }
    }

    for (const id of Array.from(this.activePointers.keys())) {
      if (!currentIds.has(id)) this.activePointers.delete(id);
    }
  }

  renderPiles(ctx, extraDraw = null) {
    const draggedPile = this.drag ? this.drag.pile : null;
    const snapId = this.drag ? this.drag.snapTargetId : null;
    const glidingIds = new Set();
    for (const g of this.sortGlides) {
      if (g.pileId !== null) glidingIds.add(g.pileId);
    }

    const drawOrder = this.piles
      .filter((pl) => pl !== draggedPile && !glidingIds.has(pl.id))
      .sort((a, b) => a.y - b.y || a.id - b.id);

    for (const pile of drawOrder) {
      drawPile(ctx, pile, {
        chipR: this.chipR,
        stackStepY: this.stackStepY,
        scale: this.scaleForPile(pile),
        isDragged: false,
        isSnapTarget: pile.id === snapId,
        isWin: this.isWin(pile),
      });
    }
    if (draggedPile) {
      drawPile(ctx, draggedPile, {
        chipR: this.chipR,
        stackStepY: this.stackStepY,
        scale: this.scaleForPile(draggedPile),
        isDragged: true,
        isSnapTarget: false,
        isWin: false,
      });
    }

    if (extraDraw) extraDraw(ctx);

    // Visual-only 0.25s ease-out Sort glides
    for (const g of this.sortGlides) {
      const prog = chipClamp(g.t, 0, 1);
      const ease = 1 - Math.pow(1 - prog, 3);
      const x = g.sx + (g.tx - g.sx) * ease;
      const y = g.sy + (g.ty - g.sy) * ease;
      if (!g.hasBelow) {
        ctx.save();
        ctx.beginPath();
        ctx.arc(x + 2, y + 9, this.chipR, 0, Math.PI * 2);
        ctx.fillStyle = g.consumed ? 'rgba(0, 0, 0, 0.16)' : 'rgba(0, 0, 0, 0.24)';
        ctx.fill();
        ctx.restore();
      }
      if (g.consumed) {
        ctx.save();
        ctx.globalAlpha = Math.max(0, 1 - prog);
        drawChip(ctx, x, y, this.chipR, g.value, true, false, this.stackStepY);
        ctx.restore();
      } else {
        drawChip(ctx, x, y, this.chipR, g.value, g.isTop, g.hasBelow, this.stackStepY);
      }
    }

    drawEffectRings(ctx, this.effects);

    // Draw total value bubbles in a final pass so they stay readable above nearby chips
    for (const pile of drawOrder) {
      drawPileBubble(ctx, pile, {
        chipR: this.chipR,
        scale: this.scaleForPile(pile),
        fullSizeBubble: this.fullSizeBubbles,
      });
    }
    if (draggedPile) {
      drawPileBubble(ctx, draggedPile, {
        chipR: this.chipR,
        scale: this.scaleForPile(draggedPile),
        fullSizeBubble: this.fullSizeBubbles,
      });
    }

    // Draw plaques (Y-sorted; dragged plaque always on top) and exact clamped value bubbles
    if (this.enablePlaques && this.plaques.length > 0) {
      const draggedPlaque = this.plaqueDrag ? this.plaqueDrag.plaque : null;
      const mergeId = this.plaqueDrag ? this.plaqueDrag.mergeTargetId : null;
      const plaqueOrder = this.plaques
        .filter((pl) => pl !== draggedPlaque)
        .sort((a, b) => a.y - b.y || a.id - b.id);
      for (const pl of plaqueOrder) {
        drawPlaque(ctx, pl, false, pl.id === mergeId || pl.id === this.hoverPlaqueId, this.isPlaqueWin(pl));
      }
      if (draggedPlaque) {
        drawPlaque(ctx, draggedPlaque, true, false, false);
      }
      for (const pl of plaqueOrder) {
        drawPlaqueBubble(ctx, pl);
      }
      if (draggedPlaque) {
        drawPlaqueBubble(ctx, draggedPlaque);
      }
    }
  }
}
