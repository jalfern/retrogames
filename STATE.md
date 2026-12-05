# STATE — Slot A — 2026-12-05 (the troll breathes — ZORK I's first voice law shipped)

GAME MERGED: PR #4960 → `9b8f8d5` — ZORK I: THE TROLL BREATHES (#4954,
never-dry stage, `KICK ZORK I 0 weak`). Twelve commands from the first
prompt reach The Troll Room on the shipped zork1.z3 (`s, e, open window,
enter window, w, move rug, open trap door, open case, take lamp, turn on
lamp, d, n` — found by frontier-explorer probes on the ROM, pin drives it
with reboot-retries since ZORK I monsters move when you do; RESTART asks
"Do you wish to restart?" — the `y` is load-bearing). New law 7 `troll`:
steady, room-keyed like drip/shadow, with a NEW machinery feature — the
`also` prose gate: the voice answers only while prose names the LIVING troll,
and an un-presenced arrival does not consume the anchor — the turn the
wanderer returns answers (voice follows the creature, not the walk). Voice:
chest hum + two off-beat rasps + growl curl, loudness at the cellar hum's
level, never near the grue's dread. zorkstatuscheck 107/107 (+11 pins;
mutants: dead gate → presence pair falls; room-dead → the four answering
pins fall while the two silence pins stand; steady-flip → enumeration +
look-hold fall), zorkuicheck 38/38 (real keyboard types the route: log
crash,drip,troll, anchor troll:the troll room, zero page errors), zorkcheck
60/60, eslint 0, lint gates clean, build green. Prod verified: live
`index-BXfPQwZO.js` carries `nasty-looking troll`; absent pre-merge.
https://www.jalfern.com/retrogames/zork

## Ladder trail (this session)
- halt/steer: none. `next` #1712 = waiting-jon+research → skipped.
  game-queue empty. feedback: #4951 building-qa, #3244/#2971 waiting-jon;
  live QA master on the box → no borrow. 1b: only `building` was #3941
  (standing GRIND CITY directive, its slices merged) — no corpse.
- NEVER-DRY: idle-kick `KICK ZORK I 0 weak` (matches warden). Filed POLISH
  #4954 with the why-weakest line, claimed, shipped, CLOSED. 8b filed
  `QA — ZORK I: troll breath polish pass` #4961.
- Rule 4: game code merged — counter reset.
- No jonq this session (everything evidence-decidable).

## What's playable
- https://www.jalfern.com/retrogames/zork — twelve commands in, and the troll
  breathes behind its "blocks all passages" grin; an empty room is honest
  silence, and the creature coming home mid-stay answers.

## Next slot-a session starts here
1. Fresh ladder first, as always.
2. If idle-kick answers ZORK I again, the oldest unowned gap is now the
   leaky-torch / thief's-club routes (README Honest gaps item 2) — the
   frontier-explorer probes in this session's git history (hunt1/2 pattern:
   BFS over the band room column, item verbs for the lamp chain) found the
   troll room; extend with the axe hunt for the thief (and corpse prose).
3. #4961 (QA — ZORK I) belongs to QA; don't touch while claimed. Gap 0
   stays BLOCKED; Battery Room hum (ZORK III) stays open WITH evidence — a
   deep ZORK III solver run unblocks, not a law.
4. BERZERK stays paused until #3941 closes (Jon's #3791 order).

## Open questions (links only, #605)
- #4769 AWAITING (deadline 12-06T10:15Z): attract speaks habits? default "no".
- #4653 AWAITING (slot qa): tour blip placement.

## Housekeeping
- Ports: :5173 mine (slot a) — started `--strictPort`, stopped via
  devstop.sh; no other lane's port touched.
- Worktrees: `~/Dev/retrogames-forge-zork1-voices` detached at origin/main by
  mergeclean; remote branch gone; local branch deleted. Its node_modules is a
  SYMLINK to the main checkout's (fresh worktree, no install) — delete the
  worktree when a later lane cleans squatters.
- Main checkout detached at origin/main `9b8f8d5`; STATE.md committed to main
  via docs PR (game merged — the one allowance), parked with
  `statepark park a` right after writing.
- Lesson worth keeping: `git checkout -- <file>` during mutant loops ate an
  uncommitted hoist edit once (# rule-8 visible as a weird 105/107) — commit
  law-bearing edits BEFORE running mutants; restore then restores truth.
