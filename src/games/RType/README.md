# R-TYPE — engine notes (#2808)

Irem's 1987 pod-shooter, built stage by stage. S1 "Armament": the convoy run
and the Phase-1 bio-ship. S2 "the force": the S.E.E.D. pod — capture, plug,
ram, deploy/retrieve — and the LASER charge arm. S3 "bits and the dread": the
bit chain and its orbit shield, plus the stage's second heart — LEG 2 and the
Phase-2 twin-core fortress. S4 "the second pilot": co-op, per R-Type II (Irem
1989) where simultaneous two-player play was born — a CPU wingman by default,
a human seat on the keyboard (Jon's multiplayer rule, no second touchpad).

## The look (ART.md Rule 1)

- **What the player should remember seeing:** the convoy run under a living
  sky — marrow-umber space with parallax spore-motes, the colony's ribbed interior, the
  fortress's steel orbit, the bridgehead's ember descent — and one chunky
  white-blue-red R-7C against it all.
- **Technique:** 320x224 pixel art at the cabinet's resolution,
  `imageSmoothingEnabled = false`; every sprite, sky and effect drawn in code
  from the M-72's palette language — hard pixels, rim light, no gradients on
  sprites.
- **Palette and light:** leg 1 marrow umber under green Bydo flesh and rust
  hull plates; leg 2 cold steel and nebula blue; leg 3 ember wash and a seeded
  jagged crust; the hidden road (#8493) paints leg 2 bruised violet — the
  road's own atmosphere once the disc is taken — and its cave-wall gate
  (#11116) is strata and shafts of the same family, the blue eye the only
  cool light in the frame; the taken road's bridgehead (#8508) keeps it: the
  same violet sky through leg 3, the crust turned wound-dark with a violet
  rim, and the road's gate drawn in the wound's carapace (violet plates, a
  violet-rimmed eye; the maw's ember stays hot — fire is fire on every road).
- **The one thing that gets real care:** readability at play distance — the
  maw's glow, the vent cycle, the disc's turn: every threat telegraphs in the
  frame's own light before it bites.
- **What it must not look like:** smooth vector or HD remaster; no borrowed
  Irem assets — the look is designed from the cabinet, never extracted.
- **Ours:** the R-7C, the S.E.E.D. pod, Dobkeratops and every sky are this
  rebuild's own reading of 1987, generated in code.

## Verified
```bash
npm run dev -- --port 5178 &      # or any free port + RTYPE_URL / DEV_PORT
node scripts/rtypecheck.mjs       # sim + browser: 744 laws (S1, #2818/#2823 polish, S2, S3, #2831/#2835 polish, S4, #2841 polish, #2901 desperation, #2906 desperation polish, #2911 Dobkeratops, #2915 special pods, #2919 options, #2925 options-launch, #2931 pad THROW, #2934 duelist, #2938 duel-on-steel, #2951 volley pre-dodge, #2952 dodge pay & cover-fire, #2972 wing shell initiative, #2980 dark-seat fare, #4060 attract card + HUD row + sprite shading, #7360 the loop escalates, #7372 the starting arm charges + the force pod fires + the campaign ends, #7717 the continue window, #7981 the Stage-1 ring, #7982 the teach curve, #8117 the Force turns around, #8148 the wing's shell turns around, #8024 the colony interior, #8493 the road forks, #8508 the road's bridgehead, #8854 the cabinet's second button, #9087 the charge has a price, #9199 the wound beyond the gate, #10963 the deployed shell wears the rung, #11105 the loop's other half, #11116 the cave wall + the warship, #scout29 the gear row never fuses, #11466 the armour pays its cargo)
node scripts/rtypecheck.mjs --mutant   # red as `armour-blind` + `pod-blind` + `shield-blind` + `pool-blind` + `cargo-blind` + `salvo-blind` + `vent-blind` + `panic-deaf` + `tempo-deaf` + `hot-leaks` + `cold-guns` + `spasm-deaf` + `ember-mute` + `dobk-blind` + `twin-collapse` + `speed-deaf` + `mirror-deaf` + `opts-leak` + `launch-deaf` + `rearm-deaf` + `pursuit-deaf` + `commit-deaf` + `duel-ghost` + `coast-through` + `dart-plain` + `flash-deaf` + `pre-dodge-deaf` + `cross-blind` + `graze-blind` + `cover-deaf` + `shell-deaf` + `dark-deaf` + `fare-blind` + `larva-flat` + `pod-flat` + `band-open` + `hud-drop` + `loop-deaf` + `cont-poor` + `cont-leak` + `core-soft` + `ring-still` + `answer-deaf` + `cycle-deaf` + `half-blind` + `wear-deaf` + `route-deaf` + `bridge-deaf`
```
`rtypecheck` covers the S1 laws — camera right-only + the grinding left edge,
one-hit death + mercy + death-reverts-the-arm, capsule cycle, wave charge
tiers, the pod-3 rescue, the Phase-1 maw law and its 20 s cycle, hunter
home-phases, winnability (autopilot clears >= 4 of seeds 1..12 — now THROUGH
both dreads, measured 4/12) — plus the #2818 polish laws, S2 (capture, plug,
ram, deploy→park, recall, grind, death-drop, tiered piercing lance), and S3:
bit capture order (newest at the nose, chain shoved back), the spare-S.E.E.D.
converts to a BIT (never a second shell), chained-vulcan extra streams,
three-is-not-a-wall, the four-bit orbit shield deflects rounds AND hunters
and grinds soft bodies but never bites armour, death strips the chain, LEG 2
handoff after Phase-1's wreck, twin cores gape on their own staggered clocks,
sealed plating eats fire, one core down enrages the survivor (double-speed
vents), both hearts down ⇒ STAGE CLEAR. The #2831 polish pass adds six more:
FIRE×bits spread-fans the vulcan (the flank bit shoots outward, the nose stays
true; the orbit sweeps both wings), LASER×bits widens the lance (a 9-px offset
is clean bare, dead with three), WAVE×bits broadens the crescent (18 px off
the line needs four), a deflected round flashes the bit white and the strain
fades, and a hunter swatted off the orbit bursts AT THE BIT ('hunterring' at
the bit's position, shell strained) — and S4: the wing joins as a CPU pilot
 behind seat one in the opposite lane (nose never crossed), one hit hangs ONE
 wreck (dual pools, independent mercy), GAME OVER only when both pools burn,
 the wing fights on its own account, capsules held over both hulls go to seat
 one, per-hull S.E.E.D./bit gear (the spare-seed law holds per hull), Bydo
 guns take the nearer hull (decoy), pad2 flies a human seat / dead-stick holds
 the line / V resumes the brain, and co-op clears 12/12 seeds against the 4/12
 solo floor (9/12 since the #2841 wing earned its hazard pay). The #2835 polish pass adds the stage-2 signature: LEG 2 fields
 BIT CARRIERS (armoured `bitpod` ferries on script-authored y/n — no rng),
 kill one (fire or shell ram) and its 2–3 bits spill as chainable capsules
 (`bitfree`), the orbit grinds larvae but the carrier shrugs the shield
 (armour law holds); the Phase-2 mass SWAYS ±6 px on pure tick sine (rides
 core hit windows, guns and hash — aiming law tracks it), ports ALTERNATE
 aimed 3-shot salvos fired at the OPEN transition, 30 ticks after the port
 horn (the next salvo port glints), a burned port's turn inherits to the
 enraged survivor; the twin-core wreck WALKS port-to-port from the last
 fallen heart across 380 ticks (~2× Phase-1) with the seam advancing while
 plating sheds in rows, and STAGE CLEAR waits for the whole walk. The #2934
 pass adds the shelf's first REACTIVE enemy: authored duelist entries hunt
 the nearer hull across lanes on a 110-px stand-off, fire aimed rounds on a
 telegraphed clock, and after 260 ticks crouch 40 and throw ONE straight
 committed pass; soft to vulcan ×2 / shell ram / thrown orb / the four-bit
 orbit, and its body kills at contact.

## The design decisions worth knowing
- **#2823 polish (QA lane):** capture is a ceremony (merge flash + sparks that
  converge INTO the nose, not just out); the plug pitch rotates per catch so a
  stream eaten by the shell reads as a stream; a plugged hunter pops with a
  cyan ring + white core; a deployed shell keeps a wobbling 1-px energy tether
  to the ship (skip when attached/pilot-down); lance tiers THICKEN with charge
  (4/6/8 px + side-glow) on top of the documented lengths; a fresh deploy gets
  `POD.dockGrace = 10` ticks of air before proximity can re-dock it (commanded
  recall is NOT gated — the B-press law stays instant); and armour clamping the
  shell pushes a `strain` event the shell throttles (8-tick gate) into a
  churning friction grind. None of it draws gs.rng — the tuned stream and the
  winnability law are untouched.
- **#2831 polish (QA lane):** the bit×arm matrix ships — the gun reshapes
  around the chain: vulcan streams FAN outward by the firing bit's offset
  (`vy`, clamped ±0.5; orbiting bits sweep both wings), the laser lance
  widens by +2 px per bit (`q.wy` stamped at release — hit boxes and art
  agree), and the wave crescent broadens by +2 px half-height per bit
  (`q.hx`). Deflects are no longer silent erases: the bit that ate a round
  flashes white and shudders (`bt.flash` — a juice countdown written by the
  sim, read by `drawBit`, never hashed, so contract replay and the RNG
  stream stay byte-identical); grinding a larva strains the bit too
  (flash 5); and a hunter popped by the orbit bursts as a cyan ring AT THE
  BIT (`hunterring` event; `lastHit` moved from the missile's corpse to the
  bit's body). The autopilot never carries bits, so the winnability floor
  (5/12) still measures the waters the forge calibrated.
- **#2818 polish (QA lane):** pods ease into their hover (speed bleeds to a
  creep, bob ramps in from the settle); volley gaps are arithmetic per pod,
  never a fixed 170; the maw announces its cycle (`mawopen`/`mawshut` events
  → horn / seal-clank); a broken core sends the hull recoiling right under a
  death roll with rakes across its face; mercy reads as a ghost + shield
  outline, not a vanished ship. These stay RNG-free on purpose: gs.rng draws
  are byte-identical to the tuned baseline, so the winnability law measures
  the same waters the forge calibrated.
- **`src/games/RType/sim.js` is DOM-free and seed-deterministic** — all random
  rides `gs.state.rng` (mulberry32). The React shell is thin; the contract
  harness (`__rTest`) and the nightly bot drive the same sim.
- **Camera lock**: the right stop is `camX + W - margin`; latched when the
  hull nose reaches the screen. While latched the camera only creeps at the
  hull's own 0.9 px/tick; it clears when the core dies (the dreadnought's
  death roll carries the edge away) — and un-latching grinds everything the
  rulebook grinds: hull segments, turrets, mines, pods.
- **Force-pod law (S2)**: states `attached | fly | park | return`. B (or C)
  toggles deploy/recall; a parked shell holds at `camX + W - 14` so it never
  leaves the screen; the ship touching a PARKED shell re-docks (a flying
  shell is never vacuumed back — #7294 round 2); armour clamps it
  (`pd.x = wall - rad`) rather than dying — the shell survives by refusal,
  but the left wall still grinds a shell the pilot abandons. Attached, the
  shell burns with the pilot (killShip drops it); a deployed one outlives its
  pilot and can be picked up again next life.
- **The Force is a forward gun (#7372 item 2)**: a deployed shell (`fly` or
  `park`) looses its own vulcan-law rounds forward every `POD.fireCd` (9)
  ticks whether or not the throat is held — the cabinet's independent
  attacker; a hair slower than the stream (6) so it reads as its own voice.
  Attached or flying home it stays a shield: no round from the nose, none
  from the rail. Seat two's shell is the same gun (#2972's initiative throws
  carry teeth, not just a ram). The rounds are plain `kind: 'v'` — they fly
  the vulcan law and die to it, no second collision code.
- **The world has biomes (#7372 item 3)**: `drawBackground(ctx, camX, tick,
  leg, loop)` paints one of three area skies — leg 1 the colony's marrow
  umber (#8024 repainted the #7372 base indigo to the colony interior:
  spore-mote stars, vein-glow nebulae), leg 2 steel orbit with the planet's
  dark limb under the
  field, leg 3 the ember bridgehead with a seeded jagged crust on the
  horizon (the area's own ground) — and each loop adds one deterministic
  tint step (cool → violet → ember, saturating at `RAMP.cap` = 3). The sim
  never reads the table: it is paint only, keyed off `gs.leg`/`gs.loop`, so
  the winnability waters stay byte-identical. Stars, sparkle, vignette and
  the pixel language are shared — only the world's paint changes.
- **POD is a press-verb, so the shell latches it** (`podQ` in index.jsx, the
  Double Dragon kick-queue pattern): synthetic taps from bots complete inside
  one 16 ms sim tick and a level-read would miss them entirely. The edge
  detection lives in the SIM (`gs.bHeld`), the latch lives in the shell —
  keyboard humans and QA bots take the same path.
- **Laser vs wave (both charge arms)**: the capsule cycle is VULCAN → LASER →
  WAVE. The lance is short, fast (6.2 px/tick) and scales by charge tier
  (length 24/42/62, damage 1/2/3 — tier 3 flats a turret); the crescent is
  slow, tall and sweeps a lane. Both pierce; both spend themselves on armour.
  The harness Phase-1 browser leg PULSES the trigger for this reason: with a
  charge arm in hand a dead-held key charges forever and never fires. The
  VULCAN obeys the same family of laws since #9087 — the press answers with
  one stream volley, the hold drinks in silence, the release bites — so a
  pulse is a stream round and a held key is a bought bite.
- **Maw law** (S1, still the stage's heart): open ~3 s on a ~20 s cycle while
  locked; fire-lane shots only damage the core while it gapes.
- **Missiles home for 4 s then straighten** — a hunter can never loop back
  across the screen; that budget is the difference between Irem fair and
  impossible.
- **Autopilot = lane potential field** (shared by attract and the winnability
  proof): scores lanes by time-to-impact across bullets, divers, missiles,
  slabs and larvae, suppresses launchers at lane height, dives into the maw
  lane while strafing the cycle. The charge arms release when the lane
  breathes (`pad.a = risk > 18` for wave AND laser); the vulcan pays the
  #9087 trade-off the way the cabinet's pilot does — a closing threat gets
  the stream's flat rate on a tap cadence, an open lane banks the drink to
  the bite (`charge < CFG.vulcanMin`), and a bank of seven or more finishes
  before the switch so the bite lands into whatever closed the lane —
  because the hold drinks in silence now. The CPU wing taps at the flat rate
  alone (#9087 A/B: its job is cover-fire; the drink cadence left
  suppression gaps the formation could not cover — co-op 5/12 vs 6/12) —
  the human at seat two keeps the bite for itself.
  It never deploys the
  pod — attached plugging is pure upside for it; human pod-work is on top
  of the proven floor. It does WEAR the tail while a crawler holds the field
  (#8117 — plug + ram, the lesson itself) and noses back when the yard
  clears; and its keep-out walks the hull off any flat rear line the lane
  tie-break would ping-pong it into.
- **Art** is 320x224 nearest-neighbour, all hand-laid pixel tables in
  `art.js` — including a 5x7 font for the HUD (the repo bans font *assets*).
  The S.E.E.D. is a cyan ball with a band walking down it (rotation sells
  it); the force capsule is the weapon capsule's silhouette in blue with a
  white spark. The Stage-1 colony interior is WORLD[1] — marrow-umber sky,
  spore-mote stars, a membrane-breath wash per tick — with ribbed chunk-step
  bands, growth nodes inside the band only, and wall guns in flesh sockets
  (#8024 item 2). Beware `Date.now() >> 2` for animation frames — >2^31 ms
  overflows int32 into negative indices and `drawImage(undefined)` throws
  every frame.

- **Bit chain (S3)**: slots `nose → tail → top → bottom`, newest-first (the
  original shoves the older drones down the line). A spare S.E.E.D. converts
  into a bit — the pin that read "pays points, not a second shell" in S2
  evolved honestly with the stage. With four aboard the bits stop riding and
  ORBIT at r=15 (`bitPos` writes px/py once per tick so draw and collision
  never disagree): the shield erases bullets and hunters within r+8 of a bit,
  grinds larvae, and still refuses armour (plates are not flesh). Every bit
  also draws its own vulcan stream from where it rides. Death strips the whole
  chain — bits are power armour, like the pod.
- **Two-leg stage (S3)**: Phase-1's death cascade hands to `startLeg2` — field
  resets, `WAVES2` scrolls 520 world-units, and the camera locks on the
  PHASE-2 fortress (`CORE_Y = [92, 148]`). Each core vents on its own clock
  (first gapes staggered 130/185 ticks; a gape ~110 ticks on a ~190-tick
  cycle); shots wound only an OPEN core, everything else clanks. The first
  core down enrages the survivor — its clock runs at double speed. The stage
  clears only when both hearts stop; `loopStage` rebuilds the leg-1 schedule
  (the loop re-runs both dreads). `__rTest.setup({ toPhase2 })` demolishes
  any live Phase-1 first — a stale `camLock` would otherwise swallow the
  fortress (the harness caught exactly that).
- **Autopilot** additions: hunts the open vent (`targetY` snaps to the gaped
  core, mid-line when both seal), and never thrusts into the fortress face.
  It never uses bits/shield — winnability (5/12) is the pod-less floor.
- **Co-op seat (S4)**: `gs.wing === null` by default — every S1–S3 stream,
  hash shape and the 5/12 winnability floor stay byte-identical until
  `enableCoop(gs)` (the shell seats co-op at the seat AND in the attract).
  The wing is a FULL pilot: own lives (3), own arm (capsules cycle per hull,
  death reverts it), own S.E.E.D. and bit chain, own mercy flicker; one hit
  hangs one wreck and only both-pools-burned raises the curtain (a dark seat
  reads `SEAT DARK` on the HUD while the partner carries — and #2980 brings it
  home at the stage-clear loop with one free life).
  `wingBrain` scores candidate lanes — bullets, divers, hunters, slabs, guns
  — the way autopilot does, but on PURE tick arithmetic: zero gs.rng draws,
  so the stream the S1–S3 laws calibrate never shifts. Capsule courtesy:
  seat one takes any capsule the hulls share. Decoy law: turrets, divers and
  hunters acquire the NEARER hull — crowding the wing makes it bait. Any of
  WASD/F/G hands the seat to a human; V relieves them and the brain resumes.
  Co-op winnability measures 9/12 seeds post-#2841 (was 12/12 — a wing that
  fetches cargo and hunts vents is also a wing that walks into fire): the
  harness pins co-op strictly above the solo floor, and the solo law still
  proves the harder floor stands alone.
- **#2841 polish (QA lane):** the wing fights like a partner now. CARGO LAW:
  a capsule the wing reaches strictly first (seat one keeps every tie, and a
  gaped vent outranks loot) gets fetched — lane commits only if `riskAt`
  reads the loot lane survivable. VENT-HUNT: with the fortress open, ty0
  snaps to the gaped core's lane (sway included), so seat two's stream bites
  the throat instead of spraying formation. FORMATION DRIFT: on a quiet lane
  the wing eases 8 px toward its partner and falls back to station when the
  lane heats. POD HAND-OFF: gear stays per-hull UNASKED, but pressing POD
  with a bare hull calls the wing's spare shell over — it flies to seat one's
  nose and hands itself on dock (`force` ceremony at the caller; the original
  passed pods between pilots). Dark-seat rescue rides the same two rails:
  with seat one down the courtesy gate lifts (the wing fetches freely) and
  the spare goes to the partner when they return. The HUD now carries
  `SEAT 2 : WASD+F` by the dual pools for the whole CPU flight — the drop-in
  keys should be found mid-run, not from attract memory. P1's own death
  already shakes harder than the wing's (die 6 vs wingdie 3) — the loss
  asymmetry the playtest asked for was standing.

- **#2901 desperation phase (builder):** the arcade's pressure trick, in the
  house's own enrage vocabulary. 1000 ticks of camera-lock on a beating
  Phase-1 core latches `p1.hot` once (`hotspeed` event); from then on the maw
  advances `mouthT -= 2` — every phase of the gape halved in tempo, windows
  tighter *and* closer together, until the heart stops. Pure tick arithmetic:
  zero new `gs.rng` draws (the cycle still spends exactly one draw per
  reseal), so the winnability stream is byte-identical and the 4/12 autopilot
  floor holds unchanged — the 2× is tempo, not bullet speed (the Contra
  fairness law: scaling round *speeds* breaks the lane-aim spine, scaling
  cadence doesn't). Hot is sim truth (`stateHash` mixes it), reads on screen
  (ember flush, ±1 px shudder, pulsing rim glow) and in sound (the horns
  bite an octave up; ignition is a rising wail + slam). Leg-honest: hot lives
  on the hull, and `loopStage` rebuilds a cold dread with its own 1000 ticks
  (`hot-leaks` keeps that load-bearing). Note the timer rides through the
  pilot's own wrecks — the dread does not pause its panic because you did.
  **Fidelity interpretation (#237 rule, recorded):** the gap read "after 1000"
  unitless; score can't be it — measured runs pass 2400 before the lock even
  engages, which would make the speed-up permanent, not desperation — so it is
  lock-ticks, the unit this engine measures the dread-fight in everywhere else.

- **#2906 desperation polish (QA lane):** the panic now speaks to the player,
  not just the state. The HUD says `HOT` in the 5x7 ember beside the score
  field for ~1 s at ignition (`p1.hotAnn`, a juice countdown — `ember-mute`
  guards the stamp); onboard guns join the panic — p1's turrets and missile
  pod reload ×0.75 while hot (`hotGuns`, gaps only, never round speeds: the
  Contra fairness law; the per-shot rng draw is unchanged), while the fortress
  and rebuilt hulls keep their own clocks; a travelling glint runs seam-to-rim
  across the burning hull on pure tick arithmetic (heat as travelling light,
  the ART.md exemplar shape); and the last 60 cold ticks carry three 8-tick
  hull spasms at lock+940/960/980 with a low thud — the "it's waking up"
  telegraph a watching pilot reads before the maw doubles. The ignition sting
  no longer ends at the slam: it decays down onto the hot maw horn's own
  fundamentals (420→116 Hz over 2 s ≈ 120 ticks, plus a 92 Hz bed), so the
  wail *causes* the horn it hands the fight to. `hotAnn`/`spasm` are juice —
  stateHash proves it — so replays and the 4/12 floor are untouched.

- **#2911 Dobkeratops (QA lane):** the arcade's Stage-2 boss joins as the
  loop's third gate. **Fidelity interpretation (#237 rule, recorded):** the
  original ran Stage 1 and Stage 2 as separate levels; this engine is one
  looping stage, so the walking tank rides at its END (LEG 3 — after the
  twin-core fortress, before the banner), which is where the cabinet meets it.
  Zero-rng law for the whole gate: walk, stomp, reseal gaps and aimed volleys
  are pure tick arithmetic — the pre-existing seeds' streams are untouched,
  only extended; the winnability floors (4/12 solo, 6/12 co-op) were re-run
  against the longer stage and hold. Ricochet is honest sim truth: bullets
  carry `bounce`, fold at the rails, and both brains (`autopilot`,
  `wingBrain`) fold their predictions identically — the mirrored law lives
  next to `shieldOn` so nobody re-invents it wrong.

- **#2915 special pods — Double & Speed Up (QA lane, capsule-list Part 1):**
  **Fidelity interpretation (#237 rule, recorded):** the arcade's standard
  capsules cycle V→L→W only — Double and Speed Up ride FIXED SPOTS, they are
  not cycle steps. So the existing cycle pins stand byte-identical, and two
  authored pods join leg 1 (dcap at 340, scap at 660 — schedule-authored y,
  bob derived from id, zero rng; every seed's tuned stream stays itself).
  Double (`type:'double'`) arms `weapon:'double'`: one press, two rounds
  stacked 6 px (`y-4`/`y+2`), bits still fan from where they ride, and per the
  full arcade list (V, D, L, W) a standard capsule taken while holding D hands
  over to the LANCE, not back to Vulcan. Speed Up (`type:'speed'`) adds
  `spd` levels (max 2, +0.65 px/tick each — the stick answers quicker, both
  hulls per the S4 symmetry); spares pay 1000 like every spare law in the
  house; `makeShip` zeroes it so the wreck strips arm AND speed (power-armour
  law). Both ride `stateHash` (sim truth, the #2901 way). Pod art is the
  house capsule silhouette in crimson (twin-stamp) and violet (chevron); D is a
  stacked two-hit punch, S a rising shove. Wings' twin + per-hull `wingSpd`
  probes and `giveDouble`/`giveSpeed`/`spawnDCap`/`spawnSCap` fixtures join
  `__rTest`. Options and Half-Capsule stay open on the gap list (#2915).

- **#2919 options pods — the O capsule (QA gap closed by the builder; capsule-list
  Part 2):** **Fidelity interpretation (#237 rule, recorded):** in the arcade the
  `O` pod is a fixed spot, not a cycle step, and the options it summons mirror
  the vulcan lineage — they cannot be shot off alone and die with the hull. So:
  `ocop` joins leg 1 authored above the slab lip at camX 500 (zero rng — the
  tuned streams stay themselves), and taking it summons two orbs that sweep in
  from off-screen (~2 s of ceremony) and latch at `(x−14, y∓11)`. While docked
  every vulcan press looses one mirrored round per orb, and a `double` hull
  mirrors the twin stack — the arcade's six-round shield-gun wall. Inbound orbs
  never fire (the wall forms only at the mounts); a spare O pays 1000; the wreck
  strips orbs with the arm (power-armour law, seat two per S4 symmetry —
  `giveWingOptions`, `woptdock`, `woptslost`). Orbs are sim truth: `stateHash`
  covers the pair, their run and their mount. `px/py` are sim-written once per
  tick (the bits' discipline: draw and fire never disagree). Orbs are decoration
  to nothing else in the world — no collision, no orbit; they are guns, like the
  original's. Art: gold O-case with a ring stamp, rotating-facet orbs with
  fly-in exhaust; HUD carries gold pips behind the arm word and a one-second
  `OPTIONS` announce (the #2906 ember-voice shape). Winnability re-measured with
  the added firepower: solo 8/12, co-op 11/12 — the floors hold. Half-Capsule
  stays open.

- **#2972 wing shell initiative (builder):** seat two commits its own seed. The
  gap said the wing never deploys on its own initiative — here the throw is a
  decision law, not an animation: with its S.E.E.D. docked, the lane FIRE-breathable
  and a soft body working its lane ahead, the wing launches, and the standing
  laws do the rest (`podRamInto` crushes whatever the line meets; a parked shell
  plugs fresh rounds at the right edge while the wing fights what is already
  inside); when the source line clears, the same verb recalls it and the attached
  plug — the resting state per the #2818 note — is restored. The gates, in the
  house's own numbers: **breathable** = no round/hunter/sting/diving-larva
  crossing the launch line within 12 ticks (the cargo-chase's survivability
  number — fire decides, not fear: the turret in the sights may shoot, the line
  may not, because a shell out means the nose plug is out); **soft** =
  turret/gun-pod/carrier/duelist — armour is never bait, armour refuses shells
  by standing law; **precedence** = a `pd.hand` hand-off (#2841) outranks
  initiative (a shell seat one asked for is delivered, never re-deployed), and a
  human seat keeps its veto untouched. Launch window 150px/±10, keep window
  170px/±14 — the hysteresis the bob±3 on authored bodies needs so a carrier
  cannot make the shell stutter out and home. Zero rng by construction: every
  read is live positions; no new persistent state — `stateHash` and every tuned
  stream are untouched, and the initiative is seat two's alone (the solo
  autopilot still keeps its shell docked — attached plugging stays pure upside
  for it, and the 8/12 solo floor holds). Co-op re-measured with the throw
  live: 12/12 seeds, strictly above the solo floor as pinned. Kinematics lesson
  from writing the ceremony law: at the hull's own pace the wing overtakes a
  world-fixed gun before the throw can reach it — the law's proof-target is a
  HELD carrier (pinned lane, hp 12 so the ram lands the kill, not the stream),
  and away-at-kill is asserted, so what died is provably the throw, not the nose.

- **#2980 dark-seat fare (builder):** the courtesy that makes co-op survivable.
  A pilot whose tickets burned while the partner carried the stage comes home at
  the stage-clear loop with ONE free life — naked hull (the wreck stripped the
  arm, the shell, the chain, the speed), fresh mercy, human flag kept: a seat
  borrowed from a person returns to that person, a CPU seat to its brain. The
  law is symmetric per seat (S4 symmetry: the pilot who stayed flying pays the
  other's fare, seat one pays seat two's exactly as seat two pays seat one's),
  and it is a fare, not a refill — the carrier's own pool never tops up
  (`lives === 2` through the loop is pinned), and the returned pool is exactly
  one (`lives === 1`, never three). Both pools burning pays nothing: the curtain
  still falls — "GAME OVER only when both pools burn" stays the pair's promise,
  not seat one's private ending. The return speaks: `wingback`/`p1back` rise up
  the seats' own registers (cool 523→880 for the wing, warm 392→698 for the
  pilot), sparks at the arriving nose, and the dark-seat row blinks `SEAT IN`
  (`PILOT IN` over seat one's lives line) for ~1 s. Zero rng by construction —
  the revival reads pools, never `gs.rng` — and the wink is juice
  (`seatAnn`/`seatIn` never enter `stateHash`, pinned by a law), so every tuned
  stream replays byte-identical. **Fidelity interpretation (#237 rule,
  recorded):** the README's own words were the spec ("gets no free life" names
  what is missing); the arcade convention this follows is the next-stage rejoin
  for a spent co-op seat — the courtesy that makes a shared run worth joining.
  Winnability re-measured with the fare live: solo 8/12 (the branches need a
  partner — untouched by construction), co-op 12/12.

- **#8117 the Force turns around (builder):** the cabinet's ATTACH lesson is
  live, and the world finally fires from behind. **WEAR** (KeyT; the phone
  pad's D button — VirtualControls' fourth action, still ONE pad) flips the
  mounted shell nose↔tail: a press-verb like POD (the sim edge-detects it via
  `gs.wearHeld`, the shell latches it), deploy (B) UNTOUCHED so every #7372
  pin stands, and recall comes home to the **WORN** end (the tail stays worn).
  The worn end is sim truth — `stateHash` mixes the mount alongside the
  position, so a decoration stays deaf. And the **CRAWLER** joins as the
  stage-4 mob: it crawls in off the LEFT edge (the one door the nose-worn
  Force cannot answer), holds a stand-off at ~screen 30 BEHIND the hull's
  column, tracks the nearer hull's band (0.05/tick, clamped 0.8 — the S4 decoy
  law generalises: the guns take the nearer hull) and spits FLAT chase rounds
  on the #2818 stagger arithmetic (zero rng), then charges through the yard and
  exits right. Two authored visits per leg on legs 2–3 (`{at, rear:{y}}` — leg
  1 stays the teach curve the #7982/#8024 laws measure). The contrast IS the
  lesson: the tail-worn shell **PLUGS** the chase rounds at its column and
  **CRUSHES** the charge (the ram's 3 pays on the 2-carapace, +150); the
  nose-worn shell answers too late — the round reaches the hull, the charge
  reaches the hull. The autopilot plays the lesson itself: it WEARS the tail
  while a crawler holds the field and noses back when the yard clears. And the
  brain's **KEEP-OUT** answers the rounds for any hull that wasn't wearing —
  a flat rear round (or charging crawler body) within 24 ticks and 24px of the
  hull's line gets a keep-out: inside it the hull walks off the line, clear of
  it but near it holds station (no lane pull-back), well clear the lanes own
  the stick. The keep-out is the honest answer to the lane tie-break's
  ping-pong — two safe lanes straddling the round's line flipped every tick
  and the hull buzzed in place, while a targetY inside the band drifted it
  back onto the line. The flat round is what makes the fold exact: diagonal
  fire is systematically under-read (the hull drifts off the column and the
  fold's impact-time prediction misses the band), so the guns track and spit
  flat. Measured, not assumed: solo winnable 6/12 (floor 4), co-op 8/12
  (floor 6) — and the stand-off is why: a crawler that held the hull's own
  column fired near-vertical rounds invisible to BOTH risk-field branches
  (front read needs `vx<0`, rear read needs `vx−scroll>0.1`), and the honest
  brain sat in the line and died (1/12).

- **#8148 the wing's shell turns around (builder):** the cabinet's ATTACH
  lesson lands on seat two's hull too. The wing's pod stayed nose-only because
  WEAR was seat-one's verb — **R** is now the wing's own (keyboard-only; the
  touchpad stays ONE per Jon's rule, and on touch the CPU holds seat two and
  plays the lesson itself): `runWing` edge-detects the press via
  `w.wearHeld`, the mount flips like seat one's, the attached shell rides
  `podHomeX` (the worn end), recall and the loop-carry come home to it, and
  the plug law answers at the wing's column. The worn end is sim truth —
  `stateHash` mixes the wing's mount alongside its position. The CPU wingman
  grew the autopilot's lesson (tail while a crawler holds the field, nose
  back when the yard clears, a hand-off shell never re-worn) and the #8117
  keep-out verbatim on its own column, so a wing pinned on its lane walks off
  the flat line instead of buzz-sawing in it. Zero rng anywhere new — every
  read is arithmetic on live positions — and the solo path is untouched by
  construction (wing null ⇒ runWing returns, the hash's wing section stays
  skipped). DebugKit grew WING POD / WING WEAR and the mount on the status
  line; the probe grew `wingPodMount` so the browser laws read the worn end.
  Measured: 359/359, prove-red 8 reds on a broken flip guard.

- **The wound beyond the gate (#9199) is the same entity, a different body.**
  The taken road's gate death train hands over: at `dyingT <= 0`, route 1 calls
  `startBeyond(gs)` instead of `stageClear` — the `gs.dobk` slot is reused with
  `beyond: 1`, so every damage path (shots, bombs), the HUD-free banner
  machinery, the hash mix and the death cascade keep working untouched. The
  mass is rooted (`dk.x` never moves — the stagger `dk.x += 0.4` is gated on
  `!dk.beyond`), pinned at `DOBK_BEYOND.station` (226, deeper than the gate's
  188), and its band (`bodyTop`/`bodyBot`, sky to floor) replaces the gate's
  slab band in the shot branch and the wall check — there is no alley and no
  sliver over its head; the ship clamp (310) cannot pass a face at 226. The
  fight is authored, not rolled: a heart-beat clock (sleep → telegraph → gape →
  seal) fires one of three verbs per beat on the fixed rotation
  `ring, wave, lance` (`BEYOND_ROT`, `beats % 3` — the rotation's turn rides
  the hash), the wave's gap centre drifts on `sin(tick/80)` arithmetic, and
  the lances re-aim at `nearestPilot` every beat. The gap is 6 px apart
  against a ±5×±4 hull hitbox, so between the dots there is no through — the
  wave is a wall you must be inside the gap for. Sealed armour: the hide eats
  fire (`clank`, the shot dies) unless `mouth === 'open'` — #2835's fortress
  grammar, borrowed; bombs chip through as always. Past half pool the heart
  races (`raged`, flagged once on the crossing): shorter sleep, shorter gape,
  hotter lances, a hotter palette. The autopilot needed no changes — its boss
  target (y 120) sits inside the band and the fissure, and it reads the new
  bullets as ordinary inbound lanes; it never dives the portal, so the
  winnable-seed floor on route 0 is untouched by construction. Route 0 is
  byte-unchanged: every new path is gated on `dk.beyond` or `gs.route === 1`,
  and the straight road's gate still ends the stage through the same hook.
  Measured: 477/477 — the 13 new #9199 laws pin the wake, the pin+band, the
  root, the gape door, the authored `ring, wave, lance` rotation, determinism,
  rage-once, the death voice, the clear, the no-alley wall, route-0 untouched,
  the hash mix and the sealed hide (fire clanks whole, bombs chip through).

- **The cave wall (#11116 stage 1) is the hidden road's leg-2 gate — the Cyst.**
  The eight-boss roster's first design (#10816 dir 3's find: six of the eight
  were absent from the compressed arc; the staged plan is one boss per
  session). At the fork the taken road's leg 2 no longer runs the fortress
  mouths: `gs.route === 1` locks the camera at the wall (`startCyst`, the
  face plane pinned at `camX + 224`, rock mass 224..320) and the fight IS the
  geology. Four shafts (offsets 16/40/64/88 from the face — screen
  240/264/288/312, row y 112) breathe snakes one at a time — shaft =
  `sortie % 4`, the FSM hide(60) → emerge(36) → circle(260) → ret(36) — and
  in the circle the head orbits an ellipse (cx −74, rx 60, ry 55) loosing
  aimed bullets at speed 1.5 every `fireGap` ticks, the first at
  circle-start + 23. The snake is invulnerable and its bite is the only
  contact kill (`reason: 'snake'`). The weak point is the blue eye behind the
  lid: the lid cycles closed(90) → opening(30) → open(150) → closing(30) on
  the wall's own clock and `lid === 'open'` is the only hitbox door — the
  damage tiers vs the eye (red pod 3, charged 2, plain or loaded 1) all
  clank off sealed rock, and the bomb chips bite through whatever the lid
  does. The timeout is the arcade's generous door: 3600 ticks (60 s) and the
  wall opens to leg 3 anyway, paying 10,000 + an extra life
  (`cysttimeout`/`1up`); the kill pays 2500 and the dying cascade. Zero rng —
  every mark is tick arithmetic. The hash mixes the cyst's presence
  (`mix(0)` still turns the mixer), so the straight-road pins moved with the
  hash while the stream was proven byte-identical at every pin tick by
  probe: the road did not change, the hash did. The rock is ONE exported
  boundary (`cystRockEdge`) read by both the bite check and the draw — the
  wall you see is the wall that bites — and it is a barrier, not a grinder:
  ship and wing clamp to `cyst.x − 24`, no rock-kill rule (recorded gap: the
  arcade's cave crushes against its walls; this port refuses). The eye's
  bulbs carry 6 hearts scaled by `hpMul`, so the loop rides the fight. The
  autopilot needed no new tricks: it kills the Cyst on all six seeds at tick
  379, score exactly `CYST.score` — winnable at the cap by construction.
  Harness: ~22 new laws (lock/entry, straight-road regression, lid cycle,
  sortie rotation, first-shot timing, damage tiers, barrier clamp, clank,
  orbit bite, one-boundary, timeout, kill cascade, determinism, death-pause
  mercy, static wiring, the water) and mutant `timeout-deaf` (the clock
  stops, the floor dies, leg 2 forever) — plus four rotted plant anchors
  re-anchored: the `--mutant` suite had not completed since #8854 (a
  prefix-of-"here too" match, #9087's vulcan guard, #8854's purse refill and
  #9805's shadow block each crashed the run before the plants below were
  reached). Measured: 561/561 — the Cyst's laws, the re-recorded pins, the
  repaired mutant run (49 mutants, each RED with a named harm) and the
  six-seed water.

- **The warship (#11116 stage 2) is the loop's leg-2 gate on BOTH roads.**
  The roster's second design: at `gs.loop >= 1` the leg-2 gate stops being
  the fortress (route 0) / Cyst (route 1) and becomes the Bydo flagship —
  `startWarship` pins the hull's face plane at `camX + WARSHIP.face`, a grey
  gunmetal barge (`#3a4150`/`#4a5264`) filling the right of the field from
  FIELD_TOP to belly 176 with a safe pocket below, and the fight IS the
  ship. Loop 0 is byte-identical: the gate only re-fires at `loop >= 1`, and
  `continueRun` needs no warship branch (the gate re-fires on its own). The
  weak point is the violet eye (`#2a0f4a`/`#8040e0`/`#d0a0ff`) in a spout on
  the face at row 104, and it hides behind its own cycle: **shut** (150
  ticks — the iris plates clank the shot away, `q.kind === 'f' &&
  q.crystal === 'r' ? 3 : charged ? 2 : vulcan/laser 1` all bounce off
  sealed rock) → **heating** (30 ticks — the collar blinks amber `#ff9030`,
  the tell) → **open** (120 ticks — the bulb shows and ONLY then does the
  eye take damage; it spits blue droplets, `vx −1.1 − ord·0.05`, `vy −0.6`,
  gravity 0.045 applied after bullet move, every 30 ticks — `bulletLaneY`
  folds `0.5·g·t·(t−1)` so the arc is aimable). The twin engines fire
  staggered flame curtains leftward (`engine.gap 96`, `fire 46`, phase 43,
  rows 104/150): a burning mount ERASES any player shot inside its band
  (`% gap < fire` — no clank, the curtain eats it; the flame never bites the
  pilot), and row 104 is the eye's own row, so the bulb hides behind its own
  curtain — the shield window is drawn last, over the face. Four brow
  turrets (rows 70/92/114/136) fire on `fireGap(gs, gap + i·23)`, phase
  `i·37` — zero rng, three spellings of the same cadence law. The bomb is
  the trade: `bl.ws` one-shot, a blast bites the eye whatever the spout
  says (`bombChip` 5, `warshiphurt`, flash 4) against the bullet-tier
  grammar; a bomb kill sets `dyingT = 240` + score + clears bullets/missiles.
  Death is the 240-tick boom-train mirroring the cyst's, then the handoff —
  `gs.warship = null`, `startLeg3Alt` on the hidden road ('leg3alt') or
  `startLeg3` ('leg3'), both releasing camLock. The 3600-tick timeout is the
  Cyst's deal again: +10,000 and a 1-UP (`warshiptimeout`/`1up`) for the
  pilot who ground instead of killed. Eye hp `round(6 · hpMul)` — 6 at
  loop 1, 8 at the cap — kill pays 2500. Zero rng in the boss's own step
  block: every mark is tick arithmetic; the hash mixes presence, hp, the
  spout phase, both engine/turret clocks and `dyingT`. The autopilot needed
  no new equipment: it stations at `warship.x − 80`, tracks row 104, and
  kills on the charged vulcan — measured on both roads, all six seeds, at
  the cap. Recorded gap: the arcade's route-around-the-ship framing survives
  only as the face-plane geometry — this is a standing duel at the hull's
  clamp (`x − 24`), not a corridor ride, and the eye keeps one form (no
  second phase, no exposed-core sequence; the death train stands in for the
  original's multi-part destruction). Harness: 27 new laws (gate both roads
  + arrival event, plant
  marks, the spout cycle's three transitions, droplet gravity, turret
  cadence at fireMul 1 and 1.24, engine-shield erase, tier grammar, shut
  clank, hull clamp, timeout both roads, kill + death-train handoff,
  determinism two-run hashes + stateHash coverage, death pause, static
  wiring, the 12-run water, the cap water) and the loop-0 pins unchanged.

- **The Compiler (#11116 stage 3) is the hidden road's escalator — the
  taken road's leg-3 gate past loop 0.** The roster's third design: where
  the loop's leg 2 wears the Warship on BOTH roads, the loop's leg 3 on
  route 1 wears the stack — `startCompiler` pins the face plane at
  `camX + COMPILER.face` (224), a graphite-green column of three segments
  (top rows 34–92, mid 98–154, belly 160–210, hearts 5/5/6 · hpMul). The
  curtain law holds: route 0's leg 3 is still Dobkeratops at EVERY loop and
  loop 0 keeps each road's own fight — the Compiler is the taken road's
  escalator, nothing more, and the handover still wakes the wound beyond
  (#9199). Two doors drift on their own cabinet clocks — the top's lid
  (closed 100 → opening 26 → open 140 → closing 26) and the mid's vent
  (130/26/120/26), phase-offset by the cycle lengths so the two never sync
  and never hand a free window; the opening is the telegraph, the open IS
  the only door (shut plating rings the shot away and eats it whole). While
  the lid runs, the open disc coughs an aimed round every `fireGap(52)`
  ticks at speed 1.3 — straight at where the hull IS. The belly is a
  close-range law, the strategy book's "get close and unload everything":
  the plating only bleeds within 130 px of the face — and #8117's tail-worn
  shell widens the window to 180 (the flip-pod made geometry; 200 is out
  even worn). Four side cannons (mid rows 108/144, belly rows 172/198) keep
  the Warship's turret grammar — authored cadences, fixed phase offsets,
  zero rng. The tiers are the strategy book's on the open doors: red Helix
  3, charged beam 2, stream/lance 1, the wave clanks. The final core —
  exposed the tick top AND mid fall, the belly order-free — answers to
  charged bites alone ("destroyed by a charged shot from the front"): the
  stream and the wave spend themselves, charged 2, red 3, the lance 2 by
  construction. Kill pays 2500 into the 240-tick cascade, then
  `startBeyond` hands the run to the wound (`dobk.beyond = 1`); the
  3600-tick timeout pays +10,000 and a 1-UP and hands over exactly as a
  kill does. The bomb is a different verb again: it bites the stack's FIRST
  STANDING segment whatever the door or the range says (`bombChip` 5, top →
  mid → bottom), and the core is EXEMPT — a bomb is not a charged shot.
  Each segment pays 1500 as it falls and the fight goes on. Zero rng in the
  whole fight: every mark is tick arithmetic on the spawn's own counters;
  the hash mixes the stack's presence, its parts' hp, both doors' phase
  indices and the death train — the pins moved with the hash (the presence
  mix turns whether it stands or not), the flight did not move with the
  fork (byte-identical at every pin tick, stream-probed). `compilerY` is
  exported so the law rig reads the same line the autopilot flies: the open
  door's row first, else the belly's gun row, else the core's row, else
  neutral mid-field. The stack is a barrier, not a grinder: the hull clamps
  short of the face (`x − 24`), and the death pause is mercy — the
  cabinet's clock waits while the hull burns. The autopilot needed no new
  equipment: it kills the stack on all six seeds at tick 726, purse exactly
  7000, and podless at the cap (tick 759) — winnable without the pod by
  construction. Harness: 39 new laws (slot both roads × loops, arrival,
  plant state, lid + vent cycles, turret cadence + rows, the disc's aimed
  answer, door tiers + shut clank, the vent door, the close-range law +
  #8117 widening, the core cascade + charged-or-nothing, kill + handover,
  the segment purse, the bomb's first-standing bite + the core exemption,
  timeout, death-pause mercy, the barrier clamp, determinism + hash
  coverage, the compilerY lanes, static wiring, the six-seed water and the
  cap water) plus the MUTANT #8493 pins re-recorded with the compiler's
  presence mix, and a `TO COMPILER` DebugKit fixture (loop 1, route 1 — the
  stack takes the gate at one press). Measured: 627/627.

- **Bellmite (#11116 stage 4) is the finale approach — the heart's guard.**
  The roster's fourth design: at the cap (`gs.loop >= RAMP.cap`, cap 3) the
  leg-3 approach stops being the road's gate — `startBellmite` plants the
  guard in the locked field, and its fall opens the chain: route 0's
  handoff plants `startDobk` (the final heart, #7372 item 4 intact), route
  1's plants `startCompiler` (the escalator). The loops 0–2 streams stay
  byte-identical. The mass is no face-plane: it roams the field erratically
  — composed sines plus a modular stair on the spawn clock `bm.roam`
  (anchor 200/120, radii 88×58), never repeated in the fight's length, zero
  rng — and `bellmitePos` is the one source of truth the collision law, the
  autopilot's lane and the draw layer all read. The drift (220 ticks)
  looses a sparse aimed round every `driftGap` 64 at speed 1.3 (fireMul
  scales), then the coil (46): the roam clock HOLDS — the mass freezes
  mid-roam, the nucleus flares white with a crosshair tell and the five orb
  sockets charge. The freeze is both the telegraph and the punish window.
  The burst (90) looses an authored 5-round fan (0.16 rad spread) every
  `burstGap` 18 at speed 1.75 — faster than the tank's 1.35 fan, the "fast"
  law — and the orbs ride the ricochet grammar (`bounce: true`, DOBK's own
  law: the rails fold them and the autopilot folds its predictions through
  the same bounce). Past half the pool the core races (the BEYOND
  precedent): coil 30, cadences 12/44, path frequencies ×1.35 — jerkier,
  same authored shape. The timeout (3600 ticks) pays 10,000 and a 1-UP and
  hands over exactly as a kill does; the kill pays 2500 into the cascade.
  Flesh law is DOBK's: the hide bleeds anywhere on the body, no range gate,
  and the tiers are the strategy book's — red Helix 3, charged 2,
  pod/laser/stream 1, the wave clanks. Contact kills the hull in both seats
  (`killShip` reason `bellmite`, the wing its own). The autopilot needs no
  new equipment: it rides `bellmiteY` (the core's row — exported so the law
  rig flies the same line) and commits to the safe row nearest it only at
  `lane.risk <= 18`. The hash mixes the guard's presence, its hp, its phase
  and the death train — the pins moved with the hash (the presence mix turns
  whether it stands or not), the flight did not (byte-identical at every pin
  tick, stream-probed; only the `bellmite:null` key differs). Harness: 31
  new laws (the guard on both roads + loop 0 and the below-cap curtain, the
  arrival, the plant's anchor, the phase cycle + the coil's held clock, the
  roam's bound, the orb fan + ricochet, the enrage on the half tick, the
  tiers, the contact bite, the timeout + death train on both routes, the
  purse, determinism + hash coverage + the absence key, the death pause,
  the cap water on both roads, the static wiring, the autopilot's row) plus
  the #7372 chain re-pointed at the guarded gate (guard on field → guard
  falls → heart walks) and a `TO BELLMITE` DebugKit fixture (loop 3 — the
  guard takes the approach at one press). Measured: 657/657.

- **Dops Rush (#11116 stage 5) is the loop's leg-1 gate on BOTH roads.**
  The roster's fifth design: at `gs.loop >= 1` the opening stage's scroll end
  stops being the Phase-1 maw and becomes the WAVE — `startDops` plants ten
  hulking cubes on authored drop columns (`DOPS.cols`, a hand-laid rhythm the
  player learns — the source's own basic strategy: "learn the patterns"), and
  their fall opens the chain exactly as Phase-1's always did: `startLeg2` on
  the straight road, `startLeg2Alt` on the taken one, with the #8493 fork
  turning at the cascade (route 0's portal opens; the taken road is never
  re-offered). Loop 0 is byte-identical — the gate only re-fires at
  `loop >= 1`. The fight is the strategy book's three-beat clock, zero rng:
  the **drop** (the entrance IS the drop — each cube rides its column down
  from above the canvas at `dropSpeed` 1.6, one cube per `fireGap`-scaled
  beat, the #11105 grammar), the **dance** (composed sines around the column
  point, per-cube phase from its index — the Bellmite roam's grammar; the
  kill window), the **turn** (the white flare + compression — DOBK's
  telegraph law, the tell AND the last window: the cube's position HOLDS),
  then the **hunt** (the cube walks into the nearest hull's column at 0.85 —
  "every dop is destroyed before it moves past you and becomes a threat":
  contact is the penalty for a missed window). The cubes' hearts are
  `round(2 · hpMul)` — 2 at loops 1-2, so the strategy book's law holds
  exactly (one charged shot each), 3 at the cap (the original's own loop
  law: "enemies take more hits"). Tiers are DOBK's flesh law (red Helix 3,
  charged 2, pod/laser/stream 1, the wave clanks); the bomb one-shots the
  soft body (`bombChip` 5); contact kills both seats (`killShip` reason
  `dops`, the wing its own). A cube pays 400; the wave clear pays the
  gate's 2500 into the cascade; the 3600-tick timeout pays 10,000 + a 1-UP
  and hands over exactly as the clear does (the Cyst/Warship/Bellmite
  precedent). The death train rakes the field where the cubes stood, then
  the handoff. Zero rng by construction: columns, rows and every clock are
  tick arithmetic on the spawn's own counters. The hash mixes the wave's
  presence, the cabinet's clock, the purse count, every cube's x/y/hp/beat/
  dance/flare clock and the death train — the pins moved with the hash
  (stream-proved byte-identical flight at every pin tick; only the
  `dops:null` key differs). The autopilot needed no new equipment: it rides
  `dopsRow` (the oldest kill-window cube's row — exported so the law rig
  flies the same line) and commits at `lane.risk <= 18`; hunters are cut down
  head-on as they walk into the ship's own column. The water: it clears the
  wave on both roads, all seeds, at tick 1073, score exactly 6500. Recorded
  gap: the strategy's Stage-6 TERRAIN — the wall-hugging stage enemies and
  the thin-wall/gap geometry — is not built: the engine's gate grammar clears
  the field at the lock, so the hunt phase carries the threat instead (the
  strategy book's own "becomes a threat" law), and the safe spot translates
  as row alignment left of the drop columns — the stream rides the rows into
  them. Harness: 33 new laws (the slot on both roads + the loop-0 and cap
  curtains, the arrival, the plant's columns + hearts at the loop and the
  cap, the drop staircase + the loop-tightened beats, the three-beat clock's
  marks, the dance's bound, the turn's held position, the hunt's closing
  distance, the tiers, the one-charged-shot law + the purse, the contact
  bite, the wave clear + fork + handoff on both roads, the timeout + purse +
  handoff, determinism + hash coverage + the absence key, the death pause,
  `dopsRow`'s two readings, the eight-run water, the static wiring) plus the
  #2901 loop-handback law re-pointed at the wave (the dread the loop hands
  back is cold by construction — the heat reset is void where Phase-1 no
  longer runs), the #8493 pins re-recorded with the stream-prove, and a
  `TO DOPS` DebugKit fixture (loop 1 — the cubes take leg 1 at one press) +
  the `dopsHp` knob. Measured: 690/690.

- **Bronco (#11116 stage 6) is the second road's clear — the roster's last
  stage.** The road's end stops being a bare `stageClear`: leg 4's scroll end
  answers with `startBronco` — the camera locks where the send-off ended, the
  field filters, and the mass stations at `BRONCO.homeX` (185, the roster's
  grammar). Route 0 never sees this door (`startSecondRoad`'s one call site is
  the taken road's). The fight is the source's five signatures (shmups.wiki
  R-Type/Strategy, "Boss: Bronco"), zero rng: the **yellow trash chutes** rain
  the authored columns between the hulls' station and the mass — chaff, any
  stream pops it (+100, "most of the trash that falls will be destroyed by the
  bit"); the **large green boxes** ride a wider net that INCLUDES the station's
  own column ("hope none of them fall directly from above you later in the
  fight") — the one exception, invulnerable (shots pass through whole), the
  brain's X-dodge is the answer; the **speed-up** — the trash gap shrinks
  84→30 and the box gap 300→120 on the elapsed clock ("the falling of the
  trash speeds up the longer the fight goes"); the **shutter** runs the
  roster's beat (hide 150 → flare 30 → open 150, first flare at 90) — damage
  ONLY while open, DOBK's flesh tiers (red Helix 3, charged 2, f/l 1, vulcan
  0→clank), the shut hide turns the stream aside (the Warship's law); and the
  flare's beat spits an **aimed 3-fan** at the hulls ("all trash and bullets
  will either sail past you or die to your force pod" — the plug and the
  shield eat them, the safe spot's own law; no ricochet — the bounce is
  Dobkeratops'). The mass's hearts are `round(10 · hpMul)` — 11 at loop 1, 14
  at the cap. Contact kills both seats (`killShip` reason `bronco`, the wing
  its own — the body law carries; the wing's subject is the mass, not the
  rain, whose chaff its own cover fire shreds first). The fall pays the
  road's 3000; the death train rakes the field, then `stageClear` — the door
  #9596 opened, now earned. The give-up law: the roster's 3600-tick clock run
  out and the boss gives up — the road clears exactly as the fall would, NO
  bonus (the source names none; the safe spot's own payoff). The strategy
  book's law rides the send-off: "there is always a bit to collect before the
  boss" — the `bcap` is the road's last offer (775 < STAGE_END4). Zero rng by
  construction: columns, schedules and every clock are tick arithmetic on the
  fight's own counters. The hash mixes the fight's presence, the cabinet's
  clock, the speed-up counter, the hearts, the beat, both spawn counters and
  every shred's and box's y — the pins moved with the hash (stream-proved
  byte-identical flight at every pin tick; only the `bronco:null` key
  differs). The autopilot rides `broncoRow` (the authored row — exported so
  the law rig flies the same line; the row never moves, the stream pre-aims
  the next window), holds at `lane.risk <= 18`, X-dodges the green boxes (the
  one hazard that reaches the station) and never boards the mass; the wing's
  risk field reads the rain and the flesh too. The water: it kills the mass on
  every seed of the loop AND the cap (12/12, ~350 ticks — the honest kill is
  the plan, the give-up the safety net). Harness: 44 new laws (the slot +
  arrival + the door's one call site, the plant + hearts at the loop and the
  cap, the per-tick clock, the shutter's beats + the aimed non-bouncing fan +
  the first shred on the flare's beat, the death pause, the tiers + the vulcan
  clank + the shut-hide and flare clanks, the chaff on any stream, the box
  pass-through, the chute columns + the box net, both ramps, the floor + the
  fall rates, the three bites with their causes + the wing's carry + the
  train's mercy, the fall's purse + train + clear, the give-up + no bonus +
  its speech, determinism + hash coverage, the row + the autopilot wiring,
  the twelve-run water, the static wiring) plus three mutants (shutter-blind,
  chaff-armored, clock-dead — each proven RED by hand), the #8493 pins
  re-recorded with the stream-prove, and a `TO BRONCO` DebugKit fixture
  (loop 1 — the mass takes the road's end at one press) + the `broncoHp`
  knob. Measured: 734/734.

## Honest gaps (S5+)

Scout notes (SCOUT R-TYPE rotation #49, #13473, slot c, 2027-01-02): played
as a player on both form factors and held every surface against the cabinet
and ART.md. Desktop (1280x720, real keys): attract dwell (the demo flies
itself, tick 0->53), the 8-way probe answered both axes from held up+right,
a ~165 s organic run (final 34,700, 11 deaths: the #7982 teach-curve opening
pocket again, lives 3->0 by s=11) with the wing carrying the dead seat
(#8757) through PHASE-1's maw cycle (closed->open->core-0 in ~1 s of wing
fire), LEG 1->2 at s=42, the TWIN cores melting 8/8->0/8 and the enraged
survivor whittled 8->7->6 as the wing hunted the vents (#2835), BITPODS on
leg 2, three #7717 continue windows taken by the driver's keypress with the
bank refilled; zero pageerrors. The pod leg walked the cabinet's signature
mechanic with real keys on a warded, cleared field: the blue capsule
captured at the nose (the setup fixture standing in for a lane drift), the
second capsule climbing the ladder (#9855), WEAR turning the shell to the
tail (#8117 — the probe read the mount flip), deploy streaming it out to the
edge park (#7372/#10963) and the recall bringing it home; zero pageerrors.
Phone (390x844 + 844x390, trusted CDP touch): tap-to-start into play on both
fits, d-pad quarter-taps weaving, 476/422 FIRE taps, leg 2 reached on both
(19,400 / 21,000), the verb pad boxed at both fits; zero pageerrors on every
leg. The shots were held against the look page: the marrow-umber colony, the
steel orbit and the chunky R-7C read at play distance, and enemy fire is
bright cyan on dark ground everywhere it was met.

No new anomalies: every state this run met was a documented law on first
sight — the teach curve (#7982), the wing carry (#8757 / #2980), the
continue window with its leg-at-head reopen and bank refill (#7717), the
TWIN's staggered gape and its enraged survivor (#2835), the pod's attach /
ladder / WEAR / deploy / park / recall journey (#7372 / #8117 / #9855 /
#10963), and the pinned #9183 / #9238 phone fits. The tail-worn shell's
backward crystal bolt is check-pinned (#11790); its empty frame on the
scout's shots is geometry — a shell at the left edge looses behind the
screen — not a missing draw.

Found 0: every surface answered on both form factors vs the cabinet.

Scout notes (SCOUT R-TYPE rotation #48, #13357, slot c, 2027-01-02): played
as a player on both form factors and held every surface against the cabinet
and ART.md. Desktop (1280x720, real keys): attract dwell (the demo flies
itself, tick 0->53), a ~165 s organic run (final 37,600) — the #7982
teach-curve opening-pocket deaths again (lives 3->0 by s=8), the wing
carrying the whole run seat-one-down (#8757: PILOT OUT on the HUD while the
CPU seat fights on), PHASE-1's maw fell open->core-0 inside ~2 s of wing
fire, LEG 1->2 at s=42, the TWIN fortress melted 8/8->0/8 three times as
the wing hunted the vents, three #7717 continue windows taken by the
driver's keypress — the bank refilled each time — and BITPODS on
leg 2; zero pageerrors. Phone (390x844 + 844x390, trusted CDP touch): tap-to-start
into play on both fits, d-pad quarter-taps weaving, FIRE taps flying the
stream (491 and 422 taps), leg 2 reached on portrait with the bank intact
(20,150, lives 3), landscape ended on leg 1 (17,150, lives 0); the full
verb pad (WEAR / THROW / BOMB / POD / FIRE) boxed at both fits; zero
pageerrors on every leg.

No new anomalies: every state this run met was a documented law on first
sight — the teach curve (#7982), the wing carry (#8757 / #2980), the
continue window with its leg-at-head reopen and bank refill (#7717), the
bomb purse's continue refill (#8854), and the wing's vent-hunt melt of
the dreads. The hi-score was checked in the shell too — it lives in
localStorage (`r-type:hiscore`, the shell's HS_KEY) so a player's record
survives the reload. The portrait field's black band above it and the
landscape's side-mount are the pinned #9183 / #9238 fits, not gaps.

Found 0: every surface answered on both form factors vs the cabinet.

Scout notes (SCOUT R-TYPE rotation #47, #13188, slot c, 2027-01-01): played
as a player on both form factors and held every surface against the cabinet
and ART.md. Desktop (1280x720, real keys): attract dwell, a ~150 s organic
run (final 48,200) — the #7982 teach-curve opening-pocket deaths again
(lives 3->0 by s=8), LEG 1->2 at s=42, LEG 2->3 at s=79, STAGE CLEAR at
s=108 with the loop restart at s=110, four #7717 continues taken by the
driver's keypress, DOBK on the field at s=98, and the wing carrying the
dead seat at the run's end; zero pageerrors. Phone (390x844 + 844x390,
trusted CDP touch): a 75 s touch-only run on each leg — tap-to-start
through the #8732 rotate card (portrait: the card stands over the attract
face, the tap-through answers it and the card leaves), d-pad quarter-taps
weaving, actzone FIRE taps flying the stream, leg 2 reached on both legs
with ~20,000 on each; zero pageerrors on every leg.

Four anomalies were chased to ground and all four closed as design,
documented behavior, or harness — recorded so no later round re-hunts
them. (1) The run-end frame reads as stuck (PILOT OUT, frozen camera at
camX 900, score still climbing, screen still play): that is the documented
wing-carry state, not a hang — the HUD only wears PILOT OUT while the wing
lives (art.js #8757's pairing) and seatsGone rings gameover only when both
tickets burn; a fresh instrumented re-run dumping the full sim snapshot
never reached the state, and the same play path exited to the cabinet's
continue card at t=127 s. (2) The black slabs floating mid-frame: #12073's
MIDRIDGE horizon chain — field y 112-132, the lane's own horizon, dark
marrow by law so nothing can be mistaken for collision geometry (#2938);
the stubs riding some of them are the chain's spires. (3) The riveted
green-cross crates beside them: the loop's Dops Rush cubes (#11105) —
plate, cross seam, corner hazards, all authored; the hanging threads are
#8404's vein-ribs and the grey columns the @300 floor slab (#8024).
(4) "? does not pause": a driver artifact — a synthetic '?' carries no
shiftKey, so code stays 'Slash' and the game's Question mapping never
fires; on the real keyboard path Shift+Slash wears the ops card, freezes
the sim, and the second press resumes, and a bare '/' does not pause.

Found 0: every surface answered on both form factors vs the cabinet.

Scout notes (SCOUT R-TYPE rotation #46, #12975, slot a, 2026-12-31): played
as a player on both form factors and held every surface against the cabinet
and ART.md. Desktop (1280x720, real keys): attract dwell, a 150 s organic
run (56 samples, final 32,250) — the #7982 teach-curve deaths in the opening
pocket again (lives already 1 at s=4, ->0 by s=9), a 1UP at s=71 crossing
20,000, two continues at s=84 and s=134 (#7717's window, taken by the
driver's weave keypress), leg 1->2 at s=42 with portal/route reading 0
throughout (#8493's fork opened at the gate and expired between the sparse
samples — the main road, cabinet-faithful), and the wing carrying the dead
seat to 32,250; zero pageerrors on every leg. The fixture tour spawned all
eight capsules (weapon/force/bit/double/speed/options/half/missile) and
glanced each legible, plus the missile lane (msls 6, wave at spd 2) and the
bomb spend. Phone (390x844 + 844x390, trusted CDP touch): tap-to-start into
play on both fits, all ten chips boxed in play and hidden at attract by
design, scores climbing through the walk; zero pageerrors. Touch controls
proven live: a dpad-right hold moved the hull +100 px screen-relative on both
legs, and a FIRE touch dispatched the synthetic Space press/hold/release the
game answers — the +1 volley per hold is #9087's law (the press fires one
stream volley, the sustained hold drinks in silence charging, the release
fires the charged round), confirmed by a trusted 1.2 s keyboard hold
producing no stream either. Music: silent at attract (#3018's law), playing
in play (track rtype, context running).

Five anomalies were chased to ground and all five closed as design or harness
— recorded so no later round re-hunts them. (1) The chip walk's bullets: 0 on
every phone chip: a driver field bug, not a game gap — probe bullets is
gs.bullets.length, ENEMY fire, zeroed by the walk's own
setup({clearEnemies: true}); player fire lives in gs.shots/msls, and the
portrait screenshot shows the shot stream in flight. (2) Lives 0->3 twice:
#7717's arcade continue window taken by the driver's weave keypress; the 0->1
at s=71 is the 1UP threshold, not a respawn law. (3) Leg 1->2 reached with
portal/route 0 throughout: #8493's fork expired between sparse samples — the
main road was taken, cabinet-faithful. (4) Attract silence: the audio-unlock
artifact over #3018's attract-silence law; play sings (verified by probe).
(5) FIRE hold yielding only +1 shot: #9087's press/volley/charge/release
law, not a dead button — the synthetic keys were seen dispatched by the pad,
and the trusted-keyboard control proved holds never stream by design. Also
noted: round 45's phone legs were dead data — that driver report was a
407-byte crash dump (window.__rTest.state is not a function) — so round 46
is this title's first valid phone verification.

**found: 0** — every surface walked answered on both form factors; nothing
player-visible missing against the cabinet.

Scout notes (SCOUT R-TYPE rotation #45, #12730, slot a, 2026-12-31): played
as a player on both form factors and held every surface against the cabinet
and ART.md. Desktop (1280x720, real keys): attract dwell, a ~100 s organic
run (the #7982 teach-curve deaths x3 in the opening pocket again — lives
3->1 at s=6 and ->0 at s=10, the same pocket rounds 43/44 recorded), then
the CPU wing carries the run on to 31,000 by s=105 with the dead seat
reading PILOT OUT, zero pageerrors on every leg. The verb sheet on a living
hull answered every entry: WAVE put a ten-shot evenly-spaced line downrange,
the missile lane flew homing rounds with trails at speed 2, THROW lifted the
docked pair to fly 2, WEAR turned the shell tail-ward, BOMB spent with the
burst on screen, and the eight-capsule roster (weapon/force/bit/double/
speed/options/half/missile) each spawned and read at a glance. Phone
(390x844 + 844x390, trusted CDP touch): the ten chips live in play and stay
hidden at attract by design; both fits held; zero pageerrors.

Four anomalies were chased to ground and all four closed as design or
harness — recorded so no later round re-hunts them. (1) PILOT OUT at lives 0
with the score still climbing: seat one's pilot is out while the CPU wing
(seat 2, the default co-op seat) keeps flying and scoring — the documented
continue, not a stuck game. (2) opts 2->0 within ~2.4 s of THROW on a
cleared field: the disposable-throw law already recorded here and in
sim.js optDrones — flying drones are spent on enemy ram, hard-target strain
and horizon exit. (3) The setup capsule label lagging its pickup by a
sample: a harness read lag; the gold capsule and its label read on screen
the instant the pickup lands. (4) The landscape stick riding over the
playfield: #3986's landscape height-leg draws its row over whatever is
above it — the accepted overlay zone, not a layout break.

**found: 0** — every surface walked answered on both form factors; nothing
player-visible missing against the cabinet.

Scout notes (SCOUT R-TYPE rotation #44, #12590, slot a, 2026-12-30): played
as a player on both form factors and held every surface against the cabinet
and ART.md. Desktop (1280x720, real keys): attract dwell, a ~100 s organic
run (the seat taken from the autopilot, #7982 teach-curve deaths x3 in the
opening pocket, the arm cycling VULCAN->LASER->VULCAN on live caps, LEG 1->2
at 43 s, final 24,700 over 1,506 sim iterations, zero pageerrors), then the
verb sheet on a living hull: POD deployed to the nose mount and recalled,
WEAR turned the shell tail-ward, BOMB spent 3->2 with the burst on screen,
the PHASE-1 gate filled the right screen at station (six stand-off samples
read closed:7 — the gape window is short against a half-second sampling; the
cycle law stays owned by round 43's gate certification and rtypecheck's
pins, not re-hunted), and the '?' ops card on a hardware-shaped Question
keydown — the card reads (verbs, sound, route line) and '?' resumes.
Phone (390x844 + 844x390, trusted CDP touch): the pad carries ten chips
live in play — the 100x100 d-pad plus FIRE/POD/THROW/WEAR/BOMB — and every
one answered on a guaranteed-live hull: a d-pad touch flew the hull
(y 120->55), POD deployed and recalled by tap, THROW hurled the pinned pair
(docked 2 -> fly 2), WEAR turned the shell, BOMB spent 3->2 with the burst,
and landscape 844x390 kept all ten chips with the run live. OPTIONS settle
with the right field: the throw moves opts/optsDocked/optsFly (2 docked ->
2 flying on both form factors) — msls is the missile lane and reads 0 on a
cleared field, which is why a first pass misread the throw as a no-op.
Four anomalies, all driver artifacts, each closed with a confirming probe:
the first fixture tour no-opped every verb because it ran against a stale
seat (setup() returns false off-play once the hull died between samples —
the re-seated tour answered all of them); the first phone leg dumped its
chip list at attract, where the pad is hidden by design (zero chips, hence
"dpad MISSING", hence no movement touches in its run) and tapped its verbs
on a dying hull (lives=0, where verbs are ignored — the live-hull leg
answered all five); the throw was read through msls on both legs (the field
mix-up above); and the first phone driver died on page.setViewport, which
this puppeteer does not have (the repo's drivers use setViewportSize).
found 0: nothing player-visible is missing against the cabinet — record-only
PR per the round-43 precedent (#12463), exactly two files.

Scout notes (SCOUT R-TYPE rotation #43, #12457, slot a, 2026-12-29): played
as a player on both form factors and the whole campaign, then held every
surface against the cabinet and ART.md. Desktop (1280x720, real keys): attract
dwell, a ~90 s organic run (the #7982 teach-curve deaths x3 in the opening
pocket, PHASE-1 closed 12→gape, LEG 1→2 at 51.6 s, PHASE-2 cores 8/8→0/0,
continue x2, the 20 k score 1UP, final 29,000), then a live-sheet tour that
answered every boss, verb and fx on a living hull. Phone (390x844 + 844x390,
trusted CDP touch): both fits certified (#9183/#9238), the pad chips dumped
live — BOMB spent 3→2→1, the POD deployed and recalled, the THROW launched.
Four legs were new this round. The campaign arc, end to end on one fixture
seat (toBellmite + dobkDie): the ending rose at fin 32, the card held at fin
126, the ride home ran, and the cabinet returned to attract at fin 991 — the
FINALE constants (180 clear + 360 home + 360 card + 90 hold) hold exactly.
The duelist's full ritual on a coopOff seat: it hunted at the 110 stand-off
firing aimed darts every ~110 ticks, wound up at e.t 260, dashed, and swept
off the screen — zero rng, exactly as written. The '?' ops card: a
hardware-shaped Question keydown froze the sim with the card up, and Enter
did not resume — by design, the card closes on '?' or the Resume button. And
a real-keys Dobkeratops fight with no invincibility: vulcan taps brought the
walker 26→0 in ~5 s while the snake tenant came out (snakeExt 0.3→1→0); zero
deaths, zero pageerrors on every leg.

Three anomalies were chased to ground this round and all three closed as
probe artifacts — each with a confirming probe, recorded so no later round
re-hunts them. (1) The duelist "vanished" mid-hunt at ~2 s, well before its
commitAt 260: the CPU wingman shot it down. setup() without coopOff leaves
the demo seat's wing on duty — wing live, ten vulcan rounds in flight with no
keys held — and the score paid +300, DUEL.score, at the exact sample the
hunter disappeared. DUEL.hp is 2 ("soft, but two vulcan pays — it is a
fighter, not chaff"), and a fighter that can be shot down is the design; the
coopOff seat runs the whole ritual untouched. (2) The ship drifted right at
exactly scroll speed with no keys held: the left-edge clamp caught it —
measured, screen 15→5→2 pinned while world x tracked camX tick for tick. The
crush law (crushX 4: "this close to the left edge and the world kills you")
would fell a real player parked there; the fixture's invincibility is the only
thing standing between that seat and the crush. (3) '?' did not freeze the
sim: the driver's press('?') is a Shift+Slash keydown without e.shiftKey, so
the handler never saw a Question — a hardware-shaped dispatch freezes, the
card reads, and the resume law holds.

**found: 0** — every surface walked answered; nothing player-visible missing
vs the cabinet. Ruled out by play this round, recorded so round 44 does not
re-hunt: the stick feel (constant-velocity — round 42), the HUD under full
gear load (round 29's no-fusion law), the phone fits (#9183/#9238 certified,
both legs seated and firing clean again), the banner backing plus the
juice/sound audit (#12073 owns both — not duplicated), the teach-curve deaths
(#7982), the dark seat/carry/1UP (#2980), the continue window (#7717), the
HI row (round 40), and the gate-banner tail (round 42, shipped).

Scout notes (SCOUT R-TYPE rotation #42, #12329, slot d, 2026-12-29): played
as a player on both form factors, then held every surface against the cabinet
and ART.md. Desktop (1280x720, real keys): attract dwell over the living
colony, a ~90 s organic run (the #7982 teach-curve deaths x3 in the opening
pocket, the wing carry at lives 0, PHASE-1 closed 12→gape, LEG 1→2 at 42 s,
fortress cores 8/8→0/0, LEG 2→3 at 87 s, final score 25,750), then a clean
per-entry tour on a reloaded seat — colony, PHASE-1 maw open, PHASE-2 vents,
Dobkeratops walk/whip/snake, the taken road's bridgehead, Dops, Bellmite,
Compiler, Bronco, the wound beyond the gate — and a tick-delta feel read on a
fresh leg 1: 2.1 px/tick horizontal, 2.0 vertical, constant — the cabinet's
own stick, no acceleration to mistake for lag. Phone (390x844 + 844x390,
trusted CDP touch): tap-to-start seating onto play in both fits, the d-pad
held on both axes, the FIRE chip tapping (12 rounds in each fit), zero
pageerrors on all legs. The find: **the gate banners were announcing
themselves into the mass they name.** Round 40 moved the voices under the
field (the correct trade); the sin it named and left — a hull crossing a few
glyphs for a beat — turns out to be the whole message when the hull *is* the
announcement: WARNING : DOBKERATOPS spans x 80..240 and the planted walker's
face holds x=188, so the name lost its last third for the entire 170-tick
voice. Measured, not guessed: on the unfixed build the ember glyph columns
stopped at x=187 — one pixel before the face — across four bright-phase
samples (tailGlyphs=0). Shipped: an over-pass (`bannerGroundOver`, art.js)
redraws the active main banner clipped to the announcing mass's own rect —
the walker/gate/wound hull and the PHASE-2 fortress wall — after the last
sprite, inside the shake translate; the message reads over its subject, and
nowhere near that rect does a sprite stop painting over the glyphs, so
#11993's under-field law survives everywhere else (its law re-ran green in
the same suite: glyph=0 over the hull box). The lines themselves moved to
one decision (`mainBannerCenter`) so the two passes can never disagree about
which voice is up, where it sits, or what colour it wears. The law pins it:
rtypecheck samples the tail past the face while the voice is up (strip-gated
like #11993's, so an expired window can never pass vacuously) and requires
glyph pixels across the planted hull; fail-once run by hand both ways
(0 → 372), suite 753/753.
**found: 1** — the gate-banner tail eaten by its own mass; shipped this
session (#12329). Ruled out by play this round, recorded so round 43 does
not re-hunt: the stick feel (constant-velocity — the cabinet's own law); the
HUD under full gear load (rows read separated, no fusion — round 29's law
holds on a live seat); the phone fits (certified #9183/#9238; both legs
seated and firing clean this round); and the banner backing plus the
juice/sound audit (#12073 owns both — not duplicated).

Scout notes (SCOUT R-TYPE rotation #41, #12269, slot e, 2026-12-28): played
as a player on both form factors, then held every surface against the cabinet
and ART.md. Desktop (1280x720, real keys): attract dwell over the living
colony (tick 71→322, demo alive), a ~120 s organic run — the #7982
teach-curve deaths x3 in the opening pocket, the #2980 dark seat with the
wing carrying on, the 20 k score 1UP (20,400, lives 0→1), STAGE CLEAR
banners, LEG 1→2→3 with the road fork, the wingman's carry read at 26,450 —
plus a LIVE-sheet probe (invincible seat one, where the organic leg's dead
sheet froze its own reads): the orange-cap arm cycle VULCAN→LASER→WAVE→
VULCAN, the #9087 charge-and-price on the stream arms (charge 70 held, the
release loosed a charged round, meter back to 0), the PHASE-1 maw's
closed→opening→open→closing cycle with the core (hp 12) bleeding ONLY while
gaping, and every verb answered on a living hull — BOMB (purse 3→2, the wall
guns answering the burst), the FORCE cap docking nose, POD deploy and recall
with the wing's own pod riding, WEAR to the tail, OPTIONS (the duelist
entering), THROW, the M cap, the DOUBLE cap — plus the #11116 roster tour on
the same live seat: PHASE-2, Dobkeratops (hp 14, the whip telegraph cracking,
the snake tenant extending), the taken road's bridgehead (hp 24), the
Compiler's telegraphed doors, Bellmite, Dops, Bronco, the finale. Phone
(390x844 + 844x390, trusted CDP touch): tap-to-start seating onto play in
both fits, the d-pad held on both axes, the FIRE chip tapping, all five chips
(FIRE/POD/THROW/WEAR/BOMB) dumped live at their slots, no ROTATE card in
landscape, and the `SEAT 2 : WASD+F` hint row correctly hidden on touch
(art.js gates it on `!TOUCH`; the pause card's wording is touch-aware too).
Zero pageerrors on all five pages.
**found: 0** — nothing a player would call missing or wrong that the cabinet's
own law does not already own; every surface walked answered. Ruled out by
play this round, recorded so round 42 does not re-hunt: the opening pocket's
deaths (#7982, x3 again on real keys); the dark seat, the wing carry, the
fare and the 1UP (all #2980 law, read live); the pinned `charge:13` on an
organic run (a DEAD-sheet artifact — the frozen sheet keeps its meter while
the wing flies; the live probe climbs 0→70 and releases); the death-penalty
cascade read and the `__rTest.setup` screen gate (round 39's items 1–2); the
static gear row on an organic run (round 36's driver artifact — a run that
never chases loot measures a player who ignores it); the high score (the HI
row is live and localStorage-backed, round 40); and the banner backing plus
the juice/sound audit (#12073 owns both as an open QA polish pass — not
duplicated here).

Scout notes (SCOUT R-TYPE rotation #40, #11993, slot d, 2026-12-27): played
as a player on both form factors, then held every surface against the cabinet
and ART.md. Desktop (1280x720, real keys): attract dwell over the living
colony (tick 0->262), a 170 s organic run — teach-curve deaths x3 in the
opening pocket (#7982), dark seat + wing carry (#2980), the #2980 fare paid
at the 113 s loop, the 40 k score 1UP, LEG 1->2->3->loop, PHASE-1 + the fork
disc + PHASE-2 + Dobkeratops reached, score 52,200 — plus the music bed
observable across three tracks (rtype/rtype2/rtype3). Phone (390x844 +
844x390, trusted CDP touch): the ROTATE card answering to PLAY IN PORTRAIT,
tap-to-start, the dpad held as one thumb while the FIRE chip taps, the
WEAR/THROW/BOMB/POD chips dumped live and the BOMB spent on a tap, played
through a dark seat to LEG 2 in both fits. Zero pageerrors on all four pages.
The find: **the stage banners were the last layer over the field.** WARNING /
loop / bridgehead voices drew their glyphs after every sprite, so a hull
flying the centre band wore the banner's own letters on its canopy and a
FORCE capsule drifting there vanished behind them for the whole voice — the
one moment a player must read the field. Measured, not guessed: the hull in
the WARNING band carried 35 banner-glyph pixels per bright sample inside its
own 16x8 box under the old z-order, 0 after. Shipped: the banner now rides
under the field (right after drawBackground, inside the shake translate,
before every sprite; the attract card still owns the frame without it) — the
message reads against the dark sky and loot and threats are never eaten; a
hull passing over a few glyphs for a beat is the cheaper sin. The law pins
it: rtypecheck flies the hull into the band while the voice is up and counts
the banner's glyph colours inside the hull box, with a strip left of the hull
proving the voice is still up per sample so an expired window can never pass
vacuously; fail-once run by hand both ways (35 -> 0).
Ruled out by play this round, recorded so round 41 does not re-hunt: the
opening pocket's deaths (#7982 — two blind policies died there on both form
factors; the teach curve is law-measured); the dark seat, the wing carry, the
fare at the loop and the 1UP threshold (all #2980 law, read live); the
portrait letterbox voids (round 39's artifact 5 — the shipped fit class); the
static gear row on an organic run (round 36's driver artifact — the probe
carries no capsule field, so a run that never chases loot measures a player
who ignores it); and a missing high score (the HI row is live and
localStorage-backed — the Skyhook-class gap does not exist here).

Scout notes (SCOUT R-TYPE rotation #39, #11875, slot a, 2026-12-27): played
as a player on desktop and phone, then held every surface against the
cabinet's law book. Desktop (1280x720, real keys): attract dwell over the
living colony (tick 239→422), a ~110 s organic run — PHASE-1 at 33 s, the
fork's disc at 40 s, LEG 2 at 42 s, PHASE-2 at 62 s, the continue window
taken by a real key at 91 s, score 25,750 at the run's end with the wingman
carrying on lives 0 — plus the invincible fixture tour (colony, gear, force,
phase-1 closed and gaping, phase-2, Dobkeratops, the taken road, crawlers,
duelist) and two clean mechanics probes (bomb on a live ship, death law
read post-respawn). Phone (390x844, trusted CDP touch): the ROTATE card
answering to the first tap, the FIRE chip tapping and the d-pad zone held
through a run to score 12,550 and the wingman's carry. Zero pageerrors on
all five pages.
**found: 0** — nothing a player would call missing or wrong that the
cabinet's own law does not already own. Six surfaces this round stumbles on
are shipped law or driver artifacts, recorded so round 40 does not re-hunt
them: (1) the death-penalty probe is cascade-contaminated — a read during
the wreck cascade (`dyingT` 70 ticks ≈ 1.2 s) shows the DYING hull's gear
(the double arm, the attached pod) and reads like the cabinet's death
penalty is missing; the clean post-respawn read shows the law is in and
cabinet-exact (vulcan, spd 0, bits 0, pod gone — `killShip`/`respawn`,
sim.js:2360); (2) `__rTest.setup` returns false unless `screen === 'play'`
(index.jsx:1076) and `onDown` spends the first key at attract as start
(index.jsx:774), so a probe that skips `start()` measures nothing — the
"dead bomb" was the start key; (3) the bomb spends on the press (bombs 3→2
measured on a live ship) but the ring fades ~500 ms after birth
(`bombT` 24 + `bombFade` 6 ticks), so a late `blasts` read is 0 even on a
successful spend — the purse count is the truth (round 15's item-4 class
again); (4) the death penalty itself is shipped and cabinet-exact, not a
gap; (5) the portrait letterbox is the shipped fit class (the ROTATE card's
own PLAY IN PORTRAIT chip offers it); (6) the bit chain (nose/tail/flank
slots, four bits into the orbital shield) and the ship-side VULCAN→LASER→
WAVE cycle are the port's own look-page law (sim.js header, this README's
arm-cycle note), harness-owned — design language, not a cabinet gap.

Scout round 38 (#11790, slot d, 2026-12-26): played as a player on desktop
and phone, then held the frame against the cabinet's attach law. Desktop
(1280x720, real keys): attract dwell over the living colony, then a 200 s
organic chased run — PHASE 1 at 33 s, LEG 2 at 43 s, PHASE 2 at 99 s, three
continue windows taken by real keys, score 24,550 at the run's end — plus
the set-piece visits round 37's driver reached late (fortress, walker, the
road's bridgehead, Dops, Bronco, Bellmite, Compiler) and an invincible
mechanics probe reading the shot list directly. Phone (390x844, trusted CDP
touch): the ROTATE card answering to the first tap, the d-pad zone held as
one thumb while the FIRE chip taps, WEAR/BOMB taps, played through a real
death to LEG 2. Zero pageerrors on both legs.
The find: **the tail-worn Force never shot backwards.** The cabinet's law is
that the attached Force fires its special weapon *where the pod is attached*
— "allowing the player to shoot backwards" (shmups.wiki, R-Type). Our port
turned the shell around (#8117) and gave the worn end a defensive plug and
crush, but every crystal bolt still flew forward: the crawler that crawls in
from BEHIND — #8117's own words, "the one door the nose-worn Force cannot
answer" — could be answered by body-check alone, never by fire. The live
proof was in the run: a backward-fire scan over every shot in flight across
the whole 200 s leg read ZERO shots whose x ever decreased.
Shipped: the tail-worn shell (seat one and seat two alike) now looses its
crystal BACKWARD — `dir: -1` at birth off the tail edge, the silhouette
mirrored so the head leads the flight, culled past the camera's left edge the
way every stream dies past the right one. At the left clamp the worn shell
rides off-screen, so there the backwards stream is the cabinet's own dead
end; mid-screen it sails the full width and the mob from behind pays. Seven
laws carry it (744 → 751): nose dir 0, WEAR flips, tail dir -1 born behind
the hull, the bolt sails left, the backwards stream still kills a crawler,
WEAR back restores the forward stream, and seat two's wing wears the same
law. Mutant-checked: planting `dir: 0` turns three of them red.
The probe's lesson, again: the first mechanics read was contaminated by a
death (an attached pod burns with its pilot — the mount read `-`), and the
second was a sampling artifact (a backwards bolt lives ~0.3 s, so a single
late snapshot missed every one). The fix's own cull line was the third read:
born at `camX - 20` against a cull at `camX - 20`, the bolt died in its own
birth tick whenever the hull sat at the left clamp — measured, not guessed,
and the line moved below the worst-case birth.

Scout notes (SCOUT R-TYPE rotation #36, #11592, slot e, 2026-12-26): played
as a player on two live legs and held the frame against the cabinet. Desktop
(1280x720, real keys): a ~4 s attract dwell (tick 51→291) over the living
colony, then a ~200 s organic run — the opening pocket's deaths (#7982,
intentional), LEG 2 at tick 2574, score 41,350 at the run's end, three
continue windows taken by real keys and the purse refilled each time, the CPU
wing carrying the sheet through lives 0 (#2980's both-seat law), zero
pageerrors. Phone (390x844, trusted CDP touch): the ROTATE YOUR PHONE card
answering to the first tap, the pad's chips dumped live (WEAR/THROW/BOMB row,
the POD/FIRE action zone, the PAD·D-PAD toggle), FIRE taps + d-pad holds +
pod/wear/bomb/throw taps, played through real deaths to LEG 2 (score 22,000)
and one continue tap, zero pageerrors. Both sizes read clean at play distance:
the STAGE banners, the HUD row, the VULCAN chip and the B dots legible, the
pad's chips big under the thumb.
The audit's signal, and its refutation: **the gear row never moved in either
leg** (`weapon=vulcan, pod=none, bits=0` on every state line, capsules
visibly drifting), and an 8,000-tick held-fire sim-core probe read 29
capsule spills from broken crawler armour (#11466's spill, live in play)
with 11 taken — every one attributed to the CPU wing, the close-approach
samples lining each capsule's y up against the WING's y, never the ship's.
That read like the #2841 chase stealing the player's loot (the wing dives
when STRICTLY nearer, and its lane AI re-lanes onto loot lanes more often
than a playing human sits in one). Three measurements killed it. An A/B of
the chase law (a courtesy margin widening the tie to the ship) moved ship
pickups ZERO — 5 gear changes for the ship under both laws, the margin only
shuffled wing dives: a dressed-up no-op, reverted. Per-capsule attribution
at the ship-column crossing: the ship caught 100% of the capsules that
crossed its column while ALIVE (2/2), and every "lost" capsule had crossed
while the ship was down — the wing-carry windows of #2980's law, where no
seat-one hull exists to catch anything, which is the cabinet's own rule. And
the tell was in the drivers all along: neither leg's pad ever steered toward
a capsule (the desktop driver sought `capsules`, a field the snapshot never
carried; the organic pad only swept vertically), so the runs measured a
player who ignores loot and concluded the loot was unreachable. A player
who chases closes the loop — the gear bar moves. Found: 0. The lesson is
the probe's: a driver that does not play the loop makes a faithful loop look
broken — measure the reward loop with input that actually chases, and A/B
any fix before believing the story that motivated it.

Scout round 37 (#11635, slot d, 2026-12-26): both legs again — desktop real
keys (organic run to LEG 2, then the set pieces round 36 never reached: the
fortress fight, the walker, the road's bridgehead + Compiler, Bellmite, the
Dops gate on a clean field, Bronco, the finale fixture, eight gear pods,
seat-two drop-in, pause) and phone 390x844 trusted touch (tap-to-start, d-pad
zones steer, FIRE taps, continues to LEG 2); zero pageerrors. Found: 0 — the
scares were fixture leaks, a driver that never steered, and by-design juice;
the list stays empty.

Scout notes (SCOUT R-TYPE rotation #35, #11466, slot e, 2026-12-26): played
as a player on two live legs and held the frame against the cabinet. Desktop
(1280x720, real keys): a ~4 s attract dwell (tick 0→239) over the living
colony, then a ~165 s organic run — the opening pocket's deaths (#7982,
intentional), LEG 2 at ~75 s, score 36,350 when the run ended, three continue
windows taken by real keys and the purse refilled each time, the CPU wing
carrying the sheet through lives 0 (#2980's both-seat law), zero pageerrors.
Phone (390x844, trusted CDP touch): tap-to-start, the pad's chips dumped live
(WEAR/THROW/BOMB row, the POD/FIRE action zone, the PAD·D-PAD toggle), FIRE
taps + d-pad holds + pod/wear/bomb taps, played through real deaths to leg 2
(score 19,450), zero pageerrors. Both sizes read clean at play distance: the
STAGE banners, the HUD row, PILOT OUT, the VULCAN chip and the B dots legible,
the pad's chips big under the thumb.
The audit's find: **the reward loop never closed in play.** Across ~4 minutes
of combined play on both legs — dozens of wing kills, every crawler visit on
the field broken — not one capsule entered reach and the gear row never moved:
`weapon=vulcan, pod=none, charge=0` on every state line of both runs. The
port's capsules ride the authored schedule alone (round 32's recorded bullet),
so breaking the field's armour paid nothing and gear arrived only at ticks a
player cannot predict — the cabinet releases its items from the mobile armour
you break, and a player would notice the gear bar that never moves.
**Built this round:** the crawler — the leg's armoured mob (armour-flesh,
contact kills, guns answering from behind, #8117) — now spills ONE standard
capsule at the kill point when broken by fire (`releaseCrawl`, hooked at all
four kill resolutions: fire, shell, shell-down, drone). The spill is authored
(the bob derives from the id like the carrier's — zero rng, the seeded stream
law), rides the drift law (±16 bob, the colony clamp, the left-edge loss) and
the #2841 capsule chase reaches it the moment it spills: the gear a player
breaks open is the gear a player picks up. Four new laws read the spill's
place, its authorship, its determinism and its drift; proven load-bearing by
hand — removing the spill call turned the laws red (caps=0 on a dead crawler),
restoring turned them green. Found: 1. Measured: 744/744.

Scout notes (SCOUT R-TYPE rotation #33, #11410, slot b, 2026-12-26): played
as a player on four legs and read the cabinet's own law book (shmups.wiki
R-Type Strategy, fetched the day) line against the port. Desktop (1280x720,
real keys): a ~4 s attract dwell (tick 0→246) over the living colony, then a
~91 s organic run — the opening pocket's deaths (#7982, intentional), LEG 2
at ~50 s, score 20,750 when the run ended and 23,550 after the continue tap
refilled the seats (#2980's both-seat window; the wing rode it back to the
screen). Portrait (390x844, real CDP touch): rotate card → tap → play; the
pad's chips dump live (WEAR/THROW/BOMB row, the POD/FIRE action zone, the
PAD·D-PAD toggle) and the leg played through a real death. The DebugKit
system leg read the shell's gear clean (GIVE POD → attached at the nose,
POD OUT/IN → deployed, rung-3's K loose, GIVE BITS → 4), and landscape
(844x390) rode play with the chips live. Zero pageerrors across all legs.
The audit's find: the Force's shell never rebounds off a wall. The cabinet's
Strategy says "Fire your pod at a wall to shorten the distance it travels so
you can get it back onto your ship quicker" — the port's shell met a hull
plate and was HELD at its face (strain every tick) until the scrolling world
dragged it off the camera's left edge and pods-lost it: fire your pod at a
wall and you LOSE the pod — the cabinet's rebound-retrieval technique was
impossible. **Built this round:** the refusal is now a rebound — a shell
that meets a plate is thrown back toward its pilot at POD.bounce (2.8,
slower than the 3.6 launch: the plate wins the exchange), on its own vector,
and the edge touch-recall (#2823) catches it coming home (the retrieval
technique, live); a backward shell meets the far face of a plate behind it
and is refused again. The straddle test is two-sided now (the old one-sided
read fired on plates already passed); park is a FORWARD law; the touch-dock
extends to backward fly with the #7294 grace gate kept — the forward vacuum
never bites. A geometry check mid-build corrected the plan: a parked shell
is frozen in world coords and plates spawn ahead at the camera's own drift —
the two share a rate, so a plate can never catch a parked shell; the old
grind's "grounded by the wall" was camera drift to podlost all along, and
the grind law (nothing parks forever) stands unchanged. The wing's shell
carries the same law; the podbounce voice is a duller, lower knock beside
the launch's rise; the boss strains (P1/P2/Dobkeratops) keep their
strain-clamp only — the bosses are not plates. Six new laws read the forward
rebound, the refusal's two voices, the backward rebound, the
rebound-retrieval dock, the abandoned rebound's podlost and the wing mirror.
Found: 1. Measured: 740/740.

Scout notes (SCOUT R-TYPE rotation #32, #11105, slot e, 2026-12-25): played
as a player on four legs and read the cabinet's own law book (shmups.wiki
R-Type + /Strategy, fetched the day) line against the port. Desktop
(1280x720, real keys): a 4 s attract dwell over the living colony (tick
0→250), then a ~110 s organic run — three deaths in the opening pocket, the
PHASE-1 hull locking at play+32 s (camX 900, mouth closed), LEG 2 at 42 s,
LEG 3 at 84 s, the loop escalating to loop=1 and the score reaching 37,400;
seat one went dark at lives 0 with the CPU wing carrying the clear — the
continue window waits for BOTH seats (#2980's co-op law), so "lives 0,
screen play" is the wingman's ride, not a stuck state. Both phone legs on
real CDP touch: 390x844 portrait (rotate card → tap → play; the pad's chips
dump live — WEAR/THROW/BOMB row, the d-pad zone, the POD/FIRE action zone,
the PAD·D-PAD toggle; a FIRE hold drank charge 0→46 and loosed 10 shots on
release; the d-pad's up/right/up2 read clean at ~138 px/s, one press cut
short by a real death and the respawn column, not the pad), and 844x390
landscape (play, canvas fits). Zero pageerrors across all four legs. The
audit's find: #7360 closed the loop's scroll + hearts half, but the
cabinet's loop-2 package also says "losing your force if you have it" and
"enemies ... fire more rapidly" — both halves were missing. **Built this
round:** the loop's other half — the restart strips both seats' shells
whatever state they held (the strip is state-blind; the blue capsule rides
the loop's schedule, so the Force is re-earned, not gone), and mob fire gaps
shrink +8% per loop across all nine mob clocks (RAMP.fire, resolved by
escalate() beside scroll/hearts); the authored boss fans stand as pinned
fights and the loop's pressure lands on the stage's mobs. Six new laws read
the ramp, the gap arithmetic, the tempered arrival, the earlier first shot
(tick 48→44 at loop 1), the both-seat strip and the surviving fcap trigger;
proven load-bearing by hand — planting `fire: 0` turned the four fire laws
red (535/539), restoring turned them green (539/539). Ruled out as recorded
interpretations, not gaps: the single-looping-stage compression (#237/#2911),
the crystal ladder (#9899), the 4-slot bit chain (S3), Speed Up's cap of 2
(#2915), Wave's three tiers (#7372), the Force rung streams + WEAR
(#10963/#8117), the M pod's pair through charge holds (#9847). **The big
find, handed over (#10816 dir 3, #11116):** the arcade's eight-boss roster —
six of the eight designs (Cyst, Warship, Compiler, Bellmite, Dops Rush,
Bronco) are absent from the compressed arc; a staged plan is filed, one boss
per session. **Built since:** stages 1–6 shipped Cyst, Warship, Compiler,
Bellmite, Dops Rush and Bronco — the roster's six designs are complete; the
second road's end is guarded and the chain runs to the finale. Smaller honest-gap
notes, recorded not built: the arcade
releases its items from destroyed mobile POW Armours while the port's
capsules drift on the authored schedule; Stage 5's floor/ceiling contact is
non-lethal and terrain-free (the port's terrain is lethal everywhere); the
Cyst timeout pays 10,000+ score and an extra life (the port has no timeout
bonus); and the source puts Dobkeratops at Stage 1, where #2911's note
labels it "the arcade's Stage-2 boss" — the recorded placement interpretation
(rides at the loop's single stage end) stands either way, the label note is
recorded here rather than rewriting the note. Found: 2. Measured: 539/539.

Scout notes (SCOUT R-TYPE rotation #31, #10963, slot e, 2026-12-25): the
rules-vs-sim audit — played as a player on three legs and read the cabinet's
own law book (shmups.wiki's R-Type strategy page) line against the port.
Desktop (1280x720, real keys): a 12 s attract dwell over the living colony,
then a 150 s organic run — seat one's lives burned in the opening pocket,
the P1 dreadnought closed, gaped and died at play+38 s into leg 2, Phase-2's
twin cores fought through their enrage, the 20 000 1UP paid, and two
CONTINUE windows taken by real keys with the purse refilled each time (38
marks, zero pageerrors). Both phone legs on real CDP touch (390x844
portrait and 844x390 landscape): tap-to-start, the pad's five directions and
the T/N/Y/B/FIRE chips all live on the play screen (the attract-time dump is
empty by law — VirtualControls is `visible={mode === 'play'}`), FIRE holds
drinking charge, portrait rode the wing to a PHASE-1 kill and the pad band
and fit law read clean at both sizes (zero pageerrors). The audit's finds,
ruled out by sim-reading before any bullet: the death-strip law is already
faithful (killShip burns the attached shell, the bit chain and the options
with the pilot — the original's "back to the checkpoint with nothing"); the
loop's Force-at-the-worn-end stands as #8117's shipped law; the charge's
price stands as #9087's. **The gap:** the deployed shell's stream never
grew with the rung — the cabinet looses one way forward at every level
(#7372's single, pinned), while the original scales the detached stream
with the crystal ladder: L2 fires the V pair, L3 the K — two ways forward,
one up, one down. **Built this round:** the deployed gun now wears the rung
it collected (both seats — the wing's shell too), the K's vertical columns
holding the shell's world column as it drifts and dying with podlost's own
law when the column falls behind the camera, the cadence untouched
(POD.fireCd); eight new laws read the shapes off the shot list, and the
ladder was proven load-bearing by hand — planting `rung >= 49` turned the
three K-laws red (529/533), restoring turned them green again. Ruled out by
play: the #4060 hairline law's one red in the mutant run (browser-leg
timing flake — the fixture's pod never deploys, the mutation is inert for
it, and the restore run is 533/533). Found: 1. Measured: 533/533.

Scout notes (SCOUT R-TYPE rotation #30, #10773, slot a, 2026-12-24): the
picker's rotation (the written gap list spent — every flagship gap on the
shelf owned or held), played as a player on four legs — a desktop 640x480
organic run on real keys (~13 s: score accruing on real fire-taps, the CPU
wing holding the second silhouette, armour hull-segments and capsules read
clean), the Phase-1 dreadnought staged with its maw gaped and flown (the
core's glow reads through the gape), and both phone legs — 390x844 portrait
measured with a live DOM probe and 844x390 landscape on free glass. Found: 0.
Ruled out by probe + play: the ROTATE YOUR PHONE card standing over a live run
(it answers itself to the first pointerdown, #8732 — a keyboard-only start
merely bypasses that tap; a real phone's tap-to-start clears it), and the
portrait black band above the field (the #9183 fit law — the canvas bottom
rides the pad band's top edge, --vcpad-h 212px putting the band top at
844−212 = 632 against a measured canvas bottom of 632.5, the pad mounted with
its controls; landscape rides free glass per #9238). Ruled out by play: the
organic run's readability (vulcan, pod, capsules and the wing all read at
640x480) and the Phase-1 gape (the core glow through the open maw, faithful to
Irem's 1987 cabinet).

Scout notes (SCOUT R-TYPE rotation #29, #10636, slot e, 2026-12-23): played
as a player on three live legs — desktop 1280x720 on real keys (a 14 s
attract dwell over the living colony, then an organic run: seat one's three
lives burned in the opening pocket and the CPU wing carried Phase-1 to the
gape and the fork portal, Phase-2's cores under the wing's fire, both pools
burning twice and the CONTINUE card taken by a stray fire-tap — the cabinet's
any-key law, the run scoring 28 050) — plus a fixture tour of every surface a
player reaches (the arm family, the force pod, the bit chain and its shield,
all three hearts, the taken road's gate, the beyond) — and both phone legs on
real CDP touch (390x844 portrait rode the wing through a PHASE-1 kill into
leg 2 and tapped the CONTINUE card down; 844x390 landscape played its own run;
the pad's five directions, the FIRE taps and holds and the WEAR/THROW/BOMB/
POD/FIRE chips all landed on both). Zero pageerrors on every leg. The
fresh-eyes find was the gear row itself: on fixed columns the bottom HUD row
fused its tokens — a full bit chain printed SHIELD (columns 246..286) under
the purse's B (284..288), the glyphs sharing columns so the row read as one
fused word, and a charge arm holding two orbs plus the M pod sat the amber
bead inside the gauge's first box (150..158). Both were photographed on
desktop (the fused row rides every frame of the boss legs) and derived from
the draw for the phone's smaller gear row. **Built this round:** the gear row
now lays out by one measured cursor (`gearRowInk` — every token advances by
its own ink, the purse stays pinned at the right edge), and four new laws read
the same function the draw calls: on the heaviest load, on every arm, no two
tokens share a column and the cluster stays clear of the purse. Ruled out by
play and code: the BEYOND banner's dim frame (the banner blinks 12 bright /
8 dim ticks — the photo caught the dim phase, not a contrast gap); the BOMB
chip reading flat on the phone legs (the death-window purse gate, rounds
23/24's law); the portrait black band above the field (the #9183 fit law — a
320x224 field on 390 px glass is width-bound and its bottom rides the pad
band by law); the continue card's wording (wording is out of the scout
mandate); the tour's finale probe reading `fin:-1` (my fixture never staged
the campaign-end chain — the #7372 item-4 browser law waits on
`mode === 'ending'` and pins `fin >= 0`, and it is green). Found: 1. Measured: 525/525.

Scout notes (SCOUT R-TYPE rotation #28, #10609, slot e, 2026-12-23): the
arrival-law hunt — legs that went deep instead of wide. Desktop (1280x720,
real keys): a 14 s attract dwell over the living colony, then a run that
burned seat one's three lives in the first 21 s and rode the CPU wing as a
dark seat through the whole campaign — Phase-1 locked at play+32 s, the
WARNING-banner bridgehead at 137 s, Dobkeratops down, STAGE CLEAR at
42 650, the loop rebuilt, loop 1 to leg 2, 19 deaths and 4 CONTINUE windows
taken by a real key, 96 000 score, zero pageerrors. Phone legs on real CDP
touch (390x844 portrait and 844x390 landscape, both full runs): tap-to-start,
the d-pad in all five directions, FIRE taps and holds and the WEAR/THROW/
BOMB/POD chips all landed; portrait rode the wing to PHASE-3 and STAGE CLEAR
at 137 300 through two tapped CONTINUE cards, landscape played its own run to
45 100; the pad band, the fit law and the HUD rows read clean at both sizes
and zero pageerrors on either leg. The deep legs found the gap the wide
rounds missed: every dreadnought fought from off-screen — the bullet below.
Ruled out by play: the phone black bands above and below the field (the
#9183/#9238 fit law, pinned by checks), the BOMB press that drained on a dead
seat (round 27's law, not a gap), the opening-pocket burn (round 26 saw it
too; two weak-policy runs against the teach curve and the winnability floor
stand as the evidence — not filed). Found: 1.

Scout notes (SCOUT R-TYPE rotation #27, #10582, slot a, 2026-12-24): the
seat-two leg as a human — rounds 22–26 all played with the CPU wing beside
them and never sat in seat two, so this round rode the wingman's seat on real
keys. Drop-in by a real KeyW put the human box on the wing (wingHuman=1) and
WASD flew it; every verb landed live on a healthy wing: G deployed the pod
(attached→fly) and recalled it (fly→return→attached), R flipped the wear
(nose→tail), H threw the docked pair into flight (opts 2f0→0f2), F put rounds
downrange with the held charge biting on release, and V handed the seat back
to the CPU (wingHuman 1→0, wing live, still flying) with the next seat-two
press taking it again. The phone legs held the law the other way — touch keeps
seat two with the CPU. Mid-run pause with the seat human: the sim froze under
the card (t=100→100), seat-two presses leaked nothing, resume moved the wing
again. The attract demo flies co-op from the first frame — the CPU wing live
beside the demo hull, both silhouettes over the card band. Zero pageerrors on
every leg, the seat-one run scoring 0→7700. **Found: 0.** Ruled out by code
and by tight-sampled play: the seat-two verbs read "dead" under loose
sampling in the first pass (the wing had died mid-probe — `respawnWing`
strips the orbs on the Object.assign, and presses inside the death window are
drained unbuffered); that drain is not a gap either — seat one's detectors run
off the same drained latches every tick (bomb gated `!s.dead`), the standard
shmup law, identical in both seats; the HI-score persistence question (it is
localStorage-backed, `HS_KEY`, nothing to build); the pause key-leak question
(no leak, both directions).

Scout notes (SCOUT R-TYPE rotation #26, #10537, slot e, 2026-12-23): the
reward-vocabulary audit plus a full player pass — the surface round 25 did
not touch. Played as a player would: a 12 s attract dwell over the living
colony, a 110 s organic desktop run on real keys (seat one's three lives
burned in the opening pocket, the CPU wing carried the stage through
Phase-1 into leg 2, one 1UP landed at 20 000, the CONTINUE window taken by
a real key, Phase-2's cores chipped 8→0 under the wing's fire), the fixture
tour of all four hearts and the arm family (missiles, options, thrown
options, double, speed 2, duelist, crawler, bitpod, the road's bridgehead,
the beyond gate), and both phone legs on real CDP touch (390x844 and
844x390: the d-pad, the FIRE tap and the WEAR/THROW/BOMB/POD chips all
landed — the score climbed on both legs). Zero pageerrors on every leg.
The audit: every `gs.events` name the sim pushes against the sfx table —
109 handlers, not one event mute. The HUD's speaking rows checked line by
line against the same table (#2906 HOT, #2919 OPTIONS, #2980 PILOT IN/OUT,
#8757 PILOT OUT, #8854 the purse). **Found: 0.** Ruled out by code and by
play: the mute-extension read (the jingle rides — `'1up'` is a quoted key
and the first cut of this audit misread it as silent until a duplicate-key
lint caught the lie; the pip row grows, and a capsule-class reward has
never carried a word in this house, so asking one would invent work); the
phone pad (both legs played, chips dispatched); the CONTINUE window and the
dark-seat carry (both live in the run, #7717/#2980 laws holding); the
finale and road gates (photographed, banners read clean).

Scout notes (SCOUT R-TYPE rotation #25, #10439, slot c, 2026-12-23): the
first-time-player leg — where round 24 did not look. Played as a player
would on real input only (real keys on desktop, real CDP touch on both phone
legs): a 12 s attract dwell over the living colony (card, cycling message and
the demo flying itself), then a 150 s organic desktop run — thirteen honest
deaths into the mercy flicker, the fork portal turning at the Phase-1 gate
and the straight road taken, Phase-1's heart killed mid-field at t=39 s, the
Phase-2 fortress fought twice (8/8 cores), two CONTINUE windows taken by a
real key, BOMB/POD/WEAR presses landing, zero pageerrors. The phone legs
played the thumb way: 390x844 (tap-to-start, the 100x100 d-pad in all five
directions, FIRE tap and 650 ms hold charging 0->40, BOMB 3->2 with a live
burst, POD inert with no shell) and 844x390 (no RotateHint standing, the
180x180 steer zone, FIRE hold charging 0->38), zero pageerrors. A focused
five-hold probe with a keydown trace settled the one odd read: the d-pad's
horizontal arrows dispatch and move the hull at hull speed both ways — the
flat horizontal trails of the thumb session were the death window and the
left-edge clamp, not a pad. **Found: 0.** Ruled out by play and probe: the
horizontal d-pad "dead" read (dispatch + movement proven live, the artifact
class the rounds already named); the STAGE 1 OUTER SPACE banner over the
colony interior (wording, out of mandate — round 19's ruling stands); the
two blue-cased boxes beside a mercy ship in a death frame (capsule-class
sprites — the S.E.E.D. case and its crystal variant — clean, never buried);
a CONTINUE taken between probe samples by the run's own fire-tap (the
cabinet takes any key, #7717 law); the PILOT OUT frame reading without pips
(the word replaces the pips by law, #8757); the second hull at the run's
opening (the R-Type II co-op default, Jon's multiplayer rule, round 13's
ruling stands).

Scout notes (SCOUT R-TYPE rotation #24, #10408, slot c, 2026-12-23): the
three bosses fought under real-key fire — rounds 14–19 photographed them,
this round played them — plus the run's music state machine watched end to
end, all on real input (real keys on desktop, real CDP touch on both phone
legs), zero pageerrors on all seven legs, baseline 520/520 green. PHASE-1's
maw fought to a kill: closed→opening→open with the core chipping 12→0 under
tap-fire streams and the held charge, the fight's heat climbing 123→617 as
it wears on; Dobkeratops walked in and died as authored — mouth
opening→open, hp 20→0, the snake tenant stretching 0.08→1 as its head
swept the lane, the whip clock counting /77→/3 — and the stage cleared
behind it; the taken road's wound fought both bodies: the first dies to the
maw (hp 30→0, whip rear/32→rear/24), the beyond form answers with the
authored ring→wave→lance rotation across beats 1–5 (hp 36→0) and the gate
clears. (The whip clock reading undefined on the beyond form is the probe's
own plumbing — #9199 laws the whip non-beyond — not a player surface.) The
music state machine held its three laws: silent on the attract (#7730/
#3018), the `rtype` bed riding the run (step clock climbing 12→39), ducking
to 0.15 on the pause (#3047). The organic desktop run re-confirmed the
spectate law in live play — three honest deaths into the colony wall, PILOT
OUT at t≈12 s, and the CPU wing carried the stage through PHASE-1 (core
12→0) to leg 2 with the seat dark; the phone legs re-confirmed the pad (five
thumb-width actzone chips, the 100×100 portrait d-pad and 180×180 landscape
steer zone, FIRE's hold climbing the charge 63→70 on touch) and the BOMB
purse on a living hull (3→2→1→0, one tap one bomb, the echo-dedup holding —
the flat 3→3 read is the death window, the purse gated on the living hull as
round 23 found). Found: 0. Ruled out: the fought bosses (all three resolve
as authored under real keys), the run music bed and the pause duck, the
CPU-wing spectate in live play (#2971 idiom), the BOMB purse on touch
(death-window artifact explained), both phone fits and the touch charge
hold (re-confirmed).

Scout notes (SCOUT R-TYPE rotation #23, #10374, slot c, 2026-12-23): the
surfaces rounds 16–22 never re-read, played as a player on real input — real
keys on desktop, real CDP touch holds and taps on both phone legs, zero
pageerrors on all nine legs. A 9 s attract dwell with the bed watched through
the probe: the card rides silent-safe exactly as #7730/#3018 laws it (the bed
belongs to the run, `music.playing` false on the attract); an organic desktop
run (tap-fire streams under held dodges, the pod aboard at t=5 s, the
vulcan→double cycle, three honest deaths into the mercy flicker, the continue
window taken by a FIRE tap and the run riding back); the left edge pressed
until it bites — held-left on keys and on touch alike, the hull grinds at the
clamp (dx=2) and dies exactly as the S1 law pins it; the phone pad re-read at
its DOM and found to be this game's own family — the actzone verbs (a FIRE,
b POD, c THROW, d WEAR, e BOMB) beside the d-pad, not the full-pad shoulder
chips, drawn thumb-width in both orientations over the letterbox glass; and
the verbs played on a LIVING ship on touch with the wing stood down: FIRE's
hold climbs the charge exactly like the keyboard's (trail 9→65 in a second,
the gold round loosed on release), the BOMB tap spends the purse 3→2, and
POD/THROW/WEAR stand inert with no pod aboard — the law, not a dead chip.
Found: 0. Ruled out: the attract bed's silence (#7730/#3018), the left-edge
grind (S1 law, live on keys and touch), the touch charge hold (climbs like
the keyboard's once the ship is alive — the flat trails were death windows),
the BOMB purse on touch (3→2 gated on a living hull), the inert pod verbs with
no pod aboard, the actzone verb family (five verbs, both orientations), the
continue/PILOT OUT spectate (the CPU wing carries the stage — #2971 idiom),
the portrait letterbox and landscape split-thumb fits (#9238).

Scout notes (SCOUT R-TYPE rotation #22, #10347, slot b, 2026-12-23): the
surfaces rounds 15–21 never re-read, played as a player on real input — real
keys on desktop, real CDP touch holds and taps on both phone legs, zero
pageerrors on every leg. A 9 s attract dwell over the living colony (card,
fleet line and message cycling intact); an organic desktop run (tap-fire
streams with held dodges, the orange capsule standing over the lane); the
GAME OVER refusal path the round-21 pilot never watched — the continue window
left to EXPIRE: the over card with the SCORE, the HI pool taking the run's
points and holding them, the frozen field behind it all standing; the
seat-two invitation re-checked at its source — the desktop HUD's
`SEAT 2 : WASD+F` line and the ops card's seat-two verbs, so the drop-in
keys are findable mid-run and the CPU holds the seat on touch; the continue
window's accept surface on touch (any tap takes it, over the blinking PUSH
FIRE hint card); the HI score's persistence across a reload (localStorage);
the lives rows as spares (lives−1 pips on the bottom gear row — the last
life draws no pip by law, the #2980 mark aside); and the phone both ways with
real thumb sessions — portrait 390×844 (d-pad holds plus FIRE/POD/BOMB taps:
score 400, HI live, a launched pod aboard, the cabinet letterboxed clean
above the pad band) and landscape 844×390 (split-thumb layout, cabinet in
the free glass). Found: 0. Ruled out: the attract cycle's content (the demo
dives the gate and steps through STAGE CLEAR and the curtain — #9810 law),
the continue accept on touch (tap law + PUSH FIRE card), HI persistence
(localStorage HS_KEY), the lives pips (spares law), seat-two discoverability
(HUD line + ops card), the game-over refusal (card/HI/frozen field clean),
the portrait letterbox placement (cabinet centred above the pad band, thumb
reach standing), the landscape fit (free glass, #9238 law).

Scout notes (SCOUT R-TYPE rotation #21, #10333, slot d, 2026-12-23): the
organic leg-1 flow plus the surfaces a round-20 verb sweep does not re-read
— flown live with real keys and real taps, not fixture photographs. Played
as a player: a 28 s attract dwell (the demo plays itself clean — card, fleet
line and message cycling intact over the living colony), a 95 s organic
desktop run (leg-1 waves on tap-fire streams with held charges, three honest
deaths into the mercy flicker, the PILOT OUT spectate frame with the SEAT 2
invitation standing while the CPU wing carries the stage, the continue window
taken by a FIRE tap and the run riding back, leg-2 entry under THE CONVOY
RESUMES, the Phase-2 cores chipped to 0/7 before the wing's own pool burned),
the pause overlay on Shift+? (field dimmed, RESUME GAME and the page dots
standing, the world clock frozen at +0), and the phone both ways after
tap-to-start — portrait 390x844 (tap-to-start, FIRE taps scoring, all five
chips over the dpad) and landscape 844x390 with the side-mounted pad, the
field measured at 411x288 in the free glass right of the d-pad and above the
action row (the #9238 side-column fit, not the attract's 1:1 box). Zero page
errors across every leg. **Found: 0.** Ruled out by play and probe: the lives
rows a frame seems to lack (seat one's pips ride the bottom gear row and the
wing's the blue 2P row — art.js drawHud, the #2980/#4060 law; every frame
this round caught was a PILOT OUT frame, where the word replaces the pips by
law); the green boxes beside VULCAN (the #7372 charge-tier gauge, unlit until
the release minimum — never a mystery box); the landscape attract's 320x224
field (the pad-hide law keeps VirtualControls off the attract glass, so the
side-column fit has no dock to measure — a boot-card surface, out of mandate;
in play the fit is the free glass); the PILOT OUT spectate itself (S4's
shipped law — both pools burn before GAME OVER, #7717's continue window rides
the wing's exhaustion, round 19 photographed the handoff frame); the wing
hull reading as seat one's (the 2P blue livery per #4060, opposite lane, nose
never crossed).

Scout notes (SCOUT R-TYPE rotation #20, #10297, slot d, 2026-12-23): the
surfaces rounds 18–19 left unplayed, flown live with real keys and real
taps — not fixture photographs. Played as a player: a desktop verb run in
the colony (pulse volley, both charge arms to tier 3 and the lance loosed,
O capsule caught and the docked throw loosed, M capsule armed, force pod
attached → WEAR to the tail → deployed → recalled, S/D capsules, BOMB spent
from the purse), the leg-2 twin-core fortress battle flown to the core room
(ARMOUR gauge counting 8/8 → 1/6, the gaped wall glowing red), the leg-3
bridgehead with the mouth tenant at full stretch and the whip's crack, the
second road's gate under its WARNING banner, and the finale end to end —
curtain, the ride-home drift, the card's message stack and THE END over the
hairline frame. The phone was played both ways: 390x844 portrait and
844x390 landscape, every pad chip tapped (FIRE, POD, THROW, WEAR, BOMB over
the dpad, tap-to-start), verbs reading clean on both. Seat two dropped in
mid-run with WASD+F, burned a hull, came back, and handed the seat to the
CPU with V. Zero page errors across every leg. **Found: 0.** Ruled out by
play and probe: the throw pressed while the orb still flies (law — only a
docked orb throws; a driver-timing read, not a rule); WEAR pressed while
the pod deploys (law — the mount flips only while attached, sim.js wear
branch; ordering artifact); the tail-worn shell grinding away after a
deploy at the left wall (the documented left-wall pod law, `pod.x < camX -
6` → podlost, meeting the invincible rig's parked hull — rule intact); the
phone BOMB chip "dead" (the driver's CDP touchEnd carried no touch point,
so the chip's release never saw its touch; a well-formed tap spends the
purse 3→2 — all five chips live); the SEAT-2 banner on a leg-2 photograph
(the CPU wing's join announcement plus the standing `SEAT 2 : WASD+F`
invitation — presentation, canon); seat two inheriting the CPU hull's mercy
state on drop-in (law — the flag flips on the flying hull, S4's "the wing
reads as bait"; the README's drop-in promise is key discoverability only);
the pink bar beside a LASER frame (the engine's own lance palette #ff5a7a
in flight, canon). Round 19's ruled-out list stands.

Scout notes (SCOUT R-TYPE rotation #19, #10256, slot c, 2026-12-23): the
fresh-hunt surfaces only — rounds 12–18's closed surfaces left untouched.
Played as a player: a desktop real-keys leg-1 run (the colony's walls are
solid — the floor band kills by `body:hullseg`, confirmed three deaths deep;
the score-and-1-up economy climbs; the run ends in the PILOT OUT / SEAT 2
handoff frame with the continue window law standing), the attract card over
the living colony, and the phone 390x844 leg (full pad WEAR/THROW/BOMB/POD/
FIRE over the dpad, tap-to-start, a FIRE tap flying, HUD legible at scale).
Every deep surface then probed AND photographed on an invulnerable rig:
Phase-1 (maw closed → open → the HOT desperation latch), Phase-2 (twin cores
8/8, vents), the gate (planted tank under its WARNING banner, the whip's
crack pose, the tenant at full stretch), the road's gate (route 1), the wound
beyond (the heart-beat rotation ring → wave → lance across beats 1–3), and
the loop-2 ramp (scroll 0.45 → 0.486, hpMul 1 → 1.24). **Found: 0.** Ruled
out by play and probe: the empty field in the first Phase-1/Phase-2
photographs (the rig's invulnerable ship never flies into the camera lock,
so the hull spawns off-screen right — a rig artifact, not a draw bug; the
gate and beyond photographs frame their subjects correctly and read clean);
the phone letterbox (house-standard viewport centering, the same canvas box
as galaga/r-type); the "STAGE 1 OUTER SPACE" banner over the colony interior
(wording, out of mandate); score, the 1-up ladder and HI persistence (all
present); colony-wall solidity (the floor band kills). One frame of the
death cascade carries a pink/white field bar beside the PILOT OUT HUD —
attributed in the end to the charge/lance shot renderers' own palette
(`#ff2a5a` lance core, the stacked `#fff6d8`/`#ffd23c` charge rows): a shot
in flight during the cascade frame, canon and law-tested, not a defect.

Scout notes (SCOUT R-TYPE rotation #18, #10225, slot b, 2026-12-23): the
Dobkeratops gate re-hunt found 1 player-visible gap — the cabinet's maw
fired from an EMPTY throat. The 1987 arcade strategy book's law of the
fight is "move out of the way of the snake which fires out of its mouth"
(Antstream's arcade guide says the same), yet no snake/cyst/gomander existed
anywhere in the port — the boss verb the cabinet teaches was missing.
Shipped the MOUTH TENANT: a serpent that rides the maw's own clock, with
the maw cycle as its state machine. 'opening' bares the head at the
peek stretch (0.3 of full reach — the telegraph, with one `dobksnake`
cry: filtered noise plus a falling saw sweep, no new asset); 'open' runs
the body out to full stretch (0.02/tick, complete by 50); 'closing'
swallows it home inside 20 of its 30 ticks; sealed mouth, empty field.
The wiggle rides `dk.walkT`'s sine so the chain breathes with the tank's
idle bob. It is a BODY and nothing else: `snakeBites()` kills both seats
on contact (kill reason `'snake'`) but fires no new bullets — the maw's
fan stays the maw's answer, the 26-hits-of-appetite law stands, and
`snakeParts()` (the sim's export) is the single source of truth for
collision AND draw, so what kills is always what is drawn. The reach is
authored against the station geometry: at the gate the head runs to
screen x ≈ 98 while the station pocket sits at 52 — the pocket is blind
side, #10195's whip law mirrored, which is why the honest brain needs no
teaching and the winnable proof (rtypecheck's 4-of-12-seeds law) stands
untouched. The mass beyond the gate has no tenant: its mouth is a verb
wheel, not a throat (#9199's mass, and the falling wreck, keep no
snake). rtypecheck 520/520 (+8 laws: sealed throat, peek telegraph +
single cry, full stretch, swallow-home, both seats' contact kills, the
pocket blind side, the cry on the maw's own clock with no fixture, the
beyond/wreck silence). Fixture for QA: `setup({ plantDobk: true,
snakeDobk: true })` (mouth pinned open, tenant out) plus a DOBK TENANT
button on the fixture tour; probe reads `snakeExt` + `snakeHeadX`.
Verified in the browser at desktop and both phone legs: unbroken chain
from the throat, head with eye and fang leading, wave visible.

Scout notes (SCOUT R-TYPE rotation #17, #10195, slot a, 2026-12-22): the
Dobkeratops gate re-hunt found 1 player-visible gap — the original
cabinet's signature tank attack is the TAIL WHIP (1987 arcade strategy:
"charge the beam and move forward to avoid the tail whip"), while the
port's eight-plate tail had been draw-only since #9262: the README
recorded the sim's silence as a design note, which is exactly the kind of
note a player experiences as a missing boss. Shipped the whip on the
cabinet's own rhythm — no rng anywhere, every timing an authored constant
like the maw. `dk.whip` cycles null → 'rear' (42 ticks: the chain cocks
into a lifted arc over the dome, talons lit with the eye's hot pulse as
the telegraph, a rising grind in the mix) → 'crack' (20 ticks: the arc
slashes to the impact column, `dk.x - 40` at field height 150 — a hand's
width left of the hull face, below the maw's line; a square-wave fall and
noise, three shake) → at impact `fireDobkWhip` looses the spray: eight
bullets at the column with an authored leftward fan
(`DOBK_WHIP_VY = [0.35,-0.3,0.15,-0.45,0.45,-0.1,0.25,-0.35]`) riding the
`gs.bullets` grammar — zero new collision code, so AI sensors, pod
plugs, bit deflect, bomb erase and killShip all inherit it untouched →
'set' (26 ticks: drape home, blending from the slash's last pose so the
chain never jumps at a seam) → rest (280 + drift). The safe pocket is
law, not luck: the spray flies LEFT only (every `vx` negative), so the
pocket between the impact column and the hull face is blind — the
cabinet's own "move forward to avoid the whip" answer. A dying tank
keeps only the drape; the Beyond mass never whips (the whip clock lives
in the non-beyond else, and `beyond: 1` is only ever set by
`startBeyond`). rtypecheck 512/512 (+5 laws: the cycle order, the
leftward-only spray, the blind pocket, the deep-field cross, the beyond
silence). Harness note for future QA: a planted Dobk in a browser run
needs `dobkHp: 1000000` + `noWing: true` — the CPU wing's continuous
cover-fire shreds the tank before any pose cycle finishes, and a frozen
`whipT` with the tick advancing is a DYING tank by design, not a sim
freeze (node law rigs never enable co-op, so they never met this).
Pose verified frame-locked in the browser: rest drape vs rear arch vs
impact spray, all three phases reading distinctly.

Scout notes (SCOUT R-TYPE rotation #16, #10149, slot b, 2026-12-22): the
cabinet was played as a player would against the deep-progression spine
round 15 left un-hunted — the carry flow end to end, the continue window
on both paths, the loop ramp, the desperation latch, and the leg chain on
real keys. Attract on a cold load (the demo flies itself, tick advancing,
score 0, lives 3); the organic run twice (~75 s each): seat one grinds to
lives 0, the PILOT OUT blinks on the HUD, the CPU wing carries the stage,
and when the wing exhausts the continue window opens — FIRE rides back
into the fight (lives 0→3, score ~19.5 k at t=76 s). The window (#7717)
walked on both paths: the 10 s countdown expires into the over card, and
FIRE inside the window re-rides with the score kept; the over card's PUSH
ANY KEY waits out its 900 ms key-mash guard by design. The loop ramp
(#7360) is real: loop 2 scrolls 0.45→0.486 and hpMul 1→1.24 under a field
tint. The desperation latch (#2901/#2906) bites organically — heat climbs
48→1017 over 15 s, HOT latches with the ember voice at p1ann=43, and the
telegraph shot lands at heat 953 under the maroon panic tint. Seat-two
drop-in (#8757/#2980): seat one dark (lives 0 + a living wing → seatdark)
leaves the CPU wing carrying (x 103→155); any WASD/F press takes the yoke
(wingHuman 0→1), the human flies it (y 76→42) and fires it (one shot per
press, #9087's press law), and V relieves the seat back to the CPU. The
leg chain was proven on real fire: the Phase-1 heart dies mid-field (leg
1→2 organically at t=39 s), and the fortress falls lane-aimed — both cores
down at t=4.6 s (8/8→0/0), the cascade walks, LEG 3 at t=11 s (camX
reset, score 5000). Phone 844x390 landscape: load → tap-to-start → play.
Zero pageerrors on every leg. **found: 0** — nothing a player would call
missing or wrong that the cabinet's own law does not already own. Six
surfaces this round stumbles on are shipped law or driver artifacts,
recorded so round 17 does not re-hunt them: (1) the Phase-2 fortress
stalling under blind weave is CORE_Y lane alignment — the twin cores only
bite through open mouths on lanes y=92/148 (sim.js:54), and lane-aimed
fire breaks the face in ~4.6 s; (2) the Phase-1 heart stalling under blind
weave (camX pinned at 900, score flat) is the same alignment class — the
heart dies on real keys; (3) a zero-delay synthetic key press can fall
entirely between 16.7 ms sim ticks — fire probes must hold ~70 ms+ (the
"seat-two wing never fires" reading was this artifact, not the cabinet);
(4) crushShip darkens the seat only when lives are already 0 — lives>0
respawns (sim.js:1853), a fixture-sequencing law; (5) the over card
ignores keys for its first 900 ms (index.jsx:584) — the key-mash guard is
by design; (6) the probe's p2 reading is core HP (cores[0].hp/cores[1].hp),
not a vent count — "0/8" is one core down, not the fortress dead.

Scout notes (SCOUT R-TYPE rotation #15, #10127, slot b, 2026-12-22): the
cabinet was played as a player would against the surfaces round 14 left
un-hunted — the boss phases on honest keys and steering, the pod weapons'
crystal ladder, the bomb law, the route fork, and the mid-stage set pieces.
Attract on a cold load (the demo flies itself, tick 89→239), a desktop
organic run on real keys (score 400, the charge law read live: hold drinks
27→54, release bites), the phone legs at 390x844 (rotate card tap-through,
tap-to-start, FIRE hold charged to 36) and 844x390; zero pageerrors on every
leg. The boss tour: the Phase-1 heart killed from mid-field and the fork's
disc flown by DIRECTIONAL steering on three fresh pages — taken 3/3 (ticks
164–173 of the 170-tick stagger, ~450 ms wall): a player CAN take the road,
the disc is plainly drawn (gold ring, violet core), and the window is the
cabinet's own; Phase-2's twin cores 8/8; the Dobkeratops at hp 26 with the
maw closing→opening on its own clock; the taken road's beyond-gate wound
awake with its verb ring. The pod tour: the campaign's own yellow offer at
the last slab's wake, the fixture climb to rung 2, and the docked shell
AUTO-FIRING crystal bolts with the finger off the trigger (shots 0→4 over
1.2 s) — the ladder's feedback is the pod's color and the bolt, both drawn.
The bomb law: the burst erases enemy fire inside the ring (bullets 3→0
sampled at +450 ms, the ring at full radius) and chips armour flat. The
crawler set piece sampled across its whole lifecycle on a fresh page —
enter (off the left edge, the one door the nose-worn Force cannot answer) →
hold (guns track the hull's band, flat chase rounds) → leave (the charge
through the yard) — and the wing joins under its PILOT TWO banner and
carries after a grind. **found: 0** — nothing a player would call missing or
wrong that the cabinet's own law does not already own. Six surfaces this
round stumbles on are shipped law or driver artifacts, recorded so round 16
does not re-hunt them: (1) the fork MISSED under alternating steering is
driver sequencing, not the window — directional steer takes it 3/3; (2) the
'?' ops card is Shift+Slash (index.jsx), a bare Slash press is unbound by
design; (3) the landscape field sitting right-of-center is the #9238 fit
law (free column right of the d-pad), the same shipped class as round 14's
portrait letterbox; (4) a bomb-erase probe must sample after the ring has
grown to the fire's distance (~450 ms; r ramps 0→72 over 24 ticks) — at
+100 ms the ring is r≈18 and the volley is still outside it; (5) the crawler
fixture reading 0 after a camX-jump section is the round-14 state-leak
class again — a fresh page shows the full lifecycle; (6) the campaign yellow
offer missed by blind steering is driver x-alignment after a camX jump —
the offer itself rides the authored wake at scroll 460 and the ladder is
proven by the fixture climb.

Scout notes (SCOUT R-TYPE rotation #14, #10038, slot e, 2026-12-22): the
cabinet was played as a player would — the attract demo on a cold load (the
autopilot flies the fork and the campaign), a desktop organic run on real
keys (fire taps bank kills, the lane weave, the charge law read live: HOLD
drinks to 33 with the stream blocked, RELEASE looses the bite), a left-edge
grind that rings PILOT OUT while the CPU wing carries the stage, the fixture
tour (Phase-2 twin cores 8/8, the Dobkeratops bridgehead, the taken road's
gate, the loop-3 curtain), and BOTH phone legs on trusted CDP touch — the
rotate card answering its PLAY IN PORTRAIT tap-through, tap-to-start, the
d-pad in all five directions with the dispatched-arrow trace read off the
window (ArrowUp/Down/Left/Right on every hold), FIRE tap AND hold (charge
0→70 on touch), BOMB (purse 3→2 with the burst alive 100–300 ms), POD
deploy→recall (podX 259→attached), WEAR (mount nose→tail), the 7-page ops
card and RESUME on tap; zero pageerrors on every leg. **found: 0** — nothing
a player would call missing or wrong that the cabinet's own law does not
already own. The six surfaces a fresh pass stumbles on are ruled out here,
recorded so round 15 does not re-hunt them: (1) the portrait d-pad's FIRST
hold read dead on one run and answered on two more (all five directions fire
at a −0.32·box offset with the arrow trace on the window) — a
driver/timing artifact, not the pad; (2) the portrait letterbox voids above
and below the field strip are the shared shell scaling law (DonkeyKong round
1), not game code; (3) the BOMB burst reads gone at +500 ms because the
burst lives ~300 ms — sample at 100 ms or the gate reads empty; (4)
THROW-on-touch went untested this round (the O-capsule missed the catch on
this seed); the chip rides the same dispatch path as BOMB/POD/WEAR, all of
which answered; (5) the duelist fixture vanishes ~1 s in because the WING's
volley kills it — soft to vulcan ×2, a lawful death, not a despawn; (6) the
loop-3 finale fixture read the taken road's gate because a route:1 fixture
leaked into the next setup call — driver sequencing, reset route between
fixtures.

Scout notes (SCOUT R-TYPE rotation #13 second pass, PR #10002, slot b,
2026-12-22): the same cabinet an hour after rotation #13's own pass — the
attract on a cold load, a real-keys seat with the wing carry after 0 lives,
the '?' ops card and the PAUSE/RESUME buttons mid-run, the fixture tour
(Phase-1 heat gate, Phase-2 cores, the Dobkeratops fight), the loop-3
finale to card to attract, a weapon-capsule catch (vulcan→laser, +500),
and both phone legs including the d-pad HOLD; zero pageerrors on every
leg. **found: 0** — the second pass confirms the four surfaces in rotation
#13's own note below, and adds three driver traps that are NOT gaps,
recorded here so round 14's automation does not re-hunt them: fire-on-hold
silence is the #9087 charge law (the press answers with one volley, the
hold drinks in silence, the release bites); the d-pad only moves on a HELD
press (an instant tap is press+release inside one frame); and the rotate
card lands ~0.7 s after page load (the 500 ms canvas scan), so a probe that
reads the DOM the instant the game hook appears sees it as missing.

Scout notes (SCOUT R-TYPE rotation #13, #9996, slot d, 2026-12-22): the
cabinet was played as a player would — the attract cycle with its ops card
on a cold load, a desktop run on real keys (seat one crashed the drawn
colony bands at the leg-1 opening three times and PILOT OUT rang while the
CPU wing carried the stage to leg 3 — #2980's dark-seat law doing its job),
the '?' ops card mid-run, the fixture tour to the dreads (Phase-2,
Dobkeratops, the taken road's own gate and maw, the duelist stand-off, the
bit carrier, the O pod), and both phone legs on trusted CDP touch (390x844 +
844x390: the tap-through answers, the stick drags the hull, FIRE taps
volley); zero pageerrors on every leg. **found: 0** — nothing a player would
call missing or wrong that the cabinet's own law does not already own. The
four surfaces a fresh pass stumbles on are shipped law or ruled out, recorded
here so the next round does not re-hunt them: the leg-1 colony bands are
drawn lethal terrain (#8024 — a stick held into them dies, as designed); the
CONTINUE card rises over a still-fading stage WARNING for a beat (the
warning's own fade, not a stuck overlay); the second hull flying alongside
seat one at the run's opening is the R-Type II co-op default (Jon's
multiplayer rule), not a second player uninvited; and the original's Doppler
warp-in shimmer is not in the rebuild and stays out of scout scope — the
look page's own enter-tell language (crawl-in states) owns the surface, an
art-fidelity question for the fidelity rung, not a player gap.

Scout notes (SCOUT R-TYPE rotation #12, #9915, slot a, 2026-12-22): the
cabinet was played as a player would — the attract cycle on a cold load,
a desktop run with real keys (the lane war, the volley, a death that rings
PILOT OUT while the wing carries), the fixture tour to the dreads (the
Phase-1 plated maw, the Phase-2 steel wall, Dobkeratops and the taken
road's own violet gate), the finale's quiet dawn beat, the '?' ops card
mid-run, and both phone legs (390x844 + 844x390, the rotate card answering
its PLAY IN PORTRAIT tap-through); zero pageerrors on every leg.
**found: 0** — nothing a player would call missing or wrong that the
cabinet's own law does not already own. The three things a fresh pass
stumbles on are all shipped law, recorded here so the next round does not
re-hunt them: the pad hides on trusted key input and shows on touch (the
step-5 feel law), the portrait playfield strip rides
under the rotate card until the tap-through answers it, and the ending's
first beat is the designed dawn wash (FINALE.clear), not a blank field.

Scout notes (SCOUT R-TYPE rotation #11, #9847, slot e, 2026-12-22): the
cabinet was played as a player would — the attract cycle on a real key, a
desktop run with real keys through leg 1's lane war plus the fixture tour
to the three dreads (Phase-1, Dobkeratops, the twin cores), and both phone
legs on trusted CDP touch (390x844 + 844x390: the rotate card answers
itself to the first tap-through, the d-pad flies the hull, FIRE taps
volley, a held FIRE drinks and looses); zero pageerrors on every leg.
Bullet 1 is the top gap: built + shipped in #9847. Bullet 2 shipped in
#9855. Bullet 3 — the crystal ladder — is built + shipped in this PR.

1. **The M pod went silent through the hold.** The arcade's fourth item
   keeps answering while the guns are suppressed — "your guns won't fire
   while charging the Wave Beam, but missiles will continue to launch from
   the R-9a" — but #8957's pair rode the press/release only, so a pilot
   holding a charge arm drank in total silence: the one item the M pod
   exists to keep loosing stopped exactly when the charge arms asked for
   it. **CLOSED by #9847 (slot e)** — `holdMissiles` now runs on every
   charge arm's hold (ship and wing): the stream stays the price (#9087's
   law untouched), the pair keeps the press's own rhythm (`CFG.vulcanCd`)
   under the live cap, and any launch reschedules the next. Four new
   rtypecheck laws carry it (the hold answers, the rhythm and cap, the
   release still bites, the seat-two symmetry), proved red by dropping the
   hold hook.

2. **The M pod is a one-visit in the campaign — the arcade's standing
   item.** SHIPPED (#9855, QA studio, 2026-12-22) — and the scout's
   "one visit" undercounted it: the single `mcap` rode leg 1 at scroll
   940, PAST the Phase-1 lock (`STAGE_END` 900), and the schedule stops
   firing at the lock — the pod was a ghost, zero visits for every pilot
   (#8957's own law pushed the capsule by hand, so the dead entry never
   showed). **The build:** leg 1's entry moved 940 → 850 (still y 120;
   camX 850 lands at tick ~1888, past the #8493 pin window, so the pinned
   stream never moves — and the capsule drifts 0.85/t camera-independent,
   so it is claimable through the dread fight); legs 2-4 each author one
   at a readable gap (480/y96 over the last slab, 310/y120 after the
   ceiling slab ends, 750/y110 over the second road's last slab) — the
   dcap/scap/ocop/hcap pattern, authored y, zero rng, the tuned streams
   stay themselves, and every leg re-rides its offer each loop. One new
   law pins the reachability the ghost broke: every campaign leg's mcap
   fires inside the leg's own lock scroll. Winnability re-measured by the
   same floors (solo ≥ 4/12, co-op ≥ 6/12) — the fleet's extra offer only
   adds power.

3. **CLOSED by #9899 — the Force wears no crystal ladder.** A spare S.E.E.D. folds into a
   BIT (the S3 note's reading of the spare law), while the arcade's
   crystals upgrade the pod itself — three levels, and from level 2 the
   attached pod fires the collected crystal's own weapon (red counter-air,
   blue rebound, yellow counter-ground). The pod here has one state and one
   gun. **SHIPPED (#9855, QA studio, 2026-12-21) — the ladder is on the
   pod's own state, and the spare law survives as its overflow.** The build:
   the pod carries `level` (1-3) and `crystal` (`r`/`b`/`y`); the first
   capture seats rung 1 in the default red (+500, `force`), every later
   S.E.E.D. climbs a rung instead of folding — colorless keeps the crystal
   it carries, colored swaps as it climbs (`fclimb`/`wclimb` speak the
   climb; the climb pays no score) — and past the top rung the spare law
   takes over untouched (a BIT, then 1000 points once the four are aboard).
   Attached at rung 2+ the shell looses the crystal's own bolt (`kind 'f'`,
   its own `fcd` clock): red is the fastest dart (5.0 px/tick, cd 18), blue
   rebounds off the field's walls instead of culling (drift 1.8, cd 24),
   yellow is the ground-breaker — two bites on turrets and both core ports,
   the standard chip on soft bodies, and the armour law stands (plates eat
   every bolt, `clank`). Rung 1 stays the shield #7372 made it; the deployed
   gun (`kind 'v'`) is unchanged. The wing climbs its OWN ladder per hull
   (S4) and the hand-off carries the rungs and the crystal to the new nose.
   Each campaign leg authors one force capsule (`fcap: {y, color}` — zero
   rng, the legacy `fcap: 1` entries keep the rng spawn): leg 1 blue @830,
   leg 2 yellow @460, leg 3 red @295, the loop's leg 4 blue @700 — all
   leg-lock-safe and clear of the slabs. The paint follows: capsule and
   seed-pod variants per crystal, the HUD ball wears the crystal's hue with
   one pip per rung, and `drawCrystalBolt` gives each bolt its own silhouette.
   Winnability re-measured by the same floors — the ladder's climb replaces
   the spare-bit economy on the capture path, and the floors hold.

- **CLOSED by #10963 (scout round 31, slot e) — the deployed shell's stream
  scales with the rung:** the cabinet's detached Force grew with the crystal
  ladder — L1 one way forward, L2 the V pair, L3 the K (two ways forward,
  one up, one down) — while the port's deployed gun loosed the same single
  stream at every level (#7372's pinned law). The deployed shell now wears
  the rung it collected, on both seats: the fan pair diverges from the lane
  and culls at the field's walls like the bit fan's streams, the K's vertical
  columns hold the shell's world column as it drifts and die with podlost's
  own law when the column falls behind the camera, and the cadence is
  untouched (POD.fireCd — the shell still speaks on #7372's clock). Eight
  new laws read the shapes off the shot list (V pair, K arms + columns,
  column-hold, ceiling cull, behind-camera cull, cadence, the wing's K), and
  the ladder is proven load-bearing: planting `rung >= 49` turned the three
  K-laws red, the restore green (533/533).

- **CLOSED by #10609 (scout round 28, slot e) — the dreadnoughts fought from
  off-screen:** every hull spawns 150-170 px past the right edge and slides in
  at 0.9 px/tick, but each fight clock counted from spawn: Phase-1's first maw
  gape opened at tick 140 and its window closed at ~320 while the face arrived
  at ~333 — the scout's desktop run cleared the stage with the bio-ship never
  in frame until its death; Phase-2's first vent gaped at 130 against a
  ~267-tick arrival and the tank's first volley at 180 against ~233 (its
  WARNING banner over an empty field, `p3x: 467` at spawn). The arrival law
  (`p1Awake`/`p2Awake`/`dkAwake`) now gates each clock — maw cycle, twin vents,
  the tank's volley rotation and the tail whip — on the hull's face being in
  frame: the hull arrives, THEN it fights. The walk/stomp clocks keep running
  (the approach is the drama); the mounted guns already held their own
  on-screen fire gates. #2951's fan law split into the two halves the design
  always claimed: the pilot who leaves the aimed line lives, the one who sits
  on it falls.
- **CLOSED by #9810 — the attract demo never showed the game's hooks: the
  fork was never taken, and the demo re-seeded before the banner, the loops
  and the finale could play (scout, SCOUT R-TYPE round 10, #9810, slot
  b):** played the cabinet as a player and watched a full attract cycle
  (~88 s): the portal opens every cycle at the Phase-1 gate (the probe
  caught it at t≈35/127/197), but the autopilot has zero portal refs, so
  the fork is never taken — the demo never shows the hidden road, the wound,
  the second road, the loops or the finale it earns, and a wreck just
  re-seeds a fresh route-0 game. Any non-play mode also froze the sim for
  its 130-tick hold and re-seeded, so the STAGE CLEAR banner never counted
  down into the loop or the curtain. ART rule 6 says the attract shows the
  game off. **The build:** `demoPad` wraps the honest autopilot in the
  attract loop only — while the disc waits at the locked camera's gate (the
  170-tick hull cascade), the demo pad stops dodging and steers into it;
  the field is already cleared when the cascade starts, so the dive costs
  nothing the pilot would have been paying, and the worst-case dash (the
  ship at the left edge, ~135 ticks at 2.1/tick) still fits the window. The
  attract branch keeps stepping through the banner and the curtain — re-seed
  on a wreck, or once the ride home has run its full hold — so a demo cycle
  now plays the whole campaign: fork → hidden road → wound → second road →
  loops → finale. The honest autopilot is untouched: every winnable floor
  (route 0 and the hidden road) is still measured without the wrapper, and
  the shell's fork test drives the fork through `__rTest`, not the demo.
  Four new rtypecheck laws carry it (steering, autopilot-identity, the dive
  completing the fork inside the cascade window, and the shell's attract
  wiring).

- **CLOSED by #9238 — the landscape phone stranded the cabinet at 1:1 in
  play — smaller in play than in its own attract (scout, SCOUT R-TYPE round
  6, #9238, slot b):** played the landscape phone (844x390, trusted touch
  path) as a player: the attract screen shows the cabinet at 557x390 (the
  pad not yet mounted, fit 1.74), and the tick play starts the field
  SHRINKS to 320x224 — 1:1, 38% of the width, ~260px of dead black a side
  — because the reserved pad band eats 188 of the 390px height and #9183's
  fractional rule only fires when fit >= 1 (fit here is 0.90, so the integer
  floor strands the cabinet; the #9183 comment itself records "measured
  844x390 stays 320x224"). Yet the landscape pad is side-mounted (#3986):
  the d-pad docks left (measured x=12-192), the action row docks right
  (WEAR at x~350 through FIRE at x~830 — the actzone itself is only the
  last two), and the band reserves its full height for a pad that lives at
  the two ends. The player watches the game shrink the moment it starts, on
  the surface Jon's rules put first. The fix ships in this session: the fit
  measures the live dock rects — the d-pad's right edge and the action
  row's top (the row carries the third/fourth/fifth verbs beside the
  actzone, #2324) — and when they leave free glass wider and taller than
  the cabinet, centers the field in that box (measured after the fix:
  411x288 at x 316-728, 1.6x the stranded box's area, clearing every
  chip); rtypecheck's #9238 law pins the geometry.

- **CLOSED by #9262 — the gate is a free-standing tank on a stilt, not the
  cabinet's wall-attached Dobkeratops (scout round 6, #9238, slot b):** the
  fixture tour showed the gate as a green segmented tower standing on the
  terrain, framed orange maw and red eye, while Irem's Dobkeratops is one
  biomechanical creature ATTACHED to the right wall with a segmented tail
  waving over the field. The owed art is now drawn (`drawDobk`, #9262): a
  rooted membrane column at the field's right edge, drawn last and outside
  the death-list transform so the hull's right flank disappears into it on
  the walk-in and the wreck lists behind it when it falls; and an eight-plate
  tail rooted in the carapace's right shoulder, draped over the dome as a
  dark horn chain (near-black halo, lit crest per plate — silhouette
  contrast, because a same-family chain read as more dome tabs) shrinking to
  two bone talons at the tip. The wave rides `tick` + `walkT` so the march
  and the sway share one clock; the wreck's list drags the chain down and
  stills it as `dyingT` runs. It shipped draw-only — the sim never heard
  the tail — which scout round 17 (#10195, below) then made a lie the
  cabinet could not afford: the tail now bites (see the round-17 bullet).

- **CLOSED by #9183 — the phone glass stranded the cabinet at 1:1 (scout,
  SCOUT R-TYPE round 5, #9183, slot d):** played at phone size as a player would —
  portrait 390x844 with the pad live, landscape 844x390 — the field renders
  at integer scale, so a 390 px-wide phone gets a 320 px field (82% of the
  width) floating above ~300 CSS px of dead black between the field and the
  thumb row, and an 844 px landscape gets the same 320 px box inside ~260 px
  of margin a side. ~40 pixel titles in the repo (ArenaArchery, BardsTale,
  …) and GAME-SHELL's own "CSS-scaled to fit" give the viewport its pixels
  with `image-rendering: pixelated` — already on this canvas. The integer
  reason recorded below (fractional fit "shimmers") is a desktop-coefficient
  argument, 3.214x resampling every edge, not a phone one (fit ≤ 2.6x) — and
  the phone is where this house's field is smallest and farthest from the
  eyes. The player on the phone — the surface Jon's rules put first — sees a
  stranded field and, in portrait, a dead band the width of the pad between
  field and thumbs. Shipped: touch viewports take the fractional fit when
  the fit is ≥ 1 (never below cabinet size — #9139's overflow pin stands on a
  pad-band landscape, measured 844x390 stays 320x224); the portrait field's
  bottom is pinned — measured off the live rect, not derived slack — onto the
  pad band's top edge (field 390x273, bottom 633 = band top, dead band gone);
  the fine-pointer floor is untouched (desktop 960x672 byte-identical). Four
  #9183 browser laws in rtypecheck own the geometry.

- **CLOSED by #9191 — the road's gate paces; it is no longer a stat-tweak
  standing statue (scout round 5, #9183, slot d; named-not-owed in #8508):**
  the hidden road's gate walks a beat over its bridgehead instead of planting
  — it advances toward the pilots' lanes, retreats back onto the station, and
  the retreat half of the beat carries a snap double-volley (two aimed rounds
  at 2.1, no ricochet) on its own clock. The maw's fan and the straight gate's
  plant-and-battery law (#2911) are untouched; rtypecheck's #9191 laws own the
  beat, the snap and the fork.

- **CLOSED by #9199 — the cabinet's alternate areas were whole areas (scout
  round 5, #9183, slot d; named-not-owed in #8508; gap `RType#0`):** Irem's
  fork forked into whole places: a second road (the fork forks again) or a
  boss beyond the gate's variant is the missing content. #9191 gave the road's
  gate its own verbs, but the gamble still ended at the same walker's beat —
  the fork bought a pacing place, not a different fight. Now the taken road's
  gate fall wakes **the Wound**: a pinned mass of the wound's own flesh beyond
  the gate's station, sealing the field sky to floor (no alley, no sliver over
  its head), breathing on a heart-beat clock — sleep, telegraph (the fissure
  opens, rim glints), gape, seal — and answering in an authored rotation, zero
  rng: a spore ring (12 radial), a gap wave (a column striding left with one
  authored gap, six-pixel spacing so between the dots there is no through),
  and aimed lances at the nearer hull. Sealed armour: the hide eats the fire
  whole (`clank`, the shot dies) until the gape — bombs still chip through.
  Past half its pool the heart RACES: shorter sleep, shorter gape, hotter
  lances, flagged once. Its death is the road's clear through the same death
  train. The straight road is untouched — its gate still ends the stage, byte
  for byte (#2911's law stands). The second fork (road forks again) stayed
  open until #9596 opened it — the second road beyond the Wound is leg 4
  now; this bullet is the cabinet's other half of the missing content.

- **CLOSED by #9087 — the charge has a price: the Vulcan stream keeps flowing
  while the hold drinks charge (scout, SCOUT R-TYPE round 3, #9012, slot b):**
  the original R-Type (Irem, arcade, 1987) charges on the held fire button
  and the charge BLOCKS the Vulcan stream — the central trade-off of the
  game: a pilot buying a charged round pays for it in suppressed volume.
  The old build carried the recorded #7372 fidelity interpretation ("Hold
  the trigger and VULCAN keeps streaming while the hold drinks charge"):
  the hold never cost anything — `sim.js` fired the stream every cooldown
  tick while `pad.a` was held and the charge drink ran in parallel, so a
  player who just held the trigger got the stream AND the bite with zero
  trade-off. #9087 overturns that interpretation and builds the original's
  law whole: the press answers with ONE stream volley (`aPress` edge-detector
  beside `bHeld`/`wearHeld`), the sustained hold drinks in silence, and the
  release looses the tier-0/1/2 bite at the 10/25/50 boundaries — seat two
  mirrors it (S4 symmetry: `wPress`, its own charge arm and release, which
  seat two never had). The `double` arm is untouched: it has no charge to
  price. The autopilot pays the trade-off the way the cabinet's pilot does —
  tap under a closing threat, drink-to-the-bite on an open lane (the cadence
  law measures the drink-and-loose cycle on a cleared field) — and the
  winnability floors were re-measured, not assumed; the
  #7372 "never releases on vulcan" law is superseded by #9087's cadence
  laws. The stream is suppressed, never deleted: the press answers again
  after every release.

- **CLOSED by #8980 — a launched shell is never vacuumed back into its own
  launch (scout, SCOUT R-TYPE round 2, #7294, slot a; built the same
  session):** the proximity vacuum that re-docks a shell the ship touched
  read `fly` OR `park` — which made deploy a silent no-op on a tail-worn
  pod. The Force is worn at the nose or the tail (#8117's rear read); a
  stern-launched shell streams forward at 3.6, faster than the ship can
  fly (max 3.4), so a ship chasing its own launch downrange was overtaken
  by it and the shell sat inside the 13px dock radius the moment its
  10-tick grace expired — re-docked ~183ms after every KeyB whenever the
  ship flew right. A nose-worn shell never bit (the launch outruns the
  ship; the gap at grace expiry is 16 > 13), which is why it hid in plain
  sight through the rounds before. Proven on the scout run's pod-machine
  timeline, then fixed as a law: the proximity vacuum is **park-only** at
  both seats — the ship still takes home a shell parked at the screen
  edge (#2823's touch-recall stands) and the recall verb (B → return →
  dock-on-arrival) is untouched. Four new rtypecheck laws carry it, and
  their bite is proven by revert: on the old code the seat-1 law fails
  "re-docked at tick 9 (grace expiry)". One open observation recorded,
  NOT filed: the CPU wing's pod went to `-` 0.6s after a death in the
  lifecycle probe — all seven static null-write paths are excluded, root
  cause unknown, a future round should probe it live (no fix ships on a
  guess). **Resolved in round 10 (#9810, slot b) — by design, no fix
  owed:** the live probe caught the full lifecycle (wing `live/attached/nose`
  → `down` + pod `-` → `live` again with the pod still `-`, across three
  cycles), and the eighth path the static sweep had excluded is
  `killShip`'s polymorphic host: an attached shell burns with its pilot at
  BOTH seats (`host.pod = null`, host === the wing for `killWing`), and
  `respawnWing`'s fresh hull carries `pod: null` — the wing obeys seat
  one's own law exactly.

- **CLOSED by #8957 — the cabinet's fourth item arrived: the MISSILE
  upgrade (scout, SCOUT R-TYPE #8957, slot e; built the same session):**
  the original R-Type (Irem, arcade, 1987) carries four items — laser
  crystal, Speed Up, Bit and Missile: "when the Missile upgrade is
  collected, firing the main shot also fires two homing missiles at the
  same time, including when charging a Wave Cannon shot." This rebuild
  carried three of the four and the bombs (#8854), but no missile for the
  pilot anywhere — every missile in the sim was an enemy hunter weapon.
  The scout proved it by play (attract, an organic desktop run to a
  Phase-1 clear on the last life, the fixture tour to the finale, the
  phone legs, zero page errors): the pod stream never offered the fourth
  case. **The build:** the M pod rides leg 1 at a fixed spot (scroll 940,
  y 120 — the dcap/scap/ocop/hcap pattern, authored y, zero rng, the
  tuned streams stay themselves, and it re-rides every loop because the
  loop rebuilds leg 1's schedule). **The arm:** `ship.missiles` per hull
  (S4 symmetry), +500 on the first pod and +1000 on the spare like every
  spare in the house; it rides `stateHash` as sim truth and the wreck
  strips it with the hull (power-armour law — respawn rebuilds the ship).
  **The verb-less law:** every main-shot event per hull — vulcan press,
  charged release, double press, lance release, wave release — looses a
  pair (two darts in a V at ±0.45 rad); they hunt the nearest threat for
  `CFG.mslHome` 240 ticks (the hunter's own budget, mirrored — a missile
  never loops the screen), then straighten and sail past; six in flight
  is the cap (`CFG.mslCap`) so the stream never floods; each dart bites
  for one and spends itself on the first body it touches, plating clanking
  like it clanks the stream. **The art:** the house capsule silhouette in
  amber with a walking dart stamp; the dart in flight is the hunter's own
  rotating silhouette turned around with a two-frame exhaust; one amber
  bead behind the option beads on the gear row says the pair is aboard.
  The pod speaks its own name (two dart clacks and a case snap — the
  dcap/scap/ocap/hcap family), and the loose is a quiet zip UNDER the
  stream: the pair rides every main shot, so it may not drown the gun.
  **The prove-red:** cutting the press hook reddens the pair law and the
  cap law (msls=0); the #8493 pins re-recorded with the hash shape (the
  pod rides past the pin window — the autopilot's stream is untouched);
  winnability re-measured: solo 5/12, co-op 7/12 — the floors hold.
  rtypecheck carries the laws (arm and spare, press and cap, the release,
  the hunt and the straighten, the bite, the strip, the hash, the seat-two
  symmetry, the fixed spot, and the browser leg's bead and real-key pair)
  with the pins re-recorded.

- ~~**#9847 (scout round 11): the pair answers the hold (builder):** the
  arcade's M pod keeps loosing while the guns are suppressed — the source
  law is explicit ("your guns won't fire while charging the Wave Beam, but
  missiles will continue to launch from the R-9a") — but #8957's pair rode
  the press/release events only, so a held charge arm drank in total
  silence. `holdMissiles(gs, s)` now runs inside every charge arm's hold
  branch (vulcan/laser/wave, ship and wing): the stream stays suppressed
  (#9087's price law untouched), the pair launches on the press's own
  rhythm (`CFG.vulcanCd` between launches) under the same live cap, and any
  successful launch — press, release or hold — reschedules the next one
  (`launchMissiles` returns its count and stamps `s.mslHold`). Capped:
  re-check in 6 ticks, not every vulcanCd. Four rtypecheck laws carry it
  and the prove-red drops the hold hook.~~
  **CLOSED by #9847 (slot e)** — shipped in PR #9854 (scout round 11).

- **CLOSED by #8854 — the cabinet's second button arrived: BOMBS
  (scout, SCOUT R-TYPE #8854, slot d; built the same session):** the
  original R-Type (Irem/Namco, arcade, 1987) carries two buttons on the
  stick: the trigger (hold to charge the laser/wave arms) and the BOMB — a
  limited purse of expanding blasts that erase enemy fire in their radius
  and crack armour and the dreads: the cabinet's panic answer to a lane war
  and to plated mass. The scout found that second button missing entirely —
  no purse, no verb on keyboard or pad, no HUD count, four verbs on the ops
  card — proven by play across both legs (an organic desktop run to a second
  game-over, the Phase-1 fixture to the kill, the phone legs, zero page
  errors): every mechanic the README named answered, and the bombs answered
  nowhere. The build gave the cabinet its button back. **The purse:** three
  bombs per run — CONTINUE refills it, death never does, the count carries
  across stages and loops, and it rides `stateHash` as sim truth (#8493's
  pinned stream re-recorded with the two new mixes; the autopilot never
  bombs, so the winnability waters are byte-identical). **The verb:** KeyY
  on the keyboard, edge-detected like POD/WEAR — a press spends one and
  opens the burst at the hull's position; an empty purse is silent. The
  phone pad carries it as a fifth button: the R1 shoulder in the full
  layout, a fifth chip (violet, `data-vc="e"`) in the dpad row —
  VirtualControls' new `fifthAction` prop, which no shipped game passes but
  R-Type. **The burst:** a ring grows from 0 to r 72 over 24 ticks and fades
  over 6 more; every tick it erases enemy bullets and missiles inside it,
  one-shots soft bodies (hp ≤ 2), and takes armour a flat 5 per burst —
  exactly one bite per body per burst, the hull-segments' Infinity armour
  eats it like it eats shots, the gond answers through its own cascade (the
  ring law was never the vulcan's to break), the PHASE-1 heart takes the
  bite through SEALED plating — one bite per burst, and the last bite opens
  the death cascade and the fork exactly like the gun's — and the
  Dobkeratops' flesh pool feels it from anywhere on the field. Phase-2's
  vent law stands untouched: its plating eats the bomb like it eats shots.
  The hull is NOT immune — contact still kills; the bomb is fire control,
  not a shield. **The art:** two hard rims (the portal's own idiom) over a
  collapsing white core with eight turning gold teeth; the HUD gear row
  wears `B` + one gold spark per bomb, dark sockets when spent. **The law
  it measured on the way in:** React registers touchstart as PASSIVE at the
  root, so a chip's `preventDefault` cannot stop the browser's compat mouse
  events — every tap delivered keydown twice and press verbs fired twice per
  tap (POD launched and recalled, THROW burned two orbs, WEAR flipped and
  flipped back — pre-existing on the shipped chips, caught here on the new
  one). One timeStamp stamp per chip: a mouse-down within a second of that
  chip's touchend is the echo, not a click; real mice pass untouched.
  rtypecheck carries the bomb's laws (purse and edge, ring clock, fire
  control, the bite matrix, the dreads, purse truth, hash, static wiring,
  and KeyY live in the browser) with the #8493 pins re-recorded; the pad
  battery stayed green through the component change (padtypecheck 172/172,
  padlayoutcheck 42/42, vpadcheck 1018/1018).

- **CLOSED by #8508 — the road forks, and the road has its own place
  (scout, SCOUT R-TYPE #7294, slot d; #8493 slice 1; #8508 the bridgehead):**
  the cabinet's hidden alternate routes were absent — every run walked the
  same spine and a player who knew R-Type reached the first clear banner
  looking for the disc hole and found none. #8493 gave the fork its spine:
  the disc turns at the leg-1 gate when the Phase-1 heart stops, fly into it
  and the next leg runs as the hidden road — slab bands with mounted guns,
  the crawler hunt from behind (#8117), a pod and a duelist, the fortress
  mid-gape, leg 2's violet sky. #8508 gave the taken road its own
  bridgehead: leg 3 runs the road's own table (`WAVES_ALT3` — slabs, the rear
  hunt, the standing duel, an O capsule before the gate), the road's sky and
  crust ride through it, and the run ends at the **road's gate** — the same
  walker grammar on the wound's own flesh: thirty hits instead of twenty-six,
  and a five-round straight fan at 1.5 instead of the three ricochets (the
  straight road's gate teaches "keep moving"; the road's gate teaches "read
  the fan and hold your lane"). CONTINUE re-opens the taken road's legs —
  once taken, the road stays taken for the run, the second chance included
  (this closed the hidden road's continue hole too: it had been re-opening
  the straight table). The straight road stays byte-identical (the hash pins
  hold), the hidden road is winnable to the end (the same autopilot clears
  it on a third of seeds — the gamble stays a gamble), and the laws pin the
  bridgehead (`bridge-deaf` proves the suite sees it revert). **The later
  round shipped:** the cabinet's alternate areas are whole areas — the boss
  beyond the gate's variant is the Wound (#9199), and the second road beyond
  it (#9596) opens leg 4 with its own table and its own clear.

- **CLOSED by #7372 item 4** — the campaign ends now (scout, SCOUT R-TYPE
  #7294): the cabinet's finale is live. Irem's six areas end on a final heart
  and an ending; here the escalation cap's heart — the Dobkeratops of loop 3
  (RAMP.cap), the last heart the cabinet asks for — is the curtain's trigger:
  when its cascade stops, the STAGE CLEAR banner expires into the FINALE
  instead of loopStage. The field empties (the fleet is broken), a warm dawn
  wash clears the sky over 180 ticks, the convoy rides home for 360 (camera +
  hull drift right, ember motes stream past), and the card owns the frame for
  360 in the attract panel's own language — "THE BYDO HEART IS SILENT" /
  "THE CONVOY RIDES HOME" / the score line / a blinking "THE END" — then the
  cabinet returns to attract (a key skips, but only after the opening hold,
  so mashing at the kill cannot eat the ending). Below the cap the loop still
  runs: loop 2's clear still hands to loop 3 (boundary pinned). Fidelity
  interpretation (#237 rule, recorded): the scout read the cabinet as six
  areas ending on a final heart + ending; this engine's looping stage
  compresses that arc (#2911's recorded compression), and the curtain falls
  on the heart at the escalation cap so #7360's arc is the campaign's spine —
  ending after the scout's literal six areas (two loops) would strand
  RAMP.cap, unreachable in play. Zero rng (the sequence is tick arithmetic);
  all art original and in code, era palette, compared against our own attract
  card. The winnability waters measure loop 0/1 gates and stay byte-identical.
  The ESCALATION half was **CLOSED by #7360**: loop >= 1 merges the closing
  ranks (scroll +4% per loop, hearts +12%, an authored extra-spawn tier per
  leg, the LOOP n voice at the clear), saturating at loop 3 so the hard loop
  is winnable; loop 0 IS the base table, byte-identical. Measured, not
  assumed: the autopilot's gate-1 fall is 6/6 seeds at loop 0 and 5/6 at
  loop 1 — winnable, and harder.
- **CLOSED by #11105** — the loop's other half (scout, SCOUT R-TYPE #11105):
   #7360 closed the scroll + hearts half of the cabinet's loop-2 package, but
   the named source (shmups.wiki R-Type/Strategy, Basic Strategy) also says
   "losing your force if you have it" and "enemies take more hits and fire
   more rapidly". Both halves now stand: `loopStage` strips BOTH seats'
   shells whatever state they held (the strip is state-blind; the blue
   capsule still rides the loop's schedule — scheduleFor merges the base
   table — so the Force is re-earned, not gone), and `RAMP.fire` (+8% per
   loop, resolved by `escalate()` beside scroll/hearts, saturating at
   RAMP.cap) shrinks every mob fire gap through `fireGap(gs, base)` — all
   nine mob clocks (the turret's wall + aimed guns, the pod launcher, the
   crawler's hold and its fire, the duelist, the gond's spawn and both
   resets). The authored boss fans (the maw's, the fortress's, Dobkeratops'
   rotation, the finale) stand as pinned fights — the loop's pressure lands
   on the stage's mobs, where a player spends their ticks. Loop 0 resolves
   fireMul 1, so the base table stays byte-identical (#7360's law). The loss
   is voiced by a falling two-note (forcelost / wingforcelost) under the
   loopin's climb. Measured: 539/539 — six new laws pin the ramp, the gap
   arithmetic, the tempered arrival, the earlier first shot (tick 48 → 44 at
   loop 1), the both-seat strip and the surviving fcap trigger; hand-planting
   `fire: 0` turned the four fire laws red (535/539), restoring green.
- **CLOSED by #7372** — the starting arm charges now (scout, SCOUT R-TYPE
  #7294): the cabinet's default shot charges from the first second. Hold the
  trigger and the drink climbs — the HUD's three tier boxes light at the
  release floor (10 ticks) and the two tier breaks (25/50), with a rising
  whine you hear drink — and the release looses a gold charged round that
  bites 2/3/4 by tier: a fighter the stream needs two of dies in one bite.
  A tap under the floor still only streams, the drink empties on a capsule
  change or a wreck and never leaks into a new arm. Fidelity interpretation
  (#7372 item 1): the charged round is this rebuild's reading of the
  cabinet's charge shot — one gold orb per tier, original art, within the
  era's palette. **SUPERSEDED by #9087 on the stream law**: this bullet
  originally read "VULCAN keeps streaming while the hold drinks charge" and
  pinned an autopilot that never released — the original's central
  trade-off says the charge BLOCKS the stream, so under #9087 the press
  answers with one volley, the hold drinks in silence and the release
  bites; the autopilot drinks-to-the-bite cadence replaced the hold-forever
  pin and the winnability waters were re-measured, not assumed.
- **CLOSED by #7372** — the Force pod fires now (scout, SCOUT R-TYPE #7294,
  PR #7399): a deployed shell streams forward on its own cadence — the
  cabinet's forward gun; attached or flying home it stays a shield.
- **CLOSED by #7372** — the world changes now (scout, SCOUT R-TYPE #7294):
  every leg fights over its own sky. Leg 1 keeps the cabinet's indigo open
  sky (untouched); leg 2 is high orbit — a steel sky, cold nebulae and the
  planet's dark limb under the field; leg 3 is the descent to the Bydo
  bridgehead — an ember sky, warm haze and a seeded jagged crust on the
  horizon, the area's own ground. The loop drifts the sky one deterministic
  step per loop (cool → violet → ember, saturating at RAMP.cap = 3), so the
  endless campaign changes its world too. All original, all in code, within
  the era's palette; the stars, sparkle and vignette are shared — only the
  world's paint changes. Fidelity interpretation: the cabinet's area biomes
  are this rebuild's reading — original art, nothing borrowed.

- **CLOSED by #2922** — the capsule list is complete: the Half-Capsule (H) is
  a fixed-spot pod on leg 1's upper lane (authored y 44 at camX 620, zero rng
  like its siblings). It steps the ARM down one level of the lineage — wave to
  lance, lance to vulcan, D to vulcan (D sits between Vulcan and the lance, so
  its half is the floor arm) — and the lance charge dies with the lance. At the
  vulcan there is nothing to halve: floor and spares pay 1000 like every spare
  in the house. Fidelity interpretation (#237, recorded): in the cabinet H is a
  WEAPON pod — the options orbs are shield-guns, not a weapon level, so H never
  casts them off; only the wreck does (power-armour law untouched). Seat two
  takes its own falls (S4). Teal case with a white down-chevron, a falling
  slide for a voice — the sound of an arm cooling.

- **CLOSED by #2901** — core speed-up past 1000: the desperation phase is
  live — 1000 ticks of camera-lock on a beating Phase-1 core latches `hot`,
  the maw cycle runs at double tick-rate until the heart stops (the S3
  enrage shape), the hull flushes ember and shudders, the horns bite an
  octave up, and the panic is sim truth (`stateHash`); every rebuilt dread
  gets its own timer.
- **CLOSED by #2911** — Stage 2 "Dobkeratops": the walking tank is the stage's
  third gate. The fortress's wreck now opens LEG 3 ("STAGE 2 : THE BRIDGEHEAD"),
  a short authored run to STAGE_END3 where the camera locks and the tank walks
  in off the right edge on four animated legs (footfall thuds + screen chatter),
  plants at its station, and answers on a telegraphed cycle: 30 ticks after the
  horn the maw looses a three-round fan of RICOCHET fireballs that bounce off
  the ceiling/floor rails, so the safe lane keeps moving. Flesh-armour: slab and
  legs all spend one 26-point pool (no vent to hunt); the belly alley under the
  slab is open sky for pilot and shots alike; the slab face grinds what boards
  it. Its death staggers: legs buckle front-to-back, then the carapace seams
  blow — only then does STAGE CLEAR roll. Zero rng the whole gate: aimed
  volleys, tick-arithmetic reseal, so every seed's tuned stream stays itself.
  The autopilot and wing fold their bullet predictions through the same bounce
  (`foldY`) — a ricochet lane never reads safe to the brains that must dodge it.
- **CLOSED by #2922** — The full capsule list beyond three arms (Options,
  Double, Speed Up, Half-Capsules): #2915 Part 1 landed Double (twin vulcan)
  and Speed Up as fixed-spot pods; #2919 landed Options (the mirrored
  shield-gun pair); #2922 landed Half-Capsule (the arm steps down — see the
  H note at the head of this list).
- **CLOSED by #2925** — Option-launch, the arcade's throw: N (seat one) and H
  (seat two) hurl every DOCKED orb forward as a one-shot drone at 4 px/tick,
  straight down its lane. Soft Bydo eat the hit and the orb with it (the pod's
  ram damage, one bite — the kill spends the drone); armour refuses and burns
  it on the face exactly like the shell is refused; whatever reaches nothing is
  spent at the horizon. Flying orbs fire nothing — the wall travels with them,
  so the throw is a real trade: firepower out, safety out. Spend the pair and
  the armour slot opens again: the next O pod re-arms it (a fresh 500, not a
  spare's 1000). A wreck strips docked and airborne orbs alike (power-armour
  law untouched), seats throw their own pairs (S4). Fidelity interpretation
  (#237, recorded): the cabinet shares one launch button between shell and
  orbs, but B is already POD in this engine, so the throw got its own verb in
  each seat's cluster (N/M beside B/C; H beside G); and the issue's word is
  DISPOSABLE — no mid-flight recall, the spend is the hit.
- **CLOSED by #2931** — Options-launch reaches the thumb: the phone pad grew
  VirtualControls' third action (the shape Double Dragon/Prince of Persia/
  Excitebike already use — still ONE pad, Jon's no-second-pad rule stands), a
  **THROW** button beside POD dispatching the exact `KeyN` the keyboard throw
  hears. A thumb with orbs docked trades the wall for the pair; with none
  aboard the tap is silence, per law. Seat two stays keyboard-only (H) per the
  multiplayer rule. Proven by two browser laws (pad carries the verb; a real
  pointer tap on the button throws) — and the tap law goes red when the code
  line is hand-mutated KeyN→KeyZ: the thumb's tap becomes a fire, the wall
  stays docked, the law catches it.
- **CLOSED by #2934** — An armed Williams-style duelist for variety: the
  shelf's first enemy that **reacts to you** instead of to the camera. In the
  spirit of the pursuers Williams defined in *Defender* (1981) — fidelity
  interpretation (#237, recorded on the issue): Irem's R-Type has no such ship,
  which is exactly why the gap said "for variety"; the README's own words are
  the spec. Three authored entries (leg 1 ×2 at y 76/158, leg 2 ×1 at y 122),
  zero rng — the entry is seed-blind and pressed streams replay hash-for-hash.
  The law: hunt the NEARER hull (S4 decoy law generalises) across every lane at
  1.15 px/tick — slower than your stick, so it is dodgeable; hold a 110-px
  stand-off (pressure, never a cheap body-check); fire aimed rounds every 110
  with the eye glowing white over the last 24 (the sim's cd, read honestly by
  the art); and when the duel-clock hits 260, crouch 40 (whole hull shudders)
  and throw ONE straight pass at 1.75 — the commitment never curves, so a
  walking pilot slips it and the grind takes the rest. Soft: two vulcan rounds,
  a shell ram, a thrown orb or the four-bit orbit fold it (300, pod money); the
  body kills at contact. The autopilot and the wing score the crouch and the
  pass, and while a hunter holds the lane the pilot keeps walking — but slab
  commitments and hunter intercepts outrank the duel (the first strafe wiring
  traded slabs for jinks and solo winnability fell to 2/12; guarding the
  commitments put it at 8/12, above the pre-duel 7).
- **CLOSED by #2937** — carriers answer back: the bay fires. A hit that leaves
  the ferry ALIVE looses one STING — a light cyan interceptor aimed at the
  nearer hull at the instant of launch and committed from then on (no tracking,
  no lanes; not being there is the dodge — the discipline the duel's pass
  teaches). The bay has a cycle time (80 ticks): a vulcan stream is answered
  with darts, not a swarm. The kill shot looses nothing but cargo — the wreck
  law (#2835) stands untouched. Soft airframe: one vulcan, a shell ram, a
  thrown orb or the orbit fold it (200, turret money); the body kills at
  contact. Zero rng — the aim is arithmetic on live positions, the cooldown is
  tick-arithmetic — so the autopilot's own stream answering the leg-2 carriers
  raises the same darts on every seed. Both brains read the intercept (its lane
  goes hot the way the duel's dash does: where it's going, not where it is),
  and the dart rides stateHash like every other body.
- **CLOSED by #2938** — the duel on steel: the hunter obeys the armour it
   hunts over. Read decision from the issue's fork (refuse-and-shove vs a
   burn-off spark): BOTH, by phase. The prowling phases (enter/hunt/windup)
   are shoved clear of the lip they reach over and cry once on the steel
   (`duelgrind`) — the same law the shell and the thrown orb already obey
   ("armour refuses and burns"), so a hover with wings inside a plate is gone.
   A committed dash is different: it was sold to the pilot as *grind, edge, or
   grave* — so against a slab it takes the edge and BURNS on the face (no
   payout: the spend is the pass). The plate becomes cover: hiding the duel
   behind a slab is the near-miss dodge made physical. Round two: the aimed
   shot is now the hunter's OWN crimson dart (`dart` marker; hull-dark
   fletching, hot tip) — the eye reads which gun fired before it finds the
   shooter. The phone-scale telegraph grows: while cd <= warn the eye-halo
   spills ahead of the nose and widens as the round loads; the dash trail is
   three rows of heat, not two; the release flash (`flashT`) lands the crouch's
   promise at the exact tick the pass launches. And the bridgehead duels:
   leg 3 fields one authored hunter (at:200 y:100, zero rng, before the tank's
   lock at 340) so the stage closes the way it opened — winnability holds at
   7/12 (floor 4; still above the pre-duel 7). Proven by six sim+browser laws
   and four named mutants (`duel-ghost`, `coast-through`, `dart-plain`,
   `flash-deaf`). The issue's last two wants (near-miss dodge reward, wingman
   cover-fire) shipped two passes later — see #2952 below.
- **CLOSED by #2951** — Phase-2 salvos pre-dodge: the fan now carries a
  `volley` mark (sim truth — stateHash mixes positions, so pins and tuned
  streams are untouched), and both brains slip the line. `fanSlip` reads the
  marked rounds' straight crossings: while any crosses within 12 px of the
  hull, the hull steps off the line AWAY from the crossing point and rides
  the gap until the air clears — 12 px is the midpoint between the fan's
  outer rounds (±24 at the station) and inside the vent's ±16 damage window,
  so the stream never quits the throat and the kill-race keeps its pace.
  The instruments found the honest root: the lane field's crossing-time
  numerator had been inverted since S1 (`(px - b.x)` — negative for every
  round ahead, so `consider(t>0)` never fired and both brains were blind to
  straight fire; measured: a round 50 px out bought zero reaction, and the
  pilot survived on strafe cadence and kill-races, grazing volleys by 0–5 px
  on several seeds). Signs fixed for bullets, larva dives and duel dashes in
  both brains (sting and missile branches were already correct). Nine laws +
  two mutants (`pre-dodge-deaf`, `cross-blind`); solo winnable rose 7→8 of
  12 seeds, co-op 12/12, zero p2 deaths across the twelve.
- **CLOSED by #2952** — the duel pays attention back: the two wants left
  follow-up by #2938 now ship. *The dodge pays*: the dash keeps a near-miss
  ledger (`e.near`, opened at the release tick, sampled only while a hull is
  live, naked and abeam), and a pass that dies off-screen having touched
  nobody pays `DUEL.grazeScore` (150 — less than the kill) with a chirp and a
  `+150` wink over the hull it missed. A pass spent on steel (#2938) or on a
  hull (`e.spent`, stamped at both body-contact sites) stays unpaid — only the
  pilot who wasn't there collects. Band 8–16 px: inside 8 was already a hit;
  beyond 16 was never a near miss. *Cover-fire*: when a hunter is in
  windup/dash within `DUEL.cover` (140 px) of seat one, the wing answers
  regardless of its own lane tempo (`pad.a`) and edges up to 12 px toward the
  threat's line — suppress outranks loot, the vent outranks suppress, and the
  risk field still rules the lane, so the wing never parks inside the pass it
  answers (proven on seeds 1..4 with both brains). Both rules zero-rng:
  arithmetic on live positions, pressed streams replay hash-for-hash. Five
  laws + two mutants (`graze-blind`, `cover-deaf`).
- **CLOSED by #2972** — the wing brain deploys its shell on its own initiative:
  with the seed docked, the launch lane FIRE-breathable (no round, hunter, sting
  or diving larva crossing within 12 ticks — the cargo law's own number) and a
  SOFT body working that lane ahead (turret, gun-pod, carrier, duelist — armour
  is never bait), seat two throws: the ram line crushes what it meets and the
  parked shell plugs fresh rounds at the right edge until the source line
  clears, when the same verb brings it home. Hand-off outranks initiative; a
  human seat keeps its veto. Zero rng, no new persistent state; co-op holds
  12/12 with the throw live (see the #2972 note above for the full law and
  the ceremony proof).
- **CLOSED by #2980** — a dark seat gets no free life: the stage-clear loop now
  returns a burned seat with one ticket on its partner's carry (symmetric per
  seat, naked hull, mercy, human flag kept; both-dark pays nothing and the
  curtain still falls). See the #2980 note above for the full law, the voice
  and the zero-rng/hash-honesty proofs.

- **CLOSED by #7717** — the run ends with a continue now (scout, SCOUT R-TYPE
  #7294): the cabinet asks before it ends. When both pools burn the field freezes
  under a CONTINUE card — the countdown in the cabinet's red, a tick on every
  whole second lost, PUSH FIRE blinking under it — and taking it re-opens the leg
  the run fell on: the bank refills to the full three on BOTH seats (a dark seat
  comes back lit, its human flag kept), the gear strips the way a wreck strips
  it, the fallen hearts do not ride back onto the field, the loop the run reached
  is not rewound, and the score carries exactly as a cabinet carries it. Letting
  the window lapse falls to the game-over card as before (#7364's shape in this
  engine). Zero rng by construction; the window's clock is shell juice (never in
  `gs`), so the tuned streams and the winnability waters stay byte-identical —
  six sim laws + three browser laws + two mutants (`cont-poor`, `cont-leak`).

- **SHIPPED (#7730) — the bed under the fight:** the cabinet drove a synth
  loop under every area; this rebuild flew silent between kills. The `rtype`
  bed (AudioController's MUSIC table — an original composition for this build,
  the Andalusian Am-G-F-E descent under a fast arpeggio and an octave-pumping
  left hand; none of the 1987 cabinet's notes ride here) now runs from the
  first tick of a real run and stops with it: attract stays silent-safe
  (#3018), the continue window, the over card and the curtain each own their
  silence, `?` ducks the bed to 0.15 while the ops card reads (#3047), and the
  mount's cleanup takes the bed down with it (#2336). Zero `gs` surface — the
  bed is presentation, `stateHash` untouched; the harness reset stays silent.
  The DEV probe carries `music()` (`_musicState`) so a law can watch the bed.

- **SHIPPED (#7730) — the seat-two invitation goes touch-aware:** `SEAT 2 :
  WASD+F` no longer rides by the dual pools on a thumb-only screen, and the
  attract card's two seat-two lines say the truth there — the CPU holds seat
  two, the wingman flies with you (#2971's idiom, Contra: the touch copy says
  so instead of teaching verbs a thumb cannot press; `?touch=1` pins the touch
  copy for the harness). The dual pools themselves stay — the wing's tickets
  are keyboard-free to read.

- **CLOSED by #7981** — the Stage-1 ring turns now (scout, SCOUT R-TYPE
  #7294): the cabinet's mid-setpiece has a home. Gondran rides leg 1 at camX
  460 — a circle of six orbs rotating round a master core on pure tick
  arithmetic, one orb answering with an aimed round per staggered clock while
  the ring is still inbound (the guard fires at the pilot who approaches; once
  it is past the hull's column it is a silent wreck the scroll carries away).
  The orbs are soft: the vulcan stream pops them one by one (+100 each). The
  heart behind them is armoured to the stream — the vulcan clanks and dies on
  it — and open to the charge arms while the circle turns; once the ring has
  fallen the heart stands open to everything, and its cascade takes the ring
  off the field. Body contact is honest (a live orb or the core grinds the
  hull, both seats), and both brains read the circle range-aware: at distance
  it is a kill zone — the stream pops its orbs on contact, so the pilot holds
  the band and fires — and close in it is a wall of bodies whose lanes score
  as one. The ring's truth rides `stateHash` (the heart, the cascade, every
  orb still standing). Zero rng by construction — the rotation is tick
  arithmetic and the fire order walks the live orbs in index order, so the
  tuned streams and the winnability waters stay byte-identical. Ten laws +
  two mutants (`core-soft`, `ring-still`). The mid-setpiece is not a gate:
  the maw law stands untouched.
- **CLOSED by #8117** — the Force rides either end now, and the world fires
  from behind (scout, SCOUT R-TYPE #7294): the cabinet's ATTACH button
  connects the Force to EITHER end of the ship, and rear-attaching is the
  cabinet's repeated lesson — stage 3 puts turrets behind you, stage 4 crawls
  mobs in from off the left edge, and the stage 6/7 guides all say to wear the
  shell at the back. Here the shell plugs the nose and the world never fires
  from behind at all, so the cabinet's rear-defense vocabulary had no
  counterpart: a player who knew the stick never met the moment the Force
  turns around. Now WEAR (KeyT / the pad's D button) flips the mounted shell
  nose↔tail — deploy untouched, recall homing to the WORN end, the worn end
  riding `stateHash` — and the CRAWLER crawls in off the left edge, holds a
  stand-off behind the hull's column, tracks the nearer hull's band and spits
  flat chase rounds before charging through: the tail-worn shell plugs the
  rounds and crushes the charge, the nose-worn shell answers too late. See the
  #8117 design note above for the keep-out, the flat-round fold and the
  measured floors (solo 6/12, co-op 8/12).
- **CLOSED by #8148** — seat two's shell turns around now: the cabinet's
  stage-6/7 guides put the rear shell on EVERY hull, and here the wing's pod
  stayed nose-only because WEAR was seat-one's verb and the wing's cluster
  (WASD/F/G/H) had no wear key. **R** is the wing's own WEAR (keyboard-only —
  Jon's multiplayer rule keeps ONE touchpad, and on a thumb-only screen the
  CPU holds seat two (#7730) and wears the tail itself): the sim edge-detects
  the press, the mount flips, the shell rides the worn end, deploy streams
  forward from wherever it wore, recall and the loop-carry come home to the
  WORN end, and the plug law (reading `pd.x/pd.y`) answers at the wing's own
  column. The worn end is sim truth on both hulls — `stateHash` mixes the
  wing's mount alongside its position, so a decoration stays deaf. The CPU
  wingman plays the autopilot's lesson verbatim — tail while a crawler holds
  the field, nose back when the yard clears, and a shell seat one has called
  away (hand) is never re-worn, per-hull gear — and the wing's risk field
  grew the #8117 keep-out verbatim (flat rear round or charging crawler body
  within 24 ticks and 24 px of the wing's line → walk off it; clear-but-near
  → hold station), the answer to the ping-pong the rear read alone could not
  settle. Zero rng anywhere new; the solo (wing-null) path is untouched by
  construction. 20 laws (18 sim + 2 browser) + prove-red (broke the flip
  guard → 8 red).
- **CLOSED by #8024 item 2** — Stage 1 flies inside the wound now (scout,
  SCOUT R-TYPE #7294): leg 1 opens inside the colony interior — floor and
  ceiling bands of marrow-umber flesh, breathing, ribbed, with turrets
  embedded in their faces and the flight threading the corridor. The bands
  are a heightmap — `colDepthC/colDepthF(x)` sines of world x (ZERO rng:
  the sim's draw count stays at zero) — spawned as 32 px `hullseg` chunks
  with `wall:1` by `spawnColony(gs)`, gated `gs.leg === 1 && !gs.camLock`.
  Wall chunks ride the solidity machinery for free (grind, clank, duelist
  shove, lane-risk); larvae and pods pass through, duelists get shoved, and
  capsules never end up buried (per-tick clamp). Floor slabs give way
  same-face — a slab's span yields its FLOOR chunks while the ceiling keeps
  breathing above, because the lip fight is the same-face anchor. Wall guns
  fire **HORIZONTAL** (`vx:-1.3`, `e.aim = Math.PI`): measured, an aimed
  round from a face is a duel the flip-band pilot cannot win (it spent the
  teach bank and the win floor), while a horizontal one only hunts the hull
  flying AT the wound. Cadence is tick arithmetic, not rng:
  `COLONY.cdF + ((e.id*37)%61)`, first shot `130 + ((id*53)%70)`. The
  autopilot's slab find excludes wall chunks, the no-safe-lane commit takes
  the slab's open side clamped to the corridor's worst-case faces, and wall
  chunks score a wider lane net (margin 16 vs 12, look-ahead 48 vs 16 —
  the faces step ~12 px between 32 px chunks). Art: WORLD[1] repainted to
  the marrow umber with spore-mote stars and a membrane-breath wash;
  growth nodes INSIDE the band only (#2938), vein rims pulsing on the
  chunk's `e.anim`, flesh sockets, warm ember tracers. 12 colony laws
  (371/371 measured); prove-red: breaking the floor-chunk give-way reddens
  exactly the slab law (370/371). The teach curve stands — `leg2Lives >= 2`
  on seed 1 with the baseline's exact death log; bot floor solo 5/12 (floor
  4), co-op 7/12 (floor 6). Item 4 (the opening density judgment) stays
  OPEN — the winnability floor owns it; legs 2–3 are untouched (crawlers
  and the finale live outside the colony).
- **CLOSED by #8024 item 3** — the basic pilot arrives Stage 2 with the
  cabinet's spare (measured, #7982's honest gap): the first slab now rides the
  FLOOR the way @500's does. As a ceiling slab its gun dangled at the pilot's
  flip-band (muzzle y99 inside the 84..114 band) and the aimed round landed —
  one life gone before the ring, the Gondran guard's aimed round took the
  second. Floor-mounted, the same round threads under the band and the
  teach-curve run keeps 2/3/1/3 lives into leg 2 on seeds 1-4 (seed 1 is the
  pin: `leg2Lives >= 2`, #8024's check; the bot floor across seeds 1-12 holds
  at 8/12, above the 4-win bar). The ring's fire law (#7981) stands
  untouched — the gentleness is the Stage 1's, not the ring's; the tuned rng
  streams are byte-identical (authored y only, the turret's x draw unchanged).

- **SHIPPED (#8732, PR #8735) — the rotate card never yields to a live run: a portrait pilot taps to
  start and flies blind under it (scout, SCOUT R-TYPE #7294, slot e):** on a
  390x844 phone the cabinet's 320x224 letterboxes to a band, and the ROTATE YOUR
  PHONE card (#1147) covers that band whole; the shell's universal tap-to-start
  law starts the run under the unanswered card, and the card is click-through by
  law (#1673), so the pilot's taps fly the ship while the card hides the field —
  the scout's phone leg played its whole opening blind until the small PLAY IN
  PORTRAIT button was found and tapped. The card asks before play and should
  answer itself to the first tap-through: a tap that reaches the game is a tap
  that chose play over rotation — and the answer must be recorded from mount,
  because the card's wide-canvas scan rides a 500ms interval and can land AFTER
  the first tap on a cold boot. Rotation still clears it on its own; the button
  stays. Filed #8732, built in-session: the card answers itself to the first
  tap-through (a mount-time pointerdown listener), and rtypecheck gained the
  three laws — the card stands over the attract face, the one tap starts the
  run AND clears it, and the tap that beats the scan still answers it.
- **SHIPPED (#8757) — a burned seat one goes silent: the wing carries the stage and the
  frame never says so (scout, SCOUT R-TYPE #7294, slot e):** every other seat
  transition names itself — the wing joining (`wingin` + the 2P row), the wing
  hanging (`DOWN`), the wing burning out (`winglost` + `SEAT DARK`), a dark seat
  carried home (`p1back`/`wingback` + `PILOT IN`/`SEAT IN`) — but when seat one's
  last life burns and `ship.out` takes the pilot dark, no event, no voice and no
  word reaches the frame: the 1UP pip row simply empties and the score keeps
  climbing off a ship the player no longer flies. In the scout's organic run the
  dark carry lasted 47 s, 34 s and 35 s across one 3.5-minute run — a third of
  it spectating the CPU with no word on the frame — until the wing also burned
  and the CONTINUE card landed on a player never told their seat went dark.
  Mirror #2980 shipped: `seatdark` rings at the burn-out (a lower, longer slide
  than the wing's report — seat one sits below seat two's register, and it only
  rings while the wing can still carry: solo and both-dark rides go to the
  curtain in silence) with a red blink of `PILOT OUT` over the empty lives line
  while the wing flies (`PILOT OUT` ↔ `PILOT IN`, the seats' own pairing), and
  the wreck smokes where it fell. rtypecheck pins the event, the silence laws
  and the word.

The registry entry is `private` until Jon promotes it (#379).

## Harness
- `scripts/rtypecheck.mjs` — 392 sim+browser laws, forty-eight named mutants
  (`armour-blind`, `pod-blind`, `shield-blind`, `pool-blind`,
  `cargo-blind`, `salvo-blind`, `vent-blind`, `panic-deaf`, `tempo-deaf`,
  `hot-leaks`, `cold-guns`, `spasm-deaf`, `ember-mute`, `dobk-blind`,
  `twin-collapse`, `speed-deaf`, `mirror-deaf`, `opts-leak`,
  `launch-deaf`, `rearm-deaf`, `pursuit-deaf`, `commit-deaf`,
  `duel-ghost`, `coast-through`, `dart-plain`, `flash-deaf`,
  `pre-dodge-deaf`, `cross-blind`, `graze-blind`, `cover-deaf`,
  `shell-deaf`, `dark-deaf`, `fare-blind`, `loop-deaf`, `cont-poor`,
  `cont-leak`, `core-soft`, `ring-still`, `answer-deaf`, `cycle-deaf`,
  `half-blind`, `larva-flat`, `pod-flat`, `band-open`, `hud-drop`,
   `wear-deaf`).
- `__rTest` DEV hook: `probe()` (incl. pod/bits/shield/leg/p2 + wing/wingX/
  wingY/wingLives/wingHuman/wingPod/wingBits/wingShield/p1out) / `setup({…})`
  (`force`, `spawnFCap`, `spawnBCap`, `giveBits`, `toPhase1`, `toPhase2`,
  `openMouth`, `openVents`, `coreHp`, `p2hp`, `y`, `wingLives`, `wingOut`,
  `wingHuman`, `wingInv`, `wingY`, `giveWingPod`, `giveWingBits`,
  `spawnCapWing`, `coopOff`, `spawnBitPod:{y,n,x}`, `p2Port`, …) / `start()`.
  Probe also reports `bitpods`, `sway`, `p2port`, `p2dying`, `p2last` (#2835)
  and `p1hot`/`heat` (#2901 — the desperation latch and the raw lock-tick
  count) and `p1ann`/`p1spasm` (#2906 — the HUD ember voice and the telegraph
  twitch counters); setup takes `heat: n` (wind the desperation timer to n
  ticks from ignition, 0 = next tick). #2911 adds probe `p3`/`p3hp`/`p3x`/
  `p3mouth`/`p3walk`/`p3dying`/`p3fire` (the tank and its live ricochets) and
  setup `toDobk`, `openDobk`, `dobkHp: n`. #2915 adds probe `spd`/`wingSpd`
  (speed levels) and setup `giveDouble`, `giveSpeed: n`, `spawnDCap`,
  `spawnSCap`. #2919 adds probe `opts`/`optsDocked`/`optAnn`/`wingOpts`
  (orbs aboard, settled, HUD voice, seat two's pair) and setup `spawnOCap`,
  `giveOptions` (pin both orbs to the mounts; `pinOptions: false` for the
  fly-in), `giveWingOptions`. #2925 adds probe `optsFly`/`wingOptsFly` (drones in the
   air, both seats), setup `throwOptions`/`throwWingOptions` (send the docked
   pair away outright) and the contract pad button `l` (the throw verb).
   #2934 adds probe `duel`/`duelState`/`duelCd` (hunters on the field, their
   phase in the hunt>crouch>pass ritual, and the gun clock), setup
   `spawnDuelist:{y,x,state,t,cd}` (a hunter already on its stand-off), and
   contract `state().duel`. #2951 adds probe `volleys`/`volleyX` (marked fan
   rounds in the air and how far into the yard the nearest one rides) and
   setup `spawnVolley` (three marked rounds crossing the nose). #2952 adds
   probe `grazeAnn` (the near-miss bonus wink's countdown). #2980 adds
   probe `seatAnn`/`seatIn`/`wingOut` (the return wink, which seat came home,
   seat two's dark flag) and setup `p1Out` (burn seat one's tickets — the
   mirror of `wingOut`); #7717 adds `contWind` (wind the CONTINUE window toward
  its expiry — the laws that photograph the card drive the clock from here);
  the stage-clear loop laws drive the gate with
   deterministic `__game.step` batches — late-leg rAF throttling makes
   wall-clock Space pulses too slow to reach the walk-in. #7360 adds probe
   `loop`/`scroll`/`hpMul` (the ramp's sim truth) and setup `loop: n` (wind
   the loop count and re-resolve the ramp BEFORE any boss fixture, so the
   hearts spawn at the loop's multiplier). #8117 adds probe `podMount`
    (the worn end — `nose`/`tail`/`-`), `crawlers`/`crawlerState` (the mob's
    count and its live phase), setup `spawnCrawler:{y}` (the mob enters from
    BEHIND on its own clock — spawnCrawler owns the entry geometry) and the
    contract pad button `wear` (the flip verb, drained like POD/THROW).
- DebugKit (F1): GIVE POD, POD OUT/IN, GIVE BITS, TO PHASE-2, OPEN VENTS,
  SPAWN BIT POD, GIVE LASER, TO PHASE-1, OPEN MAW, HEAT CORE, P2 SEAT IN/OUT, +1 WING LIFE, WING OUT, P1 OUT,
  GEAR THE WING, TO DOBK, DOBK MAW, GIVE DOUBLE, GIVE SPEED UP, SPAWN O POD, GIVE OPTIONS, THROW OPTIONS,
  SPAWN DUELIST, SPAWN VOLLEY, WEAR TAIL/NOSE, SPAWN CRAWLER.
- Contract id `r-type` in `contractGames.mjs` (GAMES + PATTERNS — the pattern
  taps `b` every 97 ticks) and the nightly soak roster (`nightlybot.mjs`).
