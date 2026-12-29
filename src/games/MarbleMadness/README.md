# MARBLE MADNESS — engine notes (Atari, 1984)

## Look page (#12301, ART.md Rule 1 — written before this game's next art slice)

- **What the player should remember seeing:** one silver checkered island
  hovering in a near-black blue void, a single marble rolling with real
  inertia toward a gold ring while hazards own the corridors.
- **Technique:** isometric pixel diamonds at design resolution (grained tops,
  gradient cliff skirts), hazard props as stroked vector shapes with contact
  shadows; chrome (HUD, banners, cards) at screen resolution.
- **Palette and light:** polished silver/gunmetal checker tops, electric-blue
  cliff skirts, near-black blue void with a depth glow pooling under the
  island. Key light from the screen's upper left (NW): the LEFT skirt face
  takes the lit table, the RIGHT face the shaded one — the island has volume,
  not a flat blue sheet.
- **The one thing that gets real care:** the marble — roll rotation with an
  orbiting gloss and dark vein, knock wobble, contact shadow. It is the only
  thing the player watches all race.
- **What it must not look like:** MARBLE RUSH (sunset 3D road under a cloud
  sky) and GRIND CITY (3D city card ledger) — neither floats an iso island in
  a void; our backdrop is the void itself, no sky scenery, no city.
- **Ours:** island geometry, hazard rendering and palette are this build's own;
  the 1984 cabinet is the bar for feel, never a model sheet.

Isometric trackball classic: an inertial marble, six races against a carrying
clock, and the full hazard roster. All physics is deterministic and lives in
`sim.js`; nothing in this game uses `Math.random()` at world level.

## Files

- `sim.js` — pure `step(gs, input)` + `stateHash`, zero RNG. Hazard phases,
  the clock and the wave are functions of `gs.tick`, so `scripts/marblecheck.mjs`
  audits rules in plain Node and the attract replay is hash-reproducible.
- `levels.js` — six heightmap courses over a 36×36 grid (`buildHeights`).
  Corridor joints step at most 2 tile-steps (falling 3+ shatters); hazards are
  pinned to solid tiles.
- `planner.js` — the autopilot. BFS over the walkable graph (steelies, acid,
  muncher mouths and the swept hammer row are avoidances, not terrain), then
  live steering: target = arc-length lookahead clamped to the last polyline
  vertex whose CHORD actually reaches ground (straight chords cut void corners);
  a latched edge brake whose budget is refit to the real decel curve; steer
  commands quantized onto the eight directions the sim can actually produce.
  `plan()` scripts the full campaign — that script is the attract replay and
  the harness's winning run.
- `index.jsx` — iso painter (checkerboard tops, cliff skirts, hazard sprites,
  gloss + shadow on the marble), HUD with carry/bank readout, attract mode,
  drag-anywhere trackball for phones, and the measured stage (#9520 gap 2:
  viewport-fitted box, world scale k / chrome scale cs = max(1, k) split).
