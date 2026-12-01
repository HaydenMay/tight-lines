// All the lake drawing. Pure canvas shapes, no image files needed.
import { CONFIG } from '../config.js';
import { WORLD, LAKE_CIRCLES, DOCKS, TREES, REEDS, LILIES, SHOP, getTerrain } from './lake.js';
import { roundRect, text } from '../core/ui.js';

const C = () => CONFIG.colors;

// ---------------- world ----------------

export function drawTerrain(ctx) {
  ctx.save();
  ctx.imageSmoothingEnabled = true;
  ctx.drawImage(getTerrain(), 0, 0, WORLD.w, WORLD.h);
  ctx.restore();
}

export function drawLilies(ctx) {
  ctx.fillStyle = C().reeds;
  for (const l of LILIES) {
    ctx.beginPath();
    ctx.moveTo(l.x, l.y);
    ctx.arc(l.x, l.y, l.r, l.rot + 0.3, l.rot + Math.PI * 2 - 0.3);
    ctx.closePath();
    ctx.fill();
  }
}

export function drawWaterGlints(ctx, t) {
  ctx.save();
  ctx.globalAlpha = 0.07;
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 3;
  for (const c of LAKE_CIRCLES) {
    for (let i = -1; i <= 1; i++) {
      const y = c.y + i * c.r * 0.45 + Math.sin(t * 0.6 + c.x) * 8;
      const half = c.r * 0.45;
      ctx.beginPath();
      ctx.moveTo(c.x - half + Math.sin(t * 0.4 + i) * 20, y);
      ctx.quadraticCurveTo(c.x, y + 8, c.x + half + Math.cos(t * 0.5 + i) * 20, y - 4);
      ctx.stroke();
    }
  }
  ctx.restore();
}

export function drawReeds(ctx, t) {
  for (const r of REEDS) {
    const sway = Math.sin(t * 1.3 + r.sway) * 5;
    ctx.strokeStyle = C().reedsDark;
    ctx.lineWidth = 5;
    ctx.beginPath(); ctx.moveTo(r.x, r.y); ctx.quadraticCurveTo(r.x + sway * 0.5, r.y - r.h * 0.5, r.x + sway, r.y - r.h); ctx.stroke();
    ctx.strokeStyle = C().reeds;
    ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(r.x + 6, r.y); ctx.quadraticCurveTo(r.x + 6 + sway * 0.4, r.y - r.h * 0.4, r.x + 4 + sway, r.y - r.h * 0.8); ctx.stroke();
  }
}

export function drawDocks(ctx) {
  for (const d of DOCKS) {
    const vertical = d.dir === 'south' || d.dir === 'north';
    ctx.fillStyle = 'rgba(0,0,0,.25)';
    ctx.fillRect(d.x + 6, d.y + 8, d.w, d.h);
    ctx.fillStyle = C().dockDark;
    ctx.fillRect(d.x, d.y, d.w, d.h);
    ctx.fillStyle = C().dock;
    if (vertical) for (let y = d.y; y < d.y + d.h - 4; y += 30) ctx.fillRect(d.x + 4, y + 2, d.w - 8, 26);
    else for (let x = d.x; x < d.x + d.w - 4; x += 30) ctx.fillRect(x + 2, d.y + 4, 26, d.h - 8);
    // posts at the far end
    ctx.fillStyle = C().dockDark;
    const posts = vertical
      ? (d.dir === 'south' ? [[d.x - 8, d.y - 6], [d.x + d.w - 8, d.y - 6]] : [[d.x - 8, d.y + d.h - 10], [d.x + d.w - 8, d.y + d.h - 10]])
      : (d.dir === 'east' ? [[d.x - 6, d.y - 8], [d.x - 6, d.y + d.h - 8]] : [[d.x + d.w - 10, d.y - 8], [d.x + d.w - 10, d.y + d.h - 8]]);
    for (const [px, py] of posts) ctx.fillRect(px, py, 16, 16);
  }
}

