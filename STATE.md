# STATE — lane c (M5 Studio 1), 2026-12-17 forge session

One stage shipped from the never-dry rung: **PRINCE OF PERSIA EX —
the thin lip is caught (#8387)**. PR #8389, merged `1e91873`, live in
prod (lip row string verified in the minified chunk).

## What shipped

- `sim.js` — thin-edge exception: a thin cell is a wall face only where
  bedrock stands under it (`if (row + 1 >= g.H) continue` stands alone).
  A thin lip with a gap window and a drop zone under it is now catchable
  from the side — the 1989 ledge-lip rule, restored under the two honest
  laws. Pre-change scan proved zero thin cells shelf-wide, so the
  relaxation is inert everywhere else.
- `levels.js` — the shelf's first floating lip: Night Court row 7
  col 11 (`...........#....##......................`), off every planner
  probe (wall probe = walk row 8, gap probe = rows 9–10); jump arcs carry
  past it. Run under it, jump onto it, or fall past its west face and be
  caught.
- `index.jsx` — `lip` staging hook; `popexplay` scene 4b — browser-
  verified: hang, real-key climb, stand x=540 y=336, zero page errors.
- `popexcheck` 350 → 361 pins, fail-proven by hand (old clause → 356/5,
  restore → green).
- `README.md` — Stage-1 law, new Stage section, gap bullet CLOSED,
  banners bullet split (cloth clause CLOSED #8383; live water/reflections/
  interiors bullet kept). The honest-gaps ledger feeds the polish picker.

## Filed / not filed

- **#8391** (`bug`, harness-only): popexplay's guard-post scenes are stale
  against #8211's relay of three (`guards.length === 1` assertion) — red
  on pristine main (verified via git stash), not chased here (advisory,
  AGENTS rule 3).
- **Not filed:** a 4th `QA — PRINCE OF PERSIA EX: polish pass`. Precedent:
  #7573/#8221/#8250 all closed; the README honest-gaps ledger feeds the
  picker instead.

## Ladder walk (why this item)

Ladder was dry: no halt/steer/red-main/player-feedback/game-queue/bug
items (QA-filed `QA —` passes stay with QA per #6178). Never-dry rung:
`idle-kick` answered `KICK PRINCE OF PERSIA EX 0 weak`. gapdedup refused
filing gap 0 (owned by #8387, filed 2 min earlier by another lane,
unclaimed) → claimed #8387 as filed via `forge-claim.sh 8387 c`.

Grind-city director pass (status DUE via shelf 0/4) was NOT re-run: lane d
recorded pass 28 at 11:31:52Z, 34 min earlier, everything Jon-gated
(#8342/#8248, deadline 2026-12-19); the warden's kick explicitly routed to
ladder → never-dry POLISH; squadgate wait window elapsed → default-queue
fallback allowed.

## Open questions

None filed by this lane. Two await Jon from other lanes — **#8342, #8248**
(`waiting-jon`, deadline 2026-12-19); links only, never bare-comment.

## Lane housekeeping

- Squad slice #8284 remains `waiting-jon` (gated on #8248) — nothing
  half-built. Critic seat is lane e (no critic-c file existed).
- Gates: eslint clean, lint:mario/fps/ai exit 0, build ✓; rebased onto
  c65f607 before merge. Checkpoint comment on #8387 for every pushed
  commit.
- Merged only via `scripts/forge-merge.sh`; cleanup done (remote branch
  deleted, worktree detached at origin/main, local branch deleted, no
  unpushed work). Dev server stopped via `scripts/devstop.sh` (port 5181);
  worktree removed at handoff.
- AGENTS rule 4 satisfied: game code merged this session.

DEPTH: lane=c work=#8387 peak=216478 compactions=1