- `wobble.js` — the steely-knock spin law (#1758 item 4): spin/rock decay for
  the marble and the bed's detune sweep, pure and painter-side.
- `camera.js` — the per-section camera push-in (#1758 item 5): a pure zoom law
  over the heightmap (corridor width → target zoom) so the follow-camera eases
  onto the narrow sky bridges and pulls back over open aprons. Painter-side; the
  sim never sees it, so hashes and the attract replay stay bit-identical.
- `trampoline.js` — per-section trampoline strength (#1758 item 5, physics
  half): landing restitution scales with the landing cell's height band, and the
  spring launches a real arc (apex = rest × drop, capped). The one sim-side
  law in this game — hashes change with it by design; the autopilot's SILLY
  drive is re-proven by `marblecheck`'s win gates rather than pinned.

## The physics lesson (why `acc` is 0.005)

`stepOk` says a Δz≤1 neighbor is walkable — but with the original `acc`
(0.0011) against slope gravity (`slopeK` 0.004 per unit gradient) a Δz≥1
ramp is physically CLIMB-PROOF: the graph promised ground the trackball could
not reach, and the pilot froze at the base of a slope forever. Arcade marbles
climb; so `acc` now exceeds slope gravity at gradient ≤1 (steep = slow climb,
exactly like the cabinet). Brake-budget note: braking authority is
`acc*brakeBoost + (1-brakeFric)*v`, which at v≈0.12 is still ~0.75 tile —
the planner's `stopD = 0.1 + 6v + 12v²` mirrors it.

## Hammer geometry

`hammerR` (0.42) < row pitch (0.5): a hammer can only ever touch the row it
sweeps. `planner.blockedCell` relies on that — it blocks the swept columns on
the pivot row ONLY, so corridors stay two rows open and the pilot commits
through instead of gating. Keep `hammerR < 0.5` if you retune.

## Steelie

Chases within 9 tiles of its post, climbs at most one step, knocks (40-tick
cooldown, equal-and-opposite separation) — the cliff does the killing. The
planner blocks a radius-1.3 bubble around the LIVE steelie position with a
no-freeze fallback (an old route beats no route when the steelie parks in a
doorway).

## The music bed (#1752, closes honest gap 1; re-voiced per course by #1758)

`MUSIC.marble` + `MUSIC.marbleFinale` in `AudioController.js` — original
sixteenth-note virtuosic beds in the Marsyas IDIOM (A minor, zero rests in
the leads, octave-pumping left hand, span 25, ~17 big leaps per bed). The
cabinet's actual tune, Marsyas, is Mark Levinthal's copyrighted composition
and the AudioController header bans copyrighted game audio — so these are
ours, composed for this build (the `joust` precedent: what we ship is the
effect, not the melody). `bedFor(raceIdx)`/`musicStepFor(raceIdx)` in
`levels.js` route it: race 1 starts the bed (race 1 has no `raceStart`
event — `startRun` starts it), each race tightens the step a hair (our own
urgency ladder, not a cabinet claim), SILLY + ULTIMATE switch to the
variation-up (octave over the same harmony, faster), shatter/void/munch/
steelie/clear duck it, `over`/`win`/unmount stop it. The bed is pure
painter-side data — `sim.js`/`planner.js` contain no audio, hashes and the
autopilot are untouched (marblecheck pins this).

#1758 re-voiced the campaign like the cabinet did: `MENACE_RACE`/`AERIAL_RACE`
in `levels.js` split it into FOUR arrangements. `marbleMenace` (INTERMEDIATE)
is Am–G–F#dim–E with chromatic neighbours and a lower floor — the Phrygian b2
over E is the sting; `marbleAerial` (the sky bridges) jumps a 12th into its
peaks over major colours (A–E–F#m–D), a fifth above the base bed's mean but
still under the finale. Character is gated, not asserted: the harness measures
floor, mean, leap width and chromatic count against the base bed.

#1758 item 4 gave the knock a body (`wobble.js`, painter-side like everything
else): the `steelieHit` event arms a 34-tick window (inside the 40-tick knock
cooldown) in which the marble rocks (`ctx.rotate`, envelope 0.30 rad easing to
rest), spins ~1.75 turns — the gloss gains an orbiting highlight + dark vein so
the eye reads the spin — and the bed bends: `setMusicVibrato` overridden with a
9.5 Hz shudder sweeping 38 -> 12 cents, releasing exactly at the sung warning
depth so `leadVibrato` takes back seamlessly. The sim is untouched; hashes and
the attract replay are bit-identical (marblecheck re-pins both).

## Verify

```bash
npm run marblecheck   # rules + determinism + win proof + 13 bed gates + 11 wobble gates
                      #   + 16 camera push-in gates + 12 trampoline gates (#1758 item 5)
                      #   + 4 stone-grain gates (#3895) (Node, ~2s)
npm run marbleplay    # browser drive (dev server): bed live, per-course re-voicing
                      #   rides the real raceStart events, finale switch, ladder,
                      #   death keeps it, game over stops it, restart brings it back,
                      #   a steely knock spins the marble and bends the bed,
                      #   the camera pushes in on bridges and pulls out on aprons (25 gates)
npm run lint:marble   # eslint over the game files + harnesses
```

The harness proves it can fail: set `BREAKDROP = 99` in `levels.js` and the
"hard drop shatters" check goes red. Bed mutants: drop a bass note (table
gate), replace `startMusic(bed)` with a literal (routing-pin gate), plant a
`0` in a lead (motion-law gate), make `MUSIC_STEPS` non-monotonic (urgency
gate) — each reddens exactly its gate. #1758 mutants: map `AERIAL_RACE` to
`'marble'` in `bedFor` → exactly the re-voicing + finale-flip gates red;
`marbleMenace.step 0.081→0.085` → exactly the ladder gate red. #1752 lesson:
after committing, read `git show --stat` — a "leads recomposed" commit once
shipped only the harness because a mid-mutant-sequence `git checkout` reverted
the working file first. #1758 item 2 mutants: make `busLevel` ignore the bank
(`return 1`) → exactly the three swell gates red (marblecheck) and the carry
gate red in marbleplay; drop the `secsLeft > WARN_SECS` guard in `leadVibrato`
→ the engage gate reddens on a non-null vibrato at 11s.

## Honest gaps (filed for the QA lane)

*Scout round #1 (#9437, 2026-12-20, slot d) — played as a player would
(attract, real-key desktop run, WATCH campaign, phone touch leg, game over):
seven player-visible bullets below.*

- *The goal is invisible when it matters: at race start — and in every
  push-in section — the gold ring sits 20-30 tiles off-screen and the play
  view carries no cue for where the goal is or how far. The attract diorama
  shows the whole course and the ring; the player's first live view loses
  the map and they steer by feel. Closed by #9437 (the goal compass): when
  the ring is off-canvas, a gold edge chevron in the ring's own language
  points at it and a tile count names the distance; it stays silent while
  the ring is visible.*
- *Running out of time is the quietest death in the game: `timeUp` has no
  sfx case, no banner, no shake and no particles, and the dying phase hides
  the marble — the run simply ends with the ball vanishing into nothing.
  Every other death (shatter / void / munch / steely knock) lands with
  sound, shake and a particle burst. Closed by #9520: timeUp now lands with
  a cabinet buzzer (square saw-down + noise bed, music ducked), the same
  shake-12 death burst on the marble's own tile (the sim event carries no
  coords — the painter reads gs.m on the tick it fired, so sim.js, the state
  hashes and the attract replay stay bit-identical) and a TIME UP! banner
  tied to the dying beat (t 88 < CFG.deathT 90 — it clears exactly when the
  GAME OVER card lands). marblecheck pins the wiring source-side and proved
  red on the branch mutant; marbleplay catches the banner + burst live.*
- *On a phone the cabinet is a letterbox: the 4:3 canvas fills about a third
  of a 390×844 viewport between black bands, the HUD strip reads at ~8px,
  and the stick's drag zone (the canvas) sits far above the pad chrome at
  the page bottom. Open — scout round #1. Closed by #9520: the stage is
  measured — `resize()` fits the box to the viewport (4:3 when it fits,
  height-fit on short landscape — which also killed the latent #3460
  overflow at 640×426 — and height-FILLING on tall portrait, aspect capped
  1:2), so the 390×844 cabinet takes 85% of the viewport instead of a third
  and reaches the pad chrome (the drag zone meets the thumb). The canvas
  renders 1:1 CSS×dpr; the painter splits WORLD (scale k = cssW/512, the
  marble anchored at 40% of whatever frame — a tall cabinet sees MORE
  course) from CHROME (scale cs = max(1, k): HUD, banners, attract card,
  GAME OVER and the compass never render below their designed px — the phone
  HUD reads 11px, not 7.7px). Desktop answers its present layout to the
  pixel (cw×ch = 512×384, anchor 154). The sky tiers are normalized seeds
  (no re-seed jump when a phone's chrome slides); the sim, the hashes and
  the attract replay are untouched (painter-side law). marblecheck pins the
  seams (five gates); marbleplay measures the live fit on
  phone/landscape/desktop legs.*
- *On the tall phone the #9520 stage still read "small game, big emptiness":
  the design width fitted to a 354px CSS width left the iso course a thin
  diagonal band across the middle of the frame and the marble a ~13px
  glance-dot at 390×844. Closed by #12064 (player feedback; painter-side,
  within the #9520 fill law): `camera.js`'s pure `portraitZoom(cssW, cssH)` answers
  exactly 1 at or below 1.5 aspect (desktop and the harness viewports keep
  their present pixels) and pushes the world toward the ball up to ×1.8 on
  the capped 1:2 phone box — less course visible, a marble the glance reads
  (~26px, tiles ~2×). The factor `pz` multiplies `camZoom` at the world pass
  and the anchor maths only (`toScreen`, `marblePx`, `ctx.scale`), so the
  goal/rival compasses ride with it; the 40% anchor, the fill law, the
  section law (`targetZoom`), the sim, the hashes and the attract replay are
  untouched. marblecheck pins the law's purity and its three callsites.*
- *The pad shows a FIRE button for a game with no fire verb: the A button
  rides the stick layout with the default FIRE label (desktop attract, phone
  play) and Space is unhandled in this game — a big red button that does
  nothing. Open — scout round #1. Closed by #9520: the registry pad declares
  `reads: ['up','down','left','right']` — the verbs the game actually hears —
  and faceLayout's legacy branch (which `buttons: []` alone could not stop)
  keeps drawing the dead FIRE face. The 1984 cabinet had NO buttons (trackball
  only); the floating stick stays — it IS the analog trackball via `padState`
  — and canvas drag keeps riding. vpadcheck 1019/1019; marbleplay's phone leg
  asserts neither `[data-vc="a"]` nor `[data-key="Space"]` exists while the
  stick remains.*
- *The attract hint "Y — WATCH THE PROVEN ROUTE" does not do what it says on
  the attract screen: every key there — Y included — takes the attract
  branch and starts a plain run; Y only seats the autopilot once a run is
  live. Closed by #9520: Y on the attract screen now starts the run AND
  seats the WATCH autopilot (seated after startRun, which clears the seat by
  design — #1637), and the tick-0 seat IS the proven route (the scout's own
  trial wins COURSE COMPLETE 731700 from it). Every other attract key still
  starts a plain run; marbleplay proves both legs on fresh pages.*
- *Seating WATCH away from the proven script's phase re-plans from the live
  marble, and the re-plan is not the proven route: mid-run seats died on
  ULTIMATE and ended the campaign in game over in 2 of 2 trials (pill-click
  at tick 21 and at tick ~78, 6 deaths each), while the tick-0 seat wins
  (COURSE COMPLETE, 731700). The toast and pill call every seating "THE
  PROVEN ROUTE", and the pill is the affordance a mid-run player actually
  sees. Closed by #9520: the seat is the route, but only from tick zero. On a
  fresh unsteered bench the live marble IS plan()'s own trajectory (same pure
  sim, same zero input — bit-identical), so the tick-0 seat keeps winning;
  any steer (arrow key or a drag that presses) marks the run off-script and
  Y declines from there — the shared `NO_GUIDE` copy plus a teach line ("the
  proven route starts at tick zero"), ~1.5 s fuse, and NO start blip (a
  declined guide that sounded is a red check). The pill dims to "no guide
  yet" off the line and its tap is a no-op; a fresh bench (or the game-over
  restart) clears the flag, the chip and seats again. watchcheck's marble
  section flipped from the dishonest "Y re-seats mid-run" pin to the honest
  decline family (seat + blip on fresh bench, takeover + stop blip, silent
  decline + teach chip, fresh bench re-seats, release); marblecheck pins the
  wiring source-side; marbleplay drives the whole arc with real keys.*
