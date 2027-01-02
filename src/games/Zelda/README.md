# ZELDA — engine notes

## Look page (ART.md Rule 1 — written in the #13132 art pass)

- **What the player should remember seeing:** a small outlined hero crossing a
  mown NES-green field, picket trees and a brick cave wall holding the horizon
  — one hand-drawn board per screen, read at a glance.
- **Technique:** 16px pixel sprites on a 256×240 canvas, NES hard edges — no
  glow, no antialiasing, one pixel stroke language across the whole frame.
- **Palette and light:** flat noon light. The field carries the greens
  (#60b050 base, #58a848/#68b856 turf patches, #388838 shade); walls are brick
  brown; dungeons and night run near-black, so the board reads as lit paper on
  a dark table.
- **The one thing that gets real care:** the hero's silhouette — a 1px outline
  in his own dark shade around cap, brim and tunic, so the sprite the eye
  follows all session never melts into the lawn (the #11107 stroke language
  the trees, bricks and enemies wear).
- **What it must not look like:** Frogger (a night board of black water and
  neon lanes — here the ground is the brightest thing on screen) and Pitfall
  (tan jungle on blue sky — here green on black).
- **Ours:** hero, trees and walls are our own designs at NES-era resolution;
  the 1986 cabinet is the bar for feel and depth, never a model sheet.

The spine, in the words `scripts/zeldacheck.mjs` opens with: **the map is
data, the sim is pure, and the autopilot's route must be provable.** Four
files, each doing one job:

| file | job |
|---|---|
| `world.js` | every screen as tile-string data + the door/cave graph |
| `sim.js` | `step(state, input)` — pure, no DOM, no `Math.random`, ever |
| `planner.js` | the BFS autopilot that walks the whole quest and proves it |
| `index.jsx` | the 256×240 renderer, keys, HUD, sfx, DEV hook |

## The world is data (`world.js`)

- `TILE = 16`, `COLS = 16`, `ROWS = 11` → a 256×176 play field. The canvas is
  256×240: a 64px HUD band on top (`HUD_H`), the scene rendered below it
  (#3132 keeps the bottom edge clear of the VirtualControls pad zone).
- The overworld is a 3×3 grid of screens keyed `'0,0'…'2,2'`, each a hand-made
  row-string map. Interiors: `CAVE_SWORD`, `CAVE_BOMBS`, `SHOP`, and
  `D0`/`D1`/`D2` (the three halls, all named LEVEL-1, kind `dungeon`), plus
  `D1W` — the treasure annex behind D1's key door (#11282).
- `GRAPH` is built from the data: directional edges (`up/down/left/right`)
  plus special ones — `cave` (mouth → `CAVE_SWORD`), `secret` (cracked wall,
  locked behind flag `crack` → `CAVE_BOMBS`), `shop`, `exit`, and directional
  dungeon doors (locked behind `switch`, or behind a `key` — #11282).
- `screenOf(id)`, `at(scr, c, r)`, `isWall(ch, kind)` are the only tile
  queries. Sim, planner, renderer and the Node checks all read this one source.

## The sim is pure (`sim.js`)

- `makeGame(opts)` → state; `step(s, inp)` mutates one tick. No DOM, no RNG:
  every enemy is a deterministic script reacting to Link, the way the NES AI
  reacts with no randomness. The Node harness imports this file **unchanged**,
  and the attract/watch demos replay the planner's own proven tick stream
  through it.
- `CFG`: `spd 1.05`, `dmgBig 2` / `dmgSmall 1`, `iframe 72`, `swingDur 12`,
  `bombFuse 70`, `bombR 26`, `shopPrice 20`.
- Start: hearts 6/6, rupees 0, bombs 0, keys 0. Flags: `sword, crack, switch,
  keyDoor, swordTaken, bombsTaken, bought, bossDead, triforce, container{}`.
- `stateHash` — FNV-1a over screen, position (×4 sub-pixel), dir, hearts,
  rupees, bombs, keys, end, flags, tick, plus every enemy and shot. The
  determinism pin: same inputs ⇒ same hash, forever.
- Events are pushed per step; `step()` itself drains them and **returns** the
  batch (`drain()` in `sim.js`) — the frame loop passes that return value to
  `sfx()`. (The loop once spliced `g.events` after the step instead, which was
  already empty: every sfx was dead code from the first Zelda PR. #13559 audit,
  restored by feeding `sfx(step(g, inp))`.) `sfx()` branches on event name and
  synthesizes via `audioController` (no assets). The silent-event audit
  (#6981 item 2) made this a contract:
  zeldacheck extracts every event name from `sim.js` and fails on any event
  that is neither wired to sound nor whitelisted as deliberately silent.
- `s.ledger` — kills{}, dmgTaken, blocked, rupeeGot, rupeeSpent, bombsUsed,
  bossHits, pots, swings. zeldacheck recomputes the combat ledger from the
  event stream and checks the books balance.
- Pot loot is fixed per room, in scan order (`POT_LOOT`) — there are no rolls
  anywhere in this game.

## The economy (as authored)

- BOMB SHOP: **4 bombs for 20 rupees** (`CFG.shopPrice`) — the original
  cabinet's price; #13524 rebuilt the whole economy around it. Slack mode
  prices it at 5: the thin world is a port-only mode and its price is its
  own, not a discount off the cabinet's. The shop refuses (and thuds,
  #6981) when you can't pay.
- `CAVE_BOMBS` gift: 5 bombs (4 in slack).
- **The purse law (#13126):** every bomb grant runs through `giveBombs`,
  which clamps at `CFG.bombCap` — the 1986 manual's "Link can carry at most
  eight bombs." The gifts keep their authored sizes; the cap is the rule
  that constrains them, so a player who takes both gifts carries 8 and the
  HUD never counts the ninth. The overflow lands at the cap and the grant
  event books `got` — what actually landed — so nothing is eaten silently.
- Pots drop `rupee5` / `heart` / `rupee1` per `POT_LOOT`; enemy drops follow
  the fixed ledger tables — the D1 moblin carries the key to its west door
  (#11282), the stalfos pays the cabinet table's modal row, 5 rupees (#13113).
  The key is purse (`s.keys`), not a HUD row: the 1986 cabinet
  shows no key counter either; the drop, the pickup chime and the keyhole
  door carry the loop.
- The planner's proven route earns exactly the 20 rupees it needs before the
  shop phase: the four pay tiles it walks (START (5,8) and (14,1), graveyard
  (6,6), yard (8,3)) each carry a five. Income and price are one design, not
  two — and no planner waypoint was added to pay for it, so the route's tick
  stream (and every timing-pinned test) is untouched.
- **Fidelity note:** the original NES sold 4 bombs for 20 rupees. #13524 moved
  this economy to that price end-to-end (route income = 4 × 5 on the walked
  route, cave gift, drop tables). Where we differ from the cabinet and why:
  the original's start screen pays 1-rupee pickups and the player farms kills
  or explores for the rest; this port's deterministic autopilot must reach the
  trade with the fare in hand, so the four route tiles carry fives instead.
  Slack mode prices bombs at 5 — a port-only mode with its own price, not a
  discount off the cabinet's (#6981 item 4, #6977).

## The planner — the autopilot (`planner.js`)

- Walks a BFS route per macro-phase **on the real grid**: start `'1,1'` →
  sword cave → rupee-earning screens → SHOP (buy bombs) → bomb the crack wall
  → `CAVE_BOMBS` → dungeon `D0` → `D1` (push-block onto the switch) → `D2`
  (Aquamentus — the sword duel the win gate demands — then the pedestal) →
  Triforce.
- `plan(opts)` returns the winnability-proof driver: `done()` (failure string
  or empty), `dbg()` (phase, path, stuck/wiggle state), `decide(s)` → input.
- One driver, three consumers: the zeldacheck win proof, WATCH mode (#1637 —
  the seated planner plays the whole quest in the browser), and the attract
  demo's tick stream. Slack opts re-prove the same route with a thinner world.

## The renderer (`index.jsx`)

- 256×240 canvas, `imageSmoothingEnabled = false` — pixel titles draw at the
  original resolution. Fixed-timestep loop; scene under the top HUD band
  (#3132); dialogue boxes render at the play field's bottom edge.
- Kill impact (#13559, ART.md bar 5): the `kill` event feeds a transient
  `killFx` list — a white strobe of the enemy's block for five ticks, then
  hard 2px shards fly out one pixel per tick (14 ticks total). Presentation
  only; sim.js and the state hash are untouched. Bosses get their own box.
- Screens: `attract` (the demo quest — the seated planner drives its own
  game instance behind the title, #11245 gap 7; a local clock keeps the
  scene shimmering, #4524; any key or tap starts), `play`,
  `gameover` (auto-returns to attract after 180 ticks), `win`.
- `'?'` toggles the PauseOverlay; `<VirtualControls />` shows during play.
- Keys: arrows walk (cave mouths and doors swallow you when you step in);
  **Z / Space** = sword (`a`); **X / B** = bomb (`b`).

## DEV hook & harness

- `window.__zeldaTest` (DEV only): `game()`, `screen()`, `paused()`, `keys`,
  `press(k)`, `watching()` (#1637), `watchSfx`, `demo()` (#11245 gap 7 — the
  attract demo's own `{tick, scr, end, px, py}`), and `probe()` →
  `{tick, px, py, scr, screen, end, rupees, keys, keyDoor, items, swings, kills}`. Torn down on
  cleanup.
- `exposeFeedbackState`: `{tick, score: rupeeGot, done, screen, triforce}` —
  the feedback spine's read surface.
- `npm run zeldacheck` (~1s, plain Node, no browser). Sections, in file order:
  1. the map is consistent (spans, door targets, graph edges)
  2. determinism (stateHash under replay)
  3. combat ledger recomputed from the event stream
  4. the crack wall: bomb physics does what the route assumes
  5. entering the secret cave reaches the old man
  6. the slack rule boots a thinner world
  6b. the shop tells the truth about its price (#6977)
  0. readability overlay (#4250 art pass)
  7. death is survivable (respawn contract)
  8. first-time player pass (#6946)
  9. the failed trade is heard + no silent-event accidents (#6981)
  10. no face-block: a faced rock hits Link (#11266)
  11. no rupee is buried in a tree (#11270)
  12. the key door: carry, turn, annex (#11282)

  It never asserts a single lucky victory — it asserts the CONTRACTS the route
  runs on, plus a scripted slay of the crack wall.
- `npm run zeldaplay` — real-key browser smoke (needs `npm run dev`;
  `DEV_PORT`/`OP_URL` override). It exists because the shipped build once
  crashed **on mount** (PauseOverlay rendered unconditionally with the wrong
  prop) while every zelda gate ran in Node, so nothing saw it. The page must
  mount, attract must draw, a real key must start the game, arrows must walk
  Link cell-for-cell along a route the world grid says is open, `?` must open
  and close the pause overlay, a paused world must not move under a held key,
  and play must resume after.

## Known gaps / next steps

- **Mobile bombing** — RESOLVED by scout round 1 (#11212): the registry
  declares the `pad`, and trusted CDP touch with a human-length hold
  fires both face chips (B: bombs 4→3 + blast; A: the empty-hand jab);
  sub-frame synthetic taps fall between ticks (the house driver law).
  The crack-wall route is completable on a phone. (#6981's pad fix is
  done; the old "declares no pad" claim here went stale.)
- **The 20-rupee retune** (see The economy) — whole-economy rebuild, parked
  on Jon.

## Honest gaps (scout round 1 — #11212, 2026-12-25)

Played as a player: a desktop run on real keys (sword cave, combat, the
rupee grind, the shop, the crack wall, Level 1 rooms 0–2, the boss, the
pedestal) and phone legs at 390×844 and 844×390 (tap-to-start, floating
stick, face chips). Zero page errors anywhere. These are the
player-visible gaps; the top one was **built the same session**.

- ~~Death used to wipe the whole quest.~~ — **CLOSED (#11220):** Dying showed
  GAME OVER, then attract, and a restart reset everything: sword, rupees,
  bombs, the cracked wall, purchases, heart containers. The original wakes
  Link at the first house with the quest intact. Death now runs the death
  animation and wakes at START with hearts refilled and everything kept
  (`wakeAtHome`); the GAME OVER screen is no longer reachable.
- ~~Rocks used to deflect by facing alone.~~ — **CLOSED (#11266):** Standing
  still and facing an incoming octorok rock made it vanish with a *ding* — no
  swing required (the `facing` branch of the shot loop). The original has no
  face-block for a shieldless Link (the port carries no shield item at all):
  the rock hits you. The branch is gone — a rock or spear on Link's rail
  damages him; the sidestep and the sword are the answers, as in the 1986
  cabinet. Combat is no longer "face the shooter and wait".
- ~~A rupee was buried in a tree.~~ — **CLOSED (#11270):** WEST FOREST
  authored a rupee at tile (2,2), which is `#` (tree): unreachable on foot,
  one authored rupee was decoration inside a tree. It now lives at (3,3), the
  open tile beside it — zeldacheck pins the new home, the impossibility of
  the old one, and walkability from the screen's exits. The authored
  8-rupee route still clears (15+ rupees are reachable).
- **SHIPPED (#11282) — keys: the `L` tile is a door at last.** The 1986
  cabinet gates its locked doors with small keys carried by dungeon enemies;
  the port's legend always listed `L` but no screen used it. Now: D1's west
  wall carries two `L` tiles (drawn as wood doors with a keyhole), the D1
  moblin drops the key on a fixed table, the purse (`s.keys`) takes it with
  an audible chime, and one key turns the lock (`flags.keyDoor`, `keyuse`
  click) — the door then stays open, because the cabinet never re-locks.
  Behind it: `D1W`, a quiet treasure annex (two pots on the loot table + one
  authored 5-rupee pile). Optional content: `isWall('L')` still walls the
  planner's BFS, so the proven route never enters — zeldacheck §12 proves the
  whole loop headless (hold, drop, pickup, turn, annex, permanence).
- **Aquamentus is no longer optional.** — **CLOSED (#11245):** the pedestal's
  win check now requires `flags.bossDead` — the original's law is that the
  dragon guards the room, the Triforce Piece sits behind the boss, not beside
  it. The autopilot duels it with the route's tier-3 sword from column 12,
  the contact-safe band east of its rail (two swings for the 6 hp) —
  zeldacheck §19 pins the gate, the duel, and the win.
- ~~SHOP YARD's north exit skips WEST FOREST.~~ — **CLOSED (#11289):**
  `0,2` `up` pointed at `0,0` (LAKE SHORE) while `0,1` `down` pointed at the
  yard — walking north out of the shop yard silently skipped the forest you
  came from. The exit now targets `0,1`, mirroring `cols: [6, 6]` both sides.
  zeldacheck §1b pins the mirror-pair contract for every overworld edge (A→B
  in direction d ⇒ B's opposite edge says `.to === A`) — the §1 span check
  alone could prove a return edge existed, never that it pointed back.
- **No items beyond sword, bombs, keys, bow, arrows, candle, the recorder,
  the raft, the boomerang and the ladder.** Keys are the small key only
  (#11282) — no big key, no master key, and Level 1's second hall is still
  gated by the push-block switch alone (both stay parked with Jon as
  fidelity questions — the yield on #11245).
  - ~~Recorder (whirlwind warp).~~ — **CLOSED (#11245 gap 5):** the recorder
    exists. Port move: the original hides it in Level 4, which this port does
    not carry, so the graveyard's northeast field holds it — a fixed world
    placement with a walk-over take, the same law as the sword shrines. The
    whirlwind song is R (pad: the REC chip, the fifth action); the original's
    facing-picks-the-destination law is kept — with this port's one dungeon,
    facing UP opens the one door and the warp lands Link on DOOR CLIFFS at
    the Level-1 entrance, facing the door. Any other direction: the song
    plays and the whirlwind does not come (`warpfail`), and the shop counter
    refuses the song. zeldacheck §15 pins the find, the warp, the holds, the
    determinism hash and the pad/key sources.
  - ~~No sword upgrades (wooden → white → magical).~~ — **CLOSED (#11245
    gap 5):** the three blades now exist. The cave gift is the wooden sword
    (1 damage); the white sword (2) waits on the east shore of the lake
    pond; the magical sword (4) under the graveyard's west gravestone.
    Fixed world placements, never drops — you find them, they don't find
    you. A shrine only ever upgrades the tier, taking one lights the sword
    even if the cave was skipped, and death keeps the blade (wakeAtHome).
    The HUD glyph, the swing and the sword-get celebration all wear the
    tier's palette (wooden steel / white / pale blue). zeldacheck §10 pins
    the damage math, both pickups, the no-downgrade rule and the hash.
  - ~~No bow/arrows.~~ — **CLOSED (#11245):** the bow exists. The cabinet
    hides it in Level-1's secret underground room (push-block staircase →
    descent → a keese compartment); this port sets it as a walk-over
    pedestal (tile `V` at (8,4)) in the open D1W annex — the same
    optional-content law as the key annex (§12 proves the corridor reaches
    it on foot), and the staircase is a fidelity deviation this port owns.
    Arrows follow the cabinet's economy: a one-time 80-rupee trade at the
    bomb shop, then one rupee per shot. The merchant trades in sequence —
    bombs first, then arrows, the counter closing once both are done (the
    original's menu shows both goods at once; a refused trade buys a
    45-tick beat of silence so a broke player can walk away). The bow
    alone does not fire: C/ARROW — the pad's third action, the
    CapsuleChain precedent, no subscreen in this port — shoots only with
    bow AND arrows AND a rupee in purse. An arrow hits for 2, a bomb's
    damage, so Aquamentus (6 hp) falls to exactly three arrows — the
    fidelity record's "2 bombs, 3 arrows" — and the shot never hurts Link,
    one enemy per arrow, walls stop it. No arrow pickups exist anywhere
    (the original has none: arrows are a purchase plus a per-shot rupee).
    zeldacheck §13 proves the loop headless (pedestal walk, sequential
    trade, refused trades, fire/hold/hold-fire, wall-vs-edge death, the
    damage math, the three-arrow boss kill, the hash) and §6b pins the
    spoken "80 RUPEES" sign to the price the sim charges.
  - ~~No candle.~~ — **CLOSED (#11245):** the blue candle exists. The
    merchant sells it as the third trade in the same sequence — 60 rupees,
    the original's price, the spoken sign pinned to the charged price (§14c).
    V/CANDLE — the pad's fourth action — throws its flame: ONE per screen
    (reset by every screen change, the blue candle's exact law), 1 damage
    like the wooden sword, walls stop it, one enemy per flame, and — the
    recorded arrow law — it never hurts Link. The flame eats the West
    Forest's one burnable tree (tile `Y` at (2,2), the tile the old rupee
    used to hide under, #11270): the burnt spot is open ground and walking
    on it opens a staircase to a hidden heart container (CAVE_HEART) — the
    original's burnt-bush stairs, H4's container room. The graph's `burn`
    edge is locked like the `crack`, so the planner never routes through
    it: optional content, the same law as the key annex and the bow.
    zeldacheck §14 proves the whole loop headless (third trade + refusal,
    one-flame-per-screen + the wipe reset, the burn, the staircase, the
    container's +2, the 1-damage math, the hash). The candle work also
    unsealed a day-one map bug: WEST FOREST's south gate (col 6) had a
    rock at (6,9) directly above it since the first commit — the mirror
    edge §1b pairs existed but no one could walk it. The rock is gone;
    §14(e) walks the edge for real, so the gate can never silently seal
    again.
  - ~~No raft.~~ — **CLOSED (#11245 gap 5):** the raft exists. Port move:
    the original's raft crosses open sea to island dungeons; this port's two
    lakes are landlocked decoration, so the raft's job is the SOUTH SHORE
    islet — one dirt tile at (7,4) inside the lake, ringed by water on all
    four sides, holding the heart container the raft buys (+2 max hearts,
    full heal, one-time). The find is a fixed placement on LAKE SHORE's
    south bank (tile (7,4) of '0,0'), a walk-over take under the same law
    as the sword shrines and the recorder — the HUD slot chain gains it
    after the recorder, and the banner reads "YOU GOT THE RAFT!". Sailing is
    opt-in for the player only: `solid()` takes a `sail` parameter and only
    the player's move path and knockback pass it, so enemies, shots, the
    spawn slide and the planner's BFS never sail — the lake stays shore-bound
    for everything but Link, and the islet is the one water-locked prize.
    zeldacheck §16 pins the find, the wall without the raft, the sail with
    it, the shore-bound enemy rule, the islet gate (container spawns on
    entry, unreachable on foot, taken by sail), the hash and the
    banner/hull sources.
  - ~~No boomerang.~~ — **CLOSED (#11245 gap 5):** the boomerang exists.
    Port move: the original drops it in Level 1's gel room; this port sets
    it as a fixed world placement on D1's open south corridor (tile (4,9))
    — a walk-over take under the same law as the sword shrines, the
    recorder and the raft, and the HUD slot chain gains it after the raft.
    G/BOOM — the pad's sixth action — throws it: ONE boomerang in flight at
    a time (the original's law: you cannot juggle two), walls stop the out
    leg, and it homes back to Link's hand (a ttl is the safety valve for a
    Link who runs forever). The stun law is the original's: a hit freezes
    most monsters for a fixed beat (they move nothing, touch nothing —
    knockback still slides a frozen one, so a hit reads), and the weak
    (hp 1 — gels and kin) die outright. It never hurts Link — the recorded
    arrow law — and one enemy is hit per flight. zeldacheck §17 pins the
    find, the one-in-flight rule, the stun freeze, the gel kill, the
    homing return and the hash.
  - ~~No ladder.~~ — **CLOSED (#11245 gap 5):** the ladder exists. Port
    move: the original's stepladder crosses gaps; this port's world has the
    one gap — a chasm glade on NORTHERN FLATS ('2,0'): a 2x2 grass pocket
    in the northeast corner, ringed by chasm tiles (`G`) on the west and
    south and sealed by the screen's north and east edge, holding the heart
    container the ladder buys (+2 max hearts, full heal, one-time — the
    port's prize idiom for a locked glade, beside the candle's CAVE_HEART
    and the raft's islet). The find is a fixed placement on TEKTITE FLATS'
    open field (tile (12,7)), one screen south of the glade — a walk-over
    take under the same law as the sword shrines, the recorder, the raft
    and the boomerang, and the HUD slot chain gains it last. The crossing
    is the raft's exact sail law worn by a rift: `solid()` takes the same
    `sail` parameter and only the player's move path and knockback pass it,
    so enemies, shots and the planner's BFS never cross (`G` joins
    WALLS_OVER) and the glade stays sealed for everything but Link. No pad
    action — the ladder is a step, not a throw. zeldacheck §18 pins the
    find, the wall without the ladder, the crossing with it, the sealed
    enemy rule, the glade gate (container spawns on entry, unreachable on
    foot, taken by crossing), the hash and the banner/field/rift sources.
- ~~No music.~~ — **CLOSED (#11245 gap 6):** two ORIGINAL beds composed for
  this build now play through AudioController's MUSIC table — a pastoral
  A-minor overworld wander (step 0.15) for the surface and the safe caves,
  and a slow chromatic dungeon drip (step 0.26, the tritone under every bar)
  for LEVEL-1's halls. `music.js` holds the policy (`trackFor` per screen
  kind); the frame loop starts the bed when the kind changes and quiets it
  off play and on unmount. The header law forbids transcriptions, so the
  cabinet's own themes stay absent by rule — the *slots* they held are no
  longer silent. Synthesized SFX unchanged (swing, hurt, rupee, boom — the
  face-block's *ding* retired with #11266).
- ~~The attract is a frozen frame.~~ — **CLOSED (#11245 gap 7):** the
  attract now shows the game off (ART.md rule 6): a second game instance
  runs the seated planner's proven tick stream behind the title — Link
  walks the sword route, fights and drops while the cabinet waits — and
  resets on win/death/route-end. Silent (events dropped), on its own
  instance (the real game stays at spawn until a key starts it —
  `zeldaplay` pins both). The title carries an original sword-in-stone
  emblem (this game's own pixel vocabulary: gold crossguard, white blade,
  pixel-diamond glow, a glint walking the blade). `__zeldaTest.demo()`
  reports the demo's `{tick, scr, end, px, py}`.
- ~~SOUTH SHORE's dog is not an original enemy.~~ — **CLOSED (#11245):**
  The charging `dog` was the port's own invention — The Legend of Zelda
  (NES, 1986) has no such enemy. SOUTH SHORE now fields an octorok on the
  same tile, the cabinet's shore enemy (the cast already stacked a blue
  octorok and a moblin); the dog's stat row, charge behavior and palette
  entries are removed with it.

Ruled out by play, not filed: phone face chips — trusted CDP touch with a
human-length hold fires both (B: bombs 4→3 and the blast after the fuse;
A: the empty-hand jab); sub-frame synthetic taps fall between ticks (the
house driver law, same as MarioKart #11153), so the crack-wall route IS
completable on a phone. Also ruled out: the sword-cave talk flow, combat
kills + drops, the pause overlay, tap-to-start, the floating stick
(portrait and landscape).

## Honest gaps (scout round 2 — #13084, 2027-01-01)

Played as a player: a desktop run on real keys (sword cave talk + the wooden
blade, the octorok fight and its drop, the rupee grind, the shop's trade AND
the refused trade, the crack wall and CAVE_BOMBS, the magical sword, the
recorder's warpfail and its warp, Level 1's three halls with the push-block,
the key door and the annex, the Aquamentus duel and the pedestal) and phone
legs at 390x844 and 844x390 (tap-to-start, floating-stick drags in both
orientations, the face chips, the pause pill). Zero page errors anywhere.
Five player-visible gaps; three were built the same session.

- ~~The dungeon was a one-way trap: its declared back exits never fired.~~ —
  **SHIPPED (#13084):** the graph has always declared `D0 down -> '1,0'` and
  `D1 down -> D0`, and both bottom rows carried the gap — but the gap was
  bare floor, and the sim's only bottom-edge branch was the shop's, so a
  player who walked into Level-1 could not walk back out: the pre-fix §20
  walk pin was red on exactly that hold, and death (wakeAtHome) was the
  port's only exit. The 1986 cabinet lets Link retreat through any door he
  entered. The gap is now authored as `O` doorway tiles — the door law
  (step on = cross, land row 1 of the host: under the D door on DOOR
  CLIFFS, at the slide spot in D0) carries the declared edge, the same
  machinery as every other dungeon door; no new sim branch, and standing
  above the doorway without stepping on it holds (no position tripwire).
  Both D0 landings connect on foot to the doorway, so the retreat chain
  D1 -> D0 -> DOOR CLIFFS runs without dying, and the hold that was red
  pre-fix crosses post-fix in the headless walk and in the browser probe.
  zeldacheck §20 pins the declarations, the doorway tiles, both walks, the
  landing band, the foot-connections and the hold.
- ~~The phone A face said FIRE on a sword game.~~ — **SHIPPED (#13084):**
  the pad declared no `aLabel`, so faceLayout defaulted the A face's label
  to FIRE — the one button a phone player sees advertised a flame in a game
  whose A is the sword (the #11970/#12060 family; Frogger #12436 and Beezee
  #12060 wore the same fix). The registry pad now declares
  `aLabel: 'STRIKE'` — the padGlyphs STRIKE silhouette is the sword itself
  (blade, crossguard, grip, pommel), the verb Tidebell wears — and the
  stale reason text now names the pad's real six actions. The phone leg
  reads STRIKE with the sword glyph in both orientations; zeldacheck §21
  pins the declaration and the absence of any FIRE face on the /zelda entry.
- ~~A fresh cart's START lawn wore no loot.~~ — **SHIPPED (#13084):**
  `makeGame` spawned the START screen's monsters but not its ground drops —
  `enterRoom` (every re-entry, and `wakeAtHome`) spawned the rupees and
  hearts. The same screen wore two states: on a fresh cart the authored
  (5,8)/(14,1) rupees did not exist until you left and came back once, and
  the desktop scout caught it (the route walked the lawn and picked up
  nothing — the probe's `items: []` on a tick-119 game). The loot law is now
  one law — `spawnLoot`, called by both entry paths, so fresh and re-entered
  agree — and zeldacheck §22 pins the fresh lawn, both rupees, the pickup
  booking and the wake-parity.
- ~~**A slain Stalfos pays nothing.** The 1986 cabinet's Stalfos drops from a
  fixed ten-slot table — 5 rupees most often, then a rupee, a heart, a clock
  (59% of kills); the port's idiom is one fixed drop per enemy ("every kill
  drops exactly what the NES ledger says it drops"). `killEnemy` has no
  stalfos row at all — and its own comment claims "the stalfos already pays
  rupees". D1's two stalfos are the only stalfos in the port, and slaying
  them yields nothing. Parked: the drop is a balance choice on a ledger the
  harness pins, not a missing rule — which row of the chart the fixed table
  wears (5 rupees matches the C group) wants one hand.~~ — **CLOSED (#13113):**
  the C group is now a row — `killEnemy` gives the stalfos `{ kind: 'rupee',
  worth: 5 }` where it fell, the cabinet table's modal drop and the row the
  #11282 comment always claimed. zeldacheck §23 scripts the slay (one magical
  -blade arc kills the 2-hp stalfos) and pins the 5-rupee drop at the death
  tile, the kill ledger, and the +5 pickup event.
- ~~**Bomb carry tops out at 9 where the cabinet caps at 8.** The manual:
  "Link can carry at most eight bombs." The port's authored economy hands
  out 4 (shop) + 5 (CAVE_BOMBS) with no clamp, so a player who takes both
  gifts carries 9 — the HUD counts one bomb the cabinet never allows.
  Parked: clamping to 8 would silently eat the cave's fifth bomb, which is
  a re-authoring of the gift, not a fix; the cap and the gift sizes want
  one hand.~~ — **CLOSED (#13126):** the manual's law is now one clamp at
  every grant site — `giveBombs` lands each gift at `CFG.bombCap` (8), and
  the HUD never counts the ninth in either order (shop→cave, cave→shop).
  The gifts keep their authored sizes; the cap is the rule that constrains
  them, and the grant event books `got` — what actually landed — so the
  overflow is never silent. zeldacheck §24 pins the cap value, both
  overflow orders, the per-tick invariant across the full gift route, and
  the thinner slack gift.
- ~~**The floating stick draws nothing at rest on the dark board.** The phone
  pad band is pure black under the canvas and the stick zone paints no ring
  or floor until a thumb lands (#11129/#11301 family; Frogger #12436 floored
  its night board with `stickWell`). On Zelda the "PAD · STICK" pill names
  the mode but the zone itself is invisible — a new phone player has no
  affordance that dragging the left half walks.~~ — **CLOSED (#13132):** the
  well floors the stick zone at the thumb's rest anchor in the BOARD's own
  greens — a dark-grass well (the family's dark-well law, so the white ring
  and knob stay findable on any palette) with a hard 2px `GRASS` ring and NES
  hard edges, no arcade cyan and no soft glow. `VirtualControls` gained an
  optional `stickWellStyle` floor override (default = the family cyan,
  byte-identical for every other game); Zelda passes its own look. The drag
  law is unchanged: zeldacheck 296/296, and the probe reads the well at rest
  at (34,577) 128x128 on a 390x844 phone leg.

Ruled out by play, not filed: the shop's refused trade (the cool beat and
the closed counter), the recorder's warpfail and its warp, the push-block
switch, the key door and the D1W annex (bow, pots, the 5-rupee pile), the
boomerang's flight, the stalfos/moblin fights and the moblin's key, the pot
loot and the heart containers, the crack wall and CAVE_BOMBS, the cave talk
flows, the boss gate and the pedestal, the pause pill, tap-to-start, the
stick in both orientations, and the face chips — the A chip's empty-hand
jab books `emptyT`, not a swing (#6946's law, not a dead chip), and the B
chip's gated no-op at zero bombs is the purse law. Second Zelda scout round.