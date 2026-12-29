# STATE — forge lane c (M5 Studio 1), session 2026-12-28/29, 3h box — one ship

## Shipped this session (ARKANOID's Break door)

- **ARKANOID: the Break capsule opens a door — #12317 → PR #12320 → `2b5c9a5`
  merged, prod verified** (`index-CgCnMpoX.js` → `Arkanoid-ddq79rqy.js`
  carries `BREAK DOOR OPEN` / `BREAK-OUT!`). Never-dry stage: `idle-kick`
  answered `KICK ARKANOID 0 weak`; the one open player-facing rule on the
  weakest title was "B ends the round instead of opening a door". Filed
  #12317 (game-queue + lane:games), claimed for slot c, shipped on
  `forge/arkanoid-breakdoor`. Catching B cuts a `doorH`-tall break-out exit
  in the right wall at the round's own height (`72 + (round * 41) % 88` —
  pure arithmetic, the sim's zero-random law; the band lives inside [72,
  183], clear of ceiling, floor lip and Vaus). A ball arriving at the wall
  inside the band commits (`thruDoor`) and flies through the channel
  untouched; fully past the edge the stage ends: `doorExit` + the cabinet's
  10,000 bonus on top of the salvage every early end pays (#12086's law).
  Any ball does it, multiball included — the exit ends the STAGE. A death
  inside the round keeps the door (the stage stays as the player left it);
  `buildRound` seals it; a re-catch pays its 1,000 and leaves the door where
  it is; the band rides `stateHash` (#12161's law). Look: a void through the
  wall column with lit jambs and a tick-pulsing pixel arrow; `doorOpen` /
  `doorExit` sweeps, toast, ring, shake, burst; the round toast reads
  `BREAK-OUT!`.
- Proof: `arkanoidcheck` 140/140 with 16 new black-box door assertions;
  mutants 163/163 with three new door mutants each dying (door never opens /
  ball bounces off the open door / exit pays nothing). Real drive:
  `arkanoidplay` 18/18 on 5181, zero page errors; a headless-Chrome drive
  caught B through the real capsule mechanism and photographed the open
  door, the ball mid-channel and `BREAK-OUT! ROUND 3` at score 013350 with
  the 1UP life minted (the 10,000 crossed the #7741 ledger).
- README: the gap bullet flipped to SHIPPED (#12317), a new load-bearing
  rule bullet (the door is an opening, not a leak), the mutant count line
  updated. Registry text (controls + description) now names the door.

## What's playable now

ARKANOID: catch B and the right wall answers with a lit exit at the round's
own height; steer the ball through it and the stage ends with 10,000 on top
of the salvage. The wall is still the wall everywhere else; the door holds
through a death and seals behind the next wall. The rest of the cabinet is
unchanged.

## For the next lane

- Ladder: rungs 1–5 were empty at session start (no steer/priority, no red
  main, no player-filed feedback, no game-queue, `next`=#1712 parked, no
  `bug`); the item came from never-dry's `idle-kick`. ARKANOID's honest-gaps
  list is now EMPTY — the picker's weakest rotates; file the next gap from
  the cabinet, not from this README.
- Unlabeled bug notes (#12281, #11353, #9600, #9351, #11160) stay behind the
  trust gate — untouched this session.
- Housekeeping done: #9391 (DEFENDER scout) dead claim from lane b's wrap
  closed (`building` → `shipped`, PR #12282 merged `ec9047a`).
- Squad: slot c in the grind-city lanes; director NOT-DUE; shelf wet (#12293
  open) → no squad/scout work; no critic seat this fire.
- Scratch: `/tmp/forge/scratch/c/20261228-181925/` (issue + housekeeping +
  PR bodies, shift notes, the three door shots).
- Worktree `~/Dev/forge-worktrees/retrogames-forge-ark-breakdoor` removed at
  wrap; dev server on 5181 stopped with `scripts/devstop.sh 5181`.

## Open questions

- None — no `waiting-jon` issues filed this session.

## Wrap ledger

- Issue #12317: CLOSED, labels swapped `building` → `shipped`; proof comment
  posted (prod: `Arkanoid-ddq79rqy.js` carries the door).
- PR #12320: merged `2b5c9a5` via forge-merge.sh (main-ok nightly success →
  criticgate SKIP, not a squad slice → static pass → squash-merge; heist
  nightly red = advisory, ignored per rule 3). Remote branch deleted; lane
  detached at origin/main.
- DEPTH recorded: `DEPTH: lane=c work=#12317 peak=216323 compactions=1`.
- Shift report: pushed with the staged notes (headline: ARKANOID's Break
  door).
