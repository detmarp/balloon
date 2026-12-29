import { Pulsar } from '../pulsar/index.js';
import { MenuScene } from './scenes/menu.js';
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
    .register('menu', MenuScene, { title: 'Web things 2' })
    .register('argyle', ArgyleScene, { title: 'Argyle — Web things 2', config: { label: 'Argyle' } })
    .register('brandy', BrandyScene, { title: 'Brandy — Web things 2', config: { label: 'Brandy' } })
    .register('candy', CandyScene, { title: 'Candy — Web things 2', config: { label: 'Candy' } })
    .register('dune', DuneScene, { title: 'Dune — Web things 2', config: { label: 'Dune' } })
    .register('etch', EtchScene, { title: 'Etch — Web things 2', config: { label: 'Etch' } })
    .register('facet', FacetScene, { title: 'Facet — Web things 2', config: { label: 'Facet' } })
    .register('gable', GableScene, { title: 'Gable — Web things 2', config: { label: 'Gable' } })
    .register('haven', HavenScene, { title: 'Haven — Web things 2', config: { label: 'Haven' } })
    .register('ivy', IvyScene, { title: 'Ivy — Web things 2', config: { label: 'Ivy' } })
    .register('jump', JumpScene, { title: 'Jump — Web things 2', config: { label: 'Jump' } })
    .register('kudzu', KudzuScene, { title: 'Kudzu — Web things 2', config: { label: 'Kudzu' } })
    .register('lichen', LichenScene, { title: 'Lichen — Web things 2', config: { label: 'Lichen' } })
    .register('mouse', MouseScene, { title: 'Mouse — Web things 2', config: { label: 'Mouse' } })
    .register('settings', SettingsScene, { title: 'Settings — Web things 2', config: { label: 'Settings' } });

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
