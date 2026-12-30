# TETRIS (NES, 1989)

The 1989 NES cartridge on its own terms: a pure, audited simulation
(`sim.js`) with a shell that only paints and listens (`index.jsx`).
Verify with `npm run tetrischeck` — Node, no browser, the same code the tab runs.
`npm run tetrisbdrive` walks the B-TYPE setup flow with real keys/taps in headless
Chrome (needs the dev server on DEV_PORT, default 5173).
`npm run tetrisreach` proves the #4271 slide-in on the live attract demo — a
pocket under a lip, a waypoint plan, and the I sliding in, graded from pixels.

## What is exact (pinned by the harness)

- **Exact reachability, proof-is-execution (#4271)**: `choosePlan` enumerates
  every AT-REST placement (fits here, not one row lower — so pockets under
  lips are visible, not just straight-drop landings) and every plan it hands
  the demo is PROVEN first by driving a state clone with the real `step()` and
  `driveInput` at the sim's own DAS/soft-drop/gravity clock. Only candidates
  that lock exactly on their planned cells survive, best-first — an
  unreachable gem above a reachable stone is no longer a gamble. The driver
  gained a one-shot waypoint (`via`): drop in a clear flank column to the
  corridor row, then slide in below the lip. Measured 8 seeds x 150 pieces
  against the old approximate planner at L0/5/9: equal lines, end holes
  24/18/24 -> 18/17/19. Pinned by tetrischeck (+8 laws incl. the pocket
  fixture and a tick-wise audit — every plan the attract runs is provable;
  224k plans, zero broken promises) and the `tetrisreach` browser leg.
- **B-TYPE (the cartridge's fixed-lines game, #4265)**: complete 25 lines
  and the game ends; "Game B differs from game A in that the level of the
  game does not change" — gravity is pinned at the selected LEVEL for the
  whole run; LINES counts the remaining lines down from 25; the clear pays
  "real score + LEVEL No. x 1000 + HEIGHT x 1000" (capped at 999,999).
  Setup: B from the attract opens GAME TYPE, then LEVEL 0-9 / HEIGHT 0-5
  (keyboard arrows and fat tap buttons mirror each row). Since #4267 both
  screens are drawn IN the 256x240 frame — our 3x5 font, the selected option
  lit white/description cyan, a blinking pixel cursor (`cursorArrow` in
  art.js); the tap targets are transparent divs laid over the canvas rows
  (geometry from resize()), so keys and taps share one action path and the
  same blips (move 520Hz; confirm mirrors the level-up 880/1175). The A path is
  byte-identical to the pre-B sim — witness hash 3512235329 (L0/seed7/
  2000 ticks), and HEIGHT 0 advances the RNG not at all (the plain-B seed
  streams exactly like its A twin).
- **Line clear: the flash comes first.** Full rows blink white for
  `CLEAR_FRAMES` (30 ticks, 0.5s at 60Hz) while the board is frozen — the
  score waits for the shift, input is ignored, and the next piece does not
  even spawn until the shift lands. The sim owns the window (`s.clearing`);
  the shell only blinks.
- **NTSC A-Type gravity, the full known table (L0-28)**: 48, 43, 38, 33, 28,
  23, 18, 13, 8, 6 (L0-9), then 5,5,5 (L10-12), 4,4,4 (L13-15), 3,3,3
  (L16-18), 2 (L19-28), and 1 frame/row at L29+ — measured tick-for-tick
  against a **literal table in the harness**, not against the sim's own
  constants (a check that imports the number it audits cannot see the number
  change).
- **DAS 16/6**: first move on press, then every 6 frames after a 16-frame
  delay; reversal moves immediately; release resets the delay.
- **Soft drop**: one row every 2 frames while DOWN is held; awards nothing.
- **No modern crutches**: no hard drop, no hold, no ghost, no rotation kicks.
  The piece locks on the first downward attempt that fails — the NES has zero
  lock delay. Top-out is a spawn that collides.
- **Two rotate buttons, both ways (#11468)**: A / UP / X / SPACE turns
  clockwise; B (or the pad's B face, TURN L) turns counter-clockwise — the
  manual's A/B pair on the right-handed Nintendo Rotation System. Each button
  owns its own edge (one press, one turn; holding never repeats) and the
  no-kicks law is identical in both directions: a turn that does not fit is
  refused whole, never nudged. Pinned by tetrischeck (+7 laws: the mirror,
  the own edge, the blocked-turn refusal, O's one state, I's two) and
  mutation-proven — flipping the direction sign reds three of them.
- **Scoring**: 40/100/300/1200 x (level+1), graded at the level **before**
  the clear; score caps at 999,999.
- **Level curve, no cap**: the counter keeps going past 29. Starting at L0 a
  level comes every 10 lines; starting above L0 the FIRST level-up is delayed
  to `min(start*10+10, max(100, start*10-50))` lines, then every 10 (L9 waits
  until line 100).
- **Pieces**: 16-bit Galois LFSR (`x^16+x^14+x^13+x^11+1`, period 65535),
  piece = state % 7. The bias is *pinned* to the period residues
  [9362,9363,9362,9362,9362,9362,9362] against an independent count — that
  skew is a documented NES property. A piece equal to the previous one is
  rerolled once (repeats are rarer, not banned); the harness pins the rule
  with an exact shadow model, and the stream is deterministic per seed.
- **Cart options (#9489)**: SELECT (the pad's B face, or S) hides/shows the
  NEXT window mid-game — the cart's own option, and the attract now says so.
  The A-TYPE LEVEL screen toggles heart levels: LEVEL stays 0-9 in the menu
  and the run starts ten levels up (the manual says *hold A* at the LEVEL
  screen; a toggle is our adaptation, and B-TYPE keeps its plain 0-9 row).

## Honest deviations (deliberate, flagged)

- **Music**: Korobeiniki is the public-domain folk melody, arranged in our
  own notation. It now speeds up with the level (`music.js`: 0.15s step at
  L0 down to a 0.06s floor at L9 — the exact ROM tempo values are not
  reproduced; the shape is pinned, the numbers are ours). L10+ (the heart
  range) stays at the floor.
- **Attract**: the demo cycles its start level 0 -> 5 -> 9 -> 0 so the
  gravity range is visible, not a level-9 loop.
- **Look**: 8px beveled blocks, the side panel, the marquee art column and the
  3x5 font are drawn from the NES's style, not traced from its ROM.
- **B-TYPE rubble (#4265)**: the manual names HEIGHT ("height of the random
  blocks") but never the row counts — our table [0,3,5,8,10,12] is the
  StrategyWiki NES page's. The hole pattern inside a rubble row is ours too:
  two LFSR-open columns per row (never a completed row at spawn). The
  manual's high-speed heart levels (#9489) ship as an A-TYPE-only toggle on
  the LEVEL screen; the 25th-line clear bonus pays at the -10-corrected
  LEVEL No. (a LEVEL 15 run plays its bonus as LEVEL 5).

## Files

- `sim.js` — the whole game as pure `(state, input)`; zero Math.random.
- `planner.js` — the autopilot (placement heuristic + honest key-driving, so
  the attract demo obeys the same DAS as your thumb) and the demo's level
  cycle (0/5/9).
- `art.js` — block tiles, 3x5 bitmap font, marquee column; runtime-generated.
- `music.js` — the Korobeiniki tempo table by level (pinned data).
- `index.jsx` — 256x240 shell, attract/pause/over, touch start, DEV hook
  (`window.__tetrisTest`) and DebugKit.

## Honest gaps — scout round 1 (#11468, played 2026-12-26)

Played as a player on both surfaces — desktop 1280×720 on real keys (attract
dwell with the demo alive, the B-TYPE walk with HEIGHT 2 and its rubble, the
any-key A start, digit-5 start level, DAS / soft-drop / rotation feel, a
seeded single and a level-up clear with the flash and the music tempo, pause
freeze, SELECT hide, an honest top-out into the initials entry and the TOP 3
table) and phone 390×844 on trusted CDP touch (tap-to-start, D-pad arms
slide and soft-drop, A face turns, B face toggles NEXT) — zero page errors on
every leg. Four things a player would notice:

- **SHIPPED (#11468)** — the counter-clockwise turn was missing; BUILT this
  round. The cart's
  B button turns 90° counter-clockwise (manual: A clockwise, B
  counter-clockwise); the port had one direction only, and its own controls
  text claimed "the NES had one rotate button". Fixed above — sim edge, key,
  pad face, legend, laws.
- **SHIPPED (#11482, stage 2)** — the ARE. The cart's entry delay is now the
  law: the piece is gone the tick it locks, the well holds no live piece until
  the next spawns, and the breath is 10-18f by lock height (bottom two rows
  10f, +2 per four-row group above, capped 18 — the frame data StrategyWiki /
  harddrop / Tetris-Wiki quote identically). A line clear adds its 17-20f
  window (five-step flash, a step per global frame % 4, the window ending on
  the shift — `clearDelayFrames(lockTick) = 20 - lockTick % 4`), then the ARE
  breathes before the entry. The DAS charge CARRIES through both windows — a
  held direction keeps charging, the repeat cadence is hot the moment the
  piece enters (harddrop ARE: inputs "processed in the moment ARE finishes").
  Pinned first, then built, per the bullet's own order: the delay table, the
  DAS carry, the spawn-on-delay-end law, the five-step flash clock — tetrischeck
  carries them (152/152). The lock tick ends the piece logic (the soft drop
  may have locked it; gravity never fires on a dead well).
- **SHIPPED (#11482, stage 3) — MUSIC TYPE, half the cart.** The setup now
  wears the cart's second screen between GAME TYPE and LEVEL: MUSIC-1 (the
  pinned Korobeiniki bed, tempo still follows level) or MUSIC-OFF (the mute —
  startPlay never raises a bed under silence, and a clear never stages a
  pendingStep that would leak into the next title's first bed). A phone
  reaches it like the rest of the setup (tap rows + BACK over a drawn ◀ BACK,
  the same menu language); the any-tap A-start law is untouched — quick play
  keeps the defaults, as it always has for type/level/height/heart.
  **Still open:** the cart's MUSIC-2 and MUSIC-3 are not documented in the
  sources this repo holds, and inventing melodies would not be the cart — the
  menu offers only what is real until somebody pins what those two melodies
  actually are.
- **SHIPPED (#11482, stage 1)** — the phone door. The attract wears a SETUP
  pill beside WATCH (the #4267 thumb law: 44pt, stopPropagation so the
  any-tap A-start stays), and it fires the SAME KeyB the keyboard sends — one
  path, no drift. Both setup screens wear a BACK tap target over a drawn
  ◀ BACK label in the menu's own 3x5 language, riding the same menuBack the
  B/Escape keys use, so a phone can get in and back out. The attract hint now
  names both doors ("B OR TAP SETUP"). tetrischeck pins the doors and carries
  two mutants; a tap on empty attract still starts A-TYPE at level 0.

## Known gaps / next round

- tetrisplay's long sections (tap-drift, mash top-out) are sensitive to
  rAF stalling on contended boxes: catch-up bursts can stretch a tap over a
  DAS repeat, and a starved tab descends in slow motion. The polls now run
  at 50ms, the drops breathe (800ms), and every verdict is in WORLD ticks,
  but the section is still advisory-tier until it is green on the shared
  runner a handful of times (promotion is Jon's call — STATE question 3).
  The deterministic gate is tetrischeck in `static`.
#4271 made reachability exact where the driver can SCRIPT it: the waypoint
  covers flank-descent + horizontal slide. Approach classes it cannot name
  (rotate mid-corridor, two-bend routes) still fall back to the old column
  rule — the execution proof is the honest boundary: anything this driver
  can't drive, the demo won't bet on. Deeper route classes stay the demo's
  ceiling; the player's well is unbounded.
- No double-buffered NEXT (the cartridge shows one; ours does too — keeping it
  honest).
- **TOP SCORE table (#9489)**: a qualifying run opens a three-letter initials
  entry on the over screen; Enter/R/Space (or OK on touch) saves and restarts
  in one press, Escape discards to attract. The wall is the best three names,
  stored in localStorage (`arcade.tetris.top3`, names truncated to six
  letters); the legacy single high score (`arcade.tetris.top`) migrates in as
  `AAA`. Surviving a power-off is a deviation the cart never had. The form is
   canvas-painted in the cart font (#12066 gap 2, `paintEntry` / `ENTRY_GEO`);
   the DOM layer keeps only the transparent tap targets (#4267's menu law).
