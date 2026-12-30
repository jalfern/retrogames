# MISSILE COMMAND (1980, Atari)

## Look page (ART.md Rule 1, written by the #10759 art pass)

- **Remember:** six towns and three batteries holding a lit ground line against
  a sky that rains red; every raid ends in rings of light over the skyline.
- **Technique:** code-drawn pixel shapes on the 4:3 letterbox — flat era fills
  with seeded grain, strata and gradients; no sprite assets, ever.
- **Palette and light:** night navy sky lifting to a warm horizon; the ground
  line is the light source (yellow lip, warm haze, earth strata below it).
  Reds carry the threat, cyan the construction, blue the towns.
- **The one thing that gets real care:** the explosion rings — layered colour
  bursts that clear the sky. The game's signature and its reward.
- **What it must not look like:** MISSILE BATTLE (the closest neighbour — same
  navy-sky defender composition); MC's identity is the town-skyline band and
  its rings, not mountain ridges. SPACE INVADERS (black void, sprite rows);
  MC's sky is graded night with a lit horizon, not empty black.
- **Ours:** the towns, batteries and names are our own; the 1980 original is
  the feel and depth bar, never a model sheet.

Six cities, three silos, ten interceptors a salvo. Wave after wave of
warheads picks targets off the board; explosions clear the sky. Bonus between
waves pays 100 per living city and 50 per spare missile, then reloads.

