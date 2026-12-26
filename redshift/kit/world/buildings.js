// ============================================================================
// Redshift World Kit — Chunky Clash-Scale Low-Poly Structures
// ============================================================================
// Exact grid footprints (meters, base at y = 0, front facing +Z):
//   1x1: shed
//   2x2: villageHouseA, villageHouseB
//   3x3: hall, niceHouse, lab
import * as THREE from '../../../vendor/three/three.module.min.js';
import { redshiftMergeColoredGeos, redshiftMat4 } from '../../geom.js';

// Helper: watertight triangular gable prism (ridge along Z, width W along X, depth D along Z, height H)
function worldBuildGablePrismGeo(w, h, d) {
  const hw = w * 0.5, hd = d * 0.5;
  const fL = [-hw, 0,  hd], fR = [hw, 0,  hd], fT = [0, h,  hd];
  const bL = [-hw, 0, -hd], bR = [hw, 0, -hd], bT = [0, h, -hd];
  const pos = [];
  const tri = (a, b, c) => pos.push(a[0], a[1], a[2], b[0], b[1], b[2], c[0], c[1], c[2]);
  // Front & back gable triangles
  tri(fL, fR, fT);
  tri(bR, bL, bT);
  // Right roof slope (+X/+Y)
  tri(fR, bR, bT); tri(fR, bT, fT);
  // Left roof slope (-X/+Y)
  tri(bL, fL, fT); tri(bL, fT, bT);
  // Bottom cap (-Y)
  tri(bL, bR, fR); tri(bL, fR, fL);

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.computeVertexNormals();
  return geo;
}

// Helper: chunky thick pitched roof (two overlapping thick roof slabs + ridge cap, ridge along Z)
function worldAddChunkyGableRoof(entries, yBase, w, h, d, roofCol, trimCol, thick = 0.14) {
  const hw = w * 0.5;
  const slopeLen = Math.hypot(hw, h) + 0.10;
  const angle = Math.atan2(h, hw);
  const midX = hw * 0.5;
  const midY = yBase + h * 0.5 + thick * 0.35;
  // Left & right thick roof slabs
  entries.push({
    geo: new THREE.BoxGeometry(slopeLen, thick, d),
    color: roofCol,
    matrix: redshiftMat4(-midX, midY, 0, 0, 0, angle),
  });
  entries.push({
    geo: new THREE.BoxGeometry(slopeLen, thick, d),
    color: roofCol,
    matrix: redshiftMat4(midX, midY, 0, 0, 0, -angle),
  });
  // Bold ridge beam along the peak
  entries.push({
    geo: new THREE.BoxGeometry(thick * 1.15, thick * 1.15, d + 0.08),
    color: trimCol,
    matrix: redshiftMat4(0, yBase + h + thick * 0.35, 0),
  });
}

// Helper: push a framed window or door box protruding slightly from a wall
function worldAddOpening(entries, x, y, z, w, h, frameCol, fillCol, rotY = 0) {
  entries.push({
    geo: new THREE.BoxGeometry(w + 0.08, h + 0.08, 0.06),
    color: frameCol,
    matrix: redshiftMat4(x, y, z, 0, rotY, 0),
  });
  entries.push({
    geo: new THREE.BoxGeometry(w, h, 0.075),
    color: fillCol,
    matrix: redshiftMat4(x, y, z, 0, rotY, 0),
  });
}

