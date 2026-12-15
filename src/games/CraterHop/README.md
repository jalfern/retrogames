# CRATER HOP (#7423, slice 2 — the pods hatch crawlers)

A Moon Patrol (Atari, 1980)-style side-scroller rebuilt in code at cabinet
scale — our jeep, our pods, our disc, our crawlers, drawn at the original's
**320×180** with `imageSmoothingEnabled = false`. Slice 1 shipped the jeep,
the carvable terrain, the pods and the disc. Slice 2 ships the last law still
unimplemented in the issue: **the pod hatches a crawler that jumps at the
jeep.** Slice 3+ gaps are listed honestly below.

## The shape of the game

1. **The ground is the game.** Every pod blast, disc bomb and jeep death
   CARVES a crater into a seeded heightmap (160 samples across a 4096 px
   world, 8 px per sample). The terrain you jump from is the terrain the last
   explosion left. The jeep runs on the surface with a climb-rate limit; a
   crater wall slammed mid-fall is death; rims launch with the slope's kick;
   landings settle on a damped suspension.
2. **The pods erupt on a deterministic clock** (420-tick period from tick
   120), rise, aim at your *current* position, then fire. A pod fire hatches
   **one crawler** while the cap holds (4 alive). The pod's own fire period
   is 158 ticks, so the hatch schedule is literal: first crawler at tick 186,
   second at 344.
3. **The crawler tracks and leaps.** It walks the jeep along the heightmap at
   0.9 px/tick (snapped exactly to the surface — never floats over dips), and
   when it is within 56 px and its 54-tick leap cooldown is spent (and it is
   at least 20 ticks old, so freshly hatched crawlers do not instantly leap),
   it leaps with the jeep's own parabolic integration: takeoff 2.2/tick under
   gravity 0.12/tick², apex **21.28 px**, flight ~38 ticks. Contact kills:
   the crawler detonates on the jeep, and the bomb's law holds — invulnerabil-
   ity absorbs the kill, the crawler still dies.
4. **The cannon kills everything, differently.** Pods +100, disc +200,
   crawlers +150 — and only pods/bombs/jeep-deaths *carve*. A crawler's death
   is a mint flash (`kind: 'crawler'` boom, radius 8), never a blast: the
   carve law stays clean.

## Engine notes

- **`sim.js` is pure.** One fixed-timestep `step(gs, input)`; all randomness
  from the seed; the whole state is JSON-copyable. `stateHash` includes the
  crawler array, so two runs diverge the moment a crawler is off.
- **Crawler fields:** `{x, y, vx, vy, grounded, leapCd, birth, face, dead}`.
  Leap order mirrors the jeep's exactly: on the leap tick `vy` is set and the
  position integrates one velocity up; gravity applies from the tick *after*.
  Grounded crawlers re-snap `y = groundAt(terrain, x)` every tick, so tracking
  is exact over dips and rims.
- **Cull law:** crawlers share the bottom filter with shots and pods —
  `!dead && x > cam − 40 && x < cam + W + 120` — so a shot-killed crawler
  leaves the array in the same tick, keeping the cap honest.
- **The planner is the proof.** The attract autopilot hops grounded crawlers
  within 26 px and fires at crawlers within 180 px of level; the winnability
  proof (planners clear seeds 1–6) runs *through* crawler swarms, not around
  them.
- **Art:** the crawler is a mint bug — legs animate off `(tick >> 3) % 2`,
  they tuck mid-leap, and its single red eye faces the direction it tracks.
  The `crawlers` count rides `window.__craterhopTest` for the QA bots.

## Checks

`npm run craterhopcheck` — 44/44, plain Node, no browser. Crawler laws
proved against literal numbers derived from the rules (never imported
constants): hatch ticks 186/344, the 158-tick fire period, the cap, the
tracking law, the 21.28 px leap apex, contact kill both ways (lives /
invulnerability), cannon kill (+150, one kill, nothing carved), and the
winnability sweep through crawler fields. Six mutants, two of them new for
slice 2: gravity-off on the leap (`c.vy` no longer gains `GRAV`) and
contact-stop-killing (`c.dead` without `killJeep`).

## Honest gaps (slice 3+)

- **No crawler hatches before the first pod fires.** Moon Patrol's ground
  targets appear on their own schedule too; if we want early-game pressure
  we should add a ground-spawn law, not just more pods.
- **Crawlers do not climb walls well.** They snap to the heightmap exactly,
  so a deep crater traps them at the rim — which the planner can exploit.
  Fair enough, but it is a gap, not a design.
- **No crawler fleet escalation.** The cap is flat 4; the original ramps
  pressure per level. `nextLevel` currently resets everything the same way.
- **The disc ignores crawlers.** They pass through each other; a bomb landing
  on a crawler does nothing to it. Probably right, currently unproved.
- **Sound:** the leap and the contact use the shared tone/noise vocabulary;
  a dedicated crawler skitter is slice-3 polish.
