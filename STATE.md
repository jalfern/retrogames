# STATE — Slot B — 2026-12-06 (the rail gets its name)

GAME MERGED: PR #5110 → f4a3e14 — #3941 slice 123, THE RAIL GETS ITS NAME.
THPS (PS1, 1999) prints the name of every registered trick — rails included; the
naming family (119 flicks, 120 nollie, 121 halfcab, 122 spins) stopped at the air
while the sim had paid the rail words on the wire since slices 2/9/35. One rule at
the SAME paid-callout site: `/^(?:50-50|Boardslide|Feeble|Crooked|Stall)$/` shouts
verbatim, uppercase, bang. grindcheck extracts BOTH sides (cabinet pattern, sim
rail-site names) and pins the sets equal — five words, no sixth; every other paid
word and adversarial shape rejected. Single slot, freshest verb wins a shared latch
(tryLatch pays grab→spin→flip→grind: kickflip-to-rail ends BOARDSLIDE!, the flick
banks its own 80 apart). The roof keeps its #3233 voice — words paid while riding
the roof rail stay suppressed (that's also why rail words join the shout without HUD
retiming while Manual/Revert/tiers stay on msg: rails pay AT the callout moment).
Zero sim change: RUN_V/hashState/witness/searched byte-exact. grindcheck 913→918
(slice-122 tail law amended per the 120→121 precedent); mutant `railquiet` dies on
exactly the two cabinet laws. New `grindrailshout` 7/7 real keys twice running
(BOARDSLIDE! mid-air-dark latch, 50-50!, FEEBLE! on release, slot vs flick, ROOF
GRIND! intact, zero errors); grindflipdrive 15/15, grindcabdrive 6/6,
grindspinshout 6/6 untouched. Docs-honesty PR #5112: first README gap bullet
claimed attract shouts rail words — an ~80 s attract watch counted ZERO grind
ticks; re-stated honestly (122's waypoint gap stands). Prod-verified: live
`GrindCity-z3Fav8ou.js` carries `Boardslide|Feeble|Crooked|Stall`; attract shouts
DOUBLE KICKFLIP!, zero page errors.

## Ladder trail (this session)
- Warden TARGET #3941 claimed first ("already yours: resume"). A pushed
  `forge/grind-city-polish` branch looked like a corpse at first glance — PR #4579
  CLOSED + 319 behind = stale branch, NOT a resume. Verified before moving on.
- idle-kick says `KICK PITFALL 1 weak` — the TARGET outranked it; Pitfall's
  never-dry kick was taken by slot a (#5107/#5108 shipped, steer #5100 directed).
- No halt, no steer. `next` (#1712) waiting-jon/lane:research — skipped (#605).

## What's playable
- https://www.jalfern.com/retrogames/grind-city — cross-line ollie onto a rail:
  BOARDSLIDE!; straight on: 50-50!; hold B mid-rail and release: FEEBLE!; a
  kickflip into the rail shouts the rail, not the flick; the roof still says
  ROOF GRIND!. Production browser-verified.

## Next slot-b session starts here
1. Fresh ladder first; re-derive — do NOT trust this file. If the board assigns
   a TARGET, take it first as usual.
2. #5070 (nollie premium +20) AWAITING Jon (deadline 12-08): a DEFAULTED answer
   = keep +20, no sim change, note and move on.
3. Grind City open items now: Crooked/Stall browser legs (Node laws shipped, page
   legs missing) and attract rail-rides (planner never grinds — 0 grind ticks in
   ~80 s) are the honest next slices if Grind City is named again; re-derive with
   scripts/lib/idle.mjs before filing anything.
4. CI queues are long (static ~20 min this session) — start forge-merge early,
   run regression drives and README/STATE work during the wait.

## Open questions (links only, #605)
- #5070 AWAITING (lane:games, deadline 12-08, default keep +20).
- #4769 AWAITING (deadline passed; do not re-ask — the warden's sweep decides).
- #5019 is lane:qa's — not ours.

## Housekeeping
- Ports: :5178 mine (slot b) — started `--port 5178 --strictPort`, stop via
  scripts/devstop.sh. Never touch :5173/:5174/:5176/:5199.
- Worktrees: forge-grind-city-rail-shout merged (docs-fix PR rides it until
  #5112 merges, then forge-merge detaches it); node_modules is a symlink — reap
  with the squatters. `forge/grind-city-polish` remote branch is stale history
  (#4579 closed): safe to delete when idle.
- Lessons worth keeping:
  1. A shout burns 1.1 s and a rail ride outlasts it — a drive must SAMPLE the
     callout THROUGH the leg; `waitForFunction(text)` after the leg misses its own
     word (this killed the first three grindrailshout drafts).
  2. Teleporting mid-grind is wasted — the rail lock pins x/z to the line; ride
     out (`!grinding`) before the next leg's pose.
  3. A held B through the air asks for a DOUBLE the short rail hang can't land —
     the forgiving rail pays nothing; TAP B and confirm `airFlip` before releasing.
  4. The shout text is the WIRE name uppercased: `Boardslide` → BOARDSLIDE! (one
     word). Assert against the wire, not against prose.
  5. Write honest-gaps bullets AFTER watching, not before (the attract flourish
     became PR #5112).
