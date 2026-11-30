// ============================================================
//  THE LAKE — walk the shore, cast into fishing spots, see what bites.
//  explore -> casting -> waiting -> fight -> reveal   (+ shop, journal)
//  Spot + bait + rod shift the odds. Nothing is guaranteed.
// ============================================================
import { CONFIG } from '../config.js';
import { screen } from '../core/screen.js';
import { input } from '../core/input.js';
import { audio } from '../core/audio.js';
import { juice, ease } from '../core/juice.js';
import { text, button, hit, drawButton, roundRect } from '../core/ui.js';
import { WORLD, START, SHOP, lerp, clamp, rand, randInt, walkable, inWater, isFishableWater } from '../fishing/lake.js';
import { Spots } from '../fishing/spots.js';
import { rollCatch } from '../fishing/loot.js';
import { inv } from '../fishing/inventory.js';
import { Fight } from '../fishing/fight.js';
import {
  drawTerrain, drawWaterGlints, drawLilies, drawReeds, drawDocks, drawTrees, drawPlayer, drawMinimap,
  drawLine, drawBobber, drawFightBar, drawCatchCard, drawSpot, drawHiddenShadow, drawShop,
} from '../fishing/draw.js';

const T = () => CONFIG.tuning;
const B = () => CONFIG.tuning.bite;
const haptic = (ms) => { if (T().haptics >= 0.5) try { navigator.vibrate?.(ms); } catch { /* iOS */ } };

let state, t, spots, ripples, lure, cast, press, fight, reveal, reelTick, player, cam, ui, shopRows, scroll;

// ---- coordinate helpers (world <-> screen) ----
const toWorld = (p) => ({ x: p.x + cam.x - screen.width / 2, y: p.y + cam.y - screen.height / 2 });
const toScreen = (p) => ({ x: p.x - cam.x + screen.width / 2, y: p.y - cam.y + screen.height / 2 });
const fx = {
  burst: (p, o) => { const s = toScreen(p); juice.burst(s.x, s.y, o); },
  text: (p, str, col, size) => { const s = toScreen(p); juice.floatText(s.x, s.y, str, col, size); },
  screenText: (str, col, size = 34) => juice.floatText(screen.width / 2, screen.height * 0.42, str, col, size),
};

function rodTip(facing = player.facing) {
  const fx_ = Math.cos(facing), fy_ = Math.sin(facing);
  const hx = player.x + fx_ * 14 - fy_ * 10, hy = player.y + fy_ * 14 + fx_ * 10;
  return { x: hx + fx_ * 62, y: hy + fy_ * 62 };
}
function ripple(x, y, max = 60, life = 0.9) { ripples.push({ x, y, max, life, maxLife: life }); }
const nearShop = () => Math.hypot(player.x - SHOP.door.x, player.y - SHOP.door.y) < T().player.shopRange;
const known = (k) => !!inv.journal[k];
const baitLabel = () => {
  const n = inv.count(inv.current);
  return `${inv.baitDef().name}${n === Infinity ? '' : ` ×${n}`}`;
};

function backToExplore() { state = 'explore'; lure.inWater = false; lure.phase = 'idle'; lure.catch = null; }

// Fresh wait when the lure lands (or after a miss).
function resetWait(mult = 1) {
  lure.phase = 'waiting';
  lure.catch = null;
  lure.wait = rand(B().waitMin, B().waitMax) * inv.baitDef().waitMult * mult;
}

