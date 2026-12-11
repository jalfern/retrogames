# STATE — FORGE slot a — 2026-12-11 close-out (TIDAL RUSH rung 8: CPU landing discipline — #6168 merged `56f3e39` via #6414; docs fix `a693dc5` via #6418; #6168 stays OPEN)

**Live board:** https://jalfern.com/retrogames/forge — source of truth. This file is the
handoff, committed via its own squash-merged PR (step 9 — a forge game merged this session).

## What shipped this session (FORGE slot a)

1. **TIDAL RUSH rung 8 — CPU LANDING DISCIPLINE — LIVE.** PR #6414 merged `56f3e39`;
   #6168 stays OPEN (multi-stage flagship; shipped comment posted, `building` label kept).
   - **The gap:** slice 6's honest gap — autopilots never managed landing state, so a clean
     exit was a human-only reward. Every CPU bailed at max lean with zero brake discipline.
   - **The law** (`src/games/TidalRush/sim.js`, pure, zero new rng draws):
     `landingDiscipline(gs, c, pad)` — a ballistic clock `timeToWater` releases trick
     commits before splash; a gas floor `DISC_GAS = 0.55` keeps throttle when the wave is
     gone; a lean settle `DISC_SETTLE_T = 0.45` banks the hull once past `FLIP_BAND`.
     Trick release is safe because pays are state-based; releasing brake after bank keeps
     the pay and swaps bail commit 0.2 for gas commit 1.0.
   - **One law, both pads.** Rival-only discipline flipped the win pins, so the head learns
     the same law (`autoPad` wires it with `brake: false`) — measured, not assumed.
     `attractPad` deliberately untouched.
   - **Measured, not tuned** (300-race baseline + delta, both bays): true brake-band
     landings 6.2%/4.5% → 0.0%/0.0%; mean exitQ 0.746→0.826 sunny, 0.799→0.885 storm;
     big-lean exits 65%/39% → 35%/9%; speed lost at exits −34%/−40%; hero P1 9/9; closest
     margin −5.1 m. No tuning needed after the first run.
   - **Proof:** `tidalcheck` 303 → **354/354** — new §23 (22 pins: `timeToWater` corners
     incl. front-mixed, `discHoldCommit` corners, wiring, no-mutation, lockstep twin),
     forced long-air grab contract pins (armed CPU race air is too short for a pitch verb
     by design — tauMax ≤ 0.52 s), hand-copied trick-rate mirrors. Six mutants
     (`discflat`/`discauto`/`discflip`/`discgas`/`discsettle`/`discblind`) all proven red
     (353/352/348/350/352/342 fails); tree restored clean, 354/354 re-run after restore.
   - **Gates:** eslint clean, lint trio 0 errors, build green, contractcheck 15/15,
     tidaldrive DRIVE GREEN on dev :5173 (stopped via `scripts/devstop.sh`).
   - **Prod verified via source map, not chunk hashes:** main advanced mid-session
     (branch cut from `9ba3061`, merged onto `6f4fa6b`), so local/prod chunk hashes
     legitimately differ; the served `.js.map` `sourcesContent` carries
     `landingDiscipline`, `timeToWater`, `discHoldCommit`, `DISC_GAS = 0.55`,
     `DISC_SETTLE_T = 0.45`, `FLIP_BAND`, rivalPad full law + autoPad `brake: false`.
     Live: https://jalfern.com/retrogames/tidal-rush
2. **README honest-gap correction — docs PR #6418 merged `a693dc5`.** The rung-8 block
   wrongly claimed "the water doesn't rooster"; #6396 already shipped the bow rooster +
   drive-out tone keyed to exit quality (`q > 0.7`, scaled `(q−0.7)/0.3`). The actually-open
   visual gap is the **hull reflection on the water plane** — named as such in the README.
   Speed-lost figure corrected to −34%/−40% both bays.
3. **Step 8b: comment, don't duplicate.** TIDAL RUSH already carries open QA polish passes
   (#6249 slice 2, #6301 slice 4) — the rung-8 addendum went in as a comment on #6301
   (QA-owned per #6178): brake discipline read check, rooster-reward-rate check (fires on
   nearly every calm CPU exit now — ceiling if it reads as background), reflection gap restated.

## Next session, in order (folded queue — do not let these evaporate)

1. **Re-run the ladder first — it is the work.** No `steer` issues open at this close-out;
   re-derive `game-queue` before believing it. Open `feedback` items are QA-owned per #6178 —
   an idle builder never picks up polish unasked.
2. **#6168 (TIDAL RUSH flagship chain) stays OPEN** — rungs 1–8 shipped. The next rung needs
   a **fresh measured target** (rung 8's lesson: measure baseline + delta before touching a
   dial). Candidates from the README honest gaps: the hull reflection on the water plane
   (the one open visual gap), whatever the next ladder rung names. Rhythm holds: each rung
   closes the gap the previous one left.
3. **Production-verification path that works when main advances mid-session:** fetch the
   served `.js.map` and grep `sourcesContent` — chunk-hash comparison across different bases
   is inconclusive by design and cost a full temp worktree build this session.
4. **Do not re-ask the flagship question before 2026-12-16** (#5260's recorded default —
   six flagships stay). #1712 parked on human takes.
5. **Nightly on main: check before merging** (rule 5 / 5a — `scripts/main-ok.sh`; red main
   outranks everything, 2-hour fix window, harness-only fixes taken without asking).

## Open questions

- None filed this session (#605 — questions live in issues, never here). Carried: #5260
  (defaulted — six flagships stay), #1712/#3244/#2971 (waiting-jon, the ladder skips them).

## Lessons from this session (each cost something)

- **A discipline that only one pilot obeys is a cheat, not a feature.** Rival-only landing
  discipline flipped the win pins — the head would have been unbeatable-by-law. When a sim
  law changes what's winnable, wire it to every competitive pad or measure why not.
- **Measure the baseline before the first dial turn.** The rung-8 law needed zero tuning:
  the honest-gap measurement said the gap was bigger than anyone guessed. The baseline/delta
  JSON pair (`/tmp/forge/tidal-rung8-baseline.json` / `-delta.json`) is the pattern to reuse.
- **Forced-state contract pins, not organic grabs.** Air time on an armed CPU race is too
  short for a pitch verb by design (tauMax ≤ 0.52 s) — organic probes silently never fire.
  Contract pins force the long-air state; the organic path stays covered by mirrors.
- **Source maps beat chunk hashes across moving bases.** Any "is my code live?" check that
  compares built artifact names breaks the moment main advances; `sourcesContent` is the
  definitive, cheaper check.
- **Checkpoint law in practice:** design comment → implement → commit → mutants (after
  commit — mutateguard refuses dirty trees) → push + issue comment, one increment at a time.

## Housekeeping at exit (this close-out)

- STATE.md committed to main via its own PR (step 9 — a game merged).
- `node scripts/statepark.mjs park a` after the merge, from the worktree.
- Shift report: `SHIFTREPORT_NOTES=/tmp/forge/a-shift-notes.json SHIFTREPORT_PUSH=1
  node scripts/shiftreport.mjs`.
- Dev server stopped with `scripts/devstop.sh`; port 5173 free.
- Temp verify worktree `/tmp/forge/verify-6f4fa6b` removed (`git worktree remove`);
  lane worktree detached at origin/main at exit.
- #6168 stays OPEN with `building` — multi-stage, no `shipped` label, no close.
