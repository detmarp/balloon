// ============================================================================
// Redshift Surface Placement — Anchor Object3Ds & InstancedMesh to Any Face
// ============================================================================
import * as THREE from '../vendor/three/three.module.min.js';

const _RS_UP = new THREE.Vector3(0, 1, 0);
const _RS_NORM = new THREE.Vector3();
const _RS_FWD = new THREE.Vector3();
const _RS_RIGHT = new THREE.Vector3();
const _RS_POS = new THREE.Vector3();
const _RS_QUAT = new THREE.Quaternion();
const _RS_YAW = new THREE.Quaternion();
const _RS_SCALE = new THREE.Vector3();
const _RS_BASIS = new THREE.Matrix4();

function _buildDirBasisQuat(normal, forwardDir, outQuat) {
  _RS_NORM.set(normal[0], normal[1], normal[2]).normalize();
  _RS_FWD.set(forwardDir[0], forwardDir[1], forwardDir[2]);
  // Project forwardDir onto the tangent plane orthogonal to normal
  _RS_FWD.addScaledVector(_RS_NORM, -_RS_FWD.dot(_RS_NORM));
  if (_RS_FWD.lengthSq() < 1e-8) {
    outQuat.setFromUnitVectors(_RS_UP, _RS_NORM);
    return outQuat;
  }
  _RS_FWD.normalize();
  _RS_RIGHT.crossVectors(_RS_NORM, _RS_FWD).normalize();
  _RS_BASIS.makeBasis(_RS_RIGHT, _RS_NORM, _RS_FWD);
  return outQuat.setFromRotationMatrix(_RS_BASIS);
}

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

// Align an Object3D on `center` with +Y along `normal` and +Z facing `forwardDir` (e.g. a face edge).
export function redshiftAnchorToFaceDir(obj, center, normal, forwardDir, scale = 1) {
  _buildDirBasisQuat(normal, forwardDir, _RS_QUAT);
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

// Build a THREE.Matrix4 on `center` with +Y along `normal` and +Z facing `forwardDir` (e.g. a face edge).
export function redshiftSurfaceMatrixDir(center, normal, forwardDir, scale = 1, targetMat = new THREE.Matrix4()) {
  _RS_POS.set(center[0], center[1], center[2]);
  _buildDirBasisQuat(normal, forwardDir, _RS_QUAT);
  _RS_SCALE.setScalar(scale);
  return targetMat.compose(_RS_POS, _RS_QUAT, _RS_SCALE);
}
