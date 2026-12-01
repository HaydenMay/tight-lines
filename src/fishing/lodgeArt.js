// Grandpa's Lodge, cozy edition: soft rounded shapes, scalloped roofs, log cabins, flowers.
// drawLodgeArt(ctx, ox, oy, st, t) draws the whole lodge in a ~460×270 footprint at (ox, oy).
// st = { tackle: style|null, boathouse: bool, aquarium: bool, cafe: bool, notes: n }
// Every color lives in CONFIG.lodgeArt so it's tunable.
import { CONFIG } from '../config.js';
import { roundRect, text } from '../core/ui.js';

const P = () => CONFIG.lodgeArt;

function shade(hex, amt) {
  if (!hex || hex[0] !== '#') return hex;
  const n = parseInt(hex.slice(1), 16);
  const f = (c) => Math.round(Math.max(0, Math.min(255, amt > 0 ? c + (255 - c) * amt : c * (1 + amt))));
  return `rgb(${f((n >> 16) & 255)},${f((n >> 8) & 255)},${f(n & 255)})`;
}
const ol = (c) => shade(c, -P().outline);
const rnd = (i) => ((Math.sin(i * 12.9898 + 4.1) * 43758.5453) % 1 + 1) % 1;   // stable pseudo-random

function fs(ctx, fill, lw = 3, stroke = null) {
  ctx.fillStyle = fill; ctx.fill();
  if (lw) { ctx.lineWidth = lw; ctx.strokeStyle = stroke || ol(fill); ctx.lineJoin = 'round'; ctx.stroke(); }
}
function ell(ctx, x, y, rx, ry) { ctx.beginPath(); ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2); }
function shadow(ctx, x, y, rx, ry, a = 0.18) { ctx.fillStyle = `rgba(30,50,20,${a})`; ell(ctx, x, y, rx, ry); ctx.fill(); }

// ---------- building parts ----------
function logWall(ctx, x, y, w, h, base, worn) {
  const rows = Math.max(3, Math.round(h / 18)), rh = h / rows;
  ctx.save();
  roundRect(ctx, x, y, w, h, 6); fs(ctx, base, 3);
  ctx.clip();
  for (let i = 0; i < rows; i++) {
    const ly = y + i * rh;
    ctx.fillStyle = shade(base, i % 2 ? -0.05 : 0.05); ctx.fillRect(x, ly, w, rh);
    ctx.fillStyle = shade(base, 0.22); ctx.fillRect(x, ly + 2, w, 2);          // top light on each log
    ctx.fillStyle = shade(base, -0.28); ctx.fillRect(x, ly + rh - 2.5, w, 2.5); // groove
  }
  if (worn) for (let i = 0; i < 7; i++) { ctx.fillStyle = 'rgba(60,50,40,.22)'; ell(ctx, x + rnd(i) * w, y + rnd(i + 9) * h, 10 + rnd(i + 3) * 16, 5 + rnd(i + 5) * 6); ctx.fill(); }
  ctx.restore();
  // round log ends poking out at the corners
  for (let i = 0; i < rows; i++) {
    const cy = y + (i + 0.5) * rh, r = rh * 0.5;
    for (const cx of [x - 2, x + w + 2]) {
      ell(ctx, cx, cy, r * 0.85, r); fs(ctx, shade(base, 0.12), 2);
      ctx.strokeStyle = shade(base, -0.2); ctx.lineWidth = 1.2; ell(ctx, cx, cy, r * 0.42, r * 0.5); ctx.stroke();
    }
  }
}

function scallopRoof(ctx, x, y, w, h, color, { worn = false, tarp = false } = {}) {
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(x - 16, y + h);
  ctx.lineTo(x + 2, y + 12); ctx.quadraticCurveTo(x + 4, y, x + 18, y);
  ctx.lineTo(x + w - 18, y); ctx.quadraticCurveTo(x + w - 4, y, x + w - 2, y + 12);
  ctx.lineTo(x + w + 16, y + h);
  ctx.quadraticCurveTo(x + w / 2, y + h + 12, x - 16, y + h);
  ctx.closePath();
  fs(ctx, color, 3.5);
  ctx.clip();
  // scalloped shingles
  for (let r = 0, yy = y + 6; yy < y + h + 12; r++, yy += 15) {
    for (let xx = x - 24 + (r % 2) * 11; xx < x + w + 24; xx += 22) {
      ctx.beginPath(); ctx.arc(xx + 11, yy, 11, 0, Math.PI);
      ctx.fillStyle = shade(color, (r + Math.floor(xx / 22)) % 3 === 0 ? 0.08 : -0.03); ctx.fill();
      ctx.strokeStyle = shade(color, -0.25); ctx.lineWidth = 1.5; ctx.stroke();
    }
  }
  ctx.fillStyle = 'rgba(255,255,255,.18)'; ctx.fillRect(x, y, w, 7);   // ridge light
  if (worn) {
    for (let i = 0; i < 3; i++) { ctx.fillStyle = 'rgba(40,30,25,.55)'; ell(ctx, x + w * (0.2 + i * 0.3), y + h * (0.35 + rnd(i) * 0.3), 13, 8); ctx.fill(); }
    ctx.fillStyle = 'rgba(90,110,60,.45)';                                  // moss
    for (let i = 0; i < 5; i++) { ell(ctx, x + rnd(i + 20) * w, y + h * 0.75 + rnd(i + 30) * 10, 14, 5); ctx.fill(); }
  }
  ctx.restore();
  if (tarp) {
    ctx.save(); ctx.translate(x + w * 0.62, y + h * 0.42); ctx.rotate(-0.12);
    roundRect(ctx, -34, -22, 68, 44, 8); fs(ctx, P().tarp, 3);
    ctx.fillStyle = 'rgba(255,255,255,.2)'; ctx.fillRect(-30, -18, 60, 6);
    for (const [px, py] of [[-30, -18], [30, -18], [-30, 18], [30, 18]]) { ctx.fillStyle = '#e9e2cf'; ell(ctx, px, py, 3, 3); ctx.fill(); }
    ctx.restore();
  }
}

