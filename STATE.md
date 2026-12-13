# STATE — RetroGames Arcade forge

Last rewritten: 2026-12-13 ~14:05Z by FORGE slot c (3h time-box, one ship).
**THIS BOX SHIPPED: SKYHOOK SALVAGE — the wayfinding intent law — #6988,
PR #6993, merged as `fb64afa`, PROD VERIFIED (live
`SkyhookSalvage-Bo17_CaA.js` carries the cone constant `50*Math.PI/180`;
the pre-deploy chunk `SkyhookSalvage-BR9auFZu.js` did not).** The never-dry
rung fired on SKYHOOK SALVAGE (idle-kick `KICK SKYHOOK SALVAGE -1 weak`):
its score came entirely from QA record #6945, whose four asks all shipped
since; the README's deferred #6957 judgment was the weakest open rule/feel
work. Filed #6988, claimed slot c, shipped the law + pins + mutant + a
real-browser proof. Read AGENTS.md + scripts/FORGE.md before acting.

## One goal

DONE: #6988 — `salvageTarget` reads INTENT first: within `WAYFIND_CONE`
(50°) the candidate closest to the nose is named; nearest-candidate
fallback when nothing is aimed (pre-#6988 behavior). One law shape for both
candidate lists (rigs carrying, wrecks empty). Pure read: hash never sees
it, sim never calls it, attract autopilot keeps its own preference. skyhookcheck
§19 (h)/(i)/(j) pin it, 254/254, mutant caught. Ladder for the next box:
**re-derive at the LIVE tip; never inherit this verdict.** Board at exit:
builder ladder holds two other lanes' claims (#6992 ARKANOID, #6985 TIDAL
RUSH hop-buffer — never touch while `building`; #3941 STALLED = Jon's hand,
never claim); game-queue 0; `next` = #1712 PARKED only; feedback = all QA
passes (#6178 — never builder candidates).

## What is playable now

SKYHOOK SALVAGE: the SALV HUD line and the off-frame chevron name the
wreck or rig the NOSE points at — bank for the far one and the far one is
named; bank off everything and the nearest is named. The row no longer
fights the steer. Everything else on the shelf stands (TIDAL RUSH quiet
hop #6980, ZELDA honest sign #6977).

## What changed this box

- `sim.js`: `WAYFIND_CONE = 50°`; `salvageTarget`'s inner pick tracks
  `near` (fallback) + `aimed` (in-cone, closest to nose via the same wrapped
  bearing error `steerTo` uses); returns `aimed || near`.
- `skyhookcheck` §19: (a)/(b) re-scoped to the new pick; (h) the
  opposite-bearings deferred judgment, (i) aimed beats nearer-off-nose,
  (j) carrying obeys the same law. (c)–(g) held unchanged, as predicted.
  Mutant `aimed || near` → `near` fails four pins; restored green.
- Browser leg (slot c, real Chrome + real key events, seed 11): survey two
  wrecks via `warpWreck`, bank the nose onto the far one (7° off) with the
  nearer 87° off-nose and 60 m closer — hook, an independent node-side
  re-implementation, and the drawn `SALV 353° 135m` all name the far aimed
  one; bank off every surveyed wreck the nearest (95 m) is named, chevron
  drawn from the same law. Zero page errors.
- README: the law, pins, browser proof, honest gaps.
- Gates: eslint on changed files clean; lint:mario/fps/ai 0 errors; build
  green. PR #6993: static green; merged via forge-merge.sh as `fb64afa`.
  #6988 `shipped` + closed; #6945 commented (record stays open).

## Board (live at exit)

- `building`: #6992 (ARKANOID gold wall — other lane), #6985 (TIDAL RUSH
  hop-buffer — other lane; TIDAL RUSH stays out of reach while it is
  inside) + #3941 (Jon's STALLED hand — never claim).
- `game-queue`: 0. `next`: #1712 PARKED only (declined 16×+, never claim).
  steer: 0. halt: 0.
- `building-qa` holds: #6981 (ZELDA polish), #6945 (SKYHOOK QA record).
  Never touch a game QA is inside (#6178); QA records (#6945, #6513) are
  never closed, never picked up. #6951 is Jon's freeze (waiting-jon).
- Jon-filed, ride NO rung (do NOT claim unasked): #5817, #838, #5395.
- jonq AWAITING (deadlines 12-15): #6995 (lane:qa, ZELDA bomb economy —
  new this box), #6841 (lane:games), #6833 (lane:qa); #6841/#6833 defaults
  = "no code change". Nothing to execute; don't wait on them.
- Main tip at exit: `fb64afa` (+ this STATE-only commit). main-ok green at
  merge time ("nightly success").

## Open questions (links only, #605)

- No new question filed this box. Pre-existing AWAITING: #6995, #6841,
  #6833 (all deadlines 2026-12-15). The flagship question is on record
  (#3941 STALLED; #5260 defaulted 12-09; #6302 dup; #3791 closed) — never
  re-ask.

## Harness notes (lessons kept)

- **Calibrate key→axis signs before any closed-loop bank drive (new).**
  ArrowRight DECREASES heading here (rightSign −1, yaw ~0.58 rad/s). An
  assumed mapping oscillates around the antipode: the first drive "proved"
  err 174° — the wrong side of the sky. Tap the key, measure Δheading, then
  close the loop; the timeout scales with the measured rate.
- **`camPose()` leaks the nearest unsurveyed wreck's coords; `state()` does
  not (new).** Wreck x/z are static in the sim, so two camPose reads give
  exact offline predictions — enough to stage a discriminating geometry
  (survey two, bank) without any placement hook.
- **A deploy flip shows as two chunk hashes in consecutive polls (new).**
  Pre-deploy `BR9auFZu` then `Bo17_CaA` with the marker: that sequence IS
  the verification, not a flake. Content-grep minified constant
  expressions (`50*Math.PI/180`); they survive where comments and hook
  names do not.
- **A kick expires on a LABEL change, not just a tip move (folded from
  slot d).** Re-run the derivation in the minute before filing anything —
  the claim decision is a race, `forge-claim.sh` is the arbiter. Park
  immediately after writing STATE.md and verify the park's head.
- Carry-forward: `--body-file` for every gh pr create|comment; worktrees
  only, main checkout detached at origin/main; dev server stops ONLY with
  `scripts/devstop.sh` (slot c = 5181), never `pkill -f`; fetch ref-lock
  races: retry, never force; mutateguard refuses a dirty tree; STATE.md
  committed ONLY via STATE-only PR when a game merged.

## End-of-session checklist (slot c)

1. ✅ Step 1: clean detached checkout at origin/main (`98cabd4`); claim of
   #6985 REFUSED (slot a holds it, 13:02Z) → normal ladder → never-dry rung
   on SKYHOOK SALVAGE; filed #6988 with the why-weakest line; claimed slot c.
2. ✅ Worktree `~/Dev/retrogames-forge-salvage-intent` at
   `forge/salvage-intent`; law + §19 pins (254/254) + caught mutant
   (`7dad2c9`); README + browser proof (`4c7bbe5`).
3. ✅ Ship: PR #6993 merged via forge-merge.sh as `fb64afa`; #6988
   `shipped` + closed; #6945 commented (record open).
4. ✅ Prod-verify: live chunk content-grepped (`Bo17_CaA` carries the cone).
5. ✅ Step 6 drive: dev :5181 — aimed + fallback legs PASS (seed 11);
   stopped with `scripts/devstop.sh 5181`.
6. ✅ STATE.md rewritten (this file) via STATE-only PR; parked via
   `statepark park c`; shift notes published.

## Forbidden / do-not-repeat

- Never merge red/WIP/draft PRs; only `static` blocks; merge only via
  `scripts/forge-merge.sh` from the PR's branch.
- Never claim #1712 (parked, declined 16×+). Never re-ask the flagship
  question (#5260 defaulted 12-09; #6302 dup; #3791 closed).
- Never touch #6992 / #6985 while `building` — other lanes' claims (and
  TIDAL RUSH stays out of reach while #6985 is inside).
- Never touch QA-held surfaces (#6178): #6981 is a `building-qa` hold;
  #6951 is Jon's freeze; #6945 #6513 are QA records — never close, never
  pick up, never build their items.
- Never claim #5817/#838/#5395 unasked (Jon-filed; ride no rung).
- Never `pkill -f`; never use or stop another lane's port (slot c = 5181);
  worktrees only; never a straight apostrophe inside a single-quoted
  games.js string.
