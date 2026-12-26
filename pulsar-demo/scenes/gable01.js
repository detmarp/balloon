import * as THREE from '../../vendor/three/three.module.min.js';

// ============================================================================
// Generation 01 Archive — 20 Sculpted Shoes + 20 Carved-Mouth Heads & Busts
// ============================================================================

// into a single smooth, watertight BufferGeometry with outward normals and a real hollow ankle opening.
function gableBuildLoftGeo01(rings, segments = 20, { capTop = false, capBottom = true } = {}) {
  const pos = [];
  const sampleRing = (r) => {
    const pts = new Array(segments);
    const zMid = (r.zBack + r.zFront) * 0.5;
    const halfL = Math.max(0.004, (r.zFront - r.zBack) * 0.5);
    const halfW = Math.max(0.004, r.halfW);
    const exp = 2 / (r.p || 2.2);
    const taper = r.heelTaper || 0; // <0 narrows heel, >0 narrows toe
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
      const p00 = r0[k];
      const p01 = r0[kn];
      const p10 = r1[k];
      const p11 = r1[kn];
      pos.push(
        p00[0], p00[1], p00[2],
        p10[0], p10[1], p10[2],
        p01[0], p01[1], p01[2],
        p10[0], p10[1], p10[2],
        p11[0], p11[1], p11[2],
        p01[0], p01[1], p01[2]
      );
    }
  }

  if (capBottom && sampled.length > 0) {
    const bot = sampled[0];
    const r = rings[0];
    const cz = (r.zBack + r.zFront) * 0.5;
    for (let k = 0; k < segments; k++) {
      const kn = (k + 1) % segments;
      const p0 = bot[k];
      const p1 = bot[kn];
      pos.push(0, r.y, cz, p0[0], p0[1], p0[2], p1[0], p1[1], p1[2]);
    }
  }

  if (capTop && sampled.length > 0) {
    const top = sampled[sampled.length - 1];
    const r = rings[rings.length - 1];
    const cz = (r.zBack + r.zFront) * 0.5;
    for (let k = 0; k < segments; k++) {
      const kn = (k + 1) % segments;
      const p0 = top[k];
      const p1 = top[kn];
      pos.push(0, r.y, cz, p1[0], p1[1], p1[2], p0[0], p0[1], p0[2]);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.computeVertexNormals();
  return geo;
}

// Build a complete sculpted showcase shoe (separate sole + lofted upper with hollow ankle socket + optional detail).
export function gableCreateShoe01(spec, disposables) {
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

  // 1. Sole (slightly wider footprint than upper, optional heel notch or platform stack)
  const soleExp = spec.soleExpand !== undefined ? spec.soleExpand : 0.012;
  const soleRings = [
    { y: 0.0, zBack: zB - soleExp * 0.6, zFront: zF + soleExp, halfW: w + soleExp, p, heelTaper, toeLift: toeLift * 0.6 },
    { y: soleH * 0.5, zBack: zB - soleExp, zFront: zF + soleExp * 1.1, halfW: w + soleExp * 1.05, p, heelTaper, toeLift: toeLift * 0.8 },
    { y: soleH, zBack: zB - soleExp * 0.5, zFront: zF + soleExp * 0.8, halfW: w + soleExp * 0.8, p, heelTaper, toeLift },
  ];
  const soleGeo = trackGeo(gableBuildLoftGeo01(soleRings, segs, { capTop: true, capBottom: true }));
  group.add(new THREE.Mesh(soleGeo, soleMat));

  // Optional distinct stacked heel block under the back of the sole
  if (spec.heelBlock) {
    const hbH = spec.heelBlock;
    const hbGeo = trackGeo(
      gableBuildLoftGeo01(
        [
          { y: 0, zBack: zB - soleExp * 0.5, zFront: zB + 0.14, halfW: w * 0.92, p: 2.8 },
          { y: soleH + hbH, zBack: zB - soleExp * 0.3, zFront: zB + 0.13, halfW: w * 0.9, p: 2.8 },
        ],
        14,
        { capTop: true, capBottom: true }
      )
    );
    const hbMesh = new THREE.Mesh(hbGeo, makeMat(spec.heelColor || '#292524', 0.7));
    group.add(hbMesh);
  }

  // 2. Upper + sculpted hollow ankle socket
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

  // Continue ring list inward across the collar lip and down into the ankle cutout
  const upperRings = [
    ...baseRings,
    { y: topR.y, zBack: sockBack, zFront: sockFront, halfW: sockW, p: 2.2 },
    { y: Math.max(soleH + 0.015, topR.y - sockDepth), zBack: sockBack + 0.01, zFront: sockFront - 0.01, halfW: sockW * 0.88, p: 2.2 },
  ];
  const upperGeo = trackGeo(gableBuildLoftGeo01(upperRings, segs, { capTop: true, capBottom: false }));
  group.add(new THREE.Mesh(upperGeo, upperMat));

  // Dark insole / ankle socket plug at the bottom of the cutout so the opening reads crisply
  const plugY = Math.max(soleH + 0.02, topR.y - sockDepth + 0.008);
  const plugZ = (sockBack + sockFront) * 0.5;
  const plugLen = Math.max(0.04, (sockFront - sockBack) * 0.46);
  const plugGeo = trackGeo(new THREE.CircleGeometry(1, 16));
  const plug = new THREE.Mesh(plugGeo, linerMat);
  plug.rotation.x = -Math.PI / 2;
  plug.scale.set(sockW * 0.88, plugLen, 1);
  plug.position.set(0, plugY, plugZ);
  group.add(plug);

  // 3. Optional sculpted style details (1-2 clean pieces max)
  if (spec.detail === 'toecap') {
    const capGeo = trackGeo(new THREE.SphereGeometry(w * 0.92, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.52));
    const cap = new THREE.Mesh(capGeo, soleMat);
    cap.scale.set(0.98, 0.56, 0.92);
    cap.position.set(0, soleH + 0.01, zF - 0.075);
    group.add(cap);
  } else if (spec.detail === 'tongue') {
    const tGeo = trackGeo(new THREE.BoxGeometry(sockW * 1.45, 0.10, 0.028));
    const tMesh = new THREE.Mesh(tGeo, upperMat);
    tMesh.position.set(0, topR.y + 0.015, sockFront + 0.012);
    tMesh.rotation.x = -0.22;
    group.add(tMesh);
  } else if (spec.detail === 'saddle') {
    const sGeo = trackGeo(new THREE.BoxGeometry(w * 1.96, 0.032, 0.075));
    const sMesh = new THREE.Mesh(sGeo, makeMat(spec.accentColor || '#14532d', 0.5));
    sMesh.position.set(0, topR.y - 0.005, sockFront + 0.035);
    group.add(sMesh);
  } else if (spec.detail === 'strap') {
    const stGeo = trackGeo(new THREE.TorusGeometry(sockW * 1.08, 0.014, 8, 16, Math.PI));
    const stMesh = new THREE.Mesh(stGeo, upperMat);
    stMesh.position.set(0, topR.y - 0.008, (sockBack + sockFront) * 0.5 + 0.02);
    group.add(stMesh);
  } else if (spec.detail === 'cuff') {
    const cuffGeo = trackGeo(
      gableBuildLoftGeo01(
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
    const colGeo = trackGeo(new THREE.TorusGeometry((sockW + topR.halfW) * 0.5, 0.026, 10, 18));
    const col = new THREE.Mesh(colGeo, makeMat(spec.accentColor || '#451a03', 0.72));
    col.rotation.x = Math.PI / 2;
    col.scale.set(1.0, ((topR.zFront - topR.zBack) * 0.5) / topR.halfW, 1.0);
    col.position.set(0, topR.y, (topR.zBack + topR.zFront) * 0.5);
    group.add(col);
  } else if (spec.detail === 'mocRim') {
    const rimGeo = trackGeo(new THREE.TorusGeometry(w * 0.74, 0.013, 8, 18));
    const rim = new THREE.Mesh(rimGeo, makeMat('#fff1f2', 0.75));
    rim.rotation.x = Math.PI / 2;
    rim.scale.set(1.0, 1.25, 1.0);
    rim.position.set(0, soleH + 0.115, 0.06);
    group.add(rim);
  } else if (spec.detail === 'soleRidge') {
    const ridgeGeo = trackGeo(
      gableBuildLoftGeo01(
        [
          { y: 0.0, zBack: zB - 0.022, zFront: zF + 0.025, halfW: w + 0.022, p: 2.2, heelTaper: 0.06 },
          { y: soleH * 0.55, zBack: zB - 0.032, zFront: zF + 0.036, halfW: w + 0.03, p: 2.2, heelTaper: 0.06 },
          { y: soleH * 1.05, zBack: zB - 0.015, zFront: zF + 0.018, halfW: w + 0.015, p: 2.2, heelTaper: 0.06 },
        ],
        20,
        { capTop: true, capBottom: true }
      )
    );
    group.add(new THREE.Mesh(ridgeGeo, makeMat('#e2e8f0', 0.65)));
  }

  return group;
}

// 20 distinct sculpted shoe shapes in 20 unmistakable crayon colors (2 rows of 10 in front of the minifigures)
export const GABLE_SHOES_01 = [
  // Row 1 (back row, #1-#10)
  {
    name: 'Red — Loaf Dome',
    color: '#dc2626',
    soleColor: '#f8fafc',
    soleH: 0.042,
    zBack: -0.17, zFront: 0.24, halfW: 0.135, p: 2.0,
    rings: [
      [0.0, -0.17, 0.24, 0.135, 2.0],
      [0.06, -0.165, 0.23, 0.13, 2.0],
      [0.12, -0.15, 0.19, 0.115, 2.0],
      [0.16, -0.135, 0.09, 0.098, 2.0],
    ],
  },
  {
    name: 'Orange — Frankenstein Boot',
    color: '#ea580c',
    soleColor: '#1f2937',
    soleH: 0.075,
    soleExpand: 0.018,
    zBack: -0.18, zFront: 0.24, halfW: 0.145, p: 5.5, heelTaper: 0.0,
    rings: [
      [0.0, -0.18, 0.24, 0.145, 5.5],
      [0.12, -0.178, 0.235, 0.143, 5.0],
      [0.18, -0.17, 0.19, 0.138, 4.5],
      [0.29, -0.165, 0.075, 0.125, 4.2],
      [0.32, -0.158, 0.068, 0.118, 3.8],
    ],
  },
  {
    name: 'Yellow — Classic Sneaker',
    color: '#eab308',
    soleColor: '#f8fafc',
    soleH: 0.046,
    zBack: -0.18, zFront: 0.26, halfW: 0.13, p: 2.5,
    detail: 'toecap',
    rings: [
      [0.0, -0.18, 0.255, 0.13, 2.5],
      [0.07, -0.175, 0.235, 0.125, 2.5],
      [0.12, -0.165, 0.13, 0.112, 2.4],
      [0.165, -0.155, 0.065, 0.102, 2.3],
    ],
  },
  {
    name: 'Lime — High-Top',
    color: '#84cc16',
    soleColor: '#f8fafc',
    soleH: 0.052,
    zBack: -0.18, zFront: 0.25, halfW: 0.132, p: 2.6,
    detail: 'tongue',
    rings: [
      [0.0, -0.18, 0.25, 0.132, 2.6],
      [0.08, -0.175, 0.23, 0.126, 2.6],
      [0.14, -0.165, 0.12, 0.115, 2.5],
      [0.28, -0.155, 0.065, 0.106, 2.4],
    ],
  },
  {
    name: 'Green — Penny Loafer',
    color: '#16a34a',
    soleColor: '#422006',
    soleH: 0.032,
    zBack: -0.18, zFront: 0.26, halfW: 0.126, p: 2.4,
    detail: 'saddle', accentColor: '#14532d',
    sockBack: -0.145, sockFront: 0.08, sockScale: 0.78, sockDepth: 0.075,
    rings: [
      [0.0, -0.18, 0.26, 0.126, 2.4],
      [0.065, -0.175, 0.245, 0.12, 2.4],
      [0.115, -0.165, 0.15, 0.108, 2.3],
    ],
  },
  {
    name: 'Teal — Dutch Clog',
    color: '#0d9488',
    soleColor: '#d6d3d1',
    soleH: 0.055,
    toeLift: 0.035,
    zBack: -0.17, zFront: 0.25, halfW: 0.148, p: 2.0, heelTaper: 0.14,
    sockBack: -0.14, sockFront: 0.04, sockScale: 0.76,
    rings: [
      [0.0, -0.17, 0.25, 0.148, 2.0],
      [0.085, -0.165, 0.24, 0.145, 2.0],
      [0.145, -0.155, 0.18, 0.125, 2.0],
    ],
  },
  {
    name: 'Cyan — Running Shoe',
    color: '#06b6d4',
    soleColor: '#f8fafc',
    soleH: 0.062,
    toeLift: 0.05,
    zBack: -0.19, zFront: 0.28, halfW: 0.132, p: 2.2, heelTaper: 0.06,
    rings: [
      [0.0, -0.19, 0.275, 0.132, 2.2],
      [0.055, -0.185, 0.24, 0.122, 2.2],
      [0.11, -0.17, 0.12, 0.106, 2.2],
      [0.155, -0.155, 0.05, 0.095, 2.2],
    ],
  },
  {
    name: 'Sky Blue — Rain Boot',
    color: '#38bdf8',
    soleColor: '#1e293b',
    soleH: 0.048,
    heelBlock: 0.015,
    zBack: -0.17, zFront: 0.25, halfW: 0.135, p: 2.2,
    rings: [
      [0.0, -0.17, 0.25, 0.135, 2.2],
      [0.09, -0.165, 0.23, 0.128, 2.2],
      [0.16, -0.155, 0.095, 0.115, 2.1],
      [0.39, -0.15, 0.085, 0.118, 2.0],
    ],
  },
  {
    name: 'Royal Blue — Skate Shoe',
    color: '#2563eb',
    soleColor: '#e7e5e4',
    soleH: 0.062,
    soleExpand: 0.015,
    zBack: -0.18, zFront: 0.24, halfW: 0.152, p: 2.8,
    rings: [
      [0.0, -0.18, 0.24, 0.152, 2.8],
      [0.075, -0.176, 0.228, 0.148, 2.7],
      [0.13, -0.165, 0.14, 0.135, 2.6],
      [0.165, -0.155, 0.075, 0.122, 2.5],
    ],
  },
  {
    name: 'Indigo — Chelsea Boot',
    color: '#4f46e5',
    soleColor: '#1e1b4b',
    soleH: 0.038,
    heelBlock: 0.025,
    zBack: -0.18, zFront: 0.27, halfW: 0.122, p: 2.2, heelTaper: -0.05,
    rings: [
      [0.0, -0.18, 0.27, 0.122, 2.2],
      [0.07, -0.175, 0.245, 0.115, 2.2],
      [0.13, -0.16, 0.09, 0.102, 2.2],
      [0.27, -0.15, 0.065, 0.095, 2.1],
    ],
  },

  // Row 2 (front row, #11-#20)
  {
    name: 'Purple — Clash Fantasy Boot',
    color: '#9333ea',
    soleColor: '#292524',
    soleH: 0.055,
    zBack: -0.18, zFront: 0.26, halfW: 0.145, p: 2.2, heelTaper: 0.12,
    detail: 'cuff', accentColor: '#581c87',
    rings: [
      [0.0, -0.18, 0.26, 0.145, 2.2],
      [0.095, -0.175, 0.245, 0.142, 2.2],
      [0.16, -0.16, 0.105, 0.12, 2.2],
      [0.31, -0.155, 0.085, 0.118, 2.2],
    ],
  },
  {
    name: 'Magenta — Mary Jane Flat',
    color: '#d946ef',
    soleColor: '#3b0764',
    soleH: 0.024,
    zBack: -0.17, zFront: 0.24, halfW: 0.122, p: 2.1,
    detail: 'strap',
    sockBack: -0.14, sockFront: 0.11, sockScale: 0.8, sockDepth: 0.055,
    rings: [
      [0.0, -0.17, 0.24, 0.122, 2.1],
      [0.05, -0.165, 0.23, 0.118, 2.1],
      [0.088, -0.158, 0.16, 0.11, 2.1],
    ],
  },
  {
    name: 'Pink — Platform Creeper',
    color: '#f472b6',
    soleColor: '#1f2937',
    soleH: 0.115,
    soleExpand: 0.015,
    zBack: -0.175, zFront: 0.245, halfW: 0.138, p: 2.4,
    rings: [
      [0.0, -0.175, 0.245, 0.138, 2.4],
      [0.065, -0.17, 0.23, 0.132, 2.3],
      [0.125, -0.158, 0.14, 0.115, 2.2],
      [0.155, -0.148, 0.075, 0.104, 2.2],
    ],
  },
  {
    name: 'Coral — Moccasin',
    color: '#fb7185',
    soleColor: '#a8a29e',
    soleH: 0.028,
    zBack: -0.175, zFront: 0.245, halfW: 0.136, p: 3.0,
    detail: 'mocRim',
    sockBack: -0.145, sockFront: 0.075, sockScale: 0.78, sockDepth: 0.075,
    rings: [
      [0.0, -0.175, 0.245, 0.136, 3.0],
      [0.07, -0.17, 0.235, 0.132, 3.0],
      [0.115, -0.16, 0.175, 0.122, 2.8],
    ],
  },
  {
    name: 'Brown — Work Boot',
    color: '#92400e',
    soleColor: '#451a03',
    soleH: 0.06,
    heelBlock: 0.02,
    zBack: -0.18, zFront: 0.255, halfW: 0.144, p: 2.5,
    detail: 'paddedCollar', accentColor: '#292524',
    rings: [
      [0.0, -0.18, 0.255, 0.144, 2.5],
      [0.10, -0.175, 0.24, 0.138, 2.4],
      [0.16, -0.165, 0.11, 0.124, 2.4],
      [0.29, -0.155, 0.075, 0.118, 2.3],
    ],
  },
  {
    name: 'Tan — Desert Chukka',
    color: '#d6b37c',
    soleColor: '#b49463',
    soleH: 0.044,
    zBack: -0.18, zFront: 0.26, halfW: 0.13, p: 2.3,
    rings: [
      [0.0, -0.18, 0.26, 0.13, 2.3],
      [0.07, -0.175, 0.24, 0.124, 2.3],
      [0.135, -0.165, 0.12, 0.112, 2.2],
      [0.22, -0.155, 0.065, 0.104, 2.2],
    ],
  },
  {
    name: 'Gold — Pointed Dress Shoe',
    color: '#ca8a04',
    soleColor: '#292524',
    soleH: 0.03,
    heelBlock: 0.022,
    zBack: -0.18, zFront: 0.31, halfW: 0.118, p: 1.9, heelTaper: -0.22,
    sockBack: -0.15, sockFront: 0.06, sockScale: 0.78, sockDepth: 0.07,
    rings: [
      [0.0, -0.18, 0.31, 0.118, 1.9, -0.22],
      [0.055, -0.175, 0.285, 0.112, 1.9, -0.22],
      [0.115, -0.162, 0.13, 0.098, 2.0, -0.1],
    ],
  },
  {
    name: 'Silver — Sci-Fi Armor Boot',
    color: '#94a3b8',
    soleColor: '#0f172a',
    soleH: 0.068,
    roughness: 0.32, metalness: 0.45,
    segments: 10,
    zBack: -0.18, zFront: 0.25, halfW: 0.142, p: 4.5,
    rings: [
      [0.0, -0.18, 0.25, 0.142, 4.5],
      [0.11, -0.175, 0.235, 0.138, 4.5],
      [0.19, -0.16, 0.12, 0.128, 4.2],
      [0.34, -0.15, 0.09, 0.132, 4.0],
    ],
  },
  {
    name: 'White — Chunky Dad Sneaker',
    color: '#f8fafc',
    soleColor: '#cbd5e1',
    soleH: 0.082,
    toeLift: 0.03,
    zBack: -0.19, zFront: 0.26, halfW: 0.148, p: 2.2,
    detail: 'soleRidge',
    rings: [
      [0.0, -0.19, 0.255, 0.144, 2.2],
      [0.065, -0.185, 0.235, 0.136, 2.2],
      [0.13, -0.17, 0.135, 0.12, 2.2],
      [0.175, -0.155, 0.065, 0.108, 2.2],
    ],
  },
  {
    name: 'Charcoal — Combat Boot',
    color: '#334155',
    soleColor: '#09090b',
    soleH: 0.068,
    soleExpand: 0.02,
    heelBlock: 0.024,
    zBack: -0.185, zFront: 0.26, halfW: 0.142, p: 2.9,
    rings: [
      [0.0, -0.185, 0.26, 0.142, 2.9],
      [0.10, -0.18, 0.245, 0.136, 2.8],
      [0.165, -0.17, 0.105, 0.122, 2.6],
      [0.38, -0.16, 0.08, 0.116, 2.4],
    ],
  },
];

// Narrow, strictly convex low-poly nose: pinched bridge at top, crisp flat underside (flat-shaded).
export function gableBuildSculptedNoseGeo01(scaleX = 1, scaleY = 1, scaleZ = 1) {
  const rings = [
    { y: 0.0, rx: 0.017 * scaleX, rz: 0.024 * scaleZ, p: 2.8, zOff: 0.008 * scaleZ },
    { y: 0.012 * scaleY, rx: 0.015 * scaleX, rz: 0.024 * scaleZ, p: 2.3, zOff: 0.010 * scaleZ },
    { y: 0.032 * scaleY, rx: 0.010 * scaleX, rz: 0.018 * scaleZ, p: 2.1, zOff: 0.004 * scaleZ },
    { y: 0.056 * scaleY, rx: 0.006 * scaleX, rz: 0.009 * scaleZ, p: 2.0, zOff: -0.004 * scaleZ },
  ];
  const segments = 10;
  const pos = [];
  const sampleRing = (r) => {
    const pts = new Array(segments);
    const exp = 2 / r.p;
    for (let k = 0; k < segments; k++) {
      const a = (k / segments) * Math.PI * 2;
      const ca = Math.cos(a);
      const sa = Math.sin(a);
      const sx = Math.sign(ca) * Math.pow(Math.abs(ca), exp);
      const sz = Math.sign(sa) * Math.pow(Math.abs(sa), exp);
      pts[k] = [sx * r.rx, r.y, r.zOff + sz * r.rz];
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
  // Crisp flat bottom cap + small top cap
  const bot = sampled[0];
  for (let k = 0; k < segments; k++) {
    const kn = (k + 1) % segments;
    pos.push(0, rings[0].y, rings[0].zOff, bot[k][0], bot[k][1], bot[k][2], bot[kn][0], bot[kn][1], bot[kn][2]);
  }
  const top = sampled[sampled.length - 1];
  const rT = rings[rings.length - 1];
  for (let k = 0; k < segments; k++) {
    const kn = (k + 1) % segments;
    pos.push(0, rT.y, rT.zOff, top[kn][0], top[kn][1], top[kn][2], top[k][0], top[k][1], top[k][2]);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.computeVertexNormals();
  return geo;
}

// Single continuous, 100% watertight, flat-shaded modified-capsule head mesh:
// - Eyes centered around halfway down the capsule (v ~ 0.50)
// - Rich cranial sculpting: front chin lower than back-of-skull base (chinDrop), occiput back bulge,
//   cheekbones, jaw width/squareness, brow shelf, recessed eye sockets, temple pinch
// - Pointed-corner 3D mouth carved into front vertical strips (horizontal or gently arched top lip,
//   curved bottom lip, resolving to exact points at both corners — zero vertical side walls).
export function gableBuildCarvedHeadGeo01(spec) {
  const S = spec.segments || 20; // vertical polygon strips around circumference (k = S/4 is +Z front)
  const R = 16;                  // horizontal rings from bottom pole (0) to crown pole (R)
  const frontK = S / 4;          // k = 5 for S = 20 -> angle = PI/2 (+Z front)

  const H = spec.height || 0.42;
  const rxBase = spec.rx || 0.16;
  const rzBase = spec.rz || 0.155;
  const p = spec.p || 2.1;
  const exp = 2 / p;
  const capBot = spec.capBot !== undefined ? spec.capBot : 0.28;
  const capTop = spec.capTop !== undefined ? spec.capTop : 0.30;
  const flatTop = spec.flatTop || 0;                // 0 = round dome, 0.5..0.85 = Clash-style flat crown
  const topScale = spec.topScale !== undefined ? spec.topScale : 0.98;
  const botScale = spec.botScale !== undefined ? spec.botScale : 0.92;
  const chinTaper = spec.chinTaper || 0;          // <0 pointed chin, >0 square wide jaw
  const jawFwd = spec.jawFwd !== undefined ? spec.jawFwd : 0.018;
  const chinDrop = spec.chinDrop !== undefined ? spec.chinDrop : 0.032; // front chin lower than skull back
  const craniumBack = spec.craniumBack !== undefined ? spec.craniumBack : 0.022; // back-of-skull volume
  const cheekBone = spec.cheekBone !== undefined ? spec.cheekBone : 0.014;
  const browShelf = spec.browShelf !== undefined ? spec.browShelf : 0.010;
  const socketDepth = spec.socketDepth !== undefined ? spec.socketDepth : 0.016;
  const templePinch = spec.templePinch !== undefined ? spec.templePinch : 0.014;

  const wrapPi = (a) => {
    let x = a;
    while (x > Math.PI) x -= Math.PI * 2;
    while (x < -Math.PI) x += Math.PI * 2;
    return x;
  };
  const gauss = (d, s) => Math.exp(-(d * d) / (2 * s * s));

  // Mouth seam row rM across front mouthStrips (even number: 4 or 6 strips)
  const mouthStrips = spec.mouthStrips || 4;
  const rM = spec.mouthRow !== undefined ? spec.mouthRow : 4;
  const k0 = Math.round(frontK - mouthStrips / 2) + (spec.mouthColShift || 0);
  const kRight = k0 + mouthStrips;
  const topArch = spec.topArch !== undefined ? spec.topArch : 0.0;     // 0 = horizontal top lip; >0 arches down at corners
  const botDrop = spec.botDrop !== undefined ? spec.botDrop : 0.042;   // bottom lip downward curve depth
  const mouthDepth = spec.mouthDepth !== undefined ? spec.mouthDepth : 0.058;

  // 1. Sample continuous modified-capsule grid
  const topCapH = capTop * H * (1 - flatTop * 0.45);
  const topYMax = (1 - capTop) * H + topCapH;
  const botPole = [0, -chinDrop * 0.25, jawFwd * 0.55];
  const topPole = [0, topYMax, -craniumBack * 0.2];
  const grid = new Array(R + 1);
  grid[0] = Array.from({ length: S }, () => botPole);
  grid[R] = Array.from({ length: S }, () => topPole);

  for (let r = 1; r < R; r++) {
    const v = r / R; // 0 (bottom) -> 1 (crown)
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
    for (let k = 0; k < S; k++) {
      const a = (k / S) * Math.PI * 2;
      const ca = Math.cos(a);
      const sa = Math.sin(a);
      const sx = Math.sign(ca) * Math.pow(Math.abs(ca), exp);
      const sz = Math.sign(sa) * Math.pow(Math.abs(sa), exp);

      let x = sx * rx;
      let z = sz * rz;
      let py = y;

      const dFront = wrapPi(a - Math.PI / 2); // 0 at +Z front, +/-PI at -Z back
      const frontCos = Math.cos(dFront);      // +1 front, -1 back
      const frontMask = Math.max(0, frontCos);
      const backMask = Math.max(0, -frontCos);

      // Sloped skull base: chin drops lower in front (+Z), occiput sits higher in back (-Z)
      const lowerWeight = Math.max(0, 1 - v / 0.55);
      py -= chinDrop * frontCos * lowerWeight * lowerWeight;

      // Forward chin / jaw prominence on lower front
      z += jawFwd * frontMask * frontMask * gauss(v - 0.22, 0.15) * radScale;

      // Upper-back cranium volume (real head skull depth behind ears)
      z -= craniumBack * backMask * gauss(v - 0.62, 0.22) * radScale;

      // Sculpted cheekbones (just below mid-capsule eye line, angled to sides)
      const cheekMask = gauss(Math.abs(dFront) - 0.72, 0.24) * gauss(v - 0.42, 0.095) * radScale;
      x += Math.sign(sx) * cheekBone * cheekMask;
      z += cheekBone * 0.7 * cheekMask;

      // Recessed eye sockets right around HALFWAY down the capsule (v ~ 0.50)
      const sockL = gauss(dFront + 0.38, 0.19);
      const sockR = gauss(dFront - 0.38, 0.19);
      const sockMask = (sockL + sockR) * gauss(v - 0.50, 0.08) * radScale;
      z -= socketDepth * sockMask;

      // Subtle brow shelf just above eye sockets (v ~ 0.60)
      const browMask = frontMask * frontMask * gauss(v - 0.60, 0.065) * radScale;
      z += browShelf * browMask;

      // Subtle temple inward pinch on upper sides (v ~ 0.58)
      const templeMask = gauss(Math.abs(dFront) - 1.12, 0.24) * gauss(v - 0.58, 0.12) * radScale;
      x -= Math.sign(sx) * templePinch * templeMask;

      ring[k] = [x, py, z];
    }
    grid[r] = ring;
  }

  // 2. Build pointed-corner mouth lip vertices along row rM for k in [k0..kRight]
  // Corners k = k0 and k = kRight stay as single shared points (zero vertical side edges!).
  const botLip = new Array(S);
  const topLip = new Array(S);
  const inBot = new Array(S);
  const inTop = new Array(S);
  for (let k = 0; k < S; k++) {
    botLip[k] = grid[rM][k];
    topLip[k] = grid[rM][k];
    inBot[k] = grid[rM][k];
    inTop[k] = grid[rM][k];
  }

  // Horizontal reference Y from the two mouth corners so top lip stays cleanly horizontal when topArch = 0
  const cornerY = (grid[rM][k0 % S][1] + grid[rM][kRight % S][1]) * 0.5;
  grid[rM][k0 % S][1] = cornerY;
  grid[rM][kRight % S][1] = cornerY;
  botLip[k0 % S] = topLip[k0 % S] = inBot[k0 % S] = inTop[k0 % S] = grid[rM][k0 % S];
  botLip[kRight % S] = topLip[kRight % S] = inBot[kRight % S] = inTop[kRight % S] = grid[rM][kRight % S];

  let mMidY = 0;
  let mMidZ = 0;
  let mMidCount = 0;
  for (let k = k0 + 1; k < kRight; k++) {
    const km = k % S;
    const p0 = grid[rM][km];
    const u = ((k - k0) / mouthStrips) * 2 - 1; // (-1, +1)
    const arch = 1 - u * u;                     // 0 at corners, 1 at center
    const yTop = cornerY + topArch * arch;
    const yBot = cornerY - botDrop * arch;
    const depth = mouthDepth * Math.sqrt(arch);

    topLip[km] = [p0[0], yTop, p0[2]];
    botLip[km] = [p0[0], yBot, p0[2]];
    inTop[km] = [p0[0] * 0.88, yTop - (yTop - yBot) * 0.18, p0[2] - depth];
    inBot[km] = [p0[0] * 0.88, yBot + (yTop - yBot) * 0.18, p0[2] - depth];

    mMidY += (yTop + yBot) * 0.5;
    mMidZ += p0[2] - depth * 0.55;
    mMidCount++;
  }
  mMidY = mMidCount > 0 ? mMidY / mMidCount : cornerY;
  mMidZ = mMidCount > 0 ? mMidZ / mMidCount : rzBase;

  // 3. Emit FLAT-SHADED faceted head + pointed-corner carved mouth pocket (100% watertight 2-manifold)
  const headCol = new THREE.Color(spec.color);
  const cavCol = new THREE.Color('#3b0a0a');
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
  const pushQuadFlat = (a, b, c, d, color) => {
    pushTriFlat(a, b, d, color);
    pushTriFlat(b, c, d, color);
  };

  // Bottom & top pole fans
  for (let k = 0; k < S; k++) {
    const kn = (k + 1) % S;
    pushTriFlat(botPole, grid[1][k], grid[1][kn], headCol);
    pushTriFlat(topPole, grid[R - 1][kn], grid[R - 1][k], headCol);
  }

  // Body quads (row rM - 1 connects to botLip; row rM connects from topLip)
  for (let r = 1; r < R - 1; r++) {
    for (let k = 0; k < S; k++) {
      const kn = (k + 1) % S;
      const p00 = r === rM ? topLip[k] : grid[r][k];
      const p01 = r === rM ? topLip[kn] : grid[r][kn];
      const p10 = r + 1 === rM ? botLip[k] : grid[r + 1][k];
      const p11 = r + 1 === rM ? botLip[kn] : grid[r + 1][kn];
      pushTriFlat(p00, p10, p01, headCol);
      pushTriFlat(p10, p11, p01, headCol);
    }
  }

  // Pointed-corner carved mouth pocket (lower floor -> inner back -> upper roof, pinching to points at k0 & kRight)
  for (let k = k0; k < kRight; k++) {
    const km = k % S;
    const kn = (k + 1) % S;
    if (k === k0) {
      pushTriFlat(botLip[km], inBot[kn], botLip[kn], cavCol);
      pushTriFlat(inBot[km], inTop[kn], inBot[kn], cavCol);
      pushTriFlat(inTop[km], topLip[kn], inTop[kn], cavCol);
    } else if (k === kRight - 1) {
      pushTriFlat(botLip[km], inBot[km], botLip[kn], cavCol);
      pushTriFlat(inBot[km], inTop[km], inBot[kn], cavCol);
      pushTriFlat(inTop[km], topLip[km], inTop[kn], cavCol);
    } else {
      pushQuadFlat(botLip[km], inBot[km], inBot[kn], botLip[kn], cavCol);
      pushQuadFlat(inBot[km], inTop[km], inTop[kn], inBot[kn], cavCol);
      pushQuadFlat(inTop[km], topLip[km], topLip[kn], inTop[kn], cavCol);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(norm, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));

  // Anchor coordinates right around halfway down the capsule (eyeRow = R/2 = 8 -> v = 0.50!)
  const eyeRow = Math.round(R * 0.50);
  const eyeSocketL = grid[eyeRow][(frontK - 1 + S) % S];
  const eyeSocketR = grid[eyeRow][(frontK + 1) % S];
  const noseRow = rM >= 5 ? Math.round(R * 0.45) : Math.round(R * 0.42);
  const noseAnchor = grid[noseRow][frontK];

  // Collect exact lip & recessed mouth curves from k0..kRight for optional lip rims & dental-arch teeth
  const lipCurveTop = [];
  const lipCurveBot = [];
  const inCurveTop = [];
  const inCurveBot = [];
  for (let k = k0; k <= kRight; k++) {
    const km = k % S;
    lipCurveTop.push(topLip[km]);
    lipCurveBot.push(botLip[km]);
    inCurveTop.push(inTop[km]);
    inCurveBot.push(inBot[km]);
  }

  return {
    geo,
    H: topYMax,
    botPoleY: botPole[1],
    mouthCenter: [0, mMidY, mMidZ],
    mouthWidth: Math.abs(grid[rM][kRight % S][0] - grid[rM][k0 % S][0]),
    lipCurveTop,
    lipCurveBot,
    inCurveTop,
    inCurveBot,
    eyeY: (eyeSocketL[1] + eyeSocketR[1]) * 0.5,
    eyeX: Math.abs(eyeSocketR[0]),
    eyeZ: (eyeSocketL[2] + eyeSocketR[2]) * 0.5,
    noseY: noseAnchor[1],
    noseZ: noseAnchor[2],
  };
}

// Build a softer 4-point beveled 3D outer lip rim (avoids sharp pinched ridge) hugging a lip curve.
export function gableBuildLipRimGeo01(curve, yDir, thick = 0.012, outZ = 0.007) {
  const n = curve.length;
  const pos = [];
  const pushTri = (a, b, c) => pos.push(a[0], a[1], a[2], b[0], b[1], b[2], c[0], c[1], c[2]);

  const inner = [];
  const c1 = [];
  const c2 = [];
  const outer = [];
  for (let i = 0; i < n; i++) {
    const p = curve[i];
    const t = i / (n - 1);
    const w = Math.sin(t * Math.PI); // 0 at corners -> 1 at center
    inner.push([p[0], p[1], p[2] - 0.002 * w]);
    c1.push([p[0], p[1] + yDir * thick * 0.28 * w, p[2] + outZ * 0.92 * w]);
    c2.push([p[0], p[1] + yDir * thick * 0.68 * w, p[2] + outZ * 0.78 * w]);
    outer.push([p[0], p[1] + yDir * thick * w, p[2] - 0.001 * w]);
  }

  const strips = yDir > 0 ? [inner, c1, c2, outer] : [outer, c2, c1, inner];
  for (let s = 0; s < strips.length - 1; s++) {
    const A = strips[s];
    const B = strips[s + 1];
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

// Build a flat painted-on stylized lip polygon band flush with the face facets around the mouth.
export function gableBuildPaintedLipGeo01(curve, yDir, bandH = 0.013) {
  const n = curve.length;
  const pos = [];
  const pushTri = (a, b, c) => pos.push(a[0], a[1], a[2], b[0], b[1], b[2], c[0], c[1], c[2]);

  const inner = [];
  const outer = [];
  for (let i = 0; i < n; i++) {
    const p = curve[i];
    const t = i / (n - 1);
    const w = Math.sin(t * Math.PI);
    const zOff = 0.0025 + 0.001 * w; // tiny offset off face facets to prevent z-fighting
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

// Build a curved horseshoe dental-arch tooth ribbon:
// - Sweeps forward at front incisors, curves back toward molars on both sides
// - Subtle smile-arc bottom edge: front teeth sit slightly lower, curving gently up toward the sides
export function gableBuildToothArchGeo01(lipCurve, inCurve, isUpper, stripH = 0.014) {
  const n = lipCurve.length;
  const leftCorner = lipCurve[0];
  const rightCorner = lipCurve[n - 1];
  const midIdx = Math.floor(n / 2);
  const midLip = lipCurve[midIdx];
  const midIn = inCurve[midIdx];

  const halfW = Math.abs(rightCorner[0] - leftCorner[0]) * 0.43;
  const centerX = (leftCorner[0] + rightCorner[0]) * 0.5;
  const frontZ = midLip[2] + (midIn[2] - midLip[2]) * 0.22;
  const molarDropZ = Math.max(0.016, Math.abs(midLip[2] - midIn[2]) * 0.48);
  const baseY = midLip[1] + (midIn[1] - midLip[1]) * 0.14;
  const cornerY = (leftCorner[1] + rightCorner[1]) * 0.5;

  const segs = 6; // 7 stations across the dental arch (molars -> canines -> front incisors -> canines -> molars)
  const topF = [];
  const botF = [];
  const botB = [];
  const biteThick = 0.0055;

  for (let i = 0; i <= segs; i++) {
    const u = (i / segs) * 2 - 1; // -1 (left molar) -> 0 (front incisors) -> +1 (right molar)
    const u2 = u * u;
    // Horseshoe curve in XZ: forward at front incisors, curving inward/back toward molars
    const x = centerX + halfW * Math.sin(u * Math.PI * 0.48);
    const z = frontZ - molarDropZ * (u2 * 0.85 + Math.pow(Math.abs(u), 3) * 0.15);

    // Subtle smile-arc edge: front incisors slightly lower, curving subtly up toward side teeth
    const archY = baseY + (cornerY - baseY) * u2 * 0.55;
    const h = stripH * (0.48 + 0.52 * (1 - u2));

    if (isUpper) {
      topF.push([x, archY + 0.004, z]);
      botF.push([x, archY - h, z]);
      botB.push([x * 0.94, archY - h, z - biteThick]);
    } else {
      topF.push([x, archY + h, z]);
      botF.push([x, archY - 0.004, z]);
      botB.push([x * 0.94, archY + h, z - biteThick]);
    }
  }

  const pos = [];
  const pushTri = (a, b, c) => pos.push(a[0], a[1], a[2], b[0], b[1], b[2], c[0], c[1], c[2]);
  for (let i = 0; i < segs; i++) {
    // Front tooth face (+Z outward CCW: botF[i] -> botF[i+1] -> topF[i])
    pushTri(botF[i], botF[i + 1], topF[i]);
    pushTri(topF[i], botF[i + 1], topF[i + 1]);
    // Subtle biting edge underside (-Y outward for upper teeth) or top edge (+Y outward for lower teeth)
    if (isUpper) {
      pushTri(botB[i], botB[i + 1], botF[i]);
      pushTri(botF[i], botB[i + 1], botF[i + 1]);
    } else {
      pushTri(topF[i], topF[i + 1], botB[i]);
      pushTri(botB[i], topF[i + 1], botB[i + 1]);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.computeVertexNormals();
  return geo;
}

// Build a skull-hugging low-poly 3D eyebrow made of 4 tapering segments:
// - 'tapered': wider at inner nose bridge, subtle upward arch, tapering smoothly to an outer point
// - 'bushy': thicker faceted wedge hugging the same skull curve
export function gableBuildEyebrowGeo01(dir, style, opts = {}) {
  const isBushy = style === 'bushy';
  const span = opts.width || (isBushy ? 0.062 : 0.056);
  const innerH = opts.innerH || (isBushy ? 0.022 : 0.015);
  const outerH = opts.outerH || (isBushy ? 0.011 : 0.0025);
  const archPeak = opts.archPeak !== undefined ? opts.archPeak : (isBushy ? 0.006 : 0.013);
  const tilt = opts.tilt !== undefined ? opts.tilt : 0.0; // >0 raises outer end, <0 lowers inner/angry
  const depth = opts.depth || (isBushy ? 0.016 : 0.011);

  const segs = 4;
  const fTop = [];
  const fBot = [];
  const bTop = [];
  const bBot = [];

  for (let i = 0; i <= segs; i++) {
    const t = i / segs; // 0 = inner nose bridge, 1 = outer temple tip
    const x = dir * (-span * 0.45 + span * t);
    // Gentle upward arch peaking around t = 0.42, then curving down toward temple
    const arch = Math.sin(Math.pow(t, 0.82) * Math.PI);
    const cy = arch * archPeak + (t - 0.5) * span * tilt;
    // Taper from wider inner bridge to sharp/tapered outer edge
    const halfH = (innerH * (1 - t * t) + outerH * (t * t)) * 0.5;
    // Curve backward around skull brow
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
    pushQuad(fBot[i], fBot[i + 1], fTop[i + 1], fTop[i]); // front face
    pushQuad(fTop[i], fTop[i + 1], bTop[i + 1], bTop[i]); // top bevel
    pushQuad(bBot[i], bBot[i + 1], fBot[i + 1], fBot[i]); // bottom bevel
    pushQuad(bTop[i], bTop[i + 1], bBot[i + 1], bBot[i]); // back face
  }
  // Cap inner & outer ends
  pushQuad(bBot[0], fBot[0], fTop[0], bTop[0]);
  pushQuad(fBot[segs], bBot[segs], bTop[segs], fTop[segs]);

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.computeVertexNormals();
  return geo;
}

// Build a reversible low-poly flat-shaded neck & decolletage bust pedestal below a head:
// - 'average': balanced everyday neck + natural collarbone/shoulder slope
// - 'broad': athletic beefed-up nearly horizontal shoulders + broad upper chest
// - 'conan': thick football-player / Conan the Barbarian neck + bulging traps + wide horizontal deltoids
// - 'renfaire': slender graceful neck + scooped Renaissance-faire bodice neckline
// - 'plunge': slender graceful neck + deeper female plunging V-neckline decolletage
function gableBuildBustGeo01(style, skinHex, bodiceHex) {
  const S = 18;
  let rings;
  if (style === 'conan') {
    rings = [
      // [y, rx, rz, p, zOff, shoulderLift, chestFwd, collarBand]
      [0.05,  0.108, 0.098, 2.2, -0.005, 0.0,   0.0,   0],
      [-0.02, 0.118, 0.104, 2.2, -0.006, 0.010, 0.004, 0],
      [-0.08, 0.210, 0.122, 2.5, -0.003, 0.032, 0.018, 0], // heavy traps + horizontal deltoid shelf
      [-0.14, 0.278, 0.136, 2.7,  0.003, 0.014, 0.034, 0], // wide beefed-up horizontal shoulders + pecs
      [-0.27, 0.256, 0.130, 2.6,  0.000, 0.0,   0.026, 0],
    ];
  } else if (style === 'broad') {
    rings = [
      [0.05,  0.080, 0.076, 2.1, -0.006, 0.0,   0.0,   0],
      [-0.03, 0.086, 0.080, 2.1, -0.006, 0.006, 0.004, 0],
      [-0.08, 0.215, 0.108, 2.5, -0.002, 0.024, 0.010, 0], // crisp horizontal shoulder line
      [-0.14, 0.258, 0.118, 2.6,  0.002, 0.008, 0.020, 0], // squared-off horizontal deltoid cap
      [-0.27, 0.232, 0.112, 2.4,  0.000, 0.0,   0.014, 0],
    ];
  } else if (style === 'plunge') {
    rings = [
      [0.06,  0.050, 0.050, 2.0, -0.008, 0.0,   0.0,   0], // slender neck
      [-0.03, 0.054, 0.054, 2.0, -0.008, 0.0,   0.0,   0],
      [-0.09, 0.134, 0.084, 2.1, -0.004, 0.0,   0.006, 1], // upper clavicle
      [-0.15, 0.186, 0.102, 2.2,  0.004, 0.0,   0.020, 2], // mid-plunge V
      [-0.21, 0.182, 0.108, 2.2,  0.008, 0.0,   0.036, 3], // deep V decolletage
      [-0.28, 0.172, 0.104, 2.2,  0.006, 0.0,   0.030, 4], // lower bodice
    ];
  } else if (style === 'renfaire') {
    rings = [
      [0.06,  0.052, 0.052, 2.0, -0.008, 0.0,   0.0,   0],
      [-0.03, 0.056, 0.055, 2.0, -0.008, 0.0,   0.0,   0],
      [-0.09, 0.128, 0.082, 2.1, -0.004, 0.0,   0.006, 0],
      [-0.16, 0.186, 0.102, 2.2,  0.004, 0.0,   0.022, 1], // scooped neckline
      [-0.27, 0.176, 0.106, 2.2,  0.008, 0.0,   0.036, 2], // bodice bust contour
    ];
  } else {
    // 'average'
    rings = [
      [0.05,  0.068, 0.066, 2.1, -0.006, 0.0,   0.0,   0],
      [-0.03, 0.073, 0.070, 2.1, -0.006, 0.0,   0.0,   0],
      [-0.09, 0.146, 0.092, 2.2, -0.004, 0.006, 0.006, 0],
      [-0.17, 0.198, 0.108, 2.3,  0.000, 0.0,   0.012, 0],
      [-0.27, 0.188, 0.104, 2.3,  0.000, 0.0,   0.010, 0],
    ];
  }

  const isFem = style === 'renfaire' || style === 'plunge';
  const sampled = rings.map(([y, rx, rz, p, zOff, shoulderLift, chestFwd]) => {
    const exp = 2 / p;
    const pts = new Array(S);
    for (let k = 0; k < S; k++) {
      const a = (k / S) * Math.PI * 2;
      const ca = Math.cos(a);
      const sa = Math.sin(a);
      const sx = Math.sign(ca) * Math.pow(Math.abs(ca), exp);
      const sz = Math.sign(sa) * Math.pow(Math.abs(sa), exp);
      const frontMask = Math.max(0, sa);
      const sideMask = Math.abs(ca);
      let py = y + shoulderLift * sideMask * sideMask;
      let pz = zOff + sz * rz + chestFwd * frontMask * frontMask;
      if (isFem && chestFwd > 0.015 && frontMask > 0.35) {
        // Subtle sculpted dual-curve bust contour on front of bodice
        const twin = Math.pow(Math.sin(Math.abs(ca) * Math.PI), 1.4);
        pz += (style === 'plunge' ? 0.018 : 0.014) * twin * frontMask;
      }
      pts[k] = [sx * rx, py, pz];
    }
    return pts;
  });

  const skinCol = new THREE.Color(skinHex);
  const bodiceCol = new THREE.Color(bodiceHex || new THREE.Color(skinHex).multiplyScalar(0.52).getStyle());
  const trimCol = new THREE.Color('#f8fafc');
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
    const cBand = rings[ri + 1][7];
    for (let k = 0; k < S; k++) {
      const kn = (k + 1) % S;
      const a = ((k + 0.5) / S) * Math.PI * 2;
      const frontCos = Math.sin(a); // +1 at +Z front
      let faceCol = skinCol;
      if (style === 'renfaire') {
        // Scooped Renaissance-faire neckline: dips open in front (+Z), wraps higher over shoulders/back
        if (cBand === 2) {
          faceCol = bodiceCol;
        } else if (cBand === 1 && frontCos < 0.45) {
          faceCol = frontCos > 0.15 ? trimCol : bodiceCol;
        }
      } else if (style === 'plunge') {
        // Deep female plunging V-neckline: narrows progressively down front center (+Z)
        if (cBand === 4) {
          faceCol = bodiceCol;
        } else if (cBand === 3) {
          // Deep V tip stays skin only right at center (frontCos > 0.90)
          faceCol = frontCos > 0.90 ? skinCol : (frontCos > 0.72 ? trimCol : bodiceCol);
        } else if (cBand === 2) {
          // Mid-chest V opening (frontCos > 0.65)
          faceCol = frontCos > 0.65 ? skinCol : (frontCos > 0.42 ? trimCol : bodiceCol);
        } else if (cBand === 1 && frontCos < 0.10) {
          // Back/shoulder straps start high
          faceCol = bodiceCol;
        }
      }
      // Outward-facing CCW winding (r0 is higher Y, r1 is lower Y, k->kn increases angle toward +Z)
      pushTriFlat(r0[k], r0[kn], r1[k], faceCol);
      pushTriFlat(r1[k], r0[kn], r1[kn], faceCol);
    }
  }

  // Cap top (+Y outward, hidden inside head) and bottom (-Y outward pedestal cut)
  const topR = sampled[0];
  const botR = sampled[sampled.length - 1];
  const topC = [0, rings[0][0], rings[0][4]];
  const botC = [0, rings[rings.length - 1][0], rings[rings.length - 1][4]];
  const botCol = isFem ? bodiceCol : skinCol;
  for (let k = 0; k < S; k++) {
    const kn = (k + 1) % S;
    pushTriFlat(topC, topR[kn], topR[k], skinCol);
    pushTriFlat(botC, botR[k], botR[kn], botCol);
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(norm, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  return geo;
}

// Build a bare flat-shaded modified-capsule head with pointed-corner front-carved 3D mouth.
function gableCreateHead01(spec, disposables, bustList) {
  const trackGeo = (g) => { disposables.geometries.push(g); return g; };
  const trackMat = (m) => { disposables.materials.push(m); return m; };
  const makeMat = (color, roughness = 0.65, metalness = 0.02, flatShading = false) =>
    trackMat(new THREE.MeshStandardMaterial({ color, roughness, metalness, flatShading }));

  const group = new THREE.Group();
  const headMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      vertexColors: true,
      roughness: spec.roughness !== undefined ? spec.roughness : 0.68,
      metalness: spec.metalness || 0.02,
    })
  );
  const foamMat = makeMat(spec.color, spec.roughness !== undefined ? spec.roughness : 0.68, spec.metalness || 0.02, true);
  const whiteMat = makeMat('#f8fafc', 0.35, 0.02);
  const toothMat = makeMat('#f8fafc', 0.42, 0.0, true);
  const darkMat = makeMat('#111827', 0.32, 0.05);
  const tongueMat = makeMat('#f472b6', 0.65, 0.0);

  const built = gableBuildCarvedHeadGeo01(spec);
  trackGeo(built.geo);
  group.add(new THREE.Mesh(built.geo, headMat));

  // Optional lip style: 'painted' (flat face-hugging band) or 'sculpted' (softer 4-point beveled 3D rim)
  const lipStyle = spec.lipStyle || (spec.lipRim ? 'sculpted' : 'none');
  if (lipStyle !== 'none') {
    const lipCol = spec.lipColor
      ? spec.lipColor
      : new THREE.Color(spec.color).multiplyScalar(0.82).getStyle();
    const lipMat = makeMat(lipCol, 0.56, 0.02, true);
    if (lipStyle === 'painted') {
      const bandH = typeof spec.lipRim === 'number' ? spec.lipRim : 0.013;
      const upGeo = trackGeo(gableBuildPaintedLipGeo01(built.lipCurveTop, 1, bandH));
      const loGeo = trackGeo(gableBuildPaintedLipGeo01(built.lipCurveBot, -1, bandH * 1.15));
      group.add(new THREE.Mesh(upGeo, lipMat));
      group.add(new THREE.Mesh(loGeo, lipMat));
    } else {
      const thick = typeof spec.lipRim === 'number' ? spec.lipRim : 0.012;
      const upGeo = trackGeo(gableBuildLipRimGeo01(built.lipCurveTop, 1, thick, 0.007));
      const loGeo = trackGeo(gableBuildLipRimGeo01(built.lipCurveBot, -1, thick * 1.15, 0.008));
      group.add(new THREE.Mesh(upGeo, lipMat));
      group.add(new THREE.Mesh(loGeo, lipMat));
    }
  }

  // Optional curved horseshoe dental-arch teeth ('upper' or 'both')
  if (spec.teeth) {
    const upToothGeo = trackGeo(gableBuildToothArchGeo01(built.lipCurveTop, built.inCurveTop, true, 0.014));
    group.add(new THREE.Mesh(upToothGeo, toothMat));
    if (spec.teeth === 'both') {
      const loToothGeo = trackGeo(gableBuildToothArchGeo01(built.lipCurveBot, built.inCurveBot, false, 0.010));
      group.add(new THREE.Mesh(loToothGeo, toothMat));
    }
  }

  if (spec.tongue) {
    const tGeo = trackGeo(new THREE.SphereGeometry(built.mouthWidth * 0.22, 10, 8));
    const tMesh = new THREE.Mesh(tGeo, tongueMat);
    tMesh.scale.set(1.0, 0.32, 0.78);
    tMesh.position.set(built.mouthCenter[0], built.mouthCenter[1] - 0.008, built.mouthCenter[2] + 0.004);
    group.add(tMesh);
  }

  const eyeY = built.eyeY + (spec.eyeYOff || 0);
  const eyeX = spec.eyeX !== undefined ? spec.eyeX : built.eyeX * 1.05;
  const eyeZ = built.eyeZ + (spec.eyeZOff || 0.006);
  const eyeStyle = spec.eyeStyle || 'bead';

  if (eyeStyle === 'bead') {
    const bGeo = trackGeo(new THREE.SphereGeometry(spec.eyeR || 0.023, 10, 8));
    for (const dir of [-1, 1]) {
      const b = new THREE.Mesh(bGeo, darkMat);
      b.scale.set(1.0, 1.18, 0.68);
      b.position.set(dir * eyeX, eyeY, eyeZ);
      group.add(b);
    }
  } else if (eyeStyle === 'slit') {
    const sGeo = trackGeo(new THREE.BoxGeometry(0.044, 0.013, 0.018));
    for (const dir of [-1, 1]) {
      const s = new THREE.Mesh(sGeo, darkMat);
      s.position.set(dir * eyeX, eyeY, eyeZ);
      group.add(s);
    }
  } else if (eyeStyle === 'glassesOnly') {
    const rimMat = makeMat('#1f2937', 0.35, 0.35);
    const rimGeo = trackGeo(new THREE.TorusGeometry(0.046, 0.01, 8, 18));
    for (const dir of [-1, 1]) {
      const rim = new THREE.Mesh(rimGeo, rimMat);
      rim.position.set(dir * 0.06, eyeY, eyeZ + 0.02);
      group.add(rim);
    }
    const brGeo = trackGeo(new THREE.BoxGeometry(0.028, 0.012, 0.012));
    const br = new THREE.Mesh(brGeo, rimMat);
    br.position.set(0, eyeY + 0.004, eyeZ + 0.024);
    group.add(br);
  } else {
    const eR = spec.eyeR || 0.034;
    const wGeo = trackGeo(new THREE.SphereGeometry(eR, 12, 10));
    const pGeo = trackGeo(new THREE.SphereGeometry(eR * 0.46, 10, 8));
    const lidGeo = spec.lids
      ? trackGeo(new THREE.SphereGeometry(eR * 1.07, 12, 8, 0, Math.PI * 2, 0, Math.PI * spec.lids))
      : null;

    for (const dir of [-1, 1]) {
      const ew = new THREE.Mesh(wGeo, whiteMat);
      ew.scale.set(1.0, 1.05, 0.78);
      ew.position.set(dir * eyeX, eyeY, eyeZ);
      group.add(ew);

      const ep = new THREE.Mesh(pGeo, darkMat);
      ep.scale.set(1.0, 1.0, 0.65);
      ep.position.set(dir * (eyeX * 0.96), eyeY - (spec.lids ? eR * 0.14 : 0), eyeZ + eR * 0.68);
      group.add(ep);

      if (lidGeo) {
        const lid = new THREE.Mesh(lidGeo, foamMat);
        lid.scale.set(1.0, 1.05, 0.82);
        lid.rotation.x = 0.15;
        lid.position.set(dir * eyeX, eyeY, eyeZ);
        group.add(lid);
      }
    }
  }

  // Two parameterized skull-hugging eyebrow types: 'tapered' (4-quad sculpted arch) and 'bushy' (faceted wedge)
  if (spec.brows) {
    const browMat = makeMat(spec.browColor || '#1f2937', 0.72, 0.02, true);
    const style = typeof spec.brows === 'string' ? spec.brows : 'tapered';
    const opts = spec.browOpts || {};
    const baseY = eyeY + (spec.eyeR || 0.028) + (opts.yOff !== undefined ? opts.yOff : 0.022);
    for (const dir of [-1, 1]) {
      const bGeo = trackGeo(gableBuildEyebrowGeo01(dir, style, opts));
      const br = new THREE.Mesh(bGeo, browMat);
      br.position.set(dir * eyeX, baseY, eyeZ + 0.012);
      group.add(br);
    }
  }

  if (spec.nose) {
    const nMat = spec.noseColor ? makeMat(spec.noseColor, 0.65, 0.02, true) : foamMat;
    if (spec.nose === 'oval') {
      const nGeo = trackGeo(new THREE.SphereGeometry(0.036, 10, 8));
      const n = new THREE.Mesh(nGeo, nMat);
      n.scale.set(1.1, 0.74, 0.88);
      n.position.set(0, built.noseY, built.noseZ + 0.012);
      group.add(n);
    } else if (spec.nose === 'sculpted') {
      const [sx, sy, sz] = spec.noseScale || [1.0, 1.0, 1.0];
      const nGeo = trackGeo(gableBuildSculptedNoseGeo01(sx, sy, sz));
      const n = new THREE.Mesh(nGeo, nMat);
      n.position.set(0, built.noseY - 0.018 * sy, built.noseZ + 0.002);
      group.add(n);
    }
  }

  // Optional reversible neck & decolletage bust pedestal (tracked separately for instant HUD toggle)
  if (spec.neckStyle) {
    const bustGeo = trackGeo(gableBuildBustGeo01(spec.neckStyle, spec.color, spec.bodiceColor));
    const bustMesh = new THREE.Mesh(bustGeo, headMat);
    bustMesh.position.set(0, built.botPoleY + 0.01, -0.008);
    group.add(bustMesh);
    if (bustList) bustList.push(bustMesh);
  }

  return group;
}

// 20 flat-shaded modified-capsule head studies:
// Mix of flatTop Clash-style crowns, tapered/bushy skull-hugging eyebrows, painted vs sculpted lips,
// curved dental-arch teeth, and reversible average/conan/renfaire neck-decolletage busts.
const GABLE_HEADS_01 = [
  // Back Row (#1-#10)
  {
    name: 'Red — Clean Capsule (Tapered Brows, Broad Shoulders)',
    color: '#dc2626',
    height: 0.42, rx: 0.156, rz: 0.152, p: 2.0, chinDrop: 0.025, craniumBack: 0.015,
    mouthRow: 5, mouthStrips: 4, topArch: 0.0, botDrop: 0.034, mouthDepth: 0.048,
    eyeStyle: 'bead', brows: 'tapered', browOpts: { archPeak: 0.010, tilt: 0.05 },
    neckStyle: 'broad',
  },
  {
    name: 'Orange — Wide Oval (Dental Arch Teeth, Tapered Raised)',
    color: '#ea580c',
    height: 0.37, rx: 0.20, rz: 0.162, p: 2.0, capBot: 0.34, capTop: 0.34, chinDrop: 0.015, cheekBone: 0.02,
    mouthRow: 5, mouthStrips: 6, topArch: 0.0, botDrop: 0.056, mouthDepth: 0.068, teeth: 'upper', tongue: true,
    eyeStyle: 'muppet', eyeR: 0.034, brows: 'tapered', browOpts: { archPeak: 0.016, yOff: 0.030 },
    nose: 'oval', noseColor: '#f97316',
    neckStyle: 'average',
  },
  {
    name: 'Yellow — Flat-Top Big Smile (Teeth + Bushy Brows, Broad Shoulders)',
    color: '#eab308',
    height: 0.43, rx: 0.178, rz: 0.165, p: 2.2, flatTop: 0.72, chinDrop: 0.03,
    mouthRow: 4, mouthStrips: 6, topArch: 0.004, botDrop: 0.066, mouthDepth: 0.078, teeth: 'upper', tongue: true,
    eyeStyle: 'muppet', eyeR: 0.036, brows: 'bushy', browOpts: { archPeak: 0.008, tilt: 0.08 },
    neckStyle: 'broad',
  },
  {
    name: 'Lime — Sloped-Skull Human (Painted Lips, Tapered Brows)',
    color: '#84cc16',
    height: 0.44, rx: 0.162, rz: 0.156, p: 2.0, chinDrop: 0.055, craniumBack: 0.035, chinTaper: -0.14, jawFwd: 0.022,
    mouthRow: 5, mouthStrips: 4, topArch: 0.0, botDrop: 0.034, mouthDepth: 0.048, lipStyle: 'painted', lipRim: 0.013,
    eyeStyle: 'muppet', eyeR: 0.031, brows: 'tapered', browOpts: { archPeak: 0.014, innerH: 0.013 },
    nose: 'sculpted', noseScale: [0.95, 1.0, 1.0],
    neckStyle: 'average',
  },
  {
    name: 'Green — Pear Melon (Glasses, Average Bust)',
    color: '#16a34a',
    height: 0.42, rx: 0.188, rz: 0.175, p: 2.0, botScale: 1.08, topScale: 0.82, chinDrop: 0.02,
    mouthRow: 5, mouthStrips: 4, topArch: 0.006, botDrop: 0.026, mouthDepth: 0.042,
    eyeStyle: 'glassesOnly',
    neckStyle: 'average',
  },
  {
    name: 'Teal — Flat-Top Squircle (Painted Lips + Teeth, RenFaire Bust)',
    color: '#0d9488',
    height: 0.42, rx: 0.164, rz: 0.154, p: 3.0, flatTop: 0.68, chinDrop: 0.035, cheekBone: 0.026, templePinch: 0.022,
    mouthRow: 5, mouthStrips: 4, topArch: 0.0, botDrop: 0.038, mouthDepth: 0.05,
    lipStyle: 'painted', lipRim: 0.014, lipColor: '#0f766e', teeth: 'upper',
    eyeStyle: 'bead', brows: 'tapered', browOpts: { archPeak: 0.015, innerH: 0.012, outerH: 0.002 },
    neckStyle: 'renfaire', bodiceColor: '#115e59',
  },
  {
    name: 'Cyan — High-Cheekbone (Teeth + Tapered Brows, RenFaire Bust)',
    color: '#06b6d4',
    height: 0.40, rx: 0.172, rz: 0.158, p: 2.1, botScale: 0.88, topScale: 1.04, chinDrop: 0.042, cheekBone: 0.028,
    mouthRow: 5, mouthStrips: 4, topArch: 0.0, botDrop: 0.044, mouthDepth: 0.056, teeth: 'upper', tongue: true,
    eyeStyle: 'muppet', eyeR: 0.033, brows: 'tapered', browOpts: { archPeak: 0.015, tilt: 0.06 },
    nose: 'sculpted', noseScale: [0.8, 0.85, 0.85],
    neckStyle: 'renfaire', bodiceColor: '#155e75',
  },
  {
    name: 'Sky Blue — Tall Narrow Cranium (Soft Sculpted Lips, Broad Shoulders)',
    color: '#38bdf8',
    height: 0.48, rx: 0.142, rz: 0.146, p: 2.0, chinDrop: 0.045, craniumBack: 0.032,
    mouthRow: 4, mouthStrips: 4, topArch: 0.008, botDrop: 0.028, mouthDepth: 0.044, lipStyle: 'sculpted', lipRim: 0.010,
    eyeStyle: 'muppet', eyeR: 0.03, lids: 0.4, brows: 'tapered', browOpts: { archPeak: 0.014, yOff: 0.028 },
    neckStyle: 'broad',
  },
  {
    name: 'Royal Blue — Flat-Top Heroic Grin (Teeth + Bushy Brows, Conan Bust)',
    color: '#2563eb',
    height: 0.43, rx: 0.184, rz: 0.166, p: 2.4, flatTop: 0.78, chinDrop: 0.035, browShelf: 0.022, jawFwd: 0.026,
    mouthRow: 5, mouthStrips: 6, topArch: 0.0, botDrop: 0.058, mouthDepth: 0.072, teeth: 'upper', tongue: true,
    eyeStyle: 'bead', eyeR: 0.026, brows: 'bushy', browOpts: { archPeak: 0.007, tilt: 0.10 },
    neckStyle: 'conan',
  },
  {
    name: 'Indigo — Heavy-Brow Square Jaw (Conan Bust, Bushy Angled)',
    color: '#4f46e5',
    height: 0.44, rx: 0.162, rz: 0.156, p: 3.1, flatTop: 0.62, chinDrop: 0.05, craniumBack: 0.028, chinTaper: 0.12, jawFwd: 0.028,
    browShelf: 0.028, socketDepth: 0.026,
    mouthRow: 4, mouthStrips: 4, topArch: 0.012, botDrop: 0.024, mouthDepth: 0.042, lipStyle: 'sculpted', lipRim: 0.011,
    eyeStyle: 'muppet', eyeR: 0.03, lids: 0.45, brows: 'bushy', browOpts: { archPeak: 0.004, tilt: -0.22 },
    nose: 'sculpted', noseScale: [1.05, 1.15, 1.1],
    neckStyle: 'conan',
  },

  // Front Row (#11-#20)
  {
    name: 'Purple — Flat-Top Feminine Heart Chin (Painted Lips, Plunge Bust)',
    color: '#9333ea',
    height: 0.43, rx: 0.166, rz: 0.154, p: 2.0, flatTop: 0.70, botScale: 0.80, topScale: 1.05, chinTaper: -0.20,
    chinDrop: 0.046, cheekBone: 0.024,
    mouthRow: 5, mouthStrips: 4, topArch: 0.0, botDrop: 0.034, mouthDepth: 0.046,
    lipStyle: 'painted', lipRim: 0.014, lipColor: '#be185d',
    eyeStyle: 'muppet', eyeR: 0.033, brows: 'tapered', browOpts: { archPeak: 0.017, innerH: 0.012, outerH: 0.002 },
    nose: 'sculpted', noseScale: [0.80, 0.86, 0.86],
    neckStyle: 'plunge', bodiceColor: '#581c87',
  },
  {
    name: 'Magenta — Open Smile (Teeth + Soft Sculpted Lips, Plunge Bust)',
    color: '#d946ef',
    height: 0.41, rx: 0.168, rz: 0.158, p: 2.0, chinDrop: 0.032,
    mouthRow: 5, mouthStrips: 4, topArch: 0.004, botDrop: 0.048, mouthDepth: 0.06,
    lipStyle: 'sculpted', lipRim: 0.012, lipColor: '#9d174d', teeth: 'upper',
    eyeStyle: 'muppet', eyeR: 0.035, brows: 'tapered', browOpts: { archPeak: 0.016, innerH: 0.013 },
    neckStyle: 'plunge', bodiceColor: '#86198f',
  },
  {
    name: 'Pink — Cute Compact Cushion (Painted Lips, RenFaire Bust)',
    color: '#f472b6',
    height: 0.35, rx: 0.188, rz: 0.164, p: 2.3, flatTop: 0.58, chinDrop: 0.018, cheekBone: 0.02,
    mouthRow: 5, mouthStrips: 4, topArch: 0.0, botDrop: 0.036, mouthDepth: 0.048,
    lipStyle: 'painted', lipRim: 0.012, lipColor: '#db2777',
    eyeStyle: 'bead', brows: 'tapered', browOpts: { archPeak: 0.013, innerH: 0.011 },
    neckStyle: 'renfaire', bodiceColor: '#be185d',
  },
  {
    name: 'Coral — Steep Skull Slope (Painted Lips + Teeth, Plunge Bust)',
    color: '#fb7185',
    height: 0.43, rx: 0.164, rz: 0.158, p: 2.1, chinDrop: 0.062, craniumBack: 0.042, cheekBone: 0.026, templePinch: 0.024,
    mouthRow: 5, mouthStrips: 4, topArch: 0.004, botDrop: 0.038, mouthDepth: 0.05,
    lipStyle: 'painted', lipRim: 0.013, lipColor: '#be123c', teeth: 'upper',
    eyeStyle: 'muppet', eyeR: 0.031, brows: 'tapered', browOpts: { archPeak: 0.016, innerH: 0.012 },
    nose: 'sculpted', noseScale: [0.95, 0.92, 0.95],
    neckStyle: 'plunge', bodiceColor: '#9f1239',
  },
  {
    name: 'Brown — Flat-Top Clash Barbarian (Teeth + Bushy, Conan Bust)',
    color: '#92400e',
    height: 0.44, rx: 0.172, rz: 0.160, p: 3.6, flatTop: 0.82, chinDrop: 0.045, jawFwd: 0.028, browShelf: 0.026, socketDepth: 0.024,
    mouthRow: 4, mouthStrips: 4, topArch: 0.006, botDrop: 0.040, mouthDepth: 0.054, teeth: 'upper',
    eyeStyle: 'bead', eyeR: 0.025, brows: 'bushy', browColor: '#451a03', browOpts: { archPeak: 0.005, tilt: -0.18, innerH: 0.024 },
    nose: 'sculpted', noseScale: [1.05, 1.05, 1.05],
    neckStyle: 'conan',
  },
  {
    name: 'Tan — Soft Pear + Oval Nose (Tapered Brows, Average Bust)',
    color: '#d6b37c',
    height: 0.43, rx: 0.18, rz: 0.17, p: 2.0, botScale: 1.08, topScale: 0.82, chinDrop: 0.03, craniumBack: 0.025,
    mouthRow: 5, mouthStrips: 4, topArch: 0.0, botDrop: 0.034, mouthDepth: 0.046,
    eyeStyle: 'muppet', eyeR: 0.031, lids: 0.34, brows: 'tapered', browColor: '#78350f', browOpts: { archPeak: 0.011, tilt: 0.04 },
    nose: 'oval',
    neckStyle: 'average',
  },
  {
    name: 'Gold — Sharp Stylized Wedge (Sculpted Lips, Broad Shoulders)',
    color: '#ca8a04',
    height: 0.42, rx: 0.172, rz: 0.158, p: 2.5, botScale: 0.78, topScale: 1.08, chinTaper: -0.18,
    chinDrop: 0.052, craniumBack: 0.03, templePinch: 0.02,
    mouthRow: 4, mouthStrips: 4, topArch: 0.0, botDrop: 0.03, mouthDepth: 0.044, lipStyle: 'sculpted', lipRim: 0.011,
    eyeStyle: 'bead', brows: 'tapered', browColor: '#713f12', browOpts: { archPeak: 0.013, tilt: 0.12 },
    neckStyle: 'broad',
  },
  {
    name: 'Silver — Low-Poly 12-Strip Flat-Top Toy',
    color: '#94a3b8',
    height: 0.43, rx: 0.162, rz: 0.16, p: 2.2, segments: 12, flatTop: 0.75, roughness: 0.38, metalness: 0.28,
    chinDrop: 0.035, craniumBack: 0.022, socketDepth: 0.014,
    mouthRow: 5, mouthStrips: 2, topArch: 0.0, botDrop: 0.034, mouthDepth: 0.048,
    eyeStyle: 'slit',
    neckStyle: 'average',
  },
  {
    name: 'White — Minimalist Sculpted Egg (Average Bust)',
    color: '#f8fafc',
    height: 0.44, rx: 0.154, rz: 0.15, p: 2.0, chinDrop: 0.042, craniumBack: 0.028, chinTaper: -0.10,
    mouthRow: 5, mouthStrips: 4, topArch: 0.0, botDrop: 0.026, mouthDepth: 0.04,
    eyeStyle: 'bead', eyeR: 0.021,
    neckStyle: 'average',
  },
  {
    name: 'Charcoal — Deep Jaw (Teeth Both + Bushy Brows, Conan Bust)',
    color: '#334155',
    height: 0.44, rx: 0.17, rz: 0.16, p: 2.8, chinDrop: 0.055, craniumBack: 0.032, chinTaper: 0.10, jawFwd: 0.026,
    browShelf: 0.024, socketDepth: 0.024,
    mouthRow: 4, mouthStrips: 6, topArch: 0.014, botDrop: 0.050, mouthDepth: 0.066, teeth: 'both',
    eyeStyle: 'muppet', eyeR: 0.034, lids: 0.48, brows: 'bushy', browOpts: { archPeak: 0.005, tilt: -0.18, innerH: 0.023 },
    nose: 'sculpted', noseScale: [1.0, 1.05, 1.08],
    neckStyle: 'conan',
  },
];


export class GableGen01 {
  constructor(scene, disposables, shadowGeo, shadowMat, rowZ = [-1.5, -0.5]) {
    this.busts = [];
    const spacingX = 0.72;

    for (let i = 0; i < GABLE_SHOES_01.length; i++) {
      const row = Math.floor(i / 10);
      const col = i % 10;
      const shoe = gableCreateShoe01(GABLE_SHOES_01[i], disposables);
      shoe.scale.setScalar(1.15);
      shoe.rotation.y = 0.45;
      shoe.position.set((col - 4.5) * spacingX, 0, rowZ[row]);

      const sBlob = new THREE.Mesh(shadowGeo, shadowMat);
      sBlob.rotation.x = -Math.PI / 2;
      sBlob.scale.set(0.48, 0.74, 1.0);
      sBlob.position.set(0, 0.004, 0.04);
      shoe.add(sBlob);

      scene.add(shoe);
    }

    for (let i = 0; i < GABLE_HEADS_01.length; i++) {
      const row = Math.floor(i / 10);
      const col = i % 10;
      const head = gableCreateHead01(GABLE_HEADS_01[i], disposables, this.busts);
      head.scale.setScalar(1.1);
      head.rotation.y = 0.24;
      head.position.set((col - 4.5) * spacingX, 1.12, rowZ[row]);
      scene.add(head);
    }
  }

  setBustsVisible(visible) {
    for (const b of this.busts) b.visible = visible;
  }
}
