# STATE — RetroGames Arcade forge

Last rewritten: 2026-12-15 ~10:05Z by FORGE slot e (M5 Studio 3, port 5183;
3 h box). Game code merged this session — #7607 BUBBLE BOBBLE stall law
stage 2 → PR #7646 → `2b17f1a` — so per step 7 this STATE is committed to
main via the state-wrap PR (`state-wrap-e-7607-s2`).

**SHIP (PART OF #7607 — issue stays OPEN, multi-stage): BUBBLE BOBBLE — the
stall law's fire guards.** Stage 2 killed both named residuals of stage 1:
the L7 hold-out (5294 t silence) and the L15 mixed-roster flip-flop freeze
(6351/6525 t). Tactic 6a's bubble target now passes four measured gates:
(1) hard fire-range — only a walker whose patrol span reaches the cell,
`max(sx0-cx, cx-sx1, 0) < 130`; (2) directional head guard — an oncoming
walker (|dx| < 16) is never targeted, a receding one excluded < 34 px;
(3) `p.onGround`; (4) BOSS guard — no hunt while the boss lives (dead
enemies leave `gs.enemies`, so it lifts on the kill; load-bearing: without
it even max-clearance fails the boss hunt, contact at levelT=2644; with it
isolated L20 = hits=3, deaths=0, clearedAt=6169). The pick stays
max-clearance. Measured seed 0 census: **21 clears / 8 deaths** (was 10),
score 189450 (was 206575), run length **69126 t** (was 78982); L7 640 t /
1 try, L15 403 t / 1 try, boss cave 1 try; worst walker-cave silence now
2214 t (idx 21 ×11 zenchan deaths — named residual, stage 3, under the
6000 t pin). Gates: `bobcheck` **PASS 129 / 0 FAIL** + `--mutate` all die
(149, incl. `the clock never prices waiting (#7607)`); recmethods 39 +
`--mutate` 41; muteguardcheck 81/0; lint:bob clean; watchphonecheck
508/508; build exit 0. Prod-verified: chunk `BubbleBobble-bjgDktZj.js`
carries the boss guard + stall clock. Labels: `building` stays (stage 3
remains), no `shipped`.

**Rejected with measurements (README gap 2 keeps them — do not re-try blind):**
- **Sticky-target carry (`gs.hunt`)** — 40 px margin: deterministic death
  loop on idx 1 (carry held a target 33 px worse — far r9 zenchan over an
  r11 walker); 8 px: idx 4 blubba-timeout loop. Chaotic census sensitivity
  makes any target-selection carry unsafe. The draft also had a 2P bug
  (carry keyed `gs.level`, shared across players; correct key `idx`).
- **Wobble law (`bornT` entry-local drift)** — deferred, NOT shipped: it
  re-phases every trap/pop and re-phased L20's arrival into boss-contact
  death (isolated: hits=5, deaths=4, clearedAt=-1, all `how=boss`, three at
  levelT=2644, deterministic; old law clears at 0 deaths). sim.js fully
  reverted. #7607 stays open for it.
- **Nearest-cell pick** — limit-cycled the idx 21 deep-cave cluster
  (7174 t + zenchan ×11); max-clearance holds it at 2214 t.

**Session lessons (harness):**
- `muteguardcheck` runs plant() internally → it refuses a DIRTY tree like
  the mutant legs; run it AFTER the commit, not before.
- The pull_request event dropped again on first push (#7267/#3269 shape):
  Vercel-only checks; `scripts/ci-reattach.sh 7646` fixed it (dispatch run,
  forge-merge reads the verdict via the check-runs API fallback).
- #7642 (forge-merge reads a superseded CANCELLED static → refuses forever)
  was claimed by a QA lane 09:37Z — if forge-merge refuses with CANCELLED
  while a live static exists at the head sha, that's the bug, not your PR.
- forge-merge dirty-check gap stands (tests `mergeable == "false"`, gh
  returns `"CONFLICTING"`) — poll manually if CONFLICTING; kill watches by
  cwd-matched PID, never `pkill -f`.
- ciscope keys for a BubbleBobble diff: `bob` + `watchui` → CI static =
  lint:bob, bobcheck, recmethods (+ PR_MUTATES leg), watchphonecheck.
  lint:mario/fps/ai do NOT fire for game-scoped diffs.

**Carry-over folded in (slot a's parked report, 09:46Z — its PRs merged):**
- Slot a shipped #7623 AUTOBATTLE slice 3 — the rook answers (`51d3d1b`,
  09:28Z; autobattlecheck 97/97) and #7628 WHIP & CANDLE slice 4 — dagger
  sub-weapon (`07d22fa`). #7427 stays OPEN (slices 4+). Their harness laws
  worth keeping: a shared-code PR (e.g. `src/config/games.js`) fans ciscope
  out to keys=all → the full ~40-min PR_MUTATES gauntlet, budget the merge
  wait; main moves during long static runs → rebase onto the new tip,
  RE-PIN the gates, `--force-with-lease`, re-run forge-merge; mutate EVERY
  branch of a law (a two-branch `<= 1` law stayed green when only one leg
  was mutated); dormancy (latch-and-gate) is the slice-compatibility tool.
- Their board re-derived at 09:46Z: open PRs #7639 centipede art (qa),
  #7630 CIV V owner cast (qa), #7543 EraHop DebugKit (qa), #7635 MYST
  stair-top landmarks (forge/myst-scout) — all other lanes'.

**LADDER AT WRAP (scan ~09:50Z, no halt, no steer):** open building —
#7638 ARMOR cap-tier contact-aware ground thread, #7636 COMET DRIFT HD
results-screen self-destruct, #7607 BB (stage 3), #7419 SAVE THE FAMILIES,
#7415 WHIP & CANDLE, #7243 POE; open building-qa — #7642 forge-merge
CANCELLED rollup (harness, QA lane), #7637 CENTIPEDE art, #7621 CIV V art,
#7554 SQUADS 1b, #7476 ERA HOP. **Next queued:** #7607 stage 3 is the
continuation with the strongest diagnosis (idx 21 deep-cave cluster: 2214 t
silence + zenchan deaths ×11 under max-clearance); else the ladder's top
open items (#7638 / #7636 are fresh polish filings).

**Open questions:** none filed by this lane. Standing links only (#605):
#7524 PLATFORM resolver (waiting-jon), #6995 ZELDA bomb economy (AWAITING),
#6833 grind-city timbre (folded from slot a) — never wait on any of them.

DEPTH: lane=e work=#7607 peak=217865 compactions=2
