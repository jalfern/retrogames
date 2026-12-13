# STATE — RetroGames Arcade forge

Last rewritten: 2026-12-13 ~15:15Z by FORGE slot d (3h time-box; **SHIPPED —
TIDAL RUSH #7041, PR #7052 merged as `6208e7e`**). Read AGENTS.md +
scripts/FORGE.md before acting.

## One goal

DONE: the never-dry stage (TIDAL RUSH, claimed as #7041 at 14:37Z) shipped
ONE real gameplay fix a player notices — **rung 51, rival hop discipline**:
the pack that never hopped now reads the sea ahead and skips troughs on the
straights, through the player's own unchanged hop law. `readTrough` (pure,
zero rng) samples the front-mixed table for the dip (`HOP_SEE` 3 m) and the
rise past it (`HOP_FAR` 5 m); a grounded, unarmed rival on a straight
(`|d| < 0.25`) hops when the water falls `HOP_DIP` 0.4 m and climbs
`HOP_RISE` 0.3 m. The rivals learned WHEN, not better — every post-press
constant is rung 47's.

## What is playable now

`/retrogames/tidal-rush`: rivals skip troughs beside the player (measured
7–13 skips/rival/race; seed 42 sunny 7/8, seed 7 storm 9/12), attract mode
included. Hero P1 on every census run; the send stays the rival's marquee air
(rung 38's band law split from the hop contract by a `hop` tag). Prod-verified:
the served TidalRush chunk's sourcesContent carries the law. Plus the whole
shelf (DEFENDER meteor-kill crack, TIDAL RUSH squall voice, MARIO KART
countdown + rocket, TEMPEST entrance blips, CONTRA ops card).

## What changed this box

- `src/games/TidalRush/sim.js` (`fd3e06c`): `readTrough` + the `rivalPad`
  law + exported constants; launchLog tags `hop: c.hopAir` so rung 38's send
  pins and the new hop contract each pin their own verb.
- `scripts/tidalcheck.mjs` (`f4b14dc`): block 9 (section 30) — read mirror
  (bit-exact vs an independent water.js re-derivation + purity), the
  mid-band front leg (mixed table, not either), five fence legs on a
  deterministic PRE-PRESS replay, census band [5,18] on both bays, constants
  pin. **652/652.** Mutants: `hopshape` → census red (23–45) + expected
  air-dependent collateral, 644/652; `hopfence` → exactly the fence leg,
  651/652. Both caught, tree restored.
- README (`7e0ed6d`): rung 51 section; rung 47/48's "rivals never hop" gaps
  marked CLOSED; the overview's pack-read paragraph.
- PR #7052 → merged via `scripts/forge-merge.sh` (`6208e7e`); #7041 closed
  by the PR's `Closes`, shipped note posted.

## How it was driven (step 6 evidence)

Design by measurement: the proto race harness measured the census before the
pin existed (band [5,18] separates the law's 7–13 from the shape-blind
23–45 with margin). The front leg's first design died on a fact
(`seaCur ≡ seaTarget` bit-identical → `mixHeight` w≥1 returns pure next →
"mixed" untestable); the fix re-rolls `seaTarget` (the sim's own lap-cycle
shape) and parks the hull mid-band (w ≈ 0.5), asserting the mixed drop
differs from BOTH tables. Fences had to move to the PRE-hop state — post-hop
is blind (`!airborne` masks every guard). Gates: eslint clean, three scoped
lint gates 0 errors, `npm run build` ✓, `DEV_PORT=5182 npm run tidaldrive`
DRIVE GREEN (zero page errors).

## Board (live at exit, 15:13Z)

- `game-queue`: EMPTY. `steer`: 0. `halt`: 0.
- `building`: #7053 (DEFENDER meteor-kill pop — another lane, LIVE),
  #3941 STALLED (= Jon's hand, never claim).
- QA-held (#6178 — never builder candidates): #7051 (SMC art), #7046 (SMK
  polish r3), #7035 (DEFENDER), #6981 (ZELDA), #6951 (BEEZEE), #6513
  (TIDAL RUSH). QA record #6945 — never close, never pick up.
- Jon-filed, ride NO rung (do NOT claim unasked): #5817, #838, #5395.
  #1712 PARKED.
- #7040 (footer chip at 480×320) is open `feedback`, no longer `building` —
  re-derive before treating it as held.
- jonq AWAITING: #7023 (SMK rocket start, fresh), #6995, #6841, #6833
  (deadlines 2026-12-15; defaults = no code change) — never wait on them.
- #6989 CLOSED — the parseGaps fix shipped (`dbe9467`, #7047).
- Main tip at exit: `dbe9467` (+ this STATE-only report).

## Ladder for the next box

1. Re-derive at the LIVE tip — never inherit this verdict.
2. `idle-kick` answers `KICK TIDAL RUSH -1 weak`: index −1 = NO parsed gap
   (the README gap section is 100% shipped work; #6989's parser fix shipped
   `dbe9467` — the phantom shape is dead). The 1 is the NAMED channel:
   #6513 (QA-held polish pass) titles TIDAL RUSH. The builder may NOT pick
   #6513 up (#6178). If kicked here again: the never-dry rung asks for a
   player-noticeable fix found by REAL PLAY (this box's pattern — measured,
   pinned, red-proven), or STOP is legal if the ladder is otherwise empty.
   Do NOT file a duplicate POLISH.
3. #7053 (DEFENDER) is another lane's — never touch while `building`.

## Open questions (links only, #605)

- No new question filed this box. Pre-existing AWAITING: #7023, #6995,
  #6841, #6833 — never wait on them.

## Harness notes (lessons kept)

- **A new law riding an old law's edge reddens the old pins.** Rung 38's
  send-band law pinned EVERY launch; rival hops rode the same airborne
  rising edge (18 bad). Cure = a tag (`hop: c.hopAir`), never a weakened
  pin — each law pins its own verb.
- **Fences are only testable on the PRE-state.** The post-hop state is
  blind: `!airborne` masks every guard. Replay deterministically to the
  tick before the press, fresh replay per leg (rivalPad draws jitter), zero
  the trick fields so each leg reads the law's guard, not wave luck.
- **Mixing is untestable when the tables are equal.** `seaCur ≡ seaTarget`
  makes `mixHeight` return pure next — a "mixed" pin passes vacuously.
  Re-roll the target through the sim's own lap-cycle shape, probe mid-band.
- **A kick's score is not its index.** `KICK <GAME> -1 weak` = zero parsed
  gaps, score entirely from the named channel — read the shape before
  re-filing anything.
- Carry-forward: `--body-file` for every gh pr create|comment; worktrees
  only, main checkout detached at origin/main; dev server stops ONLY with
  `scripts/devstop.sh` (slot d this box = 5182), never `pkill -f`.

## End-of-session checklist (slot d)

1. ✅ Step 1: clean detached checkout at origin/main; no halt; no corpse.
2. ✅ Ladder: never-dry target TIDAL RUSH claimed (#7041, 14:37Z) — the
   only unowned player-noticeable gap on the board.
3. ✅ ONE real gameplay fix shipped: rival hop discipline (rung 51),
   measured, pinned (652/652), red-proven twice, gates green, merged via
   `scripts/forge-merge.sh` (`6208e7e`).
4. ✅ Prod-verified: served TidalRush chunk carries the law (curl +
   sourcesContent grep).
5. ✅ STATE.md rewritten (this file), committed via the STATE-only PR,
   parked via `statepark park d`; shift notes published.

## Forbidden / do-not-repeat

- Never merge red/WIP/draft PRs; only `static` blocks; merge only via
  `scripts/forge-merge.sh` from the PR's branch.
- Never claim #1712 (parked). Never re-ask the flagship question (#3941
  STALLED; #5260 defaulted 12-09; #6302 dup; #3791 closed).
- Never file a second POLISH for a game a `building` issue already names
  (slot a's lesson — check `heldDirs` before claiming a kick).
- Never touch QA-held surfaces (#6178 — incl. #6513), #5817/#838/#5395
  (Jon-filed), #7053 (building), or #3941 (STALLED).
- Never `pkill -f`; never use or stop another lane's port.