// ============================================================================
// 1. 1×1 Little Shed (timber walls, chunky pitched roof, wooden door)
// ============================================================================
export function worldBuildShedGeo(opts = {}) {
  const wallCol = opts.wallColor || '#a16207';
  const trimCol = opts.trimColor || '#5c3317';
  const roofCol = opts.roofColor || '#b91c1c';
  const entries = [];

  // Stone base pad (0.88 x 0.88)
  entries.push({ geo: new THREE.BoxGeometry(0.88, 0.14, 0.88), color: '#64748b', matrix: redshiftMat4(0, 0.07, 0) });
  // Timber body
  entries.push({ geo: new THREE.BoxGeometry(0.78, 0.84, 0.78), color: wallCol, matrix: redshiftMat4(0, 0.56, 0) });
  // Gable wall fill
  entries.push({ geo: worldBuildGablePrismGeo(0.78, 0.42, 0.78), color: wallCol, matrix: redshiftMat4(0, 0.98, 0) });
  // Chunky pitched roof with overhang
  worldAddChunkyGableRoof(entries, 0.96, 0.94, 0.48, 0.96, roofCol, trimCol, 0.10);
  // Front door + side tiny window
  worldAddOpening(entries, 0, 0.46, 0.39, 0.32, 0.58, trimCol, '#3f2305');
  worldAddOpening(entries, 0.39, 0.62, 0, 0.22, 0.22, trimCol, '#fde68a', Math.PI / 2);

  return redshiftMergeColoredGeos(entries);
}

// ============================================================================
// 2. 2×2 Village House A (Classic Clash cottage, red gable roof & stone chimney)
// ============================================================================
export function worldBuildVillageHouseAGeo(opts = {}) {
  const wallCol = opts.wallColor || '#f5e6c8';
  const trimCol = opts.trimColor || '#5c3317';
  const roofCol = opts.roofColor || '#c2410c';
  const entries = [];

  // Heavy stone foundation (1.84 x 1.76)
  entries.push({ geo: new THREE.BoxGeometry(1.84, 0.28, 1.76), color: '#64748b', matrix: redshiftMat4(0, 0.14, 0) });
  // Plaster main walls
  entries.push({ geo: new THREE.BoxGeometry(1.68, 1.06, 1.58), color: wallCol, matrix: redshiftMat4(0, 0.81, 0) });
  // 4 chunky dark corner timber posts
  for (const sx of [-0.82, 0.82]) {
    for (const sz of [-0.77, 0.77]) {
      entries.push({ geo: new THREE.BoxGeometry(0.14, 1.10, 0.14), color: trimCol, matrix: redshiftMat4(sx, 0.81, sz) });
    }
  }
  // Gable wall fill + chunky terracotta roof
  entries.push({ geo: worldBuildGablePrismGeo(1.68, 0.78, 1.58), color: wallCol, matrix: redshiftMat4(0, 1.34, 0) });
  worldAddChunkyGableRoof(entries, 1.32, 1.94, 0.88, 1.88, roofCol, trimCol, 0.14);

  // Stone chimney poking through right roof slope
  entries.push({ geo: new THREE.BoxGeometry(0.32, 0.86, 0.32), color: '#57534e', matrix: redshiftMat4(0.56, 1.98, -0.32) });
  entries.push({ geo: new THREE.BoxGeometry(0.38, 0.10, 0.38), color: '#44403c', matrix: redshiftMat4(0.56, 2.42, -0.32) });

  // Front wooden door + warm glowing windows
  worldAddOpening(entries, -0.26, 0.62, 0.79, 0.42, 0.74, trimCol, '#451a03');
  worldAddOpening(entries,  0.42, 0.82, 0.79, 0.34, 0.36, trimCol, '#fde047');
  worldAddOpening(entries,  0.84, 0.82, 0.00, 0.36, 0.36, trimCol, '#fde047', Math.PI / 2);
  worldAddOpening(entries, -0.84, 0.82, 0.00, 0.36, 0.36, trimCol, '#fde047', Math.PI / 2);

  return redshiftMergeColoredGeos(entries);
}

