// ============================================================================
// Redshift Minifig Kit — Signature Cast & Seeded Procedural Figure Generator
// ============================================================================

// The 5 canonical Gen-03 signature figures (reused by Gable, Facet, and any future scene)
export const MINIFIG_CAST_BASE = [
  {
    name: 'Blonde Woman',
    x: -2.25,
    phase: 0.0,
    bodyBuild: 'female',
    outfit: 'sweetheart',
    straps: true,
    clothThick: 0.017,
    skin: '#f9bca6',
    hairStyle: 'blondeBob',
    hairColor: '#f0be2e',
    shirt: '#0d9488',
    collar: '#f0fdfa',
    bareArms: true,
    armletColor: '#eab308',
    skirt: true,
    skirtColor: '#1e3a8a',
    skirtTrim: '#2563eb',
    skirtHemDrop: 0.055,
    pants: '#1e3a8a',
    belt: '#451a03',
    buckle: '#eab308',
    shoe: 'runner',
    shoeColor: '#06b6d4',
    ankleY: 0.11, kneeY: 0.40, hipY: 0.68, waistY: 0.77, chestY: 0.96, neckY: 1.06, shoulderY: 0.99,
    upperArmL: 0.21, forearmL: 0.19,
    shoulderX: 0.182, hipX: 0.102, bodyWidth: 0.88, bodyDepth: 0.90, waistPinch: 0.76,
    neckR: 0.052, legR: 0.062, armR: 0.044,
    head: {
      carvedEyes: true, eyeStyle: 'carved', irisColor: '#0284c7', blushColor: '#f07c74',
      height: 0.44, rx: 0.236, rz: 0.218, p: 2.1, capTop: 0.32, botScale: 0.98, topScale: 0.78, chinTaper: 0.08,
      jawFwd: 0.022, chinDrop: 0.022, chinFwd: 0.028, chinTipFwd: 0.024, chinPoint: 0.010, cheekBone: 0.026,
      browShelf: 0.028, nasionIndent: 0.014, socketDepth: 0.032,
      eyeRow: 8, mouthRow: 5, mouthStrips: 3, mouthWidthScale: 0.74,
      topArch: 0.0, botDrop: 0.028, mouthDepth: 0.026, cornerDrop: 0.008,
      lipStyle: 'painted', lipRim: 0.012, lipColor: '#d96b7c', teeth: true,
      eyeTopArch: 0.030, eyeBotDrop: 0.015, eyeDepth: 0.050,
      brows: 'tapered', browColor: '#92540f',
      browOpts: { width: 0.084, archPeak: 0.004, innerH: 0.010, outerH: 0.005, tilt: 0.02, yOff: 0.012 },
      nose: 'integrated', noseStyle: 'cute',
    },
  },
  {
    name: 'African Man',
    x: -1.35,
    phase: 1.2,
    bodyBuild: 'male',
    outfit: 'crew',
    clothThick: 0.020,
    shortSleeve: true,
    skin: '#6b4226',
    hairStyle: 'flatTopFade',
    hairColor: '#18181b',
    shirt: '#d97706',
    collar: '#fef3c7',
    pants: '#334155',
    belt: '#1c1917',
    buckle: '#cbd5e1',
    shoe: 'chukka',
    shoeColor: '#d6b37c',
    ankleY: 0.11, kneeY: 0.43, hipY: 0.74, waistY: 0.84, chestY: 1.05, neckY: 1.17, shoulderY: 1.09,
    upperArmL: 0.23, forearmL: 0.21,
    shoulderX: 0.222, hipX: 0.108, bodyWidth: 1.04, bodyDepth: 1.02, waistPinch: 0.88,
    neckR: 0.068, legR: 0.072, armR: 0.056,
    head: {
      carvedEyes: false, eyeStyle: 'bead', eyeR: 0.023, blushAmt: 0.08, blushColor: '#8c5032',
      height: 0.44, rx: 0.226, rz: 0.212, p: 2.8, capTop: 0.30, flatTop: 0.68, botScale: 1.02, topScale: 0.90, chinTaper: 0.14,
      jawFwd: 0.026, chinDrop: 0.026, chinFwd: 0.030, chinTipFwd: 0.022, chinPoint: 0.008, cheekBone: 0.022,
      browShelf: 0.032, nasionIndent: 0.015, socketDepth: 0.026,
      eyeRow: 8, mouthRow: 5, mouthStrips: 3, mouthWidthScale: 0.78,
      topArch: 0.0, botDrop: 0.024, mouthDepth: 0.024, cornerDrop: 0.006,
      lipStyle: 'sculpted', lipRim: 0.010, lipColor: '#4e2d1a', teeth: true,
      brows: 'bushy', browColor: '#18181b',
      browOpts: { width: 0.088, archPeak: 0.005, tilt: 0.04, innerH: 0.018, outerH: 0.010, yOff: 0.014 },
      nose: 'integrated', noseStyle: 'broad',
    },
  },
  {
    name: 'Asian Female Scientist',
    x: -0.45,
    phase: 2.3,
    bodyBuild: 'female',
    bustScale: 0.42,
    outfit: 'crew',
    clothThick: 0.017,
    skin: '#f2cba8',
    hairStyle: 'sciBun',
    hairColor: '#18181b',
    shirt: '#2563eb',
    coat: '#f8fafc',
    coatDrop: 0.26,
    collar: '#e2e8f0',
    pants: '#1e293b',
    belt: '#0f172a',
    shoe: 'loaf',
    shoeColor: '#dc2626',
    prop: 'flask',
    ankleY: 0.11, kneeY: 0.40, hipY: 0.69, waistY: 0.78, chestY: 0.97, neckY: 1.07, shoulderY: 1.00,
    upperArmL: 0.21, forearmL: 0.19,
    shoulderX: 0.184, hipX: 0.100, bodyWidth: 0.88, bodyDepth: 0.90, waistPinch: 0.78,
    neckR: 0.050, legR: 0.062, armR: 0.045,
    head: {
      carvedEyes: true, eyeStyle: 'carved', irisColor: '#292524', glasses: true, glassesColor: '#1e293b',
      blushColor: '#f08a82', blushAmt: 0.24,
      height: 0.43, rx: 0.222, rz: 0.210, p: 2.0, capTop: 0.34, botScale: 0.94, topScale: 0.80, chinTaper: 0.04,
      jawFwd: 0.018, chinDrop: 0.020, chinFwd: 0.024, chinTipFwd: 0.022, chinPoint: 0.010, cheekBone: 0.024,
      browShelf: 0.024, nasionIndent: 0.012, socketDepth: 0.030,
      eyeRow: 8, mouthRow: 5, mouthStrips: 3, mouthWidthScale: 0.66,
      topArch: 0.0, botDrop: 0.012, mouthDepth: 0.018, cornerDrop: 0.006,
      lipStyle: 'painted', lipRim: 0.011, lipColor: '#e11d48',
      eyeTopArch: 0.026, eyeBotDrop: 0.014, eyeDepth: 0.048,
      brows: 'tapered', browColor: '#18181b',
      browOpts: { width: 0.080, archPeak: 0.008, innerH: 0.009, outerH: 0.005, yOff: 0.014 },
      nose: 'integrated', noseStyle: 'slim',
    },
  },
  {
    name: 'White Male College Kid',
    x: 0.45,
    phase: 3.5,
    bodyBuild: 'slim',
    outfit: 'hoodie',
    clothThick: 0.021,
    skin: '#f6c7ae',
    hairStyle: 'messySweep',
    hairColor: '#78350f',
    shirt: '#b91c1c',
    collar: '#991b1b',
    pants: '#3b82f6',
    belt: '#451a03',
    shoe: 'sneaker',
    shoeColor: '#eab308',
    ankleY: 0.11, kneeY: 0.42, hipY: 0.72, waistY: 0.82, chestY: 1.02, neckY: 1.13, shoulderY: 1.05,
    upperArmL: 0.22, forearmL: 0.20,
    shoulderX: 0.204, hipX: 0.105, bodyWidth: 0.96, bodyDepth: 0.96, waistPinch: 0.86,
    neckR: 0.058, legR: 0.068, armR: 0.052,
    head: {
      carvedEyes: false, eyeStyle: 'bead', eyeR: 0.022, blushColor: '#f08b7e', blushAmt: 0.22,
      height: 0.43, rx: 0.222, rz: 0.212, p: 2.1, capTop: 0.34, botScale: 0.96, topScale: 0.82, chinTaper: 0.06,
      jawFwd: 0.020, chinDrop: 0.022, chinFwd: 0.026, chinTipFwd: 0.020, chinPoint: 0.008, cheekBone: 0.020,
      browShelf: 0.026, nasionIndent: 0.013, socketDepth: 0.024,
      eyeRow: 8, mouthRow: 5, mouthStrips: 3, mouthWidthScale: 0.74,
      topArch: 0.0, botDrop: 0.022, mouthDepth: 0.022, cornerDrop: 0.006,
      teeth: true,
      brows: 'tapered', browColor: '#78350f',
      browOpts: { width: 0.082, archPeak: 0.008, tilt: 0.04, innerH: 0.012, outerH: 0.006, yOff: 0.014 },
      nose: 'integrated', noseStyle: 'button',
    },
  },
  {
    name: 'Rugged Ranger',
    x: 1.35,
    phase: 4.6,
    bodyBuild: 'male',
    outfit: 'robe',
    clothThick: 0.022,
    tunicDrop: 0.16,
    skin: '#e8b38e',
    hairStyle: 'rangerTuft',
    hairColor: '#c2410c',
    shirt: '#15803d',
    coat: '#78350f',
    coatDrop: 0.22,
    collar: '#451a03',
    gauntlet: '#451a03',
    glove: '#292524',
    pants: '#44403c',
    belt: '#292524',
    buckle: '#f59e0b',
    shoe: 'clashBoot',
    shoeColor: '#7e22ce',
    prop: 'staff',
    ankleY: 0.11, kneeY: 0.43, hipY: 0.74, waistY: 0.85, chestY: 1.07, neckY: 1.19, shoulderY: 1.11,
    upperArmL: 0.23, forearmL: 0.21,
    shoulderX: 0.232, hipX: 0.112, bodyWidth: 1.08, bodyDepth: 1.06, waistPinch: 0.84,
    neckR: 0.072, legR: 0.074, armR: 0.060,
    head: {
      carvedEyes: true, eyeStyle: 'carved', irisColor: '#15803d', lashes: false,
      blushColor: '#d97757', blushAmt: 0.16,
      height: 0.45, rx: 0.232, rz: 0.216, p: 3.0, capTop: 0.30, flatTop: 0.72, botScale: 1.04, topScale: 0.88, chinTaper: 0.16,
      jawFwd: 0.028, chinDrop: 0.028, chinFwd: 0.032, chinTipFwd: 0.026, chinPoint: 0.012, cheekBone: 0.026,
      browShelf: 0.036, nasionIndent: 0.018, socketDepth: 0.036,
      eyeRow: 8, mouthRow: 5, mouthStrips: 3, mouthWidthScale: 0.72,
      topArch: 0.0, botDrop: 0.010, mouthDepth: 0.018, cornerDrop: 0.010,
      lipStyle: 'sculpted', lipRim: 0.009,
      eyeTopArch: 0.024, eyeBotDrop: 0.013, eyeDepth: 0.052,
      brows: 'bushy', browColor: '#9a3412',
      browOpts: { width: 0.092, archPeak: 0.004, tilt: -0.14, innerH: 0.020, outerH: 0.011, yOff: 0.012 },
      nose: 'integrated', noseStyle: 'prominent',
    },
  },
];

