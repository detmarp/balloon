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

function makeCardEl(card, faceUp) {
  const el = document.createElement('div');
  el.style.cssText = [
    'width:calc(88 * var(--u))',
    'height:calc(124 * var(--u))',
    'border-radius:calc(10 * var(--u))',
    'box-sizing:border-box',
    'display:flex',
    'flex-direction:column',
    'align-items:center',
    'justify-content:center',
    'font-weight:700',
    'box-shadow:0 calc(3 * var(--u)) calc(8 * var(--u)) rgba(0,0,0,0.35)',
  ].join(';');

  if (faceUp && card) {
    el.style.background = '#fefce8';
    el.style.border = 'calc(3 * var(--u)) solid #ca8a04';
    el.style.color = '#1e293b';
    const rankEl = document.createElement('div');
    rankEl.textContent = String(card.rank);
    rankEl.style.cssText = 'font-size:calc(36 * var(--u));line-height:1;';
    const suitEl = document.createElement('div');
    suitEl.textContent = card.suit;
    suitEl.style.cssText = 'font-size:calc(15 * var(--u));text-transform:capitalize;margin-top:calc(6 * var(--u));';
    el.append(rankEl, suitEl);
  } else {
    el.style.background = 'linear-gradient(145deg, #991b1b, #7f1d1d)';
    el.style.border = 'calc(3 * var(--u)) solid #fde68a';
    el.style.color = '#fef3c7';
    el.textContent = '★';
    el.style.fontSize = 'calc(28 * var(--u))';
  }
  return el;
}

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

export class GameScene {
  constructor(ctx) {
    this.ctx = ctx;
    this._destroyed = false;
    this._busy = false;
    this.savedCurrent = loadCurrentGame(ctx.pulsar);
    this.game = this.savedCurrent ? new LoveLetterGame(this.savedCurrent) : null;

    this.stage = createStage(ctx, {
      fill: '#475569',
      border: '#94a3b8',
      label: '',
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

    this.playAreas = new Map();
    this.seatCenters = new Map();

    if (this.game) {
      const count = this.game.setup.players;
      this.avatars = (this.savedCurrent && Array.isArray(this.savedCurrent.avatars))
        ? this.savedCurrent.avatars
        : Array.from({ length: count }, (_, i) => i);

      const seats = getSeatLayouts(count);
      const avatarSize = 68;
      const pad = 12;

      for (const seat of seats) {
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
          'display:flex',
          'align-items:center',
          'justify-content:center',
          'gap:calc(8 * var(--u))',
          'box-sizing:border-box',
        ].join(';');

        this.playAreas.set(seat.id, playArea);

        // Compute logical center of playArea for card flight animations
        const innerX = isRight ? seat.x + pad : seat.x + pad + avatarSize + 12;
        const innerW = seat.w - (pad * 2 + avatarSize + 12);
        const innerY = seat.y + pad + 34;
        const innerH = seat.h - (pad * 2 + 34);
        this.seatCenters.set(seat.id, { x: innerX + innerW / 2, y: innerY + innerH / 2 });

        rect.append(tag, playArea, avatarEl);

        if (this.game.core.turnIndex === seat.id) {
          rect.style.borderColor = '#fde047';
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
          ].join(';');
          rect.appendChild(marker);
        }

        // Render any already-dealt cards on restore
        const held = this.game.deck.cardsByOwner(`player${seat.id}`);
        for (const c of held) {
          playArea.appendChild(makeCardEl(c, seat.id === 0));
        }

        table.appendChild(rect);
      }

      // Deck in middle row
      const deckEl = document.createElement('div');
      deckEl.style.cssText = [
        'position:absolute',
        `left:calc(${DECK_CX - DECK_W / 2} * var(--u))`,
        `top:calc(${DECK_CY - DECK_H / 2} * var(--u))`,
        `width:calc(${DECK_W} * var(--u))`,
        `height:calc(${DECK_H} * var(--u))`,
        'border-radius:calc(12 * var(--u))',
        'background:linear-gradient(145deg, #991b1b, #7f1d1d)',
        'border:calc(3 * var(--u)) solid #fde68a',
        'box-shadow:calc(5 * var(--u)) calc(6 * var(--u)) 0 rgba(15,23,42,0.45)',
        'display:flex',
        'flex-direction:column',
        'align-items:center',
        'justify-content:center',
        'color:#fef3c7',
        'box-sizing:border-box',
        'z-index:2',
      ].join(';');

      const deckTitle = document.createElement('div');
      deckTitle.textContent = 'DECK';
      deckTitle.style.cssText = 'font-size:calc(17 * var(--u));letter-spacing:0.12em;opacity:0.85;';

      const deckNum = document.createElement('div');
      deckNum.textContent = String(this.game.deck.cardsByOwner('deck').length);
      deckNum.style.cssText = 'font-size:calc(42 * var(--u));font-weight:700;line-height:1.1;';
      this.deckNum = deckNum;

      deckEl.append(deckTitle, deckNum);

      if (this.game.core.phase === 'ready') {
        const dealBtn = document.createElement('button');
        dealBtn.type = 'button';
        dealBtn.textContent = 'Deal';
        dealBtn.className = 'll-deck-btn ll-choice';
        dealBtn.addEventListener('click', () => {
          this._runDeal(dealBtn);
        });
        deckEl.appendChild(dealBtn);
      }

      table.appendChild(deckEl);
    }

    this.stage.overlay.appendChild(table);
  }

