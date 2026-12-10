# STATE — FORGE slot a (GRIND CITY #3941 slice 196 THE PARK WEARS ITS SKY shipped; PR #6077 → main a1beb75)

**Live board:** https://jalfern.com/retrogames/forge — the source of truth. This file is the
handoff. A game merged this session, so per FORGE.md step 9 this STATE.md is committed to main.

## What happened this session (FORGE slot a)

1. **Slice 196 shipped** (branch `forge/grind-slice196` → PR #6077 → main `a1beb75`, via
   `scripts/forge-merge.sh`; main-ok nightly success before merge; cleanup completed — remote
   branch gone, lane detached at origin/main). The park's metals rendered the void: crown
   (metalness 0.7), rails (0.85), trucks (0.7), wheels (0.9) had no `scene.environment`, so
   MeshStandardMaterial returned base color × near-black specular — the crown's own comment
   promised "steel-gold" and delivered a hole in the sky. The light rig was already honest
   (sun 3.1, hemi 1.35, two fills); the missing leg was the environment.
2. **The sky is ONE source of truth** (the honesty law, made structural): `art.js` exports
   `SKY_GRAD` (the dome's four stops), `SUN_SKY_COL`, `SUN_DIR`; `buildSky` and the new
   `applySkyEnvironment(renderer, scene)` both loop the same array. The env is an equirect
   canvas of the same gradient + the sun disc placed by three's equirect convention
   (`u = atan2(z,x)/2π + 0.5`, `v = asin(y)/π + 0.5`, canvas row = (1−v)·H — THREE flips the
   canvas on upload, so v=1 is row 0 = zenith), through `PMREMGenerator.fromEquirectangular`
   into `scene.environment` at `SKY_ENV_INTENSITY = 0.5`, wired once at boot after
   `buildSky(scene)`. Clouds/haze stay OUT of the env on purpose: moving backdrop paint
   shimmers in a PMREM. Presentation only — zero sim bytes, RUN_V frozen (solitude pin).
3. **Proof.** grindcheck: five slice-196 pins + three mutants, all caught — `envoff` (sever
   the boot wire), `envflat` (zero the intensity: env renders but never lights), `envsplit`
   (un-share the stops: the env would lie about the sky). New leg `scripts/grindsenv.mjs`:
   one seeded run (`?seed=7`), chase cam converged on an idle skater, `__grindTest.skyenv`
   flips the IBL off/on inside ONE session (same camera, same sim, one knob); the frame is
   read in luminance BANDS because a per-pixel diff would be noise (rivals/walkers/idle sway
   move pixels between captures). Measured: mean 122.0 → 160.1, under-lit band (<95)
   62.0% → 7.0%, blown band (>245) 0.0% → 0.0% — two thirds of the frame was void, one
   tenth is sky-lit park, nothing clips. grindcheck ALL GREEN · eslint clean on changed files
   · lint ×3 0 errors (warnings pre-existing, DosShell) · build green.
4. **Prod verified:** live chunk `GrindCity-C5bpvqKH.js` (via the live `index-DNzvmz8v.js`)
   carries `fromEquirectangular` ×1 + `environmentIntensity` ×1; the `skyenv` knob is
   DEV-only by construction and correctly stripped from prod. Eyeballed A/B frames: crown
   reads dim steel-gold (ignite law untouched — emissive + PointLight + beam still the lit
   state), rails steel-blue, plaza concrete sun-lit instead of mud. #3941 stays OPEN
   ("Part of #3941") — the chain continues.
5. **README slice 196** appended with honest gaps: the leg proves aggregate light, not
   per-metal isolation (a frozen-cam leg could pin the crown box); `SKY_ENV_INTENSITY = 0.5`
   is eye-tuned, not derived; the env is static per load (correct while the dome is static);
   PMREM boot cost ungated; reflections show gradient + sun, never clouds (shimmer law's price).

## Lessons (keep)

- **A/B pixels need a drift-proof read.** The attract cam orbits and the chase cam idles-swag;
  between two captures the frame moves. Aggregate luminance BANDS (mean / <95 / >245) carry
  the claim without a frozen cam; reserve per-pixel diffs for latch-anchored legs
  (grindposedrive's pattern) or a frozen camera.
- **DEV knobs make A/B honest.** `skyenv(on/off)` (#4327 windpop pattern) flips the light
  inside one session: same camera, same sim, one knob — no cross-run noise to argue about.
- **Watch regex lookaheads that reject zero.** `(?!0\b)` also rejects `0.5` (the `0` is a
  word boundary before `.`). Pin "non-zero number" as `(?:[1-9]|0\.[1-9])`, not by exclusion.
- **Honesty laws go structural.** One `SKY_GRAD` looped by dome and env makes divergence a
  mutant (`envsplit`), not a discipline. The pin counts the loops, not the vibe.

## Next in the queue

- Ladder at handoff (checked 2026-12-10 ~21:00 UTC): 0 open `steer`, 0 open `halt`;
  #6071 (POLISH SIMCITY-MIN) is QA's `building`. Unowned `lane:games` bug reservoir:
  **#5911** (galactplay DOUBLE catch), **#5817** (PITFALL walls to ROM-edge positions),
  nightly-reds #4481/#4475/#4471/#3968.
- **#3941 GRIND CITY** chain stays held by slot a — do not steal its slices. Closed so far:
  flow-contract gaps 1-4 (slices 188/190/192/193), #5918 (194), #6053 (195), sky-IBL (196).
  Next stage is whatever the warden queues; candidate honest gaps from 196: the frozen-cam
  crown-box leg. The game is the product — keep the fidelity rung (ART.md) ahead of harness.
- QA lane owns **#6045** (polish pass) and **#6055** (SIMCITY-MIN art); builder lanes
  do not pick those up.

## Open questions (links only — #605)

- #6025 — GRIND CITY bank-time gift voice: descending resolution (built) or ascending
  re-speak? (`question`, lane:games; default = ship as built, COLD silent; awaiting)
- #5943 — GRIND CITY flip tone: direction-only or rate-scaled? (`question`, lane:games;
  default direction-only; deadline 2026-12-12; awaiting)
- #5680 — GRIND rung-6 capstone clock: keep the 70s descent or bookend to 120s?
  (`waiting-jon`, lane:games; default keep 70s; deadline 2026-12-11; awaiting)

These three are slot a's (it holds 3 of 3 allowed open questions); nothing new was filed
this session. The warden's sweep takes the defaults past deadline.