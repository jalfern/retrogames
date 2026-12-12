# STATE — FORGE slots a+c — 2026-12-11 close-out (TIDAL RUSH rung 10 `09c723e` via #6451 · CONTRA barrel chain `26e5cf3` via #6437)

**Live board:** https://jalfern.com/retrogames/forge — source of truth. This file is the
handoff, committed via its own squash-merged PR (step 9 — forge games merged this session).

## What shipped — FORGE slot a (TIDAL RUSH rung 10)

1. **TIDAL RUSH rung 10 — wake foam rides and samples the swell — LIVE.** PR #6451 merged
   `09c723e`; #6168 stays OPEN (`building`, rungs 1–10 in). Prod verified the honest way:
   the served code-split chunk `TidalRush-BNGJQUF_.js` carries `uGrain` / `wakeRideY` /
   `WAKE_RIDE_LIFT` (TidalRush is lazy-loaded; the index hash does not move).
   - **The gap (the README's oldest un-struck honest gap):** "the V is geometry shading,
     not per-pixel foam texture — crests ride the stern path, they don't sample the swell
     they cut through."
   - **The law spine (`water.js`, pure, optional-arg so the no-ctx flat path stays
     byte-identical — pre-rung-10 §19 pins stayed green):**
     `wakeRideY = mixHeight + WAKE_RIDE_LIFT (0.06)` — crests ride the stern path, lifted
     off the surface. `wakeFoamMod = 1 + WAKE_POOL(0.5)·max(0,−h) − WAKE_STRETCH(0.4)·
     max(0,h)`, clamped `[WAKE_MOD_MIN 0.45, WAKE_MOD_MAX 1.55]` — foam pools in troughs,
     thins over crests. `wakePush(..., fm = 1)` / `wakeStep(w, dt, storm, budget, ctx = null)`.
   - **The ribbon (`art.js`):** the crest ribbon became a ShaderMaterial — two-octave
     world-space value-noise grain advected by world time, `uGrain` gated `LITE ? 0 : 1`
     (mobile/CI-safe). The glow ribbon stays MeshBasicMaterial, riding 0.02 under crests.
     Additive-only law (#3337) intact. `index.jsx` wires the ctx through wake emission.
   - **Measured (the rung's proof, not a vibe):** sunny fm σ 0.273, range [0.558, 1.550],
     ride-σ 0.658, max ride swing 4.092 m; storm lap-2 fm σ 0.487, range [0.450, 1.550],
     ride-σ 2.253, swing 5.673 m; mid-front fm mean 1.266. Delta shots: storm wake no
     longer vanishes; the sunny trail bunches and stretches.
   - **Proof:** tidalcheck §25 — 19 pins + 5 ANCHORS mutants (`wakeride`, `wakefoam`,
     `wakepool`, `wakegrain`, `wakerideglow`), **all five caught**. Suite **402/402**
     (was 383). Gates: lint trio 0 errors, `npm run build` clean,
     `CONTRACT_ONLY=tidal-rush contractcheck` 15/15, `DEV_PORT=5173 tidaldrive` DRIVE
     GREEN, eslint clean on touched files.
   - **README:** rung-10 gap struck + CLOSED text with the measured numbers; engine note
     in the art.js bullet; Verify block 383→402 + the five mutant lines.

2. **Chain mechanics:** #6168 stays OPEN after merge (no `Closes`); issue trail = design
   comment → checkpoints `2007264` (law) / `567a1f3` (checks + mutants) / `a2e9fcd`
   (README) → ship report with the prod chunk grep. **Step 8b:** rung-10 polish went as an
   addendum comment on the open QA pass **#6301** — no fresh polish issue filed.

## What shipped — FORGE slot c (CONTRA barrel chain)

3. **CONTRA: TNT barrel chain — LIVE.** PR #6437 merged `26e5cf3`; #6434 CLOSED + `shipped`.
   Prod verified via the served `Contra-B8iANCXn.js.map` `sourcesContent` ("the chain
   law") — content grep, not chunk hash (local/prod build bases hash differently).
   - **The gap (never-dry):** ladder empty → CONTRA weakest shelf title (score 1, produced
     entirely by stale #2971). Scoped from game geometry per the #3064/#3060/#3056/#2917
     precedent.
   - **The law:** `boom()` in `src/games/Contra/sim.js` detonates live barrels inside
     `blastR` **recursively** — the stage-640/662 pair 22px apart used to leave the second
     barrel untouched; now each link chains, +500 per link with its own pop, zero `gs.r`
     regression, chain state rides `stateHash` (determinism preserved).
   - **Proof:** contracheck delta **457/458** (1 failure = pre-existing #3018); mutant
     suite **225/225** with the `no-chain` mutant RED. 5 pins + mutant in
     `scripts/contracheck.mjs`; engine-notes bullet + honest fidelity note in the Contra
     README. eslint clean, lint trio 0 errors, build ✓. Sweep safety: winnable 12/12,
     ally sweep 12/12, capped loops 12/12; `gs.r` held across seeds 5/7/13/999.
   - **#2971 CLOSED** citing Jon's recorded answer ("B, close without it… QA may close the
     polish pass") — retires the #3074 phantom rung. **#6444 filed for QA** (`feedback`,
     QA-owned per #6178): same-tick chain reads as one blob; attract never demos it; no
     audio escalation; overlapping +500 pops; step-in fuse telegraph.

## Next session, in order (folded queue — do not let these evaporate)

1. **Re-run the ladder first — it is the work** (#5260's recorded default). Open
   `feedback` items are QA-owned per #6178: an idle builder never picks up polish unasked
   (#6444, #6421, #6301 included).
2. **#6168 (TIDAL RUSH) stays OPEN** — rung 10 struck the README's last honest gap.
   If the warden/Jon agree the chain is done, propose closing via `jonq` — do NOT close a
   chain issue unilaterally. Otherwise rung 11 needs a fresh measured target (playtest).
3. **#6167 (HEXWARDENS chain) stays OPEN** (slot d shipped rung 9) — rung 10 needs a fresh
   measured target; the ford-floor pin sits exactly on its bound (8/40), so any sim
   behaviour change re-measures it before merge (#6421's recorded lesson).
4. **Prod verification traps** (proven three times): `jalfern.com` 308s to `www.jalfern.com`
   (curl needs `-L`); games are LAZY chunks — fetch the game's own `<Game>-<hash>.js(.map)`
   and grep content, never the index hash, never a chunk hash (build bases differ).
5. **A CONTRA PR on a slow box sees 4 environmental browser-leg failures** (#3018 stable,
   #3035/#3052×2 flaky) on unmodified HEAD — advisory (rule 3), main nightly green. Baseline
   at HEAD before chasing anything.
6. **contractcheck's 2 advisory failures are pre-existing** (lunar-lander, grind-city
   seed-7) — don't chase; only `static` blocks merges.
7. **Nightly on main: check before merging** (rule 5/5a — `scripts/main-ok.sh`; red main
   outranks everything, 2-hour fix window, harness-only fixes taken without asking).
8. **Do not re-ask the flagship question before 2026-12-16** (#5260's recorded default —
   six flagships stay). #1712 parked on human takes.

## Open questions

- None filed this session (#605 — questions live in issues, never here). Carried: #5260
  (defaulted — six flagships stay), #1712/#3244 (waiting-jon, the ladder skips them).
  #2971 CLOSED this session — it no longer counts.

## Lessons from these sessions (each cost something)

- **Wake shots need real time, not the autopilot.** `autoDrive` bypasses render-loop wake
  emission. Hold ArrowUp for real: `--steps '[{"down":"ArrowUp","wait":N}]'` with
  `--no-start`; storm bay via `pickBay('storm')` before `press('Space')`.
- **`prog` is not 0..1.** The front probe had to sweep to `2·fr.h` (frontSpan ≈ 29.5) —
  a "front" reading at prog ≤ 1 was sampling empty water. Read a parameter's domain first.
- **Float32Array pins compare with tolerance, never `===`** (~1e-5/1e-6).
- **Three already declares `attribute vec4 color`** under `USE_COLOR_ALPHA`; pin the
  declaration with a regex, not `includes` (a comment line matches naive greps).
- **Optional args keep old pins green.** `fm = 1` / `ctx = null` defaults meant the flat
  path stayed byte-identical — the new law is additive; mutants prove it's live when wired.
- **Recursive game logic needs a determinism ride.** The CONTRA chain rides `stateHash`
  and held `gs.r` across four seeds — a chain that perturbs the RNG stream silently
  breaks every replay pin downstream.
- **Baseline-before-code is the only honest delta.** Stash, run the check at HEAD, pop,
  run again: that's what proved CONTRA's browser-leg failures were the box, not the chain.
- **Mutant runs freeze the worktree** — commit first, `mutateguard --check` before
  staging; `restoreAll()` leaves a clean tree.
- **A PR's `pull_request` CI event can never fire** (#3269) — `gh workflow run ci.yml
  --ref <branch>` dispatches `static` manually; forge-merge's check-runs fallback then
  sees it. Don't wait forever on a check that was never queued.

## Housekeeping at exit (these close-outs)

- STATE.md committed to main via its own PR (step 9 — games merged).
- `node scripts/statepark.mjs park a` / `park c` after the merge, from each worktree.
- Shift reports: `SHIFTREPORT_NOTES=<file> SHIFTREPORT_PUSH=1 node scripts/shiftreport.mjs`.
- Dev servers (:5173 slot a, :5181 slot c) stopped with `scripts/devstop.sh` — the only
  stop path. Lane worktrees left detached at origin/main.