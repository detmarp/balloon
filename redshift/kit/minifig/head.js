// ============================================================================
// Generation 03 — Head, Local Nose Patch, Teeth, Lash Rim & Lower Lip Builders
// ============================================================================
import * as THREE from "../../../vendor/three/three.module.min.js";
import { redshiftBuildLoftGeo } from "../../geom.js";

// Single continuous watertight flat-shaded head with:
// - Odd vertical slices (S = 27) placing a flat symmetric quad strip dead-center down the face
// - Continuous T-shape: proud lower forehead/brow bar -> nasion indent -> seamless nasal bridge -> integrated nose tip (zero seam!)
// - Closer, deeper carved almond eye sockets flanking the nasal stem
// - Trapezoid /--\ mouth slit with flat center quad plateau
// - Warm flushy rosy cheek blush baked into vertex colors
export function gableBuildCarvedHeadGeo03(spec) {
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

  // Base T-bridge subtle shaping on coarse grid (fine nose/bridge/nostril sculpting happens inside the watertight 7x6 patch below)
  const useNosePatch = spec.nose !== 'none';
  const carveEyes = spec.carvedEyes !== false;
  if (useNosePatch) {
    for (const k of [frontL, frontR]) {
      grid[rE + 1][k][0] *= 0.78; // pinched nasion at top border of nose patch (r = 9)
    }
  }

  // Pull eye-row columns closer together & sink them behind the T-ridge
  for (const { k0, k1 } of eyeSpans) {
    for (let k = k0; k <= k1; k++) {
      grid[rE][k][0] *= 0.62;
      grid[rE][k][2] -= carveEyes ? 0.008 : 0.003;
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

  // Carved eye holes on row rE (or smooth eye anchors when carveEyes is false, e.g. bead/glassesOnly)
  const eBot = grid[rE].slice();
  const eTop = grid[rE].slice();
  const eInBot = grid[rE].slice();
  const eInTop = grid[rE].slice();
  const eyeCenters = [];
  const eyeTopCurves = [];

  for (const { k0, k1 } of eyeSpans) {
    const cY = (grid[rE][k0][1] + grid[rE][k1][1]) * 0.5;
    if (carveEyes) {
      grid[rE][k0][1] = cY;
      grid[rE][k1][1] = cY;
      eBot[k0] = eTop[k0] = eInBot[k0] = eInTop[k0] = grid[rE][k0];
      eBot[k1] = eTop[k1] = eInBot[k1] = eInTop[k1] = grid[rE][k1];
    }

    const span = k1 - k0;
    const topC = [grid[rE][k0]];
    for (let k = k0 + 1; k < k1; k++) {
      const p0 = grid[rE][k];
      const u = ((k - k0) / span) * 2 - 1;
      const arch = 1 - u * u;
      const yT = cY + eyeTopArch * arch;
      const yB = cY - eyeBotDrop * arch;
      if (carveEyes) {
        eTop[k] = [p0[0], yT, p0[2]];
        eBot[k] = [p0[0], yB, p0[2]];
        eInTop[k] = [p0[0], yT - (yT - yB) * 0.10, p0[2] - eyeDepth];
        eInBot[k] = [p0[0], yB + (yT - yB) * 0.10, p0[2] - eyeDepth];
      }
      topC.push(carveEyes ? eTop[k] : p0);
      eyeCenters.push({
        x: p0[0],
        y: carveEyes ? (yT + yB) * 0.5 : p0[1],
        rimZ: p0[2],
        topY: carveEyes ? yT : p0[1] + 0.022,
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
  const blushAmt = spec.blushAmt !== undefined ? spec.blushAmt : 0.30;
  const cavCol = new THREE.Color('#6b2028');
  const lidRimCol = new THREE.Color(spec.color).multiplyScalar(0.62);
  const sockBackCol = new THREE.Color('#2a2024');
  const tmpC0 = new THREE.Color();
  const tmpC1 = new THREE.Color();
  const tmpC2 = new THREE.Color();
  const pos = [];
  const norm = [];
  const col = [];

  const skinColorAt = (out, bWeight) => out.copy(headCol).lerp(blushCol, Math.min(blushAmt, bWeight * blushAmt * 1.08));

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
  const npR0 = rE - 2; // 6 (philtrum / under-nose)
  const npR1 = rE + 1; // 9 (nasion under brow bar)
  const npK0 = frontL - 1; // 5 (+X inner-eye / cheek border)
  const npK1 = frontR + 1; // 8 (-X inner-eye / cheek border)

  for (let r = 1; r < R - 1; r++) {
    for (let k = 0; k < S; k++) {
      if (useNosePatch && r >= npR0 && r < npR1 && k >= npK0 && k < npK1) continue;
      const kn = (k + 1) % S;
      const p00 = r === rM ? mTop[k] : (carveEyes && r === rE ? eTop[k] : grid[r][k]);
      const p01 = r === rM ? mTop[kn] : (carveEyes && r === rE ? eTop[kn] : grid[r][kn]);
      const p10 = r + 1 === rM ? mBot[k] : (carveEyes && r + 1 === rE ? eBot[k] : grid[r + 1][k]);
      const p11 = r + 1 === rM ? mBot[kn] : (carveEyes && r + 1 === rE ? eBot[kn] : grid[r + 1][kn]);
      const c00 = skinColorAt(tmpC0, blushGrid[r][k]).clone();
      const c01 = skinColorAt(tmpC1, blushGrid[r][kn]).clone();
      const c10 = skinColorAt(tmpC2, blushGrid[r + 1][k]).clone();
      const c11 = skinColorAt(new THREE.Color(), blushGrid[r + 1][kn]);
      pushQuadSym(p00, p01, p10, p11, c00, c01, c10, c11);
    }
  }

  // Watertight local nose/bridge/nostril patch: FNX = 7 cols (3+1+3) x FNY = 6 rows over the 3x3 coarse window (k=5..8, r=6..9).
  if (useNosePatch) {
    const FNX = 7;
    const FNY = 6;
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
      [0, 0.0],
      [0, 1 / 3],
      [0, 2 / 3],
      [1, 0.0],
      [1, 1.0],
      [2, 1 / 3],
      [2, 2 / 3],
      [2, 1.0],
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

    // Reusable nose presets: [wScale, zScale, bulbWScale, bridgeBump]
    const nosePresets = {
      cute:      [1.00, 1.00, 1.00, 0.000],
      slim:      [0.82, 0.94, 0.84, 0.000],
      button:    [0.92, 0.80, 0.92, -0.004],
      broad:     [1.26, 0.96, 1.28, 0.002],
      prominent: [1.08, 1.32, 1.10, 0.008],
    };
    const [nw, nz, nbw, nbump] = nosePresets[spec.noseStyle || 'cute'] || nosePresets.cute;
    const hScale = H / 0.44;
    const noseProfile = {
      5: { center: [0.008 * nw,  0.000,  0.008 * nz], bulb: [0.015 * nw,  0.000,  0.000],       crease: [0.032,  0.000, -0.003] },
      4: { center: [0.0065 * nw, 0.000,  0.015 * nz], bulb: [0.013 * nw,  0.000,  0.001 * nz],  crease: [0.030,  0.000, -0.006] },
      3: { center: [0.0075 * nw, 0.000,  (0.021 + nbump) * nz], bulb: [0.014 * nw,  0.000,  0.008 * nz], crease: [0.026,  0.000, -0.002] },
      2: { center: [0.009 * nw, -0.001,  0.028 * nz], bulb: [0.016 * nbw, 0.000,  0.014 * nz],  crease: [0.025 * Math.max(1, nbw * 0.92), 0.000, 0.001] },
      1: { center: [0.009 * nw, -0.002,  0.033 * nz], bulb: [0.020 * nbw, -0.001, 0.028 * nz],  crease: [0.023 * Math.max(1, nbw * 0.94), 0.000, 0.000] },
    };
    for (let fr = 1; fr <= 5; fr++) {
      const prof = noseProfile[fr];
      for (const fk of [3, 4]) {
        const sign = fk === 3 ? 1 : -1;
        fp[fr][fk][0] = sign * prof.center[0] * hScale;
        fp[fr][fk][1] += prof.center[1] * hScale;
        fp[fr][fk][2] += prof.center[2] * hScale;
      }
      for (const fk of [2, 5]) {
        const sign = fk === 2 ? 1 : -1;
        fp[fr][fk][0] = sign * prof.bulb[0] * hScale;
        fp[fr][fk][1] += prof.bulb[1] * hScale;
        fp[fr][fk][2] += prof.bulb[2] * hScale;
      }
      for (const fk of [1, 6]) {
        const sign = fk === 1 ? 1 : -1;
        fp[fr][fk][0] = sign * prof.crease[0] * hScale;
        fp[fr][fk][1] += prof.crease[1] * hScale;
        fp[fr][fk][2] += prof.crease[2] * hScale;
      }
    }

    for (let fr = 1; fr < FNY - 1; fr++) {
      for (let fk = 1; fk < FNX - 1; fk++) {
        const p00 = fp[fr][fk], p01 = fp[fr][fk + 1], p10 = fp[fr + 1][fk], p11 = fp[fr + 1][fk + 1];
        const c00 = fc[fr][fk], c01 = fc[fr][fk + 1], c10 = fc[fr + 1][fk], c11 = fc[fr + 1][fk + 1];
        if (fr === 1 && fk === 1) {
          pushTriVertCol(p00, p10, p11, c00, c10, c11);
          pushTriVertCol(p00, p11, p01, c00, c11, c01);
        } else if (fr === 1 && fk === 5) {
          pushTriVertCol(p00, p10, p01, c00, c10, c01);
          pushTriVertCol(p10, p11, p01, c10, c11, c01);
        } else {
          pushQuadSym(p00, p01, p10, p11, c00, c01, c10, c11);
        }
      }
    }

    pushQuadSym(fp[0][3], fp[0][4], fp[1][3], fp[1][4], fc[0][3], fc[0][4], fc[1][3], fc[1][4]);
    pushQuadSym(fp[5][3], fp[5][4], fp[6][3], fp[6][4], fc[5][3], fc[5][4], fc[6][3], fc[6][4]);
    pushTriVertCol(fp[0][0], fp[1][1], fp[0][3], fc[0][0], fc[1][1], fc[0][3]);
    pushTriVertCol(fp[1][1], fp[1][2], fp[0][3], fc[1][1], fc[1][2], fc[0][3]);
    pushTriVertCol(fp[1][2], fp[1][3], fp[0][3], fc[1][2], fc[1][3], fc[0][3]);
    pushTriVertCol(fp[0][4], fp[1][6], fp[0][7], fc[0][4], fc[1][6], fc[0][7]);
    pushTriVertCol(fp[0][4], fp[1][5], fp[1][6], fc[0][4], fc[1][5], fc[1][6]);
    pushTriVertCol(fp[0][4], fp[1][4], fp[1][5], fc[0][4], fc[1][4], fc[1][5]);
    pushTriVertCol(fp[5][1], fp[6][0], fp[5][2], fc[5][1], fc[6][0], fc[5][2]);
    pushTriVertCol(fp[5][2], fp[6][0], fp[6][3], fc[5][2], fc[6][0], fc[6][3]);
    pushTriVertCol(fp[5][2], fp[6][3], fp[5][3], fc[5][2], fc[6][3], fc[5][3]);
    pushTriVertCol(fp[5][4], fp[6][4], fp[5][5], fc[5][4], fc[6][4], fc[5][5]);
    pushTriVertCol(fp[5][5], fp[6][4], fp[6][7], fc[5][5], fc[6][4], fc[6][7]);
    pushTriVertCol(fp[5][5], fp[6][7], fp[5][6], fc[5][5], fc[6][7], fc[5][6]);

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
  if (carveEyes) {
    for (const { k0, k1 } of eyeSpans) {
      emitPocket(k0, k1, eBot, eTop, eInBot, eInTop, lidRimCol, sockBackCol);
    }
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
export function gableBuildCurvedToothArchGeo03(lipCurveTop, height = 0.014) {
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
export function gableBuildSoftNoseGeo03(sx = 1, sy = 1, sz = 1) {
  const rings = [
    [-0.006 * sy, 0.011 * sx, 0.015 * sz, 2.0,  0.004 * sz], // soft rounded underside tuck
    [ 0.002 * sy, 0.019 * sx, 0.026 * sz, 2.2,  0.011 * sz], // wider soft nose base
    [ 0.014 * sy, 0.017 * sx, 0.025 * sz, 2.1,  0.012 * sz], // nose tip bulb
    [ 0.034 * sy, 0.010 * sx, 0.017 * sz, 2.0,  0.003 * sz], // tapered bridge into T-stem
    [ 0.056 * sy, 0.006 * sx, 0.009 * sz, 2.0, -0.006 * sz], // seats smoothly into continuous bridge
  ];
  return redshiftBuildLoftGeo(rings, 10, { capTop: true, capBottom: true });
}

// Crisp dark upper eyelash / eyeliner ribbon hugging the carved upper eyelid arch.
export function gableBuildLashRimGeo03(topCurve, thick = 0.008) {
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
export function gableBuildSmoothLowerLipGeo03(curve, bandH = 0.014, outZ = 0.004) {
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
