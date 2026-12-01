// Money, tackle box (bait), rods, and the journal — all saved between sessions.
import { CONFIG } from '../config.js';
import { storage } from '../core/storage.js';

export const inv = {
  money: 0,
  bait: {},          // baitKey -> count (lures: 1 = owned)
  current: 'worms',  // selected bait
  rod: 'oldRod',
  rodsOwned: ['oldRod'],
  journal: {},       // speciesKey -> { count, best, longest }
  trophies: {},      // speciesKey -> mounted weight (legendaries)
  licenses: {},      // venueKey -> true
  cooler: [],        // kept fish: { key, weight, length, value }
  lodge: null,       // { rooms, board, seenLetter, coolerLevel } (see lodge.js)

  load() {
    this.money = storage.get('money', 0);
    this.bait = storage.get('bait', {});
    this.current = storage.get('currentBait', 'worms');
    this.rod = storage.get('rod', 'oldRod');
    this.rodsOwned = storage.get('rodsOwned', ['oldRod']);
    this.journal = storage.get('journal', {});
    this.trophies = storage.get('trophies', {});
    this.licenses = storage.get('licenses', {});
    this.cooler = storage.get('cooler', []);
    this.lodge = storage.get('lodge', null);
    if (!CONFIG.baits[this.current] || !this.has(this.current)) this.current = 'worms';
    if (!CONFIG.rods[this.rod]) this.rod = 'oldRod';
  },

  save() {
    storage.set('money', this.money);
    storage.set('bait', this.bait);
    storage.set('currentBait', this.current);
    storage.set('rod', this.rod);
    storage.set('rodsOwned', this.rodsOwned);
    storage.set('journal', this.journal);
    storage.set('trophies', this.trophies);
    storage.set('licenses', this.licenses);
    storage.set('cooler', this.cooler);
    storage.set('lodge', this.lodge);
  },

  baitDef(k = this.current) { return CONFIG.baits[k]; },
  rodDef(k = this.rod) { return CONFIG.rods[k]; },

  count(k) {
    const b = CONFIG.baits[k];
    if (!b) return 0;
    if (b.infinite) return Infinity;
    if (b.lure) return this.bait[k] ? Infinity : 0;
    return this.bait[k] || 0;
  },
  has(k) { return this.count(k) > 0; },
  owned() { return Object.keys(CONFIG.baits).filter((k) => this.has(k)); },

  cycleBait() {
    const list = this.owned();
    this.current = list[(list.indexOf(this.current) + 1) % list.length];
    this.save();
  },

  // Bait is used up when a fish is hooked (worms and lures never run out).
  consumeBait() {
    const b = this.baitDef();
    if (b.infinite || b.lure) return;
    this.bait[this.current] = Math.max(0, (this.bait[this.current] || 0) - 1);
    if (!this.bait[this.current]) this.current = 'worms';
    this.save();
  },

  addBait(k, n = 1) {
    const b = CONFIG.baits[k];
    this.bait[k] = b.lure ? 1 : (this.bait[k] || 0) + n;
    this.save();
  },

  // Backup save code: everything in one copyable string.
  exportCode() {
    const data = { v: 1, money: this.money, bait: this.bait, current: this.current, rod: this.rod, rodsOwned: this.rodsOwned, journal: this.journal, trophies: this.trophies, licenses: this.licenses, cooler: this.cooler, lodge: this.lodge };
    return 'TL1:' + btoa(unescape(encodeURIComponent(JSON.stringify(data))));
  },

  importCode(code) {
    try {
      const raw = String(code || '').trim();
      if (!raw.startsWith('TL1:')) return false;
      const d = JSON.parse(decodeURIComponent(escape(atob(raw.slice(4)))));
      if (typeof d.money !== 'number' || typeof d.journal !== 'object') return false;
      this.money = d.money;
      this.bait = d.bait || {};
      this.current = d.current || 'worms';
      this.rod = d.rod || 'oldRod';
      this.rodsOwned = Array.isArray(d.rodsOwned) ? d.rodsOwned : ['oldRod'];
      this.journal = d.journal || {};
      this.trophies = d.trophies || {};
      this.licenses = d.licenses || {};
      this.cooler = Array.isArray(d.cooler) ? d.cooler : [];
      this.lodge = d.lodge || null;
      if (!CONFIG.baits[this.current] || !this.has(this.current)) this.current = 'worms';
      if (!CONFIG.rods[this.rod]) this.rod = 'oldRod';
      this.save();
      return true;
    } catch { return false; }
  },

  mount(key, weight) {
    this.trophies[key] = Math.max(this.trophies[key] || 0, weight);
    this.save();
  },

  record(key, weight, length) {
    const prev = this.journal[key];
    const isNew = !prev;
    const record = !!prev && weight > prev.best;
    this.journal[key] = {
      count: (prev?.count || 0) + 1,
      best: Math.max(prev?.best || 0, weight),
      longest: Math.max(prev?.longest || 0, length),
    };
    this.save();
    return { isNew, record, count: this.journal[key].count };
  },
};
