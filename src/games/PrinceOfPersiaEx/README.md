# PRINCE OF PERSIA EX

The massive upgrade of the shelf's Prince of Persia (#7243, Jon's ask): a new
shaft from scratch — the 1989 rules taken further with recent-PoP-grade
presentation. The untouched 1989 rebuild (`/prince-of-persia`) stays live until
this reaches playable parity; this title registers `visibility: 'private'` and
only Jon promotes it.

`/retrogames/prince-of-persia-ex` — stages 1–4·slice-1: six playable courts —
**THE NIGHT COURT**, **THE MOON TERRACE**, **THE GUARD POST**, **THE HALL OF
GLASS**, **THE SPIKE WALK** and **THE BROKEN SPAN**, each two rooms joined at a
centre doorway — with the first guard duel, the flasks as items, the room-flip
chains and the magic mirror.

## Stage 1 of #7243 — the rules of 1989, taken further

- `sim.js` — the pure deterministic engine, `step(g, input)` at 60 Hz. No
  randomness anywhere (the harness greps the spine for it). The 1989 rule set:
  the run builds and skids, the jump is speed-scaled and hold-to-extend, falls
  are measured in floors (one lands safe, **two costs blood, three kills** —
  the shelf's reading), no lives (death restarts the court **while the hour
  keeps running**), sunrise is terminal (`status='lost'`). The fork's deltas,
  per the issue's recent-PoP guidance: the ledge is **caught automatically**
  as you fall toward it (no button-hold grab) and the climb-over is one fluid
  26-tick pull; steering away mid-fall refuses the grab — that is the leap of
  faith, and the floors are measured. The grab is a WALL face, never the floor
  you are landing on (the candidate column must be solid a course below the
  ledge top, inside the grid).
- `anim.js` — the animation system, the ask's centre ("the biggest animation
  jump on the shelf"): the prince is a procedural skeleton driven by keyframed
  pose tables (idle/walk/run/jump/fall/land/hang/climb/hurt + two deaths),
  every clip in-betweened with per-joint easing and cross-faded on clip change
  (no pops). Secondary motion: the crimson sash and the beard are verlet
  chains anchored to the body, trailed by its velocity and a deterministic
  tick-arithmetic wind. Pure math — the harness pins it in Node.
- `levels.js` — the court as ASCII. Stage 1 ships one level; the room-flip
  chains landed with stage 3 slice 2, and the twelve-level run is still ahead.
- `music.js` — the bed and the hour's tempo (#7573): `trackFor(g)` picks the
  court's score from the sim state, `stepFor(clock, base)` tightens the step as
  the hour runs out. Pure state→decision; index.jsx's `music()` seam is where
  it meets AudioController.
- `planner.js` — the reactive brain (hold right, jump at walls and gaps, climb
  over what it catches). ONE brain, three jobs: the attract demo, the
  DebugKit's PROGNOSIS ("can this still be won from here?"), and the
  winnability proof in `popexcheck` — which re-solves the court at FULL health
  (the slack rule: it never needs the blood it could take).
- `art.js` — every pixel in code, MODERN bar per docs/ART.md (the issue asks
  for recent-PoP-grade presentation: layered worlds, dense ambient animation,
  atmospheric lighting): parallax skyline and arcaded wall with breathing
  windows, torches pooling trembling light with rising sparks, banners in
  analytic cloth sway, dust motes, a vignette, contact shadows under every
  landing, the hourglass HUD top-centre and the 1989 flasks bottom-left.
  The 1989 identity stays readable in five seconds: the palace, the prince
  (white tunic, crimson sash), the hour, the flasks.
- `index.jsx` — the shared shell: fixed timestep, attract-first (any key or
  tap starts), `'?'` PauseOverlay, VirtualControls, DebugKit, the DEV
  `window.__game` contract + `window.__popexTest`, SFX on every action via
  AudioController, `?lite=1` trims particles.

## Stage 2a of #7243 — the void and the spikes

- `levels.js` — the second court, THE MOON TERRACE: a ledge step, a
  bottomless shaft punched in the floor row, a two-tile spike run, a terrace
  and the door. The legend grows one glyph: `^` is a spike — SOLID like
  stone, lethal on touch.
