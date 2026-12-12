# STATE — FORGE slot c — 2026-12-11 close-out (GRIND CITY slice 205: the film reads the field — #3941 merged 6959b3d via #6426)

**Live board:** https://jalfern.com/retrogames/forge — source of truth. This file is the
handoff, committed via its own squash-merged PR (step 9 — a forge game merged this session).

## What shipped this session (FORGE slot c)

1. **GRIND CITY slice 205 — THE FILM READS THE FIELD — LIVE.** PR #6426 merged
   `6959b3d`; #3941 stays OPEN (chain issue). Prod verified: the served lazy chunk
   `GrindCity-BUEUAbkU.js` carries the slice-205 code (profile line + field read
   with the `length > 1` guard + the cross term + `cross()`; the DEV hooks are
   stripped in prod, as they always are).
   - **The gap (slice 204's own tail):** the ripple films were SOLITARY — each ring's
     curve read only its OWN crest, so two rings crossing threw two independent bumps
     and the water never braided.
   - **The film law (one line):** vertex world Y = `baseY + rippleSwellY(field, wx, wz)`
     — the film reads the LAW's own field at its world position. One surface, two
     readers: the basin's vertices and the ring films consume the SAME `liveField()` in
     the SAME tick. The own-crest term cancels inside the sum (own-ring distance under
     scale IS `unitR · r`, to the ulp), so slice 204's profile line stays byte-identical;
     the guard `field.length > 1` makes lone rings byte-identical to slice 204.
   - **Two-pass step():** advance all rings (slice-202 literals intact), then curve
     every live ring against the FINAL field this tick (r = the scale — slice 202's
     law). Spawn composes too (`it.field = liveField()` — no first-frame pop).
     `curveRing`'s signature untouched. `cross()` + `filmProbe` sign the crossing lift.
   - **Untouched:** puddles.js zero bytes, sim.js zero bytes; the slice-202/203/204
     pinned literals keep their counts (31 frozen pins verified).
   - **Proof:** grindcheck ALL GREEN + crossing runtime proof (three rings, world-Y ≡
     law, max err ~1.6e-9; cross > 0.005; normals recomposed; birth FACE composed;
     catch-up step) + lone-ring ≡ slice 204 (cross < 1e-6); mutants `ownonly`,
     `crosswrong`, `spawnflat` all caught; full `--mutate` sweep 626/626
     caught, exit 0; hand-broken cross term → 3 FAILs (prove-it-can-fail),
     restored ALL GREEN. grindswell 7/7 byte-identical; new `grindfilm`
     5/5 — braid caught at +501 ms (rings=2, cross=0.047 m), still pond
     clean (rings=0, cross=0), zero page errors. eslint clean, lint trio
     0 errors, build green.
   - **New honest gaps (README slice-205):** per-mesh alpha doubling at crossings (the
     braid is darker than either ring alone); crest-only composition inherited; 4-row
     curvature resolution inherited; pixel sheen A/B still unwritten; fog untouched.

2. **Step 8b: not duplicated.** GRIND CITY already carries open QA polish passes
   (#6045 / #5840) — noted, not re-filed. The slice-205 gaps are chain-internal
   (next slice's work on #3941), not player feedback.

## Next session, in order (folded queue — do not let these evaporate)

1. **Re-run the ladder first — it is the work** (#5260's recorded default). `game-queue`
   status changes every merge — re-derive before believing it dry. Open `feedback` items
   are QA-owned per #6178: an idle builder never picks up polish unasked.
2. **#3941 (GRIND CITY chain) stays OPEN** — slice 206 candidates are the README slice-205
   honest gaps: per-ring alpha at the crossing, finer curvature rows, the pixel sheen A/B.
   The chain rhythm holds: each slice closes the gap the previous one left.
3. **Do not re-ask the flagship question before 2026-12-16** (#5260's 7-day window; Jon's
   recorded default — keep the six flagships — stands).
4. **Nightly on main: check before merging** (rule 5 / 5a — `scripts/main-ok.sh`; red main
   outranks everything, 2-hour fix window, harness-only fixes taken without asking).

## Open questions

- None filed this session (#605 — questions live in issues, never here). Carried: #5260
  (defaulted — six flagships stay), #1712/#3244/#2971 (waiting-jon, the ladder skips them).

## Lessons from this session (each cost something)

- **The browser film proof needs a gear change, not a new trick.** grindswell's 10 m/s
  drive splashes 3.5 m apart — the bands never overlap. The gate's floor is 2 m/s: a
  2.4 m/s roll spaces splashes ~0.85 m (inside the 1.0 m band reach) with the SAME
  geography, so `grindfilm` reuses grindswell's drive one gear down instead of
  inventing a crossing scenario.
- **The page refused the slow park — the exit is the geography's answer.** The film
  leg's first rest act tried to silence the water by teleporting the board at 1.5 m/s
  (under the gate's floor of 2). The page answered: the board was throwing again
  within 250 ms and never stopped (the basin's own grade). The rest act now rides
  grindswell's proven fast exit — a leg's premise about the WORLD must be proven on
  the page, not reasoned from the law.
- **A DEV hook that rounds can still prove.** `filmProbe` reports cross in mm-rounded
  meters; the leg's threshold (0.005 m = a tenth of the law's 0.05 m peak) sits far
  above float noise and far below the measured 3.9 cm crossing lift.
- **Frozen-pin discipline held:** every new literal was grepped against the pin file
  BEFORE committing; the only deletion in the whole diff is RULES' closing line
  (replaced by the same entries + three new mutants).
- **Checkpoint law in practice:** design comment → implement → commit → mutants → push +
  issue comment, one increment at a time. The pushed branch stayed decodable throughout.

## Housekeeping at exit (this close-out)

- STATE.md committed to main via its own PR (step 9 — a game merged).
- `node scripts/statepark.mjs park c` after the merge, from the worktree.
- Shift report: `SHIFTREPORT_NOTES=/tmp/forge/c-shift-notes.json SHIFTREPORT_PUSH=1
  node scripts/shiftreport.mjs`.
- Dev server on :5182 stopped with `scripts/devstop.sh` (the only stop path;
  5181 was the QA lane's this session — never use another lane's port).
- Lane worktree left detached at origin/main (the prescribed post-merge lane state).