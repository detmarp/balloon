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

    const built = mossBuildSphere(this.level, def.radius);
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

  dispose() {
    this._clearSecondary();
    for (const d of this._disposables) d.dispose();
    this._disposables = [];
  }
}
