# ROBOT LAB — Plaicraft robot-sim kit (issue #1141, stages 1–3)

Route `/robot-lab` · visibility: private · built by forge, 2026-10-28/29.

## Look page (ART.md Rule 1, #10086)

- **Remember seeing:** a teal-glowing robot arm working a dollhouse-scale
  workbench in a night-shift machine shop — a dark room with one warm
  task-light pool on the bench, and a small wrist-cam monitor in the corner
  showing what the gripper sees.
- **Technique:** full 3D at screen resolution (three.js, MeshStandardMaterial),
  no pixels; the bench is real geometry — a 4-joint arm, parallel gripper,
  drawer on rails, spring-hinged cabinet — and every surface is a code-drawn
  texture (grain, seams, stencils, oil stains), never a flat fill.
- **Palette and light:** night shift, and the reason is the task lamp: the room
  stays dark blue-black (clear `#10151f`, fog `#161d2b`, slate panel walls) so
  a warm key (`0xfff2df`) rakes the bench and a cool spot pools the floor; the
  arm and wall strip glow teal (`#35e0c8` / `#2fd8c0`). Wood (`#7c5a38`) and
  the orange crate (`#e0a13c`) are the only warm materials — they are the job.
- **One thing that gets real care:** the arm — machined collars, chamfer
  lights, bolt heads, a gripper that really closes; the room stays quiet so
  the arm reads as the only moving light in it.
- **Not this:** GRIND CITY (also 3D night, but city-scale neon dusk — ROBOT LAB
  is one room at arm's length) and MYST (also 3D interior, but first-person
  stills — ROBOT LAB is a dollhouse view of machinery that really moves).
- **Ours:** the Plaicraft kit is our own fiction — a dollhouse workbench, a
  pump jockey's teal arm, crates and cans as the job; no robot from any other
  game appears.

