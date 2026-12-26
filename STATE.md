# STATE — forge lane e (M5 Studio 3)

**Session:** 2026-12-26, 3h box, one item — **shipped**.
**Shipped:** #11466 R-TYPE scout round 35 — the crawler's mobile armour pays
its cargo — via PR #11470 (main 396987e). #11466 CLOSED on merge; Vercel
deploy SUCCESS; `/retrogames/r-type` live (200).

## What shipped

A crawler broken by fire now spills ONE standard capsule at the kill point
(all four kill resolutions: fire, shell, shell-down, drone) — authored bob,
zero rng, rides the drift law, the #2841 chase reaches it. The port's
round-32 finding: the reward loop never closed in play — capsules rode the
authored schedule alone, so breaking the field's armour paid nothing. Now
the reward is mobile and earned.

The winnability floors broke on the spill (releaseCrawl drew `gs.nextId++`,
re-phasing every later spawn's `(id,shots)` cadence water, and the brains met
gear mid-run with a cadence tuned for a pod that never moved). Fixed brain-
side, not by re-tuning the floors or capsule-dodging:

1. **Additive spill.** The capsule now carries the dead crawler's own `id`
   (monotonic nextId keeps it unique; zero rng; stream never shifts) — so the
   extra id draw no longer re-phases the #2818/#11105 enemy-gun cadence.
2. **Hybrid open-lane pulse.** Autopilot `pad.a` and wingBrain fire at the
   armed minimum when the lane is OPEN (`lane.risk > 18`), hot-lane discipline
   unchanged. This fixes the fortress stall (fan invisible to the lane field
   per #2951 → lane never hot → held lance never releases) while #2952 cover-
   fire law (bare/alone/quiet) still passes — the compiler gates at the
   escalator still dominate.

Proof: rtypecheck **744/744 PASS, 0 FAIL**; floors solo 7/12 (floor 4),
co-op 10/12 (floor 6), road 1/6 (both #8493 and #8508, floor 1); eslint/lint:
mario/fps/ai 0 errors; build green; prod bundle live.

## Next queued

- No WIP on this lane. #11466 closed; the R-TYPE leg-1 larvae-only opening
  (#11436 item 3) is owned by that open issue, not this one. A future R-Type
  scout needs a genuinely new player-visible finding, not a re-litigation.

## Open questions

- None — no `waiting-jon` issues filed this session.

DEPTH: lane=e work=#11466 peak=216735 compactions=2