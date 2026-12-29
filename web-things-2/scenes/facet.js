import * as THREE from '../../vendor/three/three.module.min.js';
import { Redshift, redshiftAnchorToFaceDir, redshiftSurfaceMatrixDir } from '../../redshift/index.js';
import { createMinifig, createMinifigMaterial, minifigGetCast } from '../../redshift/kit/minifig/index.js';
import { worldBuildPropGeo } from '../../redshift/kit/world/index.js';
import { APP_VERSION, APP_BUILD_TIME } from '../version.js';

const FACET_MIN_DEPTH = 0;
const FACET_MAX_DEPTH = 40;
const FACET_RADIUS = 0.75;

// 10-crayon pastel rainbow box (red -> orange -> yellow -> lime -> green -> teal -> sky -> indigo -> violet -> pink)
const PASTEL_CRAYONS = [
  0xf49797,
  0xf7b787,
  0xf7e287,
  0xcde88d,
  0x92de9e,
  0x87dfd4,
  0x8ec9f5,
  0xa3aef5,
  0xcaa0f2,
  0xf2a0cf,
].map((hex) => new THREE.Color(hex));

function facetClamp(v, lo, hi) {
  return Math.max(lo, Math.min(hi, v));
}

// Goldberg polyhedron generator:
// - Even depth (0, 2, 4, ...): Class I GP(m, 0) with m = depth / 2 + 1 (edge-to-edge pentagons)
// - Odd depth  (1, 3, 5, ...): Class II GP(k, k) with k = (depth + 1) / 2 (vertex-to-vertex pentagons)
// Built as the dual of a frequency-m geodesic icosahedron (plus one sqrt(3) refinement for Class II)
// with explicit per-face flat normals, pastel rainbow BFS vertex colors, and exact boundary edges.
function buildGoldbergGeometry(depth, radius) {
  const d = Math.max(0, Math.floor(depth));
  const isClass2 = (d & 1) === 1;
  const m = isClass2 ? (d + 1) >> 1 : (d >> 1) + 1;
  const gpLabel = isClass2 ? `GP(${m},${m})` : `GP(${m},0)`;
  // Polar-aligned regular icosahedron: vertices 0 and 11 sit on +Y (North) and -Y (South),
  // so the North and South Poles are always pentagons in both Class I and Class II.
  const yRing = 1 / Math.sqrt(5);
  const rRing = 2 / Math.sqrt(5);
  const step = (2 * Math.PI) / 5;
  const icoVerts = [[0, 1, 0]];
  for (let i = 0; i < 5; i++) {
    const a = i * step;
    icoVerts.push([rRing * Math.sin(a), yRing, rRing * Math.cos(a)]);
  }
  for (let i = 0; i < 5; i++) {
    const a = (i + 0.5) * step;
    icoVerts.push([rRing * Math.sin(a), -yRing, rRing * Math.cos(a)]);
  }
  icoVerts.push([0, -1, 0]);

  const H = Math.sqrt(3) / 2;
  const icoFaces = [];
  const icoFaces2D = [];
  for (let i = 0; i < 5; i++) {
    const iNext = (i + 1) % 5;
    icoFaces.push([0, 1 + i, 1 + iNext]);
    icoFaces2D.push([[i + 0.5, 1.5 * H], [i, 0.5 * H], [i + 1, 0.5 * H]]);

    icoFaces.push([1 + i, 6 + i, 1 + iNext]);
    icoFaces2D.push([[i, 0.5 * H], [i + 0.5, -0.5 * H], [i + 1, 0.5 * H]]);

    icoFaces.push([6 + i, 6 + iNext, 1 + iNext]);
    icoFaces2D.push([[i + 0.5, -0.5 * H], [i + 1.5, -0.5 * H], [i + 1, 0.5 * H]]);

    icoFaces.push([11, 6 + iNext, 6 + i]);
    icoFaces2D.push([[i + 1, -1.5 * H], [i + 1.5, -0.5 * H], [i + 0.5, -0.5 * H]]);
  }

  // Subdivide each icosahedron face with frequency m and deduplicate primal vertices
  let verts = [];
  const verts2D = [];
  const vertMap = new Map();
  const addVert = (x, y, z, x2, y2, allowPlace2D) => {
    const len = Math.hypot(x, y, z);
    const nx = x / len;
    const ny = y / len;
    const nz = z / len;
    const key = `${Math.round(nx * 1e5)},${Math.round(ny * 1e5)},${Math.round(nz * 1e5)}`;
    const existing = vertMap.get(key);
    if (existing !== undefined) {
      if (verts2D[existing] === null && allowPlace2D) {
        verts2D[existing] = [x2, y2];
      }
      return existing;
    }
    const idx = verts.length;
    verts.push([nx, ny, nz]);
    // Place North/South pole hexes on the leftmost teeth (i = 0)
    if (ny > 0.9999) verts2D.push([0.5, 1.5 * H]);
    else if (ny < -0.9999) verts2D.push([1.0, -1.5 * H]);
    else verts2D.push(allowPlace2D ? [x2, y2] : null);
    vertMap.set(key, idx);
    return idx;
  };

  let primalTris = [];
  const triCentroids2D = [];

  for (let f = 0; f < icoFaces.length; f++) {
    const triType = f % 4;
    const [ia, ib, ic] = icoFaces[f];
    const A = icoVerts[ia];
    const B = icoVerts[ib];
    const C = icoVerts[ic];
    const [A2, B2, C2] = icoFaces2D[f];

    // Grid of vertex indices and 2D net positions for this face: row i in [0..m], col j in [0..m-i]
    const grid = new Array(m + 1);
    const grid2D = new Array(m + 1);
    for (let i = 0; i <= m; i++) {
      grid[i] = new Array(m - i + 1);
      grid2D[i] = new Array(m - i + 1);
      for (let j = 0; j <= m - i; j++) {
        const k = m - i - j;
        const x = (k * A[0] + i * B[0] + j * C[0]) / m;
        const y = (k * A[1] + i * B[1] + j * C[1]) / m;
        const z = (k * A[2] + i * B[2] + j * C[2]) / m;
        const x2 = (k * A2[0] + i * B2[0] + j * C2[0]) / m;
        const y2 = (k * A2[1] + i * B2[1] + j * C2[1]) / m;
        // Uniform left-edge ownership on all 5 north/south sawtooth cuts:
        // skip the right cut edge of each tooth so it lands on the next tooth's left edge.
        const isRightCut =
          (triType === 0 && i === 0 && j > 0 && j < m) ||
          (triType === 3 && j === 0 && i > 0 && i < m);
        grid[i][j] = addVert(x, y, z, x2, y2, !isRightCut);
        grid2D[i][j] = [x2, y2];
      }
    }

    const pushPrimalTri = (i0, j0, i1, j1, i2, j2) => {
      primalTris.push([grid[i0][j0], grid[i1][j1], grid[i2][j2]]);
      const q0 = grid2D[i0][j0];
      const q1 = grid2D[i1][j1];
      const q2 = grid2D[i2][j2];
      triCentroids2D.push([(q0[0] + q1[0] + q2[0]) / 3, (q0[1] + q1[1] + q2[1]) / 3]);
    };

    for (let i = 0; i < m; i++) {
      for (let j = 0; j < m - i; j++) {
        pushPrimalTri(i, j, i + 1, j, i, j + 1);
        if (i + j + 1 < m) {
          pushPrimalTri(i + 1, j, i + 1, j + 1, i, j + 1);
        }
      }
    }
  }

  // For Class II GP(m, m), apply one sqrt(3) refinement step:
  // insert each triangle's normalized centroid and flip every primal edge to connect adjacent centroids.
  if (isClass2) {
    const origVertCount = verts.length;
    const edgeToTri = new Map();
    const recordDirEdge = (a, b, triIdx) => {
      edgeToTri.set(a * origVertCount + b, triIdx);
    };

    for (let t = 0; t < primalTris.length; t++) {
      const [v0, v1, v2] = primalTris[t];
      const p0 = verts[v0];
      const p1 = verts[v1];
      const p2 = verts[v2];
      const cx = p0[0] + p1[0] + p2[0];
      const cy = p0[1] + p1[1] + p2[1];
      const cz = p0[2] + p1[2] + p2[2];
      const clen = Math.hypot(cx, cy, cz);
      verts.push([cx / clen, cy / clen, cz / clen]);
      verts2D.push(triCentroids2D[t]);
      recordDirEdge(v0, v1, t);
      recordDirEdge(v1, v2, t);
      recordDirEdge(v2, v0, t);
    }

    const refinedTris = [];
    for (let t = 0; t < primalTris.length; t++) {
      const tri = primalTris[t];
      for (let e = 0; e < 3; e++) {
        const a = tri[e];
        const b = tri[(e + 1) % 3];
        if (a < b) {
          const tLeft = t;
          const tRight = edgeToTri.get(b * origVertCount + a);
          const cLeft = origVertCount + tLeft;
          const cRight = origVertCount + tRight;
          refinedTris.push([a, cRight, cLeft]);
          refinedTris.push([b, cLeft, cRight]);
        }
      }
    }
    primalTris = refinedTris;
  }

  // Build dual vertices, vertex->incident-triangle rings, and primal vertex (= dual face) adjacency
  const dualVerts = new Array(primalTris.length);
  const incident = Array.from({ length: verts.length }, () => []);
  const adj = Array.from({ length: verts.length }, () => new Set());

  for (let t = 0; t < primalTris.length; t++) {
    const [v0, v1, v2] = primalTris[t];
    const p0 = verts[v0];
    const p1 = verts[v1];
    const p2 = verts[v2];
    const cx = p0[0] + p1[0] + p2[0];
    const cy = p0[1] + p1[1] + p2[1];
    const cz = p0[2] + p1[2] + p2[2];
    const clen = Math.hypot(cx, cy, cz);
    dualVerts[t] = [(cx / clen) * radius, (cy / clen) * radius, (cz / clen) * radius];

    incident[v0].push(t);
    incident[v1].push(t);
    incident[v2].push(t);
    adj[v0].add(v1); adj[v1].add(v0);
    adj[v1].add(v2); adj[v2].add(v1);
    adj[v2].add(v0); adj[v0].add(v2);
  }

  // Multi-source BFS: graph distance from the 12 pentagon faces
  const dist = new Int32Array(verts.length);
  dist.fill(-1);
  const queue = [];
  for (let v = 0; v < verts.length; v++) {
    if (incident[v].length === 5) {
      dist[v] = 0;
      queue.push(v);
    }
  }
  for (let head = 0; head < queue.length; head++) {
    const u = queue[head];
    const nextD = dist[u] + 1;
    for (const nb of adj[u]) {
      if (dist[nb] === -1) {
        dist[nb] = nextD;
        queue.push(nb);
      }
    }
  }

  // Build polygonal faces (pentagons and hexagons) by sorting incident dual vertices CCW
  const posArr = [];
  const normArr = [];
  const colorArr = [];
  const edgeArr = [];
  const edgeSet = new Set();
  const faces = [];
  let pentCount = 0;
  let hexCount = 0;

  for (let v = 0; v < verts.length; v++) {
    const ring = incident[v];
    const n = ring.length;
    if (n === 5) pentCount++;
    else if (n === 6) hexCount++;

    const [vx, vy, vz] = verts[v];
    const c = PASTEL_CRAYONS[(dist[v] >= 0 ? dist[v] : 0) % PASTEL_CRAYONS.length];

    // Orthonormal tangent basis (u, w) around outward normal v
    const rx = Math.abs(vy) < 0.9 ? 0 : 1;
    const ry = Math.abs(vy) < 0.9 ? 1 : 0;
    const rz = 0;
    let ux = ry * vz - rz * vy;
    let uy = rz * vx - rx * vz;
    let uz = rx * vy - ry * vx;
    const ulen = Math.hypot(ux, uy, uz);
    ux /= ulen;
    uy /= ulen;
    uz /= ulen;
    const wx = vy * uz - vz * uy;
    const wy = vz * ux - vx * uz;
    const wz = vx * uy - vy * ux;

    const ordered = ring
      .map((dIdx) => {
        const p = dualVerts[dIdx];
        const angle = Math.atan2(p[0] * wx + p[1] * wy + p[2] * wz, p[0] * ux + p[1] * uy + p[2] * uz);
        return { dIdx, angle };
      })
      .sort((a, b) => a.angle - b.angle)
      .map((item) => item.dIdx);

    // Ensure CCW winding relative to outward primal vertex direction
    const p0 = dualVerts[ordered[0]];
    const p1 = dualVerts[ordered[1]];
    const p2 = dualVerts[ordered[2]];
    const e1x = p1[0] - p0[0], e1y = p1[1] - p0[1], e1z = p1[2] - p0[2];
    const e2x = p2[0] - p0[0], e2y = p2[1] - p0[1], e2z = p2[2] - p0[2];
    const crossDot =
      (e1y * e2z - e1z * e2y) * vx +
      (e1z * e2x - e1x * e2z) * vy +
      (e1x * e2y - e1y * e2x) * vz;
    if (crossDot < 0) ordered.reverse();

    // Polygon center (average of vertices) and Newell normal for uniform flat shading
    let cx = 0, cy = 0, cz = 0;
    for (let i = 0; i < n; i++) {
      const p = dualVerts[ordered[i]];
      cx += p[0];
      cy += p[1];
      cz += p[2];
    }
    cx /= n;
    cy /= n;
    cz /= n;

    let nx = 0, ny = 0, nz = 0;
    for (let i = 0; i < n; i++) {
      const a = dualVerts[ordered[i]];
      const b = dualVerts[ordered[(i + 1) % n]];
      const ax = a[0] - cx, ay = a[1] - cy, az = a[2] - cz;
      const bx = b[0] - cx, by = b[1] - cy, bz = b[2] - cz;
      nx += ay * bz - az * by;
      ny += az * bx - ax * bz;
      nz += ax * by - ay * bx;
    }
    const nlen = Math.hypot(nx, ny, nz) || 1;
    nx /= nlen;
    ny /= nlen;
    nz /= nlen;

    // Face inradius + unit tangent directions from center toward each of the face's 5 or 6 edge midpoints
    let inradiusSum = 0;
    const edgeDirs = new Array(n);
    for (let i = 0; i < n; i++) {
      const a = dualVerts[ordered[i]];
      const b = dualVerts[ordered[(i + 1) % n]];
      const mx = (a[0] + b[0]) * 0.5 - cx;
      const my = (a[1] + b[1]) * 0.5 - cy;
      const mz = (a[2] + b[2]) * 0.5 - cz;
      const mlen = Math.hypot(mx, my, mz) || 1;
      inradiusSum += mlen;
      edgeDirs[i] = [mx / mlen, my / mlen, mz / mlen];
    }
    faces.push({
      id: v,
      kind: n === 5 ? 'pent' : 'hex',
      center: [cx, cy, cz],
      normal: [nx, ny, nz],
      inradius: inradiusSum / n,
      edgeDirs,
      neighbors: Array.from(adj[v]),
      distFromPent: dist[v],
    });

    // Fan-triangulate from polygon center with shared flat face normal and pastel crayon color
    for (let i = 0; i < n; i++) {
      const aIdx = ordered[i];
      const bIdx = ordered[(i + 1) % n];
      const a = dualVerts[aIdx];
      const b = dualVerts[bIdx];

      posArr.push(cx, cy, cz, a[0], a[1], a[2], b[0], b[1], b[2]);
      normArr.push(nx, ny, nz, nx, ny, nz, nx, ny, nz);
      colorArr.push(c.r, c.g, c.b, c.r, c.g, c.b, c.r, c.g, c.b);

      // Deduplicated polygon boundary edge
      const lo = aIdx < bIdx ? aIdx : bIdx;
      const hi = aIdx < bIdx ? bIdx : aIdx;
      const eKey = lo * dualVerts.length + hi;
      if (!edgeSet.has(eKey)) {
        edgeSet.add(eKey);
        edgeArr.push(a[0], a[1], a[2], b[0], b[1], b[2]);
      }
    }
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(posArr, 3));
  geometry.setAttribute('normal', new THREE.Float32BufferAttribute(normArr, 3));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colorArr, 3));

  const edgesGeo = new THREE.BufferGeometry();
  edgesGeo.setAttribute('position', new THREE.Float32BufferAttribute(edgeArr, 3));

  // Build vertical interrupted icosahedral flat map (5 north/south sawtooth teeth, all faces as regular hexes)
  const mapScale = 0.85;
  const mapCenterX = 2.75;
  const mapCenterY = 0;
  const hexR = (isClass2 ? 1 / (3 * m) : 1 / (m * Math.sqrt(3))) * mapScale;
  const angleOffset = isClass2 ? 0 : Math.PI / 6; // Class I pointy-top, Class II flat-top
  const hexOffX = new Array(6);
  const hexOffY = new Array(6);
  for (let s = 0; s < 6; s++) {
    const a = angleOffset + (s * Math.PI) / 3;
    hexOffX[s] = hexR * Math.cos(a);
    hexOffY[s] = hexR * Math.sin(a);
  }

  const mapPosArr = [];
  const mapNormArr = [];
  const mapColorArr = [];
  const mapEdgeArr = [];
  const mapEdgeSet = new Set();

  for (let v = 0; v < verts.length; v++) {
    const p2 = verts2D[v];
    const mx = (p2[0] - mapCenterX) * mapScale;
    const my = (p2[1] - mapCenterY) * mapScale;
    const c = PASTEL_CRAYONS[(dist[v] >= 0 ? dist[v] : 0) % PASTEL_CRAYONS.length];

    for (let s = 0; s < 6; s++) {
      const sNext = (s + 1) % 6;
      const ax = mx + hexOffX[s];
      const ay = my + hexOffY[s];
      const bx = mx + hexOffX[sNext];
      const by = my + hexOffY[sNext];

      mapPosArr.push(mx, my, 0, ax, ay, 0, bx, by, 0);
      mapNormArr.push(0, 0, 1, 0, 0, 1, 0, 0, 1);
      mapColorArr.push(c.r, c.g, c.b, c.r, c.g, c.b, c.r, c.g, c.b);

      const qax = Math.round(ax * 1e4);
      const qay = Math.round(ay * 1e4);
      const qbx = Math.round(bx * 1e4);
      const qby = Math.round(by * 1e4);
      const eKey =
        qax < qbx || (qax === qbx && qay < qby)
          ? `${qax},${qay}|${qbx},${qby}`
          : `${qbx},${qby}|${qax},${qay}`;
      if (!mapEdgeSet.has(eKey)) {
        mapEdgeSet.add(eKey);
        mapEdgeArr.push(ax, ay, 0, bx, by, 0);
      }
    }
  }

  const mapGeo = new THREE.BufferGeometry();
  mapGeo.setAttribute('position', new THREE.Float32BufferAttribute(mapPosArr, 3));
  mapGeo.setAttribute('normal', new THREE.Float32BufferAttribute(mapNormArr, 3));
  mapGeo.setAttribute('color', new THREE.Float32BufferAttribute(mapColorArr, 3));

  const mapEdgesGeo = new THREE.BufferGeometry();
  mapEdgesGeo.setAttribute('position', new THREE.Float32BufferAttribute(mapEdgeArr, 3));

  return {
    geometry,
    edgesGeo,
    mapGeo,
    mapEdgesGeo,
    faces,
    gpLabel,
    faceCount: verts.length,
    pentCount,
    hexCount,
  };
}

