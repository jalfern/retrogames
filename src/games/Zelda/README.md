# ZELDA — engine notes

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
  `D0`/`D1`/`D2` (the three halls, all named LEVEL-1, kind `dungeon`).
- `GRAPH` is built from the data: directional edges (`up/down/left/right`)
  plus special ones — `cave` (mouth → `CAVE_SWORD`), `secret` (cracked wall,
  locked behind flag `crack` → `CAVE_BOMBS`), `shop`, `exit`, and directional
  dungeon doors (locked behind `switch`).
- `screenOf(id)`, `at(scr, c, r)`, `isWall(ch, kind)` are the only tile
  queries. Sim, planner, renderer and the Node checks all read this one source.

## The sim is pure (`sim.js`)

- `makeGame(opts)` → state; `step(s, inp)` mutates one tick. No DOM, no RNG:
  every enemy is a deterministic script reacting to Link, the way the NES AI
  reacts with no randomness. The Node harness imports this file **unchanged**,
  and the attract/watch demos replay the planner's own proven tick stream
  through it.
- `CFG`: `spd 1.05`, `dmgBig 2` / `dmgSmall 1`, `iframe 72`, `swingDur 12`,
  `bombFuse 70`, `bombR 26`, `shopPrice 8`.
- Start: hearts 6/6, rupees 0, bombs 0. Flags: `sword, crack, switch,
  swordTaken, bombsTaken, bought, bossDead, triforce, container{}`.
- `stateHash` — FNV-1a over screen, position (×4 sub-pixel), dir, hearts,
  rupees, bombs, end, flags, tick, plus every enemy and shot. The determinism
  pin: same inputs ⇒ same hash, forever.
- Events are pushed per step and drained by the renderer. `sfx()` in
  `index.jsx` branches on event name and synthesizes via `audioController`
  (no assets). The silent-event audit (#6981 item 2) made this a contract:
  zeldacheck extracts every event name from `sim.js` and fails on any event
  that is neither wired to sound nor whitelisted as deliberately silent.
- `s.ledger` — kills{}, dmgTaken, blocked, rupeeGot, rupeeSpent, bombsUsed,
  bossHits, pots, swings. zeldacheck recomputes the combat ledger from the
  event stream and checks the books balance.
- Pot loot is fixed per room, in scan order (`POT_LOOT`) — there are no rolls
  anywhere in this game.

## The economy (as authored)

- BOMB SHOP: **4 bombs for 8 rupees** (`CFG.shopPrice`); slack mode prices it
  at 5. The shop refuses (and thuds, #6981) when you can't pay.
- `CAVE_BOMBS` gift: 5 bombs (4 in slack).
- Pots drop `rupee5` / `heart` / `rupee1` per `POT_LOOT`; enemy drops follow
  the fixed ledger tables.
- The planner's proven route earns exactly the 8 rupees it needs before the
  shop phase — income and price are one design, not two.
- **Fidelity note:** the original NES sold 4 bombs for 20 rupees. This economy
  is authored around 8 end-to-end (route income, slack price, cave gift,
  registry text), so retuning to 20 is a whole-economy rebuild — parked for a
  scope decision (#6981 item 4, recorded in #6977). zeldacheck 6b pins only
  that the shop tells the truth about its own price.

## The planner — the autopilot (`planner.js`)

- Walks a BFS route per macro-phase **on the real grid**: start `'1,1'` →
  sword cave → rupee-earning screens → SHOP (buy bombs) → bomb the crack wall
  → `CAVE_BOMBS` → dungeon `D0` → `D1` (push-block onto the switch) → `D2`
  (Aquamentus, then the top row) → Triforce.
- `plan(opts)` returns the winnability-proof driver: `done()` (failure string
  or empty), `dbg()` (phase, path, stuck/wiggle state), `decide(s)` → input.
- One driver, three consumers: the zeldacheck win proof, WATCH mode (#1637 —
  the seated planner plays the whole quest in the browser), and the attract
  demo's tick stream. Slack opts re-prove the same route with a thinner world.

## The renderer (`index.jsx`)

- 256×240 canvas, `imageSmoothingEnabled = false` — pixel titles draw at the
  original resolution. Fixed-timestep loop; scene under the top HUD band
  (#3132); dialogue boxes render at the play field's bottom edge.
- Screens: `attract` (frozen start frame with a local clock so the overworld
  shimmers behind the title, #4524; any key or tap starts), `play`,
  `gameover` (auto-returns to attract after 180 ticks), `win`.
- `'?'` toggles the PauseOverlay; `<VirtualControls />` shows during play.
- Keys: arrows walk (cave mouths and doors swallow you when you step in);
  **Z / Space** = sword (`a`); **X / B** = bomb (`b`).

## DEV hook & harness

- `window.__zeldaTest` (DEV only): `game()`, `screen()`, `paused()`, `keys`,
  `press(k)`, `watching()` (#1637), `watchSfx`, and `probe()` →
  `{tick, px, py, scr, screen, end, rupees, swings, kills}`. Torn down on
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

- **Mobile cannot bomb.** The registry entry declares no `pad`, so
  VirtualControls shows only A (`showB = !!padButton(pad)` → null); the
  bomb's `KeyX`/`KeyB` is unreachable by touch, which means the crack-wall
  route cannot be completed on a phone. Fix is a `pad` declaration in
  `src/config/games.js` (`reads: ['a','b']`, B → `KeyX`) — parked, noted on
  #6981.
- **The 20-rupee retune** (see The economy) — whole-economy rebuild, parked
  on Jon.