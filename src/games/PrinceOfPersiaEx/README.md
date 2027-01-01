# PRINCE OF PERSIA EX

The massive upgrade of the shelf's Prince of Persia (#7243, Jon's ask): a new
shaft from scratch — the 1989 rules taken further with recent-PoP-grade
presentation. The untouched 1989 rebuild (`/prince-of-persia`) stays live until
this reaches playable parity; this title registers `visibility: 'private'` and
only Jon promotes it.

`/retrogames/prince-of-persia-ex` — stages 1–5·slice-1: twelve playable
courts — **THE NIGHT COURT**, **THE MOON TERRACE**, **THE GUARD POST**, **THE
HALL OF GLASS**, **THE SPIKE WALK**, **THE BROKEN SPAN**, **THE SHADOW'S
LAIR**, **THE PRINCESS'S MOUSE**, **THE CHOMPER'S WALK**, **THE GUARDS'
GALLERY**, **THE NO-ESCAPE COURT** and **THE THRONE ROOM**, each two rooms
joined at a centre doorway (the lair of three) — with the first guard duel,
the flasks as items, the room-flip chains, the magic mirror, the shadow's
merge, the raise button's gate, the chomper's scheduled jaws, the trapdoor
field, the drop-button's slam, the duel's etiquette and the vizier Jaffar at
the last door.

## The look (Rule 1, #7548)

- **What the player should remember seeing:** a palace at night that owns its
  own light — every court lit by torch pools under one moon, and the last
  court lit in the vizier's ink-and-gold.
- **Technique:** screen-resolution vector shapes on canvas 2D — layered
  parallax night, analytic cloth and flame, a procedural-skeleton prince;
  no pixel grid, no assets.
- **Palette and light:** night over the palace: sky `#0a0a1e → #2a2040`,
  stone `#3a3a58`, one moon; torch orange `#ffb04a / #ff8a2a` pools the
  trembling light. Each actor carries the court's own colors — the prince
  white tunic and crimson sash, the guard iron over night, the vizier ink
  `#241436` over gold `#c8a038` — so a fight reads as light answering dark.
- **The one thing that gets real care:** the prince's motion — a procedural
  skeleton with per-joint easing, the crimson sash and beard verlet chains
  that trail every stride. The run's stride is the best animation on the
  shelf and the house's named reference (ART.md Rule 2).
- **What it must not look like:** the 1989 rebuild `/prince-of-persia` (flat
  silhouette blocks on a single flat palette) and GRIND CITY (daylit 3D
  steel) — this is a night palace in vector layers, motion-carried, one
  light source per court.
- **Ours.** The vizier, the twelve courts and their dressing are our own;
  PoP 1989 is the bar for feel and depth, never a model sheet.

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
  faith, and the floors are measured. The grab is never the floor you are
  landing on: the bedrock under the bottom row does not count as a course —
  and since #8387 a course that is MISSING inside the grid no longer refuses
  either: a one-tile lip with open air under it is caught from the side (the
  thin-edge exception), the two honest laws binding it exactly as they bind
  the wall face.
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
  same law as P, E and G. The flasks' other brothers were honest cuts of this
  slice — the EX cut note here long mislabeled them (the rebuild's `f` is the
  slow-fall, `u` the upside-down; neither touches water). #8201's stage 6 landed
  `u`; `f` stays cut for its true reason — see the honest-gaps note below.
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

## Stage 4 slice 3 of #7243 — the mouse, the raise button and the chomper

Two more courts append after the lair — the twelve-level run grows, two
courts at a time (the slice-1 law) — and the rebuild's stage-3 signatures
land with them: the princess's mouse, the raise button's gate, the chomper's
scheduled jaws.

- **THE PRINCESS'S MOUSE** (court 8): the rebuild's L8 concept in EX's
  masonry. The mouse (`h`) runs its room's walk row at `MOUSE_SPEED` 1.1,
  reverses at the room's edges, and — the first time it reaches the raise
  button (`k`) — stops there and holds it for the rest of the court (the
  rebuild's stepMouse verbatim: it never jumps and it never lets go). The
  gate climbs `GATE_RISE` 0.12 a tick while held — the prince standing on
  the button is the same holding — and falls `GATE_FALL` 0.004 a tick once
  released: the rebuild's slow retreat, the law that makes "the door is up —
  race the close" real. The court's door answers only a gate at `GATE_OPEN`
  0.7 or more (the lair's barred-door law with a holder instead of a merge).
  The mouse's room walk row is flat BY LAW — parse throws on a spike or a
  ledge there (the lair's law, per-room: the mouse can neither jump nor
  climb) — and the button must sit in the mouse's own room (the mouse
  reverses at its room's edges; a button elsewhere is a court it can never
  open). Room 1 carries the footing lesson: a ledge, a spike run, a red
  flask as the reward.
- **THE CHOMPER'S WALK** (court 9): the rebuild's scheduled blade. Three jaw
  cells (`x`) on the walk row, each on the cycle (`CHOMP_PERIOD` 150,
  `CHOMP_WAIT` 96 up, `CHOMP_DROP` 30 snap, `CHOMP_REST` 8 shut) with the
  rebuild's phase `(c % 3) * 22` — staggered, so the court has a rhythm of
  its own. The cell is not solid — the prince walks it — but standing on it
  while the jaws are down (`chompDown`, ph ∈ [96, 134)) slices
  (`die(g, 'chomper')`, "THE JAWS CAME DOWN"); a jump over reads a different
  foot row and is clean even mid-snap. The warn whine leads the snap by
  `CHOMP_WARN_LEAD` 20 ticks, in the chomper's own room only (the rebuild's
  chompWarn gating).
- **The brain.** Two of the rebuild's planner laws, ported: stand on the
  button until the gate is fully up, then race the close (the mouse holds
  too — measured: the door answers at the hold, and the mouse never lets
  go); and wait behind the jaws, then cross — stepping in only when the
  up-window holds long enough to clear the whole cell at a run
  (`upLeft >= crossTime`, with the skid-distance commitment). Measured:
  court 8 clears at t=523 (the gate held by the mouse), court 9 at t=759,
  the full nine-court run wins at 5780 ticks at 5/5 health, deterministic
  to the hash.
- **Art & sound.** The mouse is a small runner in warm gray — the gait is
  tick arithmetic, still on the button; the squeak is the rebuild's, kept
  small. The plate sinks under a holder, with a warm breath while the gate
  climbs. The chomper's jaws are EX's own reading of the schedule: open on
  the up window, half-risen and trembling on the warn, snapped shut
  bone-white on chompDown — teeth-up reads as closed here; the law is the
  rebuild's, the language is ours. The barred door dims its glow and its
  iron bars sink into the sill as the gate answers. The snap is the
  rebuild's three voices (noise, low square, falling saw); the gate answers
  with a low stone slide and falls back with a quieter one.
