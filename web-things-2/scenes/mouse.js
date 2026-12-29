// ============================================================================
// Mouse — Single-body planetary toolkit workbench
// Uses mouseSphere.js for reusable Class I Goldberg hex-sphere geometry.
// All body parameters live in the JSON-serializable MOUSE_BODIES object so
// definitions can be saved/exported as JSON later.
// ============================================================================
import * as THREE from '../../vendor/three/three.module.min.js';
import { Redshift } from '../../redshift/index.js';
import { mouseBuildSphere } from './mouseSphere.js';

const MOUSE_BODIES = {
  earth: {
    label: 'Earth',
    level: 25,
    radius: 10.0,
    cameraRadius: null,
    spinSeconds: 60,
    edges: { color: '#334155', opacity: 0.55, scale: 1.0008 },
    surface: { type: 'earthBiomes', roughness: 0.55, metalness: 0.0 },
    secondary: {
      type: 'clouds',
      label: 'Clouds',
      defaultOn: true,
      level: 10,
      scale: 1.02,
      driftSpeed: [0.03, 0.0, 0.02],
      opacity: 0.92,
    },
  },
  moon: {
    label: 'Moon',
    level: 11,
    radius: 10.0,
    cameraRadius: null,
    spinSeconds: 300,
    edges: { color: '#4b5563', opacity: 0.25, scale: 1.0 },
    surface: { type: 'craters', bump: 0.6, cut: 0.2, hexDiv: 0.64 },
    secondary: null,
  },
  saturn: {
    label: 'Saturn',
    level: 16,
    radius: 10.0,
    cameraRadius: 48,
    spinSeconds: 90,
    edges: null,
    surface: { type: 'bands', freq: 14.0, roughness: 0.75, metalness: 0.0 },
    secondary: {
      type: 'rings',
      label: 'Rings',
      defaultOn: true,
      innerScale: 1.35,
      outerScale: 2.3,
      tiltOffset: 0.32,
      color: '#d8c39b',
      opacity: 0.78,
      segments: 72,
    },
  },
  sun: {
    label: 'Sun',
    level: 20,
    radius: 10.0,
    cameraRadius: null,
    spinSeconds: 0,
    edges: { color: '#7a1d05', opacity: 0.35, scale: 1.0 },
    surface: { type: 'solarStorm', hexDiv: 0.64 },
    secondary: null,
  },
};

const MOUSE_SUN_LIGHT_POS = [30, 30, 30];
const MOUSE_SUN_DIR = new THREE.Vector3(
  MOUSE_SUN_LIGHT_POS[0],
  MOUSE_SUN_LIGHT_POS[1],
  MOUSE_SUN_LIGHT_POS[2]
).normalize();
const MOUSE_AMBIENT_OFF = { color: 0x1e293b, intensity: 0.25 }; // dark blue-gray
const MOUSE_AMBIENT_ON = { color: 0x4c1d95, intensity: 0.75 }; // medium midnight purple

export class MouseScene {
  constructor(ctx) {
    this.ctx = ctx;
    this.rs = new Redshift(ctx, {
      background: '#1e1b4b',
      cameraPos: [0, 20, 40],
      cameraTarget: [0, 0, 0],
      fovAxis: 'minor',
      near: 0.2,
      far: 2000,
      minRadius: 3.0,
      maxRadius: 200,
      defaultLighting: false,
      defaultGround: false,
      showResetButtons: false,
      showInfo: false,
      embedText: 'Hex Earth (L25)',
    });

    if (this.rs.isEmbed) return;

    this.ambientLight = new THREE.AmbientLight(MOUSE_AMBIENT_OFF.color, MOUSE_AMBIENT_OFF.intensity);
    this.rs.scene.add(this.ambientLight);
    this.sunLight = new THREE.DirectionalLight(0xffffff, 2.2);
    this.sunLight.position.set(MOUSE_SUN_LIGHT_POS[0], MOUSE_SUN_LIGHT_POS[1], MOUSE_SUN_LIGHT_POS[2]);
    this.rs.scene.add(this.sunLight);
    this.backfillLight = new THREE.DirectionalLight(0x64748b, 0.95);
    this.backfillLight.position.set(-MOUSE_SUN_LIGHT_POS[0], -MOUSE_SUN_LIGHT_POS[1], -MOUSE_SUN_LIGHT_POS[2]);
    this.backfillLight.visible = false;
    this.rs.scene.add(this.backfillLight);
    this._backfillOn = false;

    this._time = 0;
    this._activeBody = null;
    this._secondaryOn = true;

    // Collapsible right-hand submenu sections (min view vs expanded max view)
    this._buildSceneSection();
    this._buildObjectSection();
    this._buildSecondarySection();

    // Instant touch/pointer press feedback for iPad/iOS buttons
    this._bindPressFeedback();

    // Show Earth on startup
    this._mountBody('earth');
  }

