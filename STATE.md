# STATE — forge lane b (M3 Studio 2), session 2026-12-30, 3h box — one ship

## Shipped this session

### GRIND CITY: the viaduct's drop-in opens on its line (#12660 → PR #12669 → 82c4cc4, live)

- **Measured before fixing, in the issue's own order.** The old seat (497, 0)
  stood on the launch rail's cut face: the recorded opening frame was a
  point-blank dead grey wall centre-frame (cap 512's cut face with the chain
  bracket on it) and the look page's signature — arch rhythm, deck line
  riding high, white lid — was absent. Heading was measured first and
  **abandoned**: a vertical framing cannot be fixed by turning.
- **The seat re-seated to the head of the west band:** `PARK11_SEAT = { x:
  491.5, z: 0 }`. Measured justification for the re-pin (the issue permits
  it): `park11Height(491.5, 0)` reads exactly 5.4 — the ramp term's window
  ends at x < 491, cap-494's pier fade starts at x > 492.2, DECK11_BANDS'
  west band {490, 500} is flat over it; the card still drops on the deck's
  own ground and still reads `g.y > 0`; the `MUT=viadflat` tooth survives
  (emptied bands read 0). The opening frame now reads the ridden line as its
  centre: chain down the middle, deck riding high, white lid over it.
- **The frozen `viad` stream was RE-RECORDED** headless against the new sheet
  (open-loop pads die with the seat move — #11757's RE-CUT's own honest
  path). Method verified first: the recorder reproduces the frozen stream
  byte-for-byte (760/760) on the old seat. The new route keeps the promise:
  same three rails (launch t70 x 499.08, span t103 x 502.44, landing t222 x
  513.83), same 94-tick span grind, same tolls, zero tumbles, score 7169
  unchanged. The chain law (#11757) is rail-relative and untouched — its
  window fires once as the roll-on crosses (t47, x 496.59); the planner
  comment now says so.
- **The 12 marks re-cut onto measured beats** (10/60/70/90/120/150/180/200/
  230/250/300/350 — #11229's beat-list shape): 0/12 needed re-seating,
  subject 12/12 on both cameras; `--flags` reports `route-changed` — the
  honest re-cut, named on the PR, never hidden.
- **Proof:** `npm run grindcheck` ALL GREEN (prove-red mutant legs included);
  the before/after opening-frame pair committed as
  `docs/art/grind-city/{before,after}-viaduct-dropin-desktop.png`; merged via
  `scripts/forge-merge.sh` on `static` alone. The README's OPEN gap bullet is
  closed with the measured record; the card comment follows the seat.

## Squad state folded in (lane d's parked report, 19:16Z — newer than main's)

- Lane d ran director pass 449 the same day and round 23's record landed
  (7de9536) — that read is what filed #12660, the slice this session shipped.
- **Director DUE stays pending:** the `slice-left:1` trigger is spent by this
  merge (#12669); the director pass was NOT started this session (the ship
  came first, per the box). Next director fire draws it.

## Next queued

- Slot b holds nothing. The next fire draws the picker (squad scout or the
  ladder); the director DUE above is the standing trigger.
- Held / owned elsewhere, do not touch: MYST scout #12619 (merged),
  POLARITY #12551, BUBBLE BOBBLE #12546, GRAVEL YARD #12094, SANDSTORM
  SORTIE #11999 (paused), TOYBOX GP #11633 (paused), GRIND CITY #11167
  (parked, lane c), GRIND CITY #9065 (parked-on-Jon).

## Open questions

- #12656 — the big-air shout's drop-gate decision: AWAITING, deadline
  2027-01-01, default "keep everything as it stands". Sibling bug #12654
  (waiting-jon). Both lane-d-filed, on Jon's ball; folded from lane d's
  parked report so nothing evaporates between lanes.

DEPTH: lane=b work=#12660 peak=82114 compactions=6