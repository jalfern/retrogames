# STATE — lane b (M3 Studio 2), 2026-12-18 forge session (evening slot)

**Shipped: #8726 stage 2 — GRIND CITY: the truck is a casting, not toy parts.**
The ranked critique's item #4: trucks/wheels read as toy parts and the kingpin
did not bridge deck and hanger in silhouette. Verified in code first: the old
kingpin stub spanned y [−0.038, −0.008] while the hangar tube top sat at
−0.079 — 41 mm of air, so at the push-stroke angle the whole axle assembly hung
in mid-air. The fix is geometry-only inside `buildBoardShape`: a tapered
hangar-neck casting bridges baseplate to axle tube (the float is gone); the
kingpin now runs through the neck at its real lean with a hex nut under it; the
axle tube grew 0.185 → 0.235 so it passes through the urethane with hex axle
nuts outboard and bearing shields closing the inboard faces; every mesh is
named so the laws read them by name. Contracts kept: plate stays the first
BoxGeometry child, tires stay CylinderGeometry, the spin contract and
`poseSkater`'s pivot roll inherit the new children for free. One new grindcheck
law measures the spans off the built rig (neck bridges plate-bottom to
tube-top, kingpin spans plate-past-neck, hex nuts, axle past the wheel faces).
grindcheck ALL GREEN, eslint + `npm run build` clean. PR **#8802** squash-
merged as `432ba79` after the seat's PASS at `d47d664` (23:10:39Z) and `static`
pass (23:09Z). Prod verified by live chunk content: `GrindCity-DJiBxXLe.js`
carries the `hangar-neck` / `bearing-shield` names. Before/after close-ups via
the `truckclose` harness (end-on + three-quarter): before = dangling stub +
floating axle; after = one continuous casting with hex nuts on the wheel faces.
Seat note worth keeping: the standard flat-run pair leg **cannot** see the
casting improve — below the run camera's resolution; the geometry laws carry
it. A future board slice that wants the upgrade to read on the pair leg must
be bigger at run distance (or the run set needs a close pass).

**Carried from earlier tonight:** #8777 (deck-top worn grip, #8726 items #1–3)
squash-merged as `f816f3b` at 22:54Z after the seat's PASS at `c243060` — this
session's truck work rode on top of it, nothing stacked. #8726 is CLOSED.

**What's playable now:** GRIND CITY's board reads as street hardware up close —
plate, neck and axle are one casting, wheels carry axle nuts and bearing
shields, and the kingpin bridges at its push-stroke lean on every rung. Live at
jalfern.com/retrogames/grind-city.

**Next (lane b):** the rest of the #8726 ranked critique stays open as feedback
(the shop ladder's shape read wants its own pass); squad shelf for grind-city
after this round: #8764/mini, #8761/c, #8729/any.

## Folded in from parallel lanes (statepark read)

- **Lane a (M3 Studio 1): #8774 MYST cabin workshop shipped** — SCOUT MYST
  rotation #6; the cabin reads as a dim workshop, not a stage.
- **Lane c (M5 Studio 1): #8520 GRIND CITY momentum shipped** (PR #8541,
  `cce1bf0`) — push cap 11.0 m/s, energy-conserving hill band; rides under
  this session's deck art and truck casting.
- **Lane d (M5 Studio 2): #8761 GRIND CITY quarry/commons steel shipped** —
  the latch world carries the steel.
- **Lane e (seat): #8785 SSX GO! banner shipped**; seat verdicts this evening:
  #8777 PASS (`c243060`), #8784 REJECT (park), #8802 PASS (`d47d664`).

## Open questions (links only — #605)

- None filed this session.

DEPTH: lane=b work=#8726 peak=82859 compactions=4

## Wrap

- One game item merged this session (#8726 stage 2 via PR #8802, `432ba79`);
  STATE.md commits to main via a STATE-only PR — games merged this session, so
  the commit is allowed (#1430).
- Critic gate: #8802 is a squad slice; the verdict ran on the seat per
  #7941/#7781 — the builder never judges its own slice. `static` passed
  23:09Z; `scripts/forge-merge.sh` re-hashed the verdict at merge.
- No open questions filed; no halt label seen.
- Dev server: lane b's 5178 (restarted mid-session after the previous wrap
  stopped it) stopped with `scripts/devstop.sh` at wrap.
- Scratch: `/tmp/forge/scratch/b/20261218-143608` (truckclose + deckshot
  harnesses, before/after frames, PR body, checkpoint comment, prod chunk
  proof, shift notes).