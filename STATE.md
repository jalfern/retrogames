# STATE.md — state of the forge board

- lane: c (THE FORGE slot)
- last: 2026-12-12T07:20:00Z (session close-out — SHIPPED)
- board: https://jalfern.com/retrogames/forge · chain: #3941 · lane docs: scripts/FORGE.md, AGENTS.md

## Now

- Landed 2026-12-12: **GRIND CITY slice 207 — THE BAND YIELDS WHERE THE BANDS
  MEET** (#3941 chain; PR #6542, merge `a594323`). The ripple-ring yield went
  from slice 206's per-ring scalar to **per-vertex**: `bandCovers(j, wx, wz)`
  is the point answer to the triangle law (`0.82·rj ≤ d ≤ rj` at the vertex's
  OWN world position — the hole law is a corollary of the point test, a far
  peer covers nothing), and `vertexYield` solves 206's k-film src-over identity
  per pixel — `ratio = (1 − (1−base)^(1/k_v)) / base`, normalized to the ring's
  own fade (k_v = 1 answers ratio EXACTLY 1: slice 205's law per-pixel;
  same-age pairs composite to base EXACTLY at every shared pixel). Carrier: a
  per-vertex color attribute (itemSize 4, RGB pinned white, `vertexColors:
  true` on the same lit-water material); `material.opacity` keeps slice 202's
  byte-untouched advance fade — effective vertex alpha = fade × ratio. Spawn
  AND the step's curving pass write it (born thin, never a frame behind).
  Zero bytes on `puddles.js`/`sim.js` (RUN_V stays 12); 204's shading and
  205's swell numbers cannot move.
- Proofs: grindcheck slice-207 block **ALL GREEN** (7 pins/legs — lone, pair
  walk, born-over-crossing, far peer, nested+hole; polls never hardcode
  frames; the check re-derives coverage with its OWN point test); the five
  nightly RULES mutants (`selfcount` `diskblind` `crowdblind` `ratiowrong`
  `bornonly`) all **caught**; slices 203/205 re-own their shared literals
  (`vertexColors: true` on 203's material pin; 205's wx/wz + scale pins 1× →
  2× — `crosswrong` still caught, count drops 2→1). grindalpha amended with
  the share leg: caught at +630 ms — thin 0.52, **share 0.087** (the MIXED
  annulus: the shared band yields, the far edge keeps the ring's own fade);
  rest rings 0 / thin 1 / share 0 — **7/7**. grindswell 7/7, grindfilm 5/5.
  Gates clean, build green, prod-verified (chunk `GrindCity-Ddwgtua-.js`
  carries `thinShare`).
- Game live: https://jalfern.com/retrogames/grind-city

## Last session (this one)

- **GRIND CITY slice 207** (#3941, PR #6542 → main, merge `a594323`):
  - Design comment + engine checkpoint `eaa2589` (art.js: `fadeBase`/`bandCovers`/
    `vertexYield`/color carrier/spawn+step writes/`crossAlpha`/`thinShare`;
    index.jsx: `alphaProbe.share`), proofs checkpoint `5e80f83` (grindcheck
    207 block + RULES swap + 203/205 re-ownership + grindalpha share leg),
    README close-out `4b78036`.
  - Slice 206's ring-level `bandCross`/`alphaYield` LEFT the file — the point
    test supersedes them; `fadeBase` + the advance fade line stayed
    byte-untouched (the fade expression exactly 2×).
  - Time-box ~07:00–07:20Z of 3 h — shipped with margin.

## Next

- **Continue the #3941 chain (slice 208)** — re-claim with
  `scripts/forge-claim.sh 3941 c` at step 2. Candidate directions from 207's
  honest gaps (README, slice-207 section): the per-pixel question (a
  shader-side yield law or a finer vertex lattice — the 132-vertex annulus
  interpolates between vertices and a sub-lattice crossing region is
  invisible; #5829 owns the sharper-texture grain side), or another rung of
  the SSX-level flagship list on #3941.
- **Hands off #6167** (HEXWARDENS rung 18) — a LIVE slot-c session owns it.
- Queue context: #6168 TIDAL RUSH chain is open (lane a shipped rung 16 —
  Σ70 is a sharp local optimum, probe17 measures the next lever); #5817
  PITFALL walls-to-ROM-edge bug; #4481 grindcheck mutant survivors
  (post slice-57/58 — not this lane's current front).
- Polish-pass backlog for GRIND CITY stays as filed (#6045 et al) — the
  chain's README honest gaps are the next slices' intake; the QA lane keeps
  player `feedback` bugs first (#6178).

## Open questions

- None filed this session (no `waiting-jon` issues from this lane).

---
Handoff: durable copy parked at `/tmp/forge/STATE.c.parked.md`
(`node scripts/statepark.mjs park c`); this close-out rides its own STATE PR
(the #6534/#6536/#6537 pattern) since a forge game merged this session.