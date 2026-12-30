// ============================================================================
// Redshift World Kit — Landmarks & Space Props
// ============================================================================
// Standalone merged vertex-colored BufferGeometries (base at y = 0, +Y up):
//   - goldenGateHigh, goldenGateLow
//   - retroRocketHigh, retroRocketLow
//   - lunarLander
//   - marsRover
import * as THREE from '../../../vendor/three/three.module.min.js';
import { redshiftMergeColoredGeos, redshiftMat4 } from '../../geom.js';

function pushBox(entries, w, h, d, color, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) {
  entries.push({
    geo: new THREE.BoxGeometry(w, h, d),
    color,
    matrix: redshiftMat4(x, y, z, rx, ry, rz),
  });
}

function pushCyl(entries, rt, rb, h, segs, color, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) {
  entries.push({
    geo: new THREE.CylinderGeometry(rt, rb, h, segs),
    color,
    matrix: redshiftMat4(x, y, z, rx, ry, rz),
  });
}

// Golden Gate Bridge — High Res (basic twin towers, deck, cables, suspenders)
export function worldBuildGoldenGateHighGeo() {
  const entries = [];
  const orange = 0xc0362c;
  const darkOrange = 0x8f261f;
  const deckCol = 0x52525b;
  const pierCol = 0x9ca3af;
  const cableCol = 0xd9483b;

  const span = 4.2;
  const towerX = 1.1;
  const towerH = 2.15;
  const deckY = 0.56;
  const legZ = 0.22;

  // Concrete piers
  for (const sx of [-towerX, towerX]) {
    pushBox(entries, 0.34, 0.24, 0.72, pierCol, sx, 0.12, 0);
  }

  // Twin towers (2 legs + 3 cross struts + top cap each)
  for (const sx of [-towerX, towerX]) {
    for (const sz of [-legZ, legZ]) {
      pushBox(entries, 0.16, towerH, 0.14, orange, sx, towerH * 0.5, sz);
    }
    pushBox(entries, 0.14, 0.14, legZ * 2 + 0.08, darkOrange, sx, 1.10, 0);
    pushBox(entries, 0.13, 0.13, legZ * 2 + 0.08, darkOrange, sx, 1.56, 0);
    pushBox(entries, 0.15, 0.14, legZ * 2 + 0.10, orange, sx, 2.02, 0);
  }

  // Road deck + underside girder
  pushBox(entries, span, 0.10, 0.52, deckCol, 0, deckY + 0.05, 0);
  pushBox(entries, span, 0.08, 0.56, darkOrange, 0, deckY - 0.03, 0);

  // Anchorages at ends
  for (const sx of [-span * 0.5, span * 0.5]) {
    pushBox(entries, 0.30, deckY, 0.60, pierCol, sx, deckY * 0.5, 0);
  }

  // Helper to place straight segment between two points
  const addSeg = (x0, y0, z0, x1, y1, z1, thick, col) => {
    const dx = x1 - x0;
    const dy = y1 - y0;
    const dz = z1 - z0;
    const len = Math.hypot(dx, dy, dz) || 0.001;
    const midX = (x0 + x1) * 0.5;
    const midY = (y0 + y1) * 0.5;
    const midZ = (z0 + z1) * 0.5;
    const rz = Math.atan2(dy, dx);
    pushBox(entries, len, thick, thick, col, midX, midY, midZ, 0, 0, rz);
  };

  // Main catenary cables & vertical suspenders on both sides
  const cableY = (x) => {
    const ax = Math.abs(x);
    if (ax <= towerX) {
      const t = x / towerX;
      return 0.78 + (towerH - 0.78) * (t * t);
    }
    const u = (ax - towerX) / (span * 0.5 - towerX);
    return towerH - (towerH - (deckY + 0.10)) * Math.min(1, u);
  };

  for (const sz of [-legZ, legZ]) {
    const steps = 12;
    for (let i = 0; i < steps; i++) {
      const x0 = -span * 0.5 + (span * i) / steps;
      const x1 = -span * 0.5 + (span * (i + 1)) / steps;
      addSeg(x0, cableY(x0), sz, x1, cableY(x1), sz, 0.045, cableCol);
    }
    for (let i = 1; i < steps; i++) {
      const x = -span * 0.5 + (span * i) / steps;
      if (Math.abs(Math.abs(x) - towerX) < 0.12) continue;
      const cy = cableY(x);
      const h = cy - (deckY + 0.08);
      if (h > 0.08) {
        pushBox(entries, 0.025, h, 0.025, orange, x, deckY + 0.08 + h * 0.5, sz);
      }
    }
  }

  return redshiftMergeColoredGeos(entries);
}

