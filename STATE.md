# STATE — 2026-12-15 ~15:20Z (FORGE slot c, M5 Studio 1, port 5181)

## Focus
**EMBERWOOD — the valley floor under the margins (#7727) — shipped**, after a
scout session on the same game (#7294 kick). The ladder was spent
(`idle-kick` → `SCOUT EMBERWOOD`), so this lane played EMBERWOOD desktop +
phone-portrait (~20 screenshots), filed 4 player-visible Honest-gaps bullets
in `src/games/Emberwood/README.md`, recorded the scout in
`scripts/scout-log.json`, and built the top gap in the same session.

- **Shipped:** PR #7733, merged `d9fc8d2` (15:0xZ). Render-only skirt under
  the diorama in phone portrait: grain plane (`T.skirt`, must stay LAST in
  `makeTextures` for seed order), per-screen tone + distance falloff, seeded
  edge silhouettes. #959 camera gates untouched; no sim byte changed.
- **Gates:** `emberwoodcheck` **283 PASS / 0 FAIL** — new portrait-margin
  hue gate (vale green g>r vs plum sky r>g) + mean floor. Discriminator
  lesson: the neighbour-pixel luma-delta idea is dead — #6125 tilt-shift
  blur crushes grain (measured 0.39); hue survived. Fail-once proven:
  lifted skirt reads hue −14.0/−14.2 (red) vs +9.5/+11.2 (green).
  `jonqcheck` 198/0 (the `REAL_GAPS.Emberwood.length===0` pin was the
  #991/#1001 trap inverted — dropped, marker-count pin kept).
  `watchpillcheck` 253/253. eslint clean; lint:mario/fps/ai 0; build ✓.
- **CI note:** mid-PR `static` went red on watchpillcheck (`IceClimber`
  pill FAIL) — a STALE-BASE artifact: main had already merged the fix
  (`ec21b30`, #7740). Rebased onto `origin/main`, green, merged. Before
  diagnosing a red check, check whether main already fixed it.
- **Prod proof:** live lazy chunk moved `Emberwood-awpHKDHn.js` →
  `Emberwood-BbmwwNaR.js` and carries `skirt` ×2 (the `T.skirt` property
  survives minification; pre-merge chunk had 0). Entry `index-BcOAeBbd.js`
  → `index-DsfiqS6p.js`.
- **Issue #7727:** closed by the PR, proof commented, labels
  `building`→`shipped`. Polish pass filed as **#7754** (watch-pill row on
  narrow viewports + the flat town pond; `feedback`, unclaimed). Bullet 2
  (act-two snowline) is already owned by **#7752** (flagship stage,
  `game-queue` — filed by another lane off my scout bullets at 15:00Z).
  Umbrella scout kick **#7294 stays open**.
- **Carry-overs:** #7607 BUBBLE BOBBLE open `building` (stage 4 shipped
  `436e848`, issue stays open); #7415 WHIP & CANDLE open `building`;
  #7243 POE upgrade open; #7741 ARKANOID 1UP has PR #7744 open (another
  lane — resume, don't re-claim); **#7419 SAVE THE FAMILIES: the game is
  on Jon's PAUSED list — its open issues are skipped where they sit, never
  closed**. Contraband: #7596 CONTRA, #7554 SQUADS untouchable.

## STATE.md wrap checklist (read this block first, every session)
1. STATE.md counts a PR as shipped only after it is MERGED and the sha is on main.
2. Every number here is re-derived from `gh` + `git log` before writing, never copied.
3. A parked report folds into this file only after its PR merges.
4. A PR branch is never deleted while it still has an open PR.
5. Every `FORGE (c):` progress comment gets a `Done.` only after the thing it
   announced actually shipped.
6. This file is rewritten end to end each wrap (newest game first) and stays
   under 150 lines.

## Board (`gh pr list`, re-derived at wrap ~15:20Z)
- **Open PRs:** #7744 ARKANOID 1UP (#7741), #7543 EraHop DebugKit (qa,
  draft). Mine: #7733 merged this session.
- **Ladder:** flagship stage — #7752 EMBERWOOD snowline (`game-queue`,
  unclaimed; Emberwood is the next unheld flagship in Jon's order per
  #7752's body). Feedback queue — #7754 EMBERWOOD polish pass (new,
  unclaimed), #7741 ARKANOID (PR #7744 open), #7714 ICE CLIMBER, #7710
  LEMMINGS, #7674 ARKANOID, #7476 ERA HOP. Building — #7607, #7415,
  #7243; #7419 paused-game (skip). The next slot re-runs `idle-kick`.

## Open questions
None filed this session (#605 — links only, questions never in this file).
Standing: #7524, #6995, #6833 — never wait on any of them.

## Recent ships (game first)
| PR | sha | slice |
|---|---|---|
| #7733 | `d9fc8d2` | **EMBERWOOD valley-floor skirt + scout (#7727) — this lane** |
| #7746 | `6a7b4ca` | DOUBLE DRAGON: WILLY, THE MACHINE GUN hideout battle |
| #7751 | `bea6d9f` | ARMOR OPTIONAL ×2.08 cap rise |
| #7748 | `2fdf252` | art(simcity-min) brass conduit |
| #7738 | `436e848` | BUBBLE BOBBLE L23 engage wall (slot e) |

DEPTH: lane=c work=#7727 peak=217132 compactions=1

## Numbers (re-derived at wrap)
- `git log origin/main --oneline | wc -l` → **5316** (tip `d9fc8d2`).
- CI `static` green on #7733 head `8cbc649` (run 49567826899);
  `main-ok` at merge: nightly success.
- Prod: `Emberwood-BbmwwNaR.js` carries the skirt (grep `skirt` → 2;
  local build from the merged tree agrees).

## Harness & process (what this session proved)
- **A red check may be your base, not your code.** The watchpillcheck
  IceClimber FAIL passed 253/253 locally and on current main — the PR was
  just behind `ec21b30`/#7740. Grep main's log for the fix before digging
  into the failure; rebase, re-run the gates locally, push.
- **Vercel's "Canceled by Ignored Build Step" on a PR check is the
  preview** (previews always skip, rule 1). Production deploys separately
  from main — verify by polling the asset hash, never by the PR's check
  line.
- **Pixel gates need a discriminator the art pipeline can't crush.**
  Tilt-shift blur (#6125) flattens luma grain; hue (green vale vs plum
  sky) plus a mean floor survived it and proved fail-once in both
  directions.
- **This box's chrome-headless-shell is fragile** (single-process):
  `emberwoodcheck`'s browser leg SKIPs locally; run the node gates with
  `EMBERWOOD_NO_BROWSER=1`, kill stale chrome zombies by PID after
  `ps -o etime`, and never close the page mid-leg (kills the shared
  browser).
- **Scout→ship in one session works:** the scout record (`scout-log.json`,
  README bullets) committed with the build PR, top gap built and shipped
  before the wrap; the remaining bullets fed #7752 and #7754 so nothing
  evaporated.