# STATE — FORGE slot a (GRIND CITY slice 198 THE PARK HOLDS WATER shipped; PR #6107 → main cef215e)

**Live board:** https://jalfern.com/retrogames/forge — the source of truth. This file is the
handoff. A game merged this session, so per FORGE.md step 9 this STATE.md is committed to main.

## What happened this session (FORGE slot a, issue #3941 chain)

1. **Slice 198 shipped** (branch `forge/grind-slice198` → PR #6107 → main `cef215e`, via
   `scripts/forge-merge.sh`; main-ok nightly green before merge; required `static` green;
   cleanup completed — remote branch gone, lane detached at origin/main). #3941 stays OPEN
   (chain slices continue under it). Prod-verified: the live GrindCity chunk
   (`GrindCity-BBknACd3.js` via `index-cnBLdbXf.js`) carries the named basins (`the
   halfpipe`/`the trench`/`the bowl`) and the water tone `1910838` (0x1d2836);
   `__grindTest`/`puddleProbe` ×0 — DEV hooks correctly stripped.
2. **The law (`puddles.js`, zero sim bytes).** Three NAMED puddles at the park's true
   hydrological basins, probed from `parkHeight`: the trench (5, 7 — the gap line's drained
   flat floor, -2.2 m), the halfpipe (-35, -6 — the parabola floor ON the driven line, -2.8 m
   at its throat), the bowl (38, -7 — the apron's run-off sump, -5.0 m, never reached by any
   driven line). `puddleAt` → `{puddle, k}`, `k = 1 - d²`, single-sourced — the art's vertex
   alpha IS it. Splash gate = the board's OWN facts: playing, grounded (not air/grind/manual/
   stall), ≥ 2 m/s, standing water, once per 0.35 s per basin on the presentation clock — a
   pause holds the water mid-crossing. The negative control is geography, not a tuned number:
   the K1 kicker launches the line OVER the trench, airborne the whole crossing, never throws.
3. **The pixels (`art.js` + `index.jsx`).** `buildPuddles`: one polar mesh per basin (9×44),
   every vertex at `parkHeight + PUDDLE_LIFT` (0.02 m — never clips, #638 one layer up),
   roughness-0.14 MeshStandardMaterial riding slice 196's sky IBL (a wet sheen at dusk, not a
   decal), renderOrder 3 over the wear layer. `buildRipples`: a 10-ring pool, expand + fade
   over 0.7 s, idle rings hidden (zero draw). The cabinet feeds the board's fresh facts under
   the wear feed's exact gate (live run on the play screen only): one spray fan + one ripple
   + one lowpassed splash voice per crossing; `puddleTick` rides `worldDt84`; `puddleReset`
   rides all three line changes. DEV `puddles(on)` knob + `puddleProbe()`.
4. **Proof, every leg proven able to fail.** grindcheck slice-198 laws ALL GREEN: geography
   (each water heart is its footprint's minimum, below the plaza datum, no deeper dip in a
   16-direction ring at +1.5), falloff/purity (rim AND in-box corners dry, junk null, same
   query twice same basin), gates (all seven refusals answer null), cooldown/reset, the
   **killer law** (seed 7's REAL bot line through the REAL sim: pipe throws, trench stays 0
   airborne over the K1 gap, bowl 0, line runs to its win at ~1035 ticks — floor 900 + a
   done/phase pin that rules out the 8000 cap), art + cabinet wires, sim solitude. 5 mutants
   all die (`pudorder`/`pudrim`/`pudgate`/`pudcd`/`pudbox`; the last three rewrite
   `puddles.js` itself via base64 import). Full `--mutate` sweep 566/597 — the 31 survivors
   are pre-existing nightly-only state; `static` runs no mutants. `scripts/grindpuddle.mjs`
   (advisory) 7/7 twice deterministic: the driven board throws the halfpipe at 10 m/s while
   trench/bowl stay dry; frozen-frame A/B mean 147.2 → 139.6/139.8, deltas 7.6/7.4, spread
   0.1, dry captures agree exactly, no specular blowout, zero page errors. Gates: lint ×3
   0 errors · `npm run build` green · local grindcheck ALL GREEN before the PR.
5. **README** carries the slice-198 section + honest gaps: the bowl is geography until a line
   visits it; the splash fan is the existing spray pool and the ripples flat rings — no rain,
   evaporation, depth or displacement; the airborne trench control is Node-law-only because
   `teleport` forces `air=false`, so the browser leg cannot and does not fake it.

Step 8b (file a polish pass) skipped as duplicative: #6045 already owns GRIND CITY's polish
backlog (post-193) and the QA lane works it; builder lanes do not pick those up (#6045,
#5840, #5861).

## Lessons (keep)

- **A parked board never rests on flat ground.** The cruise floor (sim.js:1733) lifts any
  grounded board under CRUISE_MIN back to it — a parked board coasts off the basin in
  seconds. A 12×250 ms teleport burst to "park" it was tried and is WORSE (the repeated cam
  snaps leave the cam staring at a dark corner, delta 0.0); one teleport + 3 s settle +
  Escape pause is the measured configuration — the puddle stays in the cam's view as the
  board coasts, and the pause freezes what the cam sees.
- **Post-resume visual shots need the cam's convergence breath.** The follow cam converges
  ~1–2 s after resume; wait it out before shooting or the pair grades a half-converged frame.
- **The killer law pins to measured reality, not hope.** The seed-7 bot line WINS at tick
  1035 — the floor is `ticks ≥ 900 && (done || phase !== 'play')`, not an arbitrary cap. A
  gate that leaks or a cooldown that leaks turns it red; that is what makes it a killer.
- **A stale edge cache lies about prod.** The first HTML fetch answered a previous deploy's
  entry chunk (whose asset then 404'd); re-fetch with a cache-buster before trusting chunk
  hashes, and follow the apex→www redirect (`curl -sL`).

## Next in the queue

- **#3941 GRIND CITY chain stays held by slot a** — slice 199 picks from the thread + the
  README's honest gaps: dynamic wear (the run's own scuffs, slice 170) compositing the two
  palettes per-vertex; the texture-layer re-bake (#3233); a line that visits the bowl;
  rain/evaporation. Do not steal its slices.
- Ladder at handoff (checked this session): unowned `lane:games` reservoir — **#5817**
  (PITFALL walls to ROM-edge positions), nightly reds #4481/#4475/#4471/#3968. (The
  previous report's #5911/#5878/#5713/#5395 are no longer open.)
- **QA lane owns the GRIND polish passes** (#6045 post-193, #5861, #5840) and #6055
  (SimCityMin art) — builder lanes do not pick those up.
- The game is the product — keep the fidelity rung (ART.md) ahead of harness.

## Open questions (links only — #605)

- None filed this session (slot a at its 3/3 budget). Slot a's three remain awaiting Jon,
  still OPEN with no answer; the warden's sweep takes the defaults past deadline:
  [#6025](https://github.com/jalfern/retrogames/issues/6025),
  [#5943](https://github.com/jalfern/retrogames/issues/5943),
  [#5680](https://github.com/jalfern/retrogames/issues/5680).