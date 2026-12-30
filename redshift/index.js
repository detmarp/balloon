/**
 * Redshift — 3D layer on top of Pulsar + Quasar + Three.js.
 * Owns embed tile, Quasar + WebGLRenderer bootstrap, PerspectiveCamera with
 * major-axis FOV lock, explicit-pivot manual orbit/pan/zoom camera, optional
 * default lighting/ground, right-side touch-locked HUD, and lifecycle cleanup.
 */
import * as THREE from '../vendor/three/three.module.min.js';
import { formatTimeAgo } from '../pulsar/index.js';
import { Quasar } from '../quasar/index.js';
import { LOD_MODE, REDSHIFT_DEFAULT_LOD, lodUpdateObjectDefault } from './lod.js';
export { redshiftBuildLoftGeo, redshiftMergeColoredGeos, redshiftMat4 } from './geom.js';
export {
  redshiftAnchorToSurface,
  redshiftAnchorToFaceDir,
  redshiftSurfaceMatrix,
  redshiftSurfaceMatrixDir,
} from './place.js';

const REDSHIFT_DEFAULT_FOV_DEG = 50;
const REDSHIFT_MIN_RADIUS = 1.2;
const REDSHIFT_MAX_RADIUS = 40;
const REDSHIFT_MAX_PITCH = (85 * Math.PI) / 180; // North/South pole lock

function redshiftVerticalFov(fovDeg, aspect, fovAxis = 'major') {
  const useHorizontal = fovAxis === 'minor' ? aspect < 1 : aspect > 1;
  if (!useHorizontal) return fovDeg;
  const halfRad = (fovDeg * Math.PI) / 360;
  const halfVertRad = Math.atan(Math.tan(halfRad) / Math.max(1e-6, aspect));
  return (halfVertRad * 360) / Math.PI;
}

function redshiftClamp(v, lo, hi) {
  return Math.max(lo, Math.min(hi, v));
}

function redshiftToVec3(val, dx, dy, dz) {
  if (val && typeof val.isVector3 === 'boolean' && val.isVector3) {
    return val.clone();
  }
  if (Array.isArray(val) && val.length >= 3) {
    return new THREE.Vector3(val[0], val[1], val[2]);
  }
  return new THREE.Vector3(dx, dy, dz);
}