  _bindPressFeedback() {
    const hud = this.rs.hudEl;
    if (!hud) return;
    const clear = () => {
      for (const el of hud.querySelectorAll('.is-pressed')) el.classList.remove('is-pressed');
    };
    const onDown = (e) => {
      const btn = e.target && e.target.closest ? e.target.closest('.pd-etch-btn') : null;
      if (btn && !btn.disabled) btn.classList.add('is-pressed');
    };
    hud.addEventListener('touchstart', onDown, { passive: true });
    hud.addEventListener('touchend', clear, { passive: true });
    hud.addEventListener('touchcancel', clear, { passive: true });
    hud.addEventListener('pointerdown', onDown, { passive: true });
    hud.addEventListener('pointerup', clear, { passive: true });
    hud.addEventListener('pointercancel', clear, { passive: true });
    this._unbindPress = () => {
      hud.removeEventListener('touchstart', onDown);
      hud.removeEventListener('touchend', clear);
      hud.removeEventListener('touchcancel', clear);
      hud.removeEventListener('pointerdown', onDown);
      hud.removeEventListener('pointerup', clear);
      hud.removeEventListener('pointercancel', clear);
    };
  }

  _createSection(title, { min = [], max = [], expanded = false } = {}) {
    const wrap = document.createElement('div');
    wrap.className = 'pd-mouse-section' + (expanded ? ' is-expanded' : '');

    const hdr = document.createElement('button');
    hdr.type = 'button';
    hdr.className = 'pd-etch-btn pd-mouse-section-hdr';
    let isExpanded = Boolean(expanded);
    const syncHeader = () => {
      hdr.textContent = `${isExpanded ? '−' : '+'} ${title}`;
      wrap.classList.toggle('is-expanded', isExpanded);
    };
    hdr.addEventListener('click', () => {
      isExpanded = !isExpanded;
      syncHeader();
    });
    syncHeader();

    const body = document.createElement('div');
    body.className = 'pd-mouse-section-body';
    for (const el of min) body.appendChild(el);

    const maxWrap = document.createElement('div');
    maxWrap.className = 'pd-mouse-section-max';
    for (const el of max) maxWrap.appendChild(el);
    body.appendChild(maxWrap);

    wrap.append(hdr, body);
    this.rs.addControl(wrap);
    return { wrap, hdr, body, maxWrap, setExpanded: (v) => { isExpanded = Boolean(v); syncHeader(); } };
  }

  _buildSceneSection() {
    const resetCamBtn = document.createElement('button');
    resetCamBtn.type = 'button';
    resetCamBtn.className = 'pd-etch-btn';
    resetCamBtn.textContent = 'Reset Cam';
    resetCamBtn.addEventListener('click', () => {
      this.rs.resetCamera();
    });

    const backfillBtn = document.createElement('button');
    backfillBtn.type = 'button';
    backfillBtn.className = 'pd-etch-btn pd-etch-toggle';
    backfillBtn.textContent = 'Backfill';
    backfillBtn.addEventListener('click', () => {
      this._backfillOn = !this._backfillOn;
      backfillBtn.classList.toggle('is-on', this._backfillOn);
      this.backfillLight.visible = this._backfillOn;
      const amb = this._backfillOn ? MOUSE_AMBIENT_ON : MOUSE_AMBIENT_OFF;
      this.ambientLight.color.setHex(amb.color);
      this.ambientLight.intensity = amb.intensity;
    });
    this._backfillBtn = backfillBtn;

    const camInfoEl = document.createElement('pre');
    camInfoEl.className = 'pd-etch-info';
    camInfoEl.style.fontSize = '11px';
    camInfoEl.style.padding = '6px 8px';
    this._camInfoEl = camInfoEl;
    this._lastCamInfo = '';

    this._sceneSection = this._createSection('Scene', {
      min: [resetCamBtn],
      max: [backfillBtn, camInfoEl],
      expanded: false,
    });
  }

