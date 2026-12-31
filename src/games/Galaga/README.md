# GALAGA

The arcade's scripted-swarm shooter (route `/galaga`). 224×288, fixed 60 Hz,
**zero `Math.random()` in the sim** — the entire game is a pure function of
`(state, input)`, which is what lets the harness audit it in plain Node.

## Look (ART.md Rule 1)

- **Remember seeing:** a hive of banded insects marching in formation under a
  violet nebula sky, and one white fighter that leaves a fading exhaust plume
  and a hull-smear when it strafes.
- **Technique:** integer-pixel `fillRect` sprites at 224×288, no smoothing;
  flat bodies with 1 px sheen tiers, never gradients on sprites. Every warm
  bee tier is separated by dark rows above and below, and wing sheen lives on
  the root column only — adjacent warm rows melt into one gold bar at the
  phone's non-integer ~1.7x upscale (#12702).
- **Palette and light:** deep-space void `#0d0828→#040309` with violet/indigo
  nebula wisps (never warm — the bee palette and pixel probes own the warm
  band). Carriers: hull white `#f4f4ff`, bee gold/orange, thruster cyan
  `#59f7ff`. The bonus set (stage 4+ pulse) adds three bands the winged cast
  does not own: crimson scorpion, violet stingray, magenta galaxian with a
  white-hot core. The far-star hue tiers (ice-blue, ice-white, gold, rose) are saturated at the source and their twinkle floors measured, so a 1px dot at the trough keeps its chroma on the mid-void — colored starlight, never slate dust at the phone's ~1.7x (#12702 residual 3, after #9422). Light source is the ships themselves (thrusters, canopy glass);
  there is no ground and no sun.
- **The one thing that gets real care:** the hero's exhaust (#8417) — a tiered
  plume that runs longer on the bright thruster frame, leans against travel,
  and trails ghost hull slices while strafing. The hero never leaves the sky
  empty.
- **Must not look like:** MISSILE BATTLE (a symmetric duel of intercept
  missiles on a flat field) and WWI DOGFIGHT (a side-view ace duel). GALAGA is
  a formation swarm against one bright hero, seen top-down, with the capture
  chain.
- **Ours:** the insect design, the flagship and the nebula sky are invented
  here in code; the named classic is the bar for feel, never a model sheet.

The whole point of this title is the contract between the four modules:

| File | Job | Who proves it |
|------|-----|---------------|
| `paths.js` | every enemy flight is a **named, sampled path** (`zig`, `swoop`, `loop`, `beam`, `carry`, `rejoin`, entries) | `galactcheck` PATH AUDIT — every path is sampled offline: continuity (step ≤ 9 px), entries land exactly on their slot, loops return to their anchor, one-ways exit the bottom |
| `waves.js` | the stage scripts (`SWARM / BOSSES / GUARD`) — cycled forever by the convoy loop — and formation math | audit + both harnesses |
| `sim.js` | one `step(gs, input)` — pure. Behavior tree `decide()` per enemy: **captive dives first → tractor beam (once/stage) → dive roster (cap climbs with the stage)** | `galactcheck` LIVE AUDIT (same path audit re-run on the *actual* per-tick positions of a real run), TREE PINS, mutation suite |
| `planner.js` | the autopilot: lane-margin dodging + lead-aim, **lateral only** (the fighter owns one band) | its proven run IS the attract-mode demo, replayed tick-for-tick through the real `step()` |

## The capture chain (the title's actual feature)

