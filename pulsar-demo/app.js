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
import { EtchScene } from './scenes/etch.js';
import { FacetScene } from './scenes/facet.js';
import { GableScene } from './scenes/gable.js';
import { HavenScene } from './scenes/haven.js';
import { IvyScene } from './scenes/ivy.js';
import { JumpScene } from './scenes/jump.js';
import { LichenScene } from './scenes/lichen.js';
import { MouseScene } from './scenes/mouse.js';
import { KudzuScene } from './scenes/kudzu.js';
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
    .register('etch', EtchScene, { title: 'Etch — Pulsar Demo', config: { label: 'Etch' } })
    .register('facet', FacetScene, { title: 'Facet — Pulsar Demo', config: { label: 'Facet' } })
    .register('gable', GableScene, { title: 'Gable — Pulsar Demo', config: { label: 'Gable' } })
    .register('haven', HavenScene, { title: 'Haven — Pulsar Demo', config: { label: 'Haven' } })
    .register('ivy', IvyScene, { title: 'Ivy — Pulsar Demo', config: { label: 'Ivy' } })
    .register('jump', JumpScene, { title: 'Jump — Pulsar Demo', config: { label: 'Jump' } })
    .register('kudzu', KudzuScene, { title: 'Kudzu — Pulsar Demo', config: { label: 'Kudzu' } })
    .register('lichen', LichenScene, { title: 'Lichen — Pulsar Demo', config: { label: 'Lichen' } })
    .register('mouse', MouseScene, { title: 'Mouse — Pulsar Demo', config: { label: 'Mouse' } })
    .register('settings', SettingsScene, { title: 'Settings — Pulsar Demo', config: { label: 'Settings' } });

  return pulsar;
}

if (typeof document !== 'undefined' && !window.__PULSAR_NO_AUTOSTART__) {
  try {
    const pulsar = createPulsarDemo();
    pulsar.start();
    window.__PULSAR_DEMO__ = pulsar;
  } catch (err) {
    const pre = document.createElement('pre');
    pre.style.padding = '16px';
    pre.style.color = '#b91c1c';
    pre.style.whiteSpace = 'pre-wrap';
    pre.textContent = `Startup error:\n${err && err.stack ? err.stack : String(err)}`;
    document.body.appendChild(pre);
  }
}
