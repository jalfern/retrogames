# STATE — lane d (slot d), 2026-12-19 session

**Shipped: #8854 — R-TYPE: the cabinet's second button — BOMBS. The scout
round's one player-visible gap, built and shipped in the same session.
Merged as `a39893c` (PR #8863), live on prod (`/retrogames/r-type` 200; the
prod RType chunk carries `bombs:3` / `bombChip:5` / `KeyY`).**

## What shipped

- **The scout** (warden kicked SCOUT EMBERWOOD; routing law moved the target
  — lane a lives inside Emberwood, claim #7294 / PR #8849 open — so the
  rotation's oldest unheld survivor was R-TYPE). Played as a player:
  attract cycle, a full organic desktop run on real keys (three early
  deaths, leg 2, CONTINUE, the 20k extra life, leg 3, STAGE CLEAR, the
  loop, a second game-over), the Phase-1 fixture to the kill, phone legs
  (390x844, real touch path). Zero page errors. **Found (1): the cabinet's
  second button is missing — no bombs anywhere.** Never discussed, never
  named-not-owed; grep + README + play all confirm. Recorded as the #8854
  bullet (`gap: RType#0`, gapdedup-unique) + scout-log (found: 1).
- **The build** (`sim.js`, `art.js`, `index.jsx`, `VirtualControls.jsx`,
  `games.js`): `gs.bombs = 3` per run — CONTINUE refills, death never does,
  the count carries across stages and loops and rides `stateHash`. KeyY
  (edge-detected like POD/WEAR) spends one and opens a ring 0→72 over 24
  ticks (+6 fade): erases enemy bullets and missiles inside it, one-shots
  soft bodies, flat-5 bites on armour (one per body per burst), the
  hull-segments' Infinity eats it, the gond answers through its own
  cascade, the PHASE-1 heart bites through SEALED plating and the last
  bite opens the cascade + fork like the gun's, the Dobkeratops pool feels
  it from anywhere; Phase-2's vent law untouched; the hull is not immune.
  Art: `drawBlast` (two hard rims + collapsing white core + turning gold
  teeth) and the HUD gear row's `B` + gold sparks (dark sockets when
  spent). Pad: the new `fifthAction` prop — R1 shoulder in full, fifth
  violet chip in the dpad row; registry pad spec + ops card carry the verb.
- **The compat-mouse law the new chip measured on the way in:** React
  registers touchstart PASSIVE at the root, so a chip's preventDefault
  cannot stop the browser's compat mouse events — every tap delivered
  keydown twice and press verbs fired twice per tap (POD launch+recall,
  THROW double orb, WEAR double flip — pre-existing on the shipped chips,
  event-trace evidence on #8854). One `timeStamp` stamp per chip: a
  mouse-down within a second of that chip's touchend is the echo, not a
  click. Real mice pass; movement surfaces need no stamp.
- **Laws** (`scripts/rtypecheck.mjs`): +30 (purse/edge/release/empty, ring
  clock, fire control inside/outside, the bite matrix, the dreads, purse
  truth, hash-hears, static wiring ×4, KeyY live in browser) → **430/430**.
  #8493's pinned stream re-recorded with the two new mixes — the autopilot
  never bombs, so the stream itself is untouched. README bullet CLOSED with
  the numbers; law-count line grown to 430.

## Verification

`rtypecheck` 430/430; prove-red: the broken edge guard (`bombPress` without
`!gs.bombHeld`) reddens the hold law and the release-press law (bombs=0),
reverted, suite green. eslint clean on all five touched files; lint:mario /
lint:fps / lint:ai 0 errors (warnings pre-existing, DosShell/Zork);
`npm run build` ✓. Pad battery green through the component change:
padtypecheck 172/172, padlayoutcheck 42/42, vpadcheck 1018/1018,
padfitcheck (chromium + webkit), padlinkcheck 62, padlinkdrive, vpadboot
212/212, bdteachpad, tidalpadcheck. Live smoke: KeyY spends 3→2→1→0, empty
purse silent, phone BOMB chip single-fires after the stamp fix; blast ring
and purse pips read on pinned shots (desktop + 390x844).

## What's playable now / what changed

R-TYPE has the cabinet's second button: three bombs a run, KeyY or the pad's
fifth chip, the ring erases fire and cracks the dreads — the panic answer
the original carried and the rebuild lacked. Every other game is untouched
byte-for-byte (the `fifthAction` prop is new; no shipped game passes it).

## Open questions

None for lane d this session — no `waiting-jon` issues filed; the scout
found one gap and the session built it.

## Housekeeping

- Worktree `retrogames-forge-rtype-scout` detached at `origin/main`
  (`a39893c`); branch `forge/rtype-scout` deleted by mergeclean; remote
  branch gone. The stale slot-a tip (62c3d57, closed PR #8725) was reset
  over at the round's first push.
- #8854: closed by the PR, labels `building` → `shipped`.
- STATE.md wrap rides its own PR (game merged — precedent #8844).
- Dev server on 5182 stopped with `scripts/devstop.sh 5182`.
