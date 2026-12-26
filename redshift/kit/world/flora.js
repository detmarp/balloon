// ============================================================================
// Redshift World Kit — Ground Cover (Tall Grass, Flowers, Mushrooms, Turf, Marsh, Fern)
// ============================================================================
// All props are authored in meters, base at y = 0 (+Y up), Clash-scale chunky low-poly,
// returning a single merged vertex-colored BufferGeometry ready for InstancedMesh.
import * as THREE from '../../../vendor/three/three.module.min.js';
import { redshiftBuildLoftGeo, redshiftMergeColoredGeos, redshiftMat4 } from '../../geom.js';

export const WORLD_BIOME_PALETTES = {
  summer: {
    grass: '#4d9a38',
    grassTip: '#7bc950',
    foliage: '#3d8b37',
    foliageHi: '#62b644',
    foliageLo: '#2b6a2c',
    bark: '#6b4226',
    barkDark: '#4a2c18',
    snow: null,
  },
  spring: {
    grass: '#65b840',
    grassTip: '#a3e635',
    foliage: '#5eb83c',
    foliageHi: '#8ce052',
    foliageLo: '#3e8e2e',
    bark: '#784c2e',
    barkDark: '#52321d',
    snow: null,
  },
  autumn: {
    grass: '#a38232',
    grassTip: '#d4a33b',
    foliage: '#d97706',
    foliageHi: '#f59e0b',
    foliageLo: '#b91c1c',
    bark: '#5c3a21',
    barkDark: '#3f2614',
    snow: null,
  },
  snow: {
    grass: '#647f6e',
    grassTip: '#cbd5e1',
    foliage: '#2f634f',
    foliageHi: '#e2e8f0',
    foliageLo: '#1e4538',
    bark: '#573b26',
    barkDark: '#3b2718',
    snow: '#f1f5f9',
  },
};

export function worldGetPalette(biome = 'summer', overrides = {}) {
  return { ...(WORLD_BIOME_PALETTES[biome] || WORLD_BIOME_PALETTES.summer), ...overrides };
}

// Helper: single curved chunky 3-segment grass blade (6 tris)
function worldBuildBladeGeo(height, width, lean) {
  const w0 = width * 0.5;
  const w1 = width * 0.38;
  const w2 = width * 0.18;
  const pos = [
    // Segment 1 (base -> mid1)
    -w0, 0, 0,   w0, 0, 0,   w1, height * 0.42, lean * 0.25,
    -w0, 0, 0,   w1, height * 0.42, lean * 0.25,  -w1, height * 0.42, lean * 0.25,
    // Segment 2 (mid1 -> mid2)
    -w1, height * 0.42, lean * 0.25,   w1, height * 0.42, lean * 0.25,   w2, height * 0.78, lean * 0.68,
    -w1, height * 0.42, lean * 0.25,   w2, height * 0.78, lean * 0.68,  -w2, height * 0.78, lean * 0.68,
    // Tip triangle
    -w2, height * 0.78, lean * 0.68,   w2, height * 0.78, lean * 0.68,   0, height, lean,
  ];
  // Backside so blades read cleanly from every orbit angle
  const back = [];
  for (let i = 0; i < pos.length; i += 9) {
    back.push(pos[i], pos[i + 1], pos[i + 2], pos[i + 6], pos[i + 7], pos[i + 8], pos[i + 3], pos[i + 4], pos[i + 5]);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute([...pos, ...back], 3));
  geo.computeVertexNormals();
  return geo;
}

// 1. Tall Grass Clump (~60 tris, Clash chunky blades)
export function worldBuildTallGrassGeo(opts = {}) {
  const pal = worldGetPalette(opts.biome, opts.palette);
  const entries = [];
  const specs = [
    { x:  0.00, z:  0.00, h: 0.44, w: 0.09, lean: 0.14, rot: 0.2,  col: pal.grassTip },
    { x: -0.10, z:  0.06, h: 0.38, w: 0.08, lean: 0.15, rot: 1.3,  col: pal.grass },
    { x:  0.11, z:  0.05, h: 0.36, w: 0.08, lean: 0.14, rot: 2.5,  col: pal.grass },
    { x:  0.04, z: -0.10, h: 0.40, w: 0.08, lean: 0.16, rot: 3.8,  col: pal.grassTip },
    { x: -0.09, z: -0.08, h: 0.33, w: 0.08, lean: 0.13, rot: 5.0,  col: pal.grass },
    { x:  0.14, z: -0.06, h: 0.30, w: 0.07, lean: 0.12, rot: 0.9,  col: pal.grassTip },
  ];
  for (const b of specs) {
    entries.push({
      geo: worldBuildBladeGeo(b.h, b.w, b.lean),
      color: b.col,
      matrix: redshiftMat4(b.x, 0, b.z, 0, b.rot, 0),
    });
  }
  return redshiftMergeColoredGeos(entries);
}