## What this is
The shared robot sim kit three future games (#1142, #1143, #1144) run on, plus
its QA surface. The sim is pure Node (`src/utils/robot/*` — no DOM, no three);
`index.jsx` only maps body poses to meshes and funnels input.

- `physics.js` — cannon-es world (fixed dt, no RNG → reset(seed)+pads is
  hash-identical in Node and Chrome), FNV pose hash, and `Rail`: an idealized
  prismatic slide with a STAND-CLEAR sweep refusal (closing onto cargo stops).
- `arm.js` — 4-DOF arm (yaw/shoulder/elbow/wrist-pitch), L1=L2=0.30, LG=0.055,
  shoulder on a 0.40 post at y=1.30. Planar IK = damped least squares
  `Δθ = Jᵀ(JJᵀ+λI)⁻¹b`, 8 fixed iterations + a weak gamma→0 bias.
  **Links are kinematic**; carried objects weld kinematically (see gotchas).
- `props.js` — bench, compound drawer (real cavity, mass 1.4 kg), hinged
  cabinet with a weak close-spring + open detent, crate 0.5 kg, can 0.35 kg,
  per-pair contact materials (steel/plastic/wood).
- `episode.js` — Plaicraft episodes: `retrogames-rec/v1` + optional `episode`
  block (task, success, score, methodsUsed, poses @ 6-tick stride). Old v1
  files validate unchanged. `exportEpisodes()` → JSON-lines. localStorage
  store (`retrogames-episodes`, cap 50).
- `index.js` — sim factory, task/goal logic, pointer-tap macros, autopilot
  (drives ONLY pads; shared by attract demo and the harness).

## Stage 2 — SimReady hookup (#1140 shipped; issue #1141)
`assets.js` is the manifest: every physical entity (gripper, crate, can,
drawer, door, bench) carries its SimReady record — supplier, https link (LINK
only, nothing mirrored — CI never downloads; USD→GLB conversion is the
documented manual step outside the network rule), SPDX-ish license, and the
physics the USD layer holds (mass/friction/collider) + provenance.
- **License law** = #1140's `licenseGate()`: per-supplier packs resolve to
  `review` — no mesh enters the shelf until its asset page is checked;
  `never` fails `robokitcheck`; declared gates are recomputed from law.
- **Physics travels with the asset**: transcribed masses/frictions drive the
  live cannon world (drawer 1.6 kg, door 0.9 kg, carton 0.42 kg @ μ 0.5, tin
  0.39 kg @ μ 0.3, bench wood μ 0.32; gripper 2F-85 1.0 kg recorded — links
  are kinematic, force-closure comes with the torque arm). Bodies carry
  `simready` id stamps; gate 9 proves the world wears the manifest.
- **Provenance HUD**: ASSEMBLY strip shows supplier + gate badge + mass per
  part; players see where the physics came from.
- **Episodes pin their physics**: `episode.assets = simready-manifest/1` —
  exported datasets declare which transcribed record they were played with.

## Stage 3 — torque, wrist camera, force-closure (issue #1141)
- **Torque-driven joints**: the servo commands τ = Kp·θ_err + Kd·ω_err +
  gravity feedforward, clamped at per-joint τ_max (`JOINT_SPECS`, desk-arm
  class figures with provenance); θ̈ = (τ − τ_gravity)/I integrates each joint.
  Links stay kinematic bodies (stage-1 solver lessons stand); payload masses
  load the distal joints for real, effort % + SAT flags ride in
  `state().torque/.sat` and the HUD strip.
- **Wrist camera**: live PIP viewport (renderer scissor pass) mounted on the
  hand looking along the finger axis, C toggles, crosshair + label overlay.
- **Force closure**: holding is `n·μ_eff·F_clamp` from the 2F-85 `grip`
  record (40 N setting, rubber μ 0.7, μ_eff = min(pad, asset surface)) vs
  `m·(g+|a|)` smoothed + gross weld deviation > 20 mm. Slam cargo into the
  drawer lip and it slips; a pick the pads can't statically hold is REFUSED
  at the grab (recorded `refused:<slot>` event). SLIP events count in
  `state().slips` and the HUD.
- Manifest rev `simready-manifest/2` (grip block added); episodes pin it.

## Stage 4a — rigid chain, base reaction, juice (issue #1570)
- **Rigid chain**: every link is a dynamic cannon body joined by solver hinges
  (base→yoke→upper→fore→hand; fingers lock to the hand with sliding pivots).
  Joint angles are READ from body poses — collisions and payloads move the
  chain, not just the readout. The stage-3 torque law survives as an
  equal-and-opposite actuator PAIR per joint, and the carried cargo's net
  load (weight + inertial) is applied at the weld point on the hand.
  Rotor-inertia floors (`INERTIA_FLOORS`) keep cannon's thin-box inertias from
  turning ±τmax pairs into ±50 rad/s churn; collision tiers (links ghost
  fixtures, solid vs cargo) keep the drawer/door from pinning the grasp.
- **Base reaction**: the actuator reactions reach the base — a fixed base
  reports `state().baseStrainN` (yaw-hinge solved impulse, cached at post-step
  so snapshot/restore is honest); `mobileBase:true` adds a 2 kg plate that
  slides/tips (`state().baseDelta`), deterministically. HUD: BASE STRAIN row
  (+ ΔX/ΔZ/TILT when mobile).
- **Juice (item 3)**: additive-blend particle pool — cyan sparks on grip
  catch and slip-grind, tan dust on hard landings and releases; effort-pitched
  joint whine (sawtooth blips every 6 ticks, pitch = harshest τ%); grip
  click pair; small camera shake + thud on release. All synthesized, no assets.
- **Route law for the can (gate 6)**: the open door stands along z
  −0.074..+0.147 and the column∧cabinet V wedges anything at bench height
  near x≈0 — the autopilot lifts out FORWARD (z 0.26), crosses the panel span
  there, and pushes straight through the doorway at x=−0.26, carrying the
  can↔grasp offset re-frozen at each phase boundary (the offset rotates with
  hand yaw; per-tick compensation is a servo feedback loop).
- Gates 16–17 (chain law, base reaction) + gate 6 green 12/12 seeds,
  max win 2647 ticks. Mutants proven: prox-reaction removal reddens 5 gates;
  HUD strain-text removal reddens gate 13.

## Prop-side juice (#5142)
The bench props now sound like objects (README gap 2): while the drawer is
under servo drive a speed-pitched rumble rides the slide — noise blips every
3rd tick (read as continuous friction), volume `min(0.10, 0.02 + v·0.28)` and
hum pitch `52 + v·90` Hz both track the rail speed so a yank and a gentle
pull sound different. The noise obeys a spin-up law: 0.08 m/s held past 6
ticks — the drawer's spawn drop onto its rails settles at ≤0.077 m/s decaying
(silent), every real servo pull holds 17+ ticks (measured seeds 1..17).
Latching is an edge, not a level: each prop gets its own timbre at the moment
`drawer.closed()` / `cabinet.closed()` rise — the drawer
a heavy muffled thud (70 Hz sine + noise grind + 220 Hz latch tick), the
door a springier knock + metallic ping (160 Hz triangle + delayed 940 Hz
square + short noise) so neither ever reads like the arm's grip click. Fire
counters (`rumble / drawerClunk / doorClunk`) ride `window.__robotTest.propFx`
(DEV) and reset clears them; robokitcheck gate 19 proves the conditions are
reached in autopilot wins (slide speed + both closed edges, seeds 1/5/9) and
the wiring ships. All synthesized, behind the play-phase gate like the other
stage-4a juice — nothing fires before the AudioContext unlock.

## Win condition
Two tasks, all six subgoals: drawerOpen · crateIn · drawerClosed ·
doorOpen · canIn · doorClosed (score 50/100/50/50/100/50 = 400).
The drawer **refuses to close** when the crate sits on the rail track
(stand-clear). The gripper refuses to hold when it closes on air.

## Inputs (all three recorded, methodsUsed in the episode)
- stick/analog or arrows/dpad: x lateral, y depth; **hold B/Shift** → y lifts.
- A/Space: grab / release / latch handles.
- Tap (raycast → `sim.tap(id, point)`): prop = pick; drawer/door = open;
  point-while-holding = carry and drop there. Tap-only ceiling is 300/400:
  shutting the drawer or the door stays a pad action by design (A latches,
  B/Shift lifts), so the last two goals are never tap-reachable.

## Verify commands
- `npm run robokitcheck` — nineteen gates, all green: determinism (seed+pads =
  identical hashes across processes), analytic servo round-trip (worst |Δ|
  ≤ 50 mm; the near-column dead zone is documented, not hidden), empty-grip
  refusal, stand-clear mechanism (Rail blockFn freezes a slide into an
  occupant), episode validate (good passes / corrupt fails), autopilot wins
  all 6 goals on seeds 1..12, plus stage-2: manifest schema/link-only,
  license-gate recompute (no `never` verdict ships), live physics carries the
  transcribed masses/frictions, episodes pin the manifest revision.
  Stage 3 gates: actuator spec (rated carry inside shoulder τ_max), live
  force-closure (budget = manifest math, weld wears it, under-force pick
  refused), visibility (torque/slip state + WRIST-CAM/torque HUD tripwires).
  Mutant-proven three times: hardcoded crate mass reddens gate 9; silent
  CC0→SCEA relicense reddens gate 8; shoulder τ_max 12→6 reddens gates
  11/12/6 (the carry can't be held).
- `CONTRACT_ONLY=robot-lab npm run contractcheck` — 18/18 including live
  capture replaying hash-equal (the loop honors `contractHoldsLoop()` and
  `reset()` enters play synchronously, so banked ticks belong to the header
  seed).

## Gotchas learned (each cost a debug cycle)
- **Kinematic anchor + solver constraint = fling.** LockConstraint between the
  kinematic hand and a free crate launched it at 3 m/s; between the hand and a
  rail/hinge-driven prop it oscillated the prop (dz sign 28 m runaway). Carried
  bodies are welded kinematically (position/velocity sync each tick) and drawer/
  door latches drive the prop kinematically (`driveTo`/`driveAngle`).
- **Rail clamp feedback:** writing `(clamped − overshoot)/dt` as velocity fires
  the body back the next tick. When clamped, zero the axis velocity instead.
- **Angle convention:** the door angle() is NEGATIVE swung out; driveAngle
  follows angle() — a sign flip here swings the door through the cabinet.
- **IK without the `Jᵀ` factor (applying `A⁻¹b` straight to joints) converges
  nowhere** — silent, not noisy. Replaced by an analytic 2R elbow-up servo with
  per-tick slew limits; the limit-cycle came from the solver flipping branch
  across the wrist singularity.
- **cannon sleeps bodies on contact:** forces and velocity writes are ignored
  on a sleeping body — a held door or latched rail body must be woken
  (`sleepState = 0`) every tick the actuator pushes.
- **Contract live capture demands tick-0 honesty:** a keypress that starts a
  run re-seeds with `Date.now()` for humans — fine, but the contract `reset`
  must land the sim in play mode at the requested seed, and the rAF loop must
  stand down while `contractHoldsLoop()`. Otherwise banked hashes are from a
  different world than the header seed claims (diverged @30).

- **`<PauseOverlay visible={paused}>` never hides.** The component has no
  `visible` prop — it renders fullscreen `z-50` whenever it MOUNTS, and its
  capture-phase paging handler swallows Arrow keys. Stage 1 shipped that prop
  form, so live play wore the help screen; stage 2 caught it with a real
  headless drive (screenshot, not state probes — `paused` was false the whole
  time). Mount `{paused && <PauseOverlay … />}` like every other game.

- **Torque cache is per-tick — snapshot must carry it.** `state().torque`
  reads the actuator effort cache written inside `actuate()` from the
  PRE-integration θ/ω; joint/spin writes alone can't rebuild it (a recompute
  from the restored θ/ω reproduces the NEXT tick's command, not the stored
  one — equal only at steady state, which is why a constant-pad probe misses
  it). Shipped broken in #1237 (contractcheck on main: 17/18, `phi1 47% vs
  71%` for identical joints). Fixed by carrying `tn`/`sat` in `snapshot()`
  and writing them back in `restore()`. robokitcheck gate 15 proves the
  round-trip mid-motion in pure Node, mutant-proven (drop the write → red).

## QA polish pass (issue #1227, stage-2 asks)
- **Run counter**: `episodeStats()` in the kit counts saved/won episodes;
  HUD header shows `EPISODES n SAVED · n WON` (refreshed on every save).
- **Timeout is a loss**: at `WIN_TICKS` the run ends on TASK TIMEOUT and the
  episode saves with `success:false` — Plaicraft datasets carry failures too,
  and the SAVED/WON split becomes meaningful.
- **Gripper tick**: the torque strip shows `GRIPPER OPEN / CLOSED · EMPTY /
  CLOSED · HOLDING <slot>` with an LED, reading `state().gap`/`held`.
- **Slip juice**: a new SLIP edge (state.slips delta) fires a noise-burst thud
  + low sine and a decaying camera shake (play phase only).
- Harness: gates 14 (stats + HUD tripwires) and 15 (restore round-trip).

## Honest gaps (next sessions / QA)
1. **BLOCKED**: SimReady mesh pulls — the USD→GLB conversion plus exact
   USD-side friction/mass transcription is a manual step outside CI that no
   lane can build, so routing must stop re-kicking this gap (the #6989/#3672
   phantom-kick class). The render half of that promise is closed by #7240:
   the drawer and cabinet are drawn panel-for-panel as the compound colliders
   the sim actually runs (open-top tray, open-front carcass, door at its
   collider size) with an appliance interior light, so the crate-in-drawer
   and can-in-cabinet payoffs are visible instead of hidden inside solid
   boxes. The pulls remain the open half: until a human pulls them, records
   stay published-spec estimates.
2. ~~Modem-level juice: drawer rumble, latch clunks on the prop side (the arm
   side landed in stage 4a: sparks/dust/whine/click/shake).~~ **CLOSED by #5142**:
   the drawer rumbles under servo drive (pitch/volume track slide speed) and
   each prop latches with its own clunk — see "Prop-side juice" below.
3. ~~Hammer-tier wedges (post-#1570-tail residual): the classic basin-flip is
   closed — the kit keeps TRUE hinge twist inside the joint box, and the
   documented 0.3 N·s knock (both directions) returns home every seed
   (robokitcheck gate 16). But ≥0.8 N·s lateral knocks can hook the fingers
   on the stand post and jam the chain in-box (no over-range, so no stop
   fires); a game-side "unstick" (retarget around the post) is the fix.
   Note the tier response is non-monotonic (0.6 recovers everywhere, 0.8
   worst) — real compliant-structure behaviour, not a solver bug.~~
   **CLOSED by #7125**: the "hook the fingers on the stand post" hypothesis
   was disproven — at the jam there are zero arm-link contacts (every park
   contact is drawer↔bench). The measured mechanism was a yoke-base attitude
   failure: a hard knock inverts the yoke (its local Y swings +up→−down within
   25 ticks), the soft hinge rotational equations hold the inverted pose, and
   once inverted the planar joint reader and the torque frame flip sign — the
   yaw servo pumps the inversion nutation (ω·axis ≈ ±2.5, never quiet) and the
   stuck-retract escape (needs |ω|<0.3) never fires, so the arm parks off-target
   with no way out. The fix is a yoke upright-recovery servo (arm.js): idle
   while the yoke is upright (winning routes lean ≤0.18 rad, the gate never
   opens — trajectories stay bit-identical), it drives local Y back toward
   world up on a knock. Every hammer tier (±0.8 N·s) now recovers and settles
   home (measured err 0.004, yoke upright); gate 16 asserts both directions.
4. ~~Wrist-cam on phones: the JOINT TORQUE panel advertises `C=WRIST-CAM` and
   KeyC toggles the inset on desktop, but the inset defaults ON, a phone has
   no keyboard — no way to hide it — and neither the registry controls nor the
   pause card lists C anywhere.~~ **CLOSED by #12207**: the pad carries a CAM
   face button on the code the game already hears (`thirdAction` → `KeyC`, the
   CapsuleChain BOMB seam), so the inset has a way off on touch — and the
   registry declares no diamond buttons (no pad-indexed 2/3), so the C slot
   renders beside the actzone in BOTH stick and full layouts. The registry
   controls now name the toggle (`C / CAM: …`), and the pause card reads them
   (the game registers no `touchControls`), so the legend is truthful on both
   surfaces. robokitcheck gate 21 pins both halves.
5. ~~Phone 390×844: the ASSEMBLY manifest strip (bottom, intentional #8817)
   sits under the pad — the LIFT/GRIP face circles cover its rows and the
   PAD·STICK chip covers its header line. Logged, not built (layout/chrome
   task; the strip is not the gap, the overlap is).~~
   **CLOSED by #12215**: the phone dock now lifts by `--vcpad-h` (#8920's
   published pad band, the type chip included) —
   `max-sm:bottom-[calc(0.5rem+var(--vcpad-h,0px))]`. The property is unset
   wherever the pad is not drawn, so the dock falls back to the old bottom-2
   byte-for-byte on desktop and in every phase the pad is hidden. Measured at
   390×844: strip y724–836 under a 122 px pad (overlap) → y602–714, 8 px
   clear of the pad's top. The same pass closed the issue's second item: the
   JOINT TORQUE header reads `CAM=WRIST-CAM` on touch (the pad's face button,
   #12207) and keeps `C=WRIST-CAM` where the keyboard has a C key.

## Stage 4a knock-recovery tail (#1570, slot a)
Root cause of the basin-flip finding: cannon-es hinges carry no joint limits,
and a hard lateral push leaned the compliant chain out of its yaw plane; the
planar decomposition readJoints performs then reported mirror-pose φs — yaw
at the ±π atan2 seam, where the servo error flips sign every tick, averaging
recovery torque to zero (measured a persistent spin limit cycle, ω≈3.7 rad/s).
Three laws close it, each invisible to the tuned routes:
- Continuous yaw (#1570): the controller tracks an unwrapped yaw accumulator;
  within one turn it equals the measurement bit-for-bit, after a wrap the
  error follows one direction so the servo unwinds instead of pumping.
  Re-synced by `arm._yawRebase()` (also wired into sim restore).
- Servo endstops (`ENDSTOP`, exported): decided from the TRUE hinge twist
  (`arm._twist`, tilt-immune, exported for harness visibility) with a 0.13 rad
  deadband absorbing measured compliance overtravel (≤0.113 rad on the
  hardest legit pushes) — soft inside, hard at τmax outside. A hard on/off
  deadband edge parks the wrist in a chatter cycle; the deadband value is
  load-bearing, not tuning slack.
- Anti-lean + stuck-retract: a persistent (>90-tick, hysteresis 0.2/0.1)
  common lean gets a plane-restoring torque pair; a far+quiet+still-target
  hold (the wedge signature) ramps a 120 mm retract to unhook the fingers.
- Yoke upright recovery (#7125): a hard knock can invert the yoke outright,
  which flips the planar reader and torque frame sign and strands the arm in
  an inversion nutation the stuck-retract quiet clause can never catch. A
  restoring torque drives the yoke's local Y back toward world up; it is fully
  idle while upright (routes never open its gate), so only knocks feel it.
Harness: gate 16 asserts the knock-recovery tiers (0.3 and 0.8 N·s, both
directions, fresh sim each) and the `_twist` wiring (mutant-proven: dropping
the hinge registry turns the gate red; dropping `uprightRecover()` turns the
hammer tiers red).

## Task-loop legibility (#7237, slot a)
The sim always knew how the shift was going — `state().tick/score/goals` —
but the HUD never said so: a player had no clock, no score and no idea which
of the six task goals had landed, so a 70-second mission read as an open
sandbox and the episode save felt arbitrary. This pass puts the task loop on
screen, all from existing sim state (no sim changes):
- **Mission clock**: `TIME <s>` counts down against `WIN_TICKS` (4200 ticks
  = 70 s), amber under 10 s, on the title strip; the won/lost screens carry
  `TIME LEFT <s>` / the timeout tally.
- **Live score**: `SCORE <n>/400` against the six-goal point budget
  (`GOAL_ROWS` totals), next to the clock; the won/lost screens freeze the
  final payout (`result` state, set on the done/timeout edges).
- **Subgoal checklist**: the prose objective line ("PUT THE CRATE IN THE
  DRAWER · …") became six `GoalChips` — one per sim goal key, dim until it
  lands, emerald + `✓` after, points printed at ≥640px (the phone strip
  budget wraps them to three rows otherwise and would eat the torque panel).
- **Goal-landing cue**: an edge on the goal count (play phase only) fires a
  chime that climbs with the goal count, a spark shower at the hand, and a
  ~0.6 s white flash on the chip that landed.
Verified by pixels (early/mid play, one-chip, amber clock, won, lost — the
last four posed through the contract's snapshot/restore, the QA bots' own
hook, because rAF pace under software rendering makes real-time waits flaky)
and by harness: gate 20 pins the wiring and the clock math, mutant-proven
(breaking `TIME {tq.lf}` turns it red).

Observation, not fixed here: the WATCH autopilot (gate-6 proven on seeds
1..12) can stall on unproven random seeds — a run on a `Date.now()` seed sat
at score 0 through tick 2746 with the base straining. Seeding (`?seed=`)
covers the harness; a seed-robust route is a sim-kit task, not a HUD one.

## Tap-to-point, rebuilt (scout r2, #12059, slot b)
The scout's first player pass found tap input completely dead: a tap queued a
macro whose legs the runner consumed in the wrong order, so the arm drove the
wrong step and never closed the gripper on anything. Root-cause fixes, all in
`index.js` / `arm.js`:
- `runQueue` is FIFO, and `tap()` clears a stale queue and releases a stale
  latch before queueing — a second tap never stacks on a dead macro.
- `lower` pops on hand depth and freezes the pose (`arm.holdHere()`); `drop`
  presses when `arm.held || arm.lock`; a failed `latch` aborts the macro
  instead of carrying on with an open gripper.
- The grab macro is approach (GRAB_Y 1.15) → lower to `b.y + 0.09` → press A
  at the OPEN gap → **lift** to `b.y + 0.21`; a prop tap while carrying is
  drop-over-prop; place routing takes the cabinet door in three legs.
- Carry-leg lift window: the altitude branch pops only for the first 88 ticks
  of a carry leg, then `target.y` freezes at the cap while xz travels — the
  hoisted crate clears the bench edge on every seed (was: budget-pop stalls
  at the tray on seeds 0/8).
- **Idle weld-shed**: after a grab pop the hand sags under payload and the
  pop pose leaves the crate bottom touching the bench; the sag transient
  presses it in and `devS` crosses `SLIP_GRIND` at ~31 ticks — a silent
  half-second fuse that drops the prop if the player pauses before tapping
  place. The new `lift` step kind (mirror of `lower`) ends the grab macro so
  the prop clears the bench before the next tap; 300 ticks idle holds
  (devS 0.0027 flat).
- Registry: the phone A face read FIRE (faceLayout's default label) while the
  game has no fire verb — #12067 landed the fix concurrently the same day
  (`aLabel: 'GRAB'`; buttons[0] is the B slot — the #9893/#10371/#11418
  family). This PR rides the merged fix; no registry diff.
Proof: the tap-only route (open drawer → grab crate → place → open door →
grab can → place) scores 4/6 goals — drawerOpen, crateIn, doorOpen, canIn;
the shut goals stay pad-only by design — on 12/12 node seeds, 60/60
tap-phase combos and a 300-tick idle weld-hold; two clean browser runs
(score 300, tick ~2600/4200, zero pageerrors); the WATCH autopilot still
wins 400/400 (tick 2695 on seed 7).

