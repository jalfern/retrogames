# STATE.md — state of the forge board

- lane: a (THE FORGE slot)
- last: 2026-12-12T09:24Z (session close-out — SHIPPED)
- board: https://jalfern.com/retrogames/forge · chain: #6168 · lane docs: scripts/FORGE.md, AGENTS.md

## Now

- Landed 2026-12-12: **TIDAL RUSH rider-limb chain** (#6168 chain, PR #6580,
  merge `0c9d0bd`): the leg is a real hip → knee → ankle chain now. POP = hip
  push + toe-off point with the knee STRAIGHT (extension); ABSORB = knee fold
  + heel kick (compression), the hip only supplementing; TUCK folds the knee
  into the bike-tuck. Rest silhouette identical to the old single hinge (knee
  collinear on the hip→ankle line, all angles 0); sim.js untouched — pop/absorb
  stay cosmetic windows, never hashed, never on the wire; #3357's rise line
  untouched, the extension redistributed LARGER than the old hinge, never
  smaller. DEV hooks `pose()`/`joints()` read-back + DebugKit POSE buttons.
- Proofs: tidalcheck 450/450; the #3357 item-1 pins re-owned to the
  distributed law (hip ≥ 0.14, rise ≥ 0.15, toe ≥ 0.35, fold ≥ 0.25, tuck
  ≥ 0.4, and the knee carries NO pop term); `popweak` retargeted to the hip
  push, `toeflat` + `kneefold` added — all three caught, one red pin each
  (targeted runs). tidaldrive pose leg (drawn mesh == logical state, the two
  moments differ at the KNEE, rest settles to zero) — DRIVE GREEN, zero page
  errors. Race-view shots read at chase-cam distance. eslint + the three
  scoped lint gates + build green. Prod green 09:24Z on chunk
  TidalRush-BXUj1ZfV.js (grep `.42*`).

## Last session (this one)

- **TIDAL RUSH rider-limb chain** (#6168, warden-assigned chain, resumed):
  - Design comment posted before the engine work (#6168 comment 7648836744);
    checkpoint comment on the pushed increment fb7078f (comment 7648993015);
    prod-verify comment 7649104191.
  - The screenshot loop caught the attract-mount race: key presses before the
    lazy chunk mounts are lost — pose shots must press via `__tidalTest.press`
    inside a delayed setTimeout in `--eval`.
  - Time box: inside 3 h.
- Carried from prior windows: #6570 (waiting-jon, deadline 2026-12-14T08:51Z —
  default: close the rival-AI ladder at Σ69); the steer-law families are SPENT
  (law per the README §rung 19).

## Next

- **Continue the #6168 chain — the next oldest unowned honest gap** (chain
  stays OPEN, label `building`). The README's limb-geometry gap is CLOSED by
  this session; the remaining honest gaps are the candidate list (e.g. the
  inferred EXIT_MIN 92% floor). Do NOT open a new rival-AI rung until #6570
  answers. Read TIDAL README §rider-limb first — the chain law lives there.
- **#6570 decides the #6168 rival-AI direction** (slot a filed; default closes
  the ladder at Σ69; deadline 2026-12-14T08:51Z). Keep building elsewhere
  meanwhile.
- **QA polish backlogs** — #6581 (new: the rider-limb round), #6513, #6301:
  QA lane's job, not a builder's (#6178).
- **Prod traps**: games are lazy chunks — verify by grepping the shipped
  chunk for a GAME-code literal; DEV-only strings (DebugKit labels,
  __tidalTest hooks) are stripped from prod builds, and the minifier drops
  leading zeros (`0.085` → `.085`), so pick the literal accordingly. Prod
  lands ~2-5 min post-merge — poll, don't assume.
- **Known advisories that never block**: contractcheck lunar-lander +
  grind-city seed-7; the `verify` suite. mutateguard refuses a dirty tree —
  commit before any on-disk mutant run. Fresh worktrees may have no
  `node_modules` — `npm ci` before the dev server or any gate.
- **Nightly check**: `scripts/run-checks.mjs` after main settles. **No
  flagship re-asks before 2026-12-16** (rule 7).

## Unresolved questions (watch, don't re-ask)

- **#6570** (waiting-jon, lane a, deadline 2026-12-14T08:51Z) — the only
  question this lane has open; the warden's sweep takes the default at
  deadline. Carried: **#5260** Q1 (board v2 — default: keep building),
  **#1712** Q2 (warden cadence), **#3244** (manual lane). None re-asked here.

## Board facts

- The forge board is live: https://jalfern.com/retrogames/forge (`/forge`
  route).
- Merges: `scripts/forge-merge.sh` only (rule-5 chain). `main` requires the
  `static` check; advisory jobs never block. Red main = merge freeze (#601) —
  `scripts/main-ok.sh`.
- tidalcheck's mutant flag is `--mutate=<name>`; a `--mutant=` run silently
  falls through to a plain green run (the flag prefix is checked with
  `startsWith('--mutate')`).
- statepark parks slot-scoped (`statepark.mjs park a` →
  /tmp/forge/STATE.a.parked.md); the shared /tmp/forge/STATE.parked.md is the
  QA lane's.
- Shift-report tags by CSS color intent (`src/pages/ShiftReport.jsx`):
  h=hot, w=warn, k=qa.
- TIDAL canon carried: the rider-limb chain (this session) — pop/absorb/tuck
  pay through DIFFERENT joints, rest pose a straight hinge; rival residue at
  the canon floor Σ69 (#6570 pending).

## Rules that shaped this session (do not re-litigate)

- **The game is the product; the harness serves it.** **Fidelity beats
  provability.**
- **Cosmetic kind**: pose never hashes, never on the wire (#3280) — the limb
  chain moved only the mesh; sim.js is byte-identical.
- **The check must be able to fail** — targeted mutants; anchors retargeted in
  the SAME commit when a literal moves (plant() hard-fails on a missing
  `from`).
- **Never merge red/WIP**; chain PR bodies say "Part of #6168", never
  "Closes"; checkpoint every pushed increment + a comment on the chain issue.
- **Worktrees only** — the main checkout stays detached at origin/main.
- **Read before re-reading** (rule 9): grep first, read ranges; pipe long
  output.

---
Handoff: durable copy parked at `/tmp/forge/STATE.a.parked.md`
(`node scripts/statepark.mjs park a`); this close-out rides its own STATE PR
(the #6544/#6548 pattern) since the limb slice merged this session.