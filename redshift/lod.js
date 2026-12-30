// ============================================================================
// Redshift LOD — Lightweight 3-slot Level of Detail group (lod0, lod1, dot)
// Supports automatic screen-pixel sizing or a manual override t in [0, maxLod].
// ============================================================================
import * as THREE from '../vendor/three/three.module.min.js';

function lodSmoothstep(a, b, x) {
  const t = Math.max(0, Math.min(1, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
}

export const LOD_MODE = {
  ALWAYS: 'always',
  POP: 'pop',
  FADE: 'fade',
};

export const REDSHIFT_DEFAULT_LOD = {
  defaultMode: LOD_MODE.POP,
  popPx: 10,
  fadeStartPx: 16,
  fadeEndPx: 6,
};

const _lodObjPos = new THREE.Vector3();
const _lodObjScale = new THREE.Vector3();

function lodGetBoundingRadius(obj) {
  if (obj.userData && typeof obj.userData.lodRadius === 'number') {
    return obj.userData.lodRadius;
  }
  if (obj.geometry) {
    if (!obj.geometry.boundingSphere) obj.geometry.computeBoundingSphere();
    if (obj.geometry.boundingSphere) {
      obj.getWorldScale(_lodObjScale);
      const maxS = Math.max(_lodObjScale.x, _lodObjScale.y, _lodObjScale.z);
      return obj.geometry.boundingSphere.radius * maxS;
    }
  }
  return 1.0;
}

export function lodUpdateObjectDefault(obj, camera, viewportHeight, defaults = REDSHIFT_DEFAULT_LOD, overrideT = null) {
  if (!obj) return;
  const mode = (obj.userData && obj.userData.lodMode) || defaults.defaultMode || LOD_MODE.POP;
  if (mode === LOD_MODE.ALWAYS) {
    obj.visible = true;
    return;
  }

  obj.getWorldPosition(_lodObjPos);
  const dist = Math.max(0.001, camera.position.distanceTo(_lodObjPos));
  const fovRad = ((camera.fov || 50) * Math.PI) / 180;
  const pxPerUnit = Math.max(1, viewportHeight) / (2 * dist * Math.tan(fovRad * 0.5));
  const px = lodGetBoundingRadius(obj) * 2 * pxPerUnit;

  if (mode === LOD_MODE.FADE) {
    const startPx = defaults.fadeStartPx !== undefined ? defaults.fadeStartPx : 16;
    const endPx = defaults.fadeEndPx !== undefined ? defaults.fadeEndPx : 6;
    const a = overrideT !== null && overrideT !== undefined
      ? 1 - lodSmoothstep(0.35, 0.9, overrideT)
      : lodSmoothstep(endPx, startPx, px);
    lodApplyAlpha(obj, a);
    return;
  }

  // Default: POP
  const popPx = defaults.popPx !== undefined ? defaults.popPx : 10;
  obj.visible = overrideT !== null && overrideT !== undefined ? overrideT < 0.99 : px >= popPx;
}

function lodMakeDotTexture(glow = false) {
  const size = 64;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  const half = size * 0.5;
  if (glow) {
    const g = ctx.createRadialGradient(half, half, 0, half, half, half);
    g.addColorStop(0.0, 'rgba(255,255,255,1.0)');
    g.addColorStop(0.60, 'rgba(255,255,255,0.98)');
    g.addColorStop(0.76, 'rgba(255,255,255,0.52)');
    g.addColorStop(0.90, 'rgba(255,255,255,0.14)');
    g.addColorStop(1.0, 'rgba(255,255,255,0.0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, size, size);
  } else {
    const g = ctx.createRadialGradient(half, half, half * 0.55, half, half, half * 0.92);
    g.addColorStop(0.0, 'rgba(255,255,255,1.0)');
    g.addColorStop(1.0, 'rgba(255,255,255,0.0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(half, half, half * 0.92, 0, Math.PI * 2);
    ctx.fill();
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.needsUpdate = true;
  return tex;
}

export function makeLodDot({
  color = '#ffffff',
  sizePx = 6,
  glow = false,
  matchRadius = false,
  phased = false,
  sunDir = null,
} = {}) {
  if (phased && !glow) {
    const geo = new THREE.PlaneGeometry(1, 1);
    const mat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      uniforms: {
        uColor: { value: new THREE.Color(color) },
        uSunViewDir: { value: new THREE.Vector3(0.577, 0.577, 0.577) },
        uOpacity: { value: 1.0 },
      },
      vertexShader: `
        varying vec2 vUv;
        void main() {
          vUv = uv;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: `
        uniform vec3 uColor;
        uniform vec3 uSunViewDir;
        uniform float uOpacity;
        varying vec2 vUv;
        void main() {
          vec2 p = vUv * 2.0 - 1.0;
          float r2 = dot(p, p);
          if (r2 > 1.0) discard;
          float edge = 1.0 - smoothstep(0.84, 1.0, sqrt(r2));
          vec3 n = vec3(p, sqrt(max(0.0, 1.0 - r2)));
          float ndotl = dot(n, normalize(uSunViewDir));
          float lit = clamp(smoothstep(-0.08, 0.25, ndotl) * 0.92 + 0.08, 0.0, 1.0);
          gl_FragColor = vec4(uColor * lit, edge * uOpacity);
          #include <colorspace_fragment>
        }
      `,
    });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.userData.lodDotSizePx = sizePx;
    mesh.userData.lodMatchRadius = Boolean(matchRadius);
    mesh.userData.lodRadiusScale = 1.0;
    mesh.userData.lodPhased = true;
    mesh.userData.lodSunDir = sunDir ? sunDir.clone().normalize() : new THREE.Vector3(1, 1, 1).normalize();
    mesh.userData.lodDispose = () => {
      geo.dispose();
      mat.dispose();
    };
    return mesh;
  }

  const map = lodMakeDotTexture(glow);
  const mat = new THREE.SpriteMaterial({
    map,
    color: new THREE.Color(color),
    transparent: true,
    depthWrite: false,
    opacity: 1.0,
  });
  const sprite = new THREE.Sprite(mat);
  sprite.userData.lodDotSizePx = sizePx;
  sprite.userData.lodMatchRadius = Boolean(matchRadius);
  sprite.userData.lodRadiusScale = glow ? 1.48 : 1.0;
  sprite.userData.lodDispose = () => {
    map.dispose();
    mat.dispose();
  };
  return sprite;
}

function lodApplyAlpha(obj, alpha) {
  if (!obj) return;
  const a = Math.max(0, Math.min(1, alpha));
  obj.visible = a > 0.002;
  if (!obj.visible) return;
  if (obj.userData && typeof obj.userData.setLodAlpha === 'function') {
    obj.userData.setLodAlpha(a);
    return;
  }
  obj.traverse((child) => {
    const mat = child.material;
    if (!mat) return;
    const mats = Array.isArray(mat) ? mat : [mat];
    for (let i = 0; i < mats.length; i++) {
      const m = mats[i];
      if (m.uniforms && m.uniforms.uOpacity) {
        m.uniforms.uOpacity.value = a;
        continue;
      }
      if (m.userData._lodBaseOpacity === undefined) {
        m.userData._lodBaseOpacity = m.opacity !== undefined ? m.opacity : 1.0;
      }
      if (a >= 0.999 && !(child.isSprite)) {
        m.transparent = false;
        m.opacity = m.userData._lodBaseOpacity;
        m.depthWrite = true;
      } else {
        if (!m.transparent) m.transparent = true;
        m.opacity = m.userData._lodBaseOpacity * a;
        m.depthWrite = a >= 0.999 && !(child.isSprite);
      }
    }
  });
}

export class LodGroup {
  constructor({
    lod0,
    lod1 = null,
    dot = null,
    boundingRadius = 10,
    thresholds = {},
  } = {}) {
    this.root = new THREE.Group();
    this.lod0 = lod0 || null;
    this.lod1 = lod1 || null;
    this.dot = dot || null;
    this.boundingRadius = boundingRadius;
    this.lod1Px = thresholds.lod1Px !== undefined ? thresholds.lod1Px : 90;
    this.dotPx = thresholds.dotPx !== undefined ? thresholds.dotPx : 18;
    this.blend = thresholds.blend !== undefined ? thresholds.blend : 0.3;
    this.fadeOut = Boolean(thresholds.fadeOut);
    this.second = this.lod1 || this.dot || null;
    this.maxLod = (this.lod1 && this.dot) ? 2 : ((this.second || this.fadeOut) ? 1 : 0);
    this.bands = this._initBands(thresholds.bands);
    this.currentT = 0;
    this.lastPx = 0;
    this._worldPos = new THREE.Vector3();
    this._sunViewDir = new THREE.Vector3();

    if (this.dot) {
      this.dot.renderOrder = -1;
      this.root.add(this.dot);
    }
    if (this.lod1) {
      this.lod1.traverse((child) => { child.renderOrder = 1; });
      this.root.add(this.lod1);
    }
    if (this.lod0) {
      this.lod0.traverse((child) => { child.renderOrder = 2; });
      this.root.add(this.lod0);
    }
    this.applyT(0);
  }

  _initBands(custom) {
    if (this.maxLod === 0) {
      return { out0: null, in1: null, out1: null, in2: null };
    }
    if (this.maxLod === 1) {
      if (!this.second && this.fadeOut) {
        return {
          out0: (custom && custom.out0) || [0.35, 0.9],
          in1: null,
          out1: null,
          in2: null,
        };
      }
      return {
        in1: (custom && custom.in1) || [0.22, 0.38],
        out0: (custom && custom.out0) || [0.38, 0.78],
        out1: null,
        in2: null,
      };
    }
    return {
      in1: (custom && custom.in1) || [0.22, 0.38],
      out0: (custom && custom.out0) || [0.38, 0.78],
      in2: (custom && custom.in2) || [1.22, 1.38],
      out1: (custom && custom.out1) || [1.38, 1.78],
    };
  }

  _computePx(camera, viewportHeight) {
    this.root.getWorldPosition(this._worldPos);
    const dist = Math.max(0.001, camera.position.distanceTo(this._worldPos));
    const fovRad = ((camera.fov || 50) * Math.PI) / 180;
    const pxPerUnit = viewportHeight / (2 * dist * Math.tan(fovRad * 0.5));
    return { px: this.boundingRadius * 2 * pxPerUnit, pxPerUnit };
  }

  _pxToT(px) {
    if (this.maxLod === 0) return 0;
    if (this.maxLod === 1) {
      const thresh = this.lod1 ? this.lod1Px : this.dotPx;
      if (px >= thresh) return 0;
      return lodSmoothstep(thresh, Math.max(2, thresh * 0.5), px);
    }
    if (px >= this.lod1Px) return 0;
    if (px >= this.dotPx) {
      const span = Math.max(1, this.lod1Px - this.dotPx);
      return Math.min(1, Math.max(0, (this.lod1Px - px) / span));
    }
    const low = Math.max(2, this.dotPx * 0.45);
    return 1 + lodSmoothstep(this.dotPx, low, px);
  }

  applyT(rawT) {
    const t = Math.max(0, Math.min(this.maxLod, rawT));
    this.currentT = t;

    if (this.maxLod === 0) {
      lodApplyAlpha(this.lod0, 1);
      return;
    }

    const b = this.bands;
    const a0 = 1 - lodSmoothstep(b.out0[0], b.out0[1], t);

    if (this.maxLod === 1) {
      lodApplyAlpha(this.lod0, a0);
      if (this.second && b.in1) {
        lodApplyAlpha(this.second, lodSmoothstep(b.in1[0], b.in1[1], t));
      }
      return;
    }

    const a1In = lodSmoothstep(b.in1[0], b.in1[1], t);
    const a1Out = 1 - lodSmoothstep(b.out1[0], b.out1[1], t);
    const a2 = lodSmoothstep(b.in2[0], b.in2[1], t);
    lodApplyAlpha(this.lod0, a0);
    lodApplyAlpha(this.lod1, a1In * a1Out);
    lodApplyAlpha(this.dot, a2);
  }

  update(camera, viewportHeight, overrideT = null) {
    const { px, pxPerUnit } = this._computePx(camera, Math.max(1, viewportHeight));
    this.lastPx = px;
    if (this.dot && pxPerUnit > 1e-6) {
      const sizePx = (this.dot.userData && this.dot.userData.lodDotSizePx) || 6;
      const radScale = (this.dot.userData && this.dot.userData.lodRadiusScale) || 1.0;
      const minWorld = sizePx / pxPerUnit;
      const worldSize = (this.dot.userData && this.dot.userData.lodMatchRadius)
        ? Math.max(this.boundingRadius * 2 * radScale, minWorld)
        : minWorld;
      this.dot.scale.set(worldSize, worldSize, 1);
      if (this.dot.userData && this.dot.userData.lodPhased) {
        this.dot.quaternion.copy(camera.quaternion);
        this._sunViewDir.copy(this.dot.userData.lodSunDir).transformDirection(camera.matrixWorldInverse);
        this.dot.material.uniforms.uSunViewDir.value.copy(this._sunViewDir);
      }
    }
    const t = overrideT !== null && overrideT !== undefined ? overrideT : this._pxToT(px);
    this.applyT(t);
    return t;
  }

  dispose() {
    if (this.dot && this.dot.userData && typeof this.dot.userData.lodDispose === 'function') {
      this.dot.userData.lodDispose();
    }
    if (this.lod1) {
      this.lod1.traverse((child) => {
        if (child.geometry) child.geometry.dispose();
        if (child.material) {
          const mats = Array.isArray(child.material) ? child.material : [child.material];
          for (const m of mats) m.dispose();
        }
      });
    }
  }
}
