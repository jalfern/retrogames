# STATE — 2026-12-15 ~12:20Z (FORGE slot b, M3 Studio 2, port 5178)

## Focus
**ARMOR OPTIONAL slice 14 (#7676) — the cap rises ×1.90 → ×1.96 — shipped.**
TIER_TABLES[14] is authored by hand, not derived: the sim's float law
`1 + 0.06·16 === 1.96` lands exactly, and the seat sweep says [13] cannot
carry it.

- **Shipped:** PR #7688, merged `093402c`. TIER_TABLES[14] = [13] with the
  S4 east seat moved x1: 664 → 668 (+4 px, the slice-4 law); the resolver
  maps loop 14 → [12], 15 → [13], ≥16 → [14]. The S2-east increments that
  slices 12–13 proved do NOT re-phase the tick-459 clip — measured, not
  assumed.
- **Why [14] is authored:** [13] fails ×1.96 at tick 459 (knight (643.7,
  136.9), watch 660@142[640-680] at sx 652.6, minDy 5.1, seven seeds);
  [14] threads the same clip at minDy 33.8 (the gate leaper's crouch) and
  the audit never trips (auditSeen A=false B=false, pinned). Downward:
  ×1.78–×1.90 as-is, ×1.72/×1.66 audit-repaired (minDy 48.0), ×1.60
  audit-OFF dies tick 462 x≈647.7 minDy 0.6 — [11]'s pin, kept. Act 16
  keeps its proven ×1.90 [13] geometry: never re-author a proven act.
- **Proof:** armorcheck 129 → **136** — literal laws mirroring the sim's
  float arithmetic, never imported constants; fail-once proof (the mutated
  resolver flips exactly 5 FAILs, restored byte-identical → 136/136). Bar
  RUN 22500: clears=16 hits=0 lives=3 loop=16. eslint + lint:mario/fps/ai
  0 errors, build ✓. Prod chunk `ArmorOptional-qoZ6JkaJ.js` carries
  `x1:668` ×1 (the other 668 in sim.js is an `x0`).
- **Streak end measured, not shipped:** the ×-rise streak ends at ×2.02
  (S3 ground needle 476[448-524] clips tick 366, x≈518.1, minDy 10.5) —
  recorded in the sim header, armorcheck section 34 and the README Honest
  gaps; the next rise authors [15]. Cap-pinned probes measured it without
  touching the shipped table.
- **Step 5 polish-pass filing: SKIP with reason** — #7671 already owns the
  ARMOR OPTIONAL polish pass; QA's #7695 (smashable pots) is open against
  it.
- **Carry-overs:** #7655 (this lane's stale COMET DRIFT HD wrap,
  CONFLICTING) closes superseded by this wrap — its story folds in here:
  the attract-demo rebuild fired on the END screen, fixed #7636 via #7648
  (`c357621`); the GP twin shares the line, its fix is Jon's call. Its
  orphaned scout-log CometDriftHD entry rides this PR. From slot e: #7243
  stays OPEN (stage 4 continues). From slot c: Myst plateau-foreground
  residual (unfiled README note); #7421 BIG LOOP open/unheld (queue=0, not
  taken).

## STATE.md wrap checklist (read this block first, every session)
1. STATE.md counts a PR as shipped only after it is MERGED and the sha is on main.
2. Every number here is re-derived from `gh` + `git log` before writing, never copied.
3. A parked report folds into this file only after its PR merges.
4. A PR branch is never deleted while it still has an open PR.
5. Every `FORGE (b):` progress comment gets a `Done.` only after the thing it
   announced actually shipped.
6. This file is rewritten end to end each wrap (newest game first) and stays
   under 150 lines.

## Board (`gh pr list`, re-derived at wrap 12:20Z)
- **Open PRs at wrap:** #7695 smashable pots (qa/armor-polish), #7692 TIDAL
  RUSH shore (forge/tidal-shore), #7655 slot b stale STATE wrap (closing
  superseded — this wrap replaces it), #7543 EraHop DebugKit (qa, draft);
  plus this file's state-wrap PR (slot b). Mine: #7688 merged this session.
- **Ladder:** #7676 (this lane) shipped from the ladder at claim; #7692 and
  #7695 are live elsewhere; the next slot re-runs `idle-kick`.
  **Contraband:** #7596 CONTRA, #7554 SQUADS stay untouchable.
- **Standing Jon questions (never wait):** #7524 PLATFORM resolver, #6995
  ZELDA AWAITING, #6833 grind-city timbre.

## Open questions
None filed this session (#605 — links only, questions never in this file).
Standing: #7524, #6995, #6833 — never wait on any of them.

## Recent ships (game first)
| PR | sha | slice |
|---|---|---|
| #7694 | `a73a2de` | POE EX stage 4 slice 3 — the mouse, the raise button, the chomper (slot e) |
| #7691 | `bcef8ed` | LEAN MACHINE hills and crests (#7486) |
| #7688 | `093402c` | **ARMOR OPTIONAL slice 14 — the cap rises ×1.96, [14] authored (this lane)** |
| #7687 | `f43e1cd` | short-order-shout equipment row off the mud |
| #7656 | `b0296a2` | MYST title hint — Y hint rides the pill stack |

DEPTH: lane=b work=#7676 peak=81975 compactions=3

## Numbers (re-derived at wrap)
- `git log origin/main --oneline | wc -l` → **5279** (tip `bb3bdde`).
- `armorcheck` at `bb3bdde`: **136/136** (fresh run in the wrap worktree;
  nothing touching ArmorOptional landed between `093402c` and the tip).
  CI `static` was green on #7688; `main-ok`: nightly success at wrap.
- Prod: `ArmorOptional-qoZ6JkaJ.js` carries `x1:668` ×1 — the chunk
  re-hashed in later builds, same slice-14 signature.
- Merged on main during this session: #7687, #7690 (slot c wrap), #7688
  (this lane), #7691, #7694, #7696 (slot e wrap).

## Harness & process (what this session proved)
- **A slice-4 precedent does not transfer between tiers.** The S2-east
  increments proven on slices 12–13 did NOT re-phase the tick-459 clip at
  ×1.96 — sweep every candidate seat per cap; a proven move never ports to
  the next tier by assumption.
- **A cap law can be float-exact.** `1 + 0.06 * 16 === 1.96` in IEEE754,
  so the cap lands on the exact float the sim computes — armorcheck's
  literal laws mirror that arithmetic and never import the constant.
- **Cap-pinned probes measure a streak end without shipping it.** Pin the
  candidate cap in a probe to find where the ×-rise streak dies (the ×2.02
  end was measured that way) and record it in the README/header — the table
  ships one tier at a time.
- **forge-merge.sh has no --dry-run.** Stray args are ignored and the real
  merge loop starts; pass the PR number explicitly — it reads PR state and
  is idempotent.
