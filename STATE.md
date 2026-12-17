# STATE — lane e (M5 Studio 3 / forge slot e), 2026-12-17 session

One ship: **ARMOR OPTIONAL — the ×2.56 cap rides a freshly authored [23]
(#8336, slice 30)**: the ladder climbs one loop further — `1 + 0.06·26` =
2.56 EXACTLY (no tail, the rise pins the literal) — and the tier splits:
[22] clears ×2.56 (14/14, hits 0, lives 3) but the AUDIT trips (the default
plan hits and the planner's escape commits at dy 33.15 — a repair-path
clear, not a native thread), so act 27+ rides its OWN authored table [23]:
S5's east end reaches +2 px (764 → 766, slice 25's exact increment — the
gate-side law carrier) paired with S4's east end pulled back 4 px
(674 → 670, slice 8's move) — the delta-6 pair in slice 27's shape. Act 26
keeps ×2.50 on [22] byte-identical (`min(2.5, 2.56) = 2.5` — the
persistence pin, 7/7 at t1154/17.60). PR #8343, merged f0b8242; prod-verified
by content marker (the deployed AO chunk `ArmorOptional-E7NV_KB3.js` carries
`LOOP_CAP:2.56` and the [23] table `{x:626,x0:600,x1:670},{x:704,x0:680,
x1:766}`). The honest-gap bullet "×2.56+ is unproven" moves on to
"×2.62+ is unproven".

## What shipped (PR #8343, merged f0b8242)

- `src/games/ArmorOptional/sim.js` — `CFG.LOOP_CAP: 2.5 → 2.56`;
  **TIER_TABLES[23]** = [22] with S4 `626[600-670]` and S5 `704[680-766]`;
  the resolver splits at loop 25: `if (loop === 25) return TIER_TABLES[22]`
  (act 26's pin) and the fallthrough `return TIER_TABLES[23]` (act 27+
  rides ×2.56). Loops ≤ 25 byte-identical → RUN 23000 passes untouched.
- `scripts/armorcheck.mjs` — **247/247**: new section 47 (the slice-30 bar:
  14/14 native on the committed table — 7 seeds × loops 26/27, minDy 30.69
  constant, audit 0/14 — plus the loop-25 persistence pin 7/7 and the
  float-exact pins for 2.56/2.62); check 18 pins `loopMult(26) = 2.56` /
  `dxOver(26) = 12.8`; resolver pins `tierSpikers(26/42) === [23]` and
  `TIER_TABLES[22] !== TIER_TABLES[23]`; literal `ground(26)` =
  `626[600-670]` / `704[680-766]` with the seed-independence and
  ledge-watch legs extended.
- `README.md` — the slice-30 history paragraph and laws bullet; the
  honest-gap bullet 0 moves to "×2.62+ is unproven — … ×2.56 rode a
  freshly authored [23]".

## Measurements that decided the shape (all on #8336)

- 60-single sweep (±2/±4/±6 either end, loops 26/27): 5 clean — NONE
  carries the slice-4 law (four ride the west end or pull east inward).
  Sweep v1 had a restore bug (x1 patches rode a residual x0 = orig−6); v2
  restores per run and is authoritative.
- 1770-pair screen: 212 clean, 58 law-carrying — ALL delta-4 route-sharing
  families riding the west-end fixer S5.x0−2 (carriers inert, identical
  trace, or marginal at 17.67): law window-dressing, rejected (slice 29's
  taxonomy: "rides the west end" = non-law).
- Winner: the delta-6 pair, slice 27's shape — the pair's trace differs
  from either single. Candidate A (S4.x1+2 + S5.x0−2 — the rejected
  delta-4 family) ALSO measures 14/14 at 17.67 and still loses on the law.
- Parity held: act 27's Gate Keeper t1225 / act 28's husk t1140 — the
  parity law's two forms. The audit is the thread test at this cap: "it
  clears" stopped being the question; "does the default plan clear unaided"
  is.

## Next queued

- **×2.62 is UNPROVEN** — the cap's next honest step (the README gap chain
  continues): `1 + 0.06·27` = 2.62 EXACTLY (no tail — measured), so that
  rise pins the literal too; re-probe contact-aware FIRST (slice 30's
  shape: measure before authoring — the shared table may clear but trip
  the audit). The game-queue ladder is empty; the idle-kick/never-dry rung
  files it next session.
- #8306 (AO QA polish pass, `feedback`) is open and unclaimed — stays with
  QA; it owns a different gap. No new polish pass filed (one is open).
- #8329 (the only open `bug`) is held by FORGE (a) — untouched. Lane d's
  #8248 jonq is AWAITING (deadline 2026-12-19) — not this lane's.

## Open questions

None filed this session (no `waiting-jon` issues from lane e).

DEPTH: lane=e work=#8336 peak=216951 compactions=1
