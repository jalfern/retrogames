# THE AUTOBATTLE (#7427, slices 1–2 — ONE DUEL, THE BISHOP ANSWERS)

An Archon (Free Fall Associates / Electronic Arts, 1983)-style duel rebuilt in
code at cabinet scale — our own cast, our own planes, our own font. Slice 1 is
**one duel**: the world-map walk, the adjacency snap, the dogfight and the
possession flip. Slice 2 is **the bishop answers**: the dark side fields its
first non-knight form — it strides the world map on diagonals only and fights
the arena on the diagonal glide. No armies, no campaign — an honest gap,
listed below.

RETRO bar: **320×224**, pixel sprites at 1:1, `imageSmoothingEnabled = false`.

## The shape of the game

1. **The world map** — a 9×7 marble chessboard under lamplight. Your knight
   (light, ivory and gold) walks one square per `MOVE_EVERY`=14 ticks in the
   eight compass directions. The dark **bishop** strides the greedy diagonals
   toward you on its own `AI_EVERY`=20-tick cadence — diagonals only, so it
   never leaves its colour parity (a law the check pins).
2. **The snap** — reach an adjacent square (Chebyshev 1, diagonals count) and
   the planes SNAP: a 30-tick transition tears the world board away and slides
   the cold void arena in. The signature move of the original. The forms ride
   into the arena with the pieces.
3. **The duel** — a cold 8×6 grid. You fight as your piece moves, and **every
   form has its own pinned move contract** (`FORMS`):
   - the **knight**: every held direction is a **knight jump** through the
     eight L-offsets. The mapping is a pinned **bijection** (`DIR_OFFSET`):
     each of the eight holds maps to exactly one L-jump, half a step clockwise
     (E→ESE, SE→SSE, …), so all eight knight offsets are reachable and none is
     lost.
   - the **bishop**: every held direction is a **diagonal glide** through the
     four diagonals (`BISHOP_DIR`): the diagonal holds map to themselves, the
     cardinal holds take the diagonal half a step clockwise (E→SE, S→SW, …),
     so each diagonal is the image of exactly two holds. The bishop never
     steps orthogonally — its whole game is the colour it stands on.

   Jumps/glides arc over `JUMP_TICKS`=16 ticks and settle for
   `JUMP_SETTLE`=3 grounded ticks (held = repeat).
4. **The clash** — contact is a **range**, not a square: both pieces grounded
   within Chebyshev 1 snap into the lock (airborne pieces dodge). First
   strike is the momentum law, made deterministic: **the piece that landed
   most recently moved in and strikes first** — form-blind, a bishop that
   glides in strikes just like a knight that leaps in; a dead tie (simultaneous
   landings, or neither landed since the arena opened) goes to the lower
   square index (row-major) — a learnable law, never a coin. The lock runs
   `CLASH_TICKS`=32 ticks: blows at t=4, 14, 24, alternating; each costs a
   heart (`HP`=3, `DMG`=1, +25 to the light side) and knocks the victim one
   square along the approach vector — walls hold. When the lock ends,
   **re-arming needs a fresh landing**: no phantom re-clash while the pieces
   stand in contact.
5. **Possession** — break the dark piece and it flips to your side: +1000,
   the flash, the run over. Lose your three hearts and the dark holds.

**Determinism:** the sim spends **no randomness at all** — not a coin, not a
drift. Seed + pad stream own every byte; `stateHash` is FNV-1a over the
quantized state — and the **form rides the hash**. The duel is a pure puzzle:
same inputs, same duel. Mastery is the content.

## Files

- `sim.js` — the pure simulation (Node-importable, no DOM). All the laws above
  live here, pinned by name; `FORMS` is the roster (slice 2 fields two forms —
  the rest are future slices).
- `bot.js` — the attract autopilot for the light knight. It IS the win proof:
  `autobattlecheck` plays seeds 0–4 from tick 0 and the bot must possess the
  dark bishop (it does, 5/5, tick 168 each — identical because the sim has no
  randomness; the pin is that the *policy* wins, on any seed). The policy is
  piece-blind on purpose: the light knight's own movement is the L-jump
  whatever the dark side fields.
