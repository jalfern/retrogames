# RACCOON HEIST

`/raccoon-heist` — three night jobs run by a crew of thieving raccoons. Slip past the
watchman's torch, carry the loot one sack at a time to the getaway cart, chew the vault
lock, and be over the gate before the heat climbs. Caught raccoons go in the pound, and
the rest of the crew can chew them out.

three.js, lazy-loaded (`lazy()` in `config/games.js` + `<Suspense>` in `App.jsx`) so Pong
never downloads a 3D engine — the main chunk stays ~131 KB gzip. **Every texture, mesh and
sound is generated at runtime.** No assets, no glTF, no audio files.

## The file split, and why each boundary exists

| File | Knows about | Never touches |
|---|---|---|
| `levels.js` | the map: cell grids, wall heights, markers, patrol routes | three, DOM |
| `stealth.js` | the arithmetic: sight, cones, noise, cover, gait, score | anything stateful |
| `engine.js` | the simulation: movement, detection, heat, carrying, winning | geometry, shaders |
| `art.js` | textures, materials, rigs, props, icons, rain, sky | levels |
| `world.js` | grid → scene: batching, instancing, set dressing | decisions |
| `alley.js` | the attract diorama (the concept frame, rebuilt) | gameplay |
| `audio.js` | a synthesized score with three heat-reactive beds | game state |
| `index.jsx` | renderer, camera, input, HUD, job flow | rules |

`levels.js` and `stealth.js` import cleanly into **plain Node**. That is not tidiness —
it is what lets `npm run heistcheck` audit every job (264 assertions) in about a second,
with no browser, before a pixel is ever drawn.

## Levels are carved, not typed

Every cell starts as WALL; rooms and corridors are *cut*. A carved map cannot leak, so
"a wall with a hole in it" is not a class of bug this game can produce. The class of bug
it *does* produce is the one a screenshot cannot catch: a door that leads nowhere, a
patrol that cannot walk its route, a torch that sees the getaway cart on frame one. That
is what the audit is for, and it earned its keep immediately — the first museum build had
exactly one door, and it was the one you were not allowed to use yet, so the level was
unenterable.

**A cell is 2.2 m (`CELL`).** Not 1 m, because this is a third-person game: at 1 m a
corridor is a toilet booth, the raccoon is 0.64 m wide, and any chase camera further back
than two metres is inside a wall. The grid stays in cells; only the world mapping scales,
so every carve coordinate and the whole pathfinder kept working untouched.

## Being caught is a setback, not a full stop

Playtest round 2 said: *"once I'm caught the game is basically done — nothing works except
rotating the camera."* That was four defects in one sentence.

1. **Control never moved.** `catchCrew` caged the raccoon and left `active` pointing at it.
   The camera kept orbiting a caged animal (the one input path that doesn't ask the actor
   to move) and every other key did nothing. Now a catch hands you the next free crew
   member, recentres the camera on them, and says so.
2. **Arrests cascaded.** Being caught switches you to a crewmate standing on the same
   square, and the guard who just bagged one raccoon reached straight for the next: three
   arrests in four seconds = bust. A guard who has taken a raccoon is now **busy for 2.8 s**
   (`cool`), drops every other raccoon's suspicion, and goes back to suspect.
3. **Guards could not catch a walking raccoon.** Chase speed was `patrolSpeed * 1.75`, i.e.
   2.1–2.8 m/s against a raccoon that *walks* at 2.75. Safety was a jog. Now
   `CHASE = { guard: 3.4, dog: 4.4, cop: 3.55 }`: walking gets you caught, sprinting
   (5.0 m/s, loud, costs wind) is how you escape. The stealth economy only exists if the
   numbers point this way.
4. **Detection was spectator-paced.** `detectRate`'s constant was 2.6, which at 5 m in a
   torch took ~2.4 s. It is 4.6 with a distance floor now, so 5 m is ~1.1 s: the meter
   fills while you can still react. `heistplay` times it, and the budget scales with the
   distance the driver stood at, tuned so the old constant cannot pass.