export const gameScene = {
  enter() {
    t = 0;
    inv.load();
    spots = new Spots();
    ripples = [];
    player = { x: START.x, y: START.y, facing: -Math.PI / 2, walking: false, target: null };
    cam = { x: player.x, y: player.y - 200 };
    lure = { x: 0, y: 0, inWater: false, dip: 0, lastTwitch: 0, phase: 'idle', spot: null, catch: null, wait: 0, emptyT: 0 };
    cast = null; press = null; fight = null; reveal = null; reelTick = 0;
    state = 'explore';
    layoutUI();
  },

  update(dt) {
    t += dt;
    layoutUI();

    spots.update(dt, lure.inWater ? lure.spot : null);
    for (let i = ripples.length - 1; i >= 0; i--) { ripples[i].life -= dt; if (ripples[i].life <= 0) ripples.splice(i, 1); }
    lure.dip = Math.max(0, lure.dip - dt * 2.5);
    if (lure.reactionTime > 0) lure.reactionTime -= dt;

    if (state === 'explore') updateExplore(dt);
    else if (state === 'casting') updateCasting(dt);
    else if (state === 'waiting') updateWaiting(dt);
    else if (state === 'fight') updateFight(dt);
    else if (state === 'reveal') updateReveal(dt);
    else if (state === 'shop') updateShop();
    else if (state === 'journal') updateJournal();

    // camera: follow you, lean toward the lure while fishing
    const { width: w, height: h } = screen;
    let focus = { x: player.x, y: player.y - 120 };
    if (lure.inWater) focus = { x: lerp(player.x, lure.x, 0.5), y: lerp(player.y, lure.y, 0.5) };
    else if (state === 'casting') focus = { x: lerp(player.x, cast.to.x, 0.5), y: lerp(player.y, cast.to.y, 0.5) };
    const k = Math.min(1, dt * T().player.cameraFollow);
    cam.x = clamp(lerp(cam.x, focus.x, k), w / 2, WORLD.w - w / 2);
    cam.y = clamp(lerp(cam.y, focus.y, k), h / 2, WORLD.h - h / 2);
  },

  draw(ctx) {
    const { width: w, height: h } = screen;
    const view = { x0: cam.x - w / 2, y0: cam.y - h / 2, x1: cam.x + w / 2, y1: cam.y + h / 2 };

    // ---------- world ----------
    ctx.save();
    ctx.translate(Math.round(w / 2 - cam.x), Math.round(h / 2 - cam.y));
    drawTerrain(ctx);
    drawWaterGlints(ctx, t);
    drawLilies(ctx);
    for (const s of spots.list) drawSpot(ctx, s, Math.hypot(s.x - player.x, s.y - player.y) < T().spots.labelRange);

    // something under the bobber...
    if (lure.inWater && lure.catch && (lure.phase === 'nibble' || lure.phase === 'bite')) {
      const size = lure.catch.junk ? 26 : Math.min(140, 22 + lure.catch.length * 1.7);
      drawHiddenShadow(ctx, lure.x, lure.y, size, lure.phase === 'bite' ? 1 : 0.6, t);
    }
    if (state === 'fight' && lure.catch) {
      const size = lure.catch.junk ? 26 : Math.min(140, 22 + lure.catch.length * 1.7);
      drawHiddenShadow(ctx, lure.x, lure.y, size, 1, t * 3);
    }
    for (const r of ripples) {
      const k = 1 - r.life / r.maxLife;
      ctx.globalAlpha = (1 - k) * 0.6;
      ctx.strokeStyle = CONFIG.colors.ripple;
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.ellipse(r.x, r.y, r.max * k, r.max * k * 0.6, 0, 0, Math.PI * 2); ctx.stroke();
    }
    ctx.globalAlpha = 1;
    drawReeds(ctx, t);
    drawDocks(ctx);
    drawShop(ctx);

    const bend = state === 'fight' ? 0.6 + Math.sin(t * 25) * 0.15 : 0;
    const tip = drawPlayer(ctx, player, t, bend);

    if (state === 'casting') {
      const k = cast.t;
      const x = lerp(cast.from.x, cast.to.x, k), y = lerp(cast.from.y, cast.to.y, k);
      const lift = Math.sin(k * Math.PI) * T().cast.arcHeight;
      drawLine(ctx, tip, { x, y: y - lift }, 0);
      drawBobber(ctx, x, y, 0, lift);
    } else if (lure.inWater) {
      drawLine(ctx, tip, lure, state === 'fight' ? 0 : 24);
      drawBobber(ctx, lure.x, lure.y, lure.dip);
      // twitch feedback ring: green = good rhythm, red = too fast
      if (lure.reactionTime > 0 && state === 'waiting') {
        const f = lure.reactionTime / 0.5;
        ctx.globalAlpha = f;
        ctx.strokeStyle = lure.reaction === 'good' ? CONFIG.colors.good : lure.reaction === 'bad' ? CONFIG.colors.danger : CONFIG.colors.accent;
        ctx.lineWidth = 4;
        ctx.beginPath(); ctx.ellipse(lure.x, lure.y, 22 + (1 - f) * 26, (22 + (1 - f) * 26) * 0.6, 0, 0, Math.PI * 2); ctx.stroke();
        ctx.globalAlpha = 1;
      }
    }

    // cast guide
    const aim = state === 'explore' && press?.aiming ? landingPoint() : null;
    if (aim) {
      const inSpot = aim.valid && spots.find(aim.x, aim.y);
      ctx.setLineDash([10, 12]);
      ctx.strokeStyle = !aim.valid ? CONFIG.colors.danger : inSpot ? CONFIG.colors.good : CONFIG.colors.castGuide;
      ctx.globalAlpha = 0.85;
      ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(tip.x, tip.y);
      ctx.quadraticCurveTo((tip.x + aim.x) / 2, Math.min(tip.y, aim.y) - 100, aim.x, aim.y); ctx.stroke();
      ctx.setLineDash([]);
      ctx.beginPath(); ctx.ellipse(aim.x, aim.y, 22, 14, 0, 0, Math.PI * 2); ctx.stroke();
      ctx.globalAlpha = 1;
    }
    if (player.walking && player.target) {
      ctx.globalAlpha = 0.5 + 0.3 * Math.sin(t * 8);
      ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.ellipse(player.target.x, player.target.y, 16, 10, 0, 0, Math.PI * 2); ctx.stroke();
      ctx.globalAlpha = 1;
    }
    drawTrees(ctx, view, player);
    ctx.restore();

    // ---------- HUD ----------
    text(ctx, `$${inv.money}`, 28, 50, { size: 40, weight: 900, align: 'left', color: CONFIG.colors.accent, stroke: 6 });
    text(ctx, inv.rodDef().name, 28, 92, { size: 20, weight: 700, align: 'left', color: CONFIG.colors.textMuted, stroke: 4 });
    if (!['fight', 'reveal', 'shop', 'journal'].includes(state)) {
      const mw = T().player.minimapWidth;
      drawMinimap(ctx, w - mw - 16, 96, mw, player, lure, view, spots.list);
    }

    const hint = {
      explore: press?.aiming
        ? (!landingPoint()?.valid ? "Can't cast there" : spots.find(landingPoint().x, landingPoint().y) ? 'Release to cast into the spot' : 'Aim for the bubbles')
        : 'Tap to walk · drag back and release to cast',
      waiting: lure.phase === 'bite' ? 'TAP NOW!' : lure.phase === 'nibble' ? 'Wait for it...'
        : !lure.spot && lure.emptyT > B().emptyHintAfter ? 'Nothing biting here. Cast into the bubbles.'
        : 'Tap to twitch · wait for the bite',
      fight: 'HOLD to raise the green bar · keep the fish in it',
    }[state];
    if (hint) text(ctx, hint, w / 2, h - 60, { size: 24, weight: 800, stroke: 5, alpha: 0.95 });

    if (state === 'explore') {
      drawButton(ctx, ui.bait);
      drawButton(ctx, ui.journal);
      if (nearShop()) drawButton(ctx, ui.shop);
    }
    if (state === 'waiting') {
      drawButton(ctx, ui.reel);
      text(ctx, baitLabel(), w / 2, h - 225, { size: 22, weight: 800, stroke: 4, color: CONFIG.colors.textMuted });
    }
    if (state === 'fight' && fight) {
      drawFightBar(ctx, fight, w - 160, 250, t);
      text(ctx, '???', w - 120, 210, { size: 28, weight: 900, stroke: 5 });
    }
    if (state === 'reveal' && reveal) {
      drawCatchCard(ctx, reveal.info, w, h, reveal.appear.v);
      if (reveal.appear.v > 0.97) { drawButton(ctx, ui.sell); if (reveal.info.baitKey) drawButton(ctx, ui.useBait); }
    }
    if (state === 'shop') drawShopUI(ctx);
    if (state === 'journal') drawJournal(ctx);
  },
};

