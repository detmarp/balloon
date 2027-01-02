// Recipe-driven medieval court SVG avatar generator.
// Supports two swappable styles inspired by the art style mood board:
//   'a' — Ultra-Minimal Flat Geometric (clean symmetric shapes, subtle two-tone shading)
//   'e' — Chunky Indie Game Icons (thick warm dark-brown outlines, bold flat colors, expressive accents)

export const AVATAR_STYLES = Object.freeze([
  { id: 'a', label: 'Flat Geo' },
  { id: 'e', label: 'Chunky' },
]);

export const DEFAULT_AVATAR_STYLE = 'e';

const AVATAR_SPECS = Object.freeze([
  {
    id: 0,
    name: 'Rowan',
    bg: '#4A7C9B',
    bgAlt: '#3E6A86',
    skin: '#F2C6A0',
    skinShade: '#E2AF86',
    hair: '#6B4226',
    hairAlt: '#56331C',
    outfit: '#C0392B',
    outfitAlt: '#A12D21',
    collar: '#FFF7E8',
    hat: 'crown',
    hatColor: '#F2B705',
    hatAlt: '#D99E00',
    facialHair: 'beard',
    hairStyle: 'short',
    eyes: 'normal',
    mouth: 'smile',
    accessory: null,
  },
  {
    id: 1,
    name: 'Aldric',
    bg: '#8C74A8',
    bgAlt: '#786193',
    skin: '#F5D2B5',
    skinShade: '#E5BC9A',
    hair: '#4A3A32',
    hairAlt: '#392C25',
    outfit: '#34495E',
    outfitAlt: '#283848',
    collar: '#F4F1EA',
    hat: 'mortarboard',
    hatColor: '#2C3E50',
    hatAlt: '#F2B705',
    facialHair: null,
    hairStyle: 'short',
    eyes: 'normal',
    mouth: 'neutral',
    accessory: 'glasses',
  },
  {
    id: 2,
    name: 'Briar',
    bg: '#E8B84B',
    bgAlt: '#D4A43A',
    skin: '#F6D3B8',
    skinShade: '#E6BD9E',
    hair: '#7A4624',
    hairAlt: '#63371B',
    outfit: '#3F8C6E',
    outfitAlt: '#317359',
    collar: '#FCEAC8',
    hat: 'wreath',
    hatColor: '#4E9A51',
    hatAlt: '#F28B9A',
    facialHair: null,
    hairStyle: 'long',
    eyes: 'normal',
    mouth: 'smile',
    accessory: 'blush',
  },
  {
    id: 3,
    name: 'Gareth',
    bg: '#5B9A8B',
    bgAlt: '#4C8476',
    skin: '#F7D8C0',
    skinShade: '#E6C2A5',
    hair: '#5A3A28',
    hairAlt: '#462C1E',
    outfit: '#D13B33',
    outfitAlt: '#4B5FA6',
    collar: '#F4B926',
    hat: 'jester',
    hatColor: '#D13B33',
    hatAlt: '#4B5FA6',
    facialHair: null,
    hairStyle: 'none',
    eyes: 'happy',
    mouth: 'grin',
    accessory: 'blush',
  },
  {
    id: 4,
    name: 'Lyra',
    bg: '#D98C8C',
    bgAlt: '#C57676',
    skin: '#FCE0CB',
    skinShade: '#EBC8B0',
    hair: '#9E542B',
    hairAlt: '#824320',
    outfit: '#6E5AA8',
    outfitAlt: '#5A4791',
    collar: '#F5C443',
    hat: 'veil',
    hatColor: '#F7F1E6',
    hatAlt: '#F2B705',
    facialHair: null,
    hairStyle: 'long',
    eyes: 'normal',
    mouth: 'smile',
    accessory: 'blush',
  },
  {
    id: 5,
    name: 'Bram',
    bg: '#A69076',
    bgAlt: '#917B62',
    skin: '#EBC09A',
    skinShade: '#D9AA82',
    hair: '#5C3A21',
    hairAlt: '#472B17',
    outfit: '#7B5434',
    outfitAlt: '#644227',
    collar: '#F4EAD5',
    hat: 'flatcap',
    hatColor: '#8C6239',
    hatAlt: '#6E4A29',
    facialHair: 'mustache',
    hairStyle: 'short',
    eyes: 'normal',
    mouth: 'smirk',
    accessory: null,
  },
  {
    id: 6,
    name: 'Isolde',
    bg: '#3F6A73',
    bgAlt: '#32565E',
    skin: '#DFB08A',
    skinShade: '#CA9A73',
    hair: '#D8D4CC',
    hairAlt: '#BCB7AD',
    outfit: '#2C4251',
    outfitAlt: '#213340',
    collar: '#8C9BA5',
    hat: 'hood',
    hatColor: '#3E5B6B',
    hatAlt: '#2C4251',
    facialHair: 'longbeard',
    hairStyle: 'none',
    eyes: 'wise',
    mouth: 'neutral',
    accessory: null,
  },
  {
    id: 7,
    name: 'Cedric',
    bg: '#C86D51',
    bgAlt: '#B35B40',
    skin: '#C88D63',
    skinShade: '#B4794F',
    hair: '#2E221D',
    hairAlt: '#1F1613',
    outfit: '#3D7A5A',
    outfitAlt: '#2F6146',
    collar: '#EFE4CE',
    hat: 'ranger',
    hatColor: '#346E4E',
    hatAlt: '#FFF4DE',
    facialHair: null,
    hairStyle: 'tuft',
    eyes: 'normal',
    mouth: 'smirk',
    accessory: 'brow',
  },
]);