The red Flagship runs the `beam` path once per stage; inside the band the
fighter is **captured** (a life, but `escorts` grows). The next stage the
captured fighter flies as a *captive* in the hive's formation — diving first,
shooting at you — and every captive is **held by a Boss Galaga** that dives
with it (Namco 1981, #10768). Shoot **the boss mid-dive** and your fighter is
freed as a falling pod; catch it and you fly the **DOUBLE** (two fighters, two
shot pairs). Shoot **your own captive** and it is lost — a flat 500 (1,000 in
its dive), no pod; a boss shot down in formation frees nothing.
`galactcheck` runs the chain in Node (110 checks, 130 with the 10 mutants —
all ten die);
`galactplay` runs it in Chrome with **real key events only** (24 checks,
including steering into the visible beam by sampling the canvas the browser
actually painted).

## The HUD is code, not DOM (#5912)

The banner reads — `1UP` + score, `HIGH SCORE` centered, `STAGE` + wave
digit, the pulsing `X2`, reserves as mini fighter icons — are drawn by
`drawHud()` into the canvas' reserved top band at sim resolution: last in
`paint()`, **outside the shake transform** (cabinet furniture does not
shake), gated on `screen === 'play'` (the old DOM opacity gate). The glyphs
come from `font.js`, one 5×7 code-generated face blitted run-length; unknown
characters advance without throwing. The toast stays DOM — a
viewport-centered transient message, not a banner read.

`galactplay` re-contracted off `[data-hud="box"]` (the box is gone, pinned):
positive pixel signals per read (red `1UP`, hull-white score digits), a
state-tied life-row law (ship icons paint iff `lives > 1`, under a strict
hull-white predicate no star, nebula or enemy pixel reaches), and the
phone-width chrome clearance measured on the canvas band rect the reads sit
in. `galactcheck` pins the font itself: glyph shape, coverage of every HUD
string, no blank faces, `drawText` box containment.

## Rules that came from bugs

- **A dive never targets the wall columns.** `tx` is clamped to `[40, W-40]`
  or the autopilot (lateral-only) can be driven into an undodgeable corner.
- **The timer ends the stage, not the player** (classic rule): escaped bees
  re-form for the next assault.
- **The dive cap climbs with the convoy counter** (Namco 1981: "the number
  of attackers coming at you at any one time … is gradually increased") —
  two divers through the first loop, three from stage 5, four from stage 9.
  The turns keep their `periodFor` spacing, so a bigger sky is never a
  flood. Pinned by a live audit (a stage-5 sky holds exactly three, a
  stage-9 sky fills to four) and by mutants (`capEvery=inf` must flatten
  the climb; `diveMin=inf` must also make the audit *unable to observe any
  dive*, which is why the dive probe demands ≥3 dives before it can pass).
- **The convoy loop never ends (Namco 1981, #10716).** The stage scripts cycle
  and the run's stage counter climbs forever — "the set of four different
  Stages repeats over and over", the arcade's rule; a win screen was ours,
  never the original's. Death is the only ending, and the Hall of Fame records
  every run's score. `galactcheck` pins the turn: four clears read wave=1
  stage=5 (scripts cycle, the counter climbs) and no `win` ending exists.
- The heist lesson holds: the frame catch-up is capped at **250 ms of world
  per frame**, so a slow runner slows the world instead of skipping it.

## Honest gaps (scout round 1 — #10716, 2026-12-24, slot d)

Played as a player: attract on real keys, a desktop run on arrows + Space
(died like a player, 700 pts), the boss round under WATCH (flag + boss + bee
formation, the tractor beam at pt 726), a dead run to the game-over screen,
and the phone legs (390×844 tap-to-start with a FIRE tap that fires, 844×390
landscape). Zero page errors on every leg. Held against Namco's GALAGA (1981)
and the bar in docs/ART.md — what a player would notice is missing or wrong:

1. **The run ended at stage three — BUILT (#10716).** The original's convoy
   loop never ends: the stage set "repeats over and over" with faster, more
   numerous attacks as it climbs. Ours showed a win screen after GUARD. The
   scripts now cycle, the stage counter climbs forever, death is the only
   ending, and the Hall of Fame records every run.
2. **No Challenging Stage — BUILT (#10736).** Stage 3 — and every fourth
   after (7, 11, 15…) — is now the bonus stage: 40 bees fly five groups of
   eight (line / arc / wedge / column / ring) on sine "dances" and exit the
   far side without ever firing, holding or turning back. Each hit pays 100;
   clearing a group pays 1,000/1,500/2,000/3,000 as the challenge number
   grows; all 40 pays 10,000 PERFECT. The stage also passes through the
   player harmlessly (a scoring round, not a threat) and the wave cycle
   advances as usual on clear — the banner reads `CHALLENGING STAGE n` only
   for this mode.
3. **The hive never grows — BUILT (#10889).** The original: "the number of
   attackers coming at you at any one time … is gradually increased", with
   faster, trickier patterns (crossfire, corner traps, circling up from
   behind). Ours committed at most two divers on every stage forever —
   stage 6 played like stage 1. The roster cap now climbs with the convoy
   counter (`capFor`): two through the first loop — the feel is untouched —
   three from stage 5, four from stage 9, and at the top rung the
   even-column Butterfly joins the boss tier's circling loop, the
   original's "circling up from behind". Turns keep their `periodFor`
   spacing, so a bigger sky is never a flood; corner traps stay out by the
   wall-column rule (an undodgeable corner is not a game). `galactcheck`
   pins the ladder, a live stage-5 sky holding exactly three, a stage-9
   sky filling to four, the circling rule, and a `capEvery=inf` mutant
   that must flatten the climb.
4. ~~**No bonus ships.**~~ SHIPPED (#10761): the arcade awarded a bonus
   fighter at 20,000 points (dip-switch dependent) and then every
   60,000–80,000. The sim now does the same — +1 fighter at 20,000, then
   every 70,000 (the middle of the documented range), capped at the same
   five the rescue pod caps at, with a fanfare and a gold BONUS! blink on
   the reserves row. `galactcheck` pins both thresholds and proves each
   crossing pays exactly one ship.
5. ~~**Rescue shoots your own fighter.**~~ SHIPPED (#10768): the original
   frees your captured fighter by destroying the Boss Galaga that took it,
   while it dives with yours; shooting the captured fighter itself loses it
   (500/1,000 pts, no rescue). The sim now does the same — every captive is
   paired with a boss at stage build, the pair dives together, the boss shot
   mid-dive frees the pod, and shooting the captive pays the flat 500/1,000
   and drops nothing.
6. ~~**No transforms.**~~ SHIPPED (#10768 item 2): from stage 4 the hive pulses
   its front line out of formation — once per stage, at the first tick past pt
   300 where the three row-0 bees nearest the field centre (cols 3–5) are all
   holding — along a synchronized break-off arc (the `pulse` path), each
   transformed at the path's midpoint into the three-ship bonus set: scorpion
   (1,000) / stingray (2,000) / galaxian (3,000), left to right. The set pays
   its flat rungs — no additive dive bonus, the issue gives one number per
   ship — and the galaxian tier arrives armored (hp 2). A Challenging Stage
   carries no formation: neither pulses. Each rung owns a band and a silhouette
   the winged cast does not have — crimson pincers and a curling stinger, a
   violet glide-disk with a barbed tail, a magenta dart with a white-hot core —
   in the same rim→face→sheen stroke language. `galactcheck`'s TRANSFORM
   section pins the gate, the set order, the seating, one-pulse-per-stage, the
   rungs and the armor, with four mutants of its own.
7. ~~**The roster and score table are ours.**~~ SHIPPED (#10768): the
   Butterfly (Ulysses) tier is in the hive from the second convoy script on
   (jade wings, the bee's flap cadence — 80/160), and the mid-tier boss pays
   the arcade's 150/400 — 800/1,600 while it still holds a LIVE captive (the
   escort ladder; a freed captive returns it to 150/400). Dive rungs are
   additive, so the TOTALS read the arcade's table: bee 50/100, butterfly
   80/160, boss 150/400. The Flagship rung stays ours (400/800) until a
   scout supplies the arcade's number.

## Honest gaps (scout round 2 — #12909, 2026-12-31, slot e)

Played as a player: attract dwell, a full run on real keys to the game-over
card (died like a player at 950), the Challenging Stage leg (five groups of
eight on sine dances), the DOUBLE leg (DebugKit grant, the volley in flight,
and a body-slam probe of the pair's economy), an armored-enemy leg (a flag
took a `hit` event and showed nothing), and the phone legs (390×844
tap-to-start, a stick drag that moved the fighter 112→169; 844×390
landscape). Zero page errors on every leg. Held against Namco's GALAGA (1981):

1. **The double was not the arcade's pair — BUILT (#12909).** This README's
   capture-chain section claims "two fighters, two shot pairs", but the
   shipped double was one fighter with blinking wing pods, a volley stacked
   in a single column, one narrow hitbox — and a hit cost a LIFE (the scout's
   body-slam probe: double, hit, lives 5→4, dead). The arcade docks the
   rescued fighter one hull beside the live one: the pair is twice as wide
   (the risk), one shot leaves each hull, and "a hit on a dual fighter costs
   one ship, not a life". Now: two full hulls on the same cadence, both
   trailing exhaust; the volley leaves one shot per hull, side by side (cap
   exact at four); enemy shots, dives and fallers check BOTH hull centres, so
   a shot down the middle is cover — the width is the trade; a hit blows the
   struck hull (burst + sweep + shake) and the survivor carries on at its own
   x with the sky cleared and a breath of grace, no life lost; the beam takes
   whichever hull stands in it and breaks the pair. `galactcheck`'s PAIR
   section pins the volley, the exact cap, the two hitboxes and the one-ship
   law.
2. **Armored enemies took their hits in silence — BUILT (#12911).** The Boss
   (hp 2), the Flagship (hp 4) and the armored galaxian (hp 2) each survive
   the first shot — the sim raises a `hit` event (verified in play: a flag
   took one at tick 214 and the sprite never changed) — but nothing answered
   it: no sound, no flash, no color state, and a player who shoots a boss
   twice saw the identical sprite both times. Now the armor answers, in the
   fleet's own stroke language: a metal clank over an impact tick, cold-blue
   sparks at the impact point, the struck hull white-hot for `HIT_FLASH`
   ticks — and the wound persists, cracks in the family's dark rim plus
   embers in the family's danger red accumulating per hit taken (one stage on
   the boss and the galaxian rung, three on the flagship), pinned to static
   hull pixels so the flap cadence never swims them off the hull. The boss
   tier stays blue-family by design — no green→blue gradient, no bee-gold, no
   butterfly-jade; `galactcheck`'s ARMOR section pins the event, the wound
   stages, the flash and the palette law, with an `hp.boss=1` mutant proving
   the pin can go red.

## Verify

```bash
npm run galactcheck          # Node: paths, live audit, tree, chain, mutants (~2 s)
npm run galactcheck -- --mutate   # + 14 mutants that MUST die
npm run galactplay           # Chrome, real keys (needs `npm run dev`)
npm run lint:galaga
```

`__galagaTest` (dev only): `probe()` (positions, band x, pt, evLog),
`start()`, `hash()`, `setup({wave, player, lives, score})` — `score` sets the
score to just under a bonus threshold so a real crossing can be played
(#10761).

## Galaga

**GALAGA** (`/galaga`) is the scripted-swarm shooter: every enemy flight is a
**named sampled path** (`paths.js`) so the harness can audit dives offline —
continuity ≤9 px/step, entries landing on their slot, loops closing. The sim
(`sim.js`) is pure `(state, input)` with zero `Math.random()`; the behavior
tree is pinned by live audit (captive dives first, beam once/stage, the
dive cap climbing with the stage). The title's feature is the capture chain: Flagship's tractor beam →
captive escort next stage, paired with a Boss Galaga → shoot the boss
mid-dive → catch the freed fighter for the DOUBLE. Attract mode replays the
autopilot's proven run tick-for-tick. Deep
notes in **[`src/games/Galaga/README.md`](src/games/Galaga/README.md)**; verify
with `npm run galactcheck` (in the `static` CI gate) and `npm run galactplay`.
