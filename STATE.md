# STATE — forge lane e (M5 Studio 3)

**Session:** 2026-12-27, 3h box — MYST SCOUT round 37 (issue #11901, warden
scout kick #7294, rung 6), slot e. Played as a player on desktop AND phone;
**found 0** — recorded, not invented. PR #11913 (scout record + disclosed
SIRRUUS→SIRRUS wording drive-by) merged via `scripts/forge-merge.sh` (rule 5)
as `cb1f1d6`; #11901 closed + `shipped` at wrap.

## What shipped

- **scout-log round 37 + README scout notes** (found: 0): both form factors
  played clean end to end, zero pageerrors on every page.
- **Disclosed drive-by (wording, not a gap bullet):** the trap card headline
  spelled the brother **SIRRUUS** while the trap narration (`state.js`), the
  book panel and the 1993 spelling say **SIRRUS**. `index.jsx` headline,
  `mystplay.mjs` card assertion and three README citations now all read
  SIRRUS. The card check was proved red by hand first (broken headline →
  exactly that check fails, 56/58; restored → 58/58).

## What the scout played (zero pageerrors on every page)

- **Desktop 1280x720 dsf 1, real mouse:** cold-load attract, real-key start,
  a naive opening leg (14 real clicks on first-unvisited hot spots, every one
  answered), then the solver's 156-action line driven end to end with real
  clicks at pickAt-verified points — 126 real clicks, 18 book flights, 27
  nodes, white-page win (`ending=atrus`).
- **Phone 390x844 dsf 1, real touch:** tap-to-start, the same line under
  touchscreen taps — 120 real taps, 18 flights, the same win.
- Screenshots: attract, first frame, hover, red-book panel, ending card, both
  form factors' finals (`/tmp/forge/scratch/e/20261227-053423/shots37/`).

## The find, and its refutation (recorded so round 38 does not re-hunt)

Nothing player-visible survived the brief's taxonomy; the traps are in the
README's round-37 note:

1. **Library dimness is sanctioned** — the #9181 hearth wash is the look;
   shelves, spines and the book stands read at a glance.
2. **Garbled brother voice is by design** — it clears as the pages come home.
3. **90-degree snap turning and the cut-and-fade walk are look-page laws** —
   the still-camera pose law; no free mouse-look is not a gap.
4. **Six phone travel steps fell back to the hook — driver, not game.** The
   exact-centre probe is stricter than the #10159 thumb-rescue law round 33
   measured live; a real thumb tap inside one radius lands.
5. **Two "centre-miss" boxes (`dockBeach`, `backPath`) are terrain-scale
   projected bboxes** (backPath projects 2277 px wide at desktop) whose centre
   pixel sits off the mesh / outside the viewport; every real click lands.

## Driver lessons for the next MYST round

- Compare `elementFromPoint(...).tagName` to `'CANVAS'` — never a composed
  string (`className` broke the compare and rejected every point: run 2).
- Intersect projected tap boxes with the viewport before sampling candidate
  points; a terrain-scale bbox centre can sit off-screen (run 1 clicked at
  x=1849 in a 1280 window and fell back 100%).
- Wait for a `link` flight to land before reading `message` (#9911 holds the
  arrival caption until the rider).

## Gates

- `npx eslint` on changed files clean; `lint:myst`/`lint:mario`/`lint:fps`/
  `lint:ai`: 0 errors (warnings pre-existing). `npm run build` clean.
  `mystcheck` 1264/0, `mystviewcheck` 132/132, `mystplay` 58/58.

## Next queued game

Nothing claimed beyond #11901 — the never-dry ladder re-falls at the next
session start. No steer, no red-main freeze at wrap (nightly green; the red
heist nightly is advisory), no halt. Lane c's FloorBoss work (#11893/#11897,
wrapped as 8716c9a) stayed out of this lane's tree.

## Open questions

None filed this session (found 0 needed no ask). Standing waiting-jon links
folded from lane d's parked report (defaults standing — never wait on them):
#11607 (GRIND CITY viaduct-park recording line; default (A) rides the #11757
PR; deadline 2026-12-28), #11399 (Zelda: Aquamentus before the Triforce
counts?; lane:qa; deadline 2026-12-28).

Fold check at wrap: `statepark read` answered lane d's parked report
(14:20:39Z); its standing waiting-jon links folded above, nothing newer.

DEPTH: lane=e work=#11901 peak=217515 compactions=1
