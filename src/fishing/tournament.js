// Tournaments + Legend Hunts: newspaper listings, sign-up + countdown, scoring
// by rule, live leaderboard, alerts, results and payouts. Career stats saved.
import { CONFIG } from '../config.js';
import { storage } from '../core/storage.js';
import { randInt, randomWaterPoint, venueTables } from './lake.js';
import { legendChance } from './loot.js';
import { inv } from './inventory.js';
import { Rivals } from './rivals.js';

const TC = () => CONFIG.tournament;

// ---- scoring ----
export function counts(c, ed) {
  if (ed.rule === 'legend') return c.key === ed.legend;
  return !c.junk && (ed.rule !== 'species' || c.key === ed.species);
}

export function scoreOf(catches, ed) {
  const fish = catches.filter((c) => counts(c, ed));
  if (ed.rule === 'legend') return fish.length ? fish[0].weight : 0;
  if (ed.rule === 'biggest') return fish.reduce((m, c) => Math.max(m, c.weight), 0);
  const w = fish.map((c) => c.weight).sort((a, b) => b - a);
  const total = w.reduce((a, b) => a + b, 0);
  // variety: number of different species; total weight only breaks ties
  if (ed.rule === 'variety') return new Set(fish.map((c) => c.key)).size + Math.min(0.999, total / 1000);
  if (ed.rule === 'bag5') return w.slice(0, 5).reduce((a, b) => a + b, 0);
  return total; // species hunt: total weight of that species
}

export const fmtScore = (v, ed) => (ed.rule === 'variety' ? `${Math.floor(v)} species` : `${v.toFixed(2)} lb`);

export function ruleText(ed) {
  const r = CONFIG.ruleDefs[ed.rule];
  if (ed.rule === 'species') return { name: `${r.name}: ${CONFIG.species[ed.species].name}`, desc: 'Total weight wins' };
  if (ed.rule === 'legend') return { name: r.name, desc: r.desc.replace('{legend}', CONFIG.species[ed.legend].name) };
  return { name: r.name, desc: r.desc };
}

// ---- newspaper editions (what's listed right now) ----
function makeEdition(key) {
  const ev = CONFIG.events[key];
  const rule = ev.rule === 'rotate' ? ev.rules[randInt(0, ev.rules.length - 1)] : ev.rule;
  const pool = ev.huntPool || CONFIG.speciesHuntPool;
  return {
    key,
    rule,
    species: rule === 'species' ? pool[randInt(0, pool.length - 1)] : null,
    legend: ev.legend || null,
    rivals: randInt(ev.rivalsMin, ev.rivalsMax),
    sponsor: makeSponsor(key),
  };
}

// A sponsor deal for an event (none for legend hunts, or before the lodge's Tackle Shop is open)
export function makeSponsor(key) {
  const ev = CONFIG.events[key], S = CONFIG.sponsors;
  if (!S || ev.type === 'legend') return null;
  if ((inv.lodge?.rooms?.[S.unlockRoom]?.level || 0) < 1 || Math.random() > S.chance) return null;
  const d = S.list[randInt(0, S.list.length - 1)];
  const sp = { name: d.name, goal: d.goal, bonus: Math.round(d.bonus * (ev.sponsorMult || 1)) };
  if (d.goal === 'species') { const pool = ev.huntPool || CONFIG.speciesHuntPool; sp.key = pool[randInt(0, pool.length - 1)]; }
  if (d.goal === 'big') sp.lb = ev.bigLb || d.lb;
  if (d.goal === 'count') sp.n = d.n;
  return sp;
}

export function sponsorText(sp) {
  if (!sp) return '';
  const goal = sp.goal === 'podium' ? 'Finish top 3' : sp.goal === 'species' ? `Land a ${CONFIG.species[sp.key]?.name || sp.key}`
    : sp.goal === 'big' ? `Land a fish over ${sp.lb} lb` : `Land ${sp.n} fish`;
  return `${goal} → +$${sp.bonus}`;
}

function sponsorMet(sp, mine, place, score) {
  const fish = mine.filter((c) => !c.junk);
  if (sp.goal === 'podium') return place <= 3 && score > 0;
  if (sp.goal === 'species') return fish.some((c) => c.key === sp.key);
  if (sp.goal === 'big') return fish.some((c) => c.weight >= sp.lb);
  return fish.length >= sp.n;
}

function editionValid(key, l) {
  const ev = CONFIG.events[key];
  if (!l || !CONFIG.ruleDefs[l.rule]) return false;
  if (ev.rule === 'rotate') return ev.rules.includes(l.rule);
  return l.rule === ev.rule;
}

