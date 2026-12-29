// ============================================================================
// Ivy — Earth Goldberg Sphere Scene (Clean Base Copy of Facet, No Ground Grid)
// ============================================================================
import * as THREE from '../../vendor/three/three.module.min.js';
import { Redshift } from '../../redshift/index.js';
import { APP_VERSION, APP_BUILD_TIME } from '../version.js';
import { IVY_EARTH_W, IVY_EARTH_H, IVY_EARTH_BIOMES, ivyGetEarthGrid } from './ivyEarthData.js';

const IVY_MIN_DEPTH = 0;
const IVY_MAX_DEPTH = 40;
const IVY_RADIUS = 0.75;

const IVY_EARTH_MAP_W = 4.64;
const IVY_EARTH_MAP_H = 2.32;
const IVY_BIOME_THREE_COLORS = IVY_EARTH_BIOMES.map((b) => new THREE.Color(b.hex));

function ivyClamp(v, lo, hi) {
  return Math.max(lo, Math.min(hi, v));
}

function ivyDirToUV(nx, ny, nz) {
  const lat = Math.asin(ivyClamp(ny, -1, 1));
  const lon = Math.atan2(nx, nz);
  const u = ((lon / (2 * Math.PI)) + 0.5 + 1) % 1;
  const v = 0.5 - lat / Math.PI;
  return [u, v];
}

function ivySampleBiomeAtDir(grid, nx, ny, nz) {
  const [u, v] = ivyDirToUV(nx, ny, nz);
  const px = Math.floor(u * IVY_EARTH_W) % IVY_EARTH_W;
  const py = ivyClamp(Math.floor(v * IVY_EARTH_H), 0, IVY_EARTH_H - 1);
  return grid[py * IVY_EARTH_W + px];
}

// Multi-sample majority vote (center + midpoints toward vertices) for crisp coastlines at every depth
function ivySampleFaceBiome(grid, vx, vy, vz, ordered, dualVerts, radius) {
  const votes = [0, 0, 0, 0, 0, 0, 0, 0];
  // Weight center sample slightly higher (2 votes) + 1 vote per midpoint toward each corner
  votes[ivySampleBiomeAtDir(grid, vx, vy, vz)] += 2;
  const invR = 1 / radius;
  for (let i = 0; i < ordered.length; i++) {
    const p = dualVerts[ordered[i]];
    const mx = vx * 0.5 + p[0] * invR * 0.5;
    const my = vy * 0.5 + p[1] * invR * 0.5;
    const mz = vz * 0.5 + p[2] * invR * 0.5;
    const ml = Math.hypot(mx, my, mz) || 1;
    votes[ivySampleBiomeAtDir(grid, mx / ml, my / ml, mz / ml)] += 1;
  }
  let best = 0;
  let bestVotes = -1;
  for (let b = 0; b < 8; b++) {
    if (votes[b] > bestVotes) {
      bestVotes = votes[b];
      best = b;
    }
  }
  return best;
}

