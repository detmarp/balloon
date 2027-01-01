const MIN_DT = 0.005;
const MAX_DT = 0.1;
const MAX_TRAIL = 8;

function getNow() {
  return typeof performance !== 'undefined' && typeof performance.now === 'function'
    ? performance.now()
    : Date.now();
}

export function formatDurationShort(seconds) {
  const s = Math.max(0, Math.floor(Number(seconds) || 0));
  if (s < 60) return `${s}s`;
  if (s < 3600) return `${Math.floor(s / 60)}m`;
  if (s < 86400) return `${Math.floor(s / 3600)}h`;
  return `${Math.floor(s / 86400)}d`;
}

export function formatTimeAgo(epochMs, nowMs = Date.now()) {
  const sec = Math.max(0, (nowMs - (Number(epochMs) || 0)) / 1000);
  return `${formatDurationShort(sec)} ago`;
}

function canUseHashRouter() {
  try {
    if (typeof window === 'undefined' || !window.location) return false;
    const proto = window.location.protocol;
    return proto === 'http:' || proto === 'https:' || proto === 'file:';
  } catch (_) {
    return false;
  }
}

function canUseHistoryPush() {
  try {
    if (typeof window === 'undefined' || !window.history || !window.location) return false;
    const proto = window.location.protocol;
    return proto === 'http:' || proto === 'https:';
  } catch (_) {
    return false;
  }
}

function readHashRoute() {
  if (typeof window === 'undefined' || !window.location) {
    return { name: '', query: '' };
  }
  const raw = window.location.hash || '';
  const body = raw.startsWith('#') ? raw.slice(1) : raw;
  const qIdx = body.indexOf('?');
  const rawName = qIdx >= 0 ? body.slice(0, qIdx) : body;
  const query = qIdx >= 0 ? body.slice(qIdx + 1) : '';
  let name = rawName;
  try {
    name = decodeURIComponent(rawName);
  } catch (_) {}
  return { name, query };
}

function readUrlParams() {
  const out = {};
  if (typeof window === 'undefined' || !window.location) return out;
  try {
    const search = window.location.search || '';
    if (search.length > 1) {
      for (const [k, v] of new URLSearchParams(search)) {
        out[k] = v;
      }
    }
    const { query } = readHashRoute();
    if (query) {
      for (const [k, v] of new URLSearchParams(query)) {
        out[k] = v;
      }
    }
  } catch (_) {}
  return out;
}

function serializeParams(params) {
  if (!params) return '';
  const sp = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) {
    if (v === null || v === undefined || v === '') continue;
    sp.set(k, String(v));
  }
  return sp.toString();
}

export class Pulsar {
  constructor(options = {}) {
    const {
      el = null,
      root = null,
      router,
      externalRaf = false,
      minDt = 0,
      state = {},
      storageKey = null,
    } = options;

    this.mode = !el || (typeof document !== 'undefined' && el === document.body) ? 'app' : 'embed';
    this.root = root;
    const wantRouter = typeof router === 'boolean' ? router : this.mode === 'app';
    this.useRouter = wantRouter && canUseHashRouter();
    this.externalRaf = Boolean(externalRaf);
    this.minDt = Math.max(0, Number(minDt) || 0);
    this.state = state;
    this.storageKey = this.mode === 'app' && storageKey ? String(storageKey) : null;

    this._hostEl = el;
    this._ownsRootEl = false;
    this.el = null;

    this._scenes = new Map();
    this._trail = [];
    this._params = {};
    this._memoryStorage = {};
    this._routerBlocked = false;

    this.currentName = null;
    this.current = null;
    this.currentEntry = null;
    this.time = 0;
    this.sceneTime = 0;

    this._started = false;
    this._destroyed = false;
    this._rafId = null;
    this._lastNow = null;
    this._accumDt = 0;

    this._onRouteChange = this._onRouteChange.bind(this);
    this._onRaf = this._onRaf.bind(this);
  }

  register(name, SceneClass, options = {}) {
    if (!name || typeof name !== 'string') {
      throw new Error('Pulsar.register requires a non-empty scene name.');
    }
    if (typeof SceneClass !== 'function') {
      throw new Error(`Pulsar.register("${name}") requires a Scene class/constructor.`);
    }
    this._scenes.set(name, {
      name,
      SceneClass,
      title: options.title ?? null,
      config: options.config ?? null,
      raf: options.raf ?? 'auto',
      minDt: options.minDt ?? null,
    });
    if (!this.root) {
      this.root = name;
    }
    return this;
  }