export class Redshift {
  constructor(ctx, options = {}) {
    this.ctx = ctx;
    const isApp = ctx.pulsar.mode === 'app';
    this.isEmbed = !isApp;

    const background = options.background !== undefined ? options.background : '#132347';
    const embedText = options.embedText !== undefined ? options.embedText : '3D scene';
    this._version = options.version !== undefined ? options.version : '';
    this._buildTime = options.buildTime !== undefined ? options.buildTime : null;
    this._majorFovDeg = options.fov !== undefined ? options.fov : REDSHIFT_DEFAULT_FOV_DEG;
    this._fovAxis = options.fovAxis === 'minor' ? 'minor' : 'major';
    this._minRadius = options.minRadius !== undefined ? options.minRadius : REDSHIFT_MIN_RADIUS;
    this._maxRadius = options.maxRadius !== undefined ? options.maxRadius : REDSHIFT_MAX_RADIUS;
    this._maxPitch = options.maxPitch !== undefined ? options.maxPitch : REDSHIFT_MAX_PITCH;
    this._manualCamera = options.manualCamera !== undefined ? options.manualCamera : true;
    this.cameraMode = options.cameraMode === 'pov' ? 'pov' : 'orbit';
    this.povPos = new THREE.Vector3();
    this.povUp = new THREE.Vector3(0, 1, 0);
    this.povLookDir = new THREE.Vector3(0, 0, -1);
    this._povPendingYaw = 0;
    this._povPendingPitch = 0;
    this._povRight = new THREE.Vector3();
    this._povTarget = new THREE.Vector3();
    this._povQuat = new THREE.Quaternion();

    this.q = null;
    this.renderer = null;
    this._webglError = null;
    this.scene = null;
    this.camera = null;
    this.ambientLight = null;
    this.dirLight = null;
    this.groundGeo = null;
    this.groundMat = null;
    this.ground = null;
    this.grid = null;
    this.hudEl = null;
    this.controlsEl = null;
    this.infoEl = null;

    if (this.isEmbed) {
      const tile = document.createElement('div');
      tile.style.position = 'absolute';
      tile.style.inset = '0';
      tile.style.background = background;
      tile.style.color = '#e5e7eb';
      tile.style.display = 'flex';
      tile.style.alignItems = 'center';
      tile.style.justifyContent = 'center';
      tile.style.padding = '12px 12px 38px';
      tile.style.textAlign = 'center';
      tile.style.fontSize = '13px';
      tile.style.fontWeight = '600';
      tile.textContent = embedText;
      ctx.el.appendChild(tile);
      return;
    }

    this.q = new Quasar(ctx.el, {
      context: 'none',
      shortEdge: 800,
      interactive: true,
      allowSecondaryButton: true,
    });

    try {
      this.renderer = new THREE.WebGLRenderer({
        canvas: this.q.canvas,
        antialias: true,
        alpha: false,
      });
    } catch (err1) {
      try {
        this.renderer = new THREE.WebGLRenderer({
          canvas: this.q.canvas,
          antialias: false,
          alpha: false,
        });
      } catch (err2) {
        const msg1 = err1 && err1.message ? err1.message : String(err1);
        this._webglError = `WebGL failed: ${msg1}`;
      }
    }
    if (this.renderer) {
      this.renderer.setPixelRatio(1); // Quasar already sizes the backing buffer directly
    }

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(background);

    const aspect = this.q.cssWidth / Math.max(1, this.q.cssHeight);
    const near = options.near !== undefined ? options.near : 0.1;
    const far = options.far !== undefined ? options.far : 100;
    this.camera = new THREE.PerspectiveCamera(
      redshiftVerticalFov(this._majorFovDeg, aspect, this._fovAxis),
      aspect,
      near,
      far
    );

    // Explicit orbit pivot + spherical camera state
    this._initTarget = redshiftToVec3(options.cameraTarget, 0, 1.0, 0);
    const initPos = redshiftToVec3(options.cameraPos, 0, 3, 8);
    this.lookAtTarget = this._initTarget.clone();
    this.desiredTarget = this._initTarget.clone();
    const initOffset = initPos.sub(this._initTarget);
    this._initRadius = initOffset.length();
    this._initYaw = Math.atan2(initOffset.x, initOffset.z);
    this._initPitch = Math.asin(
      redshiftClamp(initOffset.y / Math.max(1e-6, this._initRadius), -1, 1)
    );
    this.radius = this._initRadius;
    this.yaw = this._initYaw;
    this.pitch = this._initPitch;
    this.desiredRadius = this._initRadius;
    this.desiredYaw = this._initYaw;
    this.desiredPitch = this._initPitch;

    this._prevTouchCount = 0;
    this._prevPinchDist = 0;
    this._prevPinchX = 0;
    this._prevPinchY = 0;
    this._panRight = new THREE.Vector3();
    this._panUp = new THREE.Vector3();
    this._panForward = new THREE.Vector3();

    this._applyCamera();

    const defaultLighting = options.defaultLighting !== undefined ? options.defaultLighting : true;
    if (defaultLighting) {
      // Sky-blue ambient light
      this.ambientLight = new THREE.AmbientLight(0x87ceeb, 0.55);
      this.scene.add(this.ambientLight);

      // Very bright near-white lemon directional light from over the right shoulder (+X, +Y, +Z)
      this.dirLight = new THREE.DirectionalLight(0xfffde0, 1.8);
      this.dirLight.position.set(4, 5, 4);
      this.scene.add(this.dirLight);
    }

    const defaultGround = options.defaultGround !== undefined ? options.defaultGround : true;
    if (defaultGround) {
      const groundSize = options.groundSize !== undefined ? options.groundSize : 4;
      // Light gray ground plane + 1-unit medium gray grid lines centered at origin
      this.groundGeo = new THREE.PlaneGeometry(groundSize, groundSize);
      this.groundMat = new THREE.MeshStandardMaterial({
        color: 0xd4d4d8,
        roughness: 0.9,
        metalness: 0.0,
      });
      this.ground = new THREE.Mesh(this.groundGeo, this.groundMat);
      this.ground.rotation.x = -Math.PI / 2;
      this.scene.add(this.ground);

      this.grid = new THREE.GridHelper(groundSize, groundSize, 0x6b7280, 0x6b7280);
      this.grid.position.y = 0.002;
      this.scene.add(this.grid);
    }

    this._lastW = 0;
    this._lastH = 0;
    const lodOpt = options.lod || {};
    this.lodDefaults = {
      defaultMode: lodOpt.defaultMode || REDSHIFT_DEFAULT_LOD.defaultMode || LOD_MODE.POP,
      popPx: lodOpt.popPx !== undefined ? lodOpt.popPx : REDSHIFT_DEFAULT_LOD.popPx,
      fadeStartPx: lodOpt.fadeStartPx !== undefined ? lodOpt.fadeStartPx : REDSHIFT_DEFAULT_LOD.fadeStartPx,
      fadeEndPx: lodOpt.fadeEndPx !== undefined ? lodOpt.fadeEndPx : REDSHIFT_DEFAULT_LOD.fadeEndPx,
    };
    this._lodGroups = [];
    this._lodObjects = [];
    this._lodOverride = null;

    const showHud = options.hud !== undefined ? options.hud : true;
    if (isApp && showHud) {
      const hud = document.createElement('div');
      hud.className = 'pd-etch-hud';

      // Bypass iPadOS WebKit double-tap-to-zoom on rapid HUD taps (iOS ignores user-scalable=no)
      let activeTouchBtn = null;
      const blockHudGesture = (ev) => {
        ev.preventDefault();
      };
      hud.addEventListener(
        'touchstart',
        (ev) => {
          if (ev.target && ev.target.closest && ev.target.closest('select, input[type="range"], [data-hud-scroll]')) {
            activeTouchBtn = null;
            return;
          }
          if (ev.touches.length === 1) {
            const btn = ev.target && ev.target.closest ? ev.target.closest('button') : null;
            activeTouchBtn = btn && !btn.disabled ? btn : null;
          } else {
            activeTouchBtn = null;
          }
          ev.preventDefault();
        },
        { passive: false }
      );
      hud.addEventListener(
        'touchend',
        (ev) => {
          if (ev.target && ev.target.closest && ev.target.closest('select, input[type="range"], [data-hud-scroll]')) {
            activeTouchBtn = null;
            return;
          }
          ev.preventDefault();
          const btn = activeTouchBtn;
          activeTouchBtn = null;
          if (!btn || btn.disabled) return;
          const t = ev.changedTouches && ev.changedTouches[0];
          if (!t) return;
          const hit = document.elementFromPoint(t.clientX, t.clientY);
          if (hit && btn.contains(hit)) {
            btn.click();
          }
        },
        { passive: false }
      );
      hud.addEventListener(
        'touchcancel',
        () => {
          activeTouchBtn = null;
        },
        { passive: false }
      );
      hud.addEventListener('dblclick', blockHudGesture, { passive: false });
      hud.addEventListener('gesturestart', blockHudGesture, { passive: false });
      hud.addEventListener('gesturechange', blockHudGesture, { passive: false });
      hud.addEventListener('gestureend', blockHudGesture, { passive: false });

      const navRow = document.createElement('div');
      navRow.className = 'pd-etch-nav';

      if (ctx.pulsar.previousName && ctx.pulsar.previousName !== ctx.pulsar.root) {
        const menuBtn = document.createElement('button');
        menuBtn.type = 'button';
        menuBtn.className = 'pd-etch-btn';
        menuBtn.textContent = 'Menu';
        menuBtn.addEventListener('click', () => {
          ctx.pulsar.home();
        });
        navRow.appendChild(menuBtn);
      }

      const backBtn = document.createElement('button');
      backBtn.type = 'button';
      backBtn.className = 'pd-etch-btn pd-etch-back';
      backBtn.textContent = 'Back';
      backBtn.addEventListener('click', () => {
        ctx.pulsar.back();
      });
      navRow.appendChild(backBtn);
      hud.appendChild(navRow);

      // Slot for scene-specific buttons/steppers (display: contents preserves .pd-etch-hud flex gap)
      this.controlsEl = document.createElement('div');
      this.controlsEl.style.display = 'contents';
      hud.appendChild(this.controlsEl);

      const showResetButtons = options.showResetButtons !== undefined ? options.showResetButtons : true;
      if (showResetButtons) {
        const resetLookBtn = document.createElement('button');
        resetLookBtn.type = 'button';
        resetLookBtn.className = 'pd-etch-btn';
        resetLookBtn.textContent = 'Reset Look';
        resetLookBtn.addEventListener('click', () => {
          this.resetLook();
        });
        hud.appendChild(resetLookBtn);

        const resetCamBtn = document.createElement('button');
        resetCamBtn.type = 'button';
        resetCamBtn.className = 'pd-etch-btn';
        resetCamBtn.textContent = 'Reset Cam';
        resetCamBtn.addEventListener('click', () => {
          this.resetCamera();
        });
        hud.appendChild(resetCamBtn);
      }

      const showInfo = options.showInfo !== undefined ? options.showInfo : true;
      if (showInfo) {
        this.infoEl = document.createElement('pre');
        this.infoEl.className = 'pd-etch-info';
        hud.appendChild(this.infoEl);
      }

      this.hudEl = hud;
      ctx.el.appendChild(hud);
    }
  }

