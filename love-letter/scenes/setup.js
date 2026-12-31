import { createStage } from './stage.js';
import { AVATAR_COUNT, getAvatarMeta, renderAvatarSvg } from '../avatars.js';
import { loadPreferences, savePreferences, saveCurrentGame } from '../preferences.js';
import { LoveLetterGame } from '../love-letter.js';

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

function pointInRect(px, py, r) {
  return px >= r.x && px <= r.x + r.w && py >= r.y && py <= r.y + r.h;
}

export class SetupScene {
  constructor(ctx) {
    this.ctx = ctx;
    this._destroyed = false;
    this._pressedId = null;
    this._avatarImages = new Map();

    const prefs = loadPreferences(ctx.pulsar);
    this.players = prefs.players;
    this.avatar = prefs.avatar;
    if (!prefs.hadSavedAvatar) {
      savePreferences(ctx.pulsar, { players: this.players, avatar: this.avatar });
    }

    // Layout in logical 800 x 1067 coordinates
    const pBtnW = 124;
    const pBtnH = 68;
    const pGap = 20;
    const pTotalW = 3 * pBtnW + 2 * pGap;
    const pStartX = (800 - pTotalW) / 2;
    const pY = 308;
    this._playerButtons = [2, 3, 4].map((count, i) => ({
      count,
      x: pStartX + i * (pBtnW + pGap),
      y: pY,
      w: pBtnW,
      h: pBtnH,
    }));

    const avSize = 132;
    const avGap = 18;
    const avTotalW = 4 * avSize + 3 * avGap;
    const avStartX = (800 - avTotalW) / 2;
    const avStartY = 478;
    this._avatarRects = Array.from({ length: AVATAR_COUNT }, (_, i) => {
      const col = i % 4;
      const row = Math.floor(i / 4);
      return {
        index: i,
        name: getAvatarMeta(i).name,
        x: avStartX + col * (avSize + avGap),
        y: avStartY + row * (avSize + avGap),
        w: avSize,
        h: avSize,
      };
    });

    const aBtnW = 240;
    const aBtnH = 74;
    const aGap = 28;
    const aTotalW = 2 * aBtnW + aGap;
    const aStartX = (800 - aTotalW) / 2;
    const aY = 824;
    this._actionButtons = [
      { id: 'back', label: 'Back', primary: false, x: aStartX, y: aY, w: aBtnW, h: aBtnH },
      { id: 'start', label: 'Start', primary: true, x: aStartX + aBtnW + aGap, y: aY, w: aBtnW, h: aBtnH },
    ];

    this.stage = createStage(ctx, {
      fill: '#115e59',
      border: '#5eead4',
      label: '',
      onDraw: (g) => this._draw(g),
    });

    this._preloadAvatars();

    const canvas = this.stage.canvas;
    this._onPointerDown = (e) => {
      const pt = this._toLogical(e.clientX, e.clientY);

      for (const pb of this._playerButtons) {
        if (pointInRect(pt.x, pt.y, pb)) {
          this.players = pb.count;
          savePreferences(ctx.pulsar, { players: this.players });
          this.stage.requestDraw();
          return;
        }
      }

      for (const av of this._avatarRects) {
        if (pointInRect(pt.x, pt.y, av)) {
          this.avatar = av.index;
          savePreferences(ctx.pulsar, { avatar: this.avatar });
          this.stage.requestDraw();
          return;
        }
      }

      const hitAction = this._actionButtons.find((b) => pointInRect(pt.x, pt.y, b));
      if (hitAction) {
        this._pressedId = hitAction.id;
        this.stage.requestDraw();
      }
    };

    this._onPointerUp = (e) => {
      if (!this._pressedId) return;
      const pt = this._toLogical(e.clientX, e.clientY);
      const hit = this._actionButtons.find((b) => b.id === this._pressedId && pointInRect(pt.x, pt.y, b));
      this._pressedId = null;
      this.stage.requestDraw();
      if (!hit) return;

      if (hit.id === 'back') {
        ctx.pulsar.goto('menu');
      } else if (hit.id === 'start') {
        const game = new LoveLetterGame({ players: this.players });
        const gameBlob = game.toSaveBlob();
        const avatars = [this.avatar];
        for (let i = 0; i < AVATAR_COUNT && avatars.length < this.players; i++) {
          if (i !== this.avatar) avatars.push(i);
        }
        saveCurrentGame(ctx.pulsar, { ...gameBlob, avatars });
        ctx.pulsar.goto('game');
      }
    };

    this._onPointerCancel = () => {
      if (this._pressedId) {
        this._pressedId = null;
        this.stage.requestDraw();
      }
    };

    canvas.addEventListener('pointerdown', this._onPointerDown);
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

  _draw(g) {
    // Heading
    g.save();
    g.fillStyle = '#f8fafc';
    g.font = '800 58px system-ui, -apple-system, sans-serif';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText('Setup', 400, 186);

    // Players section label
    g.fillStyle = 'rgba(248, 250, 252, 0.92)';
    g.font = '600 28px system-ui, -apple-system, sans-serif';
    g.fillText('Players', 400, 272);
    g.restore();

    // Players radio buttons (2 - 4)
    for (const pb of this._playerButtons) {
      const active = this.players === pb.count;
      g.save();
      roundRect(g, pb.x, pb.y, pb.w, pb.h, 14);
      g.fillStyle = active ? 'rgba(253, 224, 71, 0.24)' : 'rgba(15, 23, 42, 0.35)';
      g.fill();
      g.lineWidth = active ? 4 : 3;
      g.strokeStyle = active ? '#fde047' : 'rgba(255, 255, 255, 0.45)';
      g.stroke();

      // Radio circle
      const cx = pb.x + 36;
      const cy = pb.y + pb.h / 2;
      g.beginPath();
      g.arc(cx, cy, 12, 0, Math.PI * 2);
      g.fillStyle = '#ffffff';
      g.fill();
      if (active) {
        g.beginPath();
        g.arc(cx, cy, 6.5, 0, Math.PI * 2);
        g.fillStyle = '#2563eb';
        g.fill();
      }

      g.fillStyle = '#f8fafc';
      g.font = '700 30px system-ui, -apple-system, sans-serif';
      g.textAlign = 'left';
      g.textBaseline = 'middle';
      g.fillText(String(pb.count), pb.x + 62, cy + 1);
      g.restore();
    }

    // Avatar section label
    g.save();
    g.fillStyle = 'rgba(248, 250, 252, 0.92)';
    g.font = '600 28px system-ui, -apple-system, sans-serif';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText('Your Avatar', 400, 440);
    g.restore();

    // 4x2 Avatar grid
    for (const av of this._avatarRects) {
      const active = this.avatar === av.index;
      const pad = 6;
      const scale = active ? 1.05 : 1;
      const cx = av.x + av.w / 2;
      const cy = av.y + av.h / 2;

      g.save();
      g.translate(cx, cy);
      g.scale(scale, scale);

      roundRect(g, -av.w / 2, -av.h / 2, av.w, av.h, 18);
      g.fillStyle = active ? 'rgba(253, 224, 71, 0.28)' : 'rgba(15, 23, 42, 0.25)';
      g.fill();
      g.lineWidth = active ? 5 : 4;
      g.strokeStyle = active ? '#fde047' : 'rgba(255, 255, 255, 0.25)';
      g.stroke();

      const innerW = av.w - pad * 2;
      const innerH = av.h - pad * 2;
      g.save();
      roundRect(g, -innerW / 2, -innerH / 2, innerW, innerH, 13);
      g.clip();
      const img = this._avatarImages.get(av.index);
      if (img && img.complete && img.naturalWidth > 0) {
        g.drawImage(img, -innerW / 2, -innerH / 2, innerW, innerH);
      } else {
        g.fillStyle = '#334155';
        g.fillRect(-innerW / 2, -innerH / 2, innerW, innerH);
      }
      g.restore();

      g.restore();
    }

    // Back / Start buttons
    for (const b of this._actionButtons) {
      const pressed = this._pressedId === b.id;
      const dy = pressed ? 3 : 0;

      g.save();
      roundRect(g, b.x, b.y + dy, b.w, b.h, 14);
      if (b.primary) {
        g.fillStyle = pressed ? '#14532d' : 'rgba(20, 83, 45, 0.94)';
        g.fill();
        g.lineWidth = 4;
        g.strokeStyle = '#4ade80';
      } else {
        g.fillStyle = pressed ? '#cbd5e1' : 'rgba(248, 250, 252, 0.94)';
        g.fill();
        g.lineWidth = 3;
        g.strokeStyle = '#99f6e4';
      }
      g.stroke();

      g.fillStyle = b.primary ? '#f0fdf4' : '#0f172a';
      g.font = '700 30px system-ui, -apple-system, sans-serif';
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.fillText(b.label, b.x + b.w / 2, b.y + dy + b.h / 2 + 1);
      g.restore();
    }

    return false;
  }

  destroy() {
    this._destroyed = true;
    const canvas = this.stage.canvas;
    canvas.removeEventListener('pointerdown', this._onPointerDown);
    window.removeEventListener('pointerup', this._onPointerUp);
    window.removeEventListener('pointercancel', this._onPointerCancel);
    this.stage.destroy();
  }
}