// ============================================================================
// 3. 2×2 Village House B (Blue-slate hipped roof + cozy front awning porch)
// ============================================================================
export function worldBuildVillageHouseBGeo(opts = {}) {
  const wallCol = opts.wallColor || '#e7d5b8';
  const trimCol = opts.trimColor || '#4a2c18';
  const roofCol = opts.roofColor || '#334155';
  const entries = [];

  // Stone plinth (1.82 x 1.82)
  entries.push({ geo: new THREE.BoxGeometry(1.82, 0.26, 1.82), color: '#78716c', matrix: redshiftMat4(0, 0.13, 0) });
  // Main cottage block
  entries.push({ geo: new THREE.BoxGeometry(1.66, 1.04, 1.62), color: wallCol, matrix: redshiftMat4(0, 0.78, -0.04) });
  // Chunky blue-slate hipped roof (4-sided pyramid frustum)
  entries.push({
    geo: new THREE.CylinderGeometry(0.28, 1.42, 0.96, 4),
    color: roofCol,
    matrix: redshiftMat4(0, 1.76, -0.04, 0, Math.PI / 4, 0),
  });
  // Timber cornice band under roof
  entries.push({ geo: new THREE.BoxGeometry(1.78, 0.12, 1.74), color: trimCol, matrix: redshiftMat4(0, 1.28, -0.04) });
  // Cozy front entry awning + 2 posts
  entries.push({ geo: new THREE.BoxGeometry(0.86, 0.10, 0.42), color: '#b45309', matrix: redshiftMat4(0, 1.06, 0.92, 0.24, 0, 0) });
  entries.push({ geo: new THREE.BoxGeometry(0.10, 0.84, 0.10), color: trimCol, matrix: redshiftMat4(-0.36, 0.62, 1.04) });
  entries.push({ geo: new THREE.BoxGeometry(0.10, 0.84, 0.10), color: trimCol, matrix: redshiftMat4( 0.36, 0.62, 1.04) });

  // Door + windows
  worldAddOpening(entries,  0.00, 0.58, 0.77, 0.44, 0.72, trimCol, '#451a03');
  worldAddOpening(entries,  0.83, 0.78, -0.04, 0.40, 0.36, trimCol, '#fef08a', Math.PI / 2);
  worldAddOpening(entries, -0.83, 0.78, -0.04, 0.40, 0.36, trimCol, '#fef08a', Math.PI / 2);
  worldAddOpening(entries,  0.00, 0.78, -0.85, 0.44, 0.36, trimCol, '#fef08a');

  return redshiftMergeColoredGeos(entries);
}

// ============================================================================
// 4. 3×3 Grand Hall (Clash Town Hall / Mead Hall — stone plinth, sweeping roof)
// ============================================================================
export function worldBuildHallGeo(opts = {}) {
  const wallCol = opts.wallColor || '#ede0c8';
  const trimCol = opts.trimColor || '#451a03';
  const roofCol = opts.roofColor || '#991b1b';
  const goldCol = opts.accentColor || '#eab308';
  const entries = [];

  // Stepped stone plinth (2.82 x 2.74)
  entries.push({ geo: new THREE.BoxGeometry(2.82, 0.34, 2.74), color: '#64748b', matrix: redshiftMat4(0, 0.17, 0) });
  entries.push({ geo: new THREE.BoxGeometry(1.18, 0.18, 0.44), color: '#94a3b8', matrix: redshiftMat4(0, 0.09, 1.46) }); // front entry steps

  // Main great hall body
  entries.push({ geo: new THREE.BoxGeometry(2.56, 1.44, 2.42), color: wallCol, matrix: redshiftMat4(0, 1.06, 0) });
  // Heavy timber buttress pillars along sides & corners
  for (const sx of [-1.28, 0, 1.28]) {
    for (const sz of [-1.20, 1.20]) {
      if (sx === 0 && sz > 0) continue; // keep front doorway clear
      entries.push({ geo: new THREE.BoxGeometry(0.18, 1.50, 0.18), color: trimCol, matrix: redshiftMat4(sx, 1.06, sz) });
    }
  }

  // Grand gable walls + sweeping Clash roof
  entries.push({ geo: worldBuildGablePrismGeo(2.56, 1.24, 2.42), color: wallCol, matrix: redshiftMat4(0, 1.78, 0) });
  worldAddChunkyGableRoof(entries, 1.74, 2.94, 1.40, 2.86, roofCol, goldCol, 0.18);

  // Decorative gold shield emblem high on the front gable
  entries.push({ geo: new THREE.CylinderGeometry(0.24, 0.24, 0.08, 6), color: goldCol, matrix: redshiftMat4(0, 2.34, 1.23, Math.PI / 2, 0, 0) });

  // Grand double doorway + tall arched-look hall windows
  worldAddOpening(entries, 0, 0.88, 1.21, 0.82, 1.08, trimCol, '#3f2305');
  worldAddOpening(entries, -0.82, 1.06, 1.21, 0.34, 0.56, trimCol, '#fde047');
  worldAddOpening(entries,  0.82, 1.06, 1.21, 0.34, 0.56, trimCol, '#fde047');
  for (const sz of [-0.58, 0.58]) {
    worldAddOpening(entries,  1.28, 1.08, sz, 0.42, 0.62, trimCol, '#fde047', Math.PI / 2);
    worldAddOpening(entries, -1.28, 1.08, sz, 0.42, 0.62, trimCol, '#fde047', Math.PI / 2);
  }

  return redshiftMergeColoredGeos(entries);
}