  addControl(el) {
    if (this.controlsEl && el) {
      this.controlsEl.appendChild(el);
    }
    return el;
  }

  addLod(group) {
    if (group && !this._lodGroups.includes(group)) {
      this._lodGroups.push(group);
    }
    return group;
  }

  removeLod(group) {
    const idx = this._lodGroups.indexOf(group);
    if (idx !== -1) this._lodGroups.splice(idx, 1);
  }

  addLodObject(obj, mode) {
    if (!obj) return obj;
    if (mode !== undefined && mode !== null) {
      obj.userData.lodMode = mode;
    }
    if (!this._lodObjects.includes(obj)) {
      this._lodObjects.push(obj);
    }
    return obj;
  }

  removeLodObject(obj) {
    const idx = this._lodObjects.indexOf(obj);
    if (idx !== -1) this._lodObjects.splice(idx, 1);
  }

  setLodOverride(t) {
    this._lodOverride = (t === null || t === undefined) ? null : Number(t);
  }

  resetLook() {
    if (this.isEmbed) return;
    this.desiredTarget.copy(this._initTarget);
  }

  resetCamera() {
    if (this.isEmbed) return;
    // Normalize current yaw so reset takes the shortest angular path
    const twoPi = Math.PI * 2;
    const delta = ((((this.yaw - this._initYaw + Math.PI) % twoPi) + twoPi) % twoPi) - Math.PI;
    this.yaw = this._initYaw + delta;
    this.desiredTarget.copy(this._initTarget);
    this.desiredRadius = this._initRadius;
    this.desiredYaw = this._initYaw;
    this.desiredPitch = this._initPitch;
  }