  _buildObjectSection() {
    const keys = Object.keys(MOUSE_BODIES).sort((a, b) =>
      MOUSE_BODIES[a].label.localeCompare(MOUSE_BODIES[b].label)
    );

    const stepRow = document.createElement('div');
    stepRow.className = 'pd-etch-stepper';

    const stepObject = (delta) => {
      const curKey = this._objectSelect ? this._objectSelect.value : keys[0];
      const idx = Math.max(0, keys.indexOf(curKey));
      const nextIdx = (idx + delta + keys.length) % keys.length;
      this._mountBody(keys[nextIdx]);
    };

    const prevBtn = document.createElement('button');
    prevBtn.type = 'button';
    prevBtn.className = 'pd-etch-btn pd-etch-step-btn';
    prevBtn.textContent = '<';
    prevBtn.addEventListener('click', () => stepObject(-1));

    const nextBtn = document.createElement('button');
    nextBtn.type = 'button';
    nextBtn.className = 'pd-etch-btn pd-etch-step-btn';
    nextBtn.textContent = '>';
    nextBtn.addEventListener('click', () => stepObject(1));

    stepRow.append(prevBtn, nextBtn);

    const select = document.createElement('select');
    select.className = 'pd-mouse-select';
    select.setAttribute('aria-label', 'Object');
    for (const key of keys) {
      const opt = document.createElement('option');
      opt.value = key;
      opt.textContent = MOUSE_BODIES[key].label;
      select.appendChild(opt);
    }
    select.value = 'earth';
    select.addEventListener('change', () => {
      this._mountBody(select.value);
    });
    this._objectSelect = select;

    this._objectSection = this._createSection('Object', {
      min: [stepRow, select],
      max: [],
      expanded: false,
    });
  }

  _buildSecondarySection() {
    const labelEl = document.createElement('div');
    labelEl.className = 'pd-mouse-sec-label';
    this._secondaryLabelEl = labelEl;

    const toggleBtn = document.createElement('button');
    toggleBtn.type = 'button';
    toggleBtn.className = 'pd-etch-btn pd-etch-toggle is-on';
    toggleBtn.textContent = 'On';
    toggleBtn.addEventListener('click', () => {
      this._secondaryOn = !this._secondaryOn;
      this._syncSecondaryUi();
    });
    this._secondaryToggleBtn = toggleBtn;

    this._secondarySection = this._createSection('Secondary', {
      min: [labelEl, toggleBtn],
      max: [],
      expanded: false,
    });
  }

  _syncSecondaryUi() {
    const sec = this._activeBody && this._activeBody.def ? this._activeBody.def.secondary : null;
    if (!this._secondarySection) return;
    if (!sec) {
      this._secondarySection.wrap.style.display = 'none';
      return;
    }
    this._secondarySection.wrap.style.display = '';
    this._secondaryLabelEl.textContent = sec.label;
    this._secondaryToggleBtn.textContent = this._secondaryOn ? 'On' : 'Off';
    this._secondaryToggleBtn.classList.toggle('is-on', this._secondaryOn);
    if (this._activeBody.secondaryMesh) {
      this._activeBody.secondaryMesh.visible = this._secondaryOn;
    }
  }

