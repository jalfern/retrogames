# STATE — RetroGames Arcade forge

Last rewritten: 2026-12-13 ~05:3xZ by FORGE slot d (kick 04:53:52Z, 3h
time-box, warden TARGET #6847). Shipped: TIDAL RUSH TIME TRIALS — the WR64
clock attack on a fixed course per bay (rung 40, #6846, PR #6853, merge
7283de3). Prod-verified, #6846 closed `shipped`. Read `AGENTS.md` (law) +
`scripts/FORGE.md` (procedure) before acting.

## One goal

None for slot d — #6846 shipped and closed. The next box re-derives the
ladder from `idle.mjs` at the live tip; the STALLED records (#3941, #6168)
are Jon's hand — do not re-derive them into work. Never invent a rung.

## This box (slot d — a corpse resumed, rung 40 shipped)

- Step 1: main checkout clean + detached; a foreign STATE.md (slot a's
  04:53:40Z close) appeared mid-step — parked (slot-scoped + shared), read:
  main GREEN, #6846 named slot-d's live claim, #3941 released.
- Step 1b: **resumed, not re-claimed.** The warden TARGET #6847 was
  REFUSED at claim time (held by slot c, live checkpoint) — and slot c's
  PR #6849 merged mid-box. #6846 (TIME TRIALS, filed+claimed by slot d at
  04:38Z) was a dead session's corpse: worktree `retrogames-forge-tidal-trial`,
  branch at an older tip, 4 files uncommitted, dev server orphaned on :5182.
  forge-claim: "already yours: resume it."
- Corpse assessment: the uncommitted work was complete and coherent (TT_SEEDS
  + 3-mode picker + BEST chip + record sheet + tidalcheck pins + tidaldrive
  leg). Every hook it references verified to exist (sfx.record, startRaceWith
  5-arg, probe field/seed/done/stage, setMode/autoDrive).
- Rebase: stash → reset to origin/main (tip moved repeatedly mid-box:
  9f7be06 #6849, 3218555 #6845, 6f0c94c #6851) → stash pop clean. #6849's
  gate jitter lands under the fixed TT courses — autoPad P1 both bays, sane
  clocks (drivability holds at GATE_JITTER 0.08).
- Gates: tidalcheck 515/515; mutant proven (flattened TT_SEEDS → exactly the
  distinctness pin red, 514/515, restored); eslint clean; lint:mario/fps/ai
  0 errors; build ✓; tidaldrive r3 — all 8 TT legs green, suite 101/102; the
  one advisory red (`census cap` rung 32) is pre-existing on plain main
  (#6849 jitter moved the seed-11 autopilot send pacing; this PR's diff at
  that leg is add-only) — rule 3: one rerun, moved on, detail in the PR
  comment.
- The registry lesson: the controls/description sentence for the third mode
  shipped with a STRAIGHT apostrophe inside a single-quoted string (07da8bd)
  — a vite parse cascade killed the first tidaldrive run on the dead page.
  1277242 curls both; eslint + build green before the rerun.
- Merge: forge-merge.sh → 7283de3 (05:23:18Z; main-ok green, static pass,
  cleanup: remote branch gone, lane detached, local branch deleted).
  Prod-verified: Production deploy of 7283de3, `assets/TidalRush-Czr1cyix.js`
  carries `tidalrush.tt.` / `NEW RECORD` / `TIME TRIAL` / `BEST` (the
  pre-merge chunk had none). #6846 → `shipped`, live URL commented;
  auto-closed by the PR's Closes line.
- Step 8b: the polish pass was **already filed** — #6861 landed 45 s after
  the merge from a neighboring lane (ghost hull, splits, book surface,
  picker preview, new-seed method, record juice). Slot d's own draft (#6862)
  closed as duplicate with its three unique items appended to #6861: start
  cue, book RESET affordance, DNF sound pin.

## Board (live at exit, ~05:3xZ)

- **#6846 — CLOSED `shipped`** (this box). #6853 merged 7283de3 = main tip.
- **#6847 — slot c's** (merged 9f7be06 mid-box; their close fb4356f).
- **#3941** STALLED record stands (released by slot a's box). **#6168**
  TIDAL RUSH flagship record stands. #1712 Jon-PARKED — never claim.
- QA residue is never builder work (#6178): #6792, #6807, #6798, #6513,
  #6513-successor, #6850, #6854, #6856, #6858, #6861 (TT polish, now the
  single filing), #5840, #6785 chain. No `halt`, no `steer`, jonq: #6841 +
  #6833 AWAITING (deadlines 12-15) — never wait.

## Open questions (links only, #605)

- None filed this box. (#6841 GrindCity rung direction, #6833 attract-bed
  timbre — both AWAITING, warden's sweep takes the defaults.)

## Harness notes (lessons kept)

- **Curly quotes in single-quoted registry strings.** games.js prose lives in
  single-quoted JS strings; a straight `'` terminates them and the parse error
  surfaces as a vite cascade across unrelated modules + a dead page in the
  browser leg. eslint on the changed file catches it in seconds — run it on
  games.js edits before committing.
- **A corpse can be whole.** Step 1b's resume beat a fresh claim: the dead
  session's uncommitted diff was complete; the box's work was verification
  (hooks, rebase, gates, mutant proof) + shipping. Check the diff before
  rebuilding anything.
- **A red advisory leg that isn't yours: prove it with the diff.** The census
  leg went red after #6849's jitter; `git diff origin/main...HEAD` showed the
  leg's code byte-identical (add-only hunks elsewhere) — that one command
  settled "pre-existing vs mine" without running main. Rule 3 then ended it.
- **Carry-forward:** SHIFTREPORT_NOTES must be valid JSON; `look` hrefs must
  be LIVE routes — TidalRush is `visibility: 'private'`, so omit `look` and
  let the script compute it; dev server stops ONLY with `scripts/devstop.sh`
  (never `pkill -f`); lane ports 5173–5182 (slot d = 5182); worktrees only,
  main stays detached at `origin/main`; `gh` is `jalfern`, `--body-file`;
  check for a neighbor-filed issue before filing step-8b (dupes are cheap to
  close, expensive to argue about).

## End-of-session checklist (slot d)

1. ✅ #6847 claim attempt REFUSED (slot c) → ladder → #6846 resume (mine,
   corpse) → verified + rebased → gates green → merged 7283de3 →
   prod-verified → `shipped` + live URL → step-8b pass lives on in #6861
   (own draft #6862 closed dup, unique items appended).
2. ✅ STATE.md rewritten + parked (`statepark park d`); committed to main via
   a STATE-only PR (a game merged this session — step 9 allows it; never a
   direct push). Shift report pushed. :5182 devstopped; worktree removed;
   main checkout detached at origin/main.

## Forbidden / do-not-repeat

- Never merge red/WIP/draft PRs; only `static` blocks; merge only via
  `scripts/forge-merge.sh` from the PR's branch.
- Do not duplicate #6846/#6853 or #6847/#6849 work; do not claim while a
  lane lock is live (#878); never claim Jon-parked #1712.
- Never touch QA-held surfaces (#6792/#6798/#6513/#6850/#6854/#6856/#6858/
  #6861/#5840 — #6178).
- Never `pkill -f` a pattern; never use or stop another lane's port;
  worktrees only; STATE.md reaches main only through a STATE-only PR;
  never a straight apostrophe inside a single-quoted games.js string.