- *The 1984 cabinet shipped simultaneous two-player; this build is solo
  only — no CPU opponent and no second keyboard seat. Closed by #9520 gap 6:
  `gs.rival` is a second full-physics marble (same terrain law, hazards feel
  it, `null` in solo so every pinned solo hash never moves), fed through the
  input object — sim.js never imports the planner. Attract keys C = VS CPU
  (the default, per Jon: works on phones, gives the harness an autopilot) and
  P = desktop 2P (P2 rides WASD; no second touchpad). The rival's goal fires
  `rivalWon` — one life, dying beat, both marbles re-seat; the player wins
  ties. The CPU re-decides on a 12-tick reaction lag (two synced BFS drivers
  make a mirror, not an opponent). A rival death is rival-local news: no
  lives, no phase machine — it re-seats after `rivalRespawn` ticks.*

*Gap 1 of the first pass asked for "the Marsyas full theme" — closed by #1752
with an original bed in the same idiom; a literal transcription stays
policy-permanent (AudioController header).*

- *Steely knocks don't impart spin/visual wobble on the marble — closed by
  #1758 item 4: the hit now rocks/spins the marble (gloss + vein orbit) and
  bends the bed (9.5 Hz 38-cent detune sweep), gated by 11 marblecheck checks
  and 4 live marbleplay gates. Mutant: delete the `wob = WOBBLE_TICKS` seam in
  `consumeEvents` — exactly 1 Node gate (seam pin) and 3 browser gates
  (armed/settle/bend) go red; the fourth (steadies) passes vacuously, the
  three active-moment gates carry the proof.*
