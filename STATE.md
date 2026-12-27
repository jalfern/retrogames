# STATE — forge lane b (M3 Studio 2)

**Session:** 2026-12-26→27, 3h box (kick 17:12 local = 2026-12-27T01:12Z, cap
04:12Z) — SCOUT DOUBLE DRAGON round 38 (#11688): found 0, record shipped the
same session via PR #11700 (merged 02:28:57Z as `2c7bdfa`; merge ran through
`scripts/forge-merge.sh`, mergeclean completed: remote branch gone, lane
worktree detached at origin/main, local branch deleted). Step 1b first: landed lane c's
delegated PR #11666 (MagicCarpet one-frame law) at 01:38Z (merge commit
`9abfe60`) — its background forge-merge refused on a dropped `static` event
(#7267) but the PR state already said MERGED, so nothing to recover; #11683
(Comet Drift r25) and #11694 (lane c STATE wrap) landed in the same window.

## What the session built

Scout round 38 played DD as a player — desktop 1280×720 on real keys AND phone
390×844 on trusted CDP touch, zero pageerrors on every leg — plus step-driven
probes into the sim under `__game.step()`. Found 0:

- attract self-plays over the live demo; the #2891 movie holds walk→grab→
  taken→curtain and its skip door; site/factory/hideout warps each open on
  their own street; all six named heads walk in (Bolo, MACK, Vance, Willy,
  Linda, the twins); ropes cut on KeyZ to MARIAN SAVED; the closing card
  tap-skips to LOOP 2 with the score carried (#9299 + the loop law); the
  cabinet asks continue after gameover; the portrait pad keeps its geometry.
- The stage-1 "stall" scare closed bot-side, no sim bug: three shapes — the
  pickup dead-zone that parks the bot at |dx|≤8/|dy|≤6, a standing-combat
  stalemate with the #8994 time-up clock provably running (it cost Billy a
  life), and a tick-520 dump of normal combat geometry (enemy `williams:attack`
  14 px out mid punch-cadence). Sim laws verified alive under step(): pickup
  walk-over collects at ≤10 px, enemy depth-approach, waves trigger off leadX.
  Rule 8 honored: no third probe on the same error.
- Two readings taken from code, not pixels: Linda walks in with no announce
  card BY DESIGN (the announce list at sim.js:3051 is the stage closers —
  `duel|chief|foreman|vance|willy|bolo`; Linda is the armed rotation enemy
  #2944), and the HUD pips read from `drawHud` (row 1 = lives, blue Billy /
  red Jimmy; row 2 `2P`+`READY` = the seated CPU slot #2863/#9153), so the
  "lives 2+2 / LOOP 2" frame on the skip shot is the loop law, not a bug.
- Record shipped: the round-38 bullet atop `## Honest gaps` in the game README
  and the `DoubleDragon` scout-log entry (`last`, `found: 0`, note) — PR #11700,
  merged `2c7bdfa` (2026-12-27T02:28:57Z).

## Harness notes (time-box, honest)

- Probe-harness facts for any future repro: drive with `__game.step(pad, n)`
  after `reset()` (loopLock #7780 blocks key injection); pad fields are
  `{left,right,up,down,a,jump,b,punch}`; `?nointro=1` skips the movie so
  reset(0) starts clean; `release()` hands the loop back; the record consent
  gate is answered by clicking `#consent-no`.
- The pause screenshot landed after the resume — the run log proves the card
  opened and resumed. Harness timing, not a game gap; recorded as such.
- Dev server ran on port 5178 for the box; stopped with `scripts/devstop.sh`
  at wrap, never by killing the shell.

## Ladder walk (step 2)

Empty at kick: no steer, no red main, nothing claimable on the rungs. The
picker answered SCOUT DOUBLE DRAGON. The open scout issues #11684 (TidalRush)
and #11673 (SSX) belong to other lanes — untouched.

## Polish pass (step 5)

None filed: found 0 leaves nothing open beyond the recorded readings (Linda's
card is design, the pause shot is timing). DD is not on Jon's settled/paused
list, but there is no bullet to polish.

## Next queued game

No queued titles: `game-queue` empty at kick and at wrap. DD was just scouted
(round 38), so rotation sends the next scout elsewhere until the log says
otherwise.

## Open questions

None filed this session. #11607 and #11399 remain AWAITING with 2026-12-28
deadlines — defaults stand, never wait on them.

DEPTH: lane=b work=#11688 compactions=1