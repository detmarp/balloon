// ============================================================================
// mossBody — Standalone planetary body presets and MossBody class
// Reusable outside moss.js (e.g. Lichen, solar system explorer):
//   const body = new MossBody(MOSS_BODIES.saturn, { sunDir });
//   scene.add(body.root);
// ============================================================================
import * as THREE from '../../vendor/three/three.module.min.js';
import { mossBuildSphere } from './mossSphere.js';
import {
  mossCreateSurfaceMaterial,
  mossCreateCloudMaterial,
  mossCreateRingMaterial,
} from './mossShaders.js';

export const MOSS_BODIES = {
  sun: {
    label: 'Sun',
    level: 20,
    radius: 10.0,
    cameraRadius: null,
    spinSeconds: 0,
    base: 'solid',
    detail: 'swirl',
    light: 'emissive',
    edges: true,
    sunset: false,
    solidColor: '#ffaa22',
    bandFreq: 14.0,
    edgeColor: '#7a1d05',
    edgeOpacity: 0.35,
    edgeScale: 1.0,
    secondary: 'none',
    lod: {
      unlit: true,
      lod1Color: '#ffd24d',
      dotColor: '#ffe07a',
      dotSizePx: 14,
      dotGlow: true,
    },
  },
  mercury: {
    label: 'Mercury',
    level: 14,
    radius: 10.0,
    cameraRadius: null,
    spinSeconds: 180,
    base: 'solid',
    detail: 'craters',
    light: 'hardCut',
    edges: true,
    sunset: false,
    solidColor: '#8c877f',
    bandFreq: 14.0,
    edgeColor: '#4b4844',
    edgeOpacity: 0.28,
    edgeScale: 1.0,
    secondary: 'none',
  },
  venus: {
    label: 'Venus',
    level: 16,
    radius: 10.0,
    cameraRadius: null,
    spinSeconds: 240,
    base: 'bands',
    detail: 'mottle',
    light: 'lit',
    edges: false,
    sunset: true,
    solidColor: '#d9b97e',
    bandFreq: 6.0,
    edgeColor: '#856b3d',
    edgeOpacity: 0.25,
    edgeScale: 1.0,
    secondary: 'none',
  },
  earth: {
    label: 'Earth',
    level: 25,
    radius: 10.0,
    cameraRadius: null,
    spinSeconds: 60,
    base: 'biomes',
    detail: 'none',
    light: 'lit',
    edges: true,
    sunset: true,
    solidColor: '#3b82f6',
    bandFreq: 14.0,
    edgeColor: '#334155',
    edgeOpacity: 0.55,
    edgeScale: 1.0008,
    secondary: 'clouds',
    lod: {
      unlit: false,
      lod1Color: '#3b82f6',
      dotColor: '#93c5fd',
      dotSizePx: 7,
      dotGlow: false,
      phased: true,
    },
    landmarks: [
      { asset: 'gg_lod', lat: 37.82, lon: -122.48, rotation: 90, snapToCenter: true },
      { asset: 'rocket_lod', lat: 28.39, lon: -80.60, rotation: 0, snapToCenter: true },
      { asset: 'statueOfLiberty', lat: 40.69, lon: -74.04, rotation: 0, snapToCenter: true },
      { asset: 'christRedeemer', lat: -22.95, lon: -43.21, rotation: 0, snapToCenter: true },
      { asset: 'bigBen', lat: 51.50, lon: -0.12, rotation: 0, snapToCenter: true },
      { asset: 'pyramids', lat: 29.98, lon: 31.13, rotation: 0, snapToCenter: true },
      { asset: 'colosseum', lat: 41.89, lon: 12.49, rotation: 0, snapToCenter: true },
      { asset: 'greatWall', lat: 40.36, lon: 116.02, rotation: 0, snapToCenter: true },
      { asset: 'sydneyOpera', lat: -33.86, lon: 151.22, rotation: 0, snapToCenter: true },
      { asset: 'eiffelTower', lat: 48.86, lon: 2.29, rotation: 0, snapToCenter: true },
      { asset: 'tajMahal', lat: 27.18, lon: 78.04, rotation: 0, snapToCenter: true },
      { asset: 'toriiGate', lat: 34.30, lon: 132.32, rotation: 0, snapToCenter: true },
      { asset: 'stonehenge', lat: 51.18, lon: -1.83, rotation: 0, snapToCenter: true },
      { asset: 'parthenon', lat: 37.97, lon: 23.73, rotation: 0, snapToCenter: true },
      { asset: 'machuPicchu', lat: -13.16, lon: -72.55, rotation: 0, snapToCenter: true },
      { asset: 'burjKhalifa', lat: 25.20, lon: 55.27, rotation: 0, snapToCenter: true },
      { asset: 'empireState', lat: 40.75, lon: -73.99, rotation: 0, snapToCenter: true },
      { asset: 'mountEverest', lat: 27.99, lon: 86.93, rotation: 0, snapToCenter: true },
      { asset: 'mountKilimanjaro', lat: -3.07, lon: 37.36, rotation: 0, snapToCenter: true },
    ],
  },
  moon: {
    label: 'Moon',
    level: 11,
    radius: 10.0,
    cameraRadius: null,
    spinSeconds: 300,
    base: 'solid',
    detail: 'craters',
    light: 'hardCut',
    edges: true,
    sunset: false,
    solidColor: '#888680',
    bandFreq: 14.0,
    edgeColor: '#4b5563',
    edgeOpacity: 0.25,
    edgeScale: 1.0,
    secondary: 'none',
    landmarks: [
      { asset: 'lunarLander', lat: 0.67, lon: 23.47, rotation: 0, snapToCenter: true },
    ],
  },
  mars: {
    label: 'Mars',
    level: 18,
    radius: 10.0,
    cameraRadius: null,
    spinSeconds: 65,
    base: 'solid',
    detail: 'mottle',
    light: 'lit',
    edges: true,
    sunset: true,
    solidColor: '#c0623b',
    bandFreq: 14.0,
    edgeColor: '#69321b',
    edgeOpacity: 0.26,
    edgeScale: 1.0,
    secondary: 'none',
    landmarks: [
      { asset: 'marsRover', lat: 18.38, lon: 77.58, rotation: 0, snapToCenter: true },
    ],
  },
  phobos: {
    label: 'Phobos',
    level: 10,
    radius: 10.0,
    cameraRadius: null,
    spinSeconds: 90,
    base: 'solid',
    detail: 'craters',
    light: 'hardCut',
    edges: true,
    sunset: false,
    solidColor: '#786e65',
    bandFreq: 14.0,
    edgeColor: '#3d3732',
    edgeOpacity: 0.32,
    edgeScale: 1.0,
    secondary: 'none',
    shape: {
      stretch: [1.18, 0.86, 0.96],
      lumpAmp: 0.09,
      lumpFreq: 2.3,
      lumpSeed: 1.7,
      indents: [{ dir: [0.82, 0.25, 0.51], radius: 0.58, depth: 0.22 }],
    },
    lod: {
      unlit: false,
      lod1Color: '#786e65',
      dot: false,
    },
  },
  deimos: {
    label: 'Deimos',
    level: 9,
    radius: 10.0,
    cameraRadius: null,
    spinSeconds: 120,
    base: 'solid',
    detail: 'craters',
    light: 'hardCut',
    edges: true,
    sunset: false,
    solidColor: '#8d8074',
    bandFreq: 14.0,
    edgeColor: '#453e38',
    edgeOpacity: 0.32,
    edgeScale: 1.0,
    secondary: 'none',
    shape: {
      stretch: [1.14, 0.88, 0.98],
      lumpAmp: 0.07,
      lumpFreq: 2.0,
      lumpSeed: 4.3,
      indents: [{ dir: [-0.6, 0.4, 0.69], radius: 0.42, depth: 0.14 }],
    },
    lod: {
      lod1: false,
      dotColor: '#b8aa9d',
      dotSizePx: 6,
      dotGlow: false,
      phased: true,
    },
  },
  asteroid1: {
    label: 'Asteroid 1',
    level: 8,
    radius: 10.0,
    cameraRadius: null,
    spinSeconds: 70,
    base: 'solid',
    detail: 'craters',
    light: 'hardCut',
    edges: true,
    sunset: false,
    solidColor: '#6d6963',
    bandFreq: 14.0,
    edgeColor: '#363430',
    edgeOpacity: 0.36,
    edgeScale: 1.0,
    secondary: 'none',
    shape: {
      stretch: [1.28, 0.82, 0.92],
      lumpAmp: 0.16,
      lumpFreq: 2.6,
      lumpSeed: 7.1,
      indents: [
        { dir: [0.3, -0.7, 0.64], radius: 0.48, depth: 0.18 },
        { dir: [-0.8, 0.1, -0.58], radius: 0.4, depth: 0.14 },
      ],
    },
    lod: {
      lod1: false,
      dot: false,
      fadeOut: true,
    },
  },
  asteroid2: {
    label: 'Asteroid 2',
    level: 9,
    radius: 10.0,
    cameraRadius: null,
    spinSeconds: 85,
    base: 'solid',
    detail: 'mottle',
    light: 'hardCut',
    edges: true,
    sunset: false,
    solidColor: '#5e5b56',
    bandFreq: 14.0,
    edgeColor: '#2e2c29',
    edgeOpacity: 0.36,
    edgeScale: 1.0,
    secondary: 'none',
    shape: {
      stretch: [1.45, 0.78, 0.78],
      waistPinch: 0.46,
      waistWidth: 0.36,
      lumpAmp: 0.08,
      lumpFreq: 2.8,
      lumpSeed: 11.2,
    },
  },
  jupiter: {
    label: 'Jupiter',
    level: 18,
    radius: 10.0,
    cameraRadius: null,
    spinSeconds: 30,
    base: 'bands',
    detail: 'none',
    light: 'lit',
    edges: false,
    sunset: false,
    solidColor: '#c9a67d',
    bandFreq: 18.0,
    edgeColor: '#6b553d',
    edgeOpacity: 0.24,
    edgeScale: 1.0,
    secondary: 'none',
    shape: { squishY: 0.935 },
  },
  saturn: {
    label: 'Saturn',
    level: 16,
    radius: 10.0,
    cameraRadius: 48,
    spinSeconds: 90,
    base: 'bands',
    detail: 'none',
    light: 'lit',
    edges: false,
    sunset: false,
    solidColor: '#d8be8a',
    bandFreq: 14.0,
    edgeColor: '#6b5b3e',
    edgeOpacity: 0.28,
    edgeScale: 1.0,
    secondary: 'rings',
  },
  uranus: {
    label: 'Uranus',
    level: 15,
    radius: 10.0,
    cameraRadius: null,
    spinSeconds: 50,
    base: 'bands',
    detail: 'none',
    light: 'lit',
    edges: false,
    sunset: false,
    solidColor: '#8FD3E0',
    bandFreq: 5.0,
    edgeColor: '#3f7682',
    edgeOpacity: 0.24,
    edgeScale: 1.0,
    secondary: 'none',
    shape: { squishY: 0.975 },
  },
  neptune: {
    label: 'Neptune',
    level: 15,
    radius: 10.0,
    cameraRadius: null,
    spinSeconds: 48,
    base: 'bands',
    detail: 'mottle',
    light: 'lit',
    edges: false,
    sunset: false,
    solidColor: '#3F6FD4',
    bandFreq: 9.0,
    edgeColor: '#213a73',
    edgeOpacity: 0.24,
    edgeScale: 1.0,
    secondary: 'none',
    shape: { squishY: 0.98 },
  },
  pluto: {
    label: 'Pluto',
    level: 12,
    radius: 10.0,
    cameraRadius: null,
    spinSeconds: 150,
    base: 'solid',
    detail: 'mottle',
    light: 'lit',
    edges: true,
    sunset: false,
    solidColor: '#b59d88',
    bandFreq: 14.0,
    edgeColor: '#5c4d40',
    edgeOpacity: 0.28,
    edgeScale: 1.0,
    secondary: 'none',
  },
};

