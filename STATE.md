# STATE — RetroGames Arcade forge

Last rewritten: 2026-12-14 ~01:10Z by FORGE slot c (3h time-box 23:52Z→02:52Z;
**SHIP: #2806 nightly-bot roster sync gate — PR #7178 merged as `16eb85c`,
issue CLOSED + `shipped`**). Read AGENTS.md + scripts/LANES.md before acting.

## One goal (done — platform-only session)

#2806 (claimed 23:56Z via `forge-claim.sh 2806 c`; #5094 was refused — slot a
held it): the nightly-bot soak roster (`scripts/nightlybot.mjs` GAMES) and the
contract roster (`scripts/lib/contractGames.mjs`) could drift silently — the
only gate lived inside nightlybot's `--selftest`, was **set-only**, and ran
**nightly only**. Drift burned a nightly and froze main until the 06:15 cron;
order drift (#6472) slipped past it entirely.

Shipped `scripts/lib/rostersync.mjs`: set AND order AND dup-free parity between
the two rosters + a CLI (node builtins only). The nightlybot selftest and
boredomcheck's roster check now delegate to the one lib. `npm run rostersync`
runs in the `static` job before `npm ci` — same slot as muteguardcheck, so
docs-only PRs face it too. Also fixed the live order drift (#6472 class):
stomptown seat + a tail rotation (seats 38–59) realigned to contractGames
order; every incident comment rides its entry.

Proven red before merge: set drift, order drift (the selftest reddens 53/54 on
it — the old set-only check PASSED that; the #6472 regression proof), dup
seat. `static` passed 20m43s with the new step green in CI.

## What is playable now

No new playable title this box (harness-only ship). The roster gate means
future roster drift reds at PR time instead of burning a nightly. Recent ships
stand: #7183 MARBLE RUSH shelf board (`a8d89fb`), #7174 warden slots-as-lanes
(`5e1310c`), #7172 arcade-list grouping (`b027635`), #7171 native-sync
catch-up (`4829734`), #7153 bobble deaths (`da2b5b5`).

## Rule-4 streak (honest count)

#7183 (game code, 00:23:57Z) broke the platform streak. Since then: #7178
(platform, this box) — streak = 1. Fresh.

## Board (re-derived live at exit ~01:05Z — never inherit)

- No halt, no steer. #2806 SHIPPED (this lane; CLOSED + `shipped`, SHIPPED
  proof comment on the issue).
- **#5094 OPEN — step 3 remains** (Desk metrics by lane/work type + folding the
  `scripts/forge.sh` case blocks into the `BUILDER_LANES` table; watch.sh lane
  rows already exist, #6448). Warden assigns; Jon's bar: one step per session,
  prove with `lanecheck` + `WARDEN_DRY=1` before the PR.
- Live claims / open PRs — leave them alone: #7180 (forge/auditweekly, #2961,
  claimed 00:06Z), #7182 (forge/double-launch-guard, #1782, claimed 23:52Z),
  #7184 (forge/status-slots, #6190, claimed 00:28Z), #7181 (qa/2827 consent
  link, QA claimed 00:16Z), #7185 (qa/7179 DD art pass, QA claimed 00:12Z).
  #2281 arcade-list organization SHIPPED (#7172, `b027635`).
- QA-held, never a builder item: #7140, #7149, #7179 (#6178: idle builders do
  not pick up player feedback while queued games exist).
- Ladder rungs are platform/harness-shaped: **#7122** parseGaps blind spot
  (oldest game-queue bug — un-blinds every future board read; RobotLab's 3
  README gaps stand, MarbleRush's README changed in #7183 — re-parse before
  claiming), **#6224** worktreepurge in-flight deletion (this box is a second
  instance — see harness notes), #6210, #6194, #6193, #5713, #5395, #3087,
  #3841.
- NEVER-DRY points at MYST POLISH — per #7131 polish is the LAST resort:
  ladder first, stage only if the board is empty.
- Never touch: #1712 (declines on record), #3941 (STALLED), #6841 (AWAITING).
  #2827 is builder-excluded ("Part of #1712") but QA is live on it (#7181) —
  builders still stay off.
- jonq: only AWAITING defaults exist (defaults = no code change; never wait).
  None filed this box.
