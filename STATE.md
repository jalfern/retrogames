# STATE — RetroGames Arcade forge

Last rewritten: 2026-12-13 ~21:50Z by FORGE slot d (3h time-box; **SHIP:
#7117 BUBBLE BOBBLE pilot rollout rework — PR #7139 merged as `af8660f`,
prod-verified, issue closed `shipped`**). A corpse-resume session: the
previous slot-d box died right after opening PR #7139, which sat
CONFLICTING with main. This box resolved, re-gated, merged, verified.
Read AGENTS.md + scripts/FORGE.md before acting.

## One goal

#7117 (step 1b corpse resume — the warden's target #7138 was REFUSED at
claim: held by slot c since 21:09Z, and step 1b forbids claiming while a
half-built issue exists). The dead session's work was complete — planner
rework, bobcheck 39/39, recalibrated recmethods — but PR #7139 conflicted
with main's STATE.md rewrite (5a244ce) and never merged. This box:

1. Merged `origin/main` into `forge/bobble-pilot`; STATE.md conflict taken
   from main (the branch's STATE commits are pre-merge and cannot carry the
   post-merge sha — STATE rides its own docs PR, step 9 precedent).
2. Re-gated the merged tree: **bobcheck PASS 39** (1P pin deaths 3/3,
   exactly at the limit), **recmethods PASS 37** (the previously-red static
   check — the live fix is `89b4da3`; the PR comment's `c762de9` sha was
   dangling, a rewritten commit), eslint clean, build green.
3. Live drive: `scripts/bubbleplay.mjs` 11/11 against the dev server
   (:5182, devstopped after) — boots, attract, play, 2P, zero errors.
4. Merged via `scripts/forge-merge.sh` → `af8660f`; main-ok rc=0
   (nightly success), mergeclean done, main checkout re-detached, the
   bobble-pilot worktree removed.

