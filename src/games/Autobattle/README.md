# THE AUTOBATTLE (#7427, slice 1 — ONE DUEL)

An Archon (Free Fall Associates / Electronic Arts, 1983)-style duel rebuilt in
code at cabinet scale — our own knights, our own planes, our own font. Slice 1
is **one duel**: the world-map walk, the adjacency snap, the knight-jump
dogfight and the possession flip. No armies, no campaign — an honest gap,
listed below.

RETRO bar: **320×224**, pixel sprites at 1:1, `imageSmoothingEnabled = false`.

## The shape of the game

1. **The world map** — a 9×7 marble chessboard under lamplight. Your knight
   (light, ivory and gold) walks one square per `MOVE_EVERY`=14 ticks in the
   eight compass directions. The dark knight walks the greedy compass toward
   you on its own `AI_EVERY`=20-tick cadence.
2. **The snap** — reach an adjacent square (Chebyshev 1, diagonals count) and
   the planes SNAP: a 30-tick transition tears the world board away and slides
   the cold void arena in. The signature move of the original.
3. **The duel** — a cold 8×6 grid. You fight as your piece moves: every held
   direction is a **knight jump** through the eight L-offsets. The mapping is
   a pinned **bijection** (`DIR_OFFSET`): each of the eight holds maps to
   exactly one L-jump, half a step clockwise (E→ESE, SE→SSE, …), so all eight
   knight offsets are reachable and none is lost. Jumps arc over `JUMP_TICKS`
   =16 ticks and settle for `JUMP_SETTLE`=3 grounded ticks (held = repeat).
4. **The clash** — contact is a **range**, not a square: both knights grounded
   within Chebyshev 1 snap into the lock (airborne knights dodge). First
   strike is the momentum law, made deterministic: **the knight that landed
   most recently moved in and strikes first**; a dead tie (simultaneous
   landings, or neither landed since the arena opened) goes to the lower
   square index (row-major) — a learnable law, never a coin. The lock runs
   `CLASH_TICKS`=32 ticks: blows at t=4, 14, 24, alternating; each costs a
   heart (`HP`=3, `DMG`=1, +25 to the light side) and knocks the victim one
   square along the approach vector — walls hold. When the lock ends,
   **re-arming needs a fresh landing**: no phantom re-clash while the knights
   stand in contact.
5. **Possession** — break the dark knight and it flips to your side: +1000,
   the flash, the run over. Lose your three hearts and the dark holds.

**Determinism:** the sim spends **no randomness at all** — not a coin, not a
drift. Seed + pad stream own every byte; `stateHash` is FNV-1a over the
quantized state. The duel is a pure puzzle: same inputs, same duel. Mastery is
the content.

## Files

- `sim.js` — the pure simulation (Node-importable, no DOM). All the laws above
  live here, pinned by name.
- `bot.js` — the attract autopilot for the light knight. It IS the win proof:
  `autobattlecheck` plays seeds 0–4 from tick 0 and the bot must possess the
  dark knight (it does, 5/5, tick 178 each — identical because the sim has no
  randomness; the pin is that the *policy* wins, on any seed).
- `art.js` — the look: pixel-map knights (14×18, drawn 1:1), the deterministic
  marble grain (integer hash, never `Math.random`), a hand-set 3×5 font, the
  warm-world/cold-arena duality, the snap transition.
- `sounds.js` — the synthesized cabinet (board clack, jump whoosh, clash ring,
  blow thud, possession flip, snap tear) via `audioController`. No assets.
- `attract.js` — the attract copy.
- `index.jsx` — the shell: one rAF loop, fixed timestep, attract-first,
  `'?'` pause, VirtualControls, `exposeGame`/DEV hooks.

## Checks

`npm run autobattlecheck` — 50 pins, Node, no browser:

- boot, the `DIR_OFFSET` bijection **cell by cell** (all 384 cell/hold cases
  against the table), off-board refusal, neutral-hold refusal;
- the world step law (cadence, walls, greedy compass, target refusal), the
  pinned AI trajectory and its cadence;
- the snap (orthogonal + diagonal adjacency, pinned arena squares, hearts);
- the jump contract (arc length, ESE landing, settle, held-repeat);
- the clash contract (range contact, recency first strike, the dead-tie index
  law both ways, recency over index, the full-lock alternation 2-vs-1,
  knockback along the approach, the re-arm law, airborne dodge, defeat);
- determinism (seed + pads ⇒ identical hashes every tick; a different pad
  stream diverges; the hash is alive), hash sensitivity;
- **the win across seeds 0–4** — the bot is the witness.

Can-fail is proven by hand-mutation (the new-game rule — no mutant suite):

| mutation | pins it reddens |
|---|---|
| dead tie always goes to dark | `tiebreak` ×2 |
| contact range back to same-square-only (the eternal-dance model) | `tiebreak`, `momentum`, `re-arm`, **`win` (0/5)** |
| (earlier, during the build) drop the on-target guard in `greedyStep` | `greedy: already on the target` |
| (earlier) dot-product offset picker instead of the bijection | the 384-cell pin (offsets unreachable from corners) |

The second mutation is the important one: same-square contact produced an
eternal dance — both knights hop on identical cadences (16-tick arcs, 3-tick
settles) and land in perfect sync, so 3000 ticks ran with zero clashes. The
range model (Chebyshev ≤ 1) is what makes the duel happen; the win pin guards
it.

Browser side: `CONTRACT_ONLY=autobattle npm run contractcheck` (the d-pad is
the whole game — the pattern walks the compass cycle), plus the dev-server
drive (start → snap → clash → possession → restart, zero page errors).

## Honest gaps (slice 1)

- **One duel, no campaign.** The original's army map, spellbooks, and
  multi-duel campaign are not here. Slice 1 is the duel itself.
- **No piece variety.** Both sides are knights only; the original's
  pawn/rook/bishop/queen forms and their move-sets are future slices.
- **No magic.** The original's spell layer is absent.
- The world map is a walk, not a strategy layer — the dark knight is a greedy
  chaser, not an army commander.