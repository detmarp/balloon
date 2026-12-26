// ============================================================================
// Generation 03 — Rig, Continuous Decolletage Torso, Figure Assembler & Skeleton
// ============================================================================
import * as THREE from "../../../vendor/three/three.module.min.js";
import { redshiftBuildLoftGeo, redshiftMergeColoredGeos, redshiftMat4 } from "../../geom.js";
import {
  minifigCreateShoe,
  minifigBuildLipRimGeo,
  minifigBuildPaintedLipGeo,
  minifigBuildEyebrowGeo,
} from "./parts.js";
import {
  gableBuildCarvedHeadGeo03,
  gableBuildCurvedToothArchGeo03,
  gableBuildSoftNoseGeo03,
  gableBuildLashRimGeo03,
  gableBuildSmoothLowerLipGeo03,
} from "./head.js";
import { gableBuildHairEntries03 } from "./hair.js";

// --- Shared Hierarchical Skeleton Rig (used by both figures & cyan wireframe) ---

export function gableCreateRig03(p) {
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

// ============================================================================
// Universal Continuous Skin Torso + Collarbones + Blended Shoulders + Neck
// ============================================================================
// Fundamental humanoid base (all figures share this continuous mesh—no peg neck, no shoulder spheres!).
// bodyBuild: 'female' (bust/cleavage/underboob), 'male' (broad athletic chest/thicker neck), 'slim' (slender chest).
export function gableBuildDecolletageTorsoGeo03(
  tBot, tTop, hipW, waistPinch, chestW, dScale, skinHex,
  { bodyBuild = 'female', neckR = 0.056, bustScale = 1.0, fullTorso = false } = {}
) {
  const S = 24;
  const h = tTop - tBot;
  const isFemale = bodyBuild === 'female';
  const isMale = bodyBuild === 'male';
  const bS = isFemale ? bustScale : 1.0;
  const wrapPi = (a) => {
    let x = a;
    while (x > Math.PI) x -= Math.PI * 2;
    while (x < -Math.PI) x += Math.PI * 2;
    return x;
  };
  const gauss = (d, s) => Math.exp(-(d * d) / (2 * s * s));

  const nR = isMale ? Math.max(neckR, 0.068) : neckR;
  const shCapW = isMale ? chestW * 1.18 : chestW * 1.13;

  // Lower torso bands (waist/belly/ribcage) only emitted when fullTorso: true
  const lowerBands = fullTorso ? [
    [0.00 * h, hipW * waistPinch * 1.02,         0.092 * dScale, 2.1,  0.000, 0.000, 0.000, 0.000, 0.000],
    [0.12 * h, hipW * waistPinch * 0.96,         0.088 * dScale, 2.1,  0.002, 0.000, 0.000, 0.000, 0.000],
    [0.24 * h, chestW * (isMale ? 0.90 : 0.80),  0.090 * dScale, 2.1,  0.000, 0.000, 0.000, isFemale ? 0.012 * bS : 0.004, 0.000],
  ] : [];

  // Sculpted bust / décolletage / blended shoulders / continuous neck bands:
  // Female profile uses two gently-rounded front bands (0.51*h and 0.59*h) for a softer, fuller front curve instead of an acute point.
  const bustBands = [
    [0.35 * h,         chestW * (isMale ? 0.96 : 0.84), 0.092 * dScale, 2.1, -0.003, 0.000, 0.000, isFemale ? 0.022 * bS : 0.006, 0.000], // sculptural base / underbreast
    [0.43 * h,         chestW * (isMale ? 1.01 : 0.91), 0.104 * dScale, 2.2,  0.008, isFemale ? 0.046 * bS : (isMale ? 0.012 : 0.006), isFemale ? 0.020 * bS : 0.004, 0.000, 0.000], // rounded lower curve
    [0.51 * h,         chestW * (isMale ? 1.05 : 0.96), 0.110 * dScale, 2.2,  0.012, isFemale ? 0.056 * bS : (isMale ? 0.020 : 0.010), isFemale ? 0.028 * bS : 0.006, 0.000, 0.000], // lower-front rounded plane
    [0.59 * h,         chestW * (isMale ? 1.07 : 0.98), 0.110 * dScale, 2.2,  0.012, isFemale ? 0.054 * bS : (isMale ? 0.020 : 0.009), isFemale ? 0.028 * bS : 0.006, 0.000, 0.000], // upper-front rounded plane
    [0.69 * h,         chestW * (isMale ? 1.08 : 0.99), 0.104 * dScale, 2.2,  0.008, isFemale ? 0.028 * bS : (isMale ? 0.010 : 0.004), isFemale ? 0.018 * bS : 0.004, 0.000, 0.008], // gentle upper slope -> armpit
    [0.78 * h,         shCapW,                          0.096 * dScale, 2.2,  0.002, isFemale ? 0.006 * bS : 0.000, isFemale ? 0.004 * bS : 0.000, 0.000, 0.024], // blended shoulder cap
    [0.86 * h,         shCapW * 0.90,                   0.086 * dScale, 2.1, -0.002, 0.000, 0.000, 0.000, 0.016], // collarbone / traps slope
    [0.93 * h,         chestW * 0.56,                   0.072 * dScale, 2.0, -0.005, 0.000, 0.000, 0.000, 0.000], // smooth neck flare
    [1.00 * h,         nR * 1.12,                       nR * 1.08,      2.0, -0.007, 0.000, 0.000, 0.000, 0.000], // lower neck
    [1.00 * h + 0.035, nR,                              nR * 0.96,      2.0, -0.008, 0.000, 0.000, 0.000, 0.000], // mid neck
    [1.00 * h + 0.072, nR * 1.16,                       nR * 1.12,      2.0, -0.010, 0.000, 0.000, 0.000, 0.000], // upper neck -> sub-jaw
    [1.00 * h + 0.110, nR * 1.48,                       nR * 1.42,      2.0, -0.006, 0.000, 0.000, 0.000, 0.000], // seats inside skull base
  ];
  const bands = [...lowerBands, ...bustBands];

  const sampled = bands.map(([yOff, rx, rz, p, zOff, bustAmt, cleavAmt, underTuck, shDrop]) => {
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
      const sideMask = Math.pow(Math.abs(ca), 3.0);

      let px = sx * rx;
      let py = y - shDrop * sideMask;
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
      pts[k] = [px, py, pz];
    }
    return pts;
  });

  const skinCol = new THREE.Color(skinHex);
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
    for (let k = 0; k < S; k++) {
      const kn = (k + 1) % S;
      pushTriFlat(r0[k], r1[k], r0[kn], skinCol);
      pushTriFlat(r1[k], r1[kn], r0[kn], skinCol);
    }
  }

  const botY = tBot + bands[0][0];
  const botC = [0, botY, bands[0][4]];
  const topC = [0, tBot + h + 0.110, -0.006];
  const botR = sampled[0];
  const topR = sampled[sampled.length - 1];
  for (let k = 0; k < S; k++) {
    const kn = (k + 1) % S;
    pushTriFlat(botC, botR[k], botR[kn], skinCol);
    pushTriFlat(topC, topR[kn], topR[k], skinCol);
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(norm, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  return geo;
}

// ============================================================================
// Chunky Layered Clothing Shell Builder (Physical Geometry Outside the Body!)
// ============================================================================
// Wraps a thick outer + inner garment shell (+0.016..0.022m chunky Clash-of-Clans feel)
// with real top neckline rim thickness and bottom hem over the skin torso.
export function gableBuildClothingShellGeo03(
  tBot, tTop, hipW, waistPinch, chestW, dScale, shirtHex, trimHex,
  { outfit = 'crew', bodyBuild = 'female', thick = 0.017, dropBelow = 0.0, bustScale = 1.0 } = {}
) {
  const S = 24;
  const h = tTop - tBot;
  const isFemale = bodyBuild === 'female';
  const isMale = bodyBuild === 'male';
  const bS = isFemale ? bustScale : 1.0;
  const wrapPi = (a) => {
    let x = a;
    while (x > Math.PI) x -= Math.PI * 2;
    while (x < -Math.PI) x += Math.PI * 2;
    return x;
  };
  const gauss = (d, s) => Math.exp(-(d * d) / (2 * s * s));

  // Build garment rings from bottom hem up to neckline
  // Each ring: [yOff, rx, rz, p, zOff, bustAmt, cleavAmt, underTuck, neckDipFront]
  const yStart = -dropBelow;
  let bands;
  if (outfit === 'sweetheart') {
    // Chunky sculpted bodice matching the softer, rounder 2-band front female bust profile!
    bands = [
      [yStart,   hipW * waistPinch * 1.04, 0.095 * dScale, 2.2,  0.000, 0.000, 0.000, 0.000, 0.000],
      [0.14 * h, hipW * waistPinch * 0.98, 0.091 * dScale, 2.2,  0.002, 0.000, 0.000, 0.000, 0.000],
      [0.34 * h, chestW * 0.86,            0.093 * dScale, 2.2, -0.002, 0.000, 0.000, 0.018 * bS, 0.000],
      [0.44 * h, chestW * 0.93,            0.106 * dScale, 2.2,  0.008, 0.046 * bS, 0.020 * bS, 0.000, 0.000],
      [0.52 * h, chestW * 0.97,            0.111 * dScale, 2.2,  0.012, 0.056 * bS, 0.028 * bS, 0.000, 0.000],
      [0.61 * h, chestW * 0.98,            0.111 * dScale, 2.2,  0.012, 0.052 * bS, 0.026 * bS, 0.000, 0.054], // sweetheart dip
    ];
  } else if (outfit === 'scoop') {
    bands = [
      [yStart,   hipW * waistPinch * 1.05, 0.096 * dScale, 2.2,  0.000, 0.000, 0.000, 0.000, 0.000],
      [0.24 * h, chestW * 0.88,            0.095 * dScale, 2.2,  0.002, 0.000, 0.000, isFemale ? 0.012 * bS : 0.000, 0.000],
      [0.52 * h, chestW * 0.97,            0.110 * dScale, 2.2,  0.010, isFemale ? 0.044 * bS : 0.010, isFemale ? 0.018 * bS : 0.004, 0.000, 0.000],
      [0.74 * h, chestW * 1.00,            0.102 * dScale, 2.2,  0.004, isFemale ? 0.014 * bS : 0.000, 0.000, 0.000, 0.036],
      [0.86 * h, chestW * 0.88,            0.090 * dScale, 2.1, -0.002, 0.000, 0.000, 0.000, 0.048],
    ];
  } else {
    // 'crew', 'hoodie', 'robe': full chunky upper-torso garment wrapping up to the collar
    const topW = isMale ? chestW * 1.10 : chestW * 1.04;
    const hemW = outfit === 'robe' ? hipW * 1.24 : hipW * waistPinch * 1.08;
    bands = [
      [yStart,   hemW,                    (outfit === 'robe' ? 0.120 : 0.102) * dScale, 2.3,  0.002, 0.000, 0.000, 0.000, 0.000],
      [0.22 * h, chestW * 0.95,           0.104 * dScale, 2.3,  0.004, 0.000, 0.000, 0.000, 0.000],
      [0.52 * h, chestW * 1.04,           0.116 * dScale, 2.4,  0.010, isFemale ? 0.036 * bS : (isMale ? 0.016 : 0.008), 0.008 * bS, 0.000, 0.000],
      [0.78 * h, topW,                    0.108 * dScale, 2.3,  0.003, 0.000, 0.000, 0.000, 0.010],
      [0.90 * h, chestW * 0.72,           0.088 * dScale, 2.1, -0.003, 0.000, 0.000, 0.000, 0.022],
    ];
  }

  const outerRings = [];
  const innerRings = [];
  for (const [yOff, rx, rz, p, zOff, bustAmt, cleavAmt, underTuck, neckDip] of bands) {
    const exp = 2 / p;
    const oRing = new Array(S);
    const iRing = new Array(S);
    for (let k = 0; k < S; k++) {
      const a = (k / S) * Math.PI * 2;
      const ca = Math.cos(a);
      const sa = Math.sin(a);
      const sx = Math.sign(ca) * Math.pow(Math.abs(ca), exp);
      const sz = Math.sign(sa) * Math.pow(Math.abs(sa), exp);
      const dFront = wrapPi(a - Math.PI / 2);
      const frontMask = Math.max(0, Math.cos(dFront));

      let px = sx * (rx + thick);
      let pz = zOff + sz * (rz + thick);
      let py = tBot + yOff;

      if (neckDip > 0) {
        if (outfit === 'sweetheart') {
          // Heart-shaped dip in center cleavage + slight rise over bust peaks!
          const dipCenter = gauss(dFront, 0.28);
          const liftBust = gauss(dFront + 0.44, 0.24) + gauss(dFront - 0.44, 0.24);
          py = py - neckDip * dipCenter + 0.014 * liftBust;
        } else {
          py -= neckDip * frontMask * frontMask;
        }
      }

      if (bustAmt > 0) {
        const moundL = gauss(dFront + 0.40, 0.28);
        const moundR = gauss(dFront - 0.40, 0.28);
        const valley = gauss(dFront, 0.14);
        pz += bustAmt * (moundL + moundR);
        pz -= cleavAmt * valley;
        px += (moundR - moundL) * bustAmt * 0.18;
      }
      if (underTuck > 0) {
        pz -= underTuck * frontMask * frontMask;
      }

      oRing[k] = [px, py, pz];
      iRing[k] = [px - sx * thick * 0.92, py, pz - sz * thick * 0.92];
    }
    outerRings.push(oRing);
    innerRings.push(iRing);
  }

  const shirtCol = new THREE.Color(shirtHex);
  const trimCol = new THREE.Color(trimHex || shirtHex);
  const inCol = new THREE.Color(shirtHex).multiplyScalar(0.55);
  const pos = [];
  const norm = [];
  const col = [];

  const pushTri = (p0, p1, p2, c) => {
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

  const nR = outerRings.length;
  for (let ri = 0; ri < nR - 1; ri++) {
    const o0 = outerRings[ri], o1 = outerRings[ri + 1];
    const i0 = innerRings[ri], i1 = innerRings[ri + 1];
    for (let k = 0; k < S; k++) {
      const kn = (k + 1) % S;
      // Outer shell (+outward)
      pushTri(o0[k], o1[k], o0[kn], shirtCol);
      pushTri(o1[k], o1[kn], o0[kn], shirtCol);
      // Inner shell (-inward)
      pushTri(i0[k], i0[kn], i1[k], inCol);
      pushTri(i1[k], i0[kn], i1[kn], inCol);
    }
  }
  // Top chunky neckline rim (in trimCol!) + bottom chunky hem rim
  const oTop = outerRings[nR - 1], iTop = innerRings[nR - 1];
  const oBot = outerRings[0], iBot = innerRings[0];
  for (let k = 0; k < S; k++) {
    const kn = (k + 1) % S;
    pushTri(oTop[k], iTop[k], oTop[kn], trimCol);
    pushTri(iTop[k], iTop[kn], oTop[kn], trimCol);
    pushTri(oBot[k], oBot[kn], iBot[k], shirtCol);
    pushTri(iBot[k], oBot[kn], iBot[kn], shirtCol);
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(norm, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  return geo;
}

// ============================================================================
// Sculpted Mitten Hand Builder (Thin Palm + Thin Curved Finger Mitten + Thumb)
// ============================================================================
// Coordinate frame at wrist (dir = -1 left, +1 right):
//   -Y = down toward fingertips, +Z = forward (thumb side), -dir*X = palm facing inward
export function gableBuildMittenHandGeo03(dir, handHex, scale = 1.0) {
  const s = scale;
  const S = 14;
  const colObj = new THREE.Color(handHex);
  const pos = [];
  const norm = [];
  const col = [];

  const pushTri = (p0, p1, p2) => {
    const e1x = p1[0] - p0[0], e1y = p1[1] - p0[1], e1z = p1[2] - p0[2];
    const e2x = p2[0] - p0[0], e2y = p2[1] - p0[1], e2z = p2[2] - p0[2];
    let nx = e1y * e2z - e1z * e2y;
    let ny = e1z * e2x - e1x * e2z;
    let nz = e1x * e2y - e1y * e2x;
    const len = Math.hypot(nx, ny, nz) || 1;
    nx /= len; ny /= len; nz /= len;
    pos.push(p0[0], p0[1], p0[2], p1[0], p1[1], p1[2], p2[0], p2[1], p2[2]);
    norm.push(nx, ny, nz, nx, ny, nz, nx, ny, nz);
    col.push(colObj.r, colObj.g, colObj.b, colObj.r, colObj.g, colObj.b, colObj.r, colObj.g, colObj.b);
  };

  // Palm -> thin curved finger mitten blade (thin in X, wide in Z, cupped gently inward)
  // [y, rx (thickness), rz (width), p, zOff, xOff, yTipSlant]
  const palmBands = [
    [ 0.012 * s, 0.022 * s, 0.028 * s, 2.2,  0.000 * s,  0.000 * s,        0.000 * s], // wrist join
    [-0.014 * s, 0.018 * s, 0.036 * s, 2.3,  0.003 * s, -dir * 0.001 * s,  0.000 * s], // heel of palm
    [-0.044 * s, 0.017 * s, 0.043 * s, 2.5,  0.004 * s, -dir * 0.003 * s, -0.002 * s], // flat thin palm
    [-0.068 * s, 0.014 * s, 0.042 * s, 2.5,  0.003 * s, -dir * 0.006 * s, -0.004 * s], // knuckle ridge
    [-0.094 * s, 0.011 * s, 0.036 * s, 2.5,  0.002 * s, -dir * 0.011 * s, -0.006 * s], // thin finger mitten
    [-0.112 * s, 0.007 * s, 0.023 * s, 2.2,  0.002 * s, -dir * 0.015 * s, -0.007 * s], // rounded fingertip
  ];

  const buildLoftPart = (bands, segs) => {
    const rings = bands.map(([y, rx, rz, p, zOff, xOff, slant]) => {
      const exp = 2 / p;
      const ring = new Array(segs);
      for (let k = 0; k < segs; k++) {
        const a = (k / segs) * Math.PI * 2;
        const ca = Math.cos(a), sa = Math.sin(a);
        const sx = Math.sign(ca) * Math.pow(Math.abs(ca), exp);
        const sz = Math.sign(sa) * Math.pow(Math.abs(sa), exp);
        ring[k] = [xOff + sx * rx, y + sz * slant, zOff + sz * rz];
      }
      return ring;
    });
    // Bands ordered top (+Y) to bottom (-Y), so r1 is below r0 -> flip winding for +outward
    for (let ri = 0; ri < rings.length - 1; ri++) {
      const rTop = rings[ri], rBot = rings[ri + 1];
      for (let k = 0; k < segs; k++) {
        const kn = (k + 1) % segs;
        pushTri(rBot[k], rTop[k], rBot[kn]);
        pushTri(rTop[k], rTop[kn], rBot[kn]);
      }
    }
    const topR = rings[0], botR = rings[rings.length - 1];
    const topC = [bands[0][5], bands[0][0], bands[0][4]];
    const botC = [bands[bands.length - 1][5], bands[bands.length - 1][0], bands[bands.length - 1][4]];
    for (let k = 0; k < segs; k++) {
      const kn = (k + 1) % segs;
      pushTri(topC, topR[kn], topR[k]);
      pushTri(botC, botR[k], botR[kn]);
    }
  };

  buildLoftPart(palmBands, S);

  // Sculpted thumb emerging organically from +Z / inner-palm side
  const thumbBands = [
    [-0.016 * s, 0.014 * s, 0.017 * s, 2.1, 0.020 * s, -dir * 0.004 * s, 0.0],
    [-0.038 * s, 0.012 * s, 0.015 * s, 2.2, 0.043 * s, -dir * 0.012 * s, 0.0],
    [-0.060 * s, 0.010 * s, 0.013 * s, 2.2, 0.053 * s, -dir * 0.017 * s, 0.0],
    [-0.073 * s, 0.007 * s, 0.009 * s, 2.0, 0.051 * s, -dir * 0.019 * s, 0.0],
  ];
  buildLoftPart(thumbBands, 10);

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(norm, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  return geo;
}

// ============================================================================
// Continuous Bifurcated Cloth-Pattern Pants Builder (Watertight Jeans/Trousers)
// ============================================================================
// Built in rig.pelvis coordinates (y = 0 at hipY). Smoothly transitions from
// waistband -> hip yoke & sculpted seat -> crotch saddle split -> two tailored
// trouser legs down to cuffed hems (ZERO intersecting pelvis/leg cylinder seams!).
export function gableBuildPantsGeo03(p, hipW, waistPinch, dScale, legR, pantsHex) {
  const S = 24; // Evenly divisible by 4: k=0 (+X), k=6 (+Z front fly), k=12 (-X), k=18 (-Z back seat)
  const baseCol = new THREE.Color(pantsHex);
  const cuffCol = new THREE.Color(pantsHex).multiplyScalar(0.84);
  const pos = [];
  const norm = [];
  const col = [];

  const pushTri = (p0, p1, p2, c) => {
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

  // Mirror quad diagonals across x = 0 for exact flat-shaded left/right symmetry
  const pushQuadSym = (b0, t0, t1, b1, c) => {
    const cx = (b0[0] + t0[0] + t1[0] + b1[0]) * 0.25;
    if (cx < 0) {
      pushTri(b0, t0, t1, c);
      pushTri(b0, t1, b1, c);
    } else {
      pushTri(b0, t0, b1, c);
      pushTri(t0, t1, b1, c);
    }
  };

  const wrapPi = (a) => {
    let x = a;
    while (x > Math.PI) x -= Math.PI * 2;
    while (x < -Math.PI) x += Math.PI * 2;
    return x;
  };
  const gauss = (d, s) => Math.exp(-(d * d) / (2 * s * s));

  const waistY = p.waistY - p.hipY;
  const kneeY = p.kneeY - p.hipY;
  const ankleY = p.ankleY - p.hipY;

  // Upper waist/hip/seat rings (ordered top -> bottom down to crotch split ring)
  // [y, rx, rz, pExp, seatAmt, frontFlat, crotchPinch, centerDip]
  const upperSpec = [
    [waistY + 0.022, hipW * waistPinch * 0.99,         0.094 * dScale, 2.3, 0.002, 0.004, 0.00, 0.000], // top waistband
    [waistY - 0.018, hipW * (waistPinch * 0.55 + 0.45), 0.100 * dScale, 2.3, 0.006, 0.006, 0.00, 0.000], // belt/yoke line
    [ 0.022,         hipW * 1.03,                      0.105 * dScale, 2.4, 0.012, 0.008, 0.00, 0.000], // upper hip / pockets
    [-0.032,         hipW * 1.05,                      0.107 * dScale, 2.4, 0.018, 0.008, 0.14, 0.004], // full hip / seat curve
    [-0.088,         hipW * 1.02,                      0.102 * dScale, 2.3, 0.008, 0.006, 0.48, 0.020], // crotch split ring
  ];

  const upperRings = upperSpec.map(([y, rx, rz, pExp, seatAmt, frontFlat, pinch, dip]) => {
    const exp = 2 / pExp;
    const ring = new Array(S);
    for (let k = 0; k < S; k++) {
      const a = (k / S) * Math.PI * 2;
      const ca = Math.cos(a), sa = Math.sin(a);
      const sx = Math.sign(ca) * Math.pow(Math.abs(ca), exp);
      const sz = Math.sign(sa) * Math.pow(Math.abs(sa), exp);
      const dFront = wrapPi(a - Math.PI / 2);
      const dBack = wrapPi(a + Math.PI / 2);

      let px = sx * rx;
      let pz = sz * rz;
      let py = y;

      // Subtle sculpted glutes (two rounded swells + center seam tuck) & flatter front rise
      if (seatAmt > 0) {
        const gluteL = gauss(dBack + 0.44, 0.36);
        const gluteR = gauss(dBack - 0.44, 0.36);
        const seam = gauss(dBack, 0.14);
        pz -= seatAmt * (gluteL + gluteR) - seatAmt * 0.25 * seam;
      }
      if (frontFlat > 0) {
        pz -= frontFlat * gauss(dFront, 0.55);
      }
      // Smooth peanut-pinch at front/back center approaching crotch bifurcation
      if (pinch > 0) {
        const centerMask = gauss(dFront, 0.32) + gauss(dBack, 0.32);
        pz *= 1 - pinch * centerMask;
        py -= dip * centerMask;
      }
      ring[k] = [px, py, pz];
    }
    return ring;
  });

  // Connect upper rings (ordered top -> bottom)
  for (let ri = 0; ri < upperRings.length - 1; ri++) {
    const rTop = upperRings[ri], rBot = upperRings[ri + 1];
    for (let k = 0; k < S; k++) {
      const kn = (k + 1) % S;
      pushQuadSym(rBot[k], rTop[k], rTop[kn], rBot[kn], baseCol);
    }
  }
  // Cap top waist opening
  const topR = upperRings[0];
  const topC = [0, upperSpec[0][0], 0];
  for (let k = 0; k < S; k++) {
    const kn = (k + 1) % S;
    pushTri(topC, topR[kn], topR[k], baseCol);
  }

  // Bifurcate splitRing into two 14-vertex watertight leg loops sharing crotch saddle vertex C!
  const splitR = upperRings[upperRings.length - 1];
  const crotchC = [0, -0.118, -0.005];

  const rightTopLoop = [
    splitR[18], splitR[19], splitR[20], splitR[21], splitR[22], splitR[23],
    splitR[0],  splitR[1],  splitR[2],  splitR[3],  splitR[4],  splitR[5],  splitR[6],
    crotchC,
  ];
  const leftTopLoop = [
    splitR[6],  splitR[7],  splitR[8],  splitR[9],  splitR[10], splitR[11],
    splitR[12], splitR[13], splitR[14], splitR[15], splitR[16], splitR[17], splitR[18],
    crotchC,
  ];

  // Tailored trouser leg profile rings below the crotch split
  // [y, rx, rz, pExp, zOff, isCuff]
  const legBands = [
    [-0.165,                 legR * 1.00, legR * 1.04, 2.3,  0.000, false], // upper thigh relax
    [kneeY * 0.58,           legR * 0.93, legR * 0.96, 2.3,  0.002, false], // mid-thigh drape
    [kneeY,                  legR * 0.84, legR * 0.88, 2.3,  0.004, false], // slight knee crease
    [(kneeY + ankleY) * 0.5, legR * 0.80, legR * 0.84, 2.3, -0.003, false], // calf drape
    [ankleY + 0.022,         legR * 0.77, legR * 0.80, 2.2,  0.000, true],  // cuff fold top
    [ankleY - 0.006,         legR * 0.81, legR * 0.84, 2.3,  0.002, true],  // jeans hem over shoe
  ];

  const buildLegTube = (dir, topLoop) => {
    const cx = dir * p.hipX;
    const N = 14;
    // Exact mirrored angles so each loop connects to topLoop with ZERO twist
    const angles = new Array(N);
    for (let i = 0; i < N; i++) {
      if (dir > 0) {
        // Right leg: i=0 back-inner (-0.62*PI) -> i=6 outer (0) -> i=12 front-inner (+0.62*PI) -> i=13 inner (PI)
        angles[i] = i < 13 ? (-0.62 + (i / 12) * 1.24) * Math.PI : Math.PI;
      } else {
        // Left leg: i=0 front-inner (+0.38*PI) -> i=6 outer (PI) -> i=12 back-inner (+1.62*PI) -> i=13 inner (0)
        angles[i] = i < 13 ? (0.38 + (i / 12) * 1.24) * Math.PI : 0;
      }
    }

    const rings = [topLoop];
    for (const [y, rx, rz, pExp, zOff] of legBands) {
      const exp = 2 / pExp;
      const ring = new Array(N);
      for (let i = 0; i < N; i++) {
        const a = angles[i];
        const ca = Math.cos(a), sa = Math.sin(a);
        const sx = Math.sign(ca) * Math.pow(Math.abs(ca), exp);
        const sz = Math.sign(sa) * Math.pow(Math.abs(sa), exp);
        // Keep inner thigh slightly clear of x = 0 so the two legs have a crisp daylight seam
        let px = cx + sx * rx;
        if (dir > 0 && px < 0.008) px = 0.008;
        if (dir < 0 && px > -0.008) px = -0.008;
        ring[i] = [px, y, zOff + sz * rz];
      }
      rings.push(ring);
    }

    for (let ri = 0; ri < rings.length - 1; ri++) {
      const rTop = rings[ri], rBot = rings[ri + 1];
      const segCol = (ri >= rings.length - 2) ? cuffCol : baseCol;
      for (let i = 0; i < N; i++) {
        const inx = (i + 1) % N;
        pushQuadSym(rBot[i], rTop[i], rTop[inx], rBot[inx], segCol);
      }
    }
    // Cap ankle hem opening
    const botR = rings[rings.length - 1];
    const botC = [cx, legBands[legBands.length - 1][0], 0];
    for (let i = 0; i < N; i++) {
      const inx = (i + 1) % N;
      pushTri(botC, botR[i], botR[inx], cuffCol);
    }
  };

  buildLegTube(1, rightTopLoop);
  buildLegTube(-1, leftTopLoop);

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(norm, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  return geo;
}

// ============================================================================
// Chunky Double-Walled Knee / Below-Knee Skirt Builder (Real Cloth Thickness!)
// ============================================================================
// Built in rig.pelvis coordinates. Outer shell + dark inner lining + chunky hem rim,
// with soft symmetric A-line fabric waves flaring gracefully over bare legs.
export function gableBuildSkirtGeo03(p, hipW, waistPinch, dScale, skirtHex, trimHex, { hemDrop = 0.055, thick = 0.014 } = {}) {
  const S = 24;
  const waistY = p.waistY - p.hipY;
  const kneeY = p.kneeY - p.hipY;
  const hemY = kneeY - hemDrop; // Just below the knee!

  // [y, rx, rz, pExp, zOff, waveAmp] ordered bottom hem -> top waist
  const bands = [
    [hemY,           hipW * 1.54,                 0.168 * dScale, 2.1, -0.004, 0.012], // just-below-knee hem
    [kneeY + 0.015,  hipW * 1.44,                 0.156 * dScale, 2.1, -0.003, 0.009], // knee drape
    [kneeY * 0.52,   hipW * 1.28,                 0.138 * dScale, 2.2, -0.002, 0.005], // mid-thigh flare
    [-0.065,         hipW * 1.13,                 0.120 * dScale, 2.3, -0.002, 0.002], // lower hip curve
    [ 0.015,         hipW * 1.05,                 0.109 * dScale, 2.3,  0.000, 0.000], // upper hip hug
    [waistY + 0.016, hipW * waistPinch * 1.03,    0.098 * dScale, 2.3,  0.000, 0.000], // snug waist under belt
  ];

  const outerRings = [];
  const innerRings = [];
  for (const [y, rx, rz, pExp, zOff, waveAmp] of bands) {
    const exp = 2 / pExp;
    const oR = new Array(S);
    const iR = new Array(S);
    for (let k = 0; k < S; k++) {
      const a = (k / S) * Math.PI * 2;
      const ca = Math.cos(a), sa = Math.sin(a);
      const sx = Math.sign(ca) * Math.pow(Math.abs(ca), exp);
      const sz = Math.sign(sa) * Math.pow(Math.abs(sa), exp);
      // 6 soft symmetric vertical fabric waves (symmetric across x = 0!)
      const wave = waveAmp * Math.cos(6 * (a - Math.PI / 2));
      const ox = sx * (rx + thick + wave);
      const oz = zOff + sz * (rz + thick + wave);
      oR[k] = [ox, y, oz];
      iR[k] = [sx * (rx + wave * 0.7), y, zOff + sz * (rz + wave * 0.7)];
    }
    outerRings.push(oR);
    innerRings.push(iR);
  }

  const outerCol = new THREE.Color(skirtHex);
  const trimCol = new THREE.Color(trimHex || skirtHex);
  const innerCol = new THREE.Color(skirtHex).multiplyScalar(0.46);
  const pos = [];
  const norm = [];
  const col = [];

  const pushTri = (p0, p1, p2, c) => {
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

  const nR = outerRings.length;
  for (let ri = 0; ri < nR - 1; ri++) {
    const o0 = outerRings[ri], o1 = outerRings[ri + 1];
    const i0 = innerRings[ri], i1 = innerRings[ri + 1];
    for (let k = 0; k < S; k++) {
      const kn = (k + 1) % S;
      pushTri(o0[k], o1[k], o0[kn], outerCol);
      pushTri(o1[k], o1[kn], o0[kn], outerCol);
      pushTri(i0[k], i0[kn], i1[k], innerCol);
      pushTri(i1[k], i0[kn], i1[kn], innerCol);
    }
  }
  // Chunky bottom hem rim + top waist rim (closes the double-walled shell watertight!)
  const oBot = outerRings[0], iBot = innerRings[0];
  const oTop = outerRings[nR - 1], iTop = innerRings[nR - 1];
  for (let k = 0; k < S; k++) {
    const kn = (k + 1) % S;
    pushTri(oBot[k], oBot[kn], iBot[k], trimCol);
    pushTri(iBot[k], oBot[kn], iBot[kn], trimCol);
    pushTri(oTop[k], iTop[k], oTop[kn], outerCol);
    pushTri(iTop[k], iTop[kn], oTop[kn], outerCol);
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(norm, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  return geo;
}

// ============================================================================
// Sculpted Bare Leg Builder (Thigh -> Knee -> Curved Calf -> Slender Ankle)
// ============================================================================
// Built in rig.hipL / rig.hipR coordinates (y = 0 at hipY, down to ankleY - 0.025).
export function gableBuildBareLegGeo03(p, dir, legR, skinHex) {
  const thighL = p.hipY - p.kneeY;
  const shinL = p.kneeY - p.ankleY;
  // Ordered bottom (inside shoe collar) -> top (inside skirt)
  // [y, rx, rz, pExp, zOff, xOff]
  const rings = [
    [-thighL - shinL - 0.024, legR * 0.43, legR * 0.47, 2.0,  0.000,  0.000], // seated inside shoe
    [-thighL - shinL + 0.022, legR * 0.45, legR * 0.50, 2.0,  0.000,  0.000], // slender ankle
    [-thighL - shinL * 0.64,  legR * 0.57, legR * 0.62, 2.1, -0.005,  dir * 0.001], // lower calf taper
    [-thighL - shinL * 0.32,  legR * 0.72, legR * 0.79, 2.1, -0.011,  dir * 0.003], // sculpted calf swell
    [-thighL,                 legR * 0.64, legR * 0.69, 2.1,  0.005,  0.000], // subtle knee
    [-thighL + 0.048,         legR * 0.72, legR * 0.76, 2.1,  0.003,  0.000], // lower thigh
    [-thighL * 0.45,          legR * 0.88, legR * 0.94, 2.1,  0.001, -dir * 0.003], // mid thigh
    [ 0.025,                  legR * 0.98, legR * 1.02, 2.1,  0.000, -dir * 0.006], // upper thigh inside skirt
  ];
  const geo = redshiftBuildLoftGeo(rings, 14);
  const c = new THREE.Color(skinHex);
  const count = geo.attributes.position.count;
  const cols = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) {
    cols[i * 3] = c.r;
    cols[i * 3 + 1] = c.g;
    cols[i * 3 + 2] = c.b;
  }
  geo.setAttribute('color', new THREE.BufferAttribute(cols, 3));
  return geo;
}

// ============================================================================
// Shared Head Mesh Entry Builder (used by BOTH full figures AND 20 Gen-03 heads!)
// ============================================================================
export function gableBuildHeadMeshEntries03(headSpecIn, skinHex, hairStyle = null, hairColor = '#292524') {
  const headEntries = [];
  const headSpec = { ...headSpecIn, color: skinHex };
  const builtHead = gableBuildCarvedHeadGeo03(headSpec);
  const smoothSkin = !!headSpec.smoothSkin;
  headEntries.push({ geo: builtHead.geo, smooth: smoothSkin });

  // Lips
  const lipStyle = headSpec.lipStyle || (headSpec.lipRim ? 'sculpted' : 'none');
  if (lipStyle !== 'none') {
    const lipCol = headSpec.lipColor || new THREE.Color(skinHex).multiplyScalar(0.82).getStyle();
    const thick = typeof headSpec.lipRim === 'number' ? headSpec.lipRim : 0.012;
    if (lipStyle === 'painted') {
      headEntries.push({ geo: minifigBuildPaintedLipGeo(builtHead.lipCurveTop, 1, thick * 0.85), color: lipCol, smooth: smoothSkin });
      headEntries.push({ geo: gableBuildSmoothLowerLipGeo03(builtHead.lipCurveBot, thick * 1.15, 0.004), color: lipCol, smooth: smoothSkin });
    } else {
      headEntries.push({ geo: minifigBuildLipRimGeo(builtHead.lipCurveTop, 1, thick, 0.007), color: lipCol });
      headEntries.push({ geo: minifigBuildLipRimGeo(builtHead.lipCurveBot, -1, thick * 1.15, 0.008), color: lipCol });
    }
  }

  // Curved horseshoe upper teeth
  if (headSpec.teeth) {
    headEntries.push({
      geo: gableBuildCurvedToothArchGeo03(builtHead.lipCurveTop, headSpec.toothHeight || 0.014),
      color: '#f8fafc',
    });
  }

  // Eyes (supports recessed carved almond eyes, black beady eyes, glasses-only, or toon eyes!)
  const eyeStyle = headSpec.eyeStyle || (headSpec.carvedEyes === false ? 'bead' : 'carved');
  const eyeY = builtHead.eyeY + (headSpec.eyeYOff || 0);
  const eyeX = headSpec.eyeX !== undefined ? headSpec.eyeX : builtHead.eyeX;
  const eyeZ = builtHead.eyeZ + (headSpec.eyeZOff || 0.004);

  if (eyeStyle === 'carved' && headSpec.carvedEyes !== false && builtHead.eyeCenters) {
    const irisCol = headSpec.irisColor || '#0284c7';
    if (headSpec.lashes !== false && builtHead.eyeTopCurves) {
      for (const tc of builtHead.eyeTopCurves) {
        headEntries.push({ geo: gableBuildLashRimGeo03(tc, headSpec.lashThick || 0.009), color: '#1e1b24', smooth: smoothSkin });
      }
    }
    for (const ec of builtHead.eyeCenters) {
      const eR = Math.max(ec.openW * 0.54, ec.openH * 0.66);
      const cz = ec.rimZ - eR * 0.62;
      headEntries.push({
        geo: new THREE.SphereGeometry(eR, 14, 12),
        color: '#fffaf5',
        smooth: smoothSkin,
        matrix: redshiftMat4(ec.x, ec.y, cz, 0, 0, 0, 1.04, 0.94, 0.52),
      });
      headEntries.push({
        geo: new THREE.SphereGeometry(eR * 0.58, 12, 10),
        color: irisCol,
        smooth: smoothSkin,
        matrix: redshiftMat4(ec.x * 0.985, ec.y - eR * 0.03, cz + eR * 0.34, 0, 0, 0, 1.0, 1.04, 0.34),
      });
      headEntries.push({
        geo: new THREE.SphereGeometry(eR * 0.32, 10, 8),
        color: '#0f172a',
        smooth: smoothSkin,
        matrix: redshiftMat4(ec.x * 0.98, ec.y - eR * 0.03, cz + eR * 0.45, 0, 0, 0, 1.0, 1.04, 0.30),
      });
      headEntries.push({
        geo: new THREE.SphereGeometry(eR * 0.13, 8, 6),
        color: '#ffffff',
        smooth: smoothSkin,
        matrix: redshiftMat4(ec.x + eR * 0.18, ec.y + eR * 0.16, cz + eR * 0.51),
      });
    }
  } else if (eyeStyle === 'bead') {
    const r = headSpec.eyeR || 0.022;
    for (const ec of builtHead.eyeCenters) {
      headEntries.push({
        geo: new THREE.SphereGeometry(r, 8, 6),
        color: '#111827',
        matrix: redshiftMat4(ec.x, ec.y, ec.rimZ + 0.004, 0, 0, 0, 0.95, 1.15, 0.62),
      });
    }
  } else if (eyeStyle === 'glassesOnly') {
    const gCol = headSpec.glassesColor || '#1f2937';
    for (const dir of [-1, 1]) {
      headEntries.push({
        geo: new THREE.TorusGeometry(0.044, 0.009, 6, 14),
        color: gCol,
        matrix: redshiftMat4(dir * 0.062, eyeY, eyeZ + 0.022),
      });
    }
    headEntries.push({
      geo: new THREE.BoxGeometry(0.030, 0.010, 0.010),
      color: gCol,
      matrix: redshiftMat4(0, eyeY + 0.004, eyeZ + 0.026),
    });
  } else if (eyeStyle === 'toon') {
    const eR = headSpec.eyeR || 0.030;
    for (const ec of builtHead.eyeCenters) {
      headEntries.push({
        geo: new THREE.SphereGeometry(eR, 10, 8),
        color: '#f8fafc',
        matrix: redshiftMat4(ec.x, ec.y, ec.rimZ + 0.002, 0, 0, 0, 1.0, 1.05, 0.72),
      });
      headEntries.push({
        geo: new THREE.SphereGeometry(eR * 0.46, 8, 6),
        color: '#111827',
        matrix: redshiftMat4(ec.x * 0.96, ec.y, ec.rimZ + 0.002 + eR * 0.64, 0, 0, 0, 1, 1, 0.60),
      });
    }
  }

  // Optional glasses overlay on top of carved or bead eyes
  if (headSpec.glasses && eyeStyle !== 'glassesOnly') {
    const gCol = headSpec.glassesColor || '#1f2937';
    for (const dir of [-1, 1]) {
      headEntries.push({
        geo: new THREE.TorusGeometry(0.044, 0.008, 6, 14),
        color: gCol,
        matrix: redshiftMat4(dir * Math.max(0.062, eyeX), eyeY, eyeZ + 0.024),
      });
    }
    headEntries.push({
      geo: new THREE.BoxGeometry(0.030, 0.009, 0.009),
      color: gCol,
      matrix: redshiftMat4(0, eyeY + 0.004, eyeZ + 0.028),
    });
  }

  // Eyebrows
  if (headSpec.brows) {
    const browCol = headSpec.browColor || hairColor || '#1f2937';
    const opts = headSpec.browOpts || {};
    const browAnchorY = builtHead.eyeCenters
      ? builtHead.eyeCenters[0].topY + (opts.yOff !== undefined ? opts.yOff : 0.014)
      : eyeY + 0.034;
    const browX = builtHead.eyeCenters ? Math.abs(builtHead.eyeCenters[0].x) : eyeX;
    const browZ = builtHead.eyeCenters ? builtHead.eyeCenters[0].rimZ + 0.010 : eyeZ + 0.012;
    for (const dir of [-1, 1]) {
      headEntries.push({
        geo: minifigBuildEyebrowGeo(dir, headSpec.brows, opts),
        color: browCol,
        smooth: smoothSkin,
        matrix: redshiftMat4(dir * browX, browAnchorY, browZ),
      });
    }
  }

  // Optional beard / mustache
  if (headSpec.beard) {
    const bCol = headSpec.beardColor || hairColor || '#e2e8f0';
    const bRings = [
      [-0.14, 0.04, 0.04, 2.0, 0.075],
      [-0.04, 0.11, 0.09, 2.2, 0.085],
      [ 0.06, 0.15, 0.12, 2.2, 0.075],
      [ 0.13, 0.16, 0.11, 2.2, 0.055],
    ];
    headEntries.push({ geo: redshiftBuildLoftGeo(bRings, 10), color: bCol });
  }

  // Hair
  if (hairStyle) {
    const hairParts = gableBuildHairEntries03(
      hairStyle,
      hairColor || '#292524',
      builtHead.H,
      headSpec.rx || 0.22,
      headSpec.rz || 0.205
    );
    for (const hp of hairParts) headEntries.push(hp);
  }

  return { entries: headEntries, builtHead };
}

// 5 Canonical Mouth Expressions for GPU Morph-Target Blending:
// 0: Closed | 1: Slightly gapped | 2: Natural smile | 3: Wide shout | 4: Angry crazy Clash warrior snarl
export const GABLE_MOUTH_POSES_03 = [
  { name: 'closed', botDrop: 0.004, topArch: 0.000, mouthWidthScale: 0.62, cornerDrop: 0.007, mouthDepth: 0.014 },
  { name: 'gapped', botDrop: 0.015, topArch: 0.002, mouthWidthScale: 0.68, cornerDrop: 0.007, mouthDepth: 0.020 },
  { name: 'smile',  botDrop: 0.028, topArch: 0.002, mouthWidthScale: 0.78, cornerDrop: 0.006, mouthDepth: 0.026 },
  { name: 'shout',  botDrop: 0.056, topArch: 0.012, mouthWidthScale: 0.82, cornerDrop: 0.002, mouthDepth: 0.036 },
  { name: 'snarl',  botDrop: 0.048, topArch: 0.018, mouthWidthScale: 0.94, cornerDrop: 0.020, mouthDepth: 0.038 },
];

// Build a single BufferGeometry with Three.js morphAttributes.position for cycling between mouth poses!
// poseIndices: e.g. [0, 2] or [0, 1, 2] or [0, 3, 4] (poseIndices[0] is the base pose; rest are morph targets).
export function gableBuildMorphHeadGeo03(headSpecBase, skinHex, hairStyle, hairColor, poseIndices = [0]) {
  const uniquePoses = poseIndices.length > 0 ? poseIndices : [0];
  const anyOpen = uniquePoses.some((idx) => idx >= 1);
  const withPose = (poseIdx) => {
    const pose = GABLE_MOUTH_POSES_03[poseIdx] || GABLE_MOUTH_POSES_03[0];
    return {
      ...headSpecBase,
      ...pose,
      // Keep teeth in every target when any pose is open so vertex counts stay 100% identical!
      teeth: headSpecBase.teeth !== undefined ? headSpecBase.teeth : anyOpen,
    };
  };

  const baseBuilt = gableBuildHeadMeshEntries03(withPose(uniquePoses[0]), skinHex, hairStyle, hairColor);
  const baseGeo = redshiftMergeColoredGeos(baseBuilt.entries);

  if (uniquePoses.length > 1) {
    const morphPositions = [];
    const baseCount = baseGeo.attributes.position.count;
    for (let i = 1; i < uniquePoses.length; i++) {
      const tBuilt = gableBuildHeadMeshEntries03(withPose(uniquePoses[i]), skinHex, hairStyle, hairColor);
      const tGeo = redshiftMergeColoredGeos(tBuilt.entries);
      const tPos = tGeo.attributes.position;
      if (tPos.count !== baseCount) {
        tGeo.dispose();
        throw new Error(`Morph target vertex mismatch: base=${baseCount}, pose=${uniquePoses[i]} got ${tPos.count}`);
      }
      // Clone raw Float32Array into an independent attribute before disposing tGeo
      morphPositions.push(new THREE.Float32BufferAttribute(new Float32Array(tPos.array), 3));
      tGeo.dispose();
    }
    baseGeo.morphAttributes.position = morphPositions;
  }

  return { geo: baseGeo, builtHead: baseBuilt.builtHead };
}

// --- Per-Bone Fleshed-Out Figure Builder (1 shared vertex-color material!) ---

export function gableCreateFigure03(spec, sharedMat, disposables) {
  const p = {
    ankleY: spec.ankleY || 0.11,
    kneeY: spec.kneeY || 0.42,
    hipY: spec.hipY || 0.72,
    waistY: spec.waistY || 0.82,
    chestY: spec.chestY || 1.02,
    neckY: spec.neckY || 1.13,
    headH: spec.head.height || 0.43,
    hipX: spec.hipX || 0.105,
    shoulderX: spec.shoulderX || 0.195,
    shoulderY: spec.shoulderY || 1.05,
    upperArmL: spec.upperArmL || 0.22,
    forearmL: spec.forearmL || 0.20,
  };

  const rig = gableCreateRig03(p);
  const addBakedBone = (parent, entries) => {
    const geo = redshiftMergeColoredGeos(entries);
    disposables.geometries.push(geo);
    const mesh = new THREE.Mesh(geo, sharedMat);
    parent.add(mesh);
    return mesh;
  };

  const wScale = spec.bodyWidth || 1.0;
  const dScale = spec.bodyDepth || 1.0;
  const waistPinch = spec.waistPinch || 0.84;
  const shoulderW = p.shoulderX * 0.94;
  const hipW = p.hipX * 1.48 * wScale;
  const isSmooth = !!spec.smoothBody;
  const bodyBuild = spec.bodyBuild || 'male';

  // 1. Lower Body: Either Chunky Knee/Below-Knee Skirt (with bare legs below) OR Continuous Bifurcated Cloth-Pattern Pants!
  const legR = (spec.legR || 0.068) * wScale;
  const pelvEntries = [];
  if (spec.skirt) {
    // Modest dark-navy inner under-hip base tucked high inside the skirt (prevents hollow void from below)
    const briefRings = [
      [-0.085, hipW * 0.86, 0.092 * dScale, 2.2],
      [ 0.005, hipW * 0.96, 0.100 * dScale, 2.3],
      [p.waistY - p.hipY, hipW * waistPinch * 0.94, 0.090 * dScale, 2.2],
    ];
    pelvEntries.push({
      geo: redshiftBuildLoftGeo(briefRings, 14),
      color: new THREE.Color(spec.skirtColor || spec.pants).multiplyScalar(0.55).getStyle(),
      smooth: isSmooth,
    });
    pelvEntries.push({
      geo: gableBuildSkirtGeo03(
        p, hipW, waistPinch, dScale,
        spec.skirtColor || spec.pants,
        spec.skirtTrim || spec.skirtColor || spec.pants,
        { hemDrop: spec.skirtHemDrop !== undefined ? spec.skirtHemDrop : 0.055, thick: 0.014 }
      ),
      smooth: isSmooth,
    });
  } else {
    // Continuous bifurcated blue-jeans / trouser mesh (waistband -> hip/seat -> crotch saddle -> tailored legs)
    pelvEntries.push({
      geo: gableBuildPantsGeo03(p, hipW, waistPinch, dScale, legR, spec.pants),
      smooth: isSmooth,
    });
  }

  // Chunky belt + optional buckle at the waistband
  const beltY = p.waistY - p.hipY - 0.014;
  const beltRings = [
    [beltY - 0.024, hipW * waistPinch * 1.12, 0.112 * dScale, 2.5],
    [beltY + 0.024, hipW * waistPinch * 1.12, 0.112 * dScale, 2.5],
  ];
  pelvEntries.push({ geo: redshiftBuildLoftGeo(beltRings, 14), color: spec.belt || '#1f2937' });
  if (spec.buckle) {
    pelvEntries.push({
      geo: new THREE.BoxGeometry(0.062, 0.048, 0.032),
      color: spec.buckle,
      matrix: redshiftMat4(0, beltY, 0.112 * dScale),
    });
  }
  addBakedBone(rig.pelvis, pelvEntries);

  // 2. Universal Continuous Skin Torso + Collarbones + Blended Shoulders + Neck
  //    PLUS Separate Chunky Layered Clothing Shell outside the body!
  const torsoEntries = [];
  const tBot = -0.02;
  const tMid = (p.chestY - p.waistY) * 0.6;
  const tTop = p.neckY - p.waistY;
  const chestW = shoulderW * 0.98;

  const bustScale = spec.bustScale !== undefined ? spec.bustScale : 1.0;
  torsoEntries.push({
    geo: gableBuildDecolletageTorsoGeo03(tBot, tTop, hipW, waistPinch, chestW, dScale, spec.skin, {
      bodyBuild,
      neckR: spec.neckR || 0.056,
      bustScale,
    }),
    smooth: isSmooth,
  });

  // Chunky physical outer garment shell sitting outside the skin torso!
  const outfit = spec.outfit || 'crew';
  torsoEntries.push({
    geo: gableBuildClothingShellGeo03(tBot, tTop, hipW, waistPinch, chestW, dScale, spec.shirt, spec.collar || spec.shirt, {
      outfit,
      bodyBuild,
      thick: spec.clothThick || 0.018,
      dropBelow: spec.tunicDrop || 0.0,
      bustScale,
    }),
    smooth: isSmooth,
  });

  // Chunky sculpted shoulder straps (e.g., Blonde's teal bodice straps curving over collarbones front-to-back)
  if (spec.straps) {
    const strapCol = spec.strapColor || spec.shirt;
    const h = tTop - tBot;
    for (const dir of [-1, 1]) {
      const sx = dir * chestW * 0.62;
      const strapPts = [
        [sx, tBot + 0.56 * h,  0.105 * dScale + 0.022], // front bodice anchor
        [sx, tBot + 0.72 * h,  0.098 * dScale + 0.016], // upper chest climb
        [sx, tBot + 0.85 * h,  0.048 * dScale + 0.014], // front collarbone crest
        [sx, tBot + 0.87 * h, -0.024 * dScale],         // top shoulder crest
        [sx, tBot + 0.74 * h, -0.092 * dScale - 0.016], // upper back drop
        [sx, tBot + 0.56 * h, -0.098 * dScale - 0.018], // back bodice anchor
      ];
      // Build chunky flat-ribbon strap along strapPts
      const sw = 0.019; // half-width
      const st = 0.009; // thickness
      const pos = [];
      const pushTri = (a, b, c) => pos.push(a[0], a[1], a[2], b[0], b[1], b[2], c[0], c[1], c[2]);
      const rings = strapPts.map(([px, py, pz], i) => {
        const prev = strapPts[Math.max(0, i - 1)];
        const next = strapPts[Math.min(strapPts.length - 1, i + 1)];
        const ty = next[1] - prev[1], tz = next[2] - prev[2];
        const tl = Math.hypot(ty, tz) || 1;
        // Outward normal in YZ plane (pointing away from body)
        const ny = tz / tl, nz = -ty / tl;
        return [
          [px - sw, py + ny * st, pz + nz * st],
          [px + sw, py + ny * st, pz + nz * st],
          [px + sw, py - ny * st, pz - nz * st],
          [px - sw, py - ny * st, pz - nz * st],
        ];
      });
      for (let i = 0; i < rings.length - 1; i++) {
        const r0 = rings[i], r1 = rings[i + 1];
        for (let k = 0; k < 4; k++) {
          const kn = (k + 1) % 4;
          pushTri(r0[k], r1[k], r0[kn]);
          pushTri(r1[k], r1[kn], r0[kn]);
        }
      }
      const sGeo = new THREE.BufferGeometry();
      sGeo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      sGeo.computeVertexNormals();
      torsoEntries.push({ geo: sGeo, color: strapCol });
    }
  }

  // Extra chunky outer layer: open lab coat, hoodie collar, or wizard mantle
  if (spec.coat) {
    const coatBot = tBot - (spec.coatDrop || 0.22);
    const cw = chestW + 0.024;
    const cd = dScale * 1.12;
    for (const dir of [-1, 1]) {
      const panelRings = [
        [coatBot, cw * 0.44, 0.060 * cd, 2.6, 0.068 * cd, dir * cw * 0.56],
        [tMid, cw * 0.42, 0.066 * cd, 2.6, 0.072 * cd, dir * cw * 0.54],
        [tTop - 0.04, cw * 0.40, 0.062 * cd, 2.6, 0.060 * cd, dir * cw * 0.48],
      ];
      torsoEntries.push({ geo: redshiftBuildLoftGeo(panelRings, 8), color: spec.coat });
    }
    const backCoatRings = [
      [coatBot, cw * 0.96, 0.062 * cd, 2.6, -0.072 * cd],
      [tMid, cw * 0.98, 0.066 * cd, 2.6, -0.074 * cd],
      [tTop - 0.03, cw * 0.96, 0.062 * cd, 2.6, -0.064 * cd],
    ];
    torsoEntries.push({ geo: redshiftBuildLoftGeo(backCoatRings, 10), color: spec.coat });
  }
  if (outfit === 'hoodie') {
    // Chunky rolled hood collar around the neck
    const hoodRings = [
      [tTop - 0.035, 0.112 * wScale, 0.118 * dScale, 2.2, -0.020],
      [tTop + 0.024, 0.122 * wScale, 0.130 * dScale, 2.2, -0.028],
      [tTop + 0.048, 0.098 * wScale, 0.106 * dScale, 2.1, -0.022],
    ];
    torsoEntries.push({ geo: redshiftBuildLoftGeo(hoodRings, 14), color: spec.collar || spec.shirt });
  } else if (outfit === 'robe') {
    // Chunky wizard shoulder capelet/mantle
    const mantleRings = [
      [tTop - 0.12, chestW * 1.24, 0.135 * dScale, 2.3, -0.006],
      [tTop - 0.03, chestW * 1.14, 0.120 * dScale, 2.2, -0.008],
      [tTop + 0.02, 0.102 * wScale, 0.098 * dScale, 2.1, -0.008],
    ];
    torsoEntries.push({ geo: redshiftBuildLoftGeo(mantleRings, 14), color: spec.collar || '#4c1d95' });
  }
  addBakedBone(rig.spine, torsoEntries);

  // 3. Head (shared Gen-03 head builder!)
  const { entries: headEntries } = gableBuildHeadMeshEntries03(spec.head, spec.skin, spec.hairStyle, spec.hairColor);
  addBakedBone(rig.head, headEntries);

  // 4. Bare Sculpted Legs (for skirt outfits) + Real Keeper Shoes (all figures!)
  for (const [dir, hip, ankle] of [[-1, rig.hipL, rig.ankleL], [1, rig.hipR, rig.ankleR]]) {
    if (spec.skirt) {
      addBakedBone(hip, [{ geo: gableBuildBareLegGeo03(p, dir, legR, spec.skin), smooth: isSmooth }]);
    }
    const shoeMesh = minifigCreateShoe(spec.shoe, spec.shoeColor, disposables);
    shoeMesh.scale.setScalar(0.56);
    shoeMesh.position.set(0, -p.ankleY, 0.030);
    ankle.add(shoeMesh);
  }

  // 5. Arms (Blended tapered deltoid top seating cleanly into the torso shoulder—ZERO shoulder spheres!)
  const armR = (spec.armR || 0.052) * wScale;
  const sleeveCol = spec.bareArms ? spec.skin : (spec.coat || spec.shirt);
  const forearmCol = (spec.shortSleeve || spec.bareArms) ? spec.skin : (spec.gauntlet || sleeveCol);

  const foreArmRings = [
    [-p.forearmL + 0.01, armR * 0.72, armR * 0.74, 2.2],
    [-p.forearmL * 0.45, armR * 0.84, armR * 0.86, 2.2],
    [0.02, armR * 0.86, armR * 0.86, 2.2],
  ];

  const handScale = Math.max(0.84, Math.min(1.18, armR / 0.048));
  const makeHandEntries = (dir) => {
    const hCol = spec.glove || spec.skin;
    return [
      { geo: gableBuildMittenHandGeo03(dir, hCol, handScale), smooth: isSmooth },
    ];
  };

  for (const [dir, sh, el, wr] of [[-1, rig.shoulderL, rig.elbowL, rig.wristL], [1, rig.shoulderR, rig.elbowR, rig.wristR]]) {
    // Upper arm tapers inward at the top to blend seamlessly under the torso's shoulder cap (no ball joint!)
    const upArmRings = [
      [-p.upperArmL - 0.010, armR * 0.84, armR * 0.84, 2.2, 0, 0],
      [-p.upperArmL * 0.45,  armR * 0.95, armR * 0.95, 2.2, 0, 0],
      [ 0.004,               armR * 1.02, armR * 1.00, 2.2, 0, -dir * armR * 0.14],
      [ 0.028,               armR * 0.72, armR * 0.74, 2.1, 0, -dir * armR * 0.42],
    ];
    const upEntries = [{ geo: redshiftBuildLoftGeo(upArmRings, 12), color: spec.skin, smooth: isSmooth }];

    // Chunky sleeve shell over upper arm when clothed!
    if (!spec.bareArms) {
      const sleeveLen = spec.shortSleeve ? p.upperArmL * 0.62 : p.upperArmL + 0.01;
      const slThick = 0.013;
      const slRings = [
        [-sleeveLen,          armR * 0.94 + slThick, armR * 0.94 + slThick, 2.3, 0, 0],
        [-sleeveLen * 0.45,   armR * 1.00 + slThick, armR * 1.00 + slThick, 2.3, 0, 0],
        [ 0.008,              armR * 1.06 + slThick, armR * 1.04 + slThick, 2.2, 0, -dir * armR * 0.18],
        [ 0.032,              armR * 0.76 + slThick, armR * 0.78 + slThick, 2.1, 0, -dir * armR * 0.44],
      ];
      upEntries.push({ geo: redshiftBuildLoftGeo(slRings, 12), color: sleeveCol, smooth: isSmooth });
    }
    if (spec.armletColor) {
      upEntries.push({
        geo: redshiftBuildLoftGeo([[-0.082, armR * 1.12, armR * 1.12, 2.1], [-0.052, armR * 1.14, armR * 1.14, 2.1]], 12),
        color: spec.armletColor,
        smooth: isSmooth,
      });
    }
    addBakedBone(sh, upEntries);
    addBakedBone(el, [{ geo: redshiftBuildLoftGeo(foreArmRings, 12), color: forearmCol, smooth: isSmooth }]);
    const hEntries = makeHandEntries(dir);
    if (dir === 1 && spec.prop === 'flask') {
      hEntries.push({
        geo: redshiftBuildLoftGeo([[-0.09, 0.032, 0.032, 2.2, 0.055], [-0.01, 0.018, 0.018, 2.0, 0.055], [0.06, 0.016, 0.016, 2.0, 0.055]], 10),
        color: '#22d3ee',
      });
    } else if (dir === 1 && spec.prop === 'staff') {
      hEntries.push({
        geo: new THREE.CylinderGeometry(0.018, 0.020, 1.35, 8),
        color: '#78350f',
        matrix: redshiftMat4(0, 0.06, 0.055, 0.12, 0, 0),
      });
      hEntries.push({
        geo: new THREE.OctahedronGeometry(0.055, 0),
        color: '#38bdf8',
        matrix: redshiftMat4(0, 0.74, 0.14),
      });
    }
    addBakedBone(wr, hEntries);
  }

  rig.shoulderL.rotation.z = -0.06;
  rig.shoulderR.rotation.z = 0.06;
  rig.elbowL.rotation.x = -0.14;
  rig.elbowR.rotation.x = spec.prop ? -0.62 : -0.14;

  return { rig, phase: spec.phase || 0, hasProp: !!spec.prop };
}

// --- 6th Figure: Cyan Wireframe Skeleton Viewer (driven by the exact same rig!) ---

export function gableCreateBoneWireGeo03(targetVec, radius = 0.026) {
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

export function gableCreateSkeletonWireframe03(disposables) {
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