// ---------------- UI layout ----------------
function layoutUI() {
  const { width: w, height: h } = screen;
  ui = {
    bait: button(16, h - 200, 380, 76, `BAIT: ${baitLabel()}`, { fontSize: 26 }),
    journal: button(w - 16 - 270, h - 200, 270, 76, `JOURNAL ${Object.keys(inv.journal).length}/${Object.keys(CONFIG.species).length}`, { fontSize: 26 }),
    shop: button(w / 2 - 150, h - 300, 300, 80, 'ENTER SHOP', { fill: CONFIG.colors.shopRoof, stroke: CONFIG.colors.accent }),
    reel: button(w / 2 - 120, h - 200, 240, 80, 'REEL IN'),
    close: button(w - 60 - 120, 150, 120, 64, 'CLOSE', { fontSize: 24 }),
    copySave: button(60, h - 180, (w - 140) / 2, 72, 'COPY SAVE', { fontSize: 24 }),
    loadSave: button(80 + (w - 140) / 2, h - 180, (w - 140) / 2, 72, 'LOAD SAVE', { fontSize: 24 }),
  };
  const cy = h / 2 - 400;
  if (reveal?.info.baitKey) {
    ui.sell = button(w / 2 - 270, cy + 600, 260, 92, `SELL $${reveal.info.value}`, { fontSize: 32, stroke: CONFIG.colors.accent });
    ui.useBait = button(w / 2 + 10, cy + 600, 260, 92, 'USE AS BAIT', { fontSize: 30, stroke: CONFIG.colors.good });
  } else {
    ui.sell = button(w / 2 - 160, cy + 600, 320, 92, `SELL $${reveal?.info.value ?? 0}`, { fontSize: 32, stroke: CONFIG.colors.accent });
  }
}