export const MOSS_CLOUD_DEF = {
  level: 10,
  scale: 1.02,
  driftSpeed: [0.03, 0.0, 0.02],
  spinSeconds: 180,
  opacity: 0.92,
  followsSpin: true,
};

export const MOSS_RING_DEF = {
  innerScale: 1.35,
  outerScale: 2.3,
  tiltOffset: 0,
  color: '#d8c39b',
  opacity: 0.78,
  segments: 72,
  followsSpin: false,
};

const MOSS_BASE_ID = { biomes: 0, bands: 1, solid: 2 };
const MOSS_DETAIL_ID = { none: 0, mottle: 1, craters: 2, swirl: 3 };
const MOSS_LIGHT_ID = { lit: 0, hardCut: 1, emissive: 2 };

function mossMakeDeformFn(shape) {
  if (!shape) return null;
  const squishY = shape.squishY !== undefined ? shape.squishY : 1.0;
  const [sx, sy, sz] = shape.stretch || [1, 1, 1];
  const lumpAmp = shape.lumpAmp || 0;
  const lumpFreq = shape.lumpFreq || 2.4;
  const seed = shape.lumpSeed || 0;
  const waistPinch = shape.waistPinch || 0;
  const waistWidth = shape.waistWidth || 0.35;
  const indents = (shape.indents || []).map((ind) => {
    const l = Math.hypot(ind.dir[0], ind.dir[1], ind.dir[2]) || 1;
    return {
      dx: ind.dir[0] / l,
      dy: ind.dir[1] / l,
      dz: ind.dir[2] / l,
      r2: Math.max(0.01, (ind.radius || 0.4) * (ind.radius || 0.4)),
      depth: ind.depth || 0.15,
    };
  });

  return (x, y, z, radius) => {
    const len = Math.hypot(x, y, z) || 1;
    const ux = x / len;
    const uy = y / len;
    const uz = z / len;
    let rScale = 1.0;

    if (lumpAmp !== 0) {
      const n1 = Math.sin(ux * lumpFreq + seed) * Math.cos(uy * lumpFreq * 1.15 - seed * 0.7) * Math.sin(uz * lumpFreq * 0.9 + seed * 1.3);
      const n2 = Math.cos(ux * lumpFreq * 1.9 - seed * 0.4 + uz * lumpFreq * 1.3) * Math.sin(uy * lumpFreq * 1.7 + seed);
      rScale += lumpAmp * (0.68 * n1 + 0.32 * n2);
    }

    if (waistPinch !== 0) {
      const w = (ux * ux) / Math.max(0.02, waistWidth * waistWidth);
      rScale *= 1.0 - waistPinch * Math.exp(-w);
    }

    for (let i = 0; i < indents.length; i++) {
      const ind = indents[i];
      const dot = ux * ind.dx + uy * ind.dy + uz * ind.dz;
      if (dot > 0) {
        const d2 = 2.0 * (1.0 - dot);
        rScale -= ind.depth * Math.exp(-d2 / ind.r2);
      }
    }

    rScale = Math.max(0.25, rScale);
    return [
      ux * radius * rScale * sx,
      uy * radius * rScale * sy * squishY,
      uz * radius * rScale * sz,
    ];
  };
}

