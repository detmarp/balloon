// ============================================================================
// mossShaders — Shared GLSL noise chunks and ShaderMaterial builders
// for Moss planetary bodies (surface, clouds, rings).
// ============================================================================
import * as THREE from '../../vendor/three/three.module.min.js';

const MOSS_GLSL_NOISE_2D = `
  float hsh(vec3 c, float k) {
    return fract(sin(dot(c, vec3(12.9898, 78.233, 37.719)) * (k + 1.0) + k * 17.17) * 43758.5453);
  }
  float hash2(vec2 p) {
    p = fract(p * vec2(123.34, 456.21));
    p += dot(p, p + 45.32);
    return fract(p.x * p.y);
  }
  float vnoise2(vec2 x) {
    vec2 i = floor(x);
    vec2 f = fract(x);
    f = f * f * (3.0 - 2.0 * f);
    return mix(
      mix(hash2(i), hash2(i + vec2(1, 0)), f.x),
      mix(hash2(i + vec2(0, 1)), hash2(i + vec2(1, 1)), f.x),
      f.y
    );
  }
`;

const MOSS_GLSL_NOISE_3D = `
  float hash3(vec3 p) {
    p = fract(p * 0.3183099 + 0.1);
    p *= 17.0;
    return fract(p.x * p.y * p.z * (p.x + p.y + p.z));
  }
  float vnoise3(vec3 x) {
    vec3 i = floor(x);
    vec3 f = fract(x);
    f = f * f * (3.0 - 2.0 * f);
    return mix(
      mix(mix(hash3(i), hash3(i + vec3(1, 0, 0)), f.x), mix(hash3(i + vec3(0, 1, 0)), hash3(i + vec3(1, 1, 0)), f.x), f.y),
      mix(mix(hash3(i + vec3(0, 0, 1)), hash3(i + vec3(1, 0, 1)), f.x), mix(hash3(i + vec3(0, 1, 1)), hash3(i + vec3(1, 1, 1)), f.x), f.y),
      f.z
    );
  }
`;

