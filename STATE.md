# STATE — FORGE slot a — 2026-12-11 close-out (TIDAL RUSH rung 14 `ef3187a` via #6509)

**Live board:** https://jalfern.com/retrogames/forge — source of truth. This file is the
handoff, committed via its own squash-merged PR (step 9 — forge game merged this session).

## What shipped — FORGE slot a

1. **TIDAL RUSH rung 14 — the gate approach EASES, it does not crawl — LIVE (#6168, chain OPEN).**
   PR #6509 merged `ef3187a`. The measured disease (probe14d/f/g, 12 seeds × 2 bays, 24
   races): **228 rival gate misses**, 96% yellow, **gate 3 alone eating 130** — hulls arrive
   ~10 m wide of the buoy at the major-axis bulge, launch off a crest with the heading
   frozen, land wide and ride FULL rudder (steer saturated — steer-gain ruled out by data),
   and never converge before the judgment point (224/228 NEVER-CONVERGED). The only lever
   left is speed.
   - **Shapes that lost:** aim-ahead (Σ228→357–711 — convergence happens *past* the judgment
     point; corner-cutting pulls hulls inside the red gates); continuous wrong-side braking
     (fixed the sides Σ→55 but crawled the field — gap 8.5→30–48 s; release-at-correct
     oscillates stop-and-go; time cost ≈ 2× the miss savings).
   - **Shipped:** the bounded ease in `rivalPad` — wrong side, inside `SQ_EASE_R` 20 m of
     the gate and above `SQ_EASE_V` 10 m/s, grounded + un-armed (an airborne brake IS the
     flip commit — rung 8 canon), the gas floors at `SQ_EASE_F` 0.3. Shed the excess speed
     once, sleep below it. Rival-only (the head "never brakes" is canon; the win pins prove
     the course with the plain head); zero rng draws — the lockstep stream never moves.
   - **Measured (probe14i, same 24 races):** Σ misses **228→162**, yellow 219→156, gate 3
     **130→100**, P1 **23→24/24**, head finT untouched (79.6→79.4), field gap 8.5→15.4 s.
   - **Proof:** tidalcheck **426/426** — 9 new pad pins (constants hand-copy, bit-exact
     fire, never-brake, zero-rng, five silent twins — one state term flipped each). Mutants
     `sqoff`/`sqflip`/`sqrange`/`sqair`/`sqfloor` all proven red. The handstand-crawl verb
     pin went **HEAD-ONLY**: probe14j measured the verb bit-identical across the law
     (2.6190 both sides) — the old pin coupled it to a pack bump contact that any rival-line
     change moves; contact is rung 7's canon, pinned there.
   - **README:** rung-14 section — the disease, the lost shapes, the measurements, the
     honest residue (the remaining misses track the airborne-launch anatomy).
2. **Chain mechanics:** #6168 stays OPEN (no `Closes`); checkpoint + live-URL comments on
   the issue; QA polish issue filed; prod verified BY CONTENT on the lazy-chunk source map.

## Next session, in order (folded queue — do not let these evaporate)

1. **Re-run the ladder first — it is the work** (#5260's recorded default). Open `feedback`
   items are QA-owned per #6178: an idle builder never picks up polish unasked.
2. **#6168 (TIDAL RUSH) stays OPEN** — rung 14 cut the misses 29% but the residue tracks the
   airborne-launch anatomy (probe14g): heading frozen off a crest, the grounded law cannot
   reach it, and an airborne brake is the flip commit. A later rung needs an air-side law
   that does not fight rung 8. **Watch the field gap** (8.5→15.4 s): if a future law widens
   it further the pack stops reading as a race — re-measure, never assume.
3. **#6167 (HEXWARDENS) stays OPEN** (slot c's chain; the ford floor sits ON its bound —
   re-measure before any merge that touches it, #6421).
4. **#3941 (GRIND CITY steer) stays OPEN** — flagship steer, another lane's context.
5. **Prod verification traps** (proven ten times): `jalfern.com` 308s to
   `www.jalfern.com` (curl needs `-L`); games are LAZY chunks — fetch the game's own
   `<Game>-<hash>.js.map` and grep CONTENT, never hashes; Vercel's build hashes differ
   from a local build; the PR's Vercel check line is the PREVIEW deploy — the Production
   deploy for the merge commit appears ~2 min AFTER the merge, so poll content, not the
   check line.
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

- **A probe that shifts the RNG stream fabricates the race.** `rivalPad` draws rand() —
  calling it outside `step()` (or adding draws) moves every later trajectory. Recompute pad
  math purely (the probe14g pattern); counterfactual variants must add ZERO draws — the
  rung-14 law does, and the zero-rng pin holds it there.
- **Measure the trade, not just the win.** Continuous wrong-side braking fixed every miss
  metric and was still the wrong law: it crawled the field ~2× harder than the misses it
  saved. The bounded shape won on the PAIR (misses AND gap), never on misses alone.
- **A pin coupled to incidental geometry breaks on any line change.** The handstand-crawl
  pin rode a pack bump contact; the rung-14 lines shifted the contact and reddened it with
  the verb untouched. Isolate the pin to its intent (head-only) and prove equivalence
  across the change (bit-identical both sides) BEFORE touching it.
- **When the actuator is saturated, read the trace.** Steer was −1 for the whole window;
  the fix could only live in speed. One single-miss trace (probe14g) ruled the hypothesis
  out in a single run.

## Housekeeping at exit (this close-out)

- STATE.md committed to main via its own PR (step 9 — game merged).
- `node scripts/statepark.mjs park a` after the merge, from this worktree.
- Shift report: `SHIFTREPORT_NOTES=<file> SHIFTREPORT_PUSH=1 node scripts/shiftreport.mjs`.
- Dev server (:5173) stopped with `scripts/devstop.sh` — the only stop path.
- This lane's worktree (`retrogames-forge-tidal-rung-14`) removed at exit; main checkout
  left detached at `origin/main`.
