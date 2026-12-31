# MARBLE RUSH (#3107, rungs 1–3)

A fancier marble roller, original 3D, hanging in the sky — the modern sibling
of MARBLE MADNESS (which stays the faithful 1984 game). In the spirit of Super
Monkey Ball / Marble Blast, with none of their names, courses or art.

## Look page (ART.md Rule 1, written at #8416)

- **Remember seeing:** a chrome marble rolling a teal-edged ribbon hung in open
  sky, the void grading deep below the horizon line.
- **Technique:** full 3D at screen resolution — shader sky dome (palette-graded,
  void depth), PMREM env cube so the chrome carries real reflections; DOM HUD.
- **Palette and light:** four per-sky palettes (dawn/day/dusk/storm): a cool
  blue-teal course against each sky's warm low; sun high, cool fog tone sinking
  the far shelves. The course never changes hue between skies.
- **The one thing that gets real care:** the roll — glass-swirl map plus env
  reflections and the chase cam, so spin, bank and speed read at distance.
- **Must not look like:** MARBLE MADNESS (isometric pixel trackball, top-down,
  closed arena) and TIDAL RUSH (water surface, beach palette, ground horizon) —
  this one is a chase cam over ribbons with no ground anywhere in frame.
- **Ours:** shelves, rivals, names and every texture are generated in code.

## Layout

- `course.js` — the manifold. A stage is DATA: a centerline of segments
  (`[len, k, grade, halfWidth, bank]`) plus props pinned in course-space
  (`s` along, `u` across): bumpers, moving bridges, kicker lips with gaps,
  gap segments (`w = 0`), sweeping bars (`{s, A, w, omega, phase}` — a neon
  saw-drum at station s that slides across the road on the moverDeck sine), and
  one checkpoint station `cp` on shelves 6–10. `compileStage()` samples it
  once into tables (heading/x/z/y + k/grade/width/bank/gap/mover), blending
  joins over `SMOOTH` m so curvature and banking ramp in and out (gap widths
  do NOT blend — holes are holes). `pointOf(s, u, y)` is THE bridge: the sim
  rides it, the renderer extrudes from it, the check pins both.
  `moverDeck`/`sweeperBar` are the same sine from both sides of that bridge.
