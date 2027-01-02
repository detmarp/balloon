import { createStage } from './stage.js';
import { loadCurrentGame, saveCurrentGame, loadPreferences, loadStats, recordGameResult, formatRecord } from '../preferences.js';
import { LoveLetterGame } from '../love-letter.js';
import { LoveBot } from '../love-bot.js';
import { getAvatarMeta, renderAvatarSvg } from '../avatars.js';
import { drawDeckBack } from '../decks.js';
import { MoodA, withAlpha } from '../mood-a.js';

const SEAT_W = 360;
const SEAT_H = 260;
const AVATAR_SIZE = 68;
const SEAT_PAD = 8;
const DECK_W = 112;
const DECK_H = 158;
const DECK_CX = 400;
const DECK_CY = 675;
const HAND_W = DECK_W;
const HAND_H = DECK_H;
const HAND_OVERLAP_BOTTOM = 11;
const DISCARD_TOP_OFFSET = 33;
const MINI_W = 44;
const MINI_H = 58;
const MINI_STEP = 22;
const DEALER_DISCARD_W = MINI_W;
const DEALER_DISCARD_H = MINI_H;
const DEALER_DISCARD_STEP = 26;
const DEALER_DISCARD_X = 636;
const DEALER_DISCARD_Y = DECK_CY - DEALER_DISCARD_H / 2;
const DRAG_THRESHOLD = 12;
const MAX_ACTION_LOG = 16;
const SHOW_ACTION_LOG = false;

const CARD_HELP = {
  guard: { name: 'Guard (1)', text: 'Accuse another player of holding a card (not Guard) to knock them out.' },
  priest: { name: 'Priest (2)', text: 'Spy on another player’s hand.' },
  baron: { name: 'Baron (3)', text: 'Duel another player; the lower card is out.' },
  handmaid: { name: 'Handmaid (4)', text: 'Protect yourself until your next turn.' },
  prince: { name: 'Prince (5)', text: 'Reject a player’s hand so they discard and draw again.' },
  king: { name: 'King (6)', text: 'Trade your hand with another player.' },
  countess: { name: 'Countess (7)', text: 'Discard this if you also hold King or Prince.' },
  princess: { name: 'Princess (8)', text: 'Forfeit the round if you discard this card.' },
};

const GUESS_RANKS = [
  { rank: 2, label: '2 Pr' },
  { rank: 3, label: '3 Ba' },
  { rank: 4, label: '4 Hm' },
  { rank: 5, label: '5 Pn' },
  { rank: 6, label: '6 Ki' },
  { rank: 7, label: '7 Co' },
  { rank: 8, label: '8 Ps' },
];

const BACK_BTN = { x: 16, y: 16, w: 120, h: 58 };

function easeInOut(t) {
  const c = Math.max(0, Math.min(1, t));
  return c < 0.5 ? 4 * c * c * c : 1 - Math.pow(-2 * c + 2, 3) / 2;
}

function lerp(a, b, t) {
  return a + (b - a) * t;
}

