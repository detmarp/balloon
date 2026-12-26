import * as THREE from '../../vendor/three/three.module.min.js';
import { Redshift } from '../../redshift/index.js';
import { APP_VERSION, APP_BUILD_TIME } from '../version.js';
import { GableGen00 } from './gable00.js';
import { GableGen01 } from './gable01.js';
import { GableGen02 } from './gable02.js';
import { GableGen03 } from './gable03.js';

// Soft radial-gradient oval contact shadow texture (reused across all figure/shoe roots).
function gableCreateShadowBlobTexture() {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const g = canvas.getContext('2d');
  const cx = size * 0.5;
  const grad = g.createRadialGradient(cx, cx, size * 0.06, cx, cx, size * 0.48);
  grad.addColorStop(0.0, 'rgba(12, 6, 4, 0.42)');
  grad.addColorStop(0.45, 'rgba(12, 6, 4, 0.24)');
  grad.addColorStop(0.8, 'rgba(12, 6, 4, 0.06)');
  grad.addColorStop(1.0, 'rgba(12, 6, 4, 0.0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

export class GableScene {
  constructor(ctx) {
    this.ctx = ctx;
    this.rs = new Redshift(ctx, {
      version: APP_VERSION,
      buildTime: APP_BUILD_TIME,
      background: '#5c280e',
      cameraPos: [0, 2.3, 5.2],
      cameraTarget: [0, 0.95, 0.2],
      groundSize: 10,
      embedText: '3D minifigures',
    });

    if (this.rs.isEmbed) return;

    this._disposables = { geometries: [], materials: [], textures: [] };
    this._animTime = 0;

    // Shared soft oval contact shadow blob
    const shadowTex = gableCreateShadowBlobTexture();
    const shadowGeo = new THREE.CircleGeometry(0.46, 24);
    const shadowMat = new THREE.MeshBasicMaterial({
      map: shadowTex,
      transparent: true,
      depthWrite: false,
    });
    this._disposables.textures.push(shadowTex);
    this._disposables.geometries.push(shadowGeo);
    this._disposables.materials.push(shadowMat);

    // Museum layout:
    //   z = -3.5 : Gen 00 (original 4 Playmobil-style minifigures)
    //   z = -2.5 : Gen 01 back row (shoes #1-#10 + heads/busts #1-#10)
    //   z = -1.5 : Gen 01 front row (shoes #11-#20 + heads/busts #11-#20)
    //   z = -0.5 : Gen 02 (locked first full-body toolkit pass + cyan skeleton)
    //   z = +0.5 : Gen 03 (active front-row workbench)
    this._gen00 = new GableGen00(this.rs.scene, this._disposables, shadowGeo, shadowMat, -3.5);
    this._gen01 = new GableGen01(this.rs.scene, this._disposables, shadowGeo, shadowMat, [-2.5, -1.5]);
    this._gen02 = new GableGen02(this.rs.scene, this._disposables, shadowGeo, shadowMat, -0.5);
    this._gen03 = new GableGen03(this.rs.scene, this._disposables, shadowGeo, shadowMat, 0.5);

    this.animOn = true;
    const animBtn = document.createElement('button');
    animBtn.type = 'button';
    animBtn.className = 'pd-etch-btn pd-etch-toggle is-on';
    animBtn.textContent = 'Anim: On';
    animBtn.addEventListener('click', () => {
      this.animOn = !this.animOn;
      animBtn.classList.toggle('is-on', this.animOn);
      animBtn.textContent = this.animOn ? 'Anim: On' : 'Anim: Off';
    });
    this.rs.addControl(animBtn);

    this.bustsOn = true;
    const bustBtn = document.createElement('button');
    bustBtn.type = 'button';
    bustBtn.className = 'pd-etch-btn pd-etch-toggle is-on';
    bustBtn.textContent = 'Busts: On';
    bustBtn.addEventListener('click', () => {
      this.bustsOn = !this.bustsOn;
      bustBtn.classList.toggle('is-on', this.bustsOn);
      bustBtn.textContent = this.bustsOn ? 'Busts: On' : 'Busts: Off';
      this._gen01.setBustsVisible(this.bustsOn);
      this._gen03.setBustsVisible(this.bustsOn);
    });
    this.rs.addControl(bustBtn);
  }

  draw(dt) {
    this.rs.frame(dt, {
      onUpdate: (delta) => {
        if (!this.animOn) return;
        this._animTime += delta;
        this._gen00.update(this._animTime);
        this._gen02.update(this._animTime);
        this._gen03.update(this._animTime);
      },
    });
  }

  destroy() {
    if (this._disposables) {
      for (const tex of this._disposables.textures) tex.dispose();
      for (const mat of this._disposables.materials) mat.dispose();
      for (const geo of this._disposables.geometries) geo.dispose();
      this._disposables = null;
    }
    this._gen00 = null;
    this._gen01 = null;
    this._gen02 = null;
    this._gen03 = null;
    if (this.rs) {
      this.rs.destroy();
      this.rs = null;
    }
  }
}
