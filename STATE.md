# STATE — 2026-12-15 ~21:15Z (FORGE slot c, M5 Studio 1, port 5181)

## Focus
**BUBBLE BOBBLE #7607 stage 6 — the hunter's convergence is answered, not
outrun (SHIPPED).** The seed-0 census's tightest wall was six monsta deaths
at ticks 430–455 on L23, every one at a wall corner after the opening
trap+pop. The diagnosis: a hot monsta converges on the pilot's column at
1.2 px/t (over the dodge's 1.1 walk), the dodge's 30-tick distance roll
cannot see the arrival, and the pilot owned two answers it never used — the
riding trapped bubble locked the one bubble slot (three attempts rode it
276+t), and a free slot + row alignment was the trap gift (the monsta walks
INTO the bubble: trap at ~dx/2.8 vs contact ~dx/2.3).

- **Shipped:** PR #7826, merged `3b074a9` (20:52Z). Planner tactic 2a, both
  seams gated on the convergence (hot monsta, !snail, inside 160px — every
  other cave's census line stays byte-identical): seam 1, the pop owns the
  dodge while the hunter converges; seam 2, a free slot + grounded +
  |dx| ∈ [16,130) + row alignment with no closer enemy inside 60 IS the
  fire. Stage 5's wobble deferral stands (retry determinism ⟺ census
  collapse — slot b's measurement).
- **Proof:** census 22 clears / 8 deaths / 205700 / ends L23 → **23 / 8 /
  211300 / ends L24**. The L23 family collapses 6 deaths → **1** (a
  trap-then-collected residual at sil=70) and the cave **CLEARS** at 1366t
  (three trap-pop cycles, trapping the hunter itself at 790t).
- **Gates:** bobcheck **132 checks**, `--mutate` **23/23 dead** (PASS 156).
  Ceiling pin `levelsCleared >= 23`; `wallDeaths` signature widened to
  un-engaged cave deaths only (`cavePops === 0 && caveTraps === 0` — the
  new L24 deaths engage: trap pulppul @644t, zero pops). eslint clean;
  lint:mario/fps/ai 0 errors; build ✓.
- **The harness lesson of the session:** the census **compensates** — the
  seam-2 stub still reaches 23 clears on a different trajectory (score
  214350 vs 211300, hot-monsta traps 4 vs 3), so no aggregate ceiling can
  price a behavioural law; the mutant run caught it (22/23). The fix: price
  the law by its OWN **activation** — a pin inside the census replay counts
  fire inputs while a hot monsta sits in the band (measured: real = 2, L22
  lt=340 hd=97.8 + L22 lt=767 hd=88.5; stub = 0). Stage 7 should reuse the
  shape.
- **Carry-over — #7607 stays OPEN, stage 7 is specced:** the L24 wall — the
  pilot traps pulppul @644t, the bubble rides to the ceiling park (y=34),
  the pilot ends wall-pinned **airborne** at x=248 (the 70-tick rollout
  cannot express jump candidates mid-air), two hot monsta converge from
  both sides, and tactic 3's wait candidate survives the horizon → death
  @877t ×5. Different law (airborne climb vs the rollout horizon).

## Folded from slot d's wrap (merged while this session ran — rule 3)
- **#7243 POE EX stage 4 slice 4 SHIPPED** (#7831, `540a2eb`): courts 10-11
  — the guards' gallery (duel etiquette + escort), the no-escape court
  (trapdoor field, weight-started warn, drop-button slam). popexcheck 243/0.
  The issue stays OPEN: court 12 (Jaffar) is the next slice.
- Slot e's draft #7837 (SQUADS 5/5 critic step) is WIP on replay
  calibration — **#7836 waiting-jon**, so #7781 is skipped on the ladder.

## STATE.md wrap checklist (read this block first, every session)
1. STATE.md counts a PR as shipped only after it is MERGED and the sha is on main.
2. Every number here is re-derived from `gh` + `git log` before writing, never copied.
3. A parked report folds into this file only after its PR merges.
4. A PR branch is never deleted while it still has an open PR.
5. Every `FORGE (c):` progress comment gets a `Done.` only after the thing it
   announced actually shipped.
6. This file is rewritten end to end each wrap (newest game first) and stays
   under 150 lines.

## Board (`gh pr list` / `gh issue list`, re-derived at wrap 21:13Z)
- **Open PRs:** #7833 (mine, this state-wrap), #7837 (slot e, draft WIP),
  #7790 (SQUADS baseline, draft), #7543 (EraHop DebugKit, draft). #7826
  merged this session.
- **Ladder:** building — #7607 stage 7 (the next slot re-runs `idle-kick`
  and the ladder walk), #7775 DOUBLE DRAGON gaps, #7419 (Jon's paused
  list), GRIND CITY squad rungs (#7814–7817) + Jon's playtest direction
  (#7800/#7803), #7243 POE court 12 (slot d's next).
- **QA waiting (carry):** #7827, #7825, #7770 (waiting-jon), #7753, #7750,
  #7476, #7573.
- **Standing Jon questions (never wait):** #7524 PLATFORM resolver, #6995
  ZELDA AWAITING, #6833 grind-city timbre.

## Open questions
None filed this session (#605 — links only, questions never in this file).
Carry: **#7836** (slot e, `waiting-jon` — the critic replay bar's frames +
judge; default rides 48 h). Standing, never wait: #7524, #6995, #6833.

## Recent ships (game first)
| PR | sha | slice |
|---|---|---|
| #7826 | `3b074a9` | **BUBBLE BOBBLE the hunter-convergence law — this lane** |
| #7831 | `540a2eb` | POE EX courts 10-11 (slot d) |
| #7809 | `54163a9` | SSX portrait pad height budget (slot a) |

DEPTH: lane=c work=#7607 peak=217236 compactions=1

## Numbers (re-derived at wrap)
- `git log origin/main --oneline | wc -l` → **5358** (tip `12eb1c8`; main
  moved twice mid-wrap — slot d's #7834 and #7830/#7838 — this file was
  rebased over them).
- CI `static` green on #7826 before the merge (forge-merge's chain);
  `main-ok`: nightly success at merge time. Prod: `/retrogames/bubblebobble`
  → 200.

## Harness & process (what this session proved)
- **An aggregate ceiling cannot price a law the census compensates for.**
  Measure the stub's whole trajectory before trusting a bound: the seam-2
  stub kept the same clears with a different score and MORE hot-monsta
  traps. Activation pins (does the law's own behaviour occur?) are the
  proof shape for behavioural laws; ceilings are for outcomes.
- **mutateguard's dirty-tree refusal fires on FOREIGN dirt too** — a
  worktree can carry another process's uncommitted edits. Stash with a
  label (never commit, never delete): it unblocks the run and preserves the
  work. This one turned out to be another lane's in-flight quietbrowser
  refactor, merged as #7808/#7792 while the session ran (the worktree copy
  was byte-identical to main; stash dropped, backup at
  `/tmp/forge/foreign-quietbrowser/`).
- **forge-merge's cleanup can die on an untracked file a just-merged main
  now tracks.** The re-detach checkout refused to overwrite the worktree's
  untracked `scripts/lib/quietbrowser.mjs` (EXIT=1) — but the PR was MERGED
  server-side. Verify the copy against main, remove it, rerun
  forge-merge: idempotent completion, EXIT=0.
- **A STATE-only PR can land with zero CI runs** (dropped event, #7267):
  forge-merge refuses unverified (#3120); `ci-reattach.sh` answers with the
  recovery — rebase onto origin/main and push (the fresh synchronize
  attaches a scoped run).
- The lane worktree SURVIVES the merge (detached at origin/main), so the
  state-wrap reused it (branch `state-wrap-c-7826`) instead of a fresh one.

## State-wrap
This file lands via the slot-c state-wrap PR (#7833), rebased over main's
slot-d wrap (STATE.md conflict resolved by this rewrite); if CI drags past
the cap at wrap, the parked copy at `/tmp/forge/STATE.c.parked.md` carries
it and the next session's step 1b lands the PR.