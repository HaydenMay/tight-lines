// ============================================================
//  Boot + game loop. You rarely need to edit this file.
//  Game code lives in src/scenes/. Tunable values in src/config.js.
//
//  Built-in controls:
//    Esc / P  pause      M  mute      R  restart current scene
//    `        live tuning panel (or add ?debug to the URL)
// ============================================================
import { CONFIG } from './config.js';
import { screen } from './core/screen.js';
import { input } from './core/input.js';
import { audio } from './core/audio.js';
import { juice } from './core/juice.js';
import { scenes } from './core/scenes.js';
import { tuner } from './core/tuner.js';
import { text, button, hit, drawButton } from './core/ui.js';

import { titleScene } from './scenes/title.js';
import { gameScene } from './scenes/game.js';
import { gameOverScene } from './scenes/gameover.js';

const canvas = document.getElementById('game');
document.title = CONFIG.title;
screen.init(canvas);
input.init(canvas);
tuner.init();
input.onFirstGesture(() => { audio.unlock(); audio.startMusic(); audio.startAmbient(); });

scenes.register('title', titleScene);
scenes.register('game', gameScene);
scenes.register('gameover', gameOverScene);
scenes.go('title');

// ---- Pause / mute HUD (top-right, touch friendly) ----
let paused = false;
const hudSize = 64, hudPad = 16;
const hud = () => ({
  pause: button(screen.width - hudPad - hudSize, hudPad, hudSize, hudSize, 'II', { fontSize: 26 }),
  mute: button(screen.width - hudPad * 2 - hudSize * 2, hudPad, hudSize, hudSize, '', { fontSize: 22 }),
});

const canPause = () => scenes.current?.pausable !== false;
function setPaused(p) {
  if (p && !canPause()) return;
  paused = p;
  p ? audio.pauseAll() : audio.resumeAll();
}

document.addEventListener('visibilitychange', () => { if (document.hidden) setPaused(true); });

// ---- Loop ----
let last = performance.now();
let fps = 60;

function frameInner(now) {
  const rawDt = Math.min(0.05, (now - last) / 1000);
  last = now;
  fps += (1 / Math.max(rawDt, 0.001) - fps) * 0.05;

  // Global controls
  const h = hud();
  if (input.keyPressed('Escape') || input.keyPressed('KeyP')) setPaused(!paused);
  if (input.keyPressed('KeyM')) audio.toggleMute();
  if (input.keyPressed('KeyR') && !paused) { juice.clear(); scenes.go(scenes.currentName); }
  if (hit(h.mute, input.tapped)) { audio.toggleMute(); input.consumeTap(); }
  else if (canPause() && hit(h.pause, input.tapped)) { setPaused(!paused); input.consumeTap(); audio.play('click'); }
  else if (paused && input.tapped) { setPaused(false); input.consumeTap(); }

  // Update
  if (!paused) {
    const dt = juice.update(rawDt);
    scenes.update(dt);
  }

  // Draw
  const ctx = screen.ctx;
  screen.begin();
  ctx.save();
  juice.applyShake(ctx);
  scenes.draw(ctx);
  juice.draw(ctx);
  ctx.restore();
  juice.drawFlash(ctx, screen.width, screen.height);

  // HUD
  h.mute.label = audio.muted ? '🔇' : '🔊';
  drawButton(ctx, h.mute);
  if (canPause()) drawButton(ctx, h.pause);

  if (paused) {
    ctx.globalAlpha = 0.6;
    ctx.fillStyle = CONFIG.colors.overlay;
    ctx.fillRect(0, 0, screen.width, screen.height);
    ctx.globalAlpha = 1;
    text(ctx, 'PAUSED', screen.width / 2, screen.height / 2 - 30, { size: 72, weight: 900, stroke: 8 });
    text(ctx, 'Tap or press Esc to resume', screen.width / 2, screen.height / 2 + 40, { size: 28, color: CONFIG.colors.textMuted });
  }
  if (CONFIG.debug && CONFIG.showFps) {
    text(ctx, `${Math.round(fps)} fps`, screen.width - 16, screen.height - 16, { size: 18, align: 'right', baseline: 'bottom', color: CONFIG.colors.good });
  }
  screen.end();
  drawRotateHint(ctx);

  input.endFrame();
}

// One bad frame shouldn't freeze the whole game: log it and keep going.
let lastErr = '';
function frame(now) {
  try { frameInner(now); } catch (e) {
    const msg = String(e?.stack || e);
    if (msg !== lastErr) { console.error(e); lastErr = msg; }
    try { screen.ctx.restore(); input.endFrame(); } catch { /* best effort */ }
  }
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

// If the phone is held opposite to the game's orientation, show a hint
// in the empty letterbox space.
function drawRotateHint(ctx) {
  // Only the common case: landscape game on an upright phone.
  const portraitWindow = window.innerHeight > window.innerWidth;
  if (!portraitWindow || CONFIG.orientation === 'portrait' || screen.offsetY < 60) return;
  ctx.setTransform(screen.dpr, 0, 0, screen.dpr, 0, 0);
  const cx = window.innerWidth / 2;
  const cy = screen.offsetY + screen.height * screen.scale + screen.offsetY / 2;
  text(ctx, 'Rotate your phone for a bigger view', cx, cy, { size: 16, weight: 700, color: CONFIG.colors.textMuted });
}
