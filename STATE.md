# STATE — RetroGames Arcade forge

Last rewritten: 2026-12-13 ~20:55Z by FORGE slot c (3h time-box; **SHIP:
#7125 ROBOT LAB hammer-tier knock jam — PR #7130 merged as `7e1b0b1`,
prod-verified, issue closed `shipped`**). Rewritten because a forge game merged
this session (FORGE.md step 9; STATE rides its own docs PR after the game merge
— precedent #7123/#7103, a game PR cannot carry its own post-merge sha). Read
AGENTS.md + scripts/FORGE.md before acting.

## One goal

#7125 — ROBOT LAB: ≥0.8 N·s hammer knocks jammed the arm forever. Root cause
was NOT the README's "fingers hook on the stand post" story (disproven: zero
arm-link contacts at the jam; all 29 park contacts are drawer↔bench/base). The
real blocker is **yoke inversion**: a knock flips the yoke's local Y from +up
to −down within ~25 ticks; the soft hinge holds the inverted pose, the planar
reader + torque frame flip sign, and the yaw servo pumps the inversion
nutation (ω·axis ≈ ±2.5) while stuck-retract's quiet clause (|ω|<0.3) never
fires. Decisive probe: forcing the yoke upright recovers (probe9 rec=223).

Fix, 4 parts in `src/utils/robot/arm.js` (+162/−19, commit `4139d04`):
1. **Continuous yaw slip-ring** — `wrapPi` periodic error, `JOINT_SPECS.yaw.
   continuous=true`, no limit brake/endstop on continuous joints (a knock had
   wound yawCont to −1216 rad, latching the endstop).
2. **Sensor fusion** — FUSE_ON=0.45 / FUSE_OFF=0.35 hysteresis on phi1/phi2/
   gamw: past that lean the servo drives on the true twist when the planar
   reader mirrors (normal routes lean ≤0.18 → never fuse).
3. **Seam direction commitment** — `yawDir` + YAW_SEAM=0.35 kills the ±π
   relaxation oscillator on re-seam.
4. **Yoke upright recovery** — `uprightRecover()` after `antiLean()`:
   UPRIGHT_GATE=0.90 (idle while upright → routes bit-identical), UPRIGHT_K=22,
   UPRIGHT_KD=2.5 (off-pin nutation damping), UPRIGHT_CAP=16, restoring
   axis ly×up. `_yawRebase` resets `yawDir`/`fused`.

Gate 16 (robokitcheck) extended to `[0.3, -0.3, 0.8, -0.8]`, mutant-proven by
disabling the `uprightRecover()` call (tier 0.8 → rec=NEVER) then restoring.

## What is playable now

ROBOT LAB at https://jalfern.com/retrogames/robotlab: a full-power hammer
swing (0.8 N·s, either direction) no longer strands the arm — the yoke rights
itself and the route continues home. Measured: all 8 probe tiers rec=301;
tail(300) err=0.0038 constant, lyY=1.000 — every tier SETTLED home. Autopilot
still wins all 6 goals on seeds 1..12; determinism gates bit-identical.
Recent ships stand: this (`7e1b0b1`), MARBLE RUSH tricks (`b7dc908`),
blob-battle text (#7127), ultima3 boot art (#7120), HEXWARDENS (#7106),
FROGGER (#7105).

## Board (live at exit — re-derive, never inherit)

- **#7131 FORGE: bottom ladder rung** (lane:forge, filed during this session):
  an idle slot takes the **oldest open `bug`-labeled issue** before filing
  never-dry POLISH — the pure core is `builderLadder()` in
  `scripts/lib/lanes.mjs`. 61 open issues are unrouted/unheld at baseline.
  Read it before the next box; if the rung has landed, it precedes never-dry.
  Corollary filing rule: **label every bug note `bug` at filing time.**
- **#7122** parseGaps blind spot (numbered "Honest gaps" items invisible to
  idle-kick) — still open, `bug,game-queue,lane:platform`; the normal ladder
  routes it (game-queue rung). Until it lands, derive gaps by hand.
- **QA passes** (builders never pick these up, #6178): #7134 ROBOT LAB polish
  (filed this session), #7133 ULTIMA IV, #7128 SUPER MARIO, #7121 MARBLE RUSH.
- **Unowned builder-shaped item:** #7117 BUBBLE BOBBLE pilot ceiling
  (`building,lane:games`). RobotLab's remaining honest gap (item 1, SimReady
  mesh pulls) is a manual step outside CI — not a builder item.
- Never touch: #3941 STALLED (Jon's hand), #6841 AWAITING, #1712 (Jon-parked,
  declines on record). jonq AWAITING (defaults = no code change, never wait):
  #7023, #6995, #6833.
- main-ok rc=0 at merge time (nightly success) — #5a did not fire.

## Ladder for the next box

1. Re-derive at the LIVE tip — never inherit this report's verdicts. Board
   reads are suspect until #7122 lands: scan READMEs by hand.
