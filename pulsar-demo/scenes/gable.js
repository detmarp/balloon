import * as THREE from '../../vendor/three/three.module.min.js';
import { Redshift } from '../../redshift/index.js';
import { APP_VERSION, APP_BUILD_TIME } from '../version.js';

// Procedural 512x256 equirectangular face texture.
// With headMesh.rotation.y = -Math.PI / 2, u = 0.5 sits dead-center on +Z (front),
// left-to-right non-mirrored, with the UV seam hidden at the back of the head.
function gableCreateFaceTexture(spec) {
  const w = 512;
  const h = 256;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const g = canvas.getContext('2d');

  // Base skin fill
  g.fillStyle = spec.skin;
  g.fillRect(0, 0, w, h);

  const cx = w * 0.5;
  const eyeY = h * 0.49;
  const eyeDx = 30;

  // Soft cheek blush
  if (spec.blush) {
    g.fillStyle = spec.blush;
    for (const dir of [-1, 1]) {
      g.beginPath();
      g.ellipse(cx + dir * 44, eyeY + 20, 14, 8, 0, 0, Math.PI * 2);
      g.fill();
    }
  }

  // Expressive Clash/LEGO eyes
  const eyeRx = 11.5;
  const eyeRy = spec.lashes ? 14 : 13;
  for (const dir of [-1, 1]) {
    const ex = cx + dir * eyeDx;

    // White sclera
    g.fillStyle = '#ffffff';
    g.beginPath();
    g.ellipse(ex, eyeY, eyeRx, eyeRy, 0, 0, Math.PI * 2);
    g.fill();

    // Colored iris
    g.fillStyle = spec.eyeColor || '#3b2f2f';
    g.beginPath();
    g.ellipse(ex, eyeY + 1, eyeRx * 0.68, eyeRy * 0.68, 0, 0, Math.PI * 2);
    g.fill();

    // Dark pupil
    g.fillStyle = '#111827';
    g.beginPath();
    g.ellipse(ex, eyeY + 1.5, eyeRx * 0.4, eyeRy * 0.42, 0, 0, Math.PI * 2);
    g.fill();

    // Bright specular catchlight
    g.fillStyle = '#ffffff';
    g.beginPath();
    g.arc(ex - 3.2, eyeY - 4.2, 3.4, 0, Math.PI * 2);
    g.fill();
    g.beginPath();
    g.arc(ex + 3.2, eyeY + 3.8, 1.5, 0, Math.PI * 2);
    g.fill();

    // Upper eyelid / lash accent
    g.strokeStyle = '#1f2937';
    g.lineWidth = spec.lashes ? 3.6 : 2.6;
    g.lineCap = 'round';
    g.beginPath();
    g.arc(ex, eyeY, eyeRx + 0.5, Math.PI * 1.08, Math.PI * 1.92);
    g.stroke();

    if (spec.lashes) {
      const lx = ex + dir * (eyeRx + 0.5);
      g.beginPath();
      g.moveTo(lx, eyeY - 3);
      g.lineTo(lx + dir * 5.5, eyeY - 7.5);
      g.stroke();
    }

    // Eyebrows
    g.strokeStyle = spec.browColor || spec.hairColor;
    g.lineWidth = spec.thickBrows ? 5.5 : 4.0;
    g.lineCap = 'round';
    g.beginPath();
    const bx0 = ex - 12;
    const bx1 = ex + 12;
    const by = eyeY - 21;
    g.moveTo(bx0, by + (dir < 0 ? 2 : 0));
    g.quadraticCurveTo(ex, by - 4, bx1, by + (dir < 0 ? 0 : 2));
    g.stroke();
  }

  // Optional neat goatee / chin stubble
  if (spec.goatee) {
    g.fillStyle = spec.hairColor;
    g.beginPath();
    g.ellipse(cx, eyeY + 46, 20, 12, 0, 0, Math.PI * 2);
    g.fill();
    // Subtle mustache arc
    g.strokeStyle = spec.hairColor;
    g.lineWidth = 4.5;
    g.lineCap = 'round';
    g.beginPath();
    g.arc(cx, eyeY + 38, 16, Math.PI * 1.15, Math.PI * 1.85);
    g.stroke();
  }

  // Mouth / smile
  const mouthY = eyeY + 34;
  if (spec.mouth === 'grin') {
    g.fillStyle = '#7f1d1d';
    g.beginPath();
    g.arc(cx, mouthY - 2, 16, 0.08 * Math.PI, 0.92 * Math.PI);
    g.closePath();
    g.fill();

    // Teeth band
    g.fillStyle = '#ffffff';
    g.beginPath();
    g.rect(cx - 13, mouthY - 1, 26, 6);
    g.fill();

    g.strokeStyle = '#3f1d1d';
    g.lineWidth = 2.4;
    g.beginPath();
    g.arc(cx, mouthY - 2, 16, 0.08 * Math.PI, 0.92 * Math.PI);
    g.closePath();
    g.stroke();
  } else {
    g.strokeStyle = spec.lipColor || '#7c2d12';
    g.lineWidth = 3.8;
    g.lineCap = 'round';
    g.beginPath();
    g.arc(cx, mouthY - 6, 15, 0.18 * Math.PI, 0.82 * Math.PI);
    g.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

// Reusable data-driven LEGO-meets-Clash minifigure builder (~1.85 units tall, feet at y = 0).
function gableCreateMinifig(spec, disposables) {
  const trackGeo = (geo) => {
    disposables.geometries.push(geo);
    return geo;
  };
  const trackMat = (mat) => {
    disposables.materials.push(mat);
    return mat;
  };
  const trackTex = (tex) => {
    disposables.textures.push(tex);
    return tex;
  };

  const makeMat = (color, roughness = 0.62, metalness = 0.02) =>
    trackMat(new THREE.MeshStandardMaterial({ color, roughness, metalness }));

  const skinMat = makeMat(spec.skin, 0.58, 0.0);
  const hairMat = makeMat(spec.hairColor, 0.68, 0.02);
  const topMat = makeMat(spec.topColor, 0.68, 0.02);
  const pantsMat = makeMat(spec.pantsColor, 0.75, 0.0);
  const shoeMat = makeMat(spec.shoeColor, 0.55, 0.04);
  const soleMat = makeMat(spec.soleColor || '#f3f4f6', 0.72, 0.0);
  const beltMat = makeMat(spec.beltColor || '#292524', 0.55, 0.1);
  const buckleMat = makeMat('#d4af37', 0.35, 0.55);

  const root = new THREE.Group();

  // --- Legs + Shoes (hip pivot at y = 0.62, bottom of shoe sole flush at y = 0.00) ---
  const legGeo = trackGeo(new THREE.CylinderGeometry(0.102, 0.086, 0.48, 12));
  const shoeBodyGeo = trackGeo(new THREE.BoxGeometry(0.19, 0.125, 0.28));
  const shoeToeGeo = trackGeo(new THREE.SphereGeometry(0.095, 10, 8));
  const soleGeo = trackGeo(new THREE.BoxGeometry(0.205, 0.042, 0.315));

  const buildLeg = (xSign) => {
    const hip = new THREE.Group();
    hip.position.set(xSign * 0.135, 0.62, 0);

    const shaft = new THREE.Mesh(legGeo, pantsMat);
    shaft.position.y = -0.24;
    hip.add(shaft);

    const shoe = new THREE.Mesh(shoeBodyGeo, shoeMat);
    shoe.position.set(0, -0.535, 0.035);
    hip.add(shoe);

    const toe = new THREE.Mesh(shoeToeGeo, shoeMat);
    toe.scale.set(1.0, 0.65, 0.85);
    toe.position.set(0, -0.545, 0.16);
    hip.add(toe);

    const sole = new THREE.Mesh(soleGeo, soleMat);
    sole.position.set(0, -0.599, 0.045);
    hip.add(sole);

    root.add(hip);
    return hip;
  };

  const hipL = buildLeg(-1);
  const hipR = buildLeg(1);

  // --- Pelvis / Waist ---
  const pelvisGeo = trackGeo(new THREE.CylinderGeometry(0.235, 0.245, 0.16, 16));
  const pelvis = new THREE.Mesh(pelvisGeo, pantsMat);
  pelvis.scale.set(spec.torsoWidth || 1.0, 1.0, 0.72);
  pelvis.position.set(0, 0.64, 0);
  root.add(pelvis);

  const beltGeo = trackGeo(new THREE.CylinderGeometry(0.242, 0.242, 0.055, 16));
  const belt = new THREE.Mesh(beltGeo, beltMat);
  belt.scale.set(spec.torsoWidth || 1.0, 1.0, 0.74);
  belt.position.set(0, 0.71, 0);
  root.add(belt);

  const buckleGeo = trackGeo(new THREE.BoxGeometry(0.075, 0.052, 0.03));
  const buckle = new THREE.Mesh(buckleGeo, buckleMat);
  buckle.position.set(0, 0.71, 0.175);
  root.add(buckle);

  // --- Torso (pivoted at y = 0.71, spans to y = 1.24) ---
  const torso = new THREE.Group();
  torso.position.set(0, 0.71, 0);
  root.add(torso);

  const tw = spec.torsoWidth || 1.0;
  const chestGeo = trackGeo(new THREE.CylinderGeometry(0.255 * tw, 0.22 * tw, 0.51, 16));
  const chest = new THREE.Mesh(chestGeo, topMat);
  chest.scale.set(1.0, 1.0, 0.72);
  chest.position.set(0, 0.265, 0);
  torso.add(chest);

  const yokeGeo = trackGeo(new THREE.SphereGeometry(0.245 * tw, 16, 12));
  const yoke = new THREE.Mesh(yokeGeo, topMat);
  yoke.scale.set(1.05, 0.34, 0.72);
  yoke.position.set(0, 0.495, 0);
  torso.add(yoke);

  // Outfit-specific 3D torso details
  if (spec.outfit === 'sweater') {
    const collarGeo = trackGeo(new THREE.TorusGeometry(0.115, 0.028, 8, 16));
    const collar = new THREE.Mesh(collarGeo, makeMat(spec.accentColor || '#1e7a6f'));
    collar.rotation.x = Math.PI / 2;
    collar.position.set(0, 0.525, 0.01);
    torso.add(collar);
  } else if (spec.outfit === 'jacket') {
    const jacketMat = makeMat(spec.jacketColor || '#334155', 0.65);
    const panelGeo = trackGeo(new THREE.BoxGeometry(0.155 * tw, 0.50, 0.14));
    for (const dir of [-1, 1]) {
      const panel = new THREE.Mesh(panelGeo, jacketMat);
      panel.position.set(dir * 0.145 * tw, 0.26, 0.115);
      panel.rotation.y = dir * 0.16;
      torso.add(panel);
    }
    const backJacketGeo = trackGeo(new THREE.CylinderGeometry(0.265 * tw, 0.232 * tw, 0.50, 16, 1, false, Math.PI * 0.28, Math.PI * 1.44));
    const backJacket = new THREE.Mesh(backJacketGeo, jacketMat);
    backJacket.scale.set(1.0, 1.0, 0.75);
    backJacket.position.set(0, 0.26, 0);
    torso.add(backJacket);

    const collarGeo = trackGeo(new THREE.TorusGeometry(0.125, 0.032, 8, 16, Math.PI * 1.4));
    const collar = new THREE.Mesh(collarGeo, jacketMat);
    collar.rotation.x = Math.PI / 2;
    collar.rotation.z = Math.PI * 0.8;
    collar.position.set(0, 0.525, -0.01);
    torso.add(collar);
  } else if (spec.outfit === 'labcoat') {
    const coatMat = makeMat('#f8fafc', 0.55);
    const panelGeo = trackGeo(new THREE.BoxGeometry(0.155 * tw, 0.72, 0.14));
    for (const dir of [-1, 1]) {
      const panel = new THREE.Mesh(panelGeo, coatMat);
      panel.position.set(dir * 0.14 * tw, 0.16, 0.115);
      panel.rotation.y = dir * 0.14;
      torso.add(panel);
    }
    const backCoatGeo = trackGeo(new THREE.CylinderGeometry(0.262 * tw, 0.275 * tw, 0.72, 16, 1, false, Math.PI * 0.26, Math.PI * 1.48));
    const backCoat = new THREE.Mesh(backCoatGeo, coatMat);
    backCoat.scale.set(1.0, 1.0, 0.76);
    backCoat.position.set(0, 0.16, 0);
    torso.add(backCoat);

    // Pocket ID badge
    const badgeGeo = trackGeo(new THREE.BoxGeometry(0.068, 0.088, 0.018));
    const badge = new THREE.Mesh(badgeGeo, makeMat('#0ea5e9', 0.35));
    badge.position.set(0.135 * tw, 0.34, 0.19);
    torso.add(badge);
  } else if (spec.outfit === 'hoodie') {
    const pocketGeo = trackGeo(new THREE.BoxGeometry(0.27 * tw, 0.14, 0.055));
    const pocket = new THREE.Mesh(pocketGeo, makeMat(spec.accentColor || '#7f1d1d', 0.72));
    pocket.position.set(0, 0.14, 0.16);
    torso.add(pocket);

    // Draped hood collar at back of neck
    const hoodGeo = trackGeo(new THREE.SphereGeometry(0.18, 12, 10));
    const hood = new THREE.Mesh(hoodGeo, topMat);
    hood.scale.set(1.15, 0.65, 0.85);
    hood.position.set(0, 0.48, -0.14);
    torso.add(hood);

    // Hoodie drawstrings
    const stringMat = makeMat('#f3f4f6', 0.7);
    const stringGeo = trackGeo(new THREE.CylinderGeometry(0.011, 0.011, 0.17, 6));
    for (const dir of [-1, 1]) {
      const s = new THREE.Mesh(stringGeo, stringMat);
      s.position.set(dir * 0.055, 0.41, 0.185);
      torso.add(s);
    }

    // Backpack on back
    const packMat = makeMat(spec.packColor || '#334155', 0.7);
    const packGeo = trackGeo(new THREE.BoxGeometry(0.32, 0.38, 0.18));
    const pack = new THREE.Mesh(packGeo, packMat);
    pack.position.set(0, 0.27, -0.22);
    torso.add(pack);
    const packPocketGeo = trackGeo(new THREE.BoxGeometry(0.24, 0.16, 0.06));
    const packPocket = new THREE.Mesh(packPocketGeo, makeMat('#475569', 0.7));
    packPocket.position.set(0, 0.19, -0.32);
    torso.add(packPocket);
  }

  // --- Arms + Hands ---
  const sleeveMat = spec.sleeveColor ? makeMat(spec.sleeveColor, 0.65) : topMat;
  const shoulderCapGeo = trackGeo(new THREE.SphereGeometry(0.092, 10, 8));
  const armGeo = trackGeo(new THREE.CapsuleGeometry(0.072, 0.25, 6, 12));
  const handGeo = trackGeo(new THREE.SphereGeometry(0.084, 12, 10));

  const buildArm = (xSign) => {
    const shoulder = new THREE.Group();
    shoulder.position.set(xSign * (0.295 * tw + 0.02), 0.46, 0);

    const cap = new THREE.Mesh(shoulderCapGeo, sleeveMat);
    shoulder.add(cap);

    const arm = new THREE.Mesh(armGeo, sleeveMat);
    arm.position.y = -0.17;
    shoulder.add(arm);

    const hand = new THREE.Mesh(handGeo, skinMat);
    hand.scale.set(0.95, 1.08, 0.9);
    hand.position.y = -0.37;
    shoulder.add(hand);

    const handSocket = new THREE.Group();
    handSocket.position.set(0, -0.39, 0.05);
    shoulder.add(handSocket);

    torso.add(shoulder);
    return { shoulder, handSocket };
  };

  const armL = buildArm(-1);
  const armR = buildArm(1);

  // Optional glowing science flask prop in right hand
  if (spec.prop === 'flask') {
    const flask = new THREE.Group();
    const bulbGeo = trackGeo(new THREE.ConeGeometry(0.09, 0.14, 14));
    const bulbMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: '#38bdf8',
        emissive: '#0284c7',
        emissiveIntensity: 0.45,
        roughness: 0.2,
        metalness: 0.1,
      })
    );
    const bulb = new THREE.Mesh(bulbGeo, bulbMat);
    bulb.position.y = 0.05;
    flask.add(bulb);

    const neckGeo = trackGeo(new THREE.CylinderGeometry(0.026, 0.032, 0.09, 10));
    const neckMat = makeMat('#e0f2fe', 0.15, 0.1);
    const neck = new THREE.Mesh(neckGeo, neckMat);
    neck.position.y = 0.14;
    flask.add(neck);

    flask.rotation.x = 0.35;
    armR.handSocket.add(flask);
  }

  // --- Neck + Head (world head center at y ≈ 1.56, top of head at y ≈ 1.84) ---
  const neckGeo = trackGeo(new THREE.CylinderGeometry(0.092, 0.105, 0.11, 12));
  const neck = new THREE.Mesh(neckGeo, skinMat);
  neck.position.set(0, 0.56, 0);
  torso.add(neck);

  const head = new THREE.Group();
  head.position.set(0, 0.59, 0);
  torso.add(head);

  const faceTex = trackTex(gableCreateFaceTexture(spec));
  const headMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: faceTex,
      roughness: 0.56,
      metalness: 0.0,
    })
  );
  const headGeo = trackGeo(new THREE.SphereGeometry(0.275, 24, 18));
  const headMesh = new THREE.Mesh(headGeo, headMat);
  headMesh.scale.set(0.95, 1.02, 0.94);
  headMesh.rotation.y = -Math.PI / 2; // Put u = 0.5 dead-center on +Z front
  headMesh.position.set(0, 0.27, 0);
  head.add(headMesh);

  // Cute 3D ears + sculpted nose
  const earGeo = trackGeo(new THREE.SphereGeometry(0.055, 10, 8));
  for (const dir of [-1, 1]) {
    const ear = new THREE.Mesh(earGeo, skinMat);
    ear.scale.set(0.65, 1.05, 0.85);
    ear.position.set(dir * 0.255, 0.26, -0.01);
    head.add(ear);
  }
  const noseGeo = trackGeo(new THREE.SphereGeometry(0.036, 10, 8));
  const nose = new THREE.Mesh(noseGeo, skinMat);
  nose.scale.set(0.92, 0.85, 1.15);
  nose.position.set(0, 0.255, 0.258);
  head.add(nose);

  // Optional 3D glasses
  if (spec.glasses) {
    const frameMat = makeMat('#1f2937', 0.35, 0.3);
    const rimGeo = trackGeo(new THREE.TorusGeometry(0.068, 0.012, 8, 18));
    for (const dir of [-1, 1]) {
      const rim = new THREE.Mesh(rimGeo, frameMat);
      rim.position.set(dir * 0.088, 0.282, 0.245);
      rim.rotation.y = dir * 0.24;
      head.add(rim);
    }
    const bridgeGeo = trackGeo(new THREE.BoxGeometry(0.05, 0.014, 0.014));
    const bridge = new THREE.Mesh(bridgeGeo, frameMat);
    bridge.position.set(0, 0.288, 0.262);
    head.add(bridge);
  }

  // --- Hair & Headwear ---
  if (spec.hairStyle === 'blondeBob') {
    const capGeo = trackGeo(new THREE.SphereGeometry(0.288, 22, 16, 0, Math.PI * 2, 0, Math.PI * 0.56));
    const cap = new THREE.Mesh(capGeo, hairMat);
    cap.scale.set(0.98, 1.03, 0.98);
    cap.position.set(0, 0.285, -0.01);
    head.add(cap);

    // Side-swept bangs
    const bangGeo = trackGeo(new THREE.SphereGeometry(0.14, 12, 10));
    const bangL = new THREE.Mesh(bangGeo, hairMat);
    bangL.scale.set(1.35, 0.55, 0.72);
    bangL.position.set(-0.07, 0.455, 0.165);
    bangL.rotation.z = 0.22;
    head.add(bangL);

    const bangR = new THREE.Mesh(bangGeo, hairMat);
    bangR.scale.set(0.95, 0.52, 0.68);
    bangR.position.set(0.135, 0.44, 0.15);
    bangR.rotation.z = -0.35;
    head.add(bangR);

    // Shoulder-length side locks + back hair volume
    const sideLockGeo = trackGeo(new THREE.CapsuleGeometry(0.085, 0.28, 8, 12));
    for (const dir of [-1, 1]) {
      const lock = new THREE.Mesh(sideLockGeo, hairMat);
      lock.position.set(dir * 0.24, 0.16, -0.04);
      lock.rotation.z = dir * 0.12;
      head.add(lock);
    }
    const backHairGeo = trackGeo(new THREE.SphereGeometry(0.26, 16, 12));
    const backHair = new THREE.Mesh(backHairGeo, hairMat);
    backHair.scale.set(1.02, 1.05, 0.65);
    backHair.position.set(0, 0.19, -0.155);
    head.add(backHair);
  } else if (spec.hairStyle === 'shortFade') {
    const fadeGeo = trackGeo(new THREE.CylinderGeometry(0.248, 0.255, 0.145, 20));
    const fade = new THREE.Mesh(fadeGeo, hairMat);
    fade.scale.set(0.97, 1.0, 0.95);
    fade.position.set(0, 0.495, -0.015);
    head.add(fade);

    const crownGeo = trackGeo(new THREE.SphereGeometry(0.252, 18, 10, 0, Math.PI * 2, 0, Math.PI * 0.45));
    const crown = new THREE.Mesh(crownGeo, hairMat);
    crown.scale.set(0.96, 0.42, 0.94);
    crown.position.set(0, 0.555, -0.015);
    head.add(crown);
  } else if (spec.hairStyle === 'darkBun') {
    const capGeo = trackGeo(new THREE.SphereGeometry(0.286, 22, 16, 0, Math.PI * 2, 0, Math.PI * 0.56));
    const cap = new THREE.Mesh(capGeo, hairMat);
    cap.scale.set(0.97, 1.02, 0.97);
    cap.position.set(0, 0.282, -0.01);
    head.add(cap);

    // Smooth side-parted bangs
    const bangGeo = trackGeo(new THREE.SphereGeometry(0.13, 12, 10));
    const bang = new THREE.Mesh(bangGeo, hairMat);
    bang.scale.set(1.45, 0.5, 0.7);
    bang.position.set(0.05, 0.455, 0.165);
    bang.rotation.z = -0.18;
    head.add(bang);

    // High neat bun at back + teal hair tie
    const bunGeo = trackGeo(new THREE.SphereGeometry(0.125, 14, 12));
    const bun = new THREE.Mesh(bunGeo, hairMat);
    bun.position.set(0, 0.43, -0.26);
    head.add(bun);

    const tieGeo = trackGeo(new THREE.TorusGeometry(0.088, 0.02, 8, 16));
    const tie = new THREE.Mesh(tieGeo, makeMat('#14b8a6', 0.45));
    tie.position.set(0, 0.415, -0.20);
    tie.rotation.x = 0.55;
    head.add(tie);
  } else if (spec.hairStyle === 'backwardsCap') {
    // Tousled brown hair tufts peeking under the front & sides of the cap
    const tuftGeo = trackGeo(new THREE.SphereGeometry(0.095, 10, 8));
    for (const [tx, ty, tz, sx] of [
      [-0.12, 0.41, 0.18, 1.1],
      [0.0, 0.42, 0.20, 1.2],
      [0.12, 0.41, 0.18, 1.05],
      [-0.22, 0.34, 0.03, 0.8],
      [0.22, 0.34, 0.03, 0.8],
    ]) {
      const tuft = new THREE.Mesh(tuftGeo, hairMat);
      tuft.scale.set(sx, 0.65, 0.78);
      tuft.position.set(tx, ty, tz);
      head.add(tuft);
    }

    // Backwards baseball cap (visor pointing toward -Z)
    const capMat = makeMat(spec.capColor || '#1e3a5f', 0.62);
    const brimMat = makeMat(spec.brimColor || '#dc2626', 0.58);
    const domeGeo = trackGeo(new THREE.SphereGeometry(0.292, 22, 14, 0, Math.PI * 2, 0, Math.PI * 0.48));
    const dome = new THREE.Mesh(domeGeo, capMat);
    dome.scale.set(0.98, 0.92, 0.98);
    dome.position.set(0, 0.33, -0.005);
    dome.rotation.x = -0.08;
    head.add(dome);

    const buttonGeo = trackGeo(new THREE.SphereGeometry(0.028, 8, 8));
    const button = new THREE.Mesh(buttonGeo, brimMat);
    button.position.set(0, 0.60, -0.03);
    head.add(button);

    const brimGeo = trackGeo(new THREE.BoxGeometry(0.32, 0.028, 0.24));
    const brim = new THREE.Mesh(brimGeo, brimMat);
    brim.position.set(0, 0.37, -0.32);
    brim.rotation.x = 0.08;
    head.add(brim);
  }

  // Natural resting arm pose
  armL.shoulder.rotation.z = -0.12;
  armR.shoulder.rotation.z = 0.12;
  if (spec.prop === 'flask') {
    armR.shoulder.rotation.x = -0.58;
    armR.shoulder.rotation.z = 0.18;
  }

  return {
    root,
    torso,
    head,
    hipL,
    hipR,
    armL: armL.shoulder,
    armR: armR.shoulder,
    hasProp: Boolean(spec.prop),
    phase: spec.phase || 0,
  };
}

