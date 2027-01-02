import { createStage } from './stage.js';
import { AVATAR_COUNT, getAvatarMeta, nextAvatarStyle, renderAvatarSvg } from '../avatars.js';
import { drawDeckBack, nextDeckStyle } from '../decks.js';
import { loadPreferences, savePreferences, saveCurrentGame, loadStats, formatRecord } from '../preferences.js';
import { LoveLetterGame } from '../love-letter.js';
import { MoodA } from '../mood-a.js';

export class SetupScene {
  constructor(ctx) {
    this.ctx = ctx;
    this._destroyed = false;
    this._avatarImages = new Map();
    this.mood = (ctx.pulsar && ctx.pulsar.mood) || new MoodA();
    this._input = this.mood.createInput();

    const prefs = loadPreferences(ctx.pulsar);
    this.players = prefs.players;
    this.avatar = prefs.avatar;
    this.avatarStyle = prefs.avatarStyle;
    this.deckStyle = prefs.deckStyle;
    this.stats = loadStats(ctx.pulsar);
    if (!prefs.hadSavedAvatar) {
      savePreferences(ctx.pulsar, { players: this.players, avatar: this.avatar });
    }

    // Bigger 2 / 3 / 4 player boxes with individual record underneath
    const pBtnW = 196;
    const pBtnH = 128;
    const pGap = 24;
    const pTotalW = 3 * pBtnW + 2 * pGap;
    const pStartX = (800 - pTotalW) / 2;
    const pY = 192;
    this._playerButtons = [2, 3, 4].map((count, i) => ({
      id: `p${count}`,
      count,
      x: pStartX + i * (pBtnW + pGap),
      y: pY,
      w: pBtnW,
      h: pBtnH,
    }));

    // Avatars squeezed left to make room for the Deck preview on the right
    const avSize = 104;
    const avGap = 14;
    const avTotalW = 4 * avSize + 3 * avGap; // 458
    const avPadX = 20;
    const avPadY = 20;
    const surfaceX = 28;
    const surfaceY = 456;
    const avStartX = surfaceX + avPadX;
    const avStartY = surfaceY + avPadY;
    this._surfaceRect = {
      x: surfaceX,
      y: surfaceY,
      w: avTotalW + avPadX * 2, // 498
      h: avSize * 2 + avGap + avPadY * 2, // 262
    };
    this._deckRect = {
      x: this._surfaceRect.x + this._surfaceRect.w + 24, // 550
      y: surfaceY,
      w: 800 - 28 - (this._surfaceRect.x + this._surfaceRect.w + 24), // 222
      h: this._surfaceRect.h, // 262
    };
    this._avatarRects = Array.from({ length: AVATAR_COUNT }, (_, i) => {
      const col = i % 4;
      const row = Math.floor(i / 4);
      return {
        id: `av${i}`,
        index: i,
        name: getAvatarMeta(i).name,
        x: avStartX + col * (avSize + avGap),
        y: avStartY + row * (avSize + avGap),
        w: avSize,
        h: avSize,
      };
    });

    // Single big centered Play button at the bottom (no duplicate Back button)
    const playW = 380;
    const playH = 94;
    this._playButton = {
      id: 'start',
      label: 'Play',
      x: (800 - playW) / 2,
      y: 838,
      w: playW,
      h: playH,
    };

    const bg = this.mood.palette.bg;
    this.stage = createStage(ctx, {
      fill: bg,
      border: bg,
      label: '',
      onDraw: (g, now) => this._draw(g, now),
    });

    if (document.fonts && document.fonts.ready) {
      document.fonts.ready.then(() => {
        if (!this._destroyed) this.stage.requestDraw();
      });
    }

    this._preloadAvatars();

    const canvas = this.stage.canvas;
    this._onPointerDown = (e) => {
      const pt = this._toLogical(e.clientX, e.clientY);
      if (this._input.onDown(pt.x, pt.y, e.pointerId)) {
        this.stage.requestDraw();
      }
    };

    this._onPointerMove = (e) => {
      const pt = this._toLogical(e.clientX, e.clientY);
      if (this._input.onMove(pt.x, pt.y, e.pointerId)) {
        this.stage.requestDraw();
      }
    };

    this._onPointerUp = (e) => {
      const pt = this._toLogical(e.clientX, e.clientY);
      const { changed, activated } = this._input.onUp(pt.x, pt.y, e.pointerId);
      if (!changed) return;

      if (activated === 'headerBack') {
        ctx.pulsar.goto('menu');
        return;
      }
      if (activated === 'start') {
        const currentPrefs = loadPreferences(ctx.pulsar);
        const game = new LoveLetterGame({
          players: this.players,
          endGameAtOne: Boolean(currentPrefs.endGameAtOne),
        });
        const gameBlob = game.toSaveBlob();
        const avatars = [this.avatar];
        for (let i = 0; i < AVATAR_COUNT && avatars.length < this.players; i++) {
          if (i !== this.avatar) avatars.push(i);
        }
        saveCurrentGame(ctx.pulsar, {
          ...gameBlob,
          avatars,
          manualOpponents: Boolean(currentPrefs.manualOpponents),
        });
        ctx.pulsar.goto('game');
        return;
      }
      if (activated === 'avatarStyle') {
        this.avatarStyle = nextAvatarStyle(this.avatarStyle);
        savePreferences(ctx.pulsar, { avatarStyle: this.avatarStyle });
        this._preloadAvatars();
        this.stage.requestDraw();
        return;
      }
      if (activated === 'deckStyle') {
        this.deckStyle = nextDeckStyle(this.deckStyle);
        savePreferences(ctx.pulsar, { deckStyle: this.deckStyle });
        this.stage.requestDraw();
        return;
      }
      if (activated && activated.startsWith('p')) {
        const count = Number(activated.slice(1));
        if (count >= 2 && count <= 4) {
          this.players = count;
          savePreferences(ctx.pulsar, { players: this.players });
        }
      } else if (activated && activated.startsWith('av')) {
        const idx = Number(activated.slice(2));
        if (idx >= 0 && idx < AVATAR_COUNT) {
          this.avatar = idx;
          savePreferences(ctx.pulsar, { avatar: this.avatar });
        }
      }
      this.stage.requestDraw();
    };

    this._onPointerCancel = (e) => {
      if (this._input.onCancel(e.pointerId)) {
        this.stage.requestDraw();
      }
    };

    canvas.addEventListener('pointerdown', this._onPointerDown);
    window.addEventListener('pointermove', this._onPointerMove);
    window.addEventListener('pointerup', this._onPointerUp);
    window.addEventListener('pointercancel', this._onPointerCancel);
    this.stage.requestDraw();
  }