// ---------------- states ----------------

function landingPoint() {
  if (!press) return null;
  const vx = press.sx - press.x, vy = press.sy - press.y;   // pull back = cast forward
  const len = Math.hypot(vx, vy);
  if (len < T().cast.minDrag) return null;
  const dir = Math.atan2(vy, vx);
  const dist = Math.min(T().cast.maxDistance, len * T().cast.powerScale);
  const from = rodTip(dir);
  const p = { x: from.x + Math.cos(dir) * dist, y: from.y + Math.sin(dir) * dist };
  return { ...p, dir, valid: isFishableWater(p.x, p.y) };
}

function updateExplore(dt) {
  // HUD buttons first
  if (input.tapped) {
    if (hit(ui.bait, input.tapped)) { input.consumeTap(); inv.cycleBait(); audio.play('click'); return; }
    if (hit(ui.journal, input.tapped)) { input.consumeTap(); state = 'journal'; audio.play('click'); return; }
    if (nearShop() && hit(ui.shop, input.tapped)) { input.consumeTap(); openShop(); return; }
  }
  if (input.tapped) press = { sx: input.tapped.x, sy: input.tapped.y, x: input.tapped.x, y: input.tapped.y, aiming: false };
  if (press && input.pointer.down) {
    press.x = input.pointer.x; press.y = input.pointer.y;
    if (!press.aiming && Math.hypot(press.x - press.sx, press.y - press.sy) >= T().cast.minDrag) { press.aiming = true; player.walking = false; }
    if (press.aiming) { const a = landingPoint(); if (a) player.facing = a.dir; }
  }
  if (press && input.released) {
    press.x = input.released.x; press.y = input.released.y;
    if (!press.aiming) {
      let target = toWorld(input.released);
      // tapping the hut walks you to its door
      if (target.x > SHOP.x && target.x < SHOP.x + SHOP.w && target.y > SHOP.y && target.y < SHOP.y + SHOP.h) target = { ...SHOP.door };
      player.target = target;
      player.walking = true;
    } else {
      const land = landingPoint();
      if (land?.valid) {
        player.facing = land.dir;
        cast = { from: rodTip(), to: { x: land.x, y: land.y }, t: 0 };
        state = 'casting';
        audio.play({ wave: 'noise', freq: 0, dur: 0.25, vol: 0.2 }, { pitch: 1.6 });
      } else if (land) {
        fx.text({ x: land.x, y: land.y - 20 }, "Can't cast there", CONFIG.colors.danger, 28);
        audio.play('miss', { volume: 0.5 });
      }
    }
    press = null;
  }

  if (player.walking && player.target) {
    const dx = player.target.x - player.x, dy = player.target.y - player.y;
    const d = Math.hypot(dx, dy);
    if (d < 6) { player.walking = false; return; }
    const step = Math.min(d, T().player.walkSpeed * dt);
    const nx = player.x + (dx / d) * step, ny = player.y + (dy / d) * step;
    player.facing = Math.atan2(dy, dx);
    if (walkable(nx, ny)) { player.x = nx; player.y = ny; }
    else if (walkable(nx, player.y)) player.x = nx;
    else if (walkable(player.x, ny)) player.y = ny;
    else player.walking = false;
  }
}

