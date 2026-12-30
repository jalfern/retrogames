# IRONKEEP — engine notes

A first-person shooter on a hand-written software raycaster: `src/games/IronKeep/`
(route `/ironkeep`). Three halls of a keep, a crossbow, and no image assets of any
kind. Verification lives in `scripts/fpscheck.mjs` (`npm run fpscheck`); see
`AGENTS.md` → *Self-verifying* for the shared harness.

## Why Wolf3D and not Doom or Quake

The brief was "one-shot a first-person shooter". The engine you pick decides whether
that is possible:

| | world model | what it costs you |
|---|---|---|
| **Wolfenstein 3D** | a 2D grid, every wall one unit tall, eye height fixed | DDA per screen column + a depth buffer. A weekend. **Chosen.** |
| Doom | sectors with floor/ceiling heights, slopes, stairs, BSP for occlusion | BSP building, seg clipping, sprite ordering per sector, door/plane math. Not a first pass. |
| Quake | true perspective polygons, lightmaps, model skinning | a real 3D pipeline. Different sport. |

Because a Wolf world is a grid, "geometry" is `grid[y][x]`, collision is three tile
probes per axis, pathfinding is BFS on the same grid, and the whole renderer is
~200 lines. Every hard decision in this file follows from picking the world model
that fits the budget.

## Frame pipeline

Fixed timestep `FIXED_DT = 1000/60` (repo convention), render once per rAF.

1. **Floor + ceiling** — per row. `dist = (EYE * RH) / (y - horizon)`, then march a
   world-space step across the row. Casts at **stride 2** (one texel fetch written to
   two pixels): halves the cost, and 2px columns are invisible at 320x200 upscaled.
2. **Walls** — per column, classic DDA. `lineH = RH / perpWallDist`, `texX` from the
   fractional wall hit, side-shading +1 level on y-sides. Writes `zbuf[x]`.
3. **Billboards** — enemies, corpses, pickups, projectiles, gore. Inverse camera
   matrix → screen x, `RH/ty` scaling, feet anchored on the floor line
   (`horizon + (RH/ty) * EYE`), sorted far→near, and every column depth-tested
   against `zbuf` — that is what makes an enemy disappear behind a corner.
4. **Weapon** — `drawImage` of a generated 80x56 sprite, bobbed off the movement
   integral and kicked on fire.
5. **Status bar** — 40px of vector rects + the bitmap font, below the view.

