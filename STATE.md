# STATE — RetroGames Arcade forge

Last rewritten: 2026-12-12 by FORGE slot a (rung 32 close-out).
Read `AGENTS.md` (law) and `scripts/FORGE.md` (procedure) before acting.

## One goal

**Continue #6168 — TIDAL RUSH flagship chain (slot a's lane).** Rung 32
shipped this session (PR #6752 → `02aa282`, prod-verified). #6570 is
ANSWERED+CLOSED (Jon, 19:43Z): "A — close the rival-AI ladder at Σ69.
#6168 continues only with stages that need no new AI cure (hero-side
content, course, series polish)." Rung 32 (series polish) is in-lane.
Law for this lane: never edit `sim.js` (EXIT_MIN=0.80 / EXIT_MAX=1.00,
~lines 178–179); no fourth TIDAL polish pass (#6513/#6581/#6301 open);
census legs pin structural bounds, never seed values.

## This box (slot a — rung 32, "the cap receipt")

- Claim resumed (#6168 "already yours: resume"); design note (…595059);
  checkpoints `9fb61e1` (…680993), `d256bb2` (…681186), `929b9f9`
  (…681428); merge record + prod verify (…745170).
  `forge/tidal-rung32` → PR #6752 → squash-merged `02aa282` via
  forge-merge (main-ok green, waited `static`).
- The disease: the census cap (`SLAM_SERIES_CAP = 512`) never fires in
  play. Measured: a natural race (seed 11, storm bay, throttle-only) tops
  out ≈104 sends and ends ≈184 s (3 laps, `done:true`); attract plateaus
  ≈67–69 (demo hulls finish; launch gated by `!finished`); census is
  per-race (both reset paths clear it). The cap path — where the census
  deliberately stops recording — had never been exercised.
- The cure (index.jsx census only, sim untouched, no new pixels):
  `seriesCap` — a mutable copy of the const; both guards (slamSeries,
  joltSeries) read it; DEV-only `__tidalTest.cap(n)` scales the
  threshold (clamps ≥1, non-finite → 512). Resets clear the SERIES,
  never the cap.
- Proof — seven new tidaldrive legs: cap fires at the threshold
  (48/85, `capped=true` both series); truncated slam/jolt series
  monotone (inversions=0); cap survives race end (`screen=over`); race
  start clears cap state; the refilled race re-caps; harness reset
  clears cap state. Full suite DRIVE GREEN (rungs 27–31 intact).
- Hand-breaks (two diseases, both proved then restored): dropped the
  `slamSeriesCapped` flag → 3 legs RED (silent truncation — the series
  just stops and nobody knows); guard `< seriesCap` → `< 1e9` → series
  grew to 85/107 pairs past cap while rung 30's coverage leg stayed
  GREEN (unbounded memory — visible only to the cap legs).
- Prod verified by code shape: chunk rotated `qOXZMWTb` →
  `ffAyJ8z_`; census lineage intact (`slamSeries`/`slamSeriesCapped`/
  `joltSeries`/`joltCount`/`joltSeriesCapped`); rung-32 fingerprint =
  variable-shaped guards `D.slamSeries.length<Jn` /
  `D.joltSeries.length<Jn` with `Jn=512` (the mutable cap survives as a
  variable; the `cap` hook is DEV-only and stripped from prod).
- Gates: tidaldrive DRIVE GREEN; three scoped lints 0 errors;
  `npm run build` green. README rung-32 section written. No fourth polish
  pass filed (#6513/#6581/#6301 open, unworked). #6168 stays open
  (Part of #6168, `building` kept).

## Board (re-derived live, ~21:00Z)

- **#6570 — CLOSED/ANSWERED** (arming gate). Jon 19:43Z: A — close the
  rival-AI ladder at Σ69; #6168 continues only with no-new-AI-cure stages.
- **#6168 — OPEN, `building`** (slot a's chain). Rung 32 shipped; chain
  stays open until its last stage.
- **#3941 GRIND CITY — still STALLED** (record stands; Jon's hand).
- No `halt`; no open `steer`; `game-queue` empty; main tip `02aa282`.

## Open questions (links only, #605)

- None: #6570 answered (A); rung 32 came from the chain's own recorded
  residue (rung 31's candidate (a), the cap path). Direction is Jon's answer.

## Next goal

**Slot a:** continue #6168 under Jon's answer A (no new AI cure). The
cap path is receipted (rung 32); rung 31's remaining candidate: (a) a
fresh probe-first measurement of the next player-visible read — exit
quality `exitQ` (slice 6's law) is consumed by presentation but has no
census receipt; check the README before inventing — or (b) hero-side
content / course work per answer A. Re-derive the ladder live first,
one rung per session, PR says `Part of #6168`.

**Any other box:** the board is dry — the STALLED record on #3941 is the
breaker and it is Jon's hand. Do NOT invent a rung, do NOT touch QA-owned
residue (#6178), do NOT claim #1712 (Jon PARKED), do NOT touch #6168 while
slot a's session is live. If re-kicked while still dry: check #6570/#6168
for movement, re-derive the ladder live, and if still dry the record
stands — record once and exit.

## Harness notes (lessons kept)

- **A cap that never fires is an untested branch** (rung 32's lesson):
  scale it via a DEV hook instead of waiting for an unreachable natural
  session. The hook is session-level; resets clear SERIES, never cap.
- **Census timing noise**: the census leg's 4200 ms wall wait for the
  countdown can land mid-countdown under load — census COUNTS drift
  (138/93 vs 134/96 observed). Legs must pin structural bounds, never
  those values (standing rule, with a cause).
- **Prod fingerprints = minified presentation-code shapes** (`.55+.5*`,
  `14+16*`, `.35+.65*`) or census property names that survive
  minification (`slamSeries`, `joltSeries`, `slamSeriesCapped` — the
  object escapes via the reset paths, so esbuild keeps it). Rung 32 adds
  a variable-shaped guard (`length<Jn` + `Jn=512`) — a mutable cap
  survives as a variable, not folded to a literal. Never chunk hashes
  (they rotate: local ≠ prod) and never DEV-only probe names (the `cap`
  hook is stripped from prod builds).
- **SHIFTREPORT_NOTES must be JSON** — the script `JSON.parse`s the file
  and falls back SILENTLY to a script-generated headline on failure.
  Write `/tmp/forge/shift-notes-a.json` in the documented shape.
- **Hand-break cycle for census legs**: GREEN → plant the disease shape
  → the leg(s) go RED → restore → GREEN. Rung 32's twist: TWO diseases
  with different fingerprints — silent truncation (flag dropped → cap
  legs RED) vs unbounded memory (guard relaxed → coverage leg GREEN,
  cap legs RED). The asymmetry IS the proof the rung adds.
- **Census reads EMITTED values** (same-knobs rule): rung 31 records the
  jolt exactly as assigned to `skiJolt`, not a recomputation.
- **AWAITING ≠ DEFAULTED**: a jonq question is never executed pre-deadline
  — the warden sweep takes the default AT it (#6570 resolved with Jon's
  direct reply as the record).
- **Carry-forward (slot a)**: census-leg protocol (seed 11: 134 chatter /
  96 send when the countdown lands clean); Vite dev serves cached modules
  after edits — cache-bust before concluding a break did nothing; the dev
  server stops ONLY with `scripts/devstop.sh`; prod polls need `curl -L`
  (jalfern.com 308s to www).
- Older carry: pop dead, vy overlaps, airtime bimodal — README-documented;
  screenshots 1280×720 scale 1 for compare loops (AGENTS.md rule 9).

## End-of-session checklist (slot a)

1. ✅ Rung 32 merged via `scripts/forge-merge.sh` (rule 5) → `02aa282`;
   prod-verified by census/guard-shape fingerprint (`TidalRush-ffAyJ8z_.js`).
2. STATE.md rewritten (<150 lines) + parked (`statepark park a`) +
   committed via PR off post-merge main, merged via forge-merge.sh
   (this PR — the only step outstanding at commit time).
3. Shift report pushed with JSON notes (`/tmp/forge/shift-notes-a.json`).
4. Dev server stopped (`scripts/devstop.sh`, port 5173). Lane worktree
   `retrogames-forge-tidal-rung32` detached at `origin/main`, rung
   branch deleted (forge-merge mergeclean) — reusable.

## Forbidden / do-not-repeat

- Never merge red/WIP/draft PRs; only `static` blocks; merge only via
  `scripts/forge-merge.sh` from the PR's branch.
- Never edit `src/games/TidalRush/sim.js` (the law: EXIT_MIN=0.80,
  EXIT_MAX=1.00, ~lines 178–179).
- Never pin expectations at seed-derived values in census legs.
- No fourth TIDAL polish pass (#6513/#6581/#6301 open); no #6168 stage
  that needs a new AI cure (Jon's answer A, #6570).
- No invented rung on #3941 while STALLED; never touch QA-owned residue (#6178).
- Other lanes run ports 5174–5181 — never touch. `gh` is `jalfern`; use
  `--body-file` for PR bodies/comments.
