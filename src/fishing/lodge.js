// Grandpa's Lodge: the cooler, room restoration (cash + fish bundles) and the request board.
// State lives on inv.lodge / inv.cooler so it saves with everything else.
import { CONFIG } from '../config.js';
import { inv } from './inventory.js';
import { fishValue } from './loot.js';

const L = () => CONFIG.lodge;
const rand = (a, b) => a + Math.random() * (b - a);
const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];

export function freshLodge() {
  const rooms = {};
  for (const k of Object.keys(CONFIG.lodge.rooms)) rooms[k] = { level: 0, style: null };
  return { rooms, board: [], seenLetter: false, coolerLevel: 0, gear: {}, guests: [], guestWait: 0, tanks: {} };
}

export function ensureLodge() {
  if (!inv.lodge || typeof inv.lodge !== 'object') inv.lodge = freshLodge();
  const base = freshLodge();
  for (const k of Object.keys(base.rooms)) if (!inv.lodge.rooms?.[k]) { inv.lodge.rooms = inv.lodge.rooms || {}; inv.lodge.rooms[k] = base.rooms[k]; }
  if (!Array.isArray(inv.lodge.board)) inv.lodge.board = [];
  if (!Array.isArray(inv.cooler)) inv.cooler = [];
  if (!inv.lodge.gear) inv.lodge.gear = {};
  if (!inv.lodge.tanks) inv.lodge.tanks = {};
  if (!Array.isArray(inv.lodge.guests)) inv.lodge.guests = [];
  if (typeof inv.lodge.guestWait !== 'number') inv.lodge.guestWait = 0;
}

// ---------- cooler ----------
export function coolerCap() {
  const lv = inv.lodge?.coolerLevel || 0;
  return (lv > 0 ? L().coolers[lv - 1].slots : L().coolerSlots) + perk('cooler');
}
export const coolerFull = () => inv.cooler.length >= coolerCap();

export function keepFish(info) {
  if (coolerFull()) return false;
  inv.cooler.push({ key: info.key, weight: +info.weight.toFixed(2), length: +info.length.toFixed(1), value: info.value });
  inv.save();
  return true;
}

export function sellFromCooler(i) {
  const f = inv.cooler[i];
  if (!f) return 0;
  inv.cooler.splice(i, 1);
  inv.money += f.value;
  inv.save();
  return f.value;
}

// ---------- bundles ----------
const groupOf = (item) => (item.group ? L().groups[item.group] : null);
const fits = (item, f) => (item.key ? f.key === item.key : groupOf(item)?.keys.includes(f.key)) && f.weight >= (item.min || 0);

export function itemLabel(item) {
  const name = item.key ? (CONFIG.species[item.key]?.name || item.key) : groupOf(item)?.name || item.group;
  return `${item.n}× ${name}${item.min ? ` over ${item.min} lb` : ''}`;
}

// Which cooler fish would fill this bundle? Specific species first, then groups; cheapest fish used first.
export function matchBundle(bundle) {
  const used = new Set();
  const order = [...bundle.map((it, i) => ({ it, i }))].sort((a, b) => (a.it.key ? 0 : 1) - (b.it.key ? 0 : 1));
  const progress = new Array(bundle.length);
  for (const { it, i } of order) {
    const cands = inv.cooler.map((f, idx) => ({ f, idx })).filter(({ f, idx }) => !used.has(idx) && fits(it, f)).sort((a, b) => a.f.value - b.f.value);
    const take = cands.slice(0, it.n);
    take.forEach(({ idx }) => used.add(idx));
    progress[i] = { item: it, have: take.length, need: it.n, label: itemLabel(it) };
  }
  return { ok: progress.every((p) => p.have >= p.need), picks: [...used], progress };
}

function removeFish(idxs) {
  for (const i of [...idxs].sort((a, b) => b - a)) inv.cooler.splice(i, 1);
}

// ---------- rooms ----------
export const roomDef = (k) => L().rooms[k];
export const roomState = (k) => inv.lodge.rooms[k];
export function nextLevel(k) {
  const def = roomDef(k);
  if (def.soon || !def.levels) return null;
  return def.levels[roomState(k).level] || null;
}
export const shopLevel = () => inv.lodge?.rooms?.tackle?.level || 0;