// Deterministic PRNG for procedural minifigure generation (Mulberry32)
function minifigRng(seed) {
  let a = (seed >>> 0) || 1;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const MINIFIG_SKINS = ['#fde0cc', '#f9bca6', '#f2cba8', '#e8b38e', '#c98a5b', '#8d5524', '#6b4226'];
const MINIFIG_HAIRS = ['#18181b', '#3f2305', '#78350f', '#c2410c', '#eab308', '#d97706', '#94a3b8'];
const MINIFIG_SHIRTS = ['#0d9488', '#2563eb', '#dc2626', '#d97706', '#7c3aed', '#16a34a', '#db2777', '#0284c7', '#4f46e5'];
const MINIFIG_PANTS = ['#1e3a8a', '#334155', '#1e293b', '#3b82f6', '#44403c', '#3f3f46', '#713f12'];
const MINIFIG_SHOES_LIST = ['loaf', 'sneaker', 'runner', 'chelsea', 'clashBoot', 'workBoot', 'chukka'];
const MINIFIG_SHOE_COLS = ['#dc2626', '#eab308', '#06b6d4', '#4f46e5', '#9333ea', '#92400e', '#d6b37c', '#1e293b'];
const MINIFIG_IRISES = ['#0284c7', '#15803d', '#78350f', '#292524', '#6366f1'];

// Generate a coherent, varied minifigure spec from any integer seed
export function minifigGenerateSpec(seed = 1, overrides = {}) {
  const rand = minifigRng(seed * 7919 + 131);
  const pick = (arr) => arr[Math.floor(rand() * arr.length)];

  const builds = ['female', 'male', 'slim'];
  const bodyBuild = overrides.bodyBuild || pick(builds);
  const isFem = bodyBuild === 'female';
  const isMale = bodyBuild === 'male';

  const skin = pick(MINIFIG_SKINS);
  const hairColor = pick(MINIFIG_HAIRS);
  const shirt = pick(MINIFIG_SHIRTS);
  const pants = pick(MINIFIG_PANTS);
  const shoe = pick(MINIFIG_SHOES_LIST);
  const shoeColor = pick(MINIFIG_SHOE_COLS);

  const hairStyle = isFem
    ? pick(['blondeBob', 'sciBun'])
    : pick(['flatTopFade', 'messySweep', 'rangerTuft']);
  const outfit = isFem
    ? pick(['sweetheart', 'scoop', 'crew'])
    : pick(['crew', 'hoodie', 'robe']);
  const skirt = isFem && rand() < 0.55;
  const straps = outfit === 'sweetheart';
  const bareArms = outfit === 'sweetheart';
  const shortSleeve = !bareArms && outfit === 'crew' && rand() < 0.5;
  const eyeStyle = pick(['carved', 'bead', 'carved', 'toon']);
  const noseStyle = pick(['cute', 'slim', 'button', 'broad', 'prominent']);
  const glasses = rand() < 0.22;
  const flatTop = !isFem && rand() < 0.45 ? 0.65 + rand() * 0.12 : 0;
  const openSmile = rand() < 0.55;

  const base = {
    name: `Minifig #${seed}`,
    phase: rand() * Math.PI * 2,
    bodyBuild,
    bustScale: isFem ? 0.55 + rand() * 0.48 : 1.0,
    outfit,
    straps,
    bareArms,
    shortSleeve,
    skirt,
    skirtColor: pants,
    skirtTrim: shirt,
    skirtHemDrop: 0.05,
    clothThick: isFem ? 0.017 : 0.020,
    skin,
    hairStyle,
    hairColor,
    shirt,
    collar: '#f8fafc',
    pants,
    belt: pick(['#1c1917', '#451a03', '#0f172a']),
    buckle: rand() < 0.6 ? pick(['#eab308', '#cbd5e1', '#f59e0b']) : null,
    shoe,
    shoeColor,
    ankleY: 0.11,
    kneeY: isFem ? 0.40 : (isMale ? 0.43 : 0.42),
    hipY: isFem ? 0.68 : (isMale ? 0.74 : 0.72),
    waistY: isFem ? 0.77 : (isMale ? 0.84 : 0.82),
    chestY: isFem ? 0.96 : (isMale ? 1.05 : 1.02),
    neckY: isFem ? 1.06 : (isMale ? 1.17 : 1.13),
    shoulderY: isFem ? 0.99 : (isMale ? 1.09 : 1.05),
    upperArmL: isFem ? 0.21 : (isMale ? 0.23 : 0.22),
    forearmL: isFem ? 0.19 : (isMale ? 0.21 : 0.20),
    shoulderX: isFem ? 0.182 : (isMale ? 0.224 : 0.202),
    hipX: isFem ? 0.101 : (isMale ? 0.109 : 0.105),
    bodyWidth: isFem ? 0.88 : (isMale ? 1.04 : 0.95),
    bodyDepth: isFem ? 0.90 : (isMale ? 1.02 : 0.95),
    waistPinch: isFem ? 0.77 : 0.86,
    neckR: isFem ? 0.051 : (isMale ? 0.068 : 0.058),
    legR: isFem ? 0.062 : (isMale ? 0.072 : 0.067),
    armR: isFem ? 0.044 : (isMale ? 0.056 : 0.051),
    head: {
      carvedEyes: eyeStyle === 'carved',
      eyeStyle,
      irisColor: pick(MINIFIG_IRISES),
      lashes: isFem,
      glasses,
      glassesColor: '#1e293b',
      blushColor: '#f07c74',
      blushAmt: isFem ? 0.22 : 0.10,
      height: 0.43 + rand() * 0.02,
      rx: 0.220 + rand() * 0.016,
      rz: 0.210 + rand() * 0.010,
      p: flatTop ? 2.8 : 2.1,
      capTop: 0.32,
      flatTop,
      botScale: isMale ? 1.02 : 0.96,
      topScale: isMale ? 0.88 : 0.80,
      chinTaper: isMale ? 0.14 : 0.06,
      jawFwd: 0.022, chinDrop: 0.022, chinFwd: 0.026, chinTipFwd: 0.022, chinPoint: 0.010, cheekBone: 0.024,
      browShelf: isMale ? 0.032 : 0.025, nasionIndent: 0.014, socketDepth: 0.030,
      eyeRow: 8, mouthRow: 5, mouthStrips: 3, mouthWidthScale: 0.72,
      topArch: 0.0,
      botDrop: openSmile ? 0.024 : 0.008,
      mouthDepth: openSmile ? 0.024 : 0.016,
      cornerDrop: 0.007,
      lipStyle: isFem ? 'painted' : (rand() < 0.4 ? 'sculpted' : 'none'),
      lipRim: 0.011,
      lipColor: isFem ? pick(['#d96b7c', '#e11d48', '#be123c']) : undefined,
      teeth: openSmile,
      eyeTopArch: 0.028, eyeBotDrop: 0.015, eyeDepth: 0.048,
      brows: isMale ? 'bushy' : 'tapered',
      browColor: hairColor,
      browOpts: { width: 0.084, archPeak: 0.006, innerH: isMale ? 0.018 : 0.010, outerH: isMale ? 0.010 : 0.005, yOff: 0.013 },
      nose: 'integrated',
      noseStyle,
    },
  };

  return { ...base, ...overrides, head: { ...base.head, ...(overrides.head || {}) } };
}

// Return `count` distinct figures: starts with the 5 signature figures, then fills the rest deterministically!
export function minifigGetCast(count = 12, seedOffset = 1) {
  const out = [];
  for (let i = 0; i < count; i++) {
    if (i < MINIFIG_CAST_BASE.length) {
      out.push(MINIFIG_CAST_BASE[i]);
    } else {
      out.push(minifigGenerateSpec(seedOffset + (i - MINIFIG_CAST_BASE.length)));
    }
  }
  return out;
}
