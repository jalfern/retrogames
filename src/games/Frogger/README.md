# FROGGER (1981, Konami/Sega)

Five homes, four river lanes, five roads and a rest lane: hop, ride, dive
turtles, beat the clock. Fly house = +200, level clear = +1000, lanes speed up
12% per level to a 1.8× cap — with the arcade's breath: past level 5 the ramp
eases one notch and re-climbs (#3854, §Gameplay).

## Look

- **What the player should remember seeing:** a green frog hopping across a
  night city in horizontal bands — traffic streams one way, the river the
  other, and five lit doorways at the top.
- **Technique:** pixel sprites on a fixed 20 px grid (13 columns), flat
  canvas shapes, no smoothing — the board reads at the original's glance,
  never at its resolution.
- **Palette and light:** night, board-lit: a near-black blue backdrop; the
  bands carry the game — deep green home strip, blue river, grey road with
  amber lane lines, green median. The frog's green and the traffic's warm
  reds/yellows are the two colours that move.
- **The one thing that gets real care:** the death marks — every cause draws
  its own distinct mark at the spot (squash, snap, ripple, splat, hole,
  lunge), so a loss always reads as what killed you.
- **Must not look like:** SUPER MARIO BROS (side-view, bouncy, bright sky)
  or ICE CLIMBER (vertical climb, cool palette). FROGGER is a top-down banded
  board where every band moves sideways under a countdown.
- **Ours:** the frog, homes and gator are our own pixel shapes — the 1981
  cabinet is the bar for feel, never a model sheet.

## Engine notes
- **b25 (#1637): the whole rule set lives in `sim.js`** — `makeRun`,
  `buildWorld`, `hop`, `tickFrogger`. `index.jsx` is the shell (draw, sound,
  pause, chrome, seat); the browser and the Node harness drive one identical
  tick, so what froggercheck proves is what ships.
- `sim.js` holds the world-spawn dice: each floating lane's dive-phase offset
  (`t`), which home hosts the fly, and which home hosts the peeking gator
  (#12285). All draw from the injected `rand`
  (`seedRng(seed)` upstream), so a seeded world reproduces its traffic exactly
  — at every level, not just the first. The b25 watchcheck source pin
  (`no dice outside the seeded stream`) keeps a stray `Math.random` out.
- **Seed (#1473 batch 15):** lane offsets, the bonus house and the attract
  pilot's wobble hops all ride ONE seeded stream; `startGame()` regenerates
  the seed at every human start and `?seed=N` replays the exact traffic.
  Production report: `{tick,score,done,seed,lives,level}`. DebugKit (F1) shows
  the seed/house row and can hop or force a game over through the real death
  path.
- The attract demo plays by the same rules as the player (`demoStep` drives the
  real `hop`), and the splat freezes under GAME OVER.
- **WATCH driver — `watchStep(gs)` (b25):** while seated, each tick scores the
  nine candidate hops by replaying the game's OWN forward arithmetic (analytic
  lane spans with drift + speedMult, dive phase, crush, off-board, clock) under
  a greedy continuation. No `rand` — fully deterministic, so the sweep and the
  seat steer one identical policy. Reactive per tick (Rogue law): seats
  anywhere, takes the wheel back on any input, re-seats from live state;
  watch never lingers (released silently at game over). Two rules the sweep
  earned: a home landing scores `1e6 + horizon` (dt-0 earliness — otherwise the
  frog procrastinates past every door), and on river row 1 with every open
  house behind, the frog shuffles back down onto the opposite-drift lane.

## Verify
```
npm run froggercheck             # 168 checks: attract rule 6 + seed replay +
                               #   death distinctness + the alligator row
                               #   (#9402) + the home gator (#12285) +
                               #   the 40-seed driver sweep +
                               #   the #3676 duel & tell block +
                               #   the #3703 duel-seat identity pins (three) +
                               #   the 1981 tune block & carry-off splat pin
npm run froggercheck -- --mutate # 25 mutants, all must die
npm run watchcheck -- --only frogger   # seat/handoff pilot (dev server)
npm run feedbackcheck            # pin law + rollout floor (48)
```
Driver sweep floors (seeded 40 × 120 s, watching): 40/40 seeds replay
byte-equal, every seed banks ≥1 level, 38/40 zero-death, ≥20 homes per seed,
≥1800 homes across the sweep; the #2869 gapsweep (41 seeds) holds zero
deaths and ≥2750 homes (remeasured 2796 after the #12285 home gator keeps
one house out of rotation while it peeks).

## Honest gaps
- ~~No 2-player alternating turns; no arcade bonus timer per row-entry sound~~
  **CLOSED by #3676**: `2` at attract/game-over opens the duel — P1 plays until
  out, P2 takes the SAME board (filled homes persist) with 3 frogs and a full
  clock; both scores show at all times; higher wins, equal is a draw
  (Wikipedia §Gameplay). Surviving a hop onto a row never reached this life
  pauses the whole field for `ROW_FREEZE` ticks — frog spins, clock stops with
  it, rising bleep (§Gameplay's per-row tell) — and home pays the arcade's
  time bonus, ten points per unused ½ second (§Scoring). The pause is a
  human-seat law: under the watch seat the physics stay exact tick-for-tick so
  the certified drivers (#2869 gapsweep, #1776 watchcheck pin) never desync.
- ~~No lady frog; no bonus life; six-digit score~~ **CLOSED by #3692**: a
  seeded die sometimes places a pink lady frog on a log (§Gameplay); standing
  on her log picks her up and delivering her home pays 200 (§Scoring) — she
  survives her carrier's death and waits on the log, and leaves the river once
  delivered. A single bonus frog at 20,000 (§Scoring, once per seat), and the
  score rolls over past 99,990 keeping five digits. Her dice roll after the
  fly's, so every seed's traffic is byte-identical to pre-#3692 (pinned).
- ~~Original logs-turtles carry frogs off-screen only via riding; a frog riding
  off the edge dies as "off" — faithful, but the arcade shows a distinct
  off-screen splat~~ **CLOSED by #3703**: the off-cause splat draws on the
  shore line, clamped to the bank by `bankEdgeX` in `sim.js` (pinned by the
  harness) instead of off-canvas, so a carry-off stays readable at both banks.
- ~~Audio: original 1981 arcade-style stings synthesized via
  audioController — an ascending opening verse at the run start (`tunes.js`), a
  fast one-up climb on the bonus frog, and a descending game-over sting, each
  once per run (a shell-local guard keeps the over-frame replays from
  re-firing). Original note tables in `tunes.js`, pinned by the harness —
  never a copied cabinet tune.~~ **CLOSED by #3714** (1a35fa6): the bullet
  described the fix, not a gap — the cabinet-style tunes shipped with the
  #3703/#3714 pass and froggercheck pins the note tables.
- ~~The driver is survival-greedy, not perfect~~ **CLOSED by #3788** (evidence,
  not a code change — the re-measure was not a PR): the 40-seed sweep (120 s
  per seed, `npm run froggercheck -- --mutate`'s sweep) and a dedicated
  per-seed driver-horizon re-measure on 2026-11-27 (40/40 seeds clean, zero
  deaths across 120 s, clears 40/40, min homes 55, 2852 total homes) leave the
  honest gap closed — the earlier "4 of 40 seeds shed one life" note was
  measured against the older driver build.
- **DISCLAIMER** (#3788): the driver plans 7 s ahead (420 ticks) plus a 15 s
  drift carry-out projection; a pattern beyond that reads as horizon, not as
  danger. This is an autopilot limit on the harness side, not a player-visible
  rule — a decided state, no longer an open gap (#3788; slot a adjudicated
  non-buildable 2026-11-27).
- ~~Difficulty only climbs: `speedMult` ramped +12%/level into a permanent
  1.8× pin — §Gameplay's "After five levels, the difficulty briefly eases and
  yet again progressively increases after each level" was absent~~ **CLOSED by
  #3854** (never-dry audit): past level 5 the ramp steps back one notch
  (1.48 → 1.36 at L6), then re-climbs +12%/level; levels 1–5 byte-equal to
  the shipped curve, the cap lands at level 10. Pure level math — no dice,
  seed replays unchanged. Pinned by the #3854 block (constant + tick proof)
  and a `--mutate` mutant (ease removed must die).
- ~~The river carried no alligators: §Gameplay's "a river with logs,
  alligators, and turtles" shipped as logs and turtles only~~ **CLOSED by
  #9402** (scout): row 3 is now an alligator lane. Wide green backs ride like
  logs (§Gameplay: "the backs of alligators … carry the frog"), and the mouth
  at the head end kills while the jaws are open ("the player must avoid … the
  open mouths of alligators"). The jaws cycle on the lane's seeded phase —
  open for the last 48 ticks of every 4 s — and landing in an open mouth, or
  riding a back the jaws catch, is its own death: a green snap that closes
  around the frog, its own bite sound, distinct from squash/splash/splat
  (#1508's distinct-death law). The seat never lands in the mouth zone, jaws
  open or closed — the same-tick riding drift moves the frog into the mouth
  check after the hop lands, so the planner judges the post-drift position
  (a landing 1 px clear drifts into the jaws inside one tick) — and the
  49-seed gapsweep holds at zero deaths / ≥2850 homes. Pinned by the #9402
  block: jaw cycle, open-mouth death, closed-mouth ride, rider catch, snap
  distinctness, shell wiring (19 checks; proved red by disabling the jaws).
- ~~**Submerged turtles are nearly invisible**: when a turtle lane dives, the
  shell draws only a faint shell hint and two bubble arcs — the row that
  drowns a riding frog is the faintest read on the board (scout screenshot
  evidence).~~ **CLOSED by #9506** (QA gpu3090): the dive row reads at a
  glance now — each submerged turtle is a green shell silhouette under a
  water sheen with a rising bubble trail (per cell, same footprint as the
  surfaced shell), and the lane stirs warning bubbles over its shells in the
  last 45 ticks before it goes under (the window the attract seat treats as
  "diving soon"). The tell is draw-only; the sim's dive law is untouched.
- ~~**A home-row gap death rings a water ripple over grass**: missing every
  home column uses the default water death style, so the mark reads as water
  on a green band the board never marks as water.~~ **CLOSED by #9506** (QA
  gpu3090): the gap is its own death — cause `homegap`, a dark hole opening
  in the grass band with debris flicking out, and a short dry drop-thud
  instead of the splash (#1508's distinct-death law). Pinned by the #9506
  block: style distinctness + the hop event reporting `homegap`.
- ~~**The WATCH toast covers the board on short viewports**: at 720p the fixed
  toast sits over the HUD/home rows and hides the frog in watch mode~~
  **CLOSED by #9684**: shell-side, exactly as the gap routed it — the shared
  `WatchToast` now announces and then gets out of the way (3.5 s hold, 0.7 s
  fade), so the home rows / HUD stay readable for the whole watch. The pill
  ("◼ TAKE") is the standing on-watch indicator. Contract text, default top
  (8rem + --sat), the 94vw clamp and the chrome clearances are untouched pins.
- ~~The homes held only frogs and flies: §Gameplay's homes "sometimes contain
  bonus insects or **deadly alligators**", and the death list counts jumping
  into "a home already occupied by a frog **or alligator**" — absent~~
  **CLOSED by #12285** (scout): one home per level hosts a gator that peeks
  out on a seeded cycle — open jaws over the door for 48 ticks of every 4 s,
  the river row's jaw machinery (#9402). While it peeks the door is deadly
  AND reads as deadly; retracted, the door is open (§Gameplay: "at least one
  is always open"), so the level stays clearable. Landing on a peeking gator
  is its own death — a sideways lunge with its own chomp, distinct from the
  bonk, the river snap and the hole (#1508's law) — and the seat and the
  attract demo deny the door while the gator is out (the rollout is analytic
  in tick + phase, so the certified sweeps stay exact). The gator's dice roll
  last, after the fly's and the lady's, so every seed's traffic is
  byte-identical to pre-#12285. Pinned by the #12285 block (33 checks; five
  `--mutate` mutants) and the gapsweep floor re-measured (2796 homes, zero
  deaths).
- ~~**No snakes or otters in the river**: §Gameplay's "The player must avoid
  snakes, otters, and the open mouths of alligators" — the mouths shipped
  (#9402), but no snake or otter hazard exists.~~
  **CLOSED by #12443** (QA): both hazards now live, host-on-lane so #9402's
  four-lane law holds — a snake sweeps the fast log lane (RIVER_BOT) on a
  240-tick cycle, striking for 60 of them at 5 px/tick across the whole board;
  an otter surfaces on the slow log lane (RIVER_TOP) at mid-board on the home
  gator's 48-of-240 peek rhythm. Both derive their phase from the seeded
  `lane.t` — zero new dice rolls, `stateHash` byte-identical — and both host
  lanes keep their logs, so every river row stays crossable between hazards.
  Contact is lethal twice over: a hop into the sweep or onto the spot dies on
  the landing, and the ride drifts the rider in for an honest `ev.died`
  (#3676). Each wears its own mark — a jade coil, an otter-brown chomp, no
  other death's (#1508) — with its own hiss-snap and gulp-thump. Pinned by
  the #12443 block (28 checks).

### Scout round 2 (slot c, 2026-12-29)

Played as a player: cold attract on desktop 1280x720 (demo tick advances, the
tagline cycles), a full manual desktop run on real keys to GAME OVER (three
deaths on the fast-car row and the top river row, row-freeze and home-gator
tells all fired, score moved ten per forward hop), the `2` duel from the over
card, the WATCH seat clearing a level (five homes, the TAKE pill), and both
phone legs (390x844 + 844x390) on CDP touch — tap-to-start landed on both;
zero page errors on every leg. Two player-visible misses, both on the phone:

- ~~**The phone A-face reads FIRE on a hopping game**: the only visible pad
  control is a red disc with a flame and the word FIRE — a verb this game does
  not have; every action is a hop (the A face dispatches Space, which hops).
  The registry pad declares no `aLabel`, so faceLayout defaults the label to
  FIRE (the #11970/#11974/#12060 family: SuperMario, Beezee and the rest
  declare their own verb; Frogger never did). A player reaches for an attack
  button in a game with no attack.~~
  **CLOSED by #12437**: the registry pad declares `aLabel: 'HOP'` — the phone
  A face reads the game's only verb — and froggercheck pins it.
- ~~**The floating stick is invisible at rest on the night board**: in stick
  mode the steering zone (the left half of a phone screen) draws nothing until
  a thumb lands — on this near-black blue board there is no ring, knob or well
  to find before the first touch, so a first-time phone player sees one FIRE
  disc and no steering surface at all (#11129/#11301 family: `stickWell`
  floors the zone for dark palettes; Dogfight, Excitebike, GrindCity,
  LunarLander and SSX all pass it, Frogger never did).~~
  **CLOSED by #12437**: `VirtualControls` takes `stickWell` (the opt-in floor
  for dark palettes) and froggercheck pins it — the steering surface is
  findable before the first thumb lands.
