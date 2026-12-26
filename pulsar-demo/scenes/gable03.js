// ============================================================================
// Generation 03 — Gable Showcase Scene (Powered by redshift/kit/minifig)
// ============================================================================
import * as THREE from "../../vendor/three/three.module.min.js";
import {
  MINIFIG_CAST_BASE,
  createMinifig,
  createMinifigMaterial,
  createMinifigSkeleton,
  minifigBuildBustGeo,
  minifigBuildMorphHeadGeo,
} from "../../redshift/kit/minifig/index.js";

export const GABLE_FIGURES_03 = MINIFIG_CAST_BASE;

// --- 20 Gen-03 Sample Heads + Décolletage Busts + Morph-Target Mouth Animations ---
// mouthPoses: indices into MINIFIG_MOUTH_POSES (0:closed, 1:gapped, 2:smile, 3:shout, 4:Clash snarl)
// Single element = static pose; 2-3 elements = hold (holdDur ~0.85..1.35s) -> 0.25s morph -> hold cycle!

export const GABLE_HEADS_03 = [
  // Row 1 (0..9, z = +1.5): Red -> Indigo
  { name: '00 Red — Wide Hero',        color: '#ef4444', bodyBuild: 'male',   mouthPoses: [0, 2, 4], holdDur: 1.10, height: 0.44, rx: 0.235, rz: 0.218, p: 2.3, botScale: 1.02, topScale: 0.82, chinTaper: 0.12, browShelf: 0.030, noseStyle: 'cute',      eyeStyle: 'carved', irisColor: '#0284c7', brows: 'tapered', browColor: '#7f1d1d' },
  { name: '01 Orange — Ernie Grin',    color: '#f97316', bodyBuild: 'slim',   mouthPoses: [1, 2, 3], holdDur: 0.95, height: 0.40, rx: 0.246, rz: 0.220, p: 2.0, botScale: 1.04, topScale: 0.86, chinTaper: 0.10, browShelf: 0.024, noseStyle: 'broad',     eyeStyle: 'bead',   carvedEyes: false,    brows: 'tapered', browColor: '#7c2d12' },
  { name: '02 Yellow — Tall Bert',     color: '#eab308', bodyBuild: 'male',   mouthPoses: [0, 1],    holdDur: 1.35, height: 0.50, rx: 0.194, rz: 0.192, p: 2.2, botScale: 0.96, topScale: 0.84, chinTaper: 0.02, browShelf: 0.034, noseStyle: 'prominent', eyeStyle: 'carved', irisColor: '#713f12', lipStyle: 'sculpted', brows: 'bushy', browColor: '#422006', browOpts: { tilt: -0.08, innerH: 0.020 } },
  { name: '03 Lime — Slim Grin',       color: '#84cc16', bodyBuild: 'female', bustScale: 0.72, mouthPoses: [0, 2], holdDur: 1.05, height: 0.43, rx: 0.212, rz: 0.204, p: 2.0, botScale: 0.90, topScale: 0.82, chinTaper: -0.04, browShelf: 0.024, noseStyle: 'slim', eyeStyle: 'bead', carvedEyes: false, brows: 'tapered', browColor: '#365314' },
  { name: '04 Green — Dr Bunsen',      color: '#22c55e', bodyBuild: 'slim',   mouthPoses: [1],       holdDur: 1.00, height: 0.44, rx: 0.224, rz: 0.216, p: 1.9, botScale: 0.96, topScale: 0.92, chinTaper: 0.00, browShelf: 0.018, nose: 'none',            eyeStyle: 'glassesOnly', carvedEyes: false, glassesColor: '#14532d', brows: null },
  { name: '05 Teal — Flat-Top Guard',  color: '#14b8a6', bodyBuild: 'male',   mouthPoses: [0, 4],    holdDur: 1.25, height: 0.44, rx: 0.228, rz: 0.212, p: 2.9, flatTop: 0.72, botScale: 1.04, topScale: 0.90, chinTaper: 0.16, browShelf: 0.034, noseStyle: 'broad', eyeStyle: 'carved', irisColor: '#0f766e', lashes: false, brows: 'bushy', browColor: '#134e4a', browOpts: { tilt: -0.12 } },
  { name: '06 Cyan — Button Cute',     color: '#06b6d4', bodyBuild: 'female', bustScale: 0.95, mouthPoses: [0, 1, 2], holdDur: 0.90, height: 0.42, rx: 0.232, rz: 0.214, p: 2.0, botScale: 0.94, topScale: 0.80, chinTaper: 0.06, browShelf: 0.024, noseStyle: 'button', eyeStyle: 'carved', irisColor: '#0369a1', lipStyle: 'painted', lipColor: '#0e7490', brows: 'tapered', browColor: '#164e63' },
  { name: '07 Sky — Friendly Bead',    color: '#38bdf8', bodyBuild: 'slim',   mouthPoses: [2],       holdDur: 1.00, height: 0.43, rx: 0.224, rz: 0.210, p: 2.1, botScale: 0.98, topScale: 0.82, chinTaper: 0.08, browShelf: 0.026, noseStyle: 'cute',      eyeStyle: 'bead',   carvedEyes: false,    brows: 'tapered', browColor: '#0c4a6e' },
  { name: '08 Blue — Roman Brow',      color: '#3b82f6', bodyBuild: 'male',   mouthPoses: [0, 3, 4], holdDur: 1.15, height: 0.46, rx: 0.218, rz: 0.212, p: 2.4, botScale: 1.02, topScale: 0.84, chinTaper: 0.12, browShelf: 0.036, noseStyle: 'prominent', eyeStyle: 'carved', irisColor: '#1e3a8a', lashes: false, brows: 'bushy', browColor: '#172554' },
  { name: '09 Indigo — Square Jaw',    color: '#6366f1', bodyBuild: 'male',   mouthPoses: [0, 3],    holdDur: 1.00, height: 0.44, rx: 0.230, rz: 0.214, p: 3.1, flatTop: 0.65, botScale: 1.06, topScale: 0.90, chinTaper: 0.16, browShelf: 0.032, noseStyle: 'broad', eyeStyle: 'bead', carvedEyes: false, brows: 'bushy', browColor: '#312e81' },
  // Row 2 (10..19, z = +2.5): Purple -> Coral
  { name: '10 Purple — Wise Mage',     color: '#a855f7', bodyBuild: 'slim',   mouthPoses: [0, 1, 3], holdDur: 1.30, height: 0.46, rx: 0.216, rz: 0.208, p: 2.2, botScale: 0.94, topScale: 0.84, chinTaper: 0.04, browShelf: 0.032, noseStyle: 'prominent', eyeStyle: 'carved', irisColor: '#f59e0b', lashes: false, beard: true, beardColor: '#e2e8f0', brows: 'bushy', browColor: '#e2e8f0' },
  { name: '11 Magenta — Archer Pop',   color: '#d946ef', bodyBuild: 'female', bustScale: 1.05, mouthPoses: [0, 2, 3], holdDur: 0.95, height: 0.43, rx: 0.236, rz: 0.216, p: 2.0, botScale: 0.96, topScale: 0.78, chinTaper: 0.08, browShelf: 0.026, noseStyle: 'cute', eyeStyle: 'carved', irisColor: '#a21caf', lipStyle: 'painted', lipColor: '#86198f', brows: 'tapered', browColor: '#701a75' },
  { name: '12 Pink — Soft Cheek',      color: '#ec4899', bodyBuild: 'female', bustScale: 0.88, mouthPoses: [1, 2], holdDur: 1.20, height: 0.42, rx: 0.238, rz: 0.218, p: 1.9, botScale: 0.98, topScale: 0.80, chinTaper: 0.06, browShelf: 0.022, noseStyle: 'button', eyeStyle: 'bead', carvedEyes: false, lipStyle: 'painted', lipColor: '#9d174d', brows: 'tapered', browColor: '#831843' },
  { name: '13 Rose — Glasses Scholar', color: '#f43f5e', bodyBuild: 'female', bustScale: 0.55, mouthPoses: [0], holdDur: 1.00, height: 0.44, rx: 0.218, rz: 0.208, p: 2.1, botScale: 0.94, topScale: 0.82, chinTaper: 0.04, browShelf: 0.024, noseStyle: 'slim', eyeStyle: 'carved', irisColor: '#881337', glasses: true, glassesColor: '#4c0519', lipStyle: 'painted', lipColor: '#9f1239', brows: 'tapered', browColor: '#4c0519' },
  { name: '14 Brown — Stoic Brute',    color: '#92400e', bodyBuild: 'male',   mouthPoses: [0, 4],    holdDur: 1.10, height: 0.45, rx: 0.242, rz: 0.220, p: 3.2, flatTop: 0.76, botScale: 1.08, topScale: 0.92, chinTaper: 0.18, browShelf: 0.038, noseStyle: 'broad', eyeStyle: 'carved', irisColor: '#451a03', lashes: false, lipStyle: 'sculpted', brows: 'bushy', browColor: '#451a03', browOpts: { tilt: -0.14 } },
  { name: '15 Tan — Cheerful Scout',   color: '#d6b37c', bodyBuild: 'female', bustScale: 0.80, mouthPoses: [0, 2], holdDur: 0.85, height: 0.43, rx: 0.226, rz: 0.212, p: 2.1, botScale: 0.98, topScale: 0.82, chinTaper: 0.08, browShelf: 0.026, noseStyle: 'cute', eyeStyle: 'bead', carvedEyes: false, brows: 'tapered', browColor: '#78350f' },
  { name: '16 Gold — Royal Captain',   color: '#f59e0b', bodyBuild: 'male',   mouthPoses: [3, 4],    holdDur: 0.90, height: 0.45, rx: 0.228, rz: 0.214, p: 2.5, flatTop: 0.55, botScale: 1.02, topScale: 0.86, chinTaper: 0.12, browShelf: 0.032, noseStyle: 'prominent', eyeStyle: 'carved', irisColor: '#0284c7', lashes: false, brows: 'bushy', browColor: '#78350f' },
  { name: '17 Silver — Minimalist',    color: '#94a3b8', bodyBuild: 'slim',   mouthPoses: [0],       holdDur: 1.00, height: 0.44, rx: 0.220, rz: 0.210, p: 2.2, botScale: 0.96, topScale: 0.84, chinTaper: 0.06, browShelf: 0.026, noseStyle: 'slim',      eyeStyle: 'bead',   carvedEyes: false,    brows: 'tapered', browColor: '#334155' },
  { name: '18 Slate — Toon Eyed',      color: '#64748b', bodyBuild: 'slim',   mouthPoses: [1, 3, 2], holdDur: 1.05, height: 0.44, rx: 0.232, rz: 0.214, p: 2.3, botScale: 1.00, topScale: 0.84, chinTaper: 0.10, browShelf: 0.028, noseStyle: 'broad',     eyeStyle: 'toon',   carvedEyes: false,    brows: 'bushy', browColor: '#1e293b' },
  { name: '19 Coral — Big Smile',      color: '#fb7185', bodyBuild: 'female', bustScale: 1.00, mouthPoses: [0, 2, 4], holdDur: 1.00, height: 0.43, rx: 0.236, rz: 0.218, p: 2.0, botScale: 0.98, topScale: 0.78, chinTaper: 0.08, browShelf: 0.026, noseStyle: 'cute', eyeStyle: 'carved', irisColor: '#0284c7', lipStyle: 'painted', lipColor: '#be123c', brows: 'tapered', browColor: '#881337' },
];