- **Copy.** The attract reads NINE COURTS — ONE HOUR, NO LIVES, with two
  new lines (the mouse holds the button — the door answers the holding; the
  jaws snap on a schedule — cross on the up window); the win reads ALL NINE
  COURTS ARE CLEARED; the death card gains "THE JAWS CAME DOWN". The DEV
  probe now carries the gate and the mouse, as it carries the lair's merge.

## Stage 4 slice 4 of #7243 — the gallery, the trapdoor field and the drop-button's slam

- **The courts.** Court 9, **THE GUARDS' GALLERY**: two guards and one field —
  the first court where the duel's etiquette has something to arbitrate. Court
  10, **THE NO-ESCAPE COURT**: the mouse seeps to the drop-button at column 7
  and never leaves it; beyond it the trapdoor field — six planks in three
  pairs over the shaft, stone refuges between — then two chompers on staggered
  phases, a red flask and the barred door.
- **The trapdoor field.** `=` is a loose floor cell — grid value 3, neither
  stone nor spike — and the floor row is its only home (parse throws; the
  doorway, lair and feature floor laws reject it untouched). The prince's
  weight on an unopened plank starts the warn: one `trapWarn`, `TRAP_WARN` 36
  ticks of wobble. The warn is per-plank and bears the prince's weight ONLY:
  step off and the wobble resets — the plank holds. Complete it and the plank
  gives way (`trapDrop`): the cell becomes a hole like any other, and under it
  the void — a prince who stands still on a warning plank falls when it opens.
  A prince who keeps walking crosses the field with nothing opening; the
  give-way is the price of lingering. (The design comment's flavor line — "the
  planks give way behind him" — contradicted its own explicit laws; the
  literal laws won, and the legend text was written to match the engine.)
- **The drop-button's slam.** `d` is the raise button's darker cousin: the
  gate climbs while the hold lives (the prince on the cell, or the mouse that
  parked on it — `mouse.holds` is the kind it parked on, null-tolerant for the
  old white-boxed pins), but on release it does NOT retreat at GATE_FALL — it
  **slams** shut (`gateOpen` → 0, one `gateSlam`). The slam is the law that
  makes a holder that never leaves necessary: the no-escape court's mouse
  parks on the drop-button and holds for the rest of the court. The barred-door
  law extends to the drop-button court unchanged.
- **The etiquette.** `duelistOf` — the closest live guard in the same room,
  within GUARD_SIGHT — takes the field; every other guard that sees the prince
  enters `escort`: it walks to the standoff `GUARD_REACH + GUARD_ESCORT`
  (52 + 24 px) and HOLDS it, both ways (#8211) — an escort whose gap shrinks
  walks the ring back out, so a promotion never winds at point-blank inside
  the prince's committed swing's lockout — never winding while it waits.
  Promotion is automatic (the per-tick recompute: the duelist falls and the
  closest escort becomes the alert); a wind in the air is committed — the
  etiquette arbitrates approaches, never the blade already flying. The cool and
  stunned wakes answer the etiquette too. One `guardEscort` per escort entry.
  The guard post's relay (#8211) is the law's second field: three guards, two
  posts, the room split keeping the etiquettes independent.
- **The brain.** Three planner laws: walk the field, never stand on it (the
  probe runs before the chomper's — the jaws' wait must never freeze the brain
  on a plank; watchdog and hop suspended); wait at a drop-button door for the
  mouse's permanent hold (the brain never holds 'd' itself — the slam makes a
  temporary hold futile, and a wait is not stuck); duel the nearest guard (the
  scan replaces the first-match `find`).
- **Art & sound.** The planks are warm wood with the ledge's lit top edge —
  they read as floor because they ARE floor; the warn wobbles them
  (`sin(tick·2.3 + col) · warn · 2.4 px`) and heats them from below; an open
  plank is drawn as the pit mouth — the same dark shaft as any hole, so the
  drop reads bottomless. The drop-button is an iron plate with rivets and a
  red eye: it burns while the hold lives and dies to an ember the instant the
  hold leaves (the slam takes the gate the same tick — the eye must not
  promise a retreat). The barred door rides `gateOpen` for both kinds. The
  voices: the escort's low call, the plank's wobble and its break, and the
  slam's end (noise + a falling saw that stops where the gate stops).
- **Copy.** The attract read ELEVEN COURTS — ONE HOUR, NO LIVES, with two new
  lines (a plank that wobbles under you will open — keep walking; the mouse
  never leaves the drop-button — the door waits on it); the win read ALL
  ELEVEN COURTS ARE CLEARED. Measured: the gallery falls at t=892 and the
  no-escape court at t=608, both at full health with the walked field intact
  (no plank opened under the brain); the full eleven-court run won at 7429
  ticks at 5/5 health, deterministic to the hash.

## Stage 5 slice 1 of #7243 — Jaffar and the throne room

- `levels.js` — court 12, THE THRONE ROOM: two flat rooms, no pits, no
  spikes, no ledges (the lair's flat-floor law grown into the boss court,
  parse-enforced: one `J` per court, the vizier's post in the exit door's
  room, the walk row flat, the floor row whole). The legend grows its `J`:
  the vizier's post, standing on the floor below it, the same convention as
  P and E. The red flask stands before the doorway — the rebuild's teaching
  item and the court's slack: the champion's route wins even at one heart,
  so the flask is a safety net, never a requirement.
- `sim.js` — Jaffar carries the shelf rebuild's own numbers, tick for tick:
  six hearts, the 1.7 pace, the 13-tick telegraph, the 24-tick cool — while
  the post guards keep the standing constants (per-guard stats, one code
  path). His hit window is adapted to this engine's `windT > 0` guard:
  `JAFFAR_HIT0/1` is 8/14 (the rebuild's 13/19 offsets would leave no
  window at all under the guard) — a five-tick window, the guards' own,
  opening eight ticks into the swing. The boss gate: the throne door answers
  only the vizier's fall (the lair's barred-door law, grown). The planner's
  riposte gate generalises to `STRIKE_DUR + 1 - hit0` — 17 for the vizier's
  8-tick window lead, the swing's own length plus the wake.
- `music.js` — `popJaffar` wakes. The vizier law, ported from the rebuild
  into `trackFor`: his theme plays while he stands alive in the prince's
  room within eight tiles; the throne bed answers once he falls; the
  dungeon drip everywhere else.
- `art.js` — the vizier's own look, never the guards': the dark robe with
  the gold trim, the tall hat with its band, the silver beard on its own
  chain, the gold blade. The only metal is the trim; the harness is the
  robe. The hit flash reads on the robe and the trim together.
