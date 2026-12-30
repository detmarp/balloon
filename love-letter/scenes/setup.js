import { createStage } from './stage.js';
import { AVATAR_COUNT, getAvatarMeta, renderAvatarSvg } from '../avatars.js';
import { loadPreferences, savePreferences, saveCurrentGame } from '../preferences.js';
import { LoveLetterGame } from '../love-letter.js';

export class SetupScene {
  constructor(ctx) {
    this.ctx = ctx;
    this.stage = createStage(ctx, {
      fill: '#115e59',
      border: '#5eead4',
      label: 'Setup (800 × 1067)',
    });

    const prefs = loadPreferences(ctx.pulsar);
    this.players = prefs.players;
    this.avatar = prefs.avatar;
    if (!prefs.hadSavedAvatar) {
      savePreferences(ctx.pulsar, { players: this.players, avatar: this.avatar });
    }

    const wrap = document.createElement('div');
    wrap.style.cssText = [
      'display:flex',
      'flex-direction:column',
      'align-items:center',
      'justify-content:center',
      'width:100%',
      'height:100%',
      'gap:calc(28 * var(--u))',
      'padding:calc(32 * var(--u))',
      'box-sizing:border-box',
      'pointer-events:none',
      'color:#f8fafc',
    ].join(';');

    const heading = document.createElement('h2');
    heading.textContent = 'Setup';
    heading.style.cssText = 'margin:0;font-size:calc(52 * var(--u));';

    // Players radio group (2 - 4)
    const playersSection = document.createElement('div');
    playersSection.style.cssText = 'display:flex;flex-direction:column;align-items:center;gap:calc(12 * var(--u));pointer-events:auto;';

    const playersLabel = document.createElement('div');
    playersLabel.textContent = 'Players';
    playersLabel.style.cssText = 'font-size:calc(26 * var(--u));opacity:0.9;';

    const radioRow = document.createElement('div');
    radioRow.style.cssText = 'display:flex;gap:calc(16 * var(--u));';

    this._playerLabels = new Map();
    for (const count of [2, 3, 4]) {
      const label = document.createElement('label');
      label.style.cssText = [
        'display:flex',
        'align-items:center',
        'justify-content:center',
        'gap:calc(8 * var(--u))',
        'min-width:calc(110 * var(--u))',
        'padding:calc(14 * var(--u)) calc(20 * var(--u))',
        'font-size:calc(28 * var(--u))',
        'border-radius:calc(12 * var(--u))',
        'cursor:pointer',
        'user-select:none',
        'border:calc(3 * var(--u)) solid rgba(255,255,255,0.45)',
        'background:rgba(15,23,42,0.35)',
        'box-sizing:border-box',
      ].join(';');

      const input = document.createElement('input');
      input.type = 'radio';
      input.name = 'll-players';
      input.value = String(count);
      input.checked = this.players === count;
      input.style.cssText = 'width:calc(22 * var(--u));height:calc(22 * var(--u));margin:0;cursor:pointer;';
      input.addEventListener('change', () => {
        if (!input.checked) return;
        this.players = count;
        savePreferences(ctx.pulsar, { players: this.players });
        this._syncPlayerStyles();
      });

      const text = document.createElement('span');
      text.textContent = String(count);

      label.append(input, text);
      radioRow.appendChild(label);
      this._playerLabels.set(count, label);
    }

    playersSection.append(playersLabel, radioRow);

    // Avatar picker (8 cartoon faces in 4x2 grid)
    const avatarSection = document.createElement('div');
    avatarSection.style.cssText = 'display:flex;flex-direction:column;align-items:center;gap:calc(14 * var(--u));pointer-events:auto;';

    const avatarLabel = document.createElement('div');
    avatarLabel.textContent = 'Your Avatar';
    avatarLabel.style.cssText = 'font-size:calc(26 * var(--u));opacity:0.9;';

    const grid = document.createElement('div');
    grid.style.cssText = 'display:grid;grid-template-columns:repeat(4, calc(132 * var(--u)));gap:calc(16 * var(--u));';

    this._avatarButtons = new Map();
    for (let i = 0; i < AVATAR_COUNT; i++) {
      const meta = getAvatarMeta(i);
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.title = meta.name;
      btn.setAttribute('aria-label', meta.name);
      btn.innerHTML = renderAvatarSvg(i);
      btn.style.cssText = [
        'width:calc(132 * var(--u))',
        'height:calc(132 * var(--u))',
        'padding:calc(6 * var(--u))',
        'border-radius:calc(18 * var(--u))',
        'border:calc(5 * var(--u)) solid transparent',
        'background:rgba(15,23,42,0.25)',
        'cursor:pointer',
        'box-sizing:border-box',
        'transition:transform 0.1s ease',
      ].join(';');
      btn.addEventListener('click', () => {
        this.avatar = i;
        savePreferences(ctx.pulsar, { avatar: this.avatar });
        this._syncAvatarStyles();
      });
      grid.appendChild(btn);
      this._avatarButtons.set(i, btn);
    }

    avatarSection.append(avatarLabel, grid);

    // Action buttons
    const btnRow = document.createElement('div');
    btnRow.style.cssText = 'display:flex;gap:calc(20 * var(--u));margin-top:calc(8 * var(--u));pointer-events:auto;';

    const makeBtn = (label, onClick) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.textContent = label;
      btn.style.cssText = 'min-width:calc(220 * var(--u));padding:calc(18 * var(--u)) calc(32 * var(--u));font-size:calc(28 * var(--u));cursor:pointer;';
      btn.addEventListener('click', onClick);
      return btn;
    };

    const backBtn = makeBtn('Back', () => ctx.pulsar.goto('menu'));
    const startBtn = makeBtn('Start', () => {
      const game = new LoveLetterGame({ players: this.players });
      const gameBlob = game.toSaveBlob();
      const avatars = [this.avatar];
      for (let i = 0; i < AVATAR_COUNT && avatars.length < this.players; i++) {
        if (i !== this.avatar) avatars.push(i);
      }
      saveCurrentGame(ctx.pulsar, { ...gameBlob, avatars });
      ctx.pulsar.goto('game');
    });
    btnRow.append(backBtn, startBtn);

    wrap.append(heading, playersSection, avatarSection, btnRow);
    this.stage.overlay.appendChild(wrap);

    this._syncPlayerStyles();
    this._syncAvatarStyles();
  }

  _syncPlayerStyles() {
    for (const [count, label] of this._playerLabels.entries()) {
      const active = count === this.players;
      label.style.borderColor = active ? '#fde047' : 'rgba(255,255,255,0.45)';
      label.style.background = active ? 'rgba(253,224,71,0.22)' : 'rgba(15,23,42,0.35)';
    }
  }

  _syncAvatarStyles() {
    for (const [id, btn] of this._avatarButtons.entries()) {
      const active = id === this.avatar;
      btn.style.borderColor = active ? '#fde047' : 'rgba(255,255,255,0.25)';
      btn.style.background = active ? 'rgba(253,224,71,0.28)' : 'rgba(15,23,42,0.25)';
      btn.style.transform = active ? 'scale(1.06)' : 'scale(1)';
    }
  }

  destroy() {
    this.stage.destroy();
  }
}
