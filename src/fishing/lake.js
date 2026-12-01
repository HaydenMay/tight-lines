// The lake world: shape, depth, docks, hut, scenery, terrain, and helpers.
// Each VENUE (home pond, County Lake, ...) is defined in CONFIG.venues and
// loaded with loadVenue(key). The lake is a union of circles, so "is this
// water?" is cheap and the shoreline is naturally wavy.
//
// Everything exported with `let` is a live binding: after loadVenue(), every
// module that imported it sees the new venue's values.
import { CONFIG } from '../config.js';

export let VENUE_KEY = 'home';
export let VENUE = null;
export let WORLD = { w: 1700, h: 2700 };
export let LAKE_CIRCLES = [];
export let CENTER = { x: 850, y: 1300 };
export let DOCKS = [];
export let DOCK_ENDS = [];
export let SHOP = null;
export let START = { x: 0, y: 0 };
export let TREES = [];
export let REEDS = [];
export let LILIES = [];
export let SHORE_RING = [];
export let EDGE = [];   // points along the waterline (for foam), with outward normals
let MAX_DEPTH_DIST = 380;
let LAKE_BOX = { x0: 0, y0: 0, x1: 0, y1: 0 };

export const rand = (a, b) => a + Math.random() * (b - a);
export const randInt = (a, b) => Math.floor(rand(a, b + 1));
export const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export const lerp = (a, b, t) => a + (b - a) * t;

export function inWater(x, y) {
  for (const c of LAKE_CIRCLES) {
    const dx = x - c.x, dy = y - c.y;
    if (dx * dx + dy * dy < c.r * c.r) return true;
  }
  return false;
}

// 0 at the shore, 1 in the deepest middle.
export function depthAt(x, y) {
  let best = -Infinity;
  for (const c of LAKE_CIRCLES) best = Math.max(best, c.r - Math.hypot(x - c.x, y - c.y));
  return clamp(best / MAX_DEPTH_DIST, 0, 1);
}

// How far outside the water a land point is (for the sandy rim).
export function landDist(x, y) {
  let best = Infinity;
  for (const c of LAKE_CIRCLES) best = Math.min(best, Math.hypot(x - c.x, y - c.y) - c.r);
  return best;
}

function makeDock({ dir, along, length, width = 64 }) {
  const v = { south: [0, 1], north: [0, -1], east: [1, 0], west: [-1, 0] }[dir];
  let px = CENTER.x, py = CENTER.y;
  if (v[0] === 0) px += along; else py += along;
  while (inWater(px, py)) { px += v[0] * 4; py += v[1] * 4; }
  const land = 24; // dock starts a bit on land
  if (dir === 'south') return { x: px - width / 2, y: py - length, w: width, h: length + land, dir };
  if (dir === 'north') return { x: px - width / 2, y: py - land, w: width, h: length + land, dir };
  if (dir === 'east') return { x: px - length, y: py - width / 2, w: length + land, h: width, dir };
  return { x: px - land, y: py - width / 2, w: length + land, h: width, dir };
}

export function onDock(x, y) {
  return DOCKS.some((d) => x >= d.x && x <= d.x + d.w && y >= d.y && y <= d.y + d.h);
}

export function walkable(x, y) {
  if (x < 30 || y < 30 || x > WORLD.w - 30 || y > WORLD.h - 30) return false;
  const b = SHOP?.solid;
  if (b && x > b.x && x < b.x + b.w && y > b.y && y < b.y + b.h) return false;
  return !inWater(x, y) || onDock(x, y);
}

export function isFishableWater(x, y) {
  return inWater(x, y) && !onDock(x, y);
}

// Random water point within a depth band, optionally near a point.
export function randomWaterPoint(dMin, dMax, near = null, radius = 0, avoid = null) {
  for (let i = 0; i < 80; i++) {
    const p = near
      ? { x: near.x + rand(-radius, radius), y: near.y + rand(-radius, radius) }
      : { x: rand(LAKE_BOX.x0, LAKE_BOX.x1), y: rand(LAKE_BOX.y0, LAKE_BOX.y1) };
    if (!isFishableWater(p.x, p.y)) continue;
    const d = depthAt(p.x, p.y);
    if (d < dMin || d > dMax) continue;
    if (avoid && Math.hypot(p.x - avoid.x, p.y - avoid.y) < 260) continue;
    return p;
  }
  return near ? randomWaterPoint(dMin, dMax, null, 0, avoid) : { x: CENTER.x, y: CENTER.y };
}

