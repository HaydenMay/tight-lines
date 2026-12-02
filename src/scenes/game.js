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
import { WORLD, START, SHOP, DOCKS, DOCK_ENDS, VENUE, VENUE_KEY, loadVenue, depthAt as depthAtLake, lerp, clamp, rand, randInt, walkable, inWater, isFishableWater, zoneAt, venueTables } from '../fishing/lake.js';
import { Spots } from '../fishing/spots.js';
import { rollCatch, fishValue } from '../fishing/loot.js';
import { inv } from '../fishing/inventory.js';
import { Fight } from '../fishing/fight.js';
import { drawLodgeArt, villager } from '../fishing/lodgeArt.js';
import { ensureLodge, fillBoard, tickBoard, coolerCap, coolerFull, keepFish, sellFromCooler, roomDef, roomState, nextLevel, canRestore, restore, setStyle, shopLevel, canFill, fillOrder, roomStyle, wantedFor, goalText, blockedBy, ownsBoat, hasGear, buyGear, cabinCount, tickGuests, guestInfo, canFillGuest, fillGuest, aquariumOpen, tankDefs, tankStock, tankFull, bestInCooler, stockTank, aquariumFish, itemLabel, matchBundle } from '../fishing/lodge.js';
import { Tournament, career, counts, scoreOf, fmtScore, ruleText, sponsorText } from '../fishing/tournament.js';
import {
  drawTerrain, drawWaterGlints, drawLilies, drawReeds, drawDocks, drawTrees, drawPlayer, drawMinimap,
  drawLine, drawBobber, drawFightBar, drawCatchCard, drawSpot, drawHiddenShadow, drawShop, drawRival, drawFishSide, drawBoat,
} from '../fishing/draw.js';

const T = () => CONFIG.tuning;
const B = () => CONFIG.tuning.bite;
const haptic = (ms) => { if (T().haptics >= 0.5) try { navigator.vibrate?.(ms); } catch { /* iOS */ } };

let endT = 0;
let lodgeTab = 'rooms', styleRoom = null, lodgeRows = null, pendingToast = null, guestIdx = -1;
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
const GUEST_SPOTS = [[368, 346], [482, 320], [432, 396]];   // patio seats (local art coords)
// Lodge grounds: spots you walk up to (local art coords → world)
function lodgeStations() {
  const o = SHOP, built = (k) => roomState(k).level > 0;
  return [
    { key: 'door', label: 'RESTORE ROOMS', tab: 'rooms', x: o.x + 238, y: o.y + 266 },
    { key: 'board', label: 'REQUEST BOARD', tab: 'board', x: o.x + 300, y: o.y + 306 },
    { key: 'counter', label: built('tackle') ? 'TACKLE SHOP' : 'DUSTY COUNTER', tab: 'shop', x: o.x + 96, y: o.y + 282 },
    { key: 'cooler', label: `YOUR COOLER ${inv.cooler.length}/${coolerCap()}`, tab: 'cooler', x: o.x + 186, y: o.y + 290 },
    { key: 'boathouse', label: ownsBoat() ? 'BOAT GEAR' : 'BOATHOUSE', tab: ownsBoat() ? 'shop' : 'rooms', x: o.x + 385, y: o.y + 266,
      note: ownsBoat() ? null : 'Restore the Boathouse from the front door' },
    { key: 'aquarium', label: aquariumOpen() ? 'AQUARIUM & TROPHIES' : 'AQUARIUM', tab: 'rooms', x: o.x - 8, y: o.y + 196,
      note: aquariumOpen() ? null : 'Restore the Aquarium from the front door' },
    ...inv.lodge.guests.map((gst, i) => ({ key: 'guest', gi: i, label: `TALK: ${guestInfo(gst).name.toUpperCase()}`, x: o.x + GUEST_SPOTS[i % GUEST_SPOTS.length][0], y: o.y + GUEST_SPOTS[i % GUEST_SPOTS.length][1] + 8 })),
  ];
}
function nearestStation() {
  if (!SHOP.lodge) return null;
  let best = null, bd = CONFIG.lodge.stationRange;
  for (const s of lodgeStations()) { const d = Math.hypot(player.x - s.x, player.y - s.y); if (d < bd) { bd = d; best = s; } }
  return best;
}
const nearShop = () => (SHOP.lodge ? !!nearestStation() : Math.hypot(player.x - SHOP.door.x, player.y - SHOP.door.y) < T().player.shopRange);
const lodgeLook = () => ({ people: false, tackle: roomStyle('tackle'), boathouse: roomState('boathouse').level > 0, aquarium: roomState('aquarium').level > 0, cafe: roomState('cafe').level > 0, fish: aquariumFish().map((k) => CONFIG.species[k]?.color).filter(Boolean), notes: inv.lodge.board.filter((s) => s.order).length });

// locals with open requests hang around the yard
function drawLocals(ctx) {
  const L = CONFIG.lodge, o = SHOP;
  inv.lodge.board.forEach((s, i) => {
    if (!s.order) return;
    const sp = L.villagerSpeed, ph = i * 2.1;
    const ax = o.x + 120 + i * 110, ay = o.y + 340 + (i % 2) * 26;
    const wob = Math.sin(t * sp + ph);
    const x = ax + wob * 40, y = ay + Math.cos(t * sp * 0.7 + ph) * 12;
    villager(ctx, x, y, L.villagerShirts[i % L.villagerShirts.length], L.villagerHair[(i + 2) % L.villagerHair.length], t, ph, Math.abs(Math.cos(t * sp + ph)) > 0.3);
    if (Math.sin(t * 0.5 + ph) > 0.8) drawBubbleNote(ctx, x, y - 62);
  });
}
function drawGuests(ctx) {
  const o = SHOP;
  inv.lodge.guests.forEach((gst, i) => {
    const r = guestInfo(gst), [lx, ly] = GUEST_SPOTS[i % GUEST_SPOTS.length];
    const x = o.x + lx, y = o.y + ly;
    villager(ctx, x, y, r.shirt, r.hair, t, i * 1.3, false);
    if (gst.order && Math.sin(t * 0.6 + i) > 0.2) drawBubbleNote(ctx, x, y - 62);
    if (!gst.order) { ctx.globalAlpha = 0.8; text(ctx, '♥', x, y - 66 - Math.abs(Math.sin(t * 2)) * 6, { size: 22, color: '#ff8fa3' }); ctx.globalAlpha = 1; }
  });
}

