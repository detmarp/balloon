// ============================================================================
// Redshift Minifig Kit — Self-Contained Shoes, Lips & Eyebrow Part Builders
// ============================================================================
import * as THREE from '../../../vendor/three/three.module.min.js';

function minifigBuildShoeLoftGeo(rings, segments = 20, { capTop = false, capBottom = true } = {}) {
  const pos = [];
  const sampleRing = (r) => {
    const pts = new Array(segments);
    const zMid = (r.zBack + r.zFront) * 0.5;
    const halfL = Math.max(0.004, (r.zFront - r.zBack) * 0.5);
    const halfW = Math.max(0.004, r.halfW);
    const exp = 2 / (r.p || 2.2);
    const taper = r.heelTaper || 0;
    const toeLift = r.toeLift || 0;

    for (let k = 0; k < segments; k++) {
      const a = (k / segments) * Math.PI * 2;
      const ca = Math.cos(a);
      const sa = Math.sin(a);
      const sx = Math.sign(ca) * Math.pow(Math.abs(ca), exp);
      const sz = Math.sign(sa) * Math.pow(Math.abs(sa), exp);
      const widthMod = 1 + taper * sz;
      const x = sx * halfW * widthMod;
      const z = zMid + sz * halfL;
      const y = r.y + (sz > 0 ? toeLift * sz * sz : 0);
      pts[k] = [x, y, z];
    }
    return pts;
  };

  const sampled = rings.map(sampleRing);

  for (let ri = 0; ri < sampled.length - 1; ri++) {
    const r0 = sampled[ri];
    const r1 = sampled[ri + 1];
    for (let k = 0; k < segments; k++) {
      const kn = (k + 1) % segments;
      const p00 = r0[k], p01 = r0[kn], p10 = r1[k], p11 = r1[kn];
      pos.push(
        p00[0], p00[1], p00[2], p10[0], p10[1], p10[2], p01[0], p01[1], p01[2],
        p10[0], p10[1], p10[2], p11[0], p11[1], p11[2], p01[0], p01[1], p01[2]
      );
    }
  }

  if (capBottom && sampled.length > 0) {
    const bot = sampled[0];
    const r = rings[0];
    const cz = (r.zBack + r.zFront) * 0.5;
    for (let k = 0; k < segments; k++) {
      const kn = (k + 1) % segments;
      const p0 = bot[k], p1 = bot[kn];
      pos.push(0, r.y, cz, p0[0], p0[1], p0[2], p1[0], p1[1], p1[2]);
    }
  }

  if (capTop && sampled.length > 0) {
    const top = sampled[sampled.length - 1];
    const r = rings[rings.length - 1];
    const cz = (r.zBack + r.zFront) * 0.5;
    for (let k = 0; k < segments; k++) {
      const kn = (k + 1) % segments;
      const p0 = top[k], p1 = top[kn];
      pos.push(0, r.y, cz, p1[0], p1[1], p1[2], p0[0], p0[1], p0[2]);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.computeVertexNormals();
  return geo;
}

// 7 Keeper Shoe Presets (promoted from Gen-01 shoe studies)
export const MINIFIG_SHOES = {
  loaf: {
    name: 'Loaf Dome',
    color: '#dc2626', soleColor: '#f8fafc', soleH: 0.042,
    zBack: -0.17, zFront: 0.24, halfW: 0.135, p: 2.0,
    rings: [
      [0.0, -0.17, 0.24, 0.135, 2.0],
      [0.06, -0.165, 0.23, 0.13, 2.0],
      [0.12, -0.15, 0.19, 0.115, 2.0],
      [0.16, -0.135, 0.09, 0.098, 2.0],
    ],
  },
  sneaker: {
    name: 'Classic Sneaker',
    color: '#eab308', soleColor: '#f8fafc', soleH: 0.046,
    zBack: -0.18, zFront: 0.26, halfW: 0.13, p: 2.5, detail: 'toecap',
    rings: [
      [0.0, -0.18, 0.255, 0.13, 2.5],
      [0.07, -0.175, 0.235, 0.125, 2.5],
      [0.12, -0.165, 0.13, 0.112, 2.4],
      [0.165, -0.155, 0.065, 0.102, 2.3],
    ],
  },
  runner: {
    name: 'Running Shoe',
    color: '#06b6d4', soleColor: '#f8fafc', soleH: 0.062, toeLift: 0.05,
    zBack: -0.19, zFront: 0.28, halfW: 0.132, p: 2.2, heelTaper: 0.06,
    rings: [
      [0.0, -0.19, 0.275, 0.132, 2.2],
      [0.055, -0.185, 0.24, 0.122, 2.2],
      [0.11, -0.17, 0.12, 0.106, 2.2],
      [0.155, -0.155, 0.05, 0.095, 2.2],
    ],
  },
  chelsea: {
    name: 'Chelsea Boot',
    color: '#4f46e5', soleColor: '#1e1b4b', soleH: 0.038, heelBlock: 0.025,
    zBack: -0.18, zFront: 0.27, halfW: 0.122, p: 2.2, heelTaper: -0.05,
    rings: [
      [0.0, -0.18, 0.27, 0.122, 2.2],
      [0.07, -0.175, 0.245, 0.115, 2.2],
      [0.13, -0.16, 0.09, 0.102, 2.2],
      [0.27, -0.15, 0.065, 0.095, 2.1],
    ],
  },
  clashBoot: {
    name: 'Clash Fantasy Boot',
    color: '#9333ea', soleColor: '#292524', soleH: 0.055,
    zBack: -0.18, zFront: 0.26, halfW: 0.145, p: 2.2, heelTaper: 0.12,
    detail: 'cuff', accentColor: '#581c87',
    rings: [
      [0.0, -0.18, 0.26, 0.145, 2.2],
      [0.095, -0.175, 0.245, 0.142, 2.2],
      [0.16, -0.16, 0.105, 0.12, 2.2],
      [0.31, -0.155, 0.085, 0.118, 2.2],
    ],
  },
  workBoot: {
    name: 'Work Boot',
    color: '#92400e', soleColor: '#451a03', soleH: 0.06, heelBlock: 0.02,
    zBack: -0.18, zFront: 0.255, halfW: 0.144, p: 2.5,
    detail: 'paddedCollar', accentColor: '#292524',
    rings: [
      [0.0, -0.18, 0.255, 0.144, 2.5],
      [0.10, -0.175, 0.24, 0.138, 2.4],
      [0.16, -0.165, 0.11, 0.124, 2.4],
      [0.29, -0.155, 0.075, 0.118, 2.3],
    ],
  },
  chukka: {
    name: 'Desert Chukka',
    color: '#d6b37c', soleColor: '#b49463', soleH: 0.044,
    zBack: -0.18, zFront: 0.26, halfW: 0.13, p: 2.3,
    rings: [
      [0.0, -0.18, 0.26, 0.13, 2.3],
      [0.07, -0.175, 0.24, 0.124, 2.3],
      [0.135, -0.165, 0.12, 0.112, 2.2],
      [0.22, -0.155, 0.065, 0.104, 2.2],
    ],
  },
};

export function minifigCreateShoe(shoeKeyOrSpec, colorOverride, disposables) {
  const base = typeof shoeKeyOrSpec === 'string'
    ? (MINIFIG_SHOES[shoeKeyOrSpec] || MINIFIG_SHOES.sneaker)
    : (shoeKeyOrSpec || MINIFIG_SHOES.sneaker);
  const spec = colorOverride ? { ...base, color: colorOverride } : base;

  const trackGeo = (g) => { disposables.geometries.push(g); return g; };
  const trackMat = (m) => { disposables.materials.push(m); return m; };
  const makeMat = (color, roughness = 0.58, metalness = 0.04) =>
    trackMat(new THREE.MeshStandardMaterial({ color, roughness, metalness }));

  const group = new THREE.Group();
  const upperMat = makeMat(spec.color, spec.roughness !== undefined ? spec.roughness : 0.55, spec.metalness || 0.03);
  const soleMat = makeMat(spec.soleColor || '#f1f5f9', 0.75, 0.02);
  const linerMat = makeMat('#1c1917', 0.9, 0.0);

  const soleH = spec.soleH || 0.045;
  const zB = spec.zBack !== undefined ? spec.zBack : -0.18;
  const zF = spec.zFront !== undefined ? spec.zFront : 0.25;
  const w = spec.halfW || 0.135;
  const p = spec.p || 2.4;
  const heelTaper = spec.heelTaper || 0.08;
  const toeLift = spec.toeLift || 0.0;
  const segs = spec.segments || 20;

  const soleExp = spec.soleExpand !== undefined ? spec.soleExpand : 0.012;
  const soleRings = [
    { y: 0.0, zBack: zB - soleExp * 0.6, zFront: zF + soleExp, halfW: w + soleExp, p, heelTaper, toeLift: toeLift * 0.6 },
    { y: soleH * 0.5, zBack: zB - soleExp, zFront: zF + soleExp * 1.1, halfW: w + soleExp * 1.05, p, heelTaper, toeLift: toeLift * 0.8 },
    { y: soleH, zBack: zB - soleExp * 0.5, zFront: zF + soleExp * 0.8, halfW: w + soleExp * 0.8, p, heelTaper, toeLift },
  ];
  group.add(new THREE.Mesh(trackGeo(minifigBuildShoeLoftGeo(soleRings, segs, { capTop: true, capBottom: true })), soleMat));

  if (spec.heelBlock) {
    const hbH = spec.heelBlock;
    const hbGeo = trackGeo(
      minifigBuildShoeLoftGeo(
        [
          { y: 0, zBack: zB - soleExp * 0.5, zFront: zB + 0.14, halfW: w * 0.92, p: 2.8 },
          { y: soleH + hbH, zBack: zB - soleExp * 0.3, zFront: zB + 0.13, halfW: w * 0.9, p: 2.8 },
        ],
        14,
        { capTop: true, capBottom: true }
      )
    );
    group.add(new THREE.Mesh(hbGeo, makeMat(spec.heelColor || '#292524', 0.7)));
  }

  const baseRings = spec.rings.map((r) => ({
    y: soleH + r[0],
    zBack: r[1],
    zFront: r[2],
    halfW: r[3],
    p: r[4] !== undefined ? r[4] : p,
    heelTaper: r[5] !== undefined ? r[5] : heelTaper,
    toeLift: r[6] !== undefined ? r[6] : toeLift * 0.4,
  }));

  const topR = baseRings[baseRings.length - 1];
  const sockBack = spec.sockBack !== undefined ? spec.sockBack : topR.zBack + 0.025;
  const sockFront = spec.sockFront !== undefined ? spec.sockFront : Math.min(topR.zFront - 0.025, sockBack + 0.19);
  const sockW = Math.max(0.035, topR.halfW * (spec.sockScale || 0.72));
  const sockDepth = spec.sockDepth !== undefined ? spec.sockDepth : Math.min(0.11, (topR.y - soleH) * 0.62);

  const upperRings = [
    ...baseRings,
    { y: topR.y, zBack: sockBack, zFront: sockFront, halfW: sockW, p: 2.2 },
    { y: Math.max(soleH + 0.015, topR.y - sockDepth), zBack: sockBack + 0.01, zFront: sockFront - 0.01, halfW: sockW * 0.88, p: 2.2 },
  ];
  group.add(new THREE.Mesh(trackGeo(minifigBuildShoeLoftGeo(upperRings, segs, { capTop: true, capBottom: false })), upperMat));

  const plugY = Math.max(soleH + 0.02, topR.y - sockDepth + 0.008);
  const plugZ = (sockBack + sockFront) * 0.5;
  const plugLen = Math.max(0.04, (sockFront - sockBack) * 0.46);
  const plug = new THREE.Mesh(trackGeo(new THREE.CircleGeometry(1, 16)), linerMat);
  plug.rotation.x = -Math.PI / 2;
  plug.scale.set(sockW * 0.88, plugLen, 1);
  plug.position.set(0, plugY, plugZ);
  group.add(plug);

  if (spec.detail === 'toecap') {
    const cap = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(w * 0.92, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.52)), soleMat);
    cap.scale.set(0.98, 0.56, 0.92);
    cap.position.set(0, soleH + 0.01, zF - 0.075);
    group.add(cap);
  } else if (spec.detail === 'cuff') {
    const cuffGeo = trackGeo(
      minifigBuildShoeLoftGeo(
        [
          { y: topR.y - 0.075, zBack: topR.zBack - 0.022, zFront: topR.zFront + 0.022, halfW: topR.halfW + 0.024, p: 2.3 },
          { y: topR.y + 0.01, zBack: topR.zBack - 0.028, zFront: topR.zFront + 0.028, halfW: topR.halfW + 0.028, p: 2.3 },
          { y: topR.y + 0.01, zBack: sockBack, zFront: sockFront, halfW: sockW, p: 2.2 },
        ],
        18,
        { capTop: false, capBottom: true }
      )
    );
    group.add(new THREE.Mesh(cuffGeo, makeMat(spec.accentColor || '#581c87', 0.65)));
  } else if (spec.detail === 'paddedCollar') {
    const col = new THREE.Mesh(trackGeo(new THREE.TorusGeometry((sockW + topR.halfW) * 0.5, 0.026, 10, 18)), makeMat(spec.accentColor || '#451a03', 0.72));
    col.rotation.x = Math.PI / 2;
    col.scale.set(1.0, ((topR.zFront - topR.zBack) * 0.5) / topR.halfW, 1.0);
    col.position.set(0, topR.y, (topR.zBack + topR.zFront) * 0.5);
    group.add(col);
  }

  return group;
}