// ============================================================================
// 5. 3×3 Nice House (Two-story manor with timber jetty & L-wing cross gable)
// ============================================================================
export function worldBuildNiceHouseGeo(opts = {}) {
  const stoneCol = opts.stoneColor || '#cbd5e1';
  const upperCol = opts.wallColor || '#fef3c7';
  const trimCol = opts.trimColor || '#5c3317';
  const roofCol = opts.roofColor || '#0f766e';
  const entries = [];

  // Stone foundation & ground floor (2.68 x 2.36)
  entries.push({ geo: new THREE.BoxGeometry(2.74, 0.24, 2.52), color: '#64748b', matrix: redshiftMat4(0, 0.12, -0.06) });
  entries.push({ geo: new THREE.BoxGeometry(2.44, 0.98, 2.18), color: stoneCol, matrix: redshiftMat4(0, 0.73, -0.08) });

  // Overhanging timber-framed second story (jetty!)
  entries.push({ geo: new THREE.BoxGeometry(2.64, 0.14, 2.38), color: trimCol, matrix: redshiftMat4(0, 1.24, -0.08) });
  entries.push({ geo: new THREE.BoxGeometry(2.58, 0.92, 2.32), color: upperCol, matrix: redshiftMat4(0, 1.74, -0.08) });

  // Main pitched roof (ridge along X via 90-deg rotation)
  entries.push({ geo: worldBuildGablePrismGeo(2.32, 0.96, 2.58), color: upperCol, matrix: redshiftMat4(0, 2.20, -0.08, 0, Math.PI / 2, 0) });
  const roofSub = [];
  worldAddChunkyGableRoof(roofSub, 0, 2.66, 1.06, 2.86, roofCol, trimCol, 0.16);
  const rotatedRoof = redshiftMergeColoredGeos(roofSub);
  entries.push({ geo: rotatedRoof, matrix: redshiftMat4(0, 2.18, -0.08, 0, Math.PI / 2, 0) });

  // Projecting front-right cross-gable wing!
  entries.push({ geo: new THREE.BoxGeometry(1.16, 1.94, 0.78), color: upperCol, matrix: redshiftMat4(0.68, 1.21, 0.96) });
  entries.push({ geo: worldBuildGablePrismGeo(1.16, 0.68, 0.78), color: upperCol, matrix: redshiftMat4(0.68, 2.18, 0.96) });
  worldAddChunkyGableRoof(entries, 2.16, 1.38, 0.76, 1.04, roofCol, trimCol, 0.13);

  // Tall stone chimney on the left
  entries.push({ geo: new THREE.BoxGeometry(0.40, 1.18, 0.40), color: '#57534e', matrix: redshiftMat4(-1.04, 2.74, -0.44) });
  entries.push({ geo: new THREE.BoxGeometry(0.48, 0.12, 0.48), color: '#44403c', matrix: redshiftMat4(-1.04, 3.36, -0.44) });

  // Front doorway + porch step + multi-story warm windows
  entries.push({ geo: new THREE.BoxGeometry(0.84, 0.16, 0.36), color: '#94a3b8', matrix: redshiftMat4(-0.56, 0.08, 1.18) });
  worldAddOpening(entries, -0.56, 0.64, 1.01, 0.48, 0.80, trimCol, '#451a03');
  worldAddOpening(entries, -0.56, 1.74, 1.08, 0.44, 0.42, trimCol, '#fde047');
  worldAddOpening(entries,  0.68, 0.78, 1.35, 0.46, 0.44, trimCol, '#fde047');
  worldAddOpening(entries,  0.68, 1.74, 1.35, 0.46, 0.44, trimCol, '#fde047');

  return redshiftMergeColoredGeos(entries);
}

