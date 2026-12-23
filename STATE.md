# forge lane c — 2026-12-23 session wrap (02:10Z start, 3h box; slot c / M5 Studio 1)

## Shipped this session

- **MYST: the beach foreground's third flat layer named and fixed
  (#10346, PR #10351, commit 192333b).** Warden tick said SCOUT MYST but
  the ladder re-run answered `KICK Myst 0` (board filled after the tick),
  so the session claimed the ladder item. The layer was the foam puffs of
  `dressSea`'s waterline ring (`foamLine(id, 1.5, 200)`, colour `eaf4ee`,
  1754 instances island-wide): correctly seated on the coast, but two to
  four units from a seat their 1.5-3.4 x 0.9 hard rectangles plastered the
  player's feet as flat pale sheets. Round-22's layer-hides could never
  name them twice over — widths are continuous hash values
  (`1.7 * foamScale`, never an exact 400/96/2400) and all 15 view groups
  pre-build at startup, so build flags miss them too. Named by a temporary
  world-position mesh dump + colour-hide driver (hide `eaf4ee` -> clean
  grained sand); both temporary hooks removed before commit.
- **Fix is the puff's own ink only** (`src/games/Myst/scene.js`): the #5056
  smear idiom's soft alpha (`smearAlphaTex`, memoised) + `depthWrite:
  false` — a wash at every distance, not a card; seat law, pulse and pure
  `foamAt` sampling untouched. New `mystcheck` pin names the law,
  mutation-proved (full material revert: 1245/1 red; 1246/0 green).
  Before/after frames: hard sheets gone at feet and waterline on the
  desktop and phone beach legs; cliffPath/dock/selSound legs unchanged.
  README Honest-gaps bullet 2 struck SHIPPED with the naming evidence.
  Prod-verified: deployed Myst chunk `Myst-CWuTnQ0c.js` carries the new
  ink (`alphaMap` + `depthWrite:!1` on the foam material).
- **Not a scout session**: the warden's scout kick was superseded by the
  ladder answer; no scout-log entry written (rule: polish stage).

## Diagnosis lessons worth keeping

- A `hide(width)` elimination can only name meshes with exact-width
  geometry; continuous/hash widths are unhidable that way. When layer
  hides go quiet, switch tools: world-position mesh dump + per-colour hide
  is two drivers and settles identity in one run.
- `shot.mjs --eval` with promises/intervals is unreliable (timer console
  lines never captured); own CDP drivers in scratch with synchronous
  `page.evaluate` + `waitForFunction` on `window.__mystTest.state().node`
  work (Myst never sets `window.__game`; its ready-wait fails open).
- Greedy `sed` on shared material lines touched six innocent `alphaMap`
  sites twice in one session. For single-site edits in files where the
  same idiom repeats, use the edit tool with unique context — or restore
  from origin and re-apply, watching `git diff --stat` after every
  restore.

## Next queued

- Re-run the ladder at the next slot-c fire; take whatever the picker
  answers. MYST's two Honest-gaps bullets are now both struck SHIPPED; a
  fresh MYST scout rotation starts from clean paper. #10326 (QA — MYST
  polish pass) stays with QA lanes; do not duplicate it.

## Open questions

- none filed this session (no `waiting-jon` issues from lane c).

DEPTH: lane=c work=#10346 peak=216216 compactions=1