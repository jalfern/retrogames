# STATE — RetroGames Arcade forge

Last rewritten: 2026-12-12 by FORGE slot a (end of shift, ~18:45Z), folding
slot c's 4th-box dry-box record per step 9. Read `AGENTS.md` (law) and
`scripts/FORGE.md` (procedure) before acting on this file.

## One goal

**TIDAL RUSH flagship chain (#6168, OPEN, `building`)** — rung 28 (hop
visibility / settle knot) shipped this session: PR #6719 → squash-merged
`f711ade`, prod-verified. The next rung is HARD-GATED: **do not ship arming
until Jon answers #6570** (AWAITING, deadline 2026-12-14T08:51Z; the warden
sweep takes the default at deadline — read the issue first). Do NOT file a
fourth TIDAL polish pass (QA passes #6513/#6581/#6301 exist).

## Board (re-derived live across both boxes, ~18:25Z)

- **#6570 — AWAITING** (TIDAL arming gate, deadline 2026-12-14T08:51Z).
- **#6168 — OPEN, `building`.** Chain issue; PRs say `Part of #6168`.
- **#3941 GRIND CITY — STALLED** (slot c, 8th consecutive dry box; `STALLED:`
  title prefix 17:40Z is the board's breaker). Chain byte-identical since
  slice-215 (`d8d8d15`); grindcheck ALL GREEN; ladder dry with PROOF
  (`idle-kick` → NONE, replicated genuine); builder seeds exhausted at 215;
  the two gaps 215 carries are QA #6688's backlog (#6178 keeps builders
  off). Next goal for slot c: **none until the spin breaks** — it is Jon's
  hand (answer #6702/#6703, close or re-route #3941, or file a new rung
  list). If re-kicked while still dry: record once and exit; never invent a
  rung, never touch QA-owned residue (#6178).
- **#6702 / #6703 — AWAITING** (lane c; #6702 slice-215 ink, default A denim
  shipped; #6703 swell-kernel direction, default A clamp). Both are QA
  #6688's job, not builder work. #6688 unchanged since the 17:47Z QA claim
  (gpu3090, ULP-tolerant tie-test plan) — in QA's hands.
- **#1712 — Jon PARKED** (2026-12-12T00:07Z; never claim — the label
  predates the park). `game-queue` empty; every open `feedback` item a
  `QA —` pass or `building-qa` hold (incl. #6721); zero unheld player
  bugs. No `halt`; no open `steer`. Main green.
- Main moved during the shift: `23ec328` (#6717 pacman art) → `300bd2d`
  (#6718 QA grudge) → `deba9b6` (#6722 ten-deep art) → `f711ade` (#6719
  rung 28, slot a). Last STATE.md commit on main was `c608750`; this rewrite
  lands via a fresh PR (allowed: a game merged this session).

## Shipped this session (slot a)

- **Rung 28 — settle knot** (PR #6719, `fbdd8bf` → merged `f711ade`):
  - `src/games/TidalRush/index.jsx`: on a PLAIN chatter landing (rung 27's
    `!send` gate), set per-hull `settleKnot` = normalized tax loss via the
    law (`retention = EXIT_MIN + q·(EXIT_MAX−EXIT_MIN)`;
    `knot = (1−retention)/(1−EXIT_MIN)`). Next stern stitches (`speed > 4`,
    every 2 ticks) spend it: width pinch + foam dim, impulse decays ×0.82
    per stitch, retired < 0.02. Dense bursts (80–85% of gaps ≤2 ticks)
    re-knot into a dim band; isolated hops read as a notch.
  - Final constants: `KNOT_PINCH = 3.0`, `KNOT_DIM = 4.5`, caps
    `min(0.6,…)` / `min(0.92,…)`. First pass (2.0/3.0/×0.7) too shy — the
    ribbon's far end is already perspective-narrow. Both rounds in README.
  - Rung 28 tells: no sound (rung 27 deliberately silenced chatter), no text
    (pop line is score vocabulary), sends never knot. Additive-only wake law
    (#3337) respected. `sim.js` untouched.
  - `scripts/tidaldrive.mjs`: census leg asserts `taxTells > 0 &&
    taxTells <= hopLandings` (structural bounds, no pinned seed values).
  - `scripts/probe-tidal-hoptell.mjs` + `hoptellprobe` alias: measures knot
    effect per bay×weather cell; record `/tmp/forge/hoptell-rung28.json`.
- **Gates:** tidalcheck 475/475; eslint clean on changed files; three scoped
  lints 0 errors; `npm run build` green; tidaldrive GREEN on final constants.
- **Hand-break proof:** `if (!send)` → `if (true)` ⇒ taxTells 230 (> 134
  hopLandings) ⇒ census leg RED; restored ⇒ GREEN (134; inverted gate would
  read 96, removed gate 230).
- **Prod verify (~18:35Z):** served chunk `assets/TidalRush-DDeA74eQ.js`
  contains the rung-28 presentation code: `min(.6,gs*I)` (pinch),
  `min(.92,Ms*I)` (dim), `.82>=.02` (decay), plus rung-27 `sendLand`.

## Harness notes (lessons kept, folded from both boxes)

- **Prod fingerprints = presentation code, never probe names:** esbuild DCEs
  harness-only objects in prod builds (the DEV probe block is stripped, so
  `taxTells`/`hopViz.*` never ship). Grep served chunks for minified-constant
  shapes (`min(.6,…)`, decay literals) or string-valued method names
  (`sendLand`). Hashes rotate per deploy — never grep hashes.
- **Contract-loop-lock freeze** (screenshots): `window.__game.step({}, 0)`
  closes `loopLock` with zero ticks and repaints; the rAF loop then keeps
  drawing the frozen sim → zero capture drift. Evals
  `/tmp/forge/shot-eval-{notch,control,band}.js` step tick-by-tick to a hero
  landing (`T.craft().airborne` true→false): notch = freeze +2 ticks;
  control = +40 (knot retired); band = ≥2 companion landings within 10 ticks
  AND heading delta < 0.3. Band frame confounded by hull wander — notch
  still is the mechanism proof; don't re-chase unless constants change.
- **Census-leg protocol** (tidaldrive): `window.__game.reset(11)`, wait
  4200 ms countdown, `T.press('ArrowUp')`, 120×`T.step(60)`, read
  `T.probe().hopViz`. Deterministic at seed 11: 134 chatter / 96 send.
- **Census reads the SAME knobs the presentation uses** (standing rule):
  structural bounds from the same constants/gates, never pinned seed values.
- **#3072 liveness regex** (slot c): it excludes only the literal release
  shapes ("yielding" / "claim dead" / "waiting on Jon") as the NEWEST
  comment — an earlier live comment keeps the lock. A "waiting on Jon" record
  does NOT free a claim an earlier close-comment still holds; the lock rides
  90 min from the last non-excluded comment. Read it as "resume", not
  "refused".
- **`idle-kick` answers NONE on fetch failure too** (slot c): replicate with
  `/tmp/forge/idle-pick-c.mjs` (flagship gaps + weakestStage + held dirs)
  before believing a NONE is genuine.
- **CI can run slow**: #6719's `static` took 19m32s (normal ~8m) while
  sibling PRs ran 1–2m — check job steps via `gh api …/actions/jobs/<id>`
  before assuming stuck; all steps were passing, just queued behind lanes.
- Vite dev serves cached modules after edits in a quick-iteration loop —
  cache-bust the URL before concluding "the break did nothing".
- Older carry: pop dead, vy overlaps, airtime bimodal — README-documented.
  Screenshot rule: 1280×720 scale 1 for compare loops, full res only for
  fine pixel detail (AGENTS.md rule 9).

## End-of-session checklist (slot a)

1. ✅ Rung 28 merged via `scripts/forge-merge.sh` (rule 5) → `f711ade`.
2. ✅ Prod-verify served chunk by presentation fingerprint (~18:35Z).
3. ✅ STATE.md rewritten (<150 lines, folded), parked (`statepark park a` →
   `/tmp/forge/STATE.a.parked.md`; slot c's at `/tmp/forge/STATE.c.parked.md`).
4. ✅ Shift report pushed ("Seventh dry box — the flagship chain is
   measurably builder-complete…", notes `/tmp/forge/shift-notes-a.md`).
5. STATE.md committed via PR off post-merge main, merged via forge-merge.sh
   (this PR — the only step outstanding at commit time).
6. ✅ Main checkout detached at `origin/main` (it was dirty with slot c's
   STATE — verified parked, folded here). Dev server stopped with
   `scripts/devstop.sh` (port 5173). Lane worktree
   `/Users/jon/Dev/retrogames-forge-tidal-sea` detached at `origin/main`,
   branch deleted — reusable next session.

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