export class GableGen03 {
  constructor(scene, disposables, shadowGeo, shadowMat, zPos = 0.5) {
    this.figures = [];
    this.heads = [];
    this.bustMeshes = [];

    const sharedMat = createMinifigMaterial(disposables);

    for (const spec of GABLE_FIGURES_03) {
      const fig = createMinifig(spec, sharedMat, disposables);
      const shadow = new THREE.Mesh(shadowGeo, shadowMat);
      shadow.rotation.x = -Math.PI / 2;
      shadow.scale.set(1.05, 0.82, 1.0);
      shadow.position.set(0, 0.005, 0.03);
      fig.root.add(shadow);

      fig.root.position.set(spec.x, 0, zPos);
      scene.add(fig.root);
      this.figures.push(fig);
    }

    // 6th figure on the Gen-03 row: Cyan wireframe skeleton driven by the exact same rig!
    const skel = createMinifigSkeleton(disposables);
    const sShadow = new THREE.Mesh(shadowGeo, shadowMat);
    sShadow.rotation.x = -Math.PI / 2;
    sShadow.scale.set(0.95, 0.75, 1.0);
    sShadow.position.set(0, 0.005, 0.03);
    skel.root.add(sShadow);

    skel.root.position.set(2.25, 0, zPos);
    scene.add(skel.root);
    this.figures.push(skel);

    // 20 Gen-03 Sample Heads + Décolletage Busts + Morph-Target Mouth Animations on z = +1.5 & +2.5
    for (let i = 0; i < GABLE_HEADS_03.length; i++) {
      const hSpec = GABLE_HEADS_03[i];
      const row = Math.floor(i / 10);
      const col = i % 10;
      const hx = -2.475 + col * 0.55;
      const hz = zPos + 1.0 + row * 1.0;

      const root = new THREE.Group();
      root.position.set(hx, 0.36, hz);
      scene.add(root);

      const poses = hSpec.mouthPoses || [0];
      const { geo: headGeo } = minifigBuildMorphHeadGeo(
        {
          jawFwd: 0.022, chinDrop: 0.022, chinFwd: 0.026, chinTipFwd: 0.022, chinPoint: 0.010, cheekBone: 0.024,
          nasionIndent: 0.014, socketDepth: 0.030, blushAmt: 0.12,
          eyeRow: 8, mouthRow: 5, mouthStrips: 3,
          eyeTopArch: 0.028, eyeBotDrop: 0.015, eyeDepth: 0.048,
          ...hSpec,
        },
        hSpec.color,
        null,
        hSpec.browColor || '#1f2937',
        poses
      );
      disposables.geometries.push(headGeo);
      const headMesh = new THREE.Mesh(headGeo, sharedMat);
      headMesh.position.set(0, 0.32, 0);
      root.add(headMesh);

      const isMale = hSpec.bodyBuild === 'male';
      const isFem = hSpec.bodyBuild === 'female';
      const bustGeo = minifigBuildBustGeo(
        0.0, 0.29,
        isFem ? 0.126 : 0.136,
        isFem ? 0.78 : 0.88,
        isMale ? 0.190 : (isFem ? 0.166 : 0.172),
        isMale ? 0.98 : 0.88,
        hSpec.color,
        {
          bodyBuild: hSpec.bodyBuild || 'slim',
          neckR: isMale ? 0.066 : (isFem ? 0.050 : 0.056),
          bustScale: hSpec.bustScale !== undefined ? hSpec.bustScale : 1.0,
        }
      );
      disposables.geometries.push(bustGeo);
      const bustMesh = new THREE.Mesh(bustGeo, sharedMat);
      root.add(bustMesh);
      this.bustMeshes.push(bustMesh);

      this.heads.push({
        root,
        headMesh,
        baseY: 0.36,
        phase: i * 0.47,
        poseCount: poses.length,
        holdDur: hSpec.holdDur || 1.05,
        morphDur: 0.25,
      });
    }
  }

