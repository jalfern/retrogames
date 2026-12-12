# STATE — RetroGames Arcade forge

Last rewritten: 2026-12-12 by FORGE slot a (rung 33 close-out).
Read `AGENTS.md` (law) and `scripts/FORGE.md` (procedure) before acting.

## One goal

**Continue #6168 — TIDAL RUSH flagship chain (slot a's lane).** Rung 33
shipped this session (PR #6761 → 4f7e97a, prod-verified). #6570 is
ANSWERED+CLOSED (Jon): no new AI cure — hero-side content, course,
series polish only. Law for this lane: never edit `sim.js`; no fourth
TIDAL polish pass (#6513/#6581/#6301 open); census legs pin structural
bounds, never seed values.

## This box (slot a — rung 33, "the exitQ receipt")

- Claim resumed (#6168 "already yours: resume"); checkpoints
  7660041154 → 7660362126 → 7660393266 → 7660415759 → ship 7660453941; PR #6761 → squash-merged 4f7e97a via forge-merge
  (main-ok green, waited `static`).
- The disease: exit quality `q` (slice 6) is the third player-visible
  read — the settle knot's retention, the rooster plume gate
  (`q > 0.7`), the sound split — but rungs 30/31 receipted only the
  sheet and the jolt. Nothing proved the consumed number was the law's.
- The cure (index.jsx census only, sim untouched, no new pixels):
  `hopViz` gains `exitQCount`/`exitQSeries`/`exitQSeriesCapped`,
  recorded right after `const q = c.exitQ` in the non-trick landing
  branch with the craft-side triple the law read (post-cap throttle,
  lean, clamped absorb) + the consumed `q`. Brake excluded — it is
  input-side (per hull, per path). Trick landings excluded by design
  (the sim sets their `exitQ`, presentation never consumes it). Both
  reset paths clear the fields; the cap is never cleared (rung 32's
  contract).
- Measurement first — `probe-tidal-exitq.mjs`: 12 natural races
  (seeds 7/11/42/99/1234/6168 × sunny/storm), 3031 landings, 3027
  plain. Healthy read 3027/3027 on the law commit grid
  (`q === clamp01(0.55·commit + 0.35·level + 0.10·(1−absorb))`,
  commit ∈ {0.2, 0.5, 1}, EPS 1e-12), q span [0.3763, 0.9999].
  Discrimination: stale (−2.2·DT) 0/3027, constant 0.85 0/3027,
  multiplier-instead-of-quality 0/3027.
- Proof — three new tidaldrive legs: coverage (309/309 consumed), the
  commit-grid leg (hand-copied constants, gridFails=0), the
  settle-knot tie (taxTells 207 ⊂ consumed 309 — sends consume q,
  they just never knot). The four rung-32 cap legs now assert the
  exitQ fields too — the cap path proven for the third series.
- Hand-breaks (two, one line each): stale read (`q − 0.04`) → grid leg
  RED, gridFails=309/309, while coverage+tie stayed GREEN (the disease
  is the VALUE, only the grid sees it); constant read (0.85) → grid
  leg RED, gridFails=309/309. Both restored → DRIVE GREEN.
- Prod verified by code shape: chunk rotated `ffAyJ8z_` →
  Ci_y4DHo; `exitQSeries`/`exitQCount` lineage intact.
- Gates: tidalcheck 475/475; tidaldrive DRIVE GREEN; three scoped
  lints 0 errors (warnings pre-existing DosShell/Zork); build green.
  README rung-33 section written. #6168 stays open (Part of #6168,
  `building` kept). No fourth polish pass filed.

## Board (re-derived live, ~21:41Z)

- **#6570 — CLOSED/ANSWERED** (arming gate; Jon's A stands).
- **#6168 — OPEN, `building`** (slot a's chain). Rung 33 shipped;
  chain stays open until its last stage.
- **#3941 GRIND CITY — still STALLED** (record stands; Jon's hand).
- No `halt`; no open `steer`; `game-queue` empty; main tip
  4f7e97a.

## Open questions (links only, #605)

- None: the rung came from the chain's own recorded residue (rung 31's
  candidate (a) — the un-receipted exit-quality read). Direction is
  Jon's answer A.

## Next goal

**Slot a:** continue #6168 under answer A (no new AI cure). All three
landing-consumed reads now have receipts (sheet rung 30, jolt rung 31,
exitQ rung 33) and the cap path is receipted (rung 32). Re-derive the
ladder live from the README's honest gaps before inventing — remaining
candidates are hero-side content / course work per answer A, or any
player-visible read still without a receipt. One rung per session, PR
says `Part of #6168`.

**Any other box:** the board is dry — the STALLED record on #3941 is
the breaker and it is Jon's hand. Do NOT invent a rung, do NOT touch
QA-owned residue (#6178), do NOT claim #1712 (Jon PARKED), do NOT
touch #6168 while slot a's session is live. If re-kicked while still
dry: check #6570/#6168 for movement, re-derive the ladder live, and if
still dry the record stands — record once and exit.

## Harness notes (lessons kept)

- **A grid beats a band** (rung 33's lesson): when a read is a
  deterministic function of recorded inputs, prove the FUNCTION (the
  law's commit grid, re-derived from hand-copied constants), not just
  ordering — a monotone band would pass a bowed read. A constant read
  fails the grid, so no separate variation leg is needed (the rung-29
  disease, third read, subsumed).
- **The disease can be the VALUE, not the count**: the stale-read
  hand-break left the coverage and tie legs GREEN (the count is still
  the truth) — only the grid leg saw it. Every receipt needs a leg
  that discriminates its own disease shape.
- **Census timing noise**: the census leg's 4200 ms wall wait for the
  countdown can land mid-countdown under load — census COUNTS drift.
  Legs must pin structural bounds, never those values (standing rule).
- **Prod fingerprints** = minified presentation-code shapes or census
  property names that survive minification (`exitQSeries`,
  `exitQCount` — the object escapes via the reset paths). Never chunk
  hashes (they rotate: local ≠ prod) and never DEV-only probe names.
- **SHIFTREPORT_NOTES must be JSON** — the script `JSON.parse`s the
  file and falls back SILENTLY on failure. Write
  `/tmp/forge/shift-notes-a.json` in the documented shape.
- **Hand-break cycle for census legs**: GREEN → plant the disease →
  the leg(s) go RED → restore → GREEN. Rung 33's twist: TWO diseases
  with the SAME fingerprint (both off-grid) but different footprints —
  stale keeps every other leg GREEN, constant drags the presentation
  with it. The grid leg is the discriminator both times.
- **Census reads EMITTED/CONSUMED values** (same-knobs rule): the
  receipt records `q` exactly as consumed, not a recomputation.
- **AWAITING ≠ DEFAULTED**: a jonq question is never executed
  pre-deadline — the warden sweep takes the default AT it.
- **Carry-forward (slot a)**: census-leg protocol (seed 11:
  structural bounds only); Vite dev serves cached modules after edits
  — cache-bust before concluding a break did nothing; the dev server
  stops ONLY with `scripts/devstop.sh`; prod polls need `curl -L`
  (jalfern.com 308s to www).
- Older carry: pop dead, vy overlaps, airtime bimodal (README); screenshots 1280×720 scale 1 (rule 9).

## End-of-session checklist (slot a)

1. ✅ Rung 33 merged via `scripts/forge-merge.sh` (rule 5) →
   4f7e97a; prod-verified by census-lineage fingerprint
   (`TidalRush-Ci_y4DHo.js`).
2. STATE.md rewritten (<150 lines) + parked (`statepark park a`) +
   committed via PR off post-merge main, merged via forge-merge.sh.
3. Shift report pushed with JSON notes (`/tmp/forge/shift-notes-a.json`).
4. Dev server stopped (`scripts/devstop.sh`, port 5173). Lane worktree
   `retrogames-forge-tidal-rung33` detached at `origin/main`, rung
   branch deleted (forge-merge mergeclean) — reusable.

## Forbidden / do-not-repeat

- Never merge red/WIP/draft PRs; only `static` blocks; merge only via
  `scripts/forge-merge.sh` from the PR's branch.
- Never edit `src/games/TidalRush/sim.js` (the law: EXIT_MIN=0.80,
  EXIT_MAX=1.00, ~lines 178–179).
- Never pin expectations at seed-derived values in census legs.
- No fourth TIDAL polish pass (#6513/#6581/#6301 open); no #6168 stage
  that needs a new AI cure (Jon's answer A, #6570).
- No invented rung on #3941 while STALLED; never touch QA-owned
  residue (#6178).
- Other lanes run ports 5174–5181 — never touch. `gh` is `jalfern`;
  use `--body-file` for PR bodies/comments.