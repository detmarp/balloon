import { createStage } from './stage.js';
import { loadCurrentGame, saveCurrentGame } from '../preferences.js';
import { LoveLetterGame } from '../love-letter.js';
import { getAvatarMeta, renderAvatarSvg } from '../avatars.js';

const SEAT_W = 360;
const SEAT_H = 260;
const DECK_W = 112;
const DECK_H = 158;
const DECK_CX = 400;
const DECK_CY = 675;
const HAND_W = 86;
const HAND_H = 120;
const MINI_W = 44;
const MINI_H = 58;
const MINI_STEP = 22;
const DRAG_THRESHOLD = 12;
const MAX_ACTION_LOG = 18;
const SHOW_ACTION_LOG = false;

function easeInOut(t) {
  const c = Math.max(0, Math.min(1, t));
  return c < 0.5 ? 4 * c * c * c : 1 - Math.pow(-2 * c + 2, 3) / 2;
}

function lerp(a, b, t) {
  return a + (b - a) * t;
}

function roundRect(g, x, y, w, h, r) {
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

function getSeatLayouts(count) {
  // Logical coordinates in 800 x 1067 (3:4 portrait)
  const leftX = 24;
  const rightX = 800 - 24 - SEAT_W; // 416
  const centerX = (800 - SEAT_W) / 2; // 220
  const row1Y = 28;
  const row2Y = 312;
  const botY = 778;

  if (count === 2) {
    return [
      { id: 0, x: centerX, y: botY, w: SEAT_W, h: SEAT_H, corner: 'tl' },
      { id: 1, x: centerX, y: row2Y, w: SEAT_W, h: SEAT_H, corner: 'tl' },
    ];
  }
  if (count === 3) {
    return [
      { id: 0, x: centerX, y: botY, w: SEAT_W, h: SEAT_H, corner: 'tl' },
      { id: 1, x: leftX, y: row2Y, w: SEAT_W, h: SEAT_H, corner: 'tl' },
      { id: 2, x: rightX, y: row2Y, w: SEAT_W, h: SEAT_H, corner: 'tr' },
    ];
  }
  return [
    { id: 0, x: centerX, y: botY, w: SEAT_W, h: SEAT_H, corner: 'tl' },
    { id: 1, x: leftX, y: row2Y, w: SEAT_W, h: SEAT_H, corner: 'tl' },
    { id: 2, x: centerX, y: row1Y, w: SEAT_W, h: SEAT_H, corner: 'tl' },
    { id: 3, x: rightX, y: row2Y, w: SEAT_W, h: SEAT_H, corner: 'tr' },
  ];
}

function drawCardFace(g, w, h, suit, rank, isMini, highlight) {
  const r = isMini ? 6 : 10;
  roundRect(g, -w / 2, -h / 2, w, h, r);
  g.fillStyle = highlight === 'shown' ? '#fef3c7' : '#fefce8';
  g.fill();

  if (highlight === 'selected') {
    g.lineWidth = 6;
    g.strokeStyle = '#4ade80';
  } else if (highlight === 'choice') {
    g.lineWidth = 3.5;
    g.strokeStyle = '#22c55e';
  } else if (highlight === 'shown') {
    g.lineWidth = 3;
    g.strokeStyle = '#38bdf8';
  } else {
    g.lineWidth = isMini ? 2 : 3;
    g.strokeStyle = isMini ? '#475569' : '#ca8a04';
  }
  g.stroke();

  if (isMini) {
    // Upper-left rank + 2-letter suit so overlapping discards stay readable
    g.fillStyle = '#0f172a';
    g.textAlign = 'left';
    g.textBaseline = 'top';
    g.font = '800 16px system-ui, -apple-system, sans-serif';
    g.fillText(String(rank), -w / 2 + 5, -h / 2 + 4);
    g.font = '700 10px system-ui, -apple-system, sans-serif';
    g.fillStyle = '#334155';
    g.fillText((suit || '').slice(0, 2).toUpperCase(), -w / 2 + 5, -h / 2 + 21);
  } else {
    // Small corner rank
    g.fillStyle = '#92400e';
    g.textAlign = 'left';
    g.textBaseline = 'top';
    g.font = '800 18px system-ui, -apple-system, sans-serif';
    g.fillText(String(rank), -w / 2 + 8, -h / 2 + 7);

    // Center rank + suit label
    g.fillStyle = '#1e293b';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.font = '800 38px system-ui, -apple-system, sans-serif';
    g.fillText(String(rank), 0, -8);

    g.font = '700 14px system-ui, -apple-system, sans-serif';
    g.fillStyle = '#475569';
    const label = suit ? suit[0].toUpperCase() + suit.slice(1) : '';
    g.fillText(label, 0, 26);
  }
}

function drawCardBack(g, w, h, isDeckTop = false, deckCount = 0) {
  const r = Math.min(12, w * 0.11);
  roundRect(g, -w / 2, -h / 2, w, h, r);
  const grad = g.createLinearGradient(-w / 2, -h / 2, w / 2, h / 2);
  grad.addColorStop(0, '#991b1b');
  grad.addColorStop(1, '#641313');
  g.fillStyle = grad;
  g.fill();

  g.lineWidth = 3;
  g.strokeStyle = '#fde68a';
  g.stroke();

  // Inner ornate border
  roundRect(g, -w / 2 + 7, -h / 2 + 7, w - 14, h - 14, Math.max(4, r - 4));
  g.lineWidth = 1.5;
  g.strokeStyle = 'rgba(253, 230, 138, 0.55)';
  g.stroke();

  if (isDeckTop) {
    g.fillStyle = 'rgba(254, 243, 199, 0.85)';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.font = '700 16px system-ui, -apple-system, sans-serif';
    g.fillText('DECK', 0, -24);
    g.font = '800 40px system-ui, -apple-system, sans-serif';
    g.fillStyle = '#fef3c7';
    g.fillText(String(deckCount), 0, 14);
  } else {
    g.fillStyle = '#fde68a';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.font = '700 28px system-ui, -apple-system, sans-serif';
    g.fillText('★', 0, 1);
  }
}

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

export class GameScene {
  constructor(ctx) {
    this.ctx = ctx;
    this._destroyed = false;
    this._busy = false;
    this._cleanupFns = [];
    this.selectedCardIndex = null;
    this._actionSeq = 0;
    this._actionHistory = [];
    this._sprites = new Map(); // cardIndex -> sprite
    this._tempSprites = []; // shuffle flyers etc.
    this._dragging = null;
    this._lastCardTap = null;

    this.savedCurrent = loadCurrentGame(ctx.pulsar);
    this.game = this.savedCurrent ? new LoveLetterGame(this.savedCurrent) : null;

    this.stage = createStage(ctx, {
      fill: '#475569',
      border: '#94a3b8',
      label: '',
      onDraw: (g, now) => this._drawCanvas(g, now),
    });

    const table = document.createElement('div');
    table.style.cssText = 'position:absolute;inset:0;pointer-events:none;';
    this.table = table;

    // Minimal Back button floating at top-left
    const backBtn = document.createElement('button');
    backBtn.type = 'button';
    backBtn.textContent = 'Back';
    backBtn.style.cssText = [
      'position:absolute',
      'left:calc(20 * var(--u))',
      'top:calc(20 * var(--u))',
      'pointer-events:auto',
      'padding:calc(10 * var(--u)) calc(22 * var(--u))',
      'font-size:calc(22 * var(--u))',
      'cursor:pointer',
      'z-index:10',
    ].join(';');
    backBtn.addEventListener('click', () => {
      ctx.pulsar.goto('menu');
    });
    table.appendChild(backBtn);

    // Pass-through action history panel shifted to the right side of the screen
    const logPanel = document.createElement('div');
    logPanel.style.cssText = [
      'position:fixed',
      'right:8px',
      'top:8px',
      'width:220px',
      'max-height:calc(100vh - 16px)',
      'overflow:hidden',
      'pointer-events:none',
      `display:${SHOW_ACTION_LOG ? 'flex' : 'none'}`,
      'flex-direction:column',
      'gap:3px',
      'font-family:ui-monospace,SFMono-Regular,Menlo,monospace',
      'font-size:10px',
      'line-height:1.25',
      'color:#e2e8f0',
      'z-index:20',
    ].join(';');
    const logTitle = document.createElement('div');
    logTitle.textContent = 'Action Log';
    logTitle.style.cssText = 'font-weight:700;font-size:11px;color:#fde68a;text-shadow:0 1px 2px #000;text-align:right;';
    const logList = document.createElement('div');
    logList.style.cssText = 'display:flex;flex-direction:column;gap:2px;';
    logPanel.append(logTitle, logList);
    this.logPanel = logPanel;
    this.logList = logList;
    ctx.el.appendChild(logPanel);

    this.seatRects = new Map();
    this.innerRects = new Map();
    this.seatEls = new Map();
    this.seatAvatarEls = new Map();
    this.seatMarkers = new Map();
    this.seatTokenEls = new Map();
    this.seatOutEls = new Map();

    if (this.game) {
      const count = this.game.setup.players;
      this.avatars = (this.savedCurrent && Array.isArray(this.savedCurrent.avatars))
        ? this.savedCurrent.avatars
        : Array.from({ length: count }, (_, i) => i);

      const seats = getSeatLayouts(count);
      const avatarSize = 68;
      const pad = 12;

      for (const seat of seats) {
        this.seatRects.set(seat.id, { x: seat.x, y: seat.y, w: seat.w, h: seat.h });

        const rect = document.createElement('div');
        rect.style.cssText = [
          'position:absolute',
          `left:calc(${seat.x} * var(--u))`,
          `top:calc(${seat.y} * var(--u))`,
          `width:calc(${seat.w} * var(--u))`,
          `height:calc(${seat.h} * var(--u))`,
          'border:calc(3 * var(--u)) solid rgba(226,232,240,0.45)',
          'border-radius:calc(18 * var(--u))',
          'background:rgba(15,23,42,0.28)',
          'box-sizing:border-box',
        ].join(';');
        this.seatEls.set(seat.id, rect);

        const isRight = seat.corner === 'tr';
        const avatarIndex = this.avatars[seat.id] ?? seat.id;

        const avatarEl = document.createElement('div');
        avatarEl.innerHTML = renderAvatarSvg(avatarIndex);
        avatarEl.style.cssText = [
          'position:absolute',
          isRight ? `right:calc(${pad} * var(--u))` : `left:calc(${pad} * var(--u))`,
          `top:calc(${pad} * var(--u))`,
          `width:calc(${avatarSize} * var(--u))`,
          `height:calc(${avatarSize} * var(--u))`,
          'border-radius:calc(14 * var(--u))',
          'border:calc(3 * var(--u)) solid #f8fafc',
          'box-shadow:0 calc(3 * var(--u)) calc(8 * var(--u)) rgba(0,0,0,0.3)',
          'overflow:hidden',
          'box-sizing:border-box',
        ].join(';');
        this.seatAvatarEls.set(seat.id, avatarEl);

        const tag = document.createElement('div');
        tag.textContent = seat.id === 0 ? 'You' : getAvatarMeta(avatarIndex).name;
        tag.style.cssText = [
          'position:absolute',
          isRight
            ? `right:calc(${pad + avatarSize + 12} * var(--u))`
            : `left:calc(${pad + avatarSize + 12} * var(--u))`,
          `top:calc(${pad} * var(--u))`,
          'display:flex',
          'align-items:flex-start',
          'line-height:1',
          'color:rgba(241,245,249,0.9)',
          'font-size:calc(24 * var(--u))',
          'font-weight:700',
        ].join(';');

        const playArea = document.createElement('div');
        playArea.style.cssText = [
          'position:absolute',
          isRight
            ? `right:calc(${pad + avatarSize + 12} * var(--u))`
            : `left:calc(${pad + avatarSize + 12} * var(--u))`,
          isRight
            ? `left:calc(${pad} * var(--u))`
            : `right:calc(${pad} * var(--u))`,
          `top:calc(${pad + 34} * var(--u))`,
          `bottom:calc(${pad} * var(--u))`,
          'border:calc(2 * var(--u)) dashed rgba(226,232,240,0.45)',
          'border-radius:calc(12 * var(--u))',
          'background:rgba(15,23,42,0.22)',
          'box-sizing:border-box',
        ].join(';');

        const innerX = isRight ? seat.x + pad : seat.x + pad + avatarSize + 12;
        const innerW = seat.w - (pad * 2 + avatarSize + 12);
        const innerY = seat.y + pad + 34;
        const innerH = seat.h - (pad * 2 + 34);
        this.innerRects.set(seat.id, { x: innerX, y: innerY, w: innerW, h: innerH });

        const chipSize = 36;
        const chipOffset = pad + (avatarSize - chipSize) / 2;
        const marker = document.createElement('div');
        marker.style.cssText = [
          'position:absolute',
          isRight
            ? `right:calc(${chipOffset} * var(--u))`
            : `left:calc(${chipOffset} * var(--u))`,
          `top:calc(${pad + avatarSize + 14} * var(--u))`,
          `width:calc(${chipSize} * var(--u))`,
          `height:calc(${chipSize} * var(--u))`,
          'border-radius:50%',
          'background:radial-gradient(circle at 35% 35%, #fef08a, #facc15 60%, #ca8a04)',
          'border:calc(3 * var(--u)) solid #fef9c3',
          'box-shadow:0 calc(3 * var(--u)) calc(8 * var(--u)) rgba(0,0,0,0.4), 0 0 calc(10 * var(--u)) rgba(253,224,71,0.65)',
          'box-sizing:border-box',
          'display:none',
        ].join(';');
        this.seatMarkers.set(seat.id, marker);

        const tokenEl = document.createElement('div');
        tokenEl.style.cssText = [
          'position:absolute',
          isRight ? `left:calc(${pad} * var(--u))` : `right:calc(${pad} * var(--u))`,
          `top:calc(${pad} * var(--u))`,
          'display:flex',
          'align-items:center',
          'gap:calc(4 * var(--u))',
          'font-size:calc(18 * var(--u))',
          'font-weight:800',
          'color:#fde047',
          'text-shadow:0 calc(1 * var(--u)) calc(3 * var(--u)) rgba(0,0,0,0.65)',
        ].join(';');
        const pData = this.game.core.players[seat.id];
        const tCount = pData ? pData.tokens : 0;
        tokenEl.textContent = tCount > 0 ? `♥ ${tCount}` : '';
        this.seatTokenEls.set(seat.id, tokenEl);

        const outEl = document.createElement('div');
        outEl.textContent = 'OUT';
        outEl.style.cssText = [
          'position:absolute',
          isRight ? `left:calc(${pad} * var(--u))` : `right:calc(${pad} * var(--u))`,
          `top:calc(${pad} * var(--u))`,
          'display:none',
          'align-items:center',
          'font-size:calc(20 * var(--u))',
          'font-weight:800',
          'letter-spacing:0.06em',
          'color:#f87171',
          'background:rgba(15,23,42,0.8)',
          'padding:calc(2 * var(--u)) calc(8 * var(--u))',
          'border-radius:calc(6 * var(--u))',
          'border:calc(2 * var(--u)) solid #ef4444',
          'line-height:1.1',
          'z-index:6',
        ].join(';');
        this.seatOutEls.set(seat.id, outEl);

        rect.append(tag, tokenEl, outEl, playArea, avatarEl, marker);
        table.appendChild(rect);
      }

      // Transparent HTML hit-zone over the canvas deck so Deal / Draw / Drag work cleanly
      const deckZone = document.createElement('div');
      deckZone.style.cssText = [
        'position:absolute',
        `left:calc(${DECK_CX - DECK_W / 2} * var(--u))`,
        `top:calc(${DECK_CY - DECK_H / 2} * var(--u))`,
        `width:calc(${DECK_W} * var(--u))`,
        `height:calc(${DECK_H} * var(--u))`,
        'pointer-events:auto',
        'touch-action:none',
        'z-index:5',
      ].join(';');
      this.deckZone = deckZone;
      table.appendChild(deckZone);

      // Seed initial sprites for any cards already outside the deck (restore on reload)
      this._layoutAllSprites(false);
      this._syncTurnUI();
      this._bindDrawDrag();
      this._bindCanvasCardPick();
      this.stage.requestDraw();
    }

    this.stage.overlay.appendChild(table);
  }

  _recordAction(action) {
    this._actionSeq += 1;
    this._actionHistory.push({ seq: this._actionSeq, action });
    if (this._actionHistory.length > MAX_ACTION_LOG) {
      this._actionHistory.shift();
    }
    if (!this.logList) return;
    this.logList.innerHTML = '';
    for (const entry of this._actionHistory) {
      const row = document.createElement('div');
      row.style.cssText = [
        'background:rgba(15,23,42,0.72)',
        'border:1px solid rgba(148,163,184,0.28)',
        'border-radius:4px',
        'padding:2px 5px',
        'word-break:break-all',
      ].join(';');
      const num = document.createElement('span');
      num.textContent = `#${entry.seq} `;
      num.style.color = '#fde047';
      const json = document.createElement('span');
      json.textContent = JSON.stringify(entry.action);
      row.append(num, json);
      this.logList.appendChild(row);
    }
  }

  _toLogical(clientX, clientY) {
    const rect = this.stage.canvas.getBoundingClientRect();
    const { boxX, boxY, scale } = this.stage.getRect();
    return {
      x: (clientX - rect.left - boxX) / scale,
      y: (clientY - rect.top - boxY) / scale,
    };
  }

  _activeHeld() {
    if (!this.game) return [];
    return this.game.deck.cardsByOwner(`player${this.game.core.turnIndex}`);
  }

  _canDraw() {
    if (!this.game || this.game.core.phase !== 'playing') return false;
    if (this.game.deck.order.length === 0) return false;
    return this._activeHeld().length < 2;
  }

  _canPlay() {
    if (!this.game || this.game.core.phase !== 'playing') return false;
    return this._activeHeld().length >= 2;
  }

  _getHandTarget(playerIndex, idxInHand, countInHand) {
    const inner = this.innerRects.get(playerIndex);
    if (!inner) return { x: DECK_CX, y: DECK_CY, w: HAND_W, h: HAND_H };
    const gap = 10;
    const totalW = countInHand * HAND_W + Math.max(0, countInHand - 1) * gap;
    const startX = inner.x + (inner.w - totalW) / 2;
    return {
      x: startX + idxInHand * (HAND_W + gap) + HAND_W / 2,
      y: inner.y + 8 + HAND_H / 2,
      w: HAND_W,
      h: HAND_H,
    };
  }

  _getDiscardTarget(playerIndex, idxInRow) {
    const inner = this.innerRects.get(playerIndex);
    if (!inner) return { x: DECK_CX, y: DECK_CY, w: MINI_W, h: MINI_H };
    return {
      x: inner.x + 8 + MINI_W / 2 + idxInRow * MINI_STEP,
      y: inner.y + inner.h - 6 - MINI_H / 2,
      w: MINI_W,
      h: MINI_H,
    };
  }

  _getShownTarget(playerIndex, idxInRow) {
    const inner = this.innerRects.get(playerIndex);
    if (!inner) return { x: DECK_CX, y: DECK_CY, w: MINI_W, h: MINI_H };
    return {
      x: inner.x + inner.w - 8 - MINI_W / 2 - idxInRow * (MINI_W + 4),
      y: inner.y + inner.h - 6 - MINI_H / 2,
      w: MINI_W,
      h: MINI_H,
    };
  }

  _ensureSprite(cardIndex, initProps) {
    let sp = this._sprites.get(cardIndex);
    if (!sp) {
      const card = this.game.deck.getCard(cardIndex);
      sp = {
        index: cardIndex,
        suit: card ? card.suit : '',
        rank: card ? card.rank : 0,
        x: initProps.x ?? DECK_CX,
        y: initProps.y ?? DECK_CY,
        w: initProps.w ?? DECK_W,
        h: initProps.h ?? DECK_H,
        rot: initProps.rot ?? 0,
        flip: initProps.flip ?? 0,
        z: initProps.z ?? 1,
        isMini: Boolean(initProps.isMini),
        highlight: initProps.highlight ?? null,
        anim: null,
      };
      this._sprites.set(cardIndex, sp);
    }
    return sp;
  }

  _animateSprite(sp, target, duration = 220, delay = 0) {
    const now = performance.now();
    const from = {
      x: sp.x,
      y: sp.y,
      w: sp.w,
      h: sp.h,
      rot: sp.rot,
      flip: sp.flip,
    };
    sp.anim = {
      start: now + delay,
      duration: Math.max(1, duration),
      from,
      to: {
        x: target.x ?? from.x,
        y: target.y ?? from.y,
        w: target.w ?? from.w,
        h: target.h ?? from.h,
        rot: target.rot ?? from.rot,
        flip: target.flip ?? from.flip,
      },
    };
    if (target.z !== undefined) sp.z = target.z;
    if (target.isMini !== undefined) sp.isMini = target.isMini;
    if (target.highlight !== undefined) sp.highlight = target.highlight;
    this.stage.requestDraw();
  }

  _layoutAllSprites(animate = true, duration = 200) {
    if (!this.game) return;
    const count = this.game.setup.players;
    const activeId = this.game.core.turnIndex;
    const canPlay = this._canPlay();

    for (let p = 0; p < count; p++) {
      const held = this.game.deck.cardsByOwner(`player${p}`);
      held.forEach((c, idx) => {
        const tgt = this._getHandTarget(p, idx, held.length);
        const highlight = (canPlay && p === activeId)
          ? (this.selectedCardIndex === c.index ? 'selected' : 'choice')
          : null;
        const sp = this._ensureSprite(c.index, {
          ...tgt,
          flip: 1,
          z: 5 + idx,
          isMini: false,
          highlight,
        });
        sp.highlight = highlight;
        sp.isMini = false;
        sp.z = 5 + idx;
        if (animate) {
          this._animateSprite(sp, { ...tgt, flip: 1, rot: 0, z: 5 + idx, isMini: false, highlight }, duration);
        } else {
          sp.x = tgt.x;
          sp.y = tgt.y;
          sp.w = tgt.w;
          sp.h = tgt.h;
          sp.flip = 1;
          sp.anim = null;
        }
      });

      const discards = this.game.deck.cardsByOwner(`discard${p}`);
      discards.forEach((c, idx) => {
        const tgt = this._getDiscardTarget(p, idx);
        const sp = this._ensureSprite(c.index, {
          ...tgt,
          flip: 1,
          z: 10 + idx,
          isMini: true,
          highlight: null,
        });
        sp.isMini = true;
        sp.highlight = null;
        sp.z = 10 + idx;
        if (animate) {
          this._animateSprite(sp, { ...tgt, flip: 1, rot: 0, z: 10 + idx, isMini: true, highlight: null }, duration);
        } else {
          sp.x = tgt.x;
          sp.y = tgt.y;
          sp.w = tgt.w;
          sp.h = tgt.h;
          sp.flip = 1;
          sp.anim = null;
        }
      });

      const shown = this.game.deck.cardsByOwner(`shown${p}`);
      shown.forEach((c, idx) => {
        const tgt = this._getShownTarget(p, idx);
        const sp = this._ensureSprite(c.index, {
          ...tgt,
          flip: 1,
          z: 20 + idx,
          isMini: true,
          highlight: 'shown',
        });
        sp.isMini = true;
        sp.highlight = 'shown';
        sp.z = 20 + idx;
        if (animate) {
          this._animateSprite(sp, { ...tgt, flip: 1, rot: 0, z: 20 + idx, isMini: true, highlight: 'shown' }, duration);
        } else {
          sp.x = tgt.x;
          sp.y = tgt.y;
          sp.w = tgt.w;
          sp.h = tgt.h;
          sp.flip = 1;
          sp.anim = null;
        }
      });
    }
    this.stage.requestDraw();
  }

  _stepSprite(sp, now) {
    if (!sp.anim) return false;
    const a = sp.anim;
    if (now < a.start) return true;
    const raw = (now - a.start) / a.duration;
    if (raw >= 1) {
      sp.x = a.to.x;
      sp.y = a.to.y;
      sp.w = a.to.w;
      sp.h = a.to.h;
      sp.rot = a.to.rot;
      sp.flip = a.to.flip;
      sp.anim = null;
      return false;
    }
    const t = easeInOut(raw);
    sp.x = lerp(a.from.x, a.to.x, t);
    sp.y = lerp(a.from.y, a.to.y, t);
    sp.w = lerp(a.from.w, a.to.w, t);
    sp.h = lerp(a.from.h, a.to.h, t);
    sp.rot = lerp(a.from.rot, a.to.rot, t);
    sp.flip = lerp(a.from.flip, a.to.flip, t);
    return true;
  }

  _drawSprite(g, sp) {
    const flip = Math.max(0, Math.min(1, sp.flip));
    const scaleX = Math.max(0.03, Math.abs(Math.cos(flip * Math.PI)));
    const showFace = flip >= 0.5;

    g.save();
    g.translate(sp.x, sp.y);
    if (sp.rot) g.rotate(sp.rot);
    g.scale(scaleX, 1);

    // Subtle lift shadow
    g.shadowColor = sp.highlight === 'selected'
      ? 'rgba(74, 222, 128, 0.75)'
      : sp.highlight === 'choice'
        ? 'rgba(34, 197, 94, 0.45)'
        : 'rgba(15, 23, 42, 0.4)';
    g.shadowBlur = sp.highlight ? 14 : 8;
    g.shadowOffsetX = 0;
    g.shadowOffsetY = 3;

    if (showFace) {
      drawCardFace(g, sp.w, sp.h, sp.suit, sp.rank, sp.isMini, sp.highlight);
    } else {
      drawCardBack(g, sp.w, sp.h, false, 0);
    }
    g.restore();
  }

  _drawCanvas(g, now) {
    if (!this.game) return false;
    let animating = false;

    // 1. Draw the deck stack at center
    const deckCount = this.game.deck.cardsByOwner('deck').length;
    if (deckCount > 0) {
      const layers = Math.min(4, Math.max(1, Math.ceil(deckCount / 4)));
      for (let i = layers - 1; i >= 0; i--) {
        g.save();
        g.translate(DECK_CX + i * 2.5, DECK_CY + i * 2.5);
        g.shadowColor = i === layers - 1 ? 'rgba(15, 23, 42, 0.45)' : 'transparent';
        g.shadowBlur = 8;
        g.shadowOffsetX = 4;
        g.shadowOffsetY = 5;
        drawCardBack(g, DECK_W, DECK_H, i === 0, deckCount);
        g.restore();
      }
    } else {
      g.save();
      g.translate(DECK_CX, DECK_CY);
      roundRect(g, -DECK_W / 2, -DECK_H / 2, DECK_W, DECK_H, 12);
      g.strokeStyle = 'rgba(226, 232, 240, 0.35)';
      g.lineWidth = 3;
      g.setLineDash([8, 6]);
      g.stroke();
      g.fillStyle = 'rgba(241, 245, 249, 0.4)';
      g.font = '700 18px system-ui, -apple-system, sans-serif';
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.fillText('EMPTY', 0, 0);
      g.restore();
    }

    // 2. Step and draw temporary shuffle flyers
    const stillActive = [];
    for (const sp of this._tempSprites) {
      if (this._stepSprite(sp, now)) {
        animating = true;
      }
      if (sp.removeAt && now >= sp.removeAt) {
        continue;
      }
      stillActive.push(sp);
    }
    this._tempSprites = stillActive;

    // 3. Step and sort persistent card sprites by z
    const list = [...this._sprites.values()];
    for (const sp of list) {
      if (this._stepSprite(sp, now)) {
        animating = true;
      }
    }
    list.sort((a, b) => a.z - b.z);

    // Draw shuffle flyers slightly behind flying hand cards unless higher z
    const combined = [...list, ...this._tempSprites].sort((a, b) => a.z - b.z);
    for (const sp of combined) {
      this._drawSprite(g, sp);
    }

    return animating;
  }

  _isGuardSelected() {
    if (!this.game || this.selectedCardIndex === null) return false;
    const card = this.game.deck.getCard(this.selectedCardIndex);
    return Boolean(card && card.suit === 'guard');
  }

  _syncGuessBar(show) {
    if (!show) {
      if (this.guessBar) {
        this.guessBar.remove();
        this.guessBar = null;
      }
      return;
    }

    if (!this.guessBar) {
      const bar = document.createElement('div');
      bar.style.cssText = [
        'position:absolute',
        'left:50%',
        'top:calc(520 * var(--u))',
        'transform:translateX(-50%)',
        'display:flex',
        'gap:calc(8 * var(--u))',
        'padding:calc(8 * var(--u)) calc(10 * var(--u))',
        'border-radius:calc(14 * var(--u))',
        'background:rgba(15,23,42,0.88)',
        'pointer-events:auto',
        'z-index:18',
      ].join(';');
      this.guessBar = bar;
      this.table.appendChild(bar);
    }

    this.guessBar.innerHTML = '';
    const ranks = [
      { rank: 2, label: '2 Pr' },
      { rank: 3, label: '3 Ba' },
      { rank: 4, label: '4 Hm' },
      { rank: 5, label: '5 Pn' },
      { rank: 6, label: '6 Ki' },
      { rank: 7, label: '7 Co' },
      { rank: 8, label: '8 Ps' },
    ];
    for (const item of ranks) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.textContent = item.label;
      const selected = this.selectedGuessRank === item.rank;
      btn.className = selected ? 'll-choice ll-choice--selected' : 'll-choice';
      btn.style.cssText = [
        'padding:calc(10 * var(--u)) calc(12 * var(--u))',
        'font-size:calc(18 * var(--u))',
        'font-weight:800',
        'color:#f0fdf4',
        'background:rgba(20,83,45,0.9)',
        'border-radius:calc(10 * var(--u))',
        'white-space:nowrap',
      ].join(';');
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        if (this._busy) return;
        this.selectedGuessRank = item.rank;
        this._syncTurnUI();
      });
      this.guessBar.appendChild(btn);
    }
  }

  _syncTurnUI() {
    if (!this.game) return;
    const activeId = this.game.core.turnIndex;
    const canPlay = this._canPlay();

    if (!canPlay) {
      this.selectedCardIndex = null;
      this.selectedTargetIndex = null;
      this.selectedGuessRank = null;
    }

    const guardMode = canPlay && this._isGuardSelected();
    const eligibleTargets = guardMode ? this.game.getEligibleTargets(activeId) : [];

    for (const [id, rect] of this.seatEls.entries()) {
      const p = this.game.core.players[id];
      const eliminated = Boolean(p && p.eliminated);
      const active = id === activeId && !eliminated;
      const isEligible = guardMode && eligibleTargets.includes(id);
      const isTargetSelected = isEligible && this.selectedTargetIndex === id;
      const avatarEl = this.seatAvatarEls.get(id);
      const outEl = this.seatOutEls.get(id);

      rect.style.opacity = eliminated ? '0.45' : '1';
      rect.classList.remove('ll-choice', 'll-choice--selected');
      rect.style.borderColor = active ? '#fde047' : 'rgba(226,232,240,0.45)';
      rect.style.pointerEvents = 'none';
      rect.style.cursor = 'default';
      rect.onclick = null;

      if (avatarEl) {
        avatarEl.classList.remove('ll-choice', 'll-choice--selected');
        avatarEl.style.border = 'calc(3 * var(--u)) solid #f8fafc';
        avatarEl.style.outline = 'none';
        avatarEl.style.boxShadow = '0 calc(3 * var(--u)) calc(8 * var(--u)) rgba(0,0,0,0.3)';
      }

      if (isEligible) {
        rect.style.pointerEvents = 'auto';
        rect.style.cursor = 'pointer';
        rect.onclick = () => {
          if (this._busy) return;
          this.selectedTargetIndex = id;
          this._syncTurnUI();
        };
        if (avatarEl) {
          avatarEl.classList.add('ll-choice');
          avatarEl.style.border = '';
          avatarEl.style.boxShadow = '';
          avatarEl.style.outline = isTargetSelected
            ? 'calc(4 * var(--u)) solid #4ade80'
            : 'calc(2 * var(--u)) solid rgba(34,197,94,0.85)';
          avatarEl.style.outlineOffset = 'calc(3 * var(--u))';
          if (isTargetSelected) {
            avatarEl.classList.add('ll-choice--selected');
          }
        }
      }

      if (outEl) {
        outEl.style.display = eliminated ? 'flex' : 'none';
      }

      const marker = this.seatMarkers.get(id);
      if (marker) marker.style.display = active ? 'block' : 'none';
    }

    // Update canvas highlights
    for (const sp of this._sprites.values()) {
      const card = this.game.deck.getCard(sp.index);
      if (!card) continue;
      if (card.owner === `player${activeId}` && canPlay) {
        sp.highlight = this.selectedCardIndex === sp.index ? 'selected' : 'choice';
      } else if (card.owner.startsWith('shown')) {
        sp.highlight = 'shown';
      } else {
        sp.highlight = null;
      }
    }

    this._syncGuessBar(guardMode && eligibleTargets.length > 0);
    this._syncDeckActionButton(guardMode, eligibleTargets);
    this.stage.requestDraw();
  }

  _syncDeckActionButton(guardMode = false, eligibleTargets = []) {
    if (this.actionBtn) {
      this.actionBtn.remove();
      this.actionBtn = null;
    }
    if (!this.game || !this.deckZone) return;

    if (this.game.core.phase === 'ready') {
      const dealBtn = document.createElement('button');
      dealBtn.type = 'button';
      dealBtn.textContent = 'Deal';
      dealBtn.className = 'll-deck-btn ll-choice';
      dealBtn.style.touchAction = 'none';
      dealBtn.addEventListener('click', () => {
        this._runDeal(dealBtn);
      });
      this.deckZone.appendChild(dealBtn);
      this.actionBtn = dealBtn;
    } else if (this.game.core.phase === 'round_over') {
      const nextBtn = document.createElement('button');
      nextBtn.type = 'button';
      nextBtn.textContent = 'Next Round';
      nextBtn.className = 'll-deck-btn ll-choice';
      nextBtn.style.touchAction = 'none';
      nextBtn.addEventListener('click', () => {
        this._runNextRound(nextBtn);
      });
      this.deckZone.appendChild(nextBtn);
      this.actionBtn = nextBtn;
    } else if (this._canPlay() && this.selectedCardIndex !== null) {
      if (!guardMode || eligibleTargets.length === 0) {
        const discardBtn = document.createElement('button');
        discardBtn.type = 'button';
        discardBtn.textContent = 'Discard';
        discardBtn.className = 'll-deck-btn ll-choice ll-choice--selected';
        discardBtn.style.touchAction = 'none';
        discardBtn.addEventListener('click', () => {
          this._runPlay(this.selectedCardIndex, null, null);
        });
        this.deckZone.appendChild(discardBtn);
        this.actionBtn = discardBtn;
      } else if (this.selectedTargetIndex === null || this.selectedGuessRank === null) {
        // Waiting for both target player and guessed card rank
      } else {
        const playBtn = document.createElement('button');
        playBtn.type = 'button';
        playBtn.textContent = 'Play';
        playBtn.className = 'll-deck-btn ll-choice ll-choice--selected';
        playBtn.style.touchAction = 'none';
        playBtn.addEventListener('click', () => {
          this._runPlay(
            this.selectedCardIndex,
            this.selectedTargetIndex,
            this.selectedGuessRank
          );
        });
        this.deckZone.appendChild(playBtn);
        this.actionBtn = playBtn;
      }
    } else if (this._canDraw()) {
      const drawBtn = document.createElement('button');
      drawBtn.type = 'button';
      drawBtn.textContent = 'Draw';
      drawBtn.className = 'll-deck-btn ll-choice';
      drawBtn.style.touchAction = 'none';
      this.deckZone.appendChild(drawBtn);
      this.actionBtn = drawBtn;
    }
  }

  _bindCanvasCardPick() {
    const onPointerDown = (e) => {
      if (this._busy || !this._canPlay()) return;
      const pt = this._toLogical(e.clientX, e.clientY);
      const activeId = this.game.core.turnIndex;
      const held = this.game.deck.cardsByOwner(`player${activeId}`);

      for (let i = held.length - 1; i >= 0; i--) {
        const sp = this._sprites.get(held[i].index);
        if (!sp) continue;
        if (
          pt.x >= sp.x - sp.w / 2 &&
          pt.x <= sp.x + sp.w / 2 &&
          pt.y >= sp.y - sp.h / 2 &&
          pt.y <= sp.y + sp.h / 2
        ) {
          this.selectedCardIndex = held[i].index;
          this.selectedTargetIndex = null;
          this.selectedGuessRank = null;
          this._syncTurnUI();
          break;
        }
      }
    };

    this.stage.canvas.addEventListener('pointerdown', onPointerDown);
    this._cleanupFns.push(() => {
      this.stage.canvas.removeEventListener('pointerdown', onPointerDown);
    });
  }

  _bindDrawDrag() {
    let dragging = null;

    const onPointerDown = (e) => {
      if (this._busy || !this._canDraw()) return;
      e.preventDefault();
      e.stopPropagation();

      const start = this._toLogical(e.clientX, e.clientY);
      dragging = {
        pointerId: e.pointerId,
        start,
        last: start,
        moved: false,
        committed: false,
        drawnAction: null,
        sprite: null,
      };
    };

    const onPointerMove = (e) => {
      if (!dragging || e.pointerId !== dragging.pointerId) return;
      const pt = this._toLogical(e.clientX, e.clientY);
      const dist = Math.hypot(pt.x - dragging.start.x, pt.y - dragging.start.y);

      if (!dragging.moved && dist >= DRAG_THRESHOLD) {
        dragging.moved = true;
        if (this.actionBtn) this.actionBtn.style.opacity = '0.25';
        const sp = {
          index: -1,
          suit: '',
          rank: 0,
          x: pt.x,
          y: pt.y,
          w: HAND_W,
          h: HAND_H,
          rot: 0,
          flip: 0,
          z: 50,
          isMini: false,
          highlight: null,
          anim: null,
        };
        dragging.sprite = sp;
        this._tempSprites.push(sp);
        this.stage.requestDraw();
      }

      if (!dragging.moved || !dragging.sprite) return;

      const seatRect = this.seatRects.get(this.game.core.turnIndex);
      const inside = seatRect
        && pt.x >= seatRect.x
        && pt.x <= seatRect.x + seatRect.w
        && pt.y >= seatRect.y
        && pt.y <= seatRect.y + seatRect.h;

      if (inside && !dragging.committed) {
        dragging.committed = true;
        // Send draw command now; flip strictly upon seeing draw_card action
        const gen = this.game.command({ type: 'draw' });
        for (const action of gen) {
          this._recordAction(action);
          if (action.type === 'draw_card') {
            dragging.drawnAction = action;
            const drawnCard = this.game.deck.getCard(action.cardIndex);
            // Replace temp drag sprite with real tracked card sprite starting face-down and flipping!
            this._tempSprites = this._tempSprites.filter((s) => s !== dragging.sprite);
            const sp = this._ensureSprite(action.cardIndex, {
              x: pt.x,
              y: pt.y,
              w: HAND_W,
              h: HAND_H,
              flip: 0,
              z: 50,
              isMini: false,
              highlight: null,
            });
            sp.suit = drawnCard.suit;
            sp.rank = drawnCard.rank;
            sp.x = pt.x;
            sp.y = pt.y;
            sp.w = HAND_W;
            sp.h = HAND_H;
            sp.flip = 0;
            sp.z = 50;
            sp.isMini = false;
            dragging.sprite = sp;
            // Snappy card flip from 0 -> 1
            this._animateSprite(sp, { flip: 1, z: 50 }, 240);
          }
        }
        if (this.actionBtn) {
          this.actionBtn.remove();
          this.actionBtn = null;
        }
        saveCurrentGame(this.ctx.pulsar, { ...this.game.toSaveBlob(), avatars: this.avatars });
      }

      let x = pt.x;
      let y = pt.y;
      if (dragging.committed && seatRect) {
        x = Math.max(seatRect.x + HAND_W / 2, Math.min(seatRect.x + seatRect.w - HAND_W / 2, x));
        y = Math.max(seatRect.y + HAND_H / 2, Math.min(seatRect.y + seatRect.h - HAND_H / 2, y));
      }

      dragging.last = { x, y };
      dragging.sprite.x = x;
      dragging.sprite.y = y;
      if (dragging.sprite.anim) {
        dragging.sprite.anim.from.x = x;
        dragging.sprite.anim.to.x = x;
        dragging.sprite.anim.from.y = y;
        dragging.sprite.anim.to.y = y;
      }
      this.stage.requestDraw();
    };

    const onPointerUp = (e) => {
      if (!dragging || e.pointerId !== dragging.pointerId) return;
      const state = dragging;
      dragging = null;

      if (this.actionBtn) this.actionBtn.style.opacity = '';

      if (!state.moved) {
        this._runDraw();
        return;
      }

      if (state.committed && state.drawnAction) {
        // Glide both hand cards smoothly into their side-by-side play-area slots
        this._layoutAllSprites(true, 220);
        this._syncTurnUI();
      } else if (state.sprite) {
        // Abort: ease back onto deck and remove
        const sp = state.sprite;
        sp.removeAt = performance.now() + 210;
        this._animateSprite(sp, { x: DECK_CX, y: DECK_CY, w: DECK_W, h: DECK_H, rot: 0, flip: 0 }, 200);
      }
    };

    this.deckZone.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);
    window.addEventListener('pointercancel', onPointerUp);

    this._cleanupFns.push(() => {
      this.deckZone.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
      window.removeEventListener('pointercancel', onPointerUp);
    });
  }

  _updateTokenBadge(playerIndex, tokens) {
    const el = this.seatTokenEls.get(playerIndex);
    if (!el) return;
    el.textContent = tokens > 0 ? `♥ ${tokens}` : '';
  }

  _animateMove(action, counters) {
    const { cardIndex, from, to, visibility } = action;
    const isBack = visibility === 'facedown';

    if (to === 'deck') {
      const sp = this._ensureSprite(cardIndex, {
        x: DECK_CX,
        y: DECK_CY,
        w: HAND_W,
        h: HAND_H,
        flip: 1,
        z: 35,
        isMini: false,
        highlight: null,
      });
      sp.highlight = null;
      this._animateSprite(
        sp,
        { x: DECK_CX, y: DECK_CY, w: DECK_W, h: DECK_H, rot: 0, flip: 0, z: 30, isMini: false, highlight: null },
        200
      );
      counters.gatherCount += 1;
      return;
    }

    if (to.startsWith('player')) {
      const playerIndex = Number(to.slice(6));
      const held = this.game.deck.cardsByOwner(to);
      const sp = this._ensureSprite(cardIndex, {
        x: from === 'deck' ? DECK_CX : DECK_CX,
        y: from === 'deck' ? DECK_CY : DECK_CY,
        w: from === 'deck' ? DECK_W : HAND_W,
        h: from === 'deck' ? DECK_H : HAND_H,
        flip: from === 'deck' ? 0 : 1,
        z: 40 + counters.moveStep,
        isMini: false,
        highlight: null,
      });
      held.forEach((c, idx) => {
        const tgt = this._getHandTarget(playerIndex, idx, held.length);
        const s = this._ensureSprite(c.index, { ...tgt, flip: isBack ? 0 : 1, z: 5 + idx, isMini: false });
        if (c.index === cardIndex) {
          this._animateSprite(sp, { ...tgt, flip: isBack ? 0 : 1, rot: 0, z: 40 + counters.moveStep, isMini: false }, 260);
        } else {
          this._animateSprite(s, { ...tgt, rot: 0, z: 5 + idx, isMini: false }, 200);
        }
      });
      counters.moveStep += 1;
      return;
    }

    if (to.startsWith('discard')) {
      const playerIndex = Number(to.slice(7));
      const discards = this.game.deck.cardsByOwner(to);
      const idxInRow = Math.max(0, discards.length - 1);
      const tgt = this._getDiscardTarget(playerIndex, idxInRow);
      const sp = this._ensureSprite(cardIndex, {
        ...tgt,
        flip: 1,
        z: 40,
        isMini: false,
        highlight: null,
      });
      sp.highlight = null;
      this._animateSprite(sp, { ...tgt, flip: 1, rot: 0, z: 10 + idxInRow, isMini: true, highlight: null }, 220);

      // Glide remaining hand card(s) smoothly into centered position
      const held = this.game.deck.cardsByOwner(`player${playerIndex}`);
      held.forEach((c, idx) => {
        const hTgt = this._getHandTarget(playerIndex, idx, held.length);
        const hs = this._ensureSprite(c.index, { ...hTgt, flip: 1, z: 5 + idx, isMini: false });
        hs.highlight = null;
        this._animateSprite(hs, { ...hTgt, flip: 1, rot: 0, z: 5 + idx, isMini: false, highlight: null }, 200);
      });
    }
  }

  async _consumeActionStream(gen) {
    const counters = { shuffleStep: 0, moveStep: 0, gatherCount: 0 };
    let gatheredAny = false;

    for (const action of gen) {
      if (this._destroyed) return;
      this._recordAction(action);

      if (action.type === 'move') {
        if (action.to === 'deck') {
          gatheredAny = true;
          this._animateMove(action, counters);
          await sleep(40);
        } else {
          this._animateMove(action, counters);
          await sleep(action.from === 'deck' ? 90 : 220);
        }
      } else if (action.type === 'shuffle_card') {
        if (gatheredAny) {
          gatheredAny = false;
          await sleep(220);
          this._sprites.clear();
          this.stage.requestDraw();
        }
        const dir = counters.shuffleStep % 2 === 0 ? 1 : -1;
        const dist = 68 + (counters.shuffleStep % 3) * 18;
        const sp = {
          index: -1,
          suit: '',
          rank: 0,
          x: DECK_CX,
          y: DECK_CY,
          w: DECK_W - 8,
          h: DECK_H - 8,
          rot: 0,
          flip: 0,
          z: 30 + counters.shuffleStep,
          isMini: false,
          highlight: null,
          anim: null,
          removeAt: performance.now() + 310,
        };
        this._tempSprites.push(sp);
        this._animateSprite(sp, { x: DECK_CX + dir * dist, rot: dir * 0.14 }, 135, 0);
        setTimeout(() => {
          if (this._destroyed) return;
          this._animateSprite(sp, { x: DECK_CX, rot: 0 }, 135, 0);
        }, 140);
        counters.shuffleStep += 1;
        await sleep(45);
      } else if (action.type === 'shuffle_done') {
        await sleep(220);
      } else if (action.type === 'reveal_card') {
        const sp = this._sprites.get(action.cardIndex);
        if (sp) {
          sp.highlight = 'shown';
          this._animateSprite(sp, { flip: 1 }, 200);
        }
        await sleep(110);
      } else if (action.type === 'award_token') {
        this._updateTokenBadge(action.playerIndex, action.tokens);
        await sleep(160);
      } else if (action.type === 'turn_start') {
        this.selectedCardIndex = null;
        this._syncTurnUI();
      } else if (action.type === 'knocked_out') {
        const rect = this.seatEls.get(action.playerIndex);
        if (rect) rect.style.opacity = '0.45';
        await sleep(220);
      } else if (action.type === 'no') {
        await sleep(180);
      } else if (action.type === 'round_over') {
        this.selectedCardIndex = null;
        this.selectedTargetIndex = null;
        this.selectedGuessRank = null;
        await sleep(120);
      }
      // deal_card, draw_card, play_card are lightweight markers (move drives card animation)
    }

    await sleep(180);
  }

  async _runDeal(dealBtn) {
    if (this._busy || !this.game || this.game.core.phase !== 'ready') return;
    this._busy = true;
    dealBtn.classList.add('ll-choice--selected');
    dealBtn.remove();
    this.actionBtn = null;

    await this._consumeActionStream(this.game.command({ type: 'deal' }));
    saveCurrentGame(this.ctx.pulsar, { ...this.game.toSaveBlob(), avatars: this.avatars });
    this._busy = false;
    this._syncTurnUI();
  }

  async _runNextRound(nextBtn) {
    if (this._busy || !this.game || this.game.core.phase !== 'round_over') return;
    this._busy = true;
    nextBtn.classList.add('ll-choice--selected');
    nextBtn.remove();
    this.actionBtn = null;

    await this._consumeActionStream(this.game.command({ type: 'next_round' }));
    saveCurrentGame(this.ctx.pulsar, { ...this.game.toSaveBlob(), avatars: this.avatars });
    this._busy = false;
    this._syncTurnUI();
  }

  async _runDraw() {
    if (this._busy || !this._canDraw()) return;
    this._busy = true;
    if (this.actionBtn) {
      this.actionBtn.remove();
      this.actionBtn = null;
    }

    await this._consumeActionStream(this.game.command({ type: 'draw' }));
    saveCurrentGame(this.ctx.pulsar, { ...this.game.toSaveBlob(), avatars: this.avatars });
    this._busy = false;
    this._syncTurnUI();
  }

  async _runPlay(cardIndex, targetIndex = null, guessRank = null) {
    if (this._busy || !this._canPlay() || cardIndex === null) return;
    this._busy = true;
    if (this.actionBtn) {
      this.actionBtn.remove();
      this.actionBtn = null;
    }
    this._syncGuessBar(false);

    const cmd = { type: 'play', cardIndex };
    if (targetIndex !== null) cmd.targetIndex = targetIndex;
    if (guessRank !== null) cmd.guessRank = guessRank;

    await this._consumeActionStream(this.game.command(cmd));
    saveCurrentGame(this.ctx.pulsar, { ...this.game.toSaveBlob(), avatars: this.avatars });
    this._busy = false;
    this._syncTurnUI();
  }

  destroy() {
    this._destroyed = true;
    for (const fn of this._cleanupFns) fn();
    if (this.guessBar) this.guessBar.remove();
    if (this.logPanel) this.logPanel.remove();
    this.stage.destroy();
  }
}
