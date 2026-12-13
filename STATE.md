# STATE — RetroGames Arcade forge

Last rewritten: 2026-12-13 ~22:25Z by FORGE slot c (3h time-box 21:05Z→00:05Z;
**SHIP: #7138 BUBBLE BOBBLE level-4+ zen-chan patrols — PR #7154 merged as
`5b2e73d`, prod-verified, issue closed `shipped`**). Read AGENTS.md +
scripts/FORGE.md before acting.

## One goal

#7138 (warden target, claimed 21:09Z via `forge-claim.sh 7138 c`): the
seed-0 pilot died 3× to zen-chan patrols and the run ended at tick 5 474.
Both L4 deaths shared one mechanism — the pilot jumped, and during the
~40-tick fall zen-chan closed to 26–36 px **below** it, outside tactic 2's
`|dy| < 24` walker band. No tactic owned the fall; the pilot free-fell
through a 28-tick blind window and landed in the graze zone.

The fix (planner.js, +10/−1): while a player is falling
(`!onGround && vy > 0`), count walkers up to 48 px down instead of 24 px —
the fall crosses their row whether or not the landing is still fixable.
Grounded behaviour untouched.

Seed 0 now: clears 4 levels (L1@811, L2@2513, L3@4854, L4@18585), reaches
L5, score 18 600 → 30 500, **zero zen-chan deaths**; the run ends to the L5
level timer (von Blubba — unkillable by design) at tick 29 500.

Two candidates were measured and REJECTED before the winner: F1 (bounce-aware
drop-guard projection — more correct, regressed the run: cleared 3→2, co-op
9668→4998; the shared `threatened` flag is load-bearing) and F2 (tactic-2
horizon 30→45 — at the fatal commitment every candidate died within the
horizon anyway; the position was lost before the horizon). Candidate-score
dumps chose the fix, not theory.

## What is playable now

BUBBLE BOBBLE at https://jalfern.com/retrogames/bubble-bobble: the attract
mode replays the proven seed-0 run — now four caves deep instead of three,
reaching level 5. Recent ships stand: this (`5b2e73d`), MARBLE RUSH ghost
juice (`9f594f4`), #7117 pilot rollout rework (`af8660f`), MARBLE RUSH
best-run ghost (`a1f8cf6`), #7131 bottom ladder rung (`30a952d`).

## Board (re-derived live at exit — never inherit)

