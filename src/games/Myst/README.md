# MYST — Cyan, 1993 (rebuilt in code)

First-person, node-to-node adventure. Every view is a still camera pose in a
live three.js world; travel is a fade, not a walk. Click/tap hot spots, or step
and turn with the arrow keys. No inventory UI, no hints — take notes, as in 1993.

## The look (ART.md rule 1)

- **What the player should remember seeing:** four worlds inside books, each a
  dusk-lit place with one living mechanism breathing in it.
- **Technique:** full 3D at screen resolution (three.js), still camera poses on
  a node graph, every texture, sound and face synthesized in code. No pixels.
- **Palette and light:** the island is dusk — rose sky over a teal sea. Each
  Age owns one sky family and one GROUND family, and the two must never be the
  same hue: green sky over slate-and-moss stone, amber sky over rust iron,
  teal sky over bark-and-moss earth, grey sky over wet dark slate. One warm
  light source per Age carries the frame: the forge breath, the storm flash,
  the cloud bounce, the lantern.
- **Water-first joinery:** the dock reads as built, not cast — shadowed plank
  seams, water-stained pilings, crag crowns breaking the stacks' box skyline
  (#10326 item 3).
- **The beach's wreck answers its caption:** the rotted boat is a hull, not a
  lump — keel line seated in the sand, a raked stem broken short, sternpost
  and transom, frames standing through the rotted planking, tholes for the
  oars and a snapped mast with its spar fallen on the sand (#11021).
- **The cave is a room, not a dome over sea:** a solid rock floor seats every
  spire, boulder and door; the water lives only as the circular pool under the
  fall; a rock skirt closes the shell's hanging rim so the room sits on a base
  (#10326 item 3).
- **Rusted iron carries the landing:** riveted plate courses hug the drum,
  flush iron plates seam the ground, and the furnace mouth on its south face
  breathes onto the frame — amber sky over rust iron, the forge in view (#10326
  item 3).
- **The tower base keeps its bronze promise:** at Mechanical's tower base the
  gear gallery stands dressed — a riveted bronze wall of five sigil slots with
  each gear swelling home as the hand seats it, a cross-braced steel lid that
  swings aside on the switch chain to offer the tower's cog-stamped gear, and a
  wax-seamed niche that opens at five seatings onto MYST's own Descriptive book
  (#10777). The game's voice promised the wall five times over; the eye now gets
  it too.
- **The one thing that gets real care:** the linking book's starfield flight —
  page cover, seam of light, the swirl that pulls you in (#1031/#1035). It is
  the game's signature motion and the one effect drawn better than anything.
- **What it must not look like:** GRIND CITY (street-level 3D with a moving
  avatar and riders) or TIDAL RUSH (open-water racing). Myst is still-camera
  puzzle worlds: no avatar, no travel motion, only weather and mechanisms move.
- **Ours:** the island, the four Ages and the two brothers are our own rebuild
  of Cyan's 1993 places — the brief's names are the bar for feel and depth,
  never a model sheet; every mesh, texture and voice is generated here.

## Engine notes
- `nodes.js` — the node graph: 29 camera poses (island, clock tower, cave,
  cabin, four Ages; Mechanical is a 5-node walkable set: landing, tower base,
  cage, gantry, control room; Selenitic is a 5-node walkable set: landing,
  sounding path, throne chamber, terraces, summit ledge; Channelwood is a
  4-node walkable set: landing, channels, star terrace, observatory;
  Stoneship is a 3-node walkable set: pier, ship's quarterdeck, ridge
  observatory; D'ni is the docks node `dniDocks` — the landing of the good
  flight, round 44) with hot spots.
  A spot with `to:` travels; `act:` runs a puzzle verb; `need:` gates it behind
  a flag; `reveal:` turns an illusion into a lever/door the first time you
  touch it; `visits:` hints the reachability audit about node changes an
  `act:` makes.
- `state.js` — the pure rules machine, `dispatch(state, action)` with zero DOM.
  Gates: palm illusion → tower lever → clock tower → Mechanical; matchbook →
  fireplace burn → Selenitic; star dials → wood door → Channelwood; safe dial
  → Stoneship — and the safe/star/sphere codes are stamped per save (#1005,
  see `codes.js`). Mechanical's switch chain (5 levers, each throws
  its neighbours) unseals the red page on the gantry. The tower: the call lever
  brings the cage down; the cage rides up to the gantry; the cage at the
  landing jams the control-room door, so send it down before the release works;
  inside, the door bangs shut, floor plates hold door/cage only while pressed,
  and the latch lever freezes a pressed plate so you can walk out — the
  original's control-room puzzle. The SPECTATOR sphere shows the other Ages
  through four glass lenses (#1024): each lens is sealed until its Age's book
  is linked — `spectatorViews(s)` reads the `link_<age>` flags, and #1024
  fixed `link_channelwood`, which no route had ever set (the star-panel solve
   now fires `link:channelwood` the way the safe fires `link:stoneship`).
   #1027: the first time you open the sphere with a lens now thawed it fires
   `thaw:<age>` (first-time only, per save; sealed lenses never sing) — the
   soundplan answers with a soft per-Age colour note (`THAW_TONES`, a warm-up
   sweep into each Age's pitch). The panel renders each lens at 2× its
   on-screen size (crisp gear/ship/wheel detail) and stacks them one column
   on phones, two on wider screens. The attract title screen carries the four
   lenses live (all four Ages) as the Spectator shot — the dock tour can never
   reach the sphere itself, which sits behind Mechanical's door.
  Selenitic's chain: six stepping stones ring ascending pitches (biggest =
  lowest, as in the original) — any wrong stone buzzes and resets, the full
  route grinds the cliff gate open; the throne swivels through eight detents
  and only the sun-and-moon detent frames both lights and opens the mountain;
  the summit slot hands over the brass SELENITIC GEAR (one of Mechanical's
  five). Pages red/blue x four Ages; returning pages to
  a book clears its brother's corrupted message line by line; eight pages make
  the WHITE page appear. Freeing a brother requires the white page to exist —
  and then it traps you. Seating the white page flies to D'ni and SETS YOU DOWN
  on its docks: the landing tick wears the node `dniDocks` (round 44 — #12619
  narrated the meeting over a cleared field), and the meeting with Atrus is the
  `atruss` spot's own act, the last step the player takes. Mid-flight the
  meeting is refused exactly as the trap flight refuses everything.
  `solveScript(codes)` is the canonical winning route — the attract tour and the
  harness share it; it reads the save's codes, so it solves any seeded island.
  The ROCKET (#1010): the metal seam in the cave opens only after you read the
  AMATEM observatory note to its reader-plate. Inside the silo: board the
  saddle, throw the ignition, and the loop's `tick` action flies the rest —
  ignite → liftoff → ascent → coast → reentry → splash, `RIDE` holding the
  seconds per stage (~10 s, the original's FMV scaled down). Mid-flight every
  input but the tick is refused (the rocket drives you); the coast stage is
  deliberately, assertedly silent. Splashing down is the fourth ending:
  `surface`, escape. The SELENITIC SOUND-BOOK (tree stump by the landing)
  echoes any of the six stones' true pitches (`echo` action → the same
  `stone:<i>` events the field rings), so the path order is learnable in-world
  like the original's pages. THE STAR-WHEEL (#1014): Channelwood's lock. The
  great wheel carries three concentric rings of five star-symbols (4–8 points);
  clicking a ring turns it one notch (`dial` pad `wheel`, wrapping mod 5) and
  answers with its own weighted clunk. The alignment is stamped per save
  (`codes.wheel`), and the observatory drum above the terrace wears the
  answer — three glowing clue-stars left/crown/right for outer/middle/inner,
  their points this island's, spelled in words on the rim (`starDrum`). When
  the rings stand true, `wheelOpen` grinds the hub aside and the CHANNELWOOD
  linking book inside is the Age's way home (`hubBook` → cave); until then the
  hub cover and the landing return panel both refuse — as in 1993, the last
  Age found keeps its own exit.
- `terrain.js` — the SELENITIC sculpt (#1033): pure `domeHeight(x, z, view)`
  displaces a 400-unit heightfield in `scene.js`; per-view crests, smooth
  falloff (rim/core), a below-sea skirt, and flat carves for the landing pad
  and the sounding corridor. `AGE_GROUND` (#838 item 1) and `ISLAND_GROUND`
  (#838 item 3) carry the same shape per outdoor view of the other Ages and the
  island itself — bed, crest, skirt to sea floor, flats under every path.
- `codes.js` — per-save codes (#1005), the original's per-copy combination
  stamps. One 32-bit seed per fresh game (pin with `?seed=N`; a fresh game
  without a pin draws a new one, so a restart is a new book of Myst).
  mulberry32 derives: safe = 3 digits 1-9, star = permutation of sizes 1-4,
  sphere = permutation of the four posts, wheel = three distinct notch positions
  0–4 for the star-wheel's outer/middle/inner rings (#1014). Clues stay in-world: Atrus's shelf
  note spells the safe digits in words, the cave dome grows four stars whose
  SIZE rank is the star code (rebuilt by `updateTrueStars` on every seed
  change), the sphere's posts sing the seeded ring order (`sing:<code>`
  event → soundplan), and the observatory drum wears the wheel's seeded
  point-counts (rebuilt by `updateWheel`). Same seed, same island; different
  seed, different lock.
- `save.js` — the expedition notebook (#7193): the seed notebook (#1008) kept
  the island; this keeps the EXPEDITION. The 1993 original held a copy's
  progress for the lifetime of its SAVE FILE — ours held only the locks, and a
  reload erased the walk. `serialize` snapshots the live state minus the
  moment's fields (a leap in flight, a parked trap fate, open panels — the
  node already swapped under the cover, so a resumed leap lands where it was
  headed; a ride in flight re-boards at the silo, while `seated` and a reached
  `ending` are the expedition's own), over an injectable storage — DOM-free by
  state.js's law, so `mystcheck` drives it in Node. `loadExpedition` validates:
  corrupt JSON, an unknown node, or codes that do not ride the seed (#1005) is
  no save. `index.jsx` persists the live state off the sim clock, throttled to
  one write per ~0.4 s of world time, and NEVER during attract (the tour
  dispatches real clicks on `gs` that must not leak into the save);
  `startPlay` resumes a valid save for THIS island — the `?seed=` pin beats the
  notebook (#1008), so it beats the save too — anchors the save on the first
  tick, and lands a resumed `ending` on the fate screen. `restart` re-casts a
  new island and re-saves it (#1008's post-ending law, on the notebook), and
  the DEV `fresh` hook re-anchors too. A blocked store (private mode) degrades
  to per-visit play, exactly like the seed notebook. `mystcheck` proves the
  round-trip, the moment-stripping, the seed law, the corruption and
  degradation laws, and the watcher's junction from a resumed state.
- `scene.js` — builds all 28 views as sibling groups spaced `GAP` apart on X;
  the camera teleports. Conventions: a node's camera faces world +z at
  `yaw 0`; spot bearings are relative degrees from there. Sea, fire, gears,
  waterfall offsets, steam and the illusion palm animate on every frame;
  Mechanical's mechanisms (cage on rails, jamming door, depressible plates,
  latch lever, gear seal) and Selenitic's (stones sinking when rung, cliff
  gate slab, swiveling throne, sun disc appearing only at the alignment,
  mountain door, gear lifting from its slot) are driven live from `state`
   via `updateMech` (the Channelwood sluice gate, channel water and float ride `chanFlood`).
   Stoneship (#996) is three sibling views — pier, quarterdeck (the bare mast is the
   landmark) and the ridge dome — joined by free `to:` travel. Since #7963 both hulls
   come from one `mooredHull()` builder: the quarterdeck's is tagged (`userData.ship`)
   and rides `shipFloat` (see the sea.js notes below), the pier's is untagged and sits
   moored-still beyond the coast bar so the ship reads from the dock.
   The star-wheel (#1014) is one `wheelAssembly` built twice (landing + terrace):
   three symbol rings riding `state.wheelDial` (`chanRing0..2`, shortest way
   round), a bronze mark at the crown, and a hub cover that slides clear on
   `wheelOpen` (`chanHub`) to lay the linking book bare; the observatory drum
   wears the seeded clue-stars (`clueStar`, rebuilt by `updateWheel`). Views face +z: put what the caption promises at
   greater z than the camera, and check the moon's ray — corridor walls,
   lintels and buttresses silently eat it.
- `visions.js` — the SPECTATOR's age-visions (#1024): a circular glass pane painted on a 2D canvas per Age — green storm + dome + sounding rings + a
  timed lightning flash (Selenitic), teal swell + low sun + rocking ship
  (Stoneship), forge glow + two meshed gears + rising sparks (Mechanical),
  drifting cloud banks + falls + the star-wheel in silhouette (Channelwood).
   Every pixel is a pure function of world time `t` — no `Math.random` — and an
   unlinked age draws a grey sealed churn instead. `mystcheck` replays the
   painter through a recording ctx stub: same instant must paint the same
   picture, two instants must differ, sealed must never equal open. #1027
   widens the sealed-vs-dim-storm gap so the two read apart on a low-quality
   phone screen: the sealed pane drops to a near-black neutral floor while the
   dim Selenitic keeps a clear green floor (a brighter, greener at-rest sky),
   and the Selenitic lightning stays a brief 160 ms window of its 6.4 s cycle —
   its flash colour lives only in the Selenitic painter so no second lens
    strobes in step. #9251 item 4 gives phones the readable lens: below `sm`
    `.myst-lens` fills its column (capped 320 px, 4:3) and the paint loop
    follows the on-screen width at 2× backing, so the #1027 crispness law
    holds at any pane size. #838 item 7 grows the dome: a fifth pane of MYST itself at
   dusk (stars, the low moon, the clock tower slim on the ridge with its one
   breathing warm dial, the jade dome-crag across the bay — the sea.js landmark
   laws painted small), live from the first opening because you stand on it;
   and the two brothers' portraits (`drawPortrait`), painted in link.js's trap
   colours, their static healing two tears per page returned to the right book
   and the face resolving calm at 4/4 (`portraitViews` in state.js carries the
   count — the paintings heal, they free nobody).
- `sea.js` — the sea wears each Age (#838 item 2): `SEA_VIEWS` per sea view
  carries its water level, multiply-tint colour, swell amplitude and texture
  drift; `seaSwell(x, z, t, view)` is a deterministic three-sine swell bounded
  by the view's amplitude (no `Math.random`); `foamAt`/`foamLine` hug the
  coast — foam exists exactly where the sculpted ground (and its RAW, uncarved
  form, `terrain.groundRaw`) meets the view's own waterline, never on a dry
  carved pad, never on open water. Hue laws ride the original's light: dusk
  amber island, green-dominant Selenitic, teal Stoneship ocean (the biggest
  swell), moss-dark glass Channelwood. `dressSea` in `scene.js` applies it all:
  colours and heaves every sea plane, drifts its texture, and seats up to 64
  foam puffs that ride the swell and breathe on their own phases. Mechanical
  has no entry — its forge floor stays dry.
- `sea.js` item 5 — the horizon is not empty: past the mirror edge the water
  wears the sky. `cloudMirror(x, z, t, view)` is deterministic broken cotton —
  a squared product of two long sine banks drifting at a slow fraction of the
  texture drift — zero inside the mirror band so the items 2/3 shoreline is
  untouched, and `cloudTint(view)` picks the per-sky cloud colour (`SKY_CLOUD`:
  dusk rose, Selenitic pale jade, Atlantic silver-grey, Channelwood cloud-floor
  white). `dressSea` paints it into the deep-ladder vertex colours every frame,
  lifting the mirror band toward the sky where the banks sit. `ISLE_LAW` names
  the land-bearing skies — the island's dusk views frame their bay with three
  dark headlands of Myst's own coast, Stoneship's Atlantic carries two low far
  islands; a sky absent from the table keeps its own horizon (Selenitic's dome,
  Channelwood's clouds, Mechanical's stone). `islesFor(view)` answers the
  silhouettes and `dressSea` seats them half-sunk domes on the view's own
  waterline, inside the fog's reach (`ISL_LIMIT`) so haze dresses them, not
  erases them. All deterministic — hash-born, no `Math.random`.
- `storm.js` — SELENITIC storms LIVE (#838 item 8): pure `stormFlash(t, view)`
  answers the caldera's lightning — a 6.4 s clock (the exact cycle visions.js
  paints in the Spectator lens, so the pane and the Age share one storm), a
  160 ms main stroke decaying from full, lifted mid-decay by a weaker second
  strike (the original's doubles), clamped to 0..1. The law is Selenitic-only:
  `STORM_VIEWS` is exactly the five sel* nodes — the island's dusk, the
  Atlantic, the cloud floor and the forge never flicker — and all five share
  one clock, so the whole Age lights at once. `skyGain`/`seaGain` say what the
  flash does: `dressSea`'s sibling `dressStorm` in `scene.js` drives the sky
  dome past white (tone-mapped light, not an overlay) and catches the sea's
  emissive in the same pale jade; `index.jsx` lifts the sun past its Age value
  and lerps the fog toward `STORM_COL` for the strike, restoring
  `sunBaseI`/`fogBase` exactly when the dark returns. Thunder is the storm's
  own voice (`thunderCues` in soundplan): a raw crack, then a 2.2 s rumble at
  110 Hz — an octave under the sea's 220 Hz surf wash and louder than any
  swell — parked at `STORM.rumbleDelay` (1.7 s) on the sim clock by the loop's
  own rising-edge watch: you see the strike, then the rocks answer.
- `link.js` — the LINKING BOOKS (#1031): touching an Age's book no longer cuts.
  The page cover rushes up (Age ink + double-rule border), a seam of light
  opens across it, and a stable starfield wheels outward on a slow swirl until
  the destination resolves — `LINK_TICKS` (175 ≈ 2.9 s) of flight, drained by
  the loop's own `tick`. Six touch-points link (`linkingBook(node, id)`):
  the tower's cogs book → Mechanical, the fireplace → Selenitic, the safe →
  Stoneship, the cave's wood door → Channelwood, and Channelwood keeps its own
  way home (hub book and landing panel) — the brothers' books fly too, each in
  its own trap colour (#838 stage, see Honest gaps). `state.link`/`state.linkT` are pure sim: the node swaps instantly
  UNDER the cover (opaque envelope across the swap window, zero exactly on the
  clearing tick), and the shell mutes keys and pad through the leap. The star
  table is a deterministic hash (no `Math.random` — the linking light is a
  world constant, not a per-seed roll); each Age wears its own floor/ink/tint.
  `mystcheck` replays `drawLink` through the recording ctx stub: same instant
  paints the same picture, two instants differ, no two Ages share a sky, and
  every sampled tick must lay ground AND >=100 streaks (no world mid-leap).
  #1035 polished the feel: leaving ANY Age flies the starfield home (not just
  Channelwood) — `selenitic/retSelenitic`, `stoneship/retStoneship` and
  `mechanical/retMechanical` link to MYST — while intra-Age steps (pier↔deck,
  terrace↔wheel, silo↔cave) stay plain walks. The seam of light no longer cracks
  open stiff: pure `linkSeam(prog)` shimmers and wavers the rift's angle, length
  and thickness on three incommensurate sines (deterministic — no `Math.random`).
  The starfield now accelerates into arrival — pure `linkAccel(prog)` ramps the
  swirl from 1× to ~2.9× so the fade lands instead of petering out. The leap has
  two audible phases: the page cover SNAPS up (a bright, short lowpass sheet,
  distinct from the rising flight whoosh). On phones the overlay overdraws on a
  DPR-aware backing (capped at 2×, the Spectator lenses' trick) so thin streaks
  stay hairlines. `mystcheck` proves the returns link, the wobble shimmers yet
  stays bounded, the pull never reverses and ends steep, the snap is its own voice,
  and the shell draws on a `devicePixelRatio` backing. #9903 made the field the
  original's dense wheel of light: a second deterministic table (`linkDust`, 560
  points, same hash contract, no `Math.random`) drifts outward slower than the
  streaks — parallax — and twinkles on its own phases, over a pure core glow at
  the wheel's heart; the streaks carry a real alpha floor (0.34+), longer tails
  and thicker width. `mystcheck` pins the density (>=300 motes and >=550 light
  marks mid-flight) and the brightness (no streak below 0.30 alpha, bright mean).
  The trap pulls fly too
  (#838 stage): the red and blue books start a real linking flight in their
  own crimson/cobalt before the fate screen.
- `textures.js` — fbm value noise per material palette; `SKIES` gradients with
  seeded starfields (dusk/selenitic) and soft cloud banks (day/stoneship/dusk).
- Atmosphere (#928): the shared `DirectionalLight` rides the camera and casts a
  1024² shadow map (solids cast, everything but the sky receives); ACES tone
  mapping; `atmosphere(id)` (exported from `scene.js`) retints fog (per-Age color + range) and the
  sun (hue + intensity) on every travel — dusk amber on the island, green
  haze in Selenitic, forge-orange in Mechanical, near-dark in interiors.
  All materials carry a self-bump (`bumpMap` = their own noise, softer on
  metal); every view is dressed with props (crates, barrels, boulders, tufts,
  braziers, pipes) placed clear of the caption's landmark sightlines.
- `sound.js` — every action is synthesized via `audioController`; ambience
  (surf, wind, birds, fire, drips, gears, the sphere hum) is scheduled off the
  fixed-timestep loop, never `setTimeout`. The sounding stones each ring their
  own pitch (`stone:0..5` events); a wrong stone is a detuned saw buzz. The
  sounding field (`selSound`) also drones a low approach hum (`hum`, `amb:'stones'`)
  so the rock feels alive before you touch it.
- Marker switches (#7937) — the island's opening mechanism. `codes.js` stamps
  3–6 of the seven standing spots per save (`codes.markers`); `nodes.js` places
  seven stele spots (dock×2, cliff path×2, beach×3) and the forechamber panel
  at the pier head; `scene.js` (`markerStele`/`forechamber`, exported
  `updateMarkers`) lights the standing ones and warms the panel seam once
  solved. Examining a stele is pure message — no flags — so off-route play
  never breaks a watchResume junction. The count commits only on the
  setter-lever's throw (`markersSet`): a wrong count is refused, so the panel
  cannot be brute-forced one dial-click at a time. The true count earns
  `markerSolved` and Atrus's first message (the `atrusFirst` motif in
  `soundplan.js`); `solveScript` opens with the shore-walk beat, so
  WATCH/attract/harness ride it, and `markerDial` is a watchResume KEYS entry.
- One driver: the RAF loop owns the clock (`FIXED_DT 1000/60`, catch-up cap).
- The beach wreck (#11021) — `scene.js`'s `beachedWreck(g, x, z)` builds the
  caption's rotted boat as one group heeled in the sand: an open-trough hull
  (extruded bilge floor + two far strakes + near planking broken away
  midships), the keel line seated on the sand under the bilge curve, a three
  -segment raked stem broken short at the bow, sternpost + transom at the
  stern, five torus-arc frames standing through the rotted gap, tholes and a
  knee for the rot to grip, a gunwale broken in three, a snapped mast stump
  and the fallen spar + yard in the foreground debris. The hull body wears
  `landmark = 'boat'` (the beach expect law holds it in frame); every part is
  tagged `userData.wreck` and counted by the DEV-only `wreckParts()` census
  (`index.jsx`), which `mystviewcheck` turns into ten law legs — a promised
  wreck cannot ship as a lump again. Untagged as a ship (no `userData.ship`),
  so `dressSea`'s float pass leaves it beached and the wash law's beach
  exception keeps holding. The dressing breathes (#11025): the hull never
  moves, but the wind's phase law (#8681, `windPhase` seat hash — no
  `Math.random`) reaches what the rot loosened — thole pins and the mast's
  splintered head creak, two loose boards stand in the sand with their
  origins at the stuck end, and one gull perches on the stem's broken head
  (folded wings, a slow breath). `mystviewcheck` gates the breath through
  the `wreckBreath()` probe (>=8 creaking parts).

## Verify
```bash
npm run mystcheck            # Node: graph, every gate, all 8 pages, 4 endings, seeded locks, the ride, the wheel, the lenses, the linking starfield, the expedition notebook
npm run mystcheck -- --mutate # the interlocks must be able to fail (214 mutants)
npm run mystplay             # browser (needs npm run dev): keys, travel, full win, seed wire-up, the wheel + the Spectator lenses live
npm run mystviewcheck        # browser: every one of the 29 views framed
npm run lint:myst
```
`mystcheck` was proven to fail: forcing the tower-door gate open (deleting the
`need` check in the `move` branch) turns it red; restoring turns it green. Three
more mutants target the Mechanical stage: un-jam the cage from the door slot,
un-shut the control-room door, and let an un-latched plate hold the door open —
each turns the suite red. Seven more target Selenitic: any-order stones, the
gate stuck shut, alignment at every detent, the mountain door ignoring the
alignment, a gear slot that keeps giving, six stones collapsing to one pitch,
and a silent buzz. Two more target the walkable Stoneship (#996): the rock stair
that stops reaching the observatory, and an observatory that stops recording the
note — each turns the suite red. One targets the seeded locks (#1005): an
island that ignores its seed and stamps every save the same — the determinism
and different-locks gates catch it (it survived its first draft because the
gate compared the seed FIELD, not the locks; compare locks, always). Four
target the rocket (#1010): a seam that opens to a bare hand, a ride that never
reaches the surface, mid-flight steering that is accepted (the rider rides
instead of ticking — the gate checks rideT, not just the events), and a
sound-book whose pages all echo one stone. Five target the star-wheel (#1014):
a wheel that opens at any alignment, a hub cover that stopped needing the stars,
a landing panel that never sealed with the wheel, a drum that preaches one fixed
sky to every island, and three rings collapsed to one clunk. Three
target the Spectator lenses (#1024): a sphere that forgets which ages you
walked, lenses that stopped showing visions, and a vision frozen outside
time. Five more target the Spectator polish (#1027): a set of thaw notes that
collapse to one pitch, a sphere that never sings a thaw, a sealed pane that
climbs back to a dim-storm brightness, a dim Selenitic storm painted as
sealed grey, and an attract that loses its Spectator shot — each turns the
suite red. Eight target the linking books (#1031): either travel branch
skipping the starfield, the mechanical book's act cutting straight, a flight
that never clears, a page cover that lets the world flash through, a starfield
collapsed to one streak, every Age wearing the same sky, and keys staying live
through the leap — each turns the suite red. Five more target the linking polish
(#1035): a return panel cutting straight home, a seam opening stiff with no
shimmer, the arrival pull collapsing to a constant swirl, the page-rush cover
collapsing into the whoosh, and a starfield overlay losing its DPR backing —
each turns the suite red. Two more target the starfield's density (#9903): the
dust layer stripped (the void returns between the streaks), and the streaks
faded back to the old faint alpha — each turns the suite red. Six target the sea (#838 item 2): the island sea
turning Selenitic green, the Stoneship ocean flattening to a millpond,
Channelwood glass growing an ocean swell, a swell that freezes, foam that
forgets the sculpt (dry pads wearing waterlines), and a scene that stops
dressing its seas — each turns the suite red. Six more target the island shores (#838 item 3):
the dock shore sinking out from under the pier, the cliff path hanging over a sea with no foot,
the beach bed drowning, the stair-top plateau tipping out of its carve, the sand reverting to
a flat plane, and two island shores sharing one sculpt — each turns the suite red. more target the empty horizon (#838 item 5): a cloud mirror bleeding onto the shore, banks
that freeze over, cotton flattening to a uniform varnish, dusk banks turning cold, a skyline
that vanishes, Selenitic growing coasts in front of its own dome, a headland drowning,
drifting past the fog, or floating 60 units up like a boulder, and a scene that stops
mirroring clouds or seating land — each turns the suite red.

## Honest gaps vs the original

Scout notes (SCOUT MYST rotation #45, #13549, slot d, 2027-01-02): found: 1

Played as a player on desktop (1280×720, real keys) and phone (390×844,
real touch): the cold attract and the book act on both form factors, a
29-pose tour of every node (desktop, real key-start), and the cave's
star-panel leg with real trusted input — focus-walk (ArrowDown), activate
(ArrowUp), the card key law on the dials. Zero pageerrors on every leg.
The tour held: every node framed, every palette coherent with the look
page, and the two oddities the tour noticed are named devices, not orphans
(the library's tilted planks are the red and blue books on their stands;
the cave's floating board is the labelled `starPanel` spot).

1. **The star panel parked its own clue behind its own card — on both
   form factors.** The panel's text sends the player to the dome ("the dome
   over the panel holds this save's four true stars — set each dial to its
   star's size"), and the dome's four true stars frame dead centre of the
   cave pose — exactly where the centred panel card sits (measured: card
   y 193..347 against stars 192..222 at 960×540; phone card y 377..551
   against stars ≈390..400 at 390×844). With the card up, the clue the
   panel asks for is behind the card and under a 75% scrim: the player's
   loop was close → squint at the dome → remember → reopen → turn. The star
   panel gates the Channelwood door, so this is a required progression
   puzzle, not a side one. **BUILT same session (#13549):** the star panel's
   card now seats in the top band (`low`) — below the phone chrome band and
   clear of the pad zone — and the scrim lightens to 45% (`dim`) while it is
   open, so the dome's four stars read under the card on desktop AND phone
   while the dials turn. `mystviewcheck`'s new star-panel leg pins it:
   `starClue()` projects the dome's true stars to page px and the check
   fails if any star lands inside the card rect or the scrim dims past 0.5 —
   proven red by removing the props (card y 193..347 on stars 192..222,
   dim 0.75). Every other panel keeps the centred 75% scrim it has always
   had.

Scout notes (SCOUT MYST rotation #44, #13380, slot d, 2027-01-02): found: 0

Played as a player on desktop (1280×720, real mouse + keys) and phone
(390×844, real touch). Desktop walked the book act and the 1993 cursor
contract, the seven markers and the forechamber count, all four Ages and
their pages, the sound book, the spectator, the trap flight (Sirrus) and
the rocket to the surface; phone walked the same book act by touch and
then the new walkable D'ni end to end — arrival, the focus-walk to Atrus,
the meeting — and desktop met the same node at the same standard: the
arrival frame, the ring, the city and the black water each named by the
real focus-walk, and the meeting taken by its ArrowUp. Every anomaly the
runs recorded was triaged by hand before this note was written; none
survived as a player-visible gap:

- **CHASED AND RULED OUT (#13380, slot d 2027-01-02 — scout round 44):**
  the run's own driver walked three spots from the wrong node (the sound
  book is bound into a stump on the Selenitic landing, the note shelf lives
  in the library, the ship's deck is aboard the Stoneship) and pulled the
  rocket seam twice when the seam takes three touches — reveal, open,
  enter. The game answered each of those exactly as designed; the driver
  learned.
- **CHASED AND RULED OUT (#13380, slot d 2027-01-02 — scout round 44):**
  one run left the iron safe open and its focus-walk dead for the rest of
  the route: an open panel owns the keyboard (the #13229 card law), so the
  world focus-cycle has nothing to walk while a panel is up. A player sees
  the panel and closes it with A / Enter as it says; the driver now closes
  any open panel before walking.
- **CHASED AND RULED OUT (#13418, slot b 2027-01-02):** the watch item is
  spent — one unbroken real-input driver route re-walked the full seed-27
  script end to end: all 156 steps, every one verified against a replayed
  pure-reducer oracle, all 129 dial clicks asserted +1 on the live digit
  (the safe's three included), then the pedestal flight landed D'ni on its
  own tick and the meeting was taken by a real click for the true ending
  (`ending: atrus`), 0 pageerrors. The safe's dials never went dead inside
  a route this time: no stall reproduced, no panel change was needed, and
  the route's last leg no longer needs targeted probes — one driver walks
  it whole. Do not re-chase without new evidence.
- **CHASED AND RULED OUT (#13380, slot d 2027-01-02 — scout round 44):**
  the phone's early pad taps landed while the book act still owned the
  world (#11978 — the book is the whole world until its page is touched);
  pads inert there is the law, and the walk resumed once the page fell.

What this round shipped instead is round 39's unshipped follow-up, re-
confirmed as the top player-visible gap on the walk: the true ending was a
card narrated over a cleared field. The white page now SETS THE PLAYER DOWN
on D'ni — `dniDocks`, a walkable node of black water, a ring of carved
stone and the city burning low and gold-green in the rock — and the meeting
with Atrus is the last step the player takes, as the 1993 original plays it.

Scout notes (SCOUT MYST rotation #43, #13229, slot c, 2027-01-01): found: 1

Played as a player on desktop (1280×720, real mouse + keys) and phone
(390×844, real touch), walking the two legs round 42 recorded as owed
rather than fine: the **Spectator panel leg** and **in-game panel
operation** on both form factors. Desktop: the book act finished by real
keys (cover → page → the dock), then a cursor-only walk to the control
room — sweep until the 1993 cursor turns to a pointer, click: the sphere
answered at (640,270) and THE SPECTATOR opened, all four lenses sealed
grey churn at first, and after `nearSpectator('all')` each lens thawed to
its own Age's colour (selenitic green [71,84,70], stoneship grey
[99,107,109], mechanical rust [93,65,42], channelwood teal [124,144,145]
— read off the live lens canvases, 57% lit). The safe and the red book
were reached by the game's own keyboard affordance — ArrowDown walks the
focus marker (`data-mysthover` names the spot), ArrowUp activates — and
the #11798 card law held: arrows walk the safe's three dials, a trusted
Space turned the focused dial 0→1, Escape closed. The book keeps the
no-controls law (arrows turn in place, Space closes). Phone: tap-to-start,
the book act under a finger, the dpad cross emits arrows (two right-arm
taps turned the pose 0→2), and a real touch reached the sphere through
the #1211 letterbox (contain-law inverse, tap at (176,389) → the panel
opened — the "clicked past the sphere" debt is walked, and the lens canvases
draw the same sealed grey on the phone). The safe's dial buttons answer a
direct tap (["0","0","0"] → ["1","0","0"]), the dpad walks the focus
(ring visible — `:focus-visible` matches the synthetic focus), and pad A
closes a control-less card (the Spectator). Zero pageerrors on every leg.

1. **The pad could walk the panel's controls but never press them — on the
   phone the dpad's A was a dead key on every dial panel.** The registry's
   contract promises "arrows walk their controls, SPACE presses the focused
   one", and #11798 gave the cards that law for the keyboard — but the
   handler delegates the press to the browser ("the focused button activates
   itself"), and a browser runs no activation behavior on an untrusted
   event. The phone's pad rides synthetic KeyboardEvents (#3108 code
   identity), so the delegation had nothing to delegate to. Measured on the
   real 390×844 touch: dpad RIGHT focused the safe's first dial, A left the
   dial exactly where it was (["1","0","0"] → ["1","0","0"]), and a second
   A could not even close the panel — the card's own caption, "A / Enter
   closes", was false the moment a control held focus, because the press
   branch returned early and the close branch only runs with nothing
   focused. The desktop law held (trusted Space turned the dial; Escape
   closed). Every dial panel — safe, sphere, star, wheel — auto-opens on
   match, so a pad that cannot press cannot finish any of them: the phone
   player's only working route was the undocumented direct DOM tap, and the
   documented one was a focus trap. **BUILT same session (#13229):** the
   card's key law is now a pure exported `cardKeyPress` — a synthetic
   Space/Enter on a focused control presses it by hand (`controls[at].click()`,
   proven in-page before it was written: the explicit click turned the dial
   0→1), a trusted key keeps the browser's own activation (no double press),
   and nothing focused still closes. `mystcheck`'s [card key law] section
   pins the whole table — the synthetic-press cell is the one that was dead.

Scout notes (SCOUT MYST rotation #42, #12986, slot e, 2027-01-01): found: 1

Played as a player on desktop (1280×720, real mouse first) and phone
(390×844, real touch): the cold attract (title, the four Spectator lenses
riding their own clock, the cycling tagline), the Book of Myst opening act on
real mouse clicks (cover → page → the foot of the dock), a **cursor-only**
island walk — the 1993 way, no arrow keys: sweep the canvas until the cursor
turns to a pointer, click, follow where it leads (dock → cliffPath on clicks
alone) — the mechRoom leg with a real click on the shaft plate, and fresh
eyes on the dock and the beach. Phone: tap-to-start, the book act under a
finger, the dock arrival, the press-cue language (a held thumb shows the
spot's label, the release commits — the marker at the pier's head answered
it), and the pad geometry audited in view. Zero pageerrors on every leg.
Not walked this round, recorded as not walked rather than as fine: the
Spectator panel leg and in-game panel operation on both form factors (the
driver's sweep clicked past the sphere and past the panel spots) — the next
rotation owes those legs. Ruled out by play, not filed: the phone's black
band above the letterboxed stage (the #1211 contain law, settled), the stale
caption a `goto` hook leaves behind (a dev door, never player-facing), the
pad row (every chip in view at 390×844).

1. **The cage shaft window was a black void — the cage rose inside the slab.**
   The mechRoom mouth's own promise is "watch the cage answer the shaft
   plate", and the plate's message promises the cage "jumps onto the lift
   cable and rises to the gantry" — but the brass cage and the dark back-wall
   slab shared a centre (3.6, ·, −3.8): a 0.1-thick box rising inside a
   0.12-thick box never draws in front of it, so the mouth stayed flat black
   on every press, in every state, for forty-one rotations. The player's
   promise had no visual answer. **SHIPPED (#12986, scout round 42, slot
   e)**: the cage rides 0.3 radially in front of the slab (3.39, ·, −3.58) —
   down it hides under the floor and the mouth stays dark between calls, up
   it reads brass on dark exactly when the plate calls it. Proof: a real
   click on the shaft plate with the window cropped before and after (black
   slab before; brass on dark after), and `mystcheck`'s new
   [cage shaft] section — the ordering law (cage radially in front of the
   back wall, rise into the mouth band, sink out below, both mech markers
   worn) read off the scene source; proved red by re-colliding the cage.

Scout notes (SCOUT MYST rotation #41, #12855, slot b, 2026-12-31): found: 1

Played as a player on desktop (1280×720, real mouse and keys) and phone
(390×844, real touch): the attract on both taglines, the book act on real
clicks (cover → page → dock), island legs, turning and WATCH, a full solve
through to the atrus ending with its visible restart prompt, Space-restart
reopening the book, and the phone legs (tap-to-start, cover/page taps, the
pad, the dock spots). Zero pageerrors on every leg. Two things that looked
like gaps adjudicated as by-design, not filed: the mouse hover cue is
cursor-only by law (#10658 — the message band is display-only and must not
eat the click underneath), and the expedition save is throttled, so a reload
inside the window resumes the visit rather than the last beat (#7193).

1. **The night skies wore white slabs — and the clouds never drew at all.**
   The dusk bay — the first view every player ever sees — and the
   selenitic/mechanical/stoneship domes floated hard-edged white rectangles:
   `texSky`'s star pass drew 1.6–3px `fillRect` squares on a 512px canvas, and
   one texel on this dome is ≈0.7° of sky (512px wrapped on a 900-radius
   sphere), so each "star" arrived on screen as a 10–30px slab — floating
   debris, not stars. Underneath sat the older half: `puff` built its radial
   gradient around `(x, y)` but filled it under `translate(x, y)`, and a canvas
   gradient's coordinates live in the user space at *paint* time — so every
   circle centred at `(2x, 2y)` sampled the transparent outer stop, and #6780's
   cumulus clusters and cirrus streaks had never drawn (only puffs near the
   canvas origin survived). The 1993 original's skies are soft and painterly;
   this repo's first view wore debris over an empty sky. Proof: a standalone
   `texSky('dusk')` render shows the hard squares at texel scale before and the
   soft points plus a lit cumulus band after, and the in-game dusk-dock shot
   pair shows the same change magnified. **SHIPPED (#12855, scout round 41,
   slot b)**: `puff`
   builds its gradient in local space after the transform (clouds and cirrus
   render as designed), and stars are tiny soft radial blooms (≤2.8px canvas,
   mid-faint peak) instead of squares — same counts, same positions, the rng
   sequence untouched, so #6780's "same star counts" law still holds.

Scout notes (SCOUT MYST rotation #40, #12734, slot c, 2026-12-31): found: 0

Played as a player on desktop (1280×720, real keys) and phone (390×844, real
touch), aimed at the fresh-eyes legs the fixture tours skip rather than
re-walking the 28-node identity tour: the attract (the tagline cycles, the four
Spectator lenses live on the title), the Book of Myst opening act on a fresh
game, island legs, then the **trap leg** (white page in hand, the red book: the
trapRed starfield flight, the SIRRUS card, recovery back to the book), the
**rocket branch** (the cave seam's examine→open→enter, the settled silo reading
its caption's silver ship, board, ignite, the flight's clouds-then-stars, the
YOU LEAVE MYST card, recovery), the **cold-island safe chain** driven from the
shelf-note clue alone ("six, five, eight" → dials → the safe opens), and the
**phone legs** (tap-to-start, the virtual pad, the safe panel and its dials
readable at 390×844). Zero pageerrors and zero console errors on every leg.

Found nothing player-visible, so nothing is filed. The one thing that looked
like a gap is not: the silo's first ~0.6 s frame is near-black, but that is the
node fade settling, not a lighting gap — the seated pose reads the rocket, the
launch ring and the dusk sky against the caption. The trap, rocket, puzzle-
readability, resume and phone surfaces all hold against the 1993 original and
the ART.md bar. The carry strip and the notebook-as-save are long-settled
designs (round 39's ruling), not gaps, and rounds 37–39's ruled-out list is not
re-hunted. Rotation records found: 0 and moves on.

Scout notes (SCOUT MYST rotation #39, #12619, slot b, 2026-12-30): found: 1

Played as a player on desktop (1280×720, real keys, real mouse) and phone
(390×844, real touch): cold-load attract, real-key start, the Book of Myst
opening act on both form factors, then a full world tour — all 28 nodes
reached and screenshotted, each scene read for identity — plus the solver
line driven to the white-page win. Zero pageerrors on every page. The tour's
finding is that the world is structurally complete: every Age renders with
its own identity, the book cards draw on the #10326 garble ramp, the
portraits draw, the phone safe panel is readable with its touch hints, and
the ROTATE-YOUR-PHONE overlay is an intentional prior-round choice. The gap
is one layer up, in the act: the true ending.

1. **The true ending was a narration line, not a journey.** In the 1993 Cyan
   original the white page does not simply seat: it is carried to Atrus in
   D'ni, and that meeting is the game's only "true" ending — reach D'ni
   without the page and Atrus scolds you instead (the scolding variant is a
   separate act this repo never had). This repo short-circuited the whole
   journey: seating the page wrote one line ("The air folds — ATRUS steps
   onto the dock of Myst at dawn") and fired the good fanfare in place, so
   the player never saw D'ni, never met Atrus, and the ending the original
   treats as its payoff was a caption over a darkened room. **SHIPPED
   (#12619, scout round 39, slot b)**: the pedestal now opens the journey —
   seating the white page parks the meeting in `pending` on a link with no
   title, and the starfield carries the page (and you) under on D'ni's own
   green: a new `dni` entry in `LINK_PALETTE` (deep-green ink and floor, a
   green tint no Age borrows, mixed hard like the trap flights — this leap
   has somewhere to arrive), and the #838 flight machinery turned from a trap
   into a delivery. The meeting lands on the tick the field clears, and the
   card reads as the meeting itself — black water, a ring of carved stone,
   Atrus at the dock of the deep taking the page with both hands — with the
   dock-at-dawn image kept as the far-above echo under the unchanged "ATRUS
   COMES HOME" headline. The flight refuses every input exactly as the trap
   flight does (the page is already under), lands on `endGood` and not the
   trap's fanfare, and `runSolver` drains it with the loop's own ticks, so
   the proven route, `watchResume` and every win assertion answer with the
   ending they won. Verified: `mystcheck` 1285/0 with a new pure-law block
   (the pedestal parks the meeting, the flight wears D'ni's green from the
   first tick, the field ignores turn/move/click/restart mid-flight, the
   starfield clears exactly as the meeting lands, the card reads as the D'ni
   meeting); `mystplay` 60/60; flight and landing card screenshotted on
   desktop; build and lint clean.

Follow-ups this round did not ship: a walkable D'ni node (the meeting is
narrated over the cleared field, not stood in — a full D'ni scene is its own
round), and the scolding variant (reach D'ni without the page), which waits
with the green book this repo never had.

Ruled out on this leg, not gaps: every scene of the 28-node tour renders with
its identity; the book cards' garble (#10326, sanctioned); the phone safe
panel (readable dials and touch hints); the ROTATE-YOUR-PHONE overlay
(intentional); the repo's "notebook" (#7193) is the save/resume system, not a
journal UI, so no readable-world-text gap files against it; the tower hint
mechanism and the mechanical rotation simulator are absent, but their 1993
ground truth is uncertain and the codes are per-save seeded (mulberry32,
`?seed=N` pin), so a fixed-hint design would need seed-aware work and is not
filed on guesswork.

Scout notes (SCOUT MYST rotation #38, #11978, slot b, 2026-12-27): found: 1

Played as a player on desktop (1280×720, real keys, real mouse) and phone
(390×844, real touch): cold-load attract, real-key start, then the opening
itself — on desktop the book was opened and read with real mouse clicks (the
cover, then the page) and again on a fresh browser with real keys (Enter to
start, Space to open, Space to touch), and on phone with real touchscreen taps
on the cover and the page; every page watched for pageerrors — zero on all of
them. The island legs stayed clean and round 37's rulings carry (the library
dim hub, the garbled brother voice, the 90° turn and cut-and-fade walk, the
phone travel steps, the two centre-miss boxes, the SIRRUUS spelling — none
re-filed). The one thing the 1993 original does at the door that this start did
not is the finding.

1. **The Book of Myst opening act was missing.** The 1993 Cyan original opens
   with a black leather book titled MYST lying in a starless dark: the reader
   opens it, reads Atrus's inscription on the left page, sees the painted
   island on the right, and touches the page to be pulled into the world — the
   book IS the door. This repo's start skipped the act entirely: a caption over
   an already-seated camera at the dock, so the first thing a player ever
   touched was the island, never the book that carries them there, and the
   attract tour and the registry both started cold. **SHIPPED (#11978, scout
   round 38, slot b)**: a fresh expedition now opens on the closed book —
   leather and gold leaf in the dark — and advances on real interaction only:
   click/tap the cover (or Space / Enter / the up arrow / W) opens the spread,
   click/tap the painted page (or the same keys) fades to black and seats the
   player at the foot of the dock with the dock caption and a rising pull. The
   act runs on its own scene, camera and hot meshes (`bookScene.js`) — the
   island rig never learns it exists — and the island refuses every move and
   turn while the book is open. Only a FRESH expedition meets it: a resumed
   expedition and a `?seed=` pin skip straight to the island, `solve()` and
   `freshState` stay bookless so the proven 156-action line and `watchResume`
   are untouched, and `restart()` reopens the book — the book is the door every
   time. `bookStage` rides the save, so a mid-book reload resumes on the book.
   Verified: a prove driver (Enter → closed, real click cover → open, real
   click page → dock, fresh-browser Space×2 → dock, zero pageerrors, both
   stages screenshotted); `mystcheck` 1270/0 with a new pure-law block (fresh
   state bookless, the cover opens and the hinge creaks, the island refuses
   every move while the book is read, the touch ends the act at the dock, both
   cues real and additive); `mystplay` 60/60; `mysttapcheck` book taps on real
   touch; build and lint clean.

Scout notes (SCOUT MYST rotation #37, #11901, slot e, 2026-12-27): found: 0

Played as a player on both form factors and the island stayed clean. Desktop
1280×720 dsf 1: cold-load attract, real-key start, a naive opening leg (14
real mouse clicks on first-unvisited hot spots, every one answered), then the
solver's 156-action line driven end to end with REAL mouse clicks at
pickAt-verified points (a turn-loop for off-screen spots), landing the
white-page win across 27 nodes with 18 book flights. Phone 390×844 dsf 1 with
real touch: tap-to-start, the same line under touchscreen taps — 120 real
taps, the same win. Zero pageerrors on every page. The trap leg and both bad
endings stay the harness's (#838/#10159 laws hold); the prose arc reads clean
from the dock to the pedestal.

Ruled out on this leg, not gaps: the library's dim hub (the #9181 hearth wash
is the sanctioned look — shelves, spines and the two book stands read at a
glance); the garbled brother voice (by design, clears as the pages come home);
the 90° turn and the cut-and-fade walk (the look page's still-camera law);
the six phone travel steps my probe had to hand to the hook (its exact-centre
pick is stricter than the #10159 thumb-rescue law round 33 measured live — a
real thumb tap inside one radius lands); the two centre-miss boxes (dockBeach,
backPath — terrain-scale projected bboxes whose centre pixel sits off the
mesh; the grid points and every real click land on them).

The one defect this round found is wording, so it is not a gap bullet: the
trap card's headline spelled the brother SIRRUUS while the trap narration and
the book panel spell him SIRRUS (the 1993 spelling). Fixed as a disclosed
drive-by in this PR — the ending headline in `index.jsx`, `mystplay`'s card
assertion and the three README citations now all read SIRRUS. found: 0.

Scout notes (SCOUT MYST rotation #36, #11798, slot a, 2026-12-27): found: 1

Played the input legs this time instead of the frames: cold-load attract,
real-key start, then the keyboard end to end with real keys (Tab, arrows,
Space, Enter, Escape — nothing synthetic) and the phone panel leg with real
touchscreen taps on the dial buttons. Arrival frames re-read at seven nodes
on desktop (1280×720) and two on phone (390×844), the red-book panel beside
the cabin; every Chrome page watched for pageerrors — zero on all of them.
Ruled out on this leg, not gaps: the art bar (library wood at plank scale,
the cabin's three light pools, the book panel's ink — all at the docs/ART.md
line, round 34's tiling law holding); phone dial touch (real taps advance
the dials, 0→1→1→1 across the three buttons — #10011's z-50 card holding);
and the books themselves (no controls by design — the brothers' voice panels
are read-only, pages come home as flags, so "close only" is the whole law
there). The keyboard leg was not empty-handed: gap 1.

1. **A keyboard-only player could open every panel but operate none of them.**
     With a panel open the window's key handler took Space, Enter and Escape
     all as "close" and dropped every other key — so Tab could focus a dial
     button (native focus order works), but Space closed the card instead of
     pressing it, and the arrows did nothing at all. Measured with real keys:
     Tab → focus lands on a dial; Space → `panelOpen: null`, dial still
     0-0-0; four arrow presses → no change. The safe, sphere, star, wheel,
     switches, gears, markers and soundbook panels were all pointer-only, and
     the safe gates the blue cover — the stoneship route and the white-page
     win — so a player with no mouse could not finish the game. The legend
     makes this worse than a missing feature: the registry teaches keys as the
     primary interface ("◀ ▶ turn · ▲ / W step · SPACE use") and the panels'
     own footers say "A / Enter closes", so the player has no signal that the
     dials belong to a mouse. **SHIPPED (#11798, scout round 36, slot a)**:
     with a card open, arrows walk its buttons (wrapping, first press takes
     the nearest end), Space/Enter presses the focused one — the handler
     returns early when a control inside the card holds focus, so native
     button activation runs — and Escape, or Space/Enter with nothing focused
     inside, still closes exactly as before. The books carry no controls and
     keep the old law; the pointer paths (tap a dial, tap the scrim) are
     untouched and the desktop mouse experience is pixel-identical. The
     registry's controls line now names the walk. Verified: a new keyboard leg
     in `mysttapcheck` (panel opens for a keyboard-only player, ArrowRight
     walks the dials, SPACE presses the focused dial with the card staying
     open, Enter presses the next, Escape closes even with a control focused)
     — 47/47; a real-key end-to-end safe drive (arrows → SPACE → arrows →
     Enter → Escape, dial 1-0-1, zero pageerrors); `mystcheck` 1264/0 — state
     level untouched; `mystviewcheck` 132/132; build clean.

Scout notes (SCOUT MYST rotation #34, #11573, slot a, 2026-12-26): found: 1

Played as a player on desktop (1280×720, real keys, real mouse) and phone
(390×844, real touch): a settled arrival-frame tour of all 28 nodes, four
probe legs watched for pageerrors — zero on every one — and the three rooms
the eye flags read at full resolution beside the cabin, the room #8774
already taught. Ruled out on this leg, not gaps: the audio (every action is
synthesized in `sound.js`; the `unlock()` calls are only the autoplay path);
the puzzle clues (safe numbers in words, the wheel's star pattern, the stone
alignment's prose — all solvable from the frame); the phone pad (the d-pad,
↺ and USE render per #10658 — an earlier probe's selector miss, not a gap);
and the swiftshader frame rates on the phone leg (a CPU rasterizer, not a
phone's GPU — desktop holds 60 fps on every frame).

1. **The drums wore the sky as their wall.** The clock tower's arrival frame
    promises "a great brass mechanism" and delivered a blank wall under a
    storm-like smear with the mechanism's rim cropped at the top edge: the
    BackSide shell is real and lit (round 14's ray named it — the #9823
    note), but its grain was one full UV of freq-2 stone noise stretched
    around ~17 m of drum, smearing into cloud-like blobs — the #8774 law
    (the cabin's planks) unlearned in the drums — and the great gear's centre
    sits 36° above the eye line, past the half-fov, so the caption's subject
    was out of frame by construction. The belfry drum above it and Selenitic's
    throne hall wore the same stretched stone (the hall's 13 m walls streaked
    vertically, its floor a smooth pool). **SHIPPED (#11573, scout round 34,
    slot a)**: the three rooms' shells, floors and walls wear cloned stone
    tiled at masonry scale (nine architecture surfaces tagged `stoneTile`),
    and towerBase carries a +0.22 rad pitch so the arrival frame answers its
    own caption — the meshed gears in frame against tiled stone, the climb
    ladder's head with them. Verified: `mystcheck` 1249/0, `mystviewcheck`
    132/132 with the new tiling law (every `stoneTile` mesh wears repeat ≥ 2,
    census of nine) proved red by hand before the fix — 0 tiled surfaces,
    131/132 — and green after; before/after arrival pairs at 1280×720 for all
    three rooms; zero pageerrors on both form factors after.

Scout notes (SCOUT MYST rotation #35, #11715, slot a, 2026-12-26): found: 2

Played the less-traveled surfaces this time: all eight puzzle panels opened
and read on desktop (1280×720) — markers, star, safe, sphere, soundbook,
spectator, switches, wheel — the three spectator/star/safe panels again on
phone (390×844), the brothers' red-book voice panel on phone, the ending
card on both form factors, and the book-link flight probed tick by tick.
Five Chrome pages watched for pageerrors — zero on every one. Ruled out on
this leg, not gaps: the link flight's *visuals* (an earlier probe caught it
mid-swap — three synchronized probes, opacity and rects logged with every
shot, show the intended cover → star-wheel → fade → arrival with the HUD
intact; that "bug" was capture timing, headless screenshots stall the rAF
loop); the unset-ring `·` dial glyph and the blurred brother voice (both
designed); the ROTATE YOUR PHONE toast (the shared RotateHint with its
documented PLAY IN PORTRAIT escape). The flight itself was not empty-handed:
a real-mouse replay of the perfect line proved a pointer tap made mid-flight
was silently dropped — gap 2.

1. **On a phone the modal cards sat under the chrome stack.** A full-height
    card — the Spectator, the brothers' voices — reached y0, and the fixed
    chrome (ARCADE/PAUSE/PADS/mute at z-60, the WATCH pill at z-50) landed
    ON it: the title read under PAUSE, and a tap on the card's top corner hit
    a chrome button instead of the card — pause, the pad toggle, mute, or
    starting the island behind the modal (the pill's tap dispatches Y, which
    ran before the panel check). **SHIPPED (#11715, scout round 35, slot
    a)**: below `sm` the card starts under the chrome band
    (`pt-[calc(6rem+var(--sat,0px))] sm:pt-3` on the scrim), the WATCH pill
    hides while a panel or book is open, and Y no longer starts WATCH from
    an open surface. Desktop is untouched — the letterboxed stage already
    keeps the corners clear and `sm:` holds the old centring. Verified:
    spectator/star/red-book cards clear the band on 390×844, desktop panel
    pairs unchanged, `mystcheck` 1249/0, `mystviewcheck` 132/132,
    `mysttapcheck` 42/42, zero pageerrors on both form factors.
2. **A pointer tap made during a book-link flight was silently dropped.**
    The ~2.9 s flight (175 ticks) mutes the island behind the `gs.link`
    guard, and every tap inside that window vanished — no message, no sound,
    no cue. A real-mouse replay of the 156-action perfect line caught it at
    step 21: the matchbook click inside the mechanical flight window never
    registered, so the fireplace later answered "Cold ash and birch logs.
    You have nothing to light them with." and the selenitic route stayed
    dead — while step 59's redBook, tapped after landing, worked, proving
    the game fine and the guard the gap. Last-tap-wins was not enough: two
    taps inside one window (matchbook, then page) lost the first.
    **SHIPPED (#11715, scout round 35, slot a)**: taps made mid-flight
    buffer in tap order (`queuedTapRef`, on both the mouse-press and the
    touch-release path — the press aims at the destination the node has
    already swapped to), and the loop's landing branch fires each queued tap
    the moment the field clears — in order, stopping if the world moved under
    the taps (a new link, an opened book/panel, a pending fate, the ending)
    or the spot is no longer at the node. Verified: the same replay now
    takes the matchbook across the flight (`match:false->true` at step 22),
    burns the cover at step 55, travels selenitic at step 56, zero
    pageerrors; `mystcheck` 1249/0 unchanged — link timing and envelope
    untouched.

Scout notes (SCOUT MYST rotation #33, #11440, slot b, 2026-12-26): found: 1

Played as a player on desktop (1280×720, real keys and real mouse) and phone
(390×844 and 844×390, real touch): hover-and-click every box the arrival pose
offered, at all 28 nodes on the two main form factors — 159 real clicks,
every one answered, 0 dead — plus five nodes at 844×390, a real-keys mini-leg
(start, turn, Space, ?, Y, take-over) and 16 cold attract frames; the tap-box
census ran per node and the pad-overlap audit per box. Six Chrome pages
watched for pageerrors — zero on every one. 65 unique voices read for prose;
the read held. The walk found its one silence not as a dead click but as an
empty census: towerBase returned no boxes at all.

Ruled out on this leg, not gaps: the null hover labels in the DOM census (the
#7896 law — the label is the touch press-cue and the key focus ring; the
desktop cursor keeps the 1993 cursor's job, and all 72 box hovers read
`pointer`); the lingering MECHANICAL tag (the discovery chip is by design);
the 3–6 px phone tap boxes (#10159's thumb rescue covers them — measured
live); the zero boxes at mechanical/mechWalk after a rocketSilo visit (state
carryover in the driver's page — a fresh page shows all six); and the
driver's own arrow-down focus FAIL (state() returns gs; focusId is a closure
variable — state().focus never existed).

1. **The clock tower's arrival frame named its subject and answered
   nothing.** The caption reads "Inside the clock tower — a great brass
   mechanism" and the frame is framed by two turning brass gears — but every
   gear part wore `noPick` (they are landmarks, not spots), so the arrival
   pose offered the mouse no box at all: the census returned zero spots for
   towerBase turn 0, the only arrival pose of all 28 nodes whose cone held
   nothing responsive. A full 112-pose audit (28 nodes × 4 turnings) showed
   every other empty cone was a non-arrival turning facing open space — by
   design. On desktop the cursor stayed default over the gears; on phone no
   tap box existed. A player who clicked the one thing the room's own caption
   pointed at got silence — the #9859 contract (every spot answers the mouse
   where it sits on screen) broke at the one frame that announced a subject.
   **SHIPPED (#11440, scout round 33, slot b)**: the mechanism has a voice
   now. Each gear's face wears an invisible pick disc — CircleGeometry,
   coaxial with its gear, dressed geometry (not a bare plane's proxy), so
   the ray, the thumb rescue, the tap boxes and the hover cursor all read
   it; CircleGeometry keeps it out of the shadow pass, and both discs sit
   under `mechLit`'s wash, so the interior light law still reads the room as
   lit. The spot is msg-only, aimed at the great gear's measured bearing from
   the camera (atan2(0−0.9, −2.2−1.4) = −166.0°, 0.04° drift against the
   #10214 bearing law), and the click answers with the mechanism's prose and
   the climb's hint: "The tower's brass heart: two great gears meshed above
   the floor, turning without ceasing, their axles lost in the stone.
   Whatever keeps the clock's time begins behind that bronze — and the
   drum's wooden ladder climbs toward the belfry." Verified: `mystcheck`
   1249/0, `mystviewcheck` 131/131 (the bearing law and the bare-spot gate
   both read the new spot), `mysttapcheck` 42/42; a live probe on both form
   factors — the desktop click and the phone tap on the gear's own box each
   answer with the message, turn 1 still presents the ladder, turn 2 the
   door.

Scout notes (SCOUT MYST rotation #32, #11193, slot c, 2026-12-25): found: 1

Played as a player on desktop (1280×720, real keys and real mouse) and phone
(390×844 and 844×390, real touch): cold attract on four keys and four
spectator lenses, then a discovery-only journey — the cursor sweep (the 1993
cursor's job: pointer over a hot spot), click-everything from the arrival pose
across all four turnings, no solves. Island: all eleven nodes, every
discoverable cluster clicked at its certified pixel, every voice read; the
four Ages' seventeen nodes after a fresh save, 150 clicks; the safe's dials
clicked as the panel's own DOM buttons; the phone's press→label-cue→release
law probed press-by-press (cancel commits nothing, slide-off commits nothing,
release commits) and the safe panel read at 390×844 under the pad. Six Chrome
pages watched for pageerrors — zero on every one.

Ruled out on this leg, not gaps: the "dead" clicks of a first sweep — every
one re-rayed at its certified pixel answered with its own prose (the centroid
of a hot-pixel cluster can fall in a gap; the detector lied, not the game);
the desktop's silence under the cursor (the label cue is touch-only by the
#7896 law — the cursor keeps the 1993 cursor's job); the rocket's four silent
clicks in space (the ride is a 630-tick cinematic, the driver had not waited
it out); and a phone leg whose node mixings never reproduced under a
twelve-press trace (driver state, not the game — outputs posted on #11193).

1. **The cabin shelf's voice promised eight glowing link markers; the world
   wore four plain cubes and nothing glowed, ever.** Clicking the shelf read
   "Eight stone markers, each etched with a link-symbol. Four glow faintly —
   the Ages you have found." — and the shelf answered one olive cube and a
   blue sliver: no etching, no light, no count, and no state in it at all. A
   player who took the promise seriously looked for eight stones and four
   lights and found neither, at every point of the game. The #10777 gallery
   law (prose vs world) is the same class round 30 shipped on the beach's
   boat: the promise is the spec.
   **SHIPPED (#11193, scout round 32, slot c)**: the shelf now wears four Age
   stones, each etched with its Age's link-symbol (the gallery's own sigil
   shapes, #838 item 9, at stone scale), and `updateLinkStones()` lights the
   stones whose Age stands found — the #7937 stele law's two steps (lit vs
   rest) read as emissive on stone and brass, stamp-gated off the found count
   in the view loop so a frame never pays for a traverse it does not need.
   The voice speaks the same set: `gears.js` grows `AGE_KEYS`/`agesFound`/
   `ageLabel` (pure, so mystcheck imports it unchanged), and the shelf's
   click now answers "None glow yet — the Ages you have found are not written
   here." / "1 of four glow faintly — SELENITIC." / "All four glow faintly —
   the Ages you have found." Prose, world and save read one count and cannot
   drift. A new DEV-only `linkStones()` census hook reports the save's found
   set beside the scene's lit set; `mystviewcheck` grows the law leg (fresh
   save: stones rest; the safe gate lights the stoneship stone and the voice
   names the same Age) and `mystcheck` grows the three voice counts.
   Verified: `mystcheck` 1249/0, `mystviewcheck` 131/131, `lint:myst` 0
   errors, `npm run build` clean; prove-red by hand at both teeth — the
   scene's lit level (viewcheck red, 130/131) and the voice's all-four count
   (mystcheck red, 1248/1). The zoomed rest-vs-gated frames show the lit
   stone's column brightening from dull brass to a pale glow at the cabin's
   own pose.

Scout notes (SCOUT MYST rotation #30, #10987, slot d, 2026-12-24): found: 2

Played as a player on desktop (1280×720, real keys and real mouse) and phone
(390×844, real touch): the canonical 156-step route of seed 27 (`?seed=27`)
on both form factors — desktop to the atrus ending, 156 steps, 0 pageerrors —
plus a hotspot poke audit the rotations had not taken: five nodes (dock,
library, selSound, chanChannels, cave), 26 spots poked at verified points,
every one answering with its own prose. Driven with real input only: keys for
start / turn / Enter-close, mouse clicks at tapBoxes coordinates verified with
`pickAt`, real touchscreen taps at phone scale, DOM panel-button clicks for the
dials, levers and seats — no `action()` hook shortcuts. Phone leg to the same
`atrus` ending, 156 steps, 0 pageerrors, 86 turns.

Ruled out on this leg, not gaps: the island's hotspot layer (26 poked spots
across five nodes all answered — the torn-page whispers of the library books,
the cave's cold rocket door, the selSound stones' climbing pitches); the
phone frame's readability at the dock (the pier lantern's wash, the marker
stars and the caption all read at 390×844 under the pad); the beach's steles
answering from the shore pose; and the cave's four true stars still landing in
the arrival frame.

Four driver-side laws from this leg, recorded so the next rotation does not
re-chase them, none of them game gaps: the clip law, confirmed live — the
beach's `backPath` invisible backfill plane projects 2277×1374 css px at turn
0 with its in-window strip at the box's LEFT edge (fx 0–0.25), so a
0.25-start sample grid never touches it and the route cascades; clip the
projection to the viewport first, then grid inside the clip, and a swallowed
click re-taps the SAME verified point instead of re-scanning. Two turn poses
at the beach answer ZERO boxes (the open bay behind) — an empty cone is not a
failure of the spot. The switch panel's toggles do not exist until a real
click opens the panel — the dispatch route's blind `toggle` steps stall with
the panel shut — and Enter closes panels at group boundaries only (an Enter
after every dial shuts the panel mid-group). And consecutive same-state
examines share one message string: a click that lands shows no observable
diff, so "swallowed (same message)" is a detector artifact, not a game
defect.

1. **The cliff path's arrival frame was a black corridor — the island's only
   mandatory-path view without its warm light.** The caption promises "a path
   cut into the cliffs above the sea" and the pier's own edge label says
   "climb the path", but the frame the player arrives into showed a shadowed
   gap: the cut's treads, the two steles and the right wall all sunk in
   dusk-flat black — the first thing the island shows after the pier. Every
   other outdoor island view wears the look page's one warm light ("the
   decoration and the pier lantern keeps the island's one warm light"): the
   pier's lantern, the landing's, the stair foot's two. The cut never got
   one, so the #8687 wash law (the lantern's glass carries its PointLight as
   a child, breathing the stone under it) had nothing to breathe on here.
   **SHIPPED (#10987, scout round 30, slot d)**: the lantern stands at the
   cut's shoulder, between marker3's stele and the first tread, its wash
   riding under the #8687 law across the treads, the stele and the right wall
   the arrival frame already carries. A new DEV-only `isleLanterns()` census
   hook counts the emissive glass with a child point light per view group,
   and `mystviewcheck` grows the law leg: `dock`, `cliffPath`, `landing`,
   `stairTop` each carry >= 1 lantern — a promised view cannot ship lightless
   again. (The beach is the law's one exception by design: its frame carries
   the sea's bounce and its promise is the boat, not a path.) Verified:
   `mystviewcheck` 117/117 (the four new lantern legs over the old 113),
   `mystcheck` 1246/0 (state untouched), `mysttapcheck` 42/42, and the beat
   legs — the desktop and phone full runs on real input both ending `atrus`,
   the cut's arrival frame now wearing its light.

2. **The rotted boat the beach's caption promises reads as a featureless
   lump — a seven-sided cylinder and a stick, no stem, stern, ribs or keel.**
   The beach's caption is "The beach below the cliffs — a rotted boat", the
   cliff path's edge label says "the wrecked boat on the beach", and the
   beach's expect law holds the boat landmark in frame — but the world's
   answer is one rotated seven-sided cylinder with a 2.6-unit mast stick: no
   hull ribs, no stem, no stern post, no keel line, no fittings for the rot
   to grip. Under the dusk light it reads as a sand-colored boulder with a
   shadow. The #10777 gallery precedent (prose vs world — the same class as
   round 29's gap 1) says the dressing belongs to the world, not only to the
   message. Recorded for the ladder, not shipped (one game change per
   session).
   **SHIPPED (#11021, POLISH stage, slot d, 2026-12-25)**: `beachedWreck()`
   replaces the lump with the world's answer — a small fishing hull heeled in
   the sand with its keel line seated on the sand under the bilge curve, a
   three-segment raked stem broken short at the bow, sternpost + transom at
   the stern, five frames standing through the rotted-away near planking,
   tholes and a knee for the rot to grip, a gunwale broken in three, and a
   snapped mast with its spar and yard fallen in the foreground debris field.
   The hull body keeps the `boat` landmark (the expect law still holds it in
   frame); every named part is tagged `userData.wreck` and counted by a new
   DEV-only `wreckParts()` census, which `mystviewcheck` turns into ten law
   legs (keel, stem, sternpost, transom, rib ≥4, gunwale ≥3, thole ≥4, mast,
   spar, knee). Gates: `mystviewcheck` 127/127 (the ten legs over the old
   117), `mystcheck` 1246/0 (state and terrain laws untouched),
   `mysttapcheck` 42/42; prove-red — muting the rib census tag reddens the
   rib leg (126/127) and restoring returns green. The beach stays the
   lantern law's one exception by design: the frame carries the sea's bounce
   and now also answers its caption.

Scout notes (SCOUT MYST rotation #29, #10777, slot c, 2026-12-24): found: 2

Played as a player on desktop (1280×720, real keys and real mouse) and phone
(390×844, real touch), plus a landscape leg (844×390): the canonical 156-step
route of seed 27 (`?seed=27`) on all three form factors — desktop 0 anomalies,
phone to the atrus ending with all eight pages home and 27 nodes visited,
landscape to the same ending on the same route — plus the beat no rotation had
taken with real input:
the GEAR GALLERY sub-quest the canonical route skips. Two insertions where a
player naturally stands (the steel lid the moment the switch panel solves; the
Stoneship observatory's drive-gear right after the AMATEM note), then back to
Mechanical's tower base to play the whole sub-quest: the bronze wall panel, the
four carried gears seated through the panel's own seat buttons, the niche, the
Descriptive book. Driven with real input only: keys for start / turn /
Enter-close, mouse clicks at tapBoxes coordinates verified with `pickAt`, real
touchscreen taps at phone scale, DOM panel-button clicks for the dials, levers
and seats — no `action()` hook shortcuts. 0 pageerrors on every leg. Ruled out
on this leg, not gaps: the gallery's bronze reads as bronze under the dusk
light (polished brass would go black — #10727's law held in the leg's shots),
the lid's swing reads toward the player, each seating's prose matches the
plaque's own order, and the island dial rides its slot from the first frame.
One player-visible disease filed and built in the same session (gap 1 below);
one recorded for the ladder (gap 2). Three driver-side traps from the same leg,
recorded so the next rotation does not re-chase them, none of them game gaps:
`pickAt` does not bounds-check, and a wide backfill plane at an oblique turn
projects a tapBox far beyond the window (the beach's backPath measured
2277×1374 css px at turn 0) — a driver that trusts the raw scan clicks an
off-screen point that lands nowhere and the route cascades silently; chrome
buttons and the virtual pad ride above the canvas, so a pickAt hit under them
gets its click eaten (landscape's first backPath hit landed on the WATCH stack);
and a swallowed click (node and message unchanged) cascades a route exactly
like a missed one — the scout now verifies every step's effect and retries
once. The game itself is unaffected by all three: a human taps what they see,
and sees when a tap answered.

1. **The gear gallery the prose promises had no physical answer in the world —
   the whole sub-quest was a set of invisible pick planes.** `mechWalk` carries
   three act spots — `gearWall` ("a bronze wall of five gear-slots"), `gearLid`
   ("the gear behind the sealed lid"), `nicheBook` ("the niche behind the wall")
   — and the scene dressed none of them: the tower base showed its slabs, gears,
   cage, lever, panel, pipes and barrel, but no wall, no lid, no niche, no book.
   All three fell back to #9859's invisible 12-unit pick planes, so the player
   opened the seating panel through invisible bronze, seated gears into slots
   that were not on screen, and read a niche that was not there — while the
   game's own voice promised the art five times: the wall's message ("Five brass
   slots in the tower's wall, each stamped with a sigil — the sun and moon, the
   five-spoke star, the wave and the wheel, the three meshed cogs, the island
   dial … Behind the bronze, something counts to five"), the lid's needMsg ("A
   steel lid, riveted and cross-braced, set into the tower's stone at shoulder
   height"), the niche's needMsg ("a seam runs square through the stone — a
   niche, sealed, its edges honeyed with old wax"), switchSolved ("Somewhere a
   sealed gear-lid clunks aside") and takeGearMech ("stamped with three meshed
   cogs"). gears.js was pure and honest ("the five brass slots in the wall of
   Mechanical's tower"); the world was empty. Round 28 (#10702) dressed one gear
   (the chanLid shelter) — the same class, one layer down.
   **SHIPPED (#10777, scout round 29, slot c)**: the bronze wall stands at the
   gearWall bearing — base on the yard floor, framed, riveted, five slots in the
   plaque's own order, each a recessed collar with its engraved sigil and the
   gear that swells home when the hand seats it; the island's dial rides its
   slot by law from the first frame (fixed, gears.js), and seated gears take the
   chanGear glint law (#10698/#10727): one warm flash as it lands, a readable
   floor after, the raised stamp showing only with its gear. The steel lid hangs
   from a top hinge at the gearLid bearing, riveted and cross-braced to shoulder
   height; the switch chain swings it past horizontal toward the player and the
   tower's own gear waits behind — web wearing the spot, stamped with three
   meshed cogs — and once the hand lifts it the recess stands empty (the gone
   law). The wax-seamed niche sits a metre below the slot row, clear of the
   wall's own centre tap: at five seatings the seam slides aside and MYST's own
   Descriptive book comes forward off the bronze, wearing the spot so the
   reading click lands on it. #10727's brass law throughout — diffuse brass at
   metalness 0.3, never 0.6: polished brass goes black under the dusk.
   Verified: `mysttapcheck` grows a mechWalk leg — all three spots drawn and
   tapped at the gallery pose (one left turn from the arrival; wall 100×98 css
   px at 390×844, lid 41×42, seam 31×31 — the sub-thumb slivers noted, #10159's
   rescue law covers them as it covers the cave's water plate), centre taps hit
   each, a real touchscreen tap on the lid answers its own need prose, and the
   wall opens the gears panel; `mystcheck` 1246/0 (state untouched);
   `mystviewcheck` 113/113 with the bearing law at 82/82 dressed spots (worst
   8.2°) and the dominant surface at 37% — the wall is a section on the tower
   face, sky over the shoulder; `mystplay` 58/58 (the solver route still wins);
   and the beat leg itself — 156 route steps + the 12-step beat on real input,
   0 anomalies, 0 pageerrors: the lid insertion lifted the tower's gear at the
   switch solve, four seatings swelled the gears home ("FIVE. The last gear
   drops home and the whole wall turns at once"), the niche opened and the book
   answered the click with its own prose.

2. **At phone scale the tower-top control-room doorway is a 6-pixel sliver
   behind the gantry controls — tapping the doorway a player can see answers
   the button or the lever, never the door.** Measured at 390×844 with the
   door open: the `enterRoom` doorway projects to 65×93 css px, and a 6 px
   pick grid over that box returns `mechDoorBtn` on 114 of 160 cells and
   `mechSendDown` on 31 — the gantry controls' pick regions (their real meshes
   plus #10159's thumb-rescue ring, which does not shrink with the scene)
   cover the doorway's projection; only a 65×6 strip along its top edge and a
   12×12 corner at bottom-left still pick `enterRoom`. The identical grid at
   1280×720 returns `enterRoom` on 851 of 1180 cells: generous on desktop, a
   pixel hunt on a phone. #10159's rescue law covers the 31–42 px slivers
   (the gallery's lid and seam, gap 1) — not 6 px. A phone player who taps the
   doorway they can see gets the button sinking home a second time, or the
   lever, and no door; this round's own phone leg stalled 116 steps at this
   node until its scan grew a fine pass. Recorded, not shipped: one game change
   ships per session and this one is the gallery (gap 1); the fix belongs to a
   scene pass at mechTop — give the doorway a thumb-wide answer that does not
   fight the controls in front of it (wear the spot on the open door frame's
   visible face, or keep the controls' pick regions off the doorway at phone
   scale). Ladder: rung 3, player-visible feel.
   **SHIPPED (#10817, #10810, slot c)**: the open doorway wears its own face —
   the dressed passage plane at the opening (z=14.12) answers a thumb's tap
   where the gantry controls used to steal the ray: phone cone `enterRoom`
   12/165 (7%) → 57/165 (35%), desktop 73% → 81% (generosity kept), a real
   tap on the face walks through to mechRoom, and the shut-door law holds.
   Verified: `mysttapcheck` grew the mechTop leg (the face drawn and tapped
   at the phone pose), prod verified — live chunk `Myst-DqX-A44V.js` carries
   the doorway-face marker. Recorded here (#10833) so `parseGaps` declines
   the bullet and the picker stops phantom-kicking the gap.

Scout notes (SCOUT MYST rotation #28, #10702, slot c, 2026-12-24): found: 1

Played as a player on desktop (1280×720, real keys and real mouse) and phone
(390×844, real touch), plus a landscape leg (844×390): the beats rotations
25–27 had never taken with real input — the whole rocket spine to the surface
ending (the AMATEM note at the Stoneship observatory, the reader-plate seam in
the cave, the silo, the saddle, the ignition, all five ride stages and the
splash) on BOTH form factors, the brother trap after the WHITE page (the red
book's crimson flight and the sirrus fate screen), a wrong sounding stone (the
buzzer and the reset), the marker solve followed by a real page reload, and
the full spine on all three form factors. Driven with real input only: keys
for start / turn / Enter-close, mouse clicks at tapBoxes coordinates verified
with `pickAt`, real touchscreen taps at phone scale. Seed 27 pinned
(`?seed=27`), the canonical 156-step route. 0 pageerrors on every leg. Ruled
out on this leg, not gaps: the reload test's fresh start is the documented pin
law — `?seed=` beats the notebook (#1008), so it beats the save too, and the
seed itself rode the reload (27 → 27); the landscape leg plays with no rotate
lockout; the trap's fate screen, the rocket ride's five stages and the
wrong-stone buzzer all answered exactly as written. One driver-side discovery
that is NOT a game gap, recorded so the next rotation does not re-chase it:
the route's `closeBook` step presses Enter, and with the book already closed
Enter is `activateSpot()` — at the library that seats the white page at the
pedestal and ends the game (atrus) mid-route, so a tour testing the brother
trap must stop at the blueBook step, one before.

1. **The Channelwood gear the wheel's bite promises never showed itself, and
   every pixel of it belonged to the red page.** The bite message says "far
   inside the wheel-shelter something old unlatches" — but on screen nothing
   changes: the shelter stays a shut wooden box, and the gear's whole
   projected box sits behind the shelter's dressed meshes, so a full 360° of
   turns finds ZERO canvas pixels where a click picks the gear — every one of
   them picks `pageChannelwoodRed` instead (measured: 0 exposed at all eight
   turns; 387 only AFTER the page is taken). The player who hauls the wheel
   for the gear clicks the glinting brass and is handed the page; the gear —
   one of five, "Five, to open something that should stay shut", the niche
   behind the gallery wall holding MYST's own Descriptive book — is only
   reachable in the one order the game's own solve route (gear at step 108,
   page at 117) declares impossible with a mouse. Five independent runs across
   two sessions and both form factors hit it — not flakiness. The game's own
   prose had promised the missing art three times: the spot's need message
   "The shelter lid is shut", the bite's "something old unlatches", the take
   message "from the opened shelter" — no lid existed in the scene.
   **SHIPPED (#10702, scout round 28, slot c)**: the shelter wears a real
   hatch on a top hinge (mech `chanLid`) that swings out past horizontal when
   the wheel locks and stays open — "the opened shelter" is now the take
   message's true word — and the gear rides to the mouth's inner side (world
   az -50.7, the side a thumb reaches, the same law as the haul grip's -26),
   face to the player, swelling home on the existing `chanGear` mech and
   spinning with the five-spoke star stamp the take message promises. Dressed
   and nearest at its own pixels, it wins the ray the way #10159's law
   intends; the spot's yaw is re-measured to -48 for the bearing law (#10214).
   Verified: `mysttapcheck` grows a chanWheel leg — the gear drawn at the
   arrival pose at 390×844 (60×35 css px), the centre tap hits it (the page no
   longer steals the ray), a real touchscreen tap lifts it, and once the gear
   is gone the page stands behind it; `mystcheck` 1246/0; `mystviewcheck`
   113/113 with the bearing law at 79/79; and the full desktop rocket route
   re-run on real input lifts the gear at step 108 with no not-clickable note
   and still ends on the surface.

Scout notes (SCOUT MYST rotation #27, #10658, slot a, 2026-12-24): found: 3

Played as a player on desktop (1280×720, real keys and real mouse) and phone
(390×844, real touch): the beats the two previous rotations had skipped — the
whole spine on real clicks (dock → cliff path → landing → palm illusion →
stairs → tower door → belfry → the Mechanical flight → the cage), the switch
panel solved from its own spot, the cave plates → door → cage chain,
Channelwood's channels → wheel → observatory, and the endgame on both form
factors (eight pages, the white page, the bind, Atrus's cabin, the safe,
Stoneship, the two endings' approach). Driven with real input only: keys for
start / turn / Enter-close, mouse clicks at tapBoxes coordinates verified with
`pickAt`, DOM panel-button clicks for the dials and levers — no `action()`
hook shortcuts. Seed 27 pinned (`?seed=27`), the canonical 156-step route.
0 pageerrors on every leg. Ruled out on this leg, not gaps: the phone rotate
card is the known dismissible flow (round 22); the DEV `goto` pose hook leaves
the previous arrival message on screen (harness-only); `mystplay`'s
rocket-ride margin is harness timing; the `mystviewcheck` phone-dots law is a
stale metric filed on its own. Two driver-side discoveries that are NOT game
gaps, recorded so the next rotation does not re-chase them: the link flight
gates every canvas click for its ~3 s starfield (`probe().link` non-null — a
player watching the flight waits the same way), and the solver route's lever
steps assume the SWITCH PANEL is already open, where a real player first
clicks the spot that wears it. Two more, found building this round's phone
proof: a need-gated spot answers a premature tap with its need message while
the mechanism runs — the cage takes a few seconds to sink down its rails
after the call lever (`boardCar`'s `mechCarDown`) — so a tour that taps the
instant a step lands derails; wait for the mechanism and step in again, the
way a player does. And a fixed sample grid can miss a spot's exposed pixels
on the small letterboxed strip (the beach's back path: all nine grid samples
landed on marker proxies, yet a whole-region scan found the path exposed on
the first turn) — scan the projected region for ANY pixel that picks the
spot before calling it unreachable.

1. **The message band ate clicks: the Mechanical Room's floor plates could not
    be pressed with the mouse or a finger on either form factor.** The bottom
    band (the `bg-black/70 min-h-[52px]` strip carrying the arrival message and
    the press/focus cue) is display-only — no handler of its own — yet it owned
    the bottom strip of the screen: both mechRoom plates (stepPlateD,
    stepPlateE) project into exactly that strip, and a nine-point overlay probe
    found EVERY sample point of both plates hitting the band's DIV instead of
    the canvas. A tap on a plate died on the black bar; the plates → door →
    cage chain was reachable by keyboard cone but not by the point-and-click
    contract (#9859) that says every spot answers the mouse where it sits.
    **SHIPPED (#10658, scout round 27, slot a)**: the band wears
    `pointer-events-none` — display-only chrome cannot own the pixel beneath
    it, and the plates answer the mouse again on desktop and phone.

2. **On a phone the floating stick's left half ate every tap on a left-side
    spot — half the screen answered the thumb with an anchored stick instead
    of a click.** The island draws on a phone as a letterboxed strip with the
    pad chrome in the black bands below it, except the floating stick's
    full-height left-half zone (#4331's default), which hung over the strip:
    the dock's ring markers, the cliff path's markers and the beach's back
    path all projected into the left half, and every tap there pinned the
    virtual stick — the spots were unreachable without first turning them into
    the right half, against the game's own first verb, "click / tap what you
    see to move, turn, and use". **SHIPPED (#10658, scout round 27, slot a)**:
    the pad's default controller type is now the cross (`type: 'dpad'` on the
    #4331 declaration) — the cross keeps the turn/step verbs and its chrome
    rides in the band under the strip, so the strip stays 100% tappable, and
    the stick and the full cluster stay one PAD-chip switch away for anyone
    who prefers them (#4331's verbs ride the same channels). Verified on a
    real phone leg: a left-half marker taps through to the canvas
    (elementFromPoint = CANVAS, the click lands), the cross's left and right
    arms turn the view, and the chip switches back to the stick with its zone
    intact.

3. **On a phone every tap that opened a panel also ghost-clicked the button
     under the finger — the star dials could be corrupted by the very tap that
     opened the panel, into a state the route's clicks could not solve.** React
     flushes synchronously on pointerup (a discrete event), so a tap that opens
     a panel leaves the browser's tap-derived compatibility click (mousedown /
     mouseup / click, ~15 ms later) hit-tested against the NEW DOM: whatever
     dial button, safe dial or switch toggle now sits under the finger takes a
     click the player never made. The phone tour proved it on the star panel —
     all four dial clicks "landed" (zero not-clickable notes, panel stayed
     open), yet the puzzle never solved and the Channelwood door stayed locked;
     the event log showed the opening tap itself emitting `click` on a dial
     button (`firesTouch: true`, no pointer sequence on the button), leaving
     dial 1 at 1 before the first route click. The same ghost click swaps the
     safe's combination and flips switch toggles. **SHIPPED (#10658, scout
     round 27, slot a)**: the canvas cancels `touchstart` (one non-passive
     listener) — that suppresses the whole compatibility mouse chain for
     touches that begin on the canvas while pointer events (the drag cue,
     tap-to-commit) are untouched; a touch that begins on a panel button never
     reaches the listener, so a real finger tap on a dial still clicks.
     Verified: a canvas tap opens the panel with no compatibility events and
     the dials stay 0-0-0-0; a real tap on a dial button still increments it.

Scout notes (SCOUT MYST rotation #26, #10628, slot a, 2026-12-23): found: 1

Played as a player on desktop (1280×720, real keys) and phone (390×844, real
touch): cold-load attract tour, then the beats the rotation had not toured
recently — the Stoneship Age end to end (dock → deck → observatory) and the
Selenitic mountain side (throne room → terrace doorway → switchbacks → the
summit gear slot and its moon), the Stoneship beats plus both Selenitic
terrace nodes on the phone after dismissing the rotate card with PLAY IN
PORTRAIT. 0 pageerrors on every leg. Ruled out on this leg, not gaps: the
phone rotate card is the known dismissible flow (round 22); the DEV `goto`
pose hook leaves the previous arrival message on screen (harness-only, no
player sees it); `mystplay`'s rocket-ride check has a ~1 s margin on its
splashdown sample and flipped twice under suite load — quiet-machine and
clean-base runs are both 58/58, so it is harness timing, not the game.

1. **The Selenitic terraces read as standing on nothing: at selGate and
   selTop the camera eye sat centimetres above the gravel bed (4.5 against a
   bed top of 4.44; 9.5 against 9.38), so every surface between the player's
   feet and the mountain wall rendered at a grazing angle — the #9361
   gravel-and-flagstone dressing (0.06 slabs, 0.2-scale grit) compressed to
   sub-pixel and stretched to a featureless grey/green smear across the
   bottom ~40% of both frames, while the wall, steps and moon carried all
   the depth.** A hide-the-mesh probe isolated the band to the bare `TX.grey`
   floor box showing between the eye and the wall: the dressed bed was
   edge-on, its boulders and tufts a few pixels tall at 5–15 units. Measured
   on both form factors before and after.
   **SHIPPED (#10628, scout round 26, slot a)**: the eyes lift off the bed —
   selGate 4.5 → 5.3, selTop 9.5 → 10.2 — so the bed's top face opens into
   the frame, and the mid-terrace wears a silhouette haul: six selGate
   boulders (0.42–0.7 scale, seated off the steps' pick ray and the moon's
   sightline), three dressed-stone slabs with real 0.14 thickness and stoneD
   tone against the gravel, five selTop ledge boulders whose tops stay under
   the new eye line so the takeGear ray passes over them. Both nodes re-shot
   on desktop and phone: the terrace reads as ground with edges, slabs and
   stones against the wall. Gates: `mystviewcheck` 113/113, `mystplay` 58/58,
   `mysttapcheck` 18/18, `mystcheck` 1246/0.

Scout notes (SCOUT MYST rotation #25, #10562, slot d, 2026-12-24): found: 1

Played as a player on desktop (1280×720, real keys and real mouse) and phone
(390×844, real touch), plus an 844×390 landscape leg: cold-load attract, the
island's opening question on real clicks (markers read, the forechamber panel
opened, the true count dialled and set — Atrus's letter answers), the spine on
real clicks (dock → cliff path → landing → the palm illusion → stairs → tower
door → belfry → the Mechanical flight → the cage ride), the cave on both form
factors at all four turns, and the phone pad / message band / worst-case carry
row. 0 pageerrors on every leg. The round-24 lead was checked first:
`mystplay` is 58/58 on the current base — the hub-book / starfield /
splashdown beats the round-24 driver saw fail are fixed by the #1031/#1035
linking work that merged after it — while `mysttapcheck`'s cave section was
still red and crashing (0 plates after its "one left turn", then a TypeError
on the missing seam). That staleness is the harness half of bullet 1 and is
fixed with the fix below. Ruled out on this leg, not gaps: the phone rotate
card is the known dismissible flow (round 22); `ladderUp` answered the ray at
t2 even before the fix (the shell is `noPick`, so the backfill plane outside
it was reachable) — the read gap, not an input gap; the `mystviewcheck`
phone-dots law is a stale metric (it measures the dots div's stretched flex
box, 66px tall, while the row itself is one line at 151px — reproduced on the
untouched base commit 8656a2a and filed as its own bug note, not this round's).

1. **The cave never read as a room: the arrival pose stood OUTSIDE the
   radius-9 shell, so t0 showed the cavern as a cutaway diorama — the rock
   floor a floating disc with the skirt's hanging rim and stalactite legs in
   frame over a brown void — and t1–t3 faced empty sky with nothing at all in
   frame.** The look page owns "the cave is a room, not a dome over sea … a
   rock skirt closes the shell's hanging rim so the room sits on a base"
   (#10326 item 3), but the pose (`[0, 1.7, -14.5]`) was authored against the
   old dome-over-sea build and never re-seated when the room grew: at 14.5
   units from the shell's centre the camera stood outside a radius-9 sphere,
   so the near wall was behind the player and every frame looked at the room
   from outside it. The hub node every playthrough crosses (library ↔ cave ↔
   the Ages, and the rocket seam) showed a floating model at arrival and four
   turns of void besides; the star code's dome read as a dark mass seen from
   without instead of a ceiling overhead. Measured at the old pose: t0 framed
   the disc + skirt + legs over void; t1/t2/t3 framed nothing (one bare
   frame, 675×291 css px of invisible plane, on a 1280×720 stage).
   **SHIPPED (#10562, scout round 25, slot d)**: the pose seats on the rock
   floor inside the shell — `pos [0, 1.7, 3.4]`, node yaw 180 so t0 faces the
   content cluster — and every spot yaw is re-measured as the world bearing
   from the seated pose (starPanel 180, channelwoodDoor 155, rocketDoor −154,
   the cone's own frame, 0 = +z / 90 = +x). The library ladder is dressed on
   the +z wall (two rails, five rungs) so `ladderUp` rides real geometry: the
   bare-spot backfill places its plane 12 units out, outside a radius-9 room,
   and t2 now frames the climb the caption promises. A cool lamp at the wall
   puts the climb in light (the interior light law's min fell to 0.109 on the
   dark rails; it reads 0.495 over three lights after). `mysttapcheck`'s cave
   section tests the seam at the arrival pose instead of a turn that no
   longer frames it, and guards the missing-seam path that crashed the run.
   After: t0 is the room — floor underfoot, the star-chart dome overhead with
   all four true stars in frame, panel / door / fall / spires seated around —
   t1 and t3 are walls, t2 the lit ladder; mystcheck 1246/0, mystviewcheck
   112/113 (the one red is the pre-existing gate-metric bug above, green on
   the fix's own laws), mysttapcheck 18/18 where it was 9/10 + crash, 0
   pageerrors, before/after frames in the PR.

Scout notes (SCOUT MYST rotation #24, #7294, slot b, 2026-12-23): found: 1

Played as a player on desktop (1280x720) and phone (390x844), real keys, real
mouse, real touch: the spine on real clicks (dock, cliff path, landing, palm,
stairs, cabin, safe, tower, Mechanical, library), the Mechanical leg (walk,
cage, room, spectator, plates), the cave star panel and channelwood door,
then the Channelwood channels — the node round 23 never toured — on both
form factors: the flood lever, the float, the wheel, on real clicks and real
taps; plus a 28-node × 4-turn pick sweep on the real pick path that found
the round's gap. 0 pageerrors after the fix; every pre-fix pointer event on
chanChannels threw.

1. **chanChannels was pointer-dead on every device, and its float was
   unclickable even by ray: the boardRaft spot wore a `THREE.Group`, which
   has no geometry.** The raft at the head of the channel is a group of four
   planks; the group carried `userData.spot = 'boardRaft'`, so registration
   pushed a geometry-less mesh into `hot`, and `thumbRescue` read its
   `boundingSphere` unguarded — every pick call on the node (real click, tap,
   even mouse-move hover) died in a `TypeError`, and the ray itself could
   never hit the group either (`intersectObjects` is non-recursive). The
   keyboard/pad cone still reached the spot — the solver's proven route ran —
   but the mouse and the finger could not: the float, the node's headline
   target, was invisible to pointer input on desktop and phone alike.
   **SHIPPED (#7294, scout round 24, slot b)**: the spot now rides the four
   dressed planks (the group keeps only the `chanFloat` rise), `thumbRescue`
   skips geometry-less meshes, and the class is gated twice in
   `mystviewcheck` — a `geoSpots` audit that no spot tag anywhere wears a
   geometry-less mesh, and a ray gate that the float itself must answer the
   sweep's strict rays. Proven by hand before the fix (every `pickAt` on
   chanChannels turn 0 threw; real clicks logged pageerrors and moved
   nothing); after: 0 throws, real-click and real-tap routes flood → float →
   chanWheel on both form factors, 113/113 viewcheck, 1246/0 mystcheck.

Scout notes (SCOUT MYST rotation #23, #10390, slot a, 2026-12-23): found: 1

Played as a player on desktop (1280x720) and phone (390x844), real keys, real
mouse, real touch: the full middle tour on real clicks (dock, cliff path, the
landing's palm illusion — the tower door's key — stairs, cabin, tower door,
belfry, the Mechanical book, the matchbook, library, the shelf note, the
fireplace burn, the Selenitic flight, the sounding stones with their
order-gated buzz, the moon view, home) and the rocket leg (seam, silo, board,
ignite through landed — all six ride phases — then the surface and Atrus
endings); the safe panel opened, Escape-closed, reopened and outside-click-
closed; frames judged against the look page (silo, Mechanical, Selenitic,
moon, both endings). 0 pageerrors across every run. Ruled out on this leg,
all driver or design, not gaps: the "scrim does not close on an outside
click" was a probe coordinate landing outside the letterboxed game area (the
scrim spans x 124-1156 at 1280x720; inside it, all three close paths work);
the tower door's "shut tight" is the palm reveal gate by design (the solver's
chain passes it); the stone buzz is the order gate by design; the rocketDoor
48432px offscreen pick box is a tapBoxes proxy artifact.

Scout notes (SCOUT MYST rotation #24, #10465, slot e, 2026-12-23): found: 1

Played as a player on desktop (1280x720) and phone (390x844), real keys, real
mouse, real touch: the island's opening question (every marker stele read by
tap, the forechamber panel dialed and thrown — wrong count refused, true count
answers with Atrus's letter), the star terrace (the wheel face opens the ring
panel by real click, the rings aligned by the panel's own buttons, the hub
plane walked to the cave), the safe (dialed open by real taps on the panel's
digit buttons, the blue book out), the sphere (opened by tap, the posts
sang, the dials set), the library's page story to its end (the white page
glimmered, the red book slammed — the sirrus trap flying and landing by real
tap, link `trapRed` → pending `sirrus` → the ending screen), and the Atrus
ending through the solver. 0 pageerrors across every run. Ruled out on this
leg, all driver or design, not gaps: the library book tap that answered the
pedestal's message was a probe landing mid-flight (the link guard refuses
input while a flight rides — settled, the same tap fires the trap); the
wheel's sub-thumb ring knobs (14-19 css px on the phone, no thumb rescue) are
covered by the face→panel path, whose buttons are ≥44 px; marker2's 22x55
phone box keeps its near-miss rescue; the gear shelter's shut lid is the
axle lock by design.

- **SHIPPED (#10465, scout round 24, slot e) — the star terrace's spoke haul
  could not be tapped: the wheel's own ring face stole every ray that landed
  on the haul plane, on every form factor** (scout slot e 2026-12-23, #10465
  rotation round 24): the five-
  spoke haul (#1017) was the only control that opened the wheel-shelter
  (`wheelBite`) and freed gearChan — one of Mechanical's five gears — yet no
  tap or mouse click could haul it anywhere. The chest-height pick plane that
  stood in for the above-frame arm (#10239) lost every ray to the wheel's
  dressed ring face: `pickNdc`'s law is "dressed geometry wins; the invisible
  pick planes only answer where no real object stands" (#10159), and the ring
  spanned the plane's whole footprint — desktop 234x269 px plane, `pickAt` at
  its centre read `starWheel`; phone 88x101 px plane, the same. Real taps on
  the plane opened the ring panel; the spoke stayed at 0; `wheelBite` never
  fired by tap; the shelter stayed shut; the gear was unreachable in real
  play. Only the keyboard/pad focus cycle reached the haul (`viewSpots` +
  `activateSpot` bypass the ray) — an invisible input in a point-and-click
  game. Witnesses: six real taps at the plane centre on desktop and phone —
  spoke 0, `wheelBite` false, the panel message every time; the hubBook plane
  (wheel centre, where the torus leaves a hole — no dressed geometry on the
  ray) answered correctly (`pickAt` → `hubBook`, tap → the cave), proving the
  plane machinery itself works when nothing dressed stands in its footprint;
  the solver reached `wheelBite` only because it dispatches `wheelTurn`
  directly. **SHIPPED**: the notched ray's handle dresses itself — an iron
  haul grip with a boss disc (the ring's own hole would let a centre tap fall
  through to the face behind) at the housing's front corner, a stub bar back
  to the groove, and a rope climbing to the notch above; grip and rope wear
  the wheelTurn tag, so the dead plane is gone (tagged spots get none). The
  bearing is yaw −26 because this camera's +yaw is world-left: a phone thumb
  taps the screen-right half (#7238's tap surface), so the grip wears that
  side. After: real taps haul on desktop (1280x720) and phone (390x844) —
  spoke 1, 2, BITE in three taps; gearChan then answers a real tap ("A RED
  page from channelwood — it belongs in a book upstairs."); the ring face
  still opens the panel and hubBook still walks to the cave; 1246/0
  mystcheck, scoped lint 0 errors, 0 pageerrors.

1. **On a phone the late-game HUD row was unreadable: the carry + age-chip
   run overflowed off the right edge, clipped mid-word, while the RED/BLUE
   page dots squeezed to a three-line vertical stack.** The chips are
   adjacent `<span>`s with no whitespace between them, so there is no
   soft-wrap opportunity: at 390 css px the right flex item's min-content is
   the whole run and it measured 579 css px wide — right edge at 638 of 390 —
   past the viewport, while the dots wrapped to 66px tall. A phone player
   could not read their own hand or their linked Ages in the late game.
   **SHIPPED (#10390, scout round 23, slot a)**: the right item is now a
   wrapping flex row (`gap-x-2` keeps the desktop spacing the `mr-2` gave)
   and the dots refuse to wrap (`shrink-0 whitespace-nowrap`), with a
   `mystviewcheck` pin on its own 390x844 page parked at the worst-case carry
   (`nearRocket`): the dots stay on one line and nothing passes the
   viewport's right edge. Proven red by hand before the fix (66px tall, right
   edge 638 of 390 — the only two failures in the suite); 111/111 green
   after, `mystcheck` 1246/0 held.

Scout notes (SCOUT MYST rotation #22, #10331, slot c, 2026-12-23): found: 2

Played as a player on desktop (1280x720) and phone (390x844 portrait and
844x390 landscape, real touch): cold-load attract (the tour visits dock,
cliffPath, landing, stairTop; the four Spectator lenses live on the clock),
Enter, real-key turns and focus cycling, real-mouse clicks on the dock stele
and the forechamber panel, then a 28-node sweep with a per-node hotspot
census at all five turns (every outdoor node answers somewhere — bare spots
ride their invisible pick planes, #10159), the full 156-beat solve on the
live machine (all four Ages landed, six panels, both brothers' books and
their pages, the Atrus card and its Space restart), WATCH mode and its
takeover, and both phone legs (tap-to-start, pad chips, canvas tap). 91
distinct player-facing messages read; zero pageerrors across every run.

1. ~~**The ground wore flat colour patches instead of grain — every outdoor
   field, and the beach where the opening puzzle stands, read as a patchwork
   of hard-edged flat quads at player scale.**~~ The 400-unit terrain field
   took its fbm map at repeat 1, so the noise's coarse octave ran 16-25 world
   units and each flat-shaded facet wore one flat colour: the shore showed as
   beige-and-grey patches under the markers while the message promised
   shingle, and the same patchwork stood under every Age's ground (the
   sweep's 28 frames). The field now repeats the cloned map 20x — the coarse
   octave lands near a metre, grain within the same palette and light — with
   anisotropy 8 so grazing views under the player's feet keep it (the shared
   TX instances stay at repeat 1 for the props that dress themselves with
   them). **SHIPPED (#10331, scout round 22, slot c)** with a `mystcheck`
   pin naming the law and its floor: repeat 1 (mutation-proved: the pin went
   red at 1244 pass / 1 fail) or a deleted clone goes red; 1245/0 green
   after. Before/after frames: the beach mid-ground and cliff foot wear
   grain where they wore patches.
2. ~~**The beach foreground still wears smooth pale quads over the grained
   ground — a third flat layer the terrain and chop hides do not own.**~~
   With the fix above the mid-ground, cliff foot and boat read as grained
   ground, but the foreground third of the beach frame keeps hard-edged
   smooth quads (cool grey, warm beige, a white patch) — and they survive
   `hide(400)` (every terrain field gone, the sea bare) and `hide(96)` (chop
   sheet gone), so they are neither the heightfield nor the chop. **SHIPPED
   (#10346, slot c)** — the layer was named by elimination a layer-hide could
   never name: a world-position mesh dump plus a colour hide proved the quads
   were the foam puffs of `dressSea`'s waterline ring (`foamLine(id, 1.5, 200)`,
   colour `eaf4ee`, 1754 instances island-wide). The layer hides could never
   catch them twice over: their widths are continuous hash values
   (`1.7 * foamScale`, never an exact 400/96/2400) and build-time flags miss
   them because all 15 view groups pre-build at startup. The puffs were
   correctly seated on the coast but, two to four units from a seat, their
   1.5-3.4 x 0.9 hard rectangles plastered the player's feet — cool grey over
   water, warm beige over sand, white where the pulse peaked. The fix is the
   puff's own ink only (seat law, pulse and pure `foamAt` sampling untouched):
   each puff now wears the #5056 smear idiom's soft alpha (`smearAlphaTex`,
   memoised) and `depthWrite: false`, so the waterline reads as a wash of surf
   at every distance instead of a field of cards — the beach foreground reads
   as shore wash over grained sand. A `mystcheck` pin names the law
   (mutation-proved: full revert of the material went red at 1245 pass / 1
   fail; 1246/0 green after). Before/after frames: the hard sheets at the
   feet and along the waterline are gone in both the desktop and phone beach
   legs; cliffPath, dock, selSound regression legs unchanged.

Scout notes (SCOUT MYST rotation #19, #10146, slot e, 2026-12-22): the island
was played as a player would, with fresh eyes on the surfaces the solve run
never touches — every ending, every wrong-order beat, the phone's tap path.
Attract on a cold load (the tour visits dock, cliffPath, landing, stairTop,
library; the four Spectator lenses live on the clock), Enter to start,
real-key turns and the cliff climb, then the full 156-action solve beat by
beat on the live state machine with every starfield flight waited out — 90
distinct player-facing messages read, 30 milestone frames, zero pageerrors to
the Atrus card and a Space restart to the dock. The three fates round 18
never saw were then played on fresh pages: the red-book trap flew its crimson
starfield with the cover frame and its caption band, the blue-book trap its
cobalt one, and both landed their fate in state — and that is the find
(bullet 1): built + shipped in this PR. The rocket was ridden for real (the
seam's reveal plate, the note pressed to the reader-plate, the silo; the
ignition switch refused before the saddle with its own line; ignite →
liftoff → ascent → coast → reentry → splashdown on the loop's own clock to
the `YOU LEAVE MYST` card), and the phone leg tap-to-started and tap-walked
the dock (a trusted tap on the path spot moved the player — the tap path
answers). Ruled out, recorded so round 20 does not re-hunt them: (1) the
rocket seam's look → open → enter triple click is shipped law — the reveal
plate teaches it ("The door reads what you bring it"); (2) a wheel ring
already at its mark only answers "clicks over" under the solver's absolute
dials — a real click always takes a notch, so no player ever sees a no-op;
(3) the three mystplay advisories this round (phone-lens column, 2× paint,
landing-breath) are round 17's documented multi-page frame-starvation
artifacts — rerun once per rule 3 and moved on; (4) the trap flight's
starfield and caption band are #838's shipped law and fly clean.

1. ~~**The two trap fates never reached the fate screen — a player who took a
   brother's book was left standing in the library with no card, no restart
   prompt and a silent fall.**~~ #838 gave the red and blue books their own
   starfield flight and parked the fate in `pending` for the loop's tick to
   land — but the landing runs on the frame loop's LINK branch, which dropped
   the tick's events and never handed the frame to the ending screen: the
   `SIRRUS IS FREE — AND YOU ARE NOT` / `ACHENAR IS FREE — AND YOU ARE NOT`
   cards, their `SPACE / TAP — LINK TO MYST AGAIN` prompt and the `endBad`
   fall all stayed behind a screen the trap could never reach, and
   Space/Enter/tap — every one gated on the ending screen — were dead. Round
   19 caught it on the red book: the flight flew, the fate landed in state,
   and the frame never left the library.
   **CLOSED by this PR (slot e)** — the link branch now plays the landing's
   events and hands the frame to the ending screen, the way the ride branch
   does for the surface fate and `doAction` does for Atrus. Proved able to
   fail: the new `mystplay` trap leg found no `h1` and a dead Space before
   the fix; after it the card reads, the prompt offers, and Space links back
   to the dock with zero pageerrors. The library-vs-card screenshot pair
   lives on #10146.

Scout notes (SCOUT MYST rotation #17, #10011, slot d, 2026-12-22): the island
was played as a player would — attract on a real key, a full 156-action
desktop run to the Atrus ending at 1280×720 (83 frames, zero pageerrors), and
phone legs (390×844 portrait + 844×390 landscape) driven by trusted CDP touch:
the rotate hint with its PLAY IN PORTRAIT escape, tap-to-start, the stick pad's
turn/step verbs, the USE and ↺ face buttons, canvas hotspot taps, and the panel
surface (safe dials under trusted taps, book panel open/close). Bullet 1 is the
top gap: built + shipped in this PR. Ruled out by probe, not by eye: the message
band reading the wrong arrival line under hook dispatch (a DEV artifact — every
real input path is gated while a leap flies: keys, pad, canvas and the watcher
all wait, so no player-paced action can race the flight's caption), the
carried-items readout's repeated tokens (two meanings — ⚙ gears vs linked-Age
names, glyph and colour set apart, #9251's readout by design), and the mystplay
phone-lens column / 2× paint / landing-breath / hub-book-starfield advisories
(multi-page frame-starvation harness artifacts; a clean single-page probe shows
the landing breathing and the Spectator stacking in one column, and the flight
itself carries mid-flight — noted on the issue, not fixed here per rule 3).

1. ~~**On a phone the puzzle panels' left-half controls are untappable — the
   floating stick's zone sits above the card and swallows the thumb.** The
   stick zone is `fixed left-0 w-1/2 z-40 pointer-events:auto` and
   VirtualControls renders after the panels, so at equal z-40 the zone won the
   tie and painted over the card's left half: `elementFromPoint` at safe
   dial-0's centre returned the stick zone, and a trusted tap there was a
   no-op (`000` stayed `000`) while dial-2 outside the zone answered (`011`).
   Seed 42's safe opens on dial-0 (code 658), so on a phone the Stoneship Age
   — and its two pages — were unreachable: a soft-lock, not a rough edge.~~
   **CLOSED by this PR (slot d)** — the Panel scrim now wears z-50, so the
   card beats the stick zone in touch order on every panel (safe, star, wheel,
   sphere, markers, gears, switches, spectator, soundbook, both trap books).
   Taps outside the card still land on the scrim and close — now true on the
   phone's left half too (previously the zone ate them and steered a stick
   behind the card). Proven on a 390×844 phone by trusted CDP touch: all three
   safe dials answer their own centre (the point owner is the button itself;
   taps advance 000→100→110→111), and a taps-only run reaches the seed's 658 —
   the safe swings open, the panel closes itself, the Stoneship link is
   granted, zero pageerrors. Desktop is untouched (no stick zone exists
   off-touch): the panel opens, an inside-stage outside-card click still
   closes, `mystcheck` 1241/1241 and `mystviewcheck` 107/107 hold.

Scout notes (SCOUT MYST rotation #16, #9965, slot d, 2026-12-22): the island
was played as a player would — attract on a real key, a desktop leg over all 28
settled arrival frames at 1280×720 (every node settled and shot, a 12-spot
panel sweep clicked through the hook, the star wheel parked untouched), and a
phone leg (rotate hint with its PLAY IN PORTRAIT escape, tap-to-start, the
stick pad driven by real CDP touch); zero pageerrors and zero console errors
across every run. Bullet 1 is the top gap: built + shipped in this PR.
Ruled out by probe, not by eye: the Selenitic landing's ring elements (the
Age's own motif — torus rings in the Age's stone read as the signature rings,
not stray orbs), the WATCH button on the title (#1656's deliberate
start-and-watch tap, not a stray control), the arrival caption staying stale
under a hook `goto` (a DEV-probe artifact — real travel rewrites the band),
and the portrait strip layout (the guided rotate-hint state, with its escape).

1. ~~**The Selenitic landing's water is a dead grey sheet — the first frame of
   the first Age wears no water at all.** The dome's sea plane is drawn at
   opacity 0.25 (selSound: 0.2) and its near-field chop sheet then inherits
   `min(0.38, 0.25 × 0.42)` ≈ 0.105, so the pinned chop swell (0.30 —
   "Selenitic chops"), the texture drift and the green depth ladder are all
   invisible under the ghost sheet: a census of the water band measured
   luminance sd 1.2–2.7 against the dock sea's 16–23 — flat as a dry board,
   in the one frame that sells the Age. The original's moonlit water shimmers.~~
   **CLOSED by this PR (slot d)** — the dome planes now draw at 0.68 (selSound
   0.6), so the water carries its Age: the pinned chop swell, the grain drift
   and the green ladder read through while the drowned garden still shows
   (32% transmission). The law is pinned at the source in `mystcheck` (the
   dome sea planes draw at opacity >= 0.5) — a pixel probe cannot own it: the
   water band's static geometry (the Age's own rings) reads the same sd dead
   or alive (measured 22.2 at both opacities), so the draw-side opacity IS the
   law. Proven by the before/after landing pair at 1280×720 (water-band census
   sd 2.7 → 5.5–6.4 at equal mean — structure, not brightness) and the law
   proved red by reverting the opacity (1240 pass, 1 fail; 1241/1241 restored).

Scout notes (SCOUT MYST rotation #15, #9859, slot a, 2026-12-22): the island
was played as a player would — attract on a real key, a desktop leg over all 28
settled arrival frames at 1280×720 (the full dock→cave walk, the star panel
solved with real DOM clicks, solve()→'atrus', every hot spot ray-probed) and a
phone leg (rotate hint, tap-to-start, the stick pad driven by real CDP touch,
turn 0→1 confirmed); zero pageerrors across every run. Bullet 1 is the top gap:
built + shipped in this PR. Bullet 2 stays open as of this note; closed after it
by slot a (#9903, the link's dust layer + brighter streaks); bullet 3 stays open.
Ruled out by probe, not by
eye: the shelfNote/fireplace feedback (works via state().message), the portrait
spectator single-column (correct), the dock water wedge (intentional geometry),
and the phone pad flow (real-touch stick drag confirmed).

1. ~~**The island's bare travel and look spots wore no pickable geometry — the
   mouse could not reach them. The dock's beach path (`dockBeach`), the open
   sea (`dockSea`) and the other untagged spots had no mesh under the cursor:
   the keyboard/pad cone reached them, a point-and-click could not, so a player
   using the mouse — the 1993 contract — was stuck at the dock.**~~
   **CLOSED by this PR (slot a)** — every bare spot now wears an invisible pick
   plane: a DoubleSide, opacity-0 plane 12 units out along the spot's yaw, sized
   to the spot's cone and tagged `pickProxy` (scene.js). `pickNdc` (index.jsx)
   cone-gates the picks — dressed geometry always wins nearest-first, and among
   pick planes the nearest-heading spot wins — so the planes never steal a
   dressed spot's ray. Proven end-to-end: a real mouse click on the dock's
   centre now travels `dock`→`cliffPath` via `dockBeach`. Two new `mystviewcheck`
   mouse laws walk all 112 poses: every on-screen bare spot is clickable (43
   poses) and every bare travel/look spot is reachable in some pose (40/40); the
   interior-light law now skips the pick planes (they are not surfaces), so all
   107 checks hold.

2. ~~**The link's starfield is sparse and dark against the original's dense
   field.** `link.js` paints the star streaks from a 240-streak table, but the
   transitions read as a near-black void with a few faint streaks — the original
   Myst's star-field is a dense, bright wheel of light. The fix is a
   deterministic dust layer plus brighter streaks in `link.js` (keeping the
   240-streak table) and extending the `mystcheck` laws to pin the density.**~~
   **CLOSED by #9903 (slot a)** — the 240 streaks now ride a second
   deterministic table (`linkDust`, 560 points, same hash contract, no
   `Math.random`) that drifts outward slower than the streaks — parallax — and
   twinkles on its own phases, over a pure core glow at the wheel's heart; the
   streaks carry a real alpha floor (0.34+), longer tails and thicker width,
   and the 240-streak table itself is untouched (a law pins its length).
   Proven by the before/after link-ride pair at 1280×720 and six new
   `mystcheck` laws (dust world-constant, mote legality, density >=300 motes /
   >=550 light marks at 55% of the flight, no streak below 0.30 alpha, bright
   mean); both law groups proved red by hand — dust stripped → 2 fail, alpha
   reverted → 1 fail.

3. ~~**The arrival caption can land mid-flight.** On a `link:` ride the node and
   its caption swap at the seam, but the incoming node's arrival caption can
   appear while the star-field flight is still resolving — the original lets the
   rider settle before the arrival line reads. A minor fidelity note, recorded
   here rather than fixed this session.~~
   **CLOSED by #9911 (QA lane, studio)** — a leap now carries its arrival line
   in `linkCaption` (state.js): the band keeps the line before the book through
   the whole starfield, and the tick that clears the field reads the arrival
   caption — the rider settles before it reads. The trap books keep their own
   flight voice (#838), a plain walk still reads at once, and a leap saved in
   flight resumes landed AND read (save.js). Pinned by a mystcheck law across
   all six link doors, proved red by hand (20 fails reverted, 0 with the fix).

Scout notes (SCOUT MYST rotation #14, #9823, slot e, 2026-12-22): the island
was played as a player would — attract on a real key, a desktop tour of all 28
settled arrival frames at 1280×720 with ray probes naming the surfaces under
the suspect pixels, and the suspect frames read at full resolution; zero
pageerrors across every run. Bullet 1 is the top gap: built + shipped in this
PR (#9827). Bullet 2 stays open as of this note; closed after it by the QA lane
(#9835, slateG arrival bed). Ruled out by probe, not by eye: the towerBase drum
(the BackSide shell is real and lit — the frame reads as a dim stone drum, not
open sky), the selGate/selTop foreground sheets (the gravel beds seen at a
0.3-unit grazing angle, closed twice before — #9016/#9361 — and the beds'
curbs and boulders do read at the lip), and the selTop moon's pale neighbour
(a ray through the overlap returns on the disk first — nothing hides it).

1. ~~**The silo's exhaust hole wore the sky as a flat purple pool.** `rocketSilo`'s
   floor is a ring "not a disc: the exhaust has to have somewhere to go" — but
   with nothing under the hole, the arrival ray left through it into the void and
   the frame wore the silo sky's plum under-horizon band as a smooth purple
   semicircle across the bottom third: off every palette the look page declares
   (dusk rock, amber sky), reading as an artifact puddle rather than depth, in
   the one frame the rocket ending lives and dies by.~~
   **CLOSED by #9827 (slot e)** — the hole now drops into an open dark shaft
   (#9745's cage-shaft idiom): a BackSide strata wall 16 units down, a black
   foot, and one dim deep light, so the depth reads as depth and the plum pool
   is gone. Proven by the before/after arrival pair and the new
   `mystviewcheck` exhaust-depth law (the ray through the hole must meet the
   shaft sink): 105/105, proved red by unseating the shaft (104/105, "the ray
   leaves through the hole into the void").

2. **Stoneship's arrival wears a black band underfoot.** `stoneship`'s caption
   promises "a grey island in a still, glass sea", and the look page owns
   "grey sky over wet dark slate" — but at the arrival pose the ridge the player
   stands on takes no light and reads as a featureless near-black mass across
   the bottom ~45% of the frame: the island ends at the waterline and the ground
   under the player's feet is a void, not slate. The sea, the moored hull and
   the observatory all read; the frame's foreground does not.
   **CLOSED (#9835, QA lane gpu3090)** — the arrival bed now wears its own
   slate: `PAL.slateG`/`TX.slateG`, the same blue-over-green-over-red family as
   `stoneG` with 2-3x the linear headroom, on the stoneship `terrainField`
   only, so the shore tint's ~0.45x teal multiply lands as readable wet dark
   slate instead of a void; the deck and observatory keep dry `stoneG` and
   their reads do not move. Arrival-pose census of the bottom 45%: mean luma
   24.9 → 38.1, near-black share 0.588 → 0.022. #7885's ground laws re-pointed
   at slateG and still green (mystcheck 1207/1207, mystviewcheck 105/105).

Scout notes (SCOUT MYST rotation #13, #9734, slot a, 2026-12-21): the island
was played as a player would — attract tours on real keys, a desktop tour of
all 28 settled arrival frames at 1280×720 (124 spot clicks, panels, the
solve→ending run), and a phone leg (rotate hint, tap-to-start, stick pad,
message band) plus a pick/touch diagnosis and a 124-click message corpus;
zero pageerrors across every run. The touch/pick arm works — an earlier
"taps dead" reading was a probe artifact, not a gap. Bullet 1 is the top
gap: built + shipped in this PR. Bullet 2 stays open.

1. ~~**The summit ledge's moon never reads. `selTop`'s caption promises "the
   moon huge overhead" and the look text describes craters, but the disk
   projects off-frame: a pick sweep proved `lookMoon` clickable only at the
   canvas corner — the disk body hid behind the screen-left rock shoulder
   (its center ray cleared the rock top by only ~0.36 units), and the #9028
   per-node pitch and #9314 lookYaw commits pushed even the sliver to the
   corner pixel.**~~
   **CLOSED by this PR (slot a)** — the moon is re-seated to bearing 36°
   left, elevation 23°, distance 50: the sightline now passes around the
   wall (crossing its plane at x≈6.9; the wall spans x∈[−6,6]) and over the
   rock (above y=12 across the rock's z-range). The disk reads huge in the
   upper-left sky with its top limb clipping the frame edge (#9016's
   intent) and craters visible — proven by the before/after arrival pair on
   desktop and phone. Rotations #9/#10 "cleared" the moon by luminance
   because they read the corner sliver, not the disk.

2. ~~**The mechanical cage's deck renders as an unlit black blob. The caption
   promises "the deck grates over the drop", but at the arrival pose the
   deck face takes no light — a near-black slab across the lower frame —
   so neither the grate nor the drop below it reads; the cage interior
   looks like a silhouette, not a machine part.**~~
   **CLOSED by this PR (slot a, #9745)** — the sealed #9028 plate is gone: an
   iron rim torus carries seven chord-box slats with open gaps and two
   stringers under them, so the floor reads as a grate and the shaft shows
   through the gaps; the cage crown is an open brass torus (the solid disk
   was a canopy that threw the sun's whole shadow onto the deck — the
   near-black slab). Below: an open rust shaft (BackSide, outside the view
   probe's solids), four brass rails and a black foot with a dim deep light,
   so the depth reads as depth. A caged lantern on a radial arm below the eye
   line breathes on the flicker law (#8687) with its wash inside the glass, so
   the grate reads as lit machine part, not silhouette. Proven by the
   before/after arrival pair on desktop (1280×720) and phone (844×390);
   `mystviewcheck`'s grate gates hold (17% of frame cells, dominant) and
   `mystcheck` holds 1207/0.

Scout notes (SCOUT MYST rotation #12, #9361, slot c, 2026-12-20): the island
was played as a player would — attract, a desktop tour of all 28 settled
arrival frames at 1280×720 (the goto pose is the canonical arrival pose, #9028),
and a phone leg at 390×844; zero pageerrors across every run. Bullet 1 is the
top gap: built + shipped in this PR. The written list below stays closed.

1. ~~**The Selenitic terraces arrive as a flat green sheet — half the arrival
   frame is one smooth color, and the caption's switchback steps never read.**
   `selGate`'s caption promises "terraces cut into the mountain flank —
   switchback steps climb toward the summit", but the floor the player stands on
   was a thin `moss` slab of TX.selen — the SKY's own hue — tiled flat at eye
   level: the bottom ~45% of the arrival frame was one untextured green gradient
   (#7885's law: the ground leaves its sky's hue family), and the switchback
   steps the caption hangs on read as two anonymous grey boxes against it.
   #9016 gave the summit ledge (selTop) the plateau treatment; the terrace below
   it never got it.~~
   **CLOSED by this PR (slot c)** — the terrace now wears the #9016 treatment:
   a selenG gravel bed (the Selenitic ground, tiled at gravel scale) with a
   dressed-stone curb at the lip, flagstones and grit boulders set into it, the
   bed top held at 4.44 so the tufts and boulders keep their seats. The ground
   leaves its sky's hue family and the arrival frame reads as cut stone terraces
   with the steps dressed against them. Proven by the before/after arrival pair
   (desktop + phone) and mystviewcheck 104/104 + mystcheck 1207/0 holding.

Scout notes (SCOUT MYST rotation #11, #9314, slot a, 2026-12-20): the island
was played as a player would — a 156-action desktop organic run on real keys,
settled arrival frames for all 28 nodes at 1280×720, and the phone legs at
390×844 portrait / 844×390 landscape on real CDP touch; zero pageerrors
across every run. The organic run is how the top gap was found: it stalled at
the Mechanical cage, every ArrowUp re-toggling the call lever instead of
boarding. The phone leg's suspects were cleared by measurement, not by eye:
portrait draws no arrow chips because the floating stick IS the portrait
padtype — and it turns the view (measured turn 0→3→0 under real swipes); the
touch press cue fires under real touch; a backdrop tap closes the tallest
panel; and the rotate hint must be dismissed before tap-to-start answers —
the #1748 law, not a gap. Bullet 1 is the top gap: built + shipped in this
PR.

1. ~~**Keyboard and pad aiming could not finish the game. The aim kept only
   the NEAREST spot of the ±55° view cone, so every second spot sharing a
   cone was unreachable by keys: 37 of the island's 124 spots at
   quarter-turn poses — four traversal blockers (step into the cage at
   mechWalk, through the open door at mechTop, the float at the head of the
   channel at chanChannels, the hub of the great wheel at chanWheel) plus
   the whole marker path (markers 0–4 and 6, and the forechamber panel) that
   gates the ending. Mouse and touch raycast past the cone and were never
   affected; a keyboard-only or pad-only player could walk the island but
   never finish it — at mechWalk, ArrowUp hit the cage call lever (Δ13°)
   over the boarding spot (Δ17°) at every pose, toggling the cage up and
   down.**~~
   **CLOSED by this PR (slot a)** — ArrowDown now cycles the focus through
   the whole cone, nearest first, the label cue naming the focused spot
   (▲ to examine); ArrowUp/Space/Enter activates the focus and falls back
   to the nearest spot when focus is unset or the pose turned away — the
   pre-fix behaviour, so a stray focus never blocks a shot. Turning,
   travelling, a pose reset and a real finger all clear the focus. The cone
   is now a pure `viewSpots(node, turn, flags)` in nodes.js, and new
   mystcheck laws pin the soft-lock's named shape plus the two properties
   the fix leans on: all 124 spots sit inside some pose's cone, and all 112
   poses list their whole cone, never just the nearest (1207 pass / 0 fail).
   Verified live on real keys: call the cage, cycle, board (mechWalk →
   mechCar).

   **Polished by #9335** — the cue was text in the bottom band only, so the
   two mechWalk cone focuses shot pixel-identical scenes: a name in the band
   cannot tell the call lever from the boarding spot 4° away. The focused
   spot now also carries an in-scene anchor: a small amber ring (the cue
   text's own palette) projected onto the spot's mesh centre every frame,
   clamped to the frame edge when the spot is out of view — the cage hangs
   above the mechWalk frame until the lever calls it, and the edge ring both
   reads "focus is up there" and points at the lever its needMsg sends you
   to. Keyboard focus only: mouse keeps the 1993 cursor's job, a touch press
   replaces focus and never shows the ring; the ring unmounts with the cue
   on clear (node/turn change, pose reset, real finger). `data-mystmark`
   names the focused spot for the harness.

Scout notes (SCOUT MYST rotation #10, #9240, slot e, 2026-12-20): the island
was played as a player would — attract, a full desktop run on real keys and
the game's own click/action path through every Age (markers + forechamber
letter, palm illusion → tower → Mechanical, matchbook/pages/fireplace burn →
Selenitic, the cave's star dials, cabin safe → Stoneship deck + observatory,
cage + control room + Spectator, Channelwood flood/wheel/gear/star-drum, the
rocket's three-touch door → silo → ride home), both book endings and the
resume/pause path on an unpinned URL, plus settled arrival frames for all 28
nodes at 1280×720 and phone legs at 390×844 portrait / 844×390 landscape on
trusted touch (tap-to-start, press-cue-release canvas taps, the pad chips,
message-band readability, the tallest panel's fit on both viewports); zero
pageerrors across every run. Player-visible only. Bullet 1 is the top gap:
built + shipped in this PR. Two suspects were cleared by measurement, not by
eye: the selTop caption's "the moon huge overhead" — the disk sits at its
#9016 re-seated spot (NDC −0.76/+0.69, top edge clipped by design) at
luminance 216 against the sky's 133 — and the Spectator panel on a 390-tall
landscape phone: the fit probe scrolls it inside the viewport on both phone
viewports, the `max-h-full overflow-y-auto` law holding.

1. ~~**The rocket's door told a lever story about a reader-plate: the first
   touch on the metal seam printed the generic illusion line — "Behind the
   flickering image your fingers find cold iron — a lever, set into the
   rock" — for the one spot in the game that is not an illusion, and the
   very next click contradicted it by pressing a reader-plate and swinging
   the door open.** Nothing at that seam flickers (the flicker idiom belongs
   to the palm illusion) and no lever is ever found: the rocketDoor spot was
   the only reveal-branch spot without its own message, so the shared
   illusion text fired where it read as false.~~
   **CLOSED by this PR (slot e)** — the reveal branch now takes a per-spot
   `revealMsg`; nodes.js stamps the seam's own line (cold riveted metal
   under the falling water, a reader-plate beside it — "the door reads what
   you bring it"), and the flicker/lever words stay with the real illusion
   (the palm keeps its own `msg`). New mystcheck law: the seam's first touch
   must name the metal and the reader-plate and must never say lever or
   flicker — proven red pre-fix (1193 pass / 1 fail), green after (1194/0).

Scout notes (SCOUT MYST rotation #9, #9181, slot c, 2026-12-20): the island
was played as a player would — attract, a full desktop run on real keys to
both endings (atrus with the eight pages placed, then the red-book trap to
sirrus) with all 95 in-run messages read for story flow, every reached
node's settled arrival frame at 1280×720 with offline pixel-luminance
stats, the four dial panels and the marker/spectator overlays, and phone
legs at 390×844 portrait (trusted touch tap-to-start, the organic stair
climb, library, red book, shelf note) and 844×390 landscape; zero
pageerrors. Player-visible only. Bullet 1 is the top gap: built + shipped
in this PR. Two suspects were cleared by measurement, not by eye: the
selTop caption's "huge moon overhead" — the disk reads at luminance 216
against the sky's 133, the tone-mapped mint sky fooled the eye (the #9016
re-seat holds) — and the phone rotate-card / portrait letterbox, round 8's
designed gate, unchanged.

1. ~~**The library — the hub every Age returns to — arrived as a black
   void: its shell rendered at median 7/255 against the cave's 37 and the
   cabin's 30 (walls 7, floor 23), so the room a player crosses a dozen
   times a run read as darkness around its own puzzles.** The #8203 wash
   lit the hot spots but decayed to ~0.3 irradiance at the radius-7 wall,
   and no centre light can reach that shell without scorching the floor
   under it: the room's own shelves, rug and exits were the void.~~
   **CLOSED by this PR (slot c)** — the wash now carries the shell (16→36)
   and three candle sconces on the shelf tops (the hearth candle's own
   idiom: brass stick, emissive flickering flame, steady light) pool light
   on the east aisle, the book wall and the west aisle — three beat five at
   equal median (13.8 vs 14.2) for two fewer scene-wide lights. The room
   reads as candlelit wood: probe median 19 against a new gate's 12. The
   gate is new this PR: `mystviewcheck`'s interior shell law — the `lum()`
   probe renders each room's arrival frame through the player camera and
   reads the frame's luminance off the canvas; all five interiors pass
   (library 19, cave 40, cabin 34, towerBase 46, towerTop 63). The old
   `lit` law passed while the room was black because it measured hot-spot
   irradiance, not the shell.

Scout notes (SCOUT MYST rotation #8, #9010, slot a, 2026-12-19): the island
was played as a player would after the QA fresh-eyes review of the same
morning — attract, the arrival frame of every reached node at 1280×720
(94 view probes), the three landmark-suspect views ray-diagnosed, and the
390×844 phone leg (rotate card, portrait play); zero pageerrors. Player-
visible only. Bullet 1 is the top gap: built + shipped in this PR. The
`views()` landmark gate itself was wrong in two ways and is fixed here too
(a center ray can never hit a closed building or a ring — the harness, not
the game, was failing the library and the summit gear).

1. ~~**The cliff path arrived under a black ceiling: the player's first
   step onto the island's shore path was a stone slab overhead.** The four
   stepping stones climbed AWAY from the arrival eye — the first tread sat
   at y 4.75, 0.55 above the camera at 1.2 units, so its unlit underside
   was a black slab across the top of the frame — and the far cliff face
   stood on a slot: its bottom sat at the flat's 4.2 while the cut floor
   fell away beneath it (3.5 at z 6, 2.4 at z 3.5), so the dusk horizon
   showed through as a pink seam under the wall the caption calls "a path
   cut into the cliffs above the sea".~~
   **CLOSED by this PR (slot a)** — the stones now follow the cut down
   toward the sea, every tread seated on `groundHeight` at or under eye
   height, and the cliff face is re-seated to the ground (12×12.4 at y 6.6,
   bottom buried in the slope). The arrival frame reads as the caption
   promises: cliff walls left and right, the water corridor between, no
   ceiling. Proven by the same probe that failed it: `mystviewcheck`'s
   cliffPath landmark law was red before, green after.
2. **The summit ledge is a flat green sheet and the moon is not there**
   (filed #9016).
   `selTop`'s caption promises "the moon huge overhead, and a brass gear in
   a wall slot" — the gear reads (center frame, brass ring in its stone
   plate), but no moon appears at any yaw the node can produce, and the
   bottom half of the arrival frame is one smooth untextured green plane:
   the ledge the player stands on has no stone, no grit, no edge — half the
   frame is a color. The 1993 summit framed the moon over the works.
   ~~the old seat could not answer the caption~~
   **CLOSED by #9016 (slot a, fix PR #9041)** — the moon was seated at (30, 17, 26):
   its projected box landed inside the arrival frame while the right rock
   shoulder hid the disk at every heading the node can produce, so the
   caption's moon drew nothing at any yaw. It moved to (29.6, 24.1, 24.6)
   r 8 — bearing 44 deg, elevation 19 deg, the same low-green-white placement
   `selSound` carries — where the sightline clears both shoulders and the
   disk reads huge in the upper-left sky (center NDC -0.76, +0.69; the top
   limb clips the frame edge on purpose, and the right limb passes behind
   the wall shoulder at true depth). The ledge wears the plateau treatment:
   a `selenG` gravel bed (#7885's law — the ground leaves its sky's hue
   family) tiled at gravel scale, a dressed-stone curb at the lip, flagstones
   and grit boulders set into it, the bed top held at 9.38 so every tuft and
   boulder keeps its seat. Proven by a new law in `mystviewcheck`: the
   fan-verified `spotNdc` hit plus the disk center in frame (below).
3. **The cage's deck never enters its own frame.** `mechCar`'s caption is
   "the deck grates over the drop" and the grate is real (underfoot, at the
   player's feet) — but the lens is level and turn is yaw-only, so no
   control ever brings the deck or the drop into frame; the arrival shows
   gears and void. The drop the caption hangs on is never seen. Filed
   #9028 and **CLOSED by #9028 (QA gpu3090, fix PR #9069)** — the pose
   question was decided with a per-node pitch: `mechCar` carries
   `pitch: -0.55` (the grate underfoot), `aim()` applies it after the
   euler set and the `views()` probe mirrors the line, so the deck grate
   reads in the arrival frame (~13% of cells against the 8% law, and the
   dominant surface — `mystviewcheck`'s `mechCar` block).

Scout notes (SCOUT MYST rotation #4, #7294, slot e, 2026-12-17): the island
was played as a player would — attract, the full proven route on real actions
at player pace (every message, panel and book read), all 27 reached node views
and the six panels at 1280×720, the atrus ending, and the 390×844 phone leg;
zero pageerrors. Player-visible only. Bullet 1 is the top gap: filed #8478 and
built + shipped in this PR; 2 closed by #8500; 3 diagnosed by #8500, closed by
#8593 (the shore's four pure laws, this shelf).

1. ~~**The cave's four dome stars — the star code's only in-world clue — were
   outside every frame the cave node can produce.** The true stars rode at
   y 4.9-6.4, z -8.0: outside the radius-9 dome shell and at 61-65° elevation
   from the cave pose, above the top of the frame at every yaw (the camera
   pitch is fixed and turning is yaw-only), while the arrival frame held the
   star panel's blank back face — the `views()` probe named `starPanel` as
   the cave's dominant surface at 40% of the frame. A player arriving in the
   cave saw a stone monolith over the fall pool and specks where the clue
   should be; the room's only clue to its own lock was lit, twinkling and
   never seen, and no control brought it into frame. The 1993 cave view framed
   the star-chart dome overhead.~~
   **CLOSED by #8478 (slot e, this PR)** — the cave pose moved back to
   (0, 1.7, -14.5) so the room reads (the panel a device in the middle
   distance, the fall and the wood door inside the frame), the four true
   stars re-seated inside the shell on the dome face (x ±1.6 tight enough for
   the phone's narrow horizontal fov, y 3.2-4.0, z -6.6 — 12-18° elevation,
   inside the arrival cone at every aspect), and the panel face dressed with
   four brass dial bosses and a carved star so it reads as the dial device the
   star code asks of. `mystviewcheck` grew the clue law: all four true stars
   projected inside the arrival frame (`starsInFrame` on the `views()` probe)
   and the cave's dominant share under 0.35; fail-proven by hand (the old
   seats turned both laws red at 0/4 and 0.4).
2. ~~**The island changes weather mid-walk: the plateau views wear a noon-blue
   sky over a dusk island.** `dock`, `cliffPath` and `beach` wear the declared
   dusk rose, but `landing` and `stairTop` — the same island, the walk between
   them minutes apart — wear `sky: 'day'`, a blue gradient with white clouds
   against the rose bay behind the player. This README's own look page says
   "the island is dusk — rose sky over a teal sea", and `ISLAND_GROUND`'s own
   law counts stairTop among the four dusk views (foam line, sculpt, skirt).
   At the top of the stairway the weather has silently changed, and the dead
   flat grey plateau at the camera's feet (the #7632 residual, still unfiled
   until this note) reads worse in noon light than it would in the dusk the
   rest of the island wears. One sky family per island, as the look page
   promises. Look, not mechanics.~~
   **CLOSED by #8500 (QA gpu3090)** — `landing` and `stairTop` wear `sky:
   'dusk'` like `dock`, `cliffPath` and `beach`, and `idSky's ext branch
   returns the same dusk for every ext view, so the whole island — plateau
   and bay — reads in one sky family. The grey plateau (#7632 residual) is
   untouched; in dusk light it now reads as stone rather than dead noon grey.
3. ~~**Stoneship's sea reads as two waters meeting at a hard straight seam.**
   From the pier the near water wears the Age's teal with live swell and the
   far water a flat matte grey-teal, and the boundary between them is a
   straight line across the frame — not a depth gradient but a material
   change, the coast-band plane meeting the deep plane with the deep ladder's
   ramp landing on a cut edge. The caption promises "a still, glass sea" and
   the look page "teal Stoneship ocean (the biggest swell)"; what the player
   sees is a two-tone tabletop. The ladder needs to ramp across the seam (or
   the planes need to share the tint at their boundary) so the ocean reads as
   one water. Look, not mechanics.~~
   **CLOSED by #8593 (slot e)** — the shore now speaks for itself, in four
   pure laws and one drawn pass. `coastBreak` (terrain.js) swings the drawn
   waterline in and out by up to 0.8 around the water level inside a 0.8-wide
   band — narrow on purpose, so anything seated on the ground more than that
   off the water (the dock tufts, the balustrade, the puzzle beds) keeps its
   pure ground and never moves — zeroed inside every flat carve so the level
   beds stay level, and built from `shoreRhythm`, four incommensurate sines at
   4-30 unit wavelengths so the break is visible at the distances a player
   stands at. `shoreTint` (sea.js) ramps the shore rock white → its own
   family darkened to wet stone → deeper water across a 2.4-wide band, so the
   boundary is a gradient of wet stone and surf instead of a cut edge.
   `shoreSwash` moves the sea's own edge on the same rhythm (the water moves,
   not the stone), so the waterline silhouette is a moving broken line; the
   foam wash rides it at step 1.5 / cap 200, unbroken along the coast. And the
   sea stops lying about land: the chop sheet's alpha fades to nothing over
   dry ground (its swell crests used to film the pier in teal), and the swell
   is capped per-vertex under the pure ground so crests never run over the
   shore. Proven by the mystcheck shore section (the break only touches the
   band; the drawn waterline breaks into 6+ points and inlets on every coastal
   ring where the pure sculpt crosses once; the wet ramp is monotone and keeps
   its family's hue order; the swash is bounded and banded) — fail-proven by
   hand (amp 0 turned twelve laws red). The Selenitic dome's skirt coast keeps
   its own shape: this gap named the Stoneship sea, and the dome's coast is a
   different sculpt.

- **CLOSED by #8603 (QA gpu3090)** — the dome skirt coast was the odd one out
   at its waterline. The one visible coast — the north cut where the crest at
   (0, 95) lifts the skirt through the plane at z≈55–62 — wore no foam and no
   swash, while the cap of 200 foam puffs sat scattered over the drowned north
   pad no player ever reads as shore. Cause: the shore laws read the RAW sculpt,
   and for the dome views raw is the whole uncarved dome — its own waterline
   sits deep inside the flat carve where nothing is drawn, so the raw gate put
   foam on the drowned pad (raw≈0.02 at z≈34) and silenced the true waterline
   (raw≈9–10 at the visible cut). The dome now speaks with an honest voice:
   `foamAt` and `shoreSwash` read the DRAWN ground (the carve is the world the
   player sees), gated on the rise — ground only speaks to the water where it
   rises through the plane. `DOME_WATER` (terrain.js) names the two dome views
   and their water levels, pinned to `SEA_VIEWS` so the lists cannot drift. The
   drowned pad (drawn 0, water 0.02) stays silent; the north cut foams and the
   swash runs it, and the foam traces the dome's true waterline — the rim circle
   about the crest — strongest where it is steepest and thin along the rim's
   shallow-angle corners; selSound keeps its genuine ring coast (r≈58–61) and
   loses the drowned r=62 leak. `coastBreak` stays silent inside the dome by
   design — the dome coast is cone × mask, not the island's broken-line sculpt —
   and `shoreTint`/`wetTint` were already dome-correct (they receive drawn g).
   The island views are byte-identical. Proven by five new mystcheck pins (the
   visible waterline foams; the pad and the island top wear neither foam nor
   swash; the dome foam sits on the drawn skirt, never the drowned flat; the
   dome water table names the sea views it dresses; the break law stays silent
   inside the dome) — fail-proven by hand (before the fix the visible cut wore
   foam 0.000 and the drowned pad wore the cap).

- **CLOSED by #8203** — the island's interiors read as blackness (scout
  2026-12-16, top gap, built same session): the library — the hub where the red
  and blue books, the fireplace, the pedestal and the ladder all live — rendered
  as a near-black room, because each room carried a single weak PointLight
  under inverse-square falloff and one global ambient (`interior` sky, i 0.5)
  that fog swallowed; the cave's dome stars, the star code's only clue, were
  dim points, and the cabin workshop was a dark blur. The fix is a per-room
  light plan, one warm source carrying the frame the way the look page already
  asks of each Age: a hearth wash that reaches the shelves, ladder and pedestal
  plus a stand light over each book in the library; a blue dome glow and a
  panel-face lamp in the cave with the true stars' emissive doubled; a candle
  over the safe, a shelf lamp over the link stones and a room fill in the
  cabin; a mechanism light and drum fill in the tower base; a belfry light and
  fill up top. Proven by a new law in `mystviewcheck`: every hot spot of every
  interior room sits inside two sources at irradiance ≥0.25 (measured 0.43–
  4.33), fail-proven by hand (the library wash cut to 2 turned the law red at
  0.196).
- **CLOSED by #8208** — towerTop's default pose read incoherent: the belfry
  view at the node's own yaw showed the clasp ring, the book and the lever as
  unconnected floating shapes over a blurred stone backdrop, and the gear ring
  at close range filled the frame with no context — a call site #7955's mount
  law missed, so a bare ring rode the air and the "book" was a tilted plank
  with nothing on it. The pose pass makes the belfry ONE mechanism: the cog
  ring rides a shaft and bearing plate into the drum wall (#7955's `mount`)
  and frames the lectern below it; the book of cogs is covers over a page
  block with a spinning cog clasp at the fore-edge; the great lever stands in
  its own pivot housing (base, pedestal, axle at the foot, brass knob at the
  head); four pilasters give the drum wall structure. Spots, acts, landmarks
  and the light law are untouched (mystviewcheck 87/90 — the 3 landmark FAILs
  are pre-existing on main; towerTop's light law reads min 1.7 over 2 lights).
- **CLOSED by #8228** — the dock-side faces of the island buildings were
  windowless boxes: from the water — the player's first look at the island —
  the structures read as undecorated brown boxes, because #7955 windowed only
  the faces the stair-top approaches see and the sea side wore no glass or
  door. The fix is dressing in the #7955 language: the pier's-head
  forechamber wears corner pilasters, a cornice band under its slab roof and
  slit panes (dark glass in stone frames with lintel and sill, never
  emissive) on the sea face and both sides, so the chamber the water-first
  look meets reads as dressed stone from every angle; the clock tower's bare
  fourth face wears its pane, so no face of any island building is
  windowless; and the three pier-head stacks wear chipped caps with foot
  boulders at the waterline, breaking the monolith-box read. Spots, acts,
  landmarks and the light law are untouched — every addition is noPick
  decoration and the pier lantern keeps the island's one warm light. Proven
  by three mystcheck pins (1098/0): the forechamber body carries pilasters,
  cornice and sea-side glass; fifteen panes stand across the island
  buildings; the dock block carries the chipped caps.
- **CLOSED by #8215** — Stoneship's ridge slab filled half the pier frame: one
  flat dark box (`rocks()`'s 10×4×8 slab) dominated the `stoneship` view beside
  the moored hull, and the ridge read as a slab, not a rock the observatory
  stands on. The fix is a new `crag()` builder in `scene.js`: one faceted rock
  mass per call — a unit icosahedron pushed off-round by position-seeded noise
  (shared vertices move together, so the shell never cracks and the same crag
  grows every load), a crown squashed to a seated plateau and a base battered
  outward; the call names the seat (`topY`) and the crown lands on it while the
  base buries `CRAG_SINK` below the ground, so a tower set at `topY - 0.3` is
  set into stone. The pier's ridge is now a chain of four crags on the warm
  banded `rockS`/`rock` textures — long ridge, summit crag carrying the tower,
  west shoulder, low east crag — with talus boulders at their feet. #7963's
  corridor law is untouched: nothing stands east of x +2 and the east crag tops
  out low, so the sightline to the moored hull clears every mass. Spots, acts,
  landmarks and the light law are untouched — every crag is `noPick`. Proven by
  four mystcheck pins (1102/0) and before/after shots of the pier frame.
- **CLOSED by #7885** — the four Ages read as four color grades of one prairie
  (scout 2026-12-15, top gap, built same session): every Age was one hue across
  sky, ground, props and light — Selenitic green everywhere, Mechanical amber
  everywhere, Channelwood teal everywhere, Stoneship grey everywhere — because
  each ground texture sat in its own sky's hue family and `atmosphere()` dyed
  fog and sun the same hue. The fix is ground-only: four new `PAL` grounds
  (`selenG` slate-and-moss, `mechG` rust iron, `chandG` bark-and-moss earth,
  `stoneG` wet dark slate), their four `texNoise` builds in `scene.js`'s TX
  table, and the eleven `terrainField` call sites re-seated onto them — props,
  skies, seas, landmark and storm hue laws untouched. Each Age's frame now holds
  its sky family and its own ground family at once (amber sky over rust ground
  with brass gears standing off it; green sky over a slate ridge and teal
  waterline). `mystcheck`'s palette-separation law pins it: every ground ≥60 RGB
  from its sky's mid stop, the four grounds ≥30 apart pairwise, and Selenitic/
  Mechanical's grounds no longer their skies' own colors — proven to fail by
  hand (Selenitic's ground collapsed onto Mechanical's turned it red, 1040/1).
  The look page above rides the same PR (ART.md rule 1 — MYST had none).
- **CLOSED by #7937** — the island's opening mechanism is back: the marker
  switches. In 1993 the island opens by counting the marker switches set around
  the shore and entering the count on the dock forechamber's panel, which earns
  Atrus's first message. Now: seven steles stand about the dock, cliff path and
  beach; each save's seed stamps 3–6 of them standing (lit), and examining a
  stele tells you whether it stands or lies slack in the shingle. The
  forechamber panel at the pier's head asks the count; the setter-lever's throw
  commits only the count you set — a wrong count is refused, so the panel can't
  be brute-forced. The true count earns Atrus's first message, and the proven
  route opens with the shore-walk beat. The 1993 game has no voice acting, so
  the message arrives as written words read aloud — a letter, not a voice.
  Proven by 23 mystcheck pins (1073/0) and a browser shot of the panel.
- **CLOSED by #7955** — structures read as undecorated primitives: Mechanical's
  gear rings hung in the sky with no shaft, axle or frame under them, Stoneship's
  hull was one flat grey slab from the pier, and the island's buildings were
  windowless boxes from every approach but the stair top. The fix is geometry:
  `gear()` now builds an axle through the hub, a pillow block and the mount the
  call site names — `{ ground }` an A-frame pedestal on a base slab, `{ z }` a
  shaft into the mounting face with a bearing plate and two rim braces,
  `{ column }` a column stand — and every Mechanical gear (four pedestalled on
  the forge floor, two shafted into the tower drum at their own radius, three
  into the mechWalk wall, two on columns past the cage) plus Selenitic's summit
  gear rides one, so no ring hangs bare. The stoneDeck hull is an extruded
  rounded-bilge section with tumblehome sides, a keel, a sternpost, bulwark
  rails with cap and stanchions, and a transom wearing the same curved section
  with three strake grooves — the shipFloat law rides the same group,
  untouched. The stairTop library, clock tower and cabin wear ten window panes
  (four on the drum, three on the tower, three on the cabin) on the faces the
  approaches see: dark glass in stone or wood frames with lintel and sill,
  never emissive — the pier lantern keeps the island's one warm light. Doors,
  spots, landmarks and mech tags did not move; all decoration is noPick.
  Proven by ten mystcheck pins (1083/0) and fail-once (dropping one mount
  reddened exactly its view's pin, 1082/1).
- **CLOSED by #7963** — the moored ship was invisible from the pier. The hull only
  existed in the `stoneDeck` view: from `stoneship` the player saw ridge and
  observatory and no ship at all, though the 1993 Stoneship is the ship's island and
  the pier's own `toShipDeck` spot promises the crossing. The fix is one shared
  `mooredHull()` builder: `stoneDeck` keeps its tagged, `shipFloat`-riding copy
  untouched, and `stoneship` gains an untagged hull moored-still in the +x roadstead
  at (32, 0.75, 14.5) — beyond the coast bar (the heightfield drops under the
  waterline past d 36 from the pier), on the 40° `toShipDeck` bearing at d 50,
  broadside to the sightline. The ridge slab ends at x +2 and the tower/dome moved
  x 0 → −3 so no rock stands between the pier camera and the hull; the pier crest
  dropped 4 → 1 so the camera→hull ray clears it; the east shore boulder moved to
  (14, 1.1, 5), clear of the stern line. The untagged hull keeps mystcheck's one-
  `userData.ship` law and `dressSea`'s float pass away from it — the glass sea stays
  glass. The framing audit still passes both views (`observatory` and `shipMast`
  landmarkSeen), and before/after shots pin the read.
- **CLOSED by #7896 (item 3)** — touch has a hover cue. A press names the spot
  under the finger above the message line (▸ *label* — lift to look), a drag
  slides the cue between spots, the release commits it; a quick tap commits on
  release exactly as a click commits on press. The desktop cursor keeps the
  1993 cursor's job — pointer over a hot spot — and the pad's centre-click
  stays the guided aim.
- **CLOSED by #7967** — the one-page-at-a-time carry rule is back. 1993 let
  the player carry a single page at a time and an unlifted page stayed pinned
  in the world; ours had banked all eight freely, so the original's carry
  tension — the reason pages matter — was absent. `takePage` now refuses a
  full hand ("Your hands are full — a page rides to its book one at a time"),
  the refused page stays pinned where it is, and every take round-trips
  (take → fly home → place → the book closes → fly back out), so no open book
  rides a travel leg; `clampHand` keeps a pre-rule multi-page save honest.
  Proven by three mystcheck pin groups (1094/0), fail-proven: the gate
  removed on purpose reddens the five carry pins.
- **CLOSED by #838/#989/#996** — all four Ages are walkable node sets:
  MECHANICAL and SELENITIC (stage 1-2), CHANNELWOOD (channels + star terrace,
  flood lever floats the raft), STONESHIP (pier, quarterdeck, ridge
  observatory, free on-foot travel to the note).
- **CLOSED by #1005** — the safe, star and sphere codes are seeded per save
  and every clue (note words, dome-star sizes, post sequence) rides the seed,
  as the original stamped them per game copy. Residual: the original kept a
  code for the lifetime of a SAVE FILE; an unpinned reload used to re-roll
  the island (`?seed=N` pins it).
- **CLOSED by #1008** — the seed notebook: the seed lives in localStorage
  (`myst:save-seed`), so a returning explorer finds the same locks where
  they left them; `?seed=N` still pins over the notebook, private-mode
  storage degrades to per-visit islands, and a post-ending restart recasts a
  new island (new stored seed + a one-line hint). Also #1008: while the
  sphere's posts sing, slot *i* visibly ticks ring *i* (panel button amber +
  the post bulb flashing `codes.sphere[i]`) via pure `singTicks()`; the four
  dome stars carry distinct 4-/5-/6-point silhouettes (`STAR_SHAPES`, fixed
  per slot — size stays the only clue) and twinkle on a slow phase-shifted
  emissive cycle, separate from the background point field. The
  sounding-path order (biggest→smallest) and the sun-and-moon detent stay
  fixed — in the original they are world constants, not per-save rolls.
- **CLOSED by #1010/#1014/#1017** — every Age now holds sub-puzzles beyond its
  gate: Selenitic's sphere, sounding path, throne and gear; Mechanical's switch
  chain, cage tower and control room; the Stoneship observatory note; the cave's
  metal seam reads the AMATEM note and the ROCKET rides to a fourth, escape
  ending; the Selenitic sound-book replays the sounding path's true pitches.
  #1017 turned the Channelwood star-wheel from decoration into the Age's axle
  lock: five spokes, one worn notch, one groove cut in the housing under the
  axle — at detent 3 the notch drops home, the falls catch the vanes, and the
  grinding axle throws the wheel-shelter's stone lock over a second brass gear
  (two of five, it said on the tower of Mechanical). #1014 stacked the sky's
  lock on the same wheel: three rings of star-symbols aligned by the
  observatory drum's seeded sky (`codes.wheel`), the Age's linking book sealed
  inside the hub until they stand true — as in the original, where Channelwood
  kept its own way home.
- **CLOSED by #1024** — the Spectator is four live glass lenses, one per
  Age: the green storm with its rings and flash, the teal sea with the
  rocking ship, the forge with meshed gears and sparks, the cloud world
  with the wheel — every picture a pure function of the world clock, and
  each lens stays a sealed grey churn until you link that Age's book.
- **CLOSED by #1031/#1035** — the Ages' books now link through the starfield: page
  cover, seam of light, and ~2.9 s of swirling stars before the Age resolves
  (see `link.js`). #1035 made every Age say goodbye through the field (not just
  Channelwood), shimmered the seam, accelerated the pull into arrival, snapped the
  page cover as its own sound phase, and crisped the streaks at DPR>1. Residual:
  the original also flew the starfield on the red and blue books' trap pulls —
  ours still cut to the ending screens.
- **CLOSED by #838 (stage)** — the trap pulls fly. Touching Sirrus's red book or
  Achenar's blue with the white page armed no longer cuts to the fate screen: it
  starts a real linking flight on the #1031 machinery (`link = trapRed | trapBlue`,
  `linkT = LINK_TICKS`) and parks the fate in `state.pending`; the loop's own tick
  moves it into `ending` on the exact tick the field clears, so the overlay's last
  frame and the fate screen agree — no cut, no dead beat. `LINK_PALETTE` gained the
  two trap skies and `mix` (how hard the stars take the palette's light): a normal
  leap mixes 0.18 (the Ages' light leaks at the edges), a trap mixes 0.42 — its
  field *is* the brother's colour, crimson for Sirrus, cobalt for Achenar, as the
  1993 trap books each linked in their own hue. Mid-trap every input but the loop's
  tick is refused (the same law the rocket ride runs by): you cannot step back out
  of a trap. `soundplan` answers `link:trap*` apart from an Age leap — a heavier
  cover slam and a sweep that FALLS (1250→65 Hz) where a leap rises (90→1400):
  the trap takes you in, not somewhere.
- **CLOSED by #1033 / #838 item 1 / #838 item 2** — SELENITIC is sculpted
  ground: `terrain.js` is a pure heightfield (`domeHeight`) — a grass-covered
  grey dome with a crest, smooth flanks and a skirt that dips below the
  waterline, so the shared ocean meets a real coast instead of running under a
  flat disc. The landing pad and the sounding-path corridor are carved flat
  (rings, posts, stones and the gate keep their level bed), and the two views
  carve their own crest, so the same dome reads correctly from both poses.
  #838 item 1 gave the other three Ages the same law (`AGE_GROUND`/`ageHeight`:
  real coasts, dry-land beds). #838 item 2 closed the last half of the old
  residual ("the ocean elsewhere is still one tiled plane"): `sea.js` pitches
  each Age's water — dusk amber island, green Selenitic chop, teal Stoneship
  ocean, moss-dark Channelwood glass — swells it deterministically, and lays a
  foam line exactly where the sculpt meets the sea. **CLOSED by #838 item 3** — the island
  wears the same law: `ISLAND_GROUND` in `terrain.js` sculpts the four dusk views (the pier
  lands on a shore instead of open water, the path is cut into a cliff that meets the sea
  below, the beach is a rising sand bed with the rotted boat aground, and the library stands
  on a plateau over the low sea), each carved level where the player stands and skirting to
  sea floor, so the foam line and swell dress the island coasts too. **CLOSED by #838
   item 4** — the deep wears the Age too: `SEA_DEEP`/`deepTint` in `sea.js` lay a distance
   ladder on every horizon-sized sea (shore keeps its Age tint, the deep darkens to ×0.55
   with the hue law intact, the last band before the fog lifts back to ×0.72 — the sky's
   return the FMV seas show), and `farSwell` adds long, slow ground-swell past the coast
   band (zero at the shore, ramped to 0.9× the view's swell, wavelengths ~5× the near chop)
   so the ocean heaves hardest away from land. `dressSea` paints the ladder as per-vertex
   colour and adds the far swell to every heave; small planes (the cave fall, Channelwood
   pools) sit inside the coast band and keep the flat tint. **CLOSED by #838 item 5** — the
   horizon wears the sky and carries land: `cloudMirror`/`SKY_CLOUD` drift the view's own
   cloud banks across the mirror band (rose dusk, jade Selenitic, silver Atlantic, white
   cloud-floor) and `dressSea` lifts the deep toward them per vertex; `ISLE_LAW` sets the
   dusk bay in a ring of Myst's own dark headlands and Stoneship's ocean in two far islets
   (`islesFor`), seated on the view's waterline and dressed by its fog. **CLOSED by #838
   item 6** — the skyline carries landmarks: `LANDMARK_LAW` in `sea.js` anchors the
   clock tower (slim w<h, the tallest silhouette on the bay, one warm breathing dial
   r>b) and the dome-crag (jade half-dome on dark basalt — Selenitic across the bay)
   at ONE seat each across all four dusk views: the island is one place, not four
   sets of props (generic headlands stay per-view hash texture; named landmarks don't).
   The empty `stoneship` row is the law table saying the Atlantic keeps its two low
   generic islands; Selenitic, Channelwood and the dry Ages keep their own horizons.
   mystcheck's item 6 section proves anchorage, fog-limit seating, the slim-and-tall
   inverse of the isle law, the jade/warm hue laws, layered separation from headlands
   and the scene wiring; 7 new mutants all die.
  **CLOSED by #838 item 7** —
    the dome carries home and the brothers: the Spectator's fifth optic is the
    island itself at dusk — stars, the low moon, the clock tower slim on the
    ridge with its one warm breathing dial, the jade dome-crag across the bay
    (one seat, the same law as the skyline) — never sealed, because the player
    is standing in it; and Sirrus and Achenar hang beside it in trap crimson
    and cobalt, the corrupted static healing exactly two tears per page
    returned to the right book, the face resolving at 4/4 — the visual twin of
    the message-clearing law the books already run. Freeing a brother still
    costs the white page; the paintings change nothing but what you see.
    mystcheck's item 7 section proves the pane live-and-clocked, the landmark
    hues, the heal-count monotone, the face law, the trap palettes and the
    shell wiring; 7 new mutants all die. **CLOSED by #838 item 8** — the storm
    strikes live: standing in SELENITIC the sky now flashes on the same clock
    the Spectator lens already ran (`storm.js` — 6.4 s cycle, 160 ms decaying
    double strike, whole Age at once), the sea catches it, the haze goes jade,
    and thunder (crack + 110 Hz roll, `thunderCues`) answers 1.7 s after the
    light off the sim clock. The other Ages never flicker. mystcheck's item 8
    section proves determinism, the shared lens clock, Age-only scope, the
    one-sky-at-once law, bounded + doubling envelope, the thunder voice law
    against every swell, the delay and the wiring; 8 new mutants all die.
    **CLOSED by #838 item 12** — the ship floats: standing on the quarterdeck
    the longship lifts and heels on the Atlantic instead of sitting welded to
    its shelf (`stoneDeck` was the one view with “no live mechanism to drive”).
    Pure `shipFloat(t, view)` in `sea.js` samples `seaSwell` at five seats —
    centre, both rails, bow, stern of the moored footprint — and answers
    `{ heave, roll, pitch }`: heave is the average (a sixty-foot hull cannot
    surf one chop crest), the tilts ride the water's own slope, clamped to
    `SHIP_ROCK.maxTilt`. Scope is the quarterdeck alone — the island's rotted
    boat stays beached. The deck carries its cargo (crates, barrel and lantern
    re-parented onto the hull: a heaving deck that leaves barrels standing is
    a prop, not a ship), the loop lifts and rolls the camera with the deck
    (`camGain: 1` — you stand ON it, so the horizon tilts exactly as much as
    the hull heels), and `visions.js` paints the pane's bob and heel from the
    SAME law — the Spectator and the Age rock the ship in step, item 8's
    shared-clock rule on the water. mystcheck's item-12 section proves
    determinism, footprint-averaged heave, the high-side-lifts sign law
    (roll AND pitch, axis-mapping spelled out), bounds, real Atlantic motion,
    Stone-only scope, cargo aboard, camera lift/sway/restore and the pane
    equality; 10 new mutants all die.
    **CLOSED by #838 item 11** — the fifth gear is provably cast in: the island's
    gear sat fixed by law, but `the island's gear comes loose` (neutering
    `if (g.fixed)` in `state.js`) survived `--mutate` — with the branch gone the
    seat action still answered `blocked` through the empty-hand path, so no gate
    could tell the law's refusal from the slot's shrug. The item-9 section now
    asserts the refusal words (`will not come`/`one casting`) and pulls the gear
    from a wall whose seat map records it seated, where an unguarded lift branch
    must answer `gearLift` — the fixed law is load-bearing and the last mutate
    survivor dies.
    **CLOSED by #838 item 13** — the forge breathes: MECHANICAL is the first
    Age to wear Jon's look pass (item 3, "one Age per PR"). Pure `forge.js`:
    `FORGE_SEATS` (one furnace seat per Mechanical view — the drum, the slabs,
    the shaft, the door, the gear-wall), `forgeBreath(t)` (a 0.9 Hz bellows pump
    with a double hammer-flicker, clamped to [0.55, 1.15] — it gutters but never
    goes out), `forgeLight(t,x,z,view)` (breath × squared distance falloff from
    the seat: near brass hot, far ground rust, exactly 0 past `FORGE.reach`,
    and 0 for every non-Mechanical view — the forge stays home, item 8's scope
    rule on light), `ventPuff(t,key)` (per-vent hashed cadence 2.4–4.6 s with a
    true rest gap: a leak is not a valve) and `forgeSparks(n,t,view)` (deterministic
    rise-and-die pool climbing 1.6 m off the furnace). `scene.js` seats one
    breathing lamp + one spark pool in each of the five Mechanical views, tints
    the tower drum and walk slab with the hot bounce, and puffs the blue-page
    vent on its own clock. mystcheck's item-13 section proves determinism,
    envelope bounds and pump, Age-only scope, the distance-law ordering, vent
    rest + cadence clustering, spark climb/burnout/anchorage and the scene
    wiring; 13 new mutants all die (173 total).
    **CLOSED by #838 item 14** — the cloud floor breathes: CHANNELWOOD is the
    second Age to wear Jon's look pass. The 1993 Age floats ON the clouds, and
    that cloud sea is half its light — ours wore one static sun. Pure
    `cloudlight.js`: `CLOUD_VIEWS` (exactly the four chan* nodes),
    `cloudBounce(t, view)` (a ~17 s bank-breath clamped to [0.80, 1.06] — it
    dims but never fails; the one-sky law says every Channelwood view answers
    the SAME gain at the same instant, item 8's storm rule on gentle light, and
    the Δ over the storm's 160 ms is ≤ 0.01: slow weather, not a strike),
    `cloudShade(t, x, z, view)` (a bank crossing: per-view hashed period
    34–58 s, duty 0.55 with a TRUE clear gap — a bank that never leaves is a
    ceiling, not weather — a linear moving front so near planks darken before
    the far edge, and a ragged edge so shadow lines are never straight), and
    `deckLight = bounce × (1 − 0.26·shade)` (a bank only ever takes light
    away). `CLOUD_SEATS` puts one lamp BELOW each view's own sea level — the
    glow comes up out of the clouds, which no other Age does — and its colour
    IS `SKY_CLOUD.channelwood` from sea.js, the very constant the mirrored
    horizon paints (item 12's shared-law rule: mirror and bounce cannot drift
    apart). `scene.js` seats the four lamps on the breath and re-reads
    `deckLight` per marked deck mesh (terrains, driftwood, the blue-page
    bridge, the wheel-shelter) every frame — per spot, not per Age. Scope:
    `cloudBounce` answers exactly 1 and `cloudShade` exactly 0 everywhere else.
    mystcheck's item-14 section proves determinism, scope, the one-sky identity,
    bounds + pump, the slow voice vs the storm, clear sky + real eclipse +
    duty, the front sweep, per-view cadences, deck ordering (≤ bounce, equal
    where the sky is clear, never below floor·(1−depth)), per-spot light,
    seats-under-the-waterline, tint identity and the scene wiring; 13 new
    mutants all die (186 total).
- **CLOSED by #7632** — the stair-top view showed the blind side of every
  landmark it advertised: from the stairway top the library's wooden door, the
  clock tower's warm dial and iron door, the cabin door and the two flanking
  lanterns all sat on the +z face, away from the node that names them, so the
  island's one near landmark was occluded by its own tower and the caption's
  "library stands open" met a blind stone wall over half a frame of empty
  plateau. The faces now sit on the -z side each building shows this node
  (`scene.js` `stairTop()`), and the cabin door wears dark plank so it reads
  against its plank wall. Residual, unfiled: the plateau foreground is still
  a flat grey field at the camera's feet.
- **CLOSED by #7651** — the title screen's only controls hint ("Y — watch the
  proven route") used to be the centered column's last line, and at desktop
  heights under ~680px the column's bottom landed inside the ▶ WATCH pill's
  band (bottom 24% + 44px): the pill covered the middle of the line — measured
  at 1024×620 it swallowed 15.3 of the hint's 16px — so the one key the title
  teaches was the one it hides. The hint now rides the pill's own stack: an
  absolute span 8px under the button, the very key the pill fires, with the
  pill's bottom edge pinned at exactly 24% whether the hint shows or not
  (#1656's thumb line untouched — measured byte-identical before/after at
  620/720/800). Below 540px of height the centered PRESS line and the stack
  cannot both hold, so the hint steps aside there (the pill stays); like all
  attract copy it hides under the rotate card (#1748). mystcheck pins all
  four facts and was proven to fail by hand; measured bounding boxes at four
  viewport heights (1024×620, 1280×720, 1280×800, 1024×500) gate the ship.

Scouted 2026-12-18 by FORGE slot c (`SCOUT MYST` rotation #5, #7294 — the
written ladder was spent this session: flagshipStage and weakestStage both
answered null under LANES-prose ownership, so the lane played Myst as a
player would: attract on desktop, a full run on real keys at 1280×720 and
390×844, every Age view and the interiors photographed and canvas-motion-
probed (byte hashes over 8-second windows, 17 nodes), and the solver run
end to end. Player-visible only. Bullet 1 is the top gap: filed #8649 and
built + shipped in this PR; bullet 2 stays OPEN for the next lane.

1. ~~**The cabin's first view is a brown smear.** On arrival the camera sat
   at (0.3, 1.7, 1.6), yaw -60 — 0.9 units off the workshop's +z wall: a
   stretched plank grain filled the frame, the caption's landmark (the shelf
   of link stones) read edge-on at the right border, and the room's one
   interaction, the black iron safe, was entirely behind the lens. The look
   page promises four worlds "each a dusk-lit place with one living
   mechanism breathing in it"; what the player saw was a wall. Every existing
   view gate passed that pose (the grid skips env surfaces, so the smear
   scored 0% dominant surface; the landmark ray still found the shelf's edge),
   and the candle and shelf lamp (#8203) burned outside the frame, so the one
   room with a flicker read as frozen.~~
   **CLOSED by #8649 (slot c, this PR)** — the cabin pose moved into the
   room's +x/+z corner, (2.4, 1.6, 1.8) yaw -126, facing the safe–shelf
   diagonal: both land in the arrival frame with margin (the safe's projected
   box at NDC x 0.14..0.52), the shelf reads at room scale with its four link
   stones, and the candle over the safe burns in frame — the workshop breathes
   on arrival. The spot bearings follow the new pose (safe -148, shelf -93) so
   the keyboard's center-spot picks what the eye sees. `mystviewcheck` grew
   the readability law: the safe's projected box (`spotNdc` on the `views()`
   probe) inside the arrival frame with a 0.15 margin on every side, and the
   lens not pressed against the shell (`nearEnv`, the nearest env-surface hit
   across the view grid, ≥ 1.4 — envFrac cannot separate a smeared frame from
   a roomy one, both ~0.97 shell cells, but the shell's distance does: 0.92
   vs 3.03). Fail-proven by hand: the old pose turned both laws red.
   #9016 grew two fields on each `spotNdc` entry: `cx`/`cy`, the spot mesh's
   unclamped center in NDC, and `hit` — a 7×7 ray fan over the projected box
   whose first hit must come back on the spot mesh itself (the landmark fan's
   identity test). The box alone cannot tell a seated target from an occluded
   one: the old selTop moon projected inside the arrival frame while the rock
   shoulder hid the disk at every heading. Gates read the center (limbs of an
   intentionally huge target may clip the frame edge); the cabin's full-box
   law stays untouched.
2. **CLOSED by #8681 (forge slot e 2026-12-18 — the threshold breathes).**
   The island's landing was a dead photograph: `amb: 'wind'` played over a
   frame whose canvas was byte-identical across an 8-second window at every
   sample — trees still, dusk sky static, neither the island lantern nor the
   sea swell touching it. Shipped: the wind law (`userData.sway`, a hashed
   per-object beat under a slow gust envelope) leans the landing's crowns and
   tufts while the trunks hold; the bay ring (isle.js `isleGulls`, now five
   island poses) wheels three gulls over the stairway's sky; the island's one
   warm light stands at the stair's foot; and the palm illusion finally
   flickers — its flag used to sit on the group, where the anim law's opacity
   write had no material to land on, so the "flickering" palm never flickered.
   The sea swell cannot reach this frame (the landing sits above the tree
   line, no water in view — mystcheck pins that), and the dome keeps the
   house style's static sky; the breath is wind, gulls and lantern. Gates:
   mystcheck source-pins the law; mystplay's frozen-frame check samples the
   landing's stage three times, 1.6 s apart, and refuses any byte-identical
   pair (proven able to fail: on the pre-fix frame all three came back
   equal). Look, not mechanics — no rule, control or difficulty change.

 3. **CLOSED by #8687 (QA studio 2026-12-18 — the threshold's light, voice and wind).**
    Four look-only polish items on the landing (item 5, the dusk-dome drift,
    was skipped: the house style keeps the sky static, #8681 honored it).
    (1) The lantern glowed but lit nothing — an emissive box with no light
    behind it; each lantern now carries a child `PointLight` (0xff9a40,
    `userData.washBase`) inside the glass, and the flicker anim law drives
    child lights on the glass's own `k`, so the warm wash breathes with the
    flame on one beat — one warm light source carries the dock, terrace and
    stair foot. (2) The landing was silent while the spot messages promised
    the bay's voice: `landing` joins `ISLE_CRY_VIEWS` on a longer leash
    (`ISLECRY_LANDING` — periods 17..26 s, duty 0.08, amp 0.9), one far gull
    now and then, not the waterline's chorus; stairTop stays out (its own
    birds ambience). (3) The palm's flicker had no witness — the illusion
    hides inside the left cliff, out of the arrival frame — so the cliff face
    the trunk hides behind now wears a cold-green additive shimmer
    (`userData.shimmer`) on the fronds' own 3.7 Hz beat. (4) Two of the three
    sway tufts sat on cliff tops outside the frame; the deck's far lip — the
    surface the eye rests on, under the stair-foot lantern — now carries two
    more. All deterministic in the sim clock; the frozen-frame law (#8681)
    still holds. Look, not mechanics — no rule, control or difficulty change.

Scouted 2026-12-18 by FORGE slot a (`SCOUT MYST` rotation #6, #7294 — the
ladder filled first: #8767 outranked a scout re-run, then was refused, held
by gpu3090; the picker's next verdict was MYST): attract, the dock start on a
real key, all 28 node views photographed at 1280×720, and the 390×844 phone
leg (attract, dock, landing, selenitic, cabin) — 35 shots, zero pageerrors
both legs. Player-visible only. Bullet 1 is the top gap: filed #8774 and
built + shipped in this PR.

1. ~~**The cabin is one blown-out orange swirl — every surface the same
   marble, the four link stones unreadable.** The workshop is the room holding
   the safe, the only route to the sea-world's book, and on arrival walls,
   floor and ceiling were one saturated orange cloud with no surface
   distinction: the geometry all read (safe, dial, shelf and barrel as dark
   silhouettes) but the room looked like it stood inside a sunset cloud, not
   a dim wooden workshop, and the four link stones — the player's visible
   record of which Ages they have found — were four unreadable specks. Two
   causes, both from #8203's interior rig: the three warm sources were tuned
   to light the room like a stage (candle 9/reach 18, shelf lamp 5/12, fill
   4/14 — inverse-square at 1–3 m in a 6×3.2×5 box put 1–2.25 on every wall
   from the candle alone, plus the other two), and the plank shell wore
   TX.plank — low-frequency noise meant to tile at furniture scale — stretched
   one full UV across each box face, so what remained was marble, not grain.
   The look page promises "a dusk-lit place with one living mechanism
   breathing in it"; the player got an orange soup.~~
   **CLOSED by #8774 (forge slot a, this PR)** — each source is now a local
   pool: the candle a near flame over the safe (2.0/8, tint eased off pure
   orange), the shelf lamp down at stone height so the stones' own colors
   read (2.0/5.5), the fill low and mid-room so the planks read as planks
   (0.9/9) — the room is dim wood with warm pools, the safe and shelf legible
   on arrival. The shell wears a cloned plank at repeat 3×2, so the grain
   runs at wood scale. No rule, control, pose or difficulty change; the #8649
   readability laws pass unchanged (safe projected box in frame, nearEnv
   3.03). `mystcheck` grew the pin: the trio exists, every source is a pool
   (intensity ≤ 2.2, reach ≤ 9), and the shell's grain is a clone at repeat —
   fail-proven by hand (the old 9/18 candle turned the pool law red).

Scouted 2026-12-19 by FORGE slot a (`SCOUT MYST` rotation #7, #7294 — the
rotation's oldest unheld survivor): a full player playthrough, not a visual
sweep — the canonical route end to end on real actions (dock → 4/4 pages →
the atrus ending), the rocket route end to end (the door's three acts → the
silo → board → ignite → the surface ending), unpinned resume (landing →
landing), and the 390×844 phone leg started and played by touch only; zero
pageerrors on every leg. Player-visible only. Bullet 1 is the top gap: filed
#8906 and built + shipped in this PR.

1. ~~**The title and the ending swallowed taps: a phone player could neither
   start nor relink.** The shell law is "attract first — any key or tap
   starts", and the phone is a declared surface, but the attract and ending
   overlays were plain `absolute inset-0` divs over the canvas with no pointer
   handler of their own — they ate every tap before it could reach the
   canvas, where the correct `startPlay()`/`restart()` branches live. A phone
   visitor's title said PRESS ANY KEY TO START (there is no key), and the
   only tap that moved anywhere landed on the ▶ WATCH pill — the island
   playing *itself*, not the player; the ending promised "SPACE / TAP — LINK
   TO MYST AGAIN" and a tap there did nothing, so a player who reached a
   fate was stuck with no way to relink. Desktop mouse clicks on the title
   were dead the same way.~~
   **CLOSED by #8906 (forge slot a, this PR)** — both overlays now re-dispatch
   the same synthetic `keydown` the WATCH pill already uses
   (`onPointerDown` → `KeyboardEvent('keydown', { code: 'Space' })`), so a tap
   runs the tested key path (`onKeyDown`: attract → any key starts, ending →
   Space/Enter relinks); no new state, no rule change. `attract.js`'s `PRESS`
   reads 'TAP TO START' on a coarse pointer and keeps the shell's original
   elsewhere (the `typeof window` guard keeps the node-side static audits on
   the desktop string; the pinned `{PRESS}` JSX is untouched). Verified with
   real taps and clicks: a phone tap starts the island (the pad shows its six
   chips), a desktop title click starts it, and an ending click relinks to
   the dock.

Scouted 2026-12-19 by QA lane gpu3090 (PC 3090 1, #8920 item 3 — fresh eyes,
resumed claim): a visual review, not an action replay — the canonical route
views and the rocket route (nearRocket → cave → seam → silo → the surface
ending) shot at 1280×720 and 390×844 against `docs/ART.md` and the 1993
original; zero pageerrors on both legs. The desktop views all read (dock,
stairTop flagstones, the cave's four true stars, cliffPath, library,
chanWheel, the rocket climb with its live age HUD, the relink prompt). One
player-visible bullet, the top gap, built + shipped in this PR.

1. ~~**On a phone the message bar sat under the thumbs.** MYST is the one
   title whose bottom-anchored chrome is *text* — the arrival/action message
   bar (`absolute bottom-0`, bg-black/70) — and the fixed VirtualControls
   pad (stick + USE) docks over the same band on touch: the first message
   line was cut mid-word on the dock arrival and the cave note, the two
   frames a phone player reads most. The 1993 game had no pad, so this was
   purely our shell colliding with our own copy.~~
   **CLOSED (QA gpu3090, this PR)** — VirtualControls now publishes the
   bottom-fixed chrome's top edge as `--vcpad-h` on `:root` while the bar is
   drawn (pad rect + any fixed sibling in the lower half, so the PAD · STICK
   chip counts too); the message bar's `bottom` reads `var(--vcpad-h, 0px)`.
   Unset — and therefore pixel-identical — on desktop and wherever the pad
   is not drawn (probe: `--vcpad-h` empty, bar bottom = viewport bottom at
   1280×720); on 390×844 the property measures 122px and both message lines
   read clear of chip and pad. No rule, view or control change.

Scout round 17 (SCOUT MYST, #10012, slot b / M3 Studio 2, 2026-12-22): played
as a player — attract on a real key, a desktop leg (a 28-node goto sweep with
zero mismatches, the solver through to `atrus`) and two phone legs (portrait
tap-to-dock plus six `[data-vc]` pad taps on real CDP touch; landscape
tap-to-dock), then a second pass over the surfaces no earlier round had
photographed: the reading-stand book overlay, the star and sphere dial panels,
the link flight mid-travel, and every phase of the rocket ride. Zero
pageerrors and zero console errors across every run. Round 16 had already
swept all 28 settled arrival frames, so the hunt went after the ride: the top
gap is the game's most dramatic caption playing over the wrong sky.

1. ~~**The ride never reached space: at coast the dusk sky stayed fully lit
   and the "crowding stars" were six dots.** The coast caption promises "Stars,
   without twinkle, crowd the black" and the ascent caption "the dusk thickens
   above you — indigo, then a blue you have never seen, then none at all" —
   but the sky dome paints its own light (`fog:false, toneMapped:false`) and
   nothing ever darkened it, so the coast frame was a muddy purple dusk with
   the old 160-point spiral star column: from coast height the column puts ~6
   dots in the view cone while the caption promises a crowding field and a
   river of light.~~
   **CLOSED by this PR (slot b)** — the ride now darkens the silo's dome with
   the same `darkAt` law that drives the fog and the sun (the dome's color
   multiplies its texture: the zenith goes black first and the horizon dusk
   lasts, and reentry runs it back to full dusk; `gotoNode` restores the color
   and drops the cache, so a ride cut short never carries its night over), and
   `rideStars` is rebuilt as a 420-point shell around the flight path plus a
   360-point tilted river-band (additive, `depthWrite:false`), so coast reads
   as stars crowding the black with a river of light across it. Proven by the
   phase pair at 1280×720 (ascent gradient, coast field) and the post-ride
   dock frame (no leak); zero errors on every run.
   Residual, recorded not built: the coast caption's "far below, a small dark
   leaf with a pale ring of surf" clause — the camera law is horizontal (a
   per-node pitch, no free look), so the island 186 units below is out of the
   view cone at coast height. Delivering the leaf needs a ride-driven pitch
   law (or a scaled island proxy), which is a design call, not a scout fix.

## WATCH key (#1624)

Press **Y** in play (or tap ▶ WATCH): the island plays itself on its own
`solveScript` route. `watchResume(st)` (state.js) walks the proven script from
the seed's fresh state and finds the first prefix junction whose canonical
state equals yours — replaying the suffix from an identical state re-enacts
exactly the proven route, from where you stand. Real dispatches, real pacing
(moves get their fade, links their ticks). Any key, pad press or tap takes the
reins back. A position with no junction — you wandered off the proven line —
reports **no guide yet**; never a fake demo. Node gates in `mystcheck` (#1624);
the browser leg (dock resume, takeover, no-guide honesty) lives in
`npm run watchcheck` — needs `npm run dev`.

## CARRIED-ITEMS READOUT (#9251 item 2)

The top band now also names what the hand holds beyond pages: carried gears
(⚙ + the age they were stamped for, amber), the matchbook, Atrus's observatory
chart and the white page. `carriedItems(s)` (state.js) is a pure read of the
flags that already exist — a gear is "in hand" when `gearHeld && !gearSeated`
(the take flag persists once a gear drops into the wall, so the readout
follows the hand, not the wall, and rides again when a gear is lifted back).
Pages are deliberately not listed — the band's own `holding R/B` counts already
speak for them (#7967). Render-only: no rule moved, no new chrome. Node laws in
`mystcheck`; `__mystTest.probe().carry` and the band's `data-carry` attributes
expose it to browser suites.

## Scout notes (SCOUT MYST rotation #18, #10097, slot b, 2026-12-22): found: 0

The island was played as a player would, end to end: attract on cold load, a
full 156-action desktop solve to the Atrus ending (96 frames at 1280x720,
zero pageerrors across every run), a real-key restart back to the dock, and
two phone legs — 390x844 portrait (tap-to-start landing on the dock, stick
turn 0→1, USE and canvas hotspot taps answering "The ship that brought you is
gone…") and 844x390 landscape, which is a clean frame with no rotate card
(RotateHint is portrait-gated by design). The #7193 resume flow was probed
directly: node, flags and pages are all KEPT across a reload. **found: 0** —
every surface a player touches reads and works at play distance, and the
frame review covered the spectator panel (four lenses, MECHANICAL lit, the
home lens plus SIRRU 0/4 and ACHENAR 1/4 portraits), the star panel (dome,
four dial boxes and the matching "0-0-0-0" readout), the channel-room
caption pair, the pause card (page 1/4, RESUME GAME), the WATCH pill, and
the ending card ("ATRUS COMES HOME" over the dimmed library + restart
prompt). Six stumble surfaces are ruled out here, recorded so round 19 does
not re-hunt them:

1. **The selector page's moon is not a stray render** — it is the shipped
   intent of #9016, not a gap.
2. **The Stoneship black-band arrival** was closed by an earlier round;
   re-checked on this pass and clean.
3. **The sphere dial caption "·-·-·-·" is consistent**, not a glyph leak:
   the state.js mapping emits one "·" per dial box, so the caption tracks
   the dials' box count by law.
4. **The HUD age/matchbook token row** (including the "oSELENITIC" prefix
   glyph) reads two carried-items meanings set apart by glyph and colour —
   round 17's probe already ruled the repeated-token read out (#9251 by
   design); re-confirmed here, not a gap.
5. **The cave and mechanical-age darkness is intentional lighting.** The
   pass's dark-frame flag count was zero; the captions ("The answer is in
   the stars.", the gears-and-ladder beat) carry the legibility.
6. **The stale caption band during link flights** (seen at solve beats
   36/40/55/67/88) is #9911's intentional deferral — `linkCaption` reads on
   the landing tick, pinned by mystcheck lines 909/941. It is a driver race
   in the harness, not a player-visible tear: real input is gated while a
   leap flies, so a player never watches the band mid-flight.

No game code is owed. A scout finding nothing says so and ships the record.

## Phone tap targets (#10159 item 2, 2026-12-22)

At 390×844 the 960×540 stage letterboxes to a 390×219 band (s ≈ 0.406), so
the dock steles measure 22×63 and 14×49 css px and the cave seam's water
plate reads as a 4 px-tall band — slivers thinner than the 44 css px platform
thumb minimum, and a thumb misses them two ways: a **total raycast miss**
(thin dressed geometry; the seam's horizontal `seaPlane` projects to a sliver
near edge-on) or a **stolen tap** (`dockBeach`'s invisible pick plane stands
BEHIND the steles, so a near-miss ray "hits" the plane instead of missing).

The fix is a screen-space **thumb rescue** in `pickNdc` (`index.jsx`): on a
total miss, or when the nearest hit is a `pickProxy` plane, the nearest
visible non-proxy `hot` entry whose projected bounding-sphere anchor lies
within a constant 44-css-px thumb radius (converted through the letterbox
scale) takes the tap. Dressed geometry always wins; the rescue never
overreaches onto a visible object. `pickSweep` passes `fallback = false` at
both call sites so mystcheck/mystviewcheck reachability stays strict — a
rescued tap is not a tap the geometry can prove. Projection note: after the
manual inverse-transform + behind-camera cull, apply
`camera.projectionMatrix` directly — `Vector3.project()` would re-apply
`matrixWorldInverse`.

Measured (`mysttapcheck`, 18/18): every drawn spot answers a tap at its own
centre and a near-miss inside one thumb radius; far taps (sky, cave above the
horizon) stay misses; a real `touchscreen.tap` on a stele reads the marker.
The farthest visible beach point is 93 css px from the nearest dressed spot,
so the sand still answers the plane wherever no dressed spot is near.

**Finding recorded for the issue, not fixed here:** once the pad is visible,
the #384 floating-stick zone (`fixed left-0 top-0 bottom-0 w-1/2 z-40`) owns
the LEFT half of the screen and anchors the stick on any touch there —
forePanel's centre (105, 435) and marker1 (x≈184) are both in that half, so
on a phone a left-half tap turns/steps instead of picking. That is the shared
stick law for every `layout: 'stick'` title (VirtualControls step 5: hide the
pad on keyboard, re-show on first touch), not a MYST pick failure; a
tap-vs-stick heuristic there is a cross-game design change.

## The trap fate carries the fall (#10159 item 1, 2026-12-22)

A brother's book used to end like every other ending: the link field faded
out of a generic black and the fate card popped in on `bg-black/85`, a cut
with no handoff — the one place the fall is *supposed* to feel taken, not
read. Two changes, no rule change (#838 law holds: the overlay's last frame
and the fate screen still agree, no dead beat between them).

**`link.js` — the trap's last approach holds the brother's colour.** A normal
Age slingshots out of the field (#9903's accel law); the trap field does not
throw you anywhere — it takes you. Over the final third of a trap flight
(`pal.mix` set: `holdK` ramp) the star tint mix deepens toward the brother's
ink and the core glow rises with it, so the last frame the envelope fades is
his colour flooding the sky — crimson for SIRRUS, cobalt for ACHENAR — the
same flood the trap narration already describes ("crimson light floods up
through the page"). Normal Ages are untouched (`holdK = 0` when `mix` is
null).

**`index.jsx` — the card arrives, it does not appear.** The fate screen's
veil deepens first (`myst-veil`, 1 s; the trap veils ride in the brother's
radial ink instead of flat black, and ACHENAR's headline now reads cobalt to
match his book), then the headline rises out of it (`myst-rise`, 0.55 s
delay), then the message (1.35 s), then the prompt (2.15 s). Keyframes live
in `index.css` with the shared chrome pattern: subtle opacity moves, fire
once per mount, no re-keyed loops. The `h1` text, the Space/Enter/tap path
and the DOM order are untouched, so `mystplay`'s trap leg reads the card
mid-animation exactly as before.

Verified: `mystplay` trap leg green on both runs (fate lands, card text
exact, Space links back, zero pageerrors); screenshots of the final approach,
the mid-arrival card and the settled SIRRUS/ACHENAR cards on 5180. The
Spectator/phone/landing legs flaked on this box with a different failing set
per run — advisory, unrelated code paths, rerun once per rule 3 and moved on.

## Scout notes (SCOUT MYST rotation #20, #10211, slot e, 2026-12-23): found: 1

Played as a player on desktop (1280x720) and phone (390x844, touch): cold-load
attract, Enter to start, pickAt-verified clicks along dock -> cliffPath ->
landing (the palm illusion's reveal) -> stairTop -> library, the shelf note
read, a real browser reload mid-run, and the trap book at every pose the
library can turn to. What the round turned up:

- **Fixed — the library hub dressed its puzzles on the wrong wall.** nodes.js
  authors redBook at yaw -35, blueBook at +35, pedestal at 0 (the book wall
  the arrival pose faces), but the builder dressed the lecterns and pedestal
  on the door wall (-z) and the hearth at +z against an authored 90. Players
  met the consequence two ways: at arrival the hub's puzzles stood behind the
  lens while the cone law kept insisting they were in front (keyboard focus
  could "use" an invisible book), and at the pose that framed the books the
  cone excluded them — so a click on a plainly visible book fell through to
  outLibrary's pick plane and walked the player out to the stairway. The 1993
  contract (#9859: a spot answers the mouse where it sits on screen) needs the
  dressing and the authored heading to be one heading: the books, pedestal and
  hearth are now dressed at their authored yaws (the lecterns flank the rug at
  +/-35 degrees, the pedestal a stand mid-rug, the hearth on the east wall with
  its fire light and candles), and a new `mystviewcheck` hub gate pins it —
  every pose's cone drawn where the cone points. Mutation-proved: put the red
  book back on the door wall and the gate goes red on `t0:redBook`.
- **Fixed by #10231 — stairTop's cabinDoor never draws.** The cone lists
  the cabin door at the pose that faces it, but the dressed door mesh projects
  into no pose's frame: a mouse click at the stair top cannot enter the cabin
  (the keyboard cone can). The same misplacement class as the hub bug. Round
  21 re-measured the yaws from the node's own camera — cabinDoor -32, and the
  class's unrecorded fourth instance towerDoor 28 (the #303 cardinals ±90
  never matched the art they name) — so the arrival pose now draws and answers
  both doors: a real-mouse drive enters the cabin and the clock tower. A
  `mystviewcheck` gate owns stairTop + cliffPath; mutation-proved (cabinDoor
  back to -90 → red on `t3:cabinDoor`). The rest of the class island-wide is
  #10239.
- **Fixed by #10231 — cliffPath's marker2/marker3 sit off their authored
  yaws.** The stele meshes are built near -10 degrees where nodes.js authors
  -24 (marker2): at the poses the cone lists them they do not answer a click
  where a player aims. The yaws had been measured from the beach camera — a
  different node's lens (#7943's own note says so); re-measured from the
  cliffPath camera (-156 / 149) the steles answer a real click at the arrival
  pose, the pose that frames them.
- **Recorded — the motion census froze four views.** Canvas hashes at t+1.3s
  against t+3.6s across all 28 nodes: 24 breathe; cabin, selGate, selTop and
  stoneObservatory stand still. The look page promises one living mechanism
  per world; these four wear none.
- **Fixed by #10243 — the census's four frozen views breathe.** The cabin's
  candle now moves: the flame's flicker flag was real but its material was
  opaque (the opacity beat had nowhere to land), and the candle light never
  declared the flicker law — the law is now base-relative, so the pool
  flickers around its own #8774 seat (amp 0.5, never the 0-trough that would
  drop the safe's hot spot under the interior light law). selGate's tufts lean
  on the #8681 wind law — the breath between the storm's strikes. selTop's
  slot gear turns at the tower brass's pace; take it and the slot stands
  still. stoneObservatory wears the island's lantern — a watch-lamp beside
  the dome guttering on the flicker law, the frame's one warm source (the
  gull rings stay home: mystcheck's bird law keeps the ridge its own sky).
  The census
  is now a gate: `mystviewcheck` hashes all 28 views' arrival frames at the
  scout's two instants and refuses a frozen view.
- Verified green this round: expedition-notebook continuity across a real
  reload (node, flags and message kept), the phone tap law (18/18), the sound
  census (all 28 views wear an ambience bed, 13 sea views wear swell), and the
  trap book's voice when clicked where it sits ("...fath... rrrr... thhh
  wrriten a book...").

## Scout notes (SCOUT MYST rotation #21, #10314, slot c, 2026-12-23): found: 1

Played as a player on desktop (1280x720) and phone (390x844 portrait and
844x390 landscape, real touch): cold-load attract, Enter to start, the marker
panel's count and setter, the island walk on real keys, the palm illusion, the
tower lever and the Mechanical book, then the Age as a player walks it — the
switch puzzle through its panel ("each lever throws its neighbours too — light
them all"), the gear lid, the cage/door ordering (the release button jammed
while the cage sits in the slot, the send-down lever, the bolts), the mechRoom
plates, latch and spectator, the cage ride home. The fireplace burn into
Selenitic, the sounding stones (the wrong-stone reset), the throne chair's
detents, the summit gear; the cabin safe's three numbers into Stoneship; the
cave star panel into Channelwood — flood lever, raft, the wheel's three rings,
the bite, the gear, the drum's three stars, the hub book home. The page economy
was watched at the books: one page rides at a time ("Your hands are full — a
page rides to its book one at a time"), and the blue page seats in Achenar's
book. Phone legs: tap-to-start, pickAt-scanned tap-to-walk (dock -> cliffPath
on a real touch), pause/resume by touch, canvas contain-fit in both
orientations. Zero pageerrors across every run.

- **Fixed — the observatory's "TRAPPED!!!" note was a one-shot reading.** The
  note pinned beside the chart is the only clue that names the cabin safe
  ("Search the wood cabin — the safe holds the sea-world's book"), but after
  the first click the spot answered with the dome line alone and the hint was
  lost for the rest of the expedition — no notebook surface, no carry label,
  no other spot re-reads it. The game's own shelf note (the safe's code)
  regenerates on every click, and in the 1993 original the dome's note was
  physically pinned and re-readable: the one-shot broke the house convention
  and the original at once. The note is now pinned beside the chart for real —
  first read keeps its framing, later reads carry the dome line plus the note —
  and the `obsNote` flag that keys the rocket reader-plate and the dome-axle
  gear is untouched. A new `mystcheck` block owns it: read twice, the note must
  answer both times and the flag must hold. Mutation-proved: with the old
  one-shot code the gate went red on `the note stays pinned — reading the dome
  again does not erase the clue` (1243 pass / 1 fail); green after the fix
  (1244/0), and the live browser re-read confirmed on the second visit.
- Verified green this round: the switch puzzle's panel copy and solve (five
  levers, neighbour-throwing, the lid unseals), the cage/door ordering and its
  jam message, the carry rule at the pages, the sounding stones' wrong-order
  reset, the throne chair's sun-and-moon detent, the wheel's rings + bite +
  drum readback, the hub book's return to the cave, the marker panel's count
  and setter, and the phone tap law on both orientations (tap-to-start,
  tap-to-walk, pause/resume).
- Driver note for the next rotation: `startPlay()` re-seeds — the attract's
  `codes()` are not the play seed's. Read the codes after the first Enter, or
  every dial in the leg answers the wrong save (this round's first Channelwood
  attempt walked the dials off the attract seed).

## Scout notes (SCOUT MYST rotation #23, #10390, slot a, 2026-12-23): found: 0

The island was played as a player would on both form factors: the v3 driver's
desktop leg (attract on cold load, real-key start, the dock walk, spot picks on
real clicks) and the phone leg (390x844 portrait with the rotate card, 844x390
landscape with the stick pad on a real touch), zero pageerrors across every
run. Six stumble surfaces were chased to ground this round and all six
resolved — recorded so round 24 does not re-hunt them:

1. **The message band's bottom strip looked like a tap dead zone — it is not,
   by measurement.** The band (`pointer-events: auto`, painted over the canvas,
   while the pointer handlers live on the canvas alone) covers the bottom 52px,
   and on desktop no pad ever shows to lift it. probe6 scanned all 112 poses
   (28 nodes x 4 turns) on desktop 1280x720 and landscape 844x390 (pad forced
   visible by a real touch): the worst burial of any spot's projected geometry
   is 31% — the bottom edge of selChair's loose bounding box on the phone — and
   zero spots are >=60% buried (desktop max 17%, mechRoom's step-plate edge).
   The band clips bounding-box edges; every spot's dressed, visible face stays
   clickable. With the pad drawn, `--vcpad-h` lifts the band above it (#8920),
   so the pad-hidden-over-raw-view state coexists with the band only until the
   first touch — and the first touch is what shows the pad.
2. **The cave seam that will not open is the obsNote gate, by design.** The
   rocketDoor spot reads `need: 'obsNote'` (state.js) — the observatory's
   pinned note (#10314) opens the seam, and the full chain (observatory → seam
   → silo → ignite → ride) is pinned by mystplay and mystcheck. A probe that
   skips obsNote and clicks the seam three times gets NO-CHANGE; that is the
   progression law, not a gap.
3. **Portrait's degraded frame is the declared mode**, not a readability gap:
   RotateHint (#1147) is click-through and answers on the first tap.
4. **The stick zone's left-half turns-and-steps instead of picking** is the
   #384 floating-stick behavior already recorded as a deferred cross-game
   finding in "Phone tap targets" (#10159) — not new.
5. **The cave's flat wall** is #10326 item 3's surface. First pass (studio,
   this PR) seated the room: rock floor, fall pool, base skirt. Still open on
   the shell itself — strata courses (a torus-ring attempt read as a cage and
   was dropped), the unlit star panel at arrival distance, and door jambs.
6. **The degenerate 48432px fall-plane pick and the nav desync after a
   NO-CHANGE outCabin** the drivers reported were tooling artifacts of
   probe-side pick calls, not player-visible surfaces; real-input legs never
   produced them.

No game code is owed. A scout finding nothing says so and ships the record.

Driver notes for the next rotation:

- The harness `launch` shares one browser profile: a page opened after an
  earlier run can resume that run's save (#7193) — probe5's "dock" page came up
  in the cave and a dock tap read back `node=cave`. Clear storage or assert the
  arrival node before trusting a cross-page result.
- `--vcpad-h` reads 0px until the first touch (the pad is hidden on keyboard
  by law). Force the pad with `touch: true` plus one real tap before measuring
  band geometry, or you measure the pre-touch layout.
- `pickAt` runs the thumb rescue ON (#10159, fallback=true): picks inside the
  letterbox bars at the screen edge are rescue artifacts, not geometry. A
  geometry scan should read `__mystTest.tapBoxes()` (pure boxes, no rescue),
  which is what probe6 used.

## Scout notes (SCOUT MYST rotation #24, #7294, slot b, 2026-12-23): found: 1

Played as a player on desktop (1280x720) with real keys and real mouse: the
spine on real clicks (dock → cliff path → landing → palm illusion → stairs →
cabin → safe → tower → Mechanical → library, the #23 spine regression), the
Mechanical leg on actions (walk, cage, room, spectator, plates), the cave star
panel and the channelwood door, then the Channelwood channels — the node round
23's tour never visited. The round's driver crashed at chanChannels on its
first real click (`clickSpot('chanFlood')` → pageerror), which is how the
round's gap was found: the crash was not the driver's, it was the game's.
After the fix the same driver's chanChannels legs ran clean, and a dedicated
verify leg proved the node on both form factors — desktop real clicks and a
390x844 real-touch leg (tap the lever → flood; tap the float → chanWheel),
plus a 28-node × 4-turn `pickAt` sweep on the real pick path: 0 throws, 0
pageerrors everywhere after the fix.

1. **chanChannels: the boardRaft spot wore a `THREE.Group` — pointer input on
   the whole node was dead, and the float was unclickable by ray on every
   device.** The float at the head of the centre channel is a group of four
   plank meshes plus a post; the group carried `userData.spot = 'boardRaft'`
   (scene.js). Two independent deaths came of that one tag:
   - **Every pick threw.** Registration pushes every `userData.spot` object
     into `hot` without an `isMesh` check, so the group entered the hot list;
     `thumbRescue` (index.jsx) reads `mesh.geometry.boundingSphere` unguarded
     and a Group has no geometry — `TypeError: Cannot read properties of
     undefined (reading 'boundingSphere')`. The real pointer path
     (`pick(ev)` → `pickNdc` with the rescue on) and the hover path (`onMove`)
     both run through it: every mousemove, click and tap on chanChannels died
     in the handler and logged a pageerror. The player's clicks moved nothing.
   - **The ray could never hit the spot anyway.** `intersectObjects(..., false)`
     is non-recursive and a Group's `raycast` is a no-op: boardRaft was
     unreachable by pointer even with the crash fixed. The pick-plane
     backfill skipped it ("tagged"), so no invisible plane covered it either.
   The keyboard/pad cone reads spot ids, not meshes, so the solver's route
   (state.js: `S('move', { id: 'boardRaft' })`) always ran — the node looked
   finished to every harness that drives it by actions, and only a real
   pointer exposed it.

   **Why 23 rounds missed it.** Round 23's tour never visited chanChannels
   with a pointer; `pickSweep` passes `fallback=false`, so its strict grid
   never reaches `thumbRescue` (no throw) and its rays never hit a Group (the
   spot reads `reached: false` but nothing gates it); `mystviewcheck`'s
   mouse-reach gates prove only bare (`!need`) spots, and boardRaft is
   dressed and `need`-gated (`chanFlood`) — outside that contract by design.
   Every gate that could have caught it was pointed somewhere else.

   **SHIPPED (#7294, scout round 24, slot b)** — three layers:
   - scene.js: the spot tag moved onto the four dressed planks (the group
     keeps `userData.mech = 'chanFloat'` for the rise). The planks are what a
     finger sees; `spotMesh`, `tapBoxes`, the light law and the bearing law
     all read them correctly (first plank bearing −3.6° vs authored yaw 0,
     inside the 10° law).
   - index.jsx: `thumbRescue` skips geometry-less meshes (`if
     (!mesh.geometry) continue`) — defense in depth for the class.
   - The class gets gates: a `geoSpots` DEV hook audits every spot tag in the
     built world for geometry, and `mystviewcheck` adds two checks — no tag
     anywhere wears a geometry-less mesh, and chanChannels' float must answer
     the sweep's strict rays in some pose.

   Proven red by hand before the fix: all `pickAt` calls on chanChannels turn
   0 threw; real mousemove and click logged pageerrors and the click moved
   nothing (node and state unchanged). After: 0 throws on the
   sweep, real-click route flood → float → chanWheel on desktop, real-tap
   route on 390x844 phone, `geoSpots` clean on all 28 nodes (the class audit
   is structural, so it covers every node whether swept or not),
   mystviewcheck 113/113, mystcheck 1246/0, lint:myst 0 errors. The
   pre-existing
   mystplay failures (hub book, starfield, ride splashdown) and the
   mysttapcheck crash (cave seam) reproduce identically on the base commit —
   not this round's, left to their owners.

Driver notes for the next rotation:

- The matchbook lives at Mechanical, not library: round 24's driver clicked it
  at library, the burn never lit, and every Selenitic leg silently returned
  `node=library`. Click the matchbook at Mechanical before the flight leg.
- A spot tag on a Group is doubly dead (ray-invisible + rescue-throwing):
  `geoSpots()` answers the class audit in one call; run it after any scene
  work that adds spots to group-level props.
- `pickSweep`'s `reached: false` on a dressed spot is worth reading as a
  crash suspect, not just a reachability miss — the strict grid skips
  geometry-less meshes silently.


## QA polish pass (#10727, studio, 2026-12-24)

Art & fidelity audit of the #10702 shelter rebuild, photographed at every
chanWheel pose (1280×720, system Chrome) and critiqued against ART.md. Found
and fixed three gaps:

- **The offered gear was a black disc.** Brass at `metalness 0.6` with no env
  map goes black under the dusk light, and the five-spoke stamp wore the same
  brass, so the take message's star had no contrast at play distance. The body
  now keeps diffuse brass (`metalness 0.3`) and a warm emissive floor (0.24)
  once the glint decays; the stamp is polished brighter (`metalness 0.15`) with
  its own 0.35 floor, so the star reads against the disc from every pose where
  the gear faces the player (turns 0 and 3). At turns 1–2 the shelter box
  stands between: honest occlusion, and the #10159 ray law is untouched — at
  the gear's own pixels the gear still wins the ray (centre pick = `gearChan`).
- **The open lid read as a plank in the air.** It now wears real hinge
  hardware: an iron barrel along the hinge axis and two straps crossing the
  panel face, so an open lid is a lid ON a hinge.
- **The latch had no tell of its own** (ART.md bar 4). The bite's square clack
  is the wheel's; the lid's hinge now takes the panel's weight with a wooden
  groan (`chanLatch`: triangle sweep down, then the old lock dropping under
  it), fired once per opening as the lid crosses 0.35 rad and re-armed when it
  shuts.

Ruled-out for the next rotation: nothing new — the eight-pose shoot script
pattern (bite, then turn through the poses, shoot + tapBoxes per pose) is the
cheap way to re-run this audit after any shelter work.

## Fresh-eyes sweep (#11225, studio, 2026-12-25)

Promise-the-prose-vs-world walk of the Selenitic landing (#10777 class): the
cursor labelled a spot "a book bound into a tree stump" and the click answered
"A tree-stump book of six painted pages…" — but the spot wore no mesh at all.
Its pixels were #9859's invisible backfill plane, so the label hung over empty
air and the world never answered the prose. The stump now stands at its authored
bearing (102° from the landing camera, #10214's atan2(dx, dz) law): flared trunk
on a low mound, cut face with two growth rings, three roots, and the open book
bound into its crown, tilted at the reader with six painted pages biggest-to-
smallest — each one a stone of the sounding path — sharing the path's hum-light.
Trunk and book carry `userData.spot = 'soundBook'`, which retires the backfill
plane (#9859's tagged check) and puts the anchor ray on real geometry.

- **The terrace bunds eat anything past r18.** The landing's concentric rings
  (r8/13/18/23, tube 0.7) are walls, not paint: from eye 1.7 the r18 crest
  (y 1.6) sits 4.3 m out and swallowed a stump standing on the flat terrace at
  r≈20 — the first photograph showed a labelled nothing and the ray hook showed
  a noPick torus where the trunk should be. The dressing grows on a mound
  (top y 0.9) that lifts trunk, cut face and book over the crest's sight line;
  the silhouette in the frame is the mound doing its job, not the stump alone.
- **Verify with the ray hook, not the eye.** `ray(x, y)` at the spot's projected
  NDC (`proj(x, y, z)`) names the first surfaces in order: the stump reads
  `CylinderGeometry ud=spot` at d≈8.8 with the crest torus ahead of it.
  `pickSweep` reports the spot `dressed: true, anchorHit: true, reached: true`.

Gates after the fix: eslint clean, `mystcheck` 1249/0, `mystviewcheck` 131/131,
`npm run build` clean. Photographed at 1280×720 (dsf 1): stump + open book stand
left of centre on the horizon at turn 1, pages catching the dusk.

Ruled-out for the next rotation: the sounding path's "six stones of decreasing
size" (the stones exist, scene.js), the shelf Age-stones and the marker steles
(both laws intact). The dead-first-sweep-clicks and the README do-not-re-hunt
records were left alone per the issue body.