The framebuffer is a **320x200 `ImageData`** (Wolf's own resolution) written as
`Uint32Array` and put at `(0,0)`; the canvas is `image-rendering: pixelated`.

**Distance shading is table-driven.** `art.shadeTable()` bakes 12 pre-darkened copies
of every texture and sprite at build time, so the inner loops do a table lookup and a
store — no per-pixel multiply. Measured in headless Chrome: **avg 0.6 ms/frame,
max ~3 ms** (`__keepTest.perf()`), i.e. the whole 16.7ms budget is spare. `fpscheck`
gates it at 20ms so a regression on a slow CI box still shows up.

## Everything is generated

`art.js` builds all pixels at startup, seeded, so captures are reproducible:

- **Textures** (11 × 64×64) — brick, stone, moss, iron, tapestry, three doors, exit,
  floor, vault. Drawn into an offscreen canvas with 2D primitives + seeded noise, then
  read back with `getImageData` into a `Uint32Array`.
- **Sprites** (21) — authored through a small DSL (`rect / frame / mr / ell / mell /
  ring / line / outline`) rather than ASCII art. ASCII art looks friendlier but one
  mistyped character silently shifts a row; `mr` mirrors, so humanoids are symmetric
  by construction and there are no row lengths to get wrong.
- **Font** — a 5×5 caps bitmap drawn with `fillRect`. No `fillText` anywhere: it
  antialiases against the pixel grid and looks wrong when upscaled.
- **Audio** — see `src/utils/AudioController.js`: two new tracks (`keep`, a slow
  Phrygian drone; `siege`, the Warden's ostinato) plus ~15 synthesised SFX.

Pixel format is ImageData-native little-endian ABGR: `R = u & 255`,
`G = (u >> 8) & 255`, `B = (u >> 16) & 255`. Getting this backwards is the classic
way to ship a raycaster where every wall is blue.

## Levels are carved, not typed

`levels.js` starts each map as **solid rock** and hollows rooms and corridors out of
it. A hand-typed ASCII maze can leak to the void through one missing wall character,
and a leak in a raycaster means the player sees garbage and walks out of the world.
Carving makes an enclosed level the default; the border-ring check in `fpscheck`
proves it.

Grid chars: `#` brick `=` stone `%` moss `*` tapestry `|` iron `D` door
`L` iron-locked `G` gold-locked `X` exit `.` floor `space` rock. Props (enemies,
pickups, the start) live in a separate list so the grid describes geometry only.

Three halls, each key-gated deeper than the last:

| Hall | Route | Gate |
|---|---|---|
| I · The Gatehouse | courtyard → armoury / gatehouse → crypt → great hall | gold key opens both great-hall doors |
| II · The Undercroft | landing → long hall → west passage → kennels → forge → reliquary → deep cell | iron key → reliquary, gold key → deep cell |
| III · The Black Hall | approach → vault → shrine → black hall (Warden) → throne room | gold key; the Warden does not move aside |

> The audit in `fpscheck` once caught Hall I's gold key being **decorative**: an
> unlocked corridor from the armoury reached the great hall directly, so the locked
> door was scenery. The level is now walked with a *key-gated fixed-point BFS* —
> re-walk until the key set stops growing — which is the only way to notice a key
> sealed behind the door it opens.

## Doors

Doors are wall tiles with an `open` fraction. They **sink into the floor**: the panel
keeps the upper part of the opening, and the texel start is `(y0 - wallTop) * 64/lineH`
— the *same* number as the visible offset, which is why the panel never stretches as
it slides. Making the draw and the collision read one value is the whole trick.

Pushing a door opens it (mobile-friendly: no "use" required); locked doors refuse and
name the key. Enemies shove unlocked doors open on the way through, and the BFS field
treats `D` as passable but never `L`/`G` — so a locked door genuinely stops the horde.
Hall III **opens barred** (#4073): its two gates are iron-locked and the iron key sits
in the west vault, which is what finally gives the Warden's gate-smash a stage to
perform on (see Enemies). Note that unlocking leaves the tile `L` — the horde field
never flows through a player-opened locked door (the Warden's smash route does, at
`open >= 0.98`); a *broken* gate rewrites the tile to `D` and flows for everyone.

A *half*-open door leaves a see-through gap in the top of its band, and the single DDA
stops at the door tile — so without care that gap would show the near side's floor/
ceiling, not the room beyond (Wolf3D ships with exactly this artifact). The render
**portal-recedes**: after drawing the sinking panel it re-casts the ray past the door
tile and paints the far wall into the gap, or opaque black when the far wall is past
fog — never the near side. `fpscheck` pins a door 90% open in front of a door whose
far wall is past fog and asserts the gap reads ~0, so a regression that repaints the
near floor there goes red.

## Enemies

Four archetypes (`KINDS`): legionary (bolt), hound (melee, fast), occultist (two
fireballs, keeps its distance), the Warden (3-shot fan, 220hp, charges).

- **The convoy hardens as you descend** (#10862): each hall fields its own
  roster — Hall I is bolts-and-teeth only (legionaries + hounds; the great
  hall's two occultists came out, its three-legionary garrison holds the
  loot), Hall II is where the occultist first joins the field, Hall III keeps
  the full trio plus the Warden. Each descent adds a shape, never subtracts
  one. Halls II/III also carry a `harden` multiplier set
  ({ hp: 1.3, cool: 0.85, score: 1.5 } / { hp: 1.6, cool: 0.75, score: 2 })
  that the spawn factory applies to the enemy copy: grunt 14→18→22 hp, mage
  22→29→35, faster shots back, and deeper kills pay more score (kills already
  pay `e.score`, so the signal is free). The Warden never scales — his 220 hp
  is the signature the "dies to the Lancer" promise is measured against.
  `demoRise` and the cooldown reset read the copy's own `maxHp` / `coolBase`,
  and the DEV `spawn` hook hardens like its hall so the harness sees the same
  world the player does.

- **Wake** on line of sight, or on gunfire within 11 tiles, or when a nearby ally is
  hit. Once awake, always awake.
- **The Warden breaks down locked doors** (#4067): when the horde BFS says the boss
  can't reach you, it descends a second field — the *smash route*, the same BFS with
  locked doors passable — walks to the nearest barred gate, winds up (shoot frame +
  battering groan + say-line, 0.55 s; pain interrupts it like any attack) and the
  gate is gone: `breakDoor` flips the tile to a plain open `D`, clears the lock,
  throws splinters/sparks, shakes the screen, wakes whoever hears it (the 11-tile
  gunfire-hearing rule), and rebuilds the fields. The break is permanent and the
  shortcut stays open for the player too. The horde field never crosses a locked
  door, so the level law survives: only the Warden comes through.
- **…and now the batter actually fires in normal play** (#4073): shipped levels left
  every gate open or unlocked-it-yourself, so the smash route dead-ended at nothing
  and the signature beat stayed a harness-only feature. Hall III opens barred (both
  gates iron-locked, `L`), and the Warden **sentinels just inside the main gate**
  (15.5,16.5 — was the far end) so the guaranteed opening skirmish lands inside its
  11-tile wall-piercing hearing radius. Woken blocked, it walks the smash route and
  splinters the gate you are standing in front of. The iron key in the west vault
  keeps the choice honest: open it yourself and the Warden walks the open gate
  instead — a door standing open is never battered (§7c pins both routes).
- **Pathing is a BFS distance field** from the player, recomputed every 8 frames and
  on tile change; enemies walk downhill toward the lowest neighbour. Greedy
  "steer at the player" gets stuck on the first corner — `fpscheck` has a dedicated
  test for exactly this: a hound 10 tiles away, around a corner, woken by gunfire,
  must come through a door and reach you (measured: **10.0 → 0.6 tiles**).
- **Diagonal moves need both orthogonals open**, or enemies cut corners through walls.
- **Attacks telegraph**: entering `attack` swaps to the `shoot`/`bite` frame and the
  hit lands 0.32s later. The player can break LOS or strafe off it. No hidden damage.
- Pain state flashes a blown-out red "hot" copy of the sprite (also table-built).
- Death sinks the sprite into the floor and swaps to a corpse sprite.
- Light separation keeps a pack from stacking into one silhouette.

## Weapons

| # | Weapon | Rate | Damage | Note |
|---|--------|------|--------|------|
| 1 | Crossbow | 0.42s | 9 | precise, starts with you |
| 2 | Repeater | 0.13s | 6 | spread, found in the armoury |
| 3 | Occult Lancer | 0.85s | 26 | lobbed projectile, 1.8-tile splash |

Bolts are hitscan: segment-vs-circle against every enemy, nearest hit inside the wall
distance from a DDA cast; 14% crit for double damage. The Lancer is a real projectile
(`shots[]`) that detonates on walls and enemies.

**Tap edges are consumed, never latched** (#4073): `input.queued` exists because a
quick Space tap can begin and end between two 60 Hz samples (the bug `keepplay` was
born from). But it used to be set at keydown and cleared *nowhere* — one press left
the weapon auto-firing every cooldown for the rest of the run. update() now clears
the latch at the check, and keepplay asserts the corollary: a second of no input
puts exactly zero rounds downrange. (Symptom that gave it away: a harness law for a
sealed hall saw its Warden woken by phantom gunfire three rooms away.)

## Layout gotcha (shared component)

`VirtualControls` is `position: fixed` across the bottom of the viewport, so a
full-height canvas gets its status bar eaten by the thumb pad. IronKeep sizes its
frame with CSS `min()` instead of `max-w` + `aspect`, in a scoped `<style>`
block (class `.ik-stage`) so a media query can retune the reserve:

```css
.ik-stage { width: min(880px, 94vw, calc((var(--shell-h) - 15rem) * 4 / 3)); }
@media (max-height: 540px) and (orientation: landscape) {
    .ik-stage { width: min(880px, 94vw, calc((var(--shell-h) - 10.5rem) * 4 / 3)); }
    .ik-shell { padding-top: 3.5rem; }
}
```

which is the only way to keep a fixed aspect ratio *and* reserve room for the
pad. The 15rem reserve is the portrait pad stack; a short landscape shell's pad
band measures ~10.5rem, so the media query drops the reserve to the band and
dodges the shell header there (#12483 round 3 — before it, phone landscape
letterboxed the keep into a 197x150 stamp). `fpscheck` pins both halves at
844x390.
`VirtualControls` also grew an optional `visible` prop (default `true`, so no other
game changes) so the pad withdraws on the title and death screens — and `fpscheck`
asserts it, the same rule `mariocheck` enforces for Mario.

## DEV hook — `window.__keepTest`

DEV-only (`import.meta.env.DEV`), so every check must target `npm run dev`.

```
start() state() step(n) freeze(b) seed(n) warp(x,y[,ang]) look(a) input(k,v)
give() setWeapon(i) setAmmo(n) setHealth(n) spawn(kind,x,y)->id shoot() hurt(n)
say(t) gotoLevel(i) clearNow() openAll() killAll() wake() list() props()
los(x0,y0,x1,y1) solidAt(x,y) fieldAt(x,y) smashAt(x,y) art() perf()
```

- `freeze(true)` stops the rAF loop; `step(n)` then advances the simulation exactly
  n frames. Movement/AI assertions are arithmetic instead of frame-rate lottery.
- `spawn` returns a **stable id** (not an index) — `loadLevel` rebuilds the array, and
  an index-based assertion silently passes or dies depending on whether the player
  happened to die mid-test.
- `give()` deliberately does **not** touch health. It used to, which made a check
  fail with "hound is missing" when the real story was "the player died and the hall
  reloaded".
- `state().doors[i]` carries `broken` (#4067), and `smashAt(x,y)` reads the Warden's
  locked-doors-passable route — with `fieldAt` it pins the two-field law in one line:
  finite through a gate the horde field sees as a wall.

## Harness — `npm run fpscheck`

94 checks — 80 on main plus the fourteen convoy-harden laws (#10862: eleven
static audit, three runtime; §7b added the ten gate-smash laws #4067, §7c the
ten batter-stage laws #4073). Geometry half runs in node (it imports
`levels.js` directly — no DOM there); gameplay half drives Chrome through
`openGame(browser, { hook: '__keepTest' })`, the generalised sibling of
`openMario`.

| Group | Examples |
|---|---|
| Level audit (×3) | rectangular, sealed border ring, start on floor, exit has a floor neighbour, no prop inside a wall, **key-gated reachability of the exit and every prop** |
| Shell | attract first, lone Shift must not start, `?` opens/closes the pause overlay, gamepad hidden on menus / shown in play |
| Simulation | wall is impassable (stops at 9.69 of the 9.72 limit), forward motion, door slides open on push, gold door refuses then accepts the key and says so |
| Combat | bolts wound then kill and score, pickups resupply, **hound paths 10 tiles with no LOS**, Warden wakes and dies to the Lancer |
| Gate-smash (#4067) | horde field stops at a gold gate and a grunt never opens it, **the smash route crosses where the horde field stops**, telegraphed wind-up + say-line, gate splinters (open, unlocked, walkable), chase resumes through the gap, only the barred gate is broken |
| Batter stage (#4073) | black hall opens barred at both gates, iron key in the vault, horde field dead-ends at the sentinel Warden, the route crosses the bar, wind-up → splinter → chase through the breach at the gate the player stands at, shrine gate stays barred, and the quiet key-route is proven never to batter |
| Secret seams (#10782) | audit: every hall hides a seam, it wears a wall in the grid, its pockets are floor, pocket loot unreachable with the seams shut and reachable with them open, no seam shortcuts a key gate; browser: seam solid until bumped, a blocked move opens it, "A HIDDEN PASSAGE", the pocket pays out |
| Convoy harden (#10862) | audit: Hall I fields no occultist and only grunt+hound, the occultist first joins in Hall II, Hall III keeps trio+Warden, shapes strictly grow across halls, harden sets exact and strictly ordered, hp ladder 14→18→22 / 22→29→35, the Warden never scales, deeper kills pay more; browser: fresh Hall III fields every live shape above its gatehouse baseline, the Warden exactly 220, the DEV spawn hardens like its hall |
| Flow | exit clears the hall and loads the next, death spends a life and restarts, last exit reaches `win` (not a hang), frame budget, zero page errors |
| Audio | the analyser tap shows signal while the dungeon track plays (same idea as `audcheck`) |

```bash
npm run dev            # another terminal
npm run fpscheck       # or: npm run verify (it is part of the suite)
npm run keepplay       # real-key feel probe (see below)
npm run shot -- --url http://localhost:5173/retrogames/ironkeep \
  --eval "window.__keepTest.gotoLevel(2);window.__keepTest.warp(16.5,16.5,0)" \
  --out scripts/.shots/keep-boss.png
```

### Why there is also a `keepplay`

`fpscheck` freezes the loop and steps it by hand — exact, but it bypasses the input
path. A keydown+keyup that both land between two 60Hz samples never reaches
`update()` under `step(n)`, yet happens constantly in a browser: a quick Space tap
was silently doing nothing and every check stayed green. `scripts/keepplay.mjs` walks,
taps, runs and strafes with real keyboard events only, and asserts the three invariants
that class of bug violates — a tap registers, the cooldown still throttles (2–3 shots
from 6 fast taps, not 0 and not 6), and the gun falls silent after the last tap
(#4073's auto-fire leak passed the first two for months; only the quiescence law
catches it). If you touch input handling, run both.

## Honest gaps — scout round 1 (2026-12-24, #10782, slot d)

Played as a player would: attract dwell, a real-keys Hall I run (combat, the
armoury errand, the gold gate, the exit bonus), the Halls II/III beats on
staged warps, the Warden's gate-smash watched live from outside the bar
("THE GATE SPLINTERS" two seconds after one wake-shot), and both phone legs on
CDP touch (tap-to-start, floating stick travel + turn with a visible knob,
A-button fire, look-drag, shell PAUSE). Zero page errors on every leg.

- **No secret walls, no hidden rooms.** Wolfenstein 3D (1992) hid its treasure
  behind walls you found by walking into them — bumping a seam was half the
  game's exploration economy, and every level carried at least one. Here every
  wall is uniform and solid and every prop sits in plain sight on the floor:
  there is nothing to find, and a player who runs the walls of every corridor
  (as Wolf3D trained them to) learns the keep has no seams. **Top gap — BUILT
  in this PR (#10782): one bump-open seam per hall (courtyard 3,13 / long hall
  20,18 / approach 8,14), a carved dead-end loot pocket behind each, walked
  into like the doors — fpscheck §7d plus the geometry audit pin seam-solid-
  until-bumped, pocket-gated-by-seam and gate-safe.**
- **The attract diorama is frozen — BUILT (#10799).** The title camera panned
  across a still scene: the enemy standing in the room never moved, attacked
  or died, and a pan over a still-life is the static title docs/ART.md Rule 6
  exists to prevent. Shipped: the real sim now runs behind the title against a
  ghost parked at the level start (`simTick` extracted from `update()`, run by
  both play and the diorama) — enemies wake, converge down the field and
  attack; the demo crossbow picks the nearest one off on a 0.7–1.2 s cadence;
  a corpse rests six seconds and rises at its spawn point; a stir every nine
  seconds wakes the sleepers so the far halls join the fight. hurt() is
  mode-guarded (the ghost is invincible), demo shots bypass the ammo book,
  sfx stays behind the audio unlock, and every attract exit resets through
  loadLevel(0,false) — fpscheck §1b proves move / attack / die / rise / pan
  and that the first key leaves no residue (score 0 · ammo 20 · hp 100 ·
  kills 0). The card half of the old bullet was already satisfied by #4537
  (ec776c3): one cycling line at a time under the title.
- **The roster never hardens — BUILT (#10862).** All three halls field the same
  grunt/hound/mage trio; the Warden is the only new shape in the keep. Wolf3D's
  convoy escalated as you descended (guards, then officers, then SS). Shipped:
  per-hall rosters (Hall I bolts-and-teeth only, the occultist first joins in
  Hall II, Hall III keeps the full trio + the Warden — each descent adds a
  shape, never subtracts one) plus per-hall `harden` sets (hp up, cooldown
  down, score up — grunt 14→18→22, mage 22→29→35; the Warden never scales,
  his 220 hp is the signature). fpscheck's convoy section proves the roster
  order, the harden sets and the hp ladder statically, and a fresh-Hall-III
  runtime leg proves every live shape above its gatehouse baseline with the
  Warden at exactly 220.
- **The tap that starts a phone run also fires a bolt — BUILT (#10880).**
  `onTouchStart` flipped attract to play and the same tap's `onTouchEnd` read
  as a fire tap (touchMoved < 12): the run began at 19/20 bolts with one shot
  already spent into the courtyard wall — trivial, but the first thing a phone
  player's crossbow did, and it did it unasked. Shipped: the tap that leaves
  attract is consumed (`touchStartsRun`), carrying the keyboard start's own
  law (`onKeyDown` returns before `applyKey`, so the starting key maps to no
  action). A phone run begins at a full 20/20 and the next tap is the
  player's own shot; fpscheck §12 proves both halves on a fresh page with
  real CDP touch.

## Honest gaps — scout round 2 (2026-12-29, slot c, #12456)

Played as a player against Wolfenstein 3D (id, 1992) + `docs/ART.md`: attract
dwell (the diorama lives — 5 of 10 sleepers moved over 4 s), a real-keys Hall I
run (courtyard grunt killed for 6 bolts + 100, the (3,13) seam pocket opened on
a bump, gold key taken, the gold gate turned on the key, exit → HALL CLEARED →
Hall II), Halls II/III on staged warps (the Warden's gate-smash watched live,
the quiet iron-key route), a staged death (life spent, hall re-entered at full
health — the YOU DIED card is the game-over card, by design), and both phone
legs on CDP touch. Zero pageerrors on every leg. Four player-visible gaps,
none of them round-1 bullets or Known gaps:

- ~~**TOP — no automap.** Wolf3D's map is the signature of playing a key-gated
  maze: explored walls, doors coloured by lock, the keys as dots, the exit
  marked, your arrow in the middle. This keep is exactly that maze — three
  halls, gold and iron locks, secret pockets — and there is no way to recall
  where you have been; players backtrack corridors on memory alone.~~ CLOSED by
  #12458, BUILT the same session it was filed: `M` or `Tab` opens a top-down map
  of the tiles you have actually seen (a LOS-disc reveal per sim step, so open
  doorways light the room beyond), walls in iron, floors in black, locked doors
  in their lock's colour, taken-or-not keys and the exit as marks, your arrow
  spinning with you. The phone pad carries a MAP face beside RUN.
- **The phone pad's B face reads the letter B, not its verb.** The registry
  face dispatches `ShiftLeft` — run, per the controls line "Shift / B: Run" —
  but the face is engraved `B`, the #11970/#11974 verb-law family (Frogger's
  HOP, Rally's HANDBRAKE precedents). Shipped: the face reads RUN.
- **The floating stick's zone is invisible at rest on the phone.** The board
  is near-black iron and nothing marks where the stick lives until a thumb
  lands on it — the #11129/#11301/#12436 family (SSX/GrindCity/LunarLander/
  Frogger precedent). Shipped: `stickWell` floors the float zone with the
  house radial so the steering surface is findable before the first touch.
- ~~**Enemies wake in silence.** A guard that sees you round a corner, or one
  woken by a comrade's pain, charges with no audio telegraph at all — Wolf's
  guards shout their alert. The only wake sound in the keep was the Warden's
  say-line.~~ CLOSED by #12458, BUILT the same session it was filed: an
  idle→active wake cries an alert scaled by distance from the player (the boss
  keeps his own line), so an ambush from off-screen announces itself.

Ruled out by play: the death card (game-over only — a spent life re-enters the
hall at full health, the arcade life law), the clear card's bonus tally and
the win card (round-1 verified, re-seen here), the point-blank 16×24 grunt
(Known gap, deliberate), attract silence (the AudioContext cannot unlock
before the first input, which is also the start input), locked-gate refusal
without the key (re-seen: the gate holds and the message stays).

## Honest gaps — scout round 3 (2026-12-29, slot e, #12483)

Fresh-eyes player round on desktop (1280x720, real keys) and phone (390x844 +
844x390, CDP touch): attract dwell, a courtyard grunt fight, the (3,13) seam
bump-opened, the automap mid-run, the armoury errand cut short by grunt fire
(the keep is lethal, as designed), staged warps to Halls II/III and the
Warden's gate-smash, a staged death, tap-to-start at full bolts, stick walk/
turn, the MAP/RUN/FIRE faces, look-drag. Zero pageerrors on every leg. Three
player-visible findings:

- ~~**TOP — the phone-landscape shell letterboxed the keep into a stamp.** At
  844x390 the 15rem chrome reserve (tuned for the portrait pad stack) left the
  stage a 197x150 CSS-px stamp: status bar unreadable, dead margin either
  side, the shell title sitting on its frame.~~ CLOSED by #12483, BUILT the
  same session it was found: the stage reserve drops to the measured landscape
  pad band (~10.5rem) under a 540px-tall landscape shell and dodges the shell
  header there — 292x218 at 844x390, portrait and desktop unchanged.
  `fpscheck` pins both halves.
- ~~**The phone automap's close hint is keyboard-only.** The map header reads
  "M / TAB: CLOSE" on a touch device that has no M and no Tab; the MAP face on
  the pad is the only verb that closes it, and the hint never names it.~~
  CLOSED by #12492, built the session it was claimed: the header reads the
  device's own verb — MAP: CLOSE on coarse pointers (matchMedia pointer:coarse,
  ontouchstart, maxTouchPoints; live per draw, so a device that grows a keyboard
  mid-run gets the honest line), M / TAB: CLOSE on fine ones. `fpscheck` pins
  both halves on real pages: the desktop M-open keeps the keyboard hint, and the
  390x844 touch page opens the map by its MAP face and reads MAP: CLOSE.
- ~~**The automap panel is a small centred inset on desktop.** Wolf3D's map owns
  the frame; this one draws at ~40% of the width with the playfield dimmed
  behind. Readable, but a player recalling a three-hall maze wants the whole
  frame.~~ CLOSED by #12498, BUILT the same session it was claimed: on wide
  viewports (min-width 900px — the 844px landscape and 390px portrait phones
  stay out) the open map grows the stage to `min(96vw, (var(--shell-h) − 8rem)
  × 4/3)`; 8rem is the shell's own vertical padding, so the grown stage fits
  the frame without touching the pad band, and the 880px cap plus the 15rem
  chrome reserve step aside only while the map is open (1280×720: 640→785px
  wide; closing it hands the stage back). The canvas is already CSS-scaled
  with `imageRendering: pixelated`, so Wolf's blocky map read grows with it.
  Gameplay unchanged — the sim runs while the map is open, Wolf's own law.
  `fpscheck` pins both halves on real pages: the desktop canvas box grows with
  the map and returns, the phone stage does not move across the toggle, and
  the growth rule is gated to wide viewports.

Ruled out by play: locked-gate refusal ("THE GOLD KEY IS LACKING" + the locked
sfx, re-seen at the gatehouse gold door), the seam pocket's bolts, the wake
cries (six in the courtyard fight, the boss's line in Hall III), the death
card and life re-entry, the stick well at rest on the iron board, tap-to-start
not eating the tap (20/20 bolts after start).

## Known gaps / next steps

- **No vertical look.** Eye height is fixed at 0.5 tiles (Wolf's own limitation);
  `horizon` shifts for screen shake only. Adding pitch means offsetting floor, wall
   and sprite math consistently — do it as one change or not at all.
- **No stairs, slopes, or multi-height sectors** — that is the Doom line, and this
  engine deliberately does not cross it.
- ~~**Only the Warden handles locked doors** (#4067 broke the boss through): the horde
  still stops and mills. Grunt "ram the door" behaviour would be noise anyway — the
  gate-break is the boss's signature.~~ #4073 gave the beat its stage: Hall III opens
  barred, the Warden sentinels the main gate, and the batter fires in normal play
  (see Enemies). Milling grunts stay by design — the break is the boss's signature.
- **Floor cast is stride-2** and the far-row cutoff (`FOG * 1.25`) can leave a faint
  band at the horizon in long halls.
- **Sprites are 16×24.** Deliberately chunky; point-blank enemies are blocks of pixels.
- **No difficulty setting, no episode select** beyond pressing 1/2/3 at the title.
- **`lint:mario` and `lint:fps` overlap** on the shared dirs. They should become one
  `lint:games` that widens as the DOS/IF titles get clean.
- **No mouse-look sensitivity option**, and pointer lock is silent if the browser
  refuses (headless Chrome does sometimes) — keyboard turning is the fallback.

## IronKeep

**IRONKEEP** (`/ironkeep`) is the arcade's first-person shooter: a Wolfenstein-3D-style
software raycaster (320x200 framebuffer, DDA walls, depth-buffered billboards) with a
fantasy skin — legionaries, hounds, occultists and a Warden across three key-gated halls.
Every texture, sprite and font glyph is generated at runtime (`art.js`), and levels are
*carved* out of solid rock rather than typed as ASCII (`levels.js`), which is what makes
an un-leaky map the default.

Deep notes — the frame pipeline, why Wolf rather than Doom/Quake, the door texel rule,
BFS pathfinding, the `__keepTest` hook, and the honest known gaps — are in
**[`src/games/IronKeep/README.md`](src/games/IronKeep/README.md)**. Verify it with
`npm run fpscheck` (it is part of `npm run verify`).