// ============================================================================
// 6. 3×3 Lab (Stylized Scientist Observatory Lab — glowing cyan dome & spire)
// ============================================================================
export function worldBuildLabGeo(opts = {}) {
  const bodyCol = opts.wallColor || '#e2e8f0';
  const trimCol = opts.trimColor || '#334155';
  const accentCol = opts.accentColor || '#06b6d4';
  const glowCol = opts.glowColor || '#67e8f9';
  const entries = [];

  // Heavy dark-slate beveled foundation pad (2.80 x 2.80)
  entries.push({ geo: new THREE.CylinderGeometry(1.76, 1.84, 0.30, 8), color: trimCol, matrix: redshiftMat4(0, 0.15, 0, 0, Math.PI / 8, 0) });
  // Crisp white/light-slate octagonal main lab block
  entries.push({ geo: new THREE.CylinderGeometry(1.48, 1.56, 1.62, 8), color: bodyCol, matrix: redshiftMat4(0, 1.10, 0, 0, Math.PI / 8, 0) });
  // Chunky upper metallic roof collar
  entries.push({ geo: new THREE.CylinderGeometry(1.56, 1.56, 0.22, 8), color: trimCol, matrix: redshiftMat4(0, 1.98, 0, 0, Math.PI / 8, 0) });

  // Glowing cyan observatory dome on top!
  entries.push({
    geo: new THREE.SphereGeometry(0.96, 10, 6, 0, Math.PI * 2, 0, Math.PI * 0.55),
    color: accentCol,
    matrix: redshiftMat4(0, 2.04, 0),
  });
  // Metallic dome equatorial rib & top sensor hub
  entries.push({ geo: new THREE.CylinderGeometry(0.98, 0.98, 0.12, 10), color: '#475569', matrix: redshiftMat4(0, 2.08, 0) });
  // Rooftop antenna spire with glowing cyan orb
  entries.push({ geo: new THREE.CylinderGeometry(0.05, 0.09, 0.88, 6), color: '#94a3b8', matrix: redshiftMat4(0.66, 2.86, -0.48) });
  entries.push({ geo: new THREE.OctahedronGeometry(0.16, 0), color: glowCol, matrix: redshiftMat4(0.66, 3.38, -0.48) });

  // Side pressurized energy/coolant tank
  entries.push({ geo: new THREE.CylinderGeometry(0.28, 0.28, 1.22, 8), color: '#0284c7', matrix: redshiftMat4(-1.32, 0.92, -0.20) });
  entries.push({ geo: new THREE.CylinderGeometry(0.32, 0.32, 0.14, 8), color: trimCol, matrix: redshiftMat4(-1.32, 1.52, -0.20) });

  // Chunky reinforced airlock entry vestibule on +Z
  entries.push({ geo: new THREE.BoxGeometry(1.06, 1.24, 0.54), color: trimCol, matrix: redshiftMat4(0, 0.84, 1.32) });
  worldAddOpening(entries, 0, 0.78, 1.58, 0.62, 0.90, '#64748b', '#0e7490');

  // Glowing cyan lab windows around the octagonal sides
  worldAddOpening(entries,  1.38, 1.12,  0.00, 0.54, 0.42, trimCol, glowCol, Math.PI / 2);
  worldAddOpening(entries, -1.38, 1.12,  0.34, 0.48, 0.42, trimCol, glowCol, Math.PI / 2);
  worldAddOpening(entries,  0.00, 1.12, -1.40, 0.62, 0.42, trimCol, glowCol);

  return redshiftMergeColoredGeos(entries);
}
