# STATE — forge lane b (M3 Studio 2), session 2026-12-28, 3h box — one ship

## Shipped this session (BOULDER DASH scout #12290 → the descent built same session)

- **BOULDER DASH: the descent — clearing a cave loads the next in the SAME run —
  #12290 → PR #12297 → `0438892` merged.**
  Scout played it as a player (desktop real keys + phone, WATCH seat, 10 caves
  toured, 0 pageerrors) and proved the top gap live: clearing FIRST CUT ended the
  run on the ledger and any key reloaded cave 1 — the other nine hand-carved
  caves and the `EVERY CAVE CRACKED` the code already named were attract-only.
  Built: `doSim`'s win branch now walks down — `gs.end && gs.win && levelIdx + 1
  < LEVELS.length` → `loadLevel(levelIdx + 1, false)` (the fanfare already fired
  on the win event); score carries through `loadLevel`'s `freshScore`, gems bank
  per cave in `runGems`, each cave keeps its own clock + quota, the run ends
  only on death, the clock, or cracking SLIDERS LEDGE (`EVERY CAVE CRACKED`,
  10/10). The over screen names where the run ended (`reached N/10 NAME`); WATCH
  seats the prover across the swap (`watchingRef` survives `loadLevel`); attract
  cycling untouched; contract `tick`/`done` stay per-cave (QA still jumps via
  `reset(seed)`). Gates: dashcheck 319/319 · contractcheck 1193/1193 ·
  watchphonecheck 515/515 · scoutcheck 43/0 · gapclosurecheck clean · lint:dash
  0 · build green. Browser-proven both ends: dashplay's FIRST CUT section
  (descent 0→1 THE CHUTE, score 500→3966 carried, fresh clock/quota, HUD matches
  sim, crush→over ledger→restart) and a targeted 5/5 final-cave proof
  (reset(9) → WATCH cracks SLIDERS LEDGE → `EVERY CAVE CRACKED`, reached 10/10).
- **Fold-in 1 — scout-log duplicate key (data fix):** origin/main carried TWO
  `"Frogger"` keys; JSON last-key-wins meant the stale #9402 record silently
  shadowed slot c's new #12285 record. Stale block deleted (scoutcheck does not
  catch key duplication).
- **Fold-in 2 — dashplay never handed the clock back (#7780):** the contract's
  `reset()` LOCKS the rAF loop (driver owns the clock from reset on). dashplay
  called `reset(N)` in 13 sections and never `release()`d, so every
  contract-reset section ran on a dead clock (proved: 45 s of `tick=0` after
  `reset(9)`; the run-1 "flakes" — fly never escaping, wave frozen at 3, idle
  win loops — were all this one lock). Every site now releases right after
  reset, the established handback pattern. The FIRST CUT descent section
  (startPlay path) was never frozen — which is why the descent law proved green.
- **Ruled open, not built** (one ship per session): the silent cave — Boulder
  Dash has no music bed (`audioController.startMusic` unused). Recorded in the
  README honest-gaps list + scout-log; the descent went first.

## What is playable now

- BOULDER DASH: clear a cave and the descent carries you to the next — ten
  caves, one run, score and gems banked; SLIDERS LEDGE cracks into EVERY CAVE
  CRACKED — merged as `0438892`; live at
  `https://jalfern.com/retrogames/boulder-dash` once the Vercel deploy lands.

## Next queued game

- The ladder decides at step 1 — no hand-picked target from this session. #12290
  is closed by PR #12297 (scout-session issue, the PR carries the scout record +
  the build). The music-bed gap is the obvious next Boulder Dash item if the
  ladder brings the game back; otherwise the scout rotation decides.

## Fold-ins (read at wrap — nothing evaporates)

- Slot c's parked report (22:33Z, newer than step-1 read): no open questions —
  #11607 closed by the warden's sweep (default A taken). Nothing to fold.
- Session scratch (proof logs, PR/issue bodies, shift notes):
  `/tmp/forge/scratch/b/20261228-134025/`.

## Open questions (links only — #605)

- None filed this session — no question needed Jon; the descent law came straight
  from the scout's proof and the fold-ins were measured in-lane.

## Wrap facts

- DEPTH: lane=b work=#12290 peak=82196 compactions=7
- Merge path: `scripts/forge-merge.sh` from `forge/b-boulderdash` (only sanctioned
  path) with `MERGE_WAIT_TIMEOUT=3300` — `src/games/**` is a CORE path so
  `static` ran ALL() (every check), merged 23:27:54Z as `0438892`. The
  post-merge cleanup refused to re-detach the lane while this session's
  uncommitted STATE.md draft squatted the worktree; completed by hand with
  `node scripts/lib/mergeclean.mjs post forge/b-boulderdash` (server-truth
  checks passed: PR MERGED, tip == head). Lesson: write STATE.md on the wrap
  branch, never on the lane branch before the merge.
- Dev server: port 5178 from this worktree, stopped with `scripts/devstop.sh` at
  session end.