// Golden Gate Bridge — Low Res (simple 2-tower silhouette + deck)
export function worldBuildGoldenGateLowGeo() {
  const entries = [];
  const orange = 0xc0362c;
  const deckCol = 0x52525b;
  const span = 4.2;
  const towerX = 1.1;
  const towerH = 2.15;
  const deckY = 0.56;

  pushBox(entries, 0.22, towerH, 0.58, orange, -towerX, towerH * 0.5, 0);
  pushBox(entries, 0.22, towerH, 0.58, orange, towerX, towerH * 0.5, 0);
  pushBox(entries, span, 0.16, 0.54, deckCol, 0, deckY, 0);
  return redshiftMergeColoredGeos(entries);
}

// 1950s Ray Bradbury Retro Rocket — High Res
export function worldBuildRetroRocketHighGeo() {
  const entries = [];
  const silver = 0xd4d4d8;
  const brightSilver = 0xf4f4f5;
  const red = 0xc92a2a;
  const darkMetal = 0x3f3f46;
  const windowCol = 0x38bdf8;

  // Engine nozzle at base
  pushCyl(entries, 0.20, 0.30, 0.28, 10, darkMetal, 0, 0.14, 0);

  // Lower tapered hull + mid fuselage + upper taper + nosecone
  pushCyl(entries, 0.42, 0.26, 0.72, 12, silver, 0, 0.60, 0);
  pushCyl(entries, 0.42, 0.42, 0.84, 12, brightSilver, 0, 1.38, 0);
  pushCyl(entries, 0.43, 0.43, 0.14, 12, red, 0, 1.72, 0);
  pushCyl(entries, 0.24, 0.42, 0.62, 12, silver, 0, 2.10, 0);
  pushCyl(entries, 0.02, 0.24, 0.56, 12, red, 0, 2.69, 0);

  // Nose needle spire
  pushCyl(entries, 0.012, 0.028, 0.28, 8, brightSilver, 0, 3.10, 0);

  // Porthole window (front +Z)
  pushCyl(entries, 0.12, 0.12, 0.06, 10, darkMetal, 0, 1.38, 0.40, Math.PI * 0.5, 0, 0);
  pushCyl(entries, 0.09, 0.09, 0.07, 10, windowCol, 0, 1.38, 0.41, Math.PI * 0.5, 0, 0);

  // 3 swept retro fins
  for (let i = 0; i < 3; i++) {
    const ang = (i * Math.PI * 2) / 3;
    const fx = Math.sin(ang);
    const fz = Math.cos(ang);
    pushBox(entries, 0.08, 0.85, 0.46, red, fx * 0.46, 0.54, fz * 0.46, 0, ang, 0);
    pushBox(entries, 0.06, 0.52, 0.24, red, fx * 0.62, 0.26, fz * 0.62, 0, ang, 0);
  }

  return redshiftMergeColoredGeos(entries);
}

// 1950s Ray Bradbury Retro Rocket — Low Res
export function worldBuildRetroRocketLowGeo() {
  const entries = [];
  const silver = 0xd4d4d8;
  const red = 0xc92a2a;

  pushCyl(entries, 0.40, 0.34, 1.85, 8, silver, 0, 0.925, 0);
  pushCyl(entries, 0.02, 0.40, 0.85, 8, red, 0, 2.275, 0);
  for (let i = 0; i < 3; i++) {
    const ang = (i * Math.PI * 2) / 3;
    pushBox(entries, 0.09, 0.72, 0.42, red, Math.sin(ang) * 0.44, 0.36, Math.cos(ang) * 0.44, 0, ang, 0);
  }
  return redshiftMergeColoredGeos(entries);
}

