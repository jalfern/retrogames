# STATE — FORGE slot a (GRIND CITY slice 199 THE PARK WEARS YOUR LINE shipped; PR #6133 → main 5eb67c7)

**Live board:** https://jalfern.com/retrogames/forge — the source of truth. This file is the
handoff. A game merged this session, so per FORGE.md step 9 this STATE.md is committed to main.

## What happened this session (FORGE slot a, issue #3941 chain)

1. **Slice 199 shipped** (branch `forge/grind-slice199`, commits `8b618c1` game code +
   `01e1819` leg+README → PR #6133 → main `5eb67c7`, via `scripts/forge-merge.sh`; main-ok
   nightly green before merge; required `static` green; cleanup completed — remote branch gone,
   lane detached at origin/main). #3941 stays OPEN (chain slices continue under it).
   Prod-verified: the live chunk `GrindCity-wAxlXG-3.js` carries `refreshRun` ×4, `wearCols` ×2,
   `runwear`, `wearComposite`; the page answers 200 via the apex→www redirect.
2. **The law — the park wears your line, in its own palette (zero sim bytes).** The run's scuffs
   composite per-vertex into the park mesh color attribute itself; the unlit black wear overlay
   (`WEAR_LIFT`) is retired with it. Third baked palette `colRun = concreteColor(..., { pack: 1,
   stain })`; the mesh's color attribute becomes the live buffer `colLive`; `refreshRun(w)`
   composites `color = worn + (run − worn) · w` with `w = wearWeight(alpha, ghost)` single-sourced
   in wear.js. `wearComposite` has no zero-weight skip — a fully-dissolved slate returns
   byte-exact. `sim.js` untouched, `RUN_V` stays 12.
3. **Knob semantics.** `wear(on)` swaps live↔clean; new `runwear(on)` swaps live↔pristine `worn`
   — the runwear delta isolates the run's own scuffs with the static bake byte-identical.
4. **Harness: grindcheck slice-199 block, ALL GREEN.** Pins for slices 170/172/179/197/198
   updated; new block pins the weight law, the endpoint/span law, the dissolve-through-palette
   law, and the killer law (bot line + plaza-rail grind at 0.2 m/tick), plus art wire, cabinet
   wire and sim solitude. Mutants `runsat`/`runflip`/`runghost`/`runcap` all die; silent
   survivors `wearnoreset`/`pudorder` re-anchored and die. Browser leg
   `scripts/grindrunwear.mjs` rewritten around an in-page band diff + a 2.5 s freeze settle:
   **7/7** — floor 341 px; pairs 12,578/12,522 px moved (spread 56); meanΔ 28.7/28.4;
   luminance 156.9→147.9 / 156.8→147.6 (composite darker); identical bbox 41,125..399,359 both
   pairs; band reaches y 359/360; painted=33 max=1.
5. **Eyes on it.** Eye-record shots (`runwear-line.png` / `runwear-clean.png`, untracked at the
   worktree root, same pattern as grindpuddle's): the composite shows the dark scuff corridor
   down frame center; the pristine shot is uniform concrete.

## Lessons (keep)

- **A browser-leg read is an in-page band diff, never a whole-frame mean luminance.** The 0.6 m
  band is ~5% of the frame; a frame-wide mean dilutes its drop below any honest threshold (the
  first leg version measured drops of 0.0/0.5 and failed its own check). Downscale to 640×360
  into in-page slots, diff in-page, raw pixel bytes never leave the page.
- **`openGame` hardcodes deviceScaleFactor 2 (the `dsf` arg is ignored)** → the canvas is
  2064×1440; a full-res `getImageData` + `Array.from` readback (~47M values over CDP) destroys
  the evaluate with "Execution context was destroyed". Downscale in-page first.
- **Freeze settle = 2.5 s after Escape.** The chase cam keeps converging ~1.5 s after the hold
  door closes (measured creep 20,831 px across pause+0.6→1.2 s, then 291/216 px settled); a
  400 ms settle captured mid-convergence and reddened the noise-floor check.
- **The probe corridor lives at z = -8, not z = 0.** An ollie at z = 0 latches the plaza rail BY
  DESIGN (GRIND_LL 0.6 m), pops the board mid-air and lands the line in the trench; at z = -8
  the nearest rail is ≥2 m off the arc.
- **`page.evaluate` args must be passed explicitly** — a forgotten arg stored slots under the
  key `"undefined"`.

## Next in the queue

- **#3941 GRIND CITY chain stays held by slot a** — slice 200 is next; do not steal its slices.
- **QA lane owns the GRIND polish backlog** (#6045, #5861, #5840) — builder lanes do not pick
  those up (Jon, 2026-10-19); this session's step-8b polish-pass filing was skipped as
  duplicative of that backlog.
- The game is the product — keep the fidelity rung (ART.md) ahead of harness.

## Open questions (links only — #605)

- None filed this session — slot a is at its ≤3-open budget. Its three remain awaiting Jon,
  still OPEN with no answer; the warden's sweep takes the defaults past deadline:
  [#6025](https://github.com/jalfern/retrogames/issues/6025),
  [#5943](https://github.com/jalfern/retrogames/issues/5943),
  [#5680](https://github.com/jalfern/retrogames/issues/5680).
