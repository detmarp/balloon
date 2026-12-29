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
      tiltOffset: 0,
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
    this._camMode = 'free'; // 'free' | 'picker' | 'standing'
    this._selectedHexDir = new THREE.Vector3(0, 1, 0);
    this._raycaster = new THREE.Raycaster();
    this._standLocalPos = new THREE.Vector3(0, 1, 0);
    this._standLocalUp = new THREE.Vector3(0, 1, 0);
    this._standPrevWorldQuat = new THREE.Quaternion();
    this._standWorldPos = new THREE.Vector3();
    this._standWorldUp = new THREE.Vector3();
    this._standWorldQuat = new THREE.Quaternion();
    this._standDeltaQuat = new THREE.Quaternion();
    this._standInvPrevQuat = new THREE.Quaternion();
    this._pickDownX = 0;
    this._pickDownY = 0;
    this._pickLastX = 0;
    this._pickLastY = 0;
    this._pickActive = false;

    // Collapsible right-hand submenu sections (min view vs expanded max view)
    this._sections = [];
    this._menusVisible = true;
    this._buildSceneSection();
    this._buildObjectSection();
    this._buildSecondarySection();
    this._buildTopMenuControls();

    // Instant touch/pointer press feedback for iPad/iOS buttons
    this._bindPressFeedback();

    // Show Earth on startup
    this._mountBody('earth');
  }

  _buildTopMenuControls() {
    if (!this.rs || !this.rs.hudEl) return;
    const hud = this.rs.hudEl;
    const nav = hud.querySelector('.pd-etch-nav');
    if (!nav) return;

    const backBtn = nav.querySelector('.pd-etch-back');
    if (backBtn) {
      backBtn.classList.add('pd-mouse-back-left');
    }

    const menuBtn = document.createElement('button');
    menuBtn.type = 'button';
    menuBtn.className = 'pd-etch-btn pd-etch-step-btn pd-etch-toggle is-on';
    menuBtn.textContent = '☰';
    menuBtn.setAttribute('aria-label', 'Toggle menus');
    menuBtn.addEventListener('click', () => {
      this._menusVisible = !this._menusVisible;
      hud.classList.toggle('pd-mouse-menus-hidden', !this._menusVisible);
      menuBtn.classList.toggle('is-on', this._menusVisible);
    });
    nav.appendChild(menuBtn);
    this._menuToggleBtn = menuBtn;
  }

  _uniformHexDiameter(level, radius) {
    const m = Math.max(0, Math.floor(level)) + 1;
    const faceCount = 10 * m * m + 2;
    // Equal-area regular hexagon diameter = 2 * circumradius
    return 2 * radius * Math.sqrt((4 * Math.PI) / (faceCount * (3 * Math.sqrt(3) * 0.5)));
  }

  _updatePickerTouch(touch) {
    const fingers = touch.fingers;
    if (fingers.length === 1) {
      const f = fingers[0];
      if (f.justDown) {
        this._pickDownX = this._pickLastX = f.x;
        this._pickDownY = this._pickLastY = f.y;
        this._pickActive = true;
      } else if (this._pickActive) {
        this._pickLastX = f.x;
        this._pickLastY = f.y;
      }
    } else if (fingers.length === 0 && this._pickActive) {
      this._pickActive = false;
      if (Math.hypot(this._pickLastX - this._pickDownX, this._pickLastY - this._pickDownY) <= 12) {
        this._pickAtLogical(this._pickLastX, this._pickLastY);
      }
    } else if (fingers.length > 1) {
      this._pickActive = false;
    }
  }

  _findNearestFace(faces, localDir) {
    let best = null;
    let bestDot = -Infinity;
    for (let i = 0; i < faces.length; i++) {
      const n = faces[i].normal;
      const d = n[0] * localDir.x + n[1] * localDir.y + n[2] * localDir.z;
      if (d > bestDot) {
        bestDot = d;
        best = faces[i];
      }
    }
    return best;
  }

  _enterStandingOnFace(body, face, keepLook = false) {
    if (!body || !face) return;
    const eyeHeight = 0.1 * this._uniformHexDiameter(this._currentLevel, body.def.radius);
    const up = new THREE.Vector3(face.normal[0], face.normal[1], face.normal[2]).normalize();
    this._standLocalUp.copy(up);
    this._standLocalPos.set(
      face.center[0] + up.x * eyeHeight,
      face.center[1] + up.y * eyeHeight,
      face.center[2] + up.z * eyeHeight
    );
    this._selectedHexDir.copy(up);

    body.root.updateMatrixWorld(true);
    body.mesh.getWorldQuaternion(this._standWorldQuat);
    this._standPrevWorldQuat.copy(this._standWorldQuat);

    this._standWorldPos.copy(this._standLocalPos);
    body.mesh.localToWorld(this._standWorldPos);
    this._standWorldUp.copy(this._standLocalUp).applyQuaternion(this._standWorldQuat).normalize();

    let lookDir;
    if (keepLook && this.rs.povLookDir.lengthSq() > 1e-6) {
      lookDir = this.rs.povLookDir.clone().normalize();
    } else {
      const ref = Math.abs(up.y) > 0.99 ? new THREE.Vector3(1, 0, 0) : new THREE.Vector3(0, 1, 0);
      const east = new THREE.Vector3().crossVectors(ref, up).normalize();
      const north = new THREE.Vector3().crossVectors(up, east).normalize();
      lookDir = north.applyQuaternion(this._standWorldQuat).normalize();
    }

    this._setCameraMode('standing');
    if (this.rs && this.rs.camera) {
      this.rs.camera.near = Math.max(0.01, Math.min(0.2, eyeHeight * 0.25));
      this.rs.camera.updateProjectionMatrix();
    }
    this.rs.setPov(this._standWorldPos, this._standWorldUp, lookDir);
  }

  _updateStandingCamera(body) {
    if (!body || !body.mesh || !this.rs) return;
    body.root.updateMatrixWorld(true);
    body.mesh.getWorldQuaternion(this._standWorldQuat);

    // Rotate the current POV look direction by the planet's frame rotation delta
    this._standInvPrevQuat.copy(this._standPrevWorldQuat).invert();
    this._standDeltaQuat.multiplyQuaternions(this._standWorldQuat, this._standInvPrevQuat);
    this.rs.povLookDir.applyQuaternion(this._standDeltaQuat).normalize();
    this._standPrevWorldQuat.copy(this._standWorldQuat);

    this._standWorldPos.copy(this._standLocalPos);
    body.mesh.localToWorld(this._standWorldPos);
    this._standWorldUp.copy(this._standLocalUp).applyQuaternion(this._standWorldQuat).normalize();

    this.rs.povPos.copy(this._standWorldPos);
    this.rs.povUp.copy(this._standWorldUp);
  }

  _pickAtLogical(lx, ly) {
    const body = this._activeBody;
    if (!body || !body.mesh || !body.faces || !this.rs.q) return;
    const lw = Math.max(1, this.rs.q.logicalWidth);
    const lh = Math.max(1, this.rs.q.logicalHeight);
    const ndc = new THREE.Vector2((lx / lw) * 2 - 1, -(ly / lh) * 2 + 1);
    body.root.updateMatrixWorld(true);
    this._raycaster.setFromCamera(ndc, this.rs.camera);
    const hits = this._raycaster.intersectObject(body.mesh, false);
    if (!hits.length) return;
    const localPt = body.mesh.worldToLocal(hits[0].point.clone()).normalize();
    const face = this._findNearestFace(body.faces, localPt);
    if (!face) return;
    this._enterStandingOnFace(body, face, false);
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
    let curTitle = title;
    const syncHeader = () => {
      hdr.textContent = `${isExpanded ? '−' : '+'} ${curTitle}`;
      wrap.classList.toggle('is-expanded', isExpanded);
    };
    const section = {
      wrap,
      hdr,
      body: null,
      maxWrap: null,
      setExpanded: (v) => { isExpanded = Boolean(v); syncHeader(); },
      setTitle: (t) => { curTitle = t; syncHeader(); },
    };
    hdr.addEventListener('click', () => {
      const next = !isExpanded;
      if (next && this._sections) {
        for (const other of this._sections) {
          if (other !== section) other.setExpanded(false);
        }
      }
      isExpanded = next;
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

    section.body = body;
    section.maxWrap = maxWrap;

    wrap.append(hdr, body);
    this.rs.addControl(wrap);
    if (this._sections) this._sections.push(section);
    return section;
  }

  _buildSceneSection() {
    const resetCamBtn = document.createElement('button');
    resetCamBtn.type = 'button';
    resetCamBtn.className = 'pd-etch-btn';
    resetCamBtn.textContent = 'Reset Cam';
    resetCamBtn.addEventListener('click', () => {
      this._setCameraMode('free');
      this.rs.resetCamera();
    });

    const pickerBtn = document.createElement('button');
    pickerBtn.type = 'button';
    pickerBtn.className = 'pd-etch-btn pd-etch-toggle';
    pickerBtn.textContent = 'Picker';
    pickerBtn.addEventListener('click', () => {
      this._setCameraMode(this._camMode === 'picker' ? 'free' : 'picker');
    });
    this._pickerBtn = pickerBtn;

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
      this._syncEffectUi();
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
      max: [pickerBtn, backfillBtn, camInfoEl],
      expanded: false,
    });
  }

  _setCameraMode(mode) {
    this._camMode = mode;
    this._pickActive = false;
    if (this._pickerBtn) {
      this._pickerBtn.classList.toggle('is-on', mode === 'picker');
    }
    if (!this.rs) return;
    if (mode === 'standing') {
      this.rs.setCameraMode('pov');
    } else {
      this.rs.setCameraMode('orbit');
      if (this.rs.camera && this.rs.camera.near !== 0.2) {
        this.rs.camera.near = 0.2;
        this.rs.camera.updateProjectionMatrix();
      }
    }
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

    const pickWrap = document.createElement('div');
    pickWrap.className = 'pd-etch-btn';
    pickWrap.style.position = 'relative';
    pickWrap.style.overflow = 'hidden';
    pickWrap.style.padding = '8px 14px';
    pickWrap.textContent = 'Body ↕';

    const select = document.createElement('select');
    select.className = 'pd-mouse-select';
    select.setAttribute('aria-label', 'Pick object');
    select.style.position = 'absolute';
    select.style.inset = '0';
    select.style.width = '100%';
    select.style.height = '100%';
    select.style.minWidth = '0';
    select.style.opacity = '0';
    select.style.cursor = 'pointer';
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
    pickWrap.appendChild(select);

    stepRow.append(prevBtn, pickWrap, nextBtn);

    const gpRow = document.createElement('div');
    gpRow.className = 'pd-etch-stepper';

    const gpPrevBtn = document.createElement('button');
    gpPrevBtn.type = 'button';
    gpPrevBtn.className = 'pd-etch-btn pd-etch-step-btn';
    gpPrevBtn.textContent = '<';
    gpPrevBtn.addEventListener('click', () => this._setLevel(this._currentLevel - 1));

    const gpValBtn = document.createElement('button');
    gpValBtn.type = 'button';
    gpValBtn.className = 'pd-etch-btn';
    gpValBtn.style.padding = '8px 10px';
    gpValBtn.style.fontSize = '14px';
    gpValBtn.textContent = 'GP(1,0)';
    gpValBtn.addEventListener('click', () => {
      const def = MOUSE_BODIES[this._currentBodyName];
      if (def) this._setLevel(def.level);
    });

    const gpNextBtn = document.createElement('button');
    gpNextBtn.type = 'button';
    gpNextBtn.className = 'pd-etch-btn pd-etch-step-btn';
    gpNextBtn.textContent = '>';
    gpNextBtn.addEventListener('click', () => this._setLevel(this._currentLevel + 1));

    gpRow.append(gpPrevBtn, gpValBtn, gpNextBtn);
    this._gpPrevBtn = gpPrevBtn;
    this._gpValBtn = gpValBtn;
    this._gpNextBtn = gpNextBtn;

    const faceInfoEl = document.createElement('pre');
    faceInfoEl.className = 'pd-etch-info';
    faceInfoEl.style.fontSize = '11px';
    faceInfoEl.style.padding = '6px 8px';
    this._faceInfoEl = faceInfoEl;

    const rotateBtn = document.createElement('button');
    rotateBtn.type = 'button';
    rotateBtn.className = 'pd-etch-btn pd-etch-toggle';
    rotateBtn.textContent = 'Rotate: On';
    rotateBtn.addEventListener('click', () => {
      this._rotateOn = !this._rotateOn;
      this._syncRotateUi();
    });
    this._rotateBtn = rotateBtn;

    const earthSunsetBtn = document.createElement('button');
    earthSunsetBtn.type = 'button';
    earthSunsetBtn.className = 'pd-etch-btn pd-etch-toggle is-on';
    earthSunsetBtn.textContent = 'Sunset: On';
    earthSunsetBtn.addEventListener('click', () => {
      this._earthSunsetOn = !this._earthSunsetOn;
      this._syncEffectUi();
    });
    this._earthSunsetBtn = earthSunsetBtn;

    this._objectSection = this._createSection('Object', {
      min: [stepRow],
      max: [gpRow, faceInfoEl, rotateBtn, earthSunsetBtn],
      expanded: false,
    });
  }

  _syncRotateUi() {
    if (!this._rotateBtn) return;
    this._rotateBtn.textContent = this._rotateOn ? 'Rotate: On' : 'Rotate: Off';
    this._rotateBtn.classList.toggle('is-on', Boolean(this._rotateOn));
  }

  _syncEffectUi() {
    if (this._earthSunsetOn === undefined) this._earthSunsetOn = true;
    if (this._cloudSunsetOn === undefined) this._cloudSunsetOn = true;
    if (this._ringShadowOn === undefined) this._ringShadowOn = true;

    const isEarth = this._currentBodyName === 'earth';
    if (this._earthSunsetBtn) {
      this._earthSunsetBtn.style.display = isEarth ? '' : 'none';
      this._earthSunsetBtn.textContent = this._earthSunsetOn ? 'Sunset: On' : 'Sunset: Off';
      this._earthSunsetBtn.classList.toggle('is-on', Boolean(this._earthSunsetOn));
    }

    const sec = this._activeBody && this._activeBody.def ? this._activeBody.def.secondary : null;
    if (this._secondaryEffectBtn) {
      if (sec && sec.type === 'clouds') {
        this._secondaryEffectBtn.style.display = '';
        this._secondaryEffectBtn.textContent = this._cloudSunsetOn ? 'Sunset: On' : 'Sunset: Off';
        this._secondaryEffectBtn.classList.toggle('is-on', Boolean(this._cloudSunsetOn));
      } else if (sec && sec.type === 'rings') {
        this._secondaryEffectBtn.style.display = '';
        this._secondaryEffectBtn.textContent = this._ringShadowOn ? 'Shadow: On' : 'Shadow: Off';
        this._secondaryEffectBtn.classList.toggle('is-on', Boolean(this._ringShadowOn));
      } else {
        this._secondaryEffectBtn.style.display = 'none';
      }
    }

    if (this._activeBody && this._activeBody.setEffects) {
      this._activeBody.setEffects({
        earthSunset: this._earthSunsetOn,
        cloudSunset: this._cloudSunsetOn,
        ringShadow: this._ringShadowOn,
        backfillOn: this._backfillOn,
      });
    }
  }

  _syncLevelUi() {
    if (!this._gpValBtn) return;
    const lvl = this._currentLevel || 0;
    const m = lvl + 1;
    const total = 10 * m * m + 2;
    const hex = total - 12;
    this._gpValBtn.textContent = `GP(${m},0)`;
    if (this._gpPrevBtn) this._gpPrevBtn.disabled = lvl <= 0;
    if (this._gpNextBtn) this._gpNextBtn.disabled = lvl >= 49;
    if (this._faceInfoEl) {
      this._faceInfoEl.textContent = `faces  ${total}\nhex    ${hex}\npent   12`;
    }
  }

  _setLevel(level) {
    if (!this._currentBodyName) return;
    const clamped = Math.max(0, Math.min(49, Math.floor(level)));
    if (clamped === this._currentLevel) return;
    this._mountBody(this._currentBodyName, clamped, true);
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

    const effectBtn = document.createElement('button');
    effectBtn.type = 'button';
    effectBtn.className = 'pd-etch-btn pd-etch-toggle is-on';
    effectBtn.textContent = 'Sunset: On';
    effectBtn.addEventListener('click', () => {
      const sec = this._activeBody && this._activeBody.def ? this._activeBody.def.secondary : null;
      if (sec && sec.type === 'clouds') {
        this._cloudSunsetOn = !this._cloudSunsetOn;
      } else if (sec && sec.type === 'rings') {
        this._ringShadowOn = !this._ringShadowOn;
      }
      this._syncEffectUi();
    });
    this._secondaryEffectBtn = effectBtn;

    this._secondarySection = this._createSection('Secondary', {
      min: [labelEl, toggleBtn, effectBtn],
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
    this._syncEffectUi();
  }

  _mountBody(name, levelOverride = null, keepCamera = false) {
    const def = MOUSE_BODIES[name];
    if (!def) return;

    const prevRotY = keepCamera && this._activeBody ? this._activeBody.root.rotation.y : 0;
    const prevSecondaryOn = keepCamera ? this._secondaryOn : null;
    const prevRotateOn = keepCamera ? this._rotateOn : null;

    if (this._activeBody) {
      this.rs.scene.remove(this._activeBody.root);
      this._activeBody.dispose();
      this._activeBody = null;
    }

    const effectiveLevel = levelOverride !== null
      ? Math.max(0, Math.min(49, Math.floor(levelOverride)))
      : def.level;
    const buildDef = { ...def, level: effectiveLevel };
    const body = this._buildBody(buildDef);
    if (!body) return;
    body.def = def;
    body.root.rotation.y = prevRotY;

    this._currentBodyName = name;
    this._currentLevel = effectiveLevel;
    this._activeBody = body;
    this._secondaryOn = prevSecondaryOn !== null
      ? prevSecondaryOn
      : (def.secondary ? Boolean(def.secondary.defaultOn) : false);
    this._rotateOn = prevRotateOn !== null ? prevRotateOn : def.spinSeconds > 0;
    this.rs.scene.add(body.root);
    if (this._objectSelect) this._objectSelect.value = name;
    if (this._objectSection) this._objectSection.setTitle(def.label);
    this._syncLevelUi();
    this._syncRotateUi();
    this._syncSecondaryUi();

    if (keepCamera && this._camMode === 'standing') {
      const face = this._findNearestFace(body.faces, this._selectedHexDir);
      if (face) this._enterStandingOnFace(body, face, true);
    } else if (!keepCamera) {
      this._setCameraMode('free');
      const r0 = Math.hypot(0, 20, 40);
      this.rs.desiredTarget.set(0, 0, 0);
      this.rs.desiredRadius = def.cameraRadius !== null ? def.cameraRadius : r0;
    }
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
    let earthMat = null;
    let saturnMat = null;
    let ringMat = null;
    const ambInit = this._backfillOn ? MOUSE_AMBIENT_ON : MOUSE_AMBIENT_OFF;
    const ambCol = new THREE.Color(ambInit.color).multiplyScalar(ambInit.intensity);
    const backCol = new THREE.Color(0x64748b).multiplyScalar(this._backfillOn ? 0.95 : 0.0);

    if (s.type === 'earthBiomes') {
      earthMat = new THREE.ShaderMaterial({
        uniforms: {
          uSunDir: { value: MOUSE_SUN_DIR.clone() },
          uAmbient: { value: ambCol.clone() },
          uBackfill: { value: backCol.clone() },
          uSunset: { value: this._earthSunsetOn === false ? 0.0 : 1.0 },
        },
        polygonOffset: true,
        polygonOffsetFactor: 1,
        polygonOffsetUnits: 1,
        vertexShader: `
          attribute vec3 color;
          varying vec3 vColor;
          varying vec3 vWorldN;
          void main() {
            vColor = color;
            vWorldN = normalize(mat3(modelMatrix) * normal);
            gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
          }
        `,
        fragmentShader: `
          uniform vec3 uSunDir;
          uniform vec3 uAmbient;
          uniform vec3 uBackfill;
          uniform float uSunset;
          varying vec3 vColor;
          varying vec3 vWorldN;
          void main() {
            vec3 N = normalize(vWorldN);
            vec3 L = normalize(uSunDir);
            float ndotl = dot(N, L);
            float diff = max(ndotl, 0.0);
            float back = max(dot(N, -L), 0.0);
            vec3 lit = vColor * (uAmbient + vec3(1.0) * diff * 0.72 + uBackfill * back * 0.55);
            // Sunset only in a narrow band straddling the terminator; zero on the daylight side
            float band = smoothstep(-0.10, 0.01, ndotl) * (1.0 - smoothstep(0.01, 0.14, ndotl));
            vec3 sunsetTint = vec3(1.0, 0.42, 0.12);
            lit = mix(lit, lit * 0.78 + sunsetTint * 0.22, band * 0.45 * uSunset);
            gl_FragColor = vec4(lit, 1.0);
            #include <colorspace_fragment>
          }
        `,
      });
      mainMat = earthMat;
    } else if (s.type === 'bands') {
      const rSec = def.secondary || { innerScale: 1.35, outerScale: 2.3 };
      saturnMat = new THREE.ShaderMaterial({
        uniforms: {
          uSunDir: { value: MOUSE_SUN_DIR.clone() },
          uAmbient: { value: ambCol.clone() },
          uBackfill: { value: backCol.clone() },
          uRingInner: { value: def.radius * rSec.innerScale },
          uRingOuter: { value: def.radius * rSec.outerScale },
          uRingShadow: { value: this._ringShadowOn === false ? 0.0 : 1.0 },
        },
        polygonOffset: true,
        polygonOffsetFactor: 1,
        polygonOffsetUnits: 1,
        vertexShader: `
          attribute vec3 color;
          varying vec3 vColor;
          varying vec3 vWorldPos;
          varying vec3 vWorldN;
          void main() {
            vColor = color;
            vec4 wp = modelMatrix * vec4(position, 1.0);
            vWorldPos = wp.xyz;
            vWorldN = normalize(mat3(modelMatrix) * normal);
            gl_Position = projectionMatrix * viewMatrix * wp;
          }
        `,
        fragmentShader: `
          uniform vec3 uSunDir;
          uniform vec3 uAmbient;
          uniform vec3 uBackfill;
          uniform float uRingInner;
          uniform float uRingOuter;
          uniform float uRingShadow;
          varying vec3 vColor;
          varying vec3 vWorldPos;
          varying vec3 vWorldN;
          void main() {
            vec3 N = normalize(vWorldN);
            vec3 L = normalize(uSunDir);
            float diff = max(dot(N, L), 0.0);
            float back = max(dot(N, -L), 0.0);

            float sunMask = 1.0;
            if (uRingShadow > 0.5 && abs(L.y) > 0.0001) {
              float t = -vWorldPos.y / L.y;
              if (t > 0.0) {
                vec2 q = vWorldPos.xz + L.xz * t;
                float r = length(q);
                float inside = step(uRingInner, r) * step(r, uRingOuter);
                sunMask = 1.0 - inside;
              }
            }

            vec3 lit = vColor * (uAmbient + vec3(1.0) * diff * 0.72 * sunMask + uBackfill * back * 0.55);
            gl_FragColor = vec4(lit, 1.0);
            #include <colorspace_fragment>
          }
        `,
      });
      mainMat = saturnMat;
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
        side: THREE.DoubleSide,
        uniforms: {
          uTime: { value: 0 },
          uSunDir: { value: MOUSE_SUN_DIR.clone() },
          uDrift: { value: new THREE.Vector3(sec.driftSpeed[0], sec.driftSpeed[1], sec.driftSpeed[2]) },
          uOpacity: { value: sec.opacity },
          uSunset: { value: this._cloudSunsetOn === false ? 0.0 : 1.0 },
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
            float ndotl = dot(normalize(vWorldN), normalize(uSunDir));
            float lit = clamp(ndotl * 0.9 + 0.25, 0.12, 1.0);
            vec3 col = vec3(lit);
            float band = smoothstep(-0.12, 0.01, ndotl) * (1.0 - smoothstep(0.01, 0.16, ndotl));
            vec3 sunsetCol = vec3(1.0, 0.52, 0.18) * max(lit, 0.45);
            col = mix(col, sunsetCol, band * 0.65 * uSunset);
            gl_FragColor = vec4(col, a * uOpacity);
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
      ringMat = new THREE.ShaderMaterial({
        side: THREE.DoubleSide,
        transparent: true,
        uniforms: {
          uColor: { value: new THREE.Color(sec.color) },
          uOpacity: { value: sec.opacity },
          uSunDir: { value: MOUSE_SUN_DIR.clone() },
          uAmbient: { value: ambCol.clone() },
          uBackfill: { value: backCol.clone() },
          uPlanetRadius: { value: def.radius },
          uRingShadow: { value: this._ringShadowOn === false ? 0.0 : 1.0 },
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
          varying vec3 vWorldPos;
          void main() {
            vec3 L = normalize(uSunDir);
            float sunMask = 1.0;
            if (uRingShadow > 0.5) {
              // Parallel-ray shadow cylinder from infinitely distant sun
              float proj = dot(vWorldPos, L);
              if (proj < 0.0) {
                float d = length(vWorldPos - L * proj);
                sunMask = step(uPlanetRadius, d);
              }
            }
            vec3 lit = uColor * (uAmbient + vec3(0.75) * sunMask + uBackfill * 0.55);
            gl_FragColor = vec4(lit, uOpacity);
            #include <colorspace_fragment>
          }
        `,
      });
      secondaryMesh = new THREE.Mesh(ringGeo, ringMat);
      secondaryMesh.rotation.x = Math.PI / 2 - sec.tiltOffset;
      root.add(secondaryMesh);
      disposables.push(ringGeo, ringMat);
    }

    return {
      root,
      mesh,
      faces: built.faces,
      secondaryMesh,
      setEffects: ({ earthSunset, cloudSunset, ringShadow, backfillOn }) => {
        const amb = backfillOn ? MOUSE_AMBIENT_ON : MOUSE_AMBIENT_OFF;
        const aCol = new THREE.Color(amb.color).multiplyScalar(amb.intensity);
        const bCol = new THREE.Color(0x64748b).multiplyScalar(backfillOn ? 0.95 : 0.0);
        if (earthMat) {
          earthMat.uniforms.uSunset.value = earthSunset ? 1.0 : 0.0;
          earthMat.uniforms.uAmbient.value.copy(aCol);
          earthMat.uniforms.uBackfill.value.copy(bCol);
        }
        if (cloudMat) {
          cloudMat.uniforms.uSunset.value = cloudSunset ? 1.0 : 0.0;
        }
        if (saturnMat) {
          saturnMat.uniforms.uRingShadow.value = ringShadow ? 1.0 : 0.0;
          saturnMat.uniforms.uAmbient.value.copy(aCol);
          saturnMat.uniforms.uBackfill.value.copy(bCol);
        }
        if (ringMat) {
          ringMat.uniforms.uRingShadow.value = ringShadow ? 1.0 : 0.0;
          ringMat.uniforms.uAmbient.value.copy(aCol);
          ringMat.uniforms.uBackfill.value.copy(bCol);
        }
      },
      update: (delta, time, rotateOn) => {
        if (cloudMat) cloudMat.uniforms.uTime.value = time;
        if (sunMat) sunMat.uniforms.uTime.value = time;
        if (rotateOn) {
          const period = def.spinSeconds > 0 ? def.spinSeconds : 60;
          spinTarget.rotation.y += delta * ((Math.PI * 2) / period);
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
      onUpdate: (delta, touch) => {
        if (!this._activeBody) return;
        this._time += delta;
        this._activeBody.update(delta, this._time, this._rotateOn);
        if (this._camMode === 'picker') {
          this._updatePickerTouch(touch);
        } else if (this._camMode === 'standing') {
          this._updateStandingCamera(this._activeBody);
        }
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