const GABLE_FIGURES = [
  {
    name: 'Blonde Woman',
    x: -2.1,
    skin: '#f5cfb3',
    blush: 'rgba(235, 130, 130, 0.28)',
    eyeColor: '#2563eb',
    lashes: true,
    browColor: '#b58b3c',
    mouth: 'smile',
    lipColor: '#b95858',
    hairColor: '#e6be60',
    hairStyle: 'blondeBob',
    outfit: 'sweater',
    topColor: '#2a9d8f',
    accentColor: '#1f7a6f',
    pantsColor: '#264653',
    shoeColor: '#f8fafc',
    soleColor: '#cbd5e1',
    torsoWidth: 0.92,
    phase: 0.0,
  },
  {
    name: 'African Man',
    x: -0.7,
    skin: '#6b3f26',
    blush: null,
    eyeColor: '#2b1b12',
    lashes: false,
    thickBrows: true,
    goatee: true,
    mouth: 'grin',
    hairColor: '#1a1514',
    hairStyle: 'shortFade',
    outfit: 'jacket',
    topColor: '#f5f0e1',
    jacketColor: '#334155',
    sleeveColor: '#334155',
    pantsColor: '#b59b74',
    shoeColor: '#5c3a21',
    soleColor: '#292524',
    torsoWidth: 1.04,
    phase: 1.5,
  },
  {
    name: 'Asian Scientist',
    x: 0.7,
    skin: '#efd0b1',
    blush: 'rgba(230, 140, 140, 0.24)',
    eyeColor: '#231f20',
    lashes: true,
    mouth: 'smile',
    lipColor: '#a84a56',
    glasses: true,
    hairColor: '#181920',
    hairStyle: 'darkBun',
    outfit: 'labcoat',
    topColor: '#0f766e',
    sleeveColor: '#f8fafc',
    pantsColor: '#27272a',
    shoeColor: '#1f2937',
    soleColor: '#4b5563',
    prop: 'flask',
    torsoWidth: 0.92,
    phase: 3.1,
  },
  {
    name: 'College Kid',
    x: 2.1,
    skin: '#f6d2b8',
    blush: 'rgba(235, 145, 130, 0.20)',
    eyeColor: '#3b82f6',
    lashes: false,
    thickBrows: true,
    mouth: 'grin',
    hairColor: '#6b4423',
    hairStyle: 'backwardsCap',
    capColor: '#1e3a5f',
    brimColor: '#dc2626',
    outfit: 'hoodie',
    topColor: '#991b1b',
    accentColor: '#7f1d1d',
    packColor: '#334155',
    pantsColor: '#3b5998',
    shoeColor: '#dc2626',
    soleColor: '#f8fafc',
    torsoWidth: 1.0,
    phase: 4.6,
  },
];

