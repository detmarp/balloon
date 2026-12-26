import * as THREE from '../../vendor/three/three.module.min.js';
import { formatTimeAgo } from '../../pulsar/index.js';
import { Quasar } from '../../quasar/index.js';
import { APP_VERSION, APP_BUILD_TIME } from '../version.js';

const MAJOR_FOV_DEG = 50;
const MIN_RADIUS = 1.2;
const MAX_RADIUS = 40;
const MAX_PITCH = (85 * Math.PI) / 180; // North/South pole lock

function verticalFovForMajorAxis(majorFovDeg, aspect) {
  if (aspect <= 1) return majorFovDeg;
  const halfMajorRad = (majorFovDeg * Math.PI) / 360;
  const halfVertRad = Math.atan(Math.tan(halfMajorRad) / aspect);
  return (halfVertRad * 360) / Math.PI;
}

function clampOrbit(v, lo, hi) {
  return Math.max(lo, Math.min(hi, v));
}

export class EtchScene {
  constructor(ctx) {
    this.ctx = ctx;
    const isApp = ctx.pulsar.mode === 'app';
    this._isEmbed = !isApp;

    this.q = new Quasar(ctx.el, {
      context: isApp ? 'none' : '2d',
      shortEdge: 800,
      interactive: isApp,
      allowSecondaryButton: isApp,
    });

    this.renderer = null;
    this._webglError = null;
    this._embedAngle = 0;

    if (isApp) {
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
          const probe = document.createElement('canvas');
          let statusMsg = '';
          probe.addEventListener('webglcontextcreationerror', (e) => {
            if (e && e.statusMessage) statusMsg = e.statusMessage;
          });
          const hasGL2 = Boolean(probe.getContext('webgl2'));
          const probe1 = document.createElement('canvas');
          const hasGL1 = Boolean(probe1.getContext('webgl'));
          const probeExp = document.createElement('canvas');
          const hasExp = Boolean(probeExp.getContext('experimental-webgl'));
          this._webglError =
            `WebGL failed: ${msg1}\n` +
            `webgl2: ${hasGL2}  webgl1: ${hasGL1}  exp: ${hasExp}` +
            (statusMsg ? `\nmsg: ${statusMsg}` : '');
        }
      }
      if (this.renderer) {
        this.renderer.setPixelRatio(1); // Quasar already sizes the backing buffer directly
      }
    }

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color('#132347');

    const aspect = this.q.cssWidth / Math.max(1, this.q.cssHeight);
    this.camera = new THREE.PerspectiveCamera(
      verticalFovForMajorAxis(MAJOR_FOV_DEG, aspect),
      aspect,
      0.1,
      100
    );

    // Explicit orbit pivot + spherical camera state initialized to pos (0, 3, 8) -> look (0, 1, 0)
    this._initTarget = new THREE.Vector3(0, 1.0, 0);
    this.lookAtTarget = this._initTarget.clone();
    this.desiredTarget = this._initTarget.clone();
    const initOffset = new THREE.Vector3(0, 3, 8).sub(this._initTarget);
    this._initRadius = initOffset.length();
    this._initYaw = Math.atan2(initOffset.x, initOffset.z);
    this._initPitch = Math.asin(clampOrbit(initOffset.y / this._initRadius, -1, 1));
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

    // Sky-blue ambient light
    const ambient = new THREE.AmbientLight(0x87ceeb, 0.55);
    this.scene.add(ambient);

    // Very bright near-white lemon directional light from over the right shoulder (+X, +Y, +Z)
    const dirLight = new THREE.DirectionalLight(0xfffde0, 1.8);
    dirLight.position.set(4, 5, 4);
    this.scene.add(dirLight);

    // Light gray 4x4 ground plane + medium gray grid lines centered at origin
    this.groundGeo = new THREE.PlaneGeometry(4, 4);
    this.groundMat = new THREE.MeshStandardMaterial({
      color: 0xd4d4d8,
      roughness: 0.9,
      metalness: 0.0,
    });
    this.ground = new THREE.Mesh(this.groundGeo, this.groundMat);
    this.ground.rotation.x = -Math.PI / 2;
    this.scene.add(this.ground);

    this.grid = new THREE.GridHelper(4, 4, 0x6b7280, 0x6b7280);
    this.grid.position.y = 0.002;
    this.scene.add(this.grid);

    // Bright white 1x1x1 cube centered 1.5 units up on the Y axis
    this.geometry = new THREE.BoxGeometry(1, 1, 1);
    this.material = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.35,
      metalness: 0.05,
    });
    this.cube = new THREE.Mesh(this.geometry, this.material);
    this.cube.position.set(0, 1.5, 0);
    this.cube.rotation.set(0, 0, 0);
    this.scene.add(this.cube);

    this._lastW = 0;
    this._lastH = 0;
    this.toggleOn = false;
    this.infoEl = null;

    if (isApp) {
      const hud = document.createElement('div');
      hud.className = 'pd-etch-hud';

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

      const toggleBtn = document.createElement('button');
      toggleBtn.type = 'button';
      toggleBtn.className = 'pd-etch-btn pd-etch-toggle';
      toggleBtn.textContent = 'Toggle: Off';
      toggleBtn.addEventListener('click', () => {
        this.toggleOn = !this.toggleOn;
        toggleBtn.classList.toggle('is-on', this.toggleOn);
        toggleBtn.textContent = this.toggleOn ? 'Toggle: On' : 'Toggle: Off';
      });
      hud.appendChild(toggleBtn);

      const resetLookBtn = document.createElement('button');
      resetLookBtn.type = 'button';
      resetLookBtn.className = 'pd-etch-btn';
      resetLookBtn.textContent = 'Reset Look';
      resetLookBtn.addEventListener('click', () => {
        this.desiredTarget.copy(this._initTarget);
      });
      hud.appendChild(resetLookBtn);

      const resetCamBtn = document.createElement('button');
      resetCamBtn.type = 'button';
      resetCamBtn.className = 'pd-etch-btn';
      resetCamBtn.textContent = 'Reset Cam';
      resetCamBtn.addEventListener('click', () => {
        // Normalize current yaw so reset takes the shortest angular path
        const twoPi = Math.PI * 2;
        const delta = ((((this.yaw - this._initYaw + Math.PI) % twoPi) + twoPi) % twoPi) - Math.PI;
        this.yaw = this._initYaw + delta;
        this.desiredTarget.copy(this._initTarget);
        this.desiredRadius = this._initRadius;
        this.desiredYaw = this._initYaw;
        this.desiredPitch = this._initPitch;
      });
      hud.appendChild(resetCamBtn);

      this.infoEl = document.createElement('pre');
      this.infoEl.className = 'pd-etch-info';
      hud.appendChild(this.infoEl);

      ctx.el.appendChild(hud);
    }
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
      this.desiredRadius = clampOrbit(
        this.desiredRadius * Math.exp(touch.wheelY * 0.0012),
        MIN_RADIUS,
        MAX_RADIUS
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
          this.desiredPitch = clampOrbit(
            this.desiredPitch + f.dy * orbitSpeed,
            -MAX_PITCH,
            MAX_PITCH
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
          this.desiredRadius = clampOrbit(
            this.desiredRadius * (this._prevPinchDist / dist),
            MIN_RADIUS,
            MAX_RADIUS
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

  _drawEmbedPreview(dt) {
    const g = this.q.ctx;
    if (!g) return;
    const w = this.q.logicalWidth;
    const h = this.q.logicalHeight;
    this._embedAngle += dt * (Math.PI / 2);

    g.fillStyle = '#132347';
    g.fillRect(0, 0, w, h);

    // Simple light-gray perspective ground trapezoid + grid lines
    const cx = w * 0.5;
    const gyTop = h * 0.54;
    const gyBot = h * 0.84;
    const hwTop = w * 0.28;
    const hwBot = w * 0.42;

    g.fillStyle = '#d4d4d8';
    g.beginPath();
    g.moveTo(cx - hwTop, gyTop);
    g.lineTo(cx + hwTop, gyTop);
    g.lineTo(cx + hwBot, gyBot);
    g.lineTo(cx - hwBot, gyBot);
    g.closePath();
    g.fill();

    g.strokeStyle = '#6b7280';
    g.lineWidth = 3;
    g.beginPath();
    for (let i = 0; i <= 4; i += 1) {
      const f = i / 4;
      g.moveTo(cx - hwTop + f * hwTop * 2, gyTop);
      g.lineTo(cx - hwBot + f * hwBot * 2, gyBot);
      const y = gyTop + f * (gyBot - gyTop);
      const hw = hwTop + f * (hwBot - hwTop);
      g.moveTo(cx - hw, y);
      g.lineTo(cx + hw, y);
    }
    g.stroke();

    // Rotating white cube silhouette above the grid
    const s = w * 0.14;
    const cy = h * 0.4;
    const a = this._embedAngle;
    const corners = [
      [-1, -1],
      [1, -1],
      [1, 1],
      [-1, 1],
    ].map(([ux, uz]) => ({
      x: cx + (ux * Math.cos(a) - uz * Math.sin(a)) * s,
      z: ux * Math.sin(a) + uz * Math.cos(a),
    }));

    const topOff = -s * 0.85;
    const botOff = s * 0.85;
    const tilt = s * 0.24;

    // Draw visible side faces sorted back-to-front
    const faces = [];
    for (let i = 0; i < 4; i += 1) {
      const c0 = corners[i];
      const c1 = corners[(i + 1) % 4];
      const avgZ = (c0.z + c1.z) * 0.5;
      if (avgZ < -0.05) continue;
      const shade = Math.round(210 + Math.max(0, Math.min(1, (c1.x - c0.x) / (2 * s) * 0.5 + 0.5)) * 45);
      faces.push({ c0, c1, avgZ, shade });
    }
    faces.sort((p, q) => p.avgZ - q.avgZ);

    for (const f of faces) {
      g.fillStyle = `rgb(${f.shade}, ${f.shade}, ${Math.min(255, f.shade + 6)})`;
      g.beginPath();
      g.moveTo(f.c0.x, cy + topOff + f.c0.z * tilt);
      g.lineTo(f.c1.x, cy + topOff + f.c1.z * tilt);
      g.lineTo(f.c1.x, cy + botOff + f.c1.z * tilt);
      g.lineTo(f.c0.x, cy + botOff + f.c0.z * tilt);
      g.closePath();
      g.fill();
    }

    // Top face
    g.fillStyle = '#ffffff';
    g.beginPath();
    for (let i = 0; i < 4; i += 1) {
      const c = corners[i];
      const px = c.x;
      const py = cy + topOff + c.z * tilt;
      if (i === 0) g.moveTo(px, py);
      else g.lineTo(px, py);
    }
    g.closePath();
    g.fill();
  }

  draw(dt) {
    const touch = this.q.frame();
    if (this._isEmbed) {
      this._drawEmbedPreview(dt);
      return;
    }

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
        this.camera.fov = verticalFovForMajorAxis(MAJOR_FOV_DEG, aspect);
        this.camera.updateProjectionMatrix();
      }

      if (this.ctx.pulsar.mode === 'app') {
        this._updateManualCamera(touch, dt);
      }

      // Positive Y-axis spin: 1 full turn (2*PI) every 4 seconds
      this.cube.rotation.y += dt * (Math.PI / 2);

      this.renderer.render(this.scene, this.camera);

      if (this.infoEl) {
        const p = this.camera.position;
        const t = this.lookAtTarget;
        this.infoEl.textContent =
          `${APP_VERSION} - ${formatTimeAgo(APP_BUILD_TIME)}\n` +
          `pos:  ${p.x.toFixed(1)}, ${p.y.toFixed(1)}, ${p.z.toFixed(1)}\n` +
          `look: ${t.x.toFixed(1)}, ${t.y.toFixed(1)}, ${t.z.toFixed(1)}`;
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
    if (this.geometry) {
      this.geometry.dispose();
      this.geometry = null;
    }
    if (this.material) {
      this.material.dispose();
      this.material = null;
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
