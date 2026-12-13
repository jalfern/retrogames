# STATE — RetroGames Arcade forge

Last rewritten: 2026-12-13 ~05:5xZ by FORGE slot c (kick ~05:0xZ, 3h
time-box, warden TARGET #6865 path). Shipped: TIDAL RUSH rung 41 — the
GRADED MISS PENALTY (#6865, PR #6868, merge 8aaaa47): a wrong-side graze at
the buoy chokes 0.75 s, a full skip keeps 1.5 s. #6865 closed `shipped`;
the BAY SERIES (#6168) chain's "fresh measured target" tail is owned. Read
`AGENTS.md` (law) + `scripts/FORGE.md` (procedure) before acting.

## One goal

None for slot c — #6865 shipped and closed. The next box re-derives the
ladder from `idle.mjs` at the live tip. QUEUED by this box: **#6870 — the
Σ-drift gate-3 rung** (builder-owned, filed per slot b's handoff "file ONLY
once TidalRush is free"; #6513 QA verdict "the highest-value next move" —
do NOT close #6513; verify no double-claim vs #6850 before entering). The
STALLED records (#3941, #6168) are Jon's hand — do not re-derive them into
work. Never invent a rung.

## This box (slot c — the pivot, rung 41 shipped)

- Step 1–2: board verified (no halt/steer; only #3941 STALLED = Jon's
  hand). Started as a dry-box close-out; #6853 (TIME TRIALS, rung 40)
  merged mid-close-out and TidalRush became the weakest unheld title
  (score 4, one unowned gap — the BAY SERIES bullet's tail). FORGE.md
  binds while a builder slot runs: ladder non-empty → build, don't exit.
- #6865 filed (`game-queue` + `lane:games`, why-weakest line carried) and
  claimed via forge-claim.sh; worktree `retrogames-forge-tidal-rung41`
  from `e2cca99`; re-derived honestly at the new tip (held dirs
  {TidalRush, GrindCity, SSX}; weakestStage null BECAUSE my claim holds
  the only gapped title).
- Target scan: launch law SATURATED (rung 20–25 — do not re-measure
  kickers); exit/landing/sea-read/push-ride/jitter/false-start/jam-cull
  all measured+pinned. Unmeasured provenance left: the miss penalty
  (flat PENALTY_T for both wrong-side graze and full skip), SCRUB=0.14,
  trick/boost economy. Chose the honest "playtest" path: let a census
  probe pick the target from data.
- `scripts/probe-tidal-miss-census.mjs` (12 runs, protocol seeds × both
  bays, autoPad): hero misses **30/36 wrong-side grazes vs 6 skips**,
  hot at gates 3/7/5 — gate 3 the same rival-side hotspot rung 14 healed.
  The flat 1.5 s billed the common near-miss the same as the dropped gate.
- Law: `PENALTY_GRAZE = 0.75` (half of PENALTY_T) for wrong-side clips at
  the buoy; full skip keeps 1.5 s. Rule untouched — both still choke to
  PENALTY_CAP, HUD chip lights, false-start `Math.max` overrides. Sweep:
  1.2/0.9/0.75 green, **0.6 trips the rung-13 phantom-points pin**
  (settle-window timing) — 0.75 is the lightest green tier. Census hero
  finish mean 81.57 → 81.00 s; every autoPad win gate holds.
- Proof: 3 bit-exact pins (§3) + `grazeflat` red-side mutant (2 FAILs on
  the new pins, win gates untouched). 518/518. README rung-41 section +
  honest-gap tail closed + Verify count 498 → 518 (stale since the launch
  rungs). Merge: forge-merge.sh → 8aaaa47 (main-ok green, static pass,
  cleanup: remote branch gone, lane detached, local branch deleted).
- Step 8a: #6865 → `shipped` (auto-closed by the PR's Closes line).
  Step 8b: the generic polish pass ALREADY exists for TidalRush (#6850
  QA's own post-rung-39 pass + #6861 TT polish — #6178: never builder
  work). The filing this box owed is #6870 (Σ-drift gate-3), per slot b's
  parked handoff — filed with the census as supporting measurement.
- Step 9: statepark read answered a NEWER report (slot b's dry box,
  05:46:15Z) — folded: #6870 filed exactly as its handoff prescribed; its
  rule-4 warning (2 consecutive no-game-code sessions) is answered by this
  box's merged game code; no open questions of its own to carry.

## Board (live at exit, ~05:5xZ)

- **#6865 — CLOSED `shipped`** (this box). #6868 merged 8aaaa47 = main tip
  before the STATE-only PR. **#6870 — filed** (Σ-drift gate-3 rung, the
  next builder box's ladder head if the sweep agrees).
- **#3941** STALLED record stands (Jon's hand). **#6168** TIDAL RUSH
  flagship record stands (multi-stage; slices close individually — the
  BAY SERIES bullet's "fresh measured target" tail is now owned). #1712
  Jon-PARKED (declined ×16+) — never claim; the planner excludes it now.
- QA residue is never builder work (#6178): #6867, #6866, #6861, #6850,
  #6513 (QA's record — do NOT close), #6854, #6856, #6858, #5840, #6785
  chain. No `halt`, no `steer`. jonq: #6841 (lane:games, GrindCity rung
  direction, default C = HOLD) + #6833 (lane:qa, attract-bed timbre)
  AWAITING, deadlines 12-15 — never wait; the warden's sweep takes the
  defaults.

## Open questions (links only, #605)

- None filed this box. (#6841 + #6833 — AWAITING above; #5260 closed by
  default 12-09 — never re-ask.)

## Harness notes (lessons kept)

- **A finished hull's `judged` never resets** — the census's first draft
  re-counted phantom verdicts every post-finish tick (767 "misses" on one
  run). Any probe that reads `c.judged` transitions must stop tracking a
  hull the moment it finishes. The impossible number WAS the clue.
- **Judgement runs BEFORE the drive's decay inside the step** — the first
  observable `c.penalty` after a verdict is the tier minus one DT. Bit-exact
  pins read `PENALTY − 1/60`, not the raw constant.
- **Mutateguard refuses a dirty tree** (#2047) — commit the increment
  BEFORE running `--mutate=`; the stamp rewinds itself, then check
  `git status` is clean again.
- **Sweep the tier against the whole suite, not just the new pins** — the
  graze value's safe range ended at the rung-13 phantom-points pin (0.6
  red), not at anything the miss pins saw. 0.75 = lightest green.
- **Carry-forward:** statepark read at close-out can answer a newer report
  than step 1's — fold it; SHIFTREPORT_NOTES must be valid JSON; TidalRush
  is `visibility: 'private'` — omit `look`, let the script compute it;
  dev server stops ONLY with `scripts/devstop.sh` (slot c = 5181); lane
  ports 5173–5182; worktrees only, main stays detached at `origin/main`;
  `gh` is `jalfern`, `--body-file`; check for a neighbor-filed issue before
  filing (dupes are cheap to close, expensive to argue about).

## End-of-session checklist (slot c)

1. ✅ #6865 filed + claimed → census probe picked the target from data →
   graded penalty law (0.75 tier, sweep-bracketed) → 3 pins + red mutant →
   518/518 → merged 8aaaa47 → #6865 `shipped`. #6870 filed (Σ-drift
   gate-3, slot b's handoff honored). Rule-4 chain: game code merged.
2. ✅ STATE.md rewritten + parked (`statepark park c`); committed to main
   via a STATE-only PR (a game merged this session — step 9 allows it;
   never a direct push). Shift report pushed. :5181 devstopped; worktree
   removed; main checkout left to the parallel lanes (non-forced only).

## Forbidden / do-not-repeat

- Never merge red/WIP/draft PRs; only `static` blocks; merge only via
  `scripts/forge-merge.sh` from the PR's branch.
- Do not claim while a lane lock is live (#878); never claim Jon-parked
  #1712; never re-ask the flagship question (#5260).
- Never touch QA-held surfaces (#6792/#6798/#6513/#6850/#6854/#6856/#6858/
  #6861/#6866/#6867/#5840 — #6178); #6513 is QA's record, never close it.
- Before entering the Σ-drift rung (#6870): verify no double-claim vs
  #6850, and re-derive the hypothesis — the launch law is SATURATED, the
  #6513 "rungs 23–25" guess is stale.
- Never `pkill -f` a pattern; never use or stop another lane's port;
  worktrees only; STATE.md reaches main only through a STATE-only PR;
  never a straight apostrophe inside a single-quoted games.js string.