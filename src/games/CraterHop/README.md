# CRATER HOP (#7423, slice 3 — the ground opens on its own clock)

A Moon Patrol (Irem, 1982)-style side-scroller rebuilt in code at cabinet
scale — our jeep, our pods, our disc, our crawlers, our vents, drawn at the
original's **320×180** with `imageSmoothingEnabled = false`. Slice 1 shipped
the jeep, the carvable terrain, the pods and the disc. Slice 2 shipped the
crawlers the pods hatch. Slice 3 ships the vent law — honest gap #1: **the
ground spawns on a clock of its own**, so the first crawler is alive at tick
120, 66 ticks before the first pod fire ever lands. Slice 4+ gaps are listed
honestly below.

## The shape of the game

1. **The ground is the game.** Every pod blast, disc bomb and jeep death
   CARVES a crater into a seeded heightmap (160 samples across a 4096 px
   world, 8 px per sample). The terrain you jump from is the terrain the last
   explosion left. The jeep runs on the surface with a climb-rate limit; a
   crater wall slammed mid-fall is death; rims launch with the slope's kick;
   landings settle on a damped suspension.
2. **The vents open ahead of you on a clock of their own** (first warn at
   tick 48, then every 260 — independent of both enemy clocks). A vent WARNS
   55 ticks — a dark bulge, a pulsing crack, dust — then erupts 18 ticks and
   a crawler climbs out. Placement is arithmetic off the vent counter
   (90–229 px ahead), so the schedule is literal and seed-independent. The
   cap law is honest: at warn-end, if 4 crawlers are alive the vent fizzles —
   no fifth crawler, and the fizzle is silent. **Vents never carve:** an
   opening is not a blast, and the carve law stays clean.
3. **The pods erupt on a deterministic clock** (420-tick period from tick
   120), rise, aim at your *current* position, then fire. A pod fire hatches
   **one crawler** while the cap holds. The pod's own fire period is 158
   ticks, so the hatch schedule is literal: first pod crawler at tick 186,
   second at 344 — interleaved with the vents' 120 and 380.
4. **The crawler tracks and leaps.** It walks the jeep along the heightmap at
   0.9 px/tick (snapped exactly to the surface — never floats over dips), and
   when it is within 56 px and its 54-tick leap cooldown is spent (and it is
   at least 20 ticks old), it leaps with the jeep's own parabolic integration:
   takeoff 2.2/tick under gravity 0.12/tick², apex **21.28 px**, flight ~38
   ticks. Vent-born crawlers obey the same laws from the tick they are born.
   Contact kills: the crawler detonates on the jeep, and the bomb's law holds
   — invulnerability absorbs the kill, the crawler still dies.
5. **The cannon kills everything, differently.** Pods +100, disc +200,
   crawlers +150 — and only pods/bombs/jeep-deaths *carve*. You cannot shoot
   the moon: a vent's answers are the 55-tick warn and the crawler after it
   surfaces. A crawler's death is a mint flash (`kind: 'crawler'` boom,
   radius 8), never a blast.

## Engine notes

- **`sim.js` is pure.** One fixed-timestep `step(gs, input)`; all randomness
  from the seed; the whole state is JSON-copyable. `stateHash` includes the
  vent array (x, phase, t), so two runs diverge the moment a vent is off.
- **Vent fields:** `{x, phase: 'warn'|'erupt', t, done?}`. The phase machine
  mirrors the pods' exactly — same off-by-one shape: warn ends at `t > 54`
  (55 warn ticks), the crawler is out at `t > 17` (18 erupt ticks), first
  crawler at 48 + 55 + 18 − 1 = **tick 120**. The cap check runs at warn-end,
  so a fizzle is decided by state the sim already holds — no new rng, no
  hidden clock.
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
  proof (planners clear seeds 1–6, ending on ONE life) runs *through* vent
  and pod swarms together, and every run is asserted to have faced hatches.
- **Art:** the vent warn is a swelling dark mound with a pulsing amber crack
  and deterministic dust; the erupt shows the crawler's mint body climbing
  through the opened mouth with a dust ring at the rim. The crawler's legs
  animate off `(tick >> 3) % 2`, they tuck mid-leap, and its single red eye
  faces the direction it tracks. `vents` and `crawlers` counts ride
  `window.__craterhopTest` for the QA bots.
- **Sound:** the ground opening is a low sweep; every crawler birth (pod or
  vent) is a thud + a dedicated skitter — honest gap #5's skitter shipped
  with this slice.

## Checks

`npm run craterhopcheck` — 66/66 with `--mutate`, plain Node, no browser.
Vent laws proved against literal numbers derived from the rules (never
imported constants): warn at 48 (none at 47), erupt phase at 102, crawler
alive at 120 (not 119), placement arithmetic 130/187/244 for an idle jeep,
the interleaved hatch schedule 120/186/344/380, the cap fizzle (four alive →
no fifth, silent, nothing carved), the vent crawler's 21.28 px leap arc, and
determinism (same seed → same vents, same hash). Winnability: 6/6 seeds
cleared through the vent swarm, every run asserted to have hatched. Eight
mutants, two of them new for slice 3: the ground never opens (vent push
removed) and the vent cap is a suggestion (cap check removed — the fifth
crawler spawns).

## Honest gaps (slice 4+)

- **Crawlers do not climb walls well.** They snap to the heightmap exactly,
  so a deep crater traps them at the rim — which the planner can exploit.
  Fair enough, but it is a gap, not a design.
- **No crawler fleet escalation.** The cap is flat 4 and the vent period is
  flat 260; the original ramps pressure per level. `nextLevel` currently
  resets everything the same way.
- **The disc ignores crawlers.** They pass through each other; a bomb landing
  on a crawler does nothing to it. Probably right, currently unproved.
- **Sound:** the leap itself is still silent — the birth skitter and the
  eruption thud shipped, but a crawler in full flight makes no sound.
  Slice-4 polish.
- **Vents far ahead open off-screen.** A vent at +229 px spawns past the
  right edge; the player sees its last ~30 warn ticks rather than all 55.
  The pods share the property, but a warn that begins on-screen would read
  fairer.