2. #7131's rung (oldest open `bug`) now sits above never-dry POLISH if it has
   landed — check `builderLadder()` in `scripts/lib/lanes.mjs` for it first.
3. Then: #7122 (platform fix, one box, own PR), #7117 (BUBBLE BOBBLE), and
   hand-scanned README gaps (MarbleRush 2–6 open; #7121 tracks the polish side).
4. Rule 4, plainly: this session merged game code (#7125/`7e1b0b1`). The
   loop is not exhausted; re-derive before declaring any STOP.
5. Never re-ask the flagship question (#5260 on record, answered).

## Open questions (links only, #605)

- No question filed this box. Pre-existing AWAITING (defaults = no code
  change; never wait): #7023, #6995, #6841, #6833.

## Harness notes (lessons kept)

- **The README's own jam story was wrong — measure contacts before fixing.**
  "Fingers hook on the stand post" survived into the issue text; probe7 showed
  healthy hinges, zero arm-link contacts, and the pose itself (yoke inverted)
  was the trap. One forced-upright probe (probe9) turned "never recovers" into
  a one-line decisive test BEFORE any fix was written.
- **Read the metric, not the label.** probe10 printed "RE-JAMMED" (a false
  positive — it sampled transient knock overshoot); probe11's tail err=0.0038
  said SETTLED. Verdict scripts can mis-sample; raw series don't lie.
- **Never zero servos at a jam** — a limp arm falls through the ghosted bench.
  Recovery must be active (the upright servo), not passive.
- **Continuous joints need no endstop.** A non-continuous yaw latched at
  −1216 rad and bricked recovery; `continuous=true` + periodic error is the
  slip-ring. Keep limit brakes OFF for any joint that can spin freely.
- **Route-safety gate for any new recovery servo:** normal-route lean ≤0.18
  rad → ly·up ≥ 0.98 > gate 0.90, so `uprightRecover()` is idle on every
  route; the 12-seed autopilot-win + determinism gates confirm bit-identical.
  Any future servo added to `solve()` must pass the same check.
- **Prod-verify lazy chunks:** referenced as `"./RobotLab-<hash>.js"` (no
  `assets/` prefix); a bare curl gets a 308 — use `curl -sL`. Vercel "Canceled
  by Ignored Build Step" is expected on PRs (previews skipped by design).
- Carry-forward: `--body-file` for every gh command; worktrees only, main
  detached at origin/main; only `static` blocks; never `pkill`; devstop by
  port (slot c = 5181); `scripts/forge-merge.sh` is the only merge path.

## End-of-session checklist (slot c)

1. ✅ Claim: board read dry → hand-scan of RobotLab README honest gaps →
   filed + claimed #7125; lane worktree
   `~/Dev/forge-worktrees/retrogames-forge-robotlab-unstick`; dev :5181;
   checkpoint comment on #7125 for `4139d04`.
2. ✅ Build: 4-part fix in `src/utils/robot/arm.js`; robokitcheck gate 16
   extended ±0.8; README honest-gaps item 3 CLOSED + knock-recovery tail
   documents the upright servo.
3. ✅ Gates: robokitcheck 18/18 PASS twice (incl. gate 16 ±0.8 + autopilot
   12-seed win); probe3 8 tiers rec=301; probe11 tail err=0.0038 settled;
   eslint clean on changed files; `npm run build` green; muteguard clean.
4. ✅ Merge: PR #7130 via `scripts/forge-merge.sh` → `7e1b0b1`; cleanup
   (remote branch deleted, lane re-detached at origin/main).
5. ✅ Prod verify: served `RobotLab-<hash>.js` carries the fix; ship comment
   posted on #7125; `building`→`shipped`, closed.
6. ✅ 8b polish pass: #7134 filed (`feedback`, `building-qa`, `lane:qa`) —
   4 concrete feel/legibility items (impact cue, recovery-path clipping,
   seam traverse, slip-ring wind-up tell).
7. ✅ Wrap: STATE.md rewritten (this PR); `statepark park c` done; shift notes
   published (#614); devstop 5181 via `scripts/devstop.sh`.

## Forbidden / do-not-repeat

- Never claim #1712 (Jon-parked; declines on record). Never re-ask the
  flagship question (#5260 default stands, executed). Never touch #3941
  (STALLED — Jon's hand) or #6841 (AWAITING).
- Never trust a board read at face value until #7122 lands — parseGaps misses
  numbered gaps; verify READMEs by hand before declaring any STOP.
- Never merge red/WIP/draft PRs; only `static` blocks; merge only via
  `scripts/forge-merge.sh` from the PR's branch.
- Builders never pick up QA passes (#6178/#2910) — #7134/#7133/#7128/#7121
  are QA's.
- Never `pkill -f`; never use or stop another lane's port (slot c = 5181).
- Never file a bug note without the `bug` label (#7131 filing rule).