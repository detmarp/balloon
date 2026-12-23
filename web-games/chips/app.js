import { roundRect } from '../core/ui.js';
import {
  CHIP_R,
  STACK_STEP_Y,
  ChipTable,
  formatChipValue,
  sumChips,
  sortChipsLargestFirst,
  drawChip,
} from '../shared/chips.js';
import { CanvasButtonGroup } from '../shared/buttons.js';

const TRAY_Y = 636;

export class ChipsApp {
  constructor(fw) {
    this.fw = fw;
    this.table = new ChipTable({
      chipR: CHIP_R,
      stackStepY: STACK_STEP_Y,
      trayX: (i) => 76 + i * 108,
      trayY: TRAY_Y,
      minX: CHIP_R + 14,
      maxX: 800 - CHIP_R - 14,
      minY: CHIP_R + 28,
      maxY: 690 - CHIP_R,
    });
    this.flying = []; // Demo animated chips
    this.simTime = 0;
    this.lastHudKey = '';
    this.demoTimer = 0;
    this.demoStep = 0;

    // Compact bottom buttons
    const btnW = 136;
    const btnH = 44;
    const gap = 18;
    const totalW = btnW * 2 + gap;
    const startX = (800 - totalW) / 2;
    const btnY = 738;
    this.buttonGroup = new CanvasButtonGroup([
      { id: 'sort', label: 'Sort', x: startX, y: btnY, w: btnW, h: btnH, onClick: () => this.sortChips() },
      { id: 'reset', label: 'Reset', x: startX + btnW + gap, y: btnY, w: btnW, h: btnH, onClick: () => this.resetBankroll() },
    ]);
    this.buttons = this.buttonGroup.buttons;

    this.resetBankroll();

    fw.hud.innerHTML = `
      <div class="fw-meta">
        <div class="fw-stat">
          <span class="fw-label">Total</span>
          <span class="fw-value" data-total>0</span>
        </div>
        <div class="fw-stat">
          <span class="fw-label">Table</span>
          <span class="fw-value" data-table>0</span>
        </div>
        <div class="fw-stat">
          <span class="fw-label">Piles</span>
          <span class="fw-value" data-piles>0</span>
        </div>
      </div>
    `;
    this.totalEl = fw.hud.querySelector('[data-total]');
    this.tableEl = fw.hud.querySelector('[data-table]');
    this.pilesEl = fw.hud.querySelector('[data-piles]');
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

  get piles() {
    return this.table.piles;
  }

  set piles(val) {
    this.table.piles = val;
  }

  get drag() {
    return this.table.drag;
  }

  makePile(x, y, chips, homeDenom = null) {
    return this.table.makePile(x, y, chips, { homeDenom });
  }

  popTopChip(pile) {
    return this.table.popTopChip(pile);
  }

  tryConvertPile(pile) {
    return this.table.tryConvertPile(pile);
  }

  resetBankroll() {
    this.flying = [];
    this.table.resetBankroll();
  }

  sortChips() {
    this.table.sortTray();
  }

  handleInput(dt, fingers) {
    const touches = fingers.touches || [];
    const { unclaimedNew } = this.buttonGroup.handleInput(touches);
    this.table.handleInput(dt, touches, this.simTime, unclaimedNew);
  }

  updateHud() {
    let total = 0;
    let onTable = 0;
    for (const p of this.table.piles) {
      const s = sumChips(p.chips);
      total += s;
      if (p.y < 540) onTable += s;
    }
    const key = `${total}|${onTable}|${this.table.piles.length}`;
    if (key === this.lastHudKey) return;
    this.lastHudKey = key;

    if (this.totalEl) this.totalEl.textContent = formatChipValue(total);
    if (this.tableEl) this.tableEl.textContent = formatChipValue(onTable);
    if (this.pilesEl) this.pilesEl.textContent = String(this.table.piles.length);
  }

  resetDemo() {
    this.table.drag = null;
    this.table.effects = [];
    this.flying = [];
    this.demoStep = 0;
    this.demoTimer = 0.25;
    // Place crisp stacks in the top third and lower third so the middle title stays readable
    this.table.piles = [
      this.makePile(180, 175, [100, 100]),
      this.makePile(400, 175, [500, 500]),
      this.makePile(620, 175, [5000]),
      this.makePile(140, 665, [1, 1, 1, 5, 5]),
      this.makePile(315, 665, [25, 25, 25, 100]),
      this.makePile(490, 665, [500, 500, 1000]),
      this.makePile(665, 665, [5000, 5000, 1000]),
    ];
  }

  drawDemo(dt) {
    this.demoTimer -= dt;
    if (this.demoTimer <= 0) {
      if (this.demoStep < 6) {
        const srcIdx = 3 + (this.demoStep % 4);
        const dstIdx = this.demoStep % 3;
        const src = this.table.piles[srcIdx];
        const dst = this.table.piles[dstIdx];
        if (src && dst && src.chips.length > 0) {
          const val = src.chips.pop();
          this.flying.push({
            value: val,
            sx: src.x,
            sy: src.y - src.chips.length * STACK_STEP_Y,
            tx: dst.x,
            ty: dst.y - dst.chips.length * STACK_STEP_Y,
            x: src.x,
            y: src.y,
            t: 0,
            dur: 0.55,
            targetPileId: dst.id,
          });
        }
        this.demoStep += 1;
        this.demoTimer = 0.68;
      } else if (this.demoStep === 6) {
        this.demoStep += 1;
        this.demoTimer = 1.6;
      } else {
        this.resetDemo();
      }
    }

    for (let i = this.flying.length - 1; i >= 0; i--) {
      const f = this.flying[i];
      f.t += dt / f.dur;
      const p = Math.min(1, f.t);
      const ease = 1 - Math.pow(1 - p, 3);
      f.x = f.sx + (f.tx - f.sx) * ease;
      f.y = f.sy + (f.ty - f.sy) * ease - Math.sin(p * Math.PI) * 58;
      if (p >= 1) {
        const dst = this.table.piles.find((pl) => pl.id === f.targetPileId);
        if (dst) {
          dst.chips.push(f.value);
          sortChipsLargestFirst(dst.chips);
        }
        this.flying.splice(i, 1);
      }
    }

    this.table.update(dt);
    this.renderBoard(false);
  }

  drawPlay(dt, _time, fingers) {
    this.simTime += dt;
    this.handleInput(dt, fingers);
    this.table.update(dt);
    this.updateHud();
    this.renderBoard(true);
  }

  renderBoard(showControls) {
    const { ctx, width, height, palette: p } = this.fw;

    // Felt table background with soft center glow
    ctx.fillStyle = p.bg;
    ctx.fillRect(0, 0, width, height);
    if (typeof ctx.createRadialGradient === 'function') {
      const grad = ctx.createRadialGradient(400, 320, 40, 400, 400, 520);
      grad.addColorStop(0, p.surface);
      grad.addColorStop(1, p.bg);
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, width, height);
    }

    // Subtle table betting area frame
    ctx.save();
    roundRect(ctx, 26, 26, width - 52, showControls ? 500 : height - 52, 34);
    ctx.lineWidth = 2;
    ctx.strokeStyle = p.rgba('bright', 0.16);
    ctx.stroke();
    ctx.restore();

    if (showControls) {
      // Soft bankroll tray band along bottom
      roundRect(ctx, 18, 548, width - 36, 174, 22);
      ctx.fillStyle = 'rgba(0, 0, 0, 0.20)';
      ctx.fill();
      ctx.lineWidth = 1.5;
      ctx.strokeStyle = p.rgba('bright', 0.12);
      ctx.stroke();
    }

    this.table.renderPiles(ctx, (c) => {
      for (const f of this.flying) {
        c.save();
        c.beginPath();
        c.arc(f.x + 4, f.y + 12, CHIP_R, 0, Math.PI * 2);
        c.fillStyle = 'rgba(0, 0, 0, 0.26)';
        c.fill();
        c.restore();
        drawChip(c, f.x, f.y, CHIP_R, f.value, true, false, STACK_STEP_Y);
      }
    });

    if (showControls) {
      this.buttonGroup.draw(ctx, p);

      if (this.simTime < 12 && !this.table.drag) {
        ctx.fillStyle = p.rgba('bright', 0.6);
        ctx.font = '600 14px system-ui, -apple-system, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('Drag stack  ·  Double-tap to pop  ·  Hold to split / combine', 400, 510);
      }
    }
  }
}

export const APP_OPTIONS = {
  title: 'Chips',
  backUrl: '../',
  paletteKey: 'chips',
};