export const career = {
  stats: { entered: 0, wins: 0, podiums: 0, legends: 0 },
  listings: {},

  load() {
    this.stats = { entered: 0, wins: 0, podiums: 0, legends: 0, ...storage.get('career', {}) };
    this.listings = storage.get('listings', {});
    for (const k of Object.keys(CONFIG.events)) if (!editionValid(k, this.listings[k])) this.listings[k] = makeEdition(k);
    for (const k of Object.keys(CONFIG.events)) if (this.listings[k] && this.listings[k].sponsor === undefined) this.listings[k].sponsor = makeSponsor(k);
    for (const k of Object.keys(this.listings)) if (!CONFIG.events[k]) delete this.listings[k];
    this.save();
  },
  save() { storage.set('career', this.stats); storage.set('listings', this.listings); },
  refresh(key) { this.listings[key] = makeEdition(key); this.save(); },
  pool(key) {
    const ev = CONFIG.events[key], l = this.listings[key];
    if (ev.type === 'legend') return ev.bounty;
    return ev.fee * (l.rivals + 1) + ev.bonus;
  },
  inviteEarned() { return this.stats.podiums >= TC().podiumsForInvite; },
};

// ---- rival strength: event tier baseline, nudged toward your gear ----
function rivalSetup(ev, ed) {
  const rods = Object.keys(CONFIG.rods);
  const base = Math.max(0, rods.indexOf(ev.rivalRod || 'oldRod'));
  const mine = Math.max(0, rods.indexOf(inv.rod));
  const above = Math.max(0, mine - base);
  const rodIdx = Math.min(rods.length - 1, Math.round(base + TC().gearNudge * above));
  const skill = (ev.rivalSkill ?? 1) * (1 + TC().skillPerRodTier * above);

  // where should a rival fish for THIS rule?
  const tables = venueTables();
  const bigWater = { deep: 1, pilings: 0.7, weeds: 0.6, shallows: 0.2 };
  const zoneScore = (zone) => {
    if (ed.rule === 'species') {
      const best = Math.max(...Object.values(tables).map((t) => t[ed.species] || 0)) || 1;
      return 2 * ((tables[zone]?.[ed.species] || 0) / best);
    }
    if (ed.rule === 'legend') return zone === CONFIG.legends[ed.legend].zone ? 1.5 : 0;
    if (ed.rule === 'variety') return Object.keys(tables[zone] || {}).length / 8;
    return bigWater[zone] ?? 0.5;  // biggest / bag5: big-fish water
  };
  return { skill, rod: rods[rodIdx], zoneScore };
}

// ---- an active tournament / hunt ----
export class Tournament {
  constructor(key) {
    this.key = key;
    this.ev = CONFIG.events[key];
    this.ed = { ...career.listings[key] };
    this.isLegend = this.ev.type === 'legend';
    this.pool = career.pool(key);
    this.phase = 'countdown';           // countdown | live | overtime | done
    this.timer = TC().countdown;
    this.mine = [];
    this.ticker = [];
    this.events = [];                   // alerts for the scene: start | lead | final | sighting | timeup
    this.leader = null;
    this.warned = false;
    this.sighting = null;
    this.sightTimer = 5;
    this.legendWinner = null;           // 'you' | a rival
    const setup = rivalSetup(this.ev, this.ed);
    this.rivalRod = setup.rod;
    this.rivalSkill = setup.skill;
    this.rivals = new Rivals(this.ed.rivals, {
      ...setup,
      legendKey: this.ed.legend,
      spotBonus: (p) => (this.isLegend && this.nearSighting(p) ? 2 : 0),
      legendChance: (r, p, hot, zone) => (this.isLegend && this.live && !this.legendWinner
        ? legendChance(this.ed.legend, { zone, bait: r.def.bait, hot, near: this.nearSighting(p), rodKey: setup.rod }) * TC().legendRivalMult
        : 0),
    });
    inv.money -= this.ev.fee;
    inv.save();
    career.stats.entered++;
    career.save();
  }

  get live() { return this.phase === 'live' || this.phase === 'overtime'; }

  nearSighting(p) {
    const L = CONFIG.legends[this.ed.legend];
    return !!(this.sighting && L && Math.hypot(p.x - this.sighting.x, p.y - this.sighting.y) < L.sightingRadius);
  }

  // the player's per-bite legend odds right now
  myLegendChance(zone, hot, p) {
    if (!this.isLegend || !this.live || this.legendWinner) return 0;
    return legendChance(this.ed.legend, { zone, bait: inv.current, hot, near: this.nearSighting(p), rodKey: inv.rod });
  }

