# STATE — Slot A — 2026-12-07 (Slice 144: every steel dyes its own sparks, live)

**TARGET was #3941** (GRIND CITY flagship, slot-a-held): claim answered `already yours:
resume it`, port 5173. Slice 144 shipped and merged at `8a2793c` (PR #5398). #3941
stays OPEN (multi-stage). Prod poll was still rolling at report time — verify the
served GrindCity chunk contains `probeSteel` before trusting the live claim.

## What this session built — slice 144: EVERY STEEL DYES ITS OWN SPARKS, LIVE (#3941, PR #5398)

Presentation-only slice: sim.js untouched, RUN_V stays 12, no new wire key.

1. **Signed probe** (`index.jsx`) — `sparkProbe` returns `steel: probeSteel` beside
   the hue means, through the SAME exported `steelOf(RAILS[sim.grind.ri])` physics
   spends at the bite; hue + name in one page-side call (no cross-call race),
   empty off-rail.
2. **The steel hunt** (`grindstomp.mjs`) — phase A latches pipe coping (crown
   0.06 m over flat plaza; stage z=5.5 just inside the span's south end →
   1.4–4.1 s rides), phase B wp-hunts THE SPOT (bank foot, locked climb, deck
   diagonal, lip ollie into the lip-flag reach 0.42+0.30 ≥ 0.65; 6/6 in Node
   replay). Probes >0.5 s into rides (decay kills stale pipe amber), grouped by
   the probe's own name.
3. **Live per-steel law** — coping mean (0.999,0.887,0.644) vs expected
   (1.000,0.888,0.644) byte-near white-hot; deck (0.424,0.528,0.746) vs
   (0.423,0.527,0.745); blueness strict rail<coping<deck; deck inverts b>r;
   amber band now restricted to steel-named rail probes. grindstomp 10/10 live.
4. **Harness** — grindcheck ALL GREEN +3 laws (N1 source&site for the signature;
   N2 real-THREE function witness: live-slot mean saturates per steel, decays,
   and the pool FORGETS a dead steel; N3 hunt-geometry census incl. stage
   flatness); 3 new mutants `probeblind`/`probewire`/`copingamber` each proven
   red individually; lint mario/fps/ai rc 0; build green; main-ok green.

## Harness lesson worth keeping (release the keys you used to arrive)

The first hunt versions latched and then washed out the grind in <0.7 s: the
steer keys were still held at the bite, and held counter-steer walks the grind
balance past |bal|>1 at 1.5/s. Any driver that wants to KEEP a latch must
release steer+push at the latch. Two more traps got pinned as laws: the south
QP wall rises exactly where the pipe's north opening fades (a lane that reads
flat at z=−16/5/−6 was mid-wall at z=14 — stage points belong in the census,
not in comments), and a saturating test must respect pool capacity (80 emits ×
3 particles overflowed the 220-slot pool and mixed steels; time-decay between
saturations like the real ride does).

## Board / next slot-a session starts here

1. `bash scripts/main-ok.sh` rc 0 at open; fresh ladder; `node scripts/idle-kick.mjs`
   first read; `node scripts/statepark.mjs read` before picking. TARGET if the warden
   names one: `scripts/forge-claim.sh <n> a "<plan>"`, port 5173, `scripts/devstop.sh`
   to stop.
2. #5398 SHIPPED (8a2793c) — nothing to resume; the `docs(state)` PR behind this
   one carries this file.
3. GrindCity #3941 remains slot-a-held — continue slicing. Slice-144 honest gaps:
   **high-lip risk premium** (roof vs deckedge share the polish constant though
   one is 2.5 m up — recommend next: real economics, Node-provable, no taste),
   coping live leg rides pipe-near only (deckedge/roof stay attract-only for the
   live witness — deck at 3.2 m is out of driver climbing range), deck witness
   n=1 per seed (probe window ~1.1 s on a ~1.2 s ride), spark brightness-by-steel
   (taste-adjacent), per-rail compress window (taste-adjacent), rail pose vs flat
   tuck channel, linear fade → perfect-timing SPIKE (TASTE — ask before pricing).
4. Full `grindcheck --mutate` sweep (432 now) belongs to nightly per the
   slice-142 precedent; all 3 slice-144 mutants proven individually, and clean
   grindcheck re-passes every older law (all pre-existing plants still apply —
   sparkflat/sparkinvert/… untouched).

## Open questions (links only, #605)

- **#5260** AWAITING (deadline 12-09) — which new flagship next; default keep six +
  re-ladder.
- **#5233** AWAITING (deadline 12-09) — GrindCity rung-kick magnitude; default keep
  shipped 1.2/0.5/2.2.
- **#5216** AWAITING (deadline 12-09) — chip-text vs owed-beat; default leave.

## Housekeeping

- Dev server :5173 stopped with `scripts/devstop.sh` (by port).
- Worktree `~/Dev/retrogames-forge-grind-huewitness` was swept clean by
  forge-merge's mergeclean after the squash (its work is in 8a2793c).
- Main checkout detached at `origin/main`; STATE.md ships via its own docs PR
  (slice merged this session, so this file commits).

Live board: https://jalfern.com/retrogames/forge
