# STATE — forge lane b (concrete slot), session 2026-12-30, 3h box — one ship

## Shipped this session

### GRIND CITY: the concrete triptych (#12129 → PR #12695 → 37dfb13, live)

- **What.** One park, one pinned camera, three switchable grounds: A the
  hand-painted tile (default, unchanged), B a real CC0 plate (Poly Haven
  `concrete_floor_02`, colour + approximate Sobel normal, 739 KB fetched lazily
  on switch), C a zero-byte procedural shader (`onBeforeCompile` on a
  MeshStandard clone: fbm mottle, hashed aggregate, noise cracks, 4 m joints).
  Wear trails / tints / shadows ride vertex colours and survive all three.
- **Wiring.** `art.js` `makeConcreteTriptych` → `mesh.userData.concrete`;
  `index.jsx` DebugKit **concrete A/B/C** buttons + `__grindTest.concrete(v)` /
  `concreteVersion()` / `pinCam({p,l})` (pin applied after `camRig.place`).
  Prod returns a no-op stub pinned to A — player default and rendering
  untouched; prod smoke frame renders (mean RGB 98,82,69, no `__grindTest`).
- **Grading method (the lesson).** B and C were solved against A by MEASURED
  ground RGB (ffmpeg crop→1px), not eyeballed, in three passes. Two traps:
  (1) the colour multiplier acts pre-lighting, so grading in encoded pixel
  space under-corrected B's olive twice — channels solved in linear space;
  (2) the sky's additive specular compresses albedo ratios toward 1, so C's
  base took 1.0 → 0.62 → 0.56 → 0.50 empirically. Final residuals: C ~5% hot
  in encoded luminance, B a touch dark/warm near.
- **The joint bug worth remembering.** `min(g.x, g.y)` only reaches the
  threshold at tile CORNERS — both shader grounds drew the 4 m grid as
  invisible corner dots for a whole capture cycle. `max()` fixed it: a line
  runs where EITHER axis is at a border. Alignment is load-bearing: A's canvas
  joints sit at `x ≡ −RANGE (mod 4)`, B/C's shader at `x ≡ 0 (mod 4)`, and
  they agree only because `MESH_RANGE = BOUND + 4 = 52` — change BOUND and
  B/C's grid slides off A's.
- **Numbers in the PR.** Ground RGB at mid/near/far for all three; frame times
  desktop 1280×720 + phone 390×844 (all 60 fps, zero long frames, render
  deltas ±0.15 ms — inside noise); downloads A/C 0, B 739 KB on switch (+~740 KB
  deploy weight). 9 stills + montage + orbit GIF in `docs/art/grindcity/`.
- **Honest C shortcomings (stated in PR + jonq).** Albedo only — no bump/normal,
  reads flat in low sun; fine detail fades past ~22 m (shimmer guard); cracks
  are noise zero-crossings, not authored. B: photo has no authored wear, needs
  its own joint shader, approximate normal.
- **Merged** via `scripts/forge-merge.sh` (main-ok green, `static` green,
  mergeclean ran: remote branch gone, lane re-detached at origin/main 37dfb13).
  Issue #12129 closed `completed` with the DEPTH line; result noted on #7803.
- Before the triptych: merged lane c's grind-city entry-law ship (#12657) at
  a2805c8 first — it was routed to this session.

## Session mechanics worth knowing

- Black-frame capture batches were NOT the pin/harness: the capture wrapper
  double-bracketed already-bracketed pose args (`p:[[10,6,-24]]` → NaN camera).
  Fix: pass poses raw. Also one batch was Vite serving a pre-fix module
  mid-re-transform — `sleep 2` after edits before shooting.
- Moving capture + frame times came from scratch drivers importing
  `scripts/lib/chromeboot.mjs` directly (`moving.mjs`, `perf.mjs` in scratch):
  in-page rAF loop re-pinning per frame IS the dolly; `PERF` is a DEV
  accumulator (sums + `frames`), reset after settle, sampled 4 s.
- The texturize run's roughness map was deleted before commit — the loader
  fetches only colour+normal; README records why.
- `gh pr create` once died on a transient GraphQL error while the PR was
  actually NOT created — `gh pr list --head` first, then retry; second call
  succeeded (#12695).

## Next queued

- **#12697** (waiting-jon): which concrete version becomes the player default
  — recommendation keep A; B/C stay DEV switches. Deadline sweep takes the
  default if no answer.
- Ladder walk is the next lane's step 2. No steer/halt seen at wrap; no open
  player `feedback` meat bugs owned by this lane.

## Open questions

- #12697 — GRIND CITY ground default (A/B/C). Linked here, never answered in
  this file (#605).

DEPTH: lane=b work=#12129 peak=81970 compactions=4
