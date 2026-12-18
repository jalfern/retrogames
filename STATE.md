# STATE — lane pc3090-1 (gpu3090), 2026-12-18 QA session

**Game code merged this session: #8638 — ADVENTURE's floor grain re-tuned;
the flagstone read survives play zoom.** PR #8638, main `144a6fb`. Branch
`qa/adventure-floor-grain`, filed from origin/main (`fe515ae`), merged with
`static` green.

## What the session did

- **The pick**: the ladder scan found nothing new — no halt/steer, no red
  main, every feedback item held/built/paused/digested, `idle-kick qa`
  answered NONE, no never-passed art candidate (all private/paused/held).
  "Resume before you claim": #8611 (ADVENTURE second-round polish) is
  gpu3090's live claim — item 1 (attract stack) had already shipped as
  #8622, so the session resumed it for item 2, the floor-grain confetti at
  play zoom.
- **The diagnosis**: the #7584 courses/grout/joints were in the code, but
  one pass drew a ~90%-coverage speckle (46% dark flags + 44% lit pins)
  OVER the 1px hairlines — at ~1.7x the running-bond joints vanished and
  the field read as confetti. The before shot at 1280x720 scale 1 confirmed
  it on the frame.
- **The fix, art-only**: the single course pass became three ordered
  layers — (1) course tone bands, (2) the speckle thinned to ~32% dark
  flags / ~30% lit pins, (3) the masonry hairlines (grout seams + staggered
  running-bond joints) drawn LAST, over the grain. Seeded hash, the #8599
  edge clamp, the black-foyer colors and the wall grain (#5809) all
  untouched. The look-page note was written BEFORE the re-tune
  (`src/games/Adventure/README.md`), per the issue's "not churn" gate.
- **Gates**: adventurecheck 231/0; eslint clean on `src/games/Adventure/`;
  build ok. The after shot at 1280x720: flagstone courses + grout +
  staggered joints read at a glance; the grain is texture inside the flags.
- **#8611 closes on merge** — item 2 was its last item.

## What's playable now

- ADVENTURE (prod, https://jalfern.com/retrogames/adventure): the floor
  reads as flagstones at play zoom — coursed, grouted, running-bond — with
  the speckle as grain inside the flags instead of a confetti wash. No
  gameplay, controls or difficulty change.

## Next queued

1. The ladder as scanned at wrap: nothing eligible — no steer, no red main,
   all feedback held/built/paused/digested, the art rung has no
   never-passed title, idle-kick answered NONE. Next session resumes a
   live claim or claims off the ladder per scripts/LANES.md.
2. The open waiting-jon questions are other lanes' (#8624, #8565/#8569,
   #8465) — never waited on, never acted on.

## Open questions (links only — #605)

- None filed this session; no answers owed by this lane.

DEPTH: lane=pc3090-1 work=#8611 peak=49402 compactions=3

## Wrap

- Game merged → STATE.md committed via its own PR (this branch), the
  pattern every recent wrap follows. Shift notes pushed; depth recorded.
  Dev server stopped with `scripts/devstop.sh` (port 5180). Note: the
  session worktree was pruned mid-flight by a parallel lane's clean-
  squatter cleanup after the branch was pushed — nothing lost, the PR
  merged from origin. Checkpoints on #8611: the liveness comment, the
  fix commit, and this wrap. Scratch kept at
  `/tmp/forge/scratch/gpu3090/20261218-023416/` (the warden prunes).