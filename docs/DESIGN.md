# Tight Lines — Design

> Living design doc. Decisions here came from planning sessions with Hayden (Nov 30, 2026).
> Build from this. If something in the code disagrees with this doc, this doc wins (or update it).

## The pitch

**A phone-first fishing career: climb from the local pond derby to the pro tour, hunting the legendary fish of every water you visit.**

- Platform: browser, phone-first (portrait), installable via Add to Home Screen. Hosted on GitHub Pages.
- Session length: one tournament ≈ one sitting (5 minutes), plus free fishing in between.

## Pillars

1. **Every catch is a surprise.** You never know exactly what's on the line until you land it. Spot, bait and rod shift the odds; nothing is guaranteed.
2. **Stakes make choices matter.** Tournaments cost money to enter and pay the top 3. Bait, spot and timing decisions should feel meaningful because losing costs something.
3. **New places, new strategies.** Higher tiers aren't harder numbers. They're new venues with new mechanics (current, night, depth, boats) that change how you fish.
4. **Hands-on, always.** The player is always doing something: reading the water, twitching, hooking, fighting. No idle waiting.
5. **Tunable everything.** Every number and color lives in `src/config.js` and the live tuning panel.

## Home base

- **The home pond is your base.** Tackle shop, low-level free fishing, and (later) a row boat for the bigger lake.
- **The Tackle Times (newspaper)** lists upcoming tournaments: venue, rule, entry fee, prize pool, number of rivals. You pick which one to enter. (Later this could become a social-media-style feed.)
- **Signing up starts a countdown** (prep time). Meanwhile you walk around, shop, scout and fish. Then the horn sounds and the event begins.
- Tournaments happen at their venue. The **Pond Derby** is held at the home pond; other venues (County Lake, Cedar River, ...) need an invite + license.

## Core loops

### Moment to moment: one catch
1. **Walk** the shore (tap to walk). Angled top-down camera.
2. **Cast anywhere** (drag back + release). You can fish any water.
3. **Wait + twitch.** A good twitch rhythm makes bites come sooner. Twitching never pulls the lure in.
4. **Bite cue.** When a fish gets interested, a **shadow visibly swims in and bubbles rise** under the bobber. That's the signal to stop twitching.
5. **Nibbles are harmless.** Taps during nibbles do nothing (no "too early" penalty). Only the real bite matters: tap fast to hook (very fast = perfect hook = head start).
6. **Fight (Stardew bar + RDR2 stamina).** The species stays hidden ("???"). Fish have **stamina**: they thrash hard at first, then **tire out and bounce less** in rest phases, then surge again. Big fish take longer to tire. Keep it readable, never annoying.
7. **Catch card:** species, rarity, length + weight → **SELL** or (small fish) **USE AS BAIT**.

### Session: tournaments
- **5 minutes**, timed.
- **Entry fee → prize pool, top 3 paid** (~60% / 25% / 15%; tunable).
- **Rotating rules.** Any rule can appear at any tier. Rules are *per event*, not per tier:
  - Biggest single fish
  - Heaviest bag of 5 (bigger catches replace your smallest)
  - Species hunt (only one species counts)
  - Variety (most different species; total weight breaks ties). Replaced "Most fish", which rewarded spamming small catches.
  - (later) rarity points, night events, weather conditions
