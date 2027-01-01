import { Pulsar } from '../pulsar/index.js';
import { MoodA } from './mood-a.js';
import { MainScene } from './scenes/main.js';
import { MenuScene } from './scenes/menu.js';
import { SetupScene } from './scenes/setup.js';
import { GameScene } from './scenes/game.js';
import { SettingsScene } from './scenes/settings.js';

export function createLoveLetterApp(options = {}) {
  const pulsar = new Pulsar({
    root: 'menu',
    storageKey: 'love-letter:save',
    ...options,
  });

  pulsar.mood = options.mood || new MoodA();

  pulsar
    .register('main', MainScene, { title: 'Love Letter' })
    .register('menu', MenuScene, { title: 'Menu — Love Letter', config: { label: 'Menu' } })
    .register('setup', SetupScene, { title: 'Setup — Love Letter', config: { label: 'Setup' } })
    .register('game', GameScene, { title: 'Game — Love Letter', config: { label: 'Game' } })
    .register('settings', SettingsScene, { title: 'Settings — Love Letter', config: { label: 'Settings' } });

  return pulsar;
}

if (typeof document !== 'undefined' && !window.__PULSAR_NO_AUTOSTART__) {
  document.addEventListener('selectstart', (e) => e.preventDefault());
  document.addEventListener('dragstart', (e) => e.preventDefault());
  document.addEventListener('contextmenu', (e) => e.preventDefault());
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