  setBustsVisible(visible) {
    for (const m of this.bustMeshes) m.visible = visible;
  }

  update(t) {
    for (const f of this.figures) {
      f.update(t);
    }

    for (const h of this.heads) {
      h.root.position.y = h.baseY + Math.sin(t * 1.4 + h.phase) * 0.014;
      h.root.rotation.y = Math.sin(t * 0.65 + h.phase) * 0.14;

      if (h.poseCount > 1 && h.headMesh.morphTargetInfluences) {
        const inf = h.headMesh.morphTargetInfluences;
        for (let k = 0; k < inf.length; k++) inf[k] = 0;
        const stepDur = h.holdDur + h.morphDur;
        const cycleDur = stepDur * h.poseCount;
        const localT = (t + h.phase * 0.7) % cycleDur;
        const seg = Math.floor(localT / stepDur);
        const segT = localT - seg * stepDur;
        const nextSeg = (seg + 1) % h.poseCount;

        let blend = 0;
        if (segT > h.holdDur) {
          const u = Math.min(1, (segT - h.holdDur) / h.morphDur);
          blend = u * u * (3 - 2 * u);
        }
        if (seg > 0) inf[seg - 1] += 1 - blend;
        if (nextSeg > 0) inf[nextSeg - 1] += blend;
      }
    }
  }
}
