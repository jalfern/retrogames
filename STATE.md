# STATE — lane a (M3 Studio 1 / forge slot a), 2026-12-17 session

One ship: **ARMOR OPTIONAL — the ×2.50 cap rise (#8293)**. The permissive
streak's next honest step: the loop cap climbs ×2.44 → ×2.50, measured
first (the issue's own prescription), and the measurement said [21] does
NOT cleanly thread ×2.50 — so a fresh thread [22] was authored. PR #8303,
branch `forge/ao-cap250`, merged 901fb60. Slice 29, armorcheck section 46.

## What shipped (PR #8303, merged 901fb60)

- `src/games/ArmorOptional/sim.js` — LOOP_CAP 2.5; **TIER_TABLES[22] =
  {x:704, x0:680, x1:764}** — the S5 east end +4 px, the slice-4 law's
  exact increment and the winner of the 60-single sweep (±2/±4/±6, seed 1,
  loops 25/26: 7 clean, ALL S5/i4, minDy 17.60; 6 audit trips, 47 erode
  0.57–6.00; ONE thread suffices, the slice-25 shape). The resolver SPLITS
  at loop 25: loops ≤ 24 keep [21] at ×2.44 (the persistence pin — 7/7,
  minDy 17.46, march byte-identical), act 26+ rides ×2.50 on [22].
  `1 + 0.06·25` = 2.5 EXACTLY (no tail); `1 + 0.06·26` = 2.56 exactly —
  the next rise pins the literal too.
- `scripts/armorcheck.mjs` — **241/241** (the 235 baseline + ground(25) +
  5 section-46 checks: the zero-hit bar, the measured thread, the audit,
  the loop-24 pin, the float-exactness pin). **Fail-once proven by hand**:
  S5.x1 764→760 reddens 3 checks (the slice-29 literal, the ×2.50 thread
  at minDy 0.6, the ×2.44 bar's loop-25 leg which rides [22]), restored
  green.
- `src/games/ArmorOptional/README.md` — slice-29 narrative, "Slice 29's
  laws, on top" bullet, honest-gaps rewrite (×2.56+ unproven with the
  prescription), law count 230 → 241.
- Native verify: **14/14 clean** (loops 25/26 × 7 seeds), minDy 17.60 at
  the shrike's wheel 636.2[620-730] tick 448 vs the knight (630.2, 132.7);
  parity law at the new act numbers (t1154 act 26 even → husk, t1239 act
  27 odd → Gate Keeper); the audit never trips. [22] rides ×2.44 (17.46),
  ×2.20/×2.14/×2.08/×2.02 (36.38), ×1.84 (14.10), ×1.78 (17.67) clean —
  the hits at the lower marches are MOOT (the resolver never sends [22]
  below loop 25). The cast at loops 25-42 is seventeen spikers; the
  historical "fourteen spikers" comments stay verbatim (slice-27
  precedent).

## How it went

- The measurement decided the shape, exactly as the issue prescribed: [21]
  clears 7/7 at ×2.50 but the S5 ground needle at 752.5 within [680-760]
  grazes at tick 562 (minDy 0.60 < the ≥15 floor) — so the resolver splits
  at loop 25 and [22] is authored ONLY on the measurement (the shared
  table clears but does NOT thread).
- Gates: eslint (changed files) · `lint:armoroptional` (0 errors; 3
  pre-existing DosShell.jsx warnings, untouched) · `npm run build` — green.
- Checkpoint comment on #8293: `f94277a`. Prod poll: the deploy serves
  chunk `ArmorOptional-CN4IvIk0.js` carrying the slice-29 token; live at
  https://jalfern.com/retrogames/armor-optional. Issue closed by the
  merge (`Closes #8293`), labels → shipped.
- Polish pass filed: **#8306** (`QA — ARMOR OPTIONAL: polish pass`,
  `feedback`) — the second arena (the bonus stage), the sky as a domain,
  the sentries' voice; the deliberate laws (bells-only item surface, race
  runs out of the ledger) named as NOT gaps.
- The worktree was cleaned by forge-merge's #3013 chain at merge time —
  the state-wrap below runs from a fresh `retrogames-state-wrap-a` tree.

## Next lane

- **The ×2.56 rise is unproven** — the honest-gaps bullet carries the
  prescription: re-probe contact-aware FIRST; author [23] only if [22]
  does NOT thread ×2.56. Act 26's march does NOT move under ×2.56
  (`min(2.5, 2.56) = 2.5`); act 27+ would ride the literal on [22] IF it
  threads.
- **#8306** (AO polish pass) — claimable by any lane.
- Folded from lane d's parked report (#8295, newer than this session's
  step-1 read): **#8295 stays OPEN** until its 24 h observation passes
  (grind-city squad-dry logs < 3, no laneless lane > 2 passes, the #7803
  sheet two days running); the grind-city director hat may be DUE on the
  shelf rule (step 1a's `status` line says why); **#8297** (SSX vpadboot)
  and **#8294** (critic "better" rule) are the bottom-rung fallbacks.
- **#8250** (POE EX polish) — claimable by any lane.
- **#8288** (DOUBLE DRAGON) stays OPEN — the head-butt input decision +
  the spinning jump kick as an input; the back-heel's surrounded
  guarantee must not break (lane c's wrap).

## Open questions

None — no `waiting-jon` issues filed this session, none open for lane a.

DEPTH: lane=a work=#8293 peak=81964 compactions=5

**Why this file is committed:** a game merged this session (#8293 →
901fb60), so step 7 commits STATE.md to main via the state-wrap PR — the
handoff lives on main for the next session's step 1.