- **Rivals fish the lake with you** (see below). A live leaderboard updates as anyone weighs in.
- **Number of rivals is set per tournament** (part of the event's rules), not fixed by tier.

### Between tournaments: free fishing
- **No-stakes fishing** at any unlocked venue: catch and sell to raise entry fees, scout the water, gather live bait, hunt the venue's legendary.
- Shop (bait, lures, rods; later boats and gear).

### Legend Hunts (newspaper event)
- **Legendary fish are never in normal catch tables or tournaments.** They're only catchable during a **Legend Hunt**.
- A legend is **sighted** periodically (big shadow + swirl, minimap marker, rivals shout about it). Fishing its zone near the latest sighting, at a hot spot, with the right bait (live bait best) raises the per-bite odds.
- **Race:** you and the other hunters all go for it. **First to land it wins the bounty**; the hunt ends immediately. Nobody lands it = "got away... this time."
- Legend catch card: **SELL** or **MOUNT IT** (trophy, shown with ★ in the journal).

### Economy
- Fish value grows **gently** with size: `value × (1 + weight)^0.6`, so giants don't break the game.
- **Tournaments are the main income**; shop items are priced as real goals (Graphite $600, Pro $2,500).

### Meta: career
- **Venue unlocks need both:** place in a tier's tournaments to earn the **invite**, then **buy the license** with money.
- **Journal:** collection of every species and junk item, with best weight and length.
- **Legendary fish per venue** (e.g. Old Whiskers at the pond): a long-term hunt during free fishing.

## Fishing spots: hints, not answers

- **All water is fishable.** Open water uses a catch table based on depth/area (shallows, weeds, deep...).
- **Bubbles are rare hot spots:** better odds and richer tables (more rares, bigger fish). They drain after a few catches and move elsewhere.
- **Bubbles are NOT labeled.** The player learns what's where by experience, the journal and rival hints.

## Rival anglers

- **They're on the lake with you:** visible characters walking the shore, casting, and occasionally **visibly pulling in fish**. Their catches post to the leaderboard.
- **They fish anywhere** (not limited to bubbles) and can find things in different spots, just like the player. They can fish hot spots too (which drains them).
- **No sabotage.** They never interfere with the player directly (no taking the spot the player is standing in, no tangling lines, etc.).
- **Strength = event tier + a nudge toward your gear.** Each event sets rival skill and rod; if your rod is better, rivals get partway there too.
- **Rule-aware:** rivals weigh several spots by what the current rule rewards (where the hunted species lives, deep water for big-fish events, the latest legend sighting).
- **Tension:** lead-change alerts, a final-minute warning, live headlines.
- **Why they matter:** pressure (named rivals weighing in beats "target: 6.2 lb"), memorable goals ("beat Earl"), and **hints through trash talk** ("Earl swears by stink bait out deep") that teach the game without tutorials.
- **Looks:** procedural characters (portrait + name + one trait). Candidate source: the Producers character generator.
- Rival AI is simulated, not a real player: their catch rate and size come from tunable skill values, nudged by where they're standing.

## Tiers & venues (draft)

The difference between tiers is **new places and strategies**, not just bigger numbers.

| Tier | Venue | What's new |
|---|---|---|
| 1 | Local Pond (current lake) | Basics: walking, casting, spots, bait, fights |
| 2 | County Lake | Bigger water, rental boat or long docks, deeper fish |
| 3 | River | Current drags your line; fish hold behind rocks; jumpers |
| 4 | Night / weather events | Some fish only bite at night or in rain; lantern |
| 5 | Coast / Deep Sea | Owned boat, sonar, big-game fights, championship |

Boats arrive at the higher tiers, as part of venues and tournaments.

## Art direction

- **Start with polished flat vector art** drawn in code: clean shapes, bold color, soft shadows, with the quality of a premium mobile game. Revisit after Milestone 1.
- **Camera: angled top-down (3/4 view)**, like Stardew/RuneScape. You see the angler's front; the shore has depth; casting stays easy.
- Free tools only, no paid assets or services.
- Sound matters (ambient water and birds, a satisfying reel click, a splash on the bite).

## Milestones

### Milestone 1: Feel + one tournament  ✅ built Nov 30, 2026
1. **Bite cue + harmless nibbles:** an approaching shadow and rising bubbles; nibble taps ignored; no "too early."
2. **Fish anywhere:** open-water catch tables by depth; bubbles become unlabeled rare hot spots.
3. **Stamina fights:** fish tire out and bounce less in rest phases, surge again, big fish last longer. All tunable per species.
4. **One 5-minute tournament at the pond:** entry fee, rotating rule, rivals walking the lake and visibly catching fish, live leaderboard, top-3 payout, results screen.
5. Free fishing stays available for earning entry fees.

### Milestone 1.5: Balance pass + Legend Hunt  ✅ built Nov 30, 2026
- Economy rebalance, Variety rule, tougher rule-aware rivals, alerts, Legend Hunt + trophies.

### Milestone 2: County Lake + look & sound  ✅ built Dec 1, 2026
- **Venues:** MAP screen; travel between venues (not during an event). County Lake unlocks with the invite (3 top-3 finishes) + a $400 license.
- **County Lake:** about 2× the water, deeper middle, twice the hot spots, 4 docks, a "Bait & Boats" hut. New fish: White Bass, Smallmouth Bass, Muskellunge, Lake Sturgeon; legendary **The Duchess** (weed beds).
- **Rental row boat** ($40 per visit at County): board at the main dock end, row anywhere on the water, fish from the boat, dock it again to walk.
- **Events:** County Lake Open ($100, rivals on Graphite rods, tougher) and Legend Hunt: The Duchess ($120, $1500 bounty). The paper shows one "locked" teaser per locked venue.
- **Look:** standing 3/4 anglers (legs, torso, hat, rod hand; seated in the boat), trees with trunks that sort in front of/behind you, a hut with a front wall/windows/door, dock posts, lapping shoreline foam and water twinkles. Every fish species has its own shape and markings (`CONFIG.fishLooks`).
- **Sound:** an ambient water bed with slow swells and the odd bird, plus new cast/plop/nibble/bite/hook/reel/snap/catch/fanfare/coin sounds. All presets live in `CONFIG.sounds` / `CONFIG.audio.ambient` and are live-tunable.

### Milestone 2.5: Next up (ideas)
- Owning a boat (vs renting) and a boat tournament.
- Fish icons in the Journal; weather/time-of-day tint.

### Milestone 3: Second venue (River)
- Current mechanic, new species, new legendary.

### Later
- Night/weather, deep sea, sponsors, more rules.

## Open questions
- Rival personalities: how much trash talk / hints, and how often?
- Does the player see rivals' exact weights live, or only on weigh-in?
- Legendary fish: free-play only, or can one appear in a tournament?
- Exact entry fees and prize pools per tier (tune by playtest).

## Decision log
- Nov 30, 2026: Tournaments are the spine; rotating rules per event; 5 min; entry fee + top-3 payout, plus no-stakes free fishing.
- Nov 30, 2026: Rivals live on the lake, fish anywhere, visible catches, leaderboard, no sabotage; count set per tournament.
- Nov 30, 2026: Fish anywhere; bubbles = unlabeled rare hot spots (hints, not answers).
- Nov 30, 2026: Bite cue (shadow + bubbles) and harmless nibbles; stamina fights.
- Nov 30, 2026: Unlocks need invite (placing) AND license (money).
- Nov 30, 2026: Art = polished flat vector, angled top-down camera, to start.
- Nov 30, 2026: Legendaries move to Legend Hunts (race, first to land wins bounty + trophy); Variety replaces Numbers Game; rivals scale by event tier + nudge toward your gear; fish pay less, upgrades cost more.
- Nov 30, 2026: Home pond = home base; tournaments are picked from a newspaper (The Tackle Times); sign-up starts a prep countdown; row boat later for the lake.
- Dec 1, 2026: County Lake shipped as the second venue (invite + license); the row boat is a per-visit rental there; look + sound pass done.
