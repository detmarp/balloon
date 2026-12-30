import { Pulsar } from '../pulsar/index.js';
import { MenuScene } from './scenes/menu.js';
import { ArgyleScene } from './scenes/argyle.js';
import { BrandyScene } from './scenes/brandy.js';
import { CandyScene } from './scenes/candy.js';
import { DuneScene } from './scenes/dune.js';
import { SettingsScene } from './scenes/settings.js';

export function createLoveLetterApp(options = {}) {
  const pulsar = new Pulsar({
    root: 'menu',
    storageKey: 'love-letter:save',
    ...options,
  });

  pulsar
    .register('menu', MenuScene, { title: 'Love Letter' })
    .register('argyle', ArgyleScene, { title: 'Argyle — Love Letter', config: { label: 'Argyle' } })
    .register('brandy', BrandyScene, { title: 'Brandy — Love Letter', config: { label: 'Brandy' } })
    .register('candy', CandyScene, { title: 'Candy — Love Letter', config: { label: 'Candy' } })
    .register('dune', DuneScene, { title: 'Dune — Love Letter', config: { label: 'Dune' } })
    .register('settings', SettingsScene, { title: 'Settings — Love Letter', config: { label: 'Settings' } });

  return pulsar;
}

if (typeof document !== 'undefined' && !window.__PULSAR_NO_AUTOSTART__) {
  try {
    const pulsar = createLoveLetterApp();
    pulsar.start();
    window.__LOVE_LETTER_APP__ = pulsar;
  } catch (err) {
    const pre = document.createElement('pre');
    pre.style.padding = '16px';
    pre.style.color = '#b91c1c';
    pre.style.whiteSpace = 'pre-wrap';
    pre.textContent = `Startup error:\n${err && err.stack ? err.stack : String(err)}`;
    document.body.appendChild(pre);
  }
}