export const AVATAR_COUNT = AVATAR_SPECS.length;

export function getAvatarMeta(index) {
  return AVATAR_SPECS[((index % AVATAR_COUNT) + AVATAR_COUNT) % AVATAR_COUNT];
}

export function getAvatarStyleMeta(styleId) {
  return AVATAR_STYLES.find((s) => s.id === styleId) || AVATAR_STYLES[1];
}

export function nextAvatarStyle(styleId) {
  const idx = AVATAR_STYLES.findIndex((s) => s.id === styleId);
  return AVATAR_STYLES[(idx + 1) % AVATAR_STYLES.length].id;
}

// Style token helper
function styleTokens(styleId) {
  if (styleId === 'a') {
    return {
      isChunky: false,
      ink: 'none',
      sw: 0,
      swThin: 0,
      bgShape: 'circle',
      twoTone: true,
    };
  }
  return {
    isChunky: true,
    ink: '#3D2314',
    sw: 3.0,
    swThin: 2.2,
    bgShape: 'roundRect',
    twoTone: false,
  };
}

function strokeAttrs(t, width = t.sw) {
  if (!t.isChunky) return '';
  return ` stroke="${t.ink}" stroke-width="${width}" stroke-linejoin="round" stroke-linecap="round"`;
}

function renderBg(a, t, clipId) {
  if (t.bgShape === 'circle') {
    return `
      <defs><clipPath id="${clipId}"><circle cx="50" cy="50" r="49"/></clipPath></defs>
      <circle cx="50" cy="50" r="49" fill="${a.bg}"/>
      <rect x="50" y="0" width="50" height="100" fill="${a.bgAlt}" opacity="0.22" clip-path="url(#${clipId})"/>
    `;
  }
  return `
    <defs><clipPath id="${clipId}"><rect x="2" y="2" width="96" height="96" rx="18"/></clipPath></defs>
    <rect x="2" y="2" width="96" height="96" rx="18" fill="${a.bg}"/>
    <circle cx="24" cy="22" r="26" fill="#FFFDF7" opacity="0.10" clip-path="url(#${clipId})"/>
  `;
}

