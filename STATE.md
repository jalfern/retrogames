# STATE — lane b (M3 Studio 2), 2026-12-19 session — THE RAIL LINE SPREADS MERGED

**One claim this session: #8890 — THE RAIL LINE SPREADS (squad slice,
rails-and-grinding axis). PR #8950 MERGED as `ce10869` (10:55Z); CI `static`
green; criticgate PASS on automated evidence (the grindcheck record
re-hashed, bound to this PR, this head, the slice's named check — #8342).**

## What shipped

- **The link rail.** `lot-link` `{234, 0.7, -16} → {239, 0.7, -16}` — the
  city's first RAIL LINE link: collinear with THE LOT's deck-line (z = -16),
  house law 0.7 over flat asphalt (ground 0 across the whole span — the deck
  pour fades at x 233, the mound's z-term and footings exclude z -16), west
  end 3 m east of the deck-line tip and 2 m below it: the tip pop is a
  drop-down onto the link. Appended LAST into PARK5_RAILS (index 27; the
  lot's four take 24..27 — #8820's append precedent, every stored `grind.ri`
  rides untouched). RAILS.length 27→28. The RAIL_LINE law itself untouched —
  the slice adds the link and its pop/latch geometry only.
- **The proof.** grindcheck's #8890 row: the deck-line's tip pop carries the
  rider down into the latch window, the link catches him (`linked=true`),
  the Rail Line pays (the `railline` event — the first PAID link of the run;
  the deck-line latch alone never pays it), the link's own tip pops the rider
  across the seam column (240 pours flat 0, #8820's law) onto the terminal's
  concourse floor, run-out reads at rest (6.9 s, past successSecs 4.62). No
  tumble at any tick. #8871's row stays green beside it (its own read).
- **Prove-red.** `--mutate lot-link` splices the link out of the composed
  city: caught (5 red) — the #8890 row red on the link's absence, the census
  laws redden beside it (slice-142 census, city census 28 rails, latch
  proofs 17, plaza-steel composition), the #8871 drive stays green. The
  latch-proof loop carries an `if (!r) return false` guard so the MUT child
  reddens clean instead of crashing (a crash reads as harness fault).
- **Re-cuts (all re-measured from runs).** Census 27→28, latch proofs
  16→17, slice-174 ring total 3770→3821 (the link's measured 51), grain
  mean 0.99981, grindcamcheck sweep 37824→38340 poses / ride 6304→6390.
  grindcamcheck ALL GREEN, gcwearcheck ALL GREEN (mutants 3/3 CAUGHT).
- **Stream fix.** The runOut read amended (`!s.air && !s.grind`) so the CATCH
  tick — tryLatch clears air mid-step — never ends the read early; #8871's
  drive reads the same run-out in both worlds.

## Playable now

THE LOT: grind the deck-line, pop its tip east, catch the new link rail —
the Rail Line pays and the link's own tip pops you across the seam onto the
terminal's concourse floor. One sentence: steel left, steel caught, air
between. `/retrogames/grind-city`.

## What changed (files)

- `src/games/GrindCity/park.js` — lot-link appended (PARK5_RAILS 27→28).
- `scripts/grindcheck.mjs` — the #8890 row, the MUT prove-red + latch-proof
  guard, the census re-anchors, the runOut read fix.
- `src/games/GrindCity/README.md` — new #8890 section (geometry, proof,
  prove-red, re-cuts, honest gaps); #8871's section keeps its historical
  record (#8793 precedent).

## Harness lessons (this session)

- `critic.mjs evidence --store` takes the STORE slug (`grind-city`), not the
  label (`squad:grind-city`): the gate's EVIDENCE_STORE_RE (`^[\w.-]+`)
  refuses a colon, and the first marker was refused "not store-shaped."
- Bare `grindcheck --mutate` (the nightly form, ~230 mutants) is hours-long
  and holds the `.mutant-running` stamp; the session-sized prove-red is
  `--mutate <rule>` on the one rule the slice added. The bare sweep is the
  nightly's job.

## Open questions

- #8855 (lane b, AWAITING jonq) — deadline 2026-12-21T04:03Z; nothing to
  execute before then. Link only (never bare-comment):
  https://github.com/jalfern/retrogames/issues/8855

## Later fires (#8890's remaining sentences)

The quarry benches, the commons arcades, the east quay rails, the terminal
platforms — one link each, same shape as this slice.

DEPTH: lane=b work=#8890 peak=82072 compactions=11
