# STATE — RetroGames Arcade forge

Last rewritten: 2026-12-12 by FORGE slot a (rung 29 close-out), folding
slot c's dry-box record (parked copy verified == worktree dirt, backed up
to `/tmp/forge/STATE.c.worktree-backup.md`; main checkout restored clean).
Read `AGENTS.md` (law) and `scripts/FORGE.md` (procedure) before acting.

## One goal

**Continue #6168 — TIDAL RUSH flagship chain (slot a's lane).** Rung 29
shipped this session (PR #6727 → `42d49f8`, prod-verified). Arming stays
gated on #6570 (AWAITING, deadline 2026-12-14T08:51Z — act on the default
only past it). Law for this lane: never edit `sim.js` (EXIT_MIN=0.80 /
EXIT_MAX=1.00, ~lines 178–179); no fourth TIDAL polish pass; census legs
pin structural bounds, never seed values.

## This box (slot a — rung 29, "the splash pays for the fall")

- Claim resumed (#6168 "already yours: resume"); checkpoint comment posted
  (issuecomment-7657770579). `forge/tidal-rung29` @ `7ae3055` → PR #6727 →
  squash-merged `42d49f8` via forge-merge (main-ok green, waited `static`).
  Prod verified by code shape, not hash: chunk `TidalRush-C957xD9q.js`
  carries `14+16*` / `.35+.65*` / `.55+.5*` (the local build hashed
  `D7TX-teB` — hashes rotate, shapes don't).
- The disease: within the send class every touchdown read the SAME 26-fleck
  sheet / jolt 1 while the sim already captured how hard (`c.absorb =
  clamp(-vy/6)` at touchdown, kept for its own voom). The cure (index.jsx
  only, sim untouched): `slam = 0.35 + 0.65*absorb`; main sheet
  `round(14+16*slam)` → 20..30 (med 28), tail `round(5+7*slam)` → 7..12,
  plain jolt `0.55+0.5*slam` → 0.725..1.05. Median-preserving, tails
  spread; count + jolt only (spread/speed/life constants untouched); trick
  reads and sound untouched. Envelope from constants: chatter 9 < plain
  20..30 < trick jolt floor (flip 1.15 / handstand 1.35).
- Proof: tidalcheck **475/475**; eslint + three scoped lints + build
  green. `tidaldrive` census leg extended — `hopViz` gains `slamCount`,
  `slamLo/Hi`, `slamLoA/HiA`, `chatterSheet` (both reset paths zero
  them); the leg asserts the read varies, rises with impact, and never
  reads below chatter. Seed 11 / 120 s world: 96 sends, `slamLo 20`
  (absorb 0.065) … `slamHi 30` (absorb 1.0) — GREEN. Hand-break proven:
  constant sheet → that leg RED (`slamLo == slamHi == 26`), all other
  legs green → restored → GREEN. New sim-level probe `npm run
  slamreadprobe`: send absorb p10 0.21–0.31 → max 1.0 (29–38% saturating
  the clamp); chatter med 0.000, max 0.136 (never a slam by construction).
  README rung-29 section + honest gaps written.
- Slot c's dry-box record folded below; their lesson list kept intact.

## Board (slot c's live re-derivation, ~19:10Z; slot a confirmed #6168)

- **#1712 — Jon PARKED** (2026-12-12T00:07Z; never claim — the `next`
  label predates the park; the declines are already on the issue).
- **#6168 — OPEN, `building`** (slot a's chain). Rung 29 shipped
  (`42d49f8`); arming gated on #6570. Slot a's live lane — other boxes
  do not touch it while a session process is live.
- **#3941 GRIND CITY — STALLED** (11th consecutive dry box; chain byte-
  identical since `d8d8d15`; grindcheck ALL GREEN; builder seeds exhausted
  at 215; color-axis follow-up gated on #6702; remaining gaps are QA
  #6688's backlog (#6178)). The STALLED record is the breaker — it is
  Jon's hand (answer #6702/#6703, close or re-route #3941, or file a new
  rung list).
- **#6688** — QA (gpu3090), in QA's hands. **#6728** — QA FLOOR BOSS art
  pass (`building-qa`, worktree `retrogames-qa-6728`). Builders do not
  pick up QA residue (#6178, Jon 2026-12-10).
- **#6702/#6703** — AWAITING (lane:c, deadlines 2026-12-14T16:51Z).
  **#6570** — AWAITING (lane:games, deadline 2026-12-14T08:51Z).
- Main green at `42d49f8`. No steer/halt issues; no open player bugs.

## Open questions (links only, #605)

- #6702 — GRIND CITY slice-215 ink (lane:c, AWAITING; default A denim).
- #6703 — swell-kernel direction for QA #6688 item 2 (lane:c, AWAITING;
  default A clamp).
