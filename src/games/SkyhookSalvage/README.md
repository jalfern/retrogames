# SKYHOOK SALVAGE

`/skyhook-salvage` — a cargo airship over a storm sea. The verb is **salvage**: survey each
wreck's ring, winch it aboard — then choose its destination: stow it, or carry it low over an
oil rig's deck and let the deck catch it (better pay). Clear the field and the weather turns
(a bigger, rougher sea seeds; fresh rigs with it): storm cells walk the water with their own
wind, lightning falls **at a place** — warned by an amber ring on the water — and the rig
jackets are solid steel below the deck. Fly low enough and the sea takes pieces of you. Hull
zero ends the run, and the over-card names the killer: sea, arc or steel.

three.js, lazy-loaded (`lazy()` in `config/games.js`) so a 3D engine never ships to the titles
that don't need it. **Every mesh, texture and sound is generated at runtime.** No assets.

## The file split, and why each boundary exists

| File | Knows about | Never touches |
|---|---|---|
| `sea.js` | the analytic swell table: component waves, height, crest envelope | three, DOM, rules |
| `sim.js` | the simulation: flight, survey, the winch, the storm, scoring | geometry, shaders |
| `art.js` | meshes, rigs, the sea shader, the sky, the winch cable | rules |
| `index.jsx` | renderer, camera, input, HUD, run flow, event juice | rules |

`sea.js` and `sim.js` import cleanly into **plain Node**. That is not tidiness — it is what
lets `npm run skyhookcheck` audit the whole salvage cycle (232 assertions, 30 mutants, a
five-seed win proof) in about a second, with no browser, before a pixel is drawn. The sim is
pure and seeded: one seed + one pad ⇒ one hash stream, tick for tick.

## One sea, three consumers

The swell is a sum of component waves evaluated analytically (`seaHeight`). The same function
drives the sea shader's vertex displacement, the hull's ride and bite, and the wreck bob — so
the water you see is the water you fly in, at every storm rung. Foam is normalized by the
crest envelope this storm can raise (`stormAmp × Σ amps`), so whitecaps read consistently as
the weather steps up.

## Flight is momentum, not a switch

The stick yaws and the ship banks into it; climb and dive carry speed; the field is also a
brake — inside an *unsurveyed* ring the ship pulls itself down to a work speed, so holding
station is something the field does with you. Turn radius is `speed / YAW_MAX`: ~38.7 m at
cruise, ~9.7 m at loiter. That number matters to the winch (below).

## The winch (slice 2)

The hook slung under the gondola goes to work on a **surveyed** wreck. States, in order:

```
stowed → lowering → hooked → hauling → stow   (plus: retracting, the empty hook coming home)
```

- **Motor** is the pad's `a` button (lowercase, like every other field): held = lower/haul,
  released = hold the load. Keyboard `Space` and VirtualControls' A-button both drive it;
  `exposeGame` reports `buttons:['a']`.
- **Engage**: nearest surveyed wreck inside `WINCH_RANGE` (15 m), under `WINCH_ALT` (40 m).
- **Submerged grab**: the hook catches the hull at `WRECK_GRAB_DEPTH` (3 m) *below* the deck,
  so the load starts under water and the haul is wet (`HAUL_WET`) until it breaches the
  surface — breach has hysteresis so a chop can't flicker the load wet/dry on a crest.
- **Pendulum**: the hook swings on a rope; stiffness and damping drop with length and with
  load (`PEND_K`/`PEND_K_LOAD`, `PEND_C`/`PEND_C_LOAD`, ∝ 1/L), so an empty hook settles fast
  and a loaded one swings long. **Dynamic positioning** holds station while the motor turns.
- **Stow**: pay `SALVAGE_PAY + (area−1)×100`, the wreck leaves the field, the hook comes home.

### The two flight seams the winch exposed

Both are why the winch band and the survey ring are the values they are:

1. **Surveyed wrecks keep the `SURVEY_R` ring.** Shrinking the ring to `WINCH_RANGE` at the
   flip made cruising ships spool between rings and never settle to winch.
2. **The autopilot's survey band sits at 26–36 m, entirely under `WINCH_ALT`.** A cruise turn
   circle (38.7 m) is wider than the 24 m ring, so flipping to winch above 40 m put the ship
   on an unrecoverable pursuit limit cycle (radius oscillating 25↔52 m at matched angular
   rates; the winch never engaged in 360 s). Keeping the band under the winch ceiling removes
   the cycle.

The render mirrors the sim: the live cable is a world-space rig anchored at the same ship-local
point the parked tease hangs from, a hooked wreck rides the hook (origin at
`hook + WRECK_GRAB_DEPTH − WRECK_DECK`), and the work cam eases its look toward the hook while
the winch works. `stow` rebuilds the wreck field so the stowed wreck's mesh clears.

## The rigs and the set-down (slice 3)

The load's destination is a choice. **Oil rigs** stand in the same waters as the wrecks —
fixed jacket platforms (`RIGS_BASE` + 1 per area, annulus ≥260 m out, ≥260 m apart, derricks of
varying height) — and **half of every wreck field seeds in a 40–120 m ring around a rig**, so a
set-down is always within carrying distance. The deck rides `RIG_DECK` (9 m) above the local
water: fixed legs, above every crest the storm can raise (max combined ≈ 6.5 m at storm 1).

The **deck-catch law** (no new verbs — the winch is the whole interaction):

- Haul the load up over a rig and the hook crosses the deck level. If the hook is within
  `RIG_RANGE` (16 m) of the rig center, at deck level (± a metre), and the ship is low enough
  above it (head < `CATCH_HEADROOM`, 16 m), the deck **catches**: `deliver` event,
  `rig.delivered++`, the wreck silhouette stacks on the deck (`rig.placed`), the wreck leaves
  the field, and the pay is `RIG_PAY + (area−1)×150` — **better than the hold**.
- Fly higher and the load **sails past the deck** and stows aboard as in slice 2. The
  approach altitude is the skill: low pays more, high is safe.
- **Wet-carry drag**: a hooked submerged load scales the work speed by `CARRY_WET_DRAG`
  (0.55) — breach it first and carry it dry, faster. The HUD says so while it's true.
- A clear re-seeds the rig field: new waters, new jackets, fresh counters.

The **autopilot graduates**: carrying within `CARRY_RANGE` (170 m) of a rig, it steers to the
rig and flies the catch band — on every win proof seed it sets 3 of 5 loads down before
clearing. The win proof passes either way (the stow fallback clears the field).

The drawn rig (`buildRig`, art.js): jacket legs through the splash zone, rusted deck +
railings, a tapered derrick (height = `rig.derrick`), a flare stack with a flickering flame,
amber corner lamps, and a blinking red crown beacon. Delivered silhouettes stack on the deck —
the delivery log, in steel.

**Honest gaps (slice 3, as shipped):** no rig quotas or upgrades (the rigs pay, they don't
task); the flare is cosmetic. Rig collision landed in slice 4, quotas and upgrades in slice 5 —
below.

## The weather turns (slice 4)

The storm stops being a number and becomes **place**. Cells (`CELLS_BASE + area−1`, capped at
`CELLS_MAX` 3) seed in the same salvage annulus as the wrecks, each with its own radius
(`CELL_R_MIN..MAX`), wind bearing, drift and life; a cell that dies re-seeds elsewhere — the
weather turns **mid-area**, not just per clear.