export function mossCreateSurfaceMaterial({
  time = 0,
  hexScale = 1,
  sunDir,
  solidColor = '#999999',
  bandFreq = 14.0,
  ringInner = 0,
  ringOuter = 0,
} = {}) {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: time },
      uHexScale: { value: hexScale },
      uSunDir: { value: sunDir ? sunDir.clone() : new THREE.Vector3(1, 1, 1).normalize() },
      uAmbient: { value: new THREE.Color() },
      uBackfill: { value: new THREE.Color() },
      uBaseMode: { value: 0 },
      uDetailMode: { value: 0 },
      uLightMode: { value: 0 },
      uSunset: { value: 0 },
      uSolidColor: { value: new THREE.Color(solidColor) },
      uBandFreq: { value: bandFreq },
      uRingInner: { value: ringInner },
      uRingOuter: { value: ringOuter },
      uRingShadow: { value: 0 },
      uAlpha: { value: 1.0 },
    },
    polygonOffset: true,
    polygonOffsetFactor: 1,
    polygonOffsetUnits: 1,
    vertexShader: `
      attribute vec3 color;
      attribute vec3 faceCenter;
      varying vec3 vColor;
      varying vec3 vC;
      varying vec3 vLocalPos;
      varying vec3 vWorldPos;
      varying vec3 vWorldN;
      varying vec3 vModelX;
      varying vec3 vModelY;
      varying vec3 vModelZ;
      void main() {
        vColor = color;
        vC = faceCenter;
        vLocalPos = position;
        vModelX = modelMatrix[0].xyz;
        vModelY = modelMatrix[1].xyz;
        vModelZ = modelMatrix[2].xyz;
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldPos = wp.xyz;
        vWorldN = normalize(mat3(modelMatrix) * normal);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform float uHexScale;
      uniform vec3 uSunDir;
      uniform vec3 uAmbient;
      uniform vec3 uBackfill;
      uniform int uBaseMode;
      uniform int uDetailMode;
      uniform int uLightMode;
      uniform float uSunset;
      uniform vec3 uSolidColor;
      uniform float uBandFreq;
      uniform float uRingInner;
      uniform float uRingOuter;
      uniform float uRingShadow;
      uniform float uAlpha;

      varying vec3 vColor;
      varying vec3 vC;
      varying vec3 vLocalPos;
      varying vec3 vWorldPos;
      varying vec3 vWorldN;
      varying vec3 vModelX;
      varying vec3 vModelY;
      varying vec3 vModelZ;

      ${MOSS_GLSL_NOISE_2D}

      float craterH(vec2 q, vec2 c, float R) {
        float t = length(q - c) / R;
        float bowl = t < 1.0 ? -(1.0 - t * t) * 0.15 : 0.0;
        float rim = 0.10 * exp(-pow((t - 1.0) / 0.18, 2.0));
        return bowl + rim;
      }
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
        vec3 N = normalize(vWorldN);
        vec3 L = normalize(uSunDir);
        vec3 c = normalize(vC);
        vec3 up = abs(c.y) > 0.99 ? vec3(1.0, 0.0, 0.0) : vec3(0.0, 1.0, 0.0);
        vec3 t1 = normalize(cross(up, c));
        vec3 t2 = cross(c, t1);
        vec3 pDir = normalize(vLocalPos);
        vec2 l = vec2(dot(pDir, t1), dot(pDir, t2)) * uHexScale;

        // 1. Base albedo
        vec3 albedo = vColor;
        if (uBaseMode == 1) {
          float b = 0.5 + 0.5 * sin(pDir.y * uBandFreq);
          albedo = uSolidColor * (0.86 + 0.28 * b);
        } else if (uBaseMode == 2) {
          albedo = uSolidColor;
        }

        // 2. Detail layer
        vec3 Nb = N;
        if (uDetailMode == 1) {
          float tone = 1.0 + 0.24 * (hsh(c, 9.0) - 0.5);
          float mottle = vnoise2(l * 3.0 + hsh(c, 10.0) * 31.0) * 0.5 + vnoise2(l * 9.0) * 0.5;
          albedo *= tone + (mottle - 0.5) * 0.28;
        } else if (uDetailMode == 2) {
          float fm;
          float e = 0.02;
          float h0 = hexHeight(l, c, fm);
          float dummy;
          float hx = hexHeight(l + vec2(e, 0.0), c, dummy);
          float hy = hexHeight(l + vec2(0.0, e), c, dummy);
          vec2 grad = vec2(hx - h0, hy - h0) / e;
          vec3 bumpLocal = normalize(pDir - 0.6 * (grad.x * t1 + grad.y * t2));
          vec3 bumpWorld = normalize(vModelX * bumpLocal.x + vModelY * bumpLocal.y + vModelZ * bumpLocal.z);
          Nb = normalize(mix(N, bumpWorld, 0.75));
          float tone = 1.0 + 0.22 * (hsh(c, 9.0) - 0.5);
          float mottle = vnoise2(l * 3.0 + hsh(c, 10.0) * 31.0) * 0.5 + vnoise2(l * 9.0) * 0.5;
          albedo *= tone + (mottle - 0.5) * 0.26;
          albedo *= 1.0 - 0.22 * fm;
          albedo += vec3(0.04 * smoothstep(0.0, 0.1, h0));
        } else if (uDetailMode == 3) {
          float r = length(l);
          float seed = hash2(c.xy * 91.7 + c.z * 13.1);
          float dir = seed > 0.5 ? 1.0 : -1.0;
          float ang = dir * (2.6 * (1.2 - r) + uTime * (0.35 + 0.5 * seed));
          float cs = cos(ang);
          float sn = sin(ang);
          vec2 q = vec2(cs * l.x - sn * l.y, sn * l.x + cs * l.y);
          float n = vnoise2(q * 2.4 + seed * 17.0 + uTime * 0.15) * 0.6
                  + vnoise2(q * 5.0 - seed * 9.0) * 0.4;
          float heat = clamp(1.05 - r * 0.5 + (n - 0.5) * 0.9, 0.0, 1.0);
          vec3 col = mix(vec3(0.8, 0.1, 0.02), vec3(1.0, 0.55, 0.08), smoothstep(0.15, 0.55, heat));
          col = mix(col, vec3(1.0, 0.95, 0.7), smoothstep(0.55, 0.92, heat));
          albedo = col;
        }

        // Infinite-sun ring shadow onto planet
        float sunMask = 1.0;
        if (uRingShadow > 0.5 && abs(L.y) > 0.0001) {
          float t = -vWorldPos.y / L.y;
          if (t > 0.0) {
            vec2 q = vWorldPos.xz + L.xz * t;
            float dist = length(q);
            sunMask = 1.0 - step(uRingInner, dist) * step(dist, uRingOuter);
          }
        }

        // 3. Lighting model
        vec3 lit = albedo;
        if (uLightMode == 0) {
          float ndotl = dot(Nb, L);
          float diff = max(ndotl, 0.0);
          float back = max(dot(Nb, -L), 0.0);
          lit = albedo * (uAmbient + vec3(0.72) * diff * sunMask + uBackfill * back * 0.55);
        } else if (uLightMode == 1) {
          float ndotl = dot(Nb, L);
          float uCut = 0.2;
          float tt = clamp((ndotl - uCut) / (1.0 - uCut), 0.0, 1.0);
          float edge = smoothstep(uCut - 0.01, uCut + 0.01, ndotl) * sunMask;
          float lVal = 0.03 + edge * (0.85 + 0.65 * tt);
          lit = albedo * (uAmbient * 0.5 + vec3(lVal));
        }

        // 4. Terminator sunset modifier (strictly zero on daylight side)
        if (uSunset > 0.5 && uLightMode != 2) {
          float ndotl = dot(N, L);
          float band = smoothstep(-0.10, 0.01, ndotl) * (1.0 - smoothstep(0.01, 0.14, ndotl));
          vec3 sunsetTint = vec3(1.0, 0.42, 0.12);
          lit = mix(lit, lit * 0.78 + sunsetTint * 0.22, band * 0.45);
        }

        gl_FragColor = vec4(lit, uAlpha);
        #include <colorspace_fragment>
      }
    `,
  });
}

