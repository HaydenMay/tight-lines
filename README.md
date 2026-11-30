# Tight Lines — fishing prototype

**Play:** https://haydenmay.github.io/tight-lines/ (on iPhone: Share → Add to Home Screen, which keeps your save safe and runs full-screen)

Walk the shore of a lake, cast into fishing spots, and see what bites.
Built on the jam template (plain HTML/JS, no build step, portrait, phone-first).

## How it plays

1. **Walk:** tap anywhere to walk (you stop at the water's edge). Docks let you walk over the water. Minimap top-right.
2. **Find a spot:** bubbling patches on the water. Each type has its own catch table:
   - **Shallows:** bluegill, perch, carp... and junk
   - **Weed Bed:** perch, crappie, bass, pike
   - **Dock Pilings:** crappie, bass, catfish
   - **Deep Hole:** catfish, walleye, trout... and *Old Whiskers* (legendary)
   Spots move after a few catches (or after a while), RuneScape-style.
3. **Cast:** drag back and release. The guide line turns **green** when you're aiming into a spot.
4. **Wait + twitch:** tap to twitch. The lure doesn't move, but a good rhythm (about 1 per second, green ring) makes fish bite sooner. Spamming (red ring) slows things down. Lures get 2× the twitch bonus.
5. **Bite:** small bobs are nibbles, so don't tap yet. A shadow rises under your bobber, and bigger shadows mean bigger fish. When it plunges ("!"), tap fast. A really fast tap = perfect hook.
6. **Fight:** you don't know what's on the line. Hold to raise the green bar and keep the fish inside it.
7. **Catch card:** species, rarity, length + weight. **SELL** it, or for small fish **USE AS BAIT**: live bait is the best way to catch big predators and Old Whiskers.

## Bait & Tackle (the hut by the main dock)

Bait and rods shift the odds, never guarantee:
- **Worms** (free, unlimited): panfish
- **Minnows / Crawfish / Stink Bait:** packs of 5, each favors different fish
- **Spinner Lure:** permanent, twitching counts double, predators love it
- **Live Bluegill / Perch / Crappie:** from your own catches, the predators' favorite
- **Graphite / Pro Rod:** bigger catch zone, slower escape, more rare and bigger fish

Bait is used up when a fish is hooked. Tap the BAIT button to switch bait.

## Tuning

Everything is in `src/config.js`: species, spot catch tables, bait multipliers, rods, bite timing, fight physics, colors.
Live panel: **`** (backtick) or `?debug` in the URL.

## Files

```
src/config.js            all tunable values
src/scenes/game.js       the lake: explore → cast → wait → fight → reveal (+ shop, journal)
src/fishing/lake.js      lake shape (union of circles), depth, docks, shop, scenery, terrain
src/fishing/spots.js     fishing spots (spawn, deplete, move)
src/fishing/loot.js      what's on the line (spot × bait × rod odds)
src/fishing/inventory.js money, bait, rods, journal (saved)
src/fishing/fight.js     the catch bar
src/fishing/draw.js      all drawing (no image files)
```

## Saves

Progress saves automatically in your browser. For a backup, open **Journal → COPY SAVE** and keep the code somewhere. **LOAD SAVE** restores it (or moves it to another device).

## Deploying

Every push to `main` deploys to GitHub Pages automatically (`.github/workflows/pages.yml`).

Run locally: `python3 -m http.server 8000`, then open http://localhost:8000
