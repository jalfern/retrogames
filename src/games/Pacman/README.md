# PAC-MAN (1980, Midway/Namco port)

## Look page (ART.md Rule 1)

- **Remember seeing:** a lit blue maze with peach dots, a yellow wedge hero
  chomping them down, four coloured ghosts hunting him out of a pink-gated house.
- **Technique:** vector lines at screen resolution — contour-traced double-line
  walls under a phosphor bloom, round-cap strokes; sprites are code-drawn arcs.
- **Palette and light:** black tube field with a cool ambient pool under the
  maze; wall blue `#2121ff`, dot peach `#ffb8ae`, hero `#ffff00`, ghost hues in
  the cabinet family. The light source is the maze itself (phosphor bloom), not
  a sky.
- **The one thing that gets real care:** the capture beat — the spin-collapse
  and the READY! flash that close a life (#7832).
- **Must not look like:** THE SMILEY WALL (cyan single-line Berzerk rooms in a
  stroke font) and CHAIN REACTION (flat grid wells); this field is a seated,
  bloomed double-line maze carrying food dots, not a vector arena.
- **Ours:** the bead eye, hem flap, breath halo and fruit synths are our own
  drawings; the 1980 cabinet is the feel bar, never a model sheet.

Breadth-first ghost town: four pen-held ghosts, one energizer gamble, tunnel
wrap, arcade cornering (#472: held diagonals keep the heading and pre-turn the
other axis; a 180 is instant; turns start up to 4px early).

## Engine notes
- `move.js` is the pure core: player rules (`stepPlayer`, `tileOpen`) AND the
  whole ghost brain (`stepGhost`: pen timers, exit funnel, chase BFS, inky's
  coin flip, scared wander, tunnel wrap, touch predicate). `index.jsx` keeps
  drawing, input, and the consequences (score, lives, respawn, audio).
- **Seed (#1473 batch 15):** every gameplay die — ghost wander, inky coin
  flip, attract picks, even the dot-eat pitch — draws from ONE mulberry32
  stream (`seedRng`). The seed regenerates at every human start and
  `?seed=N` replays the exact ghost script. The attract demo spends its own
  pre-start draws. Production report: `{tick,score,done,seed,lives,round,stage}`.
  DebugKit (F1) shows the live seed, can reset positions / force game over,
  and (#3661) rides the ladder: Next round / Round → 14 / Score → 5000.
- **Progression (#3661):** the round number and score now bite on four axes.
  `SPEED_STAGES` lifts pac (0.15→0.178) and every ghost base (×1→×1.2) at
  score 700/2000/5000; `ghostSlowsAt` halves ghost speed on the warp-tunnel
  mouths (row 14, x ≤ 9 / x ≥ 18 — the ghost-house span is NOT a tunnel) with
  the scared/dead multipliers stacking after the stage factor; `energizerTicks`
  decays the fright window per round (600 → 120) and from round 14 the pellet
  scores 50 but frightens nobody; `fruitForRound` keys the drop kind/value
  (cherry 100 r1, strawberry 300 r2, peach 500 r3–4, galaxian 1000 r5–6,
  bell 2000 r7–8, key 5000 r9–10, bell/key pair cycling from r11). The LAWS
  are sourced (Wikipedia "Pac-Man" §Gameplay: ghosts speed up, ghosts slow at
  the tunnels, energizer effect decreases then disappears, fruit bonuses);
  the exact rates/values are this repo's pinned spec — dice-free, so late-round
  replay stays deterministic. The component owns the round counter (human start
  → 1, cleared maze → +1) and paints the round's fruit as a HUD icon.
  Round 1 below 700 outside the tunnels is byte-identical to pre-#3661 (the
  identity floor is pinned in `pacmancheck §progression`).
- **Cruise Elroy (#9546):** the Dossier's red surge — `elroyActive` lifts
  Blinky ALONE (×`ELROY_FACTOR` 1.25) while he is hunting and the board's
  remaining dots fall under the round's threshold (`elroyThreshold`: round 1
  surges at 24 dots left, one dot tighter per round, floor 8). It stacks AFTER
  the #3661 ladder (the ladder lifts every ghost; the surge lifts the red one)
  and is a hunt law — never scared, never dead, never on a cleared board. The
  exact machine table is UNVERIFIED in-repo (the same stance as the fruit table
  and the 1UP chime); the pinned spec is dice-free, adds no rand draw, and can
  never fire below the 700-point identity floor (24 < 170 dots left), so
  round-1 replay stays byte-identical. `pacmancheck` carries the threshold law,
  the hunt-law gating and the stacked-rate legs.
- **Value cards (#9546):** the cabinet posts what a catch was worth — the
  eaten ghost's chain rung (200/400/800/1600) at the ghost's drawn centre and
  the fruit's price at the drop tile — in pale phosphor blue for ~1 s on the
  world clock (`POPUP_TICKS` 60), then a fade over the last fifth; the cards
  clear the instant Pac is caught (the hit door + `resetPositions`). Draw-side
  only: never a sim field, never a dice draw, the round-1 identity floor
  untouched. `__pacTest.popups` carries the on-screen count and
  `pacmandrive`'s popup leg proves a kill posts one in a real browser.
- **Round lift & briefs (#3667):** a cleared maze is now LIVE — the tick the
  last pellet/energizer goes (`mazeCleared`, dots AND power) the world enters
  `freeze` (90t wall flash), then — after EVERY round, like the arcade's story
  screens (#12400) — `briefForRound` screens `intermissionFrame(t)`: our Pac runs down Blinky,
  arcs over the tripped ghost (hop peaks mid-leap), and coasts ahead while he
  rights himself — scripted by WORLD ticks, dice-free, so the seed stream rides
  through and `?seed=N` replays include the brief. The attract demo rides the
  same machine. The scene glyphs are our own drawings; the old game-over-only
  clear path is gone — the brief machine is the single clear path (#9546).
  `FRUIT_TONES` gives every kind
  its own rising arpeggio (cherry keeps the EXACT old two-tone — identity;
  note count and top pitch only climb with the value); `stepFruit` now hands
  the eat hook the kind. A `speedStage` climb fires one sweep + the
  `stageFlash` tell (30t): the bottom ROUND pulse plus — #12667, where the
  eye actually is — the SCORE row turning tell-yellow with a 2 px pop and a
  decaying tell-yellow trace framing the maze edge, so the ladder is legible
  mid-play. `__pacTest`
  reports `phase/phaseT`; DebugKit gains a Clear-maze cheat.
- **Tunnel-crawl audio (#3677 item 1):** the half-speed law now has a voice.
  `stepTunnelRumble` (pure, in `move.js`) fires on the tick a ghost ENTERS the
  crawl zone and re-pulses every `RUMBLE_PULSE` (30t) while one stays in; the
  component answers each fire with two filtered-noise bursts (320 Hz body + a
  220 Hz sub-shadow) — a low rumble that reads on phone speakers. The tracker
  never writes ghost state and rolls no dice, so the round-1 identity floor and
  the seeded stream are untouched. Pinned in `pacmancheck §rumble`.
- **The siren (#9377):** the cabinet's background voice, the scout round's top
  gap. `stepSiren` (pure, in `move.js`, dice-free like the rumble) reads ONE
  axis — the eaten fraction `sirenEaten(dotsLeft, TOTAL_PELLETS)` — into three
  laws: the climb warble's pitch (`SIREN_FREQ_LOW`→`SIREN_FREQ_HIGH`) and tempo
  (`SIREN_PULSE_FULL`→`SIREN_PULSE_EMPTY`) rise as dots run out; the fright band
  (`SIREN_FREQ_FRIGHT`, 0.6× cadence) rides `powerTimer > 0`; `sirenMode` goes
  silent once every ghost is `dead` (eyes on the road home). `TOTAL_PELLETS` is
  counted from MAP, never hardcoded. The component answers each pulse with one
  `playSweep` of the warble's two alternating tones, gated to live play
  (`phase === ''`, no capture collapse, no game over) so the READY! flash, the
  spin and the round-lift machine stay silent like the cabinet. Sim, seed
  stream and hash never see it — the round-1 identity floor is pinned.
  `pacmancheck §siren` (25 legs) and `pacmandrive`'s two wiring legs prove it;
  the DEV probe carries `siren` and the F1 panel reads the mode.
- **The energizer bites (#5087):** eating a power pellet now flips the board.
  `frighten(ghosts)` (pure, dice-free, in `move.js`) instant-reverses every
  out-of-pen ghost the tick the pellet goes — the player's own #472 180 law
  mirrored (mid-tile the tile ref swaps, progress mirrors, position is
  preserved, tunnel wrap honoured). Pen, door-funnel and dead ghosts hold their
  state, and a ghost inside the warp tunnel is direction-locked, the same law
  its crawl already obeys. Catches ride the escalating chain `ghostChainEat` —
  200/400/800/1600, capped on the top rung, reset by a fresh pellet and by
  death/restart (`resetPositions`) — and the house opens BLUE: the `stepGhost`
  exit transition re-emits scared while the power is live, so one energizer can
  chain 200+400+800+1600 = 3000, the arcade's classic combination. Laws
  sourced to Wikipedia "Pac-Man" §Gameplay/§Scoring like the #3661 ladder; the
  exact values stay this repo's pinned spec. The chain rides `__pacTest.chain`
  (0–4) and the F1 panel; the attract demo drives the same machine.
  **Expiry reversal: DECLINED (#5095, verified).** Re-checked against the
  sourced material: the reversal is attributed to the pickup only ("the ghosts
  turn blue … and reverse direction"), while expiry is described as a flash
  back to normal with no direction change (Wikipedia "Pac-Man" §Gameplay; the
  Pac-Man Dossier likewise ties the forced 180 to the energizer, not the
  timer). No sourced evidence states an expiry reversal, so we keep shipping
  only the pickup reversal — adding one would be inventing a rule.
- **Scatter waves (#5095):** the arcade's wave clock is back. `WAVE_TABLE`
  pins level 1's sourced alternation — scatter 420 / chase 1200 / scatter 420
  / chase 1200 / scatter 300 / chase 1200 / scatter 300 ticks, then chase
  forever (the table is this repo's pinned spec; the arcade runs per-level
  tables, which the round ladder does not model). A scatter wave BFS-targets
  each ghost at its own home corner — Blinky TR, Pinky TL, Inky BR, Clyde BL —
  while chase waves keep the full personality brain; nothing else changes.
  The wave timer (`stepWave`) advances once per world tick and resets with
  positions on death/restart. It lives on `gs.waveTr`, which only the
  component sets — replay traces that build `gs` by hand see no waves, so the
  pre-#5095 chase brain stays byte-identical (identity pinned).
- **Kill-tone ladder (#5095):** eating ghosts now sings. `GHOST_EAT_TONES`
  = 800/1000/1250/1600 Hz, one step per chain rung (`ghostEatTone`), the
  FRUIT_TONES precedent applied to the eat chain; the component plays the
  rung AFTER the chain increments, so the first ghost sings 800 like the old
  flat tone and 2–4 climb.
- **Attract dare (#5095):** the demo driver is mortal again. `attractStep`
  (pure, in `move.js`) gives the autopilot a handicap ONLY — never the sim:
  every `DARE_EVERY` (40) dots it arms a `DARE_TICKS` (180) window where it
  BFS-paths TOWARD the nearest chasing ghost instead of away (a deliberate
  risk each ride). No hunters in range → normal pathing. Measured: 12/12
  seeds × 1200t capture exactly once with the dare; 0 without it (the
  pre-dare immortality arm, pinned). `pacmancheck §attract dare` holds both
  floors (≥8 captures over 8 seeds, every seed ≥1).
- Score fidelity: the score is no longer zeroed when the last life is lost —
  it stays on the GAME OVER screen like the arcade and clears only at restart.
- **Fruit (#1517):** bonus fruit drops at the 70th and 170th pellet (once per
  threshold), sits at `FRUIT_POS` below the ghost house for `FRUIT_TICKS` (600
  world ticks — the blink phase reads the timer, never `Date.now()`), blinks
  for the last `FRUIT_BLINK` ticks, and pays `fruitForRound(round).points`
  (kind art in `index.jsx drawFruit`). The fruit timer rides through
  lives (only a new stage resets it), like the arcade. Dead ghosts now render
  pupils facing their heading — the classic eyes-home direction cue.
- **The 1UP (#9628):** the arcade's default dip-switch pays one extra life at
  7,000 points (`EXTRA_LIFE_SCORE`). The moment a game's score REACHES the
  line — a dot, a fruit or a chain that carries it over all pay — the cabinet
  grants the extra wedge with a rising two-tone chime (`EXTRA_LIFE_TONES`;
  the exact arcade pitches stay UNVERIFIED in-repo, the pinned-spec stance of
  `GHOST_EAT_TONES`), once per game. The law is pure in `move.js`
  (`makeExtraLife`/`stepExtraLife`/`resetExtraLife`); the door in `index.jsx`
  checks once per tick after every scoring door and never pays the attract
  demo (#4190: the demo's score/lives are not the player's). The human-start
  door re-arms the tracker with the fresh run; rounds within one game never
  re-arm it — the score, and the paid flag, ride through the ladder.
  `pacmancheck §the 1UP` pins the crossing, the once-per-game cap, the jump
  and the re-arm; `pacmandrive` legs 5b/6b prove the door and the real dot
  crossing in a real browser.

## Verify
```
npm run pacmancheck            # 270 checks: input rules, maze, attract, seed replay, fruit, eyes-home, #3661 progression, #3667 clear/briefs/cues/tell, #5063 face pins, #5087 energizer laws, #5095 waves/tones/dare, #9377 the siren, #9628 the 1UP, #9546 cruise elroy + value cards
npm run pacmancheck -- --mutate  # 53 mutants, all must die
npm run pacprogressiondrive  # real Chrome: HUD fruit paint vs probe, ladder cheats, restart (advisory #737)
npm run pacmandrive  # real Chrome: the human loop end to end + the #9377 siren bed (advisory)
npm run feedbackcheck          # pin law + rollout floor (48)
```

## Honest gaps
- ~~No intermission ("brief") screen; ghost speed per score stage is fixed at
  one speed class. Fruit is cherries-only (stage-keyed fruit art/types are
  open).~~ #3661 shipped the ladder: score-stage speeds, tunnel-mouth crawl,
  round-keyed fruit kinds/values, energizer decay to nothing at r14. The exact
  rate tables are this repo's pinned spec (UNVERIFIED against arcade ROMs).
- ~~No intermission ("brief") cutscenes between rounds (#3667 item 1) — the
  arcade's humorous Pac-vs-Blinky shorts stay unwitnessed in-repo.~~ #3667
  shipped the lift: live round clear, freeze flash, wordless chase shorts after
  rounds 1-2, per-kind fruit arpeggios and the stage-lift tell. Shorts beyond
  r2 and the arcade's exact gag scripts stay UNVERIFIED in-repo.
- ~~No live browser-drive script for this title — browser-tier evidence is
  advisory and the Node gate carries the proof. (This bullet long cited #737 as
  a dev-box Chrome abort; #737 is the feedback-button platform issue — a misref,
  and every other title's play/drive suite runs live Chrome these days.)~~
  #3755 shipped `npm run pacmandrive` — real headless Chrome drives the human
  loop end to end (attract → key-start → dots → (23,1) energizer frightens →
  powered ghost-chase → death → respawn → game-over → key-restart), with the
  drawn wedge pixel-checked against the logical head at both checkpoints
  (mcsaucerdrive convention). Browser-tier stays advisory by design (#472);
  `pacmancheck` remains the proof-bearing Node gate.
- **CLOSED by #5063 — the hero's face:** one `drawPacEye` bead on the wedge —
  play, brief glyph and life icons share the single stroke language. The bead
  rides 0.62 rad off the mouth axis: right/up/down rotate it with the heading,
  left mirrors it (the sprite set mirrors the left glyph). Draw-side only; the
  sim never sees it. Pinned in `pacmancheck §the hero has a face`; the
  "loses its face" mutant reddens it. (#5087: this bullet sat in Honest gaps
  without its CLOSED marker and re-kicked free lanes at shipped work —
  the #3672 class; the `CLOSED by` notation now declines it, and the kick
  that session shipped for real: the energizer rules above.)
- ~~Scatter waves missing — ghosts always chase or coin-flip; the arcade
  alternates scatter and chase waves (~7 s each) with per-ghost corner targets.~~
  Shipped by #5095: `WAVE_TABLE` pins level 1's alternation, scatter waves
  BFS-target each ghost's home corner, chase waves keep the personality brain,
  the timer resets on death. Deeper levels' tables and mid-level wave resets
  (dot-count driven) stay UNVERIFIED in-repo.
- ~~Kill tone is one flat 800 Hz at every chain rung~~ — shipped by #5095:
  `GHOST_EAT_TONES` 800/1000/1250/1600 Hz, one step per chain rung. The exact
  arcade pitches stay UNVERIFIED in-repo (the ladder is pinned spec).
- ~~Attract autopilot is near-immortal since #5087~~ — shipped by #5095: the
  driver's dare (approach the nearest hunter every 40 dots, 180t window)
  restores one capture per ride (12/12 seeds measured); the sim is untouched.
- ~~Frighten-expiry reversal unverified~~ — DECLINED by #5095 after re-check:
  sourced material attributes the reversal to the pickup only; expiry is a
  flash back to normal with no direction change. See the #5087 engine note.
- ~~No background siren — the maze sat silent between the one-shot cues.~~
  Shipped by the #9377 scout round (slot c): the cabinet's warble is back as a
  pure law in `move.js` — pitch AND tempo climb with the eaten-dot fraction, a
  faster fright band rides the energizer, and silence falls once every ghost is
  eyes — with the loop answering each pulse by one short warble sweep. The exact
  bands and cadence are this repo's pinned spec (Dossier-sourced laws).
- ~~**No extra life at 7,000 points.** The arcade cabinet awards one extra life
  at 7,000 points (the default dip-switch setting) with its chime; here lives
  are fixed at 3 for the whole game, so a long run never earns the fourth
  wedge the cabinet's players remember.~~ Shipped by #9628: `EXTRA_LIFE_SCORE`
  (7,000 — the default dip-switch) and the pure crossing law in `move.js`; the
  door pays one extra wedge per game with a rising two-tone chime, the demo
  ride never pays (#4190), and the human-start door re-arms the tracker. The
  exact chime pitches stay UNVERIFIED in-repo (the `GHOST_EAT_TONES` stance).
- ~~**No HIGH SCORE call-out.** The arcade paints HIGH SCORE at the top centre of
  the cabinet HUD; our HUD carries SCORE, lives, ROUND and the fruit icon but
  never the best run — Galaga and Joust keep the board here, PAC-MAN does not.~~
  Shipped by #9546: the house slot `arcade.pacman.top` (private-mode safe load at
  mount), banked at the game-over terminal with a compare-guard, and drawn in the
  HUD (top centre), the game-over terminal (SCORE + NEW RECORD!/HIGH SCORE) and
  the attract card when the band has room. Draw-side only — never a sim field,
  never a dice draw, and the demo ride never writes it.
- ~~**No Cruise Elroy.** Per the Dossier, Blinky (red) surges once the dots left
  on the board fall under the level's threshold; here every ghost's speed is
  score-stage only (#3661), so the end-of-level red surge a veteran expects
  never arrives.~~ Shipped by #9546: `elroyActive` + `ELROY_FACTOR` — Blinky
  alone surges ×1.25 while hunting under the round's dot threshold (round 1:
  24 dots left, −1 per round, floor 8), stacking after the #3661 ladder;
  scared/dead/cleared never surge. Pinned spec, dice-free, identity floor
  untouched (`pacmancheck` elroy legs + two mutants).
- ~~**No two-player alternate.** The cabinet seats two players alternating lives;
  this build is single-player only.~~ Shipped by #9546 round 4: **2** at attract
  coins the alternate — P1 rides the arrows, and on P1's last death the seat
  passes to P2 (W/A/S/D) with a fresh set of lives on the SAME maze, the score
  carrying across; the ride ends on P2's last death. Desktop keyboard only by
  design (Jon 2026-10-11: no second on-screen touchpad). The seat law is pure in
  `move.js` (`alternateDeath`, `ALTERNATE_LIVES`) with `pacmancheck` legs; the
  hand-off door, the WASD seat and the real '2' coin-up are driven end to end by
  `pacmandrive`.
- ~~**Game over is an un-cued dead end.** The cabinet returns to attract after the
  game-over display; here the maze freezes under "GAME OVER" and waits forever
  for a key that nothing on screen hints at.~~ Shipped by #9546: GAME OVER holds
  ~3 s (`OVER_HOLD`) then `returnToAttract()` hands the machine back to the demo
  — fresh map, fresh attract driver, re-armed 1UP. The old random self-restart
  (which resumed the SAME run with the score intact) is gone.
- ~~**OPEN — Inky and Clyde share one coin-flip brain; the cabinet's two
  signature hunt laws are missing.**~~ Shipped by #12383 (scout round 2's own
  session, gaps filed by #12380): the four hunts are in `move.js`
  `chaseTarget` — blinky paths at Pac's tile; pinky at the tile four ahead of
  the heading; INKY ambushes by the vector rule (Blinky's tile mirrored through
  the tile two ahead of Pac — the cut-across); CLYDE has nerve only at range
  (`CLYDE_NERVE_TILES = 8`: paths at Pac beyond, his own bottom-left corner
  inside). Pure and dice-free — the coin draw left the seed stream;
  `pacmancheck` pins the four targets, the `gs.ghosts` wiring and two mutants.
  (The bullet sat in Honest gaps without its CLOSED marker after the merge and
  re-kicked free lanes at shipped work — the #5087 class; the marker is the fix.)
- ~~**OPEN — the pen opens on a timer alone; the cabinet's dot gates are
  missing.**~~ Shipped by #12396: `PEN_DOT_GATES` (Pinky 0, Inky 30, Clyde 60 —
  the published level-1 table) releases the house's first three by dots eaten
  (`gs.dotsEaten`, component-fed from `fruitTr.pellets` the #12380 channel),
  with `PEN_STALL_TICKS` (120/360/600 — the repo's old per-ghost house timers)
  behind each gate as the anti-stall backstop: the budget counts only while no
  dot is eaten and restarts on every dot, so total silence paces exactly as the
  old absolute clock did while an active eater gets the cabinet's staged
  release. Eaten-ghost re-entry stays ungated (the cabinet regenerates eyes on
  a fixed timer); the factory and the respawn re-arm the gates; dots ride
  through lives (#1517), so a passed gate stays passed for the round; deeper
  rounds keep the level-1 gates (per-level tables UNVERIFIED in-repo, the
  #3661 pinned-spec stance). Pure and dice-free — `pacmancheck` pins the
  gates, the stall backstop, the re-entry path and three mutants.