  _animateShuffleCard(stepIndex) {
    const flyer = makeCardEl(null, false);
    const dir = stepIndex % 2 === 0 ? 1 : -1;
    const dist = 70 + (stepIndex % 3) * 18;
    flyer.style.position = 'absolute';
    flyer.style.width = `calc(${DECK_W - 8} * var(--u))`;
    flyer.style.height = `calc(${DECK_H - 8} * var(--u))`;
    flyer.style.left = `calc(${DECK_CX - (DECK_W - 8) / 2} * var(--u))`;
    flyer.style.top = `calc(${DECK_CY - (DECK_H - 8) / 2} * var(--u))`;
    flyer.style.zIndex = '4';
    flyer.style.transition = 'transform 140ms ease-out';
    this.table.appendChild(flyer);

    requestAnimationFrame(() => {
      if (this._destroyed) return;
      flyer.style.transform = `translateX(calc(${dir * dist} * var(--u))) rotate(${dir * 8}deg)`;
      setTimeout(() => {
        if (this._destroyed) return;
        flyer.style.transition = 'transform 140ms ease-in';
        flyer.style.transform = 'translateX(0px) rotate(0deg)';
        setTimeout(() => flyer.remove(), 160);
      }, 145);
    });
  }

  _animateDealCard(action) {
    const target = this.seatCenters.get(action.playerIndex);
    const playArea = this.playAreas.get(action.playerIndex);
    if (!target || !playArea) return Promise.resolve();

    const card = this.game.deck.getCard(action.cardIndex);
    const faceUp = action.playerIndex === 0;
    const flyer = makeCardEl(card, faceUp);
    flyer.style.position = 'absolute';
    flyer.style.left = `calc(${DECK_CX - 44} * var(--u))`;
    flyer.style.top = `calc(${DECK_CY - 62} * var(--u))`;
    flyer.style.zIndex = '6';
    flyer.style.transition = 'transform 260ms ease-out';
    this.table.appendChild(flyer);

    const dx = target.x - DECK_CX;
    const dy = target.y - DECK_CY;

    return new Promise((resolve) => {
      requestAnimationFrame(() => {
        if (this._destroyed) {
          flyer.remove();
          resolve();
          return;
        }
        flyer.style.transform = `translate(calc(${dx} * var(--u)), calc(${dy} * var(--u)))`;
        setTimeout(() => {
          flyer.remove();
          if (!this._destroyed) {
            playArea.appendChild(makeCardEl(card, faceUp));
          }
          resolve();
        }, 280);
      });
    });
  }

  async _runDeal(dealBtn) {
    if (this._busy || !this.game || this.game.core.phase !== 'ready') return;
    this._busy = true;
    dealBtn.classList.add('ll-choice--selected');
    dealBtn.remove();

    const gen = this.game.command({ type: 'deal' });
    let shuffleStep = 0;

    for (const action of gen) {
      if (this._destroyed) return;
      if (action.type === 'shuffle_card') {
        this._animateShuffleCard(shuffleStep++);
        await sleep(55);
      } else if (action.type === 'shuffle_done') {
        await sleep(240);
      } else if (action.type === 'deal_card') {
        if (this.deckNum) {
          this.deckNum.textContent = String(this.game.deck.cardsByOwner('deck').length);
        }
        await this._animateDealCard(action);
      }
    }

    // Save only after the generator is exhausted
    saveCurrentGame(this.ctx.pulsar, { ...this.game.toSaveBlob(), avatars: this.avatars });
    this._busy = false;
  }

  destroy() {
    this._destroyed = true;
    this.stage.destroy();
  }
}
