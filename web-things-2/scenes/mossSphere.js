// ============================================================================
// mossSphere — Reusable Class I Goldberg hex-sphere geometry builder
// Detail level L (0, 1, 2, ...) is GP(L+1, 0) (pointy-top, pentagon edges facing).
// Faces = 10 * (L+1)^2 + 2. Hexes between neighboring pentagons = L.
// Returns { geometry, edgesGeo, faces } so callers can attach any material
// and drop the result into any Three.js scene.
// ============================================================================
import * as THREE from '../../vendor/three/three.module.min.js';
import { IVY_EARTH_W, IVY_EARTH_H, IVY_EARTH_BIOMES, ivyGetEarthGrid } from './ivyEarthData.js';

export function mossBuildSphere(level, radius, options = {}) {
  const L = Math.max(0, Math.floor(level));
  const m = L + 1;
  const earthGrid = ivyGetEarthGrid();
  const biomeCols = IVY_EARTH_BIOMES.map((b) => new THREE.Color(b.hex));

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

  const icoFaces = [];
  for (let i = 0; i < 5; i++) {
    const iNext = (i + 1) % 5;
    icoFaces.push([0, 1 + i, 1 + iNext]);
    icoFaces.push([1 + i, 6 + i, 1 + iNext]);
    icoFaces.push([6 + i, 6 + iNext, 1 + iNext]);
    icoFaces.push([11, 6 + iNext, 6 + i]);
  }

  const verts = [];
  const vertMap = new Map();
  const addVert = (x, y, z) => {
    const len = Math.hypot(x, y, z);
    const nx = x / len, ny = y / len, nz = z / len;
    const key = `${Math.round(nx * 1e5)},${Math.round(ny * 1e5)},${Math.round(nz * 1e5)}`;
    const existing = vertMap.get(key);
    if (existing !== undefined) return existing;
    const idx = verts.length;
    verts.push([nx, ny, nz]);
    vertMap.set(key, idx);
    return idx;
  };

  const primalTris = [];
  for (let f = 0; f < icoFaces.length; f++) {
    const [ia, ib, ic] = icoFaces[f];
    const A = icoVerts[ia], B = icoVerts[ib], C = icoVerts[ic];
    const grid = new Array(m + 1);
    for (let i = 0; i <= m; i++) {
      grid[i] = new Array(m - i + 1);
      for (let j = 0; j <= m - i; j++) {
        const k = m - i - j;
        grid[i][j] = addVert(
          (k * A[0] + i * B[0] + j * C[0]) / m,
          (k * A[1] + i * B[1] + j * C[1]) / m,
          (k * A[2] + i * B[2] + j * C[2]) / m
        );
      }
    }
    for (let i = 0; i < m; i++) {
      for (let j = 0; j < m - i; j++) {
        primalTris.push([grid[i][j], grid[i + 1][j], grid[i][j + 1]]);
        if (i + j + 1 < m) {
          primalTris.push([grid[i + 1][j], grid[i + 1][j + 1], grid[i][j + 1]]);
        }
      }
    }
  }

  const dualVerts = new Array(primalTris.length);
  const incident = Array.from({ length: verts.length }, () => []);
  for (let t = 0; t < primalTris.length; t++) {
    const [v0, v1, v2] = primalTris[t];
    const p0 = verts[v0], p1 = verts[v1], p2 = verts[v2];
    const cx = p0[0] + p1[0] + p2[0];
    const cy = p0[1] + p1[1] + p2[1];
    const cz = p0[2] + p1[2] + p2[2];
    const clen = Math.hypot(cx, cy, cz);
    dualVerts[t] = [(cx / clen) * radius, (cy / clen) * radius, (cz / clen) * radius];
    incident[v0].push(t);
    incident[v1].push(t);
    incident[v2].push(t);
  }

  let totalTris = 0;
  for (let v = 0; v < verts.length; v++) totalTris += incident[v].length;
  const posArr = new Float32Array(totalTris * 9);
  const normArr = new Float32Array(totalTris * 9);
  const colorArr = new Float32Array(totalTris * 9);
  const centerArr = new Float32Array(totalTris * 9);
  const edgeArr = [];
  const edgeToFaces = new Map();
  const faces = new Array(verts.length);
  let ptr = 0;
  const dualCount = dualVerts.length;
  const geomVerts = options.deformFn
    ? dualVerts.map((p) => options.deformFn(p[0], p[1], p[2], radius))
    : dualVerts;

  const sampleBiome = (nx, ny, nz) => {
    const clampedY = ny < -1 ? -1 : ny > 1 ? 1 : ny;
    const u = ((Math.atan2(nx, nz) / (Math.PI * 2)) + 1.5) % 1;
    const py = Math.min(IVY_EARTH_H - 1, Math.max(0, Math.floor((0.5 - Math.asin(clampedY) / Math.PI) * IVY_EARTH_H)));
    const px = Math.floor(u * IVY_EARTH_W) % IVY_EARTH_W;
    return earthGrid[py * IVY_EARTH_W + px];
  };

  for (let v = 0; v < verts.length; v++) {
    const ring = incident[v];
    const n = ring.length;
    const [vx, vy, vz] = verts[v];

    const rx = Math.abs(vy) < 0.9 ? 0 : 1;
    const ry = Math.abs(vy) < 0.9 ? 1 : 0;
    let ux = ry * vz;
    let uy = -rx * vz;
    let uz = rx * vy - ry * vx;
    const ulen = Math.hypot(ux, uy, uz);
    ux /= ulen; uy /= ulen; uz /= ulen;
    const wx = vy * uz - vz * uy;
    const wy = vz * ux - vx * uz;
    const wz = vx * uy - vy * ux;

    const ordered = ring
      .map((dIdx) => {
        const p = dualVerts[dIdx];
        return { dIdx, angle: Math.atan2(p[0] * wx + p[1] * wy + p[2] * wz, p[0] * ux + p[1] * uy + p[2] * uz) };
      })
      .sort((a, b) => a.angle - b.angle)
      .map((item) => item.dIdx);

    const p0 = dualVerts[ordered[0]];
    const p1 = dualVerts[ordered[1]];
    const p2 = dualVerts[ordered[2]];
    const e1x = p1[0] - p0[0], e1y = p1[1] - p0[1], e1z = p1[2] - p0[2];
    const e2x = p2[0] - p0[0], e2y = p2[1] - p0[1], e2z = p2[2] - p0[2];
    if (
      (e1y * e2z - e1z * e2y) * vx +
      (e1z * e2x - e1x * e2z) * vy +
      (e1x * e2y - e1y * e2x) * vz < 0
    ) {
      ordered.reverse();
    }

    let cx = 0, cy = 0, cz = 0;
    for (let i = 0; i < n; i++) {
      const p = geomVerts[ordered[i]];
      cx += p[0]; cy += p[1]; cz += p[2];
    }
    cx /= n; cy /= n; cz /= n;

    let nx = 0, ny = 0, nz = 0;
    for (let i = 0; i < n; i++) {
      const a = geomVerts[ordered[i]];
      const b = geomVerts[ordered[(i + 1) % n]];
      const ax = a[0] - cx, ay = a[1] - cy, az = a[2] - cz;
      const bx = b[0] - cx, by = b[1] - cy, bz = b[2] - cz;
      nx += ay * bz - az * by;
      ny += az * bx - ax * bz;
      nz += ax * by - ay * bx;
    }
    const nlen = Math.hypot(nx, ny, nz) || 1;
    nx /= nlen; ny /= nlen; nz /= nlen;

    const faceEdges = new Array(n);
    let inradiusSum = 0;
    const biomeId = sampleBiome(vx, vy, vz);
    const c = options.colorFn ? options.colorFn(vx, vy, vz) : (options.color ? options.color : biomeCols[biomeId]);

    for (let i = 0; i < n; i++) {
      const aIdx = ordered[i];
      const bIdx = ordered[(i + 1) % n];
      const a = geomVerts[aIdx];
      const b = geomVerts[bIdx];

      posArr[ptr]     = cx;   posArr[ptr + 1] = cy;   posArr[ptr + 2] = cz;
      posArr[ptr + 3] = a[0]; posArr[ptr + 4] = a[1]; posArr[ptr + 5] = a[2];
      posArr[ptr + 6] = b[0]; posArr[ptr + 7] = b[1]; posArr[ptr + 8] = b[2];

      normArr[ptr]     = nx; normArr[ptr + 1] = ny; normArr[ptr + 2] = nz;
      normArr[ptr + 3] = nx; normArr[ptr + 4] = ny; normArr[ptr + 5] = nz;
      normArr[ptr + 6] = nx; normArr[ptr + 7] = ny; normArr[ptr + 8] = nz;

      colorArr[ptr]     = c.r; colorArr[ptr + 1] = c.g; colorArr[ptr + 2] = c.b;
      colorArr[ptr + 3] = c.r; colorArr[ptr + 4] = c.g; colorArr[ptr + 5] = c.b;
      colorArr[ptr + 6] = c.r; colorArr[ptr + 7] = c.g; colorArr[ptr + 8] = c.b;

      centerArr[ptr]     = vx; centerArr[ptr + 1] = vy; centerArr[ptr + 2] = vz;
      centerArr[ptr + 3] = vx; centerArr[ptr + 4] = vy; centerArr[ptr + 5] = vz;
      centerArr[ptr + 6] = vx; centerArr[ptr + 7] = vy; centerArr[ptr + 8] = vz;
      ptr += 9;

      const mx = (a[0] + b[0]) * 0.5;
      const my = (a[1] + b[1]) * 0.5;
      const mz = (a[2] + b[2]) * 0.5;
      const dx = mx - cx, dy = my - cy, dz = mz - cz;
      const dlen = Math.hypot(dx, dy, dz) || 1;
      inradiusSum += dlen;

      const edgeRec = {
        mid: [mx, my, mz],
        outDir: [dx / dlen, dy / dlen, dz / dlen],
        neighborId: -1,
      };
      faceEdges[i] = edgeRec;

      const lo = aIdx < bIdx ? aIdx : bIdx;
      const hi = aIdx < bIdx ? bIdx : aIdx;
      const eKey = lo * dualCount + hi;
      const prev = edgeToFaces.get(eKey);
      if (prev === undefined) {
        edgeToFaces.set(eKey, { faceId: v, edgeIdx: i });
        edgeArr.push(a[0], a[1], a[2], b[0], b[1], b[2]);
      } else {
        edgeRec.neighborId = prev.faceId;
        faces[prev.faceId].edges[prev.edgeIdx].neighborId = v;
      }
    }

    faces[v] = {
      id: v,
      biomeId,
      center: [cx, cy, cz],
      normal: [nx, ny, nz],
      inradius: inradiusSum / n,
      edges: faceEdges,
    };
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(posArr, 3));
  geometry.setAttribute('normal', new THREE.BufferAttribute(normArr, 3));
  geometry.setAttribute('color', new THREE.BufferAttribute(colorArr, 3));
  geometry.setAttribute('faceCenter', new THREE.BufferAttribute(centerArr, 3));

  const edgesGeo = new THREE.BufferGeometry();
  edgesGeo.setAttribute('position', new THREE.Float32BufferAttribute(edgeArr, 3));

  return { geometry, edgesGeo, faces };
}