function ivyBuildGoldbergGeometry(depth, radius) {
  const d = Math.max(0, Math.floor(depth));
  const isClass2 = (d & 1) === 1;
  const m = isClass2 ? (d + 1) >> 1 : (d >> 1) + 1;
  const gpLabel = isClass2 ? `GP(${m},${m})` : `GP(${m},0)`;
  const earthGrid = ivyGetEarthGrid();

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

  const dualVerts = new Array(primalTris.length);
  const incident = Array.from({ length: verts.length }, () => []);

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
  }

  const posArr = [];
  const normArr = [];
  const colorArr = [];
  const edgeArr = [];
  const edgeSet = new Set();
  const earthEdgeArr = [];
  const faceBiomes = new Uint8Array(verts.length);
  let pentCount = 0;
  let hexCount = 0;
  const invR = 1 / radius;

  for (let v = 0; v < verts.length; v++) {
    const ring = incident[v];
    const n = ring.length;
    if (n === 5) pentCount++;
    else if (n === 6) hexCount++;

    const [vx, vy, vz] = verts[v];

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

    // Sample Earth biome for this face (used on BOTH 3D globe AND flat hex map!)
    const biomeId = ivySampleFaceBiome(earthGrid, vx, vy, vz, ordered, dualVerts, radius);
    faceBiomes[v] = biomeId;
    const c = IVY_BIOME_THREE_COLORS[biomeId];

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

    for (let i = 0; i < n; i++) {
      const aIdx = ordered[i];
      const bIdx = ordered[(i + 1) % n];
      const a = dualVerts[aIdx];
      const b = dualVerts[bIdx];

      posArr.push(cx, cy, cz, a[0], a[1], a[2], b[0], b[1], b[2]);
      normArr.push(nx, ny, nz, nx, ny, nz, nx, ny, nz);
      colorArr.push(c.r, c.g, c.b, c.r, c.g, c.b, c.r, c.g, c.b);

      const lo = aIdx < bIdx ? aIdx : bIdx;
      const hi = aIdx < bIdx ? bIdx : aIdx;
      const eKey = lo * dualVerts.length + hi;
      if (!edgeSet.has(eKey)) {
        edgeSet.add(eKey);
        edgeArr.push(a[0], a[1], a[2], b[0], b[1], b[2]);
      }
    }

    // Project this face's polygon outline onto the 2:1 Earth map plane (local space)
    if (Math.abs(vy) > 0.999) {
      // North/South Pole pentagon: spans full width of the equirectangular map at its cap latitude
      let vSum = 0;
      for (let i = 0; i < n; i++) {
        const p = dualVerts[ordered[i]];
        const [, vp] = ivyDirToUV(p[0] * invR, p[1] * invR, p[2] * invR);
        vSum += vp;
      }
      const yCap = (0.5 - vSum / n) * IVY_EARTH_MAP_H;
      const halfW = IVY_EARTH_MAP_W * 0.5;
      earthEdgeArr.push(-halfW, yCap, 0, halfW, yCap, 0);
    } else {
      const [uCenter] = ivyDirToUV(vx, vy, vz);
      const pts2D = new Array(n);
      for (let i = 0; i < n; i++) {
        const p = dualVerts[ordered[i]];
        let [up, vp] = ivyDirToUV(p[0] * invR, p[1] * invR, p[2] * invR);
        // Unwrap relative to face center so edge hexes extend cleanly past left/right borders
        const du = up - uCenter;
        if (du > 0.5) up -= 1;
        else if (du < -0.5) up += 1;
        pts2D[i] = [(up - 0.5) * IVY_EARTH_MAP_W, (0.5 - vp) * IVY_EARTH_MAP_H];
      }
      for (let i = 0; i < n; i++) {
        const a2 = pts2D[i];
        const b2 = pts2D[(i + 1) % n];
        earthEdgeArr.push(a2[0], a2[1], 0, b2[0], b2[1], 0);
      }
    }
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(posArr, 3));
  geometry.setAttribute('normal', new THREE.Float32BufferAttribute(normArr, 3));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colorArr, 3));

  const edgesGeo = new THREE.BufferGeometry();
  edgesGeo.setAttribute('position', new THREE.Float32BufferAttribute(edgeArr, 3));

  const earthEdgesGeo = new THREE.BufferGeometry();
  earthEdgesGeo.setAttribute('position', new THREE.Float32BufferAttribute(earthEdgeArr, 3));

  // Vertical interrupted icosahedral flat hex map behind the globe (colored by Earth biomes!)
  const mapScale = 0.85;
  const mapCenterX = 2.75;
  const mapCenterY = 0;
  const hexR = (isClass2 ? 1 / (3 * m) : 1 / (m * Math.sqrt(3))) * mapScale;
  const angleOffset = isClass2 ? 0 : Math.PI / 6;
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
    const c = IVY_BIOME_THREE_COLORS[faceBiomes[v]];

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
    earthEdgesGeo,
    mapGeo,
    mapEdgesGeo,
    gpLabel,
    faceCount: verts.length,
    pentCount,
    hexCount,
  };
}