export function blockedBy(k) {
  const req = roomDef(k).requires || {};
  for (const [rk, lv] of Object.entries(req)) if ((roomState(rk)?.level || 0) < lv) return rk;
  return null;
}

export function canRestore(k) {
  const lv = nextLevel(k);
  if (!lv || blockedBy(k)) return { ok: false, lv, blocked: blockedBy(k), match: lv ? matchBundle(lv.bundle) : null };
  const m = matchBundle(lv.bundle);
  return { ok: m.ok && inv.money >= lv.cost, cash: inv.money >= lv.cost, match: m, lv };
}

export function restore(k) {
  const c = canRestore(k);
  if (!c.ok) return false;
  inv.money -= c.lv.cost;
  removeFish(c.match.picks);
  roomState(k).level++;
  inv.save();
  return true;
}

export function setStyle(k, i) { roomState(k).style = i; inv.save(); }
export function roomStyle(k) {
  const def = roomDef(k), st = roomState(k);
  if (!def.styles || st.level === 0) return null;
  return def.styles[st.style ?? 0];
}

// ---------- request board ----------
function accessibleSpecies() {
  const venues = Object.entries(CONFIG.venues).filter(([k, v]) => !v.locked && (k === 'home' || inv.licenses[k]));
  const w = {};
  for (const [, v] of venues) {
    const tables = CONFIG[v.tables] || {};
    for (const zone of Object.values(tables)) for (const [k, n] of Object.entries(zone)) {
      const d = CONFIG.species[k];
      if (!d || d.rarity === 'junk' || d.rarity === 'legendary') continue;
      w[k] = (w[k] || 0) + n;
    }
  }
  return w;
}

const refWeight = (d, min) => Math.max(min || 0, (d.minWeight + d.maxWeight) / 2);

// opts: { likes: {group|keys|rarity}, big, count, rewardMult, minFrac }  (used by guests)
export function makeOrder(avoid = [], avoidWho = [], opts = {}) {
  const B = { ...L().board, ...(opts.rewardMult ? { rewardMult: opts.rewardMult } : {}), ...(opts.minFrac ? { minFrac: opts.minFrac } : {}), ...(opts.big ? { minChance: 1 } : {}) };
  const pool = accessibleSpecies();
  const lk = opts.likes || {};
  if (lk.keys) for (const k of Object.keys(pool)) if (!lk.keys.includes(k)) delete pool[k];
  if (lk.rarity) for (const k of Object.keys(pool)) if (!lk.rarity.includes(CONFIG.species[k].rarity)) delete pool[k];
  const keys = Object.keys(pool).filter((k) => !avoid.includes(k));
  if (!keys.length) return opts.likes ? makeOrder(avoid, avoidWho, { ...opts, likes: null }) : null;
  let item, valueEach;
  let groups = Object.entries(L().groups).filter(([, g]) => g.keys.some((k) => pool[k]));
  if (lk.group) groups = groups.filter(([gk]) => gk === lk.group);
  else groups = groups.filter(([gk]) => !avoid.includes(`g:${gk}`));
  if ((lk.group || Math.random() < 0.25) && groups.length) {
    const [gk, g] = pick(groups);
    const members = g.keys.filter((k) => pool[k]);
    const n = opts.count || Math.floor(rand(2, B.maxCount + 1));
    valueEach = members.reduce((s, k) => s + fishValue(CONFIG.species[k], refWeight(CONFIG.species[k])), 0) / members.length;
    item = { group: gk, n };
  } else {
    let r = Math.random() * keys.reduce((s, k) => s + pool[k], 0), key = keys[0];
    for (const k of keys) { r -= pool[k]; if (r <= 0) { key = k; break; } }
    const d = CONFIG.species[key];
    const maxN = d.rarity === 'common' ? B.maxCount : d.rarity === 'uncommon' ? 2 : 1;
    const n = Math.floor(rand(1, maxN + 1));
    const min = Math.random() < B.minChance ? Math.round((d.minWeight + (d.maxWeight - d.minWeight) * B.minFrac) * 2) / 2 || undefined : undefined;
    item = { key, n, ...(min ? { min } : {}) };
    valueEach = fishValue(d, refWeight(d, min));
  }
  const reward = Math.round(valueEach * item.n * B.rewardMult + B.rewardBonus);
  if (opts.who) return { who: opts.who, items: [item], reward };
  const people = L().requesters.filter((p) => !avoidWho.includes(p));
  return { who: pick(people.length ? people : L().requesters), items: [item], reward };
}

