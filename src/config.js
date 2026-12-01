// ============================================================
//  CONFIG — every tunable value lives here.
//  Press ` (backtick) or add ?debug to the URL for the live
//  tuning panel. "Copy values" copies your tweaks as JSON.
// ============================================================

export const CONFIG = {
  title: 'TIGHT LINES',          // working title
  tagline: 'Tap to start fishing',

  orientation: 'portrait',
  landscapeSize: { width: 1280, height: 720 },
  portraitSize: { width: 720, height: 1280 },
  flexibleHeight: true,      // portrait only: fill tall phones instead of letterboxing
  maxPortraitHeight: 1640,

  colors: {
    background: '#0d3a5c',
    letterbox: '#000000',
    text: '#f5f3ff',
    textMuted: '#b9c7e0',
    accent: '#ffcf4a',
    accent2: '#3df5ff',
    good: '#7dff8a',
    danger: '#ff5a5a',
    overlay: '#000000',
    buttonFill: '#123048',
    buttonStroke: '#3df5ff',
    // pond
    waterDeep: '#0b3352',
    waterShallow: '#2f8fb0',
    grass: '#6f9a48',
    grassDark: '#557a36',
    sand: '#d8c38c',
    tree: '#3f7a34',
    treeDark: '#2c5726',
    playerShirt: '#d9534f',
    playerHat: '#f0c860',
    reeds: '#4f8a3c',
    reedsDark: '#2e5a26',
    dock: '#8a5a33',
    dockDark: '#5e3b1f',
    line: '#eef2f5',
    bobberTop: '#ff3b3b',
    bobberBottom: '#ffffff',
    fishShadow: '#041a29',
    ripple: '#ffffff',
    castGuide: '#ffffff',
    // fight bar
    barTrack: '#0f2236',
    barFrame: '#e8d7b0',
    zone: '#7dff8a',
    progressLow: '#ff5a5a',
    progressHigh: '#7dff8a',
    card: '#14324c',
    mysteryFish: '#9fb3c8',  // fish icon in the fight bar (hidden species)
    spotBubble: '#e8fbff',
    shopRoof: '#a5432f',
    shopWall: '#e9d8b4',
  },

  font: 'system-ui, -apple-system, "Segoe UI", Roboto, sans-serif',

  audio: { masterVolume: 0.8, sfxVolume: 0.9, musicVolume: 0.45, musicUrl: null },

  juice: { shakeDecayPerSecond: 8, maxShake: 24, hitstopScale: 1, particleGravity: 700 },

  // ---- Gameplay tuning (all live-tunable) ----
  tuning: {
    player: {
      walkSpeed: 300,       // px per second
      cameraFollow: 6,      // higher = camera sticks closer to you
      minimapWidth: 150,
      shopRange: 150,       // how close you need to be to open the shop
    },
    cast: {
      minDrag: 30,          // px of drag before a cast counts
      powerScale: 2.2,      // drag length -> cast distance
      maxDistance: 520,     // max cast: where you stand matters!
      flightTime: 0.55,     // seconds in the air
      arcHeight: 120,
    },
    water: {
      openWaitMult: 1.5,    // open water: bites take this much longer
      hotWaitMult: 0.6,     // hot spots (bubbles): bites come this much faster
      hotRareMult: 2,       // hot spots: rare + legendary odds x this
      hotBigBonus: 0.4,     // hot spots: tilt toward bigger fish
      openJunkMult: 1.3,    // open water: a bit more junk
      pilingsRange: 170,    // water this close to a dock end counts as Dock Pilings
      shallowBelow: 0.25,   // depth < this = Shallows
      deepAbove: 0.6,       // depth > this = Deep Hole (between = Weed Bed)
    },
    spots: {
      radius: 80,           // cast within this of a hot spot to fish it
      catchesMin: 3,        // a spot gives this many catches...
      catchesMax: 6,        // ...before it moves
      lifeMin: 70,          // spots also drift away after this many seconds
      lifeMax: 140,
      respawnDelay: 5,
      minSpacing: 240,
    },
    bite: {
      waitMin: 3,           // seconds before something bites...
      waitMax: 9,           // ...random in this range
      twitchMin: 0.5,       // good twitch rhythm: this many seconds apart...
      twitchMax: 1.6,       // ...up to this
      twitchCut: 0.7,       // seconds a good twitch takes off the wait
      lureTwitchMult: 2,    // lures get this x the twitch bonus
      spamPenalty: 0.6,     // seconds added for twitching way too fast
      spamBelow: 0.3,
      nibblesMin: 1,
      nibblesMax: 3,
      nibbleGapMin: 0.45,
      nibbleGapMax: 1.1,
      biteWindow: 0.6,      // seconds to tap after the real bite
      perfectWindow: 0.18,  // tap this fast = perfect hook
      approachMin: 1.2,     // seconds a fish's shadow takes to swim in (the 'stop twitching' cue)
      approachMax: 2.2,
      approachDist: 170,    // how far away the shadow starts
    },
    fight: {
      trackHeight: 560,
      trackWidth: 74,
      zoneSize: 0.3,        // catch zone height (fraction of track), before rod bonus
      gravity: 1.7,         // how fast the zone falls when you let go
      lift: 3.4,            // how fast it rises while holding
      maxSpeed: 1.5,
      bounce: 0.35,         // bounce off the bottom
      progressStart: 0.3,
      perfectBonus: 0.15,
      progressGain: 0.3,    // per second while fish is in the zone
      progressLoss: 0.16,   // per second while it isn't (before rod bonus)
      weightDifficulty: 12, // extra difficulty for the heaviest fish of a species
      fishSpeedMin: 1.2,    // how fast the easiest fish chases its target
      fishSpeedMax: 4.5,    // ...and the hardest
      dartSpeed: 1.6,       // speed multiplier while a fish darts
      staminaDrain: 0.32,   // energy lost per second while fighting (÷ fish stamina)
      weightStamina: 0.8,   // the heaviest fish of a species get this much more stamina
      restTime: 2.2,        // seconds a tired fish rests before surging again
      restCalm: 0.25,       // how much it still moves while resting (0 = still)
      surgeEnergy: 0.55,    // energy it comes back with after resting
      restProgressBoost: 1.3, // reel faster while it's tired
    },
    economy: {
      trophyPercent: 0.85,  // top 15% weight for a species = trophy
      sizeSkew: 1.8,        // higher = big fish rarer (rods reduce this)
      valueExp: 0.6,        // sell price = value x (1 + weight)^valueExp  (lower = giants pay less)
    },
    haptics: 1,
  },

  // ---- Fish & junk (all numbers live-tunable) ----
  // rarity: common | uncommon | rare | legendary | junk
  // difficulty 0-100, dartiness 0-1 (sudden jumps), sinkBias 0-1 (pulls down)
  // stamina: how long it fights before tiring (1 = normal)
  // baitKey: small fish you can keep as live bait
  species: {
    bluegill: { name: 'Bluegill', rarity: 'common', color: '#e0a83e', minWeight: 0.2, maxWeight: 1.6, minLength: 4, maxLength: 10, value: 3, difficulty: 20, dartiness: 0.05, sinkBias: 0, stamina: 0.6, baitKey: 'liveBluegill' },
    perch: { name: 'Yellow Perch', rarity: 'common', color: '#d9c23a', minWeight: 0.2, maxWeight: 1.5, minLength: 5, maxLength: 12, value: 3, difficulty: 25, dartiness: 0.15, sinkBias: 0, stamina: 0.6, baitKey: 'livePerch' },
    crappie: { name: 'Crappie', rarity: 'common', color: '#b9c4c9', minWeight: 0.3, maxWeight: 2, minLength: 6, maxLength: 13, value: 4, difficulty: 28, dartiness: 0.1, sinkBias: 0.1, stamina: 0.7, baitKey: 'liveCrappie' },
    bass: { name: 'Largemouth Bass', rarity: 'uncommon', color: '#6f9a45', minWeight: 1, maxWeight: 9, minLength: 10, maxLength: 24, value: 6, difficulty: 45, dartiness: 0.35, sinkBias: 0, stamina: 1.0 },
    carp: { name: 'Common Carp', rarity: 'uncommon', color: '#b08a4a', minWeight: 3, maxWeight: 25, minLength: 14, maxLength: 32, value: 4, difficulty: 50, dartiness: 0.05, sinkBias: 0.5, stamina: 1.6 },
    catfish: { name: 'Channel Catfish', rarity: 'uncommon', color: '#8a7a68', minWeight: 2, maxWeight: 22, minLength: 14, maxLength: 34, value: 6, difficulty: 55, dartiness: 0.15, sinkBias: 0.45, stamina: 1.4 },
    trout: { name: 'Rainbow Trout', rarity: 'rare', color: '#d391b5', minWeight: 1, maxWeight: 8, minLength: 10, maxLength: 24, value: 12, difficulty: 60, dartiness: 0.55, sinkBias: 0, stamina: 1.1 },
    walleye: { name: 'Walleye', rarity: 'rare', color: '#c8b35a', minWeight: 1, maxWeight: 10, minLength: 12, maxLength: 28, value: 12, difficulty: 55, dartiness: 0.25, sinkBias: 0.2, stamina: 1.1 },
    pike: { name: 'Northern Pike', rarity: 'rare', color: '#5f8a5a', minWeight: 3, maxWeight: 20, minLength: 20, maxLength: 40, value: 14, difficulty: 70, dartiness: 0.6, sinkBias: 0, stamina: 1.3 },
    whiskers: { name: 'Old Whiskers', rarity: 'legendary', color: '#4a3f36', minWeight: 40, maxWeight: 75, minLength: 45, maxLength: 60, value: 25, difficulty: 85, dartiness: 0.2, sinkBias: 0.6, stamina: 2.2 },
    boot: { name: 'Old Boot', rarity: 'junk', color: '#6b4a2b', minWeight: 0.8, maxWeight: 2, minLength: 10, maxLength: 12, value: 1, difficulty: 5, dartiness: 0, sinkBias: 0.3, stamina: 0.2, junk: 'boot' },
    can: { name: 'Tin Can', rarity: 'junk', color: '#9aa5ad', minWeight: 0.1, maxWeight: 0.3, minLength: 4, maxLength: 5, value: 1, difficulty: 5, dartiness: 0, sinkBias: 0.2, stamina: 0.2, junk: 'can' },
    shades: { name: 'Lost Sunglasses', rarity: 'junk', color: '#222222', minWeight: 0.1, maxWeight: 0.2, minLength: 5, maxLength: 6, value: 20, difficulty: 5, dartiness: 0, sinkBias: 0, stamina: 0.2, junk: 'shades' },
  },

  rarityColors: {
    common: '#d6dde6',
    uncommon: '#7dff8a',
    rare: '#5ab8ff',
    legendary: '#ffb347',
    junk: '#a08f7a',
  },

  // ---- Water zones + hot spots ----
  // You can fish ANY water; the zone (by depth / near docks) picks the catch table.
  // Bubbles are rare hot spots in a zone: better odds, bigger fish, faster bites.
  // count = how many hot spots of that zone exist at once.
  spotTypes: {
    shallows: { name: 'Shallows', count: 1, depthMin: 0.05, depthMax: 0.25 },
    weeds: { name: 'Weed Bed', count: 1, depthMin: 0.25, depthMax: 0.6 },
    pilings: { name: 'Dock Pilings', count: 1, depthMin: 0, depthMax: 1 },
    deep: { name: 'Deep Hole', count: 1, depthMin: 0.62, depthMax: 1 },
  },
  // Base odds per zone (relative weights). Bait, rods and hot spots multiply these.
  spotTables: {
    shallows: { bluegill: 40, perch: 25, crappie: 8, carp: 10, bass: 5, boot: 5, can: 5, shades: 2 },
    weeds: { perch: 20, crappie: 22, bluegill: 10, bass: 25, pike: 8, carp: 5, boot: 5, can: 5 },
    pilings: { crappie: 28, bluegill: 18, bass: 22, catfish: 12, perch: 10, can: 6, shades: 4 },
    deep: { catfish: 32, walleye: 18, trout: 18, carp: 12, bass: 4, boot: 8, can: 6 },
    // (legendaries are NOT in these tables: they only appear during Legend Hunts)
  },

  // ---- Bait: shifts the odds, never guarantees ----
  // favors: multipliers on a species' odds (missing = 1). lure: 1 = permanent, twitch bonus.
  baits: {
    worms: { name: 'Worms', price: 0, pack: 0, infinite: 1, lure: 0, waitMult: 1,
      favors: { bluegill: 1.5, perch: 1.5, crappie: 1.2, catfish: 1.2, carp: 1.2, bass: 0.7, pike: 0.3, trout: 0.8, walleye: 0.8, whiskers: 0.2 } },
    minnows: { name: 'Minnows', price: 20, pack: 5, infinite: 0, lure: 0, waitMult: 1,
      favors: { crappie: 2, bass: 1.8, walleye: 2, pike: 1.8, trout: 1.5, bluegill: 0.5, perch: 0.7, carp: 0.3, whiskers: 0.6 } },
    crawfish: { name: 'Crawfish', price: 30, pack: 5, infinite: 0, lure: 0, waitMult: 1,
      favors: { bass: 2.2, catfish: 1.8, walleye: 1.5, carp: 1.2, bluegill: 0.3, perch: 0.5, crappie: 0.5, whiskers: 1 } },
    stinkbait: { name: 'Stink Bait', price: 30, pack: 5, infinite: 0, lure: 0, waitMult: 0.8,
      favors: { catfish: 3, carp: 2.5, whiskers: 2, bluegill: 0.3, perch: 0.3, crappie: 0.3, bass: 0.3, pike: 0.1, trout: 0.2, walleye: 0.4 } },
    spinner: { name: 'Spinner Lure', price: 150, pack: 0, infinite: 0, lure: 1, waitMult: 1.1,
      favors: { bass: 2, pike: 2.5, trout: 2.2, walleye: 1.4, crappie: 1, bluegill: 0.4, perch: 0.6, catfish: 0.2, carp: 0.1, whiskers: 0.1 } },
    liveBluegill: { name: 'Live Bluegill', price: 0, pack: 0, infinite: 0, lure: 0, waitMult: 0.9,
      favors: { bass: 2.5, pike: 2.5, catfish: 2, walleye: 1.5, whiskers: 4, bluegill: 0.1, perch: 0.2, crappie: 0.3, carp: 0.3, trout: 0.5 } },
    livePerch: { name: 'Live Perch', price: 0, pack: 0, infinite: 0, lure: 0, waitMult: 0.9,
      favors: { pike: 3, walleye: 3, bass: 2, catfish: 1.5, whiskers: 3, bluegill: 0.2, perch: 0.2, crappie: 0.2, carp: 0.3, trout: 0.6 } },
    liveCrappie: { name: 'Live Crappie', price: 0, pack: 0, infinite: 0, lure: 0, waitMult: 0.9,
      favors: { bass: 2.5, pike: 2.5, walleye: 2, catfish: 2, whiskers: 3.5, bluegill: 0.2, perch: 0.2, crappie: 0.2, carp: 0.3, trout: 0.5 } },
  },

  // ---- Tournaments ----
  tournament: {
    countdown: 60,          // seconds between signing up and the starting horn (prep time)
    payout: { first: 0.6, second: 0.25, third: 0.15 },
    rivalBiteMin: 10,       // seconds between rival bites (÷ skill)...
    rivalBiteMax: 22,
    rivalLandChance: 0.75,  // chance a rival lands a fish once hooked (x skill)
    rivalHotChance: 0.5,    // chance a rival heads for a hot spot when moving
    rivalStayMin: 40,       // seconds a rival fishes one place before moving
    rivalStayMax: 85,
    rivalWalkSpeed: 150,
    rivalCastMin: 140,      // how far rivals cast
    rivalCastMax: 320,
    keepAway: 200,          // rivals never fish within this of you or your bobber (no sabotage)
    talkEvery: 20,          // seconds between rival chatter
    podiumsForInvite: 3,    // top-3 finishes needed for the next venue's invite
    gearNudge: 0.5,         // rivals' rod moves this far toward your rod tier (0 = never, 1 = always match)
    skillPerRodTier: 0.12,  // + rival skill per rod tier you own above the event's baseline
    smartSpots: 12,         // spots a rival weighs when picking where to fish (rule-aware)
    finalMinute: 60,        // 'final minute' warning
    sightingEvery: 35,      // Legend Hunt: seconds between legend sightings
    legendRivalMult: 0.7,   // rivals' odds of hooking the legend vs yours (balance)
  },

  // ---- Legendary fish: ONLY catchable during a Legend Hunt, in their zone ----
  // chance = per bite in the right zone, x bait, x hot spot, x near the latest sighting
  legends: {
    whiskers: { zone: 'deep', baseChance: 0.025, hotMult: 2, sightingMult: 2.5, sightingRadius: 240,
      baitMult: { worms: 0.2, minnows: 0.6, crawfish: 1, stinkbait: 1.6, spinner: 0.1, liveBluegill: 3, livePerch: 2.5, liveCrappie: 3 } },
  },

  // Newspaper listings. venue 'home' = the pond. locked = not open yet.
  // rule: 'rotate' picks a random rule each edition from rules.
  events: {
    pondDerby: { name: 'Pond Derby', venue: 'home', venueName: 'Home Pond', rule: 'rotate', rules: ['biggest', 'bag5', 'species', 'variety'], fee: 25, bonus: 150, rivalsMin: 3, rivalsMax: 4, duration: 300, rivalSkill: 1.0, rivalRod: 'oldRod', locked: 0 },
    whiskersHunt: { name: 'Legend Hunt: Old Whiskers', type: 'legend', legend: 'whiskers', venue: 'home', venueName: 'Home Pond', rule: 'legend', fee: 50, bounty: 600, rivalsMin: 4, rivalsMax: 5, duration: 360, rivalSkill: 1.1, rivalRod: 'graphite', locked: 0 },
    countyOpen: { name: 'County Lake Open', venue: 'county', venueName: 'County Lake', rule: 'bag5', fee: 100, bonus: 600, rivalsMin: 5, rivalsMax: 5, duration: 300, rivalSkill: 1.25, rivalRod: 'graphite', locked: 1 },
    riverRun: { name: 'Cedar River Run', venue: 'river', venueName: 'Cedar River', rule: 'rotate', rules: ['biggest', 'species'], fee: 200, bonus: 1200, rivalsMin: 6, rivalsMax: 6, duration: 300, rivalSkill: 1.5, rivalRod: 'pro', locked: 1 },
  },

  ruleDefs: {
    biggest: { name: 'Big Fish', desc: 'Heaviest single fish wins' },
    bag5: { name: 'Bag of 5', desc: 'Your 5 heaviest fish add up' },
    species: { name: 'Species Hunt', desc: 'Total weight of {species} wins' },
    variety: { name: 'Variety', desc: 'Most different species wins' },
    legend: { name: 'Legend Hunt', desc: 'First to land {legend} wins the bounty' },
  },
  speciesHuntPool: ['bluegill', 'perch', 'crappie', 'bass', 'catfish'],

  // Rival anglers: skill ~1 = solid. Lines double as hints.
  rivals: [
    { name: 'Big Earl', shirt: '#3d6fb6', hat: '#c9452f', skill: 1.0, bait: 'stinkbait', lines: ['Stink bait out deep. Works every time.', "Them bubbles ain't the only place fish live, kid.", 'Catfish love the deep middle.'] },
    { name: 'Dottie Mae', shirt: '#b5578d', hat: '#f2e2b3', skill: 0.95, bait: 'minnows', lines: ['Minnows by the weeds. Bass just can\'t help it.', 'Patience, honey. Let \'em nibble.', 'Bubbles mean the good fish are home.'] },
    { name: 'Hank', shirt: '#4f7d3a', hat: '#5a4632', skill: 0.8, bait: 'worms', lines: ['Worms catch everything. Small everything.', 'Heard Old Whiskers only bites live bait.', 'Shallows are full of bluegill, if you like bluegill.'] },
    { name: 'Lil Jo', shirt: '#e08a2e', hat: '#2f3e57', skill: 0.9, bait: 'spinner', lines: ['Twitch it steady, like a heartbeat.', 'Bubbles move. Gotta move with \'em.', 'Pike hit spinners like a freight train.'] },
    { name: 'Professor Pike', shirt: '#5e5a7a', hat: '#d8d2c0', skill: 1.05, bait: 'liveBluegill', lines: ['Predators prefer live bait. Elementary.', 'Tired fish come in easy. Wait for the lull.', 'The dock posts hide more crappie than you\'d think.'] },
    { name: 'Dee Dee', shirt: '#2a8c8c', hat: '#f0c860', skill: 0.85, bait: 'crawfish', lines: ['Crawfish by the dock posts. Trust me.', 'Big shadow means big fish. Don\'t rush it.', 'Walleye like it deep and a little dark.'] },
  ],

  // ---- Rods: better odds and an easier fight, never a guarantee ----
  rods: {
    oldRod: { name: 'Old Rod', price: 0, zoneBonus: 0, lossMult: 1, rareMult: 1, bigBonus: 0 },
    graphite: { name: 'Graphite Rod', price: 600, zoneBonus: 0.05, lossMult: 0.85, rareMult: 1.4, bigBonus: 0.3 },
    pro: { name: 'Pro Rod', price: 2500, zoneBonus: 0.1, lossMult: 0.7, rareMult: 2, bigBonus: 0.7 },
  },

  debug: false,
  showFps: true,
  storageKey: 'tight-lines-proto',
};

export function logicalSize() {
  return CONFIG.orientation === 'portrait' ? CONFIG.portraitSize : CONFIG.landscapeSize;
}
