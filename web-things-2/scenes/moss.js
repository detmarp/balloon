// ============================================================================
// Moss — Single-body planetary toolkit workbench
// Uses MossBody (mossBody.js) for celestial bodies and MossMenu (mossMenu.js)
// for the right-hand accordion control panel.
// ============================================================================
import * as THREE from '../../vendor/three/three.module.min.js';
import { Redshift } from '../../redshift/index.js';
import { LodGroup, makeLodDot } from '../../redshift/lod.js';
import { registerAsset, hasAsset, spawnAsset } from '../../redshift/registry.js';
import { createWorldMaterial, worldBuildPropGeo } from '../../redshift/kit/world/index.js';
import { MOSS_BODIES, MossBody } from './mossBody.js';
import { MossMenu } from './mossMenu.js';

const MOSS_SUN_LIGHT_POS = [30, 30, 30];
const MOSS_SUN_DIR = new THREE.Vector3(
  MOSS_SUN_LIGHT_POS[0],
  MOSS_SUN_LIGHT_POS[1],
  MOSS_SUN_LIGHT_POS[2]
).normalize();
const MOSS_AMBIENT_OFF = { color: 0x1e293b, intensity: 0.25 }; // dark blue-gray
const MOSS_AMBIENT_ON = { color: 0x4c1d95, intensity: 0.75 }; // medium midnight purple

export class MossScene {
  constructor(ctx) {
    this.ctx = ctx;
    this.rs = new Redshift(ctx, {
      background: '#1e1b4b',
      cameraPos: [0, 20, 40],
      cameraTarget: [0, 0, 0],
      fovAxis: 'minor',
      near: 0.2,
      far: 5000,
      minRadius: 10.5,
      maxRadius: 2500,
      defaultLighting: false,
      defaultGround: false,
      showResetButtons: false,
      showInfo: false,
      embedText: 'Hex Earth (L25)',
    });

    if (this.rs.isEmbed) return;

    this.ambientLight = new THREE.AmbientLight(MOSS_AMBIENT_OFF.color, MOSS_AMBIENT_OFF.intensity);
    this.rs.scene.add(this.ambientLight);
    this.sunLight = new THREE.DirectionalLight(0xffffff, 2.2);
    this.sunLight.position.set(MOSS_SUN_LIGHT_POS[0], MOSS_SUN_LIGHT_POS[1], MOSS_SUN_LIGHT_POS[2]);
    this.rs.scene.add(this.sunLight);
    this.backfillLight = new THREE.DirectionalLight(0x64748b, 0.95);
    this.backfillLight.position.set(-MOSS_SUN_LIGHT_POS[0], -MOSS_SUN_LIGHT_POS[1], -MOSS_SUN_LIGHT_POS[2]);
    this.backfillLight.visible = false;
    this.rs.scene.add(this.backfillLight);
    this._backfillOn = false;

    this._time = 0;
    this._activeBody = null;
    this._activeLod = null;
    this._lodAuto = true;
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

    // Live body parameters (populated from MOSS_BODIES on body switch)
    this._currentBodyName = 'earth';
    this._currentLevel = MOSS_BODIES.earth.level;
    this._base = 'biomes';
    this._detail = 'none';
    this._detailOn = true;
    this._light = 'lit';
    this._secondary = 'clouds';
    this._secondaryOn = true;
    this._rotateOn = true;
    this._edgesOn = true;
    this._sunsetOn = true;
    this._cloudSunsetOn = true;
    this._ringShadowOn = true;

    this._menusVisible = Boolean(ctx.saved && ctx.saved.menusVisible);
    this._lodBarOn = Boolean(ctx.saved && ctx.saved.lodBarVisible);
    this._menu = new MossMenu(this.rs, {
      bodies: MOSS_BODIES,
      initialMenusVisible: this._menusVisible,
      onMenusToggle: (visible) => {
        this._menusVisible = Boolean(visible);
        this._savePrefs();
      },
      onChange: (patch) => this._handleMenuChange(patch),
      onAction: (action, value) => this._handleMenuAction(action, value),
    });

    this._registerMossAssets();
    this._mountBody('earth');
  }

