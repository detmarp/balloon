import { roundRect } from '../core/ui.js';

export const CHIP_R = 46;
export const STACK_STEP_Y = 4;
export const SNAP_DIST = 68;
export const DOUBLE_TAP_WINDOW = 0.36;
export const DOUBLE_TAP_DIST = 40;
export const TAP_MOVE_LIMIT = 14;
export const HOLD_CONVERT_TIME = 0.42;
export const REPEL_STRENGTH = 9;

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
  const py = pile.y + chipR * scale + (compact ? 4 : 7);

  roundRect(ctx, pile.x - pillW / 2, py, pillW, pillH, pillH / 2);
  ctx.fillStyle = 'rgba(0, 0, 0, 0.72)';
  ctx.fill();
  ctx.lineWidth = 1.5;
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.22)';
  ctx.stroke();
  ctx.fillStyle = '#F8FAFC';
  ctx.font = `700 ${fs}px ui-monospace, SFMono-Regular, Menlo, monospace`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(totalStr, pile.x, py + pillH / 2 + 1);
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

// Reusable tactile chip-stacking engine shared across Chips, Roulette, and future table games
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

    // Optional integration hooks for host apps (e.g., Roulette betting spots, Chips buckets)
    this.fullSizeBubbles = !!opts.fullSizeBubbles;
    this.scaleForPile = opts.scaleForPile ?? (() => 1);
    this.isLocked = opts.isLocked ?? (() => false);
    this.isWin = opts.isWin ?? (() => false);
    this.canDragPile = opts.canDragPile ?? (() => true);
    this.boundsForPile = opts.boundsForPile ?? null;
    this.zoneForPile = opts.zoneForPile ?? null;
    this.repelDistForPile = opts.repelDistForPile ?? null;
    this.popTarget = opts.popTarget ?? null;
    this.onDragMove = opts.onDragMove ?? null;
    this.onDropPile = opts.onDropPile ?? null;
    this.canInteract = opts.canInteract ?? (() => true);

    this.nextPileId = 1;
    this.piles = [];
    this.effects = [];
    this.drag = null; // { pointerId, pile, startX, startY, offsetX, offsetY, holdTime, converted, moved, snapTargetId }
    this.lastTap = { time: -10, x: 0, y: 0, pileId: null };
    this.activePointers = new Map();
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

  resetBankroll() {
    this.drag = null;
    this.effects = [];
    this.piles = CHIP_DEFS.map((def, i) => {
      const x = this.trayX(i);
      const chips = Array(def.start).fill(def.value);
      return this.makePile(x, this.trayY, chips, { homeDenom: def.value });
    });
  }

  sortTray(keepPile = () => false) {
    this.drag = null;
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
    return total;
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
    if (this.popTarget) {
      const tgt = this.popTarget(pile, popped);
      popped.tx = tgt.x;
      popped.ty = tgt.y;
    } else if (pile.y >= 540) {
      // Pop tray chips upward onto the open felt
      popped.tx = chipClamp(pile.x, this.minX, this.maxX);
      popped.ty = chipClamp(pile.y - (this.repelDist + 20), this.minY, 520);
    } else {
      // Pop table chips cleanly to the side so they don't immediately re-snap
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

  applyRepel(dt) {
    const draggedPile = this.drag ? this.drag.pile : null;
    const n = this.piles.length;
    for (let i = 0; i < n; i++) {
      const a = this.piles[i];
      if (a === draggedPile || this.isLocked(a) || a.chips.length === 0) continue;
      const ba = this.getBounds(a);
      const za = this.zoneForPile ? this.zoneForPile(a) : null;
      const ra = this.repelDistForPile ? this.repelDistForPile(a) : this.repelDist;

      // Gently clamp piles inside their zone even when alone (e.g., drifting away from bucket edges)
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
    // High-contrast ring color so dark black/brown chips read clearly on felt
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

  // Handle pointer input for chips (pass newTouches if caller intercepted buttons first)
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

    if (this.canInteract()) {
      for (const t of starts) {
        if (this.drag) continue;
        const hit = this.hitTestPile(t.x, t.y);
        if (!hit || hit.chips.length === 0 || !this.canDragPile(hit)) continue;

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
          if (this.onDragMove) this.onDragMove(dragged, this.drag);
          const target = this.findSnapTarget(dragged.x, dragged.y, dragged);
          this.drag.snapTargetId = target ? target.id : null;
        }
      } else {
        const d = this.drag;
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
          const handled = this.onDropPile ? this.onDropPile(dragged, d) : false;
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
    const drawOrder = this.piles
      .filter((pl) => pl !== draggedPile)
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
  }
}
