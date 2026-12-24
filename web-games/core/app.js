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
export const PALETTE_OVERRIDE_KEY = 'web-games:palettes';
export const PALETTE_TOKENS = [
  '--primary',
  '--secondary',
  '--header',
  '--border',
  '--bg',
  '--surface',
  '--bright',
  '--dark',
];
const FALLBACK_PALETTE = {
  '--primary': '#2563EB',
  '--secondary': '#EF4444',
  '--header': '#E2E8F0',
  '--border': '#CBD5E1',
  '--bg': '#F8FAFC',
  '--surface': '#FFFFFF',
  '--bright': '#FFFFFF',
  '--dark': '#0F172A',
};
const DEFAULT_PALETTE_KEYS = ['menu', 'apps', 'othello', 'life', 'tictactoe', 'colors', 'fingers', 'paint'];

export function normalizeStorageKey(raw) {
  return String(raw || 'app')
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '') || 'app';
}

function normalizeHex(raw, fallback) {
  if (typeof raw !== 'string') return fallback;
  const s = raw.trim().toUpperCase();
  if (/^#[0-9A-F]{6}$/.test(s)) return s;
  if (/^#[0-9A-F]{3}$/.test(s)) {
    return `#${s[1]}${s[1]}${s[2]}${s[2]}${s[3]}${s[3]}`;
  }
  return fallback;
}

export function hexToRgbArr(hex) {
  const clean = normalizeHex(hex, '#000000');
  return [
    parseInt(clean.slice(1, 3), 16),
    parseInt(clean.slice(3, 5), 16),
    parseInt(clean.slice(5, 7), 16),
  ];
}

export function hexRgba(hex, alpha = 1) {
  const [r, g, b] = hexToRgbArr(hex);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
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

function getPaletteOverrideStore() {
  const g = typeof window !== 'undefined' ? window : globalThis;
  if (!g.__PALETTE_OVERRIDES__ || typeof g.__PALETTE_OVERRIDES__ !== 'object') {
    let loaded = {};
    try {
      // Clear legacy permanent overrides left in localStorage so palettes.json wins on fresh loads
      if (typeof localStorage !== 'undefined' && localStorage) {
        localStorage.removeItem(PALETTE_OVERRIDE_KEY);
      }
    } catch (_) {
      // Ignore storage failures
    }
    try {
      if (typeof sessionStorage !== 'undefined' && sessionStorage) {
        const raw = sessionStorage.getItem(PALETTE_OVERRIDE_KEY);
        if (raw) {
          const parsed = JSON.parse(raw);
          if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
            loaded = parsed;
          }
        }
      }
    } catch (_) {
      loaded = {};
    }
    g.__PALETTE_OVERRIDES__ = loaded;
  }
  return g.__PALETTE_OVERRIDES__;
}

function getEmbeddedPalettes() {
  const g = typeof window !== 'undefined' ? window : globalThis;
  return g.__EMBEDDED_PALETTES__ && typeof g.__EMBEDDED_PALETTES__ === 'object'
    ? g.__EMBEDDED_PALETTES__
    : null;
}

function buildPaletteObject(rawTokens) {
  const tokens = {};
  for (const tok of PALETTE_TOKENS) {
    tokens[tok] = normalizeHex(rawTokens && rawTokens[tok], FALLBACK_PALETTE[tok]);
  }
  return {
    primary: tokens['--primary'],
    secondary: tokens['--secondary'],
    header: tokens['--header'],
    border: tokens['--border'],
    bg: tokens['--bg'],
    surface: tokens['--surface'],
    bright: tokens['--bright'],
    dark: tokens['--dark'],
    tokens,
    rgb: (name) => hexToRgbArr(tokens[name.startsWith('--') ? name : `--${name}`]),
    rgba: (name, alpha = 1) => hexRgba(tokens[name.startsWith('--') ? name : `--${name}`], alpha),
  };
}

export function getPaletteKeys() {
  const base = getEmbeddedPalettes();
  const keys = base ? Object.keys(base) : DEFAULT_PALETTE_KEYS.slice();
  return keys.length > 0 ? keys : DEFAULT_PALETTE_KEYS.slice();
}

export function getPaletteBase(key) {
  const base = getEmbeddedPalettes();
  const raw = base && Object.prototype.hasOwnProperty.call(base, key) ? base[key] : FALLBACK_PALETTE;
  return buildPaletteObject(raw);
}

export function getPalette(key) {
  const base = getEmbeddedPalettes();
  const overrides = getPaletteOverrideStore();
  const baseRaw = base && Object.prototype.hasOwnProperty.call(base, key) ? base[key] : FALLBACK_PALETTE;
  const ovRaw = overrides && Object.prototype.hasOwnProperty.call(overrides, key) ? overrides[key] : null;
  return buildPaletteObject(ovRaw ? { ...baseRaw, ...ovRaw } : baseRaw);
}

export function setPaletteOverride(key, rawTokens, persist = true) {
  if (!key || key === 'custom') return null;
  const overrides = getPaletteOverrideStore();
  const existing = getPaletteBase(key).tokens;
  const clean = {};
  for (const tok of PALETTE_TOKENS) {
    clean[tok] = normalizeHex(rawTokens && rawTokens[tok], existing[tok]);
  }
  overrides[key] = clean;
  if (persist) {
    try {
      if (typeof sessionStorage !== 'undefined' && sessionStorage) {
        sessionStorage.setItem(PALETTE_OVERRIDE_KEY, JSON.stringify(overrides));
      }
    } catch (_) {
      // Ignore storage failures (e.g. restricted WebView)
    }
  }
  if (key === 'menu') {
    applyMenuPalette();
  } else if (key === 'apps') {
    applyAppsPalette();
  }
  return buildPaletteObject(clean);
}

export function applyMenuPalette(targetEl = null) {
  try {
    const el = targetEl || (typeof document !== 'undefined' ? document.documentElement : null);
    if (!el || !el.style || typeof el.style.setProperty !== 'function') return;
    const p = getPalette('menu');
    for (const tok of PALETTE_TOKENS) {
      el.style.setProperty(tok, p.tokens[tok]);
    }
  } catch (_) {
    // Ignore in headless environments
  }
}

export function applyAppsPalette(targetEl = null) {
  try {
    const el = targetEl || (typeof document !== 'undefined' ? document.documentElement : null);
    if (!el || !el.style || typeof el.style.setProperty !== 'function') return;
    const p = getPalette('apps');
    for (const tok of PALETTE_TOKENS) {
      el.style.setProperty(`--app-${tok.slice(2)}`, p.tokens[tok]);
    }
  } catch (_) {
    // Ignore in headless environments
  }
}

let paletteFetchPromise = null;
export function loadPalettesJson(url = '../palettes.json') {
  const g = typeof window !== 'undefined' ? window : globalThis;
  if (getEmbeddedPalettes()) return Promise.resolve(g.__EMBEDDED_PALETTES__);
  if (typeof fetch !== 'function') return Promise.resolve(null);
  if (!paletteFetchPromise) {
    paletteFetchPromise = fetch(url)
      .then((res) => (res && res.ok ? res.json() : null))
      .then((json) => {
        if (json && typeof json === 'object' && !Array.isArray(json)) {
          g.__EMBEDDED_PALETTES__ = json;
          applyMenuPalette();
          applyAppsPalette();
          return json;
        }
        return null;
      })
      .catch(() => null);
  }
  return paletteFetchPromise;
}

export function runApp(AppClass, options = {}) {
  const {
    title = 'App',
    storageKey = null,
    paletteKey = null,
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
    paletteKey: paletteKey || appStorageKey,
    get palette() {
      return getPalette(paletteKey || appStorageKey);
    },
    getPalette(key = paletteKey || appStorageKey) {
      return getPalette(key);
    },
    palettes: {
      tokens: PALETTE_TOKENS,
      keys: getPaletteKeys,
      getBase: getPaletteBase,
      get: getPalette,
      setOverride: setPaletteOverride,
      applyMenu: applyMenuPalette,
      applyApps: applyAppsPalette,
      hexToRgb: hexToRgbArr,
      hexRgba,
      loadRemote: loadPalettesJson,
    },
    storage: {
      key: appStorageKey,
      load(fallback = null) {
        if (isDemo) return fallback;
        const all = readStorageBlob();
        if (Object.prototype.hasOwnProperty.call(all, appStorageKey)) return all[appStorageKey];
        const g = typeof window !== 'undefined' ? window : globalThis;
        const mem = g.__WEB_GAMES_MEM_STORAGE__;
        return mem && Object.prototype.hasOwnProperty.call(mem, appStorageKey) ? mem[appStorageKey] : fallback;
      },
      save(data) {
        if (isDemo) return false;
        const g = typeof window !== 'undefined' ? window : globalThis;
        if (!g.__WEB_GAMES_MEM_STORAGE__ || typeof g.__WEB_GAMES_MEM_STORAGE__ !== 'object') {
          g.__WEB_GAMES_MEM_STORAGE__ = {};
        }
        g.__WEB_GAMES_MEM_STORAGE__[appStorageKey] = data;
        try {
          if (typeof localStorage === 'undefined' || !localStorage) return true;
          const all = readStorageBlob();
          all[appStorageKey] = data;
          localStorage.setItem(STORAGE_KEY, JSON.stringify(all));
          return true;
        } catch (_) {
          return true;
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

  if (!isDemo) {
    applyAppsPalette();
    if (!getEmbeddedPalettes()) {
      loadPalettesJson('../palettes.json');
    }
  }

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