function renderBackHair(a, t) {
  if (a.hairStyle === 'long') {
    return `<path d="M24 44 C20 56 18 76 22 92 L78 92 C82 76 80 56 76 44 Z" fill="${a.hair}"${strokeAttrs(t)}/>`;
  }
  if (a.hat === 'hood') {
    return `<path d="M18 52 C18 16 82 16 82 52 L84 82 L16 82 Z" fill="${a.hatColor}"${strokeAttrs(t)}/>`;
  }
  if (a.hat === 'veil') {
    return `<path d="M22 40 C16 58 14 78 18 92 L82 92 C86 78 84 58 78 40 Z" fill="${a.hatColor}"${strokeAttrs(t)}/>`;
  }
  return '';
}

function renderOutfit(a, t) {
  const sa = strokeAttrs(t);
  let extra = '';
  if (a.hat === 'jester') {
    // Diamond harlequin collar
    extra = `
      <path d="M26 74 L38 86 L50 76 L62 86 L74 74 L68 68 L32 68 Z" fill="${a.collar}"${strokeAttrs(t, t.swThin)}/>
      <circle cx="38" cy="86" r="2.6" fill="${a.collar}"${strokeAttrs(t, 1.4)}/>
      <circle cx="62" cy="86" r="2.6" fill="${a.collar}"${strokeAttrs(t, 1.4)}/>
      <circle cx="50" cy="76" r="2.6" fill="${a.collar}"${strokeAttrs(t, 1.4)}/>
    `;
  } else if (a.hat === 'crown') {
    // Royal white fur collar trim + gold clasp
    extra = `
      <path d="M24 76 Q37 86 50 78 Q63 86 76 76 L70 68 L30 68 Z" fill="${a.collar}"${strokeAttrs(t, t.swThin)}/>
      <circle cx="50" cy="80" r="3.2" fill="${a.hatColor}"${strokeAttrs(t, 1.5)}/>
    `;
  } else if (a.hat === 'mortarboard') {
    extra = `<path d="M36 72 L50 86 L64 72 Z" fill="${a.collar}"${strokeAttrs(t, t.swThin)}/>`;
  } else if (a.hat === 'flatcap' || a.hat === 'ranger') {
    extra = `
      <path d="M38 71 L50 88 L62 71 Z" fill="${a.collar}"${strokeAttrs(t, t.swThin)}/>
      <line x1="50" y1="88" x2="50" y2="99" stroke="${t.isChunky ? t.ink : a.outfitAlt}" stroke-width="${t.isChunky ? 2.2 : 1.5}"/>
    `;
  } else {
    extra = `<path d="M34 72 Q50 85 66 72 L62 67 L38 67 Z" fill="${a.collar}"${strokeAttrs(t, t.swThin)}/>`;
  }

  const split = t.twoTone
    ? `<path d="M50 70 L50 100 L90 100 C88 81 74 72 50 70 Z" fill="${a.outfitAlt}" opacity="0.55"/>`
    : `<path d="M50 70 C65 70 84 78 86 98 L50 98 Z" fill="${a.outfitAlt}" opacity="0.45"/>`;

  return `
    <path d="M14 99 C16 79 30 70 50 70 C70 70 84 79 86 99 Z" fill="${a.outfit}"${sa}/>
    ${split}
    ${extra}
  `;
}

function renderHead(a, t) {
  const sa = strokeAttrs(t);
  const ears = `
    <circle cx="24" cy="50" r="6" fill="${a.skin}"${sa}/>
    <circle cx="76" cy="50" r="6" fill="${a.skinShade}"${sa}/>
  `;
  const neck = `<rect x="42" y="64" width="16" height="12" rx="4" fill="${a.skinShade}"${strokeAttrs(t, t.swThin)}/>`;

  const face = t.isChunky
    ? `<rect x="26" y="24" width="48" height="47" rx="22" fill="${a.skin}"${sa}/>`
    : `<path d="M27 25 L73 25 L73 48 C73 63 62 72 50 72 C38 72 27 63 27 48 Z" fill="${a.skin}"/>`;

  const shade = t.twoTone
    ? `<path d="M50 25 L73 25 L73 48 C73 63 62 72 50 72 Z" fill="${a.skinShade}" opacity="0.32"/>`
    : '';

  return `${neck}${ears}${face}${shade}`;
}