- `sim.js` — pure 60 Hz, seeded, zero `Math.random`. One lateral friction
  budget: curve demand `v²k` vs `G(GRIP + sin(bank))`; the excess throws the
  marble outward at `SLIDE_K`. Edges (`|u − deck| > w + R/4`), gaps without a
  deck, and short landings are falls; bumpers kick +50 with a sideways
  impulse; kicker lips launch at `LAUNCH + 0.16v` when crossed above 6 m/s
  (resolved BEFORE the gap check). Moving decks carry the marble via lateral
  friction transfer. Sweeper bars knock `±5.2 m/s` sideways and bite 28 % of
  speed, with a 0.5 s immunity so one pass is one knock — the knock walks you
  toward the edge, and the edge is honest. Checkpoint gates arm at the
  station; `respawn(gs)` puts you back at `cp − 4` at 8 m/s keeping the
  running clock and score (medals stay honest; it refuses on a clear finish).
  `autoPad()` is the attract driver and the harness pilot: PD steering to a
  lookahead target line (centerline, minus bumper avoidance, plus the mover
  deck at the crossing time, minus the sweeper bar at the crossing time),
  speed capped by the tightest curve ahead, throttle committed before a kicker.
  The player's trick hop (`pad.a` — Space/A) pops off any grounded deck for
  ~0.47 s at a 12% speed cost; air skips sweeper knocks, and a down over open
  sky still falls — `autoPad` never hops, so bot hashes are untouched. The
  trick spin (#7116) rides the same held A: airborne, it winds the marble up
  at `SPIN_RATE`, every completed rotation is a trick, and the stack banks at
  `TRICK_SCORE` each on landing — a gap-fall loses it whole.
- `art.js` — MODERN bar: floor ribbons extruded through `pointOf` with per-
  segment plate shading, seam bands and start/finish checkers; neon edge-rail
  tubes along every solid run; PMREM env cube from a procedural equirect
  (per-sky palette) giving the chrome marble real reflections; a glass swirl
  map so the roll reads; shader sky (gradient + sun disc + bloom), drifting
  cumulus-structured cloud sprites (#8416: lobed silhouette, lit rim, soft
  core), spark pool, contact-shadow blob oriented by the banked
  surface normal. Stage 2 props: a spinning saw-drum bar per sweeping
  station (long emissive cylinder, spinning ridge bands, deck-shadow
  telegraph, cap-glows in hue + 320°, clearly NOT-deck colour), checkpoint
  arches with a road strip that lights green when armed and stays lit.
- `index.jsx` — the cabinet: fixed-timestep loop with catch-up cap, attract
  (autopilot preview + shelf-board picker: ten tiles, per-shelf medal dot,
  ghost-run ring and best time, ◀ ▶ still cycle), GO countdown, medal cards,
  persistent per-stage bests (`localStorage` key `marble-rush-best-v1`),
  fall→retry, post-gate fall → "THE GATE REMEMBERS" → Space respawns at the
  gate, `?` PauseOverlay, stick pad (`VirtualControls`), `tapStart`, trick
  pops (SPIN ×n mid-air, TRICK ×n +pts banking, LOST ×n on a gap-fall).
- `rivals.js` — the shelf's residents (#7149 item 1, rival half): pure, seeded,
  no THREE. One named rival per shelf, each with its own tint and a synthesized
  pace curve (wobble + kick/punch character terms) integrated to a [station,
  clock] staircase calibrated inside the gold→silver medal band — ghost.js's
  `stationAt`/`deltaAt` drive it unchanged. The sim never sees any of it.

## Determinism

`gs` holds no functions, so contract `snapshot/restore` are JSON-exact.
Seed + pads ⇒ identical hashes (`stateHash` quantizes s/u/v/wlat/y/phase/
score/flags + bumper counts + gate-armed/respawns/sweeper-hits). The seed
swings bridge AND bar phases (`mvPhase`, `swPhase`) — same authored track,
different moment. Stages are authored data; expect the same track every time,
on purpose.

## Verify

```bash
npm run rollercheck                 # 124 checks: rules, verbs, win-by-bot, parity bridge, surface tone, trick hop, trick spin, ghost, rivals
npm run rollercheck -- --browser  #  + 13 Chrome-drive checks incl. the gate-flow UX
node scripts/rollercheck.mjs --mutate            # edge fall muted     → red
node scripts/rollercheck.mjs --mutate=budget    # grip budget muted   → red
node scripts/rollercheck.mjs --mutate=sweep     # bar knock muted     → red
node scripts/rollercheck.mjs --mutate=gate      # gate arming muted   → red
node scripts/rollercheck.mjs --mutate=hop       # trick hop muted     → red
node scripts/rollercheck.mjs --mutate=spin      # trick spin muted    → red
node scripts/rollercheck.mjs --mutate=ghost     # ghost cap muted     → red
node scripts/rollercheck.mjs --mutate=rival     # rival finish calibration muted → red
CONTRACT_ONLY=marble-rush npm run contractcheck
```

## Medal bounds (seconds; gold/silver/bronze)

S1 20.5/24/29.5 · S2 27.5/32.5/39.5 · S3 25/29.5/35.5 · S4 24/28/34 ·
S5 21.5/25/30 · S6 19.5/25/32 · S7 22/27.5/34.5 · S8 21.5/27/34 ·
S9 19/24.5/31.5 · S10 30/36/43. The autopilot golds all ten
(18.6/24.8/22.6/21.7/19.2 · 18.0/20.3/20.2/17.3/28.4) — gold is a hair
off the bot; humans earn it differently.

## Honest gaps (rung 3+ backlog)

1. Trick system — **CLOSED by #7116**: the spin ships. Hold A (Space/pad A)
   while airborne and the marble winds up at `SPIN_RATE`; every completed
   rotation is a trick, banked at `TRICK_SCORE` on landing, lost whole if the
   gap catches you mid-run (sim.js pins + `--mutate=spin`; pops and the
   swirl wind-up live in index.jsx). The hop (#3224) stays the launch verb,
   but it is a fresh **press**, not a hold (#7121): a held A no longer re-hops
   on the landing tick, so the faucet that farmed ~150 pts per 0.47 s arc on
   the flat is closed — hop = press A for the pop, hold A in the air to spin.
   The check pins both halves (a held A through the landing tick does not
   re-hop; a fresh press still pops). `autoPad` never presses A, so every
   pinned bot line and hash baseline survives it, and the one-analog-vector
   steering + tilt contract (#3129) stay untouched.
2. Ghost of your best run — **CLOSED by #7136**: the ghost ships. Every new
   best banks the run's poses too (one sample per sim tick, centimetres,
   capped at 3 minutes); `ghost.js` (pure — no THREE, no localStorage; the
   cabinet hands it the store) replays it beside you as a translucent,
   shadowless marble that collides with nothing, and the GHOST Δ readout signs
   your seconds against its first-pass crossing staircase — green ahead,
   amber behind. The sim never sees any of it: stateHash, autoPad and every
   pinned bot line are byte-identical, and corrupt or private-mode storage
   degrades to no ghost, never to a crash (rollercheck [8b] + `--mutate=ghost`).
   Visibility toggle (#7149): G during play hides the whole ghost presence —
   mesh, trail, pace mark, GHOST Δ readout — resets the sign memory (the first
   reading after it returns is quiet) and persists through
   `loadGhostOn`/`saveGhostOn`; attract/over keep "any key = roll on".
3. Tilt controller — **CLOSED by #7228**: the pad `method: 'stick'` shape WAS
   the contract, and the game now honours it. `readPad()` folds through
   `mergePad` (sim.js, pure): keyboard keys + the analog stick vector + the
   one-pad holder fields (the digital dir codes and face buttons every pad
   type writes) fold into one verb set — so the brake (stick-down dir code,
   tilt back-tilt), the trick hop and the dpad type's steer/throttle reach
   the sim on EVERY pad type. The analog feel and every pinned bot line are
   byte-identical (`autoPad` never passes through `readPad`); rollercheck
   `[3e]` pins the merge table in Node, `[10]` drives the pad with real touch
   events (held A pops the hop, stick-down brakes 13 → 1.96 m/s, dpad
   steers). What remains honest: the tilt SENSOR leg (ENABLE TILT → the
   iOS-style motion permission, then `deviceorientation`) is platform code
   #3108 and unchanged — headless Chrome answers `'prompt'` to
   `requestPermission`, so the sensor itself can't be pinned headless; the
   tilt verbs ride the same holder writes `[10]` proves, and on a real phone
   the permission tap grants and the listener drives.
4. Surface tone ships (satin/gravel/ice hum per the tagged surface + quiet
   per-sky ambience) — **CLOSED by #7149 item 2**: the tags now read by look
   alone at chase-cam distance. `buildStage` splits each run into per-tag
   spans; every span carries its own grain texture (satin brushed sheen,
   gravel pebble field, ice slick streaks + hairline cracks), its own sheen
   (roughness/metalness per tag — ice mirrors the sky it hangs in, gravel
   absorbs it) and its own wear (gravel edges worn dark by the rails and
   chipped joints, ice joints frost bright). Pure render: the sim never sees
   any of it, so hashes and pinned bot lines are untouched. What remains
   honest: the tags are surface LOOKS — grip and physics stay in the sim.
5. Falling marble tumbles and the chase-cam sinks with it, its sky-reflection
   dimming to near-black (#3165). The pop out of existence at FALL_Y is
   **CLOSED by #7149 item 3**: the fall now plunges into weather — a mist deck
   fades in `DECK_DROP` (3.2 m) under the fall's start (anchored to the fall,
   not to world y, so the sunken shelves get their cloud floor too), wind
   streaks stream past as the drop builds speed, and crossing the deck blooms
   a puff burst with a filtered-noise whoosh (`sfx.punch`). Pure render — the
   sim never sees any of it, so hashes and pinned bot lines are untouched.
   What remains honest: the deck is mist, not a solid floor; the marble still
   ends at FALL_Y, exactly as before.
6. ~~Table select paging shelf UI~~ shipped (#7149 item 4): the attract shows
   all ten shelves as badged tiles (medal / ghost ring / best); the ◀ ▶ cycle
   remains for keyboard and stick play.
7. Named rival marble — **CLOSED by #7149 (the rival half of item 1)**: every
   shelf has a resident (`rivals.js`, pure — seeded, no THREE, no store). A
   named, tinted pace phantom with its own synthesized curve — wobble plus
   kick/punch character terms — integrated to a staircase calibrated inside the
   gold→silver medal band, so the rival is a real contest and never a math
   problem. It races beside you as an opaque marble: its own weave inside the
   deck half-width, a sine hop over every gap, a RIVAL Δ readout (green ahead /
   amber behind) and a tinted pace mark on the progress bar; ghost.js's
   `stationAt`/`deltaAt` drive it unchanged. Render-only: the sim never sees
   any of it, so stateHash, autoPad and every pinned bot line are byte-identical
   (rollercheck [8c] + `--mutate=rival`). The G toggle hides it with the ghost —
   "race the shelf alone" means alone. What remains honest: the rival is a pace
   reference, not an obstacle — it collides with nothing, including you.
 8. Score never totals — **CLOSED by #10706 (scout round 1, 2026-12-24)**:
    the sim awards score (trick banks, BUMPER +50, finish medal + time bonus),
    but nothing cumulative ever appeared: `makeGame` zeroes it per shelf, the
    clear card showed the time alone, and the final card's "Final score" was
    shelf 10's score pretending to be a run. A scout clearing shelf 1 had no
    way to see what the later shelves were worth. Now: the HUD carries a live
    `SCORE` chip (this shelf, ticking up as tricks and bumpers bank — DOM ref,
    zero per-frame React), `runScoreRef` banks each cleared shelf's score across
    the run (a NEW run from attract resets it; retries and advances carry it),
    the clear/final cards print the run total, and the fall cards print it too —
    the cp-fall card's "Score survives" line is finally true. Presentation-only:
    `sim.js` is untouched (stateHash, autoPad and the pinned bot lines stay
    byte-identical); rollercheck's new browser check pins the HUD chip and the
    final card's ten-shelf total.
 9. Phone HUD occlusion — SHIPPED (#12818 scout r2, slot b): the progress bar
    (`bottom-24`, w-64) used to sit inside the VirtualControls pad band on a
    portrait phone (measured 390×844: bar y 738–748 inside pad 633–836, over
    the stick well), so the run progress and the rival/ghost pace marks were
    unreadable mid-run. The bar now lifts above the band on touch portrait —
    `bottom-[calc(14.5rem+var(--sab,0px))]` under
    `(orientation: portrait) and (min-height: 560px)` (SSX #7778's rule: the
    bottom band belongs to the pad). The pad's own bottom offset carries the
    same `--sab`, so the clearance is inset-invariant. Measured after: 390×844
    bar y 602–612 vs band top 633; 375×667 bar y 425–435 vs band top 456 —
    ~21 px of sky either way, bar and pace marks fully readable. Landscape and
    desktop keep the bottom anchor untouched; degenerate short portrait
    (<560 px tall) keeps it too (SSX's min-height leg).
    NOTE (harness, not a gap): the attract/play strip shows one lone amber
    square at the strip's top-center edge on both desktop and phone — shared
    VirtualControls chrome, identical across every pad game; logged here so a
    future scout doesn't re-investigate it as a MarbleRush artifact.