- `sim.js` — two new teeth, checked every tick in every state (run, fall,
  hang, climb alike): below the grid is the **VOID** — a floor-row hole is a
  bottomless shaft (`deathReason='void'`), and because the grab rule already
  refused the bottom row (no course below it, inside the grid), the shaft
  cannot be caught; a spike kills on contact from flank or crown
  (`deathReason='spike'`) — the 1989 rebuild's rule: solid but lethal, jump
  the run. The fall tiers still measure floors on solid ground; the void is
  checked before any landing can snap.
- `art.js` — spike blades on a dark plinth with the tips at the tile top (the
  tile kills anywhere on it — the art must not promise a safe rim); pit mouths
  fade to black so the drop reads bottomless; `groundBelow` returns -1 over
  the void and counts spikes, and the contact shadow skips -1 — nothing hangs
  over nothing.
- `planner.js` — the brain clears both courts at full health: the spike run
  gets a longer-lead probe and a held jump (a tap does not reach past the
  row); the taps clear the ledge, the shaft and the terrace. Fixed on the way:
  `jumpT` counted down only on grounded ticks, so a jump decided before a
  hang/climb re-fired as a residual hop on every landing.
- Copy — the attract warns of both courts and both hazards; death names the
  cause (THE SHAFT IS BOTTOMLESS / IMPALED ON THE SPIKES); the win reads BOTH
  COURTS ARE CLEARED.

## Stage 2b of #7243 — the guard post and the first guard

- `levels.js` — the third court, THE GUARD POST: a flat post court with one
  guard. The legend grows one glyph: `G` is a guard, standing on the floor
  row like everything else.
- `sim.js` — the guard's state machine: **patrol** his beat → **alert** on
  sight (GUARD_SIGHT, same floor band) → **wind** (the telegraph: GUARD_WIND
  18 ticks, blade lands in the last beats of it) → **cool** → alert again; a
  prince who is blocking and grounded inside the swing window **parries** him
  into **stunned** (PARRY_STUN 28 ticks of reeling back). The prince's strike
  (X / ⚔) is a 24-tick swing with a 10-tick lunge, a live window inside it,
  STRIKE_REACH 44 and one guard per swing; knockback asks `isSolid` like every
  other push. Guard HP 3, then he falls. **Body wall**: a live guard refuses
  steps into the prince and the prince cannot walk past him — the post clears
  only when he is down (or under a jump-over: the push skips while the prince
  is airborne past his shoulder, hanging or climbing).
- The footwork truth: the wind-up triggers at GUARD_REACH but the blade only
  lands at REACH−4 — the same 4 px dead band the 1989 rebuild has, where a
  stationary blocker's wind whiffs. The faithful answer is footwork, and both
  brains use it: step in on his **cool** beat, never inside the wind-up.
- `anim.js` — the guard clips (guardIdle / guardWalk / guardWind with the
  rising tip glint / guardStun reel / guardDie fall) plus the prince's strike
  and the block stance; one controller per guard, stepped off the sim clock so
  replays and the harness agree frame for frame.
- `art.js` — `drawGuardAt`: helm with nasal and crest, curved blade along the
  off-hand forearm, shield on the far arm, hurt flash and a contact shadow;
  the actor layer draws under the court camera (`translate(-camX, GRID_Y)`) so
  guards and prince sit on the tiles the court scrolls.
- `planner.js` — `duelInput`: block held through wind-ups (the parry is
  sampled inside the swing), step in on cool, riposte on every reel. The brain
  and the scripted bot both win the post at FULL health — the slack rule holds.
- `index.jsx` — the end card confirms on a **fresh** press: a key held through
  the win (auto-repeat keeps firing keydown) no longer insta-restarts the run
  under the player's foot. The duel has its own voices (growl, wind-up sweep,
  parry clang, steel on steel, the fall); the pad grows a ⚔ second action.
- Etiquette note: one guard per court, so the 1989 rebuild's closest-engaged-
  guard rule (the rest escort and wait their turn) has nothing to arbitrate
  here — it returns with the level set, where posts hold escorts.
- Copy — the attract warns of all three courts and the guard; death names the
  cause (CUT DOWN AT THE POST); the win reads ALL THREE COURTS ARE CLEARED.

## Stage 3 slice 1 of #7243 — the flasks as items