function renderFaceFeatures(a, t) {
  const ink = t.isChunky ? t.ink : '#3D2A1D';
  let eyes = '';
  if (a.eyes === 'happy') {
    eyes = `
      <path d="M35 49 Q39 44 43 49" fill="none" stroke="${ink}" stroke-width="${t.isChunky ? 3 : 2.5}" stroke-linecap="round"/>
      <path d="M57 49 Q61 44 65 49" fill="none" stroke="${ink}" stroke-width="${t.isChunky ? 3 : 2.5}" stroke-linecap="round"/>
    `;
  } else if (a.eyes === 'wise') {
    eyes = `
      <circle cx="39" cy="49" r="${t.isChunky ? 3.2 : 2.8}" fill="${ink}"/>
      <circle cx="61" cy="49" r="${t.isChunky ? 3.2 : 2.8}" fill="${ink}"/>
      <path d="M33 42 L44 44 M56 44 L67 42" stroke="${a.hair}" stroke-width="3" stroke-linecap="round"/>
    `;
  } else {
    const r = t.isChunky ? 3.4 : 2.9;
    const gleam = t.isChunky
      ? `<circle cx="40.3" cy="47.2" r="1.1" fill="#FFFDF7"/><circle cx="62.3" cy="47.2" r="1.1" fill="#FFFDF7"/>`
      : '';
    eyes = `
      <circle cx="39" cy="48.5" r="${r}" fill="${ink}"/>
      <circle cx="61" cy="48.5" r="${r}" fill="${ink}"/>
      ${gleam}
    `;
  }

  let acc = '';
  if (a.accessory === 'blush') {
    acc = `
      <ellipse cx="33" cy="56" rx="4.5" ry="2.6" fill="#E87A70" opacity="${t.isChunky ? 0.55 : 0.4}"/>
      <ellipse cx="67" cy="56" rx="4.5" ry="2.6" fill="#E87A70" opacity="${t.isChunky ? 0.55 : 0.4}"/>
    `;
  } else if (a.accessory === 'glasses') {
    acc = `
      <g fill="none" stroke="${ink}" stroke-width="${t.isChunky ? 2.6 : 2.2}">
        <circle cx="39" cy="49" r="8"/>
        <circle cx="61" cy="49" r="8"/>
        <line x1="47" y1="49" x2="53" y2="49"/>
      </g>
    `;
  } else if (a.accessory === 'brow') {
    acc = `<path d="M33 41 L44 42.5 M56 42.5 L67 41" stroke="${a.hair}" stroke-width="2.8" stroke-linecap="round"/>`;
  }

  let nose = '';
  if (t.isChunky) {
    nose = `<path d="M48.5 53.5 Q50 55.5 51.5 53.5" fill="none" stroke="${a.skinShade}" stroke-width="2" stroke-linecap="round"/>`;
  }

  let mouth = `<path d="M44 60 Q50 65 56 60" fill="none" stroke="${ink}" stroke-width="${t.isChunky ? 2.6 : 2.2}" stroke-linecap="round"/>`;
  if (a.mouth === 'grin') {
    mouth = `<path d="M42 58.5 Q50 67.5 58 58.5 Z" fill="#FFFDF7" stroke="${ink}" stroke-width="${t.isChunky ? 2.2 : 1.6}" stroke-linejoin="round"/>`;
  } else if (a.mouth === 'smirk') {
    mouth = `<path d="M44 61 Q51 63 57 58.5" fill="none" stroke="${ink}" stroke-width="${t.isChunky ? 2.6 : 2.2}" stroke-linecap="round"/>`;
  } else if (a.mouth === 'neutral') {
    mouth = `<line x1="45" y1="61" x2="55" y2="61" stroke="${ink}" stroke-width="${t.isChunky ? 2.6 : 2.2}" stroke-linecap="round"/>`;
  }

  return `${acc}${eyes}${nose}${mouth}`;
}

