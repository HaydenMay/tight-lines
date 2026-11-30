// Stardew-style catch bar. Hold to raise the green zone, let go and it falls.
// Keep the fish inside the zone to fill the progress meter.
// Positions are 0 (bottom) .. 1 (top) of the track.
import { CONFIG } from '../config.js';
import { rand, clamp, lerp } from './lake.js';

const F = () => CONFIG.tuning.fight;

export class Fight {
  constructor(fish, perfect, rod = {}) {
    this.fish = fish;
    this.zoneSize = F().zoneSize + (rod.zoneBonus || 0);
    this.lossMult = rod.lossMult ?? 1;
    const d = fish.def;
    this.difficulty = clamp(d.difficulty + F().weightDifficulty * fish.weightPct, 0, 100);
    this.fishPos = 0.5;
    this.fishTarget = 0.5;
    this.moveTimer = 0.4;
    this.darting = false;
    this.zonePos = 0.2;  // bottom edge of zone
    this.zoneVel = 0;
    this.progress = F().progressStart + (perfect ? F().perfectBonus : 0);
    this.inZone = false;
    this.done = null;    // 'caught' | 'escaped'
    this.t = 0;
  }

  update(dt, holding) {
    if (this.done) return;
    this.t += dt;
    const d = this.fish.def;
    const diff = this.difficulty / 100;

    // --- fish movement ---
    this.moveTimer -= dt;
    if (this.moveTimer <= 0) {
      this.moveTimer = lerp(1.3, 0.3, diff) * rand(0.6, 1.4);
      this.darting = Math.random() < d.dartiness;
      if (this.darting) {
        const far = this.fishPos > 0.5 ? rand(0.02, 0.3) : rand(0.7, 0.98);
        this.fishTarget = far;
      } else {
        this.fishTarget = this.fishPos + rand(-1, 1) * lerp(0.15, 0.5, diff);
      }
      this.fishTarget -= d.sinkBias * rand(0.05, 0.3);
      this.fishTarget = clamp(this.fishTarget, 0.03, 0.97);
    }
    const follow = lerp(F().fishSpeedMin, F().fishSpeedMax, diff) * (this.darting ? F().dartSpeed : 1);
    this.fishPos += (this.fishTarget - this.fishPos) * Math.min(1, dt * follow);
    this.fishPos += Math.sin(this.t * 9) * 0.0015 * this.difficulty / 30;
    this.fishPos = clamp(this.fishPos, 0.02, 0.98);

    // --- player zone ---
    const zone = this.zoneSize;
    this.zoneVel += (holding ? F().lift : -F().gravity) * dt;
    this.zoneVel = clamp(this.zoneVel, -F().maxSpeed, F().maxSpeed);
    this.zonePos += this.zoneVel * dt;
    if (this.zonePos < 0) { this.zonePos = 0; this.zoneVel = -this.zoneVel * F().bounce; }
    if (this.zonePos > 1 - zone) { this.zonePos = 1 - zone; this.zoneVel = 0; }

    // --- progress ---
    this.inZone = this.fishPos >= this.zonePos && this.fishPos <= this.zonePos + zone;
    this.progress += (this.inZone ? F().progressGain : -F().progressLoss * this.lossMult) * dt;
    if (this.progress >= 1) { this.progress = 1; this.done = 'caught'; }
    if (this.progress <= 0) { this.progress = 0; this.done = 'escaped'; }
  }
}
