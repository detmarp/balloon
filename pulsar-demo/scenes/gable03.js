import * as THREE from '../../vendor/three/three.module.min.js';
import {
  gableCreateShoe01,
  GABLE_SHOES_01,
  gableBuildSculptedNoseGeo01,
  gableBuildCarvedHeadGeo01,
  gableBuildLipRimGeo01,
  gableBuildPaintedLipGeo01,
  gableBuildToothArchGeo01,
  gableBuildEyebrowGeo01,
} from './gable01.js';

// ============================================================================
// Generation 03 — Toolkit-Driven Full-Body Minifigures + Cyan Wireframe Rig
// ============================================================================
// Architecture:
//   1. Unified superellipse lofter (gableBuildLoftGeo03) + per-bone vertex-color
//      merger (gableMergeColoredGeos03) -> minimal draw calls per figure.
//   2. Real Gen-01 keeper shoes (GABLE_SHOES_01 #1,#3,#7,#10,#11,#15,#16).
//   3. Compact Clash-of-Clans head proportions (~80% height), relaxed closed
//      idle mouths, and sculpted tapered-lock clay hair (zero boxy helmets).
//   4. Explicit hierarchical skeleton rig shared with the cyan wireframe viewer.

// --- Core Toolkit Helpers ---

function gableBuildLoftGeo03(rings, segments = 14, { capTop = true, capBottom = true } = {}) {
  // rings: array of [y, rx, rz, p, zOff=0, xOff=0] ordered bottom-to-top (increasing y)
  const sampled = rings.map((r) => {
    const [y, rx, rz, p = 2.2, zOff = 0, xOff = 0] = r;
    const exp = 2 / p;
    const pts = new Array(segments);
    for (let k = 0; k < segments; k++) {
      const a = (k / segments) * Math.PI * 2;
      const ca = Math.cos(a);
      const sa = Math.sin(a);
      const sx = Math.sign(ca) * Math.pow(Math.abs(ca), exp);
      const sz = Math.sign(sa) * Math.pow(Math.abs(sa), exp);
      pts[k] = [xOff + sx * rx, y, zOff + sz * rz];
    }
    return pts;
  });

  const pos = [];
  const pushTri = (a, b, c) => pos.push(a[0], a[1], a[2], b[0], b[1], b[2], c[0], c[1], c[2]);

  for (let ri = 0; ri < sampled.length - 1; ri++) {
    const r0 = sampled[ri];
    const r1 = sampled[ri + 1];
    for (let k = 0; k < segments; k++) {
      const kn = (k + 1) % segments;
      pushTri(r0[k], r1[k], r0[kn]);
      pushTri(r1[k], r1[kn], r0[kn]);
    }
  }

  if (capBottom) {
    const b0 = rings[0];
    const c = [b0[5] || 0, b0[0], b0[4] || 0];
    const r = sampled[0];
    for (let k = 0; k < segments; k++) {
      const kn = (k + 1) % segments;
      pushTri(c, r[k], r[kn]);
    }
  }
  if (capTop) {
    const t0 = rings[rings.length - 1];
    const c = [t0[5] || 0, t0[0], t0[4] || 0];
    const r = sampled[sampled.length - 1];
    for (let k = 0; k < segments; k++) {
      const kn = (k + 1) % segments;
      pushTri(c, r[kn], r[k]);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.computeVertexNormals();
  return geo;
}

// Bake an array of { geo, color?, matrix?, smooth? } entries into one vertex-colored BufferGeometry.
// Entries with smooth: true average area-weighted vertex normals across shared positions within that entry.
function gableMergeColoredGeos03(entries) {
  const posOut = [];
  const normOut = [];
  const colOut = [];
  const vA = new THREE.Vector3();
  const vB = new THREE.Vector3();
  const vC = new THREE.Vector3();
  const e1 = new THREE.Vector3();
  const e2 = new THREE.Vector3();
  const n = new THREE.Vector3();
  const tmpCol = new THREE.Color();

  for (const entry of entries) {
    if (!entry || !entry.geo) continue;
    const g = entry.geo;
    const pAttr = g.getAttribute('position');
    if (!pAttr) continue;
    const cAttr = g.getAttribute('color');
    const idx = g.getIndex();
    const mat = entry.matrix || null;
    const useUniformColor = !cAttr || entry.forceColor;
    if (useUniformColor) tmpCol.set(entry.color || '#cccccc');

    const startIdx = posOut.length;
    const triCount = idx ? idx.count / 3 : pAttr.count / 3;
    const smoothMap = entry.smooth ? new Map() : null;
    const qKey = (x, y, z) => `${Math.round(x * 2000)},${Math.round(y * 2000)},${Math.round(z * 2000)}`;

    for (let t = 0; t < triCount; t++) {
      const i0 = idx ? idx.getX(t * 3) : t * 3;
      const i1 = idx ? idx.getX(t * 3 + 1) : t * 3 + 1;
      const i2 = idx ? idx.getX(t * 3 + 2) : t * 3 + 2;

      vA.fromBufferAttribute(pAttr, i0);
      vB.fromBufferAttribute(pAttr, i1);
      vC.fromBufferAttribute(pAttr, i2);
      if (mat) {
        vA.applyMatrix4(mat);
        vB.applyMatrix4(mat);
        vC.applyMatrix4(mat);
      }

      e1.subVectors(vB, vA);
      e2.subVectors(vC, vA);
      n.crossVectors(e1, e2); // area-weighted normal
      const len = n.length();
      if (smoothMap) {
        for (const v of [vA, vB, vC]) {
          const k = qKey(v.x, v.y, v.z);
          let acc = smoothMap.get(k);
          if (!acc) {
            acc = [0, 0, 0];
            smoothMap.set(k, acc);
          }
          acc[0] += n.x; acc[1] += n.y; acc[2] += n.z;
        }
      }
      if (len > 1e-9) n.divideScalar(len);
      else n.set(0, 1, 0);

      posOut.push(vA.x, vA.y, vA.z, vB.x, vB.y, vB.z, vC.x, vC.y, vC.z);
      normOut.push(n.x, n.y, n.z, n.x, n.y, n.z, n.x, n.y, n.z);

      if (useUniformColor) {
        colOut.push(tmpCol.r, tmpCol.g, tmpCol.b, tmpCol.r, tmpCol.g, tmpCol.b, tmpCol.r, tmpCol.g, tmpCol.b);
      } else {
        colOut.push(
          cAttr.getX(i0), cAttr.getY(i0), cAttr.getZ(i0),
          cAttr.getX(i1), cAttr.getY(i1), cAttr.getZ(i1),
          cAttr.getX(i2), cAttr.getY(i2), cAttr.getZ(i2)
        );
      }
    }

    if (smoothMap) {
      for (let i = startIdx; i < posOut.length; i += 3) {
        const acc = smoothMap.get(qKey(posOut[i], posOut[i + 1], posOut[i + 2]));
        if (acc) {
          const l = Math.hypot(acc[0], acc[1], acc[2]) || 1;
          normOut[i] = acc[0] / l;
          normOut[i + 1] = acc[1] / l;
          normOut[i + 2] = acc[2] / l;
        }
      }
    }
    if (!entry.keepSource) g.dispose();
  }

  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.Float32BufferAttribute(posOut, 3));
  out.setAttribute('normal', new THREE.Float32BufferAttribute(normOut, 3));
  out.setAttribute('color', new THREE.Float32BufferAttribute(colOut, 3));
  return out;
}

function gableMat4(x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, sx = 1, sy = 1, sz = 1) {
  const m = new THREE.Matrix4();
  const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz));
  m.compose(new THREE.Vector3(x, y, z), q, new THREE.Vector3(sx, sy, sz));
  return m;
}

// --- Real Gen-01 Keeper Shoe Mapping (0-indexed into GABLE_SHOES_01) ---
const GABLE_KEEPER_SHOE_IDX_03 = {
  loaf: 0,       // Red — Loaf Dome
  sneaker: 2,    // Yellow — Classic Sneaker
  runner: 6,     // Cyan — Running Shoe
  chelsea: 9,    // Indigo — Chelsea Boot
  clashBoot: 10, // Purple — Clash Fantasy Boot
  workBoot: 14,  // Brown — Work Boot
  chukka: 15,    // Tan — Desert Chukka
};

// --- Clash-of-Clans Sculpted Tapered-Lock Hair Builder ---