An arrest also **SHOUTS**: nearby watchers go `suspect` and converge on the sighting. Which
is why the harness check is "the job survives an arrest", not "exactly one raccoon gets
bagged" — a second guard arriving on the noise is the design working.

## Five rules the sim obeys

1. **The drawn cone *is* the deadly cone.** A guard's vision mesh is built from the same
   half-angle and range the sim uses to see you, and occlusion for both the camera and the
   guards marches the same grid sampler (`losWorld` / `castWorld`). Two sources of truth
   about where a wall is is how a stealth game starts lying.
2. **Sight is marched in CELL space.** `losWorld` / `castWorld` take metres and walk a
   grid indexed in cells, so the step must be divided by `CELL`. It wasn't, which made
   every reported distance 2.2× too large: the camera believed a wall 1.3 m behind you was
   2.9 m away and drove into the brick (the "screen full of blurred wall" the second
   playtest reported), and guards saw through the last metre and a half of every doorway.
   `heistcheck` pins this per level with assertions *in metres* — "a wall one cell away is
   ~1.1 m" — because a check here that only proved a number came back would have been
   green through the whole bug. It used to live on the raccoon as one shared
   number, which meant every guard who *couldn't* see you subtracted from the one who
   could: walking past a second guard made you invincible, and levels got easier as they
   got harder.
3. **Noise is an event, not a stat.** Footsteps, splashes, clattered lids and thrown
   shinies are pushed into a queue that guards ask `hears()` about. Thunder sets `masked`
   for its window, which is why the manor storm is a mechanic you plan around instead of
   weather you look at.

Being caught is also not game over: you go in the pound, the job continues with whoever is
loose, and a padlock takes about 1.5 s to chew (Tinker faster, Scout slower). A rescue that
takes longer than 4 s fails `heistplay` — being locked up should feel desperate, not like a
minigame.

4. **Every verb has a body.** If the sim offers `CHEW X LOOSE`, there is a padlock mesh at
   the point that verb points at, and it shakes while you chew and falls off when it gives.
   The pound used to ask for exactly that chew while drawing bars, a roof, a floor and a
   sign — no lock anywhere — and the only cue was a line of HUD text. So `engine.affordance()`
   publishes *where a verb points and what material ought to be there*, derived from the
   level and the verb and never from the prop (so deleting the prop fails the check instead
   of moving the goalpost), and `heistplay` walks every verb the engine can return and
   fails if the world has nothing to show. A verb with no body is a build failure now, not a
   playtest finding.

   The rule generalises past the pound, and two more bugs fell out of applying it: the gate
   now wears a chain that snaps off when the cart is full ("the way out is open" used to be
   a door rising in silence), and the pound turns to face the approach so the lock is on the
   side you walk up to. The vault plate turned out to be drawn **0.86 m outside its cell**
   and to have never moved when chewed — both are `bakeMeshes` traps, and both are in the
   next section because they will bite again.