function updateCasting(dt) {
  cast.t = Math.min(1, cast.t + dt / T().cast.flightTime);
  if (cast.t >= 1) {
    lure.x = cast.to.x; lure.y = cast.to.y; lure.inWater = true; lure.lastTwitch = t; lure.dip = 0.6;
    lure.spot = spots.find(lure.x, lure.y);
    lure.emptyT = 0;
    resetWait();
    ripple(lure.x, lure.y, 70, 1);
    fx.burst(lure, { color: '#d8f3ff', count: 10, speed: 200, size: 4 });
    audio.play({ wave: 'sine', freq: 300, freqEnd: 90, dur: 0.18, vol: 0.45 });
    if (!lure.spot) fx.text({ x: lure.x, y: lure.y - 40 }, 'No fish here', CONFIG.colors.textMuted, 26);
    state = 'waiting';
  }
}

function updateWaiting(dt) {
  // ---- what's happening under the water ----
  if (lure.spot?.dying) lure.spot = null;
  if (lure.phase === 'waiting') {
    if (lure.spot) {
      lure.wait -= dt;
      if (lure.wait <= 0) {
        lure.catch = rollCatch(lure.spot.type, inv.current, inv.rod);
        lure.phase = 'nibble';
        lure.nibblesLeft = lure.catch.junk ? randInt(0, 1) : randInt(B().nibblesMin, B().nibblesMax);
        lure.timer = rand(B().nibbleGapMin, B().nibbleGapMax);
      }
    } else lure.emptyT += dt;
  } else if (lure.phase === 'nibble') {
    lure.timer -= dt;
    if (lure.timer <= 0) {
      if (lure.nibblesLeft > 0) {
        lure.nibblesLeft--;
        lure.timer = rand(B().nibbleGapMin, B().nibbleGapMax);
        lure.dip = 0.45; ripple(lure.x, lure.y, 30, 0.5);
        audio.play('blip', { volume: 0.5, pitch: 1.4 }); haptic(15);
      } else {
        lure.phase = 'bite';
        lure.timer = B().biteWindow;
        lure.biteAge = 0;
        lure.dip = 1; ripple(lure.x, lure.y, 90, 0.8);
        fx.burst(lure, { color: '#d8f3ff', count: 14, speed: 260, size: 5 });
        juice.shake(6); fx.text({ x: lure.x, y: lure.y - 40 }, '!', CONFIG.colors.accent, 64);
        audio.play('hit'); haptic(70);
      }
    }
  } else if (lure.phase === 'bite') {
    lure.timer -= dt; lure.biteAge += dt;
    lure.dip = 0.85 + Math.sin(t * 30) * 0.15;
    if (lure.timer <= 0) {
      fx.text({ x: lure.x, y: lure.y - 40 }, 'Missed it!', CONFIG.colors.danger, 34);
      audio.play('miss');
      resetWait(0.6);
    }
  }

  // ---- your input ----
  if (!input.tapped) return;
  if (hit(ui.reel, input.tapped)) { input.consumeTap(); audio.play('blip'); backToExplore(); return; }
  input.consumeTap();

  if (lure.phase === 'bite') {
    const perfect = lure.biteAge <= B().perfectWindow;
    inv.consumeBait();
    fight = new Fight(lure.catch, perfect, inv.rodDef());
    state = 'fight';
    juice.hitstop(0.07); juice.shake(10); juice.flash('#ffffff', 0.12);
    fx.text({ x: lure.x, y: lure.y - 50 }, perfect ? 'PERFECT HOOK!' : 'HOOKED!', perfect ? CONFIG.colors.good : CONFIG.colors.text, 40);
    audio.play('powerup'); haptic(40);
    return;
  }
  if (lure.phase === 'nibble') {
    fx.text({ x: lure.x, y: lure.y - 40 }, 'Too early!', CONFIG.colors.danger, 34);
    audio.play('miss');
    resetWait(0.7);
    return;
  }

  // twitch: no pull-in, it just makes things bite sooner
  const interval = t - lure.lastTwitch;
  lure.lastTwitch = t;
  const bonus = inv.baitDef().lure ? B().lureTwitchMult : 1;
  if (interval < B().spamBelow) { lure.wait += B().spamPenalty; lure.reaction = 'bad'; }
  else if (interval >= B().twitchMin && interval <= B().twitchMax) { lure.wait -= B().twitchCut * bonus; lure.reaction = 'good'; }
  else { lure.wait -= B().twitchCut * 0.3 * bonus; lure.reaction = 'meh'; }
  lure.reactionTime = 0.5;
  lure.dip = 0.3;
  ripple(lure.x, lure.y, 40, 0.6);
  audio.play('click', { volume: 0.5, pitch: lure.reaction === 'good' ? 0.9 : 0.6 });
}

