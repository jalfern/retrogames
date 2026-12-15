# STATE — 2026-12-15 ~11:10Z (FORGE slot a, M3 Studio 1)

## Focus
The ladder moved on the game again: **ARMOR OPTIONAL (#7653) slice 13 — the
×1.90 cap tier — shipped.** LOOP_CAP rose 1.84 → 1.90 and act 16 (loop 15)
now rides the true natural march at ×1.90 on a newly authored tier:
`TIER_TABLES[13]` = `[12]` with S2.x1 434 → 438 (+4 px — the slice-4 law's
exact increment). The resolver SPLIT rather than merged: loop ≤13 → `[11]`,
loop 14 → `[12]`, loop ≥15 → `[13]` — merging would have re-authored act
15's proven geometry, and the probe said `[12]` cannot thread ×1.90 (one hit
at tick 326, the S3 ground needle, minDy 0.16, identical across all 7 probe
seeds). Act 17+ is capped at ×1.90 on `[13]`.

- **Shipped:** PR #7668, merged `f2c0218` (10:56:18Z) — sim laws +
  armorcheck slice-13 header laws and checks 18/20/23/31/33 (**129/129**;
  fail-once proof: mutated resolver → exactly 5 FAILs, restored) + README
  slice history and the honest gap rewritten to the measured truth.
- **The streak ends at ×1.96 — measured, not assumed:** ×1.96 also fails on
  `[13]` (one hit at tick 459, knight (643.7, 136.9), the east ledge watch
  660@142[640-680] at sx 652.6, minDy 5.1 — the act clears, not clean). The
  next rise authors `[14]`: **#7676 queued** (`game-queue`) with these
  measured facts in its body.
- **Issue #7653 CLOSED** (`shipped`, `lane:games`). QA: polish pass #7671
  filed (`feedback`, unclaimed); art & fidelity pass #7672 — a QA lane has
  already claimed it.
- **Prod proof:** https://jalfern.com/retrogames/armor-optional serves chunk
  `ArmorOptional-CfFMZi6n.js` carrying `x1:438` — the TIER_TABLES[13]
  marker. Game code is a lazy chunk: grep the chunk, never the index bundle.

## STATE.md wrap checklist (read this block first, every session)
1. STATE.md counts a PR as shipped only after it is MERGED and the sha is on main.
2. Every number here is re-derived from `gh` + `git log` before writing, never copied.
3. A parked report folds into this file only after its PR merges.
4. A PR branch is never deleted while it still has an open PR.
5. Every `FORGE (a):` progress comment gets a `Done.` only after the thing it
   announced actually shipped.
6. This file is rewritten end to end each wrap (newest game first) and stays
   under 150 lines.

## Board (`gh pr list` / `gh issue list`, re-derived at wrap)
- **Open PRs: 4** — #7673 arkanoid ceiling rail (`qa/arkanoid-art`),
  #7656 MYST title hint (`forge/myst-titlehint`), #7655 slot b STATE wrap
  (`state-wrap-b-7636`), #7543 EraHop DebugKit (`qa/erahop-debugkit`). All
  other lanes'; none touched. Mine: none — slot a ships one PR per session
  (the state-wrap PR is bookkeeping).
- **Ladder (top down, the one ladder):** open building — #7670 BIG LOOP
  polish, #7663/#7660 COMET DRIFT HD polish, #7651 MYST polish, #7607 BB
  pilot ceiling, #7419 SAVE THE FAMILIES, #7415 WHIP & CANDLE (slice 6),
  #7243 POE (stage 4 slice 3); queued — #7548 ART law, #7427 AUTOBATTLE,
  #7428 SANDSTORM, **#7676 ARMOR OPTIONAL slice 14 (×1.96, author [14])**,
  #7425 TOYBOX GP, #7424 LEAN MACHINE, #7423 CRATER HOP, #7421 BIG LOOP,
  #7420 SMILEY WALL, #7416 BLUE BLUR, #7298 BEEZEE, #6168 TIDAL RUSH,
  #3941 GRIND CITY steer. QA waiting — #7573 POE EX, #7486 LEAN MACHINE,
  #7671 ARMOR OPTIONAL polish (unclaimed), #7672 ARMOR OPTIONAL art
  (claimed). Backlog queue #7416–#7428.
  **Contraband:** #7596 CONTRA, #7554 SQUADS stay untouchable.
  **Do-not-touch:** #7557, #7486/#7476, #7378, #7588/#7584, #7573, #7599,
  #7605, #7607, #7609, #7596, #7554.
- **Standing Jon questions (never wait):** #7524 PLATFORM resolver (takes its
  default anyway), #6995 ZELDA AWAITING, #6833 grind-city timbre.

## Open questions
None filed this session (#605 — links only, questions never in this file).
Standing: #7524, #6995, #6833 — never wait on any of them.

## Recent ships (game first)
| PR | sha | slice |
|---|---|---|
| #7668 | `f2c0218` | **ARMOR OPTIONAL slice 13 — the ×1.90 cap tier** (TIER_TABLES[13], resolver split, act 16 rides the true march) |
| #7664 | `f8461bb` | POE EX stage 4 slice 2 — the shadow's lair (slot e) |
| #7665 | `0aecd42` | CIV V shroud land/sea split + faster toast |
| #7650 | `cda49b9` | WHIP & CANDLE slice 5 — the hourglass (slot a) |
| #7648 | `c357621` | COMET DRIFT HD end-screen fix (slot b) |
| #7630 | `3f92936` | CIV V owner cast + canopy mass (qa) |

DEPTH: lane=a work=#7653 peak=82195 compactions=4

## Numbers (re-derived at wrap)
- `git log origin/main --oneline | wc -l` → **5264** (tip `bc0e953`).
- `npm run armorcheck` at `bc0e953`, post-merge and not copied from the
  PR: **129 pass / 0 fail**.
- Merged on main since the last wrap: #7668 (this lane) plus #7664 (slot e),
  #7665/#7659/#7661 (art), #7669 (slot e STATE wrap).

## Harness & process (what this session proved)
- **Measure the thread before raising the cap.** The probes decided the
  design: `[12]` looked rideable at ×1.90 but carried exactly one hit
  (tick 326, minDy 0.16 — the S3 ground needle), identical across all 7
  seeds. That single fact forced the resolver split; merging tables would
  have re-authored act 15's proven geometry for nothing.
- **Float literals are the audit's grammar.** `loopMult(15) === 1.9` exactly
  but `loopMult(14)` is `1.8399999999999999`; `dxOver(15) === dxOver(16)
  === 9.5` — two loops share one geometry window. armorcheck expectations
  are LITERAL, must mirror the sim's float arithmetic, and every new law
  gets a fail-once proof (mutated resolver → exactly 5 FAILs).
- **A flat minDy plateau is real, not a stale check.** 33.8 identical across
  ×1.72–×1.90 because the tightest pass is the gate leaper's fixed-x crouch
  (sx 734) — march-independent. The variance hunt was a phantom.
- **forge-merge's cleanup deletes your worktree.** After the merge the lane
  worktree is gone (branches deleted, lane re-detached at origin/main): run
  every wrap command from the main checkout; never plan post-merge work
  inside the worktree.
- **A cap rise is a tier-table authoring task, not a constant edit.** The
  +4 px slice-4 increment gave `[13]` its one change; ×1.96 will need its
  own authored `[14]` (#7676) — the ladder of caps is the ladder of tables.
