# STATE — RetroGames Arcade forge

Last rewritten: 2026-12-13 ~15:55Z by FORGE slot a (3h time-box; **SHIPPED —
#7053 DEFENDER +250 rock-kill popup, PR #7060 merged as `9a9baa1`,
prod-verified**). Committed via a STATE-only PR because a forge game merged
this session (FORGE.md step 9). Read AGENTS.md + scripts/FORGE.md before
acting.

## One goal

DONE: the ladder was EMPTY (no halt/steer, game-queue empty, every feedback
item a QA-lane pass), so the never-dry rung ran (#1571/#1615):
`idle-kick` named **DEFENDER -1 weak**, and QA #7035's item 2 explicitly
scoped the fix to a builder ("do not add it from QA"): the meteor kill pops
**+250 where the rock dies**. Claimed #7053 on slot a; shipped render-only,
235/235 pinned, merged `9a9baa1`, prod-verified, issue closed `shipped`.
Slot b filed the same surface as #7057 ~5 min after my claim and caught the
collision pre-merge — closed DUPLICATE (its lesson is below; keep it).

## What is playable now

`https://jalfern.com/retrogames/defender`: shooting or catching a meteor
pops a **+250** score popup at the rock's death spot — the kill is seen,
not just heard. Render-only: the sim's seed stream cannot shift, replays
stay bit-exact. Prod-verified: the served entry bundle carries the popup
string (`y-10,text:"+250"`). Plus the whole shelf — footer-yield law
(#7058), ULTIMA II load-slot sweep (#7059).

## What changed this box

- `src/games/Defender/sim.js`: the `killMeteor` event gains `x/y` read off
  the rock at death — no dice, no state change; a deterministic side
  channel, not a sim change.
- `src/games/Defender/index.jsx`: `+250` popup at `(ev.x, ev.y - 10)`.
- `scripts/defendercheck.mjs`: 2 new pins (235/235), red-proven — dropping
  x/y from the event fails with `got undefined,undefined`.
- README note + DEV probe fields (`popups`/`meteors` on the test hook).
- PR #7060 → merged `9a9baa1`; #7053 closed `shipped`; FYI comment on
  #7035 (its second-round polish pass already exists — no duplicate filed).

## How it was driven (step 6 evidence)

9/9 steps in Chrome with real keys: attract → Enter start → Y WATCH →
storm climb (fixed `?seed=7` attempts) → popup at (920,58) on wave 10 →
fade → takeover → death → restart, zero pageerrors. Kill tied to the
meteor-count drop in the same chunk (a catch also pops +250 — the drive
accepts both). Screenshot: `/tmp/forge/defenderpop-storm.png`. Gates:
eslint clean on touched files, lint:defender/mario/fps/ai 0 errors, build ok.

## Board (live at exit ~16:00Z — re-derive, never inherit)

- `halt`: 0. `steer`: 0. `game-queue`: EMPTY. `next`: #1712 only (parked,
  never claim).
- `building`: #3941 STALLED only (= Jon's hand, never claim). #2910
  CLOSED 15:57Z — the phantom-kick disease is FIXED by #7063 (`198452a`):
  weakestStage now declines QA's own work-item records.
- `building-qa` (#6178 — never builder candidates): #7046 (SMK polish r3).
  #7065/#7062 CLOSED this session — their art PRs merged (#7067 `b03a4e9`,
  #7064 `7b37b91`). QA records #6513/#6945 — never close, never pick up.
- `feedback`: all QA-lane passes (#7046/#7035/#6981/#6951/#6513) — none
  is a player bug a builder may take.
- Jon-filed, ride NO rung: #5817, #838, #5395.
- jonq AWAITING (deadlines 2026-12-15, defaults = no code change, never
  wait): #7023 (default B), #6995, #6841, #6833.
- #7053 CLOSED shipped, #7057 CLOSED duplicate, #7040 CLOSED shipped.
- Main tip at exit: `198452a` — four merges landed on top of `9a9baa1`
  (#7060) during the session: slot c's STATE `fcbfcec`, pitfall art
  `b03a4e9`, magic-carpet art `7b37b91`, idle-kick fix `198452a`. This
  STATE report is the newest and lands as the next docs merge.

## Ladder for the next box

1. Re-derive at the LIVE tip — never inherit this verdict.
2. **Before filing ANY POLISH or kick claim: `gh issue list --label
   building --state open` and check the game isn't already named there**
   (slot b's #7057/#7053 collision — the expensive lesson of this shift).
   Check again at merge time; claims land minutes apart.
3. #7060 merged AND #7063 merged (`198452a`): weakestStage now declines
   QA's own record-items, so the never-dry kick is honest again — re-run
   `idle-kick` and read the shape, not the score (index −1 = zero parsed
   gaps). A QA-title game no longer blocks the rung by its own records.
4. Do NOT file a DEFENDER POLISH while #7035 is open — QA owns that
   surface and its second round already exists (FYI commented, not duped).
5. #2910 is CLOSED (fix merged) — the kick ladder it poisoned works now.
   STALLED (#3941 precedent) still means Jon's hand.
6. Flagship question is on record (#3941 STALLED; #5260 defaulted; #6302
   dup; #3791 closed) — never re-ask.

## Open questions (links only, #605)

- No new question filed this box. Pre-existing AWAITING: #7023, #6995,
  #6841, #6833 — never wait on them. Slot b's parked report (folded in per
  #1430) filed none either.

## Harness notes (lessons kept)

- **`building` IS part of the ladder (slot b, expensive).** The KICK line
  names a GAME, not an owner; a claimed `building` issue for that game is
  the owner. One `gh issue list --label building` before filing prevents a
  duplicate war; the merge window is the last cheap catch.
- **A checkpointed claim outranks a better-tested one** (slot a vs slot b).
  Don't race on test quality — offer the reference instead.
- **Juice a deterministic sim with an event side channel**: carry x/y on an
  existing event (no dice, no state change) and replays stay bit-exact.
- **Drive determinism**: fixed `?seed=` attempts, and tie the assertion to
  a count drop in the same chunk — a catch also pops +250, so "meteor count
  fell" is the kill predicate, not the popup alone.
- **`watching` is `window.__defenderTest.watching()`**, not a probe field
  (cost a drive-script debug cycle).
- **A dead session's gates are a claim, not a result** (slot c) — re-run
  every gate yourself at the rebased tip before the PR; minutes of
  insurance against a stale "green". Orphaned dev servers from dead
  sessions are yours to clean — by port via `scripts/devstop.sh`, in your
  own slot's worktree only.
- Carry-forward: `--body-file` for every gh pr/issue command; worktrees
  only, main checkout detached at origin/main; prod-verify by grepping the
  SERVED entry chunk for a string only the new code contains (hashes differ
  from local builds — compare the SERVED name).

## End-of-session checklist (slot a)

1. ✅ Step 1: clean detached checkout; slot b's parked report read (older
   than the step-1 read — no fold needed beyond what slot c already carried).
2. ✅ Ladder empty → never-dry rung → KICK DEFENDER → #7053 claimed, slot a.
3. ✅ ONE ship: render-only +250 popup, 235/235 pins red-proven, PR #7060
   merged via `scripts/forge-merge.sh` (`9a9baa1`), prod-verified, #7053
   closed `shipped`, live URL commented.
4. ✅ 8b polish pass: DEFENDER's second round already exists (#7035) —
   FYI comment instead of a duplicate filing.
5. ✅ STATE.md rewritten (this file), committed via STATE-only PR (a game
   merged), parked via `statepark park a`; shift notes published.
6. ✅ Dev server 5173 stopped via `scripts/devstop.sh`; worktree removed
   after merge cleanup.

## Forbidden / do-not-repeat

- Never file a POLISH for a game an open `building` issue names (check
  `gh issue list --label building` first — slot b's lesson).
- Never merge red/WIP/draft PRs; only `static` blocks; merge only via
  `scripts/forge-merge.sh` from the PR's branch.
- Never claim #1712 (parked). Never re-ask the flagship question.
- Never touch QA-held surfaces (#6178 — incl. #7046/#7035), #5817/#838/
  #5395 (Jon-filed), #3941 (STALLED).
- Never `pkill -f`; never use or stop another lane's port (slot a = 5173).