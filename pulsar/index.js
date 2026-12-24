const MAX_DT = 0.1;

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

function readHashName() {
  if (typeof window === 'undefined' || !window.location) return '';
  const raw = window.location.hash || '';
  return raw.startsWith('#') ? decodeURIComponent(raw.slice(1)) : raw;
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
    } = options;

    this.mode = !el || (typeof document !== 'undefined' && el === document.body) ? 'app' : 'embed';
    this.root = root;
    const wantRouter = typeof router === 'boolean' ? router : this.mode === 'app';
    this.useRouter = wantRouter && canUseHashRouter();
    this.externalRaf = Boolean(externalRaf);
    this.minDt = Math.max(0, Number(minDt) || 0);
    this.state = state;

    this._hostEl = el;
    this._ownsRootEl = false;
    this.el = null;

    this._scenes = new Map();
    this._history = [];
    this._internalDepth = 0;
    this._pendingBack = false;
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

  start() {
    if (this._started || this._destroyed) return this;
    this._started = true;

    this._ensureMountEl();

    if (this.useRouter && typeof window !== 'undefined') {
      window.addEventListener('hashchange', this._onRouteChange);
      window.addEventListener('popstate', this._onRouteChange);
      const initial = this._resolveRouteName(readHashName());
      this._history = [initial];
      if (canUseHistoryPush()) {
        try {
          window.history.replaceState({ pulsarDepth: 0 }, '', window.location.href);
        } catch (_) {
          // Ignore if replaceState is restricted
        }
      }
      this._mount(initial);
    } else {
      const initial = this._resolveRouteName(this.root);
      this._history = [initial];
      this._mount(initial);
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

    if (replace) {
      if (isRoot) {
        this._history = [name];
      } else if (this._history.length > 0) {
        this._history[this._history.length - 1] = name;
      } else {
        this._history = [name];
      }
    } else {
      this._history.push(name);
    }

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

    if (this.useRouter && !this._routerBlocked && typeof window !== 'undefined') {
      if (this._internalDepth > 0) {
        this._pendingBack = true;
        window.history.back();
        return this;
      }
      const target = fallback && this._scenes.has(fallback) ? fallback : this.root;
      if (target && target !== this.currentName) {
        this.goto(target);
      }
      return this;
    }

    if (this._history.length > 1) {
      this._history.pop();
      const prev = this._history[this._history.length - 1];
      this._mount(prev);
      return this;
    }

    const target = fallback && this._scenes.has(fallback) ? fallback : this.root;
    if (target && target !== this.currentName) {
      this._history = [target];
      this._mount(target);
    }
    return this;
  }

  tick(now) {
    if (this._destroyed || !this._started) return;
    const ts = typeof now === 'number'
      ? now
      : (typeof performance !== 'undefined' ? performance.now() : Date.now());

    if (this._lastNow === null) {
      this._lastNow = ts;
      this.step(0);
      return;
    }

    const rawDt = Math.max(0, (ts - this._lastNow) / 1000);
    this._lastNow = ts;
    this.step(Math.min(rawDt, MAX_DT));
  }

  step(dt) {
    if (this._destroyed || !this._started) return;
    if (!this._sceneWantsDraw()) return;

    const clamped = Math.max(0, Math.min(Number(dt) || 0, MAX_DT));
    const effectiveMinDt = this.currentEntry?.minDt ?? this.minDt;

    if (effectiveMinDt > 0 && clamped > 0) {
      this._accumDt += clamped;
      if (this._accumDt < effectiveMinDt) return;
      const stepDt = Math.min(this._accumDt, MAX_DT);
      this._accumDt = 0;
      this.time += stepDt;
      this.sceneTime += stepDt;
      this.current.draw(stepDt, this.sceneTime);
      return;
    }

    this.time += clamped;
    this.sceneTime += clamped;
    this.current.draw(clamped, this.sceneTime);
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
    this._history = [];
  }

  _ensureMountEl() {
    if (this.el) return;
    if (this.mode === 'app') {
      const host = this._hostEl || document.body;
      const rootEl = document.createElement('div');
      rootEl.className = 'pulsar-root';
      rootEl.style.position = 'relative';
      rootEl.style.width = '100%';
      rootEl.style.minHeight = '100dvh';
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
    const targetHash = isRoot ? '' : `#${encodeURIComponent(name)}`;

    if (canUseHistoryPush()) {
      const base = `${window.location.pathname}${window.location.search}`;
      const nextUrl = `${base}${targetHash}`;
      const currentUrl = `${base}${window.location.hash}`;
      if (nextUrl !== currentUrl) {
        try {
          if (replace) {
            const nextDepth = isRoot ? 0 : this._internalDepth;
            window.history.replaceState({ pulsarDepth: nextDepth }, '', nextUrl);
            this._internalDepth = nextDepth;
          } else {
            const nextDepth = this._internalDepth + 1;
            window.history.pushState({ pulsarDepth: nextDepth }, '', nextUrl);
            this._internalDepth = nextDepth;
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
          const base = `${window.location.pathname}${window.location.search}`;
          window.location.replace(`${base}${targetHash}`);
          if (isRoot) this._internalDepth = 0;
        } else {
          window.location.hash = targetHash;
          this._internalDepth += 1;
        }
      } catch (_) {
        this._routerBlocked = true;
      }
    }
  }

  _onRouteChange(ev) {
    if (this._destroyed || !this._started) return;
    if (ev && ev.state && typeof ev.state.pulsarDepth === 'number') {
      this._internalDepth = ev.state.pulsarDepth;
      this._pendingBack = false;
    } else if (this._pendingBack) {
      this._internalDepth = Math.max(0, this._internalDepth - 1);
      this._pendingBack = false;
    }
    const target = this._resolveRouteName(readHashName());
    if (target === this.root) {
      this._internalDepth = 0;
    }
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

    const ctx = {
      pulsar: this,
      el: this.el,
      state: this.state,
      name,
      config: entry.config,
    };

    this.current = new entry.SceneClass(ctx);

    if (this._sceneWantsDraw()) {
      this.current.draw(0, 0);
      if (!this.externalRaf) {
        this._startRaf();
      }
    }
  }

  _sceneWantsDraw() {
    if (!this.current || typeof this.current.draw !== 'function') return false;
    if (this.currentEntry?.raf === false || this.currentEntry?.raf === 'demand') return false;
    return true;
  }

  _startRaf() {
    if (this._rafId !== null || typeof requestAnimationFrame !== 'function') return;
    this._lastNow = null;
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
