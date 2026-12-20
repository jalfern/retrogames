# THE AUTOBATTLE (#7427, slices 1–3 — ONE DUEL, THE ROOK ANSWERS)

An Archon (Free Fall Associates / Electronic Arts, 1983)-style duel rebuilt in
code at cabinet scale — our own cast, our own planes, our own font. Slice 1 is
**one duel**: the world-map walk, the adjacency snap, the dogfight and the
possession flip. Slice 2 is **the bishop answers**: the dark side fields its
first non-knight form — it strides the world map on diagonals only and fights
the arena on the diagonal glide. Slice 3 is **the rook answers**: the light
side fields its first non-knight form — the rook, two-square cardinal strides,
DORMANT until the player toggles to it with SPACE. No armies, no campaign — an
honest gap, listed below.

RETRO bar: **320×224**, pixel sprites at 1:1, `imageSmoothingEnabled = false`.

## The shape of the game

1. **The world map** — a 9×7 marble chessboard under lamplight. Your knight
   (light, ivory and gold) walks one square per `MOVE_EVERY`=14 ticks in the
   eight compass directions. **SPACE toggles the cast** (world phase only, a
   rising edge): the light side's second form — the **rook** — wakes on its
   own square two cardinals at a time, and the pad drives IT until you toggle
   back. The rook is **dormant** until first deployed: only deployed light
   pieces are hunted and snapped, so the slice-2 dynamics are bit-for-bit
   preserved until the player chooses the rook. The dark **bishop** strides
   the greedy diagonals toward the **closest deployed** light piece on its own
   `AI_EVERY`=20-tick cadence — diagonals only, so it never leaves its colour
   parity (a law the check pins; a dead tie goes to the knight).
2. **The snap** — contact is **Chebyshev ≤ 1** (the rook's 2-stride can land
   ON the dark square, and contact is the same range the arena clash uses) and
   the planes SNAP: a 30-tick transition tears the world board away and slides
   the cold void arena in. Multi-adjacency goes to the knight (checked first)
   — a learnable law, never a coin. The **engaged** piece's form rides into
   the arena: the rook duels on its 2-strides, the knight on its L-jump.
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
    - the **rook**: every held direction is a **two-square cardinal stride**
     (`ROOK_DIR` → `ROOK_OFFSETS`): the cardinal holds map to themselves, the
     diagonal holds take the cardinal half a step clockwise (SE→S, SW→W, …),
     so each cardinal is the image of exactly two holds. A 2-stride
     **preserves** (c+r) parity exactly like the bishop's glide — the
     rook/bishop mirror is grammatical (cardinal vs diagonal), never a
     parity flip; out of bounds the stride is no move.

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
  live here, pinned by name; `FORMS` is the roster (slice 3 fields three —
  the rest are future slices). The world state carries `rook`, `rookActive`
  (the pad's current driver) and `rookDeployed` (latched on first toggle,
  never unset); `gs.engaged` names which light piece entered the arena.
- `bot.js` — the attract autopilot for the light knight. It IS the win proof:
  `autobattlecheck` plays seeds 0–4 from tick 0 and the bot must possess the
  dark bishop (it does, 5/5, tick 168 each — identical because the sim has no
  randomness; the pin is that the *policy* wins, on any seed). The policy is
  piece-blind on purpose: the light knight's own movement is the L-jump
  whatever the dark side fields. It never toggles — the rook stays dormant
  for the bot, and the slice-2 win pins survive slice 3 untouched.
- `art.js` — the look: pixel-map pieces (14×18, drawn 1:1 — the knight's
  crested helm, the bishop's mitre and flaring robe, the rook's crenellated
  tower), each with a 1px silhouette rim in the side's deepest tone and a 1px
  contact-shadow band at the baseline, so a piece reads on every square and
  plane — ivory on cream included — and stands on the surface instead of
  floating over it; the deterministic marble grain (integer hash, never
  `Math.random`),
  a hand-set 3×5 font, the warm-world/cold-arena duality, the snap transition.
  The dormant rook draws dim on the world map until deployed; the HUD names
  the pad's driver (ROOK/KNIGHT) once the rook is out.
- `sounds.js` — the synthesized cabinet (board clack, jump whoosh, clash ring,
  blow thud, possession flip, snap tear, the roster-swap clack) via
  `audioController`. No assets.