  listScenes({ includeRoot = true } = {}) {
    const out = [];
    for (const entry of this._scenes.values()) {
      if (!includeRoot && entry.name === this.root) continue;
      out.push({
        name: entry.name,
        SceneClass: entry.SceneClass,
        title: entry.title,
        config: entry.config,
      });
    }
    return out;
  }

  get previousName() {
    if (this._trail.length > 1) {
      return this._trail[this._trail.length - 2];
    }
    if (this.currentName && this.currentName !== this.root) {
      return this.root;
    }
    return null;
  }

  start() {
    if (this._started || this._destroyed) return this;
    this._started = true;

    this._ensureMountEl();

    if (this.useRouter && typeof window !== 'undefined') {
      window.addEventListener('hashchange', this._onRouteChange);
      window.addEventListener('popstate', this._onRouteChange);
      const initial = this._resolveRouteName(readHashRoute().name);
      this._params = readUrlParams();
      this._trail = [initial];
      if (canUseHistoryPush()) {
        try {
          window.history.replaceState({ pulsarScene: initial }, '', window.location.href);
        } catch (_) {
          // Ignore if replaceState is restricted
        }
      }
      this._mount(initial);
    } else {
      const initial = this._resolveRouteName(this.root);
      this._params = {};
      this._trail = [initial];
      this._mount(initial);
    }

    return this;
  }

  setParam(key, value) {
    if (this._destroyed || !key) return this;
    if (value === null || value === undefined || value === '') {
      delete this._params[key];
    } else {
      this._params[key] = String(value);
    }
    if (this.useRouter && !this._routerBlocked && this.currentName && typeof window !== 'undefined') {
      this._updateRoute(this.currentName, true);
    }
    return this;
  }

  setParams(patch = {}) {
    if (this._destroyed || !patch) return this;
    for (const [key, value] of Object.entries(patch)) {
      if (value === null || value === undefined || value === '') {
        delete this._params[key];
      } else {
        this._params[key] = String(value);
      }
    }
    if (this.useRouter && !this._routerBlocked && this.currentName && typeof window !== 'undefined') {
      this._updateRoute(this.currentName, true);
    }
    return this;
  }

  save(data) {
    if (this._destroyed || this.mode !== 'app' || !this.storageKey || !this.currentName) {
      return this;
    }
    const map = this._readStorageMap();
    if (data === null || data === undefined) {
      delete map[this.currentName];
    } else {
      map[this.currentName] = data;
    }
    this._writeStorageMap(map);
    return this;
  }

  getSaveBlob() {
    if (this._destroyed || this.mode !== 'app' || !this.storageKey) {
      return {};
    }
    return this._readStorageMap();
  }

  removeSaveKey(key) {
    if (this._destroyed || this.mode !== 'app' || !this.storageKey || !key) {
      return this;
    }
    const map = this._readStorageMap();
    if (Object.prototype.hasOwnProperty.call(map, key)) {
      delete map[key];
      this._writeStorageMap(map);
    }
    return this;
  }

  clearSaveBlob() {
    if (this._destroyed || this.mode !== 'app' || !this.storageKey) {
      return this;
    }
    this._memoryStorage = {};
    try {
      if (typeof localStorage !== 'undefined' && localStorage) {
        localStorage.removeItem(this.storageKey);
      }
    } catch (_) {
      // Ignore security errors in restricted/sandboxed WebViews
    }
    return this;
  }

  goto(name, options = {}) {
    if (this._destroyed) return this;
    if (!this._scenes.has(name)) {
      throw new Error(`Pulsar.goto: unknown scene "${name}".`);
    }
    if (!this._started) {
      this.root = this.root || name;
      this.start();
    }
    if (this.currentName === name && this.current) return this;

    const isRoot = name === this.root;
    const replace = typeof options.replace === 'boolean' ? options.replace : isRoot;

    this._params = {};
    if (options.params) {
      for (const [k, v] of Object.entries(options.params)) {
        if (v !== null && v !== undefined && v !== '') {
          this._params[k] = String(v);
        }
      }
    }

    this._recordTrail(name, replace);

    if (this.useRouter && !this._routerBlocked && typeof window !== 'undefined') {
      this._updateRoute(name, replace);
    }
    this._mount(name);

    return this;
  }

  home() {
    return this.goto(this.root, { replace: true });
  }

  back(fallback = null) {
    if (this._destroyed) return this;

    if (this._trail.length > 1) {
      this._trail.pop();
      const prev = this._trail[this._trail.length - 1];
      this._params = {};
      if (this.useRouter && !this._routerBlocked && typeof window !== 'undefined') {
        this._updateRoute(prev, true);
      }
      this._mount(prev);
      return this;
    }

    const target = fallback && this._scenes.has(fallback) ? fallback : this.root;
    if (target && target !== this.currentName) {
      return this.goto(target, { replace: true });
    }
    return this;
  }

