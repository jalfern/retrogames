# CRATER HOP (#7423, slice 4 — the fleet escalates)

## Look page (ART.md Rule 1)

- **Remember seeing:** a lone jeep hopping a bomb-scarred moon at night, every
  explosion carving the ground it must jump next.
- **Technique:** pixel sprites at the cabinet's 320×180, smoothing off; the
  terrain is a heightmap painted as strata slabs with grain — never a flat fill.
- **Palette and light:** no sun — starlight is the light source. Navy sky, one
  warm tan for the regolith (#8a6d4b) over darker strata; the only saturated
  colours are the muzzle flash and the vents' glow.
- **The one thing that gets real care:** the ground — strata layers, grain, and
  crater rims that remember every blast.
- **Must not look like:** MOON PATROL's brighter day-sky palette swap, and our
  own SKYWARD (sea, not dust). The difference is the scars: this ground is a
  ledger of the fight.
- **Ours:** the jeep, pods, disc and crawlers are original drawings.

A Moon Patrol (Irem, 1982)-style side-scroller rebuilt in code at cabinet
scale — our jeep, our pods, our disc, our crawlers, our vents, drawn at the
original's **320×180** with `imageSmoothingEnabled = false`. Slice 1 shipped
the jeep, the carvable terrain, the pods and the disc. Slice 2 shipped the
crawlers the pods hatch. Slice 3 shipped the vent law — the ground spawns on
a clock of its own. Slice 4 ships the escalation and the climb law: **the
fleet ramps per level**, crawlers **scrabble up crater walls instead of
snapping them magnetically**, the **leap finally makes a sound**, the
bomb-on-crawler law is **proved**, and a vent warn **always begins
on-screen**. The remaining gaps are listed honestly below.

## The shape of the game

1. **The ground is the game.** Every pod blast, disc bomb and jeep death
   CARVES a crater into a seeded heightmap (160 samples across a 4096 px
   world, 8 px per sample). The terrain you jump from is the terrain the last
   explosion left. The jeep runs on the surface with a climb-rate limit; a
   crater wall slammed mid-fall is death; rims launch with the slope's kick;
   landings settle on a damped suspension.
2. **The vents open ahead of you on a clock of their own** (first warn at
   tick 48, then every level's vent period — independent of both enemy
   clocks). A vent WARNS 55 ticks — a dark bulge, a pulsing crack, dust —
   then erupts 18 ticks and a crawler climbs out. Placement is arithmetic off
   the vent counter (90–229 px ahead); a vent whose arithmetic lands past the
   right edge spawns clamped into a 30 px band **inside** it (slice 4), so the
   warn always begins on-screen. The cap law is honest: at warn-end, if the
   level's cap is reached the vent fizzles — silently. **Vents never carve:**
   an opening is not a blast.
3. **The pods erupt on a deterministic clock** (a level's pod period from
   tick 120), rise, aim at your *current* position, then fire. A pod fire
   hatches **one crawler** while the cap holds. The pod's own fire period is
   158 ticks, so on level 1 the hatch schedule stays literal: first pod
   crawler at tick 186, second at 344 — interleaved with the vents' 120
   and 380.
4. **The fleet escalates (slice 4).** The original ramps pressure per level;
   `levelLaws(level)` is ours: the alive cap is `min(6, 3+level)` (4, 5, 6,
   6…), the vent period `max(140, 260−30·(level−1))` and the pod period
   `max(280, 420−40·(level−1))`. **Level 1 is byte-identical to the old
   game** (cap 4, 260, 420); `nextLevel` carries the laws into the fresh
   world. The floors keep the endgame readable — the screen never passes six
   crawlers.
5. **The crawler tracks, climbs and leaps.** It walks the jeep along the
   heightmap at 0.9 px/tick. Flat ground and downhill snap exactly (never
   floats over dips); **rising ground is a climb law (slice 4)**: the step is
   scaled so the vertical climb rate never passes 1.4 px/tick (creep floor
   0.3 — progress never stops, so no crater can ever trap a crawler). A 28 px
   crater wall takes exactly 20 climbing ticks where the old snap crossed it
   in 18 — craters slow a chaser and read as a scrabble, never a magnetic
   slide. When it is within 56 px and its 54-tick leap cooldown is spent (and
   it is at least 20 ticks old), it leaps with the jeep's own parabolic
   integration: takeoff 2.2/tick under gravity 0.12/tick², apex **21.28 px**,
   flight ~38 ticks. **Every committed leap counts** (`stats.leaps`) and the
   shell answers with a rising whoosh (slice 4 — the leap was silent).
   Contact kills: the crawler detonates on the jeep, and the bomb's law
   holds — invulnerability absorbs the kill, the crawler still dies.
6. **The cannon kills everything, differently.** Pods +100, disc +200,
   crawlers +150 — and only pods/bombs/jeep-deaths *carve*. You cannot shoot
   the moon: a vent's answers are the 55-tick warn and the crawler after it
   surfaces. A crawler's death is a mint flash (`kind: 'crawler'` boom,
   radius 8), never a blast. **The disc's airburst ignores crawlers (proved,
   slice 4):** they pass through each other, a bomb detonating on a crawler's
   column leaves it unharmed — and the boom still carves. The law is about
   the crawler, not the boom.

