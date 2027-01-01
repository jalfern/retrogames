# GARDEN GUARD

An original lane-defense game in the lineage of a certain 2009 lawn classic
(PC, PopCap) — but its own IP: an autumn orchard raided by goblin **GRUNCH**,
currency is **acorns**, defenders are critters, every sprite is drawn in code.

## Look (Rule 1 look page, #12488)

- **What the player should remember seeing:** a low autumn sun raking cut-sod
  checkerboard at dusk — warm on the sun corner, cool shadow on the far corner —
  with every defender throwing a long shadow toward the cottage.
- **Technique:** vector shapes at screen resolution, all generated in code; no
  pixel grid.
- **Palette and light:** warm dusk (`#ffd9a0` → `#ef8f52` sky, low sun upper
  right) over orchard greens (`#5b8a2e` / `#77a844`). One light source; every
  surface rakes with it, including the card portraits.
- **The one thing that gets real care:** the dusk light story — sky gradient,
  sun-corner pool, treeline shoulders and the defenders' long shadows all agree
  on one sun. #12488 raised the wash alphas, the pool, the shoulders and the
  shadows to where the hour registers at play scale; below threshold they read
  as noon.
- **Must not look like:** GALAGA (neon night over a void) and BOULDER DASH
  (flat daylight brick). Differs: a warm dusk hour over living sod.
- **Ours:** the autumn orchard, acorn currency, GRUNCH and the critter
  defenders are this game's own; the named 2009 classic is the feel bar only.

