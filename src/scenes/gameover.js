import { CONFIG } from '../config.js';
import { screen } from '../core/screen.js';
import { input } from '../core/input.js';
import { audio } from '../core/audio.js';
import { scenes } from '../core/scenes.js';
import { juice, ease } from '../core/juice.js';
import { text, button, hit, drawButton } from '../core/ui.js';

let result = { score: 0, best: 0, newBest: false };
const anim = { s: 0 };
let retryBtn, menuBtn;

export const gameOverScene = {
  pausable: false,

  enter(data = {}) {
    result = { score: 0, best: 0, newBest: false, ...data };
    anim.s = 0;
    juice.tween(anim, { s: 1 }, 0.5, ease.outBack);
    if (result.newBest) { juice.flash(CONFIG.colors.good, 0.25); audio.play('win'); }
    const { width: w, height: h } = screen;
    retryBtn = button(w / 2 - 230, h * 0.72, 210, 84, 'RETRY');
    menuBtn = button(w / 2 + 20, h * 0.72, 210, 84, 'MENU');
  },

  update() {
    if (hit(retryBtn, input.tapped) || input.anyKeyPressed('Space', 'Enter')) { audio.play('click'); scenes.go('game'); }
    else if (hit(menuBtn, input.tapped)) { audio.play('click'); scenes.go('title'); }
  },

  draw(ctx) {
    const { width: w, height: h } = screen;
    ctx.save();
    ctx.translate(w / 2, h * 0.32);
    ctx.scale(anim.s, anim.s);
    text(ctx, 'GAME OVER', 0, 0, { size: 96, weight: 900, stroke: 10 });
    ctx.restore();
    text(ctx, `${result.score}`, w / 2, h * 0.5, { size: 80, weight: 900, color: CONFIG.colors.accent, stroke: 8 });
    text(ctx, result.newBest ? 'NEW BEST!' : `BEST ${result.best}`, w / 2, h * 0.61, { size: 32, color: result.newBest ? CONFIG.colors.good : CONFIG.colors.textMuted });
    drawButton(ctx, retryBtn);
    drawButton(ctx, menuBtn);
  },
};
