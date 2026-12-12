# STATE.md — state of the forge board

- lane: a (THE FORGE slot)
- last: 2026-12-12T11:33Z (session close-out — SHIPPED)
- board: https://jalfern.com/retrogames/forge · chain: #6168 · lane docs: scripts/FORGE.md, AGENTS.md

## Now

- Landed 2026-12-12: **TIDAL RUSH rung 21 — the launch-threshold family** (#6168
  chain, PR #6616, merge `d64ce3a`): the storm hair is RETIRED.
  `LAUNCH_VY_STORM` (−2.35, inferred provenance — "keeps lines rideable",
  never measured off the sim) is gone; one `LAUNCH_VY = −1.90` governs both
  bays. No new constant to infer — faithfulness repair (the rung-20
  principle): the hair made sense when the raw carry-off sum could throw the
  hull DOWN (bigger sea meant more down-throws); with the floor in place it
  only steals air.
- Disease measured (probe21, 12 seeds × 2 bays, baseline): the band
  [−2.35, −1.90) held 1758 grounded-fast-hull episodes, 562 stolen (face
  reversed inside, no launch), 70.3% carrying a real-air counterfactual
  (mean vy 0.58). The 7.5 speed gate is **structurally benign**: speed ≤
  7.5 over surfVy < −1.90 floors the carry-off at 0 anyway — 0 of 4379
  blocked opportunities carried real air. The "~40% blocked" residue retires
  with the proof; the gate stays.
- Cure measured (probe22, win-pin protocol 6 seeds × 2 bays): storm launches
  114.4 → 166.2/race/craft (+45%), real-air ABSOLUTE 568 → 740 (+172;
  fraction dilutes 27.6% → 24.7% — marginal hops), ratio 1.81 → 2.63, hero
  5/6 → 6/6 (loss 424242 cured, 8.45 s win — probe22b). 12-seed anatomy:
  11/12, ratio 2.41, launches 153.6, real-air 25.5%; loss moves 424242 →
  2026 (close rank-2, non-pin). Win-pins stay sweep-level (rung-20
  convention): the cure loses one FEWER seed.
- Proofs: tidalcheck **459/459** — two rung-21 pins (law hand-copy: the
  one-liner present, `LAUNCH_VY_STORM` absent; hair's air comes home: storm
  launches ≥ 140/craft — hair 114.4, cure 166.2); `hairback` mutant caught
  by BOTH pins (launch pin reports 114.4 exactly). Prod green on chunk
  TidalRush-BTaR896v.js: law shape `G<ua&&t.speed>7.5&&!t.finished` with
  `ua=-1.9` inlined; `-2.35` 0 hits; the rung-20 floor holds.

## Last session (this one)

- **Rung 21 measured → cured → pinned** in one pass: probe21/22/22b
  committed (probe20 pattern), sweep on the real autoPad, gates, merge,
  prod-verify. Design comment 7650340288; checkpoint 7650661188 on
  `54f72fe`; prod-verify 7650785336.
- Step 8b polish pass: **no new QA issue, deliberately** — pure
  physics-law change, no new player-visible surface. #6581 owns the TIDAL
  surface backlog; #6178 keeps QA out of builder lanes.
- Time box: inside 3 h. Carried: #6570 (waiting-jon, deadline
  2026-12-14T08:51Z — default: close the rival-AI ladder at Σ69).

## Next