- *SILLY bounciness is uniform; the cabinet varies trampoline strength per
  section — closed by #1758 item 5 (`trampoline.js`): restitution scales with
  the landing cell's height band (z6 apron 0.30 → z8 high road 0.85, the
  course's own range), and the landing now launches a real arc (energy form
  apex = rest × drop, capped 1.6 tiles). The old constant was doubly guilty:
  it set vz while `air` was already false, so the next tick pinned z — the
  trampoline was invisible. The spring's own return lands with drop 0 and
  never re-springs; the shatter rule still outranks the spring. Gated by 12
  marblecheck checks (purity, monotonic clamped rest, >=2.5× section spread,
  arc energy, cap, no re-spring, seam pins, live same-drop-different-apex,
  SILLY-only, shatter-first) — and the autopilot still wins the campaign
  unchanged (733000, 5 deaths, 5576 ticks — the attract route takes no
  cliff-drops, so the shipping demo behaves identically). Mutants: uniform
  law → exactly the 3 semantic gates red; severed launch → the 2 live gates
  red; restore green.*
- *The camera now follows the marble at 2× zoom and scrolls the course off every
  screen edge (the whole-course diorama is gone, #265). Still flat vs the
  cabinet: no per-section push-in on the narrow bridges — closed by #1758 item 5
  (`camera.js`): the zoom eases onto a cell's corridor width — pushed in on the
  sky bridges, base over open aprons — pure and painter-side (hashes + attract
  replay unchanged). Gated by 16 marblecheck checks (corridor width on synthetic
  open/3-wide/1-wide grids, monotonic narrowness, bounded zoom, AERIAL is the
  most-exposed race, sim stays camera-free, pure-law purity, seam pins) and 3 live
  marbleplay gates (drive to AERIAL, converge push-in on a bridge cell, converge
  pull-out on an apron). Mutants: inert law (`narrowness` → 0) reddens exactly the
  4 semantic gates; severed seam (fixed zoom) reddens the ease-pin gate.
  *The attract screen no longer bleeding the live race/timer/score HUD — closed by
  #1758 item 3: the HUD draws in every mode again (the attract card sits at y=60,
  clear of the 20px band, so rule 6 holds) and race banners stay attract-suppressed.*