## Engine notes
- **P2 BATTERY BUTTONS (#3760) — seat 2 gets the arcade's three buttons.**
  Wikipedia §Gameplay: the player fires "by pressing one of three buttons to
  launch a counter-missile from the appropriate battery" — the BUTTON names the
  launcher. Seat 1 has lived that law since #3699 (keys 1/2/3 + pad FAST); the
  hot-seat (slice 2 of #3630) left seat 2 with only nearest-battery fire on F,
  so the arcade's rule covered half the board. Now `Z/X/C` name LEFT/CENTER/
  RIGHT for seat 2: an edge latch (`p2Batt`, reset beside `p2Fire`) fired
  through `fireBattery` — so the shared-silo gates ride for free (dead or empty
  named battery = dud, never a reroute; `#3695` duds stay duds) and the sim
  stays seat-agnostic — the duty guard lives in the shell, mirroring P1's
  1/2/3-vs-Space guard: an off-duty press joins the seat but the shot is
  swallowed whole, never queued for the next wave. Any Z/X/C press joins a
  human into the CPU seat like the WASD/F keys do. The board teaches duty:
  batteries wear `1/2/3` normally and `Z/X/C` while a human holds seat 2, and
  the join card names the triangle. Two-human play stays the desktop keyboard
  option (Jon's multiplayer ruling) — the phone pad is untouched. No dice:
  a named shot is pure world-state, every `?seed=N` rollout stays byte-stable.
- **BONUS CITY (#3753) — one town back every 10,000 points.** The arcade's
  revive law (the README pinned it; the original redraws a destroyed city as
  it counts the wave bonus). Rules as built: crossing every 10k in the books
  the run actually earns banks one redraw (`addScore`, combined books in
  hot-seat — cities are shared). The redraw pays AFTER the bonus (the bonus
  counts the cities you saved; the earned town is alive for the NEXT wave and
  rejoins the spawn target pool — fidelity, not a cheat), one redraw per wave
  break, a full board banks the credit until a hole exists. Which hole: seeded
  pick on a DEDICATED stream (`gs.cityRand`) — no repo source pins WHICH city
  the arcade redraws, and a separate stream keeps every existing `gs.rand`
  byte pin untouched (the check grades it roll-for-roll: banked and unbanked
  twins replay identical dice while the target pools differ). The tell: the
  city rises in over 40 world ticks with a cyan rebuild ring and `CITY
  RESTORED`, over a rising windfall jingle (nothing else in the palette
  climbs twice — the threat arrivals descend or warble).
- **Whole-tick sim (#1637 batch 29):** `sim.js` holds the ENTIRE world —
  `makeRun(seed)` builds it, `tickMc(gs, cmd)` advances exactly one fixed
  tick. No `setTimeout`, no `Math.random` inside (the wave break is
  `WAVE_BREAK_TICKS = 180` world ticks — that closes the old wall-clock
  cruft, #1525). `?seed=N` now replays the whole raid: spawner, intercepts,
  splashes, the lot.
- **Seed (#1473 batch 15):** targets, trails, the deco explosion colour and
  the attract pilot's trigger finger ride ONE seeded stream; `startRun()`
  regenerates the seed at every human start. Production report:
  `{tick,score,done,seed,wave}`. DebugKit (F1) shows cities/ammo/wave/watch
  and can fire or force a game over through the real destruction path.
- **CRUISE SAUCERS (#3629) — the wave-6 ferry.** The original introduces new
  weapons in later waves: satellite-shaped craft that cross the screen
  launching missiles of their own (Wikipedia, arcade article; Atari 1981
  manual §2: "Cruise missiles look like satellites, but they are just as
  deadly"). Rules, manual-pinned where possible: they enter from wave 6
  (§6 "After the 6th wave … the enemy may attack with cruise missiles"), one
  guaranteed per wave plus a second every three waves, seeded side/altitude
  (y 120–200)/interval; crossing speed scales with the wave. Launches ride
  the exact warhead physics, so `gunnerStep` covers them with no seat change.
  Any fireball touching the hull burns it: **125 points** (manual Table 1,
  enemy cruise missile) plus a wreck fireball. A wave cannot clear while a
  saucer is owed or crossing. The RNG is never consulted below wave 6, so
  every wave 1..5 proof replays byte-identical (missilecmdcheck §gate pins
  it). The gunner takes the bonus shot only when every warhead is covered
  and the craft is a quarter-crossing in — the arcade-expert habit, not an
  edge-pop machine.
- **#3638 saucer polish pass** (the QA ask on #3629), five things:
  - **Reserve rule (the doctrine, measured).** A shell may chase the 125 only
    if what stays in the magazine covers every warhead the wave can still
    field — the ICBM ladder left to spawn PLUS the cruise launches of ferries
    other than the target (~every 50–99 ticks; owed ferries count their whole
    crossing; killing the target cancels ITS launches, the expert trade).
    A/B sweep, 12 seeds × waves 6–10, bonus on vs off: **the bonus never
    costs a city or a point**, waves 6–8 pay every seed (36/36), all 60 raids
    clear. At waves 9–10 (28–30 warheads + ferry cruises vs 30 shells) the
    reserve simply never frees a shell — the watch lets the ferry go rather
    than gamble a city, which is the honest answer the ask asked for.
  - **Legible look.** Cruise launches draw a 2 px ORANGE trail (#ff9d00) vs
    ICBM red — distinct at the 600px phone letterbox at device scale 1
    (verified by screenshot + pixel probe). Hull rx 18→21, dome r6→7, rim
    lights 4×3 so the satellite still reads dome-and-lights when small.
  - **Sound mix.** Two-part warble at 0.16 (was a single buried 0.07 sweep),
    cruise launches growl at 180 Hz sawtooth below the ICBM whistle, and the
    125 kill layers deep thud + long noise + rising chirps — bigger than a
    warhead boom, the game's own hierarchy.
  - **Kill juice.** The burn pops a white flash (4 ticks) plus six seeded
    debris sparks (light gravity, ≤44 ticks). Dice roll only on a kill, and
    kills exist only at/after the gate, so the byte pins hold; neither joins
    the wave-clear law (check proves both).
  - **Attract ad.** `attractFerry(gs)` sends a scripted ferry across the
    attract screen every 360 ticks (side/altitude alternate, one at a time),
    and the attract pilot leads it — the feature advertises itself. Scripted
    by tick, NOT dice: two different seeds see identical sightings, which is
    the check's proof the determinism story survives the ad.
- **SMART BOMBS (#3630) — the evasive warhead and its arcade counter.**
  Wikipedia (arcade article): "smart bombs that can evade a less-than-perfectly
  targeted missile", and verbatim: "The missiles of the center battery fly to
  their targets at much greater speed than those fired from the other two; only
  these missiles can effectively destroy a smart bomb at a distance." Atari
  1981 manual §6: the smart cruise missiles "can detect and evade your ABM
  explosions"; §7 hint 3: aimed directly on them "the enemy cannot detect your
  ABMs". Rules as built: entry from wave 7 (one guaranteed, +1 every four, cap
  two — the same §6 line that put ferries at wave 6, one wave behind, and the
  RNG stays untouched below the gate so waves 1..6 — and every saucer pin —
  replay byte-identical). A smart bomb senses live blasts within 60 px and
  in-flight ABMs within 70 px and sidesteps for 12 ticks, curving back onto
  its target — the bend in the trail is the read. The blind spot is the lead
  window: an aim within 32 px of the core at launch is undetectable, which is
  exactly what a 28 px/tick center ABM threads and a 15 px/tick outer one
  never can — the fast battery makes the expert's shot geometrically possible.
  Hard counter-rule: only center-battery fireballs kill it (25, arcade ICBM-
  class tax; VCS Table 1 bills cruise 125 — that slot already belongs to the
  ferry craft). The watch answers smart bombs only from the center battery and
  only with blind solutions, using the arcade's three-button law (any base may
  be told to shoot anywhere) so outer-sector bombs are still defended; a
  covered-until-lapse retry loop covers the dodge. The gunner branch is inert
  below the gate, so the waves 1..5 sweep proof is byte-untouched.
 - **FAIRNESS READ (#3698) — three cosmetic tells, zero dice, zero rule change.**
   The counter-knowledge above lived only in the manual; it is now on the board.
   (1) While `smartWave` is live the center battery's ABM trail paints azure
   (`#4d8cff`, 2 px) — the 28-vs-15 speed split visible mid-flight, matching
   the FAST silo label. (2) When an outer fireball passes a LIVE bomb's core
   envelope the sim records one cyan shimmer per blast-bomb pair (`gs.resist`,
   a 10-tick expanding ring; kills never shimmer, nor does a bomb already dead
   from its own ground-burst — cyan means immunity, fire burns its own
   language). (3) The attract screen advertises the threat the way it
   advertises the ferry: `attractSmart` spawns a real smart bomb on a scripted
   540-tick grid offset 270 (never dice; never on the ferry's 360 grid) with
   the line `SMART BOMBS EVADE BLASTS`. All three are render-side or add-only
   state: no `gs.rand` reads anywhere in the new paths (graded by a dice spy),
   so waves 1..6 stay byte-identical and the noSmart isolation is untouched.
- **TWO-PLAYER ALTERNATING (#3630 slice 2) — the manual's own hot-seat.** Atari
  1981 manual §6, games 18–34: players take the board one wave at a time and
  both scores display. Rules as built: `2` at attract or game-over opens the hot-
  seat (`1` returns solo; the mode persists across restarts — Defender #3533
  convention; phones get a labelled tap button, never a second pad). P1 defends
  the odd waves, P2 the even; **cities and silos are shared**, so a burn on your
  wave costs your partner too — the strategy core of alternating play. The wave
  bonus pays whoever played the wave (`addScore` routes every credit — warhead 25,
  ferry 125, bonus — to the live seat); `gs.score` stays player 1's ledger and
  `gs.score2` only moves in 2P, so **every solo proof replays byte-identical**
  (§2player pins the dice-parity trace over 5000 ticks). Seat 2 is the CPU by
  default (AGENTS.md multiplayer law) driven by the certified `gunnerStep` — 8
  seeds hold the shared board with zero cities lost through a P2 wave. Two humans
  is the desktop keyboard option: WASD aims, F fires, and any P2 key joins
  mid-run ("PLAYER 2 JOINED" — the CPU yields its seat). Off-duty, P1's mouse/
  Space are asleep (the guard never spends the other seat's ammo); WATCH is
  solo-only — in hot-seat the gunner owns seat 2 outright. THE END names the
  winner over both books (equal books: A DRAW). Hand-offs ride real wave clears
  with a jingle — climbing for P2, descending for P1 — and the incoming
  defender is named on the WAVE COMPLETE card.
- **THREE-BUTTON LAW FOR THE PLAYER (#3695) — gap 1.** Wikipedia §Gameplay
   (verbatim): the player moves the crosshair by trackball "and pressing one of
   three buttons to launch a counter-missile from the appropriate battery" — the
   BUTTON names the launcher; only where you aim was ever the click law's
   business. The sim served the watch this way since #3630 (`cmd.silo`);
   `fireBattery(gs, idx, x, y)` is the same door, human side. Desktop: `1`/`2`/`3`
   during play fire the LEFT/CENTER/RIGHT battery at the live crosshair from any
   sector — key `2` is the expert's call, the fast battery reachable everywhere
   (manual §6: only its missiles outrun a smart bomb). Phones: the pad's B wears
   **FAST** (registry `pad`, dispatches `KeyB`, which the shell maps to the
   center battery; attract `2` keeps meaning "two player"). The mouse keeps the
   nearest-battery click law untouched, Space keeps crosshair fire — every
   existing solo/hot-seat proof replays byte-identical. Duds stay duds: naming a
   dead or empty battery spends nothing (never reroutes). Hot-seat: the battery
   keys belong to the seat on duty — same guard as Space; seat 2 got its own
   triangle in #3760 (Z/X/C, see the note above). The HUD teaches it: each
   battery wears its key number; the center glows FAST while smart bombs are live.
- **Restart was missing entirely before the batch-15 port** — the GAME OVER
  screen was dead. `startRun()` now rebuilds cities, silos, ammo, score, wave
  and spawn state from any key, click, or canvas tap (phones included).
  Aim-with-mouse no longer silently leaves attract: a click starts the run.
- **WATCH (#1637 b29) — the proven route.** `gunnerStep(gs)` is the driver
  the Y seat runs, reactive per tick (Rogue law): it takes the LOWEST live
  warhead, re-simulates it with the engine's own discrete stepping, and fires
  at the earliest future point an ABM can meet it — centered at
  `SAFE_Y = 485` or above, which is out of every structure's 40 px reach
  (altitude is life, the arcade lesson). Each warhead gets one promised shot
  (`coverUntil`); when a cover lapses while it still lives, the next tick
  re-solves. Nearest silo by |dx| — the engine's own click law. Proof:
  every seed in the sweep clears waves 1–5 with **6 cities AND 3 silos
  untouched**, spending ≈ 1 ABM per warhead (79.8 avg vs 80). Deeper, the
  math gets honest: wave 11 spawns 32 warheads against 30 shells per wave —
  the sweep observes a deepest wave of 12, and no driver ever promised more.
  Seat: Y or the pill; ANY key, click, mouse move or board tap hands the
  crosshair back mid-barrage; watch never lingers into GAME OVER or a new raid.

- **DEEP-WAVE DOCTRINE (#3711) — the knot, the magazine, and the ceiling.**
  From wave ~9 the raid fields more warheads than the magazine refills (28–32+
  vs 30) — a measured deficit (`clusterMode`, the mirror of #3638's reserve
  rule; the gate is silent at waves 1..7, so every shallower proof replays
  untouched). Two expert habits engage under deficit only:
  - **The knot.** One explosion downs everything inside it, so when the
    envelope provably catches more than the primary at one point — crossing
    lines, or a sibling arriving while the ring is big — the gunner waits
    (a held warhead re-solves each tick until the shot becomes possible:
    arrival inside the ring's life, `j − k < BLAST_LIFE`) and spends ONE
    shell there, promising the ring to every co-kill the envelope proves
    WITH CUSHION (the ring must beat travel by 2 px — a grazing claim is
    one-tick noise between prediction and sim; duds are forbidden; the
    lapse-retry stays the net).
    §cluster proves it in a crafted crossing: held, one shell, two kills.
    Measured honest: knots are RARE at reachable waves — spawn spacing keeps
    siblings 50–150 px apart at any shared altitude, and the geometry closes
    to a knot only near wave 18, past the ceiling. The mechanic pays where the
    geometry exists and costs nothing where it doesn't (36-raid A/B: zero raids
    lost, cities +3, shells never spent faster).
  - **Silo-first.** Under deficit the silo streams are answered before the
    city streams: a dead silo forfeits the shells still loaded in it (~10)
    exactly when the wave outgrows the magazine — a defended silo IS ammo
    (wave 9 cities avg 3.00 → 3.33, deepest-wave stalls 6 → 5, 12 seeds).
  Tested and REJECTED, recorded so nobody re-buys it: "sacrifice one city —
  let its stream through and defend the rest" measured WORSE at waves 8–12
  (dead structures retarget the spawn dice, so nothing absorbs the leaks), and
  a ferry-chain reserve (price future ferries at kill-plus-early-launches) is
  empty: the shells a ferry-kill saves are the shells the debt already counts,
  symmetric, blocked at exactly the waves it would need. The deep ceiling is
  the port's own spawn law, not the driver's style: volume is volume, and the
  sweep bar stays PROVEN_WAVES = 5 because nothing deeper clears untouched.
  - **Phone-legible HUD (#9540 item 8).** The board is 800x600 and the shell
    letterboxes it to fit; on a 390 px phone that is ~0.46x, which drops the
    solo SCORE/WAVE rows (24 px board) to ~10 px CSS and the battery key wear
    (10 px board) to ~4 px CSS — under the legibility floor. `draw()` now
    computes one `hudScale` factor (1 when the board draws at >= 0.8x native,
    else up to 2.2x) and the HUD fonts ride it — solo rows, hot-seat corners,
    WAVE row, key wear — with boosted baselines so the ascent never clips the
    top edge and the hot-seat WAVE row drops below the corner band. Paint-only
    (the #7318 magazine law): the sim never sees these pixels, missilecmdcheck
    is untouched by it, and a desktop box renders bit-identical (hudScale = 1).
  - **Scoring multiplier (#12470).** Wikipedia §Gameplay: "The scoring
    multiplier begins at 1x and advances by 1x after every second level, to a
    maximum of 6x; this multiplier affects both target and bonus values."
    `waveMultiplier(wave)` = min(6, 1 + floor((wave-1)/2)) rides all three
    payment sites — the 25 warhead tax (every warhead, smart bombs included),
    the 125 ferry, and the wave-clear bonus at the CLEARED wave's multiplier
    (the wave just defended, not the next: a wave-2 clear pays 1x even though
    wave 3 pays 2x). The 10k bonus-city threshold does not move — the
    multiplier only fills the bank at the cabinet's pacing (#3753's law
    untouched, its bank pins replay as before). Waves 1..2 run at 1x, so
    their byte pins replay pre-multiplier-identical behind a dedicated
    PINNED_1X guard; waves 3..5 moved with the rule and the waves 1..5
    ledger was re-baselined in the same PR — the gap's "wide pin ripple by
    construction", paid in full, never hidden.

## Verify
```
npm run missilecmdcheck             # 227 checks: raid replay, sweep 24 seeds waves 1-5 clean,
                                  #   scoring multiplier (#12470: the 1x→6x table, staged
                                  #   kills at waves 1/3/6, cleared-wave bonus pins, the
                                  #   waves 1..2 legs byte-identical to the pre-multiplier
                                  #   sim), doctrine pins (safe altitude, urgency, cover), saucers
                                  #   (byte-exact gate, entry/launch/kill/hold), deep doctrine
                                  #   A/B waves 6-10, #3711 deep-wave cluster (deficit gate
                                  #   waves 1-7 negative / 9-12 positive, knot unit: hold +
                                  #   one shell two kills, silo-first unit, 36-raid A/B
                                  #   waves 9-11: no raid lost, cities >=, shells >=), juice,
                                  #   attract ad, smart bombs (speed
                                  #   split, gate, evade, blind-spot kill, center-only kill,
                                  #   wave hold, watch center doctrine), three-button law
                                  #   (#3695: fireBattery names its battery from any sector,
                                  #   per-battery speed, duds, click-law regression),
                                  #   bonus city (#3753: bank arithmetic, hot-seat combined
                                  #   books, full-board banking, arcade bonus order exact,
                                  #   one draw per break, dedicated-dice roll-for-roll spy),
                                  #   2P alternating (flip seq, bonus attribution, shared
                                  #   board, per-seat credits, dice-parity trace, CPU-seat
                                  #   defense), p2 batteries (#3760: named law rides P2's
                                  #   wave, own magazines, kill pays score2, seat-agnostic sim), wiring
                                  #   (#9540: lastBonus exact to the point, ledger delta = the
                                  #   printed bonus, card/wave/over/dud-click wiring pinned)
npm run missilecmdcheck -- --mutant # 57 mutants, all must die
npm run mcbatterydrive            # live browser three-button drive (13 checks): FAST pad
                                  #   declared, KeyB spends ONLY the center magazine, keys
                                  #   1/2/3 launch their battery from a foreign sector and
                                  #   spend their own, mouse keeps the nearest law, key 2
                                  #   flies 28 at the gate, hot-seat duty guard, zero errors
npm run mc2pdrive                 # live browser hot-seat drive (needs the dev server): real 2
                                  #   key opens the mode, real keys fire P1's wave only, turn
                                  #   flips after wave 1, the CPU defends P2's wave, real WASD
                                  #   + F join, dual-score HUD pixels, winner card, zero errors
npm run mcp2battdrive             # live browser seat-2 battery drive (#3760, needs the dev
                                  #   server, 16 checks): real Z joins + paints the teaching
                                  #   line, Z/X/C sleep off-duty, on P2's wave they launch
                                  #   40/400/760 spending their own magazines, P1 keys asleep,
                                  #   one seed replays the button law byte-equal, zero errors
npm run mcbonusdrive              # live browser bonus-city drive (#3753, needs the dev server):
                                  #   unbanked break never redraws, a banked 10k refills at the
                                  #   break with the cyan rise-in pixels, full board banks the
                                  #   credit without drawing over the living, zero errors
npm run mcsaucerdrive             # live browser ferry drive (11 checks): gate negative, probe↔pixels,
                                  #   attract ad, orange cruise-trail pixels, real mouse+Space 125
                                  #   kill with kill-juice sighting (needs the dev server)
npm run mcsmartdrive              # live browser smart-bomb drive: gate negative, speed split
                                  #   through the probe, probe↔core pixels, real mouse blind
                                  #   kill for 25, watch holds the wave (needs the dev server)
npm run mcnamesdrive              # live browser THE END ceremony drive: real over edge opens
                                  #   the ask, wheel keys + wrap, SPACE signs + persists, any
                                  #   key hands back, the count commits AAA on its own (needs
                                  #   the dev server)
npm run watchcheck -- --only missilecommand  # live browser pilot (needs the dev server)
npm run feedbackcheck             # pin law + rollout floor (48)
npm run attractcheck              # attract screen rule 6
```

## Honest gaps
- **CLOSED (#9415, same session)** The phone fire path spent double and lost the aim.
  Measured on trusted CDP touch: every FIRE tap fired TWO interceptors — the
  pad's Space keydown at the stick-aimed crosshair, then the browser's compat
  mouse events (a face-button tap synthesizes mousemove+mousedown ~5 ms after
  touchend) fired a second shot at the crosshair the mousemove had just
  teleported off-board (y≈1116 on a 600-tall board), so every later shot flew
  void; tap-to-start (click OR tap) spent a missile through the run it had
  just opened. One phone segment burned 21 of 30 missiles for score 0, zero
  kills. Fixed shell-side (the pad component is untouched): a one-second
  touch-then-mouse shield (#9337 law) on the window mouse handlers, a
  start-gesture law (a start opens the raid and never fires), the crosshair
  clamped onto the board, the client→game mapping inverted from the real draw
  transform (the old full-rect mapping put the crosshair up to 20 px off the
  pointer), and a deliberate touch tap-to-aim-and-fire on the board's right
  half (the left half is the stick zone). Proven by scripts/mctouchdrive.mjs
  (14/14, prove-red documented in its header).
- **CLOSED (#9540)** The WAVE COMPLETE card said BONUS POINTS and showed no
  number, and the card was silent. The sim now records the exact bonus it
  pays (`gs.lastBonus` = 100/city + 50/silo-ammo, traced by
  missilecmdcheck) and the card prints it; the 'wave' event chimes a soft
  triangle rise, and 'over' ends the raid on a long descending saw — THE END
  speaks (ART.md bar 4: a sound on every action).
- **CLOSED (#9540, PR #9643)** Losing a city or a silo sounded exactly like a
  routine intercept — both rode the generic 'boom'. The sim now pushes its own
  `cityloss` / `siloloss` events and the shell gives each a eulogy of its own
  (a long fire bed under a low two-step square lament for a city; a tight
  crack and a dry G2 fall for a battery), so a loss can never be mistaken for
  an intercept; missilecmdcheck pins both events and both voices.
- **CLOSED (#9540, PR #9572)** A held Space machine-gunned the magazine —
  13 interceptors in a 0.55 s hold (OS-shaped auto-repeat keydowns). The
  fire button is edge-latched (`e.repeat` guard atop handleKeyDown, the house
  law); proven by mctouchdrive leg 10 (1 genuine press + 12 repeats → exactly
  one interceptor).
- **CLOSED (#9540)** Pressing a dead or empty battery was silent — a dud was
  indistinguishable from a missed keypress. Both seats' named-battery keys
  now answer a false `fireBattery` with a dry low click while the raid is
  live (the wave break's false answers stay silent).
- **CLOSED (#9540, PR #9643)** No personal best anywhere — a score-attack run
  that remembered nothing. The raid's best book (hot-seat: the higher of the
  two) is banked to `localStorage['missilecommand.best']` at game over and the
  end card wears BEST / NEW BEST; missilecmdcheck pins the ledger and the save.
- **BLOCKED** The two-player game (shipped, #3630 slice 2) does not expose the
  arcade's game-number table (games 18–34 selected waves-per-game, starting wave
  and smart-bomb on/off with the dial). The structure is sourced (manual §6,
  quoted in Engine notes), but the per-number parameter values live only in the
  original's service/dial chart — not in this repo, and Wikipedia §Gameplay
  carries no variation table. FORGE.md's network boundary + the fidelity law
  ("the rules ARE the spec") forbid inventing arcade numbers, so this stays
  honest prose that declines: our hot-seat runs the default raid curve — one
  wave per seat, arrivals gated by wave as in solo. (#3695 §why-weakest has
  the full disposition.)
- **CLOSED by #3699** The arcade's per-base three buttons are exposed to the
  player — keys 1/2/3 name LEFT/CENTER/RIGHT and the phone pad wears FAST
  (`KeyB` → center battery), all firing at the crosshair from any sector; see
  Engine notes #3695. Human clicks keep the nearest-battery law; per-battery
  field-of-fire arcs (below) would replace both.
- **CLOSED by #3753** Cities revive only between games (original revives every
  10k points) — the bonus-city law is shipped: every 10,000 points banked by
  the run's books redraws one destroyed city at the next wave break, after the
  bonus, on its own dice stream. See Engine notes #3753.
- **BLOCKED** The gunner is proven clean to wave 5 (the sweep's bar) and the
  deep waves stay volume losses — #3711 measured the ceiling from three
  directions (knots, sacrifice, ferry-chain; see Engine notes) and it is the
  port's own spawn law, not the driver's style: 28–32+ warheads vs 30 shells
  from wave ~9, and the knot geometry that could beat it only closes near wave
  18, past the fall. The slack that DOES exist is banked (knot + silo-first,
  12-seed A/B green). Blocked, not open: the only remaining claim is that a
  human with a trackball may outplay the watch deep — a harness cannot certify
  what it cannot drive, and there is no code this gate can grade for it.
- **CLOSED by #3760** In hot-seat the battery keys (#3695) belonged to seat 1,
  same guard as Space; a human P2 fired only the nearest battery on F. Seat 2
  now names its batteries: Z/X/C = LEFT/CENTER/RIGHT on P2's wave (same join-
  on-press, same duty swallow, same dud gates), the batteries wear the seat's
  triangle, and the join card teaches it — the arcade's three-button law
  (Wikipedia §Gameplay, "one of three buttons … from the appropriate battery")
  now reaches both seats. See Engine notes #3760.
- **BLOCKED** Outer batteries fire by nearest-silo |dx| like the human click
  law — the arcade may per the original restrict each battery to a field-of-
  fire arc, but no source inside this repo and no source reachable under
  FORGE.md's network boundary states the sectors (Wikipedia §Gameplay, checked
  #3760, documents only the three-button law), and the fidelity law forbids
  inventing arcade angles (the game-number-table BLOCKED precedent above). If
  a sourced chart ever lands on the shelf, model the arcs and retire this line.
- ~~**OPEN (scout round 2, #12449)** The base hail never splits. Wikipedia
  §Gameplay — the source this README already cites for the smart bombs —
  describes the opening barrage: "an endless hail of ballistic missiles,
  some of which split like multiple independently targetable reentry
  vehicles", and splitting is NOT among the "new weapons … introduced in
  later levels" (smart bombs, ferries): it rides the hail from wave 1. The
  repo's own research agrees — MissileBattle's planner (#2379) grades the
  arcade answering "mothers BEFORE the split". Here every warhead is one
  body to its grave: the saturation signature of the cabinet (a trail that
  forks mid-air into siblings heading for different towns, forcing the
  player to re-solve under fire) is missing. HONEST SCOPE, so the next lane
  inherits it cleanly: an ungated splitter is faithful but multi-session —
  it moves the waves 1..5 traces the check pins against pre-saucer
  constants, the WATCH gunner needs split-ETA urgency ported from #2379
  (a sibling is a new body its cover law re-solves a tick late), and the
  24-seed sweep must re-prove cities-standing with splitters in the sky.
  A wave-gated splitter would invent an arcade parameter the BLOCKED
  game-number-table precedent forbids. One slice, not one bullet.~~
  CLOSED — built across two slices (#12464 gap 1). Slice 1 (PR #12508,
  merged `9f38d3d`): the ungated MIRV law — mothers roll off their OWN
  `gs.splitRand` stream (the unarmed seam never reads it, so every legacy
  trace and the unarmed sweep replay byte-identical), and an armed mother
  forks at SPLIT_Y=250 into a sibling headed for a DIFFERENT live town at
  her speed, the trail starting at the fork point; no chain-splitting, no
  wave gate (the BLOCKED precedent). Slice 2 (this ship): the #2379
  split-ETA urgency port — the gunner's clock is the sooner of ground-ETA
  and split-ETA while an unarmed mother is above the fork line (an unarmed
  sky holds no mothers, so the lowest-first order is untouched and the
  byte pins hold); the 24-seed sweep re-proven ARMED (every seed clears
  waves 1..5 with 6 cities AND 3 silos — 553 mothers answered before the
  split, 0 forks under the expert gunner); and the fork's juice — an
  expanding white flash at the fork point plus a dry double-crack voice,
  both original and render-only. `missilecmdcheck` 255 → 262.
- ~~**OPEN (scout round 2, #12449)** Landscape phones crop the stage: at
  844x390 the canvas measures t:-28 b:422 — 60 px of the 4:3 board outside
  the viewport. The player loses the top of the SCORE row to the screen
  edge, and the shell's JALFERN.COM mark and the MISSILE COMMAND title
  print over each other on the sky where the chrome band should sit. The
  portrait read (390x844) is clean — chrome band above the board, HUD
  whole — so this is the landscape band-fit, the #12007 GravelYard family
  (the stage scales to width with no height cap inside the band the chrome
  leaves), measured here with rects on a trusted CDP page.~~ CLOSED by this
  ship, BUILT the same session it was filed (#12464 gap 1): the stage width
  moves into a scoped `.mc-stage` class — under a 540px-tall landscape shell
  the chrome reserve drops to the measured band (~10rem: the footer band on
  top, y 6..52, and the pad bar a 98px band off the viewport floor at both
  844x390 and 667x375) and the shell padding seats the board in the free
  band between them. 307x230 at 844x390, 287x215 at 667x375 — fully inside
  the shell and clear of both chrome bands; desktop and portrait unchanged
  (the cap never binds there). `mctouchdrive` pins both landscape sizes.
  The #12007 GravelYard / #12483 IronKeep band-fit family.
- **SHIPPED (#12449, scout round 2)** A banked bonus city never saved the
  raid. The arcade's game-over law is conditional — Wikipedia §Gameplay:
  "The game inevitably ends once all six cities are destroyed and the
  player neither has any in reserve nor earns one during the current
  level" — and the bonus cities "can be kept in reserve and are
  automatically deployed as needed". Here the sixth city's fall ended the
  run even with a credit banked at 10k: THE END fired with the reserve
  still unread, and the credit only ever redrew at a wave break. Now the
  total-loss check spends one reserve at the hole first (the #3753 picker
  on its dedicated dice stream, the cyan rise-in tell, CITY RESTORED): the
  town rises over 40 ticks and is not yet a target, the wave goes on, and
  THE END waits for a board with no credit left. Below 10k earned the
  credit never exists, so every waves 1..5 proof replays byte-identical.
- **SHIPPED (#12470)** The scoring multiplier is missing. Wikipedia
  §Gameplay: "The scoring multiplier begins at 1x and advances by 1x after
  every second level, to a maximum of 6x; this multiplier affects both target
  and bonus values." Every kill used to pay its flat table value forever: a
  deep raid earned a fraction of the cabinet's score curve and the bonus
  cities arrived later than the original's pacing. Now `waveMultiplier(wave)`
  = min(6, 1 + floor((wave-1)/2)) rides every payment site — the 25 warhead
  tax, the 125 ferry, and the wave-clear bonus at the CLEARED wave's
  multiplier — while the 10k bonus-city threshold stands, so the bank fills
  at the cabinet's pacing and the score-attack economy finally has the
  multiplier behind it. Waves 1..2 run at 1x and replay byte-identical (the
  PINNED_1X guard records their pre-change hashes); waves 3..5 moved with
  the rule and the waves 1..5 ledger was re-baselined in the same PR — the
  "wide pin ripple by construction" this bullet scoped, paid in full.
  missilecmdcheck grew the multiplier table, staged kills at waves 1/3/6,
  cleared-wave bonus pins and two new mutants (flat multiplier; the bonus
  riding the next wave's multiplier).
- **CLOSED (#12480)** THE END had no initials ceremony and no high-score
  table to earn — the arcade's conclusion was skipped entirely. The run's
  best was a private localStorage line (BEST on the card, #9540 item 6)
  with no table and no initials step. Now the raid ends in a ceremony: a
  run that makes the cabinet's table (eight rows, `missilecommand.board`,
  its own key beside the personal best — equality makes the list, an empty
  table asks every run) is prompted ENTER YOUR INITIALS on the over card —
  three slots, ←/→ move the slot, ↑/↓ cycle the letter (A↔Z wraps), a–z
  type it, SPACE signs; the pad's arrows and A drive the same wheel. A
  nine-world-second count commits the era default AAA if the player walks
  away (the finite-count law, Contra's NAME YOUR RANK #3066 pattern — its
  lineage, never its art). The signature lands in the table (ties keep the
  name that stood there first), the signed HIGH SCORES board reads for four
  world seconds with the signer's row blinking, then any key hands back to
  the card. All of it lives shell-side: pure helpers in sim.js consume zero
  gs.r and take no clock, the count rides the world clock in `update()`
  (never setTimeout), and the sim's byte pins replay untouched. Pinned by
  missilecmdcheck's #12480 section (22 checks: constants, the letter law,
  the wheel's wrap, the ask law, purity of the signing, the tie rule, the
  rank read, five shell-wiring pins) plus two new mutants (equality no
  longer makes the list; the wheel stops wrapping downward).
- **CLOSED (#9664)** The over card never says what the raid scored — a
  score-attack game whose death ceremony hides the score. Solo THE END
  carried only the record (BEST / blinking NEW BEST, #9540 item 6) and the
  rematch hint; the run's own number lived only in the 24 px top HUD row,
  which the death's own bursts can cover (scout 2026-12-21, end-card shot
  caught mid-burst). Hot-seat already printed both books on its card
  (#3630 slice 2) — solo was the seat that went quiet. House law runs the
  other way: the over card carries run + record + NEW tag (SkyhookSalvage's
  `SCORE · TOP · NEW HIGH SCORE`, the #9454 family). The solo card now wears
  `SCORE: <n>` in white under THE END, and the BEST/NEW BEST line and the
  rematch hint step down to make room; 2P is untouched (its card already
  shows both books). Pinned in missilecmdcheck — three source pins: the
  score line, the BEST step-down, the hint step-down.