  _panByLogical(dx, dy) {
    const lh = Math.max(1, this.q.logicalHeight || 800);
    const vFovRad = (this.camera.fov * Math.PI) / 180;
    const worldPerLogical = (2 * this.desiredRadius * Math.tan(vFovRad / 2)) / lh;

    this._panForward.subVectors(this.lookAtTarget, this.camera.position).normalize();
    this._panRight.crossVectors(this._panForward, this.camera.up).normalize();
    this._panUp.crossVectors(this._panRight, this._panForward).normalize();

    this.desiredTarget.addScaledVector(this._panRight, -dx * worldPerLogical);
    this.desiredTarget.addScaledVector(this._panUp, dy * worldPerLogical);
  }

  _updateManualCamera(touch, dt) {
    // 1. Mouse wheel zoom
    if (touch.wheelY) {
      this.desiredRadius = redshiftClamp(
        this.desiredRadius * Math.exp(touch.wheelY * 0.0012),
        this._minRadius,
        this._maxRadius
      );
    }

    const fingers = touch.fingers;
    const count = fingers.length;

    if (count === 1) {
      const f = fingers[0];
      // Skip 1 frame when transitioning down from 2 fingers so lifting a pinch finger never snaps
      if (!f.justDown && this._prevTouchCount === 1) {
        const isPan = f.type === 'mouse' && (f.button === 2 || f.shiftKey);
        if (isPan) {
          this._panByLogical(f.dx, f.dy);
        } else {
          const orbitSpeed = 0.0055;
          this.desiredYaw -= f.dx * orbitSpeed;
          this.desiredPitch = redshiftClamp(
            this.desiredPitch + f.dy * orbitSpeed,
            -this._maxPitch,
            this._maxPitch
          );
        }
      }
    } else if (count >= 2) {
      const f0 = fingers[0];
      const f1 = fingers[1];
      const cx = (f0.x + f1.x) * 0.5;
      const cy = (f0.y + f1.y) * 0.5;
      const dist = Math.hypot(f1.x - f0.x, f1.y - f0.y);

      if (this._prevTouchCount >= 2 && !f0.justDown && !f1.justDown) {
        if (dist > 1 && this._prevPinchDist > 1) {
          this.desiredRadius = redshiftClamp(
            this.desiredRadius * (this._prevPinchDist / dist),
            this._minRadius,
            this._maxRadius
          );
        }
        this._panByLogical(cx - this._prevPinchX, cy - this._prevPinchY);
      }

      this._prevPinchDist = dist;
      this._prevPinchX = cx;
      this._prevPinchY = cy;
    }

    this._prevTouchCount = count;

    // Smooth exponential damping toward desired spherical state (zero-jolt ready)
    const damp = 1 - Math.exp(-16 * dt);
    this.yaw += (this.desiredYaw - this.yaw) * damp;
    this.pitch += (this.desiredPitch - this.pitch) * damp;
    this.radius += (this.desiredRadius - this.radius) * damp;
    this.lookAtTarget.lerp(this.desiredTarget, damp);

    this._applyCamera();
  }

