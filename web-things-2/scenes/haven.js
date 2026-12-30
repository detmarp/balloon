// ============================================================================
// Haven — 16x16 World Prop Workshop Scene (Flora, Rocks, Trees, Buildings)
// ============================================================================
import * as THREE from '../../vendor/three/three.module.min.js';
import { Redshift } from '../../redshift/index.js';
import {
  MINIFIG_CAST_BASE,
  createMinifig,
  createMinifigMaterial,
} from '../../redshift/kit/minifig/index.js';
import { worldBuildPropGeo } from '../../redshift/kit/world/index.js';
import { APP_VERSION, APP_BUILD_TIME } from '../version.js';

export class HavenScene {
  constructor(ctx) {
    this.ctx = ctx;
    this.rs = new Redshift(ctx, {
      version: APP_VERSION,
      buildTime: APP_BUILD_TIME,
      background: '#523c0c', // dark goldenrod
      cameraPos: [0, 26, 30],
      cameraTarget: [0, 0.8, -1.0],
      groundSize: 28,
      embedText: '3D world props',
    });

    if (this.rs.isEmbed) return;

    this._disposables = { geometries: [], materials: [] };
    this._animTime = 0;
    this._sentinels = [];

    // ONE shared flat-shaded vertex-color material across all sentinels & world props!
    const sharedMat = createMinifigMaterial(this._disposables);
    const shadowGeo = new THREE.CircleGeometry(0.36, 16);
    const shadowMat = new THREE.MeshBasicMaterial({
      color: 0x1a1204,
      transparent: true,
      opacity: 0.34,
      depthWrite: false,
    });
    this._disposables.geometries.push(shadowGeo);
    this._disposables.materials.push(shadowMat);

    // 4 Gable minifig sentinels centered on the outside corner squares (±7.5, ±7.5), facing origin
    const cornerSpecs = [
      { x: -7.5, z: -7.5, spec: MINIFIG_CAST_BASE[0] }, // NW — Blonde Woman
      { x:  7.5, z: -7.5, spec: MINIFIG_CAST_BASE[1] }, // NE — African Man
      { x: -7.5, z:  7.5, spec: MINIFIG_CAST_BASE[2] }, // SW — Asian Female Scientist
      { x:  7.5, z:  7.5, spec: MINIFIG_CAST_BASE[4] }, // SE — Rugged Ranger
    ];

    for (const c of cornerSpecs) {
      const fig = createMinifig(c.spec, sharedMat, this._disposables);
      const shadow = new THREE.Mesh(shadowGeo, shadowMat);
      shadow.rotation.x = -Math.PI / 2;
      shadow.scale.set(1.05, 0.82, 1.0);
      shadow.position.set(0, 0.006, 0.03);
      fig.root.add(shadow);

      fig.root.position.set(c.x, 0, c.z);
      fig.root.rotation.y = Math.atan2(-c.x, -c.z);
      this.rs.scene.add(fig.root);
      this._sentinels.push(fig);
    }

    // Showcase layout on the 16x16 grid (odd footprints on .5 centers, 2x2 footprints on integer centers)
    const props = [
      // Row 1 (z = +5.5): Ground Cover (6 variations)
      { type: 'tallGrass', x: -5.5, z: 5.5 },
      { type: 'flowers',   x: -3.5, z: 5.5 },
      { type: 'mushroom',  x: -1.5, z: 5.5 },
      { type: 'flatTurf',  x:  0.5, z: 5.5 },
      { type: 'marsh',     x:  2.5, z: 5.5 },
      { type: 'fern',      x:  4.5, z: 5.5 },

      // Row 2 (z = +3.5): Pebbles, Rocks & Fallen Log (5 variations)
      { type: 'pebbles',     x: -4.5, z: 3.5 },
      { type: 'littleRock',  x: -2.5, z: 3.5 },
      { type: 'rockCluster', x: -0.5, z: 3.5 },
      { type: 'flatStone',   x:  1.5, z: 3.5 },
      { type: 'fallenLog',   x:  3.5, z: 3.5 },

      // Row 3 (z = +0.5): Chunky Clash Trees + Biome Palettes (7 variations)
      { type: 'pine',    x: -5.5, z: 0.5, opts: { biome: 'summer' } },
      { type: 'oak',     x: -3.5, z: 0.5, opts: { biome: 'summer' } },
      { type: 'oak',     x: -1.5, z: 0.5, opts: { biome: 'spring' } },
      { type: 'oak',     x:  0.5, z: 0.5, opts: { biome: 'autumn' } },
      { type: 'pine',    x:  2.5, z: 0.5, opts: { biome: 'snow' } },
      { type: 'cypress', x:  4.5, z: 0.5, opts: { biome: 'summer' } },
      { type: 'stump',   x:  6.5, z: 0.5, opts: { biome: 'summer' } },

      // Row 4 (z = -2.5 / -3.0): Small Structures (1x1 shed + two 2x2 village houses)
      { type: 'shed',          x: -4.5, z: -2.5 },
      { type: 'villageHouseA', x: -1.0, z: -3.0 },
      { type: 'villageHouseB', x:  2.0, z: -3.0 },

      // Row 5 (z = -5.5): Large 3x3 Structures (Hall, Nice House, Lab)
      { type: 'hall',      x: -4.5, z: -5.5 },
      { type: 'niceHouse', x: -0.5, z: -5.5 },
      { type: 'lab',       x:  3.5, z: -5.5 },

      // Row 6 (z = +8.5): Landmarks & Space Props (separate models for inspection)
      { type: 'goldenGateHigh',  x: -5.5, z: 8.5 },
      { type: 'goldenGateLow',   x: -0.5, z: 8.5 },
      { type: 'retroRocketHigh', x:  3.0, z: 8.5 },
      { type: 'retroRocketLow',  x:  4.8, z: 8.5 },
      { type: 'lunarLander',     x:  6.8, z: 8.5 },
      { type: 'marsRover',       x:  8.8, z: 8.5 },

      // Row 7 (z = -8.8): World Landmarks (Part 1)
      { type: 'statueOfLiberty', x: -8.5, z: -8.8 },
      { type: 'christRedeemer',  x: -6.0, z: -8.8 },
      { type: 'bigBen',          x: -3.5, z: -8.8 },
      { type: 'pyramids',        x: -1.0, z: -8.8 },
      { type: 'colosseum',       x:  1.6, z: -8.8 },
      { type: 'greatWall',       x:  4.8, z: -8.8 },
      { type: 'sydneyOpera',     x:  8.2, z: -8.8 },

      // Row 8 (z = -11.8): World Landmarks (Part 2)
      { type: 'eiffelTower',     x: -8.2, z: -11.8 },
      { type: 'tajMahal',        x: -5.6, z: -11.8 },
      { type: 'toriiGate',       x: -2.9, z: -11.8 },
      { type: 'stonehenge',      x: -0.3, z: -11.8 },
      { type: 'parthenon',       x:  2.4, z: -11.8 },
      { type: 'machuPicchu',     x:  5.0, z: -11.8 },
      { type: 'burjKhalifa',      x:  7.4, z: -11.8 },
      { type: 'empireState',      x:  9.5, z: -11.8 },
      { type: 'mountEverest',     x: -11.0, z: -10.3 },
      { type: 'mountKilimanjaro', x:  11.2, z: -10.3 },
    ];

    this._propCount = props.length;
    for (const item of props) {
      const geo = worldBuildPropGeo(item.type, item.opts);
      this._disposables.geometries.push(geo);
      const mesh = new THREE.Mesh(geo, sharedMat);
      mesh.position.set(item.x, 0, item.z);
      this.rs.scene.add(mesh);
      this.rs.addLodObject(mesh);
    }
  }

  draw(dt) {
    this.rs.frame(dt, {
      onUpdate: (delta) => {
        this._animTime += delta;
        for (const fig of this._sentinels) {
          fig.update(this._animTime);
        }
      },
      infoLines: ['Haven · 16×16', `${this._propCount} props · 4 sentinels`],
    });
  }

  destroy() {
    if (this._disposables) {
      for (const m of this._disposables.materials) m.dispose();
      for (const g of this._disposables.geometries) g.dispose();
      this._disposables = null;
    }
    this._sentinels = [];
    if (this.rs) {
      this.rs.destroy();
      this.rs = null;
    }
  }
}
