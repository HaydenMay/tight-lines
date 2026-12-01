// Stardew-style catch bar + RDR2-style stamina.
// Hold to raise the green zone, let go and it falls. Keep the fish inside the
// zone to fill the progress meter.
//
// Stamina: the fish fights hard while it has energy, then TIRES OUT and rests
// (barely moves, progress fills faster), then surges again with less energy.
// Bigger fish and tougher species have more stamina.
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
    // more stamina = longer active phases before it tires
    this.stamina = (d.stamina ?? 1) * (1 + F().weightStamina * fish.weightPct);
    this.energy = 1;          // 1 = fresh, 0 = exhausted
    this.phase = 'active';    // 'active' | 'rest'
    this.phaseTimer = 0;
    this.surges = 0;
    this.fishPos = 0.5;
    this.fishTarget = 0.5;
    this.moveTimer = 0.4;
    this.darting = false;
    this.zonePos = 0.2;       // bottom edge of zone
    this.zoneVel = 0;
    this.progress = F().progressStart + (perfect ? F().perfectBonus : 0);
    this.inZone = false;
    this.done = null;         // 'caught' | 'escaped'
    this.t = 0;
  }

  get tired() { return this.phase === 'rest'; }

  update(dt, holding) {
    if (this.done) return;
    this.t += dt;
    const d = this.fish.def;
    const diff = this.difficulty / 100;

    // --- stamina ---
    if (this.phase === 'active') {
      // fighting against your pull (fish in the zone) wears it out faster
      const drain = F().staminaDrain * (this.inZone ? 1.4 : 0.6) / this.stamina;
      this.energy -= drain * dt;
      if (this.energy <= 0) {
        this.energy = 0;
        this.phase = 'rest';
        this.phaseTimer = F().restTime;
        this.darting = false;
      }
    } else {
      this.phaseTimer -= dt;
      if (this.phaseTimer <= 0) {
        // surge back, a little weaker each time
        this.surges++;
        this.phase = 'active';
        this.energy = Math.max(0.25, F().surgeEnergy - this.surges * 0.08);
        this.moveTimer = 0; // immediate burst
      }
    }
    // how wild the fish is right now: calm while resting, softer as energy drains
    const wild = this.tired ? F().restCalm : lerp(0.55, 1, this.energy);

    // --- fish movement ---
    this.moveTimer -= dt;
    if (this.moveTimer <= 0) {
      this.moveTimer = lerp(1.3, 0.3, diff) * rand(0.6, 1.4) / Math.max(0.3, wild);
      this.darting = !this.tired && Math.random() < d.dartiness * wild;
      if (this.darting) {
        const far = this.fishPos > 0.5 ? rand(0.02, 0.3) : rand(0.7, 0.98);
        this.fishTarget = far;
      } else {
        this.fishTarget = this.fishPos + rand(-1, 1) * lerp(0.15, 0.5, diff) * wild;
      }
      this.fishTarget -= d.sinkBias * rand(0.05, 0.3) * wild;
      this.fishTarget = clamp(this.fishTarget, 0.03, 0.97);
    }
    const follow = lerp(F().fishSpeedMin, F().fishSpeedMax, diff) * (this.darting ? F().dartSpeed : 1) * Math.max(0.35, wild);
    this.fishPos += (this.fishTarget - this.fishPos) * Math.min(1, dt * follow);
    this.fishPos += Math.sin(this.t * 9) * 0.0015 * this.difficulty / 30 * wild;
    this.fishPos = clamp(this.fishPos, 0.02, 0.98);

    // --- player zone ---
    const zone = this.zoneSize;
    this.zoneVel += (holding ? F().lift : -F().gravity) * dt;
    this.zoneVel = clamp(this.zoneVel, -F().maxSpeed, F().maxSpeed);
    this.zonePos += this.zoneVel * dt;
    if (this.zonePos < 0) { this.zonePos = 0; this.zoneVel = -this.zoneVel * F().bounce; }
    if (this.zonePos > 1 - zone) { this.zonePos = 1 - zone; this.zoneVel = 0; }

    // --- progress (reeling a tired fish is faster) ---
    this.inZone = this.fishPos >= this.zonePos && this.fishPos <= this.zonePos + zone;
    const gain = F().progressGain * (this.tired ? F().restProgressBoost : 1);
    this.progress += (this.inZone ? gain : -F().progressLoss * this.lossMult) * dt;
    if (this.progress >= 1) { this.progress = 1; this.done = 'caught'; }
    if (this.progress <= 0) { this.progress = 0; this.done = 'escaped'; }
  }
}