function updateFight(dt) {
  const holding = input.pointer.down || input.keyDown('Space');
  fight.update(dt, holding);

  // the fish drags the lure around; it comes toward you as you win
  const base = fight.startPos || (fight.startPos = { x: lure.x, y: lure.y });
  const tip = rodTip();
  const pull = fight.progress * 0.55;
  const cx = lerp(base.x, tip.x, pull), cy = lerp(base.y, tip.y, pull);
  if (inWater(cx, cy)) fight.last = { x: cx, y: cy };
  const at = fight.last || base;
  lure.x = at.x + Math.sin(t * 13) * 10;
  lure.y = at.y + Math.cos(t * 9) * 6;
  player.facing = Math.atan2(lure.y - player.y, lure.x - player.x);
  if (Math.random() < dt * 4) ripple(lure.x + (Math.random() - 0.5) * 30, lure.y, 35, 0.5);
  if (Math.random() < dt * 2) fx.burst(lure, { color: '#d8f3ff', count: 4, speed: 160, size: 3 });
  if (holding) {
    reelTick -= dt;
    if (reelTick <= 0) { reelTick = 0.09; audio.play('click', { volume: 0.25, pitch: fight.inZone ? 1.1 : 0.7 }); }
  }

  if (fight.done === 'caught') landCatch();
  else if (fight.done === 'escaped') {
    fx.text({ x: lure.x, y: lure.y - 40 }, 'It got away...', CONFIG.colors.danger, 36);
    audio.play('lose'); haptic(30);
    fight = null;
    backToExplore();
  }
}

function landCatch() {
  const c = lure.catch, d = c.def;
  const rec = inv.record(c.key, c.weight, c.length);
  if (lure.spot) spots.deplete(lure.spot);
  const value = c.junk ? d.value : Math.max(1, Math.round(d.value * (1 + c.weight)));
  reveal = {
    info: {
      key: c.key, name: d.name, color: d.color, rarity: d.rarity, junk: d.junk || null,
      weight: c.weight, length: c.length, weightPct: c.weightPct,
      trophy: !c.junk && c.weightPct >= T().economy.trophyPercent, record: !c.junk && rec.record,
      newSpecies: rec.isNew, count: rec.count, value, baitKey: d.baitKey || null,
    },
    appear: { v: 0 },
    wait: 0.6,
  };
  juice.tween(reveal.appear, { v: 1 }, 0.45, ease.outBack);
  fx.burst(lure, { color: CONFIG.rarityColors[d.rarity] || CONFIG.colors.accent, count: d.rarity === 'legendary' ? 60 : 26, speed: 420, size: 6 });
  juice.shake(d.rarity === 'legendary' ? 16 : 8); juice.flash(CONFIG.rarityColors[d.rarity] || CONFIG.colors.good, 0.2);
  audio.play(rec.isNew || rec.record ? 'win' : c.junk ? 'miss' : 'pickup'); haptic(80);
  fight = null;
  lure.inWater = false;
  lure.catch = null;
  state = 'reveal';
}

