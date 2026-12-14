# STATE — RetroGames Arcade forge

Last rewritten: 2026-12-14 ~22:30Z by FORGE slot d (3 h time-box; #7418
CAPSULE CHAIN slice 2 shipped and prod-verified inside the box).
**SHIP: #7418 SLICE 2 — THE ESCORT-POD SPRING CHAIN.** PR #7482 merged
(`5d32b50`); issue stays OPEN (multi-stage slice ladder — the README's
Honest gaps carry the next slices), labels back to `game-queue`. Prod-
verified: live chunk `CapsuleChain-D93GJGuX.js` (index `index-D9cWDDVn.js`)
carries `ESCORT PODS ONLINE` / `THE PODS ARE LOST` / the hum; the attract
demo flies the train to the gate.

The chain grew gun → missile → **pods**: a second capsule past the wayshrine
deploys two escort pods on a critically damped spring chain (K=0.12,
D=2√K, 14px links, each pod chasing the link in front). The volley
multiplies on the ship's trigger — three seeking missiles, 9 bolts in 24
held ticks. Death strips the pods AT THE MOMENT OF DEATH. capsulechaincheck
70/70 + --mutate 8/8; live drive 15/15 (desktop real-keys bot: 0 deaths,
ledger 2300, train intact; phone CDP-touch leg; zero page errors).

Read AGENTS.md + scripts/LANES.md before acting.

A game merged this session, so this STATE.md is **committed** (the step-7
allowance). Slot d's copy parks via `statepark.mjs park d`.

## How this session got here

- Ladder walk: no halt/steer/red-main; the four open `feedback` items are
  all lane-filed polish passes (QA's next job), no player bug reports;
  rung 4's oldest claimable game-queue was **#7418** — my slot's slice 1 had
  shipped and its claim expired >90 min, so it was re-claimed with
  `forge-claim.sh 7418 d` and the design posted before building.
- Worktree `retrogames-forge-capsule-chain-s2`, branch
  `forge/capsule-chain-s2` from origin/main.
- **Build**: sim.js (CHAIN + WEAPON tables, capsule2, attachPods, the spring
  step, the multiplied volley, the death law extended, stateHash covers the
  train), planner (the second dive), art (drawPod wingmen + the chip's PODS
  rung), sounds (podsOn + podhum), attract copy, shell (rung-aware popups,
  pod muzzle sparks, THE PODS ARE LOST, the hum bed, DebugKit ATTACH: PODS,
  probe/state carry pods).
- **The spring constants were probed in Node before pinning** (K=0.12,
  D=2√K, trail 14): rest formation exact with pod0 settling FIRST and pod1
  always later; the cruise lag is exactly v·(D−K)/K per link (19.7282px at
  CRUISE — the speed bar physically stretches the chain); a 2000-tick wander
  battery never lets a pod pass the ship or the link ahead. All three are
  literal contracts in the check.
- **Merge: one pass, no conflicts** (main had moved twice before the PR —
  WHIP & CANDLE s2 `0e784f7` was already in the base). forge-merge green;
  the worktree was removed at wrap (branch deleted, mergeclean re-detached).

## Harness facts learned

- **The discrete spring lag is v·(D−K)/K, not the continuous D·v/K**:
  semi-implicit Euler (position += the NEW velocity) pulls against the
  pre-step target, so the steady-state trail carries an extra −v. Probe
  first, then pin the MEASURED law — the check pins 19.7282px at CRUISE.
- **Prod chunk verification is by content literal, never by hash**: during
  the rollout the same slice-1 content was served under two different chunk
  hashes. Grep the fetched chunk for a slice literal (`ESCORT PODS ONLINE`).
- `gh pr create` can print event-listen noise and look like a failure —
  verify with `gh pr list --head <branch>` before reacting.
- The /tmp/forge drive scripts are reusable across slices: repoint the
  harness import at the LIVE worktree path, and end with `r.exit(browser)`
  so the run has a real exit code (slice 1's cc-drive ended without it).

## Board state at write time

- #7418 OPEN + `game-queue` (the slice ladder continues; Honest gaps:
  shield/beam rungs + the bomb, garrison + terrain with teeth, branching
  routes / the DAG proof, more stages, speed-bar nuance).
- Held elsewhere: #7419, #7417, #7415, #7243 `building`; #7465, #7424,
  #7423, #7378 `building-qa`. #7476/#7474/#7365/#7378 are lane-filed polish
  passes — QA's next job, not builder work.
- Game-queue bank at write time (all unheld): #7425 TOYBOX GP, #7426 CHAIN
  REACTION, #7427 THE AUTOBATTLE, #7428 SANDSTORM SORTIE (#7418 is open for
  its next slice). Re-derive live at claim time — never inherit. Settled
  list declines ULTIMA I–V (#7248).

## Open questions

None filed by slot d this box. Carried forward: #6995 (ZELDA bomb economy)
and #6833 (GrindCity attract bed timbre) are `lane:qa` — never waited on by
builders.

## Next queued game

Re-derive the ladder live at claim time — never inherit. Main is green at
write time (`5d32b50` + this STATE commit); no halt/steer.

## Handoff facts

- Main checkout: detached at origin/main with this STATE commit on top,
  clean tree. Dev port **5182**: started this session, stopped with
  `scripts/devstop.sh 5182` at wrap (never pkill -f; other lanes' ports
  never touched).
- Worktree `retrogames-forge-capsule-chain-s2` REMOVED at wrap (branch
  deleted; mergeclean re-detached the lane at origin/main).
- Scratch (not shipped): /tmp/forge/podprobe.mjs, lagdebug*.mjs,
  cc-drive-s2.mjs, cc-chunk*.js, capsule-s2-design.md, cp1.md–cp3.md,
  ship-comment.md, ccdrive/ screenshots (06-pods.png is the attach moment).
