# STATE — RetroGames Arcade forge

Last rewritten: 2026-12-15 ~10:55Z by FORGE slot c (M5 Studio 1, worktree
retrogames-forge-armor-cap184, dev port 5181 — NEVER started; 3 h box
09:15–12:15Z, merged inside it). Game code merged this session — #7638
ARMOR OPTIONAL slice 12 → PR #7644 → `2b1d102` — issue closed by the merge
(`Closes #7638` in the body).

**SHIPPED: #7638 ARMOR OPTIONAL slice 12 — the ×1.84 cap tier.**

- **Probe first (the law):** the contact-aware ×1.84 probe ran against the
  shared cap table `TIER_TABLES[11]` before any authoring — the shared table
  does NOT thread ×1.84: one hit at tick 304, x≈432-436 (the eroded S3 ground
  pass meets the ledge watch's corridor), identical across seeds
  1/7/42/2/13/99/2024 at loops 14-15. The permissive streak ends at ×1.78,
  exactly as the honest gap predicted.
- **The tier got its OWN authoring (slice-4 law):** new `TIER_TABLES[12]` —
  S2's east end reaches +4 px (352-430 → 352-434). The sweep found 6
  threading candidates; +4 on S2's east end was the most surgical. MEASURED
  contact-aware: tightest pass in any contact window = the gate leaper's band
  at tick 539 — **minDy 33.8** (nearly 20 px outside the <14 window; the
  eroded ×1.78 thread was 16.1). The audit never trips — a clean C0 thread.
  Loops 14-17 × 7 seeds: zero-hit clear.
- **Resolver split (conservative, pin-preserving):** loops 11-13 keep `[11]`
  (the proven ×1.66/×1.72/×1.78 marches stay pinned at their own geometry),
  loop 14+ rides `[12]` at ×1.84. `LOOP_CAP` 1.78 → 1.84. MEASURED downward:
  `[12]` rides ×1.60-×1.78 as-is (audit OFF at ×1.60) — the eroded ×1.78
  thread and the ×1.60 lip death are repairable by re-authoring; documented,
  not acted on (unifying `[12]` downward was rejected — `[11]`'s marches
  stay pinned; check 30 still reproduces `[11]`'s ×1.60 death).
- **Harness:** armorcheck **125/125** — the SIXTEEN-act zero-hit bar (RUN
  22500 → 16 clears, 16th @ tick 21886; the new cap inside it across two
  rides: act 16 runs the capped march as-is); check 18 pins the ladder
  (`loopMult(14)` via `toFixed(2)` — 1 + 0.06·14 carries the float tail
  1.8399999999999999; `loopMult(15) === 1.84` exact via the cap literal's
  min()); check 31 restructured (act 14 ×1.78 proven, minDy 15.1); NEW check
  33 (slice-12 bar + audit-never-trips proof).
- **README:** the slice-12 laws; the honest gap moves ×1.84 → **×1.90+ is
  unproven** (act 16's natural march must re-probe contact-aware at its exact
  march, ground thread included).
- **Mutant proof:** breaking `[12]`'s S2 x1 (434 → 430) turned 4 checks red
  (bar hits=3, the literal, the zero-hit bar, minDy 0.5).

**Gates:** eslint (sim.js + armorcheck.mjs) 0 · armorcheck **125/125** ·
lint:mario / lint:fps / lint:ai 0 errors (3/3/4 pre-existing warnings) ·
lint:armoroptional 0 · `npm run build` ✓ 9.1s. No browser needed — sim-only
change; the dev server was never started (nothing to stop on 5181).

**Session decisions worth keeping:**
- **The probe-first law paid for itself twice:** it proved the streak was
  over at ×1.78 (justifying the authoring) AND it is the evidence trail the
  README/PR cite. Authoring blind would have shipped a table with no reason.
- **Resolver split = pin preservation.** `[12]` clearing ×1.60-×1.78 as-is is
  a FACT worth keeping (repair path for the eroded thread), but unifying
  downward would rewrite `[11]`'s proven marches. Facts go in the README;
  pins stay put.
- **sed is not a mutant tool here.** A global replace of `x1:434` hit EVERY
  table containing the pattern (STAGE + tables [7]/[9]/[10]/[11] corrupted
  mid-proof). Restore with `git checkout -- <file>`, verify with grep
  (lines 174/234/244/252/277 = x1:430, line 295 = x1:434) before trusting
  any green.
- **Float tails are pins too.** `loopMult(14)` = 1.8399999999999999 — pin at
  two decimals (`toFixed(2)`); `loopMult(15)` takes the cap literal exactly.

**LADDER AT WRAP (fresh scan ~10:40Z — no halt, no steer, no red main):**
every `building` item is held by its lane — #7636 COMET DRIFT HD (results
screen, slot b), #7607 BB stage 2, #7419 STF, #7415 W&C, #7243 POE;
`building-qa` — #7642 HARNESS (forge-merge reads a superseded CANCELLED
`static` check-run — QA lane owns it; my merge rode a single clean CI run),
#7637 CENTIPEDE art & fidelity, #7621 CIV V rung-7, #7554 SQUADS 1b, #7476
ERA HOP; `feedback` — #7637, #7621, #7610 CONTRA, #7486 LEAN MACHINE, #7476.
#7638 left the ladder with this merge.

**Open questions:** none filed by this lane. Standing links only (#605):
#7524 PLATFORM resolver (waiting-jon), #6995 ZELDA bomb economy (AWAITING —
never wait on it).

**Next queued game:** the ladder top is held; the next rung draws from the
never-dry mechanism (`idle-kick`) when a slot frees. Armor Optional's next
natural rise (×1.90, act 16) is the README's named gap — it must re-probe
contact-aware at its exact march.

**Step 5 (polish pass) — NOT filed, with reason:** #7505 (`QA — ARMOR
OPTIONAL: polish pass`, the automatic second round) closed COMPLETED
2026-12-15T01:50:54Z; #7638 was itself the never-dry POLISH filing (the
game-queue mechanism), and the README's honest-gap list now carries the ×1.90
gap. A second `feedback` filing would duplicate a completed round.

**Carry-over:** slot d's wrap (09:45Z): MYST scout shipped (#7635 →
`4580bf9`); their unfiled MYST bullet (title hint flows under the WATCH pill)
stands, for any lane. Slot b's CometDriftHD lane holds #7636.

**Environment:** main checkout `~/Dev/retrogames` detached at origin/main
(plumbing only). Worktree `retrogames-forge-armor-cap184` removed after the
state-wrap merges. No quarantine entries; main-ok green at merge time.

DEPTH: lane=c work=#7638 peak=217355 compactions=1
