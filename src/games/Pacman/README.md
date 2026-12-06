# PAC-MAN (1980, Midway/Namco port)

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
- **Round lift & briefs (#3667):** a cleared maze is now LIVE — the tick the
  last pellet/energizer goes (`mazeCleared`, dots AND power) the world enters
  `freeze` (90t wall flash), then after rounds 1-2 (the arcade's two shorts,
  `briefForRound`) screens `intermissionFrame(t)`: our Pac runs down Blinky,
  arcs over the tripped ghost (hop peaks mid-leap), and coasts ahead while he
  rights himself — scripted by WORLD ticks, dice-free, so the seed stream rides
  through and `?seed=N` replays include the brief. The attract demo rides the
  same machine. The scene glyphs are our own drawings; the old game-over-only
  clear path in `resetGame` stays as a backstop. `FRUIT_TONES` gives every kind
  its own rising arpeggio (cherry keeps the EXACT old two-tone — identity;
  note count and top pitch only climb with the value); `stepFruit` now hands
  the eat hook the kind. A `speedStage` climb fires one sweep + a HUD ROUND
  pulse (`stageFlash`, 30t) so the ladder is legible mid-play. `__pacTest`
  reports `phase/phaseT`; DebugKit gains a Clear-maze cheat.
- **Tunnel-crawl audio (#3677 item 1):** the half-speed law now has a voice.
  `stepTunnelRumble` (pure, in `move.js`) fires on the tick a ghost ENTERS the
  crawl zone and re-pulses every `RUMBLE_PULSE` (30t) while one stays in; the
  component answers each fire with two filtered-noise bursts (320 Hz body + a
  220 Hz sub-shadow) — a low rumble that reads on phone speakers. The tracker
  never writes ghost state and rolls no dice, so the round-1 identity floor and
  the seeded stream are untouched. Pinned in `pacmancheck §rumble`.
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
  (0–4) and the F1 panel; the attract demo drives the same machine. Whether
  ghosts reverse at frighten EXPIRY is UNVERIFIED in-repo (nothing in the
  sourced material states it — we ship only the pickup reversal).
- Score fidelity: the score is no longer zeroed when the last life is lost —
  it stays on the GAME OVER screen like the arcade and clears only at restart.
- **Fruit (#1517):** bonus fruit drops at the 70th and 170th pellet (once per
  threshold), sits at `FRUIT_POS` below the ghost house for `FRUIT_TICKS` (600
  world ticks — the blink phase reads the timer, never `Date.now()`), blinks
  for the last `FRUIT_BLINK` ticks, and pays `fruitForRound(round).points`
  (kind art in `index.jsx drawFruit`). The fruit timer rides through
  lives (only a new stage resets it), like the arcade. Dead ghosts now render
  pupils facing their heading — the classic eyes-home direction cue.

## Verify
```
npm run pacmancheck            # 183 checks: input rules, maze, attract, seed replay, fruit, eyes-home, #3661 progression, #3667 clear/briefs/cues/tell, #5063 face pins, #5087 energizer laws
npm run pacmancheck -- --mutate  # 47 mutants, all must die
npm run pacprogressiondrive  # real Chrome: HUD fruit paint vs probe, ladder cheats, restart (advisory #737)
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
- Scatter waves missing — ghosts always chase or coin-flip; the arcade
  alternates scatter and chase waves (~7 s each) with per-ghost corner targets.
  Owned by #5095.
- Kill tone is one flat 800 Hz at every chain rung; the arcade raises the
  pitch with each ghost eaten (FRUIT_TONES is the in-repo precedent for
  rung-keyed audio). Owned by #5095.
- Attract autopilot is near-immortal since #5087 (measured 0 captures across
  24 seeds x 120 s at stage 1; pre-#5087 5–13 per board) — the demo rarely
  shows capture + respawn now. Any handicap belongs to the attract DRIVER,
  never the sim. Owned by #5095.
- Frighten-expiry reversal unverified; ROM evidence still missing — the arcade
  may flip ghosts back when the fright ends; we ship only the sourced pickup
  reversal (#5087 README note). Owned by #5095.