- `art.js` — the look: pixel-map pieces (14×18, drawn 1:1 — the knight's
  crested helm, the bishop's mitre and flaring robe), the deterministic marble
  grain (integer hash, never `Math.random`), a hand-set 3×5 font, the
  warm-world/cold-arena duality, the snap transition.
- `sounds.js` — the synthesized cabinet (board clack, jump whoosh, clash ring,
  blow thud, possession flip, snap tear) via `audioController`. No assets.
- `attract.js` — the attract copy.
- `index.jsx` — the shell: one rAF loop, fixed timestep, attract-first,
  `'?'` pause, VirtualControls, `exposeGame`/DEV hooks.

## Checks

`npm run autobattlecheck` — 71 pins, Node, no browser:

- boot (the cast: light knight, dark bishop), the `DIR_OFFSET` bijection
  **cell by cell** (all 384 cell/hold cases against the table), off-board
  refusal, neutral-hold refusal;
- the bishop's contract **cell by cell**: `BISHOP_DIR` tiles the eight holds
  onto the four diagonals two-to-one, pure-diagonal offsets, all 384
  cell/hold cases against the table, off-board glide refusal, the `FORMS`
  roster and the unknown-form-defaults-to-knight law;
- the world step law (cadence, walls, greedy compass, target refusal), the
  bishop's diagonal greedy walk (tie order, corner, target refusal), the
  **colour-parity law** (the bishop never leaves its parity, 300 ticks of a
  wandering chase), the bishop's **pinned trajectory** (the exact square
  sequence and its tick-100 snap — a measured law, not a shape) and its
  cadence;
- the snap (orthogonal + diagonal adjacency, pinned arena squares, **forms
  ride into the arena**, hearts);
- the jump contracts (knight: arc length, ESE landing, settle, held-repeat;
  bishop: SE glide landing, off-board glide refusal at the SE corner);
- the clash contract (range contact, recency first strike, the dead-tie index
  law both ways, recency over index, the full-lock alternation 2-vs-1,
  knockback along the approach, **the bishop engaging on its glide — the
  momentum and knockback laws are form-blind**, the re-arm law, airborne
  dodge, defeat);
- determinism (seed + pads ⇒ identical hashes every tick; a different pad
  stream diverges; the hash is alive), hash sensitivity (**the form rides the
  hash**);
- **the win across seeds 0–4** — the bot is the witness; the dark arena mind
  pinned for both forms (the bishop plans its closest diagonal).

Can-fail is proven by hand-mutation (the new-game rule — no mutant suite):

| mutation | pins it reddens |
|---|---|
| dead tie always goes to dark | `tiebreak` ×2 |
| contact range back to same-square-only (the eternal-dance model) | `tiebreak`, `momentum`, `re-arm`, **`win` (0/5)** |
| `BISHOP_DIR['1,0']` → the knight's ESE (a bishop that lies about its table) | `bishop: BISHOP_DIR …two-to-one`, `bishop jump: the landing is the SE offset` |
| the bishop's world walk using the knight's compass (`greedyStep`) | the pinned trajectory (`7,3 -> 6,3 -> …` due-west march, not the diagonals), the parity law |
| `darkArenaPlan` ignoring the form (always the knight's offsets) | `AI: the dark bishop plans the glide`, the bishop-engager clash pins (the glide lands elsewhere, so the lock geometry moves) |
| (earlier, during the build) drop the on-target guard in `greedyStep` | `greedy: already on the target` |
| (earlier) dot-product offset picker instead of the bijection | the 384-cell pin (offsets unreachable from corners) |

The same-square mutation is the important one: same-square contact produced an
eternal dance — both pieces hop on identical cadences (16-tick arcs, 3-tick
settles) and land in perfect sync, so 3000 ticks ran with zero clashes. The
range model (Chebyshev ≤ 1) is what makes the duel happen; the win pin guards
it.

Browser side: `CONTRACT_ONLY=autobattle npm run contractcheck` (the d-pad is
the whole game — the pattern walks the compass cycle), plus the dev-server
drive (start → snap → clash → possession → restart, zero page errors).

## Honest gaps (slice 2)

- **One duel, no campaign.** The original's army map, spellbooks, and
  multi-duel campaign are not here.
- **Piece variety has begun, not landed.** The dark side fields a bishop; the
  light side is still knights only, and the original's pawn/rook/queen forms
  and the 2v2 roster are future slices.
- **No magic.** The original's spell layer is absent.
- The world map is a walk, not a strategy layer — the dark bishop is a greedy
  chaser, not an army commander.