function renderFacialHair(a, t) {
  const sa = strokeAttrs(t, t.swThin);
  if (a.facialHair === 'beard') {
    return `
      <path d="M27 52 C27 67 36 74 50 74 C64 74 73 67 73 52 L67 52 C66 61 59 64 50 64 C41 64 34 61 33 52 Z" fill="${a.hair}"${sa}/>
      <path d="M40 57 Q45 53 50 57 Q55 53 60 57 Q55 61 50 58.5 Q45 61 40 57 Z" fill="${a.hairAlt}"${strokeAttrs(t, 1.4)}/>
    `;
  }
  if (a.facialHair === 'longbeard') {
    return `
      <path d="M29 53 C29 74 39 87 50 89 C61 87 71 74 71 53 L65 54 C64 62 58 64 50 64 C42 64 36 62 35 54 Z" fill="${a.hair}"${sa}/>
      <path d="M40 57 Q45 54 50 57 Q55 54 60 57 Q55 61 50 59 Q45 61 40 57 Z" fill="${a.hairAlt}"${strokeAttrs(t, 1.4)}/>
    `;
  }
  if (a.facialHair === 'mustache') {
    return `<path d="M36 58 Q43 52.5 50 57.5 Q57 52.5 64 58 Q58 63 50 59.5 Q42 63 36 58 Z" fill="${a.hair}"${sa}/>`;
  }
  return '';
}

function renderFrontHair(a, t) {
  const sa = strokeAttrs(t, t.swThin);
  if (a.hairStyle === 'short') {
    return `<path d="M26 42 C24 22 76 22 74 42 C68 31 32 31 26 42 Z" fill="${a.hair}"${sa}/>`;
  }
  if (a.hairStyle === 'long') {
    return `<path d="M26 42 C26 22 74 22 74 42 C66 34 56 32 50 38 C44 32 34 34 26 42 Z" fill="${a.hair}"${sa}/>`;
  }
  if (a.hairStyle === 'tuft') {
    return `<path d="M26 43 C24 21 56 18 68 27 C74 31 75 37 74 43 C66 32 35 31 26 43 Z" fill="${a.hair}"${sa}/>`;
  }
  return '';
}

