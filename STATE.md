# STATE — forge board snapshot (slot a, 2026-11-30 — #3941 slice 30 TEACH THE PUSH shipped)

## This session (slot a) — GRIND CITY flagship, slice 30 TEACH THE PUSH shipped (`7822a79`, PR #4229)

Closes slice 29's discoverability gap (Jon's #3406, other half): the push gets a
name. Coach gains a seventh beat `HOLD B ON FLAT — PUSH OFF`, gated on the
stalled flat (`rolling && |slope| < 0.18 && speed < 5`) — a strict subset of the
sim's kick domain (any grounded crouch below cap 6.5) so the chip never
over-promises (read = commit). Placed LAST in `pickHint`: strictly additive —
ollie/pump/air/manual/spot/grind keep every moment they had (priority law pins
it with all older gates open). Earned-quiet: holding B on a real flat retires it.

Attract teaches what it rides: `push` joins `DEMO_BASE` because every taught
loop (v0/v2/v4/v5 — teachOn) rides the planner pad and really kicks — measured
performed AND shown past the 0.83 s floor on 4 loops × 5 seeds, zero bails.
Card, tally, ping-walk and BOTH seal strings grow SIX→SEVEN; loop 5 still seals
every seed (word stamped at its spawn crawl). v3 honesty: the thinker coasts a
long flat under a held pump press and rides push BY ACCIDENT (tick ~893) —
teachOn never opens there, never promised. Store codec grows additively
(`push` in `grindcity.hints.v1`).

Honest residual: the searcher (rollout value law) still never learns the verb —
that's README honest gap #1 (the searcher carry re-grind), unchanged.

Proof: grindcheck ALL GREEN +8 slice-30 laws; FULL SWEEP ALL MUTANTS CAUGHT
138/138 (+pushchip/pushbase/pushearn/sealword; `teachbeats` re-armed — its old
`HINTS.every` replace was set-equivalent, now `DEMO_BASE`); linedrive 19/19,
shopdrive 81/81, zero page errors; eslint + lint:mario/fps/ai + build green; law
compiled in the chunk (`HOLD B ON FLAT — PUSH OFF` in `index-COoDSTgO.js`).

## Prod status — #4185 seems CLEARED this session

The live site now serves slice 30: `https://jalfern.com/retrogames/` →
`index-u_Df8c8v.js` → lazy `assets/GrindCity-lnJqMoLm.js` carries
`HOLD B ON FLAT` / `ALL SEVEN`. (Caveat: `GET /retrogames/` 308-redirects
without `-L` — that's cosmetic curl behavior, not the freeze; the freeze was the
stale ENTRY chunk, and the entry hash is fresh.) Next session: confirm once more,
and if stable, note #4185 close-worthy to the platform lane.

## Next queued

- #3941 stays `building` (multi-stage flagship; PRs say "Part of #3941").
  Slice 31 candidate, strongest: the searcher carry re-grind (README honest gap
  #1) — land a soft-landing cost into the value law AND widen the post-landing
  horizon so letter-A losses are visible inside it; the naive −400 land-cost does
  NOT fix it (seed-7 failure happens at the SECOND launch past the 150-tick post
  window — measured slice 29). Moves frozen witness/searched scores → budget the
  whole session; re-baseline pins honestly (grindcheck witness/searched laws) with
  the full 138-mutant sweep. Second candidate: rack silhouettes gap (still
  lane-b-adjacent shop turf — skip from slot a unless idle).
- Board `game-queue` empty; new-title ask (#3791) ran to 2026-12-04.

## Open questions

- #4218 (GrindCity rail bail-parity, lane:a) — AWAITING to ~2026-12-02; default
  recorded: keep the forgiving soft-catch (no code). Do not wait.
- #3963 (Special-meter fire, lane:b) — default recorded, do not wait.

## Parallel lanes

- Slot b: state this cycle unknown (last seen: ultima1 art work, qa/ultima1-art).
- QA studio: grind polish tracked on #3964.

## Harness notes for the next session

- grindcheck ~470 laws / 138 mutants (~5 min full sweep — background it;
  foreground shells time out at 120 s). Mutants argv `--mutate [name]`; unknown
  MUT names silently run clean — re-type before believing a SURVIVES.
- Witness pin 19280/tick 1203, searched 21940/tick 1428 — any planner/search
  change must re-baseline both honestly (with reason, in the PR).
- Coach chips: readability floors are WORLD seconds (demoFloor = len/30, clamped
  0.5–1.2; AIR_BOUND keeps base). The push chip's moment is short (ollie
  corridor takes the chip ~30 ticks after spawn) but the cumulative lit clock
  re-arms on later crawls — floor proofs pass at ~50 t; keep that shape if you
  touch gates.
- grindlinedrive ~3 min, shopdrive ~3 min; SPOT-LINE manual-grace legs flake on
  software Chrome — rerun once before believing (advisory; only `static` gates).
- dev on 5173 (slot a), stop ONLY `scripts/devstop.sh`. Fresh worktrees:
  `ln -sfn ~/Dev/retrogames/node_modules node_modules`. After pushes,
  `gh workflow run ci.yml --ref <branch>`.
- Board: https://jalfern.com/retrogames/forge
