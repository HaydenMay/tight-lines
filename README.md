# Tight Lines — fishing prototype

**Play:** https://haydenmay.github.io/tight-lines/ (on iPhone: Share → Add to Home Screen, which keeps your save safe and runs full-screen)

Walk the shore of a lake, cast into fishing spots, and see what bites.
Built on the jam template (plain HTML/JS, no build step, portrait, phone-first).

## How it plays

1. **Walk:** tap anywhere to walk (you stop at the water's edge). Docks let you walk over the water. Minimap top-right.
2. **Fish anywhere.** The water's zone (shallows, weeds, deep, dock pilings) decides what lives there. **Bubbles are hot spots:** faster bites, more rare and bigger fish. They aren't labeled, so learn what's where:
   - **Shallows:** bluegill, perch, carp... and junk
   - **Weed Bed:** perch, crappie, bass, pike
   - **Dock Pilings:** crappie, bass, catfish
   - **Deep Hole:** catfish, walleye, trout (and, only during a Legend Hunt, *Old Whiskers*)
   Spots move after a few catches (or after a while), RuneScape-style.
3. **Cast:** drag back and release. The guide line turns **green** when you're aiming into a spot.
4. **Wait + twitch:** tap to twitch. The lure doesn't move, but a good rhythm (about 1 per second, green ring) makes fish bite sooner. Spamming (red ring) slows things down. Lures get 2× the twitch bonus.
5. **Bite:** when a fish gets interested, its **shadow swims in and bubbles rise**: stop twitching. Nibbles are harmless (tapping does nothing). When it plunges ("!"), tap fast. A really fast tap = perfect hook. Bigger shadow = bigger fish.
6. **Fight:** you don't know what's on the line. Hold to raise the green bar and keep the fish inside it. Fish have **stamina**: they tire out and calm down (reel faster then), then surge again. Big fish last longer.
7. **Catch card:** species, rarity, length + weight. **SELL** it, or for small fish **USE AS BAIT**: live bait is the best way to catch big predators and Old Whiskers.

## Grandpa's Lodge (the goal)

Grandpa left you his run-down lodge by the main dock. Bring it back one catch at a time:
- On a catch card, tap **KEEP** to put the fish in your **cooler** (6 slots; bigger coolers in the shop). Cards say when a fish is **wanted** somewhere.
- Walk up to a spot at the lodge: the **front door** (restore rooms), the **request board**, the **tackle counter**, **your cooler** (the red one), or the **boathouse doors**. Each opens the lodge panel on its tab:
  - **ROOMS:** restore rooms with cash plus a fish bundle (Tackle Shop → Boathouse → Café & Cabins). The **Tackle Shop** stocks better bait, rods and coolers; the **Boathouse** gives you your own boat at every lake plus boat gear (Trolling Motor, Fish Finder); the **Café & Cabins** bring guests who sit on the patio and pay well for the fish they want (walk up and TALK to them). The **Aquarium** (left side of the lodge) has tanks to stock with one live fish of each kind; full tanks give perks. Its **Trophy Wall** shows your mounted legends.
  - **BOARD:** locals post fish requests that pay much better than selling. New ones show up a couple of minutes after you fill one.
  - **COOLER:** your kept fish (you can sell them here too).
  - **SHOP:** bait, rods and coolers. What's in stock depends on the Tackle Shop's level.
- The line under your money always shows your next goal.

## Tournaments (PAPER button)

Once the Tackle Shop is open, events can have a **sponsor** that pays a bonus for a goal (top 3, a certain fish, a big fish, or landing 6 fish).

Open **The Tackle Times** to see upcoming events. Enter the **Pond Derby** ($25): after a 1-minute prep countdown, you get 5 minutes against rival anglers who fish the lake with you. The rule changes every edition (Big Fish, Bag of 5, Species Hunt, Variety).

**Legend Hunt: Old Whiskers** ($50): legendary fish only appear during hunts. Watch for sightings (swirls, minimap marker), fish the deep water nearby (live bait helps), and be the first to land him for the $600 bounty. Mount him as a trophy. The live leaderboard shows the standings, and the top 3 split the prize pool. Rivals' chatter has hints.

## Venues (MAP button)

Other venues unlock with an **invite** (3 top-3 finishes) plus a **license**. **County Lake** ($400 license) is bigger and deeper, with 4 docks and twice the hot spots. It has new fish (White Bass, Smallmouth, Muskie, Sturgeon) and its own events: the **County Lake Open** and **Legend Hunt: The Duchess**. At the **Bait & Boats** hut you can rent a **row boat** for the visit: walk to the end of the main dock, tap **BOARD BOAT**, row anywhere, and **DOCK BOAT** to walk again. **Cedar River** is coming soon.

## Bait & rods (Lodge → SHOP, or the County hut)

Bait and rods shift the odds, never guarantee:
- **Worms** (free, unlimited): panfish
- **Minnows / Crawfish / Stink Bait:** packs of 5, each favors different fish
- **Spinner Lure:** permanent, twitching counts double, predators love it
- **Live Bluegill / Perch / Crappie:** from your own catches, the predators' favorite
- **Graphite / Pro Rod:** bigger catch zone, slower escape, more rare and bigger fish

Bait is used up when a fish is hooked. Tap the BAIT button to switch bait.

## Tuning

Everything is in `src/config.js`: species, spot catch tables, venues, events, bait multipliers, rods, bite timing, fight physics, colors, art knobs (`look`, `fishLooks`), and sounds (`sounds`, `audio.ambient`).
Live panel: **`** (backtick) or `?debug` in the URL.

## Files

```
src/config.js            all tunable values
src/scenes/game.js       the lake: explore → cast → wait → fight → reveal (+ shop, journal)
src/fishing/lake.js      lake shape (union of circles), depth, docks, shop, scenery, terrain
src/fishing/spots.js     fishing spots (spawn, deplete, move)
src/fishing/loot.js      what's on the line (spot × bait × rod odds)
src/fishing/inventory.js money, bait, rods, journal, cooler, lodge (saved)
src/fishing/lodge.js     Grandpa's lodge: cooler, room bundles/restores, request board
src/fishing/fight.js     the catch bar
src/fishing/draw.js      all drawing (no image files)
```

## Saves

Progress saves automatically in your browser. For a backup, open **Journal → COPY SAVE** and keep the code somewhere. **LOAD SAVE** restores it (or moves it to another device).

## Deploying

Every push to `main` deploys to GitHub Pages automatically (`.github/workflows/pages.yml`).

Run locally: `python3 -m http.server 8000`, then open http://localhost:8000
