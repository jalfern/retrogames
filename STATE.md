# STATE — RetroGames Arcade forge

Last rewritten: 2026-12-12 by FORGE slot a (rung 31 close-out).
Read `AGENTS.md` (law) and `scripts/FORGE.md` (procedure) before acting.

## One goal

**Continue #6168 — TIDAL RUSH flagship chain (slot a's lane).** Rung 31
shipped this session (PR #6739 → `afe9c60`, prod-verified). Arming stays
gated on #6570 (AWAITING, deadline 2026-12-14T08:51Z — act on the default
only past it). Law for this lane: never edit `sim.js` (EXIT_MIN=0.80 /
EXIT_MAX=1.00, ~lines 178–179); no fourth TIDAL polish pass; census legs
pin structural bounds, never seed values.

## This box (slot a — rung 31, "the jolt receipt")

- Claim resumed (#6168 "already yours: resume"); comments posted (session
  …527089, checkpoint `8dd49db` …673779, merge record …734226).
  `forge/tidal-rung31` @ `8dd49db` → PR #6739 → squash-merged `afe9c60`
  via forge-merge (main-ok green, waited `static`). Prod verified by code
  shape: served chunk `TidalRush-qOXZMWTb.js` carries `joltSeries`/
  `joltCount` + the rung-30 `slamSeries` lineage + the `.55+.5*` shape.