function ivyBuildEarthMapTexture() {
  const grid = ivyGetEarthGrid();
  const rgba = new Uint8Array(IVY_EARTH_W * IVY_EARTH_H * 4);
  for (let y = 0; y < IVY_EARTH_H; y++) {
    const srcRow = y * IVY_EARTH_W;
    // Flip Y so row 0 (North Pole) lands at v = 1 (+Y top of PlaneGeometry)
    const dstRow = (IVY_EARTH_H - 1 - y) * IVY_EARTH_W;
    for (let x = 0; x < IVY_EARTH_W; x++) {
      const rgb = IVY_EARTH_BIOMES[grid[srcRow + x]].rgb;
      const o = (dstRow + x) * 4;
      rgba[o] = rgb[0];
      rgba[o + 1] = rgb[1];
      rgba[o + 2] = rgb[2];
      rgba[o + 3] = 255;
    }
  }
  const tex = new THREE.DataTexture(rgba, IVY_EARTH_W, IVY_EARTH_H, THREE.RGBAFormat);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.magFilter = THREE.NearestFilter;
  tex.minFilter = THREE.NearestFilter;
  tex.generateMipmaps = false;
  tex.needsUpdate = true;
  return tex;
}

export class IvyScene {
  constructor(ctx) {
    this.ctx = ctx;
    this.rs = new Redshift(ctx, {
      version: APP_VERSION,
      buildTime: APP_BUILD_TIME,
      background: '#0b132b', // deep cosmic night-sky indigo
      cameraTarget: [0, 2, 0],
      defaultGround: false,
      embedText: '3D hex Earth',
    });

    if (this.rs.isEmbed) return;

    const savedDepth =
      ctx.saved && typeof ctx.saved.depth === 'number' && Number.isFinite(ctx.saved.depth)
        ? ivyClamp(Math.round(ctx.saved.depth), IVY_MIN_DEPTH, IVY_MAX_DEPTH)
        : 1;
    this.depth = savedDepth;

    const initial = ivyBuildGoldbergGeometry(this.depth, IVY_RADIUS);
    this.geometry = initial.geometry;
    this.edgesGeo = initial.edgesGeo;
    this.earthEdgesGeo = initial.earthEdgesGeo;
    this.mapGeo = initial.mapGeo;
    this.mapEdgesGeo = initial.mapEdgesGeo;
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

    this.edgesMat = new THREE.LineBasicMaterial({
      color: 0x6b7280,
      transparent: true,
      opacity: 0.72,
    });
    this.edgesLines = new THREE.LineSegments(this.edgesGeo, this.edgesMat);
    this.edgesLines.scale.setScalar(1.002);
    this.solid.add(this.edgesLines);

    this.rs.scene.add(this.solid);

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

    // 2:1 Equirectangular Earth color map right above the flat hex map at z = -2
    this.earthMapTex = ivyBuildEarthMapTexture();
    this.earthMapGeo = new THREE.PlaneGeometry(IVY_EARTH_MAP_W, IVY_EARTH_MAP_H);
    this.earthMapMat = new THREE.MeshStandardMaterial({
      map: this.earthMapTex,
      roughness: 0.55,
      metalness: 0.0,
      side: THREE.DoubleSide,
    });
    this.earthMapMesh = new THREE.Mesh(this.earthMapGeo, this.earthMapMat);
    this.earthMapMesh.position.set(0, 4.55, -2);

    // White projected hex/pentagon outlines overlaid on the Earth color map
    this.earthEdgesMat = new THREE.LineBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.75,
    });
    this.earthEdgesLines = new THREE.LineSegments(this.earthEdgesGeo, this.earthEdgesMat);
    this.earthEdgesLines.position.z = 0.006;
    this.earthMapMesh.add(this.earthEdgesLines);

    this.rs.scene.add(this.earthMapMesh);

    this.showEdges = true;
    this.edgesLines.visible = this.showEdges;
    this.mapEdgesLines.visible = this.showEdges;
    this.earthEdgesLines.visible = this.showEdges;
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
      this.earthEdgesLines.visible = this.showEdges;
      edgesBtn.classList.toggle('is-on', this.showEdges);
      edgesBtn.textContent = this.showEdges ? 'Edges: On' : 'Edges: Off';
    });
    this.rs.addControl(edgesBtn);
  }

  _syncDepthUi() {
    if (this._depthValEl) this._depthValEl.textContent = String(this.depth);
    if (this._minusBtn) this._minusBtn.disabled = this.depth <= IVY_MIN_DEPTH;
    if (this._plusBtn) this._plusBtn.disabled = this.depth >= IVY_MAX_DEPTH;
  }

  _setDepth(nextDepth) {
    const clamped = ivyClamp(Math.round(nextDepth), IVY_MIN_DEPTH, IVY_MAX_DEPTH);
    if (clamped === this.depth) return;
    this.depth = clamped;
    this._syncDepthUi();
    this.ctx.pulsar.save({ depth: this.depth });

    const next = ivyBuildGoldbergGeometry(this.depth, IVY_RADIUS);
    const oldGeo = this.geometry;
    const oldEdgesGeo = this.edgesGeo;
    const oldEarthEdgesGeo = this.earthEdgesGeo;
    const oldMapGeo = this.mapGeo;
    const oldMapEdgesGeo = this.mapEdgesGeo;

    this.geometry = next.geometry;
    this.edgesGeo = next.edgesGeo;
    this.earthEdgesGeo = next.earthEdgesGeo;
    this.mapGeo = next.mapGeo;
    this.mapEdgesGeo = next.mapEdgesGeo;
    this.gpLabel = next.gpLabel;
    this.faceCount = next.faceCount;
    this.pentCount = next.pentCount;
    this.hexCount = next.hexCount;

    this.solid.geometry = this.geometry;
    this.edgesLines.geometry = this.edgesGeo;
    this.earthEdgesLines.geometry = this.earthEdgesGeo;
    this.flatMap.geometry = this.mapGeo;
    this.mapEdgesLines.geometry = this.mapEdgesGeo;

    if (oldGeo) oldGeo.dispose();
    if (oldEdgesGeo) oldEdgesGeo.dispose();
    if (oldEarthEdgesGeo) oldEarthEdgesGeo.dispose();
    if (oldMapGeo) oldMapGeo.dispose();
    if (oldMapEdgesGeo) oldMapEdgesGeo.dispose();
  }

  draw(dt) {
    this.rs.frame(dt, {
      onUpdate: (delta) => {
        if (this.solid) {
          this.solid.rotation.y += ((Math.PI * 2) / 60) * delta;
        }
      },
      infoLines: [
        this.gpLabel,
        `${this.faceCount}f (${this.pentCount}p, ${this.hexCount}h)`,
      ],
    });
  }

  destroy() {
    if (this.earthEdgesGeo) {
      this.earthEdgesGeo.dispose();
      this.earthEdgesGeo = null;
    }
    if (this.earthEdgesMat) {
      this.earthEdgesMat.dispose();
      this.earthEdgesMat = null;
    }
    if (this.earthMapGeo) {
      this.earthMapGeo.dispose();
      this.earthMapGeo = null;
    }
    if (this.earthMapMat) {
      this.earthMapMat.dispose();
      this.earthMapMat = null;
    }
    if (this.earthMapTex) {
      this.earthMapTex.dispose();
      this.earthMapTex = null;
    }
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