  _applyCamera() {
    const cosP = Math.cos(this.pitch);
    this.camera.position.set(
      this.lookAtTarget.x + this.radius * cosP * Math.sin(this.yaw),
      this.lookAtTarget.y + this.radius * Math.sin(this.pitch),
      this.lookAtTarget.z + this.radius * cosP * Math.cos(this.yaw)
    );
    this.camera.up.set(0, 1, 0);
    this.camera.lookAt(this.lookAtTarget);
  }

  setCameraMode(mode) {
    this.cameraMode = mode === 'pov' ? 'pov' : 'orbit';
    this._povPendingYaw = 0;
    this._povPendingPitch = 0;
    this._prevTouchCount = 0;
    if (this.cameraMode === 'orbit' && this.camera) {
      this.camera.up.set(0, 1, 0);
    }
  }

  setPov(pos, up, lookDir) {
    if (pos) this.povPos.copy(pos);
    if (up) this.povUp.copy(up).normalize();
    if (lookDir) this.povLookDir.copy(lookDir).normalize();
    this._povPendingYaw = 0;
    this._povPendingPitch = 0;
    this._applyPovCamera();
  }

  _updatePovCamera(touch, dt) {
    const fingers = touch.fingers;
    const count = fingers.length;
    if (count === 1) {
      const f = fingers[0];
      if (!f.justDown && this._prevTouchCount === 1) {
        const lh = Math.max(1, this.q.logicalHeight);
        const vFovRad = (this.camera.fov * Math.PI) / 180;
        const radPerLogical = vFovRad / lh;
        this._povPendingYaw += f.dx * radPerLogical;
        this._povPendingPitch += f.dy * radPerLogical;
      }
    }
    this._prevTouchCount = count;

    const damp = 1 - Math.exp(-16 * dt);
    const stepYaw = this._povPendingYaw * damp;
    const stepPitch = this._povPendingPitch * damp;
    this._povPendingYaw -= stepYaw;
    this._povPendingPitch -= stepPitch;

    if (this.povUp.lengthSq() > 1e-8) this.povUp.normalize();
    if (this.povLookDir.lengthSq() > 1e-8) this.povLookDir.normalize();

    if (Math.abs(stepYaw) > 1e-7) {
      this._povQuat.setFromAxisAngle(this.povUp, stepYaw);
      this.povLookDir.applyQuaternion(this._povQuat).normalize();
    }

    if (Math.abs(stepPitch) > 1e-7) {
      this._povRight.crossVectors(this.povLookDir, this.povUp);
      if (this._povRight.lengthSq() > 1e-6) {
        this._povRight.normalize();
        const curSin = redshiftClamp(this.povLookDir.dot(this.povUp), -1, 1);
        const curPitch = Math.asin(curSin);
        const nextPitch = redshiftClamp(curPitch + stepPitch, -this._maxPitch, this._maxPitch);
        const actualStep = nextPitch - curPitch;
        if (Math.abs(actualStep) > 1e-7) {
          this._povQuat.setFromAxisAngle(this._povRight, actualStep);
          this.povLookDir.applyQuaternion(this._povQuat).normalize();
        }
      }
    }

    this._applyPovCamera();
  }

