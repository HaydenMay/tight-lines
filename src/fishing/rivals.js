// Rival anglers who fish the lake with you during a tournament.
// They walk the shoreline, cast, and visibly land fish that post to the
// leaderboard. No sabotage: they never fish near you or your bobber.
// Their catches are simulated (no minigame), using the same catch tables.
import { CONFIG } from '../config.js';
import { SHORE_RING, rand, isFishableWater, zoneAt } from './lake.js';
import { rollCatch } from './loot.js';

const R = () => CONFIG.tournament;

export class Rival {
  constructor(def, index, start) {
    this.def = def;
    this.id = `rival${index}`;
    this.name = def.name;
    this.x = start.x; this.y = start.y;
    this.facing = -Math.PI / 2;
    this.walking = false;
    this.path = [];
    this.ringIdx = -1;
    this.state = 'idle';     // idle | walk | fish
    this.bobber = null;
    this.stay = 0;
    this.biteTimer = rand(R().rivalBiteMin, R().rivalBiteMax) / def.skill;
    this.skill = def.skill;
    this.fighting = 0;       // seconds left in a visible fight
    this.anim = null;        // landed-fish arc animation
    this.say = null;         // { text, t }
    this.catches = [];
  }
}

export class Rivals {
  // opts: { skill, rod, zoneScore(zone, hot) -> number, spotBonus(point) -> number,
  //         legendChance(rival, point, hot) -> 0..1 }
  constructor(count, opts = {}) {
    this.opts = opts;
    const pool = [...CONFIG.rivals].sort(() => Math.random() - 0.5).slice(0, count);
    this.list = pool.map((d, i) => new Rival(d, i, SHORE_RING[Math.floor(Math.random() * SHORE_RING.length)]));
    for (const r of this.list) r.skill = r.def.skill * (opts.skill ?? 1);
    this.talkTimer = R().talkEvery * 0.5;
  }

  // Pick a new place to fish: away from the player (no sabotage), weighing a
  // handful of options by what the current rule rewards (rule-aware), hot
  // spots, and (in a Legend Hunt) the latest sighting.
  chooseSpot(r, player, lure, spots) {
    const away = (p) => Math.hypot(p.x - player.x, p.y - player.y) > R().keepAway
      && (!lure.inWater || Math.hypot(p.x - lure.x, p.y - lure.y) > R().keepAway)
      && !this.list.some((o) => o !== r && o.target && Math.hypot(o.target.x - p.x, o.target.y - p.y) < 140);
    const options = SHORE_RING.map((p, i) => ({ ...p, i })).filter(away);
    if (!options.length) return null;
    const cands = [];
    // hot spots in casting range
    if (Math.random() < R().rivalHotChance) {
      for (const s of spots.list) {
        if (s.dying || !away(s)) continue;
        let best = null;
        for (const o of options) { const d = Math.hypot(s.x - o.x, s.y - o.y); if (d < R().rivalCastMax && (!best || d < best.d)) best = { o, d }; }
        if (best) cands.push({ o: best.o, at: { x: s.x, y: s.y }, hot: true });
      }
    }
    // random casts from random shore points
    for (let k = 0; k < R().smartSpots; k++) {
      const o = options[Math.floor(Math.random() * options.length)];
      const dist = rand(R().rivalCastMin, R().rivalCastMax);
      const a = o.facing + rand(-0.5, 0.5);
      const p = { x: o.x + Math.cos(a) * dist, y: o.y + Math.sin(a) * dist };
      if (isFishableWater(p.x, p.y) && away(p)) cands.push({ o, at: p, hot: false });
    }
    if (!cands.length) return null;
    const score = (c) => (this.opts.zoneScore?.(zoneAt(c.at.x, c.at.y), c.hot) ?? 0)
      + (c.hot ? 0.5 : 0) + (this.opts.spotBonus?.(c.at) ?? 0) + Math.random() * 0.4;
    const best = cands.reduce((a, b) => (score(b) > score(a) ? b : a));
    return { ring: best.o.i, target: best.at };
  }

