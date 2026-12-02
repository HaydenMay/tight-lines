// ============================================================
//  CONFIG — every tunable value lives here.
//  Press ` (backtick) or add ?debug to the URL for the live
//  tuning panel. "Copy values" copies your tweaks as JSON.
// ============================================================

export const CONFIG = {
  title: 'TIGHT LINES',          // working title
  tagline: 'A cozy fishing game',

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
    skin: '#e9b98f',
    pants: '#3d4b6e',
    boots: '#3a2616',
    trunk: '#6b4626',
    foam: '#eaf8ff',
    shopTrim: '#f5e6c4',
    lodgeWall: '#9c7a55',
    lodgeRoof: '#5a4636',
    boards: '#7a5a3a',
    windowGlow: '#ffe7a3',
    shopWindow: '#9fd8ef',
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

  audio: {
    masterVolume: 0.8, sfxVolume: 0.9, musicVolume: 0.45, musicUrl: null,
    // background bed: lapping water + birds
    ambient: { volume: 0.5, water: 0.22, waterCutoff: 520, waveRate: 0.18, waveDepth: 0.6, birds: 0.05, birdEvery: [4, 12] },
  },

  // Game sound effects (synth presets; all live-tunable). wave: sine|square|triangle|sawtooth|noise
  // noise extras: filter lowpass|bandpass|highpass, cutoff -> cutoffEnd, q.  notes: [semitones] + gap = arpeggio
  sounds: {
    cast:    { wave: 'noise', dur: 0.32, vol: 0.22, filter: 'bandpass', cutoff: 900, cutoffEnd: 3200, q: 1.4, attack: 0.08 },
    plop:    { wave: 'sine', freq: 520, freqEnd: 130, dur: 0.14, vol: 0.45 },
    splash:  { wave: 'noise', dur: 0.45, vol: 0.35, filter: 'lowpass', cutoff: 2600, cutoffEnd: 300 },
    twitch:  { wave: 'triangle', freq: 340, freqEnd: 260, dur: 0.05, vol: 0.3 },
    nibble:  { wave: 'sine', freq: 700, freqEnd: 420, dur: 0.06, vol: 0.3 },
    bite:    { wave: 'sine', freq: 240, freqEnd: 70, dur: 0.22, vol: 0.6 },
    hook:    { wave: 'square', freq: 220, freqEnd: 660, dur: 0.16, vol: 0.28 },
    reel:    { wave: 'square', freq: 1500, freqEnd: 1100, dur: 0.025, vol: 0.12 },
    snap:    { wave: 'noise', dur: 0.12, vol: 0.4, filter: 'highpass', cutoff: 3000, cutoffEnd: 6000 },
    escape:  { wave: 'triangle', freq: 330, freqEnd: 110, dur: 0.5, vol: 0.3 },
    catch:   { wave: 'triangle', freq: 523, dur: 0.12, vol: 0.3, notes: [0, 4, 7], gap: 0.07 },
    fanfare: { wave: 'square', freq: 523, dur: 0.16, vol: 0.22, notes: [0, 4, 7, 12, 7, 12], gap: 0.09 },
    junk:    { wave: 'sawtooth', freq: 180, freqEnd: 120, dur: 0.25, vol: 0.2 },
    coin:    { wave: 'square', freq: 988, dur: 0.08, vol: 0.2, notes: [0, 5], gap: 0.07 },
  },

  juice: { shakeDecayPerSecond: 8, maxShake: 24, hitstopScale: 1, particleGravity: 700 },

  // ---- Gameplay tuning (all live-tunable) ----
  tuning: {
    player: {
      walkSpeed: 300,       // px per second
      cameraFollow: 6,      // higher = camera sticks closer to you
      minimapWidth: 150,
      shopRange: 150,       // how close you need to be to open the shop
      rowSpeed: 220,        // boat speed (px/s)
      boardRange: 140,      // how close to a dock end to board/dock the boat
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
  // ---- Look: art knobs (all live-tunable) ----
  look: {
    personScale: 1,       // size of anglers
    treeLift: 1.1,        // how far canopies sit above the trunk base (x radius)
    foamAlpha: 0.35,      // shoreline foam strength (0 = off)
    foamSpacing: 34,      // px between foam bits
    sparkles: 26,         // twinkles on the water near the camera
    glintAlpha: 0.07,
  },

  // How each fish looks on the catch card. body = height vs length.
  // pattern: bars | stripes | spots | speckles | saddles | line | scales | scutes
  fishLooks: {
    bluegill:   { body: 0.62, pattern: 'bars', patternColor: '#5c6b2e', belly: '#f08a3a', tail: 'round' },
    perch:      { body: 0.4, pattern: 'bars', patternColor: '#4f5a1e', belly: '#f2e7a8', fin: '#e8743a' },
    crappie:    { body: 0.52, pattern: 'speckles', patternColor: '#3c4650', belly: '#eef2f4' },
    bass:       { body: 0.42, pattern: 'line', patternColor: '#2f4a22', belly: '#e9efcf', mouth: 'big' },
    carp:       { body: 0.48, pattern: 'scales', patternColor: '#7d5f2c', belly: '#e8cf8e', whiskers: true },
    catfish:    { body: 0.32, pattern: 'spots', patternColor: '#4a4036', belly: '#ece4d8', whiskers: true, head: 'flat', tail: 'fork' },
    trout:      { body: 0.36, pattern: 'spots', patternColor: '#4b3a3f', belly: '#f4f1e8', stripe: '#f06d8f' },
    walleye:    { body: 0.32, pattern: 'saddles', patternColor: '#6d5f2a', belly: '#f2ecd2', eye: 'big', fin: '#c9a64a' },
    pike:       { body: 0.26, pattern: 'spots', patternColor: '#d8e6b0', belly: '#e9efd8', head: 'long', finBack: true },
    whiteBass:  { body: 0.46, pattern: 'stripes', patternColor: '#6f7a84', belly: '#f6f8fa' },
    smallmouth: { body: 0.42, pattern: 'bars', patternColor: '#6a5428', belly: '#efe2bd', eye: 'red' },
    muskie:     { body: 0.25, pattern: 'bars', patternColor: '#5d6e4c', belly: '#eef0dc', head: 'long', finBack: true },
    sturgeon:   { body: 0.24, pattern: 'scutes', patternColor: '#4b4842', belly: '#d8d3c8', whiskers: true, head: 'long', tail: 'shark' },
    whiskers:   { body: 0.34, pattern: 'spots', patternColor: '#2c2520', belly: '#bfb3a2', whiskers: true, head: 'flat', tail: 'fork', scars: true },
    duchess:    { body: 0.27, pattern: 'bars', patternColor: '#6f7f4a', belly: '#f4f0d2', head: 'long', finBack: true, crown: true },
  },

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
    whiteBass: { name: 'White Bass', rarity: 'common', color: '#cfd6dc', minWeight: 0.5, maxWeight: 3, minLength: 8, maxLength: 16, value: 4, difficulty: 30, dartiness: 0.3, sinkBias: 0, stamina: 0.8, venue: 'county' },
    smallmouth: { name: 'Smallmouth Bass', rarity: 'uncommon', color: '#a48a4a', minWeight: 1, maxWeight: 7, minLength: 10, maxLength: 22, value: 8, difficulty: 55, dartiness: 0.5, sinkBias: 0, stamina: 1.1, venue: 'county' },
    muskie: { name: 'Muskellunge', rarity: 'rare', color: '#8fa07a', minWeight: 8, maxWeight: 40, minLength: 30, maxLength: 54, value: 16, difficulty: 78, dartiness: 0.5, sinkBias: 0.1, stamina: 1.6, venue: 'county' },
    sturgeon: { name: 'Lake Sturgeon', rarity: 'rare', color: '#6e6a62', minWeight: 15, maxWeight: 90, minLength: 40, maxLength: 70, value: 10, difficulty: 70, dartiness: 0.05, sinkBias: 0.7, stamina: 2, venue: 'county' },
    whiskers: { name: 'Old Whiskers', rarity: 'legendary', color: '#4a3f36', minWeight: 40, maxWeight: 75, minLength: 45, maxLength: 60, value: 25, difficulty: 85, dartiness: 0.2, sinkBias: 0.6, stamina: 2.2 },
    duchess: { name: 'The Duchess', rarity: 'legendary', color: '#b8c48a', minWeight: 55, maxWeight: 80, minLength: 58, maxLength: 66, value: 30, difficulty: 88, dartiness: 0.6, sinkBias: 0.1, stamina: 2.4, venue: 'county' },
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

  // County Lake's tables (same zones, different fish)
  countyTables: {
    shallows: { bluegill: 25, perch: 20, whiteBass: 15, smallmouth: 10, bass: 10, carp: 8, boot: 6, can: 6, shades: 2 },
    weeds: { bass: 22, smallmouth: 15, pike: 12, muskie: 3, crappie: 15, perch: 12, boot: 5, can: 5 },
    pilings: { crappie: 25, smallmouth: 18, bass: 15, catfish: 12, whiteBass: 12, can: 6, shades: 4 },
    deep: { walleye: 25, trout: 15, catfish: 18, sturgeon: 4, muskie: 4, whiteBass: 10, boot: 6, can: 4 },
  },

  // ---- Venues: each is its own lake ----
  // circles = lake shape (union of circles), docks: first dock = main dock (hut + start + boat launch)
  // license: price to unlock (needs the invite: podiumsForInvite top-3 finishes). boatRental: price per visit (0 = none)
  venues: {
    home: { name: 'Home Pond', blurb: 'Your home base. Tackle shop, derbies, Old Whiskers.', world: { w: 1700, h: 3000 }, center: { x: 850, y: 1300 }, maxDepthDist: 380,
      circles: [{ x: 850, y: 1300, r: 520 }, { x: 600, y: 860, r: 330 }, { x: 1120, y: 900, r: 260 }, { x: 1100, y: 1700, r: 360 }, { x: 620, y: 1760, r: 270 }, { x: 380, y: 1330, r: 200 }],
      docks: [{ dir: 'south', along: 0, length: 300 }, { dir: 'west', along: -420, length: 150 }, { dir: 'east', along: 380, length: 220 }],
      tables: 'spotTables', hutLabel: "GRANDPA'S LODGE", lodge: 1, hut: { w: 460, h: 270, gap: 90, lift: 230 }, license: 0, boatRental: 0, trees: 70, reeds: 90, lilies: 22, seed: 1234, locked: 0 },
    county: { name: 'County Lake', blurb: 'Big water. Rent a row boat to reach the deep middle. Home of The Duchess.', world: { w: 2600, h: 3500 }, center: { x: 1300, y: 1700 }, maxDepthDist: 520,
      circles: [{ x: 1300, y: 1700, r: 780 }, { x: 900, y: 1050, r: 450 }, { x: 1750, y: 1100, r: 420 }, { x: 1700, y: 2350, r: 500 }, { x: 850, y: 2300, r: 420 }, { x: 520, y: 1700, r: 300 }, { x: 2080, y: 1700, r: 320 }],
      docks: [{ dir: 'south', along: -150, length: 260 }, { dir: 'west', along: -500, length: 180 }, { dir: 'north', along: 250, length: 200 }, { dir: 'east', along: 400, length: 160 }],
      tables: 'countyTables', hutLabel: 'BAIT & BOATS', hut: { w: 170, h: 130, gap: 120 }, license: 400, boatRental: 40, spotMult: 2, trees: 120, reeds: 150, lilies: 40, seed: 777, locked: 0 },
    river: { name: 'Cedar River', blurb: 'Current, rapids and jumpers. Coming soon.', locked: 1 },
  },

  // ---- Lodge art palette (cozy, Animal Crossing-ish). All live-tunable. ----
  lodgeArt: {
    outline: 0.38,          // how dark outlines are vs. their fill
    logs: '#d39a62', logsAlt: '#c98d5a', worn: '#9a8c7c',
    roof: '#d9674f', roofAlt: '#4f9b8f', wornRoof: '#7d6d63',
    trim: '#fff4dc', door: '#5aa89a', door2: '#e48a5a',
    glow: '#ffe7a6', sign: '#f2d39b', plank: '#a07b56',
    tarp: '#4d8fd6', chimney: '#c98a6a', smoke: '#ffffff',
    yard: 'rgba(205,235,150,.55)', path: '#eadcb5', weeds: '#6f9a4a',
    bush: '#5fbf5a', flowerBox: '#b0784a',
    flowers: ['#ff8fa3', '#ffd35c', '#ffffff', '#b9a3ff', '#ff9f6b'],
    awning1: '#e85d5d', awning2: '#fff4dc',
    boatWall: '#e8d6b0', boatRoof: '#5b8fbf',
    glass: 'rgba(200,240,245,.55)', water: '#4fb6c4',
    lanterns: ['#ffd35c', '#ff8fa3', '#9fe3e0', '#ffb36b'],
  },

  // ---- Grandpa's Lodge: the spine. Rooms cost cash + a fish bundle and unlock gameplay. ----
  // bundle items: { key: speciesKey | group: groupKey, n: count, min: min weight lb }
  lodge: {
    stationRange: 75,      // how close you need to be to a lodge spot to use it
    villagerSpeed: 0.35,   // how lively the locals wander
    villagerShirts: ['#e98aa4', '#7cc576', '#8fb8ff', '#f2c94c', '#c79bf2'],
    villagerHair: ['#6b4a2e', '#e8c36a', '#3b2a20', '#c46a3a', '#9a9a9a'],
    // Shown on the ending screen (set tipUrl to '' to hide the tip button)
    tipText: 'Enjoyed Tight Lines? A tip on itch helps a ton.',
    tipUrl: 'https://haydenmay.itch.io/tight-lines/purchase',
    // The last note, found when every room is restored
    ending: [
      'Tucked behind the last loose board, you find one more note.',
      'Kiddo,',
      "If you're reading this, the lodge is full of life again. Lights on, guests on the porch, fish in the tanks. I always figured you'd be the one to do it.",
      "The fish are still out there. They always will be. Go say hello for me.",
      'Tight lines,',
      'Grandpa',
    ],
    howTo: [
      'Tap to walk. Drag back and release to cast.',
      'Wait for the bite (ignore the nibbles), then tap to hook it.',
      'Hold to reel and keep the fish inside the green bar. Ease off when it gets tired.',
      'KEEP good catches in your cooler. Locals, guests and rooms all want fish.',
      "Restore Grandpa's lodge room by room: walk up to the front door.",
      'Read the PAPER for tournaments. Win your way to new lakes and legends.',
    ],
    letter: [
      'Kiddo,',
      "If you're reading this, the lodge is yours now. I know she's not much to look at anymore. The shop's been shut for years, the boathouse leaks, and the cabins are full of raccoons.",
      "Fix her up, one catch at a time. Folks around the pond will tell you what they need. Keep the good ones in the cooler.",
      "And if you ever meet Old Whiskers, tell him I said hello.",
      'Tight lines,',
      'Grandpa',
    ],
    coolerSlots: 6,                       // starting cooler size
    coolers: [                            // cooler upgrades (sold in the Tackle Shop)
      { name: 'Big Cooler', slots: 10, price: 200, shopLevel: 1 },
      { name: 'Huge Cooler', slots: 16, price: 700, shopLevel: 2 },
    ],
    board: { slots: 3, refresh: 120, rewardMult: 2, rewardBonus: 15, minChance: 0.4, minFrac: 0.3, maxCount: 3 },
    requesters: ['Marge from the diner', 'Coach Ray', 'The Hendersons', 'Mrs. Pell', 'Tiny', 'Pastor Jim', 'Old Gus', 'The Scouts'],
    // Aquarium tanks: stock one live fish of each species. A full tank gives its perk.
    // perk types: boardSlots (+N request board slots), cooler (+N cooler slots), tip (guests tip ×(1+N))
    tanks: {
      panfish: { name: 'Panfish Tank', keys: ['bluegill', 'perch', 'crappie', 'whiteBass'], perk: { type: 'boardSlots', amount: 1, text: '+1 request board slot' } },
      predator: { name: 'Predator Tank', keys: ['bass', 'smallmouth', 'pike', 'walleye', 'trout'], perk: { type: 'tip', amount: 0.5, text: 'Guests tip 50% more' } },
      bottom: { name: 'Bottom Tank', keys: ['catfish', 'carp', 'sturgeon'], perk: { type: 'cooler', amount: 3, text: '+3 cooler slots' } },
    },
    trophyLegends: ['whiskers', 'duchess'],
    // Boat gear, sold in the lodge shop once the Boathouse is restored
    boatGear: {
      motor: { name: 'Trolling Motor', price: 450, speedMult: 1.7, desc: 'Your boat moves 1.7× faster' },
      finder: { name: 'Fish Finder', price: 650, maxDepthFt: 32, desc: 'Shows depth, water type and what usually bites there' },
    },
    // Guests stay in the cabins and ask for bigger, pickier catches than the board
    guests: {
      arriveEvery: 60,       // seconds until an empty cabin gets a new guest
      stay: 480,             // seconds a guest stays (play time)
      requestsPerStay: 2,
      rewardMult: 3, tip: [10, 60], minFrac: 0.45,
      roster: [
        { name: 'Dot & Walt', shirt: '#e98aa4', hair: '#d9d9d9', hello: 'We drove up for the sunsets. And the fish fry!', likes: { group: 'panfish' } },
        { name: 'Chef Remy', shirt: '#f4f1ea', hair: '#3b2a20', hello: 'My special tonight needs something fresh from the lake.', likes: { keys: ['bass', 'walleye', 'trout', 'smallmouth', 'whiteBass'] } },
        { name: 'Professor Ana', shirt: '#7cc576', hair: '#6b4a2e', hello: 'I study big fish. The bigger the better!', big: true },
        { name: 'The Kowalskis', shirt: '#8fb8ff', hair: '#e8c36a', hello: 'The kids have never seen a real catfish up close!', likes: { group: 'bottom' } },
        { name: 'Lucky Lou', shirt: '#f2c94c', hair: '#c46a3a', hello: "I heard there's something huge out in the deep...", likes: { rarity: ['uncommon', 'rare'] }, big: true },
        { name: 'Scout Troop 12', shirt: '#c79bf2', hair: '#6b4a2e', hello: "We're earning our fishing badges! Can you help?", likes: { group: 'panfish' }, count: 3 },
      ],
    },
    groups: {
      panfish: { name: 'panfish', keys: ['bluegill', 'perch', 'crappie', 'whiteBass'] },
      predator: { name: 'predator fish', keys: ['bass', 'pike', 'walleye', 'smallmouth', 'muskie', 'trout'] },
      bottom: { name: 'bottom feeders', keys: ['catfish', 'carp', 'sturgeon'] },
    },
    rooms: {
      tackle: {
        name: 'Tackle Shop',
        levels: [
          { cost: 150, bundle: [{ key: 'bluegill', n: 2 }, { key: 'perch', n: 1 }, { key: 'bass', n: 1, min: 1.5 }],
            unlocks: 'Crawfish, Stink Bait, Spinner, Graphite Rod, Big Cooler' },
          { cost: 1000, bundle: [{ key: 'walleye', n: 1 }, { key: 'pike', n: 1, min: 5 }, { group: 'bottom', n: 2, min: 6 }],
            unlocks: 'Pro Rod, Huge Cooler' },
        ],
        styles: [
          { name: 'Classic Pine', wall: '#d39a62', trim: '#fff4dc', roof: '#4f9b8f', awning: '#e85d5d' },
          { name: 'Lake Blue', wall: '#9fc5dc', trim: '#ffffff', roof: '#4f7fb8', awning: '#5fb3d9' },
          { name: 'Forest Green', wall: '#bccb8e', trim: '#fff4dc', roof: '#4f8f5a', awning: '#f2a65a' },
        ],
      },
      boathouse: {
        name: 'Boathouse', requires: { tackle: 1 },
        blurb: 'Your own boat at every lake, plus boat gear.',
        levels: [
          { cost: 450, bundle: [{ key: 'catfish', n: 1, min: 3 }, { key: 'bass', n: 2, min: 2 }, { key: 'crappie', n: 2 }],
            unlocks: 'Your own row boat at every lake, boat gear in the shop' },
        ],
      },
      aquarium: {
        name: 'Aquarium & Trophy Wall', requires: { boathouse: 1 },
        blurb: 'Stock tanks with live catches. Hang your legends on the wall.',
        levels: [
          { cost: 650, bundle: [{ key: 'pike', n: 1, min: 3 }, { key: 'walleye', n: 1 }, { key: 'trout', n: 1 }],
            unlocks: 'Fish tanks to stock (each full tank gives a perk) + the Trophy Wall' },
        ],
      },
      cafe: {
        name: 'Caf\u00e9 & Cabins', requires: { boathouse: 1 },
        blurb: 'Guests come to stay, and they all want fish.',
        cabins: [0, 2, 3],   // guests at once, by level
        levels: [
          { cost: 900, bundle: [{ group: 'panfish', n: 4 }, { key: 'catfish', n: 2 }, { key: 'trout', n: 1 }],
            unlocks: 'Guests come to stay (2 cabins)' },
          { cost: 1800, bundle: [{ key: 'walleye', n: 2, min: 4 }, { key: 'pike', n: 1, min: 8 }, { group: 'bottom', n: 2, min: 10 }],
            unlocks: 'A third cabin (3 guests at once)' },
        ],
      },
    },
  },

  // ---- Bait: shifts the odds, never guarantees ----
  // favors: multipliers on a species' odds (missing = 1). lure: 1 = permanent, twitch bonus.
  baits: {
    worms: { shopLevel: 0, name: 'Worms', price: 0, pack: 0, infinite: 1, lure: 0, waitMult: 1,
      favors: { bluegill: 1.5, perch: 1.5, crappie: 1.2, catfish: 1.2, carp: 1.2, bass: 0.7, pike: 0.3, trout: 0.8, walleye: 0.8, whiskers: 0.2, whiteBass: 1.3, smallmouth: 0.7, muskie: 0.2, sturgeon: 1 } },
    minnows: { shopLevel: 0, name: 'Minnows', price: 20, pack: 5, infinite: 0, lure: 0, waitMult: 1,
      favors: { crappie: 2, bass: 1.8, walleye: 2, pike: 1.8, trout: 1.5, bluegill: 0.5, perch: 0.7, carp: 0.3, whiskers: 0.6, whiteBass: 1.8, smallmouth: 1.8, muskie: 1.5, sturgeon: 0.5 } },
    crawfish: { shopLevel: 1, name: 'Crawfish', price: 30, pack: 5, infinite: 0, lure: 0, waitMult: 1,
      favors: { bass: 2.2, catfish: 1.8, walleye: 1.5, carp: 1.2, bluegill: 0.3, perch: 0.5, crappie: 0.5, whiskers: 1, smallmouth: 2.5, sturgeon: 1.2 } },
    stinkbait: { shopLevel: 1, name: 'Stink Bait', price: 30, pack: 5, infinite: 0, lure: 0, waitMult: 0.8,
      favors: { catfish: 3, carp: 2.5, whiskers: 2, bluegill: 0.3, perch: 0.3, crappie: 0.3, bass: 0.3, pike: 0.1, trout: 0.2, walleye: 0.4, sturgeon: 2.5, muskie: 0.1, whiteBass: 0.3, smallmouth: 0.3 } },
    spinner: { shopLevel: 1, name: 'Spinner Lure', price: 150, pack: 0, infinite: 0, lure: 1, waitMult: 1.1,
      favors: { bass: 2, pike: 2.5, trout: 2.2, walleye: 1.4, crappie: 1, bluegill: 0.4, perch: 0.6, catfish: 0.2, carp: 0.1, whiskers: 0.1, muskie: 2.5, whiteBass: 1.8, smallmouth: 1.8, sturgeon: 0.1 } },
    liveBluegill: { name: 'Live Bluegill', price: 0, pack: 0, infinite: 0, lure: 0, waitMult: 0.9,
      favors: { bass: 2.5, pike: 2.5, catfish: 2, walleye: 1.5, whiskers: 4, bluegill: 0.1, perch: 0.2, crappie: 0.3, carp: 0.3, trout: 0.5 , muskie: 3, smallmouth: 2, sturgeon: 0.5} },
    livePerch: { name: 'Live Perch', price: 0, pack: 0, infinite: 0, lure: 0, waitMult: 0.9,
      favors: { pike: 3, walleye: 3, bass: 2, catfish: 1.5, whiskers: 3, bluegill: 0.2, perch: 0.2, crappie: 0.2, carp: 0.3, trout: 0.6 , muskie: 3, smallmouth: 2, sturgeon: 0.5} },
    liveCrappie: { name: 'Live Crappie', price: 0, pack: 0, infinite: 0, lure: 0, waitMult: 0.9,
      favors: { bass: 2.5, pike: 2.5, walleye: 2, catfish: 2, whiskers: 3.5, bluegill: 0.2, perch: 0.2, crappie: 0.2, carp: 0.3, trout: 0.5 , muskie: 3, smallmouth: 2, sturgeon: 0.5} },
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
    duchess: { zone: 'weeds', baseChance: 0.02, hotMult: 2, sightingMult: 2.5, sightingRadius: 260,
      baitMult: { worms: 0.1, minnows: 1.5, crawfish: 0.8, stinkbait: 0.1, spinner: 2.5, liveBluegill: 3, livePerch: 3.5, liveCrappie: 3 } },
    whiskers: { zone: 'deep', baseChance: 0.025, hotMult: 2, sightingMult: 2.5, sightingRadius: 240,
      baitMult: { worms: 0.2, minnows: 0.6, crawfish: 1, stinkbait: 1.6, spinner: 0.1, liveBluegill: 3, livePerch: 2.5, liveCrappie: 3 } },
  },

  // Newspaper listings. venue 'home' = the pond. locked = not open yet.
  // rule: 'rotate' picks a random rule each edition from rules.
  events: {
    pondDerby: { name: 'Pond Derby', venue: 'home', venueName: 'Home Pond', rule: 'rotate', rules: ['biggest', 'bag5', 'species', 'variety'], fee: 25, bonus: 150, rivalsMin: 3, rivalsMax: 4, duration: 300, rivalSkill: 1.0, rivalRod: 'oldRod', locked: 0 },
    whiskersHunt: { name: 'Legend Hunt: Old Whiskers', type: 'legend', legend: 'whiskers', venue: 'home', venueName: 'Home Pond', rule: 'legend', fee: 50, bounty: 600, rivalsMin: 4, rivalsMax: 5, duration: 360, rivalSkill: 1.1, rivalRod: 'graphite', locked: 0 },
    countyOpen: { sponsorMult: 2.5, bigLb: 9, name: 'County Lake Open', venue: 'county', venueName: 'County Lake', rule: 'rotate', rules: ['bag5', 'biggest', 'species', 'variety'], huntPool: ['whiteBass', 'smallmouth', 'bass', 'walleye', 'crappie'], fee: 100, bonus: 600, rivalsMin: 5, rivalsMax: 5, duration: 300, rivalSkill: 1.25, rivalRod: 'graphite', requires: 'county' },
    duchessHunt: { name: 'Legend Hunt: The Duchess', type: 'legend', legend: 'duchess', venue: 'county', venueName: 'County Lake', rule: 'legend', fee: 120, bounty: 1500, rivalsMin: 5, rivalsMax: 6, duration: 420, rivalSkill: 1.3, rivalRod: 'graphite', requires: 'county' },
    riverRun: { name: 'Cedar River Run', venue: 'river', venueName: 'Cedar River', rule: 'rotate', rules: ['biggest', 'bag5'], fee: 200, bonus: 1200, rivalsMin: 6, rivalsMax: 6, duration: 300, rivalSkill: 1.5, rivalRod: 'pro', requires: 'river' },
  },

  // Tournament sponsors: show up once the Tackle Shop is restored (the lodge is on the map).
  // goal: podium (top 3) | species (catch one) | big (one fish over lb) | count (land n fish). bonus × event sponsorMult
  sponsors: {
    unlockRoom: 'tackle', chance: 0.8,
    list: [
      { name: 'Reel Deal Tackle', goal: 'podium', bonus: 120 },
      { name: 'Lakeside Bait Co.', goal: 'species', bonus: 80 },
      { name: "Big Bob's Boats", goal: 'big', lb: 4, bonus: 100 },
      { name: "Marge's Diner", goal: 'count', n: 6, bonus: 70 },
    ],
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
    graphite: { shopLevel: 1, name: 'Graphite Rod', price: 600, zoneBonus: 0.05, lossMult: 0.85, rareMult: 1.4, bigBonus: 0.3 },
    pro: { shopLevel: 2, name: 'Pro Rod', price: 2500, zoneBonus: 0.1, lossMult: 0.7, rareMult: 2, bigBonus: 0.7 },
  },

  debug: false,
  showFps: true,
  storageKey: 'tight-lines-proto',
};

export function logicalSize() {
  return CONFIG.orientation === 'portrait' ? CONFIG.portraitSize : CONFIG.landscapeSize;
}
