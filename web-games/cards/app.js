import { roundRect, hitTest } from '../core/ui.js';

const CARD_W = 114;
const CARD_H = 160;
const CARD_R = 12;
const DECK_X = 400;
const DECK_Y = 390;
const FLIP_DUR = 0.26;
const DOUBLE_TAP_WINDOW = 0.36;
const DOUBLE_TAP_DIST = 38;
const HOLD_CUT_TIME = 0.36;
const HOLD_MOVE_LIMIT = 14;

const SUITS = ['S', 'H', 'D', 'C'];
const SUIT_GLYPH = { S: '♠', H: '♥', D: '♦', C: '♣' };
const RANK_LABELS = ['', 'A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'];

// Normalized pip positions inside the inner face box (x in [-1, 1], y in [-1, 1])
const PIP_LAYOUTS = {
  2: [[0, -0.78, false], [0, 0.78, true]],
  3: [[0, -0.78, false], [0, 0, false], [0, 0.78, true]],
  4: [[-0.55, -0.78, false], [0.55, -0.78, false], [-0.55, 0.78, true], [0.55, 0.78, true]],
  5: [[-0.55, -0.78, false], [0.55, -0.78, false], [0, 0, false], [-0.55, 0.78, true], [0.55, 0.78, true]],
  6: [[-0.55, -0.78, false], [0.55, -0.78, false], [-0.55, 0, false], [0.55, 0, false], [-0.55, 0.78, true], [0.55, 0.78, true]],
  7: [[-0.55, -0.78, false], [0.55, -0.78, false], [0, -0.38, false], [-0.55, 0, false], [0.55, 0, false], [-0.55, 0.78, true], [0.55, 0.78, true]],
  8: [[-0.55, -0.78, false], [0.55, -0.78, false], [0, -0.38, false], [-0.55, 0, false], [0.55, 0, false], [0, 0.38, true], [-0.55, 0.78, true], [0.55, 0.78, true]],
  9: [
    [-0.55, -0.80, false], [0.55, -0.80, false],
    [-0.55, -0.27, false], [0.55, -0.27, false],
    [0, 0, false],
    [-0.55, 0.27, true], [0.55, 0.27, true],
    [-0.55, 0.80, true], [0.55, 0.80, true],
  ],
  10: [
    [-0.55, -0.80, false], [0.55, -0.80, false],
    [0, -0.52, false],
    [-0.55, -0.27, false], [0.55, -0.27, false],
    [-0.55, 0.27, true], [0.55, 0.27, true],
    [0, 0.52, true],
    [-0.55, 0.80, true], [0.55, 0.80, true],
  ],
};

function clamp(v, min, max) {
  return Math.max(min, Math.min(max, v));
}

function isRedSuit(suit) {
  return suit === 'H' || suit === 'D';
}

function createStandardDeck() {
  const deck = [];
  let id = 0;
  for (const suit of SUITS) {
    for (let rank = 1; rank <= 13; rank++) {
      deck.push({
        id: `${suit}${rank}`,
        order: id++,
        suit,
        rank,
        faceUp: false,
        x: DECK_X,
        y: DECK_Y,
        angle: 0,
        tx: DECK_X,
        ty: DECK_Y,
        tAngle: 0,
        flipping: false,
        flipTime: 0,
        flipTarget: false,
        lift: 0,
      });
    }
  }
  return deck;
}

function shuffleInPlace(arr) {
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    const tmp = arr[i];
    arr[i] = arr[j];
    arr[j] = tmp;
  }
  return arr;
}

function formatCard(card) {
  return `${RANK_LABELS[card.rank]}${SUIT_GLYPH[card.suit]}`;
}

