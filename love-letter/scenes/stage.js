const STAGE_W = 800;
const STAGE_H = Math.round((STAGE_W * 4) / 3); // 1067 (3:4 portrait)

export function createStage(ctx, { fill = '#475569', border = '#94a3b8', label = '', onDraw = null } = {}) {
  const wrap = document.createElement('div');
  wrap.style.cssText = 'position:fixed;top:0;left:0;right:0;bottom:0;width:100%;height:100%;overflow:hidden;background:#0f172a;touch-action:none;';

  const canvas = document.createElement('canvas');
  canvas.style.cssText = 'display:block;width:100%;height:100%;touch-action:none;';

  const overlay = document.createElement('div');
  overlay.style.cssText = 'position:absolute;pointer-events:none;';

  wrap.append(canvas, overlay);
  ctx.el.appendChild(wrap);

  let lastVw = -1;
  let lastVh = -1;
  let lastDpr = -1;
  let boxX = 0;
  let boxY = 0;
  let boxW = STAGE_W;
  let boxH = STAGE_H;
  let scale = 1;
  let touch = null; // { x, y } in logical 800x1067 coords
  let dirty = true;
  let destroyed = false;
  let rafId = null;
  let drawCallback = onDraw;
  const resizeListeners = [];

  const toLogical = (clientX, clientY) => {
    const rect = canvas.getBoundingClientRect();
    return {
      x: (clientX - rect.left - boxX) / scale,
      y: (clientY - rect.top - boxY) / scale,
    };
  };

  const syncLayout = () => {
    const vw = wrap.clientWidth || window.innerWidth;
    const vh = wrap.clientHeight || window.innerHeight;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);

    if (vw === lastVw && vh === lastVh && dpr === lastDpr) {
      return false;
    }

    lastVw = vw;
    lastVh = vh;
    lastDpr = dpr;

    canvas.width = Math.max(1, Math.round(vw * dpr));
    canvas.height = Math.max(1, Math.round(vh * dpr));

    const margin = 2 / dpr;
    const availW = Math.max(1, vw - margin * 2);
    const availH = Math.max(1, vh - margin * 2);
    scale = Math.min(availW / STAGE_W, availH / STAGE_H);
    boxW = STAGE_W * scale;
    boxH = STAGE_H * scale;
    boxX = (vw - boxW) / 2;
    boxY = margin + (availH - boxH) / 3;

    overlay.style.left = `${boxX}px`;
    overlay.style.top = `${boxY}px`;
    overlay.style.width = `${boxW}px`;
    overlay.style.height = `${boxH}px`;
    overlay.style.setProperty('--u', `${scale}px`);

    for (const fn of resizeListeners) fn({ boxX, boxY, boxW, boxH, scale });
    return true;
  };

  const draw = (now) => {
    const g = canvas.getContext('2d');
    if (!g) return false;

    g.setTransform(lastDpr, 0, 0, lastDpr, 0, 0);
    g.fillStyle = '#0f172a';
    g.fillRect(0, 0, lastVw, lastVh);

    g.save();
    g.translate(boxX, boxY);
    g.scale(scale, scale);

    g.fillStyle = fill;
    g.fillRect(0, 0, STAGE_W, STAGE_H);

    g.strokeStyle = border;
    g.lineWidth = 4;
    g.strokeRect(2, 2, STAGE_W - 4, STAGE_H - 4);

    if (label) {
      g.fillStyle = 'rgba(241, 245, 249, 0.35)';
      g.font = '600 24px system-ui, -apple-system, sans-serif';
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.fillText(label, STAGE_W / 2, STAGE_H - 96);
    }

    let keepDrawing = false;
    if (typeof drawCallback === 'function') {
      keepDrawing = Boolean(drawCallback(g, now, { stageW: STAGE_W, stageH: STAGE_H }));
    }

    if (touch) {
      const r = 34;
      const x = touch.x;
      const y = touch.y;

      g.beginPath();
      g.arc(x, y, r, 0, Math.PI * 2);
      g.fillStyle = 'rgba(255, 255, 255, 0.25)';
      g.fill();
      g.lineWidth = 3;
      g.strokeStyle = 'rgba(255, 255, 255, 0.9)';
      g.stroke();

      const coords = `${Math.round(x)}, ${Math.round(y)}`;
      g.font = '600 22px ui-monospace, SFMono-Regular, Menlo, monospace';
      g.textAlign = 'center';
      g.textBaseline = 'bottom';
      const tw = g.measureText(coords).width + 18;
      const th = 32;
      const lx = x - tw / 2;
      const ly = y - r - th - 10;

      g.fillStyle = 'rgba(15, 23, 42, 0.85)';
      g.fillRect(lx, ly, tw, th);
      g.strokeStyle = 'rgba(255, 255, 255, 0.5)';
      g.lineWidth = 1.5;
      g.strokeRect(lx, ly, tw, th);

      g.fillStyle = '#f8fafc';
      g.fillText(coords, x, ly + th - 6);
    }

    g.restore();
    return keepDrawing;
  };

  const frame = (now) => {
    if (destroyed) return;
    if (syncLayout()) {
      dirty = true;
    }
    if (dirty) {
      dirty = false;
      const keep = draw(now);
      if (keep) dirty = true;
    }
    rafId = window.requestAnimationFrame(frame);
  };

  let activePointerId = null;

  const onPointerDown = (e) => {
    if (activePointerId !== null) return;
    activePointerId = e.pointerId;
    touch = toLogical(e.clientX, e.clientY);
    dirty = true;
  };

  const onPointerMove = (e) => {
    if (e.pointerId !== activePointerId) return;
    touch = toLogical(e.clientX, e.clientY);
    dirty = true;
  };

  const onPointerUp = (e) => {
    if (e.pointerId !== activePointerId) return;
    activePointerId = null;
    touch = null;
    dirty = true;
  };

  canvas.addEventListener('pointerdown', onPointerDown);
  window.addEventListener('pointermove', onPointerMove);
  window.addEventListener('pointerup', onPointerUp);
  window.addEventListener('pointercancel', onPointerUp);

  syncLayout();
  if (draw(performance.now())) {
    dirty = true;
  } else {
    dirty = false;
  }
  rafId = window.requestAnimationFrame(frame);

  return {
    wrap,
    canvas,
    overlay,
    getRect: () => ({ boxX, boxY, boxW, boxH, scale }),
    requestDraw: () => {
      dirty = true;
    },
    setDrawCallback: (fn) => {
      drawCallback = fn;
      dirty = true;
    },
    onResize: (fn) => {
      resizeListeners.push(fn);
      fn({ boxX, boxY, boxW, boxH, scale });
    },
    destroy: () => {
      destroyed = true;
      if (rafId !== null) {
        window.cancelAnimationFrame(rafId);
        rafId = null;
      }
      canvas.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
      window.removeEventListener('pointercancel', onPointerUp);
    },
  };
}
