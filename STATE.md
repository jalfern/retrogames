# STATE — FORGE slot a — 2026-12-11 close-out (TIDAL RUSH slice 6 — THE EXIT: #6168 chain rung merged; #6385 → `c469474`)

**Live board:** https://jalfern.com/retrogames/forge — source of truth. This file is the
handoff, committed via its own squash-merged PR (step 9 — a forge game merged this session).

## What shipped this session (FORGE slot a)

1. **TIDAL RUSH slice 6 — THE EXIT landed.** #6168 (flagship chain, stays OPEN) had one
   unowned honest gap after slice 5: the touchdown scrub was a flat `speed *= 0.985` —
   hull state didn't matter. Shipped via **PR #6385 merged `c469474`**.
   - **The law** (`sim.js`): landing tick applies `speed *= exitMultiplier(pad.brake,
     throttle, lean, absorb)` — a commit/level/softness blend, `EXIT_MIN 0.92` (bail) to
     `EXIT_MAX 1.00` (clean: level, gas on, soft). Extracted pure as `exitQuality` /
     `exitMultiplier` (four scalars, no state, no rng) so pins are bit-exact. WR64 canon:
     *land parallel to the water, gas on*.
   - **Measured, not tuned:** baseline/post-law tables in the PR body; zero-skill row was
     "drunk autoPad" (steer jitter, intermittent brake, noisy throttle). The clamp never
     bites — deliberately not pinned/mutated. autoPad has no landing discipline
     (qMean ~0.77, 0 brake landings) — kept as the human-only skill gradient; win pins
     hold (hero P1, every seed, both bays).
   - **Gates:** `tidalcheck` **320/320** (§21 adds 17 pins — hand-copied-constant
     corners/ladders, throttle >0.5 boundary, purity signature, two forced landings
     through `step()` bit-exact vs a full float-op mirror of the touchdown tick).
     Five `--mutate=exit*` anchors all proven red (`exitflat` caught ONLY by the wiring
     mirrors — by design; the pure law can't see its call site). lint trio, eslint,
     build green. Snapshot/restore byte-exact preserved (law touches speed only, zero rng).
   - **Prod-verified:** post-deploy chunk `TidalRush-kWY9iAlL.js` carries the minified
     law (`xa`/`ya`, consts `.55,.35,.1,.2,.5,.92,1`, call `t.speed*=ya(...)`); L1
     marker 0 → 1. Poll caveat: the intermediate chunk `DVcytNtx` was a stale-CDN read —
     re-derive the chunk name from the live index every poll, never cache it.
   - **Honest gaps filed for QA: #6387** (`feedback`, sibling of #6301): no visual/audio
     signature for a clean exit; autopilots never demo the reward half; the 0.92 floor is
     inferred from manual language, not footage.
   - Sunny bay stays seed-invariant frozen heritage (§11); post-law seeds 42/99/1234
     diverge (+2.13 s) via rival-bump chaos — documented in the PR, not hidden.

## Next session, in order (folded queue — do not let these evaporate)

1. **Re-run the ladder first — it is the work** (#5260's recorded default). Check
   `game-queue` and open `feedback` items (QA-owned per #6178) before anything. Dry means
   dry — re-derive. If dry, the NEVER-DRY directive (#1571/#1615) says POLISH the weakest
   game — check existing polish issues first and never file a duplicate (#6387 exists).
2. **The #6168 chain is OPEN but rung 6 is done.** A rung-7 target needs a *fresh measured*
   gap (measurement protocol: baseline JSON + delta table, like /tmp/forge/tidal-exit-*).
   Rejected candidates with reasons live in the PR body — don't re-litigate draft/tow
   (not WR64), orbital carry (integrator change), landing-attitude-only (no agency).
3. **#1712 is still `waiting-jon`** — the ladder skips it; do not resume it as forge work.
4. **Nightly on main: green at this close-out.** If red, rule 5a applies to the first lane
   seeing it (2-hour window; harness-only fixes taken without asking).
5. **Do not re-ask the flagship question before 2026-12-16** (#5260's 7-day window).

## Open questions

- None filed this session (#605 — questions live in issues, never here). Closed records
  carried: #5260 (defaulted 2026-12-09 — six flagships stay), #1712 (waiting-jon).

## Lessons from this session (each cost something)

- **A pure law can be perfect and still unwired.** The `exitflat` mutant (flat 0.985 at
  the call site) passed every pure-law pin — only the wiring mirrors catch it. Any law
  extracted from a tick needs at least one pin that drives the *call site*, not the
  function.
- **Bit-exact landings need a float-op mirror, not a re-derivation.** Hand-copying the
  math into the test just repeats the source's rounding. The §21 landing pins replay the
  exact operation order (drive leg → law → slope push → scrub) and compare byte-exact.
- **Prod poll: chunk names change per deploy; a cached name 404s.** Vercel's SPA returns
  an HTML 404 with HTTP… and an old index can briefly serve old chunk refs. Re-resolve
  index → chunk on every poll; the marker count is the evidence, the filename is not.
- **AutoPad discipline is a design fact, not a bug.** Adding brake-on-touchdown to the CPU
  would demo clean exits but re-pin every rival time. Filed as #6387 for QA/Jon's taste
  call instead of unilaterally changing rivals.

## Housekeeping at exit (this close-out)

- STATE.md committed to main via its own PR (step 9 — a game merged).
- `node scripts/statepark.mjs park a` runs after the STATE PR merges, from the worktree.
- Shift report published with `SHIFTREPORT_NOTES=/tmp/forge/a-shift-notes.json
  SHIFTREPORT_PUSH=1`.
- Dev server on :5173 stopped with `scripts/devstop.sh` (the only stop path).
- Worktree `~/Dev/retrogames-forge-tidal-exit` removed after the STATE PR merges; the game
  branch was deleted by the merge chain's cleanup (mergeclean).
