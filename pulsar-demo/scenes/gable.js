import * as THREE from '../../vendor/three/three.module.min.js';
import { Redshift } from '../../redshift/index.js';
import { APP_VERSION, APP_BUILD_TIME } from '../version.js';

export class GableScene {
  constructor(ctx) {
    this.ctx = ctx;
    this.rs = new Redshift(ctx, {
      version: APP_VERSION,
      buildTime: APP_BUILD_TIME,
      background: '#5c280e',
      cameraTarget: [0, 1, 0],
      embedText: '3D gable · orbit cam',
    });

    if (this.rs.isEmbed) return;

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
    this.rs.scene.add(this.cube);

    this.toggleOn = false;
    const toggleBtn = document.createElement('button');
    toggleBtn.type = 'button';
    toggleBtn.className = 'pd-etch-btn pd-etch-toggle';
    toggleBtn.textContent = 'Toggle: Off';
    toggleBtn.addEventListener('click', () => {
      this.toggleOn = !this.toggleOn;
      toggleBtn.classList.toggle('is-on', this.toggleOn);
      toggleBtn.textContent = this.toggleOn ? 'Toggle: On' : 'Toggle: Off';
    });
    this.rs.addControl(toggleBtn);
  }

  draw(dt) {
    this.rs.frame(dt, {
      onUpdate: (delta) => {
        // Positive Y-axis spin: 1 full turn (2*PI) every 4 seconds
        this.cube.rotation.y += delta * (Math.PI / 2);
      },
    });
  }

  destroy() {
    if (this.geometry) {
      this.geometry.dispose();
      this.geometry = null;
    }
    if (this.material) {
      this.material.dispose();
      this.material = null;
    }
    if (this.rs) {
      this.rs.destroy();
      this.rs = null;
    }
  }
}