- **Wind push**: inside a cell the wind shoves the hull — core strength scales with the storm
  and fades linearly to the edge. **DP eats the wind** while the winch works (`lowering`/
  `hauling`), so the hook never drifts mid-haul; the push only applies when she is flying.
- **The sea law is untouched**: cells never modulate `seaHeight` — one analytic table, pinned
  by the check (`skyhookcheck` section 8). The storm's bite is the same bite.
- **Lightning lands at a place**: the seeded global cadence is kept, but the strike seeds
  70% inside a cell (uniform over the disk) and 30% in a fair ring `STRIKE_FAIR_IN..OUT`
  (45–110 m) around the ship. It is **warned** `STRIKE_WARN` (2.2 s) ahead — the pending bolt
  is sim state, hashed, so a replay sees the same warnings — and within `STRIKE_R` (16 m) of
  the impact below `STRIKE_ALT` (30 m) clearance the surge costs 8–24 hull. Climb above the
  arc and the bolt finds the water instead. The cadence can't overlap itself (shortest gap at
  storm 1 ≈ 2.4 s > the fuse), so **one bolt is ever pending**.
- **The jacket is solid**: below `RIG_DECK − RIG_SOLID_BELOW` the legs are steel — inside the
  `RIG_FOOT` footprint the sim pushes her out along the bearing (dead-center: her own heading),
  kills her momentum and clangs the hull while she touches. Above the deck it is open sky, so
  the set-down band is untouched. The sea is no longer the only hazard.
- **Three ways to die**, and the over-card names the killer: `crash` (SPLASHDOWN), `struck`
  (the arc found her), `ground` (the steel).
- **The autopilot climbs for a lit fuse** within `DODGE_R` (70 m) — `{up, a}` while the winch
  works (the motor still turns), `{up}` when stowed or holding — so the win proof stays green
  with the weather armed.

The render mirrors it, juice-only: each cell is a **curtain** — a translucent moonlit wall from
the waterline to the deck (a deck disc on top, for the climb phase — the chase cam pitches ~24°
down, so a horizontal deck alone is off-frame and the storm read as a black sky) — flickering
from inside between bolts, rain that thickens and shears along the wind bearing inside a system,
an amber warn ring drawn at the **true** `STRIKE_R` on the water plus a faint beam that burns
down with the fuse (pulsing faster as it falls, kept under the deck so it never pierces the
cloud mass), a jagged bolt thrown on the `strike` event and faded in 0.22 s, and `say`-lines
that teach the ring (`STRIKE INBOUND — CLIMB ABOVE THE ARC`). None of it touches the sim's
randomness: the juice rngs (`rainRng`, `sprayRng`, `boltRng`) are presentation-only mulberry
streams, exactly like the spray.

**Honest gaps (slice 4):** no rig quotas or upgrades still (landed in slice 5 — below); the
flare is still cosmetic; wind push has no visual on the ship itself (the rain shear and the
drift are the tell); distant cells don't dim the moon.

## The rigs task, and they upgrade (slice 5)

The rigs stop being pure paywalls and become **tasks**. Every rig seeds a CONTRACT
(`spawnRigs`): `RIG_QUOTA` (3) deliveries to fill it, +`RIG_QUOTA_AREA_STEP` (1) per area
beyond the first. Deterministic from area — **zero new rng draws**: the lockstep stream never
moves on its own, and `tier`/`contract` ride `hashState` like any other sim state (`stateOf`
carries `rigContract`, the task left across the field).

- **Fill it**: each set-down ticks the contract down. While carrying, the HUD reads the
  nearest rig — `RIG T# · CONTRACT done/len` — so the task is legible mid-flight.
- **Pay it off**: a FILLED contract pays `QUOTA_BONUS` (900, +`QUOTA_BONUS_AREA_STEP` 300 per
  area) on top of the deliveries, and the crew patches `QUOTA_REPAIR` (30) hull, capped at
  `HULL_MAX`.
- **Upgrade it**: `tier++`. An upgraded rig pays `TIER_PAY` (150) more per delivery and tasks
  a longer contract next (`contractLen` grows +1 per tier above 1). The crown beacon wears
  the tier colour — red → amber → green → blue (`TIER_BEACON` in `art.js`) — and the
  `rebuildRigs` on the delivery makes the upgrade visible on the steel.
- **The flare payoff**: the `quota` event fires signal flares from the rig's flare stack —
  additive spheres that climb, slow against the night, hang and fall (`flareRng`, a
  presentation-only mulberry stream — the same law as the spray and the bolt juice). A whistle
  up, a higher chime, a burning hiss; the `say`-line names the bonus, the patch and the new
  tier. Cosmetic by design — the sim never sees a flare.
- **A clear re-seeds**: new waters, new jackets, fresh contracts at tier 1 — the upgrades die
  with the area, like the deliveries.
- **The autopilot is untouched**: it still flies the survey→winch→stow/set-down cycle and
  delivers on every win-proof seed; the contract is a player-facing task the proof doesn't
  need. `skyhookcheck` section 9 pins the whole ladder — seeds, fill, bonus, patch (exact and
  capped), tier pay, re-seed, hash — and four mutants (`quotaskip`, `tierflat`, `norepair`,
  `bonusoff`) each go red.

**Honest gaps (slice 5):** the contract read lives on the carry HUD only — there is no
per-rig board anywhere else (landed in slice 8 — below); the tier beacon colours cap at four
(tier 5+ keeps the blue — landed in slice 9, below);
wind push still has no visual on the ship itself, and distant cells still don't dim the moon
(slice-4 gaps that remain).

## The ship feels the wind (slice 6)

The push law from slice 4 was invisible on the ship itself — the hull drifted and showed
nothing. Slice 6 makes the ship feel it, **presentation-only**: the sim's push loop stays
verbatim (bit-identical accumulation, the hash never moves) and everything new reads a pure
mirror of it.

- **`windAt(g, x, z)` — the law as a named function** (`sim.js`): an exact mirror of the
  tickSim push — winch gate, per-cell linear falloff, storm scaling, multi-cell vector sum —
  no mutation, no rng. The renderer, the rain and the checks all read the SAME law. The
  hand-copied text differs from the sim's push line on purpose so the mutant anchors stay
  unique; the differential pin is what proves the mirror.
- **Crab and heel**: `windAt` at the hull, renderer-eased (~1 s, `windEase`) so gusts build
  and fade. The nose weathervanes upwind (≤ 0.09 rad) and the hull heels downwind (≤ 0.13
  rad), added to the turn bank; the slung hook's idle sway gains its downwind component, so
  the rope reads the air at the work cam too. Drawn pose stays a function of logical state
  plus presentation easing — the same category as the prop spin.
- **The rain shear obeys the law**: every streak inside a system shears toward `windAt` at
  ITS OWN position (slice 4 sampled a random cell bearing instead) — streams hardest at the
  core, dies at the edge, and DP stills it while the winch works, exactly like the hull.
- **Vapor strips off the envelope**: above `VAPOR_PUSH_MIN` (2 m/s) of hull push, pale wisps
  tear off the windward side — spawned on the ellipsoid surface facing into the wind
  (6.2 × 22, ship-local, through `matrixWorld`), streaming downwind in world space. Additive
  point pool (`VAPOR_MAX` 220, `vaporRng` — presentation-only), ~1 s lives, each wisp fading
  over its last 0.4 s through the additive color.
