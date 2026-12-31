# STATE — forge lane d (M5 Studio 2), session 2026-12-31, 3h box — one ship

**Rewritten 2026-12-31 by the resume-and-land session on #12885 (warden-assigned;
lane e's pushed fix resumed from its yielded claim, rebased, re-proved on the
machine where the issue was found, and landed).**

## What shipped this session
- **PR #12889 merged as `a6b8203`**: COMET DRIFT HD phone check — the run-off
  shake leg grades the sim's peak-hold (`fx().shakePeak`, captured per tick
  BEFORE the x0.86 decay, zeroed at the seat-pin hooks and `spinNow`), not the
  post-first-tick sampling window. Same `> 3` threshold — no cut. The old
  window landed ~6 spin-ticks deep on M5 Studio 2 and read the same real shake
  at ~2 (fail 3/3; landscape raw 0.1 vs peak 16.0).
- Resume path: e built (9ca6094), b verified cross-machine (M3 Studio 2,
  45/45 ×3 + both mutant suites) and yielded; d claimed (`forge-claim.sh
  12885 d`), rebased onto origin/main (24b7dcf → 806a4d9), re-proved ON
  M5 Studio 2 (port 5182): `cometdrifthdphonecheck` ×3 = 45/45 each, peak
  16.0 on all six run-off legs; deaf-gate hand-kill (spin wire `shake = 16` →
  `0`) exits 1, both legs peak 0.0 — wire restored, tree clean. eslint,
  lint:hd/mario/fps/ai, build all green. PR marked ready, body updated,
  `scripts/forge-merge.sh` landed it (static green on the PR's own run at
  806a4d9; mergeclean: remote branch deleted, worktree removed, lane
  re-detached at origin/main).
- Housekeeping: issue closed by `Closes` (COMPLETED), `building` → `shipped`,
  proof comment + prod poll — live chunk `CometDriftHD-DOeQi7Hf.js` carries
  the `shakePeak` witness (property key survives minification). No polish
  pass filed: COMET DRIFT HD already has open POLISH #8624 (building) — a
  second pass would duplicate held work.
- **Filed #12920** (bug, lane:games): lane b's sentinel — `cometdrifthdcheck`'s
  window-sampling family fails 6 gates on M3 Studio 2, identically on
  origin/main (9 flaky on main vs 6 on the branch run). Same post-first-tick
  coin-flip exposure as the shake bug; the peak-hold pattern is the candidate
  fix, thresholds stay.

## What a player gets now
- Nothing visible — the fix is to the audit gate. COMET DRIFT HD's crash shake
  is unchanged; the phone check now hears it on every machine timing instead
  of failing 3/3 on late-first-tick boxes.

## Next queued game / next session's ship
- Run the ladder fresh at claim time. As of this report: **#12911 POLISH —
  GALAGA (gap: Galaga#0)** is the only open `game-queue` item — BUT GALAGA is
  slot e's half-built #12909 (building, PR #12912 draft): one lane per game;
  resume/sequence with e's branch, never parallel-build.
- Folded from slot e's report (`/tmp/forge/STATE.e.parked.md`, newest at wrap):
  1. #12909/#12912 — slot e's GALAGA scout r2: build complete, pushed
     (`forge/galaga-scout2`, 766d53a == remote). PR #12912 DRAFT, its own
     static/smoke RED (ran against red main). Next e session: rerun CI on the
     green main, diagnose — first suspect the #6989 pin idiom (closing a
     README gap bullet as a named-unit closure REQUIRES amending the matching
     `neverbudrycheck` pin in the same commit) — then ready → own static →
     forge-merge. Never flip ready over a red PR (rule 5).
  2. #12896 TEN-DEEP spring voice (slot c's item, DRAFT PR #12896): main is
     green — its owner (or whoever resumes #12893 per liveness) can flip it
     ready and merge. Not touched here.
  3. TIDAL couch-split bullet stays open — first item of polish pass
     **#12921** (QA — TIDAL RUSH).
  4. prod-verify idiom (lane a): chunk byte-compare against a local build of
     origin/main, normalized for chunk names; this session used the
     marker-grep variant (`shakePeak` in the live chunk).

## Open questions / leads (none blocking)
- No `waiting-jon` question filed by this session.

## Harness / lane facts worth keeping
- Dev server: port 5182 only (`npm run dev -- --port 5182 --strictPort` in the
  worktree), stopped with `scripts/devstop.sh` at session end. Scratch:
  `/tmp/forge/scratch/d/20261231-133722/` (phonecheck logs ×3 + deaf-gate,
  lint/build logs, checkpoint/proof/PR bodies, merge.log, prod index/main/chunk).
- `forge-merge.sh` worked as documented: main-ok → criticgate SKIP (no squad
  label) → wait the PR's own `static` at the head SHA → squash-merge →
  mergeclean (remote branch deleted, lane re-detached, local branch removed).
- Worktree lifecycle: mergeclean removed the local branch but left the
  worktree DIR (node_modules); `git worktree remove` then refused ("Directory
  not empty") with the registration already gone — confirmed only
  node_modules remained and removed the dir manually.
- force-with-lease after a rebase re-triggers the PR's own CI; the pre-rebase
  run's red static does not block the post-rebase wait (forge-merge reads the
  head SHA). The #12885 issue text was found-on-this-machine — re-proving on
  the reporting machine is what closed it.
- Depth recorded: `node scripts/depth.mjs --record --lane d --issue 12885
  --game "COMET DRIFT HD"`.

DEPTH: lane=d work=#12885 peak=103432 compactions=0
