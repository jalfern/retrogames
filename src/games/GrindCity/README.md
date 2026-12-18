# GRIND CITY — notes

One sun-baked concrete park, one board, one timer. Skate a clean line through
S-K-A-T-E, gap the trench, grinds and manuals included, before 2:00 drops.
Original IP (no licensed names, trademarks or levels); the genre is Tony Hawk,
the park and every trick name are ours.

## Layout of the code

| file | role |
|---|---|
| `park.js` | **the surface** — one analytic height field `parkHeight(x,z)` + normals, plus `RAILS`, `LETTERS`, `GAP`, `spawn()`, and the seed-derived lease tables (`leaseCallAt`, `leaseMoversAt`, `deckWordsAt`, `tourPathAt`, `recapPathAt`). The renderer builds its meshes from the same math the physics rides, so the board can never sink into or float over visible geometry. |
| `sim.js` | **pure rules** — `step(state, input)` advances one fixed tick; no DOM, no three.js, no randomness (a seeded run replays identically). Ground-following riding, ollie/grab/kickflip, manuals, rail auto-latch, rail grabs, coping stalls, combo scoring, bails, the S-K-A-T-E goals, run clock. |
| `planner.js` | **the bot** — rule-based autopilot that follows waypoint bearings, times ollies off ramps and rails, and collects the letters. It drives attract mode *and* proves the park is winnable (`grindcheck` refuses to merge if the bot can't score a win). |
| `search.js` | **the thinking bot (#3394)** — attract style v3. Route knowledge stays scripted (its `drive()` mirrors the planner's steering/pump/push/balance — slice 32 closed the mirror's last hole), but at every trick decision it rolls candidate press-schedules through the *real* `sim.step` and commits the best: PROVEN AIR means a gap pop only commits when the rollout actually clears the trench and a rail pop only when it latches. Rollouts run on a full clone (`cloneSim`) so the live board is never touched; planning is pure, so attract stays deterministic. Since slice 40 the schedule carries STEER bits with authority (`steerMerge` — the word's direction replaces waypoint steer for that tick, identically in proof and execution) and the manual decision holds ladder candidates: the thinker rides Manual360/540/720 when the rollout proves it. |
| `music.js` | **the bed (#3167)** — the original A-minor groove + the landing-pitch law, as pure data. The cabinet schedules it from its sim ticks, so pause stops it and the replay runs silent. |
| `art.js` | three.js scene — park mesh from `park.js`, sky + sun glare, rails, floating gold letters, the skater rig (`buildSkater`/`poseSkater`), particle sparks, and the city (#3941 slice 11: `buildCity`/`buildLife`/`stepLife`). |
| `ambience.js` | **the city (#3941 slice 11, #3964 finding 7)** — pure data + math for the backdrop: a skyline ring of dusk towers, plaza walkers on back-and-forth circuits, cars on a rounded-square ring road. Zero THREE, zero randomness; the sim never imports it. |
| `shop.js` | **the skate shop (#3941 slices 16–17, #7970 slice 218)** — the gem wallet, four gear slots (decks/helms/pads/skates), the strict `grindcity.shop.v3` codec with its v2→v3 and v1 migration doors, bank/buy/equip/sell-the-socks rules and the buy-back badge (the CROWN law: `buyback === owns('game')`; `allOwned` stays the WALL law). Pure; the cabinet owns the screens, `art.applyDeck`/`applyWear` own the paint. Since #8592 every GEAR row also carries its deck's `shape` (len/halfW/kick/kickAt/nose/tail/wheelR/truckX) and underside `graphic` key — pure catalog data; the board group in rider.js builds the silhouette from it. |
| `rider.js` | **the real skater and the board (#4315, #8592)** — the Kenney Mini Skate GLB body with poseSkater's wind-blended channels composed onto its bones, and **the deck group**: `buildBoardShape` is shape-aware — every GEAR row's silhouette (length, width, kick curl, tip profile round/square/point/blunt, wheel radius, bolt circle) builds its own board, so the shop ladder reads as twelve boards, not one board in twelve colours (#7715's read: size-on-screen plus shape). `thick`/`dished` stay board constants — the stance is poseSkater's frozen territory. The ground kiss is invariant per rung (`wheelY = −0.120 + wheelR`: fat cruiser wheels lift the axle, the deck height never moves). `syncBoardPaint` is the paint-watch: `applyDeck` (art.js) repaints `mats.deck`'s colour per equipped rung — that colour is the rig's only state channel — and the deck group reads it back at render time, swapping silhouette + underside brand together (buffers retire one fire late, never mid-render; the ghost's unmatched glass swaps nothing). The underside brands echo the shop rack's DECK_MARKS at 3D scale, all thin code-generated solids on `mats.art` so the shop paint tints them. |
| `keeper.js` | **the shop keeper (#3941 slice 18)** — the counter's lines: context greeting with pinned precedence, per-event reactions (buy/flip/top-rung/equip/sell/refuse with the true shortfall), the idle chatter pool. Pure (imports only `shop.js`); speech is session-only — the store codec never hears a word of it. |
| `coach.js` | **the coach (#3941 slice 11, #3964 finding 4)** — the pure first-run lesson: seven beats (pump → lip → grab → manual → grind → spot → push), surface-gated by visible state, demonstrated-once semantics, and the strict store codec. Slice 13 adds the attract demo: `pickDemo`/`demoDone`/`DEMO_MIN`/`DEMO_LABELS`; #4080 slices 14–15 grow the honest loop set (`LOOP_EXTRA`) and the tally to five words (the RAIL loop rides a real rail); slice 24 adds the SPOT loop and the sixth word; slice 30 names the push and grows the card to seven; slice 39 adds the ninth beat — the manual's held-steer ask, live-only like the plant; slice 43 adds the tenth: the revert, live-only too (#4291). Slice 45 the flip pair, slice 132 the rung climb, slice 153 the dare cash-out and slice 154 the bite follow — the roster stands at fifteen, the last five live-only. #8364 adds the moment-aware layer: `chipText` — the live chip names the button the way the pad face shows it (PUMP, GRAB, FLIP), never the letter a phone face doesn't carry — and `padVerbsFor`, the #8296 situation verbs the cabinet publishes on change (air rides GRAB + FLIP/DOUBLE, the rail GRIND, the landing grace MANUAL, the steep wall PLANT, the flat crawl PUSH); `HINTS.text` stays the card voice untouched, and every beat now closes the tick its own gate dies — the slice-39 doctrine across the whole roster. |
| `camrig.js` | **the camera as a solid body (#4316 slice 46)** — `camPose(st, o)` is the SOLE pose source (chase/action/replay offsets, the air pullback + landing tilt on the sim's own gravity, the tumble settle) and `makeCamRig().place()` collides the smoothed candidate with `parkHeight`: slide closer on the skater→ideal line, rise above the highest ground it crosses, eased lift (no snaps), final clamp = the law. `camBank(lean, mode)` is the L6 bank (#3941 slice 116) — the chase lens rolls into the carve off the sim's own `visCarve`. Pure Node+browser; `grindcamcheck` proves it. |
| `index.jsx` | cabinet — loop, input, HUD, sounds, cameras (chase · fisheye action · replay · attract preview tour — all resolved through `camrig.js`), run-replay recorder (`packIn` log) and the `exposeGame` contract + `__grindTest` drive hooks. |

Run: `npm run grindcheck` (Node, no browser — includes the input-log replay
determinism proof, the #3246 gem/secret/roof physics legs, the #3233 manual
identity legs, the #3381 saved/shared-run laws (codec round-trip through the
sim, total-junk decode, `beatsLine`, `validBank`), the #3394 thinking-bot
laws (clone purity, search determinism, proven air, searched-line wins five
seeds), the #3474 waiting-line laws (restore-then-continue hashes, double
restore, `validRun` junk table), the #3941 big-air laws (tier formula total,
lazy ollie never pays, pump pays, chain bank, short-flip forfeit, both bot
lines byte-identical to pre-feature scores), the #3941 revert laws (transition
band edges, trick gate, roll floor, bank-clock restart, flat negative, both bot
lines byte-identical at the amended pins), the #3941 switch-stance laws
(completion margin, roll floor, identical-physics economy pair raw vs ×1.25,
chip read=commit, straighten toggle, slow-roll negative, bail keeps the stance,
RUN_V 4 old-shape refusal, both bot lines byte-identical with zero flips), the
#3941 special-meter laws (cap 6, charge from commits only, revert double,
full-waits-fires-at-next-liftoff, ×2 economy pair, ×1.25→×2 stack order,
exact 3 s window, bail never refunds, RUN_V 5 refusal, both bot lines
byte-identical — the cap kept attract silent until slice 55 gave the meter
a third double-funder and the searched line learned to fire), the
#3941 challenge-routing laws (objective values 400/800/1200 + 1500 crown, the full tour rides, one
tour per run, bonuses RAW under switch, strictly sequential, free skate
silent, tour survives a bail, RUN_V 6 / v5 packs retire), the #3941 rival-ghost
laws (fallback rival recites the witness at its pinned score, deterministic bot
pads, re-sim identity — score/letters/all-five tick ride the record, truncated
logs pay fewer, the seven-case verdict table, sim-shape isolation at RUN_V 6,
cabinet gating: run-mode arm · simTick step · attract/replay excluded · resume
fast-forward), the #3941 career-stage laws (stage-0 byte-identity — clocks,
tour table and both bot pins are the pre-slice-7 game; clock per rung + junk
clamp, objectives sequential on live counters — banked progress survives bails,
bonuses RAW outside pay(), one tour per run, free skate silent on every rung,
the 600/1000/1400 stage-2 hard tour rides, objProgress read=commit, the
stages-store codec + RUN_V 7 / junk-stage refusal, cabinet pick/unlock wiring),
the #3941 teach-the-ask laws (nine-beat roster, gate truth-table — arm window,
hold-alive window, released/cap/junk silence, read = commit drives proving the
chip is up exactly while steer can commit or extend, the released ask shutting at
the commit tick, every-open-tick honesty, re-arm without burn, earned-quiet +
additive store codec, strict additivity against all eight older moments, the cap
mirroring MANUAL_SPIN_MAX, demo-refusal with the seven-word card byte-frozen,
presentation wires and byte-stable pins at RUN_V 11, cabinet earn-on-extend +
live closer), the #3941 grab-pricing laws (rung ladder — INDY 60 = the legacy
floor + unknown-name fallback, the landing event AND the toast carry the rung
price on all four rungs, the priced SPOT seal ×5 seeds, the lip family keeps its
own 70, economy-not-physics: RUN_V 11 + the searched line byte-stable), the
#3941 preview-flight laws (stops == the lease table byte-equal + seed-math
determinism, past-viewpoint grammar — every crane sits TOUR_BACK down the ride
line looking back at the trick — with never-grounded clearance on all three
leases, the DOOR pose holds while stop 1 shifts per lease, a 5–8 s clock
budget, and wiring+purity with both pins byte-identical; mutants
camsfront/cranedive/tourskip). The
mutant roster: `RULES` in `scripts/grindcheck.mjs` is the single source of
truth (184 rules, bare `--mutate` nightly); the founding names below drifted
long ago and are kept for history only — letters, gap, replay, bed, gems,
shade, grab, stall, tell, variety, nearmiss, bestline,
bankline, codec, beats, store, sharewire, sfxduck, clone, need, sched,
searchwire, restore, unpackclone, valid, runwire, runage, bankcap, ampl, revert,
stance, special, charge, chal, ghost, verdict, stage, tour, squash, ladder,
recapfold, recaptape, recapwire, poses, twist, tuck, mirror, strollers, lanes,
sunward, coach, lifewire, wind, step, snapout, teach, teachdone, teachloop,
teachgate, teachfloor, teachtally, teachgrind, teachmanual, teachdemo,
teachbeats, teachping, teachrail, railpop, railhold, teachspin, teacharm,
teachhold, teachcap, teachwire, teachearn, spintally, holdsteal, proofblind, ladderblind, burnblind, laddercut,
noladder, flatgrab, methodflat, toastnoprice).
Deep-drive the cabinet with
`DEV_PORT=5178 node scripts/lib/gcdrive.mjs` (also proves the REPLAY screen,
the skip and the action-cam cut-in, the #3374 near-miss replay + badge, the
attract best-line loop, and #3381: the store landing, a reload that still
re-rides the record marked ALL-TIME, a tie leaving history alone, the strict
beat earning the badge, `S` flashing the copy verdict, `?line=` riding a guest
line, a junk code booting clean, and #3394: attract riding the thinking bot
(`?style=3`, planning + committing live, scoring, never tumbling). The #3474
waiting line gets its own browser leg: `npm run grindlinedrive` — real skate,
reload, visible `LINE WAITS` chip, real `R` resumes the exact tick, zero page
errors. The #3941 slice 6 ghost has six legs too: cold-store run arms `THE PRO`,
the pink chip paints live DOM, the rival ticks and scores while you skate, the
same record re-lives identically run over run, the over-screen race card carries
a real verdict, and attract skates alone (no ghost, no stale card).

## Controls

| key / pad | action |
|---|---|
| ← → | steer |
| ↓ | crouch / pump (speed down slopes) |
| A (`Space`) | ollie · **hold in the air** = grab (MONGOL, MEND, STALEFISH…) · **press on landing** = manual · **↓+A at a coping lip** = STALL (#3289) · **A on a steep wall (≥0.7)** = WALL PLANT — the climb converts into pop (#3941) |
| B (`Shift`) | kickflip on the ground · flat spin in the air · **hold on a rail** = rail grab (FEEBLE/CROOKED, #3289) |
| steer + A | land the completed 180 rolling = **SWITCH** (+25% per trick until the next rolling 180, #3941) |
| (no button) | 6 paid commits fill the **SPECIAL meter** (Reverts and MEGA airs count 2, #3941 slice 55) — when it's full your next air fires 3 s of slow-motion with **×2 scoring** (#3941) |
| `?` | how-to-play overlay |
| `R` (attract, #3474) | resume the waiting line — the run you left mid-page |

Touch pad (phones): **A = OLLIE** (Space), **B = PUMP** (Shift) — verb labels from the registry `pad:` block (`src/config/games.js`), not letters.

Rails auto-latch when airborne nearby (nose or tail, travel-aware). Grinds
break off the end with a pop. Combo multiplier = distinct tricks + 1 (cap ×10);
bailing forfeits the unbanked chain — the same rule as the real games.

## The park (all in `park.js`)

Deck → **drop-in ramp** → flat run-up → **trench (the gap)** → **halfpipe**
(both walls rideable, coping air over the pipe) → **boardslide rail** over the
pool edge → final flat, with S‑K‑A‑T‑E floating along the line. Speed only
comes from heights, so the route is laid out downhill from the deck; letter T
sits on a plate just above the pipe crossing (the letters read the drain in
word order since #3941 slice 59 — see "Spell the drain" below).

## The second line, gems and the secret spot (#3246)

The park keeps secrets off the win line:

- **Roof deck (the second line)** — carry the trench landing into the south
  quarterpipe at speed (~8 m/s honest gate; `grindcheck` proves a pumped
  10.5 m/s line crests and a 6 m/s shuffle stalls) and ride a 2.5 m deck
  along the wall crest. The wall fades into the deck with complementary
  curves, so the crest holds a constant height — physics and mesh share
  `parkHeight`, no hump. A coping rail runs the edge; the east end is a
  long ramp back to the plaza. Drive INTO the shoulder under the coping
  (grade ≥ 0.30, speed ≥ 3.0) and press for the **roof-crest plant**
  (slice 52) — pop from ~2.2 m with 70 % of the drive kept, landing over
  the deck or latching the coping on the way down.
- **Gems** — 14 score-mode objects, **+100 each**: four along the roof (the
  second line's payday), six packed in the secret bowl, four at the far
  corners. Collecting all 14 pays a one-time **GEM RUN +1500**. The win law
  never needs one (`grindcheck` pins that the autopilot's win line takes
  zero).
- **Secret spot** — a hidden bowl east of the plaza at `SECRET`; entering it
  the first time says `OFF THE MAP!` and pays **+250**, once.

`stateOf` carries `gems/gemTotal/gemsAll/secret`; the HUD shows a green
`◆ GEMS n/14` line and the results screen reports the gem run. DebugKit
(F1) adds `roof` and `secret` teleports for QA.

## Scoring

Trick values in `sim.js` (`TRICKS`) scaled by hit count, then the chain
multiplier; grinding and manuals tick per tick. Landing a chain banks it about
0.6 s later (the blue flash). Letters are +500 each. **Win = all 5 letters +
the gap clean before the clock dies.** Target for the harness: ≥6000.

## The lip vocabulary (#3289): rail grabs and coping stalls

Grabs existed in the air; this is the vocabulary on the rails and lips — built
on the existing rail maths, no new physics surfaces:

- **Rail grabs** — hold B while latched: the rider reaches down and holds the
  board mid-slide. Named by travel: **FEEBLE** forward, **CROOKED** fakie (the
  genre's coping names, like the existing Boardslide/50-50). While held the
  grind trickle **doubles** (+12 vs +6 per 0.15 s) and the balance meter's
  drift is damped ×0.55 — grabbing is the honest reward for risk management.
  A **0.30 s hold** is required before release commits the trick (+70, unique
  in the chain so it grows the multiplier); mashing never pays, and a wash-out
  bail while holding commits nothing.
- **Coping stalls** — hold ↓ (crouch) and press A at a coping lip: the board
  locks tail-in on the rail line (`kind: 'coping'` rails, ≤0.9 m lateral,
  ≤0.75 m vertical — coping sits ~0.7 m above the decks, so the reach covers
  the pool lips, the deck edge and the roof). Speed goes to zero; the STALL
  trickles +8/0.15 s and balances on a **tighter meter** than a grind
  (|bal| > 1.15 slips out — and the lean is visible on the rig). A press pops
  back with a small hop, chain alive: held ≥0.30 s it commits
  `STALL +40 +80×seconds`; 4 s auto-pops. Away from a lip ↓+A is just an
  ollie — no dead combo.
- **Honesty** — `packIn` is still the same six bits, so the #3225 replay wire
  is untouched. The autopilot never presses B mid-grind and never ↓, so the
  attract line and the graded win line are provably unchanged
  (`grindcheck`'s honesty counter). `stateOf` grows additively
  (`railGrab/stall/stallT/stallBal`); `__grindTest.teleport` (DEV) lets the
  live drive reach a lip without burning ten seconds of skating.

## Big air (#3941 slice 1): momentum pays

The genre's oldest loop was missing a payday: speed. **Big air** closes it. A
launch's *amplitude* is its apex height above its own launch point (`launchY`
is stamped at every liftoff — ollie, drop-away crest, stall pop, grind pop —
and `airTop` tracks the peak). A clean landing converts amplitude to score:

- **BIG AIR** at ≥1.30 m above launch: `150 + 220 × (rise − 1.30)` pts.
  A cruise-floor ollie rises ~0.9 m and pays nothing; a pumped ollie at
  ~8 m/s clears the gate and ~10 m/s banks ~170+.
- **MEGA AIR** at ≥1.90 m: same ramp, louder voice. In this park that's
  crest launches off the roof deck (the second line) — the fast road pays
  the biggest checks.
- The payout enters the chain as its own trick (Big and Mega Air are
  distinct uniques), so it grows the multiplier exactly like a grab or a
  manual. Bails forfeit it with everything else; a flip landed short never
  pays.
- Honesty: `grindcheck` pins that BOTH autopilot lines — witness and
  searched — score exactly what they scored before this feature existed
  (18910 / 20702) with zero paid airs. The threshold sits deliberately
  above what the bots' own launch points produce, so attract is untouched
  and the human pump line owns the payday. `stateOf` carries live
  `airRise`/`airBig` and the last paid `lastAir` — and the pay uses the
  same 2-decimal rise the HUD shows (#3233 chip law: read = commit).
- Cabinet: a paid air cuts the fisheye action cam and gets its own rising
  chirp (`bigair`) / three-note fanfare (`megair`).

`RUN_V` is 3: the amplitude fields joined the sim, so waiting lines saved by
the old shape retire instead of resuming a foreign engine.

## Revert grammar (#3941 slice 2): the line keeps flowing

The genre's connective verb: land a trick **on a transition while rolling** and
the landing itself pays, chain alive — rails→ramp→air instead of banking out
the moment the board touches. No new inputs; the landing is the input.

- **The law** (`land()` in `sim.js`): a clean landing where the air carried a
  trick element (a grab, flip, spin, or a paid big air), the *directional*
  slope under the board at touchdown ∈ [`TRANS_MIN` 0.30, `TRANS_MAX` 1.60],
  and speed ≥ `REVERT_SPEED` 4 m/s, commits **REVERT +100** as its own unique.
  The band is the park's honest geometry: plaza flat (0) never qualifies, and
  neither do the side-blend cliffs (3+) — those are height-field artefacts,
  not walls a human carves. `isTransition(slope)` is the exported law.
- **Flow** — a revert resets `chainClean`, the 0.6 s bank clock: measured, an
  aged chain banks +36 ticks after the revert landing versus +3 after the same
  landing on flat. Thirty spare ticks ≈ the reach of the next feature.
- **Honesty amendment (pin move, this PR):** the grammar is natural enough
  that BOTH autopilots demonstrate it — each lands exactly one tricked air on
  the pipe wall mid-line. Pins moved 18910 → **19280** (witness) and
  20702 → **21940** (searched; its candidate values grew when revert joined
  the economy). Same wins, zero bails, one revert each; byte-identical from
  here — moving `REVERT_SPEED`/the band reddens the pins deliberately.
- `RUN_V` **stays 3** — the revert adds no persistent sim field (the tell is
  the `REVERT +100` banner via `msg`, the `revert` event, and the cabinet's
  flick voice + 0.9 s fisheye cut), so waiting lines from slice 1 resume
  unchanged. `grindcheck` pins the schema holds.

## Switch stance (#3941 slice 3): ride fakie, get paid

The depth layer without new buttons: land a **completed 180 while rolling** and
the board flips fakie — SWITCH stance — and every trick commit pays +25% until
another rolling 180 straightens it. Steer + A is the input; the stance is the
reward for steering it around.

- **The law** (`land()` in `sim.js`): a clean landing whose air carried a
  *completed* 180 — |spin| = 180 and |rot| ≥ `SWITCH_MIN_ROT` 145°, the bail
  law's own 35° margin — at touchdown roll ≥ `SWITCH_SPEED` 3.5 m/s, **toggles
  the stance**: regular→switch says `SWITCH! TRICKS +25%` (event `switch`),
  switch→regular says `STRAIGHTENED` (event `straighten`). Because the
  completion margin *is* the bail margin, an unfinished spin is already a bail:
  "almost switch" cannot exist. A rail latch never passes through `land()` —
  latching is not landing.
- **The economy** lives in ONE place: `addTrick` multiplies by `SWITCH_BONUS`
  1.25 (rounded) while the stance holds, and every caller prints what
  `addTrick` returned — banners and the manual chip read the exact paid value
  (read = commit, #3233). The chain multiplier stacks on top. Trickle (grind
  sparks, stall holds) and letters/gems/goals stay raw — the bonus is on trick
  commits, not timers or pickups.
- **Ordering**: the toggle lands AFTER its own landing's payouts — the Spin/air
  that turned the board pays raw; +25% starts with the next trick. The stance
  survives banks, grinds, manuals, stalls and bails — a bail forfeits the
  line, not the stance. Only a straightening 180 ends it.
- **Honesty**: measured across seeds 3/5/7/11/42, BOTH autopilot lines still
  score exactly their pre-slice pins — 19280 (witness) / 21940 (searched) —
  with **zero** stance flips: the bots' steered pops never complete a 180 at
  speed, so attract is provably untouched and NO pin moves. Unlike revert,
  this verb is the human pump line's alone until a bot learns to throw it.
  `grindcheck` pins the silence.
- **Schema**: `sw` joins the sim state → `RUN_V` rides **4**; v3 waiting lines
  retire instead of resuming a stance-blind engine. `stateOf` carries
  `stance: 'regular' | 'switch'` — the chip can't lie because it reads the
  same flag the economy pays by.
- **Cabinet**: the ONE tell is a green pulsing `SWITCH +25%` chip (right
  column, phone-safe) driven every frame by `stance`; entry gets a rising
  chirp, exit a falling one.

## Special meter (#3941 slice 4): one big line earns a spell

THPS4's payoff loop, ours: tricks fill a meter, and when it's full the next
air buys you a window of doubled score — the moment a line becomes the run's
headline. Inputs unchanged (the meter is earned and auto-spent); #3963 asked
how it should fire and the recorded default — auto at the start of the next
air — is what shipped; Jon's word, whenever it lands, wins. #7950 retired
the spell's slow-motion: the window pays ×2 money, never ×½ time (the
world-rate law below).

- **The law** (`sim.js`): every paid trick commit deposits +1 charge, a
  **Revert deposits 2** (the flow verb funds the flow spell); the meter caps
  at `SPECIAL_MAX` 6. Crossing the cap says `SPECIAL READY` once — on the
  ground, waiting. `lift()`, the one choke every liftoff shares (ollie,
  stall pop, both grind exits, drop-away crests), spends a full meter:
  charge → 0, `SPECIAL! SCORE ×2`, event `special`, and a
  `SPECIAL_T` 3.0 s window. Charges never come from timers or pickups —
  grind trickle, letters and gems stay raw (slice 3's economy law).
- **The economy** lives at the same single `pay()` site as SWITCH: raw →
  ×1.25 (rounded) → **×2** → chain multiplier on top. Callers print what
  `addTrick` returned, so banners and the manual chip read the doubled truth
  (read = commit, #3233). The window is exact: a commit lands ×2 while
  `specialT > 0` and raw the tick after — `grindcheck` pins first-tricks-
  ×2/late-manual-raw on one line. Bailing forfeits the line but the spell
  keeps burning: the clock never refunds (THPS4's signature 5).
- **Honesty**: measured across seeds, both autopilots earn only 4 (witness)
  and 5 (searched) charges across a WHOLE win line — cap 6 keeps attract
  provably silent. Pins HOLD at 19280/21940 with the counters now also
  proving zero specials; the spell is the human pump line's own. The cap is
  reachable in one strong segment (~gap-grab-spin-air, Manual, rail + Feeble,
  or two Reverts' worth of flow), so a run can hold two or three spells.
- **The world-rate law (#7950)**: while `specialT > 0` the frame loop used
  to feed the fixed-timestep accumulator at half rate — "the player just
  lives inside the trick twice as long." Jon played it: the spell fired
  every ~13 s at post-momentum commit rates and each burn ran ~6 s of real
  time at ~0.45× tempo ("the game slows down intermittently … drops to
  1/2–1/4 speed … almost every token") — a third of an active run in slow
  motion while the render stayed at 60 fps. `slow84` is now the constant
  **1**: nothing in the game shapes world time. Sim ticks, the pad log,
  waiting lines and share codes were already byte-identical under the old
  law, so determinism is untouched either way; the run clock counts world
  ticks exactly as before. The spell's identity is all money and voice —
  `pay()`'s ×2, the gold chip countdown, the warm tint, the fanfare.
  Proof: `npm run grindratecheck` lights a spell through three 1-second
  windows and fails if the world runs under 90 % of real time (the old
  slow-mo reads ~0.5 in every window — proven red against the restored
  slice-4 expression); grindcheck pins the constant and the dead forms,
  and `--mutate slowsrc` re-injects the old law to prove the pin bites.
- **Schema**: `charge/specialT/specialCount` join the sim state → `RUN_V`
  rides **5**; v4 waiting lines retire instead of resuming a meter-blind
  engine. `packIn` is untouched — no new bits, the replay wire unchanged.
- **Cabinet**: the ONE tell is the right-column chip — cyan
  `■▯▯▯▯▯` segments while charging, green `SPECIAL READY` pulse at full,
  gold `SPECIAL ×2` countdown while the spell burns; a warm radial tint
  pulses over the screen for the spell; the spend gets a rising fanfare
  over a descending whoosh, the refill ping and the expiry chirp their own
  short voices.

## Challenge routing (#3941 slice 5): the park tour

The park now has a *route with stakes*: a per-run chain of three objectives
that walks the whole plaza and asks for a different skill each — THPS's goal
mode, in our grammar. The tour pays raw money and proves the four verbs
compound into a line.

- **The three objectives** (`sim.js`, `CHALLENGES`): **1) BIG AIR OVER THE
  GAP** — land a *paid* air (≥1.30 m, slice 1) on a landing that clears the
  trench clean: speed off the run-up, one pop that does both jobs. **+400**.
  **2) TWIN FLOW · 2 REVERTS** — the pipe asks twice: two clean Reverts
  (slice 2) in one run. Flow is a habit, not a fluke. **+800**. **3) MEGA
  FROM THE ROOF** — a ≥1.90 m air; in this park the roof-deck crest (the
  second line) is the only honest launch that high. **+1200**. Clearing all
  three crowns the run: **CHALLENGE COMPLETE +1500**.
- **The law** (`chalMet`): **sequential** — only the ACTIVE objective closes
  (reverts + a mega with objective 1 open close nothing), bonuses are **raw**
  score outside `pay()` (slice 3's economy law: the stance and the spell scale
  tricks, never pickups — `grindcheck` pins the tour identical under switch
  while the Reverts pay ×1.25), and the crown fires **exactly once**
  (`chal` passes through the length on its way up). Run mode only, like the
  SKATE goals. Progress **survives a bail** like the stance: the line dies,
  the tour does not.
- **Honesty**: the gates sit above what the autopilots produce — both bots
  throw zero paid airs, exactly ONE revert and zero mega, so attract is
  provably untouched: pins HOLD at 19280/21940 with a zero-challenge counter
  now proving it. The tour is the human's own park tour.
- **Schema**: `chal` (next objective index, 3 = crowned) + `revCount` join the
  sim state → `RUN_V` rides **6**; v5 waiting lines retire instead of
  resuming an objective-blind engine.
- **Cabinet**: the ONE tell is a top-right chip — `GOAL 1/3 · GAP BIG AIR`
  while objective 1 is open, `GOAL 2/3 · TWIN REVERTS 1/2` mirroring
  `revCount`, gold `CHALLENGE ✓ 3/3` after the crown. Each close rings a
  bright two-note; the crown gets the four-note fanfare. The results screen
  carries the tour line (`CHALLENGE 2/3 · …` / `✔ CHALLENGE COMPLETE`).

## Rival ghost (#3941 slice 6): the park races its own record

Every run is a race. A translucent cyan rival re-lives the *target line* beside
you for the whole run — not an AI making decisions, but the recorded line itself
re-simulated (the #3225 replay grammar run live): the stored all-time record, or
this visit's best line, or — for a cold plaza — the witness bot's recited line at
a fixed seed, so every fresh visitor is haunted by the very same pro that
`grindcheck` grades.

- **The law** (`ghost.js`): the rival's facts come from the ghost sim's own
  re-simulated state — score, letters, and the exact tick it closed S-K-A-T-E
  (`allTick`). `raceVerdict` is total and never flatters the player:
  **OUTRAN AND OUTSCORING** (both), **OUTPACED THE RIVAL** (score), **FASTER TO
  S-K-A-T-E** (letters strictly earlier — a rival that never finished loses the
  speed leg outright), **DEAD HEAT — TIE**, **RIVAL AHEAD**. The over card
  reports the verdict plus the rival's numbers *as of the tick your run ended*.
- **Proximity pressure**: within 7 m the chip pulses pink `RIVAL {score} ·
  {n}/5 · CLOSE` and a two-note ping lands once (throttled 1.5 s) — the rival
  on your tail is a sound you learn to fear. When the rival's own line finishes,
  the ghost steps aside and the chip freezes: `RIVAL ✓ {score}`.
- **Isolation**: the ghost is a *second sim instance* the cabinet steps inside
  `simTick` (gated to run mode, live play — never attract, never replay). The
  player sim gains no field, so `RUN_V` stays **6** (until slice 7's stage
  fields ride it to 7), waiting lines, share codes
  and `packIn` are untouched, and both bot pins hold byte-identical. Resumed
  runs fast-forward the chase to the resume tick, so pace stays honest.
  Res facts are observed *before* `checkEnd`, so the end tick itself counts
  (found by the live drive).
- **Honesty**: the fallback rival recites exactly the graded witness line —
  `grindcheck` pins `makeBotLine()` to score 19280 / won / all letters, and
  re-sim identity laws prove the ghost races what the record rode (a truncated
  log pays fewer; the facts read the pads, not a script).

## Career stages (#3941 slice 7): the shelf gets a ladder

Three rungs, one plaza. The genre's backbone is a pro-mode lap through numbered
levels — here each level re-times the clock and re-aims the tour at the OTHER
verbs the earlier slices built, while `park.js` stays one untouched height
field. The stage layer is rules, not terrain (`levels.js`: STAGES,
OBJ_TARGETS, STAGE_BONUS, clampStage).

- **The ladder**: `DOWNTOWN PLAZA` (2:00 — GAP BIG AIR / TWIN REVERTS /
  ROOF MEGA, 400/800/1200) → `SUNSET BASIN` (1:50 — SECRET SPOT / CAST SPELL /
  RAIL GRAB, 500/700/900) → `MIDNIGHT MEGA` (1:40 — SWITCH ×2 / STALL ×2 /
  MEGA ×2, 600/1000/1400). Every tour crowns +1500.
- **Stage 0 IS the old game**: `makeGame(seed, mode)` defaults to rung 0, so
  the slice-5 tour table rides `STAGES[0].objs` (the same array object), the
  120 s clock, both autopilot pins and every slice-1..6 law keep their exact
  numbers — grindcheck pins stage-0 identity so a future edit can't drift it.
- **Sequential, no traps**: objectives close in order, but every gate reads a
  LIVE COUNTER (`objCount`: railGrabCnt, stallCnt, megaCnt, swTrickCnt,
  specialCount, secretFound…) — progress banked while an objective is still
  locked is never lost, and survives bails like the stance does. Only the two
  landing-context gates (`gapAir`, `roofMega`) ride the tick's ctx, exactly as
  slice 5 pinned. Bonuses pay RAW outside `pay()` — switch ×1.25 and spell ×2
  scale the tricks around the tour, never the tour money.
- **The crown unlocks**: closing the third objective stamps
  `stage:<n>:clear`; the cabinet scans tickEvents, persists
  `{v:1, unlocked:<n+1>}` in `grindcity.stages.v1` and the attract lobby gains
  an ↑/↓ stage picker (`RUN 01 → 03`, locked rungs show the crown ask). The
  HUD gains a stage chip; the objective chip's tail is generic `have/need` so
  ×2 objectives read honestly.
- **Schema**: `stage/stageClear/railGrabCnt/megaCnt/stallCnt/swTrickCnt` join
  the sim → `RUN_V` rides **7**; v6 waiting lines retire rather than resume a
  stage-blind engine; `validRun` refuses a junk `sim.stage`, `validBank`
  accepts an optional honest `stage` (old banks stay valid at rung 0). The
  ghost races its record ON ITS OWN RUNG — a stage-2 record haunts stage 2.
- **Harness**: 20+ career laws (levels table, stage-0 identity, clocks/clamp,
  no-trap sequential walks on both new rungs, raw economy, one-tour-per-run,
  free-skate law, chip honesty, store codec, cabinet wiring) plus two mutants —
  `stage` (forces rung 0) and `tour` (zeroes the objective counters each
  tick) — both die red. Both bot lines stay byte-identical because the bots
  ride stage 0 by default: the witness pin 19280 and searched pin 21940 hold
  untouched at RUN_V 7.

## Squash & ladder (#3941 slice 8): the eye lands, the ear climbs (#3964 findings 1–2)

The QA roll-up #3964 found the two places where the presentation trailed the
sim: hard landings sold by ear and camera but not by eye, and a chain of five
tricks sounding identical to a chain of one.

- **Landing squash + dust** — `landSquash(v)` (music.js, the visual twin of
  `landThud`): impact |vy| ≥ 1.5 stamps a crouch depth (capped 0.30) that the
  cabinet decays back to cruise over ~300 ms of world time. `poseSkater` adds
  it to the cruise crouch (legs compress, arms push wide) while `dust()`
  (art.js, fourth particle pool) kicks grey concrete puffs off the deck behind
  the board, cloud size scaled with impact. Gentle rolls (< 1.5) squash
  nothing — cruising stays clean.
- **Chain pitch ladder** — `chainLadder(n)` (music.js): the generic trick
  two-tone walks one semitone per extra chain trick, capped at +5 (flat past
  the cap, never shrill; manuals ride the same multiplier). n = 1 is
  byte-identical to the pre-slice 760/980 voice — the first trick of every
  line sounds exactly as before.
- **Presentation layer by law**: squash lives in a cabinet-side timer, never in
  the sim — no `stateOf` field, no RUN_V bump, no waiting-line retirement; the
  save schema and both bot pins are untouched by construction. The exposed
  state carries `squash` (rounded) so the browser drive can see the stamp.
- **Harness**: 6 laws (squash monotonic/cap/deadzone/junk-total, ladder
  first-trick identity/climb/cap-flat/junk-total) + 2 wiring laws (the rig
  wears it, every trick voice rides it) and two mutants — `squash` (neuters
  the stamp) and `ladder` (pins the voice at base) — both die red.

## The recap card (#3941 slice 9): the run plays back its tape (#3964 findings 3+5)

- **THE TAPE** on the over screen — banked lines, biggest air and best combo,
  folded from the very event words the sim emits (`trick:NAME:PTS`, `bank:PTS`,
  `bigair`/`megair` + the `lastAir` stamp). THPS-era scoreboards let you relive
  the line; before this slice the run ended cold.
- **recap.js is a pure fold, zero imports** — the sim never mentions it, so the
  save schema, RUN_V and both bot pins are frozen by construction (the slice 8
  precedent). Zero deps also means grindcheck can mutate it via a data-URL
  re-import for pure mutants (`recapfold`, `recaptape`, `flyfold`).
- **The ride record (#3941 slice 75)** — `recap.ridden`: the sim's `letter:k`
  events ARE the bank order (the first-bank gate fires each letter exactly
  once), so folding them gives a truthful ride sequence with no clock, no
  position, no trust. `park.recapPathAt(seed, ridden)` turns it into the
  recap flight — the slice-72 crane filtered to the stops you actually banked,
  each viewpoint re-stood on the approach from the PREVIOUS RIDDEN stop
  (DROPIN_CREST for the first). The cabinet tops the fold up after a
  reload-resume from `Object.keys(sim.letters)` (JS preserves string-key
  insertion, and pack/restore carry it) so banks the fold missed still fly.
- **Honesty law (the `lastAir` sibling)**: only BANKED points are the run's.
  An unbaked chain is not a line — the bail ate it, and the card says NO LINES
  BANKED. Biggest air names a feat (tier + rise), never unbanked points. The
  best-line total includes the chain multiplier, so it may exceed the sum of its
  chips — same as an arcade scoreboard.
- **Fresh-words drain (the bug this slice caught)**: `tickEvents` lives from the
  sim tick until the rAF frame clears it, so folding the shared buffer
  re-folds earlier ticks whenever one frame carries more than one simTick (hook
  drives, sub-60 fps boxes) — the card over-promised 1.3M on a 250-point run.
  The fold eats the tick's own `sim.events.splice` instead; a text law pins it.
- **De-crowd (#3964 finding 5)**: the three goals share one line at 1280×720
  (`✔ SCORE 1200 ✗ S-K-A-T-E ✗ GAP OF THE DAY`) and the block tightens, so the
  tape card fits with the prompt clear of the pad zone. Rival-line text that
  rendered as literal backslash-u escapes (raw \u sequences sit in JSX text,
  which has no escape grammar — only template literals do) now uses real dots.
- **Harness**: 11 laws (solitude, empty-run blanks, bank-commits-line, grammar,
  bail-eats-the-tape, biggest-air rise/tiebreak/junk-total, caps-vs-exact
  totals, overflow chips + junk events, merge-chips, drain-fresh, de-crowd)
  + 2 wiring laws; mutants `recapfold` (bank never commits), `recaptape`
  (overflow never truncates), `recapwire` (fold unbound) — all die red.

## Pose library (#3941 slice 10): every trick wears its own silhouette (#3964 finding 6)

- **Four grips, four looks.** The sim throws Indy / Nosegrab / Method / Melon in the
  air; before this slice all four reached with one arm at one fixed tilt — a grab was
  a name on the HUD, not something you could see. `art.js` now carries `GRAB_POSES`,
  a keyed library of deck attitude (`tilt`/`roll`), which hand reaches (`hand`),
  arm pitch (`swing`), torso arch (`lean`) and knee lift (`tuck`). The classics made
  each grab readable at a glance; now the rig does too.
- **Spin look-over.** While `rot` races toward `spin`, the shoulders wind (`torso.
  rotation.y`) and the head + cap turn into the rotation (`twist` = rot/spin, capped
  at completion, signed by spin direction). A 360 now visibly winds up and finishes.
- **Flip tuck.** A flip pulls the knees up (`tuck`) and hugs the arms (`armOut −0.32`,
  pitch −0.55) while the board turns under — the classic watch-it-come-around pose.
  The deck still rides `flipRot` exactly (no pin touch).
- **Switch mirror.** `s.sw` flips which hand reaches (`lead = s.sw ? 1 : 0`), so a
  switch Method reaches with the other arm — stance is legible from the pose alone.
- **Presentation by construction** (slice 8/9 precedent): `sim.js` never mentions
  `GRAB_POSES` (solitude law), the cabinet and ghost still drive `poseSkater(rig,
  actor, clock, visSquash)` (wiring law), so the save schema, RUN_V and both pins
  (19280 witness / 21940 searched) are frozen. Per-frame resets (`rotation.x`, arm
  y/x, torso, head, brim) keep trick poses from leaking into the next cruise frame.
- **Harness**: 9 laws over a fake rig (teeth exist, grip coverage, grabs read apart,
  spin look-over, flip tuck, switch mirror, pose hygiene, grounded vocabulary,
  presentation-by-construction); the fake rig sees every transform `poseSkater`
  writes. `art.js` imports THREE + park.js, so pure mutants re-evaluate real art
  code via a data-URL re-import that stubs THREE (`poseSkater` uses neither it nor
  park.js): `poses` (library collapses to one pose), `twist` (look-over zeroed),
  `tuck` (knee lift zeroed), `mirror` (switch ignored) — all die red.

## Pose wind-in (#3941 slice 12): tricks ease in like the classics, they don't pop

Slice 10 gave every trick its own silhouette, but the switch still snapped: cruise
pose one frame, full Indy the next. The classics eased the body into every grab —
the hand travels, the nose lifts, the knees drive up. Now it does too.

- **Ease, not switch.** `poseSkater` computes the slice-10 style channels
  (deck tilt/roll, crouch+tuck, torso lean, per-arm pitch/spread/reach/hand height)
  into a target vector, then renders the blend of where the eye last was and where
  the pose wants to be. `POSE_WIND` 0.14 s, smoothstep; at 60 fps the grab bites
  over ~8 frames.
- **Cache on the rig.** The blend state lives in `rig.pw`: a fresh rig renders the
  full pose (every slice-10 law, replay rig and ghost stays exact), the cabinet's
  real clock advances the ease, and clock-less calls (harness drives, contract
  steps) settle in two steps.
- **Exits snap.** Cruise keys — grounded and airborne — render bit-exact: the
  landing squash owns the touchdown, nothing from the trick smears onto the ground,
  and slice-10's hygiene law keeps its exactness. The ease is entry-only by design.
- **Physics never eases.** `deckFlip` (the board's actual flip rotation) and the
  spin look-over progress ride the sim to the last bit even mid-wind — grindcheck
  proves the first flip frame turns exact while the body catches up.
- **Harness.** `scripts/grindcheck.mjs` slice-12 laws: mid-blend reads strictly
  between cruise and full pose on all four channels, the ease completes bit-exact
  (no permanent lag), clock-less settle, exit snap, flip exactness, and a
  by-construction grep (the sim never hears about wind-in — pins/schema/RUN_V
  frozen). Mutants `wind` (ease→1 = pop), `step` (clock-less advance removed) and
  `snapout` (exit smears) all die: sweep 56/56.
- **Known limit:** on a machine slow enough that a rendered frame covers a whole
  wind window (≫250 ms), the ease collapses toward the old snap. That is the
  fixed-timestep floor (AGENTS gotcha), felt by the harness's software Chrome,
  never by a phone. — *#4080 item 6:* the capture side of this limit is closed
  by the DEV `?windx` knob + `grindposedrive` (see slice 16).

## #4327 (part 1): an in-page pop arm — the mutant becomes a knob

#4281/#4313/#4335 made `grindposedrive` CI-grade but proved its anchor-between
pop-catcher is grid-luck at 4–8 fps (real midMin 0.3–1.4 vs pop 0–1.8 — no
threshold in that domain separates). Part 1 ships the sensor's missing half:

- **`setPosePop(v)` / `posePop()` (art.js):** the shipped `wind` mutant
  (`ease→1`) as a runtime, presentation-only knob — `POP ? 1 : <smoothstep>`
  gates the very same curve text grindcheck mutates, and the substring stays
  verbatim so MUT=wind still bites. Truthy-only (`true`/`'true'`), default
  off; wired via `?windpop=1` and `__grindTest.windpop()` (getter/setter),
  behind `import.meta.env.DEV` like `windx`. Solitude law extended: sim.js
  never hears `setPosePop|posePop`. New mutant `windpopdead` (setter deafens
  itself) dies at the knob law, which also proves the arm really snaps
  (first grab frame = full pose) and really restores (strictly-between again).
- **The A/B drive leg (grindposedrive, `POSEAB=1` / `--ab`):** after the
  attract subject (kept verbatim), a real Space starts a `?seed=7` run; the DEV
  drive ollies onto the plaza rail at a fixed schedule (teleport x=−11 @5 m/s,
  Space at x≥−10.6, Feeble 40 ticks after — identical both arms) ten eased
  latches, arms the pop knob, six pop latches. Determinism makes the SCENE
  common-mode; what survives the arm subtraction is the pose — and the pose
  lives on the WALL clock (art.js advances the ease by real `dtw`), so stage 2
  (#4327) anchors traces at the drive-COMMANDED Feeble press stamped in
  wall-ms (`window.__kb`, recorded on every sample as `wa`) instead of the
  grab-label tick: label visibility jitters ±1–2 rAF frames and smeared the
  ~10-unit scene level-change across the press (the diagnostic runs' −3…−8
  pre-bins), and tick-width windows are not box-comparable — the ease spans
  ≈560 ms of wall on EVERY box but ~34 ticks on a 60-tick/s dev box vs ~12 on
  CI's software GL. Windows in wall-ms are physical: bins −4…−1 = approach
  (both arms idle — residue there means the cancellation broke, honestly red),
  bins 1…8 = inside the 560 ms ease (the ease arm renders the morph while the
  pop arm sits on the settled pose), bins 10…12 = settled (arms converge).
  Every run dumps the per-channel traces (`poseABc`) and statistics
  (`poseAB2`) for all five channels (L/S/R/Rt/M).
- **The binding clause (`grindposedriveab`, nightly):** channel L (mean
  brightness of the wide crop) is the pose channel — the wind-in morph renders
  measurably darker than the settled grab pose. Discrimination:
  `bulge ≥ max(0.35·shift, 4·jitter)` inside the eased window and
  `|zero| ≤ max(0.15·shift, 4·jitter)` at settle, medians over ≥6 eased +
  ≥4 pop cycles; `POSEBAR` overrides the bar. Self-proving: `MUT=wind` (or
  arming the pop knob on both arms) collapses the bulge into the jitter and
  the law goes RED with the full margin — the mutant bar is measured nightly
  at CI shape on the shipped binary, no Mac-only constant carries it.
  Dev-box margins 2026-12-01: bulge 5.8 = 0.58·shift at nz 0.3 (~16×) —
  bars carry ≥2× safety; the calibration dispatch (#4327, `gh workflow run
  nightly.yml --ref <branch> -f poseab=1`) must be green before the alias
  joins the nightly table.

## Slice 16 (#4080 items 1, 2, 6): readable floors, a quieter first phone load, and pixels that watch the ease

The QA polish pass, builder's hand.

- **Item 2 — readable floor per lesson text length** (`coach.js`
  `demoFloor(id) = clamp(text.length / READ_CPS, DEMO_MIN, 1.2)`, READ_CPS 30
  glanceable chars/s): the two long cards — PUMP = SPEED (32 chars → 1.07 s)
  and FEEBLE GRIND (31 → 1.03 s) — sit at the classics' ~1 s benchmark.
  **Honest cap:** the air-bound lessons (ollie, grab, manual — `AIR_BOUND`)
  keep the 0.5 s base: their honest moment is a ~0.7 s air, and stretching
  their chip past the lip or the landing grace would starve the next lesson
  every loop and break the five-word sign-off. The cabinet's generic retire
  and the owed-mask read `demoFloor(id)`; the floor *lock* and the air/land/
  rail closers stay at the base verbatim (an honest moment ending must never
  starve the next beat). `teachDrive`/`railDrive` mirrors + every lit-floor
  law follow per-beat; new mutant `readfloor` flattens the stretch and dies.
- **Item 1 — first-load density on phones.** While the coach card is up (a
  first-timer, who has exactly one stage available), the stage-select line
  collapses on `max-sm` viewports and the next-up/crown sub-hint hides at all
  widths; vertical rhythm tightens one step (RUN/FREE mt-8→6, marquee
  mt-10→5). After the first drop-in the career ladder returns everywhere.
  Verified pixel-honest at 375×667.
- **Item 6 — the wind-in PROVEN IN PIXELS** (`scripts/grindposedrive.mjs`,
  `npm run grindposedrive`, registered as the skate scope's smoke leg): a
  rAF-rate pixel sensor inside the page (`preserveDrawingBuffer` already on)
  reads a skater-centred crop's redness against the world tick while the
  attract's own RAIL loop (`?style=4`, zero input) latches the Feeble. The
  ~4 s slide gives a settle window no terrain can eat. Claims: light (buffer
  alive), ease (crop content keeps re-shaping through the stretched wind —
  floor 2.5ν against the rolling noise), settle (no drift: a held pose
  wobbles symmetrically, an ease leak is a trend). **`?windx=n`** (DEV-only,
  clamped 1..10, default 1 = shipped byte-identical) slows ONLY the
  presentation ease so the 0.14 s wind spans visible frames even on a
  saturated CI Chrome (`art.js` `setPoseWindScale`; the sim never hears —
  solitude law extended to WSCALE). Three PNGs land in /tmp/forge as the
  human pass. New mutant `windx` (knob dead) dies.
- **Additive contract field:** `airGrab` (the live air-grab name) joins
  `stateOf` beside `railGrab` — presentation channel, RUN_V 7 frozen.
- **Gates this slice:** grindcheck ALL GREEN (316 laws) + targeted mutants
  `windx`/`readfloor`/`teachfloor`/`step` caught; `grindlinedrive` 19/19
  with the widened floors live (PUMP ~1.13 s, GRIND ~1.05 s on the contract
  clock); `grindposedrive` 5/5; eslint + lint:mario/fps/ai + build green.

## City & coach (#3941 slice 11): the plaza has a horizon, the rookie gets a hand (#3964 findings 4+7)

The last two legs of the QA roll-up — the backdrop that made the classics feel
like a place, and the loop a first-timer could never find.

- **Ambience** (`ambience.js`, pure): a skyline ring of ~26 dusk towers at
  r 72–150 m — beyond every ride line, inside the dome, deep in the fog band so
  distance fades them like atmosphere. Towers in the sun's azimuth clamp low so
  the disc never gets swallowed. Six walkers patrol circuits that hug the walls,
  seated exactly on `parkHeight` (a pedestrian uses the ramp, never floats over
  the bowl). Six cars run a rounded-square ring road at r≈58: a superellipse
  keeps every point outside the ±48 walls, and the two directions ride separate
  lanes. `art.js` renders it — one lit-window canvas texture cloned per tower,
  lamp posts, two graffiti signboards (original paint), and `stepLife(life, t)`
  on the world clock, so pause freezes the city exactly like the park. A ground
  frame butts onto the park's ±52 m mesh edge (same plane, shared border — the
  dome's horizon has no floor of its own) and a dark band carries the ring road.
- **The district keeps its own horizon (#8181)**: when the East District grew to
  its own bounds (PARK2, x 56–104), the plaza-era ring road — band x 52.5–63.5 —
  crossed the district's west margin near the canal, and towers loomed at the
  roof-butte's flank inside ground that was no longer the plaza's. The fix is a
  law, not a nudge: the east side of the ring steps out to `RROAD_E = 120` (band
  114.5–125.5 — `art.js` seats the band radially at ±5.5 off the centre line, so
  the width holds on the stretched side) while the other three sides keep
  `RROAD = 58` byte-for-byte; and every tower is pushed radially out — fixed
  0.25 m steps, capped below the skyline pin's 152 — until its footprint circle
  clears the district rect +6 m and the road band +2 m (`towerClears`, pure: the
  same hash re-derives the same answer). Azimuths never move, so the 0.42-rad
  gap the skyline pin holds survives; `grindcheck` re-proves the law over the
  shipped array, and the traffic pin was re-aimed with it — "on the road" is now
  a min-distance test against 2000 centre-line samples (≤6 m), not a radius band
  the stretch would invalidate.
- **The people are people (#7800 item 2)**: Jon held the plaza's pedestrians
  next to the skater and called them a lower grade of character — boxes and a
  ball head. Each walker is now a jointed figure on real proportions (~1.7 m:
  hips → knees → shoes, shoulders → elbows → hands, neck → head): pelvis +
  chest, an open jacket on a third of them (back panel + two front panels, the
  shirt stripe between), a face (eyes under a hair cap, beanie or cap with a
  brim), and a walk driven off the gait phase `walkerPose` owns — thigh swings,
  the knee bends through the swing, the arms counter-swing against their leg,
  the torso counter-rotates a hair with a lean the head cancels. The wardrobe
  per circuit is `WALKER_LOOKS`: skin, shirt, pants, shoes, hair, hat, jacket,
  sleeve length, height and build — every field from the index hash, so
  zero-randomness stays a law and grindcheck pins palettes/kinds/ranges. The
  #7429 cheer contract is untouched: earshot of a flying line still hops and
  turns one walker at a time, and the hop still kicks the legs exactly as
  before. Figures cast shadows like the rest of the plaza.
- **Coach** (`coach.js`, pure): three beats, in the order the park asks for
  them — HOLD B ON A SLOPE = PUMP, OLLIE AT THE LIP (the trench approach lane),
  HOLD A IN THE AIR = GRAB. Each surfaces only while its visible-state gate
  holds, latches through the flicker of the moment (speed dips, the air itself),
  and dies when the rider *does* it — the pump predicate, the `ollie` event, the
  `grab` event — or after an 8 s mercy timer. Flags persist in
  `grindcity.hints.v1` (strict codec: only honest 1s survive); a visitor who
  has never dropped in gets a HOW-A-LINE-WORKS card on the attract instead,
  retired the moment a run starts. No storage = teach every visit, never an
  error. `state()` carries `coach` so the harness sees what was taught.
- **Presentation by construction** (slice 8/9/10 precedent): the sim never
  mentions the city or the coach — `RUN_V` stays 7, pins 19280/21940 hold
  byte-identical, proven by solitude + wiring laws.
- **Harness**: ambience laws (skyline coverage + sun gap, walker bounds/seating/
  determinism/doubling-back, wardrobe palettes/kinds/build range #7800 item 2,
  traffic bounds/tangency/two lanes) + coach laws
  (three beats phone-brief, gated surfaces, pump priority, earned-quiet,
  totality over junk, strict store codec, eat-beat hygiene, card visibility,
  cabinet wiring, presentation-by-construction); mutants `strollers` (walkers
  drift instead of shuttling), `lanes` (traffic merges), `sunward` (towers rise
  into the sun), `coach` (never teaches), `lifewire` (the city stops moving) —
  all die red.

## Attract teaches (#3941 slice 13): the plaza teaches the line before you drop in

The first-time attract is not just a demo — the CLASSIC loop demonstrates the
coach beats live: the same chip, at the same honest gates, in the same words
live play will use (the THPS2-era attract-teach grammar).

- **When** — `attractMode && lastInputByBot && attractV === 0 && !started`:
  never over a banked or shared line (those are the player's own, the #3401
  law), never after the first drop-in, never in the thinking loop — the
  searched line emits no grab event at all (grindcheck proves it across
  seeds), so the chip must not promise grabs there. The chip element itself
  hoists above the screens (it spoke only inside the play HUD before —
  attract could not render it at all; the drive caught exactly that).
- **Lesson-timing laws** (three of them, each forced by the drive):
  demonstrations apply *after* the chip pick in the same frame — the bot
  anticipates, B already held when the slope arrives, and the beat must still
  teach; an owed-gate mask re-opens the gate for beats performed but never
  shown readable (the pump lesson then rides the landing wall as well as the
  lip); a floor lock lets nothing step on a lesson younger than
  `DEMO_MIN` 0.5 s — the lip slope *is* the ollie corridor, so pump priority
  would otherwise clip the fly lesson at the pop. The grab chip is
  air-bound: no "HOLD A IN THE AIR" while rolling — it closes with its air
  and re-arms at the next, genuinely grabbable one. An un-followed beat hides
  at the mercy timer but never burns: the loop re-arms. All three clocks —
  `demoAirT`, the mercy timer and the per-beat floor — advance in `simTick`,
  one `DT` per tick: rAF-frame clocks under software-render catch-up starve
  the grab gate (the drive once logged fifteen airborne frames and not one
  grab lesson) and shorten the floor.
- **The card is a live watch-tally** — `FIRST LINE? / WATCH THE LOCAL —
  LAND CLEAN TO BANK / PUMP · FLY · GRAB`: each word lights green ✓ as its
  beat is demonstrated on screen; at three the lead flips to
  `SEEN IT ALL — NOW DROP IN` with a soft two-tone. `DEMO_LABELS`
  (PUMP/FLY/GRAB) are each a verbatim word of their hint's chip text —
  grindcheck pins it — so the tally never names a move the chip never said.
- **Demonstrations are memory** — `demoSeen` is never persisted: watching is
  not practice, and the player's own first line still gets the live slice-11
  coaching, store and all, unchanged.
- **Presentation by construction** — the sim never hears about the demo:
  `RUN_V` stays 7, pins 19280/21940 byte-identical (solitude law). The
  contract carries `coach.demo {hint, seen, done}` in both providers.
- **Harness** — slice-13 laws: pickDemo gates + junk totality, honest labels,
  demoDone totality, the CLASSIC loop teaches P+F+G on every seed, every beat
  rides the chip ≥ its floor, the grab chip never touches the ground, flip
  and grab loops complete too, the searcher demonstrates pump+fly and never
  grabs, wiring (gate / mask / lock / retire / air-bind / tally / contract×2),
  sim solitude. Mutants `teach` (never speaks), `teachdone` (one beat signs
  off), `teachloop` (pump never observed), `teachgate` (teaches the thinking
  loop), `teachfloor` (lessons never retire), `teachtally` (card goes blind)
  all die red. `grindlinedrive` gained the browser leg: cold plaza → all
  three chips lit → done + flipped lead + ✓×3, zero page errors.

## Teach the signature verbs (#4080 slice 14): the manual lands in the lesson, the rail gets its tell

The QA pass #4080 found the two signature verbs missing from everything a
first-timer sees: the manual existed (and the MANUAL loop rode one!) but no
teach path ever named it, and the rail grind was invisible — plus the watch-
tally arrived in cold silence.

- **Manual joins BOTH teach paths.** Live coach: the chip opens on the descent
  (`vy < −0.6`, after the grab beat keeps the earlier air) and stays through
  the sim's own landing grace — read from `stateOf().manualT`, the very
  counter the sim arms its manual gate by (read = commit; `stateOf` grew the
  field additively, `hashState`/RUN_V/pins untouched). It retires on
  `manual:start`; it closes land-bound (slice 13's air-bind pattern) when the
  grace shuts, and rearms on the next descent — it never nags a missed line.
- **The demo gate grows to the honest loops.** Teach stays CLASSIC (loop 0)
  plus the MANUAL showcase (loop 2), whose local really arms a Manual180
  (#3233) — `LOOP_EXTRA = { 2: ['manual'] }` extends each loop's demo set,
  and `pickDemo` still refuses any beat outside it. The tally is
  PUMP · FLY · GRAB · MANUAL: loops 0–1 fill the first three, loop 2 closes
  the card with a real demonstration. Loop 3 stays out (slice 13's
  no-grab-promise law unchanged).
- **Grind joins the live coach only.** `HOLD B ON A RAIL — FEEBLE GRIND`
  surfaces while `grinding` is true and earns on the *actual* hold-B (the pad
  poll, never a bare latch) — teaching the #3289 vocabulary at the moment the
  rail is under the board. The demo must not show it, and here is the
  finding #4080 asked for: **the planner's rail pop is dead code on every
  attract line** — the win fires ~30 ticks before the pop gate opens
  (witness done at tick 1286, gate at d<2.6 m & speed>4 still ~2.3 m short),
  so no pinned line ever latches. A rail demo needs a route redesign (early
  rail or delayed win) — that touches letters order and the pins, escalated
  on #4080, not faked from the chip side.
- **Tally juice (#4080 item 5).** Every arriving ✓ gets a short square ping
  whose pitch walks a semitone per beat (capped at +5, flat past the cap —
  the chainLadder grammar), and the word pops in with a `gc-pop` scale
  keyframe (PS1 scoreboard weight). The completion two-tone keeps its place.
- **Presentation by construction** — the sim never hears about the coach
  (`manualT` is its own pre-existing MANUAL_GRACE law), pins 19280/21940 and
  RUN_V 7 byte-identical (solitude law), waiting-line schema untouched.
  `validFlags` grows additively (`manual`/`grind` keys; v1 stores without them
  stay honest stores — those beats simply never demonstrated).
- **Harness** — slice-14 laws: manual gates (descent + grace, total over
  junk), never-outlives-the-action closers, grind live-gate + demo-exclusion,
  LOOP_EXTRA honesty + demo-promise totality, additive store codec, read=commit
  on the grace counter, wiring (live pick/retire/close, demo extra + bind,
  ping + pop + keyframe), sim solitude. Mutants `teachgrind`, `teachmanual`,
  `teachdemo`, `teachbeats`, `teachping` all die red (and one live catch while
  writing: `teachgate` initially hit the wrong `attractV ===` line — retargeted
  to the teachOn line verbatim). `grindlinedrive` signs off all four ✓ live:
  `SEEN IT ALL — NOW DROP IN` / `PUMP ✓ · FLY ✓ · GRAB ✓ · MANUAL ✓`.

## Ride the rail (#4080 slice 15): the attract demonstrates the grind for real

Slice 14's finding, fixed with route work: the dead rail pop becomes a live
showcase in a fifth attract loop — style v4, **RAIL** — so the chip's fifth
word finally rides a real rail.

- **The route** (`planner.js` `WP_RAIL`): same start as the witness (drop-in,
  T, the gap, E, the pipe with K), but the pipe-exit leg dives south of letter
  **A** to the plaza rail's line. The latch corridor (±0.6 m of the line)
  passes 2.4+ m clear of A — the letter never interrupts the ride. One pop at
  1.2–2.6 m out (measured against the sim's own latch: |d| ≤ 0.6 m,
  |y − 0.72| ≤ 0.42 m, vy ≤ 0.6, along ≥ 1.6 m/s) lands the board mid-span;
  the bot holds B 27 ticks (the commit floor is 0.30 s) and releases —
  **`trick:Feeble:70`** — then the slide runs the rail's full length (~4 s,
  seed-invariant) and pops off the end. A becomes the post-grind letter:
  **S-K-A-T-E closes ~300 ticks after the demo, not 30 ticks before it**. The
  pop clears the manual timer on purpose — A held in the landing grace eats the
  ollie's edge (the witness's dead window partly for the same reason).
- **Pinned lines stay pinned**: v0–v3 steer `WP` untouched; the old witness
  rail gate explicitly refuses v4 (`bot.v !== 4`) and stays dead code by law;
  the witness/searched pins 19280/21940 and RUN_V 7 hold byte-identical
  (solitude law).
- **The card completes**: `LOOP_EXTRA = { 2: ['manual'], 4: ['grind'] }`,
  `DEMO_BEATS` grows to five, tally `PUMP · FLY · GRAB · MANUAL · GRIND`,
  `demoDone` requires all five. The RAIL loop alone can sign the whole card —
  its pump/fly/grab it shares with the classic route, its manual arrives via
  the post-rail landing grace, and GRIND earns on the *actual B held on the
  rail* (pad poll, never a bare latch). The chip is rail-bound: no
  `HOLD B ON A RAIL` rides flat concrete past its floor.
  *(amended by slice 24: the card grew to six — SPOT is loop 5's word, so
  the RAIL loop signs five of six and no single loop signs the whole card.)*
- **Harness** — slice-15 laws: the ride (latch ~240 ticks of slide, Feeble
  committed via the **event**, not the held flag; zero bails), the finding
  pinned (A after the grind, win follows the demo), WP_RAIL isolation (v0–v3
  byte-stable witness pin), honest sign-off (five words on every seed,
  grind lit past its floor), the rail-bound closer, cabinet wiring (STYLE_N 5,
  `RAIL` badge, pad-poll earn, teachOn carries v4), sim solitude. Mutants
  `teachrail` (grind never enters the loop set), `railpop` (pop gate off) and
  `railhold` (feeble released below the commit floor) all die red — plus the
  retargeted `teachgate`/`teachfloor` strings carry the new teachOn shape.
  `grindlinedrive` waits the four teaching loops and signs off five ✓ live:
  `PUMP ✓ · FLY ✓ · GRAB ✓ · MANUAL ✓ · GRIND ✓`.
- **Field-name trap (root cause, 2026-11-29)**: the sim's raw field is `grind`
  — it is `stateOf()` that renames it to `grinding`. The cabinet reads the raw
  sim, so `sim.grinding` in the pad-poll earn (and the rail-bound closer) was
  silently dead in the browser while the per-tick laws passed — the law's own
  regex grepped the same wrong name (self-blessed). The `railglue` mutant —
  re-writing `sim.grind` → `sim.grinding` in both predicates — must now see
  red. And the drive believes the contract's own lit clock (`coach.demo.lit`)
  for floor satisfaction: at CI software-render fps rAF starves below a
  land-bound chip's whole life (the manual window is ~0.45 s of world time),
  so DOM frames are corroboration, never the law.

## The skate shop (#3941 slice 16): gems outlive the run

THPS2's meta, ours: the game remembers what you collected and lets you spend
it where everyone can see. `shop.js` is pure (no DOM, no THREE, no sim); the
cabinet owns the screens and the paint.

- **The shelf** (`GEAR`): six deck paintjobs, costs strictly up —
  `PLAIN PLAZA` (free, the board the plaza shipped with) → `NEON LINE` 6◆ →
  `CROOKED CANARY` 10◆ → `FEEBLE GOLD` 18◆ → `MEGA MIDNIGHT` 26◆ →
  `THE GAME` 40◆. Total climb 100◆ ≈ seven flawless gem runs; the crown
  price is the homage — own every deck and the badge says
  `YOU BOUGHT BACK THE GAME` (THPS2's socks gag, worn as a gold line in the
  shop and a gold chip on the lobby).
  *(Superseded by slice 218 — the shelf grew to twelve decks, total climb
  358◆, and the badge narrowed to the crown law; the six rows above are
  slice 16's honest history. See Slice 218 below.)*
- **The wallet**: the tick a run ends, `checkEnd` — the sim's single finisher,
  and attract lines return before it, so the bots never shop — banks the run's
  gems via `bankGems` (floor the odd, ignore negatives, cap 999) and the over
  card prints `+n ◆ BANKED — m IN THE SHOP` with `n` = what actually landed
  (read = commit, #3233). A bail keeps what it collected; gems are yours.
- **The store** (`grindcity.shop.v1`): strict codec like every gc store —
  version, integer wallet ≤ cap, owned list of clean known ids (no plain, no
  dupes), deck must be owned, and the badge **must match the shelf either
  way**: a store that lies about owning everything refuses as hard as one
  that hides it. Junk falls back to a fresh card; no storage just means the
  shelf works for the visit (the mutation rides the closure).
  *(Superseded twice — slice 17's v2 and slice 218's v3 — but v1 still
  walks the door: `migrateShop` keeps the structural checks and drops the
  old badge-consistency demand, healing the badge from what's owned.)*
- **The till**: the wallet chip (lobby + over card) opens a full-screen shop;
  phones get `pointer-events-auto` chip + backdrop-tap close (same bridge as
  the resume line), keyboard users Tab + Enter, Escape closes. While it's
  open the window key handler returns early — no key drops you into the
  plaza mid-shop. Affordability is the truth: `n ◆ SHORT` / `IN BUDGET` /
  `RIDE THIS` / `RIDING`; a click the till cannot honour spends nothing and
  answers with the low "no" tone. The chip only appears once there's a
  reason to look (wallet, owned decks, or the badge) — first-timers keep
  the clean column (#4080 item 1).
- **The paint**: buying or equipping calls `applyDeck(rig, styleOf(shop))` —
  deck, kicks, grip tape and wheels take the GEAR colors (metal/glow nudge
  the material so gold reads gold) **on the live rig the tick it's paid
  for**, and at load so yesterday's board rides today. The rival ghost is
  never painted — it rides the board it actually rode.
- **Determinism**: the sim never hears about the shop — no new sim state,
  `RUN_V` stays 7, both bot pins hold (presentation-by-construction law).
- **Harness**: shelf/codec/till/homage laws at runtime (incl. the
  lying-badge cases), isolation + wiring laws (bank in checkEnd, paint at
  three sites, chips bridge through stopPropagation, keys guarded above the
  drop-in path, contract carries `shop` on both providers), mutants
  `shopbank` (ignore the cap), `shopspend` (buy without paying) and
  `shoppaint` (un-apply the paint) — all die red. `npm run grindcheck`;
  the browser leg is `npm run grindshopdrive` (real Chrome: bank → buy →
  reload → keys wait, 19/19).

## Shelf v2 — dress the skater (#3941 slice 17): the counter sells the whole fitout

The create-a-skater genesis gag, made mechanical: you start in your socks, and
the shop is now four slots deep. Still presentation-by-construction — `shop.js`
stays pure, the sim never hears about any of it, `RUN_V` stays 7.

- **Four slots** (`SLOTS`): `DECKS` (slice 16, verbatim — the buy-back joke
  keeps its exact meaning and stays decks-only), `HELMS` (born in the
  `PLAZA CAP` → `CRANIUM CAP` 4◆ → `HALO CHROME` 12◆), `PADS` (bare knees →
  `KNEE ARMOUR` 8◆ → `FULL KIT` 18◆, FULL KIT arms the elbows too), `SKATES`
  (`HOUSE SOCKS` by right of birth → `FOAM RUNNERS` 4◆ → `GOLD FLATS` 12◆).
  Every slot: free first item, costs strictly up inside the slot, ids unique
  across the catalog. `slotOf(id)` drives everything — `buy`/`equip` keep
  their slice-16 `(shop, id)` shape.
- **Buys dress you**: `buy` auto-equips its own slot (and only its slot —
  law); `applyWear(rig, wornSet(shop))` runs at load, buy, equip and the sock
  sale: the helmet dome + visor replaces the cap (and turns with the
  look-over), armour blocks sit on knees and elbows, shoes cover the sock
  feet. Feet hang off ankle nodes parented to the legs — every pose carries
  them — and the nodes counter-scale the crouch squash so a sole stays
  shoe-height in a deep grab.
- **SELL YOUR SOCKS** (`sellSocks`, `SOCKS_PRICE` 2): once per skater,
  forever — `socks:false` is stamped in the store and the row reads `SOLD`.
  Sold socks + still wearing them = **barefoot** (`wornSet().barefoot`,
  derived in one place), and bare feet take the skin tone back until the
  first skate is bought. Two gems is exactly the gap between a first visit's
  two-gem first line and the cheapest paid upgrade — seed money with a smirk.
- **Store v2** (`grindcity.shop.v2`): `{ v:2, wallet, socks, deck, buyback,
  owned:{deck,helm,pad,skate}, wear:{helm,pad,skate} }`, strict as ever —
  per-slot id lists, worn items must be owned, socks boolean, badge still
  equals all-decks either-way. `loadShop` is the door: v2 kept, honest v1
  **migrates** (wallet/decks/board/badge carry, new slots born-wearing,
  socks on), junk returns null. The cabinet probes `SHOP_KEY` then the legacy
  `SHOP_KEY_V1`, so slice-16 players keep their wallets.
  *(Superseded by slice 218: v3 keeps this exact shape under the crown badge
  law, and honest v2 shops walk the new `migrateShop` door — the cabinet
  probe chain is now `SHOP_KEY` → `SHOP_KEY_V2` → `SHOP_KEY_V1`.)*
- **The till** grows slot headers and per-slot wording (`RIDING` stays true
  for decks; `WORN` for the rest); the list scrolls (`max-h-[60vh]`) — rows
  below the fold once were the slice-16 six; eleven rows need the scroller.
  **Bug the drive caught**: the socks row's act checked `worn` before
  `sellable` — and socks are always worn — so the button was dead; the
  precedence now pins in the wiring law (`sold → sellable → worn → owned → afford`).
- **Harness**: catalog/dress/lanes laws, the socks trio (once, cap-honest,
  barefoot derived), a runtime `applyWear` unit on a fake rig (helm swaps the
  cap, kit ≥1 knees / =2 elbows, sock→shoe→skin), migration laws (v1 walks,
  lies refuse), contract now carries `socks` + `wear` on both providers, and
  new mutants `socksell` (socks ignore the cap), `wearauto` (buys stop
  equipping), `socktype` (codec skips socks) — all die red. `npm run
  grindcheck`; `npm run grindshopdrive` is 26/26 (bank → sell socks →
  cross-slot buys → reload persist → v1 migration → keys wait).

## The keeper (#3941 slice 18): the counter has a face

THPS1's pro shop had a clerk who talked; the till finally does too. Still
presentation-by-construction — `keeper.js` is pure (imports only `shop.js`;
no sim, park, art, audio, DOM), and **speech is not property**: no keeper word
touches the store codec, no line survives a reload (`RUN_V` stays 7).

- **Greeting, by context** (`keeperGreet(shop, visit)`), precedence pinned by
  law (the socks-row lesson): `buyback > barefoot > rich ≥ wallet vs new vs
  regular` — buy-back salutes, bare feet get scolded ("No shoes…"), 40+ ◆
  gets the buy-back tease (threshold reads `GEAR`, never duplicated), a first
  wallet meets the new-skater line, repeat customers get the short welcome.
- **Reactions**: `keeperBuy(id, flip)` — flip (badge lands with this buy)
  outranks everything, slot crowns (`halo`/`fullkit`/`flats`) get named awe,
  the rest speak by slot; `keeperEquip` (board swap / first fit / born-wearing
  wink); `keeperSell` quotes the socks price; `keeperRefuse(shop, id)` prints
  the TRUE shortfall, and re-cashing socks is its own refusal. `keeperChatter(n)`
  cycles a five-line idle pool, deterministic, negative clocks wrap honestly.
- **Locked rows talk**: the act chain's tail changed from `afford ? buy : null`
  to `g.cost > 0 ? buy : null` — taps on gear you can't yet afford reach the
  till, `canBuy` honestly refuses (buzzer + `refuse-short` line), nothing is
  spent. The sold→sellable→worn→owned prefix is unchanged and still pinned.
- **The cabinet**: `say(line)` stores the line (ref + state) and plays a
  mood-keyed synth voice (hello rises, happy climbs a triad, wow arpeggios,
  no falls, idle one soft blip). An SVG clerk (backwards plaza cap with
  strap, shades with glint, counter bar) sits atop the till with a speech
  bubble; `data-mood` swaps the mouth (O / grin / smile / flat / smirk).
  While the till is open a 6 s timer re-inks the bubble with chatter (guarded
  by `shopOpen` + the live ref, cleaned up on close — presentation timer,
  never a sim clock). Contract: `keeper:{id,mood}` additive on BOTH providers.
- **Harness**: line-shape + registry-bijection (every emitted id registered,
  no dead ids), greeting precedence, flip-outranks-all + determinism, honest
  refuse (true shortfall), chatter cycle, pure-presentation + speech-not-
  property, cabinet wiring, bubble DOM, contract ×2, chatter-timer guard, and
  locked-row wiring. Mutants `keepgreet` (greet stops reading the badge),
  `keepbuy` (flip ignored), `keeprefuse` (shortfall lies 0), `keeppaint`
  (buys stop speaking) — all die. `grindshopdrive` is 37/37: greet-new →
  honest refusal → sock celebration → barefoot greeting outranks the wallet →
  slot blessings → chatter fills the quiet → keeper unmounts with the till →
  fresh page starts silent.

## Deeper shelf (#3941 slice 19): wall-to-wall stock

The original pro shop (THPS1, PS1/N64 1999) was wall-to-wall licensed brands:
shelf after shelf, a continuous ladder from bargain to outrageous. Slice 17's
counter was honest but thin — three tiers per slot. Slice 19 fills the ladder
gaps with nine new rows, and the whole exercise proves the shelf was built
right: **no geometry, codec, keeper or cabinet change** — pure catalog data.

- **The wall**: decks 6→9 (`MAPLE DISTRICT` 8◆ raw wood, `PANDA PAL` 14◆
  blank-and-red street brand, `VIOLET ALLEY` 22◆ glow), helms 3→5 (`SWIM CAP`
  6◆, `BUCKET HELM` 8◆ — the original's DIY-headgear junk tier), pads 3→5
  (`SHELL SHINS` 5◆ knee-silhouette orange, `CRASH TEST` 12◆ full silhouette),
  skates 3→5 (`HIGHWAY HIGH` 7◆ hi-top, `COURT KING` 9◆ hoops holdover).
  24 rows total; old rungs never renumber, so slice-16/17 receipts stay valid
  at `validShop` — the codec needs no bump because the lists validate by
  `gearIn`, not by fixed ids.
- **The whole wall is real: 249◆** (deck climb 100→144, ≤ `WALLET_CAP`), and
  a maxed till buying in shelf order lands at exactly 0 with everything worn
  and `buyback` true. `THE GAME` stays the deck crown — the buy-back gag now
  flips at the tick the eighth paid deck lands, and the badge-sequence law
  generates its expectation from the ladder instead of hard-coding a count.
- **Crowns pinned**: the named-awe tier is still `halo` / `fullkit` / `flats`
  (law: `buy-top-*` iff the id is its slot's max-cost rung), so nine new
  rungs entered the wall without moving a crown — they borrowed the slot
  voices until **#4126** handed out per-brand lines (see "Dressed shelf").
- **Harness**: +6 laws — density (≥24 rows, ≥9 decks, ≥5/slot) with a dense
  ladder (no rung doubles the one below), crown pinning, whole-wall exact
  249◆ + auto-dress + badge-honest, honest refusal (`Short by <true> ◆`) for
  every paid row through `canBuy`, `buy` and the keeper, mid-tier buy
  dresses + speaks by slot, and depth-rides-free (`slot.items.map` renders
  one row per id). Mutants `shelldens` (wall loses a row), `shelfladder`
  (two rungs tie), `shelfcrown` (crowns lose their names) — all die; sweep
  86/86. `grindshopdrive` is 41/41: all 24 rows visible in the browser,
  `IN BUDGET`/`1 ◆ SHORT` on new rungs, `SWIM CAP` buys → `buy-helm`, and
  `MAPLE` refuses out loud with the true gap at one gem.

## Keeper round 2 (#4121): hero lines, gear previews, the fitout read, shelf keys

The follow-up round to #4115/#4119 — four beats at the counter, all
presentation (the sim and the store codec never hear about any of it;
`RUN_V` stays 7):

- **Hero decks speak** (`keeperBuy`): `NEON LINE` and `MEGA MIDNIGHT` — the
  poster decks — get their own named lines (`buy-hero-*`, mood happy). The
  precedence chain is now `flip > fitout > crown(buy-top-*) > hero > slot`;
  every other deck keeps `buy-deck`. (This is the first slice of the
  per-brand-line polish #4115 deferred; the other seven decks stay on slot
  voices.)
- **The fitout read** (`shop.js: fullyDressed` — helm + pads + skates all
  cost > 0, derived from what is WORN, never stored): the greet answers a
  dressed customer with `greet-fitout` (mood wow; outranks `rich`/`new`/
  `regular`, loses to `buyback`; can never co-fire with barefoot — sock
  feet are the free tier), and the purchase that **completes** the fitout
  (not dressed before the buy, dressed after) speaks `buy-fitout`.
  Equipping among already-owned gear never fakes it — the beat is wired
  only into `doBuy`.
- **Gear previews** (`GearIcon`, index.jsx): every shelf row shows a 24px
  icon painted from the catalog fields themselves — deck plank + grip tape +
  wheels (+ glow rim when `glow`, chrome glint when `metal ≥ 0.4`), helm
  dome + darker brim, pad knee/shin blocks (BARE BONES, kit 0, stays an
  outline), skate boot over its sole. Solid pad blocks carry a light outline
  so dark armour reads on black rows. One source of truth: the icons have no
  palette of their own, and each svg carries `data-q="icon-<id>"` for drives.
- **Per-shelf sound keys** (`music.js: KEEPER_SLOT_KEYS`): `keeperSay(line,
  slotKey)` transposes the mood contour by the shelf's root — deck 0 (deck
  clicks byte-identical to before), helm +3, pad +5, skate +7 (the bed's
  A–C–D–E run) — so the ear learns which shelf a click came from. Buy,
  equip, both refusals and the sock sale carry their key; greet and chatter
  keep the natural root.
- **Harness**: fitout truth table (fresh/two-paid/dressed/undress-each-way),
  greet precedence through the fitout (incl. dressed+rich → wow, dressed+
  buyback → buyback), buy precedence through flip/fitout/crown/hero, the
  wow-mood whitelist, the key table (four roots distinct mod 12, deck 0),
  transposition + key-passing wiring, icon wiring (one component, catalog
  fields, per-id data-q). Mutants `keephero` (heroes demoted to slot voice),
  `keepfitout` (buy stops reading the fitout), `keepfitgreet` (greet stops
  reading it), `keepslotkeys` (roots flatten to one key) — all die.
  `grindshopdrive` is 52/52: 24 icons in the browser, catalog colours paint
  the NEON/CRANIUM icons and BARE BONES stays outlined, NEON buys → named
  hero line, mid-fitout buys stay by-slot, the completing buy says the wow,
  and walking back in greets the fitout.

## Dressed shelf (#4126): brand voices, the walked till, the two-column wall

QA #4126 dressed the deep shelf — the three signatures slice 19's data-only
pass owed, all presentation (the sim and the store codec never hear about it):

- **Nine brand voices** (`keeper.js: BRANDS`): every slice-19 rung speaks for
  itself — `buy-brand-maple/panda/violet/swim/bucket/shell/crash/hiway/court`,
  mood happy, each line quoting its catalog name inside the 64-char bubble.
  Precedence grew one rung at the same tier as the heroes:
  `flip > fitout > crown(buy-top-*) > hero > brand > slot`. The crown-pin law
  is untouched (`buy-top-*` remains halo/fullkit/flats only, the wow tier
  stays the crowns' alone), and the line registry grows additively over the
  nine new ids.
- **The till walks the wall** (`music.js: buyChime(slotKey, rung)`): the buy
  chime rides `KEEPER_SLOT_KEYS` (deck 0 … skate 7) PLUS the row's rung, so
  24 rows ring 24 steps — a shelf climbs stepwise, the same tier rings
  different per shelf, everything stays inside one octave (max step 11), junk
  reads k 1, and deck rung 0 is byte-identical to the pre-slice 660/880.
  `doBuy` computes the chime before it paints; the refusals keep their flat
  170 Hz no.
- **The wall reads like a wall**: each shelf lays its rows in a CSS grid —
  one column on phones, two at ≥768px (`md:grid-cols-2`, header spans both),
  till widening 430→640px. Verified at 375×667: no horizontal overflow, one
  honest column, wallet on top, exit prompt on screen, the 24 rows scrolling
  inside the till (`data-q="shop-shelf"`, exit `data-q="shop-exit"`). The
  row-preview half of #4126 was already paid by `GearIcon` (#4121) — the
  drive re-pins all 24 icons painted from the catalog.
- **Harness**: brand law (nine named lines, distinct, ≤64, registries exact),
  the crown pin extended to the brand tier, the chime law (monotone per rung,
  root = shelf key, tops < an octave, junk total, base pair exact) and both
  wirings. Mutants `keepbrand` (brands demoted to slot voice), `buychime`
  (the walk loses its rung term), `shelfcols` (the wall collapses to one
  column) — all die; sweep 93/93. `grindshopdrive` is 67/67: MAPLE and SWIM
  speak their brands with their own words, rows pair up at desktop width and
  stack single at 375×667 with the till fitting the screen end to end.

## Rig wink (#3941 slice 20): the paid kit earns it

THPS1's create-a-pro made bought gear your stat sheet; our shelf pays the
same honour in **winks** — small, capped, DISPLAYED numbers:

- **Four units, one per slot**: `pop` (deck — m/s added to ollie lift),
  `roll` (skates — pump-gain fraction), `land` (pads — degrees of landing
  margin on BOTH bail checks), `save` (a paid helm — one slam per run the
  rider keeps their feet for). The unit is the shelf RUNG (index), so the
  born-wearing freebie (rung 0) winks nothing — the plaza cap saves nobody.
- **read = commit**: the shelf prints each row's exact stat next to the price
  (`POP +0.40`, `SAVE ×1 / RUN`, `LAND +16°`, `ROLL +16%`), and the in-run
  chip prints the run's live units (`#3233` honesty). `stateOf` carries
  `rig/saveLeft/saveCnt` — the same numbers the physics pays by.
- **rules are the rules**: the save forfeits the chain like any bail — it
  only swaps the 1.15 s tumble for a 0.45 s scramble, spent until the next
  run (`RIG_SAVE_T`). Surviving ≠ completing: pads widen the bail margins,
  but the switch law keeps its own 145° (`landsSwitch` never reads the rig),
  so pads can never fake a stance.
- **zero by default**: `makeGame` ships rig zeros, so every bot line, the
  witness scores (19280/21940) and every pin ride byte-identical; the units
  enter the sim only through `applyRig(sim, rigOf(shop))` at the drop-in
  (slice-16 solitude intact — `rigOf` lives in `shop.js`, the sim multiplies
  by its own `RIG_*` constants and never hears about brands, prices or the
  till).
- **the tape is barefoot**: the just-finished replay re-runs on `runRig`
  (so the recap lands the way the run did), but attract showcases of banked
  lines and the rival ghost ride barefoot — winks are of the run, not of the
  tape.
- **RUN_V 7→8**: sim state grew `rig/saveLeft/saveCnt`; v7 waiting lines
  retire once at deploy rather than resume a wink-blind engine — the codified
  shape rule (the comment block in `sim.js` carries the record, slices
  1/3/4/5/7 each did the same).

Harness: `npm run grindcheck` (+10 slice-20 laws; mutants `rigpop`,
`rigroll`, `rigsave`, `rigland`, `rigtext` all die) and
`npm run grindshopdrive` (+5 legs: shelf prints its stats, paid kit rigs
the live run, the chip lights with exact units and never rides barefoot).

## The label rides (#3941 slice 22): brands are verbs

Slice 20's wink was flat — every rung paid one unit, every row a ladder
step. THPS1's create-a-pro sold boards **by brand**: each row had its own
stats, so a cheap popper could out-ride a pricier cruiser at its own game.
The shelf now carries a stat vector per row (`st`) — the label sells what
the physics buys:

- **brands trade, never inflate**: every paid row spends exactly its rung
  worth of units across stats (`sum(st) == rung`, pinned in `grindcheck`),
  so personality lives inside an economy that never inflates. CANARY is pure
  pop (3), HIGHWAY pure road (roll 2, pop 0), VIOLET ALLEY keeps the speed
  niche under the crown (roll 3 vs THE GAME's 2), CRASH TEST keeps you
  rolling after a slam (land 1, roll 2), FULL KIT absorbs everything
  (land 4). Decks carry pop/roll, skates roll/land, pads land/roll; the
  helm's line stays the save law — protection, not personality.
- **no board does everything** — law: no cheaper row strictly dominates a
  pricier one on its shelf. A cheaper brand always keeps a stat the pricier
  one traded away, so the till never tells you to skip a row.
- **the kit stacks flavor**: `rigOf` sums the WORN rows' vectors across
  slots — canary + hiway + shell rides pop 3 / roll 2 / land 1; the full
  top fitout is pop 6 · roll 4 · land 6 · save 1. The same 16-unit budget
  slice 20 sold, now mixed by dress code: full pads buy +8° of bail margin
  over the old flat crown.
- **label = commit**: every row prints its own vector × the sim's `RIG_*`
  numbers (crown `POP +0.30 · ROLL +8%`, NEON LINE just `ROLL +4%`), the
  chip prints the sum — row copy, chip and physics read the same integers
  (#3233 extended from the chip to the shelf).
- **physics reads the label, not the ladder**: the sim is untouched —
  `s.rig` still receives four integers at the drop-in — but they now come
  off the brands. The neon board (which sells no pop) throws the exact
  barefoot ollie; CANARY adds exactly +0.15 m/s. RUN_V holds at 9; packs,
  waiting lines and every pin survive untouched.
- **barefoot by construction**: free rows carry no vector, junk stores read
  zero, and the bots never shop — witness/searched pins byte-identical.

Harness: `npm run grindcheck` (+5 brand laws — sum==rung, personalities,
dominance, cross-slot stack, label-physics; new mutant `rigbrand` reroutes
every unit into pop — the flat ladder reborn — and dies; the slice-20 rig
family still dies too) and `npm run grindshopdrive` (+2 legs: brand rows
print their own lines, a pure-pop card rides a pure-pop chip).

## The voice (#4147 slice 23): the brand speaks first

The shelf rows print the brand's own promise ahead of the units — slice 23
adds a `voice` string per paid row, printed verbatim ahead of the exact
stat numbers the sim pays by (`THE GAME` → `BUY IT BACK · POP +0.30 · ROLL
+8%`). The voice is adjectives only: short (≤ 24 chars), distinct per slot,
and never a stat word, so it can never be mistaken for the units. Free
(born-wearing) rows carry neither vector nor voice — the wink stays silent
until the shelf means something.

Harness: `npm run grindcheck` (+1 law — every paid row carries a distinct,
unit-free voice, free rows stay silent, the cabinet prints voice then units;
new mutant `rigvoice` drops the voice from the print and dies) and
`npm run grindshopdrive` (the 69/69 pass keeps the slice-22 legs green —
born-wearing rows stay silent, paid rows print voice + units).

## The stair-set spot (#3941 slice 21): DOWN & DOWN

THPS1's parks were built around **spots** — a named obstacle line with its
own reward, not just a scatter of points. The plaza gained one: a stair-set
descending from the bank to a low ledge, with a manual pad at the foot, and
the SPOT LINE — grind the stair rail, land it out, start a manual, +600.

- **the spot**: bank → 1.2 m ledge (`LEDGE_Y`) → three down stairs (0.4 m
  risers on 1.0 m treads — treads wide enough for the heightfield sampler's
  0.8 m grid to see every step) → manual pad, at x 15.5–21, z −13.5…1.0.
  The heightfield branches in `park.js` carry it; `SPOT`/`SPOT_PAD` are the
  boxes, and `art.js` tints the pad faded teal so the eye finds the foot.
- **latch law shaped the rails**: `tryLatch` catches only near ollie apex
  (`vy ≤ 0.6`, `|dy| ≤ 0.42`, `d ≤ 0.6`), rails must sit ~0.4 m under a
  moderate roll's apex. A handrail following the stairs is therefore
  unlatchable from the bank — the spot instead carries **two `spot:true`
  rails**: a diagonal pad rail across the stair run (`stair`, y 0.72) and a
  lip rail along the ledge edge (`ledge`, y 1.85). Both are appended last to
  `RAILS` so stored `grind.ri` indexes in replays stay valid.
- **the law** (`sim.js`): arms when a `spot:true` rail latches (`spotArmed`);
  landing off it sets `spotOut`; starting a manual while
  `spotArmed && spotOut && chain.length > 0` pays `SPOT_LINE_PTS` (600) once
  per run (`spotDone`). Bail on either rail or bank death clears the arm —
  you skate the line or you don't. Raw 600, once per run, never scaled by
  the rig (a spot is architecture, not merchandise).
- **the tells**: a HUD chip walks the sentence — `SPOT · GRIND IT → LAND OUT
  +600` → `SPOT · LAND IT → MANUAL +600` → gold `SPOT LINE ✓ +600` with a
  chord; the run card carries `⛵ SPOT LINE +600 · GRIND → LAND → MANUAL`.
- **RUN_V 8→9**: sim state grew `spotArmed/spotOut/spotDone`; v8 waiting
  lines retire once at deploy (same codified shape rule as before).

Harness: `npm run grindcheck` (+12 slice-21 laws — geometry, tread law, the
latch law on both rails, the win line on seeds 5/7/11/23/42, re-arm, no-
grind refusal, bail and bank death, raw economy, zero-flag witness, schema,
chip/card/audio text; mutants `spotpay`, `spotarm`, `spotfree`, `spotbank`,
`spotonce`, `spottext` all die) and `npm run grindshopdrive` (+5 legs: the
stair rail latches in real Chrome, the chip arms without paying early, the
landing flips the verb, the manual banks the line gold, the card carries it).
The deterministic sentence drive (roll from the bank, 4-tick ollie at z ≥ −2.45,
land, 8-tick manual) pays exactly +600 with zero bails on every checked seed.
In the browser the ride is witnessed by an in-page rAF recorder (chip text per
phase) and the manual press fires from the recorder the frame the landing shows
— the 0.22 s manual grace is world time, and an IPC round trip on software
Chrome can eat it whole.

Honest residuals: ~~the `ledge` lip rail is picky to latch (its y is the hard
edge of the apex window — the `stair` rail is the intended line and the
sentence never needs the lip)~~ — **closed by slice 28** (a lip rail now catches
a board riding onto it, see "The lip catches" below; the `stair` rail is still
the tighter, higher-paying intended line); ~~the 600 never scales, so late-game economy
treats it as one flat wink~~ — **closed by slice 27** (the payout rides the
line's depth, see "The line pays its depth" below). ~~the sentence never
appears in the attract loop's searches~~ — **closed by slice 24** (the SPOT
loop performs it, below).

## Save banks (#3941 slice 23): pads are protection the run can earn

THPS1's create-a-pro sold pads and helmets as protection — the kit you wore
decided how loudly you hit the ground. Slice 20 gave the lid one free save per
run; slice 23 makes the pads earn theirs: clean lines **fund the pocket**.

- **The law** (`sim.js`): every chain bank with paid pad units deposits
  `land × RIG_BANK` (0.2) into `saveBank`; when the bank crosses 1.0 it
  buys one more save — `saveLeft + 1`, the remainder stays in the bank. The
  lid still starts the run with its free save (`applyRig`). **One save cashes
  one slam**: `bail()` spends exactly one (`saveLeft -= 1`) — the first two
  slams of a loaded pocket are scrambles (0.45 s up), the third is the full
  1.15 s tumble. The old spend-it-all law is dead.
- **Protection, not immortality**: the pocket caps at `SAVE_MAX` 3 (the lid's
  plus two banked), and funding stops at the cap — the bank freezes, it does
  not hoard. Full kit (land 6) fills a save in one bank; the cheapest shells
  (land 1) need five. Brands trade here too: FULL KIT absorbs everything,
  CRASH TEST keeps rolling instead.
- **Barefoot is the floor**: zero land units deposit nothing, so every bot
  line, witness/searched pin and replay wire stays byte-identical (grindcheck
  pins the witness recital to zero bank *and* zero pocket).
- **Tells** (read = commit, #3233): the rig chip prints `⛑ SAVE ×n READY`
  while saves stack, `⛑ BANK {pct}%` while the next one funds, `⛑ SPENT` only
  when a lid rider has cashed theirs with nothing left; the bank landing says
  `PADS BANKED +1 SAVE — n IN THE POCKET`, the cashed slam names what's left
  (`SAVE — 2 MORE IN THE POCKET`), and `savebank` rings its own coin-drop,
  quieter than the save it funds. `stateOf` carries `saveBank` (the same
  fraction the law pays by).
- **RUN_V 9→10**: sim state grew `saveBank`; v9 waiting lines retire once
  (precedent slices 1/3/4/5/7/20/21).
- **Proof**: grindcheck ALL GREEN 403 laws (+11: unit deposits with the exact
  slack residue, barefoot zero-bank, one-save-one-slam across three slams, the
  cap freezing funding, lid-on-top-of-bank, RUN_V/v9-refuse schema, chip+sfx
  wiring, and the extended witness honesty), +5 mutants (`savebank` never
  deposits, `savecash` reverts to spend-it-all, `savecap` hoards, `savedep`
  pays barefoot, `savewire` mutes the coin).

Honest residuals: the bank rides the chain economy, so a line that never banks
never funds — mirrors the multiplier's law, deliberate; and the pocket is per
run, never stored between runs (the tape stays barefoot).

## Shop polish (#4173): the mirror talks, the till walks, the rack hangs graphics

QA polish pass after #4126 — the six things a five-second look at THPS1's pro
shop still noticed as missing:

- **Brand try-ons** (`keeper.js`): the clerk reacts to the fitting-room mirror,
  not just the till. `keeperEquip` answers hero decks as `equip-hero-<id>` and
  the nine deep-shelf brands as `equip-brand-<id>` — happy mood, catalog name
  quoted, 64-char bubble. Precedence under the basics-wink (`equip-back` is
  still the rarest beat), over the slot lines; crowns and unbranded rows keep
  speaking by slot. The line registry grew additively — 11 new ids, no dead id.
- **`equipChime(slotKey, rung)`** (`music.js`): the swap rings from its shelf.
  Same law shape as `buyChime` — slot root (`KEEPER_SLOT_KEYS`) + tier rung,
  capped inside one octave, junk reads k 1 — but on the equip base 560 as a
  single tap: a try-on never sounds like a sale (660/880 two-tone stays the
  buy's). Deck rung 0 is byte-identical to the pre-slice ding.
- **`DECK_MARKS`** (`index.jsx`): the rack hangs graphics, not swatches. Every
  paid deck earns 1–3 signature marks at 24px over its honest plank fields:
  NEON's lane, maple grain, CANARY wing, PANDA red split + eyes, FEEBLE grit
  hatch, VIOLET sparkles, MIDNIGHT moon + stars, THE GAME crown. PLAIN wears
  no mark — the born-wearing board has no brand to advertise. The drive reads
  exact child counts (board + tape + wheels + glow + glint + marks) so a
  silent mark deletion goes red.
- **Sticky rack headers**: the DECKS/HELMS/PADS/SKATES labels are `sticky
  top-0` on a solid plate of the screen's own ink (`#0a0a12`) — rows slide
  under, you always know which rack you're in, and the #4126 two-column grid
  law is untouched (`md:col-span-2` still leads the class list).
- **The till carries its clerk**: the keeper block rides the till width —
  `md:w-[min(92vw,640px)]` — so the bubble is never narrower than the wall
  it talks over.
- **SOLD gets its moment**: the socks sale fires a one-shot `soldFlash` (set
  on the sell tick, cleared on a 600 ms timer, reset by `closeShop` — a
  reopen never replays a dead sale). The flash deflates the row
  (`gc-sold`) while a pink strike draws across it (`gc-strike`); the name
  keeps its strikethrough after the flash as the truth that stays.

Harness: `grindcheck` +7 laws / +5 mutants (`keeptryon`, `equipchime`,
`deckmarks`, `stickyheads`, `soldflash`); `grindshopdrive` +12 browser legs
(mirror lines, precedence in the browser, sticky plate + bubble geometry,
marks child counts, the flash, and the no-replay law). `npm run grindcheck`,
`npm run grindshopdrive` (needs `npm run dev`).
## The sentence rides attract (#3941 slice 24): SPOT, the sixth word

Slice 21 paid the SPOT LINE in live play; a first-time visitor could watch a
hundred attract loops and never see it. Slice 24 makes the attract teach it
for real: attract **style v5 (SPOT)** rides the stair spot line through the
sim, and the teach card grows a sixth word.

- **the line** (`planner.js`, `WP_SPOT`): drop-in speed → the Trench gap →
  letter E → the far east plaza → an ollie fired deep in the SW turn so the
  airborne heading-sweep apex lands on the `stair` rail's line (Boardslide,
  travel −1, ~2 s) → land out → manual. `spot:line` banks **+600 at t=760**,
  seed-invariant (3/5/7/11/42), zero bails, then the run keeps riding.
- **the win follows the sentence**: the closing letters ride the pipe, not a
  flat crawl — at the 2.2 m/s speed floor the bot's steering authority can't
  hold a 1.5 m line over 26 m (it drifts ~2 m past letter A; that finding is
  what shaped the route). Post-demo the line dives the pipe mouth, banks
  letter K off the far-wall U-turn (the slice-15 coping ollie gate extends to
  v5 @ `i===9`), and sprints the east exit through letter A — the win fires
  at t=1915, always after the demo. Slice 15's ordering trick at park scale.
- **the card** (`coach.js`, `index.jsx`): `HINTS` gains `GRIND IT, LAND IT —
  SPOT LINE +600` (34 chars — the phone-brief cap holds); `pickHint` speaks
  it at the sim's own arm flag, *above* the grind gate (a spot rail is more
  than a rail); `LOOP_EXTRA` 5:[`spot`] — loop 5 promises nothing its local
  doesn't ride (it Boardslides without a grab, and never says GRIND);
  `DEMO_BEATS` signs off on six words, and the RAIL loop still lights five —
  never the sixth. The word earns off the sim's own event (`spot:line`).
- **isolation**: v0–v4 never read `WP_SPOT`; the grind-end waypoint advance
  is version-gated; the witness (19280) and searched (21940) pins are
  byte-stable. `grindcheck` adds a cabinet-mirror SPOT drive (chip rings at
  the arm, reads past its floor, money before the win) and three mutants —
  `spotpop`, `spotloop`, `spotteach` — all die.

Honest residuals: ~~loop 5 shows four card words (pump/ollie/manual/spot — its
gap air never grabs and it never grabs the rail), so no single loop signs the
whole card; the six words close across loops 4+5.~~ — **closed by slice 25**
(loop 5 grabs its pop air, rides a crooked hold and seals all six in one
line — see "Grab the latch" below). The drive leg
(`grindlinedrive`) must catch loop 5 in-browser to prove the word renders.

## Grab the latch (#3941 slice 25): the rail pays like ground — and one line signs the card

Two old shames in one slice. First: `land()` paid a grab, `tryLatch()` ate it —
grab on the way to a rail and the +60 vanished, so grabbing was *punished*
near steel. New law (`sim.js`, inside `tryLatch`): the rail is a landing
surface — a grab registered in this air pays at the latch, same pool, same
uniqueness law, exact parity with what concrete pays. **Closed by slice 26:**
flips and spins at a latch now pay too (see "Flip into the latch" below).

Second: since slice 24 the six card words needed loops 4+5 together. Now
loop 5 performs the whole sentence itself:

- **Grab into the latch** (`planner.js` v5): the stair pop is 2 ticks, so the
  bot re-presses A at ~0.1 s of air — a real rising edge past the sim's
  0.05 s grab gate — and the registered grab rides the fall onto the rail.
  The rider visibly holds the board all the way onto the Boardslide; the
  sim pays the grip at the latch (`Nosegrab +60`, seed-invariant).
- **The lip verb, westbound**: the slice-15 B-hold law
  (`(v === 4 || v === 5) && gb < 27`) rides the stair travel too — the hold
  reads CROOKED (travel −1), commits past the 0.30 s floor and pays its own
  +70; HOLD THE LINE counts the westbound grab.
- **THE SEAL** (`index.jsx`): a per-loop tracker stamped only by the words'
  own predicates (bot's held B on slope/rail/flat-push, the sim's events),
  reset with every loop and cleared by any bail. When ONE line has performed
  all seven beats, the chip speaks `ALL SEVEN IN ONE LINE — YOUR TURN`
  (~2.4 s, two-tone) and the flow card wears `ONE LINE · ALL SEVEN ✓`
  (slice 30 grew the card from six). Loop 5 seals every seed (the push rides
  its spawn crawl); CLASSIC and RAIL never can — the sign-off is earned, not
  decorative. A player's own run can seal too (the live pad poll stamps the
  same tracker).

Honest gaps left: the seal's grind word counts the held B, so a first-time
visitor sees the GRIND *chip* only where `LOOP_EXTRA` allows it (loop 4) —
loop 5's lip verb is performed and sealed, its chip is SPOT's (slice 24's
gate order, unchanged). **Closed by slice 26:** ~~flips/spins into a latch pay
nothing (the parity fix was grab-only)~~ — the rail now pays a finished flip or
spin at land()'s margins (see "Flip into the latch" below).

## Flip into the latch (#3941 slice 26): the rail pays finished board tricks

Slice 25 proved the rail is a landing surface for grabs. This slice makes it one
for the board's rotation tricks too. `land()` pays a completed flip (+Flip) and a
completed spin (+Spin) — but a rail latch never passes through `land()` (latching
is not landing), so until now `tryLatch` paid *only* the grab: a kickflip into a
rail, or a 360 onto a rail, scored the grind and silently dropped the rotation
you'd actually thrown.

New law (`sim.js`, inside `tryLatch`, after the grab): a flip or spin that
**finished** before the deck caught the rail banks here at land()'s own
completion margins — spin pays when `|rot| ≥ |spin| − 35 − padDeg`, flip when
`|flipRot| ≥ 300 − padDeg` (same constants, same `padDeg = rig.land × RIG_LAND`
survive-margin as the concrete landing). Kickflip-to-rail and 360-to-rail now
double-score — the genre's rail-approach verbs.

The rail stays a **forgiving catch**: a rotation *still turning* when the rail
arrives neither pays nor bails — it just rides the rail. Hard concrete bails a
short rotation (that all-or-nothing law lives in `land()` and is untouched), so
the rail reads as the softer surface it is. Honest residual, recorded below: the
rail forgiving an unfinished rotation differs from concrete bailing one — a
deliberate, faithful soft-catch, not the concrete bail law.

The witness line (score 19280) and the searched line (21940) are byte-identical
across this change — the attract never flips or spins into a rail, so the added
payout is a player-only verb. `grindcheck` adds four laws (flip-latch pays Flip,
spin-latch pays Spin, the forgiving rail pays neither for a short rotation, a
bare ollie banks only the grind) plus a margin-source law; the `fliplatcheat`
mutant (the sim eats a finished board trick before the latch) dies on two red.

## The line pays its depth (#3941 slice 27): the SPOT payout rides the chain

Slice 21 paid the sentence raw 600. In a flagship economy where witness lines
score ~19k and the searched line ~22k, a flat 600 is one wink — late-game
economy treated the park's signature sentence as pocket change. It no longer
does: the SPOT payout multiplies by the line that carries it.

New law (`sim.js`, at the payout): `pts = SPOT_LINE_PTS × min(max(1,
chain.length), UNIQUE_MULT_CAP)` — the unique tricks already standing in the
live chain at the manual tick, capped at the chain bank's own ×10. The grind
verb (the sentence's own latch) is always in that chain, so the **bare**
sentence pays exactly ×1 = the old raw 600 — every slice-21 economy number,
the chip prompts and both attract reference scores stay whole (probed: the
witness and searched bots never even arm the spot; witness 19280 / searched
21940 byte-identical). A grab re-pressed into the stair latch (slice 25's
verb) is depth ×2 = **+1200**; add a finished flip or spin (slice 26's verbs)
and the sentence pays ×3; twelve-deep pays the cap.

The multiplier counts **chain depth only** — stance ×1.25 and spell ×2 still
never touch the raw sentence (the gem-run law survives, pinned both ways).
Honest money: the sim grows `spotPts` (what the sentence actually paid, 0
until it does); the gold chip prints `SPOT LINE ✓ +<spotPts>` and the run
card prints `result.spotPts` — read = commit, never a constant.

Honest residual: the pre-pay prompts (`SPOT · GRIND IT → LAND OUT +600`,
`SPOT · LAND IT → MANUAL +600`) name the **floor**, not the prospective depth
— the line can still grow after the prompt arms, so a live prospective number
would over-promise in the other direction. The number you're owed is the one
the gold chip prints when the manual lands. `RUN_V` 10→11 (`spotPts` integer
law; v10 packs, truncations and junk refuse resume). `grindcheck` adds six
laws (depth ×k, cap ×10, bare = raw 600, spotPts honesty, spell/stance
exempt, grab-deepen +1200 seed-invariant, chip/card print the paid number)
and six mutants — `spotscal` (scale never rides), `spotdepth` (floor inflated
to ×2), `spotcap` (uncapped), `spotvis` (paid money hidden from state),
`spotchip`/`spotcard` (constants back on the screen) — each dies alone; the
slice-21 `spotpay` plant moved to the rewritten line (`s.score += pts`,
#4212 lesson).

## Cameras and the run replay (#3225)




Three cam modes, hard cuts between them (smoothing lives *inside* a mode;
crossing is a snap + white flash + FOV punch — the Tony Hawk transition
grammar):

- **chase** — the everyday cam (FOV 72).
- **action** — low, close, side-offset, FOV 96 while grinding, on a manual, or
  airborne with a grab: the wide-angle + short-distance fisheye stretch.
- **replay** — after a run ends, the last 10 s of the line plays back on its
  own cam (closer, wider, slight side lead), half-speed while airborne.

The replay is *re-simulated*, not recorded pixels: the cabinet logs one packed
input word per played tick (`packIn`), and playback re-steps `step()` from the
same seed — `sim.js` is deterministic (`rng` derives from state), so the replay
is byte-identical to the live run. `grindcheck` proves it (hash-per-tick) and
kills a mutant that lies in the log. Attract runs get no replay; Space/tap
skips to the results; `state()` exposes `cam` + `replay: {i,n,pct}`.

Tail #3374 — the near-miss and the memory. `replayWorthy(ticks, lettersGot)`
(sim.js's pure law, which also owns REPLAY_MIN/MAX now): a run earns its
replay if it skated ≥ REPLAY_MIN ticks **or** banked ≥1 letter — a letters-in,
dead-at-1 s near-miss still watches its line, badged `NEAR MISS — LETTERS
COUNT`. And the plaza remembers its own: when a full-window line becomes the
session best (`betterLine`: score → letters → newer), its seed + pad log are
banked and attract re-rides it behind the title — re-simmed from the banked
seed, wrapping at the log's own end (how the run ended is not in the pads,
so the wrap keys off log length, not the sim). No history yet? The bot line
keeps attract as it always was. Contract gains `best`, `bestLog`,
`attractLine`, `replay.near`. Memory is per page-load, not per machine:
saving and sharing runs is still an open gap.

## Audio bed and landing weight (#3167)

`music.js` holds one original 16-step A-minor loop (bass · pentatonic riff ·
offbeat hats) and the land-thud law. The cabinet ticks the scheduler inside
`simTick`, so the groove follows the *sim* clock: pause stops it, the replay
path (which never calls `simTick`) stays silent, attract plays it at 60%
volume. Every landing adds a sine thud whose pitch falls and gain rises with
touchdown speed — bigger airs land heavier. `grindcheck` proves the laws
(well-formed voices, monotonic thud, cabinet wiring; mutant `bed`), `gcdrive`
proves it live (`bed` in `__grindTest.state()` runs in attract and stands
still through the replay).

## The concrete reads like concrete (#3233 tail)

Fine detail lives in the *texture*, not the vertex colors: the mesh grid is
0.8 m, so per-vertex noise bakes into flat blocks (the old "fine grain" was
the bug, not the cure). `makeConcreteTexture` bakes at 512 px / 4 m tiling
(128 texels/m, aniso 16): exposed-aggregate speckle, soft mottling, faint
polish/scuff arcs, hairline cracks and thin expansion joints; the same canvas
drives the bump map so the grit catches the raking sun. Vertex colors keep
only the broad strokes — depth cool-down, sun-warm decks, curvature AO
(`shadeAt`) and grind wear near rails — and stay deterministic. Visual only:
no sim, hash or pin changes.

**Phone-width HUD (#3233 tail).** The goal/trick banner (the widest string the
sim prints, `OFF THE MAP! SECRET SPOT +2500`) used to sit centred at `top-12`
and run straight through the top-left S-K-A-T-E checklist — and overflow both
edges on a 320px screen. On phones it now drops below the checklist (`top-40`),
insets from both edges and wraps (`inset-x-2 text-center whitespace-normal`);
the ROOF GRIND callout lowers to `top-[46%]` at `text-2xl`, and the combo/mult
lines lift past the tall score number. The `sm:` (≥640px) look is byte-unchanged.
`gcdrive` pins it: 8 legs assert zero banner×checklist overlap, zero horizontal
overflow and a score/clear-combo gap at 390px and 320px. Layout only — no sim,
hash or pin change.

## Waiting line (#3474): the run outlives the page

A live run writes `{v, ms, seed, mode, tick, sim, log}` to
`localStorage['grindcity.run.v1']` every 2 s of play (`saveCd` 120 ticks) and
again on `pagehide`/hidden — never while paused (#3476: a paused screen is not
a line in motion; the last live save stands). Come back and the attract offers
`LINE WAITS · {pts} PTS — R / TAP`; resuming continues the exact tick — and
because the sim is pure + seeded (rng lives in `state.rng`) it is not a
replay, it is the same ride. Resume flashes `RETURNED AT {mm:ss} · {pts} PTS`
through the sim's own `msg`/`msgT` channel (#3476 — the HUD shows what was
carried, and a snapshot taken right after resume is honest). Clearing is
total: `checkEnd` retires a finished line (a record is not a waiting one),
resume consumes it, `reset()` forgets it alongside the #3381 record, a line
older than `RUN_MAX_AGE_MS` (24 h) retires on read — store entry included —
and no-storage (private mode) degrades the offer to this-visit-only, never an
error.

The pack *is* the contract `snapshot()`; `restore(s)` (gameContract deep-copies
per #381, and `unpackRun` deep-copies too, so one pack may be restored any
number of times) drives it back into play. `validRun` is the `validBank` law
for a paused run: schema key-set equals today's `makeGame` — old-engine stores
refuse, bump `RUN_V` when sim state changes shape (2 = the `ms` stamp, #3476)
— plus a mandatory positive `ms` wall-clock stamp refused once older than
`RUN_MAX_AGE_MS`, `phase==='play' && !done && !won`, finite kinematics,
`log.length === tick` (the pad log spans the run exactly), pads 0..63 capped
at `RUN_MAX` (the 300 s free clock plus settle headroom). The finished-record
bank (`validBank`) caps at the same `RUN_MAX` (#3476 — a long free-skate line
that waited mid-run must find its record next visit); the shorter
`SHARE_MAX_TICKS` stays the *wire* cap: `encodeLine` refuses >2:00 lines, so
share codes remain short and long lines replay locally. A tumble mid-throttle
never overwrites a rideable save: `savePending` only packs a phase-`play`
state, so the store always holds the last skatable instant.

`grindcheck` pins the math — restore-then-continue hashes equal the
continuous line, double-restore identity (#381), `validRun` junk table, and
the cabinet wiring (mutants `restore`, `unpackclone`, `valid`, `runwire`, and
#3476's `runage` + `bankcap`). `grindlinedrive` makes the browser-only
claims. Note found en route: `step()`
attaches `airVXZ` (launch speed) lazily; `makeGame` now declares it — both
falsy at its single read site, behavior-identical — so the snapshot schema
sees every field the sim can carry.

## The lip catches (#3941 slice 28): the spot's ledge lip is now a grind

Slice 21 added two rails to THE SPOT — the diagonal `stair` rail (the intended
line) and the `ledge` lip along the stair-top edge. The lip was honest but
**picky**: it sits 0.65 m above the deck it caps (top y 1.85), and `tryLatch`
catches rails at ollie apex inside a symmetric ±0.42 m window — so the only way
to land on the lip was a peak-perfect pop that put the deck at y ≥ 1.43 right on
the lip line. Boards that reached the lip on a smaller ollie or on the way down
just fell past it. That made the ledge a decorative rail no line used.

New law (`sim.js`, the one vertical gate in `tryLatch`): a rail flagged `lip`
gets **extra downward reach** — `dyDown = GRIND_DY + LIP_DOWN` (0.42 + 0.30 =
0.72 m) — while every other rail keeps the symmetric ±0.42 m window exactly. A
board travelling along the lip within 0.72 m under its top drops the trucks onto
it and rides it, so ollie-ing off the ledge and meeting the lip — the genre's
own lip-grind entry — now catches. The lip opens the SPOT sentence (a `spot:true`
rail arms `spotArmed`), and slice 27's depth economy pays whatever line carries it.

Honest by construction: the reach is `LIP_DOWN`, not unlimited (0.80 m under the
lip still misses — the lip stays a precise lip, not a catch-all); the catch is
still an ollie verb (a grounded roll never auto-grinds — rails need air, the
along-rail speed gate is untouched); the extension is lip-only (a non-lip rail
keeps ±GRIND_DY); and `park.js` flags exactly one rail `lip: true` (the ledge).
Player-only verb: neither attract line ever reaches the spot (slice 21 honesty),
so the frozen witness 19280 / searched 21940 lines are structurally untouched by
this reach — grindcheck proves both bots never latch the ledge and both scores
hold. The `stair` rail stays the tighter, higher-saturation line; the lip is the
forgiving alternate the park's signature spot always wanted.

Harness: `npm run grindcheck` (+8 slice-28 laws — the descent catch past the old
0.42 floor, the bounded 0.72 ceiling, lip-only symmetry vs the stair, grounded
no-auto-grind, perpendicular no-catch, lip-arms-the-sentence vs plaza, player-only
witness preservation, and the one-place source/park law) and one mutant `lipcatch`
(the lip branch dropped → back to picky → dies on three red). No RUN_V change: the
sim state is unchanged (only latch geometry moved), so every stored line and replay
resumes as-is.

## Push off (#3941 slice 29): the plazas have a verb (#3406)

Jon's playtest from his iPhone (#3406): *"need more inherent momentum. i kinda
stall out."* The park says why: pump needs a transition (`slope > 0.18`), and
the plazas have none — so every line crossing flat ground bled toward the
CRUISE_MIN 2.2 m/s crawl (the QA fix for the dead-stop case, #3414) and the
only way back to speed was to find a slope. Between features, the game felt
like it was fighting you.

New verb (`sim.js`, grounded branch): **on flat ground (gm < 0.18) a held
crouch is a kick-push** — `PUSH_GAIN` 1.0 m/s², capped at `PUSH_CAP` 6.5 m/s.
The domains are disjoint by construction: pump needs `slope > 0.18` and
`|slope| ≤ gm`, so a crouch on flat can only ever be a push, and a crouch on
the transition can only ever be a pump — one crouch, one verb, no double dip.
The cap is the honest part: nobody kicks efficiently at 7 m/s, and push is how
you *earn* back cruise speed, not free MAXV. Off mid-manual (a tail balance
has no foot free to kick); off in the air (B is grab/flip there). The slice-20
roll wink rides the gain exactly like the pump — nicer wheels push harder.

The reciting bots learned it (`planner.js`): a stalled crawl below 5 m/s on
flat, grounded, non-grind ground gets kicks. The witness line still scores
EXACTLY **19280** with the same win shape (zero bails, one revert) and
finishes at tick **1203** instead of 1286 — the attract now *shows* the
momentum instead of the stall.

Deliberately NOT included: loosening the bleed (`ROLL`/`CARVE`). A global carry
moves every arrival speed the thinking attract's commit-bar and letter corridor
were calibrated against — measured on seed 7: the richer physics makes the
searcher commit a bigger gap flip (lands fast, fine), the second launch off the
far deck then slams the uphill at 0.8 m/s, and the recovery crawl past the
horizon loses letter A and the run. That is a re-grind of the search's value
law (see "Honest gaps"), not a tweak — the verb is the shipped fix.

Harness: `npm run grindcheck` (+9 slice-29 laws — the flat gain seed-invariant,
the cap and above-cap silence, the byte-identical steep-face coast, manual and
air exclusion, the roll-wink on push, the one-place source law, the frozen-score
faster-line witness, the byte-identical searched line, and all five signature
loops clean) and six mutants (`pushoff`, `pushcap`, `pushslope`, `pushmanual`,
`pushroll`, `pushwitness`). One existing law re-grounded: slice 20's ROLL twin
read the twins' speeds at a fixed tick of a long chaotic route; the push shifted
that phase, so the pump-vs-barefoot comparison now climbs the far pipe wall
head-on (uniform gm, pump-only domain) — same law, deterministic probe. No
RUN_V change (no new sim state).

## Teach the push (#3941 slice 30): the verb gets its name

Slice 29 put the kick-push under the board; nobody taught it. Riders either
found it by accident or never found it — the discoverability half of #3406.
This slice names it: the coach gains a seventh beat, `HOLD B ON FLAT — PUSH
OFF`, spoken at its honest moment — the stalled flat: `rolling && |slope| <
0.18 && speed < 5` (`coach.js`, gate last). Never over-promised: the sim
grants the kick to any grounded crouch below `PUSH_CAP` 6.5, so every moment
the chip names is a moment the board gains speed (read = commit).

Strictly additive: the push gate sits LAST in `pickHint`, so no beat that
already had a chip loses one — the ollie corridor, pump slope, hanging air,
falling manual, armed spot and live rail all keep their moments (law pins the
priority with every older gate open). Earned-quiet like every beat: doing it
(`markBeat('push')` on a held B on the flat, player pad) retires it.

Attract teaches it where it is real: `push` joins `DEMO_BASE`, because every
loop teaching still runs (v0/v2/v4/v5 — `teachOn`) rides the planner pad and
really kicks its crawls — measured: the word is performed AND shown past its
0.83 s readable floor on all four loops, five seeds, zero bails (the spawn
crawl alone lights it by tick ~50). The card, tally, pitch-walking ping and
both seal strings grow SIX→SEVEN; loop 5 still signs `ALL SEVEN IN ONE LINE`
every seed (push stamped at its spawn crawl). Loop v3 sometimes coasts a long
flat while holding pump across the bottom and gets pushed by accident —
teachOn never opens on v3, so the thinker never gets promised a verb it
never kicks on purpose (the searcher's own carry stays honest gap #1's
re-grind). *(Both clauses since amended: slice 31 shipped the carry; slice
32 teaches the thinker to kick on purpose — see "Thinker pushes" below.)*

No sim change: RUN_V 11 frozen, witness 19280/tick 1203 and searched
21940/tick 1428 byte-identical — a teacher touches presentation only.
Harness: `npm run grindcheck` (+8 slice-30 laws — the gate truth-table, the
strict-additivity priority, never-over-promised source economy, the honest
seven-word card, taught-loops-kick-and-show ×4 loops ×5 seeds, the v3
accident-but-never-promised honesty, cabinet wiring on both pads, and the
frozen-lines-present law) and four mutants (`pushchip`, `pushbase`,
`pushearn`, `sealword`); `teachbeats` re-armed (its `HINTS.every` replace
was set-equivalent to `DEMO_BEATS` — it now shrinks to `DEMO_BASE`). The
store codec grows additively (`push` rides `grindcity.hints.v1`; old stores
stay honest).
## Soft landings (#3941 slice 31): the carry ships, the searcher pays for it

Slice 29 gave the plazas a verb and deferred the *other* half of #3406 ("need
more inherent momentum") with a promise: a looser bleed rides as an honest
residual until the thinking attract's value law is re-grounded. This slice is
that re-grind — and the carry ships with it.

**The carry.** `ROLL` halves: 0.045 → 0.0225 (one place, `sim.js`). Flat
ground keeps speed instead of leaking it: a one-second coast at cruise 6.5
keeps 97.7% of it where it kept 95.6%, and the stalled-crawl stretches
between features shrink again without touching a button. `CARVE` stays:
turn-drag is steering authority, and loosening both verbs at once re-rolls
the pipe lines past what one slice can honestly re-prove (honest residual).
The witness line absorbs it as a shape-frozen pin: **19380** (the richer
arrival pays +100 more air on the far wall) at tick **1103** — 100 ticks
sooner than slice 29, for the same scripted line.

**Why the searcher had to move.** Measured at the gap decision (seed 7,
window tick ~278): with the carry, the greedy off=0 flip line lands forward
and clears the trench, and its landing *reverts* — a four-trick chain banks
**+2450 more** than the letter-carrying off=6 line. At the old letter weight
(+400) the chain outbid letter E, the line swept past the letter… and a run
that misses E can never collect the +2500 S-K-A-T-E goal + 10000 win. The
old law priced letters as on-tick curiosities; letters are *win gates*.

**The re-grounded value law** (`search.js`, four changes at once):
- `LETTER_FUTURE` 3000 — a letter seen in a rollout costs what it gates:
  (2500 goal + 10000 win)/5 = 2500 marginal share, +50 on-tick, plus the
  honest recovery uncertainty the horizon cannot see.
- **Soft-landing debt**: a touchdown rotated more than `SOFT_SWING` 30° away
  from the direction the rollout started pointing owes its swing-back ticks
  at the sim's own air-rotation rate (340°/s) × `LAND_K` 40 pts — landing
  badly breaks chains and pumping, so an owed tick costs more than a ridden
  one. The seed-7 crash arrived at 172° — 25 owed ticks, ~1000 pts, gone.
- **Wider horizon**: the post-landing view opens 150 → 240 ticks (gap/coping
  `hz` 220 → 320). Narrow it back and the searcher loses the win outright
  (measured: 9272/timeout at post 100) — the second launch and the letters
  it feeds or starves now sit inside the commit's sight.
- **Proof == execution.** A committed schedule's first word now fires ON the
  commit tick. It used to wait one tick: the rollout popped the board from
  z=1.74 and proved the gap; the live pop happened a tick lower, and under
  the carry that one tick landed the board rolled-back short of the trench —
  PROVEN AIR silently voided. Searchers can no more cheat their own proof
  than their own physics.

The new searched line: commits the off=6 flip (the candidate whose rollout
*reports* letter E), banks Flip+Gap+E+K+A, lands soft (widest touchdown
swing < 30°), and wins at **20702/tick 1140** — fewer points than the old
greedy 21940 by design: the letter line gives up chain depth and buys the
win path. Zero bails, five seeds, seed-invariant. (Tick is 1089 as of slice
32 — the score pin holds, the clock shortened; see *Thinker pushes* below.)

Harness: `npm run grindcheck` (+7 slice-31 laws — carry twin + one-place
source, letter-share unit on the exported `searchValue`, swing-debt units
(`landOwe`), proof-is-execution (first word rides its commit tick, ollie in
the same step), letters-over-chains commit (off=6 flip, E banked, win,
seed-invariant ×5), soft-touchdown consistency on the live v3 line, and the
load-bearing horizon) and five mutants (`carryroll`, `skewsched`,
`lettercheap`, `softowe`, `postnarrow`). Slice-29's "searched byte-identical"
honesty law is retired by design and replaced by the 20702/1140 pin (since
slice 32: 20702/1089); the slice-29 witness law keeps its shape at
19380/1103.

## Thinker pushes (#3941 slice 32): the attract rides the verb it names

Slice 29 gave the sim push; slice 30 named it on the chip. The thinking
attract still never kicked *on purpose* — its honest gap, since the day it
opened: `drive()` mirrors the planner's steering, pump and grind balance,
and it mirrored everything **except** planner's slice-29 push press. Every
candidate and every base was therefore priced on a line that crawls the
plazas before the pump catches — and a probe through the exported value law
confirmed nothing was there to commit: at every flat the searched line meets,
a push gains Δvalue ≈ +3 against the commit margin of 40 (the line crosses
most flats at 6–10 m/s, above the cap; where it is slow, the payoff is
carry, not a trick). Push was never missing from the *search* because push
is not a trick to search — it is a drive law the mirror dropped.

**The fix is one line** (`search.js`, `drive()`): press B where planner
presses — `|lastSlope| < 0.18 && speed < 5 && grounded`, verbatim from
planner's push press, placed right after the pump gate. The gates stay
disjoint (`x > 0.18` vs `|x| < 0.18`: one crouch, one verb), the teaching
speed matches the coach chip's gate (slice 30's `speed < 5` — one verb,
three modules, one number), and every kick the sim grants is pressed
(`|lastSlope| ≤ gm`). The residual is the planner's own: exactly one press
per line lands on a cross-slope where the board refuses to kick — the
`|slope|` view cannot see magnitude, and a press at a refusal costs nothing.

**What the line gained.** Physics untouched (witness byte-frozen at
**19380/tick 1103**), score untouched: **20702** on every seed — but the
THINKING rider now audibly crouches and kicks off the stalled drop-in plaza
(**83 granted kick-ticks** a run, plaza leaves at **4.62 m/s** where it used
to crawl out at 3.75), and the line finishes at **tick 1089 — 51 ticks
earlier**, beating the frozen witness clock for the first time. The cabinet's
own pad-poll predicate (`demoMark('push')` — held B, flat, grounded, under
the cap) fires on the v3 line, so the attract demonstrates the verb the chip
names: read = ride, now from the inside. Zero bails, five seeds,
seed-invariant. Push never joins the *candidate* space — the search has no
reason to: a kick priced from inside a rollout is already in every base, and
choosing when to crouch is the drive law's earned route knowledge, exactly
like pump.

Harness: `npm run grindcheck` (+6 slice-32 laws — mirror real (planner line
+ pump gate + tick order), three-module teaching speed, never-over-promise
(0 presses at or above 5, five seeds), the kick load-bearing (80+ granted
ticks, plaza exit ≥ 4.5, 20702/t1089 win), the thinker earns its own word,
and the grounded mirror) and two mutants (`thinkpush` deletes the line,
`thinkfast` loosens the teaching speed). `thinkair` (deleting the air gate)
was tried and **dropped as redundant**: v3 never flies low and slow over
dead flat, so the un-gated press is invisible on every seed — slice 31's
reach-clause lesson again; the grounded law stays as the structural pin. The
searched pin moves with the clock: **20702/tick 1089**, re-grounded honestly
(score identical; the mirror shortened the line, physics untouched).

## Released carve (#3941 slice 33): the brake is the board's, not the park's

Slice 31 halved ROLL and held `CARVE` 0.10 as the honest residual (one physics
factor per re-grind). Measured before code this slice, that residual was the
pipe lines' biggest bill: CARVE burned **4.37 m/s off the witness line** per
run and **2.41 m/s off the v3 pipe leg alone** — a parking-meter tax on merely
steering a line, when real carving brakes ON PURPOSE (a skater slashes across
the deck to kill speed; 0.10 was picked before the carry existed). Slice 33
spends the residual:

- **sim.js — CARVE 0.10 → 0.05** (exported, plus `TURN` for the mirror). One
  factor, halved, slice-31's precedent. The brake stays alive: a one-second
  full-lock slash from 8 m/s still bleeds 1.05 m/s (~5× the coast) — pinned.
- **search.js — the searcher sees the bill.** `rollout` gains a fact: `burn`,
  the exact m/s its steering scrubs (the sim's own drag quantity,
  `CARVE·|turn|·min(v,8)` over ground ticks). The value law charges
  `SCRUB_K = 250` pts per m/s braked BEYOND the base line (soft-owe's shape:
  a future cost the horizon truncates, priced). Derivation, measured: 2.19 m/s
  of held carry cut the witness clock by 68 ticks (~31 t/m/s at ~16 pts/tick
  ⇒ ~500 pts per held m/s; the horizon already sees half through pts/disp).
  Braking up to the base is free; with no reference line the whole burn is
  excess. Margins re-measured: the gap commit still clears the runner-up by
  ≥58 pts after the charge — the law bites, it never vetoes a trick.
- **Pins re-grounded honestly** (any planner/search/sim change re-bases both,
  with reason): **witness 19380/tick 1035** (was 1103), **searched
  20702/tick 1023** (was 1089). Scores byte-identical — fixed trick amounts;
  the released brake buys 68/66 ticks of CLOCK and zero points. Five seeds,
  sp51 unchanged (push domain untouched), commits unchanged (gap t263,
  manual t332) — the priced brake never distorted a decision.
- **Routes use the new verb** (planner, loop-scoped; pins and v0 byte-stable):
  with wider turn radii the showcase lines needed the brake the sim now makes
  cheap. v2 rides its manuals out (WP-steer no longer spins a Manual180 into
  an unrecoverable reversed heading at the far wall); v5 slashes before the
  plaza turn (>5.8 east leg, threshold band 5.4–6.2 all latch) and before the
  far wall (>7.5 pipe leg), and its exit waypoint aims THROUGH letter A. All
  six attract loops win, five seeds, zero bails, the SPOT sentence intact.

Harness: `npm run grindcheck` +6 slice-33 laws (halved-in-one-place, the brake
is alive, coast-is-not-braking, excess-scrub arithmetic, the bill fires on the
live line, carry-the-pins, decisions-unchanged) + 3 mutants (`carvehalve`
back-rates the constant, `carveburn` mutes the charge, `burnfact` zeroes the
rollout fact). Existing pin laws re-grounded at the sites named in the diff.

## Rack silhouettes (#3941 slice 34): the whole wall hangs brands

#4173 gave the deck rack its marks; the honest gap since was that helm, pad and
skate rows still shared one silhouette per slot — the swim cap read like the
halo, the hi-top like the court king. This slice extends the doctrine to the
whole wall: `HELM_ROWS`, `PAD_ROWS` and `SKATE_ROWS` (next to `DECK_MARKS` in
the cabinet) key every paid row on the three late racks to its own shape at
24px. The paint law is unchanged — each body fills from the row's OWN catalog
fields (`hx(g.color)`, the sole, the metal glint); only the SILHOUETTE is the
brand's, and the born-wearing rows ride the slot default exactly as PLAIN
wears no mark. Helms: CRANIUM keel + twin vents + riveted brim, SWIM a brimless
skullcap (the brim bar is the whole tell), BUCKET a flat-top flowerpot with a
bail handle, HALO a ring floating over the dome. Pads: SHELL one long plate to
the ankle, KNEES a round hard cap with twin straps, CRASH hazard chevrons on
both blocks, FULL KIT a third (elbow) pad and vents. Skates: FOAM puffy collar
+ swoosh, HIWAY and COURT hi-tops that climb past the sock-boot line (the
court adds its padded ankle circle and crossed laces in its own sole-red),
FLATS a low profile with a gold toe cap.

Presentation by construction: RUN_V stays 11, the sim still hears nothing of
the wardrobe, and the rig units still come only from the `st` vectors — both
pins byte-stable. Harness: +5 slice-34 laws (paid ids key rows / basics don't,
the rack hangs it — GearIcon calls each row's shape with the honest fallback —
the shapes say their names, pairwise-distinct + honest paint, physics frozen)
and three mutants (`helmrows`, `padrows`, `skaterows`). The lesson this slice
re-earned: a regex law passes while the browser throws — the maps hold
functions, and `MAP[id] || default` renders the FUNCTION as a React child.
grindshopdrive caught it (`Functions are not valid as a React child` + the
#4121 preview law); the consumption law now pins the call-site shape
(`MAP[id] ? MAP[id](g) : default`) so the tooth returns.

## Wall plant (#3941 slice 35): the steep walls are verbs

Gap first, honest: since the drop-in, the park's walls were a dead surface.
Climb a bowl rim or the south quarterpipe and gravity takes the whole toll
back — the higher you rode, the more you paid, and nothing rewarded the ride.
The SSX-era answer to *what do you do on a wall* is one word: plant.

`step()`'s ollie branch splits. Press A while grounded with `slope ≥
PLANT_SLOPE` (0.70 — steeper than any carve: the south quarterpipe peaks
near 0.86, bowl rims run steeper still, while the pipe walls top at ~0.56
and the kicker at ~0.63, so every lip the bot pops stays an ollie) and
`speed ≥ PLANT_SPEED` (3.0 — you drive into a wall; a crawl is not a plant).
The board plants: the **climb converts** — `vy = OLLIE_VY + 0.9·speed·slope
+ rig pop` (the ollie keeps only `0.16·speed`) — and the horizontal ride pays
for the height (`speed ×PLANT_KEEP` 0.45). Off the wall: a pump-fed quarterpipe
climb plants 2.85 m/s faster than a flat pop and catches MEGA AIR on the way
down.

Money like every other trick: `WallPlant` pays at a **clean landing** (a bail
returns from `land()` above the payout line) — raw `120 + 30·speed·slope`,
through the single `pay()` choke so stance ×1.25 and the spell ×2 ride it,
read = commit. It joins the chain, funds the SPECIAL meter, and counts as a
landed trick for the Revert when the landing is still rolling on a transition
— the rarest form, because the plant's own pop usually carries the rider over
the crest (recorded honest below). Paid decks raise it (rig pop rides the
convert: +0.40 exact at the crown).

No new persistent state — the plant rides `airTrick` (`plant`, `plantPts`), so
**RUN_V 11, both pins and the replay wire stay frozen**: witness v0
19380/t1035 and searched v3 20702/t1023 byte-identical on all five seeds, and
`plant` never appears in any attract line (grindcheck pins it). The coach
gains its eighth beat, `A ON THE WALL — PLANT = BIG AIR`, gated last
(slice-30 doctrine — strictly additive) and mirroring the sim gate verbatim,
earned-quiet on the `plant:paid` commit, not the launch press. The demo set
does NOT teach it: no attract loop rides a 0.70 wall, so no loop may name it
(slice 13's honesty law). The stick thuds (`plant`), the payout pops
(`plant:paid`) — the convert you can hear.

## Named grabs (#3941 slice 36): the four poses learn who called them

Since slice 10 hung four silhouettes in the pose library, the game picked
which one you wore by trick-counter roulette (`grips[s.stats.tricks % 4]`):
the rider reached, the rider saw Indy, and the chain paid "Indy" whether they
meant it or not. The classics let you CHOOSE the grab with a direction
modifier at the reach (THPS, 1999); so does the board now. Hold UP through A
and the back arches (Method), LEFT points the nose (Nosegrab), RIGHT tucks
the knee (Melon), and a plain A stays Indy — the genre default, so nobody's
muscle memory is in debt. The press tick says `{NAME} GRAB` on the msg wire:
the grab is named while you hold it, not just paid at the concrete. Names are
grips, not travel — switch stance never flips them. Physics stay frozen:
every name pays `TRICK_PTS.Grab` alike through the one `pay()` choke
(authorship, not economy), witness/searched pins byte-identical on five
seeds, RUN_V 11. The read=commit law spans the module line: the names the
naming ternary can throw are EXACTLY the keys `GRAB_POSES` draws — the
silhouette on screen is the name in the chain, both directions.

Proof: `grindcheck` +6 laws, +4 mutants (`grabname` — the roulette reborn as
one constant; `grabswap` — left/right trade places; `grabscore` — names start
costing money; `grabsay` — the reach goes mute). The browser leg is
`npm run grindgrabdrive`: real Chrome, real keys — a direction held through a
real Space press in the air commits ITS name (`state.airGrab`), the HUD msg
line prints `{NAME} GRAB` while the air holds, the bank pays ≥ the grab's own
price, bail and restart ride on, zero page errors.

## Hold to spin (#3941 slice 37): big airs finally get asked for

The park always HAD the air time: with `G = 9.8·1.35` and a 340°/s spin rate,
any launch leaving the ground at vy ≳ 7 m/s hangs long enough for 360° and
more — kicker and plant airs reach 11+. What it never had was the ASK:
`spin = steer·180` was hard-wired at both takeoff sites and the air loop just
rotated to that fixed target, so every 40-point 180 was a law of physics, not
a choice. THPS (1999) drives rotation with a HELD direction — keep holding and
the board keeps turning, release and the commit freezes. The board now does
too: steer held CONTINUOUSLY toward the committed spin survives the half-turn
boundary and the target grows another 180 (then another — 540, 720, whatever
the air holds), the HUD speaks `360!` / `540!` on the msg wire at the moment
of commitment, and a released or reversed steer puts the hold down for the rest
of that air. The trick is named and priced by half-turns through the one
`pay()` choke: `Spin 360` pays 2× base, `Spin 540` 3×, with switch and spell
riding it like every other trick (read = commit, #3233). `n = 1` keeps the old
bytes exactly — name `Spin`, price 40 — so a tap commits, freezes and pays the
pre-slice trick. The risk comes free from the law the park already had: land
short of the GROWN target by more than the existing 35° (+ rig pad) and the
same `BAILED — landed it short` fires; concrete never softens, and rails stay
the forgiving catch they are (#4218's posture — a rotation still turning when
the rail arrives neither pays nor bails, rides the rail). SWITCH keeps its 180:
`landsSwitch` keys on `|spin| === 180`, so a 360 lands regular — like the
genre.

**Player-only by construction, pins frozen.** The attract bots steer toward
waypoints in the air, and a spin rotates the heading at 340°/s: by the time
`rot` reaches the boundary, the waypoint error has REVERSED against the spin
direction, so the bots' own steer kills `hold` before the extension tick —
structurally, not by luck. Witness 19380/t1035 and searched 20702/t1023 are
byte-identical on five seeds with `spin:extend` counted zero across every loop,
and RUN_V stays 11 (the added `hold` flag is transient — packs resume with the
old tap semantics by definition).

Proof: `grindcheck` +10 laws — gate shape (one block, both commit sites carry
`hold`), tap-pays-old-bytes, live extension wire (`spin:extend` + `360!`),
release-freeze, reverse-kill, flat-pop bail risk, economy through `pay()` with
stance, switch exclusion, one helper pair at BOTH pay sites (rail-pays-concrete
stays one law), and the player-only freeze itself. +5 mutants: `spinhold`
(release stops killing — tap semantics die), `spinext` (90° quarter-commits),
`spinprice` (growth goes free), `spinname` (sizes lose their word), `spinbnd`
(extend before the boundary). The browser leg is `npm run grindspindrive`:
real Chrome, real keys — tap commits `airSpin = 180` and freezes it clean;
hold grows the wire 180→360 mid-air with the HUD saying `360!`, and the same
short air bails on the grown commit; a plant air grows, releases and LANDS it
(plant + `Spin 360` in one chain); bail and restart ride on, zero page errors.

## Manual spin ladder (#3941 slice 38): the manual completes, holds, grows

The manual always HAD a rotation — steer captured in the first 0.6 s commits a
180° spin at 400°/s (`180/0.45`) — but the spin never STOPPED: a probe held A +
steer through the 5 s cap and the board turned 2321.8°, SIX AND A HALF
rotations, still named one `Manual180`. And naming was by the AUTHOR's claim,
not by physics: the searched attract line commits `Manual180` at tick 355 and
its manual ENDS at tick 359 — the board turned ~27° and still banked 120. Two
lies in one verb: unbounded rotation, and pay by promise. Slice 37's air grammar
is the twin, so the ground gets it too. Rotation now COMPLETES its committed
target and clamps exactly on the boundary; steer held CONTINUOUSLY toward the
spin survives the half-turn tick and the target grows another 180 — Manual180 →
Manual360 → Manual540 → Manual720, the HUD speaking `360!/540!/720!`
(`manual:extend`) while the board rolls; released or reversed steer puts the
hold down for the rest of that manual (re-pressing is forever too, exactly like
the air). The ladder stops at 720 — the air ladder's ceiling, its ground twin;
the classics never let a manual breakdance either. Pay counts COMPLETED
half-turns through the one `pay()` choke, anchored on the old bytes: `n = 1` is
the old Manual180 at exactly 120, `n = 0` the old Manual at 30, and the time
bonus (`t·70`) plus stance ×1.25 and spell ×2 ride it like every other trick
(read = commit, #3233). The chip can't over-promise: it renames when the board
has ACTUALLY turned each half-turn, `manualName/manualPts` still being the exact
pay formula. Commit timing, spin rate and the steer-capture window are
untouched, so every pre-slice tap spins and lands on identical trajectory
bytes. The searched line's 27° fake-180 now completes as an honest `Manual` —
pin 20702 → **20342** (−90 base ×4 chain multiplier), ticks unchanged at 1023:
the same ride, only the lie stopped paying. The witness never touches a manual,
so 19380/t1035 stands byte-identical.

**Player-only by construction, same proof shape as slice 37.** Bots home steer
toward waypoints; a ground spin reverses the waypoint error against itself, so
the bots' own steer kills `hold` before the boundary tick (and the schedules
never hold steer 0.8 s+ anyway). Witness and searched lines are byte-stable on
five seeds with `manual:extend` counted zero on both lines, and RUN_V stays 11
(`dir/target/rot/hold` are transient — packs resume with the tap law by
definition).

Proof: `grindcheck` +11 laws — gate shape (commit/kill/clamp/cap at ONE site,
`Manual180` anchor priced in exactly one helper), fake-180-dies (a released
mid-rotation manual pays Manual 30, never 120), completion-rename (chip flips
only at |rot| = 180, rot lands EXACTLY on the boundary), live extension wire +
`360!/540!/720!`, release-freeze, release-is-forever (re-press cannot re-arm),
reverse-kill, cap-at-720, economy through `pay()` with stance and the time
component, the `manualTarget` wire, and the player-only freeze. +6 mutants:
`manspinclamp` (over-spin returns), `manspinext` (extends go free),
`manspinhold` (release stops killing), `manspincap` (no ceiling), `manspinpay`
(claim-naming returns), `manspinwire` (the ask goes mute). Harness repair found
on the way: the sim's event list caps at 24 and long manual rides saturate it —
detectors that sample `events` must DRAIN them per tick the way index.jsx does
(#1170); the slice-38 laws drain, and slice 37's player-only loops (which were
blind past tick ~24) now drain too — the byte pins carried them before, they now
actually bite. Browser leg `npm run grindmanspin`: real Chrome, real keys — a
landing-press manual tapped clean completes 180 and never asks; held steer grows
the wire 180→360 with the HUD speaking `360!`, release finishes the 360 (chip
renames on completion) and 540 is never asked; reverse kills; zero page errors.

## Teach the ask (#3941 slice 39): the ladder gets its name

Slice 38 grew the ground ladder; nobody taught it (the honest gap it recorded:
"the coach names the manual but not the held-steer ask"). Slice 30 named the
push; this names the ask — `STEER + HOLD IN A MANUAL — 360!`, the ninth coach
beat (`manspin`), spoken at the manual's two honest windows and earned only when
the ladder actually grows.

- **The gate** (`coach.js`, placed LAST — slice-30 doctrine, strictly additive):
  `manual && (arm || hold-alive)`. ARM = the manual is uncommitted and still
  inside the steer-capture window (t < 0.6 s — measured: a press at ANY open tick
  latches, even k=20/t=0.334, and the spin still commits at t > 0.35 and
  completes). HOLD-ALIVE = the committed hold still buys the next half-turn
  (`manualHold && |manualTarget| < 720`). Read = commit both ways: the chip is
  up exactly when the named ask moves the board — a released steer shuts it the
  commit tick (TAP rider: open k=1..20, silent from k=21), the 720 cap shuts it
  while the steer is STILL held (the ceiling ends the ask, not the hand).
- **Earned-quiet**: retiring rides `manual:extend` — the paid half-turn, never
  the 180 commit alone. An un-followed beat never burns (slice 13 grammar): the
  plain manual opens the ask on arm and shuts it when the capture window dies;
  the next armed manual re-arms it. Persisted additively in
  `grindcity.hints.v1` (old stores stay honest stores).
- **Demo EXCLUDED** (slice-35 plant's live-only shape): the bots emit zero
  `manual:extend` (slice 38's player-only proof), so `manspin` joins no
  `LOOP_EXTRA`, `pickDemo` refuses it, and the seven-word watch-card is pinned
  byte-frozen — the attract never promises an extension it cannot ride.
- **Presentation by construction**: two additive wires `manualArm`/`manualHold`
  (mirrors of slice 38's `manualTarget`; `hashState` hashes the raw sim), so
  RUN_V stays 11, `packIn` is untouched, and both attract pins hold
  byte-identical — witness 19380/t1035, searched 20342/t1023 (re-proven inside
  the slice's own laws). The cabinet's live closer mirrors the gate verbatim;
  the chip retires on the earn, quiet forever after.
- **Harness**: +12 laws (beat+words, gate truth-table incl. junk totality,
  earned-quiet + codec, read=commit on the hold window incl. the cap-as-ceiling,
  released-ask shuts at commit, every-arm-tick honesty (press k=1/8/15/20 all
  commit and complete), re-arm unburned, strict additivity vs all eight older
  moments, cap mirror of `MANUAL_SPIN_MAX`, demo-refusal + card freeze, wires +
  frozen pins, cabinet earn/closer) and 7 mutants — `teachspin` (never speaks),
  `teacharm` (the commit window goes mute), `teachhold` (promises after
  release), `teachcap` (promises past 720), `teachwire` (the hold wire dies),
  `teachearn` (retires on nothing), `spintally` (the demo steals the word) —
  all die red, verified individually. grindcheck **539 laws / 175 mutants ALL
  GREEN**.
- **Browser leg** `npm run grindspincoach`: real Chrome, real keys, cold store —
  the chip's DOM text names the ask during the tap's arm window; the tap closes
  it at the commit tick with no `360!` and the beat unspent; the second (held)
  manual re-arms, extends to 360, and `flags.manspin` flips AT target 360 as
  the chip retires; a third manual stays silent while `360!` still speaks and
  the ladder still pays. 7/7, zero page errors.

## Teach the hold (#3941 slice 40): the thinker rides the ladder

Slice 38 grew the ground ladder; slice 39 named it. Both said the same honest
residual: the ask is LIVE-play-only — "no attract loop rides an extension (the
bots' waypoint steer kills the hold), so a watcher learns `360!` only by ear
from a bot's never-reaching line… That stays true until a planner learns to
hold — route work, not chip work." This is that route work: the THINKING rider
(v3) learned to hold, and the attract now speaks the whole ladder for real.

- **Schedule steer becomes authority** (`search.js`, `steerMerge`): a word that
  names a direction REPLACES the waypoint steer for that tick (drive() homes on
  the next waypoint and reverses against a held spin — slice 38's own proof of
  player-onlyness; an OR-merge could never survive it). Words that name no
  direction leave route steering untouched. One helper, merged at all three
  word-sites — rollout proof, live schedule overlay, commit word[0] — because
  the first build shipped proof-with-steer and execution-without: the line
  looked proved, rode blind, and lost 358 points. Proof IS execution (#3941
  slice 31) now extends to the steer channel.
- **The candidate space grows rungs** (`ladderSched`): A from `off`, steer at
  relative tick 1 through the last rung, A released when the final half-turn
  completes — rung arithmetic derived from the sim's own constants
  (`MANUAL_SPIN_RATE` 400°/s → 27 ticks per half-turn; commit ~21, rungs
  ~48/75/102, completions ~75/102/129). 360/540/720 × phases {0,2} × both
  dirs, beside the plain manuals (first-max keeps ties falling to the plainer,
  earlier schedule).
- **The manual horizon widens 110→240**: slice-31 doctrine — a commit must SEE
  its aftermath. At 110 the Manual720 bank hadn't even landed; the searcher was
  blind to the ride it was being offered.
- **The burn law re-grounded** (`rollout`): ticks where a manual is SPINNING
  are exempt from SCRUB_K pricing. The exemption is the slice-33 derivation
  applied honestly, not a tilt toward ladders: SCRUB_K prices the clock cost the
  horizon truncates, and the widened horizon now measures a ladder's clock
  inside the window (the ride's +253 ticks are visible in `pts`/`disp`/`ticks`
  themselves). Double-charging the visible half silently vetoed every ladder:
  measured, the proven 720 rode +984 pts over base and still LOST the value
  scan by 14 to the plain manual — burn 1.81 vs base 0.79 at ×250 per m/s.
  Exempt in base and candidates alike (symmetric; `burnblind` mutant dies).
- **What the attract now does, five seeds identical**: off the gap landing the
  searcher proves and commits the 720 — says `360!` `540!` `720!`, banks
  `Manual720` (+541 on seed 7) — and still wins: searched pin moves
  **20342/t1023 → 20602/t1276**. The economics: trick bank +483 (541 vs the
  old `Manual` 58), minus 223 — the rotated arrival lands the following
  chains' clock later. The ride PAYS 253 ticks for a trick; momentum is the
  currency, and here the trick is worth it. Witness (planner v0) stays
  19380/t1035, zero extends, byte-identical: the hold is route knowledge in
  the searcher, not physics. RUN_V stays 11; coach, card and watch-roster are
  untouched (v3 performs, teaches nothing — slice 13's gate stands, `manspin`
  stays out of LOOP_EXTRA and the seven-word card stays frozen).
- **Harness**: +7 laws (authority single-helper three sites + planner untaught;
  candidate-space shape + horizon; rung arithmetic from the sim constants;
  burn-exempt single-place + the committed ride's excess burn under 0.9 m/s
  with bank visible in-horizon; five-seed RIDES pin incl. zero spin:extend;
  the ear test — 360!/540!/720! spoken and every extend inside the committed
  schedule; sim-plumbing-free + witness classic). grindcheck **546 laws / 181
  mutants ALL GREEN** — six new: `holdsteal` (live overlay drops authority),
  `proofblind` (rollout drops it — the exact bug caught mid-build),
  `ladderblind` (horizon back to 110), `burnblind` (spin ticks re-charged),
  `laddercut` (steer windows shortened before each rung), `noladder` (rungs
  leave the space). A direction-flip mutant was tried and DROPPED: the park is
  steering-mirror-symmetric for this line (byte-identical score both ways) —
  never ship an undead mutant.

## Price the grabs (#3941 slice 41): the name the rider authors is the price

Slice 36 let the rider CHOOSE the grab — direction + A at the reach: UP Method,
LEFT Nosegrab, RIGHT Melon, plain Indy — but froze the economy flat: all four paid
`TRICK_PTS.Grab` alike, and its own honest-gap note recorded that "the classics
priced some grabs apart". This slice closes that half: the authored name IS the
payout, priced by the classic's own difficulty read on the four poses (GRAB_PTS
in `sim.js`):

| grab | ask | price |
|---|---|---|
| Indy | same-side reach — the genre default | 60 (= the legacy `Grab` floor) |
| Nosegrab | front hand across to the nose | 90 |
| Melon | back hand reaches ACROSS the body to the heel rail | 110 |
| Method | deep back arch, knees to chest — the showpiece | 140 |

The law shape: `grabPts(name)` pays at both grab-money sites — `land()` and the
rail latch (slice 25's seal keeps its moment, gains the rung) — and unknown names
fall back to `TRICK_PTS.Grab`, so the old 60 is permanently the floor. The press
tick still speaks the bare name (authorship moment); the paid toast speaks the
price at the moment it banks (`METHOD GRAB +140`) — read = commit, the chip never
promises what a bail could eat. The lip family (Feeble/Crooked, held-B on a rail)
is a different verb and keeps its own 70; no rung reuses their names.

Economy, not physics, provably: score feeds no law (chain mult counts unique
NAMES, pads bank per clean chain), so no tick moves anywhere. The searched line
catches no hand — 20602/t1276 survives byte-identical, five seeds. The planner
lines DO name grabs by their steer-at-press (slice 36 authorship reads them too):
v0/v1/v2/v4 ride one Melon, v5 one Nosegrab, so the witness pin re-grounds
19380 → **19530** (+50 raw Melon, ×3 line mult) at the SAME tick 1035 — the
re-ground itself is the physics-invariance proof. The help strip and the coach's
grab beat name the ladder; the attract teaches what the wallet now pays.

**Economy drift, honest:** run banks and shared `?line=` codes store pre-slice-41
scores for lines that now pay their grabs richer. Nothing corrupts — a re-ridden
line simply beats its stored score and updates the record (`beatsLine` recency
rules already handle it), and `RUN_V` stays 11 because no sim state grew.

Harness: grindcheck **551 laws / 184 mutants ALL GREEN** — five new (rung table
+ floor + fallback; landing event AND toast = rung price on all four rungs; the
priced SPOT seal on five real seeds; lip-family isolation; economy-not-physics),
the slice-36 economy-free law rewritten as the rung-pricing law (prices hardcoded
so a table edit dies, not just a lookup edit), and `grabscore`/`latcheat`
re-anchored to the `grabPts` pay site. New mutants: `flatgrab` (ladder collapses
to the floor), `methodflat` (Method pays Indy — the table-edit proof),
`toastnoprice` (the money word vanishes from the toast). Browser leg
`grindgrabdrive` grown to pin each rung's toast AND its banked ×2 rise with real
keys.



## Revert off the plant (#3941 slice 42): the wallride flows

Slice 35 gave the walls a verb and immediately made the plant *a landed trick
for the Revert* (slice 2's `landedTrick` includes `at.plant`), and its own
honest note admitted the combo was "rare in this park's geometry." The reason
was arithmetic, not luck: the plant buys its height with horizontal speed
(`speed *= PLANT_KEEP` at the press), so a pumped ~4 m/s climb leaves the wall
near **1.7 m/s** — and slice 2's revert roll-floor (`REVERT_SPEED` 4.0) then
charged that same bought speed a *second* time to allow the connective verb. A
real driven plant almost never reverts; only a staged fast one did (the slice-35
test parks the rider at 5 m/s by hand).

The classics revert a wallride on the *roll-off*, not at cruise speed. So slice
42 waives the floor **for plant landings only** (`plantOff = at && at.plant`):

```js
const plantOff = at !== null && at.plant === true
if (landedTrick && (plantOff || s.speed >= REVERT_SPEED) && isTransition(s.lastSlope)) { … }
```

Two rules keep it honest and local. The waiver keys on `at.plant`, so **every
other verb keeps the 4 m/s floor** — park a grabbed air on the same wall still
rolling and it pays no Revert (parking still earns nothing). And the shared
`isTransition` gate stays: the revert still needs a landing still on a climbing
face, so a plant cleared clean over the coping onto flat plaza never reverts. A
clean plant that touches the quarterpipe face now flows straight into
`REVERT +100` on top of `WALL PLANT +…` — the reader sees the bank it just
earned, read = commit.

Economy and feel, not physics: no `PLANT_*` constant moved, no attract line
plants, so the demo is untouched. Harness: grindcheck **555 laws / 186 mutants
ALL GREEN** — four new (the gate reads plant-only behind the shared transition;
the wallride pays WallPlant **and** Revert below the floor on five seeds; a
plain grab at the same sub-floor speed pays no revert; the fix is invisible to
the demo — witness **19530/t1035** rev 1 and searched **20602/t1276** rev 0
byte-identical with plant silent, five seeds). New mutants `plantnofloor`
(drop the waiver → the combo vanishes) and `floorforall` (waive the floor for
everything → parking reverts), each verified red.

**Still honest:** the attract still rides no plant, so neither verb is *shown*
in the demo — ~~the coach names the plant (slice 35) but never the plant→revert
combo~~ — **Closed by #3941 slice 43 (#4291):** the tenth beat names the glue at
the combo's own moments (see "Teach the glue" below). The attract *still* rides
no plant — the fix taught the player, not the demo; whether the v3 thinker ever
learns to plant is its own (pin-moving) question.


## Teach the glue (#3941 slice 43, #4291): the coach names the plant→revert

Slice 42 made plant→revert reliable, but the lesson said nothing about it: the
plant chip names the pop and the `REVERT +100` still arrived unadvertised. The
tenth beat closes that — `PLANT OFF THE WALL — REVERT`, gated at the two honest
moments of the combo it names. CLIMB: slice-35's own gate (grounded, slope
≥ 0.70, speed ≥ 3) with the plant already earned — the first steep wall still
teaches PLANT, every wall after it teaches the glue, so the wall's lesson
evolves with the rider. ARC: the board committed to a plant, seen through a new
presentation-channel mirror `airPlant` in `stateOf` (true only while
`airTrick.plant` is true — the exact flag slice 42's waiver pays by; RUN_V
stays 11, replay wire frozen, sim physics untouched).

Live-only, slice-39 doctrine: the id never joins `DEMO_BASE`/`LOOP_EXTRA`/
`DEMO_BEATS`, so `pickDemo` refuses it, the seven-word card is byte-frozen and
both attract lines are byte-stable (witness **19530/t1035** rev 1, searched
**20602/t1276** rev 0, plant silent, five seeds). The chip retires on the PAID
`revert` event (`markBeat`, which self-gates attract) — never the press; the
cabinet closer mirrors both gate moments so the ask never outlives its window.
Read = commit, in the other direction than slice 35: during the arc the verb is
*already payable* (slice 42 made the roll-off pay), so naming it mid-flight is
naming money — and the arc chip speaks BEFORE the landing banks it.

Harness: grindcheck **563 laws / 193 mutants ALL GREEN** — eight new (roster
tenth + honest words; gate truth-table incl. the plant-earned evolve and slow/
shallow/plain-air silence; earned-quiet + strict codec; mirror honesty incl. a
plain ollie's air never wearing the flag; read=commit — the staged plant lands
below the floor on the transition and banks plant+revert on five seeds, the
revert landing exact at the chip's close; cabinet wiring — paid-event retire,
closer, teach-gate roster, no demoMark, coach zero-import; demo byte-freeze).
Seven mutants `revertgain`/`revertclimb`/`revertarc`/`revertwire`/
`revertleak`/`revertmirror`/`revertstore`, each verified red. Browser: new
`grindrevertcoach` (real keys, dev 5178) proves on the PAGE the arc names the
glue before the payout, the flag flips with the REVERT HUD line as the chip
retires, and the second plant stays quiet while REVERT +100 still speaks — 5/5
twice; `grindgrabdrive` still 8/8. The plant press is a ~150 ms zone on the
wall (speed decays through 3 m/s) and CDP latency can spike past it — the leg
retries the SAME real drive and judges the attempt whose flags prove the plant,
keys staying real.

**Still honest:** the attract doesn't plant (no demo loop rides walls at plant
slope — slice-13's honesty law stands; teaching the player ≠ teaching the demo).
The revert chip on a first-run arc loses the first ~120 ms to nothing and the
descent to the manual beat while that lesson is still unearned — the priority
chain keeps the foundational verbs first; mid-run (grab/manual earned) the arc
is fully the glue's.

## Twice the flip (#3941 slice 43): the board catches, doubles pay

Until this slice `flipRot` ran at 1020°/s until the rider touched down: a long
air visibly over-rotated the board through a second (and third) turn while the
economy paid one `Flip +80`, and landing *mid*-second-rotation paid it anyway.
The classics COMPLETE a flip — one whole turn, and the board stops flat at the
catch — and price doubles as their own trick. Slice 43 writes the completion law
with the game's own hold idiom (slice 37 hold-to-spin, slice 38 manual ladder),
at 360° granularity — and one law, not three:

- **The catch.** Rotation clamps ON `360° × flipTurns` (`FLIP_DEG`, sim.js):
  the board stops flat mid-air and never over-rotates past the trick it gets
  paid for.
- **Hold asks.** B held CONTINUOUSLY from the kick extends the flip exactly
  once at the catch — `720!` on the announce — and caps there (`FLIP_MAX_TURNS`
  2, slice 38's ceiling doctrine at the turn): **Double Flip +160**, a distinct
  chain unique.
- **Release kills.** Letting B up before the catch freezes the demand at one
  turn for the whole air; a late re-press is dead (slice 38's kill law at flip
  granularity).
- **The margin rides the turns.** `land()` and the rail latch bail iff
  `|flipRot| < 360·turns − 60 − pad`: the single keeps today's exact 300−pad
  (`flipPts(1)=80`, `flipName(1)=Flip` — byte-identical economy), a demanded
  double asks 660−pad. Commit late and the second turn eats it — doubles are
  all-or-nothing like singles.

**Demo byte-stable:** the graded lines stay byte-identical — the searcher's
`popSched` still taps B for one word-tick and the witness line taps once and
latches (`flipF`) — so witness **19530/t1035** and searched **20602/t1276** are
byte-identical, five seeds, `flip:extend` never fires, `Double Flip` never
banks; RUN_V stays 11 and the `airFlipTurns` state tell is additive. The one
attract loop that holds B through the catch is the **FLIP loop (v1, #4307)**:
one bot-side press (the same `flipF` latch) and a hold branch in the gap-air
line that banks `Double Flip +160` and `720!` on the wire — a showcase line
re-grounded by its own law, with the two graded pins untouched.

Harness: grindcheck ALL GREEN (190 mutants) — seven new laws (one-site source
gate + single-economy identity; the catch clamps ON 360 and freezes; the hold
extends exactly once and banks `trick:Double Flip:1xx+`; the cap ×2; the
release-kill; the margin riding turns — 500° bails, 680° rides clean; the live
tell reads 1/2; five-seed demo byte-stability) and four new mutants
(`nocatch` over-rotation returns, `noextend` the double never pays, `holdnope`
the release stops killing the ask, `marginflat` a short double pays), each
verified red. Two existing probes re-grounded with reason, same laws, same
judged degrees: slice 20's pad-flip fake now carries `flipDir +1` like every
real rotating board (the catch clamps at 360), and slice 26's source-shape law
reads the margin in its turns form. Browser `grindflipdrive` 8/8 real keys:
tap stays single and lands clean, the hold grows 1→2 mid-air with `720!` and
banks the double on the wire, the re-press stays dead, bail/restart clean.

**Still honest:** the coach still has no flip beat (the DEMO word roster and
the seven-word card are untouched, so the flip chip does not repeat itself
anywhere), the graded lines never hold, and the FLIP loop alone carries the
whole ask twice over: the board clamps flat at the catch (the new visible verb)
and the double pays `Double Flip +160` — one hold, one announce, one double.
The catch in the other showcase lines stays flat too (the sim clamps any air at
360°/turns — the searched line's single flip visibly catches as well) — a
coach beat for the flip is still a player-only ask until a teaching slice
claims it. ~~until a teaching slice claims it~~ — **Claimed and shipped by
#3941 slice 45** (see "Teach the flip" below): with the FLIP loop's showcase
hold (#4307/#4314) showing the double in the attract and slice 45's chips
naming it live, both halves of slice 43's recorded gap have shipped.

## Teach the flip (#3941 slice 45): the ask names itself only when the air can pay it

Slice 43 shipped the catch and the double and recorded the discoverability gap:
no coach beat spoke either verb — flips were learn-by-falling. The classics'
teaching layer prompts a trick exactly when the current trick window is open,
and never prompts what the air can't pay (a demanded 720 that lands short is a
slam by slice 43's own law). This slice writes that layer as two honest
windows, computed in the sim from the SAME physics the commit pays by:

- **The tells (stateOf, presentation-additive — RUN_V stays 11):**
  `airFlipHold` (B continuous from the kick — the flag the catch extends off);
  `flipAsk` = flip un-pressed and a FULL turn still reaches its catch inside
  the projected air (`1020·t_land ≥ FLIP_DEG`); `dflipAsk` = the hold is
  alive, the ask stands at one turn, and a FULL second turn reaches the
  second catch (`1020·t_land ≥ FLIP_DEG·FLIP_MAX_TURNS − |flipRot|`).
  `t_land` projects onto the surface UNDER the board — the very contact test
  `land()` runs at this instant (`parkHeight(x,z)`), with G = 9.8·1.35.
- **Why the CATCH threshold, not the pay threshold:** payout sits at
  catch − FLIP_SLACK − pad, so the ask is strictly above money — the chip
  never names a flip the landing refuses, and under-promises where terrain is
  lucky (a bare pop downhill can complete a double the chip never blessed;
  that is the chip keeping its promise discipline, not a bug). The ask's
  death is the release lesson: hold past the true end and slice 43's
  all-or-nothing law eats it.
- **The beats (11th + 12th, `coach.js`, placed LAST — slice-30 doctrine):**
  `TAP B IN AIR — FLIP`, `HOLD B — DOUBLE FLIP`. Early air belongs to the
  grab beat until earned, falling air to the manual beat; the open face of a
  big air is the flip's to name. Earned-quiet at the BANK — the cabinet
  retires on `trick:Flip:` / `trick:Double Flip:` (paid events, plant:paid
  doctrine), never on the press or `flip:extend`. The store codec grows
  additively (`grindcity.hints.v1` keys `flip`,`dflip`; old stores stay
  honest stores).
- **Live-only, slice-39/43 doctrine:** neither id joins DEMO_BASE/LOOP_EXTRA/
  DEMO_BEATS — the chips are lessons, not showcase (the FLIP loop's attract
  hold is the bot's own press, #4307/#4314), the seven-word card is untouched,
  and witness **19530/t1035** + searched **20602/t1276** stay byte-identical
  (the tells are a read-view; the sim's behaviour never moved).

Harness: grindcheck ALL GREEN 578 laws — eight new (roster ELEVENTH+TWELFTH;
gate truth-table incl. the dead-hold silence on the double; live-only across
every loop extra; the ask-law IDENTITY re-derived tick-by-tick from park
height, vy and the doctrine constants spelled out in the check (G and the
1020°/s rate — a shared-constant mutant slips, a re-derived one does not);
"the ask pays what it names" — press at the LAST lit tick banks clean at six
pop heights, hold banks Double at four; the short air never promises a double
even where luck completes one; release kills the ask on the wire, re-press
dark; banked-earn + codec + never-on-press wiring). Seven new mutants
(`flipbeat`, `dflipbeat`, `askshort` (ask promises short of the catch),
`daskdead` (dead hold lights the double), `askwire` (the tell dies),
`noflipearn`, `nodflipearn`) each verified red — ALL MUTANTS CAUGHT 204/204.
Two existing roster laws re-ground with reason (slice 39/43 beat-count
assertions read `.at(-3)` / the grown id list — the seats are unchanged, the
tail grew). Browser `grindflipcoach` 5/5: the single chip names itself in real
DOM text before the money and retires on the bank; the double chip lights while
`dflipAsk` is live with `720!` spoken and banks its lesson; spent beats stay
silent while the verb still pays; zero page errors. Staging note: the double
ask lives ~150 ms at the front of the climb (the catch threshold is strict by
design) — a Node-side keyDown round-trip lands after it, so the hold press
rides the wire the frame the board is climbing (slice-37 press/release
channel; the gate behind it is pinned tick-exact in grindcheck).

**Still honest:** the ask projects onto the surface beneath the board AT THIS
INSTANT — a wall arriving underneath can end the air earlier than promised
(the 60°+pad catch-margin absorbs modest early landings; beyond it the press
would bail with or without the chip — the bail law is slice 43's and is
untouched). And the beats stay live-only lessons: the attract that holds is
the FLIP loop's showcase press (#4307/#4314), not the chip — no flip word
joins the card, so the demo and the coach never repeat each other.

## Cam as a solid body (#4316 slice 46): the camera never leaves the park

Jon's play feedback: the chase cam could end up **under** the park — below
the floor, inside ramps and bowls, looking up through the ground at the
skater, especially around transitions, bowls, drops and bails. Tony Hawk /
SSX fix it by treating the camera as a solid thing in the world. Because the
park is ONE analytic height field (painted == ridden), the fix is exact, not
approximated: `camClearance(x,y,z) = y − parkHeight(x,z) − CAM_MARGIN` is a
provable number, and one module owns the whole law — `camrig.js`:

- **NEVER UNDER** — after every pass, `camera.y ≥ parkHeight(x,z) + 0.9 m`
  on every tick, in every mode (chase, action/fisheye, replay, orbit,
  attract), after shake. Post-shake `clamp()` is the last word: the body
  outranks the effect.
- **SLIDE + RISE, no snaps** — when the ideal pose sits in geometry, march
  the skater→ideal line (coarse + binary refine) and place just before the
  block (slide closer); then lift at least MARGIN above the highest ground
  ANYWHERE on the line — inside a bowl that rim sits in the blocked span, so
  the shot clears the lip and looks down the transition, and the sight-line
  can never graze it either. The lift eases (3 m/s both ways); smoothed
  candidates ease back out on their own. A camCut (`k=1`) lands on an
  already-resolved pose, never below ground.
- **AIR** — the pose pulls back (up to +55 % at 4 m of rise) and tilts down
  at the projected landing: honest `tLand` off the live vy/height onto the
  surface ahead, using the sim's OWN exported gravity `G` — one parabola for
  physics and camera, pinned by a source law.
- **BAIL** — while `phase==='tumble'` the pose settles closer (−22 %) and
  higher (+0.9 m) behind the skater; control returns when the bail clock
  ends, and so does the settle.
- **SINGLE SOURCE** — `camPose()` is the only pose math: `index.jsx` renders
  it, `grindcamcheck` proves it; drift between proof and pixels is pinned
  red (no private `back = camMode` math may regrow).

Run `npm run grindcamcheck` (Node, ~2 s): the witness bot line rides 1800
ticks clear (letters 5/5 — the line really crosses the park), five FORCED
bails (bowl 5 m, halfpipe throat, trench floor, secret bowl, drop-in) tumble
with the camera above ground every tick and an eased lift, an 11-feature ×
12-heading × chase/action/replay sweep (6600 poses) stays clear, the pose
laws pin pullback/tilt/settle against the constants, and the clamp law buries
a camera in the bowl floor and watches it lifted. Kill-proven: remove the
clamp body → the row goes red at −1.30 m. Browser strip before/after on one
build (`?camrig=0` isolates the old path): halfpipe min clearance went from
**−0.95 m over 74 frames under** to 0; secret bowl −1.07 m/14 frames to 0.
`grindcamcheck` joins the `skate` scope (nightly + PR `static` ride it); the
strip itself lives on #4316 as the human pass.

**Still honest:** the camera body is a point with a margin, not a swept
sphere — steep rails (RAILS, ~0.7 m posts) and the skater rig itself aren't
obstacles the rig slides around; the margin absorbs both in practice, and the
sweep proves no frame under the SURFACE. The lift's ceiling (0.5 m) means a
skater dead-centre at the bowl floor keeps the camera lip-height, not crane
shots. And orbit (#3325) keeps its full sweep — near terrain its radius is
pulled in rather than blocked, so free-cam stays free.

> **#4343/#4369 update:** rails went solid (L4 below); the lift ceiling went
> depth-keyed — deep bowls frame past 0.5 m now (round 3 below); and the
> pull-in eases at PIN_RATE, so a rim sweep reads as a move, not a jitter.


- ~~**Recorded by #3941 slice 38, deliberately NOT closed:** the coach names the
  manual but not the held-steer ask~~ — **Closed by #3941 slice 39:** the ninth
  beat names the ask at its honest windows (arm + hold-alive), earns on the paid
  extend, and retires quiet (see "Teach the ask" above). ~~And the ask is
  LIVE-play-only: no attract loop rides an extension… That stays true until a
  planner learns to hold~~ — **Closed by #3941 slice 40:** the thinking attract
  holds and rides the whole ladder — `360! 540! 720!` banked Manual720, five
  seeds identical (see "Teach the hold" above). **Still honest:** the ground
  ladder caps at Manual720 (the air ceiling) — the classics' 5 s balance cap
  does the same work; a bigger ask would be a bigger number, not a bigger verb.
  And the classic loops still never hold (the planner recites waypoint lines —
  homed steer reverses against the spin), so the chip's teaching roster and the
  seven-word card stay exactly as slice 39 froze them; the ladder performs on
  v3 only, where nothing is taught from the card.
- **Recorded by #3941 slice 37 (the issue carried it since the slice-36
  wrap), deliberately NOT closed:** spins are named by SIZE (`Spin 360`,
  `Spin 540`) but not by direction — the classics price the same rotation
  frontside vs backside by which way the rider faces it. With a chase cam
  there is no canonical facing anchor in the repo's sources to derive FS/BS
  from, and an inverted naming law is worse than a named gap (the slice-37
  design note on #3941 records the rejection with reasons). The size ladder
  is the honest half.

- ~~**Open since #3941 slice 10, first recorded by this slice:** the pose
  library drew four grab silhouettes, but which name the HUD spoke and the
  chain paid was trick-counter roulette — nothing the rider did chose it.~~
   **Closed by #3941 slice 36:** direction + A authors the grab — UP Method,
   LEFT Nosegrab, RIGHT Melon, plain Indy — and the press names it while the
   air still holds (see “Named grabs” above). ~~**Still honest:** the classics
   priced some grabs apart and tagged them frontside/backside by the spin;
   here all four pay `TRICK_PTS.Grab` alike under one name — the naming is
   authorship, not economy, and the spin keeps its own line.~~ **Closed by
   #3941 slice 41:** the classics’ pricing half — the authored name now IS the
   price, INDY 60 < NOSEGRAB 90 < MELON 110 < METHOD 140 (see “Price the
   grabs” above). **Still honest:** frontside/backside tagging of grabs by the
   spin stays open — the slice-37 rejection (no canonical facing anchor under a
   chase cam) covers it, and the spin keeps its own line.
- ~~**Open since the drop-in, first recorded by this slice:** the walls paid
  nothing — climbing one was pure debt, and the game had no wall verb.~~
  **Closed by #3941 slice 35:** the WALL PLANT — A on a ≥0.70 wall at ≥3 m/s
  converts the climb into pop and pays it at a clean landing (see "Wall plant"
  above). ~~**Still honest:** the plant's pop usually carries the rider OVER
  the crest, so a Revert straight out of a plant needs the roll line's speed
  and a landing still climbing — legal and pinned, but rare in this park's
  geometry~~ — **Closed by #3941 slice 42:** the plant already paid its speed
  buying height (`speed *= PLANT_KEEP` leaves the wall near 1.7 m/s, under the
  4 m/s revert floor), so the floor is now waived for plant landings — the
  classic reverts a wallride on the roll-off, not at cruise speed. A clean
  plant that touches a climbing face flows into `REVERT +100` on every line.
  **Still honest:** the waiver is plant-only (every other verb keeps the floor)
  and the shared transition gate stays, so a plant cleared over the coping onto
  flat plaza still never reverts; and no attract loop rides plant-steep walls,
  so neither verb is *shown* in the demo — the coach chip names the plant, the
  plant→revert combo stays player-only.
- ~~**Open since #3941 slice 29:** the *inherent* half of #3406 — momentum you
  never touch a button for — is still the old bleed (`ROLL` 0.045/s, `CARVE`
  0.10).~~ **Closed by #3941 slice 31:** ROLL halves (0.0225) — the plazas
  carry speed on their own — and the thinking attract's value law moved with
  it (letters at their true share, soft-landing debt, widened horizon,
  proof==execution; see "Soft landings" above). ~~**Still honest:** `CARVE`
  0.10 is held — loosening turn-drag too would re-roll the pipe lines a
  second time in one slice, and the letter-corridor proof budget says one
  physics change per re-grind.~~ **Closed by #3941 slice 33:** CARVE halves
  (0.05) — the carve is the board's brake, not the park's parking meter — and
  the value law gained the bill (excess-scrub pricing; see "Released carve"
  above). Both pins re-grounded at the same scores, 68/66 ticks shorter.
- ~~**Open since #3941 slice 29:** the coach chips never name the push, and the
  thinking attract (loop v3) never kicks — its route lives in rollouts, and
  push-on-flat there changes every candidate's value.~~ **Closed by #3941
  slice 30 for the chips and every taught loop:** PUSH OFF is a named, gated,
  demonstrated seventh word (see "Teach the push" below). **Closed by #3941
  slice 32 for the thinker:** drive() mirrors planner's push press verbatim —
  the v3 line now kicks on purpose (83 granted ticks, plaza exits at 4.62
  instead of 3.75, wins at 20702/tick 1089, 51t earlier; see "Thinker
  pushes" below). **Still honest:** push stays out of the *candidate* space
  by design — it is a drive law priced into every base, not a trick to
  search; and the mirrored `|slope|` view still carries one press per line
  onto a cross-slope where the board refuses (the planner's own residual,
  free of cost).

- ~~**Still open after #4173:** only the deck rack hangs per-brand graphics —
  helm, pad and skate rows share one silhouette per slot (the swim cap reads
  like the halo, the hi-top like the court king). The deck marks law makes the
  pattern cheap to extend; the marks still owe the other three racks.~~
  **Closed by #3941 slice 34:** all three racks hang brands now — every paid
  row on helm, pad and skate carries its own silhouette, painted from its own
  catalog fields (see "Rack silhouettes" above).
- **CLOSED by #3941 slice 20** — ~~gear is cosmetic — no gameplay wink at
  all.~~ Paid kit now earns `rig` units (pop/roll/land/save — see "The rig
  wink" below). **CLOSED by #3941 slice 22** — ~~the wink is flat — rung ×
  constant, no brand quirks.~~ Rows carry brand stat vectors: CANARY pops,
  HIGHWAY rolls, ALLEY is the speed board, the till never sells a row a
  cheaper one dominates (see "The label rides" below). **CLOSED by #3941
  slice 23** — ~~the classics' pads still never stopped a slam *this
  loudly*.~~ Pads bank slam-saves now: clean lines fund the pocket, one save
  cashes one slam, capped at three (see "Save banks" below). **Still honest:**
  the pocket is per-run, never stored between runs; attract showcases and the
  rival ghost replay their lines barefoot (winks are of the run, not of the tape).
- **CLOSED by #3941 slice 18** — ~~there's no face behind the counter.~~ The
  keeper greets by context, refuses honestly and chatters while you browse
  (see "The keeper" above).
- **CLOSED by #3941 slice 17** — ~~the shop sells decks only.~~ The shelf is
  four slots deep — helms, pads and skates dress the rider, and the socks are
  an asset. The catalog-depth half of that gap closed with **#3941 slice 19**:
  24 rows wall-to-wall (decks 9, the other slots 5 each). ~~**Still open:**
  gear is cosmetic — the classics' pads never stopped a slam either, but there
  is no gameplay wink at all.~~ Closed by **#3941 slice 20** (rig units) and
  then by **#3941 slice 23** (pads bank slam-saves).
- **CLOSED by #3941 slice 10** — ~~Rider pose variety: every grab rides one arm and
  one tilt; spins, flips and grabs wear the same body.~~ The pose library shipped:
  four keyed grab silhouettes, spin look-over, flip tuck and switch mirror — see
  "Pose library" above.
- **CLOSED by #3941 slice 12** — ~~Trick-entry transitions are instant (no wind-in
  between cruise and the first pose frame).~~ Style channels now ease cruise→pose
  over `POSE_WIND` 0.14 s with the blend cached on the rig; exits snap and the
  flip/twist ride the sim exact — see "Pose wind-in" above.
- **CLOSED by #3386** — ~~Saved/shared runs: nothing persists.~~ The record now
  outlives the page. When a bankable beat (`inputLog.length >= REPLAY_MIN`, the
  same gate as the attract bank) also **strictly** beats the stored line
  (`beatsLine`: more score, or equal score with more letters — recency alone
  never fakes a record) it is written to `localStorage['grindcity.best.v1']`
  as `{v:1, seed, score, letters, won, log}` and the over card says
  `NEW ALL-TIME LINE`. On the next load that seed and pad log drive attract
  before any key arrives and the chip reads `ALL-TIME BEST LINE`. Every read is
  validated (`validBank`) and wrapped, so private mode, quota or hand-edited
  junk falls back to a cold plaza rather than parading a fake record; a
  strict-beat write that the browser refuses leaves the session memory intact.
  Sharing rides the same bank: `S` (or the chip on the replay / over screens)
  copies `?line=<code>`, one URL-safe char per 6-bit pad word with a canonical
  base36 `seed.score.ticks.body` header (`SHARE_MAX_TICKS` 7500 keeps it inside
  a sane URL). A `?line=` load re-rides that exact line behind `SHARED LINE ·
  {pts} PTS` until the first key or tap hands the plaza back; garbage codes
  decode to null and boot quietly. Sharing is replay-only — no upload, no
  leaderboard, no network: the link *is* the line.
- **CLOSED by #3246** — ~~One park, one line.~~ The park has a second line
  now: the roof deck over the south wall, 14 gems, and a secret bowl; see
  "The second line, gems and the secret spot" above.
- **CLOSED by #3289** — ~~no grabs on grinds, no lip tricks, no stalls.~~ The
  rail/lip vocabulary shipped: FEEBLE/CROOKED rail grabs and coping stalls; see
  "The lip vocabulary" above. **Closed by #3233:** a manual now announces itself
  — a HUD chip shows the live type (`MANUAL` → `MANUAL 180` when the steer
  commits) and the value it is accumulating; `stateOf` carries `manualName`/
  `manualPts` (the exact commit formula, so the chip can't over-promise) and
  the 180 upgrade has its own audio sweep.
- **CLOSED by #3394** — ~~The bot's line is fixed.~~ The attract gained a
  fourth style that *searches*: `search.js` rolls candidate press-schedules
  through the real sim at the kicker, the far coping, the rail and every
  landing, and commits only what the rollout proves (PROVEN AIR). The searched
  line wins every tested seed with zero bails and banks deeper than the
  witness — a Flip off the lip and a searched Manual180 the script never
  throws, score 20702 vs 18910. The witness line (planner v0) is untouched:
  `grindcheck` still grades exactly that bot, and style v3 is the fourth
  attract loop (`?style=n` shifts the rotation origin for drivers).
- **CLOSED by #3401** — ~~The thinking loop is invisible.~~ The attract's
  bottom-left corner now names its rider (`LOOP n/4 · CLASSIC/FLIP/GRAB/
  THINKING`); the thinker pulses green and flashes `✓ COMMIT` on every
  searched commit. It only speaks while the BOT rides — a banked best line
  or a shared line is the player's own, so the chip stays silent for those.
  `gcdrive` pins the naming, the commit flash, phone fit and chrome peace.
- **CLOSED by #3474** — ~~`snapshot`/`restore` are intentionally absent from the
  contract — the sim state holds functions (`park.height/normals`), so JSON
  can't copy it (#391); drivers use `reset(seed)` + long `tick()` batches
  instead, like IronKeep.~~ The #391 note was stale — `makeGame` returns a
  fully plain object (the analytic normals are derived at draw time in
  `art.js`, never stored on sim), so the pack is JSON-exact: the contract now
  ships `snapshot()`/`restore(s)` (#381 double-restore law) and the cabinet
  waits a run across the page — see "Waiting line" above.


### Rails are solid too (#4343 L4)

The height field alone is not the whole park: `RAILS` float ABOVE it (deckedge
coping sits 0.7 m over the slab, drop-in descends 3.2 m through open air). A
margin-only body rode 0.22 m over the deckedge coping on the witness line —
bar radius 0.055 + near plane 0.1 + bail shake 0.25 → the bar visibly stabbed
the frame at the drop-in. Fix, per the issue's prescription (shrink, not a
bigger margin): `CAM_RAIL_R = 0.45` is the body's keep-off radius around every
rail AXIS. `place()` treats a rail on the skater→ideal line exactly like
ground — the slide walk stops before tube entry (so rails also feed the eased
L2 lift); `clamp()` gets a vertical push-out `pos.y ≥ axisY + CAM_RAIL_R` as
the last word over shake, always upward, never sideways (a lateral pop would
read as a hitch). `grindcamcheck` proves it with its OWN segment maths:
witness line min 0.47 m, ride sweep (8 rails × 2 directions × chase/action/
replay, 6846 poses) all clear, and the sweep is non-vacuous — closest ideal
pose before the pass sits 0.41 m inside the keep-off. Kill-lines: set
`CAM_RAIL_R = 0` or drop the rail term from `clear()`/`clamp()` → both L4
rows red.

## Cam polish round 3 (#4343 items 2–7, shipped on #4369): depth framing, eased pin, live shake, replay proof

Five feel fixes plus the permanent mutant roster, all inside `camrig.js`
(+ one lens line in `index.jsx`):

- **Depth-keyed framing (item 2, L2b).** `LIFT_MAX` 0.5 m kept the shot at
  lip-height for a skater deep in a bowl. The lift's ceiling now scales with
  the pit: `cap = min(LIFT_MAX + LIFT_DEPTH_K × depth, LIFT_DEPTH_MAX)` where
  depth is the highest ground on the blocked line minus the skater body. On
  flat ground depth ≈ 0 and the cap is exactly the old fix; in the bowl the
  witness lift reaches **0.83 m**, tilting the shot down the transition the way
  THPS frames deep bowls. Laws: lift exceeds the flat cap somewhere while never
  exceeding its derived cap anywhere (`depthflat`, `liftcrane` mutants).
- **Eased pin (item 3, L5).** The slide distance snapped between `d` and the
  walk result every tick the sight line crossed a rim — orbit sweeps near a lip
  read as radial jitter. The pin now travels the skater→ideal line at
  `PIN_RATE` 4.5 m/s both ways; a pose jump beyond `CAM_PIN_SNAP` (2 m — a
  camCut, a mode switch) resets it instantly, so the Tony Hawk cut grammar is
  untouched. Laws: Δpin bounded outside cut windows, growth obligations prove
  the pin reaches its target (`pinoff`, `pinfrozen` mutants).
- **Shake budget (item 4).** The post-shake clamp lifted at the full
  `CAM_MARGIN` (0.9 m), so bails near a floor lost ALL vertical jitter. The
  law gained a floor/ideal split: placement keeps 0.9 m, the clamp enforces
  `CAM_FLOOR_MARGIN` = 0.9 − `SHAKE_KEEP` (0.25 = the max vertical shake
  camShake 1 × 0.5 axis × ±0.5). Bail shots shake at the floor; the body still
  outranks the shake's keep-off strip. `camClearance` reads the floor
  (grindcamcheck follows automatically).
- **Replay proof (item 5).** The replay cam's offsets (back 3.4 / side 0.9 /
  high 1.15) now ride the FULL witness line through the pipe and bowl in
  replay mode — 1800 poses, zero under, rails clear, deepest skater ground
  −2.80 m, 73 ticks below −2.5 — plus a source pin that the shared `?line=`
  ride feeds the same sim path whose cams are proven.
- **Lens at the pin (item 6).** `camPinch(ev) = 1 − s/d` is exported;
  `index.jsx` widens the lens `FOV_PIN` (12°) × pinch, so a pinned shot in the
  bowl opens toward ~78° (chase) instead of compressing. Single-sourced: the
  proof reads the same helper as the render.
- **Permanent mutants (item 7).** `grindcamcheck --mutate` (bare) runs a
  10-rule roster in fresh children — clampgut, railzero, railclear, railpush,
  riseflat, liftsnap, depthflat, liftcrane, pinoff, pinfrozen — all caught.
  The rail rows now measure INDEPENDENTLY (`RAIL_KEEP_MIN` = bar+near+shake,
  own segment maths) so a mutated constant can no longer trivially green its
  own row — the old rows read `CAM_RAIL_R` from the rig, which is why
  railzero survived the manual era. A companion row proves placement (not the
  clamp) does the rail work: the clamp push-out fires ≤ 2 times across 2282
  rail-riding poses. The final clamp inside `place()` is deliberately NOT in
  the roster: measured, rise+lift already stand the margin over every node-path
  column; that clamp is insurance for browser lerp/shake, covered from the
  last-word side by `clampgut`.

## Teach the plant (#3941 slice 46): the attract plants for real

The plant verb (#3941 slice 35) lived behind the play gate for eleven slices:
no attract loop ever reached slope 0.70 at 3 m/s, so `WALL PLANT` was a word
the player could earn but never see. Slice 46 gives the thinker (v3) a route
that earns it honestly and fixed the two economy bugs that hid along the way.

- **Route shape (search.js WP_V3):** drop-in → T → kicker → GAP on the
  classic's own fuel (~8 m/s, PROVEN AIR unchanged) → E → pipe mouth → K at
  the floor apex → far-coping POP (Nosegrab + Big Air, the first attract to
  fund it — see the grab fix) → REVERT → east rim exit with ~8 m/s → carve
  south through the corridor between the trench lip (z=4) and the quarterpipe
  toe (z≈8) → the PLANT at z≈11.5 (slope 0.71) → pays on the transition it
  lands back on → REVERT → ride up over the crest, roll the north face back
  down (~8 m/s northbound) → letter A closes, win t=1892 score 26292,
  deterministic on every seed probed (7/3/11/23/42/99/101/125/999 identical).
- **Why plant-first died:** the first draft dived the quarterpipe straight off
  the drop-in (plant proven, lands the roof) — and then starved the gap: the
  trench flight needs ~7.5 m/s at the kicker, the plaza caps driven speed at
  PUSH_CAP, and the pipe's rim exit hands back only entry speed. 5.7 m/s at
  the lip landed ~0.6 m short — energy, not steering. Letters being order-free
  (slice 24) is what lets the gap keep the fast first lap and A close late.
- **The grab edge bug (fixes EVERY searched air):** popSched released A for
  only 2 ticks, so the grab re-press landed at `at.t` = 3·(1/60) = 0.0499… —
  strictly *below* the sim's `at.t > 0.05` gate — and then HELD, so no later
  tick ever rose. Every v3 grab silently priced at 0 pts, which is also why
  the coping pop never committed (its value was 0-grab-priced). The planner's
  own choreography releases 13 ticks (seq 1..13, press at 14); search.js now
  mirrors that spacing. Indy over the trench, Nosegrab off the coping.
- **Honest gaps left:** the roof-crest plant (plant the face, land ON the deck)
  needs ~6.5 m/s at the press; the gap-first line feeds the gate ~3.3 — the
  first draft proved the drop-in can pay it but then the gap goes unpaid; the
  park physics carry both, one lap cannot. The 2.5 m roof elevator still shows
  (the line rides down it), just plant-to-roof stays player-only.
- **Harness:** grindcheck ALL GREEN re-ground — searched pin 20602/t1276 →
  26292/t1892 (all searched laws carry this amendment's reason), witness v0
  19530/t1035 byte-identical (planner.js untouched byte-for-byte). Commits
  re-pinned at 262/331/957/1400 (gap, Manual720, coping pop, plant); gap
  margin re-measured 890 pts over the runner-up, plant commits at +4160 vs
  its own base. New slice-46 laws: plant gate is the sim's own constants,
  proven-before-pressed, plant+pays once per run five seeds, classics never
  plant, grab edge past the air gate. Mutants `plantgate` (gate→false) and
  `grabedge` (release back to 2) both caught. The slice-31 press-invariant
  now counts `plant` as a third verb that may act on a commit tick.


#4315 — the real skater (rider.js). Kenney Mini Skate boy (CC0, sha-verified
GitHub LFS pull, colormap embedded into the GLB so the shelf ships one
self-contained file) rides both bodies: sim state picks a clip
(clipForState: skate/skate-stand/skate-air/skate-grab/crouch/die), the clip is
sampled per frame, and poseSkater's wind-blended D channels compose onto the
seven bones as offsets (composeHeroTargets), each bone slerping toward target.
The model faces -Z; FACE folds that author-space flip into every pitch/roll
offset so the tables stay readable. The board is procedural inside rig.deck —
dished concave top, kicked tips, grip slab, metal trucks, four wheels on the
old spin contract (rotation.x caps the axle, rotation.y rolls) — and shares
rig.mats, so applyDeck/applyWear paint it unchanged; the underside stripe
tints with the deck's glow. Helm/pads/shoes/socks hang off the bones; the
primitive body is the fallback until the GLB lands (heroFailed parks a dead
fetch without holes). Grindcheck adds ten laws + mutants riderclip,
riderpose, boardrig, riderskin, riderhook.
Honest gaps (#4315, later verdicts named): ~~no ankle bones — feet follow hip
rotation under deck roll~~ welded by #4359 (weldBoots pins the shoe soles to
the deck's own attitude; the bake's feet still ride the hip, hidden inside the
shoes); ~~the baked cap sits under the purchased helmet dome~~ covered — the
dome's skirt now falls below the skull line (#4359); ~~the push-kick leg is
not yet animated~~ authored kick on the hero's trail leg (#4359; the primitive
fallback and the ghost still read a still stance); ~~the girl body waits for
shelf headroom~~ the ghost rides her now (#4359 item 5 — she ships clipped to
the five played clips with the pack atlas embedded to fit the shelf budget);
~~the grab hand still reaches on the pose table without solving onto the rail
mid-flip~~ solved — grabArmTargets aims the grip point through the deck's live
pose (#4359 item 2) — both recorded in the #4359 sections at the end.
## Ride the secret bowl (#3941 slice 47): the attract skates the hidden park

- The classics' attract lines always skated the hidden part of the park, and
  this park has one: the bowl east of the plaza (#3246), off every driven line.
  v3 now rides it. Trench landing (~7.5 m/s, letter E banked) → east past the
  trench corner → pour down the bowl's NW rim → floor line across the gem
  hoard → far-rim climb, where slice 35's plant gate opens on the bowl's own
  geometry (measured slope 0.74 at pre-tax 3.11 m/s) → the pop arcs above the
  lip (apex 0.32 m over level) and pays on the rim transition it lands back on
  (Big Air + WallPlant + Revert) → drains west through the hoard → pushed
  plaza leg → the classic pipe leg intact (K, coping Nosegrab + Revert,
  east-rim exit, corridor, slice 46's quarterpipe plant, roof, crest, letter A,
  win). The attract teaches WALL PLANT at TWO sites, the secret wall and the
  quarterpipe.
- **The honest shape:** waypoint 7 sits past the rim, but the rim can also be
  seeped over without a press (measured: 27 ticks, h ≈ 0, nothing paid) — the
  plant BUYS the exit, it does not rescue it: the line's own value law prices
  the pressed rollout +1090 pts over the base at the gate, five seeds identical
  (the commit bar is 40). One more honest number: the rim entry launches
  (drop-away law), which spends the drop into vy, not vx — bowl feed is driven
  entry + net rim-to-press drop, measured 3.1 m/s at the gate (quarterpipe
  3.3; both clear PLANT_SPEED 3.0, and pump keeps adding while the face holds).
- **Firsts:** v3 is the first line in the game to find the SECRET SPOT
  (secretFound true; 3 of the 6 hoard gems lie on its floor line). The witness
  never nears the hole (min r² ≈ 23 off centre; its one gem is a far plaza
  corner).
- **Harness:** grindcheck ALL GREEN re-ground — searched pin 26292/t1892 →
  26790/t2872 (every searched law carries this amendment's reason; net +498:
  the bowl plant, its Big Air and Revert and the hoard gems pay more than the
  coping pop lost at the slower re-entry, and the detour is ~16 s of line).
  Commits re-pinned 262/331/760/1945/2388 (gap, Manual720, BOWL plant, coping
  pop, quarterpipe PLANT). The slice-46 exactly-one-plant law is amended to two
  sites, event and payoff both. New slice-47 laws: secret spot + hoard (searched
  3, witness never inside r² ≤ 5), two-site plants with letters holding across
  both (press #1 inside the hole r² < 1, apex above lip level, paid on the rim
  transition; press #2 at the quarterpipe), and the value-law exit margin ≥ 1000
  at wp 7. New mutant `bowlgate` (bowl candidate route-gate → false) caught;
  `plantgate` now kills both gates (2 red). Witness v0 19530/t1035 stays
  byte-identical — planner.js untouched byte-for-byte.
- **Honest gaps left:** the westbound leg after the bowl drain is pushed
  (≈3.4–5 m/s, t 1130→1770) — the plant buys height with horizontal drive
  (KEEP 0.45), so the drain is honest but it is the line's slowest stretch.
  And the bowl pop rode 0.32 m above the lip, landing back on its own wall —
  a cresting bowl exit wanted ~1.5 m/s more entry than the trench landing
  fed. The crest was reached by slice 48 (below); the pushed drain stays.

## The richer bowl line (#3941 slice 48): four gems, a crest, and a re-priced manual

- **One waypoint, a better line.** The hoard is a plus of six gems around the
  bowl centre (arms at ±2, a diagonal at (27.4,7.4)). Slice 47's floor waypoint
  sat on the centre line and paid two; moving it **north onto the hoard's
  upper arc — wp 6 → (26.7, 7.0), r 1.6** — takes the fall line past FOUR of
  the six at ≈7.2 m/s (#4,#5,#7,#9; the line misses #6/#8 by 1.59/2.49 m).
  The cleaner, steeper feed also lifts everything downstream: trench-to-plant
  arrives earlier (press t 761 → 570), and the whole line finishes 4 s sooner.
- **The pop crests.** With the deeper feed the plant's rise passes MEGA_RISE:
  apex ≈1.32 m ABOVE lip level, at x past the rim — the pop now exits the hole
  and pays **plant + Mega Air on the plaza past the rim** (31.1, 3.2). The
  honest cost: flat plaza pays no Revert, so the searched line banks TWO
  reverts (coping, quarterpipe) where slice 47 banked three — the plant buys
  height, not the rim cash, and the value law agrees: pressed vs base at the
  bowl gate margins **1727 pts (was 1090)**, 43× the commit bar.
- **Manual720 retires from the attract (player-only now, measured).** The
  richer feed re-prices the manual gate: within the 240-tick horizon the PLAIN
  manual beats the best 720 rung **19 pts** (6713 vs 6694 — the rung still
  banks its 541 inside the view, but the burn lands right on the plant gate's
  thin budget: feed 3.1 vs PLANT_SPEED 3.0 m/s). The searcher takes the plant;
  the plain bank (trick:Manual:58) keeps the crest, which out-earns the extra
  half-turns several times over. The ladder machinery stays proven — the
  slice-38/40 sim rows still drive the rungs directly, and the burn exemption
  row now measures the spin ticks the line actually rides. Zero extends on the
  attract, five seeds identical.
- **Still player-only:** hoard gems #6 (24,6) and #8 (26,4). A floor line that
  sweeps the south arm (probe variant: wp5→(23.5,6.9)) collects them but spends
  the feed on the wiggle — the rim then seeps over UNPAID (no plant ever cashes
  on that shape): +200 raw for the two gems against losing the whole crest leg
  (plant margin alone is 1727), so the line stays north.
  #8 is only reachable in the drain if the drain reaches the floor, and the
  crawl-back never has the metres for it.
- **Ledger (five seeds identical):** win 27179/t2584 (was 26790/t2872),
  commits 262/331/**566**/**1647**/**2090** (bowl plant, coping, quarterpipe),
  plants 2 / pays 2, Mega + Big Air, two Reverts, Indy + Nosegrab, five gems
  (hoard 4 + corner), secretFound, letters S-T-E-K-A across both plants, zero
  bails. Witness v0 19530/t1035 byte-identical (planner.js untouched).
- **Harness:** grindcheck ALL GREEN re-ground (pin text chains the history;
  slice-47 laws amended to the crest shape — press r² < 1, apex ≥ 1 m, pay
  past the rim on flat; value law 1727; hoard 4 + total 5). Slice-40 laws
  re-pinned to the zero-extend decision (plain bank trick:Manual:58 seed 7);
  the by-ear law now proves the watcher hears no phantom ladder while still
  hearing OFF THE MAP!. **New mutant `hoardline`** (wp6 walked back to slice
  47's position) caught — the richer take lives in the ROUTE, not the physics.
  `npm run grindcheck` is the gate; `--mutate hoardline` proves the row bites.

## The plant pays its roll back (#3941 slice 49): the drain stops crawling

- **The fourth #3406 factor.** Jon's note — "need more inherent momentum. i
  kinda stall out" — got push (s29), carry (s31) and the carve brake (s33);
  the scar the richer bowl line still carried was the plant itself: KEEP 0.45
  spent 55 % of the horizontal drive at every plant, and slice 47/48's honest
  gap named the result — the westbound drain after the bowl plant is the
  line's slowest stretch. A real rock n' roll pays the exit back: the lip
  throws you onto the transition and you ride away with it. So
  **PLANT_KEEP 0.45 → 0.55** — the height stays bought (PLANT_GAIN, the climb
  convert, the tax order, all untouched), but the landing keeps its roll.
- **Measured, five seeds identical (the bank is frozen — momentum shows up as
  time, slice 33's doctrine):** the landing dip off the bowl plant lifts
  2.00 → 2.45 m/s, the drain push-leg's ground mean 4.68 → 4.86 m/s, the leg
  runs 1014 → 982 ticks, and the whole line finishes 2584 → 2504 ticks at the
  SAME bank: 27179 pts, commits 262/331/566/1615/2059 (everything upstream of
  the plant rides tick-identical; the coping pop and the quarterpipe plant
  arrive 32 ticks earlier), letters S-T-E-K-A, two plants, two paid, zero
  bails. The rim value law still margins 1719 pts (was 1727 — the pressed
  rollout lands hotter but the 240-tick horizon closes a hair sooner): the
  plant still BUYS the exit, not rescues it.
- **One honest retune:** slice 35's bail scenario enters at 7 m/s (was 6) —
  with the roll kept, the blind landing reaches the deck instead of the wall,
  so the boundary where a blind flip gets eaten moved with the drive. The
  ORDER of that law did not move: bail still returns above the payout.
- **Honest gaps left:** the drain is faster but it is still the park's slowest
  leg (mean 4.86 vs the pipe leg's 7+) — the plaza between the bowl and the
  kicker stays a push stretch, and the plant landing dip is still sub-2.5 m/s;
  a plaza that ends the crawl is geometry work, not a constant. The roof-crest
  plant stays player-only (the gap-first feed still brings ≈3.3 at that gate).
- **Harness:** grindcheck ALL GREEN re-ground — searched pin 27179/t2584 →
  27179/t2504 across 31 rows; slice-35 laws re-ground to KEEP 0.55 (gate
  regex, height law: pumped climb leaves the wall at ~2.4, bites at >0.6×);
  NEW slice-49 drain law (dip ≥ 2.30, mean ≥ 4.78, leg ≤ 995, five seeds);
  new mutant `plantkeep` (KEEP walked back to 0.45) caught 3 red, and the
  plant family re-swept — plantgate 2, plantgain 4, plantpay 3, plantfloor 1,
  plantnofloor 1, bowlgate 1, hoardline 1, grabedge 1 — all caught. The
  witness v0 19530/t1035 stays byte-identical (planner.js untouched).
  `npm run grindcheck` is the gate; `--mutate plantkeep` proves the row bites.
  Real Chrome: `npm run grindhold` 6/6 — the thinker still rides the plain
  manual, pays OFF THE MAP! +6071, zero page errors.

## The east apron (#3941 slice 50): geometry ends the crawl

- **The gap the constant couldn't reach.** Slice 49 paid the plant its roll
  back, but its own honest gap named the rest: the drain was STILL the park's
  slowest leg — ground mean 4.86 m/s against the pipe leg's 7+, a 20 m flat
  between the bowl exit and the kicker where every meter had to be pushed.
  Constants were squeezed dry; the cure is terrain. A real bowl is ringed by
  an apron — the poured run-off that catches you off the coping and keeps you
  MOVING — so the SE rim now sits on one: **APRON_H 1.1 m** (park.js), a
  graded bank landing-zone-to-plaza along the drain's own corridor.
- **Carved BY the hole, not around it.** The bank's height multiplies a ramp
  in r3 (0 → 1 across r3 1.02→1.3): inside the secret's footprint it is
  exactly zero. The rim, the floor, and both plant gates (slice 35's constants
  and slice 47/48's press-site law at ≈(29.5,4.6)) are untouched BY
  CONSTRUCTION — no re-ground of the gates was needed, and the witness v0
  19530/t1035 stayed byte-identical, as the slice-47 exit-margin law (≥1000)
  did. West edge at x = 21.5 (past THE SPOT's pad), north fade at z 3.4→5.0
  (the drain meets the trench corridor far west of both).
- **Measured, five seeds identical:** the pop lands high on the shoulder
  (pay tick at (30.6, 3.6), slope 0.444 — a transition, so the rim finally
  pays the Revert the flat plaza withheld: **revCount 2 → 3**), the landing
  dip rides 2.45 → 2.53 m/s, the leg's ground mean **4.86 → 5.72**, and the
  clock falls 2504 → **2301** ticks. The bank grows 27179 → **28186**, and
  the growth is exactly the sim's own money: the apron Revert (100 raw) rides
  the still-open bowl chain to +939 at its bank, and the hotter feed adds
  +13 raw to the quarterpipe Big Air (+68 banked). Nothing else was paid for.
- **Honest gaps left:** the leg still dips on the kicker face (~2.8 m/s at
  z≈3.4 before the roller takes over) — a launch lane there is a harder
  sentence and its own slice; the two south hoard gems and the roof-crest
  plant stay player-only, untouched this slice.
- **Harness:** grindcheck **ALL GREEN** — searched pins re-grounded across the
  family (27179/t2504 → 28186/t2301; cop pop t1438, QP plant t1875, dip and
  mean prose folded into the slice-49 row), slice-47's pay-site law now keys
  `isTransition(lastSlope)` where it keyed flat ground, and the NEW slice-50
  apron law pins the constant's source shape, the r3 exclusion pattern,
  dip ≥ 2.45 / mean ≥ 5.55 / leg ≤ 850 / rev = 3 on five seeds. New mutant
  `apron` (APRON_H → 0) caught; plant family re-swept — plantkeep 3,
  plantgate 2, plantgain 4, plantpay 3, plantfloor 1, plantnofloor 1,
  bowlgate 1, hoardline 1 — all caught. Witness byte-identical (planner.js
  and the entire drain corridor west of x 21.5 unchanged).

# #4359 — real-skater polish: welded soles, a heavier landing, the push kick

Follow-ons the GLB slice (#4315) left open, four of six closed. All of it is
presentation: sim.js is untouched, the searched line (28186/t2301) and the
witness (19530/t1035) are byte-identical, and every pin stands.

- **weldBoots (item 1, SSX's pattern).** The pack has seven bones — the feet
  are baked into body-mesh — so there is no ankle to rotate. The welded read
  comes from our own painted shoes instead: `weldBoots(D)` (rider.js) returns
  the deck's top-surface attitude — tilt D[0], roll D[1] — conjugated from
  rig space into model space by RIDER_YAW (rig +z roll lands on model +x, +x
  tilt lands on model −z), and heroPoseFn slerps both shoes to it every frame.
  The soles now sit ON the grip tape through grinds (deck roll ±0.1), manuals
  (the 180 wobbles the deck ±0.22 under planted feet), grabs (Melon lays the
  board −0.16 while the legs keep the tuck) — and through the crouch itself,
  whose knee pitch the bake used to drag into the feet. The flip is excluded by
  construction: deckFlip rides deck.rotation.y outside the wind array, so a
  board mid-kickflip never turns the feet with it.
- **Squash that reads on the GLB (item 6).** landSquash's `sq` reaches the rig
  through channel D[2], where on the bones it was indistinguishable from a
  held crouch (only the hidden primitive legs scaled). poseSkater now forwards
  `sq` beside D, and composeHeroTargets rides it EXTRA — deeper hip drop
  (0.06/rad·sq), harder knee bend (−0.45), deeper torso fold (0.35) — so a
  6 m/s touchdown compresses beyond any pose the wind channel alone can ask
  for, and the snap-key landing frame stamps it crisp. sq = 0 reproduces the
  pre-#4359 pose exactly.
- **The push finally has a leg (item 4).** The pack's walk clips fight the
  welded stance, so the cabinet rides a presentation twin of slice 30's own
  push gate (flat |slope| < 0.18, grounded, below PUSH_CAP, B held — the same
  numbers, evaluated every tick, never through the sim): `visPush` ramps ~100 ms
  in, eases ~250 ms out. composeHeroTargets swings the trail leg on it: raw
  +0.85 hip (toe forward, opposing the crouch fold), sole reaching 3 cm toward
  the ground on the drive half, cadence sin(t·8.5) — and `sw` mirrors which
  leg kicks. The lead leg never moves.
- **The helmet hides the cap (item 3).** The hero dome was a 0.085 sphere
  ending at θ = 0.62π — a crown that stopped above the baked cap. It is
  0.095 @ 0.72π now: the rim sits below the head-bone origin and the purchased
  lids actually cover the skull.
- **Harness:** grindcheck +6 laws in the #4359 block (weld axes + identity +
  flip-exclusion, helmet skirt on real geometry via exported buildGear — rim
  r·cosθ + y < 0 — sq-vs-crouch depth comparison with the sq-0 identity,
  trail-leg kick direction/ground-reach/sw-mirror with the lead leg pinned
  still, poseSkater forwarding sq and push). Four new mutants — `weldboots`,
  `ridersquash`, `pushkick`, `helmdeep` — each exactly 1 red. Three existing
  laws re-pinned for the visPush call arg (slice-8 squash wire, slice-10
  cabinet hook, and base7 gains leg positions so the kick's ground-reach is
  provable). 606 green; grindhold 6/6 real Chrome, zero page errors.
- **Honest gaps left (still #4359):** ~~the grab hand reaches on the pose
  table but doesn't solve onto the deck edge mid-flip (item 2)~~ — closed by
  grabArmTargets (#4424, see item 2 note in rider.js and the grindcheck grab
  block); ~~the girl body waits for shelf headroom (item 5)~~ — closed below;
  the baked feet under the welded shoes still
  ride the hip (the shoes carry the weld, the bake cannot); the primitive
  fallback and the ghost ride without sq/push (hero-only channels).

## The flank rake (#3941 slice 51): the drain stops paying the wall

- **The gap, measured before it was fixed.** Slice 50's honest gap said the
  drain "still dips ~2.8 m/s climbing the kicker face at z≈3.4". Re-measuring
  five seeds found that sentence **stale**: no 2.8 exists on the leg any more.
  The slowest ground points are the landing absorption at the bank top
  (2.39–2.72 m/s at (31, 2–3) — physics, pinned ≥ 2.30) and a **shelf crawl
  at 3.95–4.0 m/s** across x 0.7–8.6 where the drain crosses K1's east flank.
  The culprit was shape, not height: the flank's lateral fade (x 8.5→10) is a
  smoothstep — peak grade ≈ 0.8 m/m in the crossing path, the same 0.8 m of
  height delivered as a wall.
- **And a gutter under the crossing is provably impossible here** (five swale
  variants tested, 0.25–0.50 m deep): the K1 launch lane rides x ≈ 4 up
  through z 1→4 — the exact strip the drain must cross. Any gutter wide enough
  to matter re-seats the 262-tick gap pop, and the search restructures the
  whole line into stall-pocked junk (37–43k banks with 0.5 m/s plaza crawls).
  The flank must take the traffic — so it might as well be a ramp.
- **THE RAKE**: the east fade opens up, `band(x, -1, 0.5, 7.5, 11.0)` —
  peak grade ~0.34, a poured flank. Height and apex are untouched; the full
  plateau still spans x 0.5→7.5, so the launch lane at x≈4 never moves and
  the gap pop sits at t262 on every seed — BY CONSTRUCTION, same doctrine as
  slice 50's r3 carve.
- **Measured, five seeds identical:** drain leg ground mean **5.72 → 5.88**,
  plant-pay → coping pop **832 → 810** ticks, whole line **28186/t2301 →
  28246/t2245**, coping pop t1438 → t1416, QP plant t1875 → t1847. The +60
  is the sim's own money — the event ledger diffs to exactly two rows: QP Big
  Air raw 236 → 247 and WallPlant raw 193 → 197, the hotter feed riding the
  open chain. Witness v0 **19530/t1035 byte-identical** (the rake lives west
  of the attract's lines).
- **Harness:** grindcheck **ALL GREEN 607** — pin family re-grounded (~19
  rows: searched score/clock, commit rows, drain prose chains; witness rows
  passed untouched), NEW slice-51 rake law (source shape + five-seed mean ≥
  5.80 / leg ≤ 820 / pop t262 / line 28246/t2245) and mutant `rake`
  (restore the old fade — caught, 1 red). grindhold 6/6 real Chrome, zero
  page errors, +7010 after the manual bank. Build proof: the chunk carries
  `7.5,11` (this slice's entry `GrindCity-BhgF_RUW.js`).
- **Honest gaps left:** the landing absorption (2.39 min) is physics, not
  geometry — leave it; the low lane south of K1 (z ≈ 1, already flat and
  ~6 m/s) is open to players and the search prefers the flank's line, which
  after the rake costs almost nothing; roof-crest plant and the two south
  hoard gems stay player-only.

## The roof-crest plant (#3941 slice 52): the lip gets its verb

- **The gap the wall law couldn't reach.** Slice 35's plant demands grade
  ≥ 0.70 — but the quarterpipe crown is `2.5·ss(8,14,z)²`, and a smoothstep
  squared FLATTENS toward its top: from z ≈ 13.2 the grade is already under
  the requirement, right where a real skater stabs the board into the shoulder
  under the coping and rockets off the roof line. Measured first (rule 8): the
  searched line's QP press sits at (−15.8, 11.5) slope 0.72 — 2.7 m below the
  crest — and its crawl over the coping runs ≤ 1.8 m/s, so the crest's honest
  reward had no verb, only a weak ollie (vy ≈ 4.6 + 0.16·speed).
- **CREST PLANT**: the same drive floor as the wall (`PLANT_SPEED` — a crawl
  is not a plant) and a grade proof of its own (`CREST_SLOPE` 0.30 — proof
  you drive INTO the lip; the deck cruise is ≈0 and stays an ollie), inside
  the roof's own geography (x −30…−6, z 13.2…14.35). Energy law untouched
  (vy = OLLIE_VY + climb·PLANT_GAIN, slice 35) but the lip refunds its roll
  HARDER — `CREST_KEEP` 0.70 vs the face's 0.55: the board never scrapes up
  the wall, you stab the shoulder and the coping throws you along the deck.
  Rides `airTrick.plant` — no new persistent state; RUN_V, the WALL PLANT
  pay choke, replay wire and letter law all frozen.
- **Byte-stable BY CONSTRUCTION** — the gate only speaks where
  `slope < PLANT_SLOPE`, so every plant the old law made stays in the old
  branch; and no searched press ever enters the window. Measured, five seeds:
  searched line **28246/t2245** and witness v0 **19530/t1035** identical
  before and after. Unit cases: shoulder press at 5 m/s plants (vy 6.11,
  keeps 0.69); 2.5 m/s / downhill / outside the x band / flat deck stay
  ollies; z 12.5 at grade 0.84 still buys the FULL wall plant (keep 0.53).
- **Drivable, not a cheat door**: pump held, an 8 m/s entry crosses z 13.2 at
  **3.37 m/s** — the ≈3.3 gap-first feed slice 49's honest gap named gates ON
  — while a 7 m/s entry never brings 3.0 to the window. The hot second line
  (~10.5 m/s, the README roof gate) crosses at ~5–6 m/s: launch ≈ 6.7 vy
  from 2.2 m up with 4+ m/s along the deck — the roof gems and a coping
  latch ride off it. It stays player-only in attract: the search's own line
  never feeds that window (pinned).
- **Harness:** grindcheck **ALL GREEN** (+3 laws: gate shape + six live unit
  cases, searched-line/witness byte tripwire, entry-speed reachability; and
  the slice-37 hold-flag row re-grounded 2→3 — the crest is the third honest
  takeoff commit site, each carrying `hold`). Mutant `crestplant` (window
  grade → impossible) caught; plant family re-swept — plantkeep 3, plantgate
  2, plantgain 4, plantpay 3, plantfloor 1, plantnofloor 1, bowlgate 1,
  hoardline 1, grabedge 1, apron 1, rake 1 — all caught. grindhold 6/6 real
  Chrome @5178, zero page errors.
- **Honest gaps left:** the searched line still never takes the roof (its QP
  feed lands at ~3.7 on the mid-face; the crest plant is the second line's
  verb, players' only); the two south hoard gems stay player-only; landing
  absorption stays pinned ≥ 2.30 (physics).

## The roof line, riding (#3941 slice 53): the attract takes the deck and its gems

- **The deck had a prize and a doorstep.** Since #3246 the roof deck carried
  four gems along z = 18 — the second line's payoff — while wp 16 parked the
  attract on the deck's NOSE (z 16.5): the QP plant pop carried the rider to
  z ≈ 16.4, and wp 17 (−14.5, 11.5) turned it home before the gem row ever
  entered its reach. Measured first (rule 8): the plant pays back onto the
  face at ~2.5 m/s and the pop's carry leaves 2.5–2.9 m/s ON the deck — and
  drive()'s own push law (flat, < 5 m/s) keeps a deck rider at 2.3–4 m/s.
  The deck was never unreachable; the ROUTE just never asked for it.
- **The ROUTE, not the physics.** wp 16 now asks for the gem row itself
  (−16, 18, r 1.2 — the old r 1.8 at z 16.5 caught the nose and skipped the
  row) and a NEW wp 17 runs the coping west to (−21, 18). The attract rides
  the park's second line for ~115 ticks and banks its two middle gems:
  **28446/t2360**, five seeds identical, +200 at t2066/t2151. The pin moved
  for GEMS, not for a press — the witness stays **19530/t1035** byte-frozen
  (planner.js and sim.js untouched; wp16/17 live only in search.js's WP_V3).
- **Why only two of the four.** A wp must catch the ROW: probed, a shallow
  wp (−24, 18, r 2.0) caught the deck at z ≈ 16, spent +194 ticks and banked
  NOTHING (28246/t2439) — the row is the prize or the leg is dead weight.
  Reaching −26 after the west wp still rides (probed three-gem line
  28546/t2475) but pays the same +100 with another ~115-tick crawl — the
  lengthening-crawl ledger slice 48 refused when it dropped the south hoard
  pair; the attract banks two of the row and the flanks stay player-only —
  an honest ledger, not an oversight.
- **The crest plant stays player-only, and the tripwire says so.** Slice 52's
  law is one press-tick away and v3 still never sees it: the searched press
  sits at z ≈ 11.5/slope 0.72 (wall branch) and the pump-fed crawl reaches
  the coping at **2.32 m/s** (≤ 1.8 on slice 52's nose wp; both under
  PLANT_SPEED 3.0). Lip-band candidates (offsets reaching z 12.6+) were
  probed on the live line: they never beat the base on the value law, so the
  attract presses where it always did. The slice-52 tripwire row carries the
  new pins and the reason.
- **Harness:** grindcheck **ALL GREEN** (+1 law: wp source shape + five-seed
  gem-row proof — bits 2|1 banked at t2066/t2151, bits 0|3 (−26/−11, 18)
  never set, maxZ ≥ 17.8, slowest grounded deck tick ≥ 2.2 m/s, plants stay
  exactly two, line 28446/t2360). Pin family re-grounded (~20 rows; the
  slice-47 hoard row re-grounded 5→7 gems with the two new rows' ledger; the
  slice-52 tripwire re-grounded with its reason). Mutant `roofwp` (wp 16 back
  on the nose, west leg deleted) caught — exactly 1 red. Plant family
  re-swept for the new route: plantkeep, plantgate, plantpay, plantgain,
  hoardline, grabedge, apron, rake — all caught.

# #4359 item 5 — the ghost rides its own body (skater girl)

Item 5 from the polish pass: one GLB served both riders, so the cyan rival was
the player's own body in glass. She rides Kenney's skater girl now —
unmistakably someone else, same skeleton under the glass.

- **The pull.** Same pack, same mirror, same recipe as #4315: Kenney Mini Skate
  1.2 (CC0) from the GitHub LFS mirror series-ai/jam-ready-assets, pack file
  `character-skate-girl.glb` sha256 `e611f7d99adb6aa7340c5dfadd82696bb590918b4451698184b9bfeccec71d76`
  (190,388 B), verified against its pointer. The pack ships her with an
  external `Textures/colormap.png` reference; the atlas (sha256
  `66fd49be148f32e88f6c8cace67120250d1943a7856601158ad0ff24651db0b0`) is the
  very file `skater-boy.glb` already embeds, so it came along for free.
- **The trim (why she is 5-clip, not 29-clip).** Headroom was 157,704 B; the
  unmodified pack file is 190,388 B. The honest squeeze: drop the 24 clips
  GrindCity never plays (`clipForState` speaks exactly
  `skate / skate-stand / skate-air / skate-grab`, with `idle` as the fallback —
  keep those five), prune the freed channels and accessors, embed the atlas.
  Keyframes untouched: resampling measured WORSE (126,052 B at 10 Hz — the
  pack's keys are already sparse), so the shipped GLB carries the pack's own
  curves. Result 125,496 B; shelf totals 2,589,232 B under the 2.5 MB gate
  (~31 KB headroom left — a third skater body still does not fit).
- **Why it's a drop-in.** She shares the boy's skeleton (`root, leg-left,
  leg-right, torso, arm-left, arm-right, head`), her five clips carry his exact
  per-clip key counts (idle 40, skate 16, skate-stand 15, skate-air 20,
  skate-grab 15), and her meters match (0.78 × 0.37 × 0.28 m). Every pose law
  — weldBoots, grabArmTargets, clipForState, the hero crouch/sq/push channels
  — rides both bodies unchanged; the tint recipe rides the girl meshes as-is.
- **The wiring.** `modelUrlFor(ghost)` (rider.js, exported for grindcheck)
  sends `attachRider`'s fetch per-body: player stays boy, ghost is girl.
  `index.jsx` is untouched; both bodies still attach async and `heroFailed`
  still parks a dead fetch on the primitive.
- **Harness:** grindcheck +4 laws (URL per body + never hard-coded boy; shelf
  citizenship incl. entry sizeBytes on disk, LICENSE sha provenance and the
  whole-shelf budget; skeleton + key-count parity against the boy's own file;
  honest trim — exactly five clips, no static/walk strays, atlas byte-equal to
  the boy's and sha-pinned). Mutant `girlurl` (ghost URL back to boy) —
  exactly 1 red. shelfcheck green with the new entry (47 items).
- **Honest gaps left:** the girl ships five clips, the boy keeps his full
  29-clip set — the budget made the call, and the pack's own life lives in
  LICENSE.txt if a future pull frees room; the ghost still rides without
  sq/push/grab-aim (hero-only channels) and never wears the shop's fitout;
  `modelLibrary.js` lists free candidates and was not touched (she is shelf,
  not library).

## The Big Bowl (#3941 slice 54): the attract drops the park's deepest hole

- **The deepest feature, finally ridden.** park.js has always carried a 5 m bowl
  east of the plaza at (38, −7) — deeper than the secret (−2.4) — and no attract
  line ever touched it (letters live west; the driven loop never swung east of
  x ≈ 31 after the secret drain). Slice 54 routes v3 through it: after the secret
  pop lands on the apron east of the rim, wp 8 (37, −5.5) pours over the NE rim
  to the floor (deepest ridden point y −4.9), and wp 9 (28, −11) sits past the
  SW rim so the climb meets the SAME plant gate the other two sites use —
  press t828, slope 0.71, speed 5.45 — and the pop (rise ≈ 2.9 m, past
  MEGA_RISE) leaves the hole westbound at the letter lanes. Third press site,
  second MEGA, five seeds identical at **31546/t2894** (+3100 over 534 ticks
  vs slice 53's 28446/t2360); witness v0 stays 19530/t1035 byte-frozen and
  planner.js is untouched (the change lives entirely in search.js WP_V3 + a
  `plantc` candidate mirroring `plantb`).
- **Why the deep dip.** Shape-swept (rule 8, seed 7): a shallow entry (wp
  34.5, −2.5) bottoms at y −3.55 and arrives at the gate at 4.99 m/s; the
  deep dip falls 1.4 m further, presses hotter (5.45) and pays +268 for 58
  ticks — the deeper the fall, the hotter the press, the higher the pop. A
  north-rim exit was probed too and REFUSED the press outright (the west rim
  climb is the only feed the gate sees) — the SW exit is load-bearing, not
  preference. wp 9 stays south of the SPOT pad; the searched line still never
  latches a rail (grinds 0 across five seeds).
- **Honest ledger.** The bowl press pops onto FLAT plaza past its rim — slice
  48's precedent — so it pays plant + MEGA but no Revert (reverts stay 3),
  and PLANT_KEEP leaves the exit at ~2 m/s: the pushed rebuild leg got ~90
  ticks longer and the slice-51 drain-mean row re-grounded 5.80 → 5.60
  (measured 5.66) with this reason. Commit margins five seeds identical:
  gap 1552, manual 942, plantb 2711, plantc 3806 (the strongest commit on
  the line), coping 562, plant 2061. Coping/QP pins shifted with the leg:
  coping t1416 → t1890, QP press t1847 → t2332, roof gems t2066/t2151 →
  t2599/t2677 (bits 2|1 unchanged, far-row flanks still player-only).
- **Harness:** grindcheck ALL GREEN re-ground (~20 rows: scores/ticks, plant
  counts 2→3, commit table five→six rows, wp references +2). New mutant
  `bowlcgate` (wp 9 candidate gate → false): caught, 1 red — the press is a
  decision, not scenery; without it the line strands in the hole. Re-swept:
  plantgate (now three sites, 2 red), bowlgate, roofwp, crestplant, grabedge
  — all caught. grindhold 6/6 real Chrome @5178, zero page errors.

## MEGA funds the meter (#3941 slice 55): the deepest airs charge the spell twice as fast

THPS4's special meter fills with TRICK POINTS — bigger tricks charge faster,
and the spell is the run's headline. Our slice-4 mirror counted commits —
every trick deposited 1 charge and only Reverts counted double — so the park's
biggest commit (a MEGA AIR, ~800 raw) charged the meter the same as a rail-
grab wink. The economy that rewarded flow funded it slower than the board's
smallest verbs deserved.

- **The law** (`sim.js`, one line inside `addTrick`): `Mega Air` deposits
  **2 charges**, alongside Revert — the meter's second double-funder, same
  "verb funds the spell it names" precedent. Cap 6 and every fire law
  unchanged: the meter still WAITS on the board and the next liftoff spends
  it. Big Air still deposits 1 — the double lives at the tier boundary
  (probe measured: a 2.01 m crest banks 2, a 1.55 m crest banks 1, a
  1.14 m crest banks nothing).
- **What it buys the attract**: with its two MEGA counting double, the
  searched line refills the meter by the coping (READY t1918, where the
  pre-slice earned 5 and stranded full at the line's end), and the next
  liftoff fires OVER THE QUARTERPIPE (t2333) so the closing chain lands ×2:
  Big Air 223→446, WallPlant 189→378, Revert 100→200, bank 2088→4136.
  The attract now demonstrates the flagship's full payoff loop — TWO spells,
  the second doubling the biggest bank on the line.
- **Same ride**: pin **33594/t2894** five seeds identical at the SAME ticks —
  the rule is pay-time arithmetic at the single `addTrick` choke and physics
  never reads the meter (slice 4's identical-physics economy pair still
  proves it). The witness line stays byte-frozen at 19530/t1035 with zero
  spells: it throws no paid airs, so the new deposit has nothing to touch.
  The cabinet ticker teaches the double in one line ("REVERTS + MEGA AIRS
  COUNT DOUBLE").
- **Honest residual**: spell #1's ×2 window covers the big-bowl MEGA commit
  by 3 ticks (t873 inside t695+180) — the same razor the line has carried
  since slice 54; the honesty law pins it as measured, not as luck. The run
  ends with charge 4 — a line mid-build — instead of the pre-slice wasted
  full meter.
- **Harness**: grindcheck ALL GREEN (+1 law: the tier-boundary charge-rate
  probe). All searched-pin rows (~21 across 42 mentions) re-grounded
  31546 → 33594 with the honesty amendment carrying the reason; witness and
  ticks byte-frozen. New mutant `megacharge` (a Mega commit charges one) —
  caught, exactly 1 red. Economy family re-swept: revert, special, charge,
  plantpay, plantgate, plantkeep, bowlcgate, hoardline, pushwitness, pushoff,
  grabname, methodflat — all caught.

## The arrow knows the line (#3941 slice 56): the park finally answers WHERE

Jon's flagship note is *"i kinda stall out"* — and the honest answer was
partly in the furniture: the cabinet tells you the win needs S-K-A-T-E and
the gap, but never **where** they are. THPS's classic hardware is the
objective arrow on screen; this slice bolts ours on. Pure presentation —
`sim.js`, `planner.js`, `search.js` untouched, so the pin family stands
byte-identical WITH the slice in: searched **33594/t2894** five seeds,
witness **19530/t1035** (grindcheck ALL GREEN, unchanged rows).

- **The selector** (`park.js`, new): `nextObjective(letters, gapDone, x, z)`
  is surface arithmetic next to the fixtures it reads — the **nearest
  uncollected letter** (order-free, same law as the win since slice 24),
  the **GAP anchor** (`GAP_CENTER`, the trench's own middle) once S-K-A-T-E
  is spelled, and `null` when everything is banked — nothing left to find.
  Frozen-argument purity law: it writes nothing it is handed.
- **The chip** (`index.jsx`): `➤ NEXT K · 18 m`, gold for letters, teal for
  the trench, under the S-K-A-T-E strip. The glyph's rotation is the
  **screen bearing**: rider and target are both pushed through the live
  camera's `project()` and the arrow turns by the atan2 of that delta — so
  chase cam, orbit cam, free cam and replay all get a true arrow with zero
  camera-yaw bookkeeping. Dark outside the live phase (menus, over).
- **The world mirror**: the hunted letter breathes (`glow 0.85 ± 0.35 @ 5 Hz`)
  while the others hold their steady 0.6 — eyes on the park find the
  objective without lifting to the HUD. Collected letters still collapse.
- **The cabinet teaches it**: new ticker line "THE ARROW HUNTS YOUR NEXT
  LETTER · FOLLOW IT AND THE LINE WRITES ITSELF", and the attract, riding a
  line that banks letters at t345…t1828, demos the chip the whole way.
- **Honest gaps left**: the arrow aims at the nearest objective, not at the
  *best* one — chasing the closest letter can cost the chain (that's the
  player's call, exactly like THPS's own arrow); the label rounds distance to
  whole metres; ~~the gap anchor is the trench middle~~ — taken by slice 57.
- **Harness**: grindcheck ALL GREEN (+7 rows: nearest-law at five rider posts
  against an independent recomputation from the untouched LETTERS table, the
  never-points-at-banked rotation, the gap hand-over with GAP_CENTER's own
  arithmetic, dark-when-banked, frozen-arg purity, the cabinet wire — including
  the screen-space projection law `project(camera)` on BOTH ends and the
  `vst.phase === 'play'` gate — and the ticker line). New mutant `arrownext`
  (nearest-test flipped to farthest) — caught, exactly 1 red.

## The arrow aims the lip (#3941 slice 57): never point at the void

Slice 56's own honest gap: the GAP anchor was `GAP_CENTER` — the trench's
middle, the one place a rider must NOT land. THPS marks the takeoff spot;
this slice moves the arrow onto what the player can actually hit. Still pure
presentation: no physics value moves, so the pin family stands byte-identical
— searched **33594/t2894** five seeds, witness **19530/t1035**.

- **The anchors** (`park.js`): `GAP_LIP` = the kicker K1 pop point (4, 3.2),
  1 m off the real terrain there; `GAP_LAND` = (5, 12), past the trench's
  north edge — a clear pays when the landing grounds at z ≥ `GAP.z1` − 1.2,
  so past z1 is solid, aimable ground. **Both sit outside the hole**: the
  arrow never aims the void.
- **The hand-over** (`nextObjective`): letters still win (nearest, slice 24);
  once the gap is the job, OUTSIDE the corridor (z0 < z < z1) the chip aims
  the lip — and inside it the rider is airborne over the hole (no honest
  ground line runs through it), so the arrow steers the landing instead.
  North of an unpaid try it re-arms to the lip: second run-up, same spot.
- **Structural wire, not comment coincidence**: `planner.js` (WP + WP_SPOT)
  and `search.js` (WP_V3) takeoff rows now *import* `GAP_LIP` — the arrow
  and the driven lines cannot drift apart without the law going red. Values
  unchanged: WP[2] still sits at (4, 3.2), the pins never felt it.
- **Honest gaps left**: the corridor test keys on z alone — a rider grounded
  on the trench floor (dropped in, failed) is steered to the north landing
  while climbing out; the landing is the pad under the witness line's arc,
  not the only survivable one; the letter legs are untouched (nearest, not
  best — slice 56's still-open gap).
- **Harness**: grindcheck ALL GREEN (+6 rows: lip-on-the-kicker terrain check
  recomputed from `parkHeight`, the airborne hand-over with landing-past-z1
  arithmetic and an independent solidity check, re-arm + never-the-void over
  six posts, approach monotonicity (chip distance strictly shrinks to the
  spot you steer for, both legs), the structural planner/search import + row
  wire with WP values pinned, and the new ticker line). New mutant `fliplane`
  (corridor test goes dead — the landing hand-over never fires) — caught,
  2 red (hand-over and monotonicity both guard it). Browser: grindhold green,
  one-off probe 273/273 lit chip frames agreeing with an independent
  recomputation, glyph bearings varying, zero page errors.

## The pit re-arms the lip (#3941 slice 58): ground decides which anchor

Slice 57's own honest gap: the corridor test keyed on z alone — a rider
grounded on the trench floor (dropped in, failed short) was steered at the
north landing while climbing out. The landing across the void is the job of a
rider who is FLYING. This slice makes "over the hole" honest with the two
world facts the cabinet already owns: height and terrain.

- **The law** (`park.js`, `nextObjective`, fifth leg `y`): inside the
  corridor, the landing hand-over now requires NOT being grounded-in-the-pit.
  `sunk` = the park's own floor predicate `overVoid(x, z)` — exactly the test
  `sim.js` sets its paid-clear `overHole` on (sim.js now IMPORTS it: arrow
  and scoring share one predicate, so they cannot drift). `grounded` = y at or
  under the surface plus `AIM_AIR` 0.25 m — the sim lands the instant y
  touches h, so a riding board reads h to the centimetre; a real ollie apex
  clears the margin comfortably. Grounded on the pit floor the chip re-arms
  `GAP_LIP`: the same law the post-gap north already obeys — a failed try is
  paid by the second run-up, not by the first landing. Grounded BESIDE the
  hole on solid ground keeps the landing aim (the pad is reachable on
  wheels); a missing y reads grounded (conservative aim: the takeoff spot).
- **Physics byte-identical**: nextObjective is presentation; the sim.js edit
  is the identical predicate under a name. Pins stand — searched 33594/t2894,
  witness 19530/t1035.
- **Honest gaps left**: a rider stalled dead-centre in the pit is steered
  south to the lip although the north wall is an equal-metre escape (one law,
  one spot — the line says redo the takeoff); the corridor-flying test still
  passes for hops beside the hole (landing aim on solid ground, reachable);
  contact margin 0.25 m means the chip flips to the landing mid-ollie out of
  the pit and back on touchdown — honest, but it flickers if you hop down
  there; letter POSITIONS re-time stays the big open job (slice 57 notes).
- **Harness**: grindcheck ALL GREEN (+6 rows: pit posts grounded aim the lip
  AND price the nearer honest task, the evidence-tightened hand-over (flying
  over void or beside, grounded beside keeps it), conservative missing-y with
  the margin exact at the boundary, never-the-void under ANY evidence over
  nine posts × three heights, the structural overVoid wire into sim.js, and
  the cabinet's fifth leg + ticker line). New mutant `pitblind` (the sunk
  override loses its bite) — caught, 3 red. `fliplane` still caught, 2 red.
- **Browser**: grindhold 6/6 green; live pit probe 5/5 — 118/118 lit chip
  frames agree with an independent recomputation from the park tables, 46/46
  grounded-on-pit-floor frames name the lip distance, 25/25 corridor-flying
  frames name the landing (a real kicker launch), zero page errors.

## Spell the drain (#3941 slice 59): the word reads the way the park flows

The letters were in the wrong places — not the positions, the KEYS. The
park's drain is a physical fact: drop-in → gap lane → north landing →
pipe-floor plate → exit run-out, and every driven line (WP, WP_RAIL, WP_SPOT,
WP_V3) has always ridden that order. The old table stamped those five spots
S-T-E-K-A: the strip lit 1,4,5,2,3, S was banked FREE on the spawn pad
(0.9 m from the rider at t0), and the word closed at alphabetically-first
letter A. THPS's letters read along the line you ride; ours read scrambled.

- **The relabel** (`park.js`): the four positions every line already banks
  keep their coordinates and swap keys to match the drain — gap lane = K,
  north landing = A, pipe-floor plate = T, exit run-out = E. The witness now
  banks **S-K-A-T-E** left-to-right and the word closes on E as the board
  blasts east out of the pipe — the run's signature speed moment.
- **S is earned**: it left the pad for the drop-in face at (5.8, −25),
  floating `parkHeight + 1.1` like its siblings, 6.5 m from the spawn —
  beyond `LETTER_R`. The word starts when you commit to the ramp; the arrow's
  first instruction is now the drop itself (live-probed: `NEXT S · 6 m`).
- **Physics-invisible BY CONSTRUCTION**: the sim pays +50 per letter
  identity-free and `search.js` counts letters without naming them — no
  decision, gate or value reads a key. Pins stand byte-identical: searched
  **33594/t2894** five seeds, witness **19530/t1035**, and the drain stamps
  {S:72,K:215,A:332,T:868,E:1034} seed-invariantly. That byte-freeze is the
  proof the slice moved nothing but labels — the STATE warning about the
  "POSITIONS re-time big-blast" was about moving positions under aiming
  waypoints; reading the keys along the existing line closes the player-facing
  half of that job with zero re-ground.
- **Identity couplings re-grounded**: WP_RAIL's post-grind closer (A→E),
  slice-31's searcher banks E→A (the landing), slice-47's letter-order law
  S-T-E-K-A→S-K-A-T-E, and the comment tables in planner/search name the new
  identities, values byte-stable.
- **Harness**: grindcheck ALL GREEN (+6 rows: drain spelling five seeds, tick
  stamps + byte-identical pin, v3 spelling at 33594/t2894, earned-S
  (spawn-distance + mid-descent bank), the table law (word order, distinct
  spots, flat identity-free payout), the ticker line). Mutants `wordscramble`
  (swap K/T keys — spelling stops matching the ride) caught 4 red,
  `freespawn` (S back on the pad) caught 2 red; `pitblind` — slice 58's
  mutant, caught 3 red but never registered in the nightly `RULES` roster —
  is now registered too. Browser: grindhold 6/6; live strip probe 4/4 (run
  starts with zero letters banked, arrow names S at start, S banks mid-descent
  at tick 88 unsteered, zero page errors).
- **Honest gaps left**: the arrow still aims NEAREST, not next-in-word — an
  arrow-chasing rider banks A, then rides toward E at the exit and banks it
  before dropping in for T, spelling S-K-A-E-T (a fine route, word still
  closes; nearest-not-best is player's call, slice 56's open gap); a rider who
  skips the pipe entirely still must go back for T, which THPS also charges
  for a letter tucked in the bowl; the letters stay static fixtures (THPS
  sometimes moves objectives between sessions — that would be a POSITIONS
  re-time, still open, but the ANCHOR half of that job closed with slice 60:
  the driven lines now follow the letter table wherever it points).

## The arrow reads the face (#4464 polish): heading, commitment, price

Slice 58's own honest gaps, filed back as #4464 after slice 58 shipped. THPS's
arrow reads which way you are POINTED and commits a landing only when the gap
is actually under the board. Three laws, all surface-only arithmetic in
`park.js` — the sim never reads the selector.

- **Headings** (`nextObjective`, sixth leg `hdg`, the rider's own heading):
  grounded in the pit, a north-facing rider (`sin(hdg)` above a 1e-9 epsilon
  — due south at exactly π is float dust, not north) aims `GAP_LAND`: the
  north wall rises +2.2 m off the pit floor as a poured bank, land() carries
  `max(0.94·speed, airVXZ)` up it, and the flat floor (gm < 0.18) takes
  pushes — while the south rim costs +3.2 m (GAP_LIP itself +4.2). The lip
  was never the nearer exit for a north-facing stalled rider; slice 58's
  "second run-up" law stands for south-facing riders and an unreported
  heading (null hdg reproduces slice 58 exactly).
- **Commitment needs the gap under the board**: AIRBORNE inside the z
  corridor over SOLID ground (x outside the trench — both flanks) re-aims the
  LIP, at any facing; no landing is promised while ground is there. Grounded
  beside the hole keeps slice 58's unconditional LAND (the pad is reachable
  on wheels). Airborne OVER the void facing south aims the lip — a backward
  escape promises the retry spot, not the far pad.
- **The flicker dies as a corollary**: at a FIXED heading the chip no longer
  flip-flops over the AIM_AIR margin — north reads LAND through contact and
  apex, south reads LIP through both. The evidence that changes the answer
  is now the FACE (continuous through a hop), not the ground/air contact flip.
- **Close-range price** (cabinet): under 3 m the label drops the metre number
  (`NEXT GAP`, `NEXT K`) — rounded metres at arm's length hide more than they
  tell; beyond it the priced form stands (slice 56's prefix untouched).
  Letters still aim NEAREST, not best — player's call, like THPS (#4464's
  fifth note: unchanged by design).
- **Physics byte-identical**: park.js/presentation only; sim.js, planner.js
  and search.js untouched. Pins stand — witness 19530/t1035.
- **Honest gaps left**: letter POSITIONS re-time (the big re-ground job,
  #3941's own); roof flanks −26/−11 measured dead twice (#4464: do not
  re-probe); a rider beside the hole who ollies straight up will see LAND →
  LIP → LAND — honest per the commitment law, a small echo of the old
  flicker, left as the law reads.
- **Harness**: grindcheck ALL GREEN (+7 rows: pit reads the face (four floor
  posts × north LAND with independent anchor check, south keeps the lip),
  due-south epsilon, commit-over-void both flanks × three facings, slice 58
  survival (beside-hole grounded, null-heading conservatism), flicker-free
  hops at fixed heading, never-the-void under any evidence × any facing, and
  the cabinet's sixth leg + reworded ticker + the two-branch label). New
  mutants `pitface` (heading test inverts) — caught, 2 red — and `freecommit`
  (committed loses its surface evidence) — caught, 1 red. `pitblind` and
  `fliplane` still caught.

## K rides the lip (#3941 slice 60): pickups timed to their tricks

Slice 59 put the KEYS on the drain; slice 60 times the PICKUPS to their
tricks. Four of the five letters already landed on their moment — S banks
mid-drop-in (the commit), A on the north landing, T on the pipe floor, E on
the exit blast — but K banked at t215, mid-lane, while the rider was still
ROLLING AT the takeoff, a whole second before the trick the letter names.
THPS objectives sit where the trick happens; K now does too.

- **K rides the kicker lip**: `LETTERS.K` references the exported `GAP_LIP`
  — the same constant the arrow aims and the lines launch from — so
  lip = takeoff = the word's middle letter is structural, not a coordinate
  coincidence. K banks at t261, ten ticks before the pop (the r=1.5 pickup
  circle at ~8.5 m/s), on five seeds identical; S-K-A now reads drop-in,
  pop, land. A failed try that drops into the trench passes under the lip
  letter (K.y sits 1.1 m above the pit-floor board — Δy > the 2.2 m
  vertical gate) and re-aims at it like everything else at the lip.
- **Physics untouched, BY PROOF, not assertion**: banks pay identity-free
  and the search counts letters without naming them, so a moved pickup
  cannot move the ride — and the pins say so: witness **19530/t1035**,
  searched **33594/t2894**, byte-identical; only the drain stamp's K field
  moved, 215 → 261, re-grounded in the s59 stamp row.
- **The anchors now follow the table** (this is the re-time machinery the
  STATE flag asked for): every letter anchor in `WP`, `WP_RAIL`, `WP_SPOT`
  and `WP_V3` is derived from `LETTERS` via `LIT(k)` at its measured
  offset — 0 m (on the letter: WP_RAIL's E, WP_SPOT's T, WP_V3's T/E) or
  0.5 m (the steering arm leading the r=1.5 pickup: the A-arms, WP_SPOT's
  E-arm). Values byte-identical to the literals they replace. Re-timing a
  letter is now: edit the one table, re-ground the tick stamps — the
  autopilot literals that used to force a hunt through three files are
  gone, and grindcheck pins both halves (offsets ≤ the measured arm, and
  the old literals absent from both sources).
- **Comment hygiene the relabel left**: search.js's seed-7 trace still
  named the U-turn letter K — pre-slice-59 identity — now corrected to T
  (the number 118 is identity-free and stands).
- **Harness**: grindcheck ALL GREEN (+3 rows: K ≡ lip value+source law with
  distinct spots, the eleven-anchor law, the five-seed pop window). New
  mutant `klip` (K back on the lane) caught 2 red; `wordscramble`
  re-pointed at the new K row, still caught 4 red; `freespawn` 2,
  `pitblind` 3, `arrownext` 1, `fliplane` 2. Browser: grindhold 6/6;
  live lip probe 7/7 — attract spells S-K-A with the bank inside 1.5 m of
  the lip and the pop two frames after the bank; a live run's chip says
  NEXT K 8→2 m up the lane, hands to NEXT A on the bank, zero page errors.
- **Honest gaps left**: K shares its exact point with the arrow's GAP
  anchor, so before the word is spelled the chip points at the lip saying
  K, and after the gap it points at the same spot saying GAP — consistent,
  but the two lessons overlap at one place; the letters remain static
  fixtures (positions themselves are now cheap to move, but each re-time
  still costs a stamps re-ground and a searched-pin re-run — THPS-style
  per-session objective moves stay open); the strip and chip still round
  distances to metres (#4464's subject).

## The word moves house (#3941 slice 61): per-session objective spots

THPS charges every new session a park whose objectives have SHIFTED — same
five, new places, so each restart re-teaches where the word lives. Slice 61
opens the per-session job with the tenant chosen by proof, not taste: **S is
the one letter no driven line anchors** (slice 60's eleven-anchor law pins
K/A/T/E into WP/WP_RAIL/WP_SPOT/WP_V3 through LIT), so S is the only spot
that can move without bending a steering line — and an unbent line keeps
every pin.

- **`park.SESSIONS`** — three curated layouts, and the seed is the lease:
  `lettersAt(seed)` indexes them by `seed % 3`. **THE TIP** parks S just off
  the roll-over (5.4, −28.5, +1.1) — the word opens the instant you commit,
  witness t29; **THE DRAIN** is slice 59's mid-descent home (t72), identity
  frozen: layout 0 IS the exported `LETTERS` object; **THE FOOT** parks S at
  the ramp's bottom (6.2, −21.8, +1.1) — earned all the way down, t102.
  K ≡ GAP_LIP, T ≡ pipe floor and the A/E anchors ride in every layout; the
  slice-59 earned-S law (off the pad, mid-descent, +1.1) holds per layout.
- **A moved tenant, not a moved line — BY PROOF**: S banks +50 identity-free
  and no decision reads a bank tick, so the ride cannot feel S moving. The
  eight-seed drive (7/1/5/3/42/2/33594/19530 — all three layouts) is
  byte-identical: witness **19530/t1035**, K/A/T/E stamped 261/332/868/1034,
  S-K-A-T-E, win. The searched line re-runs on a moving park: **33594/t2894**
  at a TIP seed AND a DRAIN seed. Only S's stamp moves — 29/72/102, ≥25
  ticks apart, seed-invariant per layout.
- **Cabinet** (`index.jsx`): the letter meshes re-pose from `lettersAt(seed)`
  every render tick (painted == ridden, and it survives restart/ghost/replay
  without touching any `makeGame` call site); a HUD chip under the strip
  names the lease — `S @ THE TIP`; the ticker teaches it: THE WORD MOVES
  HOUSE — S RIDES THE TIP, THE DRAIN OR THE FOOT · YOUR SEED PICKS. Seeds
  come from `freshSeed()` per run, so a player restarts into a shifted word
  without ever touching a URL; `?seed=` pins one for probes and replays
  (share-codec: layout = f(seed), no new state in the save).
- **Harness**: grindcheck ALL GREEN (+7 rows: table law incl. K≡lip per
  layout + S posture + identity-freeze, earned-S per layout, the seed-as-
  lease law, the eight-seed ride byte-freeze, the three-stamp spacing, the
  searched pin on TIP+DRAIN, the cabinet wiring) and the s59 stamp row
  re-grounded per layout (S: 29/72/102 by seed % 3). New mutants
  `wordstay` (lettersAt frozen on layout 0) caught 2 red; `sdetached` (TIP's
  spot slid 4 m east off the descent line — the word never banks, the ride
  never wins) caught 3 red. `wordscramble` 4, `freespawn` 2, `klip` 2 all
  still stand. Browser: live probe 6/6 (chip names TIP/FOOT/DRAIN for seeds
  1/2/3, the TIP spot banks at (5.4,−28.5) on the live page, ticker line
  seen, zero page errors); grindhold 6/6.
- **Honest gaps left**: the moving word is currently ONE letter — K/A/T/E
  are anchored into the driven lines, so rotating them means re-grounding
  those tables per layout (the machinery now exists: SESSIONS + lettersAt;
  the per-layout WP builders + re-grounded commit stamps are the next
  slice's job); the session chip names the lease but never announces the
  move at run start (no one-shot callout yet); the attract's random seed
  shows all three spots but the attract overlay doesn't say which; K and
  the GAP arrow still share the lip point (slice 60 gap, unchanged).

### Slice 62 — THE WHOLE WORD SHIFTS (all three leases spell)

- **Park** (`park.js`): every lease now carries its own full word at measured
  GROUNDED crossings of the frozen lines — DRAIN 72/261/332/868/1034 (home,
  still identity-`LETTERS`), TIP 29/331/868/911/1034 (tip · K ≡ `GAP_LAND` ·
  pipe floor · pipe-exit rail), FOOT 102/331/868/911/1034 (the same descent,
  S earned all the way down). Both pins byte-identical on every layout:
  witness 19530/t1035, searched 33594/t2894 (verified at seeds 7, 5, 33594).
- **The descent is fixed; the ramp is free** — letters bank only on the
  grounded path (sim.js bank loop is airborne-skipped), and every driven line
  must reach every station: the far COPING fails because the SPOT loop exits
  from the pipe and never rides the far rim; the run-out FLATS fail because
  v3 flies them on its diagonal to the door (measured: a T parked at
  (-17,-2.2) banks on v0 at t989 and on nothing else — the searched word
  never closes and the pin times out). Landing → floor → rail → door is the
  grounded order all lines share, so TIP and FOOT share the trench run and
  differ at the OPENING (S banks 73 ticks apart). E holds the door at t1034
  everywhere — that is what keeps the win tick and the +50×5 freeze standing.
- **Harness**: grindcheck ALL GREEN (+2 rows over s61: the whole-word shift
  law — WORDS62 stamps per layout, pairwise ≥25 (min S 30), moves-from-home,
  three distinct stamp sets — and the searched pin extended to a FOOT seed);
  the s60 pop law is layout-aware (DRAIN: K 1–12 ticks before the air; the
  drain leases: K ≡ landing, after the pop, never before t249). New mutant
  `lettershift` (both GAP_LAND rows +6 m east — K never banks on the line)
  caught 3 red; `wordstay` 4, `sdetached` 4 still stand.
- **Honest gaps left**: TIP and FOOT share the K/A/T stations (opening-only
  difference — see above for why the descent can't rotate); the chip says
  WORD @ <lease> but no callout announces the shift at run start; the anchor
  tables still point at the home LETTERS rows (harmless: every rotated
  station lies on the same physical lines the anchors steer).

### Slice 63 — READ YOUR LEASE (the names are physics; the park reads it aloud)

- **Park** (`park.js`): every lease carries a five-station ROSTER beside its
  letters — DRAIN `S DRAIN · K LIP · A LAND · T FLOOR · E DOOR`, TIP
  `S TIP · K LAND · A FLOOR · T RAIL · E DOOR`, FOOT `S FOOT · K LAND ·
  A FLOOR · T RAIL · E DOOR`. The names are not free strings:
  `stationName(L)` derives each name from PHYSICS CONSTANTS — exit-row
  identity (`LETTERS[4]`) = DOOR, `GAP_LIP` = LIP, the landing-deck z-band
  (`LAND_Z0/Z1`, holding `GAP_LAND` z=12 and the home A row z=13) = LAND,
  `PIPE_FLOOR` (-35,-3.8) and `PIPE_RAIL` (-27,-2.7) = FLOOR/RAIL, and the
  drop-in-face z bands (`FACE_TIP_Z`/`FACE_FOOT_Z`) = TIP/DRAIN/FOOT. That is
  the anchors' "painted == steered" story at last as a LAW, not a comment
  (slice 62's honest gap #4 — partly: the WP tables still *reference* home
  LETTERS rows; what is newly pinned is that the NAMES describe the rides).
  `leaseCallAt(seed)` is pure seed math like `lettersAt` — the same seed reads
  the same card a replay skate'd on.
- **Cabinet** (`index.jsx`): a one-shot drop-in card names the lease and prints
  its whole word (view-loop timer `leaseCallT`, seal-card lineage — the sim
  never sees it, both pins byte-identical; armed in `startGame`, NOT
  `resumeInto`, so a resumed run doesn't re-read a lease already read). The
  slice-61 chip keeps naming it after the card fades. Two stale ticker lines
  died honestly: "K RIDES THE LIP, POP IT" was home-only since slice 62, and
  "S RIDES THE TIP…" still taught slice 61's one-letter move — the ticker now
  teaches the WHOLE word and points at the new call.
- **Harness**: grindcheck ALL GREEN (+4 laws: painted name == steered spot on
  all fifteen stations and the constants reading right themselves; the three
  pinned rosters; `leaseCallAt` == the layout the word stands on over 24
  seeds, phone-safe ≤ 64 chars; the cabinet wired + sim purity + the dead
  lines stay dead). `cab59` re-homed its pin honestly — it had pinned a line
  slice 62 made half-true. New mutants `rosterlie` (TIP K named LIP while it
  rides GAP_LAND) caught 2 red and `callhome` (card always reads DRAIN)
  caught 1 red. Headless drive: seeds 1/2/3 show the right tag + roster at
  drop-in, poll-fade to 0, chip unchanged, zero page errors.
- **Honest gaps left**: the card teaches by telling, not by riding — THPS
  shows the objective LIST with camera hints, and there is still no preview
  flight of the stations; the ticker names the leases but no line in the park
  is marked with its station word (painting the roster onto the deck at the
  stations themselves is the next honest step); K and the GAP arrow still share
  the lip point (slice 60 gap, unchanged); TIP/FOOT still share K/A/T (opening
  only, physics-fixed as measured in slice 62).
- **#4510 — the contract JSON is now honest across resets.** The cabinet's
  coach marks (`coachFlags`, the demo tally, the race card, the squash tell)
  live OUTSIDE the sim, and two leaks let run-to-run view state ride the
  determinism payload: `reset()` forged the run but kept the cabinet's memory
  (`started`, seen beats, the previous race), and `restore()` rewound the sim
  while tricks landed outside it between snapshot and restore (script pads pop
  a real ollie, `markBeat` persists it). Fix: total forgetting now includes
  the coach store — `reset()` scrubs flags/HINTS_KEY/demo/race/squash/attract
  style exactly like it wipes `STORE_KEY` (#3381 doctrine) — and the snapshot
  pack grew a view sidecar, `{ r: packRun(sim, log), v: { coachFlags, demo…,
  lastRace, visSquash, attractV } }`, which `restore()` lands last (after
  `resumeInto`, so the rewind wins). Bare packs still restore (legacy shape).
  contractcheck grind-city 15/15 (was 13/15); the per-100-tick hash samples
  are byte-identical before and after — sim, pins and the replay wire untouched;
  `__grindTest.snapshot/restore` keep the bare packRun shape for the QA legs.

## Slice 64 — TEACH BY RIDING (#3941)

- **Park** (`park.js`): `deckWordsAt(seed)` is the paint table — pure seed
  math like `leaseCallAt`, and it is the CARD'S OWN math: positions ARE the
  `lettersAt(seed)` rows (same objects' numbers, so painted == steered by
  construction, not by agreement), and each word is the roster name, which
  WORDS63 already pins to `stationName(that spot)` — painted == named. The
  words of all three leases draw from eight cans (`PAINT_CANS`: DRAIN LIP
  LAND FLOOR DOOR TIP RAIL FOOT) — the union, none spare.
- **Look** (`art.js`): `wordPaintTexture(word)` caches one canvas per word
  (dark plate, orange border, gold stencil text — the park signage family);
  `buildDeckWords(scene)` returns five planes baked flat into XZ
  (`rotateX(-PI/2)` then `rotateY(PI)` so the top of the word faces north —
  the drain flows drop-in→landing, so the camera reading it is reading road
  text), `depthWrite: false`: the depth-writing letter cards win any overlap,
  the spinning gold outranks paint.
- **Cabinet** (`index.jsx`): the view loop poses the decals per frame from
  `deckWordsAt(vst.seed)` — position at `parkHeight + 0.05`, tilt onto the
  local surface via `setFromUnitVectors` with a normal from central
  differences of `parkHeight` (±0.6 m), so a word on the drop-in face is
  spray paint, not a leaning sign. TEACH UNTIL RIDDEN: opacity eases toward
  `vst.letters['SKATE'][j]` — the same signal the letter meshes read — so the
  park wipes each word as you bank its letter, and a spelled lease leaves
  clean concrete. `startGame` snaps opacity to full (the park REPAINTS the
  fresh lease — crisp with the card, not creeping in behind it; attract may
  have ridden words away before you dropped) and the lease ARMS with a rising
  two-note triangle (392→587) beside `leaseCallT = 3.2`. Sim never sees any
  of it — witness 19530/t1035 and searched 33594/t2894 stand byte-identical.
- **Harness**: grindcheck ALL GREEN (+3 WORDS64 laws: paint==steer==named
  over seeds 0..23, the eight-can shelf, cabinet wired + `sim.js` silent).
  Mutants `paintfixed` (paint ignores the seed) and `paintdrift` (positions
  leave the letter rows) both caught, 1 red each. Headless drive
  (`__grindTest.deckPaint`): seed 7 paints TIP LAND FLOOR RAIL DOOR crisp at
  the physics spots; riding S wipes TIP, riding A wipes FLOOR, the rest keep
  teaching; a fresh seed-3 run paints DRAIN LIP LAND FLOOR DOOR on its own
  seats; zero page errors.
- **Honest gaps left**: the paint faces north everywhere — T (pipe floor,
  approached riding west) and E (exit run-out, east) read side-on; per-station
  yaw is the next honest touch. The tilt rides a coarse ±0.6 m heightfield
  difference, so paint on the lip edge can float over a hard crease. K/GAP-lip
  share and TIP/FOOT share unchanged; still no preview flight (the paint is
  the cheap THPS analogue — the flying camera stays parked).

## Slice 65 — READ IT FROM THE SADDLE (per-station yaw)

- **The turn**: `deckWordsAt(seed)` rows grow a `yaw` — the ride heading at
  each station, measured as the vector from the PREVIOUS station to this one
  (the lease spells its spots in ride order; j=0's approach is `DROPIN_CREST`
  (5.5, −29.5), the deckedge roll-over line the drop-in declares). FLOOR is
  ridden WEST (WP i4→i5 drives to the far coping) so it turns west; RAIL and
  DOOR turn east out of the pipe; the five north-flowing stations (DRAIN TIP
  FOOT LIP LAND) keep slice 64's look — their headings are ≈0, so their paint
  is untouched. The cabinet applies it as `tilt · Rot_y(yaw)`: yaw about the
  plate's own baked normal (local +y), then the heightfield tilt lands it, so
  the word turns IN the surface, never leans out of it. Pure seed math like
  the table itself — a replayed seed reads the same turn it skate'd; sim.js
  never mentions yaw, so witness 19530/t1035 and searched 33594/t2894 stand
  byte-identical.
- **Harness**: grindcheck ALL GREEN (+3 WORDS65 laws: yaw == the ride line
  over seeds 0..23; no word side-on — FLOOR west, RAIL/DOOR east, north band
  unchanged; WP legs back the signs and the sim stays clean). Mutants
  `yawfixed` (yaw pinned to 0) and `yawflip` (atan2 args swapped) caught,
  2 red each; slice 64's `paintfixed` pattern was re-anchored to the new
  table body and still dies. `npm run grindyawdrive` (7/7): seed 7 arms all
  five words crisp at ≤250 ms, page quaternions match the table within
  0.15 rad, the ride wipes TIP on the face and the west-turned FLOOR wipes
  exactly where physics pays at the pipe floor, seed 0 poses DRAIN/LIP/LAND
  north + FLOOR west + DOOR east, zero page errors. `npm run grindyawshot`
  captures the saddle view (`/tmp/forge/grindyaw-saddle.png`): the attract
  bot's westbound pass shows FLOOR running along the descent line.
- **Honest gaps left**: the heading is the lease's ride ORDER, not a
  per-line projection — the WP witness enters the floor ~11° more northbound
  than previous-station→FLOOR measures (inside the word's half-width, so the
  rider still reads the word square, but a per-pass heading would tighten it;
  WORDS65 pins the signs only). The tilt rides slice 64's coarse ±0.6 m
  heightfield difference, so paint at a hard crease can float. K/GAP-lip share
  and TIP/FOOT share unchanged (the next lift — breaking the K↔GAP-arrow lip
  share needs a NEW driven line, priced on #3941); still no preview flight.

## Slice 66 — PER-PASS YAW (the table IS the saddle)

- **The finding**: slice 65's headings are station VECTORS, and the ride
  says otherwise where the line carves. The pipe runs ALONG z and the floor
  letter T sits ON the U-turn — the witness banks it grounded at t868, y −2.8,
  11.2 m/s, already driving EAST (x advances over ±40 ticks around the bank).
  Slice 65's A→T vector faced FLOOR west (−111.8°); WP's own i4→i5 leg says
  −101.9°; the live saddle says +75.6°. The deep commit is ridden OUT of the
  deep — the word must face the way the corner is actually taken.
- **The turn**: `SADDLE_YAWS[layout][j]` freezes the sim's own `heading`
  (cos,sin frame — converted π/2 − h into the paint's (sin,cos) frame) at the
  WORDS62 bank tick of the witness, seed-invariant per layout (measured
  identical on 19530/3/33594, 7/1, 5/2). `deckWordsAt` now reads the table
  instead of recomputing the order vector — FLOOR turns east (+1.32) on every
  lease, RAIL/DOOR settle at their measured +1.28/+1.56, and the five
  north-flowing words shrink to their true lean (TIP −0.03, DRAIN −0.07,
  LAND +0.01/+0.05 — all well inside slice 64's |yaw| < 0.25 band). Pure
  seed math still: the table is a property of the lease, not the roll, so a
  replayed seed reads the same turn; sim.js never mentions yaw or SADDLE_YAWS,
  so witness 19530/t1035 and searched 33594/t2894 stand byte-identical.
- **Harness**: grindcheck ALL GREEN (+5 WORDS66 laws: the word rows carry
  the table EXACTLY over seeds 0..23 — the cabinet's input line; the frozen
  table === the LIVE saddle heading at each bank tick ±0.01 rad, fifteen
  audited numbers across three leases; the U-turn is real — east crossing at
  the floor plate plus the >0.4 rad gap between slice 65's vector and the
  ride; seed-invariance at 1e-9; view-side check on sim.js). WORDS65's three
  laws re-anchored: identity now pins deckWordsAt == SADDLE_YAWS, the
  side-on law re-signed (FLOOR/RAIL/DOOR all east, sin > 0.9), the WP law
  keeps the legs but names them approach legs — the turn is what the saddle
  sees. Mutants `yawfixed`/`yawflip` re-anchored to `yaw: Y[j]` (2 red
  each), NEW `yaworder` (replace the table read with slice 65's vector math)
  and `yawdrift` (+0.3 rad on every entry) caught — the first mutant pair
  that grades the measurement against physics, not just geometry.
  `npm run grindyawdrive` 7/7: page quaternions == table ±0.15 rad on seeds
  7/0, the east-turned FLOOR sits ON the pipe-floor spot and wipes when
  ridden, zero page errors.
- **Honest gaps left**: FLOOR/RAIL headings are the bank-tick instant — the
  rider carves through ±15° across the plate's length, and the word is one
  frozen angle; per-word curvature is out of scope. The tilt still rides the
  coarse ±0.6 m heightfield difference (paint at a hard crease can float).
  K↔GAP-arrow lip share and TIP/FOOT station shares unchanged (breaking
  them needs a NEW driven line, priced on #3941); still no preview flight.
## Slice 67 — BEND IT LIKE THE LINE (per-word arc curvature)

- **The finding**: the bank fires at radius contact ~1.0–1.5 m BEFORE plate
  centre, and the line keeps carving across the plate. Measured off the
  witness, the saddle heading turns 13.5° while the rider crosses THE LAND
  (the landing carve rolls on after the paid bank) and ~9° across THE RAIL,
  while the drop-in faces, LIP and FLOOR cross dead straight — the pipe
  U-turn spends its other 30° over 14 m of pipe, not under the word. So
  WORDS66's one frozen angle per word is the APPROACH heading, and the
  crossing heading at plate centre can differ by 0.43 rad (LAND: −0.42 vs
  +0.01). The paint now shows the bend: `SADDLE_ARCS[layout][j][k]` is the
  paint-frame heading (π/2 − h) at flow station `ARC_D[k]` (±0.36…0 m along
  the plate's text-up axis), sampled at the tick the rider crosses that
  plane (bank ±40 window; a plane past the ride-end freeze takes the final
  approach heading — THE DOOR stops the line at itself, flow −1.045 m at the
  freeze, so its flat row is observation, not invention). Seed-invariant per
  layout to full precision (19530/3/33594, 7/1, 5/2), so it stays pure seed
  math; sim.js never mentions SADDLE_ARCS or the ribbon, so witness
  19530/t1035 and searched 33594/t2894 stand byte-identical.
- **Rendering**: `art.arcWordGeometry(devs)` tiles the plate as a row ribbon
  — joints share corners exactly (boundary direction = the mean of
  the adjacent rows), rows walk a ribbon along the fan, and the baked uv
  (u = 0 at local +x, v = 1 at text-up) drapes the same word canvas over
  the curve. Flat devs reproduce the old plane EXACTLY, and the mesh still
  poses at SADDLE_YAWS with the slice-64 tilt, so every WORDS64/65/66 law
  and the deckPaint bearing stand untouched; the cabinet re-poses geometry
  only when the seed changes (restart/replay), never mid-lease.
- **Harness**: grindcheck ALL GREEN (+6 WORDS67 laws: table identity over
  seeds 0..23 + shape/ARC_D pin; the live-crossing audit — all 75
  flow-station headings the CABINET reads on the three witnesses within
  ±0.01 rad, pins re-driven and standing; seed-invariance of every crossing
  to 1e-9; bend honesty — LAND monotone ≥0.15 rad every lease, RAIL ≥0.10
  on TIP/FOOT, deviations capped at 0.6 rad; straight-where-straight —
  faces and FLOOR spread ≤0.02, plus the door-freeze proof flow ≤ −0.9 m;
  view-side purity). Mutants NEW `arcflat` (flatten the rows to the frozen
  yaw) and `arcreverse` (bend the wrong way) caught at 2 red each — wiring
  AND physics — and the slice-66 pair still red-proofs the yaw table the fan
  hangs off. `npm run grindarcdrive` 8/8: all 25 arc values in the page ==
  the table, row midpoints match a mirrored ribbon within 2 cm with LAND
  drifting −0.129 m and RAIL +0.133 m (the flats 0.000), teach-until-ridden
  survives the bend, slam-death + restart re-arm the fan, zero page errors;
  /tmp/forge/grindarc-{land,rail}.png show the plates from the deck.
- **Honest gaps left**: rows are straight quads between stations — a 5-row
  ribbon is piecewise linear, not a curve through every tick (neighbour
  steps ≤0.08 rad read as paint, not facets). DOOR is flat by freeze, not
  by crossing — a line that rides THROUGH the door would need the sim to run
  on past the win. The plate's tilt still rides the coarse ±0.6 m
  heightfield difference (pre-existing — the RAIL plate at the pipe-exit
  crease can float like a small sign; a finer normal is a cheap follow-up).
  K↔GAP-arrow lip share and TIP/FOOT station shares unchanged (needs a NEW
  driven line, priced on #3941); still no preview flight.

## Slice 68 — HUG THE CONCRETE (per-vertex seating for deck paint)

- **The finding** (measured before touching anything, rule 8): the slice-64
  pose is a RIGID plane — centre on parkHeight + 0.05, attitude from a coarse
  ±0.6 m chord normal. A chord matches the ground at its two sample points
  and nowhere else. At plate density (0.2×0.1 m over the full 2.4×0.9 m) the
  rigid LIP plate floated +37 mm at the kicker's ss² crest, FLOOR 15 mm and
  RAIL 14 mm at the pipe parabola — hairlines the eye reads as a leaning
  sign, not spray paint (grindarc-rail.png, slice 67).
- **The fix is the roof chevron's own trick** (buildRoofLine samples
  parkHeight per vertex): `park.wordSeatDy(W, lx, lz)` answers the local +y
  lift that puts a baked plate vertex exactly SEAT_CLEAR (0.05 m) above
  parkHeight beneath it, reconstructed from the SAME pose the cabinet runs
  (chord normal at SEAT_E, yaw about local +y, same multiply order — plain
  JS, no THREE, so grindcheck audits the exact formula). The lift rides the
  centre normal, which nudges x/z too; two fixed-point passes converge to
  <2 mm even on the crest. `art.seatWordGeometry` bakes it per vertex at
  seed change (restart/replay), so during a lease the hug is a constant.
- **Why every earlier law stands**: the anchor `wordSeatDy(W,0,0) === 0`
  EXACTLY — plate centre, chord tilt and yaw are the slice-64 pose by
  construction, so WORDS64/65/66/67 (position, tilt, bearing, arc rows) are
  untouched; seats are seed math (stations are seed-fixtured), invariant to
  1e-12 across same-layout siblings; sim.js never mentions seats, so witness
  19530/t1035 and searched 33594/t2894 stay byte-identical.
- **Harness**: grindcheck ALL GREEN (+4 WORDS68 laws: anchor + view-side
  purity; the hug — ≤3 mm over all 15 words × 130 sample points where the
  rigid chord left up to 37; honesty — LAND/DOOR ≤1 mm of lift (flat concrete
  seats nothing) while LIP ≥0.03 m, FLOOR ≥0.015 m, RAIL ≥0.012 m must pay;
  seed-invariance to 1e-12 + determinism). Mutants NEW `seatoff` (return 0),
  `seatlift` (bias +6 mm everywhere) and `seatchord` (pose the seat at ±0.05
  while the cabinet poses at ±0.6) caught at 2/3/1 red. `grindarcdrive` 9/9
  (+1 page-side law: every armed plate's own vertices ≤3 mm off the concrete
  through matrixWorld — RAIL 0.0001, flats 0.0000), zero page errors;
  /tmp/forge/grindseat-{lip,rail}.png show the paint lying in the concrete.
- **Honest gaps left**: seating samples the analytic parkHeight, but the
  ground MESH is triangulated at a coarser grid — a plate vertex can still
  catch light against a flat mesh facet mid-slope (bounded by mesh curvature,
  a hairline). Rows stay straight quads between arc stations (slice 67 gap).
  K↔GAP-arrow lip share and TIP/FOOT station shares unchanged (needs a NEW
  driven line, priced on #3941); still no preview flight.

## Slice 69 — HUG THE DRAWN PARK (seats answer to the mesh, not the ideal)

Slice 68 seated every plate vertex onto `parkHeight` — the analytic surface the
physics rides. Measured first (rule 8), that was the wrong surface: the player
never sees `parkHeight`, they see `buildPark`'s triangulation — parkHeight
sampled on a 0.8 m grid, flat-faceted between nodes. Judged against the drawn
ground at 0.05 m, the analytic hug still

- **buried** paint: FLOOR sat −4.5 mm *under* the drawn pipe floor on every
  lease (the facet covering it clipped the plate), RAIL −4.5 mm on TIP and
  FOOT leases, LIP −23 mm at the pipe wall;
- **floated** paint: LIP +66 mm above the crest where the mesh chord cuts
  under the ss² kicker — a shadow-gap the eye reads as a hovering sticker.

- **The fix is a mirror, not a surgery**: `park.meshHeightAt(x,z)` reconstructs
  buildPark's own surface — same grid, same quad split, same shared diagonal
  d–b, same node heights (`parkHeight` at nodes) — and `wordSeatDy`'s solve
  targets `meshHeightAt + SEAT_CLEAR` instead of `parkHeight + SEAT_CLEAR`.
  Piecewise-linear target, so the two-pass fixed point lands 0.00 mm at every
  vertex AND between them (measured at 0.05 m over all 15 words — fine-griding
  the mesh was the other ladder option; the measurement killed it).
  `park.MESH_STEP`/`MESH_RANGE` are now the single source for the grid —
  `art.buildPark` imports them, so a seat and the renderer cannot drift.
- **Why every earlier law still stands**: the cabinet's rigid pose is byte-
  untouched — position on `parkHeight + 0.05`, chord tilt, yaw (WORDS64/65/66/67
  see the same numbers). The anchor `wordSeatDy(W,0,0)` no longer seats 0 on
  slopes: it settles on the centre's drawn-sag correction `((mesh−park)(centre))/R11`
  within the 1 mm convergence bound (FLOOR/LIP bit-exact; mid-facet centres
  pay the last fraction), and stays EXACTLY 0 bit-for-bit on the plaza flats
  LAND/DOOR, where mesh and analytic coincide. Honesty survives: flats seat
  nothing, slopes pay (LIP ≥0.03 m, FLOOR ≥0.015 m, RAIL ≥0.012 m unchanged).
  sim.js never mentions the mesh — both pins byte-identical.
- **Harness**: grindcheck ALL GREEN (WORDS69 laws re-anchored: hug ≤3 mm vs
  `meshHeightAt` over all 15 words × 130 points, with the slice-68 mirror
  inline proving the old target left LIP ≥66 mm float and FLOOR/RAIL ≥4 mm
  burial; anchor = sag-correction ±1 mm, ≤20 mm, bit-zero on flats, plus
  mesh-purity on sim.js; honesty + seed-invariance unchanged). Mutants:
  `seatoff`/`seatlift`/`seatchord` still caught 2→3/3/1 red, NEW `meshrevert`
  (solve back onto parkHeight) caught at 2 red. `grindarcdrive` 9/9 — the
  page resid law now measures against `meshHeightAt` (TIP/LAND/FLOOR/DOOR
  0.0000, RAIL 0.0001), zero page errors; /tmp/forge/grindmesh-{floor,rail}.png
  show the paint lying IN the drawn facets.
- **Honest gaps left**: the mesh still chords every feature at 0.8 m — the
  seats follow it faithfully now, so where the park itself faceted the paint
  does too (the stair comment above applies park-wide); rows stay straight
  quads between arc stations (slice 67 gap); K↔GAP-arrow lip share and
  TIP/FOOT station shares unchanged (needs a NEW driven line, priced on
  #3941); still no preview flight.

### Slice 70 — SMOOTH THE RIBBON (measure first: are those facets on the phone?)

- **Measured before choosing** (the ladder's own condition): the five
  MEASURED headings (SADDLE_ARCS at ARC_D stations, ±0.36…0 m along
  text-up) step up to 0.0783 rad between adjacent stations, and the plate's
  DRAWN boundary is a polyline jointed at every row — so the edge the player
  sees turned up to **5.25° at a joint with 9.1 mm sag** off its
  neighbour-chords. On a DPR-2 phone (844 CSS px, chase fov 72°) that is
  ≈2.1 device px of dog-leg at 5 m, 1.5 px at 7 m — enough to read as
  faceted on the high-contrast paint outline. (Measures: boundary polyline
  of the real arcWordGeometry, worst over all 15 words × both sides.)
- **The fix is stations, not splines**: `art.resampleDevs(devs)` re-times
  the SAME measured headings — piecewise-linear in v, clamped beyond the
  outer stations exactly like the old plate corners — onto
  `art.RIBBON_ROWS = 15` row centres. 15 was picked because its 0.06 m row
  pitch puts row centres 1/4/7/10/13 EXACTLY on the five measured stations
  (±1e-9 m), so the finer ribbon passes through EVERY measurement exactly
  and adds no invented curvature between them (no new minima/maxima). The
  drawn edge then kinks ≤1.63° with ≤1.19 mm sag — **0.28 px at 5 m,
  sub-pixel at every distance the words are read**. Quadratic joints
  (Catmull-Rom) were the other candidate the ladder priced; the measurement
  says linear subdivision is already under the perceptual floor, and a
  spline would overshoot the station-exactness the law below pins.
- **What did NOT move**: `park.js` — the table stays five measured stations
  of witness-crossed headings (WORDS67 stands byte-for-byte); the rigid
  centre pose, the hug (slice 69), the wipe, both pins — resampling is pure
  view-side art at seed-change, `sim.js` never mentions `resampleDevs`,
  `RIBBON_ROWS` or `ARC_D`. Flat devs resample to pure zeros, so straight
  words remain the exact old plane. 15 rows × 5 plates is 150 triangles —
  still less than one lamppost.
- **Harness**: grindcheck ALL GREEN (+3 WORDS70 laws: drawn-edge smoothness
  ≤0.032 rad / ≤2.0 mm with the SHIPPED 5-row mirror inline measuring
  5.24° — the law can see the difference it was written for; station
  exactness ±1e-9 + monotone + flat-stays-flat; wiring and sim purity).
  Mutants: `ribhold` (hold instead of interpolate) 2 red, `ribflat` 1 red,
  `ribrows` (7 rows, misses the stations) 2 red. `grindarcdrive` 10/10 —
  new page leg reads each plate's 16-point right boundary off the live
  geometry (kink 1.70°, sag 1.26 mm, old-mirror 5.21°), the row-midpoint
  mirror now runs on the resampled devs, zero page errors;
  /tmp/forge/grindarc-{land,rail}.png show the carved words with smooth
  edges.
- **Honest gaps left**: rows are still straight quads between the fifteen
  stations (slice 67's gap, now ~4× finer and sub-pixel — quadratic joints
  stay parked until a finer measurement asks); the park MESH still chords
  features at 0.8 m (slice 69 comment stands park-wide); K↔GAP-arrow lip
  share and TIP/FOOT station shares unchanged (need a NEW driven line);
  still no preview flight.

### Slice 71 — SPELL THE LEASE (the chip rides the card; the paint hunts)

- **The cheap juice the ladder named** (slice 62's standing gap — "the chip
  says WORD @ <lease> but no callout ties the chip to the shift"): at drop-in
  the lease card now **reveals its roster word by word** on a beat
  (`SPELL_BEAT = 0.55` s of card time, ride order), and every reveal **kicks
  the matching letter on the SKATE chip** (`KICK_T = 0.28` s scale pulse on
  the inline-block `data-q="letters-chip"` boxes). The letters **colour the
  lease truth**: MOVED-orange `#ff8a3d` where the letter left its home row,
  HELD-green `#7dffb0` where it stayed — from `park.leaseMoversAt(seed)`,
  pure seed math pinned by WORDS71 to `[S,K,A,T]` moved on TIP and FOOT
  (slice 62's whole-word shift) and **zero movers on DRAIN** (the identity
  lease — the spell runs all-green there because home held; the chip can
  never claim a move the table denies or hide one it made). Full reveal lands
  at card t = 1.0 s, 0.3 s before the fade — the lease is complete while it
  is fully lit. Banked gold still wins over the palette (read = commit).
- **The deck hunts with the eye**: the plate at the NEXT objective's station
  now **breathes amber** on the same clock×5 heartbeat the floating letter
  glows on (slice 56's tell, second channel) — `pulse71` gates on the live
  `nextObjective`, so exactly one plate ever leaves neutral white, the breath
  hands over when a letter banks (banked plates are dead-white — paint stops
  teaching what physics paid), and nothing breathes once the word is spelled.
  **Colour channel only** — opacity keeps its slice-64 teach-until-ridden
  meaning untouched, and `sim.js` never sees movers, the spell, the beat or
  the pulse, so both pins (19530/t1035, 33594/t2894) stay byte-identical.
- **Harness**: grindcheck ALL GREEN (+4 WORDS71 laws: the mover table truth
  incl. the 24-seed coordinate equality; the ramp margin on CARD time
  (full@2.2 ≤ fade@2.5 − 0.25); wiring + sim purity; the drive hooks).
  Mutants `moverlie` (movers all-false) 1 red, `spellhold` (beat 0 — the
  card dumps the whole line, no spelling) 1 red, `paintstill` (tint fixed
  white) 1 red. `grindarcdrive` 13/13 (+3 legs): the spell ramp, palette and
  kick polled live (n=1→5, movers [1,1,1,1,0], banked-gold/moved-orange/
  E-green, kick 1.56); the one-word breath with handover (K breathes g 0.70–1
  while banked S sits white); restart re-spells with the breath held on a
  parked rider (E/K full dips and recoveries, all other plates exactly 1) —
  zero page errors.
- **Harness lesson (cost two red drives)**: presentation timers tick per
  rAF frame, house-wide — headless (and slow phones) run the card at ~0.2–0.5×
  wall time while the sim catches up, and the SPOT loop can bank S before the
  second word even lights. The legs therefore measure the ramp on the card's
  OWN clock (`leaseSpell().t` — the same clock WORDS71 pins the formula to)
  and the palette bank-aware; wall-time ramp assertions are a trap here.
- **Honest gaps left**: on a low-fps box the spell plays slower than the
  designer's 0.55 s beat (frame-tied timers — the same house-wide compromise
  every presentation card in this game carries); the preview flight of the
  stations (THPS camera tour) is now the top visible item the ladder parked
  behind this juice; K↔GAP-arrow lip share and TIP/FOOT station shares still
  need a NEW driven line; rows remain straight quads between the fifteen
  stations.

### Slice 72 — PREVIEW FLIGHT (the THPS park tour)

- **The ladder's parked top lift** (candidate 1 since slice 71 re-priced it):
  the attract now **opens by flying the park** before you touch anything.
  `park.tourPathAt(seed)` is the tour as pure seed math — five stops AT the
  lease's own stations (lettersAt coords byte-equal: tour == steered ==
  painted by construction), each with a crane viewpoint standing
  `TOUR_BACK = 6.5` m **past** the station along its approach vector (the
  slice-65 rule; `DROPIN_CREST` opens it), hovering `TOUR_UP = 3.4` m and
  floored at `parkHeight + TOUR_CLEAR = 1.2` m so the body can never sit in
  the concrete it films. Past, not behind: the deck paint is runway-marking
  grammar (word tops face the traffic they direct, slice 64's bake), so the
  face that READS looks back down the line — the camera frames it from ahead.
  The cabinet dwells `TOUR_DWELL = 0.7` s per stop and eases `TOUR_FLY = 0.9` s
  between (smoothstep — the path is the easing; the view-loop card clock,
  lease-card lineage), on a new `camMode 'tour'` (FOV 82, the crane-wide),
  hard-cut in and out per the transition grammar. The camrig stays sovereign:
  `place()` runs with the **station** as subject so the slide/rise protects
  the framing the shot is about, and the clamp still outranks everything.
- **The skip law** (Tony Hawk law #1 of previews): every key that reaches the
  attract KILLS the tour and keeps its exact usual job — arrows still cycle,
  Space still drops straight in; a pointer tap starts the run through the
  tour. The flight never swallows or delays an input, and never re-appears
  in play; every return to the plaza (`toAttract`) re-arms it on the NEW
  lease, which is the feature: the preview re-teaches where the word lives,
  exactly like the lease shift it advertises.
- **The chip names the beat**: centre-top amber chip `S · TIP`, popping on
  arrival (KICK_T grammar) and dimming mid-flight, so the dwell reads as the
  beat; gone the instant the tour drops.
- **Harness**: grindcheck ALL GREEN (+6 TOURS72 laws: stop == lease table +
  determinism across seeds 0..23 and seed+3k; the past-viewpoint +
  never-grounded geometry re-derived from the returned table on all three
  leases; the door law (stop 5's STATION pose identical everywhere — its
  crane view legitimately swings with the feed leg, FLOOR-routed vs
  RAIL-routed) while stop 1 shifts station AND view per lease; the 5–8 s
  clock budget; cabinet wiring + skip-law position + sim purity; the hook).
  Mutants `camsfront` (viewpoint flipped behind — the upside-down-word bug,
  see lesson) 1 red, `cranedive` (crane at station height) 1 red, `tourskip`
  (skip-law line removed) 1 red. `grindarcdrive` 17/17 (+3 legs): the crane
  flies S→K→A in order with stop names EXACTLY equal to `tourPathAt(the seed
  it armed)`, camera within 1.6 m of the table viewpoint at settled dwells,
  clearance never < 0.4 m; skip arm 1 (ArrowLeft mid-flight: tour dead, chip
  dark, still on the attract); skip arm 2 + tap-through (Space drops in, tour
  off in play); re-arm after a finished run at stop 1 of the new lease — zero
  page errors.
- **Harness lesson (cost one bad screenshot)**: a composed shot is a TEST.
  The first build framed every stop from the APPROACH side and the drive was
  green — the screenshot showed the FLOOR word UPSIDE DOWN (law-true,
  player-wrong). Paint orientation is only provable in the picture: shoot the
  dwell and READ it. Flip: `camsfront` now kills the inverted side by law.
- **#3941 slice 73 — TOUR READ** (ladder item 1): the flyover no longer draws
  over what it shows. Look points ride station+`TOUR_LOOK_LIFT` (3.0 m — a
  crane's hair under the 3.4 hover, so the lens tilts a touch DOWN over the
  deck): every station's floating letter projects to 0.707 of screen height
  and the painted word to 0.757 — uniform on all 15 stops (the crane's
  relative pose is translation-invariant when TOUR_UP dominates the floor).
  `park.tourFrameAt(seed, fov)` projects both subjects at the nominal pose
  (three.js lookAt basis rebuilt in pure JS) so grindcheck legislates framing
  without a browser; the drive legs measure the REAL camera and the actual
  viewport: gap between the letter and the `[data-q="attract-title"]` bottom
  edge ≥ 0.15 screen (measured +0.27). Featured letter: while the crane
  DWELLS on a stop, its gold letter beats clock×6 (glow 1.15±0.55 — the
  slice-56/71 heartbeat grammar one notch up) with a KICK_T scale-pop on
  arrival, and the in-run hunt pulse yields (`tourFeatK === null` gate) —
  exactly one letter beats, and it is the one on screen. sim.js never sees
  frame/feat/pulse; both pins byte-identical. Mutants `lookdrop` (lift back
  to 0.9 → framing red ×2) and `pulseoff` (beat flattened → scan red).
  Drive lesson banked: an in-page rAF accumulator beats node-side polling for
  beat/pulse proofs (headless frames straddle KICK_T windows), and gate letter
  evidence on the letter still being UP — the attract bot banks letters
  mid-dwell on slow frames, and a banked collapse is not a missing pulse.
- **#3941 slice 74 — CHIP KICK** (cheap-juice rung): the scoreboard breathes
  with the run, not just the card. After the lease card retires, the chip box
  for the NEXT letter beats clock×5 (the slice-56 world tempo, scale 1.00–1.14)
  in its lease truth colour — MOVED #ff8a3d / HELD #7dffb0 from a run-cached
  `park.leaseMoversAt(seed)` (`moversRun`, refreshed on seed change), and the
  ◇ GAP line beats green instead when the trench is the last job — exactly one
  objective line ever pulses, and it is the one the arrow names (drive leg 20
  measures the DOM: one box in the mover palette, text == hook `k`, colour ==
  movers[k], breath swing ≥ 0.04; measured 240 samples, swing 0.140). Legend
  line `■ MOVED · ■ HELD` (data-q `movers-ticker`, the same two hexes) rides
  full through the card's spell, holds 4 s past the retire edge, fades 0.7 s,
  dies — teach WHILE the colours are on screen, then get out of the way.
  `chipKick` hook (k/gap/teach/card/movers) for the legs; sim.js never hears
  any of it, both pins byte-identical. Mutants `pulseall` (pulse every unbanked
  box), `colourlie` (swap the mover colours), `tickerdead` (never arm) all 1/1.
  Harness calibration (advisory legs, poll-grid honesty): the two slice-71 t5
  windows were (0.95, 1.02] with a 110 ms poll — samples land exactly ON 0.950
  on software-rendered frames, so the bound is now [0.90, 1.02] (still ≥ 0.2 s
  above the 0.70 fade); slice-73's `vis.length >= 2` raced the attract bot
  banking letters mid-dwell and is ≥ 1 (stop ORDER stays legislated at leg 18).
- **#3941 slice 75 — RECAP FLIGHT** (ladder item 3): the preview flight,
  earned. After a finished line (and its tape, if it earned a replay), the
  crane re-flies the stops the player ACTUALLY banked, in RIDE order — banks
  K→S→E fly K,S,E, never lease order. Sources: `recap.ridden` (fold of the
  sim's own `letter:k` events) topped up from `Object.keys(sim.letters)` for
  reload-resume honesty, fed to `park.recapPathAt(seed, order)` — a subset of
  `tourPathAt` by construction, but every crane viewpoint re-stands on the
  RIDDEN approach (previous ridden stop; DROPIN_CREST for stop 1), so each
  trick is revisited from the side the line came in on. Two banked letters
  minimum — a flight is a LINE; one grab goes straight to the card. Same
  dwell/fly/kick/chip grammar (the tour chip hoisted to mount once), a soft
  rising triangle per arrival (candidate-2's tick grammar, at chip volume),
  any key/tap lands the flight onto the score (skip law). The replay can call
  `finishOver` twice in one catch-up frame — while a flight owns the screen
  `finishOver` is a no-op (the birth-death trap, live-proven before the fix:
  stops armed, clock frozen, card under a dead crane). `flight` hook
  (on/t/i/dwell/n/stops/ridden/pending) for the legs; grindcheck RECAPS75 +5
  laws (fold honesty, subset+order, ridden-approach crane, honest clock at
  n=2/3/5, wiring+purity); mutants `flyfold`/`flyorder`/`flyview` caught
  1/1/1; grindarcdrive legs 22–24 (25/25, zero page errors): K→S→E flies
  `K:LAND S:TIP E:DOOR`, dwell+fly both seen, camera walks 24.8 m between
  stop poses, chip names the dwelling letter, Space lands it instantly, and a
  one-letter run flies nothing. Sim never hears it — both pins byte-identical.
- **#3941 slice 76 — CHIP TICK** (slice 74's carried candidate 2): the breath
  gets a voice. When the objective the chip breathes for (K/S/A/T/E/'GAP')
  hands to another LIVE objective mid-run, one soft sine tick rings — a
  five-note pentatonic climb (G5 A5 B5 D6 E6), one note per handoff, top note
  reserved for the E→◇ GAP call ("trench ahead"). Quiet laws: the card's
  first light and the all-banked silence stay mute (the card names all five
  words itself; the gap bank ends the breath without naming anything), the
  tick fires only when the token it LEFT has JUST BANKED — a nearest-hop
  between two unbanked letters must never chatter (the arrow flips between
  stations all ride, and a bank-less handoff is a lie) — the 0.055 volume
  sits under the bank's own 1046 ping, and the five-tick counter is per-run
  (a fresh line starts silent). `chipKick` gains `ticks`/`tickTok`;
  grindcheck CHIP76 +2 laws (quiet law + table + paid-prev gate; per-run
  reset + hook visibility), mutants `firstlight`/`silence`/`loudmouth`/
  `stalerun`/`unpaid` caught 1/1/1/1/1; grindarcdrive legs 25–27 (29/29,
  zero page errors): first light traces silent through the whole card and a
  lit second, three arrow-order banks by REAL proximity ring exactly +1 each
  (`K->E E->T T->A`), the ledger closes at ticks == banks with replay/recap
  flight/card silent, and the next drop-in starts at zero. Sim never hears
  it — both pins byte-identical.
- **Harness lesson (low fps: world time ≠ wall time, and card time is
  FRAME time):** GrindCity's presentation timers decrement `DT` once per rAF
  frame, so the 3.2 s lease card at CI's software-rendered 10–15 fps rides
  ~190 frames ≈ 15–20 real seconds — long enough for the drop-in to ride the
  whole line by itself (auto-banks, auto-bails) and poison any leg that
  waits on the card blindly. Legs must budget FRAMES not wall seconds (the
  30 s envelopes of the slice-72/75 pattern) and HOLD the board on the far
  corner — the leg computes the park point furthest from every station —
  until the card retires. And the honest drive order is the ARROW's own
  (bank the letter the breath stands on → the handoff rings), not a fixed
  K,S,E: that is what makes ticks == banks provable and unpaid hops provably
  silent.
- **Honest gaps left**: the flight only runs at the END of a line (mid-run
  replays keep the chase cam); ~~low-third framing lets a big painted plate's near edge
  kiss the bottom of the frame at dwells~~ (closed by the #4555 polish
  pass below — traffic-side stance, every dwelled corner ≤ 0.93); K↔GAP-arrow lip share and
  TIP/FOOT station shares still need a NEW driven line; rows remain straight
  quads between the fifteen stations.

### #4555 polish pass — CLEAN DWELL (post slice 73)

The polish issue's six items, judged on the real camera (drive probes + shots)
and fixed where the numbers said fix:

1. **Near-edge margin (fixed, two causes, zero dolly).** Measured at settled
   dwells, all 8 seeds, live plate corners through the real camera: pre-fix
   0.89–1.46 — the paint cut the bottom frame line at every arc stop. Cause
   one: the crane stood PAST the station along the prev→this CHORD, but the
   plate is baked to `SADDLE_YAWS[j]` — at the arcs those diverge up to ~75°,
   and where they cross 90° the tour flew its own word UPSIDE-DOWN (the eye
   caught an inverted FLOOR at the rim dwell; slice-72's chord-dot law passed
   both sides). The stance now stands on the word's OWN axis, traffic side
   (−heading × TOUR_BACK), where the text-top projects higher than the foot —
   the way the rider reads it rolling in. Cause two: the settle lagged the
   beat at slow frame rates (k 0.22 needed a whole dwell to converge) —
   raised to 0.45/0.5, a flyover snaps onto its marks. A subject-relative
   dolly was built, calibrated (RES 0.40) and then measured redundant: with
   the stance fixed, every corner clears TOUR_EDGE_TARGET 0.93 at f = 1, so
   the machinery was cut (rule 6) and the margin kept as a LAW + drive leg.
   Post-fix measured: **every dwell on every seed lands ≤ 0.93, every word
   reads** (`/tmp/forge/polish4555-rimstop.png`).
2. **Letter findability at phone size (pass, no change).** At 375×667 the
   dwell letter's gold glyph measures ≈49 CSS px (card ≈81 px) against
   concrete, with the slice-73 glow beat and the named chip on top — above
   the icon-legibility floor; shot confirmed.
3. **Frame-zero skip (proven, no change).** Space dispatched the instant the
   attract arms (arm KICK still live, inside the opening hard-cut) drops the
   tour AND drops in; ArrowLeft in the same window cycles the mode and stays
   on the plaza. Two drive legs now keep it.
4. **Mid-run chip discoverability (already closed).** Slice 74's CHIP KICK
   (#4557) pulses the next letter's chip box in its lease-truth colour
   mid-run — the item's pulse-gap was exactly that slice; drive leg 20 of
   grindarcdrive measures it live.
5. **Arrival blips (added).** The silent flight now rings one soft triangle
   per dwell arrival, a fourth higher each stop (C·2^(n/6), 0.035 — quieter
   than the bank arpeggio), armed on the same KICK_T pop that names the
   stop: five stops climbing like the five letters. Pre-unlock it no-ops
   (AudioController guards ctx), so the autoplay law stands.
6. **Phone text crowding (fixed).** At 375 px portrait the coach card +
   ticker column reached 0.705 of viewport height — stacked into the dwell
   letter zone (landscape measured +0.27; portrait had no such law). While
   the crane flies, that whole cluster (`data-q="attract-tourhide"`) fades
   to 0 and returns the moment the board is yours: the preview gets a clean
   shot on the smallest screen too.

Harness: grindcheck +4 laws (the live-corner margin audit at the traffic-side
stance, seeds 0..23; wiring/purity incl. the blip ladder, the crisp settle
constants and the hook's blip/edges fields; the PLATE_HW/HH equality against
the builder) and slice-72's stance law rewritten for the word-axis rule incl.
a text-top-vs-foot readability proof. New mutant `readblind` (stance flipped
back to the blind side → margin + readability red); `camsfront` keeps the old
flip lineage. grindarcdrive +4 legs (8-seed live-corner ≤ 0.93 + blip
ladder, frame-zero Space, frame-zero ArrowLeft, portrait clean-shot). Sim
purity: park/index only — both pins byte-identical.

### Slice 78 — RUN THE UNRUNNED GROUND (v6 RIM line, #4583 stage A)

The pricing comment on #3941 (slice-77 session) is this stage's spec; the
lift itemized there was one NEW driven line. `WP_RIM`/v6 is it.

Shape: legs 0–3 mirror `WP` (the drain — K banks on the lip-approach ticks,
A/K on the gap landing, exactly as the classics). Then, instead of the far
ollie, the dive holds deep: v6 is refused by the seq gate (`bot.v !== 6 &&
bot.i === 5 …`) and by the generic far U-turn (`bot.v !== 6 && st.x <=
-43.5 …`), so the pump law (the B-on-slope > 0.18 every loop already rides)
pays the 2.8 m far wall. The board crests the far COPING grounded onto the
backside strip (x ≤ −45 — park-flat, open at both pipe ends), runs the
coping's length south, swings NE off the pipe's open end, re-dives to the
floor — banking T / the FLOOR letter on the crossing — crests the near wall
and closes the word at E on the exit run-out FLATS. If a send comes up
short, waypoint 6 simply stays unreached: the board rolls back to the floor
and the held pump lifts the next send higher — bowl physics, self-correcting,
bail-free. New pin: five seeds identical **18970/t1238** (witness
19530/t1035 byte-identical — WP_RIM is additive; v0–v5 never read it).

One honest correction to the folklore: slice 62 wrote that no driven line
rides the far rim. Measured here, the far U-turn on v0/v1/v2/v4 *overshoots*
the coping (~63 ticks below x = −45, net ~6.6 m, min z ≈ −5). What was
never driven is the rim's LENGTH — every prior line bottoms out north of
z −8 and comes back. v6's difference is by the metre (net ≥ 8 m to
z ≤ −14, at speed, grounded) and by its exit: it returns to the drain from
OUTSIDE via the re-dive, not back through the mouth. The coverage laws
legislate exactly that spread (prior lines > −8, RIM ≤ −14) so the claim
can never quietly rot.

Why no letter moves (stage B's job, #4583): park.js's slice-62 note gained an
UPDATE line — the ground it called failed-for-siting now has a driven rider;
re-siting TIP/FOOT's distinct K/A/T onto rim ground is stage B, the
searched-pin amendment + K↔GAP law swap stage C. This slice is pin-free BY
CONSTRUCTION: WP/WP_RAIL/WP_SPOT/search/sim untouched, witness byte-stable,
and searched v3 unaffected — v6 joins the ATTRACT rotation, not v3's
rollout competition (the searched pin 33594/t2894 moves only when v6 enters
the search, which is exactly what stage C's amendment prices).

Attract: `STYLE_N` 6→7, nameplate `'RIM'` last; the rotation stays the
variety law's own regex. Teach set unchanged: v6 rides pump/ollie/grab/push
— verbs loops 0/2/4/5 already teach — and `LOOP_EXTRA` gains no key 6, the
same honesty that keeps FLIP (v1) out of the teaching set.

Harness: grindcheck +5 laws (ride pin five seeds; coverage — grounded crest
≥ 40 ticks, rim length to z ≤ −14 net ≥ 8 m, flats ≥ 60 ticks; contrast —
no prior loop below z −8 on the backside; construction — `WP_RIM =
WP.slice(0, 4)`, ollie + U-turn gates refuse v6 by name, selector extension,
witness byte-stable; cabinet — STYLE_N 7 with RIM last). The slice-60 anchor
law grows to thirteen (`WP_RIM[9]` = T arm at 0.5 derived through LIT,
`WP_RIM[11]` = E on the letter). New mutants: `rimcrest` (shorten the crest
→ ride pin + coverage red), `rimbypass` (selector steers v6 down WP → pin +
coverage + contrast red). grindarcdrive leg 28: `?seed=7&style=6` — the chip
reads LOOP 7/7 · RIM, five letters bank in-page, the rider is drawn to
x ≤ −45.4, zero page errors (`/tmp/forge/grindarc-rim.png`).

Verify: `npm run grindcheck` · `npm run grindcheck -- --mutate rimcrest` ·
`--mutate rimbypass` · `npm run grindarcdrive` (leg 28, needs dev server).

Slice 79 — FOOT re-hangs the drain (#4583 stage B): TIP and FOOT no longer
share K/A/T. FOOT's word opens at the foot (S t102) and re-hangs the drain's
own committed crossings — K LIP t261, A LAND t332, T FLOOR t868 — so the three
leases now read three distinct words at distinct moments (FOOT sits ≥25 ticks
from TIP at every letter: 73/70/536/43). Why the drain crossings and not v6's
new rim ground: `node scripts/grindsites.mjs` measures the shared-ground map —
v5 never touches the backside strip, v3 bottoms out at z ≈ −4.8 above it, the
flats bands split per loop (v0 z −2.2, v5 z +1.4, v6 z −1.4), and the only
ground every loop shares is the door's doorstep, inside E's 25-tick spacing.
K-commitment (slice 60): DRAIN and FOOT light K in the lip-capture window, TIP
after the pop at the landing. SADDLE rows for layout 2 are the drain's own
measured rows at those ticks (zero re-drive — the ride already passes there);
WORDS62 FOOT stamps 102/261/332/868/1034; WORDS71 mover pattern FOOT
[S] (the word moved under letters holding posts — honest flags); WORDS63
roster FOOT LIP LAND FLOOR DOOR; WORDS67/69 RAIL clauses TIP-only now.
Witness 19530/t1035, searched 33594/t2894, RIM 18970/t1238 all byte-standing.
Remaining on #4583: stage C — searched-pin amendment (v6 in the search
competition) + K↔GAP_LIP point-share swap.

### Slice 80 — THE K↔GAP LINE SWAP + searched-pin amendment (#4583 stage C)

- **Park** (`park.js`): home K comes OFF the arrow's point. `LETTERS.K` now
  rides the lip's ROW — `z ≡ GAP_LIP.z`, `x = GAP_LIP.x + 0.5`, floating 1.0 m
  off its own terrain column — so the objective arrow keeps the takeoff point
  (4, 3.2) to itself while the paint sits beside it on the line every driven
  loop pops along (grindsites phase 0: v0–v6 all cross z 3.2 near x 4). FOOT
  keeps the anchor itself (#4583 B) — its mover flag now honestly reads K moved,
  WORDS71 FOOT [S,K]; `stationName` LIP becomes the row rule (z-row within
  0.55 m of the anchor column). K↔GAP: arrow + letter share the LINE, the
  point is the arrow's.
- **Measured, not assumed** (rule 8, before any edit): grindsites.mjs (rewritten
  — its stage-B anchors had rotted against stage B's own shipped rows) swept
  offsets ±0.5/0.75/1.0. x +0.5 keeps every pin byte-safe and moves exactly one
  stamp: home K 261 → **262** (radius contact 0.5 m down the row lands one tick
  later, lead 9 ahead of the pop, seed-invariant). Saddle −0.0281 and the flat
  0.0894 arc row unchanged; WORDS62[0] K 262; WORDS62[2] (FOOT) stays 261.
- **Searched-pin amendment**: the pricing feared 33594/t2894 would move when v6
  joined the competition. Measured at five seeds {7,1,5,3,42}: searched **stands
  at 33594/t2894**, witness at **19530/t1035**, RIM 18970/t1238 — RIM is 14,624
  short of the searched line, and the K swap moved a stamp, not a score (banks
  pay +50 identity-free and feed no decision; sim.js untouched). New laws keep
  the reasoning beside the numbers so a future pin move names itself as terrain
  or bug.
- **Harness**: grindcheck ALL GREEN; `klip` re-pointed — it now bolts K back
  onto the anchor point and the never-the-point clause catches it (1 red);
  `lettershift` still caught (3 red). ANCH law: fourteen waypoints — the three
  takeoff rows + WP_RIM stand 0.5 from K's paint on K's row; the pre-60 literal
  ban stands (WP[2]/WP_SPOT[2]/WP_V3[2] keep the `GAP_LIP` constant — the point).
- **Player-visible**: on a DRAIN seed the painted K now sits just east of the
  teal GAP marker on the coping lip instead of hidden under it; the FOOT lease's
  chip lights S·K moved; the card reads the same (names derive).
- **Honest gaps left**: FOOT still parks its K on the anchor point (that was
  slice 79's structural re-hang — the law now permits point-riding only there,
  and says so); the arrow chip and the letter can still visually stack on
  FOOT seeds within the r1.5 pickup, 0.5 m apart at pop speed reads close on a
  phone.

### Slice 81 — BREATHE THE DWELL (dwell margin ≤0.87, #4587)

The banked branch `forge/grind-city-polish` (closed PR #4579) held a verified
deeper variant of the #4555 dwell fix; #4587 called for rebasing it onto main,
keeping #4566's traffic-side stance and blip ladder and re-applying the dolly,
the cut and the laws on top. That is exactly what landed.

- **Brake / hold / cut.** `park.TOUR_DOLLY = 2.6` m: the fly leg eases onto a
  BREATHED pose (retreat along the unit station→view axis — subject-relative,
  stance-agnostic), the dwell HOLDS it wide, and the stop-index edge snaps
  pos+look to the composed frame (the beat is its own shot; the look-settle lag
  was dragging the plate edge toward the bottom line for a beat after arrivals).
  The recap flight breathes through the same code path. Live measurement on the
  lens that ships: near edge 0.75–0.79 per dwell stop (was 0.85–0.89 static,
  0.98–1.28 smeared), all-seed worst corner 0.780 → `TOUR_EDGE_TARGET`
  tightens **0.93 → 0.87** and the slice-75 corner audit re-points at the
  breathed pose (node worst 0.772).
- **Voice kept, not re-pointed.** The branch predated #4566: the preview
  already sounds its stops with the ladder (`tourBlip(0)` names stop 1 at the
  arm, `tourBlip(i72)` rings every arrival, `blip == stop index + 1` counted)
  — the shipped mechanism wins, per #4587's "keep #4566's stance + blips".
- **Hook**: tour gains `dolly/near/cardPx/fov`; flight gains `dolly`.
  `near` projects HALF_PLATE m of ribbon seated on `meshHeightAt`; `cardPx` is
  the dwelling card's projected height in REAL pixels — findability is pixels,
  not fractions.
- **The mesh lesson, banked**: the station row's y is the CARD height; the paint
  deck sits ~1.1 m lower. Every framing law seats subjects on `meshHeightAt`,
  never on the row — slice-73's 0.757 word frac was a phantom plane until this
  slice said so out loud. And once a pose is DEFINED, tolerance follows:
  leg-15 tightened 1.6 → 0.3 m around the breathed pose.
- **Harness**: grindcheck ALL GREEN +3 MARGIN81 laws (near bands + gain ≥ 0.05
  every stop + independent re-derivation off the table and the drawn mesh;
  determinism + dolly=0 answers slice-73's nominal; cabinet breath/cut/wiring +
  sim purity), the slice-75 audit re-targeted at 0.87, mutants `dollydead`
  (TOUR_DOLLY→0) and `blipdeaf` (arrival rung removed) each caught 1/1.
  grindarcdrive 38/38, zero page errors, incl. the folded-in first-frame
  Space-drop leg (t=0 answers), the 375×667 portrait leg (card ≥ 50 px, title
  gap ≥ 0.25, near ≤ 0.79) and the re-anchored leg 15.
- **Pins**: witness 19530/t1035, searched 33594/t2894, RIM 18970/t1238 — all
  byte-standing (presentation-only change; the sim never sees the dolly).

Honest gap left: the fly leg is a linear glide between composed frames; the
original THPS2 preview curves its crane path between beats (banked for the
next polish pass, with dwell-time per seed — longer dwells on arc stops where
the word lands late).
### Slice 82 — CURVE THE CRANE + SEEDED DWELL (#4611)

THPS2's preview never glides on a metronome: the crane curves through the
park between beats, and the arc stops hold the shot longer. Both banked
gaps from slice 81 ship here.

- **The arc** (`park.tourFlyPoseAt`): the fly-leg target is the eased lerp
  between the BREATHED poses plus a `TOUR_ARC`·sin(πe) lateral bow along the
  chord perpendicular plus a `TOUR_ARC_LIFT`·sin(πe) climb, floored at
  drawn-mesh + `TOUR_CLEAR`. The bow banks toward the NEXT corner of the
  CRANE chain — the chain of breathed poses, not the station plan: every
  viewpoint retreats ~9 m along its own word axis, so the crane chain turns
  where the deck chain does not (caught at design time: deriving the bank
  from stations put the camera on the outside of corners it visibly turns
  through). sin(πe) = 0 at BOTH edges: segment ends sit byte-exact on the
  slice-81 breathed poses — the dwell, the arrival cut and the drive's 0.3 m
  anchor never felt the curve. Measured worst mid-leg ground clearance 3.65 m
  (the floor never engages; it is law, not luck).
- **Seeded dwell**: `tourPathAt` stamps every stop
  `TOUR_DWELL + min(|SADDLE_ARCS|·TOUR_DWELL_ARC_K, 0.3)` — the sharper the
  word is painted, the later it lands, the longer it holds. A per-seed
  limiter keeps the whole tour inside the slice-72 band: the all-arc TIP
  lease lands at exactly 8.00 s, DRAIN measures 7.80 s. Recap flights
  inherit the dwell of their letters in ride order. `tourBoundsOf/tourTotalOf`
  drive both previews — index replaced its `segT72` floor-division with a
  bounds scan (the metronome is gone; the drive's leg-15 clock followed).
- **Hook**: tour/flight report `dwellSec` + `totSec`; legs bind clock
  expectations to the table, never to constants.
- **Harness**: grindcheck ALL GREEN +4 laws — curved target (edge byte-
  continuity, peak deviation = TOUR_ARC, bank-toward-next-corner, mesh
  floor) via an independent re-derivation off the stop table; seeded dwell
  (band, arc-monotone with strict sharpest-vs-flattest, limiter, recap
  inheritance, determinism); cabinet wiring + sim purity. Slice-81's cab
  law amended (fly travel now goes through the helper — one source),
  slice-73's look law amended (the flight look rides the helper's `ly`).
  Mutants `arcdead` (TOUR_ARC→0), `arcbank` (corner sign flip), `dwelleven`
  (bonus K→0) each caught 1/1. grindarcdrive 39/39, zero page errors: a new
  leg catches the REAL camera mid-fly and measures its lateral deviation off
  the breathed chord (≥ 1.0 m of the designed 2.8 after settle lag).
- **Pins**: witness 19530/t1035, searched 33594/t2894, RIM 18970/t1238 —
  byte-standing (presentation-only; sim.js names none of it).

Honest gaps left: the bow has a fixed amplitude — `TOUR_ARC` does not
modulate with corner sharpness (a 10° bend bows like a 70° one; THPS2 eases
the arc with the turn), and dwell keys off the PAINT arc, not measured
settle — a card that lands late for another reason (long approach, deep
stop) still dwells nominal. Both are measurable with the hooks this slice
added (`near`/`cardPx`/`dwellSec`).

### Slice 83 — EASE THE ARC, SEE THE SETTLE (#4616)

Both slice-82 honest gaps ship here: the crane now bows to the corner it is
flying into, and the dwell folds an approach-settle bonus on top of the
paint arc. Presentation-only again: `sim.js` names none of it — pins
byte-identical by law (witness 19530/t1035, searched 33594/t2894, RIM
18970/t1238 all standing).

- **Sharpness-scaled bow** (`park.tourArcBendAt/tourArcScaleAt`): the same
  cross product the bank sign comes from, over the chord and sight lengths,
  is sin of the corner — `scale = FLOOR + (1−FLOOR)·min(1, sin/SHARP)`
  with `TOUR_ARC_FLOOR = 0.35`, `TOUR_ARC_SHARP = 0.5`. The three leases'
  corners are bimodal (sin 0.83–1.0 at the arcs, ≤ 0.18 on run-ins), so
  measured mid-leg peaks span **0.99–2.80 m** where slice 82 stamped 2.8 m
  on every leg — straight legs still BREATHE (the floor is the slice-82 gap
  word for word), real corners reach the full TOUR_ARC. `sin(πe)` and the
  mesh floor untouched: segment ends stay byte-exact on the breathed poses.
- **Settling dwell**: the approach chord between the two BREATHED poses the
  crane just flew folds into the dwell bonus —
  `settle = min(chord · TOUR_SET_K, TOUR_SET_MAX)` (0.002 s/m, 0.12 s cap),
  added to the paint bonus BEFORE the band cap and the seed limiter, so the
  clock band (0.7–1.0 s) holds and the all-arc lease still lands the limiter
  at exactly 8.00 s. Stop 0 arrives by cut — no approach, no bonus. The
  issue's other axis, deep retreat, is law'd out not guessed: every
  viewpoint sits rd = 7.3 m out on all three leases, so depth adds no
  settle variance in this build.
- **Harness**: grindcheck ALL GREEN — the slice-82 peak law re-points at the
  leg's OWN `TOUR_ARC × scale` (the issue's "re-point ARC82 at the table
  instead of the constant"), the dwell law now asserts every stop EQUALS the
  re-derived combined budget and orders on it; a new slice-83 block pins the
  SHIPPED constants (a flattened scale or dead settle bonus reads red even
  where slice-82 stays green). Mutants `arcbland` (FLOOR→1) and `settledead`
  (SET_K→0) each caught; `dwelleven` re-teethed there after the order-law
  rewrite (PN82 had gone self-consistent). grindarcdrive 41/41, zero page
  errors: the arc witness is per-leg RATIO now (measured / this leg's
  design — attract legs 0.99/0.99, maxDev 2.77 of 2.80), the recap flight
  gets its own deviation leg on the ride-order table (0.99/0.99), and a
  settle leg proves every card lands ≥ 0.15 s inside its dwell. Slice 84's
  real-time tick (#4620, merged between this slice's first green drive and
  its rebase) landed even the cut-in card SETTLED — drift re-measured 0.00 —
  so probe liveness now rides the settled card size (≥ 40 px on the shipping
  lens, near ∈ (0.40, 0.88)) and the drift tolerance stands as feed-forward
  insurance for a lease that breaks. LEGARC 0.55 keeps margin over
  software-rendered CI.

Honest gaps left: the bow shape is symmetric `sin(πe)` — THPS2's crane peak
leans toward the exit leg, not mid-leg; the recap flight inherits dwell
bonuses computed on the TOUR order (its own ride-order chords are not
re-measured — a line that rides long legs first can under-hold slightly);
and the settle bonus is geometric prediction — the drive PROVES the dwell
covers the measured settle, but the dwell itself doesn't feed back from the
live camera.

### Slice 84 — THE CARD LANDS ON TIME (#3941 #4617)

The oldest presentation debt on the shelf, re-listed since slice 71: every
presentation timer decremented one fixed `DT` per rAF frame, so the 3.2 s
lease card rode ~6.4 real seconds on a 30 fps phone and the 15–20 s the
slice-72 drive measured on CI's software renderer. Juice that lands late
reads as lag, and every drive leg since has had to budget FRAMES to dodge
it. This slice cuts the disease, not the symptom.

- **The tick** (`park.presentationDelta(ms, slowMo)`): real seconds, clamped
  at the loop's own catch-up ceiling (`PRES_CLAMP_MS` 250 ms — one long stall
  never eats a whole card) and scaled by the special-trick slow-mo, so a
  punch decays over the seconds the player lives inside the trick. The loop
  derives `raw84`/`slow84` once and `pdt84 = presentationDelta(...)`; the
  SAME constant clamps `raw84`, so loop and helper ceilings cannot drift.
- **What rides pdt84:** every card, chip, flash, kick and camera timer —
  lease card, seal card, roof callout, movers teach, chip kick, share/style
  flashes, manual punch, vis squash/push, tour/flight kicks, revert cam, the
  arrival cut — and BOTH preview clocks (`tourT`, `flightT`). The attract
  flight now crosses the park in its designed seconds at any frame rate.
- **What rides world ticks instead:** the sim-bound presentation counters —
  the coach air window `airT`, the mercy timer `coachT`, all four particle
  systems and the chase-cam ease. Slice 13's rule was one DT per sim tick;
  spilling it across the tick loop is a count (`ticks84 × DT`), so hint
  windows still measure the sim's own seconds. The simTick demo lines
  (`demoT`/`demoAirT`/`demoLit`) keep their byte-exact form untouched.
- **Verification (grindcheck +4 REAL84 laws):** the helper unit (proportional,
  clamped exactly at the ceiling, halved under slow-mo, never negative); the
  cabinet sweep (every named timer rides `pdt84`, `-= DT` is dead in the
  cabinet); the world-tempo counters (ticks84/worldDt84 wired, slice-13 lines
  byte-standing); sim purity (sim.js names none of it) — pins byte-standing:
  witness 19530/t1035, searched 33594/t2894, RIM 18970/t1238. Mutants
  `fixeddt` (re-fix the lease card to DT), `noclamp` (drop the ceiling),
  `slowdeaf` (ignore the slow-mo scale) each caught 1/1. grindarcdrive adds
  a tempo leg: with the CPU throttled 8× the tour clock advances ≈1.0 s per
  real second and the lease card lives ≈3.2 real seconds end to end (a
  frame-tied clock cannot pass this at any throttle).
- **Harness lesson:** with two lanes driving browsers on one box, the strict
  card-clock sampling legs (slice 71's spell window ±0.06 s, slice 73's glow
  swing) flake on coarse evaluate round-trips — measured identical at base
  while lane b's own suite ran. Advisory, recorded here so the next lane
  doesn't chase it; the new tempo leg keeps its thresholds clamp-honest for
  exactly this reason.

Honest gaps left: pause semantics unchanged (presentation timers still decay
while the pause overlay is up, as they always have — a frozen card behind the
overlay waits a designed-real 3.2 s; CLOSED by slice 86 #4621); the low-fps lesson now applies to the
VERIFY/smoke suites' fixed wall budgets only as slack, never as calibration.

### Slice 85 — THE CRANE LEANS, THE RECAP HOLDS ITS OWN TRUTH (#3941 #4631)

Two slice-83 honest gaps, taken verbatim: "the bow shape is symmetric
`sin(πe)` — THPS2's crane peak leans toward the exit leg, not mid-leg", and
"the recap flight inherits dwell bonuses computed on the TOUR order (its own
ride-order chords are not re-measured — a line that rides long legs first can
under-hold slightly)". Presentation-only: `sim.js` names none of it — all three
pins byte-identical by law.

- **The leaned bell.** `park.tourArcShape(e) = sin(π·e^p)` with
  `p = ln(0.5)/ln(TOUR_ARC_PEAK)`, `TOUR_ARC_PEAK = 0.62`: the same unit
  height bell, re-timed so its crown sits at e = 0.62 (≈0.58 of leg TIME —
  e is already the smoothstep). ZERO at both edges (1e-12 / 1e-9), one hump,
  never above 1 — so segment ends stay byte-exact on the slice-81 breathed
  poses and the dwell, the arrival cut and the drive's 0.3 m anchor never feel
  the curve. `tourFlyPoseAt` rides it for BOTH the lateral bow and the mid-leg
  climb: the crane swings wide, holds its line through mid-leg, and tucks INTO
  the composed frame already coming home. Slice-83's sharpness scale
  multiplies on top untouched.
- **The recap measures the ride.** `recapPathAt` no longer copies tour dwells.
  Each stop's settle is re-measured from the FLIGHT's own chord of breathed
  poses (stop 0 arrives by cut — no approach, no bonus, mirroring the tour),
  the station's paint-arc bonus rides unchanged, caps into the slice-72 band
  (0.7–1.0 s), and a per-flight limiter keeps the whole recap ≤
  `TOUR_TOTAL_MAX`. A line that banks the tour's last letter first no longer
  holds an approach it never flew, and back-to-back far stops hold longer.
- **Harness (grindcheck +4 laws):** the shape unit (edges zero, unit crown AT
  the constant, monotone one-hump, closed form re-derived against a fresh
  formula, `TOUR_ARC_PEAK ≥ 0.58` hard — `sin(πe)` is retired from this
  game's vocabulary); the tilt THROUGH the pose (over seeds 0..23 × every leg
  the lateral deviation crowns at e ≥ 0.58, all 96 legs); the recap
  re-measure (seeds × 6 ride orders incl. the full line reversed, dwell EQUALS
  the re-derived ride-order budget exactly, stop-0 settle zero, band, limiter,
  determinism, and at least one order differs STRICTLY from inheritance);
  cabinet/sim purity (one curve source in park, tour hook reports the crane's
  live `cam`, sim.js deaf). Slice-82's inline pose mirror and slice-82's
  recap-inheritance expectation re-pointed at the new truths. Mutants
  `peakmid` (symmetrise the bell) caught 2 red, `recapinherit` (revert to
  copied dwell) caught 1 red.
- **Drive (+2 legs):** the lean, through the REAL camera — per completed attract
  leg the lateral deviation off the chord is BACK-loaded: mean(last half)
  ≥ 1.5× mean(first half), leg-mean ≥ 1.8. Calibrated against a lagged-camera
  mirror (k 0.45): symmetric lands at ≈1.17 from settle lag ALONE, leaned at
  2.04, stable 10–60 fps — the margin is only payable by the tilt. The recap
  clock tie — every banked stop's live `dwellSec` equals `recapPathAt(7,KSE)`
  re-derivation, and every one differs from tour-order inheritance
  (>0.005 s ×3) — the re-measure runs in the page, not just in Node.
- **Pins**: witness 19530/t1035, searched 33594/t2894, RIM 18970/t1238 — all
  byte-standing (the sim never hears the bell or the ride chords).

Honest gaps left: the tilt is ONE constant for every leg — THPS2 varies the
swoosh with leg length and corner direction, an adaptive peak stays parked;
slice 83's third item stands (the settle bonus is geometric prediction — the
drive PROVES the dwell covers the measured settle, but the dwell doesn't feed
back from the live camera); pause semantics and the replay slow-mo scale are
the QA lane's (#4621 — shipped as slice 86, just below).

### Slice 86 — THE CLOCK WAITS WITH THE WORLD (#3941 #4621)

Slice 84 stopped the clock lying about wall time; this pass stops it lying
about time when the world isn't running, and about whose world is running —
the two edges the real-seconds swap exposed (the QA polish pass on #4617).

- **Pause holds the card** (`hold84 = pausedRef.current || contractHoldsLoop()`):
  while held, `acc` stops refilling and `pdt84` is 0 — cards, chips, flashes,
  kicks and both preview clocks wait WITH the sim, and `ticks84`/`worldDt84`
  (particles, coach windows, chase ease) get no ticks to spend either. Pre-pass
  a 5 s pause burned 2.65 s of the 3.2 s lease card and it died unseen; now
  the card sits on its beat exactly where the player left it. Photographic
  judgment: `scripts/lib/capture86.mjs before|after` at CPU-2× — before, dark
  on resume (burn 2.65); after, frozen at t = 2.217 through a 4.5 s hold and
  still spelling (n = 3) on resume.
- **Replay slow-mo scale** — `slow84` reads the actor sim actually stepping
  (`replayMode && replaySim ? replaySim.specialT : sim.specialT`). A replay
  of a SPECIAL run halves its own card timers with the tape (slice 4's
  grammar runs the world half-speed; only the LIVE sim's spell used to be
  visible to the timers), and the converse bug dies too: ending a run mid-
  spell no longer pins EVERY replay frame at half speed (the frozen live
  specialT dragged the whole tape).
- **World budgets** (#4621 item 3): the slice-76 card envelope keys off
  `chipKick().card` within 9 real seconds (the 30 s frame-era budget is dead),
  the restart spell poll budgets the card's own 9 s, and the slice-76 in-page
  trace floor moved 30 → 20 card frames (3.2 REAL s at software-rendered
  10 fps ≈ 32 frames; 20 still proves the span).
- **Cadence-gated sampling** (#4621 item 4): every `spellPoll` sample carries
  its own completion-to-completion interval (`.gap`); the strict fifth-word
  floor (t ≥ 0.90) binds only when the previous poll landed ≤ 150 ms ago,
  while the ceiling stays cadence-proof (no lag can reveal a word EARLY), and
  the sample minima scale with median cadence (`minN85 = ceil(base × 110 /
  medianGap)` when the grid goes coarse). Two lanes, one box, one truth: the
  window measures the card or it doesn't speak.
- **Plumbing:** `viewClock: () => ({ slow, hold })` DEV hook reports the
  frame-derived clock so legs measure what the cabinet uses. The sim never
  hears any of it and park.presentationDelta's clamp line is byte-standing —
  witness 19530/t1035, searched 33594/t2894, RIM 18970/t1238 unchanged.
- **Verification:** grindcheck +3 REAL85 laws (hold gates both clocks with the
  ungated forms dead; slow84 actor-sourced with the sim-only form dead; sim
  purity + helper byte-standing) — mutants `nohold` (unfreeze the held clock)
  and `slowsrc` (read the live sim again) each caught 1/1, alongside slice
  84's `fixeddt`/`noclamp`/`slowdeaf` which all still bite. grindarcdrive +2
  legs: the pause verdict live (Escape mid-spell → t frozen ≤ 0.15 s across a
  4.5 s hold, resume lit, then it dies inside its own seconds) and the
  replay-scale regression (end a run with specialT frozen at 5.0 → viewClock
  slow = 1, tape advances ≥ 45 inputs/s — the pinned build crawled ~30). The
  slice-4 half-speed cabinet law and slice-84's derivation law were
  re-grounded to the new shape, not weakened.

Honest gaps left: the replay half-speed half is proven by the actor-sourcing
law plus the full-tempo regression plus the live spell (viewClock slow = 0.5
while `specialT` burns) — no drive yet rides a REAL SPECIAL run into replay to
watch a card timer halve mid-tape (the tape shares the single derived `pdt84`,
same code, different trigger); `stepLife`'s city life rides `clock`, which now
stands still during a hold — a paused plaza is a silent plaza, by design.
### Slice 87 — THE CROWN RIDES THE LEG (#3941 #4640)

Slice-85's honest gap, taken verbatim: "the tilt is ONE constant for every
leg — THPS2 varies the swoosh with leg length and corner direction, an
adaptive peak stays parked". This slice parks no more.

**The design.** The tuck-in — the crane unwinding its lateral swing before it
lands the composed frame — is a SPATIAL manoeuvre: it eats a roughly fixed
WIDTH of line, not a fixed fraction of time. So the leg that travels farther
must hold the wide line longer to have the same room to settle, and the leg
that banks into a sharper corner swings wider and needs the same. One crown
for every leg therefore lands the beat late on long flights and early on
short ones. `park.tourArcPeakAt(stops, j)` reads both axes off the leg it
flies — the chord of the two breathed poses over the median chord of every
tour leg (measured: 8.1–49.5 m, median 25.1 across the three leases), plus
the slice-83 bend `tourArcBendAt` already computes — and re-times the unit
bell to that crown: `q = clamp(TOUR_ARC_PEAK + 0.10·(chord/25.1 − 1) +
0.08·bend, 0.62, 0.72)`, consumed as `tourArcShapeAt(e, q)`
(`sin(π·e^p)`, `p = ln 0.5/ln q`, unit height, zero at BOTH edges for every
q). `tourFlyPoseAt` asks per leg; the recap inherits transitively, so a ride
that flies 45 m chords crests late whether the attract planned it or not.

**Why the floor is 0.62:** the band's floor IS the slice-85 crown, so the
gentlest legs fly byte-exactly what slice 85 shipped (law: floor legs bow the
constant bell to the centimetre), the lean law's `≥ 0.58` floor survives
untouched, and every adaptation is a late-leaning EXTRA, never a regression.
Calibration against the lagged-camera mirror (k 0.45 per frame, 10/30/60 fps): the constant crown back-loads the drive's lateral
deviation at mean **1.86** @60 fps; the adaptive crown lands at **2.51** and
NO leg measures below the constant baseline at any sampled frame rate — the
player sees a crane that leans harder exactly where the camera has ground to
cover. Ceiling 0.72 keeps the tuck real (a crown at the door leaves no unwind).

**Harness:** `grindcheck` +4 SLICE87 laws — the crown as a design quantity
(closed form re-derived here off the table's own breathe/median maths, bounds
with `MIN ≥ 0.58`, monotone in BOTH inputs on live legs, ≥5 distinct crowns
with spread ≥0.05); the crown through the pose (deviation argmaxes on the
leg's own crown ±0.011 on all 96 legs, edges byte-exact zero, the climb rides
the same adaptive bell, floor legs = slice-85's bell, ceiling legs live); the
recap crowns the RIDE (same law over five ride orders × 24 seeds, ride crowns
past the floor); and purity (`sim.js` deaf, `index.jsx` names no crown
constant — one source). Mutants: `peakfrozen` (crown frozen to the constant)
and `peakflip` (sharper corners crest EARLIER) and `peakfloor` (band slumps
to 0.5) all caught. The slice-82/83 pose mirror re-grounded to the adaptive
crown (derived independently from the exported constants + its own median),
not weakened. `grindarcdrive` +1 leg: the LIVE camera's deviation argmax
rides each leg's crown read through the cabinet's smoothstep clock —
`q̂ = smoothstep⁻¹(q)` (a design 0.72 crests at clock 0.65; the ease
compresses, the camrig only lags). The leg earned its keep before shipping:
the first draft compared against the raw design crown and read
`0.72 → 1.00`, which is how we found that the drive's leg-clock must start
after the stop's dwell (`BN[i]` marks the ARRIVAL, not the fly).
Pins byte-standing: witness 19530/t1035, searched 33594/t2894,
RIM 18970/t1238 — the sim never hears the crown.

Honest gaps left: the crown law reads chord and bend, not the word the leg
carries — THPS2 also slows the sweep over a busy corner (a dwell-coupled
crown, `dwellSec` feeding `q`, stays parked); `TOUR_PEAK_LEN_K/BEND_K` are
hand-calibrated constants, not learned from the lease geometry; the drive's
back-load thresholds keep slice-85's values (the adaptive crane pays MORE
than they cost — raising `leg-mean ≥ 1.8` is the next tightening now that the
crest leg pins the WHEN live).
### Slice 88 — THE BUSY CORNER HOLDS (#3941 #4647)

Slice-87's honest gap, taken verbatim: "the crown law reads chord and bend,
not the word the leg carries — THPS2 also slows the sweep over a busy corner
(a dwell-coupled crown, `dwellSec` feeding `q`, stays parked)". This slice
parks no more.

**The design.** The dwell IS the word's busyness: slice-83 stamps each stop's
hold from the paint arc the plate is drawn on plus the settling chord. A long
dwell means the frame has room to settle INSIDE the hold, so the crane may
hold its wide line later into the leg before tucking into the beat; a short
dwell demands the crown early so the frame is home and still before the cut.
`tourArcPeakAt` gains a third axis — `+ TOUR_PEAK_DWELL_K·(arrival dwell /
TOUR_DWELL_REF − 1)`, the median stop dwell over every lease (0.827 s,
derived at load like slice 87's 25.1 m median chord) — inside the SAME
`[0.62, 0.72]` band. A leg may now sit higher or lower than slice 87 put it,
never outside the adaptive band; a leg whose three axes all sit at the floor
still flies slice-85's constant bell byte-exact. `recapPathAt` re-measures
dwell on the ride's own chain (slice 85), so a recap crowns on the RIDE's
busy corners — the same two stations flown in a different order may crest
differently, no tour-table lookup.

**Calibration** (lagged-camera mirror, k 0.45, 10/30/60 fps): the back-load
mean rides 2.488 → 2.526 @60 fps (3.071 → 3.116 @10, 2.778 → 2.821 @30) and
NO leg drops below the slice-87 minimum (1.86 / 2.08 / 2.34). K = 0.10
matches the sibling LEN_K; bigger K only buys mirror hundredths while pushing
more legs toward the ceiling clamp.

**Harness:** `grindcheck` +3 SLICE88 laws — the word axis as a design
quantity (K ∈ (0, LEN_K], median inside the clock band, dwell span ≥ 0.15 s,
every unclamped leg sits off the slice-87 form with the SAME sign as
(dwell − median), the axis pays ≥ 0.01, and a busier arrival at equal chord
and bend never crowns earlier); the visible crest (for legs the axis shifts
> 0.012, the pose's deviation argmax moves in the SAME direction as the
crown delta — the adaptation is in the frame); the recap's ride-own-words
(where the ride's dwell differs from the tour's, the crown differs by EXACTLY
the dwell delta, byte-for-1e-12). Slice-87's laws amended: the closed-form
re-derivation and the slice-82 pose mirror carry the third axis, and the
two-axis monotonicity now guards equal dwell (a calmer word crowning earlier
at the same length is slice 88's point, not a violation). New mutants
`dwelldead` (term deleted) and `dwellflip` (sign reversed) die 3/2; the
slice-87 trio re-grounded to the new source line, still 2/2/1. Pins
byte-standing: witness 19530/t1035, searched 33594/t2894, RIM 18970/t1238.
`grindarcdrive` 47/47 (its crown leg reads q̂ through the exported law, so it
follows the word axis for free).

Honest gaps left: `TOUR_PEAK_LEN_K/BEND_K/DWELL_K` are mirror-calibrated
constants, not learned from the lease geometry; the three axes are independent
multipliers — THPS2's sweep arguably couples them (a long leg INTO a sharp
busy corner may pay more than the sum), untested; the drive's back-load
thresholds keep slice-85's values (raising `leg-mean ≥ 1.8` toward 2.2 is the
next tightening, gated on two clean drive runs agreeing — the #4621 item-4
sampling flake lineage still blips the live legs once every few runs);
dwell-coupling rides the ARRIVAL stop's dwell only — whether the departure
stop's word also deserves a vote stays parked.

### Slice 89 — THE DEPARTING WORD VOTES TOO (#3941 #4661)

Slice-88's honest gap, taken verbatim: "dwell-coupling rides the ARRIVAL
stop's dwell only — whether the departure stop's word also deserves a vote
stays parked". It stays parked no longer.

**The design.** The ease-out of a long hold eats into the FRONT of the leg
that follows it: a crane that has just lingered on a busy word starts its
flight slower, so the wide crown crests later still. `tourArcPeakAt` gains a
fourth axis — `+ TOUR_PEAK_DEP_K·(departure dwell / TOUR_DWELL_REF − 1)`, the
DEPARTURE stop's dwell over the same median (0.827 s) — inside the SAME
`[0.62, 0.72]` band. `TOUR_PEAK_DEP_K = 0.05` is HALF the arrival axis on
purpose: the arrival's hold is what the beat waits for; the departure only
delays the take-off, so the prior word gets a half-vote, not an equal one.
`recapPathAt` re-measures dwell on the ride's own chain (slice 85), so the
recap hears the word it just held at BOTH ends of the leg — transitive, no
lookup. A leg whose FOUR axes all sit at the floor still flies slice-85's
constant bell byte-exact: all 24 slice-88 floor legs stay clamped at 0.62
(the SLICE89 floor law pins every one of them).

**Calibration** (Node mirror of the cabinet clock — the drive's lagged-lens
measurement re-derived in Node, lag k 0.45, 10/30/60 fps): back-load mean
2.884 → 2.894 @60 fps (3.432 → 3.445 @30, 3.969 → 3.982 @10) — small,
deliberately: K is half the arrival's and a quarter of the leg population
reaches ceiling already. Bigger K (0.08) bought +0.026 mirror but pushed the
prior word toward the arrival's authority; the prior word is the weaker
signal by design.

**Harness:** `grindcheck` +4 SLICE89 laws — the prior-word axis as a design
quantity (0 < DEP_K < DWELL_K, shared median, sign-law on unclamped legs whose
prior word sits >0.06 s off the median, monotone-busier at equal chord/bend/
arrival, pays ≥0.005); sleeping-legs-stay-asleep (every slice-88 floor leg
keeps q = MIN — the half-vote cannot wake the floor); visible-crest direction
(shift >0.006 legs move their pose argmax WITH the axis); recap ride-prior-word
EXACT delta (byte-for-1e-12 on unclamped legs). Slice-87's monotonicity now
guards EQUAL WORDS (both ends); slice-88's sign law binds where the prior word
is median-quiet, its monotonicity guards the prior word, and its recap delta
now carries both ends. `peakfrozen` re-grounded to the four-axis line. Mutants
`depdead`/`depflip` die 3/3; `dwelldead/dwellflip` 3/2 and the slice-87 trio
2/2/1 re-verified unchanged. grindarcdrive: crown leg red under heavy
lane contention — A/B under the SAME load with park.js at origin/main failed
the identical leg class (plus the slice-73 glow-star sampling leg), so drive
green is banked to a quiet box per rule 3; zero page errors every run.

Honest gaps left: the prior-word axis is symmetric-in-time with the arrival
axis (half weight) — whether the ease-out shape deserves its OWN curve (the
departure vote could ride the first e of the leg rather than shift q globally)
is untested; DEP_K mirrors DWELL_K/2 rather than being learned from the
lease geometry; the drive's back-load thresholds keep slice-85's values — the
threshold-raising item stays gated on two clean drive runs agreeing, and the
contention era (#4644's adaptive-resolution legs aside, two browsers on one
Studio) is exactly why that gate exists.

## #4659 — the quality tiers, eyeballed (QA pass, forge slot b)

The clock laws price the tiers; this pass judged how they LOOK, eyes plus
probes at phone viewports:

1. **Lite is the same park.** 390×844@dsf3 `?lite=1`: HUD/chip text is
   pixel-identical (DOM overlay, CSS — dpr can't touch it); the word-rail
   plates stay readable at low camera angles; the shadow under skate reads
   soft and stable at 512. Only long diagonals (rail, drain rim) gain mild
   stair-stepping from MSAA-off. Nothing legibility-bearing is lost.
2. **The step is not a flicker.** Forced-arm under cpu-8 storm, ladder events
   land ~8 s apart (a 40-miss window at storm fps) — each is a settle, not a
   cascade, and every post-step frame keeps plates and text readable (compared
   at dpr 1.5/1.25/1.0). The issue's slower-ladder medicine (80-frame steps)
   was measured and declined: it only delays relief ~20 s for a device already
   losing half its frames. Cross-fade: nothing to hide.
3. **The watchdog is never wrong.** Normal play (desktop + phone viewports):
   steps 0. Slow-mo can't fake a miss — SPECIAL halves the ACCUMULATOR, never
   the real gaps the watchdog reads (slice 4/86 grammar). The arm gate (first
   60 frames ≥80 % ≤20 ms) keeps slow-box browsers out of the ladder entirely.
4. **Lite still sells the sparks.** Pools halve honestly (sparks 220→110,
   spray/dust/burst 160/140/120→80/70/60); one landing kicks 8–16 dust, one
   gem bursts 16 — single events are identical on both tiers; only sustained
   grinds and gem-hoard chains shave late trail particles. Captured lite
   burst: bright-pixel share peaks ~0.15 % — the pop survives.
5. **Cap framing.** Handset dpr-1.5 at 390×844: chips, plates and rails are
   clean, MSAA still smooths the coping; 2→1.5 costs no readability, so the
   44 % pixel saving is free.

**What this pass ships** (making the eyeball half provable): `quality()`
reports `cap` + `coarse`, and grindperf's PHONE leg proves the dpr cap at
BOOT, before the throttle — the old leg read dpr only after the storm, and a
RESCUE step-down (1.25/1) satisfies ≤1.5 by itself, so the law could pass
with the cap logic broken. The PLAY leg now laws item 3's other half: armed
box, no storm, steps stay 0.

Probe lessons (rule-8 one-liners): CDP `Emulation.setEmulatedMedia` pointer
features are ignored by this Chrome build (matchMedia keeps answering false),
but `browser.newPage({isMobile: true})` DOES emulate a coarse pointer — while
`openGame({isMobile})` silently drops that flag (its knob is `touch:`), so
probe #1 measured a desktop page at dsf 3 and cried "cap never fires"; the
correct probe showed dpr 1.5 at boot. And the mean luma-gradient across dprs
is NOT a sharpness proxy — aliasing inflates the low-res side (8.4 at dpr 1
vs 6.9 at dpr 1.25 of the same scene) — which is why this issue is, and
stays, an eyeball check.

**#4621 item 4 lineage:** grindcheck ran 3× on this build — 818/818 ALL GREEN
every time; slice-72 `near=false` / slice-83 recap-ratio never blipped.
Nothing to pin; the sampling-not-fact stance holds. (RESCUE itself flapped
red 3× mid-session at load avg ~11 — PLAY clamped the same runs; green before
and after the spike: box contention, advisory, not chased per rule 3.)

Honest gaps left: shadow-edge crawl under skate is judged from stills only
(no motion audit); real-device coarse-pointer detection remains proven on
hardware alone (emulators disagree by build); the 2→1.25→1 comparison above
ran forced-arm on a throttled box, not a genuinely hot phone.

## #4644 — the clock: why play ever slows, and what keeps it honest

Jon: *"something in the game loop occasionally REALLY slows down the game play"* —
it comes and goes. The loop can make the world slow exactly two ways, and the
session instrumented both instead of arguing (heistclock's method):

1. **A swallowed frame.** `frame()` clamps its delta at `PRES_CLAMP_MS` (250 ms).
   A rAF gap past that silently deletes the difference from world time — the
   mechanism behind "REALLY slows". So the clamp counter is now a hard law:
   zero hits, every long session, every room (attract / play / phone).
2. **The machine can't pay.** Below the harness's vsync floor the accumulator
   drains dry and frames start arriving faster than the world can tick. The
   loop's own absorption (catch-up) covers single hitches; a sustained GPU dip
   (thermal, background app, a browser update landing mid-session) is what
   walks a phone into slow motion.

What the instrument (DEV `__grindTest.perf()`, a per-frame ledger attributing
ms to sim physics / the #3394 search / ghost / coach / ambience / render / view
prep / HUD, plus ticks, clamp hits, the accumulator's honest input `accMs`)
RULED OUT with numbers on this Studio (M3 Ultra, headless Chrome, CPU throttle
8×): the sim (worst tick 1.4 ms @1×), the thinking bot's searches (max ~13 ms,
trigger-gated, not per-frame), the 2 s save pack (mean 0.2 ms), coach/ambience/
HUD (≈0). JS is not the culprit; the residual per-frame cost is GL submit plus
whatever the device's compositor owes.

What ships because of it:

- **`?lite=1`, the phone profile the issue names** (GrindCity never had one):
  dpr 1, MSAA off, 512 shadow map, half particle pools (`buildParticles(scene, k)`
  scales honest capacity — emit/step read `pool.length`).
- **Coarse-pointer default**: phones render at dpr ≤ 1.5 instead of 2 (a 3×
  handset pays 44 % of the pixels it used to; desktop unchanged at 2).
- **`preserveDrawingBuffer` is DEV/`?glbuf=1` only.** Production no longer pays
  the readback-friendly buffer on every frame; every pixel leg in the studio
  already drives the DEV server (openGame exits without its DEV hook), so
  sensing keeps its pixels and players keep their frames.
- **Adaptive resolution** (`#4644`): a device that DEMONSTRABLY does 60 Hz
  (≥80 % of its first 60 frames ≤ 20 ms) that then misses vsync (gap > 32 ms)
  for 40 frames straight trades pixels for time — dpr 1.25 → dpr 1 → shadow
  map 512, one-way within a visit (no oscillation). Slow-box browsers never
  arm (their floor is the harness, and pixel legs need a canvas that stays
  put); DEV `?qarm=1` forces the arm so the ladder is testable here.
- **`npm run grindperf`** — the check the issue demanded ("a long play session
  … shows no frame over budget for the sim and no catch-up cap hits. Leave a
  check behind that fails if a slow path comes back"). Five legs: ATTRACT
  (thinking bot, search budget 50 ms), PLAY (novice input, worst sim tick ≤
  16 ms), PHONE (390×844@dsf2, cpu 8×, dpr cap law), LITE (the profile ships
  what its name promises: canvas at device pixels, zero samples, shadow ≤ 512),
  RESCUE (`?qarm=1` + throttle 8 → `quality().steps ≥ 1`). Its laws are
  pacing-robust on purpose: the honest law is ticks·FIXED_DT ≥
  `accMs` − 2 ticks (`accMs` excludes holds and scales with intended SPECIAL
  slow-mo — shaping is not loss), the coarse law allows one accumulator carry
  per frame against real time (headless Chrome here runs a 10 Hz virtual
  display — raw fps laws would measure the harness, not the game).

Manual mutants (both die): `const LITE = false` reds all four LITE laws
(profile flag, canvas pixels, MSAA, shadow map); neutering the watchdog —
`qMiss >= 40` → `qMiss >= 9999` — reds RESCUE with "watchdog never stepped
down". The check caught its own real bug before shipping: the first watchdog
used `gap84 < 400` as the tab-suspension guard, which threw away the 500–800 ms
frames a genuinely struggling device produces, so the ladder never armed under
the heaviest throttle; RESCUE went red (steps 0), the guard widened to 2000 ms,
green.

Honest gaps left: the GPU's own raster cost is invisible to this harness (the
10 Hz virtual display floors every measurement near 10 fps — the laws
therefore bind the JS/clock budget, and GL waste is cut by construction, not
by pixel-perfect proof); `pres/view` ≈ 1.5 ms/frame @1× is measured but not
yet lawed; the lite dpr floor (1.0) still renders above 640×426 CI shots if a
phone-sized viewport is asked for full quality.

## #4643 slice 90 — the skater faces where he's going

Jon: "cute boy character — but he's facing the wrong way." The Kenney Mini
Skate pack authors its skaters **facing +Z** — pinned from the GLBs, not from
memory (asset law): the boy's cap brim protrudes to z +0.274, past his own
head width (|x| ≤ 0.227); the girl's ponytail trails at z −0.323; both head
bones sit at z +0.026, in front of the spine. `RIDER_YAW` was −π/2 (a
−Z-facing assumption), so the body rode backwards on a correctly-pointing
board. The fix rotates the whole hang: `RIDER_YAW = +π/2` (model +Z → rig +x
= velocity by poseSkater's `g.rotation.y = −heading`) and `FACE = +1` (the
grammar lives in the pack's +Z-forward author space, matching its own
header). Both flips land together, so every tuned LIMB effect on screen is
preserved (the yaw flips the model→rig map; FACE flips the additive x/z
eulers; the two conjugations cancel) — only the body turns to face travel.
Gear z-signs flip with it (helmet visor, kneecaps, toes, socks, elbow nubs:
they were authored against the old mapping); `weldBoots`/`grabArmTargets`
re-map automatically through their Q_YAW conjugations; the INDY/MELON near/far
rail flag flips because `arm-left` now stands on rig −z while `side` remains
the bind-space measurement (+x).

Laws: grindcheck carries the asset axis pin, the compose witness
(sin(RIDER_YAW)=+1, R_y(−h)·x̂ = v̂, knee-fold toward +Z) and the π-mutant
witness; 8 older pose laws re-grounded to the +Z-forward space (the pair
`facedrive` numbers prove both configs fold the same ON SCREEN — a −π/2 rerun
is byte-mirror in limb channels, face-flipped in world space).
`npm run grindriderface` drives the LIVE page: head/chest/nose axes read from
the real three.js chain over ≥25 grounded ticks with the heading swept ≥4
octants must satisfy head·v̂ > 0.9, chest·v̂ > 0.9, nose·v̂ > 0.99; switch
stance mirrors lead-arm/kick-leg and keeps the face law. The π-mutant
(RIDER_YAW back to −π/2) drives head/chest to −1.000 while the nose stays
+0.999 — the exact shipped bug — and dies on all three facing legs.

Honest gaps (filed to the polish pass, not fixed here):
- `sw` is the grammar mirror, not an anatomical stance: real "regular" is
  left-foot-forward with hips open; here both stances stand square on the deck
  and only the lead/kick assignment flips.
- The grind rail side is presentation-baked (deckRoll always +0.1), so a hand
  grabbed mid-grind hovers the same screen rail whichever side the sim rolled.
  **Closed by slice 91:** ~~the grind rail side is presentation-baked~~ — the
  latch records which side the rail came from and the deck leans onto it (see
  "The grind tilts to the rail" below); the grabbed hand rides the now-tilted
  deck, but its reach direction stays the authored stance (residual below).
- Board nose/tail remain symmetric geometry; the nose axis the law proves is a
  convention (+x), which is fine for facing but won't survive a kicktail look.

## #3941 slice 91 — THE GRIND TILTS TO THE RAIL (which side it came from)

Slice-90's honest gap, verbatim: "The grind rail side is
presentation-baked (deckRoll always +0.1), so a hand grabbed mid-grind
hovers the same screen rail whichever side the sim rolled." The skater
faced travel (slice 90), but the board leaned to one imaginary rail —
a boardslide into the mirror of the same rail looked identical, and the
side the coping actually passed was invisible on the deck.

**The design.** Side is arrival geometry, so the arrival moment records
it: `tryLatch` stores `side` on the grind — the sign of the
skater→rail offset projected on the rider's local +z, negated so
`side` names the RAIL's side as the rider sees it (local +z =
(−sin h, cos h), the exact rig axis slice 90 pinned: `g.rotation.y =
−heading` puts local +x on velocity). The rail at the rider's +z ⇒
side = +1; cross the line and it flips; ride the same rail backwards
and it flips again — it is the rider's frame, not the world's. The
stall takes the same sign at its coping lip, computed before the
position snaps onto the lip. `poseSkater` consumes it: the grind sets
`deckTilt = side · GRIND_LEAN` (0.1) and the stall adds
`side · STALL_LEAN` (0.12) to its shipped −0.55. `rotation.x > 0`
sinks the deck's local +z edge — pinned numerically against the real
three.js chain; the channel named `deckRoll` (`rotation.z`) is nose
attitude, rotation.x is the roll — so side·LEAN drops the deck's edge
toward the rail being ground. The magnitude reuses the old constant,
0.1 — the value the baked tilt already carried — and the shipped
attitudes stay beside it: the rattle (`sin(t·40)·0.05`) and the +0.1
nose pitch ride on, mirror-invariant like they should be.

**Observer-only.** Physics, RNG, scores and the replay wire never read
side: mirrored latch pairs yield grind objects byte-identical in every
field except `side` (pinned), and the witness, searched and RIM lines
stay byte-identical (the existing pins prove it). `grindSide` rides
`stateOf` additive, presentation-channel like `railGrab`. Old shape —
a pre-slice-91 saved run or ghost line — carries no side: the wire
reads 0 and the pose reads 0 as *no lean*, so old lines draw exactly
the old pose. That graceful default is why RUN_V stands: the schema
check enforces the top-level keys only, and `side` nests on `grind`
like `grab`/`grabT` before it.

**Harness:** grindcheck +7 SLICE91 laws — the latch reads the side it
arrived from (one real rail, both sides × both directions: flips
across the line, flips across travel, never 0, the wire matches), the
geometry sign pinned (the +u approach projects >0 and the side reads
−1 against the rail's raw geometry — not a coin flip), the observer
strip (mirrored grinds byte-equal except side), old-line silence
(side-less grind ⇒ grindSide 0), the deck LEANS to the rail
(magnitude + sign on the roll channel, pitch invariant, old shape at
roll 0), the mirrored grind READS mirrored (every non-roll channel —
g, pitch, flip, torso, head, brim, arms, legs — byte-equal across the
side pair and the old shape, while the rig-visible sig flips), the
stall leans onto its coping too, and one-source purity. Mutants:
`raildead` (side baked to +1) dies 3 red, `railflip` (inverted sign)
1 red, `railflat` (pose eats the lean) 2 red. One existing law
re-ground: slice 26's tryLatch window widened 3200→3900 because the
latch grew the side block (slice-43 precedent) — same probe, same
margins.

Honest gaps left:
- The rail-grab arm's reach direction is the authored stance toward
  the deck (which now tilts to the rail), not solved against the
  rail's actual world point — #4359's aim solve rides flips, not the
  grind side.
- The lean arrives with the wind-channel ease (POSE_WIND) — no settle
  dip as the trucks catch; a real 50-50 sinks a touch on arrival.
- The stall leans its deck to the coping but not its body —
  g.rotation.z still reads only the balance meter; a shoulder-drop
  pass would pair the deck's roll with the body's.

## #3941 slice 92 — THE DEPARTING WORD LEARNS ITS WEIGHT

Slice-89's honest gap, taken verbatim: "DEP_K mirrors DWELL_K/2 rather than
being learned from the lease geometry". It learns now. The doctrine behind the
prior-word axis was sound — a word just held at the departure stop delays the
take-off, so its leg crests later — but its *strength* was a belief: half the
arrival axis, because "the arrival is what the beat waits for". A prior word
can only push the shot by how much of the shot it actually occupies. The tour
clock holds each stop its `dwell`, then flies a fixed `TOUR_FLY` of eased
travel, so a word's share of a median leg's screen time is

`dwell / (dwell + TOUR_FLY)`

measured off the SAME lease median the arrival axis already divides by
(`TOUR_DWELL_REF` = 0.827 s over 15 stops; `TOUR_FLY` = 0.9 s). The departure
axis is therefore the arrival axis DISCOUNTED by that share:

`TOUR_PEAK_DEP_K = TOUR_PEAK_DWELL_K × TOUR_DWELL_REF / (TOUR_DWELL_REF + TOUR_FLY)`
`= 0.10 × 0.4789 = 0.047889`

Zero new constants — the whole value is computed at load from data the axis
already reads. The "half" doctrine becomes *emergent*: a word's share is always
< 1, so `DEP_K < DWELL_K` for any park by construction, and belief's 0.05 was
right to within 4% — geometry signs it rather than replaces it. The learning
RESPONDS: `f(d) = DWELL_K·d/(d+TOUR_FLY)` is strictly increasing across the
clock band, so a park repainted with longer holds learns a stronger prior
(f(cap) = 0.0526 > belief's 0.05 — geometry can now out-vote the doctrine it
used to encode), and a quick-stop park learns a weaker one, with no code
change.

Everything else stands. Same per-leg term
`+ DEP_K·(departure dwell/median − 1)`, same `[MIN, MAX]` band, same median,
same sign law, RUN_V untouched, park.js is still the one source. The shift off
belief pays on every off-median departure leg with sign −(dwell − median) but
stays ≤ 4.41e-4 — a refinement, not a repaint — and the floor bells are
byte-invariant: recomputing every leg's pre-clamp sum at learned K and at
belief's 0.05 pins the IDENTICAL set of 24 legs at MIN (the vote-change is
smaller than the distance any sleeping leg sits from the clamp edge), so the
drive's anchors and slice-85's constant bells never felt it. The witness,
searched and RIM lines stay byte-identical by construction (the crane is
presentation; the sim never hears it).

**Harness:** grindcheck +6 SLICE92 laws — derived equality (K equals
DWELL_K × share with the median re-measured HERE off the lease table,
byte-for-1e-12); the half-mirror retired (K ≠ DWELL_K/2 *exactly*, with the
emergent doctrine bounds 0 < K < DWELL_K and a sane share band); no-belief
source purity (exactly one learned definition on disk, no numeric DEP_K
literal anywhere — the hand-set half cannot silently return); clamp-set
byte-invariance across the whole 24-seed domain (learned-vs-belief floors
identical, each pinned leg reads MIN through the module); the live discount
with sign + whisper bound (≤0.001); and responsive learning across the clock
band. The slice-89 law wording was amended in place (doctrine → learned
discount), its assertions were already bounds and survived untouched. Mutants:
`depbelief` (K re-baked to 0.05) dies 4 red, `depstale` (learned from
TOUR_DWELL's base instead of the median) dies 3 red; `depdead`/`depflip`
re-verified 3/3. All green: 778 laws. Live: grindposedrive 4/4, grindhold 6/6,
zero page errors; grindarcdrive 46/47 — the lone red is the known slice-87
crown-sampling leg (#4621 item 4 family, banked per rule 3: my delta on q̂ is
≤7e-4, two orders under that lens's ~0.05 run-to-run lag noise).

Honest gaps left:
- The share is one park-wide number: each leg still votes the prior word with
  the SAME learned gain; whether the discount deserves to ride the leg's own
  dwell-share (saturating per leg: `DWELL_K·(d/(d+fly) − ref-share)`) stays
  parked — a bigger behavioural change than this calibration slice.
- DEP_K still assumes dwell *is* attention: nothing yet models that a word
  already re-taught on the card (slice 71's MOVED/HELD) needs less hold time
  on the second look.
- Crown-threshold raising (drive back-load mean ≥1.8 → 2.2) remains gated on
  two clean drive runs agreeing — the contention era is exactly why that gate
  exists.

## Slice 93 — THE PRIOR WORD VOTES BY ITS OWN SHARE (#3941, PR #4697)

Slice-92's last honest gap, verbatim: "each leg still votes the prior word with
the SAME learned gain; whether the discount deserves to ride the leg's own
dwell-share (saturating per leg: `DWELL_K·(d/(d+fly) − ref-share)`) stays
parked". It rides now.

The park-wide constant retires. `tourArcPeakAt`'s fourth axis is

`+ TOUR_PEAK_DWELL_K · (tourWordShare(dp) − tourWordShare(TOUR_DWELL_REF))`,
`tourWordShare(d) = d / (d + TOUR_FLY)`

— each leg discounted by how much of ITS OWN shot the prior word holds. Zero
new constants: the same DWELL_K (0.10), the same median (0.827 s), the same
TOUR_FLY (0.9 s); `TOUR_PEAK_DEP_K` is deleted, not re-derived — the discount
is a function of the leg now, not a number on the shelf. Slice 92's learning
survives at the anchor: DWELL_K × share(median) = 0.047889… equals the retired
DEP_K byte-exact, so the park's measured word-share still signs the scale.

What leg-locality buys is SATURATION. A word's share of its frame is always
< 1, so the prior push can never exceed DWELL_K × (1 − ref-share) ≈ 0.0521
however long the hold grows (floor −DWELL_K × ref-share ≈ −0.0479); slice-92's
linear form grew without bound — the crane can no longer crest later than the
shot itself allows. On live legs the compression is a whisper with a hard sign:
per-leg-vs-park-wide pays on every off-median departure with sign
−(dp − median) — a busier-than-median word is pushed LESS than the park
average pushed it (its word already fills its frame), a quieter one is pulled
back LESS — max |Δ| = 0.00527, every crown inside the band. Monotone, never
inverted: at equal chord/bend/arrival a busier prior word never crowns earlier
(live legs), and cap-vs-base prior words on the same leg crown STRICTLY later
while unclamped — slice-89's sign law intact; saturation only caps how late
"later" can get.

The floors sleep byte-exact: recomputing every lease leg's pre-clamp sum under
the saturating vote and under slice-92's park-wide form pins the IDENTICAL set
of 24 legs at MIN — the two forms differ by ≤5.3e-3 and that delta crosses no
clamp edge anywhere in the 24-seed domain (verified, not assumed). Slice-85's
constant bells, the drive's anchors, and the witness/searched/RIM lines never
felt it (park.js is still the one source; RUN_V untouched).

**Harness:** grindcheck ALL GREEN 782 (+4 SLICE93 laws: the per-leg closed-form
match byte-for-1e-12, with two same-lease legs ≥0.15 s apart getting visibly
different crowns — the park-wide constant could never tell them apart; the
synthetic-word saturation ceiling — a 100 s departure lifts the crown by less
than DWELL_K·(1 − ref-share) with the frame unclamped, dwells 10⁻⁶…10⁴ s all
bounded; compression-without-inversion monotone; one-law purity — exactly two
DWELL_K terms and two tourWordShare calls in tourArcPeakAt, no DEP_K left
anywhere in src/). Slice-88/89/92's laws re-ground in place to the saturating
closed form (qSub/qWithPrior/qExp87/qM, the recap two-word delta, and
peakfrozen's target line), with precedent-threshold amendments: the prior-axis
pay 0.005 → 0.004 and the crest-visible filter 0.006 → 0.003 — saturation
shrinks what a busy departure can buy. Mutants: `depglobal` (the park-wide
constant back on the shelf) dies 2 red, `depunsat` (the median tangent —
matches at the median, unbounded away from it) dies 2 red; `depdead`/`depflip`
re-verified 3/3. Live: grindposedrive 4/4, grindhold 6/6, zero page errors;
grindarcdrive 46/47 — the red legs are the known slice-87 crown-sampling /
#4555 phone-margin flakes (this box swings 44–46/47 run-to-run; the delta
onto q̂ is ≤5.3e-3, an order under that lens's ~0.05 lag noise, banked per
rule 3).

Honest gaps left:
- `tourWordShare` still treats every parked word as attention (slice-92's
  note, now one level deeper): a word the card already re-taught (slice 71's
  MOVED/HELD) could saturate EARLIER — a per-word re-look discount inside
  the share.
- The arrival axis stays linear in dwell: if saturation is right for the
  prior word, `DWELL_K·(share(dw) − ref-share)` may be its natural twin —
  a bigger change, every arrival-leg crown moves.
- Crown-threshold raising (drive back-load mean ≥1.8 → 2.2) remains gated on
  two clean drive runs agreeing — the contention era is exactly why that gate
  exists.

## Slice 94 — THE BUSY CORNER SPEAKS IN ITS OWN SHARE (#3941, PR #4716)

Slice-93's last honest gap, verbatim: "the arrival axis stays linear in dwell:
if saturation is right for the prior word, `DWELL_K·(share(dw) − ref-share)`
may be its natural twin — a bigger change, every arrival-leg crown moves".
The twin lands.

`tourArcPeakAt`'s third axis is now

`+ TOUR_PEAK_DWELL_K · (tourWordShare(dw) − tourWordShare(TOUR_DWELL_REF))`,
`tourWordShare(d) = d / (d + TOUR_FLY)`

— the arrival word discounted by how much of ITS OWN shot it holds. Zero new
constants, and no linear dwell ratio survives anywhere in the crown law: both
word verbs speak share, symmetric on the same median — slice-89's half-mirror
has now fully dissolved (the prior word stopped being the weaker signal when
both ends saturate identically; what remains of the doctrine is the compression
against the old linear form and the empty DEP_K shelf, both still pinned).
What saturation buys on the arrival axis: the push is bounded at
DWELL_K·(1 − ref-share) ≈ 0.0521 above and −0.0479 below however long the hold
grows — no corner can crest later than the shot itself allows. Near the median
the twin runs at share(m)·(1 − share(m)) ≈ 0.2496 of the linear slope: the
park's learned word-share times its complement, one byte, both anchors —
DWELL_K·share(m) still equals slice-92's learned DEP_K byte-exact.

The repaint is real (seeds 0..23 × every fly leg, pre-clamp sums): 24 of 96
seed-leg sums shift vs slice-93's form, max |Δ| = 0.01616 — and the floors
sleep through it: recomputing every leg under the saturating twin and under
the linear form pins the IDENTICAL set of bells at MIN (the compress-toward-
zero delta crosses no clamp edge anywhere in the domain), every pinned leg
reads exactly MIN through the module. Sign law holds (unclamped leg off the
word-less form with sign +(dw − median)); monotone, never inverted (a busier
arrival at equal chord/bend/prior never crowns earlier; synthetic base-vs-cap
words crown strictly later unclamped, and on 24 legs a 0.7→1.0 s arrival gap
moves the crown — saturation compresses, it never flattens).

Pay amendments per the slice-89→93 precedent: live dwells span 0.713–1.000 s,
so the saturating axes pay ≤0.0047 each — slice-88's word-pay floor 0.01 →
0.004, its crest-visible filter 0.012 → 0.004, and slice-89's observable
prior-pay 0.004 → 0.003 (measured pure satDep window ≤0.00367 once the twin
compresses the floor clamps too). Slice-89's sleeping-legs law keeps its
HISTORICAL linear baseline (the set slice-88 pinned, 24 bells, all still
asleep); its delta/sign laws gained a saturating sibling baseline so the
prior-word signals stay pure.

**Harness:** grindcheck ALL GREEN 788 (+6 SLICE94 laws: per-leg saturating
closed form byte-match with synthetic base-vs-cap discriminability — no LIVE
equal-prior far-arrival pair exists, live dwells correlate along a lease and
clamp at 1.0, so distinctness is proven per-leg synthetically, measured not
assumed; arrival saturation ceiling 10⁻⁶…10⁴ s unclamped; compression-without-
inversion monotone; no-linear-dwell purity + the learned tangent factor
byte-for-1e-6; the identical-pin floors law; the recap's saturating two-word
delta). Slice-82's pose mirror and slice-87/88/89/93's closed forms
(qExp87/qSub/qWithPrior/q93, the recap two-word delta) re-ground to the twin
in place. Mutants: `arrlin` (the linear twin back on the line) and `arrunsat`
(the median tangent, unbounded) join `dwelldead`/`dwellflip`/`depdead`/
`depflip`/`depglobal`/`depunsat` on the red list. RUN_V untouched:
presentation-only; park.js stays the one source.

Honest gaps left:
- The chord axis stays linear in length (`LEN_K·(wd/median − 1)`): a chord has
  no frame to fill, so the share function has no natural reading — if the
  saturation doctrine is right, the chord wants its own bounded transform
  (e.g. a sigmoid around the median) with its own justification.
- Familiarity/re-look discount inside `tourWordShare` (inherited from slice
  93/71): a word the card already re-taught could saturate EARLIER.
- Crown-threshold raising (drive back-load mean ≥1.8 → 2.2) remains gated on
  two clean drive runs agreeing.
- With both word axes saturating symmetrically, whether the PRIOR word still
  deserves a smaller weight than the arrival (THPS2's beat waits for the
  arrival hold) is open: the current form says the symmetry IS the answer;
  a half-weight saturating twin would be a one-constant change if not.

## Slice 95 — THE CHORD LIVES IN ITS RATIO (#3941, PR pending)

Slice-94's first honest gap, verbatim: "the chord axis stays linear in length
(`LEN_K·(wd/median − 1)`): a chord has no frame to fill, so the share function
has no natural reading — if the saturation doctrine is right, the chord wants
its own bounded transform (e.g. a sigmoid around the median) with its own
justification". It lands, with a justification of the chord's own.

`tourArcPeakAt`'s chord axis is now

`+ TOUR_PEAK_LEN_K · tourChordSat(wd)`, `tourChordSat(wd) = (wd − median)/(wd + median)`

— the canonical saturation of a RATIO. Where the word axes saturate because a
word is a *share* of its shot (a share cannot pass 1), the chord reads a ratio,
and ratios live on log scales: `(r−1)/(r+1) = tanh(½·ln r)` is the saturation
odd in ln r. Its physics is RECIPROCAL SYMMETRY — a chord twice the median
pushes the crown out by exactly what a chord half the median pulls home
(±⅓·LEN_K, bit-exact at k ∈ {1.5, 2, 3, 10}). The linear ratio it replaces
paid +0.097 at 2× against only −0.050 at ½×: doubling answered with twice the
voice of halving, on an axis that is itself a fraction of a beat. Bounded at
±1 — the beat can never move by a whole LEN_K however long the leg runs —
sign-preserving, strictly monotone, compressing toward zero on BOTH sides
(|sat| < |r−1| for every r > 0), and zero new constants: same LEN_K (still
0.10), same park-learned median chord (25.1 m, recomputed at load). Near the
median it runs at exactly ½ of slice-87's linear slope — the geometry of
tanh'(0)·½ in log units, pinned byte-for-1e-6, not a fitted K.

The repaint is the loudest of the program (the chord is the crown's dominant
axis): seeds 0..23 × every fly leg, 88 of 96 pre-clamp sums shift, max |Δ|
0.0644 — and the floors sleep through it anyway: the pinned set at MIN is
IDENTICAL to slice-94's (compression lifts any sum by ≤ 0.0172 while every
pinned margin sits ≥ 0.034 deep), every pinned leg reads exactly MIN through
the module, and the adaptive crown stays real: 9 distinct crowns, clamped
spread 0.085 ≥ 0.05. New live lesson: chord compression puts 16 seed-leg sums
on the knife edge where the ARRIVAL twin's ≤0.0047 swing alone decides floor
membership (2 legs per lease — one wakes below-median-word, one stands pinned
because saturation holds a busy lift down); slice-94's floors law therefore
keeps its HISTORICAL linear-chord baseline (it measured what slice 94 shipped),
and slice 95 owns the knife edge in its own law, module agreement included.
No linear dwell-or-chord ratio survives anywhere in the crown law — all three
physical axes now saturate on their own bounded transforms.

**Harness:** grindcheck ALL GREEN 799 (+7 SLICE95 laws: closed-form byte-match
against the RAW reciprocal formula — not the helper, so an off-balance helper
cannot hide in the closed form — plus synthetic 1.15×/0.87× per-leg apart
response on unclamped legs; the helper's own law (zero at median, exact
reciprocity k ∈ {1.5,2,3,10}, monotone, compressive both sides, |sat| < 1 for
chords from a micrometre to a kilometre); median-tangent = LEN_K/(2·median)
byte-for-1e-6 with live pay ≥0.03 (the chord stays the loudest axis); source
purity (no `wd / TOUR_LEN_REF` in the peak line, helper body is the one-byte
ratio, LEN_K unchanged); floors-conservation sat-vs-lin chord, identical pin
set, max shift ≤0.07; the knife-edge law (exactly 16 straddles, module
agrees); adaptive spread + recap byte-match on the ride's OWN chord and
re-measured words). Slice-82/87/88/89/93/94 closed forms re-ground to the
saturating chord in place; slice-94's floors law keeps its historical baseline
with a named amendment comment. Mutants: `chordlin`, `chorddead`, `chordflip`,
`chordunsat` (the SAME median tangent and symmetry written unbounded as
½·ln — only the ceiling catches it), `chordasym` (off-balance denominator; the
closed form's raw formula catches what a mutated helper would hide). RUN_V
untouched: presentation-only; park.js stays the one source.

Honest gaps left:
- Familiarity/re-look discount inside `tourWordShare` (inherited from slice
  93/71): a word the card already re-taught could saturate EARLIER.
- Crown-threshold raising (drive back-load mean ≥1.8 → 2.2) remains gated on
  two clean drive runs agreeing.
- With both word axes saturating symmetrically, whether the PRIOR word still
  deserves a smaller weight than the arrival (THPS2's beat waits for the
  arrival hold) is open: the current form says the symmetry IS the answer;
  a half-weight saturating twin would be a one-constant change if not.
- All three axes now saturate; whether LEN_K itself wants recalibration at the
  ½-tangent (the chord pays half what slice-87 calibrated at the median, but
  still pays MORE than the word axes far out) — the drive mirror says the
  back-load spread shrinks from 0.65 to ~0.33, comfortably above the ≥1.8
  gate; raising LEN_K against the word axes is a taste call for the drive
  runs, parked here honestly.

## Slice 96 — THE KNOWN WORD READS AT HALF-FRAME (#3941, PR pending)

Slice-95's first honest gap, verbatim: "Familiarity/re-look discount inside
`tourWordShare` (inherited from slice 93/71): a word the card already re-taught
could saturate EARLIER — a per-word re-look discount inside the share". The
signal is the card's own colour truth and it already ships: slice 71 painted
every roster letter MOVED-orange or HELD-green, and **HELD is the re-taught
one** — the card says "same as home", and home is where that letter has lived
every session since, so the player knew this word before the crane ever filmed
it. MOVED letters were learned THIS session: the crane still has something to
teach there.

The flag and the form. `recapPathAt` stamps every fly stop `fam` = its letter
HELD its home this lease (pure movers truth; letters the park doesn't carry are
dropped before the stamp). A familiar word's share reads over the TWO frames the
player has seen it in, the card's shot and the crane's:

`tourFamShare(d) = d/(d + TOUR_FLY + TOUR_FLY) = tourWordShare(d/2)`

— two looks (the reveal + the re-film) splitting one read: the re-look pays
both frames; algebraically the word reads at HALF-FRAME. Two derivations, one
form (both pinned byte-for-1e-12), zero new constants — `TOUR_FLY` twice IS the
two looks, no number on the shelf. Its physics: strictly increasing, bounded
below 1, BELOW the fresh share at every finite dwell, converging to the SAME
late cap (familiarity discounts the READ, never the shot), and its slope at
zero is exactly half the fresh slope — 1/(2·FLY) by a central difference,
geometry not calibration. The ref stays the park's fresh learned median
(slice-92's anchor untouched): the standard of attention on a ride is what a
typical FRESH look needs, and a known word answers below standard at standard
dwell (−0.0164 per axis, measured). Direction: **known never pushes the crown
later** — it pulls the beat earlier, the moment the reader is already done
(slice-92's "needs less hold time on the second look", signed).

Nothing was taught at title, so **attract carries no flag**: tourPathAt stops
have no `fam` key at all and the free preview flies slice-95's crowns
byte-identical — every slice-87…95 tour closed-form law re-passed UNAMENDED
(that's the untouched proof). Measured over seeds 0..23 × full rides: 56 of 96
recap crowns repaint, ALL earlier, zero later, max unclamped |Δ| 0.0333 —
louder than slices 93/94's word repaints. Known words hug the floor: the recap
pins 48 bells at MIN — all 24 historical pins stand (zero unpins) and exactly
24 newly pin, EVERY new pin touching a HELD end; the crane stops dawdling over
words the rider already banked. Adaptivity stays real: 7 distinct crowns,
clamped spread 0.085 ≥ 0.05, MAX leg live at 0.7053. THE DRAIN — slice-71's
identity lease, zero movers — stamps every word known, and all 32 DRAIN legs
crown strictly earlier: the most familiar line is the park's steadiest crane
(24 of 32 pinned at MIN). RUN_V untouched: presentation-only; park.js stays
the one source.

**Harness:** grindcheck ALL GREEN 806 (+7 SLICE96 laws: the stamp is raw
movers truth recomputed HERE (LETTERS position compare, not leaseMoversAt — an
off-by-one mover table can't hide), known counts exactly DRAIN 5 / TIP 1 /
FOOT 3, attract flag-free; the transform's raw form, half-frame identity,
monotone/bounded/compressive laws and the ½-slope tangent for-1e-6; the full
raw closed form on the ride with per-end flags, byte-for-1e-12 (an off-balance
helper cannot hide in it); earlier-only — zero late, ≥24 early, pull ∈ [0.03,
0.035] — with the known-end monotone twin; the floor hug — pins 48, unpins 0,
every new pin fam-touched, attract floors byte-identical, adaptivity ≥5/≥0.05;
source purity — two ternaries, one helper with a digit-free body, ONE `fam:`
writer, sim/cab name nothing; the DRAIN story law). Slice-87/88/89/94/95's
recap laws re-ground in place: their closed forms and deltas now read each
end's OWN half-frame flag (the flag is the stop's, not the dwell's), and
slice-88's live-pay witness drops 0.004 → 0.002 with a named amendment
(half-frame votes plus their MIN-hugs compress observable ride-word pay to
≤0.00385, measured — the same saturation-shrinks-the-pay precedent slice 94
banked). Mutants: `famlin` (stamp ignored — fresh everywhere), `famflip`
(double-frame — known words push late), `famdead` (axis zeroed), `famquarter`
(quarter-frame — only the tangent catches the different derivation), `fammove`
(the stamp inverts), `famall` (every stop fam — the MOVED/HELD distinction
dies); all six red, 282-rule suite. Live: grindposedrive 4/4, grindhold 6/6,
grindarcdrive 45–47 box-swing band (:5173, software-render contention while
the mutant suite ran; the failures moved across runs and hit attract-side
timing laws, never the recap), zero page errors. lint:mario/fps/ai + eslint +
build green.

Honest gaps left:
- The stamp is HELD-vs-MOVED only: a word the player REPEATEDLY banked across
  sessions (a habit word) is not tracked — familiarity is one-bit (card truth),
  not a count. A deeper tier wants persistent memory the presentation side does
  not have, and the sim must never hear it; parked honestly.
- Familiarity currently applies only to recap flights (the card has never shown
  at title). Whether a RETURNING player deserves the discount on the attract
  tour is open — it needs a notion of "seen before" that survives sessions,
  same wall as the tier above.
- Crown-threshold raising (drive back-load mean ≥1.8 → 2.2) remains gated on
  two clean drive runs agreeing.
- Whether LEN_K itself wants recalibration at the ½-tangent remains a taste
  call for the drive runs (slice-95 note stands).
## Slice 97 — BREATH IN ITS RATIO (#4645 polish pass, slice-87 umbrella)

#4645 item 1, verbatim: the adaptive crown pushes each leg's widest point
toward the exit (run-in legs crest ≈ e 0.72) and on a portrait phone the
plate can read "overshoot then snap" at the arrival cut; the issue named its
own medicine — "the breath (TOUR_DOLLY) may need its own per-leg scale next".
It does, and the ratio was already on the shelf: the bell sin(π·e^p) arrives
with lateral speed ∝ p = ln½/ln q, so a MAX-crowned leg tucks 45% harder
than a floor leg. `tourBreathScaleAt(stops, j) = q(arrival leg)/TOUR_PEAK_MIN`
∈ [1, 0.72/0.62 ≈ 1.1613] — zero new constants, monotone, byte-exact at the
floor (a MIN-crowned arrival breathes slice-81's 2.6 m exactly; measured live
dev ≤ 0.006 m). Each stop now retreats TOUR_DOLLY × ratio along its own
station→view axis: the dwell, BOTH leg-ends meeting at the stop, the arrival
cut and the drive anchor share one depth (no edge discontinuity anywhere),
and apparent tuck speed scales ∝ 1/d — the deepest frame lands exactly where
the crown lates. Item 2 falls out for free: the long-dwell legs are exactly
the all-axes-late legs, so the busiest hold frames widest — a composed shot,
not a stall. `recapPathAt` chains run the same helpers: far-apart ride orders
(E→K→T) breathe deeper than the tour put between those letters — item 4's
"come home before the next card" is the room earned by the ride's own chord.
The crown law itself is untouched: chord/bend/sign/peak keep reading the
NOMINAL-dolly chain (every slice-87..96 pin, median and floor bell rides it
byte-exact); only the pose positions and projections carry the ratio — the
ratio hears slice 96's fam flag transitively through tourArcPeakAt, so a
known word's shallower crown breathes shallower too.
`tourFrameAt` projects at the real depth and reports `scale`; the hooks report
the live ratio (`tour.scale`, `flight.scale`) for the drive.
Measured: 72/120 tour stops breathe past the floor, max ratio 1.1375 (2.958 m
retreat), worst dollied letter 0.639 (≥0.62 stands), near-edge margins improve
everywhere; grindcheck ALL GREEN with five new slice-96 laws (ratio bounds/
floor/monotone, one-depth-per-stop continuity, margins at depth, recap
inheritance, purity+one-source+hook); mutants breathdead/breathflip/breathdep
all die; grindarcdrive 47/47, grindhold 6/6, grindposedrive 4/4 (:5178).

Honest gaps left (#4645's remaining items, per the issue's own routing):
- Item 5 (raise the drive's back-load gate ≥1.8 → 2.2, mirror says the
  adaptive crane lands ≈2.5 @60 fps) is harness-only and stays QA's — the
  ratio shrinks apparent late-motion a touch more than slice 95 did, which
  argues for measuring after two consecutive clean drive runs in the QA lane.
- Item 6 (tourBlip ON the crest vs on the arrival) is a taste call filed to
  Jon as #4653 (AWAITING; default keeps it on arrival — unchanged here).
- The ratio rides the ARRIVAL crown only; whether a leg whose DEPARTURE stop
  sits deep should bias its own span (an eased depth along the leg) was not
  needed — the arrival-cut depth is where the snap lived, and the 0.3 m live
  anchor proves the landing already sits on its depth.


## HABIT WORDS READ AT N-FRAME (#3941 slice 97, #4758)

Slice-96's honest gap 1, verbatim: "The stamp is HELD-vs-MOVED only: a word
the player REPEATEDLY banked across sessions (a habit word) is not tracked —
familiarity is one-bit (card truth), not a count. A deeper tier wants
persistent memory the presentation side does not have, and the sim must never
hear it; parked honestly." The wall is passable AT THE DESK: STORE_KEY
(`grindcity.best.v1`) already survives the page and park.js never touches it.
Familiarity lifts from one bit to a COUNT, with the memory strictly
presentation-side.

**Engine.** `tourLookShare(d, n = 1) = d/(d + n·TOUR_FLY)` — n looks splitting
one read; the word registers at 1/n-frame. The family hosts its ancestors
byte-exactly: n=1 IS `tourWordShare` (diff exactly 0 — one look adds one
frame), n=2 IS `tourFamShare` AND `tourWordShare(d/2)` (slice-96's two
derivations become member cases; doubling is exact in binary). The slope at
zero is exactly 1/(n·TOUR_FLY) for every n: the discount factor IS the count
of teachers — geometry, zero new constants. The marginal look decays ~1/n²
(pinned at three live dwells), so the tier is SELF-SATURATING: no fitted cap
on the engine — the asymptotic pull lands at ≈0.095, inside the 0.10 crown
band by construction.

**Stamp.** `recapPathAt(seed, order, habit = {})` grows a third arg — plain
bank counts — and stamps every fly stop `looks = (fam ? 2 : 1) + banks(word)`:
the crane's shot now (1), the card's re-teach when HELD (+1, slice-96's colour
truth, still stamped beside it), plus one per bank the store remembers for
that trick word. `habit` is plain data: park.js names no storage, the sim
never hears it; counts sanitize to non-negative integers (string/−5/null/
undefined add nothing, 2.7 truncates to 2). Word keys are the trick names
(LAND/FLOOR/…), so familiarity is lexical: a trick you keep banking is known
wherever the park films it.

**Cabinet.** `grindcity.habit.v1` in index.jsx — loaded at boot behind the
same try/catch as STORE_KEY, incremented by ONE loop per ride at recap arming
(after the flight is armed, so a flight reads yesterday's habit, never its
own), persisted once, and wiped by the existing reset (total forgetting).
A fresh profile is byte-identical to slice 96: looks ≡ fam ? 2 : 1, and the
module crown over seeds 0..23 × ride AND attract legs differs from slice-96's
historical raw form by EXACTLY ZERO (192 legs, max diff 0) — every
slice-87…96 law re-passed UNAMENDED.

**Measured** (seeds 0..23, full rides, every lease word banked hb times):
zero legs later at any level; exactly 48 of 96 legs strictly earlier at every
hb (the legs slice 96 left free — its 48 floor pins cannot go lower); pins
climb 48→80→88→88→88 at hb 0/1/2/7/10; the biggest unclamped pull GROWS
with the bank — 0.0332/0.0475/0.0723/0.0771 — and lands ≤0.08 (under ⅘ of
the band); the eight crests still riding high at deep habit are chord-driven
(familiarity quiets WORDS, not geometry). THE DRAIN at hb 5 pins ALL 32 legs
at MIN — the identity lease, already all-known, reads to the floor by its
fifth bank: the park's steadiest show for its steadiest rider. Foreign words
(NOPE 999) change nothing anywhere, byte-identical. At hb 999 every leg of
every full ride rides MIN (96/96) — the asymptote is the floor — and past the
tenth bank nothing moves more than 0.0082: the 1/n² decay has done nearly all
its work by the tenth re-bank. RUN_V untouched: presentation-only; park.js
stays the one source.

**Harness:** grindcheck ALL GREEN 813 (+7 SLICE97 laws: the count IS card
truth + bank per word, seed+3 determinism with habit, attract flag-free;
fresh-profile byte-parity measured EXACTLY 0 across legs and a {} deep-equal;
the look family raw/ancestral/mono/decay laws with the per-n tangent
1/(n·FLY); the bank earlier-only, monotone-in-count, pins-climbing with the
measured pull ladder; the DRAIN whole-bank story; desk hygiene — one key, one
bank loop, one set/removeItem, the pass-through, cab names no engine form,
junk-count equivalence; and the story law — foreign inert, hb-1 adaptivity
3 distinct/spread ≥0.05, hb-999 floor 96/96 + residual ≤0.01). Slice-96's
purity law amended to the looks form (zero ternaries, two look votes, fam +
looks writers side by side, park.js names no storage at all); slice-93/75's
shape laws amended to the new line. String-plants re-grounded IN THIS PR (the
slice-96 rule of thumb): the peak-line ghosts (slices 92/93/94/95), the term
drops (88/89), the depflip sign flip, the 85-drop stamp line, famlin/famflip.
Mutants: 8 new — `habitdead` (bank term gone), `habitlate` (bank subtracted),
`lookmax` (votes forced fresh), `lookcross` (ends swap counts), `lookdefault`
(n omitted reads 2), `parkstorage` (park reaches for localStorage),
`habitdouble` (bank loop twice), `habitpass` (counts never handed over) —
plus the six fam mutants surviving on the still-stamped flag/ancestor line.

Honest gaps left:
- Habit applies to recap flights only. A RETURNING player's ATTRACT tour still
  flies the fresh slice-96 crowns — the store is already loaded at boot, so
  the data is there; the open question is whether the free preview should show
  a returning player their own habits (taste, and it would repaint the title
  for regulars — parked honestly, slice-96 gap 2 stands).
- The count carries no time-decay: a word banked once a month ago reads as
  familiar as one banked yesterday. Recency weighting wants a clock the store
  doesn't keep (and a forgetting curve is a constant farm); parked.
- The bank is lexical, not per-park: LAND learned at the TIP counts toward
  LAND at the DRAIN. Per-park (or per-station) keys would be a bigger store
  and a smaller effect; the lexical choice ships the player-visible story —
  revisit if the drive runs say otherwise.
- Crown-threshold raising (drive back-load mean ≥1.8 → 2.2) remains gated on
  two clean drive runs agreeing (slice-96 note stands).
- Whether LEN_K itself wants recalibration at the ½-tangent remains a taste
  call for the drive runs (slice-95 note stands).

## HABIT FADES HONESTLY (#3941 slice 98, #3941)

Slice-97's honest gap 2, verbatim: "The count carries no time-decay: a word
banked once a month ago reads as familiar as one banked yesterday. Recency
weighting wants a clock the store doesn't keep (and a forgetting curve is a
constant farm); parked." The clock arrived — at the desk, where the store
already lived. park.js is UNTOUCHED this slice: recapPathAt's third arg stays
exactly the plain integer counts slice 97 defined; only now those counts mean
what's LEFT of the bank, not its raw history.

**Module.** `habit.js` — pure desk math, the dependency-light fourth cousin of
recap.js: it owns NO store and keeps NO wall clock; the cabinet hands both in
as plain values (`loadHabit(raw, now)`, `habitEff(store, now)`,
`habitBank(store, words, now)`). Effective count = `round(n·2^(−max(0,age)/H))`
over a store of `[count, lastSeenMs]` tuples; H = `HABIT_HALF_DAYS` = 14. The
number is not geometry — it is a promise, and the laws pin what it BUYS: even
banks halve EXACTLY at the half-life (32→16), five banks are gone at sixty
days, the daily rider's folded settle (11) sits PAST the engine's own
saturation horizon (slice-97 measured: past the tenth bank nothing moves more
than 0.0082; settle-vs-33 measures 0.0054) — decay can only take what already
stopped mattering. Odd banks round UP: half-remembered still reads as a whole
look.

**Folding, not ratcheting.** A bank keeps what survived and adds one:
`[round(n·fade), now]`. A year of dailies settles at **11**, two years of
weeklies at 2, two years of month-ends at 1 — a whisper, never zero debt:
absence is the streak's enemy, not its ledger. At zero age the fold is exactly
slice 97's `+1` (a byte-for-byte upgrade for players who ride clean).

**Skew never punishes.** Age is clamped at zero: a stamp ahead of now (a
timezone fix, a DST jump, a five-year clock flurry) reads full credit at any
count. An invalid stamp (null, epoch-zero, NaN, words, negatives — `Number(null)`
IS 0, and January 1970 is a wrong clock, not a memory) heals to the load-time
now at full credit, and a bank after a backwards jump costs nothing (both looks
count, the stamp heals). The fade may erode memory; it may never invent one
(`eff ≤ n` by algebra, `adds=0` measured across −500…+365 d × counts 1…999).

**Cabinet.** `grindcity.habit.v2` replaces `grindcity.habit.v1`, which survives
EXACTLY as the migration key: v1's bare counts migrate stamped-now at FULL
credit (sanitizer policy identical to slice 97 — −5/null/"seven" dropped, 2.7
→ 2, "3" → 3, true → 1, cap 999), so THE UPGRADE ITSELF changes no flight:
across the 24 full rides a migrated hb-5 store flies byte-identical to the v1
bank it replaced (96 legs, zero diff). The retired key leaves the store twice
by design — when the migrated one lands, and at total forgetting (reset wipes
both generations; a fresh profile is byte-identical to slice 96/97, empty
store ⇒ every law above re-passes UNAMENDED).

**Measured — the vacation rides.** Sixty days off empties the faded store to
`{}` and the recap flies BYTE-IDENTICAL to a stranger's first ride (all 96
full-ride legs): the fade is real forgetting, not a footnote. The same store
stamped fresh rides byte-identical to slice-97's hb-5 floor story. Thirty days
in is the honest middle: 16 legs crown LATER than a fresh bank would (the
vacation costs real margin, max gap 0.0346) while 48 still crown earlier than
the stranger sees and ZERO crown later than fresh — familiarity half-gone is
still an asset, never a liability.

**Harness:** grindcheck ALL GREEN 825 (+7 SLICE98 laws: the raw-form fade
(inclusive of negative ages — the skew grid), the never-punish grid + DST
story, migration parity (desk map AND 96 live legs), folded banks with the
measured settle ladder 11/2/1 and the saturation-gap ≤0.0082, JSON round-trip
+ stamp-once, purity at the seam (habit.js names no store/clock; the cab keeps
the curve out — pitches may borrow base 2, the forgetting may not), and the
vacation story). Amended: slice-75's arming pin (third arg is now
`habitEff(habitStore, Date.now())`), slice-97's desk law (two generations, one
folded bank call, one eff call, retire deleted at landing AND reset); plants
re-ground: `habitdouble`/`habitpass` moved to the folded-call shapes.
Mutants: 8 new — `decaydead` (factor dead), `decayflip` (absence INFLATES),
`punishskew` (future stamps age backwards), `stampheal` (invalid stamps land
on 1970), `migratekill` (v1 dropped at upgrade), `banknofold` (raw stacking
returns), `stampfrozen` (banks never refresh recency), `habitv1write` (desk
persists to the retired key) — all caught; wall 307.

Honest gaps left:
- The half-life is ONE global number. A per-park H (the DRAIN's steadiest
  lines maybe deserve longer memory than a trick the player barely caught)
  is honest tuning with no data behind it yet — parked until the drive runs
  say otherwise.
- `#4769` (does the attract show returning players their habits?) stands
  AWAITING; the fade branch inherits its answer — a habit the attract speaks
  would now also fade, which strengthens the "yes" case for the next slice.
- The store writes once per ride (slice 97's cadence kept); a player who
  closes the tab mid-recap loses only the in-progress bank — same honesty
  budget as slice 97, unchanged.

## THE STARE CREDIT (#3941 slice 99)

Slice 97 counted banks as looks; slice 99 asks whether the player WATCHED.
A run whose recap was skipped is a ride the crane filmed and the player never
re-saw — yet its words deepened the habit all the same. The cabinet now
measures the attention actually spent: while the recap flight holds each word's
plate, screen-milliseconds accrue per word and fold into a second tagged map,
`grindcity.dwells.v1` = `{ word: [heldMs, stamp] }` — shape-mirrored on the
habit store so one policy (sanitizer, stamp-heal, total-forgetting) serves both.

**One verdict, one owner.** The park owns the line: `TOUR_STARE_MS = 2000` —
two fully-held stops (dwell ≤ 1.0 s each plus the fly-out a plate stays legible
while the crane departs; attention transfers at the next landing). A word whose
ACCUMULATED hold crosses it gets ONE extra look at the vote —
`looks = card + bank + (held ≥ 2000 ? 1 : 0)`. A threshold, never a meter:
slice 97 already taught that each extra look hurries the beat LESS, so the
stare joins the existing saturating tier instead of minting physics — proved
byte-for-byte: all-stared ≡ all-banked-once, looks AND crowns, across the 24
full rides (n lands on the same integer; zero new motion entered the park).

**Additive by law.** The flag can only hurry the crown, never delay it
(0 late legs of 96; exactly the 48 free legs move, pins climb 48→80 on
slice 97's own staircase; deepest honest rider — bank 10 + stare — pulls
0.0782, under ⅘ of the band). A lost or corrupt dwell store falls back to the
slice-98 weights: forgetting the watching never punishes the player
(slice-98's skew doctrine, applied to attention).

**Desk.** `habit.js` grew three pure siblings: `loadDwell(raw, now)` (junk
drops words, never the store; junk stamps heal to the handed now; bare numbers
migrate to tuples; cap 60 000 ms — hygiene a thousand-fold past the honest
ceiling), `dwellSee(store, seen, now)` (glances SUM — two looks that cross two
seconds is a word you actually read — and add exactly nothing for junk),
`dwellCredit(store)` (the plain `{ word: ms }` map the park reads). park.js
names neither store nor clock nor even the map's name; the cab names no
threshold (it measures; park judges) and no engine form.

**Cabinet exits.** Every exit from a flight banks what was watched — natural
landing, skip key, skip tap, new-run kill — behind a once-only guard, so one
viewing can never be counted twice. The live tally re-reads the clock each
frame (capped at each stop's own hold), so catch-up frames and frame rate
cannot inflate it. Total forgetting wipes `grindcity.dwells.v1` alongside the
habit generations; a fresh profile flies slice 98 byte-identical (96 legs,
diff exactly 0).

**Measured — the story rides.** ONE fully-watched flight is still a glance
everywhere: every single viewing holds a plate under two seconds BY DESIGN
(dwell + fly-out < 2 s), so one watched tape mints zero stares. TWO watched
flights cross the line for every mid-flight plate (last stop needs a third —
its hold has no fly-out). A crossed stare never un-crosses as flights pile up.

**Harness:** grindcheck ALL GREEN 832 (+7 SLICE99 laws: the flag-is-the-
threshold grid {0,500,1999,2000,5000,10¹² ms} × seeds × orders incl. junk
parity and the exactly-one-look rule, fresh-profile byte-parity to slice 98,
ladder-borrowing ≡ bank-1 + never-late + bounded pull, honest desk math,
threshold ownership (park owns the number; desk/cab name neither it nor a
store), cab wiring counts (one key/read/fold/persist/wipe, four banking exits,
capped live tally), and the glance→stare story rides). Re-grounded: slice-75's
arming pin and skip-exit pins (the exits now carry `commitDwell()`), the
desk law's passes regex (fourth arg), the `recapinherit` plant (the stamp line
grew the stare flag). Mutants: 9 new — `staredead` (flag never fires),
`stareflip` (glances stare, stares glance), `staremeter` (seconds meter into
multiple looks), `staredrift` (the two-second promise drifts), `dwellblind`
(the map never reaches the park), `dwellnoseed` (watching never commits),
`dwellnowipe` (forgetting spares the stare ledger), `dwelluncapped` (the live
tally outgrows the stop's hold), `dwellcapfree` (the desk cap leaves the
store) — wall 316.

Honest gaps left:
- ~~Dwells never fade. The habit counts forget absence; a stare earned a year
  ago still speaks. Honest next step: fade the dwell map with the same H —
  or argue the crossing is permanent knowledge. Parked pending that argument.~~
  SETTLED in slice 100: the crossing is permanent knowledge, pinned by law
  (the arithmetic is in "AMNESIA OUT LOUD" below).
- The stare counts screens, not eyes: a player who watches with the phone in
  their pocket still credits the hold. A camera/visibility signal is outside
  the browser's honesty; parked honestly.
- One global threshold. Per-park `TOUR_STARE_MS` waits on the same data as
  the per-park half-life above (drive-run evidence, not taste).
- `#4769` still AWAITING — if the attract learns to speak habits, dwells
  would make it say "you've really LOOKED at KERRY" — inherits that answer.

## AMNESIA OUT LOUD (#3941 slice 100)

Slice 99's handoff parked a fork: fade the stare seconds like the habit
counts, or pin the crossing as permanent knowledge. This slice settles it
with arithmetic, then gives the park its first apology.

**The fork, closed: the crossing is permanent.** Re-aiming the habit curve
(built for integer COUNTS 1..999) at millisecond holds makes the two-second
promise time-dependent: `round(2000·2^(−age/H))` drops below 2000 the moment
the product leaves its rounding window — a barely-crossed stare would un-cross
within MINUTES — while a capped 60 000 ms hold floats above the line for
≈ 69 days. One threshold, two meanings, neither of them the promise. A
crossing is knowledge, not a habit: `dwellCredit` hands the park the stored
seconds at ANY age (permanence law: age grid −500…+3650 d × 1999…60001 ms,
credits exact, flights byte-identical at age 0 and ±decades), and the desk
module keeps EXACTLY one curve, scoped to counts (`Math.pow(` occurrence-
counted — the `curvecopy`/`dwellfade` plants die on it).

**The apology.** What the fade argument surfaced: a store too corrupt to READ
resets silently today. `storeLost(raw)` answers the boot question honestly
from the raw bytes ALREADY in the cabinet's hand (no extra storage reads —
slice-98/99's getItem counts stand): absent key = fresh eyes, silence; blank
= nothing ever written, silence; anything that PARSES = silence, because the
sanitizers keep whatever could ever have meant credit, and an entry that never
meant anything was never a habit. Only garbage that once lived under the key
apologizes — and then the first over-card of the page carries one line:
`SAVED HABITS RESET — THE PARK LOST ITS MEMORY` (soft pink, `data-q=
"amnesia-flash"`). The flag is consumed on attach (one page, one apology), and
total forgetting clears it BEFORE the stores go — chosen forgetting never
apologizes.

**Zero physics touched.** park.js is byte-untouched this slice (engine-quiet
law); looks, crowns and flights are byte-identical for every profile — the
line is desk doctrine and cab copy only. 837 laws (5 new SLICE100), mutants
316→323 all caught (lostsilent, lostnoisy, dwellfade, curvecopy, resetnoisy,
doubleflash, flashgate).

Honest gaps left:
- The apology fires per page-boot, not per key lost — one corrupt key and two
  print the same single line. Naming WHICH memory was lost wants per-store
  copy; parked (the loss is the lesson, not the inventory).
- Corruption detector at boot only: a store that corrupts mid-page (another
  tab writing junk) is read at next boot. Honest — the cab only reads at boot.
- `#4769` still AWAITING — the over-card line could name the lost words once
  the attract learns to speak; inherits that answer.

## NAMED AMNESIA (#3941 slice 101)

Slice 100 spoke its first apology but spoke it blind: one corrupt key and two
corrupt keys printed the SAME line, mourning memories that had survived as
happily as the ones that actually hadn't. This slice closes slice 100's parked
gap 1 ("the apology is per page-boot, not per key lost").

**Naming is the honesty the apology was missing.** The single boolean flag
became ONE FLAG PER KEY — `lostHabits = storeLost(rawH ?? rawH1)` and
`lostStares = storeLost(rawD)` — and the scope (`'habits' | 'stares' | 'both'
| ''`) picks the line from `AMNESIA_COPY`:
`habits → SAVED HABITS RESET — THE PARK LOST ITS MEMORY` (slice 100 verbatim:
the park's memory IS its habits),
`stares → SAVED STARES RESET — THE PARK FORGOT YOUR REWATCHES`,
`both → SAVED HABITS + STARES RESET — THE PARK LOST ITS MEMORY`.
A memory that survived is never named; no loss prints no line. The v1 elder is
consulted only when v2 cannot answer (a clean v2 silences a corrupt elder), and
`storeLost`'s doctrine — absent/blank/parses = silence, only unparseable
garbage apologizes — is untouched.

**Zero physics touched.** park.js and habit.js are byte-untouched this slice
(vocabulary law 3): the scope arithmetic is cab doctrine, the two-second stare
promise re-passes its permanence grid untouched, and every flight is
byte-identical. `AMNESIA_COPY` is the park's whole apology vocabulary — exactly
one map, exactly three lines, each pinned verbatim.

**Proved:** 840 laws (3 new SLICE101: vocabulary integrity + verbatim scope
pin, naming-honesty over the full 27-combo three-key raw grid, cab-only voice);
mutants 323→330 all caught (namemix, undername, overname, scopeflat,
staresilent, copyecho, renderflat). The scope line rides a VERBATIM pin in the
vocabulary law — `scopeflat`/`staresilent` survived the first cut because the
slice-100 block's own module string never sees their plants; a counting law
must scan the module THIS slice mutates.

Honest gaps left:
- The apology names the KEY that failed (habits / stares / both), not the
  WORDS inside it — `storeLost` sees only whether the bytes parse, so a
  corrupt habit store that lost five words apologizes the same as one that
  lost fifty. Naming the words wants the survivor count, which needs a
  pre/post-sanitize read the boot doctrine forbids (no extra storage reads).
- `#4769` still AWAITING — the over-card habit recap could name the survived
  words ("KERRY — stared") once the attract learns to speak; inherits that
  answer, and dwells already carry the evidence.

## WRECKAGE READER (#3941 slice 102)

Slice 101 named the KEY that failed — but five lost words apologized exactly
like fifty. An exact count from dead bytes would be a lie: garbage keeps at
least what it shows and rarely all it held (a torn tail swallows entries whole).
What IS honest is the salvage — a torn JSON corpse still spells some of its
keys, and naming those is reading, not guessing. So under the apology the park
recites what its own wreckage still says:

`THE WRECKAGE STILL SAYS: KERRY, TOE, MANUAL+2`

— at most THREE names, habits-first across stores, deduped, `+N` for the
still-hidden rest. A corpse that shows no complete name prints no whisper.

**The rules that keep it honest** (all in `index.jsx` — park.js and habit.js
byte-untouched, flights byte-identical):

- `wreckage(raw)` **refuses parsable bytes** (`JSON.parse` succeeds → `[]`).
  Bytes that parse answer for themselves; a living store is never scanned and
  its words are never read aloud as lost (survivors are never mourned — the
  slice-101 doctrine, now extended to the whisper).
- Only complete `"WORD":` key shapes count: uppercase, 3–12 characters.
  A truncated key (`"TO`) is unknowable; lowercase and unquoted prose name
  nobody. The regex never runs against anything but dead bytes anyway — the
  boot gates every scan on its OWN store's `storeLost` verdict, and the v1
  elder is scanned only when v2 was absent (the exact strings judged).
- **Zero new storage reads** — the scan reads the raw strings already in the
  cabinet's hand; the boot's three-getItem budget is untouched.
- The whisper rides the apology's ONE flash: attached on the same guarded line
  (`res.amnesia` and `res.wreckage` set together), consumed once, cleared
  exactly twice (consume + total forgetting). No apology, no echo; chosen
  forgetting reads nobody's wreckage.
- `AMNESIA_COPY` is untouched — exactly three grief lines. An echo is naming,
  not grief; the whisper is its own pinned template, `THE WRECKAGE STILL
  SAYS: `, occurring once in the cab.

**Proved:** 843 laws (3 new SLICE102: salvage honesty run on the LIVE
`wreckage()` rebuilt from this module string — STATE note 1, scan what ships —
11 behaviour cases incl. parsable-refusal, truncation, lowercase, prose,
stutter and the dangling quote (the live browser caught `"GRAB"` without a
colon and the law now carries the case); echo doctrine over 10 boot combos
incl. cross-store dedupe and the `+N` cap; vocabulary/voice/lifecycle with the
slice-100 consume + forget-first pins RE-GROUNDED to the shared guarded line);
mutants 330→338 all caught (echolive, echodead, echotrun, echolower, echodup,
echonocap, echogate, echostale). Live proof (throwaway /tmp script, 6 boots):
fresh silent / habits wreckage names HABITS + `KERRY, TOE` / dwells names
STARES / twins merge habits-first with the cap / colon-less and spelling
corpses whisper nothing; every second card silent; zero page errors.

Honest gaps left:
- The whisper names what the bytes still spell, not what was lost — `+N` says
  "at least N more lived here" and never "exactly". A full count would want
  the write-time mirror (store the word-count WITH the store) — a redundant
  second truth per save; parked until a second store wants it too.
- The cap (three names, `+N`) is HUD arithmetic, not memory: a long-in-the-tooth
  regular with thirty habits sees three and a number. The recap card is the
  natural place for the full salvaged list — parked with `#4769` (the attract
  speaking is the same open question).
- `#4769` still AWAITING — inherits unchanged; dwells already carry the evidence.

## LAST CENSUS (#3941 slice 103)

Slice 102 named the survivors but could only size the loss as "at least". An
exact count from dead bytes would be a lie — so this slice stopped digging at
corruption and started writing while alive: **every save now lands a tiny census
beside the store it counts**, and a dead store whose mirror survived can say the
exact truth. Slice-102 gap 1's own park condition was "until a second store
wants it too" — slice 102 gave BOTH stores salvage interest, so the census was
due, and it ships.

`THE WRECKAGE STILL SAYS: KERRY, TOE, MANUAL — IT HELD 9 WORDS`
`THE WRECKAGE STILL HELD 7 WORDS` — when the corpse spells no complete name but
the mirror stands.

**The rules that keep it honest** (all in `index.jsx` — park.js and habit.js
byte-untouched, flights byte-identical):

- **Written AFTER, never before.** `grindcity.habit.census.v1` rides the habit
  save and `grindcity.dwell.census.v1` the dwell save, each in the SAME try,
  each AFTER its store's `setItem` lands. A census written before the save would
  count a hope, not a fact; a failed store write skips its census write.
- **The count is the very object that landed.** `n` is `Object.keys(store).length`
  of the object just stringified — the mirror is exact by construction, not by
  luck. (The live page sharpened this: even an idle ride banks its seed flight's
  words, so a fresh census reads 1, not 0 — exactness is the promise, emptiness
  never was.)
- **Reads only at dead doors.** The mirror is asked only when that store's own
  `storeLost` verdict failed — the clean boot's three-getItem budget stands. And
  only for v2 corpses: a v1 elder predates the census era, and a count from the
  wrong generation is a ghost census, silent.
- **Lies are censored.** A mirror claiming FEWER words than the corpse itself
  still spells cannot be trusted — the count goes silent and the whisper falls
  back to slice-102 salvage (`+N` and all). `census()` itself refuses absent,
  blank, unparseable, non-object, zero, negative, fractional, numeric-string and
  implausible (≥10 000) counts — an unknowable census is a quiet census.
- **`+N` retires when the count stands** — "at least four" has nothing left to
  say once the park knows it held nine. One word is a WORD.
- **Chosen forgetting leaves no mirrors.** Total forgetting wipes both census
  keys with the stores they counted — a mirror that mourns a chosen loss is a
  contradictor, and chosen forgetting never apologizes.
- `AMNESIA_COPY` is untouched — three grief lines, still. A census is
  arithmetic, not grief; both census forms are pinned templates, each occurring
  exactly once in the cab.

**Proved:** 846 laws (3 new SLICE103: census honesty run on the LIVE
`census()` rebuilt from the mutated module string — 15 cases incl. the era
silences, zero/negative/fraction/string/plausibility refusals and the standing
ceiling; door doctrine over 15 boot combos on the live scan AND census incl.
censor, cap, era gate, the singular WORD and both HELD/SAYS forms; wiring,
voice and lifecycle pins); mutants 338→**346 all caught** (mirlive, mirghost,
mirzero, mirfrac, mirbig, mirlowcount, mirprewrite, mirstalemirror). Live proof
25/25 (throwaway /tmp script, 9 boots): fresh silent + mirror exact, v1
migration installs its census, exact loss speaks and is consumed once, the
undercounting mirror is censored, the nameless corpse says its size, the v1-era
corpse collects nothing, both-dead merges habits-first and sums, slice-102 `+N`
stands untouched without a census, chosen forgetting wipes both mirrors — zero
page errors throughout.

Honest gaps left:
- The census only remembers saves written AFTER it shipped. A corruption of a
  pre-103 save keeps names (salvage) but no count — redundancy can only vouch
  for the time it was alive to write. Unavoidable, and the whisper degrades to
  the honest slice-102 form instead of guessing.
- Mirror and store share one localStorage origin: a total storage wipe takes
  both, and the whisper dies whole. Per-key corruption is what mirrors; a
  format that survives origin wipes lives outside this game's storage, parked
  as out-of-scope.
- The count sums the two stores when both died ("IT HELD 9" = habits + stares
  together); which store held how much stays with the apology line, which
  already names them separately. Splitting the card would want two lines — the
  one-flash doctrine says no.
- `#4769` still AWAITING — inherits unchanged; dwells already carry the evidence.

## WHISPER ON THE RECAP (#3941 slice 104)

Slice 102 gave the apology names; this slice gives it a voice of its own.
The crash card is the park interrupted — but when a run earns a recap flight,
the crane is already re-flying the player's line when the grief is due. So
the whisper now boards that flight: after the last station's dwell the crane
holds the breath pose for one closing beat (`WHISPER_T = 1.4` world-seconds)
and the tour chip recites `THE WRECKAGE STILL SAYS: KERRY, TOE` — soft low
tick, amber grammar, no arrival cut. The card, when it lands, mourns in
silence. **The park apologizes on its own terms: it names the dead while it
remembers you, and grieves on the card.**

If the crane never reaches the beat — the player skips early, a new run kills
the flight — the whisper is handed back (finishOver head and the run-start
kill: the same promise at two doors) and the card speaks it, exactly as
slice 102 shipped it. A beat already begun counts as spoken: names the player
glimpsed are never printed twice.

**The rules that keep it honest** (all in `index.jsx` — park.js and habit.js
byte-untouched):

- The whisper seats by **destructuring swap** (`[resetEcho, flightEcho] = …`),
  so slice 102's guarded attach line survives BYTE-EXACT and `resetEcho` /
  `resetWarn` stay cleared EXACTLY twice each. The card's doctrine never
  moved; only the names changed seats.
- A launching flight resets its claim (`flightSaid = false`) and boards only
  an unsaid whisper; the beat condition reads `tTot − WHISPER_T`, so the
  beat is the last thing the flight owns before landing consumes it.
- `flightEcho` is emptied at landing (the crane said it) and by total
  forgetting (chosen forgetting reads nobody's wreckage, not even a
  flight's) — a residual echo can never re-speak on a later flight, and a
  handed-back whisper re-boards the NEXT flight instead of being lost.
- The stare promise rides untouched: the whisper beat lives AFTER the last
  station's boundary, and slice 99's attention tally caps every word at its
  own dwell, so extra flight seconds credit nobody.
- `AMNESIA_COPY`, the prefix (`THE WRECKAGE STILL SAYS: `, once), and the
  naming arithmetic are slice-102 verbatim; the recap leg never invents
  names — it recites the SAME string the card would have.

**Proved:** 849 laws (3 new SLICE104: grammar pins ×9 with the handback at
both doors ×2; the one-whisper doctrine as a 5-path flow REBUILT from this
module's own lines — crane-says, skip-before, skip-during, fresh, re-board;
legacy byte-exactness — attach line, clears-twice, prefix, vocabulary).
Slice-75's landing pin re-grounded to the whisper-consuming exit. Mutants
346→352 all caught (echodouble, echostranded, chipsilent, whispercheap,
sayslie, beatfree). Live proof 11/11 (:5179, 3 boots): chip recites after
`E · DOOR` with the card mourning silently; skip at 0.6 s hands back and the
card mourns AND names; fresh flights whisper nothing; second flights and
second cards silent; zero page errors.

Honest gaps left:
- The beat lands at the END of the recap; a skip at 2 s and a full watch
  differ in which voice the player heard (chip vs card) though never in
  content. A mid-flight whisper slot was rejected — the chip's grammar is
  station-names, and the salvage is not a station.
- The whisper beat rides recap flights only; a boot with salvage but a
  flightless first run (one banked letter) speaks on the card — the
  slice-102 path. Correct by doctrine (first voice home), unproven by a
  dedicated live leg (flow law path 2 covers the handback line).
- `#4769` still AWAITING — inherits unchanged; the cap-overflow names that
  want an attract voice are the same waiting list.

## #4806 — clocks under drive: the end-of-run chain is provable live

Symptom (filed by the slice-104 drive work): a headless run driven to the
timer bell via the contract parked on `screen='replay'` forever. Root cause:
`step()` closes the loop lock (one driver per law), and the replay tape
(`stepReplay`) plus the recap-flight crane clock (`flightT += pdt84`) advanced
ONLY inside the rAF frame function — the contract's `tick` hook always ran
`simTick`, so the driven clock ticked a finished sim while the presentation
machines stood still. The recap flight and over-card were unreachable live;
grindcheck's node laws carried the doctrine alone.

Fix (this file): the driven tick now mirrors the frame function's branch order —

```
if (flightLive && screenRef.current === 'flight') driveFlightTick()
else if (replayMode) stepReplay()
else simTick(p)
```

- `driveFlightTick()` (above `startReplay`) advances `flightT` by one
  `FIXED_DT`, accrues the slice-99 watched-seconds tally with the SAME
  per-stop cap, beats `flightI` + chip tone on arrivals, fires the slice-104
  whisper beat at `flightTotal − WHISPER_T` (low 240 Hz tick), and lands
  behind `flightTotal` consuming the echo with `commitDwell(); finishOver()`
  — a driven flight mourns like a watched one: chip names the salvage, the
  card stays silent. Camera poses are re-derived from `flightT` every drawn
  frame, so the lens code is untouched. (The landing pair writes `flightSaid`
  before `flightEcho`; the frame line writes them the other way — nothing
  functional, but slice-104 pins that line's bytes verbatim and pinned teeth
  never get tidied.)
- Order matters: `finishOver` keeps `replayMode` up while the crane owns the
  screen (the frame loop runs both) — test flight BEFORE replay or the tape
  swallows the flight forever (`driveflip` mutant dies on this law).
- The human paths are untouched: rAF drives everything exactly as before, and
  the skip law (Space ends replay / lands flight) still works under real keys.

Browser leg: `npm run grindoverdrive` (DEV contract, never releases the loop
lock) — 13 checks: bell→replay, tape→flight, crane flies+lands→card, dwell
census banks, seed-7 chain repeats identically twice, skip law under real
keys, a seeded-wreckage flight boards its whisper and beats mid-flight
landing consumed, zero page errors. Prove-red: `drivestall` / `driveflip` /
`drivefree` / `drivebeat` in the `RULES` roster; slice-99's clock-keeper law
now counts FIVE commitDwell exits (the fifth is the driven landing).

## #3941 slice 105 — the whole whisper doctrine, driven live (O14–O18)

Slice 104 shipped the whisper on the recap flight and legislated the five-path
flow in node; only one path (crane-says) had a live leg. This slice drives the
rest in real Chrome through the closed loop lock — game code rides untouched,
the harness gains the doctrine's bite (`npm run grindoverdrive`, 18/18):

- **O14 skip before the beat → the card inherits.** Real Space lands the flight
  mid-ascent (`said=false`); the hand-back at finishOver's head seats the names
  and the card's `wreckage-flash` speaks them — read as DOM, what the player
  actually sees, not just the state swap.
- **O15 skip mid-beat → nobody repeats it.** Space inside the beat window with
  the apology still due: amnesia line present, wreckage withheld — a beat begun
  counts as spoken; glimpsed names never print twice.
- **O16 the second door.** A run-start kill (the contract's `start()` while the
  crane owns the screen) hands the whisper back with NO card between, and the
  next replay-worthy flight re-boards the SAME string — the beat fires
  mid-flight again and landing consumes it. Handed-back names are never lost.
  (Echoes compare as strings: a mid-air skip banks partial dwells, so stop
  clocks may drift; the NAMES are the doctrine, not the seconds.)
- **O17 consumed → no phantom beat.** On the same page after the crane has
  spoken, the next flight arms empty (`echo=''`), `said` flips only at landing,
  and both voices stay silent — the beat rides only while a whisper rides.
- **O18 flightless first card.** Slice 104's honest gap closed live: salvage +
  a one-letter run (no replay line, no flight) — the card mourns AND names on
  the slice-102 path, first voice home.

Prove-red: nulling the finishOver-head hand-back guard flips O14 red alone —
O16 (the other door) correctly stays green; each leg has its own teeth.

## Shadow-crawl motion audit (`npm run shadowcrawl`) — slice 106 verdict

#4659's gap said shadow edge crawl was judged from stills only. The tool
audits IN MOTION at the risk tier (`?lite=1`: dpr 1, MSAA off, 512 map): run
a flat lane straight, align each drawn frame pair by the (dx,dy) shift that
minimizes the residual (ground flow), split that residual by darkness, and
track the shadow-area share frame to frame.

Slice 105's first pass was **not usable**, and its own numbers said why —
but slice 106's desk work corrected the *why*: the 8–12 dark/light ratio came
from the drain site at DARK=90, which swept shaded concrete into the dark
channel, and steep 3-D flow no translation can align (residual 13–35
everywhere). The audit now runs the flat plaza lane (z=12, x −2→10), DARK=60
between true shadow (~40–60) and shaded concrete (~70–90), and the game's DEV
contract carries `feet()` — deck contact, helmet crown and a **lateral** half-
width (along the rig's side axis; a fixed-world-x offset collapses toward the
vanishing point on east–west lines, hw 0.056→0.017) projected through the live
camera. Each frame seats a rider-column mask from it; those pixels leave both
channels, and every pair is also recorded unmasked.

Verdict (desk, repeat runs, rider masked): **ratio 2.69–2.86, area wobble
≤0.014, shadow share ~0.006** — a thin, present, steady shadow field. Laws:
FH1 the hook seats a plausible rider (≥90% pairs, ≤10% misses at speed>7,
steady span/hw — red-proved by reverting the lateral axis: hw→0.004, seated
41%); FH3 the band (ratio ≤4.0, wobble ≤0.05, share ≥0.002 — red-proved by
masking the shadow away: share→0). FH2 ("column runs cold") was **retired by
its own proof**: at a flat, texture-poor site everything reads cold wherever
the mask sits (on the rider 0.42, 60px off it 0.18), so no honest drift can
flip it — column temperature stays INFO domain telemetry (drain 0.8 vs plaza
0.42 is what found 105's wrong site).

Honest gaps left: ~~the mask is a column, not a rig silhouette — limbs far out
of the column (grab poses, handplants) still bleed~~ — slice 108 ships the
rig-silhouette machinery (`rigBody()` + capsule-union masks + a driven Indy-grab
leg) and the MOT flow clause that makes leak counting honest on the ground
(cruise control: rider-luma pixels outside the mask fell ~290 → ~1); the
coverage LAW (FH4) is next, gated on the side-cam limb-tip fix (render-anchoring
landed in slice 109 — see "Render-anchored views" below); the verdict is lite-tier
and desk-calibrated, so CI never gates it (advisory, rule 6); and ~~the whisper
legs drive ONE salvage pairing (habits+dwells corpses) — three-name `+N`
whispers ride the same code but drive only the two-name page~~ — **closed by
slice 107:** the tail, the census and the censor all ride live now.

## #3941 slice 107 — the whisper's last three pages, driven live (O19–O21)

Every whisper leg until now seeded the same two-name salvage — KERRY + TOE —
so the strings beyond two names the merge code prints were node-only:
slice 102's cap of three with its `+N` tail, and both pages of slice 103's
LAST CENSUS (the exact `IT HELD N WORDS` when the mirror stands, and the
censor that shuts a lying mirror back to salvage). This slice adds three rides
to `npm run grindoverdrive` (21/21) — game code untouched — on the same page,
the same closed loop lock, real Space at the skip, and the strings read as DOM:
the chip's echo mid-flight (skipped before the beat, so the card inherits) and
the card's wreckage-flash must be the same string, characters and all.

- **O19 five names, two corpses.** habit.v2 reads `"KERRY":"TOE":"OLGA":`,
  dwells.v1 reads `"TOE":"MILO":"PIKE":`, census keys wiped. The merge is
  habits-first, dedupes TOE across stores, caps at three and tails `+2`: chip
  and card both say `THE WRECKAGE STILL SAYS: KERRY, TOE, OLGA+2`.
- **O20 the census stands.** A two-name habit corpse, mirror `{"v":1,"n":5}`
  (3 ≤ 5 ≤ 9999): the card states the exact truth — `KERRY, OLGA, TOE —
  IT HELD 5 WORDS` — and `+N` retires.
- **O21 the mirror lies.** Four words spelled, mirror claims n=2: a mirror
  counting fewer words than the corpse itself spells cannot be trusted, the
  `IT HELD` goes silent and the salvage tail rides — `KERRY, OLGA, MILO+1`.

Prove-red: mutating the cap (`echoNames.slice(0, 3)` → `99`) flips O19+O21
alone — the only legs beyond three names (O20 sits at exactly three; the
two-name legs never reach the cap); mutating the censor
(`held >= echoNames.length` → `held > 0`) flips O21 alone — the lying mirror
speaks, and count and tail fight for the tail. Both restored.

## Rig silhouette — the shadow mask grows a body (#3941 slice 108)

Slice 106's first honest gap: the audit's rider mask is a column (contact +
crown + lateral half-width), and the GRAB pose is not a column — the grabbed
arm reaches the deck edge, knees fold, and the board's nose/tail ride along
the heading past the column's rim. This slice ships the rig-silhouette
machinery and the honest verdict on what the LAW still needs.

Game (DEV contract, `index.jsx`): `rigBody()` projects the animated skater's
joint chain through the live camera — hips, chest, head + crown, both arms to
the hand tips (`HAND_LEN` 0.135 along arm-bone ±x, arm-left rides model +x),
both legs to the shoes (leg-bone local −y −0.16, where the welded soles
live), and the deck's nose/tail (±0.40 deck-local x, buildRealBoard len 0.80)
— all world-truth through `localToWorld` with the same matrices the last
render used. `on` is honest: no hero, or any joint behind the camera, the
whole view is off.

Harness (`shadowcrawl`): the per-frame mask becomes the union of the column
and ten world-capsules over those joints; a new drive leg ollies into a held
Indy (real A presses, gated by `state().air && state().airGrab` — ~50 frames
of grab pose); the leak count gains a MOT clause — a pixel counts as rider
only if it is rider-luma AND doesn't arrive with the ground flow — which
rejects the park's permanent chromatic geometry (station letters, painted word
plates: cruise control fell ~290 → ~1 px). A bleed box (±0.55 m around the
column) scopes the claim to the rider, not the plaza.

Verdict (desk, this lane): the machinery measures what it claims ON THE GROUND;
the AIRBORNE pose breaks the translate-then-classify assumption — the air-cam
hold/tilt changes the view between drawn frames (ground flow collapses to ~1–3
px, residual ~70–80 vs cruise ~14), live-matrix masks land ahead of the drawn
rider, and the station's floating gold letter shares the rider palette one
metre off the lane. FH4 is therefore INFO this slice with the full trail in
its note block; the next slice anchors feet()/rigBody() to the RENDER frame
(stamp the projections right after `camera.updateMatrixWorld` in the loop)
and re-legislates coverage pixel-true. No RUN_V change; laws unchanged
(SC1/FH1/FH3/SC3 green, slice 106's red proofs still stand).

## Render-anchored views — the audit reads the frame it measures (#3941 slice 109)

Slice 108's FH4 trail named the missing precondition: feet()/rigBody() projected
LIVE matrices while readPixels saw the last RENDERED frame. Game (DEV contract):
the loop now STAMPS the projections right after `renderer.render`
(`RENDER_STAMP`) — at that instant camera.matrixWorldInverse and the animated
bone chain are exactly the matrices that produced the pixels, so the DEV views
(`feet()` — now carrying the stamped `fov` — plus `rigBody()`) are pixel-true by
construction; production never pays (DEV-only stamping, live fallback kept).
New third view `letterPts()`: the five gold SKATE glyphs (art.buildLetters) at
their own depths — centre plus a projected half-width measured 0.8 m along the
camera axis — so the audit can subtract signage it shares a palette with.
Probe truth (desk): at the grab pose the chest stamp lands on the orange hoodie
(RGB 255,95,66) — render anchoring is real at the hardest pose.

Harness (`shadowcrawl`) gains: letter-footprint subtraction in `leakOf`;
brightness equalisation (`brightR` — median lum ratio over aligned concrete, the
pullback's fov dimming no longer masquerades as motion); similarity alignment
(`simAlign` — s = tan(fovA/2)/tan(fovB/2) about the frame centre undoes the
scale-between-frames, grab ground residual ~44 → ~12–14, cruise-level); and the
grab window retimed (speed 7, hard x < 4.4) so the station letter at (5, 13)
never rides the bleed-box corner. SC_SHIFT_MASK=1 replays slice 108's live-camera
compensation for desk A/B.

Laws: FH5 (ground-domain leak — cruise ≤ 4 px outside the column, ≤ 2 outside
the silhouette, ≤ 12 while a gold glyph overlaps the box; desk 0/0
with 0–7 px on 24–27 glyph-overlap frames; red-proved by stubbing letterPx —
FH5 goes red alone, glyph frames 0), FH4M (air-domain measurability — pose-pair residual median
≤ 25, askip ≤ 3; load-bearing for the fov stamp + sim-align chain: stub the
stamp and every airborne pair askips). FH4 stays honest INFO: its three named
premises are closed, and the residue is now SPECIFIC — the action cam is a SIDE
cam (camrig side 2.7 m) and a grab twists the torso toward the board, so drawn
torso/arm spans farther right than rigBody's fixed local-axis limb tips
(HAND_LEN rides arm-bone ±x; under the twist the drawn forearm points
elsewhere): leak centroid sits ~one half-body (76–91 px) past the column edge.
Slice 110: project the tips along the live bone-chain direction (or skinned
bounds) instead of fixed local offsets, then re-legislate coverage.
No RUN_V change; SC1/FH1/FH3/SC3 unchanged and green (6/6 desk).
(Slice 110 shipped the re-legislation below — and the residue turned out NOT
to be limb geometry at all.)

## Skinned-bounds tips + gate honesty — FH4 becomes law (#3941 slice 110)

Slice 109 handed slice 110 a named suspect (fixed local-axis limb tips vs the
side cam). A full-frame look at the grab pose cleared the suspect and named
the real ones — none of them was the rider's geometry:

- **The replay ghost.** The rival rides its recorded line straight through the
  bleed box; cyan glass at 0.88 opacity passes the rider-luma saturation gate.
  A rider mask will never claim a second rider. New DEV hook `auditNoGhost()`
  silences the ghost for the audit; production keeps its rival.
- **The bowl wall and painted plates.** Tan timber is chromatic enough for the
  old gate ((120,95,66) sat ≈ 0.46 > SH) and sits at a different depth than the
  ground the pair is aligned on, so parallax made it "move". `riderish` gained a
  warmth clause — R−G > 45 — skin ≈ 50 and the hoodie ≈ 160 stay in; brown wall
  ≈ 25 and the yellow wheels ≈ 30 fall out, uniformly at any pose.
- **The sky.** In action mode the camera flattens and cloud tops enter the
  window; distant sky does not follow the ground flow any mask-fit is anchored
  to. `feet()` now stamps `horizon` (the eye+horizontal-forward projection) and
  the audit clips the bleed window at it — the leak claim is rider-vs-ground.
- **An over-generous bleed annulus.** ±0.55 m past the column edge claimed a
  full metre from the body centre; no limb reaches that. Tightened to 0.35 m.
- **One hop is not a sample set.** The camera spring eats most of a single
  grab; measurement begins only once it damps, leaving ~2 leak frames/jump.
  The leg now repeats ollie+grab on the same lane until 14 samples bank.

Game (DEV contract, as predicted): `projectRigBody` derives hand/foot/crown
tips from the SKATER'S OWN SKINNED VERTICES — per vertex the GPU's exact blend
(meshWorld · bindMatrixInverse · Σ w·bone·boneInverse · bindMatrix · v) at the
stamped frame, argmax world distance from the joint origin = fingertip/sole/
hair apex — plus the welded shoes' eight rigid corners (weldBoots turns the
shoe independently of the leg bone). The GLB said so: rest arm tip bone-local
±(0.290,−0.055,+0.030) vs the guessed (0.135,0,0.0024); leg tip
(−0.053,−0.176,+0.131) vs (0,−0.16,0.03); arm verts weight 100% to their
bone (no blend noise). Nose/tail lift by the deck's measured kick (~0.135 at
the tips, read from the geometry once). The old offsets stay as fallback when
no skinned data exists; the whole cache is DEV-only.

Laws: FH4 LEGISLATED — grab-pose leakSil ≤ 20 px median (n≥14 samples,
≥8 measured) AND limbs-exposed frames (leakCol ≥ 30 px) cover ≥ 50% of the
column-mask leak. Desk: silMed 1–8 px, exposed-frame drop median 70–73%;
red-proved by stubbing skinnedTip to the guessed offsets — drop falls to 0%
and FH4 reddens alone. FH4M keep at ceiling (askip ≤ 6: the multi-hop leg
honestly counts camera-mode transitions at landing as unfittable pairs).
FH5 untouched and green (letter-flood proof intact: warmth ≥ 45 admits the
bright gold glyphs).

No RUN_V change; 7/7 desk twice. Honest gaps left: the audit still legislates
Indy only (other grabs ride the same caps but have no leg of their own); the
kicker-cam (mode 'replay') view is unmeasured; and the horizon clip assumes a
flat horizon — over the roof stage the clip falls back to the raw window.

## The four named grabs + the kicker cam — FH4 per pose, FH4R (#3941 slice 111)

Slice 110 legislated silhouette coverage at Indy alone; the THPS ladder has
three more authored poses (sim.js slice 36: UP=Method, LEFT=Nosegrab,
RIGHT=Melon) and the honest gaps named two unmeasured domains. This slice
closes the grab ladder and the replay cam.

Game (DEV contract): `projectFeet(h)` takes the heading to rotate its lateral
half-width point about, and the render stamp passes the ACTOR'S heading —
during a replay the drawn rider is replaySim while `sim` sits frozen in 'over'
(the sim heading would tilt the column off the board being drawn). Honest
scope note: on a straight replay line both headings read π/2, so the fix is
principled-but-unexercised there — a heading-reverting mutant survives FH4R
(desk). New view `replayView()`: stateOf(replaySim) while a replay runs, so a
drive leg can gate on the replayed air/airGrab/heading; FH4R is red-proved by
stubbing it (FH4R reddens alone, desk).

Harness (`shadowcrawl`): phase B became a parameterised leg factory (one bank
per grab, same presses, same measurement, hop ladder 5→10 because variant
windows are shorter than Indy's); Method, Nosegrab and Melon now ride real
direction+A presses, and a latch that comes back with another name counts
`wrong` (authorship inside the law). Phase C drives the kicker cam: restore a
spawn snapshot, roll from the drop-in, ollie+Indy on live ground, end the run,
measure the replayed grab through replayView() at cam mode 'replay'. Three
drive traps the desk traces named and fixed: presses must edge on GROUND (the
drop-in's lips auto-air the rider and eat mid-drop presses), held keys must
clear at attempt boundaries (a stuck keysRef bit pins `aPrev` true and
swallows every later press), and replay patience is the REPLAY's clock, not a
frame counter (the pop sits at log entry ~180 with airs at half speed — an
early stall killed every replay ~1.5 s in; n was structurally 0).

Laws: FH4 now runs Indy, Nosegrab, Melon — desk silMed 3–17px, exposed-frame
drop 66–79%, authorship clean (10/10 twice). **Method is honest INFO**:
leakSil median 17–21px sits ON the 20px ceiling across seeds (red once at 21)
— the arched back pushes the drawn torso past the hip→chest→head capsule
chain, whose centre-line cannot follow a curved spine. That is a rig finding;
per STATE the ceiling doesn't bend, so Method measures without legislating.
FH4R — replay-cam coverage: pose frames ≥8, askip ≤8, ground residual ≤30,
leakSil ≤20px, limbs-exposed drop ≥50% where any exist (the kicker cam runs
so clean on a straight line that column leak is 0 and no frame exposes — a
vacuous-drop clause would fail success, so the second clause is conditional
and equally hard). Desk: n=23, silMed 0px, bsMed 5, askip 0; red-proof: stub
replayView → FH4R red alone.

No RUN_V change; 10/10 desk. Honest gaps left: Method's arch needs a
skinned-bound spine-extent point in projectRigBody (same vertex-set trick as
slice 110's tips), then it legislates at the same ceiling; the heading fix
wants a replayed line that turns (the ghost/attract lines bank headings ≠ the
death heading) before it is measurably load-bearing; the horizon clip still
assumes a flat horizon — over the roof stage it falls back to the raw window.

## The banked line and the seated column — FH4R gains seating; the spine hypothesis closes (#3941 slice 112)

Slice 111 left the heading fix "principled-but-unexercised": its replay line
ran straight, so the frozen-'over' sim heading equalled the actor heading at
every pose frame and a mutant reverting `projectFeet`'s heading arg survived.
STATE named two slice-112 items; one landed load-bearing, one was falsified.

**Item 2 (landed, load-bearing).** The kicker-cam leg now BANKS hard
(~1.6 rad, ArrowRight held `SC_BANK_T`=38 ticks) AFTER the grab lands, before
ending the run — pose frames carry actor heading π/2 while the frozen sim
holds the banked one (desk probe: sin 1.00 vs sin 0.03). Bank alone was NOT
enough, and the probe said why: the column is a screen-space vertical band —
the heading enters only through its half-width — and even collapsed by
cos(bank) the fat 0.5 m kicker column still swallowed the drawn rider (leak
0, mutant survived). So FH4R gained a SEATING clause: the column's half-width
must cover the widest RIG-ENDPOINT projection about the board centre +2px on
≥8 pose frames. Column and joints are the same RENDER_STAMP's two views of
the replayed actor — the heading fix is what keeps them aligned. Desk: seat
34px ≥ 22px+2 (median; tightest frame +2px margin, median +12px). Red-proof:
revert the stamp to `sim.heading` → seat 8 ≥ 24 FAILS, FH4R red ALONE (10/10
others green). The replay leg also releases ArrowRight at attempt boundaries —
a stuck steer bit would pin every later grab's authorship.

**Item 1 (built, measured, falsified).** The skinned spine-extent nodes —
projectRigBody argmaxes of the torso+head vertex sets per side of the
projected hip→chest segment (screen-space, px-aspect aware: the side cams
look down the lateral axis, so a world-space argmax lands on shoulders that
project back ONTO the spine line) — shipped first, then the desk killed them:
Method's band barely moved (16–19px with the nodes vs 15–19px stubbed, drop
~75% both ways), and the DG LK trace localised the residual to a LOWER
cluster near the boot tuck — frames where col≈sil, i.e. pixels outside EVERY
capsule, the folded knee/sole domain — not the spine line at all. Rule 6 (no
code the harness cannot pin): the nodes are removed; the optional-seg
machinery they rode (SEGS 4th arg + segNames, skip-don't-kill) stays — it is
3 lines and the seat spread reads endpoints through it.

**Honest findings the slice named.** (1) At the kicker cam the replay tint
defeats `riderish`: a pixel colour-spread scan returned rider pixels ≡ 0 on
every pose frame — FH4R's COLOUR leak clauses run vacuous-small there (its
conditional-drop clause already knew), and the endpoint seating carries the
law instead. (2) Method's honest INFO got vindicated the hard way: two
final desk runs measured silMed 20 and 21px — legislating it at the unbent
20px ceiling this slice would have made main red on the next seed. The
residue's real address is the knee stamps: `kneeL/kneeR` ride fixed local
guesses (0,−0.075,0) while Method tucks the drawn knees far off them;
slice-113 named fix — knees from the leg vertex set (the skinnedWorld
refactor this slice left in place makes it cheap). (3) `skinnedTip`'s blend
loop is now the named helper `skinnedWorld(it, out)` — behaviour-identical;
slice-110's skinnedTip stub remains the machinery's red proof.

No RUN_V change. Desk: 10/10 twice (banked line; seat 33–34 ≥ 22).
Honest gaps left: knee-domain stamps for Method's tuck (above); the horizon
clip still assumes a flat horizon — over the roof stage it falls back to the
raw window; the seat clause is median-based — a per-frame seat floor is the
stricter version if frames ever drift.

## The falsification slice — knees, wheels, letter spin, and a re-named residue (#3941 slice 113)

Slice 112 named the FH4 Method residue "knee/boot tuck" and STATE item 1
prescribed deriving knee stamps from the skinned leg vertex set. Built at the
desk, measured, reverted — and the same fate took two more fixes. What
survives is a better desk tool and a re-named suspect.

Falsified, in order, each BUILT and desk-measured (shadowcrawl, flat plaza
site, 3+ seeds):

1. Knee chord-argmax (`skinnedKnee`): per leg, the skinned vertex maximizing
   perpendicular deviation from the hip→sole chord (t-window 0.2–0.8 to drop
   hip/foot clusters). Method silMed unmoved (18px live vs 18px fixed-guess)
   and the named grabs REGRESSED (Indy 2→5–7px, Melon 3→9): the argmax lands
   on shorts flare and heel corners, tilting hip→knee→foot capsules off the
   drawn leg. Reverted (rule 6); the helper is gone, the knee stamps ride
   their fixed local guesses (0,−0.075,0).
2. Nose/tail capsule 0.08→0.12 m — dump showed bright wheel/truck px hanging
   ~0.06–0.09 m below the deck centreline. Medians unmoved: those pixels
   already ride other masks (the column, neighbouring capsules). Reverted.
3. Letter spin-fit: the SKATE glyph planes YAW every frame
   (`sp.rotation.y += 0.03`, index.jsx float loop), so slice 109's disc fit
   misses their rotating corners (dumps carry 20–60px gold serifs beyond the
   rim). A spin-honest stamp was built (per-axis screen half-extents
   [x,y,r,hx,hy] from world-axis projections; harness subtracts rects) —
   and measured INERT at the laws: collapsing the subtraction entirely keeps
   10/10 (brightR's static-ratio equalisation already absorbs the letters at
   cruise; FH5 glyph leakMed stays 0). Kept OUT. FH5 stays green and the
   disc remains slice 109's shape — the corner-overshoot is real and
   documented, it just costs nothing measurable today.

Re-named residue (the actual finding): the Method worst-frames are thin
rider-ish STRUCTURE strips at fixed screen positions at the column rim — a
~100px-wide band beside the rider (and Indy a ~7×60px vertical strip), luma
140–184, chromatic enough to pass `riderish`, but park geometry. They
survive leakOf because the leak compare is translation-only (+global luma
ratio) while the AIR cam zooms the fov 96→106 frame-to-frame: structure far
from the zoom centre shifts several px between the compared pairs and
mismatches. Method pops highest → widest pinch → its 15–21px band; Indy
barely zooms → 1–8px. Named next fix: a scale-aware MOT in leakOf (the
aligner already fits similarity; the compare should ride the same scale).
Until then Method stays honest INFO — observed median touches 21 on some
seeds, and legislating at the ceiling codes luck, not rig (slice 112's
verdict, reaffirmed on new evidence).

KEPT (harness only — zero game-code change survived, and that is the point:
the game was right about its own rig; three plausible fixes all measured
inert or harmful):

- `SC_DUMP=1` now captures the WORST leakSil frame per grab bank (not just
  the first seated frame) and stamps each dump line with the knee px and the
  segment names — the tool that drove every finding above; desk review of
  Method without it is guesswork.
- FH4R seat-MARGIN telemetry: per-frame hw−spread min/max logged (seeds:
  min 2–6px, median ~14). A ≥1 per-frame floor (STATE item 2) was tried and
  stands off — observed min sits too near it; the median +2 clause remains
  the law (red-proved again this slice: revert projectFeet's actor-heading
  arg and FH4R reddens ALONE, seat 8 vs 22, silMed 28, others green).

Honest gaps (unchanged from slice 112 except where sharpened): Method stays
un-legislated (structure-strip cause named, fix named, not yet built); the
knee stamps remain fixed guesses — the leg vertices are the WRONG sensor for
them (the tuck that the capsules miss is cam-parallax structure, not legs);
letter disc footprints overshoot at spin corners (measured inert — fix only
if a future site puts spinning letters inside a legislated box).

## The zoom theory dies, the horizon margin lands — Method re-named a fourth time (#3941 slice 114)

Slice 113 named the next fix: scale-aware MOT in leakOf — the aligner fits
similarity (simAlign undoes the pair's fov-scale) while the leak compare
rides only translation + a global luma ratio, so structure far from the zoom
centre should misregister and mismatch like a limb. Built at the desk.
Measured. The premise was wrong at the measured frames.

Falsified, in order:

1. Scale-aware MOT (`mot + MOT_K·rad·|1−s|` in leakOf, rad from the warp's
   zoom centre, s from the fov stamps): BUILT, wired through cruise, grab and
   replay legs — then the per-pair telemetry said the whole class is vacuous:
   bank **scMed = 0.000** at every pose frame in every leg. The air cam zooms
   (fov 96→106) during the POP — the spring window — and `settledG` gates
   leak measurement to frames AFTER it, where fov is constant. No per-pair
   scale, no radial misregistration, no boost. Machinery reverted (rule 6);
   the scMed line stays — it is the measurement that killed the zoom theory,
   and the uniform-MOT A/B scan backs it: SC_MOT=110 zeroes Method but kills
   Indy's limbs-exposed clause (exp 5→0), so no threshold separates rider
   from residue; only geometry can.
2. The uniform scan DID name the fix's target: at SC_MOT=65 Indy falls to
   1px while Method rides 20 — Method's residue takes bigger luma steps than
   any skin/concrete edge pair, i.e. it is bright far structure, not tuck.
   The worst-frame dump agreed: a red strip ALONG THE BLEED-WINDOW TOP ROWS,
   warm roofline/fence px from the park's far edge. Slice 110's horizon clip
   (win top = hyP−2) never bit at the pulled-back air cam — the stamped
   horizon sits at canvas-top (hyP ≈ 260 of a 258-row region).

KEPT (harness only):

- Horizon clip margin, scaled with the rider: `win[3] ≤ hyP − max(2,
  0.2·pxW)` (≈25px at the grab pose; structures shrink with camera distance,
  so pxW is the honest unit). Desk A/B: Method silMed 19–20 → the strip is
  gone from the dumps; named grabs and FH4R untouched (Indy 0–3,
  Nosegrab/Melon 0–2, FH4R silMed 0, seat clause unchanged). SC_HZ_MARGIN
  (px floor) and SC_HZ_PXW (fraction) are the desk knobs. No law pins the
  margin alone (the named grabs pass either way — slice 110's clip was
  already enough for them); the guard is Method's INFO silMed trend plus the
  dumps.
- Bank `sc` telemetry (pairSc + scMed per leg, INFO line) — see 1.

Re-named residue (fourth name, first one backed by per-frame centroids):
post-margin, what still leaks at Method HUGS THE COLUMN EDGE — DG traces put
sil centroids ~2px past the column half-width, mid-window rows (e.g. sil
cx=59 at col x 8±49), plus a few col-bottom shadow rows. At the arch the
body leans outboard and outreaches the feet-derived column half-width
(hw = f.hw·W/2 + 6): stamp-fit, not domain, not zoom. Method medians post-fix
ride 0–16px depending on which hop the leg catches (clean hop → 0, fence hop
→ 13–16) — any ceiling between codifies hop luck, so slice 112's verdict
stands and Method stays honest INFO. Named next candidate: the col
half-width's +6 pad at leaning poses (the seam between FH4's col-leak and
silhouette coverage — widening hw eats into the leakCol limb signal, so it
needs its own A/B).

Honest gaps (sharpened): Method un-legislated — residue now localized to
col-edge stamp-fit with a bimodal hop-dependent band; the horizon margin is
un-pinned by any law (advisory by construction); letter disc footprints and
fixed knee guesses unchanged from slice 113.

## The carve lean — the rig tips INTO the turn (#3941 slice 115)

Steering was the only verb in the game without a pose. The sim has charged
turn-drag since slice 33 (`CARVE`) and the spray pool has kicked since the
first build, but the rider carved ramrod-straight — the classic sells a carve
at a glance (the kingpin trucks roll the deck onto its wheel rails and the
rider leans INTO the turn). Slice 115 closes that gap at the presentation
layer: game code, zero sim change.

- **The law** (`carveLean` in `art.js`): the lean is measured from the sim's
  OWN heading rate — the same quantity the drag tax prices — so no new input
  exists and the lean rides the ghost, replays and attract lines by
  construction. Full steer at speed sweeps `TURN` ≈ 2.35 rad/s →
  `CARVE_LEAN` 0.20 rad (~11.5°) of whole-rider tip; the charge eases in and
  out over `CARVE_EASE` 0.10 s (a parked meter never snaps), and a heading
  jump (resume fast-forward) is clamped to the cap. Below `CARVE_DEAD` the
  channel is exactly zero — exits land clean.
- **Raw channel, not wind**: heading rate is continuous physics, so the lean
  rides beside `deckFlip`/`twist`/sway — the slice-12 wind machinery, the
  slice-10 hygiene law and the cruise exit-snap are untouched, and a fresh rig
  (every single-call harness drive) renders carve-free at exactly 0.
- **Ground-only by law**: the channel charges only on `poseKeyOf(s) === BASE`
  — the air sweep belongs to the spin, not the carve. Off base (air, grind,
  stall, manual, tumble) it tips OUT monotonically to 0. Manual-180's wobble,
  the stall's balance lean and the tumble keep `g.rotation.z` verbatim — the
  carve yields its axis exactly where the older laws live.
- **The wire**: `poseSkater` returns the rendered tilt; the cabinet stores
  `visCarve` (the slice-8 `visSquash` sibling) and both exposed states carry
  `carve` (×1000). The ghost call keeps its byte-exact 3-arg silence — every
  rig leans through its own cache. `sim.js` never hears the word: RUN_V,
  `packIn`, waiting lines and both bot pins (19280/21940) are frozen by
  construction (law + the sim-silence grep).
- **Harness**: 9 laws (teeth & sane ranges, sim silence, dead-upright cruise,
  eased charge + settle + clamp, exact left/right mirror with the pinned
  sign-convention — verified against the rendered chase view, air never
  carves, cold-air charge refusal, axis owners verbatim, off-base tip-out,
  cabinet wire). Mutants `carve` (charge→0), `carvesnap` (ease→1 = the pop
  slice 12 forbids) and `carveleak` (ground gate open — spins would carve) all
  die red.
- **Honest gaps**: the deck itself keeps its wheels flat (only the group
  tips — truck geometry visible from the side cams is a stamp question, not a
  pose one); no lean in the air even on steered approaches (the gate is the
  pose key, so a late-carve ollie un-leans over 100 ms — judged correct); ~~the
  camera does not bank (camrig owns its own law set)~~ — **Closed by #3941
  slice 116:** the chase lens banks into the carve from the same `visCarve`
  (see "The banked horizon" below); ground-gate inherited, so the air is still
  level and a late-carve ollie un-rolls the camera with the rig.

## The banked horizon — the chase lens tips into the turn (#3941 slice 116)

Slice 115 leaned the rig onto its rails but left the horizon level, so a hard
carve read at half the speed it should — the classics sell a carve twice (the rig
tips AND the camera banks, Tony Hawk / SSX). Slice 116 closes slice 115's last
named honest gap: the camera now rolls INTO the turn, sourced from the exact
same quantity the rig leans with.

- **The law** (`camBank(lean, mode)` in `camrig.js` — the camera's SOLE pose
  home, so the single-source doctrine holds): the roll is `CAM_BANK_GAIN` 0.8 ×
  the world-ticked `visCarve`, hard-clamped to `CAM_BANK_MAX` 0.16 rad (~9°) and
  zeroed below `CAM_BANK_DEAD` — the horizon never corkscrews, and a parked or
  straight board sits exactly level. Full rig lean (CARVE_LEAN 0.20) pays the
  ceiling; mirror law: full left is the exact negative of full right.
- **One source, no integrator** — the bank reads `visCarve`, the value slice 115
  already stamps on the WORLD clock from the sim's own heading rate. No second
  heading integrator exists, so RUN_V, `packIn`, both bot pins (19280/21940) and
  the contract determinism are frozen by construction, and the bank rides the
  ghost, replays, banked/shared lines and attract lines for free.
- **Mode gate** — only the riding cams roll (chase/action/replay). The crane tour
  and free-orbit own their framing → bank exactly 0 (proven live: a tour cam never
  banks in attract).
- **Air inherits the gate** — `visCarve` tips out off-ground (slice 115's
  ground-gate), so the horizon eases level the moment the board leaves it; a
  late-carve ollie un-rolls the camera with the rig. No separate air law needed.
- **The wire** (index.jsx) — pure orientation: after the solid-body pass has
  resolved the POSITION, the bank rotates `camera.up` about the forward axis
  (`camera.up.copy(UPV).applyQuaternion(setFromAxisAngle(look−pos, bank))`) before
  `lookAt(camLook)`. So L1–L5 (never-under, slide+rise, no snaps, rails solid,
  eased pin) are untouched — the camera body moves exactly as before, it only
  tilts. Both exposed states carry `bank` (×1000) so the browser drive sees the
  roll, not just the eye.
- **Sign convention** — pinned against the rendered chase view (slice-115 method):
  a left carve rolls the horizon counter-clockwise (top leans into the turn),
  verified on the page at peak bank. grindbankdrive enforces bank == clamp(0.8 ×
  carve) same-sign every carving tick.
- **Harness** — grindcamcheck +10 L6 laws (ceiling at full lean / clamp both ways
  / exact mirror / monotone / clean-zero / mode-gate / ceiling-ties-to-CARVE_LEAN
  / four single-source wire pins), mutants `bankzero` (roll muted) and `bankcap`
  (clamp removed → corkscrew) both die red. New advisory browser drive
  `npm run grindbankdrive` (7/7) proves the roll live and correct-signed on the
  page: tour/orbit never bank, the steered chase banks into every turn by the law,
  never past the cap, and the horizon returns exactly level on release — with a
  peak-bank screenshot for the record. 7 checks; grindcamcheck stays green.
  `grindcheck` ALL GREEN (slice-115 lean laws verbatim, both bot pins frozen),
  `contractcheck` 873/873 (the new `bank` field is additive across the contract).

## The deck rolls onto its rails — truck articulation (#4956 slice 117)

Slices 115 and 116 sold the carve at the body and the lens, but the board itself
stayed a rigid slab: one group tip, no articulation under the feet. QA's #4956
polish pass closes the first residual: the deck now rolls ONTO its wheel rails
through the springy kingpins while the trucks trail a step behind — the same
world-ticked `visCarve` channel, spent on the deck's own roll axis.

- **The law** (`carveTruckRoll(carve)` in `art.js` — one pure command, three
  readers): `CARVE_TRUCK_ROLL` 0.055 rad at a full carve (~3.2°, a polish not a
  lean), clamped at the cap so a resumed fast-forward can never overshoot.
  `poseSkater` adds it to `deck.rotation.x` — the grind-lean idiom
  (rotation.x > 0 sinks the +z edge), so a right carve rolls onto the right
  rail and a left carve is the exact mirror.
- **The trucks trail** (`rig.trucks` in `rider.js`): each truck hangs off its
  own pivot parked AT THE DECK ORIGIN, so #4315's wheel laws read
  `w.position` / `w.rotation` untouched (sign-diversity, the π/2 axle cap, the
  spin contract). The pivot takes `(CARVE_TRUCK_FOLLOW − 1) × roll` — the
  wheels achieve 35% of the deck's roll, the kingpin lag — and squats
  `CARVE_TRUCK_COMP` 8 mm into the load. The axle tilts WITH the truck because
  the roll rides the pivot, not the wheel.
- **Byte-exact old pose at rest** — `carve = 0` (ghosts, fake rigs, every
  pre-117 line, settle) writes roll 0 / squat 0; a rig without pivots (the
  #4315 pose rigs, the primitive box) takes the deck roll and pays nothing
  else. The ghost keeps its 3-arg silence: it rides upright, as slice 115 named.
- **The wire** — both exposed states carry `truck` (×1000) beside `carve`;
  the harness reads the same pure command the pose does. Sim stays silent.
- **Harness** — grindcheck +5 slice-117 laws (constants sane / command pure
  and symmetric / pose spends the channel with mirror / the guard is free /
  the board grows pivots not holes) and the #4315 board law re-grounded to
  count meshes under the deck (the pivots made `deck.children` lie). Mutant
  `truckflat` (roll → 0) dies red. grindcamcheck, contractcheck 873/873,
  the three lint gates and the build stay green; before/after chase-cam crops
  in the PR show the deck attitude change at peak carve.

## The slam takes the board off — bail wreck deck (#3941 slice 118)

Slices 115–117 sold the carve; the bail was the last verb without its
signature beat. THPS (PS1, 1999) separates the rider from the deck on a hard
slam — the board sails ahead, turns over, clatters onto concrete and lies
there while the rider gets up. Ours tumbled for 1.15 s with the deck welded
to the feet. Slice 118 flies it: game code, zero sim change.

- **The law** (`wreckBoard(cv, s)` in `art.js` — the save window is the
  whole discriminator): a tumble whose `bailT` crosses beyond `RIG_SAVE_T`
  is a FULL slam — the channel arms and rides the sim's own countdown
  (`wreck = bailT`) down through the whole save window, so the rest after
  the clatter still belongs to the slam. A lid-save never exceeds the
  window: byte-exactly no wreck — the wink keeps the board on, exactly
  as it keeps the feet. Leaving the tumble clears the flag and the wire.
- **The flight** (`wreckPose(s, t, bailT)` — closed form, no integrator,
  world clock only): p = elapsed / first-landing (`WRECK_LAND` 0.56 ×
  1.15 s ≈ 0.64 s); forward `WRECK_FWD` 1.35 m × p along the heading;
  height = a parabola (`WRECK_H` 0.95 m apex) over `parkHeight` AT THE
  BOARD'S OWN POSITION — the never-sink doctrine, extended to a free
  board — plus a 0.13 m second clatter-hop; `WRECK_TURNS` 2 whole
  end-over-end turns put the deck EXACTLY flat at the clack
  (pitch ≡ 0 mod 2π — a whole number of turns lands flat by geometry);
  then rest on its wheels (`WRECK_REST_Y` 0.152) with a slight settled
  lean. Both touchdowns get a wood-over-knock clack (attract-ducked like
  every street voice; the replay path never reaches the line — tapes run
  silent).
- **Byte-exact attachment** — `wreck` 0 (every save, every clean line,
  every fresh rig, every attract that doesn't slam) writes position 0;
  the wind array is untouched — the wreck rides raw deck transforms,
  exactly like deckFlip. A rig without a position channel (#4315 pose
  rigs, old test fakes) pays nothing but the rotations — the guard is
  free. The ghost keeps its byte-exact 3-arg silence: the rival rides
  upright and keeps its board (slice-115 honesty, now doctrine for
  wreck too).
- **The wire** — `visWreck` steps beside visCarve in simTick and in
  stepReplay; both exposed states carry `wreck`; snapshot/restore carry
  the channel + flag, so a rewind lands mid-slam with the board still
  flying. Sim stays silent: `RUN_V`, `hashState`, packIn/packOut and
  both bot pins are frozen by construction.
- **Harness** — grindcheck +6 slice-118 laws (teeth against the sim's own
  1.15 literal; stepper honesty: save arms never, full rides the
  countdown; the closed-form flight re-derived against parkHeight,
  flat-by-geometry landing, smaller second hop, dead-zero rest; pose
  spends the channel and writes dead zero at wreck 0; the REAL sim's
  short-flip slam arms, the lidded slam never, resume reads zero; two
  identical drives byte-equal). Mutants `wreckdead` (never arms),
  `wrecksave` (saves wreck too), `wrecksink` (rest under the wheels),
  `wreckspin` (lands off-flat) all die red. The slice-115/squash
  signature pins re-grounded for the 7th arg. New advisory browser drive
  `npm run grindwreckdrive` (5/5): a real tap starts the run, the full
  slam arms at 1.15 and decays to exactly zero at resume, the lidded
  slam never arms, zero page errors — with peak-flight and settled-wreck
  screenshots for the record. grindcamcheck, contractcheck 873/873 (the
  `wreck` field is additive across the determinism legs), lint gates and
  the build stay green.
- **Honest gaps**: the flight reads parkHeight — the same surface the
  mesh is triangulated from and the sim rides — so the never-sink law
  is a WHOLE-PARK law, not a ground-only one. A slam taken over the
  roof stage rests its deck ON the roof deck: parkHeight has carried
  the roof band since #3246, and the #4989 probe (every heading at the
  roof rail plus four over-flights) lands the rest at ROOF_Y 2.5 m
  everywhere on the stage — the deck only rests at plaza height past
  the south edge fade (z > 23), where the ground itself is the plaza.
  A rail bail's deck rests on the terrain under the rail — the board
  falling off the rail is the beat, not a gap; extending the rest
  lookup to the rail table would park decks on rails they flew past.
  What stays honest: the board re-materialises under the feet at
  resume (the original's respawn snap — spec feature 5, kept as magic;
  a 3-tick dash-back is an open taste call on #4989); the rival's
  wreck stays un-driven by doctrine (ghost silence).
- **The mirror sign** (#4989) — a FLIP bail's tumble now inherits the
  failed flip's direction: the cabinet stamps `sign(flipDir)` at the arm
  edge, read off the PRE-STEP airTrick (bail() nulls the trick in the
  slam tick, so the tick boundary is the only place the direction still
  lives), and `wreckPose(s, t, bailT, spin)` mirrors the pitch for
  spin > 0 only. Grind/spin bails and unset stamps keep slice 118's
  fixed legacy tumble byte-exactly; whole turns land flat under either
  sign. The stamp rides `wreckBuf` (a presentation buffer — zero sim
  change, the exposed `wreck` wire stays sign-blind), is carried by the
  rewind sidecar (a bare legacy pack falls back to the fixed tumble) and
  cleared wherever the channel resets; the replay path stamps its own
  arm edge off the same log. grindcheck pins the mirror law (pitch
  exactly opposite per sample, flight sign-blind, legacy exact, both
  flat) and the wiring (two captures, two arm-edge stamps, sidecar
  carry, two resets); mutant `wreckmirror` (the tumble loses its
  mirror) dies red. `grindwreckdrive` gained the dir=-1 mirror leg —
  the channel arms/decays identically, and the mid-hop shots land for
  the side-cam record.

## The flick gets its name — Kickflip/Heelflip (#3941 slice 119)

THPS (PS1, 1999) never lands a generic FLIP — the board spinning
toeside-away is a KICKFLIP, toward the rider a HEELFLIP, and the game
always says so ("The game prints it"). The flip was the last trick family
without its name (grabs got names+prices slice 41, manual spins slice 38).
The sim already carried the sign — `at.flipDir` stamped at the commit edge
(`speed > 5 ? 1 : -1`), slice 118's bail mirror reading the same stamp, the
art mirroring `flipRot` across it — only the NAME was generic.

- **The law** (`flipName(n, dir)`): dir > 0 → Kickflip, dir < 0 → Heelflip,
  n ≥ 2 prefixes Double. BOTH pay chokes — `land()` and `tryLatch()` — pass
  the commit's own `at.flipDir`. A dir that is not finite (pose rigs, old
  test fakes — slice 118's guard shape) pays the legacy name byte-exactly,
  so every stored/old-shaped rig keeps its exact trick string.
- **Naming, NOT pricing:** both names keep `flipPts` (80 × n). Direction
  here is a byproduct of board speed at the commit, not a reach CHOICE like
  slice 41's grabs — pricing by name would tax momentum, and momentum pays
  (slice 1). The demo bots' pinned scores (witness 19530/t1035, searched
  33594/t2894, five seeds) hold byte-exact; v1 flip lines bank
  `Double Kickflip` at the same 160.
- **What the rename does move, honestly:** the chain mult counts unique
  NAMES, so a line that lands a Kickflip AND a Heelflip now stands two deep
  where the generic `Flip` stood one — the original's combo counter counts
  them as distinct tricks too, so this is the more-faithful reading, but it
  is a visible economy consequence of naming and is documented here, not
  hidden. Player lines only; the bots' lines never bank both names in one
  chain (byte pins above).
- **Chips retire on the named banks:** the cabinet's flip/dflip beats retire
  on Kickflip/Heelflip and their doubles AS WELL AS the legacy strings
  (plant:paid doctrine; no held `grindcity.hints.v1` chip can strand on the
  rename).
- **Harness:** grindcheck +3 slice-119 laws — the name table (all four
  named outputs, zero/NaN/undefined keep the legacy bytes), the economy
  byte-proof (flipPts rides TRICK_PTS.Flip; the pinned demo scores are the
  driven leg), and the sign reaching BOTH names on the board (the same
  driven pop banks `trick:Kickflip:` at speed 6 and `trick:Heelflip:` at
  speed 4, clean, one name each). Prior pins re-grounded on the named
  events: the flip line (Double Kickflip), the searched line (named-flick
  regex), the latch regex (accepts only the named families — a choke that
  drops dir dies here), the catch/hold/margin/release drives, the ask-pays
  drives, and both chip-retire source strings + mutants. Failing proof:
  dropping `, at.flipDir` from the land() choke reddens the driven
  Kickflip/Double-Kickflip pins (and the slice-43 catch pins), restored.
- **Honest gaps:** the name lives on the wire (events, chain, state) — no
  on-screen callout SAYS "KICKFLIP!" yet (grabs say their name at the
  press; the flick is the remaining family silent on the msg channel —
  filed for QA); the coach chips still teach the family verb (`TAP B IN
  AIR — FLIP`) rather than the two named verbs — naming the lesson is a
  taste call for the feel gate; the legacy `Flip` name stays reachable only
  through non-finite dirs, never through live play.

## The nose takes the load — NOLLIE (#3941 slice 120)

THPS (PS1, 1999) lets you ASK for the off-nose pop: hold the modifier, flick,
and the game prints the whole word — *Nollie Kickflip*. The flip was named two
slices ago (119) but only by its byproduct direction; the stance itself was
still generic. Slice 120 makes the stance a verb — game code and economy, one
new stamp.

- **The law** — hold ↓ (the crouch) at the flip commit edge (slice 43's B-press
  choke) and the flick commits off the nose: `at.nollie` stamps beside
  `at.flipDir`. Read = commit like every ask in the game (slice 36 grabs,
  slice 37 holds): releasing the crouch mid-air never un-pays the word, and
  never being crouched at the press never fakes one. The stamp rides
  `airTrick` exactly like the slice-35 plant — RUN_V, `packIn` and the replay
  wire frozen; old input logs never held down mid-flip, so the witness/
  searched pins (19530/t1035, 33594/t2894, five seeds) hold byte-exact —
  and they did, untouched.
- **The name** composes on slice 119: `Nollie Kickflip`/`Nollie Heelflip`,
  doubles `Nollie Double *` — the street order, stance in front. A dir that
  is not finite (pose rigs, old fakes) IGNORES the modifier: legacy bytes,
  slice 118/119's guard shape. The paid callout (#5020 doctrine) reads the
  wire, so the page shouts `NOLLIE KICKFLIP!` verbatim at the bank — one
  fire site, silent before the pay.
- **A choice prices** — the counter-face of slice 119. Direction there was a
  byproduct of speed (naming, NOT pricing); the held crouch here is a reach
  CHOICE, so it prices like slice 41's authored grabs: `NOLLIE_PTS` 20 rides
  on top of `flipPts` (80 × n), below the trick base it modifies. The flats
  pay 80/160 byte-exactly; every stored bank, ghost line and pinned score is
  unchanged. The unique-chain counts the composed word as its own trick —
  Kickflip then Nollie Kickflip stands two deep, and the original counts them
  apart too.
- **The coach** — the flip/dflip chips retire on the five-name banks (the
  nollie words added, legacy strings still accepted so no held chip strands):
  the beat is the paid flip whichever foot took the load. Teaching the nollie
  verb on the chip itself is the same taste call #5019 already holds open —
  not duplicated here.
- **Harness** — grindcheck +6 slice-120 laws: the name table (composition,
  falsy-modifier byte-fixity, non-finite guard), the choice-price (exactly
  NOLLIE_PTS on top, flats 80/160), the commit-edge stamp driven on the board
  (sim stamp + `airNollie` on the state wire, Kick side fast, Heel side slow,
  flat drive pays slice-119 bytes with the wire dark), read = commit
  persistence with the crouch released mid-air + chain uniqueness, determinism
  (two identical nollie drives byte-equal), and the cabinet source pins
  (whitelist ten, retire keys, ONE fire site). Named mutant `land()` dropping
  `at.nollie` → exactly the two driven laws die; restored green.
  grindcheck 892 ALL GREEN. Browser: `grindflipdrive` 14/14 real keys —
  ArrowDown+Space+KeyB arms `airNollie` mid-air before any pay, the ask
  stays silent, and the callout shouts `NOLLIE KICKFLIP!` at the bank; zero
  page errors.
- **Honest gaps**: ~~the pop still RIDES the flat ollie physics — THPS's nollie
  dips the nose and lands tighter. Our honest expression of that is the crouch
  the player is already holding (slice 8's cruise crouch reads the same ↓),
  and a fake nose-pitch with no sim side is slice-113 falsification bait —
  a real nose-load needs the pop to earn or pay for it (an `nollie` presentation
  channel with its own law, filed to the polish pass).~~ **Closed by #5037** —
  the nose-load channel (see "The nose takes real load"). Bare nollie ollies stay
  unnamed and free: THPS prints NOLLIE for the modifier+ollie alone, but our
  ground grammar already spends ↓+A at coping lips (stall) and the ollie
  family pays nothing — naming the flat pop would tax the pump line; flip-only
  is the honest floor. The +20 price is a first call, not gospel: Jon is the
  feel gate for the number, the LAW (choice prices, flat byte-exact) is the
  part this slice proves — #5037's playtest put the number to him (#5070).

## The stance gets its word — HALFCAB (#3941 slice 121)

THPS (PS1, 1999) never exits fakie silently: the completed 180 that straightens
the board is a HALFCAB — half of a caballerial, one turn by definition — and the
game prints it. The stance has been switch since slice 3, but the exit was just a
generic `Spin`; the naming family (slice 119 flicks, slice 120 nollie) was missing
the way OUT.

- **The law** (`sim.js`, land()'s pay block): `cab = s.sw && landsSwitch(at.spin,
  at.rot, landSpeed)` where `landSpeed` re-computes the exact post-landing
  conversion the stance toggle reads three lines later (`max(speed·0.94,
  |airVXZ|)` — nothing touches `s.speed` in between). Read = commit: the word
  fires exactly where the stance straightens and NOWHERE else — a completed
  switch 180 landing under `SWITCH_SPEED` 3.5 neither exits fakie nor claims
  the name (driven + browser-proved). The named spin is `Halfcab` (replacing
  `Spin`; `landSpinName` keeps the one-turn rule: landsSwitch already forces
  |spin|===180, and a loosened constant can never name a 360 a half-cab), and
  the flick composes the prefix in front of the whole slice-120 stack —
  Halfcab Kickflip / Heelflip, Halfcab Double *, Halfcab Nollie *.
- **Naming, NOT pricing** (slice 119 doctrine): the stance is a byproduct earned
  one trick earlier, and it ALREADY pays `SWITCH_BONUS` ×1.25 on every switch
  commit — the exit word rides the same price. Halfcab pays round(40×1.25)=50
  on the board, Halfcab Kickflip pays flipPts (100; Nollie 125). Prices are
  byte-exact and the pinned demo scores hold untouched: the bots never complete
  a steered 180 at speed (slice 3's recorded zero), so no witness/searched line
  ever enters the family — verified with a FULL grindcheck green BEFORE the new
  pins were written. Chain economy: the unique-name mult counts `Halfcab` as its
  own trick — Spin then Halfcab stands two deep, and the original's counter
  counts them apart too (visible, documented, bots unaffected).
- **The cabinet** (#5020 doctrine): the paid-family shout gains the Halfcab
  words — the page shouts HALFCAB! for the bare exit and HALFCAB KICKFLIP! for
  the composed bank, ONE fire site, still only from the paid `trick:` event
  (silent mid-air); the flip/dflip chips retire on the halfcab banks too
  (plant:paid doctrine — the beat is the paid flip, whichever way the board was
  facing; legacy strings stay accepted so no held chip strands).
- **Harness**: grindcheck 893→900 (+7 slice-121 laws — the name table incl. the
  one-turn belt and the non-finite guard ignoring cab; the driven round trip
  (Spin:40+switch in, Halfcab out, never both words for one rotation);
  pricing-through-pay() (50/100/125 through the stance bonus, no price on the
  name); chain uniqueness + the sub-floor honesty drive (no straighten, no
  word); the gate-source law (cab reads landsSwitch at land()'s own speed; the
  rail choke keeps `spinName` verbatim — a latch is not a landing, slice 3's
  law); the cabinet whitelist/retire tails; determinism). Re-grounded in this
  commit: the slice-37 one-pair-of-helpers pin (concrete names through
  landSpinName, the price helper still shared verbatim), and the slice-45 +
  slice-120 retire-key pins (the chains grew Halfcab tails). Named mutant
  `caboff` (land()'s `s.sw` dropped from the gate) dies on exactly the three
  driven laws; noflipearn/nodflipearn/spinname/flickname still caught.
  Browser `grindcabdrive` 6/6 real keys: SWITCH in, HALFCAB! shouted at the
  bank, HALFCAB KICKFLIP! composed, sub-floor exit quiet, zero page errors.
- **Honest gaps**: ~~the bare `Halfcab` is now SHOUTED but the rest of the spin
  family (Spin/Spin 360) stays silent on the msg channel — that gap belongs to
  QA (#5037 named the nollie side)~~ **Closed by slice 122** — the spin ladder
  shouts too (see "The spin gets its shout"); naming the exit as a REVERT-flavored word
  is not needed — a straightening 180 on a transition pays Revert (slice 2)
  AND banks Halfcab beside it, the two verbs stacking exactly like the original
  scores them apart; switch 180s CAUGHT BY A RAIL keep the generic name —
  a latch is not a landing, so the stance never commits there (slice 3's law,
  pinned). The stance-entry word (regular→switch) is THPS's frontside/backside
  180 — our board does not track front/back, so the entry keeps its generic
  name; inventing a sign the sim doesn't carry is slice-113 falsification bait.

## The nose takes real load — the nollie's pose (#5037)

THPS (PS1, 1999) pops a nollie off the FRONT foot: the nose dips at the
flick, the rider compresses over it, and the board levels for a tighter
landing. Slice 120 proved the verb (stamp, name, price) but left the pop
riding the flat ollie's body — the honest stand-in was the cruise crouch.
This is the real thing: a presentation channel shaped on slice 118's wreck,
game code, zero sim change.

- **The law** (`nollieNose(s)` in `art.js`) — the channel ARMS only while
  the sim carries the slice-120 stamp on a committed flick (`air && nollie &&
  flip`): read = commit, the economy law mirrored on the pose — releasing ↓
  mid-air never un-loads it, never being crouched at the press never fakes
  it. It rides the FLIP'S OWN clock: p = |flipRot| / (FLIP_DEG × flipTurns),
  the sim's 1020°/s integrator, world-second and input-logged — measured,
  not guessed (slice 113's falsification lesson: no new timer, no free
  number). A double rides its extended cap, so a Nollie Double holds the
  load through both turns, and the completed rotation SPENDS the channel:
  dead-zero from the catch, long before the bank.
- **The profile** (`nolliePose(p)`) — sin(π·√p): zero at the commit,
  dead-zero at the catch (null: the byte-exact pre-#5037 pose — every flat
  flip, save, ghost and clean line is untouched), front-loaded so the dip
  peaks EXACTLY a quarter through the flip — just after the pop, before the
  apex, the original's sequence: load, then level for the tight landing.
- **The expression** — the deck pitches nose-down on the PINNED pitch axis
  (`deck.rotation.z` — the axis the grind/stall nose-attitude laws hold),
  raw like deckFlip and wreck; the rider compresses THROUGH the existing
  wind grammar (forward torso fold + knee fold), so the GLB hero and the
  primitives both ride it without new plumbing. Constants carry provenance:
  NOLLIE_DIP 0.18 rad sits under the air grammar's own pop lean (0.22) so
  the load never out-shouts the jump, and at the deck's own half-length
  (0.41 m) swings the nose tip ~7 cm — visible over a half-metre board,
  never through the ground (dead while grounded); NOLLIE_LOAD 0.18 equals
  slice 35's plant arch magnitude — the deepest named moment in the pose.
- **The wire** — `visNose` steps beside visWreck in simTick AND in the
  replay (same law, same log); both exposed states carry `nose` (rounded);
  snapshot/restore carry it through a rewind (a bare legacy pack lands
  flat); every reset that zeroes the wreck zeroes the nose. The ghost keeps
  its byte-exact 3-arg silence — the rival rides upright, never loaded.
  Sim stays silent: RUN_V, hashState, packIn/packOut, the witness/searched
  pins and every stored bank are untouched by construction.
- **Harness** — grindcheck 900→907 (+7 slice-#5037 laws: teeth with the
  measured constants, the measured clock (half mid-flick, cap × turns, catch
  spends, never arms where the economy stays silent), the sin(π·√p) profile
  (null ends, exact quarter peak, monotone both ways, amplitude cap), pose
  spend on the pinned axis with byte-equal spent channel, driven on the
  board (trace through the quarter-peak, one-spent-stays-spent, airNollie
  parity, bank pays), determinism, and the wire/source pins). Mutants
  `nosedead` (never arms), `nosesign` (nose lifts), `nosehold` (catch never
  spends), `nosefolddead` (rider never compresses) all die red. The
  slice-115/118/#4989 poseSkater signature pins re-grounded for the 10th
  arg. Browser `grindflipdrive` 14→15 real keys: the wire climbs off zero
  mid-flick (peak 0.992 of progress) and is dead-zero again once the run
  rolls on; zero page errors; the mid-pop art-rung capture reads honest.
- **#5037's other two items.** (2) The +20 price: driven playtest, seed 7,
  the identical line both ways (same trajectory, same tick 259) — flats bank
  284, nollies bank 324, exactly +20 per flick, zero physics difference;
  nollie-heavy lines earn +25%, and the deeper lever is already the
  unique-name mult (alternating Kickflip/Nollie Kickflip stands two deep
  where one name stands one). The number is Jon's feel gate — filed as
  #5070 with the data; default keep +20. (3) Bare-nollie naming: the
  issue's own default is taken — LEAVE AS-IS (slice 120's reasoning holds:
  ↓+A is stall grammar at lips, the ollie family pays nothing, and naming
  the flat pop would tax the pump line).

Still honest gaps: the dip rides the flick's progress, so a nollie that
bails mid-flip loses the pose with the trick (the tumble owns the body —
slice 118's honesty, unchanged); the rival never loads its nose (ghost
silence by doctrine); and the landing itself is byte-exact the flat ollie's
— "lands tighter" is sold by the level-at-catch profile, not by new landing
physics the sim never asked for.

## The spin gets its shout — SPIN! / SPIN 360! (#3941 slice 122)

THPS (PS1, 1999) prints the rotation word for every paid turn — bare at one,
numbered beyond — and the naming family (119 flicks, 120 nollie, 121 halfcab)
stopped short of it: the sim has paid `Spin`/`Spin 360`/`Spin 540`… since slice
3, but the callout only ever learned Halfcab. This is the last silent air
family; game code (cabinet) only, zero sim change.

- **The rule** (`index.jsx`, the SAME paid-callout site as #5007/slice 121):
  when the paid wire name is a spin-ladder word — `Spin`, or `Spin N` for whole
  turns past one — the callout shouts it verbatim, uppercased, bang. The
  pattern `/^Spin( \d+)?$/` IS spinName's vocabulary (sim.js composes both
  halves), so the shout can say nothing the ladder never pays; grindcheck
  EXTRACTS the pattern from source and feeds it the sim's own composer
  (half-turns 1–8 all accepted, every other `TRICK_PTS` name, the flip/halfcab
  stack, the manual family and adversarial shapes all rejected). A non-finite
  spin can't reach it either way: `abs(NaN) > 0` is false at both pay chokes,
  so legacy pose-rig bytes never pay a Spin word the regex would accept the
  shape of.
- **The single slot takes the flick word**: land() pays spin before flip
  (sim.js's own order), so when both commit one bank the events arrive
  spin-first and KICKFLIP! owns the callout at the pay — the spin still banks
  its own 40 and stands in the chain apart. Pinned in Node (event order on a
  driven spin+flip) and in the browser (the callout ends on KICKFLIP!, SPIN!
  never gets the slot).
- **The gates are untouched** (#5007/#5020 doctrine, re-pinned): the shout
  fires only from the paid `trick:` event, on live play AND the bot-led
  teaching attract, mid-air stays silent (read = commit), replay and banked
  re-rides stay silent, and the fire-site count is still exactly ONE.
  Words outside the air-naming family (Revert, Big/Mega Air, Manual) ride the
  msg toast and NEVER the shout — driven both ways.
- **Zero sim change**: RUN_V, hashState, packIn/packOut, the witness/searched
  pins and every stored bank are byte-exact by construction — the sim already
  spoke these words on the wire; only the cabinet learned them.
- **Harness**: grindcheck 907→913 (+6 slice-122 laws: the extracted vocabulary
  (accepts the whole ladder, rejects every other paid word + shapes), the
  cabinet discipline pin (same tail, same gate, ONE fire site), the ladder
  words driven on the wire (Spin:40 bare / Spin 360:80, no flip beside them),
  the spin-first event order on a shared bank, non-finite honesty,
  determinism). Named mutant `spinquiet` (the pattern → `false`) dies red on
  exactly the two cabinet laws; the 913-pass rest untouched. Browser
  `grindspinshout` 6/6 real keys: SPIN! at a spin-only bank (mid-air dark),
  SPIN 360! off slice 37's proven plant route (grown on the wire, landed
  clean), KICKFLIP! takes the slot against its spin (and BIG/MEGA AIR!/REVERT!
  never shout), the manual pays without a word, zero page errors.
  grindflipdrive 15/15 and grindcabdrive 6/6 untouched — the family words all
  still ring.
- **Honest gaps left**: ~~the attract bot never banks a Spin word, so its line
  never shouts one (slice 3's recorded zero: waypoint steer never commits a
  spin at the pop — the demo shows what it pays, and it pays flips; naming
  the lesson is #5019's open taste call)~~ **Closed by slice 126:** a ninth
  loop (v8, WP_SPIN) slams the quarterpipe nose, plants, holds the steer
  through the half-turn boundary and banks SPIN 360! — `grindattractspin`
  proves it on the live page with no keys at all (the #5019 taste call stays
  Jon's: the chip naming of the flick lesson is untouched by this slice);
  the numbered rung beyond 720 needs
  plant/transition air (a flat pop's hang can't complete it — slice 37's
  margin law, not a shout gap); and ~~Manual/Revert/Air tiers keep their
  msg-toast voices — unifying ALL naming onto one channel would retime the
  whole HUD and is a bigger polish than one shout~~ **Partly closed by slice
  127** — and the diagnosis here was wrong: Revert and the Big/Mega Air tiers
  do NOT pay mid-roll, they are paid inside `land()` itself, at the moment the
  callout already owns, so they joined the shout with no HUD retime at all
  (only the Manual family still pays at its exit, so it stays on the toast).

## The rail gets its name — BOARDSLIDE! / 50-50! / FEEBLE! (#3941 slice 123)

THPS (PS1, 1999) prints the name of every registered trick — rails included: catch
a rail and the page says *Boardslide*, hold the lip grab and it says *Feeble*. The
naming family (119 flicks, 120 nollie, 121 halfcab, 122 spins) stopped at the air;
the rail family is the last paid family whose words never reached the callout. The
sim has spoken them on the wire since slices 2/9/35 (`trick:50-50`/`trick:Boardslide`
at the latch — the angle ternary; `trick:Feeble`/`trick:Crooked` at the held-B
commit, travel-signed; `trick:Stall` at the coping pop) — the cabinet only ever said
them on the msg toast. Game code (cabinet) only, zero sim change.

- **The rule** (`index.jsx`, the SAME paid-callout site): a wire name matching the
  rail ladder — `/^(?:50-50|Boardslide|Feeble|Crooked|Stall)$/` — shouts verbatim,
  uppercase, bang. grindcheck extracts the pattern from the cabinet AND the five
  names from the sim's own rail sites (latch ternary, grab ternary, stall literal)
  and pins the sets equal — five names, no sixth — while every other paid word
  (spin ladder, flick/halfcab/nollie stack, grabs, manual family, tiers, Gap) and
  adversarial shapes (caps, plural, dash games) are rejected.
- **Single slot, rail word wins a shared latch**: tryLatch pays grab → spin → flip →
  grind, so the freshest verb (the board is sliding NOW) owns the shout — a
  kickflip into the rail ends on BOARDSLIDE!, KICKFLIP! never gets the slot, and the
  flick banks its own 80 beside the grind. Same last-event discipline slice 122
  pinned on concrete, applied to the rail, pinned in Node (event order) and in the
  browser (the sampler sees only BOARDSLIDE!).
- **The roof keeps its voice** (#3233): the roof line has its own callout moment, so
  a rail word paid WHILE RIDING the roof rail is suppressed — an ollie onto the roof
  coping pays trick:50-50 on the wire yet the page reads ROOF GRIND!, never a trick
  word. This is why the rail family can join the shout without HUD retiming while
  Manual/Revert/tiers stay on msg: rail words arrive AT the paid-callout moment
  (latch/exit), exactly like land's, so the existing single-slot law settles every
  collision; the msg families pay mid-roll, mid-line, and unifying them remains the
  bigger polish slice 122 named.
- **Zero sim change**: RUN_V, hashState, packIn/packOut, the witness/searched pins
  and every stored bank are byte-exact by construction — the sim already spoke these
  words; only the cabinet learned them.
- **Harness**: grindcheck 913→918 (+5 slice-123 laws: both-sides-extracted
  vocabulary equality + rejections, cabinet discipline incl. the roof guard and the
  ONE fire-site count, the five words driven on the wire (50-50 parallel, Boardslide
  cross-line, Feeble forward, Crooked fakie, Stall pop), the grab→spin→flip→grind
  slot order on a shared latch, determinism). Slice-122's tail-discipline law was
  amended per the 120→121 precedent: the whitelist tail grew, and slice 123's own
  laws pin the new tail. Named mutant `railquiet` (pattern → `false`) dies red on
  exactly the two cabinet laws. Browser `grindrailshout` 7/7 real keys: BOARDSLIDE!
  at the cross-line latch (mid-air dark — read = commit), 50-50! parallel, FEEBLE!
  on the held-B release, BOARDSLIDE! owning the slot against its flick (KICKFLIP!
  never seen; the bank gains both), ROOF GRIND! untouched by the roof's own 50-50
  word, zero page errors. The shout burns 1.1 s and a rail ride outlasts it — the
  drive SAMPLES the callout through each leg instead of waiting on it after.
- **Honest gaps left**: ~~Crooked and Stall get their Node laws but no browser leg
  (Crooked needs the fakie coping line, Stall a crouch+A at the lip — both proven on
  the wire in grindcheck, unproven on the page)~~ **Closed by slice 125:**
  `grindcrookstall` rides both with real keys — CROOKED! from a fakie held-B on the
  pipe coping, STALL! from the lip lock and pop, plus the no-lip plain-ollie twin. ~~and the attract bot still pays no
  rail words at all — its loops ride flats and shout their flips (KICKFLIP!/DOUBLE
  KICKFLIP!), and an ~80 s drive watch counted ZERO grind ticks, so the teaching
  attract shows what the bot actually pays and it does not yet ride rails
  (slice 122's waypoint-steer gap, unchanged and re-confirmed the honest way)~~
  **Closed by slice 124:** the fresh plaza opens its loop rotation on RAIL, so the
  first minute of an untouched visit rides the rail and shouts BOARDSLIDE!/FEEBLE!
  (`grindattractrail` proves it with no keys at all).

## The plaza opens on a rail (#3941 slice 124): the demo leads with the money shot

THPS (PS1, 1999) attract modes open on the genre's money shot — the board snapping
onto a rail and its name printing — within seconds, every loop. Slice 123 gave the
rails their voices, yet #5112's honesty note recorded the fresh plaza counting ZERO
grind ticks in ~80 s: the RAIL loop sat at loop 5 of the eight-loop rotation, ~8
minutes behind a visitor. The fix is one decision at the rotation's ORIGIN —
`style0` defaults to 4 (RAIL) instead of 0. WP_RAIL is the classic line PLUS the
catch: legs 0–6 are WP's own waypoints (drop-in speed, trench gap, K off the lip,
letter A, the pipe run), then the seed-invariant latch (#4080 slice 15 — g0 1048,
135 grind ticks across seeds 3/5/7/11/42), the feeble hold, letter E, the win. So
the visitor keeps every beat the classic demo ever showed and gains a paid, SHOUTED
rail — BOARDSLIDE! at the latch, FEEBLE! on the release — inside the first minute.
CLASSIC still rides every cycle (loop 5 now); the #3233 rotation arithmetic is
byte-identical (its law and `variety` mutant hold); `?style=n` still origins the
ladder, so every existing drive is untouched; v0–v7 lines: zero change — the
witness score rides on byte-exact (19530, pinned by slice 124's honesty twin).

A re-origin split one old identity: `attractV + 1` used to equal the visitor's loop
number only because the origin was v0. The corner chip now counts LOOPS with its own
counter (`attractLoop`, 1→8, reset with the plaza), and `STYLE_NAMES[attractV]`
names the rider — loop 1 reads `LOOP 1/8 · RAIL`, not `LOOP 5/8`.

Harness: `npm run grindcheck` +3 laws (cabinet origin extracted from source +
byte-identical rotation + loop-counter wiring + full-cycle visit; the cabinet-picked
origin driven seed-invariantly — grind ≥ 120 t, latch word 50-50/Boardslide, Feeble
commit, both words passing the cabinet's OWN extracted shout regex, word closes, win,
zero bails; CLASSIC honesty twin: v0 rides grind-free at the pinned witness score).
Named mutant `railfirst` (origin → 0) dies red on exactly the two slice-124 cabinet
laws; the honesty twin stays green under it. Browser `grindattractrail` 4/4 with NO
keys pressed at all: fresh plaza chip `LOOP 1/8 · RAIL`, grind ticks observed,
BOARDSLIDE! and FEEBLE! sampled through the ride, next loop rides SPOT (rotation
turns), zero page errors.

## The last two rail words speak live — CROOKED! / STALL! (#3941 slice 125)

Slice 123 gave the cabinet its five rail words, but two of them had only ever been
heard through Node: Crooked and Stall drove the sim in grindcheck while the page
kept them silent. This slice adds the browser leg — no sim, cabinet or wire change
(RUN_V/hashState/witness untouched; grindcheck stays at 921) — and in riding them
it earned two timing laws worth writing down:

- **A fresh grind's cooldown outruns a lean settle.** `grindCd` (0.4 s) is not on
  the state wire, and the honest settle chain (callout dark → grind gone → wheels
  down) can finish while it still bleeds: the Node twin of the full sequence
  measures grindCd ≈ −0.02 s at press — a coin flip against frame timing. A drive
  that presses crouch+A right after the pose loses the stall branch and gets the
  ollie instead. Hold the crouch and let the cooldown decay mid-approach.
- **Downhill crawl overshoots the lip; climb into it.** A 0.5 s no-input crawl
  from the deck side accelerates down the transition (measured 4.5 m/s) and arrives
  at d 1.15 — past the lip's 0.9 m reach. Approaching from INSIDE the pipe
  (x −25.5, heading +x, speed 1.2) the grade brakes, the whole hold sits within
  reach, and the lock lands mid-transition at d ≈ 0.3 — the same lock grindcheck's
  pose takes at d 0.4.

Browser `grindcrookstall` (npm alias, needs `npm run dev`) 5/5 real keys, twice
running: fakie latch on pipe-near takes the held-B wire as `Crooked` (travel sign
decides, slice-91 law) and the release past the commit floor shouts CROOKED! with
FEEBLE! never seen; crouch+A at the lip locks (`stall:true` on the wire), the pop
past the 0.30 s floor pays with the chain alive and shouts STALL!; the same
crouch+A on open plaza stays a plain ollie — stall never locks, STALL! never
speaks (#3289's no-dead-combo guard proven on the page); zero page errors.
Mutants die clean: inverting the travel-signed grab name (`'Crooked' → 'Feeble'`)
reddens exactly the crooked leg (the hijacked word trips feebleQuiet too);
dropping `Stall` from the shout pattern reddens exactly the stall leg with
lock/pop still true.

---

## The demo spins — SPIN 360! on the attract (#3941 slice 126)

**What the player sees.** The ride gains a ninth trick loop, **SPIN**, and it
is the one the whole hint has been asking for: the skater charges the
quarterpipe, **plants off its nose** (WALL PLANT — the air style the park's
board rules already score), **holds the carve through a full 360 while
airborne** — `SPIN 360!` shouts over the ride and the SPIN chip lights — and
rips clean out of the transition into loop three. The attract now *demonstrates*
the verb slice 37's hint teaches: press ollie, **hold direction** mid-air to
extend 180→360. Slice 122's honest gap ("the demos still ollie and rail; no
air style plays on the attract") is closed: the loop covers all three —
grinds, banks, and airborne style.

**Why SPIN (and why 360).** Slice 3's recorded zero: the only airborne style
nobody lands is spin. Slice 37 shipped the hold-to-spin mechanic and the hint;
slice 122 gave air style a shout; nothing ever *showed* it. Hold-to-spin is
the game's core verb — first trick a kid reaches for, the one the HUD hints
about — and 360 is honest: the hold ask is live for exactly the second half
turn, so a demo that releases before the boundary two can't fake it.

**Where the plant lives — the quarterpipe nose.** WALL PLANT wants an
along-heading climb ≥0.70, and the park's only reachable walls are the end
walls inside the QP band. The probe (`/tmp/forge/spinprobe3.mjs`, 6 seeds ×
7 z-values) picked **z=13** on the east wall: 2.1 m up, the wall faces
west-southwest at 1.52 m of grade, and the skater leaves on a 3 m/165° line
straight down the pipe floor — 5 m of runway before the lip launches them
into loop 3. The other candidates die on the mechanics: the trench walls sit
5.5 m of air away (no reachable plant spot, the sim's 0.7 law is strict on
purpose), the QP nose at z=11 is 0.5 m (the call-out reads off the wall), and
the trench-gap air is a *drop-away* launch (a spin there reads wrong).

**Engine notes — `v:8` (WP_SPIN, 26 nodes).**
- Plant: `wpT = 24` fires steer+ollie **at** t=562 (the probe's take-off:
  6.2 m/s at 1.52 m of grade — every seed plants ≤13 ticks out). Approaches
  from the pipe floor: the previous escape is the ride-out, `wpT = 24`.
- Hold: release steer at `pT = 56` — the contact fires ≈428–435, the hold ask
  dies at rot 180 ≈t450, boundary two (the 360→540 ask) opens ≈t464, so the
  plan goes straight at the 360 landing on **every** seed.
- Landing: QP transition carries the board (kicker rule), the ride-out drives
  z≈18 at ~10 m/s; `escape = loop` (the first pipe-exit with `style2 === 0`
  advances — loop 2's WP_RAIL plan gates on `style2 === 0 || style2 === 2`,
  so no re-plant, no stall).
- Escape rule: `style2 === 2 → wpT = 14` (a bail rolls out, next loop's
  plant tries again — same habit as loops 5–7).
- Wiring: `STYLE_N = 8 → 9` (`SPIN` joins the chip bar), the seq law's v8
  clause, and the slice-124 cycle law now says `/9`. Loop 1 v0 is bit-exact
  at its witness (19530 @ t1035).

**Harness notes:** new alias `grindattractspin` (v8 browser leg, 4/4 green:
LOOP 1/9 · SPIN chip, real `SPIN 360!`, zero errors, loop 2 follows with
CHIP=CLASSIC); grindcheck **921 → 925** (four slice-126 laws; four old laws
stretched 8→9 honestly — the WP_RAIL selector regex, the cabinet-wiring
plate, the slice-124 cycle, the slice-78 plate). Mutants `attractspinoff`
(no plant — the loop never reaches WP_SPIN), `attractspinhold` (steer held
through boundary two — SPIN 540! is not the taught ask) and `attractslamoff`
(no escape — the ride sits on the coping) each die on exactly one law.
See **WP_SPIN** and `loopPlan`'s `v===8` branch in `planner.js`.

---

## The landing family speaks — REVERT! / BIG AIR! / MEGA AIR! (#3941 slice 127)

**What the player sees.** Touchdown now says its name. Land back on a transition
with a trick under you and the callout prints **REVERT!**; ride a launch big enough
and it prints **BIG AIR!** or **MEGA AIR!**. Where two land at once the bigger trick
keeps the slot: the SPIN loop's nose slam pays Spin 360 + Mega Air + WallPlant +
Revert in a single tick and the page says **SPIN 360!** alone, with the tier and the
glue riding the toast behind it.

**The correction this slice paid for.** Slice 122 left the honest note "Manual/Revert/Air
tiers keep their msg-toast voices — unifying ALL naming onto one channel would retime the
whole HUD". That was wrong about two of the three. `land()` pays in one tick, in this
order: grab → spin → flip → Gap → tier → plant → Revert. The tiers and the glue are
therefore paid AT the moment the callout already owns, which is exactly the test slice
123 used to let the rail family in — no HUD retime, no new channel, no priority
arithmetic: the sim's payment order IS the priority, so the new words simply never
overwrite a word lit the same tick. The Manual family really does pay at its exit
mid-roll (`manual` closes on the ground, not at a landing), so it stays on the toast,
and so do the two names THPS never prints as tricks: Gap (a bonus, not a trick) and
WallPlant (slice 35's own invention, paid beside the spin that earned it).

**Engine notes.** ONE fire site still (`flickCalloutT = 1.1` occurs once in
`index.jsx`); the landing family rides the SAME whitelist tail, immediately after the
slice-123 rail pattern, inside the paid `trick:` gate (live play + bot-led attract
only). A `landWord` const names the three words and the fire condition is
`!onRoof && !(landWord && flickCalloutT > 0)` — so the roof keeps its voice (slice
123's #3233 guard) and the first-paid rule needs no bookkeeping beyond the burn timer
that already existed. Zero sim change: `RUN_V`, `hashState`, `packIn`/`packOut`, the
witness and searched pins and every stored bank are byte-exact by construction — the
sim has spoken `trick:Revert` since slice 2 and `trick:<tier>` since slice 1.

**Harness notes.** `grindcheck` **925 → 930** (five slice-127 laws: the tail's own name
list vs the sim's `/ Air$` TRICK_PTS keys and the paid-Revert literal, with Gap /
WallPlant / Manual / every other family rejected; discipline — same tail position, same
gate, roof guard intact, fire-site count STILL one, no-overwrite guard present; the
payment order read straight out of `sim.js` as seven increasing offsets; the two words
driven seed-invariantly on 3/5/7/11/42; determinism + the pinned v0 witness).
Old laws amended honestly, per the 120→121 / 122→123 precedent: slice 123's tail and
roof-guard regexes now see the grown tail. Mutants `landwordquiet` (three names deleted
from the tail — dies on exactly the two cabinet laws, the sim-side laws stand) and
`firstpays127` (no-overwrite guard dropped — dies on exactly the discipline law).
New browser leg `npm run grindrevertshout` drives both shapes with **no keys at all**:
the classic line's glue landing (Melon + Revert, t=742, the only vocabulary word the
tick pays) shouts REVERT! and never MELON!; the SPIN loop's slam says SPIN 360! with
MEGA AIR! never on the callout, then REVERT! after the spin word burns out.
`grindspinshout` still 6/6 with its shared-bank law sharpened (the stacked tier/revert
ride the toast because the slot is hot) and `grindrailshout` 7/7, `grindcrookstall`
5/5 unchanged.

**Honest gaps left.** The tier words have Node laws and a live suppression witness but no
browser leg that lands a tier UNaccompanied (the classic line's biggest airs always pay
beside a trick word, so what the demo really prints is the trick, not the tier); the
Manual family stays on the toast until its exit pays at a callout moment; Gap and
WallPlant stay quiet by design, and the naming channels are now: air + rail + landing on
the big callout, manual/gap/plant on the toast.

## The tier stands alone — MEGA AIR! unaccompanied (#3941 slice 128)

**What the player sees.** A tenth attract rider slams the same end-wall the SPIN
loop slams — but asks for nothing. No steer at takeoff, no hold through the air,
and the landing shouts **MEGA AIR!** alone: the tier word, unaccompanied, exactly
as THPS (PS1, 1999) prints it when you land a monster. The loop then REVERT!s at
the far-coping Melon landing, so the ride speaks both of the original's signature
callouts, tier first. The corner chip says `LOOP 1/10 · MEGA`; every tenth idle
loop visits it (?style=9 origins it directly).

**Why nobody shouted it before.** Slice 127 put Revert / Big Air / Mega Air on the
cabinet tail with the first-paid rule (land()'s payment order IS the priority),
and the honest note stayed: no bot line lands a tier UNACCOMPANIED. The v8 slam IS
a mega line (rise pays Mega Air 830 at the plant landing, t=511) — it just asks
for a spin on the way in, and Spin 360 outranks the tier. The fix is not a naming
change but a LINE: v9 rides WP_SPIN byte-for-byte and presses the same slam at the
same gate with NO steer asked. rot stays 0, no spin word exists to compete, and the
landing tick pays Gap → Mega Air → WallPlant — Gap and WallPlant are off the
whitelist by design (slice 127), so the TIER is the tick's first vocabulary word.

**Engine notes.** Zero sim change — RUN_V, hashState, packIn/packOut, the witness,
the searched pins and every stored bank byte-exact; v0 still rides 19530@t1035 and
v8 keeps its 26895/SPIN 360 cadence. The planner grows three ways, all additive:
the WP selector and the SPIN pipe-exit advance answer `v === 8 || v === 9`; the
far-coping pop arm (`i === 7 && x <= -41.5`) answers both slam loops so v9's loop
closes with the Melon+Revert landing at t=776, behind the tier-word burn; and a new
v9 block presses A at v8's own plant gate (slope ≥ 0.70, speed ≥ 4.5-line, same
abandon doctrine) and zeroes steer at the press and through the air — its pT window
(90 ticks, longer than the ~84-tick plant air) exists only to mute waypoint steer
over the jump, never to ask for rotation. cool=90 at the press keeps the manual out
of the landing (slice-119 doctrine). The cabinet's fire site is STILL one.

**Harness notes.** `grindcheck` **930 → 934** (four slice-128 laws: plate/selector
structure; discipline — the v9 block text carries no `pad.right = true` anywhere and
the fire-site count holds at one; the driven law — seeds 3/5/7/11/42 plant with
rot ≡ 0, no Spin word ever paid, the landing tick's ONLY whitelisted word (rebuilt
from the cabinet's own clauses) is Mega Air, shouts MEGA AIR!@<560 then REVERT!
after the burn, no bail, win; honesty twins — v0 19530@t1035, v8 spin-first 26895,
v9 determinism by final hash). Old laws amended honestly, per the 120→121 /
123→127 precedent: the slice 15 cabinet-wiring law, the slice 78 name-plate law,
the slice 124 origin/cycle law and the slice 126 rider+selector laws all now read
the grown plate (STYLE_N 10, `'SPIN', 'MEGA']`, `v === 8 || v === 9`). Mutants
`megaloopoff` (plant gate pushed out of reach — no plant, no tier) and `megosteal`
(the takeoff steer restored — Spin 360 outranks the tier again) each die EXACTLY
the driven law; every other law stands green, both leave the sim untouched.
New browser leg `npm run grindmegashout` (0 keys): `?seed=7&style=9` origins the
rotation on MEGA, the chip reads `LOOP 1/10 · MEGA`, and the callout sequence is
exactly `MEGA AIR! | REVERT!` — SPIN 360! never appears, and MELON!/GAP! stay
toast. grindrevertshout/grindspinshout/grindrailshout/grindcrookstall unchanged;
grindattractspin/grindattractrail amend to the /10 chip.

**Honest gaps left.** The middle tier stays unproven live: **Big Air** (rise
1.30–1.90) has no line that pays it at all — the slam overshoots to Mega and the
classic airs never reach 1.30, so the BIG AIR! shout rule exists but the page has
never printed it; an intermediate-amplitude line (a softer pump into the same wall)
would close it, and is the natural slice 129. MEGA AIR! solo now has a driven law
and a live witness; whether a human line reaches it is another matter — the plant
is park doctrine (slice 35), not a THPS reward. The Manual family stays on the
toast until its exit pays at a callout moment; Gap and WallPlant stay quiet by
design.

## The middle tier lands — BIG AIR! unaccompanied, on the attract (#3941 slice 129)

**The tier family's middle word now rides the plaza by itself.** Slice 127 built
the shout, slice 128 proved the ceiling (MEGA solo) and Big Air — rise 1.30–1.90
— had been paid before (the #3941 searched line's secret-bowl pop banks one,
slice 48) but **never on the attract**: no rider on the plate reached the band,
so no visitor ever heard it. This slice closes that: the plate grows an
eleventh style, `BIG` (v10), whose gap pop lands **on the band** at rise 1.30
and rides the tier **unaccompanied**, the rest of the ride v0's drain (rail,
grind, revert, no spin). #7850 restored the ride after the momentum slice
(#7800) re-timed it: the one-tick-early press this slice first shipped was
retired — the classic gate-10 press is the shipped tick, and v0's own gap pop
now rides 1.31 inside the band too.

**Why a wall line is the wrong tool (the measurement that shaped the slice).**
The slice-128 note suggested "a softer pump into the same wall", and the first
probe did the arithmetic against the plant law and it does not close:
- a plant's launch pop is `vy = clamp(4.6 + climb·0.9, 4.6, 9.0)` **plus** the
  slam bonus `+5.0·clamp(slamT/26, 0, 1)` when the approach was a slam — and
  every wall-ride crosses the slam speed gate first (min plant-climb ~2.1 ⇒
  rise ≥ 2.5 m even unslammed: past the band into Mega territory, never in
  it);
- the only brake is the back-foot slash, and it bleeds ~0.02 m/s per tick — a
  200-tick slash would be required mid-air; there is no room between coping and
  wall;
- an ollie off the rising face clips: two ticks before the lip (z≈2.76) the
  face eats the launch (rise collapses 1.28 → 0.19). So the middle tier is out
  of the wall family's reach *by the laws on the books* — honest, and it moved
  the search to the one pop whose height is a dial: the gap ollie.

**The lip quantisation (the real finding).** The rise here is what the game
SAMPLES, not the arc's true top: land() pays `airTop − launchY`, both measured
at tick passes, so the apex can be missed by up to half a tick of climb
(`vy·dt/2`). The gap lip is a stair of sampled values, and the momentum slice
(#7800) carried the classic line past the miss: **v0's gap pop now rides 1.31,
INSIDE the band** — the flagship line pays the tier it once fell one
quantization step short of. That is the honesty twist #7850 lives with: the
band floor is real AND the classic line now stands on it, so v10's signature is
no longer "centimetres v0 is denied" — it is the tier riding **solo** on the
straighter lane at the classic press.

**The v10 line (WP_AIR=0 aimed at the gap lane, the CLASSIC press).** v0's drain
with leg 0 moved: entry aim x 5.0 → **4.6** (a shallower line into the lane),
and the pop releases at the **classic `gseq ≥ 10`** — the shared pop law answers
10 for EVERY line (#7850 retired the one-tick-early special case
`bot.v === 10 ? 9 : 10`):
- the momentum feed **inverted the razor**: the one-tick-early press (gate 9)
  now reads **≤1.29 across the whole aim lane** — the paid plateau went EMPTY —
  while the SAME pop one tick late (gate 10) reads **1.30, inside the band**.
  The classic timing is the shipped press that pays;
- the straighter leg-0 aim carries ~**8.8 m/s** into the lip at the classic
  press (measured 8.79 at z≈3.12), and the sampled rise lands at **1.30** —
  the band floor, tier pays, shout fires;
- the aim sweep (x = 4.30–5.00, step 0.05) shows the picture honestly: **every
  aim pays (15/15)** — the six lane edges read 1.31, the plateau 1.30 — so the
  paid plateau is the lane itself and the 0.15 m reach margin the momentum
  slice killed is back; the press razor at the shipped aim is **TWO ticks
  wide**: deny the press one tick and the climb absorbs it (still 1.30), deny
  two and it reads 1.29, out of the band;
- everything else inherits v0: rot ≡ **0** (the press still lands inside WP's
  dead-band — v10 needs **no discipline block**; spin 0 is mechanic, not
  policy), the board latches the plaza rail, lip and far-coping toasts pay,
  Revert! lands. Win at **t=1052** (the momentum constants moved the close
  from the original 1024), score **20890** — the pop tick banks
  `Gap:500 + Big Air:150` — across seeds 3/5/7/11/42, all byte-identical.

**Honesty: the shout stays ONE word.** The band pays at the same landing tick
as Gap (silent) and the far-side grind (WP dead-band, no Spin word) — so the
callout speaks `BIG AIR!` alone, then Revert! behind the burn as every revert
does (measured `BIG AIR!` at 325, `REVERT!` at 766; the tier tick's only
whitelisted word is Big Air). The style is named **BIG**, not BIG AIR, so the
trick chip never competes with the tier for the board (`STYLE_NAMES` tail:
`MEGA`, `BIG`).

**Harness.** grindcheck's slice-129 rows are re-grounded to the RESTORED
signatures, all green:
- *plate-structure*: STYLE_N 11, the `BIG` tail with the slice-128 MEGA clause
  kept, WP_AIR at 4 entries aiming the drop-in at the gap lane (4.6) with legs
  1–9 WP verbatim, and the shared pop law answering **10 for EVERY line** (the
  v10 one-tick-early special case is gone — the classic press tick is the only
  press tick);
- *slice 129 driven*: across seeds 3/5/7/11/42 — finish@**1052**, BIG AIR at
  rise **1.30** (inside the band, below mega), tier word exactly `BIG AIR!`
  then `REVERT!`, rot ≡ 0, no Spin/Flip/Manual/Mega word ever banks, no bail,
  win, and the same hash all five seeds (determinism);
- *honesty twins*: v0 rides byte-exact at **20896@t1044** with its gap air
  INSIDE the band (**1.31** — momentum carried the classic line past the miss),
  v8 keeps its spin-owned slam (**Spin 360** the first word, **27176**), v9
  keeps its solo MEGA (**23275**) — plus the two mutants: `bigairlate` (deny
  the press from gseq 9 — a superset of the shipped tick, so the pop never
  fires at all: rise 0, the tape reads `NOT YET`) and `bigairob` (steer at the
  press tick — Spin 180 outranks the tier and the solo word dies). Both exit 0,
  exactly one red each. Browser legs unchanged: **grindbigshout**
  (`?seed=7&style=10` — chip `LOOP 1/11 · BIG`, callout BIG AIR! verbatim then
  Revert!, no Spin 360! / MEGA AIR! / boardslide words on the ride, zero page
  errors) and the /10→/11 plate amend of grindmegashout/grindattractspin/
  grindattractrail — all four green on the cabinet.

**Honest gaps left.** The Big Air lines all sit on the band **floor**, not in
its middle — every in-band rise on the board rides the same gap-lip pop law at
the floor or one step above it: v10 solo at **1.30**, v0's own gap pop at
**1.31** (the momentum slice carried the classic line past the quantization
miss), and the searched line's tape banking its Big Air chip at the same 1.31
while its bowl presses clear MEGA_RISE into Mega territory (#5164's mid-band
law measures the chip, not the span). The band's middle — everything between
1.31 and MEGA_RISE — stays unpaid by any rider. A mid-band twelfth rider is not
shipped on this slice: the span is owned by the board's existing airs, and any
new attract line enters the rollout competition and would re-ground the #3941
honesty pin family (the searched bank **36530/t2672** under #7800, the v0 twin
**20896/t1044**) — a rule change this slice does not make. What the restored
razor DOES answer is the thumb question on the measured lane: the band-paying
press window is **TWO ticks wide** — the shipped tick and one tick of late slip
the climb absorbs (still 1.30) — while one tick early is already cold (gate 9
reads ≤1.29 across the whole aim lane) and two ticks late reads 1.29, out of
the band. A thumb at the pad's own ~1-tick latency therefore holds the floor
when its slip lands late — exactly one tick of slack, and two is a fall. What
stays machine-line is the cabinet question: v10 exists only on the attract
(`?style=10` origins it; live runs start on Classic v0), so the 15/15 paid
plateau is the lane's property, and reaching it on the cabinet means driving
the attract ladder, not a live thumb press. The Manual family stays on the
toast; Gap and WallPlant stay quiet by design.

## The manual gets its shout — MANUAL! / MANUAL 720! at the bank (#3941 slice 130)

**What the player sees.** The glue verb finally speaks. Ride out a landing on the
board's tail and the chip ticks `MANUAL +pts` while the wheels hum (slice #3233's
honest tell); when you release, the board now also **shouts** — `MANUAL!` for the
plain bank, `MANUAL 180! … MANUAL 720!` for the ladder rungs (slice 38). The
attract shows it unprompted: the second rider (LOOP 2, the manual showcase) banks
its gap-landing manual at t=366 and the page says MANUAL! mid-roll — #5018's rule
that a bot line shouts what its own line pays.

**Why it was silent.** Slice 127 admitted the landing family (Revert/Big/Mega) to
the shout whitelist and pinned what stayed toast: the Gap bonus (not a trick name)
and "the Manual family (its exit pays mid-roll)". But mid-roll IS the manual's
bank: the exit pays through the SAME `trick:` wire every shout already reads, on
the tick the score moves — and THPS (PS1, 1999) lists Manual / Manual 180 … among
its named tricks, printing the name when it scores. The gate that keeps the
doctrine honest isn't the tick, it's the PAYMENT: read = commit means the fire
site is the paid event, never the press — a rail catch or a slam kills the manual
WITHOUT paying (`commitGrind`/bail null it silently), so an unfinished manual gets
no word. The sim pays manuals through exactly one `addTrick(s, manualSpinName…)`
choke (slice 38), so no manual word can exist outside a bank.

**The word is the chip's word.** `Manual` pays bare; the rungs pay wire names
`Manual180 … Manual720` — names deeply pinned by slice 38's laws, not renamed
here. The shout maps them onto the live chip's vocabulary (#3233): the rung line
`Manual720 → MANUAL 720!` adds the space the page already prints; `Manual` is
already `MANUAL!`. The digits ARE the paid half-turns (`manualHalfTurns`), so the
page can shout no rung the ladder never banked. Manual words are NOT landing
glue — they do not join the first-paid `landWord` guard; a manual bank owns its
own mid-roll moment, and the fire-site count stays exactly one.

**Engine notes.** Zero sim change: RUN_V 11, hashState, the witness (v0
19530@t1035), the searched pins and every stored bank byte-exact — the sim always
paid these words; the page just never said them. The cabinet's whitelist grows one
tail (`fname === 'Manual' || /^Manual\d{3}$/`) between the rail pattern and the
slice-127 landing clause, so the landing trio still extracts exactly its three
words. v0/v9/v10 drive zero manual words (cool=90 doctrine keeps the tier loops
clean), so every solo-word law from slices 127–129 stands untouched.

**Harness.** `grindcheck` 937 → **942** laws, all green: *structure* (tail
position, landing clause extract-unchanged, fire-site one, rung line verbatim);
*discipline* (paid-wire gate only, landWord set excludes manuals, single sim
choke); *driven* — seeds 3/5/7/11/42 the v2 line banks `Manual` ALONE at t=366,
wins 20250@t=1231, no bail, determinism; the slice-38 burn rows (shorty/tap/hold)
produce Manual/Manual180/Manual720 and the cabinet's own mapped texts are
`MANUAL!`, `MANUAL 180!`, `MANUAL 720!`; *honesty* — v0/v9/v10 byte-exact at
their pins with zero manual words, `!/slice 130/.test(sim)` (zero sim change),
RUN_V 11. Mutants `manshutup` (rung text loses the space — the page says
MANUAL180!, dead on the structure/mirror laws) and `manualmute` (the tail is cut
from the whitelist — the driven bank law goes blind and red). Old laws amended
honestly, per the 120→121 / 123→127 precedent: the slice-127 whitelist law now
names manual as joined-by-130 (its three-word landing extract unchanged), and the
slice-128/129 rebuild mirrors grew the same gated tail (gate fragment `fname ===
'Manual'` — edit the cabinet clause and both mirrors go blind together). Browser
leg `npm run grindmanualshout`: attract `?seed=7&style=2` hears MANUAL! with no
rung/tier/spin words on the ride, live play real-keys a tap-steered manual and
catches `MANUAL 180!` on the callout; zero page errors.

**Honest gaps left.** The attract never banks a RUNGED manual (v2 rolls plain —
the 720 voice is proven by keys in the leg and by the sim laws, but no loop
demos it; a steer-armed v-line is the natural follow). The shout fires at the
bank, not at the commit — THPS prints the name as the manual lands; here the chip
does that job (it renamed live since slice 38) and the shout punctuates the pay,
a deliberate two-voice split. Big Air's mid-band line and human reachability stay
with QA (#5164, lane:qa). Gap and WallPlant stay quiet by design.

## The ladder gets its rider — a RUNGED manual on the plate (#3941 slice 131)

**What the player sees.** The plate grows a twelfth style, `RUNG` (v11): the
manual showcase with its thumb ON the ladder. The rider pops the trench gap,
rolls the landing manual out long, and steers held into the tail — the board
spins ON its tail while the chip climbs `MANUAL → MANUAL 180 → … → MANUAL
720`; the release banks Manual720 and the cabinet shouts **MANUAL 720!** —
then the loop rides on and Revert!s at the far coping as every revert does.
The corner chip says `LOOP 1/12 · RUNG`; every twelfth idle loop visits it
(?style=11 origins it directly).

**Why no loop ever turned a rung.** Slice 130 gave the manual family its voice
and pinned the remaining gap in its own words: "the attract never banks a
RUNGED manual (v2 rolls plain — the 720 voice is proven by keys in the leg and
by the sim laws, but no loop demos it; a steer-armed v-line is the natural
follow)". Slice-33's doctrine had explicitly frozen v2 spin-free (an accidental
Manual180 reversed its heading past recovery), so the honest move was a NEW
style, not a v2 edit — the slice-124/126/128/129 pattern.

**The donut and its recovery (the measurement that shaped the slice).** The
sim's steer input does two jobs at once while a manual is live: it feeds the
ladder (400°/s) AND carves the travel heading (line 1207 runs regardless of
`s.manual`). Holding one direction through four half-turns (~2.2 s) therefore
draws a donut: travel radius ≈ v/ω ≈ 2.4 m, exit heading = start + ladder net
(720° ≡ 0) + carve drift (~70° measured). The waypoint steering recovers —
v11 rides WP verbatim (no new table; the selector chain never names v11) and
wins **t=1582**, ~550 ticks behind v2's drain: still far inside 2:00, no bail,
letters and the rail-free drain intact. A full circle is what makes this safe:
any rung that is NOT a whole multiple of 360 would leave the line pointing off
the park the way slice 33 found — the ceiling rung is also the recoverable one.

**Engine notes.** Zero sim change: RUN_V 11, v0/v9/v10 witnesses byte-exact
(19530@t1035 / 23040 / 20890@t1024, zero manual words), and v2 still banks its
plain Manual ALONE at t=366 winning 20250@t1231 — the manual gate
(`bot.v === 2 ? …`) growing to answer `v === 2 || v === 11` is the only shared
line this slice touches, and it is additive. The v11 block holds A from the
grace-window press (one edge, no ollie), holds ONE steer direction (armed well
inside the 0.6 s window; continuous through the boundary-crossings, per the
slice-38 hold law), and releases A when `stateOf().manualName` reads
`MANUAL 720` — the release fires at the ladder's OWN clamp, so the page shouts
no rung the ladder never turned (read = commit at the bank, slice-130's rule
pointed at the demo). One rung per loop (`bot.rungDone` single-shot — a demo,
not a sprinkler); the later, un-steered bank off the mound still pays its plain
Manual the way v2's does. The ask lives entirely in held thumb inputs — the
block never presses B and never writes a sim field.

**Harness.** `grindcheck` **942 → 946** laws, all green: *structure* (STYLE_N
12, `RUNG` last in the cabinet's OWN name table, selector untouched, fresh
plaza still opens on RAIL); *discipline* (the gate answers v2 OR v11 — nobody
else —, block v11-scoped, steers one direction, releases on the live chip name,
one-shot, never asks B, never touches a sim field, rides the default WP, and
slice-33's v2 hold-line line survives verbatim); *driven* — seeds 3/5/7/11/42
the twelfth loop banks Manual720 ALONE at t=461, shouts exactly MANUAL 720! |
MANUAL! | REVERT! (whitelist + chip-vocabulary rebuilt from the cabinet's own
clauses — slice-126 doctrine), no Spin/Tier/Flip word ever banks, no bail, win
20652@t1582, replay byte-identical; *honesty* — v0/v9/v10/v2 byte-exact at
their pins, zero sim bytes, WP_AIR still aims 4.6. Old laws amended honestly
per the 120→121/123→127 precedent (slice 15/78/124/126/128/129 plate laws now
read the grown plate). Mutants `rungmute` (thumb off the ladder — no ask, no
rung, the bank word dies on the driven law) and `rungearly` (released one rung
short — Manual540 instead of Manual720) each die with EXACTLY one red.
Browser legs: **`npm run grindrunghout`** (new, 4/4 — chip `LOOP 1/12 · RUNG`,
callouts MANUAL 720! then REVERT!, no spin/tier/boardslide word on the ride,
and the live rung identity observed climbing 180/360/540 mid-turn; the ceiling
rung stands one tick by the clamp-release, its witness being the bank word
itself); the /11→/12 chip amend of grindmegashout/grindbigshout/grindattractspin/
grindattractrail — all green. Side fix found on this slice: `grindbigshout`
polled `s.airborne`, a property the hook never exposed (`stateOf` says `air`) —
its early-stop never fired, and it passed only because nothing after BIG used to
shout inside its window; with RUNG following BIG the bleed became visible. The
read now says `air` and the leg isolates its own loop again.

**Honest gaps left.** ~~The RUNG donut costs the line ~550 ticks — safe at
t=1582, but a tighter rung-demo line (pop earlier, steer later) is a real
follow-up if anyone wants the rung inside the first 15 s of the loop.~~ (closed
by slice 134 — the donut opens toward the drain; the loop wins t=1275 and the
rung banks the same tick. See below.) A
shout-era coach chip for the runged manual (the `manspin` chip teaches the spin
ladder; the manual ladder has no voice of its own in the coach) remains the
natural pairing, unbuilt. Human reachability of the ceiling rung and Big Air's
mid-band stay with QA (#5164, lane:qa). Gap and WallPlant stay quiet by design.

## Teach the rung — the climb gets its coach chip (#3941 slice 132)

**What the player sees.** Ride a manual and steer into the ladder: the instant
a rung is rung — the chip has just renamed itself `MANUAL 360` — a thirteenth
lesson chip lights: **HELD STEER CLIMBS — MANUAL 720!** It stands exactly while
the held steer still buys the next half-turn, and vanishes the tick the board
reaches the ceiling the text names, with the callout `MANUAL 720!` following
when the bank pays. Do it once and the chip never returns.

**Why the family was half-taught.** Slice 39 named the ASK (`manspin`: steer
commits, the hold grows it, `360!` is the HUD's answer) and retired it on the
first paid extension. But from there on the rider was on their own: the chip
renamed live (slice 38), the bank shouted rungs (slice 130), the plate loop
demonstrated the whole climb (slice 131) — yet no lesson ever said the ladder
runs to 720. Slice 131's own words left this as the natural pairing; that gap
is what this chip closes.

**The gate is the law, narrowed.** `rung` mirrors `sim.js`'s extend law verbatim
(hold alive, |target| < 720) restricted to the CLIMB (|target| ≥ 360 — one rung
already banked-able): the arm and the first half-turn stay manspin's (seat
above, slice-39's window stays whole). Read = commit at both ends — the chip
opens only while the named ask moves the board, closes at the released steer,
the reversed steer and the ceiling alike (the browser leg watches it die AT the
cap while the board is still turning), and retires on the paid rung wire
`trick:Manual\d{3}:` — the plain Manual matches nothing (no rung, nothing
learned), and a bail pays nothing, so it leaves the beat armed for the next
climb. Live-only like plant/revert/manspin: the card still speaks its seven,
no attract loop promises the beat (teachOn's roster is byte-frozen; RUNG v11
demonstrates on the plate, not in the coach), and the cabinet closer mirrors the
gate down to the sim's own `MANUAL_SPIN_MAX` so chip and law can't disagree.

**Engine notes.** Zero sim change: RUN_V 11, v0 19530@t1035, v2's plain Manual
ALONE@t366 (win 20250@t1231), v11's Manual720 ALONE@t461 (win 20652@t1582) all
byte-exact; the coach is a cabinet eye on wires the shout already reads.

**Harness.** `grindcheck` **946 → 953** laws, all green: *structure* (thirteenth
seat last — join-last precedent; the gate sits between manspin's and flip's in
pickHint; the words 720/`MANUAL 720` are the chip's and the shout's own,
re-derived from `manualSpinName`); *discipline* (truth-table: 360/540 either
side answer rung while manspin is spent, the fresh ask still answers manspin,
target 180 / the arm alone / released / cap / junk / spent all silent); *honesty*
(card byte-frozen, pickDemo refuses it, store codec carries `rung` additively,
zero sim bytes); *driven* (seed 7 v11: the gate's wire shape stands >0 ticks
mid-ladder, the cap state occurs with the gate closed, the window closes BEFORE
the bank, and the retire key fires on Manual720 but not on the plain Manual the
mound banks later). Mutants `rungdeaf` (gate muted — the truth-table goes red),
`rungwire` (retire key cut — the cabinet law goes red) and `rungcap` (ceiling
raised past the sim's — the cap-silence arm goes red) each die with EXACTLY one
red. Old laws amended honestly per the join-last precedent (slice-12 coach roster,
slice-39 seat + earned-quiet fixture, slice-43 roster, slice-45 flip-pair seats).
Browser leg **`npm run grindrungcoach`** 3/3 — real keys climb to the ceiling:
chip up between the rungs with the live chip naming 360/540, chip dead AT the
720 target, `MANUAL 720!` shout at the bank, `rung:1` in the store, and a
second steered manual teaches nothing more. Adjacent legs grindmanualshout 4/4,
grindmanspin 6/6, grindflipcoach 5/5 (first pass flaked one arm, passed clean
on the single sanctioned rerun).

**Honest gaps left.** The chip names the CEILING (720) while it stands from 360
up — a rider who releases at 360 banks `MANUAL 360!` while the lesson named the
top; the live chip still prints the current rung, so the two-voice split (chip
= now, chip+shout = paid) absorbs this deliberately. ~~The lesson is live-only~~
(closed by slice 133 — see below). The tighter rung-demo line (slice 131's
~550-tick donut) stays open, and human reachability of the ceiling rung plus
Big Air's mid-band stay with QA (#5164, lane:qa).

## Teach from the plate — the RUNG loop teaches the rung (#3941 slice 133)

**What the player sees.** A first-time visitor who opens the page and touches
nothing now learns the climb where it is performed: every twelfth idle loop
(v11, `?style=11`) still turns the full ladder to `MANUAL 720!` — and while
the board climbs, the coach chip stands over the plate: **HELD STEER CLIMBS —
MANUAL 720!**, readable between the rungs, dead at the ceiling, retired once
the loop banks its rung.

**The pairing.** Slice 132 left the beat live-only with the honest gap named:
teaching from v11 re-opens LOOP_EXTRA and the tally machinery. It does, one
key at a time: `teachOn` gains `attractV === 11` at BOTH its sites (the chip
gate and the world-clock block — lit/floor/mercy must ride the same world
seconds as the taught loops), and `LOOP_EXTRA` grows `11: ['rung']` — join
last, and the honest promise is exact: v11 rides v2's drain plus the WP legs
(pump, pop, grab, push all real) AND the ladder itself, and `rung` is the one
verb only it can promise. The card stays seven words: DEMO_BASE/DEMO_BEATS/
DEMO_LABELS byte-frozen, `demoDone` still owes its seven — RUNG is a chip, not
a word (reachability is QA's, #5164).

**The pick law (the one load-bearing choice).** Slice 132's gate sits BELOW
manspin's (live, the fresh ask deserves its chip first — the truth-table holds
verbatim, `pickHint` untouched). But manspin is live-only: on the plate that
ask can never speak, and priority would starve the climb lesson forever.
`pickDemo` carries the answer: a loop whose honest extra contains `rung` stands
the climb as manspin's demonstration FOR THE PICK (`f.manspin = 1`), touching
no gate's law and no other loop (only v11's extra carries rung). Cabinet:
the paid rung wire now reads `markBeat('rung'); demoMark('rung')` — markBeat
self-gates attract, demoMark self-gates live, so the store and the visit mask
never cross; and the plate chip obeys a mirror closer written identical to the
live one, down to the sim's own `MANUAL_SPIN_MAX`.

**Engine notes.** Zero sim change: RUN_V 11; v0 19530@t1035, v2 Manual
ALONE@t366 (win 20250@t1231), v11 Manual720 ALONE@t461 (win 20652@t1582) all
byte-exact; planner untouched (and coach-blind by construction — slice 38's
doctrine, now a pinned law at a second site).

**Harness.** `grindcheck` **953 → 957** laws, all green: *structure* (roster
carries v11 exactly twice; key 11 joins last with one word; the pick law and
the two mirror closers spelled identically); *truth-table* (fresh climb 360/540
either side answers rung with NOTHING shown this visit; 180/cap/released/junk/
spent silent; v2's manual extra and an empty extra still refuse it; pump still
rides v11); *honesty* (shared paid-wire regex, seven-word card frozen, sim
and planner solitude, coach imports nothing); *driven* (seed 7 v11 mirrored
tick-for-tick: window opens mid-ladder, cap sees it dead, closes before the
bank, mask signs on the wire — and the second loop answers exactly what the
mask law says: re-arm while unreadable, quiet once read). Old pins amended
honestly: the slice-14/15/30 promise law grows its fifth verb; slice-132's
"no loop promises it" rewritten to "the card never speaks it" (its
pickDemo-refuses-at-v2 clause stands). Mutants `rungteach` (roster loses v11),
`rungmask` (the pick law cut) and `rungpend` (the demoMark cut) each die
EXACTLY one red; `rungwire` re-keyed to the braced pair and still dying,
`rungdeaf`/`rungcap`/`teachgate`/`teachrail`/`spintally`/`revertleak`
untouched in substance. Browser legs: **`npm run grindrungteach`** (new) 4/4
— keys untouched on `?seed=7&style=11`: LOOP 1/12 · RUNG, chip up mid-climb
naming 360/540, dead at 720, `MANUAL 720!` shouted, `demo.seen.rung` set,
store silent, manspin never speaks on the plate. Adjacent clean: grindrungcoach
3/3, grindrunghout 4/4, grindmanualshout 4/4, grindmanspin 6/6,
grindflipcoach 5/5 (one sanctioned rerun after a flaked arm).

**Honest gaps left.** The climb window (~54 ticks from 360 to the clamp) is a
hair under the chip's 1.03 s text floor, so the mask re-opens the lesson and a
visitor who never finished reading gets it again on the next RUNG loop (~8 min)
— that is the owed-beat doctrine working, but the rung IS demonstrated by the
loop even when the chip reads short; shortening the text or widening the climb
(steer the ask earlier) is a small taste call left open (asked — #5216). ~~The
tighter rung-demo line (slice 131's ~550-tick donut) stays open — a pop earlier
or steer later brings the rung inside the first 15 s~~ (closed by slice 134 —
the carve opens toward the drain instead of the north wall) — and human
reachability of the ceiling rung plus Big Air's mid-band stay with QA (#5164,
lane:qa).

## The donut opens toward the drain — a tighter rung line (#3941 slice 134)

**What the player sees.** Nothing new — and that is the point. The twelfth idle
loop (v11, `?style=11`) still pops the trench gap, rolls the landing manual long
and steers held into the ladder; the chip still climbs `MANUAL → … → MANUAL 720`
and the cabinet still shouts **MANUAL 720!** at the bank. What changed is where
the board goes *after*: it now flows off the plaza straight into the pipe instead
of stalling against the north quarterpipe and crawling back at walking pace. The
rung demo finishes ~5 s sooner and the loop wins t=1275 instead of t=1582.

**The measurement that named the fix.** Slice 131's honest gap said the donut
cost the line ~550 ticks and suggested "pop earlier, steer later". A tick trace
of the as-built line found the real thief: the RIGHT carve draws its ~1.2 m
circle INTO the north quarterpipe (exit heading = entry + ~70° of drift, the
wrong 70°). The board struck the wall at ≈(4, 13), came off it airborne and dead
(v=0.0 at (5.5, 4.6), t≈577), and the ~250-tick crawl back to cruise speed was
where the ticks actually hid — geometry was never the cost, the wall was. The
drain lies WEST-SOUTHWEST (WP leg 4, the pipe mouth at −25, 4): carve the
circle toward it and both problems go away at once — the exit heading drifts the
way leg 4 needs, and there is no wall to strike.

**The left ladder is the same rung.** The sim names half-turns by magnitude
(`manualSpinName(4)` pays `Manual720` either sign), so the left thumb asks the
identical word: `Manual720` banks ALONE at the SAME tick 461 across seeds
3/5/7/11/42, one direction held through the boundary crossings (slice-131's
thumb law, amended only in direction), released at the clamp (read = commit).
Slice-132's truth table had already ruled the negative climb legal (`−540`
answers `rung`) — the chip teaches the hold, not the compass bearing, and
slice-37's hint says `◀/▶` anyway. One consequence is honest: with no wall-strike
there is no mound landing, so v11 no longer banks the plain tail Manual — the
loop now banks exactly the rung it promises (`MANUAL 720!` then `REVERT!`),
and v2 keeps the plain `MANUAL!` showcase every twelfth loop.

**Engine notes.** Zero sim change: RUN_V 11; v0 19530@t1035, v2 Manual ALONE
@t366 winning 20250@t1231, v9 23040, v10 20890@t1024 all byte-exact — the only
line the slice touches is inside the v11 block. v11's own pins re-price honestly:
win 20652@t1582 → **20512@t1275** (the 140-point gap is the slow-crawl legs
collecting their letters at pedestrian speed).

**Harness.** `grindcheck` stays **957** laws, all green — this slice amended
laws instead of adding them: slice-131's driven law re-pinned to the tighter
line (bank tick unmoved, tighter win, two-shout sequence), its discipline law
name-able about the direction, slice-132's honesty pin and its driven
retire-key law (v11 now pays no plain Manual; the retire key's no-match on a
plain-Manual wire is proven synthetically, the way a bail paying nothing was).
Mutants: `rungmute` and `rungearly` re-keyed to the LEFT thumb (the RIGHT-pad
mute is toothless on a left line — that re-key is part of the law), and new
`rungwall` puts the thumb back on the right (the as-built wall carve): it dies
EXACTLY on the driven law, at t=1582. Full sweep 388/388 caught — including the
recal of `teach`, whose plant string (`', started: 1 })'`) left the file after a
post-slice-13 refactor and had been toothless on main; re-keyed to the current
pickDemo started-flag it dies again.

**Honest gaps left.** The chip-window taste call from slice 133 stands (climb
window ~54 ticks vs the chip's ~1.03 s text floor — shorten the text or widen
the climb; the loop demonstrates regardless). v11 no longer doubles as a plain-
Manual demo (v2 owns that word — one rung, one shout per loop is the tighter
promise). Human reachability of the ceiling rung and Big Air's mid-band stay
with QA (#5164, lane:qa). Gap and WallPlant stay quiet by design.

## The rung pays in speed — a momentum kick on the ladder exit (#3941 slice 135)

**The law.** A manual that completes at RUNG (n ≥ 2 half-turns — 360+) kicks the
board forward on the catch: `speed += min(RUNG_FLOW_CAP, BASE + STEP·(n−2))` with
BASE 1.2, STEP 0.5, CAP 2.2 m/s (CAP = BASE + 2·STEP — MANUAL_SPIN_MAX ends the
ladder at n=4, so the cap IS the top rung's word). Plain manuals pay nothing
extra; bails never reach the completion path, so a forfeited rung forfeits its
speed too. Zero new persistent state — RUN_V stays 11. Entry keeps its honest
0.96 tax. Measured on the flat plaza (seed 7, entry ≈6.0): hop-out at 180 exits
5.17 (the old stall, named), 360 exits 6.06 — above entry — and the exits climb
with the ladder: 540 → 6.29, 720 → 6.54. Hold beats hop, rung beats idle: the
#3406 anti-stall note spoken in speed, not points.

**Harness (new laws complete).** `grindcheck` +5 laws (slice-135 block): source
and site (one kick site, double clamp, constants exported, cap pinned to the
ladder ceiling, bail sites RUNG_FLOW-free); driven (every rung pays its formula to
±0.02 across seeds 3/7/42, plus the 5 s timeout completes and pays — completion-
keyed, not button-keyed); plain pays no speed; net-positive vs the tax (monotonic
exit ladder); honesty (v0/v2 byte-exact, v11 pays the same score for fewer ticks:
win t=1275 → **1137**, 138 ticks returned at zero score change). Four new
mutants — `rungfloweat`, `rungflowplain`, `rungflowuncap`, `rungflowtax` — each
caught. Slice-131's driven law and slice-132's honesty pin re-pinned to v11 at
t=1137 (bank tick 461 unmoved).

**The searched-pin re-ground — SHIPPED with this slice.** The rung kick is the
first momentum reward that rides a trick the SEARCHER rides (slice 40 offers it
ladder candidates), so the searched line re-ranked honestly: seed 7 wins
**32560/t2913** (was 33594/t2894), all five seeds {7,1,5,3,42} identical, zero
bails. The line now RIDES the ladder: the rung rides the manual's own commit at
t331 — extend fires at t380, Manual360:299 banks at t409 (its own 598 bank at
t444) — which lifts the Manual out of the opening chain (bank 3540/t394 →
2600/t367). The kicked exit carries the bowl pop past the apron shoulder (pay at
r² 1.69, landing flat — the transition meets nobody), so the third Revert is
gone: TWO reverts now (coping, quarterpipe). Commit ticks 262/331/605/866/1924/
2364 (still exactly six); roof gems +17 (t2616/t2694); drain leg mean 5.88 →
6.07, leg 222 → 206; letters S-K-A-T-E, E closes t2913. The bill in banks:
−940 chain +598 rung −864 lost rim Revert +84 big-bowl MEGA +88 QP close =
−1034 points for +19 ticks — the rung bought speed, and the search paid the
composition change for it. 28 laws re-grounded (numbers AND narrative, the
slice-53/54 amendment style; no condition loosened): among them the two
slice-40 price laws now tell the flipped story — the ladder out-bids the plain
feed at the gate 6781 to 5771 (margin +1009 over the +40 bar) and the ear rings
360! exactly once for the rung the sim banked (read = ride, both directions).
Gate: grindcheck 962 ALL GREEN, mutants 392/392 (rungfloweat/plain/uncap/tax
included), browser legs grindrunghout 4/4, grindrungcoach 3/3, grindrungteach
4/4, grindmanualshout 4/4, grindmanspin 6/6, lint mario/fps/ai rc 0, build
green (prod marker `GrindCity-DnRNer-Z.js`).

**Honest gaps left.** The kick magnitude is a FEEL call and Jon is the feel gate
(#5233 AWAITING; default = ship the measured 1.2/0.5/2.2, which this re-ground
assumed — a GENTLE answer re-grounds this whole pin family again). Whether the
searcher keeps riding the ladder at a smaller magnitude is an open, measurable
question, not a hope: at 0.45/0.2/0.85 the gate margin shrinks toward the +40
bar and the line may drop back to the plain feed. The v11 rung demo keeps its
word at any magnitude (bank tick 461, same score, earlier win).

## The rung kicks back — the ladder speaks its speed (#3941 slice 136, #5251)

**The law.** Slice 135 made the rung pay in speed; this slice makes the cabinet
say so, off ONE new byte: at the completion site the sim emits
`rungflow:<m/s>` — `applied` is the delta AFTER the MAXV clamp, so an
at-the-ceiling rung grants nothing and pays no bytes (honesty lives where the
physics is; the forfeit mirror holds — bails still clear the manual silently).
Every voice and tell reads that value, so the whole presentation scales with
whatever magnitude #5233 settles on: no re-cut when the feel gate answers.

**The player hears and sees.** (1) A short rising sweep on the catch — TOP
620→1180 Hz, length 0.13→0.22 s, gain 0.06→0.11, all keyed to kf = k/CAP:
the bigger rung spat you out, the bigger the whoosh. (2) The bank shout keeps
its exact name and gains a payoff tail: `MANUAL 720! +SPEED` — a SUFFIX that
only rides a lit MANUAL-family shout, never a word of its own; rails, airs and
every other family stay pure points. (3) The gold speed chip, idle in play
since replay was its only author, flashes `SPEED +1.70` for a second — the
m/s the clamp actually granted; self-clearing on expiry and on screen-exit,
replay keeps ownership. (4) A backward fan of speed-lines off the deck at the
pay tick, power 1.5→4.5 with kf (the grind-spark pool, one burst). Attract
v11 shouts the tail too — the demo shows what it pays (#5018); chip and
streak are play-gated so the lobby keeps its clean title zone.

**Harness.** `grindcheck` +4 laws (slice-136 block): source-and-site (one
emit, clamp-gated, bail-region clean, RUN_V stays 11, parametric voice with
proven monotonicity, suffix/HUD/lines wiring pinned, the sweep cap reads the
sim's own RUNG_FLOW_CAP); driven (seeds 3/7/42 pay BASE/BASE+STEP/CAP in the
wire beside the bank word; plain and half-rung manuals pay no wire); clamp
honesty (at MAXV: no gift, no wire); pinned honesty (v11 speaks EXACTLY once
per run, at bank t=461 with value 2.20, five seeds; v0/v2 never speak; all
pinned scores/ticks unmoved — 19530/1035, 20250/1231, 20512/1137). Four new
mutants — `rungflowsilent`, `rungflowlie`, `rungflowflat`, `rungflowtail` —
each caught exactly one law red. Slice-135's source law amended honestly (the
kick line grew the event arm; physics byte survives verbatim, its mutants
re-keyed to the block), slice-131's rungDrive mirror replays the tail. Browser
legs re-ground: grindrunghout 4/4 (attract tail + no bare +SPEED word),
grindrungteach 4/4, grindrungcoach 3/3 (LIVE play tail on a real-keys climb),
grindmanualshout 4/4 (plain banks stay MANUAL! / MANUAL 180! — no tail on a
rung that paid no speed). Gate: grindcheck ALL GREEN, mutants 396 on the
roster, lint mario/fps/ai clean, build green.

**Honest gaps left.** The chip flash is the only tell in the HUD column that
borrows the replay chip — if replay ever needs live speed during a ride, the
flash moves to its own element. The sweep is one gesture for all rungs
(parametric); distinct timbres per rung would be taste, not truth. #5251 item
4's sequencing concern is dissolved by the parametric design (item 4's
calibration stays with #5233); the tail rides whatever value the sim pays.

## The rail sings its speed — sparks and gravel scale with velocity (#3941 slice 137)

**The law.** In THPS/SSX — this flagship's bar — bombing a rail throws sparks
hard and clangs bright; a slow grind just tickles the coping. Grind City had the
opposite: every grind, crawl or bomb, painted and sounded identical. The spark
pool fired at a constant power and the latch was one fixed 1500 Hz clang. This
slice closes that fidelity gap, and it does so with **zero physics**: a grind
grants no speed in this game (the only exit kick is the manual rung, slice 135),
so the board's speed at the rail is pure committed state the cabinet may read.
`railJuice(speed)` maps speed → 0..1 (saturating at `RAIL_FAST` = 9 m/s, below
MAXV so the whole playable span varies). Honest by construction — the rung's
forfeit/spend law has no twin here because a rail never pays speed; this byte is a
gauge, not a gift.

**The wire.** At the grind latch the sim emits `railflow:<m/s>` — `s.speed` the
instant the rail bites, `toFixed(2)` — emitted BEFORE `grind:start` so the
cabinet caches its juice before the clang. One additive byte, one site, RUN_V
stays 11 (no new persistent state; replays still resume byte-identical).

**The player hears and sees.** (1) The latch clang brightens and thickens with
entry speed — tone `1200 + 600·jr`, gain `0.04 + 0.05·jr`, noise length
`0.08 + 0.06·jr`. (2) The pop off the end scales too (`700 + 500·jr`). (3) The
grind sparks throw with power `1.3 + 4·jr` off the board's LIVE speed (read =
commit), and above 0.55 juice a fast grind doubles the spray — so a bomb down a
mega-rail fans a long bright trail while a manual-speed tickle stays subdued.
Every mapping is monotonic and reads the sim's own number.

**Harness.** `grindcheck` +3 laws (slice-137 block): source-and-site (one
`railflow:` emit at the latch between the trick word and `grind:start`, carrying
`toFixed(2)` of the speed, no `s.speed` write in the latch — grants nothing;
`RAIL_FAST` exported below MAXV, `railJuice` clamped + monotonic); driven honesty
(the grinding attract loops — styles 4/5 — latch rails and every `railflow:` value
equals the board's live speed at the bite ±0.005, fires exactly once per grind,
never inflates, gifts no speed, and reaches real travel ≥ 3 m/s across five seeds
so the juice engages rather than pinning at the floor); cabinet side (sound caches
`railJuice` into the clang and pop, the spark pool scales `1.3 + 4·jr` off live
speed, the old constant-`2` spark is gone). Four new mutants — `railflowsilent`,
`railflowlie`, `railflowgift`, `railsparkflat` — each caught exactly one law red
(source-text plants, so the runtime sim module is untouched and the isolation is
exact). Live legs re-run against the cabinet green: grindattractrail 4/4 and
grindrailshout 7/7 (grinding ticks observed, rail words verbatim, zero page
errors), grindmanualshout 4/4 and grindrunghout 4/4 (the shared `sound()` chain
was edited — the adjacent manual/rung voices are undisturbed).

**Honest gaps left.** The latch, pop and sparks are one monotonic gesture keyed
on speed (parametric, like the rung voice); distinct timbres per rail, per rail
material, or a spark colour shift toward white at the top end would be taste, not
truth. The juice keys on speed only — grind length/duration does not further
brighten the spray (a held slow grind stays subdued by design, which reads as
honest). The rail's speed contribution to the SPOT sentence (#5233's feel gate) is
unrelated physics and untouched here.

## The ride looks its speed — the cruise lens and dolly read velocity (#3941 slice 138)

**The law.** Slice 137 made the RAIL sing with speed (sparks + clang scale at the
bite), but a flat bombing run looked exactly like a crawl: the camera was a fixed
pose no matter how fast the board rolled. THPS/SSX never let that happen — the
instant you get speed the whole frame opens up. This slice closes that gap, and it
does so with **zero physics**: a grind, a carve or a straight run grants no free m/s
here (the manual rung, slice 135, stays the only exit kick), so the board's live
speed is pure committed state the cabinet may reflect. `rideJuice(speed)` maps speed
→ 0..1, saturating at `RIDE_FAST` = 8.5 m/s (below `MAXV` 11.5, so the whole
playable span varies rather than pinning at the ceiling). Honest gauge, not a gift.

**The wire.** TWO tells, one gauge, both off the CRUISE cams (chase + attract): the
dolly in `camPose` backs off (`back += RIDE_BACK·rj`, 1.6 m at full juice) and the
look leads out (`lead += RIDE_LEAD·rj`, 0.8 m) so the skater keeps their size while
the plaza streams past; and the lens at the render widens (`fov += FOV_RIDE·rj`,
9° at full juice). The close trick cam (`action`) and the review cam (`replay`) keep
their fixed framing — this tell sells the *run*, not the grab. Zero new persistent
state: RUN_V stays 11, replays resume byte-identical, and sim.js never mentions any
of it.

**The player sees it.** Bomb the boulevard and the horizon recedes as the lens
breathes open (≈ +9° across the span); a manual-speed tickle stays framed tight. The
board's committed speed is the only input — read = commit.

**Harness.** `grindcamcheck` +6 laws (slice-138 block): the gauge is honest
(clamp/monotonic/saturates-below-MAXV/exports); the gauge is pure (rideJuice is a
one-line clamp off its argument, camrig reads no sim state, no `s.speed =`); the
cruise dolly drives (chase back rises strictly across 0..RIDE_FAST and saturates,
look leads out); the mode gate (action/replay framing identical crawling vs
bombing); the lens wires to the same gauge (index.jsx adds FOV_RIDE·rideJuice of
live speed, chase-only, imports rather than recomputes); honest by construction
(sim.js mentions none of it, RUN_V 11). Four new mutants — `ridejuiceflat`,
`ridebackflat`, `rideleadflat`, `ridebackaction` — each caught exactly one law red.

**The rail-push re-ground (#4343 L4).** The cruise back-off lifts the BOMBING cam
over the rail lip, so clean-ground rail pinches no longer happen at speed: two
existing non-vacuity witnesses lost their bite and `railpush` briefly survived. Both
re-keyed honestly to the CRAWL cruise (rideJuice ≈ 0 → the cam hugs the line where
the push-out lives): the witness-line rail-block law now bites over a crawl-cruise
probe (`railBlockCrawl`, through its own fresh rig), the ride sweep drives each rail
at a bomb AND a crawl, and a new law holds the crawl cruise CAM_RAIL_R off every
rail (railpush dies there, `deckedge @t95` 0.25 m). Nothing loosened — the L4 rail
walk is proven at the cruise speed where it actually matters. `grindcamcheck` 16/16
mutants caught.

**Browser.** `grindcamlens` (advisory, `DEV_PORT=5173 node scripts/grindcamlens.mjs`)
drives the real render: across a seeded run the chase lens widens with committed
speed (median 76.8° crawling → 81.0° bombing, positive slope ≈ 0.9 °/(m/s)), stays
inside its derived ceiling, action/replay carry no speed term, and the session is
clean of page errors.

**Honest gaps left.** The dolly, lead and lens are one monotonic gesture keyed on
speed (parametric, like the rung/rail voices); a distinct look per rail, a spark
colour shift toward white at the top end, or a subtle roll/motion-blur at the frame
edges would be taste, not truth. The tell keys on speed only — grind/manual duration
does not further open the frame. `grindcamlens` proves the relationship live but not
the exact per-frame value (pinch + camCut overlay the speed term, so it reads a
trend across the ride); grindcamcheck pins the exact value in the source and math.

## The tape remembers the tier — #5164 QA pass on slice 129 (slot b, 2026-12-07)

**What the polish issue asked, item by item, with measurements.**

1. **Mid-band Big Air (1.31–1.89) on the attract — out of reach at the lip,
   proven bounded, and live elsewhere on the board.** A fresh probe session
   re-swept the WP_AIR family: press gates {7,8,9,10} × aim 4.30–5.00 ×
   steer-kill windows. Every forward flight off the kicker lip samples ≤ 1.30 —
   the stair is the same sampled ladder slice 129 measured (0.19 face-eaten /
   1.29 / 1.30 rungs), and the paid plateau is exactly x∈[4.55, 4.70]. The only
   ≥1.31 rises the lip yields ride REVERSED trajectories: at gate 7 the still-homed
   steer commits Spin 180, the board lands fakie (switch) at 1.31, and the drain
   breaks (it cruels off-course and into the trench, never finishing). Owning the
   band would mean a fakie route table + manual suppression — a new line, not a
   polish pass, and it would re-ground the slice-129 honesty pins. NOT shipped —
   and that is now a LAW, not a vibe: grindcheck's ladder law sweeps the aims and
   dies if any forward lip line ever samples > 1.30 without a rule change. The
   mid-band IS live on the board where it already lives: the SEARCHED line's
   bowl-press pays Big Air at rise 1.67 (seed 7, t≈2412) — a new fold law in
   grindcheck proves the span banks, names its tier, and reaches the recap.
2. **Human reachability — answered: thumb cannot hold the v10 line.** Measured:
   aim plateau 0.15 m (4.55–4.70, five seeds), press razor exactly ONE tick
   (denied at gseq 9, allowed at 10 → 1.29, one cent under the floor; one tick
   earlier either dies on the face at 0.19 or flips to the reversed line). At the
   pad's ~1 tick press latency, no reliable thumb timing holds tier pay at the
   lip — the BIG loop is an attract-only showcase by construction, and the law
   says so with the numbers. Players who want the tier pay it like the searched
   line does: pump + plant (a player verb) into the bowl press.
3. **Recap word witness — shipped.** grindcheck now folds the drained event
   stream through recap.js the way the shell drains it (lastAir at the bigair
   tick): the BIG loop's tape reads exactly `BIGGEST AIR BIG AIR · 1.3m` and the
   best-line chips carry `Big Air +150`; v0's stream reads `BIGGEST AIR — NOT
   YET` (no tier, no tape); the `bigairlate` mutant kills the recap word too —
   the card can never over-promise an air the sim didn't pay.
4. **Chip-vs-shout naming (BIG vs BIG AIR!) — left alone.** Intentional per the
   slice-129 design (the chip never competes with the tier for the board), and
   the chip-vs-shout law is untouched by this pass, so the one-line
   STYLE_NAMES change stays unmade (the issue's own *only if* clause).

## The long crouch — ↓ refuses the drag on the fast flats (#3941 slice 139)

**The law.** #3406's line runs on momentum. Slices 31 and 33 took the plaza's
parasitic drag down for everyone (ROLL and CARVE halved); the residue is what a
rider on a long flat still loses — about 0.2 m/s² at 9 m/s — and above `PUSH_CAP`
6.5 there was no verb left to answer it. That residue is now the rider's to refuse:
hold **↓** on a fast flat and the board commits low, and BOTH drag losses are
multiplied by one factor, `CROUCH_KEEP` 0.35. The posture costs what the posture
is: steering authority drops to `CROUCH_STEER` 0.55 (loaded trucks track wide),
and the push — the only other flat-ground verb — is forfeited, because legs that
hold a pose cannot also kick. `CROUCH_MIN` 5.5 sits inside the push band so that
fork is reachable, and the gate reuses the sim's own flat bound (the 0.18 literal
the pump and push gates spell), never mid-manual.

**Honest by construction.** There is no `s.speed +=` in the verb at all: it scales
losses, it never grants m/s, so it cannot outrun MAXV and there is no bank/forfeit
ledger to keep — unlike the manual rung (slice 135), which stays the game's only
exit kick. Two structural disjunctions fall out of the same gate and are pinned as
laws rather than hoped: a pump needs `slope > 0.18`, which forces `gm ≥ 0.18`, so
the pump and the crouch can never meet (measured bitwise-identical pump lines); and
`!s.manual` means the posture cannot join a manual — driving the v11 rung attract
with ↓ pressed on every manual tick ends score- and tick-identical. Below
`CROUCH_MIN` the key does literally nothing (bitwise), so a squat is not aero.

**Zero attract movement.** Neither `planner.js` nor the attract pads press ↓, so
every pinned line stands byte-exact: witness v0 19530/t1035 on five seeds, searched
v3 32560/t2913, v11's rung bank at t461 — the slice is proven attract-invisible by
driving, not by assertion (`planner.js` contains no `pad.down = true`).

**The player sees and hears it.** One eased cabinet value (`visCrouch`, the twin of
the sim gate) drives all three tells: the rig folds deeper with the chest over the
deck and both arms swept back (`art.crouchPose`, one pure function of that value —
monotonic by construction), a wind sweep whose length and gain ride the speed the
posture is holding (`crouchV` across the band `CROUCH_MIN`…11), and a steady trail
of speed-lines off the tail at power `1.2 + 2.8·crouchV`. Play-gated, so the lobby
keeps its clean title zone. Read = commit: the tells key on the same speed the
physics keeps.

**Harness.** `grindcheck` +8 laws (slice-139 block): source-and-site (one gate, one
factor wired to both loss lines, one authority term, honest-by-construction line
whitelist, sane constants, RUN_V 11); the honest gain measured on a verified-flat
24 m stretch (kept share == CROUCH_KEEP ±0.02, never a rise); the cost riding the
same gate (steer sweep == CROUCH_STEER ±0.005); the reachable push fork (climb with
B, no climb with B+↓, and B+↓ still climbs below the floor); no verb robbed (bitwise
pump identity + rung-attract identity); the floor as a floor (bitwise below
`CROUCH_MIN`); attract-invisible (the three pins above); and the cabinet wiring
(imports CROUCH_MIN, one gate twin, three tells, pose monotonicity). Six mutants —
`crouchgift`, `crouchsteer`, `crouchnofork`, `crouchfloor`, `crouchattract`,
`crouchblind` — each caught exactly one law red. Live leg `grindcrouch`
(`DEV_PORT=5173 node scripts/grindcrouch.mjs`, advisory, no npm alias by design —
same shape as `grindcamlens`) drives the real render on seed 7: channel asleep in
attract, charges to 1.00 under ↓ and back to 0.00 after, committed pairs bleed less
per second than bare pairs and never gain, and a held steer sweeps ~0.54× the bare
arc, zero page errors. Gate: grindcheck ALL GREEN, mutants 6/6, lint mario/fps/ai
rc 0, build green.

**Honest gaps left.** The posture is one gesture keyed on speed (parametric, like
the rail and ride tells): the wind is one sweep rather than a distinct timbre per
speed band, and the silhouette does not yet damp the body's wobble in a crosswind or
show a knee-bend per `crouchV` beyond the fold. The verb has no coach beat — the
seventh-word family is frozen at seven (adding an eighth re-cuts the card, tally and
seal strings), so it is taught by doing: the trail and wind appear the first time a
rider holds ↓ past 5.5 m/s. The tell's key `↓` is shared with the nollie stamp and
the coping stall; the domains are disjoint (both are press-edge actions, the crouch
is a held posture), but a player holding ↓ into a lip will hear the wind and then
stall — honest, slightly busy, and named here rather than hidden.

## Stomp the latch — the rail takes its toll, ↓ refuses most of it (#3941 slice 140)

**The law.** Since rails first paid (slice 3 era), the latch has skimmed 8% of
along-speed at the bite — the inline `0.92` on `vt` — genre-true blade friction:
you land on a rail on metal, not wheels. Slice 137 gauged the rail's speed but
never said the rail *charges* for it, and no grindcheck law had ever pinned the
literal: an unnamed, unproven tax, and the last toll in the plaza economy with no
answer (pump, push, revert and the long crouch are all verbs). Hold **↓** as the
rail catches the deck and the legs absorb the drop: the kept share rises from
`RAIL_TOLL` 0.92 to `STOMP_KEEP` 0.97. Refused, not waived — `STOMP_KEEP < 1`,
the trucks are still on the rail — and there is no `s.speed +=` in the verb: exit
speed can never exceed entry speed, and the manual rung (slice 135) stays the
game's only exit kick.

**The forks (all reachable, none decoration).** The absorb occupies the body, so
the stomp costs an existing payout and declines two domains: the latch grab
(slice 25) is FORFEITED (a body compressing onto the rail is not also presenting
a hand on the deck's lip — measured: a stomped Indy banks exactly 60 less), and
the nollie stamp (slice 120, ↓ held at the commit) claims the leg first — hold ↓
from the ground and the takeoff buys the nose's naming bonus with NO stomp, tap ↓
late after the commit and the landing absorbs with NO nollie. One leg, one job,
slice 139's push fork moved to the rail. A manual carried into the air also
declines the stomp (a balancing leg does not absorb; manuals verifiably survive
takeoff to the latch). A FINISHED flip still pays under the stomp — legs absorb,
the deck keeps its rotation money.

**Zero attract movement.** The stomp flag is spread into the grind object ONLY on
a hit (`...(stomp ? { stomp: 1 } : {})`), so bare grind objects — every attract
latch — are byte-identical, and planner.js has no `pad.down = true`: witness v0
19530/t1035 on five seeds and the searched v3 line 32560/t2913 stand byte-exact
after a physics change written *inside* `tryLatch` itself.

**The player sees and hears it.** The cabinet reads the SIM's own flag, not a
re-derivation: while `sim.grind.stomp` rides the rail, the slice-139 tuck channel
charges on the rail (poseSkater folds through the same eased `visCrouch`); the
sound chain consumes the same byte in order — `railflow` clears, `stomp` sets,
`grind:start` branches — and an absorbed latch lands MUTED: a lower triangle thud
under short gravel instead of the bright square clang. Play-only, one quantity,
read = commit.

**Harness.** `grindcheck` +6 laws (slice-140 block): source-and-site (one gate,
one vt line — the bare `0.92` literal is gone — one additive flag, one byte, one
call site, honest-by-construction line whitelist, constants 0 < toll < keep < 1,
RUN_V 11); the toll measured both ways (bare vt == 8·RAIL_TOLL ±0.01, stomped
== 8·STOMP_KEEP ±0.01, floor 2.2 immune at 1.8 m/s); the forks (Indy forfeited
exactly, manual and nollie decline at the bare toll, finished flip pays under
stomp); attract-invisible (the two pinned lines); cabinet wiring (sim-flag pose,
ordered sound chain). Six mutants caught exactly — five new (`stompgreed` pays
the grab anyway, `stompgift` a keep of 1.05, `stomptoll` waives the toll,
`stompattract` teaches the demo ↓, `stompblind` guts the pose gate) — plus the
slice-139 `crouchblind` plant and the slice-25/26 latch laws re-anchored onto the
forked lines (same probes, honest plumbing). Live leg `grindstomp`
(`DEV_PORT=5173 node scripts/grindstomp.mjs`, advisory, no npm alias by design —
the `grindcrouch` shape): attract grinds exit SLOWER than they entered on the
real render (the toll is live and never gifts), the channel stays at zero across
913 attract samples (the demo never learns ↓), zero page errors. The live page
sensor cannot bracket the exact keep across terrain after the exit (rail exits
drop onto slopes), so the exact two-sided numbers are pinned inside the sim by
the wall; the play-mode rail-hunt driver (closed-loop stage/align/ollie,
alternating ↓) is shipped as an honest advisory — on the seeds it drives it
declines to claim what it did not latch.

**Honest gaps left.** The toll is one constant, not per-rail steel (coping and
deck rails charge alike); the refusal is a binary held-key read at the latch tick,
not a compress *ramp* (no early-hold anticipation, no timing window with a bonus);
the absorb has no sound of its own beyond the muted clang (no knee-compress sweep),
and the tuck on the rail reuses the flat-ground pose channel rather than a rail
pose with the grab arm visibly released. The live leg's play-mode latch hunt is
QA-grade, not a witness — the two-sided law is grindcheck's.

## The compress window — fresh legs refuse more than stale ones (#3941 slice 141)

**The law.** Slice 140 named the toll and let ↓ refuse most of it — but priced the
refusal FLAT: held at the bite bought the same 0.97 whether you tapped it that tick
or had squatted on it since the ground. Real absorb is a *timing* verb: you bend
the knees as the metal arrives and extend through the catch; legs already folded
when you left the ground spent their travel on the pop. So the stomp now pays on a
curve. One additive root field, `s.cAge`, counts held-time of ↓ every step (ground
or air — legs fold wherever they are held) and zeroes on release; `tryLatch` spends
it at the bite. Held no longer than `COMPRESS_HOLD` 0.30 s at the catch the refusal
is FULL — slice 140's `STOMP_KEEP` 0.97 stands exactly, window included — it fades
linearly across `COMPRESS_FADE` 0.20 s, and a stale hold pays the bare
`RAIL_TOLL`: refund zero, economically identical to never pressing at all. The
kept share spans `[RAIL_TOLL, STOMP_KEEP]` by arithmetic — credit clamped 0..1,
still no `s.speed +=` anywhere, exit ≤ entry forever, floor 2.2 still rules at a
crawl. A squat held from the ground into a pop-air reaches the stale floor on any
rail (HOLD+FADE ≤ 0.6 s is inside a crouch-pop's air by law, pinned in L1);
apex-taps keep the full window.

**The forks are unchanged — freshness prices the keep, nothing else.** The
slice-140 gate is the same `stomp` bool: a hold committed at the bite still
forfeits the latch grab (a squat is a squat whenever it started — measured: a
stale Indy banks the same zero as a fresh one and exactly grabPts less than
bare) and the manual/nollie declines stand. Stale is legs committed late, not
an uncommitted leg.

**One byte, three tells.** The grind object now spreads `{ stomp: 1, sq }` on a
hit — `sq` is the refused share above the toll in hundredths — and only on a hit,
so bare grind objects (every attract latch) stay byte-identical. The event byte
grew the same value (`stomp:<0..100>`, the rungflow precedent), `stateOf` carries
it as `grindSq` (read = commit: vt recomputes from it within rounding; bare and
stale both read 0, and that is economically TRUE — both paid the full toll), and
the cabinet spends it: the muted thud keeps slice 140's shipped literal as its
full-refund pitch (`560 + 420·jr`) and opens toward the clang across the fade
(`+ 640·jr·(1 − ab/100)`) — while credit 0 never reaches the branch at all, so
stale ≡ the bare square clang by construction, one channel, no lie. The pose
still reads `stomp` (legs are legs) — economy and posture tell different true
things about the same commit.

**Zero attract movement, one schema bump.** planner.js still has no
`pad.down = true`; witness v0 19530/t1035 (five seeds) and searched v3
32560/t2913 stand byte-exact — the planners never hold ↓ at a bite, so no attract
rail ever earns an sq. But `cAge` IS sim state: a pack resumed without the clock
would restart a held ↓ at one tick and phantom-refund a stale hold, so RUN_V
rides at **12** and v11 waiting lines retire (the documented schema law, the
slice-27 pattern).

**Harness.** `grindcheck` +5 laws (slice-141 block): one clock one gate
(makeGame init, the single write site, `fresh`/`kept` single lines, the exported
`compressFresh` pinned at its edges — 1 at 0, 1 across the window, 0 at
HOLD+FADE, monotone — `HOLD+FADE ≤ 0.6`, RUN_V 12, honesty whitelist over
fresh/kept/cAge/sq); the curve MEASURED — a deck squared onto a FLAT rail (the
first calibration caught a sloped handrail falling away under the rider: ages
drifted, the highest sample never latched) falling in from above the latch
window at six heights, every assertion reading the RECORDED held-age at the bite
so tick quantization can't move a pin: three fresh samples at sq 100 /
STOMP_KEEP×8, two fade samples at sq 75 and 25 matching `compressFresh(age)`
±0.01, one stale at sq 0 / RAIL_TOLL×8, strictly monotone, exit ≤ entry, wire ≡
object; stale-is-committed (grab forfeited exactly, vt economically bare, fresh
keeps +0.4 m/s more); wire-and-attract (grindSq on stateOf, both pinned attract
lines whole); the clang interpolation with slice 140's literal as its fresh end.
Five new mutants caught — `compresslock` (fresh ≡ 1: the curve dies),
`compressdead` (fresh ≡ 0: slice 140 dies), `compressgift` (kept + 0.05: exit >
entry), `compressstale` (forks keyed on fresh — the stale squat's forfeit dies),
`compressblind` (wire gutted) — and slice 140's block re-anchored onto the named
share (the flat ternary is now BANNED by L1; same probes, same numbers, RUN_V
11→12). Full sweep: `node scripts/grindcheck.mjs --mutate`. Live leg
`grindstomp` grew a freshness law: the driver's descent press must show
`grindSq > 0` on a stomped rail, and the attract must show zero everywhere.

**Honest gaps left.** Per-rail steel still charges coping and deck rails alike;
the window is one shared curve (no kick-tighter rails, no stance asymmetry); the
compress still borrows the flat-ground tuck channel for its pose (a rail pose
with the grab arm released remains open); the fade is linear — a genre
"perfect-timing" spike (sweet spot > window) is a taste call Jon has not priced;
and the play-mode latch hunt remains QA-grade advisory, not a witness.

## The rail sells its own steel — coping, pipe and concrete charge different tolls (#3941 slice 142)

**The law.** Every rail in the plaza charged the same 8% since the slice-3 era —
as if the whole park were one piece of steel. It isn't: the polished pipe on a
ramp lip is waxed and fast, a concrete ledge lip grabs the trucks and drags, and
the handrails sit in between. So the kept share at the bite is priced by the
STEEL: `steelOf(rail)` names it — `kind: 'coping'` reads coping, the new
`deck: true` flag (the spot's `ledge`, stone, not chrome) reads deck, everything
else is the standard pipe — and `steelToll(rail)` charges
`STEEL_COPING` 0.95 (the 5% bite), `STEEL_DECK` 0.88 (the 12% bite), or
`RAIL_TOLL` 0.92 byte-exact on standard rails. In `tryLatch` the bare share IS
the steel's toll — `const base = steelToll(r)` — and ↓ refuses across the same
slice-141 window to the same ceiling: `kept = base + (STOMP_KEEP − base) · fresh`
with ceiling `STOMP_KEEP` 0.97 shared by all three steels, because the absorb
lives in the legs, not in the metal. What the steel sets is the STARTING line and
therefore the size of the refund: concrete repays a perfectly-timed stomp by
0.09 of speed, the pipe by 0.05, coping by 0.02 — the rail that cheats you least
has least to give back. Honest by construction like its two predecessors:
`STEEL_DECK < RAIL_TOLL < STEEL_COPING < STOMP_KEEP < 1`, no `s.speed +=`,
exit ≤ entry on every steel, floor 2.2 still outranks the pricing at a crawl.

**Zero schema movement.** No new sim-state field and the grind object is
untouched, so RUN_V stays **12**; the wire gains `grindSteel`
(`steelOf(RAILS[grind.ri])`, `''` off rail — presentation-additive, the
grindSide/grindSq precedent) and every latch gains one additive byte
`steel:coping|rail|deck` between railflow and grind:start (identity, not economy
— vt was already spent). Because standard rails keep the shipped literal, the
banked attract lines never shift: witness v0 19530/t1035 ×5 and searched v3
32560/t2913 stand byte-exact with the new physics loaded — the planners' lines
bite pipe, and pipe prices exactly as before.

**The cabinet rings and paints the steel.** `steelV` caches the byte (railflow
re-clears it); grind:start hoists `ring = STEEL_RING[steelV] || 0`
(coping +260 Hz — singing pipe; deck −280 — a thud) and shifts BOTH clang
branches: the bare square rides `1200+600·jr+ring`, and the muted triangle
carries `ring·(1 − ab/100)` — fresh knees damp the steel's song exactly as deep
as they refund the toll, so credit-fresh coping still lands on slice 140's
literal. A negative ring (deck, and only deck) lengthens both gravel tails.
Paint reads the same table through the exported `steelOf` off the grind's own
rail index (read = commit, no parallel cabinet table): coping throws an extra
fine spark fan at pw·0.8 every frame even at a crawl, deck lays a grey dust
plume (`fx.dust`, 0.8 + pw·0.35) under the sparks.

**Harness.** `grindcheck` +8 laws (slice-142 block): source & site (steelOf /
steelToll pure lookups, the single `base`/`kept` spend, the one byte, the one
wire key, the strict constant order, RUN_V 12, honesty whitelist over
base/steel); the CENSUS (four coping ids, exactly one `deck: true` rail — the
ledge — three standard pipes, every toll inside (0.85, 1), standard rails
byte-equal to RAIL_TOLL); the toll MEASURED bare on three steels — coping
8 m/s → 8·0.95, the short concrete ledge at 3 m/s → 3·0.88 (its length caps
the approach; shares, not raw vt, carry the order law), plaza 8 m/s → the
shipped 8·0.92 — strict share order coping > rail > deck, every exit below its
entry; the shared ceiling measured (fresh knees keep 0.97·v0 on all three,
sq 100) with refunds measured deck > rail > coping in share space; stale lands
on its OWN steel's line (coping stale == coping bare ±0.01, sq 0, flag honest);
the floor rules on every steel (1.8 m/s pins 2.2 bitwise everywhere); the byte
and wire driven (styles 4/5 × five seeds: one steel byte per grind:start, in
order, naming the rail the grind sits on; grindSteel ≡ that value every
grinding tick and empty off it; grindSq still zero — attract owes nothing);
cabinet wiring (steelV cache and clear, ring on both branches, deck gravel
tails, steelK-derived sparks/dust, and the slice-137/140/141 pins re-anchored
onto the hoisted `ring` line — values untouched). Seven new mutants caught —
`steelflat` (steelToll ≡ RAIL_TOLL: per-rail pricing dies), `steelinvert`
(coping charges the deck price: the order dies), `steelblind` (the deck flag
goes deaf: concrete pays pipe), `steelwaive` (coping toll 1: exit == entry,
the toll waived), `steelsilent` (the byte gutted), `steelceiling` (the span
closes at the global toll: coping fresh slows under a stomp), `steelmute`
(cabinet ring dropped). Full sweep: `node scripts/grindcheck.mjs --mutate`.

**Honest gaps left.** The steel is three tables' worth, not geometry-derived
(a rail could be flagged wrong and the harness only proves the flag set it
prices by); coping and deck share the same compress window (rough steel could
ask for a tighter one — taste-adjacent, unpriced); ~~the dust and the extra fan
are the whole visual difference — no steel-specific spark COLOR yet (the pool
emits one hue)~~ — **closed by slice 143** (per-steel spark hues, cold grit,
white-hot coping); and the roof's coping is polish-fast by the same constant as
the deckedge though one is 2.5 m up and the other is the drop-in — a high-lip
risk premium (bail height priced into the toll) remains unopened.

## The steel dyes its sparks — white-hot coping, amber pipe, cold grit (#3941 slice 143)

Slice 142 let the steel name itself in toll, ring, fan and dust — but every spark
still glowed the same amber: one pool, one material color, as if the friction were
one metal everywhere. The originals say otherwise. A polished, waxed coping flares
WHITE-HOT (the same lip the +260 Hz ring already calls hot); the standard pipe
throws the signature arcade AMBER; and concrete doesn't ring metal at all — it
kicks pale, cold GRIT.

Presentation by construction — sim.js never hears about color (no RUN_V move, no
new wire key; `grindSteel` already names the rail).

1. **The table** (`art.js`) — `STEEL_SPARK = { coping: 0xfff2d2, rail: 0xffc850,
   deck: 0xaec0e0 }`, keyed by the kind `steelOf` names, plus
   `steelSpark(k) = STEEL_SPARK[k] || STEEL_SPARK.rail` (an unknown byte lies →
   amber, mirroring the cabinet's steelV cache). `STEEL_DUST = { deck: 0xa8b4c4 }`
   for the ledge's grit. The spark POOL IS BUILT from `STEEL_SPARK.rail` and the
   amber hex appears exactly once in the module — the plaza default and the
   standard-rail hue are ONE literal, so pipe sparks are byte-identical to every
   frame since slice 3.
2. **The channel** — every particle pool got a `color` BufferAttribute (material
   white, `vertexColors: true`, particles pre-filled at the pool base). Colors
   ride linear working space: `new THREE.Color(hex)` decodes sRGB exactly like
   the material color did before, so the amber lands byte-exact on the GPU too.
3. **The paint** — `emit(p, ..., power, color?)`: a named color paints the three
   particles born into that call; a silent caller keeps the pool base. Per-particle
   flare `j ∈ [0.8, 1.2]` makes sprays sparkle around the hue while the mean holds
   it. `dust()` repaints its slots to the pool base — the pool is shared with the
   deck's cold grit, so a landing puff never inherits stale grit color.
4. **The sites** (`index.jsx`) — the grind block derives `steelK` (slice 142's
   read = commit), hoists `sparkT = steelSpark(steelK)` once, threads it through
   both speed sprays and the coping fan, and lays `STEEL_DUST.deck` grit on the
   ledge. The cabinet holds not one raw steel hex; the hue lives in exactly one
   table.
5. **The law in color space** — rail byte-exact; coping = the same family one
   step whiter (g/r 0.949 > rail 0.784 and b/r 0.824 > rail 0.314 —
   incandescence climbs toward white, whiter reads hotter); deck INVERTS the
   warm order (b > r — cold steel-blue: stone scratches, it does not glow);
   blueness strict rail < coping < deck; grit cold (b>r) while landing dust
   stays warm (b<r).

Harness: `npm run grindcheck` (+3 slice-143 laws — source & site incl. the
vertex-color channel and the one-literal amber; hues measured in integer color
space incl. the fallback; a live-FUNCTION witness on the real THREE module —
silent emit stays at base, `0xff0000` drives exactly the slots its particles
were born into (paint follows birth), and dust repaints cold slots warm in a
shared pool) and six mutants (`sparkflat`, `sparkinvert`, `sparkblind`,
`sparkhush`, `sparkgrit`, `sparkbyte`). `grindstomp` grew the live hue leg:
a DEV `sparkProbe` averages the live spark pool while grinding and the mean
must sit at amber-decoded-linear (1.000, 0.578, 0.080) ±0.10 — on the run it
read (1.013, 0.585, 0.081), white-hot and cold grit numerically excluded.

**Honest gaps left.** ~~The live hue leg proves PIPE amber end to end; coping's
white-hot and deck's cold grit are pinned by table + function + site laws, but
the roam driver still never latches coping or the ledge — the per-steel live
witness waits on the play-mode latch-hunt~~ — **closed by slice 144** (the hunt
rides both lips live and every steel's hue is proved on the page). The spark
pools stay one shared pool per kind (coping sparks mix with pipe sparks between
grinds by design — only the mean during a grind is claimed). Spark BRIGHTNESS
doesn't scale with the toll (a deck grind glows the same as coping's — the
flare band is one constant) — brightness-by-steel stays unopened,
taste-adjacent.

## Every steel dyes its own sparks, live — the signed probe and the steel hunt (#3941 slice 144)

Slice 143 pinned the hue table, the paint and the amber render, but its honest
gap admitted the live leg could only ever speak PIPE: the roam driver skips lip
rails, so the only steel the page grinds under test is standard chrome. This
slice closes the caveat end to end: the probe signs its readings, the driver
hunts the two missing steels, and the law reads each steel's hue off the live
pool.

1. **The probe signs its steel** (index.jsx) — `sparkProbe` now returns
   `steel: probeSteel` beside the hue means, `probeSteel` read through the
   same exported `steelOf(RAILS[sim.grind.ri])` the physics spends at the bite
   (slice-142 wire law) — hue and name are read in ONE page-side call from the
   same sim object, so a harness can never pair a coping tint with a rail's
   name across a latch race. Off a rail the guard holds the name empty.
2. **THE STEEL HUNT** (grindstomp) — two named approaches the park geometry
   hands a driver for free:
   *COPING* — pipe-near sits 0.06 m over the FLAT east plaza (`ay ≤ GRIND_DY`),
   so a rolling ollie down the lane 0.4 m beside the line enters the catch
   window on every hop. The first draft's stage at z=14 parked the rider mid-way
   up the south quarterpipe — the QP wall rises exactly where the pipe's north
   opening fades (z ≥ 8); the stage moved to flat plaza south of the opening
   (z=-16) and N3 now pins the stage flat.
   *DECK* — the spot's bank faces NORTH (its foot is z=-13.5, the lip looks
   south at z=-5.5): a pre-turn waypoint pair, a locked climb (the bank grades
   stall plain skating ~y 0.84 at 3.3 m/s) and an ollie at the lip cross z=-5.5
   near the apex, inside the lip's extra downward reach (0.42+0.30 ≥ 0.65) with
   along-speed on rail. 6/6 latches in a Node replay of the exact control script.
3. **Signed probes, honest groups** — hue probes are taken >0.5 s into each
   ride (the ~0.6 s decay kills the pipe amber from earlier rails), only pushed
   with a non-empty steel name, and the checks group by the probe's OWN name:
   the amber band now runs on steel-named rail readings only (stricter than the
   slice-143 pool), and the new law demands coping ≈ white-hot ±0.12, deck ≈
   cold steel-blue ±0.12, blueness strict rail < coping < deck, deck inverting
   b>r — plus off-rail signatures proving empty (the name cannot speak when the
   board is off steel).

Harness: `npm run grindcheck` (+3 slice-144 laws — source & site for the
signature; the mean-moves-with-the-steel FUNCTION witness on the real THREE
module, which time-decays between saturations and proves the pool FORGETS when
the steel dies; the hunt-geometry census — pipe crown ≤ GRIND_DY over flat
plaza incl. the stage point, ledge reach = lip-flag arithmetic 0.42+0.30 ≥
0.65) and three new mutants (`probeblind` — the signature lies silent,
`probewire` — the name read from the wrong rail, `copingamber` — the table
paints coping the pipe's color). First runs: coping mean (1.001, 0.889, 0.645)
vs expected (1.000, 0.888, 0.644) — byte-near white-hot — deck mean
(0.432, 0.538, 0.761) vs (0.423, 0.527, 0.745) — cold and 0.014 off.

**Honest gaps left.** The hunt proves one latch per steel per seed, not
distribution-wide economics (grindcheck owns those); the coping witness rides
pipe-near — deckedge and roof stay attract-only steels for the live leg (the
deck at 3.2 m is out of a QA driver's climbing range); and probe cadence is
wall-clock (20 ms polls), so a 0.5 s ride window is the honest floor for a
signed reading.

## High lips pay for the drop — the spark meter reads the ground (#3941 slice 145)

Slice 143's honest gaps named it: the roof and its ground-floor cousins shared one
economy. Since trickle was first cut, every spark paid the same six whether the rider
balanced the deckedge 3.9 m above the plaza or a pipe coping 6 cm over flat ground —
the height was only ever visual. But a bail off the deckedge is not a bail off the
plaza: the drop is the danger, and the danger is the part worth paying for.

1. **The table** (`sim.js`) — `LIP_PAY_FLOOR 1.2` m (lips a rolling ollie mounts
   are plaza traffic), `LIP_PAY_K 3.0` m per +100 %, `LIP_PAY_MAX 1.0` (capped at
   double — the drop sweetens, never snowballs), and `lipPay(y)` exported so the
   harness pins the ladder the sim spends: plaza/stair/dropin-foot/pipe 1.000,
   ledge 1.217, roof 1.667, deckedge 1.900.
2. **The spend** — every spark (grind AND stall) multiplies its base by the board's
   OWN height at the tick the spark flies: `round((12|6)·lipPay(s.y))` on the rail,
   `round(8·lipPay(s.y))` in the stall. Read where the rider IS, not bolted to the
   rail table: the drop-in pays its top and not its foot; a rail that ends at ground
   level ends its premium with it. The byte rides it (`spark:<pct>`, slice-141
   doctrine) and stateOf grows one additive field `grindRisk` (percent, read =
   commit). RUN_V stays 12 — economy, no state shape (slice-142 precedent).
3. **The cabinet** — the spark's voice thickens with the byte (duration 0.05+0.03·rp,
   gain 0.07+0.06·rp — rp 0 is the slice-143 voice byte-exact); the spark pool's pw
   hoists `(1.3+4·jr)·(1+0.5·rk145)` (rk145 from `vst.grindRisk`, clamped — every
   slice-137/142/143 emit law rides through pw untouched); the PTS line carries
    the premium while it pays — `438 PTS RISK ×1.9` on the deckedge, bare `N PTS` byte-exact
    on plaza steel (the pill IS the premium). First draft wrote it to the gold speed
    chip; the live leg proved that chip mounts on the REPLAY screen only — the write
    path was dead in play (the slice-136 rung flash writes the same element behind a
    play-gate and deserves a QA look for the same reason).
    Plaza steel never wears the pill — the pill IS the premium.

Harness: `npm run grindcheck` +4 laws (T1 source&site — one table, two spend sites,
two byte sites, one wire field, the flat-era literals gone, the vt/toll line
untouched; T2 the ladder by value — floors exact, monotone 0→6 m, cap exactly 2,
the two named lips 0.233 apart; T3 driven witness — forced straight grinds bank
6/7/10/11 per spark plaza→ledge→roof→deckedge, grabbed 12/20/23, stalls 8→15;
T4 read = commit — grindRisk equals the reported-percent money to the point on every
rail, spark bytes speak their rail's number, off-steel the field is silent);
4 mutants caught (lipflat, lipinvert, lipfloorless, railsparkflat re-anchored to
the pw line that now carries the premium). Live leg `grindstomp` grew 4e: every
grinding sample's grindRisk matches the floor arithmetic over its own reported y
(±1, the wire carries cm), and the hunt's signed probes carry the premium AND the
 PTS-line text from the SAME page-side call — the concrete-lip ride is caught paying
 risk 22 with `RISK ×1.2` on the chip, atomically.

**The banked line pays nothing — and that's the proof.** Every searched pin
re-grounded since slice 31 stands byte-exact (32560/t2913 unmoved, witness
19530/t1035 unmoved, five seeds): the winning line rides plaza rails and pipe
coping — all under the floor — so the premium taxes nobody the search already
loves. It is daredevil money: the park pays extra only for lines the honest win
never needed. If a future search starts routing the roof, its bank will grow and
the pins will re-ground with the bill — the ladder is priced, not aimed.

**Honest gaps left.** The premium is economy only: the 3.9 m lip still balances to
the same flat bail window as the plaza rail (drift is seeded ±0.25 everywhere) —
risk-priced tolls came in slice 142, risk-priced BAILS (a high lip that washes out
sooner) remain unopened, and until they land the premium prices a danger that is
visual, not mechanical. The searched line still never rides a premium lip (above),
so the live leg can prove the floor and the ledge crown only — deckedge 91 and roof
67 stay Node-proven until a QA driver learns to climb. And the drop-in's descent
pays its own live ladder (top ≈1.85, foot base) — continuous, per-tick, and
unmirrored in any single pinned constant except the table it reads from.
## High lips bite back — risk-priced bails (#3941 slice 146)

Slice 145 priced the drop into the sparks, and its own honest gaps named the rest:
every lip balanced to the same flat meter — drift was seeded ±0.25 everywhere, so
the deckedge 3.9 m over concrete washed out exactly like plaza steel, and the
premium taxed a danger that was visual, not mechanical. THPS (PS1, 1999) has no
such flat rails: the high ones demand correction, and the fall is the point.

1. **The bite** (`sim.js`) — both balance sites multiply their drift by the SAME
   exported `lipPay(y)` the sparks pay, read at the tick the drift pushes: grind
   `((grab ? drift·0.55 : drift) * lipPay(s.y) + steer·1.5)·dt`, stall
   `(st.drift * lipPay(s.y) + steer·1.6)·dt`. One table, four spends (money ×2,
   meters ×2): what pays 1.9× bites 1.9×. Washout time shrinks 1/lipPay with
   height, capped at double-harsh by `LIP_PAY_MAX` — the premium never snowballs
   and neither does the danger. The multiplier rides AFTER the seed: the seeds
   ((rnd−0.5)×0.5 grind, ×0.9 stall), the bail thresholds (grind 1, stall
   STALL_BAIL 1.15) and the steer authorities (1.5/1.6) are untouched, so the
   grab's 0.55 damp rides the scaled drift — hands steady even a roof.
2. **Plaza honest** — under the floor lipPay = 1.0: plaza and pipe wash out at
   the pre-slice ticks EXACTLY (grind 240, stall 153 at the law-test drifts),
   and every pinned line stands byte-exact — witness 19530/t1035, searched
   32560/t2913, all seeds. The bite taxes only the lips the honest win never
   rides: daredevil mechanics for daredevil money, the slice-145 doctrine made
   physical. A dare, not a death sentence: worst-case drift tops out at
   0.25·1.9 = 0.475/s, still dominated by steer 1.5/s — the planner's own
   bang-bang survives a full deckedge ride with the meter inside ±0.2.
3. **Honest by construction** — no new state (the grind/stall objects are
   untouched), no new wire bytes (grindBal/stallBal/grindRisk already carry the
   read), RUN_V stays 12, the attract's bytes and the hunt never felt it.

Harness: `npm run grindcheck` +5 laws — S1 source & site (the table spends at
both meters exactly once each, flat-era forms gone, `lipPay(s.y)` occurs EXACTLY
7× — money twice, bytes twice, meters twice, wire once); S2 the ladder by value
(bal grows at exactly drift·lipPay·dt: plaza 4.167e-3 byte-exact, roof 6.944e-3,
deckedge 7.917e-3; grabbed deckedge = drift·0.55·lipPay·dt, order-free); S3 the
washout ladder (plaza/pipe bail at EXACTLY 240, roof 143 ≈ 1/1.673, deckedge 125
≈ 1/1.907, ratios ±0.02, plus the honesty clause — the ledge self-exits unpaid at
191: the bite never fabricates a bail the rail length forbids); S4 the freeze
sweats (pipe stall slips at exactly 153, deckedge at 80 ≈ 1/1.875, STALL_MAX_T
untouched); S5 rideable (bang-bang at the planner's 0.12 threshold survives full
roof+deckedge drives, grindBal ≤ 0.2 on the wire). Four mutants each proven red
individually: `driftflat`, `driftinvert`, `driftsteer`, `stallbiteflat`. The live
leg `grindstomp` 11/11 untouched — the hunt rides sub-floor steel, so the bite is
Node-proven exactly where it lives.

**Honest gaps left.** The bite rides the drift continuously, so a rider who
corrects early never feels it — there is no visible tell: the spark fan, the lean,
and the clang all still read speed and steel, not risk (a risk-keyed tell is
taste-adjacent and stays unopened). Risk-priced bail CONSEQUENCES remain unopened
too — a wash off the deckedge tumbles for the same time and meter as a plaza
slip: the danger is now priced at the meter and the money, but the fall itself is
still one size. And the searched line still never rides a premium lip, so the live
leg proves the bite only where the hunt reaches (the roof and deckedge stay
Node-proven until a driver learns to climb).

## High falls take their time — the tumble pays the same money (#3941 slice 147)

The gap slice 146 named last: the danger was priced at the meter and the
money, but the fall itself was still one size. Now the tumble pays too —
in the same money, at the same table.

1. **The clock reads the ground.** `bail()` prices the crash by ABSOLUTE
   altitude: `rk = lipPay(s.y)`, `s.bailT = BAIL_T * rk` — the plaza wash
   still pays the legacy 1.15 s, the roof pays 1.92 s, the deckedge 2.19 s,
   and nothing pays over the table's 2.0× cap. Not `y − parkHeight`: the
   first draft subtracted the local ground and every spawn slam landed on
   the 3.2 m deck slab, breaking slice-20/23's pinned recoveries. The
   doctrine is slice-145's — the roof is 67 m of consequence measured from
   the plaza, honest in the same money as the sparks and the drift.
2. **The kit still absorbs everything.** A rig save stays flat
   `RIG_SAVE_T = 0.45` at any height and zeroes `fallRk` — pads don't
   negotiate with lipPay. Slice-20's doctrine survives byte-exact.
3. **The premium speaks everywhere the bail already speaks.** One additive
   counter `fallRk = round((rk−1)·100)` rides the event byte
   (`fall:67` after `bail`), the wire (`bailRisk`, alive only during the
   tumble), the pill (`BAILED — washed out the grind ×1.7` — the premium
   appends ONLY above the floor), the cabinet (a sub-thud sweep 120→44 Hz
   layered behind the bail voice, silent at plaza) and the wreck
   choreography (`sc = 1 + fallRk/100` stretches the hops, the clacks and
   the bob — `sc = 1` is slice-118 byte-exact). RUN_V stays 12; old packs
   read `fallRk` undefined → 0.

Harness: `npm run grindcheck` +7 laws — S1 source & site (BAIL_T spent
exactly once as `BAIL_T * rk`, flat literal gone, `lipPay(s.y)` now EXACTLY
8×; save flat + zeroed; byte/wire/pill/voice/clack/stretch all keyed);
S2 the ladder by value (plaza/pipe 1.15, roof 1.9243, deckedge 2.1927,
recovery ticks 70/117/133); S3 honest floor + capped dare (synthetic y=50
pays exactly 2.30 = BAIL_T×cap, byte 100); S4 read=commit (byte, pill and
wire agree with bailT at the crash tick); S5 the run-clock ratio ≈1.907;
S6 the wreck stretch; S7 rideable (a recovered board's bailRisk is dead
zero). Six mutants each proven red: `bailflat`, `bailinvert`,
`bailuncapped`, `savepriced`, `fallmute`, `wreckflat`. Slice-118/20/23/146
laws and both witnesses (32560/t2913, 19530/t1035) re-anchored, intact.
The live leg `grindfallprice` 6/6: the DEV `armFall(id)` hook seats the
page's own board on plaza/roof/deckedge and the running loop arms
1.15/1.92/2.19 s with pills ×1.7/×1.9, bailRisk 67 on the wire, monotone
decay to zero, zero page errors.

**Honest gaps left.** Chain loss stays binary — a bail still wipes the
multiplier whole regardless of height (pricing the wipe is a design change,
not this slice). The premium fall is Node-proven at the lips; the searched
line still never climbs to the roof, so the live leg proves it only via the
DEV hook, not the hunt. And the risk tell stays unopened: nothing warns
before the crash that THIS steel is expensive — only the pill after.

## Ground takes its cut — the wipe gets priced (#3941 slice 148)

The last one-size cost slice 147 named: chain loss stayed binary — a bail
wiped the line whole whether it died at plaza or 3.9 m over concrete. The
chain STILL dies whole at any height (THPS PS1, 1999 — "the chain still
dies, the rules are the rules", slice 20). What got priced is what the
fall costs beyond the wipe: the fourth spend of the same table.

1. **The ground bills the difference.** `bail()` reads the bill while the
   line is still ALIVE, before the wipe:
   `cut = min(score, Math.round(chainPts · mult(s) · (rk − 1)))`, spent off
   the banked score. The dead line's bank-worth pays `(rk − 1)×` again at
   the lip's own price: plaza rk 1.0 bills EXACTLY 0 (every pre-slice pin,
   ghost and witness byte-exact), the roof bills 67% of the killed line's
   worth, the deckedge 91%, the cap (rk 2.0) doubles it. What pays 1.9× for
   its sparks costs 1.9× coming off the same lip.
2. **Honest money.** The clamp is the pack's own law (score ≥ 0): the
   ground never takes more than the till holds, and the byte speaks the
   CLAMPED number — `cut:10` when only 10 was collected, not the owed 272.
   A line worth nothing pays nothing: `bank()` needs `chain.length > 0`, so
   an empty chain has no bank-worth to bill — ghosts, attract and the
   searched line (which never climbs premium lips anyway) meet the table's
   zero, byte-exact.
3. **The kit absorbs the bill too.** The rig save branch zeroes `fallCut`
   with no cut math and no byte — slice-20's "the kit absorbs the slam"
   extends to money without touching its shape.
4. **Every channel the bail speaks speaks the cut.** Event byte `cut:<n>`
   after `fall:<pct>` (read = commit, post-clamp); additive state counters
   `fallCut` + `cutFlashT/cutFlashPts`; wire `bailCut` (tumble-gated like
   bailRisk); pill `BAILED — washed out the grind ×1.7 — GROUND TAKES 202`
   (both clauses conditional: premium above the floor, bill only when the
   till paid); the HUD flash turns red `−n` — the bank flash's mirror
   (green `+n` wins a same-tick overlap the sim cannot produce); the
   cabinet plays the BANK chord REVERSED — 784→660→520, the same squares
   that count money in, counting it out, silent at n 0. RUN_V stays 12.

Harness: `npm run grindcheck` +5 laws — G1 source & site (the bill line
once, before the wipe; lipPay(s.y) count stands at 8 — the cut rides `rk`,
no ninth read; save branch bill-free; byte-after-premium; all voice/HUD/hook
pins); G2 the ladder bills by value (the same 300-worth line pays 0/202/272
at plaza/roof/deckedge, score-drop exact); G3 honest money all round
(funded plaza zero, kit save zero + no byte, poor wallet clamps to 10 and
SPEAKS 10, bare-chain y=50 caps at a full second line 100, empty line
free); G4 read=commit (byte = drop = wire = pill = flash at 202/272/10/0,
wire dies on recovery); G5 the daredevil-money invariant (unfunded falls at
every lip pay nothing — the slice-147 world stands byte-exact). Seven
mutants each proven red: `cutflat` (4), `cutinvert` (4), `cutuncapped` (4),
`cutblind` (4), `cutonsave` (2), `pillflat` (3), `cutmute` (1).
Slice-147's S1 pill clause re-anchored to the bill branch (the premium
clause itself untouched); witnesses 32560/t2913 and 19530/t1035 intact.
The live leg `grindfallprice` 8/8: `armFall(id, fund)` funds the page's
till and seeds a two-name line; the roof crash drops score by EXACTLY the
bailCut the wire speaks (505 live) and the pill names the same number;
deckedge collects 661; the funded plaza wash never dips.

**Honest gaps left.** The bill is Node- and page-proven but the HUNT still
never climbs to premium lips, so a first-time player may finish a full run
without ever meeting the tax (driver learning out of scope). No visible
pre-crash risk tell yet: the cut lands on the till with the pill, but
nothing warns BEFORE the wash that this line is expensive (spark fan or
lean keyed to grindBal/height — taste-adjacent). And the bill chases the
bank, not the ghost: score spent in the shop is outside the till's reach
by design.

## The steel tells you first — the warning gets a number (#3941 slice 149)

Slice 148's own gap named it: the danger was priced in four currencies
(spark 145, meter 146, clock 147, bank 148) but every one of them spoke
AFTER the wash. Nothing warned BEFORE the crash that this steel is
expensive. THPS (PS1, 1999) had no such tell — it just threw you — but the
park already knows both halves of danger on every rail tick, so this slice
multiplies them and lets the board say it out loud while the line still
stands.

1. **The live tell** (`sim.js`) — at BOTH steel balance sites, every tick
   while the line is alive: `tell = round(min(1, |bal|/thresh) ×
   round((lipPay(s.y) − 1)·100))` — how CLOSE (bal against its own bail
   threshold: grind 1, stall STALL_BAIL 1.15) × how EXPENSIVE (the park's
   height table). Plaza steel tells nothing at any tilt (rk 1.0 → 0); the
   deckedge at a hair from washing says 91. Zero discipline: the tell is
   written only on rail ticks and dies at attach, both clean detaches, the
   kit save and the tumble recovery — seven zero sites, so a stale warning
   can never re-spend itself at a later crash.
2. **The byte** — `bail()` commits `tell:<n>` after `fall:`/`cut:`: the
   last number the meter spoke while the line lived (read = commit; an air
   bail after a clean exit honestly says tell:0, and the kit save speaks NO
   tell byte — the kit absorbs the warning with the slam and the bill).
3. **The wire** — stateOf grows ONE additive `riskTell`, ALIVE-ONLY: it
   speaks while grind/stall live and is dead zero from the crash tick on —
   the warning and the aftermath never share a tick (bailRisk/bailCut own
   the tumble). Old packs read undefined → 0; RUN_V stays 12.
4. **The rig** (`art.js`) — the grind finally wears the stall's balance
   grammar (#3289): `g.rotation.z = bal × (0.10 + 0.18·(lipPay−1))` — the
   body leans INTO the fall, and pricier steel leans ~2.6× harder at the
   SAME wobble (plaza base 0.10 keeps the meter readable everywhere). The
   stall's shipped 0.22 lean scales `× (1 + 0.12·(lipPay−1))` — byte-exact
   at plaza. The carve guard exempts the rail: heading is locked on steel,
   so the lean owns rotation.z while a line stands on it.
5. **The cabinet** (`index.jsx`) — while `riskTell ≥ TELL_WARN` (exported,
   40) the spark fan throws one extra hot streak every frame (plaza can
   never flare), and once per danger-ride the steel GROANS: a rising
   sawtooth 190→560 Hz, gain keyed to the tell, re-arming once the meter
   backs below half-warn (a countered slide earns its own next warning).

Harness: `npm run grindcheck` +7 laws — S1 source & site (both meter lines
verbatim, seven zero sites, byte ordered after fall:/cut:, wire one line,
cab flare/groan/re-arm + art lean/import pins, RUN_V 12); S2 the byte
climbs by value (tell:0/67/91 at plaza/roof/deckedge, stall slips at its
coping's own percent); S3 close × expensive (bal ladder 23/46/68/91, steady
bal 0 silent on premium steel, wire = round(|grindBal|·grindRisk) ±1); S4
the honest floor and the capped dare (plaza silent at any tilt; bal 4.0
still speaks exactly 67 off the roof — closeness clamps at one wash); S5
read = commit, alive-only (bail→fall→cut→tell ordered, byte = s.tell =
lip's full dare, every alive sample ≤ byte, wire dead through the tumble,
kit save byte-free); S6 exits retire it (ollie-out zeroes the tick, air
bail honest tell:0, grind:end zeroes); S7 the dare stays rideable
(bang-bang steer survives the deckedge and the wire peaks BELOW the groan
line — a countered line never makes the steel scream). Eight mutants each
proven red: `tellflat` (6), `tellinvert` (6), `tellblind` (6),
`tellunscaled` (3), `tellmute` (4), `tellstale` (2), `groanmute` (1),
`leanmute` (1). Re-anchors: the lipPay(s.y) count law moves 8→10 (the two
tell meters read the drop the sparks already pay — slice-146/147/148 counts
re-grounded with the doctrine), slice-115's carve-guard regex accepts the
rail exemption, slice-118's art-import re-grounds with lipPay, slice-142's
cab-import re-grounds with TELL_WARN. Witnesses 32560/t2913 and
19530/t1035 intact; every older law re-passes unchanged.
The live leg `grindfallprice` 12/12: the roof wire climbs to 67 and the
deckedge to 90 while the board stands, plaza never wakes it, and every
tumble sample is tell-dead; the new `armTell(id, bal)` hook seats a
held-balance line — plaza answers nothing, the roof pins 34, the deckedge
pins 46, and rigFacing.lean reads the body tilt back off the live rig
(0.050 plaza / 0.111 roof / 0.132 deckedge at bal 0.5, matching the
formula to the milliradian).

**Honest gaps left.** The HUNT still never climbs to premium lips (driver
learning out of scope), so a first-time player may finish a run without
ever hearing the groan — the tell rewards the rider who seeks the high
steel. The warning speaks in metal, not text: the HUD pill still names the
premium only after the crash (a pre-crash chip is taste-adjacent — the rig,
fan and groan were the honest channel). The stall has lean and groan but no
flare — the cabinet only sprays sparks for a rolling grind, and a frozen
board throws none (slice-142 sprite law untouched). And the groan is once
per ride by design: a line that dwells just above WARN without ever being
countered does not earn a second cry.

## Slice 150 — THE DARE PAYS (#3941)

Slice 148 priced the loss; this prices the survival. A ride carries the
hottest meter it stood on (`darePeak`, fed after both slice-149 steel
meters), and a CLEAN landing cashes `round(peak × DARE_GAIN 4)` straight
into the till — byte `dare:n`, toast `DAREDEVIL +n`, and the cabinet rings
the bank chord's brighter twin an octave up (1046/1318/1568; the cut plays
bank backwards, the dare plays it higher). TELL_WARN arms it: the dare
starts where the metal speaks — plaza and below-warn never pay, byte-exact.
The wire `dare` is the PENDING cash — what a clean landing from here pays —
and it survives the clean exit that retires `riskTell`, living until feet or
concrete settles it. It rides the PEAK, not the pulse: mid-air relatches
restart the meter from 0 while the pending cash holds at the ride's worst
moment. The same threshold that ends the ride caps the dare — bal cannot
pass 1 without washing, and a wash BURNS the dare (bail zeroes the peak at
the slam and at the kit save: a scramble can never cash the ride that
scrambled). One dare, one purse: the peak is consumed the tick it cashes.
RUN_V stays 12 (additive).

Harness: `grindcheck` +5 laws (source & site incl. both meter peaks and the
three-zero burn discipline; value ladder 328/240/184 with plaza and 0.35
silent; honest money — short-flip crash pays nothing and dead-wires the
tumble, kit burns the dare, paid-once, never mid-air; PEAK-not-pulse read
= commit incl. ride-off-the-end; the table's cap owns money's ceiling +
stall self-consistency). Four mutants each proven red: `dareflat` (3),
`dareall` (3), `dareafterwreck` (2), `darenomon` (3). Live
`npm run grinddare` 4/4: the page's pending cash pins at 328 across 1146
armed samples while the tell restarts below it, the settle tick pays exactly
+328, plaza arms nothing, zero page errors.

**Honest gaps left.** The dare lands silently money-wise on the HUD pill
(no `+n` suffix — text stays the bank/cut channels, taste-adjacent as ever);
the peak is a plain max — a ride that dwells at 90% pays the same as one
that kisses the wash once; and the HUNT still never *seeks* premium steel,
so a first-time player may finish runs without ever cashing a dare.

## Slice 151 — THE DARE SIMMERS (#3941)

Slice 150 priced the survival; this prices the DWELL. Every tick the tell
stands loud (≥ TELL_WARN) on steel OR frozen board, one accumulator
(`dareSizzle`) cooks — both slice-149 meters feed the SAME purse (stall
above the rail feed, grind below — one purse, two kitchens). A clean
landing cashes `peak × DARE_GAIN + the simmer`, where the simmer is
`(min(sz, 3.0) − 0.5) × 40`: the first half-second of danger is FREE (the
kiss pays no premium — a short hot ollie still pays the pure 328) and the
premium caps at +100 (2.5 s × 40 — a bonus for the long seat, never a
runaway: 428 is the ceiling on the deckedge). The wire `dare` reads the
SIMMERING purse — what a landing from here right now pays — so read = commit
holds through the simmer: the settle tick pays exactly the wire's last
spoken number. The burn discipline TRIPLES: slam, kit save and landing all
zero the simmer beside the peak — a stale dwell can never leak into the next
dare, and one dare, one purse: the pot is consumed the tick it cashes. The
cabinet's flash slot grows a green third (`#6bff5e`, its own `+n`): the
priority chain only GREW — bank > cut > dare, so a bill landing 0.3 s after
a dare cash still speaks. RUN_V stays 12 (additive).

Harness: `grindcheck` +5 laws (source & site — the 40/0.5/2.5 ladder, the
price function, both feeds in order, the three-zero burn beside the peak,
the two `peak × DARE_GAIN + simmerPts` readers, the green flash third;
value — short hot ollie 328 exact in the free window, ride-off-the-end
above it, at the wire's last spoken number, inside the cap, plaza and 0.35
silent; honest simmer — slam and kit crash with the pot COOKED reading 0 at
the crash tick, landing consumes it; read = commit on the frozen board —
bal 1.0 on the highest coping graded against the law's OWN copy of the
ladder, monotonic, first sample pure peak, tail at cap = first + 100; the
cap is a table — pre-cooked pot 10 s pays exactly 428, 0.4 s pays exactly
328). Six mutants each proven red: `sizzflat` (4), `sizzfree` (4),
`sizzuncapped` (3), `sizzafterwreck` (2), `sizzmute` (2), `sizzwiremute`
(3). `grinddare` re-anchored for the simmer. Live `npm run grinddare` 4/4:
the page's pending cash opens at 328 and simmers to the 428 cap across 1145
armed samples (monotonic, never past +100) while the tell restarts below
it, the settle tick pays exactly +428, plaza arms nothing, zero page errors.

**Honest gaps left.** The simmer is invisible until the settle — no chip or
tick speaks the cooking pot mid-ride (the wire dare is the only channel,
taste-adjacent as ever); the stall's simmer shares the rail's one accumulator
(a frozen board and the ride after it draw from the same purse only across
one dare — consumption keeps them honest, but a designer may want two pots);
and there is no dedicated live leg for the simmer yet (grinddare's re-anchored
hot ride grades it; a `grindsimmer` page-leg is a follow-up).

## Slice 152 — THE HUNT CLIMBS (#3941)

Slice 150's honest gap had a second half: the dare economy paid, but
nothing in the park *sought* it — a bot's line only stumbled into hot
steel. This slice gives the attract its 13th style (v12, `DARE`): the
planner's hunt loop. `WP_DARE` is a closed five-leg circuit
((10,-16,3.5) → (-8,-11,4.0) → (-8,7,4.0) → (-4.5,13,2.5) → (17,12,3.5))
pressed off the drop-in's crest through a deck gate (`z` inside
[-30.4, -30.0]) — seed-invariant: the press lands on exactly tick 24 on
seeds 1, 7 and 42, the board bites the deck-edge coping on exactly tick
45 (a Boardslide at the vt floor's 2.2 m/s crawl) and cashes the dare on
exactly tick 452 — 336 / 288 / 336 per seed (peak × 4 + the capped
simmer; only the steel's seeded drift moves the peak inside the band).
The v12 branch rides the band LOUD: a deadband counter-steer
(`grindBal > 0.65` left, `< 0.5` right — the generic 0.12 band never
reads it) keeps every grind tick from latch to cash at or above TELL_WARN
40 (measured 45–59; lipPay 1.9 caps the ceiling) and inside the band's
drift (measured 0.492–0.652 of 0.48–0.68) — the wire dare is monotonic
and read = commit through the simmer (the byte equals the law-side ladder
graded against constants hardcoded in the law). The lap reset
(`bot.i >= WP_DARE.length → 0`) closes the circuit: after the cash the
board laps it six times per seed with zero bails, zero trench dips, zero
stalls and zero frozen ticks, never below CRUISE_MIN 2.2 and never above
0.6 m of terrain under the wheels. The circuit is GROUND, not wall: every
leg and the closing chord sampled at 0.25 m — never over the void, never
above 0.8 m of terrain, never steeper than 1.3 m/m (the QP wall's west
fade the (-8,7)→(-4.5,13) leg clips is a roll the board carries). sim.js
stays solitary about the hunt (no WP_DARE, dareFired or dareDone anywhere
in the engine — the hunt is the planner's, the dare is the sim's), and the
loop is outside teachOn: the hunt never signs a coach chip. RUN_V stays 12.

Harness: `grindcheck` +5 laws (source & site — the five legs, the deck
gate, the loud deadband, the lap reset, the two v12 gates and the sim's
solitude; seed-invariant press/latch/cash with the per-seed byte pin; the
band rides LOUD with the wire's monotonic read = commit; the ride-out
tours the closed circuit; the circuit is ground). Three mutants each
proven red: `darepop` (the deck gate moved off the crest), `dareband`
(the deadband silenced), `dareplate` (the lap reset removed — the board
coasts straight into a wall).

**Honest gaps left.** The hunt taught the BOT its purse — a first-time
PLAYER still sees the hot tell without learning the peak is CASH waiting
on a clean landing (slice 153 closes this). The simmer is still invisible
mid-ride (slice 151's gap), and no wind-up or title card names the hunt
before it bites.

## Slice 153 — THE DARE GETS TAUGHT (#3941)

Slice 150 priced the survival, slice 151 its simmer, slice 152 the bot's
hunt — and slice 150's honest gap still stood for the PLAYER: a
first-time rider grinds hot, sees the tell, and never learns the peak is
CASH waiting on a clean landing. This slice teaches the purse: the
fourteenth coach beat, `HOT STEEL — LAND CLEAN, CASH IT` (31 chars,
join-last after the rung). The gate reads the wire's OWN pending number —
`st.dare > 0`, slice 150's stateOf field: no new wire, no hash churn, no
sim change at all (read = commit by construction — the chip speaks
exactly while a clean landing RIGHT NOW pays). Placed LAST in pickHint
(slice-30 doctrine): no beat that already had a chip loses one — the pump,
the grab, the ladder and the flip family keep their corridors, and the
dare holds the moments nobody owns, INCLUDING the air after a clean exit
(the pending cash outlives the exit that retires riskTell). Earned-quiet
on the PAID byte: the cabinet's retire chain grows `e.startsWith('dare:')
→ markBeat('dare')` (plant:paid doctrine — the byte IS the money in the
till, never the hot tell that armed it); no demoMark (the plaza never
arms a dare, so no attract loop may name it — slice 13's honesty law).
An unpaid death (slam, kit save) speaks no byte: the beat stays unburned
and re-arms at the next hot ride. The mirror closer obeys the slice-39
shape — `coachId === 'dare' && !(st.dare > 0)` shuts the chip the tick
the purse empties, paid, slammed or kitted. The store codec grows the key
additively (`dare` joins validFlags — old stores stay honest stores).
The card stays byte-frozen: DEMO_BASE, LOOP_EXTRA, DEMO_BEATS and the
tally untouched; pickDemo refuses dare under every honest extra by
construction. RUN_V stays 12; sim.js is untouched (the beat rides
slices 150–151's existing wire).

Harness: `grindcheck` +7 laws (roster & words; gate truth-table — zero,
negative, NaN, string, missing field, junk flags, lobby and spent beat
all silent; slice-30 corridor law — pump, grab and the live ladder keep
their moments while the purse waits, and the dare holds the air;
earned-quiet + strict codec; demo refusal + the byte-frozen card; staged
read = commit on the real wire — the deckedge seat at bal 0.9 samples the
gate against the wire every tick: armed from the first grind tick, held
through the air, zero mismatches, dare:328 = the wire's last spoken
number with the gate shutting the same tick, and the slam burns the purse
dead with no phantom chip; the cabinet's source & site laws — the paid
byte retires the beat, the closer mirrors the gate, no demoMark, the
coach imports no sim). Five mutants each proven red: `daregate` (nags at
zero), `dareremind` (nags a spent beat), `daredemo` (signs it onto the
card), `daretext` (lies about its words), `daresteal` (lets the purse
jump the queue).

**Honest gaps left.** The chip never speaks before the money arms — the
tell's RISE into the loud band is silent (a chip naming the approach to
hot steel would over-promise: below TELL_WARN there is no cash). The
cooking pot is still invisible mid-ride (slice 151's gap — the chip names
the cash, not the simmer). And there is no dedicated live leg for the
chip yet: grindhunt's dare loop arms the wire, but the chip is
cabinet-side — a page-leg that reads `coach.hint === 'dare'` on the hot
ride is a follow-up. (All three closed by #5517 below.)

## Slice 154 — THE BITE GETS TAUGHT (#5517)

Slice 153's honest gaps, closed one by one. The RISE gap first: a first-
time rider on the deckedge lip (lipPay 1.907) grinds into the loud band
with the tell climbing and the coach silent — the dare chip only arms at
`st.dare > 0`, which is the PENDING number, i.e. after a clean landing.
The fifteenth coach beat, `THAT RAIL BITES BACK — RIDE CLEAN` (33 chars —
the issue's 36-char quote trimmed of "IT" to fit the ≤34 phone-brief cap
pinned in grindcheck; the discipline is the words, not the length),
speaks the lesson EARLIER: while the tell is LIVE (`fin(st.riskTell) &&
st.riskTell > 0`) but the purse is NOT yet armed (`fin(st.dare) &&
st.dare === 0`), the chip names the bite the rail is about to take. Gate
placed between the dflip gate and the dare gate in pickHint, mutually
exclusive by construction (`dare === 0` vs `> 0`): one moment, one
lesson, no chip-stealing. The quote reads the tell the SIM already
publishes — no new wire, no sim change. Earned-quiet on the PAID `dare:`
byte via the markBeat PAIR `{ markBeat('dare'); markBeat('bite') }`:
cash the purse and BOTH lessons retire together (one lesson, two names);
an unpaid death (slam, kit save) speaks no byte — both stay unburned and
re-arm at the next hot ride. The mirror closer obeys the slice-39 shape
exactly as the dare's does: `coachId === 'bite' && !(st.dare === 0 &&
(st.riskTell || 0) > 0 && (st.grinding || st.stall))` shuts the chip the
tick the quiet rise ends — off steel, meter settled, or the purse armed.
No demoMark, no DEMO_BASE/LOOP_EXTRA/card-word change: the plaza never
carries a tell, so no attract loop may name the bite (slice 13's honesty
law). The store codec grows `bite` additively (old stores stay honest
stores). RUN_V stays 12; sim.js untouched.

The simmer gap (#5505) was closed by the merged #5532 polish pass — the
live simmer chip `[data-q="simmer-chip"]` grades 4/4 under grindsimmer;
this slice only regression-checks it (rule 6: no redundant field).

The committed-leg gap closes inside `scripts/grinddare.mjs` (the issue's
first option; rule 6 — extend, do not sprout a grindcoach sibling): the
sampler grows `hd` (`state().coach.hint`) and `ch` (the DOM `[data-q=
"coach"]` text at computed opacity '1', else null), screenshots land at
`gc150-<leg>-<bal>.png`, and three legs ride the real park: **plaza** (fresh board, bal 0.9,
lipPay 1.000 → tell byte-exact 0 — neither cash nor bite may speak: 533
samples, zero dare-chip, zero bite-chip, the score never moves),
**quiet deckedge** (bal 0.35 → tell ≈32 < TELL_WARN 40 — the purse stays
empty every tick; the BITE chip names the steel: exact text at opacity 1
on 500 samples, zero dare-chip samples, the ride settles clean), **hot
deckedge** (bal 0.9 → tell 82; the money law stands byte-identical —
W === 328 at the open because the quiet ride left darePeak at 0, the peak
only feeds at tell ≥ 40 — the settle pays the wire's LAST spoken number
(+428, the +100 simmer cap), 500 dare-chip samples exact-while-pending,
flags `dare` + `bite` both burned by the cash).
Legs pin the dare/bite pair by `hd` only — other beats legitimately
speak on rides, and the legs assert no more than the slice owns.

Harness: `grindcheck` +5 laws (the fifteen-beat roster & the word law;
the gate truth-table — zero/negative/NaN/string/missing/junk all silent
while the armed band answers `bite`; the earned-quiet codec; the card
byte-frozen under every honest extra; the cabinet's markBeat-pair + the
mirror closer). Mutant `bitemute` proven red once (the purse guard drops
— the armed band answers bite and the truth-table law reddens). Prove-
it-can-fail run by hand on the gate line itself: `st.dare === -1` → 1
FAILURE → restored → ALL GREEN. `grinddare` runs 6/6 on :5178.

**Honest gaps left.** The bite names the RISE; it does not count down the
tell's tick-to-tick drift (below the warn line the chip stays silent by
design — over-promising is the sin this slice exists to avoid).

## Slice 155 — THE PURSE BUYS SPEED (#3941)

Slice 135 made the rung kick back; slice 155 makes the PURSE do the same:
the survived dare's cash buys the roll. At the clean-landing pay site —
inside the same `darePeak >= TELL_WARN` block that pays the byte, after the
money and before the consumption — the kick is a pure function of the byte
the till took: `speed += min(DARE_KICK_CAP, DARE_KICK_BASE + dare ×
DARE_KICK_RATE)`, double-clamped at MAXV 11.5. The constants ride the rung
ladder's own family: BASE 1.2 (slice 135's entry word), RATE 0.003 m/s per
point (288 → 2.06, 428 → 2.48), CAP 2.5 — which binds above 433 pts, past
the measured band (260–428: the simmer's own cap keeps the real purse under
the safety word). The clean side is by CONSTRUCTION: the bail returned
above the site and both burn paths zeroed the peak, so only a dare that
came home on two feet ever pays — the forfeit mirror stands without a
single new guard.

The voice rides the APPLIED delta, never the nominal gift (slice-136
rungflow doctrine): `darekick:<m/s>` is `toFixed(2)` of the granted kick,
gated `applied > 0` AFTER the MAXV clamp — a run at the ceiling pays no
byte and never voices, silence is the truth. The cabinet answers with the
park's deepest kick voice: an 82 Hz thud plus a rising triangle sweep whose
TOP (460+340·kf), LENGTH (0.17+0.11·kf) and GAIN (0.07+0.06·kf) all scale
with `kf = k/DARE_KICK_CAP` — monotonic by construction, so whatever
magnitude #5233 settles on, the voice rides it without a re-cut. The arm
must stand BEFORE the `dare` chord in the first-match chain (`darekick:`
starts with `dare` too — the wrong order would parse a NaN into the dare's
voice). Zero new persistent state: RUN_V stays 12 — stateOf hashes state,
not events, and the kick leaves no trace the hash could see.

The magnitude is feel-adjacent and pinned to the slice-135 precedent
because the jonq cap blocks asking (lane at 3-open, all AWAITING): the
constants are exported for a one-line retune when #5233 answers.

Harness: `grindcheck` +5 laws (source & site — one kick site, the
constants exported once each, the voice gate after the clamp, the bail
region kick-free, no save line touched, RUN_V 12; the cabinet's wiring —
the arm's order before the `dare` chord, the cap read from sim.js, the
sweep's monotonicity; the hunt's real wire — seeds 1/7/42 still cash the
SAME pinned purse on tick 452 (336/288/336, read = commit untouched) and
voice EXACTLY min(CAP, BASE + byte × RATE) — 2.21/2.06/2.21, the mapping
hardcoded law-side so the sim can never agree with a mutated self; the
synthetic ladder — a hand-placed clean landing over the plaza pays 1.80
from a 5 m/s roll, only the granted 0.50 from 11.0 (the MAXV clamp), NO
byte at all from 11.5 (ceiling honesty), and a 480-pt purse pays the cap's
word 2.50, never the formula's nominal 2.64; the witness rides untouched —
v0 cashes zero dares, stays the pinned 19530/won and voices NOT ONE kick
byte). Four mutants each proven red: `darekickflat` (the rate removed — a
flat 1.2 for every purse), `darekickuncap` (the cap removed — the nominal
2.64 leaves the site), `darekicklie` (the voice ungated — it speaks at the
ceiling), `darekickmaxv` (the MAXV clamp removed — the roll breaches the
ceiling). New live leg `grindkick`: the ?style=12 hunt cashes on its own
and the settle tick's roll stands inside the kick's band (+1.81 m/s on the
live wire) with the score moving by the byte alone and the post-cash roll
never breaching the ceiling.

**Honest gaps left.** ~~The kick is invisible on the cabinet beyond the sfx —
no flash suffix, no shout tail~~ — **closed by slice 156 below** (the shout
tail and the flash suffix dress the paid byte): the rung's `+SPEED` callout
is slice 136's and stays the rung's; the dare's speed chip number simply
climbs. The wire
delta (kick minus the tick's friction) is the page-leg's proof, not a
display. And the ride-out after the kick is UNCHANGED by design — the hunt
cashes at a ~2–4 m/s cruise, far under the ceiling, so slice 152's tour
laws (four laps, no bails, no stalls) hold verbatim; a future slice that
moves the cash near MAXV must re-ground them.

## Slice 156 — THE KICK GETS ITS CALL (#3941)

Slice 155 left the kick audible but invisible beyond the sfx; slice 156
gives it a face on the cabinet — and only a face. **sim.js is byte-unchanged**:
the paid `darekick:<k>` event (same tick as the `DAREDEVIL +N` shout, only
when the applied delta > 0, carrying `toFixed(2)` verbatim) is the ONLY
author, and the cabinet dresses it. One cabinet-local timer (`dareKickT`,
1.2 s — the same breath as the dare flash — decremented with the cabinet's
own `pdt84`) governs BOTH tells, so the two voices can never drift apart:

- **The shout tail** (msg channel): the DAREDEVIL shout grows ` · KICK +<k>`
  while the timer is live AND `/^DAREDEVIL/` matches the shown msg —
  slice-136 doctrine: a tail upgrades the shout verbatim, never a word of
  its own, and the regex admits nothing outside the DAREDEVIL family. The
  tail rides the SAME `msgT` gate the voice rides, so it can never outlive
  the shout it upgrades.
- **The flash suffix** (green third of the bank>cut>dare chain): the `dk`
  branch grows the same suffix — `+42 · KICK +2.21 · RAIL`, the kick next
  to the money it bought, the kitchen's name keeping its tail slot. Bank
  and cut stay slice-148/150-pure: the suffix is born in the dare's own
  branch and nowhere else.

The arm is a standalone `if` in the VISUAL event loop (the sfx chain keeps
slice-155's arm untouched — first-match ordering is that chain's law alone)
and reads `e.slice(9)`: 'darekick:' is NINE chars, the slice-155 harness
lesson (slice(10) parses ".21" → NaN → a quiet misvoice). The `k > 0` guard
is the ceiling's silence made explicit — the byte only fires when the
applied delta is positive, so a run at the ceiling voices nothing here
either. The timer retires on expiry AND on screen exit (beside the rung
flash's clear), so a dare cashed seconds from expiry can't bleed into the
recap, the replay or the next run. Play-only by STRUCTURE: the msg/flash
elements mount inside the play gate alone — the arm needs no screen gate of
its own, the mount IS the gate, and the attract lobby stays clean without a
single new conditional.

Harness: `grindcheck` +3 laws (the arm dresses the verbatim byte — slice(9),
the k>0 guard, the 1.2 timer word set from the event alone; ONE clock
governs both voices — the decrement, the screen-exit clear, the DAREDEVIL
regex, the msgT gate, the suffix inside the dk branch only with the flash
line verbatim; presentation by construction — sim.js never hears, RUN_V
stays 12, the channels mount once each inside the play gate) +5 mutants
each proven red: `kicktailloose` (the regex guard removed — the tail rides
any shout), `kicksuffixbank` (the suffix rides the bank branch),
`kicktimerneglect` (the decrement removed — the tail never retires),
`kickprefixten` (slice(10) — the NaN misvoice), `kickclearghost` (the
screen-exit clear removed — the tail bleeds across screens). `grindkick`
grows leg 2, THE DOM FACE: a real tap starts the run, armTell seats the
board on premium steel, the settle tick's byte dresses both tells with the
SAME number — the wire's raw msg stays pure (the cabinet dresses, the sim
never hears), the number is the law-side gift of the wire's last spoken
byte (within a cent when the pre-cash roll cannot reach the ceiling — the
(spk+gift)−sp voice's float straddle at a half-cent boundary is the only
honest slack; the mapping itself stays grindcheck's, pinned exact on the
tested bytes), and 1.3–1.5 s after the cash — the tail's breath over, the
shout's msgT not — neither channel wears a suffix while the wire still
carries the DAREDEVIL shout. Leg 1's untouched ?style=12 page also proves
the lobby carries no kick face by structure (the channels are not mounted
in attract at all).

The ripple: the kitchen flash's voice changed, so the advisory check that
pins it follows — `grindsimmer`'s exact `+328 · RAIL` sighting now also
accepts the dressed variant (`+328 · KICK +2.18 · RAIL`; the kitchen keeps
its name and tail slot, the gift's own law stays grindkick's to pin). The
kick timer and the dare flash share one birth tick and one breath, so the
bare voice cannot be sampled while the flash lives — the dressed sighting
is the proof, 4/4 green on the page.

**Honest gaps left.** ~~The gold speed chip is untouched and stays dead in
play — `hud.speed`'s element mounts on the replay screen alone (slice-145's
honest re-home); building the kick on that channel would be building on a
dead wire~~ — **closed by slice 158 below** (the rung flash gets its own
mounted play-side chip; the dead wire stays dead). The attract hunt's cash
stays HUD-quiet (the lobby is clean by
structure — a deliberate asymmetry with the play face, not an oversight).
And the kick's MAGNITUDE is still pinned to the slice-135 precedent pending
#5233: the constants are exported for a one-line retune, and the face rides
whatever number the pay site settles on without a re-cut.

## Slice 158 — THE SPEED CHIP GETS ITS FACE (#3941)

Slice 136 gave the rung kick a HUD tell (#5251) — and wrote it to `hud.speed`,
the chip that mounts inside the REPLAY block ALONE, behind a play-gate that
could never be true. The wire was DEAD IN PLAY from birth (the README
slice-145 note — the one honest gap that never made #5556's polish list).
Slice 158 revives it on a properly mounted play-side chip, and it is pure
presentation: **sim.js stays byte-unchanged**, RUN_V stays 12, the `rungflow`
byte stays the sim's ONLY rung-speed word (slices 135/136's), the money laws
stay byte-identical, and the dare kick keeps its slice-156 voices — one voice
per grant, no re-cut.

**The face.** A new `hud.speedPlay` ref / `data-q="speed-play"` element
mounts INSIDE the play block: the MOUNT IS THE GATE (slice-156 doctrine) — no
screen test on the write, nothing can write a play chip while the tape plays,
and the replay chip keeps its OWN element (`data-q="speed-chip"`) and its OWN
author (`SPEED ${replaySpeed}×`) — the tape never shares a chip with the run.
Gold grammar from the replay chip (`border-white/40 bg-black/50`, `#ffd35e`),
play-chip sizing, stacked under the simmer chip (top-2) above the letters
column (top-16) — `left-3 top-8`, the one free band on the phone-safe left
edge. The write is slice 136's own rungFlash arm, re-homed: `SPEED +<k>` —
the event arm's `rungFlashTxt` word, the clamp-honest granted delta from
`rungflow` (`toFixed(2)`, never a recomputed number) — fading like hud.flash
(`Math.min(1, rungFlashT * 2)`) and self-clearing TEXT AND OPACITY on expiry,
so a stale `SPEED +k` can't ghost into the next grant. The screen-exit zero
stands where slice 136 pinned it.

**Harness.** `grindcheck`'s slice-136 law amended IN PLACE (the slice-135
amended-by-136 precedent): its HUD-tell pin swapped from the dead gate
(`hud.speed && screen === 'play'`) to the mounted play-side gate, PLUS a
zero-occurrence check on the old gate — the dead wire stays dead. The
slice-158 block adds 3 laws: source-and-site (one gate, one ON write of the
event's own word, the replay chip keeps its element AND author); the flash
fades like hud.flash and retires twice (the fade grammar, the single pdt84
decrement, lit from `rungflow` ALONE, the text+opacity clear pair, the
screen-exit zero); presentation by construction (sim never hears — no
speedPlay/speed-play byte, RUN_V 12, exactly two textContent writes and two
opacity writes, the chip mounts BETWEEN the play gate and the replay gate).
+5 mutants each proven red individually: `speedplaydead` (the write re-homed
onto the dead ref), `speedplayvanish` (the element deleted), `speedplayflat`
(the fade flattened to a constant 1), `speedplayghost` (the expiry-clear pair
deleted), `speedplaylie` (a hardcoded number). New live leg
`grindspeedface` (npm alias, advisory): LEG 1 — the untouched ?seed=7 lobby
carries NEITHER chip by structure (the mount is the gate, proven on the
page). LEG 2 — REAL KEYS: a tap starts the run, the board seats on the flat
plaza (grindmanspin's staging), ollies, lands, commits inside the grace,
holds the steer through the 360 boundary and banks ONCE THE SAMPLER HAS
HEARD `MANUAL 360` — the chip wears EXACTLY `SPEED +1.20` (the law-side gift
of the observed n, unclamped from the 6 m/s seating), idle before the grant,
the wire's roll jumps by the grant across the bank tick (friction the only
honest slack), and the clock retires the face 1.3–1.7 s after — text cleared
AND opacity 0 — while the board keeps riding. 4/4 green.

**Harness lesson — a tier name shorter than the sampling gap grades as the
tier BELOW it.** The 360 cross and the Space release can fall inside ONE
16 ms sampling gap: "the last name before the bank" read `MANUAL 180` while
the chip honestly wore `SPEED +1.20` and the wire's roll jumped the n=2
grant. The fix is not a longer wait on the rAF wire — it is waiting for the
SAMPLER's OWN record (`__sf.some(q => q.mn === 'MANUAL 360')`) before
banking, so the grade reads what the eye can read. The debug timeline that
found it was a one-off script, deleted after the fix (rule 6).

**Honest gaps left.** The chip still flashes the GRANT only — it is not a
live speedometer; a persistent speed read is a feel choice for the flagship
bar (Jon), not this slice. At the ceiling the rung grants nothing → no wire
→ no flash (slice-136's clamp honesty holds by construction). And the kick's
MAGNITUDE still rides whatever #5233 settles on — the chip reads the wire's
number without a re-cut (the slice-155/156 lesson, now carrying the face
too).
## Slice 159 — THE PEAK KISSES (#5556)

The last three presentation gaps of #5556 (#4/#5/#6), all on the existing
faces — the slice-150/153/156 doctrine holds: sim.js untouched, the voice
rides the wires the cabinet already reads, every number is the sim's own.

- **THE TIER (`KISS_T159 = 88`).** The sim arms the purse only at
  `riskTell > 0`, and the dare's own cash gate is `darePeak >= TELL_WARN`
  (40) — so a plain bank cashes at tell 40–87 while the peak's kiss needs
  its own tier above warn. The tier is a FIXED cabinet constant: the hold
  `peakHold159` is struck once per banked run off the wire (`st.riskTell`
  >= KISS_T159 → hold 1.2, else 0) and cleared on the sim's exact zero
  shape (grounded, tell 0, dare 0) — the same ladder the sim's own
  `darePeak` rides, read from the play-only wire. At the cash the cabinet
  greets the peak: ONE extra square wave (`2093 Hz`, the voice above the
  dare arm's own `if (n > 0)` guard, so nothing below the gate can hear it)
  and the green third of the flash wears a STANDALONE white `textShadow`
  (additive, `0.75 · flashT159` α, `10 + 14 · flashT159` blur) — the color
  line stays byte-identical, the glow decays with the same 1.2 s breath and
  retires at screen exit. Replay is silent by construction: `stepReplay`
  empties `tickEvents`, so the kiss voice and the glow arm can never fire on
  the playback face.
- **THE EDGE HEATS.** The bite chip's border is a live tell gauge while the
  bite is possible: `heat159 = min(1, tell / TELL_WARN)`, the border walking
  from a dim `rgba(255,209,102,0.25)` to a full `0.25 + 0.75 · heat` amber
  with the matching shadow — the chip itself warns before the groan does.
  The play-only coach block reads `st.riskTell` (never the replay's wire),
  and the edge resets flat at both non-bite sites, so a chip without a bite
  never wears a number it did not earn.
- **THE PROXIMITY TICK.** Approaching a bite seat now has a heartbeat: in
  the band `PROX_T159 = 30` (under warn), one soft `220 Hz` sine per
  approach, latched groan-style and re-armed only at `<= PROX_T159 / 2` —
  a hold never re-fires it, and pop-to-plaza (tell 0) re-arms it for the
  next approach. The tick is otherwise unobservable (no event, no voice
  slot), so `proxTicks159` drains through `kissVoices` — the counter is the
  proof channel, not the game.
- **THE WALK-BY CARD.** The attract's first coach card now carries the hunt
  nudge `THE DECKEDGE · LIP PAY 1.9 — HUNT IT` — the same text the hunt
  card sells, so the lobby teaches the prize before a single byte of play.
  (The hunt card itself is untouched; the nudge rides the card the lobby
  already mounts.)

Harness: `grindcheck` +2 laws (source-and-site + presentation-by-construction:
the tier constant struck once off the wire and cleared on the zero shape;
the voice inside the dare arm's `n > 0` guard;
the glow arm standalone on `dare:` with the full hold-clear line verbatim;
the edge heat bounded by the tell and flat at both non-bite sites; the tick
latched, banded and re-armed at half) +7 mutants each proven red:
`kissflat` (the voice gone), `kissdeaf` (the guard inverted), `holdstale`
(the clear removed — the glow outlives the run), `proxmute` (the tick
removed), `edgeflat` (the heat frozen), `cardblind` (the nudge removed),
`glowghost` (the glow arm riding any event). `grindkiss` (new, `npm run
grindkiss`) is the live page's four legs: the walk-by nudge rides the hunt
card before play; the chip edge heats 0.682 → 0.980 across two tells (the
ordering is the tell's own); the proximity tick fires once per approach and
stays silent on a hold, re-arming after a full drop; bal 0.9 (tell 70) cashes
SILENT (empty `textShadow`, kisses 0) while bal 1.14 (tell 89) cashes with
the glow at α 0.886 and kisses 1. 7/7 green.

**Honest gaps left.** ~~The tier rides a FIXED 88, not a rung the run earns —
the sim exports no per-seat peak beyond `riskTell`, so a moving tier would
be the cabinet inventing a ladder the sim never offered (same restraint as
slice-155's speed chip).~~ — **closed by slice 160** (the premise was wrong:
the sim HAS exported a per-seat ceiling all along — `grindRisk` (sim.js
1893), the tell a balanced hold earns at full lip time, on the wire for
slice-145's risk chip. The rung rides that export — the cabinet stopped
inventing nothing and started listening. See slice 160 below).
~~The kiss voice is ONE tone, not a chord — the
cabinet's voice budget per frame stays the dare arm's, and the kiss is the
peak's, not a second instrument.~~ — **closed by slice 161** (#5615: the
budget premise was superseded — the arm already plays four tones on a tier
bank, so the two-strike C7→C8 octave stack sits inside its own footprint;
see slice 161 below). And the edge heat reads the LIVE tell, not
the banked peak: a seat that heats and then bails cools with the tell, which
is the chip's contract (it warns of the rail in front of you, not the one
you rode).

One harness law of this pass, recorded for the next lane: the tier window
is `STALL_BAIL = 1.15`'s — bal |1.1244, 1.15| is the only stall window that
reaches the 88 tier without the sim's own bail firing first (tell 88–90).
And the flash's breath outlives the cash by ~1.2 s: a leg that reads a flash
after a previous bank must wait the death first (opacity < 0.1) or it grades
the stale one — `grindkiss`'s LEG 3 carries the guard.

## Slice 160 — THE PEAK EARNS ITS TIER (#3941 STEER)

Slice-159's gap #1, closed: the kiss tier stops being the fixed 88 and rides
the rung the RUN earns. The doctrine holds — sim.js byte-identical, the
cabinet-only, every number the sim's own.

- **THE CEILING WAS ALWAYS ON THE WIRE.** `grindRisk` (sim.js 1893) is the
  tell a BALANCED hold earns on this seat at full lip time —
  `(s.grind || s.stall) ? round((lipPay(s.y) - 1) × 100) : 0`. Slice-145's
  risk chip already read it; slice-159's honest gap claimed the sim offered
  no per-seat ladder, and that premise was wrong. The ceilings: deckedge 90,
  roof 67 (lipPay 1.673 at the roof seat — the old "roof ~77" note was
  stale), ledge 22, plaza 0.
- **THE RUNG.** `ceilHold160` mirrors the wire's `grindRisk` in the SAME tick
  that writes `peakHold159` — the ceiling of the seat the ride actually held,
  paired with the peak, never split — and clears on the sim's exact zero
  shape. The tier is `kissTier160 = min(KISS_T159, round(88/90 × ceilHold160))`:
  the denominator 90 is deckedge's empirical ceiling (grindkiss seats it at
  bal 0.3/0.5/0.9/1.14 → tell 23/39/70/89), so a perfect deckedge ride still
  earns the SAME tier the old fixed rule gave (88) — the cap keeps the law
  strictly additive, no steel kiss gets harder — while the roof (ceiling 67)
  earns 66, exactly the depth a 1.14-balanced roof seat pays
  (`min(1, 1.14/1.15) × 67 = 66`), and the ledge (22) earns nothing a
  warn-gated `darePeak` would ever tag.
- **THE GUARD.** Both readers (the voice arm, the glow arm) carry
  `peakHold159 > 0 &&` — the sim only tags `darePeak` above TELL_WARN, so a
  zero ceiling means no peak and no rung: never a kiss for free. The old bare
  reads (`peakHold159 >= KISS_T159`) are gone file-wide — pinned at ZERO
  occurrences, so neither reader can fall back to the fixed tier.
- **WHAT THE PLAYER HEARS.** The deckedge is unchanged (tier 88, bal 1.14
  pays). The roof's best line — bal 1.14, tell 66 — was dead code under the
  fixed rule (66 < 88, a kiss the physics could never reach); now it kisses.
  A cheaper steel earns a cheaper rung, and the rung is the law.

Harness: `grindcheck` slice-159 pins AMENDED IN PLACE (the hold line, the
clear line and both readers now carry the pair — the slice-158-amended-136
precedent; its `kissflat`/`holdstale` mutants re-anchored and still caught) +
a slice-160 law block (source-and-site + presentation-by-construction: the
fraction once, the mirror once, the tier ONE function off the old constant,
the ceiling paired in the same tick and cleared on the same shape, both
readers behind the no-free-kiss guard, the old bare reads at zero, the sim
carrying no rung locals and the cab writing no `s.grindRisk`) +6 mutants each
proven red individually: `ceildead` (the ceiling zeroed), `tierflat` (the
tier back to the fixed cap), `pairpeak` (the ceiling paired with the PEAK
instead of the ceiling — the rung becomes the tell), `ceilstale` (the pair's
clear split — the ceiling outlives the ride), `tierzero` (the voice arm's
guard dropped), `fracdrift` (88/90 → 88/91 — the denominator drifts off the
empirical ceiling). `grindkiss` grows LEG 4/5: the roof at bal 0.9 (tell 52,
over warn, UNDER 66) cashes SILENT; the roof at bal 1.14 (tell 66 = the
earned tier, α 0.894) cashes with the glow and kisses 1. 9/9 green. The
full RULES mutant sweep belongs to nightly (slice-142 precedent).

**Honest gaps left.** ~~The rung reads the seat's ceiling, not the ride's
skill: a bal-0.3 hold on the deckedge still banks peak 23 against ceiling 90
and pays nothing — correct (the tier is a deep-hold prize), but the rung
says nothing about HOW the peak was earned.~~ — **closed by slice 162** (the
rung speaks the fraction; see below). ~~And the kiss voice is still ONE
tone, not a chord — slice-159's gap #2, untouched here (voice budget per
frame stays the dare arm's).~~ — **closed by slice 161** (the C7→C8 octave
stack; see below).

One harness law of this pass, recorded for the next lane: the tell at any
bal is `round(min(1, |bal|/1.15) × grindRisk)` at ANY rt (the armStall hook
seats any rail id at any balance — `armStall('roof', 1.14)` is the whole
roof-kiss leg), so a roof leg needs NO ramp wait: tell 66 lands on the first
stall tick and `riskTell >= 60` is the whole wait. And the denominator is
EMPIRICAL, not derived: 90 is deckedge's measured ceiling, so a drift in
it (the `fracdrift` mutant) is a drift in the law — pin the literal.

## Slice 161 — THE KISS ANSWERS IN OCTAVES (#5615)

Slice-159's gap #2, closed: the tier kiss stops being ONE tone and becomes a
chord. The doctrine holds — sim.js byte-identical, cabinet-only, the glow
arm untouched, every number the sim's own.

- **THE OCTAVE STACK.** The kiss was one C7 square wave (`2093 Hz` at the
  dare arm's 0.14 landing) — thinner than the three-tone bank it crowns
  (C6/E6/G6 = 1046/1318/1568 at 0/0.07/0.14). It is now TWO strikes: C7
  unchanged at 0.14, plus C8 — `4186 Hz`, exactly 2× the root — one 0.09
  arpeggio step later at 0.23. The 0.09 spacing is the file's own
  (`chal:done` and `gems:all` both arpeggiate at `i * 0.09`), and the voice
  class is the kiss's own: 'square', 0.12 s, `0.05 · vs`. The tier bank now
  sounds five tones on the dare arm (chord 3 + kiss 2) — inside the arm's own
  footprint: it already played four on a tier bank.
- **WHY AN OCTAVE, NOT A FIFTH.** The issue offered "the C7 plus its octave
  (C8) or a fifth". The dare chord is a pure C triad and the kiss was already
  "C7, one octave over its root" — the C6→C7→C8 ladder keeps the chord pure
  C and makes the peak literally an octave brighter. A fifth (G7) would drag
  a new pitch class into the chord.
- **ONE KISS, ONE COUNT.** `kisses159 += 1` still counts ONCE per kiss — the
  chord is one kiss, not two. The counter shape never moves, so `grindkiss`'
  legs never move either (they count voices, never hear them — the issue's
  own contract for this slice).

Harness: `grindcheck` slice-159/160 pins AMENDED IN PLACE — the kiss voice
line now carries both strikes (the slice-158-amended-136 / slice-160
precedent; both law texts carry the amendment note), `kissdeaf` re-anchored
to deafen BOTH strikes, and a new `kissmono` mutant (the C8 strike removed —
the chord collapses to one tone) registered in RULES. Each caught red
individually: `kissmono`, `kissdeaf`, `kissflat`. `grindkiss` unchanged — 9/9
green with the chord on. The full RULES mutant sweep belongs to nightly
(slice-142 precedent).

**Honest gaps left.** ~~The rung reads the seat's ceiling, not the ride's
skill (slice-160's gap #1, still open): a bal-0.3 hold banks peak 23 against
ceiling 90 and pays nothing — correct (the tier is a deep-hold prize), but
the rung says nothing about HOW the peak was earned.~~ — **closed by slice
162** (the rung speaks the fraction; see below). And the edge heat reads
the LIVE tell, not the banked peak — that one is the chip's contract (it
warns of the rail in front of you), not a gap.

One harness law of this pass, recorded for the next lane: the kiss line is
pinned VERBATIM IN TWO law blocks (slice-159 and slice-160) — a voice change
must ride both amendments in one commit or the suite goes red on the block
you forgot. And scope any rename to the block, then diff against the base: a
global slice-number replace is a hazard (slice-159's own lesson).

## Slice 162 — THE RUNG SPEAKS THE FRACTION (#3941 STEER)

Slice-160's honest gap #1, closed: the rung said nothing about HOW the peak
was earned — a bal-0.3 hold on the deckedge banks peak 23 against ceiling 90
and pays nothing (correct: the tier is a deep-hold prize), and the screen
never named the depth. Now the money chip's RISK voice speaks the pair the
cabinet already keeps. The doctrine holds — sim.js byte-identical,
cabinet-only, the tier rule untouched, every number the sim's own.

- **THE FRACTION.** `frac162` is ONE declaration off the same-tick pair:
  `peakHold159/ceilHold160` — the ride's earned depth over the seat's
  ceiling (the mirrors slice 159/160 already keep: `peakHold159` tracks the
  wire's `riskTell`, `ceilHold160` the wire's `grindRisk`, written in the
  SAME tick, cleared on the sim's exact zero shape). Read = commit: deckedge
  at bal 0.3 reads `23/90`, at bal 1.14 `89/90`; the roof reads `…/67`. The
  player finally sees the depth the tier will judge.
- **THE OWN GATE.** The fraction rides its OWN gate (`peakHold159 > 0 &&
  ceilHold160 > 0`), not the chain's — a pure hold pays trickle without
  naming a trick (the stall's `chainPts +=` at sim.js 1379 bypasses
  addTrick), so `chain` stays 0 exactly when the deep-hold prize's scenario
  is live, and the chain-gated pill would be mute at the one moment the
  depth matters. The chip speaks two shapes: with a chain, `N PTS RISK ×1.9
  · 23/90` (slice-145's suffix byte-identical, the fraction appended on the
  file's own `·` separator); without, `RISK 23/90` instead of silence.
- **PLAZA STAYS BARE.** Plaza steel can never speak the fraction: grindRisk
  0 → no tell → no peak → the pair gate never opens. Bare `N PTS` stays
  byte-exact (slice-145's law), and the chain-0 silence stays for every seat
  that pays nothing.
- **THE TIER IS UNTOUCHED.** The fraction is the tell, not the law —
  `kissTier160` and both readers keep slice-160/161's pins byte-identical.
  The hold survives the air (slice 159), so the fraction rides the pop too:
  the banked peak is the number the landing will judge, and the chip keeps
  speaking it until the sim's exact zero shape clears the pair.

Harness: `grindcheck` grows a slice-162 law block — source-and-site (the
fraction ONE declaration off the pair, the chip line pinned whole with
slice-145's RISK ×N.N suffix byte-identical inside it, the pair gate carrying
BOTH mirrors) + presentation-by-construction (sim.js carries no frac162, the
cab writes no `s.grindRisk`, kissTier160's pin stands, RUN_V stays 12, the
hot green stays the flash's) — and 4 mutants each proven red individually:
`fracmissing` (the chip reverts to slice-145 — the rung silent again),
`fracswap` (ceiling over peak — the fraction inverts), `fracchain` (the
fraction gated on the chain — mute on the pure hold, the gap re-opened),
`fracdeaf` (the chain-0 branch falls silent — the deep-hold scenario mute).
The full RULES mutant sweep belongs to nightly (slice-142 precedent).

**Honest gaps left.** ~~The fraction names the ceiling, not the rung that
pays: `kissTier160` is 88/90 × ceiling, so a bal-1.14 deckedge ride reads
`89/90` while the kiss wants 88 — the last unit is the cap's shadow, and the
chip does not say which side of the rung the pair sits on.~~ — **closed by
slice 163 below** (the denominator became `kissTier160()` — the chip now
speaks the rung that pays).

One harness law of this pass, recorded for the next lane: the money chip is
CHAIN-GATED (`st.chain > 0`), and a pure hold never names a trick — the
trickle pays `chainPts` directly (sim.js 1379) without addTrick — so any
voice that must speak during a hold needs its OWN gate, or it is mute
exactly when the hold is the game. And the chip's DOM text has no QA pin
(`data-q="pts"` is read by the spark probe, never asserted) — a shape change
rides the source pins alone.

## Slice 163 — THE FRACTION NAMES THE RUNG (#3941)

Slice-162's own honest gap, closed: the fraction named the CEILING
(`peakHold159/ceilHold160`), not the rung that pays — so a bal-1.14
deckedge ride read `89/90` while the kiss wants 88, and the chip could not
say which side of the rung the banked peak sat on. The denominator is now
`kissTier160()` — the very rung the kiss is judged against — so the chip
speaks `23/88` UNDER the rung and `89/88` OVER it at a glance. The doctrine
holds: sim.js byte-identical, cabinet-only, the tier rule and both readers
untouched (the fraction is the tell, not the law).

- **THE RUNG THAT PAYS.** `frac163` is the same one declaration off the
  same-tick pair, but the denominator is the rung: `peakHold159/kissTier160()`
  — the ride's earned depth over the number the kiss actually judges. Read =
  commit: deckedge bal 0.3 reads `23/88` (UNDER the rung, pays nothing —
  correct: the tier is a deep-hold prize), bal 1.14 reads `89/88` (OVER the
  rung, the kiss pays); the roof reads `…/66` (its own earned rung); the
  ledge's rung IS its ceiling (round(88/90 × 22) = 22), so its numbers never
  move. The player finally sees which side of the rung the pair sits on.
- **THE GATE IS UNTOUCHED.** The fraction still rides its OWN gate
  (`peakHold159 > 0 && ceilHold160 > 0`), not the chain's — the pair gate
  carries BOTH mirrors exactly as slice 162 pinned it. Plaza steel can never
  speak it (grindRisk 0 → no tell → no peak → the gate never opens): bare
  `N PTS` stays byte-exact. The denominator never reads 0 while the gate is
  open (ceil ≥ 1 → tier ≥ 1), so the fraction is always a real pair.
- **THE TIER IS UNTOUCHED.** `kissTier160` and both readers — the voice
  arm's chord gate and the glow arm — keep slice-160/161's pins
  byte-identical. Renaming the readout's denominator adds nothing to the sim
  or the sim's privacy: the fraction is still the tell, not the law.

Harness: the slice-162 grindcheck pins were amended IN PLACE (the
slice-160/161 precedent — the denominator, the law texts, and the numbers
all moved to `frac163`/`kissTier160()`), and a slice-163 law block grew —
source-and-site (the fraction ONE declaration off the rung, the chip line
pinned whole with slice-145's RISK ×N.N suffix byte-identical inside it, the
pair gate carrying BOTH mirrors) + presentation-by-construction (sim.js
carries no frac163, the cab writes no `s.grindRisk`, kissTier160's pin
stands, RUN_V stays 12, the hot green stays the flash's). Three mutants each
proven red individually: `ceilback` (the denominator reverts to the ceiling —
slice-162's gap re-opened), `rungflat` (the denominator is the FIXED 88 —
the roof's earned rung goes mute), `rungopen` (the pair gate drops the
ceiling mirror — the fraction can speak on a peak with no rung). The four
slice-162 mutants (`fracmissing`/`fracswap`/`fracchain`/`fracdeaf`) were
re-anchored to the renamed text and re-proven red. The full RULES mutant
sweep belongs to nightly (slice-142 precedent).

One-off DOM proof (not a permanent check — the chip's DOM text has no QA pin,
slice-162's law): `armStall` seats each rail at a held balance, the sim's own
tell settles, and `[data-q="pts"]` is read back — deckedge bal 0.3 →
`RISK 23/88` (chain-0 form, UNDER), deckedge bal 1.14 → `… RISK ×1.9 ·
89/88` (chain form, OVER), roof bal 1.14 → `… RISK ×1.7 · 66/66` (its own
rung), plaza popped → bare `N PTS` (no fraction). All four pass.

**Honest gaps left.** The fraction names the rung of the RUN'S MAX pair —
not of the current seat. A run that banks the deckedge peak (89) and then
rides the roof (tell 66, under the banked peak) still reads `89/88`: the
chip speaks the very pair the kiss will judge — the same pair the voice arm
and the glow arm read, and slice 159's law keeps it alive through the air —
but it never names the RAIL the number came from, and a later seat's
shallower depth goes unsaid while the deeper bank stands. The player who
wants the seat's name reads the hunt card, not the chip. (The pair is the
run's, per the sim's own clear shape — the gap is the readout's, not the
law.) And the rung is named by NUMBER, not by word: `89/88` says the peak
tops the rung, but the chip never speaks the word "kiss" — the kiss is
still answered in sound and light, never in text. (The chip speaks depth;
the kiss answers in octaves — slice 161's law.)

## Slice 164 — THE FRACTION NAMES ITS SEAT (#3941)

Slice-163's own honest gap #1, closed: the fraction named the rung the RUN'S
MAX pair sat on, but never the RAIL the number came from — a run that banked
the deckedge peak and then rode the roof read `89/88` with the seat going
unsaid, and the player who wanted the name read the hunt card, not the chip.
The fraction's tail now carries the rail id: `89/88 DECKEDGE`, `…/66 ROOF`,
`…/22 LEDGE`. The doctrine holds: sim.js byte-identical, cabinet-only, and
the slice-159/160 pins stay byte-identical — the seat rides as SEPARATE
statements around the bank's own peak and clear lines, never inside them.

- **THE SEAT THAT NAMES.** `seat164` is ONE local, recorded on the bank's OWN
  update tick: the gate `const src164 = (vst.riskTell || 0) > peakHold159 ?
  (sim.grind || sim.stall) : null` rides the SAME comparison the bank mirrors,
  so a later shallower tell on another rail NEVER overwrites the deeper
  seat's name (the comparison is strict — the FIRST rail to bank the run's
  max keeps the seat). The read is the park's own table
  (`RAILS[src164.ri].id`, the same lookup the steel lines price by) off the
  live sim's grind/stall latch — stateOf carries no rail index, so a replay
  wire with no latch reads null and stays silent rather than lie. The
  declaration carries it behind the SAME pair gate, uppercased after the
  rung: chain-0 `RISK 89/88 DECKEDGE`, chain `N PTS RISK ×1.9 · 89/88
  DECKEDGE`. Plaza can never speak a seat (grindRisk 0 → no tell → no peak →
  no update): bare `N PTS` stays byte-exact.
- **THE NAME DIES WITH THE NUMBER.** `if (peakHold159 === 0) seat164 = ''` —
  the bank's own zero takes the seat with it, so a quiet pair never carries a
  stale seat. The tie law proved in BOTH directions by DOM: the pop is a
  clean exit (the dare survives it — slice-159's law keeps the fraction
  riding the pop too), so the bank lives and the seat rides; the bail's
  consumption burns the dare, the clear shape zeroes the bank on settle, and
  the name dies with the number. No third surface: the seat rides INSIDE the
  fraction, never on a new chip line.
- **THE TIER IS UNTOUCHED.** `kissTier160` and both readers keep
  slice-160/161's pins byte-identical; the peak and clear lines of
  slice-159/160 stay byte-identical (the seat is statements AROUND them).
  Naming the seat adds nothing to the sim or the sim's privacy — the sim
  keeps authorising the wire (riskTell, grindRisk), the cabinet only names
  the rail it already sits on.

Harness: the slice-162/163 grindcheck pins were amended IN PLACE (the
declaration now carries the seat tail; the full-declaration pins for both
slices moved to the seat-carrying text), and a slice-164 law block grew —
source-and-site (the seat ONE local, the gate on the bank's own tick, the
RAILS-table read, the death keyed to the bank's zero, the declaration and
the chip line pinned whole) + presentation-by-construction (sim.js carries
no seat164/src164, the cab writes no `s.grindRisk`, the tier rule stands,
RUN_V stays 12, #6bff5e stays the flash's). Four mutants each proven red
individually: `seatmissing` (the declaration drops the seat tail — slice-163's
gap re-opened), `seatstale` (the death is disarmed — a quiet pair carries a
stale name), `seatsteal` (the gate reads the latch every tick — a shallower
tell steals the deeper seat), `seatlower` (the read is the fixed RAILS[0] —
every seat is plaza). The three slice-163 mutants (`fracswap`/`ceilback`/
`rungflat`) were re-anchored to the backtick-free substring
`${peakHold159}/${kissTier160()}` (the declaration grew a nested template,
which broke their old backtick-anchored strings) and re-proven red. The full
RULES mutant sweep belongs to nightly (slice-142 precedent).

One-off DOM proof (not a permanent check — the chip's DOM text has no QA pin,
slice-162/163's law): `armStall` seats each rail at a held balance, the sim's
own tell settles, and `[data-q="pts"]` is read back — plaza bal 1.14 → bare
silence (no tell, no seat); deckedge bal 0.3 → `RISK 23/88 DECKEDGE`; roof
bal 1.14 → `RISK 66/66 ROOF`; ledge bal 1.14 → `RISK 66/66 ROOF` (the
shallower tell does NOT move the deeper seat); deckedge bal 1.14 → `RISK
89/88 DECKEDGE`; pop + settle → the fraction AND the seat ride (bank lives,
dare pending); bail (re-arm past STALL_BAIL) + settle → the chip goes bare
(bank zeroed, seat died with the number). Seven checks, all pass, zero page
errors.

**Honest gaps left.** The seat names the rail the NUMBER came from — the run's
max tell, banked by the FIRST rail to reach it — not the rider's CURRENT
seat: a run that banked the deckedge peak (89) and then rides the roof still
reads `…/66 ROOF` only if the roof's tell banks a NEW max; under the banked
peak it reads `89/88 DECKEDGE` while the rider sits on the roof. That is the
same run-pair law slice 159 pins (the chip speaks the very pair the kiss will
judge), and the gap is the readout's, not the law — the player who wants the
CURRENT rail still reads the hunt card. And the chip still never speaks the
word "kiss": the rung is named by NUMBER, never in text (slice-161's law —
the kiss answers in octaves, the chip speaks depth).

## Slice 165 — THE HUD STEPS OFF THE WOOD (#3941)

The defect class #5160 fixed for Boulder Dash, the flagship's own late copy:
the stage root was `fixed inset-0`, so at ≥1200px GameChrome's woodgrain side
boards (z-[45], RAIL_W 124px) sat ON TOP of the canvas's outer wall columns
AND of every edge-pinned chip — the right column read `STA…` under the wood,
the left column under its board. And at EVERY width the chrome's top-right
stack (PAUSE 0.75rem, PADS 2.75rem, fixed, z-[60]) owned the band where the
right column's top-2/top-10/top-[4.4rem] chips live, with ARCADE/FEEDBACK
owning the same band on the left; on touch phones (#885) the site's
JALFERN.COM mark joined the top-CENTRE band under the run clock. The slice is
pure geometry: sim.js byte-identical — geometry is the cabinet's alone.

- **THE ROOT INSETS PAST THE BOARDS.** The ONE stage div that carries
  `ref={stageRef}` pins BOTH edges to the width the shell publishes:
  `style={{ left: 'var(--rail-w, 0px)', right: 'var(--rail-w, 0px)' }}`. The
  SSX/Contra/BoulderDash move — the root is `fixed`, so it escapes every
  ancestor box, and insetting it stops the wood eating the canvas's outer
  wall columns while every absolute chip inside (right-3 / left-3) follows
  the inset for free. Below the rail line the var answers 0px: a
  byte-identical edge-free frame.
- **THE COLUMNS YIELD THE CHROME BAND.** The top band belongs to the chrome
  until the wood arrives: PAUSE and PADS are fixed top-right at EVERY width,
  so below the rail line the right column's stage/chal/spot chips start under
  them at 4.75/6.75/8.625rem (the sibling-game pill band Asteroids/Joust/QBert
  use), riding the safe-area inset like they do, and take the tight band back
  (top-2/top-10/top-[4.4rem]) at `min-[1200px]:` — RAIL_MQ's own line, read
  from GameChrome by the check, not a hand-mirrored constant. The left column
  does the same for ARCADE/FEEDBACK: simmer 4.75, speed-play 6.25, letters
  8.25rem, each beside its min-[1200px] restore (top-2/top-8/top-16).
- **THE CLOCK YIELDS THE MARK BAND.** On touch phones (#885's MQ:
  `(max-width:480px) and (pointer:coarse)`) the site mark moves to the
  top-centre band — right where the run clock lives — so the clock carries
  one arbitrary media variant dropping it below the mark
  (`[@media(pointer:coarse)_and_(max-width:480px)]:top-[calc(3.5rem+var(--sat,0px))]`,
  mark bottom ≈ 52px + sat). Everywhere else the clock stays top-2.

Harness: a slice-165 law block grew — source-and-site (the stage root pins
both edges once each; the six chip lines pin their drop top + min-[1200px]
restore whole; the clock's media variant pins once; RAIL_MQ is read from
GameChrome and must be 1200; `min-[1200px]:` counts exactly 6) +
presentation-by-construction (sim.js carries no `--rail-w` byte, the chips
keep their ONE data-q each — the speed-play pin rides the element's attribute
pair because slice-158's comment quotes the string too — the money chip line
and fraction declaration stay byte-identical, slice-164's pins still read,
RUN_V stays 12, #6bff5e stays the flash's). Five mutants each proven red
individually: `railignore` (the root drops the inset — the wood eats the
frame again), `railhalf` (only the left edge insets — the right column still
reads under the wood), `chromeclip` (the stage chip returns to top-2 — PAUSE
eats it), `leftrail` (the letters column returns to top-16 — FEEDBACK eats
it), `clockloud` (the media variant drops — the clock sits under the mark on
phones). The full RULES mutant sweep belongs to nightly (slice-142 precedent).

One-off geometry proof (not a permanent check — chip geometry has no QA pin,
slice-162/163's law): 36 checks across four viewports. 1280×720 and
1920×1080 with the boards up: the canvas AND all six chips sit between the
boards (every right chip's right edge left of the right board, every left
chip right of the left board). 900×700 and 390×844+touch with the chrome
stack up: all six chips below the chrome stack (each chip's top at or past
the PAUSE/PADS band), the phone's clock below the mark band, zero page
errors. Screenshots at both pairs confirm by eye.

**Honest gaps left.** The bottom-left score column still lives under the
touch pads on phones — by design (the pads own the bottom band, the score
reads through the gap); moving it is a feel choice, not a defect. The chip
columns below the rail line sit UNDER the chrome's fixed pills rather than
beside them: at narrow widths the chrome stack is simply wider than the
game's edge band, so yielding is the only honest move — the tight band comes
back exactly where the wood does. And the inset assumes the shell keeps
publishing `--rail-w` on the same 1200px line; a shell that renames or moves
the line would need this slice's pins amended with it (the check reads RAIL_MQ
from GameChrome, so it turns red before the frame does).

## Slice 166 — THE LADDER GROWS (#3941)

Jon's #3941 ask is a career deep enough to come back to; the ladder shipped
at three rungs (slice 7) and the honest-gap ladder above had run out of
builder-side moves. This slice grows it to FIVE: RUSH HOUR (90s) and
OVERTIME (80s) continue the descending clock (120/110/100 → 90/80) and
recombine the SAME verbs the earlier slices built into ×2/×3 targets. Zero
new sim state — all six new objective ids gate counters the sim already
keeps (specialCount, revCount, railGrabCnt, swTrickCnt, stallCnt, megaCnt) —
so RUN_V stays 12 and the pack, replay wire and hash are frozen by
construction. The stage layer is rules, not terrain: park.js is
byte-identical, stage 0's tour is byte-identical (slice 7's law still
reads), and the lobby picker, unlock chain and stage chip are all generic
over `STAGES.length` — the two new rungs ride the existing cabinet wiring
without one line of index.jsx changing.

- **THE TWO NEW RUNGS.** RUSH HOUR (90s, THE TRAFFIC LINE): spell ×2 (800)
  → revert ×3 (1200) → rail grab ×2 (1600) — the basin verbs grown.
  OVERTIME (80s, THE FULL LINE): switch ×3 (1000) → stall ×3 (1400) →
  mega ×3 (1800) — the mega verbs tripled. The crown stays 1500 raw at
  every rung; the bonuses stay RAW outside pay() (slice 3's law, re-proved
  at the new rungs by the same sequential shape).
- **NEW GATES, OLD COUNTERS.** OBJ_TARGETS grows six ids; objCount maps
  each to a counter that already exists. The sequential law (only the
  ACTIVE objective closes), the no-traps law (banked progress survives) and
  the one-tour-per-run law are unchanged — the new rungs ride them.
- **Harness:** the stage laws re-anchor (five stages, clocks 90/80 pinned,
  junk `5` joins the clamp list, the stage-0-is-the-tour pin stays
  byte-identical) and two scenario proofs join: RUSH HOUR banks grab×2 +
  revert×2 BEHIND the open spell×2 (nothing closes until the spell lands —
  then the second lift closes the spell, the third flow's landing closes
  the reverts, the third grab's drop closes the rail, each rung on its own
  completing tick) and OVERTIME rides switch×3 → stall×3 → mega×3,
  sequential all the way, crowning once. The chip-honesty pin grows (OVERTIME
  opens on SWITCH ×3 0/3). SK's toolkit grows with the rungs: a `flow`
  driver (the pipe-wall Revert shape, reading only its own cast's events and
  shedding the spell's half-time like every teleport), `spell` now waits for
  ONE MORE special than the count at call time, and `revCount` joins the
  tour knob. Mutants `stage` and `tour` still go red (7 and 8 failures).

**Honest gaps left.** The browser stagesc leg replays rungs 1-2 only;
extending its replay scripts to 3-4 is replay-script work, and the sim-side
proofs above are deterministic while the UI path is generic over
STAGES.length (the stage-2 chip/unlock pins already prove that path). The
planner-bot witness still proves winnability on rung 0 — whether a human
(or the bot) can close switch×3 + stall×3 + mega×3 inside OVERTIME's 80s
is a FEEL question, Jon's gate; the harness proves the verbs close, not
that the clock is kind. And the rungs ship with the existing stage-chip /
lobby text only — no new art or audio (the polish pass, #5655, owns that
surface).

## The speed is felt as speed — the HUD streak field (#3941 slice 167, #5668)

**The gap.** SSX (PS2, 2000) sells velocity with radial streaks, FOV stretch,
edge motion blur and camera pull-back. GrindCity had two of the five: the ride
lens opens with speed (slice 138, `FOV_RIDE`·`rideJuice`) and the pay tick
throws a spark fan (slice 136) — but between grants the board's only speed
tell was the chip number. Slice 166's increment D (HUD speed streaks) was
dropped unproven; #5668 round 2 lands it with the proof attached.

**The law (cabinet-only — sim.js byte-identical, RUN_V 12).**

- **The field.** 18 thin white rays (`data-q="speed-streak"`) radiating from
  the vanishing point, golden-angle spaced (137.508°) with a fixed-hash alpha
  ladder — no random byte, so the field is deterministic across reloads. Each
  ray cycles inner→outer on a flow clock; a sine envelope fades it in and out
  of the journey so nothing pops at either end.
- **The gate.** `STREAK_V0 = 8.5` m/s — exactly where `rideJuice` saturates
  (`RIDE_FAST`), so the streaks are the NEXT tell, not a duplicate of the
  lens — to `STREAK_V1 = 11.0`, a breath under MAXV (11.5). The gate eases
  0.1/frame like `visTuck`: the rider tucks first (the TUCK band runs
  7.0→10.5), then the world starts to blur past. Rays stretch with the gate
  (`scaleX` 0.6→2.1) and brighten with it.
- **The clock.** The flow ticks on the presentation delta
  (`pdt84 · (0.35 + 1.9·visStreak)` cycles/s), so pause freezes the field
  mid-air like every other presentation channel. Idle writes ONE byte — the
  container gate — and the rays keep their last frame underneath, invisible.
- **MOUNT IS THE GATE** (slice-156 doctrine): the field lives inside the
  `screen === 'play'` fragment, so the lobby and the tape keep their clean
  frames; no screen test guards its writes.
- **Geometry coexists by construction** (#5668's order: geometry first). The
  field is `absolute inset-0 overflow-hidden` INSIDE the stage root — slice
  165's `--rail-w` inset frames it for free and no ray can paint over the
  wood at any width. It adds no `min-[1200px]:` class, so slice 165's
  count-of-6 pin and all six chip lines read untouched; the slice-167 block
  re-pins the count at 6 in its own mutated copy. Both state probes report
  the rounded `streak` field (the tuck/bedG precedent).

**Harness.** `grindcheck` slice-167 block: three laws — source-and-site (one
mount, one Array.from over STREAK_N, the gate span, the idle gate line, the
flow line, the probe ×2), geometry coexistence (no streak byte in sim.js,
`min-[1200px]:` count still 6, the clip class once, RUN_V 12, #6bff5e still
once), and the ribbon single-source below. Four mutants — `streakloud`,
`streakflat`, `streakspill`, `streakwide` — each caught exactly one law red,
individually. The live geometry proof is a one-off (slice-162/163 law:
geometry has no QA pin, not committed) and ran 11/11: at 1280×720 with the
boards up `--rail-w` resolves 124px and the streak container's rect equals the
stage rect to the pixel (1032×720 at 124,0), computed overflow `hidden`; at
crawl the probe reads `streak` 0 with container opacity `'0'` and all 18 rays
mounted; held at 11.2 m/s the gate saturates (`streak` 1, opacity `'1'`,
16/18 rays lit past 0.05); at 390×844 the rails collapse and the container
spans the full 390px viewport; zero page exceptions. The first still of the
field read too thin to feel (2px rays, ~0.35 peak alpha over a bright sky),
so the look tuned once against the capture: 3px rays, alpha ladder 0.40→0.72,
`via-white/95` — the pins never held the look, only the strings above.

## The slice-166 polish channels, named in prose (#5668 item 4)

The three art channels of #5655 lived only in grindcheck's pins until now:

- **Ground marks** (`buildGroundMarks`, art.js): every trail ribbon hugs
  `parkHeight + lift` under its rail — the drawn park IS the ridden park —
  and the splats sit at the rail feet, pipe mids, signboards and the plaza
  middle (the flat everyone rolls through); `buildCity` gives the floor AND
  the road their normals, so the black void band under the towers is gone.
- **The pose pair** (`poseSkater`'s `tuckA` channel + `balanceOpen`, art.js):
  the auto-tuck folds slice-139's own aero law (`crouchPose`) into the same
  symmetric arm pair, and balance opens the arms on slow rolls and hard
  carves. The cabinet eases `visTuck` on the world clock beside carve (speed
  gate × carve-free gate) and the state probes report `tuck`.
- **The bed breathes** (`bedSwell`/`bedDrop`, music.js): swell is exactly 1
  at cruise (the old bed, byte for byte) and climbs with the banked chain and
  the speed; drop sits in the pocket on a slam and climbs back over the
  tumble (recovery = 1 − bailT/WRECK_T). The scheduler multiplies every
  voice by swell × drop, and the probe reports `bedG`.

## Ground wear is placed, not earned — by design (#5668 item 2)

The honest note (slice 166): the surface did NOT remember THIS run. The
trails are per-rail ribbons (the rail's own worn line — where the park
invites a grind) plus static splats; they are placed by the level, not
accumulated from what the rider actually rode. Per-run wear accumulation —
SSX leaves run history on the snow — was a real candidate (a wear texture
the session paints into, reset per run, fed by the grind/land events the sim
already emits) and stayed an OPEN GAP, named here so the choice is a
decision and not an oversight.

**CLOSED by slice 170** — THE PARK REMEMBERS lands exactly that candidate,
one layer up: vertex-alpha wear on a grid duplicate instead of a texture
(the law is below). The ribbons and splats stay: they are the park's
invitations; the wear is the rider's answer.

## trailRibbon's 1.15 m width and 0.04 lift (#5668 item 3)

The feel rationale for the two probe-tuned numbers (the issue asked for a
measured pin OR the rationale; this is the rationale, plus a single-source
pin): **width 1.15 m** is the width of a WORN LINE, not a board footprint —
the deck is 0.24 m wide, so the ribbon reads ~4.8× the deck: a polished band
hundreds of boards leave under a rail (the SSX snow plume is wider than the
skis for the same reason — it reads as displacement, not paint). **Lift
0.04 m** clears the ground's deck-grain streaks at the chase camera's graze
angle (with the material's polygonOffset −2/−2 doing the z-fighting work)
while staying far below the scale where a ribbon would read as floating; the
2.3 m splats ride at +0.045, just above the ribbon, so an overlap reads
splat-on-top. The dimensions are SINGLE-SOURCED — one call site,
`trailRibbon(rail, 1.15, 0.04)` — and a grindcheck pin (slice-167 block)
turns red first on any re-tune.

## Slice 168 — THE FINAL CARD (#3941)

(Numbering note: this rung was drafted as "slice 167" in parallel with the
HUD streak field, which main merged first as 167 (#5677). The capstone takes
the next free number, 168; nothing in the code or harness keyed on the
number.)

The ladder's capstone. Six rungs now: THE FINAL CARD (70s, THE SENTENCE
CLOSES IT — flow, steel, the line itself) crowns the descent with the card
the grammar itself teaches — flow ×2, steel ×2, and slice 21's SPOT LINE,
the genre's own sentence. The clock keeps descending (120/110/100/90/80 →
70): the descent is the ladder's identity, and 5 commits in 70s is sparser
than OVERTIME's 9 in 80s — the card, not the clock, is the difficulty.
Whether the 70s is kind is a feel call, Jon's gate (#5680; the default is
what ships). Zero new sim state: the three gates read counters and flags
the sim already keeps (revCount, railGrabCnt, spotDone — slice 21's own
once-per-run flag, the first gate that reads a FLAG, not a tally), so RUN_V
stays 12 and the pack, replay wire and hash are frozen by construction.
index.jsx stays untouched — the lobby picker, unlock chain and stage chip
are generic over `STAGES.length` (slice 166 proved that path; the sixth
rung rides it without one line changing).

- **THE CARD.** DOUBLE FLOW · 2 REVERTS (1200) → DOUBLE STEEL · 2 RAIL
  GRABS (1600) → THE SENTENCE · SPOT LINE (2000). The crown stays 1500 raw;
  the bonuses stay RAW outside pay() (slice 3's law, re-proved at the
  capstone by the same sequential shape).
- **THE SENTENCE GATE.** cardLine reads `spotDone` — grind a spot rail →
  land out → manual, all in one live chain, once per run. The no-trap law
  holds for the flag too: the sentence banks while FLOW ×2 is open and
  closes nothing until SPOT LINE's turn; spotDone never resets mid-run, so
  the banked sentence survives bails like every banked counter.
- **Harness:** the stage laws re-anchor (six stages, the 70 pinned, junk
  `5` joins the valid rungs so `6` takes the clamp list, stage-5's stamp
  pinned at 70s, the stage-0-is-the-tour pin stays byte-identical) and the
  capstone proof joins: SK grows a `sentence` driver — slice 21's own
  phase machine (roll the stairs → ollie into the pad rail → ride it out →
  land → manual), the drive that proved the sentence seed-invariant — and
  THE FINAL CARD banks the sentence behind the open FLOW ×2 (nothing
  closes), then flow ×2 → `chal:0:1200`, grab ×2 → `chal:1:1600`, and the
  banked sentence pays the moment SPOT LINE opens → `chal:2:2000` + crown
  + `stage:5:clear`, crowning once (the sentence never re-fires). The chip
  pin grows (THE FINAL CARD opens on FLOW ×2 0/2). Mutants `stage` and
  `tour` still go red (9 and 11 failures) — and the tour mutant's spotDone
  reset makes the sentence re-fire, which the crowns-once proof names.
- **park() sheds the manual grace.** #4080's MANUAL_GRACE (0.22s of
  landing grace) swallows the next verb's A-edge — an edge inside it starts
  a manual, never the ollie. RUSH HOUR's last grab was silently failing
  and passing only through its banked counter; park() now sheds manualT
  like it sheds the spell's half-time, so every driver starts neutral after
  any landing. The full suite stays green (1105) and both mutants stay
  caught.

**Honest gaps left.** The browser stagesc leg still replays rungs 1-2 only
(slice 166's remainder — replay-script work; the sim-side proofs are
deterministic and the UI path is generic over STAGES.length). The
planner-bot witness still proves winnability on rung 0 — whether a human
can land flow ×2 + grab ×2 + the full sentence inside 70s is the FEEL
question #5680 owns; the harness proves the verbs close, not that the clock
is kind. And the rung ships with the existing stage-chip / lobby text only
— no new art or audio (slice 169 picks the capstone's voice and trophy up;
the park's own art stays as it is).

## Slice 169 — THE PARK IS YOURS (#3941)

The ladder's finale. Slice 168 crowned the capstone rung, but the cabinet
stayed silent about it: `unlockStage(min(6,5))` early-returns (rung 5 is
already the top), the over card said one bare "LADDER COMPLETE" line,
nothing persisted, and the attract still told the player "THREE RUNGS" —
stale since slice 166 grew the ladder to six. The crown with no next now
answers like the crown it is.

- **THE BIT.** The stage store learns `done`: `packStages(unlocked, done)`
  writes `{v:1, unlocked, done:!!done}`, and `validStageStore` accepts the
  field as boolean-or-absent. Wire-compatible both ways — a legacy store
  without the field reads false, and a reader that predates the field
  ignores it. Junk `done` (`'x'`, `1`, `null`) refuses the whole store like
  any corruption. Zero new sim state: RUN_V stays 12, `stateOf`/`hashState`
  and the replay wire are untouched — the codec is storage, the finale is
  cabinet.
- **THE FIRST FLIP.** In the tick-events loop, a `stage:5:clear` whose
  `n` is the top rung AND `!ladderDoneRef.current` flips the bit: ref +
  state, one persist through the same codec (`packStages(unlockedRef.current,
  true)` — the only site that writes true; `unlockStage` keeps its
  `packStages(n)` shape), and the fanfare. A replayed capstone keeps the
  chal:done sting but never re-cuts — the once-gate is `ladderDoneRef`,
  exactly like spotDone's.
- **THE VOICE.** The fanfare layers over the sting the sound loop already
  owns: C-E-G-C arpeggio (square, 0.45s in), the held C-major chord
  (triangle, 0.9s in), the kiss's own C8 answer (4186 Hz sine at 1.1s), and
  the rising sweep underneath (523→2093 at 0.9s). The sting lands first;
  the fanfare rises over it. No new asset — every voice is
  `audioController.playTone`/`playSweep`, the house rule.
- **THE TROPHY.** The over card's capstone clear reads "THE PARK IS YOURS ·
  EVERY RUNG CROWNED" where the others named the rung they unlocked
  (`data-q` carries `stage-clear` vs `ladder-done` by the same `next` the
  line reads). The lobby wears a ★ prefix when done, and the top rung's
  formerly empty sub-hint speaks ("EVERY RUNG CROWNED — THE PARK IS YOURS",
  gated to the top rung, coach-card quiet). The attract rotation gains
  "THE PARK IS YOURS — EVERY RUNG CROWNED" only when done, and MESSAGES
  finally says SIX RUNGS, SIX LINES, SIX CLOCKS.
- **Harness:** the store laws re-anchor (junk `done` shapes join the refuse
  list; the legacy shape-less store stays valid) and the slice-169 block
  lands: the codec law runs against the module under test (a data-URL
  import with the rigpop pattern's park.js + levels.js rewrites), the
  finale wiring pins the flip condition, the once-gate, the persist call
  and every fanfare voice, the cabinet surface pins the trophy strings and
  the stale-line purge (no THREE RUNGS, no LADDER COMPLETE), and the sim
  discipline pin holds RUN_V at 12. Mutant `fin` (`done: !!done` →
  `done: false`) turns the codec law red — caught, 1 failure.

**Honest gaps left.** No new park art — the finale is type, ★ and sound on
surfaces that already exist; the park's own look stays as designed. The
browser stagesc leg still replays rungs 1-2 only (slice 166's remainder —
replay-script work), and the rung-5 planner witness remains the FEEL
question #5680 owns (AWAITING; the default is the 70s that ships). The
finale proof this session is the one-off browser leg: seed the store, run
the capstone, watch the bit persist and the trophy wear.

----
## Slice 170 — THE PARK REMEMBERS (#3941)

#5668 item 2's open gap, closed: the park now remembers THIS run. Every
grind, landing, stall and bail paints into the concrete beneath the board —
SSX leaves run history on the snow — and a new line wipes the slate. The
ribbons and splats (slice 166) stay: they are the park's invitations; the
wear is the rider's answer.

- **THE LAYER.** `art.buildWearLayer` duplicates the MESH grid — same
  131×131 triangulation, same winding — lifted by `WEAR_LIFT` (0.025 m,
  single-sourced from `wear.js`), so the wear hugs every slope without ever
  clipping (painted == ridden, the #638 lesson one layer up). The color
  attribute is RGBA and the alpha channel IS the wear: unlit
  `MeshBasicMaterial` with `vertexColors`, transparent, no depth write,
  polygonOffset −2/−2 (the ground marks' own recipe), DoubleSide like the
  grid it covers, `renderOrder = 2` so it draws after the ribbons. No
  texture, no upload until a tick actually changes the slate — `refresh`
  blits the alphas and flags `needsUpdate`, and the cabinet only calls it
  when `wearFromEvents` says something was painted.
- **THE LAWS.** `wear.js` is a pure module (zero dependencies, zero
  randomness — its only import is the park grid's own stride) and owns
  every number: grind lines are deck-thin (0.45 m — the rail's width plus
  a breath), manuals a touch wider (0.6 m — wheels dragging on concrete);
  landings stamp by the sim's OWN byte (`land:<vy>`, deeper AND wider per
  m/s of fall) with junk refusal under 1.0 m/s (a roll-out is not a stamp);
  stalls press small; bails are a WIDE SHALLOW wipe (1.4 m, 0.05 — the
  ground takes the rider, it does not dig). Alpha accumulates per vertex
  and saturates at exactly 1 — the park can never wear THROUGH. Lines paint
  as SEGMENTS at half-cell stride (no gaps at RUN_V 12), the latch arms and
  stamps its own point, `grind:end` disarms, and a stale anchor can never
  paint a jump between disconnected states.
- **THE FEED.** The cabinet feeds the tick's FRESH events (the same splice
  that folds the tape — never the accumulated array, or catch-up frames
  would re-fold) plus the board state `{x, z, grind, manual}`, behind the
  tape's own gate: `!attractMode && screen === 'play'`. The rival-ghost
  discipline holds — attract demos, replays and the chase never write the
  slate. Session-only: `startGame`, `resumeInto` and the harness reset each
  wipe (`wearReset` + blit); `toAttract` needs no wipe (the gate excludes
  it anyway). Zero new sim state — RUN_V stays 12, no wear byte reaches
  sim.js, and the state hash / replay wire are untouched.
- **Harness:** the slice-170 block runs the law module under test (the
  slice-169 data-URL pattern, park.js rewrite) — thin-line, saturation,
  impact/junk, wipe, arm/disarm, reset/return laws against a grid probe
  that indexes the MESH grid exactly like the layer — plus the cabinet
  wiring pins (one gated feed, three wipes, the layer beside the ground
  marks), the layer pins (the lift single-source, the material recipe, the
  RGBA attribute, the blit) and the sim discipline (RUN_V 12, no wear
  vocabulary in sim.js, wear.js imports nothing but the grid stride). Four
  mutants: `wearthin` (radius 0.45→4.5) dies on the thin-line law,
  `wearpaint` (unsaturates the clamp) on the saturation law, `wearnoreset`
  (drops the startGame wipe) on the wiring pin, `wearjunk` (soft landings
  stamp) on the impact law — all four caught, one failure each.

**Honest gaps left.** The wear is per-vertex on the 0.8 m grid — a line
reads as a run of darkened cells, not a crisp painted stroke; a texture
layer would be sharper, and the vertex route was chosen because it never
clips slopes, never uploads, and stays pure-Node testable. Wear does not
carry onto the rails themselves (steel shows no polish) and the ghost's
line is deliberately unworn (the chase is a memory, not a rider). The
browser proof this session is the one-off leg: drop in, grind the plaza
rail, land hard, bail — watch the concrete darken under the board, then
start a new line and watch it wipe clean.

----
## Slice 171 — the finale's face (#5697)

<!-- Numbering seam: this slice was built and numbered "slice 170" on its
branch; slot A's THE PARK REMEMBERS took the 170 name and merged first
(#5704), so the rebase renumbered this section to 171. Issue #5697, the PR
and the checkpoint comments all still say 170 — same work, one name. -->

Slice 169 gave the ladder a trophy in type and sound; this slice gives it a
FACE — every surface the capstone touches now wears gold, and the two
harness remainders slice 169 named are closed (browser ladder replay of all
six rungs; the rung-5 clocked witness as #5680's evidence). Presentation
only: sim.js is untouched, RUN_V stays 12, and the clock question #5680 owns
keeps its default (the witness is evidence, never a rule change).

- **THE CEREMONY.** On `stage:<n>:clear` in live play only, the cabinet
  fires the presentation trio: `burst()` now takes an optional tint (the
  gold crown wave rides the same pool, default hue byte-identical), a
  `camCut` spike, letter-glow + card-color heartbeat, and the sun flare.
  The DOM crown card (`data-q="crown-card"`) titles `RUNG n+1 CLEARED —
  NAME ✓` and, on the capstone, `★ THE PARK IS YOURS ★` over `THE FINAL
  CARD IS YOURS · EVERY RUNG CROWNED`, with a second gold wave at
  crownT ≤ 0.9. Attract and replay stay clean by construction (the card
  mounts on the clear event of the live run alone).
- **THE MONUMENT.** `buildCrownMonument()` plants a steel-gold crown over
  `CROWN_POS` in the park; the cabinet ignites it (lit beam + warm pulse)
  on the done-bit read at boot and on the first capstone flip — view-side
  only, the sim never hears about it. Dim before, lit after: the park
  itself wears the trophy.
- **THE IDENTITIES.** The lobby's top rung wears a gold `data-q="stage-final"`
  crown; in play the rung-6 chip gains the 👑 prefix and pure-gold
  `rgb(255,215,0)` (rungs 1-5 keep their slice-158 face byte-exact);
  startGame's gold motif answers the attract's crown line.
- **One pin caught the increment.** The slice-143 import re-anchor wants
  `TUCK_CARVE } from './art.js'` intact; `buildCrownMonument` had been
  appended after it. The new name now rides BEFORE the tuck laws — the
  pin's byte stands and the import reads the same.
- **Harness — the ladder leg (`grindstagesc.mjs`).** The browser ladder now
  replays ALL SIX rungs (72 checks): seeded shelf, ArrowUp climb, the
  lobby line read AFTER the climb, the real Space drop-in, the chip face
  per rung (👑 + pure gold on 6, cleared-green after), and each rung's
  close on its REAL gate — seeded via `teleport({chal:2, …})` so the
  sim's own `chalCheck` closes on the next tick (BASIN railGrab×1, MEGA
  mega×2, RUSH railGrab×2, OVERTIME mega×3, CARD spotDone). Rung 0's
  roofMega is a landing-context gate (OBJ_CTX) and `teleport` forces
  `air=false`, so the rung-0 launch rides the resume wire instead:
  `snapshot()` → `p.sim` set to the grindcheck SK roof-deck launch →
  `restore(p)`; real physics apex ≈2.7 m over MEGA_RISE 1.90, the gate
  closes on the real end-of-land `chalCheck`. Shelf persistence + the
  done-bit close the leg.
- **Harness — the rung-5 clocked witness (`grindcheck.mjs`).** A fresh
  `SK(5)` run: the planner bot (`makeBot`/`botPad`) rides ~10 world
  seconds of REAL physics — no teleports, real bails if it earns them —
  then the SK drivers close the card's three gates through the sim's own
  mechanics (`sentence()`, `flow()`×2, `grab()`×2, `fly()` to the close).
  The witness names the cost: honest=10.0s spent, left=50.2s at the crown,
  `stage:5:clear` with `timeLeft > 0`. Both checks run under every mutant
  (stage 10 red, tour 12 red — the witness's reds are the tour counter
  reset and the stage pin's ladder stall, by design). Whether a HUMAN can
  land flow ×2 + grab ×2 + the sentence inside 70s stays #5680's call;
  the generous line says the card, not the clock, is the difficulty.

----
## Slice 172 — THE STEEL REMEMBERS (#3941)

Slice 170's own honest gap, named and closed: "wear does not carry onto the
rails themselves (steel shows no polish)". SSX and THPS rails brighten where
boards have ground them — now every rail the board rides polishes, ring by
ring, and the same new line that wipes the concrete wipes the steel. The
cylinders themselves stay byte-identical; the polish is a strip hugging each
cylinder's top, invisible until this run has ground it.

- **THE LAWS.** `polish.js` is wear.js's sibling: a pure module (zero deps,
  zero randomness, no three — its only import is the park's own rail table)
  owning every number. State is one Float32Array of alpha per RAILS entry,
  a ring per `POLISH_SEG` (0.25 m) of rail, plus the line anchor. A pass
  stamps `POLISH_A` (0.20) per ring and saturates at exactly `POLISH_SAT`
  (0.9 — polished steel still reads as steel, it can never polish THROUGH);
  a line ground ~5 times reads as a mirror. Lines paint as SEGMENTS at the
  board's own stride (no gaps at RUN_V 12): `grind:start` arms the anchor
  AND stamps its own ring exactly once, `grind:end` disarms, and a stale
  anchor on another rail can only re-anchor — never paint a jump between
  disconnected states. The ring is the SAME `railClosest` projection the
  ground wear reads, so painted == ridden on the steel too (#638's lesson,
  one layer up).
- **THE LAYER.** `art.buildPolishLayers` plants one strip mesh per RAILS
  entry at the law module's own ring count (`polishRings` — POLISH_SEG
  single-sourced): a 5-point arc across the cylinder's TOP at
  `RAIL_R + POLISH_LIFT` (0.055 + 0.004 — the lift single-sourced from
  polish.js, the radius single-sourced as `RAIL_R` so a re-radius moves
  steel and polish on one line). The arc frame is world-up projected
  perpendicular to the rail axis, so the SLOPED rails (drop-in) carry their
  polish on the side the board actually rides. RGBA vertex colors with the
  alpha channel IS the polish — the wear layer's own recipe verbatim (unlit
  `MeshBasicMaterial`, transparent, no depth write, polygonOffset −2/−2,
  DoubleSide, `renderOrder = 2`), tinted `POLISH_RGB` (0.92/0.95/1.0 — a
  bright cool white over the 0xb8bec6 base). `refresh` blits the per-rail
  alphas into each strip's alpha channel; the cabinet only calls it when
  `polishFromEvents` says the steel changed.
- **THE FEED.** The cabinet feeds the same fresh-events splice behind the
  tape's own gate (`!attractMode && screen === 'play'`) — the rival-ghost
  discipline holds, attract demos and replays never write the steel — with
  ONE new byte: `rail: sim.grind ? sim.grind.ri : null`, the sim's OWN latch
  index, never a new sim field. Session-only: `startGame`, `resumeInto` and
  the harness reset each wipe (`polishReset` + blit) beside their wearReset.
  Zero new sim state — RUN_V stays 12, no polish vocabulary reaches sim.js,
  the state hash / replay wire untouched.
- **One pin grew up.** Slice 170's layer law counted the concrete recipe and
  the RGBA attribute at exactly one site each; the polish strips share both
  verbatim (one recipe, two surfaces), so those two pins now count two —
  a recipe deleted from the wear layer still drops the count and the law
  still dies. Noted here because it is the first time a slice edited an
  earlier slice's pin; the edit only acknowledges the shared recipe.
- **Harness:** the slice-172 block runs the law module under test (the
  slice-170 pattern) — segment law (latch at t=0.3, ride to 0.7 at 0.2 m
  ticks: every ring the board passed brightens exactly once, rings before
  and after stay factory, other rails pristine), saturation (eight rounds
  over one band land at EXACTLY POLISH_SAT), latch (arm-and-stamp-once,
  grind:end disarms, null-rail latch refused without crashing), reset
  (polishReset zeroes EVERY rail and drops the anchor; the return value
  gates the blit) — plus the cabinet wiring pins (one gated feed riding
  `sim.grind.ri`, the layer beside the wear layer, THREE wipes), the layer
  pins (RAIL_R single-source for cylinder AND strip, the lift, POLISH_SEG
  single-sourced via polishRings, the shared recipe) and the sim
  discipline (RUN_V 12, no polish vocabulary in sim.js, polish.js imports
  nothing but the rail table). Four mutants: `polishjump` (drops the ri
  guard — a line jumps between rails) dies on the segment law, `polishsat`
  (unsaturates the clamp) on the saturation law, `polishlatch` (lets the
  latch arm bare — no stamp at grind:start) on the latch law, `polishnoreset`
  (drops one wipe) on the wiring pin — all four caught, one failure each
  (polishlatch trips three laws by design: the bare latch also breaks the
  segment and reset probes).

**Honest gaps left.** The polish is per-ring on the rail's own axis (0.25 m
cells) and across the top arc only (±32°) — a board that rides the SIDE of a
rail leaves no mark, and the ring resolution coarsens very long rails into
visible bands; a texture route would be sharper, and the vertex route was
chosen because it never clips the cylinder, never uploads, and stays
pure-Node testable, exactly as for the concrete. Coping stalls and manuals
do not polish (they touch concrete, not steel — the wear layer already
remembers them). The ghost's line is unworn on the steel too (the chase is a
memory, not a rider). The browser proof is the seeded leg: teleport into a
grind on the plaza rail, ride it to the end, watch the strip brighten under
the board — then start a new line and watch the steel wipe clean.

**CLOSED by slice 173 (the stall half)** — THE LIP REMEMBERS THE TAIL lands
below: the coping lip is the rail's own top edge, steel through and through,
and a held freeze now stamps the polish under it. The gap's premise was half
wrong — a stall does touch steel. Manuals still do not polish: they ride the
deck, concrete country, and the wear layer remembers them.

## Slice 173 — THE LIP REMEMBERS THE TAIL (#3941)

Slice 172's own honest gap, named and closed: a coping stall froze the board
tail-on against the coping lip and left the steel factory-new. The lip is the
rail's top edge — steel — so now it remembers the freeze: one held stall
stamps one polished ring under the board, on the same slate, wiped by the
same new line. The side arc and the ring resolution stay as slice 172 left
them (this slice adds no resolution; it adds the hold).

- **THE LAW.** `polish.js`'s feed grows one event branch: `'stall'` stamps
  exactly ONE ring — `POLISH_A` (0.20) at the board's own ring, saturating at
  `POLISH_SAT` like every other pass. The sim pins `s.x`/`s.z` to the lip
  point for the whole hold, so the stamp IS the hold's own footprint, at the
  module's ring resolution and the SAME `railClosest` projection as everything
  else (painted == ridden, #638's lesson). The stall NEVER touches the line
  anchor: the feed's `rail` byte stays grind-only, so a held lip can never
  arm a segment — the snap-jump impossibility is held BY CONSTRUCTION, not by
  a guard (the line law's own `ri` guard never sees a hold). Held ticks fire
  no event, so one stall = exactly one `POLISH_A`; repeated stalls on the same
  lip saturate at `POLISH_SAT` exactly as grinds do.
- **THE FEED.** One new byte beside the latch byte: `stallRail: sim.stall ?
  sim.stall.ri : null` — the sim's OWN hold index, never a new sim field. It
  is a SEPARATE byte, not a widening of `rail`, so the module's docstring
  stays true ("the ri the board is GRINDING") and the line law cannot confuse
  a hold with a line. Same tape gate (`!attractMode && screen === 'play'`) —
  the rival-ghost discipline holds; attract demos and replays never write the
  steel. Zero new sim state — RUN_V stays 12, no polish vocabulary AND no
  `stallRail` byte reaches sim.js, the state hash / replay wire untouched.
- **One pin grew up (again).** Slice 172's cabinet-wiring pin counted the
  feed line; slice 173 widened that line (the `stallRail` byte), so the pin
  now counts the slice-173 text. The second time a slice edited an earlier
  slice's pin — the edit only acknowledges the shared call site, and the pin
  still dies if the feed is ever unwired or re-gated.
- **Harness:** the slice-173 block runs the same law module under test —
  stall law (the entry tick stamps EXACTLY one `POLISH_A` ring and nothing
  else: 12 held ticks stamp nothing and answer false, the anchor stays null
  through the hold, the rings beside the stamp and the other rails stay
  factory, a `stallRail`-null stall is refused without crashing), saturation
  (five stalls on one lip land at EXACTLY `POLISH_SAT`; a stall two rings
  away paints ONLY its own ring — no smear), anchor law (the anchor is null
  the INSTANT the stall stamps, and a hypothetical no-event same-rail grind
  tick re-anchors and paints nothing between — a hold is not a line), reset
  law (the stamp lives in the run's own slate; `polishReset` wipes it with
  the rest) — plus the wiring pin (`stallRail = sim.stall.ri`, THREE wipes /
  FOUR refreshes unchanged) and the sim discipline (RUN_V 12, no `stallRail`
  in sim.js). Four mutants: `stallnomark` (drops the stamp) dies on the
  stall law, `stallburn` (every held tick burns — a hold is not a grinder) on
  the stall and saturation laws, `stallarm` (the hold arms the anchor — a
  hold is not a line) on the stall and anchor laws, `stallfeed` (feeds
  `sim.grind.ri` instead of `sim.stall.ri`) on the wiring pin — all four
  caught.

**Honest gaps left.** The stamp is the hold's ORIGIN ring — the tail pose's
offset along the lip is uncompensated (the wear layer reads the same board
point, so this is its own reference, not a new error), a stall that drifts
along the lip paints only where the freeze began (the freeze is remembered,
not the wobble), and the mark is top-arc only at one ring per freeze — the
same resolution slice 172 chose for lines, deliberately not improved here.
The browser proof is the seeded leg: teleport onto the deck-edge coping,
stall with ↓+A, watch the lip brighten under the board, stall again and watch
it deepen, then start a new line and watch the steel wipe clean.

**SHARPENED by slice 174** — THE STROKE IS ONE LINE lands below: the
freeze mark is still one ring, but the ring is now a decimetre dot instead of
a quarter-metre band, and the line that made it advances its tip every tick
instead of chunking. The stall law itself is untouched — it was always a
POINT law; only the resolution under it changed.

**DEEPENED by slice 175** — THE FREEZE REMEMBERS THE FIGHT lands two
sections down: the wobble was never movement — the stall is positionally
frozen — it was the balance fight, and the sim already spoke it every tick
as `s.tell`. The freeze's dot now deepens with that tell: this slice's
footprint stands exactly, and a held fight burns it deeper. "The freeze is
remembered, not the wobble" is now "the freeze remembers the wobble as
depth".

## Slice 174 — THE STROKE IS ONE LINE (#3941)

Slice 172's honest gap, the resolution half, and slice 173's own gap
sharpened in the same stroke: POLISH_SEG was 0.25 m, but the park's fastest
stride is RUN_V 12 × dt 1/60 = **0.2 m per tick** — smaller than a cell, so
on some ticks the stroke's tip advanced NO ring while the board moved: the
line chunked, every wear boundary ramped across a quarter metre, and the
28 m rails banded into a row of cells. At 0.1 m the ring under the board
advances exactly 2 per tick at that stride: the tip tracks the board every
tick, wear edges are hairlines, and a stall's freeze mark is a decimetre
dot. One constant moved (`POLISH_SEG` 0.25 → 0.1); the law module, the
layer and the feed are untouched — resolution was always single-sourced,
which is why this slice is one line of law and a block of proofs.

- **THE LAWS.** The slice-174 block runs the law module under test on the
  longest steel in the park — the deckedge (ri 0), (-8,-29.5) → (20,-29.5),
  28 m, the rail slice 172's gap named — at the park's own fastest stride:
  **even-tip** (riding t=0.05 → 0.95 in 0.2 m ticks advances the anchor by
  ≥ 1 ring on EVERY single tick — zero holds; every ring in the ridden span
  carries exactly one POLISH_A stamp, the rail factory everywhere else —
  one stroke, not a row of cells), **decimeter** (POLISH_SEG is 0.1,
  `polishRings` single-sources the count on every rail, the deckedge is
  pinned at 281 rings × 5 arc points, and the whole park's ring total stays
  under 1400 — the blit's cost is law, not luck), **freeze-dot** (one stall
  paints exactly ONE ring, and that ring's cell width is ≤ 0.1 m — slice
  173's gap sharpened: the freeze remembers a POINT).
- **One probe grew up.** Slice 172's segment law exits at a nominal t=0.7
  and read the ring under `at(0.7)` — at 0.25 m resolution the 0.2 m tick
  grid happened to align; at the decimeter it does not: the last RIDDEN tick
  sits at t=0.69033 → ring 89, while ring(0.7)=90's cell starts at 0.6938
  and the board's centre never entered it. The probe now reads the LAST
  RIDDEN TICK's ring — the mark ends where the board last WAS, position-
  honest, which is what the law always meant. The law's substance is
  unchanged; this is the "a pin grew up" precedent (slices 172 → 173)
  applied to a probe, not to a pin.
- **Two mutants, honest counts.** `segcoarse` (SEG back to 0.25) dies on
  all THREE new laws — the tip holds on some ticks, the 281-ring pin and
  the decimeter cell fail, the freeze dot widens back to a band. `segskip`
  (the forward loop stamps `k % 2 === 0` rings only) dies on ONE — the
  even-tip law: the stroke breaks into bands and the tip holds on half the
  ticks. (Correction to the design comment posted on #3941, which said
  segskip dies on the segment law too: it does not — the slice-172 block
  builds its own mutant view and never applies segskip, and the 174 block's
  probe window happens to be skip-safe. One red is the honest count.)
- **Budget.** 28 m rail → 281 rings × 5 arc points; the park's total is
  1364 rings — the blit stays trivial, and the decimeter law pins the total
  so a future rail can't grow the mesh by accident.

**Honest gaps left.** The SIDE arc is now measured, not guessed: the sim's
`side` is presentation-only (GRIND_LEAN 0.1 rad ≈ 6°; sim.js: "physics, RNG
and scores never read it") and no board ever contacts a rail's side —
painting side marks would invent a contact model that does not exist, so
the side-arc half of slice 172's gap stays open WITH that measurement
rather than being painted shut. Manuals and the ghost still do not polish
(slice 172/173's rationale stands: concrete country, and a memory is not a
rider). Resolution is still per-rail-axis on the top arc (±32°); a texture
route would be sharper still, and the vertex route stays because it never
clips the cylinder, never uploads, and stays pure-Node testable. The browser
proof is the seeded leg: teleport onto the deck-edge coping, ride the line —
the tip advances every tick — stall with ↓+A and watch a decimetre dot
deepen, then start a new line and watch the steel wipe clean, zero page
errors.

## Slice 175 — THE FREEZE REMEMBERS THE FIGHT (#3941)

Slice 173's honest gap, the intent half. Measured first: a stall is
positionally frozen — `st.rt` fixed at entry, `s.x`/`s.z`/`s.y` re-pinned to
the lip point every tick — so the "wobble" slice 173 left open is not
movement along the lip. It is the BALANCE FIGHT: `st.bal` leans with
`drift×lipPay + steer`, and the sim already speaks it every tick as `s.tell`
(slice 149's live danger read — how close × how expensive, 0..100). The
freeze's mark was entry-only — exactly one `POLISH_A` footprint — so a
4-second edge fight looked identical to a half-second calm re-entry. Slice
175: the freeze remembers the fight. The held stall deepens its own dot with
its own live danger read.

- **THE LAW.** One new per-tick law in `polish.js` — THE FIGHT LAW: while
  `board.stallRail` is held and `board.struggle > 0`, stamp
  `STRUGGLE_A × (struggle/100)` on the frozen ring EVERY tick (the board is
  pinned — the ring is stable for the whole hold). `STRUGGLE_A = 0.003` is
  the per-tick alpha at full tell: a freeze fought at 100 burns ≈ one
  `POLISH_A` pass per second (60 × 0.003 = 0.18). The clamp is the module's
  own — a full-melt hold saturates at `POLISH_SAT` and never past. The
  ENTRY law is untouched: the `'stall'` event still stamps exactly one
  `POLISH_A` footprint (the entry tick's tell is 0 — a fresh freeze starts
  its meter silent — so entry is footprint-only and the fight deepens from
  tick 2). The fight law NEVER touches the line anchor: a hold is not a
  line, and the #638 impossibility holds by construction.
- **HONESTY.** Plaza steel is free: `lipPay(plaza) = 1.0` → premium 0 →
  tell is 0 at every tilt → a freeze there remembers exactly its footprint,
  never the fight. A dead-steady freeze (steered to a standstill, tell 0)
  also leaves exactly the footprint and costs the cabinet nothing (the feed
  answers false). The mark deepens only where there was a fight, and only
  as much as the steel was expensive — the tell is close × expensive, the
  same money the sparks pay.
- **THE FEED.** One new byte beside the hold's index: `struggle: sim.stall
  ? sim.tell : 0` — the sim's OWN live tell, read never stored, never a new
  sim field. sim.js stays untouched: RUN_V 12, the state hash, the replay
  wire, the `TELL_S` byte — all frozen. `polish.js` stays pure (its only
  import is still the park's rail table). The autopilot never stalls
  (grindcheck pins `botTouchedLip === 0` — the bot never presses ↓), so the
  attract and graded lines are PROVABLY unchanged: the fight law is
  player-only, exactly like the stall law itself.
- **Two pins grew up (again).** Slice 172's cabinet-wiring pin counts the
  feed line; slice 173 widened it, slice 175 widens it again, so both pins
  now count the slice-175 text. The edit only acknowledges the shared call
  site; the pins still die if the feed is ever unwired or re-gated.
- **Harness:** the slice-175 block runs the law module under test —
  footprint law (struggle 0/absent: the entry tick stamps one `POLISH_A`
  ring, 13 held ticks stamp nothing and answer false — slice 173's footprint
  stands exactly), fight law (five batches at fight 10/30/50/70/90 strictly
  deepen the ring; a 60-tick hold at fight 100 adds five times what fight 20
  adds — the ratio is the tell's own; 60 ticks at full tell add exactly
  `60 × STRUGGLE_A`; rings beside and other rails stay factory; the anchor
  stays null), dead-steady law (240 ticks at fight 0 stamp nothing, answer
  false, the ring stands at `POLISH_A`), melt law (300 ticks at fight 100
  saturate at EXACTLY `POLISH_SAT`) — plus the wiring pin (`struggle =
  sim.stall ? sim.tell : 0`, THREE wipes / FOUR refreshes unchanged) and the
  sim discipline (RUN_V 12, no `struggle` in sim.js). Four mutants:
  `struggleflat` (flat `STRUGGLE_A` no matter the fight) dies on the fight
  law's ratio, `strugglecalm` (stamps at fight 0) on the footprint and
  dead-steady laws, `strugglemelt` (unclamped fight write) on the melt law,
  `strugglefeed` (the cabinet drops the byte) on the wiring pin — all four
  caught.
- **Float32 honesty.** The alpha slate is float32: 60 accumulated stamps
  carry ~1e-7 of rounding, so the fight law reads proportionality as a
  RATIO (tolerance 1e-4) and the one-pass check takes a float32-aware 1e-5.
  The law is exact in the law's own money — `struggleflat` collapses the
  ratio to one.

**Honest gaps left.** The tail-pose offset along the lip is still
uncompensated (the wear layer reads the same board point — its own
reference, not a new error). The side arc stays open with slice 174's
measurement attached (`side` is presentation-only; no board ever contacts a
rail's side — painting it would invent a contact model that does not
exist). The mark is still top-arc only, one decimetre dot — slice 175 adds
DEPTH to that dot, not area. The browser proof is the seeded leg: teleport
onto the deck-edge coping, stall with ↓+A, fight the meter with steer —
watch the lip's dot deepen while the fight is hot (`polishProbe` max climbs
past `POLISH_A`); pop and stall again calmly — watch the mark stay shallow;
start a new line — the steel wipes clean. Zero page errors.

## Slice 176 — THE MARK GETS ITS AREA (#3941)

Slice 175's own honest gap, the area half. The fight law deepened the
freeze's dot — depth, not area: one decimetre wide no matter how hard the
stall fought. But a stalled board is not a point on the lip: it is a
tail-in freeze fighting its balance meter, and the fight IS movement along
the lip — `drift × lipPay + steer` rocks the contact patch back and forth
(the sim pins `s.x`/`s.z` for the whole hold, so the rock never shows as
travel — slice 173's own measurement). The steel remembers the rock's
path. Slice 176: the dot becomes a smear.

- **THE LAW.** One smear inside `polish.js`'s fight law — THE AREA LAW:
  `SPREAD_A = STRUGGLE_A / 2`; every held tick with `fight > 0` stamps the
  ±1 rings BESIDE the origin at `SPREAD_A × (fight/100)` — half the heart's
  rate, because a rocking contact patch spends half its passes at the band's
  edges: a 0.3 m smear (3 rings × `POLISH_SEG`) with lighter edges around a
  deep middle. The origin's own law stands BYTE-IDENTICAL to what slice 175
  left it. The smear stops where the steel ends — a ring past the rail's
  last ring does not exist: no wrap, no clamp (clamping would re-stamp the
  origin and lie about the rock). Dead-steady (`fight` 0) and free plaza
  steel (tell 0 at every tilt) stamp nothing. The anchor is still never
  touched: a hold is not a line, and the #638 impossibility holds by
  construction.
- **HONESTY.** Same lip, two freezes: fought at tell 39, the mark is a
  0.3 m band; steered to a dead standstill, the mark is still just the
  decimetre footprint. Free steel remembers nothing at any tilt — the pipe
  lips sit below the 1.2 m pay floor (`lipPay` 1 → tell 0), so the smear is
  for expensive steel, exactly where the fight law burns. The band is
  symmetric ±1: the sim exposes the LEAN (`st.bal`), not the rock's
  direction as travel, so the law refuses to invent an asymmetric mark.
- **ZERO NEW WIRES.** The smear reads the SAME fed byte the fight law reads
  (`struggle: sim.stall ? sim.tell : 0`). `index.jsx` and `sim.js` are
  untouched: RUN_V 12, the state hash, the replay wire, the `TELL_S` byte —
  all frozen. `polish.js` stays pure (its only import is still the park's
  rail table). The autopilot never stalls, so the attract and graded lines
  are PROVABLY unchanged: the smear is player-only, exactly like the fight
  law itself.
- **The pin grew up (again).** Slice 175's fight-law pin asserted the rings
  beside the dot stayed FACTORY (`beside === 0`); with the smear they carry
  it (`beside > 0`) — the established pin-growth pattern (slice 172 counted
  the feed line, 173 widened it, 175 widened it again; 176 grows the pin's
  own claim about the dot's neighbourhood, and the smear's exact half-rate
  is slice 176's own law to prove).
- **Harness:** the slice-176 block runs the law module under test — smear
  law (a 60-tick hold at fight 100 adds EXACTLY `60 × STRUGGLE_A` to the
  origin — slice 175's law stands untouched — and EXACTLY `60 × SPREAD_A`
  to EACH beside ring; the 2:1 ratio is the rock's own; a fight-20 batch
  adds exactly a fifth on the edges too; other rails factory, anchor null),
  dead-steady law (120 ticks at fight 0 plus one byte-less tick stamp
  nothing, answer false, exactly ONE ring painted), edge law (a freeze at
  the rail's FIRST ring smears ring 1 and never wraps — exactly TWO rings
  painted, ring R−1 factory), melt law (700 ticks saturate the origin AND
  both edges at EXACTLY `POLISH_SAT` — proven past the sim's own 240-tick
  cap, where the edges stand at 0.36), cabinet discipline (the feed text
  stands, RUN_V 12, no struggle field AND no spread vocabulary reaches
  sim.js, the polish module's only import is still the rail table). Five
  mutants: `spreadflat` (edges at the full rate — the ratio collapses to
  one), `spreadsolo` (edges dropped — slice 175's dot comes back),
  `spreadwrap` (wraps past the rail's ends — a ring that does not exists
  gets painted), `spreadanchor` (the smear arms the line anchor — a hold is
  not a line), `spreadburn` (edges written unclamped — the steel polishes
  THROUGH) — all five caught; slice 175's four struggle mutants still die.
- **Float32 honesty.** Same slate, same tolerance as slice 175: 60
  accumulated stamps carry ~1e-7 of rounding, the one-pass checks take a
  float32-aware 1e-5 and the ratio reads at 1e-4.

**Honest gaps left.** Slice 176 left the smear a FIXED three-ring / 0.3 m
band: a bigger fight deepened the edges but never widened the band — the
rock's amplitude did not reach the law. Slice 177 closed that gap (#5829):
the width is now earned by the fight's OWN tell. The refusal here stands —
the sim exposes the lean, not the rock's travel, and a wider band from a
lean would paint a movement never measured — but the struggle byte is the
sim's own measure of the fight, already fed to this very law, and slice 177
widens the band from THAT, past a gate of 50. The texture route — per-ring
alpha/grain, worn paint versus a stamped rectangle — is the sharper next
step for the mark's area, and stays open. The
tail-pose offset along the lip is still uncompensated (slice 175's named
residual — the wear layer reads the same board point, its own reference).
The side arc stays open with slice 174's measurement attached (`side` is
presentation-only; no board ever contacts a rail's side). The mark is still
top-arc only. The browser proof is the seeded leg (`grindsmear`): the QA
seat hook plants the freeze on the deck-edge lip — the expensive steel
(`lipPay` 1.9; the pipe lips are free steel, tell 0 at every tilt, where
the law correctly never fires). Dead-steady seat (bal 0 → tell 0): 0.8 s
of held freeze stamps NOTHING. Re-seated hot (bal 0.5 → tell 39): painted
climbs to EXACTLY 3 — the origin plus both edges, the band's own 0.3 m —
and max climbs while the hold stays hot (0.043 → 0.128, under
`POLISH_SAT`). Tell 39 sits under slice 177's gate, so this hot reading
doubles as the gate law's page proof: the ±2 pair stays untouched. Real A
pops the freeze: the mark STAYS (max not one step back). A new line: the
slate wipes to 0. Zero page errors.

## Slice 177 — THE BAND TRACKS THE FIGHT (#5829)

Slice 176's own honest gap, the width half. The smear was a FIXED
three-ring band: a bigger fight deepened the edges but never widened the
band — the rock's amplitude did not reach the law. Slice 176 refused to
invent the width: the sim exposes the lean, not the rock's travel, and a
wider band from a lean would paint a movement never measured. Slice 177
tracks the fight's OWN tell instead — the struggle byte, the sim's own
measure of the fight, already fed to this very law. Past a gate of 50 the
rock's amplitude has earned wider steel.

- **THE LAW.** One gated ring pair inside `polish.js`'s fight law — THE
  WIDTH LAW: `SPREAD_B = STRUGGLE_A / 4` (exactly half of `SPREAD_A`, a
  quarter of the heart's rate — the 4:2:1 ladder heart : edge : feather,
  the rock's own proportions, not a new knob); every held tick with
  `fight > 50` stamps the ±2 rings at `SPREAD_B × ((fight − 50) / 50)` —
  ZERO at the gate, a quarter-heart at fight 100, a continuous ramp, so
  nothing pops as the meter crosses. The band grows 0.3 → 0.5 m (five
  rings × `POLISH_SEG`): the smear's own 0.3 m core with a lighter feather
  pair around it. The gate is the ramp's own zero — not a `max()` clamp: a
  zero-rate stamp still reads as touched, and dead-steady (fight 0) and
  soft fights (fight ≤ 50) stay BYTE-IDENTICAL to slice 176. The origin's
  law and the ±1 smear stand untouched; no wrap, no clamp — a ring past the
  rail's last ring is skipped, exactly as slice 176's edge law holds.
- **HONESTY.** Same lip, three freezes: fought at tell 39 the mark is
  slice 176's 0.3 m band (the gate holds); fought at tell 78 the mark is
  the full 0.5 m band, feather live; steered to a dead standstill, the mark
  is still just the decimetre footprint. The ramp reads the fight's OWN
  tell — no new measurement, no new wire. The width is honest about depth
  too: a real hold auto-pops at STALL_MAX_T's 4 s = 240 ticks, where a
  fight-100 freeze leaves the feather pair at 0.18 — saturation needs 1200
  ticks, so a real hold never burns THROUGH the outer band; the melt law
  proves the feather's exact rate past the sim's own cap (700 × SPREAD_B =
  0.525, still under POLISH_SAT).
- **ZERO NEW WIRES.** The width rides the SAME fed byte slice 176 feeds
  (`struggle: sim.stall ? sim.tell : 0` — the count still stands at 1).
  `index.jsx` and `sim.js` are untouched: RUN_V 12, the state hash, the
  replay wire, the `TELL_S` byte — all frozen. The sim never learns the
  band has a second edge (no feather vocabulary in `sim.js`); `polish.js`
  stays pure. The autopilot never stalls, so the attract and graded lines
  are PROVABLY unchanged: the width is player-only, exactly like the fight
  law itself.
- **The pin grew up (again).** Slice 176's pins measured ±1; slice 177
  grows the claim one ring further out: the melt law now pins the feather
  pair at EXACTLY 700 × SPREAD_B, the smear law pins 60 × SPREAD_B on each
  side ring beside 60 × SPREAD_A, and the edge law pins ring 2 at the
  ramp's full rate with ring −2 skipped. The fight-20 batch proves the
  gate: ±2 stays EXACTLY zero where the inner bands still burn. The
  established pattern stands — 172 counted the feed line, 173 widened it,
  175 widened it again, 176 gave the dot its area, 177 gives the area its
  width.
- **Harness:** the slice-177 block runs the law module under test — feather
  rate (`SPREAD_B === SPREAD_A / 2 === STRUGGLE_A / 4`, the 4:2:1 ladder
  itself), ramp law (a 60-tick hold at fight 60 adds EXACTLY
  60 × SPREAD_B × 1/5 to EACH ring two out — the ramp foot — a twelfth of
  the fight ring's own struggle burn over the same 60 ticks, so the 4:2:1
  ladder holds at EVERY fight, and exactly FIVE rings are painted), gate
  law (60 ticks at fight 50 stamp NOTHING in the ±2 pair — EXACTLY zero —
  while the inner bands stand exactly where slice 176 left them; fight 51
  opens the gate at the ramp foot, 60 × SPREAD_B × 0.02), and the cabinet
  discipline (the feed text stands, RUN_V 12, no feather vocabulary in
  `sim.js`, and the probe never grew — the browser leg proves the wiring
  via painted 3 → 5; the width math is proven here). Three mutants:
  `spreadouterflat` (paints the full feather rate the instant the gate
  opens — the ramp law kills it), `spreadoutergate` (drops the gate — the
  smear law's fight-20 pin kills it: a NEGATIVE alpha where the gate says
  nothing), `spreadouterwrap` (wraps past the rail's ends — the edge law
  kills it; at r0 = 0 the −2 key wraps to the last ring, painted 3 → 4) —
  all three caught; slice 175's four and 176's five struggle/spread
  mutants still die. Twelve on the board.
- **Float32 honesty.** Same slate, same tolerance as slice 175/176: the
  melt's 700 accumulated stamps carry ~2.7e-6 of rounding (measured),
  inside the float32-aware 1e-5; the ratio and the ramp foot read at 1e-4.
- **Browser proof.** `grindsmear` grows a FIVE-reading slate on one wiped
  board: dead-steady seat (bal 0 → tell 0) stamps NOTHING (painted 0); hot
  seat (bal 0.5 → tell 39) paints EXACTLY 3 — the gate holds, the hot
  reading is the gate law's page proof; DEEP seat (bal 1.0 → tell 78)
  paints FIVE — the feather pair joins live (painted 3 → 5, slice 177's
  width on the page), max keeps climbing under POLISH_SAT; the pop leaves
  painted 5, max not one step back; a new line wipes to 0. Zero page
  errors.

**Honest gaps left.** Slice 177 widened the band but the band is still
STAMPED: the texture route — per-ring alpha/grain, worn paint versus a
stamped rectangle — is #5829's sharper next step and stays open. The mark
is still top-arc only; the side arc stays open with slice 174's
measurement attached. The tail-pose offset along the lip is still
uncompensated (slice 175's named residual). Pop and wipe are still
instant — a fade or crumble on the pop remains open. And the width is
proven by PROBE (painted 3 → 5), not pixels: the capture-diff leg —
comparing ring brightness, hot tell versus dead-steady — is #5829's item
and stays open.
## Slice 178 — THE BOARD HAS A VOICE (#3941)

Every sound in Grind City until now was a one-shot: a clang at the bite, a
spark at the drop, a toast at the bank. The ROLL was silent — the one sound
the ride never stops making. Slice 178 gives the board its sustained voice:
a continuous wheel-roll bed on the AudioController loop-noise API (#3272),
whose gain and cutoff track the ride's own facts — speed, air, grind,
tumble, and the demo's half-volume. The laws are pure (`music.js`); the
cabinet owns the lifecycle; grindcheck proves both halves and the browser
leg reads the mixer's own door.

- **THE LAW.** `rollVoice(v)` in `music.js` — sim facts in, `{ gain, cut }`
  out, pure and rounded. The spine is one run fraction: `run = (speed −
  ROLL_FLOOR) / (ROLL_TOP − ROLL_FLOOR)` clamped 0..1, so gain climbs
  `0 → ROLL_MAX (0.07)` and the lowpass opens `ROLL_CUT_LO (260 Hz) →
  ROLL_CUT_HI (1500 Hz)` across the sim's own speed band (ROLL_TOP = MAXV =
  11.5 m/s — the voice tops out exactly where the board does). Modifiers in
  precedence order: the SLAM replaces the law (`tumble` recovery progress
  r: gain = ROLL_MAX × 0.55 × (1−r), cut pinned at 160 — a dull scrape that
  fades as the rider stands, then the play law takes the voice again);
  AIR ducks toward a wind hush (×0.3, cut ×0.55); GRIND lifts the bed toward
  the ring (×1.3 capped at ROLL_MAX, cut opened to 2400 — trucks on steel);
  ATTRACT halves whatever the demo earns (×0.5 — the plaza rides half the
  voice). `rollRuns(phase)` is the lifecycle half: the bed runs on `'play'`
  or `'tumble'` and nothing else.
- **STANDING IS SILENCE — FOR FREE.** No stall rule was needed. A stall
  forces `s.speed = 0` and returns from `step` before the cruise floor
  (CRUISE_MIN 2.2) can fire, so the floor law does the whole job: speed at
  or below ROLL_FLOOR (2.0) answers run 0, gain EXACT zero — the held board
  is exact silence by construction, not by special case. And the floor sits
  BELOW cruise on purpose: a cruising rider (the floor guarantees ≥ 2.2 m/s
  on flat) rides the law's first decibel — run ≈ 2%, a whisper of a hum —
  so the bed never claims a rider the sim is still moving, and never speaks
  for one it has stopped.
- **THE DOORS.** The bed is SUSTAINED, so it needs door laws the one-shots
  never did. `rollFrame()` rides the RENDER frame, not the sim tick — pause
  and replay both withhold sim ticks, and a sustained bed's doors must run
  every frame the loop turns. Lifecycle: START once when the ride begins
  (play/attract screen × `rollRuns(phase)`); HUSH — `setLoopNoise(0, 0)`,
  graph kept alive — on pause, page-hidden and contract holds (a
  stop/start cycle per pause would overlap two fading beds for a second);
  STOP when the board stops riding (over/menu/replay/flight) or on unmount.
  `onHide` hushes through the page-hide save path. The hush branch zeroes
  the reported gain, so `rollProbe` tells the truth: what the mixer is
  asked for NOW, not what the law last computed.
- **HONESTY.** No new sim field — the voice reads only what the state
  already exposes (speed, air, grind, `bailT` against the wreck clock,
  attract). sim.js stays untouched: RUN_V 12, the state hash, the replay
  wire, the pins — all frozen. The bed is single-slot in AudioController
  and Grind City had no prior `startLoopNoise` user (Skyward is the only
  other one, on another route) — no bed collision, no second graph. The
  AudioContext stays suspended until the first gesture (App.jsx unlock);
  `startLoopNoise` builds the graph anyway and resumes, and a rejected
  pre-gesture `resume()` fires no page error — the browser leg proves zero
  errors across the whole ride.
- **Harness:** the slice-178 block runs the law module under test — eleven
  laws: silence at rest (`rollVoice` at 0 and at the floor answer EXACT
  zero), the monotone climb across the band (more speed never answers
  quieter), the air duck, the grind lift WITH its cap, the tumble fade and
  its pinned muffle, the attract half, the guards (a non-finite speed
  answers 0, top speed clamps at ROLL_TOP), the lifecycle (`rollRuns` true
  for play/tumble, false for menu/over) — plus the source/site pins: the
  cabinet wiring (rollFrame on the render frame, hush and stop doors
  present, the probe reporting the asked-for gain), the music anchors (the
  ROLL_* constants exported under their names), and the sim discipline (no
  new sim field, RUN_V 12). RULES grew `rollflat` (a flat law that ignores
  speed) and `rollair` (the air duck inverted) — both mutants caught, one
  red each. The #4173 import regex re-anchored to the chime pair: the
  music import list grows per slice, the chime pair stays.
- **Browser proof.** The seeded leg, 8/8: the attract bed alive at half
  voice (gain 0.0054, cut ~450 — the demo's own crawl); the run starts;
  speed speaks (10.5 m/s answers 0.0623 at 1363 Hz — loud and bright, the
  law's own numbers); the air ducks mid-trick (0.0186 — ×0.3 of the roll);
  THE STALL IS EXACT SILENCE (gain 0, cut parked at the ROLL_CUT_LO floor —
  the sim's own speed-0 hold, the only honest standstill a browser leg can
  reach); pause hushes the bed while the graph lives (gain 0, `on` still
  true); resume returns the voice with the ride (0.0615); zero page errors
  across the whole leg.

**Honest gaps left.** The bed is single-slot: the grind lift and the
attract half share one graph — a title needing two sustained beds at once
would need an API extension (#3272's own ceiling), which this game does
not. The voice reads ground speed, not wheel slip — a washout changes the
bed's posture nowhere (slip is a balance and points phenomenon; the bed
tracks what the wheels actually carry). The tumble scrape is a layer under
the wreck's own one-shots, not a replacement for them. And the browser
stall proof leans on the sim's own hold by necessity: a teleported rider's
speed is transient (the cruise floor lifts it within ticks), so the floor
law itself is proven in grindcheck against the pure module — the browser
proves the wiring, the module proves the law.

The one exception is a transient: a hard landing scuffs. `rollSlip(age, v)`
(music.js) is a pure envelope — instant attack, quadratic decay to exact zero
by `ROLL_SLIP_T`, grip-scaled by landing speed — and `rollVoice` lifts gain and
cut by it, capped at the ground-bed ceiling. It is a texture on the landing,
not a posture change: slip absent the voice is byte-identical to the slice-178
bed, the steady state still reads ground speed only, and the envelope freezes
with the world on pause (cabinet-owned decay inside the tick gate). The six
grindcheck laws pin the envelope's shape, its caps, and the wiring; `slipflat`
and `slipair` mutants prove the checks bite.

## Slice 179 — THE PARK LETS GO (#3941)

Slice 177's honest gap, the transition half (#5829): pop and wipe were
INSTANT. A new line blinked the concrete and the steel to zero in one tick —
the run's memory was a switch, not a goodbye — and the pop had no exit at
all: the freeze just stopped being held. Slice 179 gives both transitions a
graceful exit. The mark never blinks: the wipe becomes a DISSOLVE (each
layer's own ghost array decays to EXACTLY zero inside a pinned 0.9 s window)
and the pop CRUMBLES (a 14-spark burst tinted by the held rail's own steel,
plus the stone lip's own grit on deck steel). The laws are pure (`wear.js` /
`polish.js`); the cabinet owns the doors (slateFrame + the stall-edge
tracker); grindcheck proves both halves and the browser leg reads the
dissolve live.

- **THE LAW — ONE GHOST, ONE RATE.** `wearReset` / `polishReset` move every
  painted cell / ring to the layer's `ghost` and zero `alpha` at once (the
  slice-170/172 reset laws stand byte-exact — the feed never sees the
  dissolve), and arm ONE shared rate: `fadeRate = max / FADE_S`, the deepest
  band's own rate. `wearFade` / `polishFade` decay every ghost linearly at
  that one rate — faint edges leave first, the deepest band lingers — and
  land at EXACTLY zero inside the pinned window `WEAR_FADE_S` /
  `POLISH_FADE_S` (both 0.9 s: nothing lingers past the window). The final
  zeroing tick deactivates (`fading` flips false the moment the last cell
  hits zero), and a clean slate arms nothing — the fade law on an idle frame
  costs one boolean read.
- **THE COMPOSITE BLIT.** The art blits `Math.min(WEAR_SAT, alpha + ghost)`
  on the concrete and `Math.min(POLISH_SAT, a[k] + g[k])` per strip ring —
  the caps single-sourced from the law modules (imported, never
  re-declared). A fresh stamp rides UNDER the dissolving ghost: the old run
  fades under the new one, never through it, and the layer can never wear /
  polish THROUGH even mid-dissolve.
- **THE DOOR — THE SLATE HAS ITS OWN FRAME.** `slateFrame(pdt)` is the
  cabinet's door: it refuses a non-positive pdt and a hidden tab (the
  dissolve HOLDS mid-fade — pause withholds pdt84, hidden withholds the
  frame), spends `wearFade` + `polishFade` once each, and answers true only
  when a law advanced. The ONE call site rides the RENDER frame's pdt84
  right after `rollFrame()` and blits both layers only on real fade ticks —
  the slice-170/172 discipline (blit only changed ticks) one door up.
  Deliberately NOT the full roll-hush gate: focus and scroll holds never
  freeze the world, so neither may the slate.
- **THE CRUMBLE — READ = COMMIT.** The pop's exit is the cabinet's OWN
  stall-edge tracker inside `simTick` — zero new sim state, RUN_V stays 12.
  `stallRiPrev179` holds the sim's own stall index from the last tick and
  `stallSimPrev179` the sim object it was read off, so a REPLACED sim
  (startGame / resumeInto / the harness reset / an attract wrap) carries no
  stale edge — the self-heal re-binds and clears before any transition can
  fire. The edge (ri held → null) fires ONCE inside the player's own play
  gate (`!attractMode && screen === 'play'` — attract demos, replays and
  the chase never throw it): a 14-spark burst tinted by the held rail's OWN
  steel (`steelSpark(steelK179)` — the burst pool's base is gem green, so
  the tint is mandatory, slice-143 discipline), and on deck steel only, the
  stone lip's own grit (`STEEL_DUST.deck`).
- **HONESTY.** sim.js stays untouched: RUN_V 12, the state hash, the replay
  wire, the pins — all frozen. No ghost-shaped field grows on the sim — the
  ghosts are presentation's own memory, and the laws live in wear.js /
  polish.js (each module's only import is the grid's stride / the rail
  table) and the cabinet's own slateFrame. The sim-discipline pin enforces
  it: no fade vocabulary and no slate-door call reaches sim.js.
- **Harness:** the slice-179 block runs the law modules under test — eight
  laws: the wear dissolve (a `land:8.0` stamp on the MEASURED grid paints
  exactly five cells — center 0.5 + the d=0.8 ring at 0.1396, diagonals
  excluded by radius; the wipe moves alpha to ghost at once, the faint ring
  EXACTLY zero by tick 20 while the 0.5 band still rides above 0.3, the
  deepest band alive at tick 53, every cell EXACTLY zero with `fading` false
  by tick 56 — the float knife-edge at the death tick sits inside the pinned
  window), the additive law (a second stamp mid-window rides UNDER the
  decaying ghost — the feed never touches `fading`), the polish dissolve (a
  stall-struggle ring deepens to ≈ 0.26 with the ±1/±2 feathers dying first
  while the OTHER rails' ghosts stay factory, landing at EXACTLY zero by
  tick 56), the slate-door wiring (defined once, pdt + hidden refusal, the
  ONE call site after rollFrame, both layers blit only on real fade ticks),
  the crumble law (self-heal on a replaced sim, edge-once, the play gate,
  the steelSpark tint, deck-only dust), the probes (wearProbe / polishProbe
  sign the ghost's deepest dying cell and the armed flag; sparkProbe counts
  the BURST pool), the module anchors (the FADE_S exports 0.9 once each,
  module purity, the composite blits, the SAT imports), and the sim
  discipline. The slice-170/172 pins re-grounded with it: the refresh count
  FOUR → FIVE (the slate door's own refresh is the fifth site), the
  composite-blit clauses, the FADE_S import clauses. RULES grew `wearblink`
  (the ghost copy zeroed — the wipe blinks again), `fadehold` (the rate
  frozen — the dissolve never lands) and `polishblink` (the steel's ghost
  zeroed) — each caught in its own law (2 / 2 / 1 red).
- **Browser proof.** grindsmear 7/7 on the seeded leg: a clean drop-in arms
  nothing (ghost 0, `fading` false — a wipe with nothing to dissolve); the
  dead-steady freeze still stamps nothing; the hot / deep freezes still
  paint their bands; THE POP CRUMBLES — sparkProbe's burst pool reads 14
  right after the edge; THE WIPE DISSOLVES — the ghost rides alive at 0.13
  with `fading` true right after the restart, and the leg polls the landing
  to EXACTLY zero with the law disarmed inside the window. Zero page errors
  across the whole leg.

**Honest gaps left.** The dissolve is a VERTEX-ALPHA dissolve: the ghost is
the layer's own alpha copy, so grain and texture ride the ghost nowhere —
#5829's sharper texture step (per-ring alpha/grain, worn paint versus a
stamped rectangle) stays open. ONE pinned window (0.9 s) serves both layers
— a per-layer window is not measured, and after a restart both ghosts can be
up at once (they decay independently, both landing inside the same window).
The crumble is sparks + dust: no debris chunks — the wreck's own one-shots
own that route, and a pop is not a bail. The dissolve HOLDS on a hidden tab
by design: a long-hidden tab resumes mid-fade — the slate waits for the
frame, it does not race the clock. And the landing is proven by PROBE
(ghost EXACTLY zero, `fading` false), not pixels: #5829's capture-diff leg
stays open.

## Slice 180 — THE WORN PAINT (#3941, #5829's texture route)

Slice 176's band was a STAMPED RECTANGLE: every ring burned at the SAME
rate, so a fought freeze marked three identical strokes — a rectangle, not
a mark. #5829 named the sharper step: per-ring alpha/grain, worn paint
versus a stamped rectangle. This is the smear half of that route. Real
paint wears unevenly — the rocking patch spends more passes at some points
of the lip than others — so each ring of the band carries its own GRAIN:
a multiplier that tilts the stroke, never the ladder's proportions.

- **THE LAW — THE GRAIN.** `polishGrain(ri, k)` in `polish.js`: the
  golden-ratio Kronecker sequence `u = frac(k·φ + ri·ψ)` with φ =
  0.6180339887498949 and ψ = 0.7071067811865476, mapped to
  `GRAIN_LO + u × (GRAIN_HI − GRAIN_LO)` = [0.7, 1.3] by the ring's OWN
  coordinates and nothing else. Pure, deterministic (the same ring always
  answers the same grain), zero new state — the module's only import is
  still the park's rail table. GOLDEN, NOT HASHED: an integer hash gives
  adjacent-ring separation BY LUCK — the browser leg's edges proof could
  round to zero on some seat, a timing-dependent assertion. The Kronecker
  sequence separates BY CONSTRUCTION: |Δu| ≥ 1−φ ≈ 0.382 structurally, so
  neighbouring rings' grains differ by at least (1−φ)×0.6 = 0.229180
  (measured floor over the whole 1365-ring grid) and the ±1 pair — the two
  strokes the page leg reads — differ by at least (2φ−1)×0.6 = 0.141641.
  The mottle is a LAW, not luck. Mean u = ½, so the grain's mean is 1.0
  (measured 0.999717) and the 4:2:1 ladder of slices 176/177 survives ON
  AVERAGE — grain tilts each stroke, never the ladder's proportions.
- **WHERE IT RIDES — THE STAMP SITES ONLY.** The ±1 smear burns
  `SPREAD_A × (fight / 100) × polishGrain(fri, k)` and the ±2 feather
  burns `wide × polishGrain(fri, k)` — each band ring its own stroke. The
  ORIGIN'S LAW STAYS BYTE-IDENTICAL: `STRUGGLE_A × (fight / 100)`, no
  grain — #5829 keeps the origin out of the texture route. The heart is
  the fight; the grain is the rock's path. The seat is deterministic:
  `armStall` pins rt 0.5 and the sim's stall branch snaps the board to
  `railAt(ri, rt)` every tick, so the deckedge seat's rings (rail 0,
  r0 = 140) are the same rings every run.
- **THE MELT LAW RE-GROUNDED.** Slice 176's melt pinned the smear's edges
  saturating at 700 held ticks; with grain the WORST edge burns at 0.7 ×
  rate, and 700 ticks die at 0.735 — under POLISH_SAT's 0.9. The law
  re-grounds at 900 ticks: worst grain 900 × SPREAD_A × 0.7 = 0.945 ≥ 0.9,
  so EVERY ring of the worn band saturates whatever its grain. The ±2
  feather clause stays honest about depth: worst case 900 × SPREAD_B × 1.3
  = 0.8775, still short of POLISH_SAT — a real hold (auto-pop at 240 ticks)
  never burns THROUGH the outer band. The band clauses are exact grain-aware
  (local tolerance 1e-4 — the 900 accumulated float32 stamps measure 6e-6
  of rounding); the saturation clauses stay EXACT (the clamp pins to
  POLISH_SAT whatever the grain). Slice 179's dissolve bands became exact
  grain-aware clauses too (tolerance 1e-6): the ±1/±2 feathers still die
  to EXACTLY zero inside the 10-tick fade at the WORST grain (1.3 → 0.039
  against the fade's 0.048) while the origin still rides above 0.2 — the
  ghost rides the WORN band, each feather ring at its own coordinate's
  grain.
- **HONESTY — ZERO NEW WIRES.** The feed is still slice 175's own byte
  (`struggle = sim.stall ? sim.tell : 0` — the count still stands at 1).
  `sim.js` is untouched: RUN_V 12, the state hash, the replay wire — all
  frozen; no grain vocabulary reaches it (the sim never learns the rock
  wears unevenly). `index.jsx` grows only the probe's edges clause — it
  reads alpha, never the law's internals. `art.js` is untouched: the grain
  is a RATE multiplier, and the band's alpha IS the wear — no new
  shader/texture vocabulary anywhere.
- **Harness:** the slice-180 block imports `polish.js` TWICE — P180
  (mutant-applied) stamps, P180R (always clean) supplies the expected
  grains, so a grain mutant CANNOT self-validate its own law. Four laws:
  the grain law (range, mean within 0.01, determinism, the GRAIN_ exports
  once each, no chance source), the stamp law (a 60-tick hold adds EXACTLY
  60 × STRUGGLE_A to the origin — the heart carries no grain — and each
  band ring its own 60 × rate × P180R's grain; the fight-20 batch scales
  the SAME grain; the fight-50 gate still stamps NOTHING in the ±2 pair),
  the mottle law (the structural floors above, over the whole grid), and
  the cabinet discipline (zero new wires, the origin stamp line byte-exact
  once). RULES grew `grainflat` (polishGrain → 1 — the band stamps a
  rectangle again: 3 red) and `grainorigin` (the grain rides the origin
  ring — #5829's byte-identical pin dies: 1 red; the catch margin is
  nineteen times the tolerance — grain(2, 39) tilts 0.0105 off 1, which
  tilts the 0.18 origin pin by 0.0019 against the 1e-4). The
  slice-176/177 chains re-anchored to the new stamp-site text and made
  grain-aware (the ratio clauses removed — grain IS the ratio's tilt);
  slice 175's four and 176's five and 177's three struggle/spread mutants
  still die.
- **Browser proof.** `polishProbe` grows an `edges` clause: |α(r−1) −
  α(r+1)| of the deepest painted ring (−1 when it has no neighbours), 3 dp
  — inserted BEFORE the ghost field so slice-179's probe-law pin stands
  byte-exact. `grindsmear` read 4b: the deep band's edges read 0.03 —
  six times the 0.005 floor, exactly the grain's structural separation on
  the deckedge seat — and the pop leaves them byte-identical (edgesPop ===
  edgesDeep: the memory is the same worn strokes). 8/8 checks, zero page
  errors across the whole leg.

**Honest gaps left.** The grain rides the POLISH band only — the concrete
wear layer (wear.js) still stamps uniform, and #5829's texture route
continues there. The grain is PER-RING, not per-vertex: the ring is the
law's own resolution, and sub-ring mottle would need vertex-level alpha —
a sharper #5829 step. The mark is still top-arc only (the side arc stays
open with slice 174's measurement attached), and the tail-pose offset along
the lip is still uncompensated (slice 175's named residual). And the width
AND the texture are still proven by PROBE (painted 3 → 5, edges > 0), not
pixels: #5829's capture-diff leg — comparing ring brightness, hot tell
versus dead-steady — stays open.

## Slice 181 — THE CONCRETE LETS GO IN GRAIN (#3941)

Slice 179's honest gap, the texture half (#5829): the dissolve was a
VERTEX-ALPHA dissolve at ONE shared rate — every cell faded linearly at the
same tick-for-tick pace, so the ghost let go like flat paper. Real worn
concrete does not: the park's grain decides who leaves first. Slice 181
puts a static grain field under the concrete's wipe — each cell's fade rate
tilted by its OWN grain, coarse concrete leaving first, fine concrete
lingering — while the pinned 0.9 s window stands invariant. The steel's
smear half is slice 180 (#5875, in flight); until it lands, `polish.js`
keeps the uniform-rate law.

- **THE LAW — GRAIN TILTS THE RATE, NEVER THE WINDOW.** `wearGrain(i, j) =
  0.7 + frac(i·φ + j·ψ) × 0.6` over the (N+1)² lattice (i = x index, j = z
  index): φ = 0.6180339887498949 and ψ = 0.7071067811865476 are the
  module's OWN private constants (the golden-ratio conjugate and √2/2 — the
  irrationals decorrelate neighbours by construction, never by luck), the
  range exports once each as `WEAR_GRAIN_LO` / `WEAR_GRAIN_HI`. Static and
  deterministic: the same cell always answers the same grain, no RNG, no
  per-frame state. `wearReset` arms `fadeRate = max(alpha_i ÷ grain) /
  WEAR_FADE_S` — the deepest band's rate normalized by its OWN grain — and
  `wearFade` steps every cell by `fadeRate × wearGrain(cell) × dt`. The
  worst cell (the ratio's argmax) still lands at its predicted tick, so the
  WINDOW is untouched; every other cell leaves EARLIER, in proportion to
  its grain. The reset's copy line `w.ghost[i] = w.alpha[i]` stays
  byte-identical: the feed never sees the dissolve.
- **THE MEASURED BED.** One `land:8.0` stamp (center 0.5 + the d=0.8 ring's
  four byte-identical 0.1396 feathers): the center (65,65) carries grain
  0.78049, tilting its ratio to 0.640623 — it stays the argmax by 4.4×
  (beating every feather even at the shallowest grain 0.95623). The worst
  cell's predicted crossing is EXACTLY tick 54 (0.9 s at dt 1/60; the
  window law pins the PREDICTED float64 crossings, not the observed ticks —
  the center's float32 accumulation zeroes it at tick 55, and done@56 keeps
  its one-tick margin). The four feathers leave at FOUR distinct ticks —
  10, 11, 12, 13 — strictly ordered deepest-grain-first (1.20475 first,
  0.95623 last), all inside the old tick-20 faint-edge bound while the 0.5
  center still rides above 0.3 at the last feather's exit. The wiped slate
  wears in DISTINCT STROKES.
- **HONESTY.** sim.js stays untouched: RUN_V 12, the state hash, the replay
  wire, the pins — all frozen. The grain vocabulary (`wearGrain` /
  `WEAR_GRAIN_LO` / `WEAR_GRAIN_HI`; φ and ψ private) never reaches sim.js
  or index.jsx — the sim never learns the concrete wears unevenly, and the
  cabinet keeps feeding slice 175's own events text and blitting the
  alpha+ghost composite. The grain lives in the module, never imported;
  wear.js's only import is still the park's grid stride.
- **Harness:** the slice-181 block imports wear.js TWICE — W181 runs the
  mutant-applied sim, W181R is always-clean and supplies the expected
  grains (#5875's P180R pattern) — and runs five laws: the GRAIN law (the
  field stays inside [0.7, 1.3) over all 17161 cells — touches 0.7 EXACTLY
  at cell (0,0), comes within 0.005 of 1.3 (measured 1.299991 — frac < 1,
  the sequence never quite reaches the top), mean 1.0 within 0.01 (measured
  0.9999877): the grain tilts each cell's rate, never the dissolve's budget
  as a whole; pure and deterministic, zero new wires), the SEPARATION law
  (i-adjacent grains differ by ≥ 0.229180 — the structural floor
  (1−φ)×0.6 — and j-adjacent by ≥ 0.175736 = (1−ψ)×0.6: no two neighbouring
  patches can ever leave at the same rate), the WINDOW law (every cell's
  predicted crossing ≤ 54, the worst EXACTLY 54), the MOTTLE law (the four
  byte-identical feathers zero at four distinct, strictly ordered ticks),
  and the CABINET DISCIPLINE law (no grain vocabulary past wear.js; the
  ghost-copy line byte-exact; both mutant targets exist exactly once; RUN_V
  stays 12). Slice-179 re-grounded with it: the wear law's armed pin and
  faintFirst now compute the grain-normalized worst ratio (ghost ÷ grain,
  stride N+1), and the additive law stands untouched — the center's decay
  is grain-invariant (0.5 − 5×0.5/54 = 0.4537: the center's OWN grain
  cancels in the normalization). RULES grew `weargrainflat` (the per-cell
  step loses its grain — the mottle law dies: four identical strokes at one
  shared tick 12) and `wearfadeunnorm` (the reset arms the raw max — the
  window law dies: fadeRate 0.5556, the center needs 69 ticks, the tick-56
  slate is still fading at 0.095); `fadehold` retargeted to the new per-cell
  step line; `wearblink` untouched (its ghost-copy target is byte-exact).
  Each caught in its own law (2 / 2 / 1 / 1 red), and the legacy wear
  mutants (wearthin / wearpaint / wearjunk / wearnoreset) plant lines the
  slice never touched — verified, no stale plants.
- **Browser proof.** grainleg 4/4 on the seeded leg: the run starts on a
  clean concrete slate (painted 0, ghost 0, law disarmed); the real run
  paints the concrete with NO seat — sim events alone (painted 6, max
  0.311); THE WIPE DISSOLVES — the restart moves the alpha to the ghost at
  once (ghost 0.311 alive, `fading` true), the grain-tilted fade reads 0.242
  at 200 ms and lands at EXACTLY zero with the law disarmed inside the
  window. grindsmear re-run 7/7 with the grain in force (the steel half and
  the slate door unchanged). Zero page errors across both legs.

**Honest gaps left.** The grain is RATE-only: the ghost is still the
layer's own alpha copy, so the grain tilts WHEN a cell leaves, never the
cell's texture while it rides — a per-cell alpha/grain texture on the blit
is #5829's next step, and the steel half waits on slice 180. The grain
field is STATIC per lattice cell: a line re-wiped at the same spot gets the
same grain every run — no per-run variation, and the field answers the
grid, not the stamp (a feather's grain is its CELL's, not the stroke's).
The window law pins PREDICTED crossings; the observed center zeroing rides
float32 at tick 55 — done@56 keeps the margin, but a future per-layer
window would re-measure it. And the page leg signs the dissolve by PROBE
(ghost alive → EXACTLY zero), not pixels: the capture-diff leg stays open.

## Slice 182 — THE RACE READS (#3941)

Slice 6 gave every run a rival, and slice 6's verdict gave the race an
honest ending — but until the buzzer, the rival chip told you only the
RIVAL's numbers (`RIVAL 1200 · 3/5`): where YOU stood in the race was
arithmetic the player had to do. Slice 182 makes the chip read the race
live — the verdict's own axes, mid-run, with the lead wearing its own
colour. Every run is a race (slice 6's doctrine): now the race says so
while you skate it.

- **THE LAW — MONEY DECIDES FIRST, THE WORD BREAKS A MONEY TIE.**
  `raceDelta(p, r)` in ghost.js reads the live facts on the same two axes
  `raceVerdict` pays out at the buzzer: `scoreDelta` and `lettersDelta`,
  and a lexicographic `lead` — AHEAD only when the player strictly leads
  an axis (score first), BEHIND when money trails, EVEN when nothing
  separates them. Letters never flatter it: the word axis is not decisive
  until the buzzer (the allTick race cannot be read mid-run), so a letters
  lead on money behind reads BEHIND — the same call the verdict would make.
  Pure arithmetic over the facts shape raceVerdict takes: no DOM, no sim,
  no RNG; frozen inputs answer the same read forever.
- **THE CHIP'S VOICE.** `raceReadText(rd)` turns the read into text —
  `▲+150` / `▼-80` on the money axis, `▲+1L` / `▼-1L` when money is tied
  and the word decides, `=EVEN` on a dead heat — and the ONE rival chip
  (slice 6's single voice, unchanged) grows that suffix after the rival's
  own line: `RIVAL 1200 · 3/5 · CLOSE · ▲+150`. The chip wears the lead's
  colour: win-green (#7dffb0) ahead, danger-red (#ff6b6b) behind, the
  rival's pink (#ff9de2) on a dead heat — and pink again the moment its own
  line finishes (`RIVAL ✓`). The arrows only point where the facts point:
  the chip can never flatter the player.
- **THE OVERTAKE BEAT.** Crossing from BEHIND to AHEAD fires ONE rising
  call per run — triangle 660→990, a distinct voice from the proximity
  ping (square 1180/1480): this is the race turning, not the rival
  closing. The counter in the contract state (`overtake`) is the one-shot
  proof: it fires 0→1 and never re-arms, however many times the race
  turns. `startGhost` re-arms both (a new run re-arms the race read); the
  hidden branch clears the edge, so a paused, replayed or finished chip
  never carries a stale lead.
- **HONESTY.** sim.js stays untouched: RUN_V stays 12, the state hash, the
  replay wire, the pins — all frozen. The read is presentation: the
  cabinet reads `sim.score` / `sim.letters` and the ghost sim's live facts
  (the same numbers the chip already showed) and derives the delta. Both
  contract states (`__grindTest` and `exposeGame`) carry `lead` +
  `overtake` inside the existing ghost object — additive, the schema
  frozen. `raceVerdict` is unchanged: the buzzer still pays the same six
  lines, and the race card on the over screen is the same card.
- **Harness:** grindcheck's ghost block grows eight laws — money-axis
  primacy (AHEAD on score even behind on letters), the word tie-break,
  behind-is-behind (letters never flatter), dead-heat EVEN, purity (frozen
  facts, same read, no mutation), the text law (`▲+150` / `▼-80` / `▲+1L`
  / `▼-2L` / `=EVEN`), an exhaustive read×text sweep over 144 fact pairs
  (the text always says what the read is), and the cabinet wiring (delta
  voice, lead colours, the one-shot counter, both states carrying the
  read). RULES grew `racedelta` (flips the up-arrow down — the flattery
  law dies, 1 red). gcdrive's chip regex grew the suffix, and the new
  deltaLeg proves the voice against LIVE facts: it re-derives the read
  from `state()` at the same instant it reads the DOM (the sim only steps
  inside RAF — chip and facts are ONE snapshot), never imports the game's
  own text law, then forces the lead with teleport and pins the overtake
  counter at 1 across a second crossing.

**Honest gaps left.** The delta is a SNAPSHOT, not a pace: it reads where
the race stands this instant, never how fast either side is closing (a
rate would need the ghost's own history — its log is pads, not a pace
curve). The letters tie-break speaks only when money is EXACTLY tied: a
1-point money deficit hides a 2-letter lead (money decides first, by
law). The overtake beat is once per run by design — being caught and
overtaking again is silence, and whether a second call is wanted is a
feel question the gates own, not this slice. And the colour law rides the
WHOLE chip: pink is the rival's identity even while the chip shouts
▲+150 in green — a two-tone chip (pink base, coloured delta) would need
child spans the one-chip doctrine never grew.

## Slice 183 — THE PACE VOICE (#3941)

Slice 182 left the delta a SNAPSHOT: the chip says where the race stands
this instant, never how fast the gap is moving. Slice 183 gives the chip a
second voice — the RATE. `paceRead(win)` in ghost.js is a pure law over a
tick-stamped ring of `{tick, delta}` samples (the money-axis delta the
same `raceDelta` already feeds the chip's first voice): it takes the
drift between the window's first and last sample, divides by the span in
seconds, and names the drift. `GAINING` above +4 pts/s, `FALLING BACK`
below −4, `STEADY` inside the deadband — and `null` while the history is
thin (fewer than two samples, or a span under `PACE_MIN_SPAN` = 180
ticks): silence, never a guess. The ring is `PACE_WINDOW` = 360 ticks
(six seconds of race) wide; the cabinet samples one point per sim tick
(deduped on `sim.tick`, so the read is frame-rate independent) and trims
the front as the window slides.

- **THE WORD IS THE RATE'S SIGN, NEVER THE LEAD.** Gaining while behind
  is fact — the voice says `GAINING` while the chip is red with `▼-300`.
  Losing while ahead is a warning — `FALLING BACK` rides a green `▲+150`.
  The honesty doctrine slice 182 wrote for the delta (the chip can never
  flatter) extends to the rate: the voice describes the drift, and the
  drift does not care who is winning. The colour law is untouched — the
  LEAD still owns the chip's colour alone (slice 182); the pace word is
  text at the tail, same pink/green/red chip.
- **WIRING.** The chip block (`index.jsx`) samples `rd.scoreDelta` per
  tick while the chip is painted, trims, and appends ` · WORD` to the
  chip text only when `paceRead` speaks. Both contract states carry
  `pace` (the law's `{word, rate}` or null) inside the existing ghost
  object — additive, schema frozen; `ghostSim.done` silences it with the
  rest of the race read. `startGhost` re-arms the ring with the run and
  the hidden branch clears it, so a paused, replayed or finished chip
  never carries a stale pace. sim.js stays untouched: RUN_V stays 12,
  the state hash, the replay wire, the pins — all frozen. The ring lives
  in the cabinet; the ghost sim never learns it exists.
- **Harness:** grindcheck grows nine pure-law laws (the span gate, the
  deadband edges both signs, the drift arithmetic to a tenth, the
  silence-before-the-floor, window trimming, purity — same samples, same
  read, no mutation) plus a wiring law pinning the cabinet's regexes
  (sample-per-tick, trim, the suffix, both states carrying `pace`).
  RULES grew `paceflatter` (swaps GAINING ↔ FALLING BACK — the honesty
  laws die, 7 red) and `paceblind` (always null — the voice laws die,
  8 red); both caught. gcdrive's chip regex and deltaLeg's snap regex
  grew the optional ` · WORD` suffix, and the new paceLeg proves the
  voice against LIVE facts: early in a run the chip is painted but the
  voice is silent; once the window fills, the chip's suffix IS the
  state's own word at the same snapshot; and teleport forces the drift
  both ways — a +1,000,000 surge says `GAINING` with rate > 0, a
  −1,000,000 dump says `FALLING BACK` with rate < 0.

**Honest gaps left.** The voice reads the MONEY axis only — a letters-only
surge is silence or STEADY, never GAINING (the delta the ring samples is
`raceDelta.scoreDelta`; the letter tie-break has no rate of its own). The
window width (360 ticks) remains a feel number set once and never
playtested — measured over the witness line, every window rate is 0 or
≥165 pts/s, so the band edges a pro race never touches; the gates own the
calibration, and a slower drift than the deadband is by design a STEADY
race, not a quiet one. The deadband is no longer one of them (#5840): it
is DERIVED from the trick economy — below the lone floor quantum's rate
(Manual 30 → 5.0 pts/s) so every trick speaks, at the lone spark
ceiling's rate (grind grab spark 24 → 4.0 pts/s) so a skim stays quiet;
4 is the only integer the economy allows, and grindcheck's #5840 laws
derive the band (`pacedead` re-imports the old feel number — caught). The
word describes the RACE's pace, not the player's: both sides paying fast
with the gap flat reads STEADY, because the gap IS steady — a per-side
pace curve would need history the ghost's pad log does not carry. And the
voice is silent on flips: the overtake beat has its ping (slice 182), but
a word turning GAINING → FALLING BACK paints without a tone — whether a
flip deserves one is a feel question, not an engine one.

## Slice 184 — THE PACE HEARS THE WORD (#3941)

Slice 183's voice read the MONEY axis only: a letters-only surge was
silence or STEADY, never GAINING, because the letter tie-break had no rate
of its own. Slice 184 lifts slice 182's own order onto the voice — money
decides first, the word breaks a money tie — and teaches the pace read the
word axis's quantum. `paceAxis(scoreDelta)` in ghost.js is the pure
selection law: any money delta at all picks the money axis, `scoreDelta`
exactly zero hands the voice to the word. The voice never picks an axis by
loudness (a letters surge cannot outshout a money gap) and never averages
the two (a mean would let one axis flatter the other) — the chip can never
claim a race it is not in, on either axis. The word ring is read with
`PACE_DEADBAND_L` = ZERO, by law: the word pays in discrete landings, not
chunks, so a single S-K-A-T-E landing inside the window MOVED the race —
any drift at all is motion, and the voice says so. The two axes calibrate
differently because they PAY differently; that difference is the law, and
grindcheck pins both. `paceRead(win, deadband = PACE_DEADBAND)` grew the
additive deadband parameter — every slice-183 caller answers byte-identically.

- **THE DECIDING AXIS OWNS THE VOICE.** On a money tie the chip's suffix
  becomes the WORD ring's read — `GAINING` at letter quantum (a rate under
  1 letter/s: a money surge pays hundreds of thousands, a landing pays one)
  while the money ring stands tied STEADY. The lead still owns the colour
  (slice 182); the sign still owns the word (slice 183); slice 184 only
  decides WHICH ring speaks, and it decides by the same order the race
  itself decides by. A 1-point money deficit is still a money race — the
  word ring waits in the state for the tie, silent in the chip until then.
- **WIRING.** The cabinet (`index.jsx`) grows a `wordSamples` ring beside
  `paceSamples` — the letters-delta ring, sampled one point per sim tick
  (deduped on `sim.tick`), trimmed to the same `PACE_WINDOW`, cleared by
  the same two hands (`startGhost` re-arms both, the hidden branch clears
  both). One `paceReads()` helper feeds the chip and both contract states:
  `{ paceAxis, pace, wordPace, moneyPace }` — the axis being heard, the
  read on that axis, and BOTH rings' reads always reported, so a leg can
  witness the two axes speaking separately at one instant. Additive keys
  only: `pace` keeps its meaning on the deciding axis, and a money-axis run
  answers byte-identically to slice 183. `ghostSim.done` silences the whole
  read with the rest of the race. sim.js stays untouched: RUN_V stays 12,
  the state hash, the replay wire, the pins — all frozen. Both rings live
  in the cabinet; the ghost sim never learns either exists.
- **Harness:** grindcheck grows twelve laws — the axis selection three ways
  (money-first however small, the tie hands over, every delta answers
  exactly one axis), the zero deadband as law (the word axis is zero, the
  money axis is not), the word quantum four ways (a winning landing says
  GAINING under 1/s, a losing landing says FALLING BACK, a tied ring is
  STEADY even at zero, the same drift reads differently on the two
  deadbands), the sign across the whole letter ladder, the axis × read join
  (a money tie speaks the word ring — a letters-only surge is no longer
  silence), purity, and the money voice's byte-identity. The wiring pins
  grew: the import regex names `paceAxis` and `PACE_DEADBAND_L`, and the
  pace-wiring pin holds both rings and `...paceReads()` in both contract
  states. RULES grew `paceaxis` (flips the axis selection — a letters
  surge outshouts a money gap; 4 red) and `wordband` (gives the word axis
  the money deadband — a single landing reads STEADY; 6 red); both caught,
  and `paceblind`/`paceflatter` still catch (8/7 red). gcdrive's new
  wordPaceLeg proves the voice against LIVE facts: it snaps the racing
  state (money deciding — the drift says FALLING BACK on both the chip and
  the state), forces the tie (the ghost scores in CHUNKS, so the tie takes
  quiet ticks — teleport to the rival's score, step one, accept only while
  the delta is exactly zero, ≤12 tries) and pins the word ring FALLING
  BACK while the money ring stands STEADY at the same snapshot, then forces
  a letters-only surge ON the tie (one letter ahead, capped at four — the
  fifth lands the word, and this leg is about the voice): the chip's suffix
  IS the state's spoken word at that same snapshot, GAINING at a rate under
  1 letter/s while `moneyPace` reads STEADY — two rings, one instant,
  different words, and the voice never picked by loudness.

**Honest gaps left.** The chip still speaks ONE axis — the deciding one.
A letters surge under a 1-point money gap is silence in the chip, though
the state carries both rings' reads (`wordPace`/`moneyPace`): a two-word
chip would need child spans the one-chip doctrine never grew, and whether
the rival's letter race deserves its own voice mid-gap is a feel question.
The word ring borrows the money ring's window and floor (360 ticks wide,
180 before it speaks): the quantum is per-axis, the calibration is shared —
whether letters deserve a tighter window is untested. Both rings only
accumulate while the chip is painted: a hidden chip carries no history, so
a word surge during hide returns to silence for a window's worth — the
rings clear with the chip by design (no stale pace ever speaks), and
whether a hidden run should keep banking history is a doctrine call, not an
engine one. And slice 183's remaining gaps stand: the pace describes the
RACE's drift, not the player's; a word turning GAINING → FALLING BACK
paints without a tone.

## Slice 185 — THE PACE SPEAKS IN TONE (#3941)

Slice 183 gave the chip a voice that PAINTS a word; slice 184 taught it to
hear both axes. The word still changed in silence — slice 183's own honest
gap called it out ("a word turning GAINING → FALLING BACK paints without a
tone"). Slice 185 answers it: when the spoken word TURNS, the race CALLS
it. `paceFlipTurn(prev, next)` in ghost.js is the pure turn law — a turn is
a DIRECT GAINING↔FALLING BACK change; STEADY is not a direction (a pass
through the middle is two non-turns), the same word is not a change, and
silence is not a word. `PACE_FLIP_CD = PACE_WINDOW / 3` is the refractory,
DERIVED from the window the voice already reads — not a new feel number:
the call fires at most once per third of the history, so a rate wobbling
near the deadband can never machine-gun the tone. `paceFlipStep(tracker,
spoken, tick)` is the pure state machine — `{ fire, tracker }` out, frozen
in, frozen out.

- **THE TURN IS A FACT, NOT A CLAIM.** The tone says which way the race is
  MOVING, never where the lead stands: slice 182's colour law stands (the
  lead owns the colour), and the call rides the SPOKEN word across axes —
  the player hears ONE chip voice, and an axis handover where the word
  turns is still a turn. GAINING calls RISE (523→784 Hz), FALLING BACK
  calls FALL (784→523 Hz) — fixed-volume triangle fifth-family sweeps in
  the overtake beat's own interval family (slice 182), distinct from the
  proximity ping's square. Direction-only by design: the two axes' quanta
  differ by orders of magnitude (hundreds of thousands vs one letter), so
  rate-scaled volume would need per-axis tuning this chain has not earned
  (#5943 asks; the default builds direction-only).
- **SILENCE RESETS.** A null spoken word — thin window, rival done, chip
  hidden — empties the tracker: a paused, replayed or finished chip never
  carries a stale turn, and the next run's first call is never a ghost of
  the last. Suppressed turns still TRACK the word, so a wobble fires
  nothing yet the next real turn past the refractory fires from wherever
  the wobble settled — silence is a pause in the conversation, not a
  reset of what was said.
- **WIRING.** The flip beat rides the chip's tick region beside the
  overtake beat (`index.jsx`): the tracker clears at BOTH existing clear
  hands (`startGhost` re-arms it, the hidden branch empties it — no new
  hands, no new state to forget), and `paceFlip` (the last call, `{tick,
  from, to, rate}` or null) + `paceFlipN` (the count — the counter, not a
  flag, is the proof the tone can fire but the refractory spaces it) ride
  BOTH contract states as additive keys (the overtake-counter precedent).
  sim.js stays untouched: RUN_V stays 12, the state hash, the replay wire,
  the pins — all frozen. The ghost sim never learns the tone exists.
- **Harness:** grindcheck grows eleven laws — the turn predicate three ways
  (a direct reversal both ways, STEADY is not a direction, the same word
  and silence are not changes), the refractory as derived law (a third of
  the window, pinned to 120), the state machine five ways (the first word
  never turns and the first reversal calls at once, the boundary is strict
  — CD ticks after the call fire and one tick less is silence, a wobble
  fires nothing yet tracks and re-arms, silence resets and the next turn
  is never stale, the tracker follows the SPOKEN word across axes), purity
  (frozen in, frozen out), and totality (every spoken word answers exactly
  one way: a call with the right from/to, silence that tracks, or a
  reset). The wiring pins grew: the import regex names `paceFlipStep`
  (amended in place — slice 185's third amendment), and a new flip-tone
  pin holds the tracker declaration, both extended clear hands, the step
  call on the chip clock, the two direction-only sweeps, and the flip keys
  in both contract states. RULES grew `flipblind` (never fires — 7 red),
  `flipgun` (ignores the refractory — the boundary and wobble laws die,
  2 red) and `flipsteady` (counts STEADY as a turn — 7 red); all three
  caught. gcdrive's new paceFlipLeg proves the tone against LIVE facts:
  the racing snap (word FALLING BACK, no call yet — the first word never
  turns), the surge (FIRE #1: from FALLING BACK to GAINING, counter one,
  chip and state agreeing at the snapshot), 130 ticks of sustained GAINING
  (no re-fire), the dump past the refractory (FIRE #2: from GAINING to
  FALLING BACK, ≥120 ticks after the first), and a wobble 3 ticks later
  (SUPPRESSED — the counter holds at two, the last call still says FALLING
  BACK). Every snapshot witnesses the chip suffix === the state's word.

**Honest gaps left.** The tone is direction-only — a letter-quantum turn
calls at the same volume as a hundred-thousand-point money turn, because
scaling would need per-axis tuning (#5943). A pass through STEADY is
silent by law (GAINING → STEADY → FALLING BACK never calls); whether the
race should call the landing on the far side is a feel question the direct-
reversal law defers. The call is per TURN, not per word change — a rate
that oscillates GAINING → FALLING BACK → GAINING past the refractory calls
twice, and whether two calls in a run's first window reads as chatter is
untested. And the tone shares the chip's frame: a hidden tab pauses the
conversation (the tracker clears with the hide), so a turn missed in hide
is missed forever — the same doctrine as the rings (no stale pace ever
speaks), and whether a missed call should be recoverable is a doctrine
call, not an engine one. Slice 184's remaining gaps stand: the chip still
speaks ONE axis, and the word ring still borrows the money ring's window.

## Slice 186 — THE FLOW STATE (#3941)

Momentum is kept (slices 29/31/33/49/139), displayed (158/167) and bought
via dare kicks (155) — but speed never SCORES, and the run has no arc: a
fast clean line sounds and looks the same as a cold start, so the player
is never told the ride is getting good (#3406: "need more inherent
momentum. i kinda stall out."). The witness line proves the geometry is
fine — seed 7 recites 19530 points at 8.03 m/s mean with 33.7% of ticks
at or above 9 m/s — the gap was never the park, it is the READ. Slice 186
is that read: `flowRead(s)` in flow.js answers `{ flow, tier }` — the
ride's own state, NOW — and the chip, the bed and the call all speak off
the ONE law, so nothing the player sees can claim a flow the sim isn't
carrying.

- **THE LAW READS THE ECONOMY'S OWN BYTES.** Speed axis: `s.speed` — the
  carried speed the landing law holds (`max(speed×0.94, |airVXZ|)`, so a
  big air at speed still flows: momentum carried through the air IS
  momentum). Chain axis: `s.chain` — the LIVE line at stake the bank law
  commits, so the read resets each bank BY DESIGN (an at-stake read, not
  a lifetime tally). The phase gate is structural, not a modifier: menu,
  tumble and over carry NO flow — a downed board is not flowing — and
  junk answers the same silence (non-finite speed reads the floor, a
  missing chain reads cold). Pure module: the sim is read, never touched.
- **THE BAND IS THE LAW'S OWN SPLIT.** `FLOW_SPEED_W = 0.6`,
  `FLOW_CHAIN_W = 0.4` — they sum to 1, and neither axis can flatter the
  other. The ceiling is DERIVED — `FLOW_SPEED_HI = RAIL_FAST`, one
  landmark, not two: the band saturates exactly where the rail's juice
  saturates. The floor is the cruise band's top end (5.5 m/s): below it
  the board is WORKING, not flowing. `FLOW_CHAIN_AT = 3`: a line of one
  is a trick, a line of three is a flow, and a line of five never
  overpays a line of three. A fast line with no tricks reads HOT on
  speed alone (the momentum fantasy — #3406's ask); a slow technical
  line reads WARM (tricks without momentum are tricks — the chain chip
  and the ladder already celebrate those).
- **THE TIER EDGES ARE THE LAW'S.** COLD below 0.35 (the chip never
  nags — a cold start is silence), WARM→HOT at 0.6, HOT→REDLINE at 0.85.
  Strict boundaries: the value ON a threshold wears the higher tier. The
  witness line rides the band the chip narrates — peak speed + a full
  line reads REDLINE, the mean with a full line reads HOT, cruise reads
  cold. The chip tells the story the geometry already pays.
- **THE CALL IS THE SLICE-185 MACHINE, VERBATIM.** `flowCallStep(tracker,
  tier, tick)` — `{ fire, tracker }` out, frozen in, frozen out. The
  refractory is `FLOW_CALL_CD = 45` ticks (0.75 s), chosen against the
  bank cycle: `CHAIN_BANK_T = 0.6 s` (36 ticks), so a tier wobble near a
  boundary — the chain axis dropping when a line banks — can never
  machine-gun the call. The first rise of a run fires at once (the
  chip's arrival IS the announcement); a fall is silence (the drop is
  felt, never narrated); the tracker follows the tier even on SUPPRESSED
  rises, so the next real rise past the window fires from wherever the
  wobble settled; tier ≤ 0 RESETS the tracker — a paused, replayed or
  downed chip never carries a stale rise.
- **THE VOICE AND THE BED ARE THE BED'S OWN SHELF.** `flowVoice(tier)`
  in music.js — WARM takes the bed's opening minor third (A4→C5, the
  board wakes), HOT its fifth (D5→A5, the line opens), REDLINE the top
  shelf the bed has never played (C6→E6, the summit call); every tone
  sits on the bed's A-minor pentatonic ladder, triangle pairs in the
  overtake beat's own family. `flowBed(tier)` lifts the groove while a
  tier holds — WARM 1.05, HOT 1.12, REDLINE 1.20 — a capped STEP per
  tier that MULTIPLIES the swell (bedSwell's own 1.6 ceiling still
  rules: flow lifts the groove above wherever the facts already carried
  it, never resets it). Tier 0 and junk answer exactly 1: the pre-slice
  bed, byte for byte. Attract rides the calm bed; replay is excluded.
- **WIRING.** The chip (`data-q="flow-chip"`) sits in the phone-safe
  right column above the rival chip — MOUNT IS THE GATE: the play
  fragment alone, hidden the frame the board goes down. Gold → orange →
  red as the flow climbs; REDLINE breathes (the summit state is visibly
  alive; the other tiers hold steady). The tracker clears at BOTH
  existing clear hands (the run re-arms it beside the slice-185 clears,
  the chip's hide empties it — no new hands, no new state to forget).
  `flow: { ...flowRead(sim), calls: flowCallN, lastCall: flowLastCall }`
  rides BOTH contract states as additive keys (the counter, not a flag,
  is the proof the call can fire but the refractory spaces it). sim.js
  stays untouched: RUN_V stays 12, and no flow vocabulary reaches the
  sim — the `railflow`/`RUNG_FLOW` bytes it already carries are the
  economy's, not the read's.
- **Harness:** grindcheck grows fourteen laws — the phase gate four ways
  (menu, tumble, over, junk), the band's honesty (cruise cold, ceiling
  clamps at RAIL_FAST, negative and junk speeds read the floor), the
  split (sums to 1; speed alone peaks HOT, chain alone WARM), the chain
  saturation (three tricks, five never overpay), the strict edges (the
  value ON 0.35/0.6/0.85 wears the higher tier, just below wears the
  lower — pinned at exact binary-representable flows), purity (frozen
  state in, identical read out), the witness band (peak REDLINE, mean
  HOT, cruise cold, slow tricks WARM), the call machine five ways (first
  rise at once, same tier and fall are silence, the refractory boundary
  — CD ticks fire and one tick less is suppressed-but-tracked, hidden
  resets and the next rise is never stale), purity again, the voice table
  (every tone on the pentatonic ladder, junk and tier 0 answer null),
  and the bed table (capped monotone steps, junk answers exactly 1). The
  wiring pin holds the imports, both clear hands, the step on the chip
  clock, the triangle pair, the colour law, the breath, the bed lift's
  one-law shape, the mount count, the read in both contract states, the
  undisturbed ghost-import pin, and RUN_V 12. RULES grew twelve mutants:
  `flowblind` (read silenced — 7 red), `flowgift` (phase gate dropped —
  1 red), `flowflat` (chain axis dropped — 5 red), `flowtier` (edges made
  strict — 4 red), `flowdeaf` (call never fires — 4 red), `flowgun`
  (refractory ignored — 1 red), `flowstale` (stale rise survives a hide —
  1 red), `flowvoicenoise` (junk answers a call — 1 red), `flowbeddead`
  (bed lift flattened — 1 red), `flowwiring` (contract key dropped —
  1 red), `flowbedoff` (bed lift unwired — 1 red), `flowchipvanish` (chip
  mount removed — 1 red); all twelve caught. gcdrive's new flowLeg proves
  the chip against LIVE facts in seven deterministic snaps — a FORCED WORLD
  measured against the sim's real dynamics. The loop is LOCKED the instant
  it starts (one step before any frame can tick real time — before the first
  step the loop is NOT locked and frames tick on real time with jitter,
  which diverges run to run), and every teleport re-forces the bytes the
  tier reads: speed, chain AND chainClean. The chain only banks when
  chainClean crosses 0.6 s (36 ticks), so forcing chainClean keeps a line
  alive across a whole window. Speed is the one byte the world moves (terrain
  gravity + flat-ground push against rolling resistance), so every tier
  TRANSITION is a 3-tick step at the forced bytes (drift < 0.05 m/s) and
  every refractory window is a run of 10-tick sub-steps that re-force speed
  and chain, so the drift can never lift the read out of its band. The snaps: COLD hides (counter never
  fired), the first rise fires at once (two tricks at cruise — WARM, gold,
  stamped at the rise tick itself), the held line stays silent 50 ticks
  (the window burns without a second call), the rise past the window fires
  (top speed + the full line — REDLINE, breathing, 53 ticks after the
  first), a fall is silence (counter holds), a rise 6 ticks later is
  SUPPRESSED (counter STILL holds, last call unchanged), and the next real
  rise past the burned window fires a THIRD time.

**Honest gaps left.** Flow does not SCORE — it is a gauge, not a gift
(the railflow doctrine: gauges measure, they don't pay; a speed-paying
economy would re-ground 96 witness refs and 83 score pins, a project, not
a slice). The band's floor is a chosen constant (the cruise band's top
end); only the ceiling is derived. The chip speaks per TIER, not per
value — 0.61 and 0.99 wear the same word, and whether REDLINE should
carry a number is a feel question the law defers. The call narrates RISES
only: a fall is felt through the bed's step down, never called. The bed
lift is a per-tier step, not continuous with flow — the groove jumps a
fifth of a dB at a boundary, and whether it should glide is untested. And
the breath rides the presentation clock: a hidden tab pauses it (the same
doctrine as the rings — no stale state ever speaks), so a call missed in
hide is missed forever, and whether a missed call should be recoverable
is a doctrine call, not an engine one. Slice 185's remaining gaps stand:
the pace tone is still direction-only (#5943), and the word ring still
borrows the money ring's window.

## Slice 187 — THE FLOW PAYS (#3941)

Slice 186 gave the ride a verdict; this slice pays it. The run's PEAK flow
tier banks a gem gift into the shop wallet at run end — #3406's ask
("i kinda stall out") answered on the economy axis: momentum becomes
currency, and the gauge the chip already speaks finally has teeth. The
gift rides the WALLET, never the score — `bankGems(shop, gems + flowGiftN)`
in checkEnd's ONE bank call, so the score axis, the 96 witness refs and
the 83 score pins are untouched by construction. sim.js stays FROZEN,
RUN_V stays 12; the contract gains additive keys only (`flow.peak`,
`flow.gift` on both state() shapes).

**The law.** `FLOW_GIFT = [0, 1, 2, 4]` in flow.js — COLD pays silence,
WARM 1, HOT 2, REDLINE 4, calibrated against the world's 14 gems, gear
costs of 4–40 and the 999 wallet cap: a redline run is a real head start,
never a takeover. `flowGift(peakTier)` is pure and junk-hardened (a
non-integer or out-of-range tier reads 0 — the gift law never guesses).
The peak is tracked cabinet-side only (`flowPeakTier`), off the SAME
flowRead the chip speaks — never a second read, never the sim. It resets
at the new-run hand only (startGhost, which all three reset paths route
through), NOT at chip-hide, so checkEnd reads it before the over-frame
hides the chip; a bail keeps the gift (the run's peak was earned). The
over card wears the tier: `FLOW <TIER> +N ◆` in the chip's own colour
(REDLINE red, HOT orange, WARM gold), rendered only when the gift is
positive — COLD's card carries no line at all.

**Proven.** grindcheck's slice-187 block: three pure laws (the mapping is
the table, junk reads 0, the table is frozen and the module stays pure)
and one wiring law with four mutants — `giftpeak` (drop the peak track),
`giftwire` (unwire the bank), `giftcard` (remove the over-card line),
`giftcontract` (drop the contract keys) — all caught, plus `giftflat`
(every tier pays the summit's gift) and `giftnoise` (junk guesses a gift)
in the pure leg. The existing pins moved to the new bytes, not weakened:
slice 186's flowwiring MUT/count/import pins carry the new keys, and
slice 16's checkEnd law pins the ONE bank call as
`bankGems(shop, pendingResult.gems + flowGiftN)`. gcdrive's live leg is
the slice-186 FORCED WORLD: lock the loop, force REDLINE (speed 9 + the
full line), hold a frame for the chip block to track the peak, force the
clock out — the over card reads `FLOW REDLINE +4 ◆` in rgb(255,77,77) and
the wallet moved by at least 4; then a COLD leg (cruise, no line) whose
card carries NO flow-gift element.

**Honest gaps left.** The gift reads the PEAK, not the sustained ride — a
run that touched REDLINE for one tick and coasted home pays the summit
price; whether sustained flow should pay more is a feel question the law
defers (peak-only is the cheap, honest first payment). The wallet cap
truncates silently at 999 (bankGems' own law — a capped gift is lost, not
banked; the cap predates the gift and was not widened for it). There is
no per-tier voice at bank time — the gift lands with the gem-bank sound,
and whether REDLINE's +4 should sound different is untested. Resume
carries the cleared peak: startGhost re-arms on resume too, so a resumed
run's chip hides but the tracked peak survives into the next checkEnd —
deliberate (the peak was earned in this run's history) but untested
across a save/load boundary. And the gift is peak-of-the-run only: it does
not compound across runs, carry into the shop's prices, or gate anything
— it is one number on the over card, and the shop spends it like any
other gem. Slice 186's remaining gaps stand.

## Slice 188 — THE FLOW KEEPS (#3941)

Slice 187 paid the PEAK — and its own honest-gap paragraph admitted the
cost: a run that touched REDLINE for one tick and coasted home paid the
summit price. This slice closes exactly that gap — the gift now pays the
ride you LIVED IN. A tier is KEPT when the run holds it a full second
(`FLOW_KEEP_AT = 60` ticks at the sim's own 60 Hz clock), and the gift
pays the highest tier kept. The table (`FLOW_GIFT`) never moved — only
the byte it indexes: peak → kept. sim.js stays FROZEN, RUN_V stays 12;
the contract gains additive keys only (`flow.kept` on both state()
shapes; the `flow.gift` key's meaning moved to the kept preview — pins
move, never weaken).

**The law.** `flowKeepStep(holds, tier, tick)` is the slice-185/186
shape verbatim — pure, frozen in / frozen out, a NEW tracker per answer.
The first read STARTS the clock and credits nothing (a read is a moment,
not an interval); each later read credits the elapsed ticks to the tier
the read NOW speaks — the ride is credited where it lands (one frame of
granularity under real per-frame reads; gcdrive's touch leg stays
deterministic under its coarse locked-loop observation). Junk tier or
tick answers the tracker unchanged, and the law never throws.
`flowKeptTier(holds)` is the highest tier with ticks ≥ FLOW_KEEP_AT;
junk answers 0, and the loop starts at t=1 — COLD, the silence tier, can
never qualify. The holds are tracked cabinet-side only (`flowHolds`), in
the SAME render block off the SAME flowRead as the peak — one witness,
never a second read, never the sim. Re-armed at startGhost (like the
peak), NOT cleared at chip-hide: checkEnd reads them after the over-frame
hide. checkEnd computes `flowKeptTierN` / `flowGiftN` and banks in the
ONE bankGems call; `pendingResult.flowKeptTier` is additive; the over
card's word and colour key off `result.flowKeptTier` — a kept summit
still wears red, a kept WARM still wears gold.

**Proven.** grindcheck's slice-188 block: five pure laws — the
discriminating touch sequence (WARM 30 → a touch of REDLINE for 10 → a
fall back to WARM for 60 pays the tier you lived in: ticks [0, 90, 0,
10], kept 1, the summit touch pays nothing), the highest-kept law (a
touch pays silence, exactly 60 IS kept, of several kept tiers the
highest wins, junk answers 0), the composition (the untouched table
indexes the KEPT byte), junk-unchanged, and frozen-in/frozen-out purity —
plus one wiring law with three mutants: `keepwire` (drop the hold
track), `keepcard` (remove the over-card line), `keepcontract` (drop the
contract keys). Four pure mutants join them: `keeptouch` (credit the
ride where it CAME from — the touch side keeps the summit), `keepthin`
(strict threshold — an exactly-60 hold stops being kept), `keeplow` (pay
the LOWEST kept tier), `keepjunk` (junk guesses a credit) — all seven
caught. Slice-186/187's pins moved to the kept contract shape, not
weakened. gcdrive's live legs are the slice-186 FORCED WORLD: giftLeg
holds REDLINE 70 stepped ticks (10-tick sub-steps re-forcing the bytes)
→ peak 3 / kept 3 / gift 4 and the card reads `FLOW REDLINE +4 ◆`;
touchLeg touches REDLINE 3 ticks, falls to WARM and holds 70 → the peak
stays 3 (the chip's truth) but kept is 1, the gift pays 1, and the card
reads `FLOW WARM +1 ◆` — the touched summit pays what you kept. The COLD
leg is unchanged: nothing kept, no card line.

**Honest gaps left.** No keep bonus for longer holds — kept is binary
per tier (≥ 60 ticks or nothing), and whether holding REDLINE for five
seconds should pay more than one is slice 189's feel question; the law
defers it. A boundary wobble splits credit symmetrically: a tier
oscillating across the 60-tick boundary splits credit between the tiers
it lands on, never favouring the touch — but a wobble AT the boundary can
cost the keep. A hidden-tab catch-up burst credits the current tier
bounded by PRES_CLAMP_MS — the world silently loses time and the holds
inherit the loss (a paused ride does not keep). Resume still carries the
cleared peak and holds: startGhost re-arms on resume too, so a resumed
run's kept ticks survive into the next checkEnd — slice 187's gap 4
stands, deliberate but untested across a save/load boundary. The wallet
cap still truncates silently at 999 (gap 2 stands), and there is still
no per-tier voice at bank time (gap 3 stands). Slice 187's remaining
gaps stand.

## Slice 189 — THE KEEP BONUS (#3941)

Slice 188 closed the touch gap and left one honest gap of its own: kept
was BINARY per tier — a summit held one second and a summit held forever
paid the same 4. "Whether holding REDLINE for five seconds should pay
more than one is slice 189's feel question." This slice answers yes —
the kept tier's OWN duration compounds. Every EXTRA FULL second beyond
the first that the kept tier was held adds the tier's bonus, to a cap.
The verdict never moves (slice 188's law stands — the highest tier kept
IS the verdict); the bonus is the duration's voice on top. sim.js stays
FROZEN, RUN_V stays 12; the contract gains additive keys only
(`flow.bonus` on both state() shapes; the `flow.gift` key's meaning
widened to the FULL payment — pins move, never weaken).

**The law.** `FLOW_KEEP_BONUS = [0, 1, 1, 2]` — gems per extra full
second, index IS the tier like the read: COLD 0 by construction (it can
never be kept — the silence tier stays silent forever), WARM 1, HOT 1,
REDLINE 2. The summit compounds fastest, the cruise modestly: duration
is a mastery axis and the flagship's top ride pays most for it.
`FLOW_KEEP_CAP = 4` extra seconds — the cap binds at exactly FIVE
seconds held (`FLOW_KEEP_AT × (CAP + 1) = 300` ticks), so the law's full
pay is five seconds of kept riding and a marathon mints no further; the
gift's growth is bounded by the LAW, not by the wallet's 999.
`flowKeepBonus(holds, keptTier)` = table byte ×
`min(CAP, floor(ticks / FLOW_KEEP_AT) − 1)` on the KEPT tier's OWN
ticks: the first second pays nothing (the keep law already paid it),
seconds are floored at WHOLE seconds (a half-second of extra riding is
not yet a second earned), and junk answers 0 — the bonus law never
guesses, never throws. `flowGiftKept(holds)` = `flowGift(kept) +
flowKeepBonus(holds, kept)` — the one number checkEnd banks and the
contract's `gift` previews, so the card and the contract never disagree
about what the run paid. Pure composition of the two laws above: same
holds in, same payment out, forever. The holds stay ONE witness — the
bonus reads the keep law's own tracker, never a second read, never the
sim.

**Calibration.** The cap at five seconds is the README's own example —
the slice-188 paragraph that asked the question doubles as the law's
full-pay horizon. Full-pay numbers: a kept REDLINE pays 12 (4 + 2×4), a
kept HOT 6 (2 + 1×4), a kept WARM 5 (1 + 1×4); the first second of any
tier pays exactly what slice 188 paid. The gift stays "a real second
source, never an inflation" (slice 187's standing line): the bonus is
bounded growth on the ride you actually lived in, and COLD's long
silence pays nothing, ever.

**Proven.** grindcheck's slice-189 block: five pure laws — the table +
sequence law (190 ticks pays 4 on REDLINE, 120 pays 2, 119 and 60 and a
3-tick touch pay 0; WARM and HOT 190 pay 2), the cap law (300, 360 and
10000 ticks all pay 8 on REDLINE, WARM 10000 pays 4), the composition
(`flowGiftKept`: a kept summit held 190 pays 8, a kept WARM held 70 pays
1, a touch pays silence, a lower kept tier's duration does NOT compound),
junk-answers-silence, and frozen-in/frozen-out purity — plus one wiring
law with three mutants: `bonuswire` (pay the table only), `bonuscontract`
(drop the contract keys), `bonuskey` (drop the bonus key). Four pure
mutants join them: `bonustouch` (credit the clock where it started paying
nothing — a 3-tick touch pays −2), `bonusuncap` (a marathon mints
forever — 10000 ticks pays 330), `bonusfrac` (pay fractional seconds —
119 ticks pays 1.967), `bonusall` (the summit's rate to every tier —
WARM 190 pays 4) — all seven caught. Slice-186/187/188's contract-shape
pins moved to the new shape, not weakened (counts stay 2). gcdrive's live
legs ride the same FORCED WORLD: bonusLeg holds REDLINE 190 stepped
ticks (10-tick sub-steps re-forcing the bytes) → gift 8 / bonus 4 and the
card reads `FLOW REDLINE +8 ◆`; capLeg holds 360 stepped ticks → gift 12
/ bonus 8 and the card reads `FLOW REDLINE +12 ◆` — 360, not 300, is the
discriminating hold: at exactly 300 the cap and no-cap both pay 8 extra.
The legs then REACH the card without a race: both tapes are replay-worthy
(191/361 stepped ticks ≥ REPLAY_MIN), so a finished run parks on 'replay' —
bonusLeg banks one letter (S: no recap flight), capLeg banks two (S+A: the
crane earns its flight). A leg presses Space ONLY while the screen still
reads 'replay' (nothing auto-advances the tape inside the window, so that
press can never race), then polls: the flight lands on its own clock (~2.6 s
and the card is there). It never clicks a transition screen — App's tapStart
answers every canvas tap with a synthetic Space, so a click that lands the
flight also presses Space on the card that just opened (over → attract, one
tap past the user's own verdict; #6001 owns the game-side fix, the leg
avoids the trap by construction). The old legs stay green by construction:
giftLeg's and touchLeg's 70-tick holds floor to ZERO extra seconds, so
their gifts never moved (4 and 1).

**Honest gaps left.** The bonus rides the KEPT tier's OWN ticks only — a
lower kept tier's duration does NOT compound (a run that lives WARM for
300 ticks then keeps REDLINE for 190 pays 8, not 12): one verdict, one
voice, and stacking durations would make the kept byte a ledger. The
wallet cap still truncates silently at 999 (gap 2 stands), and there is
still no per-tier voice at bank time (gap 3 stands). Resume still carries
the cleared peak and holds — and the bonus inherits the same carry:
startGhost re-arms on resume too, so a resumed run's kept ticks feed the
bonus at the next checkEnd; slice 187's gap 4 stands, deliberate but
untested across a save/load boundary. The boundary wobble and the
hidden-tab catch-up gaps stand exactly as slice 188 described them — the
bonus reads the SAME holds, so it inherits both. Slice 187's remaining
gaps stand.

## #6001 — ONE TAP, ONE SCREEN (the tapStart guard)

The bug (issue #6001): App's `useTapStart` answers every canvas tap with a
synthetic Space pair, so on a transition screen one tap fired Space TWICE —
once to leave the screen the user was looking at, and once on the screen
that tap just opened. The issue's repro: from the replay screen, a tap
blew past the recap flight AND the card and dropped into the plaza
attract; from the over card, the same tap started a brand-new run without
the user ever choosing to restart. Pinball already carried the fix shape —
`tapSpaceGuard` — so GrindCity got the same precedent, not a new idea.

The guard (index.jsx, `onKeyDown`/`onPointer`):

- `let tapSpaceGuard = false` lives beside the key handlers.
- Every transition-screen pointer branch ('replay', 'flight', 'over',
  'attract') arms it: `tapSpaceGuard = true` immediately before dispatching
  its own synthetic Space. The 'play' branch NEVER arms — tap-to-ollie is
  a play-screen job and stays unguarded.
- A trusted keydown clears it first: `if (ev.isTrusted) tapSpaceGuard = false`
  at the top of `onKeyDown`. A real human key always outranks the guard.
- The swallow sits between the paused check and the screen branches:
  `if (tapSpaceGuard && c === 'Space') { tapSpaceGuard = false; return }`.
  One synthetic Space is eaten; the next event (trusted or another tap)
  behaves normally.
- Keyup disarms: `if (ev.code === 'Space') tapSpaceGuard = false` — the
  guard can never outlive the tap that armed it, even if the synthetic
  keydown somehow arrived twice.

A disagreement with the issue, noted per FORGE: the issue's bullet "an
unintended ollie on the drop-in" is mechanically impossible on this shell.
App dispatches the synthetic keydown AND keyup in ONE task, and the sim
reads HELD Space (`a: !!keysRef.current.Space`) — no fixed step ever sees
the press, so the ollie input never exists. The pad's A button is a
`[data-vc]` element, which the tap synthesizer skips by construction; the
real ollie stays a real press. The guard is still right for the screens
(the double-fire on transitions is real and the issue's repro proves it);
only the ollie bullet is not reachable.

Proof, three layers:

1. grindcheck wiring laws (four): the guard is declared once and the
   trusted-key clear runs before the swallow; the swallow sits between the
   paused check and the first screen branch; all four transition branches
   arm and keyup disarms; and tap-to-ollie survives — exactly four arms in
   the file and in `onPointer`, none on the 'play' branch. Slice-75's pin
   re-grounded on the new branch shape (`#6001 re-ground` annotation).
2. gcdrive tapLeg (nine browser assertions): a fresh flight-worthy run
   parks on 'replay'; one tap → 'flight' and the flight is still flying
   500 ms later (not past it); one tap → 'over' with the FLOW card
   readable (`FLOW REDLINE +12 ◆`), still over 500 ms later; one tap →
   'attract' with `__game.state().attract === true` — a NEW RUN would show
   attract false — and the plaza still holds 500 ms later; one tap →
   'play'; and three taps on a LIVE run skip nothing.
3. The pre-fix repro is the issue's own event log: untrusted Window Space
   keydown/keyup pairs at t+0 ms and the canvas tap at t+409 ms are the
   double-fire; with the guard the pair is swallowed and only the screen
   change the user tapped for happens.

Honest gaps: the guard covers the Space channel only — other synthetic
channels App might add later would need their own arm (none exist today).
The 500 ms holds in tapLeg are wall-clock sleeps on a live page, not world
ticks; a starved CI box could stretch them (advisory suite, rule 3: rerun
once, move on). Slice-189's note that its legs "avoid the trap by
construction" stands as history — the legs still do; tapLeg is the proof
the trap is now closed for everyone.

## Slice 190 — THE WALLET TELLS (#3941)

The standing gap 2, closed: the wallet cap (999) truncated SILENTLY. A run
whose gift overfilled the till banked what fit and ate the rest without a
word — the card said `+2 ◆ BANKED` and never said the other six gems were
gone. The cap law itself is untouched (WALLET_CAP = 999 stands); the slice
gives the truncation a voice, nothing more. The economy's own truth makes
the wording honest: `bankGems` computes `added = min(got, CAP − wallet)`,
so a loss > 0 happens exactly when the till ended AT the cap — the card's
"SHOP FULL" is true by construction, not decoration.

The law (`shop.js`, `capLoss(asked, added)`): the honest difference between
what the run asked to bank and what landed. It never guesses — junk on
either side answers 0, whole gems only (floor), and a loss is never
negative (landed ≥ asked means the cap ate nothing). Pure, side-effect
free, read-only: it reads the same two numbers `bankGems` already produced,
so it can never disagree with the till.

The wiring (index.jsx, `checkEnd`): one additive line beside the bank line
— `pendingResult.gemLost = capLoss(pendingResult.gems + flowGiftN,
gb.added)`, reading the SAME ask `bankGems(shop, gems + flowGiftN)` just
consumed. `gemBank` keeps its meaning (what landed); `gemLost` is what the
cap ate. Nothing else moves: the score pins, the gift table, the bonus, the
persist path — all untouched.

The card (`data-q="gem-lost"`): `{result.gemLost > 0 && <div>SHOP FULL —
N ◆ LOST</div>}` in `#ff4d4d`, immediately after the gem-bank line. The
line is the truncation's voice, not a decoration — with room in the till it
never appears at all (the control beat proves the absence).

The DEV hook (`__grindTest.setWallet(n)`): clamped to the law's own ceiling
(`max(0, min(WALLET_CAP, floor(n)))`), persisted like every wallet move
(`persistShop` + `setShopV`), riding the SAME shop object `checkEnd` reads —
never a second store. It exists so a browser leg can force the till near the
cap deterministically; a real run reaches 999 the same way it always did.

Proof, three layers:

1. grindcheck laws (five): the loss law (asked 10 landed 4 → 6; landed ≥
   asked → 0), the junk law (NaN/undefined/Infinity strings on either side →
   0), the composition law against the REAL `bankGems` (`added + capLoss(n,
   added) === n` — every wallet from empty to full, every ask from silence
   to a fortune; the card's two numbers always reconstruct the ask), the
   purity law (WALLET_CAP is 999 and the law mutates nothing), and the wiring law (checkEnd rides `gemLost` off
   the SAME asked number `bankGems` reads, the card names the loss when the
   cap ate, the bank line keeps its own gate, the sim never learns the
   loss, RUN_V stays 12). Six mutants, all caught: `lossjunk` (junk pays
   the ask), `lossneg` (a full till reports a negative loss), `lostwire`
   (the assignment dropped), `lostcard` (the card line dropped), `lostlie`
   (the card claims the WHOLE ask was eaten — `capLoss(asked, 0)`),
   `lostask` (counts only the gift — gems lost to the cap go unspoken).
2. gcdrive walletLeg + control beat: the leg rides the SAME seed-7
   kept-REDLINE tape as bonusLeg (19 × 10-tick sub-steps → gift 8), forces
   the till to 997 via `setWallet` (room for exactly 2 — the ask overfills
   it), forces the clock out, and the card reads `+2 ◆ BANKED — 999 IN THE
   SHOP` AND `SHOP FULL — 6 ◆ LOST` (N = ask − 2 ≥ 6) in `rgb(255, 77, 77)`,
   wallet ends exactly 999. The control beat restores the till (0) and re-
   rides the same tape: with room, the lost line never appears and the full
   +8 banks — the line is the truncation's voice, and silence is its other
   truthful sentence. The landing is deterministic by construction: gift 8
   into room 2 leaves exactly one outcome.
3. Prove-fail: severing the `capLoss` assignment in `checkEnd` turns the
   card leg red (`lost: null` — the line vanishes) while the bank and
   control beats stay green; restored byte-identical.

One harness lesson, recorded because it cost a run: the first walletLeg read
the lost line's colour via `el.style.color` and got `""` — the card wears
the Tailwind class `text-[#ff4d4d]`, not an inline style. The leg now reads
`getComputedStyle(el).color`. The game was never wrong; the probe was.

**Honest gaps left.** Gap 3 stands: there is still no per-tier voice at
bank time — the card says what landed, never WHICH tier paid it. Gap 4
stands: resume still carries the cleared peak and holds, and a resumed run's
kept ticks still feed the bonus (and now the loss) at the next checkEnd —
deliberate, untested across a save/load boundary. `sellSocks` carries the
SAME silent-truncation shape this slice closed for runs: `added =
min(SOCKS_PRICE, CAP − wallet)` with `added > 0` banking a partial sum and
no voice for the difference — the sock gag's own comment admits it ("a
wallet too full to hold the price says no"), but a wallet with ONE gem of
room sells the socks and eats the rest quietly. The cap (999) stands: this
slice gave truncation a voice, not a raise. Slice-189's gaps stand exactly
as it left them.

## Slice 191 — THE SOCKS TELL (#3941)

The gap slice 190 left standing in its own honest-gaps paragraph, closed:
`sellSocks` carried the SAME silent-truncation shape the bank line had —
`added = min(SOCKS_PRICE, CAP − wallet)`, and a wallet with ONE gem of room
sold the socks FOREVER and ate the second gem without a word, while the
keeper still claimed "2 gems for the socks you slept in." The economy's
shape is untouched: WALLET_CAP stays 999, SOCKS_PRICE stays 2, the sale
still happens at one gem of room, a full till still says no (the refusal
path is byte-identical), sim.js stays frozen, RUN_V stays 12. The slice
gives the truncation a voice, nothing more — and the economy's own truth
makes the wording honest by construction: `lost = capLoss(SOCKS_PRICE,
added)`, so `added + lost === SOCKS_PRICE` always, and a loss > 0 happens
exactly when the till ended AT the cap.

The law (`shop.js`, `sellSocks`): one additive field on the sale's own
return — `lost`, riding the SAME pure capLoss law slice 190 gave the bank
line, unmodified (whole gems, never negative, junk answers 0). The sale
never writes the shop it reads; the same wallet always gets the same
answer; the `min(SOCKS_PRICE, WALLET_CAP - shop.wallet)` line stands
byte-identical (the slice-17 `socksell` mutant still stands on it).

The keeper (`keeper.js`, `keeperSell(r)`): the bubble never claims gems the
till did not hand over. The full sale still quotes the price — the classic
joke, byte-identical ("2 gems for the socks you slept in. Best deal of the
century.", 60 chars). The capped sale names what landed AND what the cap
ate ("1 gem for the socks — the till was full, 1 ◆ lost.", 50 chars), one
id (`sell-socks` — one beat, two truthful shapes), both inside the 64-char
bubble budget. The default argument (`r = { added: SOCKS_PRICE, lost: 0 }`)
keeps every old call site on the classic line.

The wiring (index.jsx, `doSell`): one additive line beside the sold flash —
`setSockLost(r.lost)`, the SAME number the keeper reads, placed AFTER
`applyWear` so the doSell wiring laws' regex distances stay green.
`closeShop` retires the line (`setSockLost(0)` beside
`setSoldFlash(false)`) — speech is not property (slice 18's law): the loss
is spoken at the till, where the transaction happened, and never outlives
the visit.

The card (`data-q="sock-lost"`): `{sockLost > 0 && <div>TILL FULL — N ◆
LOST</div>}` in `#ff4d4d`, slice 190's loss red. "TILL", not "SHOP": the
over card says SHOP FULL because the shop is elsewhere; this line is read
standing AT the till. With room in the wallet the line never appears at all
(the control beat proves the absence).

Proof, three layers:

1. grindcheck laws (four): the composition law (every wallet from empty to
   full: `added + lost === SOCKS_PRICE` — room for 2 banks 2 and loses
   nothing, room for 1 banks 1 and loses 1 (the standing gap, spoken), no
   room says no), the purity + anchors law (the sale never writes the shop
   it reads, the same answer forever, CAP 999 / PRICE 2 stand, the cap line
   byte-identical), the keeper truth law (the full sale quotes the price,
   the capped sale names both numbers and never the full price, one id,
   both inside the bubble budget), and the cabinet wiring law (doSell rides
   `r.lost` off the sale itself, the card names the loss in the loss red,
   closeShop retires the line, `say(keeperSell(r))` carries the same truth,
   the sim never learns the vocabulary, RUN_V stays 12). Two older laws
   re-grounded the way slice 190 re-grounded its own: the `say(keeperSell())`
   pins become `say(keeperSell(r))`. Four mutants, all caught: `sockloss`
   (`lost: 0` — the sale eats the voice), `socklie` (the truth branch
   drops, the capped sale speaks the classic LIE), `sockwire` (the
   assignment severed), `sockcard` (the card line dropped).
2. gcdrive socksLeg + control beat: from the over card, `setWallet(998)`
   (room for exactly 1), the shop chip, the socks row — the card reads
   `TILL FULL — 1 ◆ LOST` in `rgb(255, 77, 77)`, the wallet ends exactly
   999, the socks are gone, and the keeper's bubble tells the truncation
   truth on both the contract and the frame. The control beat wipes the
   store and reloads — the fresh-shop pattern grindshopdrive proved, NOT a
   new setSocks DEV hook (the harness does not grow for a gag): a fresh
   device has no chip, `setWallet(2)` lights it, the sale lands whole — no
   lost line, wallet 4, the classic joke. The landing is deterministic by
   construction: price 2 into room 1 leaves exactly one outcome.
3. Prove-fail: each of the four mutants runs the check red on its own law
   (composition; keeper; wiring ×2) — `caught (1 red)` each — and green
   restored. The laws have teeth at every layer, pure and wired.

**Honest gaps left.** Slice 190's gaps stand exactly as it left them: gap 3
(no per-tier voice at bank time — the card says what landed, never WHICH
tier paid it) and gap 4 (resume carries the cleared peak and holds,
untested across a save/load boundary). This slice adds one of its own: the
loss is spoken once, at the till — close the shop and no card ever repeats
it. The wallet is the permanent record (999 sits on every chip thereafter),
and a line that outlived the transaction would be a receipt, not a voice.

## Slice 192 — THE GIFT LANDS (#3941)

Gap 3, which slices 190 and 191 each left standing, closed: the card says
what landed, never WHICH tier paid it. Since slice 187 the kept tier's gem
gift has landed at the till on the gem-bank sound alone, and whether
REDLINE's +4 should sound different was the README's untested question.
The slice answers it with the shape the call already speaks: at the tick
the run ends, the kept tier's gift speaks on the call's OWN shelf resolved
DOWNWARD — the call rises to ANNOUNCE (WARM A4→C5 · HOT D5→A5 · REDLINE
C6→E6), the gift falls to LAND (C5→A4 · A5→D5 · E6→C6), the same
question-answer cadence the bed's opening minor third already speaks. The
economy's shape is untouched: shop.js, sim.js and RUN_V all stay put, the
cap law (999) is byte-identical, and the cap-eaten case is already spoken
by slice 190's gemLost line — this slice gives the payment's own cadence a
voice, nothing more.

The law (`music.js`, `GIFT_LANDS` / `giftLand(tier)`): the call's pair
REVERSED, tone for tone — WARM 523.25→440 (the bed's opening third settling
home), HOT 880→587.33 (the bed's own fifth coming down), REDLINE
1318.51→1046.5 (the summit shelf resolving). The landing IS the call
reversed, so the two never sound alike (one climbs, one falls), and all six
tones sit on the bed's pentatonic ladder. Junk / tier 0 answers null: COLD
pays silence, byte for byte — the gift law's own honesty, in the voice's
register. The table is frozen and pure: the same tier the same landing,
forever, never written.

The wiring (index.jsx, `checkEnd`): one additive block after the gemLost
line — the gate IS the gift (`flowGiftN > 0`: a cold run never speaks, and
`giftLand` answers tier 0 null, silence twice over), the voice reads
`giftLand(flowKeptTierN)` — the SAME kept byte the wallet pays — and two
triangle strikes ride the call's own envelope family, a beat longer on the
landing (0.08 / 0.16 against the call's 0.07 / 0.10): the gift settles.
The tone rides the moment, never the wallet; the slice-178 music-import pin
was amended in place to carry `giftLand` (the slice-186 precedent).

Proof, three layers:

1. grindcheck laws (four): the landing law (every tier's pair against the
   table; junk and tier 0 answer silence), the landing × call law (every
   landing tone on the pentatonic ladder, each landing IS its own call
   reversed), the purity law (the frozen table answers forever, never
   written), and the cabinet wiring law (the gate IS the gift, the voice
   reads the same kept byte, the two strikes answer the call's envelope,
   the sim never learns the vocabulary, RUN_V stays 12). Four mutants, all
   caught: `giftlandoff` (the bank-time voice severed), `giftlandgate` (the
   gate dropped — a cold run would speak), `giftlandnoise` (junk guesses a
   voice), `giftvoicedead` (every tier flattened to silence).
2. gcdrive giftVoiceLeg + giftVoiceCold control: an oscillator spy patches
   `AudioContext.prototype.createOscillator` in-page and logs each
   oscillator's first frequency strike (`playTone` does exactly one
   `setValueAtTime`), so the browser leg hears the voice as ordered pairs.
   The REDLINE ride (the same kept-3 tape walletLeg rides, `setWallet(0)`)
   asserts the landing pair [1318.51, 1046.5] DESCENDING at bank time and
   the call pair [1046.5, 1318.51] ASCENDING ahead of it — announce, then
   land, never alike — off the contract's own kept 3 / gift 8. The exact
   floats occur in no other GrindCity voice (the bed tops at 880; every
   gem/challenge SFX uses integers), so the ordered pairs are unambiguous.
   The COLD control rides no tier: the gate is false, `giftLand` answers
   null, and neither summit float ever enters the log — silence twice over.
3. Prove-fail: each of the four mutants runs the check red on its own law
   (wiring ×2; landing; mapping) — caught — and green restored.

**Honest gaps left.** Gap 3 is closed. Gap 4 (resume carries the cleared
peak and holds, untested across a save/load boundary) stands exactly as
slice 191 left it, and is the next slice's shape. This slice adds one of
its own: the landing is spoken once, at the till — no card ever repeats
it, and the tone is not recorded (speech is not property, slice 18's law).
The wallet is the permanent record; a landing that outlived the transaction
would be a receipt, not a voice.

## Slice 193 — THE RESUME CARRIES (#3941)

Gap 4, which slices 190 through 192 each left standing, closed: the flow
contract did not cross the save/load boundary. The peak tier and the held
ticks were cabinet closure state — tracked per frame off the same flowRead
the chip speaks, re-armed at zero by startGhost, read by checkEnd at the
till — so a saved run resumed at zero keep: the page could take the ride
away mid-line and the gift forgot what the line had earned. Slice 191 named
it ("resume still carries the cleared peak and holds … deliberate, untested
across a save/load boundary"); this slice makes the contract ride the pack.

The pack (`sim.js`, `packRun(s, log, flow)`): an optional top-level `flow`
key — `{ peak, holds }` — deep-copied like the sim, so a later mutation of
either side can't reach into the other. Additive and optional: RUN_V stays
12, a bare pack still validates (#4510's precedent — legacy lines resume,
they just can't carry what they don't have), and the sim never learns the
keep vocabulary (the slice-188 sim law still holds; sim.js cannot import
flow.js — the import would be circular via RAIL_FAST — so the validation is
structural, the same honesty as the schema check above it).

The validator (`validRun`): once the key is present it is exact. Shape and
bounds only — `peak` an integer 0..3; `holds` null or `{ ticks }` of four
non-negative integers, `tier` null or 0..3, `tick` null or a non-negative
integer — and one cross-field honesty: held credit can never be stamped
beyond the pack's own tick (`h.tick > r.tick` refuses), the ride is credited
where it lands, never in a future the save didn't reach. The honest boundary:
peak-vs-kept semantics are NOT checked — a forged ledger (peak 0 with a
kept-3 hold) is the wallet's problem, the localStorage forgery class; the
shape is this law's.

The wiring (`index.jsx`): `flowContract()` reads the live bytes into the
pack; `flowCarry(f)` re-arms them. All THREE pack sites carry the contract
(the waiting line + both contract snapshots). `resumeInto` takes the PACK's
contract AFTER `startGhost` re-arms — a resumed run's contract is the pack's
contract, never the cabinet's leftovers; a legacy pack (no flow key) resumes
at zero. Both fresh-line entries re-arm at zero: `startGame` (BEFORE the
tick-0 `savePending`, which runs before `startGhost` — and free mode never
calls `startGhost` at all, so this is also where a free run's stale
inheritance dies) and the harness `reset`.

Proof, three layers:

1. grindcheck laws (three): the pack law (byte-exact deep carry, bare pack
   still validates, RUN_V stays 12), the validator law (storage round-trip +
   unpack clean, nineteen forged contracts refuse, the honest boundary
   passes), and the wiring law (three pack sites, carry-after-startGhost,
   both re-arms, the sim never imports flow.js). Seven mutants, all caught:
   `flowpack` (the pack aliases the live bytes), `flowvalid` (peak bounds
   dropped), `flowtick` (the tick floor dropped), `flowcarry` (resume at the
   cabinet's leftovers), `flowsave` (the waiting line drops the contract),
   `flowfresh` / `flowreset` (a fresh line inherits the last one's keep).
2. grindlinedrive carryLeg: the boundary leg slices giftLeg's forced REDLINE
   world at the save — the line is the sim's OWN trick names (strings), seven
   sub-steps of 10 stepped ticks re-forcing top speed + the line, then the
   frame that credits the elapsed ticks to tier 3. Pre-save: peak 3, kept 3,
   gift 4. The stored pack carries the contract (peak 3, the REDLINE hold, a
   kept second). RELOAD mid-run: the chip proves the pack validated WITH its
   flow key (a bad shape would retire the line). A real R resumes — and the
   resumed run's contract is the pack's: peak 3, kept 3, gift 4 off the
   pack, not the cabinet's zero. The clock locks the moment the resume lands
   (one frame of granularity, the chip's), so the gift's arithmetic stays
   exact — +4, never a bonus drift from wall-clock reading. Time forced out:
   the over card pays the CARRIED keep — FLOW REDLINE +4 ◆ in the chip's own
   red, and the wallet holds the gift.
3. Prove-fail: each of the seven mutants runs the check red on its own law
   (pack ×1; validator ×2; wiring ×4) — caught — and green restored.

**Honest gaps left.** Gap 4 is closed. The carry is structural validation
only — the shape is this law's, the semantics (peak-vs-kept consistency) are
the wallet's problem, the same forgery class slice 190 named. The contract
rides the waiting line in play (the QA snapshot hooks carry it too, but they
never cross localStorage). The carry is one generation deep but re-packs
forward: a resumed run's next save packs the carried contract again, so the
chain never loses it — but a pack that is never re-saved carries only what
it packed. The flow chip's call state (`flowCallTracker`) is NOT carried — a
resumed run's first rise fires from a zero tracker, which is the call's own
honesty (a call is a moment, not a property; slice 185's law). The next
slice's shape is whatever the README's next question is.

## Slice 194 — THE BANNER DROPS BELOW THE BAND (#5918, part of #3941)

The fix #5918 asked for, on the game lane's side of the ledger. The goal
banner sat on a fixed 17.5rem (280px) line; the trick callout rides 46% of
the stage height. On a tall phone the band starts below 280 and the two
shouts never meet — but on a SHORT phone (~540–652px tall) the band climbs
ACROSS the fixed line and the two prints overlapped: measured msg×callout
2678px² at 320×568 and 1236px² at 360×640, the law's own phone loop red on
the drive leg (the only advisory FAIL baseline left when this slice opened).

The fix moves the BANNER, not the callout — and that direction is the whole
design. Lifting the callout would have pushed it INTO the S-K-A-T-E letters
column (fixed px, content-sized, reaching y=273), trading one bleed for a
worse one. Instead the banner now tracks the band on short screens: a
stacked media variant (`max-sm:` + `[@media(max-height:652px)]:`) puts the
top at `max(46% + 3.5rem, 17.5rem) + sat`. The 46% is the callout's OWN
percentage and both are direct children of the same HUD layer, so the
percentages mean the same pixels on both. 3.5rem = the callout's own 32px
box (text-2xl) plus a 24px breath that absorbs the JS scale pop (~2.4px of
visual growth the class never sees — the sim writes only textContent to
hud.msg, the class is the sole position authority). The height query, not a
width query: the collision is height-driven and Tailwind's width-based
arbitrary breakpoints can't express it; 652px is the issue's window top —
653 clears on its own (measured).

The `max()` floor IS today's line, so nothing that was green moves: every
height ≥653 keeps the 280px slot byte-for-byte, every landscape box keeps it
too (below ~487px tall the floor wins and the callout is far above anyway),
and desktop never enters the variant (`sm:top-12` sits above the column by
construction). Prove-fail ran both ways: revert the class → 2678/1236 red;
restore → 0 at all six probe viewports (320×568, 360×640, 375×667, 390×844,
320×540, 360×653), banner at 317/350/304 only where it had to move, 280
everywhere it didn't.

The law got STRONGER, not weaker (Jon's rule — don't green a rule by
loosening it): 360×640 joins the gcdrive phone loop beside 390×844 and
320×568, same worst-case strings, same gates. The callout selector
(`top-[46%]`) is untouched.

**Honest gaps left.** The callout×letters-column bleed is PRE-EXISTING and
untouched — 1080px² at 320×568, 2250px² at 320×540 — the law never gated
it and this slice doesn't pretend to; it gets its own issue. The banner's
overlap with the VirtualControls pad area is likewise pre-existing and
ungated. The 652px boundary is the issue's measured window, not a derivation
from font metrics — a future OS scale change could move the natural-clear
height, which is what the new law viewport is there to catch.

## Slice 195 — THE CHECKLIST YIELDS THE BAND (#6053, part of #3941)

Slice 194 fixed the goal banner and left an honest gap by name: the trick
callout still bled into the S-K-A-T-E letters column on short phones —
measured 1086px² at 320×568 and 2245px² at 320×540 with the issue's own
worst-case string ('ROOF GRIND!') mounted at full opacity (the issue's
pre-fix numbers were 1080/2250; same ink, fresh measurement). The column is
content-sized — top fixed at 8.25rem+sat, seven rows, bottom at 273.3px —
and the callout band is 46% of the shell, so every height where
0.46·H < 273.3 (H ≤ 594) put the shout across the checklist.

The fix moves the COLUMN, which is direction 1 from the issue — and slice
194's lesson is why: move the element that doesn't worsen the other's
adjacency. Capping or lifting the callout would re-crowd the banner band
194 just fixed (the banner sits at `max(46% + 3.5rem, …)` directly under
the callout's slot). Compacting the column leaves the callout top and the
banner formula byte-identical.

One stacked media window, `max-sm:` + `[@media(max-height:594px)]` — the
194 pattern: gaps `space-y-1`→`space-y-0.5` (4→2px), `leading-none` on the
container (text-xs rows 16→12px, the 10/9px chips collapse to their font
size), and `leading-none` on the five letter `<b>`s (28→18px line, glyphs
keep their 18px). The width scope is the measured overlap zone, not a vibe:
the callout is centered and the column left-anchored, so they share ink
only when the centered box reaches x=147 — W ≲ 500 with the worst-case
string. Wide and landscape boxes park the callout horizontally clear anyway
(measured at 844×390: callout x 267 > column right 147, and the touch
letterbox lifts its top to 0.46×271). Notched phones (sat > 0) never enter
the window: their H ≥ 812 puts 0.46·H ≥ 373 > 273+sat — the column's +sat
and the callout's bare 46% only diverge where there is no overlap to begin
with. The height number is a derivation, not a vibe: 0.46·H < 273.3 ⟺
H ≤ 594, and 595 clears on its own (measured).

−44.3px measured: column bottom 273.3 → 229 at both probe viewports. Air
over the callout: 19.4px at 320×540 to the band top, 16.9px to the worst
pop-top (the JS scale lift, ~2.46px, that no class ever sees); 32.3px at
320×568. Tall screens (390×844, 360×640 — above the window) and desktop
(`min-[1200px]`) are byte-identical.

The law got stronger (Jon's rule): 320×540 joins the gcdrive phone loop and
every viewport now gates callout×letters (`calloutLetters === 0`) with the
same worst-case strings the banner gates use. TDD both ways: the gate went
in first and ran RED with exactly the two new gates failing (1086/2245,
every other leg passing at all four viewports); fix in → GREEN 160/0. The
compiled CSS carries the window (`@media not all and (min-width:40rem){@media(max-height:594px){…}}`).

**Honest gaps left.** The 594px boundary is derived from measured geometry
(column bottom 273.3px, band at 46%) — an OS text-scale change could move
the column bottom and the natural-clear height with it; the new law viewport
is there to catch that. The W ≲ 500 horizontal bound assumes the worst-case
string's rendered width (~206px at phone scale); a longer callout string at
a wider-but-still-small box could reach the column inside the window —
ungated, pre-existing in kind. The column×VirtualControls-pad and
callout×pad bleeds remain ungated (named in 194, still open). Landscape
phones get the compaction only if they are under 640px wide; above that
they are horizontally clear and need not compact.

## Slice 196 — THE PARK WEARS ITS SKY (#3941)

The park's metals were rendering the void. Crown monument (metalness 0.7),
plaza rails (0.85), deck trucks (0.7), wheels (0.9): every MeshStandardMaterial
in the plaza that was supposed to read as steel had no `scene.environment` to
reflect, so at dusk-free noon they returned their base color times a near-black
specular term — the crown's own comment promised "steel-gold" and delivered a
hole in the sky. The fix is not a brighter light rig: the light rig was already
honest (sun 3.1, hemi 1.35, two fills). What was missing is the third leg of a
PBR triple — the environment.

**The sky is ONE source of truth.** `art.js` now exports `SKY_GRAD` (the four
dome stops), `SUN_SKY_COL` and `SUN_DIR`, and `buildSky` + the new
`applySkyEnvironment(renderer, scene)` both loop the same array. The env is an
equirect canvas — the same gradient rows, plus the sun disc placed by three's
own equirect convention (`u = atan2(z,x)/2π + 0.5`, `v = asin(y)/π + 0.5`,
canvas row = (1−v)·H, because THREE flips the canvas on upload so v=1 is row 0
= zenith) — pushed through `PMREMGenerator.fromEquirectangular` into
`scene.environment` at `SKY_ENV_INTENSITY = 0.5`. An env map that lies about
the sky is worse than none: reflections would disagree with the backdrop the
player sees, so the honesty law made the sharing structural, not disciplined.
Clouds and haze stay OUT of the env on purpose — they are moving backdrop
paint, and a PMREM of moving paint shimmers under the orbit cam.

Wired once at boot, right after `buildSky(scene)`. Presentation only: zero sim
bytes, RUN_V frozen, schema untouched (the solitude pin says so in text). A
DEV knob (`__grindTest.skyenv(on/off)`, the #4327 windpop pattern) flips
`environmentIntensity` between the shipped value and zero inside one session,
which is what makes the A/B honest: same camera, same sim, one knob.

**Proof.** `grindcheck` carries five slice-196 pins and three mutants, all
caught: `envoff` severs the boot wire (metals stay void), `envflat` zeroes the
intensity (the env renders but never lights), `envsplit` un-shares the stops
so the env would lie about the sky. `scripts/grindsenv.mjs` drives the real
render: one seeded run (`?seed=7`), chase cam converged on an idle skater, the
knob flips off→on inside one session, and the frame is read in luminance BANDS
(a per-pixel diff would be noise — rivals, walkers and the idle sway move a
few pixels between captures; bands are drift-proof). Measured on this rig,
320×180 downscale: mean luminance 122.0 → 160.1, under-lit band (<95) 62.0% →
7.0%, blown band (>245) 0.0% → 0.0%, near-black band (<50) 0.8% → 0.6%. The
dark→lit migration IS the slice: two thirds of the frame was under-lit void,
one tenth is sky-lit park, and nothing clips to white on the way. Eyeballed
against the same frames: the crown reads as the dim steel-gold its comment
promised (lit state still owns emissive + PointLight + beam — ignite law
untouched), rails read steel-blue, the deck's trucks surface.

**Honest gaps left.** The leg proves the IBL lights the park in aggregate; it
does not isolate per-metal reflection (the crown box moves with the cam
between captures), so the metal-specific claim rests on the shared env path
plus the eyeballed frames — a future leg with a frozen cam could pin the
crown box itself. `SKY_ENV_INTENSITY = 0.5` is tuned by eye against the dome,
not derived; a renderer change (tonemapping, a different sun) would re-tune
it. The env is built once per load from a static sky — correct today because
the dome never moves, but a future animated sky would need the env rebuilt or
the shimmer law revisited. PMREM boot cost is one-off and ungated (no frame-
time law names it). And the reflections show gradient + sun, never clouds:
that is the shimmer law's price, paid on purpose.

## Slice 197 — THE GROUND REMEMBERS (#3941)

The audit that picked the slice: the attract and chase-cam frames showed
uniform unmarked grey concrete everywhere — a park ridden a thousand times
standing on pristine ground. Slice 197 bakes the memory into the concrete
itself. Presentation only: zero sim bytes, RUN_V frozen, sim.js never
mentions the field.

**The field (`park.js`).** `groundWear(x, z, y)` → `{pack, stain}`, both
0..1, pure, deterministic, junk answers zero. `pack` is the packed-corridor
stroke: five polylines (`WEAR_LINES`) through the park's OWN landmark
constants — the gap line (GAP_LIP → GAP_LAND → A), the drop-in run
(DROPIN_CREST → S → plaza → the lip), the pipe run-out (plaza rail's far end
→ E → pipe mouth), the pipe floor (mouth → T), the spot line (across the
stair rail on the pad). The paint rides the same geography the physics and
the proof bot ride, so it can never drift from the surface it describes.
`stain` is the damp pool: slope-gated (slope < 0.22) and crown-gated
(shadeAt < 1.06) bilinear value noise over 4 m cells — water and dirt
collect where water would, crowns and steep faces stay clean. Both are
strictly darkening by construction: the renderer multiplies channels down,
never up.

**The wire (`art.js`, `index.jsx`).** `concreteColor` grows an optional worn
flag — pack darkens the deck stroke (≤1 multipliers, faintly cool), stain
darkens warmer — on top of everything the concrete already carries.
`buildPark` bakes BOTH vertex-color palettes in one pass: `col` (clean) and
`colWorn` (worn), the same curvature AO on both, and parks them on
`mesh.userData.wearCols`. The mesh ships WORN; `__grindTest.wear(on)` swaps
the color attribute's array in place (the #4327 A/B pattern) so one session
can show both concretes.

**Proof.** `grindcheck` carries six slice-197 laws and four mutants, all
caught: the corridors law (pack hits 1 at every ridden anchor — GAP_LIP,
GAP_LAND, A, DROPIN_CREST, S, E, T, the spot rail's end — and is exactly 0
more than 3 m off any line), the stain-gates law (a full mesh-grid scan:
every stained vertex is flat and crown-free, and the flats DO stain), the
purity law (same input twice identical, junk zero, everything in 0..1), the
art wire (the worn feed, the darkening multipliers, both palettes on the
mesh, ships WORN), the A/B knob, and sim solitude. Mutants: `wearoff`
severs the field from the worn palette, `wearbright` flips the pack stroke
to lightening, `wearcrown`/`wearflat` drop a stain gate so stains bleed onto
crowns and steep faces — each turns a pin red.

`scripts/grindwear.mjs` (advisory) drives the real render on a FROZEN frame:
Escape pauses the run (slice 86's hold door stops sim AND the presentation
clock while the renderer keeps turning — the first draft of this leg captured
a live idle run and the scene's own drift, 15 luminance points between two
identical-state captures, swallowed the 3-point wear signal), then two
off→on knob pairs with 200 ms settles. Measured on this rig, 320×180
downscale: mean luminance drops 3.5 and 3.3 in the two pairs (spread 0.2),
the two clean captures agree to 0.2 (the noise floor is the knob, not the
scene), and the blown band (>245) never grows — strictly darkening on the
page, twice. Run twice: identical numbers. Eyeballed against the same frozen
frame (`scripts/.shots/gc197-ab-clean.png` vs `gc197-ab-worn.png`): damp
flats and packed bands read as lived-in concrete; nothing brightens.

**Honest gaps left.** The 0.8 m vertex grid carries broad strokes only (the
#3233 diagnosis): the corridors read as soft packed bands at distance and
crisp up close; the texture layer already owns the fine grit and this slice
does not re-bake it. Stain placement is deterministic but arbitrary — it
marks where water would pool, not named puddles. The frozen-frame leg proves
aggregate darkening, not per-corridor pixels; the geography claim rides the
per-vertex laws in grindcheck instead. And the worn/clean split is a mesh
palette, not a shader: a future dynamic-wear slice (the run's own scuffs,
slice 170) would want the two palettes composited per-vertex, not swapped.

## Slice 198 — THE PARK HOLDS WATER (#3941)

Slice 197's honest gap, closed: "the stain marks where water WOULD pool, not
named puddles". Three NAMED puddles now sit at the park's true hydrological
basins — probed from `parkHeight`, not placed by eye. Presentation only:
zero sim bytes, RUN_V stays 12, sim.js never hears the word "puddle". The sim
keeps owning the world; `puddles.js` is the law, and the cabinet feeds it the
board's fresh tick facts.

**The law (`puddles.js`).** `PUDDLES` names the three basins: **the trench**
(5, 7 — the gap line's drained floor, flat at -2.2 m, a rain puddle in a gap;
rx 3.5, rz 1.8), **the halfpipe** (-35, -6 — the parabola floor ON the driven
line, -2.8 m at its throat; rx 1.8, rz 8) and **the bowl** (38, -7 — the
apron's run-off sump at -5.0 m; rx 1.6, rz 1.8). `puddleAt(x, z)` answers
`{puddle, k}` with `k = 1 - d²` inside the ellipse and null outside — junk
answers null, the rim is dry concrete. The splash gate is the board's OWN
facts: playing, on the ground (not air, not grind, not manual, not stalled),
at or over `PUDDLE_MIN_SPEED` (2 m/s — under it the board rolls through
silent, a wet edge, no throw), over standing water, and each basin answers
once per `PUDDLE_COOLDOWN_S` (0.35 s) so one crossing throws one fan, never
a per-tick hose. The cooldowns ride the PRESENTATION clock (the cabinet hands
`worldDt84` — the world's own tempo), so a pause holds the water exactly like
the wear dissolve; every reset stands the water still (`puddleReset` — the
harness reset drops in on standing water, same as clean concrete). The
negative control is the park's own geography, not a tuned number: the K1
kicker launches the line OVER the trench, airborne the whole crossing, so the
gap never throws.

**The art (`art.js`).** `buildPuddles` hugs each basin: a polar mesh (9 rings
× 44 segments) whose every vertex sits at `parkHeight + PUDDLE_LIFT` (0.02 m
— one breath above the basin floor, never clips it; the #638 lesson one layer
up), and whose vertex alpha IS `puddleAt`'s own k — the falloff is
single-sourced in the law module, so the pixels and the law can never
disagree about where the water ends. The material is `MeshStandardMaterial`
(roughness 0.14, metalness 0.05), not the wear layer's unlit Basic: the water
picks up slice 196's sky IBL — a wet sheen at dusk, not a decal. Dark wet
concrete (`WATER_RGB` 0x1d2836), zero textures, one mesh per basin, at
renderOrder 3 — over the wear layer (2), water sits on the stained concrete.
`buildRipples` is the surface answering: a pool of 10 flat rings, each
expanding from its splash point over 0.7 s while its opacity fades to zero
(unlit pale blue 0xa8c8d8 — a highlight riding the dark water, never a
glow); idle rings are hidden, zero draw when nothing splashes.

**The wire (`index.jsx`).** The board's fresh facts feed the law under the
wear feed's exact gate — the player's OWN live run on the play screen;
attract demos, replays and the chase never throw it. A hit spends three
things: one low fan off the existing spray pool (`splash()`, heading-forward,
power `min(3, speed × 0.25)`), one ripple ring at the board's point, and one
lowpassed splash voice (`AC.playFilteredNoise(0.22, 0.028, 640 + rand×320)`)
— synthesized, like every sound in the park. `puddleTick` + `ripples.step`
ride `worldDt84`; `puddleReset` rides all three line changes (resume, new
line, harness reset). DEV knobs: `puddles(on)` swaps the group's visibility
(slice 86's hold door, the grindwear A/B pattern) and `puddleProbe()` signs
the session's per-basin splash counts + live cooldowns.

**Proof.** `grindcheck` carries the slice-198 laws and five mutants, all
caught: the geography law (each water heart is the minimum of its own
footprint, sits below the plaza datum, and no 16-direction ring at radius
+1.5 hides a deeper dip), the falloff law (k = 1 at every heart, the rim is
dry — off-ellipse AND in-box corners answer null, junk null, k in 0..1, the
same query twice answers the same basin), the gate law (a playing grounded
board at 8 m/s over the pipe heart throws; air, grind, manual, stall, phase,
a sub-floor roll and dry concrete all answer null), the cooldown law (one
crossing throws once; the presentation clock releases it; reset stands the
water still), the KILLER law (seed 7's REAL bot line through the REAL sim:
the pipe throws ≥ 1×, the trench stays at 0 — airborne over the K1 gap — the
bowl at 0, and the line runs to its natural end: it wins at ~1035 ticks, so
the floor is 900 + a done/phase pin that rules out the 8000 cap), the art
wire and the cabinet wire, and sim solitude. Mutants: `pudorder` sinks the
water under the wear layer (renderOrder 0), `pudrim` kills the rim falloff
(alpha 1 everywhere), `pudgate` drops the splash gates, `pudcd` drops the
cooldown, `pudbox` squares the ellipse — the last three rewrite puddles.js
itself via a base64 import, so a leak in any gate turns the killer law red.

`scripts/grindpuddle.mjs` (advisory) proves the water is REAL on the page,
7/7, twice deterministic. The DRIVE: teleport onto the halfpipe's own
parabola floor (-35, -14, y -2.8) and roll +z through the basin's heart at
10 m/s — the probe counts the pipe throwing while the trench and bowl stay
at 0 (the airborne trench control is NOT faked here: `teleport` forces
`air=false`, so that leg belongs to the Node killer law alone). THE PIXELS:
one teleport onto the trench puddle's heart (5, 7, y -2.2), a 3 s settle for
the follow cam, Escape freezes the frame, then two off/on knob pairs — mean
luminance 147.2 → 139.6 / 139.8, deltas 7.6 / 7.4, spread 0.1: same
direction, past the noise floor, twice; the two dry captures agree exactly
(the knob, not the scene, is the noise floor); the blown band never grows;
zero page errors. The visual pair rides the LIVE frame after resume (the
follow cam converges ~1–2 s after resume, so the shots wait it out). Staging
note kept in the file: the sim has NO rest state on flat ground — the cruise
floor (sim.js:1733) lifts any grounded board under CRUISE_MIN back to it, so
a parked board coasts off the basin in seconds; a 12×250 ms teleport burst
to "park" it was tried and is WORSE (the repeated cam snaps leave the cam
staring at a dark corner, delta 0.0) — one settle + pause is the measured
configuration, and the puddle stays in the cam's view as the board coasts.

**Honest gaps left.** The bowl's sump is never reached by any driven line —
its water is geography, not gameplay, until a future line visits it. The
splash fan is the existing spray pool, not a dedicated water sprite, and the
ripples are flat unlit rings, not surface displacement. The water is a static
mesh: no rain, no evaporation, no depth — slice 197's stain still owns
"where water would pool"; this slice only names the three places it actually
sits. And the airborne trench control is proven by the Node killer law only:
the browser leg's teleport forces `air=false`, so it cannot — and does not
pretend to — prove the gap stays dry in the air.

## Slice 199 — THE PARK WEARS YOUR LINE (#3941)

Slice 170 painted the run's scuffs as an UNLIT black mesh lifted over the park;
slice 196 lit the ground with a sky IBL, so the overlay read as a shadow ON the
ground, not ground. Slice 199 retires the overlay: the scuffs are composited
INTO the park mesh's own vertex palette — `color = worn + (run − worn) · w`,
the weight single-sourced in the law module — so they ride slice 196's sky and
the park's own AO like the concrete they are. Painted == ridden, the #638
lesson now living inside the grid. Presentation only: zero sim bytes, RUN_V
stays 12, sim.js never hears the word "composite".

**The law (`wear.js`).** `wearWeight(alpha, ghost)` is the wear law's own cap
— `min(WEAR_SAT, alpha + ghost)` — moved HERE from the blit so the composite
has exactly one weight. `wearComposite(out, worn, run, alpha, ghost)` lerps
per-vertex with NO zero-weight skip: `worn + (run − worn) · 0` is EXACT in
floats, so a fully-dissolved slate lands byte-exact back on the worn bake —
the return law is what that buys. The composite is a lerp, so `worn` and
`run` are its two exact endpoints and the result can never leave their span:
no overshoot, no palette clobber. The stamps, anchors, dissolve and grain
slices 170–181 own are untouched — only the blit TARGET changed.

**The art (`art.js`).** `buildWearLayer` is GONE and `WEAR_LIFT` retired with
it (the strips are the only unlit alpha mesh left). `buildPark` bakes a THIRD
palette off the SAME `groundWear` sample: `colRun` at full pack (the run's
scuff darkening, ~24%), beside `worn` and `clean`. The mesh's color attribute
is now a LIVE buffer — `colLive`, a copy of `worn` until the first stamp —
and `mesh.userData.refreshRun(w)` composites it per-vertex through
`wearComposite`; `wearCols` carries all four palettes for the knobs.

**The wire (`index.jsx`).** `wearBlit` is `refreshRun`; the slice-179 FIVE
blit doors stand (feed gate, `slateFrame`'s dissolve, resume, new line,
harness reset). `wear(on)` now swaps live↔clean and re-blits on the way back
to live; the new `runwear(on)` swaps live↔PRISTINE `worn` — with the static
bake held byte-identical across the flip, the pixel delta between the two
frames IS the run's line, nothing else. That knob is the browser leg's handle.

**Proof.** `grindcheck` carries the slice-199 laws and four mutants, all
caught: the weight law (the cap lands on EXACTLY WEAR_SAT — 0.7 + 0.6 → 1,
not 1.3 — rides the ghost alone mid-dissolve, never undershoots a real
stamp), the endpoint/span law (zero weight answers the worn bake byte-exact,
full weight the run palette byte-exact, mid-weight strictly INSIDE the span
on every channel), the dissolve-through-palette law (a wiped stamp keeps
darkening the composite mid-window, and WEAR_FADE_S after the wipe every
vertex is byte-exact back on worn, fading false), the KILLER law (seed 7's
REAL bot line paints its honest vertices — ollies and landings, it never
grinds — and a plaza-rail pass then paints the band under the line laws' own
anchors at 0.2 m/tick: every painted vertex rides strictly darker than the
bake and never through the run palette, every untouched vertex stays
byte-exact, the rim 2.4 m off rides clean, and the wipe lands the whole grid
back on worn inside the window), the art wire, the A/B knobs, and sim
solitude. Mutants: `runsat` uncaps the weight, `runflip` reverses the lerp,
`runghost` drops the ghost from the weight, `runcap` severs the run palette
from the blit — each dies. Two earlier slices' silent survivors were re-
anchored to the new wire: `wearnoreset` (its wipe pin watched the retired
overlay's reset) and `pudorder` (its sink watched the retired layer's
renderOrder).

`scripts/grindrunwear.mjs` (advisory) proves the composite is REAL on the
page, 7/7. THE DRIVE: the corridor rides z = -8 on purpose — at z = 0 the
plaza rail's latch window (GRIND_LL 0.6 m, the rail ~0.4 m under a moderate
ollie's apex BY DESIGN) would catch the ollie, pop the board mid-air, and
land the manual press's line in the trench; at z = -8 the nearest rail is
≥ 2 m off the arc. Ollie → the landing's 0.22 s grace → held manual (the
sim's own edge law), five teleport-rewound passes over ONE corridor (the
slate remembers the RUN, not the position) so the alpha saturates: painted
33, max 1. THE FREEZE: rewind to the line's EASTERN tail facing back down
its length (heading π) so the chase cam looks ALONG the band, then Escape —
and settle 2.5 s past the hold door, because the door stops the SIM but the
chase cam keeps converging ~1.5 s after it closes (measured: 20,831 px move
across pause+0.6→1.2 s, then 291 and 216 px once settled — the creep IS the
cam, not the scene). THE READ is a BAND DIFF, not a whole-frame mean: the
captures' raw bytes stay IN PAGE (the canvas's real 2064×1440 readback melts
the CDP evaluate) and the diff counts what MOVED — pristine-vs-pristine 341
px (the noise floor is the knob, not the scene), the two pairs 12,578 /
12,522 px (spread 56), meanΔ 28.7 / 28.4, luminance 156.9→147.9 /
156.8→147.6 (the composite is the DARKER side — strictly darkening), bbox
identical in both pairs (the band ahead of the board, reaching the
camera-side floor). A whole-frame-luminance version of this leg measured
drops of 0.0 / 0.5 and failed its own threshold: a 0.6 m band is ~5% of the
frame, and a frame-wide mean dilutes its drop below any honest threshold —
the band diff is the read. The eye record (`runwear-line.png` /
`runwear-clean.png`) rides the live frame after resume: the scuff corridor
down the middle of the concrete, and the same view pristine.

**Honest gaps left.** The scuffs are vertex-resolution — one vertex wide by
law on the 0.8 m mesh grid, not pixel-resolution, and a line can only DARKEN
the concrete (the run palette is a full-pack scuff; nothing lightens the
slate). The composite re-blits only on changed and slate ticks (`slateFrame`'s
door), so a fresh stamp shows on the next slate frame, never mid-blit. And
the retirement leaves slice 172's polish strips as the park's only unlit
alpha mesh — a future slice may light them the same way the concrete got
lit; today they ride the old recipe.

## Slice 200 — THE STEEL WEARS THE SKY (#3941)

Slice 172's polish strips were the park's last UNLIT alpha mesh: a flat white
vertex-alpha sticker over the ridden steel, while the concrete (197), the
water (198) and the rail steel itself all rode slice 196's sky IBL. Slice 199
retired the concrete's unlit overlay and named this gap in its own honest
gaps; slice 200 lights the strips the same way. The strip is now a lit MIRROR
— `MeshStandardMaterial` at the law module's own finish constants, riding the
sky the same way the water does — so a ground rail reflects the dusk sky
instead of carrying a flat white sticker. The rail cylinders stay
byte-identical; the strip only exists where this run has ground it (alpha 0 =
invisible steel). Presentation only: zero sim bytes, RUN_V stays 12, sim.js
never hears the word "radial".

**The law (`polish.js`).** `POLISH_ROUGHNESS = 0.12` / `POLISH_METALNESS =
0.95` export once each — a mirror over the rail's brushed 0.32 / 0.85, strictly
smoother and brighter, so the polish reads as polished STEEL and not as a
lighter paint. `polishRadial(rail, phi)` is the strip's outward unit radial,
extracted verbatim from slice 172's inline arc frame (world-up projected
perpendicular to the rail axis, q = a × p, radial = cos·p + sin·q) — the SLOPED
rails keep their polish on the side the board actually rides, byte-for-byte.
The alpha laws (stamps, composite, cap, grain) are untouched: this slice lights
the steel, it does not re-price the shine.

**The art (`art.js`).** `buildPolishLayers` ships the lit recipe: one
`MeshStandardMaterial` at the imported constants (the transparent, no-depth-
write, polygon-offset, DoubleSide recipe of the retired slice-170 overlay is
KEPT — the strip must still hug the steel without z-fighting), and the
geometry now sets its **normal** attribute. `polishRadial` is read TWICE: the
position offset rides `rad·rd` and the normal rides `rd` — one helper, two
readers, so the mirror's shading can never diverge from the geometry it
floats on. The unlit `MeshBasicMaterial` recipe is gone from art.js for good
(the slice-170 blit-law pin counts it at ZERO now).

**The proof.** grindcheck's slice-200 block: the normals law — `polishRadial`
answers a unit vector perpendicular to the rail axis on EVERY `RAILS` entry,
rotating uniformly around it (`r(φ)·r(0) = cos φ`), so the strip's shaded
normal IS the direction it floats from the steel; the finish law — the mirror
constants sit strictly below the rail's 0.32 roughness and above its 0.85
metalness, with the `railMat` reference string pinned beside them; the
lit-by-construction pins — one material recipe, one normal attribute, one
helper read twice. Mutants: `polishunlit` (revert the material), `polishnorm`
(drop the normals), `polishflat` (flatten the radial to world-up — the
rotation law dies on every sloped rail). Driven for real: teleport onto the
plaza rail, ollie, latch, grind — the strip paints — then slice 196's `skyenv`
A/B over the `bandProbe` box: mean luma 139.6 sky-on vs 110.3 sky-off
(Δ 29.3). An unlit `MeshBasicMaterial` answers ZERO to that knob; the strip's
pixels now ride the sky. Zero page errors.

**Honest gaps left.** One grind pass is alpha 0.2 — the mirror read at full
polish needs the ~5-pass window the alpha law already prices; this slice
lights the steel, the shine is still earned. The A/B delta is measured on one
ring's 10×7 px box at one seat: the law proves the material family, the pixels
prove it responds, but a per-rail pixel sweep is not written. And the strip's
alpha channel still blits through `refresh` on the slate door — a fresh stamp
shows on the next slate frame, as before.

## Slice 201 — THE SHINE IS EARNED (#3941)

Slice 200 lit the strip as a mirror, but its vertex RGB was a CONSTANT mirror
tint at every depth — only the alpha ramp was earned, so a freshly-latched
strip already reflected full mirror brightness. The shine was switched on, not
earned. Slice 201 grades the strip's OWN RGB through `polishTint()`: a ring's
tint climbs from GROUND STEEL (what unridden steel reads as) toward MIRROR as
that ring's composite alpha climbs 0 → `POLISH_SAT`. With the finish's
metalness 0.95 the vertex RGB is the mirror's F0, so grading RGB grades the
mirror's brightness — physically honest at EVERY depth, not just the ~5-pass
mirror payoff. The alpha laws (stamps, composite, cap, ghost) are untouched:
same v, same cap, same dissolve; only the RGB a ring carries changes.

**The law (`polish.js`).** `POLISH_TINT_RAW = [0.82, 0.85, 0.90]` (ground
steel) and `POLISH_TINT_MIRROR = [0.92, 0.95, 1.0]` (the earned end — slice
200's mirror albedo, moved here with its gradient) single-source the two
ends; `polishTint(v)` lerps between them on `t = clamp(v / POLISH_SAT)`, so
the grade is monotonic in the ring's own composite alpha and saturates with
it. Pure numbers, no three. The cap, the ghost and the dissolve all still read
the same `v` — the gradient rides the alpha law, it never re-prices it.

**The art (`art.js`).** `buildPolishLayers`' `refresh` blit now composites each
ring's `v` through `polishTint` and writes the graded RGB into the vertex
colour (`c[p4+0..2] = t`, `c[p4+3] = v`), so the mirror's brightness climbs
with the earned depth instead of starting at full shine; the strip keeps
slice 200's lit-mirror recipe (transparent, no depth-write, polygon-offset,
DoubleSide, normals from `polishRadial`). The rail itself is WEATHERED in the
same commit — `railMat` 0x6e767f / roughness 0.5 / metalness 0.6 (from 0xb8bec6
/ 0.32 / 0.85). The strip is a mirror over the rail, and a mirror over bright
metal reads the SAME under sky IBL: measured, the strip's whole pixel
contribution against the bright rail was 0.44/255 (visibility ON vs OFF, same
freeze). A darker, rougher, oxidized rail gives the earned mirror the contrast
the eye — and the proof — read against. The weathering is art, not a
measurement crutch: the law is unchanged, the rail is simply no longer a
mirror too.

**The proof.** grindcheck's slice-201 block pins the law's math and the
cabinet's wiring in Node (the grade is monotonic and saturates at
`POLISH_SAT`, `refresh` composites through `polishTint`, the rail reference
string moved with the weathering); mutants `polishflat201` (flatten the grade)
and `polishinvert` (invert the gradient) die. prove-fail: break
`const t = polishTint(v)` in art.js and the suite goes red, restore and green.
The PAGE half is `scripts/grindshine.mjs` (`DEV_PORT=5173 node
scripts/grindshine.mjs`, needs `npm run dev`) — 6/6. The drive is
harness-seated, stated honestly in the leg's header: the teleport hook seats
the board ON the rail at a cap-avoiding stamp slot (t = 0.35 — the three
decorative gold caps at t 0.18/0.5/0.82 occlude the mid ring, so the leg
stamps at t 0.35 = plaza ring 45, an unoccluded ring) with `travel: 0` pinning
t, and the SAME evaluate injects the `grind:start` event the sim would have
emitted at a real latch (teleport's `Object.assign` replaces `sim.events`; the
frame loop drains them fresh into `polishFromEvents`). Five injections climb
the same ring 0.2 → 0.9. The reads crop IN-PAGE from the WebGL canvas: the
canvas is LETTERBOXED (clientWidth 1032×720 over a 2064×1440 backing) while
`bandProbe`'s box is in canvas css px, so the crop scales by
`cv.width / cv.clientWidth` and reads the backing store directly — no DOM
overlay (the Escape hold's pause dim is excluded), no letterbox guesswork.
Results: THE WIRE — all 8 rails echo exactly ONE painted ring at kstamp =
round(0.35·(R−1)) at EXACTLY `POLISH_SAT` (5 × 0.20 → capped 0.9), no second
ring, no jump between rails; THE EARN-CLIMB — the plaza's strip, one seat, one
ring, two freezes: sky-ON box mean at α 0.2 versus α 0.9 climbs 1.39 over a
0.00 shimmer (frozen frame), margin 1.0; THE MIRROR'S SKY — per-rail sky-on
vs sky-off inside one freeze rises Δ41–64 over the noise floor; box-drift held
on all 8; zero page errors.

**Honest gaps left.** The climb is measured on the plaza's ONE ring at ONE
seat, and the earned strip is a THIN DIAGONAL feature: bandProbe's
axis-aligned bounding box is mostly rail + concrete that do not change with
alpha, so the strip's own climb is diluted in the box mean to ~1.4/255. The
margin (1.0) is set to that measured, exactly-reproducible, noise-free signal
because axis-aligned dilution caps the absolute signal; the strip's
sky-reflection MAGNITUDE is proven independently and much larger by the per-rail
A/B (Δ41–64), and the tint math by grindcheck. A per-rail climb sweep (and a
strip-isolating, non-axis-aligned crop) is not written. The drive is
harness-seated — teleport + injected `grind:start`, not a real ollie latch;
slice 172's legs own the approach, and a real run reaches the same stamps
through the same feed, one event law, unchanged. And the A/B delta is the WHOLE
box's sky response (rail + concrete + strip), not the strip alone — the strip's
share of it is the climb, not the A/B.

## Slice 201 — THE ECHO RE-STATES THE CONTRACT (#6045 item 3)

#6045 asked the park for one honest thing on resume: when a run comes back
from the pause screen, the flow chip should re-state the streak you carried
in — without faking a call to do it. Slice 193 proved the carry rides the
save/load boundary; slice 201 gives it a beat. The chip glows the carried
tier for `FLOW_ECHO_T` world seconds, then falls silent. It is a
RE-STATEMENT, not a call: `flowCallStep` never fires, `flowCallN` never
moves — the voice law keeps its word (one call per real rise), and the
slice-185/193 laws stay byte-intact. No banner text changed: #5918's
short-viewport collision is untouched.

**The law (`flow.js`).** `FLOW_ECHO_T = 2.6` exports once — the echo's whole
life in world seconds, a whole number of frames (×60 = 156, integer, so the
world-time decay never drifts a frame). The cabinet imports it on its OWN
line: the slice-185 laws pin the existing flow.js import's exact braces, so
the echo's constant rides beside them, never inside them.

**The beat (`index.jsx`).** `flowCarry` arms the echo from the CARRIED
contract — `{ tier: flowHolds.tier, tick0: sim.tick }` when the held tier is
above zero, `null` otherwise: a fresh run and a legacy pack (no flow key)
resume in silence, exactly like the gift. `resumePending` — the single human
resume path (attract tap via `hud.resumeFn` + KeyR) — adds one soft B5
(987.77) blip gated on the arm; 987.77 collides with no FLOW_CALLS rung
(440/523.25/587.33/880/1046.50/1318.51), so the voice grammar never confuses
the re-statement for a call. The render block decays on WORLD time
(`(sim.tick - tick0) / 60`), sets `data-echo` with the carried tier and a
tier-colored glow (redline 255,77,77 / hot 255,138,61 / warm 255,211,94,
fading with the age) while alive, and removes BOTH the attribute and the
glow on expiry and on the no-echo path. The hide branch clears the echo
before the chip goes dark — a hidden board re-states nothing — and
`startGhost` clears it with the held ticks: the echo dies with the run it
echoed. Both `state()` definitions expose `flowEcho` as a top-level sibling
(`{ tier, tick0 }` or null) so a drive can witness arm and decay without
touching the `flow` object the slice-185/193 laws pin. The sim never sees the
beat: RUN_V stays 12, no echo byte reaches sim.js — presentation, the
cabinet's alone.

**The proof.** grindcheck's slice-201 block, seven laws: the constant's
honest life (one export, 2.6, integer frames); the arm re-states the
contract not the ride (carried tier, one `let flowEcho`, one dedicated
import, and `flowCallStep(` / `flowCallN++` each appear exactly once in the
cabinet — the echo fires NEITHER); the beat dies where the ride ends (hide
clear before the dark, startGhost clear with the held ticks); the beat is
world-time bounded (sim.tick decay, expiry at FLOW_ECHO_T, two removeAttribute
and two standalone boxShadow clears); the voice never confuses the
re-statement for a call (one gated B5, no rung collision); the beat is
observable (both state() siblings); the sim never sees the beat (RUN_V 12).
Five mutants — `echofake` (the arm counts a call), `echozero` (arms on a
zero tier), `echopersist` (drops the hide clear), `echoendless` (freezes the
decay), `echodeaf` (drops the chirp's gate) — each runs the check red on its
own law, caught, green restored. Driven for real, two live checks in
grindlinedrive: the ARM (resume into a carried tier-3 run → `data-echo="3"`,
the redline glow on the chip, `carried.flow.calls === 1` — the first-read
rise fired once; the echo added NO call) and the DECAY (cold teleport freezes
the ticks, 160 banked ticks + one released frame → `flowEcho` null, attribute
gone, glow cleared, screen still 'play' — the echo's own decay is the sole
clearer; the hide branch never fires off-'play'). The gift text still reads
'FLOW REDLINE +4 ◆' exactly; zero page errors. Drive 25/26: the one failure
is the pre-existing attract-teach MANUAL:0f (the rAF-starved manual window
the check's own comment warns about — identical before and after this diff,
which touches no coach code; advisory, documented, not chased).

**Honest gaps left.** The echo glows the CARRIED held tier — the contract's
word — not the live read: a resumed run whose ride has already cooled shows
the tier it carried while the chip itself answers to the ride. The
first-read rise after resume is UNCHANGED (slice 193's honesty: the tracker
is not carried, the first rise fires from zero — a call is a moment, not a
property); the echo is a separate framed beat layered over it, not a
replacement, so the resume window carries the rise's voice pair plus the
chirp's blip — two sounds in one window is the price of re-stating without
faking. The decay needs a rendered frame to be seen (the contract exposes no
`draw`), so the drive banks ticks and releases the loop rather than trusting
`step` alone. And the chirp is the echo's only sound on the human path — the
harness's `restore`/`reset` call `resumeInto` directly, arming the echo
visually in silence, like the gift.

## Slice 202 — THE PLATE RIDES THE MANUAL TOO (#6045)

#6045 item 1: `grindlinedrive`'s attract-teach leg scored `MANUAL:0f` — the
coach-demo manual chip never crossed its readable floor inside the 260 s drive
window, so the sign-off beat `MANUAL` was earned (the bot performs it) but
never *shown*, and the lesson went unteached.

**Root cause.** Manual had exactly one home inside the window: the v2 MANUAL
loop, which arrives past 340 s — outside the drive's clock. The plate (v11) was
the one loop that already rode a manual: the planner hands manual its LOOSE gate
at v11 (`bot.cool === 0`, the same arm live play uses), the owed-mask re-opens
manual when its lit clock sits under the floor, and `pickHint` returns it. But
`pickDemo` promises only `DEMO_BASE.concat(extra)`, and `LOOP_EXTRA[11]` was
`['rung']` — slice 133 grew the rung's word and never carried manual beside it.
The filter killed the hint the planner was already giving, so the chip was never
promised, never lit, never crossed the floor. The probe made it concrete: the
rotation reaches v11 at ~168 s (47 samples, hints only `null`/`"rung"`),
`demoLit.manual` stayed 0 for the ENTIRE run, and the 21 s of `seen.manual`
were earned incidentally during v4's idle gate — earned but never shown.

**The fix is one array.** `LOOP_EXTRA[11] = ['manual', 'rung']` (coach.js):
the plate's loop now carries manual beside rung, matching the planner's own law.
The array's order is cosmetic — `extra` is an inclusion filter, never a priority;
`pickHint`'s return is untouched, and the truth table is untouched (the live133
fixtures carry `manual: true`, so the manual gate stays silent at the plate; the
driven leg's equalities hold because the mirror closer already closes rung at the
cap, the manual gate is silent during the hold, and `lit.rung` counts the same
ticks on both sides). The mirror chip, the floor lock and the owed mask need no
edits: they were already built for a second word.

**Honest amendments.** Slice 133's pin said rung was key 11's "only word" — that
was rung's exclusivity among the LOOPS' words, not a claim that v11 skips
manual; the planner's loose gate is the spec, and the pin grew manual's word the
way C132's description already grew slice 133's honestly. Five JSON pins, four
mutant search strings (the dare-leak mutant's replace side too, so it isolates
the leak alone), and two join pins amended; no prose law changed meaning.

**Proof.** `grindlinedrive` 24/24 — the teach leg now reads
`MANUAL:0f~0.50s`: the contract's lit clock carries manual across its 0.5 s
floor (the DOM frame count is 0 because software-render rAF starves below the
~0.45 s land-bound window — the drive's own comment names the lit clock the
honest visibility witness, and it is: 0.50 s ≥ floor). Sign-off keeps all seven
✓, the chip-DOM agreement leg passes, and the resume/line/redline legs are
untouched. The pre-fix probe (`demoLit.manual` = 0, 47 v11 samples) is the
before; the drive's `~0.50s` is the after.

## Slice 202 — THE WATER REMEMBERS THE PASS (#3941)

Slice 198 named the puddles but left its own gap honest: "the ripples are
flat unlit rings, not surface displacement." The splash threw a fan and a
pale ring STICKER floated over the water while the surface itself never
answered — and the ring's own numbers (life, travel, fade) lived in art.js,
not the law. Slice 202 moves them into puddles.js and gives the water a
surface: the ring highlight rides the law's crest, and the basin's vertices
displace under it, normals and all, so the swell catches slice 196's sky IBL
instead of sliding past it.

**The law (`puddles.js`).** Five numbers single-source the ripple:
`RIPPLE_LIFE_S = 0.7` s, `RIPPLE_R0 = 0.2` m (crest radius at birth),
`RIPPLE_SPAN = 1.5` m (how far the crest travels over its life),
`RIPPLE_BAND = 0.5` m (the swell's width), `RIPPLE_AMP = 0.05` m (the crest
height at birth). `rippleRadius(age)` is the crest's own radius, clamped at
both ends; `rippleCrest(d, age)` is a CREST-ONLY raised cosine — 0 outside
the band, 0 once the ring is dead, peaking at `RIPPLE_AMP · (1 − t)` exactly
on the crest's radius — so the water rises where the ring passes and never
digs a trough through the basin floor (PUDDLE_LIFT is only 0.02 m).
`rippleSwellY(rings, x, z)` sums the field over the live rings: a ring only
swells the water near its OWN birth point (the band gate reads zero 50 m
away), junk rings and junk points answer 0, and the rest state is exactly 0.
Pure numbers, no three; art.js re-declares no local RIPPLE_LIFE_S anymore.

**The art (`art.js`).** `buildRipples`' pool now carries `{x, z, age}`
counting UP: the ring's scale IS `rippleRadius(age)`, its opacity fades with
its life, and its y is `baseY + rippleCrest(r, age)` — the highlight rides
the crest it draws, so sticker and swell read ONE law. `rings()` hands the
live field to the art half, `crest()` signs the tallest lift for the probe,
`reset()` drops every ring on a wipe. `rippleSwell(puddleGroup, rings)`
displaces each basin's vertices by the field and RECOMPUTES THE NORMALS —
the raised crest catches the sky, the gap slice 198 left honest. While no
ring is alive one final pass restores the rest state from
`mesh.userData.baseY` (a build-time copy) — byte-identical to the build —
and the mesh sleeps: idle costs zero. The cabinet wires it in the SAME tick
line as the ring step (`ripples.step(worldDt84); rippleSwell(puddleGroup,
ripples.rings())`), so the swell is never a frame behind the sticker, and
all three slates drop the rings with the water. Zero sim bytes: RUN_V stays
12; sim.js never hears the word.

**The proof.** grindcheck's slice-202 block pins the law on the MUTANT
module (the crest's peak sits on its own radius at AMP·(1−t), the band edge
and midpoint answer the raised cosine's own numbers, dead and junk ages 0,
the field superposes exactly, two rings at twice AMP on their shared point),
the art wire (the ring's y rides the crest, the surface displaces, the
normals recompute, the rest state restores) and the cabinet wire (the same
tick line, three slates, the DEV `rippleProbe`); mutants `rippledead`
(zeroes the crest), `ripplescope` (kills the fade), `rippleflat` (boxes the
band), `rippletravel` (freezes the crest's radius), `ringfall` (drops the
highlight off the crest) and `swellflat` (stops the surface answering) all
die; prove-fail: break the tick line and the suite goes red, restore and
green. The PAGE half is `scripts/grindswell.mjs` (`DEV_PORT=5173 node
scripts/grindswell.mjs`, needs `npm run dev`) — 7/7. The drive is
grindpuddle's own: teleport onto the halfpipe's floor and roll through the
basin at 10 m/s, the ring thrown by the board's REAL splash facts (no
injected event). An in-page poll owns the 0.7 s life: born at +252 ms with
rings 2 over the crossing (the cooldown law), crest max 0.049 m ≈ the law's
AMP, swell max 0.048 m — the basin's OWN vertices displaced, the surface
answering under the ring. Escape freezes the swell mid-life (the frozen
probe still counts rings 1, crest 0.049, swell 0.047 — worldDt84 = 0), and
once the board leaves the basin and the last ring dies the probe answers
rings 0 / crest 0 / swell 0: the restore pass is real on the page. Slice
198's own leg (`grindpuddle.mjs`) still passes 7/7 after the rework.

**Honest gaps left.** The swell is CREST-ONLY: a real ripple carries a
trailing trough, and this law does not — a negative swell would dig through
the 0.02 m lift onto the basin floor, so the water rises and the floor is
never touched. The crest is 5 cm on a multi-meter basin: at 1280×720 the
swell's pixel signature is SUBTLE by design, and the leg's proof is the
probe's vertex-displacement numbers, not a luminance A/B — the captures
(`swell-live.png`, `swell-rest.png`) record the scene (the ring visible over
the wet stain), not the 5 cm bump; a per-vertex normal-sheen A/B is not
written. The basin mesh keeps slice 198's 9 rings × 44 segments: the 0.5 m
band is covered, but a single INSTANT swell read can answer 0 between two
vertices as the crest sweeps, so the leg takes the ring's LIFETIME max —
stated honest, the wait is the leg's, not the law's. The ring highlight
remains slice 198's unlit pale-blue annulus riding the crest; the SURFACE
below it is lit (normals + sky IBL), the sticker is not — lighting the
sticker is a later slice's work, not this one's. And the drive is
harness-seated (teleport onto the basin's floor); the real run reaches the
same basin through the same gate, and grindcheck's killer law owns the
airborne trench control this leg cannot fake.

## Slice 203 — THE STICKER WEARS THE SKY (#3941)

Slice 202 shipped the water a surface and left its own gap honest: "the
SURFACE below it is lit (normals + sky IBL), the sticker is not — lighting
the sticker is a later slice's work." This is that slice. The ripple
highlight was a `MeshBasicMaterial` — self-colored, the same pale blue at
noon and at night: a sticker PASTED over the water while the water beneath
it answered the sky. The ring is now lit water.

**The change (`art.js`, one material).** The ring's `MeshBasicMaterial`
becomes a `MeshStandardMaterial` with the water's OWN response —
`roughness: 0.14, metalness: 0.05`, the same numbers the basin surface
carries — so sticker and surface never disagree about what water looks
like. The annulus faces up, so under the global `scene.environment`
(slice 196's sky IBL at `SKY_ENV_INTENSITY`) it samples the same sky rows
the water does: its sheen is the sky's and not its own. No per-material
envMap wiring, no emissive — "never a glow" survives as a law the material
itself enforces: a dark park darkens the ring instead of pasting a
self-lit sticker over it. Slice 202's law is untouched: the five numbers,
the crest-ride (`baseY + rippleCrest`), the life fade, the swell
displacement, the same-tick wiring, zero sim bytes — a material swap does
not move a single vertex law, and the grindswell leg's probe numbers must
not move.

**The proof.** grindcheck's slice-203 block pins the material law on the
MUTANT source: the ring's material is the exact lit standard literal (no
emissive, no per-material envMap), the unlit `MeshBasicMaterial({ color:
0xa8c8d8 …` sticker is gone, and `roughness: 0.14, metalness: 0.05` rides
BOTH the basin surface and the ring (×2) so the match is pinned, not
promised; a second pin re-owns slice 202's literals (the fade, the
crest-ride, `rippleSwell`) so a material swap cannot quietly move the
water's law. Mutants `stickunlit` (revert to MeshBasicMaterial — the
sticker is pasted back) and `stickglow` (add emissive — the ring glows on
its own) both die. The page legs re-run as-is: grindswell 7/7 (the probe
numbers are vertex laws; the material swap leaves them byte-identical) and
slice 198's grindpuddle leg.

**Honest gaps left.** The pixel sheen A/B is still unwritten (slice 202's
gap (b)): at 1280×720 the ring is a few pixels wide and the lit-vs-unlit
difference rides the sky's brightness at that instant — the proof is the
material law, not a luminance A/B. The ring remains slice 198's flat
annulus (no curvature shading of its own — it is a raised film of water,
not a lens); shading the annulus by the crest's SLOPE is a later slice's
work. And the fog law is untouched: the ring keeps `fog: false` (a crisp
highlight near the player), the basin surface keeps the park's fog — if
that ever reads as disagreement, it is a one-key slice, not this one's.

## Slice 204 — THE FILM RIDES ITS OWN CREST (#3941)

Slice 203 left its own gap honest: "the ring remains slice 198's flat
annulus (no curvature shading of its own — it is a raised film of water,
not a lens); shading the annulus by the crest's SLOPE is a later slice's
work." This is that slice. The ring was a flat sticker riding the crest —
the highlight had no face of its own for the sky to catch.

**The change (`art.js`, one profile).** The annulus gains curvature to
ride: `RingGeometry(0.82, 1, 32, 3)` — 3 phi segments, 4 radial rows at
unit radii 0.82 / 0.88 / 0.94 / 1.0 — and every mesh now owns a CLONE of
the master geometry (the pool's riders never fight over one flat shape;
the material stays shared). `curveRing(it, r, age)` writes each vertex's
local height as `rippleCrest(unitR · r, age) − rippleCrest(r, age)` and
recomputes the normals: the outer edge (unitR = 1) sits exactly on the
crest line the mesh origin already rides, and the inner rows dip by the
raised cosine's own fall toward the peak — the film IS the wave face, and
its normals shade by the crest's slope under slice 203's lit material.
The mesh origin law is untouched (`position.y = baseY + rippleCrest(r,
age)`), so a vertex's world Y is `baseY + rippleCrest(unitR · r, age)` —
the film and the swell below it read ONE law at every radius. The profile
writes on `spawn()` too, so the rest state is pure: no first-frame pop.
The unit radii are precomputed once per geometry (`Math.hypot` over the
rotated vertices); per frame only live rings are re-curled. Slice 202/203
laws untouched: the five numbers, the crest-ride, the fade, the scale,
the material, `rippleSwell`, zero puddles bytes, zero sim bytes — the
film re-shapes geometry inside the ring's own footprint and nothing else,
so the grindswell leg's probe numbers do not move.

**The proof.** grindcheck's slice-204 block pins the film law on the
MUTANT source: the 4-row annulus, the per-ring geometry clone, the
precomputed unit radii, the `crest(unitR · r) − crest(r)` profile with
`computeVertexNormals`, and the spawn-time write — plus an untouched-laws
pin re-owning slice 202/203's literals (the origin ride, the fade, the
scale, `rippleSwell`) and zero-byte pins on puddles.js and sim.js. A
headless runtime proof runs the REAL module: two riders at different
ages own different geometries, every vertex sits exactly on the law's
world height (outer edge on the crest line, inner rows dipping by the
cosine's fall — spread > 5 mm mid-life), the normals tilt with the slope
(a flat annulus would answer 1), and a fresh spawn is already curved.
Mutants `flatfilm` (flatten the annulus), `originwrong` (drop the
−crest(r) term — the film double-counts the origin's rise), `nonormal`
(stale flat shading) and `sharedgeo` (one shared flat shape again) all
die. The page legs re-run as-is: grindswell 7/7 with the probe numbers
byte-identical (the film lives inside the ring's own footprint; the
basin's swell field never hears it).

**Honest gaps left.** The film's own crest is its whole law: where TWO
rings overlap, each film shades its OWN crest — the superposed swell the
basin reads (rippleSwellY sums every ring) is not composited into the
film's face, so a crossing reads as two faces, not one. Composing the
field across rings is a later slice's work. The curvature's resolution
is the geometry's (4 radial rows): the dip is smooth but coarse, and a
finer band would be a segment-count knob, not a law. And the pixel sheen
A/B is still unwritten (slice 202's gap (b), restated by 203): at
1280×720 the ring is a few pixels wide and the slope-shading difference
rides the sky's brightness at that instant — the proof is the law and
the runtime geometry, not a luminance A/B. The fog law is untouched: the
ring keeps `fog: false`, the basin surface keeps the park's fog.

## Slice 205 — THE FILM READS THE FIELD (#3941)

Slice 204 left its own gap honest: "where TWO rings overlap, each film
shades its OWN crest — the superposed swell the basin reads is not
composited into the film's face, so a crossing reads as two faces, not
one. Composing the field across rings is a later slice's work." This is
that slice. Two rings crossing over a puddle were two raised films each
riding its own wave, over water that was already ONE composited surface.

**The change (`art.js`, one additive term).** The film now reads the LAW's
own field: on top of slice 204's own-crest profile, every vertex adds
`rippleSwellY(field, wx, wz)` at its OWN world position (`wx = x + localX ·
r`, `wz = z + localZ · r` — the vertex under the ring's scale), the same
function the basins read in the same tick. A vertex's world Y is therefore
`baseY + rippleSwellY(field, wx, wz)`: the film floats at constant lift
over the COMPOSITED water, and where two rings cross the surface reads as
ONE, not two faces. The own-crest term cancels inside the sum (the
own-ring distance under the scale IS `unitR · r`), so what remains is
exactly the OTHER rings' crests — and `cross()` signs the tallest of those
lifts. The guard `field.length > 1` makes a lone ring byte-identical to
slice 204's law (degenerate subsumption — the slice's own runtime probe
still passes untouched). `step()` is two-pass: advance every ring (slice
202's literals intact), then curve every live ring against the FINAL field
this tick — the same field `rippleSwell` hands the basins in the same
line, so film and surface never disagree and the film is never a frame
behind (the curving pass reads `r = the scale`: slice 202's own law, the
scale IS the crest radius). `spawn()` takes the field too — a ring born
over a living crossing is born composed, its face already carrying the
lift (no first-frame pop; the world tick's step lifts the origin onto the
crest line in the same frame, spawn running first). The field rides on the
item (`it.field`, the same-tick reused-array precedent `rings()` set);
`curveRing`'s signature is untouched. Slice 202/203/204 laws untouched:
the profile line, the origin ride, the fade, the scale, the material,
`rippleSwell`, zero puddles bytes, zero sim bytes — the film reads the
field inside its own footprint and nothing else, so the grindswell leg's
probe numbers do not move.

**The proof.** grindcheck's slice-205 block pins the film-reads-field law
on the MUTANT source: the guard, the world position under the scale, the
additive write, the ONE-source live field (`liveField` — `rings()` and the
two-pass step both read it), the spawn-time field, `cross()` and the
`filmProbe` DEV hook — plus an untouched-laws pin re-owning slice
202/203/204's literals and zero-byte pins on puddles.js and sim.js. A
headless runtime proof runs the REAL module: a LONE ring is slice 204's
law exactly (every vertex at `baseY + crest` at its own radius, `cross()`
zero); two crossing rings (A aged 0.35, B aged 0.15 — the bands cross)
compose into ONE surface, every vertex of every live ring sitting at
`baseY + rippleSwellY` of the final field this tick (1e-6, float32 dust),
the tallest crossing lift positive (> 5 mm — the geometry lands ~3.9 cm)
and `cross()` equal to the INDEPENDENT sum of the other rings' crests,
the normals tilting with the composited slope; a ring born over a living
crossing has its FACE already composed; and one step re-curves every live
ring against the final field (the catch-up — the world height completes
in the frame the ring is born). Mutants `ownonly` (drop the field term —
the film reads only its own wave), `crosswrong` (read the field at unit
scale — the wrong world position) and `spawnflat` (birth over a flat
field — first-frame pop) all die. The page legs re-run as-is: grindswell
with the probe numbers byte-identical, and the new `filmProbe` signs a
positive cross over two overlapping splashes with zero page errors.

**Honest gaps left.** The composition is of the SHAPE, not the pixels:
where two films cross, the geometry composites into one surface but the
two transparent meshes still blend per-mesh (the crossing's pixel alpha
doubles — a per-ring alpha law at the crossing is a later slice's work,
and #5829's sharper-texture backlog owns the grain side). The composition
is crest-only by inheritance: slice 202's law never digs a trough, so a
crossing lifts and never dips (the basin floor stays untouched — that is
the law, not a gap to close). The cross term inherits the profile's
resolution: 4 radial rows, so the composited lift is as coarse as the
face it rides (a finer band is a segment-count knob, not a law). And the
pixel sheen A/B is still unwritten (slice 202's gap (b), restated by 203
and 204): at 1280×720 the ring is a few pixels wide — the proof is the
law and the runtime geometry, not a luminance A/B. The fog law is
untouched: the ring keeps `fog: false`, the basin surface keeps the
park's fog.

## Slice 206 — THE CROSSING KEEPS ONE ALPHA (#3941)

Slice 205 left its own gap honest: "The composition is of the SHAPE, not
the pixels: where two films cross, the geometry composites into one
surface but the two transparent meshes still blend per-mesh (the
crossing's pixel alpha doubles — a per-ring alpha law at the crossing is
a later slice's work)." This is that slice. Two crossing rings each
painted at the fade, so the shared pixels composited (src-over) to
1 − (1−fade)² — nearly double a single film's density. The crossing read
as two inks stacked, not one film's worth.

**The change (`art.js`, one yield law, opacity only).** `fadeBase(it)` is
ONE source for the yield's readers: slice 202's fade literal
`0.45 · (1 − age/LIFE)` now appears exactly twice in the file — the
advance-pass line (byte-untouched, its pin counts the expression 2×) and
`fadeBase`. `bandCross(a, b)` is the exact triangle law: the rings'
annulus bands ([0.82·r, r], r = the scale — slice 202's own law, the
scale IS the crest radius; 0.82 is the geometry's own inner ratio, a
matched literal pinned on both sides) share a pixel iff `lo ≤ d ≤ hi`
with `lo = max(0, 0.82·ra − rb, 0.82·rb − ra)` (the shells' own gap) and
`hi = ra + rb` — the law of cosines' own existence condition. It covers
the circle-crossing case AND the nested case (a small ring inside a big
ring's disk whose far edge rides the big ring's annulus — the circles
never cross, the bands still share pixels), and refuses the hole case (a
fresh ring inside an old ring's hole shares no pixel — `lo` refuses it).
`alphaYield(it, field)` solves the identity backwards: k films sharing a
pixel composite to `1 − (1−a')^k`; setting THAT equal to the single-film
fade base gives `a' = 1 − (1−base)^(1/k)`, so the k-film crossing lands
on base EXACTLY — the crossing keeps ONE film's density. k = 1 answers
base EXACTLY: a lone ring and every non-crossing crowd member stay
slice 205's law byte-identical (degenerate subsumption). The yield is
written in `spawn()` (a ring born over a living crossing is born thin —
no first-frame pop) and in `step()`'s second pass (final radii, final
field — never a frame behind). `crossAlpha()` signs the thinnest yield
ratio on the live field (min opacity/fade; 1 while nothing yields) and
the DEV `alphaProbe` hands it to a browser. Zero sim bytes, zero
puddles bytes, geometry untouched — the yield writes opacity only, so
the grindswell/grindfilm probe numbers cannot move.

**The proof.** grindcheck's slice-206 block pins the yield law on the
MUTANT source: fadeBase's ONE-source status (the fade expression exactly
2×, the advance line byte-identical), bandCross's triangle law (the lo
and hi lines), the yield identity, the k-count line, both write lines,
`crossAlpha()`, the geometry's 0.82 literal and the `alphaProbe` hook —
plus an untouched-laws pin re-owning slice 202–205's literals and
zero-byte pins on puddles.js and sim.js. A headless runtime proof runs
the REAL module and re-derives k with its OWN triangle code and the live
`RIPPLE_LIFE_S` (never the module's functions, never a hardcoded
lifetime): a LONE ring answers the fade EXACTLY (the scale still rides
`rippleRadius` — the yield writes opacity only) and `crossAlpha()` stays
1; a same-age pair walks until their bands cross (the poll never
hardcodes the frame), each yields for its share (k = 2), and the
src-over composite of the pair lands on the fade base exactly; a ring
born over the living crossing is born thin (k = 3 at age 0) and one step
re-yields the whole field; a ring 8 m away never band-crosses — k = 1
under a crowd, the fade exactly, `crossAlpha()` stays 1; nested: a small
ring born INSIDE a big ring's disk (the circles never cross —
`d < |ra − rb|`) still band-crosses by the shells' own gap and both
yield; hole: a ring born inside the big ring's HOLE (`d < 0.82·ra − rd`)
shares no pixel and answers the fade EXACTLY. Mutants `doublealpha`
(answer the fade for every ring — the crossing never thins, two films
still double-draw), `kcountwrong` (count every peer regardless of the
bands — a far crowd thins its members), `nestedblind` (replace the
shells' gap with `|ra − rb|` — the hole law dies and nested pairs stop
crossing) and `powwrong` (divide the fade instead of solving the
identity — the composite misses base) all die. The page leg is the new
`grindalpha`: grindfilm's own slow basin drive, an in-page poll
resolving on the JOINT condition (rings ≥ 2 ∧ cross > 0.005 ∧
thin < 0.999) — caught at +477 ms with thin 0.528 (the k=2 yield ratio)
and cross 0.049 m: the field composes (slice 205) exactly where the ink
yields (slice 206), one field, one frame. The rest act: rings 0, thin 1
— no phantom film AND no phantom yield on a still pond. grindswell (7/7)
and grindfilm (5/5) re-run as-is, numbers unmoved.

**Honest gaps left.** The yield is a PER-RING scalar: a crossing ring
dims its whole annulus, not just the shared band — the pixels at its far
edge paint thinner than the pixels it shares (a per-vertex alpha law is
a later slice's work, and #5829's sharper-texture backlog owns the grain
side). Unequal-age pairs composite BETWEEN the two fades: each ring
yields for its own share, so the exact single-film density lands only
where the pair shares k and age (the identity is per-ring, not
per-pixel). The 0.82 is a matched literal — the geometry's own inner
ratio, pinned on both sides by grindcheck; if the ring geometry's inner
ratio ever changes, bandCross must follow. The swell kernel is WIDER
than the ink band (the raised cosine spans r ± 0.25 m, the band is
[0.82r, r]), so a vertex can read a peer's crest in a frame where the
bands are still disjoint — the joint moment is where the two coincide,
and grindalpha polls for exactly that frame rather than assuming it.
And the pixel sheen A/B is still unwritten (slice 202's gap (b),
restated by 203–205): at 1280×720 the ring is a few pixels wide — the
proof is the law, the runtime geometry and the page's probe, not a
luminance A/B. The fog law is untouched: the ring keeps `fog: false`,
the basin surface keeps the park's fog.

## Slice 207 — THE BAND YIELDS WHERE THE BANDS MEET (#3941)

Slice 206 left its own gap honest: "The yield is a PER-RING scalar: a
crossing ring dims its whole annulus, not just the shared band — the
pixels at its far edge paint thinner than the pixels it shares (a
per-vertex alpha law is a later slice's work…)." This is that slice.
Two rings crossing at the fade: the shared band should dim — but the
far edge, which no peer's band touches, was dimmed anyway. The ring
painted one scalar for two different answers.

**The change (`art.js`, the yield goes per-VERTEX).** `bandCovers(j,
wx, wz)` is the POINT answer to 206's triangle law: the peer's annulus
band ([0.82·rj, rj], rj = the peer's scale — slice 202's own law, the
scale IS the crest radius; 0.82 = the geometry's own inner ratio, the
matched literal pinned on both sides) covers the vertex's OWN world
position iff `0.82·rj ≤ d ≤ rj`. A point inside the peer's hole sits
outside the band — the hole law is now a COROLLARY of the point test,
not a special case — and a far peer (d > rj) covers nothing, so a
crowd cannot thin a stranger. `vertexYield(it, field)` counts, per
vertex, k_v = 1 + the peers whose band covers IT, and solves 206's
identity per-pixel: the k-film src-over composite `1 − (1−a')^k`
solved back to the single-film fade base, NORMALIZED to the ring's own
fade — `ratio = (1 − (1−base)^(1/k_v)) / base`. k_v = 1 answers ratio
EXACTLY 1: the lone edge of a crossing ring, and every lone ring,
paints the ring's own fade (slice 205's law per-pixel); same-age pairs
still composite to base EXACTLY at every shared pixel. The carrier is
a per-vertex color attribute (itemSize 4, RGB pinned WHITE — the
ring's own ink stays the material's — alpha carries the ratio,
`vertexColors: true` rides the same lit-water material);
`material.opacity` keeps slice 202's byte-untouched advance fade
(the expression still appears exactly 2× — the advance line and
`fadeBase`), so the effective vertex alpha = fade × ratio. `spawn()`
AND the step's curving pass both write it (born thin, never a frame
behind). `crossAlpha()`/`thinShare()` replace 206's ring-level
`bandCross`/`alphaYield` — the min vertex ratio and the share of
yielding vertices sign the field for the DEV `alphaProbe`. Zero sim
bytes, zero puddles bytes; slice 204's shading and 205's swell numbers
cannot move (the yield writes the color attribute only).

**The proof.** grindcheck's slice-207 block pins the law on the MUTANT
source: bandCovers' point test (the band line, the hypot, the self-
exclusion), the ratio identity and its k_v = 1 edge, the carrier
(itemSize-4 attribute, RGB pinned white, `vertexColors: true`), both
write lines, `crossAlpha()`/`thinShare()`, the ring-level vocabulary's
exit, plus an untouched-laws pin re-owning slices 202–205's literals
(the wx/wz pair appears exactly 2× — curveRing and the yield read the
SAME world position) and zero-byte pins on puddles.js and sim.js.
Slices 203 and 205 re-own their shared literals: 203's material pin
now carries `vertexColors: true` (stickglow retargeted to the same
clause), 205's world-position pins moved 1× → 2× (crosswrong still
replaces curveRing's occurrence — the count drops 2→1, still caught).
Five runtime legs run the REAL module and re-derive the coverage with
the check's OWN point test and live `RIPPLE_LIFE_S` (never the
module's functions, never a hardcoded frame): a LONE ring answers
ratio EXACTLY 1 at every vertex (the scale still rides `rippleRadius`)
and the probes stay pure; a same-age pair walks until their bands
cover a vertex of EACH (the poll never hardcodes the frame) — every
covered vertex answers k = 2 by the point test, the law holds at every
vertex, the src-over composite lands on the fade base, the far edge
stays 1 (the MIXED annulus, `thinShare()` strictly between 0 and 1);
a ring born with its center ON a wide band is BORN thin (the shared
pixels answer the law at age 0) and one step re-yields the whole
field (the thin alphas move and still answer the law); a ring 8 m away
covers nothing — k = 1 under the crowd, ratio EXACTLY 1; nested+hole:
a ring born INSIDE a big ring's hole is born clean (share 0) yet
NESTED — one step on, its far arc rides the big ring's annulus and
yields (k = 2) while its near arc stays in the hole and answers ratio
EXACTLY 1. Mutants `selfcount` (counts itself — a lone ring dims),
`diskblind` (the hole dies — `d ≥ 0` covers the disk), `crowdblind`
(counts every peer — a far crowd thins its members), `ratiowrong`
(`1/k` instead of the normalized identity — the composite misses
base) and `bornonly` (the step never re-yields — the alphas go stale)
all die. The page leg is `grindalpha`, amended for 207: the joint poll
resolves on rings ≥ 2 ∧ cross > 0.005 ∧ thin < 0.999 ∧ share < 0.999
— caught at +630 ms with thin 0.52 and share 0.087: the per-vertex
yield is live on the page (some vertex's world position sits inside a
peer's band) AND the thinning stays inside the band (8.7% of the live
vertices yield; the far edge keeps painting the ring's own fade). The
rest act: rings 0, thin 1, share 0 — no phantom film AND no phantom
yield on a still pond. grindswell (7/7) and grindfilm (5/5) re-run
as-is, numbers unmoved.

**Honest gaps left.** The yield is per-VERTEX, not per-pixel: the
annulus lattice is 33 angles × 4 radial rows (132 vertices), so the
band's thinning is resolved at the vertex granularity and pixels
between vertices interpolate it — a crossing region too small to hold
a lattice vertex is invisible to the yield (a sharper lattice or a
shader-side law is a later slice's work, and #5829's sharper-texture
backlog owns the grain side). Unequal-age pairs still composite
BETWEEN the two fades: each vertex solves the identity against its OWN
ring's base, so the exact single-film density lands only where the pair
shares age (the identity is per-vertex, but the base is per-ring). The
carrier assumes RGB stays white — `vertexColors` multiplies the
material's ink by the vertex color, so painting RGB would move the
ring's own hue; the pins hold it at 1. The 0.82 is still a matched
literal — now in `bandCovers` as well as the geometry; if the ring
geometry's inner ratio ever changes, the point test must follow. The
swell kernel is still WIDER than the ink band (the raised cosine spans
r ± 0.25 m, the band is [0.82r, r]), so a vertex can read a peer's
crest in a frame where the bands are still disjoint — the joint moment
is where the two coincide, and grindalpha polls for exactly that frame.
And the pixel sheen A/B is still unwritten (slice 202's gap (b),
restated by 203–207): at 1280×720 the ring is a few pixels wide — the
proof is the law, the runtime geometry and the page's probe, not a
luminance A/B. The fog law is untouched: the ring keeps `fog: false`,
the basin surface keeps the park's fog.

## Slice 208 — THE YIELD READS THE PIXEL (#3941)

Slice 207 left its own gap honest: "The yield is per-VERTEX, not
per-pixel: the annulus lattice is 33 angles × 4 radial rows (132
vertices), so the band's thinning is resolved at the vertex granularity
and pixels between vertices interpolate it — a crossing region too
small to hold a lattice vertex is invisible to the yield (a sharper
lattice or a shader-side law is a later slice's work…)." This is that
slice — the shader-side law. Two rings crossing: 207 thinned the
lattice and let the GPU interpolate; the pixels BETWEEN lattice points
were nobody's answer. Now every pixel answers the law itself.

**The change (`art.js`, the carrier moves into the fragment shader).**
The ring's material loses `vertexColors: true` and the color attribute
— superseded out, the way 207 sent the ring-level `bandCross`/
`alphaYield` out — and gains `customProgramCacheKey` +
`onBeforeCompile`. The vertex side injects one varying:
`vPixelWorld = (modelMatrix · position).xyz` — it rides the curved film
because `curveRing` rewrites `position` every tick. The fragment side
answers the law after `#include <color_fragment>` (where `diffuseColor`
is already `vec4(diffuse, opacity)` — slice 202's fade rides `opacity`,
byte-untouched): for each of the 10 uniform slots, the point test
`step(0.82·pr.z, d) · step(d, pr.z) · step(float(i), uPeerCount)`
counts the peers whose annulus band covers THIS pixel's OWN world
position (k = 1 + covered; unused slots carry rj = −1 — `step(d, −1)`
can never cover — and the count gate refuses slots past the live
peers), and the k-film identity `(1 − (1−uBase)^(1/k)) / uBase` —
`yieldRatio`'s mirror, pinned on both sides — multiplies
`diffuseColor.a`. k = 1 answers ratio EXACTLY 1: the lone ring and the
far edge paint the ring's own fade (slice 205's law per-pixel). ONE
law, two readers: `bandCovers` stays the point test's statement,
`yieldRatio` the identity's single JS source, and `peerYield(it,
field)` fills the per-ring uniforms (uPeers: vec3 x/z/rj minus self,
uPeerCount, uBase — `fadeBase` stays ONE source, the expression still
appears exactly 2×) at the SAME lattice points 207's attribute carried
for the probes (`yieldSample`): the page's numbers do not move while
the rendered pixels answer the law per-pixel. The feed array is as
long as the pool (RIPPLE_POOL = 10), so no ring can ever overflow it.
`spawn()` AND the step's curving pass both fill it (born thin, never a
frame behind). Zero sim bytes, zero puddles bytes; slice 204's shading
and 205's swell numbers cannot move (the yield writes uniforms and the
shader's alpha only).

**The proof.** grindcheck's slice-208 block pins the law on the MUTANT
source: the GLSL point test (the 0.82 matched literal — the geometry's
inner ratio, `bandCovers` in JS, the shader's step factors), the
identity and its k = 1 edge, the varying, the uniform feed (uPeers
minus self, uPeerCount, uBase; the fade expression exactly 2×, the
advance line exactly 1×), `customProgramCacheKey`, both fill lines,
the probes, and 207's carrier's exit (`vertexColors` + the color
attribute: 0 occurrences), plus an untouched-laws pin re-owning slices
202–205's literals (the wx/wz pair appears exactly 2× — `curveRing`
and the lattice sampler read the SAME world position) and zero-byte
pins on puddles.js and sim.js. Slice 203's material pin re-owns the
literal (`vertexColors` left it; stickglow retargeted to the `fog:
false` clause). Five runtime legs run the REAL module and re-derive the
coverage with the check's OWN point test and live `RIPPLE_LIFE_S`
(never the module's functions, never a hardcoded frame): a LONE ring
answers ZERO peers (every slot rj = −1 — can never cover), ratio
EXACTLY 1 at every lattice point, the probes stay pure — and the
wiring EMITS the law: `onBeforeCompile` on a stub shader produces the
point test, the identity and the varying, and CONNECTS the item's feed
to the shader's uniforms (selfcount dies here); a same-age pair walks
until their bands cover a lattice point of EACH (the poll never
hardcodes the frame) — each feed answers the ONE peer (center + radius
at the fill moment), every covered point answers k = 2 by the check's
point test, the src-over composite lands on the fade base, the far edge
stays 1 (the MIXED annulus, `thinShare()` strictly between 0 and 1); a
ring born with its center ON a wide band feeds its peer AT BIRTH (the
shared pixels are born thin — no first-frame pop) and one step re-fills
the whole field against the FINAL radii and the moved fade base; a ring
8 m away is IN the feed (the count signs peers, not coverage) but
covers nothing — ratio EXACTLY 1 under the crowd; nested+hole: a ring
born INSIDE a big ring's hole is born clean (share 0 — the point test
refuses the hole) yet NESTED — one step on, its far arc rides the big
ring's annulus and yields while its near arc stays in the hole at ratio
EXACTLY 1 (the hole law is a corollary of the point test, not a special
case). Mutants `selfcount` (the fill counts the ring itself — every
lone ring's shader would thin), `glslhole` (the shader's hole halves
to 0.5·pr.z — pixels inside a peer's hole thin), `glslratio` (1/k
instead of the normalized identity — the composite misses base),
`bornflat` (spawn passes [] — first-frame pop) and `staleradii` (the
step passes [] — the feed keeps the birth radii while the rings grow)
all die. The page leg is `grindalpha`, amended for 208 (wording only —
thresholds, legs and numbers unmoved): the joint poll resolves on rings
≥ 2 ∧ cross > 0.005 ∧ thin < 0.999 ∧ share < 0.999 — caught at +703 ms
with thin 0.519 and share 0.038: the per-PIXEL yield is live on the
page (some pixel's world position sits inside a peer's band) AND the
thinning stays inside the band (3.8% of the sampled lattice yields; the
far edge keeps painting the ring's own fade). The rest
act: rings 0, thin 1, share 0 — no phantom film AND no phantom yield
on a still pond.

**Honest gaps left.** The framebuffer A/B of the per-pixel alpha is
still unwritten — slice 202's gap (b), restated by 203–208: at
1280×720 the ring is a few pixels wide, and now the shader is IN the
loop, so an A/B would have to prove the GPU's own answer — the proof
remains the law, the emitted GLSL, the runtime wiring and the page's
probe, not a luminance A/B. Unequal-age pairs still composite BETWEEN
the two fades: the identity is per-pixel now, but the base is per-ring
(207's gap, restated — the exact single-film density lands only where
the pair shares age). The 0.82 is still a matched literal — now in
THREE places (the geometry's inner ratio, `bandCovers`, the shader's
step factors); the pins hold both sides, but if the ring geometry's
inner ratio ever changes, all three must follow. The carrier is
`onBeforeCompile` + `customProgramCacheKey`: any future per-material
shader variant on the ring must extend the cache key, or two materials
would share one program. The uniform feed is crowd-capped by the pool
itself (RIPPLE_POOL = 10 slots = the whole pool — a ring can never
overflow its feed, but the pool's size IS the crowd's ceiling). The
swell kernel is still WIDER than the ink band (the raised cosine spans
r ± 0.25 m, the band is [0.82r, r]) — the joint moment is where the
two coincide, and grindalpha polls for exactly that frame. The fog law
is untouched: the ring keeps `fog: false`, the basin surface keeps the
park's fog.

## Slice 209 — THE CROSSING READS THE YOUNGER FILM (#3941)

Slice 208 left its own gap honest: "Unequal-age pairs still composite
BETWEEN the two fades: the identity is per-pixel now, but the base is
per-ring (207's gap, restated — the exact single-film density lands
only where the pair shares age)." This is that slice. 208 solved the
k-film src-over composite back to a single-film base — but the base
was per-PAIR, so an unequal-age pair (the common case on a pond: an
older ring crossing a younger one) still landed BETWEEN the two fades.
Now the ratio is per-PIXEL over the COVERING SET, and the composite
lands ON the youngest covering film's fade — exactly — for any age
combination and any crowd.

**The law (`art.js` — the root becomes the TIED count, not the covering
count).** At each pixel the covering set is C = self + the peers whose
band covers THIS pixel's own world position (the same point test
0.82·rj ≤ d ≤ rj — the matched literal still pinned on both sides).
`aPeak` = the max fadeBase over C — the YOUNGEST covering film
(`fadeBase` is strictly decreasing in age, so the peak IS the min age)
— and `m` (`aTied` in the shader) = the number of films sharing that
peak. Each film's share: `base < aPeak` → ratio 0 — the old ink is
WRITTEN OVER, it yields its ENTIRE share, not a thinned one;
`base = aPeak, m = 1` → ratio EXACTLY 1 — the sole peak film paints
its own fade (the lone ring, and the younger film of an unequal-age
pair: slice 205's law per-pixel); `base = aPeak, m ≥ 2` →
`(1 − (1−aPeak)^(1/m)) / aPeak` — 208's identity among equals. The
src-over composite over C is then `aPeak` EXACTLY. The guard order
matters and is pinned on both sides: `base <= 0` answers 1 first (the
live path never reaches it — age < LIFE is strict), then
`base < aPeak` answers 0 (write-over), THEN the tied branches — a peer
that RESET the peak can leave `base < aPeak` with `tied === 1`
reachable, and it must hit write-over, not the lone-peak branch. `k`
leaves the law: `coveringK` and the shader's `kYield` are superseded
out by `coveringPeak`, which returns `{ peak, tied }` with the RESET —
a higher peer restarts the count (`tied = 1`), an equal extends it
(`tied += 1`). The older film's covered points answer ratio 0 and the
younger film's never thin — the crossing lands ON the younger film.
Strict generalization of 208: same-age pairs are byte-identical
(peak = base, m = k → the identity), lone rings ratio 1.

**The carrier (ONE new uniform feed).** `uPeerBase[10]` — a Float32
array of the peers' fade bases, the peak's carrier (unused slots 0;
`uPeers`' unused slots still carry rj = −1 — the point test can never
cover them). `peerYield` fills it in place beside `uPeers` (the folded
clear loop sends both arrays back to rest), `yieldU` holds it,
`onBeforeCompile` connects it and declares `uniform float uPeerBase[10];`.
The shader's loop accumulates `aPeak`/`aTied` with the same RESET
(`if (pb > aPeak) { aPeak = pb; aTied = 1.0; } else if (pb == aPeak)
{ aTied += 1.0; }`, gated to the covered slots), and the ratio line
mirrors `yieldRatio`'s guard order — write-over BEFORE the tied
branches. `customProgramCacheKey` → `grind-ring-pixel-yield209`. The
point test, the geometry, normals and the swell cannot move (the yield
writes uniforms and the shader's alpha only); slice 202's advance fade
line stays byte-untouched (`fadeBase` stays ONE source — the
expression still appears exactly 2×).

**The proof.** grindcheck's slice-209 block pins the law on the MUTANT
source: the GLSL point test (the 0.82 matched literal), the peak/tied
accumulation with its RESET (the GLSL lines AND the JS mirror's
`if (pb > peak) { peak = pb; tied = 1 }` / `else if (pb === peak) tied
+= 1`), the law's mirror in `yieldRatio`'s guard order, the varying,
the uniform feed (uPeers minus self, uPeerBase, uPeerCount, uBase; the
fade expression exactly 2×, the advance line exactly 1×),
`customProgramCacheKey` 209, both fill lines, the probes, and the
superseded root's exit (`coveringK`, `kYield`, 207's vertex carrier:
0 occurrences each), plus an untouched-laws pin re-owning slices
202–205's literals and zero-byte pins on puddles.js and sim.js. Six
runtime legs run the REAL module and re-derive the covering set with
the check's OWN point test, peak accumulator and live `RIPPLE_LIFE_S`
(never the module's functions, never a hardcoded frame): a LONE ring
answers ZERO peers (every slot rj = −1, every base 0), every lattice
point answers peak = base and tied = 1, the probes stay pure — and the
wiring EMITS the law: `onBeforeCompile` on a stub shader produces the
point test, the RESET, the mirror and the varying, and CONNECTS the
item's feed (uPeerBase included) to the shader's uniforms (selfcount
dies here); a same-age pair walks until their bands cover a lattice
point of EACH — every covered point answers peak = base and tied = 2
(208's identity is the m ≥ 2 branch with peak = base —
byte-identical), the src-over composite lands on the fade base
EXACTLY, the far edge stays 1 (the MIXED annulus, `thinShare()`
strictly between 0 and 1); a ring born with its center ON a wide band
feeds its peer AT BIRTH (count 1, A's birth radius, A's fade base on
the Float32 carrier — the shared pixels are born already composed) and
one step re-fills against the FINAL radii and the moved fade base
(wire-focused: B is the younger film — B never thins; the write-over
proof rides the D and E legs); a ring 8 m away is IN the feed but
covers nothing — tied = 1 everywhere, ratio EXACTLY 1 under the crowd;
nested+hole: a ring born INSIDE a big ring's hole is born clean (tied
= 1 everywhere) yet NESTED — one step on, B is the YOUNGER film: A's
covered points answer ratio EXACTLY 0 (WRITTEN OVER — peak = baseB,
tied = 1), B's covered points answer ratio EXACTLY 1 (the sole peak),
B's near arc stays in the hole (the hole law a corollary of the point
test), `crossAlpha()` signs 0 EXACTLY; and the CURE: an unequal-age
pair (baseB − baseA > 0.01) overlapping on BOTH sides — A's covered
points ratio 0, B's ratio 1, the composite lands on the YOUNGER fade
EXACTLY, while 208's per-pair identity lands BETWEEN the two fades
more than 0.01 away (the disease signed red where it was), the poll
stepping from frame 0 (the spawn fills only the new ring's uniforms —
A's feed is stale until the first step). Mutants `selfcount` (the fill
counts the ring itself), `glslhole` (the shader's hole halves to
0.5·pr.z), `peakself` (the tied branch regresses to uBase — the older
film's covered pixels thin instead of writing over), `basefeed` (the
peer-base carrier zeroes — the peak collapses to uBase, the younger
film stops winning), `tiedstale` (the shader's RESET drops — a broken
tie keeps counting), `bornflat` (spawn passes [] — first-frame pop)
and `staleradii` (the step passes [] — the feed keeps the birth radii
while the rings grow) all die. The page leg is `grindalpha`, untouched:
the joint poll resolves on rings ≥ 2 ∧ cross > 0.005 ∧ thin < 0.999 ∧
share < 0.999 — caught at +728 ms with thin 0 and share 0.004: under
209 `crossAlpha()` signs the field's THINNEST answer, and at the joint
moment the older film's covered points write over (ratio 0 EXACTLY —
thin 0), while the thinning stays inside the band (0.4% of the sampled
lattice yields; the far edge keeps painting the ring's own fade).
`grindswell` (7/7) and `grindfilm` (5/5) re-ran clean — the swell and
the film cannot move (the yield writes uniforms and the shader's alpha
only).

**Honest gaps left.** The framebuffer A/B of the per-pixel alpha is
still unwritten — slice 202's gap (b), restated by 203–209: at
1280×720 the ring is a few pixels wide, and the shader is IN the loop,
so an A/B would have to prove the GPU's own answer — the proof remains
the law, the emitted GLSL, the runtime wiring and the page's probe, not
a luminance A/B. The RESET under a CROWD is proven at the pin and the
emitted GLSL, not by a runtime leg: every leg's field is two rings or
fewer, so a lattice point where a tie FORMED and was then BROKEN by a
higher peer (the `aTied = 1.0` restart after `tied += 1`) is never
walked — `tiedstale` dies at the pin, and a 3+ ring leg is a later
slice's work. Write-over is binary per pixel: the older film's covered
points answer ratio 0 — at shared pixels the older film contributes
NOTHING (its far edge still paints its own fade); by design ("the old
ink is WRITTEN OVER"), but the crossing shows the younger film's
density alone, and a mid-fade older film yields nothing at the shared
band. The tie branch rides EXACT float equality (`pb == aPeak` in
GLSL, `pb === peak` in JS): a crowd of near-equal ages resolves to the
youngest film (the peak wins outright) rather than a tie count — the
law still composites onto the youngest fade, but the m ≥ 2 identity
branch requires bit-equal fade bases. The carrier is Float32
(`uPeerBase`): the peer-base wires read at 1e-6, and the GPU computes
the ratio in float32 — the composite identity holds exactly in JS
(float64) and to float32 precision on the GPU. The 0.82 is still a
matched literal — in THREE places (the geometry's inner ratio,
`bandCovers`, the shader's step factors); the pins hold both sides,
but if the ring geometry's inner ratio ever changes, all three must
follow. The carrier is `onBeforeCompile` + `customProgramCacheKey`:
any future per-material shader variant on the ring must extend the
cache key, or two materials would share one program. The uniform feed
is crowd-capped by the pool itself (RIPPLE_POOL = 10 slots = the whole
pool — a ring can never overflow its feed, but the pool's size IS the
crowd's ceiling). The swell kernel is still WIDER than the ink band
(the raised cosine spans r ± 0.25 m, the band is [0.82r, r]) — the
joint moment is where the two coincide, and grindalpha polls for
exactly that frame. The fog law is untouched: the ring keeps
`fog: false`, the basin surface keeps the park's fog.

## Slice 210 — THE TIE IS WALKED, NOT JUST ANSWERED (#3941)

Slice 209 left its own gap honest: "The RESET under a CROWD is proven
at the pin and the emitted GLSL, not by a runtime leg: every leg's
field is two rings or fewer, so a lattice point where a tie FORMED and
was then BROKEN by a higher peer … is never walked — a 3+ ring leg is
a later slice's work." This is that slice. And the reason the ratio
alone cannot prove it: the guard order (write-over BEFORE the tied
branches) HIDES the tie from the final answer — any RESET leaves
`base < peak` at the shaded pixel, so the ratio answers 0 whether the
tie was counted or stale. `tiedstale` is runtime-INVISIBLE in the
ratio (it dies at the pin, never at a ratio). The witness is the WALK
itself: the shader's OWN iteration over the wire slots, in float32
space — `uPeerBase` is a Float32Array (the peer bases ARE float32)
while `uBase` reads float64 in JS, but the GPU stores the uniform
float32, so the walk seeds the peak with `Math.fround` — without the
seed the sole-peak answer flips with the rounding direction of the
ring's OWN base. This slice spends ZERO bytes on the engine: the crowd
rides 209's feed as-is (no 'slice 210' marker reaches art.js, no crowd
vocabulary reaches puddles.js / sim.js — both pinned absent).

**The runtime leg — RESET-under-a-crowd.** A same-tick pair A(0,0,0) +
B(1.85,0,0) — bit-identical ages ⟹ bit-identical `fadeBase` (the tie's
precondition: float64-exact in JS, float32-exact in the carrier) —
aged to r ≈ 0.6, then C(0.376,0,0) born over the pair: younger by T at
EVERY frame, higher base by 0.45·T/RIPPLE_LIFE_S ≈ 0.12 at EVERY frame
(the decay rates are equal; the gap is constant). The poll steps from
frame 0 (the spawn fills only the NEW ring's uniforms — A/B's feeds
are stale until the first step, the E-leg precedent). 22 walk frames
(the field holds 3 rings through frame 32; the elders die at age 0.7),
and at EVERY walk frame where A carries lattice points covered by BOTH
peers the leg signs the whole crowd law: the wire answers count 2 in
FIELD ORDER [B, C] (bases on the Float32Array carrier at 1e-6, `uBase`
EXACT), the walk at those points traces EXACTLY tie-then-reset — the
tie FORMS at B (float32-exact equality), the tie BREAKS at C (RESET —
peak = baseC EXACTLY, tied = 1) — and the write-over guard answers
ratio EXACTLY 0. C's own covered points (over A + B — both LOWER) walk
under-under, tied = 1, peak = `fround(baseC)` EXACTLY, ratio EXACTLY 1
(the sole peak — the young film paints its own fade; the float32 seed
keeps the answer stable). At a shared point the three walks answer
(0, 0, 1) and the src-over composite over {A, B, C} lands on baseC
EXACTLY — the elders yield their ENTIRE share — while 208's per-pair
identity at k = 3 (every covering film thinned by its OWN covering
count: 1 − ∛((1−baseA)(1−baseB)(1−baseC))) lands BETWEEN the fades
more than 0.01 away — the disease signed red at crowd scale.

**The premise is CHECKED, not assumed.** The composite point P must be
covered by EVERY band — and A's inner-row vertices (unitR = 0.82) sit
exactly on B's hole edge (same age ⟹ the identical 0.82·r boundary),
so A's self-coverage `d ≥ 0.82·rA` flips with hypot rounding at those
points — and at such a P B's walk answers 'reset' (A's slot skipped),
not 'tie,reset'. The leg therefore picks the vertex maximizing the
worst margin over the three bands (`margin_X = min(d − 0.82·rX, rX −
d)`, X ∈ {A, B, C}) and signs the composite only where that margin
clears 1e-6 — 17 of the 22 walk frames carry a robust P; the frames
whose lens holds none (C's outer edge sweeps the middle rows out of
it) skip the composite — the walk law still signs EVERY walk frame.
≥ 5 walk frames AND ≥ 5 composite frames required: persistence, not a
one-frame fluke. The field signs hold at every walk frame too:
`crossAlpha()` 0 EXACTLY (the elders' covered points are the field's
thinnest answer), `thinShare` strictly between 0 and 1 (the MIXED
annulus — 0.06–0.11 measured in the window).

**The pins.** The crowd-critical lines of 209's feed stand
byte-identical (the count line, `RIPPLE_POOL = 10`, the slot fill
lines, `float aPeak = uBase;`, the RESET and tie lines, the shader's
gate line, `fadeBase` ONE source — the tie's precondition), and the
zero-byte pins hold: 'slice 210' appears nowhere in art.js, no crowd
vocabulary in puddles.js / sim.js. Mutant `crowdcap` clips the crowd
count (`Math.min(n, 1)` — the third ring's slot never answers); it
lives in the 210 block's OWN chain, so 209's pins stay green under it
and it dies at 210's count-line pin — caught (1 red). A hand-break of
the count line on disk reds the pin AND the runtime leg: the wire
assertion `count === 2` is the leg's tooth. The page legs re-ran
clean — `grindalpha` (7/7), `grindswell` (7/7), `grindfilm` (5/5):
zero art.js bytes, the page's numbers cannot move.

**Honest gaps left.** Leg G — three SAME-AGE rings walked under a
crowd (the m ≥ 2 identity among THREE equals, the tie never broken) —
is the next slice: this leg signs the tie FORMING and BREAKING, not a
crowd of peers sharing the peak. The tie branch still rides EXACT
float equality (`pb == aPeak` in GLSL, `pb === peak` in JS): a crowd
of near-equal ages resolves to the youngest film outright rather than
a tie count — the law still composites onto the youngest fade, but the
identity branch requires bit-equal bases. The composite is signed in
JS float64 and the walk mirrors the GPU's float32 arithmetic — the
framebuffer A/B of the per-pixel alpha (202's gap (b), restated by
203–210) remains unwritten: the GPU's own answer is proven by the
emitted GLSL and the walk, not by luminance. The 0.82 matched literal
still stands in three places (the geometry's inner ratio, `bandCovers`
in the pinned line, the shader's step factors); the pool's size (10)
still IS the crowd's ceiling. The swell kernel remains WIDER than the
ink band (the raised cosine spans r ± 0.25 m, the band is [0.82r, r]).
The fog law is untouched: the ring keeps `fog: false`, the basin
surface keeps the park's fog.

## Slice 211 — THE IDENTITY AMONG THREE EQUALS (#3941)

Slice 210 left its own gap honest: "Leg G — three SAME-AGE rings walked
under a crowd (the m ≥ 2 identity among THREE equals, the tie never
broken) — is the next slice: this leg signs the tie FORMING and BREAKING,
not a crowd of peers sharing the peak." This is that slice. The engine
law already answered it on paper — `coveringPeak`'s tie branch and the
shader's own (`else if ( pb == aPeak ) { aTied += 1.0; }`) never break at
any population, and the ratio's root is the TIED count: (1 − (1−peak)
^(1/m))/peak at m = 3 is 208's identity three bodies deep. The leg's job
is to TRY to break that law at every tick it can — and it cannot. This
slice spends ZERO bytes on the engine: the crowd rides 209/210's feed
as-is (no 'slice 211' marker reaches art.js, no crowd vocabulary reaches
puddles.js / sim.js — both pinned absent).

**The runtime leg — three equals, one credit each.** A(0,0,0),
B(-0.30,0,0), C(+0.30,0,0) spawn the SAME TICK on one ripple law and
stay same-age forever: bit-identical `fadeBase` at EVERY frame (the
identity's precondition — CHECKED every frame, not assumed;
float64-exact). The triple-coverage window opens at f = 10 — all three
bands reach one edge vertex row (the 0.30 offsets need r ≥ ≈ 0.632) —
and the rings die together at f = 44 (life 0.7 s): the population never
outlives the law. Pre-window frames are the single-coverage regime and
are signed with NOTHING (the early crowd is invisible by design — one
body's share). 34 walk frames (f = 10..43), and at EVERY walk frame the
leg signs the whole identity: EACH ring's wire answers count 2 in FIELD
ORDER (A: [B, C], B: [A, C], C: [A, B] — peerYield fills j-by-j over
the live field; bases on the Float32Array carrier at 1e-6, `uBase`
EXACT), and the shader-order walk at every triple-covered point of EACH
ring traces EXACTLY tie,tie — tied = 3, peak = `fround(base)` EXACTLY:
three equal credits on the peak, never two, never a reset. The tie
EXTENDS twice and never breaks.

**The composite — the field's crowd is the algebra of the walk.** At the
best worst-band-margin point of A's triple-covered set (210's
margin-select rule — `margin_X = min(d − 0.82·rX, rX − d)`, signed only
where the worst margin clears 1e-6): the float32-world composite
1 − (fb·r3)³ lands on fb within 1e-12 (measured ≤ 1.1e-16 — exact to
the last float bit) and the float64-world src-over composite over
{A, B, C} lands on baseA within 1e-6 (measured ≤ 1.8e-9) — while the
no-thinning disease 1 − (1−fb)³ stays more than 0.01 away (measured
≥ 0.0153): three partials SUM, they never collapse to one body's share.
The margin rule earns its keep: the unitR = 0.82 edge vertices sit
exactly on the bands' hole edges (hypot rounding — the best margin is
0 at f = 10..12), so the composite is signed from f = 13, the unitR =
0.88 row — 31 composite frames (f = 13..43). The field signs hold at
every walk frame too: `crossAlpha()` is the m = 3 identity
(1 − (1−b)^(1/3))/b EXACTLY (engine-computed, bit-for-bit), `thinShare`
strictly between 0 and 1 (0.19–0.54 measured in the window — the MIXED
annulus). ≥ 5 walk frames AND ≥ 5 composite frames required:
persistence, not a one-frame fluke.

**The pins.** The tie branch is the engine's ONE `aTied` line (the count
pin — tieflat reds it), `fadeBase` stays ONE source (the identity's
precondition), the ring's own base rides the ONE feed line
(`u.uBase.value = fadeBase(it)` — the walk seeds its peak from it), and
the zero-byte pins hold: 'slice 211' appears nowhere in art.js, no
crowd vocabulary in puddles.js / sim.js. Mutant `tieflat` replaces the
shader's tie branch with `aTied = 1.0` (the tie RESETS instead of
extending — three equals would answer tied = 1, the ratio collapses to
the lone-peak answer, the composite never reaches the m = 3 identity);
it lives in the 211 block's OWN chain, so 209/210's pins stay green
under it (their chain evaluates the unmutated source) and it dies at
211's tie-line pin — caught (1 red). The pin-only capture is the
established contract (tiedstale/crowdcap precedent): the runtime proof
runs the REAL module.

**Honest gaps left.** The framebuffer A/B of the per-pixel alpha (202's
gap (b), restated by 203–211) remains unwritten: the GPU's own answer is
proven by the emitted GLSL and the float32 walk mirror, not by
luminance. The tie branch still rides EXACT float equality (`pb == aPeak`
in GLSL, `pb === peak` in JS): a crowd of near-equal ages resolves to
the youngest film outright rather than a tie count — the identity branch
requires bit-equal bases, and this leg's three rings ARE bit-equal by
construction (same tick, one law). The 0.82 matched literal still stands
in three places (the geometry's inner ratio, `bandCovers` in the pinned
line, the shader's step factors); the pool's size (10) still IS the
crowd's ceiling. The swell kernel remains WIDER than the ink band (the
raised cosine spans r ± 0.25 m, the band is [0.82r, r]). The fog law is
untouched: the ring keeps `fog: false`, the basin surface keeps the
park's fog.

## Slice 212 — THE BAND'S INNER RADIUS, ONE SOURCE (#3941)

Slice 211's honest gap named the disease this slice cures: "The 0.82
matched literal still stands in three places (the geometry's inner ratio,
`bandCovers` in the pinned line, the shader's step factors)". Three
readers of ONE law with three places to drift apart — the band's inner
radius is [0.82·r, r] everywhere in the chain, and every leg from 202
through 211 rode the MATCHED literal: pinned on both sides (slice 206),
never sourced. Slice 201 set the precedent — the tint's ends
(`POLISH_TINT_RAW` / `POLISH_TINT_MIRROR` in polish.js) are named
constants the gradient reads, not bare literals inside it — and slice
212 takes the band's inner radius the same way: `export const
RIPPLE_INNER = 0.82` is the law's ONE home, and the three readers
interpolate it. The refactor is BEHAVIOR-PRESERVING by construction: the
emitted GLSL and the geometry stay byte-identical to the literals they
replace, so 209/210/211's runtime legs (which run the REAL module on
every check) are the regression net, and they never see this slice's
bytes.

**The refactor.** One constant, three doors in. `bandCovers` returns
`d >= RIPPLE_INNER * rj && d <= rj` (the point test), `buildRipples`
builds its master ring with `new THREE.RingGeometry(RIPPLE_INNER, 1, 32,
3)` (the geometry), and the shader's step edge reads
`step( ${RIPPLE_INNER} * pr.z, d )` INSIDE the template literal — the
interpolation lands on `0.82` and the emitted fragment carries
`step( 0.82 * pr.z, d )` EXACTLY, byte for byte the pre-212 line. The
other 0.82s stay literals ON PURPOSE: art.js's grade-table third row and
the board tile's box are unrelated laws that happen to share a value,
and polish.js's `POLISH_TINT_RAW[0]` (ground steel) is a third — slice
212 sources the band's inner radius, not every 0.82 in the codebase.

**The pins.** The source net signs the cure and holds the disease: the
def `export const RIPPLE_INNER = 0.82` appears EXACTLY once (the value
lock — a second definition, a rename or a moved value reds it), each of
the three reader forms appears exactly once, and no stray survives — no
`RingGeometry(0.82,`, no `0.82 * rj`, no `0.82 * pr.z` anywhere in
art.js (the prose comments keep the middle-dot and no-space forms; the
pin holds the code's spaced form). The runtime leg locks the value twice
more on the REAL module: the exported constant IS 0.82 EXACTLY, the
ring's OWN `onBeforeCompile` — compiled through a fake shader carrying
the include anchors the pass replaces — emits the byte-identical step
line, and the unit geometry's annulus runs [RIPPLE_INNER, 1] at 1e-6
(min vertex radius = the constant, max = 1 — float32 carriers). The
re-derivations (covers209/210/211, the walks, the margins) KEEP their
own 0.82 literals ON PURPOSE: they are the INDEPENDENT witness of the
law's value, and the check never imports the constant into them — if
RIPPLE_INNER ever drifted, the re-derivations would red against the
module's behavior too. Mutant `strayinner` puts bandCovers's literal
back: the def pin still passes (the constant is defined) but the
block's own source pin reds on the bandline reader AND the stray-literal
clauses — caught (1 red), in the block's OWN chain (the tieflat
precedent: 209/210/211's pins stay green under it, their chain
evaluates the unmutated source). The runtime legs run the REAL module —
the pin-only capture is the established contract (tiedstale/crowdcap).

**Honest gaps left.** Slice 211's gap closes in HALF: the three matched
0.82 literals are now ONE source, but the pool's size (10) still IS the
crowd's ceiling — `RIPPLE_POOL` rides as a literal, and a crowd of more
than 10 peers would thin against a pool that cannot hold them. The
framebuffer A/B of the per-pixel alpha (202's gap (b), restated by
203–212) remains unwritten: the GPU's own answer is proven by the
emitted GLSL and the float32 walk mirrors, not by luminance. The tie
branch still rides EXACT float equality (`pb == aPeak` in GLSL,
`pb === peak` in JS — 211's gap, restated). The swell kernel remains
WIDER than the ink band (the raised cosine spans r ± 0.25 m, the band
is [RIPPLE_INNER·r, r] — 211's gap, restated). And the unrelated 0.82s
stay literals by design: sourcing them would tie three unrelated laws to
one name.

## Slice 213 — THE POOL'S SIZE, ONE SOURCE (#3941)

Slice 212's honest gap named the disease this slice cures: "the pool's
size (10) still IS the crowd's ceiling — `RIPPLE_POOL` rides as a
literal, and a crowd of more than 10 peers would thin against a pool that
cannot hold them". The pool's size had ONE home in the JS (peerYield's
slot fill, the wire arrays and the pool build all read `RIPPLE_POOL`) but
three readers in the GLSL spelled the same number as a MATCHED literal:
`uniform vec3 uPeers[10]`, `uniform float uPeerBase[10]` and the walk
bound `i < 10`. One number, two alphabets — three places to drift apart.
Slice 212 took RIPPLE_INNER out of its three readers; slice 213 takes the
pool's size the same way: `export const RIPPLE_POOL = 10` is the law's ONE
home, and the GLSL readers interpolate it. The refactor is
BEHAVIOR-PRESERVING by construction: the emitted GLSL stays byte-identical
to the literals it replaces (the interpolation lands on 10), so
209/210/211/212's runtime legs (which run the REAL module on every check)
are the regression net, and they never see this slice's bytes.

**The refactor.** One constant, three doors in. The fragment shader's
`#include <common>` replacement now declares the wires and the walk bound
inside a template literal — `uniform vec3 uPeers[${RIPPLE_POOL}];`,
`uniform float uPeerBase[${RIPPLE_POOL}];`, `for (int i = 0; i <
${RIPPLE_POOL}; i++)` — the interpolation lands on `10` and the emitted
fragment carries `uniform vec3 uPeers[10];`, `uniform float uPeerBase[10];`
and `for (int i = 0; i < 10; i++) {` EXACTLY, byte for byte the pre-213
lines. The JS feed already read the constant; slice 213 gives the GLSL
side the same source.

**The ceiling law.** The pool IS the crowd's ceiling: the live field is
the pool (`liveField` walks it), `spawn` takes the head slot and recycles
it when all 10 are live — so a crowd of more than 10 peers is IMPOSSIBLE,
not merely clipped. The 11th spawn overwrites the oldest film, never
grows the field; `uPeerCount` can never exceed RIPPLE_POOL − 1 (the crowd
is the pool minus self) and the walk's bound can never under-read a wire.
The runtime leg proves it on the pool itself: 12 spawns at x = 0, 0.5, …,
5.5 over the pool's 10 slots leave `rings()` at RIPPLE_POOL length, the
field's x-set EXCLUDES the recycled first two spawns (0 and 0.5 — head
order), and the last-spawned ring (x = 5.5) answers `uPeerCount =
RIPPLE_POOL − 1` with both wires RIPPLE_POOL long.

**The pins.** The source net signs the cure and holds the disease: the def
`export const RIPPLE_POOL = 10` appears EXACTLY once (the export lock — an
un-export reds it; a second definition reds 210's `const RIPPLE_POOL = 10`
count pin, which reads the exported form as a substring), each of the
three GLSL reader forms appears exactly once, and no stray survives — no
`uPeers[10]`, no `uPeerBase[10]`, no `int i = 0; i < 10` anywhere in
art.js. The runtime leg locks the value and the bytes twice more on the
REAL module: the exported constant IS 10 EXACTLY, and the ring's OWN
`onBeforeCompile` — compiled through a fake shader carrying the include
anchors the pass replaces — emits the byte-identical wire and walk lines.
Slice 209's two wire-declaration pins RELOCATED to the interpolated form
(their chain counts the unmutated source, so it stays green under this
slice's mutant — the strayinner precedent). Mutant `strayslot` puts the
uPeers wire declaration back: the def pin still passes (the constant is
defined) but the block's own source pin reds on the peerdecl reader AND
the stray-literal clauses — caught (1 red), in the block's OWN chain. The
runtime legs run the REAL module — the pin-only capture is the established
contract (tiedstale/crowdcap).

**Honest gaps left.** Slice 212's gap closes: the pool's size is now ONE
source, and the crowd-ceiling law is proven on the pool itself. The
framebuffer A/B of the per-pixel alpha (202's gap (b), restated by
203–213) remains unwritten: the GPU's own answer is proven by the emitted
GLSL and the float32 walk mirrors, not by luminance. The tie branch still
rides EXACT float equality (`pb == aPeak` in GLSL, `pb === peak` in JS —
211's gap, restated). The swell kernel remains WIDER than the ink band (the
raised cosine spans r ± 0.25 m, the band is [RIPPLE_INNER·r, r] — 211's
gap, restated). And the unrelated literals stay literals by design: the
grade table's third row and the board tile's box share 0.82 by
coincidence, not by law — sourcing them would tie unrelated laws to one
name.

## Slice 214 — THE FRAMEBUFFER ANSWERS (#3941)

Slice 213's honest gap named the disease this slice cures: "The framebuffer
A/B of the per-pixel alpha (202's gap (b), restated by 203–213) remains
unwritten: the GPU's own answer is proven by the emitted GLSL and the
float32 walk mirrors, not by luminance." The chain proved the yield law in
Node (grindcheck runs the REAL module — the walk, the composite, the feed)
and on the page's LATTICE (alphaProbe samples the law at the points 207's
attribute carried), but never on the page's PIXELS. Slice 214 writes the
chain's first framebuffer witness: `api.framebufferAB(renderer, opts)`
renders each ring alone TWICE into a FloatType render target, reads the
per-pixel alpha back, and answers the SAME law on a CPU mirror at each
pixel's OWN world position. The GPU's own answer is now the evidence.

**The probe — two renders, one lever.** Render A runs on the ring's LIVE
wire (the peers feed the shader's point test); render B runs on the lever's
REST state — `peerYield(it, [])`: count 0, every uPeers slot rj = −1, every
peer base 0 — so the point test `d ≤ rj` can NEVER cover and B is the ring
ALONE: αB IS the opacity. The lever must be the REST state, not a bare
count-zero: the shader's gate `step(float(i), uPeerCount)` answers 1 at
i = 0 even with count 0, so a bare `uPeerCount = 0` would leak slot 0's
live band into B — the rj = −1 slots kill the point test itself. The probe
then takes a field SNAPSHOT (`liveField` returns a REUSED array — every
mirror read, the margin gate and the wire restore answer the snapshot),
renders through a top-down ortho camera (the view ray is vertical, so a
pixel's unprojected xz is exact at ANY depth), and at every footprint pixel
(αB > 1e-6 — the ring's OWN annulus in the lever's render) unprojects the
pixel, gates the peer band edges (`|d − rj|` or `|d − 0.82·rj| < 1e-4` —
float32 varying vs float64 mirror), answers `coveringPeak` + `yieldRatio`
over the snapshot and signs `|αA − op · ratio|`. The mirror reads the law's
EXACT idioms — the scale IS rippleRadius (202's frozen law), a rewritten
binding would let probe and law drift apart silently — which is why this
slice's pin amends ride 205/209's counts the way 207 amended them: the
scale read now appears 3×, rj/d/coveringPeak/yieldRatio 2×, each a
legitimate reader of the law's own source.

**The controlled triple.** `opts.triple` builds a ring set AGED THROUGH THE
LAW'S OWN SOURCES: `api.reset()`, spawn A(cx,cz) + B(cx+1.2·rA, cz) SAME
tick (the tie's bit-identical fade), `api.step(tA − tC)`, spawn
C(cx−1.5·rA, cz) younger, `api.step(tC)` — A,B reach tA = 0.35, C reaches
tC = 0.208. No manual pose: the rings reach their ages by the SAME advance
the game runs every tick, so scale, fade, crest-ride, wire and film are the
law's byte for byte, and the probe never writes the motion law a second
time (a second scale-writer is the disease 202/204/205/209 pin against —
the slice's first draft aged the triple with a manual scale-set and the
pins caught it; the fix ages the triple through `api.step()` itself). The
probe's `finally` kills the triple with `api.reset()` — the kill and the
throw are ONE source. All THREE branches of the law fire on the triple:
write-over where C's younger band covers A (base < peak), the lone far arcs
(tied = 1), and the IDENTITY at A∩B (same age — tied = 2, 208's
1−(1−b)^(1/2) share).

**The no-trace contract.** Every byte the probe owns while it runs is
saved and restored: the scene's visibility (the hide pass leaves only the
probed ring), the pool's blending (NoBlending while rendering, restored
after), the background, the clear color AND alpha, autoClear, the render
target disposed, and the levered wires re-yielded from the snapshot
(bit-identical — the same field, the same law). In live mode the field
keeps its rings; in triple mode the reset kills them.

**The pins and the mutant.** The source net signs the probe's home
(`api.framebufferAB = (renderer, opts = {}) => {` EXACTLY once), the lever
(`peerYield(it, [])   // THE LEVER` EXACTLY once — the code line with its
marker; the slice header's prose mention does not count) and the page's
wiring (`fbProbe` in `__grindTest` EXACTLY once). The probe touches NO law
line — the shader, the wire and the lattice stay byte-identical, and
209–213's runtime legs (which run the REAL module on every check) are the
regression net. Mutant `fbblind` rewrites the lever to
`peerYield(it, it.field)`: the pin-only capture is the established contract
(tiedstale/crowdcap/strayslot precedent) — the rewrite lands on the
block's in-memory source copy, the runtime legs import the REAL module from
disk and stay green; the catch is the lever pin's count dropping to 0
(caught, 1 red). The grindcheck legs sign the detector's teeth on a fake:
the BLIND render law (ratio ≡ 1 — the yield switched off) FIRES the
probe's mismatch counter at the identity pixels (the mirror answers
1−(1−b)^(1/2) ≈ 0.53·op against the blind render's op) and at the
write-over pixels (0 against op) — the verdict is not vacuous, a render
that ignores the crossing is caught at the pixels.

**The page leg.** `grindfb.mjs` (advisory, registered nowhere in CI) runs
grindalpha's own geography gear for gear: seed 7, the basin roll at
2.4 m/s, the joint poll (rings ≥ 2 AND thin < 0.999) with `fbProbe()` IN
THE SAME evaluate — the framebuffer reads the water the lattice just
signed (15,292 pixels sampled, mismatches 0, maxDelta 0: float32-exact
agreement between the GPU and the mirror). Then the controlled triple on
the basin (rings 3, all three branches fire — writeover 1,551 / lone
49,131 / identity 2,764 pixels), and the rest leg (speed 10 out, rings 0,
thin 1, share 0 — no phantom film AND no phantom yield on a still pond).
Unsupported GPUs answer `{ unsupported }` and the legs skip.

**Honest gaps left.** Slice 213's gap closes: the framebuffer A/B of the
per-pixel alpha is written, and the GPU's own answer is now proven by the
page's pixels — the chain's first witness that is not the lattice. The tie
branch still rides EXACT float equality (`pb == aPeak` in GLSL,
`pb === peak` in JS — 211's gap, restated; the probe's margin gate absorbs
the float32/float64 EDGE, but the tie itself is still an exact-equality
law). The swell kernel remains WIDER than the ink band (the raised cosine
spans r ± 0.25 m, the band is [RIPPLE_INNER·r, r] — 211's gap, restated).
And the probe signs the ALPHA channel only: the material is opacity-only
and the annulus's color is uniform, so RGB carries no law to witness.

## Slice 215 — THE INK ANSWERS THE YIELD (#3941)

Slice 214's honest gaps named the disease this slice cures: "the probe
signs the ALPHA channel only: the material is opacity-only and the
annulus's color is uniform, so RGB carries no law to witness." The chain's
own rung list said the same thing one layer up: "a rung that colors the
film by yield must grow the mirror a color axis before the pixels can
sign it." Slice 215 grows the axis — the film's yield now signs itself
with COLOR, and the framebuffer signs it back.

**The law gains one complement.** Inside the existing `color_fragment`
replacement, after the byte-identical `diffuseColor.a *= ratio;` line, the
shader now reads:

```glsl
float share = 1.0 - ratio;
totalEmissiveRadiance += vec3(INK3.r, INK3.g, INK3.b) * share;
```

`share` is the mirror's OWN complement — the law's ratio is the band's
yield, and the ink signs what the yield does NOT give away. The semantics
fall out of the three branches: a LONE film (ratio 1) answers share 0 and
its look is byte-identical to slice 214; a WRITE-OVER film (ratio 0)
answers share 1 — invisible in the game (its alpha is 0) but fully signed
to the probe; the IDENTITY (two same-age films tying at ratio ≈ 0.5–0.6)
answers share ≈ 0.4–0.6 and the crossing band DEEPENS toward the ink —
the tie reads as color, not only thinner alpha. The ink is
`export const RIPPLE_INK = 0x2c4a7c`, the palette's own denim (the water
family's cooler sibling — reuse, not invention; `WATER_RGB` is the
module-level `new THREE.Color` precedent, and `INK3` is the same pattern's
linear conversion the shader interpolates). `customProgramCacheKey` bumps
to `grind-ring-pixel-yield215` — the variant guard moves with the shader
(207/214's amend pattern).

**Why emissive is the witness.** The probe's render is unlit: its hide
pass kills every scene child (the lights die), the FloatType target skips
tone mapping (three applies it only when `currentRenderTarget === null`)
and answers LinearSRGB, and `scene.environment` is not a scene child — so
the ONLY wire-dependent channel left in the framebuffer is the shader's
own emissive term. Both renders share one mesh, one material and one
camera; the base shading (IBL-lit diffuse + specular) is
wire-independent and cancels in the difference EXACTLY. With NoBlending:

```
rgbA − rgbB = INK3 × (shareA − shareB) = INK3 × (1 − ratio)
```

No env surgery, no tone surgery, no second material — the differential
witness rides the law's own complement.

**The probe signs the color axis.** `framebufferAB` now computes, per
gated pixel (the SAME peer-band margin gate, the SAME mirror ratio), the
per-channel difference between the rendered RGB pair and `INK3 × share`,
gated at 1e-3: `colorBad` (mismatches), `colorMaxDelta` (the worst
witness, `colorWorst`), `shareMax` (the deepest share sampled — 1 at any
write-over pixel), and a per-ring `colorBad` — all three return sites
carry the fields. The alpha net is untouched (214's legs are the
regression net and run on every check).

**The check.** grindcheck gains the slice-215 block: the source net (the
ink's export, the module-level conversion, the share line, the
byte-form emissive line, the 215 cache key, the probe's signing line —
each EXACTLY once), the value lock (`RIPPLE_INK === 0x2c4a7c` exactly —
a re-tint reds it; the sanctioned moves are jonq #6702's options), and
four legs on a FAKE renderer whose drawRing writes
`RGB = FAKE_SHEEN + FAKE_INK3 × share` — the fake's OWN ink witness
(0x2c4a7c through the check's OWN sRGB→linear conversion, never imported
from the module — 212's precedent) and its OWN sheen triple:

1. The SOUND fake on the controlled triple — the alpha net still stands
   (mismatches 0, bBad 0), every footprint pixel's RGB difference answers
   `INK3 × share` within 1e-3 (colorBad 0), the write-over pixels answer
   the FULL ink (shareMax > 0.9), all three branches fire, the per-ring
   wiring holds, and the triple dies by `api.reset()` in the finally.
2. The BLIND fake (ratio ≡ 1 — share ≡ 0 — no ink anywhere) — BOTH
   detectors fire: the alpha mismatch counter (214's teeth) and the color
   counter (the color verdict is not vacuous — a render that ignores the
   crossing is caught at the pixels twice).
3. The NO-TRACE leg on the live field — the color axis leaves nothing
   behind (214's contract, gear for gear), sound verdict standing.
4. The emission leg — `onBeforeCompile` on a stub shader produces the
   share line and the byte-exact emitted `vec3(...)` line (recomputed
   from the check's OWN `THREE.Color` — same conversion, same digits), IN
   THAT ORDER (share declared before it is read), with the alpha line
   byte-identical beneath them and the feed still connected.

The mutant `inkdead` (the shader's share dies — `float share = 0.0;`) is
caught by the source net's share-line pin (pin-only capture — the runtime
legs import the REAL module and stay green; the fbblind/tiedstale/
strayslot contract).

**The page leg.** `grindfb.mjs` now answers the color axis on the page's
pixels: the joint leg signs `colorBad 0` with `shareMax > 0.4` (the
identity ties at ratio ≈ 0.5–0.6, write-over at 0), and the controlled
triple signs `colorBad 0`, `colorMaxDelta ≤ 1e-3` and `shareMax > 0.9`
(the write-over band answers the full ink). Unsupported GPUs still answer
`{ unsupported }` and the legs skip.

**Honest gaps left.** The two gaps 214 carried are QA #6688's backlog
(#6178 — builder lanes don't pick them up): the tie branch's EXACT float
equality (`pb == aPeak` in GLSL, `pb === peak` in JS — 211's gap,
restated) and the swell kernel remaining WIDER than the ink band (the
raised cosine spans r ± 0.25 m, the band is `[RIPPLE_INNER·r, r]` —
211's gap, restated; jonq #6703 steers QA's direction — clamp the kernel
to the band = the default, the band law stays byte-identical). The
alpha-only-probe gap CLOSES here: RGB now carries the law, and the
framebuffer signs it.

## Slice 216 — THE MANUAL LESSON PAYS ITS READING DEBT (#6045)

QA #6045 item 1's last claimable gap, builder's hand. The attract-teaches
leg reproduced it: `MANUAL:0f~0.52s` — the only beat in the run with zero
readable DOM frames AND a dwell (0.52 s) under its own text's reading time
(26 chars / READ_CPS 30 = 0.867 s), with zero margin over the 0.5 s base.

- **The law change.** `AIR_BOUND` shrinks to `['ollie', 'grab']` — the two
  beats whose honest moment is a ~0.7 s AIR. `manual` is land-bound: its
  chip may hold to `demoFloor('manual')` = 0.867 s without starving the
  next beat (the landing is the payoff, not the flight). Slice 16's honest
  cap said manual keeps the base because "stretching past the lip or the
  landing grace would starve the next lesson" — but the land-bound closer
  now releases at `demoFloor('manual')`, still well inside DEMO_MIN's slack
  for the five-word sign-off, and sign-off reads `seen`, not floor.
- **The pin.** `grindcheck.mjs`'s v2 teachDrive mirror arms manual to
  `demoFloor('manual')` ticks (52 @ 60 Hz) and the regex pin matches
  `demoFloor('manual')`; the `readfloor` mutant (base→floor flattener) dies
  under the new pin (built-in hand-break, same as slices 13/16).
- **The leg.** `grindlinedrive` expects `MANUAL` lit ≥ 0.867 s via the
  lit-clock fallback (DOM frames stay 0f in CI — rAF starvation is the
  documented artifact, grindlinedrive.mjs lines 63–68). 26/26 PASS.

## QA #6731 — THE SWELL KERNEL RIDES THE INK (the clamp #6703 steered)

#6688's gap #1, QA's hand. The crest's symmetric support (r ± RIPPLE_BAND/2)
was WIDER than the film's ink band `[RIPPLE_INNER·r, r]`: the surface swell
bled 0.25 m past the outer ink edge and, at young ages (r < 0.35 m), into the
hole the film never inks — the water rose where no highlight drew.

- **The law change.** `rippleCrest` clamps to the annulus: `d < RIPPLE_INNER·r
  − RIPPLE_EPS || d > r + RIPPLE_EPS` answers 0 before the cosine. The band
  law stays byte-identical (#6703's steer): same 0.82, same geometry, same
  GLSL — only the KERNEL narrows, never flattens (the peak still sits on the
  crest's own radius; the inner ink edge still rides at young ages).
  `RIPPLE_INNER`'s home moves into `puddles.js` (the law module is import-free
  by design — the clamp lives there) and `art.js` imports it back: one 0.82,
  two alphabets. `RIPPLE_EPS` (1e-6 m) is the carriers' float32 noise, not a
  widened band: the annulus's inner row sits EXACTLY on the boundary (its unit
  radius is a float32 hypot of 0.82, ±6e-8 relative), and a strict `<` would
  coin-flip every boundary vertex per carrier noise — a serrated seam at the
  ink edge, and the own-crest term would stop cancelling inside the field sum
  (`cross()` would read own + other instead of the crossing's lift). The
  tolerance is ten times the noise and a millionth of the nearest band feature.
- **The pins.** grindcheck gains a #6731 block (source pin + direct-call
  runtime leg, the #6688 pattern): the hole is dry at birth, the outer bleed
  is cured, the peak/inner-edge identities hold bit-exact, and the tolerance
  signs BOTH ways (5e-7 inside the inner edge rides — inside the noise; 1e-4
  inside is dry — the tolerance is the noise's width, not the band's). The
  202 crest leg re-derives the clamped law (r + BAND/4 now answers 0 — it
  answered half the peak); the 212 def pin follows the constant to its new
  home. Mutant `swellwide` removes the gate — the 202 block's evaluated
  module reds its bleed/hole witnesses.
- **The gap #6688 left.** Item 2 (the probe signs the ALPHA channel only)
  stays open — slice 215's RGB ink answers it for the film; the SURFACE's
  color carries no law yet, so no mirror can sign one.

## RAIL LINE (#3941, Jon's steer #6841 answer): steel to steel

The park's first true rail line, from Jon's DEPTH answer ("lines that link
rails together, reasons to seek the next one"):

- **The law (`sim.js`)** — pop off one rail and latch a DIFFERENT rail within
  `RAIL_LINE_WINDOW` 1.5 s of the exit stamp and the link pays **`Rail Line`
  +250** as its own unique through the ONE `addTrick`/`pay` economy (stance
  ×1.25, spell ×2, chain mult and the charge deposit all ride it; the banner
  prints what `addTrick` returned — read = commit). Both grind exits stamp
  (end pop and ollie-out); `land()` and `bail()` retire the stamp — concrete
  breaks the link, a slam burns it. A same-rail re-latch is not a line.
- **The link (`park.js`)** — one appended rail, `link` (index 8; every old
  `grind.ri` index rides untouched): the ledge's own line runs on east as a
  bare handrail at deck height (`LEDGE_Y`, x 21.2 → 27.0, z −5.5), so the
  ledge end pop catches the arc inside the cooldown + window — proven end to
  end by the harness ride at 6 m/s. Steel to steel: ledge → link, and the
  link's own end pop lands the rider back on the pad — the line ends where
  the sentence does.
- **Honesty** — the bots ride 4 m west of the spot cluster: both pinned lines
  bank byte-identical (witness 19530 / searched 32560), zero links fired.
  RUN_V stays 12 — the two sim fields are additive with honest defaults (old
  packs resume at `lastRail: -1`); `stateOf` grows nothing (the banner is the
  tell). grindcheck: 9 new laws (the ride, the window, the loop kill, the
  concrete reset, the bail burn, read = commit) plus the slice-21 tail pins
  (now by index 6/7), the slice-142 steel census (four standard pipes) and
  the slice-174 ring budget (1365 → 1425 — the link's 60 named rings).

## Scout (#7294 SCOUT GRIND CITY, slot d, 2026-12-14)

Played as a player would — attract, a full 2:00 RUN 01 on desktop 1280x720
with real keys, a full run on phone 390x844 with real touches — and held
against the cabinet it is modelled on and the MODERN bar in docs/ART.md.
Zero page errors on both legs; the whole journey (attract -> drop-in -> run
-> tape -> flight -> over -> plaza) holds. Two player-visible gaps written;
the top one built and shipped the same session.

- ~~**The cold-load attract renders the park's lit surfaces black.**~~ CLOSED
  #7402 — `buildPark` copied `colLive` (the mesh's own vertex palette) from
  `colWorn` ABOVE the loop that fills it, so the attribute shipped all-zero
  and the concrete read black until the first `wearBlit` armed it at run
  start: a cold page showed a void under a bright sky, while the same mesh
  was lit concrete from the drop-in and in the post-run attract. The copy
  now rides after the fill (the palette ships WORN, as the law always said);
  `npm run grindcoldcheck` pins it — a fresh mount, no key, no run, the
  ground band's mean luminance over the attract screenshot must read lit
  concrete (floor 60; the bug read ~20-35, the fix ~150).
- **The phone HUD collides at 390x844.** The coach-hint pill ("HOLD B ON
  FLAT — PUSH OFF") sits UNDER the PUMP face button — its right half hides
  behind the button — and the `PAD · STICK` chip collides with the SPECIAL
  meter chip in the bottom-right cluster during play. Stands for the next
  lane.
## The framed edge (#7407 scout slice)

Scout rotation (#7294, slot e): played as a player would — attract, a full
desktop run, a phone-size run — against the original it is modelled on (Tony
Hawk's Pro Skater, PlayStation 1999) and the bar in docs/ART.md. What a
player would notice: **the park was not framed.** The sim clamps at ±48
(`BOUND`) and nothing was drawn on that line — a novice run pinned its
south-west corner against empty air for ~40 of its 120 seconds; the park mesh
ended at a bare seam at ±52 onto the city floor, with an unmarked dead margin
out to the ambience ring road (`ROAD_IN` 52.5). THPS frames every park with
its street; this one now frames itself.

- **`buildEdge` in `art.js`** — a poured-concrete curb ring seated exactly on
  the ±48 clamp (the barrier the player already meets): a 0.6 m dark poured
  face with a worn cap, so it reads from the chase cam looking down over it
  AND from the low angles where its sides show; a sidewalk margin carrying the
  park out to the mesh seam at ±52; a faded paint line at the curb. Dark
  poured tones against the park's light concrete — the margin reads as margin
  from the seat. Pure renderer geometry: the sim never sees it, the clamp stays
  at 48, no sim field is added and no RUN_V moves. `grindcheck` ALL GREEN —
  every pin byte-identical (the bot lines never ride the margin).
- **Proof** — before/after at the south-west corner on the dev server: a bare
  seam became a curb wall + cap + sidewalk margin; the view stays unblocked
  and nothing z-fights (the bands sit 0.02–0.66 m above the floor, and the
  sidewalk families never overlap at the corner squares).

Honest gaps left (same scout, player-visible, not built this session):

- ~~At phone size (390×844) the GOAL chip truncates mid-word ("GAP BIG A…") and
  the top watermark (JALFERN.COM / GRIND CITY) sits behind the ARCADE/FEEDBACK
  buttons — the phone HUD needs its own type scale, not the desktop chips.
  Slot d's scout at the same size added the collisions (coach pill under PUMP,
  PAD·STICK into SPECIAL): one bullet for the next lane — the phone HUD is
  unsolved, truncation and collisions together.~~ CLOSED by the phone-HUD
  passes that landed the same day: #7429/#7443 (coach pill off the pad band,
  tells stack in the right column, goal chip un-ellipsized), #885/#7040 (the
  watermark moves to the top band and yields to the docked type chip), #7019
  (the PAD·STICK chip docks out of the bottom cluster). The reproduce at
  390×844 with the pad up found the one collision still live — the lease card
  over the checklist column — shipped as the slice below.
- ~~The skater reads as a blocky toy at chase distance (a red box with a cap):
  the pose library is deep, but the silhouette at the seat is what the player
  stares at for two minutes~~ — CLOSED in two slices (#7715 item 1). Slice 1
  (`cff580f`) stretched the pack's chunky authoring: RIDER_TALL 1.08 ×
  RIDER_SLIM 0.94 about the sole-rooted origin, the per-axis inverse riding the
  grab aim. Slice 2 inks the silhouette: an inverted hull — one BackSide shell
  per skinned body mesh, sharing the original skeleton, extruded along the
  SKINNED normal at a width linear in view depth (EDGE_K), so the rim holds
  ~2 px from the chase cam to the replay cam and the figure separates from any
  park tone at the seat. The poses stayed pinned through both; the ghost stays
  un-inked (its cyan glass is the rival's read, not the player's). Honest
  residual: the gear meshes (helm, pads, skates) ride the bones as plain
  meshes and carry no ink of their own — the head reads on the cap's own
  contrast, not on the shell.

## The lease card yields the column (#3941, phone HUD)

The scout's phone-HUD bullet closed everywhere but one place. The reproduce
(390×844, pad up, real touches — #290 hides the pad on a keyboard start, so a
key-only driver never sees the phone band) found the one-shot lease card's
`top-[16%]` sitting ON the checklist column: the column tops at 8.25rem
(132px) and the card's band measured 135–197, so the S-K-A-T-E letters and the
WORD/MOVED rows read through `black/55` + blur at the exact moment the run's
contract was up — the one moment both matter. The card's phone home is now the
slot between the column's measured bottom (~273, slice 195's number) and the
callout band (46% of H = 388 at 844): `17.5rem + safe-area`, ~7px of air over
the column and 5–50px under the callout at every inset. Desktop keeps `16%`
byte-for-byte (the `phoneHud` gate); presentation only — no sim byte reads it,
RUN_V unmoved, `grindcheck` ALL GREEN.

## THE LONG LINE (#3941, Jon's steer #6841): the sentence ends in the bowl

Jon's rail wish, in his words: "lines that link rails together, reasons to
seek the next one". RAIL LINE (#7313) and TRIPLE LINE (#7507) built the
economy — steel to steel pays +250, the third steel pays +500 — but the park
offered exactly ONE true link, and the README's own words said so: "the line
ends where the sentence does". The escalation paid a line no player could
ride. This slice gives the sentence its third steel and its destination.

- **The rim (`park.js`)** — rail index 9, appended LAST (stair 6, ledge 7,
  link 8 ride untouched): a bare handrail on the apron bank at the bowl's
  rim, x 28.0 → 30.6 at z −5.5, flat at 0.8 m, standard pipe (RAIL_TOLL
  byte-exact — the census now reads five). Its east end hangs over the bowl:
  the ground 0.5 m past the tip reads −1.2 m — the plunge is the geometry,
  not a rule.
- **The law (measured, not tuned)** — the link's own end pop (vy 1.2 from
  y 1.22, the 0.4 s cooldown, the ±0.42 m latch window) descends through the
  rim at 2.5–8 m/s of exit speed. The pinned ride (deck approach at 6 m/s →
  ledge vt 3.96 → link vt 3.64) latches the rim inside the window with room
  to spare; a 9 m/s exit overshoots the tip and skips the steel straight
  into the bowl (landing measured at x 35.9, ground −4.1). The speed-read the
  tell system already prices (slice 149), now on the line itself: the steel
  is for the controlled exit, the plunge for the committed one.
- **The sentence** — ledge → link → rim: the third steel pays `Triple Line`
  +500 through the existing addTrick economy (read = commit; the chain reads
  `50-50 · Rail Line · Triple Line`, the latch's own share 90 + 500 = 590
  raw), and the rim's own end pop drops the rider off the steel and INTO the
  5 m bowl — measured landing at x 33.6, ground −3.2, phase play, zero bails.
  The landing retires the stamp and the count (concrete breaks the link):
  the line ends where the plunge begins.
- **Honesty** — no new sim byte: the line rides lastRail/lastRailT/railLineN
  as shipped; RUN_V stays 12; stateOf grows nothing. The bots ride 4 m west
  of the spot cluster and never see the rim — every banked line, attract
  style and replay hash byte-identical. grindcheck: 9 new laws (the rim's
  census, the ride's third steel, the plunge and its landing, the skip, the
  band) plus the three moved pins re-measured, never copied: the link's
  index pin (stair 6, ledge 7, link 8 ride under the rim), the census's five
  standard pipes, the ring budget 1425 → 1453 (the rim's 28 named rings,
  from the law module). Fail-once proof: the rim lifted to 1.6 m (outside the
  latch window) turns exactly three FAILs — the height pin, the ride, the
  band — restored byte-identical, ALL GREEN at 1397.

## Gear ink (#7770): the fitout wears the body's edge language

#7715 item 1 slice 2 (#7768) inked the skinned BODY with an inverted hull — one
BackSide shell per mesh, extruded along the skinned normal, width linear in
view depth (~2 px rim chase-to-replay). The bone-mounted fitout
(`buildGear`: helm dome + visor, cap band, knee/elbow pads, shoes, socks)
still rode the bones as plain meshes, so at chase distance the head read on
the cap's own contrast and the gear read on colour alone — the residual this
slice closes.

- **The law (`rider.js` `gearInkMat`)** — same constants, same colour
  (0x171310), same depth law; a rigid meshbasic never declares
  `objectNormal` (three guards `beginnormal_vertex` behind
  `USE_ENVMAP`/`USE_SKINNING`), so the hull anchors on `begin_vertex` and
  extrudes along the raw `normal` attribute — the bone chain in
  `modelMatrix` carries the rim with the piece.
- **The shells are CHILDREN at identity** sharing each piece's geometry, so
  `applyWear`'s visibility flips and the `weldBoots` shoe quaternion carry
  the rim for free: the ink can never outlive the gear it outlines, and the
  hidden helm/knees/elbows stay hidden with their shells. Render-only — the
  sim, the poses and the paint contract never see them; `RUN_V` frozen.
- **The ghost stays uninked** (#7768's law extended): `attachRider` passes
  `!ghost`; its cyan glass is the rival's read, not the player's.
- **Harness**: two grindcheck laws (eleven pieces × one hull each, child +
  shared geometry + unculled + zero-shadow; the un-inked default adds zero
  shells; the ghost wiring pin) + mutant `gearink` (`if (ink) {` →
  `if (false) {`) — caught, 1 red. Gates: grindcheck ALL GREEN, eslint,
  lint:mario/fps/ai 0 errors, build green.

## Judging camera & the baseline recorder (#7780, SQUADS 2/5)

- **The judging camera (`?judgecam=1`)** — landed properly from the #7554
  throwaway (`qa/squads1b@0f09929`, camera block only; the damage hooks stay
  there): side-on at a fixed distance, a pure function of the skater's state —
  no shake, no bank, no solid-body solve, no attract. It exists so the squad
  critic judges animation, board, tricks and effects on footage shot for
  judging; the game camera stays the default and shows what the judge cam
  cannot (camera, park, look, momentum).
- **The recorder (`npm run grindbaseline -- <commit-or-worktree> <outdir>`)** —
  five fixed runs (`flat`, `rail`, `flip`, `ramp`, `line`), same seed and same
  pad stream every time (the stream is a per-tick char string, bit 1=left
  2=right 4=a 8=b, so a run is reproducible on any commit), driven through the
  harness contract (`reset(seed)` + stepped input). Two recordings per run —
  the judge cam and the game cam — each 12 frames at 0.5 s spacing with the
  time burned per tile and one 4x3 contact sheet per run per camera; the pad
  stream and the route trace ride along. Recordings live OUTSIDE the repo,
  `~/Dev/forge-squads/grind-city/baseline/<sha>/`, never committed.
  `--flags A B` writes the per-run `same-route` / `route-changed` flags from
  the sim hashes + the position trace (tolerance 0.5), never from pixels —
  a physics merge changes the route under the same pads, and the critic must
  know it is comparing two different rides, not one ride with one change.
- **The proof (`npm run grindbaselinecheck`, `--full` for all five runs,
  `--cross <ref>` for the prove-red)** — per Jon's answer B on #7853:
  identical SIM HASHES across two recorder sessions of the same commit (hard)
  plus in-session frame determinism (hard — the frozen-frame door makes a held
  draw over an unchanged state a byte no-op, so the recorder's re-grab after a
  120 ms hold is identical). The cross-session pixel residual is reported per
  run as max AND mean (advisory); a pair whose worst frame diverges whole-frame
  (≥ 25% of pixels over thr 8) is flagged `unstable-capture` — a warning, never
  a FAIL, because the sim hash is the proof. `--cross` records a second commit
  and asserts the sides DIFFER: the comparator's prove-red.
- **The present-lag hole (recorded per answer B)** — cross-session BYTE
  identity of the frames was withdrawn from the done-when, and this is why it
  is a hole, not a tweak: two recorder sessions driving the same commit can
  read back different pixels over identical sim state. The present path on
  these nodes (preserveDrawingBuffer + software-GL present) carries a lag the
  door's sim-only key cannot see — the readback can land on a presented frame
  from a different sim moment, and presentation-side state races on a
  real-time box no matter how the sim is seeded. The sim hash proves the ride
  is the same ride; the pixels are a noise report for the critic, never a
  gate. Digging further was Jon's call to stop (#7853, answer B).

## Slice 217 — THE STEEL SPEAKS ON ALL FOUR AXES (#7901, squad slice of #7803's "rails and grinding as a mechanic")

The squad shelf's second slice, builder's hand. Slice 142 priced the steel's
BITE (`steelToll`) and its RING (`STEEL_RING`); two feel axes were still
one-size everywhere — the balance fight and the hop. Anyone who has dropped
onto a stone lip knows the difference: waxed pipe runs steady and throws you;
concrete bites the trucks, fights the meter and eats the pop.

- **The four axes (`sim.js`)** — `STEEL_WOBBLE { coping 0.8, rail 1, deck
  1.25 }` multiplies the SEEDED DRIFT at the bite (the seed the meter already
  seeds — one site in `tryLatch`), `STEEL_POP { coping 1.12, rail 1, deck
  0.85 }` multiplies the CHOSEN HOP (the ollie-out — the verb that links
  grind→hop→grind). `rail` is NEUTRAL on both tables, so every pin cut before
  this slice stands byte-exact on standard steel (the slice-142 law). The
  order mirrors the toll: smooth steel runs steady and throws, rough steel
  bites and dies. The END POP (`s.vy = 1.2`, the rail simply ending) is
  UNTOUCHED — not a chosen hop. Stall (coping-only, #3289) is a separate verb
  and not re-touched. No `s.speed +=` anywhere: both tables scale quantities
  the air and the meter already own — grants nothing, honest by construction
  like the tolls before them.
- **The line reads (`sim.js`)** — `stateOf` grows `lineN`/`lineLive` (read =
  commit, presentation-additive like `grindSteel`): the paid links standing
  and whether the window is STILL OPEN, so the readout can never over-promise
  a link the sim already lost. RUN_V stays 12; old packs read undefined → 0.
- **The fumble bites (`sim.js`)** — a concrete landing with a paid link
  standing (`railLineN >= 1`) announces its own death: `LINE LOST` + the
  `linelost` byte. Where the RAIL LINE era died silently, the fall is now the
  tell — the risk made felt. A bail still retires silently (it speaks for
  itself; the tell sits in `land()` only, glued above the retire line), and
  the trick chain still banks on its own clock: only the LINE is the loss.
- **The catch you feel (`index.jsx`)** — `latchBeat`, cabinet-only: armed at
  `grind:start` scaled by the railflow juice (a bare latch only — a stomp has
  no seat to speak of), read once as a lens dip BEFORE `camRig.clamp` (the
  keep-off floor law outranks the catch — felt, never at the cost of the lens
  law), decayed on the cabinet's own `pdt84` clock (one clock governs the kick
  tail, the kiss glow and the beat). `sim.js` carries no `latchBeat` — the sim
  stays curated, no pin moves.
- **The chip names the tier (`index.jsx`)** — the combo chip's LINE tier RIDES
  the slice-145/162/163/164 money line's tail: that line stays byte-identical
  (its four source pins read the same bytes), the tier appends after it
  (`LINE ×N`, N = links + 1, only while `lineLive`), and the append can only
  ever touch a chip that already speaks.
- **The laws** — grindcheck's slice-217 block: source & site (tables,
  lookups, the two spend sites, the untouched end pop, the tell inside
  `land()`, the wire keys, RUN_V 12); the wobble MEASURED (seat-probe drift
  ratios are the table to 1e-9 — identical seats draw identical seeds, because
  the drift seed is the only random the latch spends on the way in); the hop
  MEASURED (ollie-out vy ratios, `rig.pop` 0 on all three); the chain rides
  and the fumble bites (plaza→stair→rim latched with chosen ollies between:
  the root pays no link, Rail Line +250, Triple Line +500, the wire reads
  1/1 → 2/1, and the rail-free concrete landing — premise asserted, no rail
  within 3 m — says LINE LOST and reads 0/0); the wire reads 0/0 on a fresh
  run; the cabinet carries the catch and the chip. Seven mutants (`steelpop`,
  `steelwobble`, `endpop`, `linelost`, `linewindow`, `linewire`, `seatmute`)
  — all caught; the full suite ALL GREEN.

## Slice 218 — THE LADDER OPENS PAST THE CROWN (#7970, squad slice of #7801's "riders and boards")

The squad's boards half. THE GAME was the ceiling: #7801's four deck-ladder
laws pinned nine rows, THE GAME last, total exactly 144◆ — any new deck was
a rewrite of the shelf itself. This slice opens the ladder three rungs out,
bumps the codec, and proves a saved finale from ANY era walks through
unharmed. The riders half is the squad's next gap.

- **Three new decks (`shop.js`)** — rung 9 `credits` / AFTER CREDITS, voice
  `THE SHOW GOES ON` (52◆, `st: { pop: 8, roll: 1 }` — pop-heavy: 8 is
  +0.40 m/s on the first ollie), rung 10 `nightbus` / NIGHT BUS, voice
  `NO STOPS TONIGHT` (70◆, `{ pop: 1, roll: 9 }` — roll-heavy: 9 is +36%
  pump gain; the units ride `RIG_POP`/`RIG_ROLL` in sim.js, no caps), rung
  11 `city` / GRIND CITY, voice `THE WHOLE PLAZA` (92◆, `{ pop: 5, roll: 6 }`
  — the balanced crown). Costs strictly up, the `st` grammar, original
  brands and voices — no THPS likenesses. GEAR totals 358◆, the whole wall
  463◆, both inside the 999◆ wallet cap. TWELVE rows is the hard ceiling:
  music.js's buy chime caps the rung at 12 (`Math.min(12, …)`, k = 2^(11/12)
  < 2) and a thirteenth row would break the octave law — the shelf stops
  here on purpose.
- **Codec v3 (`grindcity.shop.v3`)** — the shape is v2's; the BADGE law
  changes. `buyback` narrows to the CROWN law — `buyback === owns(shop,
  'game')` — "bought THE GAME", stable under catalog growth, so a saved
  finale of any era (6-deck or 9-deck, badge true) grandfathers with the
  badge it earned. `allOwned` stays the WALL law (the counter greets "The
  whole wall is yours" by it); badge and wall part ways on purpose — a
  past-the-game shelf may not wear the crown unearned. `honestShape` is the
  structural half (everything but version and badge), `validShop` the strict
  read (v3 + shape + crown law — a lying v3 badge is junk, tamper = reset),
  and `migrateShop` the door: honest v2 walks up whole (badge RE-DERIVED,
  never re-judged — a false badge is healed, a missing one derived), honest
  v1 walks up too (structural checks kept, the old badge-consistency demand
  dropped), junk still null. A migrated store is NOT re-persisted on load —
  the raw bytes survive untouched until the player's next buy.
- **The cabinet (`index.jsx`)** — the probe chain grew to three keys:
  `SHOP_KEY` (v3) → `SHOP_KEY_V2` → `SHOP_KEY_V1`, so slice-16 and slice-17
  players keep their wallets AND their badges. `DECK_MARKS` grew three rack
  marks in the row's own palette: AFTER CREDITS the credits roll (three gold
  lines climbing the silver), NIGHT BUS two lit windows, GRIND CITY the
  whole plaza skyline — one path, two rects, one path; the drive's
  rack-child law counts them.
- **The laws** — grindcheck's slice-218 block: the shelf law rewritten for
  the deep ladder (twelve rows, costs strictly up, total 358, THE GAME
  holding rung 8, GRIND CITY topping out — #7801's four laws amended, not
  broken), the crown-law codec pin, the v1-door pin (widened: healed badge),
  the NEW v2→v3 door pin, the badge-climb law (flips EXACTLY once, on THE
  GAME's tick, and stays earned on every rung past it), the keeper fixtures
  rebanked, the wall law (one maxed till, exact 463◆, badge means THE GAME
  while the wall rides to GRIND CITY), the personalities cast (the after-
  hours trio keeps its own faces — no board does everything) and the kit-
  stack top fitout (GRIND CITY on the deck crown: pop 5 / save 1 / land 6 /
  roll 8). The #7970 paint-contract pin spans the whole ladder — all twelve
  rows dress through one `applyDeck` law, the art stripe wears each row's
  glow. Two mutants — `crownflip` (the badge stops being the crown's) and
  `v2refuse` (the v2 door refuses the finale it exists to grandfather) —
  both caught, 1 red; the suite ALL GREEN.
- **The drive (`grindshopdrive.mjs`)** — the in-browser proof. The kit
  fixtures deliberately STAY `v: 2` under the v2 key: they are the
  migration-door proof, and their assertions ride `state()`, never the raw
  store. The slice-218 leg seeds a saved v2 finale (wallet 142, eight decks
  incl. THE GAME, badge true), reloads, and watches it grandfather — badge
  true, wallet whole, owned eleven — with the raw store BYTE-IDENTICAL (the
  door never rewrites what it did not have to). Then it buys GRIND CITY on
  the fresh v3 card (wallet 50, deck city, owned twelve, the v3 store
  carries it), rides it (rig pop 5 / roll 6), and the badge NEVER flips —
  the crown law holds under catalog growth, in a real browser.

## Slice 219 — THE DISTRICT DEEPENS: THE ROOF LINE (#8095, squad slice of #7803's "levels first")

The squad's levels half, the east ground's SECOND card. #7814 hung THE DOCKS
LINE on the district and left it the park's only card; this slice deepens the
park before a third opens — the card schema already carried it, so the slice
is rules, not terrain: `levels.js` grows one STAGES entry and the EAST
branch's crown moves with its last card. No new geometry (`park.js`
untouched), no renumbering, no save migration — the slice-19 law holds: THE
DOCKS LINE keeps its index, 65s clock, tour and `stage:6:clear` stamp. The
hub flow needed ZERO index.jsx bytes: cycleStage/parkTopCard/descendPark
read LADDER, so the branch ring, the park row's card count and the drop-in's
seat all follow the data.

- **The card**: `THE ROOF LINE` — 60s (the clock keeps descending:
  120/110/100/90/80/70/65/60), short `ROOFS`, blurb "THE DISTRICT CLIMBS —
  roof, bank, bowl, the canal flight". The line rides the ground's spine as
  #7815 built it: the district's hot drop-in lands on the roof butte, the
  south coping rides its edge, the roof's east step pours down THE BANK, the
  bank's lip drops to the rim and THE BOWL, and THE CANAL — the district's
  own gap, kicker on the north bank — closes the flight. Same plaza physics
  under the harbour grade (`park: 'east-district'` IS the lookKeyForStage
  bind), the way the plaza's six cards share one park.
- **The tour**: the verbs the first card never rode, all established ids —
  the OBJ_TARGETS table stays pinned, no new gate ships: THE ROOF ANSWERS ·
  MEGA AIR (roofMega, 1000) → THE BANK HOLDS · 2 COPING STALLS (stall2,
  1400) → THE CANAL FLIGHT · BIG AIR (gapAir, 1800). Sequential all the way;
  the crown pays +1500 and stamps `stage:7:clear`. The branch's capstone
  comes with its last card: the crown moved from THE DOCKS LINE to THE ROOF
  LINE, and the capstone's run-start motif rides every LADDER capstone — so
  it moved with it.
- **The pins** — grindcheck's stage block: the levels law reads EIGHT stages
  with the descending clocks; the EAST branch law proves both cards bind the
  harbour grade, the first card's tour byte-untouched, the second carrying
  the crown; the stamp pin seats rung 8 (60s) and moves the junk list past
  it; the ladder law's crown check rides the branch's last card; the chip
  pin opens THE ROOF LINE on ROOF MEGA 0/1; and a scenario drive rides the
  whole tour — the mega closes on its own landing, the bank stalls on the
  second committed pop, the canal flight closes and stamps — then proves the
  crown silences the gates. The gapAir driver joins the SK factory in
  slice-5's T() shape (BIG AIR + GAP, same landing).
- **The baseline** — `grindbaseline.mjs` grows an `east2` run (stage: 7, v5
  pads): the breadth law (one run in every level) so the card shows in front
  of the critic the day it lands — the STAGE 8/8 · ROOFS chip and the card's
  tour ride the HUD. The slice names its run: `east2` is the run that shows
  this change (#7995's medium-strictness window).
- **Honest gaps left**: the mesh still ends at the ±52 seam — the district's
  own ground (park2Height's roof/bank/bowl/canal) is data the renderer does
  not draw yet; the card rides the plaza's geometry wearing the harbour
  grade, exactly as THE DOCKS LINE does. Extending the mesh east is a
  geometry slice (#7815's law: the spec is the steel), not a card slice. The
  third park waits behind this one (PLAN.md pass 5).

## Slice 220 — THE PIVOT: a rider whose difference is a verb (#8097, squad slice of the rider roster)

THE FIFTH RIDER (#7970's shelf grows one row): **THE PIVOT** — `{ pop 0.85,
roll 1, land 1.15 }`, the trade law holding across five (one channel up, one
down, the third at 1; no pair dominates). Its difference is not a number on
the rig but a verb on the ladder: THE PIVOT's manual **climbs past the
ceiling**. The sig is one field — `sig: { manualMax: 1080 }` — and the whole
slice is the argument that one conditional key can change the ladder without
touching anyone else's bytes.

- **The sig rides ONE conditional key.** `applyRider` grows `ladderMax` only
  for a rider whose sig carries `manualMax` (finite AND > 0): THE PIVOT's rig
  lands at 1080, the four flat personas' rigs carry NO such key at all. The
  byte-identity argument: the four existing outputs are untouched, so every
  #7970 law, every old pack and the barefoot plaza read the rig they always
  did. `applyRig` copies the key into `s.rig` under the same finite-positive
  gate; `stateOf`'s rig spread carries it as presentation (additive by the
  `manualPts`/`lastRail` precedent — the flat riders' hashes never moved).
- **ladderCap is the junk-safe ceiling.** The sim's ONE clamp site (the manual
  spin's hold-ask guard, formerly `< MANUAL_SPIN_MAX`) now reads
  `< ladderCap(s.rig)`: a finite `ladderMax` ABOVE the standard raises it
  (1080 → 1080); everything else reads the standard 720 — the standard itself,
  a lower sig (the sig raises the ladder, never lowers it), NaN, strings,
  missing keys, null, undefined. A rig that never heard of the key resumes the
  standard ladder, which is what makes old packs resume byte-identically.
  **No new top-level state field**: `makeGame`'s shape is exactly the validRun
  schema it always was — RUN_V stays 12.
- **The shelf speaks the sig.** The rider row carries ` · LADDER TO 1080°`
  under the stance's trade — the shelf tells you what the rider is FOR before
  you drop in. `?rider=` boots the harness onto a stance the way `?stage=`
  names a rung: the SAME `loadRider` trust gate reads the parameter (junk rides
  THE LOCAL), one-shot, never written back to the store.
- **The economy is the same choke.** The climb pays through `manualSpinName`/
  `manualSpinPts` — Manual1080 is n=6, priced by the ladder's own table plus
  the time component — and the rung-flow kick caps exactly as slice 135
  promised: the top rung pays RUNG_FLOW_CAP (2.20 m/s, witnessed on the
  recording), no rung pays past the promise. The cap is the air ladder's twin
  with room to grow: slice 38's law stands for every flat rig, amended only in
  where the number comes from.
- **The pins** — grindcheck: the #8097 block (sig passthrough + the riders
  source conditional, the ladderCap junk table, the applyRig copy-or-refuse +
  the no-new-top-level-field shape), the deep-ladder sim law (the SAME held
  steer over a zero rig: THE PIVOT runs five extends, the 900!/1080! words,
  Manual1080 at `manualSpinPts(6) + round(t·70)`; THE LOCAL twin stops at
  three extends and 720 with no ladderMax key), the roster law amended to
  five stances (#7970 L1's trade and no-dominance loops cover the pivot
  unchanged), and the manspincap mutant + slice-38 source pin re-aimed at
  `ladderCap(s.rig)`. Prove-red: the clamp walked back to `MANUAL_SPIN_MAX`
  reddened exactly the source pin and the deep law — the cap law stayed green
  (the flat twin is the standard ceiling either way).
- **The baseline** — `grindbaseline.mjs` grows the `ladder` run (rider:
  pivot, the `man` stream): hand-crafted open-loop pads recorded ONCE headless
  against the shipped sim at seed 7 — cruise the drop-in's own run-out, ollie
  on the flats @200, land @256, the press @257 ONE tick inside the 0.22 s
  grace, held a+right through the climb: five extends, the 900!/1080! words,
  `trick:Manual1080:920` pays @558, a 17-tick ride-out. The coverage law is
  measured, not claimed: the drive counts `manualTicks` (the held climb) and
  `deepManual` (the deepest rung the chip showed — parsed numerically, because
  lexicographic would call 1080 less than 720) and the check asserts
  `deepManual >= 1080`. The slice names its run (#7995): `ladder` is the run
  that shows this change.
- **Honest gaps left**: the rival ghost
  takes no rig (the #7970 law), so it never rides a stance. The second
  on-screen touch surface stays out (Jon's multiplayer call: the pad's one
  steer axis is the verb).
- **The follow-up (#8162)** — the residual above shipped: the cabinet's coach
  gates read the rig's own cap. `ladderCap`'s law mirrors junk-safe through
  the wire's `ladderMax` key (the coach stays zero-import), so under THE
  PIVOT the rung lesson climbs past the standard 720 instead of retiring in
  silence, and the four flat riders read 720 byte-identically. The slice-132/
  133 pins re-aimed at the new gates; the rungcap mutant now walks the gate
  back to the standard ceiling and dies on the pivot truth-table case.

## The slate rides the mesh east (#8339 — the district's black hole)

QA mini filed it at the district's east edge (x = 104, the sim's own clamp):
looking along the tram corridor, the district side of the frame was a black
hole with torn tan islands — half the frame at 1280×720, on phone too. Not
shadows (the hole survived `?glshadow=0`), not the base bake (the `wear(false)`
clean palette rendered the district fine): the shipped LIVE palette. #8161
grew the park mesh east to MESH_EAST (art.buildPark's NX = 195 columns), but
wear.js's slate stayed the plaza's (N+1)² — wearComposite walks the MESH
palette and indexes the slate by mesh vertex, so every district vertex read
an undefined alpha, wearWeight turned it into NaN, and NaN vertex colors
render black. The #7402 zero-palette shape, one grid east.

- **THE FIX.** wear.js's slate is now the mesh's own grid: `NX =
  ceil((MESH_EAST + MESH_RANGE) / MESH_STEP)`, both planes `(NX+1)·(N+1)`,
  row stride unchanged at `(N+1)` — so the plaza's bytes are byte-identical
  and the district finally paints what it rides. `WEAR_COLS`/`WEAR_ROWS` are
  exported so checks probe the mesh grid through the module instead of
  re-deriving it; stamp's east clamp follows NX; the slate ends where the
  mesh ends (a stamp past MESH_EAST paints nothing — the ground is not there
  to remember).
- **THE CHECK.** `npm run gcwearcheck` — pure Node (wear.js + park.js are
  pure): grid law, alignment law (the #8339 shape pinned: finite at EVERY
  vertex, exact on the worn bake at zero weight), east paint law (a grind
  line x 60..100 wears the vertices under it and nothing else), endpoint +
  span law, reset/window law east, mesh-edge law, and the plaza's s170 laws
  unchanged at the (N+1) stride. Three mutants — `slateplaza` (the slate back
  to the plaza's, #8339 itself), `clampwest` (district stamps dropped),
  `stridecols` (decode lies) — each turns it red; grindcheck's two import
  pins follow the extended import (still pure, still park.js only).
- **PROOF.** Before/after at the filed repro angle, desktop 1280×720 and
  phone 390×780: the hole was half the frame, after the fix the district is
  lit concrete to the horizon with its wear speckle; from inside the district
  (x = 75 facing west) the ground is lit too — the NaN was view-independent,
  the seam angle was just where it was seen.

## THE QUARRY OPENS (#7770 — the levels axis: the third district and card 9, lane d)

The ladder had two districts and a promise. #7770 kept the promise: THE
QUARRY is the third park — the east edge of the world (x 104..152, where
the sim's clamp used to end) — and card 9 (STAGE 10/10, THE QUARRY LINE)
is the capstone that rides it. Two features ship: THE PIT and THE KICKER.
The look carries the rest.

- **THE LAND.** park.js grows PARK3 (x0 104, x1 152 — MESH_EAST follows
  it, so the mesh grid extends generically and every plaza/district column
  keeps its node heights byte-identical) and park3Height: BOWL3 (the
  plaza's bowl law pow(1 − r², 0.7), elliptical to the quarry: rx 16, rz
  30, floor −5.5 — the district's drain bowl at 4.5, this one at 5.5) and
  KICKER3 (K2's pow(ss, 2) wedge, launch lane z −4.5..4.5 at the bowl's
  waist, cresting at 117.5 just west of the rim) — the apron west of the
  rim carries the kicker so the pit can be flown, not just ridden. The
  tram corridor west of the lane (x < 111) stays flat apron; #8320's
  furniture keeps its seating. The seam column (x = 104) reads
  park2Height — flat 0.000 — and the quarry apron is the same flat 0.000:
  the two districts are continuous by construction, not by a weld.
- **THE CARD.** levels.js: PARKS += QUARRY, LADDER branch 2 (cards [9],
  capstone 9 — a one-card branch is the first-card law's own shape), and
  STAGES[9] THE QUARRY LINE at time 50 with rev3 → spell2 → grab2. All
  three ids are established: rev3/spell2 are quarry-LOCAL and proven (a
  revert is a tricked landing on a TRANSITION at ≥4 m/s — the bowl walls
  ARE transitions, and landedTrick needs no paid-air tier), and the charge
  rides paid commits (Revert = 2, SPECIAL_MAX = 6) so the flow line feeds
  the meter. grab2 is the commute crown: the stage-6 pattern honestly
  repeated — the card rides west to the plaza's steel for its rail grabs.
- **THE STEEL STAYS DORMANT.** The quarry ships NO rails. District steel
  (PARK2_RAILS) is dormant by pin (#7816: the wiring rides with slices
  1–2) and the sim iterates only the plaza RAILS; the east cards close
  steel verbs by commuting west (the clamps run [−BOUND, xHi] and the seam
  is open ground). A quarry rail would have been a fourth verb family
  with no consumer — the commute is the honest shape, and the dormancy
  pins stay green untouched.
- **THE LOOK.** ambience.js QUARRY_LOOK — the golden-hour grade (warm
  r > g > b, fog warmer and pulled in) — joins applyLookGrade's three
  climates (plaza blue day, district marine, quarry amber); art.js's
  concreteColor grows the quarry pour at the seam vertex (x ≥
  QUARRY_LOOK.footprint.x0 takes the quarry pour; the EAST branch stops
  strictly below), lookKeyForStage binds rung 9 to it, and index.jsx's
  forcedLook whitelist names 'quarry' for the A/B legs.
- **THE HONEST GAPS.** The design comment's shelf and chute did not ship:
  two features, honest and rideable — the look carries the rest. mega2
  was rejected for the capstone: MEGA_RISE 1.90 m wants a vy ≈ 7.1
  pump/ramp launch, and a capstone that cannot be proven in the time-box
  is not a capstone. grindstagesc stays pinned to the two-park hub (it is
  manual-only; the follow-up names it). The arcade menu's card-9 row is
  #8334's amendment (lane b) — the menu surface picks the card up there,
  not here.
- **THE PROOF.** grindcheck: ALL GREEN with the new laws — the quarry
  field law (bounds, seam byte-identity across the sampled grid, corridor
  flat, no-steel), the grade-binding law (three climates, field-set
  mirror), the gate law (quarrySeatOK [9], eastSeatOK [6,7,8], holdAt(9)
  at QUARRY_BOUND, the X_HI_OF/DROPIN_OF shapes, MESH_EAST === PARK3.x1).
  Browser drive 8/8 with zero page errors: the seeded shelf lands the hub
  with three parks, ArrowDown hops to ▶ THE QUARRY · 1 OF 1 CARD, the
  lobby wears 👑 STAGE 10/10 · THE QUARRY LINE, Space drops onto the pit's
  own seat (130, −33, y 0), and a held-forward ride rolls 29.8 m into the
  bowl (minY −5.22 against the −5.5 floor) under the amber grade.

## Slice 221 — the stall numbers (#8322, squad slice of #7803's "the ride feels faster")

Jon's words (#7803, Added item 1 — "the biggest one"): **"It needs to feel a
bit faster, you still stall too quickly and it's hard to get going fast
again."** The slice prescribed the measurement, then the move: *"Then move
those numbers and say what they were before and after."*

**The instrument.** `scripts/gcstall.mjs` (`npm run gcstall`, `--json` for
the table) — Node-first, headless, no browser: the sim is pure, and the
baseline runs are the repo's OWN frozen pad streams
(`scripts/lib/grindbaseline-streams.mjs`). Vocabulary: cruise = 6.5 m/s (the
README's own), stall = the crawl floor (`< CRUISE_MIN·1.02` — the floor law
lifts any board under CRUISE_MIN back to it, so a rider at the floor has zero
momentum headroom). M1/M2 ride slice 29/31's proven dead-flat stretch
(x −24, z −12) re-seated per tick — the anchor's flatness is asserted, not
assumed — so the measured law is the roll/push law, not the terrain. M3 is
the frozen baseline table replayed open-loop (DRIFT-flagged against the
BEFORE snapshot — #7800's route-changed vocabulary: a physics move staleness
the pads, not feel); M3b is the closed-loop truth — the game's own brains
live (the v0 witness on every PLAZA card, the searcher on stage 0), because
a player adapts and frozen pads cannot.

**The three numbers, before → after** (ROLL 0.015 → 0.012, PUSH_GAIN 1.3 →
1.5 — the same gradual trajectory as #3406/slice 31/#7800; measured, seed-
invariant across slice-31's five witnesses):

| number | before | after | moved |
|---|---|---|---|
| M1 coast, no input, cruise 6.5 → crawl floor | 70.9 s | 88.6 s | +25% carry |
| M1 coast, from 8 m/s (the fast-line reference) | 84.8 s | 105.9 s | +25% carry |
| M2 held kick, stall floor → cruise 6.5 | 3.50 s | 2.98 s | −15% recovery |
| M2 held kick, stall floor → cap edge 7.9 | 4.67 s | 3.97 s | −15% recovery |
| M3b closed-loop runs ending in a stall | — | 0/7 | the witness wins all six PLAZA cards (t≈1045, end 7.73 m/s, floor 1.3%) and the searcher wins (36813/t2629) |
| M3 frozen baseline runs ending in a stall | 2/10 | 5/10 | 8/10 routes DRIFTED — open-loop pad staleness, the honest label, not the feel metric |

The 1 s retention at cruise moved 98.51% → 98.81% (slice-31's law re-bands
with the slice). Push still pays more than the pump (1.5 > 1.15 — the
ordering #7800 set); the cap (8.0), the floor (2.2), MAXV (11.5) and CARVE
(0.05) are untouched — the smallest change that moves the measured numbers.

**What the move owes (the honest residual).** Any speed-constant move re-
rolls the frozen-pin web: the stall move opened **72 grindcheck FAILURES** on
this branch — the witness/searched/word-bank/attract/ladder families (the same
web #7857 re-grounded when it moved these very constants: 620 check lines +
the park.js SADDLE re-derivation). **This session re-grounded it** on
`forge/gc-stall-speed`: the code pins, law names and banner now read the
measured stall-speed build, and the two planner consequences ride with it —
the BIG loop's drop-in re-aimed to the lane's east shoulder (WP_AIR leg 0:
4.6 → 4.8; the stall feed moved the lane's quantization and the old aim rides
a dead pop, so the rise reads 1.32 solo) and the RAIL v4 entry brake holding
the hotter feed under the latch band. grindcheck now reads **2 FAILURES** —
the SADDLE pair (slices 66/67): SADDLE_YAWS/SADDLE_ARCS live in `park.js`,
which #8322's fence puts off-limits (#8284, lane c, waiting-jon). The
stall-speed feed rotated the saddle headings at the letter bank ticks ~0.039
rad off the frozen tables (tolerance 0.01), so re-deriving them is a
`park.js` edit this slice may not make. **The draft PR stays draft until those
two tables are re-derived** — the fence forces the coordination: lane c
(#8284) or Jon owns the park.js SADDLE re-ground. The touched game's check
rides `static`, so the PR cannot merge red.

**The amended bill — Jon's four feel targets (#7803, his 07:59Z word on the
feel reference clip).** The instrument grew with the bill: `gcstall` M1
carries the half-speed cut, M2 counts presses (the held kick IS one press —
the streams' own kick style confirms it: 7–46-tick strokes; the tap rhythms
are counted and labelled, and both 50%-duty rhythms pay the same count, so
the seconds are duty-driven, not rhythm-driven), M4 counts the streams'
input share at 60 Hz, and M5 sweeps the three forgiveness windows live
against the sim's own gates. Before = `origin/main`, after = this branch;
seeds 5/7/11/23/42, every number seed-invariant. Posted on #7803.

| target | before | after | the reference |
|---|---|---|---|
| T1 coast — 6.5 → half speed (3.25), no input | 46.2 s | **57.8 s** (+25%) | holds line speed 7+ s untouched — ours holds half speed 8.3× that window |
| T2 recover — stall floor → 6.5 | 3.5 s, 1 press (held) | **2.98 s, 1 press** (−15%) | "two pushes, full speed" |
| T2 taps — 1-tick tap / 5 Hz | 221 presses, 7.35 s | **185 presses, 6.15 / 6.08 s** | duty-driven, not rhythm-driven |
| T3 line cost — button-down share | 42% mean | **41%** (rail's window drifted 1400→1069 ticks under the move — #7800 vocabulary) | 55–60% by eye; ours are hand-crafted efficiency lines — a floor, not a census |
| T3 simultaneity — among down ticks | — | **1 btn 81% / 2 btn 18% / 3+ 1%** | "direction + one face button, seldom more than two" — holds |
| T4 landing grace | 13 frames | **13 frames (0.217 s)** — swept live, all seeds | ~20-frame buffer idea — ours is 0.65×, the narrowest window we have |
| T4 rail latch | press-free | **press-free** — 0.59 m catch radius swept; rising / too-high / too-slow gates hold | ~20-frame trigger — ours needs no timing at all |
| T4 stomp compress | 30-frame window | **30 frames** — full refund ≤ 0.30 s held age, linear fade, gone by 0.50 s (live vt trace 6.305 → 6.11) | 1.5× the 20-frame idea |

T4's windows are identical on both commits — the slice moved the speed laws,
not the input windows; the movement is T1–T2. The gap T4 names (the
13-frame landing grace vs the ~20-frame idea) is the director's sim-side-
slice candidate if Jon wants it widened — this slice measures, it does not
move windows. And the recordings now carry the inputs: `grindbaseline`'s
contact sheet burns a text track beside every frame — time · speed · the
buttons held at the tick, plus the last ~0.5 s of held buttons one glyph per
tick — so the critic can read "two pushes, full speed" without guessing
(Jon, 07:59Z; the #8294 class: a recording that cannot show what changed).

## Slice 221 — THE LINKER: the manual carries the line (#8220, squad slice of the rider roster)

THE SIXTH RIDER, re-cut by Jon's #8248-C answer: "give the sixth skater a
different ability, one that visibly works in the park as it is today (for
example carrying speed through a manual). An ability nobody can see is not
worth shipping." The slot first carried a `railWindow` reach — the rail
line's link window — and that path is CLOSED: the park has no steel-to-steel
geometry to span (measured, #8284's death), and Jon's answer says stop
waiting on the geometry and close the path. The sig is re-cut to the
manual's OWN losses: while THE LINKER is committed to a manual, the
manual's losses are **refused** — the line carries in. `{ pop 1.15, roll 1,
land 0.85 }` (the trade law holds across six), `sig: { manualKeep: 0.35 }`.

- **The sig rides ONE conditional key.** `applyRider` grows `manualKeep` only
  for a rider whose sig carries it (finite AND > 0): THE LINKER's rig lands
  at 0.35, the five other personas' rigs carry NO such key at all. The
  byte-identity argument is #8097's, second sig key: every existing output is
  untouched, so every law, every old pack and the barefoot plaza read the rig
  they always did. `applyRig` copies the key under the same finite-positive
  gate; **no new top-level state field**, RUN_V stays 12.
- **manualKeepOf is the junk-safe refusal factor** — and it reads at the sim's
  TWO loss sites, nowhere else. (1) The entry toll: `s.speed *= 1 - (1 -
  MANUAL_TAX) * manualKeepOf(s.rig)` — every rider pays the honest 0.96 tax;
  the Linker's manual refuses 65% of it (0.986), and the standard path is
  FLOAT-EXACT (`1 - (1 - 0.96) × 1 === 0.96`, bit for bit — the hash laws for
  the five never moved). (2) The hold: slice 139's law spoken at the manual —
  `const keep = crouch ? CROUCH_KEEP : s.manual ? manualKeepOf(s.rig) : 1`
  shrinks the hold's carve/roll resistance by the same one factor. Crouch and
  manual are disjoint by construction (the crouch gate reads `!s.manual`), so
  the two refusals never stack. A finite factor in (0, 1) refuses that share;
  everything else — the standard 1, a HIGHER sig (1.5 → 1: the refusal never
  overshoots), NaN, strings, missing keys, null, undefined — reads 1, the
  standard toll and drag whole. **Refusal only, never a gift**: the multiplier
  stays ≤ 1, exit speed never exceeds entry, and the rung kick stays the
  game's only exit kick. The rail line's own window is ONE law for every
  rider again: both window sites read `RAIL_LINE_WINDOW` directly.
- **The shelf speaks the sig.** The rider row carries ` · MANUALS CARRY`
  under the stance's trade — the shelf names the verb in the player's
  language before you drop in.
- **The carry, measured.** Three rigs differing ONLY in the sig key run the
  same ollie, landing and press on the plaza flat: the Linker's toll lands
  higher and the held manual bleeds less — the gap widens tick by tick —
  while the junk rig (`manualKeep: 'yes'`) rides BIT-IDENTICALLY to the
  standard, every tick equal, and the Linker's speed never rises through
  toll or hold. On the baseline pads the same pads bleed THE LOCAL 9.0 →
  6.8 through the hold while the Linker carries 9.3 → 8.6 (+1.7 m/s at the
  release, +1.67 at the ride-out) — identical score (396), because the verb
  is speed and points stay the terrain's word.
- **The pins** — grindcheck: the #8220 block (the sig passthrough + the
  riders source conditional, the manualKeepOf junk table + the float-exact
  toll path, the applyRig copy-or-refuse + both loss sites and both window
  sites reading the one law), and the measured three-rig carry pin above.
  Prove-red: the toll walked back to `*= 1` reddened the source pin; the
  keep walked back to `: 1` reddened the source pin AND the measured carry
  (the gap stops widening — the pin sees the refusal leave). Both restored,
  ALL GREEN.
- **The baseline** — the `roster` run is re-cut WITH the verb: the `carry`
  stream is the ladder run's own verified geometry (cruise, ollie @200, land
  @256, the press @256 one tick inside the grace) with the a+right hold cut
  to the Linker's 720 cap — the spin climbs to `Manual720` @390 (the chip's
  own ceiling, the Pivot's 1080 twin), the rung pays CAP on the release
  @391, a 17-tick ride-out ends on the plaza flat. The full 5 s hold is NOT
  used: past 720 the heading freezes and the straight ride-out reaches the
  bowl's transition (measured: v 8.5 → 0.3, dirty). The coverage law is
  measured, not claimed: `manualTicks > 0` (the held steer's own counter)
  and `deepManual >= 720` and `grind === 0` — the run shows the verb, not
  the spot line the dead sig rode (that run read manualTicks 0, deepManual
  0: the stance, never the ability — replaced, not extended; git holds it).
- **Honest gaps left**: the rival ghost takes no rig (the #7970 law), so it
  never rides the carry. The geometry path Jon closed stays closed — the
  link-chain slice is #8284 (CLOSED); a later lane may reopen it on its own
  merits, and the carry works with or without it.

## Slice 222 — the line never dies: the carry becomes visible (#8220, the re-cut after the critic's verdict)

The critic judged head c904725 on the `roster` run and REJECTED the named
quality: **speed and momentum — SAME on the sheets**. The carry was real in
the trace (same pads: THE LOCAL bleeds 9.0 → 6.8 through the hold, the
Linker carries 9.3 → 8.6), but the judged sheets are stills from a follow
cam: a few meters of position delta and a scalar speed do not read at tile
size, and every DOM tell (the streak rays, the manual chip, the speed field)
lives OUTSIDE `canvas.toDataURL()` — invisible to the recorder. The judge's
own effects leg proved what DOES read: ground-level effects (its purple
splat). Slice 222 gives the verb a tell at that scale.

- **The sim fires ONE event every third tick of committed carry**:
  `if (s.manual && manualKeepOf(s.rig) < 1 && s.tick % 3 === 0) ev(s,
  'manual:carry')` — the same junk-safe factor both loss sites read, so the
  five flat personas never fire it (byte-identical frames, by the gate's own
  argument) and a junk rig fires nothing. The event carries no state (RUN_V
  stays 12) and the frozen-frame door holds: a regrab eats nothing fresh.
- **The cabinet throws the wake.** On `manual:carry` the dress throws
  `CARRY_DUST` (0xd9a45f — sodium-warm, the park's light language) off the
  board's tail against the heading, power read from the speed the refusal
  keeps (`0.55 + 1.7 · clamp((v − 6.5)/3)`). `dust()` takes the optional hue
  — slice-143's discipline, second half: a silent caller repaints the pool's
  warm base exactly as before, so landing dust never moved a byte. Particles
  ride the world clock (`stepParticles worldDt84`) and the seeded `prand()`,
  so both sides of a comparison and the frozen-frame door stay deterministic.
- **The pin** — grindcheck: the carried-line law (the gate string in the sim
  source, the cabinet consuming it by name, the dust pool taking its hue from
  the caller) plus the behavioral feed counts: the Linker's held manual feeds
  the wake every third tick (≥15 feeds across a 60-tick hold) while the
  standard and junk rigs' identical holds feed NONE. Prove-red: dropping the
  `manualKeepOf(s.rig) < 1` term makes the standard hold feed too — the law
  reddens; restored, ALL GREEN. The slice-143 source pin moved with the code:
  the hue line and the named-hue paint line now count THREE writers (splash,
  emit, dust), and the import sequence carries CARRY_DUST.
- **Why a wake and not a gift**: the verb still refuses loss only — the wake
  is the presentation of the refusal (the line that never dies, drawn where a
  still can see it). Nothing about speed, score or the trade law moved; the
  five other personas' frames are byte-identical by the gate.
## #8321 — the lobby lost its gate (stage-select slice)

The hub tier (#7814's park choice) is **gone**: the lobby is ONE tier, nine
cards, every card open from the first boot. `cycleStage` is the whole registry
ring (no gate, wraps at the crown); the lobby wears a 3×3 `stage-row` grid
inside the dwell-fade cluster (#4555's law — it fades with the crane's shot and
returns when the board is yours). The grid is the phone's picker: every card is
a real `<button>` with `pointer-events-auto` (the HUD root is pointer-events-
none — the shop chip and resume line opt in the same way), so App's tapStart
(#430 — it skips button targets) never answers a card tap with a synthetic
Space, and no guard arm lives on them (#6001's arms stay on the canvas tap,
where the synthetic pair CAN follow — the count there is four, not five: the
hub's descent arm died with the hub). Enter/Space on a focused card or mode
chip rides the shop chip's keyboard arm. The mode chips (`mode-run` /
`mode-free`) ARE the phone's drop-in. The store still RECORDS crowns
(`grindcity.stages.v1` — the codec, the bonus, the ceremony); it gates nothing.
The ceremony's sub names the NEXT card (`X TOUR · Y NEXT`), not an unlock; the
over card's capstone line already read NEXT. ESC in the attract opens nothing —
the select IS the first tier (the pre-#7814 fresh-shelf behavior, for everyone
now). The ticker's `SEVEN RUNGS … UNLOCK` line became `NINE CARDS · TWO PARKS
— EVERY CARD OPEN FROM THE START · CROWN A TOUR +1500`; the `WHOLE WORD MOVES
HOUSE` line STAYED (it was never false — the slice-61/62/63 pins own it; a
`WHAT TO PRESS` controls-summary line was added beside it, not instead of it).

**Check truth**: grindstagesc's ladder leg seeds NOTHING now — a fresh shelf
climbs every rung with ArrowUp ×n, which is the issue's own ask proved per
rung. The rung-9 baseline failure was the CHECK's own missing seed: RUNGS[8]
rode `teleport(undefined)` — `Object.assign(sim, undefined)` is a no-op, the
rider never seeded, the grab2 gate never closed. The seed shape rung 3 rides
(`{chal:2, railGrabCnt:2}` — same `grab2` counter) closes it; no sim bug, no
quarantine. The phone leg must dismiss #8296's first-run controls sheet first
(the sheet rides the lobby once on a fresh touch first run — one tap, and the
tap is App's own skip; the memory law is proved on the leg's second page).

## The floor becomes a city (#8729, squad slice of #7803 — the look lane's spare)

The city floor was one flat tone from the park's edge to the frame's rim: from
any ledge the surrounds read as boxes on a parking lot, and past the far ring
the horizon was a bare haze edge. This slice bakes a streetscape onto the
ground frame and extends the city past the last ring.

**The bake** (`makeCityGroundTexture`, one 1024² canvas — the facade pattern's
law: a whole streetscape costs one bake): sidewalk bands framing every block,
four ring streets and twelve radial avenues with curbs and dashed centre
lines, seeded lot tones per block (`lotTone` in ambience.js — the math stays
pure there), and a darker outer-district band past the far avenue that reaches
the square's corners. Planar UVs land the bake on the world it describes.
Canvas angles mirror world angles (flipY puts canvas row 0 at z=+F): every
world angle a draws at −a, and radii/widths go through `rad()` while world
coordinates go through `C + v·K` — the two were one function once, and the
street shapes drew at the wrong size (a flat base fill was the tell).

**The frame grew**: F 180 → 258, the dome's footprint. The far mass ring
(`FAR_MASS`, 44 low hazed boxes at r 185–251) and the warm horizon glow band
stand on it instead of over a void: behind the grind the sightline ends in
city massing and light, not a cut.

**What a player notices**: above ~25 m the surrounds read as streets and
blocks, not a parking lot; at run height the sidewalk band and the street
grid show through the gaps between the shop wall and the towers, and the
horizon keeps going. Evidence: the flat-run pair-leg plus ledge views
(overlook / diagonal / top / horizon), before and after, in #8729's
checkpoint comments. grindcheck stays ALL GREEN — this slice moves no sim
byte; the visual pair is its own prove-red (the before shots are the void).