// Which catch table applies at a water point.
export function zoneAt(x, y) {
  const W = CONFIG.tuning.water;
  if (DOCK_ENDS.some((e) => Math.hypot(e.x - x, e.y - y) < W.pilingsRange)) return 'pilings';
  const d = depthAt(x, y);
  if (d < W.shallowBelow) return 'shallows';
  if (d > W.deepAbove) return 'deep';
  return 'weeds';
}

// The current venue's catch tables (zone -> species weights).
export function venueTables() {
  return CONFIG[VENUE?.tables || 'spotTables'] || CONFIG.spotTables;
}

// ---- Scenery (seeded so it's the same every visit) ----
function seeded(seed) {
  return () => { seed |= 0; seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

export function loadVenue(key) {
  const v = CONFIG.venues[key] || CONFIG.venues.home;
  VENUE_KEY = CONFIG.venues[key] ? key : 'home';
  VENUE = v;
  WORLD = { ...v.world };
  LAKE_CIRCLES = v.circles.map((c) => ({ ...c }));
  CENTER = { ...v.center };
  MAX_DEPTH_DIST = v.maxDepthDist;
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const c of LAKE_CIRCLES) { x0 = Math.min(x0, c.x - c.r); y0 = Math.min(y0, c.y - c.r); x1 = Math.max(x1, c.x + c.r); y1 = Math.max(y1, c.y + c.r); }
  LAKE_BOX = { x0, y0, x1, y1 };

  DOCKS = v.docks.map(makeDock);
  DOCK_ENDS = DOCKS.map((d) => {
    if (d.dir === 'south') return { x: d.x + d.w / 2, y: d.y - 70 };
    if (d.dir === 'north') return { x: d.x + d.w / 2, y: d.y + d.h + 70 };
    if (d.dir === 'east') return { x: d.x - 70, y: d.y + d.h / 2 };
    return { x: d.x + d.w + 70, y: d.y + d.h / 2 };
  });

  // the hut (Bait & Tackle at home; Bait & Boats at County) beside the main dock
  {
    const d = DOCKS[0];
    const hut = v.hut || { w: 170, h: 130, gap: 120 };
    const w = hut.w, h = hut.h;
    const x = d.x - w - hut.gap;
    let y = d.y + d.h + 40;
    if (v.lodge) {
      // sit beside where the dock comes ashore, so its front yard opens onto the dock path
      const dry = (yy) => { for (let sx = x - 20; sx <= x + w + 20; sx += 30) for (let sy = yy - 50; sy <= yy + h + 40; sy += 30) if (inWater(sx, sy)) return false; return true; };
      y = d.y + d.h - hut.lift;
      for (let i = 0; i < 60 && !dry(y); i++) y += 20;
    } else for (let i = 0; i < 40 && (inWater(x, y) || inWater(x + w, y) || inWater(x, y + h) || inWater(x + w, y + h)); i++) y += 20;
    SHOP = { x, y, w, h, door: { x: x + w / 2, y: y + h + 10 }, label: v.hutLabel || 'BAIT & TACKLE', lodge: !!v.lodge };
    if (v.lodge) {   // the lodge is solid; its door is on the main hall
      SHOP.door = { x: x + 238, y: y + 262 };
      SHOP.solid = { x: x + 14, y: y + 40, w: w - 6, h: 202 };
    }
  }
  { const d = DOCKS[0]; START = { x: d.x + d.w / 2, y: d.y + d.h - 40 }; }

  const rng = seeded(v.seed || 1234);
  const srand = (a, b) => a + rng() * (b - a);
  TREES = [];
  for (let i = 0; i < 800 && TREES.length < (v.trees || 70); i++) {
    const x = srand(40, WORLD.w - 40), y = srand(40, WORLD.h - 40);
    if (landDist(x, y) < 120) continue;
    if (TREES.some((t) => Math.hypot(t.x - x, t.y - y) < 110)) continue;
    if (x > SHOP.x - 90 && x < SHOP.x + SHOP.w + 90 && y > SHOP.y - 90 && y < SHOP.y + SHOP.h + 110) continue;
    TREES.push({ x, y, r: srand(48, 80), shade: srand(0, 1) });
  }
  REEDS = [];
  for (let i = 0; i < 4000 && REEDS.length < (v.reeds || 90); i++) {
    const x = srand(x0, x1), y = srand(y0, y1);
    if (!inWater(x, y) || onDock(x, y) || depthAt(x, y) > 0.1) continue;
    if (DOCKS.some((d) => x > d.x - 60 && x < d.x + d.w + 60 && y > d.y - 60 && y < d.y + d.h + 60)) continue;
    REEDS.push({ x, y, h: srand(36, 70), sway: srand(0, 6) });
  }
  LILIES = [];
  for (let i = 0; i < 3000 && LILIES.length < (v.lilies || 22); i++) {
    const x = srand(x0, x1), y = srand(y0, y1);
    if (!isFishableWater(x, y)) continue;
    const d = depthAt(x, y);
    if (d < 0.12 || d > 0.45) continue;
    LILIES.push({ x, y, r: srand(16, 28), rot: srand(0, 6) });
  }

  // standing points around the shoreline (for rival anglers), in ring order
  SHORE_RING = [];
  const N = Math.round(72 * (v.maxDepthDist / 380));
  for (let i = 0; i < N; i++) {
    const a = (i / N) * Math.PI * 2;
    const dx = Math.cos(a), dy = Math.sin(a);
    let x = CENTER.x, y = CENTER.y;
    while (inWater(x, y)) { x += dx * 4; y += dy * 4; }
    x += dx * 30; y += dy * 30;
    if (!walkable(x, y) || onDock(x, y)) continue;
    if (x > SHOP.x - 40 && x < SHOP.x + SHOP.w + 40 && y > SHOP.y - 40 && y < SHOP.y + SHOP.h + 40) continue;
    SHORE_RING.push({ x, y, facing: Math.atan2(-dy, -dx) });
  }
  // waterline points: the outside rim of the circle union, skipping docks
  EDGE = [];
  for (const c of LAKE_CIRCLES) {
    const n = Math.max(12, Math.round((Math.PI * 2 * c.r) / 30));
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2, nx = Math.cos(a), ny = Math.sin(a);
      const x = c.x + nx * (c.r - 3), y = c.y + ny * (c.r - 3);
      if (LAKE_CIRCLES.some((o) => o !== c && Math.hypot(x + nx * 8 - o.x, y + ny * 8 - o.y) < o.r)) continue;
      if (onDock(x, y)) continue;
      EDGE.push({ x, y, nx, ny, ph: rng() * 6.28 });
    }
  }
  terrainKey = '';
}