export const boardSlots = () => L().board.slots + perk('boardSlots');

export function fillBoard() {
  const board = inv.lodge.board, slots = boardSlots();
  while (board.length < slots) board.push({ wait: 0 });
  board.length = slots;
  for (let i = 0; i < board.length; i++) {
    if (!board[i].order && board[i].wait <= 0) {
      const avoid = board.filter((s) => s.order).map((s) => s.order.items[0].key || `g:${s.order.items[0].group}`);
      const o = makeOrder(avoid, board.filter((s) => s.order).map((s) => s.order.who));
      if (o) board[i] = { order: o };
    }
  }
}

let saveTimer = 0;
export function tickBoard(dt) {
  let changed = false;
  for (const s of inv.lodge.board) if (!s.order && s.wait > 0) { s.wait -= dt; if (s.wait <= 0) changed = true; }
  if (changed) { fillBoard(); inv.save(); }
  saveTimer += dt;
  if (saveTimer > 10) { saveTimer = 0; inv.save(); }
}

export function canFill(i) {
  const s = inv.lodge.board[i];
  if (!s?.order) return { ok: false };
  const m = matchBundle(s.order.items);
  return { ok: m.ok, match: m };
}

export function fillOrder(i) {
  const c = canFill(i);
  if (!c.ok) return 0;
  const s = inv.lodge.board[i];
  removeFish(c.match.picks);
  inv.money += s.order.reward;
  const reward = s.order.reward;
  inv.lodge.board[i] = { wait: L().board.refresh };
  inv.save();
  return reward;
}

// Is this fish wanted somewhere? (shown on the catch card)
export function wantedFor(info) {
  if (!info || info.junk || info.rarity === 'legendary') return null;
  const f = { key: info.key, weight: info.weight };
  const guest = (inv.lodge.guests || []).find((g) => g.order && g.order.items.some((it) => fits(it, f)));
  if (guest) return `${guestInfo(guest).name} wants this!`;
  if (inv.lodge.board.some((s) => s.order && s.order.items.some((it) => fits(it, f)))) return 'Wanted on the request board';
  for (const k of Object.keys(L().rooms)) {
    const lv = nextLevel(k);
    if (lv && !blockedBy(k) && lv.bundle.some((it) => fits(it, f))) return `Wanted for the ${roomDef(k).name}`;
  }
  if (aquariumOpen()) for (const [tk, d] of Object.entries(L().tanks)) if (d.keys.includes(f.key) && !tankStock(tk)[f.key]) return `Needed for the ${d.name}`;
  return null;
}

// The next thing to aim for (shown under the money): the cheapest room you can work on now
export function goalText() {
  let best = null;
  for (const k of Object.keys(L().rooms)) {
    const lv = nextLevel(k);
    if (!lv || blockedBy(k)) continue;
    if (!best || lv.cost < best.lv.cost) best = { k, lv };
  }
  if (!best) return null;
  const m = matchBundle(best.lv.bundle);
  const have = m.progress.reduce((s, p) => s + Math.min(p.have, p.need), 0), need = m.progress.reduce((s, p) => s + p.need, 0);
  const verb = roomState(best.k).level === 0 ? 'Restore' : 'Upgrade';
  return `Goal: ${verb} the ${roomDef(best.k).name} · fish ${have}/${need} · $${Math.min(inv.money, best.lv.cost)}/${best.lv.cost}`;
}

// ---------- boat ----------
export const ownsBoat = () => (inv.lodge?.rooms?.boathouse?.level || 0) > 0;
export const hasGear = (k) => !!inv.lodge?.gear?.[k];
export function buyGear(k) {
  const g = L().boatGear[k];
  if (!g || hasGear(k) || !ownsBoat() || inv.money < g.price) return false;
  inv.money -= g.price; inv.lodge.gear[k] = true; inv.save();
  return true;
}