  _registerMossAssets() {
    if (hasAsset('earth')) return;

    // 1. Primitive LOD0 planetary bodies & their _lod bundles
    for (const [key, def] of Object.entries(MOSS_BODIES)) {
      registerAsset(key, (opts = {}) => new MossBody(def, {
        sunDir: MOSS_SUN_DIR,
        ...opts,
      }));
      if (def.lod) {
        registerAsset(`${key}_lod`, (opts = {}) => {
          const body = spawnAsset(key, opts);
          return this._buildPlanetLod(body, def);
        });
      }
    }

    // 2. Landmark & space prop primitives (registered, not mounted yet)
    const propNames = [
      'goldenGateHigh',
      'goldenGateLow',
      'retroRocketHigh',
      'retroRocketLow',
      'lunarLander',
      'marsRover',
      'statueOfLiberty',
      'christRedeemer',
      'bigBen',
      'pyramids',
      'colosseum',
      'greatWall',
      'sydneyOpera',
      'eiffelTower',
      'tajMahal',
      'toriiGate',
      'stonehenge',
      'parthenon',
      'machuPicchu',
      'burjKhalifa',
      'empireState',
      'mountEverest',
      'mountKilimanjaro',
    ];
    for (const name of propNames) {
      registerAsset(name, (opts = {}) => {
        const geo = worldBuildPropGeo(name, opts);
        const mat = opts.material || createWorldMaterial();
        const mesh = new THREE.Mesh(geo, mat);
        mesh.userData.assetDispose = () => {
          geo.dispose();
          if (!opts.material) mat.dispose();
        };
        return mesh;
      });
    }

    // 3. Landmark LOD bundles (registered, not mounted yet)
    registerAsset('gg_lod', (opts = {}) => {
      const lod0 = spawnAsset('goldenGateHigh', opts);
      const lod1 = spawnAsset('goldenGateLow', opts);
      return new LodGroup({
        lod0,
        lod1,
        boundingRadius: opts.boundingRadius !== undefined ? opts.boundingRadius : 2.3,
        thresholds: { lod1Px: 70, blend: 0.3, ...(opts.thresholds || {}) },
      });
    });

    registerAsset('rocket_lod', (opts = {}) => {
      const lod0 = spawnAsset('retroRocketHigh', opts);
      const lod1 = spawnAsset('retroRocketLow', opts);
      return new LodGroup({
        lod0,
        lod1,
        boundingRadius: opts.boundingRadius !== undefined ? opts.boundingRadius : 1.7,
        thresholds: { lod1Px: 55, blend: 0.3, ...(opts.thresholds || {}) },
      });
    });
  }

  _savePrefs() {
    if (this.ctx && this.ctx.pulsar && this.ctx.pulsar.save) {
      this.ctx.pulsar.save({
        menusVisible: Boolean(this._menusVisible),
        lodBarVisible: Boolean(this._lodBarOn),
      });
    }
  }

