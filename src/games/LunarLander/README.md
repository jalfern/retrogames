# LUNAR LANDER (Atari, 1979) — engine notes

The vector-cabinet classic: rotate the gold lander with the stick, fire the main
engine along the ship's own axis, and set it down on a jagged moon at walking
pace. Land a pad slowly, straight and flat for its value × the terrain
multiplier plus a fuel bonus; touch anything harder and the legs fold. After a
landing, relight and catch the lunar orbiter crossing the top of the sky to
refuel; every new terrain steps the multiplier. Five landings docked = mission
complete.

## Look page (#7902)

- **Remember seeing:** one white beam-drawn horizon under a navy void, a gold
  speck falling to an amber pad, and big beam numerals for the four numbers
  that decide the touchdown.
- **Technique:** vector lines at screen resolution — terrain, craft and every
  readout glyph drawn with the same stroke (no system type in the play frame);
  quarter-res bloom and a vignette dress the tube.
- **Palette and light:** near-black zenith thickening to navy at the horizon;
  the beam is cool white (#e8f2ff), the machine gold (#e8b64a) with a cyan
  cabin, pads and tags amber (#ffd76b), failing gates red. The beam is the
  light source — nothing else casts.
- **The one thing that gets real care:** the descent readout row — FUEL / ALT /
  VERT / HORIZ in beam glyphs that redden the instant a landing gate fails.
- **Must not look like:** ASTEROIDS (vector, but busy rotating ships and no
  terrain line) and CENTIPEDE (pixel, bright palette). One quiet horizon and
  one falling speck — the emptiness is the point.
- **Ours:** the orbiter, the Earthrise disc and the pad-latch cue are our own;
  the 1979 cabinet is the bar for feel, never a model sheet.

## Files

- `rng.js` — one seeded generator (mulberry32); the sim path never calls `Math.random`.
- `terrain.js` — seeded jagged heightmap (grid step 8u over a 1024u world, y in
  [50,300]) with five dead-flat pads at the classic pay table 100·50·20·50·100;
  the widest pad pays least. `terrainY` interpolates; `padAt` resolves pad spans.
- `sim.js` — the whole game as `step(state, input)` (60 Hz). Gravity 15.6 u/s²,
  axis thrust 34 u/s², burn 10/s from a 240-unit tank. Three feet contact-test
  against the heightmap (−0.01 epsilon so a foot *resting* on a pad is not a new
  touchdown). Landing gates: `vy ≤ 28` downward, `|vx| ≤ 14`, `|rot| ≤ 15°`, and
  the ground under the feet flat (all on one pad, or ≤ 2.2u across the span);
  anything else crashes with a named cause (`slope/impact/drift/tilt/climb`).
  Soft pad landings bank `val×mult + fuel×mult`; flat natural ground banks
  `10×mult`. Docking = proximity to the orbiter at the orbit line (±20×±30u):
  +200×mult, refuel, ×mult step (cap ×10), new seeded terrain. Empty tank on the
  pad = stranded after 2s (writes the lander off). 4 landers; five docked
  missions wins. `CFG` holds every load-bearing constant for the harness.
- `planner.js` — the autopilot / attract pilot. Descent: energy law — never sink
  faster than full throttle can kill over the distance left (`vAllow =
  sqrt(2·(T−G)·(d−14))·0.85`), terminal hover-sink pulse under 26u. Launch:
  times the orbiter's next mid-map crossing (the orbiter sweeps every longitude,
  so waiting on the pad is free fuel) and is sticky once lit. Ascent/hold:
  bang-bang — burn while the ballistic apex is short of the line, coast above it,
  tap below it; hold duty lands near G/T. `decide` is exported so the harness can
  audit the pilot's honesty directly.
- `art.js` — vector style drawn in code: seeded starfield, glow-stroked terrain
  polyline, amber pad bars with value tags, the gold lander with cyan cabin and
  two-frame flame, the silver orbiter with a docking probe.
- `policy.js` — JS forward pass for the exported PPO policy
  (`public/replays/lander-ppo-policy.json`: SB3 MlpPolicy [64,64] tanh weights +
  the training obs scale): raw obs → scale → tanh·tanh → linear → softmax.
  Seeded mulberry32 sampling + `episodeOutcome` run whole episodes headlessly,
  in the browser and in Node alike.
- `index.jsx` — cabinet shell: attract replays the autopilot's proven run;
  four-corner HUD (FUEL / ALT / VERT / HORIZ L/R), lander icons, multiplier and
  mission counter; zoom (`X`/`L` or the ZOOM button) doubles scale and follows;
  explosion/dust particles + shake; `?` pauses; DEV hook `__landerTest` and the
  DebugKit (PROGNOSIS re-rolls the pilot and reports whether the campaign is
  still winnable deathless).
  **Replay mode** (`/lunar-lander?replay=1`): loads
  `public/replays/lander-ppo.json` — a trained PPO policy's seed plus one button
  per tick (`nothing/rotate_left/rotate_right/thrust`, mapped to `{rot,thrust}`
  exactly like the RL bridge) — starts straight into play, drives the real sim
  from the tape instead of the keyboard (keys/pad ignored, `?` still pauses),
  and stamps `PPO POLICY · REPLAY` on screen. The tape reproduces a 245-point
  pad landing tick-for-tick because `sim.js` is deterministic and seeded.
  **Policy lab** (`/lunar-lander?lab=1`): the exported network flies the real
  game live — sampled actions from a seeded RNG, sliders for start x and
  sideways speed, a CYCLE START button, and a generalisation heatmap
  (start x × sideways −40..+40): each cell shades red→green by the fraction of
  **8 headless episodes** that end on a pad, the row under the x-axis marks the
  five pads by position and value, and clicking a cell flies that start. The
   whole lab (game + controls + map) fits a 1440×900 screen and ends above the
   footer watermark band.
  **Policy picker** (`?policy=<name>`, lab only): one of `v3` (default), `v2`,
  `dagger6`, `bc1k`, `clone1k`, `clone1k-noisy`, each loaded from
  `public/replays/lander-policy-<name>.json`. A policy JSON carries its own
  `actions` list, so 4-button PPO nets and 6-button nets (incl. rotate+thrust)
  both fly through the same `policyProbs`/`actionVector` path; `name` and
  `pad_rate` (pads per 500 **held-out** seeds, base 12,000,001 — a pool no
  policy was trained, tuned or checkpoint-selected on; `pad_pool` names it) are
  stamped on screen and under the canvas. `?gravity=<x>` scales sim gravity ×x on the lab and replay pages
  (e.g. `?lab=1&gravity=1.25`; restored on unmount; the policy never sees it —
  it is a generalisation probe). `npm run landerpolicy` parity-checks every
  policy against its `lander-parity-<name>.json` fixture (gate max |Δp| < 1e-5).
  **Heatmap precompute**: `npm run landerheat` writes
  `public/replays/lander-heat-<name>.json` (32×17×8 pad counts per policy —
  4,352 headless episodes, too slow for page load); the lab paints from that
  file the moment the policy loads and the game is playable immediately. If the
  file is missing or `?gravity≠1`, a Web Worker (`heatWorker.js`) computes the
  grid off the main thread and fills cells red→green as they finish. Worker,
  precompute and `npm run landerheatcheck` all run the same `heatCell()` in
  `policy.js`; the check recomputes v3 cell-for-cell against the shipped file
  (544/544 must match) and runs in CI `static`.

## Controls

Arrows / pad rotate (left/right) and throttle (UP / SPACE / A button, hold).
X/L/ZOOM toggles zoom. `?` pauses. Tap the screen starts and restarts.

## Verify

```bash
npm run lint:lander            # eslint gate for this game + shared code
npm run landercheck            # 55 Node checks: determinism, terrain flatness,
                               # gravity/fuel/crash/dock rules, the pad ledger,
                               # 4-seed deathless campaign wins, the slack rule,
                               # and the #13208 pins (pad verb, band, demo loop)
npm run landercheck -- --mutate  # + 4 mutants (gravity off, softVert gate off,
                               # refuel off, frozen multiplier) — all must die
npm run landerreplay           # PPO button tape in public/replays/lander-ppo.json
                               # must reach a PAD landing at exactly score 245
npm run landerpolicy           # JS forward pass vs SB3 probs (public/replays/
                               # lander-ppo-parity.json): max |Δp| < 1e-5
npm run landerplay             # advisory browser drive (needs npm run dev):
                               # start/thrust/rotate/zoom/crash/restart, HUD mirrors sim
```

The slack rule bites hard here: with **110 units cut from every tank** (240→130)
the same pilot script still wins the whole campaign **deathless**; at **115** it
loses outright — the fuel economy, the energy law and the timed launch are all
load-bearing.

## Fidelity notes and honest gaps

- Rotation is a direct stick rate (the original was a joystick rate too); there
  is no rotational inertia.
- The original's "large mission" module-separation/refuel is simplified to
  arcade-narrow: one craft, dock = proximity grapple (±20×±30u), refuel and go.
  Docking has no velocity-match requirement.
- The original campaign ran endless with the multiplier wandering by a die roll;
  ours steps ×1→×10 one per dock and ends the demoable proof at five docked
  missions (`TARGET_CYCLES`) — a terminal state is what a proof needs. The game
  is otherwise endless-shaped: raise `TARGET_CYCLES` in `CFG`-adjacent const and
  it keeps going.
- Foot contact is three point-feet, not articulated legs; a tilted ship clips a
  pad (`climb`) exactly like the cabinet's "your leg poked through the pad".
- Zoom is a crisp 1×/2× rather than the cabinet's analog scope.
- Multiplayer: none — the original was single-player.

### Scout round 1 (#11496) — what a player would notice, not yet built

- ~~**Landscape phones fly blind.** The stage box is width-driven (`w-full` +
  `aspect-[512/384]`), so at a 844×390 phone the 512×384 canvas overflows
  the viewport 121 px top and bottom (measured live: canvas box 0,−121
  844×633 in an 844×390 viewport). The SCORE row and all four gates —
  FUEL / ALT / VERT / HORIZ, the game's only instruments — sit above the
  screen, and the top of the world (the orbiter line, a launch approach) is
  cut with them.~~ **Fixed (#11500):** the stage measures the root and sets
  both dimensions. Re-verified by scout round 2 (#13208): at 844×390 the
  canvas is 520×390 at (162,0) — fully inside the viewport, instruments and
  orbiter line included; portrait keeps 390×293 at y=276.
- **The pads' values are invisible where you fly them.** ~~The
  100·50·20·50·100 pay table — the whole risk/reward of a descent — is drawn
  only when zoomed (`cam.s > 0.7`, art.js `drawTerrain`)~~ **Fixed (#11501):**
  tags now paint at any zoom. At the default half view the pads sit ~88 px
  apart and a size-8 tag is ~24 px wide, so nothing crowds; the latch pulse is
  unchanged.
- **The phone's steering verb has no anchor.** ~~The float stick's zone is the
  left half of the screen and paints nothing at rest~~ **Fixed (#11501):** the
  game takes the house `stickWell` opt-in (#894), so the stick zone keeps a
  findable dark floor at rest on the black sky.
- **The cabinet remembers only wins.** ~~`lander.board` — the HI-SCORE the
  attract shows — is written only on a full five-dock win~~ **Fixed (#11501):**
  every player run that scores above zero lands on the board, win or crash.
  Machine modes (attract demo, replay, RL lab) never write, so the planner's
  looping scripted win can't own the board.

### Scout round 2 (#13208) — what a player would notice, not yet built

- ~~**The cabinet's own demo never loops.**~~ **Fixed this round (#13208):**
  played as a player, an unattended cabinet flew the planner's proven campaign
  tick-for-tick (land@20 at ~14 s, dock at ~29 s, ×2 multiplier, new terrain)
  and then — around the 2-minute mark — the demo won, `finish()` flipped the
  mode to `over`, and `tickDemo`'s reset became unreachable (the rAF loop
  stops calling it once the mode leaves `attract`). The player was left staring
  at an end card reading SCORE 000000 for a campaign the demo had just won,
  until a key touched it. `finish()` now resets the ended game and returns
  while in attract: the win fanfare rings through `handleEvents`, then the next
  campaign starts and the demo loops forever, the way the cabinet's does.
  Pinned in `landercheck` (DEMO-LOOP) and proven in the browser: 150 s of
  unattended attract, two campaigns landed, zero `over` events, screen still
  `attract` at the end.
- ~~**The site mark rides over the instrument row in landscape.**~~ **Fixed
  this round (#13208):** on padBand phones the JALFERN.COM mark moves to the
  TOP band (#885/#11499); a landscape canvas fills the viewport, so the band
  sat on the SCORE / x1 LEM rows — the game's only instruments (measured at
  844×390). The registry now declares `topHud: true`: the canvas banner IS
  this game's top HUD (#3566), and the house law (#4715) lets a canvas-HUD
  title own its band — the mark yields (opacity 0) and the corner chrome
  recedes to a ghost. Desktop keeps its bottom-centre mark, clear of the
  terrain. Pinned in `landercheck` (TOP-HUD); post-fix shot shows the row
  clean at 844×390.
- ~~**The phone's one button advertises fire.**~~ **Fixed this round
  (#13208):** the A face dispatches Space — the main engine — but the pad
  declared no `aLabel`, so `faceLayout` defaulted the label to FIRE
  (the #11970/#11974/#12060 family): the one button a phone player sees
  promised an attack in a game with no gun. The registry now declares
  `aLabel: 'THRUST'` (the bee's #12060 precedent); a CDP touch hold on the
  face burns the tank (240→234) under the THRUST label. Pinned in
  `landercheck` (FACE-VERB), fail-once proved.
- **OPEN — the stick's well disc sits on the playfield in landscape.** The
  house floating stick owns the left half of the screen (#11129/#11301); in
  portrait the visible well floors at the bottom band and clears the canvas,
  but in landscape the canvas fills the viewport and the well draws over the
  left terrain — the left 100 pad and its value tag sit under the translucent
  disc (measured: stick zone 0,0 422×390 over a canvas at x=162). Readable
  through the disc, but it is ink on the instrument the player flies by. The
  fix is shell-level pad placement (every stick-layout title shares it), not a
  per-game line — left open for the shell rung rather than papered over here.
