# POLARITY

The arcade's polarity-flip shooter: route `/polarity`, 224×288, fixed 60 Hz,
everything drawn and synthesised at runtime. Bullets of your colour are
absorbed into the flux meter, the opposite colour kills you, and the REACTOR's
spinning shell only opens to the shot you are *not* carrying — so the flip is
the win condition.

## Look (ART.md Rule 1)

- **What the player should remember seeing:** a void that changes its mind —
  ground fog pools under the ship and slides cyan↔magenta on every flip, so
  the stage answers the mechanic that names the game.
- **Technique:** 224×288 pixel canvas, `imageSmoothingEnabled = false`;
  faceted `fillRect` hulls (shadow half, lit half, canopy pulse, engine glow).
  Layered fills, never a gradient on a sprite — gradients only for sky and
  field washes.
- **Palette and light:** night, navy, stars — the reason: the void is the
  neutral ground both poles fight over, and the polarity field is its only
  light source. Light family `#cfeaff/#9fe8ff` (cyan), dark family
  `#d878ff/#ff83e8` (magenta); the fighter's white hull is the one neutral.
- **The one thing that gets real care:** the polarity field (#8559) — a radial
  fog under the fighter, hue-lerped across every flip and breathing slow, so
  the flip reads at a glance even mid-bullet-hell.
- **What it must not look like:** GALAGA — the same navy void + stars, but the
  field crossfade on flip is Polarity's; and COMET DRIFT HD — dark neon lanes,
  where here the field is omni-directional under the ship, no lanes.
- **Ours.** The fighter, REACTOR core, darts, weavers and flux nova are
  original designs; the Ikaruga-like rules are the bar for feel, not a model
  sheet.

## Engine

- `sim.js` — the whole game as pure `step(state, input)`; every hostile thing
  is `'L'` (light) or `'D'` (dark); zero `Math.random()` in the sim, so the
  harness audits it in plain Node (`npm run polarcheck`).
- **The two guns (#12548, scout round 2):** a player shot carries a `kind` —
  `homing` (LIGHT: an arc capped per tick by `CFG.homingTurn` toward the
  nearest hostile this shot may kill within `CFG.homingRange`; straight past
  that) or `pierce` (DARK: a lance that passes through what it kills, once
  per enemy via per-shot `hitIds`, leaving only at the screen edge). No
  `kind` = the straight bolt every original pin assumes. `volleyOK` is
  wall-aware: an enemy volley yields to a scripted opposite-colour wall
  landing inside the flip gap — the wall's tick is script, the enemy waits.
- `paths.js`, `waves.js`, `planner.js` — wave scripts, flight paths and the
  autopilot; the attract mode replays the proven run through the real `step()`.
  **Stage arc (#12551):** stage 1 (STORMFRONT) carries a mid-stage set piece —
  THE GAUNTLET: five extra DARK walls at 32t from t=656 whose gap slides
  +24px per volley (84→180), so the descending rows form a moving slalom the
  pilot crosses on foot while the storm front breathes around it. The act
  announces itself once, on its warn telegraph, via a `setpiece` event riding
  the first named wall — the name lives in the wall script, so freeze/thaw and
  `stateHash` never see a new field.
- `hulls.js` — the dart silhouettes (#8613): one geometry source of truth the
  renderer paints and the polarcheck footprint gate rasterises, so the light
  delta and the dark manta can never drift back into one shared shape.
- `index.jsx` — the shell: fixed timestep with catch-up cap, attract/play/
  pause/over, VirtualControls (the pad declares the X/flip B button), the CORE
  strip (#8621 — the HUD's persistent readout of the win condition: shell chip
  + remaining quota per colour), the CHAIN readout (#10820 — `CHAIN ×N` in the
  chain colour from ×2, no timer), DEV hook. All art is renderer-side; the sim
  never sees the painter, so every hitbox is exactly where the sim put it.

## Chain scoring (#10820)

Ikaruga's engine of mastery, in `killEnemy`: consecutive kills of the **same
colour** compound — `pts = base × min(chainN, CFG.chainMultCap)` (cap 8). An
opposite-colour kill re-anchors the chain at 1 in the new colour; death (and
the timeout life-loss) breaks it outright. No timer — the chain lives until
the colour or the pilot changes, exactly as the original. Nova kills pay the
same law (the panic button has a score cost), the chain carries across stage
transitions, and `freeze`/`thaw`/`stateHash` know the chain fields so a scan
mid-chain cannot eat it. The kill event carries `chain`/`chainColor`; the
renderer climbs the kill pitch with the chain and swells the burst. 18 pins in
`polarcheck` (anchor, compound, re-anchor, death-break, cap, freeze/thaw) +
one swap mutant and one `--mutate` text mutant; proven red-before the sim
change.

## Honest gaps

- **CLOSED (#12548, forge slot d 2026-12-30, scout round 2):** POLARITY had
  no per-polarity WEAPON. The original it is modelled on (Ikaruga, Treasure
  2001) gives each pole its own gun — the light ship fires homing missiles,
  the dark ship a piercing laser — so the flip changes what you kill with as
  much as what kills you; here both poles fired the same straight bolt and
  the flip was purely defensive. Shipped: the pole picks the gun — LIGHT
  shots home (a capped arc per tick toward the nearest hostile this shot may
  kill, `CFG.homingTurn`/`homingRange`; past its range it flies straight),
  DARK shots pierce (a lance that passes through what it kills, once per
  enemy via per-shot `hitIds`, and only leaves at the screen edge). A shot
  with no `kind` is still the old straight bolt, so every pre-#12548 pin
  keeps meaning what it meant. Renderer paints the difference: missiles are
  orbs with a trail along their travel axis, lances are columns of light
  with a hot head. Two contract repairs rode with it, both found by the
  suite going red: the autopilot's skeleton scoring let center-hover beat
  walking to a lone edge weaver (+30 goal bonus vs a -|miss| walk penalty),
  and `volleyOK` now yields to a scripted opposite-colour wall landing
  inside the gap (wall ticks are fixed script; the enemy volley waits).
  Proof: polarcheck 188/188 with four new pins (homing curves, lance takes
  two stacked enemies and survives its first kill — both red before the sim
  change — plus homing-dies-on-kill and one-hit-per-lance-per-enemy
  guards), polarplay 27/27, the autopilot still clears the hive with 3
  lives and zero timeouts, `lint:polar` 0 errors, build clean.
- **CLOSED (#8621, forge slot a 2026-12-18):** the REACTOR's shell quota used
  to live in the ring colour and a 1.25 s toast — the win condition's own law
  was the hardest thing on screen to read mid-fight. Shipped: a persistent
  CORE strip in the HUD (shell-colour chip + REMAINING L/D quota bars, spent
  side dims, visible only while the core lives; the toast now just announces
  the flip) and the reactor body's pip columns flipped to remaining semantics
  with full 5-slot housings — a spent colour reads as empty sockets.
  Renderer-only: `sim.js` untouched, `polarcheck` green, the strip legged on
  desktop 1280×720 and the 390×844 phone viewport.
- **CLOSED (#12551, forge slot b 2026-12-30, gap Polarity#0):** the HALL OF
  FAME on the game-over screen recorded WINNING runs only (`index.jsx`:
  `if (win) localStorage.setItem('polarity.board', …)`) — every run that
  ended in GAME OVER vanished, so a player's first game-over showed an empty
  hall while the HUD's hiscore readout promised persistence. Shipped:
  `finish()` records EVERY ended run (`recordRun(score, win)`, wins tagged
  `w:1`), storage keeps the full sorted list capped at 200 (was slice-to-8
  at write), and the end screen shows BEST 8 by default with an ALL RUNS
  toggle (scrollable, `max-h-44`) once the board outgrows eight. Old saves
  read unchanged (missing `w` renders as a loss row). Renderer + storage
  only: `sim.js` untouched.
- **CLOSED (#10796, forge slot b 2026-12-24, scout round 1):** the
  "NOVA READY — FLIP" hint hovered on screen from wave 1 at charge 0/10 —
  the pulse is a running CSS animation (`animate-pulse`) on the same element
  that carries syncHud's inline `opacity: 0` gate, and a running animation
  outranks inline style, so the hint taught players a nova they had not
  earned. Shipped: the pulse moved to an inner span, the gate stays on the
  wrapper — computed opacity is now 0 below full charge and 1 at 10/10
  (proven with getComputedStyle in the scout's nova probe). Renderer-only:
  `sim.js` untouched, `lint:polar` clean, `polarcheck` 165/165,
  `polarplay` 27/27.
