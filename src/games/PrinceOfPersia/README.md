# PRINCE OF PERSIA

Jordan Mechner's 1989 Brøderbund dungeon escape, rebuilt whole in code — no
assets. One hour of dungeon clock; the deep pass (#316) is taking it to the
original's full height: twelve levels, the real duel, the look.

`https://jalfern.com/retrogames/prince-of-persia`

## Stage 1 of #316 — the rules of 1989

- `sim.js` — the pure deterministic engine, `step(state, input)` at 60 Hz.
  Multi-room dungeons: rooms are 10 tiles wide, the screen **flips** (hard cut)
  at a doorway. **No lives** — death restarts the level while the 60-minute
  clock keeps running; level 3 has a mid-level checkpoint. You start **unarmed**
  (the sword lies in level 1; outside a fight it stays sheathed). The duel is
  timing, not heights: advance/retreat on the arrows, **Strike (X)** and
  **Block (Up)** — a guard's telegraphed lunge is parried by blocking in time,
  and a parry stuns him long enough to counter. Falls are measured in floors
  (any fall — stepping off a ledge counts, measured from where you left the
  ground): one lands safe, two costs blood, three kills. A ledge is caught only by
  **holding Shift** while falling — no auto-grab; Up climbs, Down releases.
  Machinery: raise buttons lift gates that then close slowly (race them), drop
  buttons slam them, chomper jaws snap on a schedule, loose floors fall and
  stay as rubble, the exit plate opens the door for good. The flasks are the
  1989 set: small red +1, large red +1 max, blue poison −1, slow-fall,
  upside-down — no strength potion. Sunrise ends the run (`status='lost'`).
- `levels.js` — rooms as ASCII into one wide grid (legend in the file header;
  gate columns extend to ceiling-height portcullises, room-edge doorways are
  cleared automatically, ground floor is continuous).
- `planner.js` — the autopilot / attract brain: waits for chomper jaws, steps
  on the raise button and races the closing gate, blocks the lunge and strikes
  the recoil. `popcheck` runs this exact code.
- `art.js` — every pixel in code: mortar-grained blue-grey stone; floors read
  as ledges (lit top, front face coursed in the wall's own mortar language at
  lower contrast, #13449); rooms without torches sit in shadow;
  torches pool trembling light. Portcullis bars lift into the ceiling, chomper
  teeth rise from the floor as a blade drops, loose tiles tremble, crack and
  pile into rubble. HUD: health as little flasks bottom-left, the duel guard's
  flasks bottom-right, room counter + hour on top.

## Stage 2 of #316 — the look and the animation

- **Pose table** (`art.js` `POSES`): the prince runs on an 8-frame cycle of
  two-segment legs (thigh + shin + knee), plus separate start / skid / turn /
  jump-crouch / land / hang-sway / climb (4 frames over ~1 s) / careful-step /
  crouch / drink / draw / sheathe / block / attack poses. The sim carries
  visual-only timers (`drinkT`, `drawT`, `sheatheT`, `startT`, `skidT`,
  `turnT`, `landT`) that never feed the physics — the 75 Stage-1 rule checks
  still pass, plus 24 Stage-2 clauses.
- **Deaths with weight**, one per cause (`DEATH_ANIMS`): impaled bodies stay
  up on the spikes (and drip), a chomper slices the figure into two parting
  halves, a long fall crumples to a heap, the sword cuts you down onto your
  knees; poison curls.
- **Guards rank at a glance**: turban colour by skill (green → red), a wider
  fat-guard frame (`PALETTES.fat.wide`), a bone-and-rib skeleton, Jaffar in
  purple robes with a tall hat; `GUARD_STYLE` in the sim varies footwork,
  wind-up telegraph and cooldown by skill too.
- **Themes**: `levels.js` carries a per-level `theme`; `THE CHECKPOINT` is
  `palace` — pale walls with pillars, moonlit arched windows and tapestries
  (`palaceWall`). Rooms without torches stay visibly darker; torch flames shed
  sparks and tint the stone warm.
- `index.jsx` — attract first, fixed-timestep loop, `'?'` pause,
  `VirtualControls` pad + ⚔ (KeyX) for phones, DEV-only DebugKit (F1) with
  cheats including **prognosis** (re-runs the autopilot solver on the live
  mutated state), synth sfx off sim events.

## Controls

Arrows move · SPACE jump (hold = farther) · SHIFT or ✋ hold while falling = grab
(run modifier on the ground; ✋ is the pad's third button, #2324) · UP block /
climb · DOWN crouch / release hang · X or Z strike · ? pause · R restart after
the hour is lost.

## Verify

```bash
npm run lint:pop     # scoped lint gate
npm run popcheck     # 426 checks: the Stage-1 rules of 1989, the look, the
                     # twelve levels and their signatures, the sound spine,
                     # the gate/banner/escort machinery, the light model
                     # (Stages 6-11 and the #326 audio pass), the
                     # first-time-player pass (#421), the phone-✋ wiring
                     # (#2324), the #2330 polish, the #2461 living night
                     # sky, the #6664 torch-lit wall, and the #13464 duel
                     # floor band (a ledge strike whiffs; a jump over the
                     # lunge dodges).
                     # Champion run pinned: autopilot clears all twelve levels at
                     # 0 deaths, the mirror / mouse-held gate / poisoned phantom
                     # shadow / invisible bridge / sheathed merge all fire in that
                     # run, and the event->SFX contract closes both ways.
npm run popplay      # advisory headless drive (needs npm run dev): real keys
                     # start/run/jump, find the sword, die on the traps, the
                     # level restarts under a running clock, R restarts, the
                     # attract screen is silent, the hour rides a music bed
                     # (analyser over the silence), and all twelve levels carry
                     # the right bed — plus the phone page (#2324): tap starts,
                     # ✋ exists beside the actzone and its held Shift caps the
                     # prince to a walk, release hands the run back — zero page
                     # errors
```

Mutant proof at ship time: dropping `parry` from the SFX table turned
`popcheck` red in two clauses (missing voice + orphan) and was restored.
`popplay` 17/17 with audio checks.

## Stage 3 of #316 — all twelve levels (this merge)

- **Twelve named levels**, 4–5 rooms each on an 11-row grid: the ground floor
  is row `GROUND=8` and two pit rows live below it (row 10 auto-solid unless
  authored). `_` opens a shaft through the ground row; row 10 fills solid
  except authored cells.
- **The magic mirror** (`m`/`M`, L4): stepping to the glass teleports you to
  its far side, once per level entry — the barred corridor has other ways.
- **The shadow** (L5+): a black silhouette gathers behind the starting wall
  and re-enacts your inputs `CFG.shadowDelay` ticks late. It never jumps, so
  shafts are its death; it drinks phantom flasks (L5's poison kills it, not
  you — `shadowDrink`/`shadowDown` events); it freezes while your sword is
  drawn; and its touch kills — except in the lair.
- **The princess's mouse** (L8, `h`): scurries to a raise button and holds it
  so the gate stays open for you (`mouseHold` gates the button's room).
- **The feather** (L7): with `lev > 0` a killing drop (≥2.5 floors) costs a
  point of blood instead of the run.
- **The invisible bridge** (L12, `i`): planks that are solid underfoot from
  above but paint nothing until the first step finds them (`bridgeSeen`).
- **The merge** (L12): at the exit threshold the shadow peels off its replay
  and catches up; a touch with the sword sheathed folds it back into you
  (`merge` event, `g.merged`) and the story ends without killing yourself.
- **Interludes**: twelve crossing cards between levels (`INTERLUDES` in
  `index.jsx`); the frame is 10/11 to seat the pit rows.
- Shadow spawn gap is 18 tiles ≈ `shadowDelay × prince speed` — replay-lag
  self-similarity keeps the gap honest: stalls shorter than the delay (a gate
  hold) do NOT let it catch you; longer ones DO, which is the whole threat.

## Stage 4 of #316 — sound & feel (this merge)

The 1989 original is *silence-first*: a dungeon you hear before you see, a
sound on every action, no music on the title. That is what this stage builds.

- **`music.js` — the sound spine (pure).** `trackFor(state)` decides which bed
  the moment deserves: `pop` (dungeon), `popThrone` (palace levels),
  `popJaffar` (while the vizier stands in your room), `null` on the attract
  screen and when you die — the original drops to silence the moment you fall.
  `SFX` is one recipe per event the sim can emit, as tiny synth steps
  (`['tone'|'sweep'|'noise', ...]`); popcheck pins the table against `sim.js`
  **both ways**, so a future event that ships without a voice fails the gate.
- **Three original beds** (`AudioController`), composed for this build in the
  Hijaz / "Persian" mode (D Eb F# G A Bb C#): the drip-stone dungeon, the
  grander throne room an octave up, and Jaffar's fast chromatic-second
  ostinato. Each carries a darbuka lane (1 = dum, 2 = tek) — the synth engine
  grew a `perc` step to play it.
- **The gait is in the sim**: `foot` events off a stride accumulator (one
  footfall per ~42 px of travel), flagged `run`/`soft`, so running hammers,
  careful steps whisper, and standing still is silent. `land` thuds the
  landing; `chain` rattles while a portcullis is actually moving (brighter
  rising, grittier falling, a click on the first tick of travel).
- **Torch ambience** in the shell: a thin crackle every few ticks, denser in
  rooms that carry flame, off on menus and death screens. Deterministic tick
  arithmetic — no `Math.random` anywhere in the spine (pinned).
- **Stings**: the big death descending line and the victory fanfare on the
  last door; the sheathe/parry ring, potion glugs (all five flasks flavoured
  apart), the mirror's glass sweep and the merge's rising fold all come off
  the event table.

## Stage 5 of #316 — the gate, the banner, the stone, and escorts (this merge)

Jon played it and named four things. This stage ships all four.

- **Gates drawn from the truth.** The old `drawGate` hung its bars to
  `lowRow*T + (lowRow+1)*T*(1-open)`, which overshot the floor and left a
  *looks-shut-but-you-walk-through* gate. A gate is now drawn from the same
  number `blocks()` consults: `art.gateBottom(lowRow, open)` hangs the bars to
  the floor while `open < CFG.gateOpen` (the column is solid to your feet) and
  lifts them clear above `CFG.PH` headroom the instant it is passable;
  `gateDrawOpen(open) === open >= CFG.gateOpen` — the drawn state *is* the
  collision state. popcheck pins geometry both ways (reverting the formula turns
  the gate clause red).
- **Attract banner that never covers the demo.** One message at a time on a
  slim band *under* the HUD, framed in gold; the autopilot plays in the clear
  below it. `AUTOPILOT DEMONSTRATION` moved up off the footer watermark.
- **A real art pass.** Cut-stone masonry with mortar coursing, per-brick tone
  jitter, mineral grain, lit/shadow bevels and hairline cracks; a palace of
  ashlar courses with gilding, fluted pillars and lit arched windows; the
  prince and guards pick up a facing rim-light, a shaded back, an eye and a soft
  ground contact shadow. Everything stays deterministic (`sin`-hash noise).
- **Guards escort you between rooms.** Leave a live ground guard behind and it
  takes up the chase through the doorway after you (`follow`), walking toward
  you on its own floor. It stops at a wall or the lip of a shaft (it never
  walks into the void), and re-homes to patrol if it loses the trail. The
  champion autopilot still clears all twelve levels at zero deaths with the
  escorts running.

## Stage 6 of #316 — the second art pass: light, direction, colour (this merge)

Jon asked to keep iterating the graphics until he says stop. This pass turns the
flat, evenly-lit dungeon into one that is *lit* — by named sources, from one
direction, in colour rather than just brightness.

- **A real light model (`art.js`, pure & exported so `popcheck` can pin it).**
  `lightAt(x, y, torchPx)` returns the brightness at any pixel as a cool
  `LIGHT_AMBIENT` floor plus the sum of every torch's `torchGlow(dist)` — a
  smoothstep that is 1 at the flame and 0 at `TORCH_RADIUS`. `darkAlpha` is its
  inverse (the veil laid over the scene). Nothing about the room is one flat
  value: light **pools** around sconces and sinks into shadow at the edges and
  corners. Two torches read brighter between them than either alone.
- **Per-torch pools, not a room-wide wash.** The old flat
  `rgba(0,0,8,0.32)` fill over torchless rooms is gone. Darkness is now a
  centre-weighted radial vignette (deeper for a torchless room), and the warm
  light comes from `lightPool` blooming additively (`globalCompositeOperation =
  'lighter'`) under each sconce — a hot core plus a wide halo that breathes with
  the flame. `popcheck` asserts the flat literal is absent and that the pools are
  radial + additive.
- **One directional key.** `LIGHT_DIR` (upper-left) and `facet(nx, ny)` = dot
  of a surface's normal with the key. Every brick face now carries a lit/dark
  gradient toward that direction; the palace wall gets a matching key wash; pillar
  bodies are shaded as cylinders (gold-lit on the key side, cool in the far
  shade). The whole scene — dungeon and palace alike — agrees where light comes
  from.
- **Deeper colour.** An equal-luminance `tone()` nudge was replaced with a
  per-channel `mix()`: brick mortar moved to a cool violet-blue and each face
  tints warm on its lit corner / cool in its shadow, with a lit top course on the
  masonry. The palette now has hue, not just value.
- **Figures take the light.** Each prince/guard/princess asks `atLight(x, y)` for
  the room light at its feet and gets a `warm` amount plus a `litSide`: the rim
  light runs down whichever side the nearest torch is on, warms near a sconce and
  cools in the dark, and a warm wash crosses the torso under strong flame.
- **Determinism holds** — all of it is `sin`-hash and pure arithmetic; no
  `Math.random`. Stage-6 added 15 `popcheck` clauses (falloff, the directional
  sign, per-torch combination, veil inverse, the wash-gone, chromatic mix,
  figure warm/litSide). Mutant proof at ship time: strip `torchGlow`'s smoothstep
  to a hard cut-off and three clauses go red.

## Stage 7 — the escort feel (door cues, bodies, the pincer)

- **The chase announces itself.** Leaving a room with a live ground guard behind
  emits an `escort` event (a leather-and-mail rustle), and as its feet cross the
  threshold into your room a `doorCross` event rumbles (stone-slide recipe). No
  silent arrivals — the S4 contract pins both voices.
- **The arch fills behind you.** `escortSilhouettes(g)` (pure, exported from
  `art.js`) reports any follower within `DOOR_ZONE = 3` columns of the boundary
  you came through; the scene paints it as a clipped dark figure in the
  door-frame — you see it coming a beat before it enters the room.
- **Bodies hold the corridor.** `bodyBlock` stops the prince at `CFG.bodyGap =
  40` px (blade distance) from a standing guard; a clean running leap still
  clears the head. The pin refuses to land on spikes, chomper cells, or walls —
  a guard can corner you, never shove you onto teeth or into stone.
- **The jaws take both sides.** A live guard standing on a chomper cell when the
  jaws close dies in them (`guardDown`), escort included — traps are the great
  equaliser, as in the original.
- **Duel etiquette.** One blade at a time: the closest engaged guard is the
  elected duelist and only it may wind up, and a second lunge never *starts*
  while another is in flight. Escorts stalk, wait, and cut the corridor — they
  don't spear you from two sides in the same breath.
- **The blade stays in the band.** A strike or a lunge only lands when both
  feet are inside the duel's floor band (`|dy| < FH` — the same term `dueling`
  already requires to elect a duel). The UPSIDE-DOWN level's ledge is the
  proof: a strike from the platform whiffs on the guard walking beneath it
  instead of reaching through stone, and an early jump over a lunge is a clean
  dodge (#13464). Same-floor duels are unchanged.
- **The escort dashes.** Beyond duel range a follower closes at `min(run,
  speed + escortDash)` — it genuinely runs a shuffling prince down instead of
  strolling behind him.
- **Hardened pilot.** The autopilot now refuses to cross or duel-chase across
  jaws unless the jaws will stay up long enough to clear the cell (pixel math,
  skid-aware), and never commits at a short window. Stage-7 added 17
  `popcheck` clauses; the champion (autopilot, no deaths, all twelve levels +
  slack) re-proved with the sim touched. Mutant proof at ship time: relax the
  etiquette gate and two clauses go red.

## Stage 8 — the third art pass: colour temperature, floor bounce, phone light

Jon said keep pushing the graphics. This pass stays on the Stage-6 light spine and
takes it from *how bright* to *what colour the light is*, and fixes two things QA
flagged about small screens.

- **Colour temperature (`art.js`, pure & exported).** Stage 6 measured brightness;
  Stage 8 separates brightness from warmth. `torchSum(x,y,key)` is the flame's
  own contribution, and `tempAt(x,y,key,amb)` = its share of the light — 0 in a
  cold ambient corner, ~1 in a pool. A figure asks `atLight` for `temp` and paints
  its rim amber under a sconce and cool blue-violet where only ambient reaches, so
  warm-fire and cool-dark split by *hue*, not just value. Two distant sconces read
  cooler between them than standing in one flame.
- **Floor bounce (`bounceAt`).** A warm uplight on the flagstones under each torch,
  a 1-D pull on horizontal distance that ignores height — the flame grounds itself
  on the floor instead of floating above a flat dark band. Painted additively.
- **Phone readability (QA relay).** `ambientFor(lite)` lifts the ambient floor from
  `LIGHT_AMBIENT=0.18` to `LIGHT_AMBIENT_LITE=0.27` under `?lite=1` (the 640×426 CI
  / small-screen mode; `index.jsx` reads `?lite`). Torchless rooms stay readable on
  a dim phone, while desktop keeps the deep mood. A lifted ambient also cools the
  temperature (brighter-but-cooler), which is the honest tradeoff, pinned both ways.
- **Bloom vs HUD band (QA relay).** Light pools are now clipped to the playfield
  below `HUD_LINE=22`, and the HUD rides a gradient scrim instead of a flat slab —
  additive bloom no longer washes the clock/room text the demo plays under.
- **Determinism holds** — `tempAt`, `bounceAt`, `torchSum`, `poolVisibleAt` are all
  `sin`-hash-free pure arithmetic; popcheck re-asserts no `Math.random` in `art.js`.
  Stage-8 added 16 `popcheck` clauses (lite floor, ambient-aware `lightAt`, the
  temperature sign + monotonic cool-falloff + ambient dilution, `torchSum` additivity,
  bounce height-invariance + monotonic decay, pool clip + scrim, figures carry `temp`,
  the `?lite` route). Mutant proof at ship time: `ambientFor` forced to ignore lite
   turns the readability clause red; restored → green.

## Stage 9 — the fourth art pass: two light sources, moonlit palace (this merge)

Stage 8 split warm-fire from cool-dark by hue. Stage 9 makes the *source* of the
cool light explicit, so fire and moon become the level language (answers STATE
Q1/Q2: widen the split rather than dim the pool). `sim.js` untouched — the 1989
rules and the champion run are unchanged. All new helpers are pure + exported so
`popcheck` pins them.

- **Moonlight as a cool key (`coolGlow`, `coolAt`, `moonSources`).** Arched palace
  windows are cool light sources: they *brighten* a room (`lightAt`) without ever
  *heating* it (`tempAt` drops to 0 in pure moonlight). `lightAt`/`tempAt` gained an
  optional `moonPx` channel (default `[]`, so every S8 value is bit-identical).
  `moonSources(deco, base)` reads window columns out of a palace band; the scene
  builds cool keys **only** when `lvl.theme === 'palace'`, so the dungeon stays
  firelit. `coolPool` paints each window's cold bloom additively, clipped below the
  HUD by the same rule as the warm pools.
- **Floor bounce is a per-flagstone band (`bandAt`).** The single glow blob is gone:
  the warm uplight is quantised to the flagstone the point stands on, so the lit
  floor steps down tile by tile and reads as stone catching light.
- **Rim hue widened (`rimColor`).** Cool end pushed to violet (b>r>g at temp 0),
  warm end to amber-white (r>g>b at temp 1), monotonic in `temp`. Rim-only, so the
  prince's white tunic never muddies.
- **Props catch the light (`propShade`, `propLight`).** Flasks, the sword pickup and
  the mirror now take the room light (`atLight`) — a cool veil sinks an unlit prop,
  a warm rim grounds a lit one. Light is consistent across the scene, not just figures.

Stage-9 added 26 `popcheck` clauses (279 total): moon reach/strength, `coolGlow`
monotonicity, `coolAt` additivity, `moonSources` window extraction + empty-guard +
room offset, moon-lights-without-heating, cool-dilutes-warmth, the default moon
channel leaves S8 unchanged, `rimColor` violet/amber/monotonic, `bandAt` quantise +
step + reach-death + height-invariance, `propShade` monotonic and bounded, plus the
drawScene wiring (palace-only keys, clipped cool pools, per-tile band, lit props,
`rimColor(temp)` rim, moon-fed `atLight`) and no `Math.random`. Mutant proof at ship
time: dropping `MOON_STRENGTH*coolAt` from the `tempAt` denominator turns the
cool-dilutes-warmth clause red (278/279); restored → 279/279. On-canvas the frame
carries warm fire *and* cool dark/moon pixels; `popplay` 17/17 through the palace
levels with zero page errors.

## Stage 10 — the fifth art pass: sources that interact (this merge)

Stage 9 lit the palace from two kinds of source. Stage 10 makes those sources
*interact* like real light (QA #341): a body no longer greys out between fire and
moon, the windows become a sky, the moon casts onto the floor, steps catch a lit
lip, and violet stops tinting bone. `sim.js` untouched — rules + champion run unchanged.
All new helpers are pure + exported.

- **Warm-dominant overlap (`MOON_DILUTE`).** Cool light still dilutes warmth (the
  S9 proof stands) but *softly* — `tempAt`'s cool term is scaled by `MOON_DILUTE=0.55`
  in the denominator, so a body deep in a torch pool beside a window stays amber on the
  flame side instead of pulling to neutral grey. Default-empty moon keeps every S8/S9
  value identical; the drop at a flame-and-window overlap is <0.2 world-temp.
- **A per-window sky (`moonTint`, seeded).** `moonSources` now carries a third
  channel: a deterministic seed from the window's absolute column (`hash`). `coolPool`
  paints each window with its own cool hue + intensity from `moonTint(seed)` — indigo→
  pale-blue, intensity 0.78–1.0, always blue-dominant (never warm). A row of windows
  reads as a sky, not a stencil. Fully deterministic: same seed → same tint, no `Math.random`.
- **The moon casts (`coolBandAt`).** Under each window the shaft lays a faint cool
  vertical gradient down to the floor and a cool floor band quantised to the flagstone
  (mirroring the warm `bandAt`), so the shaft reads as light *cast* from the pane.
- **Stepped stone (lit front-lip).** Each lit flagstone now gets a brighter 2px top
  lip (warm and cool) so the band reads as a stepped step, not a flat glow.
- **Bone stays bone (`rimAlpha`).** The figure rim alpha is damped to 32% on pale
  palettes (`opts.bone` skeleton + `opts.pale` prince tunic) so the temp-0 violet rim
  never purples bone or the white tunic. Non-pale is byte-for-byte the Stage 8 value.

Stage-10 added 23 `popcheck` clauses (302 total): `MOON_DILUTE` bounds + warm-dominance
(delta<0.2, temp>0.62 at flame+window) + never-reversed + default-moon-unchanged;
`moonTint` determinism/wrap, cool-dominance, hue+intensity span, soft-key bound;
seeded `moonSources` (pane geometry intact, two rooms seed differently); `coolBandAt`
quantise/step/reach-death/height-invariant/empty; `rimAlpha` pale-damp + non-pale parity
+ monotonicity; and the drawScene wiring (seeded `coolPool`, cast shaft + cool band, lit
lips, `pale` rim damp, palace-only) plus no `Math.random`. Mutant proof at ship time:
killing the pale damp in `rimAlpha` turns the "pale takes a damped rim" clause red
(301/302); restored → 302/302.

## Stage 11 — the palace breathes (this merge)

Stage 10 gave every window its own frozen sky. Stage 11 sets that sky in slow
motion, lets the moon shaft carry dust, and finishes the light model the last
three stages built — all seven QA #343 items. `sim.js` untouched — rules +
champion run unchanged. All new helpers pure + exported + deterministic.

- **Temporal sky (#343-4).** Each pane now breathes: hash-pinned `starField`
  stars twinkle on their own phase (`skyTwinkle`, never fully black) and a faint
  cloud crosses the glass (`cloudCross`, sin-shaped density that passes and then
  clears). Deterministic in `tick` + the window's own seed — the palace is alive,
  not a still frame. Same seed → same stars; no `Math.random`.
- **Drifting shaft motes (#343-5).** `shaftMotes` seeds slow cool dust down the
  moon shaft, fading toward the floor, painted additively inside the palace-only
  guard — the hall shimmers rather than sitting perfectly still.
- **Arch-aware prop veil (#343-1).** `archPath` traces a rounded-top silhouette;
  `propLight` clips its veil to it when the prop carries an `arch`, and the mirror
  hands it one (`arch: {w:9,h:72}`). The light veil now follows the arched glass
  instead of boxing onto the gold frame. Rectangular props keep their flat box.
- **Two-source props (#343-6).** `atLight` gained a `cool`/`coolSide` channel; a
  prop near both fire and window now takes a warm rim on the flame side AND a cool
  rim on the window side — props match the two-source bodies the last stages gave
  figures. Single-source props are unchanged.
- **Temp-gated tunic (#343-7).** `rimAlpha(pale, warm, temp)` releases the pale
  damp as colour temperature rises (`0.32 → up to 0.87`), so the prince's white
  tunic still catches amber under a torch instead of staying purple-proof grey —
  while the pale rim never out-amps the clothed rim. `temp` is optional and
  defaults to 0, so every S10 pale value is byte-for-byte (bone stays bone).
- **Derived window key (#343-2).** `paneKeyY(d)` derives the pane key height from
  the deco's `windowRow` (added to every deco) instead of baking y=60; the wall
  paint (`paneShift`) and the cool key (`moonSources`) share it, so a level that
  raises/drops a window keeps its shaft lit and the two never disagree. Canonical
  levels use row 0 → pixels are identical to Stage 10.
- **Chase-sound duck (#343-2, carried from #341-8).** `duckFor(cue)` ducks the
  music bus to `DUCK_LEVEL=0.5` for `escort`/`doorCross` cues; `popcheck` proves
  the faint escort rustle is buried by the raw bed (`BED_VOICE·MUSIC_BUS`) but
  peaks over the ducked bed — and `AudioController.duckMusic` applies it for real
  via `index.jsx` so the shipped mix actually ducks. `MUSIC_BUS` is exported once
  (the live bus), not mirrored.

Stage-11 added 31 `popcheck` clauses (333 total): `paneKeyY`/`paneShift`
parity + derivation; `cloudCross` determinism/wrap/pass-and-clear; `starField`
seeded/inside-pane/varying + `skyTwinkle` shimmer; `shaftMotes` determinism/count/
bounds/fall + palace-only paint; `archPath` geometry + `propLight` arch clip +
mirror arch + two-source rim literals; `atLight` cool channel; `rimAlpha` temp gate
(parity, tunic-amber, never out-amps, figure wiring); the duck contract
(duckFor semantics, DUCK bounds, PROVEN peak-over-ducked-bed, buried-by-raw-bed
earns-keep, applied-for-real wiring, purity); plus no `Math.random` in art/music.
Mutant proof at ship time: pin the temp gate to a constant `0.32` turns
"a tunic under a torch catches amber" red (332/333); restored → 333/333.
`popplay` 17/17, zero page errors (reaches the palace levels).

## QA #326 — the audio polish pass (duel duck, stone flip, gait, dread, riser, stings)

- **Duel duck.** `duckFor` gained a second tier: `parry`/`hit`/`hitPlayer`/
  `guardWind` duck the bed to `DUEL_DUCK=0.63` (~4 dB) — shallower than the
  chase duck on purpose; duels fire many cues in a row and a deeper pump would
  hiccup the ostinato.
- **Stone room flip.** `room` is now a three-layer cue (grinding slab sweep +
  dust rumble + a low sine tail that reads as the reverb change between rooms)
  and dips the bed via `ROOM_DUCK=0.55`. The bare 150 Hz tick is gone.
- **Gait variety.** The sim tracks `p.stepParity` (toggles per footfall,
  emitted as `foot.foot`) and the `foot` recipe alternates L/R pitch at every
  gait; `grab` became a grip scrape (grit noise + downward drag).
- **Chomper dread.** New sim event `chompWarn`: exactly `CFG.chompWarnLead=20`
  ticks before the jaws reach down, deterministic per cycle, emitted only for
  jaws in the on-screen room. Rising sawtooth whir in the SFX table.
- **Clock riser.** `stepFor(clock, base)` tightens the bed's step (×0.85 under
  five minutes, ×0.72 in the last minute); `index.jsx` feeds it to
  `AudioController.setMusicStep` every frame while a bed plays.
- **Per-cause death stings.** `die` branches on `e.why` — fall is a low thud,
  spikes a high bite, chomper a snap, sword a slash, poison a gurgle, shadow a
  sigh; unknown causes keep the classic descent. Mirrors the per-cause poses.

Stage-QA added 17 `popcheck` clauses (350 total): duel-duck semantics + peak
over ducked bed + ordinary cues never ducking; room two-layer + dip; L/R
footprint difference at walk/run/careful + alternating parity across a real
sim walk; grab scrape shape; whir pinned at exactly 20 ticks before down,
jaws down when the whir tails, one whir per jaw per cycle, silence for
off-screen jaws; six distinct death stings + fall-low/spikes-high + never
silent; riser monotonicity + shell wiring. Mutant proofs at ship time:
lead 15 → 3 red (pin), duel branch removed → 1 red, riser pinned flat → 1
red, parity ternaries removed → 2 red; restored → 350/350.
`lint:pop` clean, `popplay` 17/17 zero page errors on the live bed.

- **Living night sky (#2461, `cloudPhase`, `cloudBank`, `moonPane`, `moonShade`).**
  The pane is weather now, not wallpaper. `cloudBank` crosses three seeded layers
  per glass column at 0.55–1.5× `SKY_DRIFT`, each with its own altitude, size and
  peak density; the first layer is pinned to the moon's row so every pane's
  signature event is a cloud passing THE MOON, not past it. `moonPane` sets the
  disc wandering (`MOON_DRIFT`, half-sweep ≈ 1400 ticks, ±1.6 px, clamped inside
  the glass — #2330's "same window, same night" survives as "same window, same
  night, moving"). `moonShade(tick, seed)` = how much light survives: whichever
  layer actually overlaps the disc (horizontal AND vertical) dims the pane's cool
  key to `1 − d·CLOUD_DIM`, and that shade rides `moonSources`' 4th channel into
  `lightAt`/`coolAt` (so `tempAt` and every figure's lighting inherit it), the
  cold pool, the cast shaft, the dust motes and the flagstone band — the hall
  darkens and re-brightens under the moving sky. The default path (`tick` omitted)
  pins shade 1, so every pre-#2461 byte and proof is untouched. `popcheck` §25
  (11 clauses): cloudCross/cloudPhase value-identity, bank bounds and swell, disc
  bounds + rooftop law restated for the wander, shade range, all 48 column seeds
  dim ≤0.8 AND clear within 6000 ticks, key attenuation measured at the pane
  centre (lightAt 0.70 → ≤0.5), renderer wiring regexes, dungeon stays ambient.
  Mutant proofs: coolAt shade multiply removed → 1 red; `MOON_DRIFT = 0` → 2 red;
  `moonShade → 1` → 2 red; restored → 398/398. `popplay` drives THE CHECKPOINT
  via `__popTest.goto(2)` and reads `__popTest.sky()` — forecast, live shade and
  a luminance diff across 2.5 s of real glass.

## Honest gaps (the deep pass continues — see #316)

- ~~**The stairs were brick steps you had to hop.** The original's prince walks
  his stairs: a held direction carries him tread by tread, up and down, no jump
  — the exit flight is part of the dash-to-the-door tension, not a platforming
  puzzle. Here every flight was a stack of solid bricks, so the climb to the
  exit door was three hops, and the legend's own promise ("walk up the stairs
  into it") was a lie the sim kept.~~ **CLOSED by #13505**: `t` treads that a
  held direction walks — one tread per 10 ticks, headroom-checked,
  jump-cancellable, and walking left off a landing is the safe descent;
  EXIT_ROOM's flights (shared by all twelve levels) are treads now, plain brick
  still walls you off, and popcheck §26 pins the climb, the descent and the
  no-auto-step-on-walls negative. The shadow's spawn moved 18 → 10 tiles so
  L5's designed poison death no longer races level length.
- ~~**On the phone the game teaches keys that do not exist.** The opening strip
  reads "← → MOVE · SPACE JUMP · X STRIKE · SHIFT GRAB", and the hang and duel
  strips name ↑ ↓ ← → X and SHIFT — but on glass those verbs live on the stick
  and the ✋ ⚔ faces, so a first-time phone player is told to press keys their
  device does not have.~~ **CLOSED by #11710**: on a touch device the same three
  strips speak the pad — STICK MOVE · JUMP · ⚔ STRIKE · ✋ GRAB, STICK SHIMMY,
  ⚔ STRIKE · ↑ BLOCK · ✋ GRAB — while desktop keeps the key names; popcheck F4
  pins both languages.
- ~~**The phone's jump button is labelled FIRE.** The A face dispatches the
  jump, but the shell defaults its label to FIRE with a flame icon — the verb
  law wants the registry's word on the face, and other platformers already
  carry `aLabel: 'JUMP'`; this game's pad entry never declared it, so the one
  button you press most on glass reads as a trigger nobody has.~~ **CLOSED by
  #11710**: the pad entry declares `aLabel: 'JUMP'`, so the A face reads JUMP
  on glass.
- ~~Touch: the pad has no Shift, so hang-grab on a phone leans on climbing
  with the d-pad; desktop-first, as the original was.~~ **CLOSED by #2324**:
  `VirtualControls` grew a prop-gated `thirdAction` — a third HELD button with
  its own pointer (keydown on touch, keyup on release/hide). PRINCE OF PERSIA
  passes ✋ = `ShiftLeft`, so the whole ledge grammar — catch while falling,
  climb, release, shimmy, hang-jump — is phone-reachable. `popplay` proves the
  chain live (thumb-right runs; ✋ held caps to a walk; ✋ lifted hands the run
  back) and `popcheck` §23 pins the wiring.
- ~~The sky is alive but minimal: one cloud band and a handful of pinned stars per
  pane. A richer sky (multiple clouds, a horizon, a passing moon disc) is polish,
  not a gap against the 1989 look — the original's windows were a flat blue.~~
  **CLOSED by #2330-4 (horizon + disc) and #2461 (banks + motion + overcast)**:
  each pane now runs a three-layer seeded cloud bank crossing at its own height
  and speed, the moon disc wanders its pane on a seeded arc, and the moonlight is
  a function of that sky — when the bank covers the moon the pane dims AND so do
  the cold pool, cast shaft, dust motes and floor band out in the hall
  (`moonShade`, the 4th channel of `moonSources`). `popcheck` §25 pins the whole
  law (48/48 panes dim ≤0.8 and clear within 6000 ticks); `popplay` proves the
  glass lives on the real canvas.
- ~~The duck is proven by a pure peak model (cue vol vs bus·voice); `popplay` does
  not yet assert the duck on the live analyser. The `duckMusic` path is wired and
  exercised (chase cues fire it), but a measured duck-over-bed popplay check is a
  follow-up if Jon wants the browser-side proof too.~~ **CLOSED by #2670**: the
  held duel layback (`duelHold` in `music.js`) keeps the bus at `DUEL_DUCK` across
  the whole exchange, so `popplay` MEASURES the duck-over-bed drop on the live
  analyser — bed peak falls while the exchange lays back and returns after it
  (popplay 31/31, `popcheck` §12 re-pinned at 404/404). The strike itself was
  left out of #2670's commit (message claimed the gap closed; the diff carried
  code only) — struck here for the board's sake (#2676), no behaviour change.
- ~~**L2's opening paid you to die.** The large-red flask sat on the spawn tile,
  so every level load auto-drank it, and a green guard patrolling 1.5 tiles away
  aggroed at spawn — the prince died at the doorway, respawned on the flask, and
  died again, while `bonusMax` never reset on death, so max HP farmed +1 per
  death (a play run watched it climb 3→4→5→6 at the spawn point). Death was meant
  to be the cost — "death restarts the level while the 60-minute clock keeps
  running" — but here it paid.~~ **CLOSED by #11802**: the flask moved past the
  guard's patrol to a deliberate pickup, and the dying branch now restores the
  level's max-HP baseline (`bonusLevelBase`, recorded at load), so a level's gift
  is undone by dying and carried forward by clearing; `popcheck` 415/415,
  `popplay` 31/31 and a sim check pin both no-farm and carry-forward.
- ~~**The sword auto-picked at spawn.** L1's sword tile was the start tile
  (`start: { room: 0, c: 1 }` over `'#w########'`) and the pickup is
  proximity-only, so the `sword` event fired at **tick 1** with zero input:
  the prince stood up already armed and the original's first beat — start
  unarmed, walk to the sword, draw it — never happened in play, against this
  README's own "you start unarmed" rule.~~ **CLOSED by #13457**: the sword
  lies three tiles east of the spawn as a deliberate pickup; two boot clauses
  pin it both ways — idle at spawn leaves you unarmed, walking to the tile
  draws the sword (`popcheck`).