- *The bed was one harmony loop (+variation) for the whole campaign — closed by
  #1758: four arrangements now (base, menace, aerial, finale), each gated to
  sound distinct. PRACTICE/BEGINNER share the base and SILLY/ULTIMATE share the
  finale on purpose: the arc is arrival→menace→flight→showdown, not six equal
  courses. The third voice — closed by #1758 item 2: Marsyas is a pedalled
  piano, and two channels fake the pedal with dynamics (`dynamics.js`): the bus
  swells 0.82→1.0 as the carry bank grows (0→30s, quantized 0.02 steps, held
  through ducks — `duckMusic` recovers to the held level), and the lead takes a
  slow 5.5 Hz vibrato (12→26 cents) in the same ≤10s warning band the tick-beep
  lives in. `setMusicVibrato` is opt-in on the engine: notes without it keep the
  exact old graph.*

*Scout round #2 (#12384, 2026-12-29, slot a) — played as a player would:
attract demo live under the card, a real-key desktop run, all six races
teleport-sampled through to COURSE COMPLETE at 813900, death → GAME OVER →
reload, and a phone leg (tap-to-start + drag-steer) in portrait AND
landscape. Four player-visible bullets below.*

- *The machine forgets: the score arc ends in a void. SCORE climbs (6000 →
  813900 across the sampled campaign), GAME OVER prints FINAL SCORE — and
  then a reload answers with `localStorage keys=[]` and SCORE 0. The 1984
  cabinet kept its high score in non-volatile RAM and showed it on the
  attract card; this port shows no HIGH anywhere and keeps nothing, so no
  run is ever worth beating. Open — scout round #2. Closed by #12384 (this
  session's ship): the cabinet's NVRAM law — `marble.hiscore` persists, the
  attract card names it, GAME OVER and the new COURSE COMPLETE card compare
  the final score against it and flash NEW HIGH SCORE! on a record. WATCH
  seats and the attract demo never write it (they are not player runs).*
