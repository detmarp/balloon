// ============================================================================
// Redshift Minifig Kit — Stable Public Facade (Current Generation: Gen 03)
// ============================================================================
// Any scene (Gable, Facet, future worlds) imports from here so future Gen-04+
// upgrades happen transparently behind the same API.
import * as THREE from '../../../vendor/three/three.module.min.js';
import {
  gableCreateFigure03,
  gableCreateSkeletonWireframe03,
  gableBuildDecolletageTorsoGeo03,
  gableBuildMorphHeadGeo03,
  GABLE_MOUTH_POSES_03,
} from './body.js';
export {
  MINIFIG_CAST_BASE,
  minifigGenerateSpec,
  minifigGetCast,
} from './presets.js';
export { MINIFIG_SHOES, minifigCreateShoe } from './parts.js';

export const MINIFIG_MOUTH_POSES = GABLE_MOUTH_POSES_03;

export function createMinifigMaterial(disposables) {
  const mat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    vertexColors: true,
    flatShading: true,
    roughness: 0.68,
    metalness: 0.02,
  });
  if (disposables && disposables.materials) disposables.materials.push(mat);
  return mat;
}

export function minifigUpdateIdle(fig, t) {
  const p = t + fig.phase;
  const r = fig.rig;
  r.pelvis.position.y = r.p.hipY + Math.sin(p * 2.1) * 0.010;
  r.spine.rotation.x = Math.sin(p * 2.1) * 0.025;
  r.head.rotation.y = Math.sin(p * 0.85) * 0.16;
  r.head.rotation.x = Math.sin(p * 1.35) * 0.04;
  r.shoulderL.rotation.x = Math.sin(p * 1.7) * 0.07;
  r.elbowL.rotation.x = -0.14 + Math.sin(p * 1.7 - 0.5) * 0.05;
  if (fig.hasProp) {
    r.shoulderR.rotation.x = -0.25 + Math.sin(p * 2.1) * 0.04;
    r.elbowR.rotation.x = -0.62 + Math.sin(p * 2.1) * 0.04;
  } else {
    r.shoulderR.rotation.x = -Math.sin(p * 1.7) * 0.07;
    r.elbowR.rotation.x = -0.14 - Math.sin(p * 1.7 - 0.5) * 0.05;
  }
}

export function createMinifig(spec, sharedMat, disposables) {
  const fig = gableCreateFigure03(spec, sharedMat, disposables);
  return {
    ...fig,
    root: fig.rig.root,
    update(t) {
      minifigUpdateIdle(fig, t);
    },
  };
}

export function createMinifigSkeleton(disposables) {
  const skel = gableCreateSkeletonWireframe03(disposables);
  return {
    ...skel,
    root: skel.rig.root,
    update(t) {
      minifigUpdateIdle(skel, t);
    },
  };
}

export const minifigBuildBustGeo = gableBuildDecolletageTorsoGeo03;
export const minifigBuildMorphHeadGeo = gableBuildMorphHeadGeo03;
