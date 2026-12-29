// ============================================================================
// Kudzu — Multi-Size Rubik's Cube (2x2–5x5) + Direct Slice Drag/Flick + Explode
// ============================================================================
import * as THREE from '../../vendor/three/three.module.min.js';
import { Redshift } from '../../redshift/index.js';
import { kudzuSolveCube } from './kudzuSolver.js';

const KUDZU_MAX_PITCH = (75 * Math.PI) / 180; // Pole-locked ±75°
const KUDZU_Z_AXIS = new THREE.Vector3(0, 0, 1);
const KUDZU_AXIS_VECS = [
  new THREE.Vector3(1, 0, 0),
  new THREE.Vector3(0, 1, 0),
  new THREE.Vector3(0, 0, 1),
];
const KUDZU_AXIS_NAMES = ['x', 'y', 'z'];

// Slice drag & flick tuning
const KUDZU_DEBUG_TOUCH = false;          // Toggle touch crosshairs & cubie face highlight
const KUDZU_LOCK_PX = 4;                  // Slightest drag (~4px) locks slice axis & begins turning
const KUDZU_UNLOCK_ANGLE = (4 * Math.PI) / 180;     // Original slab must return under 4° to change mind
const KUDZU_ALT_UNLOCK_ANGLE = (45 * Math.PI) / 180; // Alternate slab must be under 45° to switch into it
const KUDZU_SNAP_THRESHOLD = Math.PI / 6; // 1/3 of a 90° turn (30°) to commit on slow drag
const KUDZU_FLICK_MIN_PX = 10;            // Minimum pixel travel for a flick
const KUDZU_FLICK_VEL = 2.4;              // rad/s angular velocity threshold for flick
const KUDZU_SNAP_SPEED = 7.5;             // rad/s set speed for completing/canceling a turn (~0.21s per 90°)
const KUDZU_SCRAMBLE_SPEED = 3 * (Math.PI / 2); // Base auto-turn speed: 3 quarter-turns/sec (1/3s per turn)
const KUDZU_BADGE_PERSIST = 2.0;          // Seconds count badge stays visible after lifting finger

// Turns 1..3: 1x (3/s), turns 3->5: ramp to 2x (6/s), turns 10->12: ramp to 4x (12/s)
function kudzuAutoTurnSpeed(turnNumber) {
  if (turnNumber <= 3) return KUDZU_SCRAMBLE_SPEED;
  if (turnNumber < 5) return KUDZU_SCRAMBLE_SPEED * (1 + (turnNumber - 3) / 2);
  if (turnNumber <= 10) return KUDZU_SCRAMBLE_SPEED * 2;
  if (turnNumber < 12) return KUDZU_SCRAMBLE_SPEED * (2 + (turnNumber - 10));
  return KUDZU_SCRAMBLE_SPEED * 4;
}

const KUDZU_SIZES = [2, 3, 4, 5];
// Realistic tabletop sizing: 2x2 slightly smaller, 4x4 & 5x5 progressively larger
const KUDZU_OUTER_WIDTH = {
  2: 2.6,
  3: 3.0,
  4: 3.25,
  5: 3.45,
};

// Standard WCA face order (U, R, F, D, L, B) and sticker color palette
const KUDZU_COLOR_MAP = {
  W: 0xf8fafc, // U (+Y) White
  R: 0xdc2626, // R (+X) Red
  G: 0x16a34a, // F (+Z) Green
  Y: 0xfacc15, // D (-Y) Yellow
  O: 0xf97316, // L (-X) Orange
  B: 0x0284c7, // B (-Z) Blue
};
const KUDZU_FACE_CODES = ['W', 'R', 'G', 'Y', 'O', 'B'];

function kudzuSolvedState(n) {
  const perFace = n * n;
  let out = '';
  for (let f = 0; f < 6; f++) out += KUDZU_FACE_CODES[f].repeat(perFace);
  return out;
}

function kudzuValidateState(n, str) {
  if (typeof str !== 'string' || str.length !== 6 * n * n) return kudzuSolvedState(n);
  for (let i = 0; i < str.length; i++) {
    if (!KUDZU_COLOR_MAP[str[i]]) return kudzuSolvedState(n);
  }
  return str;
}

// Build a rounded-rectangle 2D THREE.Shape centered at (0, 0)
function kudzuRoundedRectShape(size, radius) {
  const s = new THREE.Shape();
  const h = size * 0.5;
  const r = Math.min(radius, h * 0.45);
  s.moveTo(-h + r, -h);
  s.lineTo(h - r, -h);
  s.quadraticCurveTo(h, -h, h, -h + r);
  s.lineTo(h, h - r);
  s.quadraticCurveTo(h, h, h - r, h);
  s.lineTo(-h + r, h);
  s.quadraticCurveTo(-h, h, -h, h - r);
  s.lineTo(-h, -h + r);
  s.quadraticCurveTo(-h, -h, -h + r, -h);
  return s;
}

// Beveled dark-charcoal plastic cubie core centered at (0, 0, 0)
function kudzuBuildCubieGeo(size = 1.0, bevel = 0.052) {
  const inner = size - bevel * 2;
  const shape = kudzuRoundedRectShape(inner, 0.042);
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: inner,
    bevelEnabled: true,
    bevelThickness: bevel,
    bevelSize: bevel,
    bevelSegments: 4,
    curveSegments: 5,
  });
  geo.center();
  return geo;
}

// Raised rounded-square sticker tile with slight physical thickness & top edge bevel
function kudzuBuildStickerGeo(size = 0.86, thick = 0.022) {
  const shape = kudzuRoundedRectShape(size - 0.016, 0.06);
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: thick,
    bevelEnabled: true,
    bevelThickness: 0.008,
    bevelSize: 0.008,
    bevelSegments: 1,
    curveSegments: 3,
  });
  // Shift so back face sits cleanly at z = 0 and sticker protrudes slightly along +Z
  geo.translate(0, 0, 0.004);
  return geo;
}

// Snap a quaternion's 3x3 rotation matrix to exact {-1, 0, +1} integers (zero float drift)
function kudzuSnapQuaternionExact(quat, scratchMat) {
  scratchMat.makeRotationFromQuaternion(quat);
  const e = scratchMat.elements;
  e[0] = Math.round(e[0]); e[1] = Math.round(e[1]); e[2] = Math.round(e[2]); e[3] = 0;
  e[4] = Math.round(e[4]); e[5] = Math.round(e[5]); e[6] = Math.round(e[6]); e[7] = 0;
  e[8] = Math.round(e[8]); e[9] = Math.round(e[9]); e[10] = Math.round(e[10]); e[11] = 0;
  e[12] = 0;               e[13] = 0;               e[14] = 0;                e[15] = 1;
  quat.setFromRotationMatrix(scratchMat);
}

// Exact integer 90-degree rotation of (gx, gy, gz) in [0..n-1] around positive axisIdx by k quarter-turns
function kudzuRotateGridIndex(gx, gy, gz, axisIdx, quarterTurns, n) {
  const steps = ((quarterTurns % 4) + 4) % 4;
  const last = n - 1;
  let x = gx;
  let y = gy;
  let z = gz;
  for (let s = 0; s < steps; s++) {
    if (axisIdx === 0) {
      const ny = last - z;
      const nz = y;
      y = ny;
      z = nz;
    } else if (axisIdx === 1) {
      const nx = z;
      const nz = last - x;
      x = nx;
      z = nz;
    } else {
      const nx = last - y;
      const ny = x;
      x = nx;
      y = ny;
    }
  }
  return [x, y, z];
}

