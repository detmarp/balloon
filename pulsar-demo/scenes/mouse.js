// ============================================================================
// Mouse — Real-Scale (R=45) Level-25 Hex Earth (no walker), free orbit camera
// NOTE: Mouse starts as a copy of Lichen (Saturn workbench). for solar system bodies (Earth, Sun, Moon, Saturn, ...).
// These bodies will be reused in other scenes and apps later, so keep each body
// self-contained. See LICHEN.md.
// ============================================================================
import * as THREE from '../../vendor/three/three.module.min.js';
import { Redshift, redshiftAnchorToFaceDir } from '../../redshift/index.js';
import { IVY_EARTH_W, IVY_EARTH_H, IVY_EARTH_BIOMES, ivyGetEarthGrid } from './ivyEarthData.js';

const MOUSE_EARTH_LEVEL = 25; // GP(26,0) = 6,762 faces (old Facet depth 50)
const MOUSE_SUN_LEVEL = 20; // GP(21,0) = 4,412 faces
const MOUSE_MOON_LEVEL = 11; // GP(12,0) = 1,442 faces
const MOUSE_CLOUD_LEVEL = 10; // GP(11,0) = 1,212 faces (big soft cloud cells)
const MOUSE_CLOUD_SCALE = 1.02; // shell radius relative to Earth
const MOUSE_SUN_X = -20 * 45.0; // 20 Earth radii toward -x
const MOUSE_EARTH_RADIUS = 45.0; // 1 unit = 1 meter (~1.6m hex width so scale=1.0 minifig fits cleanly!)

