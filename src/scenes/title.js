import { CONFIG } from '../config.js';
import { screen } from '../core/screen.js';
import { input } from '../core/input.js';
import { audio } from '../core/audio.js';
import { storage } from '../core/storage.js';
import { scenes } from '../core/scenes.js';
import { text } from '../core/ui.js';

let t = 0;

export const titleScene = {
  pausable: false,

  enter() { t = 0; },

  update(dt) {
    t += dt;
    if (input.tapped || input.anyKeyPressed('Space', 'Enter')) {
      audio.play('click');
      input.consumeTap();
      scenes.go('game');
    }
  },

  draw(ctx) {
    const { width: w, height: h } = screen;
    const bob = Math.sin(t * 2) * 6;
    text(ctx, CONFIG.title, w / 2, h * 0.4 + bob, { size: Math.min(110, w / 9), weight: 900, stroke: 10, color: CONFIG.colors.text });
    text(ctx, CONFIG.tagline, w / 2, h * 0.62, { size: 36, color: CONFIG.colors.accent2, alpha: 0.6 + 0.4 * Math.sin(t * 4) });
    const best = storage.get('best', 0);
    if (best > 0) text(ctx, `BEST ${best}`, w / 2, h * 0.75, { size: 28, color: CONFIG.colors.textMuted });
  },
};