function renderHat(a, t) {
  const sa = strokeAttrs(t, t.swThin);
  if (a.hat === 'crown') {
    return `
      <path d="M30 30 L32 14 L42 23 L50 11 L58 23 L68 14 L70 30 Z" fill="${a.hatColor}"${sa}/>
      <rect x="30" y="27" width="40" height="6" rx="2" fill="${a.hatAlt}"${sa}/>
      <circle cx="50" cy="24" r="2.2" fill="#C0392B"/>
    `;
  }
  if (a.hat === 'mortarboard') {
    return `
      <path d="M30 31 C30 22 70 22 70 31 L70 34 L30 34 Z" fill="${a.hatColor}"${sa}/>
      <polygon points="50,11 82,22 50,31 18,22" fill="${a.hatColor}"${sa}/>
      <line x1="74" y1="24" x2="77" y2="39" stroke="${a.hatAlt}" stroke-width="2.5" stroke-linecap="round"/>
      <circle cx="77" cy="40" r="2.6" fill="${a.hatAlt}"/>
    `;
  }
  if (a.hat === 'wreath') {
    return `
      <g${sa}>
        <ellipse cx="32" cy="31" rx="5.5" ry="3.5" fill="${a.hatColor}" transform="rotate(-24 32 31)"/>
        <ellipse cx="68" cy="31" rx="5.5" ry="3.5" fill="${a.hatColor}" transform="rotate(24 68 31)"/>
        <ellipse cx="42" cy="25" rx="5" ry="3.5" fill="${a.hatColor}" transform="rotate(-10 42 25)"/>
        <ellipse cx="58" cy="25" rx="5" ry="3.5" fill="${a.hatColor}" transform="rotate(10 58 25)"/>
        <circle cx="50" cy="24" r="4.5" fill="${a.hatAlt}"/>
        <circle cx="38" cy="27" r="3.4" fill="#FFF4DE"/>
        <circle cx="62" cy="27" r="3.4" fill="#FFF4DE"/>
      </g>
    `;
  }
  if (a.hat === 'jester') {
    return `
      <path d="M50 32 C42 18 28 12 16 24 C22 22 28 24 30 33 Z" fill="${a.hatColor}"${sa}/>
      <path d="M50 32 C58 18 72 12 84 24 C78 22 72 24 70 33 Z" fill="${a.hatAlt}"${sa}/>
      <path d="M40 31 L50 10 L60 31 Z" fill="${a.collar}"${sa}/>
      <circle cx="16" cy="25" r="4" fill="${a.collar}"${strokeAttrs(t, 1.8)}/>
      <circle cx="84" cy="25" r="4" fill="${a.collar}"${strokeAttrs(t, 1.8)}/>
      <circle cx="50" cy="10" r="4" fill="${a.hatColor}"${strokeAttrs(t, 1.8)}/>
    `;
  }
  if (a.hat === 'veil') {
    return `
      <path d="M29 30 L50 12 L71 30 Z" fill="${a.hatAlt}" opacity="0.2"/>
      <path d="M28 31 L34 18 L43 26 L50 15 L57 26 L66 18 L72 31 Z" fill="${a.hatAlt}"${sa}/>
      <circle cx="50" cy="25" r="2.2" fill="#4A7C9B"/>
    `;
  }
  if (a.hat === 'flatcap') {
    return `
      <path d="M20 33 C20 14 80 14 80 33 C66 28 34 28 20 33 Z" fill="${a.hatColor}"${sa}/>
      <path d="M22 33 Q50 39 78 33 L74 28 Q50 32 26 28 Z" fill="${a.hatAlt}"${sa}/>
    `;
  }
  if (a.hat === 'hood') {
    return `<path d="M18 52 C18 16 82 16 82 52 L74 44 C72 27 28 27 26 44 Z" fill="${a.hatColor}"${sa}/>`;
  }
  if (a.hat === 'ranger') {
    return `
      <path d="M24 31 C26 17 70 15 78 29 C64 24 36 25 24 31 Z" fill="${a.hatColor}"${sa}/>
      <path d="M22 30 Q50 37 79 29 L77 34 Q50 40 24 34 Z" fill="${a.hatAlt}" opacity="0.25"/>
      <path d="M68 23 Q79 12 83 8 Q80 19 72 26 Z" fill="${a.hatAlt}"${strokeAttrs(t, 1.5)}/>
    `;
  }
  return '';
}

function renderBorder(a, t) {
  if (!t.isChunky) return '';
  return `<rect x="2" y="2" width="96" height="96" rx="18" fill="none" stroke="${t.ink}" stroke-width="3.2"/>`;
}

export function renderAvatarSvg(index, styleId = DEFAULT_AVATAR_STYLE) {
  const a = getAvatarMeta(index);
  const t = styleTokens(styleId);
  const clipId = `av-clip-${a.id}-${styleId}`;

  const content = [
    renderBackHair(a, t),
    renderOutfit(a, t),
    renderHead(a, t),
    renderFacialHair(a, t),
    renderFaceFeatures(a, t),
    renderFrontHair(a, t),
    renderHat(a, t),
  ].join('\n');

  return `<svg xmlns="http://www.w3.org/2000/svg" width="100" height="100" viewBox="0 0 100 100" style="display:block;width:100%;height:100%;" aria-label="${a.name}">
    ${renderBg(a, t, clipId)}
    <g clip-path="url(#${clipId})">
      ${content}
    </g>
    ${renderBorder(a, t)}
  </svg>`;
}
