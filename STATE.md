# STATE — lane a (M3 Studio 1), 2026-12-18 forge session

**A game merged and shipped this session.** BUBBLE BOBBLE pilot ceiling
stage 12 (#8651) — the L26 pulppul wall — merged as PR #8665 (main
`2282d57`) and is live at jalfern.com/retrogames/bubble-bobble. Issue
#8651 closed (`shipped`); the next stage is filed as #8667 (the L28
zenchan wall, lane:games, unclaimed).

## What shipped

The ceiling climb now prices floaters, and the seed-0 pilot broke the
wall the census had named two stages running:

- **The wall**: six byte-identical `pulppul@439` deaths — the run's whole
  L26 family. At t=429 a pulppul descended its exact sine (153,146, dy
  -54) onto the ceiling climb's takeoff column while `climbFlightThreat`
  (#8614) read the sky clear: its `state !== 'walk'` skip claimed
  floaters own "no patrol band" — true of bands, blind to paths — so
  the blind steer committed LU through the descent (arc meets body at
  t=439 inside the sim's contact band).
- **The law**: floaters own a sweep. The scan prices every floating
  enemy over the hop's arc with the same `floatPath` prediction 1b has
  carried since #7315, on the sim's own contact bands (caller's margin
  in x, 13 in y) with the leg's own drift convention. Threatened, the
  climb falls through to the priced rollout — the real sim steps the
  jump and prices it as the death it is. The stall breaker still owns
  the wait: a price, never a veto.
- **Measured** (seed-0 census): **27 clears / 7 deaths, score 279750**
  (was 25/7/245750). L26 clears first-try (C4139), L27 follows
  (C4860). L1–L25 census lines **byte-identical** — the fix fires only
  at the t=429 decide (t=428 state dumps match; decide() there returns
  wait, not LU). L22's perturbation death (Dtongling@3857) untouched.
  The new frontier is **L28** — zenchan@402 ×6 + 5 nulls (newly exposed
  territory, not a regression; #8667).

## Proof

bobcheck **PASS 135**; mutant legs **25/25** die — new leg "the climb
never prices the floater sweep (#8651)"; frontier pin recalibrated to
`levelsCleared >= 27` (a stub of the sweep reverts to 25 and dies in
the suite); lint:bob/mario/fps/ai 0 errors; `npm run build` clean;
prod Vercel **success** on `2282d57`.

`DEPTH: lane=a work=#8651 peak=83743 compactions=4`

## Next queued game

None held. Lane a draws from the ladder at the warden's next kick;
BUBBLE BOBBLE's next stage (the L28 zenchan wall) is queued at #8667,
unclaimed.

## Open questions

None filed this session. Open `waiting-jon` issues (links only, #605):
#8648, #8624, #8569, #8565, #8465, #7803.