  _handleMenuChange(patch) {
    if ('backfillOn' in patch) {
      this._backfillOn = Boolean(patch.backfillOn);
      this.backfillLight.visible = this._backfillOn;
      const amb = this._backfillOn ? MOSS_AMBIENT_ON : MOSS_AMBIENT_OFF;
      this.ambientLight.color.setHex(amb.color);
      this.ambientLight.intensity = amb.intensity;
    }
    if ('rotateOn' in patch) this._rotateOn = Boolean(patch.rotateOn);
    if ('base' in patch) this._base = patch.base;
    if ('detail' in patch) this._detail = patch.detail;
    if ('detailOn' in patch) this._detailOn = Boolean(patch.detailOn);
    if ('light' in patch) this._light = patch.light;
    if ('secondary' in patch) this._secondary = patch.secondary;
    if ('secondaryOn' in patch) this._secondaryOn = Boolean(patch.secondaryOn);
    if ('edgesOn' in patch) this._edgesOn = Boolean(patch.edgesOn);
    if ('sunsetOn' in patch) this._sunsetOn = Boolean(patch.sunsetOn);
    if ('cloudSunsetOn' in patch) this._cloudSunsetOn = Boolean(patch.cloudSunsetOn);
    if ('ringShadowOn' in patch) this._ringShadowOn = Boolean(patch.ringShadowOn);
    if ('lodBarOn' in patch) {
      this._lodBarOn = Boolean(patch.lodBarOn);
      this._savePrefs();
      if (this._menu) {
        this._menu.setLodBar({ visible: Boolean(this._activeLod && this._lodBarOn) });
      }
    }
    this._syncAllUi();
  }

  _handleMenuAction(action, value) {
    if (action === 'resetAll') {
      this._backfillOn = false;
      this.backfillLight.visible = false;
      this.ambientLight.color.setHex(MOSS_AMBIENT_OFF.color);
      this.ambientLight.intensity = MOSS_AMBIENT_OFF.intensity;
      this._cloudSunsetOn = true;
      this._ringShadowOn = true;
      this._lodAuto = true;
      this._lodBarOn = false;
      this._savePrefs();
      this.rs.setLodOverride(null);
      const curName = this._currentBodyName;
      const def = MOSS_BODIES[curName];
      this._mountBody(curName);
      this.rs.resetCamera();
      if (def && def.cameraRadius !== null) {
        this.rs.desiredRadius = def.cameraRadius;
      }
    } else if (action === 'toggleLodAuto') {
      this._lodAuto = !this._lodAuto;
      if (this._lodAuto) {
        this.rs.setLodOverride(null);
      } else if (this._activeLod) {
        this.rs.setLodOverride(this._activeLod.currentT);
      }
      if (this._menu && this._activeLod) {
        this._menu.setLodBar({ auto: this._lodAuto, t: this._activeLod.currentT });
      }
    } else if (action === 'setLodOverride') {
      this._lodAuto = false;
      this.rs.setLodOverride(value);
      if (this._menu && this._activeLod) {
        this._menu.setLodBar({ auto: false, t: value });
      }
    } else if (action === 'resetCamera') {
      this._setCameraMode('free');
      this.rs.resetCamera();
    } else if (action === 'togglePicker') {
      this._setCameraMode(this._camMode === 'picker' ? 'free' : 'picker');
    } else if (action === 'selectBody') {
      this._mountBody(value);
    } else if (action === 'setLevel') {
      this._setLevel(value);
    } else if (action === 'resetLevel') {
      const def = MOSS_BODIES[this._currentBodyName];
      if (def) this._setLevel(def.level);
    }
  }

  _getMenuState() {
    return {
      bodyName: this._currentBodyName,
      level: this._currentLevel,
      camMode: this._camMode,
      backfillOn: this._backfillOn,
      base: this._base,
      detail: this._detail,
      detailOn: this._detailOn,
      light: this._light,
      secondary: this._secondary,
      secondaryOn: this._secondaryOn,
      rotateOn: this._rotateOn,
      edgesOn: this._edgesOn,
      sunsetOn: this._sunsetOn,
      cloudSunsetOn: this._cloudSunsetOn,
      ringShadowOn: this._ringShadowOn,
      lodBarOn: this._lodBarOn,
    };
  }