  addMine(c) {
    if (!this.live) return;
    this.mine.push(c);
    if (this.isLegend && c.key === this.ed.legend && !this.legendWinner) this.legendWinner = 'you';
  }

  rivalCatch(r, c, lost) {
    if (!this.isLegend || c.key !== this.ed.legend || this.legendWinner || !this.live) return;
    if (lost) { this.headline(`${r.name} hooked ${c.def.name}... and lost him!`); return; }
    this.legendWinner = r;
    this.headline(`${r.name} LANDED ${c.def.name.toUpperCase()}! (${c.weight.toFixed(1)} lb)`);
  }

  board() {
    const rows = [{ id: 'you', name: 'You', score: scoreOf(this.mine, this.ed), you: true, color: CONFIG.colors.playerShirt }];
    for (const r of this.rivals.list) rows.push({ id: r.id, name: r.name, score: scoreOf(r.catches, this.ed), color: r.def.shirt });
    return rows.sort((a, b) => b.score - a.score || (a.you ? -1 : 1));
  }

  headline(text) {
    this.ticker.unshift({ text, t: 4.5 });
    this.ticker = this.ticker.slice(0, 2);
  }

  update(dt, playerBusy) {
    for (const tk of this.ticker) tk.t -= dt;
    this.ticker = this.ticker.filter((tk) => tk.t > 0);
    if (this.phase === 'countdown') {
      this.timer -= dt;
      if (this.timer <= 0) { this.phase = 'live'; this.timer = this.ev.duration; this.events.push('start'); }
      return;
    }
    if (this.phase === 'done') return;

    if (this.isLegend) {
      // the hunt ends the moment someone lands the legend (you get to see your catch card first)
      if (this.legendWinner) {
        if (this.legendWinner !== 'you' || !playerBusy) { this.phase = 'done'; this.events.push('timeup'); }
        return;
      }
      this.sightTimer -= dt;
      if (this.sightTimer <= 0 && this.phase === 'live') {
        this.sightTimer = TC().sightingEvery * (0.8 + Math.random() * 0.4);
        const zt = CONFIG.spotTypes[CONFIG.legends[this.ed.legend].zone];
        const p = randomWaterPoint(zt?.depthMin ?? 0.6, zt?.depthMax ?? 1);
        this.sighting = { x: p.x, y: p.y, t: 0 };
        this.events.push('sighting');
      }
      if (this.sighting) this.sighting.t += dt;
    } else if (this.phase === 'live') {
      const top = this.board()[0];
      if (top.score > 0 && this.leader !== top.id) {
        if (this.leader) this.events.push('lead');
        this.leader = top.id;
      }
    }

    if (this.phase === 'live') {
      const before = this.timer;
      this.timer -= dt;
      if (!this.warned && before > TC().finalMinute && this.timer <= TC().finalMinute) { this.warned = true; this.events.push('final'); }
      if (this.timer <= 0) {
        this.timer = 0;
        if (playerBusy) { this.phase = 'overtime'; return; }
        this.phase = 'done'; this.events.push('timeup');
      }
    } else if (this.phase === 'overtime' && !playerBusy) {
      this.phase = 'done'; this.events.push('timeup');
    }
  }

  // Final standings + payout.
  finish() {
    if (this.isLegend) {
      const won = this.legendWinner === 'you';
      const prize = won ? this.ev.bounty : 0;
      inv.money += prize;
      inv.save();
      if (won) career.stats.legends++;
      career.save();
      career.refresh(this.key);
      const holder = won ? this.mine : this.legendWinner?.catches || [];
      return { legend: true, won, prize, winner: won ? 'You' : this.legendWinner?.name || null, fish: holder.find((c) => c.key === this.ed.legend) || null };
    }
    const rows = this.board();
    const shares = [TC().payout.first, TC().payout.second, TC().payout.third];
    rows.forEach((r, i) => { r.prize = i < 3 && r.score > 0 ? Math.round(this.pool * shares[i]) : 0; });
    const place = rows.findIndex((r) => r.you) + 1;
    const me = rows[place - 1];
    inv.money += me.prize;
    let sponsor = null;
    if (this.ed.sponsor) {
      const met = sponsorMet(this.ed.sponsor, this.mine, place, me.score);
      sponsor = { ...this.ed.sponsor, met };
      if (met) inv.money += this.ed.sponsor.bonus;
    }
    inv.save();
    if (place <= 3 && me.score > 0) career.stats.podiums++;
    if (place === 1 && me.score > 0) career.stats.wins++;
    career.save();
    career.refresh(this.key);
    return { rows, place, prize: me.prize, score: me.score, sponsor };
  }
}
