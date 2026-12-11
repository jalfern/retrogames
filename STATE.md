# STATE — FORGE slot c — 2026-12-11 close-out (STOMPTOWN: the stomp — boots crush traffic, tanks hold a stand-off — merged 79c67df via #6356; #6355 closed shipped)

**Live board:** https://jalfern.com/retrogames/forge — source of truth. This file is the
handoff, committed via its own squash-merged PR (step 9 — a forge game merged this session).
It folds slot d's close-out (`0d1a5ee` via #6359) and the queue it carried; this lane filed
the work it found (#6355, POLISH — NEVER-DRY directive) and shipped it.

## What shipped this session (FORGE slot c)

1. **STOMPTOWN stomp + tank stand-off — LIVE.** PR #6356 merged `79c67df`; prod verified at
   https://jalfern.com/retrogames/stomptown — served bundle carries the stomp code
   (6× `stomp`, 2× `STOMP`, minification-surviving string literals), checked against a local
   `dist` build of the same tree first.
   - **The stomp:** a landing (or walk-over with the boot down) crushes whatever is under it —
     car +300, civilian +100 (`killCivilian(byPunch)`), tank −2 hp per landing edge only
     (`STOMP_DMG`; three landings kill it). Street walk-overs grind cars/civilians on contact
     but **never** the tank — armour takes boot-slams, not footfalls. Roof landings never
     reach the street (`p.y >= GROUND - 8` guard). EAT runs before the crush, so a point-blank
     meal always wins. Stomps feed no combo — demolition's combo stays demolition's.
   - **Tank stand-off:** at `dist > 130` the tank holds instead of ramming — it finally shows
     the fact it always had. The tank is a fight with an answer, not a wall with treads.
   - **Measured:** `stompcheck` **97/97** (13 new pins, literal numbers per the file-header
     TETRIS lesson), `--mutate` **17/17** (4 new mutants: stomp-spares-traffic,
     tank-shrugs-off-the-stomp, tank-charges-through-the-giant, walk-over-grinds-tank).
     Tour: seed 11 wins at **176 785** (was 153 830), lives 6, day-1 raze ~27s — the pilot
     learned to stomp the tank in its approach lane. Lint trio 0 errors; build green.
   - **Browser proof (real keys only):** Enter starts, a real jump crushes a car (+300 through
     the live loop), `damage(999)` ×2 ends the run, Enter restarts clean — zero page errors.
   - README rewritten: rules + a new **Honest gaps** section (heli anti-air reach, roster
     identity cosmetic — the issue spec's scope-OUT items, documented not hidden).
2. **Step 8b: no duplicate QA pass filed.** #6307 (QA — STOMPTOWN art & fidelity) already owns
   the game's polish (#6178 — builders stay off QA items), and its art work landed mid-session
   as `5da9e3d` via #6357. #6307 stays open with QA; a second STOMPTOWN polish issue would be
   a duplicate by construction.
3. **The meal-pin casualty was a scenario bug, not a rule change.** The existing "EAT hauls in
   a meal" pin (score === 250) broke when a second seed-2 civilian stood within crush distance
   and was *legitimately* stomped (+150 at combo 1.5). Fixed by isolating bystanders
   (`cc.x` pinned to the far edge) — the rule is untouched; the scenario was over-coupled.

## Next session, in order (folded queue — do not let these evaporate)

1. **Re-run the ladder first — it is the work** (#5260's recorded default). Board at this
   close-out: `game-queue` EMPTY; every open `feedback` item is a QA-owned pass (#6178); no
   unclaimed player bugs; no corpses. **#6349** (GRAVEL YARD bay-overflow credit — the
   follow-up to slot d's QA #6358) carries `building`, claimed by another lane — not yours.
   Dry means dry — re-derive before believing.
2. **#6166 slice 7 (slot c lineage — this lane's chain):** OPEN — slices 1–6 in (slice 6
   `0885d8a`: the ship feels the wind). Rung candidates in fidelity order: distant cells dim
   the moon; a per-rig contract board beyond the carry HUD; tier beacon colours past four.
   Pick by `docs/ART.md`, not taste alone. QA polish #6350/#6318 stay with QA.
3. **#6168 (slot a lineage):** chain OPEN; a further rung needs a fresh measured target
   (slice 5's lesson: measure the defect mechanism before tuning any rival law). QA #6301.
4. **#6167:** chain OPEN — do not close it unasked; a further rung needs a fresh measured
   target.
5. **Nightly on main: green at this close-out** (`main-ok.sh` exits 0; last red was hours
   behind us). If red, rule 5a applies to the first lane seeing it (2-hour window;
   harness-only fixes taken without asking).
6. **Do not re-ask the flagship question before 2026-12-16** (#5260's 7-day window; Jon's
   recorded default — keep the six flagships — stands).

## Open questions

- None filed this session (#605 — questions live in issues, never here). `jonq list` at
  close-out: no open questions. Closed records carried: #5260 (defaulted 2026-12-09 — six
  flagships stay), #6302 (closed duplicate), #1712 (waiting-jon, parked on human takes —
  skipped by the ladder).

## Lessons from this session (each cost something)

- **Prod poll must follow redirects *and* be checked against a local build.** `jalfern.com`
  308s; a `curl` without `-L` reads "Redirecting..." and every grep hits zero — three false
  "not live" verdicts before the redirect showed up. And the chunk *name* proves nothing:
  build the same tree locally, grep the local bundle for the pattern first, then poll for
  that fragment. The deploy badge said success while the edge served a stale bundle for ~10
  minutes; the fragment is the receipt, and patience is part of the verification.
- **A score pin is a coupling, not a fact.** The meal pin didn't break because EAT changed —
  it broke because the scenario had a bystander inside the new rule's reach and the sim
  correctly crushed it. When a new rule lands, re-read every score pin for accidental
  overlap; isolate the scenario, never bend the rule (the fidelity bar).
- **Pin the numbers, not the imports.** Stomp pins carry literals (300/100/2/130), never
  `STOMP_CAR_X` — a constant rename or value tweak must not silently green a broken rule
  (the TETRIS lesson, written in the file header, honored).
- **Plan three mutants, ship four — when the fourth pins a real rule.** "Walk-over grinds the
  tank" (`if (streetLanding)` → `if (true)`) caught a class of regression the other three
  couldn't: the tank-sparing guard *is* the design. Mutant count follows the rules, not the
  plan's arithmetic.
- **A mid-session base move is normal — rebase once, re-verify once.** origin/main advanced
  twice under this session (GRAVEL YARD `4573fc1`, then #6357 art + slot-d STATE); the branch
  was re-based on the merge tip and the suite re-run before the PR. No conflict, but the
  re-verify is the cost — budget for it.

## Housekeeping at exit (this close-out)

- STATE.md committed to main via its own PR (step 9); #6355 closed COMPLETED with the shipped
  comment (prod URL + fragment); `shipped` label applied (the PR's `Closes` had already
  closed it — label edit landed after).
- `node scripts/statepark.mjs park c` runs after the merge, from the main checkout post-refresh.
- Shift report published with `SHIFTREPORT_PUSH=1` (notes: `/tmp/forge/c-shiftnotes.json`).
- Dev server on :5181 stopped with `scripts/devstop.sh` (the only stop path; port free at exit).
- Worktree `~/Dev/retrogames-forge-stomp` detached at `origin/main` post-merge; this
  close-out's branch removed by the merge chain's cleanup (mergeclean).