  _uniformHexDiameter(level, radius) {
    const m = Math.max(0, Math.floor(level)) + 1;
    const faceCount = 10 * m * m + 2;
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

  _setCameraMode(mode) {
    this._camMode = mode;
    this._pickActive = false;
    if (this._menu) this._menu.sync({ camMode: mode });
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

  _syncAllUi() {
    if (this._menu) this._menu.sync(this._getMenuState());
    if (this._activeBody) this._applyUniforms(this._activeBody);
  }

  _setLevel(level) {
    if (!this._currentBodyName) return;
    const clamped = Math.max(0, Math.min(49, Math.floor(level)));
    if (clamped === this._currentLevel) return;
    this._mountBody(this._currentBodyName, clamped, true);
  }

  _applyUniforms(body) {
    if (!body) return;
    const amb = this._backfillOn ? MOSS_AMBIENT_ON : MOSS_AMBIENT_OFF;
    const aCol = new THREE.Color(amb.color).multiplyScalar(amb.intensity);
    const bCol = new THREE.Color(0x64748b).multiplyScalar(this._backfillOn ? 0.95 : 0.0);
    body.setLighting({ sunDir: MOSS_SUN_DIR, ambient: aCol, backfill: bCol });
    body.setState({
      base: this._base,
      detail: this._detail,
      detailOn: this._detailOn,
      light: this._light,
      secondary: this._secondary,
      secondaryOn: this._secondaryOn,
      edgesOn: this._edgesOn,
      sunsetOn: this._sunsetOn,
      cloudSunsetOn: this._cloudSunsetOn,
      ringShadowOn: this._ringShadowOn,
      rotateOn: this._rotateOn,
    });
  }

  _latLonToDir(latDeg, lonDeg) {
    const latRad = (latDeg * Math.PI) / 180;
    const lonRad = (lonDeg * Math.PI) / 180;
    const cosLat = Math.cos(latRad);
    return new THREE.Vector3(
      cosLat * Math.sin(lonRad),
      Math.sin(latRad),
      cosLat * Math.cos(lonRad)
    ).normalize();
  }

  _landmarkBasisQuat(normal, rotationDeg = 0) {
    const up = normal.clone().normalize();
    // +Z points due North along local tangent plane; fall back to prime meridian at poles
    const refNorth = Math.abs(up.y) > 0.99
      ? new THREE.Vector3(0, 0, 1)
      : new THREE.Vector3(0, 1, 0);
    const north = refNorth.clone().addScaledVector(up, -refNorth.dot(up)).normalize();
    const xAxis = new THREE.Vector3().crossVectors(up, north).normalize();
    const m = new THREE.Matrix4().makeBasis(xAxis, up, north);
    const q = new THREE.Quaternion().setFromRotationMatrix(m);
    if (rotationDeg) {
      const qRot = new THREE.Quaternion().setFromAxisAngle(up, (-rotationDeg * Math.PI) / 180);
      q.premultiply(qRot);
    }
    return q;
  }

  _mountLandmarks(body, def) {
    this._mountedLandmarks = [];
    if (!def.landmarks || !def.landmarks.length || !body || !body.faces) return;
    const hexDiam = this._uniformHexDiameter(this._currentLevel, def.radius);
    // Treat each hex diameter as a 2-meter ruler, then apply optional scale
    const baseScale = hexDiam / 2.0;
    const usedFaces = new Set();

    for (const item of def.landmarks) {
      let dir;
      if (item.lat !== undefined && item.lon !== undefined) {
        dir = this._latLonToDir(item.lat, item.lon);
      } else if (item.dir) {
        dir = new THREE.Vector3(item.dir[0], item.dir[1], item.dir[2]).normalize();
      } else {
        continue;
      }

      const face = this._findNearestFace(body.faces, dir);
      if (!face) continue;
      if (item.snapToCenter !== false) {
        if (usedFaces.has(face.id)) continue;
        usedFaces.add(face.id);
      }

      const normal = new THREE.Vector3(face.normal[0], face.normal[1], face.normal[2]).normalize();
      const center = new THREE.Vector3(face.center[0], face.center[1], face.center[2]);
      let pos = center;
      if (item.snapToCenter === false) {
        const denom = dir.dot(normal);
        const t = Math.abs(denom) > 1e-5 ? center.dot(normal) / denom : center.length();
        pos = dir.clone().multiplyScalar(t);
      }

      const obj = spawnAsset(item.asset);
      const isLodGroup = Boolean(obj && obj.root && typeof obj.update === 'function');
      const node = isLodGroup ? obj.root : obj;
      const scale = baseScale * (item.scale !== undefined ? item.scale : 1.0);
      node.position.copy(pos);
      node.quaternion.copy(this._landmarkBasisQuat(normal, item.rotation || 0));
      node.scale.setScalar(scale);
      body.mesh.add(node);

      if (isLodGroup) {
        obj.useOverride = false;
        this.rs.addLod(obj);
      } else {
        this.rs.addLodObject(obj, item.lodMode);
      }
      this._mountedLandmarks.push({ obj, node, isLodGroup });
    }
  }

  _clearActiveBody() {
    if (this._mountedLandmarks && this._mountedLandmarks.length) {
      for (const entry of this._mountedLandmarks) {
        if (entry.isLodGroup) {
          this.rs.removeLod(entry.obj);
          if (entry.obj.lod0 && entry.obj.lod0.userData && entry.obj.lod0.userData.assetDispose) {
            entry.obj.lod0.userData.assetDispose();
          }
          if (entry.obj.lod1 && entry.obj.lod1.userData && entry.obj.lod1.userData.assetDispose) {
            entry.obj.lod1.userData.assetDispose();
          }
          if (entry.obj.dispose) entry.obj.dispose();
        } else {
          this.rs.removeLodObject(entry.obj);
          if (entry.obj.userData && entry.obj.userData.assetDispose) {
            entry.obj.userData.assetDispose();
          }
        }
        if (entry.node && entry.node.parent) {
          entry.node.parent.remove(entry.node);
        }
      }
      this._mountedLandmarks = [];
    }
    if (this._activeLod) {
      this.rs.removeLod(this._activeLod);
      this.rs.scene.remove(this._activeLod.root);
      this._activeLod.dispose();
      this._activeLod = null;
    } else if (this._activeBody) {
      this.rs.scene.remove(this._activeBody.root);
    }
    if (this._activeBody) {
      this._activeBody.dispose();
      this._activeBody = null;
    }
  }

  _buildPlanetLod(body, def) {
    const cfg = def.lod;
    if (!cfg) return null;
    let lod1 = null;
    if (cfg.lod1 !== false) {
      const lod1Geo = new THREE.SphereGeometry(def.radius * 0.999, 18, 12);
      const lod1Mat = cfg.unlit
        ? new THREE.MeshBasicMaterial({ color: cfg.lod1Color || def.solidColor, transparent: true })
        : new THREE.MeshLambertMaterial({ color: cfg.lod1Color || def.solidColor, transparent: true });
      lod1 = new THREE.Mesh(lod1Geo, lod1Mat);
    }
    const dot = cfg.dot === false
      ? null
      : makeLodDot({
          color: cfg.dotColor || def.solidColor,
          sizePx: cfg.dotSizePx || 7,
          glow: Boolean(cfg.dotGlow),
          matchRadius: cfg.matchRadius !== false,
          phased: Boolean(cfg.phased),
          sunDir: MOSS_SUN_DIR,
        });
    return new LodGroup({
      lod0: body.root,
      lod1,
      dot,
      boundingRadius: def.radius,
      thresholds: { lod1Px: 140, dotPx: 22, blend: 0.32, fadeOut: Boolean(cfg.fadeOut) },
    });
  }

  _mountBody(name, levelOverride = null, keepState = false) {
    const def = MOSS_BODIES[name];
    if (!def) return;

    const prevRotY = keepState && this._activeBody ? this._activeBody.root.rotation.y : 0;
    const prevMeshRotY = keepState && this._activeBody ? this._activeBody.mesh.rotation.y : 0;

    this._clearActiveBody();

    if (!keepState) {
      this._base = def.base;
      this._detail = def.detail;
      this._detailOn = def.detail !== 'none';
      this._light = def.light;
      this._secondary = def.secondary;
      this._secondaryOn = def.secondary !== 'none';
      this._edgesOn = Boolean(def.edges);
      this._sunsetOn = Boolean(def.sunset);
      this._rotateOn = def.spinSeconds > 0;
    }

    const effectiveLevel = levelOverride !== null
      ? Math.max(0, Math.min(49, Math.floor(levelOverride)))
      : def.level;

    const amb = this._backfillOn ? MOSS_AMBIENT_ON : MOSS_AMBIENT_OFF;
    const body = new MossBody(def, {
      level: effectiveLevel,
      time: this._time,
      sunDir: MOSS_SUN_DIR,
      ambient: new THREE.Color(amb.color).multiplyScalar(amb.intensity),
      backfill: new THREE.Color(0x64748b).multiplyScalar(this._backfillOn ? 0.95 : 0.0),
      base: this._base,
      detail: this._detail,
      detailOn: this._detailOn,
      light: this._light,
      secondary: this._secondary,
      secondaryOn: this._secondaryOn,
      edgesOn: this._edgesOn,
      sunsetOn: this._sunsetOn,
      cloudSunsetOn: this._cloudSunsetOn,
      ringShadowOn: this._ringShadowOn,
      rotateOn: this._rotateOn,
    });
    body.root.rotation.y = prevRotY;
    body.mesh.rotation.y = prevMeshRotY;

    this._currentBodyName = name;
    this._currentLevel = effectiveLevel;
    this._activeBody = body;
    this._mountLandmarks(body, def);

    const lodGroup = this._buildPlanetLod(body, def);
    if (lodGroup) {
      this._activeLod = lodGroup;
      this.rs.addLod(lodGroup);
      this.rs.scene.add(lodGroup.root);
      if (this._menu) {
        this._menu.setLodBar({
          visible: Boolean(this._lodBarOn),
          maxLod: lodGroup.maxLod,
          bands: lodGroup.bands,
          auto: this._lodAuto,
          t: this._lodAuto ? lodGroup.currentT : (this.rs._lodOverride || 0),
        });
      }
    } else {
      this.rs.scene.add(body.root);
      if (this._menu) this._menu.setLodBar({ visible: false });
    }

    this._syncAllUi();

    if (keepState && this._camMode === 'standing') {
      const face = this._findNearestFace(body.faces, this._selectedHexDir);
      if (face) this._enterStandingOnFace(body, face, true);
    } else if (!keepState) {
      this._setCameraMode('free');
      const r0 = Math.hypot(0, 20, 40);
      this.rs.desiredTarget.set(0, 0, 0);
      this.rs.desiredRadius = def.cameraRadius !== null ? def.cameraRadius : r0;
    }
  }

  draw(dt) {
    this.rs.frame(dt, {
      onUpdate: (delta, touch) => {
        if (!this._activeBody) return;
        this._time += delta;
        this._activeBody.update(delta, this._time);
        if (this._camMode === 'picker') {
          this._updatePickerTouch(touch);
        } else if (this._camMode === 'standing') {
          this._updateStandingCamera(this._activeBody);
        }
        if (this._menu) {
          this._menu.setCameraInfo(this.rs.camera.position, this.rs.lookAtTarget);
          if (this._activeLod) {
            this._menu.setLodBar({
              t: this._activeLod.currentT,
              auto: this._lodAuto,
              px: this._activeLod.lastPx,
            });
          }
        }
      },
    });
  }

  destroy() {
    if (this._menu) {
      this._menu.destroy();
      this._menu = null;
    }
    this._clearActiveBody();
    if (this.rs) {
      this.rs.destroy();
      this.rs = null;
    }
  }
}