  _applyPovCamera() {
    this.camera.position.copy(this.povPos);
    this.camera.up.copy(this.povUp);
    this._povTarget.copy(this.povPos).addScaledVector(this.povLookDir, 10.0);
    this.lookAtTarget.copy(this._povTarget);
    this.camera.lookAt(this._povTarget);
  }

  frame(dt, { onUpdate, infoLines } = {}) {
    if (this.isEmbed) return;
    const touch = this.q.frame();

    if (!this.renderer) {
      if (this.infoEl) {
        this.infoEl.textContent = this._webglError || 'WebGL unavailable';
      }
      return;
    }

    try {
      const w = this.q.width;
      const h = this.q.height;
      if (w !== this._lastW || h !== this._lastH) {
        this._lastW = w;
        this._lastH = h;
        const aspect = this.q.cssWidth / Math.max(1, this.q.cssHeight);
        this.renderer.setSize(w, h, false);
        this.camera.aspect = aspect;
        this.camera.fov = redshiftVerticalFov(this._majorFovDeg, aspect, this._fovAxis);
        this.camera.updateProjectionMatrix();
      }

      if (this.ctx.pulsar.mode === 'app' && this._manualCamera && this.cameraMode !== 'pov') {
        this._updateManualCamera(touch, dt);
      }

      if (onUpdate) {
        onUpdate(dt, touch);
      }

      if (this.ctx.pulsar.mode === 'app' && this._manualCamera && this.cameraMode === 'pov') {
        this._updatePovCamera(touch, dt);
      }

      if ((this._lodGroups && this._lodGroups.length > 0) || (this._lodObjects && this._lodObjects.length > 0)) {
        const vh = Math.max(1, (this.q && this.q.logicalHeight) || this._lastH || 1);
        for (let i = 0; i < this._lodGroups.length; i++) {
          const g = this._lodGroups[i];
          g.update(this.camera, vh, g.useOverride === false ? null : this._lodOverride);
        }
        for (let i = 0; i < this._lodObjects.length; i++) {
          lodUpdateObjectDefault(this._lodObjects[i], this.camera, vh, this.lodDefaults, this._lodOverride);
        }
      }

      this.renderer.render(this.scene, this.camera);

      if (this.infoEl) {
        const p = this.camera.position;
        const t = this.lookAtTarget;
        const lines = [];
        if (this._version) {
          lines.push(
            this._buildTime != null
              ? `${this._version} - ${formatTimeAgo(this._buildTime)}`
              : String(this._version)
          );
        }
        if (infoLines) {
          if (Array.isArray(infoLines)) {
            for (const line of infoLines) {
              if (line != null && line !== '') lines.push(String(line));
            }
          } else if (typeof infoLines === 'string' && infoLines !== '') {
            lines.push(infoLines);
          }
        }
        lines.push(`pos:  ${p.x.toFixed(1)}, ${p.y.toFixed(1)}, ${p.z.toFixed(1)}`);
        lines.push(`look: ${t.x.toFixed(1)}, ${t.y.toFixed(1)}, ${t.z.toFixed(1)}`);
        this.infoEl.textContent = lines.join('\n');
      }
    } catch (err) {
      if (this.infoEl) {
        this.infoEl.textContent = `Draw error:\n${err && err.message ? err.message : String(err)}`;
      }
    }
  }

  destroy() {
    if (this.groundGeo) {
      this.groundGeo.dispose();
      this.groundGeo = null;
    }
    if (this.groundMat) {
      this.groundMat.dispose();
      this.groundMat = null;
    }
    if (this.grid) {
      this.grid.geometry.dispose();
      if (Array.isArray(this.grid.material)) {
        for (const m of this.grid.material) m.dispose();
      } else if (this.grid.material) {
        this.grid.material.dispose();
      }
      this.grid = null;
    }
    if (this.renderer) {
      try {
        this.renderer.forceContextLoss();
      } catch (_) {}
      this.renderer.dispose();
      this.renderer = null;
    }
    if (this.q) {
      this.q.destroy();
      this.q = null;
    }
  }
}
