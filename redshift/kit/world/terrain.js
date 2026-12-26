// ============================================================================
// Redshift World Kit — Terrain Scatter (Pebbles, Rocks, Crags, Flat Stone, Fallen Log)
// ============================================================================
import * as THREE from '../../../vendor/three/three.module.min.js';
import { redshiftBuildLoftGeo, redshiftMergeColoredGeos, redshiftMat4 } from '../../geom.js';
import { worldGetPalette } from './flora.js';

// Helper: flat-bottomed chunky faceted rock built from a squashed icosahedron
function worldMakeFacetedRock(r, sx, sy, sz, seed = 1) {
  const geo = new THREE.IcosahedronGeometry(r, 0);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    let x = pos.getX(i) * sx;
    let y = pos.getY(i) * sy;
    let z = pos.getZ(i) * sz;
    // Deterministic subtle organic facet jitter
    const h = Math.sin(x * 17.3 + z * 23.1 + seed * 7.7) * 0.10;
    x *= 1 + h;
    z *= 1 - h * 0.7;
    // Flatten underside cleanly onto y = 0
    y = Math.max(0, y + r * sy * 0.58);
    pos.setXYZ(i, x, y, z);
  }
  geo.computeVertexNormals();
  return geo;
}

// 1. Pebbles Cluster (5 small scattered river stones)
export function worldBuildPebblesGeo(opts = {}) {
  const c1 = opts.stoneColor || '#94a3b8';
  const c2 = opts.stoneDark || '#64748b';
  const c3 = opts.stoneWarm || '#a8a29e';
  const entries = [
    { geo: worldMakeFacetedRock(0.11, 1.15, 0.52, 0.90, 1), color: c1, matrix: redshiftMat4(-0.14, 0,  0.08, 0, 0.4, 0) },
    { geo: worldMakeFacetedRock(0.09, 1.00, 0.48, 1.20, 2), color: c2, matrix: redshiftMat4( 0.13, 0,  0.11, 0, 1.2, 0) },
    { geo: worldMakeFacetedRock(0.10, 1.25, 0.45, 0.85, 3), color: c3, matrix: redshiftMat4( 0.02, 0, -0.14, 0, 2.1, 0) },
    { geo: worldMakeFacetedRock(0.07, 1.05, 0.55, 0.95, 4), color: c1, matrix: redshiftMat4(-0.19, 0, -0.11, 0, 0.8, 0) },
    { geo: worldMakeFacetedRock(0.07, 1.10, 0.42, 1.10, 5), color: c2, matrix: redshiftMat4( 0.21, 0, -0.05, 0, 3.0, 0) },
  ];
  return redshiftMergeColoredGeos(entries);
}

// 2. Little Rock (single chunky fieldstone + subtle moss cap)
export function worldBuildLittleRockGeo(opts = {}) {
  const pal = worldGetPalette(opts.biome, opts.palette);
  const stone = opts.stoneColor || '#78716c';
  const entries = [
    { geo: worldMakeFacetedRock(0.28, 1.12, 0.78, 0.96, 11), color: stone },
    { geo: worldMakeFacetedRock(0.14, 1.05, 0.65, 0.92, 12), color: '#57534e', matrix: redshiftMat4(0.20, 0, 0.10, 0, 0.9, 0) },
    { geo: new THREE.CylinderGeometry(0.12, 0.17, 0.035, 6), color: pal.snow || pal.grass, matrix: redshiftMat4(-0.02, 0.34, 0.01, 0.08, 0.2, -0.06) },
  ];
  return redshiftMergeColoredGeos(entries);
}

// 3. Rock Cluster (chunky crag + side boulders)
export function worldBuildRockClusterGeo(opts = {}) {
  const pal = worldGetPalette(opts.biome, opts.palette);
  const c1 = opts.stoneColor || '#64748b';
  const c2 = opts.stoneDark || '#475569';
  const entries = [
    { geo: worldMakeFacetedRock(0.36, 0.95, 1.15, 0.88, 21), color: c1, matrix: redshiftMat4(-0.04, 0, -0.02, 0, 0.3, 0) },
    { geo: worldMakeFacetedRock(0.24, 1.10, 0.78, 0.96, 22), color: c2, matrix: redshiftMat4( 0.24, 0,  0.14, 0, 1.4, 0) },
    { geo: worldMakeFacetedRock(0.19, 1.15, 0.65, 1.05, 23), color: '#94a3b8', matrix: redshiftMat4(-0.24, 0, 0.18, 0, 2.2, 0) },
  ];
  if (pal.snow) {
    entries.push({
      geo: new THREE.CylinderGeometry(0.14, 0.22, 0.05, 6),
      color: pal.snow,
      matrix: redshiftMat4(-0.04, 0.62, -0.02),
    });
  }
  return redshiftMergeColoredGeos(entries);
}

// 4. Flat Stepping Stone Slab
export function worldBuildFlatStoneGeo(opts = {}) {
  const c1 = opts.stoneColor || '#a8a29e';
  const c2 = opts.stoneDark || '#78716c';
  return redshiftMergeColoredGeos([
    { geo: new THREE.CylinderGeometry(0.34, 0.38, 0.11, 7), color: c1, matrix: redshiftMat4(0, 0.055, 0, 0, 0.25, 0, 1.12, 1.0, 0.86) },
    { geo: new THREE.CylinderGeometry(0.15, 0.18, 0.08, 6), color: c2, matrix: redshiftMat4(0.24, 0.04, -0.18, 0, 1.1, 0) },
  ]);
}

// 5. Fallen Mossy Log (chunky horizontal trunk + light-wood ends + moss pad)
export function worldBuildFallenLogGeo(opts = {}) {
  const pal = worldGetPalette(opts.biome, opts.palette);
  const len = 0.82;
  const r = 0.145;
  const logGeo = redshiftBuildLoftGeo([
    [-len * 0.50, r * 1.06, r * 1.02, 2.0],
    [-len * 0.15, r * 0.96, r * 0.98, 2.0],
    [ len * 0.20, r * 0.94, r * 0.96, 2.0],
    [ len * 0.50, r * 0.86, r * 0.88, 2.0],
  ], 7);
  const entries = [
    // Bark body lying horizontally along X
    { geo: logGeo, color: pal.bark, matrix: redshiftMat4(0, r * 0.82, 0, 0, 0.18, Math.PI / 2) },
    // Pale cut-wood ends
    { geo: new THREE.CylinderGeometry(r * 0.78, r * 0.78, 0.02, 7), color: '#e7d3b0', matrix: redshiftMat4(-len * 0.49, r * 0.82, 0.09, 0, 0.18, Math.PI / 2) },
    { geo: new THREE.CylinderGeometry(r * 0.68, r * 0.68, 0.02, 7), color: '#e7d3b0', matrix: redshiftMat4( len * 0.49, r * 0.82, -0.09, 0, 0.18, Math.PI / 2) },
    // Stubby broken side branch
    { geo: new THREE.CylinderGeometry(0.036, 0.052, 0.18, 6), color: pal.barkDark, matrix: redshiftMat4(-0.10, r * 1.45, -0.06, -0.45, 0.2, 0.35) },
    // Moss / snow cap on top of log
    { geo: new THREE.CylinderGeometry(0.11, 0.13, 0.04, 6), color: pal.snow || pal.grass, matrix: redshiftMat4(0.12, r * 1.66, -0.02, 0, 0.2, 0, 1.5, 1.0, 0.8) },
  ];
  return redshiftMergeColoredGeos(entries);
}
