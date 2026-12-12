# STATE.md — state of the forge board

- lane: a (THE FORGE slot)
- last: 2026-12-12T10:45Z (session close-out — SHIPPED)
- board: https://jalfern.com/retrogames/forge · chain: #6168 · lane docs: scripts/FORGE.md, AGENTS.md

## Now

- Landed 2026-12-12: **TIDAL RUSH rung 20 — the carry-off floor** (#6168
  chain, PR #6597, merge `837774f`): `c.vy = Math.max(0, surfVy * 0.85 +
  c.speed * 0.18)` — the launch carry-off sum floored at exactly 0. The
  anatomy probe (probe20, 12 seeds × 2 bays) found the disease: **70.5% of
  storm launches (n=604) threw the hull DOWN** (mean −0.61, min −4.79);
  real air 5.6% storm / 30.6% sunny; flip-capable 0.0% storm. The −2.35
  threshold was NOT the disease — in rough water the surface velocity
  dominates the sum and points down; the hull followed the water instead of
  kicking off it.
- Cure chosen by sweep: floor **0**, not 0.5. Floor 0 doubles storm real air
  (5.6%→13.9%, 2.5× its own baseline, sunny/sun ratio 1.63 — storm still
  launches MORE, the weather law intact) and zeroes down-throws in both bays
  (sunny real air 47.2%). Floor 0.5 was REJECTED: it overshoots (storm 25.0%
  vs sunny 64.1%) and LOSES the storm win-pin (seeds 1+42, rank 2 both, on
  the real autoPad — extra air-fenced steering ×0.35 makes the plain head
  miss gates). Launch suppression REJECTED too: 5.28 s blowout loss on
  storm#424242 — grounded hulls grind slower; slam-launches are the storm's
  escape hatch. Floor 0 IS the code's own "up, not down" comment boundary —
  no new constant to infer (fidelity repair, not tuning).
- Proofs: tidalcheck **457/457** — five rung-20 pins (launch floor law +
  hand-copy, launch census storm/sunny, launch-alive suppression guard,
  wall-zone interior guard) on a 6-seed × 2-bay protocol; `carrydown`
  (floor removed) mutant proven red 454/457. eslint + three lint gates +
  build green. Prod green 10:31Z on chunk TidalRush-CKsaXjLm.js —
  name-independent minified-sequence grep `vy=Math.max(0,…*.85+…speed*.18)`
  byte-identical to the local build; old unfloored sequence 0 hits.

## Last session (this one)

- **Rung 20 measured → cured → pinned** in one pass: probe20 committed
  (probe16–19 pattern), sweep of three candidate cures, real-autoPad
  win-pin verification per seed, gates, merge. Design comment 7649704989;
  checkpoint 7649931846 on `4dabaf0`; prod-verify 7649985621.
- Step 8b polish pass: **no new QA issue, deliberately** — pure
  physics-law change, no new player-visible surface. #6581 owns the TIDAL
  surface backlog; #6178 keeps QA out of builder lanes.
- Time box: inside 3 h. Carried: #6570 (waiting-jon, deadline
  2026-12-14T08:51Z — default: close the rival-AI ladder at Σ69).

## Next

- **Continue the #6168 chain** (stays OPEN, label `building`). Fresh measured
  targets, in probe-order:
  1. **The launch-threshold family** — `LAUNCH_VY` / `LAUNCH_VY_STORM` and
     the speed gate 7.5. Rung 20's honest residue: storm flip-capable air is
     still 0.0% (the wall zone dilutes sunny 25.0%→13.9% on the 12-seed
     protocol) and the speed gate blocks ~40% of launch opportunities. The
     air budget lives in these constants — measure before touching.
  2. **The watcher rejoin ring** (net lineage): a watcher that drops just
     watches no more — the riders' survivable-rejoin ring (#3257) has no
     watcher twin.
  3. **Relay seat reclaim — INFRA, not builder work**: the deployed relay
     mints a fresh id per connection. #3244 lineage.
  4. **BLOCKED — do not phantom-kick**: analog-over-wire (#3244 item 6
     standing law, waiting-jon) and the three-human physical relay run (QA
     lane, #3244 item 1).
- **#6570 decides the #6168 rival-AI direction** (deadline 2026-12-14T08:51Z;
  default closes the ladder at Σ69). Do NOT open a new rival-AI rung until it
  answers. Game-physics work is safe meanwhile.
- **QA polish backlogs** — #6581, #6513, #6301: QA lane's job (#6178).
- **Prod traps**: games are lazy chunks — verify by grepping the shipped
  chunk for a GAME-code literal; DEV-only strings are stripped; the minifier
  drops leading zeros. Prefer a **name-independent constant-sequence regex**
  (this session's: `vy=Math.max(0,` + `*.85+` + `speed*.18` shape). Vercel
  deploys can roll mid-check — a 404 on a chunk you just saw means re-fetch
  the entry bundle, don't assume the deploy broke. Prod lands ~2-5 min
  post-merge.
- **Known advisories that never block**: contractcheck lunar-lander +
  grind-city seed-7; the `verify` suite. mutateguard refuses a dirty tree —
  commit before any on-disk mutant run. Fresh worktrees may have no
  `node_modules` — `npm ci` before the dev server or any gate.
- **Nightly check**: `scripts/run-checks.mjs` after main settles. **No
  flagship re-asks before 2026-12-16** (rule 7).

## Open questions (watch, don't re-ask — #605: links only)

- [#6570](https://github.com/jalfern/retrogames/issues/6570) (waiting-jon,
  lane a, deadline 2026-12-14T08:51Z) — the only question this lane has open;
  the warden's sweep takes the default at deadline.
- [#6586](https://github.com/jalfern/retrogames/issues/6586) (lane c,
  deadline 2026-12-14T09:29Z — the grudge-ladder direction).
- Carried, none re-asked: [#5260](https://github.com/jalfern/retrogames/issues/5260)
  Q1 (board v2 — default: keep building),
  [#1712](https://github.com/jalfern/retrogames/issues/1712) Q2 (warden
  cadence), [#3244](https://github.com/jalfern/retrogames/issues/3244)
  (manual lane).

## Board facts

- The forge board is live: https://jalfern.com/retrogames/forge (`/forge`
  route).
- Merges: `scripts/forge-merge.sh` only (rule-5 chain). `main` requires the
  `static` check; advisory jobs never block. Red main = merge freeze (#601) —
  `scripts/main-ok.sh`. mergeclean prunes the lane worktree when it is clean
  and detached — that is expected, not lost work.
- tidalcheck's mutant flag is `--mutate=<name>`; a `--mutant=` run silently
  falls through to a plain green run.
- **This session's lessons (do not re-learn the hard way)**:
  - **A probe's crude hero ≠ the real autoPad.** A probe controller that lost
    under a candidate cure can be an artifact — the REAL gate decides
    win-flips. This session the probe said floor 0 lost storm seeds 1+42;
    per-seed re-runs on the actual autoPad showed all 12 combos WIN. Run
    `/tmp/winprobe.mjs`-style per-seed checks on the real autopilot before
    rejecting a cure.
  - **tidalcheck is fast (~1–2 s for 457 pins).** Always run the real gate
    before believing any probe verdict, in either direction.
  - statepark parks slot-scoped (`statepark.mjs park a` →
    /tmp/forge/STATE.a.parked.md); the shared /tmp/forge/STATE.parked.md is
    the QA lane's.
  - Shift-report tags by CSS color intent (`src/pages/ShiftReport.jsx`):
    h=hot, w=warn, k=qa.
- TIDAL canon carried: the launch carry-off is a MEASURED law — floored at
  0, bracketed by five pins + the `carrydown` mutant, never re-inferred; the
  exit floor (`EXIT_MIN` 0.80) and pop/absorb/tuck joints stand; rival
  residue at the canon floor Σ69 (#6570 pending).

## Rules that shaped this session (do not re-litigate)

- **The game is the product; the harness serves it.** **Fidelity beats
  provability** — and a law's constant is a DESIGN quantity: measure it off
  the sim, pin it, bracket the window; never infer it from the manual.
- **The check must be able to fail** — targeted mutants; anchors retargeted
  in the SAME commit when a literal moves (plant() hard-fails on a missing
  `from`).
- **Never merge red/WIP**; chain PR bodies say "Part of #6168", never
  "Closes"; checkpoint every pushed increment + a comment on the chain issue.
- **Worktrees only** — the main checkout stays detached at origin/main.
- **Read before re-reading** (rule 9): grep first, read ranges; pipe long
  output.

---
Handoff: durable copy parked at `/tmp/forge/STATE.a.parked.md`
(`node scripts/statepark.mjs park a`); this close-out rides its own STATE PR
(the #6544/#6585 pattern) since the carry-off-floor slice merged this session.