- `index.jsx` — the attract tagline and the finale card read the run's
  length from the registry (`COURT_WORDS[LEVEL_COUNT]`): TWELVE COURTS —
  ONE HOUR, NO LIVES, and the vizier's line in the attract rotation (THE
  VIZIER STANDS BETWEEN YOU AND THE LAST DOOR — HIS FALL OPENS IT). The win
  card names the fall: JAFFAR HAS FALLEN over ALL TWELVE COURTS ARE
  CLEARED. The DebugKit gains a *vizier down* action for QA.
- **Measured.** The throne room falls to the brain at t=822 at 3/3 health —
  the duel won unhit, most cuts landing on the second opening (the reel
  out-runs the riposte's reach, so the first stun is often answered with
  Block alone); the full twelve-court run wins at 8322 ticks at 5/5 health,
  deterministic to the hash.

## Stage 5b of #8189 — the fury at three hearts

- `sim.js` — the vizier's second phase, one flip per fight. When the six fall
  to three (`JAFFAR_PHASE2_HP`), the phase fires on the cut itself: any
  blade in the air is cancelled (the flip zeroes `windT`/`coolT`/`stunT` —
  a phase landing mid-swing would re-rule a committed blade, and the
  parry's stun is the precedent), a twenty-tick `rage` beat follows
  (`RAGE_BEAT`: he stands tall facing the prince — readable, hittable,
  harmless), and the etiquette wakes him as any cool's end does. The numbers
  swap with it: the fuse shortens 13 → 9 (`JAFFAR2_WIND`) while the window
  keeps its five-tick tail (4/9 on the shorter fuse), the cool 24 → 16, the
  pace 1.7 → 2.3. The `jaffarPhase2` event fires once; the post guards never
  phase — the fury is the vizier's. Winnability held through the phase: the
  pilot's parry fuses independently and the riposte gate reads `hit0` live,
  so the duel still ends at full health.
- `anim.js` — the rage pose rides the existing `guardWind` clip frozen at
  tick 9/18 (mid-raise): the raised blade reads as the threat it is without
  new frames.
- `art.js` — the look addendum, the ember mark: while the fury is live the
  beat swells an ember radial halo behind him and his trim smoulders
  (`#d47a2e`); the eye catches fire (ember orange, `#ff7a2c`) and the hat
  band smoulders with the trim. Hit flash still wins over the ember — the
  cut reads first, the fury after.
- `index.jsx` — the sting: `jaffarPhase2` plays a falling sawtooth growl
  (150 → 46 Hz) under a short noise hiss. No new assets — the synth's own.
- **Measured.** The scripted duel now carries exactly one flip at three
  hearts and still ends at full health; the brain clears the throne room
  unhit with the phase live (popexcheck's champion pins, unchanged).

## Stage 6 of #8201 — the upside-down flask

The 1989 set's turn, ported from the untouched rebuild (`src/games/PrinceOfPersia/`):
drink the violet flask and the court turns over for `FLIP_TICKS` (600 — the
rebuild's `flipDur`) ticks. It is **sight-only**: the sim keeps the count and
nothing else; the physics never know it, so the brain's measured hops and the
champion runs stand unchanged.

- `sim.js` — `FLIP_TICKS: 600`, `p.flip` on the body, the drink branch
  (`pot.type === 'u'` sets the count, the event fires, the flask empties,
  `drinkT` rides as ever), the countdown in `step`, `flip` in `stateHash` (the
  harness can watch the turn from outside), and the reset law: death and the
  advance regenerate the body, so the turn never rides either.
- `levels.js` — the legend's `u` glyph, parsed with the flask floor law. The
  Guard Post carries it at col 27, three columns before the POST guard (#8211
  re-shaped the court: the gate pair's duel, west of the ledge, is the upright
  one): the rebuild's L1 stands its `u` on the same ground-floor row as its
  green guard, and EX's Guard Post floor is whole by that court's law — the
  turned-over world never punishes the footing. The old cut note here
  mislabeled the rebuild's potions (`f`/`u` as "fire aura"/"water reverse");
  corrected — the rebuild's legend says `f` slow-fall, `u` upside-down, and
  neither touches water.
- `art.js` — the turn's scope is the court: `drawScene` wraps everything after
  `drawSky` in a save/rotate/restore while `p.flip > 0`, so the masonry, the
  prince, the guard and the torches hang from the sky — the sky gradient itself
  stays upright (the rebuild's law). `drawHUD` is outside the turn: the hearts
  and the hour stay upright with an `UPSIDE-DOWN` label bottom-right in the
  flask's violet (`#c060e0` — the rebuild's `FLASK_INK.u`), and `drawFlasks`
  paints `u` in that violet.
- `index.jsx` — the drink sting (`playSweep(660 → 110 Hz, 0.5 s, sine)` — a
  fall that isn't), `probe().flip` for the browser driver, the DebugKit `flip=`
  token. `contractState` deliberately untouched: the turn is not contract
  state, it is sight.
- **Measured.** 13c's twelve pins: the drink fills the turn at full length;
  the countdown drains one tick at a time to zero while the prince lives; the
  sight-only law — two identical runs, one carrying the turn, position,
  velocity, health and state identical to the tick while the hash differs; the
  shaft takes the turned prince and the restarts (death and advance) drop the
  count; the brain drinks the upside-down on its route and still clears the
  Guard Post unhit with the turn live.

## Stage 7 of #8212 — the throne room wears its own colors

- `art.js` — the final court's wall-plane dressing, and no other court's: an
  ink alcove arch with double gold trim behind the throne, ink pilasters with
  the court's gold caps flanking it, a two-step stone dais (warm on the
  tread), and the throne itself — ink over gold, the crown on its pediment
  (gold band, three points, one sash jewel) — plus a gold frame around the
  last door's warm arch. The floor plane carries a crimson carpet runner with
  a gold selvedge from the entry to the door's sill, under every actor. The
  court's torches burn in the court's own gold-white (`255,214,120`), and
  when `jaffarPhase2` wakes the room holds its breath with the vizier: the
  gold smoulders to his ember (`#d47a2e`), the alcove's glow swells behind
  the crown, the torch pools dim to 55 % and breathe slower, and embers rise
  where sparks were. `drawThroneCourt` / `drawThroneCarpet` gate on
  `LEVEL_COUNT - 1`; nothing here feeds the sim.
- `index.jsx` — the `fury()` DEV hook: the vizier's phase flipped by hand so
  the browser driver can photograph the beat (the sim's own flip rides the
  three-heart cut).
- `scripts/popexdressingcheck.mjs` (`npm run popexdressingcheck`) — the
  dressing law on a recording stub ctx: ten pins — the other eleven courts
  wear no ink; the throne room paints the ink-and-gold wall and the carpet;
  the fury smoulders the trim while the calm court carries no ember; the
  layer is tick arithmetic (same tick, same ops). Fail-proven by hand:
  opening the court gate reddens the two "wears no ink" pins (8 pass, 2
  fail); restoring greens them.
- **Measured.** No sim movement: the wall layer rides behind the torch light
  and the carpet under every actor, so the duel's readability — light
  answering dark — is exactly what the room now reinforces. The look page
  (ART.md Rule 1) lands first in the same PR: the game had none.

## Stage #8211 — the guard post's full post

- `levels.js` — the walk row becomes the post its name promises:
  `.P..G....G##....b..........u..G.......E.` — a relay of three. The gallery
  pair at the gate (room 0): duelist col 4, escort col 9 — the gallery's
  five-column spacing — penned to cols 0–9 by the ledge wall (a guard's body
  row never crosses the `##`), so the fight is contained clear of the poison
  flask's grab zone (col 16) and the brain's measured hop over it stays
  exactly as pinned. The post guard stays (room 1, col 30): the upside-down
  flask at col 27 still stands three columns before him — his duel still
  happens with the sky under it (the rebuild's L1 pairing, #8201 stage 6).
  The gate pair's duel, west of the ledge, is the upright one — the court's
  first steel. The room split keeps the two posts' etiquettes independent:
  `duelistOf` is per-room, and no escort stacks across the doorway. The
  legend's `G` grows its plural: a row may carry several — a relay post, each
  with its own patrol and its own etiquette.
- `sim.js` — the escort's ring is held BOTH ways. An escort that only walked
  IN stood where the prince closed to — inside its own wind trigger — so the
  promotion after the duelist's fall wound at point-blank, inside the
  prince's committed swing's lockout, where no Block could answer it. Held,
  the promoted escort must cover the ring first: past the swing's 16-tick
  tail, the window always opens after the blade is sheathed.
- `planner.js` — the duel's stand-off IS the riposte gate (STRIKE_REACH − 4).
  A band between the old stand-off (GUARD_REACH − 10) and the riposte gate
  existed where the brain could neither swing nor close — and a guard penned
  to a ledge that cannot reel away froze the relay there: the promoted escort
  reeled into the ledge face at adx 41, the prince stood at 42, and the
  stunned/wind cycle ran forever under an unkillable guard.
- The issue predicted no sim or brain change — `duelistOf` and the brain's
  target pick already recompute the nearest live guard every tick, and the
  relay does work as-is (duelist falls → escort promoted → cool/stun wakes
  answer the etiquette → the promoted guard's fall hands the court to the
  post). The penned pair exposed the two laws above; both fixes are minimal,
  both serve the issue's own pins, and the disagreement is recorded here and
  on the issue.
- Pins: the post's shape (three guards, cols 4/9/30, rooms 0,0,1, floor under
  each); the relay (the closest guard duels and the other escorts; the escort
  inside the standoff walks the ring back out; the promotion on the fall; the
  promoted escort covers the ring before its first wind); the brain clears all
  three at full health on its route (poison untouched, upside-down drunk,
  court cleared unhit); the full-run determinism.
- **Measured.** The relay trace: the duelist falls at x≈347, the escort is
  promoted and dies at the ledge face (x≈470), the post guard falls under the
  inverted sky — the brain exits at full health, the poison untouched, the
  upside-down drunk. Fail-proven by hand: folding the planner's close-in back
  to GUARD_REACH − 10 reddens the brain-clear pins (the freeze returns, 6
  pins); folding the ring-hold back reddens the full-health pins (the
  point-blank promotion returns, 4 pins); restoring both greens 310.

## Stage #8221 — the climb-over's tuck-and-swing

- `sim.js` — the climb is now three beats on its own clock, and the body
  never intersects the ledge it climbs. The old path slid the body over the
  corner while the feet were still below the ledge top — measured 28-43 px²
  of sweep on the Night Court ledge (both faces, the whole catch range), and
  up to 176 px² when a fast fall caught the body's edge 4px inside the wall
  face, the press riding the stone for half the climb. The new path:
  **pull-in** (the first quarter — the edge settles half a pixel clear of the
  face, the catch's press is out by tick 6), **rise** (to 62% — the feet
  climb beside the column, never crossing it, until they are at the ledge
  top), **swing** (the last 38% — the body crosses the corner above the
  stone, feet at or above the top, to the stand). The climb clip's
  tuck-and-swing already told this story; the path now matches the rig. 26
  ticks, the same stand, the same events — the brain's twelve-court route
  wins at the same tick with and without the change.
- `sim.js` — the shimmy asks the wall: it never presses the body past the
  face it hangs on (the standing law — anything that moves asks `blocked()`;
  the shimmy was the one hang move that did not).
- Pins: `popexcheck` 310 → 330 — six staged climbs (both faces of the ledge,
  the edge from 4px inside the face to 4px clear) measure every tick from the
  pull-in's end: the body never overlaps the grabbed column, the edge stays
  clear of the face through the rise, the swing's feet never drop below the
  ledge top; the catch's press is real (>50 px²) and pulled out by tick 6;
  the shimmy never presses into the wall. Fail-proven by hand: folding the
  path back to the old interpolation reddens 7 pins (the six sweeps and the
  pull-out); restoring greens 330.
- Filed on the way: **#8262** — a stepped ledge lets the 62px hang drop
  settle the body into the step beside the face (white-boxed 20×13px for the
  first ticks of the climb). That is the hang's law, not the climb's; the
  brain's measured route never meets it (its one hang carries zero
  foreign-stone overlap), a player fall does.

## Stage #8262 — the drop zone asks

- `sim.js` — the hang's own law, landed: **the catch asks the drop zone**.
  `hangBoxClear` checks the box the body will settle into (feet `HANG_DROP`
  below the ledge top, the body at the x it hangs from) against every column
  but the grabbed one; foreign stone in the box refuses the catch, the scan
  moves on, and the prince lands where he was already going. The stepped
  masonry the issue white-boxed (Night Court cols 16-17 row 7, col 18 solid
  at row 8) measured 252 px² of settled embed on the east face — the 1989
  set's ledges never embed, and the void rule's precedent ("no ledge to
  grab") is the shape: a catch the world cannot receive is no catch. The
  grabbed column's OWN press is exempt — #8221's pull-in owns it (pinned);
  a foreign column's stone answers to no pull-in.
- The blast radius the scan measured (all 12 courts, every grabbable face,
  both sides, gap 0 and −4): **80 staged embeds in eight courts**, in two
  families. The floor-band family (252/201 px²): every floor-level step
  whose floor row runs on beside the face — the hang's feet settle 14px
  into the floor band. The buried-face family (880/704 px²): a face under
  the ledge's own mass (the Night Court ledge's east half, every two-wide
  step) — the catch anchored the far column and settled the body into the
  near column's mass. Every refused catch's no-grab outcome is the landing
  the prince was already making (safe, full health, in every staged case).
  The clamped-hang alternative was measured and declined: on the buried
  face its "nearest clear depth" is the ledge top itself — a hang with the
  body above the ledge it hangs from, a broken sprite — so it degenerates
  to the refusal anyway, with a ride-up search on top.
- Pins: `popexcheck` 330 → 333. The #8221 catch-range section splits by
  drop zone: the three west-face cases (col 15 open at the hang's depth)
  keep the climb law unchanged — caught, no sweep, stood on the ledge; the
  three east-face cases now pin the refusal (no hang, no grab event, the
  prince lands on the step or the ledge top at full health — the issue's
  own repro is the middle case). Two family pins: the buried face (fall
  over the ledge's east half hugging col 16's face — no hang, lands on the
  ledge) and the floor-level step (staged one course up — no hang, floor
  under the feet, no blood), plus the Moon Terrace's first step (the law
  is not the Night Court's). The brain's twelve-court route is untouched:
  its one hang's drop zone is clear, so the full run wins at the same tick
  with the same hashes — the issue's prediction, measured.
- Fail-proven by hand: disabling the `hangBoxClear` call reddens exactly
  the twelve new pins (321/12); restoring greens 333.

## Stage #8387 — the thin lip is caught

- `sim.js` — the wall-face law, grown into the thin-edge exception: the grab
  used to require stone a course below the ledge top, so a one-tile lip with
  open air under it had no face to press and the prince fell straight past
  its edge. The 1989 ledge lip is catchable from the side — the bedrock law
  stands alone now (the floor he is about to land on is never a grab, and a
  shaft's floor edge stays no ledge to grab), and the thin case binds to the
  same two laws that keep the wall-face catch honest: the press/landing gap
  window and the drop zone that asks (#8262). The scan measured the blast
  radius BEFORE the change: **zero thin cells on the whole shelf** — every
  existing pin and the brain's twelve-court route passed untouched, the
  relaxation inert everywhere except the lip this stage adds.
- `levels.js` — the shelf's first floating lip: Night Court row 7 col 11, one
  tile of stone with open air under it, over the open walk between the red
  flask and the west shaft. It is off every probe the brain steers by (the
  wall probe reads the walk row, the gap probe the floors below them, the
  jump arcs carry past it), so the route wins at the same tick with the same
  hashes; for the player it is a real option — run under it (4 px of head-
  room, exact as the sim), jump onto it, or fall past its west face and be
  caught. Stepping off costs two floors: blood, not death.
- `index.jsx` + `popexplay.mjs` — the #8262 pattern: a `lip` staging hook
  (the audit's own staging) and the browser driver's scene — the staged fall
  hangs on the lip's west face, a real held Up climbs over, and the prince
  stands on the lip (measured: x 540, y 336). The driver's guard-post scenes
  are red on main before this change (three pre-existing advisory failures,
  re-measured on a stashed tree) — noted, not chased.
- Pins: `popexcheck` 350 → 361. The lip geometry pin (one tile, open above
  and below), the catch family (caught as you fall, pinned to the lip top,
  settles, the climb-over stands him on the lip tile), the two refusals that
  must still bind the thin case (falling onto the lip LANDS, never grabs;
  steering away is still the leap of faith), and the bedrock pin (the floor
  edge gives no hang — staged at the east shaft's west lip, landing safe at
  full health).
- Fail-proven by hand: restoring the old wall-face clause reddens exactly the
  five catch-family pins (356/5); restoring greens 361.

## Stage #8396 — the pool's law: water breaks what bedrock counts

- `levels.js` — `~` is water (grid value 4), and the pool's law is the #8387
  thin-lip law's shape: water is a real surface only where the pool bottom
  stands under it — a water cell with no bedrock directly below is water over
  the void, refused loudly at parse. NIGHT COURT wears the shelf's first pool:
  row 8, cols 30–32, the water span east of the `##` step and before the `+`
  flask — the step's fall, a leap from the ground, and any drop from above
  land soft. The doorway law already refuses water at the centre column (the
  walk row stays `.` there), so the flip's footing never turns wet.
- `sim.js` — water is never solid: `isSolid` reads value 4 open, and that one
  law is all the move laws, the guards' `blocked()` and the brain's wall probe
  share — wading needs no special case anywhere. `waterAt(g)` is the body-box
  ask, and `land()` gains the fall law's THIRD honest landing: bedrock
  measures the floors (two costs blood, three kills), the void kills the
  fall, **the pool catches it at ANY depth** — no bleed, no death, a
  `{type:'splash'}` event for the art and the SFX to hang on. Wading was the
  first honest reading of the pool (floor physics over the bottom — silent,
  no fall math, no splash); #13211 supersedes it — the pools are swum, not
  stood in (Stage #13211 below). The pool bottom is still bedrock: the catch
  lands him on it and the stroke takes the body from there.
- `planner.js` — the brain's `solidAt` reads water open: the attract demo and
  PROGNOSIS cross the pool on the stroke (and the floor under the water is
  the floor the gap probes read, so the pool is never a gap either — the
  brain's twelve-court route wins at full health through it, pinned below).
- `art.js` + `index.jsx` — the pool's look: a translucent body over the water
  cells (drawn OVER the actors — a wading prince reads through it), a living
  surface line (two sine terms and a sliding shimmer dash, tick arithmetic —
  deterministic like the banners' wind), the prince's reflection riding the
  surface while he is airborne over the pool (mirrored about the surface,
  clipped to the water body, sheared by a slow shimmer — the surface
  answering the leap), and the splash: a widening ring plus eight
  deterministic droplet arcs over 24 ticks (the slam timer's shape). The
  splash SFX is a noise burst under a falling sine (AudioController — after
  the first input unlocks it, never before).
- The flip's honest note: no court carries both a pool and the `u` flask, so
  water × the upside-down is unshipped territory — the pool's law is pinned
  where it lives.
- Pins: `popexcheck` 361 → 368 at #8396, 376 at #13211. The court's pool
  (geometry + bedrock under it), water never solid, the three-floor catch at
  any depth (splash event, full health, no hurt, no die), the catch surfacing
  the swimmer (the float line, vy 0, the water holding him), the swimmer's
  grammar (no jump and no blade in the water), the stroke's cap (under the
  run), the stroke crossing silent (no splash, no blood, the cap never
  exceeded), the rim answering the face (the climb-out stands him on the
  step, the landing box clear), the law's teeth (the same three floors over
  dry bedrock still kill), and the parse refusal (water over the void throws).
- Fail-proven by hand: disabling the water catch reddens exactly the two
  load-bearing pins (366/2); restoring greens 368. At #13211: breaking the
  swim arbitration reddens the five swim-law pins (371/5); restoring greens
  376.

## Stage #13211 — the pool's second law: the pools are swum, not stood in

- The 1989 original (Broderbund, Jordan Mechner): water is a space the prince
  moves THROUGH — the pools are swum at a pace under the walk, the blade stays
  sheathed in the water, and at a rim the prince pulls himself out. #8396
  pinned the catch; this stage is the motion. The wade dies: `waterAt` grounds
  the stroke, and step()'s arbitration (after the dispatch, gated on a
  sheathed blade — a swing in the air keeps its commitment) is the one door
  in.
- `sim.js` — the `swim` state: the float line (`waterTopRow` reads the
  surface's top row; feet ease to `SWIM_SINK` 18 under it, head and shoulders
  above — the surface is his floor, `onGround` true, vy never builds), the
  stroke (`SWIM_MAX` 1.5 under the walk, `SWIM_ACCEL` 0.12, and the drag
  `SWIM_DRAG` 0.25 that bleeds a fast entry to the stroke's pace — no instant
  clamp, the plunk reads), and the swimmer's grammar: no jump and no blade in
  the water (the strike and block asks both read `waterAt` off). The two ways
  out are the pool's own: an open rim steps out (the body leaves the water,
  gravity closes the gap, the floor math reads it soft), and a face with a
  reachable rim answers the `climbout` — one arm's pull (`CLIMBOUT_TICKS` 22),
  the #8221 rise-beside-then-swing-over grammar shortened to the water's
  edge, with the #8262 drop-zone ask (`standClear`) on the landing box: a
  climb-out onto a spike run is a death the beat would hand him.
- `anim.js` — the `swim` clip (a loop on the water's own clock: the arms
  alternate their sweep, the legs flutter at half the gait's amplitude, the
  head rides above the surface line) and the `climbout` clip (one shot on
  CLIMBOUT_TICKS: hands hooked over the rim, the pull in, the swing over).
  `clipFor` ranks them after climb and before the gait.
- `art.js` — the swimmer's waterline: a pulsing ring at the body's surface
  and two wake dashes trailing the stroke, tick arithmetic like the rest of
  the pool. The tinted water body over the actors already reads the float.
- `planner.js` — the brain's swim branch holds the heading and suspends the
  watchdog and the hop (a swim is not stuck: the water carries him, and the
  pool's own edge is the way out); the climbout branch returns empty input.
  The duelist's own floor gate (|Δy| < TILE·0.6) reads the float as another
  floor, so a guard cannot target a swimmer — the float's honest consequence,
  noted not changed; the guards keep wading (#8396's blocked() law).
- `index.jsx` — the stroke's SFX: a soft plop as the stroke takes the body
  (skipped when the same tick already splashed — the catch has spoken) and a
  wet pull as the rim's climb-out hooks in.
- Browser-proven (`popexswim`, scratch): the attract brain swims the pool on
  its own route; an organic run (the pad's own input path, the Node-proven
  brain-geometry windows) crosses the pool on the stroke and exits east at
  full-plus-health; real keys drive the west swim, the float, the clip and
  the rim climb-out (standing x 1428, y 383.99 on the step); the step's fall
  lands soft and swims again; the phone pad's stick walks the prince east in
  portrait and landscape; zero page errors throughout.

## Verify

```bash
npm run popexcheck     # 376 pins: boots, the rules, the fall tiers, the hour,
                       # the void and the spikes (shaft death, no ledge to
                       # grab, spike flank and crown, solid-but-lethal), the
                       # climb-over's tuck-and-swing (staged climbs never
                       # sweep the corner, the catch's press pulled out by
                       # tick 6, the shimmy never presses into the wall),
                       # the drop zone that asks (the stepped face gives no
                       # hang, the buried face and the floor-level step
                       # refuse too, every refusal lands the prince where he
                       # was going at full health), the thin lip is caught
                       # (the catch family on a one-tile lip, the landing and
                       # the leap-of-faith refusals binding it, the bedrock
                       # floor edge giving no hang), the pool's laws (water
                       # never solid, the three-floor catch at any depth with
                       # the bedrock contrast's teeth, the swim's float line
                       # and sheathed grammar, the stroke crossing silent, the
                       # rim climb-out on the step, the water-over-void
                       # refusal), the
                       # duel (telegraph, parry, riposte, the body wall, the
                       # guard's fall, the bed duck under the clash, the
                       # post's relay — the shape of three, the closest
                       # guard duels and the other escorts, the ring held
                       # both ways, the promotion covering before it winds), the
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
                       # re-seep, the clone's isolation), the slice-3 pins
                       # (the nine constants, the two court shapes and the
                       # four parse throws, the mouse's run-and-hold and the
                       # room-edge reverses, the gate's climb/fall/catch and
                       # the barred door both ways, the hold that carries a
                       # corpse, the chomp window and the kill/clean/jump-
                       # over, the warn/snap events with their room gating,
                        # the brain clearing both courts), the slice-4 pins
                        # (the two constants, the two court shapes, the five
                        # parse throws, the etiquette's duel/escort/promotion/
                        # committed blade, the plank's warn/drop/reset and the
                        # shaft's read, the slam both ways and the barred door,
                        # the death's re-close, the brain clearing both
                        # courts), the slice-5 pins (the throne room's shape
                        # and the five parse throws, the vizier's numbers and
                        # his five-tick window, the telegraph at the vizier's
                        # pace, the scripted duel's gated riposte, the boss
                        # gate both ways, the brain's unhit clear and the
                        # one-heart slack, the vizier's bed law, the hash
                        # seeing the vizier), the fury pins (the third cut
                        # flipping once at three hearts, the blade cancelled
                        # same tick with the prince untouched, the numbers
                        # swap and the five-tick window on the short fuse,
                        # the beat and its etiquette wake, one phase per
                        # fight, the guards that never phase, the full duel's
                        # single flip at full health, the hash watching the
                        # phase), the upside-down pins (the drink at full
                        # length, the countdown, the sight-only twin-run law,
                        # the hash watching the turn, the restarts dropping
                        # it, the brain drinking and clearing unhit), all
                        # twelve courts winnable by
                        # the brain, the full run to won on one clock at full
                        # health, deterministic to the hash, the animation
                        # system, the determinism grep
npm run contractcheck -- prince-of-persia-ex   # the __game contract drives it
npm run popexplay      # advisory browser drive: the shaft and spike deaths and
                       # the whole duel in real keys — parry, riposte, the
                       # fallen post clearing the court — and the Guard Post's
                       # violet flask turning the court under the upright HUD
npm run popexdressingcheck  # 10 pins: the throne room's dressing law (#8212) —
                            # the last court alone wears ink over gold, and its
                            # light answers the fury (Node-only, stub ctx)
```

`popexcheck` is proven able to fail: breaking `FALL_HURT` (2 → 99) reddens
"two floors cost blood"; restoring it greens the suite. Stage 4 slice 2 adds
its own: barring the lair's door (the `g.merged` gate removed from the exit
check) reddens "the lair's door is barred until the merge"; restoring it
greens the suite. Stage 4 slice 3 adds its own: un barring the mouse court's
door (the `g.gateOpen >= CFG.GATE_OPEN` clause removed from the exit check)
reddens "the mouse court's door is barred until the gate is up, and answers
the hold"; restoring it greens the suite. Stage 4 slice 4 adds its own: making
the drop-button court's gate retreat at GATE_FALL instead of slamming (the
`else if (dBtn)` branch neutralised) reddens "the drop-button gate SLAMS on
release — no retreat" and "the prince's hold is futile — the slam resets the
gate"; restoring it greens the suite. Stage 5 slice 1 adds its own: un barring
the throne door (the boss-gate clause removed from the exit check) reddens
"the throne stays shut while the vizier lives"; restoring it greens the suite.
Stage 5b adds its own: lifting the fury (`JAFFAR_PHASE2_HP` 3 → 6, so the
flip fires on the first cut) reddens six of the fury pins; restoring it
greens the suite. Stage 6 adds its own: neutralising the drink branch
(`p.flip = CFG.FLIP_TICKS` → `0`) reddens "the drink fills the turn" and "the
brain drinks the upside-down on its route"; setting `FLIP_TICKS` to 599
reddens the drink pin's length law; restoring both greens the suite. Stage
#8211 adds its own: folding the planner's duel close-in back to GUARD_REACH −
10 reddens the brain-clears-the-post pins (the penned pair's freeze returns);
folding the escort's ring-hold back reddens the full-health pins (the
point-blank promotion returns); restoring both greens the suite. Stage #8221
adds its own: folding the climb path back to the old interpolation reddens
seven pins (the six corner sweeps and the press pull-out); restoring greens
the suite. Stage #8262 adds its own: disabling the `hangBoxClear` call
reddens exactly the twelve drop-zone pins (the stepped faces hang again and
settle into the stone); restoring greens the suite.

## Honest gaps (stage 5b of #8189)

- **The twelve-court run is whole — the vizier landed, and so did his fury.**
  The throne room landed with stage 5 slice 1 — court 11 (THE THRONE ROOM:
  Jaffar at the last door, the boss-gated exit, his waking bed) — and the run
  is winnable end to end on one clock, twelve courts visited, full health.
  Jaffar is two selves: six hearts at the standing grammar, then the fury at
  three hearts (stage 5b — the cancelled blade, the rage beat, the short
  fuse, the quick pace; one flip per fight, the guards' never). What the
  throne room still lacked is set-dressing beyond torch and banner — CLOSED
  (#8212): the court now wears its own ink over gold — alcove, pilasters,
  throne on its dais, the carpet runner, and light that answers the fury. The
  upside-down flask (`u`) landed with stage 6 of #8201 — the Guard Post's
  violet drink turns the court for FLIP_TICKS under an upright HUD, the
  rebuild's L1 pairing with its post guard. The slow-fall (`f`) stays cut for its
  true reason, not the cut note's: EX's one-floor-thick grid has no counted
  lethal fall (the tallest reachable drop is Night Court's two-floor ledge —
  bleed, not death; FALL_DEATH is three floors), and levG gravity would
  un-price the brain's measured hops. The gallery and the no-escape court
  landed with stage 4 slice 4; the magic mirror with stage 3 slice 3 (THE
  HALL OF GLASS: walk in, the far side takes you, once per court entry, the
  pillar barring the corridor behind); the room-flip chains (two rooms per
  court) with slice 2; the sword and the first duel with 2b; the flasks
  (`r`, `+`, `b`) with slice 1, the upside-down (`u`) with stage 6 of #8201.
- **Two guards, one field — CLOSED (#8211).** The duel etiquette landed with
  stage 4 slice 4 — the gallery is its first field (the closest guard duels,
  the other escorts at the standoff, promotion on the fall, the wind
  committed). The guard post now wears its own name's post: a relay of three —
  the gallery pair penned west of the ledge, the post guard holding the
  inverted sky east of it — and the escort's ring is held both ways, so the
  promotion never winds at point-blank. The gallery keeps its pair (the
  etiquette's first field — two guards, one field, by design) and the throne
  room keeps its vizier.
- **Thin platform edges are not grabbable — CLOSED (#8387).** The edge-catch
  landed: the bedrock law stands alone, and a one-tile lip with open air under
  it is caught from the side under the two honest laws (the gap window, the
  drop zone that asks) — the shelf's first floating lip hangs over the Night
  Court's walk (row 7, col 11). One-way tiles still come with the level set.
- **Banners are analytic cloth, not a simulated grid — CLOSED (#8383).** The
  banners wear a verlet grid per banner, folds from the draft.
- **The palace interiors are ahead.** Water and the reflection CLOSED
  (#8396): the pool's law landed — `~` water over a bedrock bottom, the
  fall law's third honest landing (bedrock counts floors, the void kills,
  the pool catches at ANY depth), NIGHT COURT's first pool, the wading
  brain, the living surface, the reflection answering the leap and the
  splash on the catch. What is still ahead is the interior rooms themselves
  — the palace's inside courts, the water's deeper homes.
- **The music bed is per-court, not the full score — CLOSED (#8431).** The
  full score landed: every court between the dungeon and the throne wears a
  bed of its own (`music.js`'s `COURT_BEDS`, seated by `trackFor` — the moon
  terrace's air, the guard post's march, the hall of glass's shimmer, the
  spike walk's tiptoe, the broken span's fragile leaps, the lair's dread,
  the princess's mouse's scurry, the chomper's pacing, the guards' gallery's
  paired taps, the no-escape press), each composed in the dungeon's own
  Hijaz mode and pinned to it. The night court keeps the dungeon drip (the
  run's home voice) and the throne room keeps the throne; the vizier's bed
  woke with him (stage 5 slice 1: `trackFor`'s vizier law — `popJaffar`
  while Jaffar stands alive between the prince and the door, the throne bed
  once he falls), the lair's chase woke with the shadow (#8276: `trackFor`'s
  chase law — `popChase` while the shadow hunts the merge court, its bass the
  lead re-enacted an octave down one step late), and the hour's tempo
  tightens the step as the sand runs out (`stepFor`). The bed ducks under
  the sword clash (#7595's held layback).
- **SCOUT round 1 (#11529, slot e, 2026-12-26) — played as a player: attract
  on real keys, a desktop run at 1280×720, all twelve courts toured both rooms
  where walking gets there, a staged death, and the phone leg at 390×844 on
  trusted CDP touch (tap-to-start, stick drag, the PAD·STICK cycle, landscape).
  Zero pageerrors in every leg. Four player-visible gaps written; the top one
  built the same session:**
  - **The hour is invisible while the run is on — the WATCH pill sits on the
    hourglass HUD.** The canvas draws the hourglass, the clock and the court
    name top-centre (the 1989 identity); the DOM `WatchButton` docks top-centre
    of the container (#3950's "free chrome column"), but this game's canvas
    FILLS its container, so the pill lands exactly on the HUD row: mid-run the
    player sees a green pill where the hour should be (the hourglass glyph
    peeks from under its left edge; the clock and the court name are wholly
    behind it). A game tagged "TWELVE COURTS — ONE HOUR, NO LIVES" whose death
    card says "THE HOUR KEEPS RUNNING" hides the hour from the player for the
    whole run, on every viewport — the attract screen is the only place the HUD
    is clean. — CLOSED by this scout's build: the pill docks top-RIGHT, clear
    of the HUD row at every viewport (popexplay pins the dock off the band).
  - **Portrait play is a postage stamp, and the rotate card covers the band
    it stamps.** A ROTATE YOUR PHONE card (with a PLAY IN PORTRAIT way out)
    rides the first portrait start — but a player who takes it, or who never
    rotates, plays the 16:9 board scaled to width: at 390×844 a ~355×200 band
    under ~620 px of black (the prince ~25 px, the HUD text ~7 px), and the
    card itself sits over the middle of that band at the start. Landscape
    (844×390) fills the frame at ~2.3× the area; portrait has no reflow.
  - **The twelve courts wear one wall template at a glance.** Night Court,
    Guard Post and the tour frames all draw the same arched wall, the same
    moon slot, the same banner and torch placement; only the throne room is
    documented as wearing its own ink (#8212). Against ART.md Rule 3's sameness
    test a stranger could not tell court 3 from court 5 at a glance — the
    courts' names change, their walls do not.
  - **The attract WATCH card sits on the game title at phone size.** At
    390×844 the "Y — WATCH THE PROVEN ROUTE" card and its ▶ WATCH button cover
    the gold "PRINCE OF PERSIA EX" title row; at desktop widths the title row
    is clear and the card rides below it.
  Ruled out by play, not filed: the phone stick is alive under a real drag
  (a touch without finger movement yields a zero vector — the first probe's
  zero was the test's own; the PAD·STICK cycle's d-pad drives too, and jump
  rides the A button as the pad grammar says); the drink pose playing over the
  run is the shelf's 1989 law in both PoP titles (flasks are taken on walk-over,
  drinking never locks input); the blind-walk deaths in the Night Court and the
  Guard Post are this driver's own dumb right-hold (the brain clears all twelve
  courts at full health); the LINK PADS QR modal in one landscape frame is shell
  chrome opened by the driver's tap sequence, not the game.
- **The climb-over's corner sweep — CLOSED (#8221).** The tuck-and-swing
  landed: the body pulls in clear of the face, rises beside the column and
  swings over the corner above the stone — the ledge is never intersected
  (pinned, staged climbs over the whole catch range on every clear-drop
  face). The hang side's debt — **#8262, the 62px drop settling the body
  into a step beside the face on stepped masonry — is CLOSED too**: the
  catch asks the drop zone, foreign stone refuses the hang, and the prince
  lands where he was already going (pinned — the issue's repro, the buried
  face, the floor-level step, a second court; the eight-court scan measures
  zero embeds).- **SCOUT round 2 (#13211, slot d, 2027-01-01) — played as a player: desktop
  1280×720 real keys (attract dwell, tap-walk, held run to vx 3.6, held
  jump, the pool fall and the wade out, the doorway flip seen under the
  attract brain's own route (room 0 → 1 on court 0), all twelve courts
  toured, the Guard Post duel staged and fenced — block, parry, strike), a
  staged fatal fall under the running hour, '?' and the chrome PAUSE button;
  the phone leg at 390×844 on trusted CDP touch (the rotate card's way out,
  tap-to-start, stick drag to a run, the JUMP face held to airborne, the ⚔
  face under a real 120 ms touch, the PAD·STICK cycle to the d-pad, the
  chrome pause) and the landscape frame at 844×390. Zero pageerrors in every
  leg. Three player-visible gaps written; the top two built the same
  session:**
  - **The board answers the width and ignores the shell's height — CLOSED by
    this scout's build.** The stage was `w-full max-w-[960px] aspect-[16/9]`:
    width-driven under a hard cap, tied to nothing vertical. Measured before:
    960×540 at 1280×720 (three quarters of the frame, black dead space either
    side), 960×540 at 1920×1080 (half the width), and in landscape phone
    812×457 inside a 390 px viewport — 31 px clipped top and bottom, the
    hourglass HUD row (the hour, the game's whole tension) almost wholly
    above the viewport edge. The house `--shell-h` cap (the TidyBot /
    PickRush #12007 family) now ties the width to the shell height:
    `min(100%, calc((var(--shell-h) - 32px) * 16 / 9))`. Measured after:
    1000×563 at 1280×720 (the full width between the rails), 1640×923 at
    1920×1080, 636×358 at 844×390 with zero clip, and the portrait stamp
    unchanged (the cap never binds there — the rotate card is its way out).
  - **The phone's jump face read FIRE — CLOSED by this scout's build.**
    faceLayout defaults the A label to FIRE, and fire lives nowhere in this
    game: the pad's primary verb, jump (Space / ✕), was named FIRE on every
    phone, beside the ⚔ strike face. The pad now carries `aLabel: 'JUMP'`
    (the law the END-TURN pad in games.js already carries). Verified on the
    phone leg: the face reads JUMP, held it lifts the prince to vy −6.90
    airborne, and the ⚔ face strikes under a real touch (strikeT 17).
  - **~~The prince never swims.~~ CLOSED by #13211.** Water in the 1989
    original is a space the prince moves through — pools are swum, not stood
    in. The `swim` state now carries it: the float line (feet SWIM_SINK 18
    under the surface's top row, head and shoulders above), the stroke at a
    pace under the walk with a drag that bleeds a fast entry, no jump and no
    blade in the water (the 1989 law — the stroke is the only verb there),
    the climb-out at a face with a reachable rim (the #8221 grammar one arm's
    length shorter, the #8262 drop-zone ask on the landing box), and the
    step-out at an open rim. The #8396 catch stands (a three-floor fall still
    lands at full health and surfaces); the wade died with it. Engine notes
    in Stage #13211 above.
  Ruled out by play, not filed: the drink pose playing over the run (the
  shelf's 1989 law in both PoP titles — round 1's exclusion, re-confirmed:
  clip=drink while state=run with a flask walked over); the prince's blade
  absent at idle (the original's poses carry the blade only in the strike /
  block / wind-up grammar — anim.js's own law, not a gap); sunrise ending the
  run terminal and R restarting the whole court chain (the original's rule,
  sim.js's own comment); the doorway's both ways — the 0 → 1 flip seen in
  play under the attract brain, the return pinned by popexcheck's crossing
  laws; the chrome PADS button versus the in-flow PAD·STICK chip (chrome,
  not the game's verbs).
