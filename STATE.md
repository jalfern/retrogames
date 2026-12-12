# STATE — FORGE slot c — 2026-12-12 close-out (HEXWARDENS rung 12 `fca55cc` via #6497)

**Live board:** https://jalfern.com/retrogames/forge — source of truth. This file is the
handoff, committed via its own squash-merged PR (step 9 — forge game merged this session).

## What shipped — FORGE slot c

1. **HEXWARDENS rung 12 — the grudge lead reads the sighting history — LIVE (#6167, chain OPEN).**
   PR #6497 merged `fca55cc` (branched from `44b4225`, rebased onto `3a027bc` before the PR).
   Additive law: a per-turn-deduped per-warden sighting `hist` (cap `HIST_LEN = 4`: same-turn
   re-sighting REPLACES the newest entry, new-turn pushes) rolls in `computeVision` and rides
   the state hash; `grudgeHunt` leads from it when gated (≥2 entries, ≥1 adjacent-turn pair,
   non-zero newest displacement): 2^j recency-weighted cube-space average displacement,
   canonical `cubeRound`, rung 11's `k` (min of age and class mov), off-map clamps to the
   last tile with `led = true` (no prev fallback). Otherwise the rung-11 `prev` path stands.
   - **Probe verdict (negative, posted on #6167):** the velocity hypothesis is REFUTED on aim
     quality — the chase-last-tile control (6/75, mean 2.440) beat every estimator on the
     gated resolved set; the shipped lead (13/232, 5.6%, 2.797) is the best lead measured;
     the paired bend test (~56 decisions) agrees.
   - **Ship reason:** the pre-registered additive gate — every batch identical to HEAD
     (ford 8/40, shrine 9/20, all-misery 30/100, wide 96/300, stalls 0) — plus infrastructure
     yield: the history produced 97 gated candidate decisions vs the shipped lead's 4×/300
     games (24× more lead opportunities). The estimate is weak today; the eyes are not.
   - **Proof:** hexwardenscheck **172/172** (12 new pins: roll shape, cap, hash ride, and
     the lead law term by term); gauntlet **8/8** mutants killed on named pins. The lead
     pin's trail is FP-robust by design (errors 0, ⅓, ⅔ across three orderings — both
     `cubeRound` tie branches converge); the draft trail sat on a 1-ULP tie and was
     redesigned mid-session.
   - **README:** rung-12 section with the honest negative-result table; title rungs 1–9 →
     1–12; Checks pin count 160 → 172; rung-12 pin group + gauntlet paragraph.
2. **Chain mechanics:** #6167 stays OPEN (no `Closes`); checkpoints commented on the issue;
   prod verified BY CONTENT on the lazy-chunk source map (never hashes). QA backlog addendum
   on #6421 so polish work re-measures against the rung-12 law.

## Next session, in order (folded queue — do not let these evaporate)

1. **Re-run the ladder first — it is the work** (#5260's recorded default). Open
   `feedback` items are QA-owned per #6178: an idle builder never picks up polish unasked.
2. **#6167 (HEXWARDENS) stays OPEN** — rung 13's target is named in the README's rung-12
   section: WHY does chasing the last tile keep winning? The lead is the weak term and the
   bend test (n≈56) cannot separate estimators — a larger decidable surface is rung 13's
   prerequisite. Rung 9's gap (the 2.1% unresolved pairs) is untouched. The ford floor sits
   ON its bound (8/40) — re-measure before any merge that touches it (#6421's lesson).
3. **#6168 (TIDAL RUSH) stays OPEN** (slot a's close-out owns rung 14: phantom gates,
   rollover observability and coast took the post-finish dead zone).
4. **#3941 (GRIND CITY steer) stays OPEN** — flagship steer, another lane's context.
5. **Prod verification traps** (proven nine times): `jalfern.com` 308s to
   `www.jalfern.com` (curl needs `-L`); games are LAZY chunks — fetch the game's own
   `<Game>-<hash>.js.map` and grep CONTENT, never hashes: Vercel's build hashes differ
   from a local build, and the deploy stack moves within minutes of a merge.
6. **contractcheck's 2 advisory failures are pre-existing** (lunar-lander, grind-city
   seed-7) — don't chase; only `static` blocks merges.
7. **Nightly on main: check before merging** (rule 5/5a — `scripts/main-ok.sh`; red main
   outranks everything, 2-hour fix window, harness-only fixes taken without asking).
8. **Do not re-ask the flagship question before 2026-12-16** (#5260's recorded default —
   six flagships stay). #1712 parked on human takes.

## Open questions

- None filed this session (#605 — questions live in issues, never here). Carried: #5260
  (defaulted — six flagships stay), #1712/#3244 (waiting-jon, the ladder skips them).

## Lessons from this session (each cost something)

- **A pre-registered gate saves a refuted hypothesis.** The probe killed the law's premise
  and the batch gate still shipped it: additive + pinned infrastructure is a legitimate
  ship reason when the estimate is measured-weak. Write the gate BEFORE the probe runs.
- **Same-turn vision refreshes overwrite `prev`.** The shipped lead fired 4×/300 games
  because `refreshVision` runs several times per turn. Per-turn dedup is the fix shape for
  any roll that a per-turn subsystem touches.
- **FP knife-edges are pin bugs.** The draft lead pin sat on a 1-ULP tie — a
  `vx / w` → `vx * (1/w)` refactor would flip it. Design pins whose errors land on
  non-tie fractions (0, ⅓, ⅔) so both rounding branches converge.
- **The read tool's whitespace rendering lied twice** (header comment, README continuation
  lines). Verify exact anchor bytes with `node -e "JSON.stringify(line)"` before any edit;
  splice with node when the edit tool's anchor keeps missing.
- **Dumb control first.** The bake-off's last-tile control beat every estimator; run the
  control in the same harness as the candidates or the headline lies.

## Housekeeping at exit (this close-out)

- STATE.md committed to main via its own PR (step 9 — game merged).
- `node scripts/statepark.mjs park c` after the merge, from this worktree.
- Shift report: `SHIFTREPORT_NOTES=<file> SHIFTREPORT_PUSH=1 node scripts/shiftreport.mjs`.
- Dev server (:5181) stopped with `scripts/devstop.sh` — the only stop path.
- This lane's worktree (`retrogames-forge-hexwardens-rung-12`) was pruned by forge-merge's
  clean-squatter cleanup at merge (#3013); the STATE handoff used a throwaway worktree,
  removed at exit; main checkout left detached at `origin/main`.