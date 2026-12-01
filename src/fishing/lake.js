// The lake world: shape, depth, docks, scenery, and helpers.
// The lake is a union of circles, so "is this water?" is cheap and the
// shoreline is naturally wavy. Edit LAKE_CIRCLES to reshape the lake.
import { CONFIG } from '../config.js';

export const WORLD = { w: 1700, h: 2700 };

export const LAKE_CIRCLES = [
  { x: 850, y: 1300, r: 520 },
  { x: 600, y: 860, r: 330 },
  { x: 1120, y: 900, r: 260 },
  { x: 1100, y: 1700, r: 360 },
  { x: 620, y: 1760, r: 270 },
  { x: 380, y: 1330, r: 200 },
];

// Distance (px) from shore that counts as "fully deep".
const MAX_DEPTH_DIST = 380;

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
function landDist(x, y) {
  let best = Infinity;
  for (const c of LAKE_CIRCLES) best = Math.min(best, Math.hypot(x - c.x, y - c.y) - c.r);
  return best;
}

// ---- Docks: built by walking from the lake center outward to the shore ----
const CENTER = { x: 850, y: 1300 };
function shorePoint(dirX, dirY) {
  let x = CENTER.x, y = CENTER.y;
  while (inWater(x, y)) { x += dirX * 4; y += dirY * 4; }
  return { x, y };
}
function makeDock(dir, along, length, width = 64) {
  // dir: 'south' | 'north' | 'east' | 'west'; along: offset from center on the other axis
  const v = { south: [0, 1], north: [0, -1], east: [1, 0], west: [-1, 0] }[dir];
  let x = CENTER.x, y = CENTER.y;
  if (v[0] === 0) x += along; else y += along;
  let px = x, py = y;
  while (inWater(px, py)) { px += v[0] * 4; py += v[1] * 4; }
  const land = 24; // dock starts a bit on land
  if (dir === 'south') return { x: px - width / 2, y: py - length, w: width, h: length + land, dir };
  if (dir === 'north') return { x: px - width / 2, y: py - land, w: width, h: length + land, dir };
  if (dir === 'east') return { x: px - length, y: py - width / 2, w: length + land, h: width, dir };
  return { x: px - land, y: py - width / 2, w: length + land, h: width, dir };
}

export const DOCKS = [
  makeDock('south', 0, 300),      // long main dock -> reaches deep water
  makeDock('west', -420, 150),    // small jetty in the north cove
  makeDock('east', 380, 220),     // east pier
];

export function onDock(x, y) {
  return DOCKS.some((d) => x >= d.x && x <= d.x + d.w && y >= d.y && y <= d.y + d.h);
}

export function walkable(x, y) {
  if (x < 30 || y < 30 || x > WORLD.w - 30 || y > WORLD.h - 30) return false;
  return !inWater(x, y) || onDock(x, y);
}

export function isFishableWater(x, y) {
  return inWater(x, y) && !onDock(x, y);
}

const LAKE_BOX = (() => {
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const c of LAKE_CIRCLES) { x0 = Math.min(x0, c.x - c.r); y0 = Math.min(y0, c.y - c.r); x1 = Math.max(x1, c.x + c.r); y1 = Math.max(y1, c.y + c.r); }
  return { x0, y0, x1, y1 };
})();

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