// Sculpted 4-point beveled 3D outer lip rim hugging a lip curve
export function minifigBuildLipRimGeo(curve, yDir, thick = 0.012, outZ = 0.007) {
  const n = curve.length;
  const pos = [];
  const pushTri = (a, b, c) => pos.push(a[0], a[1], a[2], b[0], b[1], b[2], c[0], c[1], c[2]);

  const inner = [], c1 = [], c2 = [], outer = [];
  for (let i = 0; i < n; i++) {
    const p = curve[i];
    const w = Math.sin((i / (n - 1)) * Math.PI);
    inner.push([p[0], p[1], p[2] - 0.002 * w]);
    c1.push([p[0], p[1] + yDir * thick * 0.28 * w, p[2] + outZ * 0.92 * w]);
    c2.push([p[0], p[1] + yDir * thick * 0.68 * w, p[2] + outZ * 0.78 * w]);
    outer.push([p[0], p[1] + yDir * thick * w, p[2] - 0.001 * w]);
  }

  const strips = yDir > 0 ? [inner, c1, c2, outer] : [outer, c2, c1, inner];
  for (let s = 0; s < strips.length - 1; s++) {
    const A = strips[s], B = strips[s + 1];
    for (let i = 0; i < n - 1; i++) {
      pushTri(A[i], B[i], A[i + 1]);
      pushTri(B[i], B[i + 1], A[i + 1]);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.computeVertexNormals();
  return geo;
}

// Flat painted-on stylized lip band flush with the face facets
export function minifigBuildPaintedLipGeo(curve, yDir, bandH = 0.013) {
  const n = curve.length;
  const pos = [];
  const pushTri = (a, b, c) => pos.push(a[0], a[1], a[2], b[0], b[1], b[2], c[0], c[1], c[2]);

  const inner = [], outer = [];
  for (let i = 0; i < n; i++) {
    const p = curve[i];
    const w = Math.sin((i / (n - 1)) * Math.PI);
    const zOff = 0.0025 + 0.001 * w;
    inner.push([p[0], p[1], p[2] + zOff]);
    outer.push([p[0], p[1] + yDir * bandH * w, p[2] + zOff - 0.0015 * w]);
  }

  for (let i = 0; i < n - 1; i++) {
    if (yDir > 0) {
      pushTri(inner[i], outer[i], inner[i + 1]);
      pushTri(outer[i], outer[i + 1], inner[i + 1]);
    } else {
      pushTri(outer[i], inner[i], outer[i + 1]);
      pushTri(inner[i], inner[i + 1], outer[i + 1]);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.computeVertexNormals();
  return geo;
}

// Skull-hugging low-poly 3D eyebrow made of 4 tapering segments ('tapered' or 'bushy')
export function minifigBuildEyebrowGeo(dir, style, opts = {}) {
  const isBushy = style === 'bushy';
  const span = opts.width || (isBushy ? 0.062 : 0.056);
  const innerH = opts.innerH || (isBushy ? 0.022 : 0.015);
  const outerH = opts.outerH || (isBushy ? 0.011 : 0.0025);
  const archPeak = opts.archPeak !== undefined ? opts.archPeak : (isBushy ? 0.006 : 0.013);
  const tilt = opts.tilt !== undefined ? opts.tilt : 0.0;
  const depth = opts.depth || (isBushy ? 0.016 : 0.011);

  const segs = 4;
  const fTop = [], fBot = [], bTop = [], bBot = [];

  for (let i = 0; i <= segs; i++) {
    const t = i / segs;
    const x = dir * (-span * 0.45 + span * t);
    const arch = Math.sin(Math.pow(t, 0.82) * Math.PI);
    const cy = arch * archPeak + (t - 0.5) * span * tilt;
    const halfH = (innerH * (1 - t * t) + outerH * (t * t)) * 0.5;
    const zBack = -0.020 * t * t - 0.004;
    const zFront = zBack + depth * (0.45 + 0.55 * (1 - t * 0.65));

    fTop.push([x, cy + halfH, zFront]);
    fBot.push([x, cy - halfH, zFront]);
    bTop.push([x, cy + halfH * 0.9, zBack]);
    bBot.push([x, cy - halfH * 0.9, zBack]);
  }

  const pos = [];
  const pushQuad = (a, b, c, d) => {
    if (dir > 0) {
      pos.push(a[0], a[1], a[2], b[0], b[1], b[2], d[0], d[1], d[2]);
      pos.push(b[0], b[1], b[2], c[0], c[1], c[2], d[0], d[1], d[2]);
    } else {
      pos.push(a[0], a[1], a[2], d[0], d[1], d[2], b[0], b[1], b[2]);
      pos.push(b[0], b[1], b[2], d[0], d[1], d[2], c[0], c[1], c[2]);
    }
  };

  for (let i = 0; i < segs; i++) {
    pushQuad(fBot[i], fBot[i + 1], fTop[i + 1], fTop[i]);
    pushQuad(fTop[i], fTop[i + 1], bTop[i + 1], bTop[i]);
    pushQuad(bBot[i], bBot[i + 1], fBot[i + 1], fBot[i]);
    pushQuad(bTop[i], bTop[i + 1], bBot[i + 1], bBot[i]);
  }
  pushQuad(bBot[0], fBot[0], fTop[0], bTop[0]);
  pushQuad(fBot[segs], bBot[segs], bTop[segs], fTop[segs]);

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.computeVertexNormals();
  return geo;
}