  tick(now) {
    if (this._destroyed || !this._started) return;
    const ts = typeof now === 'number' ? now : getNow();

    if (this._lastNow === null) {
      this._lastNow = ts;
      this.step(this._effectiveMinDt());
      return;
    }

    const rawDt = Math.max(0, (ts - this._lastNow) / 1000);
    this._lastNow = ts;
    this.step(rawDt);
  }

  step(dt) {
    if (this._destroyed || !this._started) return;
    if (!this._sceneWantsDraw()) return;

    const rawDt = Math.max(0, Number(dt) || 0);
    const throttleDt = this.currentEntry?.minDt ?? this.minDt;

    if (throttleDt > 0) {
      this._accumDt += rawDt;
      if (this._accumDt < throttleDt) return;
      const stepDt = Math.max(MIN_DT, Math.min(this._accumDt, MAX_DT));
      this._accumDt = 0;
      this.time += stepDt;
      this.sceneTime += stepDt;
      this.current.draw(stepDt, this.sceneTime);
      return;
    }

    const stepDt = Math.max(MIN_DT, Math.min(rawDt, MAX_DT));
    this.time += stepDt;
    this.sceneTime += stepDt;
    this.current.draw(stepDt, this.sceneTime);
  }

  destroy() {
    if (this._destroyed) return;
    this._destroyed = true;
    this._stopRaf();

    if (this.useRouter && typeof window !== 'undefined') {
      window.removeEventListener('hashchange', this._onRouteChange);
      window.removeEventListener('popstate', this._onRouteChange);
    }

    this._unmountCurrent();

    if (this._ownsRootEl && this.el && this.el.parentNode) {
      this.el.parentNode.removeChild(this.el);
    } else if (this.el) {
      this.el.innerHTML = '';
    }

    this.el = null;
    this._trail = [];
  }

  _recordTrail(name, replace) {
    if (name === this.root) {
      this._trail = [this.root];
      return;
    }

    const existingIdx = this._trail.indexOf(name);
    if (existingIdx >= 0) {
      this._trail.length = existingIdx + 1;
      return;
    }

    if (replace && this._trail.length > 0) {
      this._trail[this._trail.length - 1] = name;
    } else {
      this._trail.push(name);
    }

    if (this._trail.length > MAX_TRAIL) {
      this._trail = [this._trail[0], ...this._trail.slice(-(MAX_TRAIL - 1))];
    }
  }

  _ensureMountEl() {
    if (this.el) return;
    if (this.mode === 'app') {
      const host = this._hostEl || document.body;
      const rootEl = document.createElement('div');
      rootEl.className = 'pulsar-root';
      rootEl.style.position = 'fixed';
      rootEl.style.top = '0';
      rootEl.style.left = '0';
      rootEl.style.right = '0';
      rootEl.style.bottom = '0';
      rootEl.style.overflowX = 'hidden';
      rootEl.style.overflowY = 'auto';
      host.appendChild(rootEl);
      this.el = rootEl;
      this._ownsRootEl = true;
    } else {
      this.el = this._hostEl;
      if (this.el && this.el.style) {
        const computedPos = typeof getComputedStyle === 'function'
          ? getComputedStyle(this.el).position
          : this.el.style.position || 'static';
        if (computedPos === 'static') {
          this.el.style.position = 'relative';
        }
      }
      this._ownsRootEl = false;
    }
  }

  _resolveRouteName(rawName) {
    if (rawName && this._scenes.has(rawName)) {
      return rawName;
    }
    if (this.root && this._scenes.has(this.root)) {
      return this.root;
    }
    const first = this._scenes.keys().next();
    if (!first.done) return first.value;
    throw new Error('Pulsar has no registered scenes.');
  }

  _updateRoute(name, replace) {
    const isRoot = name === this.root;
    const query = serializeParams(this._params);
    const targetSearch = isRoot && query ? `?${query}` : '';
    const targetHash = isRoot
      ? ''
      : `#${encodeURIComponent(name)}${query ? `?${query}` : ''}`;

    if (canUseHistoryPush()) {
      const nextUrl = `${window.location.pathname}${targetSearch}${targetHash}`;
      const currentUrl = `${window.location.pathname}${window.location.search}${window.location.hash}`;
      if (nextUrl !== currentUrl) {
        try {
          if (replace) {
            window.history.replaceState({ pulsarScene: name }, '', nextUrl);
          } else {
            window.history.pushState({ pulsarScene: name }, '', nextUrl);
          }
          return;
        } catch (_) {
          // Fall back to hash/location below when History API is restricted
        }
      }
      return;
    }

    if (window.location.hash !== targetHash) {
      try {
        if (replace && typeof window.location.replace === 'function') {
          window.location.replace(`${window.location.pathname}${targetSearch}${targetHash}`);
        } else {
          window.location.hash = targetHash;
        }
      } catch (_) {
        this._routerBlocked = true;
      }
    }
  }