// Apollo Lunar Module (Tranquility Base) — Single LOD
export function worldBuildLunarLanderGeo() {
  const entries = [];
  const gold = 0xd4a017;
  const darkGold = 0xa67c00;
  const cabinCol = 0xcbd5e1;
  const darkCol = 0x334155;
  const legCol = 0x94a3b8;

  // Octagonal gold-foil descent stage
  pushCyl(entries, 0.58, 0.58, 0.44, 8, gold, 0, 0.62, 0);
  pushCyl(entries, 0.24, 0.34, 0.22, 8, darkCol, 0, 0.30, 0); // descent engine bell

  // 4 splayed landing legs + footpads
  for (let i = 0; i < 4; i++) {
    const ang = (i * Math.PI) / 2 + Math.PI / 4;
    const dx = Math.sin(ang);
    const dz = Math.cos(ang);
    pushBox(entries, 0.06, 0.76, 0.06, legCol, dx * 0.68, 0.34, dz * 0.68, 0, ang, 0.55);
    pushCyl(entries, 0.14, 0.16, 0.05, 8, darkGold, dx * 0.88, 0.025, dz * 0.88);
  }

  // Ascent stage cabin
  pushBox(entries, 0.66, 0.52, 0.62, cabinCol, 0, 1.10, 0);
  pushBox(entries, 0.38, 0.44, 0.22, cabinCol, 0, 1.08, 0.36); // forward porch/bay
  pushBox(entries, 0.42, 0.05, 0.20, darkCol, 0, 0.85, 0.52); // porch lip
  // Twin cockpit windows
  pushBox(entries, 0.12, 0.12, 0.05, darkCol, -0.14, 1.18, 0.46);
  pushBox(entries, 0.12, 0.12, 0.05, darkCol, 0.14, 1.18, 0.46);
  // Top hatch & small comms dish
  pushCyl(entries, 0.14, 0.14, 0.08, 8, darkCol, 0, 1.40, 0);
  pushCyl(entries, 0.025, 0.025, 0.28, 6, legCol, 0.22, 1.50, -0.10);
  pushCyl(entries, 0.16, 0.02, 0.08, 8, cabinCol, 0.22, 1.66, -0.10, Math.PI * 0.35, 0, 0);

  return redshiftMergeColoredGeos(entries);
}

// Mars Rover — Single LOD
export function worldBuildMarsRoverGeo() {
  const entries = [];
  const bodyCol = 0xf1f5f9;
  const gold = 0xd97706;
  const wheelCol = 0x1e293b;
  const metal = 0x64748b;
  const lensCol = 0x0f172a;
  const glassCol = 0x38bdf8;

  // 6 wheels (3 per side) + suspension bars
  for (const sx of [-0.46, 0.46]) {
    for (const sz of [-0.48, 0.0, 0.48]) {
      pushCyl(entries, 0.14, 0.14, 0.13, 10, wheelCol, sx, 0.14, sz, 0, 0, Math.PI * 0.5);
    }
    pushBox(entries, 0.06, 0.06, 1.0, metal, sx * 0.86, 0.26, 0);
  }

  // Chassis body + top deck + rear RTG power unit
  pushBox(entries, 0.68, 0.28, 0.96, bodyCol, 0, 0.44, 0);
  pushBox(entries, 0.72, 0.06, 1.0, gold, 0, 0.59, 0);
  pushBox(entries, 0.28, 0.22, 0.32, metal, 0, 0.60, -0.58, 0.35, 0, 0);

  // Camera mast & twin-lens head
  pushCyl(entries, 0.045, 0.055, 0.58, 8, bodyCol, 0.14, 0.90, 0.28);
  pushBox(entries, 0.28, 0.16, 0.18, bodyCol, 0.14, 1.22, 0.30);
  pushCyl(entries, 0.055, 0.055, 0.06, 8, lensCol, 0.07, 1.22, 0.39, Math.PI * 0.5, 0, 0);
  pushCyl(entries, 0.04, 0.04, 0.06, 8, glassCol, 0.21, 1.22, 0.39, Math.PI * 0.5, 0, 0);

  // High-gain antenna dish
  pushCyl(entries, 0.02, 0.02, 0.24, 6, metal, -0.20, 0.72, -0.18);
  pushCyl(entries, 0.16, 0.02, 0.07, 8, bodyCol, -0.20, 0.86, -0.18, Math.PI * 0.25, 0, 0);

  return redshiftMergeColoredGeos(entries);
}