- **The air howls**: AudioController's wind-rush bed (#3300 — the same opt-in law Skyward
  rides). `startLoopWind` at run start, `setLoopWind` per frame from the push at the hull —
  gain and cutoff open together — zero outside a cell: fair weather is silent, a gale is
  audible with eyes closed. Stopped at the over-card and at teardown, like the engine and
  storm beds.
- **The harness**: `skyhookcheck` §10 pins the law — zero-outside, edge-zero, core, half-
  radius and 90 % falloff, multi-cell vector sum, storm scaling, the DP and done gates,
  purity across 50 reads, and a one-tick **differential mirror** (same seed, wind vs wind=0:
  the position delta IS `windAt·dt`). The mirror tolerance is 1e-4 m, not exact, because the
  sim eases speed, integrates cruise and ramps the storm before the push reads the moved
  position (~2.5e-5 m of legitimate drift); exactness lives in the hand-copied-law pin (1e-12).
  Two mutants join the suite — `windat-fade` (falloff desyncs) and `windat-gate` (the winch
  gate dies) — and the slice-4 `wind` mutant now also goes red through the differential pin.
  DEV hooks: `__skyhookTest.wind()` (the live vector at the hull) and `.warpCell(i)` (park at
  a cell's core — max push, everything fires at once), plus a DebugKit wind-push readout.

**Honest gaps (slice 6):** the contract read still lives on the carry HUD only (no per-rig
board — landed in slice 8, below); the tier beacon colours still cap at four (landed in
slice 9, below); distant cells
still don't dim the moon (landed in slice 7, above).

## The moon dims with the approaching systems (slice 7)

Fair weather sat under a moon that never noticed: the sky drew the same disc whether a
system was one radius out or ten. Slice 7 makes the night read the storm field — the closer
the systems to the core, the darker the moon gets. **Presentation-only**: `tickSim` never
calls `moonDim`, so the hash never moves.

- **`moonDim(cells, x, z)` — the law as a named function** (`sim.js`): per system, a linear
  penumbra grip `1 − d/(r·MOON_REACH)` (reach 2.4 radii — zero outside it) times a life grip
  `min(1, life/MOON_LIFE_FADE)` (40 s — a dying system lets go), summed over the field and
  capped at `MOON_DIM_MAX` (0.72): **a shred of moonlight always stays**, the sea never goes
  ink-black. No storm term — the storm's bite already lives in the curtain and the sky glow.
- **The sky obeys**: `buildSky` grew a `uMoonDim` uniform; the shader scales the disc and its
  halo by `1 − dim·0.9`, so at the cap the moon is a pale smear behind the rain.
- **The night obeys too**: the moon light dims `1.15 → 0.23` at full ease (the storm's
  lightning flash stays absolute — it must out-punch the murk), the hemisphere fill drops
  35 %, and the sea's glitter path fades 85 % — the moonlit lane on the water narrows as the
  systems close in. All renderer-eased (~1 s, `moonEase`) so the dim breathes rather than snaps.
- **The harness**: `skyhookcheck` §11 pins the law — fair weather zero, cap at the core and
  never zero, the penumbra (linear just past the cap point at 0.67 r, `1 − d/(r·REACH)` at r
  and 1.5 r, zero beyond reach), three-system sum, half-life grip, monotone approach, and
  purity across 50 reads. Three mutants join — `moondim-reach` (falloff desyncs),
  `moondim-nolife` (the dying-system release dies), `moondim-clamp` (the cap dies — the moon
  could go fully black). DEV hooks: `__skyhookTest.moon()` (live dim/ease/light) plus a
  DebugKit moon-dim readout.

**Honest gaps (slice 7):** the contract read still lives on the carry HUD only (no per-rig
board — landed in slice 8, below); the tier beacon colours still cap at four (landed in
slice 9, below).

## The rig reads its own task (slice 8)

The contract lived on the carry HUD alone: fly to a rig with no load aboard and the steel
showed nothing of its task — you filled contracts by memory and guesswork. Slice 8 puts the
read on the rig itself: a diegetic steel board at the deck's south rail, painted with the
contract law's own numbers. **Presentation-only**: `tickSim` never calls `contractBoard`, so
the hash never moves.

- **`contractBoard(rig)` — the read as a named law** (`sim.js`): `{ tier, done, len }` where
  `done = clamp(len − contract)` — exactly the fills the board may show, never more. Pure, no
  presentation, no rng.
- **`boardDirty(prev, next)` — the no-lie mirror rule** (`sim.js`): fires on the first paint
  (`!prev`) and on ANY field moving (`tier`, `done`, `len`); silent when nothing moved. A
  frozen board is a lying board, so the check is deliberately dumb — three `!==` comparisons.
- **The board**: `buildBoard(rig)` (`art.js`) — two posts and a slatted panel at the south
  rail, painted on a 1024×512 canvas (2× — the plate is a fixed 6.8m×3.2m
  world surface, so half-resolution glyphs read as a few blurred pixels at
  range): rust blotches and rivets on a seeded rng (0x8A0D — the
  plate never shimmers between repaints), a stencilled `C O N T R A C T` header, the tier chip
  in its beacon colour, the big `done/len`, a progress bar with a tick per delivery, and a
  pay line — `EACH DROP <n> · FULL +<n>` under the bar (#6393 gap 4) — fed by `rigPay`/
  `quotaPay`, pure mirrors of the sim's own deliver/quota arithmetic, so the board can never
  drift from what the sim pays. `area` threads presentation-only through
  `buildRig`/`buildBoard`/`paintBoard`/`redraw`; `rebuildRigs` runs on boot, clear and every
  set-down, so the line is never stale.
  Self-lit (`MeshBasicMaterial`) like the deck lamps — it reads at night and in the storm.
- **The draw loop obeys the mirror**: each frame reads `contractBoard(v.r)` and repaints only
  when `boardDirty` fires; the panel yaws (yaw only) to face the ship, so the board reads as
  the rig looking at you. Rebuilds (a fill rolls the tier) get a fresh board via `rebuildRigs`.
- **The harness**: `skyhookcheck` §12 pins the law — fresh boards read `{done:0, len:quota,
  tier:1}`, one scripted delivery moves exactly one board, a full contract rolls the tier
  (tier 2, done 0, len quota+1), purity across 50 reads (hash/contract/tick never drift), and
  the mirror fires exactly on change and first paint. Three mutants join — `board-lie` (the
  board shows the remainder), `board-dirtydead` (the mirror never repaints), `board-noretask`
  (the refilled contract starts at the flat quota — a phantom first fill). DEV hook:
  `__skyhookTest.board(i)` (live read + yaw vs. the ship-bearing law) plus a DebugKit boards
  line. Teach line: "RIGS WEAR THEIR TASK ON THE DECK BOARD — FILL A CONTRACT FOR BONUS PAY".

**Honest gaps (slice 8):** the tier beacon colours still cap at four (tier 5+ keeps the blue,
on the beacon and the board chip alike — landed in slice 9, below); the board shows counts,
not the pay table (what a delivery is worth lives on the HUD — closed by #6393 gap 4:
the board now wears its pay line, see above).

## The crown keeps ramping (slice 9)

Slice 5 gave the crown beacon four colours and clamped past them — tier 5+ kept the blue on
both the beacon and the board chip, and the clamp lived **twice** (beacon material, board
paint) where it could drift. Slice 9 closes the chain's last rung: **the crown law** — one
pure function, every tier wears its own colour, no clamp anywhere.

- **`tierBeacon(tier)` — the crown law** (`art.js`, beside the palette): `TIER_BEACON` grows
  to eight. T1–T4 are the shipped ramp and never move (red `ff3b30` → amber `ffb340` →
  mint `9dffb0` → sky `7fd7ff`); T5–T8 turn elite — violet `c79bff` → magenta `ff6ad5` →
  lime `d8ff54` → white-hot `ffffff`, the forge's own incandescent. Past eight the ramp
  **cycles** (`(tier−1) % 8`): a clamped crown is the old disease. The T# the chip prints
  beside the colour is the authority — the colour is the rank flash.
- **Both wearers read the one function**: the crown beacon's material and the board's tier
  chip + progress bar all call `tierBeacon`, so they can never lie about each other — the
  old clamp was duplicated at both sites and could have drifted.
- **Presentation-only**: `tickSim` never calls `tierBeacon` — the hash never moves. (`tier`
  itself has ridden `hashState` as sim state since slice 5.)
- **The harness**: `skyhookcheck` pins the crown — T1–T4 exact (never re-litigated), T5–T8
  exact and none the old blue, eight distinct entries, the wrap (T9=T1, T12=T4, T16=T8),
  `buildRig`'s beacon agreeing with the law across the wrap, purity across 50 reads and the
  empty-rig guard. **159/159**; the `beaconstale` mutant (the clamp returns) goes red on the
  wrap pin.
- **DEV hook**: `__skyhookTest.tier(i, n)` sets a rig's tier, re-tasks the contract like the
  sim and rebuilds — the browser proof reads the law's colour and the beacon's actual one
  back and requires them equal.

**Honest gaps (slice 9):** the board shows counts, not the pay table (slice-8 gap, still
owed); the ramp cycles at eight — a rig ground past T9 repeats colours, and whether a deeper
elite band (or a pulse keyed to tier) is worth it is a taste call; the beacon is a flat
self-lit sphere — no halo, no tier-keyed blink rate.

## The rig rings, and the haul that speaks (slice 10, #6398)

Slice 3's set-down law has a seam the win proof never walked: **DP holds station, so the
engage point IS the stop point** — minus a coast of v²/2·SPEED_ACC that the player cannot
see. Wet carries at 13.2 m/s (0.55× drag) and coast ~7 m; dry flies at 24 and coasts the
full 24 m. Engage outside every rig's `RIG_RANGE` and the cable bottoms out with the load
out of reach: a **silent STOW** — the hold pay, no rig pay, no contract tick. The measured
matrix (5 seeds × wet/dry × engage 8/15/25/40 m): wet STOWed at **every** seed at engage
≥ 25 m. The autopilot dodges it by engaging at `bd < 9`; a human has no way to know, and
the recovery the winch laws already allow (release → creep → haul again) was unbraked near
rigs — `fieldHot` only counted wrecks, so a recovery creep flew at cruise into the legs.

- **The rig rings**: inside a rig's `SURVEY_R`, under `WINCH_ALT`, the field is hot — the
  ship spools down to a work speed even with no wreck near. Same law as the wreck rings,
  same altitude gate ("no winching from the ceiling"), zero new buttons. The approach to a
  deck now brakes itself.
- **The `outrange` callout**: hauling with the hook outside every rig's `RIG_RANGE` while
  the ship sits inside a rig's ring, the sim says so **once per haul** — `OUT OF RANGE —
  RELEASE, CREEP IN, HAUL AGAIN` plus a two-tone square cue. The set-down law itself is
  untouched; the callout names the recovery, and the ring holds the creep at work speed so
  the re-engage stops within reach. Open water stays quiet (`hookOutOfRange` asks both:
  hook off every deck AND ship inside some ring) — there the haul-aboard is the verb.
- **The `warned` flag lives on the winch, not the hash**: reset on `homeHook` and on the
  hauling→hooked release (a fresh episode), never mixed into `hashState` — the determinism
  stream is untouched.
- **The harness**: skyhookcheck §12 — the ring brake (in-ring decay, out-ring cruise held
  to the letter, above-`WINCH_ALT` the ring sleeps), the callout (wet 25 m speaks once
  before the stow; release-creep-haul delivers end-to-end; engaging in range and open
  water stay silent). **167/167**; the `ringoff` and `calloutoff` mutants go red.
- **DEV hook**: `__skyhookTest.stageLoad(i, dist, wet)` stages a hooked load `dist` m from
  rig i at head 11 — the browser proof of the callout line.

**QA polish (#6404, slice 10 follow-up) — the rings glow:** the wreck rings pulse, the rig
rings were invisible — the approach could brake itself with no read of why. Each rig now wears
the same ring language as the wrecks: one shared `RingGeometry(SURVEY_R - 2.3, SURVEY_R, 56)`
per scene, `PALETTE.ring`, horizontal at the local water, floated just over the swell. The fill
mirrors the sim's own brake condition — inside `SURVEY_R`, under `WINCH_ALT`, the same geometry
and the same altitude gate as the sim's rig rings — faint over open water (opacity 0.32, visible
through fog) and bright and pulsing inside (0.85, `1 + sin(t·6)·0.04`, the wreck ring's own
beat). Presentation only: nothing enters `stateOf` or the hash. The browser proof: warp the
ship 16 m out (inside the ring) and 40 m out (open water), then deckView — the ring reads
bright inside and faint outside, same as the wrecks.

**Honest gaps (slice 10):** the callout is a voice, not a hand — the player still releases
and creeps themselves (by design: the winch laws are the spec); a dry 40 m engage still
coasts past the deck before the ring can bite at 24 m — the callout is what catches that one.
(The "no visual for the ring" gap shipped in #6404, above — the contract's urgency is slice 12's
own ring, not this gap.)

## The drawn rig rides the swell (slice 11, #6407)

The deck-catch law reads the **legal water**: `deckCatch`, the jacket collision, the
deliver event and the autopilot hover all compute `seaHeight(sea, rig.x, rig.z, t, storm)
+ RIG_DECK` **every tick** — the deck rides the swell. The render did not: `rebuildRigs`
placed each rig group's y **once at build time** and the draw loop "stood fixed". Every
wave the law moved and the drawing didn't. Measured on main (6 seeds × 300 s): worst
divergence **+7.0 m** (seed 0x515A7E @ t≈295 s), against an asymmetric catch band of
`[deckY−0.6, deckY+2.5]` — a hook at the *drawn* deck catches only when the divergence
lands in `[−2.5, +0.6]`. Set-down-at-drawn-deck failed **28–56%** across the seeds, and
each miss is the slice-10 disease one axis over: **silent** — `RIG_PAY` + contract tick
become `SALVAGE_PAY`, no callout, because the callout covers the *horizontal* miss and
the vertical one was invisible. The storm sweep broke the band at **every** level ≥ 0.12.

The sim is LAW (fidelity beats provability) — the fix mirrors it in the render, one line:

- **`rigDeckY(sea, x, z, t, storm)`** (sim.js): the law's own number, exported — the four
  inline `seaHeight(...) + RIG_DECK` copies replaced, bit-identical (hashes and §5's
  hand-copied deliver pin stay green). One source of truth; the render and the checks
  cannot drift from the law again.
- **The mirror** (index.jsx rig draw loop): `v.group.position.y = seaHeight(gs.sea, v.r.x,
  v.r.z, t, gs.storm)` — the wreck-bob's own call, same clock (`t = gs.t`), so drawn deck
  == legal deck **bit for bit**, not approximately. The whole jacket rides: legs, deck,
  flame, crown beacon, board, stacked steel — all children of the group.
- **skyhookcheck §13**: `rigDeckY` is the law (float-**equal** to the hand copy at every
  storm level — §5's epsilon-free deliver pin demands it), the deck genuinely travels with
  the water at full storm, purity across 50 reads, and the mirror line source-pinned (the
  wreck-bob's call verbatim). **171/171**; the `deckfreeze` mutant (the law stops riding
  the water) goes red — 3 pins.
- **DEV hook**: `__skyhookTest.rigY(i)` → `{ drawnDeck, legalDeck, diverge, storm }` — the
  browser proof reads the divergence directly; with the mirror it is 0 at every storm.

**QA polish (#6430, slice 11 follow-up) — the waterline:** the legs plunged
into the sea with no treatment where they meet the moving water. The render
now gives each leg three parts at its own footprint — a flat foam ring riding
the local sea (the sea's own crest-foam colour), a dark wet collar hugging the
leg at the waterline (steel darkening where it meets the water), and a small
additive spray puff above it — all riding the same swell the group rides, one
level down at each foot, and pulsing deterministically (sin-pulses, no rng
streams). Presentation only: nothing enters `stateOf` or the hash. The draw
loop samples `seaHeight` at each footprint's own x/z; the browser proof reads
it via `__skyhookTest.waterline(i)` → per-leg `{ lx, lz, localWater, foamY,
collarY, puffY, diverge }`, and skyhookcheck §17 pins the treatment in the
build (geometry, transparency, additive plume) and the render mirror's
lines.

**Honest gaps (slice 11):** the jacket *rides* rather than *stomps* — a real jacket platform
is fixed to the seabed and the deck-catch law says the deck rides the local water, so the
render follows the law, not the oceanography (the rule is the spec); the mirror updates on
draw ticks, so a paused sim freezes both alike (the law's clock is the sim's, and the sim
is paused); `rigDeckY` reads water at the rig's own x/z — the legs' footprints are not
individually sampled (they never were; `RIG_FOOT` is collision-only).

## The contract's urgency (slice 12, #6423)

Slice 10's ring brake keyed off the rig's ring alone — the last delivery of a contract
braked at the same 6 m/s loiter as every other, so the money approach felt identical to
the routine one. The field now reads the ring's **task** as well as its geometry: one
constant, one branch, no new buttons.

- **`RIG_URGENT_LOITER = 3.5` m/s** (sim.js): inside the unique firing rig's ring
  (rings seed ≥260 m apart, `SURVEY_R` is 24 — the rig that fires is *the* rig) with
  `contract === 1` — its last delivery — the brake target drops from `LOITER` (6) to the
  work crawl. `speedTarget = winching ? 0 : fieldHot ? (hotUrgent ? RIG_URGENT_LOITER :
  LOITER) : CRUISE`; wet carry stacks on top (§11's law, unchanged): urgent + wet is
  3.5 × 0.55 = **1.93 m/s**, fresh + wet stays 3.3.
- **Why 3.5**: at `SPEED_ACC` 12 she spools 24 → 3.5 in ~1.7 s and, once at target,
  coasts **~0.5 m** past a dead stop (6 m/s coasts ~1.5 m) — the last winch is flown
  precise, and the deceleration is legible from outside: an urgent rig visibly drags her
  down harder than a fresh one. The beacon already colors the urgency; this is the
  handling half of the same sentence.
- **Untouched**: the wreck-ring branch, DP's `winching ? 0`, ring radius, the
  above-`WINCH_ALT` sleep, §12's fresh-ring LOITER pin to the letter (default rigs carry
  `contract = 3 > 1`, so the old pins read the same law). Urgency only scales the rig
  ring's brake target.
- **The harness**: skyhookcheck §14 — the urgent crawl is below `LOITER`, converges to
  the crawl inside budget, sits under the work speed (the drag is visible on a winch
  pass), the fresh ring holds `LOITER` verbatim, wet-urgent stacks to 1.93, and the ring
  sleeps above `WINCH_ALT`. **177/177**; the `urgentoff` (urgency branch off) and
  `urgentwrong` (constant == LOITER) mutants both go red on the crawl + convergence pins.
- **DEV hook**: `__skyhookTest.urgency(i, urgent, dist)` — sets rig i's contract to 1 or
  fresh, parks the ship at cruise `dist` m out heading in, winch stowed. The browser
  proof stages urgent vs fresh and reads the speed trace: ~3.5 vs ~6.

**Honest gaps (slice 12):** the crawl is a field, not a hand — it keys off `contract ===
1` only (a mid-contract rig shows no gradation; the quota steps down whole), and the
brake is the airframe's, flown by anyone aboard: manual and autopilot alike feel the
drag, but neither can outring it — the field IS the brake, one law (§10) worn harder.
The route to the ring remains the player's; urgency only sets the speed inside it.

## The last load speaks (slice 13, #6424)

Slice 12 gave the final delivery a *handling* voice — the urgent ring crawls the approach
down to 3.5 m/s. The haul itself was still silent: a load winched for a rig one delivery
from closing its board said nothing that this was the last set-down it would ever take.
The winch now speaks once, in the same per-haul voice as the out-of-range callout.

- **The `lastcall` event** (sim.js): in the hauling chain — after deck catch, the
  out-of-range warning and the stow have all declined to speak this tick — with
  `!wch.alled` and a rig at `contract === 1` within `CARRY_RANGE` (170 m, the autopilot's
  own carry reach) of the **ship**, the nearest such rig latches `wch.alled` and the sim
  emits `{ type: 'lastcall', x, z }`. Once per haul; the latch mirrors `wch.warned`
  (reset on the hauling→hooked release and on `homeHook`), never mixed into `hashState`.
- **The voice** (index.jsx): `LAST LOAD FOR THIS RIG — SET HER DOWN, FILL THE CONTRACT`
  for 3.0 s over a rising two-tone sine (587 → 880 Hz) — distinct from the out-of-range
  square cue and the quota chime, and drained through the same event line.
- **Why ship distance**: the call is about the carried load's *target*, and the ship is
  the player's frame of reference; `CARRY_RANGE` is already the law for "a rig the
  autopilot will carry to", so the callout names a delivery the field would actually
  make.
- **Untouched**: deck catch, the out-of-range callout, the stow pay, §12's ring brake and
  §14's urgent crawl — `lastcall` is the final `else` of the hauling chain and speaks
  only when nothing else spoke this tick.
- **The harness**: skyhookcheck §15 — the call fires exactly once hauling toward a
  last-delivery rig, a fresh rig hauls in silence, no rig inside `CARRY_RANGE` stays
  quiet, a mid-haul release gives the next haul a fresh call (the latch reset pinned
  between the two hauls), and the render drain's line is source-pinned. **182/182**; the
  `lastcalloff` mutant goes red on the fire + re-arm pins.

**Honest gaps (slice 13):** the call is a voice, not a hand — it says the board wants this
load, but marks nothing on the water (the beacon carries the urgency's colour; its
legibility at 100 m+ is #6424's own next item), and it fires per *haul*: release and
re-engage and it speaks again — the same fresh-episode law as `outrange`, by design.

## The crown reads at distance — and the storm teases (QA polish, #6424, items 2+3)

Slice 13's gap: the beacon's colour law (slice 9, `TIER_BEACON`) is pinned and right, but
past ~100 m the crowns are a few pixels and eight hues blur into "a light". Item 2 asked
for brighter emissive, a per-tier flare cadence, or colour spill on the deck — all three
legs shipped, presentation only; the colour law never moves. Item 3 asked for a faint
wind-lean or drizzle fringe a hundred metres out — both shipped, on one law.

- **The flare cadence** (art.js): `TIER_FLARE` + `tierFlare(tier)` — a pure table beside
  `tierBeacon`, same cycling law (`(tier || 1) % 8`, the empty rig wears T1). T1 keeps the
  shipped 2.0 s period / 0.14 s on — law, pinned; the ramp climbs to T8's 0.85 s / 0.10 s
  sharp strobe, so an upgrade reads as *rhythm* at distance even when the hue cannot. The
  beacon core grows 0.35 → 0.55 so the flash itself reads past ~100 m. The draw loop
  blinks on `tierFlare(v.r.tier)` per rig; the halo still waits between blinks (#6432).
- **The deck spill** (art.js): `beaconSpill` — a flat additive `CircleGeometry(4.5, 28)`
  of the tier colour under the derrick foot (deck slab + 0.07), drawn from `buildRig`'s
  return. When the crown fires, the flash lands on the deck around it: the tier's light
  reads at distance as a *pool*, not just a pixel. The draw loop swells it with the blink
  (opacity 0.08 → 0.3, scale 1 → 1.12). Same additive language as the halos.
- **The tease law** (sim.js, the `windAt`/`moonDim` pattern): `TEASE_REACH = 100` and
  `cellTease(cells, x, z)` — how hard a system's rim leaks weather at the ship. Per cell,
  and ONLY while the ship is OUTSIDE the rim (inside, `windAt` owns the air and the tease
  is 0): linear falloff from the rim (`e = d − r`) out to `TEASE_REACH`, **MAX across
  systems, never a sum** — one system's edge is the tell, two overlapping ones must not
  pile up. The vector is the teasing system's own wind in `windAt`'s convention, so a
  leaning streak leans *with* the storm that is coming, not toward it. `tickSim` never
  calls it; the hash never moves.
- **The lean + fringe** (index.jsx): every drop reset adds `teaseNow × 0.45` to its
  velocity — a faint lean with the coming system's own wind, scaled by how close the rim
  is — and outside the rim but inside the reach, the rim leaks a drizzle fringe: drops
  born at `c.r + 6…30` on the ship-facing side (`atan2(ship − cell) ± 0.25`), gated by
  `rainRng() < 0.3 × (1 − e/REACH)`. No new particle pool; the existing rain wears it.
- **The harness**: skyhookcheck §18 — T1's beat, eight distinct climbing tempos, the
  cycle past T8, the spill's geometry/placement/colour, the grown core, the tease's
  zero-inside / rim-1 / linear-falloff / max-not-sum / own-wind / purity, and the render
  mirrors (cadence + spill swell, lean + fringe) source-pinned. **220/220**; the
  `flareclamp`, `t1drift`, `teasedead` and `teaseinside` mutants each go red on a §18 pin.
- **DEV proof**: `tier()` now carries `wantFlare` + `spillOpacity`; `tease()` reads
  `cellTease` at the ship live.

**Honest gaps (items 2+3):** the flare is a blink table, not a glow pass — no bloom or
emissive-map upgrade (the additive halos + spill carry the "brighter" leg); the lean is
a velocity nudge on rain streaks only, not a hull buffet (the tease is a *warning*, the
hull still feels `windAt` inside); and the fringe hugs the rim rather than the whole
approach cone — a cell 150 m off still reads fair, by the reach's law.

## The way home is named (QA polish, #6945 item 2)

The first-time player's ask that broke the run: *"couldn't find any wreck or rig again."*
The field has five wrecks and two rigs scattered over a kilometre of night sea, and the
only marks were rings that dim past a few hundred metres. Item 2 asked for wayfinding;
one pure law and two presentation mirrors shipped. Items 1/3/4 of #6945 stay open with QA.

- **The law** (sim.js, the `windAt`/`moonDim`/`cellTease` pattern): `salvageTarget(g)` —
  the one target worth heading for next. Carrying (`hooked` or `hauling`) → the nearest
  **rig**; empty → the nearest **surveyed** wreck (the winchable one), and with nothing
  surveyed yet the nearest **wreck** — the survey target, so a first-timer has a heading
  from the first second. `done` or an empty field → `null`. Stowed wrecks leave `g.wrecks`
  (the sim filters them), so no done/stowed filter is needed here. Pure: reads state,
  never moves it, no rng; the hash never sees it. `bearing` follows the heading
  convention (`atan2(dx, dz)`, the same as `steerTo`).
- **The HUD line** (index.jsx): `SALV 017° 118m` in the right instrument column between
  HDG and SPD — the bearing relative to the nose (0 = ahead, 0–360) + distance, wreck in
  the ring's warm `#ffb35c`, rig in the beacon amber `#ffc857`, dimmed `---` when the law
  reads null. DOM refs like every other HUD line — no React re-render per frame.
- **The off-frame chevron** (index.jsx): rings and crowns already mark an on-frame
  target, so the chevron fires ONLY when the law's target is off camera. The target is
  projected through the chase camera; behind the camera plane it flips through the
  centre; otherwise it clamps to the rim (0.88 margin) and the `▲` glyph rotates to point
  at it (`atan2(nx, ny)` — screen-x right, NDC-y up). Hidden in attract and in the DEV
  deck cam. DOM element, `pointerEvents: none`, positioned by the draw loop.
- **The harness**: skyhookcheck §19 — surveyed-first over nearest, the zero-surveyed
  fallback, rig-while-carrying, the bearing convention at 0° and 90° noses, the
  done/empty/null gates, purity across 50 reads with the hash untouched, and the render
  mirrors source-pinned (HUD line, chevron project/flip/hide). **234/234**; the
  `salvage-surveyedskip`, `salvage-carrying`, `salvage-bearing` and `salvage-donegate`
  mutants each go red on a §19 pin.
- **DEV proof**: `__skyhookTest.salvage()` returns the law's live read (`kind`, `dist`,
  `bearing`, `rel` — the nose-relative degrees the HUD wears); DebugKit gains a
  `salv <kind> <dist>m` line.

**QA (#6957):** the item-5 check — a *near* target marked by its ring/crown never shows the
chevron — is verified, not changed: the §19 law is pinned (chevron off-frame only) and rings and
crowns mark an on-frame target by design. The §19 mirrors remain the law source.

**Honest gaps (item 2):** the chevron is a rim arrow, not a path — it says "that way",
not "go there"; terrain-free ocean means a straight line is the path, but a rig's legs
still ask for the manual clearance the jacket law teaches. The HUD line names ONE target
— while two surveyed wrecks sit on opposite bearings the player reads the nearer and
must bank for the other (the survey ring still marks both). And the law is the renderer's
read only: the autopilot keeps its own covered-wreck preference (slice 12's pacing law),
so attract flight and the player's arrow can momentarily disagree — the arrow never
moves the sim, by design.

## Attract mode is the win proof

The title screen flies `autopilotPad` — the same autopilot `skyhookcheck` graduates on. A done
attract sim re-seeds. If the attract ship can clear an area, the rules are sound.

## The survey vantage — the ring stays in frame (QA polish, #6948 = #6945 item 1)

The survey ring is 24 m and the wreck is a distant smudge; at cruise altitude the *target*
dropped out of frame, so the act of choosing where to survey happened blind (#6945 item 1).

`surveyVantage(g)` in the sim is a pure law: the nearest unsurveyed wreck, `want = 1` inside
`VANTAGE_FULL` (34 m), a linear ramp to 0 at `VANTAGE_IN` (90 m), and 0 once every wreck is
surveyed (nothing left to show — the camera rides home). The renderer eases a `vantageBlend`
toward `want` and, while it rides, pulls the chase cam +20 m back and +20 m up and drops the
look target onto the wreck's ring (water +6 m) — the target sits framed from the whole ramp in,
and the blend rides the same ramp the law computes. `warpWreck(i, dist)` (DEV) parks the ship
`dist` metres off wreck `i` so the frame is photographable from the check; `vantage()` reads
`{idx, dist, want, blend}` back.

It is presentation-only: the law never mutates, the hash is blind to the camera, and the work
cam still owns the frame while the winch is working (workBlend applies after the vantage lerp).
`skyhookcheck` §20 pins the target pick, the ramp midpoint and endpoints, the surveyed skip,
all-surveyed zero, hash purity, and three render mirrors.

## The strike tell owns the frame (QA polish, #6965 = #6945 item 3 = #6957 item 3)

The bolt is the only hazard that can end a run, and its tell died exactly when it mattered
(#6945 item 3): the warn ring drew depth-tested at its honest water position, so on a
close-and-low strike — the moment evasion is hardest — the ring hid beneath the hull
envelope, and an impact off camera had no tell at all.

The fix is renderer law; the sim is untouched (the pending bolt stays hashed state):

- **The ring cannot die under the hull.** `warnMat` draws with `depthTest: false` (and
  `fog: false`) and the ring's `renderOrder` is 30 — the same true `STRIKE_R` geometry at
  the same honest water position, with the occlusion dead. A close-and-low strike reads as
  the amber ring over the envelope. The beam stays depth-tested: it is the ambient column,
  the ring is the tell.
- **Off-frame, the rim takes it.** When the impact projects off the VISIBLE frame (or behind
  the camera plane), an amber chevron on the rim points at it, with the live fuse (`2.2s →
  0.0s`, clamped at zero) riding beside the glyph. The rim is the water's rim, not the
  wrapper's: the canvas is full-bleed and the chrome rails cover its outer bands, so the
  clamp lives in pixels inside `--rail-w` and above the HUD band (`rimTell`) — the
  old NDC 0.88 clamp landed the tell under the wood, invisible on desktop. One law,
  both chevrons: the wayfinding one rides the same `rimTell` (flip through the
  centre behind the camera plane; the glyph rotates from screen centre toward
  the true bearing).
- **Survival beats wayfinding.** While a bolt is pending the wayfinding chevron yields the
  rim (`!gs.strike` gate): the frame carries one tell at a time, and it is the one that can
  kill you.
- **The ring brightens when it bites (#6957 urgent boost).** In the warn branch, an
  `urgent` flag — the same condition the autopilot's climb mirrors
  (`dShip < DODGE_R && clear < STRIKE_ALT + 2`, inside the dodge arc and under the arc) —
  boosts the ring and beam opacity and speeds the pulse, so the ring reads through the
  hull band at minimum. No geometry, no sim state changes.

DEV hooks: `strike(dist, bearingDeg, clear?)` arms a bolt at the sim's own forward law
(`(sin h, cos h)`), park the cadence (`nextStrike = 99`) and, when `clear` is given
(default 25 m), park the ship inside the surge band at `clear` metres so the ring
legibility is photographable from the check; `strikeTell()` reads the live state back —
pending/fuse, `ringDepthTest`, `ringOrder`, chevron display, fuse text and the
wayfinding chevron's yield. DebugKit's `STRIKE AHEAD` fires the former.

`skyhookcheck` §21 pins the ring's depth law, the wayfinding yield, the fuse text and the
hook's honest arming with source mirrors (index.jsx needs JSX, plain Node cannot import it);
`--mutate=striketell` puts the depth test back and must go red.

## The side-corner vantage (QA, #6957 item 1)

The vantage pull (+20 m back / +20 m up from #6948) still rides on the ship's axis — the
camera→ring line ran straight through the ~47 m airship envelope, so the ring sat in the
lower-middle hull band when the ship was almost level with the target. The projection now
also steps the camera sideways a `vb * 27` m along the perpendicular (`rx = -cos(heading),
rz = sin(heading)`) — the corner, so the look down on the ring never passes through the
hull while both the nose and the ring stay in frame. This is a renderer-only offset beside
the pure §20 ease: the sim, the hash and the §20 mirrors are untouched.

## The survey payout, the live score, and the rim chevron (QA polish, #6957 items 4/4b/8)

Three presentation fixes from the #6945/#6957 wayfinding notes. None touch the sim, the
hash, or the §19/§20 mirrors:

- **The survey payout callout actually says it (item 4).** `say(...)` gained a `replace`
  parameter — the ping preempts the queued intro lines (`SURVEYED  +<pay>`, the
  area-scaled amount, 2.0 s) instead of sitting behind them ~3–6 s. A payout is never worth
  hiding behind a welcome.
- **The live `SCORE` line (item 4b).** The right instrument column reads `SCORE` above `ALT`,
  a DOM ref fed from `g.score`. No re-render; no sim change.
- **The rim chevron stays readable at 390 px (item 8).** The chevron grew to 26 px with a
  stronger text shadow and a dark pill background under narrowUI — readable at the left rim
  on a phone with narrowUI 0.26.

**Deferred (#6957 judgment calls, unchanged):** a single named target (the law names the
nearest one — two opposite-bearings surveyed wrecks still leave the player to bank for the
far one; the survey rings still mark both), and attract-vs-arrow — the attract autopilot
keeps its own covered-wreck preference (slice 12), so the arrow never moves the sim by
design. Both are noted, not changed.

**Honest gaps:** the urgent boost matches the autopilot climb condition, not a
player-settable threshold; the callout replacement drops the intro queue when it fires (a
rare double-ping window, by design — the payout is worth more than a welcome line).


## The nose names what it points at (wayfinding intent leg, #6988)

The #6957 deferred judgment is built out: `salvageTarget` named the *nearest*
candidate whatever the nose did, so two opposite-bearings surveyed wrecks made
the HUD row against the steer — bank for the far one and the read still named
the one behind. The law now reads intent first:

- **the nose cone** (`WAYFIND_CONE`, 50°): among the candidates inside it, the
  one **closest to the nose** is named — the target the player is actually
  steering at;
- **the nearest fallback**: when the nose points at nothing (a fresh run's
  first-second heading, every candidate off-nose) the nearest candidate is
  named — the pre-#6988 behavior, unchanged;
- **one law shape, both lists**: rigs while carrying, surveyed wrecks (else
  wrecks) empty — the pick is a single rule, so carrying gets the same feel as
  walking.

It is still a pure read: heading is read, never written; the hash never sees
the law; the sim never calls `salvageTarget` — the SALV HUD line, the off-frame
chevron and the browser proofs mirror it, and the attract autopilot keeps its
own covered-wreck preference (slice 12), so no pinned stream can move.

**Pins:** skyhookcheck §19 — (a)/(b) re-scoped to the new pick; (h) the
deferred judgment itself (the opposite-bearings pair: the nose names the far
one over the near one behind, and banking back names what the nose is on past
an even-nearer off-nose rival); (i) aimed beats nearer-off-nose; (j) carrying
obeys the same law. Mutant proven: `aimed || near` → `near` fails four pins;
restored, 254/254 green.

**Browser proof (seed 11, real Chrome, real key events):** survey two wrecks,
then bank the nose onto the far one (7° off) while the near one sits 87° off-nose
and 60 m closer — the hook, an independent node-side re-implementation of the
law, and the drawn `SALV 353° 135m` all name the far aimed one. Bank off every
surveyed wreck and the law falls back to the nearest (95 m) with the HUD line
and the off-frame chevron mirroring it. Zero page errors; the sim ran through
both surveys untouched by the law (pure read, as pinned).

**Honest gaps:** the urgent boost still matches the autopilot climb condition,
not a player-settable threshold; the callout replacement still drops the intro
queue when it fires (by design); the read still names ONE target at a time —
the rings mark both wrecks, but the line names the one the nose is on (by
design since #6988: cycling or a dual read is a taste call, not a gap).

## The cabinet remembers (scout round, #9454)

The rung-6 scout round played the game as a player — attract, a full desktop
session on real keys with a ~300 ms state probe (survey → winch → stow cycles
to score 1400, the storm ramp live, the strike fuse warning on its ~9 s cadence),
three probe iterations to learn the winch state machine, a sea leg, and both
phone legs at 390×844 (tap seats; the stick pad and the WINCH chip render; zero
pageerrors). One player-visible gap: **the cabinet had no memory** — no TOP or
HIGH SCORE anywhere, no localStorage in the game at all, while the repo ships
`arcade.<game>.top` a dozen times over (Joust, QBert, Tetris…).

Built the same session, Joust's law verbatim: `arcade.skyhooksalvage.top`
behind try/catch (private mode forgets, never throws), loaded at mount, and
**live-updated the moment the score passes the record** — a tab closed mid-run
still keeps the best run flown. The over-card reads `TOP <n>` and tags
`NEW HIGH SCORE` when the run set it; the attract card gains a `TOP <n>` line
once a record exists; `top` joins the harness feedback state.

**Honest gaps after this:** the record is per-browser only — the arcade has no
backend by law, so there is no shared board to beat; and a fresh install's
attract shows no TOP line until a first record exists (nothing to beat yet, by
design). The scout's ruled-outs live on #9454: the deck set-down is reachable
(the attract win-proof flies it and the carry HUD states the band — the probe's
miss was skill), the strike cadence fires on schedule, and the sea leg's 210 m
climb was a probe artifact (stale held keys), not a game law.

**Pins:** browser proof — score a record, die (the over-card tags NEW HIGH
SCORE), reload (the attract card shows TOP), fly a worse run and die (TOP shows
without the tag), localStorage key read back; eslint, `skyhookcheck` and the
build stay green.

## The stick knows up from down (scout round 2, #12710)

The rung-6 scout round played the game as a player again — a 9-minute desktop
run on real keys with a ~150 ms state probe (attract live at 60.5 tick/s, the
run started, the pause rules card up and down, the strike fuse on its cadence
forty-odd times, a sea death leg to the SPLASHDOWN card and a restart from it),
and a phone leg at 390×844 on trusted CDP touches (tap-to-start, stick drags,
the WINCH face held with a second thumb). Two player-visible gaps, one built
this session and one recorded open below. Found: 2.**

The big one is the stick's vertical sign. The touch stick and the gamepad
publish the analog vector in SCREEN space — `virtualDir.stickVec` returns
`y = ny·push` with `ny = (clientY − zone centre)/mag` (thumb BELOW the centre
is positive), `gamepadMap.stickFromAxes` passes W3C `axes[1]` through (stick UP
= −1), and onePad's own quantizer reads that law (`up: y < −dead`). This game's
`simTick` read the opposite — `pad.y > 0.25` as up — so every down drag
climbed (up wins the `vyTarget` ternary) and dive was unreachable: the phone
leg measured a drag-down at **+11.25 m of climb**, and from the y=42 start the
winch gate (`alt < WINCH_ALT 40`) could never open. On the default phone pad
and on gamepad analog the game was unplayable — you could survey, and nothing
else. **Built this session (#12710):** `sim.js` and the DEV tick hook read the
store's law (negative y = up); `skyhookcheck` §22 pins it from both ends — the
drags a thumb makes, the analog band under the quantizer, the keyboard law
untouched, the hook source-pinned — plus the `dive-sign` mutant. Fail-once
proof: 4 red before the fix, 260/260 green after, mutant caught.

- **OPEN — the over-screen re-seeds the dead run. When a run dies, the loop's
  attract branch (which has no screen check) sees `gs.done` and replaces the
  dead game with a fresh `ATTRACT_SEED` game, autopiloting it behind the over
  card: the chase camera snaps (`camInit = false`), the wreck field rebuilds,
  and the bottom HUD strip keeps painting the demo's live telemetry under the
  death card — ALT, HDG, SALV and SPD move while the card says you just
  splashed down. It also makes `state()` and the harness feedback state report
  a fresh game (hull 100, `done: false`) while `screen === 'over'`, so a QA
  bot reading the dead run's state gets the next demo's. The re-seed is right
  for attract ("A done attract sim re-seeds" — the comment's own words) and
  wrong for over: the card should sit over the graveyard it just made, with
  the strip frozen at the death values.

**Honest gaps after this:** the sign fix is per-game — a future title reading
`pad.y` has to read the store's law, and only Skyhook is pinned to it; and the
gamepad analog was equally broken and rides the same fix (one law, one pin).
The over-screen re-seed stays open. Ruled out by play, not filed: the pause
overlay (works — the rules card and RESUME button; the probe's "PAUSED" text
detection was wrong, the shot shows the card), the strike cadence (on
schedule), the attract demo (live, 60.5 tick/s), the restart from the over
card, the over card's own content (title, killer line, score/area/seed, TOP),
the pad geometry at 390×844 (WINCH face 84×84 under the thumb, stick zone
180×180, both readable) and the landscape layout.

**Pins:** `skyhookcheck` §22 (six assertions) and the `dive-sign` mutant;
browser proof — the phone leg's drag-down dives and the touch bot winches a
wreck on the stick alone; eslint, the three scoped lint gates and the build
stay green.