- `attract.js` — the attract copy.
- `index.jsx` — the shell: one rAF loop, fixed timestep, attract-first,
  `'?'` pause, VirtualControls, `exposeGame`/DEV hooks.

## Checks

`npm run autobattlecheck` — 97 pins, Node, no browser:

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
  pinned for both forms (the bishop plans its closest diagonal);
- slice 3 — **the rook answers**: the boot cast (rook pinned, dormant, below
  the knight), the `ROOK_DIR` 2-to-1 cardinal tiling (diagonal holds half a
  step clockwise, cardinals to themselves), the **parity-preserve law** (every
  stride keeps (c+r) parity — the rook/bishop mirror is grammatical, not a
  flip), the toggle law (wake + deploy latch; return keeps the latch), the
  world stride (TWO squares on a held hold; the idle knight holds its square),
  the **dormant law** (an undeployed rook is neither hunted nor snapped — the
  slice-2 chase survives bit-for-bit), the deployed law (the bishop diverts to
  the closest deployed piece, and its form rides into the arena), the snap
  widening (landing ON the dark square snaps — Chebyshev ≤ 1) and
  multi-adjacency (the knight, checked first), the arena 2-stride contract (a
  wall holds an out-of-bounds stride), **the bot never toggles**, determinism
  with toggle pads, and the hash riding the toggle.

Can-fail is proven by hand-mutation (the new-game rule — no mutant suite):

| mutation | pins it reddens |
|---|---|
| dead tie always goes to dark | `tiebreak` ×2 |
| contact range back to same-square-only (the eternal-dance model) | `tiebreak`, `momentum`, `re-arm`, **`win` (0/5)** |
| `BISHOP_DIR['1,0']` → the knight's ESE (a bishop that lies about its table) | `bishop: BISHOP_DIR …two-to-one`, `bishop jump: the landing is the SE offset` |
| the bishop's world walk using the knight's compass (`greedyStep`) | the pinned trajectory (`7,3 -> 6,3 -> …` due-west march, not the diagonals), the parity law |
| `darkArenaPlan` ignoring the form (always the knight's offsets) | `AI: the dark bishop plans the glide`, the bishop-engager clash pins (the glide lands elsewhere, so the lock geometry moves) |
| `ROOK_DIR['1,1']` → N (the rook lies about its table — SE takes N, not S) | `rook: ROOK_DIR is 2-to-1 onto the four cardinals`, `rook: diagonal holds take the cardinal half a step clockwise` |
| the rook's snap branch ignoring the deploy latch (a dormant rook hunted anyway) | `dormant: the bishop ignores the rook beside it and snaps the knight instead` |
| snap range back to `=== 1` on both branches | `snap: landing ON the dark square snaps — Chebyshev <= 1, not == 1` |
| multi-adjacency checked rook-first | `snap: multi-adjacency goes to the knight — checked first` |
| the arena's `pickOffset` ignoring the engaged piece's form (the rook duels on the knight's L-jump) | `arena: the rook leaps TWO squares east — its contract, not the L-jump`, the bishop/clash geometry pins |
| (earlier, during the build) drop the on-target guard in `greedyStep` | `greedy: already on the target` |
| (earlier) dot-product offset picker instead of the bijection | the 384-cell pin (offsets unreachable from corners) |

The same-square mutation is the important one: same-square contact produced an
eternal dance — both pieces hop on identical cadences (16-tick arcs, 3-tick
settles) and land in perfect sync, so 3000 ticks ran with zero clashes. The
range model (Chebyshev ≤ 1) is what makes the duel happen; the win pin guards
it.

Browser side: `CONTRACT_ONLY=autobattle npm run contractcheck` (the d-pad is
the whole game — the pattern walks the compass cycle; the toggle rides the
optional `a` edge), plus the dev-server drive (start → SPACE deploys the rook
→ real-arrow stride → the bishop diverts and the rook engages → clash →
possession → restart, zero page errors).

## Honest gaps (slice 3)

- **One duel, no campaign.** The original's army map, spellbooks, and
  multi-duel campaign are not here.
- **Piece variety has begun, not landed.** The light side fields the knight
  and the rook, the dark side a bishop; the original's pawn/queen forms and
  the 2v2 roster are future slices.
- **No magic.** The original's spell layer is absent.
- The world map is a walk, not a strategy layer — the dark bishop is a greedy
  chaser (closest deployed piece), not an army commander.
