# Super Mario Bros — engine notes

Deep notes for `src/games/SuperMario/index.jsx` (the live build) and the four ways
to play it. This used to live in `AGENTS.md`, where it had grown to a third of that
file; `AGENTS.md` now just points here.

For the verification tooling, see **Harness** below, and `AGENTS.md` → *Self-verifying*.

## Options menu & versions

The title screen has a tappable **OPTIONS ▸** button (top-right) *and* accepts `?` at the
title (in-game `?` still pauses). Both open the **OPTIONS menu**, rendered as **DOM buttons**
over the canvas (touch-friendly; also keys 1–4 / arrows+Enter / Esc). A lone modifier (e.g.
Shift on the way to `?`) is ignored on the attract/end screens so it can't accidentally start
the game.

The engine mirrors its screen into React via `syncUi()` (called each `draw`) → `ui.screen`
(`attract|menu|end|none`); DOM overlays read it, and imperative actions go through
`apiRef.current` (`{ openMenu(), choose(i), back() }`). The virtual gamepad (`VirtualControls`)
is hidden unless `ui.screen === 'none'` (actual play).

| # | Option | How it works |
|---|--------|--------------|
| 1 | Play latest | the current engine, `mode === 'play'` |
| 2 | Play original one-shot | pristine `v1-one-shot` engine vendored as `src/games/SuperMarioClassic/` (route `/mario-classic`, `hidden: true`, reached only via the menu). Its `?` returns to the menu (`/mario?menu=1`). |
| 3 | Watch CPU autoplay | `mode === 'autopilot'` |
| 4 | Watch CPU learn | `mode === 'evolve'` |

## Mario motion set

`drawMario` derives its pose from physics, not a pose table: `rising` (airborne, `vy < 0`) keeps
the original one-arm-raised jump spread; `falling` (airborne, `vy >= 0`) is a distinct
flutter-kick — arms flung wide, two leg frames alternating off `tick`; `dying` (the `dying`
state) is both arms thrown up with legs spread, and the canvas rotates the sprite around its
centre by `transitionTimer` (`-progress * PI * 1.5`, so the `scale(facing, 1)` mirror flips the
tumble direction automatically). The invuln blink is skipped while dying so the pose stays
photographable. Visual only — no physics or state-machine change (#9741).

## Piranha plants

Pipe-dwelling hazards in `1-1` (pipes 46, 101, 129) and `1-2` (35, 128). Deliberately **not**
on the warp pipe (57) or the underground pipe (140) — both must stay enterable — nor on the
exit pipe in 1-2.

**Motion** (`plantTick`): no gravity, no walking — it rides its pipe. A `RISE 22 / OUT 72 /
SINK 22 / GONE 64` frame cycle (~3.2s), staggered per plant by a `delay` from the level def so
they don't breathe in sync. `out` is 0..1.

**The hitbox is exactly the emerged part** — `h = round(PLANT_H * out)`, `y = pipeTop - h`. So a
fully retracted plant has `h = 0` and cannot touch anything, which is what makes standing on a
pipe lip safe *right up until* the head breaks the surface. Drawing uses the same truth: the
12×26 sprite is drawn at its animated `y` and clipped at `pipeTop`, so it rises head-first out
of the pipe. Don't special-case either one; they are the same number.

**Rules:** never stompable (any contact hurts), killed by fireballs, immune to shells. Spawn
position is derived by scanning the grid for the pipe top (`pipeTopRow`) rather than hard-coding
a height, so moving a pipe can't desync a plant.

**Autopilot:** it must *not* stall. Standing still in 1-1 is fatal — a goomba spawned at col 41
bounces off pipe 38 and walks straight into a parked Mario. The commit distance is **solved
from the jump arc** rather than tuned: `v0 = JUMP_VEL + |vx|·0.18` against `GRAVITY_HOLD` while
rising, solving how many frames the climb to the plant's head takes and taking off that many
frames early. A fixed 46px cleared as small Mario and jammed big Mario face-first into the pipe
wall — a 4-tile pipe needs ~12 frames of climb, a 2-tile pipe ~8. Measured clearance through a
**fully extended** plant: 49px at pipe 101.

Fireballs bounce about one tile (`vy = -3.6`, `g = 0.4`) and die on the pipe wall, so a plant
riding a 4-tile pipe is **not** burnable from the ground — the jump is the only answer there.
(Fire Mario does burn them, but only by throwing from above the lip mid-jump.)

## Option 3 — autopilot

A rule-based controller (`autopilot()` in the engine) that clears 1-1 **perfectly at normal
speed** — jumps pits/pipes, clears piranha plants, hops Goombas, and is Fire Mario from col 16
onward. Deterministic: it wins 1-1 with all lives, every time. That determinism is why it can be
a regression gate: `npm run autopilotcheck`.

Two rules are load-bearing and were both wrong once:

- **`?` blocks are bumped from directly underneath.** The rule used to aim at `frontCol + 1`,
  which lifts off a tile early; measured, the head crossed the block's row at x=244 while the
  block's column starts at x=256. Twelve pixels short, every single run, so the autopilot was
  *never* Fire Mario and the entire fire branch — every fireball it throws — was dead code that
  had literally never executed. It now jumps when the block is inside Mario's own span.
- **Goomba hops near a plant pipe are a 4-frame tap**, not a full hop. A full hop travels
  ~110px, which lands Mario past the last usable take-off for the next pipe; the pipe then gets
  eaten mid-climb. Taking the hop *earlier* instead (dx<58) was worse — he landed on the goomba
  and died at col 45.

> **Known bug (pre-existing, found while adding plants):** the autopilot is *never* Fire Mario.
> Its `?`-block rule jumps on `frontCol + 1`, so it leaves the ground a tile early and sails
> over the fire flower at col 16. It still clears 1-1 by hopping everything, which is why this
> went unnoticed — but the "burns Goombas" fire path in the code has never actually executed.
> Fixing the jump offset would make the showcase strictly stronger and trivialise the plants.

## WATCH (#1637 b31) — the certified sector drives itself

Y seats the **engine's own option-3 autopilot** (`mode` flips `play ↔ autopilot` — no second
brain), so the watcher replays the route `autopilotcheck` certifies: flagpole, all lives, zero
deaths. Any driving key, a tap on the field, or the pill takes the overalls back mid-sector.

Three rules make the seat honest, each pinned in `watchcheck`'s b31 section:

- **The seat lives on the certified sectors, 1-1 and 1-3** (`levelIndex <= 1`, #2111) — the
  sectors `autopilotcheck` certifies, the 1-3 leg included: all seven athletic pits crossed
  with zero deaths to the flag. Y anywhere else (menu, 1-4) declines with the shared no-guide
  chip, ~1.5 s. The gate widened when the col-33 corner death was fixed (air brake, see
  *Known gaps*); it stays closed on 1-4 until its firebars are proven. The decline chip
  fits 390px portrait (measured 288.6px wide, centered, clear of the OPTIONS button and the
  attract hint, which are themselves clear of each other at 390×844).
- **The flagpole completes the watcher.** `touchFlag` releases the seat *with `release(false)`*
  — keys included. The first version flipped `mode` but left the autopilot's held
  `right/run` behind; 1-3 then started with a stuck run button and Mario walk-ran into a
  firebar at col 20 three times before anyone touched anything. A handback must leave
  clean keys — that is now pinned, not just intended.
- **b24 law:** Y at the title starts a fresh run AND seats — the certified route from tick 0.

Live proof: `node scripts/watchcheck.mjs --only=mario` (seat/blip/advance/takeover/re-seat/
resume/touch + mode flips, 13 gates); source pins + the rollout's audit ledger ride the full
`watchcheck`. The win itself is stamped where it always was: `npm run autopilotcheck`.

## Option 4 — neuroevolution

A genuine **neuroevolution** GA running live in the browser.

**Controller:** recurrent **24→10→5** tanh MLP (`evolveDrive`/`evoSense`/`forwardNN`). The 10
hidden units feed their previous activations back (`evoH`), giving jump-timing memory.
Sensors: wide ground/pit lookahead (cols +2/+4/+6/+8), wall height, enemy approach +
on-ground-stompability, coin/powerup proximity, progress to flag, and three piranha signals —
presence (21), how far out of its pipe (22), and a **band-pass LEAP window** (23) that peaks at
~2.75 tiles.

> The band-pass one matters. A monotone "plant is somewhere within 10 tiles" sensor is close to
> useless for jump *timing*: hand-built controllers using it jump 10 tiles early and bounce into
> the pipe. Encoding "leap now" as a peak is what makes the behaviour buildable and evolvable.

**Fitness:** distance + coins·10 + stomp/powerup bonuses + end-game milestones (cols
145/160/170) + a big flag-win bonus (6000). *No death penalty — that created a zero-gradient
trap.*

**GA:** `POP=24`, 3 elites, tournament + crossover, **annealed** gaussian mutation, immigrant
injection on stagnation. The fresh population is **seeded** with a hand-designed
"jump-on-obstacle" genome so gen-1 already reaches ~col 123.

**Presentation:** `POP` genomes play 1-1 in **turbo** (12 headless steps/frame — a fast,
silent montage); each new record is then **replayed once at normal speed with sound** as a
showcase. Best genome persists to `localStorage['mario-evo-v2']` so it keeps improving across
reloads. HUD shows `GEN · BEST`, a distance progress bar with a red best-ever marker, and a
`»»` turbo / `▶ SHOWCASE` tag.

**Honest baseline** (cold start, `localStorage` cleared, seeded population, this machine,
60 generations, **clean** fitness — the fix and the old corrupted numbers are documented
below):

| | fitness | bestCol | champion replay reaches |
|---|---|---|---|
| **with plants** | 299 / 375 / 323 / 390 | 106–128 | col 88–111 |

It has never finished 1-1: the flagpole is col 174. Two known contributors, both measurable:

1. **The seed commits its jump too early.** `seedGenome` weights the wall sensor at +4 tiles
   (`in[11]`), which is right for pits and wrong for a plant pipe — the agent is already
   *descending* as it crossed the pipe and clips the plant's head. The autopilot proves the
   jump wants to happen at ~2.75 tiles instead.
2. **No overhead/ceiling lookahead**, and `evolveDrive` gates jumping on `onGround` *and*
   subtracts `-0.3` per jump when nothing dangerous is sensed — a gradient that discourages
   the staircase hop (relaxed for plants via `inp[22]`/`inp[23]`).

**#107 — the plateau, and why the fitness signal cannot teach past it.** The pre-fix table
here (fitness 1696–4566, bestCol 103–134, "plants cost ~25 columns") was measured under a
corrupted signal: `evoTrain` loaded episodes with `loadRoom()`, which does **not** reset
`coins`/`score`/`lives` (only `resetGame()` does). Coins accumulated across all 1440
episodes, so the fitness history measured *cumulative coins* (the 1165–4566 spread was a
coin total, not progress — which is also why "identical builds" disagreed so wildly), the
`coins % 100` 1-up fired mid-training, and within a generation each genome's fitness
included every earlier genome's coins, so the GA selected by **population slot** instead of
merit. `evoTrain`/`evoProbe` now go through `startEpisode`/`resetGame` — the same path the
live game uses — and the numbers above are the first honest ones.

With the signal cleaned, the plateau remains, and its shape is now measurable (dense
`evoProbe` trace: `npm run evoprobe -- --gens 60 --best --trace`):

- The champion stalls in the **late pipe corridor** (cols 101–152: plant on the 4-tile
  pipe at 101, goombas 108/110, pipes 118/129/140, plant 129). Its failure mode is a
  **hop loop**: with an enemy within 44 px the jump output stays "justified", the
  `-0.3` air-lock penalty never fires, and the agent bounces in place until the 1500-step
  episode cap — `state=play`, not dead.
- The plant makes waiting mandatory, not optional: out of its 4-tile pipe its head sits
  ~6.5 tiles up, above the ~5-tile jump apex, and it is out for ~64% of its 180-frame
  cycle — and `in[22]` (pout) is *saturated* for 72 of those frames, so the phase the
  agent must wait for is barely visible to the net.
- So crossing the corridor is a **compound timing problem** (plant phase × goomba
  approach × pipe jump), and a 24-genome pure GA with a scalar distance reward cannot
  coordinate it: progress beyond ~col 110 is a rare stochastic event (a lucky phase), too
  sparse for selection to climb, while the hop loop is a stable attractor that keeps
  `maxCol` high enough to win locally. The level itself is clearable — the hand-coded
  autopilot (option 3) clears 1-1 with all three plants — so the blocker is the
  controller/learning pair, not the geometry.
- What was tried and ruled out (measured, not asserted): super-linear distance shaping
  (`col + col²/50`, making 10 columns of progress worth ~56 fitness instead of ~10) left
  the frontier unchanged (bestCol 102–119 vs 106–128) — selection pressure is not the
  bottleneck; the policy is.

> Earlier notes here claimed `evoTrain(60)` reaches ~5500. That was a **warm** run — the
> persisted-genome-in-`localStorage` path, which compounds across reloads (and the old cold
> numbers, 1165–2999, were the corrupted cumulative-coin totals above). `npm run evocheck`
> measures the cold number, asserts ≥200 (a smoke floor below the measured 299–390 spread —
> a floor inside the spread fails at random) plus a 1.5x gain over its own gen-1 (the
> real, scale-free gate), and **replays** the champion to report the column it truly
> reaches — it no longer infers a win from `fitness >= 6000`, because that inference once
> reported a flagpole clear that a replay could not reproduce.

### Gotchas

- `forwardNN` index bases must stay `bi=NI*NH, bh=bi+NH*NH, bo=bh+NH, ob=bo+NH*NO`. An
  off-by-`NH` makes the output bias read out of bounds → `NaN` → the agent can never jump and
  every episode dies identically at the first Goomba.
- The evolve HUD is a **separate render path** from `drawHUD()` (which is skipped entirely in
  evolve mode). The canvas backing store is HiDPI-scaled (~1520×1425 for a 256×240 logical
  view), so anything sampling it must scale the HUD band height too — see `evocheck.mjs`.

## DEV test hooks

`index.jsx` exposes `window.__marioTest` — **only under `import.meta.env.DEV`**, so every
check below must target the dev server, never a production build:

```
start() getState() openMenu() choose(i) autoplay() evolve() evoTrain(gens)
evoProbe(weights?) evoBest() evoReset() evoState() teleport(col[, standRow])
airborne(dy) die() setPower('small'|'big'|'fire') setCoins(n) setStar(n) throwFire() powerUp()
startFlag() clearLevel() gotoLevel(i) enterBonus() enterUnder() warpUp()
isDetour() plants() enemies() powerups() lifts() liftCoins() musicState() musicPeak()
```

- `getState()` also returns `x`, `y`, `h` (added for the plant clearance checks — `col` alone
  can't prove where Mario actually is).
- `teleport(col)` only sets x, so Mario keeps his height and drops. Pass `standRow` — the solid
  row to stand ON — to place him precisely, e.g. `teleport(47, 9)` puts him on the lip of the
  4-tile pipe at col 46. Using `teleport(46)` alone embeds him in the pipe at ground level, and
  a check that does that will silently prove nothing.
- `plants()` / `enemies()` / `powerups()` snapshot the field for assertions.
- `lifts()` / `liftCoins()` snapshot the 1-3 ferry decks and their riding coins (#9943):
  the deck's `col`/`r`/`w`, its patrol bounds `c1`/`c2`, `dir` and the per-tick `dx`;
  a riding coin reports the `col` it travels at.
- `airborne(dy)` lifts Mario `dy` px off the ground and lets gravity carry him down — the
  deterministic way to photograph the fall flutter-kick (added for #9741). `die()` runs the
  real `die()` (only from `play`), so the death tumble and the blink guard are exercised
  without waiting for a hazard.

- `evolve()` starts the live GA.
- `evoTrain(gens)` fast-forwards `gens` generations headlessly → best-fitness-per-gen history.
- `evoProbe(weights?)` runs **ONE** episode with a given (or random) genome →
  `{ maxCol, epSteps, state, jumps, trace }`. This is the key tool for debugging the
  controller — see `npm run evoprobe`.
- `evoBest()` returns current best-ever weights; `evoReset()` clears persisted evolution.
- `evoState()` → `{ mode, gen, bestFit, bestCol, col, epIndex, showcase, pop, NI, NH, NO, WLEN }`.

## Worlds 1-3 and 1-4

The progression is `LEVELS = [LEVEL_1, LEVEL_3, LEVEL_4]` — clear 1-4 and the game ends
(`advanceLevel` falls through to `state = 'win'`). 1-2, the bonus room and the vault are
deliberately *not* in `LEVELS`: they are pipe detours that warp back, exactly how the
original reaches them.

**1-3 (athhetic)** inverts the usual contract — the ground is the exception, not the rule.
Every long gap is crossed on floating platforms at alternating heights, so the coin trail
*doubles as the route hint*: it shows the next landing before you commit to the jump. The
platform chains and the pit list must agree exactly, which is what `levelcheck` verifies.

**The lift ferry (#9943).** One chain segment moves. Over pit [30,40] the mid-chain segment
is a ferry: a 3-tile BRICK deck at row 7 whose left column ping-pongs cols 34..36 (covering
34..38) at 0.5 px/tick, and its trail coin {36,4} rides the deck at a fixed offset — the
route hint stays true for a moving landing. The laws:

- **One-way top.** You land only while falling (`vy >= 0`) with your feet crossing the deck
  top inside its x-span. Rising from below passes through — no head bump, no side push, no
  crush. The static twin of this law is the SEMI canopy class below (#10091).
- **Carry.** A rider is glued to the deck: each tick he moves by the deck's own `dx`, so he
  never slides against a moving deck; walking off the edge drops him, and a jump clears the
  ride (`vy < 0` skips the landing pass).
- **Pure geometry, like the firebars.** The deck is not in the tilemap: `solidAt`, the
  autopilot sensors and `levelcheck`'s BFS all ignore it, so the static chain still crosses
  the pit *without* the ferry (col 33 → col 38 is a 5-column hop, inside REACH 7) — the
  lift is a new verb, not a wall. The patrol corridor (cols 34..38, rows 5..7 — two rows of
  headroom over the deck for big Mario) must be tile-clear; `levelcheck` audits the corridor,
  the patrol range and the bounds, and `mariocheck` pins patrol, carry, pass-through and the
  riding coin.

**The canopy shelves (#10091).** The static half-solid class is tile SEMI (id 9): a thin
green deck slab drawn over the tile's top 6px, with the ferry's one-way law on a fixed
deck. The discipline that makes it safe: SEMI is *not* in `SOLID_SET`, so `solidAt()`
refuses it and everything that senses terrain — enemy physics, fireballs, shells, items,
the autopilot's `groundAt`/`simJump`/`predictFall`, `levelcheck`'s traversability model —
never sees a shelf and stays byte-identical. A certified route can never break because of
a canopy. The one system that sees SEMI is `collideY`'s falling scan, and the law is the
ferry's: land only when `prevFeet <= tileTop + 0.6` this frame, so you stand on it from
above, jump up through it from below with no head bump, walk through it from the side, and
drop off its edge. No drop-through — the ferry has none and the 1985 lineage has no
down-jump. Three shelves live in 1-3's athletic chains (cols 72–75 row 6, 86–89 row 5,
131–134 row 6), each over a ground strip or an island so falling off is always survivable,
each with two trail coins one row above the deck — the deck is a walkable surface, so the
coins sit in the walking band rather than the 2–3-row-over trail convention. Fall math
(`docs/ART.md` bar): a full-hold jump at run speed rises ≈127px ≈ 8 tiles, so every shelf
is inside one jump of the ground and of its neighboring island.

**The platform-aware spawn lift (#12577).** 1-3 fields its pit-chain enemies *on* the
chain's columns — goombas 33/50/66/105/124/152 and koopas 39/56/99 — but the ground
line under those columns *is* the pit, and a ground-level spawn fell through the void
the moment the camera woke it: the player watched an enemy appear at the screen edge
and drop into a hole it never touched (the col-39 koopa was gone within ~1.2s). The
lift stands a *walking ground* enemy (not bowser, not a sky rider, not a bullet bill)
whose spawn column has no surface at the ground line on the chain's lowest deck
instead: the first `solidAt` row scanning r=12..3, and `solidAt` refuses SEMI/HIDDEN
(#6134 discipline), so a deck the enemy physics cannot see is never a lift target.
Ground-solid columns spawn exactly as before — the certified routes never see the
lift. The enemies' *walking laws* are the original's and are unchanged by this:
goombas, green koopas and buzzy beetles all walk off ledges (only the red koopa turns
at an edge, and this clone fields no red koopa), so the lift is a spawn surface, not a
cage — the lifted goomba on [31,33,9] stands up on its deck, then walks off the edge
and the pit takes it. `mariocheck`'s `[spawnlift 1-3]` pins prove both beats (the
koopa spawns on its deck; the goomba stands, then walks off), fail-proven in both
directions: disabling the lift turns the first pin red, and a goomba trapped on its
deck would turn the second.

**1-4 (castle)** adds two hazards the rest of the game does not have:

- **Lava** — pits whose floor is drawn molten. There is deliberately no second collision
  path: the kill is the same fall-death the 1-1 pits use, and the lava is what makes the
  edge legible in a dark room instead of a guess.
- **Firebars** — a pivot with `len` flame balls on a rotating arm. Pure rotating geometry
  that ignores the tilemap, so placement is the entire design problem. The usable band is
  narrow because the level has a brick ceiling at row 2 (bottom y=48) and a floor at row 13
  (top y=208): with `radius = len*14 + 6`, a pivot must satisfy
  `48 + radius < y < 208 - radius`. That leaves rows 6–9 for a len-3 bar and only rows 7–8
  for a len-4 — a len-4 bar at row 9 reaches the floor.

Two rules keep a firebar honest. The **hit test and the draw loop walk the same ball
positions** (`i * 14` along the arm) — colliding one set of positions while drawing another
is the classic way to ship a firebar that kills you off-screen. And fire **kills outright**
(`die()`, not `hurt()`): no power-up saves you from the fire, same as lava.

**The entry maze (#10113).** The original 1-4 opens in connected rooms, not one straight
run. Three doorway dividers (D1 col 18, D2 col 38, D3 col 52 — solid rows 3-9 under the
brick ceiling, open rows 10-12 at the ground) cut cols 0-52 into three rooms, and every
door is a ground-level **walk-through, never a climb** (the slab above has no headroom, so
`levelcheck`'s surfaces() refuses it as a stand). Rooms 2 and 3 each carry a real choice of
path: room 2's brick climb at 24-27 (row 9) over lava 22-25 vs the ground jump; room 3's
high walkway (row 10, cols 43-47) over lava 42-46 vs the ground hop plus the wall-50 step.
Both routes rejoin before the next door; the hidden 1-UP, the four spinies and the two bills
keep their mariocheck pins.

Two physics laws shape the walkway, both learned the hard way. **Row 10, not row 9**: a
running tap jump rises ~67px, so row 9's top (y=144) is a 2px knife-edge over the lava while
row 10's top (160) catches every tap from the run-up. And **the deck's west edge stands a
full two columns past the last run-up column** (43 vs 41): `collideX` tests the body's whole
height, so an edge closer than ~2 tiles gets head-bumped mid-rise. The engine rescues a
bumped jump (air accel rebuilds `vx` while the jump still rises, sliding up the deck face to
land on top) — a clean mount should not depend on the rescue. Room 3 runs **bare**:
`enemyCollide` has no ledge logic, so a goomba on its one-to-three-tile spans either walks
off into the lava or loiters through the open doorways into the other rooms; the lava hop is
the room's teeth and the spiny at 58 guards the rejoin. `scripts/mariocheck.mjs`'s maze leg
(7 pins: door geometry, walkway geometry + headroom + run-up, three walk-throughs on foot,
standable deck, deterministic tap-jump mount) is the regression — fail-proven by moving the
deck one column west, which reddens the run-up pin. The mount probe dispatches its Space tap
in-page on an 8ms poll of `getState().x` (the key listeners live on `window`), so there is
no CDP round-trip to race the jump latch.

**The warp zone (#10133).** The open half of #10113's brief: a pipe detour in the hazard
approach before the bridge. A marked (gold) pipe at 1-4 cols 71-72 (`vaultCol: 71`) — the
landing spot of the certified jump over lava [66,70] — takes a Down press down to the
**VAULT**, the castle-palette coin room: stone floor, brick ceiling, torches, nine ?-blocks
plus a coin pair by the exit, exit pipe at col 22, no enemies (BONUS's safe-room law). The
exit's `completeLevel` routes the detour home (`warpUp`) to col 75 (`vaultCol + 4`), the
open pocket east of wall 74 and west of firebar 80's sweep. Gold is one signal language:
the same pipe colors and bobbing arrow as 1-1's warp pipe — a gold pipe is a pipe that
warps to a room that pays. The pipe sits outside both firebar sweeps (57: cols 53-61;
80: cols 77-83) and no enemy patrol reaches it; its top is a certified surface (solid,
two clear rows above). The reward is small on purpose — half the BONUS room's density —
a breather on the way to Bowser, not a farm; re-entry is possible (hop wall 74, re-cross
the lava), which is the era's law: a bonus room pays every visit. `mariocheck`'s warp leg
(5 pins: geometry, real-key descent, the payout, the warp home with power kept, and a
negative control off the pipe) is the regression — fail-proven by moving `vaultCol` one
column east, which reddens the geometry and descent pins.

**The Bowser fight (#9943).** The castle finale runs on the original's laws. The bridge is a
declared `BRIDGE` (tile 8) span — cols 141–154, the last stretch before the flag — laid over
the level's final lava pool, with the axe standing on the solid ground just past its far end
(rect `{x:2482, y:160, w:12, h:48}`, rows 10–12 at col 155). The tail clutter the original
does not have was removed: the bridge IS the last stretch. `levelcheck` learned the one
declared exception to "lava sits over a hole" — `BRIDGE` is intentional floor over lava, so
only the lava check excludes it (`solid()` already counts 8 as floor).

The collapse is a **`bridgeDown` flag, never a grid mutation** — `level.grid` is the shared
LEVELS object mutated in place, and `loadRoom` rebuilds the room from the definition, so a
death reloads the fight whole (bridge re-hung, Bowser back at his post, axe waiting). When
Mario touches the axe: `axeTaken` + `bridgeDown`, the planks stop being floor (`solidAt`
refuses `BRIDGE`), Bowser loses his footing under gravity, and one lava splash ends him —
**no score; the fall is the payoff**, as in the original.

Bowser himself (24x24, original code art — never the original's sprite) spawns on the planks
at col 148 and **patrols the pool's width** — his leash is the lava span (min 141, max 153.5
tiles), because a boss that walks off his bridge is a boss you can cheese. He hops on a
150-tick cadence and **breathes fire** at Mario's side (first breath at 90 ticks, then
110): flames travel at ±2.2 px/tick, live 130 ticks, and splash out at `y+h >= 214`. The
laws that define him, all in the fireball/contact branches: **fire is consumed on him** —
the flame dies on contact with a burst, no damage, no score (unlike the buzzy, whose flame
passes through unconsumed; a pass-through flame would fly on to the flag block at col 160,
which is how `bowsercheck` tells consumed from ignored). **The star passes through** — no
hurt, no kill. **Any contact hurts Mario, stomp included** (he mirrors the spiny's rule:
the contact branch `continue`s before any stomp/shell logic). And **the axe is the one
kill**. `scripts/bowsercheck.mjs` (19 assertions through the `boss()` / `fireballs()` /
`levelInfo()` DEV hooks) proves every one of them — fail-proven: making Bowser
fire-vulnerable turns the score pin red (0 → 200) and the check exits non-zero.

### Podoo — the jumping lava flame (#12605)

The castle's other fire: one flame per declared pool (`LEVEL_4.podoo`, a column list —
pool center where the water is open, west lip where a climb deck covers the middle, so the
leap never crosses masonry the player climbs). The cycle is rest → launch (`vy = -4.7` from
the lava surface `13*TILE`, the line the lava is drawn on) → gravity `+0.15`/tick arcs it
back under (~4.5 tiles up, the original's leap) → a staggered rest (`90 + (ph % 3) * 30`
ticks, pools offset by index so the castle never pulses in sync). Off-camera pools freeze
mid-cycle. It is **not an enemy**: its own array like the hammers and Bowser's breath, so
fireballs, shells and stomps never meet it; contact is the cabinet's flame law — `die()`,
not `hurt()`, star passes through. Drawn in the cabinet fire palette with a two-frame
flicker and the original's two dark eyes; sunk flames hide under the pool's own fire.
DEV hooks `podoos()` / `podooLaunch(i)` feed the five `[podoo 1-4]` `mariocheck` pins.

## Harness

| Command | Asserts |
|---------|---------|
| `npm run verify` | the whole suite below, with a summary; non-zero exit on any failure |
| `npm run verify -- --full` | same, with the full 60-generation evolution check |
| `npm run mariocheck` | title/menu/touch: lone Shift must not start, `?` + OPTIONS open the menu, keys 1–4 work, BACK/ESC work, virtual pad absent on menus and present during touch play (#2062: on a `touch: true` page — #290 withholds the pad from keyboard/desktop pointers, and Mario's buttons are stick+"F", not a literal "A"; `data-vc` is the stable selector) |
| `npm run autopilotcheck` | option 3 clears 1-1 twice — as it plays (must reach Fire Mario) and with fire taken away (must jump the plants) |
| `npm run plantcheck` | plant cycle, hitbox==emerged-part coupling, hurts-only-when-out, safe-when-retracted, not stompable |
| `npm run levelcheck` | geometry audit of every world: no pit wider than a jump, a landing chain that reaches the flagpole, firebar clearance, lava over real holes (BRIDGE is the declared exception — intentional floor over lava), lift corridors tile-clear and decks patrolling inside their bounds (#9943) |
| `npm run bowsercheck` | the 1-4 finale on the original's laws: bridge span + axe column declared, Bowser leashed to the lava pool, fire consumed on him (no damage, no score — a pass-through would reach the flag block), any contact costs a life and reloads the room whole, the axe drops the bridge and Bowser falls with it (#9943) |
| `npm run evocheck` | option 4 learns (clean cold-start fitness after 60 gens, and ≥1.5x its own gen-1 — the ratio is the real gate, the GA is stochastic; post-#107 the fitness is per-episode, not cumulative) + the evolve HUD actually renders |
| `npm run evoprobe` | per-genome diagnostics: named hand-built controllers, random floor, and the evolved champion (`--preset`, `--random N`, `--best`, `--trace`) |
| `npm run audcheck` | chiptune engine steps + produces an `AnalyserNode` signal |
| `npm run shot -- ...` | screenshot capture (see `AGENTS.md`) |

All of them need `npm run dev` running in another terminal, and fail fast with that
instruction if it isn't.

**`scripts/.shots/` is for captured images only.** It was previously gitignored wholesale,
which silently swallowed ten one-off driver scripts written during iterations 11–13; those
have been promoted into tracked `scripts/` and the ignore now covers `*.png`/`*.jpg` only, so
a script dropped there shows up as untracked instead of vanishing. Harness code goes in
`scripts/` and gets an npm alias.

To reproduce the captures the deleted drivers made:

```bash
npm run shot -- --no-start --out scripts/.shots/attract.png   # --no-start keeps the title screen up
npm run shot -- --no-start --eval "window.__marioTest.openMenu()" --out scripts/.shots/menu.png
npm run shot -- --eval "window.__marioTest.evolve();window.__marioTest.evoTrain(3)" --prewait 1500 --out scripts/.shots/evolve.png
```

### Capture-timing gotcha

In `shot.mjs` the `--eval` runs *first*, then `--prewait`, then `--settle`, then the
screenshot. A transient effect (a spark burst, a power-up twinkle) spawned directly in
`--eval` has already expired by capture time. Fire it *just before* the shot with a timer:

```bash
--eval "...; setTimeout(()=>window.__marioTest.powerUp(), 2350)" --prewait 2350 --settle 150
```

### Teleport-onto-enemy artifact

`teleport(col)` can drop Mario on a Goomba (→ "OUCH!"). Pick a clear column (e.g. 8, 58) for
clean beauty shots.

### Minified live-verify

Function names don't survive the prod build. Verify a deploy by grepping the served bundle for
a unique *string literal* you added (e.g. a color `#e0a000` for the gold warp pipe), not a
symbol name.

## 1-UP lives system (#6134)

Three paths to a life, all funneling through `extraLife()` — jingle always, `lives++` only
below 9 (the original's cap):

- **Hidden 1-UP blocks** — tile id 7 (`HIDDEN`), invisible (`drawTile` falls through) and
  **non-solid** (not in `SOLID_SET`). The one system that sees it is `collideY`'s
  rising-head scan, via `hiddenAt()`: jumping up from below gives the same push-down and
  bump as a solid, and `bumpBlock` turns it into `USED` and spawns a green 1-up mushroom.
  Big Mario cannot break it (it is not a BRICK). Collecting the mushroom calls
  `extraLife()`; emergence keeps the standard power-up sweep and the jingle plays on
  collection (SMB1-faithful). No score popup.
- **100 coins** — the free-coin loop and the ?-block coin bump both call `extraLife()` on
  `coins % 100 === 0`. Before #6134 the ?-block path had no check at all and the loop's
  was silent; now both are audible and identical.

The jingle is a rising arpeggio (523/659/784/1047/1319 Hz, 55 ms spacing, last note
0.14 s, square) — deliberately distinct from the coin chirp (988→1319) so an audible
1-UP never masquerades as a coin.

**Placement** is this build's composition, not the original's map: 1-1 col 63, 1-3 col
143, 1-4 col 6, all row 9. Each sits in a corridor where no trigger — goomba hop,
?-block bump, pipe hop, pit takeoff — makes a player *or the certified autopilot* jump
within ~8 columns of the nearest enemy ahead of its wake point (enemies walk 36 px/s
through the ~2 s bump→chase→collect window; enemies behind walk away; frozen
offscreen-right enemies are safe). The blocks therefore stay secrets in normal play and
the `autopilotcheck` lines stay byte-identical.

**mariocheck** pins all of it: fall-through (teleport onto row 9 → drops to the ground,
tile intact — proves non-solid), walk-through (hold Right across the column — proves not
a wall), bump+collect (jump → `cell` 7→5, `powerups()` shows `oneup`, chase → lives
3→4) on each of the three levels, plus the 100-coin ?-block pin (`setCoins(99)` + bump
1-1 col 78 → lives 4).

## Known gaps / next steps

- **Evolve never finishes 1-1** (champion replay col 88–111 vs flagpole 174, clean numbers
  post-#107 — see *Option 4* for the full causal analysis: the fitness signal is now honest,
  and the remaining blocker is the hop-loop attractor + plant-phase timing the 24-genome GA
  cannot learn). The seed's +4-tile wall jump and the air-lock penalty are the levers to
  attack; `npm run evoprobe -- --gens 60 --best --trace` (dense trace: power, plant phase,
  nearest foe) is the tool.
- **Autopilot grazes one plant in the no-fire pass** (col 46, feet ~12px below the head, costs
  power not a life). Root cause is a level-level conflict, not a formula bug: the goomba at
  col 41 forces a hop that lands ~15px past the last usable take-off for the col-46 pipe. Every
  lever tried either trades it for a worse failure or re-times the whole level. `autopilotcheck`
  reports it as a flagged `GRAZE` rather than gating it, and hard-gates a clean clearance
  elsewhere (col 101, 55px) so the arc solver cannot rot silently.
- **Small Mario cannot clear the col-46 plant pipe.** The no-fire pass is therefore pinned to
  Big. The commit distance solves the arc from the feet, which are size-independent — but the
  *approach* is not: the goomba hop and the `?`-block bumps arrive at a different phase, and as
  small Mario he takes the jump ~15px late and dies. Real bug, unfixed, deliberately not hidden
  by testing only the size that passes.
- **The autopilot clears 1-3 now; 1-4 is the remaining sector** (#2111, was *only knows 1-1*).
  Measured 2026-11-12 (#2062): driven straight through, it reached the 1-1 flagpole at col 174
  with three lives and zero deaths, then on 1-3 died at **col 33 identically on all three
  lives**. Root cause (trace `scripts/.shots/qa2111-natural.csv`): the col-20 koopa bounce
  sends Fire Mario over pit 1 with apex y=5 — too much height, crossed too early — and he
  sinks past the corner of pit 2's `[31,33,r9]` platform: `collideY` scans the ONE row under
  the feet, and his span reaches col 31 only after his feet are below that tile, so the
  death locks several frames before the ground would (`onGround` never comes back, and the
  edge rule needs it). The fix is an **air brake**: `predictFall` mirrors `collideY`'s exact
  scan (same row, same span, same gravity/accel), and the autopilot brakes mid-air — the
  engine accelerates horizontally regardless of ground — only when the current line lands on
  nothing AND a braked line lands on solid ground. A safe prediction changes nothing, so the
  certified 1-1 line is untouched. `autopilotcheck` pass 3 drives the 1-3 leg (all seven pits
  witnessed, zero deaths, flagpole), and the WATCH seat widened to `levelIndex <= 1`.
  The last two lives fell to the **sim-answers-were-lying** family (#2111 final, trace
  `scripts/.shots/qa2111-seed-101.csv` + `qa2111-seed.mjs`): (1) `trapAt(null)` returned
  *not-a-trap*, so an arc whose sim died — the pit-2 lip head-bump into the `[31,r9]`
  underside — was scored as a safe jump, and the early-take-off rule (which asks for
  `trapAt(simJump(16, xLip))`) could never fire either; a dead landing is the worst trap.
  (2) The reverse-to-runway release `m.vx <= 0.2` was true **while reversing** (vx<0), so
  the retreat lifted at the lip and Mario oscillated into the pit; it now requires real
  reversed distance (`apBackDist >= 24px`) and a full stop. Both fixes together: pass 3
  green 7/7 pits alive to the flagpole, autopilotcheck 16/16. The earlier "seed-variable"
  note was a red herring: `rand()` only feeds decor and the evolve brain, so the autopilot
  route is deterministic at any `?seed=` (measured identical traces across three seeds).
  Remaining: 1-4's col-31 firebar kills the autopilot at col 33 (measured, fresh-entry runs
  too) — a phase/timing gate is the next lever toward whole-game certification.
- **The spawn lift's deck enemies are crossed — a deck-aware landing threat and a deck-lip
  air brake (#12582, fixed 2026-12-30).** #12577's platform-aware spawn lift stands the
  pit-chain foes *on* the decks (the col-66 goomba on [65,67,9] used to fall through pit
  [64,70]); the terrain-only `simJump`/`trapAt` cannot see a deck 64px above the ground
  line, so the landing prediction said "solid" and Mario landed on the foe — gameover at
  col 64, 3/7 pits. The fix is deck-aware and route-local, with no enemy-law change
  (fidelity beats provability): `arcVerdict` projects the deck foes onto each jump arc, the
  lip peek parks Mario short of a threatened lip until the walker drops off the deck's left
  edge into the pit on its own law, and an early take-off crosses from behind the lip while
  the deck is still occupied. Pits 6/7 then died differently — a fall off the brick island
  *onto the lip* at run speed slides into the hole before the edge rule can act — so #2111's
  air brake gained a deck-lip verdict: `predictFall` reports the landing cell, and a fall
  touching the lip of a deck pit (ground solid, front edge over a hole carrying a platform
  chain at rows 7-10) scores as "lands on nothing", with the brake *held to touchdown* (a
  per-tick verdict released the instant the slowed line looked safe and the default run
  rebuilt speed onto the lip anyway). The rows 7-10 band is the 1-1 guard — its only overhead
  structure over a pit is the row-5 brick run — so the certified legs stay byte-identical
  (verified: the 978-tick 1-1 sim trace is identical to pre-fix). `autopilotcheck` is 16/16
  again: all seven pits witnessed, zero deaths, 1-3 flagpole.
- **The col-20 koopa still falls into pit 1 (known quirk, #12577 left it alone).** Col
  20 is the one-column gap between chain decks [17,19,9] and [21,23,8] — no surface
  under it, so the spawn lift has nothing to grab, and the koopa drops into the void
  when the camera wakes it (probe-verified: y=184 at spawn, gone after activation).
  Moving or lifting it would be a *route* change, not a spawn fix: it sits on the
  certified pit-1 line (#2111's route analysis references a col-20 koopa bounce), so
  the honest move is to document it, not to tune the level around it.
- **Starman shipped** (#9927). 1-1's one star brick (col 94, row 9 — TMK: the original's
  Starman hides in *bricks only*) pays out on a head bump and empties like a ? block, never
  breaking. The item slides faster than a mushroom (IGN: "bounces around quickly when
  released"), pays 1,000 points on touch, and runs `STAR_TICKS = 600` (~10 real seconds at
  the fixed step) over its own original `star` bed in the shared MUSIC table — a fast
  C-major I–ii–iii–IV arpeggio, never a transcription (the header law). Mario flashes on a
  3-tick palette cadence; contact kills pay the chart's fixed values (goomba 100,
  koopa/shell/plant 200 — `STAR_KILL_POINTS`), not the airborne stomp chain. Expiry resumes
  the room's bed at the hurry tempo if the clock already hurried. Pits, time and firebars
  still kill — the charge is enemy-only, per TMK. `mariocheck` proves all five beats.
- **Spiny shipped** (#9943). The castle spiked shell joins the roster in 1-4: goomba-sized
  (14x16), a dark red dome with cream spike points that are the no-stomp signal, a small tan head
  at the front and dark two-frame feet — original code art in the clone's pixel language, never a
  trace of the original's sprite. The rule that defines it lives in the contact branch: **any
  contact hurts** (it mirrors the piranha plant's `hurt(); continue`), so a stomp is not safe and
  the spiny is never shelled; only fire (the fireball loop, which skips only the buzzy), a sliding
  shell and the star kill it (`STAR_KILL_POINTS.spiny = 200`, the chart's flat value, and the
  starKill fallback already pays 200). It walks off ledges like the goomba (`enemyCollide`). Four
  live in 1-4 — columns 30, 58, 104, 126, one per ground span between the lava pits. `mariocheck`
  proves the roster count, the no-stomp rule (a fall hurts big Mario, the spiny survives, no
  shell) and the fire kill.
- **Hammer bro shipped** (#10001, Part of #9943). The original's helmeted koopa joins the
  roster as a pair in 1-1's late corridor (columns 145/149 — the clone's answer to the
  original's pairs-near-the-end overworld placement, debut World 3-1; west of the 153/154
  pit, clear of the 140 warp pipe): koopa-sized upright (14x24), a violet shell under a
  cream helmet dome with a tan face and feet — original code art, never the original's
  sprite. The laws that define it: it **paces its post** (a ±28px home bound turns it), it
  **never walks into a pit** (the ledge sense — the koopa's ledge-drop is the koopa's law,
  not the bro's), and its **hop is a clean vertical** (a drifting hop could carry it past
  the bound into Mario). It **throws a hammer** aimed at Mario's center at throw time; the
  hammer arcs under its own gravity (0.14/frame), passes through terrain and fireballs,
  hurts Mario on contact (the star passes through it, TMK) and dies off camera, below the
  world or on hit. Death law: **a stomp kills it outright** through the goomba branch
  (squash + chain — it never becomes a shell, as in the original); fire, a sliding shell
  and the star (chart 200) kill it too; side contact hurts like any walking koopa.
  `mariocheck` proves the pair's placement, the no-shell stomp law, the side-contact hurt,
  the fire kill and the thrown hammer that hurts Mario (fail-proven: breaking the stomp-law
  branch turns the pin red).
- **Lakitu shipped** (#10008, Part of #9943). The cloud rider joins the roster as a pair in
  1-3 (columns 27/60, hover row 5) — perched over the SOLID strips that flank the athletic
  pit chains, never over a pit: a spiny dropped over a pit falls into the void, which is a
  wasted spiny and a dead end for the player's only counterplay. Koopa-sized (14x24, the
  roster's first non-floor spawn — it hovers at its row with a slow ±3px bob, no walk vx),
  a white cloud with a cool shade underside under a green koopa-cousin body with a tan face
  and throwing arm — original code art, never the original's sprite. The laws that define it:
  it **never walks and never falls** (the hover is the whole motion), it **drops a spiny on a
  132-frame (2.2s) cadence while Mario is on screen** (the activation gate IS the on-screen
  gate — a rider scrolled away from never empties its cloud), and the dropped spiny is a
  plain #9943 spiny from the next frame: it falls under `enemyCollide`'s gravity and, on its
  landing frame (`vy === 0`), converts to a walker that paces at Mario. Death law: **a stomp
  kills the rider outright** through the goomba/hammer-bro branch (squash + chain — never a
  shell, the upright rider is no shell-maker koopa); fire, a sliding shell and the star
  (chart 200) kill it too; **any** rider contact hurts. `mariocheck` proves the pair's
  placement, the no-shell stomp law, the contact hurt, the drop-lands-and-converts law and
  the fire kill (the jump-throw: a grounded fireball bounces ~16px above the floor and can
  never reach the hover band, so the pin jumps straight up and throws at the apex).
- **Moving and half-solid platforms shipped** (#9943 ferry, #10091 canopy). The lift ferry
  carries Mario across pit [30,40]; the static half is the SEMI canopy class — one-way decks
  in 1-3's athletic chains, invisible to `solidAt` so no certified route changes. Notes in
  **Worlds 1-3 and 1-4** above and Honest gaps below.
- **Bowser, the bridge and the axe shipped** (#9943). The 1-4 castle finale no longer ends on
  a flagpole-only stretch: a BRIDGE span over the last lava pool, Bowser patrolling it on the
  original's laws (fire consumed on him, star passes through, any contact hurts, the axe at
  col 155 is the one kill — the bridge drops and he falls with it, no score), and a death
  reloads the fight whole. Engine notes in **Worlds 1-3 and 1-4** above; `npm run bowsercheck`
  (19 assertions, fail-proven) is the regression. The warp zones before the bridge shipped
  in two halves: the maze rooms (#10113) and the marked pipe to the coin vault (#10133).
- `LEVELS = [LEVEL_1, LEVEL_3, LEVEL_4]`. 1-2, the bonus room and the vault stay pipe
  detours that warp back — the first two exactly how the original reaches them, the
  vault in the game's own warp language (#10133; the original's 1-4 has no pipes).
  so "WORLD 1-1 CLEAR" leads nowhere — 1-3 (athletic) and 1-4 (castle) would close World 1.

## Super Mario

Deep engine notes moved to **[`src/games/SuperMario/README.md`](src/games/SuperMario/README.md)**
— this section had grown to a third of this file. Read that first for:

- the OPTIONS menu / `syncUi()` + `apiRef` contract and the four play modes
- **worlds**: `LEVELS = [1-1, 1-3, 1-4]` (1-2 and the bonus room are pipe detours that warp
  back), the level builder API, and the two castle hazards — lava and rotating firebars
- **piranha plants**: motion, the hitbox-is-the-emerged-part rule, and why the autopilot must
  never stall near one
- **option 3 autopilot** (deterministic, clears 1-1 perfectly) and **option 4 neuroevolution**
  (recurrent 24→10→5 tanh MLP, GA, turbo + showcase replays, `localStorage` persistence)
- the *honest* cold-start fitness baseline and why the GA still stops at ~col 140 of 212
- `forwardNN` index-base gotcha (`bi/bh/bo/ob`) that silently produces an unjoppable agent
- the full `window.__marioTest` DEV hook reference
- capture-timing, teleport-onto-enemy and minified-live-verify gotchas
- known gaps / next steps (evolve can't finish 1-1, autopilot never reaches Fire Mario,
  no 1-up, no moving platforms, no 1-3/1-4)

Quick orientation: `src/games/SuperMario/index.jsx` is the live build, and
`src/games/SuperMarioClassic/index.jsx` is the vendored pristine v1 (route `/mario-classic`,
`hidden: true`, reached only from the menu; its `?` returns to `/mario?menu=1`).
Verify Mario work with `npm run verify` (see *Self-verifying* above).

## HUD chrome gutter (#4646)

The scoreboard strip draws its columns inside `[HUD_LEFT=56, HUD_RIGHT=206]`
(view px). `HUD_LEFT` is the gutter the DOM chrome pills (ARCADE / FEEDBACK
column) reach over the canvas top-left at laptop scale (~48 local px at 3.4x);
`HUD_RIGHT` keeps TIME off the WATCH pill (the pre-existing zone). `mariocheck`
projects both edges against the live pill rects and pins the constants.
**Honest gap:** in phone portrait the pills cover deeper than 56 local px (the
canvas is narrower there), so the left column can still sit under FEEDBACK —
a phone-side chrome stack (canvas docked below the pills, Beezee #4409 family)
is the real fix; candidate, not taken this pass.

## Honest gaps

Scout round 1 (#9893, slot d, 2026-12-22) — played as a player: attract, an organic desktop
run on real keys, the stomp / mushroom / hurt / death / flagpole beats, the bonus room and the
underground, then phone 390x844 (tap-to-start, stick drag, jump tap) and 844x390 landscape.
Four player-visible defects the session surfaced were fixed the same day: the phone pad's face
labels were inverted (the jump face read FIRE, the fireball face read F), stomps paid a flat 100
with no airborne chain, the flagpole grab paid no height points (the slide always teleported to
one fixed high grab), and the music never hurried even though the `setMusicStep` tempo seam sat
unused. What is still missing, player-visible:

- **SHIPPED (#9943) — An eight-enemy roster.** The game fields goombas, koopas, buzzy beetles, spinies, hammer bros,
  Bullet Bills, lakitus and piranha plants. The buzzy beetle (#9943) is the hard-shell koopa variant: stomp it into a shell and kick it
  like any koopa shell, but it is immune to fireballs — the flame passes straight through, as in
  the original. It walks off ledges (koopa parity, and correct for the original's buzzy) and its
  shells never re-emerge, matching the clone's koopa shells. It lives in 1-2 only — the clone's
  one underground level, the original's buzzy habitat — one per corridor at columns 46, 84 and
  108, spread clear of the pits, walls and pipes. The spiny (#9943) is the castle spiked shell:
  **any contact hurts Mario — a stomp is not safe, as with a goomba** — and only fire, a sliding
  shell or the star kill it; it never becomes a shell. It lives in 1-4 (the clone's castle, the
  original's spiny habitat), one per ground span at columns 30, 58, 104 and 126, clear of the lava
  and the hanging walls. The hammer bro (#10001) is the original's helmeted koopa: it paces its
  post, hops clean verticals and throws an arcing hammer at Mario (the hammer hurts on contact
  and passes through terrain and fireballs); a stomp kills it outright — it never becomes a
  shell — and fire, a sliding shell or the star kill it. A pair lives in 1-1's late corridor
  (columns 145/149), the clone's answer to the original's pairs-near-the-end placement.
  The Bullet Bill (#10007) is the original's flying bill: a near-black projectile
  that holds one straight horizontal line in the castle's low flight band (6px
  above the ground — inside the fireball's arc and a sliding shell's reach, clear
  of a jump), flies left at a constant speed and never touches the ground. Any
  contact hurts Mario — a stomp is not safe, as with a spiny — and only fire, a
  sliding shell or the star kill it; it dies on the first masonry it meets or
  despawns off camera, and never becomes a shell. Two posts live in 1-4: col 110
  and the col-129 long bill, whose flight crosses the 112-116 lava pit.
  The lakitu (#10008) is the cloud rider: it never walks, hovers at its row with a slow bob
  and drops a spiny on a 2.2s cadence while Mario is on screen — the dropped spiny falls and
  becomes a walker on its landing frame; a stomp kills the rider outright (never a shell) and
  fire, a sliding shell or the star kill it, but any rider contact hurts. A pair hovers over
  the solid strips flanking 1-3's pit chains (columns 27/60), never over a pit.
- **SHIPPED (#10091) — Half-solid platforms, both halves now.** The moving half is the 1-3
  lift ferry (Worlds 1-3 above); the static half is the canopy class: tile SEMI (id 9), a
  one-way deck Mario can stand on from above and nothing else. `solidAt()` refuses it (the
  #6134 HIDDEN discipline), so enemy physics, fireballs, shells, items and the autopilot
  sensors all stay byte-identical — a certified route never changes because of a shelf. The
  one system that sees it is `collideY`'s falling scan, on the ferry's own one-way law: land
  only when the feet crossed the tile top from above this frame. Rising through passes with
  no head bump, side entry passes, walking off the edge drops you, and there is no
  drop-through (the ferry has none and the 1985 lineage has no down-jump). Three shelves
  live in 1-3's athletic chains — canopy attics at cols 72–75 row 6, 86–89 row 5 and
  131–134 row 6, each over a safe fall (a ground strip or an island), each with its own
  coin trail one row above the deck. The thin green slab reads as a deck, not masonry;
  `levelcheck`'s traversability model excludes SEMI (a shelf can only add an optional
  climb, never remove a required surface).
- **SHIPPED (#10056) — Bowser, the bridge and the axe shipped.** The castle finale no longer
  ends on a flagpole: the BRIDGE span over the last lava pool, Bowser patrolling on the
  original's laws, the axe at col 155 as the one kill. Engine notes in **Worlds 1-3 and
  1-4** above; `npm run bowsercheck` is the regression. The warp zones before the bridge
  shipped in two halves: the maze rooms (#10113) and the pipe to the coin vault (#10133).
- **SHIPPED (#12605) — the podoo, the castle's jumping lava flame.** Scout round 2 played the
  cabinet as a player and found the castle's pools inert: the original (NES 1985) jumps lava
  flames out of its pools — rest, launch ~4.5 tiles up, gravity arcs it back under, rest on a
  staggered cadence — and 1-4's lava was static death pits with no flame over them. Six flames
  now leap, one per pool but the bridge's (the axe span is Bowser's floor; the original's
  bridge lava is inert), each at a declared leap column: the pool's center where the water is
  open, the west lip where a climb deck covers the middle (pool 0's brick climb 24-27, pool
  2's walkway 43-47) so the flame never leaps through masonry the player climbs. The flame is
  fire on the cabinet's law: contact kills outright (`die()`, not `hurt()` — no power-up saves
  you from the fire, as in the original), the star passes through, and nothing Mario throws can
  touch it — it lives in its own array like the hammers and Bowser's breath, not in the enemy
  list, so fireballs, shells and stomps never meet it. Off-camera pools freeze mid-cycle (the
  bills' own law). Proof: `npm run mariocheck` carries five `[podoo 1-4]` pins — the roster and
  leap columns, the jump-and-return arc, the fire pass-through and the contact law — fail-proven
  by disabling the launch (96/98, two pins red) and restored.