// 1. Statue of Liberty (New York)
export function worldBuildStatueOfLibertyGeo() {
  const entries = [];
  const base = 0x9ca3af;
  const copper = 0x6ee7b7;
  const darkCopper = 0x34d399;
  const gold = 0xfbbf24;

  pushBox(entries, 0.90, 0.24, 0.90, base, 0, 0.12, 0);
  pushBox(entries, 0.62, 0.68, 0.62, base, 0, 0.58, 0);
  pushCyl(entries, 0.16, 0.26, 1.05, 8, copper, 0, 1.44, 0); // robe
  pushCyl(entries, 0.11, 0.11, 0.22, 8, copper, 0, 2.08, 0); // head
  pushCyl(entries, 0.16, 0.11, 0.08, 7, darkCopper, 0, 2.20, 0); // crown
  // Raised torch arm
  pushBox(entries, 0.07, 0.54, 0.07, copper, 0.22, 2.16, 0.04, 0, 0, -0.22);
  pushCyl(entries, 0.08, 0.04, 0.14, 6, gold, 0.30, 2.46, 0.04);
  // Tablet arm
  pushBox(entries, 0.14, 0.22, 0.06, darkCopper, -0.20, 1.78, 0.10, 0, 0.3, 0.2);
  return redshiftMergeColoredGeos(entries);
}

// 2. Christ the Redeemer (Rio de Janeiro)
export function worldBuildChristRedeemerGeo() {
  const entries = [];
  const stone = 0xe5e7eb;
  const base = 0x78716c;

  pushBox(entries, 0.68, 0.42, 0.68, base, 0, 0.21, 0);
  pushCyl(entries, 0.14, 0.22, 1.25, 8, stone, 0, 1.04, 0); // body/robe
  pushBox(entries, 1.45, 0.14, 0.14, stone, 0, 1.54, 0); // outstretched arms
  pushCyl(entries, 0.11, 0.11, 0.22, 8, stone, 0, 1.78, 0); // head
  return redshiftMergeColoredGeos(entries);
}

// 3. Big Ben (London)
export function worldBuildBigBenGeo() {
  const entries = [];
  const stone = 0xd6c7a1;
  const roof = 0x334155;
  const clock = 0xfef3c7;

  pushBox(entries, 0.58, 2.10, 0.58, stone, 0, 1.05, 0);
  pushBox(entries, 0.64, 0.10, 0.64, roof, 0, 1.72, 0);
  // Clock faces
  pushBox(entries, 0.34, 0.34, 0.62, clock, 0, 1.92, 0);
  pushBox(entries, 0.62, 0.34, 0.34, clock, 0, 1.92, 0);
  pushBox(entries, 0.64, 0.12, 0.64, roof, 0, 2.14, 0);
  pushCyl(entries, 0.04, 0.36, 0.72, 4, roof, 0, 2.54, 0, 0, Math.PI * 0.25, 0);
  pushCyl(entries, 0.015, 0.025, 0.28, 6, 0xf59e0b, 0, 2.98, 0);
  return redshiftMergeColoredGeos(entries);
}

// 4. Great Pyramids (Giza, Egypt)
export function worldBuildPyramidsGeo() {
  const entries = [];
  const sand = 0xd4a96a;
  const darkSand = 0xb88b4a;

  pushCyl(entries, 0.02, 0.92, 1.12, 4, sand, -0.35, 0.56, 0.10, 0, Math.PI * 0.25, 0);
  pushCyl(entries, 0.02, 0.68, 0.86, 4, darkSand, 0.52, 0.43, -0.25, 0, Math.PI * 0.25, 0);
  pushCyl(entries, 0.02, 0.36, 0.46, 4, sand, 0.22, 0.23, 0.58, 0, Math.PI * 0.25, 0);
  return redshiftMergeColoredGeos(entries);
}

