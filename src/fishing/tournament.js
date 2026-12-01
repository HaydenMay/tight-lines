// Tournaments: newspaper listings, sign-up + countdown, scoring by rule,
// live leaderboard, results and top-3 payout. Career stats are saved.
import { CONFIG } from '../config.js';
import { storage } from '../core/storage.js';
import { randInt } from './lake.js';
import { inv } from './inventory.js';
import { Rivals } from './rivals.js';

const TC = () => CONFIG.tournament;

// ---- scoring ----
export function scoreOf(catches, ed) {
  const fish = catches.filter((c) => !c.junk && (ed.rule !== 'species' || c.key === ed.species));
  if (ed.rule === 'count') return fish.length;
  if (ed.rule === 'biggest') return fish.reduce((m, c) => Math.max(m, c.weight), 0);
  const w = fish.map((c) => c.weight).sort((a, b) => b - a);
  if (ed.rule === 'bag5') return w.slice(0, 5).reduce((a, b) => a + b, 0);
  return w.reduce((a, b) => a + b, 0); // species: total weight of that species
}

export function counts(c, ed) {
  return !c.junk && (ed.rule !== 'species' || c.key === ed.species);
}

export const fmtScore = (v, ed) => (ed.rule === 'count' ? `${v}` : `${v.toFixed(2)} lb`);

export function ruleText(ed) {
  const r = CONFIG.ruleDefs[ed.rule];
  const sp = ed.species ? CONFIG.species[ed.species].name : '';
  return { name: r.name + (ed.rule === 'species' ? `: ${sp}` : ''), desc: ed.rule === 'species' ? 'Total weight wins' : r.desc.replace('{species}', sp) };
}

// ---- newspaper editions (what's listed right now) ----
function makeEdition(key) {
  const ev = CONFIG.events[key];
  const rule = ev.rule === 'rotate' ? ev.rules[randInt(0, ev.rules.length - 1)] : ev.rule;
  const pool = CONFIG.speciesHuntPool;
  return {
    key,
    rule,
    species: rule === 'species' ? pool[randInt(0, pool.length - 1)] : null,
    rivals: randInt(ev.rivalsMin, ev.rivalsMax),
    edition: (storage.get('editionNo', 0) || 0) + 1,
  };
}

export const career = {
  stats: { entered: 0, wins: 0, podiums: 0, best: 0 },
  listings: {},

  load() {
    this.stats = { entered: 0, wins: 0, podiums: 0, best: 0, ...storage.get('career', {}) };
    this.listings = storage.get('listings', {});
    for (const k of Object.keys(CONFIG.events)) {
      const l = this.listings[k];
      if (!l || !CONFIG.ruleDefs[l.rule]) this.listings[k] = makeEdition(k);
    }
    this.save();
  },
  save() { storage.set('career', this.stats); storage.set('listings', this.listings); },
  refresh(key) {
    storage.set('editionNo', (storage.get('editionNo', 0) || 0) + 1);
    this.listings[key] = makeEdition(key);
    this.save();
  },
  pool(key) {
    const ev = CONFIG.events[key], l = this.listings[key];
    return ev.fee * (l.rivals + 1) + ev.bonus;
  },
  inviteEarned() { return this.stats.podiums >= TC().podiumsForInvite; },
};

// ---- an active tournament ----
export class Tournament {
  constructor(key) {
    this.key = key;
    this.ev = CONFIG.events[key];
    this.ed = { ...career.listings[key] };
    this.pool = career.pool(key);
    this.phase = 'countdown';           // countdown | live | overtime | done
    this.timer = TC().countdown;
    this.rivals = new Rivals(this.ed.rivals);
    this.mine = [];
    this.ticker = [];                   // recent headlines
    inv.money -= this.ev.fee;
    inv.save();
    career.stats.entered++;
    career.save();
  }

  get live() { return this.phase === 'live'; }

  addMine(c) { if (this.live || this.phase === 'overtime') this.mine.push(c); }

  board() {
    const rows = [{ id: 'you', name: 'You', score: scoreOf(this.mine, this.ed), you: true, color: CONFIG.colors.playerShirt }];
    for (const r of this.rivals.list) rows.push({ id: r.id, name: r.name, score: scoreOf(r.catches, this.ed), color: r.def.shirt });
    return rows.sort((a, b) => b.score - a.score || (a.you ? -1 : 1));
  }

  headline(text) {
    this.ticker.unshift({ text, t: 4 });
    this.ticker = this.ticker.slice(0, 2);
  }

  // Returns 'start' | 'timeup' | null
  update(dt, playerBusy) {
    for (const tk of this.ticker) tk.t -= dt;
    this.ticker = this.ticker.filter((tk) => tk.t > 0);
    if (this.phase === 'countdown') {
      this.timer -= dt;
      if (this.timer <= 0) { this.phase = 'live'; this.timer = this.ev.duration; return 'start'; }
    } else if (this.phase === 'live') {
      this.timer -= dt;
      if (this.timer <= 0) {
        this.timer = 0;
        if (playerBusy) { this.phase = 'overtime'; return null; }
        this.phase = 'done';
        return 'timeup';
      }
    } else if (this.phase === 'overtime' && !playerBusy) {
      this.phase = 'done';
      return 'timeup';
    }
    return null;
  }

  // Final standings + payout. Ties keep you ahead (home-pond advantage).
  finish() {
    const rows = this.board();
    const shares = [TC().payout.first, TC().payout.second, TC().payout.third];
    rows.forEach((r, i) => { r.prize = i < 3 && r.score > 0 ? Math.round(this.pool * shares[i]) : 0; });
    const place = rows.findIndex((r) => r.you) + 1;
    const me = rows[place - 1];
    inv.money += me.prize;
    inv.save();
    if (place <= 3 && me.score > 0) career.stats.podiums++;
    if (place === 1 && me.score > 0) career.stats.wins++;
    career.save();
    career.refresh(this.key);
    return { rows, place, prize: me.prize, score: me.score };
  }
}
