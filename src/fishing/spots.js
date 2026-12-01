// RuneScape-style fishing spots: bubbling patches with their own catch
// tables. They run out after a few catches (or drift off over time) and
// pop up somewhere else.
import { CONFIG } from '../config.js';
import { rand, randInt, randomWaterPoint, isFishableWater, DOCK_ENDS, VENUE } from './lake.js';

const S = () => CONFIG.tuning.spots;

export class Spots {
  constructor() {
    this.list = [];
    this.queue = [];
    for (const [type, def] of Object.entries(CONFIG.spotTypes)) {
      const n = Math.round(def.count * (VENUE?.spotMult || 1));
      for (let i = 0; i < n; i++) this.spawn(type, true);
    }
  }

  place(type) {
    const def = CONFIG.spotTypes[type];
    for (let i = 0; i < 60; i++) {
      let p;
      if (type === 'pilings') {
        const end = DOCK_ENDS[randInt(0, DOCK_ENDS.length - 1)];
        p = { x: end.x + rand(-90, 90), y: end.y + rand(-90, 90) };
        if (!isFishableWater(p.x, p.y)) continue;
      } else {
        p = randomWaterPoint(def.depthMin, def.depthMax);
      }
      if (this.list.some((s) => Math.hypot(s.x - p.x, s.y - p.y) < S().minSpacing)) continue;
      return p;
    }
    return randomWaterPoint(def.depthMin, def.depthMax);
  }

  spawn(type, instant = false) {
    const p = this.place(type);
    this.list.push({
      type, x: p.x, y: p.y,
      left: randInt(S().catchesMin, S().catchesMax),
      life: rand(S().lifeMin, S().lifeMax),
      t: rand(0, 10), alpha: instant ? 1 : 0, dying: false,
      seed: Math.random() * 1000,
    });
  }

  find(x, y) {
    return this.list.find((s) => !s.dying && Math.hypot(s.x - x, s.y - y) <= S().radius) || null;
  }

  // a spot ran out or drifted off: fade it and queue a new one of the same type
  retire(spot) {
    if (spot.dying) return;
    spot.dying = true;
    this.queue.push({ type: spot.type, timer: S().respawnDelay });
  }

  deplete(spot) {
    spot.left--;
    if (spot.left <= 0) this.retire(spot);
  }

  update(dt, busySpot) {
    for (const s of this.list) {
      s.t += dt;
      if (s.dying) s.alpha -= dt * 0.8;
      else {
        s.alpha = Math.min(1, s.alpha + dt * 0.6);
        if (s !== busySpot) { s.life -= dt; if (s.life <= 0) this.retire(s); }
      }
    }
    this.list = this.list.filter((s) => s.alpha > 0 || !s.dying);
    for (let i = this.queue.length - 1; i >= 0; i--) {
      this.queue[i].timer -= dt;
      if (this.queue[i].timer <= 0) { this.spawn(this.queue[i].type); this.queue.splice(i, 1); }
    }
  }
}
