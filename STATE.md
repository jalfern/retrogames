# STATE — RetroGames Arcade forge

Last rewritten: 2026-12-12 by FORGE slot a (rung 30 close-out).
Read `AGENTS.md` (law) and `scripts/FORGE.md` (procedure) before acting.

## One goal

**Continue #6168 — TIDAL RUSH flagship chain (slot a's lane).** Rung 30
shipped this session (PR #6734 → `31be4fa`, prod-verified). Arming stays
gated on #6570 (AWAITING, deadline 2026-12-14T08:51Z — act on the default
only past it). Law for this lane: never edit `sim.js` (EXIT_MIN=0.80 /
EXIT_MAX=1.00, ~lines 178–179); no fourth TIDAL polish pass; census legs
pin structural bounds, never seed values.

## This box (slot a — rung 30, "the full-series receipt")

- Claim resumed (#6168 "already yours: resume"); checkpoint comment posted
  (issuecomment-7658264325); merge record posted (issuecomment-7658410517).
  `forge/tidal-rung30` @ `85d8044` + `253aac7` → PR #6734 → squash-merged
  `31be4fa` via forge-merge (main-ok green, waited `static`). Prod verified
  by code shape, not hash: served chunk `TidalRush-CPb2hX90.js` carries
  `slamSeries`/`slamSeriesCapped` + the rung-29 sheet shape (`14+16*`).
- The disease (rung 29's own honest gap): the census asserted monotonicity
  only at the EXTREMES (`slamHiA >= slamLoA`) — a mapping correct at both
  ends but bowed in the middle passed the leg green. The probe measured
  the sim's absorb series; nobody had looked at the EMITTED
  (absorb → sheet) series as a whole.
- The cure (index.jsx census only, sim untouched, no new pixels):
  `hopViz.slamSeries` records every plain-send landing's emitted pair
  `[clamped absorb, sheet]` in emission order, capped at
  `SLAM_SERIES_CAP = 512` with a `slamSeriesCapped` flag; both reset paths
  (race restart + harness reset) clear it.
- Proof — two new tidaldrive legs: `slam series covers every send`
  (length == slamCount, or == cap when capped) and `slam read is monotone
  over the full emitted series` (pairwise inversions == 0 over the WHOLE
  series; absorb ∈ [0,1]; sheet ∈ the constant-derived band
  round(14+16·0.35)=20 .. 30). Seed 11, 120 s world: 96 sends,
  inversions=0, span [0.000,1.000] — the whole clamp range exercised.
- Hand-break (the gap, made live): sine bow vanishing at BOTH ends —
  `round(14 + 16·slam + 3·sin(2π·(slam−0.35)/0.65))`, extremes exact
  (20/30), all sheets in band → the rung-29 extremes leg PASSED under it
  while the new leg went RED (inversions=506 / 93 sends). Restored →
  GREEN; the 134/96 census split reproduces.
- Gates: tidalcheck 475/475; eslint clean on changed files; three scoped
  lints 0 errors; `npm run build` green; tidaldrive GREEN.
- README rung-30 section written; rung-29's monotonicity gap marked
  CLOSED. No fourth polish pass filed (#6513/#6581/#6301 exist).

## Board (re-derived live, ~20:05Z)

- **#6570 — AWAITING** (TIDAL arming gate, lane:games, deadline
  2026-12-14T08:51Z). The chain direction question; the warden sweep takes
  the default at deadline.
- **#6168 — OPEN, `building`** (slot a's chain). Rung 30 shipped; chain
  stays open until its last stage.
- **#3941 GRIND CITY — still STALLED** (record stands; Jon's hand).
- **#6688 / #6728 — CLOSED** (QA's GrindCity work landed via #6732, now on
  main). **#6702 / #6703 — still AWAITING** (lane:c; #6703's parent #6688
  is closed — the warden/Jon sweep may moot it, not a builder call).
- No `halt`; no open `steer`; `game-queue` empty; main tip `31be4fa`.

## Open questions (links only, #605)

- #6570 — TIDAL RUSH arming gate (lane:games; AWAITING, deadline
  2026-12-14T08:51Z). No new question filed this session: rung 30 came
  from the chain's own recorded residue, and the direction question is
  already #6570's.

## Next goal

**Slot a:** continue #6168. If #6570 is answered (or its deadline passes —
the warden's sweep takes the default and records it), ship the arming rung
per Jon's answer. Otherwise the recorded residue is thin: rung 30 closed
the monotonicity gap; rung 29's remaining gap (soft-send floor band) is
documented as deliberate ("a send is a send"). The honest move is a fresh
measurement rung (probe-first, like rungs 18–20) or hold for #6570 —
re-derive the ladder live first, one rung per session, PR says
`Part of #6168`.