export class MossBody {
  constructor(def, options = {}) {
    this.def = def;
    this.level = options.level !== undefined
      ? Math.max(0, Math.min(49, Math.floor(options.level)))
      : def.level;
    this._time = options.time || 0;
    this._sunDir = options.sunDir
      ? options.sunDir.clone().normalize()
      : new THREE.Vector3(1, 1, 1).normalize();
    this._ambient = options.ambient ? options.ambient.clone() : new THREE.Color(0x1e293b).multiplyScalar(0.25);
    this._backfill = options.backfill ? options.backfill.clone() : new THREE.Color(0x000000);

    this.state = {
      base: options.base !== undefined ? options.base : def.base,
      detail: options.detail !== undefined ? options.detail : def.detail,
      detailOn: options.detailOn !== undefined ? Boolean(options.detailOn) : (def.detail !== 'none'),
      light: options.light !== undefined ? options.light : def.light,
      secondary: options.secondary !== undefined ? options.secondary : def.secondary,
      secondaryOn: options.secondaryOn !== undefined ? Boolean(options.secondaryOn) : (def.secondary !== 'none'),
      edgesOn: options.edgesOn !== undefined ? Boolean(options.edgesOn) : Boolean(def.edges),
      sunsetOn: options.sunsetOn !== undefined ? Boolean(options.sunsetOn) : Boolean(def.sunset),
      cloudSunsetOn: options.cloudSunsetOn !== undefined ? Boolean(options.cloudSunsetOn) : true,
      ringShadowOn: options.ringShadowOn !== undefined ? Boolean(options.ringShadowOn) : true,
      rotateOn: options.rotateOn !== undefined ? Boolean(options.rotateOn) : (def.spinSeconds > 0),
    };

    this.root = new THREE.Group();
    this._disposables = [];
    this._secDisposables = [];
    this.secondaryMesh = null;
    this.cloudMat = null;
    this.ringMat = null;
    this._secFollowsSpin = true;

    const deformFn = mossMakeDeformFn(def.shape);
    const built = mossBuildSphere(this.level, def.radius, deformFn ? { deformFn } : {});
    this.faces = built.faces;
    this._disposables.push(built.geometry, built.edgesGeo);

    this.mainMat = mossCreateSurfaceMaterial({
      time: this._time,
      hexScale: (this.level + 1) / 0.64,
      sunDir: this._sunDir,
      solidColor: def.solidColor,
      bandFreq: def.bandFreq,
      ringInner: def.radius * MOSS_RING_DEF.innerScale,
      ringOuter: def.radius * MOSS_RING_DEF.outerScale,
    });
    this.mesh = new THREE.Mesh(built.geometry, this.mainMat);
    this.root.add(this.mesh);
    this._disposables.push(this.mainMat);

    const edgesMat = new THREE.LineBasicMaterial({
      color: def.edgeColor || '#334155',
      transparent: true,
      opacity: def.edgeOpacity !== undefined ? def.edgeOpacity : 0.4,
    });
    this.edgesLines = new THREE.LineSegments(built.edgesGeo, edgesMat);
    if (def.edgeScale && def.edgeScale !== 1.0) {
      this.edgesLines.scale.setScalar(def.edgeScale);
    }
    this.mesh.add(this.edgesLines);
    this._disposables.push(edgesMat);

    this._attachSecondary(this.state.secondary);
    this._applyState();
    this.root.userData.setLodAlpha = (a) => this.setLodAlpha(a);
  }

