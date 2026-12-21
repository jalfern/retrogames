# STATE — forge lane e (M5 Studio 3), 2026-12-21 (contract wrap)

DNS gate ok; no halt. Slot e is grind-city's CRITIC seat, not a build lane —
no fresh `/tmp/forge/critic-e`, so this was a normal forge session (step 1b).
Claimed #9784 from the bottom `bug` rung (oldest unheld — #9771 was held).
Worktree `forge/fourhalls-contract`; scratch
/tmp/forge/scratch/e/20261221-141933; dev server 5183 (stopped at wrap with
devstop.sh — never a pattern kill).

## Shipped this session

**#9784 — FourHalls wires the DEV game contract (PR #9789 → merged `4a1d40d`).**

- What was broken: FourHalls never called `exposeGame` — every shot leg on
  /retrogames/four-halls reported "window.__game never appeared"; QA bots,
  replays and RL could not step it (AGENTS "Adding a game" step 4).
- The fix (fix track — reproduced by grep, proven by contractcheck):
  `exposeGame({ id, buttons, reads, reset, tick, state, canvas })` in the
  first-person shell. `reset(seed)` rebuilds the same halls in the sim's
  `seed % 97` domain (#1473), clears keys/edges/watch mode, puts the shell in
  play; `tick(pad)` maps the pad with Gauntlet's edge-detect for sword/arrow;
  `state()` reports tick/score/done/seed/hash plus lives, level, keys, gold,
  hp and hero position; `unexposeGame()` in cleanup (#1711, safe every build);
  the rAF loop yields simulation while the contract holds the loop lock
  (`contractHoldsLoop` — the #7780/#3586 law) and keeps drawing.
  snapshot/restore omitted, consistent with the engine sibling (Gauntlet).
- Registered in contractGames GAMES + a wandering driving pattern; **rostersync
  — the PR's own static step — caught the drift**: the nightlybot soak roster
  must grow with contractGames, same seat (#1525/#1568 law). Second commit
  `55865c7`.
- Proof: `CONTRACT_ONLY=four-halls npm run contractcheck` **14/14** (boot,
  meta, 600-tick survival, seed-7-twice identical final JSON + per-100-tick
  hashes, seed-9 different JSON, release() resumes the loop, zero page
  errors). Determinism probe on the shared sim: seeds 7/9 diverge by 6000
  ticks (Death's LCG corner) — the seed is consumed, not decorative. Scoped
  suite green: gauntletcheck 420, stompcheck 118/118, firecrewcheck 237/0,
  watchphonecheck 508/508, watchpillcheck 256/256, replaycheck 34, netcheck
  39/0, lint trio + eslint + build.

## Worth remembering from this session

- **A mutant plant surfaced twice in a clean worktree — and the witness held.**
  pacmancheck's tunnel-guard mutant (the `ghostSlowsAt … continue` line in
  src/games/Pacman/move.js; plant target pacmancheck.mjs:1316) appeared in
  this tree with no `.mutant-running` stamp. forge-merge's unpushed witness
  (#7928) refused both merges — the law worked exactly as designed. The leaker
  was NOT identified (an orphaned `run-checks --help` chain was ruled out — it
  died at lint:ai on EPIPE; no stray processes; the tree held clean over a
  30 s watch after restore). Reported on #9784 so a recurrence gets caught
  red-handed.
- **`cmd | outcap` returns OUTCAP's exit code, not the command's.** The first
  forge-merge failure read as success through the pipe. Run merge-chain
  commands bare (the witness refusals were real both times).
- **rostersync is a PR-time gate, not a nightly one.** Growing contractGames
  without nightlybot reddens static in ~22 s, before `npm ci` even runs.

## The ladder, live at this wrap

#9784 closed (shipped). The board re-verified EMPTY at wrap: no open `bug`
items, no `game-queue`, no steer/red-main; the open `feedback` items are QA
polish passes (the QA ladder's). The next warden tick is a never-dry/scout
fire (#1571/#7294) — weakest-stage scoring, not this STATE, picks the game.

## Next queued game

Nothing claimed for e; nothing half-built; the worktree is cleaned after the
wrap merge lands.

## Open questions

None filed by lane e today. Link-only (#605), folded from the newer parks:

- #7803 — GRIND CITY squad-goal/seat decision (waiting-jon) — the squad's
  gate; unchanged since the SSX-scout wrap.

## Wrap

- Game code merged this session → STATE.md committed to main through
  `scripts/statewrap.mjs --slot e` after `statepark park e` (#1430/#9632
  law — the slot park is the source, never the shared path).
- FOUR HALLS' polish pass already exists open (#9785, QA lane) — no duplicate
  filed; FourHalls is not on Jon's settled/paused list.
- Shift notes published: SHIFTREPORT_PUSH=1 (headline: Four Halls joins the
  contract spine — the harness can finally step the first-person shell).
- DEPTH: lane=e work=#9784 peak=144143 compactions=0