5. **Every body asks `blocked()` before it steps.** The grid is not the collision model:
   it is 2.2 m cells, and every lamppost, hydrant, bin and crate is *decoration standing on
   a walkable cell*, so `blocked()` adds a radius per prop. The raccoon has obeyed that
   since round 1. The guards did not — the branch that follows a `pathBetween` route stepped
   straight at the next cell centre and never asked, so a watchman slid through furniture
   while you could not touch it. Direct chase *did* ask, which is why six rounds of arrest
   checks never saw it: the only guard who ever touched a lamppost had already caught you,
   and by then the frame is full of him.

   The related trap is diagnostic, and it cost a whole round. `near()` lists meshes near the
   actor sorted by distance; its nearest answer was `fur1` at 0.08 m, which got read as
   *"the actor is 8 cm inside a wall at 6 fps"* and sent the camera work after a wall nobody
   had walked into. `fur1` is crew 1's fur: the raccoon's **own forearm**, a metre of rig
   arranged around the point that is its feet. So the rig is tagged out of `near()`, and the
   question is asked of the collision model instead — `engine.bodyDepth()`, in signed metres,
   reporting the two failures apart:

   | number | question | who owns a red |
   |---|---|---|
   | `wall` | metres from the actor's **centre** to solid brick | movement (`blocked()` refuses such a step) |
   | `grid` | how deep the **0.32 m collider** overlaps brick | the same, and it is `blocked()`'s own promise |
   | `cam` | `INSIDE`, or metres of world in front of the rig | the camera rig |

   Two columns rather than one because the second is guaranteed by `blocked()` and the
   first is not: a raccoon that got thinner would keep `grid` clean while standing *in* the
   mesh, so `heistplay` pins the waist itself ("a raccoon is 0.64 m wide": it must stop
   0.32 m — give or take one 0.08 m step — outside what it walked into). Measured at 5 fps
   in the pinch corner: centre bottoms out at exactly 0.32 m, collider touching, never
   through, and every buried camera frame has a clean body under it. `npm run cornerprobe`
   prints that table; the three new mutants (a guard stepping un-asked, a thinner
   raccoon, an actor that never asks the world) each turn exactly the check that owns
   them red.

## Two `bakeMeshes` traps, both paid for

`bakeMeshes(node)` bakes every child's **world** matrix into its geometry and adds the
merged mesh back to `node`. Which means:

- **Offset a hinged child *before* baking and the offset applies twice** — once in the baked
  geometry, once again when the parent transforms it on draw. The vault plate hung 0.86 m
  (one door radius) outside its cell for the whole life of the game. Bake first, then move
  the assembly onto its hinge.
- **`userData.keep` on a node disables baking *of that node*, not just of its parent's
  bake.** Set on a door group before `bakeMeshes(door)` it leaves seven draw calls where
  three belong; omitted, the frame's bake swallows the plate and the group the engine
  rotates is empty — the door "opens" with nothing on it. Set it *after* baking the node
  and *before* baking the parent.

Neither showed up in a screenshot: at night, a plate slightly out of its frame and a door
that does not swing both look like art choices. `heistplay` pins all of it — plate centred
(≤ 0.45 m from its cell centre), plate merged (1–4 meshes on the pivot), plate moving when
chewed (≥ 0.3 m of travel) — by measuring the **geometry bounding box in world space**,
because a merged mesh's object origin sits on the hinge and never moves.

## Draw calls

Static geometry is merged at build time: one mesh for all walls (`tileBox` bakes texel
density into the UVs so a 3 m shed and an 11 m facade share one material *and* one texture
upload), one world-mapped floor batch, `InstancedMesh` for crates/hedges/planters, and a
`stamp`/`flushBuckets` pass that bakes all bins, cans, cartons, hydrants, pallets and
laundry into one mesh per material. Props that *move* stay individual. Lampposts collapse
into three meshes for the whole level — ironwork, bulbs (one shared emissive material, so
eight flickering lamps cost one call), and halos. `bakeMeshes` does the same inside the
pound, the gate, the vault and the cart, which are built as little scenes but only ever
move as objects.

Budget, pinned by `heistplay`: level ≤ 50 meshes, whole scene ≤ 280 draw calls. The level
runs at 48 after the pound's padlock, the gate's chain and its padlock (five meshes, and
the padlock cannot merge with the cage bars — it has to shake and fall off). That budget is
nearly spent, so the facade work in `docs/archive/qwen-run-2026-09/FEEDBACK.md` (E1) has to come with a deliberate
raising of the pin, not an accidental overshoot.

## Controls

| | Keyboard | Touch |
|---|---|---|
| Move | WASD / arrows | floating stick (re-anchors under the thumb) |
| Sprint / Crouch | Shift or R / C or Ctrl | SPRINT (toggle) / CROUCH |
| Work | **E / Space / Z — tap to take, hold to chew** | big button, ring lights up when there is a verb |
| Lure / Crew | F or B / Q or X | LURE (with a count) / CREW |
| Look | drag, wheel to zoom, G to recentre | drag the right half, pinch to zoom, CAM recentres |
| Pause | `?` | `?` |

