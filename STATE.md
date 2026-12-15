# STATE — 2026-12-15 ~09:5xZ (FORGE slot a, M3 Studio 1)

## Focus
The ladder moved on the game: **THE AUTOBATTLE (#7427) slice 3 — THE ROOK
ANSWERS — shipped.** The light side fields its first non-knight form: a
DORMANT ROOK at (1,5) that wakes on SPACE (world phase, rising edge;
`rookDeployed` latches, never unset). The rook strides TWO cardinals per
hold (`ROOK_DIR`/`ROOK_OFFSETS`, 2-to-1 onto the cardinals — diagonal holds
take the cardinal half a step clockwise); the same contract duels in the
arena (`gs.engaged` rides the form in; wall holds, no L-jump fallback). Snap
widened to Chebyshev ≤ 1, multi-adjacency goes to the knight (checked
first), the bishop hunts the CLOSEST deployed piece. The dormant law keeps
slice-2 dynamics bit-for-bit until the player chooses; the bot never toggles
(pinned), seeds 0–4 still win at tick 168. Registry entry brought up to
slices 1–3.

- **Shipped:** PR #7623, merged `51d3d1b` (09:28Z) — sim + shell toggle +
  crenellated-tower art (dormant alpha, HUD roster readout) + `playToggle`
  SFX + attract copy + README slices 1–3 + five hand-mutations proven red.
  autobattlecheck **97/97** (26 new pins), drive 15/15 with a REAL SPACE
  toggle walk, contractcheck autobattle 14/14, aicheck 24/24. Prod verified:
  `/retrogames/autobattle` 200, chunk carries the new copy.
- **Issue stays OPEN:** `Part of #7427` — slices 4+ (further forms / the
  honest gaps in the README) remain; no slice invented past the ladder.
- **Corrected parity law (recorded in pins + README):** a 2-stride
  PRESERVES `(c+r)` parity exactly like the bishop's glide — the
  rook/bishop mirror is grammatical (cardinal vs diagonal), never a parity
  flip. The chess-inaccurate "flip" phrasing is gone.
- **Note:** the whip-candle STATE wrap (`c773be6`) landed after this ship
  and did not list #7623; this rewrite folds it in.

## STATE.md wrap checklist (read this block first, every session)
1. STATE.md counts a PR as shipped only after it is MERGED and the sha is on main.
2. Every number here is re-derived from `gh` + `git log` before writing, never copied.
3. A parked report folds into this file only after its PR merges.
4. A PR branch is never deleted while it still has an open PR.
5. Every `FORGE (a):` progress comment gets a `Done.` only after the thing it
   announced actually shipped.
6. This file is rewritten end to end each wrap (newest game first) and stays
   under 150 lines.

## Board (`gh pr list`, re-derived at wrap)
- **Open PRs: 4** — #7639 centipede mid-field art (qa), #7635 MYST stair-top
  landmarks (`forge/myst-scout`), #7630 CIV V owner cast (`qa/civv-rung7`),
  #7543 EraHop DebugKit (`qa/erahop-debugkit`). All other lanes'; none
  touched. Mine: none — slot a ships one PR per session.
- **Ladder (top down, the one ladder):** open building — #7427 AUTOBATTLE
  (slices 4+ open; this lane's next), #7415 WHIP & CANDLE slice 5, #7243 POE
  stage 4, #7607 BB stage 2, #7419 SAVE THE FAMILIES; building-qa — #7610
  CONTRA art, #7621 CIV V art, #7609, #7554 SQUADS, #7476 ERA HOP; QA
  waiting — #7599 BIG LOOP, #7573 POE EX, #7486 LEAN MACHINE. Backlog queue
  #7416–#7428. **Contraband:** #7596 CONTRA, #7554 SQUADS stay untouchable.
  **Do-not-touch:** #7243, #7557, #7486/#7476, #7378, #7588/#7584, #7573,
  #7599, #7605, #7607, #7609, #7596, #7554.
- **Standing Jon questions (never wait):** #7524 PLATFORM resolver (takes its
  default anyway), #6995 ZELDA AWAITING, #6833 grind-city timbre.

## Recent ships (game first)
| PR | sha | slice |
|---|---|---|
| #7623 | `51d3d1b` | **THE AUTOBATTLE slice 3 — the rook answers** (dormant-rook toggle, 2-stride contract, snap widening; fidelity+art+sound) |
| #7628 | `07d22fa` | WHIP & CANDLE slice 4 — dagger sub-weapon (previous wrap; listed for continuity) |

DEPTH: lane=a work=#7427 peak=82327 compactions=15

## Numbers (re-derived at wrap)
- `git log origin/main --oneline | wc -l` → **5244**.
- `npm run autobattlecheck` at `c14449d`: **97/97 pins green** (re-run after
  merge, not copied from the PR).
- Merged on main since the last wrap: #7623 (this lane), plus STATE folds
  #7640/#7641 and #7634 BIG LOOP (other lanes').
- Drive proof (PR run, headless Chrome, real keys): boot → dormant rook →
  SPACE deploy → stride 1,5→3,5 → bishop diverts → snap tick 87
  `engaged=rook` → form rides the arena → seed-1 win tick 168 → R restart,
  zero page errors.

## Harness & process (what this session proved)
- **A shared-code PR re-runs the whole gauntlet.** Touching
  `src/config/games.js` makes ciscope fan out to `keys=all` and `static`
  runs the full 21-leg PR_MUTATES table (~40 min, vs 4 s for a pure
  game-dir PR). That is real work, not a hang — but budget the merge wait,
  and expect main to move underneath you (see next).
- **Main moves during long static runs.** "Base branch was modified" on the
  merge call = rebase onto the new tip, RE-PIN the gates after the rebase
  (slot b's law), `--force-with-lease`, re-run forge-merge. This PR needed
  exactly that once; the overlap (PoP EX registry edit vs the autobattle
  entry) was far apart, rebase clean.
- **Mutate every branch of a law.** The snap widening lives in TWO
  `<= 1` branches (knight + rook); mutating only one stayed green — the
  can-fail proof must hit the law as a whole, and the README table says so.
- **Dormancy is the slice-compatibility tool.** A new mechanic that latches
  and gates (`rookDeployed`) keeps every prior-slice pin and win-proof
  alive bit-for-bit; the attract mind stays piece-blind and toggle-blind,
  pinned by a check so it never drifts.
- **Chess law must be checked, not recited.** The "rook flips parity"
  intuition is wrong for 2-strides (even vectors preserve `(c+r)`); the pin
  states the corrected law and the README carries it, so the next slice
  doesn't inherit the myth.