// World prop variants available to scatter across non-adjacent Facet hexes (via InstancedMesh)
const FACET_WORLD_CATALOG = [
  { key: 'tallGrass',     type: 'tallGrass' },
  { key: 'flowers',       type: 'flowers' },
  { key: 'mushroom',      type: 'mushroom' },
  { key: 'flatTurf',      type: 'flatTurf' },
  { key: 'marsh',         type: 'marsh' },
  { key: 'fern',          type: 'fern' },
  { key: 'pebbles',       type: 'pebbles' },
  { key: 'littleRock',    type: 'littleRock' },
  { key: 'rockCluster',   type: 'rockCluster' },
  { key: 'flatStone',     type: 'flatStone' },
  { key: 'fallenLog',     type: 'fallenLog' },
  { key: 'pine_summer',   type: 'pine',    opts: { biome: 'summer' } },
  { key: 'oak_summer',    type: 'oak',     opts: { biome: 'summer' } },
  { key: 'oak_spring',    type: 'oak',     opts: { biome: 'spring' } },
  { key: 'oak_autumn',    type: 'oak',     opts: { biome: 'autumn' } },
  { key: 'pine_snow',     type: 'pine',    opts: { biome: 'snow' } },
  { key: 'cypress',       type: 'cypress', opts: { biome: 'summer' } },
  { key: 'stump',         type: 'stump',   opts: { biome: 'summer' } },
  { key: 'shed',          type: 'shed' },
  { key: 'villageHouseA', type: 'villageHouseA' },
  { key: 'villageHouseB', type: 'villageHouseB' },
  { key: 'hall',          type: 'hall' },
  { key: 'niceHouse',     type: 'niceHouse' },
  { key: 'lab',           type: 'lab' },
];
const FACET_MAX_WORLD_PROPS = 100;

