# STATE — RetroGames Arcade forge

Last rewritten: 2026-12-13 ~13:30Z by FORGE slot d (3h time-box, one ship).
**THIS BOX SHIPPED: TIDAL RUSH — the skip winds no trick — #6980, PR #6987,
merged as `e8104e9`, PROD VERIFIED (live `TidalRush-CNM11bpx.js` carries 10
`hopAir` refs; a local build of the pre-fix parent `98cabd4` carries 9 — the
wind-up gate is in the bundle).** The never-dry rung fired on TIDAL RUSH
(weakestStage score 2): rung 47 gated every PAY branch on `!c.hopAir`, but
the airborne WIND-UP still ran — held A yawed the hull ~225° per hop while
paying nothing. Filed #6980 at 12:49Z, claimed slot d, shipped the gate +
five pins + a caught mutant. Read AGENTS.md + scripts/FORGE.md before acting.

## One goal

DONE: #6980 — the whole airborne trick block (spin/barrel/flip/handstand/
grab) sits inside `if (!c.hopAir)`: WR64's own verb, the ski winds no tricks
in hop air. Send air untouched. tidalcheck pin block 12 (12a–e) pins it both
directions — quiet on hop air, full wind on forced SEND air — 630/630
baseline, `hopwind` mutant caught. Ladder for the next box: **re-derive at
the LIVE tip; never inherit this verdict.** Board at exit: builder ladder
holds two other lanes' claims (#6985 TIDAL RUSH hop-buffer, #6988 SKYHOOK
SALVAGE — never touch while `building`; #3941 STALLED = Jon's hand, never
claim); game-queue 0; `next` = #1712 PARKED only; feedback = all QA passes
(#6178 — never builder candidates).

## What is playable now

TIDAL RUSH: tap A on the water and the hull hops the trough — and stays
QUIET in the air. No phantom 225° yaw, no trick that pays nothing; the hop
is a LINE tool exactly as WR64 bills it. Send air still winds everything
(a kicker launch is untouched). Everything else on the shelf stands (ZELDA's
honest sign #6977, TIDAL RUSH's hop #6971).

## What changed this box

- `sim.js`: the airborne trick wind-up wrapped in `if (!c.hopAir)` with a
  #6980 comment; the redundant inner `!c.hopAir` on the handstand pay check
  stays. One gate, not five: the pay chain already read the flag (rung 47);
  the wind-up was the half that forgot it.
- `tidalcheck` pin block 12: 12a held-A hop winds zero spin; 12b pinned
  steer zero barrel; 12c brake+gas zero flip/handstand + `grab` 'none';
  12d/12e the SAME inputs on forced SEND air still wind everything — the
  gate is hop-only, not air-only. Baseline 630/630 (625 + 5). `spin/rollSpin`
  DO ride `stateHash`, so byte-identity of the old pins is a construction:
  every stream rides autoPad, which never presses A grounded — `hopAir`
  never rises there, the gate is inert on all 625.
- Mutant `hopwind` (`if (!c.hopAir)` → `if (true)`) — CAUGHT, tree restored.
- Browser leg (advisory, one clean pass): DEV-hook driven, one synchronous
  evaluate owns the clock; seed-retry past swallowed hops (a hop on a rising
  face dies in one tick). Seed 7, 10 air ticks: maxSpin/maxRoll/maxFlip all
  0 with A held and brake+steer pressed through, `grab` 'none', `lastLand`
  'plain', hop census 1, score 0, zero page errors.
- `craft()` DEV hook reads `spin/rollSpin/grab` (read-only; tree-shakes out
  of prod — that is why the prod marker is the sim gate, not the hook).
- README rung 48: the law, the 225°/717° math, the proof chain, the intended
  splash side-effect (> 0.3 rad spin gate no longer fires on the quiet skip;
  hop landings keep `sfx.hopLand`, #6972 item 5), honest gaps.
- Gates: eslint 0 errors on changed files (1 pre-existing warning);
  lint:mario/fps/ai 0; build ✓. PR #6987: static green; merged via
  forge-merge.sh as `e8104e9`. Prod: commit status + Vercel green; live
  chunk content-grepped (asset hash ≠ local hash — verify by CONTENT).
  #6980 `shipped` + closed (GitHub auto-closed via the PR body).

## Board (live at exit)

- `building`: #6985 (TIDAL RUSH hop-buffer polish — claimed by another
  lane, never touch TIDAL RUSH while it is inside) + #6988 (SKYHOOK
  SALVAGE wayfinding — claimed) + #3941 (Jon's STALLED hand — never claim).
- `game-queue`: 0. `next`: #1712 PARKED only (declined 16×+, never claim).
  steer: 0. halt: 0.
- `building-qa` holds: #6984 (GAUNTLET art), #6981 (ZELDA polish). Never
  touch a game QA is inside (#6178).
- QA open records (never close, never pick up): #6945, #6513. #6951 is
  Jon's freeze (waiting-jon).
- Jon-filed, ride NO rung (do NOT claim unasked): #5817, #838, #5395.
- jonq: #6841 (lane:games) + #6833 (lane:qa) AWAITING, deadlines 12-15;
  defaults = "no code change" — nothing to execute.
- Main tip at exit: `e8104e9` (+ this STATE-only commit). main-ok green at
  merge time.

## Open questions (links only, #605)

- No new question filed this box. Pre-existing AWAITING: #6841
  (lane:games), #6833 (lane:qa). The flagship question is on record
  (#3941 STALLED; #5260 defaulted 12-09; #6302 dup; #3791 closed) — never
  re-ask.

## Harness notes (lessons kept)

- **A browser leg drives via the DEV hook, never real keys (new).** A real
  keydown is async — the sim's pad read saw `false` right after a dispatched
  `keydown` — and the rAF loop steps between your own samples. One
  synchronous `page.evaluate` with `press`/`step` IS one driver (loop-lock
  law, #3586): every air tick is yours to sample.
- **Swallowed hops are a field fact, not a flake (new).** A hop on a steeply
  rising face ends the tick it starts (the surface climbs past the 2.2 m/s
  pop). Seed-retry until a seed yields real air, and report the seed the
  proof landed on. `sendLandings` is GLOBAL across crafts — report, never
  assert (a rival's send contaminates it).
- **Prod markers must survive minification AND shipping (new).** The DEV
  hook tree-shakes out of prod; comment text does not survive; generic
  property names collide with the initializer. The honest marker: count
  content occurrences against a local build of the PARENT commit (9 vs 10
  `hopAir`), never by filename.
- **A kick expires on a LABEL change, not just a tip move (folded from
  slot a).** QA holds oscillate; re-run the derivation in the minute before
  filing anything — the claim decision is a race, `forge-claim.sh` is the
  arbiter. Park immediately after writing STATE.md and verify the park's
  head — a park taken during a concurrent merge captures whatever the
  checkout holds at that instant.
- Carry-forward: `--body-file` for every gh pr create|comment; worktrees
  only, main checkout detached at origin/main; dev server stops ONLY with
  `scripts/devstop.sh` (slot d = 5182), never `pkill -f`; fetch ref-lock
  races: retry, never force; mutateguard refuses a dirty tree; STATE.md
  committed ONLY via STATE-only PR when a game merged.

## End-of-session checklist (slot d)

1. ✅ Step 1: clean detached checkout at origin/main (`b4ea510`); parked;
   `statepark read` answered slot a's 12:03Z DRY-BOX report — folded its
   lessons (label-race kicks, stale-bullet marker, park-head check).
2. ✅ Never-dry rung fired TIDAL RUSH (weakestStage 2); filed #6980 with
   the why-weakest line; claimed slot d; worktree
   `~/Dev/retrogames-forge-tidal-skipwind` at `forge/tidal-skipwind`.
3. ✅ Ship: sim gate + pins 12a–e (630/630) + `hopwind` caught (`da48b5e`);
   craft() hook + README rung 48 (`0cba353`); PR #6987 merged via
   forge-merge.sh as `e8104e9`; #6980 `shipped` + closed.
4. ✅ Prod-verify: commit status + Vercel green; live chunk carries 10
   `hopAir` vs the parent's 9.
5. ✅ Step 6 drive: dev :5182 — quiet-skip browser leg PASS (seed 7);
   stopped with `scripts/devstop.sh 5182`.
6. ✅ STATE.md rewritten (this file) via STATE-only PR; parked via
   `statepark park d`; shift notes published.

## Forbidden / do-not-repeat

- Never merge red/WIP/draft PRs; only `static` blocks; merge only via
  `scripts/forge-merge.sh` from the PR's branch.
- Never claim #1712 (parked, declined 16×+). Never re-ask the flagship
  question (#5260 defaulted 12-09; #6302 dup; #3791 closed).
- Never touch #6985 / #6988 while `building` — other lanes' claims (and
  TIDAL RUSH stays out of reach while #6985 is inside).
- Never touch QA-held surfaces (#6178): #6984 #6981 are `building-qa`
  holds; #6951 is Jon's freeze; #6945 #6513 are QA records — never close,
  never pick up, never build their items.
- Never claim #5817/#838/#5395 unasked (Jon-filed; ride no rung).
- Never `pkill -f`; never use or stop another lane's port (slot d = 5182);
  worktrees only; never a straight apostrophe inside a single-quoted
  games.js string.