The shared `<VirtualControls />` is deliberately **not** used: a discrete arrow-key pad
cannot express an analog thumb, and a 3D game driven by an 8-way tap-pad feels like a
shopping trolley through a letterbox. Arrow/Space are still handled, so key-driven harness
code works. The pad is gated behind `isTouch() || ?pad=1` — on a mouse-and-keyboard
machine it would just be two discs covering the level.

SPRINT rides the right-hand cluster as a **toggle**, not a hold: the right thumb cannot
hold it and work the action button at once. The engine makes a toggle safe — wind only
drains while the stick is pushed (`mag > 0.1`), so an armed sprint that stops moving
recovers, and under the wind floor the sim walks anyway. Before this button existed the
dash lived only in three keyboard codes, so on a phone the escape half of the stealth
economy did not exist at all: a spotted raccoon could walk (caught) or crouch (still
caught, slower).

The camera's fixes ride the same pad. **CAM** (beside SPRINT) is the twin of `G`: one
tap pushes the same `'cam'` action the `KeyG` handler pushes, so it recentres through
the engine's own path, not a copy of it. **Pinch** on the look surface is the twin of
the wheel — two fingers, multiplicative ratio, the same 4.5–13 m clamp, spread =
closer. One finger is still the orbit drag; a second cancels the drag (two thumbs
orbiting one stick is how a camera ends up inside a wall) and lifting back to one
re-anchors it, so the orbit never skips. Before these existed the pad's own footer told
phone players to press `G` — a key their device does not have.

## Verifying

```bash
npm run heistcheck         # Node, no browser, ~1 s: level audit + stealth model + --mutate
npm run heistplay          # Chrome plays job 1 end to end -- 110 @ 60 fps, 109 at --throttle 64 (needs `npm run dev`)
npm run heistplay -- --throttle 32   # the same suite on a 32x slower CPU (~17 fps)
HEIST_LITE=1 npm run heistplay       # drive the cheap pipeline (?lite=1) — what CI drives
npm run heistclock         # does the world keep real time? one line per CPU throttle
npm run heistmutate        # revert each fix in turn and prove heistplay notices (~20 min)
npm run heistmutate -- --dry  # just check the mutant anchors still exist
npm run lint:heist         # eslint over the game + shared shell + scripts
npm run heistcheck -- --map 1    # ASCII dump of a job
npm run heistcheck -- --mutate   # seals the vault; the audit MUST notice
```

`heistplay` walks with a **thumbstick value**, not by assigning positions; the only
teleports are the ones whose check is *about* placement, and they say so in the check name.
It asserts the raccoon is a visible mesh in the scene graph — because for a whole stage
the cast was simulated, audited, passed every check, and never added to the scene. And it
asserts every verb has a body, which is how the padlock, the chain and the crooked vault
door were all found in one sitting.

`heistmutate` is the reason to believe any of it: eleven mutants, each one a previously fixed
bug re-introduced by an anchored text swap, each run through the real driver, each restored
from a `/tmp` copy so the working tree is never reverted. Two of them were *equivalent*
mutants — the harness hid a lock with `visible = false`, which `reset()` repairs before
play, and a plate measured by object origin, which never moves because it sits on the
hinge — and both are written down in that file's header, because an equivalent mutant is a
lesson about the test, not the code.

Two more survived their first outing, and both were holes in the **suite**, not the game:
the lock "rattle" was measured as *any* movement, so a lock that had just been chewed off
and fallen 0.32 m counted as shaking beautifully while the rattle code was switched off; and
the pound held one prisoner, so the branch "a chew that frees one of two must leave the cage
shut" was dead code with a green tick under it. The rattle is now lateral, measured only
while the lock is still hanging, and required to change direction twice; the driver fills
the pound to two before it starts chewing. A check inside a loop over "things that happened"
must be able to say it never ran.