// ---- Scenery (seeded so it's the same every time) ----
function seeded(seed) {
  return () => { seed |= 0; seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
const rng = seeded(1234);
const srand = (a, b) => a + rng() * (b - a);

export const TREES = [];
for (let i = 0; i < 400 && TREES.length < 70; i++) {
  const x = srand(40, WORLD.w - 40), y = srand(40, WORLD.h - 40);
  if (landDist(x, y) < 120) continue;
  if (TREES.some((t) => Math.hypot(t.x - x, t.y - y) < 110)) continue;
  TREES.push({ x, y, r: srand(48, 80), shade: srand(0, 1) });
}

export const REEDS = [];
for (let i = 0; i < 3000 && REEDS.length < 90; i++) {
  const x = srand(LAKE_BOX.x0, LAKE_BOX.x1), y = srand(LAKE_BOX.y0, LAKE_BOX.y1);
  if (!inWater(x, y) || onDock(x, y) || depthAt(x, y) > 0.1) continue;
  if (DOCKS.some((d) => x > d.x - 60 && x < d.x + d.w + 60 && y > d.y - 60 && y < d.y + d.h + 60)) continue;
  REEDS.push({ x, y, h: srand(36, 70), sway: srand(0, 6) });
}

export const LILIES = [];
for (let i = 0; i < 2000 && LILIES.length < 22; i++) {
  const x = srand(LAKE_BOX.x0, LAKE_BOX.x1), y = srand(LAKE_BOX.y0, LAKE_BOX.y1);
  if (!isFishableWater(x, y)) continue;
  const d = depthAt(x, y);
  if (d < 0.12 || d > 0.45) continue;
  LILIES.push({ x, y, r: srand(16, 28), rot: srand(0, 6) });
}

// ---- Terrain bitmap: grass, sand rim, water shaded by depth ----
const SCALE = 2;
let terrainCanvas = null;
let terrainKey = '';

function hex(c) { const n = parseInt(c.slice(1), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; }
const mix = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];

export function getTerrain() {
  const C = CONFIG.colors;
  const key = [C.grass, C.grassDark, C.sand, C.waterShallow, C.waterDeep].join();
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

export const START = (() => {
  const d = DOCKS[0];
  return { x: d.x + d.w / 2, y: d.y + d.h - 40 };
})();

// Water just past the end of each dock (for Dock Pilings spots).
export const DOCK_ENDS = DOCKS.map((d) => {
  if (d.dir === 'south') return { x: d.x + d.w / 2, y: d.y - 70 };
  if (d.dir === 'north') return { x: d.x + d.w / 2, y: d.y + d.h + 70 };
  if (d.dir === 'east') return { x: d.x - 70, y: d.y + d.h / 2 };
  return { x: d.x + d.w + 70, y: d.y + d.h / 2 };
});

// The Bait & Tackle hut, on the shore beside the main dock.
export const SHOP = (() => {
  const d = DOCKS[0];
  const w = 170, h = 130;
  let x = d.x - w - 120, y = d.y + d.h + 40;
  // nudge onto dry land if needed
  for (let i = 0; i < 40 && (inWater(x, y) || inWater(x + w, y) || inWater(x, y + h) || inWater(x + w, y + h)); i++) y += 20;
  return { x, y, w, h, door: { x: x + w / 2, y: y + h + 10 } };
})();

// Which catch table applies at a water point.
export function zoneAt(x, y) {
  const W = CONFIG.tuning.water;
  if (DOCK_ENDS.some((e) => Math.hypot(e.x - x, e.y - y) < W.pilingsRange)) return 'pilings';
  const d = depthAt(x, y);
  if (d < W.shallowBelow) return 'shallows';
  if (d > W.deepAbove) return 'deep';
  return 'weeds';
}

// Standing points around the shoreline (for rival anglers), in ring order.
export const SHORE_RING = (() => {
  const pts = [];
  const N = 72;
  for (let i = 0; i < N; i++) {
    const a = (i / N) * Math.PI * 2;
    const dx = Math.cos(a), dy = Math.sin(a);
    let x = CENTER.x, y = CENTER.y;
    while (inWater(x, y)) { x += dx * 4; y += dy * 4; }
    x += dx * 30; y += dy * 30;
    if (!walkable(x, y) || onDock(x, y)) continue;
    if (x > SHOP.x - 40 && x < SHOP.x + SHOP.w + 40 && y > SHOP.y - 40 && y < SHOP.y + SHOP.h + 40) continue;
    pts.push({ x, y, facing: Math.atan2(-dy, -dx) });
  }
  return pts;
})();
