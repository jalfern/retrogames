# MOMENTUM RUNNER

A Sonic-like momentum runner: gravity is the engine. Pure sim in `sim.js`,
rendered 2x (960×540, `ctx.scale(2,2)`) in `index.jsx` for the neon look.

## Architecture
- `sim.js` — the pure, tick-deterministic world (no DOM, no RNG, no clock).
  Angle-based physics: scalar speed along the ground tangent, gravity projected
  onto it; the loop is a real circle integrated by energy (`v² ≥ G·r·cosφ` or
  you peel off). `planRun()` is the autopilot that proves every zone winnable.
  The WATCH seat uses `seatPlan(g)` (#1828): the drones sweep on ABSOLUTE ticks,
  so a greedy `planRun` at the live runner declines at ~1/3 of start phases (the
  plan would die at a patrol). `seatPlan` proves "coast k clean ticks (k ≤ 6),
  THEN the win script" on clones and carries the wait in the returned script, so
  a single Y press seats at every phase and the honest decline only fires when no
  wait rescues it.
- `index.jsx` — the renderer + shell. Its ONLY spatial contract is
  `screen = world - cam` with no vertical flip; the hero is painted at exactly
  the pixel the physics reports, which `runnerplay` samples to prove.

## Two routes (#550)
Every sector carries a `routes.high` deck (ramp → ringed plateau → ramp) over
one flat stretch of the tail; its ramps start and end exactly ON the low line,
so commit and rejoin are surface transitions, not teleports. `groundY(z, x,
route)` and `segAtRoute` make the ground TWO functions of x — the body carries
`p.route`. `maybeRouteFork` (called inside `step`, so planner/replay/shell
share it) commits a grounded body at/above `FORK_SPEED` at the ramp mouth —
above the flat-run equilibrium, so the sprint strips and downhills are what
open the lane; the deck's six rings are the only ones up there.

## Sound
All synthesized at runtime (no assets) through the shared chiptune engine
(`src/utils/AudioController.js`):
- **One original bed per sector** — `MUSIC.runnerCity` (A-minor synthwave
  sprint, 0.105s steps), `runnerForge` (D-Phrygian industrial drive),
  `runnerOrbit` (slow F-lydian float). The tempo is the map: fast→heavy→sparse
  across the three zones.
- **Bed lifecycle** (in the frame loop): plays only during a live run — attract
  has no gesture yet so it stays silent (autoplay policy). It switches track on
  zone change, stops on pause and on goal (`playFanfare`), and restarts on
  respawn after a death (`playDeath` drops the bed first).
- **Speed whoosh** — one looping band-passed noise source whose gain and
  centre frequency track velocity past `RUN_TOP` (0 below the cap, full at
  `VMAX`); it is the engine note that tells you the slope is doing your work.
  Built lazily after the first gesture, muted-aware, stopped on unmount.
- **Tempo lift (#833)** — the SSX seam, in `music.js` (pure): the bed's grid is
  the resting tempo while you coast at `RUN_TOP` and tightens linearly to
  `0.84x` at `VMAX`, so a downhill or boost pushes the music ahead of you.
  `runnercheck` pins the resting grids, the band and monotonicity; `runnerplay`
  proves the live engine step drops under speed (the probe carries `stepDur`,
  now part of `_musicState`).
- One-shot cues (ring, spring, loop, hit, save, goal…) in `handleEvents`.

## Gates
- `npm run runnercheck` — pure Node: every rule pinned + mutants + the autopilot
  wins all three zones incl. the loop. The sim must not change under a look pass.
- `npm run runnerplay` — real Chrome, real keys: input path, paint-follows-
  physics at the exact reported pixel, variable jump, pit death→totem, and the
  sector bed actually playing (music-engine state via the probe).

## Curves, early loops, real enemies (#627)
- The tail beat cycle was `fastBoost → valleyLoop → pitHop → hill` until #642
  replaced it with per-zone programs (below); `arcPipe()`
  samples true circular arcs (tangent-flat quarter-pipes) into ~77px segments,
  so hills/dips are rolling curves and downhill is the speed engine.
- `beatValleyLoop` sets a full loop (r=70) on each valley floor — zone 1's is
  taken inside the first ~10s, zone 2 carries one too. Flag `loadBearing` marks
  the loop whose apex rings are load-bearing (only SKY LOOP's loops[0]); the
  WORLD gate scopes the apex-ring geometry to flagged loops only.
- `DRONE_R` is 18 (was 10) so bodies read at a glance on a phone; every zone
  carries a patrol + hover, and zones 2–3 carry a third family of their own
  (#10828): EMBER's `hop` (patrol sweep + vertical bounce) and SKY LOOP's
  `diver` (fixed post, vertical plunge). All four kinds are pure functions of
  the tick in `dronePos`. A patrol never sits within a loop's stagger-shadow
  (SKY LOOP's starts at 1450, past loop[1]'s exit at 1360).
- Fork ramps are quarter-pipe arcs (steep launch, flat landing) with identical
  run/rise; the commit window keys off `FORK_RAMP`, not the segment array.

## Curves-first course rework (#900)
- The tail programs were still too flat and angular. Three new beat shapes, all
  tangent-flat at the entry height so they chain like the rest:
  `beatCascade` (six chained quarter-arcs — dip/crest/dip/crest/dip/crest,
  near-zero flat ground), `beatHalfPipe` (deep U: arc down, floor with a boost
  strip, far wall up — the pipe is the engine), `beatSpringHigh` (spring at a
  420px pit lip throws the runner onto a HILL-TOP deck h above the low line,
  ringed, back down through an arc — a per-sector high route earned by speed:
  landings need vx, a slow springer hits the pit wall and dies).
- Flat expanse halved: flat ground measured as segments >=400px wide dropped
  from 56-63% of a sector to 38-43%. The only long flats left are the two
  justified ones — the fork runway (`beatRunway`, where the fast lane is
  earned) and the spring-hop landing band (ballistics need it). `beatSCurves`
  lost its flat tail; valley/hill/spike beats got packed tails; spikes now sit
  in a shallow dip (toll rings at the trough floor).
- Programs are 24 beats per zone. FLATNESS gate in `runnercheck` pins every
  sector <45% flat expanse (re-flattening a valley tail turns it red);
  SPRING-HIGH gate proves the deck route per zone (fast body lands on deck,
  slow body hits the wall and dies, autopilot banks >=1 deck ring/zone);
  the CURVES arc-steps floor rose 8 -> 24.

## Curves-first polish pass (#934)
Renderer + audio only; the sim is untouched except one derived-data field.
- **Pipe walls:** segments steeper than ~0.18 rad get a dark inner face with a
  neon far-rim line (offset scales with slope) and a rib whose colour alternates
  by bend direction — dips glow, crests catch cold white. Half-pipes/valleys now
  read as volume, and cascades read as alternating bends.
- **Pipe-floor boost strips** (`span < 200`) render differently from runway
  strips: hot white chevrons (4, faster, bigger) + a white under-line, so the
  two terrain speed sources are told apart at a glance.
- **Spring-high route telegraph:** `sim.js` now records each spring-high beat's
  geometry on `z.springHighs` (`{sx,pit,h,px0,py,plat}`); the renderer draws a
  deterministic dashed gold arc from pad to deck top so the "this spring goes
  OVER there" read exists before commit. Pure data — no physics reads it.
- **Deck-landing juice:** a `land` event inside a deck's x-range (and within
  24px of its height) fires a white+gold spark burst, a 5px camera dip (a paint
  offset like shake — `cam()` untouched, so the paint-follows-physics contract
  holds), a two-note ding and a `DECK LANDED` toast.
- **Half-pipe ascent sweep:** `climbWatch()` accumulates the sink going down a
  steep face and pays out a rising triangle sweep at the far-wall climb edge,
  keyed to how deep the pipe actually dropped you; fires once per climb,
  play-screen only (attract stays silent).

## Per-zone beat programs (#642)
- The tail is NO LONGER a 23-beat cycle: each zone gets a hand-authored
  `PROGRAMS` list of 20 beats (24 since #900), no two neighbours alike. Beats:
  `flatBoost` (fork runway, ≥2600 so the deck ramps land on flat),
  `valleyLoop` (+ two toll rings), `springHop` (spring at the lip of a wide
  pit — run-off 1150: a 240px pit at ~800 px/s flies ~1000px; a short pad
  throws the landing onto the next beat's downslope and the pit-wall rule
  kills it), `bigHop` (wide gaps you must jump), `hill` (sized per zone),
  `sCurves` (four chained quarter-pipes, nearly no flat ground),
  `pitHop`, `spikeSprint` (strip → three toll rings → spike: enemies where
  they matter; zone 2 has NO tail rings/spikes — its load-bearing apex-ring
  WORLD check validates every ring in the zone).
- `TWEAKS` re-params shared beats per zone so neighbouring zones don't share
  shapes. Hovers ride spring landings; every beat still starts and ends
  tangent-flat at the entry height, so programs chain with no height math.

## Pit walls (#641)
A pit's far side is a WALL (`CFG.pitWalls`), not a ramp. An airborne body that
crosses the far lip line BELOW `lip + WALL_TOL` (48px — a legit crossing dips
at most ~vy·dt + slope·dt) gets `vx=0` pinned to the lip face and falls to
`deathY`; only near-level arrivals snap onto the surface. `p.hole` marks that
the current airtime started over a hole, so jumps off solid ground still land
everywhere, and `flyLand` applies the same rule so the autopilot never promises
a climb-out. `runnercheck` HAZARD runs a body at a pit too slow to clear it and
mutates `pitWalls` to prove the check touches the line.

## Art & fidelity pass — the void under the deck (#6576)
Painters only; `sim.js` untouched (`runnercheck` green).
- **Baked void texture** (`voidTex(zone)`): a 256×192 per-zone tile of strata
  seams with bevels, recess panels with lit slits, speck grain and distant bay
  lights, cached in `texCache` like `deckTex`. Painted with `createPattern` +
  `setTransform` — world-locked vertically, 0.85× horizontal parallax, never
  rotated — inside the existing per-segment clip, so the deck's underside now
  reads as layered machine depth instead of a flat teal slab.
- **Pit voids** get the same fill in the pit loop; a screen-anchored bottom fog
  (`rgba(2,5,10,0→0.40)` over the bottom 110px) sinks the lowest layer into
  haze. No new per-frame draws beyond the pattern fills already budgeted.

## Art & fidelity pass — the deck gets mass (#9379)
Painters only; `sim.js` untouched (`runnercheck` 321/321 green).
- **Opaque lit deck face** (`deckTex`): the strip used to be transparent plate
  work over the void texture, so the ridden band sat darker than the sky behind
  it and the highway read as a neon line over a gap. The strip now carries a
  per-zone metal face (`PALETTE.deck`, rgb triplet) at 0.94→0 alpha, fading out
  at the foot so the void still shows below; plate-row, seam, bevel, grain and
  bolt alphas lifted once more to read over it. Seeded layout untouched — same
  `rnd` sequence, alphas and face only.
- **Seam/rivet/underline lift**: vertical seam alpha 0.12→0.20, rivet dots
  0.10→0.16, the secondary underline 0.14→0.18, so the deck's joints read at
  play zoom without touching the neon edge's dominance.
- Rung-7 art pass, gap #1 of the #9379 critique (the ridden surface had no
  mass; on the 16-game contact sheet the frame was the shelf's darkest,
  emptiest cell). Gaps 2–3 (hero presence, zone identity) stay filed there.

## Art & fidelity pass round 2 — per-plate deck grades (#13378 gap 2)
Painters only; `sim.js` untouched (`runnercheck` 323/323 green).
- **Plates stop averaging to one grey** (`deckTex`): the per-plate shade was a
  coin flip between two flat alphas (white 0.15 / black 0.22), so at play scale
  the band read as flat light-grey blocks of one value with thin seams. Each
  plate now carries a CONTINUOUS seeded grade — value offset ramped across
  darker..lighter within the same alpha extremes — plus a carved vertical seam
  (dark joint line with a lit lip inside it), so neighbouring plates sit at
  visibly different values and each plate reads as its own unit. Same `rnd`
  sequence (two draws per plate, as before), so the plate layout is unchanged;
  still one baked strip per zone, no draw-time RNG.
- Gap 3 of the #13378 critique (zone identity above the deck) ships here —
  painters only, `sim.js` untouched:
  - **SKY LOOP drops the city silhouette**: the mid layer was still megacity
    boxes wearing the window grid. They are station trusses now — twin rails
    with rungs and X-bracing stroked in the zone's cool blues, rim
    catch-light and a tick-blinking station beacon. The planet wears a ring
    system read edge-on (far arc behind the disc, near arc across its face),
    a slow satellite pass with solar wings and a blinking nav light drifts
    overhead, and the near debris tumbles torn panel shards beside the crates.
  - **EMBER gets heat**: seven seeded shimmer columns wobble and drift upward
    over the molten band, in the same warm family as `skyHaze` — air, not
    light, and they never reach the deck.
  - GREEN HILL keeps its own identity (moon, textured skyline, sky traffic);
    untouched.

## Art & fidelity pass — the sash (#10473)
Painters only; `sim.js` untouched (`runnercheck` 321/321 green).
- **Always-on trailing element (ART.md Rule 2)**: the afterimage trail only
  engaged above 0.8× `RUN_TOP`, so normal rolling — most of a run — had
  nothing trailing, and at play zoom the hero read as a bare ~30px glow blob
  (Rule 2 house bar: the hero needs something that trails, sways or settles).
  A `sashHist` ring buffer (9 entries, world coords, cleared with the other
  per-run arrays in `startPlay` and the contract `reset`) now feeds a ribbon
  off the neck, drawn behind `drawHero`.
- **World-locked history**: the camera rides the hero, so screen-space history
  would collapse to a stub; sash points are stored as world positions and
  converted at draw time with the same `screen = world − cam` contract as
  every other spatial element. The buffer drains (`shift`) whenever the body
  is not in track/air/loop, so it never leaks across respawn.
- **Two-pass capsule ribbon**: a hard `rgba(2,9,16,0.85)` outline pass under a
  `rgba(214,255,255,0.8)` core pass, tapering along the length; a slow
  `sin(tick*0.13 + i*0.9)` flutter keeps it swaying while rolling and it
  settles to a stub at rest (the camera follows, so a resting runner leaves
  the history stack under it — the ribbon collapses by design). Inside a loop
  it traces the arc. It uses no HERO core colour, so the paint-check's unique
  core stays provable (#7295), and the outline family matches the existing
  rim light.
- **Rung-7 revisit, gap #1 of the #11889 critique**: played frames showed the
  ribbon ranking as a stray thread / fishing rod — straight capsule segments
  between widely-spaced history points, a constant-alpha 2.6→1.0 px core, no
  wave at speed — and being the brightest thing in frame, out-reading the hero.
  Now: a 3-point average per joint so the polyline bends like cloth, three
  tapered passes (hard dark outline 6.2→2.8 px, cloth core 4.2→1.6 px fading
  along the length, thin bright edge 1.6→0.5 px) and a wider flutter amplitude
  so it waves at play speed. Painters only; `sim.js` untouched, `runnercheck`
  323/323 green.

## Honest gaps (scout round 1 — #10785, slot e, 2026-12-24)

Played as a player: attract dwell, desktop organic runs on real keys (ring
stagger off the patrol, ringless spike death, valley-loop takes, a drone
stomp), both phone legs on CDP touch (tap-to-start, floating-stick walk, JUMP
chip and stick-up jump), zero page errors. Held against Sonic the Hedgehog
(Sonic Team, 1991) and the bar in `docs/ART.md`.

- **The run has no clock.** The original's HUD triad is SCORE / TIME / RINGS;
  this cabinet carried the other two. The gate bonus is scored on ticks and
  the attract sells "fast sectors", yet nothing shows elapsed time — not the
  HUD, not the goal card, not the run log — so a player cannot race the clock
  or compare two runs. BUILT this session: the HUD TIME chip, the goal-card
  time and the run-log time column (#10785).
- **Portrait phones stacked the HUD chips on each other.** At 390px the left
  group (SECTOR / rings) and the right group (VELOCITY / score) met
  mid-screen and the ring count sat under the velocity meter — unreadable
  mid-run on every portrait phone, before and after the clock chip landed.
  FIXED in the same PR: below `sm` the right group, the WATCH button and the
  watch toast stack in rows; desktop and landscape are byte-identical.
- **Roll is taught only by a cycling attract message.** ↓ / D-pad-down curls
  the runner into the ball that keeps speed and is the only grounded way to
  blow a patrol drone away — but the pause controls list (the reference a
  player actually opens) never mentions it, and nothing in-run teaches the
  stomp when the first patrol threatens. BUILT (#10812): the bullet
  under-called it — ↓ was never WIRED at all: no input path carried `down`
  into the sim (keyboard, virtual pad and contract alike), so the ball was
  dead for every real input and the ball painter was unreachable code. Wired
  on all three paths, taught in-run once per run at the first patrol threat
  (a pulsing chip rides above the patrol, the toast names the verb, the kill
  answers the cue, a death re-arms it), and the controls list now carries the
  roll.
- **Every sector reuses the same two drone shapes.** Patrol + hover, all
  three zones; the original gives each zone its own enemy family. BUILT
  (#10828): each zone now carries its own family — EMBER GAUNTLET adds a
  `hop` drone (the patrol's sweep plus a vertical bounce, under the spring's
  arc so spring riders fly over it and grounded runners must time it), SKY
  LOOP adds a `diver` (hangs high, plunges on a fixed post; its low point
  stays above the grounded envelope, so only a jumping or rolling body meets
  it). Both are pure functions of the tick in `dronePos`, the contact rules
  are the same kind-agnostic ones, and runnercheck grades each family's
  placement. Pre-contact tell: rotors spin up with proximity + one warning
  chirp per approach. The roll also got its voice — a rising sweep in, a
  falling one out.

## Honest gaps (scout round 2 — #12913, slot a, 2026-12-31)

Played as a player again: desktop attract dwell + organic run on real keys,
sector skips to all three goals via the setup-only teleport, the end card and
the local board, both phone legs on CDP touch — a real stick DRAG (touchStart
at the zone anchor → touchMove right → hold, probed mid-hold) and a mid-air
JUMP probe, the pause chord (`Shift+/` — `press('?')` sends Slash without the
shift this game's mapping requires, so a bare `?` press is NOT evidence the
pause is broken), and the pad-type cycle pill. Zero page errors across all
legs. Held against Sonic the Hedgehog (Sonic Team, 1991) and `docs/ART.md`.

- **The phone's steering verb had no anchor.** The float stick's zone is the
  invisible left half of the screen: it drives, but at rest it paints nothing,
  so a thumb on a phone has no place to live on a game whose whole contract is
  "hold right" — the #11129 shape the shelf already answered for steering
  games. BUILT this session: the game now opts into the shared stick well
  (#11144) — the zone floors at the thumb's rest anchor (left-half centre,
  76% height), portrait and landscape alike. Verified: a drag from the anchor
  builds speed on both legs, and the disc is on screen before the first touch.
- **The score read as speed.** The big HUD number carried no label of its own
  and sat hard against the VELOCITY meter, so the frame read "VELOCITY 00400"
  — the reward signal misread as the engine gauge, on a game where the two
  are the whole economy. BUILT (#12913): a SCORE caption in the chips' own
  language (8px cyan, same tracking) rides above the number; the portrait row
  stack (#10785) is untouched.
- **The pause reference buried the verbs you work.** The pager packs greedily,
  so page 1 — the page a mid-run player actually opens — held only Build
  speed and Brake, while Jump (every pit) and Roll (every drone) sat behind a
  swipe. BUILT (#12913): the registry's control order now leads with the
  operated verbs — run, jump, roll — and demotes Brake, the safety valve, to
  third; page 1 shows run + jump, the rules pages keep their place after.
- **The portrait playfield was a letterboxed strip.** At 390×844 the rendered
  world was a ~220px band mid-screen: playable (drag, jump and the pad all
  verify) but small enough that ring spacing and drone tells were a squint —
  and the global ROTATE card landed dead-center over the band's hero at boot,
  with the hint toast floating in the dead black below. BUILT (#12932): a
  portrait stage now gets a portrait VIEWPORT — the renderer draws a
  343×741 view (480/1.4 wide, stage-aspect tall) into a 2x buffer that fills
  the device, hero and rings 1.4x the letterbox size, no dead band. The sim
  never sees it (VIEW_W/VIEW_H stay sim constants; runnercheck 323/323
  untouched); painters, culling bounds and the camera clamps ride the live
  view dims, and the zone card / goal tally drop to 30% of the view so they
  clear the DOM HUD chips. The rotation cue stops firing on portrait by
  construction — its wide-canvas scan no longer finds a wide buffer — because
  the letterbox it asked to rotate away no longer exists. Landscape keeps the
  shipped 480×270 fit byte-identical. Verified: runnerplay's portrait leg
  (390×844 touch page) proves the portrait-shaped buffer, the stage-filling
  canvas, a real-key start and the hero painted where the physics reports.


- **The springs never breathed before they fired.** A pad rendered identical at
  rest and with a hero closing on it: the only reaction was the white flash
  AFTER the launch tick, so the launchers had no anticipation — the coil never
  compressed under an approaching body, the squash-and-stretch the original's
  springs give before they throw you. BUILT (#12941): a grounded hero within
  70px of the pad now squashes the coil — plate sinks and spreads, chevron
  flattens by the same 2.5px ramp — renderer-side only, the sim still launches
  on contact and the post-flash is byte-identical. Photo leg parked: the
  approach slide launched the test hero off the pad before settle on this
  cycle; next cycle re-shoots the pad compressed under a held-approach body.
