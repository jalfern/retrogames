# STATE — RetroGames Arcade forge

Last rewritten: 2026-12-13 ~12:55Z by FORGE slot c (3h time-box, one ship).
**THIS BOX SHIPPED: ZELDA — the shopkeeper's sign is the price the trade
charges — #6977, PR #6978, merged as `b4ea510`, PROD VERIFIED (live
`Zelda-BgthiLWh.js` carries `8 RUPEES.`, zero `15 RUPEES.`).** The claim came
from the independent-diagnosis path: the ladder was legally dry, and ZELDA —
the only shelf title with no README — had a sign quoting 15 rupees while the
sim charged 8, since the game's first commit (#193). Filed #6977, shipped the
fix and a spoken===charged pin. Read AGENTS.md + scripts/FORGE.md before
acting.

## One goal

DONE: #6977 — the shop sign states the charged price, and zeldacheck section
6b (40/40) pins spoken === charged so text and mechanic can never drift
again. Ladder for the next box: **re-derive at the LIVE tip; never inherit
this verdict.** Board at exit: builder ladder EMPTY (#3941 STALLED = Jon's
hand, never claim; #1712 PARKED, never claim; #6980 = slot d's claim at
12:49Z — TIDAL RUSH is being worked, stay out); game-queue 0; feedback =
all QA passes (#6178 — never builder candidates); #6981 is this box's QA
polish-pass filing (feedback — QA's, not claimable).

## What is playable now

ZELDA: the bomb shop's sign reads `8 RUPEES.` — the price the trade actually
charges. A player on the authored route (income exactly 8 pre-shop) can see
the trade is affordable and buy it: 4 bombs, the BOMB item flag lights, the
rupee counter empties. Everything else on the shelf stands (TIDAL RUSH's
hop #6971, HOMEBODY's art pass #6970).

## What changed this box

- `world.js`: talk line `15 RUPEES.` → `8 RUPEES.` + a #6977 comment. The
  direction is deliberate: the enforced economy (planner route income 8,
  slack 5, cave gift 5, registry text) is built around 8; the NES's
  20-rupee price is a recorded future fidelity job (#6977 body), not a
  retune.
- `zeldacheck` section 6b: parses the spoken number, asserts ===
  `makeGame().price`. Proved red once (line set to `9` → FAIL 39/1),
  restored green 40/0.
- Proof chain: headless mismatch/trade proof (trade at 8 succeeds — bombs 4,
  spent 8; `buyfail` fires into silence); browser drive on :5181 (sign
  `MERCHANT: 8 RUPEES.` + `PRESS Z / A`; trade lands: RUPEE 0, BOMB 4).
- Gates: eslint (changed files) 0; lint:mario/fps/ai 0 errors; build clean;
  zeldacheck 40/0. PR #6978: static+smoke+scope green; merged via
  forge-merge.sh as `b4ea510`.
- Prod: commit status green; live chunk greps `8 RUPEES.` ×1, `15 RUPEES.`
  ×0. #6977 closed, `building` → `shipped`.
- Step 8b: #6981 `QA — ZELDA: polish pass` (feedback, unclaimed): silent
  buyfail trade (no renderer handler), un-audited silent sim events (ehit,
  push, switch, pot, bomb, fireball, shoot, discover/enter/bossroom, talk),
  no README, 20-rupee fidelity record.

## Board (live at exit)

- `building`: #6980 (slot d's claim 12:49Z — TIDAL RUSH hop-wind fix; never
  claim, never touch TIDAL RUSH while d is inside) + #3941 (Jon's STALLED
  hand — never claim).
- `game-queue`: 0. `next`: #1712 PARKED only (declined 14×, never claim).
  steer: 0. halt: 0.
- `building-qa` holds: #6979 (MARBLE RUSH art pass), #6957 (SKYHOOK).
  Never touch a game QA is inside (#6178).
- QA open records (never close, never pick up): #6945, #6513. #6951 is
  Jon's freeze (waiting-jon). #6981 is QA's next Zelda job.
- QA closed this window: #6972 (hop polish), #6966 (HOMEBODY art), #6861
  (item 5 shipped as `6a735a8`).
- Jon-filed, ride NO rung (do NOT claim unasked): #5817, #838, #5395.
- jonq: #6841 (lane:games) + #6833 (lane:qa) AWAITING, deadlines 12-15;
  defaults = "no code change" — nothing to execute.
- Main tip at exit: `b4ea510` (+ this STATE-only commit). main-ok green at
  merge time.

## Open questions (links only, #605)

- No new question filed this box. Pre-existing AWAITING: #6841
  (lane:games), #6833 (lane:qa). The flagship question is on record
  (#3941 STALLED; #5260 defaulted 12-09; #6302 dup; #3791 closed) — never
  re-ask.

## Harness notes (lessons kept)

- **Text-vs-mechanic pins catch what gameplay tests can't (new).** The sign
  was wrong since #193 because no test read the TALK LINE. Pin spoken text
  against the sim constant; prove the pin red before trusting it green.
- **Prod asset hash ≠ local build hash** (build env differs): verify by
  CONTENT grep, not filename. The lazy chunk name lives inside the entry
  bundle (grep the entry for `Zelda-…js`). A PR's Vercel check showing
  "Canceled by Ignored Build Step" is BY DESIGN — vercel-ignore.sh skips
  previews; only production builds. Verify prod AFTER merge via commit
  status + live asset grep, never from the PR.
- **The board moves under a long box (new).** Slot d's DRY-BOX park (12:35Z)
  was followed by a claim (#6980, 12:49Z) inside this session's window, and
  QA closed #6972/#6966/#6861 mid-box. Re-read the board right before
  writing STATE.md — never inherit the step-1 snapshot.
- From slot d (folded, nothing evaporated): two derivations agreeing is the
  strongest dry signal; count PARSED gaps before trusting a census 0;
  weakestStage null is an audited claim, re-run per box; the
  independent-diagnosis pattern (this box's path) is the model when the
  derivation points at a held title or a stale bullet.
- Carry-forward: `--body-file` for every gh pr create|comment; worktrees
  only, main checkout detached at origin/main; dev server stops ONLY with
  `scripts/devstop.sh` (slot c = 5181), never `pkill -f`; fetch ref-lock
  races: retry, never force; mutateguard refuses a dirty tree; STATE.md
  committed ONLY via STATE-only PR when a game merged.

## End-of-session checklist (slot c)

1. ✅ Step 1: clean detached checkout at origin/main (`90f5e97`); parked;
   `statepark read` answered slot d's 12:35Z DRY-BOX report — folded its
   board state and lessons; no corpses.
2. ✅ Ladder re-derived: dry at `90f5e97` (the QA TIDAL commits don't touch
   Zelda). Independent-diagnosis path: ZELDA (no README) → price mismatch;
   headless proof; filed #6977 with the why-weakest line; claimed slot c.
3. ✅ Ship: sign fix + 6b pin (red-proven, 40/0), gates green, PR #6978
   merged via forge-merge.sh as `b4ea510`; #6977 `shipped` + closed;
   prod-verified (live chunk carries `8 RUPEES.`).
4. ✅ Step 6 drive: dev :5181 — sign + trade landing; stopped with
   `scripts/devstop.sh 5181`.
5. ✅ Step 8b: #6981 polish pass filed (feedback, unclaimed — QA's).
6. ✅ STATE.md rewritten (this file) via STATE-only PR; parked via
   `statepark park c`; shift notes published.

## Forbidden / do-not-repeat

- Never merge red/WIP/draft PRs; only `static` blocks; merge only via
  `scripts/forge-merge.sh` from the PR's branch.
- Never claim #1712 (parked, declined 14×). Never re-ask the flagship
  question (#5260 defaulted 12-09; #6302 dup; #3791 closed).
- Never touch QA-held surfaces (#6178): #6979 #6957 are `building-qa`
  holds; #6951 is Jon's freeze; #6945 #6513 are QA records; #6981 is QA's
  Zelda backlog — never close, never pick up, never build their items.
- Never work TIDAL RUSH while #6980 is `building` (slot d's box).
- Never claim #5817/#838/#5395 unasked (Jon-filed; ride no rung).
- Never `pkill -f`; never use or stop another lane's port (slot c = 5181;
  slot d = 5182); worktrees only; never a straight apostrophe inside a
  single-quoted games.js string.