function updateReveal(dt) {
  reveal.wait -= dt;
  if (reveal.wait > 0 || !input.tapped) return;
  if (hit(ui.sell, input.tapped)) {
    inv.money += reveal.info.value;
    inv.save();
    fx.screenText(`+$${reveal.info.value}`, CONFIG.colors.accent, 44);
    audio.play('pickup');
  } else if (reveal.info.baitKey && hit(ui.useBait, input.tapped)) {
    inv.addBait(reveal.info.baitKey, 1);
    fx.screenText(`+1 ${CONFIG.baits[reveal.info.baitKey].name}`, CONFIG.colors.good, 40);
    audio.play('blip');
  } else return;
  input.consumeTap();
  reveal = null;
  backToExplore();
}

// ---------------- shop ----------------
function openShop() {
  state = 'shop';
  audio.play('click');
  player.walking = false;
}

function favoredText(favors) {
  const top = Object.entries(favors || {}).filter(([, m]) => m >= 1.5).sort((a, b) => b[1] - a[1]).slice(0, 3);
  return 'Good for: ' + top.map(([k]) => (known(k) ? CONFIG.species[k].name : '???')).join(', ');
}

function buildShopRows() {
  const { width: w } = screen;
  const rows = [];
  let y = 250;
  const add = (kind, key) => {
    const def = kind === 'bait' ? CONFIG.baits[key] : CONFIG.rods[key];
    let label, enabled = true;
    if (kind === 'bait') {
      if (def.lure && inv.has(key)) { label = 'OWNED'; enabled = false; }
      else label = `$${def.price}`;
    } else if (inv.rod === key) { label = 'EQUIPPED'; enabled = false; }
    else if (inv.rodsOwned.includes(key)) label = 'EQUIP';
    else label = `$${def.price}`;
    const desc = kind === 'bait'
      ? (def.lure ? 'Never runs out · twitching works 2× · predators love it' : `Pack of ${def.pack} · ` + favoredText(def.favors))
      : `Catch zone +${Math.round(def.zoneBonus * 100)}% · rare fish ×${def.rareMult} · bigger fish`;
    rows.push({ kind, key, def, y, desc, btn: button(w - 70 - 170, y + 14, 170, 72, label, { fontSize: 26, color: enabled && (label.startsWith('$') ? inv.money >= def.price : true) ? CONFIG.colors.text : CONFIG.colors.textMuted }), enabled });
    y += 112;
  };
  for (const [k, b] of Object.entries(CONFIG.baits)) if (b.price > 0) add('bait', k);
  y += 30;
  for (const [k, r] of Object.entries(CONFIG.rods)) if (r.price > 0 || inv.rod !== k) add('rod', k);
  return rows;
}

function updateShop() {
  shopRows = buildShopRows();
  const tap = input.tapped;
  if (!tap) return;
  input.consumeTap();
  if (hit(ui.close, tap)) { state = 'explore'; audio.play('click'); return; }
  for (const r of shopRows) {
    if (!r.enabled || !hit(r.btn, tap)) continue;
    if (r.kind === 'rod' && inv.rodsOwned.includes(r.key)) { inv.rod = r.key; inv.save(); audio.play('click'); return; }
    if (inv.money < r.def.price) { fx.screenText('Not enough money', CONFIG.colors.danger, 32); audio.play('miss'); return; }
    inv.money -= r.def.price;
    if (r.kind === 'bait') { inv.addBait(r.key, r.def.pack || 1); inv.current = r.key; }
    else { inv.rodsOwned.push(r.key); inv.rod = r.key; }
    inv.save();
    fx.screenText(`Bought ${r.def.name}!`, CONFIG.colors.good, 34);
    audio.play('powerup');
    return;
  }
}

function drawPanel(ctx, title) {
  const { width: w, height: h } = screen;
  ctx.globalAlpha = 0.6; ctx.fillStyle = '#000'; ctx.fillRect(0, 0, w, h); ctx.globalAlpha = 1;
  ctx.fillStyle = CONFIG.colors.card;
  roundRect(ctx, 30, 120, w - 60, h - 200, 26); ctx.fill();
  ctx.strokeStyle = CONFIG.colors.accent2; ctx.lineWidth = 4; ctx.stroke();
  text(ctx, title, 60, 182, { size: 38, weight: 900, align: 'left', stroke: 5 });
  drawButton(ctx, ui.close);
}