// Vector suit drawing keeps rendering crisp and identical across iPadOS and Android
function drawSuitSymbol(ctx, suit, x, y, size, color) {
  ctx.save();
  ctx.translate(x, y);
  ctx.fillStyle = color;
  ctx.beginPath();

  if (suit === 'D') {
    ctx.moveTo(0, -size);
    ctx.lineTo(size * 0.78, 0);
    ctx.lineTo(0, size);
    ctx.lineTo(-size * 0.78, 0);
    ctx.closePath();
    ctx.fill();
  } else if (suit === 'H') {
    const s = size * 0.92;
    ctx.moveTo(0, s * 0.95);
    ctx.bezierCurveTo(-s * 1.15, s * 0.25, -s * 1.15, -s * 0.78, -s * 0.45, -s * 0.78);
    ctx.bezierCurveTo(-s * 0.14, -s * 0.78, 0, -s * 0.52, 0, -s * 0.36);
    ctx.bezierCurveTo(0, -s * 0.52, s * 0.14, -s * 0.78, s * 0.45, -s * 0.78);
    ctx.bezierCurveTo(s * 1.15, -s * 0.78, s * 1.15, s * 0.25, 0, s * 0.95);
    ctx.closePath();
    ctx.fill();
  } else if (suit === 'S') {
    const s = size * 0.92;
    ctx.moveTo(0, -s * 0.96);
    ctx.bezierCurveTo(s * 1.12, -s * 0.18, s * 1.08, s * 0.62, s * 0.42, s * 0.62);
    ctx.bezierCurveTo(s * 0.14, s * 0.62, s * 0.04, s * 0.44, 0.04 * s, s * 0.34);
    ctx.lineTo(s * 0.24, s * 0.96);
    ctx.lineTo(-s * 0.24, s * 0.96);
    ctx.lineTo(-0.04 * s, s * 0.34);
    ctx.bezierCurveTo(-s * 0.04, s * 0.44, -s * 0.14, s * 0.62, -s * 0.42, s * 0.62);
    ctx.bezierCurveTo(-s * 1.08, s * 0.62, -s * 1.12, -s * 0.18, 0, -s * 0.96);
    ctx.closePath();
    ctx.fill();
  } else {
    // Club: three separate lobe subpaths + center fill + stem
    const r = size * 0.38;
    for (const [lx, ly] of [[0, -size * 0.40], [-size * 0.42, size * 0.10], [size * 0.42, size * 0.10]]) {
      ctx.beginPath();
      ctx.arc(lx, ly, r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.beginPath();
    ctx.arc(0, -size * 0.02, r * 0.65, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(0, size * 0.06);
    ctx.lineTo(size * 0.25, size * 0.92);
    ctx.lineTo(-size * 0.25, size * 0.92);
    ctx.closePath();
    ctx.fill();
  }

  ctx.restore();
}

function drawCardBack(ctx, p) {
  const hw = CARD_W / 2;
  const hh = CARD_H / 2;
  const ivory = p.bright;
  const backMain = p.secondary;
  const backDark = p.border;

  roundRect(ctx, -hw, -hh, CARD_W, CARD_H, CARD_R);
  ctx.fillStyle = ivory;
  ctx.fill();
  ctx.lineWidth = 1.5;
  ctx.strokeStyle = 'rgba(0, 0, 0, 0.22)';
  ctx.stroke();

  const inset = 7;
  const ix = -hw + inset;
  const iy = -hh + inset;
  const iw = CARD_W - inset * 2;
  const ih = CARD_H - inset * 2;

  ctx.save();
  roundRect(ctx, ix, iy, iw, ih, 7);
  ctx.fillStyle = backMain;
  ctx.fill();
  ctx.clip();

  // Diagonal crosshatch lattice
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.24)';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  const step = 13;
  for (let d = -ih; d <= iw + ih; d += step) {
    ctx.moveTo(ix + d, iy);
    ctx.lineTo(ix + d - ih, iy + ih);
    ctx.moveTo(ix + d - ih, iy);
    ctx.lineTo(ix + d, iy + ih);
  }
  ctx.stroke();

  // Center medallion ornament
  ctx.beginPath();
  ctx.arc(0, 0, 22, 0, Math.PI * 2);
  ctx.fillStyle = ivory;
  ctx.fill();
  ctx.lineWidth = 2.5;
  ctx.strokeStyle = backDark;
  ctx.stroke();

  ctx.beginPath();
  ctx.moveTo(0, -13);
  ctx.lineTo(12, 0);
  ctx.lineTo(0, 13);
  ctx.lineTo(-12, 0);
  ctx.closePath();
  ctx.fillStyle = backMain;
  ctx.fill();
  ctx.restore();

  roundRect(ctx, ix, iy, iw, ih, 7);
  ctx.lineWidth = 2;
  ctx.strokeStyle = ivory;
  ctx.stroke();
}

function drawCardFace(ctx, card, p) {
  const hw = CARD_W / 2;
  const hh = CARD_H / 2;
  const ivory = p.bright;
  const ink = isRedSuit(card.suit) ? p.primary : p.dark;
  const rankStr = RANK_LABELS[card.rank];

  roundRect(ctx, -hw, -hh, CARD_W, CARD_H, CARD_R);
  ctx.fillStyle = ivory;
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = 'rgba(0, 0, 0, 0.24)';
  ctx.stroke();

  // Gigantic stacked Rank over Suit symbol for instant phone legibility
  ctx.fillStyle = ink;
  ctx.font = rankStr === '10'
    ? '800 68px system-ui, -apple-system, sans-serif'
    : '800 80px system-ui, -apple-system, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(rankStr, 0, -34);

  drawSuitSymbol(ctx, card.suit, 0, 38, 33, ink);
}

export class CardsApp {
  constructor(fw) {
    this.fw = fw;
    this.cards = [];
    this.drag = null; // { pointerId, cards, offsets, startX, startY, lastX, lastY, holdTime, isStack, moved, baseCardId }
    this.lastTap = { time: -10, x: 0, y: 0, cardId: null };
    this.activePointers = new Map();
    this.twoFingerCutArmed = false;
    this.cutSide = false;
    this.simTime = 0;
    this.lastHudKey = '';
    this.demoPhase = 'deal';
    this.demoTimer = 0;
    this.demoCards = [];
    this.demoStep = 0;

    // Bottom helper buttons (minimal, leaving the table wide open)
    const btnW = 136;
    const btnH = 44;
    const gap = 14;
    const totalW = btnW * 3 + gap * 2;
    const startX = (800 - totalW) / 2;
    const btnY = 736;
    this.buttons = [
      { id: 'shuffle', label: 'Shuffle', x: startX, y: btnY, w: btnW, h: btnH },
      { id: 'cut', label: 'Cut', x: startX + btnW + gap, y: btnY, w: btnW, h: btnH },
      { id: 'gather', label: 'Gather', x: startX + (btnW + gap) * 2, y: btnY, w: btnW, h: btnH },
    ];

    this.resetDeck(true);

    fw.hud.innerHTML = `
      <div class="fw-meta">
        <div class="fw-stat">
          <span class="fw-label">Cards</span>
          <span class="fw-value" data-count>52</span>
        </div>
        <div class="fw-stat">
          <span class="fw-label">Up</span>
          <span class="fw-value" data-up>0</span>
        </div>
        <div class="fw-stat">
          <span class="fw-label">Top</span>
          <span class="fw-value" data-top>Back</span>
        </div>
      </div>
    `;
    this.countEl = fw.hud.querySelector('[data-count]');
    this.upEl = fw.hud.querySelector('[data-up]');
    this.topEl = fw.hud.querySelector('[data-top]');
    this.updateHud();

    this.initialScreen = 'play';
    this.screens = {
      play: (dt, time, fingers) => this.drawPlay(dt, time, fingers),
      demo: {
        enter: () => this.resetDemo(),
        draw: (dt) => this.drawDemo(dt),
      },
    };
  }

  resetDeck(instant = false) {
    this.cards = createStandardDeck();
    shuffleInPlace(this.cards);
    this.drag = null;
    this.gatherDeck(instant, false);
  }

  gatherDeck(instant = false, flipDown = true) {
    this.cutSide = false;
    this.cards.forEach((c, i) => {
      const jitterX = (Math.random() - 0.5) * 1.4;
      const jitterY = (Math.random() - 0.5) * 1.4;
      const stackLift = i * 0.14;
      c.tx = DECK_X + jitterX;
      c.ty = DECK_Y + jitterY - stackLift;
      c.tAngle = (Math.random() - 0.5) * 0.03;
      if (flipDown && c.faceUp) {
        if (instant) {
          c.faceUp = false;
          c.flipping = false;
        } else {
          this.flipCard(c, false);
        }
      }
      if (instant) {
        c.x = c.tx;
        c.y = c.ty;
        c.angle = c.tAngle;
        c.lift = 0;
      }
    });
  }

  shuffleDeck() {
    this.drag = null;
    shuffleInPlace(this.cards);
    // Give each card a brief radial scatter offset so the shuffle reads clearly
    for (const c of this.cards) {
      const ang = Math.random() * Math.PI * 2;
      const dist = 55 + Math.random() * 145;
      c.x = clamp(DECK_X + Math.cos(ang) * dist, 72, 728);
      c.y = clamp(DECK_Y + Math.sin(ang) * dist, 94, 646);
      c.angle = (Math.random() - 0.5) * 0.7;
    }
    this.gatherDeck(false, true);
  }

  cutDeck() {
    if (this.cards.length < 2) return;
    this.drag = null;
    if (this.cutSide) {
      // Complete the cut: bottom half moves on top, re-stack in center
      const mid = Math.floor(this.cards.length / 2);
      const bottom = this.cards.slice(0, mid);
      const top = this.cards.slice(mid);
      this.cards = [...top, ...bottom];
      this.gatherDeck(false, false);
      return;
    }

    const cutAt = Math.max(8, Math.min(this.cards.length - 8, Math.round(this.cards.length * (0.4 + Math.random() * 0.2))));
    const leftPile = this.cards.slice(0, cutAt);
    const rightPile = this.cards.slice(cutAt);
    this.cutSide = true;
    leftPile.forEach((c, i) => {
      c.tx = 280 + (Math.random() - 0.5) * 2;
      c.ty = DECK_Y + (Math.random() - 0.5) * 2 - i * 0.16;
      c.tAngle = (Math.random() - 0.5) * 0.04;
    });
    rightPile.forEach((c, i) => {
      c.tx = 520 + (Math.random() - 0.5) * 2;
      c.ty = DECK_Y + (Math.random() - 0.5) * 2 - i * 0.16;
      c.tAngle = (Math.random() - 0.5) * 0.04;
    });
  }

  flipCard(card, forceTarget = null) {
    const nextFace = forceTarget === null ? !card.faceUp : forceTarget;
    if (card.flipping) {
      card.flipTarget = nextFace;
      return;
    }
    if (card.faceUp === nextFace) return;
    card.flipping = true;
    card.flipTime = 0;
    card.flipTarget = nextFace;
  }

  hitTestCard(x, y) {
    for (let i = this.cards.length - 1; i >= 0; i--) {
      const c = this.cards[i];
      const dx = x - c.x;
      const dy = y - c.y;
      const cos = Math.cos(-c.angle);
      const sin = Math.sin(-c.angle);
      const lx = dx * cos - dy * sin;
      const ly = dx * sin + dy * cos;
      if (Math.abs(lx) <= CARD_W / 2 + 8 && Math.abs(ly) <= CARD_H / 2 + 8) {
        return i;
      }
    }
    return -1;
  }

  // Gather cards tightly clustered beneath card index `topIdx` (for hold-to-cut)
  findClusterUnder(topIdx) {
    const topCard = this.cards[topIdx];
    const cluster = [topIdx];
    for (let i = topIdx - 1; i >= 0; i--) {
      const c = this.cards[i];
      if (Math.hypot(c.x - topCard.x, c.y - topCard.y) <= 22) {
        cluster.push(i);
      }
    }
    return cluster.sort((a, b) => a - b);
  }

  moveCardsToTop(cardList) {
    const ids = new Set(cardList.map((c) => c.id));
    const rest = this.cards.filter((c) => !ids.has(c.id));
    this.cards = [...rest, ...cardList];
  }

  updateCardAnimations(dt) {
    const dragSet = new Set(this.drag ? this.drag.cards.map((c) => c.id) : []);
    const posEase = 1 - Math.exp(-11 * dt);
    const liftEase = 1 - Math.exp(-14 * dt);

    for (const c of this.cards) {
      if (!dragSet.has(c.id)) {
        c.x += (c.tx - c.x) * posEase;
        c.y += (c.ty - c.y) * posEase;
        c.angle += (c.tAngle - c.angle) * posEase;
        c.lift += (0 - c.lift) * liftEase;
      } else {
        c.lift += (1 - c.lift) * liftEase;
      }

      if (c.flipping) {
        c.flipTime += dt;
        const p = Math.min(1, c.flipTime / FLIP_DUR);
        if (p >= 0.5 && c.faceUp !== c.flipTarget) {
          c.faceUp = c.flipTarget;
        }
        if (p >= 1) {
          c.flipping = false;
          c.flipTime = 0;
          c.faceUp = c.flipTarget;
        }
      }
    }
  }

  handleInput(dt, fingers) {
    const touches = fingers.touches || [];
    const currentIds = new Set(touches.map((t) => t.id));

    // Detect newly started pointers
    const newTouches = [];
    for (const t of touches) {
      if (!this.activePointers.has(t.id)) {
        newTouches.push(t);
      }
      this.activePointers.set(t.id, { x: t.x, y: t.y });
    }

    // Two-finger tap cuts the deck
    if (touches.length >= 2 && !this.twoFingerCutArmed && newTouches.length > 0) {
      const hitBtn = touches.some((t) => this.buttons.some((b) => hitTest(b, t.x, t.y)));
      if (!hitBtn) {
        this.twoFingerCutArmed = true;
        this.cutDeck();
      }
    }
    if (touches.length < 2) {
      this.twoFingerCutArmed = false;
    }

    for (const t of newTouches) {
      // Check bottom pill buttons first
      const btn = this.buttons.find((b) => hitTest(b, t.x, t.y));
      if (btn) {
        if (btn.id === 'shuffle') this.shuffleDeck();
        else if (btn.id === 'cut') this.cutDeck();
        else if (btn.id === 'gather') this.gatherDeck(false, true);
        continue;
      }

      if (this.drag || touches.length >= 2) continue;

      const idx = this.hitTestCard(t.x, t.y);
      if (idx < 0) continue;

      const card = this.cards[idx];
      this.moveCardsToTop([card]);
      this.drag = {
        pointerId: t.id,
        cards: [card],
        offsets: [{ dx: card.x - t.x, dy: card.y - t.y }],
        startX: t.x,
        startY: t.y,
        lastX: t.x,
        lastY: t.y,
        holdTime: 0,
        moved: false,
        isStack: false,
        baseCardId: card.id,
      };
    }

    // Active drag update
    if (this.drag) {
      const t = touches.find((pt) => pt.id === this.drag.pointerId);
      if (t) {
        const distFromStart = Math.hypot(t.x - this.drag.startX, t.y - this.drag.startY);
        if (distFromStart > HOLD_MOVE_LIMIT) {
          this.drag.moved = true;
        }
        // Long press on a stack picks up the top half for a manual cut!
        if (!this.drag.moved && !this.drag.isStack) {
          this.drag.holdTime += dt;
          if (this.drag.holdTime >= HOLD_CUT_TIME) {
            const topIdx = this.cards.length - 1;
            const cluster = this.findClusterUnder(topIdx);
            if (cluster.length >= 4) {
              const halfCount = Math.max(2, Math.floor(cluster.length / 2));
              const sliceIdx = cluster.slice(cluster.length - halfCount);
              const group = sliceIdx.map((i) => this.cards[i]);
              this.moveCardsToTop(group);
              this.drag.cards = group;
              this.drag.offsets = group.map((c) => ({ dx: c.x - t.x, dy: c.y - t.y }));
              this.drag.isStack = true;
            }
          }
        }

        const vx = (t.x - this.drag.lastX) / Math.max(dt, 0.008);
        const tilt = clamp(vx * 0.00028, -0.26, 0.26);
        this.drag.cards.forEach((c, i) => {
          c.x = t.x + this.drag.offsets[i].dx;
          c.y = t.y + this.drag.offsets[i].dy;
          c.angle += (tilt - c.angle) * (1 - Math.exp(-16 * dt));
        });
        this.drag.lastX = t.x;
        this.drag.lastY = t.y;
      } else {
        // Pointer released! Check double-tap or drop onto table
        const wasTap = !this.drag.moved && !this.drag.isStack;
        const primary = this.drag.cards[this.drag.cards.length - 1];
        if (wasTap) {
          const dtTap = this.simTime - this.lastTap.time;
          const distTap = Math.hypot(this.drag.startX - this.lastTap.x, this.drag.startY - this.lastTap.y);
          if (dtTap <= DOUBLE_TAP_WINDOW && distTap <= DOUBLE_TAP_DIST && this.lastTap.cardId === this.drag.baseCardId) {
            this.flipCard(primary);
            this.lastTap = { time: -10, x: 0, y: 0, cardId: null };
          } else {
            this.lastTap = { time: this.simTime, x: this.drag.startX, y: this.drag.startY, cardId: this.drag.baseCardId };
          }
        }

        for (const c of this.drag.cards) {
          c.tx = clamp(c.x, 66, 734);
          c.ty = clamp(c.y, 88, 646);
          c.tAngle = this.drag.isStack
            ? (Math.random() - 0.5) * 0.04
            : (Math.random() - 0.5) * 0.14;
        }
        this.drag = null;
      }
    }

    // Prune released pointers
    for (const id of Array.from(this.activePointers.keys())) {
      if (!currentIds.has(id)) this.activePointers.delete(id);
    }
  }

  updateHud() {
    let upCount = 0;
    for (const c of this.cards) if (c.faceUp) upCount += 1;
    const topCard = this.cards[this.cards.length - 1];
    const topLabel = topCard && topCard.faceUp ? formatCard(topCard) : 'Back';
    const key = `${this.cards.length}|${upCount}|${topLabel}`;
    if (key === this.lastHudKey) return;
    this.lastHudKey = key;

    if (this.countEl) this.countEl.textContent = String(this.cards.length);
    if (this.upEl) this.upEl.textContent = String(upCount);
    if (this.topEl) this.topEl.textContent = topLabel;
  }

  resetDemo() {
    this.cards = createStandardDeck();
    shuffleInPlace(this.cards);
    this.drag = null;
    this.demoPhase = 'deal';
    this.demoTimer = 0.25;
    this.demoStep = 0;
    this.demoCards = [];
    this.cards.forEach((c, i) => {
      c.tx = 400 + (Math.random() - 0.5) * 1.4;
      c.ty = 665 + (Math.random() - 0.5) * 1.4 - i * 0.16;
      c.tAngle = (Math.random() - 0.5) * 0.03;
      c.x = c.tx;
      c.y = c.ty;
      c.angle = c.tAngle;
      c.faceUp = false;
      c.flipping = false;
    });
  }

  drawDemo(dt) {
    this.demoTimer -= dt;
    if (this.demoTimer <= 0) {
      if (this.demoPhase === 'deal') {
        const count = 5;
        if (this.demoStep < count) {
          const card = this.cards[this.cards.length - 1 - this.demoStep];
          if (card) {
            this.moveCardsToTop([card]);
            this.demoCards.push(card);
            const t = this.demoStep / (count - 1);
            card.tx = 188 + this.demoStep * 106;
            card.ty = 138 + Math.abs(t - 0.5) * 48;
            card.tAngle = -0.18 + t * 0.36;
          }
          this.demoStep += 1;
          this.demoTimer = 0.38;
        } else {
          this.demoPhase = 'flip';
          this.demoStep = 0;
          this.demoTimer = 0.32;
        }
      } else if (this.demoPhase === 'flip') {
        if (this.demoStep < this.demoCards.length) {
          const card = this.demoCards[this.demoStep];
          this.moveCardsToTop([card]);
          this.flipCard(card, true);
          this.demoStep += 1;
          this.demoTimer = 0.42;
        } else {
          this.demoPhase = 'hold';
          this.demoTimer = 2.0;
        }
      } else if (this.demoPhase === 'hold') {
        for (const c of this.demoCards) {
          this.flipCard(c, false);
        }
        this.demoCards.forEach((c, i) => {
          c.tx = 400 + (Math.random() - 0.5) * 1.4;
          c.ty = 665 + (Math.random() - 0.5) * 1.4 - (this.cards.length - 1 - i) * 0.16;
          c.tAngle = (Math.random() - 0.5) * 0.03;
        });
        this.demoPhase = 'reset';
        this.demoTimer = 1.0;
      } else {
        this.resetDemo();
      }
    }

    this.updateCardAnimations(dt);
    this.renderBoard(false);
  }

  drawPlay(dt, time, fingers) {
    this.simTime += dt;
    this.handleInput(dt, fingers);
    this.updateCardAnimations(dt);
    this.updateHud();
    this.renderBoard(true);
  }

  renderBoard(showButtons) {
    const { ctx, width, height, palette: p } = this.fw;

    // Felt table background with subtle radial highlight
    ctx.fillStyle = p.bg;
    ctx.fillRect(0, 0, width, height);
    if (typeof ctx.createRadialGradient === 'function') {
      const grad = ctx.createRadialGradient(400, 380, 40, 400, 400, 520);
      grad.addColorStop(0, p.surface);
      grad.addColorStop(1, p.bg);
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, width, height);
    }

    // Subtle table oval border line
    ctx.save();
    roundRect(ctx, 28, 28, width - 56, height - (showButtons ? 104 : 56), 44);
    ctx.lineWidth = 2;
    ctx.strokeStyle = p.rgba('bright', 0.14);
    ctx.stroke();
    ctx.restore();

    // Draw cards in z-order
    const dragIds = new Set(this.drag ? this.drag.cards.map((c) => c.id) : []);
    for (let i = 0; i < this.cards.length; i++) {
      const c = this.cards[i];
      let flipScaleX = 1;
      let flipPop = 1;
      if (c.flipping) {
        const fp = Math.min(1, c.flipTime / FLIP_DUR);
        flipScaleX = Math.max(0.03, Math.abs(Math.cos(fp * Math.PI)));
        flipPop = 1 + 0.08 * Math.sin(fp * Math.PI);
      }

      const scale = (1 + c.lift * 0.07) * flipPop;
      const isDragged = dragIds.has(c.id);
      const showShadow = isDragged || i === 0 || (i > 0 && Math.hypot(c.x - this.cards[i - 1].x, c.y - this.cards[i - 1].y) > 10);

      ctx.save();
      ctx.translate(c.x, c.y);
      ctx.rotate(c.angle);

      if (showShadow) {
        const shOffset = 2 + c.lift * 9;
        ctx.save();
        ctx.scale(flipScaleX * scale, scale);
        roundRect(ctx, -CARD_W / 2 + shOffset * 0.35, -CARD_H / 2 + shOffset, CARD_W, CARD_H, CARD_R);
        ctx.fillStyle = isDragged ? 'rgba(0, 0, 0, 0.32)' : 'rgba(0, 0, 0, 0.22)';
        ctx.fill();
        ctx.restore();
      }

      ctx.scale(flipScaleX * scale, scale);
      if (c.faceUp) {
        drawCardFace(ctx, c, p);
      } else {
        drawCardBack(ctx, p);
      }
      ctx.restore();
    }

    if (showButtons) {
      // Compact bottom controls
      for (const b of this.buttons) {
        roundRect(ctx, b.x, b.y, b.w, b.h, 12);
        ctx.fillStyle = p.header;
        ctx.fill();
        ctx.lineWidth = 2;
        ctx.strokeStyle = p.rgba('bright', 0.26);
        ctx.stroke();

        ctx.fillStyle = p.bright;
        ctx.font = '700 16px system-ui, -apple-system, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(b.label, b.x + b.w / 2, b.y + b.h / 2 + 1);
      }

      // Subtle hint text above buttons when deck is untouched
      if (this.simTime < 12 && !this.drag) {
        ctx.fillStyle = p.rgba('bright', 0.55);
        ctx.font = '600 14px system-ui, -apple-system, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('Drag to deal  ·  Double-tap to flip  ·  Hold or 2-finger tap to cut', 400, 706);
      }
    }
  }
}

export const APP_OPTIONS = {
  title: 'Cards',
  backUrl: '../',
  paletteKey: 'cards',
};