  _onRouteChange() {
    if (this._destroyed || !this._started) return;
    const target = this._resolveRouteName(readHashRoute().name);
    this._params = readUrlParams();
    this._recordTrail(target, false);
    if (target === this.currentName && this.current) return;
    this._mount(target);
  }

  _unmountCurrent() {
    if (this.current) {
      try {
        if (typeof this.current.destroy === 'function') {
          this.current.destroy();
        }
      } finally {
        this.current = null;
        this.currentEntry = null;
        this.currentName = null;
      }
    }
    if (this.el) {
      this.el.innerHTML = '';
    }
  }

  _readStorageMap() {
    if (this.mode !== 'app' || !this.storageKey) return {};
    try {
      if (typeof localStorage !== 'undefined' && localStorage) {
        const raw = localStorage.getItem(this.storageKey);
        if (raw) {
          const parsed = JSON.parse(raw);
          if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
            this._memoryStorage = parsed;
            return { ...parsed };
          }
        } else {
          return { ...this._memoryStorage };
        }
      }
    } catch (_) {
      // Fall back to in-memory storage in restricted/sandboxed WebViews
    }
    return { ...this._memoryStorage };
  }

  _writeStorageMap(map) {
    if (this.mode !== 'app' || !this.storageKey) return;
    let json = '';
    try {
      json = JSON.stringify(map);
      this._memoryStorage = JSON.parse(json);
    } catch (_) {
      return;
    }
    try {
      if (typeof localStorage === 'undefined' || !localStorage) return;
      localStorage.setItem(this.storageKey, json);
    } catch (_) {
      // Ignore quota or security errors in restricted/sandboxed WebViews
    }
  }

  _readSaved(name) {
    if (this.mode !== 'app' || !this.storageKey || !name) return null;
    const map = this._readStorageMap();
    return Object.prototype.hasOwnProperty.call(map, name) ? map[name] : null;
  }

  _mount(name) {
    const entry = this._scenes.get(name);
    if (!entry) {
      throw new Error(`Pulsar: unknown scene "${name}".`);
    }

    this._stopRaf();
    this._unmountCurrent();

    this.currentName = name;
    this.currentEntry = entry;
    this.sceneTime = 0;
    this._lastNow = null;
    this._accumDt = 0;

    if (this.mode === 'app' && entry.title && typeof document !== 'undefined') {
      document.title = entry.title;
    }

    const saved = this._readSaved(name);

    const ctx = {
      ...this._params,
      params: { ...this._params },
      saved,
      pulsar: this,
      el: this.el,
      state: this.state,
      name,
      config: entry.config,
    };

    this.current = new entry.SceneClass(ctx);

    if (this._sceneWantsDraw()) {
      const initialDt = this._effectiveMinDt();
      this._lastNow = getNow();
      this.time += initialDt;
      this.sceneTime = initialDt;
      this.current.draw(initialDt, this.sceneTime);
      if (!this.externalRaf) {
        this._startRaf();
      }
    }
  }

  _effectiveMinDt() {
    const throttleDt = this.currentEntry?.minDt ?? this.minDt;
    return Math.max(MIN_DT, Math.min(throttleDt || MIN_DT, MAX_DT));
  }

  _sceneWantsDraw() {
    if (!this.current || typeof this.current.draw !== 'function') return false;
    if (this.currentEntry?.raf === false || this.currentEntry?.raf === 'demand') return false;
    return true;
  }

  _startRaf() {
    if (this._rafId !== null || typeof requestAnimationFrame !== 'function') return;
    if (this._lastNow === null) {
      this._lastNow = getNow();
    }
    this._rafId = requestAnimationFrame(this._onRaf);
  }

  _stopRaf() {
    if (this._rafId !== null) {
      if (typeof cancelAnimationFrame === 'function') {
        cancelAnimationFrame(this._rafId);
      }
      this._rafId = null;
    }
    this._lastNow = null;
  }

  _onRaf(now) {
    this._rafId = null;
    if (this._destroyed || this.externalRaf || !this._sceneWantsDraw()) return;
    this.tick(now);
    if (!this._destroyed && !this.externalRaf && this._sceneWantsDraw()) {
      this._rafId = requestAnimationFrame(this._onRaf);
    }
  }
}