function facetRng(seed) {
  let a = (seed >>> 0) || 1;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export class FacetScene {
  constructor(ctx) {
    this.ctx = ctx;
    this.rs = new Redshift(ctx, {
      version: APP_VERSION,
      buildTime: APP_BUILD_TIME,
      background: '#0f3b44',
      cameraTarget: [0, 2, 0],
      embedText: '3D hex sphere',
    });

    if (this.rs.isEmbed) return;

    // Goldberg polyhedron centered at (0, 2, 0), restoring persisted depth if valid
    const savedDepth =
      ctx.saved && typeof ctx.saved.depth === 'number' && Number.isFinite(ctx.saved.depth)
        ? facetClamp(Math.round(ctx.saved.depth), FACET_MIN_DEPTH, FACET_MAX_DEPTH)
        : 1;
    this.depth = savedDepth;
    this.faceCount = 0;
    this.pentCount = 0;
    this.hexCount = 0;

    const initial = buildGoldbergGeometry(this.depth, FACET_RADIUS);
    this.geometry = initial.geometry;
    this.edgesGeo = initial.edgesGeo;
    this.mapGeo = initial.mapGeo;
    this.mapEdgesGeo = initial.mapEdgesGeo;
    this.faces = initial.faces;
    this.gpLabel = initial.gpLabel;
    this.faceCount = initial.faceCount;
    this.pentCount = initial.pentCount;
    this.hexCount = initial.hexCount;

    this.material = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      vertexColors: true,
      roughness: 0.45,
      metalness: 0.0,
      flatShading: false,
      polygonOffset: true,
      polygonOffsetFactor: 1,
      polygonOffsetUnits: 1,
    });
    this.solid = new THREE.Mesh(this.geometry, this.material);
    this.solid.position.set(0, 2, 0);
    this.solid.rotation.set(0, 0, 0);

    // Delicate gray lines along all pentagon/hexagon boundary edges
    this.edgesMat = new THREE.LineBasicMaterial({
      color: 0x6b7280,
      transparent: true,
      opacity: 0.72,
    });
    this.edgesLines = new THREE.LineSegments(this.edgesGeo, this.edgesMat);
    this.edgesLines.scale.setScalar(1.002);
    this.solid.add(this.edgesLines);

    // Container for 12 pentagon minifigures + up to 100 non-adjacent instanced world props
    this.figuresGroup = new THREE.Group();
    this.solid.add(this.figuresGroup);
    this.propsGroup = new THREE.Group();
    this.figuresGroup.add(this.propsGroup);
    this._figures = [];
    this._sharedKitMat = null;
    this._propGeoCache = new Map();
    this._placedPropCount = 0;
    this._figDisposables = { geometries: [], materials: [] };
    this._animTime = 0;

    this.rs.scene.add(this.solid);

    // Vertical interrupted icosahedral flat map placed behind the sphere at z = -2
    this.mapMaterial = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      vertexColors: true,
      roughness: 0.5,
      metalness: 0.0,
      side: THREE.DoubleSide,
      polygonOffset: true,
      polygonOffsetFactor: 1,
      polygonOffsetUnits: 1,
    });
    this.flatMap = new THREE.Mesh(this.mapGeo, this.mapMaterial);
    this.flatMap.position.set(0, 2, -2);

    this.mapEdgesLines = new THREE.LineSegments(this.mapEdgesGeo, this.edgesMat);
    this.mapEdgesLines.position.z = 0.004;
    this.flatMap.add(this.mapEdgesLines);

    this.rs.scene.add(this.flatMap);

    this.showEdges = true;
    this.edgesLines.visible = this.showEdges;
    this.mapEdgesLines.visible = this.showEdges;
    this.showFigures = Boolean(ctx.saved && ctx.saved.figures);
    this.figuresGroup.visible = this.showFigures;
    this._minusBtn = null;
    this._plusBtn = null;
    this._depthValEl = null;

    const depthRow = document.createElement('div');
    depthRow.className = 'pd-etch-stepper';

    const minusBtn = document.createElement('button');
    minusBtn.type = 'button';
    minusBtn.className = 'pd-etch-btn pd-etch-step-btn';
    minusBtn.textContent = '−';
    minusBtn.addEventListener('click', () => {
      this._setDepth(this.depth - 1);
    });
    depthRow.appendChild(minusBtn);

    const depthVal = document.createElement('span');
    depthVal.className = 'pd-etch-step-val';
    depthVal.textContent = String(this.depth);
    depthRow.appendChild(depthVal);

    const plusBtn = document.createElement('button');
    plusBtn.type = 'button';
    plusBtn.className = 'pd-etch-btn pd-etch-step-btn';
    plusBtn.textContent = '+';
    plusBtn.addEventListener('click', () => {
      this._setDepth(this.depth + 1);
    });
    depthRow.appendChild(plusBtn);

    this._minusBtn = minusBtn;
    this._plusBtn = plusBtn;
    this._depthValEl = depthVal;
    this._syncDepthUi();
    this.rs.addControl(depthRow);

    const edgesBtn = document.createElement('button');
    edgesBtn.type = 'button';
    edgesBtn.className = 'pd-etch-btn pd-etch-toggle is-on';
    edgesBtn.textContent = 'Edges: On';
    edgesBtn.addEventListener('click', () => {
      this.showEdges = !this.showEdges;
      this.edgesLines.visible = this.showEdges;
      this.mapEdgesLines.visible = this.showEdges;
      edgesBtn.classList.toggle('is-on', this.showEdges);
      edgesBtn.textContent = this.showEdges ? 'Edges: On' : 'Edges: Off';
    });
    this.rs.addControl(edgesBtn);

    const figsBtn = document.createElement('button');
    figsBtn.type = 'button';
    figsBtn.className = `pd-etch-btn pd-etch-toggle${this.showFigures ? ' is-on' : ''}`;
    figsBtn.textContent = this.showFigures ? 'Figures: On' : 'Figures: Off';
    figsBtn.addEventListener('click', () => {
      this.showFigures = !this.showFigures;
      if (this.showFigures) {
        this._ensureFigures();
        this._placeFiguresAndProps();
      }
      this.figuresGroup.visible = this.showFigures;
      figsBtn.classList.toggle('is-on', this.showFigures);
      figsBtn.textContent = this.showFigures ? 'Figures: On' : 'Figures: Off';
      this._saveState();
    });
    this.rs.addControl(figsBtn);

    if (this.showFigures) {
      this._ensureFigures();
      this._placeFiguresAndProps();
    }
  }

  _saveState() {
    this.ctx.pulsar.save({ depth: this.depth, figures: this.showFigures });
  }

  _ensureFigures() {
    if (this._figures.length > 0) return;
    this._sharedKitMat = createMinifigMaterial(this._figDisposables);
    const shadowGeo = new THREE.CircleGeometry(0.28, 14);
    const shadowMat = new THREE.MeshBasicMaterial({
      color: 0x0f172a,
      transparent: true,
      opacity: 0.34,
      depthWrite: false,
    });
    this._figDisposables.geometries.push(shadowGeo);
    this._figDisposables.materials.push(shadowMat);

    const cast = minifigGetCast(12);
    for (let i = 0; i < cast.length; i++) {
      const fig = createMinifig(cast[i], this._sharedKitMat, this._figDisposables);
      const shadow = new THREE.Mesh(shadowGeo, shadowMat);
      shadow.rotation.x = -Math.PI / 2;
      shadow.scale.set(1.02, 0.80, 1.0);
      shadow.position.set(0, 0.008, 0.02);
      fig.root.add(shadow);

      this.figuresGroup.add(fig.root);
      this._figures.push(fig);
    }
  }

  _getPropGeo(entry) {
    let geo = this._propGeoCache.get(entry.key);
    if (!geo) {
      geo = worldBuildPropGeo(entry.type, entry.opts);
      this._propGeoCache.set(entry.key, geo);
      this._figDisposables.geometries.push(geo);
    }
    return geo;
  }

  _clearProps() {
    if (!this.propsGroup) {
      this._placedPropCount = 0;
      return;
    }
    while (this.propsGroup.children.length > 0) {
      this.propsGroup.remove(this.propsGroup.children[0]);
    }
    this._placedPropCount = 0;
  }

  _placeFiguresAndProps() {
    if (this._figures.length === 0 || !this.faces) return;
    const rand = facetRng(this.depth * 9973 + 137);

    // 1. Place the 12 Gable minifigs on the 12 pentagons, each facing a random edge
    const pents = [];
    const available = new Set();
    const pool = [];
    for (let i = 0; i < this.faces.length; i++) {
      const f = this.faces[i];
      if (f.kind === 'pent') {
        pents.push(f);
      } else {
        available.add(f.id);
        pool.push(f.id);
      }
    }

    const figCount = Math.min(this._figures.length, pents.length);
    for (let i = 0; i < figCount; i++) {
      const face = pents[i];
      const fig = this._figures[i];
      const figScale = face.inradius * 1.15;
      const edgeDir = face.edgeDirs[Math.floor(rand() * face.edgeDirs.length)];
      redshiftAnchorToFaceDir(fig.root, face.center, face.normal, edgeDir, figScale);
      // Mark all neighbors of every pentagon figure as off-limits
      for (const nb of face.neighbors) {
        available.delete(nb);
      }
    }

    // 2. Scatter up to 100 world props on non-adjacent available hexes, each facing a random edge
    this._clearProps();
    const buckets = new Map(); // catalogIdx -> Matrix4[]
    let placed = 0;

    while (placed < FACET_MAX_WORLD_PROPS && available.size > 0 && pool.length > 0) {
      const pickIdx = Math.floor(rand() * pool.length);
      const faceId = pool[pickIdx];
      // O(1) swap-pop from candidate pool
      pool[pickIdx] = pool[pool.length - 1];
      pool.pop();
      if (!available.has(faceId)) continue;

      // Mark this hex and all of its neighbors off-limits
      const face = this.faces[faceId];
      available.delete(faceId);
      for (const nb of face.neighbors) {
        available.delete(nb);
      }

      const catIdx = Math.floor(rand() * FACET_WORLD_CATALOG.length);
      const edgeDir = face.edgeDirs[Math.floor(rand() * face.edgeDirs.length)];
      const propScale = face.inradius * 1.15;
      const mat = redshiftSurfaceMatrixDir(face.center, face.normal, edgeDir, propScale);
      let list = buckets.get(catIdx);
      if (!list) {
        list = [];
        buckets.set(catIdx, list);
      }
      list.push(mat);
      placed++;
    }

    // 3. Emit 1 InstancedMesh per used world prop variant (tiny draw calls!)
    for (const [catIdx, matrices] of buckets.entries()) {
      const entry = FACET_WORLD_CATALOG[catIdx];
      const geo = this._getPropGeo(entry);
      const inst = new THREE.InstancedMesh(geo, this._sharedKitMat, matrices.length);
      for (let i = 0; i < matrices.length; i++) {
        inst.setMatrixAt(i, matrices[i]);
      }
      inst.instanceMatrix.needsUpdate = true;
      this.propsGroup.add(inst);
    }
    this._placedPropCount = placed;
  }

  _syncDepthUi() {
    if (this._depthValEl) this._depthValEl.textContent = String(this.depth);
    if (this._minusBtn) this._minusBtn.disabled = this.depth <= FACET_MIN_DEPTH;
    if (this._plusBtn) this._plusBtn.disabled = this.depth >= FACET_MAX_DEPTH;
  }

  _setDepth(nextDepth) {
    const clamped = facetClamp(Math.round(nextDepth), FACET_MIN_DEPTH, FACET_MAX_DEPTH);
    if (clamped === this.depth) return;
    this.depth = clamped;
    this._syncDepthUi();
    this._saveState();

    const next = buildGoldbergGeometry(this.depth, FACET_RADIUS);
    const oldGeo = this.geometry;
    const oldEdgesGeo = this.edgesGeo;
    const oldMapGeo = this.mapGeo;
    const oldMapEdgesGeo = this.mapEdgesGeo;

    this.geometry = next.geometry;
    this.edgesGeo = next.edgesGeo;
    this.mapGeo = next.mapGeo;
    this.mapEdgesGeo = next.mapEdgesGeo;
    this.faces = next.faces;
    this.gpLabel = next.gpLabel;
    this.faceCount = next.faceCount;
    this.pentCount = next.pentCount;
    this.hexCount = next.hexCount;

    this.solid.geometry = this.geometry;
    this.edgesLines.geometry = this.edgesGeo;
    this.flatMap.geometry = this.mapGeo;
    this.mapEdgesLines.geometry = this.mapEdgesGeo;

    if (this.showFigures) {
      this._placeFiguresAndProps();
    }

    if (oldGeo) oldGeo.dispose();
    if (oldEdgesGeo) oldEdgesGeo.dispose();
    if (oldMapGeo) oldMapGeo.dispose();
    if (oldMapEdgesGeo) oldMapEdgesGeo.dispose();
  }

  draw(dt) {
    if (this.showFigures && this._figures.length > 0) {
      this._animTime += Math.min(dt, 0.05);
      for (const fig of this._figures) {
        fig.update(this._animTime);
      }
    }
    const infoLines = [
      this.gpLabel,
      `${this.faceCount}f (${this.pentCount}p, ${this.hexCount}h)`,
    ];
    if (this.showFigures) {
      infoLines.push(`${this._figures.length} figs · ${this._placedPropCount} props`);
    }
    this.rs.frame(dt, { infoLines });
  }

  destroy() {
    this._clearProps();
    if (this._propGeoCache) this._propGeoCache.clear();
    if (this._figDisposables) {
      for (const g of this._figDisposables.geometries) g.dispose();
      for (const m of this._figDisposables.materials) m.dispose();
      this._figDisposables = null;
    }
    this._figures = [];
    this._sharedKitMat = null;
    if (this.edgesGeo) {
      this.edgesGeo.dispose();
      this.edgesGeo = null;
    }
    if (this.edgesMat) {
      this.edgesMat.dispose();
      this.edgesMat = null;
    }
    if (this.mapGeo) {
      this.mapGeo.dispose();
      this.mapGeo = null;
    }
    if (this.mapEdgesGeo) {
      this.mapEdgesGeo.dispose();
      this.mapEdgesGeo = null;
    }
    if (this.mapMaterial) {
      this.mapMaterial.dispose();
      this.mapMaterial = null;
    }
    if (this.geometry) {
      this.geometry.dispose();
      this.geometry = null;
    }
    if (this.material) {
      this.material.dispose();
      this.material = null;
    }
    if (this.rs) {
      this.rs.destroy();
      this.rs = null;
    }
  }
}
