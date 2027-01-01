import { createStage } from './stage.js';
import { AVATAR_COUNT, getAvatarMeta, renderAvatarSvg } from '../avatars.js';
import { loadPreferences, savePreferences, saveCurrentGame } from '../preferences.js';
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
    if (!prefs.hadSavedAvatar) {
      savePreferences(ctx.pulsar, { players: this.players, avatar: this.avatar });
    }

    // Layout in logical 800 x 1067 coordinates
    const pBtnW = 136;
    const pBtnH = 72;
    const pGap = 24;
    const pTotalW = 3 * pBtnW + 2 * pGap;
    const pStartX = (800 - pTotalW) / 2;
    const pY = 236;
    this._playerButtons = [2, 3, 4].map((count, i) => ({
      id: `p${count}`,
      count,
      x: pStartX + i * (pBtnW + pGap),
      y: pY,
      w: pBtnW,
      h: pBtnH,
    }));

    const avSize = 132;
    const avGap = 22;
    const avTotalW = 4 * avSize + 3 * avGap;
    const avStartX = (800 - avTotalW) / 2;
    const avStartY = 446;
    this._surfaceRect = {
      x: avStartX - 32,
      y: avStartY - 32,
      w: avTotalW + 64,
      h: avSize * 2 + avGap + 64,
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

    const aBtnW = 240;
    const aBtnH = 78;
    const aGap = 28;
    const aTotalW = 2 * aBtnW + aGap;
    const aStartX = (800 - aTotalW) / 2;
    const aY = 842;
    this._actionButtons = [
      { id: 'back', label: 'Back', variant: 'secondary', x: aStartX, y: aY, w: aBtnW, h: aBtnH },
      { id: 'start', label: 'Start', variant: 'primary', x: aStartX + aBtnW + aGap, y: aY, w: aBtnW, h: aBtnH },
    ];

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

      if (activated === 'headerBack' || activated === 'back') {
        ctx.pulsar.goto('menu');
        return;
      }
      if (activated === 'start') {
        const game = new LoveLetterGame({ players: this.players });
        const gameBlob = game.toSaveBlob();
        const avatars = [this.avatar];
        for (let i = 0; i < AVATAR_COUNT && avatars.length < this.players; i++) {
          if (i !== this.avatar) avatars.push(i);
        }
        saveCurrentGame(ctx.pulsar, { ...gameBlob, avatars });
        ctx.pulsar.goto('game');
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
      const svg = renderAvatarSvg(i);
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

    // Players section
    mood.drawLabel(g, 400, 206, 'Players', { align: 'center', size: 16 });
    for (const pb of this._playerButtons) {
      const active = this.players === pb.count;
      targets[pb.id] = { x: pb.x, y: pb.y, w: pb.w, h: pb.h };
      mood.drawHighlightRect(g, pb.x, pb.y, pb.w, pb.h, {
        style: active ? 'toggle-selected' : 'toggle-choice',
        label: String(pb.count),
        subdued: true,
        touchState: this._input.getState(pb.id),
        flourish: mood.flourish,
        now,
      });
    }

    // Avatar section
    mood.drawLabel(g, 400, 396, 'Your Avatar', { align: 'center', size: 16 });
    const sr = this._surfaceRect;
    mood.drawPlaySurface(g, sr.x, sr.y, sr.w, sr.h);

    for (const av of this._avatarRects) {
      const active = this.avatar === av.index;
      targets[av.id] = { x: av.x, y: av.y, w: av.w, h: av.h };

      mood.drawHighlightRect(g, av.x, av.y, av.w, av.h, {
        style: active ? 'toggle-selected' : 'toggle-choice',
        subdued: true,
        touchState: this._input.getState(av.id),
        flourish: active ? false : mood.flourish,
        radius: 18,
        now,
      });

      const pad = 6;
      const innerW = av.w - pad * 2;
      const innerH = av.h - pad * 2;
      g.save();
      mood.roundRect(g, av.x + pad, av.y + pad, innerW, innerH, 13);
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
        mood.drawStarburstPair(g, av.x + av.w - 16, av.y + 20, 8.5, {
          color: p.highlight,
          now,
          dance: true,
          dx: -10,
          dy: -8,
        });
      }
    }

    // Back / Start buttons
    for (const b of this._actionButtons) {
      targets[b.id] = { x: b.x, y: b.y, w: b.w, h: b.h };
      mood.drawLargeButton(g, b.x, b.y, b.w, b.h, {
        label: b.label,
        variant: b.variant,
        touchState: this._input.getState(b.id),
      });
    }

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
