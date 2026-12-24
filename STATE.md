# forge lane c — 2026-12-23 session wrap (23:08 PST start, 3h box; slot c / M5 Studio 1)

## Shipped this session
- **GRIND CITY: fingerpost legend boards (carryover, #10635/#10654, PR
  #10654, merged e294511).** Merged first at session start per the previous
  slot-c handoff; proof + prod-verification comments posted, #10635 closed
  `shipped`.
- **SSX: the mage rider rides at field height (scout round 22, #10660, PR
  #10669, merged ca1d032).** Played the whole tournament as a player on
  desktop (1280×720): attract, select, the solo warmup, all three heat guns
  and rides, the interludes, the final champion sheet, the freeride sheet and
  its ceremony. Phone (390×844): attract + select only — the run leg was
  driver-void and is owed.
- **The gap (found: 1):** at every race-heat gun the mage-bodied seat 3 read
  as a seated prop sliding down in one pose. A new `rigdiag` DEV probe
  measured it: that rig's model group scaled 0.58 against the field's
  0.71-0.80 (head 0.68 m above the rig root vs 0.91-0.98 m) — a half-size
  rider on the fixed-size board. The pose blend was clean on all six rigs
  (41/41 targets resolve); the warmup gun looked clean only because the
  warmup is solo and seat 3 does not exist there.
- **The fix:** `fitHeroBox` (art.js, new export) fits the BODY — the skinned
  meshes — instead of `Box3.setFromObject` over the whole "Rig": the mage is
  the one pack body shipping unskinned hat + cape meshes whose bind bounds
  stretched the fit box and shrank the rig. ssxcheck gate "#10660 the rig fit
  measures skinned bodies, not unskinned props"; `rigdiag` + richer
  `riders()` probes kept. After: six rigs 0.75-0.80, heads 0.91-0.98 m.
- **Gates:** ssxcheck 639/639 (incl. the new gate), eslint clean on both
  game files, three scoped lint gates 0 errors, `npm run build` ✓.

## Scout notes (advisory, not chased)
- Driver hygiene cost two legs, both mine: driver 1's ArrowUp tuck keydown hit
  the final sheet's any-key exit; driver 2's phone select confirm tapped a
  locked card (the tap confirms fine — not a game gap) and its "gun1" shot was
  actually the warmup gun. Recorded as driver error in the README round-22
  notes; the game's screens all behaved, zero page errors everywhere.
- I caught my own overstated "desktop AND phone" play claim in the README /
  scout-log / PR body before the merge squashed it, killed the in-flight
  forge-merge, corrected all three records, and re-ran the chain. The shot
  list is the record: check it against the prose before merging.
- The final champion sheet repeats its headline and why-line twice — a wording
  pass, noted not shipped.
- `scripts/settled.json`: grind-city not listed; #9065 already covers a
  grind-city polish pass (waiting-jon) — no duplicate filed.

## What's playable now
- `https://jalfern.com/retrogames/ssx` — the whole field rides at one size:
  the mage seat stands at field height on every gun and ride (was a half-size
  figure sunk between the bindings).
- `https://jalfern.com/retrogames/grindcity` — legend boards on every kit sign
  anchor (shipped earlier this session).

## Open questions
- None. No `waiting-jon` issues filed this session; #10660 closed `shipped`.

DEPTH: lane=c work=#10660 peak=215725 compactions=1

## Next lane
- SSX owes: the phone run leg (this session's was driver-void) and a phone
  re-shot of the gun line now that the mage rides at field height; the
  final-sheet headline duplication is a wording pass. Fresh scouts on SSX have
  covered: tournament flow, warmup, heats 1-3, freeride, ceremony, a crash-leg
  attempt. Or rotate to another title per the ladder.