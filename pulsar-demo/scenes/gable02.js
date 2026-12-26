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
// Generation 02 — Toolkit-Driven Full-Body Minifigures + Cyan Wireframe Rig
// ============================================================================
// Architecture:
//   1. Unified superellipse lofter (gableBuildLoftGeo02) + per-bone vertex-color
//      merger (gableMergeColoredGeos02) -> minimal draw calls per figure.
//   2. Real Gen-01 keeper shoes (GABLE_SHOES_01 #1,#3,#7,#10,#11,#15,#16).
//   3. Compact Clash-of-Clans head proportions (~80% height), relaxed closed
//      idle mouths, and sculpted tapered-lock clay hair (zero boxy helmets).
//   4. Explicit hierarchical skeleton rig shared with the cyan wireframe viewer.

// --- Core Toolkit Helpers ---

function gableBuildLoftGeo02(rings, segments = 14, { capTop = true, capBottom = true } = {}) {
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

// Bake an array of { geo, color?, matrix? } entries into one flat-shaded vertex-colored BufferGeometry.
function gableMergeColoredGeos02(entries) {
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

    const triCount = idx ? idx.count / 3 : pAttr.count / 3;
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
      n.crossVectors(e1, e2);
      const len = n.length();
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
const GABLE_KEEPER_SHOE_IDX_02 = {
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
function gableBuildHairLockGeo02(pts, radii, segs = 6) {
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

// Snug skull-hugging dome cap (smooth elliptical crown, never a boxy helmet).
function gableBuildSkullCapGeo02(headH, rx, rz, startV = 0.56, capBump = 0.014, p = 2.0) {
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
  return gableBuildLoftGeo02(rings, 14, { capTop: true, capBottom: false });
}

function gableBuildHairEntries02(style, color, headH, rx, rz) {
  const entries = [];
  const hiCol = new THREE.Color(color).lerp(new THREE.Color('#ffffff'), 0.14).getStyle();
  const darkCol = new THREE.Color(color).multiplyScalar(0.80).getStyle();
  const addLock = (pts, radii, col = color, segs = 6) => {
    entries.push({ geo: gableBuildHairLockGeo02(pts, radii, segs), color: col });
  };

  if (style === 'flatTopFade') {
    // Clean, snug close-cropped Clash fade hugging the head (no bulky helmet!)
    const rings = [
      [headH * 0.58, rx * 1.03, rz * 1.02, 2.2, -0.006],
      [headH * 0.78, rx * 1.05, rz * 1.04, 2.4, -0.005],
      [headH * 0.96, rx * 1.02, rz * 1.00, 2.5, -0.004],
      [headH * 1.06, rx * 0.86, rz * 0.84, 2.4, -0.004],
      [headH * 1.09, rx * 0.52, rz * 0.50, 2.2, -0.004],
    ];
    entries.push({ geo: gableBuildLoftGeo02(rings, 14), color });
  } else if (style === 'blondeBob') {
    // Clash Valkyrie / Archer inspired: snug crown + sweeping tapered side bangs + framing locks + curved ponytail
    entries.push({ geo: gableBuildSkullCapGeo02(headH, rx, rz, 0.55, 0.018, 2.0), color });

    // Sweeping side-parted bang locks curving across forehead to crisp tapered tips
    addLock(
      [[-rx * 0.35, headH * 0.96, rz * 0.55], [rx * 0.10, headH * 0.88, rz * 0.98], [rx * 0.62, headH * 0.68, rz * 0.86], [rx * 0.94, headH * 0.42, rz * 0.48]],
      [[0.042, 0.026], [0.048, 0.030], [0.036, 0.024], [0.005, 0.004]],
      hiCol
    );
    addLock(
      [[-rx * 0.42, headH * 0.92, rz * 0.48], [-rx * 0.76, headH * 0.74, rz * 0.72], [-rx * 0.96, headH * 0.46, rz * 0.45], [-rx * 0.88, headH * 0.16, rz * 0.20]],
      [[0.038, 0.024], [0.042, 0.026], [0.032, 0.020], [0.005, 0.004]],
      color
    );
    // Framing cheek/jaw tapered locks on both sides
    for (const dir of [-1, 1]) {
      addLock(
        [[dir * rx * 0.86, headH * 0.72, 0.0], [dir * rx * 1.04, headH * 0.46, 0.02], [dir * rx * 0.98, headH * 0.18, 0.04], [dir * rx * 0.78, -0.02, 0.06]],
        [[0.034, 0.046], [0.038, 0.052], [0.028, 0.038], [0.004, 0.005]],
        color
      );
      addLock(
        [[dir * rx * 0.74, headH * 0.66, -rz * 0.58], [dir * rx * 0.88, headH * 0.34, -rz * 0.72], [dir * rx * 0.72, 0.02, -rz * 0.62]],
        [[0.036, 0.044], [0.034, 0.042], [0.006, 0.006]],
        darkCol
      );
    }
    // Lush curved Clash ponytail sweeping out and down in back
    addLock(
      [[0, headH * 0.78, -rz * 0.92], [0, headH * 0.68, -rz * 1.48], [0.02, headH * 0.32, -rz * 1.72], [0.04, -0.08, -rz * 1.48]],
      [[0.032, 0.032], [0.058, 0.054], [0.046, 0.042], [0.006, 0.006]],
      hiCol,
      8
    );
    // Ponytail tie band
    entries.push({
      geo: new THREE.TorusGeometry(0.034, 0.009, 6, 10),
      color: '#0f766e',
      matrix: gableMat4(0, headH * 0.76, -rz * 1.02, 0.4, 0, 0),
    });
  } else if (style === 'sciBun') {
    // Sleek parted cap + delicate framing wisps + sculpted back chignon bun
    entries.push({ geo: gableBuildSkullCapGeo02(headH, rx, rz, 0.54, 0.015, 2.0), color });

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
    entries.push({ geo: gableBuildSkullCapGeo02(headH, rx, rz, 0.58, 0.014, 2.0), color: darkCol });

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
    entries.push({ geo: gableBuildSkullCapGeo02(headH, rx, rz, 0.62, 0.014, 2.2), color: darkCol });

    // Crisp cloth headband
    const bandRings = [
      [headH * 0.64, rx * 1.05, rz * 1.04, 2.4, -0.004],
      [headH * 0.75, rx * 1.06, rz * 1.05, 2.4, -0.004],
    ];
    entries.push({ geo: gableBuildLoftGeo02(bandRings, 14), color: '#1e293b' });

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

function gableCreateRig02(p) {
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

// --- Per-Bone Fleshed-Out Figure Builder (1 shared flat-shaded vertex-color material!) ---

function gableCreateFigure02(spec, sharedMat, disposables) {
  const p = {
    ankleY: 0.13,
    kneeY: 0.50,
    hipY: spec.hipY || 0.88,      // Higher waist default (~47% of ~1.86m height)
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

  const rig = gableCreateRig02(p);
  const addBakedBone = (parent, entries) => {
    const geo = gableMergeColoredGeos02(entries);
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

  // 1. Pelvis / Hips + Belt
  const pelvEntries = [];
  const pelvRings = [
    [-0.075, hipW * 0.92, 0.098 * dScale, 2.4],
    [0.015, hipW * 1.02, 0.106 * dScale, 2.5],
    [p.waistY - p.hipY + 0.015, hipW * waistPinch, 0.096 * dScale, 2.4],
  ];
  pelvEntries.push({ geo: gableBuildLoftGeo02(pelvRings, 14), color: spec.pants });
  // Belt band
  const beltY = p.waistY - p.hipY - 0.015;
  const beltRings = [
    [beltY - 0.022, hipW * waistPinch * 1.05, 0.102 * dScale, 2.6],
    [beltY + 0.022, hipW * waistPinch * 1.05, 0.102 * dScale, 2.6],
  ];
  pelvEntries.push({ geo: gableBuildLoftGeo02(beltRings, 14), color: spec.belt || '#1f2937' });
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
  const torsoRings = [
    [tBot, hipW * waistPinch * 1.02, 0.098 * dScale, 2.4],
    [tMid, chestW * 0.94, 0.114 * dScale, 2.6, 0.008],
    [tTop - 0.06, chestW * 1.02, 0.116 * dScale, 2.8, 0.004],
    [tTop, chestW * 0.72, 0.092 * dScale, 2.4, -0.002],
  ];
  torsoEntries.push({ geo: gableBuildLoftGeo02(torsoRings, 14), color: spec.shirt });

  // Optional coat / jacket lapels or open front panel
  if (spec.coat) {
    const coatBot = tBot - (spec.coatDrop || 0.24);
    for (const dir of [-1, 1]) {
      const panelRings = [
        [coatBot, chestW * 0.44, 0.056 * dScale, 2.6, 0.062 * dScale, dir * chestW * 0.56],
        [tMid, chestW * 0.42, 0.062 * dScale, 2.6, 0.066 * dScale, dir * chestW * 0.54],
        [tTop - 0.05, chestW * 0.40, 0.058 * dScale, 2.6, 0.056 * dScale, dir * chestW * 0.50],
      ];
      torsoEntries.push({ geo: gableBuildLoftGeo02(panelRings, 8), color: spec.coat });
    }
    // Back coat tail
    const backCoatRings = [
      [coatBot, chestW * 0.94, 0.056 * dScale, 2.6, -0.066 * dScale],
      [tMid, chestW * 0.96, 0.060 * dScale, 2.6, -0.068 * dScale],
      [tTop - 0.04, chestW * 0.94, 0.058 * dScale, 2.6, -0.060 * dScale],
    ];
    torsoEntries.push({ geo: gableBuildLoftGeo02(backCoatRings, 10), color: spec.coat });
  }

  // Collar / hoodie cowl / scarf accent
  if (spec.collar) {
    const colRings = [
      [tTop - 0.035, 0.088 * wScale, 0.086 * dScale, 2.4, -0.004],
      [tTop + 0.025, 0.098 * wScale, 0.094 * dScale, 2.4, -0.006],
    ];
    torsoEntries.push({ geo: gableBuildLoftGeo02(colRings, 12), color: spec.collar });
  }
  addBakedBone(rig.spine, torsoEntries);

  // 3. Neck
  const neckR = spec.neckR || 0.058;
  const neckRings = [
    [-0.025, neckR * 1.12, neckR * 1.08, 2.1],
    [0.075, neckR, neckR, 2.0],
  ];
  addBakedBone(rig.neck, [{ geo: gableBuildLoftGeo02(neckRings, 12), color: spec.skin }]);

  // 4. Head (reuses proven Gen-01 watertight carved-mouth capsule + tapered/bushy brows + lips + dental-arch teeth + hair!)
  const headEntries = [];
  const headSpec = { ...spec.head, color: spec.skin };
  const builtHead = gableBuildCarvedHeadGeo01(headSpec);
  headEntries.push({ geo: builtHead.geo });

  // Lips
  const lipStyle = headSpec.lipStyle || (headSpec.lipRim ? 'sculpted' : 'none');
  if (lipStyle !== 'none') {
    const lipCol = headSpec.lipColor || new THREE.Color(spec.skin).multiplyScalar(0.82).getStyle();
    const thick = typeof headSpec.lipRim === 'number' ? headSpec.lipRim : 0.012;
    if (lipStyle === 'painted') {
      headEntries.push({ geo: gableBuildPaintedLipGeo01(builtHead.lipCurveTop, 1, thick), color: lipCol });
      headEntries.push({ geo: gableBuildPaintedLipGeo01(builtHead.lipCurveBot, -1, thick * 1.15), color: lipCol });
    } else {
      headEntries.push({ geo: gableBuildLipRimGeo01(builtHead.lipCurveTop, 1, thick, 0.007), color: lipCol });
      headEntries.push({ geo: gableBuildLipRimGeo01(builtHead.lipCurveBot, -1, thick * 1.15, 0.008), color: lipCol });
    }
  }

  // Teeth
  if (headSpec.teeth) {
    headEntries.push({
      geo: gableBuildToothArchGeo01(builtHead.lipCurveTop, builtHead.inCurveTop, true, 0.014),
      color: '#f8fafc',
    });
  }

  // Eyes
  const eyeY = builtHead.eyeY + (headSpec.eyeYOff || 0);
  const eyeX = headSpec.eyeX !== undefined ? headSpec.eyeX : builtHead.eyeX * 1.05;
  const eyeZ = builtHead.eyeZ + (headSpec.eyeZOff || 0.006);
  const eyeStyle = headSpec.eyeStyle || 'bead';
  if (eyeStyle === 'bead') {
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
    const baseY = eyeY + (headSpec.eyeR || 0.028) + (opts.yOff !== undefined ? opts.yOff : 0.022);
    for (const dir of [-1, 1]) {
      headEntries.push({
        geo: gableBuildEyebrowGeo01(dir, headSpec.brows, opts),
        color: browCol,
        matrix: gableMat4(dir * eyeX, baseY, eyeZ + 0.012),
      });
    }
  }

  // Nose
  if (headSpec.nose === 'sculpted') {
    const [sx, sy, sz] = headSpec.noseScale || [0.95, 0.95, 0.95];
    headEntries.push({
      geo: gableBuildSculptedNoseGeo01(sx, sy, sz),
      color: spec.skin,
      matrix: gableMat4(0, builtHead.noseY - 0.018 * sy, builtHead.noseZ + 0.002),
    });
  }

  // Hair
  if (spec.hairStyle) {
    const hairParts = gableBuildHairEntries02(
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

  const keeperIdx = GABLE_KEEPER_SHOE_IDX_02[spec.shoe] !== undefined ? GABLE_KEEPER_SHOE_IDX_02[spec.shoe] : 2;
  const shoeSpec = { ...GABLE_SHOES_01[keeperIdx], color: spec.shoeColor || GABLE_SHOES_01[keeperIdx].color };

  for (const [hip, knee, ankle] of [[rig.hipL, rig.kneeL, rig.ankleL], [rig.hipR, rig.kneeR, rig.ankleR]]) {
    addBakedBone(hip, [{ geo: gableBuildLoftGeo02(thighRings, 10), color: spec.pants }]);
    addBakedBone(knee, [{ geo: gableBuildLoftGeo02(shinRings, 10), color: spec.pants }]);
    const shoeMesh = gableCreateShoe01(shoeSpec, disposables);
    shoeMesh.scale.setScalar(0.58);
    shoeMesh.position.set(0, -p.ankleY, 0.032);
    ankle.add(shoeMesh);
  }

  // 6. Arms (Upper Arm -> Forearm -> Stylized Mitten Hand + optional prop)
  const armR = (spec.armR || 0.056) * wScale;
  const sleeveCol = spec.coat || spec.shirt;
  const forearmCol = spec.shortSleeve ? spec.skin : (spec.gauntlet || sleeveCol);
  const upArmRings = [
    [-p.upperArmL - 0.01, armR * 0.86, armR * 0.86, 2.3],
    [-p.upperArmL * 0.4, armR * 0.98, armR * 0.98, 2.4],
    [0.035, armR * 1.08, armR * 1.06, 2.4],
  ];
  const foreArmRings = [
    [-p.forearmL + 0.01, armR * 0.72, armR * 0.74, 2.3],
    [-p.forearmL * 0.45, armR * 0.84, armR * 0.86, 2.3],
    [0.02, armR * 0.86, armR * 0.86, 2.3],
  ];

  const makeHandEntries = (dir) => {
    const hCol = spec.glove || spec.skin;
    const palmRings = [
      [-0.088, 0.032, 0.044, 2.6, 0.004],
      [-0.045, 0.038, 0.050, 2.6, 0.002],
      [0.010, 0.034, 0.040, 2.4, 0.0],
    ];
    const thumbRings = [
      [-0.058, 0.016, 0.018, 2.2, 0.044, -dir * 0.018],
      [-0.024, 0.018, 0.020, 2.2, 0.034, -dir * 0.014],
    ];
    return [
      { geo: gableBuildLoftGeo02(palmRings, 10), color: hCol },
      { geo: gableBuildLoftGeo02(thumbRings, 8), color: hCol },
    ];
  };

  for (const [dir, sh, el, wr] of [[-1, rig.shoulderL, rig.elbowL, rig.wristL], [1, rig.shoulderR, rig.elbowR, rig.wristR]]) {
    addBakedBone(sh, [{ geo: gableBuildLoftGeo02(upArmRings, 10), color: sleeveCol }]);
    addBakedBone(el, [{ geo: gableBuildLoftGeo02(foreArmRings, 10), color: forearmCol }]);
    const hEntries = makeHandEntries(dir);
    if (dir === 1 && spec.prop === 'flask') {
      hEntries.push({
        geo: gableBuildLoftGeo02([[-0.09, 0.032, 0.032, 2.2, 0.055], [-0.01, 0.018, 0.018, 2.0, 0.055], [0.06, 0.016, 0.016, 2.0, 0.055]], 10),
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

  // Slight natural relaxed arm/elbow pose
  rig.shoulderL.rotation.z = -0.08;
  rig.shoulderR.rotation.z = 0.08;
  rig.elbowL.rotation.x = -0.14;
  rig.elbowR.rotation.x = spec.prop ? -0.62 : -0.14;

  return { rig, phase: spec.phase || 0, hasProp: !!spec.prop };
}

// --- 6th Figure: Cyan Wireframe Skeleton Viewer (driven by the exact same rig!) ---

function gableCreateBoneWireGeo02(targetVec, radius = 0.026) {
  // Classic 3D-rig octahedral bone diamond from (0,0,0) -> targetVec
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

function gableCreateSkeletonWireframe02(disposables) {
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
  const rig = gableCreateRig02(p);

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
    const bGeo = gableCreateBoneWireGeo02(targetVec, radius);
    if (!bGeo) return;
    disposables.geometries.push(bGeo);
    parent.add(new THREE.LineSegments(bGeo, wireMat));
  };

  // Joint markers
  const joints = [
    [rig.pelvis, 1.3], [rig.spine, 1.0], [rig.chest, 1.2], [rig.neck, 0.85], [rig.head, 1.0],
    [rig.hipL, 1.0], [rig.kneeL, 0.9], [rig.ankleL, 0.8],
    [rig.hipR, 1.0], [rig.kneeR, 0.9], [rig.ankleR, 0.8],
    [rig.shoulderL, 1.0], [rig.elbowL, 0.85], [rig.wristL, 0.7],
    [rig.shoulderR, 1.0], [rig.elbowR, 0.85], [rig.wristR, 0.7],
  ];
  for (const [j, s] of joints) addJointNode(j, s);

  // Connect parent -> child bones
  addBoneTo(rig.pelvis, rig.spine.position, 0.032);
  addBoneTo(rig.pelvis, rig.hipL.position, 0.024);
  addBoneTo(rig.pelvis, rig.hipR.position, 0.024);
  addBoneTo(rig.spine, rig.chest.position, 0.036);
  addBoneTo(rig.chest, rig.neck.position, 0.026);
  addBoneTo(rig.chest, rig.shoulderL.position, 0.028);
  addBoneTo(rig.chest, rig.shoulderR.position, 0.028);
  addBoneTo(rig.neck, rig.head.position, 0.018);

  // Head crown bone + subtle wireframe head cage so total height & face direction read immediately
  addBoneTo(rig.head, new THREE.Vector3(0, p.headH, 0), 0.042);
  const headCage = new THREE.EdgesGeometry(new THREE.BoxGeometry(0.28, p.headH, 0.27));
  disposables.geometries.push(headCage);
  const cageMesh = new THREE.LineSegments(headCage, wireMat);
  cageMesh.position.set(0, p.headH * 0.5, 0);
  rig.head.add(cageMesh);

  // Legs + foot toe bones
  for (const [hip, knee, ankle] of [[rig.hipL, rig.kneeL, rig.ankleL], [rig.hipR, rig.kneeR, rig.ankleR]]) {
    addBoneTo(hip, knee.position, 0.030);
    addBoneTo(knee, ankle.position, 0.024);
    addBoneTo(ankle, new THREE.Vector3(0, -p.ankleY + 0.02, 0.14), 0.020);
  }

  // Arms + hand tip bones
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

// --- 5 Gen-02 Full-Body Figure Specs (Clash-of-Clans compact heads, closed idle mouths, real keeper shoes) ---

const GABLE_FIGURES_02 = [
  {
    name: 'Blonde Woman (Gen 02)',
    x: -2.25,
    phase: 0.0,
    skin: '#f3c6a5',
    hairStyle: 'blondeBob',
    hairColor: '#eab308',
    shirt: '#0d9488',
    collar: '#14b8a6',
    pants: '#1e3a8a',
    belt: '#451a03',
    buckle: '#eab308',
    shoe: 'runner',
    shoeColor: '#06b6d4',
    hipY: 0.87, waistY: 0.98, chestY: 1.22, neckY: 1.35, shoulderY: 1.29,
    shoulderX: 0.20, hipX: 0.105, bodyWidth: 0.90, bodyDepth: 0.92, waistPinch: 0.78,
    neckR: 0.050, legR: 0.066, armR: 0.048,
    head: {
      // Compact 80% height (0.32m), relaxed closed painted-lip smile
      height: 0.32, rx: 0.162, rz: 0.154, p: 2.0, botScale: 0.84, topScale: 1.04, chinTaper: -0.16,
      chinDrop: 0.032, cheekBone: 0.022,
      mouthRow: 5, mouthStrips: 4, topArch: 0.0, botDrop: 0.008, mouthDepth: 0.016,
      lipStyle: 'painted', lipRim: 0.011, lipColor: '#db2777',
      eyeStyle: 'muppet', eyeR: 0.032, brows: 'tapered', browColor: '#a16207',
      browOpts: { archPeak: 0.015, innerH: 0.011, outerH: 0.002, yOff: 0.016 },
      nose: 'sculpted', noseScale: [0.80, 0.78, 0.82],
    },
  },
  {
    name: 'African Man (Gen 02)',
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
    name: 'Asian Female Scientist (Gen 02)',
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
    name: 'White Male College Kid (Gen 02)',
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
    name: 'Rugged Ranger (Gen 02 #5)',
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

export class GableGen02 {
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

    for (const spec of GABLE_FIGURES_02) {
      const fig = gableCreateFigure02(spec, sharedMat, disposables);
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
    const skel = gableCreateSkeletonWireframe02(disposables);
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