  _preloadAvatars() {
    for (let i = 0; i < AVATAR_COUNT; i++) {
      const svg = renderAvatarSvg(i, this.avatarStyle);
      const img = new Image();
      img.onload = () => {
        if (!this._destroyed) this.stage.requestDraw();
      };
      img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
      this._avatarImages.set(i, img);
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

  _draw(g, now = 0) {
    const mood = this.mood;
    const p = mood.palette;
    const targets = {};

    const { backRect } = mood.drawHeaderBar(g, 0, 0, 800, 78, {
      title: 'Setup',
      backState: this._input.getState('headerBack'),
      showBack: true,
      showMenu: false,
    });
    targets.headerBack = backRect;

    // Players section with bigger boxes + individual record inside each box
    mood.drawLabel(g, 400, 168, 'Players', { align: 'center', size: 16 });
    for (const pb of this._playerButtons) {
      const active = this.players === pb.count;
      targets[pb.id] = { x: pb.x, y: pb.y, w: pb.w, h: pb.h };
      mood.drawHighlightRect(g, pb.x, pb.y, pb.w, pb.h, {
        style: active ? 'toggle-selected' : 'toggle-choice',
        label: '',
        subdued: true,
        touchState: this._input.getState(pb.id),
        flourish: active ? false : mood.flourish,
        now,
      });

      const cx = pb.x + pb.w / 2;
      g.save();
      g.fillStyle = p.dark;
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.font = `700 62px ${p.fontDisplay}`;
      g.fillText(String(pb.count), cx, pb.y + 52);

      const recText = formatRecord(this.stats.byPlayers[pb.count]);
      g.font = `700 22px ${p.fontBody}`;
      g.fillStyle = p.border;
      g.fillText(recText, cx, pb.y + 102);
      g.restore();

      if (active && mood.flourish) {
        mood.drawStarburstPair(g, pb.x + pb.w - 18, pb.y + 22, 8.5, {
          color: p.highlight,
          now,
          dance: true,
          dx: -10,
          dy: -8,
        });
      }
    }

    // Avatar section (left) with left-aligned Avatars cycle button
    const sr = this._surfaceRect;
    const avBtn = { x: sr.x, y: 400, w: 128, h: 44 };
    targets.avatarStyle = avBtn;
    mood.drawLargeButton(g, avBtn.x, avBtn.y, avBtn.w, avBtn.h, {
      label: 'Avatars',
      variant: 'secondary',
      flourish: false,
      fontSize: 20,
      touchState: this._input.getState('avatarStyle'),
    });
    mood.drawPlaySurface(g, sr.x, sr.y, sr.w, sr.h);

    for (const av of this._avatarRects) {
      const active = this.avatar === av.index;
      targets[av.id] = { x: av.x, y: av.y, w: av.w, h: av.h };

      mood.drawHighlightRect(g, av.x, av.y, av.w, av.h, {
        style: active ? 'toggle-selected' : 'toggle-choice',
        subdued: true,
        touchState: this._input.getState(av.id),
        flourish: active ? false : mood.flourish,
        radius: 16,
        now,
      });

      const pad = 5;
      const innerW = av.w - pad * 2;
      const innerH = av.h - pad * 2;
      g.save();
      mood.roundRect(g, av.x + pad, av.y + pad, innerW, innerH, 12);
      g.clip();
      const img = this._avatarImages.get(av.index);
      if (img && img.complete && img.naturalWidth > 0) {
        g.drawImage(img, av.x + pad, av.y + pad, innerW, innerH);
      } else {
        g.fillStyle = p.surface;
        g.fillRect(av.x + pad, av.y + pad, innerW, innerH);
      }
      g.restore();

      if (active && mood.flourish) {
        mood.drawStarburstPair(g, av.x + av.w - 14, av.y + 18, 7.5, {
          color: p.highlight,
          now,
          dance: true,
          dx: -9,
          dy: -7,
        });
      }
    }

    // Deck preview section (right) with right-aligned Deck cycle button
    const dr = this._deckRect;
    const deckBtn = { x: dr.x + dr.w - 118, y: 400, w: 118, h: 44 };
    targets.deckStyle = deckBtn;
    mood.drawLargeButton(g, deckBtn.x, deckBtn.y, deckBtn.w, deckBtn.h, {
      label: 'Deck',
      variant: 'secondary',
      flourish: false,
      fontSize: 20,
      touchState: this._input.getState('deckStyle'),
    });
    mood.drawPlaySurface(g, dr.x, dr.y, dr.w, dr.h);

    const cardW = 112;
    const cardH = 158;
    const dcx = dr.x + dr.w / 2 - 4;
    const dcy = dr.y + dr.h / 2 - 4;
    for (let i = 2; i >= 0; i--) {
      g.save();
      g.translate(dcx + i * 4, dcy + i * 4);
      g.shadowColor = i === 2 ? 'rgba(15, 23, 42, 0.4)' : 'transparent';
      g.shadowBlur = 10;
      g.shadowOffsetX = 4;
      g.shadowOffsetY = 6;
      drawDeckBack(g, cardW, cardH, { style: this.deckStyle });
      g.restore();
    }

    // Single large centered Play button at bottom
    const pb = this._playButton;
    targets[pb.id] = { x: pb.x, y: pb.y, w: pb.w, h: pb.h };
    mood.drawLargeButton(g, pb.x, pb.y, pb.w, pb.h, {
      label: pb.label,
      variant: 'primary',
      fontSize: 42,
      touchState: this._input.getState(pb.id),
    });

    this._input.setTargets(targets);
    return true;
  }

  destroy() {
    this._destroyed = true;
    const canvas = this.stage.canvas;
    canvas.removeEventListener('pointerdown', this._onPointerDown);
    window.removeEventListener('pointermove', this._onPointerMove);
    window.removeEventListener('pointerup', this._onPointerUp);
    window.removeEventListener('pointercancel', this._onPointerCancel);
    this.stage.destroy();
  }
}
