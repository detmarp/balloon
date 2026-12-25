import { Pulsar } from '../pulsar/index.js';
import { MenuScene } from './scenes/menu.js';
import { Scene1 } from './scenes/scene1.js';
import { Scene2 } from './scenes/scene2.js';
import { Scene1A } from './scenes/scene1a.js';
import { Scene1B } from './scenes/scene1b.js';
import { ArgyleScene } from './scenes/argyle.js';
import { BrandyScene } from './scenes/brandy.js';
import { CandyScene } from './scenes/candy.js';
import { DuneScene } from './scenes/dune.js';
import { SettingsScene } from './scenes/settings.js';

export function createPulsarDemo(options = {}) {
  const pulsar = new Pulsar({
    root: 'menu',
    storageKey: 'pulsar-demo:save',
    ...options,
  });

  pulsar
    .register('menu', MenuScene, { title: 'Pulsar Demo' })
    .register('scene1', Scene1, { title: 'Scene 1 — Pulsar Demo', config: { label: 'Scene 1' } })
    .register('scene2', Scene2, { title: 'Scene 2 — Pulsar Demo', config: { label: 'Scene 2' } })
    .register('scene1a', Scene1A, { title: 'Scene 1A — Pulsar Demo', config: { label: 'Scene 1A' } })
    .register('scene1b', Scene1B, { title: 'Scene 1B — Pulsar Demo', config: { label: 'Scene 1B' } })
    .register('argyle', ArgyleScene, { title: 'Argyle — Pulsar Demo', config: { label: 'Argyle' } })
    .register('brandy', BrandyScene, { title: 'Brandy — Pulsar Demo', config: { label: 'Brandy' } })
    .register('candy', CandyScene, { title: 'Candy — Pulsar Demo', config: { label: 'Candy' } })
    .register('dune', DuneScene, { title: 'Dune — Pulsar Demo', config: { label: 'Dune' } })
    .register('settings', SettingsScene, { title: 'Settings — Pulsar Demo', config: { label: 'Settings' } });

  return pulsar;
}

if (typeof document !== 'undefined' && !window.__PULSAR_NO_AUTOSTART__) {
  const pulsar = createPulsarDemo();
  pulsar.start();
  window.__PULSAR_DEMO__ = pulsar;
}