function roundWindow(ctx, cx, cy, w, h, { lit = true, boarded = false, box = false, flowerSeed = 0, t = 0 } = {}) {
  const x = cx - w / 2, y = cy - h / 2;
  roundRect(ctx, x - 5, y - 5, w + 10, h + 10, 12); fs(ctx, P().trim, 3);
  roundRect(ctx, x, y, w, h, 9);
  if (boarded) fs(ctx, '#3d342c', 0);
  else {
    const g = ctx.createLinearGradient(x, y, x, y + h);
    g.addColorStop(0, lit ? P().glow : '#9cc6d6'); g.addColorStop(1, lit ? shade(P().glow, -0.12) : '#7aa6b8');
    fs(ctx, g, 0);
    if (lit) { ctx.globalAlpha = 0.18 + 0.06 * Math.sin(t * 1.5 + cx); roundRect(ctx, x - 12, y - 12, w + 24, h + 24, 18); ctx.fillStyle = P().glow; ctx.fill(); ctx.globalAlpha = 1; }
    ctx.fillStyle = P().trim; ctx.fillRect(cx - 1.5, y, 3, h); ctx.fillRect(x, cy - 1.5, w, 3);
    ctx.fillStyle = 'rgba(255,255,255,.5)'; roundRect(ctx, x + 4, y + 4, 6, h * 0.35, 3); ctx.fill();
  }
  if (boarded) {
    for (const [a, b] of [[-0.35, -4], [0.3, 5]]) {
      ctx.save(); ctx.translate(cx, cy + b); ctx.rotate(a);
      roundRect(ctx, -w / 2 - 8, -5, w + 16, 10, 3); fs(ctx, P().plank, 2);
      ctx.fillStyle = '#8a8a8a'; ell(ctx, -w / 2 - 3, 0, 1.8, 1.8); ctx.fill(); ell(ctx, w / 2 + 3, 0, 1.8, 1.8); ctx.fill();
      ctx.restore();
    }
  }
  if (box) {
    roundRect(ctx, x - 8, y + h + 4, w + 16, 12, 4); fs(ctx, P().flowerBox, 2.5);
    flowers(ctx, cx, y + h + 3, Math.round(w / 9), flowerSeed, w * 0.9);
  }
}

function archDoor(ctx, cx, by, w, h, color, { worn = false } = {}) {
  ctx.save();
  if (worn) { ctx.translate(cx, by); ctx.rotate(0.05); ctx.translate(-cx, -by); }
  const x = cx - w / 2, y = by - h;
  roundRect(ctx, x - 5, y - 5, w + 10, h + 5, w / 2 + 5); fs(ctx, P().trim, 3);
  roundRect(ctx, x, y, w, h, w / 2); fs(ctx, worn ? '#6d6259' : color, 3);
  ctx.save(); roundRect(ctx, x, y, w, h, w / 2); ctx.clip();
  ctx.fillStyle = 'rgba(0,0,0,.12)'; for (let i = 1; i < 4; i++) ctx.fillRect(x + (w / 4) * i - 1, y, 2, h);
  ctx.restore();
  ctx.fillStyle = '#f2c94c'; ell(ctx, cx + w * 0.28, by - h * 0.42, 3.2, 3.2); ctx.fill();
  ctx.restore();
  roundRect(ctx, cx - w / 2 - 10, by - 2, w + 20, 9, 4); fs(ctx, '#bfb4a2', 2);   // step
}

function flowers(ctx, cx, y, n, seed, spread = 40) {
  const cols = P().flowers;
  for (let i = 0; i < n; i++) {
    const fx = cx - spread / 2 + (spread / Math.max(1, n - 1)) * i + (rnd(seed + i) - 0.5) * 6, fy = y - 4 - rnd(seed + i + 7) * 6;
    ctx.fillStyle = shade(P().bush, -0.1); ell(ctx, fx, fy + 5, 5, 3.5); ctx.fill();
    const c = cols[Math.floor(rnd(seed + i * 3) * cols.length)];
    for (let k = 0; k < 5; k++) { const a = (k / 5) * Math.PI * 2; ctx.fillStyle = c; ell(ctx, fx + Math.cos(a) * 3, fy + Math.sin(a) * 3, 2.8, 2.8); ctx.fill(); }
    ctx.fillStyle = '#ffe48a'; ell(ctx, fx, fy, 1.8, 1.8); ctx.fill();
  }
}

