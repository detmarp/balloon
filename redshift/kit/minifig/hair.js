// ============================================================================
// Generation 03 — Hair Builders (Reduced-Poly Bob, Ribbon Bangs, Tapered Locks)
// ============================================================================
import * as THREE from "../../../vendor/three/three.module.min.js";
import { redshiftBuildLoftGeo, redshiftMat4 } from "../../geom.js";

// --- Clash-of-Clans Sculpted Tapered-Lock Hair Builder ---

// Build a single sculpted 3D curved hair lock along a 3D spine curve `pts`,
// with per-station elliptical cross-section `[ra, rb]` tapering cleanly to a point at the tip.
export function gableBuildHairLockGeo03(pts, radii, segs = 6) {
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

// Reduced-poly (~75%) rounded full-coverage even bob shell with deeply AO-darkened interior (flat shaded).
export function gableBuildBobHairGeo03(headH, rx, rz, color) {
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
export function gableBuildBangsRibbonGeo03(headH, rx, rz, color, dir = 1) {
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
export function gableBuildSkullCapGeo03(headH, rx, rz, startV = 0.56, capBump = 0.014, p = 2.0) {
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
  return redshiftBuildLoftGeo(rings, 14, { capTop: true, capBottom: false });
}

export function gableBuildHairEntries03(style, color, headH, rx, rz) {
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
    entries.push({ geo: redshiftBuildLoftGeo(rings, 14), color });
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
      matrix: redshiftMat4(0, headH * 0.86, -rz * 1.18, 0, 0, 0, 1.05, 0.92, 0.95),
    });
    entries.push({
      geo: new THREE.TorusGeometry(0.048, 0.010, 6, 10),
      color: '#dc2626',
      matrix: redshiftMat4(0, headH * 0.84, -rz * 0.98, 0.35, 0, 0),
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
    entries.push({ geo: redshiftBuildLoftGeo(bandRings, 14), color: '#1e293b' });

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