  // Walk along the shore ring (short way round) to the chosen point.
  setPath(r, toIdx) {
    const n = SHORE_RING.length;
    let from = r.ringIdx;
    if (from < 0) {
      // first move: hop to the nearest ring point
      let best = 0, bd = Infinity;
      SHORE_RING.forEach((p, i) => { const d = Math.hypot(p.x - r.x, p.y - r.y); if (d < bd) { bd = d; best = i; } });
      from = best;
      r.path = [best];
    } else r.path = [];
    const fwd = (toIdx - from + n) % n, back = (from - toIdx + n) % n;
    const step = fwd <= back ? 1 : -1;
    for (let i = from; i !== toIdx; i = (i + step + n) % n) r.path.push((i + step + n) % n);
    r.state = 'walk';
    r.walking = true;
    r.bobber = null;
  }

  update(dt, { live, player, lure, spots, onCatch, onTalk }) {
    for (const r of this.list) {
      if (r.say) { r.say.t -= dt; if (r.say.t <= 0) r.say = null; }
      if (r.anim) { r.anim.t += dt; if (r.anim.t > 1) r.anim = null; }

      if (r.state === 'idle') {
        const c = this.chooseSpot(r, player, lure, spots);
        if (c) { r.nextTarget = c.target; this.setPath(r, c.ring); r.goalRing = c.ring; }
        continue;
      }

      if (r.state === 'walk') {
        const nextIdx = r.path[0];
        if (nextIdx === undefined) {
          r.walking = false;
          r.ringIdx = r.goalRing;
          r.state = 'fish';
          r.target = r.nextTarget;
          r.bobber = { ...r.target };
          r.facing = Math.atan2(r.target.y - r.y, r.target.x - r.x);
          r.stay = rand(R().rivalStayMin, R().rivalStayMax);
          continue;
        }
        const p = SHORE_RING[nextIdx];
        const dx = p.x - r.x, dy = p.y - r.y, d = Math.hypot(dx, dy);
        const step = R().rivalWalkSpeed * dt;
        r.facing = Math.atan2(dy, dx);
        if (d <= step) { r.x = p.x; r.y = p.y; r.ringIdx = nextIdx; r.path.shift(); }
        else { r.x += (dx / d) * step; r.y += (dy / d) * step; }
        continue;
      }

      if (r.state === 'fish') {
        // keep the no-sabotage promise: if you show up nearby, politely move on
        const crowded = Math.hypot(r.target.x - player.x, r.target.y - player.y) < R().keepAway * 0.6
          || (lure.inWater && Math.hypot(r.target.x - lure.x, r.target.y - lure.y) < R().keepAway * 0.6);
        if (r.fighting > 0) {
          r.fighting -= dt;
          if (r.fighting <= 0) this.land(r, spots, onCatch);
          continue;
        }
        if (!live) continue; // pre-fishing during the countdown: just casting, no catches
        r.stay -= dt;
        r.biteTimer -= dt;
        if (r.biteTimer <= 0) {
          r.biteTimer = rand(R().rivalBiteMin, R().rivalBiteMax) / r.skill;
          r.fighting = rand(2.5, 6);  // visible fight: bent rod, splashing bobber
        } else if (r.stay <= 0 || crowded) {
          r.state = 'idle';
          r.bobber = null;
        }
      }
    }

    // chatter (doubles as hints)
    this.talkTimer -= dt;
    if (this.talkTimer <= 0 && this.list.length) {
      this.talkTimer = R().talkEvery * rand(0.7, 1.3);
      const r = this.list[Math.floor(Math.random() * this.list.length)];
      const line = r.def.lines[Math.floor(Math.random() * r.def.lines.length)];
      r.say = { text: line, t: 4 };
      onTalk?.(r, line);
    }
  }

  land(r, spots, onCatch) {
    const hotSpot = spots.find(r.target.x, r.target.y);
    const zone = zoneAt(r.target.x, r.target.y);
    const rod = this.opts.rod || 'oldRod';
    const chance = this.opts.legendChance?.(r, r.target, !!hotSpot, zone) || 0;
    const c = rollCatch(zone, r.def.bait, rod, !!hotSpot, chance ? { legend: { key: this.opts.legendKey, chance } } : {});
    if (Math.random() > Math.min(0.95, R().rivalLandChance * r.skill * (c.def.rarity === 'legendary' ? 0.6 : 1))) {
      r.say = { text: c.def.rarity === 'legendary' ? 'NO! It was HIM! He snapped my line!' : 'Aw, lost him!', t: 3 };
      onCatch?.(r, c, true);
      return;
    }
    if (hotSpot) spots.deplete(hotSpot);
    r.catches.push(c);
    r.anim = { t: 0, from: { ...r.bobber }, catch: c };
    onCatch?.(r, c);
  }
}