function bush(ctx, x, y, r, seed = 0, berries = false) {
  shadow(ctx, x + 4, y + r * 0.5, r * 1.2, r * 0.45);
  ctx.beginPath();
  ctx.arc(x - r * 0.5, y, r * 0.7, 0, Math.PI * 2); ctx.arc(x + r * 0.5, y, r * 0.7, 0, Math.PI * 2); ctx.arc(x, y - r * 0.45, r * 0.8, 0, Math.PI * 2);
  fs(ctx, P().bush, 0);
  ctx.strokeStyle = ol(P().bush); ctx.lineWidth = 2.5;
  ctx.beginPath(); ctx.arc(x - r * 0.5, y, r * 0.7, Math.PI * 0.5, Math.PI * 1.35); ctx.stroke();
  ctx.beginPath(); ctx.arc(x + r * 0.5, y, r * 0.7, -Math.PI * 0.35, Math.PI * 0.5); ctx.stroke();
  ctx.beginPath(); ctx.arc(x, y - r * 0.45, r * 0.8, Math.PI * 1.1, Math.PI * 1.9); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(x - r * 0.9, y + r * 0.55); ctx.lineTo(x + r * 0.9, y + r * 0.55); ctx.stroke();
  ctx.fillStyle = 'rgba(255,255,255,.22)'; ell(ctx, x - r * 0.2, y - r * 0.75, r * 0.35, r * 0.2); ctx.fill();
  if (berries) for (let i = 0; i < 4; i++) { ctx.fillStyle = P().flowers[0]; ell(ctx, x - r * 0.6 + rnd(seed + i) * r * 1.2, y - r * 0.5 + rnd(seed + i + 5) * r * 0.8, 2.6, 2.6); ctx.fill(); }
}

function tuft(ctx, x, y, s = 1, seed = 0) {
  ctx.fillStyle = P().weeds; ctx.strokeStyle = ol(P().weeds); ctx.lineWidth = 1.5;
  for (let i = 0; i < 4; i++) {
    const bx = x + (i - 1.5) * 5 * s, hgt = (14 + rnd(seed + i) * 12) * s, lean = (rnd(seed + i + 3) - 0.5) * 10 * s;
    ctx.beginPath(); ctx.moveTo(bx - 3 * s, y); ctx.quadraticCurveTo(bx + lean * 0.3, y - hgt * 0.6, bx + lean, y - hgt); ctx.quadraticCurveTo(bx + lean * 0.2 + 2, y - hgt * 0.5, bx + 3 * s, y); ctx.closePath(); ctx.fill(); ctx.stroke();
  }
}

function plank(ctx, x, y, w, rot) {
  ctx.save(); ctx.translate(x, y); ctx.rotate(rot);
  shadow(ctx, 3, 6, w / 2, 5, 0.15);
  roundRect(ctx, -w / 2, -5, w, 10, 3); fs(ctx, P().plank, 2);
  ctx.restore();
}

function barrel(ctx, x, y, broken = false) {
  shadow(ctx, x + 3, y + 2, 16, 6);
  roundRect(ctx, x - 13, y - 32, 26, 34, 8); fs(ctx, broken ? '#8a7766' : '#b0784a', 2.5);
  ctx.fillStyle = '#5d5550'; ctx.fillRect(x - 13, y - 25, 26, 3); ctx.fillRect(x - 13, y - 8, 26, 3);
  ell(ctx, x, y - 32, 12, 5); fs(ctx, broken ? '#6d5d50' : '#d29a66', 2);
  if (broken) { ctx.fillStyle = '#3d342c'; ell(ctx, x + 4, y - 18, 5, 7); ctx.fill(); }
}

