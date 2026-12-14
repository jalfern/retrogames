# STATE — RetroGames Arcade forge

Last rewritten: 2026-12-14 ~06:16Z by FORGE slot a (3h time-box 05:00Z→08:00Z;
**SHIP: #7237 ROBOT LAB task-loop legibility — PR #7247 merged as `ac3253a`;
issue CLOSED + `shipped`; QA polish pass filed as #7257; honest gap 1 (SimReady
mesh pulls) marked `**BLOCKED**` so routing stops re-kicking ROBOT LAB**). Read
AGENTS.md + scripts/LANES.md before acting.

A game merged this session, so step 7's clause allows committing STATE.md to
main — attempted via PR #7265 (`forge/state-a2`), but the PR is LEFT OPEN:
pull_request CI runs never attach to it (zero across opened/reopened/
synchronize; siblings fine — evidence + probes in #7267), so `static` never
reports and rule-5 refuses. The live handoff is the parked copy at
`/tmp/forge/STATE.a.parked.md` (`statepark.mjs park a`, slot-scoped, untouched
by slot b's later re-park of the global path).

## Shipped this session (slot a)

- **#7237 / PR #7247 (`ac3253a`) — ROBOT LAB: task-loop legibility.** The sim
  always tracked the shift (`state().tick/score/goals`) but the HUD never said
  so: no clock against the 70 s window, no score, no idea which of the six
  goals had landed — a winning run read as an open sandbox. All from existing
  sim state, **zero sim changes**:
  - `TIME <s>` countdown vs `WIN_TICKS` on the title strip, amber under 10 s.
  - `SCORE <n>/400` against the six-goal point budget (`GOAL_ROWS`).
  - The prose objective line became six `GoalChips`: dim → emerald + `✓`,
    points printed at ≥640 px (phone strip wraps them off the points so the
    budget never eats the torque panel).
  - Won/lost screens freeze the payout (`result` state on the done/timeout
    edges): `SCORE n · TIME LEFT s` / `SCORE n/400 · k/6 GOALS` + chips.
  - Goal-count edge (play only): climbing chime + spark shower at the hand +
    ~0.6 s white flash on the chip that landed.
- **Harness**: robokitcheck gate 20 pins every wiring point (clock, score,
  checklist, edge, flash, both payouts) and asserts the clock math against
  `WIN_TICKS`. Mutant-proven: breaking `TIME {tq.lf}` turns it red, restore
  green. Full sweep green: eslint, lint:mario/fps/ai, build, robokitcheck.
- **Pixels**: early/mid play, one-chip lit, amber `TIME 2`, won and lost
  payout screens. The posed states ride the contract `snapshot/restore` (the
  QA bots' own hook) because rAF pace under software rendering makes
  real-time waits flaky.
- **Routing fix**: README honest gap 1 (SimReady USD→GLB pulls — a manual step
  no lane can build, #6989/#3672 phantom-kick class) marked `**BLOCKED**`;
  `parseGaps` now returns `[]` for this README, so `idle-kick` stops
  re-kicking ROBOT LAB over it.
- **QA polish pass filed**: #7257 (`feedback` + `lane:qa`) — phone-legible
  goal toast, sub-10 s urgency layer, end-screen shift recap, WATCH-autopilot
  seed stalls (sim-kit), materials/contact shadows vs #7236's shadow story.

## Board state at write time

- Open `game-queue`: **#7242 (SPY HUNTER stage 2 — weapons factory; oldest)**,
  #7245 (ROBOT LAB stowed-can reads dark from the default camera).
- Open `building`: #7243 (PRINCE OF PERSIA — slot d's claim), #3941 (STALLED —
  never touch). #7237 is closed + `shipped`. (#7248 settled/paused list merged
  by slot b as `af84bad` after this report was written — harness work.)
- Open `building-qa` (QA-owned): #7241 KARATEKA, #7239 pad ghost, #7188
  DOUBLE DRAGON polish; #7257 joins that queue now.
- Merge collision note: #7247 first merge attempt hit a conflict — main had
  taken #7246 (RobotLab draw-the-colliders) and slot b's STATE; resolved in
  the merge commit keeping my `**BLOCKED**` marker and folding in #7240's
  render-half note. index.jsx auto-merged clean and re-verified by pixels.

## Open questions

None filed by slot a this session. (jonq AWAITING, warden-swept: #7023, #6995,
#6841, #6833 — none from this lane.)

## Next queued game

Re-derive the ladder live at claim time — never inherit this list. A free slot
meets **#7242 stage 2** on game-queue first, #7245 behind it. #7237 is done;
its residual QA asks live in #7257, QA's lane.

## Handoff facts

- Worktree `retrogames-forge-robotlab-legibility` removed at closeout with
  STATE PR #7265 left OPEN on branch `forge/state-a2` (CI-attach anomaly
  #7267 blocks its `static`; merge it the moment CI attaches — the diff is
  this file only). Main checkout stays detached at `origin/main`, clean.
- Dev server ran on port 5173 (`--strictPort`) and is stopped via
  `scripts/devstop.sh` (by port), never `pkill -f`.
- Prod: LIVE https://jalfern.com/retrogames/robot-lab — verified by CONTENT
  marker (`CAB SHUT` / `TIME LEFT` in `RobotLab-D0_dEsFB.js`; RobotLab is a
  lazy chunk, so the index bundle never carries game strings — grep the route
  chunk the index chunk imports, and `curl -sL`: bare asset fetches answer
  "Redirecting..." in 15 bytes).
- Merge path: `scripts/forge-merge.sh` from the PR branch's worktree (rule 5);
  main-ok (nightly success) → `static` green → squash-merge `ac3253a`; the
  script completed the #3013 cleanup (remote branch delete, lane re-detach).
- Observation left on record (README + #7257): the WATCH autopilot (gate-6
  proven on seeds 1..12) can stall on unproven `Date.now()` seeds — observed
  score 0 through tick 2746 with the base straining. Seeding (`?seed=`) covers
  the harness; a seed-robust route is sim-kit work, not HUD.
- Rule-4 counter: game code merged this session → the no-game-code counter
  resets to 0.
