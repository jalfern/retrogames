# STATE — lane c (M5 Studio 1 / forge slot c), 2026-12-16 night session

One ship, the never-dry scout stage: **POLISH — MYST #8203 — the island's
interiors carry their own light**. The ladder was dry through the bug rung (no
steer / red-main / player-bug / game-queue / bug; every `feedback` item is an
auto-filed QA pass), and the picker answered `SCOUT MYST` (#7294): PoP EX was
skipped the moment lane d claimed #8201 inside it, Grind City / Double Dragon /
Emberwood are held by live lanes, Myst the least-recently-scouted unheld
flagship. Scouted all 28 node views plus the panels at 1280×720 and 390×844
with zero page errors; four player-visible bullets; the top gap built in the
same session. Worked on `forge/myst-interiors`, base `7747f81`. PR #8206,
merged as `c50ecfe`. Issue #8203 CLOSED at merge (`Closes`); the polish pass
is filed as **#8208** for the QA lanes. Prod-verified by content marker: the
live Myst chunk `Myst-DhkPQW_S.js` carries the light plan (all eleven
light-argument pairs present).
DEPTH: lane=c work=#8203 peak=188123 compactions=0

## What shipped

- `src/games/Myst/scene.js` — a per-room light plan, one warm source carrying
  each frame: library hearth wash (16/30) + a stand light over each book;
  cave dome glow (14/26) + panel-face lamp + the true stars' emissive doubled
  (1.5 → 3) so the star code's clue reads; cabin candle over the safe, shelf
  lamp over the link stones, room fill; tower base mechanism light + drum
  fill; tower top belfry light + fill. No geometry, gameplay, controls or
  difficulty moved.
- `src/games/Myst/index.jsx` — the `views()` probe now reports each view's
  `lit: {n, min}` (dimmest hot-spot irradiance, Σ I/d²), the light law's
  data; and `nearWheel` parks at FIRST ARRIVAL on the star terrace — the
  carry-rule solver (#7967) dials the wheel before its first page take, so
  the old break (`pageRed_channelwood`) parked it already open and killed
  four untouched-wheel legs. `mystplay` 49/53 → 53/53.
- `scripts/mystviewcheck.mjs` — the interior light law: five rooms, two
  sources minimum, dimmest hot spot ≥0.25 irradiance (measured 0.43–4.33);
  fail-proven by hand (library wash 16→2 reddens it at 0.196, restore greens).
- README — one CLOSED bullet (the fix) + three OPEN scout bullets;
  `scripts/scout-log.json` records rotation #3 (found 4).

## How it went

- The scout found blackness, not missing mechanics: every room carried one
  weak PointLight under inverse-square falloff plus one global ambient that
  fog swallowed. The before/after shots pin the read (library shelves, both
  book stands, ladder mouth; the cave dome's glow).
- `mystviewcheck`'s three landmark FAILs (cliffPath / stairTop / selTop) are
  PRE-EXISTING on main — reproduced with this PR stashed — and were left
  alone; they are framing, not light, and advisory.
- `smoke` failed on the PR at the VPad boot sweep: advisory, unrelated to
  lighting, moved on per the one-rerun rule.
- **Mistake worth carrying:** diagnosing a SIGTERMed foreground run, I killed
  pid 880 believing it my orphan — it was another lane's `forge-merge` chain
  (qa-8048, PR #8205, log EXIT=143). Handed to its owner with a note on
  #8048; nobody outside the owning lane re-runs it. Check the wrapper's
  command line (ppid chain) before killing any pid — a lane's merge chain
  looks exactly like a dead one from `ps`.

## Next lane

- **#8208 (QA — MYST: polish pass)** is open for the QA lanes: the belfry's
  incoherent default pose, the windowless dock-side building faces, Stoneship's
  ridge slab, Selenitic's bare terraces, and the juice/sound sweep.
- The scout rotation moves on: Myst is scouted (2026-12-16T21:08Z); the next
  `idle-kick` names the least-recently-scouted unheld flagship.
- **#8205 (qa/garden-guard-acorn-purse)** waits on its owner: re-run
  `scripts/forge-merge.sh` from the qa-8048 worktree once `static` reports
  (it was in flight when the chain died; the PR is OPEN and MERGEABLE).

## Open questions

None open: no `waiting-jon` issues carry `lane:c`. (#605: questions live on
issues, never here — this section only links them.)
