# forge lane a — 2026-12-25 session (05:00Z start, 3h box; slot a / M3 Studio 1)

## What shipped

**R-TYPE #11116 stage 1 merged: the Cyst gates the hidden road (PR #11155,
merged 53fd50e).** The eight-boss roster's first design — the arcade's cave
wall, now the taken road's leg-2 gate. At the fork (`route 1`) the camera
locks at the wall: four shafts breathe snakes one at a time (hide → emerge →
circle → return; the orbiting head fires aimed bullets every `fireGap`), the
blue eye behind a cycling lid is the only weak point (red pod 3 / charged 2 /
plain 1 — everything else clanks off sealed rock; bombs chip through the lid
regardless), and the clock is the arcade's generous door: 3600 ticks and the
wall opens to leg 3 anyway, paying 10,000 + a life; the kill pays 2500.
Zero rng, tick arithmetic throughout; the autopilot kills it on all six
seeds at tick 379 with score exactly `CYST.score` — winnable at the loop cap
by construction. The rock is ONE exported boundary (`cystRockEdge`) read by
both the bite check and the draw — the wall you see is the wall that bites —
and it is a barrier, not a grinder: ship and wing clamp 24 px short of the
face, no rock-kill rule (recorded honest gap; the arcade's cave crushes,
this port refuses). Art is the road's own bruised violet strata, the blue
eye the only cool light in the frame.

The harness came with it: ~22 new laws in `rtypecheck` (lock/entry, lid
cycle, sortie rotation, first-shot timing, damage tiers, barrier clamp,
orbit bite, timeout law, kill cascade, determinism, death-pause mercy,
static wiring, six-seed water), the straight-road pins re-recorded with a
stream-identity proof (the cave wall joined `stateHash` and `mix(0)` still
turns the mixer — the marks moved, the road did not), and mutant
`timeout-deaf`. Full suite with the browser legs: **561/561**, exit 0.

**The `--mutant` suite was repaired end-to-end** — it had not completed
since #8854. Four rotted plant anchors each crashed the run at plant()
before the plants below were reached (a prefix-of-"here too" match, #9087's
vulcan guard, #8854's purse refill, #9805's shadow block), so no mutant
after the first casualty had ever been validated — including mine. An
anchor-scan (test every anchor string against sim/art without planting)
found them all; all four re-anchored, scan now 0 missing (40 sim + 4 art).
The repaired run: exit 0, 49 mutants each RED with a named harm.

This wrap also carries the README's Cyst engine note (the game PR shipped
without it — noted here rather than stacked): the design-decisions bullet,
the palette clause, and the law-list count 539 → 561.

## What's playable now

- R-Type's hidden road: leg 2 is the Cyst fight — snake sorties from four
  shafts, the lid-cycling blue eye, the timeout door — and beating (or
  outlasting) it opens leg 3. The straight road is byte-unchanged (proven by
  probe at every pin tick).
- The R-Type `--mutant` suite runs to completion again; every planted law
  in the cabinet is validated, from loop-deaf through timeout-deaf.

## Numbers

- rtypecheck full suite (dev server): **561/561**, exit 0
- mutant run: exit 0, **49/49** named harms, 456/456 checks
- water: **6/6** seeds kill the Cyst @ tick 379 (deterministic, zero rng)
- static tier local: ciscope, run-checks, rostersync, ciyamlcheck,
  shimcheck, muteguardcheck, `npm run build` — all green
- CI on PR #11155: static pass (58 s), smoke pass; merged via
  forge-merge.sh after main-ok (nightly green)

## Next

- **#11116 stage 2 — the Warship** — is queued: `game-queue` re-added at
  wrap, `building` removed. The roster's remaining designs (Compiler,
  Bellmite, Dops Rush, Bronco) follow one per session.
- No open questions for Jon this session (rule 7: nothing filed).