// 5. Colosseum (Rome)
export function worldBuildColosseumGeo() {
  const entries = [];
  const stone = 0xd6c3a5;
  const dark = 0x57534e;
  const inner = 0x9a8c73;

  const segs = 12;
  for (let i = 0; i < segs; i++) {
    const a = (i * Math.PI * 2) / segs;
    const h = i < 7 ? 0.68 : 0.44; // iconic broken wall
    const rx = Math.cos(a) * 0.92;
    const rz = Math.sin(a) * 0.74;
    pushBox(entries, 0.44, h, 0.20, stone, rx, h * 0.5, rz, 0, -a + Math.PI * 0.5, 0);
    pushBox(entries, 0.20, 0.22, 0.24, dark, rx, 0.16, rz, 0, -a + Math.PI * 0.5, 0);
  }
  pushCyl(entries, 0.74, 0.74, 0.10, 12, inner, 0, 0.05, 0);
  return redshiftMergeColoredGeos(entries);
}

// 6. Great Wall of China
export function worldBuildGreatWallGeo() {
  const entries = [];
  const stone = 0xa8a29e;
  const top = 0x78716c;

  pushBox(entries, 2.60, 0.52, 0.36, stone, 0, 0.26, 0);
  pushBox(entries, 2.62, 0.08, 0.40, top, 0, 0.54, 0);
  // Crenellations
  for (let x = -1.1; x <= 1.1; x += 0.36) {
    pushBox(entries, 0.16, 0.12, 0.08, stone, x, 0.62, 0.16);
    pushBox(entries, 0.16, 0.12, 0.08, stone, x, 0.62, -0.16);
  }
  // Watchtower
  pushBox(entries, 0.62, 0.92, 0.56, stone, -0.45, 0.46, 0);
  pushBox(entries, 0.68, 0.10, 0.62, top, -0.45, 0.95, 0);
  return redshiftMergeColoredGeos(entries);
}

// 7. Sydney Opera House (Sydney)
export function worldBuildSydneyOperaGeo() {
  const entries = [];
  const base = 0x94a3b8;
  const shell = 0xf8fafc;

  pushBox(entries, 2.10, 0.20, 1.10, base, 0, 0.10, 0);
  const shells = [
    { x: -0.60, h: 0.72, w: 0.52, z: 0.0 },
    { x: -0.18, h: 0.98, w: 0.58, z: 0.04 },
    { x:  0.26, h: 0.64, w: 0.48, z: -0.04 },
    { x:  0.66, h: 0.52, w: 0.42, z: 0.06 },
  ];
  for (const s of shells) {
    pushCyl(entries, 0.03, s.w * 0.6, s.h, 5, shell, s.x, 0.20 + s.h * 0.5, s.z, 0, 0, -0.28);
  }
  return redshiftMergeColoredGeos(entries);
}

// 8. Eiffel Tower (Paris)
export function worldBuildEiffelTowerGeo() {
  const entries = [];
  const iron = 0x7c5a44;

  // 4 splayed legs
  for (const sx of [-0.42, 0.42]) {
    for (const sz of [-0.42, 0.42]) {
      pushBox(entries, 0.14, 1.10, 0.14, iron, sx, 0.52, sz, sz * 0.62, 0, -sx * 0.62);
    }
  }
  // 2 decks + upper spire + needle
  pushBox(entries, 0.78, 0.10, 0.78, iron, 0, 0.96, 0);
  pushCyl(entries, 0.18, 0.34, 0.92, 4, iron, 0, 1.46, 0, 0, Math.PI * 0.25, 0);
  pushBox(entries, 0.34, 0.08, 0.34, iron, 0, 1.92, 0);
  pushCyl(entries, 0.04, 0.14, 0.88, 4, iron, 0, 2.38, 0, 0, Math.PI * 0.25, 0);
  pushCyl(entries, 0.015, 0.03, 0.36, 6, iron, 0, 2.98, 0);
  return redshiftMergeColoredGeos(entries);
}

// 9. Taj Mahal (India)
export function worldBuildTajMahalGeo() {
  const entries = [];
  const marble = 0xf8fafc;
  const trim = 0xe2e8f0;
  const arch = 0x64748b;

  pushBox(entries, 1.90, 0.14, 1.90, trim, 0, 0.07, 0);
  // Main mausoleum + front arch
  pushBox(entries, 1.05, 0.72, 1.05, marble, 0, 0.50, 0);
  pushBox(entries, 0.36, 0.46, 1.08, arch, 0, 0.40, 0);
  // Central onion dome + finial
  pushCyl(entries, 0.26, 0.30, 0.28, 10, marble, 0, 0.98, 0);
  pushCyl(entries, 0.02, 0.28, 0.42, 10, marble, 0, 1.32, 0);
  pushCyl(entries, 0.015, 0.025, 0.20, 6, 0xfbbf24, 0, 1.62, 0);
  // 4 corner minarets
  for (const sx of [-0.78, 0.78]) {
    for (const sz of [-0.78, 0.78]) {
      pushCyl(entries, 0.055, 0.08, 1.02, 8, marble, sx, 0.65, sz);
      pushCyl(entries, 0.02, 0.07, 0.16, 8, marble, sx, 1.24, sz);
    }
  }
  return redshiftMergeColoredGeos(entries);
}