// 2. Flower Patch (low leaf tuft + 3 chunky stylized blossoms)
export function worldBuildFlowersGeo(opts = {}) {
  const pal = worldGetPalette(opts.biome, opts.palette);
  const flowerColors = opts.flowerColors || ['#f43f5e', '#facc15', '#c084fc'];
  const entries = [];

  // Low flat leaf rosette
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2 + 0.3;
    entries.push({
      geo: worldBuildBladeGeo(0.18, 0.08, 0.13),
      color: pal.grass,
      matrix: redshiftMat4(Math.cos(a) * 0.06, 0, Math.sin(a) * 0.06, 0, a, 0),
    });
  }

  // 3 chunky stems + faceted blossoms + bright center
  const stems = [
    { x: -0.10, z:  0.06, h: 0.28, r: 0.078, col: flowerColors[0] },
    { x:  0.11, z:  0.03, h: 0.24, r: 0.068, col: flowerColors[1] },
    { x: -0.01, z: -0.10, h: 0.32, r: 0.082, col: flowerColors[2] },
  ];
  for (const s of stems) {
    entries.push({
      geo: new THREE.CylinderGeometry(0.014, 0.018, s.h, 5),
      color: pal.grass,
      matrix: redshiftMat4(s.x, s.h * 0.5, s.z),
    });
    // Chunky 5-sided blossom head
    entries.push({
      geo: new THREE.CylinderGeometry(s.r, s.r * 0.45, 0.055, 5),
      color: s.col,
      matrix: redshiftMat4(s.x, s.h + 0.015, s.z, 0.12, s.x * 10, 0),
    });
    entries.push({
      geo: new THREE.OctahedronGeometry(s.r * 0.36, 0),
      color: '#fef08a',
      matrix: redshiftMat4(s.x, s.h + 0.045, s.z),
    });
  }
  return redshiftMergeColoredGeos(entries);
}

// 3. Mushroom Cluster (3 chunky toadstools with thick stems & faceted caps)
export function worldBuildMushroomGeo(opts = {}) {
  const capCol = opts.capColor || '#dc2626';
  const stemCol = opts.stemColor || '#fef3c7';
  const spotCol = opts.spotColor || '#fffbeb';
  const entries = [];

  const shrooms = [
    { x:  0.00, z:  0.00, h: 0.26, stemR: 0.048, capR: 0.155, tiltZ:  0.06 },
    { x: -0.16, z:  0.09, h: 0.18, stemR: 0.036, capR: 0.110, tiltZ: -0.14 },
    { x:  0.15, z: -0.08, h: 0.14, stemR: 0.030, capR: 0.092, tiltZ:  0.16 },
  ];

  for (const m of shrooms) {
    const stemGeo = redshiftBuildLoftGeo([
      [0.0,         m.stemR * 1.15, m.stemR * 1.15, 2.0],
      [m.h * 0.55,  m.stemR * 0.88, m.stemR * 0.88, 2.0],
      [m.h,         m.stemR * 0.96, m.stemR * 0.96, 2.0],
    ], 7);
    entries.push({ geo: stemGeo, color: stemCol, matrix: redshiftMat4(m.x, 0, m.z, 0, 0, m.tiltZ) });

    const capGeo = redshiftBuildLoftGeo([
      [m.h - 0.01,        m.capR * 0.95, m.capR * 0.95, 2.0],
      [m.h + m.capR * 0.32, m.capR * 1.02, m.capR * 1.02, 2.0],
      [m.h + m.capR * 0.65, m.capR * 0.62, m.capR * 0.62, 2.0],
      [m.h + m.capR * 0.82, m.capR * 0.12, m.capR * 0.12, 2.0],
    ], 7);
    entries.push({ geo: capGeo, color: capCol, matrix: redshiftMat4(m.x, 0, m.z, 0, 0, m.tiltZ) });

    // Little cream cap spot on top
    entries.push({
      geo: new THREE.CylinderGeometry(m.capR * 0.24, m.capR * 0.28, 0.016, 6),
      color: spotCol,
      matrix: redshiftMat4(m.x - m.tiltZ * m.h * 0.5, m.h + m.capR * 0.78, m.z, 0, 0, m.tiltZ),
    });
  }
  return redshiftMergeColoredGeos(entries);
}

