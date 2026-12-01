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
import { WORLD, START, SHOP, DOCKS, DOCK_ENDS, VENUE, VENUE_KEY, loadVenue, depthAt as depthAtLake, lerp, clamp, rand, randInt, walkable, inWater, isFishableWater, zoneAt } from '../fishing/lake.js';
import { Spots } from '../fishing/spots.js';
import { rollCatch, fishValue } from '../fishing/loot.js';
import { inv } from '../fishing/inventory.js';
import { Fight } from '../fishing/fight.js';
import { Tournament, career, counts, scoreOf, fmtScore, ruleText } from '../fishing/tournament.js';
import {
  drawTerrain, drawWaterGlints, drawLilies, drawReeds, drawDocks, drawTrees, drawPlayer, drawMinimap,
  drawLine, drawBobber, drawFightBar, drawCatchCard, drawSpot, drawHiddenShadow, drawShop, drawRival, drawFishSide, drawBoat,
} from '../fishing/draw.js';

const T = () => CONFIG.tuning;
const B = () => CONFIG.tuning.bite;
const haptic = (ms) => { if (T().haptics >= 0.5) try { navigator.vibrate?.(ms); } catch { /* iOS */ } };

let state, t, spots, ripples, lure, cast, press, fight, reveal, reelTick, player, cam, ui, shopRows, scroll, tourney, results, paperRows, boatRented, mapRows;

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
  const W = T().water;
  const where = lure.spot && !lure.spot.dying ? W.hotWaitMult : W.openWaitMult;
  lure.wait = rand(B().waitMin, B().waitMax) * inv.baitDef().waitMult * where * mult;
}

