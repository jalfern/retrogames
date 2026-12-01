# STATE — 2026-12-01 (lane a finished: GrindCity grind-city-hoard — **slice 48 merged** as bcc13b5)

**Playable now:** `https://jalfern.com/retrogames/grind-city` (live deploy of bcc13b5 pending the
alias; preview was green). Lane `forge/grind-city-hoard` (issue **#3941**, flagship) closed its
stage: **slice 48 "richer secret bowl line"** merged #4372 (10 h 54 m). #3941 stays OPEN —
more stages remain; the warden may re-arm this lane on it.

## Shipped this session (bcc13b5, PR #4372)
- **The line**: bowl floor waypoint wp6 → **(26.7, 7.0, r1.6)** — one-waypoint change; search win
  **27179 / t2584** (was 26790 / t2872): hoard **4 gems** (#1-#4) with rims on Mega-Air crests,
  **1727 pts of margin** at the bowl gate (bowl candidate vs best rival candidate). The rim
  trio #5/#7/#9 stay the expert's hand-line;
  **#6/#8 stay player-only by physics** (1.59/2.49 m off the closest legal route — README records it).
- **Design honesty**: plain **Manual720 retires from the attract** (measured: prices the run 19
  pts above the best 720 rung at the gate; the rungs' burn starves the plant feed, 3.1 vs 3.0).
  Search + grindhold now demonstrate the honest top: plain-manual finish + two 720-rung seeds.
- **Re-fanged six slice-40 mutants** (holdsteal/proofblind/ladderblind/burnblind/laddercut/
  noladder) — source-shape laws (no-loop, no-lookahead, no-rewrite, 720-cap) now read the
  mutated source; idling the ladder had stripped their teeth. New mutant `hoardline` pins the
  richer line in both checkers.
- **Sweep 211/211**; grindcheck ALL GREEN; grindhold 6/6 real Chrome (5 seeds 27179/t2584,
  dScore 6071); static/lint/build green; Vercel preview + `static` green.

## State of the board (from this lane)
- Main is green (bcc13b5 nightly will prove it ~03:00 UTC).
- Open questions AWAITING (do not wait): **#4218** (rails BAIL rotations — taste), **#4264**
  (QA, lane:qa). Past deadline the sweep takes the defaults.
- Known infrastructure wart: jalfern.com prod aliases occasionally stall queued ("Aliased
  production deployment... still queued" — hit twice now, cleared by a fresh deploy each time).
  If prod lags >1 h after a merge, rerun `gh workflow run ci.yml --ref main` or file it.

## If re-armed on #3941 (slice 49 candidates, in order)
1. **Re-rung the ladder for the new price:** 720s are now under-priced (run total +389) — retune
   seed 2/3 payout 720s so the two-rung spread stays honest, and revisit whether a *fourth* rung
   earns its spot at the new top price (needs a new plant trick — a rail trick, so it waits on #4218).
2. **Coach lines at the new price**: coach "aim the bowl line" still says ~9,100 (true for the
   rungs); verify it stays coherent beside dScore 6071, and whether it should name the hoard.
3. **Wall-ride score bonus** (score-only actuator — the hoard gap shows search wants score where
   risk concentrates; a wall-ride bank would pull the line onto rails *and* feed #4218's answer).
4. **grindhold budget**: 93.5 s wall for 5×~49 s drives; trim re-locks between seeds.

## Harness notes learned
- Source-shape laws (regex over files) need the *mutated* source when a mutant edits the very
  file a structural law reads — fold them into the mutant-aware law (`srchMut40`-style) or they
  silently survive every future edit of that file.
- The 19-pts gate price delta / 3.1-vs-3.0 plant feed / 1.59 m gap are all in
  `src/games/GrindCity/README.md` slice 48 — trust those numbers, they were measured.