  _mountBody(name) {
    const def = MOUSE_BODIES[name];
    if (!def) return;

    if (this._activeBody) {
      this.rs.scene.remove(this._activeBody.root);
      this._activeBody.dispose();
      this._activeBody = null;
    }

    const body = this._buildBody(def);
    if (!body) return;
    body.def = def;

    this._activeBody = body;
    this._secondaryOn = def.secondary ? Boolean(def.secondary.defaultOn) : false;
    this.rs.scene.add(body.root);
    if (this._objectSelect) this._objectSelect.value = name;
    this._syncSecondaryUi();

    const r0 = Math.hypot(0, 20, 40);
    this.rs.desiredTarget.set(0, 0, 0);
    this.rs.desiredRadius = def.cameraRadius !== null ? def.cameraRadius : r0;
  }

  _buildBody(def) {
    const root = new THREE.Group();
    const disposables = [];
    let secondaryMesh = null;
    let cloudMat = null;
    let sunMat = null;
    let moonMat = null;
    let spinTarget = root;

    const s = def.surface;
    const sphereOpts = {};
    if (s.type === 'craters' || s.type === 'solarStorm') {
      sphereOpts.colorFn = (x, y, z) => new THREE.Color(x, y, z);
    } else if (s.type === 'bands') {
      sphereOpts.colorFn = (_x, y) => {
        const b = 0.5 + 0.5 * Math.sin(y * s.freq);
        return new THREE.Color(0.84 + 0.08 * b, 0.72 + 0.09 * b, 0.50 + 0.08 * b);
      };
    }

    const built = mouseBuildSphere(def.level, def.radius, sphereOpts);
    disposables.push(built.geometry, built.edgesGeo);

    let mainMat = null;
    if (s.type === 'earthBiomes' || s.type === 'bands') {
      mainMat = new THREE.MeshStandardMaterial({
        color: 0xffffff,
        vertexColors: true,
        roughness: s.roughness,
        metalness: s.metalness,
        polygonOffset: true,
        polygonOffsetFactor: 1,
        polygonOffsetUnits: 1,
      });
    } else if (s.type === 'solarStorm') {
      sunMat = new THREE.ShaderMaterial({
        uniforms: {
          uTime: { value: 0 },
          uHexScale: { value: (def.level + 1) / s.hexDiv },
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
      mainMat = sunMat;
    } else if (s.type === 'craters') {
      moonMat = new THREE.ShaderMaterial({
        uniforms: {
          uHexScale: { value: (def.level + 1) / s.hexDiv },
          uSunDir: { value: MOUSE_SUN_DIR.clone() },
          uBump: { value: s.bump },
          uCut: { value: s.cut },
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
            g *= 1.0 - 0.18 * fm;
            g += 0.05 * smoothstep(0.0, 0.1, h0);
            vec3 albedo = vec3(g * 1.0, g * 0.98, g * 0.94);

            float diff = dot(Nb, normalize(uSunDir));
            float t = clamp((diff - uCut) / (1.0 - uCut), 0.0, 1.0);
            float edge = smoothstep(uCut - 0.01, uCut + 0.01, diff);
            float lit = 0.03 + edge * (0.85 + 0.65 * t);
            gl_FragColor = vec4(albedo * lit * 1.5, 1.0);
          }
        `,
      });
      mainMat = moonMat;
    }

    const mesh = new THREE.Mesh(built.geometry, mainMat);
    root.add(mesh);
    disposables.push(mainMat);

    if (def.edges) {
      const edgesMat = new THREE.LineBasicMaterial({
        color: def.edges.color,
        transparent: true,
        opacity: def.edges.opacity,
      });
      const edgesLines = new THREE.LineSegments(built.edgesGeo, edgesMat);
      if (def.edges.scale && def.edges.scale !== 1.0) {
        edgesLines.scale.setScalar(def.edges.scale);
      }
      mesh.add(edgesLines);
      disposables.push(edgesMat);
    }

    const sec = def.secondary;
    if (sec && sec.type === 'clouds') {
      const cloudBuilt = mouseBuildSphere(sec.level, def.radius * sec.scale, {
        colorFn: (x, y, z) => {
          const v = 0.5 + 0.5 * Math.sin(3.1 * x + 1.3) * Math.sin(2.7 * y + 0.4) * Math.sin(3.5 * z + 2.1)
            + 0.25 * Math.sin(7.3 * x + 5.0 * z);
          const c = Math.max(0, Math.min(1, v));
          return new THREE.Color(c, c, c);
        },
      });
      cloudMat = new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        uniforms: {
          uTime: { value: 0 },
          uSunDir: { value: MOUSE_SUN_DIR.clone() },
          uDrift: { value: new THREE.Vector3(sec.driftSpeed[0], sec.driftSpeed[1], sec.driftSpeed[2]) },
          uOpacity: { value: sec.opacity },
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
            vec3 p = vDir * 4.0 + uDrift * uTime;
            float n = vnoise(p) * 0.55 + vnoise(p * 2.1) * 0.3 + vnoise(p * 4.3) * 0.15;
            float d = n + (vCover - 0.5) * 0.9;
            float a = smoothstep(0.52, 0.72, d);
            float lit = clamp(dot(normalize(vWorldN), normalize(uSunDir)) * 0.9 + 0.25, 0.12, 1.0);
            gl_FragColor = vec4(vec3(lit), a * uOpacity);
          }
        `,
      });
      secondaryMesh = new THREE.Mesh(cloudBuilt.geometry, cloudMat);
      root.add(secondaryMesh);
      disposables.push(cloudBuilt.geometry, cloudBuilt.edgesGeo, cloudMat);
    } else if (sec && sec.type === 'rings') {
      spinTarget = mesh; // keep rings fixed while planet rotates
      const ringGeo = new THREE.RingGeometry(
        def.radius * sec.innerScale,
        def.radius * sec.outerScale,
        sec.segments
      );
      const ringMat = new THREE.MeshStandardMaterial({
        color: sec.color,
        roughness: 0.85,
        metalness: 0.0,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: sec.opacity,
      });
      secondaryMesh = new THREE.Mesh(ringGeo, ringMat);
      secondaryMesh.rotation.x = Math.PI / 2 - sec.tiltOffset;
      root.add(secondaryMesh);
      disposables.push(ringGeo, ringMat);
    }

    return {
      root,
      secondaryMesh,
      update: (delta, time) => {
        if (cloudMat) cloudMat.uniforms.uTime.value = time;
        if (sunMat) sunMat.uniforms.uTime.value = time;
        if (def.spinSeconds > 0) {
          spinTarget.rotation.y += delta * ((Math.PI * 2) / def.spinSeconds);
        }
        if (moonMat) {
          const ry = root.rotation.y;
          moonMat.uniforms.uSunDir.value.set(
            MOUSE_SUN_DIR.x * Math.cos(ry) - MOUSE_SUN_DIR.z * Math.sin(ry),
            MOUSE_SUN_DIR.y,
            MOUSE_SUN_DIR.x * Math.sin(ry) + MOUSE_SUN_DIR.z * Math.cos(ry)
          );
        }
      },
      dispose: () => {
        for (const d of disposables) d.dispose();
      },
    };
  }

  draw(dt) {
    this.rs.frame(dt, {
      onUpdate: (delta) => {
        if (!this._activeBody) return;
        this._time += delta;
        this._activeBody.update(delta, this._time);
        if (this._camInfoEl && this._sceneSection && this._sceneSection.wrap.classList.contains('is-expanded')) {
          const c = this.rs.camera.position;
          const t = this.rs.lookAtTarget;
          const f = (n) => (Math.abs(n) < 0.05 ? 0 : n).toFixed(1);
          const text = `cam  ${f(c.x)}, ${f(c.y)}, ${f(c.z)}\nlook ${f(t.x)}, ${f(t.y)}, ${f(t.z)}`;
          if (text !== this._lastCamInfo) {
            this._lastCamInfo = text;
            this._camInfoEl.textContent = text;
          }
        }
      },
    });
  }

  destroy() {
    if (this._unbindPress) {
      this._unbindPress();
      this._unbindPress = null;
    }
    if (this._activeBody) {
      this.rs.scene.remove(this._activeBody.root);
      this._activeBody.dispose();
      this._activeBody = null;
    }
    if (this.rs) {
      this.rs.destroy();
      this.rs = null;
    }
  }
}