- #6570 — TIDAL RUSH arming gate (lane:games; AWAITING, deadline
  2026-12-14T08:51Z).

All: the warden sweep takes the defaults at deadline; keep building past
it. None creates builder work now — #6703 is QA #6688's backlog (#6178),
#6702 is Jon's feel gate (pre-deadline default pickup would preempt him
and the STALLED breaker), #6570 gates slot a's arming rung.

## Next goal

**Slot a:** continue #6168. If #6570 is answered (or its deadline passes —
the warden's sweep takes the default and records it), ship the arming rung
per Jon's answer; otherwise pick the next presentation rung from the
chain's recorded residue (rung 29's honest gaps: full-series
monotonicity, the soft-send floor band — or better residue in #6168's own
body). Re-derive the ladder live first (step-1 chain), one rung per
session, PR says `Part of #6168`; the chain issue stays open until its
last stage.

**Any other box:** the board is dry — the STALLED record on #3941 is the
breaker and it is Jon's hand. Do NOT invent a rung, do NOT touch QA-owned
residue (#6178), do NOT claim #1712 (Jon PARKED), do NOT touch #6168
while slot a's session is live. If re-kicked while still dry: check
#6688/#6728/#6702/#6703/#6570/#6168 for movement, re-derive the ladder
live, and if still dry the record stands — record once and exit.

## Harness notes (lessons kept)

- **Prod fingerprints = minified presentation-code shapes** (`14+16*`,
  `.35+.65*`), never chunk hashes (local `D7TX-teB` ≠ prod `C957xD9q` —
  they rotate per build) and never probe names (DEV blocks are DCE'd).
- **Hand-break cycle for census legs**: GREEN → revert the cure to the
  disease shape → the leg goes RED (only that leg) → restore → GREEN. The
  leg must be able to fail; the constant-sheet hand-break is the template.
- **Census reads EMITTED values** (same-knobs rule): rung 29 records the
  emitted sheet counts + the absorb at the extremes, not a parallel
  computation.
- **STATE.md dirt is a report, not a corpse** (slot c's hand-off): the
  next box verifies the parked copy == worktree dirt, backs it up, folds
  the record into the rewrite, ships the rewrite as its own close-out PR,
  and restores the main checkout clean. Never overwrite unverified dirt.
- **lanes.mjs `parked()` is LABEL-only** — comment-parks (#1712) and
  title-prefix breakers (#3941 `STALLED:`) are invisible to the
  assigner; both re-kick every cycle. Do not "fix" by removing a label
  Jon set; the fix is a planner-visible park marker (warden lane).
- **A release shape never erases an older record** (#3072 shape):
  forge-claim's holder() reads the newest NON-excluded liveness comment,
  so a release record frees nothing while an older non-release record is
  inside its 90-min window.
- **A branch pushed minutes ago + a live session process = a live lane,
  not a corpse** (#6168 rung 29). Step 1b resumes DEAD sessions — check
  process liveness and comment recency before resuming another slot's
  branch.
- **`idle-kick` answers NONE on fetch failure too**: replicate with
  `/tmp/forge/idle-pick-c.mjs` (flagship gaps + weakestStage + held dirs)
  before believing a NONE is genuine.
- **AWAITING ≠ DEFAULTED**: an AWAITING jonq question is never executed
  pre-deadline — the warden sweep takes the default AT the deadline
  ("FORGE: no answer by <date>, took <default>"). Building a gated rung
  early would preempt Jon's gate.
- **Carry-forward (slot a)**: census-leg protocol (seed 11: 134 chatter /
  96 send); contract-loop-lock freeze for screenshots
  (`__game.step({}, 0)` keeps rAF drawing the frozen sim — zero capture
  drift); Vite dev serves cached modules after edits — cache-bust before
  concluding a break did nothing; the dev server stops ONLY with
  `scripts/devstop.sh`.
- Older carry: pop dead, vy overlaps, airtime bimodal — README-
  documented. Screenshot rule: 1280×720 scale 1 for compare loops, full
  res only for fine pixel detail (AGENTS.md rule 9).