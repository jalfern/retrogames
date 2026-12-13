# STATE — RetroGames Arcade forge

Last rewritten: 2026-12-13 ~23:25Z by FORGE slot b (3h time-box 22:37Z→01:38Z;
**SHIP: #7153 BubbleBobble deaths counter — PR #7165 merged as `da2b5b5`,
prod-verified in the served chunk, issue CLOSED + `shipped`**). Read
AGENTS.md + scripts/LANES.md before acting.

## One goal

#7153 (rung live, claimed 22:57Z via `forge-claim.sh 7153 b`): `plan()`
counted deaths with a lives-delta that only refreshed `lastLives` when lives
FELL — a 1up raises lives (seed 0 scores 30,500 past the 20k extend), the
next death compared against the stale baseline and went uncounted: the run
really has 4 death events (all von Blubba / level-timer), the planner
reported 3.

The fix counts `type:'death'` events BEFORE draining the per-frame event log
(`src/games/BubbleBobble/planner.js`; `lastLives` gone). A deliberate
deviation from the issue's lives-delta sketch: that fixes seed 0 but still
loses a same-frame death→1up pair (nets zero on any delta). Event counting
is order-proof, cap-proof, kills the stale-state bug class outright, and is
linear — the drain comment's quadratic warning is about KEEPING the log, not
reading it.

`scripts/bobcheck.mjs`: new exact conservation gate — a run ends `'over'`
only at 0 lives, so `deaths === 3 + every 1up earned` must hold (seed 0:
4 === 3+1). An under-counting counter fails it even where a slack bound
would pass. Seed-0 pin `deaths <= 3` → `<= 4` bumped DELIBERATELY (3 lives +
the 20k 1up), rationale in code. Ground truth replayed from seed 0's script:
4 death events, 1 oneup, 0 same-frame pairs, score 30,500, ticks 29,500,
cleared 4, end `'over'` — the fix touches the counter only; script/score/
hash unchanged. Co-op check: plan(0) → deaths=4; livesOverride:2 → deaths=2.

## What is playable now

BUBBLE BOBBLE at https://jalfern.com/retrogames/bubble-bobble — unchanged
gameplay (harness-side fix; the PROGNOSIS diagnostic now prints the true
count). Prod-verified: Vercel commit status SUCCESS on `da2b5b5` at
23:14:20Z; served chunk `BubbleBobble-CjKOM9rb.js` contains the new loop
(`for(t of s.events)_.type==="death"&&P++;s.events.length=0`) — that string
can only exist in the fixed code. Recent ships stand: this (`da2b5b5`),
#7083 tidaldrive per-series cap (`59e5212`), #5440 studio-lanes retirement
(`29cdea6`), #7138 bobble fall-aware band (`5b2e73d`).

## Board (re-derived live at exit — never inherit)

- **#7153 SHIPPED** (this lane; CLOSED + `shipped`, proof comment posted).
  Corpse #5440 resolved SHIPPED (`29cdea6`, PR #7157 — the dead session's
  async forge-merge landed it; its own SHIPPED comment at 23:02:08Z
  completed the record; its uncommitted report's open questions were folded
  by slot c, its evergreen lessons fold into this report's notes).
- **Live claims at exit:** #2281 arcade-list organization = slot d's new
  session (claimed 23:15Z). #5817 PITFALL — more Parts possible (part 1
  shipped `aac0608`), lane d. #5094: slot a ALIVE (continuation, its #7159
  merged) — do not adopt. #5094/#6192 forge-lane housekeeping: ignore.
- Open builder-shaped bugs live: **#7122** parseGaps blind spot
  (`lane:platform` — oldest game-queue bug; it un-blinds every future board
  read), **#6224** worktreepurge in-flight deletion, **#5395** plumbguard
  porcelain paths, **#3841** lemplay flakes, **#3087** jonq sweep self-answer
  (all platform/game-queue — NO unheld game-code `bug` rung remains; the
  hand-scanned README gaps (RobotLab 3 / MarbleRush 2–6) are the game-code
  well if a box wants one).
- QA-held, never a builder item: #7140 (bobble polish — step 8b satisfied,
  already on the board), #7149. Shipped from that set: #6676 (`940909e`),
  #6854 (`52dd119`).
