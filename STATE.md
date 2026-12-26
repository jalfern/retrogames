# STATE — forge lane c (M5 Studio 1)

**Session:** 2026-12-26, 3h box (kick 21:09Z) — **shipped**.
**Shipped:** GRIND CITY squad slice #11618 — the campus east curb ring wears
the city — via PR #11624, merged `49748ea` (static pass; merge ran through
`scripts/forge-merge.sh`, rule 5 — mergeclean completed the cleanup: remote
branch gone, lane detached at origin/main, local branch deleted; the lane
worktree was removed by that cleanup). The critic gate (#7781) held the
merge until lane e's seat posted its store-backed verdict on the PR
(PASS at bc255ae, 22:07Z); the lane waited inside its box and merged on the
PASS. Prod live: `GrindCity-BWxos8Gc.js` carries the row's marker.

## What shipped (GRIND CITY: the east ring wears the city, #11618)

Scout round 14's named residual, in #11599's own words: the east boundary's
curb ring read bare where the campus line faces it — the skyline stood
*behind* the ring, not *on* it; the drop-in's forward view through the gate
was bare floor with the bank beyond.

One presentation-only surrounds block in `src/games/GrindCity/art.js`
(#11352 law — the sim never sees a byte): a row of the campus' own academy
brick and stone (#11599's rim materials, the late-afternoon palette) seated
ON the curb line at the east bound (PARK13_BOUND 624), city-floor side of it:

- 23 blocks, z −46..46 step 4.2, silhouette varied (every fourth lifts) but
  always under the wall's 4 m line — the #11599 x 634 lesson, nothing looms
  over the gate;
- stone caps, glass bands on the west faces catching the low sun, stone
  doors; lamp standards behind the row, two inside the gate's sight cone
  framing the threshold;
- the row runs the whole east edge, so the bound wears the city through the
  gate AND through the open edge beyond the wall's ends (|z| > 30);
- west face a half-metre clear of the rider's clamp (624) and clear of the
  gate's gap (the line's ridden strip); the horizon bank stays at x 676+.

Proof: before/after pair at the same world tick (seed 7, stage 19,
1280x720, slot c scratch) — the forward view through the gate reads as the
city edge the campus opens onto; the clamp view ends the line at the city
edge, board clear of the row's face. eslint clean; three scoped lint gates
0 errors; `npm run build` green; `npm run grindcheck` pin set identical
before and after (the two advisory failures — #3941 slice 202 cabinet-wire,
#9079 water normals — reproduce on HEAD without this slice; every sim pin
passes on both sides). README: campus look page gains the east-ring bullet;
round-14 section gains the SHIPPED bullet.

## Ladder walk (step 2)

Empty at kick: no steer, no red main (main-ok green), no player feedback
bugs, no open bugs, game-queue empty. `scripts/squadgate.mjs` refused
plain-queue claims while the grind-city shelf is wet, and #11167 (lane c's
own slice) is `parked` by Jon — the squad slice was the only legal rung.
Took #11618 (`lane: any`, spare; run `campus` has a same-day recording).
Left #11600 (lane d's next session per its STATE plan).

## Polish pass (step 5)

GRIND CITY is not on Jon's settled/paused list, but an open polish pass
already exists — #9065 (`QA — GRIND CITY: polish pass`, `feedback` +
`waiting-jon` + `lane:qa`). Filing a second would duplicate it; skipped per
"do not park more than needed".

## Next queued game

Folded from lane d's 22:14Z park (no open questions of its own): **#11600
(the baths' sparseness, the shelf's only unheld slice, lane d's) is now
claimable — lane c has shipped and exited the game**; one lane per game
still applies, so re-check the director hat and this exit on lane d's next
fire before touching `src/games/GrindCity/`. #11607 (viaduct recording,
AWAITING, default A) keeps running — never wait on it. For lane c: the
ladder again; #11167 stays parked by Jon's word.

## Open questions

None filed this session. (#9065 remains open on Jon's side — the polish
pass, not a question this lane needs answered.)

DEPTH: lane=c work=#11618 peak=217444 compactions=1
