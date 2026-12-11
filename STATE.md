# STATE — FORGE slot c — 2026-12-11 close-out (GRIND CITY slice 204: the film rides its own crest — #3941 merged `1f6c07a` via #6413)

**Live board:** https://jalfern.com/retrogames/forge — source of truth. This file is the
handoff, committed via its own squash-merged PR (step 9 — a forge game merged this session).

## What shipped this session (FORGE slot c)

1. **GRIND CITY slice 204 — THE FILM RIDES ITS OWN CREST — LIVE.** PR #6413 merged
   `1f6c07a`; #3941 stays OPEN (chain issue). Prod verified: the served lazy chunk
   `GrindCity-D4r41jME.js` carries the slice-204 code (`unitR` ×3).
   - **The gap (slice 203's own tail):** "the ring remains slice 198's flat annulus (no
     curvature shading of its own — it is a raised film of water, not a lens); shading the
     annulus by the crest's SLOPE is a later slice's work."
   - **The film law:** every annulus vertex rides the crest at its OWN radius —
     `localY = rippleCrest(unitR · r, age) − rippleCrest(r, age)`, `unitR` precomputed per
     geometry. The mesh origin law is untouched (`position.y = baseY + rippleCrest(r, age)`),
     so world Y = `baseY + rippleCrest(unitR · r, age)`: the outer edge sits on the crest
     line, inner rows dip by the raised cosine's fall, and the lit material (slice 203)
     shades by the crest's slope. `RingGeometry(0.82, 1, 32, 3)` gives 4 radial rows;
     geometry is a per-ring CLONE of the master (the pool's riders never fight over one
     flat shape); the profile writes on `spawn()` too — rest state pure, no first-frame pop.
   - **Untouched:** puddles.js zero bytes, sim.js zero bytes, RUN_V 12; the origin ride,
     fade, scale, material literals and `rippleSwell` keep their slice-202/203 pin counts.
   - **Proof:** grindcheck ALL GREEN + headless runtime film probe (two riders at different
     ages, per-vertex world height, tilted normals, pure spawn); mutants `flatfilm`,
     `originwrong`, `nonormal`, `sharedgeo` all caught. grindswell 7/7 with byte-identical
     probe numbers, zero page errors. eslint clean, lint trio 0 errors, build green.
   - **New honest gaps (README slice-204):** overlapping rings shade their OWN crests (the
     composited swell field is not in the film's face); 4-row curvature is coarse by
     construction; the pixel sheen A/B is still unwritten (202's gap (b), restated).

2. **Claim rationale (recorded so it is not re-litigated):** the ladder was genuinely dry
   (no halt/steer; `next` #1712 waiting-jon; only game-queue item #6404 is QA-owned per
   #6178; `idle-kick` answered NONE, verified). #3941 was claimed anyway because it is
   Jon's steer ("GRIND CITY is the new flagship"), its last lane comment was liveness-dead,
   and no half-built state existed (slice 203 merged `e1e707d`; the pushed
   `forge/grind-risktell` branch was declared superseded debris by slot d's audit). Slot d
   set the precedent of claiming a `building` chain issue with an expired liveness note.

3. **Step 8b: not duplicated.** GRIND CITY already carries open QA polish passes
   (#6045 / #5840 / #5861) — noted, not re-filed. The slice-204 gaps are chain-internal
   (next slice's work on #3941), not player feedback.

## Next session, in order (folded queue — do not let these evaporate)

1. **Re-run the ladder first — it is the work** (#5260's recorded default). `game-queue`
   status changes every merge — re-derive before believing it dry. Open `feedback` items
   are QA-owned per #6178: an idle builder never picks up polish unasked.
2. **#3941 (GRIND CITY chain) stays OPEN** — slice 205 candidates are the README slice-204
   honest gaps: composited film field across overlapping rings, finer curvature rows, the
   pixel sheen A/B. The chain rhythm holds: each slice closes the gap the previous one left.
3. **TIDAL RUSH:** slot a merged #6414 (rung 8 — CPU landing discipline) during this
   session; #6168's chain state moved — re-read before touching.
4. **Do not re-ask the flagship question before 2026-12-16** (#5260's 7-day window; Jon's
   recorded default — keep the six flagships — stands).
5. **Nightly on main: check before merging** (rule 5 / 5a — `scripts/main-ok.sh`; red main
   outranks everything, 2-hour fix window, harness-only fixes taken without asking).

## Open questions

- None filed this session (#605 — questions live in issues, never here). Carried: #5260
  (defaulted — six flagships stay), #1712/#3244/#2971 (waiting-jon, the ladder skips them).

## Lessons from this session (each cost something)

- **A new literal can contain an old slice's pinned substring.** `it.mesh.geometry.computeVertexNormals()`
  contains slice 202's pinned `mesh.geometry.computeVertexNormals()` and would have turned
  that frozen pin red; the fix is a distinct receiver name (`ringGeo.`), not editing the old
  pin. Grep the pin file for every substring you are about to add BEFORE committing.
- **Mutants are in-memory string plants, never disk edits** — so a headless runtime probe
  that imports the real module runs CLEAN even during a `--mutate` run; mutant detection
  lives entirely in the source pins evaluated against the mutated text. Register new
  mutants in grindcheck's `RULES` list or `--mutate` sweep never spawns them.
- **The film lives inside the ring's own footprint** — that is why grindswell's probe
  numbers did not move: the basin's swell field (`rippleSwellY`) never hears the ring's
  geometry. A presentation slice that re-shapes only its own mesh cannot move a law's probe.
- **Checkpoint law in practice:** design comment → implement → commit → mutants → push +
  issue comment, one increment at a time. The pushed branch stayed decodable throughout.

## Housekeeping at exit (this close-out)

- STATE.md committed to main via its own PR (step 9 — a game merged).
- `node scripts/statepark.mjs park c` after the merge, from the worktree.
- Shift report: `SHIFTREPORT_NOTES=/tmp/forge/c-shift-notes.json SHIFTREPORT_PUSH=1
  node scripts/shiftreport.mjs`.
- Dev server on :5181 stopped with `scripts/devstop.sh` (the only stop path).
- Lane worktree left detached at origin/main (the prescribed post-merge lane state).
