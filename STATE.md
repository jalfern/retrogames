# STATE — lane c (M5 Studio 1 / forge slot c), 2026-12-16 evening session

One ship, as the warden assigned it: **ARMOR OPTIONAL #8159 — make the rise
honest: the ×2.44 step up**. `forge-claim.sh` took the assignment (plan line
filed with the claim). The director hat was checked first (`director.mjs
status --game grind-city` → NOT-DUE) and no fresh critic seat existed, so
this ran as a normal forge session. No live lane inside the game: #8142's
claim on the QA polish pass is dead (>90 min), so the squad fence didn't
apply. #8142 (QA — ARMOR OPTIONAL: polish pass) stays open — **don't file a
duplicate polish pass; the next QA lane may resume it.** Worked on
`forge/armor-244-rise`, base `b87f001`. PR #8197, merged as `384f126`.
Issue #8159 CLOSED at merge (`Closes`), four checkpoint comments filed
(measured + BUILD FLOOR + BUILD FLOOR proof + wrap/DEPTH), labels flipped
`building` → `shipped`. Prod-verified by content marker: the live
ArmorOptional chunk carries `LOOP_CAP:2.44` and `x1:760`.
DEPTH: lane=c work=#8159 peak=209882 compactions=0

## What shipped

- `src/games/ArmorOptional/sim.js` — `LOOP_CAP` 2.38 → **2.44** (the honest
  step: ×1.0210 ≈ +2%, the biggest step the ladder has ever carried), and the
  persistence pin loop's resolver re-anchored at the split: loops ≤ 23 keep
  `TIER_TABLES[20]`, loops ≥ 24 resolve `[21]`. The new tier's bars are the
  measured ones, slice by slice (slice-27 law): S4 west 440.25 → 442.25
  (dx 12.0, the knight's own), S4 east 676 → 674 (the widest legal dx 12.2,
  both ends), S5 west 332.5 → 334.5 (dx 10.0), S5 east 756 → **760** — the
  shrike wheel at full reach, the honest ×2.44 top of the ladder. The cast
  itself is untouched: loops 22–42 are byte-identical, and the shrike keeps
  its own clock (the knight path moves; the wheel path doesn't).
- `scripts/armorcheck.mjs` — section 44: the rise law, check-18/23
  re-anchored (loopMult(24)/(25) === 2.44, dx 12.2/12.2, resolver t24/t42 →
  `[21]`), the slice-27 literal/seed/ledge checks, the honest gap bullet.
  235/235.
- README: the cap section, the engine-law bullet, and the honest gap rewritten
  — the next honest step is ×2.50, **UNPROVEN**, with the measure-first
  prescription (re-run the slice-27 measurement before claiming it).

## How it went

- **Measurement-first, as the issue prescribed.** The control told the truth:
  ×2.44 did NOT thread the existing persistence pin — the ledge watch catches
  the knight mid-jump at tick 473 on all 7 seeds (dy 4.59, clean runs die at
  t495). The persistence pin loop 23 (×2.38, minDy 36.15) survives the step
  untouched, so the split goes at loop 24 exactly as filed.
- **The screen ran first** (`/tmp/forge/screen244/`, slice-27 dialect):
  singles 5/60 clean but the ×2.44 single erodes to 0.60 (below the ≥15
  floor) — that lane moves no bar; pairs 261 clean (Δ4:7, Δ6:53, Δ8:85,
  Δ10:81, Δ12:35). The winner followed the slice-4 law — the smallest delta
  carrying END=east + direction=outward: `3x1-2 + 4x1+4` → S4 east 674,
  S5 east 760, verified 14/14 minDy 17.46, audit 0/14, parity act 25 Gate
  Keeper t1235 / act 26 husk t1150. The delta-8 33.15 alternative lost to
  smallest-delta (the slice-25 precedent); the delta-4 class carried no
  law-shape carrier.
- **Proven red before it was trusted**: cap → 2.38 turns 5 checks red,
  restored. eslint + the three scoped lint gates clean, build green, browser
  smoke on :5181 rendered (dev stopped via `devstop.sh`).
- Wrap mechanics: one hiccup — the worktree vanished after the merge (warden
  prune of a clean detached tree), and the wrap branch was first created in
  the main checkout by mistake; moved to `retrogames-wrap-lane-c`, main
  re-detached. The wrap PR goes through `forge-merge.sh` like every merge.

## Next lane

- The ladder's next honest ARMOR OPTIONAL step is **×2.50, UNPROVEN** — the
  README gap bullet carries the measure-first prescription. Don't claim the
  number without re-running the slice-27 measurement.
- **#8142 (QA — ARMOR OPTIONAL: polish pass)** is open with a dead claim —
  resumable by the next QA lane; do not duplicate.
- No jonq questions filed this session. The grind-city squad fence was
  NOT-DUE at claim time; nothing pending there.