## The world clock, and why the harness waits in world seconds

`index.jsx` runs a fixed timestep and will simulate at most `MAX_CATCHUP` (250 ms) of world
per frame. That number used to be five ticks — 83 ms — which is invisible at 60 fps and
*catastrophic* below twelve: the loop can only ever hand the world 83 ms per frame, so at
6 fps the heist runs at half speed, and at 2 fps it runs at a sixth. Guards, torch timers
and the job clock all quietly slow down while the game looks "a bit choppy". The cap is
250 ms because that is 60 Hz × 15 steps, i.e. real time down to 4 fps; below that the
harness stops asserting a clock ratio and says the machine cannot be asked.

The consequence for every check written in seconds is the important part. `heistplay` used
to `setTimeout(1000)` and then assert "the raccoon moved 0.46 m" — on a CI runner the world
had advanced 0.17 s, so the check measured the runner and called it the game. Ten reds on
CI, green locally, and every one of them a lie about the sim. So:

- **waits are `window.__simSleep(worldSeconds)`** — it sleeps on the wall, but scaled by an
  EMA of the measured world rate (with a 150 ms floor so a fast box does not poll once a
  frame). `sleep(0.3)` means *0.3 s of raccoon time*, whatever the frame rate.
- **budgets are read off `window.__gameTime()`** (`st.elapsed`, the job clock): "noticed in
  under 1.65 s" is a promise about the game, and the wall is a different clock.
- **`npm run heistclock -- --throttle 1,8,32,64`** prints `loop/job x real time @ fps` per
  CDP CPU throttle. This is the instrument that turns "CI is red, local is green" into a
  number: 1.00x @ 6 fps with the current cap, **0.59x @ 7 fps** with the old five-tick one.
- **`heistplay --throttle N`** runs the whole suite on a deliberately slow CPU. At 32x
  (≈17 fps) it is green except one or two frames in the north-west corner's camera section,
  which is the honest remaining gap written up below.

Then there is the machine itself. The CI runner **rasterises in software**: at 1100x700 with
MSAA and shadow maps it drew **1 fps** (`sim clock 0.14x real time at 1 fps` in the job log),
which is under the floor the whole suite needs — the camera never settles, a 1.5 s chew yields
three lock samples, and every check starts describing the runner. So `index.jsx` has a
documented `?lite=1` path: no MSAA, no shadow maps, pixel ratio 1. It removes three *fill*
costs and nothing from the scene graph, so "the cast is a visible mesh" and "every verb has a
body" mean exactly as much there as here. `heistplay` asks for it (and a 640x426 window) when
`CI` is set, and prints which pipeline it drove, because a suite whose scene depends on
wherever CI happened to land is a suite that changes shape in someone else's hands. Measured
after the change: 1.01x real time at 7 fps on a 64x-throttled laptop.

A driver is also a *player*, and a bad one lies. This driver deliberately stands in a torch
beam until spotted and deliberately walks into a guard — which, at 17 fps, with every poll
worth 60 ms of world time, used to lose the entire crew before the pound test started, and
every check after it was a corpse being prodded. Three rules keep it honest:

- **count the pound, never `probe().caged`** — being caught hands you the next raccoon, so
  the crewmate you are watching is back to `caged:false` a frame after a good arrest, and
  the loop then stands *her* in the same beam;
- **stop the tick the answer arrives** — the torch question is "how long until noticed", so
  the loop breaks on the `spotted` event; the two extra samples it used to take were two
  crew bagged;
- **a stale measurement is a lie** — patrols move, so the driver re-finds a *live* cone
  before starting the stopwatch. Parking at the coordinates it measured five seconds ago is
  how it once reported "noticed in 5.2 s" with the meter reading 0.00 for five seconds.

