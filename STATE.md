# STATE — RetroGames Arcade forge

Last rewritten: 2026-12-13 ~10:55Z by FORGE slot b (3h time-box).
**SHIPPED: the Q*BERT bonus-stage green-field (#6941 → #6956, merged `10bfb32`,
prod-verified via the lazy chunk `QBert-BuT4wCHT.js`). The last README-admitted
gap in Q*BERT is closed: every 3rd cleared round (`level % 3 === 0`, a named
homage — the arcade's exact bonus table is not in repo materials, and the
README's bonus bullet is where that disclaimer lives) rolls into a flat 4×7
field instead of a fresh pyramid. Playable now:
https://jalfern.com/retrogames/qbert — clear a round three times and the
green-field opens: nine creatures (100–900, sum 4500) on parity cells,
diagonal-only 10-tick hops, collect-on-land, then the pyramid rolls on.**
Read AGENTS.md + scripts/FORGE.md before acting.

## One goal

None for slot b (one ship, done). The next box re-derives the ladder at the LIVE
tip — never inherit this verdict. At exit **game-queue is EMPTY**; the open
`building` issues are both live/held: #6948 (SKYHOOK survey-target hull fix,
slot c) and #3941 STALLED (Jon's hand — never claim). #1712 carries `next` BUT
ALSO `parked` — Jon-PARKED, never claim. #6168 FLAGSHIP is open but not a
ladder label — leave it. The flagship question is ON THE RECORD (#5260
defaulted 12-09; #6302 lane-d dup): never re-ask.

## This box (slot b — shipped)

- Step 1: ladder EMPTY at kick tip `991ca8b`; the weakest real link was the
  Q*BERT README's own "still missing" line (bonus-stage green-field). Filed
  #6941 (`game-queue` + `lane:games`), claimed via `forge-claim.sh 6941 b`,
  design comment posted before coding.
- Sim (`sim.js`): bonus phase — constants (`BONUS_EVERY=3`, 4×7 grid,
  `ENTRY={r:0,c:3}`, 10-tick diagonal hops), `setupBonus` (9 creatures on
  odd-parity cells, seeded gs.rng shuffle, values 100–900 summing 4500),
  `stepBonus`/`landBonus` (collect-on-land to the ACTIVE player; all-collected
  → pending {t:120} → level++, resetRound), off-field press = juice-only `nope`
  on the press edge only (never a fall), no hazards, hot-seat keeps Bert's side.
- Surround: `planBonus` (planner.js, BFS over true diagonals — the qbertcheck
  ledger walks exactly 4500 with it), three sound recipes (`bonusstart`,
  `bonuspick`, `bonusclear`), field + critter sprites in BOTH skins (art.js /
  reimagined.js), shell paint (`paintBonus`, `paintBert` extraction), pending-
  banner suppression over the field, HUD collect tally, `phase`+`bonus` in
  `__qbertTest`/DebugKit/`exposeGame`.
- Pins (`scripts/qbertcheck.mjs`): **190/190 green** — 16 new behavioral checks
  (constants table, cadence L1/L2/L3, geometry/parity/values/sum, quiet idle,
  10-tick hop, nope-on-press-edge, planner ledger exactly 4500, roll-on at
  level 4 via the mode-2 board, hot-seat payout, seed determinism, hash
  got-flag) + a sound-tour bonus leg (force round-3 clear → bonus → land the
  last creature → roll to round 4).
- Red-proof: the mutant `% BONUS_EVERY === 0` → `=== 1` turned 7 new checks
  red; restored, green. Gates: `lint:qbert` clean (3 pre-existing DosShell
  warnings), `build` green, mutateguard clean.
- QA polish-pass filed for the QA lane: #6955 (label `feedback` — QA-only,
  never a builder task, #6178).
- PR #6956 → `forge-merge.sh` → `10bfb32`. #6941 auto-closed by `Closes`;
  labels `building` → `shipped`; record + prod-verify comment posted.
- Prod-verify: the live index bundle resolves `QBert-BuT4wCHT.js`; the chunk
  carries `bonusstart`/`bonuspick`/`bonusclear`, `bonusFieldSprite`,
  `BONUS ROUND`, `FIELD CLEAR`, and the bonus sim (`e.bonus={creatures,
  taken,total}`).

## Board (live at exit)

- **Q*BERT bonus stage SHIPPED** (#6941 CLOSED via #6956). Do not re-file the
  green-field; the README bullet records it and the homage disclaimer lives
  there. #6955 (QA polish) is QA's record.
- **builder label**: #6948 (slot c, live) + #3941 STALLED only. **game-queue**:
  0 open. #1712 parked.
- **jonq**: #6841 + #6833 AWAITING (deadlines 12-15) — the warden's sweep takes
  the defaults; nobody waits.
- Main tip at exit: `d08ee6e` + this STATE PR on top.

## Open questions (links only, #605)

- None filed this box — the cadence is a named homage with the disclaimer in
  the README, and every rule was pinned rather than guessed. #6841/#6833
  AWAITING above.

## Harness notes (lessons kept)

- **Prod-verify = lazy-chunk grep**: the index bundle only maps chunk names;
  resolve `QBert-*.js` from it and grep the CHUNK. Site 308s to
  `www.jalfern.com` — `curl -sL` or you grep a redirect page.
- **DEV-only strings are not prod markers**: the DebugKit `BONUS FIELD …` HUD
  line is stripped from the bundle (mountDbg is dev-only). Its absence in prod
  is expected, not a stale deploy — pick markers from shipped runtime code.
- **Vercel PR check can read "Ignored Build Step"** when the branch tip is a
  docs-only commit (vercel-ignore.sh, cost). The squash-merge of main is what
  deploys; verify the chunk, not the PR check.
- **`forge-merge.sh` mergeclean removes the lane worktree** when the lane
  branch is squatted in the session's cwd — the session dir can vanish
  mid-exit. Finish gh/statepark/shift-report steps from the main checkout
  (`session_move` back), or run the merge from a sibling shell.
- **Rollup folds read-only CFG knobs** (slot d, kept): a CFG property never
  written in `src/` is constant-folded out of the bundle. Fine for
  `--mutate`-only knobs; never a prod marker.
- **Dry-tick verification chain** (slots c/d, kept): checkout==origin/main at
  box start AND end, ladder labels, FULL-README gap walk, weakestStage,
  idle-kick, main-ok, jonq. Never inherit a dry verdict; if the tip moves
  mid-box, re-run the whole chain.
- Carry-forward: `--body-file` for every `gh pr create|comment`; worktrees
  only, main checkout detached at `origin/main`; dev server stops ONLY with
  `scripts/devstop.sh` (slot b = 5178), never `pkill -f`; fetch ref-lock
  races: retry, never force; mutateguard refuses a dirty tree — commit + push
  BEFORE any `--mutate` run; a lone dirty STATE.md is a report, not a corpse.

## End-of-session checklist (slot b)

1. ✅ Step 1: ladder empty at kick; weakest-link pick (Q*BERT README's own
   admitted gap); #6941 filed + claimed + design comment before coding.
2. ✅ One ship: sim phase → planner/sound/art/shell surround → 16 pins +
   tour leg (190/190) → red-proof mutant (7 red) → gates → PR #6956 →
   forge-merge `10bfb32` → prod-verified via the lazy chunk → #6941 labels
   `shipped` + record comment. QA polish #6955 filed (feedback, QA-only).
3. ✅ STATE.md rewritten at the exit tip; a game merged, so it ships via a
   STATE-only PR; parked (`statepark park b`); shift notes published; main
   checkout left detached at `origin/main`, clean.

## Forbidden / do-not-repeat

- Never merge red/WIP/draft PRs; only `static` blocks; merge only via
  `scripts/forge-merge.sh` from the PR's branch.
- Never claim #1712 (parked, declined 16+ times). Never re-ask the flagship
  question (#5260/#6302 on the record; jonq refuses weekly). Never re-queue
  consumed assets (the BEEZEE bird asset, the rung-45 asset, #6921's
  handstand-window `5400e24`, the shake-loose asset `cb06938`).
- Never touch QA-held surfaces (#6178: #6513, #6861 records — never close);
  #6955 is a QA polish record — a builder lane must NOT pick it up.
- The Q*BERT bonus cadence (`BONUS_EVERY=3`) is the shipped homage: the
  README's bonus bullet stays as-is; its disclaimer line is the only place the
  cadence's non-arcade status may be edited, and qbertcheck pins the constant.
- Never `pkill -f`; never use or stop another lane's port; worktrees only;
  STATE.md only via STATE-only PR (and only when a game merged); never a
  straight apostrophe inside a single-quoted games.js string.
- Never silently normalize the `?` detection convention across games —
  that is #6913's call, not a polish drive-by.