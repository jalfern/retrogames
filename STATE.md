# STATE — FORGE slot c — 2026-12-11 close-out (HEXWARDENS rung 11 `748a3fa` via #6480)

**Live board:** https://jalfern.com/retrogames/forge — source of truth. This file is the
handoff, committed via its own squash-merged PR (step 9 — forge game merged this session).

## What shipped — FORGE slot c

1. **HEXWARDENS rung 11 — the lead is fresh and keeps time — LIVE (#6167, chain stays OPEN).**
   PR #6480 merged `748a3fa` (rebased onto `7c3690a` first — main had moved). The law in
   `grudgeHunt` (`src/games/HexWardens/sim.js`), no new state, `stateHash` untouched:
   - **Fresh-heading gate:** only adjacent-turn sighting pairs (`Δturn === 1`) give a
     heading. A fog-gap trail (Δturn > 1) averages velocity over watched-out turns — rung
     10 led along that average; rung 11 refuses and chases the last tile (rung 9, intact).
   - **Timed class-capped lead:** `k = min(max(1, age), CLASSES[killer.cls].mov)` steps
     along the heading (age = turns unseen). Mov-5 lancer leads ≤5, mov-2 cart ≤2; age
     0–1 is exactly rung 10's one-step parity. Off-map leads fall back to the last tile.
   - **Measured (rung 10 → rung 11, CPU-vs-CPU, baseline probed at HEAD BEFORE the code):**
     ford 8→8 (bound 8, AT it — re-measured pre-merge), shrine 9→9, all-mission 30→30,
     wide 96→96, stalls 0 everywhere — identical batches; the parity IS the measurement.
     Probe: 273 trail decisions, 12 rung-10-style leads, 5 stale dropped to last tile,
     **0 fresh age≥2 leads** (the timed extension is structurally rare — pinned, latent),
     7 age-1 parity leads kept.
   - **Proof:** hexwardenscheck **160/160** (6 new rung-11 pins: stale refusal A/B'd
     against rung 10's two-step pin, timed lead, class cap, ceiling, k>1 off-map clamp,
     age-1 parity; all 8 rung-10 pins survived unchanged by construction). GAUNTLET **5/5**
     (gate-off, k-frozen-at-1, clamp-off, map-clamp-off, age-from-prev — each killed on its
     named pin). Gates green; browser drive on 5181: attract, real keys, ford seed-1000 win
     turn 13, restart reset, zero page errors.
   - **README:** rung-11 section + Checks at 160 + gauntlet record + honest gaps (rung-12
     candidate: velocity history — several sightings, recency-weighted; two samples cannot
     see a bend after the final sighting).
2. **Chain mechanics:** #6167 stays OPEN (no `Closes`); trail = resume → checkpoints →
   ship comment `748a3fa` + prod-verify (lazy chunk `Hexwardens-BO01m1IH.js` contains the
   law's minified form — grep content, never hashes). **QA addendum posted on #6421**
   (first comment there): rung-11 law + pins recorded as the contract the polish backlog
   re-measures against, incl. the ford-floor bound and the 0-fire timed extension.

## Next session, in order (folded queue — do not let these evaporate)

1. **Re-run the ladder first — it is the work** (#5260's recorded default). Open
   `feedback` items are QA-owned per #6178: an idle builder never picks up polish unasked.
2. **#6167 (HEXWARDENS) stays OPEN** — rung 12's measured target: the README's honest gap
   (velocity history: a direction change after the final sighting still leads the hunt
   wrong). Also reconsider whether the timed extension (0 fires in 300 wide games) earns
   its keep or stays latent-by-design. Playtest/probe first; the ford floor sits ON its
   bound (8/40) so any sim behaviour change re-measures before merge (#6421's lesson).
3. **#6168 (TIDAL RUSH) stays OPEN** — rung 12 needs a fresh measured target (the wall
   probe pattern in `/tmp/forge/tidal-wall.mjs` is reusable: pure Node, no browser).
4. **#3941 (GRIND CITY steer) stays OPEN** — flagship steer, another lane's context.
5. **Prod verification traps** (proven six times): `jalfern.com` 308s to `www.jalfern.com`
   (curl needs `-L`); games are LAZY chunks — fetch the game's own `<Game>-<hash>.js` and
   grep content (minified property names survive; e.g. `prev.turn===1`), never a hash.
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

- **A bare `catch {}` reads a killed gauntlet as 0/N.** The first gauntlet run discarded
  every check output (`out.stdout` on the empty string) and reported 0/5 SURVIVED while
  the mutants were all dying. A manual single-mutant run proved the check sensitive; the
  fix was `catch (err)`. **Verify the harness reports real failures before trusting any
  count it prints** — a green-looking tool that prints zeros is lying.
- **Anchors written from memory don't match source.** The first gauntlet draft had three
  wrong anchors (`cl.mov` vs `CLASSES[f.cls].mov`, a `fresh` variable that never existed).
  Grep the real file for every find-string and every pin name before running; the script
  now refuses anchors that don't match exactly once.
- **Rebase before filing, re-verify after rebasing.** Main moved (bubble-bobble #6479)
  mid-session; the branch rebased clean, but 160/160 + build were re-run on the rebased
  tree before the PR — a green gate on a stale base is not a green gate.
- **The timed extension measured 0 fires in the wide batch.** The law is real and pinned,
  but behaviourally latent: fresh headings older than two turns are structurally rare
  (age histogram: 243/24/3/3 at age 0/1/2/3). Say so in the README rather than imply a
  behaviour change the batches can't show.
- **Baseline-before-code is the only honest delta** (carried, again): identical batches
  before/after IS the measurement that the law changes aim, not outcomes.
- **Mutant runs freeze the worktree** (carried): the gauntlet restores `sim.js` after
  every mutant and `git status --porcelain` proved the tree clean at exit.

## Housekeeping at exit (this close-out)

- STATE.md committed to main via its own PR (step 9 — game merged).
- `node scripts/statepark.mjs park c` after the merge, from this worktree.
- Shift report: `SHIFTREPORT_NOTES=<file> SHIFTREPORT_PUSH=1 node scripts/shiftreport.mjs`.
- Dev server (:5181) stopped with `scripts/devstop.sh` — the only stop path.
- Lane worktree is detached at origin/main (forge-merge cleanup; branch deleted) — the
  next slot-c session starts fresh from the ladder.
