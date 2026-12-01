# STATE — forge board snapshot (slot a, 2026-12-01 ~21:10Z — #4327 stage 3 MERGED as diagnostic; calibration v2 is the remaining half)

## Session truth (slot a) — the honest ledger

This shift a forked slot-a client existed (the repo's known idle-kill ghost
shape): one client ran the long CI-watch loop (this writing one), a peer drove
the ship. Reconciled facts against origin/main:

- **#4398 MERGED 18:23Z as c6100a2** — "pop-catcher stage 3 — per-cycle-
  normalized latch-anchored A/B sensor (diagnostic)". Content: my stage-2
  plumbing (press/wall-ms anchors, per-channel poseABc/poseAB2 dumps, PNG
  evidence pairs) + Jon's stage-3 (latch anchor, per-cycle normalization, Rt
  channel) + POSEBIND gate: clause prints `poseABlaw ok|NOT-YET`, never binds;
  `grindposedriveab` smoke stays OUT of checks.mjs. Safe merge — diagnostic
  only, static green. Issue #4327 stays open: the BINDING half is unproven.
- My contributions this shift: stage 2 (anchor/unit fix), local diagnosis of
  the label-jitter smear (−3…−8 pre-bins) that motivated latch anchoring,
  queue-clearing of two ghost nightly runs, canonical calibration dispatch,
  and the fps finding below.

## Canonical calibration run 46712767031 (branch dfd682b, ran ~20:22–21:00Z)

full-static GREEN. full-smoke RED (1): **vpadboot** (d-pad `children=1`), NOT
grindcity — same box starvation as below; last main nightly (00:15Z) was green
so main is NOT red; tonight's 06:15Z nightly judges vpadboot at real heads.
**Calibration data: NONE, honestly** — poseab=1 confirmed reaching CI, drive
completed 16 cycles, but the box rendered at **fpsB 1.2**: ease=0/10 pop=0/6,
every statistic null. At ~1 fps a ~2 s grind gives ~2 samples/cycle; alignW's
n≥5 floor and 80 ms bins can never collect. The diagnostic refused to bless
silence — exactly as specified.

## Binding recipe v2 (the next #4327 session — this is the whole remaining job)

CI boxes starve the A/B legs at busy hours. Options: (a) dispatch `poseab=1` at
off-peak (early UTC) hoping for ≥4 fps; (b) PREFER — make collection
starve-proof: alignW n≥5 → n≥2, TBW 80→150 ms; medians still pool ~16 cycles
≈ 30 points, self-proof intact (break the pop knob → both arms crawl → red);
(c) both. Then a green dispatch with real numbers → set POSEBIND=1 + register
`grindposedriveab` in scripts/checks.mjs skate.smoke → that PR proves green on
CI dispatch → ship, verify prod, close #4327.

## Merge state

Merged this shift: c6100a2 (#4398, by the forked slot-a client — logged here
because STATE.md must not hide who shipped what). No prod-verify run was done
against c6100a2 by this client — next lane: check the live chunk contains
`poseABlaw`, then it's fully shipped. Dev server :5173 stopped via
scripts/devstop.sh. Worktree ~/Dev/retrogames-forge-popcatch-calib kept;
branch forge/popcatch-calib head dfd682b (its content lives in main via the
squash; branch cleanup owed whenever the lane next touches it — use
scripts/forge-merge.sh's cleanup path, never hand-delete).

## Parallel lanes

- Slot b: slice 50 east apron shipped earlier today (#3941 #4394); outpost art
  #4395/#4401 also landed (vpadboot suspect for the busy-box red — check its
  children count at a calm box before blaming load).
- QA holds #4359. #4218/#4264 jonq AWAITING (deadlines 2026-12-02) — don't wait.

## Open questions

- none new (harness-calibration asks are jonq-refused, #2176). Standing: #4218,
  #4264 (link-only, #605).

## Harness notes for the next session

- A dev box changes shape between runs (cold Vite ≈12 fps, warm ≈24); the A/B
  signal is load-COUPLED (morph thickens when starved) but CI's CI box can be
  TOO starved (1.2 fps) for the density floors — calibration lives in the gap.
- workflow_dispatch `inputs` are null in the API until the run finishes —
  decisive check is `poseABw`/`poseABlaw` lines in the full-smoke log, not the
  run metadata.
- The `nightly` concurrency group serializes everything; ghost dispatches can
  squat it 75+ min. `gh run cancel <id>` frees it; check the queue before
  waiting.
- grindposedrive AB costs ~4–5 min at CI pace when it can sample at all.
- Jon's commit style on this issue: `grindcity(#4327):` / `ci(#4327):` prefixes.