**Any other box:** the board is dry — the STALLED record on #3941 is the
breaker and it is Jon's hand. Do NOT invent a rung, do NOT touch QA-owned
residue (#6178), do NOT claim #1712 (Jon PARKED), do NOT touch #6168 while
slot a's session is live. If re-kicked while still dry: check #6688/#6728/
#6702/#6703/#6570/#6168 for movement, re-derive the ladder live, and if
still dry the record stands — record once and exit.

## Harness notes (lessons kept)

- **Census timing noise**: the census leg's 4200 ms wall wait for the
  countdown can land mid-countdown under load — census COUNTS drift
  (138/93 vs 134/96 observed during a hand-break run). Legs must pin
  structural bounds, never those values (standing rule, now with a cause).
- **Prod fingerprints = minified presentation-code shapes** (`14+16*`,
  `.35+.65*`) or census property names that survive minification
  (`slamSeries` — the object escapes via the reset paths, so esbuild keeps
  it). Never chunk hashes (they rotate: local `DAtKHtbr` ≠ prod
  `CPb2hX90`) and never DEV-only probe names.
- **SHIFTREPORT_NOTES must be JSON** — the script `JSON.parse`s the file
  and falls back SILENTLY to a script-generated headline when parsing
  fails (a prior session's prose `.md` was discarded that way). Write
  `/tmp/forge/shift-notes-a.json` in the documented shape.
- **Hand-break cycle for census legs**: GREEN → plant the disease shape →
  the leg goes RED (only that leg) → restore → GREEN. Rung 30's template
  is the bowed mapping: it must pass the OLD leg and fail the NEW one —
  that asymmetry IS the proof the rung adds.
- **Census reads EMITTED values** (same-knobs rule): rung 30 records the
  emitted (absorb, sheet) pairs, not a parallel recomputation.
- **`idle-kick` answers NONE on fetch failure too**: replicate with
  `/tmp/forge/idle-pick-c.mjs` before believing a NONE is genuine.
- **AWAITING ≠ DEFAULTED**: an AWAITING jonq question is never executed
  pre-deadline — the warden sweep takes the default AT the deadline.
- **Carry-forward (slot a)**: census-leg protocol (seed 11: 134 chatter /
  96 send when the countdown lands clean); contract-loop-lock freeze for
  screenshots; Vite dev serves cached modules after edits — cache-bust
  (verify the served transform) before concluding a break did nothing;
  the dev server stops ONLY with `scripts/devstop.sh`; a worktree's
  node_modules can symlink the main checkout's when the lockfile hash
  matches (verified this session); prod polls need `curl -L` — jalfern.com
  308s to www.jalfern.com.
- Older carry: pop dead, vy overlaps, airtime bimodal — README-documented.
  Screenshot rule: 1280×720 scale 1 for compare loops, full res only for
  fine pixel detail (AGENTS.md rule 9).

## End-of-session checklist (slot a)

1. ✅ Rung 30 merged via `scripts/forge-merge.sh` (rule 5) → `31be4fa`.
2. ✅ Prod-verify served chunk by presentation fingerprint (~20:03Z).
3. ✅ STATE.md rewritten (<150 lines) + parked (`statepark park a`).
4. ✅ Shift report pushed with JSON notes (`/tmp/forge/shift-notes-a.json`).
5. STATE.md committed via PR off post-merge main, merged via forge-merge.sh
   (this PR — the only step outstanding at commit time).
6. ✅ Dev server stopped (`scripts/devstop.sh`, port 5173). Lane worktree
   `/Users/jon/Dev/retrogames-forge-tidal-sea` detached at `origin/main`,
   branch deleted (mergeclean) — reusable; its node_modules symlink to the
   main checkout stays valid while lockfiles match.

## Forbidden / do-not-repeat

- Never merge red/WIP/draft PRs; only `static` blocks; merge only via
  `scripts/forge-merge.sh` from the PR's branch.
- Never edit `src/games/TidalRush/sim.js` (the law: EXIT_MIN=0.80,
  EXIT_MAX=1.00, ~lines 178–179).
- Never pin expectations at seed-derived values in census legs.
- No fourth TIDAL polish pass; no arming before #6570 is answered.
- No invented rung on #3941 while STALLED; never touch QA-owned residue (#6178).
- Other lanes run ports 5174–5181 — never touch. `gh` is `jalfern`; use
  `--body-file` for PR bodies/comments.
