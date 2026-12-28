# DEFENDER — engine notes

Williams arcade, 1981. Side-scrolling wrap-around planet shooter: you fly the
Jupiter fighter above a wireframe landscape, landers dive to abduct the ten
humans standing on the surface, and you shoot them down, catch the falling
humans and haul them back to the ground. A human that hits the surface is
gone — until the wave beat restocks the street with the cabinet's ten
(#9597). #1473 seedpin batch 17 restored the dead terminal (the Feb port
could not score, lose a life or die) and put every die on one seeded stream.

## What's faithful
- **Wrap-around planet** (4000 px world, camera and objects cross the seam).
- **Top radar scanner**: whole-planet dots — white ship, grey landers, red
  mutants, yellow humans — plus the camera window (split when it crosses the
  seam), framed in green corner brackets with a faint fill, and a CRT sweep
  beam with a decaying trail on the sim clock (#11368 fix #4).
- **Abduction chain** (the signature): a lander dives to a human, hauls it up;
  shot mid-haul the human falls — catch it (+250) and deliver it to the
  surface (+500). A lander that reaches the ground **empty mutates into a
  mutant (1500)** and chases you; a lander that lands holding a human kills it.
- **Arcade score table**: lander 150, mutant 1500, catch 250, delivery 500,
  wave-end bonus 100 per living humanoid (ten saved pays the 1,000 cap),
  extra ship every 10,000. 3 lives, ~0.5 s death freeze (the
  cabinet holds the wreck on screen) + ~1 s dark + ~2 s blinking respawn grace.
  The grace expires ON THE CLOCK (#3445 — it used to freeze after the dark, so
  the pilot was immortal from its first crash on); then you are mortal again and
  the third wreck ends the run.
  Wave clear resurfaces the wave (8 landers at wave 1, +1 per wave cap 12).
  Friendly fire is real — your own shots kill humans, like the original.
- **Feel (#1531)**: thrust hums while accelerating, diving landers flash a
  flickering tractor beam at their target with a low telegraph pulse, wave
  fanfares ramp pitch per wave, lander/mutant sprites pulse, humans shuffle on
  a 2-frame walk, radar dots flicker on the scanner.
- **The abduction speaks (#9659)**: the haul is no longer silent — while a
  carrier climbs with its catch the tractor (lit through the ascent, #1907)
  carries one sustained low wobble, drifting a few Hz so the shell reads as
  labouring under its load; the telegraph pulse owns the dive, the wobble owns
  the climb. The pursuit discs arrive heard too: a faint whine rises as a
  baiter or swarmer closes within 260 px, pitch and volume lifting with
  proximity, so the raid is audible before the first shot — the original's
  fast-disc approach. Both voices are render-only; the sim never hears them.
- **Presentation (#1907)**: kills read by COLOR — landers pop green, mutants
  burst red, the wreck burns orange, a lost human sparks gold, and the
  lander→mutant turn flashes a green ring (a rand-free burst, so the seedpin
  stream never shifts by a single draw). The rescue chain is staged end to
  end: the tractor stays lit through the haul, a pod released from a dead
  hauler tumbles under a flapping chute, the player carries on a visible
  harness with kicking legs, and catches/deliveries pop `+250` / `+500
  RESCUED` where they happen (naming b19's patrol behaviour). Wave clear gets
  a shock ring + `WAVE CLEARED` banner with a `GET READY` countdown tell; the
  radar player dot blinks big when the camera window crosses the seam; thrust
  layers a rising harmonic so speed is audible; and when the patrol holds fire
  to spare a human, a yellow bracket off the nose says WHY.
- **Wave clock (#3453)**: the per-wave pressure timer — 60 s counted on the
  WAVE row; at zero it blinks red/yellow and the LANDERS go urgent
  (URGENT_LANDER_SPEED = 1.5×: steeper dives, faster hauls) until the wave
  turns over. A two-voice rising klaxon announces it; the death freeze pauses
  the clock, and the whole mechanic is rand-free, so the seed stream cannot
  shift.
- **Look** (docs/ART.md, RETRO): black starfield with twinkle, mountain
  wireframe stroked in colour bands (#4699) whose edges sit at valley floors so
  whole peaks run one tone (#4704), grey lander shells — domed crown, splayed
  legs, tractor bar (#10158) — red
  diamond mutants, small yellow humanoids, thrust flame, red/yellow score sheet
  under the radar.
- **Smart bomb (#3443 — Jon's #2016 answer A, "port it. Smart bomb on the
  B/secondAction button, 3 per wave")**: B (Shift / pad **BOMB**) vaporizes
  every hostile inside the 1000 px screen window — wrap-aware, centered on the
  fighter, a quarter of the planet like the cabinet's view. Kills pay the
  normal table, a bombed hauler drops its human *falling* (catchable), and the
  blast never touches the pilot or a foot soldier. Stock 3, refilled on every
  wave beat (icons under the radar, left of the spare-ships row); edge-
  triggered (held ≠ stream), wasted presses suppressed while dead, and the
  whole press path is rand-FREE — the seed stream cannot shift, `watchRoute`
  never presses, so the WITNESS replay is byte-identical with the bomb aboard.
  White screen-wash + subsonic boom.
- **Desperation law (#4305 — POLISH never-dry)**: the Williams manual's own line
  — *"If all Humans are killed, all Landers turn into Mutants."* On the tick the
  last human truly dies (falling/carried humans still count ALIVE — the rescue is
  the waiver), every surviving lander turns hostile on the spot: `hunt` mutants at
  the mutant table (1500), the same green mutation flash, and a new wave spawning
  onto a dead planet converts a tick after arrival — the dead planet then runs hot
  (#3456's speedup chains off it: no landers left = speeders). Rand-FREE edge:
  the conversion draws no dice, so the seed stream cannot shift, and the patrol
  defends hard enough that all 40 witness seeds keep the waiver alive (the pin
  streams are byte-stable with the law aboard). Tells: the human counter blinks
  red once the planet is lost (`sim.overrun`), and `PLANET OVERRUN` names the
  edge where it happens on a two-voice descending alarm.
- **Planet-destruction law (#9626 — POLISH never-dry)**: the cabinet's own
  beat — the Atari 2600 manual: *"When all live Humanoids have been destroyed
  … the city blows up and disappears, and Mutant populations take over the
  Earth"*; the Williams arcade manual: *"With every fifth wave, a destroyed
  planet reappears and all ten humanoids are replaced."* The instant the last
  humanoid dies (#4305's desperation trigger), the terrain leaves the world:
  the fighter flies open space among the stars and every ground law (seat,
  wall veto, terrain kill) retires on `groundAt`'s `VOID_DEPTH` floor — the
  screen's bottom edge is the only limit. The blow draws NO dice (a world
  that merely lost its planet cannot shift the seed stream) and announces
  itself with a deep boom under the overrun voices (`planetDead` event, no
  popup — the vanished terrain is the tell). The wave beat that opens wave
  5, 10, 15 … rebuilds the world: fresh terrain and ten NEW walkers roll off
  the seeded stream, `planetDead`/`overrun` clear, and a rising three-note
  rebirth with a `PLANET RESTORED` popup names it — in this port the fifth
  wave is also the Meteor Storm (#3453), so the planet is reborn AS the
  storm arrives (the Atari manual's own beat: "the rebirth of the Earth
  attracts more Aliens"). Only a dead planet pays the restoration draws;
  living worlds never reach the branch, so every stream that did not lose its
  planet is untouched by construction. The HUD counter blinks red on
  `overrun` OR `planetDead` — an empty-field extinction (no lander to
  convert) keeps its tell.
- **Ten humanoids per wave (#9597 — POLISH never-dry)**: the cabinet's planet
  opens with ten humanoids ("protect ten humanoids scattered across the
  surface" — MobyGames/Gamia/Ninerpedia); this port seeded five. `HUMAN_COUNT`
  is now 10 and **the wave beat restocks the street**: when a wave clears,
  new walkers seed until ten are living again (`repopulateHumans`) — a rescue
  in flight is never eaten (falling/carried humans keep state and index and
  land normally), the dead stay dead (a corpse is never resurrected; the beat
  seeds NEW walkers), and an overrun planet stays lost (#4305's desperation
  law owns that state; #9626's fifth-wave restoration is the way back).
  The beat draws from the sim's own seeded stream, so the witness cannot
  shift; the HUD counter reads alive/ten — the wave's population, not an
  ever-growing list. DISAGREEMENT NOTED: the 1981 Operators Manual restocks
  on EVERY FIFTH wave ("Every fifth Wave awards Extra Ball and restores ten
  Humanoids"), not every beat; the issue says the wave beat, so the beat is
  what ships (LANES.md: the issue wins) — a one-line move into the bonus-wave
  branch restores the manual's stricter rule if Jon says so.
- Attract mode flies the route on its own (chase + shoot) and is invulnerable;
  any key or tap starts (b16 pattern).
- **Hot-seat two-player (#3533)**: press `2` in the attract shell (or `1`/`2` at
  the game-over card) to start a two-seat run — P1 = arrows + Space +
  LeftShift, P2 = WASD + Enter + ShiftRight, both on the same desk. One fighter,
  one shared planet and wave clock; each seat holds its own {score, lives,
  bonusLives} card. When the active seat burns its last ship the handoff fires
  (`PLAYER N — GO!` beat + a synthesized two-note blip) and the OTHER seat
  takes the stick on the same planet — no reset, no freeze, no respawn countdown.
  A human carried at a turn-pass drops (catchable by the next seat); both seats
  out is the honest terminal (both cards shown, winner line, `1`/`2` to switch
  mode). Solo WATCH is hidden in 2P — it is a single-demo feature. 2P is
  keyboard-only by design (no extra on-screen touchpad).

## Seed pinning (#1473)
`src/games/Defender/sim.js` is the whole simulation, pure and deterministic:
terrain, human placement, wave field, abduction/mutation jitter and explosion
particles all come from one `seedRng(seed)` (mulberry32). Human starts honor
`seedFromQuery()`; the feedback report carries `{tick,score,done,seed,lives,wave}`
and the QA drive contract is `exposeGame` id `defender`
(reset/tick/state/canvas). `snapshot`/`restore` omitted — the rand closure is
not JSON-serializable (#391).

## Verify
```
npm run defendercheck            # Node: determinism, score law, rescue chain, deaths, terminal,
                               #   §grace (#3445: the grace burns to zero on the clock alone, a
                               #   second crash lands nudged-free, ArrowDown reaches GAME OVER,
                               #   attract invulnerability pinned BY COPY)
                               #   §desperation (#4305: extinction converts every lander, the
                               #   waiver counts falling/carried humans, dead-planet wave spawns
                               #   turn on arrival, 1500 payout, rand-free edge, tell by copy)
                               #   §planet-destruction (#9626: the blow fires once on the
                               #   extinction tick, groundAt's void floor, open-space flight,
                               #   waves 2-4 stay dead, the fifth-wave rebirth with ten new
                               #   walkers, living worlds untouched, replay + seed honesty)
                               #   §ten (#9597: the beat restocks the street to ten, an
                               #   in-flight rescue rides it untouched, dead stay dead, an
                               #   overrun planet's beat pays nothing)
                               #   + WITNESS: survival CLAIMED — 20/20 witness + 19/20 holdout (#9597),
                               #     banks/waves/rescues re-pinned, haul guns + speeder +
                               #     close-out + momentum laws each tested directly, and the
                               #     copy claim pinned to the witness (#3456 stage 3) —
                               #     plus the s4 column-dash and full-box brace band (#3456 s4)
npm run defendercheck -- --mutant   # pre-port + stage-2/3/4 bugs re-planted; every mutant must go red
npm run defenderplay               # Chrome, REAL keys: Shift spends one bomb, pixels flash
                               #     white, held ≠ stream, the WATCH seat never bombs, and
                               #     the crash law pinned both sides (#3445 grace freeze)
npm run watchcheck -- --only defender  # seat pilot: one-tap ▶ WATCH, Y seat/takeover,
                               #   blips, idle-hands proof (browser, needs dev server)
npm run feedbackcheck          # floor law now 55 report+pin titles
npm run attractcheck           # attract layout rules
npm run lint:defender
npm run dev -- --port "$DEV_PORT" --strictPort   # your lane's port; /retrogames/defender
```

## WATCH (#1637 batch 18; defends the humans since batch 19)

Y seats `watchRoute` from `sim.js` — the SAME patrol the attract demo flies
and `defendercheck`'s WITNESS audits on 20 seeds (no forked brain; the old
local attractInput is deleted). The patrol ranks the planet's jobs: a lander
HAULING a human outranks everything (shoot it and the human drops recoverable),
a diving lander is next, then nearest threats; a falling human is flown into
(+250) and carried down the elevator to the surface (+500); the guns hold
when a walking human stands in the laser line closer than the target. The
patrol still climbs clear of the terrain and stays out of the dark. Any
driving key or a tap hands the wheel back (shared blips). Since #3445 the seat
is **mortal**, and since #3456 the planet is honest too (hunt mutants actually
move and the landerless wave runs its speeders — see Honest gaps). **The claim
is re-earned at #9669's trickle: the patrol survives its horizon on
19/20 witness seeds and 17/20 holdout seeds** at the 150 s horizon — the
staggered landing (wave clear waits for pending members) slows the wave cycle
(waves 19/20 + 18/20) and shifts urgency timing: the witness gains a seed, the
holdout loses one; the terrain class stays sealed at 0 + 0 and the death
taxonomy is #9649's unchanged (enemy 38 + 28, other 50 + 41 — a fairness-stable
cost, not a regression); banks min 4,950 + 2,250, hauls 63 + 53 deliveries on
74 + 58 catches, haul deaths 9 + 5, all still mortal (157 honest lives spent
across 40 runs, worst seed bleeds 9 + 7; the floors moved WITH the measurement,
law unchanged; WITNESS pins the claim to the witness so copy and measurement
cannot drift apart).

## Honest gaps

- **CLOSED by #12280 (2026-12-28) — a landscape phone got the narrowest,
  most-covered playfield in the game.** Scout round 2 (#9391, slot b) measured
  it at 844×390: the 3/4 stage collapsed to a 269×358 column — *smaller* than
  the portrait stage (358×477) — a 269 px view slice against the cabinet's
  wide view, with the site footer's padBand top band (JALFERN.COM moves above
  the canvas on pad phones) covering the scanner/HUD strip. The original
  Defender runs a horizontal 292×240 monitor (MAME / Arcade-Museum), so a
  landscape phone is the orientation the cabinet was built for — and it got
  the worst playfield in the game. Now a landscape phone (`w > h`, `h < 560`)
  takes the cabinet's own 292/240 ratio inside the band the footer leaves:
  363×298 at 844×390 — FOV +35% over the old column, the scanner band never
  under chrome, the BOMB/FIRE chips sitting in the black margins at both
  ends. The reserved strip is measured live — a ResizeObserver re-fits when
  the chrome relayouts (the label row landing, safe-area insets) — so it
  always matches the footer actually on screen, and resize() never touches
  the footer, so the observer cannot loop. Portrait and desktop answer
  exactly what #3860 gave before — same ratio, same fit, no margins.
  Layout-only: sim, seeded RNG and defendercheck's 360 pins untouched; the
  wider stage shows more world (viewWidth doubles as the world-unit FOV),
  which is visibility fidelity, not a sim change. The PAD·STICK pill / dock
  overlap is left by design: reserving those bands would shrink the stage to
  ~151×201 and halve the FOV — worse than the documented overlap.
- **CLOSED by #9391 (2026-12-20) — the hostiles shoot back.** The scout round
  found the cabinet's biggest missing rule: landers and hunting mutants fire
  projectiles at the fighter ("a ship is lost if it is hit by an enemy or its
  projectiles"), while this port's hostiles killed by CONTACT only. Now they
  answer: one round per cadence (lander ~5 s, hunting mutant ~3.5 s) whenever
  the pair sits inside the engagement window (|wrap dx| ≤ 180, |dy| ≤ 80),
  aimed at the fire-tick's vector — loose like the cabinet's aim, 2.6 px/tick,
  a 160-tick burn-out clock, wrap-aware at the seam. The kill honors the grace
  law (dark/invuln), the smart bomb eats the rounds inside its window, the wave
  beat clears the sky, and a meteor never shoots (the storm is weather).
  rand-FREE by law — the cooldown seeds off the enemy's own geometry and the
  aim off the fire-tick's vector, so the seed stream cannot shift (fire-on and
  fire-off worlds script identically, pinned in the §eshot section). The seat
  answers with the **round veto**: a closing round inside 70 px gets a vertical
  say ONLY (the wide-band veto measured 5/20 + 9/20 — it panicked the route out
  of its own evasions and muzzled it). The audit sets re-earn 20/20 + 20/20 at
  150 s with diedHauling 0 + 0 and terrain 0 + 0; the bank and haul floors
  moved WITH the measurement (witness min 7,300, hauls 32 + 26 deliveries) and
  the 300 s fresh bands hold 19/20 + 19/20 — seed 13638 bleeds out at wave 3,
  the fire's honest cost at 2x the audit length. Red-proved: deleting the kill
  box reddens the kill law.
- **CLOSED by #9597 (2026-12-21) — ten humanoids where the port carried five.**
  The scout round named it: the original planet opens with ten humanoids per
  wave (MobyGames, Gamia, Ninerpedia: "protect ten humanoids scattered across
  the surface"); this port seeded five (`HUMAN_COUNT`) — half the street, half
  the rescue economy, half the wave-end bonus pool. `HUMAN_COUNT` is 10 and
  the wave beat restocks the street (`repopulateHumans`): new walkers seed
  until ten are living, a rescue in flight rides the beat untouched, the dead
  stay dead, and an overrun planet's beat pays nothing. The manual's stricter
  every-fifth-wave restock is noted in the engine notes; the issue's wave-beat
  rule is what ships. The audit-set floors moved WITH the measurement (#9597
  re-pin) and the repopulation laws are pinned in defendercheck's §ten.
- **CLOSED by #9612 (2026-12-21) — the wave beat pays the street that lived.**
  The cabinet pays a bonus for every humanoid still alive when the wave is
  completed (~100 each, up to 1,000 with all ten saved —
  Grokipedia/MobyGames/Gamia); this port paid the flat +1000 and nothing for
  the survivors. Now the beat pays 100 per LIVING humanoid (`humansAlive` —
  the same count #9597's restock and #4305's guard read; carried and falling
  humans count ALIVE), ten saved pays SCORE_WAVE's 1,000 cap, and a dead
  street pays NOTHING — saving humans is the point and the beat finally says
  so (+N SAVED pops over the ship; the silent dead street is the scanner's
  red's own tell). The law is arithmetic: count x 100, zero new seed draws,
  the seedpin holds by construction, and the wave event carries the paid pts.
  The audit floors moved WITH the measurement — witness banks min 25,400 →
  25,200, holdout unchanged (12,700 + the dead seed's 1,900); survival 20/20
  + 19/20 and the hauls, death rates and lives are untouched. defendercheck's
  survivor-bonus section pins the laws — ten-paid-cap, partial-paid-per-head,
  dead-street-pays-nothing, carried/falling count ALIVE, the event carries the
  pts, the payment draws zero rand and replays identically — and two mutants
  own it (flat-again, silent-beat).
- **CLOSED by #9626 (2026-12-21) — the planet never exploded and never came
  back.** Lose every humanoid and the cabinet's planet blows: you fly open
  space with all landers now mutants, and the fifth wave restores the planet
  with ten new humanoids (Atari 2600 manual: "the city blows up and
  disappears … revert to Humanoids in Wave 5 or a multiple of Wave 5";
  Williams arcade manual: "With every fifth wave, a destroyed planet
  reappears and all ten humanoids are replaced"; MobyGames/Ninerpedia/Gamia
  agree). This port kept the terrain after the overrun (#4305's desperation
  law fired) and the dead street stayed dead for the rest of the run. Now the
  blow is real: on the extinction tick the terrain leaves the world
  (`planetDead`, `terrain = null`) and the fighter flies open space — no
  wireframe, no floor hazard, the screen's bottom edge the only limit; every
  ground law retires on `groundAt`'s `VOID_DEPTH` floor (a deep FINITE
  answer — the lookaheads subtract groundAt from groundAt, so Infinity would
  be NaN). The blow draws ZERO dice (the seed stream cannot shift on a world
  that merely lost its planet) and the restoration's draws belong to the dead
  planet alone — a living world never reaches the branch, so every witness /
  holdout stream is untouched BY CONSTRUCTION: the audit floors did not move
  (no audit seed went extinct; 20/20 + 19/20 survival, banks, hauls and death
  rates all stand at their #9612 measurements). The fifth wave rebuilds:
  fresh terrain + ten NEW walkers off the seeded stream, `planetDead`/
  `overrun` clear, reborn AS the Meteor Storm arrives (#3453's fifth wave —
  the Atari manual's own beat). Pins in defendercheck's §planet-destruction
  (19 ok): blow-once-on-the-extinction-tick, the void floor, open-space
  flight to the bound without death, waves 2–4 stay dead, wave-5 rebirth
  (new terrain, ten walkers standing on it like natives, flags cleared, storm
  on the same beat), the living planet never "restored", byte-for-byte replay
  through the draws + seed honesty, and the tells by copy. Six mutants own
  it: blow-never, blow-hum, void-floor-reachable, restore-early,
  floor-branch-lives, rebirth-unnamed — each red-proved.
- **CLOSED by #9649 (2026-12-21) — the second wave roster was missing.** After
  the first stage the cabinet grows the roster (Wikipedia — the source this gap
  cited): "Baiters are fast moving discs that will shoot at or crash into the
  player ship. Bombers continually deposit floating mines throughout the
  playfield. Pods are slow moving objects that burst into a group of swarmers
  when shot. Swarmers, like baiters, home in on the player ship while shooting
  at it." Jarvis's own design intent (Retro Gamer, via the same article):
  swarmers and pods attack the SHIP, never the astronauts, and baiters exist to
  stop the fighter lingering. This port's waves were landers, mutants and the
  storm's rocks only, so late waves never changed shape. Now the roster staggers
  in one member per wave after the first — baiter at wave 2, bomber at 3, pod at
  4, swarmers at 6 (the fifth wave is the Meteor Storm and rides pure, #3453's
  no-join law) — then the mix persists and the counts grow to their caps (wave
  20: 12 landers / 4 baiters / 2 bombers / 2 pods / 4 swarmers). The baiters and
  swarmers pursue the ship and fire inside the #9391 engagement window; the
  bombers layer the sky with floating mines that sink slowly, kill under the
  grace law, are eaten by the smart bomb and cleared by the wave beat — and the
  laser PASSES THROUGH them (a mine is a hazard, not a target); a pod bursts
  into three swarmers when shot (a fixed fan, rand-FREE — the seedpin holds by
  construction) and a BOMB-killed pod does NOT burst (the detonation cleared the
  window, #9391's law). The table is this port's own, scaled to the cabinet's
  (lander 150 / mutant 1500 / meteor 250): baiter 500 / bomber 400 / swarmer
  300 / pod 200 — the pod pays least because shooting it feeds three hunters
  back. Every die rides the seeded stream; the mine drop, the fire cadences and
  the burst fan are geometry-seeded / rand-FREE, so the wave-1 stream stays
  bit-exact and every wave-2+ world replays under ?seed=N. speedMode now reads
  the 1981 rule LITERALLY — no living lander, not "every enemy a mutant" — so a
  dead planet's converted wave (mutants + roster, no landers) runs hot like the
  cabinet's does. The audit floors moved WITH the measurement (#9649 re-pin):
  survival 20/19 → 18/18, and the attribution probe pins the cost to the new
  classes (mines 10 + 10, pursuit-disc contact 14 + 11) while rounds (37 + 33)
  and terrain (1 + 1) held flat — a fairness-stable cost, law unchanged.
  Red-proved: disabling podBurst reddens the burst law.
- **CLOSED by #9669 (2026-12-21) — the landers drop in a trickle.** The
  scout (#9391) found the cabinet teleports its landers in staggered through
  the beat; this port placed the whole field at the wave instant, so the
  pressure arrived as one wall. Now the opening spawn and the wave beat stamp
  each member with a `born` tick — member 0 lands at the beat, the rest
  arrive one per TRICKLE_EVERY (0.5 s) — and every interaction site (radar,
  render, collisions, the eshot cadence, the WATCH brain, the desperation
  law) reads the level through `isBorn`: pending members are inert until they
  land, and a wave does not end while landers are still teleporting in. The
  stamp is a pure function of (tick, index) — zero new dice, the seed stream
  cannot shift — and the Meteor Storm rides pure (#3453 no-join). Measured
  cost: the slower wave cycle moves the audit floors (the claim above names
  the new truth, 19/20 + 17/20); terrain stays sealed at 0 + 0 and the death
  taxonomy is #9649's unchanged.

- **CLOSED by #4704 (2026-12-04) — the ridge bands follow whole peaks.** #4699
  stroked the wireframe in fixed 250 px slices of world index, so a mountain could
  straddle two tones at a slice edge (audit: fixed-index edges landed mid-flank
  **2305 times** across 200 generated worlds). The cabinet palette followed whole
  peaks, and the law is now written down in one place — `terrainBandBounds` (sim.js,
  pure, zero-RNG): each nominal edge (the 16-slot rhythm is kept) snaps to the
  **nearest valley floor**, a ground sample whose flat run sits strictly lower than
  BOTH flanking samples — so a plateau summit can never host an edge. Ties take the
  earlier side; a flat planet keeps its nominal slots (the global-low run always
  qualifies, so on real terrain the search is short). Measured over 1000 worlds:
  valley-floor violations **0**, strict cyclic order **0**, strict summits carrying
  an edge **0**, max edge drift from nominal **8 samples** (mean 1.18) — the
  16-band rhythm holds and the palette stays colour-true across the wrap seam.
  The renderer caches the runs by terrain reference; sim physics never calls the
  snap, so every witness/autopilot stream is bit-stable (`defendercheck` gains the
  laws + gap-reproduction contrast; mutants **snap-dead** and **snap-summit** red).
- **CLOSED by #4714 (2026-12-04) — the radar echoes the whole-peak bands.** The
  scanner's terrain used to be one monochrome olive stroke (#4699 critique item 3,
  then not taken). It now speaks the main view's language: the renderer strokes the
  SAME cached `bandRuns` (valley-floor edges from `terrainBandBounds`, sim.js), so
  radar seams ARE the main-view seams **by construction** — zero new bounds work,
  zero RNG, physics bit-stable. `RADAR_BANDS` derives from `TERRAIN_BANDS` by one
  factor (`RADAR_DIM` 0.58) and cycles the same k % 4: grey, amber, green and blue
  whole peaks around the planet, dim enough that the dots (amber humans, red
  mutants, white ship) stay the loudest thing on the scanner. The run that wraps
  the planet seam continues at the radar's left edge, so the wrap is colour-true
  too. Measured over the audit 40 worlds (defendercheck #4714 section): scanner
  coverage gaps **0**, radar edges off a valley floor **0**, band strokes **16 per
  world where the old echo drew exactly 1**. Mutants **echo-flat**,
  **echo-too-bright** and **radar-nominal-slices** all red. Note the laws are
  scoped to the SCANNER block — the first wiring draft rode the main view's
  identical `bandRuns[k]` line and let a radar-only mutant live.
- **CLOSED by #11368 fix #4 (2026-12-26) — the radar strip reads as a scanner.**
  The ranked critique's last item: the camera window was a plain white
  `strokeRect` (an empty box at 1x) and the band echo a hairline. Now the
  window is four green corner brackets + a 6% white fill (viewport, not
  outline), the bands stroke at 2 px, and a CRT sweep beam with a ten-stripe
  decaying trail crosses the planet on `sim.tick` — wrapped at the seam like
  the bands, drawn under the blips so the #1531 flicker cadence is untouched.
  Render-only: no RNG, seed stream unshifted, physics bit-stable.
  `defendercheck` gains eight pins (brackets not box, HUD green frame, faint
  fill, 2 px bands, sweep on sim.tick, trail wrap, rand-free block).

- **#3497 (2026-11-26) — the mid-horizon ridge + the L/R interlock.** The
  stage-4 autopsy's surviving terrain column closed: every remaining terrain
  death pressed `up` at the killing tick while a ridge **mid-horizon** gained
  faster than the climb — invisible to the canyon rule, which reads the
  horizon's END. The fix runs the race instead of a height threshold (the
  rejected max-rise shape): project this hull BRAKING AND CLIMBING and break
  the line only when even that best line grinds the wireframe inside the
  horizon. Survivors of that fix then died a new shape — the autopsy read
  `left+right` together: braced, the dash cap demanded the opposite key from
  the facing press, thrust cancelled to ~0 and the package parked in the ±16
  kill box. The interlock: **inside hop distance (huntD < 80) the cap yields
  to the facing press** — the dash into the laser line is the weapon. Honest
  measure: SURVIVED 20/20 + 20/20, diedHauling 2 + 4, terrain deaths
  **1 + 3** (autopsy baseline 6 + 3), lives spent 37 + 47 with the storm
  fleet live. **CLOSED by #3531 (2026-11-26) — the wall veto.** The
  surviving terrain deaths (seeds #3274/#5910/#6547: low cruise into fast
  risers at vx ≈ 3, braking horizon too short to see the spike) closed with
  the law the race could not see from inside: the race PROJECTS BRAKING,
  but the hover/aim jobs ACCELERATE — the throttle stayed pinned toward a
  ~1.6 px/px riser while the crawl-speed horizon (look = 24 + |vx|·20 ≈
  30 px) never reached it (at the killing tick of #3274 the floor ran 12 px
  ABOVE the hull 20 px ahead, `up` held, vx building 0.3 → 2.2). The veto
  runs the REAL flight model in the pressed direction with the lift pressed
  from now; when that line grinds the wireframe the press is lifted — and
  when even coasting climbs into the grind (a deep slot), the hull climbs,
  reversing when backing away clears. Widening the race horizon itself stays
  REJECTED — it re-buys the brace-timing loss v1 measured (minScore
  35,850→20,200). A physics fact the rig work pinned: a climbing fighter
  gains only ~0.7 px of altitude per px travelled at full thrust, so a
  gradient ≥ ~0.7 px/px is beatable only at reduced throttle — the veto is
  that law written down. Honest measure after: terrain deaths **0 + 0**,
  banks min **43,500** + 15,550, rescues 55 + 52 catches / 54 + 48
  deliveries, diedHauling 1 + 4 — pinned by five new witness gates
  (`defendercheck` 179/0; bypass mutant reds the pin and the rig).
- **CLOSED by #3496 — #3456 stage 4 (2026-11-26): the overhead pocket.** This stage read the
  killing ticks themselves (`npm run watchmeasure -- --autopsy` dumps position,
  velocity, killer approach and the route's own presses at every death). The
  remaining package deaths all sat in the same geometric hole: a diver ON the
  column (|bx| < 18, |by| 11–15, kvy ±2…3) — the horizontal laser cannot
  answer a hunter directly above or below, and the vertical race was lost
  before it started (climb is 0.5/tick, a speeder dives at 3). Two fixes:
  the brace hop band reaches **17**, covering the whole ±16 kill box (the old
  ±14 band watched deaths at by 15), and a **column-dash** — an overhead
  closer gets the column broken at full cruise (trackers cap at 2.4) with
  height held, the elevator resuming once the lane clears. Honest measure:
  SURVIVED 20/20 + 20/20, lives spent 22 + 24 → **21 + 15**, diedHauling
  3 + 7 → **1 + 3**, enemy deaths 12 + 17 → 11 + 11, banks min
  43,500 + 35,850, worst seed 3 + 3 (still mortal). Two candidates were
  measured and REJECTED: hopping away-from-hunter unconditionally (holdout
  deliveries fell to 34, under the 35 floor) and judging the canyon by the
  horizon's high point instead of its end (lives 36 → 48). The surviving
  terrain deaths press `up` into ridges that rise faster than 0.5/tick at
  dash speed — the mid-horizon turn wants a smarter rule than a blunt
  height test (closed by #3497 above, still honest about its column).
- **CLOSED by #3484 — #3456 stage 3 (2026-11-26): the patrol earns its survival back.** Two
  fidelity facts drove the stage. **(1) The arcade fighter never mutes its guns
  while carrying** — the port's haul block returned before the gun rule, so the
  package was silent *and* braked (±1.2 px/tick against a mutant's 2.4 cap);
  diedHauling 12 + 11 was the predictable result. Guns are now live during the
  elevator (same flat-line law, same walking-human veto), with a turn-and-brace
  on any hostile entering the package's airspace. **(2) The 1981 endgame:**
  when the wave's last lander dies, the surviving mutants speed up —
  `SPEEDER_SPEED` 3.0 with hotter drive, a rand-free transition edge, a
  hot-orange sprite/radar tell and a rising alarm; the route answers with the
  last-hunter close-out (face the lone survivor when it is already level and
  at clean range) instead of trailing it past the horizon. The stage's real
  find was the **momentum law**: every autopsy death was velocity committed by
  *earlier* ticks that a contact-distance reaction cannot null — the crossfire
  band, the haul brace and the vertical aim now read the hull's PROJECTED
  position, and the aim refuses to climb or dive into a contact column.
  Honest measure: SURVIVED 20/20 + 20/20, diedHauling 4 + 6, waves 20/20 +
  20/20, catches 62 + 49, deliveries 57 + 43, banks min 18,900 + 12,800,
  lives spent 20 + 19. The survival copy claim is back — pinned to the
  witness in `defendercheck`, and the `worstSeedHits >= 3` law keeps frozen
  grace (#3445's shape) impossible under it. Superseded by stage 4 above.
- **CLOSED by #3472 — Stage 2 (same arc, #3456): the planet woke up.** Hunt-state mutants never
  integrated position (statues) — fixed; watchRoute gained the terrain seat,
  canyon turn, pulsed descents, valley-site veto, hover-kill, fresh-facing gate
  and the hauler-outranks-the-duel law. Honest measure then: survived 19 + 16,
  banks 9,650 + 5,950. Superseded by stage 3 above.
- **CLOSED by #3443** — the smart bomb is in (Jon's #2016 answer A, "port it.
  Smart bomb on the B/secondAction button, 3 per wave"): B vaporizes every
  hostile inside the wrap-aware 1000 px screen window at table value, haulers
  drop their human falling (catchable), the blast spares pilot and humans,
  stock refills to 3 on the wave beat; edge-triggered and rand-free — the bomb
  draws nothing from the seed stream (its own re-measure was byte-identical,
  honest *then*: the grace freeze was still live; #3445's honest burn moved the
  floors — see the gap above). The mock option is retired. **The Meteor Storm
  is IN (#3453):** every fifth wave is the bonus wave — twelve rocks in a
  fixed westbound column at 8 px/tick, 250 each, and all twelve inside 5 s
  pays the cabinet's 5,000 ALL CLEAR. Contact kills (the wrap law reads it),
  laser and smart bomb vaporize at table value, no landers share a storm, and
  rocks that cross the planet unseen burn up so every storm ends; the deal is
  rand-free, so the seed stream cannot shift. Since #7053 a vaporized rock also
  POPS `+250` where it dies — the last silent 250-point payout (catch and
  delivery already popped; the cold-blue burst alone under-reported the kill on
  a bright phone). Render-only: the event carries the rock's death spot, the
  seed stream cannot shift, replays stay exact. **#7085 — the popups are
  PLACED IN VIEW SPACE** (`popups.js`, `placePopup`): a bomb resolves kills
  ±500 world px while a phone slice is ~283–358 CSS px, so a volley's rocks
  could die off-screen and the score landed with no visual confirmation — and
  a glyph at the view edge clipped to "50". Every popup now takes its nearest
  seam copy, clamps the glyph fully inside the slice, and fades when the kill
  landed off-view: the payout always confirms at the edge, visibly "out
  there". Pinned in defendercheck's #7085 section (repro + 2000-draw
  containment sweep, red-proven) and driven on a phone and a desktop viewport.
  **Still out: hyperspace** — B is
  the bomb and the pad has no third action; that ergonomics call is Jon's.
- **DISCLAIMER** — the hauled human is lost at the top — and that IS the arcade law (#3453,
  re-verified): the lander carries its catch to the top "at which point they
  turn into fast-moving mutants"; mutants are the captured humans turned
  hostile. An earlier note here wrongly claimed the cabinet re-descends with
  its catch — no top turn exists. The port now mutates the top-reached hauler
  on the spot (the pre-fix shell survived as a wandering lander); the save
  window is the ascent — shoot the hauler, catch the falling human (+250).
- **DISCLAIMER** — the wrap seam is not a dead zone: lasers, friendly fire, catch, ship contact,
  the lander's descent and the bomb blast are all wrapDelta-aware — pinned in
  defendercheck's wrap-seam section (#3453).
- **DISCLAIMER** — terrain collision is ship-only; landers clip the mountains visually by design
  (they hover above the ground line).
