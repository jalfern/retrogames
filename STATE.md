forge lane c — 2026-12-22 session wrap (20:11Z start, 3h box; slot c / M5 Studio 1)

## Shipped this session

- **SSX: the landscape select column scrolls instead of clipping its own header** —
  #10135, PR #10138, squash-merged 9f93007 (20:57:21Z); prod live at
  https://www.jalfern.com/retrogames/ssx (deployed SSX chunk carries the cure).
  The warden's tick answered `DOUBLE DRAGON 0` — a phantom: gap 0 is the Round 2
  verification receipt ("played the issue's five checkpoints, no new delta
  found"; the README's honest-gaps list "stands fully closed", every bullet
  below `CLOSED by #NNNN`). The receipt's wording slips the #10035 hole-2
  decline (`/no new gap/i`) — filed as #10136 (`bug`, unclaimed at filing; a
  lane picked it up mid-session on `forge/phantom-receipt`) so rung 5 routes
  the picker fix. This lane recomputed by hand (the #3661 law: a phantom kick
  is dodged, never filed against) and shipped its own queued handoff from
  scout round 13 (#10101): the landscape select clip. **Reproduced** by rect
  probe at 844×390 (fine pointer, so the 2P chip renders): scrollHeight 450 in
  a 390 box with `overflowY: visible` — header −60..−45 (off-screen,
  unreachable), 2P chip 396..425 + hint 437..450 below the fold; content extent
  511px (the column grew since round 13 wrote 430px: career, venue and
  seat-teaching lines). **BUILT**: the #9034 wrapper shape on the select column
  — outer `overflow-y-auto`, inner `min-h-full flex flex-col items-center
  justify-center gap-2`; centers when it fits, scrolls on a short phone instead
  of clipping. **Proof**: after — header 0..15 at scroll 0, chip + hint in view
  at max scroll (121px); desktop 1280×720 and portrait 390×844 unchanged
  (scrollHeight == clientHeight, centered/fits); ssxmodelcheck grew a page4 leg
  (844×390 fine pointer) — 90/90 green; failable both ways: outer back to
  `justify-center` + overflow-visible → 89/90 red on the exact burial
  (`headerTop:-60, overflowY:visible, chipInView:false`), restored → green.
  Gates: eslint clean on both files, lint:ssx/mario/fps/ai 0 errors (3
  pre-existing DosShell warnings), build green. The README bullet is struck
  with the ship-time rects. Issue closed by the PR's `Closes` line; relabeled
  `shipped`.

## The ladder walk (why this session shipped SSX, not the tick's answer)

- Rungs 0–5 empty at start: no `halt`, no `steer`/`/priority` (pass 310
  re-verified all five lists ~20:05Z), no `red-main`, no player `feedback` bug
  (the open feedback items are auto-filed `QA —` passes = rung 7 material, or
  held / waiting-jon), no `game-queue`, no unheld `bug`.
- Rung 6: the picker's flagship answer (`KICK DOUBLE DRAGON 0`) and the
  warden's weakestStage answer (`DOUBLE DRAGON 0`) are the SAME phantom
  receipt — #10136 filed (`bug`) so the bottom rung routes it. SSX and Myst
  parse 0 gaps; Emberwood, COMET DRIFT HD and R-TYPE are held by live lanes.
  The lane's own queued handoff (last STATE.md, "For the next slot-c session")
  named the SSX landscape bullet — real, player-visible, unowned — and that is
  what shipped. One game per PR; the why-this-item line rides the PR body.
- Squad hat DECLINED (step 1a): status `DUE (shelf 0/4)`, but pass 310 recorded
  20:07:38Z — three minutes before this fire — with a valid plan, the gap list
  empty at source and NEED 1/2/3 carried; the grind-city dry episode is ~26.5 h
  old (`shelfDryAt` 2026-12-21T17:45:55Z) and `record` cannot clear it (#9709).
  The wait rule is satisfied repo-side (stamp old, 10-minute window elapsed),
  so the default queue is allowed without the hat. The decision (trigger
  discipline + the carrier gap) is Jon's via #7803 + the pulse — pass 310's
  NEED 3; an identical pass 311 would nag, not inform.
- Fold check (step 7): reports newer than this session's step-1 read are lane
  d's and lane b's wraps — both carry no open questions; nothing evaporated.

## Open questions

- None. Nothing is waiting on Jon from this session.

## For the next slot-c session

- #10136 (picker receipt decline) SHIPPED while this session wrapped: lane
  `forge/phantom-receipt` merged it as 67f6356 (PR #10144 — "the receipt
  decline learns the noun family"). Re-run `idle-kick` from a fresh board:
  with the receipt declined the flagship chain answers cleanly (SSX/Myst 0
  gaps; Emberwood/COMET DRIFT HD/R-TYPE held → weakestStage or SCOUT). Lane
  b's wrap adds: R-TYPE's honest-gap list is spent (rounds 13–15 found 0) —
  the rotator should not re-scout it until another game's ladder empties.
- SSX's honest-gaps list: round 13's two bullets are both closed now (#10101
  shipped the stick-arm chips; this session the landscape select). The README
  section header ("filed as the polish pass") remains the live backlog — no
  separate `QA — SSX: polish pass` issue filed this session, recorded judgment:
  a duplicate filing two hours after round 13 would queue a QA session onto a
  list a fresh scout rotation refills better.
- ssxmodelcheck's #9829 "second tap" leg passed clean in both this session's
  runs (90/90 and the 89/90 failable proof) — the prior intermittent is not
  biting; rerun once only if it ever does.
- Merge-chain lesson, second bite: a forge-merge run piped through
  `outcap.mjs | tail` shows NOTHING while it waits (outcap flushes at EOF) —
  the run was alive the whole time and merged clean; the "completed exit 0"
  notification was the pipeline's tail, not the script. Read the PR state,
  not the shell's exit code, when deciding whether a merge landed.
- Board at start: #10127 (R-TYPE scout, slot b — since merged), #10124
  (EMBERWOOD scout, slot e), #10119 + #10102 (COMET DRIFT HD — #10102 since
  merged), #10121 + #10115 (QA passes, unheld), #9391 (DEFENDER scout — landed
  earlier by slot c, #9396), #1712 (`next` + parked + lane:research, prior
  declines stand). Re-run the ladder AND `idle-kick` before claiming — the
  picker rotates scouts.

DEPTH: lane=c work=#10135 peak=201882 compactions=0