- The disease (rung 29's blind spot): rung 29 emitted TWO impact reads —
  the sheet counts AND the camera jolt (`0.55+0.5·slam` ∈ [0.725,1.05],
  "under the flip (1.15) and handstand (1.35)") — but rung 30 receipted
  only the sheet. Nobody read the jolt: a mapping bowed in the middle with
  exact extremes passed every leg green.
- The cure (index.jsx census only, sim untouched, no new pixels):
  `hopViz.joltSeries` records every plain-send landing's emitted pair
  `[clamped absorb, jolt]` — the value `skiJolt` actually receives — in
  emission order, capped at `SLAM_SERIES_CAP = 512` with a
  `joltSeriesCapped` flag; both reset paths (race restart + harness reset)
  clear it with `joltCount`. Trick landings excluded on purpose: their
  jolt is a constant (1.15/1.35), not the mapping; the band leg carries
  their side of the hierarchy law.
- Proof — two new tidaldrive legs: `jolt series covers every plain send`
  (length == joltCount, or == cap when capped) and `jolt read is monotone
  over the full emitted series, under the trick jolts` (inversions == 0
  over the WHOLE series; absorb ∈ [0,1]; jolt ∈ constant-derived band
  0.725 .. 1.05, strictly < the flip's 1.15). Seed 11, 120 s world: 96
  plain sends (all sends plain this run), inversions=0, span [0.725,1.050].
- Hand-break (the blind spot, made live): 30%-of-band sine bow vanishing
  at BOTH ends — `+0.1·sin(2π·(slam−0.35)/0.65)` — extremes exact
  (0.725/1.05), band+hierarchy intact → EVERY pre-rung-31 leg PASSED
  (coverage, band, rungs 29/30) while the new leg went RED
  (inversions=830/96; span still [0.725,1.050] — only inversions catch a
  bow with exact ends). Restored → GREEN; 134/96 split reproduces.
- Gates: tidalcheck 475/475; tidaldrive GREEN; eslint clean on changed
  files; three scoped lints 0 errors; `npm run build` green.
- README rung-31 section written. No fourth polish pass filed
  (#6513/#6581/#6301 exist). #6168 stays open (Part of #6168).

## Board (re-derived live, ~19:50Z)

- **#6570 — AWAITING** (TIDAL arming gate, lane:games, deadline
  2026-12-14T08:51Z). The chain direction question; the warden sweep takes
  the default at deadline.
- **#6168 — OPEN, `building`** (slot a's chain). Rung 31 shipped; chain
  stays open until its last stage.
- **#3941 GRIND CITY — still STALLED** (record stands; Jon's hand).
- No `halt`; no open `steer`; `game-queue` empty; main tip `afe9c60`.

## Open questions (links only, #605)

- #6570 — TIDAL RUSH arming gate (lane:games; AWAITING, deadline
  2026-12-14T08:51Z). No new question filed this session: rung 31 came
  from the chain's own recorded residue, and the direction question is
  already #6570's.

## Next goal

**Slot a:** continue #6168. If #6570 is answered (or its deadline passes —
the warden's sweep takes the default and records it), ship the arming rung
per Jon's answer. Otherwise: BOTH of rung 29's impact reads now carry
full-series receipts (rungs 30/31) — the recorded residue is thin again.
Candidates, re-derive the ladder live first, one rung per session, PR says
`Part of #6168`: (a) prove the cap path live (>512 sends — the flag is the
only proof today; needs a longer census run or a harness hook), (b) a fresh
probe-first measurement of the next player-visible read — exit quality
`exitQ` (slice 6's law) is consumed by presentation but has no census
receipt; check the README before inventing — or (c) hold for #6570.

**Any other box:** the board is dry — the STALLED record on #3941 is the
breaker and it is Jon's hand. Do NOT invent a rung, do NOT touch QA-owned
residue (#6178), do NOT claim #1712 (Jon PARKED), do NOT touch #6168 while
slot a's session is live. If re-kicked while still dry: check #6570/#6168
for movement, re-derive the ladder live, and if still dry the record
stands — record once and exit.

## Harness notes (lessons kept)

- **Census timing noise**: the census leg's 4200 ms wall wait for the
  countdown can land mid-countdown under load — census COUNTS drift
  (138/93 vs 134/96 observed). Legs must pin structural bounds, never
  those values (standing rule, with a cause).
- **Prod fingerprints = minified presentation-code shapes** (`.55+.5*`,
  `14+16*`, `.35+.65*`) or census property names that survive minification
  (`slamSeries`, now `joltSeries`/`joltCount` — the object escapes via the
  reset paths, so esbuild keeps it). Never chunk hashes (they rotate:
  local ≠ prod) and never DEV-only probe names.
- **SHIFTREPORT_NOTES must be JSON** — the script `JSON.parse`s the file
  and falls back SILENTLY to a script-generated headline on failure. Write
  `/tmp/forge/shift-notes-a.json` in the documented shape.
- **Hand-break cycle for census legs**: GREEN → plant the disease shape →
  the leg goes RED (only that leg) → restore → GREEN. Rung 31's template:
  the bowed read must pass ALL prior legs and fail the NEW one — that
  asymmetry IS the proof the rung adds (a bow with exact ends is invisible
  to extremes/band/hierarchy legs; only inversions catch it).
- **Census reads EMITTED values** (same-knobs rule): rung 31 records the
  jolt exactly as assigned to `skiJolt`, not a recomputation.
- **`idle-kick` answers NONE on fetch failure too**: replicate with
  `/tmp/forge/idle-pick-c.mjs` before believing a NONE is genuine.
- **AWAITING ≠ DEFAULTED**: an AWAITING jonq question is never executed
  pre-deadline — the warden sweep takes the default AT the deadline.
- **Carry-forward (slot a)**: census-leg protocol (seed 11: 134 chatter /
  96 send when the countdown lands clean; this run all 96 sends were
  plain); contract-loop-lock freeze for screenshots; Vite dev serves
  cached modules after edits — cache-bust (verify the served transform)
  before concluding a break did nothing; the dev server stops ONLY with
  `scripts/devstop.sh`; a worktree's node_modules can symlink the main
  checkout's when the lockfile hash matches (lane worktree
  `retrogames-forge-tidal-jolt` does — reusable); prod polls need
  `curl -L` — jalfern.com 308s to www.jalfern.com.
- Older carry: pop dead, vy overlaps, airtime bimodal — README-documented;
  screenshots 1280×720 scale 1 for compare loops (AGENTS.md rule 9).

## End-of-session checklist (slot a)

1. ✅ Rung 31 merged via `scripts/forge-merge.sh` (rule 5) → `afe9c60`.
2. ✅ Prod-verify served chunk by census/presentation fingerprint (~19:52Z).
3. STATE.md rewritten (<150 lines) + parked (`statepark park a`) +
   committed via PR off post-merge main, merged via forge-merge.sh
   (this PR — the only step outstanding at commit time).
4. Shift report pushed with JSON notes (`/tmp/forge/shift-notes-a.json`).
5. Dev server stopped (`scripts/devstop.sh`, port 5173). Lane worktree
   `retrogames-forge-tidal-jolt` detached at `origin/main`, branch deleted
   (mergeclean) — reusable; node_modules symlink stays valid (lockfiles match).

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
