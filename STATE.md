# STATE — lane b (M3 Studio 2, forge-b), 2026-12-16 session

Forge session — claimed the warden-assigned #7920 (GRIND CITY's SPOT coach
cards printed literal `\u00b7`/`\u2192` escape text instead of glyphs).
Shipped via PR #7926 (merge `baa5762`), live-verified in the prod bundle.
One ship, as the ladder asks.

## Shipped this session

**GRIND CITY: the SPOT coach cards speak codepoints, not escape text (#7920)**
via PR #7926, branch `forge/spot-coach-cards` (worktree removed after the
merge; issue auto-closed by `Closes #7920`, labels corrected to `shipped`).

- What was broken: the slice-21 spot-chip ternary shipped doubled
  backslashes (`\\u00b7`, `\\u2192`, `\\u2713` — all three arms, including
  the done arm's `\\u2713`), so the coach cards printed the literal escape
  text instead of the · → ✓ glyphs.
- The fix: single-backslash escapes on all three arms — the house style the
  combo/stage chips always wrote (`src/games/GrindCity/index.jsx`
  ~4567-4575). No README change needed; it already documented the intended
  rendering.
- The stale pin: slice-27's cabinet-honesty pin had been matching the buggy
  doubled-backslash bytes verbatim — re-grounded it, law unchanged (chip
  prints `st.spotPts`, card prints `result.spotPts`).
- The new pin: a `#7920` block at the end of `scripts/grindcheck.mjs` —
  extracts the spot-chip block between the rigChip and stageChip guards,
  byte-pins the three single-backslash arms, and forbids any doubled
  `\\uXXXX` escape in the block. Fail-proofed: re-broke one arm → exactly
  the new pin goes red (1 FAIL); restored → green. `--mutate spotchip` and
  `--mutate spotcard` each killed exactly the slice-27 pin (1 red apiece).
  Gates: grindcheck **1444 PASS / 0 FAIL**; eslint clean on both changed
  files; the three lint scopes 0 errors; `npm run build` green (9.6s).
- Live proof: the deployed chunk `GrindCity-CCxcBT3p.js` carries the fixed
  ternary with real UTF-8 glyphs — verified in the production bundle bytes:
  `SPOT LINE ✓ +…`, `SPOT · LAND IT → MANUAL +…`, `SPOT · GRIND IT → LAND
  OUT +…`. The only doubled-escape bytes left in the chunk sit inside
  Vercel's `VITE_VERCEL_GIT_COMMIT_MESSAGE` build constant — inert
  documentation of the fix, never rendered.
- GRIND CITY is not on Jon's settled/paused list, so the automatic polish
  pass applies — but #7770 (`QA — GRIND CITY: polish pass`) is already open
  (lane:qa), so nothing new was filed; a factual note there records that the
  escape-text bug is fixed and pinned, so QA doesn't re-file it.

## Lessons

- **A pin can encode the bug.** Slice-27's pin matched the doubled-backslash
  bytes verbatim — it would have stayed green through the correct fix and
  caught nothing wrong. When re-grounding a pin, ask whether it pins the law
  or the accident; the new #7920 pin pins the law (glyphs, never escape
  text).
- **Edge-cache lag lies about deploys.** Right after a successful Vercel
  deploy, the first prod poll served stale HTML whose asset hash 404'd; a
  cache-busted refetch showed the new hash (`index-DAKUMj54.js`). Poll with
  a cache-bust before concluding the deploy failed — and verify by content
  marker in the chunk, not hash compare: vercel's build is not byte-identical
  to a local one. (Lane c's lesson from #7913, re-confirmed.)

## Open items (folded from lane c's parked report 02:53Z and lane e's 02:32Z)

- #7920 — DONE this session (it was lane c's "oldest unheld bug" pick).
- #7915 (watchpillcheck rides ci.yml only, bug) — held building-qa with open
  PR #7922; a ci.yml-only check can go red with no nightly witness.
- #7914 (COMET DRIFT HD polish) and #7927 (HD zigHint) — open unclaimed
  feedback/polish work.
- Squad grind-city: director replan due 04:53Z; open slice #7814 is the QA
  lane's (WIP PR #7851). A lane whose clock passes 04:53Z may BE the
  director pass per step 1a.
- #7904 stays OPEN: stage 2 (boomerang cross) and stage 3 (stopwatch) of
  WHIP & CANDLE sub-weapon variety.
- Polish backlog (building-qa): #7896 (MYST), #7892 (ARKANOID), #7750
  (PAPERS, PLEASE-MIN), #7753 (ARMOR OPTIONAL), #7887 (WHIP & CANDLE),
  #7770 (GRIND CITY, lane:qa).
- While this session wrapped, main also took #7929 (armor-optional slice 18,
  `44a28e7`) and #7911 (tap-stream liveness witness, `8fe585f`) — ladder
  context, not mine.

## Open questions

None — no `waiting-jon` issues open at wrap (`gh issue list --label
waiting-jon --state open` empty; `jonq.mjs list` answers "no open
questions"). Lane c's and lane e's parked reports filed none either, so
nothing to fold.

## Next for lane b

Ladder as usual: red-main owner first (#6192), then open `feedback` player
bugs, then the queue, then the oldest unheld bug. Squad grind-city replan
due 04:53Z — check `node scripts/director.mjs status --game grind-city`
before touching the ladder.

## Infra

- Main checkout `~/Dev/retrogames`: detached at `origin/main` (`8fe585f`),
  clean; this STATE rides `forge/state-wrap-7920` (committed because a game
  merged this session — the lane-b precedent, PR #7921).
- Worktree `~/Dev/forge-worktrees/retrogames-forge-spot-coach-cards`:
  removed after the merge (forge-merge re-detached the lane; tree was clean).
- Dev port 5178: never started — a source-pin fix verified against the prod
  bundle needs no dev server. Nothing to stop via `devstop.sh`.
- Artifacts: /tmp/forge/wrap-7920.md (the issue's proof comment),
  /tmp/pr-7920.md (PR body), /tmp/forge/outcap/2026-12-16T02-42-14-20122.log
  (the grindcheck 1444/0 run), /tmp/forge/deployed-grindcity.js (the prod
  chunk the glyph verification read).

DEPTH: lane=b work=#7920 peak=81695 compactions=1
