# TIDEBELL

An isometric 3D sea adventure with its own world, story and rules. Built start to finish by
**Claude Opus 5.6** as a manual lane (#9864): design, code, models, textures, animation, music,
sound and tests. No Qwen or forge lane wrote any of it, and it ships no asset files.

## Look page

- **What the player should remember seeing:** the whole sea draining out of an island world because
  a child rang a hand bell, and then coming back.
- **Technique:** full 3D at screen resolution. Hand-coded clay-like models, a long lens from one
  fixed corner, soft shadow, a little tilt-shift, so it reads as a lit model on a table.
- **Palette and light:** late-afternoon gold on warm sand, grass and red rock, against a turquoise sea.
  Every dungeon owns one colour of light: ember, kelp green, storm blue, violet.
- **The one thing that gets real care:** the water. It is one height that moves, and everything
  answers it: foam finds the new shoreline, sand stays dark until it dries, rafts and gates ride it,
  light ripples on the bed, and the bell's ring travels across it.
- **What it must not look like:** EMBERWOOD (pixel sprites in a dark diorama; this is modelled, bright
  and by the sea) and ZELDA (tile screens; this is one open map with height).

## How to play

Marrow gives you the bell. **BELL** swaps low water and high water. Low water opens beaches and
drowned doors. High water lifts rafts. Three towers hold three bell tongues; with all three,
holding BELL sends the whole sea away and opens the last tower. **STRIKE** also talks, opens and
reads. Hold it and let go for a spin. **ROLL** goes through attacks. **TOOL** throws the harpoon at
an iron post, or brings down the anchor. Rest bells heal you and keep your place.

## Engine notes

- `world.js` map data. Height is counted in steps (half a world unit). A difference of one step is a
  slope you walk; more is a cliff. `corner()` gives tiles that join on foot one shared height, so
  smooth ground has no seams. `SEA` is the height of the water at ebb, flood and Great Ebb.
- `sim.js` the rules. Pure, seeded, 60 steps a second, no DOM. Water deeper than about one step
  sweeps you back to land until you own the Seal Cloak. That is also the way out of any beach the
  tide closed behind you.
- The re-talk beat (#11465): after a talk or sign closes, the same STRIKE beside the same entity
  waits one second (`TALK_BEAT`, a per-entity `talkCd` map folded into the liveness digest). The
  beat swallows the press — no swing, no re-open — so talking again is a pause, not the identical
  wall of text from line one.
- `bot.js` the guide behind WATCH and the title screen. It searches over (tile, tide), so ringing
  the bell is just another step in the path.
- `kit.js` / `models.js` geometry builder, shared materials, every character and prop.
- `render.js` reads the sim and never writes to it. Terrain and water are shaders over two small
  textures: what the ground is, and how high it is. Walls between the camera and Wren dissolve.
  It gives up resolution, slowly, if frames run long. `?lite=1` turns shadows and AO off.
- `audio.js` one theme bent to fit each place. High water fills the arrangement in and lifts it.

## Honest gaps

Scout round 1 (2026-12-24, slot a, #10732) played the game start-to-finale on
desktop and phone. Two guidance gaps, both fixed in the scout PR:

- **CLOSED (#10732) — the finale was never taught.** The Hush cannot be beaten
  by striking: it only hears the bell, and only while it screams (`hush` in
  `sim.js` — ring at d < 7, then strike the `heard`/`reel` window). No dialog
  line, sign or objective said so, so a first-timer reaches the last room with
  three tongue-bosses' worth of habits and no readable win condition. Fixed: a
  sign beside the belfry entrance ("Strikes slide off the quiet…") plus an
  objective line and compass that name the Hush once you are inside the tower.
- **CLOSED (#10732) — the objective went stale inside the belfry.** On entering
  the Drowned Belfry the HUD still said "Go down to the Drowned Belfry" and the
  compass pointed back at the sea warp. Fixed: `objective()` in `data.js`
  returns the Hush errand while `map === 'belfry'` and `!flags.won`.

Ruled out as non-gaps in the same pass: phone pad occlusion (every
bottom-anchored panel offsets by `--vcpad-h`; dialog and shop rects measured
above the 212px pad band at 390×780), great-bell gating (hold-B with all three
tongues drains the sea to GREAT — verified live), boss bar / toast / first-hint
placement, and the tide re-flooding mid-fight (an enemy `hymn` mechanic, not a
bug).

Scout round 2 (2026-12-30, slot c, #12715) played it start-to-finale again on
desktop and phone with real held keys/touch (a 0ms `keyboard.press` fits between
two 60fps key-sampling ticks and never fires — hold ~70ms), plus a bot full-run
tour of all five maps and four bosses, and the phone pad with real mouse-hold
taps on every face. One gap, built same session:

- **CLOSED (#12715) — every dungeon spawned you one step in front of your own
  exit door.** The dungeon legend set the arrival tile directly north of the
  exit warp (`g.spawn = [x, y - 1]`), so in all four dungeons Wren stood one
  tile from the door that throws her back out to sea. Foe knockback moves the
  hero (verified with no input at all: crabs shoved her 2.3 tiles in 12s), and
  a south-facing hit dropped her onto the exit tile — seen live in Barnacle
  Keep: walk in, get clipped by a crab from the north, land outside on the tide
  road you just crossed, with the keep door now behind you. Fixed: `dungeon()`
  in `world.js` now picks the arrival tile two steps clear of the door (three
  when the second is blocked), and `tidebellcheck` pins spawn-to-door distance
  ≥ 2 on all four maps — red-proved by disabling the fix (4 fails at distance
  1).

Ruled out as non-gaps in the same pass: "the dungeons are black" (a screenshot
artifact — the tour beats fired 0.2–0.4s into the 0.55s entry fade, `c *= uFade`
in `render.js`; rooms are readable at both tides once the fade lands), the
starter striker's `dmg: 0` (it is a bonus slot; `strikeDmg = 2 + might +
bonus`), the Lamprey Tooth charm (Old Hob's lamp errand grants it — all five
are reachable), the fourth HUD heart (the bell dial, drawn only once the bell
is held), `flop` fx spam (beached Lanternjaws flapping, and taking 2.2× damage
while beached — the tide mechanic working), and the guarded first road (eight
foes by design; the combat bot crosses it unharmed).

## Checks

`npm run tidebellcheck` (Node, no browser): the maps make sense, the tide rules hold, a run replays
exactly, a save comes back whole, the last tower stays shut until the sea is gone, the re-talk beat
holds (#11465), and the bot finishes the game on several seeds. It also proves the run can fail:
with no bell, the bot cannot win.
In dev, `window.__tidebellTest` can place Wren anywhere.
