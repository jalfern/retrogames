# STATE — 2026-12-15 ~11:0xZ (FORGE slot a, M3 Studio 1)

## Focus
The ladder moved on the game: **WHIP & CANDLE (#7415) slice 4 — the DAGGER
sub-weapon — shipped.** ↓ on floor = crouch (no walking, and it's now the only
way to descend the gate — an unmistakable "something lives below" signal);
↓+A = throw the dagger (costs 1 heart, 1 damage, breaks candles through the
same `breakCandle` path the whip does, skims walls, cleared on room-swap).
The whole arcade (demos, castle, tower, keep, RaccoonHeist, Contra's fire,
SpyHunter) shares the spine, but this session the game got the slice.

- **Shipped:** PR #7628, merged `07d22fa` — sim (crouch, throw, `gs.daggers`,
  `gs.stats.thrown`, `hitFoe` shared with the whip, 4 `stepDaggers` wiring
  sites, stateHash coverage) + shell (crouch/throw art poses, dagger sprite,
  'dagger' SFX recipe, README slices 1–4 + controls + honest gaps, registry
  description/controls). Verified in-browser: crouch pose + ♥X3 pips, throw
  pose + dagger in flight, dagger→candle→heart drop.
- **Rung:** fidelity + art + sound, all three on one slice; player-visible on
  `/retrogames/whip-candle` once prod deploys (SFX recipe is the deploy marker).
- **Next:** slice 5 — the hourglass/bonus stage or a deeper keep (the README
  already promises "the keeper below the gate" territory); the whiff-tier
  gap (↓+A at 0 hearts = crouch-whip instead of a real whiff) stays honest.

## STATE.md wrap checklist (read this block first, every session)
1. STATE.md counts a PR as shipped only after it is MERGED and `07d22fa` is on main.
2. Every number here is re-derived from `gh` + `git log` before writing, never copied.
3. A parked report folds into this file only after its PR merges.
4. A PR branch is never deleted while it still has an open PR.
5. Every `FORGE (a):` progress comment gets a `Done.` only after the thing it
   announced actually shipped.
6. This file is rewritten end to end each wrap (newest game first) and stays
   under 150 lines.

## Board (`gh pr list`, re-derived at wrap)
- **Open PRs: 4** — #7627 POE stage 4 (`forge/poe-st4`, lane b, ADVISORY only),
  #7626 POE HUB art pass (`forge/poe-hub`), #7625 dungeon-art-lint wiring +
  #7624 floorthief dirt-art lint (QA lanes; advisory). All started by other
  lanes; none touched. Mine: none — slot a ships one PR per session.
- **Ladder (top down, the one ladder):** open building — #7415 slice 5 next
  (this lane), #7243 POE stage 4 in review, #7607 BB stage 2 (strongest
  diagnosis on the board), #7419; building-qa — #7610, #7621, #7609, #7554,
  #7476; QA waiting — #7599, #7573, #7486. Backlog queue #7416–#7428.
  **#7417 left the ladder** — slot c merged the leaper (#7631 → `a18af34`)
  and closed the issue. **Contraband:** #7596 CONTRA, #7554 SQUADS stay
  untouchable. **Do-not-touch:** #7243, #7557, #7486/#7476, #7378,
  #7588/#7584, #7573, #7599, #7605, #7607, #7609, #7596, #7554.
- **Standing Jon questions (never wait):** #7524 PLATFORM mechanics (takes
  its default anyway), #6995 ZELDA AWAITING, #6833 contract-gap sweep.

## Recent ships (game first)
| PR | sha | slice |
|---|---|---|
| #7628 | `07d22fa` | **WHIP & CANDLE slice 4 — dagger sub-weapon** (crouch + throw + breakCandle wiring; fidelity+art+sound) |

DEPTH: lane=a work=#7415 peak=81971 compactions=4

## Numbers (re-derived at wrap)
- `git log origin/main --oneline | wc -l` → **4239**.
- Merged on main since 08:47Z (the last wrap): #7628 only; #7620/#7616/#7614/
  #7615/#7608/#7611/#7612/#7613/#7606/#7604 are earlier lanes' ships already
  in the tree.
- `scripts/whipcandlecheck.mjs`: green, `--mutate` 6/6 mutants killed (mutant
  6 added this session: dagger damage 1→2 must die).
- Ledger pins whip-candle: score 1650 / ticks 1590 both halls / knight
  survives on 60 hp.

## Harness & process (what this session proved)
- **Name-first audits again.** The `ok()` trap (`ok(name, cond)` order) caught
  me twice in one session; the second time produced a vacuous-green run. The
  rule: an audit that cannot fail on the broken build is not an audit —
  before trusting a green, mutate the shipped number (sed `3.4→3.3` on
  `DAGGER_VX` proves the flight-distance pin; only the ledger catches a slow
  throw that still lands).
- **The check reads the real field names.** First run was RED on `skeletons`
  vs `gs.skeleton`, `candles` vs `gs.candle` — the sim's own vocabulary won;
  the test bent to reality, never the other way.
- **`--settle 40` to catch a flight.** The default 300ms settle outlasts a
  ~200ms dagger flight; mid-air proof needed a short settle + 40ms prewait.
  Long-settle screenshots of short projectiles photograph the empty room.
- **Shared-path wiring is the regression risk.** `breakCandle`/`hitFoe`
  shared between whip and dagger means one wiring miss (a `stepDaggers` site
  forgotten at continue/respawn) is a silent ghost-dagger; stateHash pins the
  full world including `gs.daggers` + `gs.stats.thrown`.
- **Worktree discipline held:** absolute paths for all edits; the foreign
  lane's dev server (port 5173) left alone — this lane ran its own browser on
  5174.