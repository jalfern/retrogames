# EMBERWOOD — an original HD-2D action-adventure (#738)

Jon's brief: a fancier Zelda-like that is *ours* — the genre and its mechanics,
never Nintendo's names, art or music. Hero **Ash**, the vale of **Emberwood**,
currency **embers**, bosses the **Bramble Maw** and the **Cinder Wyrm**.
Bar: **MODERN** (docs/ART.md): pixel art inside a lit 3D diorama.

## Look page (#7548 Rule 1)

- **What the player should remember seeing:** a pixel-art vale floating as a lit
  island in a 3D diorama — dusk amber on green, dark margin silhouettes ringing
  every screen like a tabletop model on a workbench.
- **Technique:** pixel sprites (8–30px runtime canvases, NearestFilter) on
  three.js geometry: tilted ortho camera, real shadow maps, torch/lantern point
  lights, bloom + tilt-shift post chain. HD-2D, never flat pixels alone.
- **Palette and light:** dusk-amber sun over vale green; dungeon screens flip to
  torch-orange in near-dark; the ASHFELL snowline is cold blue-white with its own
  bed. Each screen's margin skirt takes the screen's own tone AND silhouettes —
  forest above ground, crags below it, sparse dead wood on the snowline (#7985).
- **The one thing that gets real care:** the water — per-tile crest drift, a
  gliding sun sheen, shore foam and glints (#7844) — and the Wyrm's 60-point
  spined tail (#888).
- **What it must not look like:** not MYST's flat painted plates (no depth cues,
  no shadows), not GRIND CITY's skate-neon saturation; this is dusk-lit miniature
  woodland with real light.
- **Ours:** Ash, the vale, the Maw and the Wyrm are our own; the Zelda-like genre
  is the feel bar, never a model sheet.

## Layout

- `world.js` — all maps. 16x11 screens of 16px tiles (256x176 units).
  A 2x2 overworld + town, two 4–5-room dungeons. Entities (chests, doors,
  switches, plates, push-blocks, cracks, NPCs, warps, exits) are meta per
  screen; tiles carry only the static legend.
- `sim.js` — THE game. Pure, deterministic (`mulberry32(seed)`), no DOM, no
  THREE, no `Math.random`. `createSim(seed)`, `stepSim(sim, input)`,
  `simState(sim)`, `hashState(sim)`. The renderer, the contract, the attract
  autopilot and the Node harness all drive this one module.
- `solver.js` — `tilePath` (BFS, shared with the attract bot) and
  `proveGame(startKit)`: a logical proof over the whole game. It answers
  "can the dungeons be finished with ONLY the items owned at that point?"
  Killing is abstracted to sword-owns-fights; push-blocks and arrow lines are
  verified as geometric reachability.
- `art.js` — every texture painted at runtime into 8–30px canvases (original
  pixel art; dusk-amber vale palette), wrapped as NearestFilter textures.
- `render.js` — three.js HD-2D stage: tilted orthographic camera, sun +
  hemisphere light with real shadow maps, torch point lights + hero lantern in
  the dark, billboarded pixel entities tinted by a JS light probe, animated
  water, and a post chain: bright → blur → bloom, big-radius soft blur mixed
  by tilt-shift focus on the hero, vignette. `?lite=1` skips post + shadows.
  Orientation: the stage is Z-up and the camera looks north-down with
  `up=(0,-1,0)` — north on top, but that mirrors X — so every view-space x
  passes through `FX(x) = SW*TS - x`. East then reads right, matching tile
  data (#772); sprites and the hero draw unmirrored.
- **#888 the Cinder Wyrm's tail is a real body.** 20 dedicated billboard
  plates sample the 60-point spine chain every 3rd point: each orients along
  the spine tangent (screen-space, FX-mirrored), z-shingles head→tip, tapers
  and compresses with the drive speed, alternates two ridge-plate sprites, and
  takes the probe-light tint plus the hit-white / stagger-amber flash. The
  tail never touches the drop pool (before this it rode `dropPool` quads flat
  at fixed z and hid drops). `__emberwoodTest.tailStats()` reports plates,
  yaws, z-order, taper and live drop quads for the gates.
- `index.jsx` — the shell: fixed-timestep loop (GAME-SHELL), attract bot,
  pause, VirtualControls, HUD (hearts/embers/items/shop), audio map
  (every fx event has a synthesized sound), contract + DebugKit + `__emberwoodTest`.

## Rules the sim enforces

- **#781 stage 2 — doors and exits are REAL:** stepping onto an opened dungeon
  door walks you into `d.to` at `d.entry` (before this the doors unlocked onto
  nothing and the game was physically unwinnable — only the logical solver
  reached the Wyrm). Edge exits trigger at border-tile *centers* (`<= 8`),
  because the hero's center stops at ~4 against the wall and the old `< 2`
  bounds were unreachable; post-transition spawns pull inside to avoid ping-pong.
- **Eight species + two bosses.** TUSKROOT (fern hollow, CINDERKEEP IV) stops,
  paws the ground for ~36 frames, then charges in a locked straight line at
  2.7px/f — sidestep the telegraph, slash the flank during the run, punish the
  55-frame rest. CINDER POD bursts into two cinder sparks when it falls (the
  sparks survive the killing swing, they do not split again).
- **Ember Blade (shop, 150 embers):** sword damage 1 -> 2. Deliberately does
  NOT skip boss rules: closed thorns still clank, the scale-cloak still shrugs
  off steel, the Husk still deflects the front. One purchase (re-buy says
  "YE ALREADY CARRY"). HUD shows `EMBER BLADE`; the swipe arc burns orange.
- **Signposts read:** facing an `I` tile (or a sign-posted floor tile) and
  pressing A shows its `signs` message (`signs` was dead data before).
  **#11066 scout round 32:** the facing tile is read FIRST — npc, sign, chest,
  door — and the keeper's 24px close-range hug is the fallback, so the
  town-centre post (6,2) reads from its own seats instead of the shop stealing
  the press from whatever the hero faces.
- **Attract = proof route.** `bot.js` plays the solver's route with real
  inputs: bombs the cracks, unlocks doors with real keys, pushes the block via
  a sokoban-BFS over (hero, block) tiles, arrows the wall-switches, fells the
  Maw in its thorn-window, staggers the Wyrm with an arrow and takes the
  Ember Heart at tick 7160 — identical on every seed. The vale lends the demo
  hero provisions (keys/arrows/bombs/blade) and 4 HP regen; no progress flags
  are cheated.
- Tap A slashes (arc hitbox, knockback, hitstop flash); **hold A >=12 ticks
  draws the bow** (needs arrows), release looses. B bombs (destroys cracks,
  blasts monsters). C drinks. Standing at a shopkeeper and pressing A trades.
- Keys are consumable currency; one mossy door wants the BIG KEY.
- The husk's front armor is **positional**: its gaze — frozen wherever it last
  looked once it plants its feet — guards a 60° cone. Steel, arrows and bombs
  from a hero inside that cone clank; from outside, any of them opens the nape.
  Kill it from behind: step out of the sight line while it stares.
- **#3966 waiting hearts:** a heart drop at full health does **not** vanish.
  `stepPickups` neither magnet-pulls nor collects a heart while
  `hp >= max` — it waits where it fell, pulsing (render.js, the bomb-fuse
  idiom, so "kept for later" reads without a word), and flies in the moment
  the hero is hurt. Before this, `Math.min(h.max, h.hp + 1)` ate a whole heal
  on footwear. No rng consumed, kill schedules untouched; `hashState` mixes
  no drops and golden traces capture none, so the port contract holds —
  `goldentracecheck` re-derives byte-equal. `emberwoodcheck` gates it:
  survives-at-full, no-magnet, heals-on-wound, embers-unaffected,
  hash-neutral-while-whole, determinism double-run.
- The Maw is armored until its thorn-cycle opens; the Wyrm is scale-cloaked —
  an arrow into the open maw staggers it so the sword can reach the core.
- Grass respawns nothing (cuts are permanent) but monsters respawn on re-entry
  and drop-tables are seeded-derterministic, so embers are always farmable.
- Death respawns at the current dungeon's entrance (or town) keeping progress.
- **Hit-stop**: the world freezes for a few frames on a kill (3, bosses 6) and
  on every bomb blast (4) — `sim.hitStop` short-circuits `stepSim` after
  `tick++`, so the hero/enemies/bombs/particles hold while the tick advances.
  Deterministic (seed-preserved); `emberwoodcheck` asserts the freeze, the hero
  pin, its release, seed-equality, and a blast with nothing to kill.
- **#8271 knockback asks `blocked()`**: the hit push obeys the movement law like
  everything that moves — the 5px shove slides along the wall (full → x-only →
  y-only, the hero contact-push idiom) or does not move at all; a cardinal push
  into a rock is a no-op, a diagonal bomb push slides. Before this it was the
  one movement path in the sim that never asked (and bypassed `moveEnemy`'s
  floor clamp): a slash beside a wall pinned the enemy inside the solid tile
  for the 8-tick hit-flash and stranded it there — contact damage reaching
  THROUGH the wall, since the contact check has no line-of-sight. The #1511
  gate still pins the exact 5px push on open floor; `emberwoodcheck` gates the
  wall case (proved red once by reverting the check). Wisps keep phasing —
  `phase: true` is their design. No rng consumed: drop tables, kill schedules
  and the golden traces are untouched.
- **Swipe arc**: a slash sets `sim.arc` to 12 frames — two longer than the
  10-frame blade — in `sim.arcDir`/`sim.arcId`, so the render draws an additive
  crescent (`render.js` `arcMesh`) that sweeps past the hero after the sword has
  left. It freezes with `sim.hitStop` and clears on room entry. The trail is
  exposed on `simState().arc` (`{dir,id,frames,p}` or `null`); `emberwoodcheck`
  asserts it spawns facing-correct, outlives the blade, clears, tracks facing, is
  seed-deterministic, and that a bomb blast never fakes one.

- **The vale remembers (#952)**: `saveState/loadState` in `sim.js` persist plain
  fields only (`sim.rng` is a closure — rebuilt from the seed, #391) plus the
  pushed-block positions. The shell auto-saves to localStorage on every room
  transition, on a boss fall, and every 900 ticks; `L` at the attract screen
  continues (tap = new game), and the save clears on the Ember Heart. Enemies
  respawn on load exactly as they respawn on re-entry, so full-hash identity is
  asserted at transition boundaries only. The **elder** gifts one smouldering
  potion at the first audience (`flags.elderGifted`; repeat talks give only the
  Wyrm hint). The **colporter** hides in the town's southwest corner
  (`npcs[].requires: 'blade'` — `npcAt` refuses him without the Ember Blade,
  `render.js` keeps his hood up): potions cheaper, arrows x20, a brass key, and
  one HEART CONTAINER for 400 embers. `emberwoodcheck` gates the gift-once
  rule, the blade gate + buy-through + short coin, the boundary-save hash
  identity and the localStorage write.

- **Living foliage (#789)**: one deterministic wind field (`render.js WIND`)
  sways tree canopies (slow + wide, ceil 0.05 rad), rustles bushes (fast +
  tight, ceil 0.09 rad plus lateral jitter) and shivers tall grass (per-tile
  texture-offset clone, `MirroredRepeatWrapping`, ceil 0.06 uv). Bushes are
  derived from the tile legend only ('.' floor, orthogonally touching 'T',
  `(x*7+y*13)%3`, never on entity/spawn/border tiles) — the sim, solver and
  attract bot never see them, so gameplay determinism is untouched. Cut
  tall-grass tiles swap to plain grass and stop rustling. `emberwoodcheck`
  pins the curves (bounded, gusting, spatially phased, deterministic) and the
  live motion via `__emberwoodTest.foliage()`; the deep screens have no
  trees, so no brush blows underground.

- **Composite encodes sRGB (#773)**: the scene RT samples back linear (sRGB
  RT + hardware decode), the canvas blit is raw, so `compMat` must run
  `lin2srgb` before output or the whole diorama ships near-black (measured:
  town mean 15.8/255 pre-fix, ~55 post-fix, lite path 58). `emberwoodcheck`
  pins it: overworld mean ≥35/30, dark-pixel fraction ≤0.35, dungeon mean in
  8..0.8×town (moody by construction).
- **Portrait full-bleed (#959)**: portrait viewports fill the phone (canvas
  100% x 100%) and `viewH` grows to `max(210, 280/aspect)` so the ortho
  window never drops below 280 world units — the 16-tile screen keeps its
  east/west columns at any phone aspect; the extra height reads as the
  diorama's dark ground (bg + vignette), not black bars. Lite follows the
  box aspect at 640 tall (landscape stays pinned 480x288). `emberwoodcheck`
  pins fill, coverage (viewW ≥ 280), and both buffer aspects.
- **Portrait canvas (#773)**: portrait viewports render at 480x360 (4:3)
  instead of 480x288 — the ortho window (viewH 210 ⊃ the 11-row screen) is
  orientation-agnostic, so portrait just gets ~25% bigger pixels. The blur
  kernel normalizes by a `res` uniform for this reason.
- **Music (#781/#963)**: two ORIGINAL beds in `AudioController.MUSIC` —
  `emberwoodVale` (D-major overworld) / `emberwoodDeep` (A-minor dungeon,
  slower grid) — switched per screen darkness from the shell loop; silent on
  pause/death/win; the attract screen runs the vale bed at low gain (0.45,
  SSX #791 precedent). The grid lifts with combat heat through `setMusicStep`
  (`MUSIC_STEP`/`battleHeat`/`musicStepFor` in `art.js`): crowd size and
  enemy proximity raise the tempo up to 12%, a boss pins it at 1; refreshed
  every 24 loop frames. `duckMusic` on hits/booms/stagger/boss-die;
  fanfare on win, stop on unmount.

- **Graceful attract combat (#874)**: `bot.js` grew a hit-and-run layer on top
  of the proof route. A tuskroot telegraph or locked charge pre-empts the macro
  (`dodgeTick` sidesteps perpendicular to the charge line, free-tile checked;
  the 55-frame rest gets closed and swung at). The husk's positional front
  armor (#10667 r29: its frozen gaze governs a 60° cone that clanks from
  inside) is respected spatially: the bot closes, orbits the rooted husk in
  the band [17.5, 19.5]px — clear of the 12.5px contact band and inside the
  20px stare, where the neck stays frozen — flips the orbit side when a wall
  blocks the tangent, and strikes only from outside the cone, so bites land
  and the front never clanks. Trash mobs run close→slash→hop-back. The Maw gets two
  strikes per thorn window then stands off outside 40px; the Wyrm takes an
  align→face→draw→loose→retreat volley and is only carved while staggered (zero
  clanks on both bosses). Safety rails keep the demo alive: fights only engage
  along a BFS-reachable path, one honest attempt per monster (`black`), pin
  detection, a 2400-tick budget, and a panic-break sprint that sheds a
  48-tick contact tail. Deterministic — the Ember Heart lands at tick 11242 on
  every seed (act two moved it 9 ticks: the block-cool decrement now runs in the
  `stepSim` header, not only the push path).

- **Charge-dust & split-pop (#877)**: the tuskroot kicks ground dust while
  locked in its run — the sim emits `dust` every 6th *moving* charge frame at
  `pos - ĉ·7` with the unit vector `dir = -ĉ` stored on the event, i.e. the
  puff rides *behind* the heels along the very line the player sidesteps (a
  deterministic `(e.t + e.seedOff) % 6` beat, no rng consumed, hash-neutral).
  The telegraph paws one puff at `st === 34`. The pod's death `split` event
  (old) now actually paints: bark shards + ember motes + a 3px shake. The
  sprites got the matching repaint: the tuskroot is a 16x16 log-boar at final
  aspect (bark grain, knot, mossy mane, root-feet gait, curved two-tone tusk;
  eyes amber→white→red across walk/telegraph/charge, head lowering with the
  rage) and the pod is a husked seed with a pulsing ember vein. The renderer
  case sits in `onFx('dust'|'split')` — which **the shell was never calling**:
  index.jsx drained `sim.fx` to sounds only, so the entire particle/shake juice
  layer was dead code until #877 wired `rend.onFx(fx)` into the loop.
  `emberwoodcheck` pins it from both sides: node gates (dust only while
  charging, sign-checked opposite the locked line, telegraph puff, zero stray
  dust, one pop per pod) and a live-page gate counting dust events through the
  real drain via `__emberwoodTest.fxStats()`.

## Verify

```bash
npm run dev
npm run emberwoodcheck          # boots the page, drives the sim, proves dungeons + act two (gale/vents/
                                # runes/mantle/heart-gate) + brightness + beds
                                # + graceful-fight duel gates (tuskroot/husk/trash/Maw/Wyrm)
                                # + #877 juice gates (charge-dust sign, telegraph puff, split-pop, live fxStats)
node --input-type=module -e "import('./src/games/Emberwood/solver.js').then(m=>console.log(m.proveGame({bombs:true}).win))"   # true
node --input-type=module -e "import('./src/games/Emberwood/solver.js').then(m=>console.log(m.proveGame({bombs:false}).bowGot))" # false — bombs gate the bow
```

## Honest gaps (QA polish pass will own these)

- **(scout 2026-12-30, #12623 round 46) The crack chars in ASHFELL ASCENT and
  HOLLOW SPIRE II sat one tile off their meta cracks — SHIPPED (#12632).** The
  bombable crack box drew on a walkable floor tile and the hero walked straight
  through the rendered crack, while an orphan solid rock stood on the tile the
  map row marked `C` (ow-20 (14,8), d3-e1 (11,8)) and the real crack had no
  char, hence no solidity. Every other room in the vale pairs its map char with
  its meta crack; these two did not. The rows now read `vaaaaaaaaavvvCav` and
  `#.....##.....C.#`; a probe proved the crack tile solid-until-opened,
  walkable-once-open and the orphan tile open floor.

- **(scout 2026-12-27, #11996 round 43) The town pond — the look page's named
  care element — read as a framed slab. — SHIPPED (#11996).** The shore foam ran
  0.25-0.85 white along every wet edge and, strip after strip, fused into an
  unbroken bright ring — a picture frame around the water; the sun sheen reached
  ~0.95 opacity over already-dark water and lay on it as a cream sandbar; and
  the vale's water emissive was near-black under the dusk light, so the crest
  texture never showed. A player standing in town — the home screen — saw a
  framed aquarium, not water in the vale. The lap and glide laws are untouched
  (the foam still laps per strip on its seeded slide, the glare still glides);
  the windows dropped to a lapping fringe (0.04-0.32) and a see-through pool of
  reflected light (0.14-0.46), the cave's torch-lit foam rides higher on the
  same window (`op` 0.35 → 0.8, #10370's law kept), and the vale/snowline water
  emissive lifted a step toward the look page's dusk blue. `water()` now exposes
  the live `foamOp` beside `sheenOp`; `emberwoodcheck` pins the vale fringe
  ceiling (≤0.35 over 10 samples), the glare ceiling (≤0.5) and the cave torch
  lap (≤0.3); proved red by raising the foam window back to `0.55 + 0.3`, then
  restored.

- **(scout 2026-12-27, #11996 round 43) The vale reads as night-olive, not the
  look page's "dusk amber on green".** Every overworld screen shares one murk:
  the grass desaturates to dark moss, the workbench margin goes near-black, and
  the dusk-amber sun barely reaches the highlights — the roofs and the fence are
  the only warm things on screen (town, shrine and fern hollow measured; the
  snowline and cliffs legs were contaminated by a mid-survey death, so their
  light is unjudged). The look page names dusk amber as the palette carrier and
  the render does not deliver it. The fix is a lighting pass (sun colour and
  intensity, ambient, tone), not per-screen tints — one PR, measured against
  these three screens before and after. — **SHIPPED (#12153)**: the dusk-amber
  lighting pass (QA mini's #12149 item 1, `45ba6bf`, merged 2026-12-28T08:06Z).
  The diorama floor faces +Z (camera side) and the old sun (y=200, z=150) hit it
  at cos 0.54 while the flat hemi fill out-shone it — the murk was ambient ≈ sun
  on every overworld leg. The sun is now a 3/4 key at (FX(-80), 230, 220) (floor
  cos 0.66, shadows still rake up-screen), hemi stepped down per leg so the amber
  sun leads (vale 3.0/1.0), exposure 1.35→1.45 and the margin void 0.22→0.30 so
  the workbench reads as a surface under the silhouette ring. Measured 1280x720
  @ scale 1: warm-hi% shrine 0.59→2.41, fern 0.64→1.75, town 1.28→1.47; grass
  lum up on every leg (town 30.4→40.9, shrine 45.1→48.0); emberwoodcheck 566/0
  with the brightness floors, snowline cold pin and pond ceilings all green.

- **(scout 2026-12-27, #11996 round 43) The Cinder Wyrm's body is a
  featureless blob beside its cared tail. — SHIPPED (#12149, item 2).** The
  body now wears the tail's own care — #11080's shingle law (dark rim, a lit
  row over a shadow row, a catch-light on the rim) in the tail's palette: a
  nape crest of three lit spikes where the spine's keel enters, a brow ridge
  over socketed amber eyes with a dusk catch-light in each corner, side
  shingles wrapping the silhouette's edges, a closed maw seam with a
  catch-light lip and two offset shingled scale-cloak rows under it; the open
  state drops the jaw over upper/lower fangs on a cinder-lit maw (dark
  cavity, ember ring, hot core), so the stagger window is the brightest thing
  on screen. The first pass of this fix measured a flat band-read: mid-brown
  scales on mid-brown base halve to mud under the dungeon light, so the
  shipped cloak rows carry a full-width lit crown over a near-black shadow.
  Silhouette, texture size, fight behaviour and hitboxes are untouched;
  `emberwoodcheck` 566/0 green. The 60-point spine tail renders as
  a tapered plated arc (tailStats: 20 plates, taper 1.03 → 0.23, z-shingled
  head→tip), but the body it grows from is a plain rounded rectangle with two
  eyes — no scale cloak read, no ridge, no maw at play distance. The boss laws
  are closed (#11908) but the boss's look is not: the Maw's armour-ball read
  survived this scout's eyes, the Wyrm's did not.

- **(scout 2026-12-27, #11699 round 40) The potion verb answered an empty
  flask with silence — the last dead button on the pad. — SHIPPED (#11699).**
  A and B answer their empty resources before the player concludes the button
  broke (`THE BOW NEEDS ARROWS`, `NO BOMBS IN THE SATCHEL`), but C — the verb
  under the POTION chip that is on-screen at phone size (#10250) — fell silent
  with 0 potions: a hurt player mashing C could not tell an empty flask from a
  broken key. `stepSim` now says `NO POTIONS LEFT` (90 ticks) on the empty-slot
  press, spending nothing; the full-HP sip stays the player's own silent choice
  (the rule is untouched, nothing spent, no line). `emberwoodcheck` 4c pins the
  answer, the silent full-HP sip and the drink; proved red by removing the line
  by hand (562 pass / 1 fail at exactly that gate), restored green at 563/0.

- **(scout 2026-12-27, #11644 round 39) Two town signposts could not be read
  by walking up to them. — SHIPPED (#11644).** The shop post (6,2) and the
  fern-hollow post (2,4) wear solid `I` legend tiles: walking up stops the hero
  beside the post, facing it, and A reads. The shrine-way post (13,3) and the
  colporter post (1,8) stand on PLAIN WALKABLE FLOOR — the legend and the signs
  meta disagree — so walking up SEATS the hero on the post and the facing tile
  is the empty floor beyond it: the natural press read nothing (measured live:
  hero (216,57) on the (13,3) post, dir down, A -> null; a 140 ms face-hold
  walks the hero onto the post, only a 90 ms tap reads from one tile back).
  — **CLOSED by #11644**: `interactTarget` now reads the post underfoot as the
  last word before silence — the facing tile still leads (#11066), a hugging
  keeper still beats the post (the mid-stroll hail gate stays green), the post
  underfoot reads facing or no; `emberwoodcheck` pins both seats and was proved
  red by removing the line by hand (558 pass / 2 fail at exactly these gates),
  restored green at 560/0.

- **(scout 2026-12-26, #11587 round 38) The dungeon mouths were invisible — the
  vale hid whole dungeons in plain sight. — SHIPPED (#11587).** THE WOOD's stair
  warp at (6,9) wore nothing but its own flat charcoal tile: on open grass it
  read as a shadow patch, and the scout plus two walker drivers crossed the
  screen without ever seeing an entrance — the scout had to read `world.js` to
  know the stair was there. Nothing on the screen pointed at it: no sign, no
  arch, no light, and the controls page's "stairs and portals swallow you"
  teaches a verb for a landmark the eye never gets. — **CLOSED by #11587**:
  every warp tile now wears a stone mouth — two posts, a lintel and a keystone
  framing the stair — pale vale stone above ground and warm emissive cave rock
  below (#9644's law, so the cave mouth never reads as lavender chrome), proved
  on the real stage: the wood stair reads as a gate at play distance and the
  BRAMBLE HOLLOW return mouth wears its room's own rock. Zero pageerrors.

- **(scout 2026-12-26, #11587 round 38) The shop cursor was the one core verb
  the game never teaches. — SHIPPED (#11587).** The trade card's footer read
  "EMBERS: n · A BUY · B LEAVE" and the pause CONTROLS page listed every other
  verb — but ↑↓ (or a stick tilt on the phone) is the only way to reach ARROWS,
  BOMBS, SHIELD or the EMBER BLADE, and a first-time player had no taught way
  to find it: the card seats the cursor on POTION and said nothing about moving
  it. — **CLOSED by #11587**: the card footer now reads "EMBERS: n · UP/DOWN
  CHOOSE · A BUY · B LEAVE" and the controls page carries the verb
  ("UP/DOWN / stick: choose at the shop — A buys the lit row, B leaves"), so
  every surface that names the other verbs names the cursor too.

- **(scout 2026-12-26, #11587 round 38) The WATCH pill sits on the playfield
  during play. — SHIPPED (#11608).** On desktop the demo-watch control hangs
  top-left over the diorama's first tiles — a player walking to the north-west
  corner walks under it, and on every screen it covers part of the vale the eye
  is reading. Seat it in the margin chrome like the PAUSE/PADS chips, or fade
  it while the hero moves. — **CLOSED by #11608**: the pill ghosts to 25% while
  the hero walks under player control and returns full the moment he stops —
  opacity only, so the pill stays tappable (#1656's discoverability) and no
  geometry moves (#7754's dock seat and the toast-clearance math are untouched;
  `watchpillcheck` pins the seat AND the new fade contract, and goes red when
  the fade is broken). Watching keeps the pill solid: ◼ TAKE is the standing
  on-watch indicator (#9684) and no player walks under it in that mode. The
  margin-chrome seat was declined by measurement: the rails publish
  `--rail-w` only at >=1200px and the side margin is ~35px at 1280x720 — no
  fixed seat fits the 112px pill at every viewport, while the ghost does.


- **(scout 2026-12-26, #11419 round 35) A reward could seed on ground the hero
  can never stand on — the vale kept it out of reach. — SHIPPED (#11419).**
  Phasing foes walk water and rock by design (`phase: true` answers
  `blocked()` false), so a wisp killed over a lake died ON a solid tile and
  `spawnDrop` seeded its ember/heart at the death seat: the 20 px magnet and
  the 8 px collect radius never reach a seat two tiles offshore, and #3966's
  waiting heart skips both at full health — the "kept for later" pulse floated
  mid-lake for ever. Measured on the real sim: a slash at the arc's far edge
  over Fern Hollow's water column dies on '~' at (6,2) and the heart sits
  21.8-23.8 px from the closest standable seat, uncollected after 900 ticks at
  hurt hp. — **CLOSED by #11419**: `spawnDrop` now snaps a solid-ground seed to
  the nearest walkable tile — deterministic Chebyshev rings, no rng consumed,
  drops unhashed and untraced so the port contract holds — and the reward
  answers from the shore (gate: tick 12). `emberwoodcheck` pins the wound seat
  (the wisp dies on '~'), the walkable seed, the collect, and the no-op
  regression on a land-side kill; proved red by planting the old one-line seed
  (556 pass / 2 fail at exactly these gates), restored green at 558/0.

- **(sweep 2026-12-25, #11203 round 34) The landscape phone floats its face
  buttons over the diorama — SHIPPED (#11214).** In portrait the pad owns an
  opaque band under the field; at 844x390 there was no band: the POTION/BOMB/ACT
  row and the stick hung over black and the POTION chip clipped the diorama's
  bottom-right margin skirt. The landscape fit now grounds them with an offset:
  on a touch landscape page with the pad drawn, the canvas is fitted between
  the top chrome band and the chip row's top edge (the pure `vpadSize` law,
  #735), at the buffer's own aspect, and the flex centre lifts clear of the
  band — every chip sits on chrome of its own, portrait and the stick law
  (#8854) untouched.

- **(scout 2026-12-25, #11182 round 33) The SHIELD covered the wrong
  hemisphere — SHIPPED (#11182).** The vale's paid defence (shop 80 embers,
  the Fern Hollow chest) carried the law "shield blocks from the front" in
  its own comment, but the test read the opposite hemisphere:
  `p.vx * -dx + p.vy * -dy < 0` clanks an orb whose velocity aligns WITH
  the hero's facing — an orb striking the hero's BACK — while an orb coming
  at the face passed through untouched. Measured on the real sim and on the
  live page pre-fix: a shielded hero facing east takes the frontal spitter
  orb (hp 3→2, clank 0 — identical to the no-shield control) while an orb
  from behind clanks (hp intact); the live leg seats the hero one tile east
  of CINDERKEEP II's spitter and watches the frontal orb land on the first
  chunk with every foe ≥43px away (no contamination). A player who bought
  the shield saw the HUD row say SHIELD and still lost hearts to the face,
  and heard clanks from the side the shield never covered. — **CLOSED by
  this PR**: the test now blocks a velocity AGAINST the facing
  (`p.vx * dx + p.vy * dy < 0`) — the face hemisphere clanks, behind and
  across land. `emberwoodcheck` gates all four seats (front clanks at hp
  intact, behind lands, across lands, the no-shield control still wounds),
  proved red by planting the old sign (front: clanks 0 / hp 2; behind:
  clanks 1 / hp 3). The orb path consumes no rng: the golden traces (neither
  run ever holds a shield) re-derive byte-equal, and no other projectile
  rule moves.

- **(scout 2026-12-25, #11066 round 32) Two town signs read from empty floor
  tiles — no post in front — SHIPPED (#11080).** render.js draws the sign
  graphic only on `I` tiles, so the messages keyed at (13,3) and (1,8) answer
  a press with a bubble and no visible post; the town-centre post is fixed
  (#11066: its message moved onto the `I` tile and the facing tile now wins
  the press), but putting posts on the walkable floor of (13,3)/(1,8) would
  change town topology (paths, the attract route's seats). — **CLOSED by
  #11080**, the scout's first logged option: render.js now boards every
  sign keyed to a walkable floor with the same 16×16 post billboard the `I`
  tiles wear (`signPostTiles` is the list buildScreen consumes — same sprite,
  same seat, same dusk tint; the tile stays walkable, so topology, paths and
  the proven route never move). The law is the whole vale's, not town's: the
  sweep found 11 floor-keyed signs — the two town ones, the vale's gate
  signs (ow-10/40/41), the ASHFELL board (ow-20) and the four dungeons'
  bossHint teaching boards — and every one now has its post. The sim side is
  untouched (#11066's facing-tile press still reads the bubble; the post is
  simply visible now). `emberwoodcheck` gates the pure coverage list over
  every room (exactly one source per sign, no double post), pins the two
  town seats as billboards, and a Chrome leg proves the live renderer draws
  all four town posts + a dark dungeon's board, and that a real press at
  (13,4) up reads the shrine bubble with the post on that same tile. Proved
  able to fail: `signPostTiles` gutted by hand → the three coverage gates go
  red (373/3), restored byte-identical.

- **(scout 2026-12-24, #10667 round 29) The husk's "kill it from behind" was
  unexecutable — SHIPPED (#10667).** The game taught a rule its own sim made
  impossible: the neck snapped to the hero every tick (`case 'husk'`), and the
  deflect read the quantized swing direction (`toward = slashDir·(-e.f) > 0.5`)
  — so every attack aimed at the husk (steel, arrow, gust, bomb — all four,
  measured) clanked off the front armor, and a sweep of all eight approach
  angles landed 0/8. The only hits that ever landed were accidental clips ≥60°
  off the husk's bearing (7/10 diagonal seats), and even a clean 79° flank
  could be bent back into the clank cone by the 4-way facing quantization
  (measured: seat 79° off the frozen gaze, facing west, `toward = 0.65` →
  CLANK) — a competent player model (band-controlled orbit, 72° margin) went
  0 hits / 35 clanks before the fix. The taught rule was a lie the player
  could not discover its way out of. — **CLOSED by this PR**, two minimal
  laws: (1) *the gaze freeze* — the husk tracks only while advancing
  (`dist > 20`, where `moveEnemy` snaps the neck); in the rooted stare the
  neck freezes at the last look, so the back exists. (2) *positional front
  armor* — `hurtEnemy`'s husk check now reads the hero's seat against the
  gaze (60° cone: inside → clank, outside → any steel/arrow/bomb lands),
  immune to facing quantization; the arrow's projectile-direction `fromFront`
  special case (inverted under a frozen gaze — it clanked shots from behind)
  is gone, arrows fall through to the positional check. The bot's husk layer
  orbits out of the cone honestly now (wall-aware side flip; the tap finishes
  before the cone is re-read; `f.tt` is the global fight counter — a local
  increment double-ticks and silently skips press/release). Verified: the
  strafe-kill player model lands 3/3 with 0 clanks and 0 damage in 2.5 s;
  the duel gate reads `hits=2 clanks=0 hurt=0` at tick 177; advance-phase
  frontal still clanks; the manual-freeze gate is unchanged; the proof route
  stays deterministic (`emberwoodcheck` green).

- **(scout 2026-12-24, #10671 round 28) The Ember Heart card ate the save that
  made it resumable — SHIPPED (#10671).** The win loop cleared the save the
  instant ANY win card showed (the `sim.win && !_winSeen` branch in index.jsx).
  For the DAWN card that is right — the tale is told, a new journey is the only
  road. But the EMBER card is mid-journey: act two lives on the same card
  (CLIMB ASHFELL / KeyN), and autosave — every tick once a boss is down — had a
  fresh save ready at the chest. The loop destroyed it on sight, so the card's
  own "ANY OTHER KEY ENDS THE TALE" turned one fumbled key (Space, the game's
  universal confirm) into total progress loss: attract with no CONTINUE, the
  heart and the whole act-one journey gone. Proven live pre-fix: a save that
  existed before the card read `hasSave=false` at the card, and a wrong key
  landed on attract with no CONTINUE offered. — **CLOSED by #10671**: the ember
  card now writes the act-two-ready state (`saveState` snap with `win=false`,
  heart taken, the lair position) instead of clearing; the dawn card keeps the
  old clear. Verified live, no harness grown: post-fix the same legs read
  `hasSave=true` at the card, CONTINUE offered after a wrong key, and CONTINUE
  resumes the act-two-ready state (win=false, play mode).

- **(scout 2026-12-24, #10602 round 27) The gear column never named the bow —
  SHIPPED (#10602).** The right-hand HUD column is the vale's inventory read:
  BIG KEY, SHIELD, EMBER BLADE, GALE CHARM and CINDERSTEP each grow a line the
  moment they are held — but the bow, the weapon that turns A from a slash
  into a 12-tick draw and spends ARROW on every loose, had no line of its own.
  Worse, the ARROW count on the left folds in behind `items.bow` (the
  hudEntries list in index.jsx), so pre-fix the bow announced itself only as
  ammo: a player holding it saw `ARROW x12` and no weapon named anywhere on
  the card. Round 27 caught it mid-draw — the draw ring lit (fill 1, lock
  bright) and the release loosed (arrows 12 -> 11) while the gear column
  beside the hero read SHIELD / EMBER BLADE and nothing else. — **CLOSED by
  #10602**: one line, `BOW` in lime-200 (cyan was the bow's own draw-ring
  vocabulary but GALE CHARM already wears it), folded into the same
  `hud.items` mask as its siblings. Verified live, no harness grown: the DOM
  read IS the gate — `[data-hud="right"]` reads the room name alone kitless
  and gains `BOW` the instant `give({bow})` lands.

- **(scout 2026-12-24, #10576 round 26) The trade prompt promised a trade the
  press would not keep — SHIPPED (#10576).** The HUD's `A — TRADE AT THE EMBER
  SHOP` showed inside a **26px** band in ANY direction (#994's live-track
  proximity), while the press trades with the facing-tile shop npc (`npcNear`'s
  tier-1: a 14px window on the tile 0.9·TS ahead of the hero) or with any shop
  npc inside **24px** (the tier-2 close-range catch — "hailed from any side").
  The two laws left a 2px-wide lying band: a hero 25.8px from the keeper facing
  away saw the prompt and the press answered with a slash clank (measured live:
  prompt in the DOM, `shop: false` after the press on the same frame). The
  keeper's own halt (`NPC_HALT` 44px) means he is not drifting inside the band,
  so the lie was purely the radius mismatch between prompt and press. —
  **CLOSED by #10576**: `sim.js` exports `tradeNpc(sim)` — the shop npc the
  press trades with, both tiers included, requires-gate folded in — and the HUD
  prompt asks exactly that predicate: it shows where a press trades and stays
  silent where a press slashes. `emberwoodcheck` gates both halves in node
  (facing him from one tile below: named and traded; the 24-26 ring facing
  away: no promise and no trade; inside the 24px catch: hailed from any side;
  the colporter's blade gate rides the predicate both ways) and in a Chrome leg
  (prompt live at the keeper's live tile, the press opens the card, four south
  ticks into the ring: silent and no trade, re-seated: trades).

- **(QA 2026-12-23, #10504) The margin-skirt silhouettes didn't ring the
  screen — SHIPPED (#10504 gap 1).** The look page (#7985) calls for a
  workbench ring around the margin; one circular 26..176 radial budget in
  `buildSkirt` instead threw the ring out of frame on the tilted perch —
  the north band projects ~17 units, the side bands ~58, the south wider,
  so ~4 of 14 silhouettes landed in frame and the margin read as a grainy
  wash with strays. Per-side budgets (`buildSkirt`, render.js) now ring the
  band — ~11 of 14 in frame on the perch wood, the snowline still a sparse
  close ring — while `tb = min(1, (k−1)/1.9)` blends back into #9799's
  omnidirectional spread as the frame grows, so the phone legs (k ≈ 2.9,
  margin ~2.9× deeper in every direction) stay byte-identical at tb=1.
  Cave legs re-shot (spires/boulders ring left/right/south). Gap 2 shipped
  (#10546, dusk-amber grade); gap 3 shipped — the pond shore foam read as a
  dashed picket because the band floated mid-strip and the north-south coast
  strips ran it ACROSS the shore (#10504). The foam texture is now a
  continuous wash hugging one edge (`T.foamHi` = v=1 side, `T.foamLo` = v=0
  side), each wet edge picks the variant whose wash side faces the water
  (N/W → foamLo, S/E → foamHi), and the vertical coast strips rotate −90° so
  the band runs along the shore; every wash column carries alpha (jitter
  0.82..1.0, never 0), so consecutive strips fuse into an unbroken fringe.
  The lap stays in the texture offset, the seeded `:foam` stream order never
  shifts, and the cave keeps its torch-lit dim (probe 515/0). #10504's
  polish ladder is complete: gaps 1–3 (#10533, #10546, this) all shipped.

- **(scout 2026-12-23, #10484 round 25) The vent rooms' doorstep bit the
  arriving hero before the room could be read — SHIPPED (#10484).** An open
  vent breathes spore once a second at anything inside 22px (`stepVents`), and
  HOLLOW SPIRE III's entry row lands the hero 20px from v-3c: measured live,
  arrival cost hearts 3→1 in ~1.4 s — one chip per spawn, the green spore burst
  the only tell, and it arrives after the heart is gone. The game's own #7392
  law gives boss doors sixty ticks of no-damage entry ("standing on a boss
  spawn used to chip a full-health player within 1-2 s … read as ambushes
  instead of duels"); the vent rooms had no counterpart, so the act-two hazard
  was the one entry damage with no grace and no arrival tell. — **CLOSED by
  #10484**: `spawnRoom` arms every open vent's breath to `VENT_ENTRY_GRACE`
  (60 ticks — the same second as the breath cycle) on spawn, and `loadState`
  re-spawns the room, so a continue beside an open vent resumes grace-first
  too. The first pulse lands a second after arrival, once the spore tell and
  the VENTS BREATHING count have been read. `emberwoodcheck` gates the law
  three ways — no bite in the first 59 ticks of entry, the bite still lands at
  tick 60 (the hazard stays real), and the continue round-trip resumes
  grace-first — proved able to fail (the arming removed by hand: bite at tick
  0, gate red, restored).

- **(scout 2026-12-23, #10396 round 24) On a phone the ACT chip's hold never
  draws the bow — SHIPPED (#10396).** The bow is gated content and its only firing verb is a HELD
  A ("HOLD A — DRAW THE BOW, RELEASE TO LOOSE", taught on the attract card and
  in the controls). On desktop the hold charges and the release looses (measured
  this round: draw cue fill 1 / locked at 300 ms, arrows 5→4 on release, a second
  shot off the next hold). On a phone page (390×844, pad live) holding the ACT
  chip for 900 ms — the chip lights, so the actzone's touch handler runs; the
  loop steps ~70 ticks/s; no blur/touchcancel/visibilitychange event fires — the
  draw cue never appears and the release looses nothing; reproduced across three
  runs at 200/450/750/900 ms holds. Same-page A/B: a keyboard Space hold on that
  phone page charges and looses. So the phone player owns the bow with no working
  verb: the ACT hold channel never reaches the sim's draw gate. Root cause was
  NOT found inside the scout's probe budget (#8 rule 8 — outputs posted on
  #10396): the actzone press registers, but neither the onePad holder's `a`
  field nor the synthetic-keydown fallback appears in any live read, and a
  page-context `import()` of the pad module returns a DIFFERENT instance than the
  app's graph (measured: held.x reads 0 while the hero walks), so the holder was
  never observable from outside. The fix session must instrument the LIVE holder
  and keys Set inside the app (a DEV hook), find which of the two write paths the
  actzone hold actually takes, and gate the phone hold-draw in a check.
  — RESOLVED same day: the hold takes the HOLDER path (the registry declares
  method 'stick', so toHolder writes press('a'), no synthetic keydown — the
  empty window event log was that path, not a dead handler). VirtualControls'
  blur/touchcancel effect re-subscribed on every render — the game's inline
  action-prop literals rebuilt syncHeld -> releaseAll ~8x/s with the HUD's
  120ms setHud — and its cleanup called clearHeld(), wiping the holder the
  actzone's press had just written milliseconds earlier; the sim never saw a
  sustained aHeld, so the 12-tick draw threshold never charged (the keys Set
  survived the wipe — the keyboard A/B). Two shapes were measured: when the
  wipe landed before tick 12 the hold drew nothing (the scout's runs); when it
  landed after, the draw completed but the wipe's false tick WAS the release
  edge, so the arrow loosed mid-hold and the ring never showed its lock (the
  red-proof run). Both are the same law — the hold is at the wipe's mercy —
  and the gate's charge assertion (fill≥1, locked under the hold) fails on
  both. The fix: clearHeld moved to an
  unmount-only effect (the exit release stands; releaseAll still clears on a
  forced release), the action props became module constants, and the phone
  hold-draw is gated in emberwoodcheck — real CDP touch on the drawn ACT chip:
  the cue charges and locks under the hold, the release looses an arrow.

- **(scout 2026-12-23, #10370 round 23) The cave's ponds wore the vale's
  midday water.** Every torch-dark room carried one cold, bright slab: the
  underground pond drew the vale's pale daylight tint at full strength, a
  full-opacity sun sheen, sun glints and white sunlit foam — the brightest
  thing in the frame against the look page's "dungeon screens flip to
  torch-orange in near-dark" (photographed at d1-e0 and d1-e3 in rounds 21
  and 23 alike; the pond outshone the hero's lantern). — **CLOSED by
  #10370**: `buildScreen` gives dark screens their own water law on the
  #8268 region-tint pattern — a torch-warm surface tint with a faint ember
  emissive, foam dimmed to a torch-lit lap (a per-strip opacity scale
  `draw()` multiplies into the same sine window), and no sun sheen or glints
  underground (the sun belongs to the vale; the cave's sparkle is the
  torch's). `water()` now exposes the screen's tint and `emberwoodcheck`
  gates the law both ways: cave = no sheen, no glints, own tint, foam still
  laps; vale = sheen and glints keep. Proved able to fail (the `&& !dark`
  stripped off the sheen guard: the cave leg goes red).

- **(scout 2026-12-23, #10288 round 21) The vale's own warps swallowed the
  traveller.** Eight of the thirteen warp arrivals landed orthogonally beside
  their own return warp — the clifftop in both directions, and every dungeon
  mouth spawning the hero one tile from the hole they had just climbed out of.
  Transitions did not clear held inputs, so a player holding a direction
  through the warp (climbing the burned face, stepping out of a mouth) walked
  straight back through the warp they arrived by within a second: the
  clifftop's heart container was skipped entirely on foot, and the mouths ate
  their own visitors. — **CLOSED by #10288**: `spawnRoom` arms `warpCool`
  (WARP_COOL = 45 ticks = 0.75 s) and `homeScreen`; inside the window a warp
  whose `to` is the screen just left does not fire, and every other warp fires
  on sight. The window rides `saveState`/`loadState` (an old save arms the full
  window), and `emberwoodcheck` §5f gates the climb cure, the mouth's
  live→inert→live law, the unrelated-warp regression and the save round-trip.

- **(scout 2026-12-23, #10250 round 20) The potion was the one consumable the
  vale never counted — and on a phone never drinkable.** The HUD's item row
  listed KEY, BOMB and ARROW the moment they ran nonzero and the pad carried
  A and B, but a potion in the pack changed nothing on screen and no touch
  control could drink it: a phone player who bought the shop's POTION row or
  took the elder's gift owned a heal with no button and no count, and a
  desktop player holding three could not tell three from one. The drink verb
  lived only as a keyboard line in the registry's controls list. —
  **CLOSED by #10250**: the HUD counts POTION xN beside the other
  consumables, the pad grows a thirdAction POTION chip (KeyC) that drinks on
  a held press, the attract screen teaches the verb, and `emberwoodcheck`
  gates the count, the chip on-screen at phone size and the drink.

- **(scout 2026-12-23, #10197 round 19) The colporter's HEART CONTAINER was a
  repeat buy.** The vale's law says one container for 400 embers, and the shop
  guards its other one-time goods in words ("YE ALREADY CARRY A SHIELD",
  "YE ALREADY CARRY THE EMBER BLADE") — but the container had no guard: with a
  farmed purse a player bought it twice on real keys (max hearts 3→4→5, 800
  embers drained, "HEART CONTAINER — HEART UP!" toasting the second sale while
  the panel kept the row live), so hearts grew without bound and the HUD's
  heart row stopped meaning anything. — **CLOSED by #10197**: `stepShop`
  refuses a second container in the established idiom ("ONE HEART CONTAINER PER
  TRAVELER", charged nothing), the purchase stamps `flags.heartBox`, the flag
  rides `saveState`/`loadState` and the hash, and `emberwoodcheck` gates the
  refusal + the save round-trip (proved able to fail: the guard removed by
  hand, 484 pass / 2 fail, restored).
- **(scout 2026-12-22, #10124 round 18) Two of the four boss lairs taught
  nothing before the fight.** THE MAW and THE CINDER WYRM carried no bossHint
  sign in the lair OR in the antechamber that walks into them, while the
  game's own convention teaches the other two (THE HAWK's roost sign inside
  d4-3, THE HOLLOW KING's chain a sign in d3-e3); the Maw's clank was silent
  outright, so its armor rule arrived only by watching the thorn cycle. A
  player with three hearts walks into THE CINDER WYRM's lair and is chased and
  clanked before knowing "an arrow into the open maw staggers it". —
  **CLOSED by the #10124 ship**: bossHint signs at d1-e2 (7,1) and d2-f3 (7,1)
  in the established idiom (read on the player path: stand under the door,
  face it, A), and `emberwoodcheck` carries the derived invariant — every
  screen holding a boss enemy must teach via a bossHint sign in the lair or
  its antechamber, so a future lair cannot ship untaught. Proved able to fail
  (the Maw sign removed by hand: 334 pass / 1 fail, restored).
- **(scout 2026-12-22, #10124 round 18) Timed messages survive a room
  transition.** Seal a spore vent and walk into the next room within the
  message's window and the NEW room shows "THE GUST SEALS THE VENT — THE SPORE
  THINS" (observed: the vent sealed in HOLLOW SPIRE III, the message still on
  screen in THE HOLLOW KING's lair seconds later). A player reads it as the
  new room talking about itself. — **CLOSED by #10139**: `spawnRoom` (the one
  boundary every room change crosses — warps, doors, edge exits, revive) now
  clears `msg`/`msgT`, so a room's words die with the room and the new room
  speaks with its own name banner. `emberwoodcheck` carries the derived
  invariant — seal a vent, cross a boundary inside the window, the message is
  gone. Proved able to fail (the clear removed by hand: 336 pass / 1 fail,
  restored).
- **(QA 2026-12-22, #10139 item 2) Combat feel was unadjudicated.** #9799's
  judge-at-play-distance pass (hit-tell, kill pacing, the sprig's approach
  pulses) closed without a recorded verdict. — **ADJUDICATED: passes, no
  build.** Two legs. Node leg (`sim.js` directly): a sprig stays dormant past
  34 px, pops with a 14-tick stagger, then lunges 28 ticks at 1.7 px/tick
  (~49 px) inside a 90-tick cycle — a readable pulse, not a constant drift;
  contact is hp−1 + 45 i-frames. A cinderling (hp 3, blade bites 1) dies in
  three swings on a 16-tick cooldown (~0.8 s per minor); the kill freezes the
  world 3 ticks (`hitStop`) into an ember burst; the hit-tell is an 8-tick
  tint + 5 px knockback that asks `blocked()` (#8271). Browser leg (live
  canvas per #7760 — `hold()` + exact-tick `step()`): all four tells captured
  on-frame — sprig mid-lurch, hurt flash (heart dims + burst), duel tint
  (`hitTell`=1 mid-swing), kill burst (`fxStats` sword:3 / hit:3 / die:1).
  The only stale thing found: the `duel()` hook comment said "it takes two" —
  hp 3 takes three; fixed. — **CLOSED by #10139**: adjudicated at play
  distance — passes, no build owed (the verdict above IS the closure; the
  marker is the parser's half of it, #10177).

- **(scout 2026-12-22, #9799 round 16) The pause card had no picture of the
  vale.** Fresh eyes at 1280x720 walked the four help pages — title, story,
  controls, WATCH — and found the wood, the warp roads and the spires existed
  nowhere on the card. — **CLOSED by #10024**: the pause card now carries a
  journey map,
  `art.js#drawPauseMap` over the `SCREENS` registry — ink on paper, every
  screen a node, world.js's exits as roads and its warps as dashed ember
  trails, each dungeon a column of room pips ending at its lair, and the
  hero's ember (node fill + ring + flame) on the screen they stand on. The
  map is render-only: `hud.screen` rides the existing snapshot, the sim,
  solver and bot never read render state, and the `map` section on
  PauseOverlay is optional — every other title's pause card is byte-for-byte
  unchanged. Gate: emberwoodcheck pins the layout against the registry (all
  25 screens, roads vs warps, lair pips) and a phone leg proves the ember
  follows the hero across a warp.
- Portrait is 4:3, not full-bleed: a taller window would crop the 16-tile
  screen's east/west columns at viewH 210. — **CLOSED by #959** (adaptive
  viewH, canvas fills the phone; see Portrait full-bleed above).
- No tempo lift on the beds (SSX's `setMusicStep` seam is unused here); no
  attract-mode music (contract keeps attract silent). — **CLOSED by #963**
  (`battleHeat` + `musicStepFor` in art.js lift both beds up to 12% with
  combat heat — crowd size and proximity, a boss pins it at 1; the attract
  screen runs the vale bed at low gain, SSX #791 precedent; gates in
  `emberwoodcheck` 6d).
- Continue is keyboard-only (`L`): the touch pad has no third button, so phones
  start a new journey every visit — an attract-screen continue affordance is owed.
  — **CLOSED by #965** (the attract screen shows a tappable CONTINUE LAST JOURNEY
  button whenever a save exists; it dispatches the same `KeyL` the keyboard path
  uses, and the shell's tap-to-start skips `button` targets so a mis-tap can never
  start a fresh journey. `emberwoodcheck` gates it: no save → no control; save →
  ≥44x28px target; tapping it resumes the saved tick, not `createSim(11)`).
- The colporter borrows the shopkeeper's red livery and needs his own sprite.
  — **CLOSED by #968** (`paintNpc` in `render.js` keys each town npc by id: the
  keeper keeps his red livery, the elder his grey + ruddy hair, and the colporter
  gets the secret-merchant look — a muted-plum hood over a hood-shadowed face, a
  darker robe, and a leather satchel. `emberwoodcheck` paints the sprites and reads
  the pixels: the colporter's body is not the keeper's red, differs from the
  keeper's, the face stays in shadow, and the hood reads above the robe).
- The town NPCs (keeper, elder, colporter) are static single-pose billboards:
  no idle bob, no facing toward the hero, no walk — each stands frozen at its
  map tile. Owed: a light idle/facing animation so the vale's townsfolk read as
  alive rather than props. — **CLOSED by #981** (`npcRhythm(id)` in `render.js`
  gives each npc a deterministic phase + speed so no two bob in lockstep; `sync`
  breathes them with a ±3.5% squash anchored at the feet (`posZ = 9*scaleY`),
  leans each one toward the hero (`rotateZ` on the billboard, clamped ±0.1 rad —
  the camera's x-axis is `(-1,0,0)`, so a positive lean tips the top east) and
  flips him when the hero crosses sides (12px deadband so passing above/below
  never jitter-flips; facing survives a room rebuild via `npcFacing`). Renderer
  only — the sim, solver and bot never see it, determinism untouched. Walk stays
  open below. `emberwoodcheck` gates it live via `__emberwoodTest.npcAnim()`:
  the bob moves, stays bounded, foot-anchor drift < 0.02, distinct rhythms,
  east/west lean+flip and the deadband hold.)
- No walk: townsfolk are still rooted to their map tiles — wander paths are owed
  if the vale ever grows daytime business. — **CLOSED by #994** (`sim.js`
  `stepNpcs`: each town npc walks a hand-drawn `wander` loop from `world.js`
  (walkable tiles only — the audit gate refuses any solid waypoint) at 0.45 px/tick,
  dwelling 1.5–3.5 s per stop on a seed-derived schedule that consumes no rng, so
  drop tables, the proof route and cross-seed determinism never move. He halts the
  moment the hero is within 44px so talk/shop keep working; trade follows the
  **live** position (`npcNear`: faced tile first, close-range hail second — the old
  tile match could miss a strolling keeper). Movement asks `blocked()` like
  everything that moves; `saveState`/`loadState` carry the stroll (old saves fall
  back to the anchor); `hashState` mixes npc positions so a nudged townsman
  changes the world hash. Renderer: billboards ride the sim position, face down the
  road while walking, and the walk adds a ±4.5% step-bob above the #981 breath.
  `emberwoodcheck` gates it in the sim (loop legality, halt+hold, personal halt,
  off-tile hail, save roundtrip, hash, determinism) and live in Chrome (travel
  distance, heading-true facing, gait above the idle band, ±9% bounds).)
- **(scout 2026-12-15, #7294) The phone portrait vale is a stamp on dead
  space.** At 390x844 the 16x11 diorama is a centred band about a quarter of
  the viewport height (#959 keeps the east/west columns at viewH 280/aspect),
  and everything above and below it is flat featureless dusk purple — no
  ground grain, no props, no gradient — so the HUD and the thumb pad float in
  a void around a small lit island. The margins should read as the vale's own
  ground continuing (grain, edge silhouettes, a distance falloff), not as
  dead space. — **CLOSED by #7727** (`buildSkirt` in `render.js`: a grain
  ground plane in the screen's own tone — vale green, cave brown, ash for the
  snowline — under and around the island, with per-vertex distance falloff and
  14 dark edge silhouettes seeded by an FNV+LCG over the screen id so the
  skyline never reshuffles; render-only, the sim/solver/bot never see it and
  #959's camera gates are untouched. `emberwoodcheck` gates the portrait
  margins by hue (ground green reads g>r, the dusk-plum sky r>g — the #6125
  tilt-shift blur kills any grain-delta signal, measured 0.39), proved red
  once by lifting the call: hue −14.0.)
- ~~**(scout 2026-12-15, #7294) Act two has no region: the snowline reads as
  dungeon brown.**~~ CLOSED by #7752: `ow-20` ASHFELL ASCENT now paints its ash
  and crag in their own cold palette — pale ash ground, crag with snow caps,
  pale sky and a cold ambient, plus drifting snowfall — so the ascent reads at
  a glance as a new country, not a basement. The eight interior cave screens
  (`d3`) keep the shared dungeon palette on purpose: one lit region, not eight.
- **(scout 2026-12-15, #7294) On the phone the WATCH pill sits on the HUD's
  second item line.** At 390px the item row wraps (`EMBER x0 · KEY x5 · BOMB`
  / `x9 · ARROW x30`) and the ▶ WATCH pill is anchored exactly on the wrapped
  line — the bomb and arrow counts are unreadable in plain play, and in watch
  mode the takeover pill + TAKE button pile onto the same line. The pill needs
  its own row below the HUD on narrow viewports. — **CLOSED by #7754 item 1**
  (the pill docks IN FLOW inside the left HUD column — `data-hud="watch"`
  under the item row — because the heart row's height is unbounded: the secret
  shop sells repeatable heart containers, so no fixed rem anchor can honestly
  clear it; and the watch toast's class-only top was dead — WatchToast's inline
  8rem default beats a Tailwind class — so it now rides the style prop at
  13.75rem. `watchpillcheck` pins the dock and re-derives both clearances per
  viewport.)
- **(scout 2026-12-15, #7294) The town pond reads as a flat dashed slab.** The
  water's shimmer never survives play distance: from the chase/attract
  distance the pool is a dark blue rectangle with a few static-looking light
  dashes and no edge foam or moving highlight, so the town's centrepiece reads
  as painted floor rather than water. — **CLOSED by #7844** (render-only pond-life
  pass: every water tile drifts its own crest texture on a seeded phase so the
  rows no longer slide as one slab; a wide soft sun-sheen band glides across the
  pool at constant speed (linear sweep, edge-faded wrap) as the moving highlight;
  glints went 7→9, wider, on an opacity floor; the water tint pale'd #9fc8e8 →
  #c6e4f5 because the old tint multiplied to a dark-teal slab under diorama
  light. `waterTime` is wall-clock seconds now, not a per-frame tick, so the
  whole pond keeps real-time motion on slow boxes. `emberwoodcheck` pins it:
  distinct per-tile phases, sheen glide delta, and a play-distance pixel gate
  (pond-box peak luma + mean drift). Render-only: the pond pass draws from
  per-screen `lcg` streams (`:water`, `:glints`, `:sheen`) and the sim, solver
  and bot never see render state.)

- The vale's town was not safe ground: `ow-11` carried a cinderling at the
  town's southeast that respawned on re-entry and hunted the player between
  the shop, the signposts and the keeper's counter — observed in live play
  beating a player down mid-hail (3/3 -> 1/3 hearts during the sweep that
  opened the shop) and killing four idle runs, with death respawning back
  into the same patrol. — **CLOSED by #7379** (the town carries no monsters;
  `emberwoodcheck` pins the rule two ways: the world data holds no enemy on
  the hub screen, and 900 idle ticks in town leave hearts untouched with no
  living foe on screen — proved red by re-planting the cinderling for one
  run.)

- **(scout 2026-12-16, #7294) The cave and snowline margins grow the vale's
  treeline.** `buildSkirt` ringed EVERY screen with 14 billboards, 72% the vale's
  round-canopy tree and the rest an OPAQUE rock slab — so BRAMBLE HOLLOW, THE MAW,
  the spire rooms and the ASHFELL snowfield all wore green forest (and floating
  dark rectangles) in their margins: a forest underground is wrong-country at a
  glance, and the margins are the frame every dungeon room is seen through.
  — **CLOSED by #7985** (region-correct silhouettes: `kind = snow ? 'snow' : dark
  ? 'cave' : 'vale'` picks from three new transparent silhouettes — `T.spire`
  crag spires and `T.boulder` for caves (12 of the ring), `T.dead` bare trees and
  snow stone for the snowline (9, sparse), the vale keeps tree+boulder (14);
  each silhouette carries its own aspect so the old flat 0.8 stretch is gone, and
  `tone.prop` tints them per country. Render-only: sim, solver and bot never see
  it. `emberwoodcheck` gates the mix per region from `__emberwoodTest.skirt()`.)
- **(scout 2026-12-16, #7294) The HUD item row wraps mid-entry with a full kit.**
  At desktop width with the borrowed/full kit the row reads `EMBER x0 · KEY x5 ·
  BOMB` / `x3 · ARROW x12` — BOMB's label on one line and its count on the next,
  so the count reads as belonging to the wrong item; watch mode shows it every
  time. Entries need to be unbreakable units so a wrap falls BETWEEN items.
  — **CLOSED by #8042** (each entry is now one `whitespace-nowrap` span —
  `data-hud-entry` — holding `LABEL xN` as a SINGLE text node, with the ` · `
  separator riding inside the next entry's span so the only break points are the
  separator's own spaces; a wrap falls BETWEEN entries and never splits a count
  from its label. `emberwoodcheck` gates it with the #1063 worst-case kit: the
  row genuinely wraps to two lines inside the 220px column, and every
  `[data-hud-entry]` keeps its label+count in ONE line box.)
- **(scout 2026-12-16, #7294) The hero's hurt reads as a red blink; nothing
  trails.** ART.md Rule 2 house bar: hurt is a distinct pose and something on the
  hero trails, sways or settles after motion. Ash blinks `#ff5c5c` for a few
  frames (render.js) and carries nothing — no scarf, cape or hair that settles
  after a stop or a slash. — **CLOSED by #7985 stage 2** (the scarf: `stepScarf`
  in render.js chains eight plates — wrap knot, six alternating weave strips and
  a fringed amber tip, painted in art.js in the hero's own palette family — on a
  spring chain stepped per frame: the knot pinned at the neck behind the facing,
  each free point springed to its predecessor at rest length under a 3x hard
  constraint, hung screen-down, breathed by a slow deterministic breeze, damped
  0.78. A run whips it taut trailing behind (tip lag ~15px), a stop settles it
  into a bounded droop breath within ~1 s (maxV 0.01), a slash onset flicks it
  along the blade and a hurt onset flutters it in time with the existing 12-tick
  window, the plates pulsing the blink red so the hurt is one event, not two.
  Render-only: the chain lives in the render closure — sim, solver, bot, save and
  hash never see it (identical inputs hash alike, gated). Room change or a >26px
  anchor jump re-knots it. `emberwoodcheck` gates it live via
  `__emberwoodTest.scarf()`: boot (8 plates), trail (lag + stretch), settle
  (bounded breath), slash flick, hurt flutter (the duel hp-drop leg) and the
  determinism law; proved red by lifting the step call — four gates reddened.)
- **(scout 2026-12-17, #7294) The bow's full-draw threshold has no cue at play
  distance.** The controls advertise "Hold A to DRAW, release to LOOSE" and the
  sim flips tap-slash to fired-arrow at 12 held ticks (`sim.holdT === 12` sets
  `drawing`), but the only feedback was the 2-particle `draw` blip at draw START
  and a ~2px pose shift — at chase/phone distance a player cannot tell whether
  the bow is drawn or whether releasing will slash. — **CLOSED by #8444** (the
  charge ring: `render.js` paints a billboarded ring at the hero that fills over
  the 12-tick hold and snaps bright with a scale pop at the threshold, fading
  out on release; render-only — it reads `sim.holdT`/`sim.drawing` and owns a
  fade/flash timer, so sim, solver, bot, save and hash never see it.
  `emberwoodcheck` pins the threshold as a rule (eleven ticks stay a tap, the
  twelfth draws, a late release spends an arrow, an early one slashes, no bow
  says so) and the ring live via `__emberwoodTest.drawCue()`; proved red by
  lifting the cue update.)
- The dark rooms read as a black void: the dungeon floor's seam stroke
  (#2a2731) is DARKER than the stone (#37333f), and the dark screens run
  hemi 0.62 / sun 0.12, so the tile grid renders at near-zero contrast and
  the hero's lantern pool is about two tiles wide — where the walls stop,
  where the pillars stand, which way the path runs is guesswork: you walk
  into obstacles instead of reading them. This is not the designed fear —
  the walls glow (the emissive ring), the interior is unlit stone, and a
  path you cannot read is not difficulty. — **CLOSED by #8488** (the floor
  seams: a new `T.floorSeam` texture — black stone, pale seam strokes —
  worn as an emissiveMap by every dark&&!snow floor tile at intensity 0;
  `sync()` smoothsteps each tile's emissiveIntensity from full at the
  hero's tile to zero at 3.5 tiles, so the stone grid reads in a pool
  around the lantern and the room stays dark beyond. Render-only: sim,
  solver and bot never see it, the fear penalty untouched. The prior scout
  (slot d, 18:40Z) had adjudicated the darkness as #7752 mood — re-examined
  here because the seam/stone contrast measures at zero under the dark rig:
  a readability failure, not a mood choice.)
- **(scout 2026-12-17, #8486) A shop purchase you cannot afford is silent.**
  The sim says `NOT ENOUGH EMBERS` on a broke buy, but the say bubble renders
  gated `!hud.shop` — invisible while the panel is open — and every row looked
  buyable at any purse, so a broke player's A press looked dead: no bubble, no
  row change, no way to tell "broken" from "broke". — **CLOSED by #8486** (the
  panel dims rows the purse cannot cover — owned rows read `(OWNED)` and stay
  lit — and renders the sim's `msg` inside itself while it is open, so the
  refusal, `YE ALREADY CARRY A SHIELD` and friends surface where they happen;
  the world bubble keeps its `!hud.shop` gate so the two never stack.
  Render-only — `sim.js` untouched, `say()` already fired. `emberwoodcheck`
  opens the shop broke from the keeper's tile and asserts every unowned row
  carries the dim mark and the A press surfaces the refusal in-panel; gives
  embers, asserts the dims clear and a 25-ember purse buys the 20-ember
  potion. Proved red by reverting the in-panel msg render — the refusal leg
  reddened alone.)
- **(scout 2026-12-18, #8704) Act two's screens wear tiles that belong to no
  region.** The ASHFELL ASCENT snowfield carried a two-tile patch of green
  lawn at (2,2)-(2,3), and the HOLLOW SPIRE floors a bright green square under
  the first gust switch in spire II (1,1) and spire III (6,1): the world rows
  used a tile character the legend never defines ('s'), and `tileTexKey`'s
  fallback paints any unknown character with vale grass — even underground,
  where the dark-room branch only catches '.'. — **CLOSED by #8704** (the four
  tiles wear their place's floor character — 'a' ash on the snowline, '.' cave
  floor under the spire switches, matching the plate floor d3-e3 already uses.
  's' is not in `SOLID_TILES` and no sim/solver/bot code reads it, so the swap
  changes no routing, save or golden trace. `emberwoodcheck` gains a legend
  scan: every character in every `SCREENS` row must be in the documented
  legend, so a stray character can never ship again — proved red by putting an
  's' back and watching the scan fail on the exact tile.)

- **(scout 2026-12-18, #7294) The town and the shrine ran their row-5
  corridor off the map edge.** `ow-11` and `ow-10` both left their east
  margin as open floor with no `e` exit — a dead end that read as a road —
  and the town signpost at (13,3) made it worse by promising "EAST AND
  NORTH: THE SHRINE, THE WOOD, AND TWO DARK DOORS BELOW". Found by walking
  it as a player (the hero pressed against the map edge at x=250/256 with
  no transition) and by an audit of every screen margin in the world data.
  — **CLOSED by #7294 scout round 2**: both margins now carry an edge tree,
  the signpost tells the truth (north to the shrine, the wood beyond it,
  the two dark doors below), and `emberwoodcheck` pins the invariant —
  every open screen edge is a wired exit — proved red by re-opening both
  margins in a clone of the screens.

- **(scout 2026-12-19, #7294) The B button never placed a bomb at human
  speed, and an empty satchel answered in silence.** Two wounds in one
  branch. (1) The hold path cleared `pendingB` on *every* held frame, so the
  bomb only ever left on a sub-16 ms tap — a human tap (4–7 frames at
  60 fps) fell into the hold branch, lost its bomb, and never reached the
  Gale conversion: tap B, nothing happens, forever. Only the attract bot's
  single-tick `bPressed` reached the resolve branch, which is why every
  automated leg looked green while the button was dead to hands. (2) With
  zero bombs the release was silent — no bomb, no toast, no sound — while
  the pad shows B from the first frame. — **CLOSED by #7294 scout round
  3**: the hold now keeps its pending bomb and only spends it when it turns
  into the Gale charm (conversion tick clears `pendingB`, so "never both"
  still holds); any other release pays the bomb, symmetric with the A side,
  which has always resolved taps on release (#3148). The empty-satchel
  release now says "NO BOMBS IN THE SATCHEL", symmetric with the bow
  refusal ("THE BOW NEEDS ARROWS"). `say()` writes only `msg`/`msgT` and
  `hashState` reads neither, so golden traces are untouched — and the
  golden-trace driver, the solver (abstract state, no input frames) and
  bot.js (single-tick `bPressed`) all take byte-identical paths as before.
  The cooldown silence (bombCool 30) stays: genre law wants a spent fuse to
  rate-limit.
- **(scout 2026-12-19, #9175 round 5) The town's only west road was sealed by
  its own signpost.** Row 5 of `ow-11` — the corridor the "WEST: FERN HOLLOW"
  signpost advertises — carried the solid sign-post glyph `I` at (2,5), inside
  the tree ring's single western gap, so a player walking west into the ferns
  met an invisible wall beside the very post promising the road was open:
  Fern Hollow, its shield chest and the whole western vale were unreachable on
  foot. — **CLOSED by #9175**: the post and its readable sign moved one row up
  to (2,4), leaving row 5 clear. Verified with a real-key west push (hero x
  119→21 px, screen flips to `ow-01` at the `h.x <= 8` edge threshold); the
  committed Emberwood golden traces crossed the old gap and were re-recorded
  (`goldentracecheck` 89/89).

- **(scout 2026-12-20, #9221 round 6) THE CLIFFTOP wore the vale's meadow — the
  summit had no country of its own.** The screen the mesa arc ends on, the one
  whose own signpost promises "THE WIND KEEPS THE VIEW. BELOW, THE VALE BURNS
  SOFT AND GOLD", rendered as ordinary lowland: vale grass underfoot, the vale's
  round-canopy treeline ringing the island, the vale's dusk light — the heart
  chest at the top of the world looked like the grocery run two screens east
  (#7752's snowline and #8704's stray tiles were the same wound one country up:
  a screen whose margin and floor wear another region's face). A player who
  climbed the burned face for the reward got no elevation, no rock, no view —
  nothing in the frame said *summit*. — **CLOSED by #9221** (the summit is its
  own country, render-only — `summit: true` on `ow-41`'s meta, the sim, solver
  and bot hear zero bytes: floor and ring tiles wear a new `T.summitRock`
  (pale wind-scoured crag, grain and hairline cracks) instead of vale grass,
  and the `"` tuft tiles wear dry straw (`T.summitTuft`) — both draw ZERO
  rnd() calls so the seeded texture bank never shifts (#2440's law);
  the `T` ring grows no canopy and the bush derivation grows no brush on the
  summit; `buildSkirt` gains a `summit` kind — ten crag spires and dead wood
  standing farthest of any region (rr 190, below the eye line: the crags the
  sign keeps); `skirtTone` and the light rig wear pale summit rock and a thin
  bright sun (`#584a3e` void, `0xe4d0b2` fill, 2.8 sun) instead of the vale's
  dusk plum. `emberwoodcheck` gates the margin mix (the summit stands crags,
  never the vale's treeline: spire>0, tree=0, boulder=0) and proved red by
  lifting the summit kind — the vale ring grew back (tree=9, boulder=5) and the
  row reddened alone.)
- **(scout 2026-12-20, #9311 round 7) The death card named a button the sim was
  ignoring.** "ASH FALLS / PRESS A TO RISE AGAIN" rendered on the tick of death,
  but `sim.js` gates the rise at `deathT > 90` — a tap at death+0.2s was
  swallowed (measured live: tapped, waited, state still death/hp 0), and the
  card's black/85 overlay hid the death beat, so the player stared at an
  instruction the game refused for 1.5 s. — **CLOSED by #9311** (the card now
  waits for the window the input already used: `RISE_AFTER = 90` exported from
  `sim.js`, one law read by the gate and the shell; inside the window the vale's
  death beat plays in plain light, past it the card lands and A is live.
  `simState` carries `deathT` so the shell can gate on it. `emberwoodcheck`
  gates both halves: a node leg (A inside the window does not revive, A one
  tick past it does) and a Chrome leg (the card is NOT on screen while the
  rise is gated, A under the gated window does nothing, the card lands once
  the window opens, A rises). Proved red by reading the old dead window.)
- **(scout 2026-12-20, #9357 round 8) On a phone the world's say bubble renders
  under the pad band, with the type chip sitting on its text.** The BOMB
  refusal ("NO BOMBS IN THE SATCHEL") anchors at a fixed 6rem from the wrap's
  bottom — but the pad band (#8920, ~122px incl. the "PAD · STICK ▸" chip)
  owns that strip: at 390x844 the chip covers the bubble's second line
  (observed in live play: BOMB tapped on the pad, the refusal rendered
  half-hidden behind the pill), and at 844x390 the pill sits mid-line. The
  bottom-anchored trade prompt (bottom-40) shares the un-modeled anchor. —
  **CLOSED by #9357** (both lift by the published band:
  `bottom: calc(6rem + var(--vcpad-h, 0px))` and `calc(10rem + …)` — unset on
  desktop (no pad drawn) the fallback keeps the old anchors byte-identical.
  `emberwoodcheck` gates all three: portrait + landscape phone legs reveal the
  pad with a bare tap, fire the refusal with a CDP tap on the pad's own BOMB
  button (a synthesized Playwright tap never reaches the exBind buttons), and
  pin bubble-bottom ≤ band-top and ≤ any bottom-half type chip's top; a
  desktop leg pins the 96px anchor with no pad.)
- **(scout 2026-12-21, #9774 round 9) On a phone the move control is invisible
  at rest and untaught.** The entry declares `layout: 'stick'` but no `method`,
  so the vale rides the floating-stick default (#384): at 390x844 the pad band
  shows only the BOMB/ACT chips and the "PAD · STICK ▸" pill over an empty left
  half — the well and knob render only after a touchstart lands there, so a
  first-time thumb sees no move control at all (observed in live play: a fresh
  phone session stands still until the empty band is dragged by accident). The
  teaching lines name A, hold-A and B but never the walk, and the pause
  controls page promises a "stick" that is not on screen. — **CLOSED by #9774**
  (the entry now declares `method: 'stick'`, so the well paints at rest under
  the idle-ghost law #7239 like every declared-method title, and a teaching
  line names the walk — "DRAG THE STICK — OR PRESS ARROWS — TO WALK".
  Declaring the method also moves the pad verbs onto the onePad holder
  (VirtualControls' `toHolder` law), so `readPad` now ORs `currentPad('stick')`
  into its key reads — the dead-widget hole (knob moves, sim hears nothing)
  was observed live before the bridge landed. The declaration exposed a real
  VirtualControls bug the floating default never reached: `fieldOf(null)`
  mapped to `'b'` whenever `secondAction` was declared, so a BOMB press
  compared `pf === nf` and never pressed, and an ACT *release* pressed B (a
  phantom bomb); null now maps to null. `emberwoodcheck` gates both halves on
  a 390x844 phone: the well renders at rest after a touch-start (a trusted
  keydown hides the pad — the step-5 feel law), and a CDP drag on the well
  walks the hero through the bridge.)
- **(scout 2026-12-22, #9929 round 11) Holding ACT to open the trade card
  stamped the bow cue on it.** A held A at the keeper crosses the bow's
  tick-12 draw threshold (#8444) before the release that opens the card
  (#3148), so without a kit the hero said "THE BOW NEEDS ARROWS" mid-hold and
  the toast outlived the release — stamped over the EMBER SHOP panel the
  player had just opened: a weapon message on a purse screen, over the shop's
  own cannot-afford answer. — **CLOSED by this PR** (#9929): `interactTarget`
  in `sim.js` is now the one shared predicate — at an interact target (npc,
  sign, chest, locked door) the press is an interact, never a draw, so the cue
  stays silent there; opening the card also clears any lingering toast
  (`msgT = 0`). The open-field cue is untouched (draws with a kit, says so
  without). `emberwoodcheck` 6g pins all three edges plus the regression half,
  proved red by reverting the gate.)
- **(scout 2026-12-22, #9799 round 12) The pond's sun-glare family rendered
  in ice blue.** #7844's machinery survived to play distance — sheen glide,
  glints, ripple rings — but the textures were painted cool-white
  (glints `rgba(234,249,255)`, sheen `rgba(190,232,250)`), so under the
  dusk-amber sun (`0xffc987`) the "gliding sun sheen" read as grey smears on
  blue paint at chase distance: the town's centrepiece lost the one element
  the look page says gets real care. — **FIXED by this PR** (#9799):
  `T.glint`, `T.sheen` and `T.ripple` now carry the sun's warm gold (glint
  `rgba(255,236,186)`, sheen `rgba(255,243,209)`→`rgba(255,222,150)`, ripple
  `rgba(255,238,196)`); foam stays white — spray is white by nature.
  Render-only: the same seeded `:glints`/`:sheen`/`:foam` streams, same
  alphas, hue only — the sim, solver and bot never see these textures.
  Before/after at 1280x720 chase distance: cool-grey dashes → warm-gold
  dashes, pale ice ring → golden ring.)
- **(scout 2026-12-22, #9799 round 13) On a phone the margin skirt read as
  dead void.** The 390x844 play leg: #959's portrait viewH grows to ~2.9x the
  landscape perch (606 vs 210), but the skirt was calibrated at the perch —
  the falloff bottomed out at 22% brightness 190 units past the island, inside
  the visible margin band, so above and below the island the workbench ring
  (#7727/#7985) was flat dark green with two lone strays. — **CLOSED (#9799)**:
  `buildSkirt` scales its reach by k = viewH / BASE_VIEW_H (1 at
  the perch — landscape byte-identical): falloff reach ×k so the band keeps
  the screen's own ground tone across its full depth, ring count
  ×(1+(k-1)/2) with radius ×√k (full k threw the treeline past the portrait's
  visible depth of ~303 units and left the band empty), silhouette height
  ×(1+(k-1)*0.35). Render-only: the sim, solver and bot never see the skirt;
  #7727's hue/mean phone gates and #7985's region-correct counts stay green
  (k=1 leaves the perch's counts untouched). Before/after at 390x844: void →
  toned grain band with the treeline ringing the island.)
- **(scout 2026-12-22, #9799 round 14) A bow-less hero grew the bow's draw
  ring.** The scout's desktop and phone runs at 1280x720 and 390x844 both
  caught the same oddity: hold A in the open field and a cyan ring fills
  around the hero — the #8444 bow charge tell — with no bow in hand. The rule
  says the twelfth tick only answers "THE BOW NEEDS ARROWS" (sim.js's own
  gate), yet `sim.holdT` counts ANY A hold and the render read `holdT` /
  `drawing` alone, so the ring promised a draw that could never come: a false
  tell at play distance, the first thing a player asks about in the capture. —
  **CLOSED (#9799)**: the cue block in `render.js` gates on the kit —
  `bow && arrows > 0`, the same possession the tick-12 rule checks — so the
  ring (fill, lock, flash, fade) lives only while the hold can become a draw;
  a bow-less hold keeps the grip spark and the tick-12 scold, nothing more.
  Render-only: the sim, solver, bot, save and hash never see the gate.
  `emberwoodcheck`'s #8444 leg gains the regression half (bow-less hold →
  `drawCue().visible === false`; bow-less release → no fading ring), proved
  red on the pre-fix render.)
- A phone player who dies is stranded: the death card says "PRESS A" on a
  device whose pad — and with it the ACT chip, the phone's A — is hidden while
  death is up, and the card answered no tap, so the only rise path was a
  keyboard the phone does not have (the dawn win card's "PRESS ANY KEY" was
  the same dead end). — **CLOSED by #10339**: the card is the button —
  `touch-none` + `onPointerDown`/`onClick` fire the same A edge the pad's
  holder bridge delivers (`cardTap` in `index.jsx`: keydown now, keyup 450 ms
  later so the fixed step sees a hold, never a zero-millisecond click — the
  round-20 law; a 120 ms pair landed between two rAF frames on the
  software-GL phone page and read as silence), and the copy now names both
  paths ("TAP, OR PRESS A, TO RISE AGAIN"). Proved on a 390x844 touch leg:
  die in the wyrm lair, tap the card, rise at the dungeon mouth.

## Hero poses: gait + stop/turn accents (#8054)

The hero's walk is a **two-beat gait** (`w1`/`w2`, `anim = floor(t*7) % 2`) —
for a top-down diorama hero that is the right bar; PRINCE's four-beat run is a
side-view stride and would over-specify this camera. What the gait lacked was
everything *around* it, and the QA stop/turn audit (#8054) found two snaps:
releasing a direction froze a mid-stride frame, and turning flipped `dir`
instantly with no in-between.

The fix follows PRINCE's stage-2 pose system (`PrinceOfPersia/art.js` POSES +
`sim.js` timers), with one deliberate difference: the accents live **render-side
only** in `render.js` (`TURN_T = 9`, `STOP_T = 7` frames, frame-counted — each
drawn frame spends one), never in the sim. `goldentracecheck` replays pin sim
determinism, and a pose timer has no business feeding physics anyway (PRINCE's
own comment says the same). The ladder, high to low: story verbs (`slash`,
`draw`) > `turn1`→`turn2` (head/hair/eyes shift a pixel into the new facing
before the body turns) > `stop1`→`stop2` (wide bent legs bracing, one pixel of
torso crouch, then rising to a stand) > gait / `idle`.

`emberwoodcheck` gates it under `hold()` (#7760): the run stays inside the
w1/w2 family with both beats seen, the release frame catches `stop1`, rest
returns to `idle`, and a dir flip catches `turn1` before the resumed walk lands
on the new facing. Read the live pose via `__emberwoodTest.heroAnim()`.

## Act two — Ashfell Ascent and the Hollow Spire (#1044)

Felling the Wyrm and carrying the Ember Heart is NOT the end: the shrine's north
gate (col 12, `kind: 'heart'`) opens only for the heart-bearer and climbs to
**ASHFELL ASCENT** (`ow-20`), a snowline region whose cave mouth swallows you into
the **HOLLOW SPIRE** (`d3-e0..e3`, `d3-f0`).

- **Gale Charm (third action, wind-themed):** hold B ≥12 ticks and release to
  cast a *gust* — the symmetric sibling of the bow (hold A = draw). The gust
  travels 34 ticks: it seals **spore vents** (vines on wall tiles that breathe
  damage spores onto the floor), strips a **wind-rune** no steel or arrow can
  reach (they click off), shoves ash-blocks one tile per puff, and knocks trash
  back (+1 dmg if fresh; a knockbacked husk only staggers). B held 1 tick by a
  bot still throws a **bomb** (the `pendingB` branch wins the race — the attract
  bot's single-tick `bPressed` still bombs everything).
- **Spore vents** live on `'v'` crag tiles (solid in `SOLID_TILES`): a *sealed*
  vent crumbles into a step (both `blocked()` and the solver's `openTile` crack
  them open), so gusting a vent across a gap is also traversal. Gusts only seal
  vents; standing beside one for a second does nothing until it's sealed.
- **The Hollow King (boss 3)** guards the Dawn Heart: three layers of cinder
  mantle shrug off steel (no chip while mantle > 0); a gust strips one layer but
  only while **every vent in the room is sealed** — leave one breathing and the
  mantle holds; leave the fight running and it regrows (+1 every 300 ticks).
  Bare, the core takes the blade; `flags.boss3` + the `dawnheart` chest and the
  win screen flips to DAWN OVER EMBERWOOD.
- **Act-two proof:** the solver takes the Ember Heart first (`req: 'emberTaken'`
  gates every act-two screen in `reachables`), then routes the Gale chest, both
  wind-runes, the vent-gated gusts, the three-stage mantle strip, and the Dawn
  Heart (`galeGot`, `emberWon`). `proveGame({bombs:false}).win` stays false.
  The attract bot stays an act-one hero: its route filters out `req` screens and
  `screenReachable` enforces them, so the demo still fells the Wyrm at 11242.
- Save/load carry `flags.emberTaken`, `items.gale`, the vent seals and the King,
  so a continue past the Wyrm keeps Ashfell.

## WATCH key (#1624)

Press **Y** in play (or tap ▶ WATCH): the attract autopilot walks the proven
route through YOUR run at real speed. Kit policy (`watchSnapshot` /
`watchRestore` in bot.js): the guide borrows the attract kit while it drives
and hands your items, embers and hearts back whole the moment you take over;
world progress it made (doors opened, cracks blown, bosses felled) stays. Any
key or touch takes over. Since the route is proven for any kit state, the
guide is always available in a live run. Node gates in `emberwoodcheck`
(#1624); browser leg in `npm run watchcheck` — needs `npm run dev`.

## The mesa arc — HAWKROOST, the CINDERSTEP, THE CLIFFS (#1623)

Dungeon 4 (HAWKROOST, 4 rooms) hangs west of THE CROSSROADS: ow-00's new
w exit opens THE CLIFFS, whose burned face (tile 'A') bars the way up. The
face is solid to everything — feet, enemies, orbs alike — except the hero who
owns the CINDERSTEP (bomb-crack ck-42, deepest chamber before the boss), and
arrows read it as open sky. Over the face: THE CLIFFTOP (heart, an embers
crack, a view).

The CINDERHAWK (boss 4, hp 9): rings three perch stones, screeches to lock
the hero's row or column, then stoops down that locked line at 2.4 px/tick —
step off the line, it can't turn. Steel shrugs off mid-stoop (hurtEnemy
guard, clank + hint); it falls to sword taps while it rings the perch. Its
heart chest gates on flags.boss4. Death in d4 re-enters at d4-0's doorstep,
and boss4 + the step persist through save/continue.

Bot: bossTick's boss4 choreography dodges the locked line and carves the
roost window; the route phase puts d4 and ow-41 *after* the mainline
(vale→d1→d2), so the attract pilot never abandons the Ember Heart for the
mesa. The solver gates 'A' on st.step and proves ck-42 → the clifftop;
without bombs neither the step nor the mesa is reachable (both proven).

Gates: `emberwoodcheck` 6f (face gating both ways, arrows through the face,
stoop line-lock, roost-vs-dive vulnerability, boss4 flag/chest/respawn/
save) + map/solver gates; 259 green node-first.

## Golden traces (#2402 — the Apple TV port spec)

`public/traces/emberwood-{roam,death}.{json,trace.json}` are the committed
golden runs: a `retrogames-rec/v1` pad recording plus the full sim state at
EVERY tick (`retrogames-trace/v1`, spec in `scripts/lib/trace.mjs` and
docs/GAME-SHELL.md). The native tvOS port replays the seed + pad stream and
diffs its own state field-by-field:

    node scripts/goldentrace.mjs diff public/traces/emberwood-roam.trace.json port.trace.json

- `emberwood-roam` — seed 7, 900 ticks: steerer walks the overworld chain
  ow-11 → ow-01 → ow-00 → **d1-e0** (a warp-tile dungeon entry) — the
  level-change shape with screen edges, warps and NPCs.
- `emberwood-death` — seed 7, 1000 ticks: safe town (#7379) carries no
  monsters, so the pad routes west out of ow-11 to the vale's teeth — FERN
  HOLLOW (ow-01) — and seeks there: death at t224, the A-press revive at
  t321; the seeker keeps hunting after the revive, so the run carries two
  more death/revive cycles (#8277 re-record).

Regenerate: `npm run goldentrace record emberwood` (deterministic — byte-
identical output; branch captures stamp `unknown` per the #527 stamp law).
Gate: `npm run goldentracecheck` replays every committed pair and fails
naming tick+field when behaviour drifts; `--mutate` plants a sim bug and
proves the gate catches it. The pad→input fold is shared, not re-implemented:
it moved verbatim into `input.js`, imported by both the tab and the harness.

`excludes: ["fx"]` — the `fx` array is the cosmetic particle journal (capped,
shell-side reads only; `hashState` never hashes it), so it is not state a port
must reproduce. Positions, HP, items, flags, enemies, projectiles, blocks,
doors, shop and screen are all pinned per tick — the `screen` field is what
makes level changes diffable.

## Scout notes (SCOUT EMBERWOOD rotation #17, #10059, slot e, 2026-12-22): found: 0

The vale was played as a player would, end to end: attract cold load with and
without a save (the CONTINUE LAST JOURNEY button + "OR PRESS L" answer), a
desktop organic town walk on real keys (the shop panel opened from adjacency
with its five rows and A BUY / B LEAVE; the elder's gift bubble fired on a
real walk plus A), an organic FERN HOLLOW fight that died honestly to a
tuskroot charge lane (death burst, heart wear, the slash arc and hit-stop),
the dark-room lantern pool in BRAMBLE HOLLOW I and THE MAW, all four bosses at
rest (the Maw's open/closed sprite tell, the Wyrm's spine-tail arc, the
Cinderhawk's roost), act two's ASHFELL ASCENT regional palette with its
snowfall and dead-wood margins plus HOLLOW SPIRE II, the water idiom on four
screens, both phone legs — 390x844 (tap-to-start, stick + BOMB/ACT chips,
in-flow HUD, skirted margins) and 844x390 with a trusted CDP stick drag that
moved the hero — the phone pause pager, the win card (THE EMBER HEART and
CLIMB ASHFELL) and the WATCH seat (the bot walked the proof route to the
shrine); zero pageerrors on every leg. **found: 0** — the written Honest-gaps
list is spent (30/30 closed) and every surface a player touches reads and
works at play distance. Eight fresh-pass stumble surfaces are ruled out here,
recorded so round 18 does not re-hunt them:

1. The dungeon's blue tile with a pale object inside (BRAMBLE HOLLOW I,
   (3,7)-(4,8)) is a legitimate `~` underground water tile under a gliding
   sheen band — the same idiom as the Fern Hollow lakes and the Spire II
   pool, not a sunken chest (the legend and `SOLID_TILES` own it).
2. The flat brown slab inside a lantern pool (d1-e0 at (6,4)-(7,5), d2-f4 at
   (3,5)) is a solid wall block's lit top face — the row data's `##` at
   exactly those tiles — not a hole in the floor.
3. The cyan orb beside the hero in ASHFELL ASCENT is an enemy from the room
   roster (the pod at (9,5)), and the cyan at the hero's feet is NOT a warp:
   ow-20's only warp is (2,2) and standing on it never teleported. Left
   cosmetic at the rule-8 third-probe stop — a player sees colour, not a
   broken rule.
4. The Maw's vulnerability tell is one-sided but legible: open = a glowing
   orange maw with teeth (`art.js` `T.maw.open`), closed = a plain armoured
   ball. The clank and the thorn cycle carry the rule.
5. The perched Cinderhawk reads mammalian in ONE dark-roost frame at play
   distance; the sprite is a crested raptor with an ember beak and folded
   wings (`art.js` `T.hawk.perch`), and the room's sign teaches the strike
   rule. Not filed on a single frame.
6. The elder's hail radius covers adjacency (tier-2 catch, 24 px): a two-tile
   stand says nothing by law, and an organic walk plus A fired the gift.
7. The FERN HOLLOW organic death was a straight-line walk into a tuskroot
   charge lane with a fresh kit — driver error, not a room law (the slack
   rule governs puzzle titles).
8. The shop's cannot-afford dim gate (#8486) stands in `emberwoodcheck`; the
   panel at an empty purse shows the selection highlight on row one and the
   dims were not re-litigated from one frame.

No game code owed: a scout that finds nothing says so and ships the record.

## Scout notes (SCOUT EMBERWOOD rotation #18, #10124, slot e, 2026-12-22): found: 2

The deep layer round 17 only observed at rest was played on real keys across
four desktop legs and two phone legs, zero pageerrors on every one: attract and
a fresh journey, an organic town walk, the full kit (bow, bombs, potions,
shield, blade, keys, gale charm); a bomb from the crack-adjacent tile cracking
ck-e1 and granting its reveal; a hurt-plus-C heal; the colporter's secret panel
opening on adjacency plus A, a buy that paid embers for arrows and a B that
left; the wyrm lair's entry aggro measured with the hero standing still (first
hit at 1.25 s); arrow-draw cycles and steel swings at the wyrm; the cinderhawk's
roost cycle, its locked stoop and the roost strike; and THE HOLLOW KING's whole
chain — steel clanks on the mantle with its lesson, a gust while the vents
breathe clanks with "SEAL THE SPORE VENTS FIRST", both vents sealed by gusts,
the mantle peeled layer by layer, bare-core steel landing. The phone legs
(390x844 tap-to-start and 844x390) ran the king lair, the bow draw and the
pause pager. Two player-visible gaps came out of it and are written above; the
top one is built in this same session.

Ruled out here, so round 19 does not re-hunt them:

1. The wyrm lair's entry aggro (first hit 1.25 s on a standing hero) is #7392's
   design: sixty ticks of entry grace, then "the first hit after the grace
   lands exactly when the room asks for it"; the attract bot fights the wyrm
   gracefully and the solver proves the room winnable. A chase boss is not a
   gap.
2. A bomb planted two tiles from a crack does not crack it: the bomb is placed
   at the hero and the blast reads a 28 px radius — a law, proved from the
   adjacent tile (ck-e1 cracks and grants from (11,3)).
3. The king's mantle/vent/gale chain works end to end on real input; the blind
   driver missing a peel gust was driver aim, not room law.
4. The colporter panel, the potion heal and the bow's draw-lock + arrow spend
   all work on real keys; leg 1's "failures" there were sub-tick synthetic
   presses the sim never saw, not the game.
5. Round 17's eight ruled-out stumble surfaces stand (water-tile sheen, lit
   wall tops, roster cyan, the Maw's one-sided tell, the perched hawk frame,
   the elder's adjacency radius, the Fern Hollow death, the shop dim gate).

The top gap shipped with this record: the two untaught boss lairs now teach at
their antechambers, and the invariant gate keeps them that way.

## Scout notes (SCOUT EMBERWOOD rotation #19, #10197, slot e, 2026-12-23): found: 1

The between-fight legs rounds 17–18 never walked were played on real keys with
zero pageerrors: the town economy (the panel opened by walking into the 24 px
hail radius and facing the keeper — the blade bought for 150 and its re-buy
guard verified, the shield refused at 50 embers with NOT ENOUGH EMBERS), the
colporter's secret panel (HEART CONTAINER bought twice — the gap above, built
and shipped in this same session), save/continue across a real page reload (a
mid-dungeon save; the reloaded attract offered CONTINUE LAST JOURNEY and L
restored screen, embers and kit exactly), the gale's charge (hold-B converts
at tick 12 with the #1063 frustum squeeze and the galecharge particle tell;
the bow's drawCue stays bow-only by design), tap-B bombs on a real 90 ms hold,
and the phone leg (390x844 tap-to-start; the BOMB chip held through a CDP
touch fires galecharge + gust). found: 1 — the repeat-buyable HEART CONTAINER
(top gap, built + shipped same session). Ruled out: the blade/shield re-buy
guards and the short-coin refusal work; the save/continue persists; the gale
charge carries its #1063 tell; the phone BOMB chip's static label is wording,
not a mechanic; this round's first two driver runs failed on their own
artifacts (a px-vs-tile goto and sub-tick synthetic presses — the round-17/18
laws re-confirmed), never on the game.

## Scout notes (SCOUT EMBERWOOD rotation #20, #10250, slot d, 2026-12-23): found: 1

The full progression was played as a player would on real keys across two
desktop legs and both phone legs, zero pageerrors on every one: a fresh
journey in town (the elder's gift bubble on real keys, the shop panel's five
rows, the blade bought and the colporter's hood down behind the blade gate),
BRAMBLE HOLLOW opened by face+A on its key doors, the crack-bombed bow
reveal, the Maw's thorn-window fight (clank on the shut ball, hits in the
open), the Wyrm lair with its arrow-stagger law, HAWKROOST's cinderstep crack
and the hawk's locked line, ASHFELL ASCENT on foot through the snowline, and
the Hollow King's chain rebuilt from the round-18 law: both spore vents
sealed by real held-B gusts (seal x2 on the fx ledger) before any steel
clanged the mantle. The death law was walked too: hp 0 → the rise wait → A
revives at the dungeon mouth with three hearts (d2-f0, logged). Both phone
legs ran the pad: stick drags moved the hero under real CDP touch (portrait
63.8 px, landscape 89.7 px), the PAUSE pager opened, and the new POTION chip
drank on a held press at 390x844. found: 1 — the uncounted, phone-undrinkable
potion (top gap, built + shipped same session). Ruled out here so round 21
does not re-hunt them: the door law (face+A spends the key; the OPEN door is
walked through — a driver that steps onto a locked door opens nothing, and a
driver that stands two tiles away faces nothing); the vent spore law and the
revive-at-the-mouth law; the gust-seal chain before steel (a steel-only
driver clanks 39 of 46 swings on the mantle — driver aim, not room law); the
wyrm's entry aggro (#7392) and the Maw's window (round 17) are design; the
spire rooms' doors need their authored switches (a blind walk-through does
not open them; the solver route does); a zero-millisecond click is a driver
artifact — the fixed step must SEE a hold for the cPressed edge.

## Scout notes (SCOUT EMBERWOOD rotation #21, #10288, slot e, 2026-12-23): found: 1

Played as a player would across three desktop legs (1280×720) and two phone
legs (390×844 portrait, 844×390 landscape), zero pageerrors on every one:
attract (no CONTINUE without a save, the cycling line, the WATCH pill), a
fresh journey in town on real keys (HUD hearts + EMBER count, room banner,
the elder's gift with the round-20 POTION x1 HUD count holding), the shop and
colporter panels on atomic approaches, and the whole surface map under a
frozen clock (hold + exact-tick steps — a kitless hero died in the hostile
rooms three passes running before the frozen clock took the damage out): the
d2 sign + bigkey chest + bigkey door + the wyrm lair at rest, HAWKROOST entry
+ roost, the mesa's face push (blocked without CINDERSTEP, climbed with), the
clifftop heart chest, the shrine sign + heart door, the crossroads, and WATCH
on a live hero with a real takeover. The death law and the save/continue law
held across reloads; the phone stick drag moved the hero under real touch.
found: 1 — the warp ping-pong (top gap, built + shipped same session): the
clifftop climb arrived at ow-41 and bounced straight back to the cliffs before
the heart chest ever rendered, and a pure-Node trajectory trace proved the
class — eight of thirteen warp arrivals sit beside their own return warp,
every dungeon mouth included. Ruled out here so round 22 does not re-hunt
them: the shop A-press (a non-atomic driver approach lets the keeper wander;
with atomic placement + a real press the panel opens and a 14-tick hold at the
keeper shows no scold — the #9929 gate holds); the attract-vs-play treeline
(same-load skirt counts identical — 9 trees, 5 boulders — the ring difference
is attract staging, not structure); the phone stick drag, the PAUSE freeze,
death→revive at the dungeon mouth and save/continue across reload all hold.
Driver lessons for the next round: `simState` carries no msg/enemies/door
positions — read signs from the bubble in a screenshot and hostile rooms under
the frozen clock, not potions; and a proof script that lets enemies live gets
knocked off its tiles (the crossroads did it twice here).

## Scout notes (SCOUT EMBERWOOD rotation #22, #10339, slot e, 2026-12-23): found: 1

Played as a player would across one desktop leg (1280x720) and three phone
legs (390x844 portrait, 844x390 landscape), zero pageerrors on every one:
cold attract with no save (the cycling teach lines), a fresh journey in town
on real keys (the elder's bubble on a real walk plus A), Fern Hollow with
enemies live (hp wore to 1 on real contact, no death), the key-door at true
adjacency, the crack-bombed bow grant, the Maw's thorn cycle under slashes,
the bow draw on open ground (drawCue locks at the hold, release spends the
arrow), the hawk roost cycle, the cliffs, ASHFELL, the king's vents, the win
card, and the phone legs: tap-to-start, the stick drag under real CDP touch
(27.5 px), the BOMB chip on a 90 ms tap (bombs 3->2), the POTION chip's
full-HP no-op (the sim refuses the drink at full — design, not a gap), death
in the wyrm lair and the card tap. found: 1 — the death card's dead end on
touch (top gap, built + shipped same session): the pad hides while death is
up, the card named a button the phone does not have and answered no tap.
Ruled out here so round 23 does not re-hunt them: the bow draw and volley
(a death/revive artifact ate the first leg's draw — the banner read CINDERKEEP
I, not the wyrm lair; a clean open-ground draw spends the arrow and locks the
cue); the key-door law (a driver one tile short faces nothing — R20's law
re-confirmed); the shop panel (the keeper wanders; a single atomic approach
misses — re-read `npcs()` per attempt); the BOMB chip (works on a 90 ms CDP
tap; a stale CDP touch id from a prior stick session ate the first reading);
the POTION chip at full HP (by design); save-during-death (autosave already
guards `sim.death` — a dead save came from the unguarded `saveNow` QA hook,
not from a player path); water is solid everywhere (`SOLID_TILES` owns `~` —
a hero "in" the lake is a `goto` artifact); the journey map exists (the pause
card's #9799 fold-out); the dawn-card handler shares the proven death-card
path. Driver lessons: a card that names a key needs `touch-none` or the
browser's gesture logic eats the touch pointerdown (#9357's law for overlays);
and an edge-gated revive needs a synthetic hold long enough for one frame at
any rate (450 ms, not a tap-length 120 ms).

## Scout notes (SCOUT EMBERWOOD rotation #23, #10370, slot e, 2026-12-23): found: 1

Played as a player would across three desktop legs (1280x720) and two phone
legs (390x844, real CDP touch), zero pageerrors on every one: the first hour
on real keys (cold attract with no save and its cycling teach lines, the fresh
journey in town, the elder's gift with the POTION x1 HUD count, the shop panel
with unaffordable rows dimmed and a 0-ember buy refused in the panel's own
words, B closing it), the dark dungeon on real feet (the wood's warp taking a
walking hero into BRAMBLE HOLLOW I, blind combat with the swing arc and hurt
fx live, the death card naming both paths, the revive at the dungeon mouth at
two hearts, save/continue across a reload resuming the saved tick, the pause
pager's journey map on 4/4), the Maw's lair and a sixty-second real-key fight,
a phone leg (tap-to-start, the 65x65 POTION/BOMB/ACT chips, a CDP stick drag
moving the hero 22 px under real touch, the full-HP drink no-op, the pause
pager), plus render probes. found: 1 — the cave pond's daylight water law
(top gap, built + shipped same session). Ruled out here so round 24 does not
re-hunt them: the hard-edged lit tile cage around the hero in dark rooms is
#8488's designed floor seam ("the stone grid reads a few tiles around the
player and the room stays dark beyond"), not a debug overlay; the dungeon
playfield is NOT small (viewW 350 on every screen — the band read small
because the cave skirt's spires sit dark-on-dark); a "shop panel stuck behind
the pause card" was this driver pressing A (a swing) beside the wandering
keeper — the trade card taking the screen is the law; plate, crack, block and
husk all read in the dark (gold ring, cracked tile, grey square); the Maw
death loop and the failed switch-door leg were driver contamination — the
revive law puts the hero at the dungeon mouth and the driver never walked back
in, and a blind circling hero dies to the mouth's own cinderlings. Driver
lessons: after a revive the hero is at the mouth, so a combat loop must re-
enter before it judges the boss; re-read npcs() per approach (the keeper
wanders); the portrait stick zone is `[data-vc="fixedstick"]`, not
`[data-vc="stick"]` (that one is the float-stick variant).

## Scout notes (SCOUT EMBERWOOD rotation #24, #10396, slot d, 2026-12-23): found: 1

Played as a player would: cold attract on a real key (the cycling teach lines
read, seven of them), a fresh journey in town on real keys, the shop panel
opened on an atomic approach and BOUGHT on real keys with a full purse (embers
500→480, arrows granted, the panel's own `buy` fx — the one surface rounds
20-23 only ever played refused-at-zero), a goto surface tour with probes
(BRAMBLE HOLLOW I at rest, the Maw's antechamber, CINDERKEEP I, ASHFELL ASCENT,
HOLLOW SPIRE I, THE CLIFFS), the pause pager, and two phone legs (390×844
portrait + 844×390 landscape, real CDP touch): tap-to-start, the pad geometry
in both orientations (fixed stick 140/180 px, ACT/BOMB/POTION chips 65/84 px,
the PAD·STICK type chip), a stick drag that moved the hero, chip taps, the
pause pager. Zero pageerrors on every leg.

found: 1 — the phone ACT-hold bow draw (top gap, bullet above; build owed,
root cause not inside the probe budget). Ruled out here so round 25 does not
re-hunt them: the cave water law HOLDS (rend.water() on d1-e0: warm tint
#8a6a44, sheen null, glints 0 — round 23's fix is live; the bright cyan slab
that catches the eye at the dungeon mouth is the `<` exit-portal glyph, not
water); the death card's delay is the #9311 rise window (RISE_AFTER = 90 ticks
— a shot taken 1.6 s after death is pre-card by law, not a dead end); the
shop buy path (select/buy/close all live on real keys); the pause pager's
journey map and its four pages; ASHFELL, the spire and the cliffs read per the
look page (the snowline's dead-wood skirt and snow flecks are there); the
sword tap-slash arc (state().arc live at +60 ms on desktop); the BOMB and
POTION chips on touch (rounds 20-22 gates stand).

Driver lessons for round 25: (1) ATTRACT swallows the first key as start —
setup hooks (setEmbers/give/goto) must run AFTER the game starts or the new
game resets the purse to 0 and the leg judges nothing; (2) a page-context
`import()` of a source module returns a DIFFERENT instance than the app's
module graph — held.x read 0 while the hero walked on the same frame; never
trust an out-of-graph import for holder reads, instrument inside the app;
(3) the slash arc lives 12 ticks (~200 ms) — sampling state().arc at +250 ms
always reads null; sample at +60-80 ms; (4) a goto into a hostile room keeps
its enemies live — a kitless hero dies mid-tour (THE CLIFFS wore hp 1→0 here);
judge dark rooms after giving kit or under a frozen clock; (5) the death leg
needs a hostile room the hero cannot walk out of — ow-40's east exit walks a
wander driver back to town before anything lands a hit.

## Scout notes (SCOUT EMBERWOOD rotation #26, #10576, slot c, 2026-12-24): found: 1

Played as a player would: attract cold load with the seven teach lines cycling
while the proof-route bot walks behind the card; a fresh journey in town on
real keys (8-directional walk, the diagonal reads), the elder audience on real
keys (the smouldering potion lands, POTION x1 in the HUD row), the shop panel
opened at the keeper's live tile and BOUGHT on real keys (EMBERS 500→480 for
the selected row, the world dimming behind the card), a 25-screen goto tour
with a frame per screen (town, fern hollow, the old shrine, ASHFELL's cold
snowline with its dead-wood skirt, THE CLIFFS, both dungeons' rooms, the
spire, the roost), the slash arc caught live at +70ms with the hit-flash on
the foe, blind flail in BRAMBLE HOLLOW I (three cinderlings and a bat killed a
kitless hero in six seconds — the swarm is real), the Maw lair at rest and
under arrow+steel, THE CINDERHAWK's roost at three clocks, and two phone legs
(390x844 portrait + 844x390 landscape, real CDP touch): tap-to-start, the
fixed-stick drag walking the hero east, the ACT chip's 900ms hold charging the
draw cue to fill 1 / locked and the release loosing an arrow (the #10396 law
holds on the chip), the BOMB and POTION chips, the pause button. Zero
pageerrors on every leg.

found: 1 — the trade prompt's lie (top gap, bullet above; built + shipped the
same session). Ruled out by play so round 27 does not re-hunt them: the
lantern-lit stone grid in the dark rooms is the hero's lantern pool reading a
few tiles around him (render.js), not a hazard or a water slab; the green band
over the tuskroot in ASHFELL is its mossy mane sprite, not an HP bar (trash
mobs carry none and bosses neither — the genre's bar); the cave water keeps
its torch law; the wyrm's spined tail plates read in the lair; the snowline
and the cliffs read per the look page; the phone pad geometry and chips hold
in both orientations; the shop panel, its rows and its price law are live.
Driver lessons for round 27: (1) the keeper WANDERS until the hero steps
inside NPC_HALT (44px) — a probe that aims at his map tile from far away aims
at a stale tile; read npcs() live and seat off his live position; (2) the
trade opens on RELEASE (#3148) and only when sim.cool === 0 — a slash's 16-tick
cool eats the next release, so step idle ticks between press legs; (3) the
press's trade rule is TWO tiers (facing tile 14px, plus a 24px any-side catch,
#994) while the prompt was a flat 26px — gate the 24-26 ring and the catch
together, never one alone.

### Scout round 27 (2026-12-24, #10602, slot a)

Played as a player on desktop (1280x720, real keys) and phone (390x844 +
844x390, real CDP touch) against the modeled original and docs/ART.md. Three
driver generations: v1 toured 25 screens clean with every phone leg green
(attract-with-save, stick walk, ACT-bow hold/release, BOMB chip); v1's
desktop control legs then turned out to be driver bugs, not game gaps — the
death block swallows every input until an A-press after RISE_AFTER (90
ticks), so one early death froze the walk chain, burned the bow's Space edge
on the revive (hold stayed 0, release answered as a slash) and ran every
shop leg against a hero that never opened a trade. v3, with safe-town legs
first and ensureAlive between risky ones, landed everything: the keeper's
card on real keys (blade bought 500 -> 350, shield 350 -> 270, the
zero-embers refusal), the colporter's blade gate (heart refused at 350,
bought at 600 with maxHp 3 -> 4, re-buy refused), the elder's gift (potions
0 -> 1) and his repeat hint on the full 320-tick message, the desktop bow
draw (ring fill 1 / locked, release loosed arrows 12 -> 11), the bomb
(3 -> 2), the gale hold (charge swell + gust fx), the walk chain
town -> shrine -> wood -> cliffs -> clifftop through the CINDERSTEP warp
behind the burned face (heart chest + ember crack on top), and the tuskroot
duel (slash/heal/fx all fire; the hero fell at iteration 10 on hp
[3,2,3,3,2,3,2,3,2,1,0] — real difficulty data, not a gap).

found: 1 — the gear column's missing BOW line (top gap, bullet above; built
+ shipped the same session). Ruled out by play so round 28 does not re-hunt
them: ASHFELL is late-game by design — the shrine's north gap is a heart
door (dr-heart) that `blocked()` keeps solid until `flags.emberTaken`, and
the spire's (1,9) warps ride the same req, so a fresh hero dying at the
shrine's wisp line is the vale saying "come back", not a broken exit; the
death overlay's input swallow is the overlay's own law ("TAP, OR PRESS A,
TO RISE AGAIN"); the attract card already carries a prominent CONTINUE LAST
JOURNEY button over PRESS ANY KEY-OR-TAP-TO-BEGIN; the shop's refusal lines
read in their boxed strip under the panel footer (NOT ENOUGH EMBERS, HEART
CONTAINER — HEART UP!, YE ALREADY CARRY ...); the heart row draws hero.max
hearts — a 3-heart read on a bought container was a downscale miscount, the
code and state agree at 4; the shrine's five enemies are the authored
gauntlet (the chain crosses it geared). Driver lessons for round 28:
(1) ensureAlive before ANY control-dependent leg — a dead hero eats input
and every later leg then reads as a game bug; (2) npcs() is screen-local,
goto town before reading it; (3) state() carries no message bubble —
refusal lines need a screenshot, not a poll; (4) CDP taps need >=60ms
holds or the sim's edge decode misses them; (5) openGame shots are 2x —
`sips -Z 640` before review or the context bill is double.

### Scout round 28 (2026-12-24, #10671, slot d)

Played as a player on desktop (1280x720, real keys) against the modeled
original and docs/ART.md, hunting the player-driven win path end to end:
attract cold load (the seven teach lines cycling over the lit diorama), a
fresh journey in town on real keys, then the bosses on real keys — THE MAW
killed in its thorn window (horizontal stand-off slashes, 8->0 hp across two
attempts, boss1), the HEART CONTAINER chest pressed at (4,1) (maxHp 3->4), THE
CINDER WYRM killed on the arrow law (two open-maw volleys staggered it, two
carves finished it, boss2), the EMBER HEART chest pressed at (12,1) (the win
card, CLIMB ASHFELL chip live), and CLIMB ASHFELL on the real N key (play
resumes in the lair, act two armed). Act two: THE HOLLOW KING's first vent
(2,2) sealed on a real-key gale ("THE GUST SEALS THE VENT — THE SPORE THINS"),
and THE CINDERHAWK's roost taps landed (9->7->5->3) with stoop dodges stepping
off the locked line. One phone leg (390x844, real CDP touch): tap-to-start and
the B chip held for the gale charge. Zero pageerrors on every leg.

found: 1 — the Ember Heart card's save-eating (top gap, bullet above; built +
shipped the same session). Ruled out by play so round 29 does not re-hunt them:
the heart door (dr-heart) is walk-passable the moment emberTaken is carried
(blocked() keys off the flag, not doorsOpen) — a driver that steerTo'd the
shrine's top-row tile in a straight line got pinned on the interior wall rows,
not a locked gate; the vent-seal law is proven on vent (2,2) and the
mantle/king legs that followed are driver cascades (one unsealed vent keeps the
mantle whole, and a hero death respawns the boss off-room); the Cinderhawk's
roost-tap and stoop-dodge laws hold (the kill leg ended on a respawned hawk
after stoop deaths — difficulty data, not a gap); the phone B-chip gale did not
re-prove this round on the portrait viewport (driver geometry), while the
desktop gale+seal and the phone ACT/BOMB/POTION chips of rounds 26-27 stand.
Driver lessons for round 29: (1) reset() is the only clean exit from attract —
goto alone leaves the prove-route bot driving the hero through the boss room
(the v2 contamination); (2) revive() caps hp at 3, so a re-goto after death
starts half-dead — give every fight attempt a fresh sim; (3) steerTo is a
straight line and pins on interior walls — path around them or goto to a
doorstep; (4) a 0ms keyboard.press can land between two rAF frames and the
keys-Set poll never sees it — edge-safe taps (down, hold ~90ms, up) for drinks
and revives; (5) the win card resumes act two by BOTH the real N key and the
CLIMB ASHFELL chip — proof both, and check the save survives the card (this
round's gap).

### Scout round 30 (2026-12-24, #10784, slot a): found: 0

Played as a player on desktop (1280x720, real keys) and both phone viewports
against the modeled original and docs/ART.md. Desktop full-route driver v4:
shop open/refusal/B-close, warp swallow, the d1-e0 chest->key->door chain, the
BOMB refusal, locked-door refusals, death->revive, the Maw's closed-maw clank
and contact damage, and the '?' pause freeze/resume — 0 pageerrors on every
leg. The A leg proved end to end on real keys (chest (9,2) -> key -> door
(7,0) -> d1-e1), and the d1-e1 clean room proved its combat on real keys: the
husk down in 3 west-seat slashes with hp intact (round 29's gaze-freeze law is
player-executable — rooted at spawn dist 16.5 with gaze south, the hero west
is a flank), and both bats down on the freeze double-read (two `foes()` reads
~90 ms apart, identical position = frozen), the room fully clear at hp 3.
Phone legs: 390x844 portrait measured with a live DOM probe (tap-to-start on a
real CDP tap, stick walk, A slash arc, B-chip satchel refusal) and 844x390
landscape on free glass (stick, walk, arc); the shots judged vs docs/ART.md —
diorama style intact, the #9183 letterbox, pad band clean. 0 pageerrors.

found: 0 — no player-visible gap survived. Ruled out by play + code so round
31 does not re-hunt them: the husk's back exists and the west seat kills
(3/3, 0 clanks, hp intact); the bat freeze window is reachable and killable on
try 1 (phase `(t+seedOff)%75`, frozen <45, dive 45-75 — the double-read sees
the freeze); door interaction needs a press-into-the-door first (walkTo alone
stops outside the facing-tile range — hold the direction ~420 ms, then face +
tapAct); chests are solid (approach from the tile below, face up); the d1-e1
plate puzzle's intended solve is a three-stage push — row 6 is walled at cols
7-8, so the block (3,6) goes down to row 7, right along row 7, up onto plate
(11,6) — solvable on real keys; `goto` respawns every foe at full hp with a
fresh south gaze (never goto between slashes; it is a disclosed repositioning
convenience, the mechanics stay real keys); and the ember economy is
structurally real (kill = flat 45% ember / 15% heart, grass 30%/tile once, an
ow-00 full clear ~3.6 embers -> ~6-7 min of competent play affords BOMBS x4 at
30) though not live-measured this round (blocked on a non-lethal farm driver).

Driver lessons for round 31 (the open items are driver-side, not game gaps):
(1) bat targeting must read the nearest LIVE bat from `foes()` — a spawn-radius
window false-positives, because a diving bat leaves its spawn ring and a live
bat body-checks the hero unnoticed (every run12/13 death); (2) the block push
needs closed-loop telemetry — `simState`/`__emberwoodTest` expose no block
position, and open-loop holds overshoot (the block advances one tile per
8-tick cool while the hero presses, faster than a hold can meter); the honest
fix is a small DEV-hook `blocks` getter or incremental holds with re-seat
checks, so the B leg (block->plate->switch door->d1-e2), C leg (d1-e2 chests
-> key door->d1-e3) and D leg (Maw sword-only kill; mechanics verified in
run3: clank when closed, contact damage, death->d1-e0) can finally be proven
end to end; (3) combat seat laws: contact damage box |dx|<10.5 && |dy|<11.5,
sword hitbox center +13 px along the facing (14 along / 16 across) -> safe
slash band facing-axis 16-27 with minor <=8 (Maw: 20-30, minor <=16), and any
direction hold >=40 ms also WALKS the hero 1-2 px, so seats budget the drift;
(4) on death: `clearDeath` -> `goto` -> full respawn -> re-run the kills;
(5) ACT fires on release — hold ~90 ms for every in-sim action (slash, talk,
chest, door, bomb, bow).

### Scout round 31 (2026-12-24, #10918, slot d): found: 0

Played as a player on desktop (1280x720, real keys) and both phone viewports
(390x844 with real CDP touch, then 844x390), shots judged vs docs/ART.md.
Desktop leg: attract bot alive (tick +90/1.5 s, 0 pageerrors), START -> town,
the shop card open + "NOT ENOUGH EMBERS" refusal + B-close, the elder's potion
grant then a lore line on the second press (no repeat grant), FERN HOLLOW's five
foe placements and its grass tiles, THE MAW's open/close cycle watched at
distance (OPEN -> closed -> closed -> closed, hp 8 intact), ASHFELL / SPIRE /
HAWKROOST / the CINDERHAWK roost / CLIFFTOP staged with a clean hero between
phases, WATCH on the proven route (banner + TAKE chip + kit HUD, any input
takes over), '?' pause freeze/resume, and death -> "ASH FALLS / TAP, OR PRESS
A, TO RISE AGAIN" -> rise at hp 3 back in town. Phone leg on real CDP touch:
tap-to-start, a stick drag on the base centre walked the hero +98.6 px, and a
held-and-released ACT chip fired the sword arc (sword fx 0->1); the landscape
frame keeps the #9183 letterbox with a clean stick/chip band. Zero pageerrors
on every leg.

found: 0 — no player-visible gap survived. Ruled out by play so round 32 does
not re-hunt them: the town palette is not murky (a mean-luminance probe of a
fixed grass box reads the start frame and the mid-run frame the same within
noise — the "dark town" was a misread of the full-frame shot, not a fade or a
lighting bug); the phone pad is present and playable by default (the stick base
is a 140x140 `touch-none` div bottom-left and the action chips are verb-labelled
DIVs — POTION / BOMB / ACT — so a button-text probe finds no "A" chip and a
touch 100 px above the base moves nothing; neither is a gap); the sprig that
stands on a grass tile is an enemy-guarded resource, not a bug (the contact
damage box is law, round 30's seat laws); the elder's second press is lore by
design; `startWatch` refusing a dead hero is by design.

Driver lessons for round 32 — every failure this round was driver-side, not
game-side: (1) a naive walkTo walks into walls (the town building row pinned it
at 125.9, 84.8 for ten iterations) — path with an in-page BFS over world.js's
static tiles (`window.__w = await import('/retrogames/src/games/Emberwood/world.js')`,
`isSolidTile(tileAt(...))`) and follow it CLOSED-LOOP (re-read the hero's tile
after every 120 ms hold); (2) check the legend before goto — `goto('ow-01', 7, 8)`
drops the hero in the middle of the lake (tile `~` is solid) and every later
read is garbage; (3) door beats need exact tile seating — one tile short and
"up" faces the wall at (8,0), not the door at (7,0) (the press consumed nothing
and the key stayed in the purse); (4) on phone, dump the DOM for the stick base
centre before touching, and hold the ACT chip ~90 ms then release (a 0 ms tap
never fires the release law); (5) reset() between staging phases — a Maw contact
death in one phase poisons every later read (watching=false, hp 0/3) because
`startWatch` refuses a dead hero; (6) judge brightness with numbers, not eyes —
mean RGB of a fixed box via a dependency-free PNG decode settles "is the town
dark" in one run.

### Scout round 32 (2026-12-25, #11066, slot c): found: 2

Played as a player on desktop (1280x720, real keys) and phone (390x844, real
CDP touch). Desktop legs: attract over the live demo; START -> town; the shop
card open + a HELD B close (an instant key press is shorter than one frame, so
the B edge never samples — a driver lesson, not a gap); the elder grant then
the lore line; the town sign read from its seat; tall grass cut (the 30%/tile
ember drop is real in the sim — the probe just did not collect); FERN HOLLOW on
real keys (six swings: sword/hit/die/heart fx all fired, a wisp down, the hero
hurt once); THE MAW's open/close cycle watched at distance (open 1,1,0,0,0,0,0,1);
act-two staging (ASHFELL ASCENT / HOLLOW SPIRE / HAWKROOST / CLIFFTOP) with a
clean hero between phases. Phone: tap-to-start on a real tap, stick drag
+88.4 px, ACT chip hold-then-release fired the sword arc. Zero pageerrors on
every leg.

found: 2. (1) BUILT same session: **the town's signpost spoke in the wrong
order.** The sign graphic is drawn on the `I` tile (render.js), but the shop's
message was keyed to the invisible floor tile (7,2) beside it, and
interactTarget read the keeper's 24px any-direction catch BEFORE the facing
tile — measured live: at (6,1) facing down at the town-centre post the press
opened the trade card (shop true, say bubble unchanged), and the post itself
had no message at all. The fix: the message moves onto the post tile (6,2) and
interactTarget reads the facing tile first (npc, sign, chest, door) with the
hug as the fallback — the sign now reads from all three of its seats, the
facing keeper still trades, and the hug still trades with nothing in front
(#10576's prompt-asks-the-press law untouched). emberwoodcheck pins all five
seats; proved red once by planting the old order (gate 1 read npc:shop).
(2) LOGGED, not built: the messages at (13,3) and (1,8) still answer from
empty floor tiles — no post in front (see the Honest gaps bullet). — SHIPPED
(#11080): floor-keyed signs now wear the `I`-tile post billboard, and the
sweep boarded all 11 floor signs in the registry (the vale's gate signs and
the dungeons' bossHint boards included).

Ruled out by play so round 33 does not re-hunt them: the water's bright rim is
the intended shore foam (#7754/#7862 strips hugging every water/land boundary),
not a selection-box artifact; the desktop C drink key is mapped (KeyC); the
attract's "Y — watch the proven route" is a real key (KeyY); grass cutting
drops (30% ember / 8% heart per fresh tile); the colporter's blade gate
refuses the bladeless press and opens with the blade; the shop card closes on
a held B (the instant-press miss is the driver's, not the game's).

Driver lessons for round 33: (1) an instant key press can be shorter than one
frame — hold every action key >=80 ms or the edge never samples (the B-close
and the bow release both); (2) the shopkeeper's 24px hug band covers the tiles
above and west of the town-centre post — seat legs near the keeper must face
AWAY from him or the trade answers instead; (3) simState carries no pickups
array — collect a drop by walking onto its tile, don't probe for it;
(4) walkTo's BFS must exclude '~' water and 'I' posts: the town-centre post's
south seat is lake.

### Scout round 33 (2026-12-25, #11182, slot d): found: 1

Played as a player on desktop (1280x720, real keys) and both phone viewports
(390x844 portrait + 844x390 landscape, real CDP touch), zero pageerrors on
every leg: cold attract with no save (seven teach lines cycling, no CONTINUE,
the WATCH pill), START into town on a real key, the walk (44.9px east under
a held arrow), the elder's smouldering gift on a real approach plus A
(POTION x1 in the HUD row), the shop panel opened at the keeper's live tile
from a ONE-tile seat (dist 11px, the press an interact not a slash), a
500-ember purse BUYING the potion row (0→1) and a held B closing the card,
the town-centre sign read from its own seat, a grass walk over the town's
tall-grass tiles (no ember drop fell this round — the 30% table, not a gap),
desktop slashes in Fern Hollow (sword fx x4), the death law (d1-e0 kitless:
hp 0 → the ASH FALLS card → A rises at the mouth at 3 hearts), save → reload
→ CONTINUE resuming the saved screen, WATCH seating the proof-route bot
(139.2px of real movement) and any key taking the wheel back, the pause
card's RESUME GAME page, and the shield leg below. Phone: tap-to-start on a
real tap, the fixed stick dragging the hero 81.2px, the ACT chip's 900ms
hold releasing a sword arc, the BOMB chip's empty-satchel refusal line, the
POTION chip on-screen. Six tour frames (the wood, the shrine, ASHFELL's cold
snowline, the spire, the roost, the clifftop) judged against docs/ART.md read
per the look page.

found: 1 — the shield's inverted hemisphere (top gap, bullet above; built +
shipped the same session). Ruled out by play so round 34 does not re-hunt
them: the shop economy (open/buy/close all live on real keys at a one-tile
seat — a two-tile seat sits 29px out, outside the 24px hail, and the press
becomes a slash: driver seating, not a lie); the grass table (drops are
30%/tile and this round's tiles simply did not fall one); the combat seats
(four slashes landed no hits because the driver never set a facing — round
30's arc law stands); the pause card (its DOM gate is RESUME GAME, not the
word PAUSED); the phone chips (they are `[data-vc="a"|"b"|"c"]` divs with a
span label — a text-matched selector finds nothing); and the joust golden-
trace debt on main (4 fails at tick 1 `players.0.rider.flapCd` — present on
a clean origin/main, and goldentracecheck is in no workflow; the emberwood
traces re-derive byte-equal under this fix).

Driver lessons for round 34: (1) a frozen-clock leg must set facing BEFORE
`hold(true)` — dir is applied inside stepSim, so a key held after the freeze
never turns the hero; (2) `fxStats` only moves when the shell loop drains
`sim.fx` between frames — step in chunks with a frame wait between, never in
one synchronous evaluate; (3) a live orb leg needs contamination control:
read hp at the freeze and abort if it is already worn, and check foe distance
at resolution (a tuskroot telegraph or a bat dive reads as the gap); (4) seat
NPCs at `floor(tile/16)+1`, not `round((y+16)/16)` — the round form lands two
tiles off and the press slashes; (5) chip boxes are `[data-vc="a"|"b"|"c"]`,
not text-matched divs; (6) an instant key press is shorter than one frame —
hold every action key ≥80ms (round 32's law, re-confirmed).

## Scout notes (SCOUT EMBERWOOD rotation #35, #11419, slot c, 2026-12-26): found: 1

Played as a player on desktop (1280x720, real keys) and both phone viewports
(390x844 + 844x390, real CDP touch), zero pageerrors on every leg: cold
attract with no save (the demo tick advancing under the card, seven teach
lines), a fresh journey in town on real keys (73.9 px east walk), the shop
panel opened at the keeper's live tile with the 0-ember refusal in the panel's
own words and a held-B close, the elder's smouldering gift (POTION x1 in the
HUD row), Fern Hollow combat on real keys (five species live, sword/hit/die/
dust fx all firing), BRAMBLE HOLLOW I under the lantern pool, THE MAW and THE
CINDER WYRM at rest, a kitless death in the hollow and the rise at the town
mouth, the pause pager, WATCH seating the proof route and any input taking the
wheel back. Phone: tap-to-start, stick drags (73.9 / 75.4 px), the ACT chip's
held draw charging to lock and loosing an arrow on release (12 -> 11), the
BOMB chip spending a bomb, the POTION chip on-screen, the PAUSE pager in both
orientations.

found: 1 — the drop on solid ground (top gap, bullet above; built + shipped
the same session). Ruled out by play + proof so round 36 does not re-hunt
them: (1) the heart resting in a Fern Hollow pond in the scout's own combat
frame was the goto seat — the driver's convenience placed the hero in the
lake (round 22's law) — and the drift law re-confirms why hero-seat kills are
safe: a wisp always drifts toward the hero, so a kill at the hero's seat seeds
within magnet reach; the lost seat is the arc's FAR edge over water, which the
seat sweep proves (kills at +24..26 px drop 21.8-23.8 px out, uncollected at
hurt hp) and the fix closes; (2) the arrow route across a lake does not exist:
projectiles stop at any solid tile ('~' included, the 'thunk'), so an arrow
cannot carry a kill mid-lake; (3) the shop dim gate, the elder's adjacency
radius, the death-card rise window and the pause pager all read as law on real
input — the desktop pause "gap" was the driver pressing '?' twice (open then
close before the shot).

Driver lessons for round 36: (1) a release tick must drop aHeld with it —
padToInput's aReleased is `!pad.a && prev.a`; passing aHeld true alongside
aReleased routes the tick through the hold branch and the slash never fires
(the proof's first two runs read as a dead sim); (2) tileAt takes the SCREENS
object, not the id; (3) a reach-shaped wound is cheap to judge by seat sweep:
sweep offsets, slash, walk the hero at the drop, read min distance against the
magnet — one Node run settles it before any issue is filed; (4) the slash arc's
reach ends near +25 px from the hero's center (hitbox +13 along, ±7 by ±8
across vs a 10 px foe), so over-water seats at the arc's edge exist from about
+20 px.

## Scout notes (SCOUT EMBERWOOD rotation #37, #11533, slot c, 2026-12-26): found: 0

Played as a player on desktop (1280x720, real keys) and both phone viewports
(390x844 + 844x390, trusted CDP touch) across ten drivers (v1-v6, three
probes, phone x2): a fresh journey (attract + teach lines, town walk, the
shop's whole menu with the blade bought and the heart container traded at the
colporter's live tile, the elder's gift), the Maw's open/closed window, THE
CINDER WYRM staggered with arrows and carved down inside the stagger window,
death and the rise at the card, the pause pager, WATCH from a clean state on
the key and on the pill with a takeover; the whole ACT TWO on real keys — the
win card's own CLIMB ASHFELL chip (which resumes in place, the #10671 law),
the ASHFELL sign read from a legal seat, the warp into HOLLOW SPIRE I, the key
chest and key door, the Gale Charm chest, both gust switches, a sealed spore
vent, the push-block plate, and the Hollow King's law live (steel clanks the
wrapped mantle; the gale clanks "SEAL THE SPORE VENTS FIRST" while a vent
breathes; the seal-first strip takes the mantle layer by layer — the bare
core's fall and the dawn card stay emberwoodcheck's king gate, which pins
mantle 3, the clank, the vent gate, the three-gust strip and "the bare core
falls to the Ember Blade"); DUNGEON 4 the long way — THE CLIFFS west of THE
WOOD, the burned face holding a stepless hero (row 2 keeps him at tileY 3) and
yielding to the CINDERSTEP up to the clifftop, HAWKROOST I-IV (key chests, the
arrow switch, the cinderstep crack, the heart chest, both key doors), and THE
CINDERHAWK proved by a settled-swing probe (three sword taps on a seated hawk:
9->8->7->6, all seated) and a 9s state timeline (rest -> SCREECH -> STOOP down
the locked line -> glide -> next perch, 33 state changes, on cadence); phone:
tap-to-start, stick drag (66.7 px), the ACT chip's tap slash and held draw
with the release loose (10->9 arrows), the BOMB chip, the POTION chip's refusal
at full health and its heal when wounded (potions 3->2, hp 2->3), the pause
pager in both orientations, and the gale on a held BOMB chip (galecharge 0->1,
gust 0->1).

found: 0 — every surface a player touches reads and works at play distance;
the written Honest-gaps list stays spent (36 rounds). The four anomalies this
round's drivers threw all died to probes, recorded so round 38 does not
re-hunt them: (1) the ASHFELL sign "unreadable" (round-37 v2/v3) was the
driver's seat — goto lands the hero a few px off the tile's centre and one
seat landed the hero ON the sign's own tile, so the down-facing press read row
10; from (7,9) facing left the sign answers in its own words; (2) the first
chest press after a screen entry reading keys=0 (v4 ch-40, v5 ch-3a) was a
settle race — the probe seats (12,3), faces (12,2) at 20.0 px and the press
opens the chest first try (keys 0->1, and d4-0's 1->2); (3) the CINDERHAWK's
1-hit-in-50-iterations fight record (v4) was driver timing — the perch law
answers three clean sword taps on a seated hawk and the screech/stoop cycle
fires on cadence; (4) WATCH reading false from a clean state (v5) was the door
transition under the tap — the key and the HUD pill both seat the prover in
town and in the king's room, and any driving key takes the wheel back; and
(5) the phone's dead POTION/gale beats (phone leg 1) were the driver: the
potion refuses at full health (law, no waste) and the phone act-two road is
the ember card's own CLIMB ASHFELL chip, not the F1 panel's button.

One dev-tooling wound shipped instead of a gap: the DebugKit F1 panel's live
state line was dead in every dev session — Emberwood handed mountDbg the raw
`simState(sim)` object where the 120 ms poller joins strings, so the first
tick with the panel open threw `getState(...).join is not a function` and the
body stayed blank (five TypeErrors per session, F1 never opened). The panel
now wears the array-of-strings contract the other pilots use (four state
lines: tick/screen/hp/embers, death/win/shop/watch, satchel, kit) — proved
live with the panel open: four lines, zero pageerrors.

Driver lessons for round 38: (1) goto lands the hero ~0-11 px off the tile
centre and once a whole row — seat signs and chests one row BELOW the target
and read the facing tile from heroPos(), never from the requested seat; (2)
after any goto or warp, settle >=250 ms before a press (the 200 ms settle
lost the chest twice); (3) a moving boss needs a state-gated fight loop:
sample st/charging/rest before every swing and back off on real keys during
telegraph and stoop, never a static seat sweep — and remember any death
re-seeds the room (a fresh king at mantle 3), so a blind driver never
accumulates strips on one boss; (4) the ember card resumes in place by design
(#10671) — the chip's "CLIMB ASHFELL" names the north gate, not a teleport;
(5) the phone's act-two road and the potion chip both answer trusted touch —
test them with the hero wounded and the card on screen, not at full health on
attract.

## Scout notes (SCOUT EMBERWOOD rotation #38, #11587, slot d, 2026-12-26): found: 3

Played as a player on desktop (1280x720, real keys) across four legs and the
phone at 390x844 on trusted CDP touch: attract with its teach lines and WATCH
button; the town stroll; the shop opened by talking to the wandering shopkeep
(the card's cursor row, buy-at-zero-embers and leave); the pause pager's four
pages end to end; north through the tree gap into THE OLD SHRINE, west into
THE WOOD and a state-gated fight that took two hearts of contact damage; phone
tap-to-start, a stick drag off the fixed bottom-left ring (136,108 -> 226,21)
and ACT chip taps. Zero pageerrors on every leg.

found: 3 — two built in-session: (1) the dungeon mouths wore nothing but their
flat charcoal tile and read as shadow, hiding dungeon 1 in plain sight — a
stone mouth now frames every warp tile (pale vale stone above ground, warm
emissive rock below per #9644); (2) the shop cursor verb was taught nowhere —
the card footer and the controls page now both name it; (3) the WATCH pill
occludes the playfield's top-left on desktop (logged, not built). The written
Honest-gaps list keeps the WATCH bullet for the ladder; the two built ones
carry SHIPPED/CLOSED markers.

Shell-level, logged not bullet: portrait phones letterbox the 16:11 stage to a
~270px play band between dead margins (the repo-wide scaling pattern,
ArenaArchery #10928 / TEMPEST precedent) — the phone HUD and pad read fine;
the field is just small.

Driver lessons for round 39: (1) the town NPCs WANDER — chase `npcs()` live
seats, never fixed tiles (two legs of this scout talked to air); (2) the stick
ring is bottom-left: touch the ring, not the field, or the drag anchors
nothing; (3) a goto-only leg shows the pad's pre-input ghost — press one real
key before judging chrome; (4) contact damage bites fast (two hearts inside a
second at a cinderling's shoulder) — keep fights state-gated per #10671.

## Polish pass round 2 (#11628, QA gpu3090, 2026-12-26): HUD seat + portrait verdict

**Item 1 — the HUD strip rode the letterbox: SHIPPED.** At 1280x720 the strip
seated at the rail inset (`0.5rem + --rail-w` = x132) while the canvas edge sat
at x157 — the hearts row straddled the black margin seam and the room-name
column overhung the right seam (strip right edge 1148 vs canvas 1124). The
margin-chrome seat was already declined by #11608's measurement (~35px margin
vs a 220px column); fade-while-walking was declined here because the strip
carries health (hearts) — ghosting it while walking would hide damage info,
the exact failure mode #11608's pill note guards against. Instead the canvas
publishes its own edges: a ResizeObserver on the shell + canvas measures
`--cv-l`/`--cv-r` (distance shell-edge → canvas-edge, 0 on full-bleed boxes),
and the strip seats at `max(rail inset, canvas edge + 0.5rem)` per side. Every
fit law publishes itself — desktop `min(100vw, …)` box, #11214 pad-ground fit,
portrait full-bleed — with no duplicated math, and the 0px fallback keeps the
old rail seat before the first measurement. Measured after: strip x165–1115
inside canvas 157–1124 at 1280x720; portrait unchanged (x8, rail law wins on
a 0px canvas edge). `emberwoodcheck` 558/0, `watchpillcheck` 263/263,
`watchphonecheck` 515/515.

**Item 3 — portrait letterbox: NOT REPRODUCED, no change.** The issue (and
round 38's shell-level note) reports the vale letterboxed to a ~270px band at
390x844. Pixel probe via the contract `frame()` hook (never `getContext` on
the live canvas): buffer is 390x844 — full-bleed per #959's camera law
(`viewH = max(BASE_VIEW_H, COVER_W/aspect)`) — and a row-darkness sweep finds
zero black bands ≥12px anywhere in the frame; world pixels run y8→y836. The
"270px band" reading is the dark night sky at the top of the vale, not a dead
margin. The render-buffer aspect is law and the full-bleed camera is doing its
job; a phone-size fit law would only shrink the view. Verdict recorded, no
code change.

## Scout notes (SCOUT EMBERWOOD rotation #39, #11644, slot e, 2026-12-27): found: 1

Played as a player on two live legs. Desktop 1280x720 real keys: attract over
the live demo (tick advancing, demo hero on the full kit), a town stroll against
the geometry (the pond and the roofs stop a straight north walk — the exits are
col 5 and row 5), the shop card OPENED and two buys taken on held A (300 -> 250
embers, arrows + bombs; the row, prices and the cursor footer all read clean),
the elder's potion hand-off dialog, sign reads from seated tiles, the wood stair
mouth from four tiles north (the pale arch reads as a gate — round 38's fix
holds), dungeon 1 entered through the stair warp, a cinderling fought on real
keys, the chest opened with its burst and `KEY x1` in the HUD, and a death whose
A-rise put the hero back at the dungeon entrance with progress kept. Phone
390x844 + 844x390 trusted CDP touch: tap-to-start, stick-ring drag walk, ACT
tap, landscape walk; zero pageerrors everywhere.

**Found 1, built same session:** two of the town's four signposts — (13,3) the
shrine way and (1,8) the colporter — stand on plain walkable floor while the
other two wear solid `I` tiles, so walking up to them seats the hero ON the post
and the facing tile is empty floor beyond: the natural press read nothing
(hero (216,57) on the (13,3) post, dir down, A -> null; a 140 ms face-hold walks
onto the post, a 90 ms tap reads from one tile back). `interactTarget` now reads
the post underfoot as the last word before silence; order laws kept (facing tile
leads, hugging keeper beats the post). `emberwoodcheck` pins both seats, proved
red by removing the line (558/2), green at 560/0.

**Ruled out by play, not filed:** the stair mouth's readability at play distance
(round 38's stone mouths hold); chest feedback (burst + HUD); the shop card and
its verb footer; the phone pad/chips/HUD in both orientations; the death + rise
law (d1-e2 death -> d1-e0 entrance, items and chests kept).

**Inconclusive, not filed:** a bomb planted 18 px from a cinderling left its hp
untouched at +0.9 s — the fuse was not measured, so no claim is standable. One
browser leg showed a town respawn after a dungeon death that `revive()`'s law
contradicts (headless: a d1-e0 death rises at d1-e0); that leg's own mid-loop
revive press muddied the death seat, so nothing player-visible is claimed.

## Scout notes (SCOUT EMBERWOOD rotation #40, #11699, slot c, 2026-12-27): found: 1

Played as a player, five legs, zero pageerrors on every one: desktop 1280x720
real keys (attract over the live demo kit, fresh game in town, walk + sign
press, four slashes and a bomb on the shrine screen's bat/wisp/sprig/cinderling
with contact damage landing 3->1 hp, bow hold at 0 arrows, C at 0 potions,
pause overlay), phone 390x844 and 844x390 trusted CDP touch (tap-to-start,
stick-ring drag walk in both orientations, ACT and BOMB chips). The look legs
held: the portrait margin is #959's declared full-bleed ground, not letterbox
bars, and the workbench skirt rides it — framing was checked against the look
page before any gap was claimed and cleared.

Found 1: **the potion verb answered an empty flask with silence** while the bow
and the satchel answer theirs (`THE BOW NEEDS ARROWS`, `NO BOMBS IN THE
SATCHEL` — the satchel comment states the law: "the press gets an answer before
the player concludes the button broke"). C is the last silent verb, on the pad
whose POTION chip is on-screen at phone size; a hurt player mashing C with an
empty flask could not tell the flask from a broken key. Built same session:
`stepSim` says `NO POTIONS LEFT` on the empty-slot press (90 ticks, spending
nothing); the full-HP sip stays silent and unspent (the rule is untouched);
`emberwoodcheck` 4c pins answer + silent sip + drink, proved red by removing
the line by hand (562/1 at exactly that gate), restored green 563/0.

Ruled out by play, not filed: portrait framing (the margin is #959's declared
ground), bow empty-quiver feedback (the line already rides), consumable counts
(the HUD item row carries them once owned, #10250), sign reads (#11644 holds),
shop card and verb footer (#11587 holds), phone chips/stick both orientations,
attract card. Inconclusive, not filed: a `goto`-spawned leg melted 3 hearts in
~2 s standing inside one foe under held keys — a driver artifact, not a player
seat, and #2491's zero-mercy law pins the exposure anyway.

## Scout notes (SCOUT EMBERWOOD rotation #41, #11818, slot a, 2026-12-27): found: 0

Played as a player, zero pageerrors on every leg: desktop 1280x720 real keys
(attract over the live demo kit, town walk against the geometry, the whole
shop-card loop — browse, held-A buys, the NO EMBERS ENOUGH refusal, the sell
row — the keeper hug-trade at the colporter's live tile, sign reads at all four
posts after a still, the Maw's open/closed window and its lesson signs, d1
entry through the gate warp, the cinderling fight, the chest burst + KEY x1,
death and the A-rise with progress kept, the pause pager, the potion C-press at
empty and at full) and phone 390x844 + 844x390 trusted CDP touch (tap-to-start,
stick-ring drag walk in both orientations, the ACT/BOMB/POTION chips).

Found 0. Every candidate a first pass raised died by play or by code: the "dead
actzone chip" was my own 0 ms synthetic tap (a real thumb holds ≥40 ms, and the
desktop pillar taps land fine); the "A-hold bow line never fires" was a driver
seat (a ≥12-tick hold fires the arrow on every platform, the spiral included);
and the keeper is reachable by design — NPCs are non-solid to the hero
(`blocked()` reads tiles only, never `sim.npcs`) and the `NPC_HALT` 44 px halt
ring stops them near the hero so talk and trade keep working (the hug-trade
proved it live; my chaser failure was the script's own axis-tap stuck on the
tree/pond). Held from prior rounds: sign reads (#11644), shop card + verb
footer (#11587), portrait framing (#959's declared ground), consumable counts
(#10250), the death+rise law.

Not a gap, recorded for the forge: `emberwoodcheck` (#11080) fails
deterministically in full-suite runs (hero y=108.0 — a seat race from prior
chrome beats) and passes in isolation (the shrine text and all four posts read
correctly); a scarf rest-breath timing flake was seen once beside it. The check
is advisory (`MANUAL_CHECKS` — `static` never runs it), so per rule 3 it was
rerun once and left alone; the game's own node sim gate is 283/0.

## Scout notes (SCOUT EMBERWOOD rotation #43, #11996, slot c, 2026-12-27): found: 3

Played as a player, zero pageerrors on every leg. Desktop 1280x720 real keys:
attract over the live vale (the cycling line, the WATCH seat), Space into town,
the north/east walk against the geometry, the water pair 1.4 s apart, the
survey placements across shrine / fern hollow / dungeon entry / Maw lair / Wyrm
lair / cliffs / clifftop / Ashfell, the pause overlay. Phone 390x844 + 844x390
trusted CDP touch: tap-to-start, stick-ring drag walk in both orientations
(hero (136,108) -> (218,26) portrait, -> (224,108) landscape), ACT chip sword,
BOMB chip refusal `NO BOMBS IN THE SATCHEL` read at +150 ms and still at
+550 ms.

Found 3, built 1: the town pond's framed-slab composition (the bullet above —
the look page's named care element read as a picture frame with a sandbar on
it). Logged, not built: the vale's dusk murk and the Wyrm's blob body (the two
open bullets above).

Ruled out by play, not filed: the WATCH pill on the playfield at full opacity —
the hero was idle in every shot and #11608's fade contract returns the pill to
full the moment he stops (walking ghosts it to 25%); the death overlay's
readability ("ASH FALLS / TAP, OR PRESS A, TO RISE AGAIN"); the BOMB chip's
silence — the first two tap reads returned null and a third probe with an
fx-diff and an immediate msg read proved the chip alive (the nulls were
tap-during-settle and read-timing artifacts, not a dead chip); the combat-juice
leg — the duel hook's room carries live foes that killed the hero before the
swing landed (the death overlay is in shot 17), a driver seat per #10671's
state-gate law.

Driver lessons for round 44: (1) a survey `goto` into a hostile room without a
state gate kills the hero mid-survey — the death overlay dims every later shot
and contaminates the light judgment; gate the fight legs or clear the room
first; (2) the duel hook spawns the hero above a 1-hp cinderling in a room with
two more foes and a bat — the swing leg dies of contact damage, not of the
hook; (3) a chip tap read at +120 ms can land during the settle after a stick
drag — read a refusal at +150 ms and again at +550 ms, and diff `fxStats()` to
separate "eaten" from "silent".

## Scout notes (SCOUT EMBERWOOD rotation #44, #12352, slot c, 2026-12-28): found: 0

Played as a player would, end to end, zero pageerrors on every page. Desktop
1280x720 on real keys: attract over the live demo (the seven teaching lines
cycle, the bot hero walks the vale), a fresh journey in town, the elder's first
audience ("THE ELDER PRESSES A SMOULDERING POTION INTO YOUR HAND"), the shop
panel opened from an atomic seat (five rows, the broke buy answered
"NOT ENOUGH EMBERS" in-panel, B leaves), the town-centre post read from one
tile back, an organic held-key west run ow-11 -> ow-01, a real fight in Fern
Hollow (five foes on the roster; the slash kills a sprig; the vale takes the
hero once and the card's A rises him at the town door), survey legs across
shrine / fern hollow / BRAMBLE HOLLOW I / THE MAW / the Wyrm lair / the cliffs
/ the clifftop / ASHFELL / HOLLOW SPIRE II / the Hollow King's lair, the bow's
draw ring locking at the twelfth tick, the gale hold, the WATCH seat and its
takeover, the pause card. Phone 390x844 with trusted CDP touch: tap-to-start,
the stick drag walks ~100 px, the ACT chip slashes (sword fx), a held ACT draws
and the release spends an arrow (#10396's law), the BOMB chip answers
"NO BOMBS IN THE SATCHEL" with an empty satchel, the POTION chip heals a hurt
hero and spends the flask. 844x390 fresh and rotated mid-run: the stick walks
~99 px both ways. **found: 0** — the written list is spent and every surface a
player touches reads and works at play distance.

Ruled out by play, not filed (round 45 does not re-hunt them):

1. A 0 ms synthetic press is invisible to the fixed step — every "dead" verb
   (rise, drink, slash, trade) fired on a 120-250 ms hold; the nulls were the
   driver's clicks, not the game's gates (round 20's law, re-confirmed).
2. Non-atomic NPC approaches — the keeper and the elder stroll; an atomic seat
   plus a faced hold-press opens the shop, fires the gift and reads the post
   on real keys (round 21's law, re-confirmed).
3. The phone BOMB/POTION "silence" — the first probes text-matched the pad-band
   wrapper div, not the chip; exact `data-vc` taps fire the refusal and the
   heal. The potion "spent without healing" was the hero re-hit in Fern Hollow
   inside the read window; hurt-in-the-hollow, drink-in-town heals 1 / spends 1.
4. The landscape stick after a mid-session resize — fresh-landscape and
   rotate-mid-run both walk ~99 px; the one 2.9 px read was a `goto` seated the
   hero one tile west of a solid tree, not a dead stick.
5. A zero gale fx-delta — `fxCounts` never tallied `gust`; the gust rides a
   projectile sprite and an `onFx('gust')` particle burst (render.js), so the
   ledger was the wrong witness.
6. `tailStats` 0 at the Wyrm lair — a death-state artifact; a live hero reads
   20 plates, taper 1.03 -> 0.23, z-shingled head to tip.
7. The dark room's flat slabs — the chest-seat brown rectangle is a lit wall
   top face inside the lantern pool (round 17's note 2, the legend owns it) and
   the town's black-with-orange-rails block is the fence furniture; neither is
   a treasure or a trap misread at play distance, and neither is filed on one
   frame.
8. The hero standing in Fern Hollow's lower lake — a survey `goto` spawns on
   solid tiles by design; `blocked()` owns the water for every moving thing.
9. Fern Hollow's lethality to a fresh kit — adjudicated rounds 17/21 as design
   plus driver seat; death is cheap (rise at the town door, progress kept).
10. The shop's dim gate, the death card's copy, the WATCH pill's fade, the
    portrait workbench ring and the pause card's scrim all hold as shipped.

Driver lessons for round 45: (1) seat the hero on a tile with open ground in
the drag direction before a stick leg — a solid tile east reads as a dead
stick; (2) read a potion heal in safe town, never in the hollow the hero was
hurt in; (3) a fx-delta only proves events the ledger counts — diff the event
bag's own keys or watch the sprite, not `fxStats()`.

## Scout notes (SCOUT EMBERWOOD rotation #45, #12526, slot d, 2026-12-30): found: 0

Played as a player would, zero pageerrors on every page. Desktop 1280x720 on
real keys: attract over the live demo (the tagline cycles, the world clock
advances), a fresh journey in town, an east/north town walk, the (6,2) post
read from its own seat, a wander into ow-10 and a real four-species fight
(bat, wisp, sprig, cinderling) that took hearts and ended in an honest death;
the ASH FALLS card once the 90-tick rise window passed ("TAP, OR PRESS A, TO
RISE AGAIN") and the rise at the dungeon entrance; the pause pager (page 1/5,
swipe or the arrows); the shop card from the keeper's hug seat (five rows, the
cursor verb in the footer, "NOT ENOUGH EMBERS" on a broke buy, B leaves); and
a dungeon-room read of BRAMBLE HOLLOW I (lantern pool, torch posts, the push
block, the door, three foes). Phone 390x844 and 844x390 with trusted CDP
touch: tap-to-start on both, the stick probed two ways — a still touch 60/-90
px off the well centre drifts the hero 0 px, and a centred 100 px drag walks
dx 99 / dy 0 — and the BOMB and POTION chips answering their refusal lines on
a real tap. **found: 0** — the written list is spent and every surface a
player touches reads and answers at play distance.

Ruled out by play, not filed (round 46 does not re-hunt them):

1. The death card's "no respawn" — the rise window: the card exists only
   after 90 ticks (#9311); before it the death burst and the empty hearts are
   the tell, a press inside the window is ignored by design, and a press after
   it rises (hp 3, at the current dungeon's entrance).
2. The PAUSE chip's "dead card" — the pager opens on page 1/5 (RESUME GAME);
   CONTROLS is a later page, and Escape/Slash/Backquote each toggle once (two
   presses read as open-then-close).
3. The shop's "hint instead of card" — the probe sat ON the (6,2) sign post's
   own seat, and #11644's own-post law reads the post underfoot; the keeper's
   hug from (5,2) facing up (facing tile empty, 22.6 px < 24 px) opens the
   card on real keys.
4. The ACT chip's "arc null" — the probe read 400 ms after the tap and the arc
   lives 12 frames; the chips' touch path is proven by the BOMB/POTION
   refusals firing on the same taps.
5. A diagonal stick walk on a straight drag — a collision slide along a solid
   tile, not the stick vector: the still off-centre touch drifts 0 px and the
   centred drag is pure east (round 44's seat lesson, re-confirmed).
6. The portrait island band and the landscape fitted box — shipped verdicts
   (#11628 item 3 with #959's full-bleed law; #9183/#11203's landscape fit),
   not re-hunted.
7. The 0 ms press lesson again: every verb that read "dead" on a synthetic
   click fired on a 90-250 ms hold.

Driver lessons for round 46: (1) the shop seat is (5,2) or (7,2) facing up —
never the (6,2) post's own seat; (2) read the swipe arc within 12 frames of
the slash or gate on `simState().arc` immediately; (3) wait past 1.5 s before
pressing the death card; (4) check the pager's own text, not CONTROLS, when
proving the pause card.

## Scout notes (SCOUT EMBERWOOD rotation #46, #12623, slot c, 2026-12-30): found: 1

Played as a player on desktop 1280x720 real keys and phone 390x844 + 844x390
trusted CDP touch; zero pageerrors on every leg. Surfaces: the shop buy-through
from the keeper hug with the live purse (embers 200 -> 180 -> 150, a potion and
four bombs into the pack); the chest and key-door law from exact seats; the bow
draw ring locking at the twelfth tick and the release spending an arrow on both
legs; bomb cracks in ASHFELL ASCENT and HOLLOW SPIRE II; the ASHFELL warp into
HOLLOW SPIRE I; the goal and bossHint signs read from their own seats; the
tuskroot telegraph cycle (st=6 charge, then rest=31) and an arrow kill; the
wind-rune sw-g1 fired by a gust opening dr3-1; the vent hazard in HOLLOW SPIRE
III — one tile from an open vent, past the entry grace, two hearts gone in
2.6 s; autosave on a screen move and the KeyL continue after a reload (embers
77 restored to ow-10); the pause pager pages 2-4 at portrait height with RESUME
pinned on every page; the phone verbs (stick drag dy=0 with the dir exact, ACT
hold-draw locking the cue and spending an arrow on a fresh page, the BOMB chip,
the POTION refusal "NO POTIONS LEFT" then a full drink at 1/3); death and the
rise at the dungeon entrance; in THE HOLLOW KING the sword clank, the
mantle-holds line and the first mantle strip (3 -> 2) landed, and the
cinderhawk took sword bites while uncharged.

The one gap, fixed by this PR: **the crack chars in ASHFELL ASCENT and HOLLOW
SPIRE II sat one tile off their meta cracks.** The bombable crack box drew on a
walkable floor tile — the hero walked straight through the rendered crack — and
an orphan solid rock stood on the tile the map row marked `C` (ow-20 at (14,8),
d3-e1 at (11,8)), while the real crack had no char and so no solidity. Every
other room in the vale pairs its map char with its meta crack; these two did
not. The rows now read `vaaaaaaaaavvvCav` and `#.....##.....C.#`, and a probe
proved the law on both seats: the crack tile is solid until its meta crack
opens, walkable once it opens, and the orphan tile is open floor.

Ruled out for round 47 (new, not on round 45's list):

1. The ACT arc reading null mid-hold — the slash fires on the RELEASE edge
   (mid-hold null on a 70 ms tap and a 300 ms hold alike; arc frames 4-5 after
   release). The phone ACT tap and every late read of the family are this law.
2. An open door transitions on the step-on; a closed door spends its press
   first (the key door eats a key and opens on the press, the walk-through
   transitions) — pressing then reading the screen reads the wrong side.
3. The crack's ember reveal is a scatter pickup, not an instant grant — the
   same seat read 0 at +1.1 s on one run and 30 on another; sweep the scatter.
4. The vent breath is lethal at one tile past the grace — the hazard law holds,
   and the entry grace re-arms on spawn and on continue.
5. The lit-floor lattice in the dark spire rooms is the lit floor texture, not
   a debug lattice or a hazard tile.
6. The pager carries four pages at portrait height, not five; › no-ops on the
   last page and RESUME stays pinned.
7. The Hollow King mantle chain is half-proven: the teach reads land from the
   player side (steel clanks with "CINDER MANTLE — LOOSE THE WIND TO STRIP IT";
   a gust at the mantled king answers "THE MANTLE HOLDS — SEAL THE SPORE
   VENTS FIRST"), both lair vents seal by gust, and the first gust strips
   3 -> 2. The chain to the bare core and the Dawn Heart chest was not
   completed: after the first strip the king drifts off the gust's column (the
   gust seat must follow his x, not only his y) and the hero dies every ~4
   rounds at close range. The cinderhawk took its first sword bites on the same
   read (hp 9 -> 7 while uncharged).

Driver lessons for round 47: (1) a seated phase inside an enemy's walk line
eats contact damage — keep alive (rise plus a drink) between beats, or seat
three tiles out and fight at arrow range; (2) a door gate must walk through
before it reads the screen; (3) read `progress.*` (chests, doors, switches,
ventsOff), never `msg` — messages expire in under a second; (4) goto-seat every
interaction, then face and press at 180 ms; (5) a crack seat is the open tile
above the map `C`, faced down.

## Scout notes (SCOUT EMBERWOOD rotation #47, #12738, slot e, 2026-12-30): found: 0

Played as a player on desktop 1280x720 real keys and phone 390x844 + 844x390
trusted CDP touch; zero pageerrors on every leg. Surfaces: the attract over the
live demo and a fresh journey in town; the town walk, the (6,2) post read from
its own seat, the north walk into ow-10 and the pause pager (1/5 RESUME GAME);
the Hollow King lair end to end (below); death and the rise — the ASH FALLS
card only past the 90-tick window and a 90-250 ms press rising at the dungeon
entrance with progress kept (round 45's law, re-confirmed); the shop trade from
the (5,2) hug seat (keeper at 20 px < the 24 px band, face up, A opens the
card), the arrows buy (embers 400 -> 380, arrows 0 -> 10) and B leaving; and
the phone verbs on both orientations — the pad up at portrait (vcpad 212 px),
the fixed-stick drag walking the hero (x 120 -> 177) on portrait and
landscape alike, the BOMB chip loosing a bomb on a real tap (3 -> 2), the ACT
hold charging the draw ring to its lock (fill 1.00) and the release spending
an arrow (12 -> 11). **found: 0** — the written list is spent, and the one
thread round 46 left open is now closed from the player side.

**Round 46 item 7 CLOSED — the full Hollow King chain, player-side.** Eight
driver attempts; the winning run (prepared kit: gale + blade + bombs + potions,
what the vale sells) completed every stage with the teach lines firing:

1. Both lair vents seal by gust from their seats — (3,2) face-west and (12,2)
   face-east, hold KeyX 320 ms and release — "THE GUST SEALS THE VENT — THE
   SPORE THINS" each time, and the HUD chip reads VENTS BREATHING x2.
2. The mantle strips in three gusts — 3 -> 2 -> 1 -> 0 — with "A LAYER OF
   CINDER PEELS AWAY" per layer and "THE MANTLE FALLS — THE CORE IS BARE!".
   The cast discipline that lands it: cast in the king's 50-tick rest (he is
   still), from the 55-90 px band, with loose row alignment (|dy| <= 16 — the
   strip radius is 20 px). Round 46's "the gust seat must follow his x" is
   this law.
3. The bare core falls to the blade in rest windows (10 -> 8 -> 6 -> 4 -> 2)
   and at hp <= 5 the king summons two cinder pods at +-14 px; the bomb wave
   answers them — 30 px blast, 3 dmg to trash (pods are hp 2, one-shot), 2 to
   the boss, no friendly fire — and the second wave ends him: boss3 = true.
4. The Dawn Heart chest (7,1) reads from the (7,2) seat faced up (the 28.8 px
   range): dawnheart = true, win = true, and the end screen reads DAWN OVER
   EMBERWOOD — "The Hollow King is ash, and the Dawn Heart rises. The vale is
   free."

The fight is hard but fair, and every death across the eight attempts was a
driver flaw, never a mechanics unfairness: gale alone cannot damage the core
(it strips the mantle, then the player leaves by the (1,9) warp — an
exploration gate, the vale's law); a blade-only player also wins (blade 2 dmg
one-shots the hp-2 pods); potions are full heals; the charge locks at
wind-up end and a committed perpendicular dodge through wind-up + charge
(~1.07 s) always whiffs unless the hero is cornered against a wall.

Ruled out for round 48 (new, not on rounds 45/46's lists):

1. The king's "glue" at contact range — he sits at 9-24 px through retreats,
   but his approach is 0.72 px/tick against the hero's 1.45: the hero outruns
   him on any open axis, and the charge (2.3 px/tick) locks at wind-up end at
   dist+43 px, so a committed perpendicular dodge escapes it. Standard boss
   kite law, not a stuck enemy.
2. The pod wave as an attrition wall — bombs and blade alike one-shot the
   hp-2 pods; a driver that ignores the adds reads as unfair, a player who
   sweeps them does not.
3. The chest "not opening" after boss3 — the gate is the live `after: 'boss3'`
   flag and works the moment the king falls; a failed read was a driver that
   never reached the seat (walk budget), not the game.
4. The mantle teach — the chain is complete and legible: steel clanks with
   "CINDER MANTLE — LOOSE THE WIND TO STRIP IT", a gust while vents breathe
   answers "THE MANTLE HOLDS — SEAL THE SPORE VENTS FIRST", each peel has its
   line, and the regrow (every 300 ticks) only runs while a vent breathes.
   Nothing here is unlearnable at play distance.
5. The town water (cols 6-8, rows 3-4) blocking a straight north walk — level
   design with a column-5/9 detour; the east-margin close is #7294's shipped
   verdict, not re-hunted.
6. The 0 ms press lesson a third time: three synthetic down+up presses were
   swallowed between ticks at the shop (the fourth fired on alignment luck),
   while every 90-250 ms hold fired first try. Rounds 45/46's law stands.

Driver lessons for round 48: (1) every press is a 90-250 ms hold — a 0 ms
synthetic tap is swallowed by the tick sampler; (2) the phone move surface is
`[data-vc="fixedstick"]` (ring + knob) in BOTH orientations, not the floating
`[data-vc="stick"]` — Emberwood renders the fixed stick, chips are a/b/c
(ACT/BOMB/POTION); (3) the king discipline that wins: rest-window casts at
55-90 px with |dy| <= 16, wall-aware perpendicular dodge (lair walkable box
x[24,232] y[24,152]) committed 950 ms through every wind-up, drinks taken in
rest (full heals), head-on retreat below 29 px lock distance is caught;
(4) bombs are a short KeyX tap (the gale conversion needs the >=12-tick hold);
(5) the keeper's npc id is `shop`, and `npcs()` gives his live tile — the (5,2)
seat catches his (5,1)/(6,1) wander tiles inside the 24 px hug band; (6) an
evaluate-heavy driver can freeze the frame it is reading — the attempt-1 "world
freeze" (king `charging=21` constant ~4 s) was the driver's own artifact, the
tick ledger showed the world stepping healthily the whole time; correlate a
freeze with the hero-death window and never chase it.

## Scout notes (SCOUT EMBERWOOD rotation #48, #12779, slot d, 2026-12-31): found: 0

Played as a player. Desktop 1280x720 real keys: the attract dwell over the live
demo (tick 0 -> 251, seven teaching lines cycling), a fresh journey in town and
the town walk with the pause pager; then the three boss duels end to end on real
keys with a prepared kit — the Maw's open-window bites (8 -> 6 -> 4 in the first
eight seconds, then the closed charge punishes standing in it), the Wyrm's
arrow-while-open stagger chain ("THE WYRM STAGGERS — ITS CORE IS BARE!" and
blade biting the bare core 6 -> 4), and the Cinderhawk dead at 24.7 s / 7
slashes with the hero at 2/3 on the perch window plus the step-off-the-line
dodge; the act-two overworld ASHFELL ASCENT and HOLLOW SPIRE I walked on real
keys; the save/continue flow (autosave on screen change, reload, KeyL resumes
the last live save); the win cards (the ember-heart card carries the tappable
CLIMB ASHFELL button and the plain "PRESS N TO CLIMB — ANY OTHER KEY ENDS THE
TALE" line, the dawn card answers a tap); and phone 390x844 + 844x390 trusted
CDP touch (tap-to-start, the fixed-stick drag walk x 136 -> 218, the BOMB chip
tap 3 -> 2, the ACT hold locking the draw ring to fill 1.00 and the release
spending an arrow three runs straight); and dungeon 1 on foot — the vale warp
into BRAMBLE HOLLOW I, the chest key at (9,2) read from its own seat, the key
door at (7,0) unlocked and stepped through into BRAMBLE HOLLOW II, where the
plate ring, the bomb crack and the push block all read at a glance (the push
line itself — up 1, east 8 on row 5 around the (7-8,6) rock, down 1 onto the
plate — ended in a driver death to the room's bats, a contact-law flaw of the
blind walker, not of the puzzle). Zero pageerrors on every leg.
**found: 0** — every thread this round pulled ended in a shipped law or a
driver flaw:

Ruled out for round 49 (new, not on rounds 45-47's lists):

1. The phone bow release as a dead verb — a leg read showed arrows 5 -> 5 after
   a locked draw; a three-run probe spent an arrow on every release (9 -> 8 -> 7
   -> 6) on both the ACT chip and desktop Space. The leg read was the driver's
   (the kit landed after the hold began), not the game's.
2. Continue resuming the wrong screen — the mismatch is the death stop: the sim
   does not step while the death card is up, so a screen change during death
   writes no save and KeyL resumes the last LIVE save. A player who closes the
   browser on the death card retries the fight with full hearts; kind, not a bug.
3. The win card wording — it branches on winKind: the ember-heart card says the
   Wyrm is ash and the north gate stands open, with the CLIMB ASHFELL button and
   the N hint; the dawn card is the DAWN OVER EMBERWOOD copy. No misdisplay.
4. ASHFELL's lethality to a sword-only hero — act two is heart-gated; a player
   arrives with the vale's mid kit. Four spore foes killing a blind sword-only
   walk is the gate working, not a feel problem.
5. The Maw's bite gap and the Wyrm/Hawk contact deaths — driver skill: the
   reflex loop stood in contact range (the staggered Wyrm does not move but
   still hurts on touch; the Hawk stoop is a one-axis charge the lock picks from
   the dominant axis, and a 260 ms step off the minor axis dodges it — proved by
   the kill). The Maw window (#17), the hawk laws (#1623) and the king chain
   (rounds 46-47) stand.

Driver lessons for round 49: (1) leave attract with a real key press BEFORE any
hook goto — a goto under the attract overlay runs behind it and the first key
press (startPlay) wipes the sim, so the duel legs fight the attract bot;
(2) goto does not revive — a dead hero carries into the next room, so reset
between duel legs; (3) the duel set is now proven player-side (Maw window, Wyrm
stagger chain, Hawk perch + dodge, King chain), so re-fight them only with a new
reason; (4) probe a dead verb before filing it — the 900 ms ACT hold locks the
ring and the release spends on touch, 3/3; (5) the landscape and portrait pads
sit clear of the HUD and the legend (no OUTPOST-style overlap), and the stick
zone answers a drag walk in both orientations; (6) the blind BFS walker walks
into trash foes on its route — seat the A press only after a live-state check,
reset before a beat after any death, and hold the door-step direction ~400 ms
(a 150 ms hold lets the hero slide back off the trigger tile before the step
fires).

## Scout notes (SCOUT EMBERWOOD rotation #50, #13062, slot e, 2027-01-01): found: 0

Played as a player. Desktop 1280x720 real keys: the attract dwell over the live
demo (ticks advancing, the teaching line cycling), a fresh journey in town and
the town walk, the keeper's shop card end to end — all five rows dim at a 0-ember
purse with the in-panel NOT ENOUGH EMBERS refusal, then the funded buys on real
A presses (200 -> 170 for BOMBS x4 with bombs 0 -> 4, 170 -> 150 for POTION with
potions 0 -> 1) and B closing the card; the colporter's blade gate (no card and
no trade without the blade); the elder's first-audience potion and hint-only
after; three town signposts read from their own seats (the (1,8) post is the one
that teaches the colporter); a species census across the four vale screens; and
combat samples per family on real keys. Phone 390x844 + 844x390 trusted CDP
touch: canvas tap-to-start (the pad is hidden under the attract, per shell law),
the fixed-stick drag walk (99 px east in portrait), the BOMB chip tap 3 -> 2, the
held ACT chip locking the draw ring (fill 1, locked) and the release spending an
arrow 10 -> 9, and the landscape stick drag walking north; zero pageerrors on
every leg (desktop x4, phone x2).
**found: 0** — every thread this round pulled ended in a shipped law, a tested
design, or a driver flaw:

Ruled out for round 51 (new, not on rounds 45-49's lists):

1. THE BOW NEEDS ARROWS on a bowless hero — a fresh hero holding A >=12 ticks in
   the open field is told so, and it is designed and pinned: #9929's field leg
   asserts the message on the bowless hold and #8444's test is named "says so,
   it does not draw". The hold is the bow's gesture and the line is the teach.
   Not a readability bug.
2. The sprig camo tell's readability — palette adjudication: the hidden sprout
   (#5f8f45) is BRIGHTER than the grass base (#3e7d3a) and matches the brightest
   speckle (#48913f), so the tell is a shape cue (a coherent sprout silhouette
   among random 1x2 speckles), which is how a discoverable ambush tell reads;
   the 34 px pop band is real and survivable (hero 3 -> 1 hearts stepping in).
   Designed camo, not a gap.
3. The purse rate to the EMBER BLADE — slow by design and unflagged by 49
   rounds; bombs and arrows are the progression gates and arrows also come from
   chests, so the 150-ember comfort item is a reward, not a wall.
4. The combat-family misses on browser legs (bat, cinderling, spitter, husk
   front) — driver aim; the pure sim adjudicates the spitter taking sword
   damage, the husk cone clanking from the front and opening at the nape (#10667
   stands), the pod bursting into two gen-1 sparks on death, and the tuskroot
   telegraphing at 30-60 px (idle at <=24 px behind, the gaze cone working).

Driver lessons for round 51: (1) the foes() hook does not expose e.hidden — seat
four tiles out for a hidden-sprig shot (hidden sprigs never move, and a 2-tile
seat is inside the 34 px pop band); (2) screenAt() returns normalized ratios,
not px — multiply by the canvas box before clipping a screenshot; (3) npcs()
returns px — divide by TS before a goto(); (4) a blind walk-farm drags the hero
onto the vale warp stairs into a death spiral — seat the farm away from the warp
or pick foes by hp first; (5) the death card dims the frame — a "hidden sprig"
shot taken after a death is a death card, so check hp before believing a
screenshot.

## Scout notes (SCOUT EMBERWOOD rotation #51, #13193, slot d, 2027-01-01): found: 0

Played as a player. Desktop 1280x720 real keys: the attract dwell over the live
demo (tick 0 -> 104, the teaching line cycling), a fresh journey in town and the
town walk with the pause pager, combat samples on real keys across all eight
species (cinderling, sprig, wisp, pod, spitter, tuskroot and husk felled; the
bat's flyer sine is driver aim), the bow draw ring locking at the twelfth tick
and the release spending an arrow 10 -> 9, the bomb at a crack seat, the potion
refusal at an empty purse, death and the rise at the dungeon entrance with
progress kept, the pause card and its resume, and both boss cycles sampled with
the sim proven stepping — the Maw's thorn window open 6/20 samples at 150 ms,
the Wyrm's 300-tick cycle closed across a 3 s window. Phone 390x844 + 844x390
trusted CDP touch: canvas tap-to-start under the attract-hidden pad, 7/7 chips
in view, the fixed-stick drag walk (99 px east portrait, 23 px north landscape),
the held ACT chip locking the draw ring to fill 1.00 and the release spending an
arrow 10 -> 9; and at player-realistic 150 ms taps the ACT release-edge slash
(arc up f7 at +80 ms), the BOMB chip (3 -> 2) and the POTION chip (consumed and
drunk) all answer. Zero pageerrors on every leg (desktop x2, phone x2).

**found: 0** — every thread this round pulled ended in a shipped law, a tested
design, or a driver flaw:

Ruled out for round 52 (new, not on rounds 45-50's lists):

1. The pause card as a one-way door — the toggle is symmetric and the sim
   proves it: live d=13 ticks/700 ms, frozen d=0 while the card is up, resumed
   d=80 on the second Escape (the catch-up burst after a freeze). The desktop
   leg's all-zero Maw/Wyrm reads were this driver's own unverified pause
   round-trip leaving the sim frozen behind the card, not the game.
2. The Maw's thorn window as dead — it opens on its 220-tick cycle (6/20
   samples at 150 ms); the fight leg's eight slashes at open landed zero bites
   because the loop never re-seated: the Maw drifts 0.35-1.25 px/tick and walks
   off a seat taken seconds earlier. Round 46's goto-seat law and round 48's
   8 -> 6 -> 4 open-window bites stand.
3. The Wyrm's arrow stagger as unreachable — the cycle is 300 ticks with the
   maw open 100 of them, so a 3 s sample can fall wholly inside the closed zone
   (P ~ 2/3) and 24 short tries missed it. Round 48's player-side stagger chain
   ("THE WYRM STAGGERS — ITS CORE IS BARE!") stands.
4. The phone chip verbs as dead at tap speed — the first leg's 70 ms taps sit
   under the repo's own 90-250 ms press floor (rounds 45-47 law); at 150 ms the
   slash, the bomb and the drink all answer on touch.
5. The keeper's shop seat as broken — the greedy walker stalls on the pond
   shore (the water is solid, the detour is cols 5/9) and never reaches the
   hug band, so the A press reads empty air. Round 50's shop buy-through (the
   funded rows, the NOT ENOUGH EMBERS refusal, B-close) stands.

Driver lessons for round 52: (1) verify the sim is stepping (a tick delta)
after any pause round-trip before believing a frozen read; (2) sample an enemy
cycle for at least one full period at >=150 ms — a 300-tick Wyrm cycle needs
~6 s, a 3 s window proves nothing; (3) re-seat every slash — a drifting boss
walks off a stale seat; (4) chip taps are 90-250 ms holds, never 70 ms; (5)
walk the pond detour before seating a town interaction.
