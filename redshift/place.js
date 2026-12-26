// ============================================================================
// Redshift Surface Placement — Anchor Object3Ds & InstancedMesh to Any Face
// ============================================================================
import * as THREE from '../vendor/three/three.module.min.js';

const _RS_UP = new THREE.Vector3(0, 1, 0);
const _RS_NORM = new THREE.Vector3();
const _RS_POS = new THREE.Vector3();
const _RS_QUAT = new THREE.Quaternion();
const _RS_YAW = new THREE.Quaternion();
const _RS_SCALE = new THREE.Vector3();

// Align an Object3D so its local origin (y = 0) sits on `center` with +Y pointing along `normal`.
export function redshiftAnchorToSurface(obj, center, normal, scale = 1, yaw = 0) {
  _RS_NORM.set(normal[0], normal[1], normal[2]).normalize();
  _RS_QUAT.setFromUnitVectors(_RS_UP, _RS_NORM);
  if (yaw) {
    _RS_YAW.setFromAxisAngle(_RS_UP, yaw);
    _RS_QUAT.multiply(_RS_YAW);
  }
  obj.position.set(center[0], center[1], center[2]);
  obj.quaternion.copy(_RS_QUAT);
  obj.scale.setScalar(scale);
  return obj;
}

// Build a THREE.Matrix4 for placing an InstancedMesh instance on a face surface.
export function redshiftSurfaceMatrix(center, normal, scale = 1, yaw = 0, targetMat = new THREE.Matrix4()) {
  _RS_POS.set(center[0], center[1], center[2]);
  _RS_NORM.set(normal[0], normal[1], normal[2]).normalize();
  _RS_QUAT.setFromUnitVectors(_RS_UP, _RS_NORM);
  if (yaw) {
    _RS_YAW.setFromAxisAngle(_RS_UP, yaw);
    _RS_QUAT.multiply(_RS_YAW);
  }
  _RS_SCALE.setScalar(scale);
  return targetMat.compose(_RS_POS, _RS_QUAT, _RS_SCALE);
}
