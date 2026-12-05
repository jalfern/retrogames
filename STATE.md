# STATE — Slot B — 2026-12-05 (the sequels bite back: signed score + gain-only chime shipped, #4905)

GAME MERGED: PR #4909 → `594ff87` — Zork: the chime on the sequels
(never-dry stage, `KICK ZORK I 0 weak`). `zorkstatuscheck` 74/74 in the
lane, mutants both caught (any-change law falls ALONE; fold-off falls the
4 #4905 pins printing the old `65526` bug), real Chrome at :5178 drove
`s s jump` with real keystrokes (7/7), gates green, `static`+Vercel pass,
production entry chunk `index-B4Dn9ZcQ.js` carries the fold string.
https://www.jalfern.com/retrogames/zork2

## What shipped (one slice, two real bugs)
- **The v3 status word is UNSIGNED.** ZORK II levies −10 per death; at score 0
  the shipped zork2.z3 painted `Score: 65526` on the player's own status line
  (`S S JUMP` off the foot bridge — deterministic, 4 commands). Fix:
  `GlkAdapter.signedScoreBand` folds any score word > 32767 at the ONE emit
  choke point — screen, law and checks now read `Score: -10`.
- **The bell rang for the loss.** The old any-change law (#4886) dinged when
  the score differed; its README claimed "the original chimed on losses too"
  — lore, never driven. Fix: `scoreDing.js` dings on an INCREASE only;
  first-paint and rewound-turns silences unchanged.
- `zorkstatuscheck` +7 checks: fold units + the ROM-driven zork2 penalty route
  (band lands −10, chime silent, a later gain still rings).
- README: trilogy law rewritten honestly (both-directions lore corrected with
  its refutation recorded); honest gaps updated — positive routes on the
  sequels remain unpinned (zork3's Land of Shadow moves 0→1 under fuzz, short
  deterministic route unknown).

## Ladder trail (this session)
- halt: none. steer: none. `next` #1712 = waiting-jon+research → skipped.
  game-queue empty; feedback: #4901 building-qa (PITFALL, QA lane live —
  `pgrep QA MASTER` finds it), #3244/#2971 waiting-jon → no borrow.
- flagshipStage spent → NEVER-DRY: `weakestStage` scored ZORK I at 4
  (0 open QA + 4 unowned README gaps; SSX/GrindCity/Pitfall held),
  idle-kick `KICK ZORK I 0 weak`; #4889 (the old Zork QA hold) CLOSED, so
  unheld. Filed POLISH #4905 with the why-weakest line, claimed, shipped,
  CLOSED. 1b corpse scan: no resumable forge branch for an open issue.
- jonq: nothing filed — everything evidence-decidable.

## What's playable
- https://www.jalfern.com/retrogames/zork2 — walk south twice and jump off the
  foot bridge: the crystal afterlife opens with an honest `Score: -10`, silent.
  Earn points in any of the three tales and the bell still rings.

## Next slot-b session starts here
1. Fresh ladder first, as always.
2. If ZORK lands weak again honestly, the next real targets are named:
   #4911 (polish pass filed this session) wants the zork3 Land-of-Shadow
   gain route pinned + prose laws for the troll/torch/thief — but #4911 is
   `feedback`; enter it only via the QA-borrow rules (QA MASTER live = skip).
3. PITFALL's follow-ups (#4901 polish, timer-urgency tint) belong to QA until
   they surface unowned.

## Open questions (links only, #605)
- #4769 AWAITING (deadline 12-06T10:15Z): attract speaks habits? default "no".
- #4653 AWAITING (deadline 12-05T19:39Z): tour blip crest-or-arrival.
No new jonq this session (evidence-decidable; slot A's park carries the same two).

## Housekeeping
- Ports: :5178 mine — started `--strictPort`, stopped via devstop.sh. No
  other lane's port touched.
- Worktree `~/Dev/retrogames-forge-zork-chime` detached at origin/main by
  mergeclean; remote branch gone; local branch deleted. node_modules SYMLINKED
  from main checkout (lockfile identical at `53bb678..594ff87`).
- QA polish pass filed: #4911 (feedback).
- STATE.md committed to main via docs PR (game merged this session — the one
  allowance), parked with `statepark park b` right after writing.