function gableCreateShadowBlobTexture() {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const g = canvas.getContext('2d');
  const r = size * 0.5;
  const grad = g.createRadialGradient(r, r, r * 0.08, r, r, r);
  grad.addColorStop(0.0, 'rgba(17, 24, 39, 0.42)');
  grad.addColorStop(0.55, 'rgba(17, 24, 39, 0.22)');
  grad.addColorStop(0.85, 'rgba(17, 24, 39, 0.06)');
  grad.addColorStop(1.0, 'rgba(17, 24, 39, 0.0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, size, size);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

// Sculpted low-poly shoe loft: connects horizontal superellipse rings (sole -> upper -> collar -> recessed ankle cutout)
// into a single smooth, watertight BufferGeometry with outward normals and a real hollow ankle opening.
function gableBuildLoftGeo(rings, segments = 20, { capTop = false, capBottom = true } = {}) {
  const pos = [];
  const sampleRing = (r) => {
    const pts = new Array(segments);
    const zMid = (r.zBack + r.zFront) * 0.5;
    const halfL = Math.max(0.004, (r.zFront - r.zBack) * 0.5);
    const halfW = Math.max(0.004, r.halfW);
    const exp = 2 / (r.p || 2.2);
    const taper = r.heelTaper || 0; // <0 narrows heel, >0 narrows toe
    const toeLift = r.toeLift || 0;

    for (let k = 0; k < segments; k++) {
      const a = (k / segments) * Math.PI * 2;
      const ca = Math.cos(a);
      const sa = Math.sin(a);
      const sx = Math.sign(ca) * Math.pow(Math.abs(ca), exp);
      const sz = Math.sign(sa) * Math.pow(Math.abs(sa), exp);
      const widthMod = 1 + taper * sz;
      const x = sx * halfW * widthMod;
      const z = zMid + sz * halfL;
      const y = r.y + (sz > 0 ? toeLift * sz * sz : 0);
      pts[k] = [x, y, z];
    }
    return pts;
  };

  const sampled = rings.map(sampleRing);

  for (let ri = 0; ri < sampled.length - 1; ri++) {
    const r0 = sampled[ri];
    const r1 = sampled[ri + 1];
    for (let k = 0; k < segments; k++) {
      const kn = (k + 1) % segments;
      const p00 = r0[k];
      const p01 = r0[kn];
      const p10 = r1[k];
      const p11 = r1[kn];
      pos.push(
        p00[0], p00[1], p00[2],
        p10[0], p10[1], p10[2],
        p01[0], p01[1], p01[2],
        p10[0], p10[1], p10[2],
        p11[0], p11[1], p11[2],
        p01[0], p01[1], p01[2]
      );
    }
  }

  if (capBottom && sampled.length > 0) {
    const bot = sampled[0];
    const r = rings[0];
    const cz = (r.zBack + r.zFront) * 0.5;
    for (let k = 0; k < segments; k++) {
      const kn = (k + 1) % segments;
      const p0 = bot[k];
      const p1 = bot[kn];
      pos.push(0, r.y, cz, p0[0], p0[1], p0[2], p1[0], p1[1], p1[2]);
    }
  }

  if (capTop && sampled.length > 0) {
    const top = sampled[sampled.length - 1];
    const r = rings[rings.length - 1];
    const cz = (r.zBack + r.zFront) * 0.5;
    for (let k = 0; k < segments; k++) {
      const kn = (k + 1) % segments;
      const p0 = top[k];
      const p1 = top[kn];
      pos.push(0, r.y, cz, p1[0], p1[1], p1[2], p0[0], p0[1], p0[2]);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.computeVertexNormals();
  return geo;
}

// Build a complete sculpted showcase shoe (separate sole + lofted upper with hollow ankle socket + optional detail).
function gableCreateShoe(spec, disposables) {
  const trackGeo = (g) => { disposables.geometries.push(g); return g; };
  const trackMat = (m) => { disposables.materials.push(m); return m; };
  const makeMat = (color, roughness = 0.58, metalness = 0.04) =>
    trackMat(new THREE.MeshStandardMaterial({ color, roughness, metalness }));

  const group = new THREE.Group();
  const upperMat = makeMat(spec.color, spec.roughness !== undefined ? spec.roughness : 0.55, spec.metalness || 0.03);
  const soleMat = makeMat(spec.soleColor || '#f1f5f9', 0.75, 0.02);
  const linerMat = makeMat('#1c1917', 0.9, 0.0);

  const soleH = spec.soleH || 0.045;
  const zB = spec.zBack !== undefined ? spec.zBack : -0.18;
  const zF = spec.zFront !== undefined ? spec.zFront : 0.25;
  const w = spec.halfW || 0.135;
  const p = spec.p || 2.4;
  const heelTaper = spec.heelTaper || 0.08;
  const toeLift = spec.toeLift || 0.0;
  const segs = spec.segments || 20;

  // 1. Sole (slightly wider footprint than upper, optional heel notch or platform stack)
  const soleExp = spec.soleExpand !== undefined ? spec.soleExpand : 0.012;
  const soleRings = [
    { y: 0.0, zBack: zB - soleExp * 0.6, zFront: zF + soleExp, halfW: w + soleExp, p, heelTaper, toeLift: toeLift * 0.6 },
    { y: soleH * 0.5, zBack: zB - soleExp, zFront: zF + soleExp * 1.1, halfW: w + soleExp * 1.05, p, heelTaper, toeLift: toeLift * 0.8 },
    { y: soleH, zBack: zB - soleExp * 0.5, zFront: zF + soleExp * 0.8, halfW: w + soleExp * 0.8, p, heelTaper, toeLift },
  ];
  const soleGeo = trackGeo(gableBuildLoftGeo(soleRings, segs, { capTop: true, capBottom: true }));
  group.add(new THREE.Mesh(soleGeo, soleMat));

  // Optional distinct stacked heel block under the back of the sole
  if (spec.heelBlock) {
    const hbH = spec.heelBlock;
    const hbGeo = trackGeo(
      gableBuildLoftGeo(
        [
          { y: 0, zBack: zB - soleExp * 0.5, zFront: zB + 0.14, halfW: w * 0.92, p: 2.8 },
          { y: soleH + hbH, zBack: zB - soleExp * 0.3, zFront: zB + 0.13, halfW: w * 0.9, p: 2.8 },
        ],
        14,
        { capTop: true, capBottom: true }
      )
    );
    const hbMesh = new THREE.Mesh(hbGeo, makeMat(spec.heelColor || '#292524', 0.7));
    group.add(hbMesh);
  }

  // 2. Upper + sculpted hollow ankle socket
  const baseRings = spec.rings.map((r) => ({
    y: soleH + r[0],
    zBack: r[1],
    zFront: r[2],
    halfW: r[3],
    p: r[4] !== undefined ? r[4] : p,
    heelTaper: r[5] !== undefined ? r[5] : heelTaper,
    toeLift: r[6] !== undefined ? r[6] : toeLift * 0.4,
  }));

  const topR = baseRings[baseRings.length - 1];
  const sockBack = spec.sockBack !== undefined ? spec.sockBack : topR.zBack + 0.025;
  const sockFront = spec.sockFront !== undefined ? spec.sockFront : Math.min(topR.zFront - 0.025, sockBack + 0.19);
  const sockW = Math.max(0.035, topR.halfW * (spec.sockScale || 0.72));
  const sockDepth = spec.sockDepth !== undefined ? spec.sockDepth : Math.min(0.11, (topR.y - soleH) * 0.62);

  // Continue ring list inward across the collar lip and down into the ankle cutout
  const upperRings = [
    ...baseRings,
    { y: topR.y, zBack: sockBack, zFront: sockFront, halfW: sockW, p: 2.2 },
    { y: Math.max(soleH + 0.015, topR.y - sockDepth), zBack: sockBack + 0.01, zFront: sockFront - 0.01, halfW: sockW * 0.88, p: 2.2 },
  ];
  const upperGeo = trackGeo(gableBuildLoftGeo(upperRings, segs, { capTop: true, capBottom: false }));
  group.add(new THREE.Mesh(upperGeo, upperMat));

  // Dark insole / ankle socket plug at the bottom of the cutout so the opening reads crisply
  const plugY = Math.max(soleH + 0.02, topR.y - sockDepth + 0.008);
  const plugZ = (sockBack + sockFront) * 0.5;
  const plugLen = Math.max(0.04, (sockFront - sockBack) * 0.46);
  const plugGeo = trackGeo(new THREE.CircleGeometry(1, 16));
  const plug = new THREE.Mesh(plugGeo, linerMat);
  plug.rotation.x = -Math.PI / 2;
  plug.scale.set(sockW * 0.88, plugLen, 1);
  plug.position.set(0, plugY, plugZ);
  group.add(plug);

  // 3. Optional sculpted style details (1-2 clean pieces max)
  if (spec.detail === 'toecap') {
    const capGeo = trackGeo(new THREE.SphereGeometry(w * 0.92, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.52));
    const cap = new THREE.Mesh(capGeo, soleMat);
    cap.scale.set(0.98, 0.56, 0.92);
    cap.position.set(0, soleH + 0.01, zF - 0.075);
    group.add(cap);
  } else if (spec.detail === 'tongue') {
    const tGeo = trackGeo(new THREE.BoxGeometry(sockW * 1.45, 0.10, 0.028));
    const tMesh = new THREE.Mesh(tGeo, upperMat);
    tMesh.position.set(0, topR.y + 0.015, sockFront + 0.012);
    tMesh.rotation.x = -0.22;
    group.add(tMesh);
  } else if (spec.detail === 'saddle') {
    const sGeo = trackGeo(new THREE.BoxGeometry(w * 1.96, 0.032, 0.075));
    const sMesh = new THREE.Mesh(sGeo, makeMat(spec.accentColor || '#14532d', 0.5));
    sMesh.position.set(0, topR.y - 0.005, sockFront + 0.035);
    group.add(sMesh);
  } else if (spec.detail === 'strap') {
    const stGeo = trackGeo(new THREE.TorusGeometry(sockW * 1.08, 0.014, 8, 16, Math.PI));
    const stMesh = new THREE.Mesh(stGeo, upperMat);
    stMesh.position.set(0, topR.y - 0.008, (sockBack + sockFront) * 0.5 + 0.02);
    group.add(stMesh);
  } else if (spec.detail === 'cuff') {
    const cuffGeo = trackGeo(
      gableBuildLoftGeo(
        [
          { y: topR.y - 0.075, zBack: topR.zBack - 0.022, zFront: topR.zFront + 0.022, halfW: topR.halfW + 0.024, p: 2.3 },
          { y: topR.y + 0.01, zBack: topR.zBack - 0.028, zFront: topR.zFront + 0.028, halfW: topR.halfW + 0.028, p: 2.3 },
          { y: topR.y + 0.01, zBack: sockBack, zFront: sockFront, halfW: sockW, p: 2.2 },
        ],
        18,
        { capTop: false, capBottom: true }
      )
    );
    group.add(new THREE.Mesh(cuffGeo, makeMat(spec.accentColor || '#581c87', 0.65)));
  } else if (spec.detail === 'paddedCollar') {
    const colGeo = trackGeo(new THREE.TorusGeometry((sockW + topR.halfW) * 0.5, 0.026, 10, 18));
    const col = new THREE.Mesh(colGeo, makeMat(spec.accentColor || '#451a03', 0.72));
    col.rotation.x = Math.PI / 2;
    col.scale.set(1.0, ((topR.zFront - topR.zBack) * 0.5) / topR.halfW, 1.0);
    col.position.set(0, topR.y, (topR.zBack + topR.zFront) * 0.5);
    group.add(col);
  } else if (spec.detail === 'mocRim') {
    const rimGeo = trackGeo(new THREE.TorusGeometry(w * 0.74, 0.013, 8, 18));
    const rim = new THREE.Mesh(rimGeo, makeMat('#fff1f2', 0.75));
    rim.rotation.x = Math.PI / 2;
    rim.scale.set(1.0, 1.25, 1.0);
    rim.position.set(0, soleH + 0.115, 0.06);
    group.add(rim);
  } else if (spec.detail === 'soleRidge') {
    const ridgeGeo = trackGeo(
      gableBuildLoftGeo(
        [
          { y: 0.0, zBack: zB - 0.022, zFront: zF + 0.025, halfW: w + 0.022, p: 2.2, heelTaper: 0.06 },
          { y: soleH * 0.55, zBack: zB - 0.032, zFront: zF + 0.036, halfW: w + 0.03, p: 2.2, heelTaper: 0.06 },
          { y: soleH * 1.05, zBack: zB - 0.015, zFront: zF + 0.018, halfW: w + 0.015, p: 2.2, heelTaper: 0.06 },
        ],
        20,
        { capTop: true, capBottom: true }
      )
    );
    group.add(new THREE.Mesh(ridgeGeo, makeMat('#e2e8f0', 0.65)));
  }

  return group;
}

// 20 distinct sculpted shoe shapes in 20 unmistakable crayon colors (2 rows of 10 in front of the minifigures)
const GABLE_SHOES = [
  // Row 1 (back row, #1-#10)
  {
    name: 'Red — Loaf Dome',
    color: '#dc2626',
    soleColor: '#f8fafc',
    soleH: 0.042,
    zBack: -0.17, zFront: 0.24, halfW: 0.135, p: 2.0,
    rings: [
      [0.0, -0.17, 0.24, 0.135, 2.0],
      [0.06, -0.165, 0.23, 0.13, 2.0],
      [0.12, -0.15, 0.19, 0.115, 2.0],
      [0.16, -0.135, 0.09, 0.098, 2.0],
    ],
  },
  {
    name: 'Orange — Frankenstein Boot',
    color: '#ea580c',
    soleColor: '#1f2937',
    soleH: 0.075,
    soleExpand: 0.018,
    zBack: -0.18, zFront: 0.24, halfW: 0.145, p: 5.5, heelTaper: 0.0,
    rings: [
      [0.0, -0.18, 0.24, 0.145, 5.5],
      [0.12, -0.178, 0.235, 0.143, 5.0],
      [0.18, -0.17, 0.19, 0.138, 4.5],
      [0.29, -0.165, 0.075, 0.125, 4.2],
      [0.32, -0.158, 0.068, 0.118, 3.8],
    ],
  },
  {
    name: 'Yellow — Classic Sneaker',
    color: '#eab308',
    soleColor: '#f8fafc',
    soleH: 0.046,
    zBack: -0.18, zFront: 0.26, halfW: 0.13, p: 2.5,
    detail: 'toecap',
    rings: [
      [0.0, -0.18, 0.255, 0.13, 2.5],
      [0.07, -0.175, 0.235, 0.125, 2.5],
      [0.12, -0.165, 0.13, 0.112, 2.4],
      [0.165, -0.155, 0.065, 0.102, 2.3],
    ],
  },
  {
    name: 'Lime — High-Top',
    color: '#84cc16',
    soleColor: '#f8fafc',
    soleH: 0.052,
    zBack: -0.18, zFront: 0.25, halfW: 0.132, p: 2.6,
    detail: 'tongue',
    rings: [
      [0.0, -0.18, 0.25, 0.132, 2.6],
      [0.08, -0.175, 0.23, 0.126, 2.6],
      [0.14, -0.165, 0.12, 0.115, 2.5],
      [0.28, -0.155, 0.065, 0.106, 2.4],
    ],
  },
  {
    name: 'Green — Penny Loafer',
    color: '#16a34a',
    soleColor: '#422006',
    soleH: 0.032,
    zBack: -0.18, zFront: 0.26, halfW: 0.126, p: 2.4,
    detail: 'saddle', accentColor: '#14532d',
    sockBack: -0.145, sockFront: 0.08, sockScale: 0.78, sockDepth: 0.075,
    rings: [
      [0.0, -0.18, 0.26, 0.126, 2.4],
      [0.065, -0.175, 0.245, 0.12, 2.4],
      [0.115, -0.165, 0.15, 0.108, 2.3],
    ],
  },
  {
    name: 'Teal — Dutch Clog',
    color: '#0d9488',
    soleColor: '#d6d3d1',
    soleH: 0.055,
    toeLift: 0.035,
    zBack: -0.17, zFront: 0.25, halfW: 0.148, p: 2.0, heelTaper: 0.14,
    sockBack: -0.14, sockFront: 0.04, sockScale: 0.76,
    rings: [
      [0.0, -0.17, 0.25, 0.148, 2.0],
      [0.085, -0.165, 0.24, 0.145, 2.0],
      [0.145, -0.155, 0.18, 0.125, 2.0],
    ],
  },
  {
    name: 'Cyan — Running Shoe',
    color: '#06b6d4',
    soleColor: '#f8fafc',
    soleH: 0.062,
    toeLift: 0.05,
    zBack: -0.19, zFront: 0.28, halfW: 0.132, p: 2.2, heelTaper: 0.06,
    rings: [
      [0.0, -0.19, 0.275, 0.132, 2.2],
      [0.055, -0.185, 0.24, 0.122, 2.2],
      [0.11, -0.17, 0.12, 0.106, 2.2],
      [0.155, -0.155, 0.05, 0.095, 2.2],
    ],
  },
  {
    name: 'Sky Blue — Rain Boot',
    color: '#38bdf8',
    soleColor: '#1e293b',
    soleH: 0.048,
    heelBlock: 0.015,
    zBack: -0.17, zFront: 0.25, halfW: 0.135, p: 2.2,
    rings: [
      [0.0, -0.17, 0.25, 0.135, 2.2],
      [0.09, -0.165, 0.23, 0.128, 2.2],
      [0.16, -0.155, 0.095, 0.115, 2.1],
      [0.39, -0.15, 0.085, 0.118, 2.0],
    ],
  },
  {
    name: 'Royal Blue — Skate Shoe',
    color: '#2563eb',
    soleColor: '#e7e5e4',
    soleH: 0.062,
    soleExpand: 0.015,
    zBack: -0.18, zFront: 0.24, halfW: 0.152, p: 2.8,
    rings: [
      [0.0, -0.18, 0.24, 0.152, 2.8],
      [0.075, -0.176, 0.228, 0.148, 2.7],
      [0.13, -0.165, 0.14, 0.135, 2.6],
      [0.165, -0.155, 0.075, 0.122, 2.5],
    ],
  },
  {
    name: 'Indigo — Chelsea Boot',
    color: '#4f46e5',
    soleColor: '#1e1b4b',
    soleH: 0.038,
    heelBlock: 0.025,
    zBack: -0.18, zFront: 0.27, halfW: 0.122, p: 2.2, heelTaper: -0.05,
    rings: [
      [0.0, -0.18, 0.27, 0.122, 2.2],
      [0.07, -0.175, 0.245, 0.115, 2.2],
      [0.13, -0.16, 0.09, 0.102, 2.2],
      [0.27, -0.15, 0.065, 0.095, 2.1],
    ],
  },

  // Row 2 (front row, #11-#20)
  {
    name: 'Purple — Clash Fantasy Boot',
    color: '#9333ea',
    soleColor: '#292524',
    soleH: 0.055,
    zBack: -0.18, zFront: 0.26, halfW: 0.145, p: 2.2, heelTaper: 0.12,
    detail: 'cuff', accentColor: '#581c87',
    rings: [
      [0.0, -0.18, 0.26, 0.145, 2.2],
      [0.095, -0.175, 0.245, 0.142, 2.2],
      [0.16, -0.16, 0.105, 0.12, 2.2],
      [0.31, -0.155, 0.085, 0.118, 2.2],
    ],
  },
  {
    name: 'Magenta — Mary Jane Flat',
    color: '#d946ef',
    soleColor: '#3b0764',
    soleH: 0.024,
    zBack: -0.17, zFront: 0.24, halfW: 0.122, p: 2.1,
    detail: 'strap',
    sockBack: -0.14, sockFront: 0.11, sockScale: 0.8, sockDepth: 0.055,
    rings: [
      [0.0, -0.17, 0.24, 0.122, 2.1],
      [0.05, -0.165, 0.23, 0.118, 2.1],
      [0.088, -0.158, 0.16, 0.11, 2.1],
    ],
  },
  {
    name: 'Pink — Platform Creeper',
    color: '#f472b6',
    soleColor: '#1f2937',
    soleH: 0.115,
    soleExpand: 0.015,
    zBack: -0.175, zFront: 0.245, halfW: 0.138, p: 2.4,
    rings: [
      [0.0, -0.175, 0.245, 0.138, 2.4],
      [0.065, -0.17, 0.23, 0.132, 2.3],
      [0.125, -0.158, 0.14, 0.115, 2.2],
      [0.155, -0.148, 0.075, 0.104, 2.2],
    ],
  },
  {
    name: 'Coral — Moccasin',
    color: '#fb7185',
    soleColor: '#a8a29e',
    soleH: 0.028,
    zBack: -0.175, zFront: 0.245, halfW: 0.136, p: 3.0,
    detail: 'mocRim',
    sockBack: -0.145, sockFront: 0.075, sockScale: 0.78, sockDepth: 0.075,
    rings: [
      [0.0, -0.175, 0.245, 0.136, 3.0],
      [0.07, -0.17, 0.235, 0.132, 3.0],
      [0.115, -0.16, 0.175, 0.122, 2.8],
    ],
  },
  {
    name: 'Brown — Work Boot',
    color: '#92400e',
    soleColor: '#451a03',
    soleH: 0.06,
    heelBlock: 0.02,
    zBack: -0.18, zFront: 0.255, halfW: 0.144, p: 2.5,
    detail: 'paddedCollar', accentColor: '#292524',
    rings: [
      [0.0, -0.18, 0.255, 0.144, 2.5],
      [0.10, -0.175, 0.24, 0.138, 2.4],
      [0.16, -0.165, 0.11, 0.124, 2.4],
      [0.29, -0.155, 0.075, 0.118, 2.3],
    ],
  },
  {
    name: 'Tan — Desert Chukka',
    color: '#d6b37c',
    soleColor: '#b49463',
    soleH: 0.044,
    zBack: -0.18, zFront: 0.26, halfW: 0.13, p: 2.3,
    rings: [
      [0.0, -0.18, 0.26, 0.13, 2.3],
      [0.07, -0.175, 0.24, 0.124, 2.3],
      [0.135, -0.165, 0.12, 0.112, 2.2],
      [0.22, -0.155, 0.065, 0.104, 2.2],
    ],
  },
  {
    name: 'Gold — Pointed Dress Shoe',
    color: '#ca8a04',
    soleColor: '#292524',
    soleH: 0.03,
    heelBlock: 0.022,
    zBack: -0.18, zFront: 0.31, halfW: 0.118, p: 1.9, heelTaper: -0.22,
    sockBack: -0.15, sockFront: 0.06, sockScale: 0.78, sockDepth: 0.07,
    rings: [
      [0.0, -0.18, 0.31, 0.118, 1.9, -0.22],
      [0.055, -0.175, 0.285, 0.112, 1.9, -0.22],
      [0.115, -0.162, 0.13, 0.098, 2.0, -0.1],
    ],
  },
  {
    name: 'Silver — Sci-Fi Armor Boot',
    color: '#94a3b8',
    soleColor: '#0f172a',
    soleH: 0.068,
    roughness: 0.32, metalness: 0.45,
    segments: 10,
    zBack: -0.18, zFront: 0.25, halfW: 0.142, p: 4.5,
    rings: [
      [0.0, -0.18, 0.25, 0.142, 4.5],
      [0.11, -0.175, 0.235, 0.138, 4.5],
      [0.19, -0.16, 0.12, 0.128, 4.2],
      [0.34, -0.15, 0.09, 0.132, 4.0],
    ],
  },
  {
    name: 'White — Chunky Dad Sneaker',
    color: '#f8fafc',
    soleColor: '#cbd5e1',
    soleH: 0.082,
    toeLift: 0.03,
    zBack: -0.19, zFront: 0.26, halfW: 0.148, p: 2.2,
    detail: 'soleRidge',
    rings: [
      [0.0, -0.19, 0.255, 0.144, 2.2],
      [0.065, -0.185, 0.235, 0.136, 2.2],
      [0.13, -0.17, 0.135, 0.12, 2.2],
      [0.175, -0.155, 0.065, 0.108, 2.2],
    ],
  },
  {
    name: 'Charcoal — Combat Boot',
    color: '#334155',
    soleColor: '#09090b',
    soleH: 0.068,
    soleExpand: 0.02,
    heelBlock: 0.024,
    zBack: -0.185, zFront: 0.26, halfW: 0.142, p: 2.9,
    rings: [
      [0.0, -0.185, 0.26, 0.142, 2.9],
      [0.10, -0.18, 0.245, 0.136, 2.8],
      [0.165, -0.17, 0.105, 0.122, 2.6],
      [0.38, -0.16, 0.08, 0.116, 2.4],
    ],
  },
];

// Sculpted foam-head loft: connects horizontal superellipse rings with optional front smile-curve
// and Z-offset (for Muppet jaw underbite/overbite, cheek fullness, and curved 3D mouth slits).
function gableBuildHeadLoftGeo(rings, segments = 20, { capBottom = true, capTop = true } = {}) {
  const pos = [];
  const sampleRing = (r) => {
    const pts = new Array(segments);
    const rx = Math.max(0.004, r.rx);
    const rz = Math.max(0.004, r.rz);
    const exp = 2 / (r.p || 2.2);
    const zOff = r.zOff || 0;
    const smile = r.smile || 0; // >0 curves mouth corners up on front (+Z), <0 curves down

    for (let k = 0; k < segments; k++) {
      const a = (k / segments) * Math.PI * 2;
      const ca = Math.cos(a);
      const sa = Math.sin(a);
      const sx = Math.sign(ca) * Math.pow(Math.abs(ca), exp);
      const sz = Math.sign(sa) * Math.pow(Math.abs(sa), exp);
      const x = sx * rx;
      const z = zOff + sz * rz;
      const frontWeight = sz > 0 ? sz : 0;
      const y = r.y + smile * frontWeight * (sx * sx - 0.35);
      pts[k] = [x, y, z];
    }
    return pts;
  };

  const sampled = rings.map(sampleRing);

  for (let ri = 0; ri < sampled.length - 1; ri++) {
    const r0 = sampled[ri];
    const r1 = sampled[ri + 1];
    for (let k = 0; k < segments; k++) {
      const kn = (k + 1) % segments;
      const p00 = r0[k];
      const p01 = r0[kn];
      const p10 = r1[k];
      const p11 = r1[kn];
      pos.push(
        p00[0], p00[1], p00[2],
        p10[0], p10[1], p10[2],
        p01[0], p01[1], p01[2],
        p10[0], p10[1], p10[2],
        p11[0], p11[1], p11[2],
        p01[0], p01[1], p01[2]
      );
    }
  }

  if (capBottom && sampled.length > 0) {
    const bot = sampled[0];
    const r = rings[0];
    const cz = r.zOff || 0;
    for (let k = 0; k < segments; k++) {
      const kn = (k + 1) % segments;
      const p0 = bot[k];
      const p1 = bot[kn];
      pos.push(0, r.y, cz, p0[0], p0[1], p0[2], p1[0], p1[1], p1[2]);
    }
  }

  if (capTop && sampled.length > 0) {
    const top = sampled[sampled.length - 1];
    const r = rings[rings.length - 1];
    const cz = r.zOff || 0;
    for (let k = 0; k < segments; k++) {
      const kn = (k + 1) % segments;
      const p0 = top[k];
      const p1 = top[kn];
      pos.push(0, r.y, cz, p1[0], p1[1], p1[2], p0[0], p0[1], p0[2]);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.computeVertexNormals();
  return geo;
}

// Build a bare sculpted LEGO-meets-Muppet foam head with 3D-built mouth geometry (no hair).
function gableCreateHead(spec, disposables) {
  const trackGeo = (g) => { disposables.geometries.push(g); return g; };
  const trackMat = (m) => { disposables.materials.push(m); return m; };
  const makeMat = (color, roughness = 0.65, metalness = 0.02) =>
    trackMat(new THREE.MeshStandardMaterial({ color, roughness, metalness }));

  const group = new THREE.Group();
  const foamMat = makeMat(spec.color, spec.roughness !== undefined ? spec.roughness : 0.68, spec.metalness || 0.02);
  const mouthInnerMat = makeMat('#450a0a', 0.92, 0.0);
  const tongueMat = makeMat('#f472b6', 0.65, 0.0);
  const whiteMat = makeMat('#f8fafc', 0.35, 0.02);
  const darkMat = makeMat('#111827', 0.35, 0.05);
  const segs = spec.segments || 20;

  const yM = spec.mouthY !== undefined ? spec.mouthY : 0.14;
  const gap = spec.mouthGap !== undefined ? spec.mouthGap : 0.016;
  const smile = spec.smile || 0;
  const jawZ = spec.jawZ || 0;
  const openAng = spec.openAngle || 0; // hinges upper cranium open around back of mouth

  // 1. Lower jaw / chin half (from chin up to mouth seam)
  const lowerRings = spec.lowerRings.map((r, idx) => ({
    y: r[0],
    rx: r[1],
    rz: r[2],
    p: r[3] !== undefined ? r[3] : (spec.p || 2.3),
    zOff: (r[4] || 0) + jawZ,
    smile: idx === spec.lowerRings.length - 1 ? smile : 0,
  }));
  const lowerGeo = trackGeo(gableBuildHeadLoftGeo(lowerRings, segs, { capBottom: true, capTop: true }));
  group.add(new THREE.Mesh(lowerGeo, foamMat));

  // 2. Dark recessed inner mouth core sitting inside the seam between lower jaw and upper head
  const seamLow = lowerRings[lowerRings.length - 1];
  const seamUp = spec.upperRings[0];
  const coreRx = Math.min(seamLow.rx, seamUp[1]) * 0.88;
  const coreRz = Math.min(seamLow.rz, seamUp[2]) * 0.88;
  const coreH = Math.max(0.035, gap + openAng * 0.18 + 0.025);
  const coreGeo = trackGeo(
    gableBuildHeadLoftGeo(
      [
        { y: yM - 0.018, rx: coreRx, rz: coreRz, p: spec.p || 2.3, zOff: jawZ * 0.5 - 0.01 },
        { y: yM + coreH, rx: coreRx, rz: coreRz, p: spec.p || 2.3, zOff: -0.01 },
      ],
      segs,
      { capBottom: true, capTop: true }
    )
  );
  group.add(new THREE.Mesh(coreGeo, mouthInnerMat));

  // Optional pink Muppet tongue inside open mouths
  if (spec.tongue) {
    const tGeo = trackGeo(new THREE.SphereGeometry(coreRx * 0.52, 12, 8));
    const tMesh = new THREE.Mesh(tGeo, tongueMat);
    tMesh.scale.set(1.0, 0.28, 1.15);
    tMesh.position.set(0, yM + 0.008, coreRz * 0.35 + jawZ * 0.5);
    group.add(tMesh);
  }

  // 3. Upper head half (hinged at back of mouth so open Muppet mouths literally pivot open!)
  const upperPivot = new THREE.Group();
  const hingeZ = -coreRz * 0.65;
  upperPivot.position.set(0, yM + gap, hingeZ);
  upperPivot.rotation.x = -openAng;
  group.add(upperPivot);

  const upperRings = spec.upperRings.map((r, idx) => ({
    y: r[0] - (yM + gap),
    rx: r[1],
    rz: r[2],
    p: r[3] !== undefined ? r[3] : (spec.p || 2.3),
    zOff: (r[4] || 0) - hingeZ,
    smile: idx === 0 ? smile : 0,
  }));
  const upperGeo = trackGeo(gableBuildHeadLoftGeo(upperRings, segs, { capBottom: true, capTop: true }));
  upperPivot.add(new THREE.Mesh(upperGeo, foamMat));

  // Helper to attach upper-face features in head-local coordinates (converted to upperPivot local space)
  const addUpper = (obj, x, y, z) => {
    obj.position.set(x, y - (yM + gap), z - hingeZ);
    upperPivot.add(obj);
    return obj;
  };

  // 4. Minimal sculpted eyes (attached to upperPivot so they ride with hinged Muppet mouths!)
  const eyeY = spec.eyeY !== undefined ? spec.eyeY : yM + 0.14;
  const eyeX = spec.eyeX !== undefined ? spec.eyeX : 0.062;
  const eyeZ = spec.eyeZ !== undefined ? spec.eyeZ : seamUp[2] * 0.94;
  const eyeStyle = spec.eyeStyle || 'muppet';

  if (eyeStyle === 'bead') {
    const bGeo = trackGeo(new THREE.SphereGeometry(spec.eyeR || 0.026, 10, 8));
    for (const dir of [-1, 1]) {
      const b = new THREE.Mesh(bGeo, darkMat);
      b.scale.set(1.0, 1.18, 0.72);
      addUpper(b, dir * eyeX, eyeY, eyeZ);
    }
  } else if (eyeStyle === 'slit') {
    const sGeo = trackGeo(new THREE.BoxGeometry(0.052, 0.016, 0.018));
    for (const dir of [-1, 1]) {
      addUpper(new THREE.Mesh(sGeo, darkMat), dir * eyeX, eyeY, eyeZ);
    }
  } else if (eyeStyle === 'glassesOnly') {
    // Dr. Bunsen style: minimal round spectacles, no eyeballs needed!
    const rimMat = makeMat('#1f2937', 0.35, 0.35);
    const rimGeo = trackGeo(new THREE.TorusGeometry(0.052, 0.01, 8, 18));
    for (const dir of [-1, 1]) {
      addUpper(new THREE.Mesh(rimGeo, rimMat), dir * 0.066, eyeY, eyeZ + 0.018);
    }
    const brGeo = trackGeo(new THREE.BoxGeometry(0.032, 0.012, 0.012));
    addUpper(new THREE.Mesh(brGeo, rimMat), 0, eyeY + 0.004, eyeZ + 0.022);
  } else if (eyeStyle === 'browsOnly') {
    // Swedish Chef style: bushy sculpted brow ridge hiding the eyes
    const browGeo = trackGeo(new THREE.CapsuleGeometry(0.028, 0.18, 6, 10));
    const brow = new THREE.Mesh(browGeo, makeMat('#fef3c7', 0.8));
    brow.rotation.z = Math.PI / 2;
    addUpper(brow, 0, eyeY + 0.015, eyeZ + 0.022);
  } else {
    // Muppet white dome eyes + dark pupils (+ optional heavy half-closed eyelids)
    const eR = spec.eyeR || 0.044;
    const wGeo = trackGeo(new THREE.SphereGeometry(eR, 14, 12));
    const pGeo = trackGeo(new THREE.SphereGeometry(eR * 0.44, 10, 8));
    const lidGeo = spec.lids
      ? trackGeo(new THREE.SphereGeometry(eR * 1.07, 14, 10, 0, Math.PI * 2, 0, Math.PI * spec.lids))
      : null;

    for (const dir of [-1, 1]) {
      const ew = new THREE.Mesh(wGeo, whiteMat);
      ew.scale.set(1.0, 1.04, 0.82);
      addUpper(ew, dir * eyeX, eyeY, eyeZ);

      const ep = new THREE.Mesh(pGeo, darkMat);
      ep.scale.set(1.0, 1.0, 0.65);
      addUpper(ep, dir * (eyeX * 0.94), eyeY - (spec.lids ? eR * 0.14 : 0), eyeZ + eR * 0.72);

      if (lidGeo) {
        const lid = new THREE.Mesh(lidGeo, foamMat);
        lid.scale.set(1.0, 1.04, 0.85);
        lid.rotation.x = 0.15;
        addUpper(lid, dir * eyeX, eyeY, eyeZ);
      }
    }
  }

  // Optional unibrow / bold brow bar
  if (spec.browBar) {
    const bbGeo = trackGeo(new THREE.BoxGeometry(eyeX * 2.7, 0.028, 0.032));
    const bbMat = makeMat(spec.browColor || '#1f2937', 0.75);
    addUpper(new THREE.Mesh(bbGeo, bbMat), 0, eyeY + (spec.eyeR || 0.04) + 0.022, eyeZ + 0.018);
  }

  // 5. Optional sculpted Muppet foam nose (omitted on minimalist LEGO/Bunsen heads!)
  if (spec.nose) {
    const nMat = spec.noseColor ? makeMat(spec.noseColor, 0.65) : foamMat;
    if (spec.nose === 'oval') {
      // Ernie horizontal oval foam nose
      const nGeo = trackGeo(new THREE.SphereGeometry(0.052, 12, 10));
      const n = new THREE.Mesh(nGeo, nMat);
      n.scale.set(1.15, 0.78, 1.0);
      addUpper(n, 0, eyeY - 0.052, eyeZ + 0.028);
    } else if (spec.nose === 'tallOval') {
      // Bert vertical oval foam nose
      const nGeo = trackGeo(new THREE.CapsuleGeometry(0.036, 0.075, 6, 10));
      addUpper(new THREE.Mesh(nGeo, nMat), 0, eyeY - 0.055, eyeZ + 0.026);
    } else if (spec.nose === 'hook') {
      // Statler / Waldorf / Swedish Chef protruding curved foam nose
      const nGeo = trackGeo(new THREE.CapsuleGeometry(0.038, 0.085, 6, 10));
      const n = new THREE.Mesh(nGeo, nMat);
      n.rotation.x = 0.62;
      addUpper(n, 0, eyeY - 0.058, eyeZ + 0.052);
    } else if (spec.nose === 'ridge') {
      // Subtle sculpted bridge nose
      const nGeo = trackGeo(new THREE.BoxGeometry(0.032, 0.068, 0.036));
      const n = new THREE.Mesh(nGeo, nMat);
      n.rotation.x = -0.18;
      addUpper(n, 0, eyeY - 0.045, eyeZ + 0.018);
    }
  }

  return group;
}

// 20 distinct sculpted LEGO-meets-Muppet bare heads in the same 20 crayon colors (floating above the 20 shoes)
const GABLE_HEADS = [
  // Back Row (#1-#10)
  {
    name: 'Red — LEGO Cylinder',
    color: '#dc2626',
    p: 2.0, mouthY: 0.13, mouthGap: 0.012, smile: 0.022,
    eyeStyle: 'bead', eyeX: 0.062, eyeY: 0.27, eyeR: 0.025,
    lowerRings: [
      [0.0, 0.125, 0.125], [0.035, 0.155, 0.155], [0.13, 0.16, 0.16],
    ],
    upperRings: [
      [0.142, 0.16, 0.16], [0.35, 0.16, 0.16], [0.39, 0.13, 0.13], [0.405, 0.07, 0.07],
    ],
  },
  {
    name: 'Orange — Ernie Football',
    color: '#ea580c',
    p: 2.0, mouthY: 0.13, mouthGap: 0.018, smile: 0.032, openAngle: 0.18, tongue: true,
    eyeStyle: 'muppet', eyeX: 0.048, eyeY: 0.255, eyeR: 0.042, nose: 'oval', noseColor: '#f97316',
    lowerRings: [
      [0.0, 0.12, 0.10], [0.05, 0.185, 0.15], [0.13, 0.215, 0.168],
    ],
    upperRings: [
      [0.148, 0.215, 0.168], [0.24, 0.21, 0.165], [0.32, 0.165, 0.135], [0.355, 0.085, 0.075],
    ],
  },
  {
    name: 'Yellow — Tall Bert Tube',
    color: '#eab308',
    p: 2.1, mouthY: 0.13, mouthGap: 0.014, smile: -0.008,
    eyeStyle: 'muppet', eyeX: 0.042, eyeY: 0.31, eyeR: 0.038, lids: 0.42, browBar: true, nose: 'tallOval', noseColor: '#f59e0b',
    lowerRings: [
      [0.0, 0.10, 0.10], [0.045, 0.125, 0.125], [0.13, 0.13, 0.13],
    ],
    upperRings: [
      [0.144, 0.13, 0.13], [0.41, 0.126, 0.126], [0.47, 0.10, 0.10], [0.495, 0.045, 0.045],
    ],
  },
  {
    name: 'Lime — Beaker Cylinder',
    color: '#84cc16',
    p: 2.0, mouthY: 0.15, mouthGap: 0.022, smile: -0.038,
    eyeStyle: 'muppet', eyeX: 0.046, eyeY: 0.315, eyeR: 0.05,
    lowerRings: [
      [0.0, 0.115, 0.115], [0.07, 0.122, 0.122], [0.15, 0.126, 0.126],
    ],
    upperRings: [
      [0.172, 0.126, 0.126], [0.42, 0.118, 0.118], [0.465, 0.095, 0.095], [0.48, 0.045, 0.045],
    ],
  },
  {
    name: 'Green — Dr. Bunsen Melon',
    color: '#16a34a',
    p: 2.0, mouthY: 0.12, mouthGap: 0.012, smile: 0.016,
    eyeStyle: 'glassesOnly', eyeY: 0.255,
    lowerRings: [
      [0.0, 0.12, 0.115], [0.055, 0.185, 0.175], [0.12, 0.20, 0.185],
    ],
    upperRings: [
      [0.132, 0.20, 0.185], [0.24, 0.188, 0.178], [0.35, 0.142, 0.138], [0.405, 0.065, 0.065],
    ],
  },
  {
    name: 'Teal — Boxy Squircle',
    color: '#0d9488',
    p: 4.8, mouthY: 0.12, mouthGap: 0.014, smile: 0.018,
    eyeStyle: 'bead', eyeX: 0.072, eyeY: 0.265, eyeR: 0.026,
    lowerRings: [
      [0.0, 0.145, 0.135], [0.03, 0.17, 0.158], [0.12, 0.172, 0.16],
    ],
    upperRings: [
      [0.134, 0.172, 0.16], [0.33, 0.17, 0.158], [0.37, 0.145, 0.135], [0.385, 0.08, 0.075],
    ],
  },
  {
    name: 'Cyan — Chubby Bean',
    color: '#06b6d4',
    p: 2.2, mouthY: 0.12, mouthGap: 0.014, smile: 0.026,
    eyeStyle: 'muppet', eyeX: 0.058, eyeY: 0.25, eyeR: 0.04,
    lowerRings: [
      [0.0, 0.135, 0.12], [0.055, 0.195, 0.165], [0.12, 0.205, 0.17],
    ],
    upperRings: [
      [0.134, 0.205, 0.17], [0.23, 0.175, 0.155], [0.33, 0.148, 0.138], [0.38, 0.075, 0.07],
    ],
  },
  {
    name: 'Sky Blue — Tall Pill',
    color: '#38bdf8',
    p: 2.0, mouthY: 0.13, mouthGap: 0.012, smile: 0.012,
    eyeStyle: 'muppet', eyeX: 0.052, eyeY: 0.29, eyeR: 0.036, lids: 0.48,
    lowerRings: [
      [0.0, 0.09, 0.09], [0.045, 0.135, 0.135], [0.13, 0.145, 0.145],
    ],
    upperRings: [
      [0.142, 0.145, 0.145], [0.36, 0.145, 0.145], [0.43, 0.115, 0.115], [0.465, 0.05, 0.05],
    ],
  },
  {
    name: 'Royal Blue — Wide Kermit Grin',
    color: '#2563eb',
    p: 2.0, mouthY: 0.11, mouthGap: 0.02, smile: 0.038, openAngle: 0.28, tongue: true,
    eyeStyle: 'muppet', eyeX: 0.068, eyeY: 0.285, eyeR: 0.052, eyeZ: 0.105,
    lowerRings: [
      [0.0, 0.11, 0.095], [0.045, 0.175, 0.155], [0.11, 0.195, 0.175],
    ],
    upperRings: [
      [0.13, 0.195, 0.175], [0.21, 0.18, 0.16], [0.275, 0.13, 0.12], [0.305, 0.06, 0.055],
    ],
  },
  {
    name: 'Indigo — Grumpy Statler',
    color: '#4f46e5',
    p: 3.4, mouthY: 0.13, mouthGap: 0.016, smile: -0.028, jawZ: 0.025,
    eyeStyle: 'muppet', eyeX: 0.055, eyeY: 0.295, eyeR: 0.04, lids: 0.54, browBar: true, nose: 'hook',
    lowerRings: [
      [0.0, 0.135, 0.125], [0.05, 0.16, 0.148], [0.13, 0.162, 0.15],
    ],
    upperRings: [
      [0.146, 0.16, 0.148], [0.34, 0.156, 0.148], [0.41, 0.125, 0.12], [0.44, 0.06, 0.06],
    ],
  },

  // Front Row (#11-#20)
  {
    name: 'Purple — Waldorf Chin',
    color: '#9333ea',
    p: 2.6, mouthY: 0.16, mouthGap: 0.014, smile: -0.024, jawZ: 0.042,
    eyeStyle: 'muppet', eyeX: 0.052, eyeY: 0.31, eyeR: 0.038, lids: 0.52, nose: 'hook',
    lowerRings: [
      [0.0, 0.095, 0.115, 2.4, 0.02], [0.07, 0.138, 0.145, 2.5, 0.01], [0.16, 0.152, 0.15],
    ],
    upperRings: [
      [0.174, 0.155, 0.15], [0.35, 0.148, 0.145], [0.42, 0.115, 0.115], [0.45, 0.05, 0.05],
    ],
  },
  {
    name: 'Magenta — Cheerful Acorn',
    color: '#d946ef',
    p: 2.1, mouthY: 0.13, mouthGap: 0.016, smile: 0.028, openAngle: 0.14, tongue: true,
    eyeStyle: 'muppet', eyeX: 0.062, eyeY: 0.27, eyeR: 0.042,
    lowerRings: [
      [0.0, 0.075, 0.075], [0.055, 0.125, 0.12], [0.13, 0.162, 0.15],
    ],
    upperRings: [
      [0.146, 0.165, 0.152], [0.27, 0.188, 0.168], [0.365, 0.155, 0.145], [0.405, 0.07, 0.065],
    ],
  },
  {
    name: 'Pink — Puffy Marshmallow',
    color: '#f472b6',
    p: 2.4, mouthY: 0.105, mouthGap: 0.012, smile: 0.028,
    eyeStyle: 'bead', eyeX: 0.056, eyeY: 0.215, eyeR: 0.024,
    lowerRings: [
      [0.0, 0.155, 0.14], [0.035, 0.195, 0.17], [0.105, 0.202, 0.175],
    ],
    upperRings: [
      [0.117, 0.202, 0.175], [0.255, 0.198, 0.172], [0.30, 0.16, 0.142], [0.315, 0.085, 0.078],
    ],
  },
  {
    name: 'Coral — Swedish Chef',
    color: '#fb7185',
    p: 2.3, mouthY: 0.13, mouthGap: 0.02, smile: 0.018, openAngle: 0.22, tongue: true,
    eyeStyle: 'browsOnly', eyeY: 0.295, nose: 'hook',
    lowerRings: [
      [0.0, 0.115, 0.11], [0.05, 0.152, 0.145], [0.13, 0.162, 0.155],
    ],
    upperRings: [
      [0.15, 0.162, 0.155], [0.33, 0.152, 0.148], [0.405, 0.12, 0.118], [0.435, 0.055, 0.055],
    ],
  },
  {
    name: 'Brown — Heroic Chiseled',
    color: '#92400e',
    p: 4.2, segments: 12, mouthY: 0.12, mouthGap: 0.012, smile: 0.016,
    eyeStyle: 'slit', eyeX: 0.068, eyeY: 0.275, browBar: true, browColor: '#451a03',
    lowerRings: [
      [0.0, 0.13, 0.125], [0.045, 0.162, 0.152], [0.12, 0.168, 0.156],
    ],
    upperRings: [
      [0.132, 0.168, 0.156], [0.335, 0.172, 0.16], [0.385, 0.14, 0.132], [0.405, 0.075, 0.07],
    ],
  },
  {
    name: 'Tan — Pear / Avocado',
    color: '#d6b37c',
    p: 2.0, mouthY: 0.12, mouthGap: 0.012, smile: 0.02,
    eyeStyle: 'muppet', eyeX: 0.054, eyeY: 0.275, eyeR: 0.036, lids: 0.36, nose: 'oval',
    lowerRings: [
      [0.0, 0.13, 0.125], [0.055, 0.19, 0.175], [0.12, 0.198, 0.18],
    ],
    upperRings: [
      [0.132, 0.196, 0.178], [0.26, 0.158, 0.15], [0.37, 0.122, 0.12], [0.425, 0.052, 0.052],
    ],
  },
  {
    name: 'Gold — Inverted Wedge',
    color: '#ca8a04',
    p: 2.8, mouthY: 0.12, mouthGap: 0.012, smile: 0.024,
    eyeStyle: 'bead', eyeX: 0.074, eyeY: 0.285, eyeR: 0.024,
    lowerRings: [
      [0.0, 0.075, 0.08], [0.05, 0.118, 0.118], [0.12, 0.148, 0.142],
    ],
    upperRings: [
      [0.132, 0.152, 0.144], [0.32, 0.19, 0.168], [0.38, 0.168, 0.15], [0.405, 0.085, 0.078],
    ],
  },
  {
    name: 'Silver — Octagonal Toy',
    color: '#94a3b8',
    p: 2.0, segments: 8, roughness: 0.35, metalness: 0.35,
    mouthY: 0.125, mouthGap: 0.016, smile: 0.0,
    eyeStyle: 'slit', eyeX: 0.066, eyeY: 0.265,
    lowerRings: [
      [0.0, 0.13, 0.13], [0.035, 0.165, 0.165], [0.125, 0.168, 0.168],
    ],
    upperRings: [
      [0.141, 0.168, 0.168], [0.34, 0.168, 0.168], [0.385, 0.132, 0.132], [0.40, 0.065, 0.065],
    ],
  },
  {
    name: 'White — Minimalist Tall Egg',
    color: '#f8fafc',
    p: 2.0, mouthY: 0.13, mouthGap: 0.01, smile: 0.022,
    eyeStyle: 'bead', eyeX: 0.058, eyeY: 0.275, eyeR: 0.023,
    lowerRings: [
      [0.0, 0.095, 0.095], [0.05, 0.138, 0.135], [0.13, 0.156, 0.15],
    ],
    upperRings: [
      [0.14, 0.156, 0.15], [0.29, 0.16, 0.152], [0.39, 0.125, 0.12], [0.435, 0.052, 0.052],
    ],
  },
  {
    name: 'Charcoal — Big-Jawed Puppet',
    color: '#334155',
    p: 3.2, mouthY: 0.165, mouthGap: 0.022, smile: 0.012, openAngle: 0.26, jawZ: 0.02, tongue: true,
    eyeStyle: 'muppet', eyeX: 0.048, eyeY: 0.315, eyeR: 0.044, nose: 'ridge',
    lowerRings: [
      [0.0, 0.145, 0.14], [0.065, 0.175, 0.165], [0.165, 0.178, 0.168],
    ],
    upperRings: [
      [0.187, 0.165, 0.158], [0.35, 0.152, 0.148], [0.415, 0.12, 0.118], [0.44, 0.055, 0.055],
    ],
  },
];

export class GableScene {
  constructor(ctx) {
    this.ctx = ctx;
    this.rs = new Redshift(ctx, {
      version: APP_VERSION,
      buildTime: APP_BUILD_TIME,
      background: '#5c280e',
      cameraPos: [0, 2.5, 7.6],
      cameraTarget: [0, 1.0, 0.9],
      groundSize: 8,
      embedText: '3D minifigures',
    });

    if (this.rs.isEmbed) return;

    this._disposables = { geometries: [], materials: [], textures: [] };
    this._figures = [];
    this._animTime = 0;

    // Shared soft oval contact shadow blob attached to each figure's local root (y = 0.005)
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

    for (const spec of GABLE_FIGURES) {
      const fig = gableCreateMinifig(spec, this._disposables);
      const shadow = new THREE.Mesh(shadowGeo, shadowMat);
      shadow.rotation.x = -Math.PI / 2;
      shadow.scale.set(1.05, 0.82, 1.0);
      shadow.position.set(0, 0.005, 0.03);
      fig.root.add(shadow);

      fig.root.position.set(spec.x, 0, -0.5);
      this.rs.scene.add(fig.root);
      this._figures.push(fig);
    }

    // 20 sculpted shoe prototypes in 2 rows of 10 right in front of the 4 minifigures
    const shoeSpacingX = 0.72;
    const shoeRowZ = [1.35, 2.45];
    for (let i = 0; i < GABLE_SHOES.length; i++) {
      const row = Math.floor(i / 10);
      const col = i % 10;
      const shoe = gableCreateShoe(GABLE_SHOES[i], this._disposables);
      shoe.scale.setScalar(1.15);
      shoe.rotation.y = 0.45; // 3/4 view so side profile, toe, sole, and ankle socket all read clearly
      shoe.position.set((col - 4.5) * shoeSpacingX, 0, shoeRowZ[row]);

      const sBlob = new THREE.Mesh(shadowGeo, shadowMat);
      sBlob.rotation.x = -Math.PI / 2;
      sBlob.scale.set(0.48, 0.74, 1.0);
      sBlob.position.set(0, 0.004, 0.04);
      shoe.add(sBlob);

      this.rs.scene.add(shoe);
    }

    // 20 sculpted LEGO-meets-Muppet bare heads floating directly above the 20 shoes
    for (let i = 0; i < GABLE_HEADS.length; i++) {
      const row = Math.floor(i / 10);
      const col = i % 10;
      const head = gableCreateHead(GABLE_HEADS[i], this._disposables);
      head.scale.setScalar(1.1);
      head.rotation.y = 0.24; // slight 3/4 angle so front face and jaw/mouth profile both read clearly
      head.position.set((col - 4.5) * shoeSpacingX, 1.02, shoeRowZ[row]);
      this.rs.scene.add(head);
    }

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
  }

  draw(dt) {
    this.rs.frame(dt, {
      onUpdate: (delta) => {
        if (!this.animOn) return;
        this._animTime += delta;
        const t = this._animTime;
        for (const fig of this._figures) {
          const p = t + fig.phase;
          // Gentle idle breathing bob
          fig.torso.position.y = 0.71 + Math.sin(p * 2.2) * 0.012;
          // Subtle head look & nod
          fig.head.rotation.y = Math.sin(p * 0.9) * 0.16;
          fig.head.rotation.x = Math.sin(p * 1.4) * 0.04;
          // Gentle arm sway
          fig.armL.rotation.x = Math.sin(p * 1.8) * 0.07;
          if (fig.hasProp) {
            fig.armR.rotation.x = -0.58 + Math.sin(p * 2.2) * 0.05;
          } else {
            fig.armR.rotation.x = -Math.sin(p * 1.8) * 0.07;
          }
        }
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
    this._figures = null;
    if (this.rs) {
      this.rs.destroy();
      this.rs = null;
    }
  }
}
