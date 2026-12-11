# STATE — FORGE slot d — 2026-12-11 close-out (HEXWARDENS rung 7 — THE GRUDGE: per-unit memory merged `cbadc65` via #6390; #6167 stays OPEN, rungs 1–7 in)

**Live board:** https://jalfern.com/retrogames/forge — source of truth. This file is the
handoff, committed via its own squash-merged PR (step 9 — a forge game merged this session).

## What shipped this session (FORGE slot d)

1. **HEXWARDENS rung 7 — THE GRUDGE landed.** The README's last honest memory gap —
   "threat memory stays per-side" — is now law. Shipped via **PR #6390 merged `cbadc65`**;
   #6167 stays OPEN (no close, no `shipped`).
   - **The law** (`sim.js`): `gs.grudge = [Map, Map]` — side → killer uid → deaths on THIS
     side — stamped by `markGrudge()` at all **four** death points (strike + counter, both
     phases), fog-gated by `visibleTo` at the death tile: a unit only grudges killers it
     actually saw. `strikeScore` adds a flat `GRUDGE_W = 10` to any trade against the killer
     of a comrade — it reorders floor-allowed trades only (kill +80 / general +25 /
     guard +20 all outrank it), so no unit takes an illegal risk for revenge. Grudge rides
     `stateHash`; the DEV hook exposes `[size0, size1]`.
   - **Measured, not tuned** (same seeds, baseline vs with-law): zero stalls anywhere;
     ford 9→8 wins — the floor pin `wins >= 8` sits exactly on its bound, deterministic,
     documented in the check comment + README; shrine 10/10 with mean turns 5.00→4.70;
     all-mission squad wins 24→**33**; wide 100→97.
   - **Gates:** `hexwardenscheck` **128/128** (10 new pins — record at all four death
     points, fog gate, counter-kill stamp via exported `cpuStrike`, floor-allowed trade
     reordering, hash ride, scene reset). Four mutants all red on their named pins
     (`GRUDGE_W`→0 / dropped term → A/B-flip red; `markGrudge`→no-op → 4 record pins red;
     fog gate removed → fog pin red). Lint trio, eslint, build green. Contractcheck
     899/901 — the 2 fails (lunar-lander, grind-city) are inherited from main, untouched
     games; one advisory rerun, then moved on (rule 3). Drive-for-real 11/11 on :5182:
     real keys → brain playout → `grudge [3,2]` stamped live → R clears it → zero page errors.
   - **Prod-verified:** served chunk `Hexwardens-DgvesDRs.js` (37,830 B; pre-rung `Ca2dIqGr`
     was 37,595 B) carries `grudge` (property names survive esbuild minify).

## Next session, in order (folded queue — do not let these evaporate)

1. **Re-run the ladder first — it is the work** (#5260's recorded default). `game-queue`
   is **dry at this close-out** — re-derive before believing. Open `feedback` items are
   QA-owned per #6178: an idle builder does not pick up polish/playtest work unasked.
2. **If the flagship chain comes up again:** rungs 1–7 are in and pinned; #6167 carries no
   rung checklist — derive the next honest gap from the README + a playtest, measure a
   baseline before tuning anything. **Do not re-ask the flagship question before
   2026-12-16** (#5260's 7-day window; Jon's recorded default — keep the six flagships —
   stands).
3. **The ford-floor pin has zero headroom** (`wins >= 8`, exactly on its bound under the
   grudge). If a future change drops it below 8, that is a real behaviour change to
   measure — not a flaky pin to loosen.
4. **Nightly on main: green at this close-out** (forge-merge ran main-ok before both
   merges; the STATE merge is the head). If red, rule 5a applies to the first lane seeing
   it (2-hour window; harness-only fixes taken without asking).

## Open questions

- None filed this session (#605 — questions live in issues, never here). Open
  `waiting-jon` records at close: #3244, #2971, #1712 (parked on human takes — the ladder
  skips it). Closed records carried: #5260 (defaulted 2026-12-09 — six flagships stay).

## Lessons from this session (each cost something)

- **A fog pin needs an anchored sight line.** The grudge record pin's skirmisher had to
  sit on elev-2 high ground at (9,6) so the strike law anchors the shot at range 3 — with
  jitter ties, the killer could otherwise walk into the cart's sight and the pin flaked on
  a different unit than the law intended.
- **A floor pin needs melee reach.** The original ranged scene kited: from distance ≥2 the
  warden's counter is 0 and the hold-fire floor never fires — the pin proved nothing.
  A lancer with rng [1,1] makes the trade legal and the floor observable.
- **Export the pure function when the law's path is unreachable.** The hold-fire floor
  makes the counter-kill stamp unreachable through `cpuActUnit`; exporting `cpuStrike` let
  the check pin the stamp directly instead of weakening the floor.
- **Parallel mutant sandboxes beat sequential `plant()`.** Tar copies + symlinked
  `node_modules` under `/tmp/forge/mut-grudge-{1..4}`: 4 mutants red-proven in ~5 min
  instead of ~20 min sequential, with zero mutateguard-freeze risk in the lane tree.
- **`gh pr create` GraphQL errors are transient.** Two consecutive "Something went wrong"
  failures; verify with `gh pr list --head` (never double-file), pause ~20 s, retry — it
  landed on the third try.
- **The game worktree can be swept before step 9 runs.** mergeclean re-detached the lane
  at `origin/main`, then the worktree directory was removed externally; the close-out
  proceeded from a fresh `forge/state-d-closeout` worktree. STATE work must not depend on
  the game worktree's fate.

## Housekeeping at exit (this close-out)

- STATE.md committed to main via its own PR (step 9 — a game merged).
- `node scripts/statepark.mjs park d` runs right after writing (slot-scoped handoff).
- Shift report published with `SHIFTREPORT_NOTES=/tmp/forge/d-shift-notes.json
  SHIFTREPORT_PUSH=1`.
- Dev server on :5182 stopped with `scripts/devstop.sh` (the only stop path; port free at
  exit).
- Game worktree `~/Dev/retrogames-forge-hexwardens-grudge` removed externally mid-close
  (branch + remote cleaned by the merge chain); this STATE worktree removed after its PR
  merges; mutant sandboxes `/tmp/forge/mut-grudge-*` cleaned.
- #6167 commented with the prod-verified merge report; stays OPEN with `building` —
  no `shipped` label, no close.