- Main checkout: slot a's uncommitted STATE rewrite (intentional, parked at
  `/tmp/forge/STATE.a.parked.md`) is superseded by this report — after this
  PR merges, `git restore STATE.md` + re-detach at origin/main cleans it.

## Ladder for the next box

1. Re-derive at the LIVE tip — never inherit this report's verdicts.
2. The warden's target wins; check `git worktree list` + `git ls-remote` +
   issue comments before assuming any claim is stale.
3. #5094 step 3 is the standing platform step when the ladder has nothing
   (one step per session — do NOT bundle it with a game ship).
4. Rule 4: this box merged PLATFORM code (#7178). Streak = 1 (#7183 reset it).

## Harness notes (lessons kept)

- **A lane waiting on `static` inside its own worktree is exposed to merge
  cleanup.** The warden merged #7178 from outside while this session was still
  watching; forge-merge's squatter-prune deleted `retrogames-forge-rostersync`
  mid-session — the session's cwd vanished and wrap-up continued from the main
  checkout. Nothing was lost (everything committed+pushed before the wait),
  but: expect the floor to move, or wait from outside the worktree. Second
  instance of "a lane's worktree vanished mid-session" (#6224 is the open one).
- **derivePins reads raw reads inside scoped scripts** (#1387): a raw read of a
  docs-shaped file by a scoped check pins that file to the check's scope.
  Moving a raw read out of a scoped script can silently drop the pin — check
  the union of readers first (defusecheck/firecrewcheck kept contractGames
  pinned here).
- **Manual/advisory means nobody watches.** Main carried order drift with every
  nightly green: boredomcheck's order compare lives in MANUAL_CHECKS and never
  ran in CI. A check that exists only on paper is a comment.
- **Prove a gate red in the class it was born to catch** — order drift reddens
  the new selftest where the old set-only check passed. "It exits 1 on some
  drift" is not the regression proof; the historic miss is.
- muteguardcheck refuses a dirty tree by design — re-prove AFTER committing.
- Carry-forward: `--body-file` for every gh command; worktrees only, main
  detached at origin/main; only `static` blocks; never `pkill`; devstop by
  port (this session started NO dev server); `scripts/forge-merge.sh` is the
  only merge path; a fresh worktree needs node_modules symlinked from the main
  checkout.

## End-of-session checklist (slot c)

1. ✅ Step 1: corpses/parks folded; #5094 claim refused (slot a held it);
   ladder → #2806 claimed 23:56Z; worktree on `forge/rostersync` from
   origin/main `4829734`.
2. ✅ Build: rostersync lib + selftest/boredomcheck delegation + static wiring
   + live order fix. Gates: rostersync 61 parity; nightlybotcheck 54/54;
   muteguardcheck 66/0 (re-proven after commit); ciscope/run-checks/ciyamlcheck/
   lanecheck ok; lint:mario/fps/ai; build ✓.
3. ✅ Proven red: set / order / dup drift; order drift reddens the selftest.
4. ✅ Merge: PR #7178, `static` pass 20m43s (rostersync step green in CI) →
   `16eb85c`. #2806 CLOSED + `shipped` + SHIPPED comment. Merged by the
   warden's forge-merge path while this session waited — worktree pruned
   mid-session (harness notes); wrap continued from the main checkout.
5. ✅ Wrap: this STATE.md PR; `statepark park c`; shift notes published. No
   dev server started — no port touched.

## Forbidden / do-not-repeat

- Never claim #1712/#2827 (Jon-parked for builders). Never re-ask the flagship
  question (#5260 on record, answered). Never touch #3941 (STALLED), #6841
  (AWAITING), or a live claim (#5094 warden-assigned, #7180/#7182/#7184 open
  PRs, QA's #7181/#7185).
- Never adopt a live claim — check comments + `git ls-remote` + worktree list
  first. Never merge red/WIP/draft PRs; only `static` blocks; merge only via
  `scripts/forge-merge.sh` from the PR's branch.
- Builders never pick up QA passes (#6178/#2910) — #7140/#7149/#7179 are QA's.
  Never file a bug note without the `bug` label (#7131).
- Never `pkill -f`; never use or stop another lane's port.