## Files
- `sim.js` — the pure, deterministic simulation (no DOM): grid, acorn economy,
  card cooldowns, defenders/enemies/projectiles, scarecrow-mowers, the wave
  machine, level progression + unlocks, the level-clear acorn shower (#2336
  `SHOWER`: seven fast-falling drops that all bank inside the ceremony window),
  the big-wave lead-in (`WARN_LEAD = 3` — every big wave pushes a `warn` event
  three seconds before its first spawn, and `bigWaveWarn(g)` reads the dread
  window; the rule consumes no roll and touches no hashed field, #4052),
  the autopilot `bot`, and `stateHash`.
  Every random comes from one seed (`roll`/LCG); `Math.random()` is never used
  here, so the harness and the attract demo replay byte-identically.
  `seedSpectacle` stages the attract's chili-nuke / mower-sweep moments from
  ordinary sim state (#2336 gap 2).
- `art.js` — procedural look: gradient dusk sky, cottage + scarecrow-mowers
  (a real scarecrow per lane: gold glow while armed, grey and head-tilted once
  spent — #1832), checkerboard lawn with grain, the wooden card tray + acorn
  purse (inset right of the site's top-left chrome — #1832; the purse acorn is
  a nut, not a pot — domed scale cap, stem nub, fiber-grained body, #8048
  gap 4), **framed portrait
  plates on the cards** (#2328: each defender posed at card scale on a soil
  mound under its own dusk hue — treeline, low sun, drifting cloud — inside a
  beveled, riveted frame that gilds when selected; breathing on the sim clock,
  deterministic), **the same poses at field scale on the lawn** (#2336 gap 3 —
  `drawPlant` draws `drawCardPose` at 1.5x, foot on the mound, no more icon
  stamps), per-defender and per-goblin sprites (walk/eat/slow animation),
  projectiles, particles hooks, cursor (the ghost defender only shows once the
  keyboard cursor is used — #1832), HUD (level + wave bar + five scarecrow pips,
  in the 28px strip BELOW the lawn so nothing paints over row 5 — #1832), and
   the **level-clear ceremony** (#2336: gold wash + sparkle rain + the new
   defender's portrait plate presented big and centre-lawn on a ribbon board).
- `index.jsx` — the arcade shell: one fixed-timestep loop, attract (driven by the
  sim's own `bot`), keyboard / pointer / VirtualControls all funneled through the
  same `drivePad` → sim actions, juice (particles + shake), PauseOverlay,
  `window.__gardenTest` DEV hooks and the `window.__game` contract.
- `sound.js` — the pure sound spine (#2336): the bed name and the win/lose sting
  mapping as data + a recorder-friendly `endCue`, so gardencheck §6 can prove
  both endings from real runs without a browser. The shell does the scheduling.

## Controls
- **Tap a card (or 1–6)** then **tap a tile** to plant. On the pad: arrows move
  the planter, ✿/SPACE plants or digs, ↻/B cycles the hand.
- Tap a falling acorn to bank it early, or let it settle and bank itself.
- **T / E** toggles the trowel — tap a plant to dig it back up.
- Each lane has a scarecrow-mower that fires once, then that gate holds or falls.

## Defenders (unlock order)
Daisy (economy) · Squirrel (shooter) · **L2** Hedgerow (wall) · **L3** Chili Bomb
(splash) · **L4** Frostcap (slow) · **L5** Pumpkin Catapult (lob).
Enemies: Grunt · Sprinter · Pup (swarm) · Brute · **Warlord** (final-wave boss —
it *smashes* defenders and hurls an **Imp** once hurt past half health) · Imp
(its thrown rider; see the #4045 pass below).
Five levels; clearing one rains an acorn shower, dances a new-defender card on
the lawn (#2336), wipes, hands a sunlight cache, and unlocks the next defender;
the last ends with the Warlord.

## Verify
```bash
npm run gardencheck                 # pure Node: boot + core rules + winnable on 5 seeds
                                    # + the #1832 newcomer gates (refuse events, art contract)
                                    # + the #2328 card-portrait contract (8 gates)
                                    # + the #2336 sound spine (17 gates: bed pattern,
                                    #   win/lose sting mapping, recorder-driven real runs)
                                    # + the #2336 clear ceremony (12 gates: the acorn
                                    #   shower pays out inside the ~3s window, the look
                                    #   on the mock canvas, determinism, shell wiring)
                                    # + the #2336 goblin posture (9 gates: per-type
                                    #   silhouette proportions, ear poke, the streaming
                                    #   scarf, gait liveness, determinism)
                                    # + the #2336 attract spectacle (10 gates: the seeded
                                    #   chili nuke booms and wipes a cluster, the seeded
                                    #   walker trips a live mower sweep, cadence, silence,
                                    #   determinism, shell wiring incl. the live mower prog)
                                    # + the #2336 field poses (5 gates: every field plant
                                    #   paints >= 1.5x the icon's drawing ops, six distinct
                                    #   signatures, the catapult band draws back, determinism)
                                    # + the #4045 Warlord & Imp (13 gates: one-thud smash vs
                                    #   the Grunt's nibble, the once-only half-health throw
                                    #   deep past the front, flight immunity + mortal landing,
                                    #   the runt's sixth silhouette + widest ear
                                    #   flare, determinism, shell + art wiring)
npm run dev                        # then, another shell:
CONTRACT_ONLY=garden-guard npm run contractcheck   # window.__game contract, determinism
```
`gardencheck` proves it can fail: set `PLANTS.chili.radius` to `0` in `sim.js`
and the "Chili Bomb splashes a cluster" gate goes red (then restore). The #1832
art contract gates the same way: the HUD/tray/scarecrow/ghost assertions run
against a recording mock-canvas, so reverting any of the newcomer layout fixes
turns them red without a browser. The #2328 portrait contract is proved the
same way — rewiring the tray back to an icon stamp turns 6 of its 8 gates red
(layered fills, soil mound, rivets, double frame, gild, liveness).

## Newcomer pass (#1832)
A first-time player pass found: refused plants were silent (now a toast + buzz +
card shake — the sim emits `refuse` events from its single canonical plant path,
and the autopilot's pre-checks keep the attract demo silent), the planter's
ghost defender read as a broken plant (now hidden until the keyboard cursor is
used), site chrome sat on the playfield (the HUD moved into the strip below the
lawn, the tray inset right of the corner chrome, the attract WATCH button into
the flow so it can't cover the subtitle), the scarecrow-mowers read as porch
lamps (now real scarecrows, grey when spent, with five pips in the HUD), and
there was no in-play how-to (a first-wave hint line until the first plant).

## Honest gaps
- **DISCLAIMER** — **No puzzle-slack solver.** This is a real-time strategy title, not a
  deterministic puzzle with a perfect solver, so FORGE's slack rule (re-solve
  every level with one fewer supply) does not apply — there is no closed-form
  solution to shrink. Winnability is instead proven by the depth-first autopilot
  clearing all five levels on five seeds. (#2488: a solver disclaimer, not work.)
- **DISCLAIMER** — Sun drops auto-bank shortly after landing (tap to bank sooner).
  This is the mobile-friendly choice, and keeps the bot/harness able to drive
  the economy. (#2488: a documented design decision, not work.)
- Card art in the tray reuses the small defender icons; portrait frames are
  deliberately simple. **CLOSED by #2328** — cards are now posed portraits on
  soil under dusk skies, in beveled riveted frames (see `art.js`
  `drawCardPortrait`); the tray cards no longer call `drawPlantIcon`.
- **The tutorial opened as a race, not a lesson.** **CLOSED by #13216** — round-2
  scout: with a 5s first wave and 4-7s stacking, the house bot's own L1 lawn
  spent 2-4 of the five scarecrows inside the first minute (4 by 62.8s on one
  seed), while the 2009 lineage opens with a slow walk-in and keeps the
  lawnmower as a late safety net. L1 now opens with a 22s lead-in and 8-12s
  inter-wave gaps (`L1_OPENING_LEAD`, `L1_WAVE_GAP` — still one roll per gap,
  the hashed stream untouched); later levels keep the sprint. Measured over ten
  seeds: first raid creeps in at 22.0s, no scarecrow spent inside a 40s race
  window, at most one by 60s. gardencheck §14 pins the lesson and was proved
  red by reverting the lead-in.

## Sound pass (#2336)
The polish report claimed `AudioController` was "never imported" — that part was
stale: per-action SFX landed with #1839. What the lawn genuinely lacked was a
**bed** and **end stings**. Now:
- `MUSIC.garden` — an original autumn-folk bed (G-major chord-tone skip over a
  boom-chick bass, composed for this build) starts with the lawn and stops at
  the finish and on unmount, so no other tab inherits it.
- Win → the fleet's `playFanfare`; lose → a four-note minor fall (330→165 Hz),
  lower and sadder than the breach sweep so defeat reads differently from a
  lost lane. The mapping lives in `sound.js` as data so gardencheck §6 drives a
  REAL won run and a REAL breached run through a recorder and counts the cues.
  Failure-proved: emptying the win mapping reddens two gates.

## Clear ceremony (#2336 gap 4)
A cleared level used to unlock quietly. Now the ~3.2s between `clear` and the
next raid is the dance moment: an acorn shower rains the lawn (7 fast drops,
each banking inside the window — `SHOWER` in `sim.js`), gold wash + sparkle rain
over the board, and the newly unlocked defender's portrait plate presented big
and centre-lawn on a gilded ribbon (`drawClearCeremony` in `art.js`, reusing
the #2328 plate so the presentation and the tray card are the same object).
The attract demo shows the ceremony when its autopilot clears a level.
Failure-proved: short-circuiting `drawClearCeremony` and dropping the `shower`
event reddens 4 of the 12 gates (shower fires, glitter, big card, final wash).

## Goblin posture (#2336 gap 5)
The five raiders used to be one round blob at five sizes. `art.js` now carries
a `POSE` table (#4045 added the sixth — **Imp**, a low, wide, huge-eared
scurrier among them) — per-type body proportions, head-set, leg stride/gait rate and ear
size, with the face (eyes/teeth/ears) hanging off the head-set so the pose
carries it: the **Grunt** stands upright (ry>rx), the **Sprinter** runs low and
long with a deep forward pitch and a red scarf streaming behind it, the **Pup**
is a round ball on stubby legs with huge upright ears and a fast skitter gait,
the **Brute** hunches broad under its helmet, and the **Warlord** towers on
straight legs with horns off its tall head. The old per-type gear (helmet, club,
horns, shield, tuft, belly, tails) rides the new head/body anchors.
Failure-proved: flattening the `POSE` table back to one blob reddens 6 of the 9
gardencheck §8 gates (silhouette aspect ratios, ear poke, scarf, uniqueness).

## Attract spectacle (#2336 gap 2)
ART.md bar 6 wants the attract to show the game off, but the win-seeking bot
plays safe — chili only in emergencies, and a lane never reaches its mower while
the defence holds — so the marquee used to show a quiet lawn (and `paintAttract`
even hardwired the mower progress to `0`, so a sweep could never paint). Now the
demo seeds its own signature moments every `SPECTACLE_EVERY` (7s), alternating:
a **chili nuke** (a lit bomb dropped onto a real goblin cluster — `seedSpectacle('bomb')`)
and a **mower sweep** (a sprinter released on the danger line of an armed,
undefended lane — `seedSpectacle('mow')`). Both use only ordinary sim state, so
every entity lives and dies by the normal rules and the whole thing stays
deterministic (all rolls are the sim's LCG). The blast leaves a white-core +
expanding ember flash that fades on a tick-decayed `k`. Failure-proved: reverting
`seedSpectacle` to `return -1` reddens 5 of the 10 gardencheck §9 gates and the
attract's live-mower-prog gate catches the old `drawMower(ctx, r, 0, …)`.

## Field poses (#2336 gap 3)
The lawn used to stamp the small (pre-#2328) `drawPlantIcon` on a mound, so
defenders read thin at field scale. `drawPlant` now draws the **#2328 portrait
pose** (`drawCardPose`) at `FIELD_SCALE = 1.5`, foot anchored on the soil mound —
the same posed critter the card carries, on the lawn. Per-kind dynamics ride the
pose: producers breathe, shooters recoil + flash, bombs swell with the fuse, and
the Pumpkin Catapult's band draws back on the sim clock. Presentation-only — the
sim never sees it. Failure-proved: stamping `drawPlantIcon` back into the
`drawPlant` pose helper reddens the ops-ratio, liveness and source gates.

## The giant's verbs — smash & Imp throw (#4045)
The lineage defines its lumbering boss by two mechanics the shelf was missing:
it never *nibbles* (the club ends defenders outright), and once hurt past half
health it hurls the little **Imp** off its back deep behind your line. Both are
now sim rules in `sim.js`, presentation in `art.js`:

- **Smash** — in `enemiesStep`, a Warlord reaching a plant destroys it the same
  tick (`eatP.hp = 0`, `smash` event with tile x,y,r) and plants its feet for a
  0.7 s swing recovery (`e.swT`). A 340hp Hedgerow — ~15 s of Grunt nibbling —
  is one thud. The mechanic is the giant's alone: every other raider still eats
  with `dps` (gate-proved), so walls keep their meaning against the small fry.
- **Throw** — `damage()` is the only choke point: the first time a Warlord drops
  to ≤ half its bulk (and stays alive) `throwImp()` pushes the Imp on an arc —
  2.2–3.4 columns deep, same lane, `landX` clamped out of the house. Once per
  giant (`e.threw`); a giant killed above half — or mid-kill — throws nothing.
- **Flight** — an airborne Imp (`fly > 0`) is its own branch in `enemiesStep`
  (it walks nothing, eats nothing, and never reaches the house); `damage`, the
  shooters' targeting test, `projStep` and the mower sweep all skip it, so the
  arc is true immunity and the line resumes the moment it lands. On the ground
  it is ordinary: hp 28, speed 46, nibbles daisies, scores 20.
- **Look** — `POSE.imp` (low, wide scuttle, the widest ear flare on the shelf —
  §8 now pins six silhouettes), a tumbler rotation + ground-shrinking shadow
  while airborne, the giant carries the runt on its back until it throws
  (`!e.threw`), and its club visibly slams on the smash frames.
- **Sound** — `smash` (deep thud + noise + splinters, screen dip), `throw`
  (rising whoosh), `land` (soft thud), and a high squeak for the runt's kill.
- **Determinism kept** — arc distance and both `roll`s ride the sim LCG; garden-
  check §11 replays a scripted boss fight and pins hash + landing tile. The
  autopilot still clears all five levels on five seeds — the Imp is depth, not
  a wall (hp 28; two acorns and it's mulch).

Failure-proved: widening the throw threshold (`e.maxHp * 0.5` -> `0.15`) reddens
three §11 gates; removing the smash branch reddens both smash gates; the
airborne gate dies if any of the four immunity checks drops. Restored, 122/122.

## The approaching horde — wave lead-in (#4052)
The lineage tells you before the last big wave hits; the shelf only shouted *as*
it landed (`bigwave` fired the tick the first goblin spawned). Now every big wave
warns three world-seconds ahead of its first spawn, as a real rule in the wave
machine:

- **Rule** — when the upcoming wave is big and `sec >= nextWaveAt − WARN_LEAD`,
  the wave sets `warned` and pushes `{ t: 'warn' }`; once per wave, never for
  minors, never during the clear ceremony. No roll is consumed and no hashed
  field is touched, so every autopilot trajectory, seed hash and win from before
  #4052 replays unchanged — only the event stream gains one event per level.
- **What it buys** — a bank, a wall, a held chili: three seconds of *choosing*
  instead of reacting. The dread window is readable state (`bigWaveWarn(g)`,
  also carried in the contract `state().warn`).
- **Look/sound** — on the warning: a low sawtooth rumble + distant noise, the
  ribbon "A HUGE WAVE IS COMING", the red pulse starting soft with the warning
  and hardening on arrival, and the HUD bar's big-wave marker grown from a tick
  into a pennant on a pole that flaps (`g.sec`-driven) through the lead. The
  attract marquee shows the pennant too; its loop stays silent.
- **Failure-proved** — dropping the `!warned` guard reddens 3 §12 gates
  (warn barks every frame); `WARN_LEAD -> 0.2` reddens the contract gate.

## The re-plant — retry the breached level (#11539)
A lost raid used to wipe everything: back to level 1, score zeroed, all
progress gone — while the 2009 PopCap lawn-defense lineage lets you replant
the level you lost. Now the breach is a checkpoint, not a grave:

- **Rule** — `replantRun(seed, level, score, levelRs)` rebuilds the breached
  level: fresh board, five mowers back, the level's acorn cache, score
  carried across. `startLevel` records the roll-stream position the raid was
  dealt from (`levelStartRs`, captured *before* `buildWaves` consumes it) and
  the replant restores it, so the waves, lanes and gaps come back **exactly**
  as dealt — the same raid, a fairer you.
- **How it reads** — on the loss screen: **R** (or the RE-PLANT LEVEL n touch
  button) replants; **Enter/N** runs it back as a brand-new raid; any other
  key returns to the marquee. The 800 ms input lock guards the over screen,
  and the marquee fallthrough spares the button (`data-over-action`), so a
  stray tap still reaches the attract screen.
- **Failure-proved** — dropping the `levelRs` restore in `replantRun` reddens
  the gardencheck "the raid re-deals EXACTLY" gate (§13, proved red then
  restored); the section pins the contract, determinism from
  (seed, level, score, levelRs), the level-1 re-deal and the shell wiring.

## Notes
- State is plain JSON (arrays of plain objects), so the contract's
  `snapshot`/`restore` round-trip cleanly (#381/#391): no functions in sim state.
- `visibility: 'private'` (#379) — awaiting Jon's promotion.