export class KudzuScene {
  constructor(ctx) {
    this.ctx = ctx;
    // Fixed camera at (0, 0, 10) looking at origin; FOV locked to short edge; manual camera disabled
    this.rs = new Redshift(ctx, {
      background: '#283375', // midnight-leaning indigo blue
      fov: 38,
      fovAxis: 'minor',
      cameraPos: [0, 0, 10],
      cameraTarget: [0, 0, 0],
      manualCamera: false,
      defaultLighting: false,
      defaultGround: false,
      showResetButtons: false,
      showInfo: false,
      embedText: 'Rubik’s Cube',
    });

    if (this.rs.isEmbed) return;

    // Bright ambient + full white directional light at (10, 10, 10) + opposite fill light
    this.ambientLight = new THREE.AmbientLight(0xf1f5f9, 1.45);
    this.rs.scene.add(this.ambientLight);

    this.dirLight = new THREE.DirectionalLight(0xffffff, 1.8);
    this.dirLight.position.set(10, 10, 10);
    this.rs.scene.add(this.dirLight);

    this.fillLight = new THREE.DirectionalLight(0xe2e8f0, 0.45);
    this.fillLight.position.set(-8, -6, 6);
    this.rs.scene.add(this.fillLight);

    // Root container for the active cube (spins with pole-locked 1-finger drag)
    this.cubeRoot = new THREE.Group();
    this.cubeRoot.rotation.order = 'XYZ';
    this.rs.scene.add(this.cubeRoot);

    this.cubiesGroup = new THREE.Group();
    this.cubeRoot.add(this.cubiesGroup);

    // Temporary pivot for rotating an active slice cleanly around a single axis
    this.slicePivot = new THREE.Group();
    this.cubeRoot.add(this.slicePivot);

    // Shared geometries & distinct materials: soft-sheen dark charcoal plastic vs. satin-vinyl stickers
    this.cubieGeo = kudzuBuildCubieGeo(1.0, 0.052);
    this.stickerGeo = kudzuBuildStickerGeo(0.86, 0.022);
    this.plasticMat = new THREE.MeshPhysicalMaterial({
      color: 0x22262e,         // slightly lighter dark charcoal
      roughness: 0.36,         // softer sheen so directional light doesn't glare white
      metalness: 0.04,
      specularIntensity: 0.35, // caps specular highlight so bevels never pop white
    });
    this.stickerMats = {};
    for (const [code, hex] of Object.entries(KUDZU_COLOR_MAP)) {
      this.stickerMats[code] = new THREE.MeshStandardMaterial({
        color: hex,
        roughness: 0.38, // rich satin vinyl feel
        metalness: 0.02,
      });
    }

    // Helper to build a framed cubie-face highlight square (green = start, orange = fwd, yellow = bwd)
    this.targetRimGeo = new THREE.PlaneGeometry(0.92, 0.92);
    this.targetGeo = new THREE.PlaneGeometry(0.82, 0.82);
    const makeMarker = (rimHex, fillHex) => {
      const grp = new THREE.Group();
      const rimMat = new THREE.MeshBasicMaterial({ color: rimHex, side: THREE.DoubleSide });
      const fillMat = new THREE.MeshBasicMaterial({ color: fillHex, side: THREE.DoubleSide });
      const rim = new THREE.Mesh(this.targetRimGeo, rimMat);
      const fill = new THREE.Mesh(this.targetGeo, fillMat);
      fill.position.z = 0.008;
      grp.add(rim, fill);
      grp.visible = false;
      this.cubeRoot.add(grp);
      return { grp, rimMat, fillMat };
    };

    const startM = makeMarker(0x052e16, 0x4ade80); // Green: touched cubie
    const fwdM = makeMarker(0x431407, 0xff8800);   // Orange: forward projected neighbor
    const bwdM = makeMarker(0x422006, 0xffe600);   // Yellow: backward projected neighbor
    this.targetGroup = startM.grp;
    this.fwdTargetGroup = fwdM.grp;
    this.bwdTargetGroup = bwdM.grp;
    this._markerMats = [
      startM.rimMat, startM.fillMat,
      fwdM.rimMat, fwdM.fillMat,
      bwdM.rimMat, bwdM.fillMat,
    ];

    // 2D SVG overlay for two full-screen crosshairs (green = finger down, orange = live drag)
    const svgNS = 'http://www.w3.org/2000/svg';
    const svg = document.createElementNS(svgNS, 'svg');
    svg.setAttribute('preserveAspectRatio', 'none');
    svg.style.position = 'absolute';
    svg.style.inset = '0';
    svg.style.width = '100%';
    svg.style.height = '100%';
    svg.style.pointerEvents = 'none';
    svg.style.zIndex = '5';
    svg.style.display = 'none';

    const makeEl = (tag, attrs) => {
      const el = document.createElementNS(svgNS, tag);
      for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, String(v));
      return el;
    };

    const makeCrosshair = (color) => {
      const hBg = makeEl('line', { stroke: 'rgba(15, 23, 42, 0.75)', 'stroke-width': 6 });
      const vBg = makeEl('line', { stroke: 'rgba(15, 23, 42, 0.75)', 'stroke-width': 6 });
      const h = makeEl('line', { stroke: color, 'stroke-width': 3 });
      const v = makeEl('line', { stroke: color, 'stroke-width': 3 });
      const dot = makeEl('circle', {
        r: 9,
        fill: 'none',
        stroke: color,
        'stroke-width': 3,
      });
      svg.appendChild(hBg);
      svg.appendChild(vBg);
      svg.appendChild(h);
      svg.appendChild(v);
      svg.appendChild(dot);
      return { hBg, vBg, h, v, dot };
    };

    this._crossDown = makeCrosshair('#4ade80'); // Green: finger-down
    this._crossDrag = makeCrosshair('#ff8800'); // Orange: live drag
    this._touchDownPos = null;

    ctx.el.appendChild(svg);
    this._dragSvg = svg;

    // Scratch math objects for analytic raycast, screen projection & exact rotation snapping
    this._raycaster = new THREE.Raycaster();
    this._ndc = new THREE.Vector2();
    this._invCubeMat = new THREE.Matrix4();
    this._rayOrigin = new THREE.Vector3();
    this._rayDir = new THREE.Vector3();
    this._hitNormal = new THREE.Vector3();
    this._tmpVecA = new THREE.Vector3();
    this._tmpVecB = new THREE.Vector3();
    this._tmpMat = new THREE.Matrix4();
    this._tmpQuat = new THREE.Quaternion();

    // Gesture & diagnostic drag-vector state (slab rotation temporarily disabled for UX tuning)
    this._dragMode = null; // 'rotate' | 'diag'
    this._diagDrag = null;
    this._sliceGrab = null;
    this._sliceAnim = null;
    this._clockSec = 0;

    // Pole-locked cube rotation state, tilted slightly down to show top face
    this.yaw = 0.45;
    this.pitch = 0.42;
    this.desiredYaw = this.yaw;
    this.desiredPitch = this.pitch;
    this._prevTouchCount = 0;
    this.cubeRoot.rotation.set(this.pitch, this.yaw, 0);

    // Load persisted active cube size and per-size facelet states (2x2 through 5x5)
    const saved = ctx.saved || {};
    const savedCubes = saved.cubes && typeof saved.cubes === 'object' ? saved.cubes : {};
    this.savedCubes = {};
    for (const n of KUDZU_SIZES) {
      this.savedCubes[n] = kudzuValidateState(n, savedCubes[n]);
    }
    this.cubeSize = KUDZU_SIZES.includes(saved.size) ? saved.size : 3;
    this.cubies = [];

    // Explode hold-button state (0.5s ease-out expand to ~5x5x5 world volume, 0.075s linear slam-shut)
    this._exploding = false;
    this._explodeT = 0;
    this._explodeVisual = 0;
    this._explodeMaxGap = 1.0;

    // Two-button size switcher row: <  >
    const sizeRow = document.createElement('div');
    sizeRow.className = 'pd-etch-stepper';

    const prevBtn = document.createElement('button');
    prevBtn.type = 'button';
    prevBtn.className = 'pd-etch-btn pd-etch-step-btn';
    prevBtn.textContent = '<';
    prevBtn.addEventListener('click', () => this._stepSize(-1));
    sizeRow.appendChild(prevBtn);

    const nextBtn = document.createElement('button');
    nextBtn.type = 'button';
    nextBtn.className = 'pd-etch-btn pd-etch-step-btn';
    nextBtn.textContent = '>';
    nextBtn.addEventListener('click', () => this._stepSize(1));
    sizeRow.appendChild(nextBtn);

