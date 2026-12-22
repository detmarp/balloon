// Bare-bones reusable app framework:
// - Builds responsive text panel (header on tall, sidebar on wide) + centered square canvas
// - Presents the canvas as a logical 800x800 square, scaled cleanly to the display
// - Clears the canvas and applies the scale transform before calling app.draw(dt, time, fingers)
// - Owns rAF loop with top-of-loop viewport/DPR check (no resize listeners)
// - Enforces MIN_DT (0.005s) and MAX_DT (0.1s), accumulating game time from clamped dt

import { createFingerTracker, getFingerColor, rgba } from './fingers.js';

export const LOGICAL_SIZE = 800;
export const MIN_DT = 0.005;
export const MAX_DT = 0.1;
export const STORAGE_KEY = 'web-games:state';

export function normalizeStorageKey(raw) {
  return String(raw || 'app')
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '') || 'app';
}

function readStorageBlob() {
  try {
    if (typeof localStorage === 'undefined' || !localStorage) return {};
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? parsed : {};
  } catch (_) {
    return {};
  }
}

export function runApp(AppClass, options = {}) {
  const {
    title = 'App',
    storageKey = null,
    backUrl = '../',
    onExit = null,
    inlineCap = false,
    size = LOGICAL_SIZE,
    minDt = MIN_DT,
    maxDt = MAX_DT,
    initialScreen = null,
    demo = false,
    mountEl = null,
    externalRaf = false,
    maxBuffer = 0,
  } = options;

  const isDemo = !!demo;
  const appStorageKey = normalizeStorageKey(storageKey || title);
  const host = mountEl || document.body;

  const wrap = document.createElement('div');
  wrap.className = isDemo ? 'fw-wrap fw-demo' : 'fw-wrap';

  const layout = document.createElement('div');
  layout.className = 'fw-layout';

  const panel = document.createElement('aside');
  panel.className = 'fw-panel';
  panel.setAttribute('aria-label', `${title} status`);

  const head = document.createElement('div');
  head.className = 'fw-head';

  let exitApp = () => {};
  if (!isDemo && (typeof onExit === 'function' || backUrl)) {
    const closeBtn = document.createElement('button');
    closeBtn.type = 'button';
    closeBtn.className = 'fw-close';
    closeBtn.setAttribute('aria-label', 'Back to menu');
    closeBtn.textContent = '×';
    closeBtn.addEventListener('click', () => exitApp());
    head.appendChild(closeBtn);
  }

  const titleEl = document.createElement('div');
  titleEl.className = 'fw-title';
  titleEl.textContent = title;
  head.appendChild(titleEl);

  const hud = document.createElement('div');
  hud.className = 'fw-hud';
  panel.append(head, hud);

  const pad = document.createElement('div');
  pad.className = isDemo ? 'fw-pad fw-pad-demo' : 'fw-pad';
  pad.setAttribute('role', isDemo ? 'img' : 'application');
  pad.setAttribute('aria-label', `${title} square canvas`);

  const canvas = document.createElement('canvas');
  canvas.className = 'fw-canvas';
  pad.appendChild(canvas);

  const spacer = document.createElement('div');
  spacer.className = 'fw-spacer';
  spacer.setAttribute('aria-hidden', 'true');

  if (isDemo) {
    wrap.appendChild(pad);
  } else {
    layout.append(panel, pad, spacer);
    wrap.appendChild(layout);
  }
  host.appendChild(wrap);

  let appRef = null;
  const ctx = canvas.getContext('2d');
  const tracker = isDemo
    ? {
        sample() {
          return { touches: [], released: [], count: 0 };
        },
        destroy() {},
      }
    : createFingerTracker(pad, size, {
        onPointerUp(x, y, e) {
          if (appRef && typeof appRef.onPointerUp === 'function') {
            appRef.onPointerUp(x, y, e);
          }
        },
      });

  let activeScreens = null;
  let currentScreen = null;

  const fw = {
    title,
    size,
    width: size,
    height: size,
    displaySize: 300,
    scale: 300 / size,
    isTall: false,
    isExpanded: false,
    demo: isDemo,
    maxBuffer,
    screen: null,
    screenTime: 0,
    idleTime: 0,
    layout,
    panel,
    hud,
    pad,
    canvas,
    ctx,
    getFingerColor,
    rgba,
    storage: {
      key: appStorageKey,
      load(fallback = null) {
        if (isDemo) return fallback;
        const all = readStorageBlob();
        return Object.prototype.hasOwnProperty.call(all, appStorageKey) ? all[appStorageKey] : fallback;
      },
      save(data) {
        if (isDemo) return false;
        try {
          if (typeof localStorage === 'undefined' || !localStorage) return false;
          const all = readStorageBlob();
          all[appStorageKey] = data;
          localStorage.setItem(STORAGE_KEY, JSON.stringify(all));
          return true;
        } catch (_) {
          return false;
        }
      },
    },
    setScreen(name) {
      if (!activeScreens || !(name in activeScreens)) {
        throw new Error(`Unknown screen: ${name}`);
      }
      if (fw.screen === name && currentScreen) return;
      if (currentScreen && typeof currentScreen.exit === 'function') {
        currentScreen.exit(fw);
      }
      const next = activeScreens[name];
      fw.screen = name;
      fw.screenTime = 0;
      currentScreen = next;
      if (next && typeof next.enter === 'function') {
        next.enter(fw);
      }
    },
    isLight() {
      return document.documentElement.classList.contains('light');
    },
    getGridColor() {
      return fw.isLight() ? 'rgba(0, 0, 0, 0.14)' : 'rgba(255, 255, 255, 0.14)';
    },
    getMutedTextColor() {
      return fw.isLight() ? 'rgba(0, 0, 0, 0.45)' : 'rgba(255, 255, 255, 0.48)';
    },
  };

  let lastVW = -1;
  let lastVH = -1;
  let lastDPR = -1;

  function measureHost() {
    if (isDemo && mountEl) {
      const r = mountEl.getBoundingClientRect ? mountEl.getBoundingClientRect() : null;
      const w = Math.round((r && r.width) || mountEl.clientWidth || mountEl.offsetWidth || 0);
      const h = Math.round((r && r.height) || mountEl.clientHeight || mountEl.offsetHeight || w);
      return [w, h];
    }
    return [
      document.documentElement.clientWidth || window.innerWidth || 0,
      document.documentElement.clientHeight || window.innerHeight || 0,
    ];
  }

  function applyCanvasBuffer(displaySize, dpr) {
    fw.displaySize = displaySize;
    fw.scale = displaySize / size;
    const rawBuffer = Math.max(1, Math.round(displaySize * dpr));
    const bufferSize = maxBuffer > 0 ? Math.min(maxBuffer, rawBuffer) : rawBuffer;
    canvas.width = bufferSize;
    canvas.height = bufferSize;
  }

  function sizeLayout(vw, vh, dpr) {
    if (isDemo) {
      const displaySize = Math.max(1, Math.min(vw || 200, vh || vw || 200));
      fw.isTall = false;
      fw.isExpanded = false;
      pad.style.width = '100%';
      pad.style.height = '100%';
      applyCanvasBuffer(displaySize, dpr);
      return;
    }

    const isExpanded = !inlineCap || vh > 500;
    const narrowCutoff = inlineCap ? 470 : 560;
    const isTall = (vh > 0 && vw > 0 && vh > vw) || (vw > 0 && vw < narrowCutoff);
    const gap = isExpanded ? 16 : 12;
    const maxPad = isExpanded ? 520 : 300;

    fw.isTall = isTall;
    fw.isExpanded = isExpanded;

    let square;
    if (isTall) {
      const wLimit = vw > 0 ? vw - (isExpanded ? 32 : 24) : maxPad;
      const hLimit = vh > 0 ? (isExpanded ? vh - 170 : 300) : maxPad;
      square = Math.max(220, Math.min(maxPad, wLimit, hLimit));

      layout.style.flexDirection = 'column';
      layout.style.alignItems = 'center';
      panel.classList.add('header');
      panel.style.width = square + 'px';
      panel.style.height = 'auto';
      panel.style.minHeight = '0';
      spacer.style.display = 'none';
    } else {
      const sideW = isExpanded ? 200 : 170;
      const hLimit = isExpanded && vh > 0 ? vh - 40 : maxPad;
      const padMargin = isExpanded ? 48 : 24;
      const wLimitWithSpacer = vw > 0 ? vw - sideW * 2 - gap * 2 - padMargin : maxPad;
      const wLimitNoSpacer = vw > 0 ? vw - sideW - gap - padMargin : maxPad;
      const minCentered = isExpanded ? 360 : 300;
      const canCenterWithSpacer = vw === 0 || wLimitWithSpacer >= Math.min(minCentered, hLimit);
      const wLimit = canCenterWithSpacer ? wLimitWithSpacer : wLimitNoSpacer;
      square = Math.max(240, Math.min(maxPad, wLimit, hLimit));

      layout.style.flexDirection = 'row';
      layout.style.alignItems = 'stretch';
      panel.classList.remove('header');
      panel.style.width = sideW + 'px';
      panel.style.height = square + 'px';
      panel.style.minHeight = square + 'px';

      if (canCenterWithSpacer && vw > 0) {
        spacer.style.display = 'block';
        spacer.style.width = sideW + 'px';
      } else {
        spacer.style.display = 'none';
      }
    }

    pad.style.width = square + 'px';
    pad.style.height = square + 'px';

    const rect = pad.getBoundingClientRect();
    const displaySize = rect.width || pad.offsetWidth || square;
    applyCanvasBuffer(displaySize, dpr);
  }

  // Initial layout before constructing app
  [lastVW, lastVH] = measureHost();
  lastDPR = window.devicePixelRatio || 1;
  sizeLayout(lastVW, lastVH, lastDPR);

  const app = new AppClass(fw);
  appRef = app;

  if (app.screens && typeof app.screens === 'object') {
    activeScreens = app.screens;
    const keys = Object.keys(activeScreens);
    if (keys.length > 0) {
      let startKey;
      if (isDemo && 'demo' in activeScreens) {
        startKey = 'demo';
      } else if (initialScreen && initialScreen in activeScreens) {
        startKey = initialScreen;
      } else if (app.initialScreen && app.initialScreen in activeScreens) {
        startKey = app.initialScreen;
      } else {
        startKey = keys[0];
      }
      fw.setScreen(startKey);
    }
  }

  let lastNow = null;
  let gameTime = 0;
  let destroyed = false;
  let rafId = null;

  function destroy() {
    if (destroyed) return;
    destroyed = true;
    if (rafId !== null && typeof cancelAnimationFrame === 'function') {
      cancelAnimationFrame(rafId);
      rafId = null;
    }
    if (currentScreen && typeof currentScreen.exit === 'function') {
      currentScreen.exit(fw);
    }
    if (typeof app.destroy === 'function') {
      app.destroy();
    }
    tracker.destroy();
    if (typeof wrap.remove === 'function') {
      wrap.remove();
    }
  }

  exitApp = () => {
    destroy();
    if (typeof onExit === 'function') {
      onExit();
    } else if (backUrl) {
      window.location.href = backUrl;
    }
  };

  function tick(now) {
    if (destroyed) return false;
    const tNow = typeof now === 'number'
      ? now
      : (typeof performance !== 'undefined' && performance.now ? performance.now() : Date.now());

    // Top-of-loop size check (no resize listeners)
    const [vw, vh] = measureHost();
    const dpr = window.devicePixelRatio || 1;
    let resized = false;
    if (vw !== lastVW || vh !== lastVH || dpr !== lastDPR) {
      lastVW = vw;
      lastVH = vh;
      lastDPR = dpr;
      sizeLayout(vw, vh, dpr);
      resized = true;
    }

    let dt;
    if (lastNow === null) {
      lastNow = tNow;
      dt = 0;
    } else {
      const rawDt = (tNow - lastNow) / 1000;
      if (!resized && rawDt < minDt) {
        return false;
      }
      dt = Math.min(maxDt, Math.max(0, rawDt));
      gameTime += dt;
      fw.screenTime += dt;
      lastNow = tNow;
    }

    const fingers = tracker.sample();
    if (fingers.count > 0 || fingers.released.length > 0) {
      fw.idleTime = 0;
    } else {
      fw.idleTime += dt;
    }

    // Clear full backing buffer and apply logical 800x800 transform before calling draw
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    const backingScaleX = canvas.width / size;
    const backingScaleY = canvas.height / size;
    ctx.setTransform(backingScaleX, 0, 0, backingScaleY, 0, 0);

    ctx.save();
    if (typeof currentScreen === 'function') {
      currentScreen(dt, gameTime, fingers);
    } else if (currentScreen && typeof currentScreen.draw === 'function') {
      currentScreen.draw(dt, gameTime, fingers);
    } else if (typeof app.draw === 'function') {
      app.draw(dt, gameTime, fingers);
    }
    ctx.restore();
    return true;
  }

  function frame(now) {
    if (destroyed) return;
    tick(now);
    if (!destroyed) {
      rafId = requestAnimationFrame(frame);
    }
  }

  if (!externalRaf) {
    rafId = requestAnimationFrame(frame);
  }
  return { fw, app, tick, destroy };
}