function smoke(ctx, x, y, t) {
  for (let i = 0; i < 5; i++) {
    const k = (t * 0.25 + i / 5) % 1;
    ctx.globalAlpha = (1 - k) * 0.55;
    ctx.fillStyle = P().smoke;
    ell(ctx, x + Math.sin(k * 5 + i) * 6 + k * 18, y - k * 80, 6 + k * 13, 6 + k * 11); ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function hangingSign(ctx, cx, y, label, w = 150) {
  ctx.strokeStyle = '#6b5a48'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(cx - w * 0.32, y - 10); ctx.lineTo(cx - w * 0.32, y); ctx.moveTo(cx + w * 0.32, y - 10); ctx.lineTo(cx + w * 0.32, y); ctx.stroke();
  roundRect(ctx, cx - w / 2, y, w, 30, 9); fs(ctx, P().sign, 3);
  ctx.fillStyle = 'rgba(255,255,255,.25)'; roundRect(ctx, cx - w / 2 + 5, y + 4, w - 10, 6, 3); ctx.fill();
  text(ctx, label, cx, y + 16, { size: 14, weight: 900, color: '#5a3d22', maxWidth: w - 14 });
}

function awning(ctx, x, y, w, c1, c2) {
  const stripes = Math.max(4, Math.round(w / 22)), sw = w / stripes;
  for (let i = 0; i < stripes; i++) {
    ctx.beginPath();
    ctx.moveTo(x + i * sw, y); ctx.lineTo(x + (i + 1) * sw, y);
    ctx.lineTo(x + (i + 1) * sw + 4, y + 24); ctx.arc(x + i * sw + sw / 2 + 2, y + 24, sw / 2 + 2, 0, Math.PI); ctx.closePath();
    ctx.fillStyle = i % 2 ? c2 : c1; ctx.fill();
  }
  ctx.strokeStyle = ol(c1); ctx.lineWidth = 2.5;
  ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + w, y); ctx.stroke();
  for (let i = 0; i < stripes; i++) { ctx.beginPath(); ctx.arc(x + i * sw + sw / 2 + 2, y + 24, sw / 2 + 2, 0, Math.PI); ctx.stroke(); }
  ctx.fillStyle = 'rgba(0,0,0,.12)'; ctx.fillRect(x + 4, y + 36, w - 4, 6);
}

function rodRack(ctx, x, y) {
  shadow(ctx, x + 20, y + 2, 28, 6);
  ctx.fillStyle = '#8a5a34';
  roundRect(ctx, x, y - 50, 6, 52, 3); fs(ctx, '#8a5a34', 2); roundRect(ctx, x + 38, y - 50, 6, 52, 3); fs(ctx, '#8a5a34', 2);
  roundRect(ctx, x - 2, y - 40, 48, 6, 3); fs(ctx, '#a06a3e', 2);
  const cols = ['#e0604f', '#4f8fe0', '#f2c94c'];
  for (let i = 0; i < 3; i++) {
    const rx = x + 10 + i * 12;
    ctx.strokeStyle = '#3b2a1c'; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.moveTo(rx, y - 2); ctx.lineTo(rx + 4, y - 58); ctx.stroke();
    roundRect(ctx, rx - 3, y - 18, 6, 16, 3); fs(ctx, cols[i], 1.5);
    ctx.fillStyle = '#c9ced6'; ell(ctx, rx + 4, y - 22, 3.5, 3.5); ctx.fill();
  }
}

function baitCooler(ctx, x, y) {
  shadow(ctx, x + 3, y + 2, 22, 6);
  roundRect(ctx, x - 20, y - 24, 40, 26, 6); fs(ctx, '#4f9be0', 2.5);
  roundRect(ctx, x - 22, y - 30, 44, 9, 4); fs(ctx, '#f4f1ea', 2.5);
  ctx.fillStyle = 'rgba(255,255,255,.3)'; ctx.fillRect(x - 16, y - 19, 8, 14);
}

function playerCooler(ctx, x, y) {   // Grandpa's old cooler: your cooler
  shadow(ctx, x + 3, y + 2, 22, 6);
  roundRect(ctx, x - 20, y - 24, 40, 26, 6); fs(ctx, '#e0604f', 2.5);
  roundRect(ctx, x - 22, y - 30, 44, 9, 4); fs(ctx, '#f4f1ea', 2.5);
  ctx.fillStyle = '#f4f1ea'; ctx.fillRect(x - 12, y - 14, 24, 5);
  ctx.fillStyle = 'rgba(255,255,255,.3)'; ctx.fillRect(x - 16, y - 19, 6, 14);
}

function easel(ctx, x, y, label) {
  ctx.strokeStyle = '#7a5130'; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(x - 14, y); ctx.lineTo(x - 4, y - 46); ctx.moveTo(x + 14, y); ctx.lineTo(x + 4, y - 46); ctx.stroke();
  roundRect(ctx, x - 20, y - 46, 40, 30, 4); fs(ctx, '#3f5a46', 3, '#7a5130');
  text(ctx, label, x, y - 31, { size: 11, weight: 900, color: '#f4f1ea' });
}

function canoe(ctx, x, y, w) {
  ell(ctx, x, y, w / 2, 9); fs(ctx, '#e0604f', 2.5);
  ell(ctx, x, y - 1, w / 2 - 6, 5); fs(ctx, '#8a3b2e', 0);
  ctx.fillStyle = '#f4e7c9'; ctx.fillRect(x - 3, y - 6, 6, 10);
}

function lifeRing(ctx, x, y) {
  ctx.lineWidth = 7; ctx.strokeStyle = '#f4f1ea'; ctx.beginPath(); ctx.arc(x, y, 11, 0, Math.PI * 2); ctx.stroke();
  ctx.strokeStyle = '#e0604f';
  for (let i = 0; i < 4; i++) { ctx.beginPath(); ctx.arc(x, y, 11, i * Math.PI / 2, i * Math.PI / 2 + 0.6); ctx.stroke(); }
  ctx.lineWidth = 1.5; ctx.strokeStyle = 'rgba(0,0,0,.35)'; ctx.beginPath(); ctx.arc(x, y, 14.5, 0, Math.PI * 2); ctx.stroke(); ctx.beginPath(); ctx.arc(x, y, 7.5, 0, Math.PI * 2); ctx.stroke();
}

function lanternString(ctx, x1, y1, x2, y2, t, sag = 22) {
  ctx.strokeStyle = '#5b4a3a'; ctx.lineWidth = 1.5;
  const mx = (x1 + x2) / 2, my = (y1 + y2) / 2 + sag;
  ctx.beginPath(); ctx.moveTo(x1, y1); ctx.quadraticCurveTo(mx, my, x2, y2); ctx.stroke();
  const n = Math.max(3, Math.round(Math.hypot(x2 - x1, y2 - y1) / 22));
  for (let i = 1; i < n; i++) {
    const k = i / n, ix = (1 - k) * (1 - k) * x1 + 2 * (1 - k) * k * mx + k * k * x2, iy = (1 - k) * (1 - k) * y1 + 2 * (1 - k) * k * my + k * k * y2;
    const c = P().lanterns[i % P().lanterns.length];
    ctx.globalAlpha = 0.25 + 0.1 * Math.sin(t * 2 + i); ctx.fillStyle = c; ell(ctx, ix, iy + 5, 9, 9); ctx.fill(); ctx.globalAlpha = 1;
    ell(ctx, ix, iy + 5, 4, 5); fs(ctx, c, 1.5);
  }
}

function cafeTable(ctx, x, y, c1, c2) {
  shadow(ctx, x + 4, y + 4, 34, 10);
  for (const dx of [-22, 22]) { roundRect(ctx, x + dx - 7, y - 10, 14, 14, 4); fs(ctx, '#d9b27c', 2); }   // stools
  ell(ctx, x, y - 4, 18, 8); fs(ctx, '#f4f1ea', 2.5);
  ctx.fillStyle = '#7a5130'; ctx.fillRect(x - 1.5, y - 52, 3, 46);
  // umbrella
  const r = 32;
  for (let i = 0; i < 6; i++) {
    ctx.beginPath(); ctx.moveTo(x, y - 62);
    ctx.ellipse(x, y - 50, r, 13, 0, Math.PI + (i / 6) * Math.PI, Math.PI + ((i + 1) / 6) * Math.PI);
    ctx.closePath(); ctx.fillStyle = i % 2 ? c2 : c1; ctx.fill();
  }
  ctx.beginPath(); ctx.ellipse(x, y - 50, r, 13, 0, Math.PI, Math.PI * 2); ctx.strokeStyle = ol(c1); ctx.lineWidth = 2; ctx.stroke();
  ctx.beginPath(); ctx.moveTo(x - r, y - 50); ctx.quadraticCurveTo(x, y - 44, x + r, y - 50); ctx.stroke();
  ctx.fillStyle = '#ffffff'; ctx.fillRect(x - 2, y - 66, 4, 5);
}

function cabin(ctx, x, y, roofC, wallC, t) {
  shadow(ctx, x + 6, y + 2, 50, 12);
  logWall(ctx, x - 36, y - 46, 72, 46, wallC, false);
  ctx.beginPath(); ctx.moveTo(x - 50, y - 38); ctx.quadraticCurveTo(x - 46, y - 40, x - 6, y - 98); ctx.quadraticCurveTo(x, y - 104, x + 6, y - 98); ctx.quadraticCurveTo(x + 46, y - 40, x + 50, y - 38); ctx.quadraticCurveTo(x, y - 30, x - 50, y - 38); ctx.closePath();
  ctx.save(); fs(ctx, roofC, 3); ctx.clip();
  for (let r = 0, yy = y - 96; yy < y - 30; r++, yy += 13) for (let xx = x - 60 + (r % 2) * 9; xx < x + 60; xx += 18) { ctx.beginPath(); ctx.arc(xx + 9, yy, 9, 0, Math.PI); ctx.strokeStyle = shade(roofC, -0.25); ctx.lineWidth = 1.3; ctx.stroke(); }
  ctx.restore();
  roundWindow(ctx, x, y - 66, 16, 16, { lit: true, t });
  archDoor(ctx, x, y, 22, 30, P().door2);
}

export function villager(ctx, x, y, shirt, hair, t, phase = 0, walking = false) {
  const b = walking ? Math.abs(Math.sin(t * 7 + phase)) * 3 : Math.sin(t * 2 + phase) * 1;
  shadow(ctx, x, y + 2, 11, 4, 0.22);
  ctx.fillStyle = '#5d6b8a';
  roundRect(ctx, x - 6, y - 12 - b, 5, 12, 2); ctx.fill(); roundRect(ctx, x + 1, y - 12 - b, 5, 12, 2); ctx.fill();
  roundRect(ctx, x - 9, y - 30 - b, 18, 20, 7); fs(ctx, shirt, 2);
  ell(ctx, x, y - 42 - b, 12, 11.5); fs(ctx, '#f6cfa8', 2);
  ctx.beginPath(); ctx.ellipse(x, y - 47 - b, 12.5, 8, 0, Math.PI, Math.PI * 2); fs(ctx, hair, 2);
  ctx.fillStyle = '#3b2a20'; ell(ctx, x - 4, y - 41 - b, 1.6, 2.2); ctx.fill(); ell(ctx, x + 4, y - 41 - b, 1.6, 2.2); ctx.fill();
  ctx.fillStyle = 'rgba(255,120,120,.45)'; ell(ctx, x - 7, y - 37 - b, 2.5, 1.6); ctx.fill(); ell(ctx, x + 7, y - 37 - b, 2.5, 1.6); ctx.fill();
}

function requestBoard(ctx, x, y, notes) {
  shadow(ctx, x + 4, y + 2, 26, 7);
  ctx.fillStyle = '#7a5130'; roundRect(ctx, x - 22, y - 34, 5, 36, 2); fs(ctx, '#7a5130', 1.5); roundRect(ctx, x + 17, y - 34, 5, 36, 2); fs(ctx, '#7a5130', 1.5);
  roundRect(ctx, x - 30, y - 70, 60, 40, 6); fs(ctx, '#9c6b3e', 3);
  roundRect(ctx, x - 25, y - 65, 50, 30, 3); fs(ctx, '#d9b27c', 0);
  ctx.beginPath(); ctx.moveTo(x - 36, y - 68); ctx.quadraticCurveTo(x, y - 86, x + 36, y - 68); ctx.lineTo(x + 32, y - 64); ctx.quadraticCurveTo(x, y - 80, x - 32, y - 64); ctx.closePath(); fs(ctx, '#c4573f', 2);
  for (let i = 0; i < notes; i++) {
    ctx.save(); ctx.translate(x - 15 + i * 15, y - 50); ctx.rotate((i - 1) * 0.14);
    roundRect(ctx, -6, -9, 12, 16, 2); fs(ctx, '#fffaf0', 1, '#c9bfa8');
    ctx.fillStyle = P().flowers[i % P().flowers.length]; ell(ctx, 0, -8, 2.2, 2.2); ctx.fill();
    ctx.restore();
  }
}

function aquarium(ctx, x, y, w, h, on, t, fishCols = null) {
  if (!on) {   // bare frame waiting to be glassed in
    ctx.strokeStyle = '#7d6b5a'; ctx.lineWidth = 5; ctx.lineCap = 'round';
    for (let i = 0; i <= 3; i++) { ctx.beginPath(); ctx.moveTo(x + (w / 3) * i, y + h); ctx.lineTo(x + (w / 3) * i + (i === 2 ? 8 : 0), y + 20 + (i === 2 ? 14 : 0)); ctx.stroke(); }
    ctx.beginPath(); ctx.moveTo(x - 4, y + 22); ctx.lineTo(x + w * 0.55, y + 20); ctx.stroke();
    ctx.lineCap = 'butt';
    return;
  }
  roundRect(ctx, x, y, w, h, 22); fs(ctx, P().glass, 3, '#e9f6f6');
  ctx.save(); roundRect(ctx, x, y, w, h, 22); ctx.clip();
  const wy = y + h * 0.3 + Math.sin(t * 1.2) * 2;
  const g = ctx.createLinearGradient(0, wy, 0, y + h); g.addColorStop(0, P().water); g.addColorStop(1, shade(P().water, -0.3));
  ctx.fillStyle = g; ctx.fillRect(x, wy, w, h);
  const cols = fishCols && fishCols.length ? fishCols.slice(0, 10) : [P().flowers[1], P().flowers[0], P().flowers[2], P().flowers[3]];
  for (let i = 0; i < cols.length; i++) {   // fish (your stocked species when known)
    const k = (t * (0.05 + (i % 4) * 0.015) + rnd(i)) % 1, dir = i % 2 ? 1 : -1;
    const fx = dir > 0 ? x + k * (w + 40) - 20 : x + w + 20 - k * (w + 40), fy = wy + 16 + rnd(i + 4) * (h * 0.55);
    ctx.fillStyle = cols[i];
    ell(ctx, fx, fy, 9, 5); ctx.fill();
    ctx.beginPath(); ctx.moveTo(fx - dir * 8, fy); ctx.lineTo(fx - dir * 15, fy - 5); ctx.lineTo(fx - dir * 15, fy + 5); ctx.closePath(); ctx.fill();
  }
  ctx.strokeStyle = '#5fbf5a'; ctx.lineWidth = 3;   // plants
  for (let i = 0; i < 5; i++) { const px = x + 10 + i * (w - 20) / 4; ctx.beginPath(); ctx.moveTo(px, y + h); ctx.quadraticCurveTo(px + Math.sin(t + i) * 8, y + h - 20, px + Math.sin(t * 1.3 + i) * 5, y + h - 34 - rnd(i) * 14); ctx.stroke(); }
  ctx.fillStyle = 'rgba(255,255,255,.6)';
  for (let i = 0; i < 6; i++) { const k = (t * 0.4 + rnd(i + 9)) % 1; ell(ctx, x + rnd(i) * w, y + h - k * (y + h - wy), 2, 2); ctx.fill(); }
  ctx.restore();
  ctx.strokeStyle = 'rgba(255,255,255,.75)'; ctx.lineWidth = 3;   // frame
  for (let i = 1; i < 3; i++) { ctx.beginPath(); ctx.moveTo(x + (w / 3) * i, y + 4); ctx.lineTo(x + (w / 3) * i, y + h - 4); ctx.stroke(); }
  ctx.fillStyle = 'rgba(255,255,255,.4)'; roundRect(ctx, x + 10, y + 8, w * 0.3, 8, 4); ctx.fill();
}

function boathouse(ctx, x, y, w, h, on, t) {
  // gable-front barn on a stone base
  const wallTop = y + h * 0.42;
  roundRect(ctx, x - 4, y + h - 10, w + 8, 16, 6); fs(ctx, '#b9b2a4', 2.5);
  roundRect(ctx, x, wallTop, w, y + h - wallTop, 6);
  ctx.save(); fs(ctx, on ? P().boatWall : '#8f8a80', 3); ctx.clip();
  ctx.fillStyle = 'rgba(0,0,0,.1)'; for (let xx = x + 12; xx < x + w; xx += 14) ctx.fillRect(xx, wallTop, 2, h);
  ctx.restore();
  // gable roof
  const peak = y;
  ctx.beginPath(); ctx.moveTo(x - 18, wallTop + 10); ctx.quadraticCurveTo(x - 10, wallTop, x + w / 2 - 8, peak + 6); ctx.quadraticCurveTo(x + w / 2, peak - 2, x + w / 2 + 8, peak + 6); ctx.quadraticCurveTo(x + w + 10, wallTop, x + w + 18, wallTop + 10); ctx.closePath();
  fs(ctx, on ? P().boatRoof : '#6e625a', 3.5);
  ctx.save(); ctx.clip(); for (let r = 0, yy = peak + 10; yy < wallTop + 12; r++, yy += 13) for (let xx = x - 20 + (r % 2) * 9; xx < x + w + 20; xx += 18) { ctx.beginPath(); ctx.arc(xx + 9, yy, 9, 0, Math.PI); ctx.strokeStyle = shade(on ? P().boatRoof : '#6e625a', -0.28); ctx.lineWidth = 1.4; ctx.stroke(); } ctx.restore();
  if (!on) { ctx.fillStyle = 'rgba(30,25,20,.6)'; ell(ctx, x + w * 0.35, wallTop - 18, 12, 8); ctx.fill(); }
  // round loft window
  ctx.beginPath(); ctx.arc(x + w / 2, wallTop - 20, 11, 0, Math.PI * 2); fs(ctx, on ? P().glow : '#3d342c', 3, P().trim);
  if (!on) plank(ctx, x + w / 2, wallTop - 20, 32, 0.5);
  // big doors
  const dw = w * 0.62, dx = x + (w - dw) / 2, dy = wallTop + 18, dh = y + h - 10 - dy;
  if (on) {
    roundRect(ctx, dx, dy, dw, dh, 10); fs(ctx, '#3a4a52', 3);
    canoe(ctx, x + w / 2, dy + dh - 16, dw - 14);
    for (const side of [-1, 1]) { ctx.save(); ctx.translate(side < 0 ? dx : dx + dw, dy); roundRect(ctx, side < 0 ? -dw * 0.32 : 0, 0, dw * 0.32, dh, 6); fs(ctx, P().door, 3); ctx.restore(); }
    lifeRing(ctx, x + 16, wallTop + 34);
    ctx.strokeStyle = '#c9a26b'; ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(x + w - 10, y + h - 10); ctx.lineTo(x + w + 4, wallTop + 20); ctx.stroke();
    ell(ctx, x + w + 5, wallTop + 18, 4, 9); fs(ctx, '#c9a26b', 1.5);
  } else {
    roundRect(ctx, dx, dy, dw, dh, 10); fs(ctx, '#6d6259', 3);
    ctx.fillStyle = 'rgba(0,0,0,.15)'; ctx.fillRect(dx + dw / 2 - 1, dy, 2, dh);
    plank(ctx, dx + dw / 2, dy + dh * 0.4, dw + 10, -0.25);
    plank(ctx, dx + dw / 2, dy + dh * 0.7, dw + 6, 0.18);
  }
  if (on) hangingSign(ctx, x + w / 2, wallTop - 2 + 26, 'BOATS', 74);
}

// ---------- the whole lodge ----------
export const LODGE_ART_SIZE = { w: 460, h: 270 };

export function drawLodgeArt(ctx, ox, oy, st = {}, t = 0) {
  const pal = P();
  const n = (st.tackle ? 1 : 0) + (st.boathouse ? 1 : 0) + (st.aquarium ? 1 : 0) + (st.cafe ? 1 : 0);
  const tidy = n > 0;
  ctx.save(); ctx.translate(ox, oy);

  // yard + path
  ctx.fillStyle = tidy ? pal.yard : 'rgba(150,140,90,.35)';
  ell(ctx, 230, 262, 270, 44); ctx.fill();
  const pebbles = tidy ? 9 : 5;
  for (let i = 0; i < pebbles; i++) {
    const py = 262 + i * 13, px = 232 + Math.sin(i * 1.3) * 6;
    ell(ctx, px, py, 18 - i * 0.6, 7); fs(ctx, tidy ? pal.path : '#b8ab92', 2);
  }

  // back layer: cabins (café stage) and aquarium
  if (st.cafe) { cabin(ctx, -20, 120, pal.roofAlt, pal.logs, t); cabin(ctx, 486, 112, pal.boatRoof, pal.logsAlt, t); }
  aquarium(ctx, 46, -36, 120, 104, !!st.aquarium, t, st.fish);

  // tackle wing (left)
  const tk = st.tackle;
  const tkLogs = tk ? (tk.wall || pal.logs) : pal.worn;
  scallopRoof(ctx, 22, 64, 140, 76, tk ? (tk.roof || pal.roofAlt) : pal.wornRoof, { worn: !tk });
  logWall(ctx, 26, 132, 134, 118, tkLogs, !tk);
  roundWindow(ctx, 62, 196, 34, 28, { lit: !!tk, boarded: !tk, box: !!tk, flowerSeed: 3, t });
  roundWindow(ctx, 124, 196, 34, 28, { lit: !!tk, boarded: !tk, box: !!tk, flowerSeed: 8, t });
  if (tk) {
    awning(ctx, 26, 134, 134, tk.awning || pal.awning1, pal.awning2);
    hangingSign(ctx, 93, 106, 'TACKLE', 84);
  }

  // boathouse (right)
  boathouse(ctx, 318, 40, 134, 210, !!st.boathouse, t);

  // main hall (center), drawn last so it overlaps the wings
  scallopRoof(ctx, 150, 18, 176, 112, tidy ? pal.roof : pal.wornRoof, { worn: !tidy, tarp: !tidy });
  // chimney
  roundRect(ctx, 284, -8, 26, 46, 5); fs(ctx, tidy ? pal.chimney : '#8d857c', 3);
  roundRect(ctx, 280, -14, 34, 10, 4); fs(ctx, tidy ? shade(pal.chimney, -0.1) : '#7a736b', 2.5);
  if (tidy) smoke(ctx, 297, -18, t);
  logWall(ctx, 154, 120, 168, 130, tidy ? pal.logs : pal.worn, !tidy);
  roundWindow(ctx, 190, 172, 36, 34, { lit: tidy, boarded: !tidy, box: tidy, flowerSeed: 13, t });
  roundWindow(ctx, 286, 172, 36, 34, { lit: tidy, boarded: !tidy, box: tidy, flowerSeed: 21, t });
  archDoor(ctx, 238, 250, 44, 66, pal.door, { worn: !tidy });
  hangingSign(ctx, 238, 98, SIGN(), 150);

  // front details
  if (!tidy) {
    for (const [x, y, s, sd] of [[16, 258, 1.2, 1], [168, 256, 0.9, 5], [300, 262, 1.1, 9], [440, 256, 1.3, 13], [96, 270, 0.8, 17], [372, 274, 0.9, 21]]) tuft(ctx, x, y, s, sd);
    plank(ctx, 120, 276, 60, 0.3); plank(ctx, 350, 282, 48, -0.4);
    barrel(ctx, 158, 272, true);
  } else {
    if (tk) { rodRack(ctx, 34, 272); easel(ctx, 128, 284, 'BAIT'); }
    else { tuft(ctx, 60, 262, 1, 2); plank(ctx, 110, 274, 50, 0.25); }
    flowers(ctx, 205, 262, 4, 31, 34); flowers(ctx, 272, 262, 4, 37, 34);
    bush(ctx, 470, 250, 20, 4, n >= 2); bush(ctx, 6, 244, 18, 7, n >= 3);
    if (!st.boathouse) { tuft(ctx, 340, 262, 1, 40); tuft(ctx, 430, 258, 1.1, 44); }
  }
  if (n >= 2) { bush(ctx, 150, 296, 14, 11, true); flowers(ctx, 316, 292, 5, 51, 46); }
  playerCooler(ctx, 186, 278);
  requestBoard(ctx, 300, 298, st.notes ?? (tidy ? 3 : 1));
  if (st.cafe) {
    // lantern posts + strings over the café patio (right yard)
    for (const [px, py] of [[352, 360], [486, 330]]) { shadow(ctx, px + 3, py + 2, 8, 3); roundRect(ctx, px - 3, py - 70, 6, 72, 3); fs(ctx, '#7a5130', 1.5); }
    lanternString(ctx, 352, 290, 486, 260, t, 24);
    lanternString(ctx, 452, 200, 486, 260, t, 10);
    cafeTable(ctx, 392, 352, pal.awning1, '#ffffff');
    cafeTable(ctx, 458, 326, '#5fb3d9', '#ffffff');
    if (st.people !== false) {
      villager(ctx, 368, 352, '#e98aa4', '#6b4a2e', t, 0);
      villager(ctx, 482, 326, '#7cc576', '#e8c36a', t, 1.7);
      villager(ctx, 196 + Math.sin(t * 0.4) * 24, 318, '#f2c94c', '#3b2a20', t, 0.6, true);
      villager(ctx, 80, 300, '#8fb8ff', '#c46a3a', t, 2.4);
    }
  }
  ctx.restore();
}

const SIGN = () => CONFIG.venues.home.hutLabel || "GRANDPA'S LODGE";
