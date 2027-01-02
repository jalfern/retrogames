# LODE RUNNER-LITE

The arcade's dig-the-floor stealth-runner, in the **1983 rules**: three
hand-carved vaults of concrete, brick and rope. There is no jump — you run,
climb, hang on ropes and fall. Your weapon is the floor: dig a brick
diagonally and a **hole** opens, which lasts about five seconds before the
brick grows back and whatever is inside it when it closes **dies**. Guards
hunt you on the same physics, fall into your holes, sit it out and climb back
out, and lift the gold you must win back. Take every gold and the **hidden
ladder** appears at the top of the screen: climb off to clear the vault. There
is no clock.

## Look

The hall is the 1983 Apple II vault in shadow. The field is the original's
dark navy (`#0a0e24`), dressed as masonry: three courses of block faces
running 60 → 39 luminance-sum, bed and head joints a shade darker, a
catch-light top edge and shadowed bed/side edge per block so laid stone
survives the upscale — while every pixel stays at-or-darker than the navy,
so the gold, the grey ropes and ladders and the aqua runner stay the only
bright things in the room. The edge columns and head wall carry the **same
laid-course grammar** as the hall wall — staggered courses, bed and head
joints, catch-light tops, chisel pits — in lit cool stone (#7771), so one
room reads as one masonry at two depths: shadowed navy behind, dressed
stone in front. The floor is warm brick strata that darken with
depth; holes are torn brick with regrown chunks. The cast is the original's:
aqua runner, orange guards, the wing guard's kit at #1949. HUD is the vault
plate — VAULT / GOLD / LIVES in amber on black. No scanlines, no glow, no
gradients: flat fills with texture, pixel-crisp at the original's cell size.

## The honesty contract

`sim.js` and `levels.js` import into **plain Node** with zero DOM, zero
canvas and zero `Math.random`. That is what lets:

- `npm run lodecheck` prove every vault winnable by the REAL no-jump, no-dig
  autopilot (guards hunting live on the pathfinder) before a browser exists,
  and
- the attract demo BE the solver's proven witness, replayed tick-for-tick
  through the same `applyAction` + `step` the player drives.

## Files

| file | owns |
|---|---|
| `sim.js` | the physics of everything: one `applyAction` generator drives player, guards and the solver's search; `step` runs hole refills, the guard trap/steal clocks, guard pace, falls and capture; `planStep`/`planRun` the greedy-BFS autopilot; `replay` the recorded-input twin. |
| `levels.js` | the four vaults, carved from row-builders (a width bug is impossible). The exit is the hidden ladder in column 2, concealed until every gold is in hand. Construction contracts (no support under a rope, ladder-topped rope lines, everything stands on something, nothing entombed, the exit ladder reaches the floor) are enforced by lodecheck. |
| `art.js` | **all the pixel art, generated at runtime** — no image assets, no `Math.random`. Every sprite is a fixed pixel map (runner: stand/run/climb/hang/fall, a mirrored facing, a spectral ghost copy; the guard is the same body in the original's orange kit) and every tile is a few rects: mortar brick vs cool concrete, grey rope, grey ladder, the pit, 3-stage crumble and rebuild for dig/refill, and the original's blinking gold nugget — faceted at #5754: highlight crown,
shadowed lower-right facet, silhouette untouched, every body/shadow tone still
inside lodeplay's warm-yellow window in both blink phases. The palette is the Apple II original's — aqua runner, orange guards, grey rope and ladder, dark navy vault (issue #168); lodeplay grades each of those choices in pixels, so a revert to the old white/olive/green/yellow read fails. Since #4022 the navy hall is **dressed masonry**, not a flat fill: a code-generated stone wall whose every pixel stays at-or-darker than the navy's luminance, so all pixel graders still read fixtures against pure navy. 680×418 internal resolution, `image-rendering: pixelated`. |
| `index.jsx` | paint + input only. Terrain dirty-flags from sim EVENTS (never guessed); gold/guards/runner/ghost ride the dynamic layer. Gold that hangs from a rope line carries a 2px rope-tone hanging cord from the band's underside to the nugget crown (#10463) — paint-only, the sim never sees it. Run frames are driven by **paint-time motion tracking** (a body is "running" for a couple hundred ms after its last cell change) — a cosmetic, never sim state. Ghost = a second `makeGame` fed your previous run's `{tick,act}` stream. |

## The classic rules (issue #155), each load-bearing

- **No jump** — the vocabulary has no `JUMP`; a flat-ground Up does not rise.
- **Diagonal dig** — `Down` digs the brick one cell below-LEFT/RIGHT, the way
  you face; the brick straight down is never dug **from the surface**. From
  inside a live pit, though, `Down` digs the brick under foot — **the shaft
  deepens** (#1942), down to the deepest stratum.
- **Holes catch walkers** — the ground is three brick layers thick, and a step
  sideways onto a cell whose support was dug away is a **fall**, not a block:
  run over your hole and you drop in, and so does a chasing guard (the guard
  pathfinder routes across pit mouths).
- **Pit climb-out** — `Up` from inside a live pit clambers you one cell toward
  the lip; the runner's escape, so the fuse stays a threat and not a sure
  death.
- **Refilling holes** — a hole holds ~5 s (`CFG.refill`) then refills; a guard
  in it is buried and re-enters at the top, the runner in it loses a life.
- **Guards fall and climb** — a guard that drops in a hole is pinned for
  `CFG.guardTrap` ticks, then climbs back to the floor; a shaft deep enough
  that it cannot before the refill buries it — **the multi-cell burial, carved
  live**: three strata, up to three climbs (3×60 t) against one fuse (75 t).
- **Buried guards pay** — a refill that catches a guard credits **500 points**
  (`CFG.guardPay`): gold 500, buried guard 500, vault 1000 — the original's
  score. And the original's trap ladder is alive (`CFG.chainLadder`): one
  closing brick that catches TWO guards pays double, three pays more than
  double (500, 1000, 3000, the machine's own ladder), and every stratum the
  grave sits below the surface adds another 500 (`CFG.deepPay`). That pay is
  the reason to dig deep: the shaft is where the money and the risk both live
  (#1952, ladder and depth pay by #1959). And it pays **in play** now (#1991):
  THE ROPE hunts with a pair, and the canonical col-9 shaft by the ladder is
  the double grave — lodecheck scripts the real-input kill, no hand-placed
  bodies.
- **Guard gold** — a guard pockets the gold it walks over and drops it a
  moment later; the runner must win it back before the exit opens.
- **The ladder appears** — the exit ladder is concealed until every gold is
  in the runner's hands, then it reveals and climbing off the top clears the
  vault. **No clock.**

## Load-bearing rules (mutants must die: `npm run lodecheck -- --mutate`)

`dig` (the diagonal dig) · `holeFall` (walkers skid across open pits) ·
`digDeep` (the pit bottom turns to iron — at the second stratum AND at the
third) · `pitClimb` (the pit is a grave for everyone) · `guardChase` (the
`pursued` receipt) · `ropeCatch` (a falling body missing the line) ·
`guardHole` (a guard that never falls in) · `goldSteal` (a guard that cannot
lift gold) · `guardPay` (a buried guard is worth nothing) · `chainLadder`
flat (chain burials pay nothing extra) · `deepPay=0` (the stratum bonus is
dead) · the **strata law** (the bottom rock row turned to concrete must be
illegal) · `rope=one guard` (#1991: THE ROPE back to a lone hunter must
kill the two-wing pursuit and the live col-9 chain).

## The solver's honesty contract

The solver speaks only as a player does — one legal action every
`CFG.moveEvery` ticks — and walks the SAME state graph `applyAction` defines,
**minus dig**: digging is the player's defensive tool (a hole for a guard to
fall in), never a route the runner takes. Letting go of a rope, stepping off a
ladder or dropping into a hole settles through the real `airTick`, so the
search models exactly where the fall lands. If a vault needs a dig or a jump
to clear, it is unclassic and lodecheck's winnability gate fails it.

## Harnesses

| | |
|---|---|
| `npm run lodecheck` | 181 Node checks (more under `--mutate`): construction contracts including the **strata law** (three diggable brick layers over an open walk row, per vault) and the **pair contract** (a multi-guard vault on the shelf, THE ROPE ≥2, #1991), per-vault solve + determinism both ways + one-fewer-life slack, the **#2550 clean-witness law** (no vault's attract witness may spend a life — perfect play pays) and THE VAULT design pin (one walk-row nugget, the rest hang on the line), every classic rule pinned by a scenario, the carved three-cell shaft (drop in, deepen twice, climb out), its live paid deep grave (1000 — guardPay plus one stratum), the hand-placed two-guard **chain pay** in one closing brick (the original's double), the **live chain from real spawns** (#1991: both ROPE hunters ride the scripted col-9 shaft together, n=2 pays 1500, both wings pursue), fourteen mutant runs that MUST die. CI runs the plain audit in the static gate
(`--mutate` is the local deep pass). |
| `npm run lodeplay` | Chrome, real key events only: the attract demo moves by itself, a held arrow runs the runner, dig→hole→refill graded in pixels, the paint graded in pixels too (warm mortar brick distinct from cool concrete in hue AND density; runner and guard distinct sprites; the original palette itself — navy background, aqua runner, orange guard, grey ladder and rope), climb-to-hang on the real ladder, guards hunt untouched, R replays your lost run as a ghost, in-page replay hash-matches mid-run. |

## Honest gaps

- **A buried thief ate the loot (#13252 scout round 2).** The 1983 trapped
  guard "surrenders any gold he was carrying"; here a refill that buried a
  CARRYING guard reset `carry` with no drop, and a nugget the carry clock
  dropped into a live hole was overwritten by the regrow — either leak
  destroyed the gold for good and stranded the vault unwinnable (the exit
  never reveals, and the runner has no way to force it), and the no-dig solver
  never digs, so the winnability gate never saw it. Probe-proven: 1 of 2
  nuggets recoverable after a burial. — **SHIPPED (#13252, same session)**:
  `surrenderGold` puts the nugget back at the first open cell above the grave —
  the mouth — where the runner can still reach it, on a burial of a carrying
  guard AND on a regrow over a dropped nugget, with the carry clock's own
  `goldDrop` voice; cells already holding gold are stepped over so two never
  stack. Two lodecheck pins, fail-once proven (mutating the surrender line
  reddens the bury-thief pin, 185/186). lodecheck 186/186, receipts identical.
- **The phone stick zone paints no anchor at rest (#13252 scout round 2).** At
  390x844 the left steering half is bare black until a thumb lands on it — the
  run verb has no visible well/anchor on a game whose steering is a held
  direction. MomentumRunner closed the identical observation with the shared
  stick-well opt-in (#11144, disc floors at the thumb's rest anchor); Lode
  Runner never took it. — **SHIPPED (#13321, same session)**: the game's
  `VirtualControls` opts into the shared stick well (`stickWell`), the exact
  opt-in MomentumRunner took — the float-stick left-half zone now floors with
  the always-visible dark radial disc at the thumb's rest anchor (left-half
  centre, 76% height, 128px), under the active ring; the cyan rim sits in the
  runner's own teal family, so no `stickWellStyle` override was needed.
  Default-off everywhere else — byte-identical for every other game. Verified
  at 390x844 with touch: the well paints at rest, before any thumb lands.
- **No slow-motion fall (#11255 gap 1).** The original's signature beat — drop
  from a great height and time slows so the player can steer the landing — was
  missing: `sim.js` had no slow-fall state and every fall was instant at any
  depth. — **SHIPPED (#11255 gap 1)**: a fall of `CFG.slowFallFrom` (3) cells
  or more enters the slow regime — `vy` pins to `CFG.slowFallV` (1, half the
  fast-fall cap of 2, a true 2× slow-motion) and the stick comes back for
  left/right only: each nudge sets a persistent `vx` drift of one cell per
  tick until landing clears it. Shallow drops stay fast and inputless; guards
  keep the 1983 fall from the same height (`!e.isGuard`); `fallFrom` stays out
  of `stateHash`, so solver routes, replays and receipts are untouched
  (lodecheck 152/152, receipts identical).
- **No climb audio (#11255 gap 2).** The runner's ladder work was the one
  silent verb — the climbA/climbB paint cycle moved with no tick, while every
  other voice was present (dig crack, refill pop, gold ping, unlock sweep).
  — **SHIPPED (#11255 gap 2)**: the sim now pushes a `climb` event per
  vertical ladder cell (stand↔climb, climb↔climb, hang→climb — five sites,
  runner only; a guard's climb-out stays the step() clock's `climbOut`), and
  the shell answers it with one dry 700 Hz square tick per rung — distinct
  from the pit clamber (340 triangle) and the rope grab (520). Events stay
  out of `stateHash`, so solver routes, replays and receipts are untouched;
  horizontal ladder entry and air-catch-on-ladder are deliberately silent
  (the original clicked on the climb, not the grab).
- **Guard "sit it out" staging (#11255 gap 4).** A trapped guard was
  furniture: the trap clock ticked in `sim.js`, but the paint stood frozen on
  the static stand frame for the whole second and the climb-out had no beat of
  its own — every other verb had a voice. — **SHIPPED (#11255 gap 4)**: the
  shell now stages the wait from entity state alone (paint-time, no sim
  change): a trapped guard rocks between stand and the grip frame on a slow
  ~1.1 s clock (phase-offset per id, so a pair never rocks in unison), and in
  the last 15 ticks of the clock it HOLDS the grip frame — the telegraph the
  climb-out answers. The `climbOut` event (previously unhandled) gets a low
  175 Hz triangle haul tick — the runner's pit clamber is 340, the rung climb
  700, the heavier body reads lower — plus lip grit as it pulls up; the
  attract demo gets the same grit (sound stays live-only, per `demoEvents`).
  The body is NOT sunk into the hole: the cavity tile is exactly one cell with
  brick beneath, so sinking would paint legs over the rock below — the dark
  cavity already frames the body. `trapCount` was already in `stateHash`
  (read-only here) and events stay out of the hash: lodecheck 152/152,
  receipts identical.
- **Vault variety (#11255 gap 3).** Jon's rule: a new vault must bring a new
  mechanic ask, not just more cells. — **SHIPPED (#11255 gap 3)**: THE HANG
  VAULT, appended as `LEVELS[3]` (the modulo chain, every scenario pin and
  the lodecheck THE-VAULT pin are untouched by an append). Its ask is a
  **one-way rope transfer**: the lower line (row 10, x12–20) has NO ladder
  from the floor — it is enterable only by letting go from the upper line
  (row 7) over the overlap columns, a drop-only rope line no earlier vault
  poses. A col-16 hanging stub (rows 11–12) anchors the lower line's
  rope-reachability contract and doubles as a one-way drop shortcut back to
  the east floor. Six nuggets — three aloft on the upper line (x11/x14/x15),
  two on the lower (x13/x19), one on the floor (x4) — keep the greedy-BFS
  witness single-pass: 63 cmds / 126 ticks, lives 3/3, `grab` + `swing` +
  `pursued` all firing, the clean-witness law (#2550) and the one-fewer-life
  pass included (lodecheck 181/181). A pre-made pit was drafted and dropped:
  holes are dig-only, so a no-dig witness could never construct — or sense —
  one. Vault select follows `LEVELS.length` (keyboard Digit1–4; the #2064
  pads were already dynamic) — it was hardcoded to three, which would have
  left the new vault desktop-unreachable.
- **The pay scales now (#1959).** A depth-2 grave pays 1000, depth-3 pays
  1500, and one closing brick catching two guards pays the original's double
  (trap ladder 500/1000/3000...). **CLOSED by #1991:** THE ROPE now hunts
  with a pair (wing spawns at x24 and x29) and lodecheck scripts the kill
  from real spawns — both hunters route across the col-9 shaft mouth into one
  closing brick, n=2 pays 1500. Row 18 remains the bedrock: no fourth
  stratum, and vaults 1 and 3 keep a single hunter by design.
- **Three strata are real (#1952).** The ground is three diggable brick
  layers, shafts carve three cells down, and the solver routes over the
  thicker rock; the strata now also *look* and *sound* different — deeper
  rows paint darker and coarser, and the dig thud drops pitch per stratum.
  **CLOSED by #1952** (marker added by #2004 — the work shipped then; the
  bullet lacked it and kept re-kicking lanes, #961).
- **Nobody stands on air (#2004).** A body climbing out of a pit whose hole is
  still open ends the climb clinging to the lip — hands on the edge, legs
  painted into the pit (`onLip`, derived at every arrival, replay-hashes
  unchanged). One side-step onto supported floor clears it; stepping down from
  the lip drops you back into your pit; walkers and fallers over the same
  mouth still fall in — route legality, the trap ladder and the solver's
  receipts are untouched. lodecheck pins the cling (guard escape, runner
  pitClimb, re-drop) and scans every solver tick for an unsupported stand;
  lodeplay proves the cling live, state AND pixels. — **CLOSED by #2004**
  (marker added by #2064 — the work shipped then, merged `6b2db65`; the
  bullet lacked it and kept re-kicking lanes, #961).
- **The juice landed (#1949).** A dropped body now EASES into the pit instead
  of teleporting one cell down (paint-time slide keyed on the sim's `fallInto`
  event — sim state and replay hashes untouched); digs, impacts, refills and
  burials kick deterministic 1–2 px grit; the runner a closing brick catches
  flashes at the grave before the respawn; the refill got its own pop over the
  thud and the surface dig a low rumble under the crack; and the second ROPE
  hunter wears a deeper red-orange kit so the pair reads apart at phone scale
  (the original told its guards by kit colour). All paint/sound-only — the
  attract demo runs the same cosmetics, and lodeplay's orange-guard pin still
  reads the primary hunter. — **CLOSED by #1949** (marker added by #2064 —
  the work shipped then, merged `e4a0ad8`; the bullet lacked it and kept
  re-kicking lanes, #961).
- **Vault 3's witness spends one life (a guard closes the crossing); the
  one-fewer-life slack check proves the route is still robust.** — **CLOSED
  by #2550**: the crossing is the ROPE now. The far nugget hangs at the
  line's end (x20) instead of standing on the east floor, and the guard
  stands post at x18 under the line's tail — so the witness collects all
  five aloft (the one highway a walker can never enter), rides home over the
  guard's head, lands clear at x6 and takes the exit ladder with lives
  3/3. The attract demo is that witness. lodecheck pins it two ways: a
  CLEAN-WITNESS gate (no vault may finish at less than full lives — the
  attract screen must show perfect play) and a design-law pin (THE VAULT
  keeps exactly one walk-row nugget, the spawn-side one; the rest hang on
  the line). Mutant: guard back at x15 → the corridor crossing returns and
  both gates go red together.
- No keyboard-less vault skipping on phones: pads withdraw on menus, and
  vault select is 1/2/3. The vault chain carries score+lives, so a phone
  player who dies on vault 2 restarts at 1 — the honest classic.
  — **CLOSED by #2064:** the marquee carries three tappable pads (VAULT
  1/2/3, ≥44x28px live), each dispatching the same `Digit1/2/3` the keyboard
  path consumes; the window tap-anywhere skips `button` targets, so a pad
  tap can never also fire the vault-1 start (#965 Emberwood pattern). The
  chain still carries score+lives; a phone death on vault 2 still restarts
  the chain at 1 — the honest classic stands, the phone just reaches the
  vaults the keyboard always could. `lodeplay` §1b gates it: geometry floor,
  tap-outside-still-vault-1, and each pad's real centre opening its own
  vault with real pointer events (mutant: drop the button guard → pads 2/3
  open vault 1 and the section goes red).
- **The FIRE face was a dead button (#11207 scout round 1).** — **SHIPPED
  (#11207, same session)**: the pad's A/FIRE(Space) chip rendered in every
  layout, but the 1983 vocabulary has no fire action — `doFrameSim` consumes
  arrows only and `sim.js applyAction` is arrows-only (faithful to the
  original), so Space sat pushed on `held` and was never read; a phone player
  tapping FIRE got nothing, ever. The registry pad declared no `reads`, so
  `faceLayout`'s #906 legacy default kept A alive. Fix: `reads: ['b']` on the
  lode-runner pad entry (missilecmd precedent) — the FIRE chip is gone in
  both orientations (leg 9: `vc:a` empty, `vc:b` DIG present and digging on
  real CDP touch), DIG rides B unchanged, vpadcheck 1038/1038. Same gap class
  logged OPEN on Pong in scout-log (#9014) — Lode Runner is the second.
  Investigated and EXCLUDED the same round, for the record: the "stale
  death-card HUD lives" claim (HUD DOM read `LIVES 2` == the card's
  `LIVES LEFT 2` through the whole 1.1 s card — `syncHud` runs every frame off
  the same post-decrement `gs.lives` the card reads) and the "portrait stick
  dead" suspicion (the sim ticks in portrait, `dispatchEvent` ArrowRight moves
  x 1→7, and a stick drag did move the player — the one observed non-move was
  a guard death + respawn before the probe read x, the same probe blind-spot
  class that made the mid-run WATCH seat look broken; both fresh WATCH legs
  cleared all three vaults).

## The death card, the flash and the phone (#2067 polish)

- **Death beat** — the Apple II stopped the world on its error card; the shell
  now does too. A non-final `capture` or `refillDeath` freezes the clock for
  1.1 s: `frame()` drops the frozen wall-time (it never banks into `acc`, so
  no catch-up stampede when the card lifts) and paints a full-screen navy card
  — cause (`CAUGHT!` / `BURIED!`), `VAULT n · name`, `LIVES LEFT n`, and the
  original's cryptic `CHK! DYK?` footer. Sim, replay streams and state hashes
  are untouched: the tick counter simply stands still (lodeplay 6d pins the
  freeze on the tick itself). The final death hands the screen to `over`
  instead — no double card.
- **Unlock flash** — the revealed exit run pulses the runner's own aqua
  (`#4ad7ff`) for 900 ms, lit/dim on a 200 ms parity clock, deterministic
  like the #1949 kit, live and in the attract demo.
- **Phone chrome** — the vault-select row wraps (`flex-wrap` + side padding),
  and lodeplay 1c grades it at a real 375x667: floor ≥44x28, pads fully in
  the viewport, an 8 px measured clearance from the attract WATCH pill and
  the caption, and pad 2 still opening vault 2 under real pointer events.
  (Harness lesson: rects arriving with `left/top/right/bottom` must not be
  re-derived from `cx/cy` — the NaN silently failed every separation branch.)

## Impact shake (#5711 art pass)

- **The thud you feel** — ART.md bar 5's one missing element was screen shake
  on impact. A pit landing (`fallInto`, mag 2) and a buried guard
  (`guardBuried`, mag 3) now kick the whole world layer a couple of px for
  300 ms: linear decay, the wobble from a fixed nine-step sequence indexed by
  age (no `Math.random` — the same kick every run), and the exposed strip
  painted in the vault's own navy. Paint-only: the sim, tick counter, event
  log and replay hashes never see it, and it resets with the other cosmetics
  on vault change and game over. The death card paints OUTSIDE the shake —
  the card is the machine, not the world (lodeplay 6d grades it pixel-exact)
  — and the attract demo stays still (`demoEvents` does not arm it), so the
  marquee's graded chrome never moves.

## WATCH (#1637 batch 5)

Y seats `planStep(gs)` at the same `CFG.moveEvery` phase the held-key stack
drives, and hands the runner back on any driving key, a canvas tap, or Y
again (`utils/watch` chrome: blips + shared toast + pill). The solver's
no-dig contract makes the watcher safe by construction — it can never trash
the vault. `planStep` re-plans from live state every move, so takeover and
re-seat resume from exactly where the runner stands. `vaultCleared` keeps
the guide seated across the carry (`startPlay(..., {keepWatch:true})` —
every vault is proven from its fresh start); `gameOver` and the player's own
start hand back. `watchcheck`'s `lode-runner` pilot grades runner
movement/gold/level while the stick is idle (tick alone cannot grade it —
vault ticks restart on a carry).
