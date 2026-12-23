export class FingerTesterApp {
  constructor(fw) {
    this.fw = fw;
    this.lastHudKey = '';

    fw.hud.innerHTML = `
      <div class="fw-meta">
        <div class="fw-stat">
          <span class="fw-label">Count</span>
          <span class="fw-value" data-count>0</span>
        </div>
        <div class="fw-stat">
          <span class="fw-label">Score</span>
          <span class="fw-value" data-score>0</span>
        </div>
      </div>
      <div class="fw-list" data-list></div>
    `;

    this.countEl = fw.hud.querySelector('[data-count]');
    this.listEl = fw.hud.querySelector('[data-list]');

    this.demoWave = this.makeDemoWave();

    this.initialScreen = 'play';
    this.screens = {
      play: (dt, time, fingers) => this.drawPlay(dt, time, fingers),
      demo: (dt, time) => this.drawDemo(dt, time),
    };
  }

  makeDemoWave() {
    const count = 3 + Math.floor(Math.random() * 3);
    const dir = Math.random() < 0.5 ? 1 : -1;
    const baseColor = Math.floor(Math.random() * 10);
    const fingers = [];
    for (let i = 0; i < count; i++) {
      fingers.push({
        id: baseColor + i,
        age: 0,
        // Ensure first finger is down immediately; stagger the rest
        startDelay: i === 0 ? 0 : 0.15 + Math.random() * 1.4,
        life: 2.5 + Math.random() * 4.5,
        speed: 0.75 + Math.random() * 0.95,
        dir: Math.random() < 0.8 ? dir : -dir,
        freqX: 0.55 + Math.random() * 0.55,
        freqY: 0.92 + Math.random() * 0.36,
        phase: Math.random() * Math.PI * 2 + (i * Math.PI * 2) / count,
        pulseSpeed: 1.4 + Math.random() * 1.6,
        radiusBase: 115 + Math.random() * 45,
        radiusAmp: 105 + Math.random() * 55,
      });
    }
    return {
      fingers,
      restRemaining: 0.65 + Math.random() * 1.15,
      allDone: false,
    };
  }

  updateHud(fingers) {
    const key = fingers.touches
      .map((t) => `${t.id}:${Math.round(t.x)},${Math.round(t.y)}:${t.pressure.toFixed(2)}`)
      .join('|');
    if (key === this.lastHudKey) return;
    this.lastHudKey = key;

    this.countEl.textContent = String(fingers.count);

    if (fingers.count === 0) {
      this.listEl.innerHTML = '<span class="fw-empty">No active touches</span>';
      return;
    }

    const frag = document.createDocumentFragment();
    for (const t of fingers.touches) {
      const rgb = this.fw.getFingerColor(t.id);
      const row = document.createElement('div');
      row.className = 'fw-row';

      const swatch = document.createElement('span');
      swatch.className = 'fw-swatch';
      swatch.style.background = this.fw.rgba(rgb, 1);

      const text = document.createElement('span');
      const pText = t.pressure > 0 ? ` p:${t.pressure.toFixed(2)}` : '';
      text.textContent = `#${t.id} ${Math.round(t.x)},${Math.round(t.y)}${pText}`;

      row.append(swatch, text);
      frag.appendChild(row);
    }
    this.listEl.replaceChildren(frag);
  }

  drawTouches(touches) {
    const { ctx, getFingerColor, rgba } = this.fw;
    const outerRadius = 110;
    const dotRadius = 12;
    const maxHaloExtra = 95;

    for (const t of touches) {
      const rgb = getFingerColor(t.id);
      const pressure = Math.max(0, Math.min(1, t.pressure || 0));

      // Pressure halo expanding outward outside the finger ring
      if (pressure > 0) {
        const growth = Math.pow(pressure, 1.25);
        const haloRadius = outerRadius + 10 + maxHaloExtra * growth;
        ctx.beginPath();
        ctx.arc(t.x, t.y, haloRadius, 0, Math.PI * 2);
        ctx.fillStyle = rgba(rgb, 0.12 + 0.18 * growth);
        ctx.fill();
        ctx.lineWidth = 6;
        ctx.strokeStyle = rgba(rgb, 0.45 + 0.45 * growth);
        ctx.stroke();
      }

      // Outer touch circle
      ctx.beginPath();
      ctx.arc(t.x, t.y, outerRadius, 0, Math.PI * 2);
      ctx.fillStyle = rgba(rgb, 0.16);
      ctx.fill();
      ctx.lineWidth = 10;
      ctx.strokeStyle = rgba(rgb, 0.95);
      ctx.stroke();

      // Center touch dot
      ctx.beginPath();
      ctx.arc(t.x, t.y, dotRadius, 0, Math.PI * 2);
      ctx.fillStyle = rgba(rgb, 1);
      ctx.fill();
    }
  }

  drawGrid() {
    const { ctx, width, height, palette } = this.fw;
    ctx.strokeStyle = palette.rgba('border', 0.35);
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(width / 2, 0);
    ctx.lineTo(width / 2, height);
    ctx.moveTo(0, height / 2);
    ctx.lineTo(width, height / 2);
    ctx.stroke();
  }

  drawPlay(dt, time, fingers) {
    const { ctx, width, height, palette } = this.fw;
    ctx.fillStyle = palette.bg;
    ctx.fillRect(0, 0, width, height);
    this.drawGrid();
    this.updateHud(fingers);

    if (fingers.count === 0) {
      ctx.fillStyle = palette.rgba('dark', 0.45);
      ctx.font = '32px system-ui, -apple-system, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('Touch or click & drag', width / 2, height / 2);
      return;
    }

    this.drawTouches(fingers.touches);
  }

  drawDemo(dt, time) {
    const { ctx, width, height, palette } = this.fw;
    const wave = this.demoWave;

    ctx.fillStyle = palette.bg;
    ctx.fillRect(0, 0, width, height);
    ctx.strokeStyle = palette.rgba('border', 0.35);
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(width / 2, 0);
    ctx.lineTo(width / 2, height);
    ctx.moveTo(0, height / 2);
    ctx.lineTo(width, height / 2);
    ctx.stroke();

    if (wave.allDone) {
      wave.restRemaining -= dt;
      if (wave.restRemaining <= 0) {
        this.demoWave = this.makeDemoWave();
      }
      return;
    }

    const touches = [];
    let anyRemaining = false;
    for (const f of wave.fingers) {
      f.age += dt;
      const end = f.startDelay + f.life;
      if (f.age < end) anyRemaining = true;
      if (f.age < f.startDelay || f.age >= end) continue;

      const phase = f.phase + f.dir * time * f.speed;
      const radius = f.radiusBase + f.radiusAmp * Math.sin(time * f.freqX + f.phase);
      touches.push({
        id: f.id,
        x: width / 2 + Math.cos(phase) * radius,
        y: height / 2 + Math.sin(phase * f.freqY) * radius,
        pressure: 0.2 + 0.72 * (0.5 + 0.5 * Math.sin(time * f.pulseSpeed + f.phase)),
      });
    }

    if (touches.length > 0) {
      this.drawTouches(touches);
    }
    if (!anyRemaining) {
      wave.allDone = true;
    }
  }
}

export const APP_OPTIONS = {
  title: 'Finger Tester',
  backUrl: '../',
  paletteKey: 'fingers',
};
