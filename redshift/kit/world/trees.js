// ============================================================================
// Redshift World Kit — Chunky Clash-of-Clans Trees (Pine, Oak, Cypress, Stump)
// ============================================================================
// Supports biome palettes: 'summer', 'spring', 'autumn', 'snow' (snow-capped!).
import * as THREE from '../../../vendor/three/three.module.min.js';
import { redshiftBuildLoftGeo, redshiftMergeColoredGeos, redshiftMat4 } from '../../geom.js';
import { worldGetPalette } from './flora.js';

// 1. Chunky Clash Pine / Spruce (flared trunk + 3 stacked faceted tiers + optional snow cap)
export function worldBuildPineTreeGeo(opts = {}) {
  const pal = worldGetPalette(opts.biome, opts.palette);
  const h = opts.height || 3.1;
  const entries = [];

  // Stocky flared trunk
  const trunkGeo = redshiftBuildLoftGeo([
    [0.0,      0.26, 0.26, 2.0],
    [0.25,     0.18, 0.18, 2.0],
    [h * 0.42, 0.14, 0.14, 2.0],
  ], 7);
  entries.push({ geo: trunkGeo, color: pal.bark });

  // 3 chunky overlapping pine tiers
  const tiers = [
    { y: h * 0.24, rBot: 0.96, rTop: 0.28, th: h * 0.34, col: pal.foliageLo, rot: 0.0 },
    { y: h * 0.47, rBot: 0.76, rTop: 0.20, th: h * 0.32, col: pal.foliage,   rot: 0.45 },
    { y: h * 0.69, rBot: 0.54, rTop: 0.03, th: h * 0.33, col: pal.snow || pal.foliageHi, rot: 0.9 },
  ];
  for (const t of tiers) {
    entries.push({
      geo: new THREE.CylinderGeometry(t.rTop, t.rBot, t.th, 7),
      color: t.col,
      matrix: redshiftMat4(0, t.y + t.th * 0.5, 0, 0, t.rot, 0),
    });
  }
  return redshiftMergeColoredGeos(entries);
}

// 2. Chunky Clash Broadleaf Oak (stocky curved trunk + overlapping faceted foliage puffs)
export function worldBuildOakTreeGeo(opts = {}) {
  const pal = worldGetPalette(opts.biome, opts.palette);
  const h = opts.height || 2.8;
  const entries = [];

  // Thick Clash-style flared trunk
  const trunkGeo = redshiftBuildLoftGeo([
    [0.0,      0.30, 0.30, 2.0,  0.00],
    [0.32,     0.20, 0.20, 2.0,  0.02],
    [h * 0.48, 0.17, 0.17, 2.0, -0.02],
    [h * 0.62, 0.24, 0.22, 2.0,  0.00],
  ], 7);
  entries.push({ geo: trunkGeo, color: pal.bark });

  // Chunky faceted foliage cluster (4 overlapping low-poly icosahedra)
  const puffs = [
    { x:  0.00, y: h * 0.76, z:  0.00, r: 0.84, sx: 1.06, sy: 0.86, sz: 1.02, col: pal.foliage },
    { x: -0.46, y: h * 0.64, z:  0.22, r: 0.56, sx: 1.04, sy: 0.82, sz: 0.96, col: pal.foliageLo },
    { x:  0.48, y: h * 0.66, z: -0.16, r: 0.58, sx: 1.02, sy: 0.84, sz: 1.00, col: pal.foliageHi },
    { x:  0.08, y: h * 0.92, z:  0.14, r: 0.50, sx: 1.05, sy: 0.72, sz: 1.00, col: pal.snow || pal.foliageHi },
  ];
  for (const p of puffs) {
    entries.push({
      geo: new THREE.IcosahedronGeometry(p.r, 1),
      color: p.col,
      matrix: redshiftMat4(p.x, p.y, p.z, 0, p.x * 2, 0, p.sx, p.sy, p.sz),
    });
  }
  return redshiftMergeColoredGeos(entries);
}

// 3. Stylized Chunky Cypress / Tall Teardrop Tree
export function worldBuildCypressTreeGeo(opts = {}) {
  const pal = worldGetPalette(opts.biome, opts.palette);
  const h = opts.height || 3.4;
  const entries = [
    {
      geo: redshiftBuildLoftGeo([
        [0.0, 0.20, 0.20, 2.0],
        [h * 0.26, 0.13, 0.13, 2.0],
      ], 7),
      color: pal.barkDark,
    },
    {
      geo: redshiftBuildLoftGeo([
        [h * 0.20, 0.34, 0.34, 2.0],
        [h * 0.38, 0.52, 0.52, 2.0],
        [h * 0.68, 0.38, 0.38, 2.0],
        [h * 0.90, 0.16, 0.16, 2.0],
        [h * 1.00, 0.02, 0.02, 2.0],
      ], 7),
      color: pal.foliage,
    },
  ];
  return redshiftMergeColoredGeos(entries);
}

// 4. Chunky Flared Tree Stump (root flare + pale wood rings)
export function worldBuildStumpGeo(opts = {}) {
  const pal = worldGetPalette(opts.biome, opts.palette);
  const h = opts.height || 0.52;
  const entries = [
    {
      geo: redshiftBuildLoftGeo([
        [0.0,      0.34, 0.34, 2.1],
        [h * 0.35, 0.24, 0.24, 2.0],
        [h,        0.22, 0.22, 2.0],
      ], 8),
      color: pal.bark,
    },
    {
      geo: new THREE.CylinderGeometry(0.185, 0.185, 0.02, 8),
      color: '#e7d3b0',
      matrix: redshiftMat4(0, h + 0.005, 0),
    },
  ];
  return redshiftMergeColoredGeos(entries);
}
