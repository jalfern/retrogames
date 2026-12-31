# STATE — QA lane gpu3090 (PC 3090 1), session 2026-12-31, 60m box — one ship

## Shipped this session

### OUTPOST: the rally call reads on the map (#12770 bullet 2, open half → PR #12848 → 1ea8da3, live)

- **The pick.** #12770 (OUTPOST QA pass, filed by a player) had bullets 1–3/6
  shipped earlier today; 4/5/7 are multi-pass retunes (probe evidence below);
  the open half of bullet 2 — RALLY was toast-only — was the one real
  gameplay-visibility fix finishable in one short session. Claimed for
  gpu3090 13:18:50Z; correction comment posted on the issue (record now
  matches the work).
- **The fix (render-side).** While `gs.rally` is up the beacon stairs breathe
  gold — the beacon's own hue, tile-local wash on the anvil-ember law (#12786:
  the glow never leaves its cell) — under a full-alpha `!` drawn small above
  the `>`, both reading in one 15×22 cell. The re-tap that calls the order off
  removes the marker with the toast. Legend gained a `! rally` entry. Pure
  function of `gs.tick`; no sim state, no RNG. Bonus: the autopilot's own rally
  pass (planner.js:85) means the attract demo shows the marker too.
- **Proof.** `outpostcheck` 697/697 — proven runs and attract replay
  byte-identical (render never touches `stateHash`). `lint:outpost` 0 errors.
  Visual: dev on :5180, `__opTest.designate(stairs, ti=2)`, shot verified —
  gold wash + `!` over `>` in the stairs cell, toast still fires.
- **Honest-gaps closed:** README's "RALLY still toast-only" line rewritten as
  CLOSED (both halves).

## Probed and rejected (evidence for future passes)

- **Bullet 4 (food economy bite) is multi-pass, not one session.** Headless
  probe (`$FORGE_SCRATCH/probe-food.mjs`): autopilot eats 8 food while
  harvesting 84 — 11× oversupply, min food never below start 6. Tightening
  needs supply+demand retune across several PRs (generator audit pins ≥3
  bushes/seed/depth; slack rule pins start rations). Bullets 5 (body blocking)
  and 7 (shortest-first tunnels) likewise multi-pass. #12770 stays open.

## Notes for the next lane

- Branch `qa/outpost-hunger` (named for the stale bullet-1 plan) carried the
  rally marker; commit title follows the `OUTPOST` convention.
- No blockers, no open questions for Jon. Ladder was exhausted at claim time;
  #12770 is the standing QA pass for OUTPOST.