// ---- Terrain bitmap: grass, sand rim, water shaded by depth ----
const SCALE = 2;
let terrainCanvas = null;
let terrainKey = '';

function hex(c) { const n = parseInt(c.slice(1), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; }
const mix = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];

export function getTerrain() {
  const C = CONFIG.colors;
  const key = [VENUE_KEY, C.grass, C.grassDark, C.sand, C.waterShallow, C.waterDeep].join();
  if (terrainCanvas && key === terrainKey) return terrainCanvas;
  terrainKey = key;
  const W = Math.ceil(WORLD.w / SCALE), H = Math.ceil(WORLD.h / SCALE);
  terrainCanvas = document.createElement('canvas');
  terrainCanvas.width = W; terrainCanvas.height = H;
  const g = terrainCanvas.getContext('2d');
  const img = g.createImageData(W, H);
  const grass = hex(C.grass), grassDark = hex(C.grassDark), sand = hex(C.sand), shallow = hex(C.waterShallow), deep = hex(C.waterDeep);
  const nrng = seeded(99);
  for (let j = 0; j < H; j++) {
    for (let i = 0; i < W; i++) {
      const x = i * SCALE + SCALE / 2, y = j * SCALE + SCALE / 2;
      let col;
      if (inWater(x, y)) {
        const d = depthAt(x, y);
        col = mix(shallow, deep, d * d * (3 - 2 * d)); // smoothstep
        const ld = -landDist(x, y);
        if (ld < 10) col = mix([255, 255, 255], col, 0.55 + ld / 22); // light shoreline edge
      } else {
        const ld = landDist(x, y);
        const n = (Math.sin(x * 0.013) + Math.cos(y * 0.011) + Math.sin((x + y) * 0.007)) / 6 + 0.5;
        col = mix(grass, grassDark, clamp(n + (nrng() - 0.5) * 0.15, 0, 1) * 0.6);
        if (ld < 34) col = mix(sand, col, clamp((ld - 18) / 16, 0, 1));
      }
      const k = (j * W + i) * 4;
      img.data[k] = col[0]; img.data[k + 1] = col[1]; img.data[k + 2] = col[2]; img.data[k + 3] = 255;
    }
  }
  g.putImageData(img, 0, 0);
  return terrainCanvas;
}

loadVenue('home');