// 10. Torii Gate (Japan)
export function worldBuildToriiGateGeo() {
  const entries = [];
  const red = 0xdc2626;
  const dark = 0x1e293b;

  pushCyl(entries, 0.09, 0.11, 1.48, 8, red, -0.58, 0.74, 0);
  pushCyl(entries, 0.09, 0.11, 1.48, 8, red,  0.58, 0.74, 0);
  pushCyl(entries, 0.13, 0.14, 0.18, 8, dark, -0.58, 0.09, 0);
  pushCyl(entries, 0.13, 0.14, 0.18, 8, dark,  0.58, 0.09, 0);
  // Lower beam (nuki) & top lintel (kasagi)
  pushBox(entries, 1.56, 0.12, 0.14, red, 0, 1.18, 0);
  pushBox(entries, 1.92, 0.16, 0.20, red, 0, 1.52, 0);
  pushBox(entries, 2.02, 0.07, 0.24, dark, 0, 1.62, 0);
  // Center plaque
  pushBox(entries, 0.16, 0.24, 0.10, dark, 0, 1.35, 0);
  return redshiftMergeColoredGeos(entries);
}

// 11. Stonehenge (England)
export function worldBuildStonehengeGeo() {
  const entries = [];
  const stone = 0x9ca3af;
  const dark = 0x6b7280;

  const count = 6;
  for (let i = 0; i < count; i++) {
    const a = (i * Math.PI * 2) / count;
    const x = Math.cos(a) * 0.78;
    const z = Math.sin(a) * 0.78;
    pushBox(entries, 0.22, 0.78, 0.16, i % 2 === 0 ? stone : dark, x, 0.39, z, 0, -a + Math.PI * 0.5, 0);
    if (i < 4) {
      const a2 = ((i + 0.5) * Math.PI * 2) / count;
      pushBox(entries, 0.68, 0.14, 0.20, stone, Math.cos(a2) * 0.78, 0.84, Math.sin(a2) * 0.78, 0, -a2 + Math.PI * 0.5, 0);
    }
  }
  return redshiftMergeColoredGeos(entries);
}

// 12. Parthenon (Athens)
export function worldBuildParthenonGeo() {
  const entries = [];
  const marble = 0xe7e5e4;
  const trim = 0xd6d3d1;

  pushBox(entries, 1.75, 0.18, 1.05, trim, 0, 0.09, 0);
  // Columns along front & back edges
  for (let x = -0.72; x <= 0.73; x += 0.36) {
    pushCyl(entries, 0.06, 0.07, 0.78, 8, marble, x, 0.57, 0.42);
    pushCyl(entries, 0.06, 0.07, 0.78, 8, marble, x, 0.57, -0.42);
  }
  // Inner cella & entablature
  pushBox(entries, 1.15, 0.68, 0.52, trim, 0, 0.52, 0);
  pushBox(entries, 1.72, 0.14, 1.02, marble, 0, 1.03, 0);
  // Low triangular pediment roof
  pushBox(entries, 1.72, 0.16, 0.62, trim, 0, 1.15, 0.18, 0.32, 0, 0);
  pushBox(entries, 1.72, 0.16, 0.62, trim, 0, 1.15, -0.18, -0.32, 0, 0);
  return redshiftMergeColoredGeos(entries);
}

