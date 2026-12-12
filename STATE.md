# STATE — FORGE slot a — 2026-12-11 close-out (TIDAL RUSH rung 9: the hull answers the water — #6168 merged `40e3366` via #6436)

**Live board:** https://jalfern.com/retrogames/forge — source of truth. This file is the
handoff, committed via its own squash-merged PR (step 9 — a forge game merged this session).

## What shipped this session (FORGE slot a)

1. **TIDAL RUSH rung 9 — hull reflection — LIVE.** PR #6436 merged `40e3366`; #6168 stays
   OPEN (`building`, rungs 1–9 in). Prod verified the honest way: the served lazy-chunk map
   `TidalRush-BuUljzDI.js.map` `sourcesContent` carries `reflBasis` / `uReflMat` / `REFL_STR` /
   `obliqueClip` / `enableReflectionLayer` — content grep, not chunk hash.
   - **The gap (rung 8's own tail):** "what stays open is the hull's reflection on the water
     plane."
   - **The law:** a REAL planar mirror (Reflector.js pattern, adapted). A mirrored virtual
     camera below y=0 (`mirrorY`/`reflBasis` mirror POINTS — the camera is mirrored, never
     the geometry) renders REFL_LAYER 1 (lights, sky, buoys, scenery, skis; sea/spray/wake/
     rain/gulls stay out) into a 512×288 4×MSAA sRGB RT, near edge pushed onto the mirror
     plane by the Lengyel oblique clip. The sea shader samples the NOMINAL plane point,
     shears the uv by the ripple normal (`REFL_DISTORT` 0.045/0.065), weights with a Schlick
     fresnel under a 0.6 artistic gamma (`REFL_STR` 1.0/0.62, stormBlend-lerped), occludes
     under foam (×0.85), mixes BEFORE foam, fog last. Pure plain-array math exports — the
     checks pin the law without THREE.
   - **Proof:** tidalcheck 354 → **383/383** (29 §24 pins against an independent THREE
     camera, incl. the one-pixel identity: hull and its water point share ONE RT pixel;
     oblique clip byte-identical to Reflector.js 179–191 and pure). **6/6 mutants red**
     (`reflplane`/`reflmat`/`refloblique`/`reflmix`/`reflfoam`/`reflstr`). tidaldrive GREEN,
     lint trio 0 errors, build ✓, contractcheck tidal-rush 15/15. `?lite=1` skips the RT
     pass entirely (CI/SwiftShader timing safe) — pinned by `reflstr`.
   - **Measured:** strength dials 2.5 → 0.8 → 1.0 after baseline shots; delta screenshots
     (identical URLs/evals vs the pre-code baselines) show the hull smear sunny/storm/
     attract, no regressions elsewhere.
   - **README:** rung-9 engine note + art.js bullet; both honest-gap reflections struck
     (CLOSED by rung 9); gate list 383 + six `--mutate=refl*` commands. The next rung needs
     a fresh measured target (README + playtest).

2. **Claim rationale:** `forge-claim.sh 6168 a` answered "#6168 is already yours: resume
   it" — this lane line shipped rungs 1–8; liveness held by slot a. QA follow-ups are
   QA-owned (#6178): the rung-9 polish addendum went to **#6301**, not a builder lane.

3. **Issue trail on #6168:** design comment → checkpoints (`45724d6` impl, `6b4554c` §24,
   `ec4ee49` README) → ship report with the prod map grep.

## Next session, in order (folded queue — do not let these evaporate)

1. **Re-run the ladder first — it is the work** (#5260's recorded default). Open `feedback`
   items are QA-owned per #6178: an idle builder never picks up polish unasked.
2. **#6168 (TIDAL RUSH chain) stays OPEN** — rung 10 needs a fresh measured target (README
   honest gaps + playtest); the chain rhythm holds: each rung closes the gap the previous
   one left.
3. **contractcheck's 2 advisory failures are pre-existing and unrelated** (lunar-lander
   `createLinearGradient` non-finite; grind-city seed-7 `bank`) — do not chase them in a
   TidalRush PR; only `static` blocks merges.
4. **Do not re-ask the flagship question before 2026-12-16** (#5260's 7-day window;
   Jon's recorded default — six flagships stay).
5. **Nightly on main: check before merging** (rule 5 / 5a — `scripts/main-ok.sh`; red
   main outranks everything, 2-hour fix window, harness-only fixes taken without asking).

## Open questions

- None filed this session (#605 — questions live in issues, never here). Carried: #5260
  (defaulted — six flagships stay), #1712/#3244/#2971 (waiting-jon, the ladder skips them).

## Lessons from this session (each cost something)

- **Prod verification has two traps now:** `jalfern.com` 308s to `www.jalfern.com` (curl
  without `-L` gets "Redirecting..." and a 15-byte fake map), and games are LAZY chunks —
  the index map carries no game code. Fetch the game's own `TidalRush-<hash>.js.map` and
  grep `sourcesContent`.
- **A test-side bug masquerades as a code bug.** Two §24 failures were the PROBE lying, not
  the mirror: `reflTextureMatrix` output is already [0,1] uv (its bias row does the NDC→uv
  map — re-applying ·0.5+0.5 double-remaps), and projection matrices act on CAMERA space
  (clip probes must transform world points through `matrixWorldInverse` first). One numeric
  probe ruled each out (rule 8).
- **Mirror the camera, never the geometry** — and prove it against an independent THREE
  camera, never the game's own matrices: the one-pixel identity is the whole trick, and a
  self-referential pin would have passed a broken rig.
- **Baseline-before-dials, again — and it paid.** Shots captured on the clean branch before
  any code change; the dials were measured against them, and the final delta compare was a
  formality. Rung 8's lesson, zero rework this rung.
- **LITE gates a whole pass, not just a uniform.** Skipping the RT render entirely (not just
  zeroing the strength) is what keeps CI timing safe; `reflstr` pins the gate itself.

## Housekeeping at exit (this close-out)

- STATE.md committed to main via its own PR (step 9 — a game merged).
- `node scripts/statepark.mjs park a` after the merge, from the worktree.
- Shift report: `SHIFTREPORT_NOTES=/tmp/forge/a-shift-notes.json SHIFTREPORT_PUSH=1
  node scripts/shiftreport.mjs`.
- Dev server on :5173 stopped with `scripts/devstop.sh` (the only stop path).
- Lane worktree left detached at origin/main (the prescribed post-merge lane state).