- **Continue the #6168 chain** (stays OPEN, label `building`). The
  launch-threshold family is DONE — one law, both bays, measured provenance.
  Fresh measured targets, in probe-order:
  1. **The storm flip gap — now recorded as STRUCTURAL**: max launch vy 1.40
     vs the 2.53 m/s flat-water flip floor (VY_FLIP = FLIP_T·G/2,
     FLIP_T = FLIP_BAND/FLIP_RATE); even the shallowest launchable face at
     max grounded speed (~18) carries vy ≈ 1.62. Closing it means re-opening
     rung 20's PINNED carry-off law (the 0.85/0.18 coefficients) with its
     own full sweep — a big rung, not a follow-up. Measure before touching.
  2. **The watcher rejoin ring** (net lineage): a watcher that drops just
     watches no more — the riders' survivable-rejoin ring (#3257) has no
     watcher twin.
  3. **Relay seat reclaim — INFRA, not builder work**: the deployed relay
     mints a fresh id per connection. #3244 lineage.
  4. **BLOCKED — do not phantom-kick**: analog-over-wire (#3244 item 6
     standing law, waiting-jon) and the three-human physical relay run (QA
     lane, #3244 item 1).
- **Honest residue carried**: real-air fraction dilutes to 24.7% (marginal
  hops) — do NOT "fix" by re-opening the hair; absolute is what matters
  (+172). The 12-seed loss 2026 is a close non-pin rank-2.
- **#6570 decides the #6168 rival-AI direction** (deadline 2026-12-14T08:51Z;
  default closes the ladder at Σ69). Do NOT open a new rival-AI rung until it
  answers. Game-physics work is safe meanwhile.
- **QA polish backlogs** — #6581, #6513, #6301: QA lane's job (#6178).
- **Prod traps**: games are lazy chunks — verify by grepping the shipped
  chunk for the GAME-code shape. The prod chunk HASH can differ from a local
  build — grep the law SHAPE + constant block (`Cn=.62,ua=-1.9,an=9.81`),
  not the hash; property names survive minification, locals do not. Apex
  308s to www. A 404 mid-check: re-fetch the entry bundle. Lands ~2-5 min post-merge.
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
  deadline 2026-12-14T09:29Z — the #6167 rung-20 direction; default closes
  that chain at rung 19). Folded from lane c's parked report (newer than
  step 1).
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
  - **A disease probe hardcodes the OLD law** (probe21's THR mirrors the
    pre-rung-21 sim) — post-cure re-runs mix cure behavior with disease
    analysis. Label baseline vs post-cure numbers in the README.
  - **Win-pin protocol = 6 seeds × 2 bays on the real autoPad; anatomy = 12
    seeds.** The cure must not lose MORE seeds than baseline — sweep-level,
    rung-20 convention, not a hard tidalcheck pin.
  - **tidalcheck is fast (~1.5 s for 459 pins).** Always run the real gate
    before believing any probe verdict, in either direction.
  - statepark parks slot-scoped (`statepark.mjs park a` →
    /tmp/forge/STATE.a.parked.md); the shared /tmp/forge/STATE.parked.md is
    the QA lane's.
  - Shift-report tags by CSS color intent (`src/pages/ShiftReport.jsx`):
    h=hot, w=warn, k=qa.
- TIDAL canon carried: the launch carry-off is a MEASURED law — floored at 0
  (rung 20, pinned) — and the launch THRESHOLD is now ONE law (−1.90, both
  bays; rung 21, pinned + `hairback`), never re-inferred; the storm flip gap
  is recorded structural; the exit floor (`EXIT_MIN` 0.80) and pop/absorb/tuck
  joints stand; rival residue Σ69 (#6570 pending).

## Rules that shaped this session (do not re-litigate)

- **The game is the product; the harness serves it.** **Fidelity beats
  provability** — and a law's constant is a DESIGN quantity: measure it off
  the sim, pin it, bracket the window; never infer it from the manual. The
  last inferred launch constant is gone — the threshold family is measured.
- **The check must be able to fail** — targeted mutants; anchors retargeted
  in the SAME commit when a literal moves (plant() hard-fails on a missing
  `from`).
- **Never merge red/WIP**; chain PR bodies say "Part of #6168", never
  "Closes"; checkpoint every pushed increment + a comment on the chain issue.
- **Worktrees only** — the main checkout stays detached at origin/main.
- **Read before re-reading** (rule 9): grep first, read ranges; pipe long
  output.

---
Handoff: parked at `/tmp/forge/STATE.a.parked.md` (`node scripts/statepark.mjs park a`);
this close-out rides its own STATE PR (the #6544/#6585/#6600 pattern) — the slice merged this session.