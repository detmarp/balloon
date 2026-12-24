import { Pulsar } from '../pulsar/index.js';
import { MenuScene, Scene1, Scene2, Scene1A, Scene1B } from './scenes.js';

export function createPulsarDemo(options = {}) {
  const pulsar = new Pulsar({
    root: 'menu',
    ...options,
  });

  pulsar
    .register('menu', MenuScene, { title: 'Pulsar Demo' })
    .register('scene1', Scene1, { title: 'Scene 1 — Pulsar Demo' })
    .register('scene2', Scene2, { title: 'Scene 2 — Pulsar Demo' })
    .register('scene1a', Scene1A, { title: 'Scene 1A — Pulsar Demo' })
    .register('scene1b', Scene1B, { title: 'Scene 1B — Pulsar Demo' });

  return pulsar;
}

if (typeof document !== 'undefined' && !window.__PULSAR_NO_AUTOSTART__) {
  const pulsar = createPulsarDemo();
  pulsar.start();
  window.__PULSAR_DEMO__ = pulsar;
}
