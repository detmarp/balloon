export const AVATAR_COUNT = 8;

const AVATAR_SPECS = [
  { id: 0, name: 'Rowan', bg: '#fde68a', skin: '#f6d1b8', hair: '#92400e', style: 'bob', accessory: 'blush', mouth: 'smile' },
  { id: 1, name: 'Aldric', bg: '#bfdbfe', skin: '#f1c29b', hair: '#1e293b', style: 'spiky', accessory: 'glasses', mouth: 'grin' },
  { id: 2, name: 'Briar', bg: '#bbf7d0', skin: '#d89b72', hair: '#3f2e21', style: 'curly', accessory: 'bow', mouth: 'smile' },
  { id: 3, name: 'Gareth', bg: '#fecaca', skin: '#8d5524', hair: '#111827', style: 'short', accessory: 'mustache', mouth: 'smirk' },
  { id: 4, name: 'Lyra', bg: '#e9d5ff', skin: '#fde2cf', hair: '#6d28d9', style: 'ponytail', accessory: 'star', mouth: 'open' },
  { id: 5, name: 'Bram', bg: '#fed7aa', skin: '#c68642', hair: '#b45309', style: 'beanie', accessory: 'freckles', mouth: 'smile' },
  { id: 6, name: 'Isolde', bg: '#a5f3fc', skin: '#e0ac69', hair: '#0f766e', style: 'bangs', accessory: 'glasses', mouth: 'grin' },
  { id: 7, name: 'Cedric', bg: '#cbd5e1', skin: '#f5cfa0', hair: '#475569', style: 'tuft', accessory: 'brow', mouth: 'smirk' },
];

export function getAvatarMeta(index) {
  return AVATAR_SPECS[((index % AVATAR_COUNT) + AVATAR_COUNT) % AVATAR_COUNT];
}

export function renderAvatarSvg(index) {
  const a = getAvatarMeta(index);
  let hair = '';
  if (a.style === 'bob') {
    hair = `<path d="M18 52 C18 20 82 20 82 52 L82 68 C76 62 72 56 70 42 C60 46 40 46 30 42 C28 56 24 62 18 68 Z" fill="${a.hair}"/>`;
  } else if (a.style === 'spiky') {
    hair = `<path d="M22 44 L26 22 L38 30 L50 14 L62 30 L74 22 L78 44 C68 36 32 36 22 44 Z" fill="${a.hair}"/>`;
  } else if (a.style === 'curly') {
    hair = `<g fill="${a.hair}"><circle cx="28" cy="36" r="13"/><circle cx="42" cy="24" r="13"/><circle cx="58" cy="24" r="13"/><circle cx="72" cy="36" r="13"/></g>`;
  } else if (a.style === 'short') {
    hair = `<path d="M21 44 C21 20 79 20 79 44 C68 35 32 35 21 44 Z" fill="${a.hair}"/>`;
  } else if (a.style === 'ponytail') {
    hair = `<circle cx="78" cy="30" r="11" fill="${a.hair}"/><path d="M20 46 C22 20 78 20 80 46 C66 36 34 36 20 46 Z" fill="${a.hair}"/>`;
  } else if (a.style === 'beanie') {
    hair = `<path d="M19 42 C19 16 81 16 81 42 Z" fill="#dc2626"/><rect x="17" y="38" width="66" height="9" rx="4.5" fill="#991b1b"/><circle cx="50" cy="15" r="6" fill="#fef2f2"/>`;
  } else if (a.style === 'bangs') {
    hair = `<path d="M18 50 C18 18 82 18 82 50 L74 50 L70 38 L58 46 L50 36 L42 46 L30 38 L26 50 Z" fill="${a.hair}"/>`;
  } else {
    hair = `<path d="M22 42 C24 26 42 20 52 18 C50 28 60 22 66 24 C62 32 76 34 78 44 C66 36 34 36 22 42 Z" fill="${a.hair}"/>`;
  }

  let acc = '';
  if (a.accessory === 'blush') {
    acc = `<circle cx="31" cy="60" r="5" fill="#f87171" opacity="0.45"/><circle cx="69" cy="60" r="5" fill="#f87171" opacity="0.45"/>`;
  } else if (a.accessory === 'glasses') {
    acc = `<g fill="none" stroke="#1e293b" stroke-width="3"><circle cx="38" cy="52" r="9"/><circle cx="62" cy="52" r="9"/><line x1="47" y1="52" x2="53" y2="52"/></g>`;
  } else if (a.accessory === 'bow') {
    acc = `<g fill="#ec4899"><path d="M26 24 L16 18 L18 30 Z"/><path d="M26 24 L36 18 L34 30 Z"/><circle cx="26" cy="24" r="3.5" fill="#fbcfe8"/></g>`;
  } else if (a.accessory === 'mustache') {
    acc = `<path d="M36 65 Q44 59 50 64 Q56 59 64 65 Q56 68 50 65 Q44 68 36 65 Z" fill="${a.hair}"/>`;
  } else if (a.accessory === 'star') {
    acc = `<polygon points="24,18 26,23 31,23 27,26 28,31 24,28 20,31 21,26 17,23 22,23" fill="#facc15"/>`;
  } else if (a.accessory === 'freckles') {
    acc = `<g fill="#7c2d12" opacity="0.65"><circle cx="31" cy="59" r="1.5"/><circle cx="35" cy="62" r="1.5"/><circle cx="69" cy="59" r="1.5"/><circle cx="65" cy="62" r="1.5"/></g>`;
  } else if (a.accessory === 'brow') {
    acc = `<g stroke="${a.hair}" stroke-width="3" stroke-linecap="round"><line x1="31" y1="42" x2="44" y2="44"/><line x1="56" y1="44" x2="69" y2="41"/></g>`;
  }

  let mouth = `<path d="M39 68 Q50 76 61 68" fill="none" stroke="#1e293b" stroke-width="3.2" stroke-linecap="round"/>`;
  if (a.mouth === 'grin') {
    mouth = `<path d="M38 66 Q50 78 62 66 Z" fill="#ffffff" stroke="#1e293b" stroke-width="2.5" stroke-linejoin="round"/>`;
  } else if (a.mouth === 'open') {
    mouth = `<ellipse cx="50" cy="70" rx="6" ry="5" fill="#991b1b" stroke="#1e293b" stroke-width="2.5"/>`;
  } else if (a.mouth === 'smirk') {
    mouth = `<path d="M40 70 Q51 73 61 66" fill="none" stroke="#1e293b" stroke-width="3.2" stroke-linecap="round"/>`;
  }

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" style="display:block;width:100%;height:100%;" aria-label="${a.name}">
    <rect width="100" height="100" rx="16" fill="${a.bg}"/>
    <circle cx="50" cy="54" r="29" fill="${a.skin}" stroke="#1e293b" stroke-width="2.5"/>
    ${hair}
    <circle cx="38" cy="52" r="3.6" fill="#1e293b"/>
    <circle cx="62" cy="52" r="3.6" fill="#1e293b"/>
    <circle cx="39.2" cy="50.8" r="1.2" fill="#fff"/>
    <circle cx="63.2" cy="50.8" r="1.2" fill="#fff"/>
    ${acc}
    ${mouth}
  </svg>`;
}
