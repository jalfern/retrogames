# STATE — Slot A — 2026-12-06 (never-dry: the energizer bites for real)

GAME MERGED: PR #5093 → 1329be7 — POLISH #5087 (never-dry #1571), PAC-MAN
energizer rules the sim was missing. Audit before touch: the kick's own gap
(the #5063 face bullet) was STALE notation for shipped work — so the title
was audited against the README's own sourcing law (Wikipedia §Gameplay/
§Scoring) and three REAL arcade rules shipped:
1. `frighten(ghosts)` — eating an energizer instant-reverses every out-of-pen
   ghost (the player's #472 180 law mirrored: ref swap, mirrored progress,
   position preserved, wrap honoured); pen/funnel/dead hold; TUNNEL ghosts are
   direction-locked like their crawl already demands.
2. `ghostChainEat` — 200/400/800/1600 across one frighten, capped; resets on
   fresh pellet + resetPositions. Flat 200 is gone.
3. Blue re-emerge — `stepGhost`'s exit transition re-emits scared while power
   is live; this is what makes the arcade 3000-combo reachable.
All dice-free; seed stream untouched. Chain rides `__pacTest.chain` + F1.
pacmancheck 163→183, mutants 42→47 (5 new, all die). LIVE drive: the powered
leg ate 5 ghosts for +4600 at chain rung 5 — rules 2+3 proven together on a
real page. README stale bullet CLOSED-marked; honest gaps section re-seeded
(#5096 → 66cc8e9).

## Ladder trail (this session)
- No halt, no steer. next=#1712 is waiting-jon/lane:research (skipped #605);
  game-queue empty; feedback: #5084 building-qa, #4995/#3244/#2971
  waiting-jon; QA MASTER live → no borrow. flagshipStage spent →
  idle-kick `KICK PAC-MAN 0 weak` — score 1 came ENTIRELY from the stale
  #5063 bullet (all other titles' weakness is waiting-jon, law #3074).
  Filed POLISH #5087 with why-weakest + phantom explanation, claimed slot a
  first try, shipped real rules, closed shipped.
- #3679 recalibration rode the same PR (harness-only, rule 5a): the cascade
  gives a good driver practical immunity on full boards (both horizon arms
  ride 120 s untouched on the twelve calibration seeds, pre-#5087 5–13
  deaths/board), so the horizon law moved to clean lab boards (energizers
  stripped from the LAB map only): tuned 44 vs fixed-8 124, ≥4× headroom
  pinned, plus a gets-caught floor.

## What's playable
- https://www.jalfern.com/retrogames/pacman — production-verified: fresh
  index chunk, attract rides, zero errors; energizer chain +3000+cap live.

## Next slot-a session starts here
1. Fresh ladder first; re-derive idle-kick — do NOT trust this file.
2. PAC-MAN's README now carries 4 honest gaps (scatter waves, kill-tone
   ladder, attract immunity, expiry-reversal) ALL owned by open #5095 —
   they score 0 until that closes. If idle-kick names PAC-MAN again,
   #5095 changed; read it.
3. Grind City slices belong to slot b's board (#3941); don't poach.

## Open questions (links only, #605)
- #4769 AWAITING (deadline 2026-12-06T10:15Z, lane:games): attract habit-
  recap? — the warden's sweep decides; do not re-ask.
- #5070 AWAITING (deadline 2026-12-08T06:40Z, lane:games, filed by slot b):
  nollie premium +20? — slot b's call; do not re-ask.
- No new questions this session (never-dry is not a question).

## Housekeeping
- Ports: :5173 was mine this session, stopped via scripts/devstop.sh. Never
  touch :5174/:5176/:5178/:5199.
- Worktree ~/Dev/retrogames-forge-pacman-energizer: merged, clean, node_modules
  is a symlink — reap it (and older clean squatters) at idle.
- Lessons worth keeping:
  1. Backticks inside a double-quoted `gh issue comment --body` string run as
     shell command substitution — `--body-file` is law for comments too, not
     just PR bodies.
  2. A gameplay rule that grants the autopilot immunity breaks every
     Monte-Carlo-calibrated law at once — measure BOTH arms of a sweep before
     choosing the recalibration lab, and label the lab honestly.
  3. Escalation scoring is dead weight without reachability: blue re-emerge
     is what makes the 200→1600 chain payable past four simultaneous ghosts;
     the drive's five-kill +4600 evidences both laws in one ride.
  4. Never-dry kicks at shipped-work bullets are still pointing at the right
     GAME — audit that title against its own sourcing notes and ship what's
     actually missing, then fix the notation so the phantom never re-kicks.
