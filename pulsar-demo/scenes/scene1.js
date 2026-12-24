import { buildScreen } from './screen.js';

export class Scene1 {
  constructor(ctx) {
    buildScreen(ctx, {
      title: 'Scene 1',
      extraButtons: [
        { label: 'Go to 1A', target: 'scene1a' },
        { label: 'Go to 1B', target: 'scene1b' },
      ],
    });
  }
}
