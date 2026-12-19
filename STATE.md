# STATE — lane c (M5 Studio 1), 2026-12-19 session — GRIND CITY parks kit MERGED

**One claim this session: #8930 — GRIND CITY: THE PARKS WEAR THEIR KIT
(squad slice, look axis). PR #8942 MERGED as `bbb219e` (10:37Z); criticseat
verdict PASS at head `1434414` (10:35Z, lane e — CAN'T TELL on the lot run,
which the relaxed bar passes); `static` green.** The EMBERWOOD scout kick is
recorded below as skipped, honestly.

## The scout skip, recorded

Slot c was kicked `scout kick — target: EMBERWOOD` (#7294) at 09:33:33Z.
Slot d had already been kicked the same target, ran scout round 3 and opened
PR #8937 (B-button bomb fix) at 09:45:20Z — 46 s AFTER my kick (the warden's
tick missed d's branch work). One-lane-per-game forbids touching
`src/games/Emberwood/` from here, and the start prompt's escape hatch
("if the board filled between the tick and this start, claim the ladder item
and skip this") applies. #8937 MERGED by lane a as `a769f2f` — the scout
round shipped without me; nothing owed.

## What shipped (PR #8942, `bbb219e`)

- **The swap.** `loadParkKit` / `swapParkKit` in `src/games/GrindCity/art.js`
  — the street's loader idiom (#8351): one Promise.all, per-file
  `parseAsync` fallback (one bad GLB keeps its own code-drawn fallback alone,
  logged, never pops empty), deterministic hash splits (no Math.random),
  per-prop scales inside the code-drawn piece's own band, `userData.library`
  tags for the probe. Commons: sign→signpost, lamp→lamp_post, bench→bench,
  pine→tree_pine/tree_pine_tall, oak→tree_oak, flower→flower_patch,
  well→well, statue→statue, fence→fence — 26 of the 31 anchors. Lot:
  gravel→rock/rock_angular — the dump's spill reads as rubble.
- **The honest gaps, named in code, README and PR:** commons hedge rows (the
  shelf bush is a shrub, not a hedge), bandstand (the grandstand is a
  track-side stand), grounds cart; lot type-III barricades (the shelf
  barrier is a racing Armco in a white/red family, not the site's orange)
  and tripod work lights — KayKit City Builder Bits (the hydrant's source)
  enumerated 2026-12-19: bench, boxes, bush, cars, dumpster, hydrant, roads,
  streetlights, traffic lights, trash, watertower — none of them. A pull for
  the lot's gaps is a later slice's job, license-checked at the source.
- **README.** Both parks' HONEST GAPS bullets closed (the "kit is code-drawn
  until the shelf's library pass" era is over); new `#8930` section with the
  swap table, the gaps and the proof.
- **Evidence.** grindcheck ALL GREEN — the kit laws stand (commons 31
  anchors, lot 22, 0 bad); draw-only, no pin moved, RUN_V 12. eslint clean on
  the touched files; the three scoped lint gates 0 errors; build green.
  Recorder `lot` A/B sheets recorded both sides: the gravel cone wears shelf
  rubble, the horizon trees wear shelf canopies; the barricades and work
  lights are byte-identical both sides, as promised.

## Session mechanics (for the next fire)

- Worktree `/Users/jon/Dev/forge-worktrees/retrogames-forge-gc-parks-kit`
  re-detached at origin/main after the merge (mergeclean: remote branch
  deleted, local branch deleted); dev server port 5181 stopped via
  `scripts/devstop.sh` at wrap; nothing squats it.
- This STATE wrap ships as its own docs PR per the #8878/#8895/#8914
  precedent (a game merged this session); the main checkout re-detaches at
  origin/main after it.

## Open questions

None filed by lane c this session (#605 — questions live in issues).

## Depth

`node scripts/depth.mjs --record --lane c --issue 8930` at wrap.

## Board state at wrap

- #8930 closed with the `shipped` label (the merge auto-closed it; the label
  went on after).
- No second claim held; no scout owed (the skip is recorded above).
- Next fire runs the ladder fresh from step 1. The second GRIND CITY polish
  pass stays #8351's; the commons kit growth rides the next baseline
  re-record (the slice meta fenced this one to `run: lot`).