// 13. Machu Picchu (Peru)
export function worldBuildMachuPicchuGeo() {
  const entries = [];
  const grass = 0x4d7c0f;
  const stone = 0x9ca3af;
  const peak = 0x57534e;

  // Stepped terraces
  pushBox(entries, 1.70, 0.24, 1.20, grass, 0, 0.12, 0);
  pushBox(entries, 1.30, 0.24, 0.90, stone, -0.12, 0.36, 0.06);
  pushBox(entries, 0.92, 0.24, 0.64, grass, -0.22, 0.60, 0.08);
  // Huayna Picchu peak behind
  pushCyl(entries, 0.16, 0.52, 1.35, 6, peak, 0.48, 0.78, -0.22);
  // Tiny stone huts
  pushBox(entries, 0.26, 0.18, 0.22, stone, -0.28, 0.81, 0.10);
  pushBox(entries, 0.22, 0.16, 0.20, stone, 0.0, 0.57, 0.16);
  return redshiftMergeColoredGeos(entries);
}

// 14. Burj Khalifa (Dubai)
export function worldBuildBurjKhalifaGeo() {
  const entries = [];
  const glass = 0x93c5fd;
  const silver = 0xe2e8f0;

  pushCyl(entries, 0.36, 0.46, 0.70, 6, glass, 0, 0.35, 0);
  pushCyl(entries, 0.26, 0.34, 0.65, 6, silver, 0, 1.02, 0);
  pushCyl(entries, 0.18, 0.24, 0.62, 6, glass, 0, 1.66, 0);
  pushCyl(entries, 0.11, 0.16, 0.58, 6, silver, 0, 2.26, 0);
  pushCyl(entries, 0.05, 0.09, 0.50, 6, glass, 0, 2.80, 0);
  pushCyl(entries, 0.015, 0.03, 0.46, 6, silver, 0, 3.28, 0);
  return redshiftMergeColoredGeos(entries);
}

// 15. Empire State Building (New York)
export function worldBuildEmpireStateGeo() {
  const entries = [];
  const limestone = 0xd1d5db;
  const accent = 0x9ca3af;

  pushBox(entries, 0.92, 0.48, 0.64, accent, 0, 0.24, 0);
  pushBox(entries, 0.66, 0.86, 0.52, limestone, 0, 0.91, 0);
  pushBox(entries, 0.46, 0.84, 0.40, limestone, 0, 1.76, 0);
  pushBox(entries, 0.30, 0.36, 0.28, accent, 0, 2.36, 0);
  pushCyl(entries, 0.02, 0.07, 0.58, 8, 0xe5e7eb, 0, 2.83, 0);
  return redshiftMergeColoredGeos(entries);
}

// 16. Mount Everest (Nepal / Tibet)
export function worldBuildMountEverestGeo() {
  const entries = [];
  const rock = 0x57534e;
  const darkRock = 0x44403c;
  const snow = 0xf8fafc;
  const ice = 0xe2e8f0;

  // Broad dark rock base ridges
  pushCyl(entries, 0.45, 1.35, 0.65, 6, darkRock, 0, 0.325, 0);
  pushCyl(entries, 0.25, 0.85, 0.55, 5, rock, -0.45, 0.275, 0.20, 0, 0.4, 0.1);
  pushCyl(entries, 0.20, 0.72, 0.48, 5, rock, 0.48, 0.24, -0.18, 0, -0.5, -0.1);
  // Steep snow-capped summit pyramid
  pushCyl(entries, 0.04, 0.62, 1.35, 5, snow, 0, 1.25, 0, 0, 0.2, 0);
  pushCyl(entries, 0.03, 0.42, 0.95, 4, ice, -0.22, 0.95, 0.10, 0.08, 0.6, 0.12);
  return redshiftMergeColoredGeos(entries);
}

// 17. Mount Kilimanjaro (Tanzania)
export function worldBuildMountKilimanjaroGeo() {
  const entries = [];
  const grass = 0x4d7c0f;
  const rock = 0x57534e;
  const snow = 0xf1f5f9;

  // Wide volcanic slope + green foothill skirt
  pushCyl(entries, 0.88, 1.35, 0.32, 8, grass, 0, 0.16, 0);
  pushCyl(entries, 0.54, 0.92, 0.64, 8, rock, 0, 0.62, 0);
  // Broad flat-topped snow cap (Kibo crater rim)
  pushCyl(entries, 0.36, 0.56, 0.32, 8, snow, 0, 1.08, 0);
  pushCyl(entries, 0.22, 0.32, 0.08, 8, rock, 0, 1.24, 0);
  return redshiftMergeColoredGeos(entries);
}