// Build a single sculpted 3D curved hair lock along a 3D spine curve `pts`,
// with per-station elliptical cross-section `[ra, rb]` tapering cleanly to a point at the tip.
function gableBuildHairLockGeo03(pts, radii, segs = 6) {
  const n = pts.length;
  const vecs = pts.map((p) => new THREE.Vector3(p[0], p[1], p[2]));
  const rings = [];

  let prevBinorm = null;
  for (let i = 0; i < n; i++) {
    const t = new THREE.Vector3();
    if (i === 0) t.subVectors(vecs[1], vecs[0]);
    else if (i === n - 1) t.subVectors(vecs[n - 1], vecs[n - 2]);
    else t.subVectors(vecs[i + 1], vecs[i - 1]);
    if (t.lengthSq() < 1e-10) t.set(0, 1, 0);
    else t.normalize();

    let sideA;
    if (!prevBinorm) {
      const ref = Math.abs(t.y) < 0.85 ? new THREE.Vector3(0, 1, 0) : new THREE.Vector3(0, 0, 1);
      sideA = new THREE.Vector3().crossVectors(t, ref).normalize();
    } else {
      // Parallel transport to prevent twist
      sideA = prevBinorm.clone().addScaledVector(t, -prevBinorm.dot(t));
      if (sideA.lengthSq() < 1e-8) sideA.set(1, 0, 0);
      else sideA.normalize();
    }
    const sideB = new THREE.Vector3().crossVectors(t, sideA).normalize();
    prevBinorm = sideA;

    const [ra, rb] = radii[i];
    const ring = new Array(segs);
    for (let k = 0; k < segs; k++) {
      const a = (k / segs) * Math.PI * 2;
      const ca = Math.cos(a) * ra;
      const sa = Math.sin(a) * rb;
      ring[k] = [
        vecs[i].x + sideA.x * ca + sideB.x * sa,
        vecs[i].y + sideA.y * ca + sideB.y * sa,
        vecs[i].z + sideA.z * ca + sideB.z * sa,
      ];
    }
    rings.push(ring);
  }

  const pos = [];
  const pushTri = (a, b, c) => pos.push(a[0], a[1], a[2], b[0], b[1], b[2], c[0], c[1], c[2]);

  for (let i = 0; i < n - 1; i++) {
    const r0 = rings[i];
    const r1 = rings[i + 1];
    for (let k = 0; k < segs; k++) {
      const kn = (k + 1) % segs;
      // r0 -> r1 is +tangent; cross(sideA, sideB) = +tangent => r0[k], r0[kn], r1[k] faces OUTWARD!
      pushTri(r0[k], r0[kn], r1[k]);
      pushTri(r1[k], r0[kn], r1[kn]);
    }
  }

  // Cap root (-tangent) and tip (+tangent)
  const pStart = pts[0];
  const pEnd = pts[n - 1];
  for (let k = 0; k < segs; k++) {
    const kn = (k + 1) % segs;
    pushTri(pStart, rings[0][kn], rings[0][k]);
    pushTri(pEnd, rings[n - 1][k], rings[n - 1][kn]);
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.computeVertexNormals();
  return geo;
}

// Single continuous watertight flat-shaded head with:
// - Odd vertical slices (S = 27) placing a flat symmetric quad strip dead-center down the face
// - Continuous T-shape: proud lower forehead/brow bar -> nasion indent -> seamless nasal bridge -> integrated nose tip (zero seam!)
// - Closer, deeper carved almond eye sockets flanking the nasal stem
// - Trapezoid /--\ mouth slit with flat center quad plateau
// - Warm flushy rosy cheek blush baked into vertex colors
function gableBuildCarvedHeadGeo03(spec) {
  const S = 27; // Odd slice count -> center quad strip [frontL=6, frontR=7] straddles x = 0 symmetrically
  const R = 18;
  const frontL = 6; // +X edge of center strip
  const frontR = 7; // -X edge of center strip

  const H = spec.height || 0.44;
  const rxBase = spec.rx || 0.236;
  const rzBase = spec.rz || 0.218;
  const p = spec.p || 2.1;
  const exp = 2 / p;
  const capBot = spec.capBot !== undefined ? spec.capBot : 0.30;
  const capTop = spec.capTop !== undefined ? spec.capTop : 0.34;
  const flatTop = spec.flatTop || 0;
  const topScale = spec.topScale !== undefined ? spec.topScale : 0.78;
  const botScale = spec.botScale !== undefined ? spec.botScale : 0.98;
  const chinTaper = spec.chinTaper !== undefined ? spec.chinTaper : 0.08;
  const jawFwd = spec.jawFwd !== undefined ? spec.jawFwd : 0.022;
  const chinDrop = spec.chinDrop !== undefined ? spec.chinDrop : 0.024;
  const chinFwd = spec.chinFwd !== undefined ? spec.chinFwd : 0.028;
  const chinTipFwd = spec.chinTipFwd !== undefined ? spec.chinTipFwd : 0.024;
  const chinPoint = spec.chinPoint !== undefined ? spec.chinPoint : 0.010;
  const craniumBack = spec.craniumBack !== undefined ? spec.craniumBack : 0.020;
  const cheekBone = spec.cheekBone !== undefined ? spec.cheekBone : 0.024;
  const browShelf = spec.browShelf !== undefined ? spec.browShelf : 0.028;
  const nasionIndent = spec.nasionIndent !== undefined ? spec.nasionIndent : 0.014;
  const noseBridgeRise = spec.noseBridgeRise !== undefined ? spec.noseBridgeRise : 0.022;
  const noseTipFwd = spec.noseTipFwd !== undefined ? spec.noseTipFwd : 0.038;
  const noseTipWidth = spec.noseTipWidth !== undefined ? spec.noseTipWidth : 0.022;
  const socketDepth = spec.socketDepth !== undefined ? spec.socketDepth : 0.032;
  const templePinch = spec.templePinch !== undefined ? spec.templePinch : 0.010;

  const wrapPi = (a) => {
    let x = a;
    while (x > Math.PI) x -= Math.PI * 2;
    while (x < -Math.PI) x += Math.PI * 2;
    return x;
  };
  const gauss = (d, s) => Math.exp(-(d * d) / (2 * s * s));

  // Odd mouthStrips (default 3 -> k = 5..8) so the center quad [6, 7] is the exact flat horizontal center plateau!
  const mouthStrips = spec.mouthStrips || 3;
  const rM = spec.mouthRow !== undefined ? spec.mouthRow : 5;
  const kM0 = frontL - Math.floor((mouthStrips - 1) / 2);
  const kM1 = kM0 + mouthStrips;
  const topArch = spec.topArch || 0.0;
  const botDrop = spec.botDrop !== undefined ? spec.botDrop : 0.008;
  const mouthDepth = spec.mouthDepth !== undefined ? spec.mouthDepth : 0.016;
  const cornerDrop = spec.cornerDrop !== undefined ? spec.cornerDrop : 0.010;
  const mouthWidthScale = spec.mouthWidthScale !== undefined ? spec.mouthWidthScale : 0.72;

  const rE = spec.eyeRow !== undefined ? spec.eyeRow : 8;
  // Symmetric eye spans flanking the center nasal bridge strip [frontL=6, frontR=7]
  const eyeSpans = [
    { k0: frontL - 3, k1: frontL - 1, dir: 1 },  // +X eye: k = 3..5, center 4
    { k0: frontR + 1, k1: frontR + 3, dir: -1 }, // -X eye: k = 8..10, center 9
  ];
  const eyeTopArch = spec.eyeTopArch !== undefined ? spec.eyeTopArch : H * 0.072;
  const eyeBotDrop = spec.eyeBotDrop !== undefined ? spec.eyeBotDrop : H * 0.036;
  const eyeDepth = spec.eyeDepth !== undefined ? spec.eyeDepth : H * 0.115;

  // 1. Sample continuous modified-capsule grid + per-vertex warm blush weight
  const topCapH = capTop * H * (1 - flatTop * 0.45);
  const topYMax = (1 - capTop) * H + topCapH;
  const botPole = [0, -chinDrop * 0.22, jawFwd * 0.55];
  const topPole = [0, topYMax, -craniumBack * 0.2];
  const grid = new Array(R + 1);
  const blushGrid = new Array(R + 1);
  grid[0] = Array.from({ length: S }, () => botPole);
  grid[R] = Array.from({ length: S }, () => topPole);
  blushGrid[0] = new Array(S).fill(0);
  blushGrid[R] = new Array(S).fill(0);

  for (let r = 1; r < R; r++) {
    const v = r / R;
    let y;
    let radScale;
    if (v < capBot) {
      const t = v / capBot;
      const theta = (1 - t) * (Math.PI / 2);
      y = capBot * H * (1 - Math.sin(theta));
      radScale = Math.cos(theta);
    } else if (v > 1 - capTop) {
      const t = (v - (1 - capTop)) / capTop;
      const theta = t * (Math.PI / 2);
      const sPow = 1 - flatTop * 0.62;
      const cPow = 1 - flatTop * 0.48;
      y = (1 - capTop) * H + topCapH * Math.pow(Math.sin(theta), sPow);
      radScale = Math.pow(Math.cos(theta), cPow);
    } else {
      y = v * H;
      radScale = 1.0;
    }

    const verticalMix = botScale + (topScale - botScale) * v;
    const jawMod = 1 + chinTaper * gauss(v - 0.22, 0.16);
    const rx = rxBase * radScale * verticalMix * jawMod;
    const rz = rzBase * radScale * verticalMix * (1 + chinTaper * 0.35 * gauss(v - 0.22, 0.16));

    const ring = new Array(S);
    const bRing = new Array(S);
    for (let k = 0; k < S; k++) {
      // Shift angle by half a slice around +Z (pi/2) so k=6 (+X) and k=7 (-X) straddle x=0 symmetrically
      const a = Math.PI / 2 + ((k - (frontL + 0.5)) / S) * Math.PI * 2;
      const ca = Math.cos(a);
      const sa = Math.sin(a);
      const sx = Math.sign(ca) * Math.pow(Math.abs(ca), exp);
      const sz = Math.sign(sa) * Math.pow(Math.abs(sa), exp);

      let x = sx * rx;
      let z = sz * rz;
      let py = y;

      const dFront = wrapPi(a - Math.PI / 2);
      const frontCos = Math.cos(dFront);
      const frontMask = Math.max(0, frontCos);
      const backMask = Math.max(0, -frontCos);

      const lowerWeight = Math.max(0, 1 - v / 0.50);
      py -= chinDrop * frontCos * lowerWeight * lowerWeight;

      // Wider jaw + stronger forward chin prominence + focused chin-tip point forward
      const jawWiden = gauss(Math.abs(dFront) - 0.52, 0.30) * gauss(v - 0.20, 0.10) * radScale;
      x += Math.sign(sx) * 0.018 * jawWiden;
      const chinMask = gauss(dFront, 0.40) * gauss(v - 0.14, 0.072);
      z += chinFwd * chinMask;
      py -= chinPoint * chinMask;
      const chinTipMask = gauss(dFront, 0.18) * gauss(v - 0.10, 0.045);
      z += chinTipFwd * chinTipMask;

      z += jawFwd * frontMask * frontMask * gauss(v - 0.22, 0.15) * radScale;
      z -= craniumBack * backMask * gauss(v - 0.60, 0.22) * radScale;

      // Full cheeks
      const cheekMask = gauss(Math.abs(dFront) - 0.56, 0.26) * gauss(v - 0.34, 0.11) * radScale;
      x += Math.sign(sx) * cheekBone * cheekMask;
      z += cheekBone * 0.85 * cheekMask;

      // Rosy warm cheek blush
      bRing[k] = gauss(Math.abs(dFront) - 0.46, 0.24) * gauss(v - 0.33, 0.085) * frontMask;

      // Continuous T-shape forehead crossbar -> nasion indent -> vertical nasal bridge
      const browBar = gauss(dFront, 0.58) * frontMask * gauss(v - (rE / R + 0.115), 0.062) * radScale;
      const nasionDip = gauss(dFront, 0.18) * gauss(v - (rE / R + 0.045), 0.042) * radScale;
      z += browShelf * browBar - nasionIndent * nasionDip;

      // Deeper sunken eye hollows tucked cleanly under the T crossbar & flanking the nasal stem
      const sockL = gauss(dFront + 0.32, 0.15);
      const sockR = gauss(dFront - 0.32, 0.15);
      const sockMask = (sockL + sockR) * gauss(v - (rE / R), 0.085) * radScale;
      z -= socketDepth * sockMask;

      const templeMask = gauss(Math.abs(dFront) - 1.12, 0.24) * gauss(v - 0.56, 0.12) * radScale;
      x -= Math.sign(sx) * templePinch * templeMask;

      ring[k] = [x, py, z];
    }
    grid[r] = ring;
    blushGrid[r] = bRing;
  }

  // Base T-bridge subtle shaping on coarse grid (fine nose/bridge/nostril sculpting happens inside the watertight 6x6 patch below)
  if (spec.nose === 'integrated') {
    for (const k of [frontL, frontR]) {
      grid[rE + 1][k][0] *= 0.78; // pinched nasion at top border of nose patch (r = 9)
    }
  }

  // Pull eye-row columns closer together & sink them behind the T-ridge
  for (const { k0, k1 } of eyeSpans) {
    for (let k = k0; k <= k1; k++) {
      grid[rE][k][0] *= 0.62;
      grid[rE][k][2] -= 0.008;
    }
  }
  // Mouth span: scale outer corners & pull inner center-strip edges slightly closer for a crisp flat center plateau
  for (let k = kM0; k <= kM1; k++) {
    const isInner = k > kM0 && k < kM1;
    grid[rM][k][0] *= isInner ? mouthWidthScale * 0.90 : mouthWidthScale;
  }

  // 2. Trapezoid /--\ mouth slit on row rM:
  //    Right corner (kM0) -> flat horizontal center strip [frontL, frontR] -> left corner (kM1)
  const mBot = grid[rM].slice();
  const mTop = grid[rM].slice();
  const mInBot = grid[rM].slice();
  const mInTop = grid[rM].slice();
  const mBaseY = (grid[rM][kM0][1] + grid[rM][kM1][1]) * 0.5 + 0.006;
  const mCornerY = mBaseY - cornerDrop;
  grid[rM][kM0][1] = mCornerY;
  grid[rM][kM1][1] = mCornerY;
  mBot[kM0] = mTop[kM0] = mInBot[kM0] = mInTop[kM0] = grid[rM][kM0];
  mBot[kM1] = mTop[kM1] = mInBot[kM1] = mInTop[kM1] = grid[rM][kM1];

  for (let k = kM0 + 1; k < kM1; k++) {
    const p0 = grid[rM][k];
    const u = ((k - kM0) / mouthStrips) * 2 - 1;
    const arch = 1 - u * u;
    const yT = mBaseY + topArch * arch;
    const yB = mBaseY - botDrop * (0.78 + 0.22 * arch);
    const depth = mouthDepth * Math.sqrt(Math.max(0.15, arch));
    mTop[k] = [p0[0], yT, p0[2]];
    mBot[k] = [p0[0], yB, p0[2]];
    mInTop[k] = [p0[0] * 0.88, yT - (yT - yB) * 0.16, p0[2] - depth];
    mInBot[k] = [p0[0] * 0.88, yB + (yT - yB) * 0.16, p0[2] - depth];
  }

  // Carved eye holes on row rE
  const eBot = grid[rE].slice();
  const eTop = grid[rE].slice();
  const eInBot = grid[rE].slice();
  const eInTop = grid[rE].slice();
  const eyeCenters = [];
  const eyeTopCurves = [];

  for (const { k0, k1 } of eyeSpans) {
    const cY = (grid[rE][k0][1] + grid[rE][k1][1]) * 0.5;
    grid[rE][k0][1] = cY;
    grid[rE][k1][1] = cY;
    eBot[k0] = eTop[k0] = eInBot[k0] = eInTop[k0] = grid[rE][k0];
    eBot[k1] = eTop[k1] = eInBot[k1] = eInTop[k1] = grid[rE][k1];

    const span = k1 - k0;
    const topC = [grid[rE][k0]];
    for (let k = k0 + 1; k < k1; k++) {
      const p0 = grid[rE][k];
      const u = ((k - k0) / span) * 2 - 1;
      const arch = 1 - u * u;
      const yT = cY + eyeTopArch * arch;
      const yB = cY - eyeBotDrop * arch;
      eTop[k] = [p0[0], yT, p0[2]];
      eBot[k] = [p0[0], yB, p0[2]];
      eInTop[k] = [p0[0], yT - (yT - yB) * 0.10, p0[2] - eyeDepth];
      eInBot[k] = [p0[0], yB + (yT - yB) * 0.10, p0[2] - eyeDepth];
      topC.push(eTop[k]);
      eyeCenters.push({
        x: p0[0],
        y: (yT + yB) * 0.5,
        rimZ: p0[2],
        topY: yT,
        openW: Math.abs(grid[rE][k1][0] - grid[rE][k0][0]),
        openH: yT - yB,
      });
    }
    topC.push(grid[rE][k1]);
    eyeTopCurves.push(topC);
  }

  // 3. Emit flat-shaded watertight 2-manifold head with MIRRORED quad diagonals across x = 0
  const headCol = new THREE.Color(spec.color);
  const blushCol = new THREE.Color(spec.blushColor || '#f07c74');
  const cavCol = new THREE.Color('#6b2028');
  const lidRimCol = new THREE.Color(spec.color).multiplyScalar(0.62);
  const sockBackCol = new THREE.Color('#2a2024');
  const tmpC0 = new THREE.Color();
  const tmpC1 = new THREE.Color();
  const tmpC2 = new THREE.Color();
  const pos = [];
  const norm = [];
  const col = [];

  const skinColorAt = (out, bWeight) => out.copy(headCol).lerp(blushCol, Math.min(0.30, bWeight * 0.32));

  const pushTriVertCol = (p0, p1, p2, c0, c1, c2) => {
    const e1x = p1[0] - p0[0], e1y = p1[1] - p0[1], e1z = p1[2] - p0[2];
    const e2x = p2[0] - p0[0], e2y = p2[1] - p0[1], e2z = p2[2] - p0[2];
    let nx = e1y * e2z - e1z * e2y;
    let ny = e1z * e2x - e1x * e2z;
    let nz = e1x * e2y - e1y * e2x;
    const len = Math.hypot(nx, ny, nz) || 1;
    nx /= len; ny /= len; nz /= len;
    pos.push(p0[0], p0[1], p0[2], p1[0], p1[1], p1[2], p2[0], p2[1], p2[2]);
    norm.push(nx, ny, nz, nx, ny, nz, nx, ny, nz);
    col.push(c0.r, c0.g, c0.b, c1.r, c1.g, c1.b, c2.r, c2.g, c2.b);
  };
  const pushTriFlat = (p0, p1, p2, c) => pushTriVertCol(p0, p1, p2, c, c, c);
  const pushQuadFlat = (a, b, c, d, color) => {
    pushTriFlat(a, b, d, color);
    pushTriFlat(b, c, d, color);
  };
  // Mirror quad diagonal across x = 0 so left & right flat-shaded facets are 100% symmetrical!
  const pushQuadSym = (p00, p01, p10, p11, c00, c01, c10, c11) => {
    const xMid = (p00[0] + p01[0] + p10[0] + p11[0]) * 0.25;
    if (xMid >= 0) {
      pushTriVertCol(p00, p10, p01, c00, c10, c01);
      pushTriVertCol(p10, p11, p01, c10, c11, c01);
    } else {
      pushTriVertCol(p00, p10, p11, c00, c10, c11);
      pushTriVertCol(p00, p11, p01, c00, c11, c01);
    }
  };

  for (let k = 0; k < S; k++) {
    const kn = (k + 1) % S;
    pushTriFlat(botPole, grid[1][k], grid[1][kn], headCol);
    pushTriFlat(topPole, grid[R - 1][kn], grid[R - 1][k], headCol);
  }

  // Local high-density nose/bridge/nostril patch window: 3 coarse cols (k=5..7) x 3 coarse rows (r=6..8)
  const useNosePatch = spec.nose === 'integrated';
  const npR0 = rE - 2; // 6 (philtrum / under-nose)
  const npR1 = rE + 1; // 9 (nasion under brow bar)
  const npK0 = frontL - 1; // 5 (+X inner-eye / cheek border)
  const npK1 = frontR + 1; // 8 (-X inner-eye / cheek border)

  for (let r = 1; r < R - 1; r++) {
    for (let k = 0; k < S; k++) {
      if (useNosePatch && r >= npR0 && r < npR1 && k >= npK0 && k < npK1) continue;
      const kn = (k + 1) % S;
      const p00 = r === rM ? mTop[k] : (r === rE ? eTop[k] : grid[r][k]);
      const p01 = r === rM ? mTop[kn] : (r === rE ? eTop[kn] : grid[r][kn]);
      const p10 = r + 1 === rM ? mBot[k] : (r + 1 === rE ? eBot[k] : grid[r + 1][k]);
      const p11 = r + 1 === rM ? mBot[kn] : (r + 1 === rE ? eBot[kn] : grid[r + 1][kn]);
      const c00 = skinColorAt(tmpC0, blushGrid[r][k]).clone();
      const c01 = skinColorAt(tmpC1, blushGrid[r][kn]).clone();
      const c10 = skinColorAt(tmpC2, blushGrid[r + 1][k]).clone();
      const c11 = skinColorAt(new THREE.Color(), blushGrid[r + 1][kn]);
      pushQuadSym(p00, p01, p10, p11, c00, c01, c10, c11);
    }
  }

  // Watertight local nose/bridge/nostril patch: FNX = 7 cols (3+1+3) x FNY = 6 rows over the 3x3 coarse window (k=5..8, r=6..9).
  // Preserves the flat center vertical quad strip [fk=3..4] unbroken from forehead -> bridge -> nose tip -> philtrum,
  // while adding dedicated nostril bulb columns [fk=2, fk=5] AND outer alar crease troughs [fk=1, fk=6] so each nostril has a real rounded top curve!
  if (useNosePatch) {
    const FNX = 7; // fk = 0 (k=5), 1 (5.33 crease), 2 (5.67 nostril bulb), 3 (k=6 center+), 4 (k=7 center-), 5 (7.33 nostril bulb), 6 (7.67 crease), 7 (k=8)
    const FNY = 6; // fr = 0..6 (2x vertical subdivision over r = 6..9)
    const fp = Array.from({ length: FNY + 1 }, () => new Array(FNX + 1));
    const fc = Array.from({ length: FNY + 1 }, () => new Array(FNX + 1));

    const bilerp3 = (a, b, c, d, u, v) => [
      (1 - u) * (1 - v) * a[0] + u * (1 - v) * b[0] + (1 - u) * v * c[0] + u * v * d[0],
      (1 - u) * (1 - v) * a[1] + u * (1 - v) * b[1] + (1 - u) * v * c[1] + u * v * d[1],
      (1 - u) * (1 - v) * a[2] + u * (1 - v) * b[2] + (1 - u) * v * c[2] + u * v * d[2],
    ];
    const bilerp1 = (a, b, c, d, u, v) =>
      (1 - u) * (1 - v) * a + u * (1 - v) * b + (1 - u) * v * c + u * v * d;

    const colMap = [
      [0, 0.0],     // fk=0 -> k=5
      [0, 1 / 3],   // fk=1 -> right alar crease / cheek trough
      [0, 2 / 3],   // fk=2 -> right nostril bulb
      [1, 0.0],     // fk=3 -> k=6 (+X edge of flat center strip)
      [1, 1.0],     // fk=4 -> k=7 (-X edge of flat center strip)
      [2, 1 / 3],   // fk=5 -> left nostril bulb
      [2, 2 / 3],   // fk=6 -> left alar crease / cheek trough
      [2, 1.0],     // fk=7 -> k=8
    ];

    for (let fr = 0; fr <= FNY; fr++) {
      const cr = Math.min(2, Math.floor(fr / 2));
      const fv = (fr - cr * 2) * 0.5;
      const rA = npR0 + cr;
      const rB = rA + 1;
      for (let fk = 0; fk <= FNX; fk++) {
        const [ck, fu] = colMap[fk];
        const kA = npK0 + ck;
        const kB = kA + 1;
        fp[fr][fk] = bilerp3(grid[rA][kA], grid[rA][kB], grid[rB][kA], grid[rB][kB], fu, fv);
        const bw = bilerp1(blushGrid[rA][kA], blushGrid[rA][kB], blushGrid[rB][kA], blushGrid[rB][kB], fu, fv);
        fc[fr][fk] = skinColorAt(new THREE.Color(), bw);
      }
    }

    // Sculpt interior vertices (fr = 1..5, fk = 1..6) symmetrically:
    // - fk = 3,4: narrow unbroken flat center bridge -> cute nose tip
    // - fk = 2,5: tight narrow bridge wall on fr=3..5, stepping out into a tight rounded nostril bulb on fr=1..2
    // - fk = 1,6: flush cheek edge tucked tight outside the nostril bulb (dz=0 on fr=1..2 so no wide horizontal shadow!)
    const noseProfile = {
      5: { center: [0.008,  0.000,  0.008], bulb: [0.015,  0.000,  0.000], crease: [0.032,  0.000, -0.003] }, // narrow under brow
      4: { center: [0.0065, 0.000,  0.015], bulb: [0.013,  0.000,  0.001], crease: [0.030,  0.000, -0.006] }, // tight narrow bridge
      3: { center: [0.0075, 0.000,  0.021], bulb: [0.014,  0.000,  0.008], crease: [0.026,  0.000, -0.002] }, // slim lower bridge flowing into nostril
      2: { center: [0.009, -0.001,  0.028], bulb: [0.016,  0.000,  0.014], crease: [0.025,  0.000,  0.001] }, // smooth upper nostril slope
      1: { center: [0.009, -0.002,  0.033], bulb: [0.020, -0.001,  0.028], crease: [0.023,  0.000,  0.000] }, // convex nostril bulb peak on fr=1
    };
    for (let fr = 1; fr <= 5; fr++) {
      const prof = noseProfile[fr];
      for (const fk of [3, 4]) {
        const sign = fk === 3 ? 1 : -1;
        fp[fr][fk][0] = sign * prof.center[0];
        fp[fr][fk][1] += prof.center[1];
        fp[fr][fk][2] += prof.center[2];
      }
      for (const fk of [2, 5]) {
        const sign = fk === 2 ? 1 : -1;
        fp[fr][fk][0] = sign * prof.bulb[0];
        fp[fr][fk][1] += prof.bulb[1];
        fp[fr][fk][2] += prof.bulb[2];
      }
      for (const fk of [1, 6]) {
        const sign = fk === 1 ? 1 : -1;
        fp[fr][fk][0] = sign * prof.crease[0];
        fp[fr][fk][1] += prof.crease[1];
        fp[fr][fk][2] += prof.crease[2];
      }
    }

    // Emit inner 5x4 fine quads (fr = 1..4, fk = 1..5) with mirrored diagonals;
    // on the nostril wing quads (fr=1, fk=1 & fk=5), align the diagonal from outer-bottom nostril corner to top nostril dome for a convex curve!
    for (let fr = 1; fr < FNY - 1; fr++) {
      for (let fk = 1; fk < FNX - 1; fk++) {
        const p00 = fp[fr][fk], p01 = fp[fr][fk + 1], p10 = fp[fr + 1][fk], p11 = fp[fr + 1][fk + 1];
        const c00 = fc[fr][fk], c01 = fc[fr][fk + 1], c10 = fc[fr + 1][fk], c11 = fc[fr + 1][fk + 1];
        if (fr === 1 && fk === 1) {
          // +X nostril wing: convex diagonal p00 (outer bottom) -> p11 (top nostril dome)
          pushTriVertCol(p00, p10, p11, c00, c10, c11);
          pushTriVertCol(p00, p11, p01, c00, c11, c01);
        } else if (fr === 1 && fk === 5) {
          // -X nostril wing: mirrored convex diagonal p10 (top nostril dome) -> p01 (outer bottom)
          pushTriVertCol(p00, p10, p01, c00, c10, c01);
          pushTriVertCol(p10, p11, p01, c10, c11, c01);
        } else {
          pushQuadSym(p00, p01, p10, p11, c00, c01, c10, c11);
        }
      }
    }

    // Stitch Bottom (fr=0->1) and Top (fr=5->6) borders cleanly to the 3 coarse edges [0..3], [3..4], [4..7]:
    // - Center strip [fk=3..4] is 1-to-1 with coarse center strip [k=6..7]
    pushQuadSym(fp[0][3], fp[0][4], fp[1][3], fp[1][4], fc[0][3], fc[0][4], fc[1][3], fc[1][4]);
    pushQuadSym(fp[5][3], fp[5][4], fp[6][3], fp[6][4], fc[5][3], fc[5][4], fc[6][3], fc[6][4]);
    // - Bottom right [0..3] & bottom left [4..7]: fan coarse cheek edge to FLUSH cheek vertex fp[1][1]/fp[1][6]
    //   so the cheek stays completely smooth with ZERO overhang shadow, and only the nostril/tip itself overhangs!
    pushTriVertCol(fp[0][0], fp[1][1], fp[0][3], fc[0][0], fc[1][1], fc[0][3]);
    pushTriVertCol(fp[1][1], fp[1][2], fp[0][3], fc[1][1], fc[1][2], fc[0][3]);
    pushTriVertCol(fp[1][2], fp[1][3], fp[0][3], fc[1][2], fc[1][3], fc[0][3]);
    pushTriVertCol(fp[0][4], fp[1][6], fp[0][7], fc[0][4], fc[1][6], fc[0][7]);
    pushTriVertCol(fp[0][4], fp[1][5], fp[1][6], fc[0][4], fc[1][5], fc[1][6]);
    pushTriVertCol(fp[0][4], fp[1][4], fp[1][5], fc[0][4], fc[1][4], fc[1][5]);
    // - Top right [0..3] & top left [4..7] coarse edges stitched to fr=5 (mirrored, zero T-junctions!)
    pushTriVertCol(fp[5][1], fp[6][0], fp[5][2], fc[5][1], fc[6][0], fc[5][2]);
    pushTriVertCol(fp[5][2], fp[6][0], fp[6][3], fc[5][2], fc[6][0], fc[6][3]);
    pushTriVertCol(fp[5][2], fp[6][3], fp[5][3], fc[5][2], fc[6][3], fc[5][3]);
    pushTriVertCol(fp[5][4], fp[6][4], fp[5][5], fc[5][4], fc[6][4], fc[5][5]);
    pushTriVertCol(fp[5][5], fp[6][4], fp[6][7], fc[5][5], fc[6][4], fc[6][7]);
    pushTriVertCol(fp[5][5], fp[6][7], fp[5][6], fc[5][5], fc[6][7], fc[5][6]);

    // Stitch Right (+X, fk=0->1) and Left (-X, fk=6->7) borders cleanly to the 3 coarse vertical edges (r=6..9):
    for (let cr = 0; cr < 3; cr++) {
      const rA = cr * 2;
      const rM = rA + 1;
      const rB = rA + 2;
      if (cr > 0) pushTriVertCol(fp[rA][0], fp[rM][1], fp[rA][1], fc[rA][0], fc[rM][1], fc[rA][1]);
      pushTriVertCol(fp[rA][0], fp[rB][0], fp[rM][1], fc[rA][0], fc[rB][0], fc[rM][1]);
      if (cr < 2) pushTriVertCol(fp[rB][0], fp[rB][1], fp[rM][1], fc[rB][0], fc[rB][1], fc[rM][1]);

      if (cr > 0) pushTriVertCol(fp[rA][6], fp[rM][6], fp[rA][7], fc[rA][6], fc[rM][6], fc[rA][7]);
      pushTriVertCol(fp[rM][6], fp[rB][7], fp[rA][7], fc[rM][6], fc[rB][7], fc[rA][7]);
      if (cr < 2) pushTriVertCol(fp[rM][6], fp[rB][6], fp[rB][7], fc[rM][6], fc[rB][6], fc[rB][7]);
    }
  }

  const emitPocket = (k0, k1, botArr, topArr, inBotArr, inTopArr, rimColor, backColor) => {
    for (let k = k0; k < k1; k++) {
      const km = k % S;
      const kn = (k + 1) % S;
      if (k === k0) {
        pushTriFlat(botArr[km], inBotArr[kn], botArr[kn], rimColor);
        pushTriFlat(inBotArr[km], inTopArr[kn], inBotArr[kn], backColor);
        pushTriFlat(inTopArr[km], topArr[kn], inTopArr[kn], rimColor);
      } else if (k === k1 - 1) {
        pushTriFlat(botArr[km], inBotArr[km], botArr[kn], rimColor);
        pushTriFlat(inBotArr[km], inTopArr[km], inBotArr[kn], backColor);
        pushTriFlat(inTopArr[km], topArr[km], inTopArr[kn], rimColor);
      } else {
        pushQuadFlat(botArr[km], inBotArr[km], inBotArr[kn], botArr[kn], rimColor);
        pushQuadFlat(inBotArr[km], inTopArr[km], inTopArr[kn], inBotArr[kn], backColor);
        pushQuadFlat(inTopArr[km], topArr[km], topArr[kn], inTopArr[kn], rimColor);
      }
    }
  };

  emitPocket(kM0, kM1, mBot, mTop, mInBot, mInTop, cavCol, cavCol);
  for (const { k0, k1 } of eyeSpans) {
    emitPocket(k0, k1, eBot, eTop, eInBot, eInTop, lidRimCol, sockBackCol);
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(norm, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));

  const lipCurveTop = [];
  const lipCurveBot = [];
  const inCurveTop = [];
  const inCurveBot = [];
  for (let k = kM0; k <= kM1; k++) {
    lipCurveTop.push(mTop[k]);
    lipCurveBot.push(mBot[k]);
    inCurveTop.push(mInTop[k]);
    inCurveBot.push(mInBot[k]);
  }
  const noseAnchorL = grid[rE - 1][frontL];
  const noseAnchorR = grid[rE - 1][frontR];

  return {
    geo,
    H: topYMax,
    lipCurveTop,
    lipCurveBot,
    inCurveTop,
    inCurveBot,
    eyeCenters,
    eyeTopCurves,
    eyeY: eyeCenters[0].y,
    eyeX: Math.abs(eyeCenters[0].x),
    eyeZ: eyeCenters[0].rimZ,
    noseY: (noseAnchorL[1] + noseAnchorR[1]) * 0.5,
    noseZ: (noseAnchorL[2] + noseAnchorR[2]) * 0.5,
  };
}

// Curved horseshoe upper tooth arch tucked cleanly inside the mouth cavity (never planar, never pokes through lips).
function gableBuildCurvedToothArchGeo03(lipCurveTop, height = 0.014) {
  const n = lipCurveTop.length;
  const pRight = lipCurveTop[0];
  const pLeft = lipCurveTop[n - 1];
  // Span half-width inset to 74% of mouth corner width so teeth stay safely inside the lip corners
  const halfW = Math.abs(pRight[0] - pLeft[0]) * 0.5 * 0.74;
  // Center front Y and Z taken from the inner upper lip plateau
  let midY = 0;
  let midZ = 0;
  const innerCount = Math.max(1, n - 2);
  for (let i = 1; i < n - 1; i++) {
    midY += lipCurveTop[i][1];
    midZ += lipCurveTop[i][2];
  }
  midY /= innerCount;
  midZ /= innerCount;

  const segs = 8;
  const thick = 0.008;
  const curveDepth = 0.022; // strong horseshoe curve into -Z toward the molars
  const zFront = midZ - 0.004; // tucked just behind the upper lip

  const topF = [], botF = [], topB = [], botB = [];
  for (let i = 0; i <= segs; i++) {
    // u from +1 (+X right side) to -1 (-X left side) so front faces wind outward (+Z)
    const u = 1 - (i / segs) * 2;
    const x = u * halfW;
    const z = zFront - curveDepth * u * u;
    // Subtle natural smile bite curve: front incisors hang slightly lower, side teeth curve gently up
    const biteH = height * (1.0 - 0.34 * u * u);
    const yTop = midY + 0.002;
    const yBot = midY - biteH;
    topF.push([x, yTop, z]);
    botF.push([x, yBot, z]);
    topB.push([x * 0.90, yTop, z - thick]);
    botB.push([x * 0.90, yBot + 0.001, z - thick]);
  }

  const pos = [];
  const pushTri = (a, b, c) => pos.push(a[0], a[1], a[2], b[0], b[1], b[2], c[0], c[1], c[2]);
  for (let i = 0; i < segs; i++) {
    // Front face (+Z outward)
    pushTri(botF[i], topF[i], botF[i + 1]);
    pushTri(topF[i], topF[i + 1], botF[i + 1]);
    // Back face (-Z)
    pushTri(botB[i], botB[i + 1], topB[i]);
    pushTri(topB[i], botB[i + 1], topB[i + 1]);
    // Bottom biting edge (-Y)
    pushTri(botF[i], botF[i + 1], botB[i]);
    pushTri(botB[i], botF[i + 1], botB[i + 1]);
    // Top gum edge (+Y)
    pushTri(topF[i], topB[i], topF[i + 1]);
    pushTri(topB[i], topB[i + 1], topF[i + 1]);
  }
  // End caps
  pushTri(botF[0], botB[0], topF[0]);
  pushTri(topF[0], botB[0], topB[0]);
  pushTri(botF[segs], topF[segs], botB[segs]);
  pushTri(topF[segs], topB[segs], botB[segs]);

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.computeVertexNormals();
  return geo;
}

// Bigger, wider, softly rounded-bottom sculpted nose (kept for optional non-integrated nose specs).
function gableBuildSoftNoseGeo03(sx = 1, sy = 1, sz = 1) {
  const rings = [
    [-0.006 * sy, 0.011 * sx, 0.015 * sz, 2.0,  0.004 * sz], // soft rounded underside tuck
    [ 0.002 * sy, 0.019 * sx, 0.026 * sz, 2.2,  0.011 * sz], // wider soft nose base
    [ 0.014 * sy, 0.017 * sx, 0.025 * sz, 2.1,  0.012 * sz], // nose tip bulb
    [ 0.034 * sy, 0.010 * sx, 0.017 * sz, 2.0,  0.003 * sz], // tapered bridge into T-stem
    [ 0.056 * sy, 0.006 * sx, 0.009 * sz, 2.0, -0.006 * sz], // seats smoothly into continuous bridge
  ];
  return gableBuildLoftGeo03(rings, 10, { capTop: true, capBottom: true });
}

// Crisp dark upper eyelash / eyeliner ribbon hugging the carved upper eyelid arch.
function gableBuildLashRimGeo03(topCurve, thick = 0.008) {
  const n = topCurve.length;
  const bot = [], top = [];
  for (let i = 0; i < n; i++) {
    const p = topCurve[i];
    const t = i / (n - 1);
    const w = 0.35 + 0.65 * Math.sin(t * Math.PI);
    bot.push([p[0], p[1] - 0.002 * w, p[2] + 0.003]);
    top.push([p[0], p[1] + thick * w, p[2] + 0.005]);
  }
  const pos = [];
  const pushTri = (a, b, c) => pos.push(a[0], a[1], a[2], b[0], b[1], b[2], c[0], c[1], c[2]);
  for (let i = 0; i < n - 1; i++) {
    pushTri(bot[i], top[i], bot[i + 1]);
    pushTri(top[i], top[i + 1], bot[i + 1]);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.computeVertexNormals();
  return geo;
}

// Finer subdivided lower lip band (2x horizontal + 2 vertical strips) for a soft pillowy lower lip.
function gableBuildSmoothLowerLipGeo03(curve, bandH = 0.014, outZ = 0.004) {
  const sub = [];
  for (let i = 0; i < curve.length - 1; i++) {
    const a = curve[i], b = curve[i + 1];
    sub.push(a);
    sub.push([(a[0] + b[0]) * 0.5, (a[1] + b[1]) * 0.5, (a[2] + b[2]) * 0.5]);
  }
  sub.push(curve[curve.length - 1]);

  const n = sub.length;
  const r0 = [], r1 = [], r2 = [];
  for (let i = 0; i < n; i++) {
    const p = sub[i];
    const t = i / (n - 1);
    const w = Math.sin(t * Math.PI);
    const wFull = Math.pow(w, 0.85);
    r0.push([p[0], p[1], p[2] + 0.0025]);
    r1.push([p[0], p[1] - bandH * 0.52 * wFull, p[2] + 0.0025 + outZ * wFull]);
    r2.push([p[0], p[1] - bandH * wFull, p[2] + 0.0015]);
  }

  const pos = [];
  const pushTri = (a, b, c) => pos.push(a[0], a[1], a[2], b[0], b[1], b[2], c[0], c[1], c[2]);
  for (let i = 0; i < n - 1; i++) {
    pushTri(r2[i], r1[i], r2[i + 1]);
    pushTri(r1[i], r1[i + 1], r2[i + 1]);
    pushTri(r1[i], r0[i], r1[i + 1]);
    pushTri(r0[i], r0[i + 1], r1[i + 1]);
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.computeVertexNormals();
  return geo;
}

// Reduced-poly (~75%) rounded full-coverage even bob shell with deeply AO-darkened interior (flat shaded).
function gableBuildBobHairGeo03(headH, rx, rz, color) {
  const S = 18;
  const R = 8;
  const padX = 1.16;
  const padZ = 1.16;
  const topH = headH * 1.12;
  const hemY = headH * 0.06;

  const wrapPi = (a) => {
    let x = a;
    while (x > Math.PI) x -= Math.PI * 2;
    while (x < -Math.PI) x += Math.PI * 2;
    return x;
  };

  const outer = new Array(R + 1);
  const inner = new Array(R + 1);
  const topPole = [0, topH, -0.014];
  const topPoleIn = [0, topH - 0.022, -0.014];

  for (let r = 0; r < R; r++) {
    const t = r / R;
    const ringOut = new Array(S);
    const ringIn = new Array(S);

    let radScale;
    let yBase;
    if (t > 0.55) {
      const u = (t - 0.55) / 0.45;
      const theta = u * (Math.PI / 2);
      radScale = Math.cos(theta);
      yBase = headH * 0.62 + (topH - headH * 0.62) * Math.sin(theta);
    } else {
      const u = t / 0.55;
      radScale = 0.94 + 0.08 * Math.sin(u * Math.PI * 0.65);
      yBase = hemY + (headH * 0.62 - hemY) * u;
    }

    for (let k = 0; k < S; k++) {
      const a = (k / S) * Math.PI * 2;
      const ca = Math.cos(a);
      const sa = Math.sin(a);
      const hemWave = r === 0 ? Math.sin(k * 3.0) * 0.008 : 0;
      const ox = ca * rx * padX * radScale;
      const oz = sa * rz * padZ * radScale - 0.014 * (1 - t * 0.3);
      const oy = yBase + hemWave;

      ringOut[k] = [ox, oy, oz];
      ringIn[k] = [ox * 0.88, oy + (r === 0 ? 0.008 : 0), oz * 0.88];
    }
    outer[r] = ringOut;
    inner[r] = ringIn;
  }
  outer[R] = Array.from({ length: S }, () => topPole);
  inner[R] = Array.from({ length: S }, () => topPoleIn);

  const isHairQuad = (r, k) => {
    const aMid = ((k + 0.5) / S) * Math.PI * 2;
    const dFront = Math.abs(wrapPi(aMid - Math.PI / 2));
    const openLimit = r >= 6 ? 0.0 : (r === 5 ? 0.56 : (r === 4 ? 0.76 : 0.88));
    return dFront >= openLimit;
  };

  const outCol = new THREE.Color(color);
  const rimCol = new THREE.Color(color).multiplyScalar(0.76);
  const aoCol = new THREE.Color(color).multiplyScalar(0.22);
  const pos = [];
  const norm = [];
  const col = [];

  const pushTriCol = (a, b, c, colorObj) => {
    const e1x = b[0] - a[0], e1y = b[1] - a[1], e1z = b[2] - a[2];
    const e2x = c[0] - a[0], e2y = c[1] - a[1], e2z = c[2] - a[2];
    let nx = e1y * e2z - e1z * e2y;
    let ny = e1z * e2x - e1x * e2z;
    let nz = e1x * e2y - e1y * e2x;
    const len = Math.hypot(nx, ny, nz) || 1;
    nx /= len; ny /= len; nz /= len;
    pos.push(a[0], a[1], a[2], b[0], b[1], b[2], c[0], c[1], c[2]);
    norm.push(nx, ny, nz, nx, ny, nz, nx, ny, nz);
    col.push(colorObj.r, colorObj.g, colorObj.b, colorObj.r, colorObj.g, colorObj.b, colorObj.r, colorObj.g, colorObj.b);
  };

  for (let k = 0; k < S; k++) {
    const kn = (k + 1) % S;
    pushTriCol(topPole, outer[R - 1][kn], outer[R - 1][k], outCol);
    pushTriCol(topPoleIn, inner[R - 1][k], inner[R - 1][kn], aoCol);
  }

  for (let r = 0; r < R - 1; r++) {
    for (let k = 0; k < S; k++) {
      if (!isHairQuad(r, k)) continue;
      const kn = (k + 1) % S;
      pushTriCol(outer[r][k], outer[r + 1][k], outer[r][kn], outCol);
      pushTriCol(outer[r + 1][k], outer[r + 1][kn], outer[r][kn], outCol);
      pushTriCol(inner[r][k], inner[r][kn], inner[r + 1][k], aoCol);
      pushTriCol(inner[r + 1][k], inner[r][kn], inner[r + 1][kn], aoCol);

      if (r === 0) {
        pushTriCol(outer[0][k], outer[0][kn], inner[0][k], rimCol);
        pushTriCol(inner[0][k], outer[0][kn], inner[0][kn], rimCol);
      }
      const kPrev = (k - 1 + S) % S;
      if (!isHairQuad(r, kPrev)) {
        pushTriCol(inner[r][k], outer[r][k], inner[r + 1][k], rimCol);
        pushTriCol(outer[r][k], outer[r + 1][k], inner[r + 1][k], rimCol);
      }
      if (!isHairQuad(r, kn)) {
        pushTriCol(outer[r][kn], inner[r][kn], outer[r + 1][kn], rimCol);
        pushTriCol(inner[r][kn], inner[r + 1][kn], outer[r + 1][kn], rimCol);
      }
      if (r > 0 && !isHairQuad(r - 1, k)) {
        pushTriCol(outer[r][k], outer[r][kn], inner[r][k], rimCol);
        pushTriCol(inner[r][k], outer[r][kn], inner[r][kn], rimCol);
      }
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(norm, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  return { geo };
}

// Thin, curved forehead-hugging ribbon bangs (flat blade cross-section that blends into the bob rim, same color).
function gableBuildBangsRibbonGeo03(headH, rx, rz, color, dir = 1) {
  const steps = 8;
  const padX = rx * 1.15;
  const padZ = rz * 1.15;
  const thick = 0.018;
  const outCol = new THREE.Color(color);
  const aoCol = new THREE.Color(color).multiplyScalar(0.26);
  const rimCol = new THREE.Color(color).multiplyScalar(0.78);

  const topOut = [], botOut = [], topIn = [], botIn = [];
  const aPart = Math.PI / 2 + 0.28;
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    // Sweep cleanly from the off-center part deep into each side bob rim (zero crown or temple gap)
    const aEnd = dir === 1 ? (Math.PI / 2 - 1.04) : (Math.PI / 2 + 1.04);
    const a = aPart + (aEnd - aPart) * t;
    const ca = Math.cos(a);
    const sa = Math.sin(a);

    // Top edge seats right inside the bob crown shell (seals any forehead sliver at the crown rim)
    const yTop = headH * (0.99 - 0.12 * t * t);
    const dropScale = dir === 1 ? 0.21 : 0.16;
    const drop = Math.sin(t * Math.PI * 0.85) * headH * dropScale + t * headH * 0.20;
    const yBot = yTop - Math.max(0.026, drop);

    const rOutTop = 0.72 + 0.18 * t;
    const rOutBot = 0.94 + 0.04 * Math.sin(t * Math.PI);
    const zOff = -0.016;

    const to = [ca * padX * rOutTop, yTop, sa * padZ * rOutTop + zOff];
    const bo = [ca * padX * rOutBot, yBot, sa * padZ * rOutBot + zOff];
    const ti = [to[0] * 0.86, to[1] - 0.006, to[2] - thick * sa];
    const bi = [bo[0] * 0.90, bo[1] + 0.004, bo[2] - thick * sa];
    topOut.push(to);
    botOut.push(bo);
    topIn.push(ti);
    botIn.push(bi);
  }

  const pos = [];
  const norm = [];
  const col = [];
  const pushTri = (a, b, c, colorObj) => {
    const e1x = b[0] - a[0], e1y = b[1] - a[1], e1z = b[2] - a[2];
    const e2x = c[0] - a[0], e2y = c[1] - a[1], e2z = c[2] - a[2];
    let nx = e1y * e2z - e1z * e2y;
    let ny = e1z * e2x - e1x * e2z;
    let nz = e1x * e2y - e1y * e2x;
    const len = Math.hypot(nx, ny, nz) || 1;
    nx /= len; ny /= len; nz /= len;
    pos.push(a[0], a[1], a[2], b[0], b[1], b[2], c[0], c[1], c[2]);
    norm.push(nx, ny, nz, nx, ny, nz, nx, ny, nz);
    col.push(colorObj.r, colorObj.g, colorObj.b, colorObj.r, colorObj.g, colorObj.b, colorObj.r, colorObj.g, colorObj.b);
  };

  for (let i = 0; i < steps; i++) {
    const i0 = dir === 1 ? i + 1 : i;
    const i1 = dir === 1 ? i : i + 1;
    // Front face (outward)
    pushTri(botOut[i0], topOut[i0], botOut[i1], outCol);
    pushTri(topOut[i0], topOut[i1], botOut[i1], outCol);
    // Back face (AO darkened)
    pushTri(botIn[i0], botIn[i1], topIn[i0], aoCol);
    pushTri(topIn[i0], botIn[i1], topIn[i1], aoCol);
    // Bottom edge rim
    pushTri(botOut[i0], botOut[i1], botIn[i0], rimCol);
    pushTri(botIn[i0], botOut[i1], botIn[i1], rimCol);
    // Top edge rim
    pushTri(topOut[i0], topIn[i0], topOut[i1], outCol);
    pushTri(topIn[i0], topIn[i1], topOut[i1], outCol);
  }
  // End caps
  const cap = (idx, flip) => {
    const a = botOut[idx], b = topOut[idx], c = topIn[idx], d = botIn[idx];
    if (flip) {
      pushTri(a, d, b, rimCol);
      pushTri(b, d, c, rimCol);
    } else {
      pushTri(a, b, d, rimCol);
      pushTri(b, c, d, rimCol);
    }
  };
  cap(0, dir === 1);
  cap(steps, dir !== 1);

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(norm, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  return { geo };
}

// Snug skull-hugging dome cap (smooth elliptical crown, never a boxy helmet).
function gableBuildSkullCapGeo03(headH, rx, rz, startV = 0.56, capBump = 0.014, p = 2.0) {
  const rings = [];
  const steps = 6;
  const H = headH + capBump;
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const v = startV + (1 - startV) * t;
    const theta = ((v - 0.52) / 0.48) * (Math.PI / 2);
    const rad = Math.max(0.08, Math.cos(Math.min(Math.PI * 0.48, Math.max(0, theta))));
    const y = headH * startV + (H - headH * startV) * Math.sin(Math.min(Math.PI * 0.5, t * Math.PI * 0.5));
    const pad = 1.045;
    rings.push([y, rx * pad * rad, rz * pad * rad, p, -0.008 * (1 - t)]);
  }
  return gableBuildLoftGeo03(rings, 14, { capTop: true, capBottom: false });
}

function gableBuildHairEntries03(style, color, headH, rx, rz) {
  const entries = [];
  const hiCol = new THREE.Color(color).lerp(new THREE.Color('#ffffff'), 0.14).getStyle();
  const darkCol = new THREE.Color(color).multiplyScalar(0.80).getStyle();
  const addLock = (pts, radii, col = color, segs = 6) => {
    entries.push({ geo: gableBuildHairLockGeo03(pts, radii, segs), color: col });
  };

  if (style === 'flatTopFade') {
    const rings = [
      [headH * 0.58, rx * 1.03, rz * 1.02, 2.2, -0.006],
      [headH * 0.78, rx * 1.05, rz * 1.04, 2.4, -0.005],
      [headH * 0.96, rx * 1.02, rz * 1.00, 2.5, -0.004],
      [headH * 1.06, rx * 0.86, rz * 0.84, 2.4, -0.004],
      [headH * 1.09, rx * 0.52, rz * 0.50, 2.2, -0.004],
    ];
    entries.push({ geo: gableBuildLoftGeo03(rings, 14), color });
  } else if (style === 'blondeBob') {
    // Reduced-poly (~75%) rounded bob + thin, natural same-color forehead-hugging ribbon bangs
    entries.push(gableBuildBobHairGeo03(headH, rx, rz, color));
    entries.push(gableBuildBangsRibbonGeo03(headH, rx, rz, color, 1));
    entries.push(gableBuildBangsRibbonGeo03(headH, rx, rz, color, -1));
  } else if (style === 'sciBun') {
    // Sleek parted cap + delicate framing wisps + sculpted back chignon bun
    entries.push({ geo: gableBuildSkullCapGeo03(headH, rx, rz, 0.54, 0.015, 2.0), color });

    // Delicate asymmetrical framing temple wisps
    addLock(
      [[-rx * 0.25, headH * 0.94, rz * 0.55], [rx * 0.32, headH * 0.82, rz * 0.94], [rx * 0.84, headH * 0.56, rz * 0.62], [rx * 0.92, headH * 0.28, rz * 0.28]],
      [[0.032, 0.020], [0.034, 0.020], [0.024, 0.016], [0.004, 0.004]],
      color
    );
    addLock(
      [[-rx * 0.32, headH * 0.90, rz * 0.52], [-rx * 0.78, headH * 0.68, rz * 0.68], [-rx * 0.92, headH * 0.34, rz * 0.32]],
      [[0.030, 0.018], [0.026, 0.016], [0.004, 0.004]],
      color
    );
    // Back nape sweep
    addLock(
      [[0, headH * 0.62, -rz * 0.82], [0, headH * 0.32, -rz * 0.96], [0, headH * 0.12, -rz * 0.80]],
      [[rx * 0.84, 0.036], [rx * 0.76, 0.034], [rx * 0.45, 0.014]],
      darkCol
    );
    // Sculpted high bun + red hair tie + chopstick/pin accent
    entries.push({
      geo: new THREE.IcosahedronGeometry(0.068, 1),
      color: darkCol,
      matrix: gableMat4(0, headH * 0.86, -rz * 1.18, 0, 0, 0, 1.05, 0.92, 0.95),
    });
    entries.push({
      geo: new THREE.TorusGeometry(0.048, 0.010, 6, 10),
      color: '#dc2626',
      matrix: gableMat4(0, headH * 0.84, -rz * 0.98, 0.35, 0, 0),
    });
  } else if (style === 'messySweep') {
    // Clash hero/college tousled swept hair: snug cap + 6 overlapping sweeping tapered spikes/locks
    entries.push({ geo: gableBuildSkullCapGeo03(headH, rx, rz, 0.58, 0.014, 2.0), color: darkCol });

    // Sweeping front-to-right sculpted hair tufts (curved tapered wedges)
    addLock(
      [[-rx * 0.52, headH * 0.92, rz * 0.50], [-rx * 0.05, headH * 1.06, rz * 0.96], [rx * 0.48, headH * 0.98, rz * 0.96], [rx * 0.78, headH * 0.82, rz * 0.78]],
      [[0.040, 0.030], [0.052, 0.038], [0.036, 0.026], [0.005, 0.005]],
      hiCol
    );
    addLock(
      [[-rx * 0.18, headH * 1.00, rz * 0.25], [rx * 0.22, headH * 1.16, rz * 0.65], [rx * 0.64, headH * 1.08, rz * 0.66]],
      [[0.042, 0.032], [0.044, 0.034], [0.005, 0.005]],
      color
    );
    addLock(
      [[-rx * 0.62, headH * 0.88, rz * 0.15], [-rx * 0.84, headH * 0.96, rz * 0.55], [-rx * 0.66, headH * 0.78, rz * 0.84]],
      [[0.036, 0.026], [0.034, 0.024], [0.005, 0.005]],
      color
    );
    addLock(
      [[0.0, headH * 0.98, -rz * 0.25], [rx * 0.28, headH * 1.14, 0.05], [rx * 0.62, headH * 1.04, 0.18]],
      [[0.046, 0.036], [0.042, 0.030], [0.005, 0.005]],
      hiCol
    );
    // Sideburn / temple taper locks
    for (const dir of [-1, 1]) {
      addLock(
        [[dir * rx * 0.90, headH * 0.72, 0.02], [dir * rx * 1.00, headH * 0.54, 0.04], [dir * rx * 0.94, headH * 0.38, 0.02]],
        [[0.022, 0.038], [0.018, 0.030], [0.004, 0.006]],
        darkCol
      );
    }
  } else if (style === 'rangerTuft') {
    // Rugged Clash Barbarian / Ranger swept-back sculpted mane + headband
    entries.push({ geo: gableBuildSkullCapGeo03(headH, rx, rz, 0.62, 0.014, 2.2), color: darkCol });

    // Crisp cloth headband
    const bandRings = [
      [headH * 0.64, rx * 1.05, rz * 1.04, 2.4, -0.004],
      [headH * 0.75, rx * 1.06, rz * 1.05, 2.4, -0.004],
    ];
    entries.push({ geo: gableBuildLoftGeo03(bandRings, 14), color: '#1e293b' });

    // 5 bold swept-back flame/mane locks fanning across the crown to crisp tapered Clash tips
    const fanAngles = [-0.55, -0.26, 0.0, 0.26, 0.55];
    for (let i = 0; i < fanAngles.length; i++) {
      const fa = fanAngles[i];
      const sx = Math.sin(fa);
      const lift = 1.0 - Math.abs(fa) * 0.35;
      addLock(
        [
          [sx * rx * 0.75, headH * 0.78, rz * 0.65 * lift],
          [sx * rx * 0.92, headH * (1.06 + 0.14 * lift), rz * 0.18],
          [sx * rx * 0.98, headH * (1.14 + 0.18 * lift), -rz * 0.55],
          [sx * rx * 0.95, headH * (0.94 + 0.14 * lift), -rz * 1.18],
        ],
        [[0.036, 0.032], [0.046, 0.040], [0.036, 0.030], [0.005, 0.005]],
        i % 2 === 0 ? hiCol : color
      );
    }
    // Lower back swept mane tips
    for (const dir of [-1, 0, 1]) {
      addLock(
        [[dir * rx * 0.55, headH * 0.66, -rz * 0.85], [dir * rx * 0.66, headH * 0.34, -rz * 1.10], [dir * rx * 0.58, headH * 0.08, -rz * 0.98]],
        [[0.036, 0.032], [0.034, 0.028], [0.005, 0.005]],
        darkCol
      );
    }
  }

  return entries;
}

// --- Shared Hierarchical Skeleton Rig (used by both figures & cyan wireframe) ---

function gableCreateRig03(p) {
  // Proportions p (all meters, y = 0 at ground):
  //   ankleY, kneeY, hipY (higher waist!), waistY, chestY, neckY, headH,
  //   hipX, shoulderX, shoulderY, upperArmL, forearmL
  const root = new THREE.Group();
  const pelvis = new THREE.Group();
  pelvis.position.set(0, p.hipY, 0);
  root.add(pelvis);

  // Legs
  const hipL = new THREE.Group();
  hipL.position.set(-p.hipX, 0, 0);
  pelvis.add(hipL);
  const kneeL = new THREE.Group();
  kneeL.position.set(0, p.kneeY - p.hipY, 0);
  hipL.add(kneeL);
  const ankleL = new THREE.Group();
  ankleL.position.set(0, p.ankleY - p.kneeY, 0);
  kneeL.add(ankleL);

  const hipR = new THREE.Group();
  hipR.position.set(p.hipX, 0, 0);
  pelvis.add(hipR);
  const kneeR = new THREE.Group();
  kneeR.position.set(0, p.kneeY - p.hipY, 0);
  hipR.add(kneeR);
  const ankleR = new THREE.Group();
  ankleR.position.set(0, p.ankleY - p.kneeY, 0);
  kneeR.add(ankleR);

  // Spine -> Chest -> Neck -> Head
  const spine = new THREE.Group();
  spine.position.set(0, p.waistY - p.hipY, 0);
  pelvis.add(spine);

  const chest = new THREE.Group();
  chest.position.set(0, p.chestY - p.waistY, 0);
  spine.add(chest);

  const neck = new THREE.Group();
  neck.position.set(0, p.neckY - p.chestY, 0);
  chest.add(neck);

  const head = new THREE.Group();
  head.position.set(0, 0.055, 0);
  neck.add(head);

  // Arms
  const shoulderL = new THREE.Group();
  shoulderL.position.set(-p.shoulderX, p.shoulderY - p.chestY, 0);
  chest.add(shoulderL);
  const elbowL = new THREE.Group();
  elbowL.position.set(0, -p.upperArmL, 0);
  shoulderL.add(elbowL);
  const wristL = new THREE.Group();
  wristL.position.set(0, -p.forearmL, 0);
  elbowL.add(wristL);

  const shoulderR = new THREE.Group();
  shoulderR.position.set(p.shoulderX, p.shoulderY - p.chestY, 0);
  chest.add(shoulderR);
  const elbowR = new THREE.Group();
  elbowR.position.set(0, -p.upperArmL, 0);
  shoulderR.add(elbowR);
  const wristR = new THREE.Group();
  wristR.position.set(0, -p.forearmL, 0);
  elbowR.add(wristR);

  return {
    p,
    root,
    pelvis,
    spine,
    chest,
    neck,
    head,
    hipL,
    kneeL,
    ankleL,
    hipR,
    kneeR,
    ankleR,
    shoulderL,
    elbowL,
    wristL,
    shoulderR,
    elbowR,
    wristR,
  };
}

// ONE continuous feminine torso + collarbones + neck mesh (14 Y bands x 24 segs):
// - Zero peg-in-loaf seam: rings flow continuously from waist -> underbreast -> bust/cleavage ->
//   scoop neckline -> decolletage -> sloping collarbones -> slender neck -> up into skull base.
function gableBuildDecolletageTorsoGeo03(tBot, tTop, hipW, waistPinch, chestW, dScale, skinHex, shirtHex, trimHex) {
  const S = 24;
  const h = tTop - tBot;
  const wrapPi = (a) => {
    let x = a;
    while (x > Math.PI) x -= Math.PI * 2;
    while (x < -Math.PI) x += Math.PI * 2;
    return x;
  };
  const gauss = (d, s) => Math.exp(-(d * d) / (2 * s * s));

  // 14 Y bands bottom-to-top, continuing seamlessly right up through the neck into the skull base!
  // [yOffsetFromBot, rx, rz, p, zOff, bustAmt, cleavageAmt, underTuck, band]
  const bands = [
    [0.00 * h,         hipW * waistPinch * 1.04, 0.094 * dScale, 2.1,  0.000, 0.000, 0.000, 0.000, 0], // waist base
    [0.12 * h,         hipW * waistPinch * 0.96, 0.088 * dScale, 2.1,  0.002, 0.000, 0.000, 0.000, 0], // narrowest waist
    [0.24 * h,         chestW * 0.80,            0.090 * dScale, 2.1,  0.000, 0.000, 0.000, 0.014, 0], // slender ribcage
    [0.35 * h,         chestW * 0.84,            0.090 * dScale, 2.1, -0.004, 0.000, 0.000, 0.026, 0], // crisp underbreast tuck
    [0.46 * h,         chestW * 0.93,            0.106 * dScale, 2.2,  0.010, 0.046, 0.020, 0.000, 1], // lower bust swell
    [0.57 * h,         chestW * 0.97,            0.112 * dScale, 2.2,  0.014, 0.064, 0.034, 0.000, 1], // bust apex + deep cleavage
    [0.68 * h,         chestW * 0.98,            0.105 * dScale, 2.2,  0.009, 0.036, 0.024, 0.000, 2], // scoop neckline + upper cleavage
    [0.78 * h,         chestW * 0.98,            0.096 * dScale, 2.2,  0.002, 0.008, 0.006, 0.000, 3], // upper decolletage
    [0.86 * h,         chestW * 0.82,            0.086 * dScale, 2.1, -0.002, 0.000, 0.000, 0.000, 3], // clavicle / traps slope
    [0.93 * h,         chestW * 0.56,            0.072 * dScale, 2.0, -0.005, 0.000, 0.000, 0.000, 3], // smooth neck flare
    [1.00 * h,         0.064,                    0.062,          2.0, -0.007, 0.000, 0.000, 0.000, 3], // lower neck
    [1.00 * h + 0.035, 0.058,                    0.056,          2.0, -0.008, 0.000, 0.000, 0.000, 3], // mid slender neck
    [1.00 * h + 0.072, 0.068,                    0.066,          2.0, -0.010, 0.000, 0.000, 0.000, 3], // upper neck -> sub-jaw
    [1.00 * h + 0.110, 0.088,                    0.084,          2.0, -0.006, 0.000, 0.000, 0.000, 3], // seats inside skull base
  ];

  const sampled = bands.map(([yOff, rx, rz, p, zOff, bustAmt, cleavAmt, underTuck]) => {
    const y = tBot + yOff;
    const exp = 2 / p;
    const pts = new Array(S);
    for (let k = 0; k < S; k++) {
      const a = (k / S) * Math.PI * 2;
      const ca = Math.cos(a);
      const sa = Math.sin(a);
      const sx = Math.sign(ca) * Math.pow(Math.abs(ca), exp);
      const sz = Math.sign(sa) * Math.pow(Math.abs(sa), exp);
      const dFront = wrapPi(a - Math.PI / 2);
      const frontMask = Math.max(0, Math.cos(dFront));

      let px = sx * rx;
      let pz = zOff + sz * rz;

      if (bustAmt > 0) {
        const moundL = gauss(dFront + 0.40, 0.28);
        const moundR = gauss(dFront - 0.40, 0.28);
        const valley = gauss(dFront, 0.14);
        pz += bustAmt * (moundL + moundR);
        pz -= cleavAmt * valley;
        px += (moundR - moundL) * bustAmt * 0.20;
      }
      if (underTuck > 0) {
        pz -= underTuck * frontMask * frontMask;
      }
      pts[k] = [px, y, pz];
    }
    return pts;
  });

  const skinCol = new THREE.Color(skinHex);
  const shirtCol = new THREE.Color(shirtHex);
  const trimCol = new THREE.Color(trimHex || '#f8fafc');
  const pos = [];
  const norm = [];
  const col = [];

  const pushTriFlat = (p0, p1, p2, c) => {
    const e1x = p1[0] - p0[0], e1y = p1[1] - p0[1], e1z = p1[2] - p0[2];
    const e2x = p2[0] - p0[0], e2y = p2[1] - p0[1], e2z = p2[2] - p0[2];
    let nx = e1y * e2z - e1z * e2y;
    let ny = e1z * e2x - e1x * e2z;
    let nz = e1x * e2y - e1y * e2x;
    const len = Math.hypot(nx, ny, nz) || 1;
    nx /= len; ny /= len; nz /= len;
    pos.push(p0[0], p0[1], p0[2], p1[0], p1[1], p1[2], p2[0], p2[1], p2[2]);
    norm.push(nx, ny, nz, nx, ny, nz, nx, ny, nz);
    col.push(c.r, c.g, c.b, c.r, c.g, c.b, c.r, c.g, c.b);
  };

  for (let ri = 0; ri < sampled.length - 1; ri++) {
    const r0 = sampled[ri];
    const r1 = sampled[ri + 1];
    const band = bands[ri + 1][8];
    for (let k = 0; k < S; k++) {
      const kn = (k + 1) % S;
      const aMid = ((k + 0.5) / S) * Math.PI * 2;
      const frontCos = Math.sin(aMid);
      let faceCol = shirtCol;
      if (band === 3) {
        faceCol = skinCol;
      } else if (band === 2) {
        if (frontCos > 0.42) faceCol = skinCol;
        else if (frontCos > 0.14) faceCol = trimCol;
        else faceCol = shirtCol;
      } else if (band === 1 && ri === 5 && frontCos > 0.78) {
        faceCol = skinCol;
      } else if (band === 1 && ri === 5 && frontCos > 0.58) {
        faceCol = trimCol;
      }
      pushTriFlat(r0[k], r1[k], r0[kn], faceCol);
      pushTriFlat(r1[k], r1[kn], r0[kn], faceCol);
    }
  }

  const botC = [0, tBot, 0];
  const topC = [0, tBot + h + 0.110, -0.006];
  const botR = sampled[0];
  const topR = sampled[sampled.length - 1];
  for (let k = 0; k < S; k++) {
    const kn = (k + 1) % S;
    pushTriFlat(botC, botR[k], botR[kn], shirtCol);
    pushTriFlat(topC, topR[kn], topR[k], skinCol);
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(norm, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  return geo;
}

// --- Per-Bone Fleshed-Out Figure Builder (1 shared vertex-color material!) ---

function gableCreateFigure03(spec, sharedMat, disposables) {
  const p = {
    ankleY: spec.ankleY || 0.13,
    kneeY: spec.kneeY || 0.50,
    hipY: spec.hipY || 0.88,
    waistY: spec.waistY || 0.99,
    chestY: spec.chestY || 1.24,
    neckY: spec.neckY || 1.38,
    headH: spec.head.height || 0.41,
    hipX: spec.hipX || 0.108,
    shoulderX: spec.shoulderX || 0.225,
    shoulderY: spec.shoulderY || 1.31,
    upperArmL: spec.upperArmL || 0.27,
    forearmL: spec.forearmL || 0.25,
  };

  const rig = gableCreateRig03(p);
  const addBakedBone = (parent, entries) => {
    const geo = gableMergeColoredGeos03(entries);
    disposables.geometries.push(geo);
    const mesh = new THREE.Mesh(geo, sharedMat);
    parent.add(mesh);
    return mesh;
  };

  const wScale = spec.bodyWidth || 1.0;
  const dScale = spec.bodyDepth || 1.0;
  const waistPinch = spec.waistPinch || 0.86;
  const shoulderW = p.shoulderX * 0.94;
  const hipW = p.hipX * 1.48 * wScale;
  const isSmooth = !!spec.smoothBody;

  // 1. Pelvis / Hips + Belt
  const pelvEntries = [];
  const pelvRings = [
    [-0.075, hipW * 0.92, 0.098 * dScale, 2.4],
    [0.015, hipW * 1.02, 0.106 * dScale, 2.5],
    [p.waistY - p.hipY + 0.015, hipW * waistPinch, 0.096 * dScale, 2.4],
  ];
  pelvEntries.push({ geo: gableBuildLoftGeo03(pelvRings, 14), color: spec.pants, smooth: isSmooth });
  const beltY = p.waistY - p.hipY - 0.015;
  const beltRings = [
    [beltY - 0.022, hipW * waistPinch * 1.05, 0.102 * dScale, 2.6],
    [beltY + 0.022, hipW * waistPinch * 1.05, 0.102 * dScale, 2.6],
  ];
  pelvEntries.push({ geo: gableBuildLoftGeo03(beltRings, 14), color: spec.belt || '#1f2937' });
  if (spec.buckle) {
    pelvEntries.push({
      geo: new THREE.BoxGeometry(0.056, 0.044, 0.026),
      color: spec.buckle,
      matrix: gableMat4(0, beltY, 0.10 * dScale),
    });
  }
  addBakedBone(rig.pelvis, pelvEntries);

  // 2. Torso (attached to spine/chest)
  const torsoEntries = [];
  const tBot = -0.02;
  const tMid = (p.chestY - p.waistY) * 0.6;
  const tTop = p.neckY - p.waistY;
  const chestW = shoulderW * 0.98;
  if (spec.decolletage) {
    // ONE continuous torso + collarbones + neck mesh (no separate peg!)
    torsoEntries.push({
      geo: gableBuildDecolletageTorsoGeo03(tBot, tTop, hipW, waistPinch, chestW, dScale, spec.skin, spec.shirt, spec.collar),
      smooth: isSmooth,
    });
  } else {
    const torsoRings = [
      [tBot, hipW * waistPinch * 1.02, 0.098 * dScale, 2.4],
      [tMid, chestW * 0.94, 0.114 * dScale, 2.6, 0.008],
      [tTop - 0.06, chestW * 1.02, 0.116 * dScale, 2.8, 0.004],
      [tTop, chestW * 0.72, 0.092 * dScale, 2.4, -0.002],
    ];
    torsoEntries.push({ geo: gableBuildLoftGeo03(torsoRings, 14), color: spec.shirt });
  }

  if (spec.coat) {
    const coatBot = tBot - (spec.coatDrop || 0.24);
    for (const dir of [-1, 1]) {
      const panelRings = [
        [coatBot, chestW * 0.44, 0.056 * dScale, 2.6, 0.062 * dScale, dir * chestW * 0.56],
        [tMid, chestW * 0.42, 0.062 * dScale, 2.6, 0.066 * dScale, dir * chestW * 0.54],
        [tTop - 0.05, chestW * 0.40, 0.058 * dScale, 2.6, 0.056 * dScale, dir * chestW * 0.50],
      ];
      torsoEntries.push({ geo: gableBuildLoftGeo03(panelRings, 8), color: spec.coat });
    }
    const backCoatRings = [
      [coatBot, chestW * 0.94, 0.056 * dScale, 2.6, -0.066 * dScale],
      [tMid, chestW * 0.96, 0.060 * dScale, 2.6, -0.068 * dScale],
      [tTop - 0.04, chestW * 0.94, 0.058 * dScale, 2.6, -0.060 * dScale],
    ];
    torsoEntries.push({ geo: gableBuildLoftGeo03(backCoatRings, 10), color: spec.coat });
  }

  if (spec.collar && !spec.decolletage) {
    const colRings = [
      [tTop - 0.035, 0.088 * wScale, 0.086 * dScale, 2.4, -0.004],
      [tTop + 0.025, 0.098 * wScale, 0.094 * dScale, 2.4, -0.006],
    ];
    torsoEntries.push({ geo: gableBuildLoftGeo03(colRings, 12), color: spec.collar });
  }
  addBakedBone(rig.spine, torsoEntries);

  // 3. Neck (skip separate peg cylinder when decolletage torso already flows continuously up through the neck!)
  if (!spec.decolletage) {
    const neckR = spec.neckR || 0.058;
    const neckRings = [
      [-0.025, neckR * 1.12, neckR * 1.08, 2.1],
      [ 0.075, neckR,        neckR,        2.0],
    ];
    addBakedBone(rig.neck, [{ geo: gableBuildLoftGeo03(neckRings, 12), color: spec.skin }]);
  }

  // 4. Head (carved eye-holes + carved mouth in Gen 03 when carvedEyes: true, else Gen 01 carved-mouth capsule)
  const headEntries = [];
  const headSpec = { ...spec.head, color: spec.skin };
  const builtHead = headSpec.carvedEyes ? gableBuildCarvedHeadGeo03(headSpec) : gableBuildCarvedHeadGeo01(headSpec);
  headEntries.push({ geo: builtHead.geo, smooth: !!headSpec.smoothSkin });

  // Lips
  const lipStyle = headSpec.lipStyle || (headSpec.lipRim ? 'sculpted' : 'none');
  if (lipStyle !== 'none') {
    const lipCol = headSpec.lipColor || new THREE.Color(spec.skin).multiplyScalar(0.82).getStyle();
    const thick = typeof headSpec.lipRim === 'number' ? headSpec.lipRim : 0.012;
    if (lipStyle === 'painted') {
      headEntries.push({ geo: gableBuildPaintedLipGeo01(builtHead.lipCurveTop, 1, thick * 0.85), color: lipCol, smooth: !!headSpec.smoothSkin });
      if (headSpec.carvedEyes) {
        headEntries.push({ geo: gableBuildSmoothLowerLipGeo03(builtHead.lipCurveBot, thick * 1.15, 0.004), color: lipCol, smooth: !!headSpec.smoothSkin });
      } else {
        headEntries.push({ geo: gableBuildPaintedLipGeo01(builtHead.lipCurveBot, -1, thick * 1.15), color: lipCol });
      }
    } else {
      headEntries.push({ geo: gableBuildLipRimGeo01(builtHead.lipCurveTop, 1, thick, 0.007), color: lipCol });
      headEntries.push({ geo: gableBuildLipRimGeo01(builtHead.lipCurveBot, -1, thick * 1.15, 0.008), color: lipCol });
    }
  }

  // Teeth
  if (headSpec.teeth) {
    headEntries.push({
      geo: headSpec.carvedEyes
        ? gableBuildCurvedToothArchGeo03(builtHead.lipCurveTop, 0.014)
        : gableBuildToothArchGeo01(builtHead.lipCurveTop, builtHead.inCurveTop, true, 0.014),
      color: '#f8fafc',
    });
  }

  // Eyes
  const eyeY = builtHead.eyeY + (headSpec.eyeYOff || 0);
  const eyeX = headSpec.eyeX !== undefined ? headSpec.eyeX : builtHead.eyeX * 1.05;
  const eyeZ = builtHead.eyeZ + (headSpec.eyeZOff || 0.006);
  const eyeStyle = headSpec.eyeStyle || 'bead';

  if (headSpec.carvedEyes && builtHead.eyeCenters) {
    // Deeply recessed eyeballs tucked well behind carved eyelids & T-ridge + crisp dark upper lash line
    const irisCol = headSpec.irisColor || '#0284c7';
    const smoothEyes = !!headSpec.smoothSkin;
    if (builtHead.eyeTopCurves) {
      for (const tc of builtHead.eyeTopCurves) {
        headEntries.push({ geo: gableBuildLashRimGeo03(tc, 0.009), color: '#1e1b24', smooth: smoothEyes });
      }
    }
    for (const ec of builtHead.eyeCenters) {
      const eR = Math.max(ec.openW * 0.54, ec.openH * 0.66);
      const cz = ec.rimZ - eR * 0.62;
      headEntries.push({
        geo: new THREE.SphereGeometry(eR, 14, 12),
        color: '#fffaf5',
        smooth: smoothEyes,
        matrix: gableMat4(ec.x, ec.y, cz, 0, 0, 0, 1.04, 0.94, 0.52),
      });
      headEntries.push({
        geo: new THREE.SphereGeometry(eR * 0.58, 12, 10),
        color: irisCol,
        smooth: smoothEyes,
        matrix: gableMat4(ec.x * 0.985, ec.y - eR * 0.03, cz + eR * 0.34, 0, 0, 0, 1.0, 1.04, 0.34),
      });
      headEntries.push({
        geo: new THREE.SphereGeometry(eR * 0.32, 10, 8),
        color: '#0f172a',
        smooth: smoothEyes,
        matrix: gableMat4(ec.x * 0.98, ec.y - eR * 0.03, cz + eR * 0.45, 0, 0, 0, 1.0, 1.04, 0.30),
      });
      headEntries.push({
        geo: new THREE.SphereGeometry(eR * 0.13, 8, 6),
        color: '#ffffff',
        smooth: smoothEyes,
        matrix: gableMat4(ec.x + eR * 0.18, ec.y + eR * 0.16, cz + eR * 0.51),
      });
    }
  } else if (eyeStyle === 'bead') {
    const r = headSpec.eyeR || 0.022;
    for (const dir of [-1, 1]) {
      headEntries.push({
        geo: new THREE.SphereGeometry(r, 8, 6),
        color: '#111827',
        matrix: gableMat4(dir * eyeX, eyeY, eyeZ, 0, 0, 0, 1.0, 1.18, 0.68),
      });
    }
  } else if (eyeStyle === 'glassesOnly') {
    for (const dir of [-1, 1]) {
      headEntries.push({
        geo: new THREE.TorusGeometry(0.044, 0.009, 6, 14),
        color: '#1f2937',
        matrix: gableMat4(dir * 0.058, eyeY, eyeZ + 0.018),
      });
    }
    headEntries.push({
      geo: new THREE.BoxGeometry(0.028, 0.010, 0.010),
      color: '#1f2937',
      matrix: gableMat4(0, eyeY + 0.004, eyeZ + 0.022),
    });
  } else {
    const eR = headSpec.eyeR || 0.032;
    for (const dir of [-1, 1]) {
      headEntries.push({
        geo: new THREE.SphereGeometry(eR, 10, 8),
        color: '#f8fafc',
        matrix: gableMat4(dir * eyeX, eyeY, eyeZ, 0, 0, 0, 1.0, 1.05, 0.78),
      });
      headEntries.push({
        geo: new THREE.SphereGeometry(eR * 0.46, 8, 6),
        color: '#111827',
        matrix: gableMat4(dir * eyeX * 0.96, eyeY - (headSpec.lids ? eR * 0.12 : 0), eyeZ + eR * 0.68, 0, 0, 0, 1, 1, 0.65),
      });
      if (headSpec.lids) {
        headEntries.push({
          geo: new THREE.SphereGeometry(eR * 1.07, 10, 6, 0, Math.PI * 2, 0, Math.PI * headSpec.lids),
          color: spec.skin,
          matrix: gableMat4(dir * eyeX, eyeY, eyeZ, 0.15, 0, 0, 1.0, 1.05, 0.82),
        });
      }
    }
  }

  // Eyebrows (tapered / bushy)
  if (headSpec.brows) {
    const browCol = headSpec.browColor || spec.hairColor || '#1f2937';
    const opts = headSpec.browOpts || {};
    const browAnchorY = headSpec.carvedEyes && builtHead.eyeCenters
      ? builtHead.eyeCenters[0].topY + (opts.yOff !== undefined ? opts.yOff : 0.014)
      : eyeY + (headSpec.eyeR || 0.028) + (opts.yOff !== undefined ? opts.yOff : 0.022);
    const browX = headSpec.carvedEyes && builtHead.eyeCenters ? Math.abs(builtHead.eyeCenters[0].x) : eyeX;
    const browZ = headSpec.carvedEyes && builtHead.eyeCenters ? builtHead.eyeCenters[0].rimZ + 0.008 : eyeZ + 0.012;
    for (const dir of [-1, 1]) {
      headEntries.push({
        geo: gableBuildEyebrowGeo01(dir, headSpec.brows, opts),
        color: browCol,
        smooth: !!headSpec.smoothSkin,
        matrix: gableMat4(dir * browX, browAnchorY, browZ),
      });
    }
  }

  // Nose
  if (headSpec.nose === 'soft') {
    const [sx, sy, sz] = headSpec.noseScale || [1.05, 0.92, 1.05];
    headEntries.push({
      geo: gableBuildSoftNoseGeo03(sx, sy, sz),
      color: spec.skin,
      smooth: !!headSpec.smoothSkin,
      matrix: gableMat4(0, builtHead.noseY - 0.012 * sy, builtHead.noseZ - 0.002),
    });
  } else if (headSpec.nose === 'sculpted') {
    const [sx, sy, sz] = headSpec.noseScale || [0.95, 0.95, 0.95];
    headEntries.push({
      geo: gableBuildSculptedNoseGeo01(sx, sy, sz),
      color: spec.skin,
      smooth: !!headSpec.smoothSkin,
      matrix: gableMat4(0, builtHead.noseY - 0.015 * sy, builtHead.noseZ + 0.001),
    });
  }

  // Hair
  if (spec.hairStyle) {
    const hairParts = gableBuildHairEntries03(
      spec.hairStyle,
      spec.hairColor || '#292524',
      builtHead.H,
      headSpec.rx || 0.16,
      headSpec.rz || 0.155
    );
    for (const hp of hairParts) headEntries.push(hp);
  }
  addBakedBone(rig.head, headEntries);

  // 5. Legs (Thigh -> Shin -> Keeper Shoe)
  const thighL = p.hipY - p.kneeY;
  const shinL = p.kneeY - p.ankleY;
  const legR = (spec.legR || 0.072) * wScale;
  const thighRings = [
    [-thighL - 0.015, legR * 0.82, legR * 0.84, 2.3],
    [-thighL * 0.45, legR * 0.96, legR * 0.98, 2.4],
    [0.03, legR * 1.06, legR * 1.06, 2.4],
  ];
  const shinRings = [
    [-shinL - 0.01, legR * 0.66, legR * 0.68, 2.2],
    [-shinL * 0.35, legR * 0.78, legR * 0.80, 2.3],
    [0.025, legR * 0.82, legR * 0.84, 2.3],
  ];

  const keeperIdx = GABLE_KEEPER_SHOE_IDX_03[spec.shoe] !== undefined ? GABLE_KEEPER_SHOE_IDX_03[spec.shoe] : 2;
  const shoeSpec = { ...GABLE_SHOES_01[keeperIdx], color: spec.shoeColor || GABLE_SHOES_01[keeperIdx].color };

  for (const [hip, knee, ankle] of [[rig.hipL, rig.kneeL, rig.ankleL], [rig.hipR, rig.kneeR, rig.ankleR]]) {
    addBakedBone(hip, [{ geo: gableBuildLoftGeo03(thighRings, 12), color: spec.pants, smooth: isSmooth }]);
    addBakedBone(knee, [{ geo: gableBuildLoftGeo03(shinRings, 12), color: spec.pants, smooth: isSmooth }]);
    const shoeMesh = gableCreateShoe01(shoeSpec, disposables);
    shoeMesh.scale.setScalar(0.58);
    shoeMesh.position.set(0, -p.ankleY, 0.032);
    ankle.add(shoeMesh);
  }

  // 6. Arms (Upper Arm with connected rounded shoulder deltoid cap -> Forearm -> Stylized Mitten Hand)
  const armR = (spec.armR || 0.056) * wScale;
  const sleeveCol = spec.bareArms ? spec.skin : (spec.coat || spec.shirt);
  const forearmCol = (spec.shortSleeve || spec.bareArms) ? spec.skin : (spec.gauntlet || sleeveCol);
  const upArmRings = [
    [-p.upperArmL - 0.01, armR * 0.86, armR * 0.86, 2.2],
    [-p.upperArmL * 0.4, armR * 0.96, armR * 0.96, 2.2],
    [0.015, armR * 1.06, armR * 1.04, 2.2],
  ];
  const foreArmRings = [
    [-p.forearmL + 0.01, armR * 0.72, armR * 0.74, 2.2],
    [-p.forearmL * 0.45, armR * 0.84, armR * 0.86, 2.2],
    [0.02, armR * 0.86, armR * 0.86, 2.2],
  ];

  const makeHandEntries = (dir) => {
    const hCol = spec.glove || spec.skin;
    const palmRings = [
      [-0.088, 0.032, 0.044, 2.4, 0.004],
      [-0.045, 0.038, 0.050, 2.4, 0.002],
      [0.010, 0.034, 0.040, 2.2, 0.0],
    ];
    const thumbRings = [
      [-0.058, 0.016, 0.018, 2.1, 0.044, -dir * 0.018],
      [-0.024, 0.018, 0.020, 2.1, 0.034, -dir * 0.014],
    ];
    return [
      { geo: gableBuildLoftGeo03(palmRings, 10), color: hCol, smooth: isSmooth },
      { geo: gableBuildLoftGeo03(thumbRings, 8), color: hCol, smooth: isSmooth },
    ];
  };

  for (const [dir, sh, el, wr] of [[-1, rig.shoulderL, rig.elbowL, rig.wristL], [1, rig.shoulderR, rig.elbowR, rig.wristR]]) {
    const upEntries = [{ geo: gableBuildLoftGeo03(upArmRings, 12), color: sleeveCol, smooth: isSmooth }];
    // Rounded shoulder deltoid cap seating organically into the upper torso (eliminates floating pipes!)
    if (spec.connectedShoulders) {
      upEntries.push({
        geo: new THREE.SphereGeometry(armR * 1.18, 12, 10),
        color: sleeveCol,
        smooth: isSmooth,
        matrix: gableMat4(-dir * armR * 0.35, 0.015, 0, 0, 0, 0, 1.18, 1.05, 1.05),
      });
      if (spec.armletColor) {
        upEntries.push({
          geo: gableBuildLoftGeo03([[-0.085, armR * 1.06, armR * 1.06, 2.1], [-0.055, armR * 1.08, armR * 1.08, 2.1]], 12),
          color: spec.armletColor,
          smooth: isSmooth,
        });
      }
    }
    addBakedBone(sh, upEntries);
    addBakedBone(el, [{ geo: gableBuildLoftGeo03(foreArmRings, 12), color: forearmCol, smooth: isSmooth }]);
    const hEntries = makeHandEntries(dir);
    if (dir === 1 && spec.prop === 'flask') {
      hEntries.push({
        geo: gableBuildLoftGeo03([[-0.09, 0.032, 0.032, 2.2, 0.055], [-0.01, 0.018, 0.018, 2.0, 0.055], [0.06, 0.016, 0.016, 2.0, 0.055]], 10),
        color: '#22d3ee',
      });
    } else if (dir === 1 && spec.prop === 'staff') {
      hEntries.push({
        geo: new THREE.CylinderGeometry(0.018, 0.020, 1.35, 8),
        color: '#78350f',
        matrix: gableMat4(0, 0.06, 0.055, 0.12, 0, 0),
      });
      hEntries.push({
        geo: new THREE.OctahedronGeometry(0.055, 0),
        color: '#38bdf8',
        matrix: gableMat4(0, 0.74, 0.14),
      });
    }
    addBakedBone(wr, hEntries);
  }

  rig.shoulderL.rotation.z = -0.08;
  rig.shoulderR.rotation.z = 0.08;
  rig.elbowL.rotation.x = -0.14;
  rig.elbowR.rotation.x = spec.prop ? -0.62 : -0.14;

  return { rig, phase: spec.phase || 0, hasProp: !!spec.prop };
}

// --- 6th Figure: Cyan Wireframe Skeleton Viewer (driven by the exact same rig!) ---

function gableCreateBoneWireGeo03(targetVec, radius = 0.026) {
  const len = targetVec.length();
  if (len < 1e-4) return null;
  const dir = targetVec.clone().normalize();
  const up = Math.abs(dir.y) > 0.9 ? new THREE.Vector3(1, 0, 0) : new THREE.Vector3(0, 1, 0);
  const sideA = new THREE.Vector3().crossVectors(dir, up).normalize().multiplyScalar(radius);
  const sideB = new THREE.Vector3().crossVectors(dir, sideA).normalize().multiplyScalar(radius);

  const mid = dir.clone().multiplyScalar(len * 0.22);
  const p0 = new THREE.Vector3(0, 0, 0);
  const p1 = targetVec.clone();
  const m0 = mid.clone().add(sideA);
  const m1 = mid.clone().add(sideB);
  const m2 = mid.clone().sub(sideA);
  const m3 = mid.clone().sub(sideB);

  const ring = [m0, m1, m2, m3];
  const segs = [];
  const pushSeg = (a, b) => segs.push(a.x, a.y, a.z, b.x, b.y, b.z);
  for (let i = 0; i < 4; i++) {
    const next = ring[(i + 1) % 4];
    pushSeg(p0, ring[i]);
    pushSeg(ring[i], p1);
    pushSeg(ring[i], next);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(segs, 3));
  return geo;
}

function gableCreateSkeletonWireframe03(disposables) {
  const p = {
    ankleY: 0.13,
    kneeY: 0.50,
    hipY: 0.88,
    waistY: 0.99,
    chestY: 1.24,
    neckY: 1.38,
    headH: 0.33,
    hipX: 0.108,
    shoulderX: 0.225,
    shoulderY: 1.31,
    upperArmL: 0.27,
    forearmL: 0.25,
  };
  const rig = gableCreateRig03(p);

  const wireMat = new THREE.LineBasicMaterial({ color: '#22d3ee' });
  const jointGeo = new THREE.EdgesGeometry(new THREE.OctahedronGeometry(0.028, 0));
  disposables.materials.push(wireMat);
  disposables.geometries.push(jointGeo);

  const addJointNode = (node, scale = 1.0) => {
    const j = new THREE.LineSegments(jointGeo, wireMat);
    j.scale.setScalar(scale);
    node.add(j);
  };

  const addBoneTo = (parent, targetVec, radius = 0.026) => {
    const bGeo = gableCreateBoneWireGeo03(targetVec, radius);
    if (!bGeo) return;
    disposables.geometries.push(bGeo);
    parent.add(new THREE.LineSegments(bGeo, wireMat));
  };

  const joints = [
    [rig.pelvis, 1.3], [rig.spine, 1.0], [rig.chest, 1.2], [rig.neck, 0.85], [rig.head, 1.0],
    [rig.hipL, 1.0], [rig.kneeL, 0.9], [rig.ankleL, 0.8],
    [rig.hipR, 1.0], [rig.kneeR, 0.9], [rig.ankleR, 0.8],
    [rig.shoulderL, 1.0], [rig.elbowL, 0.85], [rig.wristL, 0.7],
    [rig.shoulderR, 1.0], [rig.elbowR, 0.85], [rig.wristR, 0.7],
  ];
  for (const [j, s] of joints) addJointNode(j, s);

  addBoneTo(rig.pelvis, rig.spine.position, 0.032);
  addBoneTo(rig.pelvis, rig.hipL.position, 0.024);
  addBoneTo(rig.pelvis, rig.hipR.position, 0.024);
  addBoneTo(rig.spine, rig.chest.position, 0.036);
  addBoneTo(rig.chest, rig.neck.position, 0.026);
  addBoneTo(rig.chest, rig.shoulderL.position, 0.028);
  addBoneTo(rig.chest, rig.shoulderR.position, 0.028);
  addBoneTo(rig.neck, rig.head.position, 0.018);

  addBoneTo(rig.head, new THREE.Vector3(0, p.headH, 0), 0.042);
  const headCage = new THREE.EdgesGeometry(new THREE.BoxGeometry(0.28, p.headH, 0.27));
  disposables.geometries.push(headCage);
  const cageMesh = new THREE.LineSegments(headCage, wireMat);
  cageMesh.position.set(0, p.headH * 0.5, 0);
  rig.head.add(cageMesh);

  for (const [hip, knee, ankle] of [[rig.hipL, rig.kneeL, rig.ankleL], [rig.hipR, rig.kneeR, rig.ankleR]]) {
    addBoneTo(hip, knee.position, 0.030);
    addBoneTo(knee, ankle.position, 0.024);
    addBoneTo(ankle, new THREE.Vector3(0, -p.ankleY + 0.02, 0.14), 0.020);
  }

  for (const [sh, el, wr] of [[rig.shoulderL, rig.elbowL, rig.wristL], [rig.shoulderR, rig.elbowR, rig.wristR]]) {
    addBoneTo(sh, el.position, 0.024);
    addBoneTo(el, wr.position, 0.020);
    addBoneTo(wr, new THREE.Vector3(0, -0.09, 0.01), 0.016);
  }

  rig.shoulderL.rotation.z = -0.08;
  rig.shoulderR.rotation.z = 0.08;
  rig.elbowL.rotation.x = -0.14;
  rig.elbowR.rotation.x = -0.14;

  return { rig, phase: 2.8, hasProp: false };
}

// --- 5 Gen-03 Full-Body Figure Specs ---

const GABLE_FIGURES_03 = [
  {
    name: 'Blonde Woman (Gen 03 — Sculpt Pass)',
    x: -2.25,
    phase: 0.0,
    skin: '#f9bca6',
    hairStyle: 'blondeBob',
    hairColor: '#f0be2e',
    shirt: '#0d9488',
    collar: '#f0fdfa',
    decolletage: true,
    smoothBody: false,
    bareArms: true,
    connectedShoulders: true,
    armletColor: '#eab308',
    pants: '#1e3a8a',
    belt: '#451a03',
    buckle: '#eab308',
    shoe: 'runner',
    shoeColor: '#06b6d4',
    // 0.9x scaled body height with continuous torso->neck & connected shoulders
    ankleY: 0.11, kneeY: 0.40, hipY: 0.68, waistY: 0.77, chestY: 0.96, neckY: 1.06, shoulderY: 0.99,
    upperArmL: 0.21, forearmL: 0.19,
    shoulderX: 0.182, hipX: 0.102, bodyWidth: 0.88, bodyDepth: 0.90, waistPinch: 0.76,
    neckR: 0.052, legR: 0.062, armR: 0.044,
    head: {
      // Flat-shaded odd-slice (S=27) sculpt: center quad strip, seamless integrated T-bridge->nose, curved tucked teeth
      carvedEyes: true,
      smoothSkin: false,
      irisColor: '#0284c7',
      blushColor: '#f07c74',
      height: 0.44, rx: 0.236, rz: 0.218, p: 2.1, capTop: 0.32, botScale: 0.98, topScale: 0.78, chinTaper: 0.08,
      jawFwd: 0.022, chinDrop: 0.022, chinFwd: 0.028, chinTipFwd: 0.024, chinPoint: 0.010, cheekBone: 0.026,
      browShelf: 0.028, nasionIndent: 0.014, noseBridgeRise: 0.022, noseTipFwd: 0.038, noseTipWidth: 0.023, socketDepth: 0.032,
      eyeRow: 8, mouthRow: 5, mouthStrips: 3, mouthWidthScale: 0.74,
      topArch: 0.0, botDrop: 0.028, mouthDepth: 0.026, cornerDrop: 0.008,
      lipStyle: 'painted', lipRim: 0.012, lipColor: '#d96b7c',
      teeth: true,
      eyeTopArch: 0.030, eyeBotDrop: 0.015, eyeDepth: 0.050,
      brows: 'tapered', browColor: '#92540f',
      browOpts: { width: 0.084, archPeak: 0.004, innerH: 0.010, outerH: 0.005, tilt: 0.02, yOff: 0.012 },
      nose: 'integrated',
    },
  },
  {
    name: 'African Man (Gen 03)',
    x: -1.35,
    phase: 1.2,
    skin: '#6b4226',
    hairStyle: 'flatTopFade',
    hairColor: '#18181b',
    shirt: '#d97706',
    collar: '#fef3c7',
    pants: '#334155',
    belt: '#1c1917',
    buckle: '#cbd5e1',
    shoe: 'chukka',
    shoeColor: '#d6b37c',
    hipY: 0.90, waistY: 1.01, chestY: 1.27, neckY: 1.41, shoulderY: 1.34,
    shoulderX: 0.245, hipX: 0.112, bodyWidth: 1.06, bodyDepth: 1.04, waistPinch: 0.88,
    neckR: 0.066, legR: 0.075, armR: 0.060,
    head: {
      // Compact 80% height (0.34m), Clash flat-top block, calm closed mouth
      height: 0.34, rx: 0.168, rz: 0.158, p: 3.0, flatTop: 0.65, chinDrop: 0.032, jawFwd: 0.024, browShelf: 0.022,
      mouthRow: 5, mouthStrips: 4, topArch: 0.0, botDrop: 0.007, mouthDepth: 0.015,
      eyeStyle: 'bead', eyeR: 0.024, brows: 'bushy', browColor: '#18181b',
      browOpts: { archPeak: 0.006, tilt: 0.06, innerH: 0.019, yOff: 0.018 },
      nose: 'sculpted', noseScale: [1.05, 0.86, 1.00],
    },
  },
  {
    name: 'Asian Female Scientist (Gen 03)',
    x: -0.45,
    phase: 2.3,
    skin: '#f1d0b2',
    hairStyle: 'sciBun',
    hairColor: '#18181b',
    shirt: '#2563eb',
    coat: '#f8fafc',
    coatDrop: 0.28,
    collar: '#e2e8f0',
    pants: '#1e293b',
    belt: '#0f172a',
    shoe: 'loaf',
    shoeColor: '#dc2626',
    prop: 'flask',
    hipY: 0.86, waistY: 0.97, chestY: 1.21, neckY: 1.34, shoulderY: 1.28,
    shoulderX: 0.198, hipX: 0.102, bodyWidth: 0.88, bodyDepth: 0.90, waistPinch: 0.82,
    neckR: 0.048, legR: 0.064, armR: 0.048,
    head: {
      // Compact 80% height (0.33m), glasses-only, subtle closed painted smile
      height: 0.33, rx: 0.158, rz: 0.150, p: 2.0, chinDrop: 0.028, craniumBack: 0.024, chinTaper: -0.10,
      mouthRow: 5, mouthStrips: 4, topArch: 0.0, botDrop: 0.006, mouthDepth: 0.014,
      lipStyle: 'painted', lipRim: 0.010, lipColor: '#e11d48',
      eyeStyle: 'glassesOnly',
      brows: 'tapered', browColor: '#18181b', browOpts: { archPeak: 0.012, innerH: 0.010, yOff: 0.032 },
    },
  },
  {
    name: 'White Male College Kid (Gen 03)',
    x: 0.45,
    phase: 3.5,
    skin: '#f4cbb2',
    hairStyle: 'messySweep',
    hairColor: '#78350f',
    shirt: '#b91c1c',
    collar: '#fef2f2',
    pants: '#3b82f6',
    belt: '#451a03',
    shoe: 'sneaker',
    shoeColor: '#eab308',
    hipY: 0.88, waistY: 0.99, chestY: 1.24, neckY: 1.38, shoulderY: 1.31,
    shoulderX: 0.222, hipX: 0.108, bodyWidth: 0.98, bodyDepth: 0.98, waistPinch: 0.88,
    neckR: 0.058, legR: 0.070, armR: 0.054,
    head: {
      // Compact 80% height (0.33m), friendly relaxed half-smile
      height: 0.33, rx: 0.160, rz: 0.154, p: 2.0, chinDrop: 0.026, craniumBack: 0.020,
      mouthRow: 5, mouthStrips: 4, topArch: 0.0, botDrop: 0.011, mouthDepth: 0.018,
      eyeStyle: 'bead', eyeR: 0.023, brows: 'tapered', browColor: '#78350f',
      browOpts: { archPeak: 0.011, tilt: 0.06, yOff: 0.018 },
      nose: 'sculpted', noseScale: [0.88, 0.84, 0.90],
    },
  },
  {
    name: 'Rugged Ranger (Gen 03 #5)',
    x: 1.35,
    phase: 4.6,
    skin: '#e7b58e',
    hairStyle: 'rangerTuft',
    hairColor: '#c2410c',
    shirt: '#15803d',
    coat: '#78350f',
    coatDrop: 0.22,
    collar: '#451a03',
    gauntlet: '#451a03',
    glove: '#292524',
    pants: '#44403c',
    belt: '#292524',
    buckle: '#f59e0b',
    shoe: 'clashBoot',
    shoeColor: '#7e22ce',
    prop: 'staff',
    hipY: 0.90, waistY: 1.02, chestY: 1.28, neckY: 1.42, shoulderY: 1.35,
    shoulderX: 0.258, hipX: 0.115, bodyWidth: 1.10, bodyDepth: 1.08, waistPinch: 0.84,
    neckR: 0.072, legR: 0.078, armR: 0.064,
    head: {
      // Compact 80% height (0.34m), Clash flat-top hero, firm closed jaw expression
      height: 0.34, rx: 0.172, rz: 0.160, p: 3.2, flatTop: 0.72, chinDrop: 0.036, jawFwd: 0.026, browShelf: 0.024,
      mouthRow: 5, mouthStrips: 4, topArch: 0.002, botDrop: 0.007, mouthDepth: 0.015,
      lipStyle: 'sculpted', lipRim: 0.009,
      eyeStyle: 'muppet', eyeR: 0.030, lids: 0.38,
      brows: 'bushy', browColor: '#9a3412', browOpts: { archPeak: 0.005, tilt: -0.14, innerH: 0.020, yOff: 0.016 },
      nose: 'sculpted', noseScale: [1.02, 0.92, 1.02],
    },
  },
];

export class GableGen03 {
  constructor(scene, disposables, shadowGeo, shadowMat, zPos = 0.5) {
    this.figures = [];

    // ONE shared flat-shaded vertex-color material for all 5 fleshed-out figures!
    const sharedMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      vertexColors: true,
      roughness: 0.68,
      metalness: 0.02,
    });
    disposables.materials.push(sharedMat);

    for (const spec of GABLE_FIGURES_03) {
      const fig = gableCreateFigure03(spec, sharedMat, disposables);
      const shadow = new THREE.Mesh(shadowGeo, shadowMat);
      shadow.rotation.x = -Math.PI / 2;
      shadow.scale.set(1.05, 0.82, 1.0);
      shadow.position.set(0, 0.005, 0.03);
      fig.rig.root.add(shadow);

      fig.rig.root.position.set(spec.x, 0, zPos);
      scene.add(fig.rig.root);
      this.figures.push(fig);
    }

    // 6th figure on the front row: Cyan wireframe skeleton driven by the exact same rig!
    const skel = gableCreateSkeletonWireframe03(disposables);
    const sShadow = new THREE.Mesh(shadowGeo, shadowMat);
    sShadow.rotation.x = -Math.PI / 2;
    sShadow.scale.set(0.95, 0.75, 1.0);
    sShadow.position.set(0, 0.005, 0.03);
    skel.rig.root.add(sShadow);

    skel.rig.root.position.set(2.25, 0, zPos);
    scene.add(skel.rig.root);
    this.figures.push(skel);
  }

  update(t) {
    for (const f of this.figures) {
      const p = t + f.phase;
      const r = f.rig;
      // Subtle weight-shift breathing bob on pelvis/spine
      r.pelvis.position.y = r.p.hipY + Math.sin(p * 2.1) * 0.010;
      r.spine.rotation.x = Math.sin(p * 2.1) * 0.025;
      // Natural head look & slight nod
      r.head.rotation.y = Math.sin(p * 0.85) * 0.16;
      r.head.rotation.x = Math.sin(p * 1.35) * 0.04;
      // Relaxed arm swing + elbow follow-through
      r.shoulderL.rotation.x = Math.sin(p * 1.7) * 0.07;
      r.elbowL.rotation.x = -0.14 + Math.sin(p * 1.7 - 0.5) * 0.05;
      if (f.hasProp) {
        r.shoulderR.rotation.x = -0.25 + Math.sin(p * 2.1) * 0.04;
        r.elbowR.rotation.x = -0.62 + Math.sin(p * 2.1) * 0.04;
      } else {
        r.shoulderR.rotation.x = -Math.sin(p * 1.7) * 0.07;
        r.elbowR.rotation.x = -0.14 - Math.sin(p * 1.7 - 0.5) * 0.05;
      }
    }
  }
}