    this._prevSizeBtn = prevBtn;
    this._nextSizeBtn = nextBtn;
    this.rs.addControl(sizeRow);

    // Shared press-and-hold binder (touchstart/touchend + desktop pointerdown/pointerup)
    const bindHold = (btn, onChange) => {
      btn.addEventListener(
        'touchstart',
        (ev) => {
          ev.preventDefault();
          ev.stopPropagation();
          onChange(true);
        },
        { passive: false }
      );
      const endTouch = (ev) => {
        ev.preventDefault();
        ev.stopPropagation();
        onChange(false);
      };
      btn.addEventListener('touchend', endTouch, { passive: false });
      btn.addEventListener('touchcancel', endTouch, { passive: false });

      btn.addEventListener('pointerdown', (ev) => {
        if (ev.pointerType === 'touch') return;
        ev.preventDefault();
        onChange(true);
      });
      const endPointer = (ev) => {
        if (ev.pointerType === 'touch') return;
        onChange(false);
      };
      btn.addEventListener('pointerup', endPointer);
      btn.addEventListener('pointercancel', endPointer);
      btn.addEventListener('pointerleave', endPointer);
    };

    const makeBadgedHoldRow = (label, onChange) => {
      const row = document.createElement('div');
      row.style.display = 'flex';
      row.style.alignItems = 'center';
      row.style.justifyContent = 'flex-end';
      row.style.gap = '6px';
      row.style.pointerEvents = 'none';

      const badge = document.createElement('span');
      badge.style.display = 'none';
      badge.style.padding = '3px 7px';
      badge.style.borderRadius = '6px';
      badge.style.background = 'rgba(15, 23, 42, 0.78)';
      badge.style.border = '1px solid rgba(148, 163, 184, 0.35)';
      badge.style.color = '#f8fafc';
      badge.style.fontSize = '12px';
      badge.style.fontWeight = '700';
      badge.style.fontVariantNumeric = 'tabular-nums';
      badge.style.lineHeight = '1.2';
      badge.style.pointerEvents = 'none';

      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'pd-etch-btn pd-etch-toggle';
      btn.textContent = label;
      bindHold(btn, onChange);

      row.appendChild(badge);
      row.appendChild(btn);
      this.rs.addControl(row);
      return { row, badge, btn };
    };

    // Press-and-hold Explode button
    const explodeBtn = document.createElement('button');
    explodeBtn.type = 'button';
    explodeBtn.className = 'pd-etch-btn pd-etch-toggle';
    explodeBtn.textContent = 'Explode';
    this._explodeBtn = explodeBtn;

    const setExploding = (active) => {
      if (this._exploding === active) return;
      if (active) {
        this._scrambling = false;
        if (this._scrambleBtn) this._scrambleBtn.classList.remove('is-on');
        this._forceFinishSlice();
      }
      this._exploding = active;
      explodeBtn.classList.toggle('is-on', active);
    };
    bindHold(explodeBtn, setExploding);
    this.rs.addControl(explodeBtn);

    // Scramble state & press-and-hold button (3 turns/sec -> ramps to 6 turns/sec after turn 3)
    this._scrambling = false;
    this._scrambleCount = 0;
    this._scrambleFade = 0;
    this._lastScrambleMove = null;

    const scrambleUi = makeBadgedHoldRow('Scramble', (active) => {
      if (this._scrambling === active) return;
      this._scrambling = active;
      scrambleUi.btn.classList.toggle('is-on', active);
      if (active) {
        // Cancel any active hint, explode, or human drag cleanly
        if (this._hinting) {
          this._hinting = false;
          this._hintQueue = null;
          if (this._hintBtn) this._hintBtn.classList.remove('is-on');
        }
        if (this._exploding) {
          this._exploding = false;
          explodeBtn.classList.remove('is-on');
        }
        if (this._sliceGrab) {
          if (this._sliceGrab.locked && this._sliceGrab.cubies) {
            this._commitSliceAnim({
              axisIdx: this._sliceGrab.locked.axisIdx,
              cubies: this._sliceGrab.cubies,
              targetQuarterTurns: 0,
            });
          }
          this._sliceGrab = null;
          this._dragMode = null;
        }
        this._scrambleCount = 0;
        this._scrambleFade = 0;
        if (!this._sliceAnim) {
          this._startNextScrambleMove();
        }
      } else if (this._scrambleCount > 0) {
        this._scrambleFade = KUDZU_BADGE_PERSIST;
      }
    });
    this._scrambleBtn = scrambleUi.btn;
    this._scrambleBadge = scrambleUi.badge;

    // Hint state & press-and-hold button (synchronously solves and executes solve steps while held)
    this._hinting = false;
    this._hintFade = 0;
    this._hintQueue = null;
    this._hintTurnCount = 0;

    const hintUi = makeBadgedHoldRow('Hint', (active) => {
      if (this._hinting === active) return;
      this._hinting = active;
      hintUi.btn.classList.toggle('is-on', active);
      if (active) {
        // Cancel any active scramble, explode, or human drag, and commit any in-flight anim first
        if (this._scrambling) {
          this._scrambling = false;
          if (this._scrambleBtn) this._scrambleBtn.classList.remove('is-on');
        }
        if (this._exploding) {
          this._exploding = false;
          explodeBtn.classList.remove('is-on');
        }
        if (this._sliceGrab) {
          if (this._sliceGrab.locked && this._sliceGrab.cubies) {
            this._commitSliceAnim({
              axisIdx: this._sliceGrab.locked.axisIdx,
              cubies: this._sliceGrab.cubies,
              targetQuarterTurns: 0,
            });
          }
          this._sliceGrab = null;
          this._dragMode = null;
        }
        if (this._sliceAnim) {
          this._commitSliceAnim(this._sliceAnim);
        }

        this._hintFade = 0;
        this._hintTurnCount = 0;
        const topFaceIdx = this._getTopMostFaceIdx();
        const sol = kudzuSolveCube(this.cubeSize, this.savedCubes[this.cubeSize], topFaceIdx);
        this._hintQueue = sol ? sol.slice() : null;
        hintUi.badge.textContent = sol ? String(sol.length) : '—';
        hintUi.badge.style.display = 'inline-block';

        if (this._hintQueue && this._hintQueue.length > 0 && this._explodeVisual < 0.05) {
          this._startNextHintMove();
        }
      } else {
        this._hintFade = KUDZU_BADGE_PERSIST;
      }
    });
    this._hintBtn = hintUi.btn;
    this._hintBadge = hintUi.badge;