export const gameScene = {
  enter() {
    t = 0;
    inv.load();
    career.load();
    tourney = null; results = null;
    loadVenue('home');
    boatRented = false;
    spots = new Spots();
    ripples = [];
    player = { x: START.x, y: START.y, facing: -Math.PI / 2, walking: false, target: null, boat: false };
    cam = { x: player.x, y: player.y - 200 };
    lure = { x: 0, y: 0, inWater: false, dip: 0, lastTwitch: 0, phase: 'idle', spot: null, zone: 'shallows', catch: null, wait: 0 };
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
    else if (state === 'paper') updatePaper();
    else if (state === 'map') updateMap();
    else if (state === 'results') updateResults();

    if (tourney) updateTournament(dt);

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
    drawWaterGlints(ctx, t, view);
    drawLilies(ctx);
    for (const s of spots.list) drawSpot(ctx, s, false);

    // something under the bobber... (the cue to stop twitching)
    if (lure.inWater && lure.catch && ['approach', 'nibble', 'bite'].includes(lure.phase)) {
      const size = lure.catch.junk ? 26 : Math.min(140, 22 + lure.catch.length * 1.7);
      if (lure.phase === 'approach') {
        const k = 1 - Math.max(0, lure.timer) / lure.approachTotal;   // 0 -> 1 as it arrives
        const e = 1 - (1 - k) * (1 - k);
        const sx = lure.x + Math.cos(lure.approachAngle) * B().approachDist * (1 - e);
        const sy = lure.y + Math.sin(lure.approachAngle) * B().approachDist * (1 - e) * 0.7;
        drawHiddenShadow(ctx, sx, sy, size, 0.25 + 0.4 * k, t, lure.approachAngle + Math.PI);
      } else {
        drawHiddenShadow(ctx, lure.x, lure.y, size, lure.phase === 'bite' ? 1 : 0.65, t);
      }
      // bubbles rising at the bobber
      for (let i = 0; i < 6; i++) {
        const ph = (t * 1.4 + i / 6) % 1;
        ctx.globalAlpha = (1 - ph) * 0.8;
        ctx.fillStyle = CONFIG.colors.spotBubble;
        ctx.beginPath();
        ctx.arc(lure.x + Math.sin(i * 2.3 + t) * 16, lure.y + 8 - ph * 26, 2 + (i % 3), 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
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
    drawTrees(ctx, view, player, 'back');
    if (tourney) { drawSighting(ctx); for (const r of tourney.rivals.list) drawRival(ctx, r, t); }
    if (player.boat) drawBoat(ctx, player, t);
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
    drawTrees(ctx, view, player, 'front');
    ctx.restore();

    // ---------- HUD ----------
    text(ctx, `$${inv.money}`, 28, 50, { size: 40, weight: 900, align: 'left', color: CONFIG.colors.accent, stroke: 6 });
    text(ctx, `${inv.rodDef().name} · ${VENUE.name}${player.boat ? ' · in boat' : ''}`, 28, 92, { size: 20, weight: 700, align: 'left', color: CONFIG.colors.textMuted, stroke: 4 });
    const overlay = ['shop', 'journal', 'paper', 'results', 'map'].includes(state);
    const competing = tourney && !tourney.isLegend && (tourney.phase === 'live' || tourney.phase === 'overtime');
    if (!overlay && !['fight', 'reveal'].includes(state) && !competing) {
      const mw = T().player.minimapWidth;
      drawMinimap(ctx, w - mw - 16, 96, mw, player, lure, view, spots.list, tourney?.isLegend && !tourney.legendWinner ? tourney.sighting : null);
    }
    if (tourney && !overlay) drawTourneyHUD(ctx, competing && state !== 'fight' && state !== 'reveal');

    const hint = {
      explore: press?.aiming
        ? (!landingPoint()?.valid ? "Can't cast there" : spots.find(landingPoint().x, landingPoint().y) ? 'Release to cast into the spot' : 'Aim for the bubbles')
        : 'Tap to walk · drag back and release to cast',
      waiting: lure.phase === 'bite' ? 'TAP NOW!' : lure.phase === 'nibble' ? 'Nibbling... wait for the bite'
        : lure.phase === 'approach' ? 'Something is coming... stop twitching'
        : 'Tap to twitch · wait for the bite',
      fight: 'HOLD to raise the green bar · keep the fish in it',
    }[state];
    if (hint) text(ctx, hint, w / 2, h - 60, { size: 24, weight: 800, stroke: 5, alpha: 0.95 });

    if (state === 'explore') {
      drawButton(ctx, ui.bait);
      drawButton(ctx, ui.paper);
      drawButton(ctx, ui.map);
      text(ctx, 'JOURNAL', ui.journal.x + ui.journal.w / 2, ui.journal.y - 12, { size: 15, weight: 800, stroke: 4, color: CONFIG.colors.textMuted });
      if (canBoard()) drawButton(ctx, ui.board);
      if (canDock()) drawButton(ctx, ui.dock);
      drawButton(ctx, ui.journal);
      if (!player.boat && nearShop()) drawButton(ctx, ui.shop);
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
      if (reveal.appear.v > 0.97) { drawButton(ctx, ui.sell); if (reveal.info.baitKey || reveal.info.rarity === 'legendary') drawButton(ctx, ui.useBait); }
    }
    if (state === 'shop') drawShopUI(ctx);
    if (state === 'journal') drawJournal(ctx);
    if (state === 'paper') drawPaper(ctx);
    if (state === 'map') drawMap(ctx);
    if (state === 'results') drawResults(ctx);
  },
};

// ---------------- UI layout ----------------
function layoutUI() {
  const { width: w, height: h } = screen;
  ui = {
    bait: button(16, h - 200, 250, 76, `BAIT: ${baitLabel()}`, { fontSize: 21 }),
    paper: button(276, h - 200, 132, 76, 'PAPER', { fontSize: 22, stroke: CONFIG.colors.accent }),
    map: button(418, h - 200, 110, 76, 'MAP', { fontSize: 22, stroke: CONFIG.colors.accent2 }),
    journal: button(538, h - 200, w - 554, 76, `${Object.keys(inv.journal).length}/${Object.keys(CONFIG.species).length}`, { fontSize: 22 }),
    board: button(w / 2 - 150, h - 300, 300, 80, 'BOARD BOAT', { stroke: CONFIG.colors.accent2 }),
    dock: button(w / 2 - 150, h - 300, 300, 80, 'DOCK BOAT', { stroke: CONFIG.colors.accent2 }),
    resultsOk: button(w / 2 - 150, h - 220, 300, 84, 'CONTINUE', { stroke: CONFIG.colors.good }),
    shop: button(w / 2 - 150, h - 300, 300, 80, 'ENTER SHOP', { fill: CONFIG.colors.shopRoof, stroke: CONFIG.colors.accent }),
    reel: button(w / 2 - 120, h - 200, 240, 80, 'REEL IN'),
    close: button(w - 60 - 120, 150, 120, 64, 'CLOSE', { fontSize: 24 }),
    copySave: button(60, h - 180, (w - 140) / 2, 72, 'COPY SAVE', { fontSize: 24 }),
    loadSave: button(80 + (w - 140) / 2, h - 180, (w - 140) / 2, 72, 'LOAD SAVE', { fontSize: 24 }),
  };
  const cy = h / 2 - 400;
  if (reveal?.info.baitKey || reveal?.info.rarity === 'legendary') {
    ui.sell = button(w / 2 - 270, cy + 600, 260, 92, `SELL $${reveal.info.value}`, { fontSize: 32, stroke: CONFIG.colors.accent });
    ui.useBait = reveal.info.baitKey
      ? button(w / 2 + 10, cy + 600, 260, 92, 'USE AS BAIT', { fontSize: 30, stroke: CONFIG.colors.good })
      : button(w / 2 + 10, cy + 600, 260, 92, 'MOUNT IT', { fontSize: 32, stroke: CONFIG.rarityColors.legendary });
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
    if (hit(ui.paper, input.tapped)) { input.consumeTap(); state = 'paper'; audio.play('click'); return; }
    if (hit(ui.map, input.tapped)) { input.consumeTap(); state = 'map'; audio.play('click'); return; }
    if (canBoard() && hit(ui.board, input.tapped)) { input.consumeTap(); boardBoat(); return; }
    if (canDock() && hit(ui.dock, input.tapped)) { input.consumeTap(); dockBoat(); return; }
    if (!player.boat && nearShop() && hit(ui.shop, input.tapped)) { input.consumeTap(); openShop(); return; }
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
        audio.play('cast');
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
    const step = Math.min(d, (player.boat ? T().player.rowSpeed : T().player.walkSpeed) * dt);
    const nx = player.x + (dx / d) * step, ny = player.y + (dy / d) * step;
    player.facing = Math.atan2(dy, dx);
    const ok = player.boat ? (x, y) => isFishableWater(x, y) && depthOk(x, y) : walkable;
    if (ok(nx, ny)) { player.x = nx; player.y = ny; }
    else if (ok(nx, player.y)) player.x = nx;
    else if (ok(player.x, ny)) player.y = ny;
    else player.walking = false;
  }
}

function updateCasting(dt) {
  cast.t = Math.min(1, cast.t + dt / T().cast.flightTime);
  if (cast.t >= 1) {
    lure.x = cast.to.x; lure.y = cast.to.y; lure.inWater = true; lure.lastTwitch = t; lure.dip = 0.6;
    lure.spot = spots.find(lure.x, lure.y);
    lure.zone = zoneAt(lure.x, lure.y);
    resetWait();
    ripple(lure.x, lure.y, 70, 1);
    fx.burst(lure, { color: '#d8f3ff', count: 10, speed: 200, size: 4 });
    audio.play('plop'); audio.play('splash', { volume: 0.35, pitch: 1.4 });
    state = 'waiting';
  }
}

function updateWaiting(dt) {
  // ---- what's happening under the water ----
  if (lure.spot?.dying) lure.spot = null;
  if (lure.phase === 'waiting') {
    lure.wait -= dt;
    if (lure.wait <= 0) {
      // something noticed the bait: it swims in (visible shadow + bubbles)
      const lc = tourney ? tourney.myLegendChance(lure.zone, !!lure.spot, lure) : 0;
      lure.catch = rollCatch(lure.zone, inv.current, inv.rod, !!lure.spot, lc ? { legend: { key: tourney.ed.legend, chance: lc } } : {});
      lure.phase = 'approach';
      lure.approachTotal = rand(B().approachMin, B().approachMax);
      lure.timer = lure.approachTotal;
      lure.approachAngle = rand(0, Math.PI * 2);
    }
  } else if (lure.phase === 'approach') {
    lure.timer -= dt;
    if (lure.timer <= 0) {
      lure.phase = 'nibble';
      lure.nibblesLeft = lure.catch.junk ? randInt(0, 1) : randInt(B().nibblesMin, B().nibblesMax);
      lure.timer = rand(B().nibbleGapMin, B().nibbleGapMax);
    }
  } else if (lure.phase === 'nibble') {
    lure.timer -= dt;
    if (lure.timer <= 0) {
      if (lure.nibblesLeft > 0) {
        lure.nibblesLeft--;
        lure.timer = rand(B().nibbleGapMin, B().nibbleGapMax);
        lure.dip = 0.45; ripple(lure.x, lure.y, 30, 0.5);
        audio.play('nibble', { pitch: rand(0.9, 1.15) }); haptic(15);
      } else {
        lure.phase = 'bite';
        lure.timer = B().biteWindow;
        lure.biteAge = 0;
        lure.dip = 1; ripple(lure.x, lure.y, 90, 0.8);
        fx.burst(lure, { color: '#d8f3ff', count: 14, speed: 260, size: 5 });
        juice.shake(6); fx.text({ x: lure.x, y: lure.y - 40 }, '!', CONFIG.colors.accent, 64);
        audio.play('bite'); audio.play('splash', { volume: 0.6 }); haptic(70);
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
    audio.play('hook', { pitch: perfect ? 1.25 : 1 }); haptic(40);
    return;
  }
  // a fish is coming in or nibbling: taps are harmless, just wait for the bite
  if (lure.phase === 'approach' || lure.phase === 'nibble') return;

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
  audio.play('twitch', { pitch: lure.reaction === 'good' ? 1 : 0.75 });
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
    if (reelTick <= 0) { reelTick = 0.09; audio.play('reel', { pitch: fight.inZone ? 1.1 : 0.75 }); }
  }

  if (fight.done === 'caught') landCatch();
  else if (fight.done === 'escaped') {
    fx.text({ x: lure.x, y: lure.y - 40 }, 'It got away...', CONFIG.colors.danger, 36);
    audio.play('snap'); audio.play('escape'); haptic(30);
    fight = null;
    backToExplore();
  }
}

function landCatch() {
  const c = lure.catch, d = c.def;
  const rec = inv.record(c.key, c.weight, c.length);
  if (lure.spot) spots.deplete(lure.spot);
  const value = fishValue(d, c.weight);
  let note = null;
  if (tourney && (tourney.live || tourney.phase === 'overtime')) {
    tourney.addMine(c);
    const ok = counts(c, tourney.ed);
    if (tourney.isLegend) note = ok ? { text: 'YOU LANDED THE LEGEND! The bounty is yours!', good: true } : { text: 'Not him... keep hunting!', good: false };
    else note = ok ? { text: `Counts! Your ${ruleText(tourney.ed).name} score: ${fmtScore(scoreOf(tourney.mine, tourney.ed), tourney.ed)}`, good: true }
      : { text: "Doesn't count for this tournament", good: false };
  }
  reveal = {
    info: {
      note,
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
  audio.play('splash'); audio.play(c.junk ? 'junk' : rec.isNew || rec.record || d.rarity === 'legendary' ? 'fanfare' : 'catch'); haptic(80);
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
    audio.play('coin');
  } else if (reveal.info.baitKey && hit(ui.useBait, input.tapped)) {
    inv.addBait(reveal.info.baitKey, 1);
    fx.screenText(`+1 ${CONFIG.baits[reveal.info.baitKey].name}`, CONFIG.colors.good, 40);
    audio.play('blip');
  } else if (reveal.info.rarity === 'legendary' && hit(ui.useBait, input.tapped)) {
    inv.mount(reveal.info.key, reveal.info.weight);
    fx.screenText(`${reveal.info.name} mounted! (Journal)`, CONFIG.rarityColors.legendary, 36);
    audio.play('win');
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
  if (VENUE.boatRental) {
    rows.push({ kind: 'boat', key: 'boat', def: { name: 'Row Boat (this visit)', price: VENUE.boatRental }, y,
      desc: 'Row anywhere on the lake · board at the end of the main dock',
      btn: button(w - 70 - 170, y + 14, 170, 72, boatRented ? 'RENTED' : `$${VENUE.boatRental}`, { fontSize: 26, color: !boatRented && inv.money >= VENUE.boatRental ? CONFIG.colors.text : CONFIG.colors.textMuted }),
      enabled: !boatRented });
    y += 112;
  }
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
    if (r.kind === 'boat') {
      if (inv.money < r.def.price) { fx.screenText('Not enough money', CONFIG.colors.danger, 32); audio.play('miss'); return; }
      inv.money -= r.def.price; inv.save(); boatRented = true;
      fx.screenText('Boat rented! Board it at the end of the main dock.', CONFIG.colors.good, 28);
      audio.play('powerup');
      return;
    }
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
  drawPanel(ctx, SHOP.label);
  text(ctx, `You have $${inv.money}`, 60, 225, { size: 22, weight: 800, align: 'left', color: CONFIG.colors.accent });
  let lastKind = null;
  for (const r of shopRows) {
    if (lastKind && lastKind !== r.kind) {
      ctx.fillStyle = 'rgba(255,255,255,.15)'; ctx.fillRect(60, r.y - 20, w - 120, 2);
    }
    lastKind = r.kind;
    const owned = r.kind === 'bait' && !r.def.lure ? `  (have ${inv.count(r.key)})` : '';
    text(ctx, r.def.name + owned, 60, r.y + 34, { size: 28, weight: 900, align: 'left', maxWidth: r.btn.x - 80 });
    text(ctx, r.desc, 60, r.y + 70, { size: 18, weight: 600, align: 'left', color: CONFIG.colors.textMuted, maxWidth: r.btn.x - 76 });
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
    ctx.beginPath(); ctx.arc(72, y + 4, 8, 0, Math.PI * 2); ctx.fill();
    text(ctx, j ? d.name + (inv.trophies[k] ? '  ★' : '') : '???', 94, y + 4, { size: 22, weight: 900, align: 'left', color: inv.trophies[k] ? CONFIG.rarityColors.legendary : j ? CONFIG.colors.text : CONFIG.colors.textMuted });
    if (j) text(ctx, `×${j.count} · ${j.best.toFixed(2)} lb · ${(j.longest || 0).toFixed(1)} in`, w - 60, y + 4, { size: 18, weight: 700, align: 'right', color: CONFIG.colors.textMuted });
    else text(ctx, d.venue ? `${d.rarity} · ${CONFIG.venues[d.venue].name}` : d.rarity, w - 60, y + 4, { size: 18, weight: 700, align: 'right', color: CONFIG.rarityColors[d.rarity] });
    y += 44;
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
  get tourney() { return tourney; },
  get venue() { return VENUE_KEY; },
  get docks() { return DOCKS; },
  get paperRows() { return paperRows; },
  depthAt: (x, y) => depthAtLake(x, y),
  get boatRented() { return boatRented; },
  career,
  inv,
  toScreen: (p) => toScreen(p),
  get shop() { return SHOP; },
};


// ================= TOURNAMENTS + LEGEND HUNTS =================
const mmss = (sec) => `${Math.floor(Math.max(0, sec) / 60)}:${String(Math.floor(Math.max(0, sec) % 60)).padStart(2, '0')}`;
const horn = (end) => audio.play({ wave: 'sawtooth', freq: 220, freqEnd: end ? 160 : 220, dur: end ? 1.1 : 0.9, vol: 0.35 });

function updateTournament(dt) {
  if (tourney.phase === 'done' && results) return;
  if (tourney.phase !== 'done') {
    tourney.rivals.update(dt, {
      live: tourney.live,
      player, lure, spots,
      onCatch: (r, c, lost) => {
        tourney.rivalCatch(r, c, lost);
        if (lost) return;
        const s = toScreen({ x: r.x, y: r.y - 40 });
        const ok = counts(c, tourney.ed);
        juice.floatText(s.x, s.y, c.junk ? c.def.name : `${c.weight.toFixed(2)} lb`, ok ? r.def.shirt : CONFIG.colors.textMuted, 26);
        if (ok && !tourney.isLegend) tourney.headline(`${r.name} landed a ${c.weight.toFixed(2)} lb ${c.def.name}!`);
      },
    });
  }
  const busy = state === 'fight' || state === 'casting' || state === 'reveal' || (state === 'waiting' && lure.phase === 'bite');
  tourney.update(dt, busy);

  while (tourney.events.length) {
    const ev = tourney.events.shift();
    if (ev === 'start') {
      fx.screenText('GO!', CONFIG.colors.good, 90);
      tourney.headline(tourney.isLegend ? `The hunt is on! Watch for ${CONFIG.species[tourney.ed.legend].name} out deep.` : `${tourney.ev.name} is underway! ${ruleText(tourney.ed).name}.`);
      horn(false); haptic(120);
    } else if (ev === 'lead') {
      const top = tourney.board()[0];
      tourney.headline(top.you ? 'You take the lead!' : `${top.name} takes the lead!`);
      audio.play(top.you ? 'powerup' : 'miss', { volume: 0.6 });
    } else if (ev === 'final') {
      tourney.headline('ONE MINUTE LEFT!');
      audio.play('hit'); haptic(60);
    } else if (ev === 'sighting') {
      const sg = tourney.sighting;
      ripple(sg.x, sg.y, 160, 2.2); ripple(sg.x, sg.y, 110, 1.6);
      const name = CONFIG.species[tourney.ed.legend].name;
      tourney.headline(`${name} just swirled! Check the map.`);
      const r = tourney.rivals.list[Math.floor(Math.random() * tourney.rivals.list.length)];
      if (r) r.say = { text: ['Did you SEE that?!', "He's out there! Over by the deep water!", "That's him! That's Whiskers!"][Math.floor(Math.random() * 3)], t: 3.5 };
      audio.play({ wave: 'sine', freq: 90, freqEnd: 50, dur: 0.6, vol: 0.5 }); haptic(50);
    } else if (ev === 'timeup') {
      if (state === 'waiting') backToExplore();
      if (['shop', 'journal', 'paper'].includes(state)) state = 'explore';
      if (state === 'reveal') { reveal = null; backToExplore(); }
      if (state === 'fight') { fight = null; backToExplore(); }
      results = tourney.finish();
      state = 'results';
      horn(true);
      const good = results.legend ? results.won : results.place <= 3 && results.score > 0;
      audio.play(good ? 'win' : 'lose');
    }
  }
}

// world-space: the legend's latest sighting (big shadow + swirl), drawn under everything else
function drawSighting(ctx) {
  const sg = tourney?.sighting;
  if (!sg || tourney.legendWinner) return;
  const fade = Math.max(0, 1 - sg.t / 8);
  if (fade <= 0) return;
  ctx.save();
  ctx.globalAlpha = 0.35 * fade;
  ctx.fillStyle = CONFIG.colors.fishShadow;
  ctx.translate(sg.x, sg.y);
  ctx.rotate(sg.t * 0.4);
  ctx.beginPath(); ctx.ellipse(0, 0, 80, 26, 0, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.moveTo(-70, 0); ctx.lineTo(-110, -24); ctx.lineTo(-110, 24); ctx.closePath(); ctx.fill();
  ctx.restore();
}

function drawTourneyHUD(ctx, showBoard) {
  const { width: w, height: h } = screen;
  const tr = ruleText(tourney.ed);
  if (tourney.phase === 'countdown') {
    text(ctx, `${tourney.ev.name} starts in ${mmss(tourney.timer)}`, w / 2, 148, { size: 26, weight: 900, stroke: 6, color: CONFIG.colors.accent });
    text(ctx, tr.desc, w / 2, 182, { size: 19, weight: 700, stroke: 4 });
  } else {
    const low = tourney.timer < CONFIG.tournament.finalMinute && tourney.phase === 'live';
    const pulse = low ? 1 + 0.06 * Math.sin(t * 10) : 1;
    text(ctx, tourney.phase === 'overtime' ? 'FINAL FISH!' : mmss(tourney.timer), w / 2, 46, { size: 48 * pulse, weight: 900, stroke: 7, color: low ? CONFIG.colors.danger : CONFIG.colors.text });
    text(ctx, tourney.isLegend ? `Legend Hunt · bounty $${tourney.ev.bounty}` : tr.name, w / 2, 86, { size: 20, weight: 800, stroke: 4, color: CONFIG.colors.accent });
    if (tourney.isLegend && tourney.sighting) text(ctx, `Last sighting ${Math.floor(tourney.sighting.t)}s ago`, w / 2, 112, { size: 17, weight: 700, stroke: 4, color: CONFIG.colors.textMuted });
  }
  // headlines sit above the bottom buttons, clear of the leaderboard
  tourney.ticker.forEach((tk, i) => text(ctx, tk.text, w / 2, h - 300 - i * 32, { size: 21, weight: 800, stroke: 5, alpha: Math.min(1, tk.t) }));
  if (!showBoard) return;
  const rows = tourney.board();
  const bw = 318, x = w - bw - 14, y = 96;
  ctx.globalAlpha = 0.82; ctx.fillStyle = CONFIG.colors.card;
  roundRect(ctx, x, y, bw, 22 + rows.length * 34, 14); ctx.fill(); ctx.globalAlpha = 1;
  rows.forEach((r, i) => {
    const ry = y + 28 + i * 34;
    ctx.fillStyle = r.color; ctx.beginPath(); ctx.arc(x + 20, ry, 8, 0, Math.PI * 2); ctx.fill();
    text(ctx, `${i + 1}. ${r.name}`, x + 36, ry, { size: 19, weight: r.you ? 900 : 700, align: 'left', color: r.you ? CONFIG.colors.accent : CONFIG.colors.text });
    text(ctx, fmtScore(r.score, tourney.ed), x + bw - 14, ry, { size: 18, weight: 800, align: 'right', color: r.you ? CONFIG.colors.accent : CONFIG.colors.textMuted });
  });
}

// ---- newspaper ----
const PAPER_TOP = 310, PAPER_ROW = 215;
function visibleEvents() {
  // everything you can enter, plus ONE teaser per locked venue
  const seen = new Set();
  return Object.entries(CONFIG.events).filter(([, ev]) => {
    if (!eventLocked(ev)) return true;
    if (seen.has(ev.requires)) return false;
    seen.add(ev.requires);
    return true;
  });
}

function buildPaperRows() {
  const { width: w } = screen;
  const list = visibleEvents();
  const compact = list.length > 4;
  const rowH = compact ? 182 : PAPER_ROW;
  let y = compact ? 292 : PAPER_TOP;
  return list.map(([key, ev]) => {
    const l = career.listings[key];
    let label, enabled = false, why = '';
    if (eventLocked(ev)) {
      label = 'LOCKED';
      const vn = CONFIG.venues[ev.requires];
      why = vn?.locked ? `${vn.name}: coming soon` : career.inviteEarned() ? `Buy the ${vn.name} license on the MAP` : `Invite: ${career.stats.podiums}/${CONFIG.tournament.podiumsForInvite} top-3 finishes + license`;
    } else if (tourney && tourney.key === key) label = tourney.phase === 'countdown' ? 'SIGNED UP' : 'IN PROGRESS';
    else if (tourney) { label = 'BUSY'; why = 'Finish your current event first'; }
    else { label = `ENTER $${ev.fee}`; enabled = true; if (inv.money < ev.fee) why = `Need $${ev.fee}. Free fish and sell to earn it.`; }
    const row = { key, ev, l, y, rowH, why, enabled, btn: button(w - 64 - 210, compact ? y + 108 : y + rowH - 88, 210, compact ? 54 : 64, label, { fontSize: 23, fill: '#2b2418', stroke: enabled && inv.money >= ev.fee ? '#2f7d3a' : '#8a7c66', color: '#f3ead7' }) };
    y += rowH;
    return row;
  });
}

function updatePaper() {
  paperRows = buildPaperRows();
  const tap = input.tapped;
  if (!tap) return;
  input.consumeTap();
  if (hit(ui.close, tap)) { state = 'explore'; audio.play('click'); return; }
  for (const r of paperRows) {
    if (!hit(r.btn, tap)) continue;
    if (!r.enabled) { audio.play('miss', { volume: 0.5 }); return; }
    if (inv.money < r.ev.fee) { fx.screenText(`Need $${r.ev.fee} to enter`, CONFIG.colors.danger, 32); audio.play('miss'); return; }
    if (r.ev.venue !== VENUE_KEY) travel(r.ev.venue);
    tourney = new Tournament(r.key);
    state = 'explore';
    fx.screenText(`Signed up! Starts in ${mmss(tourney.timer)}`, CONFIG.colors.good, 34);
    tourney.headline(tourney.isLegend ? 'Hunters are gathering. Live bait helps!' : 'Rivals are arriving. Scout the water!');
    audio.play('powerup');
    return;
  }
}

function drawPaper(ctx) {
  const { width: w, height: h } = screen;
  paperRows = paperRows || buildPaperRows();
  ctx.globalAlpha = 0.6; ctx.fillStyle = '#000'; ctx.fillRect(0, 0, w, h); ctx.globalAlpha = 1;
  ctx.fillStyle = '#f3ead7';
  roundRect(ctx, 30, 120, w - 60, h - 200, 10); ctx.fill();
  const ink = '#2b2418';
  text(ctx, 'THE TACKLE TIMES', 60, 194, { size: 40, weight: 900, color: ink, align: 'left' });
  ctx.fillStyle = ink; ctx.fillRect(56, 232, w - 112, 3); ctx.fillRect(56, 240, w - 112, 1);
  text(ctx, `Career: ${career.stats.wins} wins · ${career.stats.podiums} podiums · ${career.stats.legends} legends`, w / 2, 270, { size: 19, weight: 700, color: ink });
  drawButton(ctx, { ...ui.close, fill: ink, stroke: ink, color: '#f3ead7' });
  for (const r of paperRows) {
    const tr = ruleText(r.l);
    const dim = eventLocked(r.ev) ? 0.45 : 1;
    const legend = r.ev.type === 'legend';
    text(ctx, r.ev.name.toUpperCase(), 64, r.y + 8, { size: legend ? 27 : 30, weight: 900, align: 'left', color: legend ? '#8a4a00' : ink, alpha: dim });
    text(ctx, `${r.ev.venueName}${r.ev.venue === 'home' ? ' (home)' : ''}${legend ? ` · sighted in the ${CONFIG.spotTypes[CONFIG.legends[r.ev.legend].zone].name}!` : ''}`, 64, r.y + 40, { size: 18, weight: 700, align: 'left', color: ink, alpha: dim * 0.8 });
    text(ctx, legend ? tr.desc : `${tr.name}: ${tr.desc}`, 64, r.y + 68, { size: 19, weight: 800, align: 'left', color: '#7a3b1e', alpha: dim });
    text(ctx, legend
      ? `Entry $${r.ev.fee} · Bounty $${r.ev.bounty} · ${r.l.rivals} hunters · ${Math.round(r.ev.duration / 60)} min`
      : `Entry $${r.ev.fee} · Prize pool $${career.pool(r.key)} · ${r.l.rivals} rivals · ${Math.round(r.ev.duration / 60)} min`, 64, r.y + 96, { size: 18, weight: 700, align: 'left', color: ink, alpha: dim });
    if (r.why) text(ctx, r.why, 64, r.btn.y + r.btn.h / 2, { size: 15, weight: 700, align: 'left', color: '#7a3b1e', alpha: 0.9 });
    drawButton(ctx, r.btn);
    ctx.fillStyle = ink; ctx.globalAlpha = 0.25; ctx.fillRect(56, r.y + r.rowH - 14, w - 112, 2); ctx.globalAlpha = 1;
  }
}

// ---- results ----
function updateResults() {
  if (input.tapped && hit(ui.resultsOk, input.tapped)) {
    input.consumeTap();
    tourney = null; results = null;
    paperRows = null;
    state = 'explore';
    audio.play('click');
  } else if (input.tapped) input.consumeTap();
}

function drawResults(ctx) {
  const { width: w, height: h } = screen;
  ctx.globalAlpha = 0.65; ctx.fillStyle = '#000'; ctx.fillRect(0, 0, w, h); ctx.globalAlpha = 1;
  ctx.fillStyle = CONFIG.colors.card;
  roundRect(ctx, 30, 120, w - 60, h - 200, 26); ctx.fill();

  if (results.legend) {
    const L = CONFIG.species[tourney.ed.legend];
    ctx.strokeStyle = results.won ? CONFIG.rarityColors.legendary : CONFIG.colors.accent2; ctx.lineWidth = 6; ctx.stroke();
    text(ctx, 'LEGEND HUNT RESULTS', w / 2, 190, { size: 32, weight: 900, stroke: 5 });
    const head = results.won ? `YOU LANDED ${L.name.toUpperCase()}!` : results.winner ? `${results.winner} landed ${L.name}` : `${L.name} got away... this time`;
    text(ctx, head, w / 2, 290, { size: results.won ? 40 : 34, weight: 900, stroke: 6, color: results.won ? CONFIG.rarityColors.legendary : CONFIG.colors.text });
    if (results.fish) {
      drawFishSide(ctx, w / 2, 460, 320, L.color, false, tourney.ed.legend);
      text(ctx, `${results.fish.weight.toFixed(2)} lb · ${results.fish.length.toFixed(1)} in`, w / 2, 600, { size: 30, weight: 900, color: CONFIG.colors.accent });
    }
    text(ctx, results.won ? `Bounty: +$${results.prize}` : `No bounty this time (entry was $${tourney.ev.fee})`, w / 2, 680, { size: 26, weight: 800, color: results.won ? CONFIG.colors.good : CONFIG.colors.textMuted });
    if (results.won) text(ctx, 'Mount it from the catch card to keep it in your Journal ★', w / 2, 724, { size: 18, weight: 700, color: CONFIG.colors.textMuted });
    drawButton(ctx, ui.resultsOk);
    return;
  }

  const won = results.place === 1 && results.score > 0, podium = results.place <= 3 && results.score > 0;
  ctx.strokeStyle = won ? CONFIG.colors.accent : podium ? CONFIG.colors.good : CONFIG.colors.accent2; ctx.lineWidth = 5; ctx.stroke();
  const ord = ['1st', '2nd', '3rd'][results.place - 1] || `${results.place}th`;
  text(ctx, `${tourney.ev.name.toUpperCase()} RESULTS`, w / 2, 190, { size: 32, weight: 900, stroke: 5 });
  text(ctx, ruleText(tourney.ed).name, w / 2, 230, { size: 22, weight: 800, color: CONFIG.colors.accent });
  text(ctx, won ? 'YOU WON!' : podium ? `You finished ${ord}!` : `You finished ${ord}`, w / 2, 300, { size: 54, weight: 900, stroke: 7, color: won ? CONFIG.colors.accent : podium ? CONFIG.colors.good : CONFIG.colors.text });
  let y = 390;
  results.rows.forEach((r, i) => {
    if (r.you) { ctx.fillStyle = 'rgba(255,207,74,.15)'; roundRect(ctx, 54, y - 26, w - 108, 52, 10); ctx.fill(); }
    text(ctx, `${i + 1}`, 80, y, { size: 26, weight: 900, color: i < 3 ? CONFIG.colors.accent : CONFIG.colors.textMuted });
    ctx.fillStyle = r.color; ctx.beginPath(); ctx.arc(118, y, 10, 0, Math.PI * 2); ctx.fill();
    text(ctx, r.name, 140, y, { size: 24, weight: r.you ? 900 : 700, align: 'left' });
    text(ctx, fmtScore(r.score, tourney.ed), w - 200, y, { size: 22, weight: 800, align: 'right', color: CONFIG.colors.textMuted });
    text(ctx, r.prize ? `+$${r.prize}` : '', w - 76, y, { size: 22, weight: 900, align: 'right', color: CONFIG.colors.good });
    y += 60;
  });
  y += 20;
  text(ctx, results.prize ? `You won $${results.prize} (entry was $${tourney.ev.fee})` : `No prize this time (entry was $${tourney.ev.fee})`, w / 2, y, { size: 24, weight: 800, color: results.prize ? CONFIG.colors.good : CONFIG.colors.textMuted });
  const need = CONFIG.tournament.podiumsForInvite;
  const hasCounty = !!inv.licenses.county;
  const inviteLine = hasCounty ? `Career: ${career.stats.podiums} top-3 finishes · ${career.stats.wins} wins`
    : career.inviteEarned() ? 'County Lake invite earned! Buy the license on the MAP'
    : `Top-3 finishes: ${career.stats.podiums}/${need} toward the County Lake invite`;
  text(ctx, inviteLine, w / 2, y + 44, { size: 20, weight: 700, color: CONFIG.colors.textMuted });
  drawButton(ctx, ui.resultsOk);
}


// ================= VENUES, TRAVEL, BOAT =================
const eventLocked = (ev) => !!ev.requires && (!!CONFIG.venues[ev.requires]?.locked || !inv.licenses[ev.requires]);
const hasAccess = (key) => key === 'home' || !!inv.licenses[key];
const depthOk = () => true;

function travel(key) {
  loadVenue(key);
  spots = new Spots();
  ripples = [];
  boatRented = false;
  player.x = START.x; player.y = START.y; player.boat = false; player.walking = false; player.target = null;
  player.facing = -Math.PI / 2;
  cam.x = player.x; cam.y = player.y - 200;
  lure.inWater = false; lure.phase = 'idle'; lure.catch = null;
  paperRows = null; shopRows = null;
  state = 'explore';
  fx.screenText(`Welcome to ${VENUE.name}`, CONFIG.colors.accent, 40);
  audio.play('powerup');
}

// the water just past the end of the main dock is where the rental boat waits
const mainDockTip = () => {
  const d = DOCKS[0];
  if (d.dir === 'south') return { x: d.x + d.w / 2, y: d.y + 30 };
  if (d.dir === 'north') return { x: d.x + d.w / 2, y: d.y + d.h - 30 };
  if (d.dir === 'east') return { x: d.x + 30, y: d.y + d.h / 2 };
  return { x: d.x + d.w - 30, y: d.y + d.h / 2 };
};
function canBoard() {
  if (!boatRented || player.boat || !VENUE.boatRental) return false;
  const tip = mainDockTip();
  return Math.hypot(player.x - tip.x, player.y - tip.y) < T().player.boardRange;
}
function canDock() {
  if (!player.boat) return false;
  return DOCK_ENDS.some((e) => Math.hypot(player.x - e.x, player.y - e.y) < T().player.boardRange);
}
function boardBoat() {
  const e = DOCK_ENDS[0];
  player.boat = true; player.walking = false;
  player.x = e.x; player.y = e.y;
  ripple(player.x, player.y, 80, 1);
  audio.play({ wave: 'noise', freq: 0, dur: 0.35, vol: 0.3 }, { pitch: 0.6 });
  fx.screenText('Tap the water to row · cast from anywhere', CONFIG.colors.text, 26);
}
function dockBoat() {
  // step onto the nearest dock's tip
  let best = 0, bd = Infinity;
  DOCK_ENDS.forEach((e, i) => { const d = Math.hypot(player.x - e.x, player.y - e.y); if (d < bd) { bd = d; best = i; } });
  const d = DOCKS[best];
  const tip = d.dir === 'south' ? { x: d.x + d.w / 2, y: d.y + 30 } : d.dir === 'north' ? { x: d.x + d.w / 2, y: d.y + d.h - 30 }
    : d.dir === 'east' ? { x: d.x + 30, y: d.y + d.h / 2 } : { x: d.x + d.w - 30, y: d.y + d.h / 2 };
  player.boat = false; player.walking = false;
  player.x = tip.x; player.y = tip.y;
  audio.play('click');
}

// ---- map ----
function buildMapRows() {
  const { width: w } = screen;
  let y = 270;
  return Object.entries(CONFIG.venues).map(([key, v]) => {
    let label, action = null;
    if (key === VENUE_KEY) label = 'YOU ARE HERE';
    else if (v.locked) label = 'SOON';
    else if (hasAccess(key)) { label = 'TRAVEL'; action = 'travel'; }
    else if (career.inviteEarned()) { label = `LICENSE $${v.license}`; action = 'license'; }
    else label = 'LOCKED';
    if (tourney && action === 'travel') { label = 'BUSY'; action = null; }
    const row = { key, v, y, action, btn: button(w - 64 - 230, y + 96, 230, 70, label, { fontSize: 22, stroke: action ? CONFIG.colors.good : CONFIG.colors.textMuted }) };
    y += 230;
    return row;
  });
}

function updateMap() {
  mapRows = buildMapRows();
  const tap = input.tapped;
  if (!tap) return;
  input.consumeTap();
  if (hit(ui.close, tap)) { state = 'explore'; audio.play('click'); return; }
  for (const r of mapRows) {
    if (!hit(r.btn, tap)) continue;
    if (r.action === 'travel') { travel(r.key); return; }
    if (r.action === 'license') {
      if (inv.money < r.v.license) { fx.screenText(`Need $${r.v.license}`, CONFIG.colors.danger, 32); audio.play('miss'); return; }
      inv.money -= r.v.license;
      inv.licenses[r.key] = true;
      inv.save();
      fx.screenText(`${r.v.name} license bought!`, CONFIG.colors.good, 36);
      audio.play('win');
      return;
    }
    audio.play('miss', { volume: 0.5 });
    return;
  }
}

function drawMap(ctx) {
  const { width: w } = screen;
  mapRows = mapRows || buildMapRows();
  drawPanel(ctx, 'MAP');
  text(ctx, `Top-3 finishes: ${career.stats.podiums} · invite at ${CONFIG.tournament.podiumsForInvite}`, 60, 228, { size: 19, weight: 700, align: 'left', color: CONFIG.colors.textMuted });
  for (const r of mapRows) {
    const here = r.key === VENUE_KEY;
    ctx.fillStyle = here ? 'rgba(61,245,255,.10)' : 'rgba(255,255,255,.05)';
    roundRect(ctx, 50, r.y - 8, w - 100, 206, 16); ctx.fill();
    // little lake icon
    ctx.fillStyle = r.v.locked ? '#3a4a5a' : CONFIG.colors.waterShallow;
    ctx.beginPath(); ctx.ellipse(110, r.y + 70, 42, 30, 0.3, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.ellipse(132, r.y + 52, 24, 18, 0, 0, Math.PI * 2); ctx.fill();
    text(ctx, r.v.name, 175, r.y + 28, { size: 30, weight: 900, align: 'left', alpha: r.v.locked ? 0.5 : 1 });
    const lines = wrapText(ctx, r.v.blurb || '', w - 175 - 70, 18);
    lines.forEach((ln, i) => text(ctx, ln, 175, r.y + 62 + i * 24, { size: 18, weight: 700, align: 'left', color: CONFIG.colors.textMuted }));
    drawButton(ctx, r.btn);
  }
}

function wrapText(ctx, str, maxW, size) {
  ctx.save();
  ctx.font = `700 ${size}px ${CONFIG.font}`;
  const out = [''];
  for (const wd of str.split(' ')) {
    const tryL = out[out.length - 1] ? out[out.length - 1] + ' ' + wd : wd;
    if (ctx.measureText(tryL).width > maxW && out[out.length - 1]) out.push(wd); else out[out.length - 1] = tryL;
  }
  ctx.restore();
  return out;
}