- *The run has no ending: COURSE COMPLETE! is a four-second banner over a
  frozen course and nothing else — no card, no final-score summary, no
  high-score context, and the GAME OVER card's FINAL SCORE has nothing to
  compare against. The campaign's last beat is a banner that fades into an
  idle board. Open — scout round #2. Closed by #12384 with the ship above:
  on `end === 'win'` the banner yields to a persistent card — COURSE
  COMPLETE!, FINAL SCORE, HIGH SCORE (+ the record flash), PRESS ANY KEY.*
- *Landscape chrome overlap: on a 844×390 phone the site header (JALFERN.COM
  / MARBLE MADNESS, measured at y 6..52) paints over the top of the game
  canvas (measured y 18..372) — the title sits on the HUD band and the sky.
  Portrait (canvas y 66) is clear. Open — scout round #2. Closed by #12402
  (PR #12403, `08d2432`): the `topHud` declaration in the registry lets the
  chrome reserve the band, so the header paints above the canvas on every
  leg.*
- *The goal-distance label clips off-board: with the ring near the left edge
  in portrait the compass's tile count ("GOAL 27") is drawn unclamped at the
  ring's screen position and half the glyphs run off the canvas. Open —
  scout round #2. Closed by #12405: the glyph margin law — the tile-count
  label clamps into the rival label's margin box (#9520 gap 6 constants),
  chevron and ring positions stay honest. Scan truth: with the marble
  frame-centred the inward offset is self-protecting (0 clips); the real
  clip band opens in the camera-lag regime (marble off centre mid-roll,
  steep goal bearing, portrait) — up to 3.5px of the glyph box, 56 of 8153
  scanned positions. Pinned in `marblecheck`.*

## Art pass — palette identity (#6137)

The course palette was the original implementation's pastels (#264) and was never
revisited. The 1984 cabinet's identity is polished silver checker tops, electric-blue
cliff skirts and a near-black blue void, so `PAIRS` now holds three hues plus inverted
twins (silver/gunmetal, electric teal, amber/rust) — keeping all six `race.pairs`
indices distinct — and `SIDE1`/`SIDE2`/`SKY_BOT` follow the cabinet. The #3895 grain
language (`tileTint`) is untouched; `marblecheck` asserts tint structure, not hex,
so the palette is free to change.