    this._buildCube(this.cubeSize);
    this._syncSizeButtons();
  }

  // Among the visible faces (facing camera at +Z, i.e. v.z > 0), return the one most aligned with the Y axis (max |v.y|)
  _getTopMostFaceIdx() {
    const localNormals = [
      [0, 1, 0],  // 0: U (+Y)
      [1, 0, 0],  // 1: R (+X)
      [0, 0, 1],  // 2: F (+Z)
      [0, -1, 0], // 3: D (-Y)
      [-1, 0, 0], // 4: L (-X)
      [0, 0, -1], // 5: B (-Z)
    ];
    let bestFace = 0;
    let bestAbsY = -Infinity;
    const v = this._tmpVecA;
    for (let f = 0; f < 6; f++) {
      v.set(localNormals[f][0], localNormals[f][1], localNormals[f][2]);
      v.applyQuaternion(this.cubeRoot.quaternion);
      if (v.z <= 1e-4) continue; // only consider visible faces
      const absY = Math.abs(v.y);
      if (absY > bestAbsY) {
        bestAbsY = absY;
        bestFace = f;
      }
    }
    return bestFace;
  }

  _saveState() {
    if (this.ctx && this.ctx.pulsar) {
      this.ctx.pulsar.save({
        size: this.cubeSize,
        cubes: this.savedCubes,
      });
    }
  }

  // Derive the WCA 6*N^2 facelet string directly from cubies' exact integer positions & normals
  _serializeCurrentCube() {
    const n = this.cubeSize;
    const last = n - 1;
    const perFace = n * n;
    const chars = new Array(6 * perFace).fill('W');
    const worldNormal = this._tmpVecA;

    for (let i = 0; i < this.cubies.length; i++) {
      const c = this.cubies[i];
      const { gx, gy, gz, stickers } = c;
      for (let j = 0; j < stickers.length; j++) {
        const st = stickers[j];
        worldNormal.copy(st.localNormal).applyQuaternion(c.group.quaternion);
        const nx = Math.round(worldNormal.x);
        const ny = Math.round(worldNormal.y);
        const nz = Math.round(worldNormal.z);

        let faceIdx = -1;
        let row = 0;
        let col = 0;
        if (ny === 1 && gy === last) {
          faceIdx = 0; row = gz; col = gx;
        } else if (nx === 1 && gx === last) {
          faceIdx = 1; row = last - gy; col = last - gz;
        } else if (nz === 1 && gz === last) {
          faceIdx = 2; row = last - gy; col = gx;
        } else if (ny === -1 && gy === 0) {
          faceIdx = 3; row = last - gz; col = gx;
        } else if (nx === -1 && gx === 0) {
          faceIdx = 4; row = last - gy; col = gz;
        } else if (nz === -1 && gz === 0) {
          faceIdx = 5; row = last - gy; col = last - gx;
        }

        if (faceIdx >= 0) {
          chars[faceIdx * perFace + row * n + col] = st.colorCode;
        }
      }
    }
    this.savedCubes[n] = chars.join('');
  }

  _syncSizeButtons() {
    const idx = KUDZU_SIZES.indexOf(this.cubeSize);
    if (this._prevSizeBtn) this._prevSizeBtn.disabled = idx <= 0;
    if (this._nextSizeBtn) this._nextSizeBtn.disabled = idx >= KUDZU_SIZES.length - 1;
  }

  _stepSize(delta) {
    const idx = KUDZU_SIZES.indexOf(this.cubeSize);
    const nextIdx = Math.max(0, Math.min(KUDZU_SIZES.length - 1, idx + delta));
    if (nextIdx === idx) return;
    this._forceFinishSlice();
    this.cubeSize = KUDZU_SIZES[nextIdx];
    this._buildCube(this.cubeSize);
    this._syncSizeButtons();
    this._saveState();
  }

  _buildCube(n) {
    // Clear any lingering slice pivot & cubie groups (shared geometries & materials stay alive)
    while (this.slicePivot.children.length > 0) {
      this.slicePivot.remove(this.slicePivot.children[0]);
    }
    this.slicePivot.rotation.set(0, 0, 0);
    while (this.cubiesGroup.children.length > 0) {
      this.cubiesGroup.remove(this.cubiesGroup.children[0]);
    }
    this.cubies = [];
    this._sliceGrab = null;
    this._sliceAnim = null;
    this._dragMode = null;

    // Reset explode & hover target on cube switch
    this._exploding = false;
    this._explodeT = 0;
    this._explodeVisual = 0;
    if (this._explodeBtn) this._explodeBtn.classList.remove('is-on');
    this.targetGroup.visible = false;

    const outerWidth = KUDZU_OUTER_WIDTH[n] || 3.0;
    const scale = outerWidth / n;
    this.cubeRoot.scale.setScalar(scale);

    // Explode fills a consistent ~5x5x5 world volume regardless of N
    const maxSpacing = (5.0 / scale - 1.0) / Math.max(1, n - 1);
    this._explodeMaxGap = Math.max(0.25, maxSpacing - 1.0);

    const state = kudzuValidateState(n, this.savedCubes[n]);
    this.savedCubes[n] = state;
    const perFace = n * n;
    const stickerAt = (faceIdx, row, col) => state[faceIdx * perFace + row * n + col];

    const centerOffset = (n - 1) * 0.5;
    const stickerOffset = 0.498;
    const last = n - 1;

    for (let gx = 0; gx < n; gx++) {
      for (let gy = 0; gy < n; gy++) {
        for (let gz = 0; gz < n; gz++) {
          // Skip hidden strictly-interior cubies
          if (gx > 0 && gx < last && gy > 0 && gy < last && gz > 0 && gz < last) continue;

          const cx = gx - centerOffset;
          const cy = gy - centerOffset;
          const cz = gz - centerOffset;

          const group = new THREE.Group();
          group.position.set(cx, cy, cz);

          const body = new THREE.Mesh(this.cubieGeo, this.plasticMat);
          group.add(body);

          const stickers = [];
          const addSticker = (colorCode, px, py, pz, rx, ry, nx, ny, nz) => {
            const st = new THREE.Mesh(this.stickerGeo, this.stickerMats[colorCode]);
            st.position.set(px, py, pz);
            st.rotation.set(rx, ry, 0);
            group.add(st);
            stickers.push({
              colorCode,
              localNormal: new THREE.Vector3(nx, ny, nz),
            });
          };

          // Standard WCA face order: 0=U(+Y), 1=R(+X), 2=F(+Z), 3=D(-Y), 4=L(-X), 5=B(-Z)
          if (gy === last) addSticker(stickerAt(0, gz, gx), 0, stickerOffset, 0, -Math.PI / 2, 0, 0, 1, 0);
          if (gx === last) addSticker(stickerAt(1, last - gy, last - gz), stickerOffset, 0, 0, 0, Math.PI / 2, 1, 0, 0);
          if (gz === last) addSticker(stickerAt(2, last - gy, gx), 0, 0, stickerOffset, 0, 0, 0, 0, 1);
          if (gy === 0)    addSticker(stickerAt(3, last - gz, gx), 0, -stickerOffset, 0, Math.PI / 2, 0, 0, -1, 0);
          if (gx === 0)    addSticker(stickerAt(4, last - gy, gz), -stickerOffset, 0, 0, 0, -Math.PI / 2, -1, 0, 0);
          if (gz === 0)    addSticker(stickerAt(5, last - gy, last - gx), 0, 0, -stickerOffset, 0, Math.PI, 0, 0, -1);

          this.cubiesGroup.add(group);
          this.cubies.push({ gx, gy, gz, cx, cy, cz, group, stickers });
        }
      }
    }
  }

  // Project a cubeRoot-local 3D point into logical screen pixels (matching Quasar finger coords)
  _localToScreen(localVec, out2D) {
    const lw = Math.max(1, this.rs.q.logicalWidth);
    const lh = Math.max(1, this.rs.q.logicalHeight);
    this._tmpVecB.copy(localVec).applyMatrix4(this.cubeRoot.matrixWorld);
    this._tmpVecB.project(this.rs.camera);
    out2D.x = (this._tmpVecB.x * 0.5 + 0.5) * lw;
    out2D.y = (-this._tmpVecB.y * 0.5 + 0.5) * lh;
  }

  // Pure analytic ray-vs-AABB slab test against the idealized NxNxN cube [-N/2, +N/2]^3 in local space
  _raycastCubie(finger) {
    const lw = Math.max(1, this.rs.q.logicalWidth);
    const lh = Math.max(1, this.rs.q.logicalHeight);
    this._ndc.set((finger.x / lw) * 2 - 1, -(finger.y / lh) * 2 + 1);
    this.cubeRoot.updateMatrixWorld();

    this._raycaster.setFromCamera(this._ndc, this.rs.camera);
    this._invCubeMat.copy(this.cubeRoot.matrixWorld).invert();
    this._rayOrigin.copy(this._raycaster.ray.origin).applyMatrix4(this._invCubeMat);
    this._rayDir.copy(this._raycaster.ray.direction).transformDirection(this._invCubeMat);

    const n = this.cubeSize;
    const half = n * 0.5;
    let tMin = -Infinity;
    let tMax = Infinity;
    let hitAxis = -1;
    let hitSign = 0;

    const orig = [this._rayOrigin.x, this._rayOrigin.y, this._rayOrigin.z];
    const dir = [this._rayDir.x, this._rayDir.y, this._rayDir.z];

    for (let axis = 0; axis < 3; axis++) {
      const d = dir[axis];
      const o = orig[axis];
      if (Math.abs(d) < 1e-8) {
        if (o < -half || o > half) return null;
      } else {
        let t1 = (-half - o) / d;
        let t2 = (half - o) / d;
        let sign = -1;
        if (t1 > t2) {
          const tmp = t1;
          t1 = t2;
          t2 = tmp;
          sign = 1;
        }
        if (t1 > tMin) {
          tMin = t1;
          hitAxis = axis;
          hitSign = sign;
        }
        if (t2 < tMax) tMax = t2;
        if (tMin > tMax) return null;
      }
    }

    if (tMax < 0 || hitAxis < 0) return null;
    const t = tMin >= 0 ? tMin : tMax;
    const hx = orig[0] + dir[0] * t;
    const hy = orig[1] + dir[1] * t;
    const hz = orig[2] + dir[2] * t;

    this._hitNormal.set(
      hitAxis === 0 ? hitSign : 0,
      hitAxis === 1 ? hitSign : 0,
      hitAxis === 2 ? hitSign : 0
    );

    const centerOffset = (n - 1) * 0.5;
    const clampIdx = (v) => Math.max(0, Math.min(n - 1, Math.floor(v + half)));
    const gx = hitAxis === 0 ? (hitSign > 0 ? n - 1 : 0) : clampIdx(hx);
    const gy = hitAxis === 1 ? (hitSign > 0 ? n - 1 : 0) : clampIdx(hy);
    const gz = hitAxis === 2 ? (hitSign > 0 ? n - 1 : 0) : clampIdx(hz);

    const hover = half + 0.08;
    const cx = hitAxis === 0 ? hitSign * hover : gx - centerOffset;
    const cy = hitAxis === 1 ? hitSign * hover : gy - centerOffset;
    const cz = hitAxis === 2 ? hitSign * hover : gz - centerOffset;

    return {
      pos: [cx, cy, cz],
      normal: this._hitNormal.clone(),
      hitAxis,
      hitSign,
      grid: [gx, gy, gz],
      hitPoint: new THREE.Vector3(hx, hy, hz),
    };
  }

  _showCubieTarget(hitInfo) {
    if (!KUDZU_DEBUG_TOUCH || !hitInfo) {
      this.targetGroup.visible = false;
      return;
    }
    this.targetGroup.position.set(hitInfo.pos[0], hitInfo.pos[1], hitInfo.pos[2]);
    this.targetGroup.quaternion.setFromUnitVectors(KUDZU_Z_AXIS, hitInfo.normal);
    this.targetGroup.visible = true;
  }

  _setMarkerOnGrid(markerGroup, hitAxis, hitSign, normal, gx, gy, gz) {
    const n = this.cubeSize;
    if (gx < 0 || gx >= n || gy < 0 || gy >= n || gz < 0 || gz >= n) {
      markerGroup.visible = false;
      return;
    }
    const half = n * 0.5;
    const centerOffset = (n - 1) * 0.5;
    const hover = half + 0.08;
    const cx = hitAxis === 0 ? hitSign * hover : gx - centerOffset;
    const cy = hitAxis === 1 ? hitSign * hover : gy - centerOffset;
    const cz = hitAxis === 2 ? hitSign * hover : gz - centerOffset;
    markerGroup.position.set(cx, cy, cz);
    markerGroup.quaternion.setFromUnitVectors(KUDZU_Z_AXIS, normal);
    markerGroup.visible = true;
  }

  _clearDiagDrag() {
    this._diagDrag = null;
    if (this.targetGroup) this.targetGroup.visible = false;
    if (this.fwdTargetGroup) this.fwdTargetGroup.visible = false;
    if (this.bwdTargetGroup) this.bwdTargetGroup.visible = false;
    if (this._dragSvg) this._dragSvg.style.display = 'none';
  }

  _beginDiagDrag(hit, finger) {
    this.cubeRoot.updateMatrixWorld();
    const { hitAxis, hitPoint } = hit;
    const a1 = (hitAxis + 1) % 3;
    const a2 = (hitAxis + 2) % 3;

    const p0 = { x: 0, y: 0 };
    const p1 = { x: 0, y: 0 };
    const p2 = { x: 0, y: 0 };
    const eps = 0.05;
    this._localToScreen(hitPoint, p0);
    this._localToScreen(hitPoint.clone().addScaledVector(KUDZU_AXIS_VECS[a1], eps), p1);
    this._localToScreen(hitPoint.clone().addScaledVector(KUDZU_AXIS_VECS[a2], eps), p2);

    this._diagDrag = {
      hit,
      a1,
      a2,
      startX: finger.x,
      startY: finger.y,
      // Screen-space Jacobian columns: pixels per +1 local cubie step along a1 and a2
      u1x: (p1.x - p0.x) / eps,
      u1y: (p1.y - p0.y) / eps,
      u2x: (p2.x - p0.x) / eps,
      u2y: (p2.y - p0.y) / eps,
    };

    this._showCubieTarget(hit);
    this.fwdTargetGroup.visible = false;
    this.bwdTargetGroup.visible = false;
    if (this._dragSvg) this._dragSvg.style.display = 'none';
  }

  _updateDiagDrag(finger) {
    const diag = this._diagDrag;
    if (!diag) return;

    const dx = finger.x - diag.startX;
    const dy = finger.y - diag.startY;
    const distPx = Math.hypot(dx, dy);

    if (distPx < 2) {
      this.fwdTargetGroup.visible = false;
      this.bwdTargetGroup.visible = false;
      if (this._dragSvg) this._dragSvg.style.display = 'none';
      return;
    }

    const lw = Math.max(1, this.rs.q.logicalWidth);
    const lh = Math.max(1, this.rs.q.logicalHeight);
    const ux = dx / distPx;
    const uy = dy / distPx;
    const vecLen = 0.5 * Math.min(lw, lh); // half-screen length vector

    const sx = diag.startX;
    const sy = diag.startY;
    const fx = sx + ux * vecLen;
    const fy = sy + uy * vecLen;
    const bx = sx - ux * vecLen;
    const by = sy - uy * vecLen;

    // Draw SVG vector anchored at initial touch point
    if (this._dragSvg) {
      this._dragSvg.setAttribute('viewBox', `0 0 ${lw} ${lh}`);
      this._dragSvg.style.display = 'block';

      const setLine = (el, x1, y1, x2, y2) => {
        el.setAttribute('x1', x1.toFixed(1));
        el.setAttribute('y1', y1.toFixed(1));
        el.setAttribute('x2', x2.toFixed(1));
        el.setAttribute('y2', y2.toFixed(1));
      };
      setLine(this._svgFwdBg, sx, sy, fx, fy);
      setLine(this._svgFwdLine, sx, sy, fx, fy);
      setLine(this._svgBwdBg, sx, sy, bx, by);
      setLine(this._svgBwdLine, sx, sy, bx, by);

      // Arrowhead at forward tip
      const headLen = 18;
      const headHalfW = 9;
      const px = -uy;
      const py = ux;
      const tipX = fx + ux * 4;
      const tipY = fy + uy * 4;
      const baseX = fx - ux * headLen;
      const baseY = fy - uy * headLen;
      const p1x = baseX + px * headHalfW;
      const p1y = baseY + py * headHalfW;
      const p2x = baseX - px * headHalfW;
      const p2y = baseY - py * headHalfW;
      this._svgArrow.setAttribute(
        'points',
        `${tipX.toFixed(1)},${tipY.toFixed(1)} ${p1x.toFixed(1)},${p1y.toFixed(1)} ${p2x.toFixed(1)},${p2y.toFixed(1)}`
      );

      this._svgAnchor.setAttribute('cx', sx.toFixed(1));
      this._svgAnchor.setAttribute('cy', sy.toFixed(1));
    }

    // Invert 2x2 screen Jacobian [u1, u2] to get exact 3D face-plane direction (da1, da2)
    // Properly accounts for perspective foreshortening at oblique viewing angles
    const det = diag.u1x * diag.u2y - diag.u2x * diag.u1y;
    let da1 = 0;
    let da2 = 0;
    if (Math.abs(det) > 1e-6) {
      da1 = (diag.u2y * dx - diag.u2x * dy) / det;
      da2 = (-diag.u1y * dx + diag.u1x * dy) / det;
    } else {
      da1 = dx * diag.u1x + dy * diag.u1y;
      da2 = dx * diag.u2x + dy * diag.u2y;
    }

    // Resolve to dominant right-angle neighbor (breaks exact diagonals cleanly)
    let step1 = 0;
    let step2 = 0;
    if (Math.abs(da1) >= Math.abs(da2)) {
      step1 = da1 >= 0 ? 1 : -1;
    } else {
      step2 = da2 >= 0 ? 1 : -1;
    }

    const { hit, a1, a2 } = diag;
    const fwdGrid = [hit.grid[0], hit.grid[1], hit.grid[2]];
    fwdGrid[a1] += step1;
    fwdGrid[a2] += step2;

    const bwdGrid = [hit.grid[0], hit.grid[1], hit.grid[2]];
    bwdGrid[a1] -= step1;
    bwdGrid[a2] -= step2;

    // Highlight forward neighbor in orange and backward neighbor in yellow (hidden if over cube edge)
    this._setMarkerOnGrid(
      this.fwdTargetGroup,
      hit.hitAxis,
      hit.hitSign,
      hit.normal,
      fwdGrid[0],
      fwdGrid[1],
      fwdGrid[2]
    );
    this._setMarkerOnGrid(
      this.bwdTargetGroup,
      hit.hitAxis,
      hit.hitSign,
      hit.normal,
      bwdGrid[0],
      bwdGrid[1],
      bwdGrid[2]
    );
  }

  // Build 2x2 screen-space Jacobian [u1, u2] at the touched point on the face
  // Inverting [u1, u2] maps 2D screen drag directly into exact 3D face-plane cubie units (da1, da2)
  _beginSliceGrab(hit, finger) {
    this.cubeRoot.updateMatrixWorld();
    const { hitAxis, hitSign, grid, hitPoint } = hit;
    const a1 = (hitAxis + 1) % 3;
    const a2 = (hitAxis + 2) % 3;

    const p0 = { x: 0, y: 0 };
    const p1 = { x: 0, y: 0 };
    const p2 = { x: 0, y: 0 };
    const eps = 0.05;
    this._localToScreen(hitPoint, p0);
    this._localToScreen(hitPoint.clone().addScaledVector(KUDZU_AXIS_VECS[a1], eps), p1);
    this._localToScreen(hitPoint.clone().addScaledVector(KUDZU_AXIS_VECS[a2], eps), p2);

    const u1x = (p1.x - p0.x) / eps;
    const u1y = (p1.y - p0.y) / eps;
    const u2x = (p2.x - p0.x) / eps;
    const u2y = (p2.y - p0.y) / eps;

    this._sliceGrab = {
      startX: finger.x,
      startY: finger.y,
      hitAxis,
      hitSign,
      a1,
      a2,
      grid,
      u1x,
      u1y,
      u2x,
      u2y,
      det: u1x * u2y - u2x * u1y,
      half: this.cubeSize * 0.5,
      locked: null,     // { axisIdx, layer, useAxis1, sign }
      cubies: null,     // array of cubies attached to slicePivot
      angle: 0,
      maxDistPx: 0,
      samples: [{ t: this._clockSec, a: 0 }], // rolling angle history for flick detection
    };
  }

  _unlockSliceCandidate(grab) {
    if (grab.cubies) {
      for (let i = 0; i < grab.cubies.length; i++) {
        const c = grab.cubies[i];
        c.group.position.set(c.cx, c.cy, c.cz);
        this.cubiesGroup.add(c.group);
      }
    }
    this.slicePivot.rotation.set(0, 0, 0);
    grab.locked = null;
    grab.cubies = null;
    grab.angle = 0;
  }

  _lockSliceCandidate(grab, locked) {
    grab.locked = locked;
    const axisKey = KUDZU_AXIS_NAMES[locked.axisIdx];
    const gridProp = axisKey === 'x' ? 'gx' : axisKey === 'y' ? 'gy' : 'gz';
    const sliceCubies = [];
    for (let i = 0; i < this.cubies.length; i++) {
      const c = this.cubies[i];
      if (c[gridProp] === locked.layer) {
        sliceCubies.push(c);
        this.slicePivot.add(c.group);
      }
    }
    this.slicePivot.rotation.set(0, 0, 0);
    grab.cubies = sliceCubies;
    this._showCubieTarget(null);
  }

  _updateSliceGrab(finger) {
    const grab = this._sliceGrab;
    if (!grab) return;

    const dx = finger.x - grab.startX;
    const dy = finger.y - grab.startY;
    const distPx = Math.hypot(dx, dy);
    if (distPx > grab.maxDistPx) grab.maxDistPx = distPx;

    // Invert 2x2 screen Jacobian [u1, u2] -> exact 3D face-plane displacement (da1, da2) in cubie units
    let da1 = 0;
    let da2 = 0;
    if (Math.abs(grab.det) > 1e-6) {
      da1 = (grab.u2y * dx - grab.u2x * dy) / grab.det;
      da2 = (-grab.u1y * dx + grab.u1x * dy) / grab.det;
    } else {
      da1 = (dx * grab.u1x + dy * grab.u1y) / Math.max(1e-4, grab.u1x * grab.u1x + grab.u1y * grab.u1y);
      da2 = (dx * grab.u2x + dy * grab.u2y) / Math.max(1e-4, grab.u2x * grab.u2x + grab.u2y * grab.u2y);
    }

    const abs1 = Math.abs(da1);
    const abs2 = Math.abs(da2);
    const makeLocked = (useAxis1) =>
      useAxis1
        ? { axisIdx: grab.a2, layer: grab.grid[grab.a2], useAxis1: true, sign: grab.hitSign }
        : { axisIdx: grab.a1, layer: grab.grid[grab.a1], useAxis1: false, sign: -grab.hitSign };

    if (!grab.locked) {
      if (distPx < KUDZU_LOCK_PX) return;
      this._lockSliceCandidate(grab, makeLocked(abs1 >= abs2));
    } else if (distPx >= KUDZU_LOCK_PX) {
      // Allow live aim-correction anytime (even after returning from 180°) ONLY when BOTH
      // the current slab and the candidate new slab are within < 4° of the initial start
      const curMag = grab.locked.useAxis1 ? abs1 : abs2;
      const otherMag = grab.locked.useAxis1 ? abs2 : abs1;
      const curAngleAbs = curMag / grab.half;
      const otherAngleAbs = otherMag / grab.half;
      if (
        curAngleAbs < KUDZU_UNLOCK_ANGLE &&
        otherAngleAbs < KUDZU_ALT_UNLOCK_ANGLE &&
        otherMag > curMag * 1.15
      ) {
        const nextUseAxis1 = !grab.locked.useAxis1;
        this._unlockSliceCandidate(grab);
        this._lockSliceCandidate(grab, makeLocked(nextUseAxis1));
        grab.samples = [{ t: this._clockSec, a: 0 }];
      }
    }

    const locked = grab.locked;
    const da = locked.useAxis1 ? da1 : da2;
    // 1:1 finger-stuck tracking across the first 90°, then 1.6x continuation to a hard stop at ±180°
    const rawAngle = locked.sign * (da / grab.half);
    const q = Math.PI / 2;
    let angle = rawAngle;
    if (Math.abs(rawAngle) > q) {
      angle = Math.sign(rawAngle) * (q + (Math.abs(rawAngle) - q) * 1.6);
    }
    grab.angle = Math.max(-Math.PI, Math.min(Math.PI, angle));
    this.slicePivot.rotation[KUDZU_AXIS_NAMES[locked.axisIdx]] = grab.angle;

    // Record timestamped angle sample for smooth flick velocity on release
    const now = this._clockSec;
    grab.samples.push({ t: now, a: grab.angle });
    while (grab.samples.length > 2 && now - grab.samples[0].t > 0.09) {
      grab.samples.shift();
    }
  }

  _releaseSliceGrab() {
    const grab = this._sliceGrab;
    this._sliceGrab = null;
    this._showCubieTarget(null);
    if (!grab || !grab.locked) return;

    const locked = grab.locked;
    const angle = grab.angle;
    const absAngle = Math.abs(angle);
    const q = Math.PI / 2;

    // Estimate recent angular velocity over the last ~70-90ms for flick gesture
    let angVel = 0;
    const samples = grab.samples;
    if (samples.length >= 2) {
      const oldest = samples[0];
      const newest = samples[samples.length - 1];
      const span = newest.t - oldest.t;
      if (span > 0.008) {
        angVel = (newest.a - oldest.a) / span;
      }
    }

    let targetQuarterTurns = 0;
    if (absAngle >= q + KUDZU_SNAP_THRESHOLD) {
      // Dragged past 90° + 1/3 of second turn (120°): complete full 180° double turn
      targetQuarterTurns = Math.sign(angle) * 2;
    } else if (absAngle >= KUDZU_SNAP_THRESHOLD) {
      // Slow drag past 1/3 threshold (30°): complete 90° turn
      targetQuarterTurns = Math.sign(angle);
    } else if (grab.maxDistPx >= KUDZU_FLICK_MIN_PX && Math.abs(angVel) >= KUDZU_FLICK_VEL) {
      // Quick flick gesture: commit a 90° turn in the flick direction
      targetQuarterTurns = Math.sign(angVel);
    }

    this._sliceAnim = {
      axisIdx: locked.axisIdx,
      layer: locked.layer,
      cubies: grab.cubies,
      angle,
      targetQuarterTurns,
      targetAngle: targetQuarterTurns * q,
    };
  }

  // Commit exact integer grid indices + exact orthogonal quaternions (zero float drift)
  _commitSliceAnim(anim) {
    const { axisIdx, cubies, targetQuarterTurns } = anim;
    const n = this.cubeSize;
    const centerOffset = (n - 1) * 0.5;

    if (targetQuarterTurns !== 0) {
      this._tmpQuat.setFromAxisAngle(
        KUDZU_AXIS_VECS[axisIdx],
        targetQuarterTurns * (Math.PI / 2)
      );
    }

    for (let i = 0; i < cubies.length; i++) {
      const c = cubies[i];
      if (targetQuarterTurns !== 0) {
        const [ngx, ngy, ngz] = kudzuRotateGridIndex(
          c.gx,
          c.gy,
          c.gz,
          axisIdx,
          targetQuarterTurns,
          n
        );
        c.gx = ngx;
        c.gy = ngy;
        c.gz = ngz;
        c.cx = ngx - centerOffset;
        c.cy = ngy - centerOffset;
        c.cz = ngz - centerOffset;

        c.group.quaternion.premultiply(this._tmpQuat);
        kudzuSnapQuaternionExact(c.group.quaternion, this._tmpMat);
      }
      c.group.position.set(c.cx, c.cy, c.cz);
      this.cubiesGroup.add(c.group);
    }

    this.slicePivot.rotation.set(0, 0, 0);
    this._sliceAnim = null;

    if (targetQuarterTurns !== 0) {
      this._serializeCurrentCube();
      this._saveState();
    }
  }

  _startNextScrambleMove() {
    const n = this.cubeSize;
    let axisIdx = 0;
    let layer = 0;
    let dir = 1;
    // Pick a fresh slice/move that never immediately undoes the previous move
    for (let attempt = 0; attempt < 16; attempt++) {
      axisIdx = (Math.random() * 3) | 0;
      layer = (Math.random() * n) | 0;
      dir = Math.random() < 0.5 ? -1 : 1;
      const prev = this._lastScrambleMove;
      if (!prev) break;
      // Always switch axis consecutively so 2x2–5x5 never undo or rigidly rotate on the previous move
      if (prev.axisIdx !== axisIdx) break;
    }
    this._lastScrambleMove = { axisIdx, layer, dir };

    const axisKey = KUDZU_AXIS_NAMES[axisIdx];
    const gridProp = axisKey === 'x' ? 'gx' : axisKey === 'y' ? 'gy' : 'gz';
    const sliceCubies = [];
    for (let i = 0; i < this.cubies.length; i++) {
      const c = this.cubies[i];
      if (c[gridProp] === layer) {
        sliceCubies.push(c);
        this.slicePivot.add(c.group);
      }
    }
    this.slicePivot.rotation.set(0, 0, 0);

    // Scramble badge increments immediately as the turn begins
    this._scrambleCount++;
    if (this._scrambleBadge) {
      this._scrambleBadge.textContent = String(this._scrambleCount);
      this._scrambleBadge.style.display = 'inline-block';
    }

    this._sliceAnim = {
      axisIdx,
      layer,
      cubies: sliceCubies,
      angle: 0,
      targetQuarterTurns: dir,
      targetAngle: dir * (Math.PI / 2),
      speed: kudzuAutoTurnSpeed(this._scrambleCount),
      isAuto: true,
    };
  }

  _startNextHintMove() {
    if (!this._hintQueue || this._hintQueue.length === 0) return;
    const move = this._hintQueue.shift();
    const { axisIdx, layer, dir } = move;

    const axisKey = KUDZU_AXIS_NAMES[axisIdx];
    const gridProp = axisKey === 'x' ? 'gx' : axisKey === 'y' ? 'gy' : 'gz';
    const sliceCubies = [];
    for (let i = 0; i < this.cubies.length; i++) {
      const c = this.cubies[i];
      if (c[gridProp] === layer) {
        sliceCubies.push(c);
        this.slicePivot.add(c.group);
      }
    }
    this.slicePivot.rotation.set(0, 0, 0);

    this._hintTurnCount++;
    this._sliceAnim = {
      axisIdx,
      layer,
      cubies: sliceCubies,
      angle: 0,
      targetQuarterTurns: dir,
      targetAngle: dir * (Math.PI / 2),
      speed: kudzuAutoTurnSpeed(this._hintTurnCount),
      isAuto: true,
      isHint: true,
    };
  }

  _forceFinishSlice() {
    this._clearDiagDrag();
    this._scrambling = false;
    this._scrambleFade = 0;
    this._hinting = false;
    this._hintFade = 0;
    this._hintQueue = null;
    this._hintTurnCount = 0;
    this._lastScrambleMove = null;
    if (this._scrambleBtn) this._scrambleBtn.classList.remove('is-on');
    if (this._scrambleBadge) this._scrambleBadge.style.display = 'none';
    if (this._hintBtn) this._hintBtn.classList.remove('is-on');
    if (this._hintBadge) this._hintBadge.style.display = 'none';

    if (this._sliceGrab) {
      if (this._sliceGrab.locked && this._sliceGrab.cubies) {
        this._commitSliceAnim({
          axisIdx: this._sliceGrab.locked.axisIdx,
          cubies: this._sliceGrab.cubies,
          targetQuarterTurns: 0,
        });
      }
      this._sliceGrab = null;
    }
    if (this._sliceAnim) {
      this._commitSliceAnim(this._sliceAnim);
    }
    this._dragMode = null;
  }

  _updateCrosshairs(downX, downY, dragX, dragY) {
    if (!KUDZU_DEBUG_TOUCH || !this._dragSvg) return;
    const lw = Math.max(1, this.rs.q.logicalWidth);
    const lh = Math.max(1, this.rs.q.logicalHeight);
    this._dragSvg.setAttribute('viewBox', `0 0 ${lw} ${lh}`);
    this._dragSvg.style.display = 'block';

    const setCross = (ch, x, y, visible) => {
      const disp = visible ? '' : 'none';
      ch.hBg.style.display = disp;
      ch.vBg.style.display = disp;
      ch.h.style.display = disp;
      ch.v.style.display = disp;
      ch.dot.style.display = disp;
      if (!visible) return;

      const xs = x.toFixed(1);
      const ys = y.toFixed(1);
      ch.hBg.setAttribute('x1', '0'); ch.hBg.setAttribute('y1', ys);
      ch.hBg.setAttribute('x2', String(lw)); ch.hBg.setAttribute('y2', ys);
      ch.h.setAttribute('x1', '0'); ch.h.setAttribute('y1', ys);
      ch.h.setAttribute('x2', String(lw)); ch.h.setAttribute('y2', ys);

      ch.vBg.setAttribute('x1', xs); ch.vBg.setAttribute('y1', '0');
      ch.vBg.setAttribute('x2', xs); ch.vBg.setAttribute('y2', String(lh));
      ch.v.setAttribute('x1', xs); ch.v.setAttribute('y1', '0');
      ch.v.setAttribute('x2', xs); ch.v.setAttribute('y2', String(lh));

      ch.dot.setAttribute('cx', xs);
      ch.dot.setAttribute('cy', ys);
    };

    const dragging = Math.hypot(dragX - downX, dragY - downY) >= 2;
    setCross(this._crossDown, downX, downY, true);
    setCross(this._crossDrag, dragX, dragY, dragging);
  }

  _hideCrosshairs() {
    this._touchDownPos = null;
    if (this._dragSvg) this._dragSvg.style.display = 'none';
  }

  draw(dt) {
    this.rs.frame(dt, {
      onUpdate: (delta, touch) => {
        if (!this.cubeRoot) return;
        this._clockSec += delta;

        // 1. Update Explode animation:
        //    - Held: 0.5s cubic ease-out expanding to ~5x5x5 world volume
        //    - Released: 0.075s linear slam-shut snap-back (no easing)
        const prevVisual = this._explodeVisual;
        if (this._exploding) {
          this._explodeT = Math.min(1, this._explodeT + delta / 0.5);
          const inv = 1 - this._explodeT;
          this._explodeVisual = 1 - inv * inv * inv; // cubic ease-out
        } else if (this._explodeVisual > 0) {
          this._explodeVisual = Math.max(0, this._explodeVisual - delta / 0.075);
          this._explodeT = 1 - Math.cbrt(Math.max(0, 1 - this._explodeVisual));
        }

        if (this._explodeVisual !== prevVisual) {
          const spacing = 1.0 + this._explodeVisual * this._explodeMaxGap;
          for (let i = 0; i < this.cubies.length; i++) {
            const c = this.cubies[i];
            c.group.position.set(c.cx * spacing, c.cy * spacing, c.cz * spacing);
          }
        }

        // 2. Advance active slice snap/scramble/hint animation at constant speed
        if (this._sliceAnim) {
          const anim = this._sliceAnim;
          const diff = anim.targetAngle - anim.angle;
          const step = (anim.speed || KUDZU_SNAP_SPEED) * delta;
          if (Math.abs(diff) <= step) {
            anim.angle = anim.targetAngle;
            this.slicePivot.rotation[KUDZU_AXIS_NAMES[anim.axisIdx]] = anim.angle;
            this._commitSliceAnim(anim);
            // Hint badge updates only once the quarter turn has actually completed
            if (anim.isHint && this._hintBadge) {
              const rem = this._hintQueue ? this._hintQueue.length : 0;
              this._hintBadge.textContent = String(rem);
              this._hintBadge.style.display = 'inline-block';
            }
            if (this._scrambling && this._explodeVisual < 0.05) {
              this._startNextScrambleMove();
            } else if (
              this._hinting &&
              this._hintQueue &&
              this._hintQueue.length > 0 &&
              this._explodeVisual < 0.05
            ) {
              this._startNextHintMove();
            }
          } else {
            anim.angle += Math.sign(diff) * step;
            this.slicePivot.rotation[KUDZU_AXIS_NAMES[anim.axisIdx]] = anim.angle;
          }
        } else if (this._scrambling && this._explodeVisual < 0.05) {
          this._startNextScrambleMove();
        } else if (
          this._hinting &&
          this._hintQueue &&
          this._hintQueue.length > 0 &&
          this._explodeVisual < 0.05
        ) {
          this._startNextHintMove();
        }

        // 2b. Persist Scramble and Hint count badges for 2s after release
        if (!this._scrambling && this._scrambleFade > 0) {
          this._scrambleFade = Math.max(0, this._scrambleFade - delta);
          if (this._scrambleFade === 0 && this._scrambleBadge) {
            this._scrambleBadge.style.display = 'none';
          }
        }
        if (!this._hinting && this._hintFade > 0) {
          this._hintFade = Math.max(0, this._hintFade - delta);
          if (this._hintFade === 0 && this._hintBadge) {
            this._hintBadge.style.display = 'none';
          }
        }

        // 3. Single-finger outside-rotate vs. on-cube Jacobian-projected slice drag/flick
        //    While an auto/scramble/hint slab rotation is underway, disable human slab grabs
        //    but still allow whole-cube rotation.
        const fingers = touch && touch.fingers ? touch.fingers : [];
        const count = fingers.length;

        if (count === 1 && !this._exploding) {
          const f = fingers[0];
          if (f.justDown || this._prevTouchCount !== 1) {
            this._touchDownPos = { x: f.x, y: f.y };
            this._updateCrosshairs(f.x, f.y, f.x, f.y);
            const allowSlab =
              this._explodeVisual < 0.05 &&
              !this._sliceAnim &&
              !this._scrambling &&
              !this._hinting;
            const hit = allowSlab ? this._raycastCubie(f) : null;
            if (hit) {
              this._dragMode = 'slice';
              this._showCubieTarget(hit);
              this._beginSliceGrab(hit, f);
            } else {
              this._dragMode = 'rotate';
              this._showCubieTarget(null);
            }
          } else {
            if (!this._touchDownPos) this._touchDownPos = { x: f.x, y: f.y };
            this._updateCrosshairs(this._touchDownPos.x, this._touchDownPos.y, f.x, f.y);
            if (this._dragMode === 'rotate') {
              const rotSpeed = 0.0085;
              this.desiredYaw += f.dx * rotSpeed;
              this.desiredPitch = Math.max(
                -KUDZU_MAX_PITCH,
                Math.min(KUDZU_MAX_PITCH, this.desiredPitch + f.dy * rotSpeed)
              );
            } else if (this._dragMode === 'slice') {
              this._updateSliceGrab(f);
            }
          }
        } else {
          if (this._dragMode === 'slice' && this._sliceGrab) {
            this._releaseSliceGrab();
          }
          this._dragMode = null;
          this._showCubieTarget(null);
          this._hideCrosshairs();
        }
        this._prevTouchCount = count;

        const damp = 1 - Math.exp(-16 * delta);
        this.yaw += (this.desiredYaw - this.yaw) * damp;
        this.pitch += (this.desiredPitch - this.pitch) * damp;
        this.cubeRoot.rotation.set(this.pitch, this.yaw, 0);
      },
    });
  }

  destroy() {
    this._forceFinishSlice();
    if (this._dragSvg && this._dragSvg.parentNode) {
      this._dragSvg.parentNode.removeChild(this._dragSvg);
      this._dragSvg = null;
    }
    if (this.cubieGeo) {
      this.cubieGeo.dispose();
      this.cubieGeo = null;
    }
    if (this.stickerGeo) {
      this.stickerGeo.dispose();
      this.stickerGeo = null;
    }
    if (this.plasticMat) {
      this.plasticMat.dispose();
      this.plasticMat = null;
    }
    if (this.stickerMats) {
      for (const m of Object.values(this.stickerMats)) m.dispose();
      this.stickerMats = null;
    }
    if (this.targetGeo) {
      this.targetGeo.dispose();
      this.targetGeo = null;
    }
    if (this.targetRimGeo) {
      this.targetRimGeo.dispose();
      this.targetRimGeo = null;
    }
    if (this._markerMats) {
      for (const m of this._markerMats) m.dispose();
      this._markerMats = null;
    }
    this.cubies = [];
    if (this.rs) {
      this.rs.destroy();
      this.rs = null;
    }
  }
}