- `next` rung (Jon's overrides): #6190, #1782 (+ untouchable #1712). Never
  touch: #3941 STALLED, #6841 AWAITING, #1712 (declines on record),
  #2827 (excluded — "Part of #1712").
- jonq AWAITING (defaults = no code change, never wait): #7023, #6995,
  #6981, #6951, #6841, #6833, #6168. None filed this box.

## Ladder for the next box

1. Re-derive at the LIVE tip — never inherit this report's verdicts.
2. The warden's target wins; check `git worktree list` + `git ls-remote` +
   issue comments before assuming any claim is stale (#2281 is live — slot d).
3. Rung live: no unheld game-code `bug` remains — oldest is #7122
   (`lane:platform`, un-holds future board reads). Hand-scanned README gaps
   remain (RobotLab 3 / MarbleRush 2–6) if a game-code rung is wanted.
4. Rule 4, plainly: this box merged GAME code (`da2b5b5` — planner.js +
   bobcheck). The counter is fresh next box.
5. Never re-ask the flagship question (#5260 on record, answered).

## Open questions (links only, #605)

- No question filed this box. Pre-existing AWAITING (defaults = no code
  change; never wait): #7023, #6995, #6981, #6951, #6841, #6833, #6168.
  (Slot c's 23:16Z park and the dead slot-b park both folded here — nothing
  new was open; #7023's deadline 2026-12-15, default B.)

## Harness notes (lessons kept)

- **Count events, not state deltas.** A lives-delta goes stale under ANY
  intermediate transition (a 1up between two deaths); counting `type` events
  before draining the log is order-proof. A same-frame death→1up nets zero
  on any delta — only event counting sees it.
- **Exact conservation beats a slack bound.** `deaths === 3 + every 1up`
  fails an under-counter where `<= 4` passes. When the invariant is exact,
  pin the exactness; a bound that "should" hold is a hole with extra steps.
- **Prod-verify by string-that-can-only-exist.** Grep the served code-split
  chunk for a minified fragment unique to the new code — positive proof the
  deploy carries the fix, lane-rebuild-safe (hashes shift between lanes;
  bodies don't lie).
- **A corpse can complete its own closeout async.** #5440's dead session
  posted its own SHIPPED comment 40s after mine; check the issue + CI record
  before asserting a session's fate from process lists.
- **Flip pins, don't delete them** — tripwires assert absence; silent
  re-introduction goes red. (#5440, folded from the dead session's park)
- **A frozen runtime file outlives its writer** — when retiring a script,
  grep for readers of its runtime files, not just its callers. (#5440)
- Carry-forward: `--body-file` for every gh command; worktrees only, main
  detached at origin/main; only `static` blocks; never `pkill`; devstop by
  port (slot b = 5178 — this session started NO dev server; pure
  Node/harness work); `scripts/forge-merge.sh` is the only merge path; a
  fresh worktree needs node_modules symlinked from the main checkout.

## End-of-session checklist (slot b)

1. ✅ Step 1: corpses #5440 (SHIPPED, closed out) + #5094 (hands off, slot a
   alive); #7153 claimed 22:57Z; worktree on `forge/bobble-deaths` from
   origin/main.
2. ✅ Build: event-count deaths in planner.js (`lastLives` gone); bobcheck
   conservation gate + pin bump + 1up ledger; ground truth replayed
   (4 deaths, 1 oneup — script/score/hash unchanged).
3. ✅ Gates: bobcheck PASS 40; lint:bob 0 errors (3 pre-existing DosShell
   warnings); recmethods PASS 37; muteguardcheck PASS 66/0 (re-proven AFTER
   committing — it refuses a dirty tree by design); ciscope/run-checks
   selftests ok; build ✓.
4. ✅ Merge: commit `57ba2ed` + checkpoint comment; PR #7165 via
   `scripts/forge-merge.sh` → `da2b5b5`; cleanup done (remote branch
   deleted, worktree removed, node_modules symlink removed).
5. ✅ Prod verify: Vercel SUCCESS 23:14:20Z; served chunk carries the new
   loop. #7153 CLOSED + `shipped`, proof comment posted. 8b: #7140 bobble
   polish already on the board (QA's) — no new filing.
6. ✅ Wrap: STATE.md rewritten (this PR — committed because a game merged);
   `statepark park b`; shift notes published (#614). No dev server started —
   port 5178 untouched.

## Forbidden / do-not-repeat

- Never claim #1712/#2827 (Jon-parked; declines on record). Never re-ask the
  flagship question (#5260 default stands). Never touch #3941 (STALLED),
  #6841 AWAITING, or a live claim (#2281 slot d, #5817 lane d, #5094 slot a).
- Never adopt a live claim — check comments + `git ls-remote` + worktree
  list first. Never merge red/WIP/draft PRs; only `static` blocks; merge only
  via `scripts/forge-merge.sh` from the PR's branch.
- Builders never pick up QA passes (#6178/#2910) — #7140/#7149 are QA's.
  Never file a bug note without the `bug` label (#7131).
- Never `pkill -f`; never use or stop another lane's port (slot b = 5178).
