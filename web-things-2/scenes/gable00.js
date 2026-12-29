import * as THREE from '../../vendor/three/three.module.min.js';

// ============================================================================
// Generation 00 Archive — Original 4 Playmobil-style minifigures (v85-v86)
// ============================================================================

// Procedural 512x256 equirectangular face texture.
// With headMesh.rotation.y = -Math.PI / 2, u = 0.5 sits dead-center on +Z (front),
// left-to-right non-mirrored, with the UV seam hidden at the back of the head.
function gableCreateFaceTexture00(spec) {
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
function gableCreateMinifig00(spec, disposables) {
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

  const faceTex = trackTex(gableCreateFaceTexture00(spec));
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

const GABLE_FIGURES_00 = [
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


export class GableGen00 {
  constructor(scene, disposables, shadowGeo, shadowMat, zPos = -2.5) {
    this.figures = [];
    for (const spec of GABLE_FIGURES_00) {
      const fig = gableCreateMinifig00(spec, disposables);
      const shadow = new THREE.Mesh(shadowGeo, shadowMat);
      shadow.rotation.x = -Math.PI / 2;
      shadow.scale.set(1.05, 0.82, 1.0);
      shadow.position.set(0, 0.005, 0.03);
      fig.root.add(shadow);

      fig.root.position.set(spec.x, 0, zPos);
      scene.add(fig.root);
      this.figures.push(fig);
    }
  }

  update(t) {
    for (const fig of this.figures) {
      const p = t + fig.phase;
      fig.torso.position.y = 0.71 + Math.sin(p * 2.2) * 0.012;
      fig.head.rotation.y = Math.sin(p * 0.9) * 0.16;
      fig.head.rotation.x = Math.sin(p * 1.4) * 0.04;
      fig.armL.rotation.x = Math.sin(p * 1.8) * 0.07;
      if (fig.hasProp) {
        fig.armR.rotation.x = -0.58 + Math.sin(p * 2.2) * 0.05;
      } else {
        fig.armR.rotation.x = -Math.sin(p * 1.8) * 0.07;
      }
    }
  }
}