## Engine notes

- **`sim.js` is pure.** One fixed-timestep `step(gs, input)`; all randomness
  from the seed; the whole state is JSON-copyable. `stateHash` includes the
  vent array (x, phase, t), so two runs diverge the moment a vent is off.
- **The level laws ride in the state:** `makeGame({seed, level = 1})` sets
  `cap`, `ventPeriod`, `podPeriod` from `levelLaws(level)` — arithmetic, no
  new rng, so the schedule stays literal and seed-independent. `step` reads
  them off the state; `nextLevel` passes the level through.
- **Vent fields:** `{x, phase: 'warn'|'erupt', t, done?}`. The phase machine
  mirrors the pods' exactly — same off-by-one shape: warn ends at `t > 54`
  (55 warn ticks), the crawler is out at `t > 17` (18 erupt ticks), first
  crawler at 48 + 55 + 18 − 1 = **tick 120**. The cap check runs at
  warn-end against `gs.cap`, so a fizzle is decided by state the sim already
  holds. The clamp band is `(ventSeq·61) % 30`, so two clamped vents never
  share a spot; the idle-jeep placement (130/187/244) never binds
  (cam + 314 − band > 269 for every seq).
- **Crawler fields:** `{x, y, vx, vy, grounded, leapCd, birth, face, dead}`.
  Leap order mirrors the jeep's exactly: on the leap tick `vy` is set and the
  position integrates one velocity up; gravity applies from the tick *after*.
  The climb law scales the grounded step by `min(1, 1.4/rise)` over the 0.9 px
  probe ahead, floored at 0.3 px/tick.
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
- **Sound:** the ground opening is a low sweep; every crawler birth is a
  thud + skitter; **the leap is a rising sine whoosh (480→1050 Hz) off the
  `stats.leaps` edge (slice 4)** — presentation edges never touch sim state.

## Checks

`npm run craterhopcheck` — **75/75 plain, 88/88 under `--mutate`**, plain
Node, no browser. Slice 4's laws are proved against literal numbers derived
from the rules (never imported constants): level 1 keeps cap 4 / vent 260 /
pod 420 and level 2 escalates to 5 / 230 / 380 with the floors holding at
level 5+; an idle invulnerable jeep sees **4 warns in 1000 ticks on level 1
and 5 on level 2** (the clock really runs faster); a pod fire hatches the
**fifth** crawler at level 2 and the sixth does not; a 28 px wall (slope
1.75) takes **exactly 20 climbing ticks** at the 1.4 cap where the snap took
18, the vertical rate never passes 1.4+ε, and the crawler crests — never
trapped; the leap counter runs 0→1→2; a crawler walks through a falling
bomb's column unharmed while the boom still carves and tracking continues;
a vent past the right edge spawns at **2200, not 2204**, inside the band,
while the idle-jeep 244 is untouched. Winnability: 6/6 seeds cleared through
the vent swarm. **Twelve mutants, four new for slice 4:** the fleet never
escalates (laws frozen at level 1), the climb cap is a suggestion (walls snap
at any rate), the vent warn spawns off-screen (clamp removed), and the leap
is silent (counter removed).

## Honest gaps (slice 5+)

- **Pods still rise off-screen.** The vent warn is clamped on-screen (slice
  4), but a pod spawning at +120..279 px starts its 41-tick rise past the
  right edge — the same fairness fix the vents got, not yet built.
- **Every crawler is the same bug.** The escalation is in numbers and clocks
  only; the original's worlds introduce different threats per area. A second
  crawler kind (or a level-tinted variant with its own law) is the next
  fleet law, not a reskin.
- **The climb law is unproved for the jeep's own craters mid-fall.** The
  crawler's rate is pinned; a crawler that leaps *into* a deep crater and
  the jeep's wall-death interacting with the same bowl is only covered by
  the winnability sweep, not by a literal pair.
