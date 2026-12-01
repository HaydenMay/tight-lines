// What's on the line? Spot table x bait x rod -> a weighted surprise.
import { CONFIG } from '../config.js';
import { rand, clamp, lerp } from './lake.js';

export function catchOdds(spotType, baitKey, rodKey, hot = false) {
  const W = CONFIG.tuning.water;
  const table = CONFIG.spotTables[spotType] || {};
  const bait = CONFIG.baits[baitKey];
  const rod = CONFIG.rods[rodKey];
  const out = [];
  for (const [key, base] of Object.entries(table)) {
    const d = CONFIG.species[key];
    if (!d || base <= 0) continue;
    let w = base;
    if (d.rarity !== 'junk') w *= bait?.favors?.[key] ?? 1;
    if (d.rarity === 'rare' || d.rarity === 'legendary') w *= (rod?.rareMult ?? 1) * (hot ? W.hotRareMult : 1);
    if (d.rarity === 'junk' && !hot) w *= W.openJunkMult;
    out.push([key, w]);
  }
  return out;
}

export function rollCatch(spotType, baitKey, rodKey, hot = false) {
  const odds = catchOdds(spotType, baitKey, rodKey, hot);
  const total = odds.reduce((s, [, w]) => s + w, 0);
  let r = Math.random() * total;
  let key = odds[0][0];
  for (const [k, w] of odds) { r -= w; if (r <= 0) { key = k; break; } }

  const d = CONFIG.species[key];
  const rod = CONFIG.rods[rodKey];
  // big fish are rarer; better rods tilt toward bigger ones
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
