// "Juice" = the stuff that makes a game feel good.
//   juice.shake(12)                         -> screen shake
//   juice.hitstop(0.06)                     -> freeze a few frames on impact
//   juice.burst(x, y, { color, count })     -> particle burst
//   juice.floatText(x, y, '+100', color)    -> rising score text
//   juice.tween(obj, { scale: 1 }, 0.3, ease.outBack)
//   juice.flash(color, 0.15)                -> full-screen flash
import { CONFIG } from '../config.js';

export const ease = {
  linear: (t) => t,
  inQuad: (t) => t * t,
  outQuad: (t) => 1 - (1 - t) * (1 - t),
  inOutQuad: (t) => (t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2),
  outCubic: (t) => 1 - Math.pow(1 - t, 3),
  outBack: (t) => { const c1 = 1.70158, c3 = c1 + 1; return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2); },
  outElastic: (t) => (t === 0 || t === 1 ? t : Math.pow(2, -10 * t) * Math.sin((t * 10 - 0.75) * (2 * Math.PI / 3)) + 1),
};

let shakeAmount = 0;
let hitstopTime = 0;
let flashColor = null, flashTime = 0, flashDuration = 0;
const particles = [];
const floaters = [];
const tweens = [];

export const juice = {
  shake(amount) { shakeAmount = Math.min(CONFIG.juice.maxShake, shakeAmount + amount); },
  hitstop(seconds) { hitstopTime = Math.max(hitstopTime, seconds * CONFIG.juice.hitstopScale); },
  get frozen() { return hitstopTime > 0; },

  flash(color = '#ffffff', duration = 0.12) { flashColor = color; flashTime = flashDuration = duration; },

  burst(x, y, { color = CONFIG.colors.accent, count = 14, speed = 380, life = 0.6, size = 6, gravity = true } = {}) {
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const s = speed * (0.35 + Math.random() * 0.65);
      particles.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, life, maxLife: life, size: size * (0.6 + Math.random() * 0.8), color, gravity });
    }
  },

  floatText(x, y, text, color = CONFIG.colors.text, size = 34) {
    floaters.push({ x, y, text, color, size, life: 0.9, maxLife: 0.9 });
  },

  tween(obj, props, duration, easing = ease.outQuad, onDone) {
    const from = {};
    for (const k in props) from[k] = obj[k];
    tweens.push({ obj, from, to: props, t: 0, duration, easing, onDone });
  },

  clear() { particles.length = 0; floaters.length = 0; tweens.length = 0; shakeAmount = 0; hitstopTime = 0; },

  // Returns the dt the game should use (0 during hit-stop).
  update(dt) {
    if (hitstopTime > 0) { hitstopTime -= dt; }
    shakeAmount = Math.max(0, shakeAmount - shakeAmount * CONFIG.juice.shakeDecayPerSecond * dt - 0.01);
    if (flashTime > 0) flashTime -= dt;

    for (let i = tweens.length - 1; i >= 0; i--) {
      const tw = tweens[i];
      tw.t = Math.min(1, tw.t + dt / tw.duration);
      const k = tw.easing(tw.t);
      for (const p in tw.to) tw.obj[p] = tw.from[p] + (tw.to[p] - tw.from[p]) * k;
      if (tw.t >= 1) { tweens.splice(i, 1); tw.onDone?.(); }
    }
    for (let i = particles.length - 1; i >= 0; i--) {
      const p = particles[i];
      p.life -= dt;
      if (p.life <= 0) { particles.splice(i, 1); continue; }
      if (p.gravity) p.vy += CONFIG.juice.particleGravity * dt;
      p.vx *= 0.98; p.x += p.vx * dt; p.y += p.vy * dt;
    }
    for (let i = floaters.length - 1; i >= 0; i--) {
      const f = floaters[i];
      f.life -= dt; f.y -= 70 * dt;
      if (f.life <= 0) floaters.splice(i, 1);
    }
    return hitstopTime > 0 ? 0 : dt;
  },

  applyShake(ctx) {
    if (shakeAmount <= 0) return;
    ctx.translate((Math.random() * 2 - 1) * shakeAmount, (Math.random() * 2 - 1) * shakeAmount);
  },

  draw(ctx) {
    for (const p of particles) {
      ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size * (0.4 + 0.6 * (p.life / p.maxLife)), 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    for (const f of floaters) {
      const t = f.life / f.maxLife;
      ctx.globalAlpha = Math.min(1, t * 2);
      ctx.font = `900 ${f.size * (1 + (1 - t) * 0.2)}px ${CONFIG.font}`;
      ctx.lineWidth = 6; ctx.strokeStyle = '#000';
      ctx.strokeText(f.text, f.x, f.y);
      ctx.fillStyle = f.color;
      ctx.fillText(f.text, f.x, f.y);
    }
    ctx.globalAlpha = 1;
  },

  drawFlash(ctx, w, h) {
    if (flashTime <= 0 || !flashColor) return;
    ctx.globalAlpha = (flashTime / flashDuration) * 0.6;
    ctx.fillStyle = flashColor;
    ctx.fillRect(0, 0, w, h);
    ctx.globalAlpha = 1;
  },
};
