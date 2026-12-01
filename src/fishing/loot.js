// What's on the line? Zone table x bait x rod x hot spot -> a weighted surprise.
// Legendaries are never in the tables: they can only be rolled during a
// Legend Hunt (see legendChance).
import { CONFIG } from '../config.js';
import { rand, clamp, lerp, venueTables } from './lake.js';

export function catchOdds(spotType, baitKey, rodKey, hot = false) {
  const W = CONFIG.tuning.water;
  const table = venueTables()[spotType] || {};
  const bait = CONFIG.baits[baitKey];
  const rod = CONFIG.rods[rodKey];
  const out = [];
  for (const [key, base] of Object.entries(table)) {
    const d = CONFIG.species[key];
    if (!d || base <= 0 || d.rarity === 'legendary') continue;
    let w = base;
    if (d.rarity !== 'junk') w *= bait?.favors?.[key] ?? 1;
    if (d.rarity === 'rare') w *= (rod?.rareMult ?? 1) * (hot ? W.hotRareMult : 1);
    if (d.rarity === 'junk' && !hot) w *= W.openJunkMult;
    out.push([key, w]);
  }
  return out;
}

// Build a catch of a given species (rolls its size).
export function makeCatch(key, rodKey, hot = false) {
  const d = CONFIG.species[key];
  const rod = CONFIG.rods[rodKey];
  // big fish are rarer; better rods and hot spots tilt toward bigger ones
  const skew = CONFIG.tuning.economy.sizeSkew / (1 + (rod?.bigBonus || 0) + (hot ? CONFIG.tuning.water.hotBigBonus : 0));
  const weightPct = Math.pow(Math.random(), skew);
  return {
    key,
    def: d,
    junk: d.rarity === 'junk',
    weightPct,
    weight: lerp(d.minWeight, d.maxWeight, weightPct),
    length: lerp(d.minLength, d.maxLength, clamp(weightPct + rand(-0.08, 0.08), 0, 1)),
  };
}

// opts.legend = { key, chance }: during a Legend Hunt, this bite may be the legend.
export function rollCatch(spotType, baitKey, rodKey, hot = false, opts = {}) {
  if (opts.legend && Math.random() < opts.legend.chance) return makeCatch(opts.legend.key, rodKey, hot);
  const odds = catchOdds(spotType, baitKey, rodKey, hot);
  const total = odds.reduce((s, [, w]) => s + w, 0);
  let r = Math.random() * total;
  let key = odds[0][0];
  for (const [k, w] of odds) { r -= w; if (r <= 0) { key = k; break; } }
  return makeCatch(key, rodKey, hot);
}

// Chance (per bite) that a bite is the legend, during a Legend Hunt.
export function legendChance(legendKey, { zone, bait, hot, near, rodKey }) {
  const L = CONFIG.legends[legendKey];
  if (!L || zone !== L.zone) return 0;
  let c = L.baseChance * (L.baitMult?.[bait] ?? 1) * (hot ? L.hotMult : 1) * (near ? L.sightingMult : 1);
  c *= 0.6 + 0.4 * (CONFIG.rods[rodKey]?.rareMult ?? 1);
  return Math.min(0.9, c);
}

// What a catch sells for. Grows gently with size so giants don't break the economy.
export function fishValue(def, weight) {
  if (def.rarity === 'junk') return def.value;
  return Math.max(1, Math.round(def.value * Math.pow(1 + weight, CONFIG.tuning.economy.valueExp)));
}