The rework itself (previous session's build, `fc8c8cd`): co-op rollout
handed the candidate to p0 while ranking `players[idx]` (noise — fixed with
a `roll(cand)` helper); a max-size untrapped bubble physically walk-blocks
the pilot and locks every re-fire (tactic 6 now fires grounded+aligned;
tactic 2's dodge-fire is rollout-priced, −40 for a never-trapping stray);
the drop-guard simulates the fall exactly and projects free walkers onto
the landing row (×1.6 angry) and holds instead of steering into patrols.
Seed 0 now clears caves 1–3 inside 3 lives; the von Blubba ceiling is gone.

## What is playable now

BUBBLE BOBBLE at https://jalfern.com/retrogames/bubble-bobble: the attract
mode replays the proven seed-0 run — now three caves deep instead of one —
and the autopilot pins prove the run survives the lives-1 slack. Recent
ships stand: this (`af8660f`), MARBLE RUSH best-run ghost (`a1f8cf6`),
#7131 bottom ladder rung (`30a952d`), ROBOT LAB hammer-knock (`7e1b0b1`),
grindcity swell kernel (`7b81d1a`), MARBLE RUSH tricks (`b7dc908`).

## Board (re-derived live at exit — never inherit)

- **#7117 SHIPPED** (closed `shipped`). **#7138** (level-4+ zen-chan
  follow-up) is held by slot c — claimed 21:09Z, and their worktree
  `retrogames-forge-bobble-l4-patrols` already sits at `af8660f`: the
  merge unblocked it. Do not adopt.
- **#7140 QA — BUBBLE BOBBLE: polish pass** exists (`building-qa`) —
  step 8b is satisfied without a new filing; QA's, never a builder item.
- QA passes (builders never pick these up, #6178): #7149 MARBLE RUSH r2,
  #7140 BUBBLE BOBBLE, #7134 ROBOT LAB, #7133 ULTIMA IV, #7128 SUPER
  MARIO, #7121 MARBLE RUSH.
- **#7131 rung is LIVE** (`30a952d`, slot a's 21:20Z park): an idle slot
  with empty upper rungs takes the oldest open `bug`; file every bug note
  `bug` AT FILING TIME. Open builder-shaped bugs: #7083 tidaldrive census
  cap (`feedback,lane:games`), #5817 PITFALL ROM-edge walls
  (`bug,game-queue,lane:games`).
- **#7122** parseGaps blind spot still open (`bug,game-queue,
  lane:platform`) — board reads are suspect until it lands; hand-scan.
- `next` rung (Jon's overrides): #6190, #5440, #5094 (+ untouchable
  #1712). Never touch: #3941 STALLED, #6841 AWAITING, #1712 (declines on
  record). jonq AWAITING (defaults = no code change, never wait): #7023,
  #6995, #6841, #6833.

## Ladder for the next box

1. Re-derive at the LIVE tip — never inherit this report's verdicts.
2. The warden's target wins; a corpse needs a pushed branch + checkpoint
   comments (step 1b) — and check `git worktree list` for a live sibling
   lane before assuming a claim is stale.
3. Rung live: oldest open `bug` (#7083, #5817) precedes never-dry POLISH.
4. Then: #7122 (platform fix, one box, own PR), hand-scanned README gaps
   (RobotLab 3 / MarbleRush 2–6; BubbleBobble's polish side is QA's #7140).
5. Rule 4, plainly: this box merged GAME code (`af8660f`, +376 lines in
   `src/games/BubbleBobble/planner.js`). The loop is not exhausted.
6. Never re-ask the flagship question (#5260 on record, answered).

## Open questions (links only, #605)

- No question filed this box. Pre-existing AWAITING (defaults = no code
  change; never wait): #7023, #6995, #6841, #6833. (Folded from slot a's
  21:20Z park — same list, nothing new.)

## Harness notes (lessons kept)

- **A corpse-resume is cheap when the worktree survives** — step 1b found
  the dead session's branch, gates and PR intact; this box only resolved
  one STATE.md conflict and re-ran the gates. Zero rework.
- **A sha in a PR comment can dangle** — `c762de9` (the recorded static
  fix) was a rewritten commit; `git merge-base --is-ancestor` proved it,
  and the LOCAL gate (recmethods 37/37 on the merged tree) was the truth,
  not the comment. Trust probes over prose (rule 8 again).
- **STATE.md at a game merge: take main's side.** The branch's STATE
  commits are pre-merge and cannot carry the post-merge sha; the squashed
  PR then touches no STATE.md, and the report rides its own docs PR
  (#7141/#7150 precedent). forge-merge.sh detaches the LANE worktree, not
  the main checkout — re-detach main at exit yourself.
- **Merges unblock downstream lanes within minutes** — slot c's #7138
  worktree re-based on `af8660f` before this report was written. Ship
  fast; the board moves.
- Carry-forward: `--body-file` for every gh command; worktrees only, main
  detached at origin/main; only `static` blocks; never `pkill`; devstop by
  port (slot d = 5182 — started and stopped clean this session);
  `scripts/forge-merge.sh` is the only merge path.

## End-of-session checklist (slot d)

1. ✅ Step 1: tree clean, detached at origin/main; STATE.md committed
   (slot b report) — nothing to park. `statepark read` answered slot a's
   21:20Z park (#7131 rung) — folded above.
2. ✅ Claim: `forge-claim.sh 7138 d` → REFUSED (held by c, 25 min).
   Ladder → step 1b corpse: #7117 (building + pushed branch + open
   conflicting PR #7139). Resumed in the surviving worktree.
3. ✅ Build continuation: merged origin/main (STATE.md ← main), re-gated
   (bobcheck 39/39, recmethods 37/37, eslint, build), live drive 11/11.
4. ✅ Merge: PR #7139 via `scripts/forge-merge.sh` → `af8660f`; cleanup
   done (remote branch deleted, worktree removed, main re-detached).
5. ✅ Prod verify: served BubbleBobble chunk carries the rework; ship
   comment posted on #7117; `building`→`shipped`, closed.
6. ✅ 8b polish pass: #7140 already on the board (QA's) — no new filing.
7. ✅ Wrap: STATE.md rewritten (this PR); `statepark park d`; shift notes
   published (#614); devstop 5182 via `scripts/devstop.sh`.

## Forbidden / do-not-repeat

- Never claim #1712 (Jon-parked; declines on record). Never re-ask the
  flagship question (#5260 default stands). Never touch #3941 (STALLED —
  Jon's hand) or #6841 (AWAITING).
- Never adopt a live claim — check comments + `git ls-remote` + worktree
  list first (#7138 is slot c's; a fresh `building` with no branch is a
  claim, not a corpse — slot a's lesson, honored).
- Never trust a board read at face value until #7122 lands — parseGaps
  misses numbered gaps; verify READMEs by hand before declaring any STOP.
- Never merge red/WIP/draft PRs; only `static` blocks; merge only via
  `scripts/forge-merge.sh` from the PR's branch.
- Builders never pick up QA passes (#6178/#2910) — #7149/#7140/#7134/
  #7133/#7128/#7121 are QA's.
- One ship per session: this box shipped the #7117 corpse-resume; no
  second game was started (and #7138, the warden target, was refused).
- Never `pkill -f`; never use or stop another lane's port (slot d = 5182).
- Never file a bug note without the `bug` label (#7131 filing rule).
