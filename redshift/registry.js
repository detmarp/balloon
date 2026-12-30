// ============================================================================
// Redshift Asset Registry — Unified string-keyed factory map for meshes,
// MossBodies, minifigs, props, and LodGroup bundles.
// ============================================================================

export class AssetRegistry {
  constructor() {
    this._factories = new Map();
  }

  register(name, factory) {
    if (!name || typeof factory !== 'function') {
      throw new Error(`Invalid asset registration: "${name}"`);
    }
    this._factories.set(name, factory);
    return this;
  }

  has(name) {
    return this._factories.has(name);
  }

  list() {
    return Array.from(this._factories.keys());
  }

  spawn(name, opts = {}) {
    const factory = this._factories.get(name);
    if (!factory) {
      throw new Error(`Unknown registered asset: "${name}"`);
    }
    const obj = factory(opts, this);
    if (obj) {
      if (obj.root && obj.root.userData) {
        obj.root.userData.assetName = name;
      } else if (obj.userData) {
        obj.userData.assetName = name;
      }
    }
    return obj;
  }
}

const REDSHIFT_REGISTRY = new AssetRegistry();

export function registerAsset(name, factory) {
  return REDSHIFT_REGISTRY.register(name, factory);
}

export function hasAsset(name) {
  return REDSHIFT_REGISTRY.has(name);
}

export function listAssets() {
  return REDSHIFT_REGISTRY.list();
}

export function spawnAsset(name, opts = {}) {
  return REDSHIFT_REGISTRY.spawn(name, opts);
}