  _clearSecondary() {
    if (this.secondaryMesh) {
      this.root.remove(this.secondaryMesh);
      this.secondaryMesh = null;
    }
    for (const d of this._secDisposables) d.dispose();
    this._secDisposables = [];
    this.cloudMat = null;
    this.ringMat = null;
    this._secFollowsSpin = true;
  }

  _attachSecondary(secType) {
    const def = this.def;
    if (secType === 'clouds') {
      const c = MOSS_CLOUD_DEF;
      const cloudBuilt = mossBuildSphere(c.level, def.radius * c.scale, {
        colorFn: (x, y, z) => {
          const v = 0.5 + 0.5 * Math.sin(3.1 * x + 1.3) * Math.sin(2.7 * y + 0.4) * Math.sin(3.5 * z + 2.1)
            + 0.25 * Math.sin(7.3 * x + 5.0 * z);
          const g = Math.max(0, Math.min(1, v));
          return new THREE.Color(g, g, g);
        },
      });
      this.cloudMat = mossCreateCloudMaterial({
        time: this._time,
        sunDir: this._sunDir,
        driftSpeed: c.driftSpeed,
        opacity: c.opacity,
        sunset: this.state.cloudSunsetOn,
      });
      this.secondaryMesh = new THREE.Mesh(cloudBuilt.geometry, this.cloudMat);
      this._secFollowsSpin = Boolean(c.followsSpin);
      this.root.add(this.secondaryMesh);
      this._secDisposables.push(cloudBuilt.geometry, cloudBuilt.edgesGeo, this.cloudMat);
    } else if (secType === 'rings') {
      const r = MOSS_RING_DEF;
      const ringGeo = new THREE.RingGeometry(def.radius * r.innerScale, def.radius * r.outerScale, r.segments);
      this.ringMat = mossCreateRingMaterial({
        color: r.color,
        opacity: r.opacity,
        sunDir: this._sunDir,
        ambient: this._ambient,
        backfill: this._backfill,
        planetRadius: def.radius,
        ringShadow: this.state.ringShadowOn,
      });
      this.secondaryMesh = new THREE.Mesh(ringGeo, this.ringMat);
      this.secondaryMesh.rotation.x = Math.PI / 2 - r.tiltOffset;
      this._secFollowsSpin = Boolean(r.followsSpin);
      this.root.add(this.secondaryMesh);
      this._secDisposables.push(ringGeo, this.ringMat);
    } else if (secType === 'sunfx') {
      // Placeholder group for future flares / back glare
      this.secondaryMesh = new THREE.Group();
      this._secFollowsSpin = true;
      this.root.add(this.secondaryMesh);
    }
  }

