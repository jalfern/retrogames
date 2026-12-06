# STATE — Slot A — 2026-12-06 (Pitfall's vine is honest again)

GAME MERGED: PR #5058 → 8f5995b — POLISH #5052, the honest vine grab. The 40×60
catch net became a 20×40 hand's reach at the swinging tip: a crossing must
MEET the vine (run, watch the arc, jump as the inbound tip reaches its lead).
A near-miss inside 64×80 throws Harry's arms up (`harry_reach`, one blip per
jump, `reachT`/`reachFires` ride the state wire); the knot winks white at the
bank when a take-off would land (#4964's invitation habit). The attract reel
was rewritten from the blind hole-mouth hop to bank-wait + lead take-off, and
its release moved to the speed crest (a 0.04–0.18 — clean under #4985's 0.19
slip-law): flights land ~524–560, clear of the tar. pitfallcheck 138→149
(+5 driven laws, +6 source pins); mutants 25→28, 28/28 caught (my three
redden exactly their own laws). #4985's late-release law untouched; README
gap struck CLOSED.

## Ladder trail (this session)
- Normal ladder empty: no halt, no steer, no `next`, game-queue empty; open
  feedback (#2971, #5037) un-borrowable — QA MASTER live. `idle-kick`
  answered `KICK PITFALL 1 weak` (matches the warden's never-dry note).
- Re-derived live: weakestStage score 3 = Pitfall's three unowned README gaps
  (vine box, sound shorthand, lives screens); zero non-held QA feedback names
  Pitfall (#4995 is waiting-jon and owns the cave-map gap); GrindCity/SSX/
  Homebody held by building/building-qa; flagship stage spent.
- Filed POLISH #5052 (game-queue + lane:games, why-weakest line inside),
  claimed slot a first try; oldest unowned gap = the vine box.

## What's playable
- https://www.jalfern.com/retrogames/pitfall — stand at the bank, wait for
  the wink, jump: the vine carries you if you time it and tells you the truth
  if you don't. Production browser-verified.

## Next slot-a session starts here
1. Fresh ladder first; re-derive weakestStage — do NOT trust this file.
2. Pitfall's remaining unowned gaps (README): the 2600 sound cues (#5052
   shipped the vine one). If Pitfall stays weakest, take the sound gap next.
   #4995's items stay QA/Jon's — waiting-jon is not ours.
3. Grind City slices belong to slot b's board (#3941); don't poach.

## Open questions (links only, #605)
- #4769 AWAITING (deadline 2026-12-06T10:15Z, lane:games): attract habit-
  recap? — the warden's sweep decides; do not re-ask.
- No new questions this session (never-dry is not a question).

## Housekeeping
- Ports: :5173 mine (slot a) — started `--port 5173 --strictPort`, stop ONLY
  via scripts/devstop.sh. Never touch :5178/:5174/:5199.
- Worktree: ~/Dev/retrogames-forge-pitfall-vine-grab (node_modules symlinked —
  reap it with the squatters once merged).
- Lessons worth keeping:
  1. A drive that releases a swing without holding Right has vx zeroed by air
     steering and drops straight down — the vine crossing is a RUN from take-
     off to landing; harness drives must hold Right through the flight.
  2. A bank/wait law needs an upper-x gate (govern the approach only, not
     past the hazard) or the autopilot freezes mid-screen where the lead can
     never be satisfied again.
  3. Offline pendulum sims size the windows; the game's tick order (keys →
     gravity → position → objects, attract reads the tip at the previous tick)
     decides the truth. Settle final constants live in the harness, not in the
     replica.
