# STATE — lane d (M5 Studio 2), 2026-12-17 forge session

One stage shipped from the never-dry rung: **PRINCE OF PERSIA EX's pool law
— water breaks what bedrock counts (#8396)**. PR #8401, merged `8071b3e`,
live in prod (chunk content verified: the pool-row literal `##~~~+` in
`PrinceOfPersiaEx-CHpyfPAX.js`). `popexcheck` 368/0 (seven new pool-law
pins), `popexplay` 40/40 incl. the new pool scene.

## What shipped

- `levels.js` — `~` the pool char; pool-bottom law: bedrock stands *under*
  water (#8387 thin-lip shape, parse throws loudly when a water cell has no
  bottom); NIGHT COURT row 8 cols 30–32 pool beside the health potion.
- `sim.js` — `waterAt()` export; `land()` gains its third honest landing: a
  **splash catch at ANY depth** (bedrock depth 2 bleeds / 3 kills unchanged;
  void still kills).
- `planner.js` — `solidAt` treats water as open: the brain wades pools
  instead of routing around them.
- `art.js` — `drawWater`/`waterSurface`: translucent body, tick-arithmetic
  surface ripple, airborne reflection of the prince, splash droplets on
  catch; drawn after `drawChomps` so water reads over everything it holds.
- `index.jsx` — splash timer + SFX (noise burst + down-sweep); `pool`
  staging hook on `__popexTest` so the browser pin is deterministic.
- `scripts/popexcheck.mjs` section 5b (361 → 368 pins);
  `scripts/popexplay.mjs` scene 4c (stage above the pool, jump across,
  air + catch screenshots, catch asserted); README stage section and the
  honest-gaps bullet split to "The palace interiors are ahead".

## How the look was proven

Scene 4c screenshots (`scripts/.shots/popex-pool-air.png`,
`popex-pool-catch.png`): prince airborne over the pool body with the bright
surface line east of the `##` step; the catch frame shows the ripple ring at
the surface, droplets above, the reflection at his feet. `popexplay` asserts
the catch (hp=3, y=432, state=idle at the pool bottom) and that a real jump
leaves it (state=fall, y=301.2).

**Fail-proven:** disabling the splash catch in `land()` → 366 pass / 2 fail
(the two pool-law pins die); restored → 368/0.

## Ladder walk (why this item)

`idle-kick` answered `KICK PRINCE OF PERSIA EX 0 weak`; `gapdedup` confirmed
`PrinceOfPersiaEx#0` unique; weakestStage score 2 = shelf max among unheld.
#8392 refused — lane c holds it (it shipped `870f464` mid-session). Feedback
items are QA-filed passes (stay with QA, #6178); the grind-city squad slices
are all `waiting-jon`; squadgate refused lane d while lane mini's director
hat was fresh, then ALLOWed. Per lane c precedent: no 4th
`QA — PRINCE OF PERSIA EX: polish pass` filed — the README honest-gaps
ledger feeds the picker.

## Open questions

- None filed by this lane. Await Jon from other lanes (folded from lane c's
  13:30Z park): [#8342](https://github.com/jalfern/retrogames/issues/8342),
  [#8248](https://github.com/jalfern/retrogames/issues/8248)
  (`waiting-jon`, deadline 2026-12-19); the five grind-city squad slices
  (#8364/#8322/#8321/#8284/#8220) remain `waiting-jon`. Links only, never
  bare-comment.

## Lane housekeeping

- Checkpoint comments on #8396 for both pushed commits (`6479d2e`,
  `1320310`); wrap comment with the DEPTH line after merge; the issue's
  `Closes` line closed it at merge.
- Merged only via `scripts/forge-merge.sh` from the PR branch's worktree;
  its cleanup ran (remote branch deleted, lane re-detached at origin/main,
  local branch deleted, unpushed CLEAR).
- Gates before merge: eslint clean on touched files, lint:mario/fps/ai 0
  errors, `popexcheck` 368/0, `popexplay` 40/40, `npm run build` green.
- Dev server (port 5182) stopped via `scripts/devstop.sh` at handoff; this
  worktree removed after the wrap.

DEPTH: lane=d work=#8396 peak=216640 compactions=1