  _applyState() {
    const st = this.state;
    const u = this.mainMat.uniforms;
    u.uBaseMode.value = MOSS_BASE_ID[st.base] ?? 0;
    u.uDetailMode.value = st.detailOn ? (MOSS_DETAIL_ID[st.detail] ?? 0) : 0;
    u.uLightMode.value = MOSS_LIGHT_ID[st.light] ?? 0;
    u.uSunset.value = st.sunsetOn ? 1.0 : 0.0;
    u.uSunDir.value.copy(this._sunDir);
    u.uAmbient.value.copy(this._ambient);
    u.uBackfill.value.copy(this._backfill);
    u.uRingShadow.value = (st.secondary === 'rings' && st.secondaryOn && st.ringShadowOn) ? 1.0 : 0.0;
    u.uSolidColor.value.set(this.def.solidColor || '#999999');
    u.uBandFreq.value = this.def.bandFreq || 14.0;

    if (this.edgesLines) this.edgesLines.visible = Boolean(st.edgesOn);
    if (this.secondaryMesh) this.secondaryMesh.visible = Boolean(st.secondaryOn);
    if (this.cloudMat) {
      this.cloudMat.uniforms.uSunDir.value.copy(this._sunDir);
      this.cloudMat.uniforms.uSunset.value = st.cloudSunsetOn ? 1.0 : 0.0;
    }
    if (this.ringMat) {
      this.ringMat.uniforms.uSunDir.value.copy(this._sunDir);
      this.ringMat.uniforms.uAmbient.value.copy(this._ambient);
      this.ringMat.uniforms.uBackfill.value.copy(this._backfill);
      this.ringMat.uniforms.uRingShadow.value = st.ringShadowOn ? 1.0 : 0.0;
    }
  }