- `levels.js` — the legend grows three glyphs: `r` is the red flask (drink to
  restore one heart, capped at maxHP — the teaching item), `+` the large red
  (+1 to maxHP **and** a heart — the reward), `b` the blue poison (a heart
  lost; at zero, death by poison — it sits where a walker drinks it). One of
  each on a court's walkable row: Night Court teaches, Moon Terrace rewards,
  Guard Post kills. The parse throws when a flask has no floor under it — the
  same law as P, E and G. The flasks' other brothers are honest cuts of this
  slice: EX's grid is one floor thick with no water, so `f` (fire aura) and `u`
  (water reverse) have no EX home yet.
- `sim.js` — the pickup geometry verbatim from the 1989 rebuild: an 18 px grab
  radius (BODY_W/2 + 8) and a one-floor row window (`|stand − pot.r| ≤ 1`),
  **no ground check** — a fall into the range drinks in the air. The effects
  are the rebuild's: `r` heals one heart capped at maxHP (drunk even at full —
  the event fires, the flask empties), `+` lifts maxHP and hp together, `b`
  costs a heart and at zero `die('poison')`. `drinkT` (26 ticks) is animation
  only — it never feeds the physics. Max hearts carry through deaths and
  courts, the rebuild's `bonusMax` rule: the pots reset on every room load,
  the earned max stays yours, and a second `+` lifts the cap again. And the
  court's own pots ride the advance and the restart — the first cut of this
  slice shipped the old court's array into the next one (the full-run pin
  caught it; two direct pins now guard the swap).
- `anim.js` — the drink clip: one-shot on the sim's own clock, outranking the
  gait so the pose reads.
- `art.js` — `drawFlasks`: the HUD's own vocabulary at walk-up scale — a glass
  shell over the liquid (red teaches, big red rewards, blue kills), a pool of
  light breathing on the stone (lit from within), the shadow staying on the
  floor while the flask bobs above it on tick arithmetic, and three
  deterministic sparks circling the reward (`?lite=1` trims them).
- `planner.js` — two measured brain moves. The **poison hop**: an untouched
  `b` one-to-two tiles ahead on this floor folds into the held hop — the hop
  carries ~3.9 tiles (measured: D 187 px, apex 3.3 floors, 52 ticks), so a
  4-tile trigger would land the prince ON the vial; triggered at ≤2 tiles the
  18 px radius is crossed near the apex, two-plus floors up — clean air under
  the rebuild's row rule. The **riposte gate**: a swing owns the body for 23
  ticks (`strikeT > 0` locks Block out) and a guard who wakes in reach
  re-opens his window 42 ticks after the parry that stunned him (28 stun + 1
  wake + 13 telegraph, all measured) — a swing started with under ~10 ticks of
  stun left is still in flight when the window opens, and the prince eats its
  first tick. The riposte now requires `stunT ≥ 12`; an opening that closes
  too fast is answered with Block, as always.
- `index.jsx` — the flasks have their own voices: a glug for every drink,
  then the verdict — a bright note for red, a rising pair for the big flask, a
  sickly fall for the blue one. Death names the cause (THE BLUE FLASK WAS
  POISON).

## Stage 3 slice 2 of #7243 — the room-flip chains

- `levels.js` — every court is now **two rooms** of `ROOM_W` (20) columns,
  joined at the centre column — the doorway. Each court's first twenty
  columns are the old court's own, byte for byte (the start, the first ledge,
  the first hazard and flask all stand where they stood), so every existing
  route and pin survives; the far half is new: the night court gains a shaft
  pair just past the doorway, a second ledge and the large red flask, the
  moon terrace a second spike run and a red flask (its old lip at the room
  line opened into the doorway), the guard post an unbroken floor with the
  guard holding the far room beside the exit. `parse` enforces the doorway grammar — the walk row
  stays open and the floor row stays solid at every room boundary — and the
  width law (`W % ROOM_W === 0`), throwing at module load like every other
  law here; every level reports `nRooms`.