// ---------- guests ----------
export function cabinCount() {
  const def = roomDef('cafe');
  return def.cabins ? def.cabins[roomState('cafe').level] || 0 : 0;
}

function newGuestOrder(g) {
  const G = L().guests, r = G.roster[g.r];
  const avoid = inv.lodge.guests.filter((o) => o !== g && o.order).map((o) => o.order.items[0].key).filter(Boolean);
  const o = makeOrder(avoid, [], { likes: r.likes, big: r.big, count: r.count, rewardMult: G.rewardMult, minFrac: G.minFrac, who: r.name });
  if (o) o.tip = Math.round(rand(G.tip[0], G.tip[1]) * (1 + perk('tip')));
  return o;
}

export function tickGuests(dt) {
  const G = L().guests, list = inv.lodge.guests, cabins = cabinCount();
  let changed = false;
  for (const g of list) g.left -= dt;
  const before = list.length;
  inv.lodge.guests = list.filter((g) => g.left > 0);
  if (inv.lodge.guests.length !== before) changed = true;
  if (inv.lodge.guests.length < cabins) {
    inv.lodge.guestWait -= dt;
    if (inv.lodge.guestWait <= 0) {
      const taken = inv.lodge.guests.map((g) => g.r);
      const free = G.roster.map((_, i) => i).filter((i) => !taken.includes(i));
      if (free.length) {
        const g = { r: free[Math.floor(Math.random() * free.length)], left: G.stay, filled: 0, order: null };
        g.order = newGuestOrder(g);
        inv.lodge.guests.push(g);
        changed = true;
      }
      inv.lodge.guestWait = G.arriveEvery;
    }
  }
  if (changed) inv.save();
  return changed;
}

export const guestInfo = (g) => L().guests.roster[g.r];

export function canFillGuest(i) {
  const g = inv.lodge.guests[i];
  if (!g?.order) return { ok: false };
  const m = matchBundle(g.order.items);
  return { ok: m.ok, match: m };
}

export function fillGuest(i) {
  const c = canFillGuest(i);
  if (!c.ok) return 0;
  const g = inv.lodge.guests[i];
  removeFish(c.match.picks);
  const pay = g.order.reward + (g.order.tip || 0);
  inv.money += pay;
  g.filled++;
  if (g.filled >= L().guests.requestsPerStay) { g.order = null; g.left = Math.min(g.left, 12); }   // happy: checks out soon
  else g.order = newGuestOrder(g);
  inv.save();
  return pay;
}

// ---------- aquarium + trophy wall ----------
export const aquariumOpen = () => (inv.lodge?.rooms?.aquarium?.level || 0) > 0;
export const tankDefs = () => L().tanks;
export const tankStock = (tk) => (inv.lodge.tanks[tk] = inv.lodge.tanks[tk] || {});
export const tankFull = (tk) => L().tanks[tk].keys.every((k) => tankStock(tk)[k]);

// Perks from full tanks (only while the aquarium is open)
export function perk(type) {
  if (!inv.lodge?.tanks || !aquariumOpen()) return 0;
  let n = 0;
  for (const [tk, d] of Object.entries(L().tanks)) if (d.perk.type === type && tankFull(tk)) n += d.perk.amount;
  return n;
}

// the heaviest fish of this species in the cooler (index) or -1
export function bestInCooler(key) {
  let bi = -1;
  inv.cooler.forEach((f, i) => { if (f.key === key && (bi < 0 || f.weight > inv.cooler[bi].weight)) bi = i; });
  return bi;
}

export function stockTank(tk, key) {
  const i = bestInCooler(key);
  if (i < 0 || tankStock(tk)[key]) return false;
  const f = inv.cooler.splice(i, 1)[0];
  const wasFull = tankFull(tk);
  tankStock(tk)[key] = f.weight;
  inv.save();
  return { weight: f.weight, completed: !wasFull && tankFull(tk) };
}

// species currently swimming in the aquarium (for the art)
export function aquariumFish() {
  const out = [];
  for (const tk of Object.keys(L().tanks)) for (const k of Object.keys(tankStock(tk))) out.push(k);
  return out;
}
