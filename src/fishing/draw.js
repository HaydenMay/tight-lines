// All the lake drawing. Pure canvas shapes, no image files needed.
import { CONFIG } from '../config.js';
import { WORLD, LAKE_CIRCLES, DOCKS, TREES, REEDS, LILIES, SHOP, EDGE, getTerrain } from './lake.js';
import { roundRect, text } from '../core/ui.js';

const C = () => CONFIG.colors;
const LK = () => CONFIG.look;

// tiny color helper: amt > 0 lightens, < 0 darkens
function shade(hex, amt) {
  const n = parseInt(hex.slice(1), 16);
  const f = (c) => Math.round(Math.max(0, Math.min(255, amt > 0 ? c + (255 - c) * amt : c * (1 + amt))));
  return `rgb(${f((n >> 16) & 255)},${f((n >> 8) & 255)},${f(n & 255)})`;
}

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

// Soft moving glints, shoreline foam and a few twinkles. `view` culls off-screen bits.
export function drawWaterGlints(ctx, t, view = null) {
  const L = LK();
  ctx.save();
  ctx.globalAlpha = L.glintAlpha;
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
  // shoreline foam: little arcs that lap in and out
  if (L.foamAlpha > 0) {
    ctx.strokeStyle = C().foam; ctx.lineCap = 'round';
    const step = Math.max(1, Math.round(L.foamSpacing / 30));
    for (let i = 0; i < EDGE.length; i += step) {
      const e = EDGE[i];
      if (view && (e.x < view.x0 - 40 || e.x > view.x1 + 40 || e.y < view.y0 - 40 || e.y > view.y1 + 40)) continue;
      const lap = Math.sin(t * 1.4 + e.ph);
      const x = e.x - e.nx * (6 + lap * 5), y = e.y - e.ny * (6 + lap * 5);
      const a = Math.atan2(e.ny, e.nx);
      ctx.globalAlpha = L.foamAlpha * (0.55 + 0.45 * lap);
      ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(x - e.nx * 14, y - e.ny * 14, 16, a - 0.55, a + 0.55); ctx.stroke();
    }
    ctx.lineCap = 'butt';
  }
  // twinkles near the camera
  if (view && L.sparkles > 0) {
    ctx.fillStyle = '#ffffff';
    const cell = 7919;
    for (let i = 0; i < L.sparkles; i++) {
      const slot = Math.floor(t * 0.5 + i * 0.37);           // each twinkle moves every ~2s
      const hx = ((slot * 92821 + i * 68917) % cell) / cell, hy = ((slot * 51787 + i * 30011) % cell) / cell;
      const x = view.x0 + hx * (view.x1 - view.x0), y = view.y0 + hy * (view.y1 - view.y0);
      if (!LAKE_CIRCLES.some((c) => Math.hypot(x - c.x, y - c.y) < c.r - 30)) continue;
      const k = (t * 0.5 + i * 0.37) % 1, a = Math.sin(k * Math.PI);
      ctx.globalAlpha = 0.5 * a;
      const r = 2 + 4 * a;
      ctx.beginPath(); ctx.moveTo(x, y - r); ctx.lineTo(x + r * 0.35, y); ctx.lineTo(x, y + r); ctx.lineTo(x - r * 0.35, y); ctx.closePath(); ctx.fill();
      ctx.beginPath(); ctx.moveTo(x - r, y); ctx.lineTo(x, y + r * 0.3); ctx.lineTo(x + r, y); ctx.lineTo(x, y - r * 0.3); ctx.closePath(); ctx.fill();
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
    // pilings (3/4 view: a little post below each side, every few planks)
    ctx.fillStyle = C().dockDark;
    if (vertical) for (let y = d.y + 20; y < d.y + d.h; y += 90) { ctx.fillRect(d.x - 4, y, 10, 22); ctx.fillRect(d.x + d.w - 6, y, 10, 22); }
    else for (let x = d.x + 20; x < d.x + d.w; x += 90) { ctx.fillRect(x, d.y + d.h - 2, 10, 16); }
    ctx.fillStyle = 'rgba(0,0,0,.25)';
    ctx.fillRect(d.x + 6, d.y + 10, d.w, d.h);
    ctx.fillStyle = C().dockDark;
    ctx.fillRect(d.x, d.y, d.w, d.h + (vertical ? 0 : 6));
    ctx.fillStyle = C().dock;
    if (vertical) for (let y = d.y; y < d.y + d.h - 4; y += 30) ctx.fillRect(d.x + 4, y + 2, d.w - 8, 26);
    else for (let x = d.x; x < d.x + d.w - 4; x += 30) ctx.fillRect(x + 2, d.y + 4, 26, d.h - 8);
    // nail dots
    ctx.fillStyle = 'rgba(0,0,0,.25)';
    if (vertical) for (let y = d.y; y < d.y + d.h - 4; y += 30) { ctx.fillRect(d.x + 10, y + 13, 3, 3); ctx.fillRect(d.x + d.w - 13, y + 13, 3, 3); }
    // end posts, standing up
    const posts = vertical
      ? (d.dir === 'south' ? [[d.x - 6, d.y - 4], [d.x + d.w - 8, d.y - 4]] : [[d.x - 6, d.y + d.h - 10], [d.x + d.w - 8, d.y + d.h - 10]])
      : (d.dir === 'east' ? [[d.x - 6, d.y - 6], [d.x - 6, d.y + d.h - 8]] : [[d.x + d.w - 10, d.y - 6], [d.x + d.w - 10, d.y + d.h - 8]]);
    for (const [px, py] of posts) {
      ctx.fillStyle = 'rgba(0,0,0,.25)'; ctx.fillRect(px + 4, py + 6, 14, 14);
      ctx.fillStyle = C().dockDark; ctx.fillRect(px, py - 14, 14, 28);
      ctx.fillStyle = C().dock; ctx.beginPath(); ctx.ellipse(px + 7, py - 14, 7, 4, 0, 0, Math.PI * 2); ctx.fill();
    }
  }
}

// Trees in 3/4 view: trunk at (x, y), canopy lifted above it.
// layer 'back' = trees behind the player (draw before), 'front' = in front (draw after).
export function drawTrees(ctx, view, player, layer = 'all') {
  const lift = LK().treeLift;
  const feet = player ? player.y + 12 : 0;
  for (const tr of TREES) {
    const cy = tr.y - tr.r * lift;
    if (tr.x + tr.r < view.x0 || tr.x - tr.r > view.x1 || tr.y + 30 < view.y0 || cy - tr.r > view.y1) continue;
    if (tr.x + tr.r > SHOP.x - 30 && tr.x - tr.r < SHOP.x + SHOP.w + 30 && tr.y + tr.r > SHOP.y - 30 && tr.y - tr.r < SHOP.y + SHOP.h + 60) continue;
    if (player && layer !== 'all' && ((tr.y < feet) !== (layer === 'back'))) continue;
    // fade a canopy that hides the player
    const under = player && layer !== 'back' && Math.hypot(player.x - tr.x, player.y - 20 - cy) < tr.r + 14;
    ctx.save();
    if (under) ctx.globalAlpha = 0.35;
    // ground shadow
    ctx.fillStyle = 'rgba(0,0,0,.22)';
    ctx.beginPath(); ctx.ellipse(tr.x + tr.r * 0.25, tr.y + 4, tr.r * 0.85, tr.r * 0.36, 0, 0, Math.PI * 2); ctx.fill();
    // trunk
    const tw = Math.max(10, tr.r * 0.24);
    ctx.fillStyle = C().trunk;
    roundRect(ctx, tr.x - tw / 2, cy, tw, tr.y - cy + 4, tw / 2); ctx.fill();
    ctx.fillStyle = 'rgba(0,0,0,.2)'; ctx.fillRect(tr.x, cy, tw / 2, tr.y - cy);
    // canopy: dark base, mid blobs, light top
    ctx.fillStyle = C().treeDark;
    ctx.beginPath(); ctx.arc(tr.x, cy, tr.r, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = C().tree;
    ctx.beginPath(); ctx.arc(tr.x - tr.r * 0.22, cy - tr.r * 0.2, tr.r * 0.68, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(tr.x + tr.r * 0.3, cy - tr.r * 0.05, tr.r * 0.5, 0, Math.PI * 2); ctx.fill();
    ctx.globalAlpha *= 0.2; ctx.fillStyle = '#ffffff';
    ctx.beginPath(); ctx.arc(tr.x - tr.r * 0.35, cy - tr.r * 0.38, tr.r * 0.28, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }
}

// Standing angler in 3/4 view (feet at p.y + 12). Returns the rod tip.
export function drawPlayer(ctx, p, t, rodBend = 0, colors = null) {
  const s = LK().personScale;
  const shirt = colors?.shirt || C().playerShirt, hat = colors?.hat || C().playerHat;
  const pants = colors?.pants || C().pants, skin = colors?.skin || C().skin;
  const swing = p.walking ? Math.sin(t * 12) : 0;
  const bob = p.walking ? Math.abs(swing) * 2.5 : 0;
  const fx = Math.cos(p.facing), fy = Math.sin(p.facing);
  const away = fy < -0.4;                        // facing up the screen: we see their back
  const seated = !!p.boat;
  const hipY = seated ? -2 : -6;
  // hand + rod in world space
  const hand = { x: p.x + (fx * 13 - fy * 6) * s, y: p.y + (-18 - bob + fy * 6) * s };
  const reach = 62 * s;
  const tip = { x: hand.x + fx * reach - fy * rodBend * 20, y: hand.y + fy * reach * 0.8 - 26 * s + fx * rodBend * 20 };
  const rod = () => {
    ctx.strokeStyle = '#3b2412'; ctx.lineWidth = 4.5 * s; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(hand.x, hand.y);
    ctx.quadraticCurveTo((hand.x + tip.x) / 2 - fy * rodBend * 10, (hand.y + tip.y) / 2 + fx * rodBend * 10 - 6, tip.x, tip.y);
    ctx.stroke();
    ctx.fillStyle = '#9aa3ad'; ctx.beginPath(); ctx.arc(hand.x + fx * 6 * s, hand.y + fy * 4 * s, 3.5 * s, 0, Math.PI * 2); ctx.fill(); // reel
    ctx.lineCap = 'butt';
  };

  ctx.save();
  ctx.translate(p.x, p.y); ctx.scale(s, s);
  if (!seated) { ctx.fillStyle = 'rgba(0,0,0,.3)'; ctx.beginPath(); ctx.ellipse(2, 12, 17, 7, 0, 0, Math.PI * 2); ctx.fill(); }
  ctx.restore();
  if (away) rod();
  ctx.save();
  ctx.translate(p.x, p.y); ctx.scale(s, s);
  // legs + boots
  if (!seated) {
    ctx.fillStyle = pants;
    roundRect(ctx, -9, hipY - bob, 8, 16 + swing * 3, 3); ctx.fill();
    roundRect(ctx, 1, hipY - bob, 8, 16 - swing * 3, 3); ctx.fill();
    ctx.fillStyle = C().boots;
    roundRect(ctx, -10, 8 + swing * 3 - bob, 10, 6, 3); ctx.fill();
    roundRect(ctx, 0, 8 - swing * 3 - bob, 10, 6, 3); ctx.fill();
  }
  // torso
  ctx.fillStyle = shirt;
  roundRect(ctx, -12, -28 - bob, 24, 24 + (seated ? 4 : 0), 8); ctx.fill();
  ctx.fillStyle = 'rgba(0,0,0,.16)';
  roundRect(ctx, fx >= 0 ? -12 : 4, -28 - bob, 8, 24, 6); ctx.fill();
  // arm toward the rod hand
  ctx.strokeStyle = shirt; ctx.lineWidth = 7; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(fx >= 0 ? 8 : -8, -22 - bob); ctx.lineTo((hand.x - p.x) / s, (hand.y - p.y) / s); ctx.stroke();
  ctx.lineCap = 'butt';
  ctx.fillStyle = skin; ctx.beginPath(); ctx.arc((hand.x - p.x) / s, (hand.y - p.y) / s, 4, 0, Math.PI * 2); ctx.fill();
  // head
  const hy = -38 - bob;
  ctx.fillStyle = skin;
  ctx.beginPath(); ctx.arc(0, hy, 10, 0, Math.PI * 2); ctx.fill();
  if (!away) {   // a hint of a face on the side they're looking
    ctx.fillStyle = 'rgba(0,0,0,.55)';
    ctx.beginPath(); ctx.arc(fx * 4 - 2.5, hy + 1 + fy * 1.5, 1.6, 0, Math.PI * 2); ctx.arc(fx * 4 + 2.5, hy + 1 + fy * 1.5, 1.6, 0, Math.PI * 2); ctx.fill();
  }
  // hat: brim + crown + band
  ctx.fillStyle = shade(hat, -0.15);
  ctx.beginPath(); ctx.ellipse(fx * 2, hy - 5 + Math.max(0, fy) * 2, 15, 5.5, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = hat;
  roundRect(ctx, -9, hy - 16, 18, 11, 5); ctx.fill();
  ctx.fillStyle = 'rgba(0,0,0,.25)'; ctx.fillRect(-9, hy - 8, 18, 3);
  ctx.restore();
  if (!away) rod();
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

// Side-view fish (catch card, results, rivals). `key` picks the species look from CONFIG.fishLooks.
export function drawFishSide(ctx, x, y, length, color, flip = false, key = null) {
  const lk = (key && CONFIG.fishLooks?.[key]) || {};
  const L = length, H = L * (lk.body ?? 0.42);
  const long = lk.head === 'long', flat = lk.head === 'flat';
  const bodyL = L * 0.45;
  const TH = Math.min(H, L * 0.34);   // fin/tail height, capped so tall fish don't grow sails
  const fin = lk.fin || shade(color, -0.2);
  ctx.save();
  ctx.translate(x, y);
  if (flip) ctx.scale(-1, 1);
  const lw = Math.max(2, L * 0.018);
  ctx.strokeStyle = 'rgba(0,0,0,.45)'; ctx.lineWidth = lw; ctx.lineJoin = 'round';
  // tail
  ctx.fillStyle = fin;
  ctx.beginPath();
  if (lk.tail === 'round') {
    ctx.moveTo(-bodyL * 0.85, 0); ctx.quadraticCurveTo(-L * 0.68, -TH * 0.75, -L * 0.62, 0); ctx.quadraticCurveTo(-L * 0.68, TH * 0.75, -bodyL * 0.85, 0);
  } else if (lk.tail === 'shark') {
    ctx.moveTo(-bodyL * 0.85, 0); ctx.lineTo(-L * 0.64, -TH * 0.95); ctx.lineTo(-L * 0.56, 0); ctx.lineTo(-L * 0.6, TH * 0.4);
  } else {
    const fork = lk.tail === 'fork' ? 0.5 : 0.56;
    ctx.moveTo(-bodyL * 0.85, 0); ctx.lineTo(-L * 0.63, -TH * 0.62); ctx.lineTo(-L * fork, 0); ctx.lineTo(-L * 0.63, TH * 0.62);
  }
  ctx.closePath(); ctx.fill(); ctx.stroke();
  // dorsal fin (pike/muskie: set far back)
  ctx.fillStyle = fin;
  ctx.beginPath();
  if (lk.finBack) { ctx.moveTo(-L * 0.3, -H * 0.4); ctx.lineTo(-L * 0.22, -H * 0.4 - TH * 0.42); ctx.lineTo(-L * 0.12, -H * 0.46); }
  else { ctx.moveTo(-L * 0.2, -H * 0.4); ctx.lineTo(-L * 0.08, -H * 0.42 - TH * 0.4); ctx.lineTo(L * 0.14, -H * 0.42); }
  ctx.closePath(); ctx.fill(); ctx.stroke();
  // body path (pointy snout for long heads)
  const body = () => {
    ctx.beginPath();
    ctx.moveTo(-bodyL, 0);
    ctx.bezierCurveTo(-bodyL * 0.6, -H * 0.62, bodyL * 0.5, -H * 0.6, bodyL * (long ? 1.12 : 1), flat ? -H * 0.08 : 0);
    ctx.bezierCurveTo(bodyL * 0.5, H * 0.6, -bodyL * 0.6, H * 0.62, -bodyL, 0);
    ctx.closePath();
  };
  body(); ctx.fillStyle = color; ctx.fill();
  ctx.save(); body(); ctx.clip();
  // belly
  ctx.fillStyle = lk.belly || 'rgba(255,255,255,.35)';
  ctx.globalAlpha = lk.belly ? 0.9 : 1;
  ctx.beginPath(); ctx.ellipse(L * 0.02, H * 0.38, bodyL * 0.95, H * 0.3, 0, 0, Math.PI * 2); ctx.fill();
  ctx.globalAlpha = 1;
  // side stripe (trout)
  if (lk.stripe) { ctx.fillStyle = lk.stripe; ctx.globalAlpha = 0.75; ctx.fillRect(-bodyL, -H * 0.06, bodyL * 2, H * 0.14); ctx.globalAlpha = 1; }
  // pattern
  const pc = lk.patternColor || shade(color, -0.3);
  ctx.fillStyle = pc; ctx.strokeStyle = pc;
  const pr = (i) => ((Math.sin(i * 12.9898) * 43758.5453) % 1 + 1) % 1;   // stable pseudo-random
  switch (lk.pattern) {
    case 'bars': for (let i = 0; i < 6; i++) { const bx = -bodyL * 0.7 + i * bodyL * 0.28; ctx.globalAlpha = 0.55; ctx.fillRect(bx, -H * 0.5, bodyL * 0.1, H * 0.7); } break;
    case 'saddles': for (let i = 0; i < 4; i++) { ctx.globalAlpha = 0.5; ctx.beginPath(); ctx.ellipse(-bodyL * 0.55 + i * bodyL * 0.38, -H * 0.4, bodyL * 0.12, H * 0.28, 0, 0, Math.PI * 2); ctx.fill(); } break;
    case 'stripes': ctx.globalAlpha = 0.6; ctx.lineWidth = Math.max(1.5, H * 0.04); for (let i = -2; i <= 2; i++) { ctx.beginPath(); ctx.moveTo(-bodyL, i * H * 0.12); ctx.lineTo(bodyL * 0.7, i * H * 0.12 - H * 0.03); ctx.stroke(); } break;
    case 'line': ctx.globalAlpha = 0.7; ctx.lineWidth = Math.max(2, H * 0.09); ctx.beginPath(); ctx.moveTo(-bodyL, 0); for (let i = 0; i <= 8; i++) ctx.lineTo(-bodyL + i * bodyL * 0.22, Math.sin(i * 1.7) * H * 0.05); ctx.stroke(); break;
    case 'spots': ctx.globalAlpha = 0.75; for (let i = 0; i < 22; i++) { ctx.beginPath(); ctx.ellipse(-bodyL + pr(i) * bodyL * 1.7, -H * 0.42 + pr(i + 50) * H * 0.55, L * 0.014 + pr(i + 9) * L * 0.012, L * 0.01 + pr(i + 9) * L * 0.008, 0, 0, Math.PI * 2); ctx.fill(); } break;
    case 'speckles': ctx.globalAlpha = 0.6; for (let i = 0; i < 40; i++) ctx.fillRect(-bodyL + pr(i) * bodyL * 1.8, -H * 0.45 + pr(i + 70) * H * 0.75, L * 0.018, L * 0.014); break;
    case 'scales': ctx.globalAlpha = 0.35; ctx.lineWidth = Math.max(1, L * 0.006); for (let r = 0; r < 4; r++) for (let i = 0; i < 9; i++) { ctx.beginPath(); ctx.arc(-bodyL * 0.8 + i * bodyL * 0.2 + (r % 2) * bodyL * 0.1, -H * 0.3 + r * H * 0.18, L * 0.035, -1.2, 1.2); ctx.stroke(); } break;
    case 'scutes': ctx.globalAlpha = 0.7; for (let i = 0; i < 9; i++) { const bx = -bodyL * 0.8 + i * bodyL * 0.2; ctx.beginPath(); ctx.moveTo(bx, -H * 0.36); ctx.lineTo(bx + L * 0.02, -H * 0.46); ctx.lineTo(bx + L * 0.04, -H * 0.36); ctx.fill(); ctx.fillRect(bx, -H * 0.02, L * 0.03, H * 0.06); } break;
  }
  ctx.globalAlpha = 1;
  if (lk.scars) { ctx.strokeStyle = 'rgba(255,255,255,.35)'; ctx.lineWidth = Math.max(1.5, L * 0.008); ctx.beginPath(); ctx.moveTo(-bodyL * 0.2, -H * 0.3); ctx.lineTo(bodyL * 0.05, -H * 0.05); ctx.moveTo(-bodyL * 0.35, -H * 0.1); ctx.lineTo(-bodyL * 0.15, H * 0.1); ctx.stroke(); }
  // gill line
  ctx.strokeStyle = 'rgba(0,0,0,.3)'; ctx.lineWidth = Math.max(1.5, L * 0.008);
  ctx.beginPath(); ctx.arc(bodyL * 0.45, 0, H * 0.32, -1.1, 1.1); ctx.stroke();
  ctx.restore();
  body(); ctx.strokeStyle = 'rgba(0,0,0,.45)'; ctx.lineWidth = lw; ctx.stroke();
  // pectoral fin
  ctx.fillStyle = fin; ctx.globalAlpha = 0.85;
  ctx.beginPath(); ctx.moveTo(bodyL * 0.34, H * 0.1); ctx.quadraticCurveTo(bodyL * 0.12, H * 0.16, bodyL * 0.08, H * 0.3); ctx.quadraticCurveTo(bodyL * 0.24, H * 0.24, bodyL * 0.34, H * 0.1); ctx.fill();
  ctx.globalAlpha = 1;
  // mouth
  ctx.strokeStyle = 'rgba(0,0,0,.55)'; ctx.lineWidth = Math.max(1.5, L * 0.008);
  ctx.beginPath(); ctx.moveTo(bodyL * (long ? 1.1 : 0.98), flat ? -H * 0.06 : H * 0.02); ctx.lineTo(bodyL * (lk.mouth === 'big' ? 0.68 : 0.84), H * 0.08); ctx.stroke();
  // whiskers
  if (lk.whiskers) {
    ctx.strokeStyle = shade(color, -0.45); ctx.lineWidth = Math.max(1.5, L * 0.009); ctx.lineCap = 'round';
    for (const [dx, dy] of [[0.22, 0.12], [0.18, 0.2], [0.26, 0.02]]) {
      ctx.beginPath(); ctx.moveTo(bodyL * 0.95, H * 0.04); ctx.quadraticCurveTo(bodyL * 0.95 + L * dx * 0.6, H * (0.04 + dy), bodyL * 0.95 + L * dx * 0.5, H * (0.1 + dy * 1.6)); ctx.stroke();
    }
    ctx.lineCap = 'butt';
  }
  // eye
  const er = Math.max(3, L * (lk.eye === 'big' ? 0.055 : 0.042));
  const ex = bodyL * (long ? 0.8 : 0.72), ey = flat ? -H * 0.14 : -H * 0.1;
  ctx.fillStyle = lk.eye === 'big' ? '#f3f0d0' : '#fff';
  ctx.beginPath(); ctx.arc(ex, ey, er, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = lk.eye === 'red' ? '#a3241d' : '#000';
  ctx.beginPath(); ctx.arc(ex + er * 0.15, ey, er * 0.55, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(ex + er * 0.35, ey - er * 0.3, er * 0.2, 0, Math.PI * 2); ctx.fill();
  // crown (The Duchess)
  if (lk.crown) {
    ctx.fillStyle = CONFIG.rarityColors.legendary || '#ffcf4a'; ctx.strokeStyle = 'rgba(0,0,0,.5)'; ctx.lineWidth = Math.max(1.5, L * 0.006);
    const cx = bodyL * 0.55, cy = -H * 0.5, cw = L * 0.12, ch = L * 0.07;
    ctx.beginPath(); ctx.moveTo(cx - cw / 2, cy); ctx.lineTo(cx - cw / 2, cy - ch); ctx.lineTo(cx - cw / 4, cy - ch * 0.5); ctx.lineTo(cx, cy - ch * 1.2); ctx.lineTo(cx + cw / 4, cy - ch * 0.5); ctx.lineTo(cx + cw / 2, cy - ch); ctx.lineTo(cx + cw / 2, cy); ctx.closePath(); ctx.fill(); ctx.stroke();
  }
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

// The hut in 3/4 view: roof on top, front wall with windows, door and sign.
// One building block in 3/4 view: roof on top, front wall below. broken = boarded up + roof holes.
function drawWing(ctx, x, y, w, h, look, { broken = false, label = null, windows = 2, door = false, eaveFrac = 0.5, t = 0 } = {}) {
  const eave = y + h * eaveFrac;
  ctx.fillStyle = 'rgba(0,0,0,.25)'; ctx.fillRect(x + 10, y + 14, w + 4, h);
  ctx.fillStyle = look.wall; ctx.fillRect(x, eave, w, y + h - eave);
  ctx.fillStyle = 'rgba(0,0,0,.12)';
  for (let yy = eave + 12; yy < y + h; yy += 12) ctx.fillRect(x, yy, w, 2);
  if (broken) { ctx.fillStyle = 'rgba(60,50,40,.25)'; ctx.fillRect(x, eave, w, y + h - eave); }
  // windows
  const ww = 30, wh = 22, wy = eave + 16;
  for (let i = 0; i < windows; i++) {
    const wx = windows === 1 ? x + w / 2 - ww / 2 : x + 14 + i * ((w - 28 - ww) / (windows - 1));
    if (door && Math.abs(wx + ww / 2 - (x + w / 2)) < 30) continue;
    ctx.fillStyle = look.trim; ctx.fillRect(wx - 3, wy - 3, ww + 6, wh + 6);
    if (broken) {
      ctx.fillStyle = '#2a2420'; ctx.fillRect(wx, wy, ww, wh);
      ctx.save(); ctx.strokeStyle = C().boards; ctx.lineWidth = 6;
      ctx.beginPath(); ctx.moveTo(wx - 4, wy + 3); ctx.lineTo(wx + ww + 4, wy + wh - 3); ctx.moveTo(wx - 4, wy + wh - 4); ctx.lineTo(wx + ww + 4, wy + 4); ctx.stroke(); ctx.restore();
    } else {
      ctx.fillStyle = C().shopWindow; ctx.fillRect(wx, wy, ww, wh);
      ctx.fillStyle = C().windowGlow; ctx.globalAlpha = 0.35 + 0.1 * Math.sin(t * 1.3 + wx); ctx.fillRect(wx, wy, ww, wh); ctx.globalAlpha = 1;
      ctx.fillStyle = look.trim; ctx.fillRect(wx + ww / 2 - 1, wy, 2, wh);
    }
  }
  if (door) {
    ctx.fillStyle = '#4a2e18'; roundRect(ctx, x + w / 2 - 17, y + h - 44, 34, 44, 4); ctx.fill();
    ctx.fillStyle = C().accent; ctx.beginPath(); ctx.arc(x + w / 2 + 9, y + h - 22, 2.5, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = 'rgba(0,0,0,.2)'; ctx.fillRect(x + w / 2 - 26, y + h, 52, 6);
  }
  // roof
  ctx.fillStyle = look.roof;
  ctx.beginPath(); ctx.moveTo(x - 10, eave + 6); ctx.lineTo(x - 2, y - 10); ctx.lineTo(x + w + 2, y - 10); ctx.lineTo(x + w + 10, eave + 6); ctx.closePath(); ctx.fill();
  ctx.fillStyle = 'rgba(0,0,0,.14)';
  for (let yy = y; yy < eave; yy += 14) ctx.fillRect(x - 6, yy, w + 12, 3);
  if (broken) {   // missing shingles
    ctx.fillStyle = 'rgba(25,20,16,.55)';
    ctx.beginPath(); ctx.ellipse(x + w * 0.3, y + (eave - y) * 0.45, w * 0.12, (eave - y) * 0.16, 0.3, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = C().boards; ctx.fillRect(x + w * 0.58, y + (eave - y) * 0.3, w * 0.22, 8);
  } else { ctx.fillStyle = 'rgba(255,255,255,.12)'; ctx.fillRect(x - 2, y - 10, w + 4, 6); }
  ctx.fillStyle = 'rgba(0,0,0,.3)'; ctx.fillRect(x - 10, eave + 2, w + 20, 8);
  if (label) {
    const sw = Math.min(w - 16, label.length * 11 + 24);
    ctx.fillStyle = look.trim; roundRect(ctx, x + w / 2 - sw / 2, eave - 26, sw, 26, 5); ctx.fill();
    ctx.strokeStyle = '#4a2e18'; ctx.lineWidth = 2; ctx.stroke();
    text(ctx, label, x + w / 2, eave - 12, { size: 13, weight: 900, color: '#4a2e18', maxWidth: sw - 8 });
  }
}

// Grandpa's lodge: main hall + Tackle Shop wing (left) + Boathouse wing (right) + request board.
// look = { tackle: style|null, boathouse: style|null, notes: number of open requests }
export function drawLodgeBuilding(ctx, look = {}, t = 0) {
  const { x, y, w, h } = SHOP;
  const worn = { wall: '#8b7b69', trim: '#b8ab92', roof: '#5b4b41' };
  const ww = w * 0.32;
  drawWing(ctx, x, y + 46, ww, h - 46, look.tackle || worn, { broken: !look.tackle, label: look.tackle ? 'TACKLE' : null, windows: 2, t });
  drawWing(ctx, x + w - ww, y + 46, ww, h - 46, look.boathouse || worn, { broken: !look.boathouse, label: look.boathouse ? 'BOATS' : null, windows: 2, t });
  drawWing(ctx, x + ww - 12, y, w - ww * 2 + 24, h, { wall: C().lodgeWall, trim: C().shopTrim, roof: C().lodgeRoof }, { windows: 2, door: true, eaveFrac: 0.48, t });
  // big sign on the hall
  const hx = x + w / 2, sw = w - ww * 2 + 10, sy = y + h * 0.48 - 36;
  ctx.fillStyle = C().shopTrim; roundRect(ctx, hx - sw / 2, sy, sw, 34, 6); ctx.fill();
  ctx.strokeStyle = '#4a2e18'; ctx.lineWidth = 3; ctx.stroke();
  text(ctx, SHOP.label, hx, sy + 17, { size: 15, weight: 900, color: '#4a2e18', maxWidth: sw - 10 });
  // request board on a post, right of the door
  const bx = hx + 62, by = y + h + 8;
  ctx.fillStyle = 'rgba(0,0,0,.25)'; ctx.beginPath(); ctx.ellipse(bx + 4, by + 26, 22, 7, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#5a3b20'; ctx.fillRect(bx - 3, by - 10, 6, 36);
  ctx.fillStyle = '#7a5530'; roundRect(ctx, bx - 26, by - 44, 52, 38, 4); ctx.fill();
  ctx.fillStyle = '#c79a62'; ctx.fillRect(bx - 22, by - 40, 44, 30);
  for (let i = 0; i < (look.notes || 0); i++) {
    ctx.fillStyle = '#fbf6e8'; ctx.save(); ctx.translate(bx - 15 + i * 14, by - 26); ctx.rotate((i - 1) * 0.15); ctx.fillRect(-6, -8, 12, 15); ctx.restore();
    ctx.fillStyle = '#d9534f'; ctx.beginPath(); ctx.arc(bx - 15 + i * 14, by - 33, 2, 0, Math.PI * 2); ctx.fill();
  }
}

export function drawShop(ctx) {
  const { x, y, w, h } = SHOP;
  const eave = y + h * 0.52;
  ctx.fillStyle = 'rgba(0,0,0,.25)';
  ctx.fillRect(x + 12, y + 16, w + 4, h);
  // front wall
  ctx.fillStyle = C().shopWall;
  ctx.fillRect(x, eave, w, h - (eave - y));
  ctx.fillStyle = 'rgba(0,0,0,.12)';
  for (let yy = eave + 12; yy < y + h; yy += 12) ctx.fillRect(x, yy, w, 2);   // siding
  // windows
  for (const wx of [x + 16, x + w - 46]) {
    ctx.fillStyle = C().shopTrim; ctx.fillRect(wx - 3, eave + 18, 36, 28);
    ctx.fillStyle = C().shopWindow; ctx.fillRect(wx, eave + 21, 30, 22);
    ctx.fillStyle = 'rgba(255,255,255,.45)'; ctx.fillRect(wx + 3, eave + 23, 8, 18);
    ctx.fillStyle = C().shopTrim; ctx.fillRect(wx + 14, eave + 21, 2, 22);
  }
  // door
  ctx.fillStyle = '#4a2e18';
  roundRect(ctx, x + w / 2 - 17, y + h - 44, 34, 44, 4); ctx.fill();
  ctx.fillStyle = C().accent; ctx.beginPath(); ctx.arc(x + w / 2 + 9, y + h - 22, 2.5, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = 'rgba(0,0,0,.2)'; ctx.fillRect(x + w / 2 - 26, y + h, 52, 6);   // step
  // roof (seen from above + front edge)
  ctx.fillStyle = C().shopRoof;
  ctx.beginPath(); ctx.moveTo(x - 12, eave + 6); ctx.lineTo(x - 2, y - 10); ctx.lineTo(x + w + 2, y - 10); ctx.lineTo(x + w + 12, eave + 6); ctx.closePath(); ctx.fill();
  ctx.fillStyle = 'rgba(0,0,0,.14)';
  for (let yy = y; yy < eave; yy += 14) ctx.fillRect(x - 6, yy, w + 12, 3);   // shingles
  ctx.fillStyle = 'rgba(255,255,255,.12)'; ctx.fillRect(x - 2, y - 10, w + 4, 6);   // ridge light
  ctx.fillStyle = shade(C().shopRoof, -0.3); ctx.fillRect(x - 12, eave + 2, w + 24, 8); // eave edge
  // sign on the eave
  const sw = w - 30;
  ctx.fillStyle = C().shopTrim;
  roundRect(ctx, x + 15, eave - 30, sw, 32, 6); ctx.fill();
  ctx.strokeStyle = '#4a2e18'; ctx.lineWidth = 3; ctx.stroke();
  text(ctx, SHOP.label || 'BAIT & TACKLE', x + w / 2, eave - 13, { size: 16, weight: 900, color: '#4a2e18', maxWidth: sw - 12 });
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
  else drawFishSide(ctx, w / 2, cy + 250, 200 + 200 * info.weightPct, info.color, false, info.key);
  text(ctx, info.name, w / 2, cy + 400, { size: 46, weight: 900, stroke: 6 });
  text(ctx, `${info.length.toFixed(1)} in  ·  ${info.weight.toFixed(2)} lb`, w / 2, cy + 455, { size: 34, color: C().accent, weight: 900 });
  const tags = [];
  if (info.trophy) tags.push('TROPHY');
  if (info.record) tags.push('NEW RECORD');
  if (tags.length) text(ctx, tags.join(' · '), w / 2, cy + 503, { size: 26, color: C().good, weight: 900 });
  if (info.wanted) text(ctx, info.wanted, w / 2, cy + 545, { size: 24, weight: 900, color: C().accent2 });
  else text(ctx, `#${info.count} caught`, w / 2, cy + 545, { size: 24, color: C().textMuted });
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
    else drawFishSide(ctx, x, y, Math.min(70, 24 + c.length * 1.2), c.def.color, r.x < r.anim.from.x, c.key);
  }
  text(ctx, r.name, r.x, r.y + 30, { size: 16, weight: 800, stroke: 4, color: '#ffffff' });
  if (r.say) drawSpeech(ctx, r.x, r.y - 52, r.say.text);
}

// Wooden row boat under the angler; oars stroke while moving.
export function drawBoat(ctx, p, t) {
  const a = p.walking && p.target ? Math.atan2(p.target.y - p.y, p.target.x - p.x) : (p.boatAngle ?? p.facing);
  p.boatAngle = a;
  ctx.save();
  ctx.translate(p.x, p.y + 6);
  ctx.rotate(a);
  // wake
  if (p.walking) {
    ctx.globalAlpha = 0.35; ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(-60, -18); ctx.lineTo(-110, -34); ctx.moveTo(-60, 18); ctx.lineTo(-110, 34); ctx.stroke();
    ctx.globalAlpha = 1;
  }
  // shadow + hull
  ctx.fillStyle = 'rgba(0,0,0,.25)';
  ctx.beginPath(); ctx.ellipse(6, 8, 66, 26, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = C().dockDark;
  ctx.beginPath();
  ctx.moveTo(64, 0); ctx.quadraticCurveTo(40, -30, -50, -26); ctx.lineTo(-58, 0); ctx.lineTo(-50, 26); ctx.quadraticCurveTo(40, 30, 64, 0);
  ctx.fill();
  ctx.fillStyle = C().dock;
  ctx.beginPath();
  ctx.moveTo(54, 0); ctx.quadraticCurveTo(34, -22, -44, -19); ctx.lineTo(-50, 0); ctx.lineTo(-44, 19); ctx.quadraticCurveTo(34, 22, 54, 0);
  ctx.fill();
  ctx.fillStyle = C().dockDark;
  ctx.fillRect(-8, -20, 10, 40); ctx.fillRect(28, -14, 8, 28);
  // oars
  const stroke = p.walking ? Math.sin(t * 6) * 0.5 : 0.15;
  ctx.strokeStyle = '#c9a36b'; ctx.lineWidth = 5; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(-2, -18); ctx.lineTo(-2 - Math.cos(stroke) * 40, -18 - 34 - Math.sin(stroke) * 6); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(-2, 18); ctx.lineTo(-2 - Math.cos(stroke) * 40, 18 + 34 + Math.sin(stroke) * 6); ctx.stroke();
  ctx.lineCap = 'butt';
  ctx.restore();
}
