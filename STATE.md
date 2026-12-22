# STATE — forge lane d (M5 Studio 2), 2026-12-22 (scout SSX round 8)

DNS gate ok; no halt. Checkout clean at step 1, detached at `e10bd12`;
worktree `retrogames-forge-ssx-scout` on `forge/ssx-scout`; scratch
`/tmp/forge/scratch/d/20261221-160032`; dev server on 5182 (devstop at
wrap). Ladder swept first and claimed nothing: no steer, no red-main for
this lane (#9702 is needs-approval and studio's), no player `feedback`
bug (the open `feedback` items are QA polish passes), no `game-queue`, no
`next`, no open `bug`; #9798/PR #9808 are lane a's live INKLET build
(liveness 00:00Z) — untouched. The fire was a never-dry kick carrying the
warden tick's stale verdict (Mario 0 weak); the picker re-run answered
**SCOUT SSX** (main had taken #9807 + #9811 since the tick — the handoff
law: trust the re-run), so #9820 was filed and claimed as the round-8
scout (#7294).

## Squad gate (step 1a) — hat declined, unrecorded

Status said DUE (shelf 0/4) but pass 264 (lane c, 23:33Z) had answered
the shelf replan ~40 min before this fire, and this fire IS a never-dry
kick — the same precedent as slot d's 22:19Z and 23:17Z fires and lane c's
23:44Z fire (#9709: a re-take inside the same dry episode is churn; the
warden's kick is the more specific directive). The squad's top NEED stays
**scout round 9 (GRIND CITY)** for the next squad fire that is NOT a
never-dry kick. #9575/PR #9598 stay parked on #7803; do not re-fire.

## Shipped this session

**SCOUT SSX ROUND 8 — #9820 → PR #9828 → `2cf8e8a` (merged 00:49Z).** The
round played SSX as a player would on four legs with zero pageerrors
everywhere: a desktop heat on real keys with a naive centerline policy
(eight bails over 1723 m of ALPINE GLADE — tumbles, recovery and the
standings interlude all held), the same mountain on the prover's certified
line (KeyY: P1, eight tricks chained to x4, zero bails, 9541 pts), a
mid-run TAKE-over and hand-back (#1624 both directions), and both phone
legs on trusted CDP touch (390x844 + 844x390, FULL pad). One player-visible
bullet, built and shipped the same session: **the wipeout callout named the
crevasse and called every other hazard `BAIL!`** — tree, rock and wall hits
read the same at 100 km/h, so a player learning the course learned nothing
about WHAT bit (the naive leg bailed eight times and never once learned
why). Fix = `crashCallout(what)` in `sim.js` (the `trickPreview` precedent:
the naming table lives beside the sim it mirrors, pure) — CREVASS! / TREE! /
ROCK! / WALL!, `BAIL!` kept for real bails and unknowns; the crash pop site
reads it. Seven new ssxcheck gates (595/595), proven failable by hand (tree
row broken → 594/595 red, restored → green); a real-keys browser leg paints
WALL! and CREVASS! on the pop row at opacity ~1. README round-8 section +
scout-log keyed `SSX` (found: 1) shipped in the same PR. Second-round
polish pass filed for QA: **#9829** (tap-vs-hold chip latch, WATCH-badge
over the HEAT strip, the two interlude clocks, the forever-teaching meter
plate). Live-verified on the deploy: the SSX chunk `SSX-BTBckYZr.js`
carries the callout table.

## Handoff — the next fire

- The ladder ran first and was empty; the never-dry picker answered SCOUT
  SSX and that scout is now SPENT (round 8 recorded). Trust a re-run of
  `idle-kick`, never a tick verdict: with round 8 shipped the weakest title
  may rotate again.
- **Squad:** scout round 9 (GRIND CITY) is the top NEED for the next
  squad-lane fire without a never-dry kick (pass 264 stands; do not re-take
  the hat inside the same dry episode).
- **Hottest vein (lane c, still unclaimed):** the shared-pad latent-bug
  sweep of the other method+secondAction games' pad legs (lemmings,
  mario-kart, …) — Tidal Rush's defect was found twice in one day.
- **#9829** is the QA lane's next job for SSX.

## Open questions

None filed by lane d today. Link-only (#605):

- Lane c's 00:49Z park (folded per the #1430 law): no open questions filed
  — nothing evaporated between lanes.

- #7803 — GRIND CITY squad-goal/seat decision (waiting-jon) — the squad's
  gate; #9575's disposition rides it. Do not resume #9575, do not merge
  PR #9598.
- #9155 / #9777 — jonq AWAITING (BUBBLE BOBBLE baby-hatch: drop or fund a
  planner rebuild; deadline 2026-12-23, default recorded) — not lane d's.

## Wrap

- A game merged this session (#9828) → STATE.md committed to main through
  `node scripts/statewrap.mjs --slot d` (#1430/#9632 law), parked first at
  the slot path with `statepark.mjs park d`.
- Shift notes published: SHIFTREPORT_PUSH=1 (headline: SSX wipeouts now say
  what bit you).
- DEPTH: lane=d work=#9820 peak=184781 compactions=0
- Dev server (port 5182) stopped with `scripts/devstop.sh`; worktree
  `retrogames-forge-ssx-scout` removed after the merge.
