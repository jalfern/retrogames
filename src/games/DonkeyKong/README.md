# DONKEY KONG — engine notes

## Look (the rule-1 page, written at the #9507 art pass)

- **What the player should remember seeing:** a red steel tower zig-zagging up
  a night construction site while barrels roll down its girders and she calls
  HELP! from the top.
- **Technique:** chunky pixel sprites on the fixed 224×256 world, nearest-
  neighbour upscale; every texture generated in code, no assets.
- **Palette and light:** night site — a graded sky (a visible zenith-to-horizon
  step, kept dark enough that the red girders and cyan ladders keep every bit
  of contrast) and a sodium pool at the site floor the skyline and crane
  silhouette against. Revised in the #10661 art pass: the first grade sat below
  the perceptual threshold at play scale, so the site read as void. Revised
  again in #11671 round 2: the #10661 step still landed in the bottom third,
  so the grade's midpoint rose to 0.42 and the zenith opened a step brighter —
  the step now crosses mid-screen, and the five top-band stars lifted one step
  to match. Revised once more in the #12792 art pass: the raised grade still
  read as one navy field above the mid girders at play scale (the zenith-to-mid
  delta sat under the upscale's flattening), so the zenith opens two notches
  (#151d31 → #1b2745) and the mid stop deepens one (#0b101d → #090e1a) — the
  steep part of the grade is a visible band, still under the sodium pool's own
  floor heat so the girders and ladders keep every bit of their contrast — and
  the top-band stars lift one step with the brighter zenith (#11671 round 2's
  law). The same pass seated the cabinet-scale footer: the site floor is the
  game's own band, so the registry opts the shell footer out (#12792, the
  Centipede #5163 shape). Light reads from ABOVE on the steel (lit flange edge over shadowed web over deep bottom
  flange) and from the LEFT on the ladders.
  The ape himself is BROWN, not neon orange (#11671 pass): deeper fur base,
  tucked chest corners, stepped angry brow, knuckle-shaded fists — the
  original reads as brown against a night sky, and the old `#c84c0c` base
  did not. His idle chest-beat lands mid-strike in frame 0 (#11671 round 4):
   elbows in, fists at the chest edges a row apart — the old horizontal
   arms-spread frame read as a T-pose shrug half of every idle cycle.
   The city skyline reads as built blocks, not a muddy field (#11671 round
   5): every block carries one roof-edge light row — the sodium pool is the
   city's light source, so each roofline catches a #4a3d28 warm step above
   the #1f2836 silhouette — and the 1x2 window step lifts one notch
   (#63441a / #473213), so the band's upper half separates from the sky at
   play scale.
   Pauline's head carries a one-row hairline shadow (#11671 round 3): a single
   `SKIN_D` row where the cap meets the forehead separates the dark hair and
   the lit face into two forms instead of one dark mass melting into a flat
   tan blob. The corners-only jaw lesson stands — this row is the bangs’
   shadow, above the eyes, inside the hair pillars.
   The stage mallet reads as a mallet, not a sign (#11671 round 6): the head
   is a barrel — cap and bottom rows step one pixel in at each end over a
   mid-gray body under a lit top face, the deep cheek and shadowed bottom
   keep the light reading from ABOVE, and the corner glint carries the idle
   twinkle instead of the whole fill — and the handle is its own wood form
   (lit edge, seat shadow, grip band, butt block), so the pickup says
   power-up at play scale instead of a white T-blob on a post.
   The life icons read as the climber, not as colour chips (#11671 round 7):
   each icon is a bust in the player's own sprite language — a lit red crown
   over a shadowed brim, a skin face with a front eye and a shadowed back
   column, blue overall shoulders under a lit top line, all inside the shared
   1px warm halo — where the old two flat rects said "red over tan" at a
   glance. The city band's rooflines light at play scale (#12778 round 8):
   the round-5 single-row `#4a3d28` line sat warm-on-warm against the sodium
   glow ramp behind the block tops and blended into it, so each roofline is
   now a two-row cornice — `#63441a` cap over `#4a3d28` body — and the unlit
   window pair lifted one notch (`#473213` -> `#56401c`); the band reads as
   built blocks with lit edges, not flat slabs on a dead wash.
- **The one thing that gets real care:** the girder stack — every 8 px segment
  is lit edge / flange body / shadowed web / shadow line / deep bottom flange
  with a bolted joint and a rivet head, so the steel reads as structure at
  play scale, not as a red band.
- **What it must not look like:** SUPER MARIO's bright daylight blocks (no sky
  blue, no green pipes here) and IRONKEEP's extruded 3D masonry (this is flat
  pixel steel, drawn in bands, never modelled).
- **Ours:** the ape, the damsel and the site are this shelf's own cast — the
  1981 cabinet is the feel bar, never a model sheet.

Williams-style tower climb (1981 lineage): five sloped girders plus the ape's
floor, ladders (four broken ones flicker as bait), barrels that roll down-hill
and randomly dive ladders, jump them for 100, reach her girder, pull her four
rivets and bank the bonus counter you beat. Fixed 224×256 world, integer-step
physics at 60 Hz.

## Layout (since #1637 batch 27)
- `sim.js` — the WHOLE rule set: `makeRun(seed)` builds the level, player,
  barrels and every die on one mulberry32 stream inside `gs` (#1473 seed-param;
  `?seed=N` replays the exact barrel pattern; `rnd(gs)` is step-identical to
  `seedRng`). `tickDonkeyKong(gs, input)` is what `update()` used to be;
  `stateHash(gs)` is the replay witness.
- `watchStep(gs)` — the WATCH route (Y key). Every tick it replays the game's
  own physics on cloned worlds (dice forked from the state, no `Math.random`)
  and ranks the route instinct plus held candidates. The arcade doctrine is
  code: the girder gap is ~32 px and the jump arc ~40 px, so a kangaroo COULD
  hop the whole tower — the original never did, so jump candidates only
  compete when a barrel is actually near (`barrelThreat`), and progress is
  height-monotone so climbing out always beats hanging on.
- `index.jsx` — shell only: canvas, sound (events stamped by the tick), the
  b24/b26 seat chrome (Y with blips, takeover, tap-to-start, never lingers),
  `__dkTest` DEV hooks and the `exposeGame` contract (`donkeykong`).
- `attract.js` — the shared attract copy cycle (#365 rule 6).

## Verify
```
npm run kongcheck            # rules + seat pins + alternating cabinet + 24-seed watch sweep
npm run kongcheck -- --mutant # 17 planted bugs, every one must turn it red
npm run kongcheck -- --mutant  # determinism + rule gates + rule mutants
npm run kongdrive              # real Chrome: keys, seat, finale crash, restart
npm run watchcheck -- --only donkeykong   # Y seats/steers/re-seats in Chrome
npm run contractcheck        # the exposeGame contract (in contractGames)
```
Ports: the browser checks read `DEV_PORT` (slot a 5173 / slot b 5178 / QA 5176).

## Honest gaps (vs the arcade original)
- **CLOSED (#11776 — the HELP! call is heard, not just seen).** The scout's one
  fix: `drawPauline` waves and prints HELP! on a 60-tick window (`tickN % 60 < 40`,
  stopped by the collapse and the capture scene) for the whole live run — and the
  call was silent: the barrels had a voice grammar (#3641), the finale its stings
  (#3598), the movie its calls (#9507), and the name of the game itself never made
  a sound in play. Now the window's onset stamps `ev.help` (pure `tickN` law — no
  new state, no `stateHash`/`cloneWorld` ripple) and the shell voices it with the
  intro's own two rising tones at play volume: the live call and the movie's call
  are one family. kongcheck §11776 pins the cadence (60/120/180/240 over four
  seconds of attract play), the suppression at every terminal door and the capture
  scene, and the voice's source. (Feel/audio.)
- **CLOSED (#9519 — the GAME OVER card answers itself).** The last
  life used to land on a frozen board and one red GAME OVER — a silent dead
  end, though any key or tap does restart. Now the card blinks PRESS ANY KEY
  TO START (the attract's own cue and capsule voice, `OVER_RETURN_TICKS`
  law) and, after 240 over-ticks (4 s at 60 fps), the cabinet loops itself
  back to the attract demo: `sim.js` books `gs.overTimer` at both terminal
  doors (death at 0 lives, capture at 0 lives), counts it down in the over
  branch and stamps `ev.attract` — re-stamped every tick past the beat so a
  batched-tick rig can't swallow the one-shot — the book rides `cloneWorld`
  (clones force it to 0: rollouts never see the terminal) and `stateHash`.
  The shell consumes `ev.attract` in `applyEvents` (the single sink both the
  rAF loop and the QA contract feed): fresh attract world, PRESS overlay and
  VirtualControls return, watching clears. A looped demo that dies to barrels
  simply loops again — the cabinet never stops breathing. (Readability/feel.)
- **CLOSED (#9676 — the cabinet alternates).** The arcade shipped player
  alternating — P1 and P2 trade turns on the death, both books on the score
  table; ours was single-player only. Now `2` on the attract (or the over
  card) opens the alternating game and `1` returns to solo (Defender #3533
  convention — a restart keeps the mode of the game you just left). P1's
  terminal death banks `book1` and hands the climb to seat 2: fresh lives,
  fresh fuse, fresh finale, and the deck rewound to the run's seed — both
  seats face the same barrel pattern, `?seed=N` replays both turns
  byte-equal. P2's terminal banks `book2`; the over card is the score table
  (both books + PLAYER 1/2 WINS / TIE GAME) over the #9519 PRESS cue and the
  attract loop. Per Jon's multiplayer law the CPU holds seat 2 by default —
  the WATCH autopilot (`watchStep`) drives it, byte-equal to the watcher on
  the same seed — and any climb key from a human joins (the #3630 law). The
  mode keys are keyboard-only: the pad never dispatches digits, so the phone
  path stays 1P with one touchpad. `stateHash` gains a
  `T<turn>|<book1>|<book2>|<p2cpu>` channel on 2P runs only — every solo
  witness stays byte-identical. (Mode.)
- **CLOSED (#9507 — the run now opens with the climb-in movie).** The arcade's
  stage one introduces itself: DK carries Pauline up the tower, she calls
  HELP! from her perch, he answers with the first roar — and only then do the
  barrels fly. The movie is shell-side (`drawIntro` in `index.jsx`, `INTRO_*`
  clocks): a 250-tick film — CLIMB 150 (foot girder to girder 5 on a 2-frame
  carry cadence, her riding his raised fists), SETTLE 20 (the hop to the top
  girder), HELP! 44 (the wave and the call, its own wave clock), ROAR 36 (the
  chest-beat answer) — with three edge-triggered audio cues (landing blip, two
  rising calls, the falling growl + noise) fired from the loop, after the
  starting keypress, so the autoplay law holds. The sim never ticks during the
  film: the loop consumes `introTicks` inside the accumulator, `draw()`
  swaps in an intact-tower frame with no HUD, and the tick-0 law keeps the
  contract, the WATCH seat and `__dkTest.seat` at a clean zero — stateHash,
  replays and the drive harness never see a movie tick. Any key or tap skips
  it and the skip press still lands on the board (the skip branch falls
  through to the key map, so a held arrow walks from the next tick). All art
  is the game's own sprite idiom at free positions — `drawDK`/`drawPauline`
  grew optional position/pose overrides; the run path is byte-identical.
  (Content/feel.)
- **CLOSED (#9384 — the cabinet's 7,000 pays a life):** Wikipedia
  carries exactly one scoring fact for the 1981 cabinet — a bonus life at
  7,000 points — and this README has carried it as an unmodelled gap since
  #3761. `BONUS_LIFE_SCORE` 7000 is now law in `sim.js`: the tick that takes
  the score across the bar books `gs.bonusLife`, pays one life, pops `1UP` at
  the runner (#3761's popup grammar) and rings a rising three-note call. Once
  per run — a fresh run clears the book, a board rebuild keeps it because the
  score lives — and dice-free, so every seeded barrel floor stays
  byte-identical; the book rides `cloneWorld` and `stateHash` like every other
  book. Above the bar the law never re-pays. `kongcheck` §bonus-life pins the
  pay path, the once-per-run book, the witness and the fresh-run clear
  (proved red by flipping `>=` to `>` — 2 red — restored); `kongdrive` pays it
  live in Chrome (3 -> 4 lives, one book, no re-pay) and carries it across the
  capture rebuild. The rest of the 1981 ledger stays unpriced, as #3761 says.
- **CLOSED by #3598, phantom-retired in #3618:** the arcade screen loops —
  there is no dedicated second stage to port. The rivet finale (#3598) IS the
  arcade structure (pull, crash, lap banks, board rebuilds); the table of a
  25 m second screen with 8 rivets and section-by-section drops was never
  sourceable in-repo, so it stays shipped history, not a spec. The prose
  below is kept for the record.
- **CLOSED by #3754 (walk-past 50):** the obstacle bonus now pays both halves
  of our pair — a barrel crossing Mario's column below his feet while grounded
  and alive pays 50, once per barrel (`passedBarrels` witness, rides the
  hash); the airborne crossing keeps its 100. #3761: each half now also POPS
  its `+50`/`+100` at the barrel (cyan 7px mono, rises and fades over 48
  ticks, deterministic — `gs.popups`, pinned by kongcheck §obstacle-bonus),
  so the bonus is readable on a muted phone.
- **CLOSED by #3796 (fire oil — the drum bites back):** the arcade's flame is
  now an enemy, not decor. Wikipedia §Gameplay carries the law: stage one is
  barrels *and oil drums*, "a life is lost when Mario touches Donkey Kong or any
  enemy object", objects die "with a hammer power-up", and "fireballs speed up"
  as the levels escalate. The drum lights a fireball 7 s into every live board,
  then one every 20 s (max two — the arcade's pair): it walks the tower UP every
  sound ladder it rolls over — broken baits and the barrel-only outside rung
  refused, the same geometry the route respects — kills on contact through
  `killPlayer` (so the death/capture/collapse freezes and the honest terminal
  cover it unchanged), smashes under a live swing for our house 100, and pays the
  same house obstacle bonus jumped/walk-past as a barrel (witness sets key on
  object identity, so a flame never double-dips a barrel's mark). Fairness laws:
  the light defers while the runner stands at the drum; the title demo never
  spawns an enemy (#3786's law); reaching the ape douses the tower (his last
  stand is not a crossfire) and the crash shakes the flames out with the barrels.
  Escalation is the sourced speed-up: `fireSpeed` = 0.9 + 0.1 per *banked* lap,
  capped 1.3. Determinism: every fireball movement is dice-free (fixed clock,
  fixed columns), so every seeded barrel floor is byte-identical — kongcheck §fire
  pins the streams equal. What stays unverifiable in-repo and therefore house law,
  not arcade claim: the spawn cadence, the up-climb patrol SHAPE (the ROM's
  wander/homing/hop arcs are not sourceable here) and the exact speed number —
  the kill, the smash and the escalation are the shipped, sourced laws.
- **CLOSED by #3622:** barrels meet ladders mid-air — see Corner pair below.
  (Was: a barrel meeting a ladder mid-air kept rolling; the edge-check could
  never set `falling=true` — gravity beats it to `vy>0` — so no airborne
  barrel state existed at all; fixed to `vy >= 0`.)
- **Item 1 CLOSED by #3657 (span body law):** two barrels sharing one span —
  the arcade's double-board — is now explicit law: `spanBoardY` lets a second
  barrel board an occupied span only by joining above the top rider, settling
  onto its head whenever bodies would overlap (equal descent speed then holds
  the offset — no clipping, ever); an arrival at/below that head is refused with its dice
  already spent, so the gap carries it toward the next rung. Measured on the
  natural stream (400 seeds): arrivals never coincide with an occupied span,
  so seeded floors are byte-identical — the law is enforceable insurance, and
  `kongcheck` §double board gates the unit law, a planted synthetic head-rest
  on R2, and a clip-free scan of the corner seeds. The arcade's *stacking*
  behaviour beyond head-rest (piling, queue slowdown) has no sourceable spec
  in-repo (atari.com/fandom 403; 2600 manual covers the same rule only), so
  it stays retired, not guessed.
- **CLOSED by #3657 item 2:** left-column parity — the arcade's corner fallers
  land on the girder below (its end overlaps the join). Measured trace
  (`scripts/trace-left-corner.mjs`): a barrel leaving girder 2's left end at
  cx≈14.4 drifts −1.2/tick through the slope-crowned ~31px drop and meets
  girder 1's line at cx≈−3.2 — our compressed joins were 3.2px too far in,
  and those barrels fell off the world instead of landing. The catch girders
  (1 and 3) now extend 4px past screen-left: corner fallers land on the
  clipped tip and the slope rolls them back into view, and girder 4's column
  is caught the same way (crossing cx≈−1.6). No extra left rung: a dive roll
  fires only where a barrel lands or crosses a span mid-air, so a girder-1
  survivor rolls right and meets the existing corner pair at the 1→0 gap —
  the same terminal column as every other right-corner faller. kongcheck
  §left-corner pins the measured crossing (cx≈−3.2 inside the 4px tip) and
  scans seeds for a barrel ever leaving the world through screen-left.
- **CLOSED by #3618:** broken ladders climbed part-way — see Half-rungs
  below. (Was: the original let Mario climb part-way some rounds; barrels and
  the player both refused them outright.)

- **CLOSED by #3786 (timer-zero capture law):** the score bonus is now the
  arcade's fuse (Wikipedia, Donkey Kong §Gameplay: points for "completing
  each stage according to a steadily decreasing bonus counter"; "a life is
  lost when … the bonus counter reaches zero"). `BONUS_START` 5000 lights
  with every fresh board, `BONUS_DROP` 100 steps off every real second
  (`BONUS_TICK` 60) while the board is live; the counter freezes with the
  death/win/capture/collapse animations and never runs in attract (the title
  demo must not gamble lives on it). Saving her banks what remains — the flat
  1000 lap fee is gone, `WIN_SCORE` deleted, the payout pops `+<counter>` at
  her perch — and zero fires the capture: `captured`/`captureTimer` 90 ticks
  of the ape lifting Pauline off her girder (her HELP cuts off mid-grab),
  then a life spent, board rebuilt with a fresh fuse, honest terminal at the
  last one. The counter rides `stateHash` and `cloneWorld`; the WATCH seat
  treats the grab as an honest wait, and the 24-seed sweep floors that the
  proven route beats the fuse every lap (lap ≈ 850 ticks of the 3000-tick
  run). Kongdrive proves it in Chrome: real-second countdown, live grab,
  life paid, fresh fuse. The arcade's exact step rate (the ROM ticks the
  counter faster than our once-a-second) is unverifiable in-repo; the LAWS
  — decreasing counter, bank the remainder, zero takes the life — are the
  spec, and all three ship.

## The capture scene (#3796 — the grab is a story now)

The #3786 grab used to slide Pauline in a
straight line from perch to ape, crossing the x=100 ladder's rung column
mid-flight with chest-beat luck for his arms. `captureScene(captureTimer)`
  (pure function, exported from sim.js, pinned by kongcheck §capture-scene)
  scripts the 90 ticks as REACH (arm extends, she's still perched, HELP still
  calling) → GRAB (dragged left along her girder — above every rung top, so the
  path is off the ladder geometry by construction) → CARRY (down at the girders'
  left end into the ape's hand, HELP cut off since reach). A heart pops between
  them at the grab and shatters into drifting halves as he carries her — §Plot:
  "a heart appears … Donkey Kong grabs her … the heart breaks". The arcade's own
  heart beat is the stage-clear one; ours rings on the counter-zero grab the
  counter law made canonical for this build.

## Hammer (#2018 — the attract promise kept)
Two mallets ride the right-hand ends of the ground floor and DK's girder
(`gs.hammers`, positions in `buildLevel`). Walking over one empty-handed and
grounded picks it up; carried, Space SWINGS instead of jumping (up / flat /
down, the original's sequence, `gs.swingSeq % 3`) and the ladders refuse you
(the original's trade). A live swing (12 ticks) deletes a barrel in its lane
for our house 100 — the kill box is untouched, the hammer extends reach,
never safety. Five swings and it shatters (`HAMMER_SWINGS`); death/lap reset
puts fresh mallets back on the girders. The WATCH route never walks within
reach of a mallet (route centre x ≤ ~185 vs pickup x ≈ 205): the seated
driver stays hands-free — kongcheck pins it (seat-hands-free rule), and the
24-seed floors are unchanged because the seat never touches the mechanic.
Durability is swings-not-ticks: the widely-cited arcade rule; the swing-only
limit also gives a player who grabs badly (by a ladder) an honest escape —
wail five times and jump/climb again.

## Half-rungs (#3618 — the broken ladders became the original's trap)
A broken ladder keeps its lower span. `buildLevel` gives every broken ladder a
`breakY` at `BREAK_FRACS` × span (level order — deterministic, the level still
carries no dice); sound ladders get `breakY === yTop`, so the climb rule is
uniform. Mount a broken ladder's foot with UP and you climb to the break line
and HANG: the last rung holds (`ev.hang`, one thud), the span above is gone,
drawn as snapped uprights and a missing rung-field. DOWN climbs back down and
steps you onto the girder. The top never delivers — bait stays bait.
Doctrine: the WATCH seat and attract demo never trust a broken rung. Only
input tagged `human` (the shell's key path) may mount one — rollout candidates
and greedy arrive untagged, so every seeded seat rollout, every replay hash
and the 24-seed floors ride byte-identical. Take the wheel while a runner
hangs on broken rungs and the sim steps him off onto the girder below —
the route never clings to what it cannot prove. `kongcheck` §half-rungs pins
all of it (geometry, hang, descend, seat refusal, seat step-off, per-ladder
break lines); the drive exercises it with real arrows.

## Barrel voices (#3641 — every barrel↔ladder event has a sound)
Pure-law sound grammar in `sim.js` (like centipede's `munchCue`): the sim
stamps descriptors on `ev.barrelVoices`, the shell plays them through
`audioController` — nothing else. `barrelBoardVoice(midAir)` ticks a board
(560 Hz rolled-on, 740 Hz caught mid-air at the corner); `barrelRollClick`
clicks every `BARREL_CLICK_EVERY` ticks while a barrel rides a span and
climbs inside `BARREL_CLICK_RANGE` px of the foot (the descent is never
silent); `barrelDangleVoice` is a lighter sweep + noise clatter for the
dangling-foot exit onto the gap. The stamps write nothing into `gs` — dice
and physics untouched, so every seeded floor is byte-identical. `kongcheck`
§barrel-voices gates the law (pitch order, phase grid, proximity climb) and
mirrors the stamps against real physics on the corner-pair seeds: every stamp
lands on the tick of its transition (boards on span entries, bright ticks only
mid-air, clatter on dangling exits), the corner floors' 3 dangling exits and
2 mid-air catches onto R2 ring, and every ride carries a click trail.

## Corner polish (#3651 — the corner pair reads and moves)
Two visual-only laws ride the corner pair, exported from `sim.js` so the gate
can pin them; physics, dice and `gs` are untouched (seeded floors remain
byte-identical — the rest of kongcheck's green is part of the proof).
**Brace:** the corner pair used to hang R2 off girder 1 on two 1.5px wires —
on a phone the ladder read as glued to air. `BRACE_WIDTH = 2` (as thick as
the ladder's own uprights) plus `BRACE_PLATE` / `BRACE_PAD`: a bolted gusset
under the girder at the anchor and a foot pad at the ladder head, with dark
rivet holes — the same bolted-steel idiom the girders and the #3598 rivets
already speak, so "this ladder belongs to that girder" is visible at a glance
at 390×844. **Ride:** a descending barrel is no longer the plain roll sprite.
`barrelRideFrame(tickN)` returns grip marks that swap rails on
`BARREL_CLICK_EVERY` — the same 4-tick grid as the descent clicks, so the
seen motion and the heard clatter are one grammar — with a ±0.5px sway across
the rungs and a hair of tilt. Rolling barrels keep their spin. Kongcheck
§corner-polish gates both laws and the shell wiring; the DEV probe gained
`rides` so a drive can wait for a descent (before/after shots at phone scale).

## Corner pair (#3622 — the arcade's end-of-girder ladders)
Two girder-end rungs stand at the RIGHT fall-gap corner, x=222 — where a
Node trace showed barrels leaving girder 3's end at cx≈210.5 land, after the
drop drift, on girder 2's tip (cx≈222-224). R1 (girder 2→1) has its foot
DANGLING into girder 1's end-gap (`dangles`); R2 (girder 1→ground) hangs
below it off girder 1's corner (`braceFrom`, a visual tie).

Physics: a barrel ROLLING onto a ladder mouth still takes it at
`BARREL_DIVE_CHANCE` as before; NEW — a barrel FALLING through a ladder's
span (feet within `[yTop−8, yBot]`, |cx−x|<5) rolls the SAME single dive
chance, spending `takenBits` so no barrel re-rolls or re-takes the same
ladder. Dice order shifts with every airborne meeting: seed floors move and
kongcheck re-derives them. A barrel rolling off R1's dangling foot becomes
airborne again and may catch R2 below it.

The old gap had TWO causes: the missing corner geometry (this PR), and a
silent physics bug — the edge check `!onPlat && vy===0` could never be true
because gravity is already past `vy>0` on the tick support is lost, so no
barrel in the shipped sim ever had `falling=true`. That is why #3618 traced
zero airborne crossings; fixed to `vy >= 0`.

Doctrine: R2's mouth hangs past girder 1's end with nothing to stand on, so
the runner and attract demo refuse it (marked `barrelOnly`); the outside rung
is purely the barrels' road down. R1 is a genuine corner shortcut the runner
may take. `kongcheck` §corner pair pins geometry, mid-air take, once-per-
barrel-per-ladder, dangling-foot retake and the runner refusal.

## Scoring honesty (#3761)

Every point value here (jump arc 100, walk-past 50, rivet 100) is OUR
house scoreboard law, pinned by kongcheck — NOT the arcade's ledger. The lap
pays the remaining bonus counter (#3786), not a flat fee. The
1981 §Scoring values could not be verified from sources this lane reaches:
Wikipedia (current + 2023 revisions) lists the scoring CATEGORIES with no
values; the DK fandom, the wiki.gg mirror, StrategyWiki and the operation-
manual PDF (no text layer this harness can read) all refused or failed —
full outputs on #3761. Community folklore prices hammer hits far above our
100, so until ROM-grade material is cited in-repo: do NOT re-price on
folklore, and never sell a number here as "the arcade's". The one scoring
fact Wikipedia does carry: bonus life at 7,000 — modelled since #9384 (the
Honest-gaps bullet above carries the law); the remainder of the ledger stays
unpriced.

## Two players alternating (#9676 — the cabinet's turn door)

The arcade (Williams 1981) shipped two players alternating on one cabinet;
this is the mode the scout (#9384) found missing. The rules live in `sim.js`
(`endTurn`), the shell only voices and tags them.

- **The doors.** Both terminal doors (crush and capture at 0 lives) call
  `endTurn(gs, ev)`. Solo takes the #9519 over door untouched. In 2P, P1's
  terminal banks `book1`, sets `turn = 2`, zeroes `score`, restores
  `START_LIVES`, clears `bonusLife` (the 7,000 pays once per player), resets
  `lap` (escalation is per player) and **rewinds `rngState` to the run seed —
  the fair deck**: both seats face the same barrel pattern, and `?seed=N`
  replays both turns byte-equal. P2's terminal banks `book2` and takes the
  over door; the shell's card is the score table (books + verdict) and the
  #9519 beat/loop still ends the game.
- **The CPU seat.** Jon's multiplayer law (AGENTS 2026-10-11): a CPU opponent
  is the default. On P2's turn `p2cpu` holds the wheel and the sim drives
  `watchStep` — the same proven route the WATCH seat uses (kongcheck pins the
  two byte-equal on one seed). A human at the keyboard joins with the first
  climb key (the #3630 law): the shell clears `p2cpu` and the key drives from
  that tick; the watcher yields the wheel the same way.
- **The mode keys.** `2` opens the alternating game, `1` returns to solo —
  on the attract and the over card only, `startRun(mode)` with `null` keeping
  the last mode (Defender #3533). Keyboard-only: VirtualControls never
  dispatches digits, so phones keep the 1P tap-to-start path and one
  touchpad. The attract teaches the key with one cycling line (rule #365).
- **The witness.** `stateHash` appends `T<turn>|<book1>|<book2>|<p2cpu>`
  only when `twoP` — a solo hash stays byte-identical, so every seeded floor
  and replay witness above keeps its green. `cloneWorld` carries the books:
  a rollout is the same world the seat plays in.
- **Driving it.** DEV: `__dkTest.start(true)` opens the cabinet, `kill()`
  sets up either door honestly (the sim decides turn or over), `probe()`
  reads `twoP/turn/book1/book2/p2cpu`. DebugKit carries the same two cheats
  plus the live state line. Visual leg on #9676: attract mode line, P1 tag,
  handoff flash (`P2 CLIMBS - CPU SEAT`), score-table card, phone 1P pad.