function pointInRect(px, py, r) {
  return px >= r.x && px <= r.x + r.w && py >= r.y && py <= r.y + r.h;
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

// Traces a single closed L-shaped polygon joining a seat rect with its extruded avatar/marker folder tab.
function traceSeatFolderPath(g, seat, ar, mpos, r = 18) {
  const sx1 = seat.x;
  const sy1 = seat.y;
  const sx2 = seat.x + seat.w;
  const sy2 = seat.y + seat.h;
  const tabPad = 10;
  const markerR = 18;

  let pts;
  if (seat.avatarLayout === 'left') {
    const tx1 = ar.x - tabPad;
    const ty2 = mpos.y + markerR + tabPad;
    pts = [
      [tx1, sy1],
      [sx2, sy1],
      [sx2, sy2],
      [sx1, sy2],
      [sx1, ty2],
      [tx1, ty2],
    ];
  } else if (seat.avatarLayout === 'right') {
    const tx2 = ar.x + ar.w + tabPad;
    const ty2 = mpos.y + markerR + tabPad;
    pts = [
      [sx1, sy1],
      [tx2, sy1],
      [tx2, ty2],
      [sx2, ty2],
      [sx2, sy2],
      [sx1, sy2],
    ];
  } else if (seat.avatarLayout === 'top-left') {
    const ty1 = ar.y - tabPad;
    const tx2 = mpos.x + markerR + tabPad;
    pts = [
      [sx1, ty1],
      [tx2, ty1],
      [tx2, sy1],
      [sx2, sy1],
      [sx2, sy2],
      [sx1, sy2],
    ];
  } else {
    // 'top-right'
    const ty1 = ar.y - tabPad;
    const tx1 = mpos.x - markerR - tabPad;
    pts = [
      [sx1, sy1],
      [tx1, sy1],
      [tx1, ty1],
      [sx2, ty1],
      [sx2, sy2],
      [sx1, sy2],
    ];
  }

  g.beginPath();
  const n = pts.length;
  const midStart = [(pts[n - 1][0] + pts[0][0]) / 2, (pts[n - 1][1] + pts[0][1]) / 2];
  g.moveTo(midStart[0], midStart[1]);
  for (let i = 0; i < n; i++) {
    const curr = pts[i];
    const next = pts[(i + 1) % n];
    // Smaller fillet at the concave inner notch
    const isConcave =
      (seat.avatarLayout === 'left' && i === 4) ||
      (seat.avatarLayout === 'right' && i === 3) ||
      (seat.avatarLayout === 'top-left' && i === 2) ||
      (seat.avatarLayout === 'top-right' && i === 1);
    g.arcTo(curr[0], curr[1], next[0], next[1], isConcave ? Math.min(12, r) : r);
  }
  g.closePath();
}

function getSeatLayouts(count) {
  // Logical coordinates in 800 x 1067 (3:4 portrait)
  const leftX = 24;
  const rightX = 800 - 24 - SEAT_W; // 416
  const centerX = (800 - SEAT_W) / 2; // 220
  const row1Y = 19;
  const row2Y = 303;
  const botY = 787;

  if (count === 2) {
    return [
      { id: 0, x: centerX, y: 740, w: SEAT_W, h: SEAT_H, corner: 'tl', avatarLayout: 'left' },
      { id: 1, x: centerX, y: 160, w: SEAT_W, h: SEAT_H, corner: 'tl', avatarLayout: 'right' },
    ];
  }
  if (count === 3) {
    return [
      { id: 0, x: centerX, y: 740, w: SEAT_W, h: SEAT_H, corner: 'tl', avatarLayout: 'left' },
      { id: 1, x: leftX, y: 160, w: SEAT_W, h: SEAT_H, corner: 'tl', avatarLayout: 'top-left' },
      { id: 2, x: rightX, y: 160, w: SEAT_W, h: SEAT_H, corner: 'tr', avatarLayout: 'top-right' },
    ];
  }
  return [
    { id: 0, x: centerX, y: botY, w: SEAT_W, h: SEAT_H, corner: 'tl', avatarLayout: 'left' },
    { id: 1, x: leftX, y: row2Y, w: SEAT_W, h: SEAT_H, corner: 'tl', avatarLayout: 'top-left' },
    { id: 2, x: centerX, y: row1Y, w: SEAT_W, h: SEAT_H, corner: 'tl', avatarLayout: 'right' },
    { id: 3, x: rightX, y: row2Y, w: SEAT_W, h: SEAT_H, corner: 'tr', avatarLayout: 'top-right' },
  ];
}

function drawCardFace(g, w, h, suit, rank, isMini, highlight) {
  const r = isMini ? (w >= 90 ? 10 : 6) : 10;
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
    g.lineWidth = 3.5;
    g.strokeStyle = '#38bdf8';
  } else {
    g.lineWidth = isMini ? (w >= 90 ? 3 : 2) : 3;
    g.strokeStyle = isMini ? '#475569' : '#ca8a04';
  }
  g.stroke();

  if (isMini) {
    // Upper-left rank + 2-letter suit so overlapping discards stay readable
    const big = w >= 90;
    const padX = big ? 8 : 5;
    const padY = big ? 7 : 4;
    g.fillStyle = '#0f172a';
    g.textAlign = 'left';
    g.textBaseline = 'top';
    g.font = big
      ? '800 22px system-ui, -apple-system, sans-serif'
      : '800 16px system-ui, -apple-system, sans-serif';
    g.fillText(String(rank), -w / 2 + padX, -h / 2 + padY);
    g.font = big
      ? '700 13px system-ui, -apple-system, sans-serif'
      : '700 10px system-ui, -apple-system, sans-serif';
    g.fillStyle = '#334155';
    g.fillText((suit || '').slice(0, 2).toUpperCase(), -w / 2 + padX, -h / 2 + padY + (big ? 24 : 17));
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

function drawCardBack(g, w, h, isDeckTop = false, deckCount = 0, debugLabel = null, highlight = null, style = 'crimson') {
  drawDeckBack(g, w, h, { style, isDeckTop, deckCount, debugLabel, highlight });
}

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

export class GameScene {
  constructor(ctx) {
    this.ctx = ctx;
    this.mood = (ctx.pulsar && ctx.pulsar.mood) || new MoodA();
    const prefs = loadPreferences(ctx.pulsar);
    this.avatarStyle = prefs.avatarStyle;
    this.deckStyle = prefs.deckStyle;
    this.showCardValues = Boolean(prefs.showCardValues);
    this._destroyed = false;
    this._busy = false;
    this._cleanupFns = [];
    this.selectedCardIndex = null;
    this.selectedTargetIndex = null;
    this.selectedGuessRank = null;
    this._actionSeq = 0;
    this._actionHistory = [];
    this._sprites = new Map();
    this._tempSprites = [];
    this._avatarImages = new Map();
    this._revealOkResolve = null;
    this._dragging = null;
    this._actionBtnRect = null;
    this._actionBtnInfo = null;
    this._guessBtnRects = [];
    this._bannerText = null;
    this._focusBox = null;
    this._spotlightCardIndex = null;
    this._recordedGameOver = false;
    this._gameOverBanner = null;

    this.savedCurrent = loadCurrentGame(ctx.pulsar);
    this.game = this.savedCurrent ? new LoveLetterGame(this.savedCurrent) : null;
    this.manualOpponents = Boolean(this.savedCurrent && this.savedCurrent.manualOpponents);

    this.seats = [];
    this.seatRects = new Map();
    this.innerRects = new Map();
    this.avatarRects = new Map();
    this.markerPos = new Map();
    this.avatars = [];
    this.deckCy = DECK_CY;
    this.dealerDiscardY = DEALER_DISCARD_Y;

    if (this.game) {
      const count = this.game.setup.players;
      this.deckCy = count <= 3 ? 580 : DECK_CY;
      this.dealerDiscardY = this.deckCy - DEALER_DISCARD_H / 2;
      this.avatars = (this.savedCurrent && Array.isArray(this.savedCurrent.avatars))
        ? this.savedCurrent.avatars
        : Array.from({ length: count }, (_, i) => i);

      this.seats = getSeatLayouts(count);
      for (const seat of this.seats) {
        this.seatRects.set(seat.id, { x: seat.x, y: seat.y, w: seat.w, h: seat.h });
        const innerX = seat.x + SEAT_PAD;
        const innerW = seat.w - SEAT_PAD * 2;
        const innerY = seat.y + SEAT_PAD + 34;
        const innerH = seat.h - (SEAT_PAD * 2 + 34);
        this.innerRects.set(seat.id, { x: innerX, y: innerY, w: innerW, h: innerH });

        let ax, ay, mx, my;
        const avGap = 9; // ~2/3 of 14
        if (seat.avatarLayout === 'left') {
          ax = seat.x - AVATAR_SIZE;
          ay = seat.y + SEAT_PAD;
          mx = ax + AVATAR_SIZE / 2;
          my = ay + AVATAR_SIZE + avGap + 18;
        } else if (seat.avatarLayout === 'right') {
          ax = seat.x + seat.w;
          ay = seat.y + SEAT_PAD;
          mx = ax + AVATAR_SIZE / 2;
          my = ay + AVATAR_SIZE + avGap + 18;
        } else if (seat.avatarLayout === 'top-left') {
          ax = seat.x + SEAT_PAD;
          ay = seat.y - AVATAR_SIZE;
          mx = ax + AVATAR_SIZE + avGap + 18;
          my = ay + AVATAR_SIZE / 2;
        } else {
          // 'top-right'
          ax = seat.x + seat.w - SEAT_PAD - AVATAR_SIZE;
          ay = seat.y - AVATAR_SIZE;
          mx = ax - avGap - 18;
          my = ay + AVATAR_SIZE / 2;
        }
        this.avatarRects.set(seat.id, { x: ax, y: ay, w: AVATAR_SIZE, h: AVATAR_SIZE });
        this.markerPos.set(seat.id, { x: mx, y: my });
      }
      this._preloadAvatars();
    }

    // Pure canvas stage — game UI lives on canvas; only the debug Action Log is pass-through HTML
    const bg = this.mood.palette.bg;
    this.stage = createStage(ctx, {
      fill: bg,
      border: bg,
      label: '',
      onDraw: (g, now) => this._drawCanvas(g, now),
    });

    if (document.fonts && document.fonts.ready) {
      document.fonts.ready.then(() => {
        if (!this._destroyed) this.stage.requestDraw();
      });
    }

    const logPanel = document.createElement('div');
    logPanel.style.cssText = [
      'position:fixed',
      'right:8px',
      'bottom:8px',
      'width:220px',
      'max-height:50vh',
      'overflow:hidden',
      'pointer-events:none',
      `display:${SHOW_ACTION_LOG ? 'flex' : 'none'}`,
      'flex-direction:column',
      'justify-content:flex-end',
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

    if (this.game) {
      this._layoutAllSprites(false);
    }

    this._bindInput();
    this._botScheduled = false;
    this._maybeScheduleBotTurn();
    this.stage.requestDraw();
  }

  _preloadAvatars() {
    const unique = new Set(this.avatars);
    for (const idx of unique) {
      if (this._avatarImages.has(idx)) continue;
      const svg = renderAvatarSvg(idx, this.avatarStyle);
      const img = new Image();
      img.onload = () => {
        if (!this._destroyed) this.stage.requestDraw();
      };
      img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
      this._avatarImages.set(idx, img);
    }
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

  _isActivePlayerControllable() {
    if (!this.game) return false;
    return this.manualOpponents || this.game.core.turnIndex === 0;
  }

  _canDraw() {
    if (!this.game || this.game.core.phase !== 'playing') return false;
    if (!this._isActivePlayerControllable()) return false;
    if (this.game.deck.order.length === 0) return false;
    return this._activeHeld().length < 2;
  }

  _canPlay() {
    if (!this.game || this.game.core.phase !== 'playing') return false;
    if (!this._isActivePlayerControllable()) return false;
    return this._activeHeld().length >= 2;
  }

  _isGuardSelected() {
    if (!this.game || this.selectedCardIndex === null) return false;
    const card = this.game.deck.getCard(this.selectedCardIndex);
    return Boolean(card && card.suit === 'guard');
  }

  _isPriestSelected() {
    if (!this.game || this.selectedCardIndex === null) return false;
    const card = this.game.deck.getCard(this.selectedCardIndex);
    return Boolean(card && card.suit === 'priest');
  }

  _isBaronSelected() {
    if (!this.game || this.selectedCardIndex === null) return false;
    const card = this.game.deck.getCard(this.selectedCardIndex);
    return Boolean(card && card.suit === 'baron');
  }

  _isHandmaidSelected() {
    if (!this.game || this.selectedCardIndex === null) return false;
    const card = this.game.deck.getCard(this.selectedCardIndex);
    return Boolean(card && card.suit === 'handmaid');
  }

  _isPrinceSelected() {
    if (!this.game || this.selectedCardIndex === null) return false;
    const card = this.game.deck.getCard(this.selectedCardIndex);
    return Boolean(card && card.suit === 'prince');
  }

  _isKingSelected() {
    if (!this.game || this.selectedCardIndex === null) return false;
    const card = this.game.deck.getCard(this.selectedCardIndex);
    return Boolean(card && card.suit === 'king');
  }

  _isPrincessSelected() {
    if (!this.game || this.selectedCardIndex === null) return false;
    const card = this.game.deck.getCard(this.selectedCardIndex);
    return Boolean(card && card.suit === 'princess');
  }

  _getHandTarget(playerIndex, idxInHand, countInHand) {
    const inner = this.innerRects.get(playerIndex);
    const seat = this.seatRects.get(playerIndex);
    if (!inner || !seat) return { x: DECK_CX, y: this.deckCy, w: HAND_W, h: HAND_H };
    const gap = 36;
    const totalW = countInHand * HAND_W + Math.max(0, countInHand - 1) * gap;
    const startX = inner.x + (inner.w - totalW) / 2;
    return {
      x: startX + idxInHand * (HAND_W + gap) + HAND_W / 2,
      y: seat.y + seat.h + HAND_OVERLAP_BOTTOM - HAND_H / 2,
      w: HAND_W,
      h: HAND_H,
    };
  }

  _getDiscardTarget(playerIndex, idxInRow) {
    const inner = this.innerRects.get(playerIndex);
    const seat = this.seatRects.get(playerIndex);
    if (!inner || !seat) return { x: DECK_CX, y: this.deckCy, w: MINI_W, h: MINI_H };
    return {
      x: inner.x + 8 + MINI_W / 2 + idxInRow * MINI_STEP,
      y: seat.y + DISCARD_TOP_OFFSET + MINI_H / 2,
      w: MINI_W,
      h: MINI_H,
    };
  }

  _getShownTarget(playerIndex, idxInRow) {
    const inner = this.innerRects.get(playerIndex);
    const seat = this.seatRects.get(playerIndex);
    if (!inner || !seat) return { x: DECK_CX, y: this.deckCy, w: MINI_W, h: MINI_H };
    return {
      x: inner.x + inner.w - 8 - MINI_W / 2 - idxInRow * (MINI_W + 4),
      y: seat.y + DISCARD_TOP_OFFSET + MINI_H / 2,
      w: MINI_W,
      h: MINI_H,
    };
  }

  _getDealerDiscardsSorted() {
    if (!this.game) return [];
    const cards = this.game.deck.cardsByOwner('discard');
    cards.sort((a, b) => (a.visibility === 'faceup' ? 0 : 1) - (b.visibility === 'faceup' ? 0 : 1));
    return cards;
  }

  _getDealerDiscardTarget(idxInRow) {
    return {
      x: DEALER_DISCARD_X + DEALER_DISCARD_W / 2 + idxInRow * DEALER_DISCARD_STEP,
      y: this.deckCy,
      w: DEALER_DISCARD_W,
      h: DEALER_DISCARD_H,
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
        y: initProps.y ?? this.deckCy,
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

  _handFlipForPlayer(playerIndex, visibility) {
    if (visibility === 'faceup') return 1;
    if (visibility === 'facedown') return 0;
    return playerIndex === 0 ? 1 : 0;
  }

  _layoutAllSprites(animate = true, duration = 200) {
    if (!this.game) return;
    const count = this.game.setup.players;

    for (let p = 0; p < count; p++) {
      const held = this.game.deck.cardsByOwner(`player${p}`);
      held.forEach((c, idx) => {
        const tgt = this._getHandTarget(p, idx, held.length);
        const flip = this._handFlipForPlayer(p, c.visibility);
        const sp = this._ensureSprite(c.index, {
          ...tgt,
          flip,
          z: 5 + idx,
          isMini: false,
          highlight: null,
        });
        sp.isMini = false;
        sp.z = 5 + idx;
        if (animate) {
          this._animateSprite(sp, { ...tgt, flip, rot: 0, z: 5 + idx, isMini: false }, duration);
        } else {
          sp.x = tgt.x;
          sp.y = tgt.y;
          sp.w = tgt.w;
          sp.h = tgt.h;
          sp.flip = flip;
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
        sp.z = 10 + idx;
        if (animate) {
          this._animateSprite(sp, { ...tgt, flip: 1, rot: 0, z: 10 + idx, isMini: true }, duration);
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
        sp.z = 20 + idx;
        if (animate) {
          this._animateSprite(sp, { ...tgt, flip: 1, rot: 0, z: 20 + idx, isMini: true }, duration);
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

    const dealerDiscards = this._getDealerDiscardsSorted();
    dealerDiscards.forEach((c, idx) => {
      const tgt = this._getDealerDiscardTarget(idx);
      const flip = c.visibility === 'faceup' ? 1 : 0;
      const sp = this._ensureSprite(c.index, {
        ...tgt,
        flip,
        z: 8 + idx,
        isMini: true,
        highlight: null,
      });
      sp.isMini = true;
      sp.z = 8 + idx;
      if (animate) {
        this._animateSprite(sp, { ...tgt, flip, rot: 0, z: 8 + idx, isMini: true }, duration);
      } else {
        sp.x = tgt.x;
        sp.y = tgt.y;
        sp.w = tgt.w;
        sp.h = tgt.h;
        sp.flip = flip;
        sp.anim = null;
      }
    });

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

  _drawSprite(g, sp, now = 0) {
    const flip = Math.max(0, Math.min(1, sp.flip));
    const scaleX = Math.max(0.03, Math.abs(Math.cos(flip * Math.PI)));
    const showFace = flip >= 0.5;
    const mp = this.mood.palette;
    const mc = this.mood.colors;

    g.save();
    g.translate(sp.x, sp.y);
    if (sp.rot) g.rotate(sp.rot);
    g.scale(scaleX, 1);

    g.shadowColor = sp.highlight === 'shown'
      ? 'rgba(56, 189, 248, 0.65)'
      : 'rgba(15, 23, 42, 0.4)';
    g.shadowBlur = sp.highlight ? 14 : 8;
    g.shadowOffsetX = 0;
    g.shadowOffsetY = 3;

    if (showFace) {
      drawCardFace(g, sp.w, sp.h, sp.suit, sp.rank, sp.isMini, sp.highlight);
    } else {
      let debugLabel = null;
      if ((this.showCardValues || this.manualOpponents) && this.game) {
        const card = this.game.deck.getCard(sp.index);
        if (card && card.owner.startsWith('player') && card.owner !== 'player0' && card.visibility === 'private') {
          debugLabel = { suit: sp.suit, rank: sp.rank };
        }
      }
      drawCardBack(g, sp.w, sp.h, false, 0, debugLabel, sp.highlight, this.deckStyle);
    }

    // MoodA selectable / selected borders around card
    if (sp.highlight === 'choice' || sp.highlight === 'selected') {
      g.shadowColor = 'transparent';
      g.shadowBlur = 0;
      const r = sp.isMini ? (sp.w >= 90 ? 10 : 6) : 10;
      if (sp.highlight === 'selected') {
        g.save();
        roundRect(g, -sp.w / 2 - 7, -sp.h / 2 - 7, sp.w + 14, sp.h + 14, r + 7);
        g.lineWidth = 8.5;
        g.strokeStyle = mc.highlightBright;
        g.shadowColor = mc.highlightGlow;
        g.shadowBlur = 16;
        g.stroke();
        g.restore();
      } else {
        g.save();
        roundRect(g, -sp.w / 2 - 4, -sp.h / 2 - 4, sp.w + 8, sp.h + 8, r + 4);
        g.setLineDash([8, 6]);
        g.lineDashOffset = this.mood.flourish ? -(((now || 0) * 0.025) % 14) : 0;
        g.lineWidth = 3;
        g.strokeStyle = mp.highlight;
        g.stroke();
        g.setLineDash([]);
        g.lineDashOffset = 0;
        g.restore();
      }
    }
    g.restore();
  }

  _computeActionButton(guardMode, priestMode, baronMode, princeMode, kingMode, eligibleTargets) {
    if (!this.game) return null;
    if (this._revealOkResolve) {
      return { id: 'ok', label: 'OK', selected: true };
    }
    if (this._busy) return null;
    if (this.game.core.phase === 'ready') {
      return { id: 'deal', label: 'Deal', selected: true };
    }
    if (this.game.core.phase === 'round_over') {
      return { id: 'next_round', label: 'Next Round', selected: false };
    }
    if (this._canPlay() && this.selectedCardIndex !== null) {
      if (this._isHandmaidSelected()) {
        return { id: 'protect', label: 'Protect', selected: true };
      }
      if (this._isPrincessSelected()) {
        return { id: 'forfeit', label: 'Forfeit', selected: true };
      }
      if ((!guardMode && !priestMode && !baronMode && !princeMode && !kingMode) || eligibleTargets.length === 0) {
        return { id: 'discard', label: 'Discard', selected: true };
      }
      const validTarget = this.selectedTargetIndex !== null && eligibleTargets.includes(this.selectedTargetIndex);
      if (priestMode) {
        return validTarget
          ? { id: 'reveal', label: 'Spy', selected: true }
          : null;
      }
      if (baronMode) {
        return validTarget
          ? { id: 'compare', label: 'Duel', selected: true }
          : null;
      }
      if (princeMode) {
        return validTarget
          ? { id: 'prince', label: 'Reject', selected: true }
          : null;
      }
      if (kingMode) {
        return validTarget
          ? { id: 'king', label: 'Trade', selected: true }
          : null;
      }
      if (validTarget && this.selectedGuessRank !== null) {
        return { id: 'play', label: 'Accuse', selected: true };
      }
      return null;
    }
    if (this._canDraw()) {
      return { id: 'draw', label: 'Draw', selected: true };
    }
    return null;
  }

  _drawSeat(g, seat, state) {
    const { activeId, needsTarget, eligibleTargets } = state;
    const p = this.game.core.players[seat.id];
    const eliminated = Boolean(p && p.eliminated);
    const active = seat.id === activeId && !eliminated;
    const isEligible = needsTarget && eligibleTargets.includes(seat.id);
    const isTargetSelected = isEligible && this.selectedTargetIndex === seat.id;
    const isRight = seat.corner === 'tr';
    const avatarIndex = this.avatars[seat.id] ?? seat.id;

    const mood = this.mood;
    const mp = mood.palette;
    const mc = mood.colors;

    g.save();
    g.globalAlpha = eliminated ? 0.55 : 1;

    // Outer seat surface with extruded folder tab enclosing avatar + marker area
    const ar = this.avatarRects.get(seat.id);
    const mpos = this.markerPos.get(seat.id);
    traceSeatFolderPath(g, seat, ar, mpos, 18);
    g.fillStyle = mp.surface;
    g.fill();
    {
      const cx = seat.x + seat.w / 2;
      const cy = seat.y + seat.h / 2;
      const rad = g.createRadialGradient(cx, cy, Math.min(seat.w, seat.h) * 0.1, cx, cy, Math.max(seat.w, seat.h) * 0.72);
      rad.addColorStop(0, withAlpha(mp.bright, 0.16));
      rad.addColorStop(1, withAlpha(mp.dark, 0.14));
      g.fillStyle = rad;
      g.fill();
    }
    g.lineWidth = active ? 4 : 1.5;
    g.strokeStyle = active ? mp.secondary : withAlpha(mp.border, 0.45);
    g.stroke();

    // Subtle recessed circle showing where the active turn marker sits
    if (!active) {
      g.save();
      g.beginPath();
      g.arc(mpos.x, mpos.y, 17, 0, Math.PI * 2);
      g.fillStyle = mc.slotFill;
      g.fill();
      g.lineWidth = 1;
      g.strokeStyle = mc.slotStroke;
      g.stroke();
      g.restore();
    }

    // Inner play area slot box (drawn BEFORE cards so zero scrimming!)
    const inner = this.innerRects.get(seat.id);
    mood.drawSlotBox(g, inner.x, inner.y, inner.w, inner.h);

    // Player name upper-aligned along seat top edge
    g.fillStyle = mp.dark;
    g.font = `700 24px ${mp.fontDisplay}`;
    g.textBaseline = 'top';
    g.textAlign = isRight ? 'right' : 'left';
    const nameX = isRight
      ? seat.x + seat.w - SEAT_PAD
      : seat.x + SEAT_PAD;
    g.fillText(seat.id === 0 ? 'You' : getAvatarMeta(avatarIndex).name, nameX, seat.y + SEAT_PAD);

    // Token badge opposite name
    const isProtected = Boolean(p && p.protected && !eliminated);
    const tCount = p ? p.tokens : 0;
    const tokensToWin = this.game ? this.game.getTokensToWin() : 0;
    if (!eliminated && tokensToWin > 0) {
      g.fillStyle = mp.primary;
      g.font = `700 19px ${mp.fontBody}`;
      g.textAlign = isRight ? 'left' : 'right';
      g.textBaseline = 'top';
      const tokOffset = isProtected ? 114 : 0;
      const tokX = isRight
        ? seat.x + SEAT_PAD + tokOffset
        : seat.x + seat.w - SEAT_PAD - tokOffset;
      g.fillText(`♥ ${tCount}/${tokensToWin}`, tokX, seat.y + SEAT_PAD + 2);
    }

    // PROTECTED badge opposite name when Handmaid is active
    if (isProtected) {
      g.save();
      const bw = 104;
      const bh = 26;
      const bx = isRight ? seat.x + SEAT_PAD : seat.x + seat.w - SEAT_PAD - bw;
      const by = seat.y + SEAT_PAD;
      roundRect(g, bx, by, bw, bh, 6);
      g.fillStyle = mp.bright;
      g.fill();
      g.lineWidth = 2;
      g.strokeStyle = mp.highlight;
      g.stroke();
      g.fillStyle = mp.dark;
      g.font = `700 12px ${mp.fontBody}`;
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.fillText('PROTECTED', bx + bw / 2, by + bh / 2 + 1);
      g.restore();
    }

    // OUT badge opposite name when eliminated
    if (eliminated) {
      g.save();
      g.globalAlpha = 1;
      const bw = 58;
      const bh = 28;
      const bx = isRight ? seat.x + SEAT_PAD : seat.x + seat.w - SEAT_PAD - bw;
      const by = seat.y + SEAT_PAD;
      roundRect(g, bx, by, bw, bh, 6);
      g.fillStyle = mp.primary;
      g.fill();
      g.fillStyle = mp.bright;
      g.font = `700 16px ${mp.fontBody}`;
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.fillText('OUT', bx + bw / 2, by + bh / 2 + 1);
      g.restore();
    }

    // Avatar portrait (positioned outside the seat inside folder tab)
    const ax = ar.x;
    const ay = ar.y;

    // Highlight ring around avatar ONLY when eligible (uses MoodA ellipse highlight)
    if (isEligible) {
      mood.drawHighlightRect(g, ax - 3, ay - 3, AVATAR_SIZE + 6, AVATAR_SIZE + 6, {
        style: isTargetSelected ? 'toggle-selected' : 'toggle-choice',
        shape: 'ellipse',
        subdued: true,
        flourish: false,
      });
    }

    g.save();
    roundRect(g, ax, ay, AVATAR_SIZE, AVATAR_SIZE, 14);
    g.clip();
    const img = this._avatarImages.get(avatarIndex);
    if (img && img.complete && img.naturalWidth > 0) {
      g.drawImage(img, ax, ay, AVATAR_SIZE, AVATAR_SIZE);
    } else {
      g.fillStyle = mp.surface;
      g.fillRect(ax, ay, AVATAR_SIZE, AVATAR_SIZE);
    }
    g.restore();

    roundRect(g, ax, ay, AVATAR_SIZE, AVATAR_SIZE, 14);
    g.lineWidth = 2.5;
    g.strokeStyle = isEligible ? (isTargetSelected ? mc.highlightBright : mp.highlight) : mp.bright;
    g.stroke();

    // Active turn golden circle chip (below avatar for top/bottom, inside avatar for middle stripe)
    if (active) {
      const cx = mpos.x;
      const cy = mpos.y;
      g.save();
      g.shadowColor = withAlpha(mp.secondary, 0.72);
      g.shadowBlur = 12;
      g.beginPath();
      g.arc(cx, cy, 18, 0, Math.PI * 2);
      const chipGrad = g.createRadialGradient(cx - 5, cy - 5, 2, cx, cy, 18);
      chipGrad.addColorStop(0, mp.bright);
      chipGrad.addColorStop(0.55, mp.secondary);
      chipGrad.addColorStop(1, mc.secondaryPressed);
      g.fillStyle = chipGrad;
      g.fill();
      g.lineWidth = 3;
      g.strokeStyle = mp.bright;
      g.stroke();
      g.restore();
    }

    g.restore();
  }

  _drawBackButton(g) {
    const r = BACK_BTN;
    this.mood.drawLargeButton(g, r.x, r.y, r.w, r.h, {
      label: 'Back',
      variant: 'secondary',
      flourish: false,
      fontSize: 30,
    });
  }

  _drawGuessBar(g, show, now = 0) {
    this._guessBtnRects = [];
    if (!show) return;

    const mood = this.mood;
    const mp = mood.palette;
    const btnW = 74;
    const btnH = 46;
    const gap = 8;
    const padX = 10;
    const padY = 8;
    const totalW = GUESS_RANKS.length * btnW + (GUESS_RANKS.length - 1) * gap + padX * 2;
    const barX = (800 - totalW) / 2;
    const barY = 524;

    g.save();
    g.shadowColor = withAlpha(mp.dark, 0.25);
    g.shadowBlur = 12;
    g.shadowOffsetY = 4;
    roundRect(g, barX, barY, totalW, btnH + padY * 2, 14);
    g.fillStyle = mp.header;
    g.fill();
    g.restore();

    roundRect(g, barX, barY, totalW, btnH + padY * 2, 14);
    g.lineWidth = 1.5;
    g.strokeStyle = mp.border;
    g.stroke();

    GUESS_RANKS.forEach((item, i) => {
      const bx = barX + padX + i * (btnW + gap);
      const by = barY + padY;
      const selected = this.selectedGuessRank === item.rank;
      this._guessBtnRects.push({ rank: item.rank, x: bx, y: by, w: btnW, h: btnH });

      mood.drawHighlightRect(g, bx, by, btnW, btnH, {
        style: selected ? 'toggle-selected' : 'toggle-choice',
        label: item.label,
        subdued: true,
        flourish: selected ? false : mood.flourish,
        radius: 10,
        now,
      });
    });
  }

  _drawActionButton(g, info, now = 0) {
    this._actionBtnInfo = info;
    if (!info) {
      this._actionBtnRect = null;
      return;
    }

    const mood = this.mood;
    g.save();
    const labelSize = 36;
    g.font = `700 ${labelSize}px ${mood.palette.fontDisplay}`;
    const tw = g.measureText(info.label).width;
    const bw = Math.max(158, tw + 58);
    const bh = 70;
    const bx = DECK_CX - bw / 2;
    const by = this.deckCy - bh / 2;
    this._actionBtnRect = { x: bx, y: by, w: bw, h: bh };

    const dim = this._dragging && this._dragging.moved && info.id === 'draw';
    g.globalAlpha = dim ? 0.28 : 1;

    mood.drawLargeButton(g, bx, by, bw, bh, {
      label: info.label,
      variant: 'primary',
      flourish: mood.flourish,
      fontSize: labelSize,
    });

    if (info.selected && !dim) {
      mood.drawCtaSwirl(g, DECK_CX, this.deckCy, bw * 0.56, bh * 0.68, now, { flourish: mood.flourish });
    }
    g.restore();
  }

  _playerLabel(playerIndex) {
    if (playerIndex === 0) return 'You';
    const av = this.avatars[playerIndex] ?? playerIndex;
    return getAvatarMeta(av).name;
  }

  _suitLabel(suit) {
    if (!suit) return '';
    return suit[0].toUpperCase() + suit.slice(1);
  }

  _rankLabel(rank) {
    const map = {
      1: '1 Guard',
      2: '2 Priest',
      3: '3 Baron',
      4: '4 Handmaid',
      5: '5 Prince',
      6: '6 King',
      7: '7 Countess',
      8: '8 Princess',
    };
    return map[rank] || String(rank);
  }

  _suitVerb(suit) {
    const map = {
      guard: 'Accuse',
      priest: 'Spy',
      baron: 'Duel',
      handmaid: 'Protect',
      prince: 'Reject',
      king: 'Trade',
      countess: 'Discard',
      princess: 'Forfeit',
    };
    return map[suit] || this._suitLabel(suit);
  }

  _cardRectFor(x, y, w, h, pad = 7) {
    return { x: x - w / 2 - pad, y: y - h / 2 - pad, w: w + pad * 2, h: h + pad * 2, r: 16 };
  }

  _targetHandRect(playerIndex) {
    const held = this.game ? this.game.deck.cardsByOwner(`player${playerIndex}`) : [];
    const targetCard = held[0];
    if (targetCard) {
      const sp = this._sprites.get(targetCard.index);
      if (sp) return this._cardRectFor(sp.x, sp.y, sp.w, sp.h, 7);
    }
    const tgt = this._getHandTarget(playerIndex, 0, Math.max(1, held.length));
    return this._cardRectFor(tgt.x, tgt.y, tgt.w, tgt.h, 7);
  }

  _setFocusBox(rect, dur = 360) {
    if (!rect) {
      this._focusBox = null;
      return;
    }
    if (!this._focusBox || dur <= 0) {
      this._focusBox = { ...rect, anim: null };
      return;
    }
    const cur = this._focusBox;
    cur.anim = {
      from: { x: cur.x, y: cur.y, w: cur.w, h: cur.h, r: cur.r },
      to: { ...rect },
      start: performance.now(),
      dur,
    };
  }

  _stepFocusBox(now) {
    const fb = this._focusBox;
    if (!fb || !fb.anim) return false;
    const a = fb.anim;
    const raw = a.dur > 0 ? (now - a.start) / a.dur : 1;
    if (raw >= 1) {
      fb.x = a.to.x;
      fb.y = a.to.y;
      fb.w = a.to.w;
      fb.h = a.to.h;
      fb.r = a.to.r;
      fb.anim = null;
      return false;
    }
    const t = easeInOut(raw);
    fb.x = lerp(a.from.x, a.to.x, t);
    fb.y = lerp(a.from.y, a.to.y, t);
    fb.w = lerp(a.from.w, a.to.w, t);
    fb.h = lerp(a.from.h, a.to.h, t);
    fb.r = lerp(a.from.r, a.to.r, t);
    return true;
  }

  _drawFocusBox(g) {
    const fb = this._focusBox;
    if (!fb) return;
    const mc = this.mood.colors;
    const mp = this.mood.palette;
    g.save();
    roundRect(g, fb.x, fb.y, fb.w, fb.h, fb.r || 16);
    g.lineWidth = 8.5;
    g.strokeStyle = mc.ctaSwirlBright || mp.highlight;
    g.shadowColor = mc.highlightGlow;
    g.shadowBlur = 18;
    g.stroke();
    g.restore();
  }

  _drawActionBanner(g, text) {
    if (!text) return;
    const mood = this.mood;
    const mp = mood.palette;

    g.save();
    g.font = `700 22px ${mp.fontDisplay}`;
    const tw = g.measureText(text).width;
    const bw = Math.min(720, tw + 40);
    const bh = 44;
    const bx = 400 - bw / 2;
    const by = Math.max(18, Math.min(1067 - bh - 18, this.deckCy - DECK_H / 2 - bh - 18));

    g.shadowColor = withAlpha(mp.dark, 0.30);
    g.shadowBlur = 12;
    g.shadowOffsetY = 4;
    roundRect(g, bx, by, bw, bh, bh / 2);
    g.fillStyle = mp.bright;
    g.fill();
    g.shadowColor = 'transparent';

    g.lineWidth = 2.5;
    g.strokeStyle = mp.highlight;
    g.stroke();

    g.fillStyle = mp.dark;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText(text, 400, by + bh / 2 + 1);
    g.restore();
  }

  _drawActionLog(g) {
    if (!SHOW_ACTION_LOG || this._actionHistory.length === 0) return;
    g.save();
    const panelW = 246;
    const x = 800 - panelW - 8;
    let y = 10;

    g.font = '700 11px ui-monospace, SFMono-Regular, Menlo, monospace';
    g.textAlign = 'right';
    g.textBaseline = 'top';
    g.fillStyle = '#fde68a';
    g.fillText('Action Log', x + panelW, y);
    y += 16;

    g.font = '600 10px ui-monospace, SFMono-Regular, Menlo, monospace';
    g.textAlign = 'left';
    for (const entry of this._actionHistory) {
      const txt = `#${entry.seq} ${JSON.stringify(entry.action)}`;
      const shortTxt = txt.length > 42 ? txt.slice(0, 41) + '…' : txt;
      g.fillStyle = 'rgba(15, 23, 42, 0.78)';
      roundRect(g, x, y, panelW, 15, 3);
      g.fill();
      g.fillStyle = '#e2e8f0';
      g.fillText(shortTxt, x + 4, y + 3);
      y += 17;
    }
    g.restore();
  }

  _drawCanvas(g, now) {
    if (!this.game) {
      this._drawBackButton(g);
      return false;
    }

    const activeId = this.game.core.turnIndex;
    const canPlay = !this._busy && this._canPlay();
    const playable = canPlay ? this.game.getPlayableCards(activeId) : [];
    const playableIds = new Set(playable.map((c) => c.index));
    if (!canPlay) {
      this.selectedCardIndex = null;
      this.selectedTargetIndex = null;
      this.selectedGuessRank = null;
    } else if (this.selectedCardIndex !== null && !playableIds.has(this.selectedCardIndex)) {
      this.selectedCardIndex = null;
      this.selectedTargetIndex = null;
      this.selectedGuessRank = null;
    }
    if (canPlay && this.selectedCardIndex === null) {
      if (playable.length === 1) {
        this.selectedCardIndex = playable[0].index;
      } else {
        const hasPrincess = playable.some((c) => c.suit === 'princess');
        if (hasPrincess) {
          const other = playable.find((c) => c.suit !== 'princess');
          if (other) this.selectedCardIndex = other.index;
        } else if (playable.length === 2 && playable[0].suit === playable[1].suit) {
          this.selectedCardIndex = playable[0].index;
        }
      }
    }
    const guardMode = canPlay && this._isGuardSelected();
    const priestMode = canPlay && this._isPriestSelected();
    const baronMode = canPlay && this._isBaronSelected();
    const princeMode = canPlay && this._isPrinceSelected();
    const kingMode = canPlay && this._isKingSelected();
    const needsTarget = guardMode || priestMode || baronMode || princeMode || kingMode;
    const eligibleTargets = needsTarget ? this.game.getEligibleTargets(activeId, princeMode) : [];
    if (needsTarget && eligibleTargets.length === 1) {
      this.selectedTargetIndex = eligibleTargets[0];
    }

    let animating = false;

    // 1. Seats (drawn first so cards are never dimmed by any scrim)
    const seatState = { activeId, needsTarget, eligibleTargets };
    for (const seat of this.seats) {
      this._drawSeat(g, seat, seatState, now);
    }
    if (needsTarget && eligibleTargets.length > 0 && this.mood.flourish) animating = true;

    // 1b. Lower-right card info text box (aligned with bottom player seat)
    const botSeat = this.seatRects.get(0);
    if (botSeat) {
      const infoX = botSeat.x + botSeat.w + 16;
      const infoW = 800 - 16 - infoX;
      this.mood.drawTextArea(g, infoX, botSeat.y, infoW, botSeat.h, { display: '', body: '' });

      const selCard = this.selectedCardIndex !== null ? this.game.deck.getCard(this.selectedCardIndex) : null;
      const help = selCard ? CARD_HELP[selCard.suit] : null;
      if (help) {
        const mp = this.mood.palette;
        const pad = 18;
        const maxW = infoW - pad * 2;
        g.save();
        g.fillStyle = mp.dark;
        g.font = `400 18px ${mp.fontBody}`;
        g.textAlign = 'left';
        g.textBaseline = 'top';
        let cy = botSeat.y + pad;
        g.fillText(help.name, infoX + pad, cy);
        cy += 30;
        const words = help.text.split(' ');
        let line = '';
        for (const word of words) {
          const test = line ? `${line} ${word}` : word;
          if (g.measureText(test).width > maxW && line) {
            g.fillText(line, infoX + pad, cy);
            cy += 23;
            line = word;
          } else {
            line = test;
          }
        }
        if (line) g.fillText(line, infoX + pad, cy);
        g.restore();
      }
    }

    // 2. Deck stack at center
    const deckCount = this.game.deck.cardsByOwner('deck').length;
    if (deckCount > 0) {
      const layers = Math.min(4, Math.max(1, Math.ceil(deckCount / 4)));
      for (let i = layers - 1; i >= 0; i--) {
        g.save();
        g.translate(DECK_CX + i * 2.5, this.deckCy + i * 2.5);
        g.shadowColor = i === layers - 1 ? 'rgba(15, 23, 42, 0.45)' : 'transparent';
        g.shadowBlur = 8;
        g.shadowOffsetX = 4;
        g.shadowOffsetY = 5;
        drawCardBack(g, DECK_W, DECK_H, i === 0, deckCount, null, null, this.deckStyle);
        g.restore();
      }
    } else {
      const mp = this.mood.palette;
      this.mood.drawSlotBox(g, DECK_CX - DECK_W / 2, this.deckCy - DECK_H / 2, DECK_W, DECK_H, { label: 'EMPTY' });
      g.save();
      g.fillStyle = withAlpha(mp.border, 0.7);
      g.restore();
    }

    // 2b. Dealer discard area to the right of deck
    {
      const slots = this.game.setup.players === 2 ? 4 : 1;
      const boxPad = 8;
      const boxW = DEALER_DISCARD_W + (slots - 1) * DEALER_DISCARD_STEP + boxPad * 2;
      const boxH = DEALER_DISCARD_H + boxPad * 2;
      const boxX = DEALER_DISCARD_X - boxPad;
      const boxY = this.dealerDiscardY - boxPad;

      this.mood.drawSlotBox(g, boxX, boxY, boxW, boxH);
    }

    // 3. Step temp flyers (shuffle / drag)
    const stillActive = [];
    for (const sp of this._tempSprites) {
      if (this._stepSprite(sp, now)) animating = true;
      if (sp.removeAt && now >= sp.removeAt) continue;
      stillActive.push(sp);
    }
    this._tempSprites = stillActive;

    // 4. Step & draw card sprites with live highlight state
    const list = [...this._sprites.values()];
    for (const sp of list) {
      if (this._stepSprite(sp, now)) animating = true;
      const card = this.game.deck.getCard(sp.index);
      if (card) {
        if (sp.index === this._spotlightCardIndex) {
          sp.highlight = null;
        } else if (canPlay && card.owner === `player${activeId}` && playableIds.has(sp.index)) {
          sp.highlight = this.selectedCardIndex === sp.index ? 'selected' : 'choice';
        } else if (card.owner.startsWith('shown')) {
          sp.highlight = 'shown';
        } else if (!this._revealOkResolve && !sp.anim) {
          sp.highlight = null;
        }
      }
    }
    const combined = [...list, ...this._tempSprites].sort((a, b) => a.z - b.z);
    for (const sp of combined) {
      if (sp.highlight === 'choice' && this.mood.flourish) animating = true;
      this._drawSprite(g, sp, now);
    }

    // 4b. Traveling focus highlight box gliding between played card and target card
    if (this._stepFocusBox(now)) animating = true;
    this._drawFocusBox(g);

    // 5. Back button, Guess bar, Deck Action button, and floating action banner
    this._drawBackButton(g);
    this._drawGuessBar(g, guardMode && eligibleTargets.length > 0, now);
    const btnInfo = this._computeActionButton(guardMode, priestMode, baronMode, princeMode, kingMode, eligibleTargets);
    this._drawActionButton(g, btnInfo, now);
    if (btnInfo && btnInfo.selected) animating = true;
    this._drawActionBanner(g, this._bannerText);

    return animating;
  }

  _bindInput() {
    const onPointerDown = (e) => {
      const pt = this._toLogical(e.clientX, e.clientY);

      // 1. Back button
      if (pointInRect(pt.x, pt.y, BACK_BTN)) {
        this.ctx.pulsar.goto('menu');
        return;
      }

      if (!this.game) return;

      // 2. OK button during Priest reveal pause
      if (this._revealOkResolve && this._actionBtnRect && pointInRect(pt.x, pt.y, this._actionBtnRect)) {
        const resolve = this._revealOkResolve;
        this._revealOkResolve = null;
        resolve();
        this.stage.requestDraw();
        return;
      }

      if (this._busy) return;

      // 3. Guard guess bar buttons (order-independent with target selection)
      for (const r of this._guessBtnRects) {
        if (pointInRect(pt.x, pt.y, r)) {
          this.selectedGuessRank = r.rank;
          this.stage.requestDraw();
          return;
        }
      }

      // 4. Deck / Action button (Deal / Next Round / Play / Discard / Reveal / Draw tap-or-drag)
      const deckRect = { x: DECK_CX - DECK_W / 2, y: this.deckCy - DECK_H / 2, w: DECK_W, h: DECK_H };
      const hitActionBtn = this._actionBtnRect && pointInRect(pt.x, pt.y, this._actionBtnRect);
      const hitDeck = pointInRect(pt.x, pt.y, deckRect);

      if (hitActionBtn && this._actionBtnInfo) {
        const id = this._actionBtnInfo.id;
        if (id === 'deal') {
          this._runDeal();
          return;
        }
        if (id === 'next_round') {
          this._runNextRound();
          return;
        }
        if (id === 'discard' || id === 'protect' || id === 'forfeit') {
          this._runPlay(this.selectedCardIndex, null, null);
          return;
        }
        if (id === 'reveal' || id === 'compare' || id === 'prince' || id === 'king') {
          this._runPlay(this.selectedCardIndex, this.selectedTargetIndex, null);
          return;
        }
        if (id === 'play') {
          this._runPlay(this.selectedCardIndex, this.selectedTargetIndex, this.selectedGuessRank);
          return;
        }
      }

      if ((hitDeck || (hitActionBtn && this._actionBtnInfo && this._actionBtnInfo.id === 'draw')) && this._canDraw()) {
        this._dragging = {
          pointerId: e.pointerId,
          start: pt,
          last: pt,
          moved: false,
          committed: false,
          drawnAction: null,
          sprite: null,
        };
        this.stage.requestDraw();
        return;
      }

      if (this._canDraw()) {
        const activeSeatRect = this.seatRects.get(this.game.core.turnIndex);
        if (activeSeatRect && pointInRect(pt.x, pt.y, activeSeatRect)) {
          this._runDraw();
          return;
        }
      }

      // 5. Hand card selection when canPlay (only playable cards, e.g. Countess blocks King/Prince)
      if (this._canPlay()) {
        const activeId = this.game.core.turnIndex;
        const held = this.game.deck.cardsByOwner(`player${activeId}`);
        const playable = this.game.getPlayableCards(activeId);
        const playableIds = new Set(playable.map((c) => c.index));
        for (let i = held.length - 1; i >= 0; i--) {
          if (!playableIds.has(held[i].index)) continue;
          const sp = this._sprites.get(held[i].index);
          if (!sp) continue;
          if (
            pt.x >= sp.x - sp.w / 2 &&
            pt.x <= sp.x + sp.w / 2 &&
            pt.y >= sp.y - sp.h / 2 &&
            pt.y <= sp.y + sp.h / 2
          ) {
            this.selectedCardIndex = held[i].index;
            this.stage.requestDraw();
            return;
          }
        }

        // 6. Target selection (tap anywhere inside an eligible seat rect)
        if (
          this._isGuardSelected() ||
          this._isPriestSelected() ||
          this._isBaronSelected() ||
          this._isPrinceSelected() ||
          this._isKingSelected()
        ) {
          const eligible = this.game.getEligibleTargets(activeId, this._isPrinceSelected());
          for (const id of eligible) {
            const sr = this.seatRects.get(id);
            const ar = this.avatarRects.get(id);
            if ((sr && pointInRect(pt.x, pt.y, sr)) || (ar && pointInRect(pt.x, pt.y, ar))) {
              this.selectedTargetIndex = id;
              this.stage.requestDraw();
              return;
            }
          }
        }
      }
    };

    const onPointerMove = (e) => {
      const dragging = this._dragging;
      if (!dragging || e.pointerId !== dragging.pointerId) return;
      const pt = this._toLogical(e.clientX, e.clientY);
      const dist = Math.hypot(pt.x - dragging.start.x, pt.y - dragging.start.y);

      if (!dragging.moved && dist >= DRAG_THRESHOLD) {
        dragging.moved = true;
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
      const inside = seatRect && pointInRect(pt.x, pt.y, seatRect);

      if (inside && !dragging.committed) {
        dragging.committed = true;
        const gen = this.game.command({ type: 'draw' });
        for (const action of gen) {
          this._recordAction(action);
          if (action.type === 'draw_card') {
            dragging.drawnAction = action;
            const drawnCard = this.game.deck.getCard(action.cardIndex);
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
            const targetFlip = this._handFlipForPlayer(action.playerIndex, drawnCard.visibility);
            if (targetFlip !== 0) {
              this._animateSprite(sp, { flip: targetFlip, z: 50 }, 240);
            }
          }
        }
        saveCurrentGame(this.ctx.pulsar, { ...this.game.toSaveBlob(), avatars: this.avatars, manualOpponents: this.manualOpponents });
      }

      let x = pt.x;
      let y = pt.y;
      if (dragging.committed && seatRect) {
        x = Math.max(seatRect.x + HAND_W / 2, Math.min(seatRect.x + seatRect.w - HAND_W / 2, x));
        y = Math.max(seatRect.y + HAND_H / 2, Math.min(seatRect.y + seatRect.h + HAND_OVERLAP_BOTTOM - HAND_H / 2, y));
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
      const state = this._dragging;
      if (!state || e.pointerId !== state.pointerId) return;
      this._dragging = null;

      if (!state.moved) {
        this._runDraw();
        return;
      }

      if (state.committed && state.drawnAction) {
        this._layoutAllSprites(true, 220);
      } else if (state.sprite) {
        const sp = state.sprite;
        sp.removeAt = performance.now() + 210;
        this._animateSprite(sp, { x: DECK_CX, y: this.deckCy, w: DECK_W, h: DECK_H, rot: 0, flip: 0 }, 200);
      }
      this.stage.requestDraw();
    };

    const canvas = this.stage.canvas;
    canvas.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);
    window.addEventListener('pointercancel', onPointerUp);

    this._cleanupFns.push(() => {
      canvas.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
      window.removeEventListener('pointercancel', onPointerUp);
    });
  }

  _animateMove(action, counters) {
    const { cardIndex, to, visibility } = action;
    const isBack = visibility === 'facedown';

    if (to === 'deck') {
      const sp = this._ensureSprite(cardIndex, {
        x: DECK_CX,
        y: this.deckCy,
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
        { x: DECK_CX, y: this.deckCy, w: DECK_W, h: DECK_H, rot: 0, flip: 0, z: 30, isMini: false, highlight: null },
        200
      );
      counters.gatherCount += 1;
      return;
    }

    if (to.startsWith('player')) {
      const playerIndex = Number(to.slice(6));
      const held = this.game.deck.cardsByOwner(to);
      const sp = this._ensureSprite(cardIndex, {
        x: DECK_CX,
        y: this.deckCy,
        w: DECK_W,
        h: DECK_H,
        flip: 0,
        z: 40 + counters.moveStep,
        isMini: false,
        highlight: null,
      });
      held.forEach((c, idx) => {
        const tgt = this._getHandTarget(playerIndex, idx, held.length);
        const targetFlip = this._handFlipForPlayer(playerIndex, c.visibility);
        const s = this._ensureSprite(c.index, { ...tgt, flip: targetFlip, z: 5 + idx, isMini: false });
        if (c.index === cardIndex) {
          this._animateSprite(sp, { ...tgt, flip: targetFlip, rot: 0, z: 40 + counters.moveStep, isMini: false }, 260);
        } else {
          this._animateSprite(s, { ...tgt, flip: targetFlip, rot: 0, z: 5 + idx, isMini: false }, 200);
        }
      });
      counters.moveStep += 1;
      return;
    }

    if (to === 'discard') {
      const discards = this._getDealerDiscardsSorted();
      discards.forEach((c, idx) => {
        const tgt = this._getDealerDiscardTarget(idx);
        const flip = c.visibility === 'faceup' ? 1 : 0;
        const isMoved = c.index === cardIndex;
        const sp = this._ensureSprite(c.index, {
          x: isMoved ? DECK_CX : tgt.x,
          y: isMoved ? this.deckCy : tgt.y,
          w: DECK_W,
          h: DECK_H,
          flip: isMoved ? 0 : flip,
          z: isMoved ? 40 + counters.moveStep : 8 + idx,
          isMini: !isMoved,
          highlight: null,
        });
        sp.highlight = null;
        this._animateSprite(
          sp,
          { ...tgt, flip, rot: 0, z: 8 + idx, isMini: true, highlight: null },
          isMoved ? 240 : 180
        );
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

      const held = this.game.deck.cardsByOwner(`player${playerIndex}`);
      held.forEach((c, idx) => {
        const hTgt = this._getHandTarget(playerIndex, idx, held.length);
        const hFlip = this._handFlipForPlayer(playerIndex, c.visibility);
        const hs = this._ensureSprite(c.index, { ...hTgt, flip: hFlip, z: 5 + idx, isMini: false });
        this._animateSprite(hs, { ...hTgt, flip: hFlip, rot: 0, z: 5 + idx, isMini: false }, 200);
      });
      return;
    }

    if (to.startsWith('shown')) {
      const playerIndex = Number(to.slice(5));
      const shown = this.game.deck.cardsByOwner(to);
      const idxInRow = Math.max(0, shown.length - 1);
      const tgt = this._getShownTarget(playerIndex, idxInRow);
      const sp = this._ensureSprite(cardIndex, {
        ...tgt,
        flip: 1,
        z: 40,
        isMini: false,
        highlight: 'shown',
      });
      sp.highlight = 'shown';
      this._animateSprite(sp, { ...tgt, flip: 1, rot: 0, z: 20 + idxInRow, isMini: true, highlight: 'shown' }, 220);

      const held = this.game.deck.cardsByOwner(`player${playerIndex}`);
      held.forEach((c, idx) => {
        const hTgt = this._getHandTarget(playerIndex, idx, held.length);
        const hFlip = this._handFlipForPlayer(playerIndex, c.visibility);
        const hs = this._ensureSprite(c.index, { ...hTgt, flip: hFlip, z: 5 + idx, isMini: false });
        this._animateSprite(hs, { ...hTgt, flip: hFlip, rot: 0, z: 5 + idx, isMini: false }, 200);
      });
    }
  }

  async _consumeActionStream(gen) {
    const counters = { shuffleStep: 0, moveStep: 0, gatherCount: 0 };
    let gatheredAny = false;

    for (const action of gen) {
      if (this._destroyed) return;
      this._recordAction(action);

      if (action.type === 'play_card') {
        const card = this.game.deck.getCard(action.cardIndex);
        const suitName = card ? this._suitLabel(card.suit) : 'card';
        const verb = card ? this._suitVerb(card.suit) : 'Play';
        const hasTarget = action.targetIndex !== undefined && action.targetIndex !== null;

        // Beat 1: Flip & Call — lift played card, wrap with focus highlight, show verb
        this._bannerText = verb;
        const sp = this._sprites.get(action.cardIndex);
        if (sp) {
          this._spotlightCardIndex = action.cardIndex;
          const spotX = lerp(sp.x, 400, 0.38);
          const spotY = lerp(sp.y, this.deckCy, 0.42);
          const spotW = Math.round(HAND_W * 1.18);
          const spotH = Math.round(HAND_H * 1.18);
          this._animateSprite(
            sp,
            { x: spotX, y: spotY, w: spotW, h: spotH, flip: 1, rot: 0, z: 65, isMini: false },
            280
          );
          this._setFocusBox(this._cardRectFor(spotX, spotY, spotW, spotH, 7), 0);
          this.stage.requestDraw();
          const holdMs = action.playerIndex === 0 ? 280 : 680;
          await sleep(280 + holdMs);
        } else {
          this.stage.requestDraw();
          await sleep(320);
        }

        // Beat 2: Slide focus highlight from played card onto target player's held card
        if (hasTarget) {
          const targetRect = this._targetHandRect(action.targetIndex);
          this._setFocusBox(targetRect, 380);
          if (card && card.suit === 'guard' && action.guessRank) {
            const gLabel = this._rankLabel(action.guessRank).split(' ')[1] || String(action.guessRank);
            this._bannerText = `${gLabel}?`;
          } else {
            this._bannerText = `${verb} ${suitName === 'Handmaid' ? '' : this._playerLabel(action.targetIndex)}`.trim();
          }
          this.stage.requestDraw();
          const targetHoldMs = action.playerIndex === 0 ? 260 : 520;
          await sleep(380 + targetHoldMs);
        }

        this._spotlightCardIndex = null;
      } else if (action.type === 'move') {
        if (action.to === 'deck') {
          gatheredAny = true;
          this._animateMove(action, counters);
          await sleep(40);
        } else {
          this._animateMove(action, counters);
          await sleep(action.from === 'deck' ? 90 : 260);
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
          y: this.deckCy,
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
      } else if (action.type === 'reveal') {
        const sp = action.cardIndex !== null ? this._sprites.get(action.cardIndex) : null;
        if (action.toPlayer !== undefined) {
          this._setFocusBox(this._targetHandRect(action.toPlayer), 260);
        }
        const showToHuman = this.manualOpponents || action.fromPlayer === 0 || action.toPlayer === 0;
        if (sp && showToHuman) {
          sp.highlight = 'shown';
          this._animateSprite(sp, { flip: 1 }, 240);
          await sleep(260);
        }
        if (showToHuman) {
          await new Promise((resolve) => {
            this._revealOkResolve = resolve;
            this.stage.requestDraw();
          });
        } else {
          this.stage.requestDraw();
          await sleep(700);
        }
        if (sp && !this._destroyed) {
          const card = this.game.deck.getCard(action.cardIndex);
          const ownerIdx = card && card.owner.startsWith('player') ? Number(card.owner.slice(6)) : action.toPlayer;
          const restFlip = card ? this._handFlipForPlayer(ownerIdx, card.visibility) : 0;
          sp.highlight = null;
          this._animateSprite(sp, { flip: restFlip }, 200);
          await sleep(220);
        }
      } else if (action.type === 'reveal_card') {
        const sp = this._sprites.get(action.cardIndex);
        if (sp) {
          sp.highlight = 'shown';
          this._animateSprite(sp, { flip: 1 }, 200);
        }
        await sleep(110);
      } else if (action.type === 'knocked_out') {
        this._bannerText = `${this._playerLabel(action.playerIndex)} OUT!`;
        this.stage.requestDraw();
        if (action.playerIndex === 0 && !this.manualOpponents) {
          await new Promise((resolve) => {
            this._revealOkResolve = resolve;
            this.stage.requestDraw();
          });
        } else {
          await sleep(850);
        }
      } else if (action.type === 'protect') {
        this._bannerText = 'Protected';
        this.stage.requestDraw();
        await sleep(650);
      } else if (action.type === 'no') {
        this._bannerText = 'Wrong';
        this.stage.requestDraw();
        await sleep(650);
      } else if (action.type === 'continue') {
        this._bannerText = 'Tie';
        this.stage.requestDraw();
        await sleep(700);
      } else if (action.type === 'award_token') {
        this.stage.requestDraw();
        await sleep(220);
      } else if (action.type === 'game_over') {
        if (!this._recordedGameOver && this.game) {
          const didWin = Array.isArray(action.winners) && action.winners.includes(0);
          const nextStats = recordGameResult(this.ctx.pulsar, this.game.setup.players, didWin);
          this._recordedGameOver = true;
          this._gameOverBanner = `${didWin ? 'You Win!' : 'Game Over'} · ${formatRecord(nextStats.combined)}`;
        }
        this.stage.requestDraw();
        await sleep(260);
      } else if (action.type === 'winner') {
        this.stage.requestDraw();
        await sleep(200);
      } else if (action.type === 'turn_start') {
        this.selectedCardIndex = null;
        this.selectedTargetIndex = null;
        this.selectedGuessRank = null;
        this._focusBox = null;
        this._bannerText = null;
        this._spotlightCardIndex = null;
        this.stage.requestDraw();
      } else if (action.type === 'round_over') {
        this.selectedCardIndex = null;
        this.selectedTargetIndex = null;
        this.selectedGuessRank = null;
        this._focusBox = null;
        this._bannerText = null;
        this._spotlightCardIndex = null;
        this.stage.requestDraw();
        await sleep(140);
      }
    }

    this._focusBox = null;
    this._bannerText = null;
    this._spotlightCardIndex = null;
    await sleep(300);
  }

  async _runDeal() {
    if (this._busy || !this.game || this.game.core.phase !== 'ready') return;
    this._busy = true;
    this.stage.requestDraw();
    await this._consumeActionStream(this.game.command({ type: 'deal' }));
    saveCurrentGame(this.ctx.pulsar, { ...this.game.toSaveBlob(), avatars: this.avatars, manualOpponents: this.manualOpponents });
    this._busy = false;
    this.stage.requestDraw();
    this._maybeScheduleBotTurn();
  }

  async _runNextRound() {
    if (this._busy || !this.game || this.game.core.phase !== 'round_over') return;
    this._busy = true;
    this.stage.requestDraw();
    await this._consumeActionStream(this.game.command({ type: 'next_round' }));
    saveCurrentGame(this.ctx.pulsar, { ...this.game.toSaveBlob(), avatars: this.avatars, manualOpponents: this.manualOpponents });
    this._busy = false;
    this.stage.requestDraw();
    this._maybeScheduleBotTurn();
  }

  async _runDraw() {
    if (this._busy || !this._canDraw()) return;
    this._busy = true;
    this.stage.requestDraw();
    await this._consumeActionStream(this.game.command({ type: 'draw' }));
    saveCurrentGame(this.ctx.pulsar, { ...this.game.toSaveBlob(), avatars: this.avatars, manualOpponents: this.manualOpponents });
    this._busy = false;
    this.stage.requestDraw();
    this._maybeScheduleBotTurn();
  }

  async _runPlay(cardIndex, targetIndex = null, guessRank = null) {
    if (this._busy || !this._canPlay() || cardIndex === null) return;
    this._busy = true;
    this.stage.requestDraw();

    const cmd = { type: 'play', cardIndex };
    if (targetIndex !== null) cmd.targetIndex = targetIndex;
    if (guessRank !== null) cmd.guessRank = guessRank;

    await this._consumeActionStream(this.game.command(cmd));
    saveCurrentGame(this.ctx.pulsar, { ...this.game.toSaveBlob(), avatars: this.avatars, manualOpponents: this.manualOpponents });
    this._busy = false;
    this.stage.requestDraw();
    this._maybeScheduleBotTurn();
  }

  _maybeScheduleBotTurn() {
    if (this._destroyed || this._busy || this._botScheduled) return;
    if (!this.game || this.manualOpponents) return;
    if (this.game.core.phase !== 'playing') return;
    if (this.game.core.turnIndex === 0) return;

    this._botScheduled = true;
    this._runBotTurn().finally(() => {
      this._botScheduled = false;
      if (!this._destroyed && !this._busy) {
        this._maybeScheduleBotTurn();
      }
    });
  }

  async _runBotTurn() {
    if (this._destroyed || this._busy || !this.game || this.manualOpponents) return;
    if (this.game.core.phase !== 'playing' || this.game.core.turnIndex === 0) return;

    const activeId = this.game.core.turnIndex;

    // 1. Draw step if bot hasn't drawn yet
    if (this._activeHeld().length < 2 && this.game.deck.order.length > 0) {
      await sleep(580);
      if (this._destroyed || this._busy || this.manualOpponents) return;
      if (this.game.core.phase !== 'playing' || this.game.core.turnIndex !== activeId) return;

      this._busy = true;
      this.stage.requestDraw();
      await this._consumeActionStream(this.game.command({ type: 'draw' }));
      saveCurrentGame(this.ctx.pulsar, { ...this.game.toSaveBlob(), avatars: this.avatars, manualOpponents: this.manualOpponents });
      this._busy = false;
      this.stage.requestDraw();
    }

    if (this._destroyed || this._busy || this.manualOpponents) return;
    if (this.game.core.phase !== 'playing' || this.game.core.turnIndex !== activeId) return;
    if (this._activeHeld().length < 2) return;

    // 2. Choose and play a random valid move via LoveBot
    await sleep(550);
    if (this._destroyed || this._busy || this.manualOpponents) return;
    if (this.game.core.phase !== 'playing' || this.game.core.turnIndex !== activeId) return;

    const bot = new LoveBot(this.game);
    const move = bot.chooseMove(activeId);
    if (!move) return;

    this._busy = true;
    this.stage.requestDraw();
    await this._consumeActionStream(this.game.command(move.command));
    saveCurrentGame(this.ctx.pulsar, { ...this.game.toSaveBlob(), avatars: this.avatars, manualOpponents: this.manualOpponents });
    this._busy = false;
    this.stage.requestDraw();
  }

  destroy() {
    this._destroyed = true;
    if (this._revealOkResolve) {
      this._revealOkResolve();
      this._revealOkResolve = null;
    }
    for (const fn of this._cleanupFns) fn();
    if (this.logPanel) this.logPanel.remove();
    this.stage.destroy();
  }
}