function drawBubbleNote(ctx, x, y) {
  ctx.fillStyle = '#fffaf0'; ctx.strokeStyle = '#8a7a66'; ctx.lineWidth = 2;
  roundRect(ctx, x - 16, y - 16, 32, 26, 9); ctx.fill(); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(x - 4, y + 10); ctx.lineTo(x, y + 17); ctx.lineTo(x + 5, y + 10); ctx.fill();
  ctx.fillStyle = CONFIG.colors.accent2; ctx.beginPath(); ctx.ellipse(x, y - 3, 7, 4, 0, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.moveTo(x - 7, y - 3); ctx.lineTo(x - 12, y - 7); ctx.lineTo(x - 12, y + 1); ctx.fill();
}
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
    ensureLodge(); fillBoard();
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
    state = inv.lodge.seenLetter ? 'explore' : 'letter';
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
    else if (state === 'lodge') updateLodge();
    else if (state === 'style') updateStyle();
    else if (state === 'letter') updateLetter();
    else if (state === 'guest') updateGuest();
    else if (state === 'aquarium') updateAquarium();
    else if (state === 'ending') updateEnding(dt);
    else if (state === 'journal') updateJournal();
    else if (state === 'paper') updatePaper();
    else if (state === 'map') updateMap();
    else if (state === 'results') updateResults();

    if (tourney) updateTournament(dt);
    tickBoard(dt);
    { const n0 = inv.lodge.guests.length; tickGuests(dt); if (inv.lodge.guests.length > n0) { const gi = inv.lodge.guests[inv.lodge.guests.length - 1]; fx.screenText(`${guestInfo(gi).name} checked in at the lodge!`, CONFIG.colors.accent2, 28); audio.play('catch', { volume: 0.5 }); } }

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
    // the lodge sorts with the player: draw it after you when you're behind it
    const behindLodge = SHOP.lodge && player.y < SHOP.y + 246 && player.x > SHOP.x - 30 && player.x < SHOP.x + SHOP.w + 30;
    if (SHOP.lodge) {
      if (!behindLodge) { drawLodgeArt(ctx, SHOP.x, SHOP.y, lodgeLook(), t); drawLocals(ctx); drawGuests(ctx); }
      const st = state === 'explore' && !player.boat ? nearestStation() : null;
      if (st) {
        ctx.save(); ctx.globalAlpha = 0.5 + 0.25 * Math.sin(t * 4);
        ctx.strokeStyle = CONFIG.colors.accent; ctx.lineWidth = 4;
        ctx.beginPath(); ctx.ellipse(st.x, st.y + 4, 36, 14, 0, 0, Math.PI * 2); ctx.stroke(); ctx.restore();
      }
    } else drawShop(ctx);

    const bend = state === 'fight' ? 0.6 + Math.sin(t * 25) * 0.15 : 0;
    drawTrees(ctx, view, player, 'back');
    if (tourney) { drawSighting(ctx); for (const r of tourney.rivals.list) drawRival(ctx, r, t); }
    if (player.boat) drawBoat(ctx, player, t);
    const tip = drawPlayer(ctx, player, t, bend);
    if (behindLodge) { drawLodgeArt(ctx, SHOP.x, SHOP.y, lodgeLook(), t); drawLocals(ctx); drawGuests(ctx); }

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
    text(ctx, `${inv.rodDef().name} · ${VENUE.name}${player.boat ? ' · in boat' : ''}`, 28, 92, { size: 20, weight: 700, align: 'left', color: CONFIG.colors.textMuted, stroke: 4, maxWidth: tourney ? w / 2 - 110 : w - 220 });
    const overlay = ['shop', 'journal', 'paper', 'results', 'map', 'lodge', 'style', 'letter', 'guest', 'aquarium', 'ending'].includes(state);
    const goal = !tourney && state === 'explore' ? goalText() : null;
    if (player.boat && hasGear('finder') && (state === 'explore' || state === 'waiting')) drawFinder(ctx);
    if (goal) text(ctx, goal, 28, 124, { size: 19, weight: 800, align: 'left', color: CONFIG.colors.accent2, stroke: 4, maxWidth: w - T().player.minimapWidth - 60 });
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
      if (!player.boat && nearShop()) { if (SHOP.lodge) ui.lodge.label = nearestStation().label; drawButton(ctx, SHOP.lodge ? ui.lodge : ui.shop); }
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
      if (reveal.appear.v > 0.97) { drawButton(ctx, ui.sell); if (ui.keep) drawButton(ctx, ui.keep); if (ui.useBait) drawButton(ctx, ui.useBait); }
    }
    if (state === 'shop') drawShopUI(ctx);
    if (state === 'lodge') drawLodge(ctx);
    if (state === 'style') drawStyle(ctx);
    if (state === 'letter') drawLetter(ctx);
    if (state === 'guest') drawGuest(ctx);
    if (state === 'aquarium') drawAquarium(ctx);
    if (state === 'ending') drawEnding(ctx);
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
    lodge: button(w / 2 - 150, h - 300, 300, 80, 'ENTER LODGE', { fill: CONFIG.colors.shopRoof, stroke: CONFIG.colors.accent }),
    reel: button(w / 2 - 120, h - 200, 240, 80, 'REEL IN'),
    close: button(w - 60 - 120, 150, 120, 64, 'CLOSE', { fontSize: 24 }),
    copySave: button(60, h - 180, (w - 140) / 2, 72, 'COPY SAVE', { fontSize: 24 }),
    loadSave: button(80 + (w - 140) / 2, h - 180, (w - 140) / 2, 72, 'LOAD SAVE', { fontSize: 24 }),
  };
  const cy = h / 2 - 400, by = cy + 600;
  const info = reveal?.info;
  ui.keep = null; ui.useBait = null;
  const sellBtn = (x, bw) => button(x, by, bw, 92, `SELL $${info?.value ?? 0}`, { fontSize: 30, stroke: CONFIG.colors.accent });
  if (!info || info.junk) ui.sell = sellBtn(w / 2 - 160, 320);
  else if (info.rarity === 'legendary') {
    ui.sell = sellBtn(w / 2 - 270, 260);
    ui.useBait = button(w / 2 + 10, by, 260, 92, 'MOUNT IT', { fontSize: 32, stroke: CONFIG.rarityColors.legendary });
  } else {
    const n = info.baitKey ? 3 : 2, gap = 14, bw = n === 3 ? 200 : 260, x0 = (w - (bw * n + gap * (n - 1))) / 2;
    ui.sell = sellBtn(x0, bw);
    const full = coolerFull();
    ui.keep = button(x0 + bw + gap, by, bw, 92, full ? 'COOLER FULL' : `KEEP ${inv.cooler.length}/${coolerCap()}`,
      { fontSize: n === 3 ? 24 : 28, stroke: CONFIG.colors.accent2, color: full ? CONFIG.colors.textMuted : CONFIG.colors.text });
    if (info.baitKey) ui.useBait = button(x0 + (bw + gap) * 2, by, bw, 92, 'USE AS BAIT', { fontSize: 24, stroke: CONFIG.colors.good });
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

// If a walk would go through the lodge, go around it (via its left or right side).
function routeAround(from, to) {
  const r = SHOP?.solid;
  if (!r || player.boat) return [to];
  const m = 26, inside = (x, y) => x > r.x - m && x < r.x + r.w + m && y > r.y - m && y < r.y + r.h + m;
  const len = Math.hypot(to.x - from.x, to.y - from.y);
  let hits = false;
  for (let i = 1; i < len / 10; i++) { const k = (i * 10) / len; if (inside(from.x + (to.x - from.x) * k, from.y + (to.y - from.y) * k)) { hits = true; break; } }
  if (!hits) return [to];
  const sides = [r.x - m - 14, r.x + r.w + m + 14]
    .filter((sx) => walkable(sx, from.y) && walkable(sx, to.y))
    .sort((a, b) => Math.abs(from.x - a) + Math.abs(to.x - a) - (Math.abs(from.x - b) + Math.abs(to.x - b)));
  if (!sides.length) return [to];
  return [{ x: sides[0], y: from.y }, { x: sides[0], y: to.y }, to];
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
    if (!player.boat && nearShop() && hit(ui.shop, input.tapped)) {
      input.consumeTap();
      if (SHOP.lodge) {
        const st = nearestStation();
        if (st.key === 'guest') { guestIdx = st.gi; state = 'guest'; audio.play('click'); }
        else if (st.key === 'aquarium' && aquariumOpen()) { state = 'aquarium'; audio.play('click'); }
        else { if (st.note) fx.screenText(st.note, CONFIG.colors.accent2, 28); openLodge(st.tab); }
      }
      else openShop();
      return;
    }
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
      if (SHOP.lodge) {   // tap a lodge spot (or the building) to walk right up to it
        const near = lodgeStations().map((s) => ({ s, d: Math.hypot(target.x - s.x, target.y - s.y) })).sort((a, b) => a.d - b.d)[0];
        const onBody = SHOP.solid && target.x > SHOP.solid.x && target.x < SHOP.solid.x + SHOP.solid.w && target.y > SHOP.solid.y - 60 && target.y < SHOP.solid.y + SHOP.solid.h;
        if (near.d < 70) target = { x: near.s.x, y: near.s.y + 10 };
        else if (onBody) target = { x: Math.max(SHOP.x + 40, Math.min(SHOP.x + SHOP.w - 40, target.x)), y: SHOP.y + 262 };
      } else if (target.x > SHOP.x && target.x < SHOP.x + SHOP.w && target.y > SHOP.y && target.y < SHOP.y + SHOP.h) target = { ...SHOP.door };
      player.path = routeAround(player, target);
      player.target = player.path.shift();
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
    if (d < 6) {
      if (player.path?.length) { player.target = player.path.shift(); return; }
      player.walking = false; return;
    }
    const step = Math.min(d, (player.boat ? T().player.rowSpeed * (hasGear('motor') ? CONFIG.lodge.boatGear.motor.speedMult : 1) : T().player.walkSpeed) * dt);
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
  reveal.info.wanted = wantedFor(reveal.info);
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
  } else if (ui.keep && hit(ui.keep, input.tapped)) {
    if (!keepFish(reveal.info)) { fx.screenText('Cooler is full: sell some at the lodge', CONFIG.colors.danger, 30); audio.play('miss'); input.consumeTap(); return; }
    fx.screenText(`Kept! Cooler ${inv.cooler.length}/${coolerCap()}`, CONFIG.colors.accent2, 38);
    audio.play('pickup');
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

const LOCK_TEXT = (lv) => (lv <= 1 ? 'Restore the Tackle Shop to stock this' : `Upgrade the Tackle Shop (level ${lv}) to stock this`);

function buildShopRows(y0 = 250, rowH = 112) {
  const { width: w } = screen;
  const rows = [];
  let y = y0;
  const bh = Math.min(72, rowH - 30);
  const add = (kind, key) => {
    const def = kind === 'bait' ? CONFIG.baits[key] : kind === 'rod' ? CONFIG.rods[key] : kind === 'gear' ? CONFIG.lodge.boatGear[key] : key;
    const locked = kind === 'gear' ? !ownsBoat()
      : (def.shopLevel || 0) > shopLevel() && !(kind === 'rod' && inv.rodsOwned.includes(key)) && !(kind === 'bait' && def.lure && inv.has(key));
    let label, enabled = true;
    if (locked) { label = 'LOCKED'; enabled = false; }
    else if (kind === 'gear') { if (hasGear(key)) { label = 'OWNED'; enabled = false; } else label = `$${def.price}`; }
    else if (kind === 'bait') {
      if (def.lure && inv.has(key)) { label = 'OWNED'; enabled = false; }
      else label = `$${def.price}`;
    } else if (kind === 'cooler') label = `$${def.price}`;
    else if (inv.rod === key) { label = 'EQUIPPED'; enabled = false; }
    else if (inv.rodsOwned.includes(key)) label = 'EQUIP';
    else label = `$${def.price}`;
    const desc = locked ? (kind === 'gear' ? 'Restore the Boathouse to stock this' : LOCK_TEXT(def.shopLevel))
      : kind === 'gear' ? def.desc
      : kind === 'bait' ? (def.lure ? 'Never runs out · twitching works 2× · predators love it' : `Pack of ${def.pack} · ` + favoredText(def.favors))
      : kind === 'cooler' ? `Keep up to ${def.slots} fish for requests and rooms (now ${coolerCap()})`
      : `Catch zone +${Math.round(def.zoneBonus * 100)}% · rare fish ×${def.rareMult} · bigger fish`;
    rows.push({ kind, key, def, y, desc, locked, btn: button(w - 70 - 170, y + (rowH - bh) / 2, 170, bh, label, { fontSize: 26, color: enabled && (label.startsWith('$') ? inv.money >= def.price : true) ? CONFIG.colors.text : CONFIG.colors.textMuted }), enabled });
    y += rowH;
  };
  if (VENUE.boatRental) {
    rows.push({ kind: 'boat', key: 'boat', def: { name: 'Row Boat (this visit)', price: VENUE.boatRental }, y,
      desc: 'Row anywhere on the lake · board at the end of the main dock',
      btn: button(w - 70 - 170, y + (rowH - bh) / 2, 170, bh, ownsBoat() ? 'OWN BOAT' : boatRented ? 'RENTED' : `$${VENUE.boatRental}`, { fontSize: 26, color: !ownsBoat() && !boatRented && inv.money >= VENUE.boatRental ? CONFIG.colors.text : CONFIG.colors.textMuted }),
      enabled: !boatRented && !ownsBoat() });
    y += rowH;
  }
  for (const [k, b] of Object.entries(CONFIG.baits)) if (b.price > 0) add('bait', k);
  const nextCooler = CONFIG.lodge.coolers[inv.lodge.coolerLevel || 0];
  if (nextCooler && SHOP.lodge) add('cooler', nextCooler);
  if (SHOP.lodge) for (const k of Object.keys(CONFIG.lodge.boatGear)) add('gear', k);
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
  shopBuy(shopRows, tap);
}

function shopBuy(rows, tap) {
  for (const r of rows) {
    if (!hit(r.btn, tap)) continue;
    if (r.locked) { fx.screenText(r.desc, CONFIG.colors.textMuted, 26); audio.play('miss', { volume: 0.5 }); return; }
    if (!r.enabled) return;
    if (r.kind === 'rod' && inv.rodsOwned.includes(r.key)) { inv.rod = r.key; inv.save(); audio.play('click'); return; }
    if (inv.money < r.def.price) { fx.screenText('Not enough money', CONFIG.colors.danger, 32); audio.play('miss'); return; }
    inv.money -= r.def.price;
    if (r.kind === 'boat') {
      inv.save(); boatRented = true;
      fx.screenText('Boat rented! Board it at the end of the main dock.', CONFIG.colors.good, 28);
      audio.play('powerup');
      return;
    }
    if (r.kind === 'bait') { inv.addBait(r.key, r.def.pack || 1); inv.current = r.key; }
    else if (r.kind === 'cooler') inv.lodge.coolerLevel = (inv.lodge.coolerLevel || 0) + 1;
    else if (r.kind === 'gear') { inv.money += r.def.price; buyGear(r.key); }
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

function drawShopRows(ctx, rows) {
  const { width: w } = screen;
  let lastKind = null;
  for (const r of rows) {
    if (lastKind && lastKind !== r.kind && (r.kind === 'rod' || lastKind === 'boat')) {
      ctx.fillStyle = 'rgba(255,255,255,.15)'; ctx.fillRect(60, r.y - 18, w - 120, 2);
    }
    lastKind = r.kind;
    const owned = r.kind === 'bait' && !r.def.lure ? `  (have ${inv.count(r.key)})` : '';
    const mid = r.btn.y + r.btn.h / 2;
    ctx.globalAlpha = r.locked ? 0.55 : 1;
    text(ctx, r.def.name + owned, 60, mid - 14, { size: 27, weight: 900, align: 'left', maxWidth: r.btn.x - 80 });
    text(ctx, r.desc, 60, mid + 20, { size: 18, weight: 600, align: 'left', color: CONFIG.colors.textMuted, maxWidth: r.btn.x - 76 });
    ctx.globalAlpha = 1;
    drawButton(ctx, r.btn);
  }
}

function drawShopUI(ctx) {
  shopRows = shopRows || buildShopRows();
  drawPanel(ctx, SHOP.label);
  text(ctx, `You have $${inv.money}`, 60, 225, { size: 22, weight: 800, align: 'left', color: CONFIG.colors.accent });
  drawShopRows(ctx, shopRows);
}

// ---------------- Grandpa's Lodge ----------------
const LODGE_TABS = [['rooms', 'ROOMS'], ['board', 'BOARD'], ['cooler', 'COOLER'], ['shop', 'SHOP']];
const LODGE_TOP = 340;

function openLodge(tab = null) {
  if (tab) lodgeTab = tab;
  state = 'lodge';
  player.walking = false;
  audio.play('click');
}

function lodgeTabs() {
  const { width: w } = screen;
  const gap = 8, tw = (w - 100 - gap * 3) / 4;
  return LODGE_TABS.map(([k, label], i) => {
    let badge = '';
    if (k === 'board') badge = inv.lodge.board.some((s, j) => s.order && canFill(j).ok) ? ' !' : '';
    if (k === 'cooler') badge = ` ${inv.cooler.length}`;
    return { key: k, btn: button(50 + i * (tw + gap), 248, tw, 66, label + badge, { fontSize: 22, stroke: lodgeTab === k ? CONFIG.colors.accent : CONFIG.colors.accent2, fill: lodgeTab === k ? '#2b4a66' : undefined }) };
  });
}

function buildLodgeRows() {
  const { width: w, height: h } = screen;
  const rows = [];
  let y = LODGE_TOP;
  if (lodgeTab === 'rooms') {
    for (const k of Object.keys(CONFIG.lodge.rooms)) {
      const def = roomDef(k), st = roomState(k);
      if (def.soon) { rows.push({ kind: 'soon', key: k, def, y, h: 104 }); y += 116; continue; }
      const lv = nextLevel(k);
      const c = lv ? canRestore(k) : null;
      const blocked = lv ? blockedBy(k) : null;
      const lines = lv && !blocked ? lv.bundle.length : 0;
      const rh = blocked ? 104 : lv ? 138 + lines * 28 : 104;
      const label = blocked ? 'LOCKED' : !lv ? 'STYLE' : st.level === 0 ? 'RESTORE' : 'UPGRADE';
      if (!lv && !def.styles) { rows.push({ kind: 'room', key: k, def, st, lv, c, y, h: rh, btn: null, styleBtn: null, blocked }); y += rh + 12; continue; }
      const btn = button(w - 70 - 190, y + rh - (blocked ? 86 : 84), 190, 66, label, { fontSize: 26, stroke: c?.ok ? CONFIG.colors.good : CONFIG.colors.accent2, color: !lv || c?.ok ? CONFIG.colors.text : CONFIG.colors.textMuted });
      const styleBtn = lv && st.level > 0 && def.styles ? button(w - 70 - 190, y + 14, 190, 56, 'STYLE', { fontSize: 22 }) : null;
      rows.push({ kind: 'room', key: k, def, st, lv, c, y, h: rh, btn, styleBtn, blocked });
      y += rh + 12;
    }
  } else if (lodgeTab === 'board') {
    inv.lodge.board.forEach((s, i) => {
      const c = s.order ? canFill(i) : null;
      rows.push({ kind: 'order', i, s, c, y, h: 190,
        btn: s.order ? button(w - 70 - 190, y + 100, 190, 72, 'FILL', { fontSize: 28, stroke: c.ok ? CONFIG.colors.good : CONFIG.colors.accent2, color: c.ok ? CONFIG.colors.text : CONFIG.colors.textMuted }) : null });
      y += 202;
    });
  } else if (lodgeTab === 'cooler') {
    const cap = coolerCap();
    const rh = Math.min(66, Math.floor((h - 130 - (y + 50)) / Math.max(cap, 1)));
    y += 50;
    inv.cooler.forEach((f, i) => {
      rows.push({ kind: 'fish', i, f, y, h: rh, btn: button(w - 70 - 150, y + 4, 150, rh - 8, `SELL $${f.value}`, { fontSize: 20, stroke: CONFIG.colors.accent }) });
      y += rh;
    });
  } else if (lodgeTab === 'shop') {
    let rows2 = buildShopRows(LODGE_TOP + 10, 96);
    const bottom = rows2.length ? rows2[rows2.length - 1].y + 96 : 0;
    if (bottom > h - 110) rows2 = buildShopRows(LODGE_TOP + 10, Math.floor((96 * (h - 110 - LODGE_TOP - 40)) / (bottom - LODGE_TOP - 10)));
    return rows2.map((r) => ({ ...r, shopRow: true }));
  }
  return rows;
}

function updateLodge() {
  lodgeRows = buildLodgeRows();
  const tap = input.tapped;
  if (!tap) return;
  input.consumeTap();
  lodgeAction(tap);
  lodgeRows = buildLodgeRows();   // tab or contents changed: rebuild before drawing
}

function lodgeAction(tap) {
  if (hit(ui.close, tap)) { state = 'explore'; audio.play('click'); return; }
  for (const tb of lodgeTabs()) if (hit(tb.btn, tap)) { lodgeTab = tb.key; audio.play('click'); return; }
  if (lodgeTab === 'shop') { shopBuy(lodgeRows, tap); return; }
  for (const r of lodgeRows) {
    if (r.styleBtn && hit(r.styleBtn, tap)) { styleRoom = r.key; state = 'style'; audio.play('click'); return; }
    if (!r.btn || !hit(r.btn, tap)) continue;
    if (r.kind === 'room') {
      if (!r.lv) { styleRoom = r.key; state = 'style'; audio.play('click'); return; }
      if (r.blocked) { fx.screenText(`Restore the ${roomDef(r.blocked).name} first`, CONFIG.colors.accent2, 30); audio.play('miss', { volume: 0.5 }); return; }
      if (!r.c.ok) {
        fx.screenText(!r.c.match.ok ? 'Keep the fish it needs in your cooler first' : `Need $${r.lv.cost}`, CONFIG.colors.danger, 28);
        audio.play('miss'); return;
      }
      const first = r.st.level === 0;
      restore(r.key);
      audio.play('fanfare'); juice.flash(CONFIG.colors.good, 0.25); juice.shake(8);
      const msg = `${r.def.name} ${first ? 'restored' : 'upgraded'}! New: ${r.lv.unlocks}`;
      if (first && r.def.styles) { styleRoom = r.key; state = 'style'; pendingToast = msg; }
      else { fx.screenText(msg, CONFIG.colors.good, 26); maybeEnding(); }
      return;
    }
    if (r.kind === 'order') {
      if (!r.c.ok) { fx.screenText('You need those fish in your cooler', CONFIG.colors.danger, 30); audio.play('miss'); return; }
      const got = fillOrder(r.i);
      fx.screenText(`Request filled! +$${got}`, CONFIG.colors.accent, 40);
      audio.play('coin'); audio.play('catch', { volume: 0.7 }); haptic(40);
      return;
    }
    if (r.kind === 'fish') {
      const got = sellFromCooler(r.i);
      fx.screenText(`+$${got}`, CONFIG.colors.accent, 40);
      audio.play('coin');
      return;
    }
  }
}

function drawLodge(ctx) {
  const { width: w } = screen;
  lodgeRows = lodgeRows || buildLodgeRows();
  drawPanel(ctx, SHOP.label);
  text(ctx, `You have $${inv.money}`, 60, 225, { size: 22, weight: 800, align: 'left', color: CONFIG.colors.accent });
  for (const tb of lodgeTabs()) drawButton(ctx, tb.btn);
  const muted = CONFIG.colors.textMuted, good = CONFIG.colors.good;
  if (lodgeTab === 'shop') { drawShopRows(ctx, lodgeRows.filter((r) => r.shopRow)); return; }
  if (lodgeTab === 'cooler') {
    text(ctx, `Cooler ${inv.cooler.length}/${coolerCap()} · kept fish fill requests and rooms`, 60, LODGE_TOP + 20, { size: 20, weight: 700, align: 'left', color: muted, maxWidth: w - 120 });
    if (!inv.cooler.length) text(ctx, 'Empty. Tap KEEP on a catch card to store a fish here.', w / 2, LODGE_TOP + 140, { size: 22, weight: 700, color: muted });
  }
  if (lodgeTab === 'board' && inv.lodge.board.every((s) => !s.order)) text(ctx, 'No requests right now. Check back soon.', w / 2, LODGE_TOP + 120, { size: 22, color: muted });
  for (const r of lodgeRows) {
    if (r.kind !== 'fish') {
      ctx.fillStyle = 'rgba(255,255,255,.06)';
      roundRect(ctx, 50, r.y, w - 100, r.h, 16); ctx.fill();
    }
    if (r.kind === 'soon') {
      ctx.globalAlpha = 0.6;
      text(ctx, r.def.name, 74, r.y + 36, { size: 26, weight: 900, align: 'left' });
      text(ctx, 'COMING SOON', w - 74, r.y + 36, { size: 18, weight: 900, align: 'right', color: CONFIG.colors.accent2 });
      text(ctx, r.def.blurb, 74, r.y + 74, { size: 18, weight: 600, align: 'left', color: muted, maxWidth: w - 150 });
      ctx.globalAlpha = 1;
    } else if (r.kind === 'room') {
      const style = r.st.level > 0 && r.def.styles ? r.def.styles[r.st.style ?? 0].name : null;
      text(ctx, r.def.name, 74, r.y + 34, { size: 27, weight: 900, align: 'left', maxWidth: (r.styleBtn ? r.styleBtn.x : w - 70) - 90 });
      const status = r.st.level === 0 ? 'Broken down' : `Restored${r.def.levels.length > 1 ? ` · level ${r.st.level}/${r.def.levels.length}` : ''}${style ? ` · ${style}` : ''}`;
      text(ctx, status, 74, r.y + 64, { size: 18, weight: 800, align: 'left', color: r.st.level ? good : CONFIG.colors.danger, maxWidth: r.styleBtn ? r.styleBtn.x - 90 : w - 150 });
      if (r.blocked) {
        text(ctx, `Restore the ${roomDef(r.blocked).name} first`, 74, r.y + 90, { size: 18, weight: 700, align: 'left', color: muted, maxWidth: r.btn.x - 90 });
      } else if (r.lv) {
        let ly = r.y + 94;
        text(ctx, `Needs $${r.lv.cost} +`, 74, ly, { size: 19, weight: 800, align: 'left', color: r.c.cash ? good : CONFIG.colors.accent });
        for (const p of r.c.match.progress) {
          ly += 28;
          const ok = p.have >= p.need;
          text(ctx, `${ok ? '✓' : '·'} ${p.label}  (${Math.min(p.have, p.need)}/${p.need})`, 90, ly, { size: 19, weight: 700, align: 'left', color: ok ? good : CONFIG.colors.text, maxWidth: r.btn.x - 110 });
        }
        text(ctx, `Unlocks: ${r.lv.unlocks}`, 74, r.y + r.h - 16, { size: 16, weight: 700, align: 'left', color: CONFIG.colors.accent2, maxWidth: r.btn.x - 90 });
        if (r.styleBtn) drawButton(ctx, r.styleBtn);
      } else text(ctx, 'Fully restored', 74, r.y + 90, { size: 19, weight: 700, align: 'left', color: muted });
      if (r.btn) drawButton(ctx, r.btn);
    } else if (r.kind === 'order') {
      if (!r.s.order) {
        const sec = Math.max(0, r.s.wait);
        text(ctx, 'Pinned note: "back later!"', 74, r.y + 70, { size: 22, weight: 800, align: 'left', color: muted });
        text(ctx, `New request in ${Math.floor(sec / 60)}:${String(Math.floor(sec % 60)).padStart(2, '0')}`, 74, r.y + 110, { size: 20, weight: 700, align: 'left', color: muted });
        continue;
      }
      const o = r.s.order;
      text(ctx, `${o.who} wants:`, 74, r.y + 40, { size: 22, weight: 800, align: 'left', color: muted, maxWidth: w - 150 });
      const p = r.c.match.progress[0];
      text(ctx, p.label, 74, r.y + 84, { size: 28, weight: 900, align: 'left', maxWidth: w - 150 });
      text(ctx, `In cooler: ${Math.min(p.have, p.need)}/${p.need}`, 74, r.y + 124, { size: 20, weight: 700, align: 'left', color: p.have >= p.need ? good : muted });
      text(ctx, `Pays $${o.reward}`, 74, r.y + 160, { size: 24, weight: 900, align: 'left', color: CONFIG.colors.accent });
      drawButton(ctx, r.btn);
    } else if (r.kind === 'fish') {
      const d = CONFIG.species[r.f.key];
      ctx.fillStyle = d?.color || '#888';
      ctx.beginPath(); ctx.arc(76, r.y + r.h / 2, 9, 0, Math.PI * 2); ctx.fill();
      text(ctx, d?.name || r.f.key, 96, r.y + r.h / 2, { size: 22, weight: 800, align: 'left', maxWidth: 260 });
      text(ctx, `${r.f.weight.toFixed(2)} lb`, r.btn.x - 20, r.y + r.h / 2, { size: 20, weight: 700, align: 'right', color: muted });
      drawButton(ctx, r.btn);
    }
  }
}

function styleButtons() {
  const { width: w } = screen;
  const def = roomDef(styleRoom);
  return def.styles.map((s, i) => ({ i, s, btn: button(60, 330 + i * 190, w - 120, 170, '', {}) }));
}

function updateStyle() {
  const tap = input.tapped;
  if (!tap) return;
  input.consumeTap();
  for (const b of styleButtons()) if (hit(b.btn, tap)) {
    setStyle(styleRoom, b.i);
    fx.screenText(pendingToast || `${b.s.name} it is!`, CONFIG.colors.good, pendingToast ? 26 : 36);
    pendingToast = null;
    audio.play('pickup');
    state = 'lodge';
    maybeEnding();
    return;
  }
}

function drawStyle(ctx) {
  const { width: w, height: h } = screen;
  ctx.globalAlpha = 0.7; ctx.fillStyle = '#000'; ctx.fillRect(0, 0, w, h); ctx.globalAlpha = 1;
  ctx.fillStyle = CONFIG.colors.card;
  roundRect(ctx, 30, 160, w - 60, 820, 26); ctx.fill();
  ctx.strokeStyle = CONFIG.colors.accent; ctx.lineWidth = 4; ctx.stroke();
  text(ctx, `Pick a style: ${roomDef(styleRoom).name}`, w / 2, 230, { size: 32, weight: 900, stroke: 5, maxWidth: w - 120 });
  text(ctx, 'You can change it later', w / 2, 280, { size: 20, weight: 700, color: CONFIG.colors.textMuted });
  const cur = roomState(styleRoom).style;
  for (const b of styleButtons()) {
    const { x, y, w: bw, h: bh } = b.btn;
    ctx.fillStyle = 'rgba(255,255,255,.06)'; roundRect(ctx, x, y, bw, bh, 18); ctx.fill();
    ctx.strokeStyle = cur === b.i ? CONFIG.colors.accent : 'rgba(255,255,255,.2)'; ctx.lineWidth = 4; ctx.stroke();
    // mini building preview
    const px = x + 30, py = y + 30;
    ctx.fillStyle = b.s.roof; ctx.beginPath(); ctx.moveTo(px - 8, py + 50); ctx.lineTo(px + 8, py); ctx.lineTo(px + 152, py); ctx.lineTo(px + 168, py + 50); ctx.closePath(); ctx.fill();
    ctx.fillStyle = b.s.wall; ctx.fillRect(px, py + 50, 160, 60);
    ctx.fillStyle = b.s.trim; ctx.fillRect(px + 20, py + 64, 34, 26); ctx.fillRect(px + 106, py + 64, 34, 26);
    ctx.fillStyle = '#4a2e18'; ctx.fillRect(px + 66, py + 66, 28, 44);
    text(ctx, b.s.name, x + 230, y + bh / 2, { size: 30, weight: 900, align: 'left' });
  }
}

// ---------------- guests ----------------
function guestButtons() {
  const { width: w, height: h } = screen;
  return { fill: button(w / 2 - 170, h - 330, 340, 88, 'GIVE FISH', { fontSize: 30, stroke: CONFIG.colors.good }), close: button(w / 2 - 110, h - 226, 220, 64, 'CLOSE', { fontSize: 24 }) };
}

function updateGuest() {
  const gst = inv.lodge.guests[guestIdx];
  if (!gst) { state = 'explore'; return; }
  const tap = input.tapped;
  if (!tap) return;
  input.consumeTap();
  const b = guestButtons();
  if (hit(b.close, tap)) { state = 'explore'; audio.play('click'); return; }
  if (gst.order && hit(b.fill, tap)) {
    if (!canFillGuest(guestIdx).ok) { fx.screenText('Keep the fish they want in your cooler first', CONFIG.colors.danger, 28); audio.play('miss'); return; }
    const name = guestInfo(gst).name;
    const pay = fillGuest(guestIdx);
    fx.screenText(`${name} paid $${pay}!`, CONFIG.colors.accent, 40);
    audio.play('coin'); audio.play('fanfare', { volume: 0.6 }); juice.flash(CONFIG.colors.good, 0.15); haptic(40);
  }
}

function drawGuest(ctx) {
  const { width: w, height: h } = screen;
  const gst = inv.lodge.guests[guestIdx];
  if (!gst) return;
  const r = guestInfo(gst), muted = CONFIG.colors.textMuted;
  ctx.globalAlpha = 0.6; ctx.fillStyle = '#000'; ctx.fillRect(0, 0, w, h); ctx.globalAlpha = 1;
  ctx.fillStyle = CONFIG.colors.card; roundRect(ctx, 30, 170, w - 60, h - 360, 26); ctx.fill();
  ctx.strokeStyle = CONFIG.colors.accent2; ctx.lineWidth = 4; ctx.stroke();
  ctx.save(); ctx.translate(w / 2, 420); ctx.scale(3, 3); villager(ctx, 0, 0, r.shirt, r.hair, t, 0, false); ctx.restore();
  text(ctx, r.name, w / 2, 470, { size: 36, weight: 900, stroke: 5 });
  const mins = Math.max(0, gst.left);
  text(ctx, `Staying in a cabin · ${Math.floor(mins / 60)}:${String(Math.floor(mins % 60)).padStart(2, '0')} left`, w / 2, 510, { size: 18, weight: 700, color: muted });
  let y = 570;
  const line = gst.order ? `"${r.hello}"` : '"Thank you so much! Best stay ever."';
  for (const ln of wrapText(ctx, line, w - 140, 24)) { text(ctx, ln, w / 2, y, { size: 24, weight: 700, color: '#fff4dc' }); y += 34; }
  if (gst.order) {
    const c = canFillGuest(guestIdx), p = c.match.progress[0];
    y += 20;
    text(ctx, 'Looking for', w / 2, y, { size: 20, weight: 800, color: muted }); y += 44;
    text(ctx, p.label, w / 2, y, { size: 34, weight: 900, maxWidth: w - 120 }); y += 42;
    text(ctx, `In your cooler: ${Math.min(p.have, p.need)}/${p.need}`, w / 2, y, { size: 22, weight: 800, color: c.ok ? CONFIG.colors.good : muted }); y += 46;
    text(ctx, `Pays $${gst.order.reward} + $${gst.order.tip} tip`, w / 2, y, { size: 28, weight: 900, color: CONFIG.colors.accent });
  }
  const b = guestButtons();
  if (gst.order) { b.fill.color = canFillGuest(guestIdx).ok ? CONFIG.colors.text : muted; drawButton(ctx, b.fill); }
  drawButton(ctx, b.close);
}

// ---------------- aquarium + trophy wall ----------------
function aquariumRows() {
  const { width: w } = screen;
  const rows = [];
  let y = 236;
  for (const [tk, d] of Object.entries(tankDefs())) {
    rows.push({ kind: 'tank', tk, d, y });
    y += 58;
    for (const k of d.keys) {
      const have = tankStock(tk)[k], bi = bestInCooler(k);
      rows.push({ kind: 'slot', tk, k, y, have, bi, btn: !have && bi >= 0 ? button(w - 70 - 150, y + 3, 150, 36, 'STOCK', { fontSize: 18, stroke: CONFIG.colors.good }) : null });
      y += 40;
    }
    y += 14;
  }
  rows.push({ kind: 'wall', y });
  return rows;
}

function updateAquarium() {
  const tap = input.tapped;
  if (!tap) return;
  input.consumeTap();
  if (hit(ui.close, tap)) { state = 'explore'; audio.play('click'); return; }
  for (const r of aquariumRows()) {
    if (!r.btn || !hit(r.btn, tap)) continue;
    const res = stockTank(r.tk, r.k);
    if (!res) return;
    fx.screenText(`${CONFIG.species[r.k].name} stocked!`, CONFIG.colors.good, 32);
    audio.play('splash', { volume: 0.5 }); audio.play('pickup');
    if (res.completed) {
      const d = tankDefs()[r.tk];
      fillBoard();
      fx.screenText(`${d.name} complete! ${d.perk.text}`, CONFIG.colors.accent, 30);
      audio.play('fanfare'); juice.flash(CONFIG.colors.good, 0.25);
    }
    return;
  }
}

function drawAquarium(ctx) {
  const { width: w } = screen;
  const muted = CONFIG.colors.textMuted, good = CONFIG.colors.good;
  drawPanel(ctx, 'AQUARIUM');
  text(ctx, 'Stock one live fish of each kind. A full tank gives a perk.', 60, 210, { size: 18, weight: 700, align: 'left', color: muted, maxWidth: w - 280 });
  for (const r of aquariumRows()) {
    if (r.kind === 'tank') {
      const full = tankFull(r.tk);
      ctx.fillStyle = full ? 'rgba(95,211,196,.18)' : 'rgba(255,255,255,.06)'; roundRect(ctx, 50, r.y, w - 100, 50, 12); ctx.fill();
      text(ctx, `${full ? '✓ ' : ''}${r.d.name}`, 70, r.y + 25, { size: 24, weight: 900, align: 'left', color: full ? '#5fd3c4' : CONFIG.colors.text });
      text(ctx, r.d.perk.text, w - 70, r.y + 25, { size: 17, weight: 800, align: 'right', color: full ? good : CONFIG.colors.accent2, maxWidth: 300 });
    } else if (r.kind === 'slot') {
      const d = CONFIG.species[r.k];
      ctx.fillStyle = r.have ? d.color : 'rgba(255,255,255,.18)'; ctx.beginPath(); ctx.arc(84, r.y + 21, 8, 0, Math.PI * 2); ctx.fill();
      text(ctx, known(r.k) || r.have ? d.name : '???', 104, r.y + 21, { size: 20, weight: 800, align: 'left', color: r.have ? CONFIG.colors.text : muted });
      if (r.have) text(ctx, `swimming · ${r.have.toFixed(2)} lb`, w - 70, r.y + 21, { size: 17, weight: 700, align: 'right', color: '#5fd3c4' });
      else if (r.btn) drawButton(ctx, r.btn);
      else text(ctx, 'keep one in your cooler', w - 70, r.y + 21, { size: 16, weight: 700, align: 'right', color: muted });
    } else if (r.kind === 'wall') {
      text(ctx, 'TROPHY WALL', w / 2, r.y + 22, { size: 24, weight: 900, color: CONFIG.rarityColors.legendary });
      const L = CONFIG.lodge.trophyLegends, fw = (w - 120 - 20 * (L.length - 1)) / L.length;
      L.forEach((k, i) => {
        const fx = 60 + i * (fw + 20), fy = r.y + 46, d = CONFIG.species[k], wt = inv.trophies[k];
        ctx.fillStyle = '#6b4626'; roundRect(ctx, fx, fy, fw, 118, 12); ctx.fill();
        ctx.fillStyle = '#2b3d2f'; roundRect(ctx, fx + 8, fy + 8, fw - 16, 102, 8); ctx.fill();
        if (wt) {
          drawFishSide(ctx, fx + fw / 2, fy + 50, fw * 0.62, d.color, false, k);
          text(ctx, `${d.name} · ${wt.toFixed(1)} lb`, fx + fw / 2, fy + 96, { size: 15, weight: 900, color: CONFIG.rarityColors.legendary, maxWidth: fw - 24 });
        } else {
          text(ctx, 'Empty frame', fx + fw / 2, fy + 44, { size: 18, weight: 800, color: muted });
          text(ctx, 'Win a Legend Hunt and mount it', fx + fw / 2, fy + 72, { size: 14, weight: 700, color: muted, maxWidth: fw - 24 });
        }
      });
    }
  }
}

// ---------------- fish finder (boat gear) ----------------
const ZONE_NAMES = { shallows: 'Shallows', weeds: 'Weed beds', deep: 'Deep water', pilings: 'Dock pilings' };
function drawFinder(ctx) {
  const F = CONFIG.lodge.boatGear.finder;
  const x = 24, y = 150, pw = 330, ph = 112;
  const at = state === 'waiting' ? lure : player;
  const depth = depthAtLake(at.x, at.y), zone = zoneAt(at.x, at.y);
  const table = venueTables()[zone] || {};
  const likely = Object.entries(table).filter(([k]) => { const d = CONFIG.species[k]; return d && d.rarity !== 'junk' && d.rarity !== 'legendary'; })
    .sort((a, b) => b[1] - a[1]).slice(0, 3).map(([k]) => (known(k) ? CONFIG.species[k].name : '???'));
  ctx.fillStyle = 'rgba(10,25,35,.82)'; roundRect(ctx, x, y, pw, ph, 14); ctx.fill();
  ctx.strokeStyle = '#5fd3c4'; ctx.lineWidth = 2.5; ctx.stroke();
  text(ctx, 'FISH FINDER', x + 16, y + 20, { size: 15, weight: 900, align: 'left', color: '#5fd3c4' });
  text(ctx, `${Math.round(depth * F.maxDepthFt)} ft · ${ZONE_NAMES[zone] || zone}`, x + 16, y + 50, { size: 22, weight: 900, align: 'left' });
  text(ctx, `Likely: ${likely.join(', ')}`, x + 16, y + 84, { size: 17, weight: 700, align: 'left', color: '#cfeee9', maxWidth: pw - 100 });
  // little sonar sweep
  const cx = x + pw - 44, cy = y + ph / 2;
  ctx.strokeStyle = 'rgba(95,211,196,.5)'; ctx.lineWidth = 2;
  for (const rr of [12, 24, 36]) { ctx.beginPath(); ctx.arc(cx, cy, rr, 0, Math.PI * 2); ctx.stroke(); }
  const a = t * 2.5;
  ctx.strokeStyle = '#5fd3c4'; ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(cx + Math.cos(a) * 36, cy + Math.sin(a) * 36); ctx.stroke();
  for (let i = 0; i < 3; i++) { const fa = i * 2.1 + 0.5, fr = 14 + i * 8; ctx.globalAlpha = 0.4 + 0.6 * Math.max(0, Math.cos(a - fa)); ctx.fillStyle = '#ffe48a'; ctx.beginPath(); ctx.arc(cx + Math.cos(fa) * fr, cy + Math.sin(fa) * fr, 3, 0, Math.PI * 2); ctx.fill(); }
  ctx.globalAlpha = 1;
}

// ---------------- the ending: every room restored ----------------
const allRestored = () => Object.keys(CONFIG.lodge.rooms).every((k) => !roomDef(k).levels || roomState(k).level > 0);

function maybeEnding() {
  if (inv.lodge.ended || !allRestored()) return;
  inv.lodge.ended = true; inv.save();
  state = 'ending'; endT = 0;
  setTimeout(() => audio.play('fanfare'), 600);
}

const endBtn = () => button(screen.width / 2 - 170, screen.height - 196, 340, 84, 'KEEP FISHING', { fontSize: 30, stroke: CONFIG.colors.good });
const tipBtn = () => button(screen.width / 2 - 130, screen.height - 96, 260, 58, 'LEAVE A TIP ♥', { fontSize: 22, stroke: '#ff8fa3' });

function updateEnding(dt) {
  endT += dt;
  const tap = input.tapped;
  if (!tap) return;
  input.consumeTap();
  if (endT > 7 && CONFIG.lodge.tipUrl && hit(tipBtn(), tap)) { try { window.open(CONFIG.lodge.tipUrl, '_blank'); } catch { /* blocked */ } audio.play('coin'); return; }
  if (endT > 7 && hit(endBtn(), tap)) { state = 'explore'; audio.play('powerup'); fx.screenText('Grandpa would be proud.', CONFIG.colors.accent, 34); }
  else if (endT < 7) endT = Math.max(endT, 7);   // tap to skip ahead
}

function drawEnding(ctx) {
  const { width: w, height: h } = screen;
  const k = Math.min(1, endT / 2);
  // dusk sky, lake, grass
  const sky = ctx.createLinearGradient(0, 0, 0, h * 0.34);
  sky.addColorStop(0, '#2c2357'); sky.addColorStop(0.6, '#d9688a'); sky.addColorStop(1, '#ffb36b');
  ctx.globalAlpha = k; ctx.fillStyle = sky; ctx.fillRect(0, 0, w, h * 0.34);
  ctx.fillStyle = '#3d5f8f'; ctx.fillRect(0, h * 0.32, w, h * 0.1);
  ctx.fillStyle = 'rgba(255,190,120,.5)'; for (let i = 0; i < 7; i++) ctx.fillRect(w * 0.5 - 60 + Math.sin(endT + i) * 30, h * 0.33 + i * 10, 120 - i * 12, 3);
  ctx.fillStyle = '#4f7d45'; ctx.fillRect(0, h * 0.42, w, h);
  ctx.globalAlpha = 1;
  // the lodge, lit up and full of people
  ctx.save();
  const s = Math.min(1.35, (w - 40) / 520);
  ctx.globalAlpha = k;
  ctx.translate(w / 2 - 230 * s, h * 0.46); ctx.scale(s, s);
  drawLodgeArt(ctx, 0, 0, { tackle: roomStyle('tackle'), boathouse: true, aquarium: true, cafe: true, fish: aquariumFish().map((x) => CONFIG.species[x]?.color).filter(Boolean), notes: 0 }, t);
  ctx.restore();
  ctx.globalAlpha = 1;
  // evening tint + fireflies
  ctx.fillStyle = `rgba(40,20,70,${0.25 * k})`; ctx.fillRect(0, 0, w, h);
  for (let i = 0; i < 26; i++) {
    const fx2 = (i * 131 + Math.sin(t * 0.7 + i) * 40) % w, fy = h * 0.4 + ((i * 77) % (h * 0.5)) + Math.cos(t + i) * 20;
    ctx.globalAlpha = k * (0.4 + 0.6 * Math.max(0, Math.sin(t * 2 + i * 1.7)));
    ctx.fillStyle = '#fff3a0'; ctx.beginPath(); ctx.arc(fx2, fy, 3, 0, Math.PI * 2); ctx.fill();
  }
  ctx.globalAlpha = 1;
  // the last note
  const n = Math.min(1, Math.max(0, (endT - 2) / 1.5));
  if (n > 0) {
    const lines = CONFIG.lodge.ending;
    text(ctx, lines[0], w / 2, h * 0.07, { size: 22, weight: 800, color: '#fff4dc', stroke: 5, strokeColor: '#2c2357', alpha: n, maxWidth: w - 60 });
    const x = 50, y = h * 0.1, pw = w - 100;
    ctx.globalAlpha = n;
    ctx.save(); ctx.translate(w / 2, y); ctx.rotate(-0.01); ctx.translate(-w / 2, -y);
    ctx.font = `700 24px ${CONFIG.font}`;
    const wrapped = [];
    lines.slice(1).forEach((para, i) => { const last = i >= lines.length - 3; for (const ln of wrapText(ctx, para, pw - 80, 24)) wrapped.push({ ln, last }); wrapped.push(null); });
    const ph = 30 + wrapped.reduce((s, it) => s + (it ? 31 : 12), 0);
    ctx.fillStyle = 'rgba(0,0,0,.3)'; roundRect(ctx, x + 8, y + 10, pw, ph, 10); ctx.fill();
    ctx.fillStyle = '#f3e6c8'; roundRect(ctx, x, y, pw, ph, 10); ctx.fill();
    let ly = y + 40;
    for (const it of wrapped) { if (it) text(ctx, it.ln, it.last ? x + pw - 40 : x + 40, ly, { size: 24, weight: 700, align: it.last ? 'right' : 'left', color: '#4a3622' }); ly += it ? 31 : 12; }
    ctx.restore();
    ctx.globalAlpha = 1;
  }
  if (endT > 5.5) {
    const e = Math.min(1, (endT - 5.5) / 1.2);
    text(ctx, 'THE END', w / 2, h - 340, { size: 64, weight: 900, color: '#ffd35c', stroke: 8, strokeColor: '#2c2357', alpha: e });
    text(ctx, 'Thanks for playing Tight Lines', w / 2, h - 280, { size: 24, weight: 800, color: '#fff4dc', stroke: 5, strokeColor: '#2c2357', alpha: e });
    if (CONFIG.lodge.tipText) text(ctx, CONFIG.lodge.tipText, w / 2, h - 240, { size: 19, weight: 700, color: '#ffd1dc', stroke: 4, strokeColor: '#2c2357', alpha: e, maxWidth: w - 60 });
  }
  if (endT > 7) { drawButton(ctx, endBtn()); if (CONFIG.lodge.tipUrl) drawButton(ctx, tipBtn()); }
}

// ---------------- Grandpa's letter (first run) ----------------
function letterBtn() {
  const { width: w, height: h } = screen;
  return button(w / 2 - 180, h - 260, 360, 88, "LET'S GET TO WORK", { fontSize: 28, stroke: CONFIG.colors.good });
}

function updateLetter() {
  const tap = input.tapped;
  if (!tap) return;
  input.consumeTap();
  if (!hit(letterBtn(), tap)) return;
  inv.lodge.seenLetter = true; inv.save();
  state = 'explore';
  audio.play('powerup');
  fx.screenText('Find the lodge by the main dock', CONFIG.colors.accent2, 32);
}

function drawLetter(ctx) {
  const { width: w, height: h } = screen;
  ctx.globalAlpha = 0.75; ctx.fillStyle = '#000'; ctx.fillRect(0, 0, w, h); ctx.globalAlpha = 1;
  const x = 50, y = 150, pw = w - 100, ph = h - 300;
  ctx.save();
  ctx.translate(w / 2, y + ph / 2); ctx.rotate(-0.012); ctx.translate(-w / 2, -(y + ph / 2));
  ctx.fillStyle = 'rgba(0,0,0,.35)'; roundRect(ctx, x + 10, y + 14, pw, ph, 10); ctx.fill();
  ctx.fillStyle = '#f3e6c8'; roundRect(ctx, x, y, pw, ph, 10); ctx.fill();
  ctx.strokeStyle = '#c9b48a'; ctx.lineWidth = 3; ctx.stroke();
  ctx.fillStyle = 'rgba(120,90,50,.12)';
  for (let ly = y + 90; ly < y + ph - 40; ly += 40) ctx.fillRect(x + 30, ly, pw - 60, 2);
  let ly = y + 80;
  const lines = CONFIG.lodge.letter;
  lines.forEach((para, i) => {
    const last = i >= lines.length - 2;
    const wrapped = wrapText(ctx, para, pw - 90, 26);
    for (const ln of wrapped) {
      text(ctx, ln, last ? x + pw - 60 : x + 45, ly, { size: 26, weight: 700, align: last ? 'right' : 'left', color: '#4a3622' });
      ly += 38;
    }
    ly += 18;
  });
  ctx.restore();
  drawButton(ctx, letterBtn());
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
  if (inv.importCode(code)) { ensureLodge(); fillBoard(); fx.screenText('Save loaded!', CONFIG.colors.good, 38); audio.play('win'); }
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
  get lodgeRows() { return lodgeRows; },
  setLodgeTab: (k) => { lodgeTab = k; },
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
      if (tourney.ed.sponsor) setTimeout(() => tourney && tourney.headline(`Sponsor ${tourney.ed.sponsor.name}: ${sponsorText(tourney.ed.sponsor)}`), 3500);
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
    else if (r.l.sponsor) text(ctx, `★ ${r.l.sponsor.name}: ${sponsorText(r.l.sponsor)}`, 64, r.y + 126, { size: 16, weight: 800, align: 'left', color: '#2f6b3a', maxWidth: r.btn.x - 80 });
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
  if (results.sponsor) {
    const sp = results.sponsor;
    text(ctx, `${sp.met ? '✓' : '✗'} ${sp.name}: ${sponsorText(sp)}${sp.met ? '' : ' (missed)'}`, w / 2, y + 84, { size: 20, weight: 800, color: sp.met ? CONFIG.colors.good : CONFIG.colors.textMuted, maxWidth: w - 100 });
  }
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
  if (player.boat) return false;
  if (!ownsBoat() && !(VENUE.boatRental && boatRented)) return false;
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
