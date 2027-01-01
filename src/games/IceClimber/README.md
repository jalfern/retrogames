# ICE CLIMBER CO-OP

## The look (#9556)

**Remember seeing:** three mountains that each read as *their own* place — a
blue-night tower, a violet-rose spur, a teal serac stack — under a sky that
changes with every stage.

**Technique:** screen-resolution flat shapes; the massif gets cell-deterministic
shading, the sky a 3-stop gradient. Pixel sprites would fight the bore.

**Palette and light:** one palette per stage, keyed off `gs.level` — M1 FIRST
FROST is blue night (the baseline), M2 CONDOR PASS burns at dusk
(violet-rose, taller darker jags), M3 THE STACK chills into aurora teal.
Sky, stars, ridges, rock, snowfield, shelf and ice stops all follow it; the
seeded micro-texture (wedge lips, mottle, sparkle) is shared — texture reads
on any base. Light has a direction: moon from the upper left — strata noise,
shade wedges and flank tint obey it, the same light the silhouette rims wear
(#10107).

**Per-stage silhouette:** the invariant core (massif cols 5–9, bore col 8,
shelf row 6, pocket col 7, beast band cols 1–4) is the game; identity grows on
the right flank, cols 10–12 — M2 a wind-carved spur, M3 stepped seracs.

**Real care:** the shelf — the goal surface wears the same drift-crest
language as the snowfield: jagged moon-white crest, grain, sparkle, drip.

**Must not look like:** Mr. Do! (flat cartoon platforms) or Icy Tower
(candy gradient towers) — this is one mountain seen under three lights.

`/ice-climber` — the arcade's first local-2P title. Two climbers bore a frozen
massif from the inside; every tile punched is gone forever.

The issue (#70) named the two muscles this title exists to stretch, and both
are load-bearing at the sim level, not the skin level:

- **MUTABLE TILEMAP.** The shaft is not authored — it is created by punching.
  A climber may only rise into a cell that is no longer `ICE`
  (`sim.js: stepClimber`), so the level's playable geometry is the player's
  own edit history. The audit counts real tile deletions (69 across the three
  mountains) and the `dig=false` mutant strands the solver on the floor.
- **SECOND SIMULTANEOUS INPUT PATH.** `step(g, {a, b})` takes one input
  vector per climber per tick, one key set each (Arrows+Space, W/A/D+F), and
  `iceplay` holds both key sets down at once and grades both bodies moving.
  `VirtualControls` grew an optional `secondPad` prop (bottom-center, default
  off — no other game changes) so a phone can host P2 too.

## Why co-op is geometry, not decoration

Physics constants are the level design: jump rise is `jumpV²/2g ≈ 2.1`
cells; THE STACK's carrot shelf hangs 3 cells over the summit shelf. A solo
climb tops out at 2.1. Standing on a partner's head adds the climber's own
height (1.5): `1.5 + 2.1 = 3.6 ≥ 3`. `icecheck --mutate shoulder=false`
re-runs the real solver and proves the summit becomes unwinnable. The
condor (summit 2) patrols a fixed band that stops short of the ice column at
col 7 — the pocket — and its patrol period is what the autopilot phases its
climb against; a downed climber is only revived by a partner's touch, so on
summit 3 a dead partner is a dead run. That is the revive being load-bearing,
and the audit pins it (`revive=false` must fail the forced-accident pin).

## Files

- `sim.js` — pure physics: two climbers, one shared tick, the punch rule,
  the shoulder rule, condors, revive. Zero DOM, zero RNG. `CFG` switches
  (`dig`, `shoulder`, `revive`, …) exist only so the harness can prove each
  rule load-bearing.
- `levels.js` — mountains CARVED from solid ice (the Lemmings/BoulderDash
  house style): a corridor under the massif, one punchable shaft column, a
  PLAT summit shelf the climb pops through, and a carrot.
- `planner.js` — the co-op autopilot: closed-loop macros over the real
  physics (walk, bore-with-wall-drift, condor-phased climb launch, the
  head-stand hop). It is the attract demo, the PROGNOSIS action, and the
  witness the audit grades. `replay(meta, script, advanceAt)` is the
  determinism contract — hash-equal, and a flipped input tick is not.
  The outer bail (#1653) scales with the mountains REMAINING at each loop
  pass — `BAIL_PER_MOUNTAIN = 12000` × remaining, counted from the tick
  `plan()` started on (the worst measured solve is 4743 ticks; the old flat
  bail was 60000). Entry-relative so a PROGNOSIS clone aged deep into a
  session still gets its full remaining budget; `icecheck` pins all three
  properties (trimmed value, scaling loop, aged-state resume).
- `scripts/icecheck.mjs` — the Node audit (212 checks, 16 mutants — every
  `--mutate` MUST die; a green one means a check stopped touching the code).
- `scripts/iceplay.mjs` — the browser proof (18 checks): simultaneous keys,
  tiles deleted by real keystrokes, paint-follows-physics, a stack-jump win
  won with real fingers, condor down, partner revive, pause door.

## The rules worth remembering

- **The beast band lives in the OPEN approach, by geometry (#9465).** A full
  jump rises 2.1 — enough to clear a 1.0-tall beast only where the head row
  finds no ice. Cols 2–4 are the only ground that clears; under the massif the
  jump ceiling is 0.5 and a beast there would be a wall, so every band ends
  short of the flank (col 5) and the autopilot's hop gate clone-verifies each
  hop against the triangle-wave patrol before committing (the jump stalls on
  the massif face, so landing safety is phase-dependent — hand math is not
  trustworthy, the clone is). A downed climber is immune to beasts; a body
  that gets up INSIDE an awake beast's reach is staggered out of it (#9983,
  the get-up kick) to the clear ground on the same side — west to the spawn
  line, east past the fence's reach — so a revive no longer races the 1.5 s
  invulnerability against the animal that downed the body. The reviver keeps
  full control: walking into the band to revive is still the co-op gamble,
  answered by the hop gate and the hammer, not by the kick. The bear's
  committed sweep is the exception that carries (#12901): it shoves every
  overlapping grounded body off its feet instead of downing — the head-stack
  dodge is dead, the hop stays physics, and a set-down body is still the
  march's prey.
- **The ceiling answers (#12901).** An icicle hangs inert from the corridor
  ceiling — the massif's underside, row 29 — until a body is under it BELOW
  the ceiling line (`c.y > 30`) or the tile it hangs from is punched away.
  Then the bear's own law, widened: a 40-tick shake (creak + jitter +
  glitter, audible and visible before the fall), then a committed fall under
  the mountain's gravity, then a hit that names its cause (`icicle`, one
  shared life) or a shatter on the floor. The trigger is the ceiling LINE,
  not the column — the shelf walks and the stack sit 24 cells above it and
  can never trip a corridor spike — and the placements flank the taught bore
  column 8, so the proven route walks clean and an off-column punch is the
  gamble. FIRST FROST carries none: the teach mountain is no-hazard doctrine.
- **DOWN is a verb (#3151).** Off a partner's head it dismounts; on a PLAT
  shelf it drops through (the classic); on solid ground it answers with a
  crouch tell; held while climbing it cuts the grip into a dive (`CFG.dive`,
  mutant `down=false`). Rock stays rock — every fall is the ordinary gravity
  + landing law, and UP's bore now chips (`punchTick` every 3rd tick) so the
  drill answers while it works, not only at the pop.
- **The climb exit is a flank check, not a trigger.** You keep rising only
  while the column means "up" (ice to punch, shelf to pass, ice at the
  shoulder, or a ≥8-cell bore capped by snow). The same check that releases
  the climber onto the summit shelf is what denies a free pole under THE
  STACK's carrot shelf — the 2-cell gap fails the depth scan.
- **Wall drift is authored into the route, not the map.** The bore column
  (8) hugs the far ice wall because the autopilot drifts right only while
  its body is inside the band — that drift is why punching opens *straight*
  onto the shelf instead of back into the shaft.
- **Jump edges are latched in the shell (`jEdge`).** A CDP tap fires
  keydown+keyup inside one inter-frame gap; an unheld edge dies between two
  sim steps. The engine must admit the key — the lesson `runnerplay` learned
  and this title re-learned.
- **`advanceAt` lives in the planner, not the sim.** Level advances happen
  between recorded ticks; a replay that advanced "on clear" desynced by two
  no-op ticks the autopilot pushed after its own carrot grab. Reproducing
  the solve means reproducing the planner's bookkeeping, not just the physics.

**The bear (#9962):** hunched umber over the same moonlit rim — shoulder
hump, low head, snout, heavy trot. The crouch IS the tell: body low, dust
behind, eye wide; the sweep leans into its own lane with streaks. 1.35 cells
tall: the open approach's full jump (rise 2.1) still clears it by height.

## Honest gaps (scout play-as-player round, 2026-12-20, #9465)

Played as a player on desktop (1280×720, both key sets, organic bore +
carrot + condor down/revive + the shoulder stack) and on phone (390×844
portrait, 844×390 landscape). Player-visible gaps against the NES original
(Ice Climber, 1984), worst first:

- **CLOSED (#9959, this PR)** A downed climber nobody reaches soft-locks the
  run. Scouted live (2026-12-22, slot a): solo on FIRST FROST, a beast
  downed the climber in the teaching band and the run sat — the partner
  idled at spawn, nothing revived, and the 75 s clock ran out on a body that
  could never be reached (`end:'dead'`, cause `'time'`). The original's
  answer to a hit is the respawn rule: the life is spent and the climber
  restarts at the bottom of the mountain. This clone kept the body where it
  fell and had no return path at all — solo that is a soft-lock until the
  clock expires, and in co-op a partner who cannot make it in time watches
  the same slow death.
  **Built this round:** `CFG.downRespawn` — a body nobody reaches gets up at
  the floor spawn after 300 ticks (5 s). The down already charged the life;
  respawn returns the body, never charges again. Touch-revive is checked
  first in the same tick, so the partner's rescue stays strictly faster and
  the co-op revive race is untouched — the timer is only the reserve.
  `icecheck` pins the timer, the spawn-point return, the no-second-charge,
  the touch-revive race and the `downRespawn=false` mutation.
- **CLOSED (#9465, PR #9480)** No ground animals on any mountain. The
  original walks every stage with animals — Topi marching the ground row,
  Nitpicker sine-swooping, polar bears charging the late stages. The clone had
  exactly ONE threat across all three mountains (the CONDOR PASS condor);
  FIRST FROST and THE STACK carried none, so the "climb while dodging" loop of
  the original was missing.
  **Built this round:** ground beasts on every mountain (`sim.js` beasts,
  per-stage bands in `levels.js`, jump-over-able, `icecheck` proves the down).
- **CLOSED (#9465, PR #9480)** The phone P2 pad was decorative. The
  bottom-centre chip row (◀ ▲ ▼ ▶ J) reads as a working d-pad and does
  nothing: `VirtualControls` sliced the `secondPad` prop keys with a
  three-character offset that never matches, so every chip fired `undefined`.
  The co-op half of this title's own pitch — "a phone can host P2 too" — was
  unplayable on a phone, and P1's move is an invisible left-half drag-stick,
  so the phone screen showed one button plus a lie.
  **Fixed this round** (`p2Code` reads the prop key as given).
- **CLOSED (#9556, this PR)** Three mountains, one silhouette. The original's
  eight stages change palette, geometry and hazards; M1–M3 here were the same
  ice tower renamed, with a different carrot row. No sense of ascending a
  range. **Built this round:** per-stage palettes (blue night / dusk
  violet-rose / aurora teal — sky, stars, ridges, ice, rock, snowfield,
  shelf all keyed off `gs.level`, look page at the top of this README) and
  right-flank silhouettes (M2 spur, M3 stepped seracs) grown outside the
  invariant core. The original's eight-stage range is still out of scope —
  three mountains, three identities is the rung-7 bar.
- **CLOSED (#9556)** The hammer — the original's iconic swing-and-clear
  power-up — was absent; there was no counterplay at all on the floor:
  dodge, eat it, revive. **Built this round:** a hammer post at the
  trailhead (col 1, one cell above the floor — west of the beast band's
  whole reach, so grabbing it is a detour, never a gamble), a 10-second
  carried window shown as an amber bar, and a self-swinging hammer on its
  own 18-tick clock: each swing pops the ice cell above the bearer's head
  (bore law holds — `dig=false` breaks nothing). THE CARRIED HAMMER IS A
  SHIELD: its arc (1.2) sits a half body further than the beasts' reach
  (0.75 + 0.3) and stuns anything that enters it the moment it arrives —
  every tick, not only on swing ticks — so the floor has counterplay
  beyond dodge and walking blind into the band is never a death. THE ROPE
  TWIST: a partner within arm's reach bores with you, and the stacked pair
  clears two cells per swing. The bearer who goes down drops it; the
  mountain returns it to its post. No new button — the original's hammer
  swings itself, and a phone keeps both pads free. `icecheck` pins the
  post, the cadence, the double bore, the shield's life-saving geometry
  (a run with the swing clock parked high must still survive the band),
  the drop/expire clock and the `hammer=false` mutation.
- **SHIPPED (#9940)** The thief's window. The original's condor steals the
  vegetables between stages; here the carrot is CARGO from the grab: the stage
  does not clear until the thief condor's committed dive resolves — 3 s from
  the grab, it lands on the column the carrier stood in at the moment of
  taking. Step out of the column and the vegetable is banked (+1000, the
  run-level tally grows); stand in it (or be down when it lands) and the
  condor takes it. Either way the mountain clears — the thief changes what
  the carrot is WORTH, never whether the climb ends. `CFG.steal` switches the
  whole mechanic; `icecheck` pins the window, the stolen and banked paths,
  the autopilot's 3/3 dodge run and the `steal=false` mutation.
- **SHIPPED (#9940)** The stage clock. The original's per-stage timer forces
  the climb; here every mountain runs a 75 s clock (`CFG.stageTime`) and
  hitting zero ends the run — `cause:'time'`, "the blizzard closed the pass".
  In the last 15 s the summit blizzard starts howling: the SIM declares the
  crossing (`{type:'blizzard'}` the moment the clock hits `CFG.blizzardAt`)
  and the shell answers with a rising howl, the "SUMMIT BLIZZARD INBOUND!"
  screen text, a shake and a gust crossing the frame — on top of the wind
  streaks and pulsing red clock. Idle is not a strategy on any mountain; the
  proven solver route finishes each stage with ~2.6× the clock to spare.
  `icecheck` pins the idle death, the cause, the once-per-mountain announce
  and the `time=false` mutation.

Feel notes (what already reads well): the UP-only bore answers while it
works (chip every 3 ticks); down → partner-touch revive is legible at a
glance (body sprite + heart tick); the shoulder stack is unmistakable; phone
portrait keeps HUD, stage name and pad out of each other's way.

- **CLOSED by #4665:** ~~the attract WATCH pill pinned at shell-relative
  `bottom:'24%'` sat over the demo's lower-center exactly where the autopilot
  climber walks — the showcase moment was half-covered at 390×667.~~ The pill
  rides the bottom-right gutter now (`right-3 bottom-3`, corner gutter inside
  the viewport — the demo route never leaves the left floor, the shaft band
  and the shelf, so the empty floor is well right of the massif). `watchphonecheck`
  carries the named override pin. No sim, no mechanics, no game-behaviour
  change.

## Honest gaps (scout play-as-player round, 2026-12-22, #9962)

Played as a player on desktop (1280×720, real keys, both key sets) and on
phone (390×844 portrait, 844×390 landscape, trusted CDP touch holds):
attract, the hammer detour, the beast band, the bore, the thief's window,
the shoulder stack, and the phone pad ownership matrix. Player-visible gaps
against the NES original (Ice Climber, 1984), worst first:

- **SHIPPED (#9969).** The floor was one marcher, and the hammer answered it.
  Every mountain
  walked a single tri-wave patroller, and the hammer post — a detour that is
  never a gamble, on every mountain — hands out a self-swinging shield that
  stuns it on arrival: a real-key run walked the band unscathed with the
  beast asleep (`stun 144`), and the march never threatened a standing body.
  The original's floor is a roster — Topi marching, polar bears charging —
  and the clone had no animal that could punish standing still.
  **Built this round:** the polar bear on CONDOR PASS and THE STACK (FIRST
  FROST keeps the teaching march). Same patrol fence and phase as the topi —
  the hop gate's timing is unchanged and the route is byte-identical — but a
  grounded climber inside the band's reach earns a 24-tick crouch tell, then
  a 40-tick fence-capped lunge at 0.11/tick, then 150 ticks of calm. Air is
  a hop passing over, sleep is a stun-walk, the gate's waiting body holds
  outside the fence: the sweep commits only against a body actually standing
  in the danger zone, so the dodge law, the shield law and the planner's
  proof all keep their own. `icecheck` pins the roster, the idle-spawn
  quiet, the tell→sweep→down chain, the fence cap, the airborne exemption,
  the sleeping bear, the height law and the `charge=false` mutant.
- **CLOSED (#9983, this PR)** a revived climber standing in the band is
  re-downed when the 1.5 s invulnerability expires next to an awake animal
  (observed live: `down, revive, down, revive` while P2 stood by) — the
  revive law and the band law fight with no exit between them.
  **Built this round:** the get-up kick. A body that gets up on the floor
  row, inside the whole reach of an awake beast's fence, is staggered
  (`CFG.kickSpeed` 0.09 — faster than the walk, slower than the sweep) away
  from the beast onto the clear ground on the same side: west to the spawn
  line (the line the idle law already proves clear), east to past the fence's
  reach. The 90-tick invulnerability covers the stagger. The reviver keeps
  full control; a stunned beast owes nobody a stagger; a body up high gets up
  plain — the band is the floor's law. The stagger reads in motion and sound
  (scuff + snow burst at the feet); the revive toast owns the moment.
  `icecheck` pins the loop broken end-to-end (natural band down → partner
  walk-in → revive → kick → walk-out → a 240-tick window with the bear awake
  and patrolling, zero re-downs), the east-side law, the sleep and high-body
  exemptions, the never-kicked reviver, and the `reviveKick=false` mutant.
- **CLOSED (#9993, this PR)** the play-mode WATCH pill overlapped the
  massif's top-left ice corner on desktop 1280×720 (draw-only; the bore
  column and the shelf stayed clear). **Built this round:** the column hug —
  on desktop the pill rides the letterbox bar just outside the column's left
  edge (8 px clear, still riding the column per #7714); phones keep the
  in-column gutter (colL≈0, the hug never fires). The static wrapper style
  that watchpillcheck's parser reads (#7735) is untouched; the pill moves in
  `applyColumn` only.
- **CLOSED (#9993, this round's organic run)** the bore shaft's collision
  laws fought the player's own body. A climber who released UP mid-climb
  wedged in mid-air on the pocket wall's face (grounded on nothing, inside
  the shaft — observed live at row 22), and the horizontal clamp could then
  teleport the body LEFT through the whole massif, one solid column per
  tick, out of the shaft it was climbing. **Built this round:** two laws,
  each behind a CFG switch. The penetration law (`shaftPen`): a flank wall
  blocks a move only when the move deepens the body's overlap with it — the
  tolerated shaft hug is a rest state, not a trap. The shaft law
  (`shaftFall`): a fall down the bored column passes the flank walls and
  lands on the shaft bottom; the shelf catch and the pocket stand keep
  theirs (there the centre cell is PLAT / ICE, never EMPTY). The planner
  walks x=8.5 — one clean column — so the route and the replay hash hold.
  `icecheck` pins both laws end-to-end, the two regression guards, and the
  `shaftPen=false` / `shaftFall=false` mutants.

## Honest gaps (scout play-as-player round, 2026-12-31, #12813)

Played as a player on desktop (1280×720, real keys, both key sets): the full
three-mountain run end to end — trailhead hammer, topi band, bore, shelf,
thief dodge on CONDOR PASS, the WATCH takeover, the shoulder stack on THE
STACK, win board, down/revive, blizzard — 26 screenshots, 0 page errors —
plus phone portrait 390×844 and landscape 844×390 with trusted CDP touch
(tap-to-start, stick, both face buttons). Against the NES original
(Ice Climber, 1984), worst first:

- **SHIPPED (#12815).** Every mountain's prize was the same orange carrot.
  The original rotates the condor's vegetable — ten of them — and one ear of
  CORN buys a climber back, the run's only life source. **Built this round:**
  the rotation, three kinds. FIRST FROST keeps the trailhead carrot, CONDOR
  PASS carries the CORN (+1 life at the grab, and `nextMountain` carries the
  life into THE STACK — the middle peak's ear is the last mountain's
  insurance), THE STACK's crown is the eggplant. Per-kind canvas draw, grab
  toast (`CORN! +1 CLIMBER`), the HUD glyph and the win line follow the kind.
  `icecheck` pins the rotation law, the corn grant, the event naming and the
  `nextMountain` swap; both mutants (`lives++` off, rotation forgotten) die.
- **SHIPPED (#12825, this PR).** The trailhead spawn was a totem: both
  climbers on the exact point (2.5, 32), so the first frame of every run —
  and of the attract demo — showed one figure, not two climbers. The
  original starts both bodies side by side. The pair now seats P1 west at
  2.35 and P2 east at 2.9 (`SPAWN_DX` in sim.js, applied by `makeGame` and
  `nextMountain` — every start path), inside the quiet window the beast
  band leaves: the hammer post's grab-zone edge (2.3) to the band's reach.
  The band fence moved to min 3.7 on all three mountains and the species
  aligned on one body plan (march 0.025, reach 0.75 — the bear keeps its
  height and its sweep), so one window [2.3, 2.95) hosts the pair on every
  mountain with 0.05 margins. The hop gate keeps its proof: at the old
  fence no beast phase left the falling hop climber (pinned at the flank
  face) clear of the reach; at 3.7 the safe phase window reopens and
  `hopSafe`'s dry-run finds it exactly. `icecheck` pins the pair on every
  mountain — order, side-by-side floor row, quiet window, re-seat through
  the mountain change, and the 600-tick idle law.
- **SHIPPED (#12836, this PR).** The hammer post was hard to read at a
  glance: a small pedestal with the head half-buried read as scenery, not
  pickup, next to a body that walks past it. **Built this round:** the post
  is now an ink-edged mallet raised clear of the snow band — steel head with
  a moon rim, under-shade and two strike faces over a wood handle — inside a
  warm radial halo that breathes on the tick phase, with a moon-glint racing
  across the head (the snow's own sparkle language, pointed at one object).
  A climber inside the approach band makes the glint race and the halo lean
  bright: the post answers the body, so the grab zone teaches itself. The
  grab lands with a warm chip burst beside the jingle. Draw-only: `sim.js`'s
  grab law, band fence and difficulty are untouched; `icecheck` passes
  181/181 on the new draw code.
- **SHIPPED (#12842, this PR).** The phone-portrait P2 cross + JUMP face
  (y 728–812 at 390×844) sat on top of the canvas floor band where the
  opening walk happens — translucent pads over the action the pads exist to
  control (#4646/#4331 family; landscape was clean). **Built this round:**
  the stage reserves the pad band instead of being overlaid by it — the
  wrapper carries `paddingBottom: var(--vcpad-h, 0px)` (VirtualControls
  #8920) and the fit subtracts the content-box padding (BlobBattle #11560
  pattern), so the canvas — floor band included — sits above the thumbs on
  touch portrait. A `ResizeObserver` on the wrapper re-fires the fit when
  `--vcpad-h` lands or leaves: the pad unmounts on attract/pause and the
  canvas reclaims the full height there. Two laws rode along: (1) the
  shared measure — `publish()` saw the bar rect and fixed *siblings*, but
  the local-2P cluster is a fixed *child* of the bar and overhung it 18px,
  so the band stopped short of the pads it was reserving for; `publish()`
  now scans `[data-vc="p2pad"]` descendants too (landscape's #10073 release
  branch returns before the scan, and no other title draws a secondPad —
  every other game is byte-identical). (2) the narrowed column wrapped the
  HUD chip row inside its chips; `applyColumn` now measures the single-line
  need (`max-content`) and keeps it centered on the column where the column
  cannot carry it, falling back to the column width (wrap, never clip) when
  even the viewport cannot hold it. Verified at 390×844, 375×667 and
  320×568 portrait (canvas bottom == P2 cluster top, one-line HUD) with
  844×390 landscape and desktop unchanged; `icecheck`, `iceplay`,
  `padfitcheck`, eslint and build green.
- **SHIPPED (#12842)** The blizzard's last quarter announces itself: the sim
  pushes `{type:'blizzard'}` the moment the clock crosses `CFG.blizzardAt`
  (exactly once per mountain — `nextMountain` resets the clock), and the
  shell answers with a rising sawtooth howl + wind noise + low tone,
  `shake = 8`, the "SUMMIT BLIZZARD INBOUND!" screen text and 24 gust
  particles crossing the frame the way the streaks lean. Before this it was
  a red chip and faint streaks only (shot 26). `icecheck` pins the
  once-per-stage announce; the shot proves the text lands.
- **SHIPPED (#12842)** The attract hint "Y — WATCH THE PROVEN ROUTE" is no
  longer a dead key: the any-key attract start used to swallow Y before the
  watch check ran, so only the touch ▶ WATCH pill (Space→Y) ever watched.
  The seat logic moved into `seatWatch()` and the attract branch is now
  `startPlay(); if (isWatchKey(e)) seatWatch()` — Y starts a fresh climb AND
  seats the watcher, the same seat the pill fires 180 ms after Space.
  `watchcheck` proves Y-on-attract seats (and the bore / takeover / re-seat
  / release checks still pass). Tap-to-start is untouched (phone safe).
- **SHIPPED (#12901, this PR).** The original's falling icicles — the deep-gap
  bundle's first item. The corridor under the massif IS the climb's ceiling
  (row 29's underside): CONDOR PASS and THE STACK each hang two spikes (cols
  6 and 9) flanking the taught bore column 8. Hang is inert; a body below the
  ceiling line in the trigger column starts the 40-tick shake (creak, jitter,
  glitter — the tell is audible and visible before the fall), and the spike
  then commits under the mountain's own gravity: a body in its column is
  CRUNCHED (cause `icicle`, one shared life), the floor takes the miss.
  Punching the tile it hangs from shakes it loose too — the bore law and the
  ceiling answer each other. FIRST FROST stays the no-hazard teach mountain;
  the shelf walks and the stack never trip one (the trigger law is the
  ceiling line, not the column). `icecheck` pins placement, the inert hang,
  the tell, the readable dodge, the hit, the dig trigger, the clone law and
  the `icicle=false` mutant; the browser drive proves the paint at hang,
  shake and gone, and `iceplay` stays 18/18.
- **SHIPPED (#12901, #12928).** The original's swooping Nitpickers — the
  bundle's second item (README bullet added late; the law shipped with the
  sine). The corridor's swooper rides a sine: baseY 30.2, amp 1.7 — the dip's
  low end (31.9) sits inside a standing body's span (feet 32, head 30.5) and
  the high end (28.5) inside the hop arc's apex span — with a 320-tick period
  against the x sweep's ~136-tick round trip, so every pass over the band
  crosses at a different height: the dive is a clock to read, never a coin
  flip. No tell state, no commit — the dive IS the law, and the hop gate's
  dry-run clones the same check, so every proven hop is dive-aware by
  construction. The hammer does not sleep it: the swooper is the clock's
  hazard, and the clock is the counterplay. `icecheck` pins the sine law,
  the readable dip and the `nitpickers=false` mutant.
- **SHIPPED (#12901, this PR).** The screen-pushing bear — the bundle's third
  item. The bear's committed sweep carries instead of downing: every
  overlapping grounded body caught by the charge — plus the tick it ends (both
  exits stamp `cool` at `bearCool`; the ending-tick marker reads exactly then,
  and the fence-end's `dir` flip carries the body away from the wall) — is
  thrown by the get-up stagger's own machinery (`kickT`/`kickTo`,
  `CFG.shoveDist` 1.8 at `kickSpeed` 0.09), input dead until set down. The
  sweep's reach extends 0.6 above the band's top, so a head-stack's feet
  (30.5) connect — the degenerate crown dodge is dead — while the hop apex
  (29.9) clears and airborne bodies dodge by physics (the carry asks
  `grounded`). ALL overlapping bodies are carried: the sweep scatters the
  wall, the pair is split, the stacker is carried off the head. A staggered
  body is OWNED — the bear passes through, no re-shove, no down — which
  closes the ending-tick death sentence (a body shoved on the last charge
  tick still overlaps the bear on the cool tick). The march and the cool keep
  their teeth: a set-down body touched by the awake bear is still downed —
  the shove is a reprieve with a position cost, not immunity. The carry is
  the bear's alone: the topi's march never shoves. It reads as a carry — low
  thud + dust burst + shake 3 at the shove, and the staggered body leans into
  its slide (boots braced, no stride bob) until set down. `icecheck` pins
  the carry-not-down, the input-dead slide, the ending-tick marker, the
  ownership pass-through, the set-down down, the head-stack connect, the
  airborne exemption, the topi exclusion, and the `shove` / `shoveTicks` /
  `shoveDist` mutants.
- **SHIPPED (#12901, this PR).** The original's varied floors — the bundle's
  fourth item. A slab entity: a PLAT-thick band (0.25 cells) that sweeps a
  fence-to-fence span and carries its grounded rider — the slab moves first
  (per-tick `dx`/`dy`), the carry snaps the body before the climber steps,
  and the landing law re-catches every tick, so the ride holds on descent as
  well as ascent. The band is never a ceiling: an up-jump passes THROUGH it
  (the corridor slider's top is 31.5, the floor jump's apex 29.9) and lands
  on it from above; DOWN drops through like the shelf does (`way:'slab'`).
  Every slab dwells `slabHold` 90 ticks at each fence, so boarding and
  dismount are clocks to read, never coin flips. Placement is doctrine:
  FIRST FROST is the teach mountain — zero new furniture. CONDOR PASS gets
  the horizontal slider over the corridor's east end (y 31.5, x 11.0–12.6 —
  a rider's head at 30.0 is exactly the spur's underside: an honest ceiling
  under the spur, full rise clear at x=10.5). THE STACK gets the vertical
  lift on col 13, the one column open on all three mountains (y 30→18: board
  by the floor jump, step off WEST onto the serac top at y=18). The fences
  never reach west of col 9 (the taught bore is col 8) and no slab's top
  reach comes near the shelf row — stage fabric, never a bypass. The swept
  band never enters a solid cell: the carry does not consult
  `solidColsBlock`, so geometry IS the safety. `icecheck` pins the floor-plan
  identity (pairwise distinct — a variety regression is an audit failure),
  the fences, the geometry, the carry, jump-off, up-through + drop-through,
  boarding, dismount, motion + dwell and clone isolation, and four mutants
  (`slabs=false`, mover-off, fence-breach, geometry-breach).
- **SHIPPED (#12901 item 5, this PR).** The bundle's last one — the bonus
  stage. The original's interstitial, on the original's laws: 2400-tick
  clock, vegetables scattered in three zones between two two-column holes,
  the peak's own kind per round (300/500/600 points), the first CORN a 1UP,
  the condor's claw grab 10× and closes the round, a fall through a hole
  costs NO life (the vegetables still count), no enemies, no hammer, no
  unused-time bonus. The planner never sees the field — the shell drops it
  between `step` and `handleEvents` on the clear gate, so watch replays and
  PROGNOSIS stay honest (a mid-bonus plan is a decline or a consistent
  dry-run, never a fork). `icecheck` carries the field pins (drop law,
  frozen stage clock, determinism + clone blindness, the grab band's rise
  law, points + the once-per-round 1UP, both holes and the clock endings,
  the condor's fence, planner honesty); `iceplay` walks the real keys out
  through the holes to the win.

## The bonus field (#12901 item 5)

The field is a prize, not a fight. Everything about it follows the
original's rules and the mountain's own physics:

- **Drop.** The clear gate sets `end='clear'`; the shell's `doSim` opens
  the field before `handleEvents` runs, so `bonusStart` is consumed the
  same pass. The trailhead (columns 2/3) is solid by the field's own floor
  law — every mountain's clear is enterable, never a lottery. No
  vegetable sits in a spawn grab band (the scatter starts at column 0/1,
  clear of the trailhead's reach), or the round would pay out on tick 1.
- **Clock.** The field runs its own 2400-tick clock; the mountain's
  `timeLeft` is frozen (the bonus branch sits before the stage clock in
  `step`). The last ten seconds warn once.
- **Bodies.** The mountain's physics, flat: walk, jump, the stack. A body
  that is not grounded and reaches the clamp row is through the floor —
  out for the round, NO life spent. Both out closes the field.
- **The claw.** A RISING head in the band under the condor takes the
  prize — 10× the vegetable, and the round ENDS on the grab. The rise law
  is the same one the mountain's carrot hop teaches: a fall falls OUT, it
  does not collect. A body planted on the snow never reaches — the band
  lives where the jump apex (and the stack rider's hop) exists.
- **The condor.** A fixed-clock flipper on a fenced patrol
  (x ∈ [1.4, W−1.4]), outside `g.birds` — the contact law never touches
  it. Its talons draw over an apex body.
- **Honesty.** The planner never sees the field. `nextMountain` resets the
  climbers and the grid but not the bonus fields — `endBonus` nulls
  `g.bonus`, and `bonusPlayed` survives per run, so a mountain's field
  plays exactly once. Attract's `tickDemo` calls `step` directly and
  skips the gate; watch replays are excluded by `watchingRef`.

## Silhouettes & the walk band (#10111, QA gpu3090, 2026-12-22)

Draw-only pass on the two flat surfaces #10107 left open. The beasts were
shapeless mounds at play scale; the floor band was the flattest strip on the
frame next to the tower.

- **Bear:** the contour IS the read — hump high at the rear shoulder, saddle
  dip, low head with a long snout; the moonlit rim (`#c3d3f2`) follows the new
  contour over the umber ink (`#3a2a20` / belly+legs `#2a1d16`), cool lit
  ridge along hump and back, tell eye unchanged (`#ffe97a` over `#c3d3f2`).
- **Topi:** the anti-bear — long thin legs with a moonlit rim underlay (the
  ink legs alone vanished against the dark flank wall), raised chest, narrow
  neck carrying the head HIGH with a dark mane crest and a tail flick, so the
  two species never trade places at play scale: low humped mass vs grazer on
  stilts. Ink `#332a3a`, coal-spark eye moved to the high head.
- **Walk band:** the shelf's (#8698) drift language at ground scale — the
  crest is two seeded half-column steps (3–7px of moon-white with the shade
  line stepping with it) instead of one flat rule, packed grain sits at two
  depths, the moon sparkle keeps its tick phase.

No sim, hitbox, `stun`/`tell`/`charge` or difficulty change: `sim.js` is
untouched and `icecheck` passes 157/157 on the new draw code.