// 4. Super Flat Turf Patch (ultra-lean low-profile mossy grass pad, ~26 tris)
export function worldBuildFlatTurfGeo(opts = {}) {
  const pal = worldGetPalette(opts.biome, opts.palette);
  const entries = [];
  entries.push({
    geo: new THREE.CylinderGeometry(0.38, 0.44, 0.042, 7),
    color: pal.grass,
    matrix: redshiftMat4(0, 0.021, 0, 0, 0.3, 0, 1.05, 1.0, 0.88),
  });
  entries.push({
    geo: new THREE.CylinderGeometry(0.18, 0.24, 0.055, 6),
    color: pal.grassTip,
    matrix: redshiftMat4(0.14, 0.028, 0.08, 0, 0.9, 0),
  });
  entries.push({
    geo: new THREE.CylinderGeometry(0.14, 0.18, 0.048, 6),
    color: pal.foliageLo,
    matrix: redshiftMat4(-0.18, 0.024, -0.07, 0, 0.1, 0),
  });
  return redshiftMergeColoredGeos(entries);
}

// 5. Marsh Patch (muddy rim + teal water puddle + chunky cattail reeds)
export function worldBuildMarshGeo(opts = {}) {
  const pal = worldGetPalette(opts.biome, opts.palette);
  const entries = [];

  // Flat muddy bank ring
  entries.push({
    geo: new THREE.CylinderGeometry(0.42, 0.46, 0.036, 8),
    color: '#6b533b',
    matrix: redshiftMat4(0, 0.018, 0, 0, 0.2, 0, 1.06, 1.0, 0.92),
  });
  // Glistening shallow marsh water disc
  entries.push({
    geo: new THREE.CylinderGeometry(0.32, 0.33, 0.042, 8),
    color: '#1d7a8a',
    matrix: redshiftMat4(0.02, 0.022, 0.02, 0, 0.4, 0, 1.04, 1.0, 0.88),
  });
  // 3 chunky cattails along the back rim
  const reeds = [
    { x: -0.22, z: -0.14, h: 0.46, tilt: -0.08 },
    { x: -0.12, z: -0.22, h: 0.54, tilt:  0.05 },
    { x:  0.22, z: -0.15, h: 0.42, tilt:  0.10 },
  ];
  for (const r of reeds) {
    entries.push({
      geo: new THREE.CylinderGeometry(0.012, 0.016, r.h, 5),
      color: pal.foliageLo,
      matrix: redshiftMat4(r.x, r.h * 0.5, r.z, 0, 0, r.tilt),
    });
    // Classic brown cattail sausage head
    entries.push({
      geo: new THREE.CylinderGeometry(0.026, 0.026, 0.11, 6),
      color: '#5c3317',
      matrix: redshiftMat4(r.x - Math.sin(r.tilt) * r.h * 0.32, r.h * 0.80, r.z, 0, 0, r.tilt),
    });
  }
  return redshiftMergeColoredGeos(entries);
}

// 6. Low Leafy Fern Tuft
export function worldBuildFernGeo(opts = {}) {
  const pal = worldGetPalette(opts.biome, opts.palette);
  const entries = [];
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    entries.push({
      geo: worldBuildBladeGeo(0.28 + (i % 2) * 0.06, 0.12, 0.24),
      color: i % 2 === 0 ? pal.foliage : pal.foliageHi,
      matrix: redshiftMat4(Math.cos(a) * 0.04, 0, Math.sin(a) * 0.04, 0, a, 0),
    });
  }
  return redshiftMergeColoredGeos(entries);
}
