/**
 * Redshift Geometry Primitives — reusable procedural mesh builders for
 * characters, flora, props, buildings, vehicles, and fauna.
 */
import * as THREE from '../vendor/three/three.module.min.js';

/**
 * Superellipse ring lofter.
 * @param {Array<[number, number, number, number?, number?, number?]>} rings
 *   Array of [y, rx, rz, p=2.2, zOff=0, xOff=0] ordered bottom-to-top (increasing y).
 * @param {number} [segments=14]
 * @param {{ capTop?: boolean, capBottom?: boolean }} [opts]
 */
export function redshiftBuildLoftGeo(rings, segments = 14, { capTop = true, capBottom = true } = {}) {
  const sampled = rings.map((r) => {
    const [y, rx, rz, p = 2.2, zOff = 0, xOff = 0] = r;
    const exp = 2 / p;
    const pts = new Array(segments);
    for (let k = 0; k < segments; k++) {
      const a = (k / segments) * Math.PI * 2;
      const ca = Math.cos(a);
      const sa = Math.sin(a);
      const sx = Math.sign(ca) * Math.pow(Math.abs(ca), exp);
      const sz = Math.sign(sa) * Math.pow(Math.abs(sa), exp);
      pts[k] = [xOff + sx * rx, y, zOff + sz * rz];
    }
    return pts;
  });

  const pos = [];
  const pushTri = (a, b, c) => pos.push(a[0], a[1], a[2], b[0], b[1], b[2], c[0], c[1], c[2]);

  for (let ri = 0; ri < sampled.length - 1; ri++) {
    const r0 = sampled[ri];
    const r1 = sampled[ri + 1];
    for (let k = 0; k < segments; k++) {
      const kn = (k + 1) % segments;
      pushTri(r0[k], r1[k], r0[kn]);
      pushTri(r1[k], r1[kn], r0[kn]);
    }
  }

  if (capBottom) {
    const b0 = rings[0];
    const c = [b0[5] || 0, b0[0], b0[4] || 0];
    const r = sampled[0];
    for (let k = 0; k < segments; k++) {
      const kn = (k + 1) % segments;
      pushTri(c, r[k], r[kn]);
    }
  }
  if (capTop) {
    const t0 = rings[rings.length - 1];
    const c = [t0[5] || 0, t0[0], t0[4] || 0];
    const r = sampled[sampled.length - 1];
    for (let k = 0; k < segments; k++) {
      const kn = (k + 1) % segments;
      pushTri(c, r[kn], r[k]);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.computeVertexNormals();
  return geo;
}

/**
 * Bake an array of { geo, color?, matrix?, smooth?, forceColor?, keepSource? } entries
 * into a single vertex-colored BufferGeometry (1 draw call per rigid object or bone).
 * Entries with smooth: true average area-weighted vertex normals across shared positions.
 */
export function redshiftMergeColoredGeos(entries) {
  const posOut = [];
  const normOut = [];
  const colOut = [];
  const vA = new THREE.Vector3();
  const vB = new THREE.Vector3();
  const vC = new THREE.Vector3();
  const e1 = new THREE.Vector3();
  const e2 = new THREE.Vector3();
  const n = new THREE.Vector3();
  const tmpCol = new THREE.Color();

  for (const entry of entries) {
    if (!entry || !entry.geo) continue;
    const g = entry.geo;
    const pAttr = g.getAttribute('position');
    if (!pAttr) continue;
    const cAttr = g.getAttribute('color');
    const idx = g.getIndex();
    const mat = entry.matrix || null;
    const useUniformColor = !cAttr || entry.forceColor;
    if (useUniformColor) tmpCol.set(entry.color || '#cccccc');

    const startIdx = posOut.length;
    const triCount = idx ? idx.count / 3 : pAttr.count / 3;
    const smoothMap = entry.smooth ? new Map() : null;
    const qKey = (x, y, z) => `${Math.round(x * 2000)},${Math.round(y * 2000)},${Math.round(z * 2000)}`;

    for (let t = 0; t < triCount; t++) {
      const i0 = idx ? idx.getX(t * 3) : t * 3;
      const i1 = idx ? idx.getX(t * 3 + 1) : t * 3 + 1;
      const i2 = idx ? idx.getX(t * 3 + 2) : t * 3 + 2;

      vA.fromBufferAttribute(pAttr, i0);
      vB.fromBufferAttribute(pAttr, i1);
      vC.fromBufferAttribute(pAttr, i2);
      if (mat) {
        vA.applyMatrix4(mat);
        vB.applyMatrix4(mat);
        vC.applyMatrix4(mat);
      }

      e1.subVectors(vB, vA);
      e2.subVectors(vC, vA);
      n.crossVectors(e1, e2); // area-weighted normal
      const len = n.length();
      if (smoothMap) {
        for (const v of [vA, vB, vC]) {
          const k = qKey(v.x, v.y, v.z);
          let acc = smoothMap.get(k);
          if (!acc) {
            acc = [0, 0, 0];
            smoothMap.set(k, acc);
          }
          acc[0] += n.x; acc[1] += n.y; acc[2] += n.z;
        }
      }
      if (len > 1e-9) n.divideScalar(len);
      else n.set(0, 1, 0);

      posOut.push(vA.x, vA.y, vA.z, vB.x, vB.y, vB.z, vC.x, vC.y, vC.z);
      normOut.push(n.x, n.y, n.z, n.x, n.y, n.z, n.x, n.y, n.z);

      if (useUniformColor) {
        colOut.push(tmpCol.r, tmpCol.g, tmpCol.b, tmpCol.r, tmpCol.g, tmpCol.b, tmpCol.r, tmpCol.g, tmpCol.b);
      } else {
        colOut.push(
          cAttr.getX(i0), cAttr.getY(i0), cAttr.getZ(i0),
          cAttr.getX(i1), cAttr.getY(i1), cAttr.getZ(i1),
          cAttr.getX(i2), cAttr.getY(i2), cAttr.getZ(i2)
        );
      }
    }

    if (smoothMap) {
      for (let i = startIdx; i < posOut.length; i += 3) {
        const acc = smoothMap.get(qKey(posOut[i], posOut[i + 1], posOut[i + 2]));
        if (acc) {
          const l = Math.hypot(acc[0], acc[1], acc[2]) || 1;
          normOut[i] = acc[0] / l;
          normOut[i + 1] = acc[1] / l;
          normOut[i + 2] = acc[2] / l;
        }
      }
    }
    if (!entry.keepSource) g.dispose();
  }

  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.Float32BufferAttribute(posOut, 3));
  out.setAttribute('normal', new THREE.Float32BufferAttribute(normOut, 3));
  out.setAttribute('color', new THREE.Float32BufferAttribute(colOut, 3));
  return out;
}

/**
 * Compose a TRS Matrix4 from translation, Euler rotation (rad), and scale.
 */
export function redshiftMat4(x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, sx = 1, sy = 1, sz = 1) {
  const m = new THREE.Matrix4();
  const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz));
  m.compose(new THREE.Vector3(x, y, z), q, new THREE.Vector3(sx, sy, sz));
  return m;
}
