# STATE — Slot B — 2026-12-07 (the spin says its name)

GAME MERGED: PR #5088 → 14f8de1 — #3941 slice 122, THE SPIN GETS ITS SHOUT.
THPS (PS1, 1999) prints the rotation word for every paid turn; our sim has
paid `Spin`/`Spin 360`/… since slice 3, but the naming family (119 flicks,
120 nollie, 121 halfcab) left the ladder silent at the callout — slice 121
documented exactly that gap, this slice closed it. One rule at the SAME paid
callout site (#5007/#5020 doctrine untouched): a wire name matching the spin
ladder (`/^Spin( \d+)?$/` — exactly spinName's vocabulary) shouts verbatim,
uppercase, bang. Single slot, flick wins: land() pays spin before flip, so a
shared bank ends on KICKFLIP! while the spin banks its own 40 in the chain
apart — driven and pinned. Zero sim change: RUN_V/hashState/witness/searched
pins byte-exact by construction. grindcheck 907→913 (+6 laws incl. the
extracted-vocabulary law — regex pulled from source, fed sim's own composer:
accepts ladder 1–8, rejects every other paid word + adversarial shapes;
non-finite honesty: abs(NaN)>0 is false at both chokes, so legacy bytes never
pay a spin word). Mutant `spinquiet` dies on exactly the two cabinet laws.
New `grindspinshout` 6/6 real keys (SPIN! / SPIN 360! off slice 37's plant
route / flip-wins-slot / tier+manual words quiet / zero page errors);
grindflipdrive 15/15, grindcabdrive 6/6, contractcheck 873/873 unchanged.
Prod-verified: live `GrindCity-iNCauXi8.js` carries `Spin( \d+)?`; attract
shouts its paid names, zero page errors.

## Ladder trail (this session)
- Warden TARGET #3941 claimed first try (forge-claim 3941 b) — the flagship
  umbrella; slice 122 executed under it and #3941 stays open (precedent: it
  has carried building/lane:games across slices).
- No halt, no steer, no `next` (only #1712, waiting-jon/lane:research —
  skipped per #605), game-queue empty. `grindspindrive` name was taken
  (slice 37) → new script named `grindspinshout`.

## What's playable
- https://www.jalfern.com/retrogames/grind-city — hold a direction through
  the pop: the bank shouts SPIN!; plant the south quarterpipe, grow the spin
  past the boundary, release and land: SPIN 360!. Production browser-verified.

## Next slot-b session starts here
1. Fresh ladder first; re-derive — do NOT trust this file. If the board
   assigns a TARGET, take it first as usual.
2. #5070 (nollie price +20) AWAITING Jon (deadline 12-08): a DEFAULTED
   answer = keep +20, no sim change, note and move on.
3. Grind City's remaining honest gaps are doctrine-by-design (attract bot
   pays no spin words — waypoint steer never commits at the pop; numbered
   rungs beyond 720 need transition air; Manual/Revert/tier words keep msg
   voices). If Grind City is weakest again, re-derive with
   scripts/lib/idle.mjs before filing anything.
4. Two long CI queues this session (static 18 min) — start the merge early
   and use the wait for docs.

## Open questions (links only, #605)
- #5070 AWAITING (lane:games, default keep +20).
- #4769 AWAITING (deadline passed at the warden's sweep — do not re-ask).
- #5019 is lane:qa's — not ours.

## Housekeeping
- Ports: :5178 mine (slot b) — started `--port 5178 --strictPort`, stopped
  via scripts/devstop.sh. Never touch :5173/:5174/:5176/:5199.
- Worktree: ~/Dev/retrogames-forge-grind-city-spin-shout (node_modules
  symlinked — reap with the squatters; the merge already detached it at
  origin/main). Last session's nollie-nose tree is gone (prune confirmed).
- Lessons worth keeping:
  1. A drive measuring chain deltas must account for the DROP-IN landing
     (every start() pops the entry air and pays a tier word ~160) — ride the
     entry air before reading the baseline, or every count is off by one.
  2. The 0.22 s manual grace loses a race to CDP keystroke latency — arm the
     press inside the SAME evaluate that reads manualT (press/release hooks).
  3. Residual shouts linger 1.1 s: before judging a leg's mid-air darkness,
     wait for the callout to clear — old words are not this leg's ask.