function drawShopUI(ctx) {
  const { width: w } = screen;
  shopRows = shopRows || buildShopRows();
  drawPanel(ctx, 'BAIT & TACKLE');
  text(ctx, `You have $${inv.money}`, 60, 225, { size: 22, weight: 800, align: 'left', color: CONFIG.colors.accent });
  let lastKind = null;
  for (const r of shopRows) {
    if (lastKind && lastKind !== r.kind) {
      ctx.fillStyle = 'rgba(255,255,255,.15)'; ctx.fillRect(60, r.y - 20, w - 120, 2);
    }
    lastKind = r.kind;
    const owned = r.kind === 'bait' && !r.def.lure ? `  (have ${inv.count(r.key)})` : '';
    text(ctx, r.def.name + owned, 60, r.y + 34, { size: 28, weight: 900, align: 'left' });
    text(ctx, r.desc, 60, r.y + 70, { size: 18, weight: 600, align: 'left', color: CONFIG.colors.textMuted });
    drawButton(ctx, r.btn);
  }
}

// ---------------- journal ----------------
function updateJournal() {
  const tap = input.tapped;
  if (!tap) return;
  input.consumeTap();
  if (hit(ui.copySave, tap)) { copySave(); return; }
  if (hit(ui.loadSave, tap)) { loadSave(); return; }
  state = 'explore';
  audio.play('click');
}

// Backup save code, so a wiped browser save can be restored (or moved to another device).
function copySave() {
  const code = inv.exportCode();
  const fallback = () => { try { window.prompt('Copy your save code and keep it somewhere safe:', code); } catch { /* blocked */ } };
  try {
    navigator.clipboard.writeText(code)
      .then(() => { fx.screenText('Save code copied!', CONFIG.colors.good, 34); audio.play('pickup'); })
      .catch(fallback);
  } catch { fallback(); }
}

function loadSave() {
  let code = null;
  try { code = window.prompt('Paste your save code (this replaces your current save):'); } catch { /* blocked */ }
  if (!code) return;
  if (inv.importCode(code)) { fx.screenText('Save loaded!', CONFIG.colors.good, 38); audio.play('win'); }
  else { fx.screenText("That save code didn't work", CONFIG.colors.danger, 30); audio.play('miss'); }
}

function drawJournal(ctx) {
  const { width: w } = screen;
  drawPanel(ctx, 'JOURNAL');
  let y = 250;
  for (const [k, d] of Object.entries(CONFIG.species)) {
    const j = inv.journal[k];
    ctx.fillStyle = CONFIG.rarityColors[d.rarity];
    ctx.beginPath(); ctx.arc(72, y + 4, 9, 0, Math.PI * 2); ctx.fill();
    text(ctx, j ? d.name : '???', 94, y + 4, { size: 26, weight: 900, align: 'left', color: j ? CONFIG.colors.text : CONFIG.colors.textMuted });
    if (j) text(ctx, `×${j.count} · ${j.best.toFixed(2)} lb · ${(j.longest || 0).toFixed(1)} in`, w - 60, y + 4, { size: 20, weight: 700, align: 'right', color: CONFIG.colors.textMuted });
    else text(ctx, d.rarity, w - 60, y + 4, { size: 20, weight: 700, align: 'right', color: CONFIG.rarityColors[d.rarity] });
    y += 58;
  }
  text(ctx, 'Tap anywhere else to close', w / 2, y + 26, { size: 22, color: CONFIG.colors.textMuted });
  drawButton(ctx, ui.copySave);
  drawButton(ctx, ui.loadSave);
}

// Read-only hook for automated testing / debugging in the console.
window.__pond = {
  get state() { return state; },
  get lure() { return lure; },
  get fight() { return fight; },
  get player() { return player; },
  get spots() { return spots.list; },
  get reveal() { return reveal; },
  get ui() { return ui; },
  inv,
  toScreen: (p) => toScreen(p),
  shop: SHOP,
};