And a section must refuse to be empty: the rescue section fills the pound itself if the
earlier set-pieces left the crew walking free, because an empty loop over "rescues" is a
suite that reports a clean bill of health having run nothing.

Two things to try before believing a change: seal the vault in `levels.js` and watch
`--mutate` go red; stand in the open and read `__heistTest.why()`, which prints every
nearby watcher's `los / align / cover / light / rate / det`.

## Known gaps

- ~~**SPRINT had no touch control**: the dash the sim calls "how you actually escape"
  lived only in three keyboard codes, so on a phone the escape half of the stealth
  economy did not exist — a spotted raccoon could walk (caught) or crouch (still
  caught, slower), and this README's own controls table listed touch sprint as
  "—".~~ **CLOSED by #9420** (scout): SPRINT is now a toggle on the pad's right-hand
  cluster, amber when armed (the game's loud ink; CROUCH keeps the quiet green). A
  toggle, not a hold: the right thumb cannot hold it and work the action button at
  once, and the engine already makes a toggle safe — wind drains only while the stick
  is pushed, so an armed sprint that stops moving recovers, and under the wind floor
  the sim walks anyway. The registry controls line and the pause card say so on every
  device, and `heistplay` taps the real button and pins that a stick-pushed sprint
  drains wind above walk speed.
- ~~**The camera's one-tap fixes have no touch equivalents, and the pad tells phone
  players to press a key their device does not have**: `G` recentres behind the
  raccoon and the wheel zooms, both keyboard/mouse-only, while the touch-only pad's
  own footer hint reads "DRAG RIGHT SIDE = LOOK · G RECENTRE". Drag covers orbit, but
  a player who swings the camera into the bank facade (one cell from spawn — the scout
  frame has a quarter of the phone screen as brick) has only slow manual orbit to fix
  it, and no pinch-zoom at all.~~ **CLOSED by #9420** (scout, slot a): the pad wears a
  CAM button beside SPRINT — one tap pushes the same `'cam'` action the `KeyG` handler
  pushes — and two fingers on the look surface pinch-zoom through the wheel's own
  clamp (4.5–13 m, spread = closer). The footer, attract card and registry controls now
  say what each device actually has, and `heistplay` taps the real CAM button and drives
  synthetic two-pointer events on the canvas: a real-tap pin for the button, real
  pointer events for the gesture.
- **The HUD job line has no scrim and world lights ride behind it**: ~~at phone size
  "Job 01 · ten minutes past midnight" (cyan at 55% over the dark band) crosses lit
  windows and lamp halos as the camera turns, and the sub-line plus the CART row lose
  contrast exactly when the world is brightest behind them. The msg toast carries a
  text-shadow; these two rows carry nothing.~~ **CLOSED (#9515, QA mini)**: the stack
  now sits on its own night-ink scrim — the bottom scrim's `rgba(2,8,14,…)` faded to
  nothing, grown around the text by a padding/negative-margin pair so no glyph moves
  and the HEAT row keeps the same rail — plus the msg toast's text-shadow idiom one
  step tighter for 8–16 px lines.
- **The camera now has an escape hatch, and the corner that needed it is pinned.** At
  `--throttle 64` (≈6 fps) the north-west pocket used to red two checks: the *actor* ends up
  8 cm inside `fur1` — the simulation puts the raccoon inside the mesh at a low frame rate —
  so every cell behind it, from `MINVIEW` down to the 0.7 m fur floor, is solid. The rig now
  (a) floors its retreat on the *step*, (b) dwells on the last clear placement while this
  frame's is solid and still a valid shot, (c) never lets shake cross the grid edge it just
  came off, (d) *measures* its final position instead of trusting the loop that only ran when
  the rig was already inside `MINVIEW`, and (e) when nothing on the bearing is legal, takes
  the nearest legal cell in any direction, nearest bearing first. A rig that drifts a metre
  sideways for half a second reads as an awkward operator; a rig inside a wall reads as a
  broken game. Both reds are gone at 6 fps and the full pipeline is unchanged at 60
  (110/110), which is the part worth being suspicious about: it means the escape only fires
  where the map leaves no choice. Mutant #11 deletes it and must go red at `--throttle 64`.
  ~~**What is still open is upstream**: why `blocksMove` lets a 60 Hz simulation end with the
  actor inside a wall at all. The camera is out of suspects and `near()` prints the evidence.~~
  **CLOSED (#9515, QA studio, bullet 4): the sim never ended inside a wall — the evidence
  printer did.** `fur1` is crew 1's fur: the raccoon's *own forearm*, a metre of rig arranged
  around the point that is its feet, and `near()` — which could not tell the actor's own body
  from scenery — printed it as a wall (the expensive misdiagnosis written up in
  `scripts/heistplay.mjs`: the round that followed went looking for a wall the sim had never
  let anybody through). So the claim now gets measured, not printed: `npm run cornerprobe --
  --throttle 64 --job 0|1|2` walks the actor into each job's tightest corner from both camera
  sides and asks `bodyDepth()` per rendered frame. All three maps answer *actor's centre inside
  GRID geometry on 0 frames, actor inside a PROP on 0 frames*, and the collider bottoms out at
  exactly 0.32 m from brick — touching, never through (worst overlap 0 m across the three jobs).
  `blocked()` refuses every step that would land inside, the rig tags (`userData.rig`) stopped
  `near()` blaming the actor's own forearm, and `heistplay`'s body pins — "the raccoon is never
  inside the level", "its body never overlaps the brick either" — hold the same claim at 60 Hz.
  A buried *camera* frame with a clean *body* belongs to the rig, and the rig now measures its
  own placements. Upstream is closed, not owed.
- ~~**Affordance hardware is only drawn for the pound and the gate.** A hide-spot bin has no
  latch and a stolen pile leaves no scuff on the ground where it was, both because the
  level mesh budget is at 48/50 and a scuff per pile is four more draw calls. The right
  shape for both is one `InstancedMesh` per kind, toggled by scaling the instance to zero,
  not a mesh each.~~ **CLOSED (#9515, QA mini, bullets 2-3):** the yard's latches are one
  `InstancedMesh` (a hasp plate + staple ring on every bin's stencil-side face, under the
  rim — the thing the ajar lid closes against) and the piles' scuffs are one more (two drag
  streaks + a smudge, merged per pile, instances start scale-zero and `revealScuff(i)` pops
  one the moment the raccoon swipes that pile, so the emptied spot keeps saying something
  stood here). The budget shape came first, as the bullet asked: the level was already at
  its per-material floor (52 — furniture baked per material by `bakeMeshes`, junk bucketed
  per material), so `heistplay`'s mesh pin moved 50 → 54 with the written reason in its
  comment; the fence still reads a de-batched level as hundreds. `heistcheck` stays 310/0.
- Guards never speak, so alerts are visual + musical only. No voice lines, no "Hey!".
- The cat is a distraction, not a system: it bolts when seen and steals attention. It has
  no stash and no route to a secret.
- Job 2's lasers are timing gates, not destructible; there is no fusebox to shoot out.
- ~~Only job 1 has been play-tested end to end by a human-shaped process (the harness).
  Jobs 2 and 3 are audited but not *played*.~~ **CORRECTED (#9515, QA mini): jobs 2–3 ARE
  played.** `heistwin` — a decision-making driver that plans its own routes and walks
  stick-only — has run them in the Heist nightly since 2026-09, and job 1 clears. But the
  play does not yet *prove* them winnable: on the 2026-12-21 nightly job 2 busted (heat 41,
  TINKER caged after a crew-rescue loop and repeated route failures) and job 3 produced no
  log at all. The bust autopsy that should have explained it was itself crashing — the
  driver called `__heistTest.debug()`, a method the game API never exposed — fixed here to
  the real `watchers()`. The gap is filed as **#9926**: job 2 is not proven winnable on
  foot, job 3 is unverified, and a failing job does not turn the nightly red.
- No saved progress between jobs, no localStorage, no settings page, no colourblind
  cone palette.
- The raccoon's fur blows out under its own fill light in open lamplight. ~~Tuned down,
  not solved.~~ **ADDRESSED (#9515, QA mini):** the blowout was albedo, not the lamp —
  the bright fur band (`furLite` 0xb9bec4, `cream` 0xe9e3d3, streak mix to 92% of the
  way to furLite) stacked pool + moon + hemi irradiance and clipped past ACES' roll-off
  to a flat white blob on the lit side. Compressed the bright band (furLite 0xa2a8b0,
  cream 0xc9c2b0, streak mix capped at ~0.75): under a lamp the fur now reads as marked
  ink with grain on the lit side, and the pale belly keeps its form instead of glowing.
  Before/after in the #9515 wrap comment; `heistcheck` 310/0 holds.
- ~~**The HUD keeps ordering you to chew a lock that is already chewed**: the moment the
  first vault lock falls, the toast says "LOCK CHEWED. In we go." — and the job line above
  it still reads CHEW THE VAULT LOCK, and stays that way for the whole vault phase. One set
  is the cause: `refreshObjective` picks its chew branch from `doorKeys`, the static map's
  door count, while the unlock removes the door from `closedV` — the live set `solid()` and
  `focus()` actually consult. The rescue at the bottom of `act()` does call
  `refreshObjective()`, but the ladder re-derives the same stale order from the static set,
  so chip and sim disagree for the entire vault phase: the HUD orders a chew the button
  cannot take (focus offers nothing on an open door — it chews air) while the real work
  (walking in, swiping the piles behind) goes unannounced.~~ **CLOSED by #12536** (scout,
  slot a): the chew branch now reads `closedV.size`, the live locked-door set — re-seeded
  from the map on job reset, so a fresh job still orders the chew, and a multi-door job
  keeps ordering it until the last door falls. The scout driver re-played the whole flow
  after the fix: chew completes, the toast fires, and on the same frame the rescue calls
  `refreshObjective()` the chip flips to LOAD THE CART; hold a pile and it reads CARRY IT
  TO THE CART, deliver the last and the gate line takes over.
- **The chase camera has no room inside the vault**: the lock alcove and its doorway are
  job 1's only interior, and they are also the only place the camera has no room to sit.
  The chase cam holds its distance behind the raccoon and never tests the level for
  occlusion — fine in a yard, fatal in a room — so standing at the lock wheel and again
  crossing the threshold puts the bank wall between camera and fox: the frame goes
  two-thirds flat plaster with the raccoon and the lock wheel half off the wall's edge
  (scout frames at the lock, at the open door, inside the vault). Orbit and the 4.5–13 m
  zoom clamp do not put the wall behind the camera and the lock in frame at the same time.
  The chew and the grab still work — this is readability, not mechanics — but the two most
  tension-filled minutes of the job (a lock under a torch sweep, a loot run through a
  doorway) are the two moments the player cannot see.

## Raccoon Heist

**RACCOON HEIST** (`/raccoon-heist`) is the arcade's first 3D title: a third-person
stealth-heist in three hand-carved night maps, in three.js, with every texture, mesh and
note generated at runtime. Lazy-loaded so nothing else on the site pays for a 3D engine.

The contract that keeps it honest is that `levels.js` and `stealth.js` import into **plain
Node** — which is why `npm run heistcheck` can prove a job is winnable before a browser
exists, and why `npm run heistplay` can fail a level design rather than a render. Note the
world scale (`CELL = 2.2` m): at 1 m per cell a third-person camera cannot fit in a
corridor, and the grid logic deliberately stays in cells.

Full notes — the file boundaries, the carving, the three load-bearing sim rules, the
draw-call budget, and the honest gaps — are in
**[`src/games/RaccoonHeist/README.md`](src/games/RaccoonHeist/README.md)**.