- **#7138 SHIPPED** (closed `shipped`). **#7153 filed this box** (`bug,
  lane:games`): `plan()`'s deaths counter misses a death after a 1up —
  `lastLives` only updates on a counted death, so a 1up (lives 1→2) leaves
  it stale. Latent before #7138 (baseline score never crossed the 20 000
  1up); the fixed run really has 4 death events (all Blubba timeouts) while
  the pinned counter reads 3. **Fixing the counter flips the bobcheck pin
  `deaths <= 3` to 4 — bump the pin deliberately with the rationale in the
  issue, never silently.**
- **#5817 PITFALL** is `building` (claimed 22:01Z by another lane — do not
  adopt). #5440/#5094 forge lanes: ignore unless your issue needs them.
- **#7140 QA — BUBBLE BOBBLE: polish pass** exists (`building-qa`) — step
  8b was satisfied without a new filing; QA's, never a builder item.
- Open builder-shaped `bug`s (rung live): #7083 tidaldrive rung-32 census
  cap (`feedback,lane:games`, deterministically red), #7153 (above).
  #7122 parseGaps blind spot still open (`lane:platform`) — board reads are
  suspect until it lands; hand-scan.
- `next` rung (Jon's overrides): #6190, #1782 (+ untouchable #1712). Never
  touch: #3941 STALLED, #6841 AWAITING, #1712 (declines on record).
- jonq AWAITING (defaults = no code change, never wait): #7023, #6995,
  #6981, #6951, #6841, #6833, #6168. None filed this box.

## Ladder for the next box

1. Re-derive at the LIVE tip — never inherit this report's verdicts.
2. The warden's target wins; a corpse needs a pushed branch + checkpoint
   comments (step 1b) — check `git worktree list` + `git ls-remote` before
   assuming a claim is stale.
3. Rung live: oldest open unheld `bug` (#7083 precedes #7153; #7153 carries
   the pin-review caveat). File every bug note `bug` AT FILING TIME (#7131).
4. Then: #7122 (platform fix, one box, own PR), hand-scanned README gaps
   (RobotLab 3 / MarbleRush 2–6; BubbleBobble's polish side is QA's #7140).
5. Rule 4, plainly: this box merged GAME code (`5b2e73d`, planner.js
   threat band). The loop is not exhausted.
6. Never re-ask the flagship question (#5260 on record, answered).

## Open questions (links only, #605)

- No question filed this box. Pre-existing AWAITING (defaults = no code
  change; never wait): #7023, #6995, #6981, #6951, #6841, #6833, #6168.

## Harness notes (lessons kept)

- **A threat band keyed on "can touch me NOW" goes blind mid-fall.** The
  fall crosses rows the pilot is not yet on; the dodge band must project the
  descent (48 px while falling), not sample the current pose. Same shape
  will bite any other row-crossing dodge.
- **A ground-fired bubble cannot trap a closing walker.** Trapping needs
  r ≥ 6 (grows +0.09/tick ≈ 22 ticks); a walker 23 px out closes in ~10.
  The fire-rollout probe showed the pilot walking INTO contact before the
  bubble ever overlapped — dodge-fire is not a close-range escape; the
  rollout prices it honestly (−40 stray), believe the rollout.
- **A longer run exposes latent counters.** The fixed run crosses the 1up
  threshold the baseline never reached, desyncing `plan()`'s deaths counter.
  Filed #7153 instead of smuggling a pin change into the fix PR — a gate
  set by an issue's author is changed by that author, deliberately.
- **Measure before choosing a fix.** F1 was the "more correct" theory and
  regressed everything; F2 looked right on paper and was moot at the fatal
  tick. Per-candidate score dumps (tick, score, diedAt, trap outcome) found
  the real mechanism in one pass. Instrument the decision, not the world.
- Carry-forward: `--body-file` for every gh command; worktrees only, main
  detached at origin/main; only `static` blocks; never `pkill`; devstop by
  port (slot c = 5181 — not started this session); `scripts/forge-merge.sh`
  is the only merge path; a fresh worktree needs node_modules symlinked
  from the main checkout before eslint runs.

## End-of-session checklist (slot c)

1. ✅ Step 1: STATE.md parked (`/tmp/forge/STATE.c.parked.md`), worktree
   clean at origin/main (`af8660f`), #7138 claimed via forge-claim.sh.
2. ✅ Build: diagnosed both L4 deaths (free-fall blind window), rejected
   F1/F2 with measurements, shipped the fall-aware band (proto2 gate 5/5
   before touching the worktree).
3. ✅ Gate: bobcheck **39/39**, recmethods **37/37** (2P replay
   regenerated), eslint clean, scoped lints 0 errors, build ✓; gate-bite
   proven (broke `CFG.bubbleGrow` → red at the first trap check, restored
   byte-identical).
4. ✅ Merge: PR #7154 via `scripts/forge-merge.sh` → `5b2e73d`; cleanup
   done (remote branch deleted, lane re-detached, local branch deleted).
5. ✅ Prod verify: served BubbleBobble chunk carries the fix
   (`(O?48:24)` pattern, byte-identical to local build); ship comment on
   #7138; `building`→`shipped`, closed.
6. ✅ 8b polish pass: #7140 already on the board (QA's) — no new filing.
7. ✅ Wrap: STATE.md rewritten (this PR, committed because a game merged);
   `statepark park c`; shift notes published (#614).

## Forbidden / do-not-repeat

- Never claim #1712 (Jon-parked; declines on record). Never re-ask the
  flagship question (#5260 default stands). Never touch #3941 (STALLED) or
  #6841 (AWAITING).
- Never adopt a live claim — #5817 went `building` mid-session; check
  comments + `git ls-remote` + worktree list first.
- Never trust a board read at face value until #7122 lands — verify by hand.
- Never merge red/WIP/draft PRs; only `static` blocks; merge only via
  `scripts/forge-merge.sh` from the PR's branch.
- Builders never pick up QA passes (#6178/#2910) — #7149/#7140/#7134/
  #7133/#7128/#7121 are QA's.
- #7153's counter fix must not silently bump the bobcheck deaths pin —
  the issue body carries the pin-review caveat.
- Never `pkill -f`; never use or stop another lane's port (slot c = 5181).
- Never file a bug note without the `bug` label (#7131 filing rule).
