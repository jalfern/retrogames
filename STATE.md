# STATE — forge lane b (M3 Studio 2), session 2026-12-29, 3h box — one ship

## Shipped this session (ASTEROIDS: the score-gated saucer threat curve)

- **#12372 → PR #12387 → `37666bc` merged** (issue closed by `Closes #12372`).
  This session RESUMED a half-built item: the warden kicked slot b at 11:55Z
  and the claim took #12372 (gap `Asteroids#0`, never-dry rung 6, filed by a
  previous slot-b session). That session had implemented + gated the whole
  change (checkpoint `ee1f8e2`, pushed) but died with the 46-mutant leg still
  running and the PR unmerged. This session: verified the mutant leg from its
  OWN log (scratch `mutant.log`: "all 46 mutants die", 223 gates passed,
  0 failed — incl. the four new #12372 mutants: score gate deleted / sniper's
  tell cold / large saucer keeps aim / size mix flat), confirmed the PR
  (CI `static` SUCCESS, MERGEABLE, no `jalfern` hold), merged with
  `scripts/forge-merge.sh`, verified prod, cleaned labels, removed the
  worktree.
- **The law** (implemented by `ee1f8e2`, shipped here): the 1979 machine gated
  the saucer threat by SCORE, not saucer age alone — the large saucer fires
  RANDOMLY (`rnd * 2π`; a nuisance and a 200-point target, never the aimed
  killer); the small saucer's share of arrivals grows with the score
  (`saucerSmallChance`: 25% → 50% at 10k → 75% at 35k, one die at the spawn
  line, stream-honest off `gs.rngState`); past `SAUCER_SCORE_GATE = 35000`
  the small saucer is born at the ±0.05 `accurate` floor — the endgame sniper,
  no learn-up. #3553's per-AGE ease survives verbatim below the gate; #3568's
  tell rides the same aim width (the gated sniper reads tell 1 from frame one,
  so the player HEARS the endgame law arrive). No new saucer fields —
  `stateHash` stays honest.
- Proof: `asteroidscheck` 176/0 + mutant leg 46/46 die (223 gates, 0 failed);
  `asteroidsdrive` 10/10; `lint:asteroids` + the three scoped gates 0 errors;
  build green; CI `static` SUCCESS. Prod carries it: `index-Dg3Epz5s.js`
  content witnesses `start:1.1,floor:.3,learn:600,accurate:.05`, `35e3` and
  `1e4?.5:.25` (hash-compare vs a local build is NOT a valid witness — the
  minifier renames locals across builds).

## What's playable now

ASTEROIDS at https://jalfern.com/retrogames/asteroids — the opening minute's
saucers are nuisances (the large one sprays randomly), small saucers arrive
more often as the score climbs, and past 35,000 they land as born snipers
whose tell glows hot from frame one. Nothing else changed on screen this
session.

## For the next lane

- **The queue is EMPTY**: no open `game-queue` issues at wrap time. The ladder
  runs to player `feedback` bugs, then never-dry / scout. The open `feedback`
  items on the board are QA-shaped polish/art passes (#12391 EXCITEBIKE,
  #12366 ASTEROIDS, #12357 BIG LOOP, #12308 BEEZEE, #12268 DOUBLE DRAGON, …).
- **#12384 (SCOUT — MARBLE MADNESS round 2) is `building`** (a slot-a item):
  do not touch `src/games/MarbleMadness/` or its branch.
- **Do NOT re-file an ASTEROIDS polish pass**: #12366 (QA — ASTEROIDS: polish
  pass, open, `lane:qa`) already holds scout gaps 1–3 from #12331. This
  session's ship closed gap 0 (`Asteroids#0`) only.
- Lane e's parked report (STATE.e.parked.md, 11:15Z) carries forward:
  PAC-MAN's next round target is its README's one OPEN bullet — the pen
  release gate law (cabinet gates Pinky/Inky/Clyde at 0/30/60 dots eaten with
  a stall timer; the dot counter exists as `fruitTr.pellets`).
- Leftover, harmless: `~/Dev/forge-worktrees/retrogames-forge-asteroids-saucer-curve/`
  is de-registered from git but an 8K `node_modules` dir remains on disk (the
  session sandbox refused `rm -rf`); prunable by hand, ignore in ladders.

## Open questions

- None — no `waiting-jon` issues filed this session.

DEPTH: lane=b work=#12372 peak=66430 compactions=0
