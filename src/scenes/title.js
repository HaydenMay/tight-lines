// Title: your lodge (or the dream lodge on a new save), Continue / New Game / How to play.
import { CONFIG } from '../config.js';
import { screen } from '../core/screen.js';
import { input } from '../core/input.js';
import { audio } from '../core/audio.js';
import { storage } from '../core/storage.js';
import { scenes } from '../core/scenes.js';
import { text, button, drawButton, hit, roundRect } from '../core/ui.js';
import { drawLodgeArt } from '../fishing/lodgeArt.js';

let t = 0, confirmUntil = 0, showHow = false;

const hasSave = () => storage.get('lodge', null) !== null || storage.get('money', 0) > 0 || Object.keys(storage.get('journal', {})).length > 0;

function lodgeLook() {
  const L = storage.get('lodge', null);
  if (!L) return { tackle: CONFIG.lodge.rooms.tackle.styles[0], boathouse: true, aquarium: true, cafe: true, notes: 3 };
  const lv = (k) => L.rooms?.[k]?.level || 0;
  const tk = lv('tackle') ? CONFIG.lodge.rooms.tackle.styles[L.rooms.tackle.style ?? 0] : null;
  return { tackle: tk, boathouse: lv('boathouse') > 0, aquarium: lv('aquarium') > 0, cafe: lv('cafe') > 0, notes: (L.board || []).filter((s) => s.order).length };
}

function buttons() {
  const { width: w, height: h } = screen;
  const b = {};
  let y = h - 420;
  if (hasSave()) { b.cont = button(w / 2 - 190, y, 380, 92, 'CONTINUE', { fontSize: 36, stroke: CONFIG.colors.good }); y += 112; }
  b.fresh = button(w / 2 - 190, y, 380, 80, Date.now() < confirmUntil ? 'TAP AGAIN: START OVER' : 'NEW GAME', { fontSize: Date.now() < confirmUntil ? 24 : 30, stroke: Date.now() < confirmUntil ? CONFIG.colors.danger : CONFIG.colors.accent });
  y += 100;
  b.how = button(w / 2 - 150, y, 300, 66, 'HOW TO PLAY', { fontSize: 24 });
  return b;
}

export const titleScene = {
  pausable: false,

  enter() { t = 0; confirmUntil = 0; showHow = false; },

  update(dt) {
    t += dt;
    const tap = input.tapped;
    if (!tap && !input.anyKeyPressed('Enter')) return;
    input.consumeTap();
    audio.unlock?.();
    if (showHow) { showHow = false; audio.play('click'); return; }
    const b = buttons();
    if ((b.cont && tap && hit(b.cont, tap)) || (!tap && b.cont)) { audio.play('click'); scenes.go('game'); return; }
    if (tap && hit(b.fresh, tap)) {
      if (hasSave() && Date.now() > confirmUntil) { confirmUntil = Date.now() + 3000; audio.play('click'); return; }
      storage.clearAll(['muted']);
      audio.play('powerup');
      scenes.go('game');
      return;
    }
    if (tap && hit(b.how, tap)) { showHow = true; audio.play('click'); }
  },

  draw(ctx) {
    const { width: w, height: h } = screen;
    // sky, lake, grass
    const sky = ctx.createLinearGradient(0, 0, 0, h * 0.22);
    sky.addColorStop(0, '#ffb37a'); sky.addColorStop(1, '#ffe2b0');
    ctx.fillStyle = sky; ctx.fillRect(0, 0, w, h * 0.22);
    ctx.fillStyle = '#4f9fc4'; ctx.fillRect(0, h * 0.2, w, h * 0.1);
    ctx.fillStyle = 'rgba(255,255,255,.35)';
    for (let i = 0; i < 9; i++) { const x = ((i * 137 + t * 22) % (w + 80)) - 40; ctx.fillRect(x, h * 0.215 + (i % 3) * 20, 46, 3); }
    ctx.fillStyle = '#86c95f'; ctx.fillRect(0, h * 0.29, w, h);
    ctx.fillStyle = 'rgba(255,255,255,.07)';
    for (let k = 0; k < 60; k++) { ctx.beginPath(); ctx.ellipse((k * 97) % w, h * 0.29 + ((k * 53) % (h * 0.71)), 14, 5, 0, 0, Math.PI * 2); ctx.fill(); }
    // lodge
    ctx.save();
    const s = Math.min(1.15, (w - 40) / 560, (h - 400 - h * 0.33) / 440);
    ctx.translate(w / 2 - 250 * s, h * 0.33); ctx.scale(s, s);
    drawLodgeArt(ctx, 0, 0, lodgeLook(), t);
    ctx.restore();
    // title
    const bob = Math.sin(t * 1.6) * 5;
    text(ctx, CONFIG.title, w / 2, h * 0.085 + bob, { size: 100, weight: 900, stroke: 12, strokeColor: '#3b2a1c', color: '#fff4dc', maxWidth: w - 80 });
    text(ctx, CONFIG.tagline, w / 2, h * 0.085 + 72, { size: 30, weight: 800, stroke: 6, strokeColor: '#3b2a1c', color: '#ffd35c' });
    // buttons
    const b = buttons();
    const top = (b.cont || b.fresh).y - 30, bot = b.how.y + b.how.h + 30;
    ctx.fillStyle = 'rgba(20,30,45,.35)'; roundRect(ctx, w / 2 - 220, top, 440, bot - top, 28); ctx.fill();
    for (const k of ['cont', 'fresh', 'how']) if (b[k]) drawButton(ctx, b[k]);
    text(ctx, 'Saves automatically on this device', w / 2, h - 46, { size: 18, weight: 700, color: '#2f5a2a' });
    if (showHow) {
      ctx.globalAlpha = 0.75; ctx.fillStyle = '#000'; ctx.fillRect(0, 0, w, h); ctx.globalAlpha = 1;
      ctx.fillStyle = CONFIG.colors.card; roundRect(ctx, 40, 180, w - 80, h - 360, 26); ctx.fill();
      ctx.strokeStyle = CONFIG.colors.accent2; ctx.lineWidth = 4; ctx.stroke();
      text(ctx, 'HOW TO PLAY', w / 2, 250, { size: 40, weight: 900, stroke: 6 });
      let y = 330;
      ctx.font = `600 24px ${CONFIG.font}`;
      for (const para of CONFIG.lodge.howTo) {
        const words = para.split(' '); let line = '';
        const lines = [];
        for (const wd of words) { const test = line ? line + ' ' + wd : wd; if (ctx.measureText(test).width > w - 190) { lines.push(line); line = wd; } else line = test; }
        lines.push(line);
        text(ctx, '•', 80, y, { size: 26, weight: 900, color: CONFIG.colors.accent, align: 'left' });
        for (const ln of lines) { text(ctx, ln, 106, y, { size: 24, weight: 600, align: 'left' }); y += 34; }
        y += 18;
      }
      text(ctx, 'Tap anywhere to close', w / 2, h - 220, { size: 20, weight: 700, color: CONFIG.colors.textMuted });
    }
  },
};