// Fast globe-only Goldberg Earth builder returning mesh geometry, boundary edges, and face/edge/biome graph
// Detail level L (0, 1, 2, ...) is Class I GP(L+1, 0) only (pointy-top, pentagon edges facing).
// Lichen levels 0, 1, 2 correspond to the old Facet depths 0, 2, 4 (old depth = 2 * level).
// Faces = 10 * (L+1)^2 + 2. Hexes between neighboring pentagons = L (odd L => equatorial band).
function mouseBuildEarth(level, radius, options = {}) {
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
    const c = options.colorFn ? options.colorFn(vx, vy, vz) : (options.color ? options.color : biomeCols[biomeId]);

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

export class MouseScene {
  constructor(ctx) {
    this.ctx = ctx;
    this.rs = new Redshift(ctx, {
      background: '#1e1b4b',
      cameraPos: [0, 22, 135],
      cameraTarget: [0, 0, 0],
      near: 0.5,
      far: 6000,
      minRadius: 3.0,
      maxRadius: 4000,
      defaultLighting: false,
      defaultGround: false,
      showResetButtons: false,
      showInfo: false,
      embedText: 'Hex Earth (L25)',
    });

    if (this.rs.isEmbed) return;

    this.ambientLight = new THREE.AmbientLight(0x3b0764, 0.35);
    this.rs.scene.add(this.ambientLight);
    this.sunLight = new THREE.DirectionalLight(0xfffbe6, 2.2);
    this.sunLight.position.set(MOUSE_SUN_X, 0, 0);
    this.rs.scene.add(this.sunLight);

    const built = mouseBuildEarth(MOUSE_EARTH_LEVEL, MOUSE_EARTH_RADIUS);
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
    this.earthRoot = new THREE.Group();
    this.rs.scene.add(this.earthRoot);

    this.earth = new THREE.Mesh(this.earthGeo, this.earthMat);
    this.earthRoot.add(this.earth);

    this.edgesMat = new THREE.LineBasicMaterial({ color: 0x334155, transparent: true, opacity: 0.55 });
    this.edgesLines = new THREE.LineSegments(this.edgesGeo, this.edgesMat);
    this.edgesLines.scale.setScalar(1.0008);
    this.earth.add(this.edgesLines);


    // Cloud shell: low-level hex sphere. Per-hex coverage lives in vertex color (r);
    // the fragment shader turns it into soft, drifting cloud blobs via 3D noise.
    const cloudBuilt = mouseBuildEarth(MOUSE_CLOUD_LEVEL, MOUSE_EARTH_RADIUS * MOUSE_CLOUD_SCALE, {
      colorFn: (x, y, z) => {
        const v = 0.5 + 0.5 * Math.sin(3.1 * x + 1.3) * Math.sin(2.7 * y + 0.4) * Math.sin(3.5 * z + 2.1)
          + 0.25 * Math.sin(7.3 * x + 5.0 * z);
        const c = Math.max(0, Math.min(1, v));
        return new THREE.Color(c, c, c);
      },
    });
    this.cloudGeo = cloudBuilt.geometry;
    this.cloudEdgesGeo = cloudBuilt.edgesGeo;
    this.cloudMat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      uniforms: {
        uTime: { value: 0 },
        uSunDir: { value: new THREE.Vector3(-1, 0, 0) },
      },
      vertexShader: `
        attribute vec3 color;
        varying float vCover;
        varying vec3 vDir;
        varying vec3 vWorldN;
        void main() {
          vCover = color.r;
          vDir = normalize(position);
          vWorldN = normalize(mat3(modelMatrix) * position);
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: `
        uniform float uTime;
        uniform vec3 uSunDir;
        varying float vCover;
        varying vec3 vDir;
        varying vec3 vWorldN;
        float hash(vec3 p) {
          p = fract(p * 0.3183099 + 0.1);
          p *= 17.0;
          return fract(p.x * p.y * p.z * (p.x + p.y + p.z));
        }
        float vnoise(vec3 x) {
          vec3 i = floor(x);
          vec3 f = fract(x);
          f = f * f * (3.0 - 2.0 * f);
          return mix(
            mix(mix(hash(i), hash(i + vec3(1, 0, 0)), f.x), mix(hash(i + vec3(0, 1, 0)), hash(i + vec3(1, 1, 0)), f.x), f.y),
            mix(mix(hash(i + vec3(0, 0, 1)), hash(i + vec3(1, 0, 1)), f.x), mix(hash(i + vec3(0, 1, 1)), hash(i + vec3(1, 1, 1)), f.x), f.y),
            f.z);
        }
        void main() {
          vec3 p = vDir * 4.0 + vec3(uTime * 0.03, 0.0, uTime * 0.02);
          float n = vnoise(p) * 0.55 + vnoise(p * 2.1) * 0.3 + vnoise(p * 4.3) * 0.15;
          float d = n + (vCover - 0.5) * 0.9;
          float a = smoothstep(0.52, 0.72, d);
          float lit = clamp(dot(normalize(vWorldN), normalize(uSunDir)) * 0.9 + 0.25, 0.12, 1.0);
          gl_FragColor = vec4(vec3(lit), a * 0.92);
        }
      `,
    });
    this.clouds = new THREE.Mesh(this.cloudGeo, this.cloudMat);
    this.earthRoot.add(this.clouds);

    const cloudBtn = document.createElement('button');
    cloudBtn.type = 'button';
    cloudBtn.className = 'pd-etch-btn pd-etch-toggle is-on';
    cloudBtn.textContent = 'Clouds';
    cloudBtn.addEventListener('click', () => {
      this.clouds.visible = !this.clouds.visible;
      cloudBtn.classList.toggle('is-on', this.clouds.visible);
    });
    this.rs.addControl(cloudBtn);
    this._cloudBtn = cloudBtn;

    // Sun: level-20 hex sphere, 10x Earth radius, 20 Earth radii toward -x (unlit yellow)
    // Each hex stores its own center direction in vertex color so the shader can swirl per hex.
    const sunBuilt = mouseBuildEarth(MOUSE_SUN_LEVEL, MOUSE_EARTH_RADIUS * 10, {
      colorFn: (x, y, z) => new THREE.Color(x, y, z),
    });
    this.sunGeo = sunBuilt.geometry;
    this.sunEdgesGeo = sunBuilt.edgesGeo;
    this.sunMat = new THREE.ShaderMaterial({
      uniforms: {
        uTime: { value: 0 },
        uHexScale: { value: (MOUSE_SUN_LEVEL + 1) / 0.64 },
      },
      polygonOffset: true,
      polygonOffsetFactor: 1,
      polygonOffsetUnits: 1,
      vertexShader: `
        attribute vec3 color;
        varying vec3 vC;
        varying vec3 vP;
        void main() {
          vC = color;
          vP = position;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: `
        uniform float uTime;
        uniform float uHexScale;
        varying vec3 vC;
        varying vec3 vP;
        float hash2(vec2 p) {
          p = fract(p * vec2(123.34, 456.21));
          p += dot(p, p + 45.32);
          return fract(p.x * p.y);
        }
        float vnoise(vec2 x) {
          vec2 i = floor(x);
          vec2 f = fract(x);
          f = f * f * (3.0 - 2.0 * f);
          return mix(mix(hash2(i), hash2(i + vec2(1, 0)), f.x), mix(hash2(i + vec2(0, 1)), hash2(i + vec2(1, 1)), f.x), f.y);
        }
        void main() {
          vec3 c = normalize(vC);
          vec3 up = abs(c.y) > 0.99 ? vec3(1.0, 0.0, 0.0) : vec3(0.0, 1.0, 0.0);
          vec3 t1 = normalize(cross(up, c));
          vec3 t2 = cross(c, t1);
          vec3 p = normalize(vP);
          vec2 l = vec2(dot(p, t1), dot(p, t2)) * uHexScale;
          float r = length(l);
          float seed = hash2(c.xy * 91.7 + c.z * 13.1);
          float dir = seed > 0.5 ? 1.0 : -1.0;
          float ang = dir * (2.6 * (1.2 - r) + uTime * (0.35 + 0.5 * seed));
          float cs = cos(ang);
          float sn = sin(ang);
          vec2 q = vec2(cs * l.x - sn * l.y, sn * l.x + cs * l.y);
          float n = vnoise(q * 2.4 + seed * 17.0 + uTime * 0.15) * 0.6
                  + vnoise(q * 5.0 - seed * 9.0) * 0.4;
          float heat = clamp(1.05 - r * 0.5 + (n - 0.5) * 0.9, 0.0, 1.0);
          vec3 col = mix(vec3(0.8, 0.1, 0.02), vec3(1.0, 0.55, 0.08), smoothstep(0.15, 0.55, heat));
          col = mix(col, vec3(1.0, 0.95, 0.7), smoothstep(0.55, 0.92, heat));
          gl_FragColor = vec4(col, 1.0);
        }
      `,
    });
    this.sunEdgesMat = new THREE.LineBasicMaterial({ color: 0x7a1d05, transparent: true, opacity: 0.35 });
    this.sun = new THREE.Mesh(this.sunGeo, this.sunMat);
    this.sun.add(new THREE.LineSegments(this.sunEdgesGeo, this.sunEdgesMat));
    this.sun.position.set(MOUSE_SUN_X, 0, 0);
    this.rs.scene.add(this.sun);

    // Moon: level-15 hex sphere, 0.5x Earth radius, 4 Earth radii toward +x (gray)
    const moonBuilt = mouseBuildEarth(MOUSE_MOON_LEVEL, MOUSE_EARTH_RADIUS * 0.5, {
      colorFn: (x, y, z) => new THREE.Color(x, y, z), // hex center direction for the shader
    });
    this.moonGeo = moonBuilt.geometry;
    this.moonEdgesGeo = moonBuilt.edgesGeo;
    this.moonMat = new THREE.ShaderMaterial({
      uniforms: {
        uHexScale: { value: (MOUSE_MOON_LEVEL + 1) / 0.64 },
        uSunDir: { value: new THREE.Vector3(-1, 0, 0) },
        uBump: { value: 0.6 },
        uCut: { value: 0.2 },
      },
      polygonOffset: true,
      polygonOffsetFactor: 1,
      polygonOffsetUnits: 1,
      vertexShader: `
        attribute vec3 color;
        varying vec3 vC;
        varying vec3 vP;
        void main() {
          vC = color;
          vP = position;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: `
        uniform float uHexScale;
        uniform vec3 uSunDir;
        uniform float uBump;
        uniform float uCut;
        varying vec3 vC;
        varying vec3 vP;
        float hsh(vec3 c, float k) {
          return fract(sin(dot(c, vec3(12.9898, 78.233, 37.719)) * (k + 1.0) + k * 17.17) * 43758.5453);
        }
        float hash2(vec2 p) {
          p = fract(p * vec2(123.34, 456.21));
          p += dot(p, p + 45.32);
          return fract(p.x * p.y);
        }
        float vnoise(vec2 x) {
          vec2 i = floor(x);
          vec2 f = fract(x);
          f = f * f * (3.0 - 2.0 * f);
          return mix(mix(hash2(i), hash2(i + vec2(1, 0)), f.x), mix(hash2(i + vec2(0, 1)), hash2(i + vec2(1, 1)), f.x), f.y);
        }
        // Bowl with a raised rim; t = distance / radius
        float craterH(vec2 q, vec2 c, float R) {
          float t = length(q - c) / R;
          float bowl = t < 1.0 ? -(1.0 - t * t) * 0.15 : 0.0;
          float rim = 0.10 * exp(-pow((t - 1.0) / 0.18, 2.0));
          return bowl + rim;
        }
        // Per-hex terrain height: 0 / 1 / 2 craters chosen from the hex id
        float hexHeight(vec2 q, vec3 c, out float floorMask) {
          float h = 0.0;
          floorMask = 0.0;
          float count = hsh(c, 1.0);
          int n = count < 0.28 ? 0 : (count < 0.80 ? 1 : 2);
          if (n >= 1) {
            vec2 c1 = (vec2(hsh(c, 2.0), hsh(c, 3.0)) - 0.5) * 0.7;
            float R1 = 0.26 + 0.20 * hsh(c, 4.0);
            h += craterH(q, c1, R1);
            floorMask = max(floorMask, 1.0 - smoothstep(0.7 * R1, R1, length(q - c1)));
          }
          if (n >= 2) {
            vec2 c2 = (vec2(hsh(c, 5.0), hsh(c, 6.0)) - 0.5) * 0.7;
            float R2 = 0.14 + 0.12 * hsh(c, 7.0);
            h += craterH(q, c2, R2);
            floorMask = max(floorMask, 1.0 - smoothstep(0.7 * R2, R2, length(q - c2)));
          }
          return h;
        }
        void main() {
          vec3 c = normalize(vC);
          vec3 up = abs(c.y) > 0.99 ? vec3(1.0, 0.0, 0.0) : vec3(0.0, 1.0, 0.0);
          vec3 t1 = normalize(cross(up, c));
          vec3 t2 = cross(c, t1);
          vec3 N = normalize(vP);
          vec2 l = vec2(dot(N, t1), dot(N, t2)) * uHexScale;

          float fm;
          float e = 0.02;
          float h0 = hexHeight(l, c, fm);
          float dummy;
          float hx = hexHeight(l + vec2(e, 0.0), c, dummy);
          float hy = hexHeight(l + vec2(0.0, e), c, dummy);
          vec2 grad = vec2(hx - h0, hy - h0) / e;
          vec3 Nb = normalize(N - uBump * (grad.x * t1 + grad.y * t2));

          float tone = 0.50 + 0.12 * (hsh(c, 9.0) - 0.5);
          float mottle = vnoise(l * 3.0 + hsh(c, 10.0) * 31.0) * 0.5 + vnoise(l * 9.0) * 0.5;
          float g = tone + (mottle - 0.5) * 0.14;
          g *= 1.0 - 0.18 * fm;      // darker crater floors
          g += 0.05 * smoothstep(0.0, 0.1, h0); // slightly brighter rims
          vec3 albedo = vec3(g * 1.0, g * 0.98, g * 0.94);

          // Hard terminator: below uCut illumination the surface is dark; above it,
          // brightness jumps to a boosted level and keeps rising (over-bright sunny side).
          float diff = dot(Nb, normalize(uSunDir));
          float t = clamp((diff - uCut) / (1.0 - uCut), 0.0, 1.0);
          float edge = smoothstep(uCut - 0.01, uCut + 0.01, diff);
          float lit = 0.03 + edge * (0.85 + 0.65 * t);
          gl_FragColor = vec4(albedo * lit * 1.5, 1.0);
        }
      `,
    });
    this.moonEdgesMat = new THREE.LineBasicMaterial({ color: 0x4b5563, transparent: true, opacity: 0.25 });
    this.moon = new THREE.Mesh(this.moonGeo, this.moonMat);
    this.moon.add(new THREE.LineSegments(this.moonEdgesGeo, this.moonEdgesMat));
    this.moon.position.set(MOUSE_EARTH_RADIUS * 4, 0, 0);
    this.rs.scene.add(this.moon);

    // Camera views (left-to-right order: Sun, Earth, Moon)
    this.views = [
      { name: 'Sun', target: [MOUSE_SUN_X, 0, 0], radius: 1700 },
      { name: 'Earth', target: [0, 0, 0], radius: 135 },
      { name: 'Moon', target: [MOUSE_EARTH_RADIUS * 4, 0, 0], radius: 80 },
    ];
    this.viewIdx = 1;

    const bar = document.createElement('div');
    bar.className = 'pd-lichen-bar';
    const mk = (text, onClick) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'pd-etch-btn pd-lichen-btn';
      b.textContent = text;
      b.addEventListener('click', onClick);
      bar.appendChild(b);
      return b;
    };
    this._prevBtn = mk('<', () => this._gotoView(this.viewIdx - 1));
    this._nameBtn = mk('Earth', () => this._gotoView(this.viewIdx));
    this._nextBtn = mk('>', () => this._gotoView(this.viewIdx + 1));
    this._nameBtn.classList.add('pd-lichen-name');
    (this.rs.hudEl || this.ctx.el).appendChild(bar);
    this._bar = bar;
    this._syncViewUi();
  }

  _gotoView(i) {
    if (i < 0 || i >= this.views.length) return;
    this.viewIdx = i;
    const v = this.views[i];
    const rs = this.rs;
    // Shortest angular path to default yaw (0)
    const twoPi = Math.PI * 2;
    rs.yaw = ((((rs.yaw + Math.PI) % twoPi) + twoPi) % twoPi) - Math.PI;
    rs.desiredTarget.set(v.target[0], v.target[1], v.target[2]);
    rs.desiredRadius = v.radius;
    rs.desiredYaw = 0;
    rs.desiredPitch = 0.16;
    this._syncViewUi();
  }

  _syncViewUi() {
    this._prevBtn.disabled = this.viewIdx <= 0;
    this._nextBtn.disabled = this.viewIdx >= this.views.length - 1;
    this._nameBtn.textContent = this.views[this.viewIdx].name;
  }

  draw(dt) {
    this.rs.frame(dt, {
      onUpdate: (delta) => {
        if (!this.clouds) return;
        this._time = (this._time || 0) + delta;
        this.cloudMat.uniforms.uTime.value = this._time;
        this.sunMat.uniforms.uTime.value = this._time;
        this.earthRoot.rotation.y += delta * ((Math.PI * 2) / 60);
        this.moon.rotation.y += delta * ((Math.PI * 2) / 300);
        const ry = this.moon.rotation.y;
        this.moonMat.uniforms.uSunDir.value.set(-Math.cos(ry), 0, -Math.sin(ry));
      },
    });
  }

  destroy() {
    if (this._bar && this._bar.parentNode) this._bar.parentNode.removeChild(this._bar);
    this._bar = null;
    for (const k of ['cloudGeo', 'cloudMat', 'cloudEdgesGeo', 'sunGeo', 'sunMat', 'sunEdgesGeo', 'sunEdgesMat', 'moonGeo', 'moonMat', 'moonEdgesGeo', 'moonEdgesMat']) {
      if (this[k]) { this[k].dispose(); this[k] = null; }
    }
    if (this.edgesGeo) { this.edgesGeo.dispose(); this.edgesGeo = null; }
    if (this.edgesMat) { this.edgesMat.dispose(); this.edgesMat = null; }
    if (this.earthGeo) { this.earthGeo.dispose(); this.earthGeo = null; }
    if (this.earthMat) { this.earthMat.dispose(); this.earthMat = null; }
    if (this.rs) { this.rs.destroy(); this.rs = null; }
  }
}