  setState(patch = {}) {
    const prevSec = this.state.secondary;
    Object.assign(this.state, patch);
    if (patch.secondary !== undefined && patch.secondary !== prevSec) {
      this._clearSecondary();
      this._attachSecondary(this.state.secondary);
    }
    this._applyState();
  }

  setLighting({ sunDir, ambient, backfill } = {}) {
    if (sunDir) this._sunDir.copy(sunDir).normalize();
    if (ambient) this._ambient.copy(ambient);
    if (backfill) this._backfill.copy(backfill);
    this._applyState();
  }

  update(dt, time) {
    this._time = time;
    this.mainMat.uniforms.uTime.value = time;
    if (this.cloudMat) {
      this.cloudMat.uniforms.uTime.value = time;
      if (this.secondaryMesh && this.state.secondaryOn && MOSS_CLOUD_DEF.spinSeconds > 0) {
        this.secondaryMesh.rotation.y += dt * ((Math.PI * 2) / MOSS_CLOUD_DEF.spinSeconds);
      }
    }
    if (this.state.rotateOn) {
      const period = this.def.spinSeconds > 0 ? this.def.spinSeconds : 60;
      const target = this._secFollowsSpin ? this.root : this.mesh;
      target.rotation.y += dt * ((Math.PI * 2) / period);
    }
  }

  setLodAlpha(alpha) {
    const a = Math.max(0, Math.min(1, alpha));
    const ss = (lo, hi, x) => {
      const t = Math.max(0, Math.min(1, (x - lo) / (hi - lo)));
      return t * t * (3 - 2 * t);
    };
    const surfA = ss(0.0, 0.7, a);
    const edgeA = ss(0.7, 1.0, a);
    const cloudA = ss(0.3, 0.8, a);

    if (this.mainMat && this.mainMat.uniforms && this.mainMat.uniforms.uAlpha) {
      this.mainMat.uniforms.uAlpha.value = surfA;
      const needTransparent = surfA < 0.999;
      if (this.mainMat.transparent !== needTransparent) {
        this.mainMat.transparent = needTransparent;
        this.mainMat.depthWrite = !needTransparent;
      }
    }
    if (this.edgesLines && this.edgesLines.material) {
      const baseOp = this.def.edgeOpacity !== undefined ? this.def.edgeOpacity : 0.4;
      this.edgesLines.material.opacity = baseOp * edgeA;
      this.edgesLines.visible = Boolean(this.state.edgesOn) && edgeA > 0.002;
    }
    if (this.cloudMat && this.cloudMat.uniforms && this.cloudMat.uniforms.uAlpha) {
      this.cloudMat.uniforms.uAlpha.value = cloudA;
    }
    if (this.ringMat && this.ringMat.uniforms && this.ringMat.uniforms.uAlpha) {
      this.ringMat.uniforms.uAlpha.value = a;
    }
  }

  dispose() {
    this._clearSecondary();
    for (const d of this._disposables) d.dispose();
    this._disposables = [];
  }
}