export function mossCreateCloudMaterial({
  time = 0,
  sunDir,
  driftSpeed = [0.03, 0.0, 0.02],
  opacity = 0.92,
  sunset = true,
} = {}) {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    uniforms: {
      uTime: { value: time },
      uSunDir: { value: sunDir ? sunDir.clone() : new THREE.Vector3(1, 1, 1).normalize() },
      uDrift: { value: new THREE.Vector3(driftSpeed[0], driftSpeed[1], driftSpeed[2]) },
      uOpacity: { value: opacity },
      uSunset: { value: sunset ? 1.0 : 0.0 },
      uAlpha: { value: 1.0 },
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
      uniform vec3 uDrift;
      uniform float uOpacity;
      uniform float uSunset;
      uniform float uAlpha;
      varying float vCover;
      varying vec3 vDir;
      varying vec3 vWorldN;
      ${MOSS_GLSL_NOISE_3D}
      void main() {
        vec3 p = vDir * 4.0 + uDrift * uTime;
        float n = vnoise3(p) * 0.55 + vnoise3(p * 2.1) * 0.3 + vnoise3(p * 4.3) * 0.15;
        float d = n + (vCover - 0.5) * 0.9;
        float a = smoothstep(0.52, 0.72, d);
        float ndotl = dot(normalize(vWorldN), normalize(uSunDir));
        float lit = clamp(ndotl * 0.9 + 0.25, 0.12, 1.0);
        vec3 col = vec3(lit);
        float band = smoothstep(-0.12, 0.01, ndotl) * (1.0 - smoothstep(0.01, 0.16, ndotl));
        vec3 sunsetCol = vec3(1.0, 0.52, 0.18) * max(lit, 0.45);
        col = mix(col, sunsetCol, band * 0.65 * uSunset);
        gl_FragColor = vec4(col, a * uOpacity * uAlpha);
        #include <colorspace_fragment>
      }
    `,
  });
}

export function mossCreateRingMaterial({
  color = '#d8c39b',
  opacity = 0.78,
  sunDir,
  ambient,
  backfill,
  planetRadius = 10.0,
  ringShadow = true,
} = {}) {
  return new THREE.ShaderMaterial({
    side: THREE.DoubleSide,
    transparent: true,
    uniforms: {
      uColor: { value: new THREE.Color(color) },
      uOpacity: { value: opacity },
      uSunDir: { value: sunDir ? sunDir.clone() : new THREE.Vector3(1, 1, 1).normalize() },
      uAmbient: { value: ambient ? ambient.clone() : new THREE.Color() },
      uBackfill: { value: backfill ? backfill.clone() : new THREE.Color() },
      uPlanetRadius: { value: planetRadius },
      uRingShadow: { value: ringShadow ? 1.0 : 0.0 },
      uAlpha: { value: 1.0 },
    },
    vertexShader: `
      varying vec3 vWorldPos;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldPos = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      uniform vec3 uColor;
      uniform float uOpacity;
      uniform vec3 uSunDir;
      uniform vec3 uAmbient;
      uniform vec3 uBackfill;
      uniform float uPlanetRadius;
      uniform float uRingShadow;
      uniform float uAlpha;
      varying vec3 vWorldPos;
      void main() {
        vec3 L = normalize(uSunDir);
        float sunMask = 1.0;
        if (uRingShadow > 0.5) {
          float proj = dot(vWorldPos, L);
          if (proj < 0.0) {
            float d = length(vWorldPos - L * proj);
            sunMask = step(uPlanetRadius, d);
          }
        }
        vec3 lit = uColor * (uAmbient + vec3(0.75) * sunMask + uBackfill * 0.55);
        gl_FragColor = vec4(lit, uOpacity * uAlpha);
        #include <colorspace_fragment>
      }
    `,
  });
}
