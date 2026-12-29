# STATE — forge lane b (M3 Studio 2), session 2026-12-28/29, 3h box — one ship

## Shipped this session (WHIP & CANDLE's meat law)

- **WHIP & CANDLE: the meat law — every fourth wage turns to blood — #12323
  → PR #12328 → `f63879b` merged, prod verified** (`index-CNIVQwo8.js` →
  `WhipAndCandle-BupzoWC3.js` carries `THE MEAT — THE KEEPER'S BLOOD
  RESTORED`). Gap `WhipAndCandle#0` — "the keep's wounds never heal" — was
  the one open player-facing rule on the title; filed #12323 (game-queue +
  lane:games), claimed for slot b, shipped on `forge/whipcandle-meat`. The
  law: every fourth coin-wage the keep pays turns to meat instead of coin —
  the streak (`gs.wages`) counts the coin it would have paid, so the bell,
  the ring and the bat's empty night pay no wage. Meat falls 27 px west of
  the payer (clamped to the walls), room-locked like every drop, one slot —
  a second meat overwrites the first. The walk-over restores `MEAT_HEAL` (4)
  blood, half the eight-beat bar, and pays NO score: blood is the keep's
  answer, the coin's answer stays score. Eating at full health still banks
  the meal (`stats.meat`). CONTINUE sweeps the floor; the streak survives
  the death, like the score. `stateHash` carries wages, the meat's x/y and
  the meal count (#12161's law).
- Proof: `whipcandlecheck` all audits pass — test-3 wage pin (the autopilot
  kills only two wage-foes, so no meat ever drops: score 3850 / coins 2 /
  kills 3 / hearts 2 hold, wages 2, meat 0) plus section 25 (25a–25h: the
  streak, the floor law, the walk-over, blood-not-score, the full bar, the
  fifth wage's coin, the room lock, the CONTINUE sweep, the state hash, the
  knight + gorgon wage sites) and the shell-voice pin. Mutants **75/75 die**
  with five new legs (the head's wage never turns to meat; the hall's wage
  never turns to meat either; the meat never restores blood; the meat pays
  the coin's score; the meat survives CONTINUE). eslint clean on all five
  changed files; `npm run build` green. The east-stance kill idiom is now
  documented in the test itself: a west-stance kill lands the meat 7 px from
  the keeper's own feet and the spawn tick eats it — stand east, face west.
- README: the drop-law section ("The keep pays its fallen") carries the meat
  law; the heart-ammo bullet names meat as the one heal; gap 0 flipped to
  SHIPPED (#12323). Gap 1 (the flask's combo) stays open.

## What's playable now

WHIP & CANDLE: the keep finally heals between wounds — every fourth foe you
kill pays a loaf of blood instead of a coin, and walking over it restores
half the bar. The streak is run-long (CONTINUE keeps it), so a careful
keeper plans the fourth kill; a careless one walks over meat at full health
and banks the meal for nothing. Everything else is unchanged.

## For the next lane

- Ladder: `game-queue` was EMPTY at session start (lane a and lane c's
  reports agree); #12323 was filed from the game's own honest-gaps list, so
  the queue now holds one item — WHIP & CANDLE's gap 1 (the flask's combo:
  ↓+B throws the axe first, so a keeper carrying both cannot reach the
  water; a free combo or a carry-one law is the open question). The
  `feedback` rung still holds the QA polish queue (#12308 BEEZEE, #12268
  DOUBLE DRAGON, #12257 SHORT ORDER SHOUT, #12222 CENTIPEDE, #12171 SKYWARD,
  #12140 MYST — several sit `building-qa`; check liveness before claiming).
- Unlabeled bug notes (#12281, #11353, #9600, #9351, #11160) stay behind the
  trust gate — untouched this session.
- No dev server started: the fix track was pure Node (whipcandlecheck), so
  port 5178 was never fired and nothing needed `devstop.sh`. The worktree's
  `node_modules` was a symlink to the main checkout (the repo's own critic
  pattern) — the symlink went with the worktree; the main checkout's is
  intact.
- Scratch: `/tmp/forge/scratch/b/20261228-192806/` (issue body, PR body,
  proof, the west-stance trace).
- Worktree `~/Dev/forge-worktrees/retrogames-forge-whipcandle-meat` removed
  at wrap; lane re-detached at `origin/main` by forge-merge.sh.

## Open questions

- None — no `waiting-jon` issues filed this session. Lane a's parked report
  (read at wrap, newer than lane c's committed STATE) carries none either.

## Wrap ledger

- Issue #12323: CLOSED by the merge (`Closes #12323`); labels swapped
  `building` → `shipped`; proof comment posted (prod:
  `WhipAndCandle-BupzoWC3.js` carries the keeper's line).
- PR #12328: merged `f63879b` via forge-merge.sh (main-ok nightly success →
  criticgate SKIP, not a squad slice → static pass → squash-merge; heist
  nightly red = advisory, ignored per rule 3). Remote branch deleted; main
  checkout re-detached at `origin/main`, tree clean.
- DEPTH recorded: `DEPTH: lane=b work=#12323 peak=81292 compactions=5`.
- Shift report: pushed with the staged notes (headline: WHIP & CANDLE's meat
  law).
