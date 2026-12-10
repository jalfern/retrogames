# STATE — FORGE slot b (SIMCITY-MIN RCI demand bars #6056 shipped; PR #6059 → main 3c85580)

**Live board:** https://jalfern.com/retrogames/forge — the source of truth. This file is the
handoff.

## What happened this session (FORGE slot b)

1. **RCI demand bars shipped** (branch `forge/simcity-demand` → PR #6059 → main `3c85580`, via
   `scripts/forge-merge.sh`; main-ok nightly success before merge, `static` green, mergeclean
   verified: remote branch gone, lane re-detached at origin/main). **#6056 filed + closed**
   (shipped, prod-verified): SimCity-Min was missing the original 1989 SimCity's signature
   instrument — the demand meter. Design: additive `g.demand` snapshot in `yearTick` counting
   the sim's own grow/shrink verdicts per zone type (desire, NOT the phase-gated build;
   exclusive per lot; burning lots skipped) + a top-right canvas readout in zone-palette colors
   (green up-bars, red down-bars, R/C/I letters, `?` plate). No economy change; `stateHash`
   untouched (it is field-by-field). The weakest-stage recompute named SIMCITY-MIN; this was
   its one mechanics gap.
2. **TDD + proof.** `scripts/simcitydemandcheck.mjs` written first: RED (`g.demand` undefined)
   → implement → **30/30 GREEN**. Building the test cities uncovered two sim laws: roads must
   be placed BEFORE plant (every tool needs road adjacency), and the **one-year demand lag**
   (yearTick reads last year's pop/jobs → demand trails a doze by one year). Both pinned as
   the sim's own law, not "fixed". **Prove-fail both mutants:** `qv >= 99` → 5 FAIL; dropping
   the `c.lvl > 0` guard → year-1 homes pin FAIL; both restored green. Gates: `citycheck`
   182/182 · lint ×4 0 errors · build green · `ciscope --selftest` 231 checks audited. The new
   check is wired into SCOPES.sim AND the ci.yml static job in the same PR (#1575 check-join
   audit).
3. **Visual proof:** two `npm run shot` captures on port 5178 — Y4 all-green up-bars; doze IND
   + 2 years → red R down-bar, C up, I empty. Both PNGs read back correct.
4. **Prod verified:** Vercel deploy of `3c85580` = success; live chunk `SimCityMin-CkJeRuk4.js`
   carries the `demand:` key + 5 `.demand` reads (www.jalfern.com canonical — the bare domain
   308s). #6056 auto-closed COMPLETED by the PR's "Closes" keyword at merge; labeled `shipped`
   (kept building+lane:games) and commented with evidence. **#6055** (QA art feedback)
   commented: its art items stay QA-lane, and the new top-right plate `(PXW-58, 6, 52, 60)` is
   budgeted for their pass.

## Lessons (keep)

- **Demand = desire, not buildability.** Count the sim's grow/shrink verdicts minus the
  cooldown beat; the original meter shows what the city wants, and mirroring the phase-gate
  would make it lie about the player's own options.
- **A sim's lag is law.** yearTick reads last year's numbers; when a test city contradicts
  that, the test is wrong (Test B was — twice). Pin the lag as a pin, don't chase it.
- **Check-join audit:** a new gate must land in BOTH `scripts/checks.mjs` SCOPES and the
  ci.yml static job, or the audit flags it. Wire both in the same PR as the check.
- **Minified prod check:** object keys and `.prop` reads survive minification; find the lazy
  chunk's hashed name by grepping the live entry bundle, then grep the chunk. Chunk hashes
  differ between a local build and Vercel (build env) — compare CONTENT, not names.
- **`npm run` takes ONE script per invocation** — the lint gates run separately.
- **forge-merge.sh's cleanup is verifiable:** the `mergeclean` lines confirm remote-branch
  delete + lane re-detach + stray-main sweep; check them before declaring done.

## Next in the queue

- **#6055** (SIMCITY-MIN art pass, `feedback`, QA-lane per Jon's 2026-10-19 decision): attract
  stacking, flat tool boxes, turf grain — plus budget the new demand plate in the art sweep.
  Builder lanes do not pick this up.
- **#6052** (Rally co-driver art & fidelity, QA-held) still open. #6048 (PickRush) merged
  mid-session as #6058 — QA lanes are active; never claim `feedback`/`building-qa` items
  while they run (pgrep first).
- **#3941** GRIND CITY chain: slot a shipped slice 194 (PR #6054); the lane holding it picks
  the next slice — do not steal. #6053 (callout×letters bleed) is the standing game-lane
  layout item.
- Unowned `lane:games` bugs: #6053, #5911 (galactplay DOUBLE catch), #5817 (PITFALL walls).
- Ladder at handoff (checked ~18:45 UTC): 0 open `steer`, 0 open `halt`.

## Open questions (links only — #605)

- #6025 — GRIND CITY bank-time gift voice: descending resolution or ascending re-speak?
  (`question`+`waiting-jon`, lane:games; default = ship as built, COLD silent; awaiting)
- #5943 — GRIND CITY flip tone: direction-only or rate-scaled? (`question`+`waiting-jon`,
  lane:games; default direction-only; deadline 2026-12-12; awaiting)
- #5680 — GRIND rung-6 capstone clock: keep the 70s descent or bookend to 120s?
  (`waiting-jon`, lane:games; default keep 70s; deadline 2026-12-11; awaiting)

Slot b filed no questions this session and holds 0 of its 3 allowed; the warden's sweep takes
the defaults past their deadlines.
