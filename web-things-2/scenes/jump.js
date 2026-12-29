// ============================================================================
// Jump — Real-Scale (R=45) Level-39 Hex Earth + Curvy Walker + Follow/Free Cam
// ============================================================================
import * as THREE from '../../vendor/three/three.module.min.js';
import { Redshift, redshiftAnchorToFaceDir } from '../../redshift/index.js';
import {
  MINIFIG_CAST_BASE,
  createMinifig,
  createMinifigMaterial,
} from '../../redshift/kit/minifig/index.js';
import { IVY_EARTH_W, IVY_EARTH_H, IVY_EARTH_BIOMES, ivyGetEarthGrid } from './ivyEarthData.js';

const JUMP_EARTH_DEPTH = 39; // GP(20,20) = 12,002 faces
const JUMP_EARTH_RADIUS = 45.0; // 1 unit = 1 meter (~1.6m hex width so scale=1.0 minifig fits cleanly!)

// Fast globe-only Goldberg Earth builder returning mesh geometry, boundary edges, and face/edge/biome graph
function jumpBuildEarth(depth, radius) {
  const d = Math.max(0, Math.floor(depth));
  const isClass2 = (d & 1) === 1;
  const m = isClass2 ? (d + 1) >> 1 : (d >> 1) + 1;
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

  let primalTris = [];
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

  if (isClass2) {
    const origVertCount = verts.length;
    const edgeToTri = new Map();
    for (let t = 0; t < primalTris.length; t++) {
      const [v0, v1, v2] = primalTris[t];
      const p0 = verts[v0], p1 = verts[v1], p2 = verts[v2];
      const cx = p0[0] + p1[0] + p2[0];
      const cy = p0[1] + p1[1] + p2[1];
      const cz = p0[2] + p1[2] + p2[2];
      const clen = Math.hypot(cx, cy, cz);
      verts.push([cx / clen, cy / clen, cz / clen]);
      edgeToTri.set(v0 * origVertCount + v1, t);
      edgeToTri.set(v1 * origVertCount + v2, t);
      edgeToTri.set(v2 * origVertCount + v0, t);
    }
    const refined = [];
    for (let t = 0; t < primalTris.length; t++) {
      const tri = primalTris[t];
      for (let e = 0; e < 3; e++) {
        const a = tri[e];
        const b = tri[(e + 1) % 3];
        if (a < b) {
          const tRight = edgeToTri.get(b * origVertCount + a);
          const cLeft = origVertCount + t;
          const cRight = origVertCount + tRight;
          refined.push([a, cRight, cLeft]);
          refined.push([b, cLeft, cRight]);
        }
      }
    }
    primalTris = refined;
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
  const edgeArr = [];
  const edgeToFaces = new Map();
  const faces = new Array(verts.length);
  let ptr = 0;
  const dualCount = dualVerts.length;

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
      const p = dualVerts[ordered[i]];
      cx += p[0]; cy += p[1]; cz += p[2];
    }
    cx /= n; cy /= n; cz /= n;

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
    nx /= nlen; ny /= nlen; nz /= nlen;

    const faceEdges = new Array(n);
    let inradiusSum = 0;
    const biomeId = sampleBiome(vx, vy, vz);
    const c = biomeCols[biomeId];

    for (let i = 0; i < n; i++) {
      const aIdx = ordered[i];
      const bIdx = ordered[(i + 1) % n];
      const a = dualVerts[aIdx];
      const b = dualVerts[bIdx];

      posArr[ptr]     = cx;   posArr[ptr + 1] = cy;   posArr[ptr + 2] = cz;
      posArr[ptr + 3] = a[0]; posArr[ptr + 4] = a[1]; posArr[ptr + 5] = a[2];
      posArr[ptr + 6] = b[0]; posArr[ptr + 7] = b[1]; posArr[ptr + 8] = b[2];

      normArr[ptr]     = nx; normArr[ptr + 1] = ny; normArr[ptr + 2] = nz;
      normArr[ptr + 3] = nx; normArr[ptr + 4] = ny; normArr[ptr + 5] = nz;
      normArr[ptr + 6] = nx; normArr[ptr + 7] = ny; normArr[ptr + 8] = nz;

      colorArr[ptr]     = c.r; colorArr[ptr + 1] = c.g; colorArr[ptr + 2] = c.b;
      colorArr[ptr + 3] = c.r; colorArr[ptr + 4] = c.g; colorArr[ptr + 5] = c.b;
      colorArr[ptr + 6] = c.r; colorArr[ptr + 7] = c.g; colorArr[ptr + 8] = c.b;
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

  const edgesGeo = new THREE.BufferGeometry();
  edgesGeo.setAttribute('position', new THREE.Float32BufferAttribute(edgeArr, 3));

  return { geometry, edgesGeo, faces };
}

// ============================================================================
// JumpHexWalker — Ocean-Straight + Land-1d6-Then-Turn Curvy Hex Walker (1:1 Scale)
// ============================================================================
export class JumpHexWalker {
  constructor(faces, fig, { tileDuration = 1.0, startFaceId = null } = {}) {
    this.faces = faces;
    this.fig = fig;
    this.tileDuration = tileDuration;
    this.u = 0;
    this.walkTime = 0;

    // Motion state:
    // - Ocean (biomeId === 0): always go straight forward until hitting land.
    // - Land (biomeId !== 0): roll 1d6 straight tiles, then turn on the next land tile, then roll fresh 1d6.
    this.straightRemaining = 0;
    this.turnOnNextLand = false;

    // Current world pose vectors (exposed for Follow camera)
    this.pos = new THREE.Vector3();
    this.up = new THREE.Vector3(0, 1, 0);
    this.forward = new THREE.Vector3(0, 0, 1);

    let startId = startFaceId;
    if (startId === null) {
      // Pick a random land tile so the walk starts on a continent
      const landIds = [];
      for (let i = 0; i < faces.length; i++) {
        if (faces[i].biomeId !== 0) landIds.push(i);
      }
      startId = landIds.length > 0
        ? landIds[Math.floor(Math.random() * landIds.length)]
        : Math.floor(Math.random() * faces.length);
    }
    const startFace = faces[startId];
    const inIdx = Math.floor(Math.random() * startFace.edges.length);
    this._enterTile(startId, inIdx);
    this.u = 0.5;
    this._applyPose();
  }

  _pickForwardEdge(face, inEdgeIdx) {
    const n = face.edges.length;
    if (n === 6) return (inEdgeIdx + 3) % 6;
    // Pentagon (5 edges): choose between the two opposite-most edges (+2 or +3)
    return (inEdgeIdx + (Math.random() < 0.5 ? 2 : 3)) % n;
  }

  _pickRandomTurnEdge(face, inEdgeIdx) {
    const n = face.edges.length;
    const pick = Math.floor(Math.random() * (n - 1));
    return pick >= inEdgeIdx ? pick + 1 : pick;
  }

  _enterTile(faceId, inEdgeIdx) {
    this.faceId = faceId;
    this.inEdgeIdx = inEdgeIdx;
    const face = this.faces[faceId];

    if (face.biomeId === 0) {
      // Ocean: keep walking straight forward until hitting non-ocean
      this.straightRemaining = 0;
      this.turnOnNextLand = false;
      this.outEdgeIdx = this._pickForwardEdge(face, inEdgeIdx);
    } else if (this.straightRemaining > 0) {
      // Continuing a rolled straight run on land
      this.straightRemaining--;
      this.outEdgeIdx = this._pickForwardEdge(face, inEdgeIdx);
    } else if (this.turnOnNextLand) {
      // Finished the rolled straight tiles: pick a new exit edge and curve toward it
      this.turnOnNextLand = false;
      this.outEdgeIdx = this._pickRandomTurnEdge(face, inEdgeIdx);
    } else {
      // Fresh land entry (start, exiting ocean, or right after a turn): roll 1d6 straight tiles!
      const roll = 1 + Math.floor(Math.random() * 6);
      this.straightRemaining = roll - 1; // this tile counts as step 1 of `roll`
      this.turnOnNextLand = true;
      this.outEdgeIdx = this._pickForwardEdge(face, inEdgeIdx);
    }

    const inEdge = face.edges[inEdgeIdx];
    const outEdge = face.edges[this.outEdgeIdx];
    const k = face.inradius * 0.62;

    this.b0 = inEdge.mid;
    this.b1 = [
      inEdge.mid[0] - inEdge.outDir[0] * k,
      inEdge.mid[1] - inEdge.outDir[1] * k,
      inEdge.mid[2] - inEdge.outDir[2] * k,
    ];
    this.b2 = [
      outEdge.mid[0] - outEdge.outDir[0] * k,
      outEdge.mid[1] - outEdge.outDir[1] * k,
      outEdge.mid[2] - outEdge.outDir[2] * k,
    ];
    this.b3 = outEdge.mid;
  }

  _advanceToNeighbor() {
    const curFace = this.faces[this.faceId];
    const outEdge = curFace.edges[this.outEdgeIdx];
    const nextFaceId = outEdge.neighborId;
    const nextFace = this.faces[nextFaceId];
    let nextInIdx = 0;
    for (let i = 0; i < nextFace.edges.length; i++) {
      if (nextFace.edges[i].neighborId === this.faceId) {
        nextInIdx = i;
        break;
      }
    }
    this._enterTile(nextFaceId, nextInIdx);
  }

  _applyPose() {
    const u = this.u;
    const om = 1 - u;
    const om2 = om * om;
    const u2 = u * u;
    const c0 = om2 * om;
    const c1 = 3 * om2 * u;
    const c2 = 3 * om * u2;
    const c3 = u2 * u;

    const b0 = this.b0, b1 = this.b1, b2 = this.b2, b3 = this.b3;
    const px = c0 * b0[0] + c1 * b1[0] + c2 * b2[0] + c3 * b3[0];
    const py = c0 * b0[1] + c1 * b1[1] + c2 * b2[1] + c3 * b3[1];
    const pz = c0 * b0[2] + c1 * b1[2] + c2 * b2[2] + c3 * b3[2];

    const d0 = 3 * om2;
    const d1 = 6 * om * u;
    const d2 = 3 * u2;
    const vx = d0 * (b1[0] - b0[0]) + d1 * (b2[0] - b1[0]) + d2 * (b3[0] - b2[0]);
    const vy = d0 * (b1[1] - b0[1]) + d1 * (b2[1] - b1[1]) + d2 * (b3[1] - b2[1]);
    const vz = d0 * (b1[2] - b0[2]) + d1 * (b2[2] - b1[2]) + d2 * (b3[2] - b2[2]);

    const plen = Math.hypot(px, py, pz) || 1;
    const nx = px / plen, ny = py / plen, nz = pz / plen;

    // Project velocity onto tangent plane orthogonal to outward normal
    const dot = vx * nx + vy * ny + vz * nz;
    let fx = vx - nx * dot;
    let fy = vy - ny * dot;
    let fz = vz - nz * dot;
    const flen = Math.hypot(fx, fy, fz) || 1;
    fx /= flen; fy /= flen; fz /= flen;

    this.pos.set(px, py, pz);
    this.up.set(nx, ny, nz);
    this.forward.set(fx, fy, fz);

    // Real 1:1 scale (1.0) on our R=45 globe!
    redshiftAnchorToFaceDir(this.fig.root, [px, py, pz], [nx, ny, nz], [fx, fy, fz], 1.0);
  }

  update(dt) {
    this.walkTime += dt;
    this.u += dt / this.tileDuration;
    while (this.u >= 1.0) {
      this.u -= 1.0;
      this._advanceToNeighbor();
    }
    this._applyPose();

    const r = this.fig.rig;
    const stepPhase = this.walkTime * 8.5;
    r.pelvis.position.y = r.p.hipY + Math.abs(Math.sin(stepPhase)) * 0.045;
    r.spine.rotation.x = 0.08 + Math.sin(stepPhase * 2) * 0.03;
    r.head.rotation.y = Math.sin(stepPhase * 0.5) * 0.14;
    r.shoulderL.rotation.x = Math.sin(stepPhase) * 0.55;
    r.elbowL.rotation.x = -0.25 - Math.max(0, Math.sin(stepPhase)) * 0.25;
    r.shoulderR.rotation.x = -Math.sin(stepPhase) * 0.55;
    r.elbowR.rotation.x = -0.25 - Math.max(0, -Math.sin(stepPhase)) * 0.25;
  }
}

export class JumpScene {
  constructor(ctx) {
    this.ctx = ctx;
    this.rs = new Redshift(ctx, {
      background: '#1e1b4b', // deep indigo
      cameraPos: [0, 22, 135],
      cameraTarget: [0, 0, 0],
      near: 0.1,
      far: 500,
      minRadius: 3.0,
      maxRadius: 200,
      defaultLighting: false,
      defaultGround: false,
      showResetButtons: false,
      showInfo: false,
      embedText: 'Hex Earth (L39)',
    });

    if (this.rs.isEmbed) return;

    this._disposables = { geometries: [], materials: [] };

    // Very dim deep-purple ambient light + crisp directional sunlight
    this.ambientLight = new THREE.AmbientLight(0x3b0764, 0.22);
    this.rs.scene.add(this.ambientLight);

    this.sunLight = new THREE.DirectionalLight(0xfffbe6, 2.2);
    this.sunLight.position.set(140, 80, 140);
    this.rs.scene.add(this.sunLight);

    const built = jumpBuildEarth(JUMP_EARTH_DEPTH, JUMP_EARTH_RADIUS);
    this.earthGeo = built.geometry;
    this.edgesGeo = built.edgesGeo;
    this.faces = built.faces;

    this.earthMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      vertexColors: true,
      roughness: 0.55,
      metalness: 0.0,
      polygonOffset: true,
      polygonOffsetFactor: 1,
      polygonOffsetUnits: 1,
    });
    this.earth = new THREE.Mesh(this.earthGeo, this.earthMat);
    this.rs.scene.add(this.earth);

    // Tile boundary edges on the hex world
    this.edgesMat = new THREE.LineBasicMaterial({
      color: 0x334155,
      transparent: true,
      opacity: 0.55,
    });
    this.edgesLines = new THREE.LineSegments(this.edgesGeo, this.edgesMat);
    this.edgesLines.scale.setScalar(1.0008);
    this.earth.add(this.edgesLines);

    // One scale=1.0 Gable minifig walker strolling around the R=45 Earth
    const figMat = createMinifigMaterial(this._disposables);
    const walkerFig = createMinifig(MINIFIG_CAST_BASE[0], figMat, this._disposables);
    const shadowGeo = new THREE.CircleGeometry(0.28, 14);
    const shadowMat = new THREE.MeshBasicMaterial({
      color: 0x0f172a,
      transparent: true,
      opacity: 0.36,
      depthWrite: false,
    });
    this._disposables.geometries.push(shadowGeo);
    this._disposables.materials.push(shadowMat);
    const shadow = new THREE.Mesh(shadowGeo, shadowMat);
    shadow.rotation.x = -Math.PI / 2;
    shadow.scale.set(1.05, 0.82, 1.0);
    shadow.position.set(0, 0.015, 0.02);
    walkerFig.root.add(shadow);

    this.earth.add(walkerFig.root);
    this.walker = new JumpHexWalker(this.faces, walkerFig, { tileDuration: 1.0 });

    // Camera mode: always starts in Follow mode (2u up, 2u behind, looking forward over her head)
    this.followCam = true;
    this._followPos = new THREE.Vector3();
    this._followLook = new THREE.Vector3();
    this._followUp = new THREE.Vector3(0, 1, 0);
    this._desiredCamPos = new THREE.Vector3();
    this._desiredCamLook = new THREE.Vector3();
    this._snapFollowCamera();

    const camBtn = document.createElement('button');
    camBtn.type = 'button';
    camBtn.className = 'pd-etch-btn pd-etch-toggle is-on';
    camBtn.textContent = 'Camera: Follow';
    camBtn.addEventListener('click', () => {
      this.followCam = !this.followCam;
      camBtn.classList.toggle('is-on', this.followCam);
      camBtn.textContent = this.followCam ? 'Camera: Follow' : 'Camera: Free';
      if (!this.followCam) {
        this._syncFreeCameraFromCurrent();
      } else {
        // Seed follow vectors from current Free camera so it smoothly swoops back behind her head
        this._followPos.copy(this.rs.camera.position);
        this._followLook.copy(this.rs.lookAtTarget);
        this._followUp.copy(this.rs.camera.up);
      }
    });
    this._camBtn = camBtn;
    this.rs.addControl(camBtn);

    // Full / Exit fullscreen toggle (grays out if browser doesn't support Fullscreen API;
    // when in fullscreen, hides all other HUD buttons so only Exit remains visible)
    const docEl = typeof document !== 'undefined' ? document.documentElement : null;
    const canFullscreen = Boolean(
      docEl &&
      (typeof docEl.requestFullscreen === 'function' || typeof docEl.webkitRequestFullscreen === 'function') &&
      document.fullscreenEnabled !== false &&
      document.webkitFullscreenEnabled !== false
    );

    const fullBtn = document.createElement('button');
    fullBtn.type = 'button';
    fullBtn.className = 'pd-etch-btn pd-etch-toggle';
    fullBtn.textContent = 'Full';
    fullBtn.disabled = !canFullscreen;
    fullBtn.addEventListener('click', () => {
      if (!canFullscreen) return;
      const isFull = Boolean(document.fullscreenElement || document.webkitFullscreenElement);
      try {
        if (isFull) {
          const exitFn = document.exitFullscreen || document.webkitExitFullscreen;
          if (exitFn) Promise.resolve(exitFn.call(document)).catch(() => {});
        } else {
          const reqFn = docEl.requestFullscreen || docEl.webkitRequestFullscreen;
          if (reqFn) Promise.resolve(reqFn.call(docEl)).catch(() => {});
        }
      } catch (_) {}
    });
    this._fullBtn = fullBtn;
    this.rs.addControl(fullBtn);

    this._onFullscreenChange = () => this._syncFullscreenUi();
    if (typeof document !== 'undefined') {
      document.addEventListener('fullscreenchange', this._onFullscreenChange);
      document.addEventListener('webkitfullscreenchange', this._onFullscreenChange);
    }
    this._syncFullscreenUi();
  }

  _syncFullscreenUi() {
    if (typeof document === 'undefined' || !this._fullBtn) return;
    const isFull = Boolean(document.fullscreenElement || document.webkitFullscreenElement);
    this._fullBtn.textContent = isFull ? 'Exit' : 'Full';
    this._fullBtn.classList.toggle('is-on', isFull);
    if (this._camBtn) {
      this._camBtn.style.display = isFull ? 'none' : '';
    }
    if (this.rs && this.rs.hudEl) {
      const nav = this.rs.hudEl.querySelector('.pd-etch-nav');
      if (nav) nav.style.display = isFull ? 'none' : '';
    }
  }

  _computeFollowTargets() {
    const w = this.walker;
    // 3 units up along surface normal, 3 units behind her back
    this._desiredCamPos
      .copy(w.pos)
      .addScaledVector(w.up, 3.0)
      .addScaledVector(w.forward, -3.0);
    // Look-at point: 2 units up, 2 units ahead in her forward direction
    this._desiredCamLook
      .copy(w.pos)
      .addScaledVector(w.up, 2.0)
      .addScaledVector(w.forward, 2.0);
  }

  _snapFollowCamera() {
    if (!this.walker) return;
    this._computeFollowTargets();
    this._followPos.copy(this._desiredCamPos);
    this._followLook.copy(this._desiredCamLook);
    this._followUp.copy(this.walker.up);
  }

  _syncFreeCameraFromCurrent() {
    if (!this.walker || !this.rs) return;
    // Orbit around the walker's current position from the current camera location (no snap!)
    const target = this.walker.pos.clone().addScaledVector(this.walker.up, 1.0);
    const offset = this.rs.camera.position.clone().sub(target);
    const radius = Math.max(3.0, offset.length());
    const yaw = Math.atan2(offset.x, offset.z);
    const pitch = Math.max(-1.45, Math.min(1.45, Math.asin(Math.max(-1, Math.min(1, offset.y / Math.max(1e-6, offset.length()))))));
    this.rs.lookAtTarget.copy(target);
    this.rs.desiredTarget.copy(target);
    this.rs.radius = radius;
    this.rs.desiredRadius = radius;
    this.rs.yaw = yaw;
    this.rs.desiredYaw = yaw;
    this.rs.pitch = pitch;
    this.rs.desiredPitch = pitch;
  }

  draw(dt) {
    this.rs.frame(dt, {
      onUpdate: (delta) => {
        if (!this.walker) return;
        this.walker.update(delta);
        if (this.followCam) {
          this._computeFollowTargets();
          const aPos = 1 - Math.exp(-5.0 * delta);
          const aLook = 1 - Math.exp(-6.0 * delta);
          const aUp = 1 - Math.exp(-5.0 * delta);
          this._followPos.lerp(this._desiredCamPos, aPos);
          this._followLook.lerp(this._desiredCamLook, aLook);
          this._followUp.lerp(this.walker.up, aUp).normalize();

          this.rs.camera.position.copy(this._followPos);
          this.rs.camera.up.copy(this._followUp);
          this.rs.camera.lookAt(this._followLook);
        }
      },
    });
  }

  destroy() {
    if (this._onFullscreenChange && typeof document !== 'undefined') {
      document.removeEventListener('fullscreenchange', this._onFullscreenChange);
      document.removeEventListener('webkitfullscreenchange', this._onFullscreenChange);
      this._onFullscreenChange = null;
    }
    this._fullBtn = null;
    this._camBtn = null;
    if (this._disposables) {
      for (const g of this._disposables.geometries) g.dispose();
      for (const m of this._disposables.materials) m.dispose();
      this._disposables = null;
    }
    this.walker = null;
    if (this.edgesGeo) {
      this.edgesGeo.dispose();
      this.edgesGeo = null;
    }
    if (this.edgesMat) {
      this.edgesMat.dispose();
      this.edgesMat = null;
    }
    if (this.earthGeo) {
      this.earthGeo.dispose();
      this.earthGeo = null;
    }
    if (this.earthMat) {
      this.earthMat.dispose();
      this.earthMat = null;
    }
    if (this.rs) {
      this.rs.destroy();
      this.rs = null;
    }
  }
}
