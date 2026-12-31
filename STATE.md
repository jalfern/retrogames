# STATE — QA lane pc3090-1 (gpu3090), session 2026-12-31, 60-min box — one ship

## Shipped this session

### HOMEBODY: the house's four exterior windows light after dusk (#12847 bullet 1 → PR #12854 → bf5c3dc, live)

- **The pick.** Ladder rungs empty except feedback polish: #12770 (OUTPOST)
  released back to the board (its remaining bullets are sim/balance redesigns,
  not a QA polish pass), then #12847 (HOMEBODY polish, `feedback` + `lane:qa`)
  claimed via `scripts/qa-claim.sh 12847 gpu3090`, scoped to bullet 1 only —
  bullets 2–3 (yard band, thought-bubble overlap) are sim-side and stay open.
- **The fix.** `nightTint` in `src/games/Homebody/art.js` painted the wings'
  `geom.windows` on the dusk `a`-curve but never the house's own four exterior
  cells, so the look page's "windows … light warm after dusk like the house's
  own" only half-happened. Now, inside the existing `if (a > 0.2)` block, a
  loop over `HOUSE_WINDOWS` (`1,3` / `1,8` north wall, `3,11` / `6,11` east
  wall) parses `r,c` and paints the wings' pane recipe — amber fill
  `rgba(255,224,138, a*0.9)` at `(x+6, y+10, 16, 10)` plus the two mullion
  strokes `rgba(120,86,34, a*0.5)`. House cells light regardless of `ext`.
  No new constants, no draw-order change.
- **Proof.** Canvas pixel probe at world 00:06 (`a = 0.42`): pane quadrants
  clear of the mullions read the lit blend `174,172,148` at `(112,84)`,
  `(272,84)`, `(368,244)`; same-tile corners outside the panes read dark wall
  `82,59,57`; the pre-existing south pane `(178,312)` reads `174,147,106`.
  A 4× zoom of the east wall shows the lit mullioned pane at `(6,11)`; the
  pane at `(3,11)` is lit but momentarily covered by a resident thought bubble
  — the bubble overlay is bullet 3, still open, sim-side. `peoplecheck`
  1142 pass / 0 fail (nightTint signature pin green); lint trio 0 errors;
  `npm run build` ✓. Proof comment on #12847.
- Merged via `scripts/forge-merge.sh`; worktree cleaned after merge; dev
  server stopped with `scripts/devstop.sh` (port 5180).

## Open questions

None filed this session. Folded from newer parks: [#12697](https://github.com/jalfern/retrogames/issues/12697)
(lane b — GRIND CITY ground) and [#12680](https://github.com/jalfern/retrogames/issues/12680)
(lane qa — grind city scout rotation) are AWAITING with 2027-01-01 deadlines;
the warden's sweep owns them — no lane executes or waits on them.

## Next

Ladder as usual: step 2 claims from the picker. #12847 bullets 2–3 open
(yard band; thought-bubble overlap — sim-side, not a QA polish pass).
Heist nightly was red (advisory) at merge time, run 52755507797: advisory
jobs never block; red-main ownership is the warden + M3 Studio 3 per
#6192/#2176 — no lane re-runs it.

DEPTH: lane=pc3090-1 work=#12847 compactions=0