export function drawTrees(ctx, view, player) {
  for (const tr of TREES) {
    if (tr.x + tr.r < view.x0 || tr.x - tr.r > view.x1 || tr.y + tr.r < view.y0 || tr.y - tr.r > view.y1) continue;
    if (tr.x + tr.r > SHOP.x - 30 && tr.x - tr.r < SHOP.x + SHOP.w + 30 && tr.y + tr.r > SHOP.y - 30 && tr.y - tr.r < SHOP.y + SHOP.h + 60) continue;
    // fade canopies the player is standing under
    const under = player && Math.hypot(player.x - tr.x, player.y - tr.y) < tr.r + 20;
    ctx.save();
    if (under) ctx.globalAlpha = 0.35;
    ctx.fillStyle = 'rgba(0,0,0,.22)';
    ctx.beginPath(); ctx.ellipse(tr.x + 14, tr.y + 18, tr.r, tr.r * 0.85, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = C().treeDark;
    ctx.beginPath(); ctx.arc(tr.x, tr.y, tr.r, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = C().tree;
    ctx.beginPath(); ctx.arc(tr.x - tr.r * 0.2, tr.y - tr.r * 0.2, tr.r * 0.72, 0, Math.PI * 2); ctx.fill();
    ctx.globalAlpha *= 0.18; ctx.fillStyle = '#ffffff';
    ctx.beginPath(); ctx.arc(tr.x - tr.r * 0.35, tr.y - tr.r * 0.35, tr.r * 0.3, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }
}

// Top-down angler. `facing` is an angle; returns the rod tip position.
export function drawPlayer(ctx, p, t, rodBend = 0, colors = null) {
  const shirt = colors?.shirt || C().playerShirt, hat = colors?.hat || C().playerHat;
  const bob = p.walking ? Math.abs(Math.sin(t * 12)) * 3 : 0;
  const fx = Math.cos(p.facing), fy = Math.sin(p.facing);
  // rod
  const hand = { x: p.x + fx * 14 - fy * 10, y: p.y + fy * 14 + fx * 10 };
  const tip = { x: hand.x + fx * 62 + -fy * rodBend * 20, y: hand.y + fy * 62 + fx * rodBend * 20 };
  ctx.fillStyle = 'rgba(0,0,0,.3)';
  ctx.beginPath(); ctx.ellipse(p.x + 4, p.y + 8, 22, 16, 0, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#3b2412'; ctx.lineWidth = 5; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(hand.x, hand.y); ctx.quadraticCurveTo((hand.x + tip.x) / 2 - fy * rodBend * 10, (hand.y + tip.y) / 2 + fx * rodBend * 10, tip.x, tip.y); ctx.stroke();
  ctx.lineCap = 'butt';
  // body
  ctx.fillStyle = shirt;
  ctx.beginPath(); ctx.ellipse(p.x, p.y - bob, 18, 18, 0, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = 'rgba(0,0,0,.35)'; ctx.lineWidth = 2; ctx.stroke();
  // hat
  ctx.fillStyle = hat;
  ctx.beginPath(); ctx.arc(p.x, p.y - bob, 14, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = 'rgba(0,0,0,.15)';
  ctx.beginPath(); ctx.arc(p.x + fx * 4, p.y - bob + fy * 4, 7, 0, Math.PI * 2); ctx.fill();
  return tip;
}

export function drawMinimap(ctx, x, y, w, player, lure, view, spots = [], sighting = null) {
  const s = w / WORLD.w, h = WORLD.h * s;
  ctx.save();
  ctx.globalAlpha = 0.85;
  ctx.fillStyle = C().grassDark;
  roundRect(ctx, x, y, w, h, 12); ctx.fill();
  ctx.clip();
  ctx.fillStyle = C().waterShallow;
  for (const c of LAKE_CIRCLES) { ctx.beginPath(); ctx.arc(x + c.x * s, y + c.y * s, c.r * s, 0, Math.PI * 2); ctx.fill(); }
  ctx.fillStyle = C().dock;
  for (const d of DOCKS) ctx.fillRect(x + d.x * s, y + d.y * s, Math.max(2, d.w * s), Math.max(2, d.h * s));
  ctx.fillStyle = C().spotBubble;
  for (const sp of spots) { if (sp.dying) continue; ctx.globalAlpha = 0.9; ctx.beginPath(); ctx.arc(x + sp.x * s, y + sp.y * s, 3, 0, Math.PI * 2); ctx.fill(); }
  ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 1.5; ctx.globalAlpha = 0.6;
  ctx.strokeRect(x + view.x0 * s, y + view.y0 * s, (view.x1 - view.x0) * s, (view.y1 - view.y0) * s);
  ctx.globalAlpha = 1;
  ctx.fillStyle = C().shopRoof;
  ctx.fillRect(x + SHOP.x * s, y + SHOP.y * s, Math.max(4, SHOP.w * s), Math.max(4, SHOP.h * s));
  if (sighting) {
    const pulse = 5 + 3 * Math.sin(performance.now() / 180);
    ctx.globalAlpha = Math.max(0.35, 1 - sighting.t / 20);
    ctx.strokeStyle = CONFIG.rarityColors.legendary; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(x + sighting.x * s, y + sighting.y * s, pulse, 0, Math.PI * 2); ctx.stroke();
    ctx.globalAlpha = 1;
  }
  if (lure?.inWater) { ctx.fillStyle = C().bobberTop; ctx.beginPath(); ctx.arc(x + lure.x * s, y + lure.y * s, 3, 0, Math.PI * 2); ctx.fill(); }
  ctx.fillStyle = C().playerHat;
  ctx.beginPath(); ctx.arc(x + player.x * s, y + player.y * s, 4.5, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#000'; ctx.lineWidth = 1.5; ctx.stroke();
  ctx.restore();
}

// ---------------- shared pieces ----------------

export function drawLine(ctx, from, to, slack = 0) {
  ctx.strokeStyle = C().line;
  ctx.globalAlpha = 0.8;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(from.x, from.y);
  const mx = (from.x + to.x) / 2, my = (from.y + to.y) / 2 + slack;
  ctx.quadraticCurveTo(mx, my, to.x, to.y);
  ctx.stroke();
  ctx.globalAlpha = 1;
}

export function drawBobber(ctx, x, y, dip = 0, lift = 0) {
  const r = 10;
  ctx.save();
  ctx.translate(x, y - lift);
  if (lift > 0) { // shadow while in flight
    ctx.globalAlpha = 0.25;
    ctx.fillStyle = '#000';
    ctx.beginPath(); ctx.ellipse(0, lift, r, r * 0.5, 0, 0, Math.PI * 2); ctx.fill();
    ctx.globalAlpha = 1;
  }
  const s = 1 - dip * 0.55;
  ctx.scale(s, s);
  ctx.fillStyle = C().bobberBottom;
  ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI); ctx.fill();
  ctx.fillStyle = C().bobberTop;
  ctx.beginPath(); ctx.arc(0, 0, r, Math.PI, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#000'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2); ctx.stroke();
  ctx.restore();
}

// Top-down fish shadow in the water.
export function drawFishShadow(ctx, f, showHint) {
  const L = f.length;
  ctx.save();
  ctx.translate(f.x, f.y);
  ctx.rotate(f.angle);
  ctx.globalAlpha = 0.5 * f.alpha;
  ctx.fillStyle = C().fishShadow;
  const tail = Math.sin(f.wiggle) * 0.35;
  ctx.beginPath();
  ctx.ellipse(0, 0, L / 2, L * 0.17, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.save();
  ctx.translate(-L * 0.45, 0);
  ctx.rotate(tail);
  ctx.beginPath();
  ctx.moveTo(0, 0); ctx.lineTo(-L * 0.25, -L * 0.15); ctx.lineTo(-L * 0.25, L * 0.15); ctx.closePath();
  ctx.fill();
  ctx.restore();
  ctx.restore();
  if (showHint && (f.interest > 0 || f.reactionTime > 0) && f.state !== 'flee') {
    ctx.save();
    // ring flashes green = good rhythm, red = twitching too fast
    const flash = f.reactionTime > 0 ? f.reactionTime / 0.5 : 0;
    const col = flash > 0 && f.reaction === 'good' ? CONFIG.colors.good
      : flash > 0 && f.reaction === 'bad' ? CONFIG.colors.danger : CONFIG.colors.accent;
    const amt = Math.max(Math.min(1, f.interest), f.reaction === 'bad' ? flash : 0);
    ctx.globalAlpha = 0.35 + 0.5 * Math.min(1, f.interest) + 0.15 * flash;
    ctx.strokeStyle = col;
    ctx.lineWidth = 3 + 3 * flash;
    ctx.beginPath();
    ctx.arc(f.x, f.y, L * 0.6 * (1 + 0.25 * flash), -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * amt);
    ctx.stroke();
    ctx.restore();
  }
}

// Side-view fish used in the fight bar and the catch card.
export function drawFishSide(ctx, x, y, length, color, flip = false) {
  const L = length, H = L * 0.42;
  ctx.save();
  ctx.translate(x, y);
  if (flip) ctx.scale(-1, 1);
  // tail
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(-L * 0.38, 0);
  ctx.lineTo(-L * 0.62, -H * 0.55);
  ctx.lineTo(-L * 0.56, 0);
  ctx.lineTo(-L * 0.62, H * 0.55);
  ctx.closePath();
  ctx.fill();
  // body
  ctx.beginPath();
  ctx.ellipse(0, 0, L * 0.45, H / 2, 0, 0, Math.PI * 2);
  ctx.fill();
  // belly highlight
  ctx.globalAlpha = 0.25;
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.ellipse(L * 0.03, H * 0.15, L * 0.33, H * 0.2, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.globalAlpha = 1;
  // dorsal fin
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(-L * 0.12, -H * 0.45); ctx.lineTo(L * 0.05, -H * 0.8); ctx.lineTo(L * 0.18, -H * 0.42); ctx.closePath();
  ctx.fill();
  // outline
  ctx.strokeStyle = 'rgba(0,0,0,.45)';
  ctx.lineWidth = Math.max(2, L * 0.02);
  ctx.beginPath(); ctx.ellipse(0, 0, L * 0.45, H / 2, 0, 0, Math.PI * 2); ctx.stroke();
  // eye
  ctx.fillStyle = '#fff';
  ctx.beginPath(); ctx.arc(L * 0.3, -H * 0.08, Math.max(3, L * 0.05), 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#000';
  ctx.beginPath(); ctx.arc(L * 0.31, -H * 0.08, Math.max(1.5, L * 0.025), 0, Math.PI * 2); ctx.fill();
  ctx.restore();
}

export function drawFightBar(ctx, fight, x, y, t) {
  const F = CONFIG.tuning.fight;
  const W = F.trackWidth, H = F.trackHeight;
  // frame
  ctx.fillStyle = C().barFrame;
  roundRect(ctx, x - 12, y - 12, W + 24 + 40, H + 24, 16);
  ctx.fill();
  ctx.fillStyle = C().barTrack;
  roundRect(ctx, x, y, W, H, 8);
  ctx.fill();
  // zone
  const zh = (fight.zoneSize ?? F.zoneSize) * H;
  const zy = y + H - fight.zonePos * H - zh;
  ctx.globalAlpha = fight.inZone ? 0.95 : 0.6;
  ctx.fillStyle = C().zone;
  roundRect(ctx, x + 4, zy, W - 8, zh, 6);
  ctx.fill();
  ctx.globalAlpha = 1;
  // fish icon
  const fy = y + H - fight.fishPos * H;
  const wob = Math.sin(t * 20) * (fight.darting ? 4 : 1.5);
  drawFishSide(ctx, x + W / 2 + wob, fy, W * 0.78, C().mysteryFish, Math.sin(t * 3) > 0);
  // progress meter
  const px = x + W + 14, pw = 18;
  ctx.fillStyle = C().barTrack;
  roundRect(ctx, px, y, pw, H, 6);
  ctx.fill();
  const ph = fight.progress * H;
  ctx.fillStyle = fight.progress < 0.33 ? C().progressLow : C().progressHigh;
  roundRect(ctx, px + 3, y + H - ph, pw - 6, Math.max(0, ph), 4);
  ctx.fill();
}

// Junk items for the catch card.
export function drawJunk(ctx, kind, x, y, size) {
  ctx.save();
  ctx.translate(x, y);
  const u = size / 100;
  ctx.lineWidth = 4;
  ctx.strokeStyle = 'rgba(0,0,0,.5)';
  if (kind === 'boot') {
    ctx.fillStyle = '#6b4a2b';
    ctx.beginPath();
    ctx.moveTo(-20 * u, -60 * u); ctx.lineTo(20 * u, -60 * u); ctx.lineTo(22 * u, 10 * u);
    ctx.lineTo(70 * u, 22 * u); ctx.quadraticCurveTo(80 * u, 50 * u, 60 * u, 55 * u);
    ctx.lineTo(-24 * u, 55 * u); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#3e2a17'; ctx.fillRect(-26 * u, 45 * u, 90 * u, 12 * u);
    ctx.strokeStyle = '#d8c38c'; ctx.lineWidth = 2;
    for (let i = 0; i < 4; i++) { ctx.beginPath(); ctx.moveTo(-10 * u, (-40 + i * 14) * u); ctx.lineTo(10 * u, (-34 + i * 14) * u); ctx.stroke(); }
  } else if (kind === 'can') {
    ctx.fillStyle = '#9aa5ad';
    ctx.fillRect(-28 * u, -45 * u, 56 * u, 90 * u); ctx.strokeRect(-28 * u, -45 * u, 56 * u, 90 * u);
    ctx.fillStyle = '#c94b3c'; ctx.fillRect(-28 * u, -15 * u, 56 * u, 34 * u);
    ctx.fillStyle = '#7d878e';
    ctx.beginPath(); ctx.ellipse(0, -45 * u, 28 * u, 8 * u, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  } else {
    ctx.fillStyle = '#1d1d22';
    ctx.beginPath(); ctx.ellipse(-30 * u, 0, 26 * u, 20 * u, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.ellipse(30 * u, 0, 26 * u, 20 * u, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.strokeStyle = '#1d1d22'; ctx.lineWidth = 6 * u;
    ctx.beginPath(); ctx.moveTo(-6 * u, -4 * u); ctx.quadraticCurveTo(0, -12 * u, 6 * u, -4 * u); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(-56 * u, -6 * u); ctx.lineTo(-80 * u, -14 * u); ctx.moveTo(56 * u, -6 * u); ctx.lineTo(80 * u, -14 * u); ctx.stroke();
    ctx.globalAlpha = 0.35; ctx.fillStyle = '#ffffff';
    ctx.beginPath(); ctx.ellipse(-38 * u, -7 * u, 8 * u, 4 * u, -0.4, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.ellipse(22 * u, -7 * u, 8 * u, 4 * u, -0.4, 0, Math.PI * 2); ctx.fill();
  }
  ctx.restore();
}

// Bubbling fishing spot. Label shows when the player is near.
export function drawSpot(ctx, s, showLabel) {
  const R = CONFIG.tuning.spots.radius;
  ctx.save();
  ctx.globalAlpha = Math.max(0, s.alpha);
  // soft disc
  ctx.fillStyle = 'rgba(255,255,255,0.07)';
  ctx.beginPath(); ctx.ellipse(s.x, s.y, R * 0.9, R * 0.6, 0, 0, Math.PI * 2); ctx.fill();
  // expanding rings
  for (let i = 0; i < 3; i++) {
    const k = ((s.t * 0.6 + i / 3) % 1);
    ctx.globalAlpha = Math.max(0, s.alpha) * (1 - k) * 0.55;
    ctx.strokeStyle = C().spotBubble; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.ellipse(s.x, s.y, R * 0.3 + R * 0.6 * k, (R * 0.3 + R * 0.6 * k) * 0.6, 0, 0, Math.PI * 2); ctx.stroke();
  }
  // bubbles popping
  for (let i = 0; i < 9; i++) {
    const ph = (s.t * (0.7 + (i % 3) * 0.25) + i * 0.37 + s.seed) % 1;
    const a = i * 2.39 + s.seed;
    const r = R * 0.55 * ((i * 0.37 + s.seed * 0.01) % 1);
    const bx = s.x + Math.cos(a) * r, by = s.y + Math.sin(a) * r * 0.6;
    ctx.globalAlpha = Math.max(0, s.alpha) * (ph < 0.8 ? 0.85 : (1 - ph) * 4);
    ctx.fillStyle = C().spotBubble;
    ctx.beginPath(); ctx.arc(bx, by - ph * 6, 2 + ph * 4, 0, Math.PI * 2); ctx.fill();
  }
  if (s.type === 'weeds') {
    ctx.globalAlpha = Math.max(0, s.alpha) * 0.8;
    ctx.strokeStyle = C().reeds; ctx.lineWidth = 3;
    for (let i = 0; i < 7; i++) {
      const a = i * 0.9 + s.seed, r = R * 0.75;
      const x = s.x + Math.cos(a) * r, y = s.y + Math.sin(a) * r * 0.6;
      ctx.beginPath(); ctx.moveTo(x, y); ctx.quadraticCurveTo(x + Math.sin(s.t + i) * 6, y - 10, x + 4, y - 20); ctx.stroke();
    }
  }
  if (showLabel && !s.dying) {
    ctx.globalAlpha = Math.max(0, s.alpha);
    text(ctx, CONFIG.spotTypes[s.type].name, s.x, s.y + R * 0.75 + 14, { size: 20, weight: 800, stroke: 5 });
  }
  ctx.restore();
}

// Something's down there... a shadow rising under the bobber (size = weight hint).
export function drawHiddenShadow(ctx, x, y, size, alpha, t, heading = null) {
  ctx.save();
  ctx.globalAlpha = alpha * 0.45;
  ctx.fillStyle = C().fishShadow;
  ctx.translate(x, y + 6);
  ctx.rotate(heading ?? Math.sin(t * 1.3) * 0.4);
  ctx.beginPath(); ctx.ellipse(0, 0, size / 2, size * 0.18, 0, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.moveTo(-size * 0.45, 0); ctx.lineTo(-size * 0.7, -size * 0.15 + Math.sin(t * 8) * 3); ctx.lineTo(-size * 0.7, size * 0.15 + Math.sin(t * 8) * 3); ctx.closePath(); ctx.fill();
  ctx.restore();
}

export function drawShop(ctx) {
  const { x, y, w, h } = SHOP;
  ctx.fillStyle = 'rgba(0,0,0,.25)';
  ctx.fillRect(x + 10, y + 14, w, h);
  ctx.fillStyle = C().shopWall;
  ctx.fillRect(x, y, w, h);
  // roof (two slopes, top-down)
  ctx.fillStyle = C().shopRoof;
  ctx.beginPath(); ctx.moveTo(x - 10, y - 8); ctx.lineTo(x + w + 10, y - 8); ctx.lineTo(x + w + 10, y + h * 0.5); ctx.lineTo(x - 10, y + h * 0.5); ctx.closePath(); ctx.fill();
  ctx.fillStyle = 'rgba(0,0,0,.18)';
  ctx.fillRect(x - 10, y + h * 0.5, w + 20, h * 0.5 - 6);
  ctx.fillStyle = C().shopRoof;
  ctx.globalAlpha = 0.85;
  ctx.fillRect(x - 10, y + h * 0.5, w + 20, h * 0.5 - 6);
  ctx.globalAlpha = 1;
  // door + sign
  ctx.fillStyle = '#4a2e18';
  ctx.fillRect(x + w / 2 - 18, y + h - 10, 36, 16);
  ctx.fillStyle = '#f5e6c4';
  ctx.fillRect(x + 12, y + h * 0.5 - 22, w - 24, 40);
  ctx.strokeStyle = '#4a2e18'; ctx.lineWidth = 3; ctx.strokeRect(x + 12, y + h * 0.5 - 22, w - 24, 40);
  text(ctx, 'BAIT & TACKLE', x + w / 2, y + h * 0.5 - 1, { size: 17, weight: 900, color: '#4a2e18' });
}

export function drawCatchCard(ctx, info, w, h, appear) {
  const cw = 580, ch = 720;
  const cx = w / 2 - cw / 2, cy = h / 2 - ch / 2 - 40;
  ctx.save();
  ctx.globalAlpha = 0.65 * appear;
  ctx.fillStyle = '#000';
  ctx.fillRect(0, 0, w, h);
  ctx.globalAlpha = 1;
  ctx.translate(w / 2, h / 2);
  const s = 0.6 + 0.4 * appear;
  ctx.scale(s, s);
  ctx.translate(-w / 2, -h / 2);
  const rc = CONFIG.rarityColors[info.rarity] || C().accent2;
  ctx.fillStyle = C().card;
  roundRect(ctx, cx, cy, cw, ch, 28);
  ctx.fill();
  ctx.strokeStyle = rc;
  ctx.lineWidth = info.rarity === 'legendary' ? 10 : 6;
  ctx.stroke();

  const head = info.junk ? 'WELL... YOU CAUGHT' : info.newSpecies ? 'NEW SPECIES!' : 'CAUGHT!';
  text(ctx, head, w / 2, cy + 56, { size: 40, weight: 900, color: info.newSpecies && !info.junk ? C().good : C().text, stroke: 6 });
  text(ctx, info.rarity.toUpperCase(), w / 2, cy + 102, { size: 24, weight: 900, color: rc, stroke: 4 });
  if (info.junk) drawJunk(ctx, info.junk, w / 2, cy + 250, 170);
  else drawFishSide(ctx, w / 2, cy + 250, 200 + 200 * info.weightPct, info.color);
  text(ctx, info.name, w / 2, cy + 400, { size: 46, weight: 900, stroke: 6 });
  text(ctx, `${info.length.toFixed(1)} in  ·  ${info.weight.toFixed(2)} lb`, w / 2, cy + 455, { size: 34, color: C().accent, weight: 900 });
  const tags = [];
  if (info.trophy) tags.push('TROPHY');
  if (info.record) tags.push('NEW RECORD');
  if (tags.length) text(ctx, tags.join(' · '), w / 2, cy + 503, { size: 26, color: C().good, weight: 900 });
  text(ctx, `#${info.count} caught`, w / 2, cy + 545, { size: 24, color: C().textMuted });
  if (info.note) text(ctx, info.note.text, w / 2, cy + 580, { size: 22, weight: 800, color: info.note.good ? C().good : C().textMuted });
  ctx.restore();
}

// Speech bubble above someone's head.
export function drawSpeech(ctx, x, y, str) {
  ctx.save();
  ctx.font = `700 18px ${CONFIG.font}`;
  const maxW = 300;
  const words = str.split(' ');
  const lines = [''];
  for (const wd of words) {
    const tryLine = lines[lines.length - 1] ? lines[lines.length - 1] + ' ' + wd : wd;
    if (ctx.measureText(tryLine).width > maxW && lines[lines.length - 1]) lines.push(wd);
    else lines[lines.length - 1] = tryLine;
  }
  const w = Math.max(...lines.map((l) => ctx.measureText(l).width)) + 24, h = lines.length * 22 + 16;
  const bx = x - w / 2, by = y - h - 14;
  ctx.fillStyle = 'rgba(255,255,255,.94)';
  roundRect(ctx, bx, by, w, h, 12); ctx.fill();
  ctx.beginPath(); ctx.moveTo(x - 8, by + h); ctx.lineTo(x, by + h + 12); ctx.lineTo(x + 8, by + h); ctx.fill();
  ctx.fillStyle = '#1b2433';
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  lines.forEach((l, i) => ctx.fillText(l, x, by + 8 + 11 + i * 22));
  ctx.restore();
}

// A rival angler: body, rod, line + bobber, name tag, speech, landed-fish arc.
export function drawRival(ctx, r, t) {
  const bend = r.fighting > 0 ? 0.6 + Math.sin(t * 25) * 0.15 : 0;
  const tip = drawPlayer(ctx, r, t, bend, { shirt: r.def.shirt, hat: r.def.hat });
  if (r.bobber && r.state === 'fish') {
    const bx = r.bobber.x + (r.fighting > 0 ? Math.sin(t * 13) * 8 : 0);
    const by = r.bobber.y + (r.fighting > 0 ? Math.cos(t * 9) * 5 : 0);
    drawLine(ctx, tip, { x: bx, y: by }, r.fighting > 0 ? 0 : 18);
    drawBobber(ctx, bx, by, r.fighting > 0 ? 0.8 : 0);
    if (r.fighting > 0) {
      ctx.globalAlpha = 0.5; ctx.strokeStyle = '#fff'; ctx.lineWidth = 2;
      const k = (t * 1.5) % 1;
      ctx.beginPath(); ctx.ellipse(bx, by, 12 + k * 30, (12 + k * 30) * 0.6, 0, 0, Math.PI * 2); ctx.stroke();
      ctx.globalAlpha = 1;
    }
  }
  // landed fish arcs out of the water to the angler
  if (r.anim) {
    const k = Math.min(1, r.anim.t / 0.8);
    const x = r.anim.from.x + (r.x - r.anim.from.x) * k;
    const y = r.anim.from.y + (r.y - 30 - r.anim.from.y) * k - Math.sin(k * Math.PI) * 90;
    const c = r.anim.catch;
    if (c.junk) drawJunk(ctx, c.def.junk, x, y, 30);
    else drawFishSide(ctx, x, y, Math.min(70, 24 + c.length * 1.2), c.def.color, r.x < r.anim.from.x);
  }
  text(ctx, r.name, r.x, r.y + 34, { size: 16, weight: 800, stroke: 4, color: '#ffffff' });
  if (r.say) drawSpeech(ctx, r.x, r.y - 26, r.say.text);
}