- `sim.js` — the room is a column window, nothing more: the prince's room is
  the column of his centre, and crossing a room line fires `{type:'room',
  room, from}` — one event per crossing, in both directions, clamped to
  `0..nRooms-1`. Death and the advance hand a court over in its own room 0,
  so the chain never strands him mid-court. The guard owns his room three
  ways: the patrol clamp turns him at the doorway, `seen` demands the same
  room (the doorway is no man's sight), and the walk and knockback backstops
  refuse the step across the line — a blow cannot punch a reeling guard
  through the doorway.
- `art.js` — the camera is room-locked: a room is exactly one viewport wide
  (`ROOM_W * T === VW`), so the view is always the prince's room and the flip
  is a hard cut, not a scroll — the 1989 rebuild's room turn. `drawSlam` is
  the cut's curtain: two stone slabs close from the screen edges over 6
  ticks, the camera switches at tick 6 under the slabs' full cover, and they
  re-open over 6 more — mortar seams, a lit inner edge, and dust that is a
  pure function of the slam tick (`?lite=1` trims it; no randomness, the
  determinism law intact).
- `index.jsx` — the slam rides the shell: the room event arms it
  (`{t, from, to}`), it ticks with the frame and nulls past 12. The room has
  its own voice — stone grinding shut, a falling saw behind the slab. The
  probe and the contract state gain `room` (additive; the determinism pins
  are untouched — the room is derived from `p.x`, which they already hash).
- `planner.js` — unchanged, deliberately: the brain is sensor-driven (it
  jumps at walls, gaps and spikes), so the new shafts and the second spike
  run read themselves. The demo route carries the prince through the doorway
  exactly once, and the flasks on both sides ride through the flip — the
  check pins all of it, staged and driven.

## Stage 3 slice 3 of #7243 — the magic mirror

- `levels.js` — the fourth court, THE HALL OF GLASS, and the legend's mirror
  pair: `m` is the glass, `M` its far side. The court is a walkable corridor
  sealed by a full-height pillar (column 18, stone from the top of the grid to
  the floor) with the glass at column 15 and the far side at column 25 — the
  exit stands beyond the pillar, so the corridor is barred to anything that
  walks. `parse` enforces the mirror's laws at module load, in glyph order:
  the glass needs a floor under it, its far side needs a floor under it (the
  same law as P, E and G), and the counts must match — `N mirror(s) but M far
  side(s)` throws loud.
- `sim.js` — the teleport is the rebuild's rule verbatim: MIRROR_REACH 24 px
  from the glass's centre (the rebuild's `mirrorReach`), the row gate the
  flask's own (`|stand − r| ≤ 1`), and the glass is NOT solid — the prince
  walks through its tile and is carried. The landing is stood-on (feet on the
  far side's floor, velocities zeroed, `state='idle'`), `mirrorUsed` latches
  for the court entry — death and the advance both hand the glass back — and
  the check runs after the void and the spikes (a fall through the floor row
  is still a death) and before the room chain, so the far side's room flip
  rides the same tick. The hash carries `mirrorUsed`.
- `art.js` — `drawMirrors`: an ornate standing mirror at `m` — gold frame,
  arched glass with a breathing shimmer and a pool of light on the stone —
  and a glowing, always-lit arch at `M` (the far side waits, lit). The spent
  glass dims: the shimmer stills and the frame goes dark. All tick arithmetic
  — the determinism law intact.
- `index.jsx` — the glass has its own voice: a rising sine sweep with a high
  shimmer note on the crossing. The attract teaches it (WALK INTO THE GLASS —
  THE FAR SIDE TAKES YOU, ONCE PER COURT); the win reads ALL FOUR COURTS ARE
  CLEARED.
- `planner.js` — unchanged, deliberately: the brain holds right, and holding
  right from the start walks into the glass — the fourth court is the last,
  so the mirror ride ends the run. The pillar is beyond any jump EX can make
  (the held-jump apex falls short of its top), so a spent glass bars the
  corridor for good. The check pins all of it, staged and driven: the laws'
  throws, the walk-in ride (the room flip on the same tick), the spent glass,
  the row gate, the barred corridor and the brain's own route to the win.

## Stage 4 slice 1 of #7243 — the spike walk and the broken span

Two more courts append after THE HALL OF GLASS; the existing four keep their
indices, names and pins. The slice's name follows the issue, not the courts:
the twelve-level run grows, two courts at a time.

- `levels.js` — **THE SPIKE WALK** (court index 4): the Moon Terrace grammar at
  pace, a pure traversal gauntlet with no guard — the lesson is the footing,
  not the steel. Two spike runs to leap, two step-up ledges to climb, two
  bottomless shafts punched in the floor row (set away from the doorway column
  so the room-flip chain stays walkable), and one red flask mid-route as the
  court's reward. Every spike and the flask stands on solid floor — the
  parse's floor laws hold.
- `levels.js` — **THE BROKEN SPAN** (court index 5): the mirror turned from
  seal to bridge. The Hall of Glass used the glass to bar a corridor; this
  court's floor is broken by a seven-tile chasm — wider than the prince's
  measured hop (a held jump reaches ~174 px, ~3.9 tiles; the check
  white-boxes the fall into the void) — so the only crossing is the glass
  itself: `m` at the near brink, `M` standing on the far side's floor. Walk in
  and the far side takes you, once per court entry; the brink columns stay
  floored, the chasm is open air over the void.
- The bar that stays: the hour is still one hour — no clock tuning, and no
  large flasks in the new courts, so the full-run pin's
  `maxHP === startHP + 2` carries through unchanged. Both courts are guard-less
  and direct: the brain clears the whole six-court run on one clock (the
  runChain pin, four → six), at full health, deterministic to the hash, no
  restarts. The music spine needed no change — `trackFor` already answers the
  throne bed for whatever court is last, the drip for the middles.
- Copy — the attract reads SIX COURTS — ONE HOUR, NO LIVES; the win reads ALL
  SIX COURTS ARE CLEARED.

## Stage 4 slice 2 of #7243 — the shadow's lair

The seventh court, and the Shadow's laws ported from the 1989 rebuild
verbatim where the numbers exist.

- **THE SHADOW'S LAIR** (court 7, three rooms of flat masonry): the shadow
  seeps in at its `S` glyph — four tiles behind the prince, visible at the
  court mouth — and re-enacts his movement inputs `SHADOW_DELAY` = 210 ticks
  late on the same grid. It never jumps (it is a coward) and tops out at
  `SHADOW_WALK` = 2.4. The lair's walk row is flat BY LAW: `parse` throws on
  a spike, a ledge or a shaft on its path, because the shadow can neither
  jump nor climb and a shaft would kill it mid-story.
- **The gap math (the rebuild's, ported).** The spawn gap is four tiles; the
  replay lag widens it to roughly delay × pace, so a clean run never lets it
  catch — a stall longer than the delay does. That is the whole threat: the
  dungeon you hear before you see, and the silhouette that closes when you
  linger.
- **Phantom flasks.** The shadow drinks even the flasks already taken
  (`shadowTaken`); red heals it (hp 1, maxHp 2 — the rebuild's hearts), blue
  would kill it ("its poison is its death, not yours" — dormant here: the
  lair carries one red). Its own hazards — spikes, falls — are the rebuild's
  laws, held dormant by the flat floor until the first hazard court wakes
  them. Steel passes through it: `strikeHits` knows only guards, and no code
  path damages the shadow but its phantom poison.
- **The touch.** Once fully awake (`bornAt` + delay) the touch kills —
  `die(g, 'shadow')`, the death card's "CAUGHT BY YOUR OWN SHADOW". Before
  it wakes it is inert even standing inside the prince.
- **The lair law.** In the lair the touch never kills: at the exit threshold
  the shadow peels off the replay and glides to the sheathed prince
  (`SHADOW_ASSIST` = 6 px/tick — a shadow does not obey stone), and
  `MERGE_RANGE` = 26 is the touch that folds it back into him (`merge` event,
  `g.merged`, `dieWhy: 'merge'`). The lair's door answers only the merged
  prince — the exit check is gated on `g.merged`, so the story beat is the
  mechanic. A death re-seeps the shadow and un-merges the lair (the rebuild's
  loadLevel resets it, deaths included).
- **The brain.** The lair law: entering the exit room it stands (the stuck
  watchdog suspended — a standing merge is not stuck) until the merge fires,
  then walks the door. Measured: the lair clears at t≈834 (merge at t≈618),
  the full seven-court run wins at 4439 ticks at full health, deterministic
  across two runs.
- **Art & sound.** The silhouette rides the prince's own skeleton (his clips,
  the shadow's gait state) in near-black with a wisp trail that streams with
  its pace; the merge folds it away over a 24-tick fade. The merge is a low
  fold rising into one soft note; the phantom glug is quieter than the
  prince's own drink. The music spine needed no change: the lair is the run's
  last court and answers the throne bed.

## Verify

```bash
npm run popexcheck     # 203 pins: boots, the rules, the fall tiers, the hour,
                       # the void and the spikes (shaft death, no ledge to
                       # grab, spike flank and crown, solid-but-lethal), the
                       # duel (telegraph, parry, riposte, the body wall, the
                       # guard's fall, the bed duck under the clash), the
                       # flasks (legend and floor law, the
                       # pickup radius and row rule, all three kinds, max hearts
                       # carried through death and the advance, the brain's
                       # poison hop), the rooms (the doorway grammar's throws,
                       # one event per crossing both ways, the flasks riding
                       # the flip, the guard's room — patrol, sight, knockback
                       # — and the death/advance reset), the glass (the pair's
                       # floor laws and count, the walk-in ride with the room
                       # flip on the same tick, the spent glass, the row gate,
                       # the barred corridor), the spike walk (no guard, the
                       # spike cells and the floor holes, the red pot, the
                       # brain's clear at full health with no restart), the
                       # broken span (the mirror pair's floor laws, the chasm
                       # white-boxed unjumpable — a held jump ends in the void
                       # with the glass still shut — the brain's mirror ride to
                       # the clear), the lair (the flat-path parse throws —
                       # shaft, spike and ledge on the shadow's path — the
                       # seep-in birth, the re-enactment gap that never closes
                       # before the merge, never-jump, the phantom drink, the
                       # merge at the threshold, the barred door, the awake
                       # kill branch and its inert pre-wake, the death
                       # re-seep, the clone's isolation), all seven courts
                       # winnable by the brain, the full run to won on one
                       # clock at full health, deterministic to the hash, the
                       # animation system, the determinism grep
npm run contractcheck -- prince-of-persia-ex   # the __game contract drives it
npm run popexplay      # advisory browser drive: the shaft and spike deaths and
                       # the whole duel in real keys — parry, riposte, the
                       # fallen post clearing the court
```

`popexcheck` is proven able to fail: breaking `FALL_HURT` (2 → 99) reddens
"two floors cost blood"; restoring it greens the suite. Stage 4 slice 2 adds
its own: barring the lair's door (the `g.merged` gate removed from the exit
check) reddens "the lair's door is barred until the merge"; restoring it
greens the suite.

## Honest gaps (stage 4 slice 2 of #7243)

- **Seven courts of the twelve-level run.** The shadow's lair landed with
  stage 4 slice 2 — your own silhouette re-enacts you half a heartbeat late,
  and the merge ends the court at the door; the spike walk and the broken span
  landed with slice 1, and the run is winnable end to end on one clock.
  Jaffar, the mouse and the full twelve-level court count are still ahead.
  The magic mirror landed with stage 3 slice 3 (THE HALL OF GLASS: walk in,
  the far side takes you, once per court entry, the pillar barring the
  corridor behind); the room-flip chains (two rooms per court) landed with
  slice 2; the sword and the first duel with 2b; the flasks (`r`, `+`, `b`)
  with slice 1. The fire and water flasks (`f`, `u`) are honest cuts until
  the grid has water to fall into.
- **One guard, one post.** The 1989 rebuild's duel etiquette (closest engaged
  guard duels, the rest escort and wait their turn) has nothing to arbitrate
  while a court holds a single guard; it returns with the level set, where
  posts hold escorts.
- **Thin platform edges are not grabbable** — the grab needs a wall face (a
  course below the ledge). One-way tiles and edge-catches come with the level
  set.
- **Banners are analytic cloth**, not a simulated grid; water, reflections and
  the palace interiors are ahead.
- **The music bed is per-court, not the full score.** Each court now runs its
  own bed (`music.js`: the dungeon drip for the middles, the throne room for
  the lair — whatever the last court is), and the hour's tempo tightens the
  step as the sand runs out (`stepFor`). The bed ducks under the sword clash
  (#7595's held layback). What's still ahead: Jaffar's bed (`popJaffar`
  exists in the controller but stays dormant until the Vizier himself lands
  with the level set), and a voice of its own for the lair's chase.
- The climb-over interpolates the body over the ledge corner (a few px of
  overlap at speed); a tuck-and-swing rig pass will clean it.