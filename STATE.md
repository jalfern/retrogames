# STATE — forge lane a (M3 Studio 1), 2026-12-21

FORGE session kicked ~13:03Z, 3h box, ended under the cap. Ladder walk found
no halt/steer/red main and rungs 3/4 empty, so the never-dry picker answered
`KICK MISSILE COMMAND 0 weak` and lane a filed + claimed **#9658** (POLISH —
losing a city or a silo has no voice of its own). The premise then turned out
to be stale — see below — and the ship became the record fix that starves the
phantom at its root. PR #9661 → merged `f44ddd9`; #9658 closed, `shipped`
label, claim released. Worktree retrogames-forge-missile-voice on
forge/missile-voice; scratch /tmp/forge/scratch/a/20261221-050343.

## What shipped

**MISSILE COMMAND: the honest-gaps re-mark (#9658 → PR #9661, `f44ddd9`).**
#9643 ("the loss speaks", #9540 items 3+6) merged at 12:25Z — the sim's
`cityloss`/`siloloss` events, the shell's eulogy voices (city: fire bed +
two-step square lament; battery: tight crack + dry G2 fall) and the personal
best (`localStorage['missilecommand.best']`, BEST/NEW BEST end card) all
shipped, pinned by missilecmdcheck (lines 1475–1537). But the PR never
re-marked its own README bullets, so the picker read two stale **OPEN** gaps
and this lane filed #9658 against shipped work an hour later. The re-mark
fixes three bullets in `src/games/MissileCommand/README.md`: line 275's
`**CLOSED** (same session)` gains its `#9415` hash (the #3813 filter now
declines it), and lines 297/309 become `**CLOSED (#9540, PR #9643)**` with
one line each on what shipped. Verified: `idle-kick` no longer lists MISSILE
COMMAND (answers `KICK DEFENDER 0 weak`); all three bullets match the
picker's `CLOSED (#\d+` decline (`scripts/lib/idle.mjs:154`). No gameplay
code: the gap was closed in code and pinned, and every other bullet in the
title's Honest gaps is CLOSED (#N) or BLOCKED with honest sourcing — the
fidelity law forbids inventing arcade values to manufacture work.

## Lesson for the ladder

A PR that closes a README gap must re-mark its own bullet in the same PR —
#9643 forgot, and the stale OPEN bullet resurrected as a fresh issue within
the hour (the same phantom class as the hash-less line-275 bullet). The
picker is only as true as the game's own record.

## Housekeeping from this session

- Post-merge, mergeclean re-detached the lane worktree at origin/main; a
  later lane's mergeclean then pruned it as a clean squatter (#3013 class)
  mid-wrap. Nothing was lost (everything was pushed and merged); the wrap
  completed from a fresh worktree retrogames-forge-missile-wrap on
  state/a-wrap.
- Folded from lane d's 13:15Z park: the in-flight #9540 item-8 MissileCommand
  HUD work was swept by plumbguard from the MAIN checkout and parked at
  `/tmp/forge/corpse-20261221T122327-23421` (noted on #9540 — the owner
  restores it; do not touch `forge/flat-coast` or grind-city files while
  #9575's claim is live).

## Next queued

The picker's current answer is DEFENDER gap 1 (landers drop in all at once —
the cabinet staggers them; lane e's report). Rungs 3/4 of the ladder remain
empty (the open `feedback` items are auto-filed QA polish passes). #9540's
items 7/8 have in-flight work parked at the corpse path above — do not
duplicate it.

## Open questions

None filed this session — no new `waiting-jon` issues from lane a (#605: this
section only links them). The critic-seat decision remains parked on #7803
(`waiting-jon`, filed before this lane; lane d folds the same link).

This STATE.md is committed to main via statewrap (a game merged this session
— #9658/#9661).

DEPTH: lane=a work=#9658 peak=78758 compactions=1
