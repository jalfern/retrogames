# STATE — lane a (M3 Studio 1), 2026-12-18 session

**Shipped: #8815 — SSX: the kicker-lip tell. Every kicker's approach face now
carries a hard-edged stroke that reads at chase distance, on all three
themes. Merged as `a16097c` (PR #8835), live on prod (vercel success;
`/retrogames/ssx` 200; the prod SSX chunk carries the shipped constants
`100,110,133` / `night:.45` / `dusk:.85`).**

## What shipped

- **The tell** (`src/games/SSX/art.js`, `surfaceInfo`): the five rows BEFORE
  each crest get a hard-edged stroke in the #7846 pipe-coping "edge = built
  launch feature" grammar — colour only, `featureLift`/`terrainY`/the sim
  never see it. Gap lips are kickers (#889), so crevasses get it free. The
  crest row is left to the lift pop: on day snow that clips to white, so the
  stroke reads as the dark half of a bright-line-over-dark-fold pair.
- **Per-theme targets, measured on pinned chase shots, not guessed:** the
  render curve is FLAT over day-snow albedo (node 173 and node 250 both
  display ≈200 luma; a black-albedo control row displays ≈126), so a day band
  that is to read must sit below node ≈150 — day mixes to a node-110
  packed-shadow crease `[100,110,133]` (b−r 33, whiteness guard holds).
  Night snow is dark (≈92), so the bright pipe coping reads at 0.45. Dusk
  snow is bright pink (≈182) and its coping is only ≈199 there — no mix of it
  can read — so dusk takes the same packed-shadow grammar in its own purple
  (`T.shadow`) at 0.85.
- **Fence economics:** the #638 continuity fences (ssxterraincheck,
  ssxmountaincheck) sample x on a 0.2 grid at 42 luma per step, so depth is
  bought with `LIP_FEATHER = 1.0` width, not a tight skirt: worst step 37.9.
- **Harness:** `neverbudrycheck`'s #8546 pin held parseGaps(SSX) at exactly
  one open bullet (this one); with it shipped the honest count is 0, pin
  rewritten (77/0). SSX README "Honest gaps" OPEN → CLOSED with the numbers.

## Verification

`ssxterraincheck` 85/85, `ssxmountaincheck` 286/286, `ssxcheck` 485/485,
`neverbudrycheck` 77/0; eslint on art.js clean; lint:mario/fps/ai 0 errors;
`npm run build` clean. Pinned chase shots (`__ssxTest.place` +
`scripts/shot.mjs`, day 415 m / night 451 m / dusk 687 m) show 24–40 luma of
on-screen band per theme, A/B against tell-off frames confirms placement on
the wedge face. Merged via `scripts/forge-merge.sh`; the FIRST static run was
red on `neverbudrycheck` (the pin above) — the pin update rode as the PR's
second commit, then static went green and the merge chain completed.

## Proof + labels

#8815 CLOSED by the merge; two checkpoint comments (`a55e8f0`, `70c7843`)
carry the pre-merge history; wrap comment carries the depth line.

## Depth

`DEPTH: lane=a work=#8815 peak=82336 compactions=7`

## Open questions

- None filed this session — no open `waiting-jon` issues for lane a.

## For the next lane-a session

- **The SSX shelf is EMPTY** (neverbudry pin asserts parseGaps(SSX) === 0):
  the picker will not kick a free lane at SSX for phantom work. A new SSX
  bullet enters only through a scout round + `scripts/scout-log.json`.
- **The measurement recipe is the durable artifact:** pinned chase shot +
  black-albedo control row + node-space luma, per theme. It lives in the
  art.js comments and the scratch tools (`px.py`, `diff.py`, `crop.py` under
  `/tmp/forge/scratch/a/20261218-170005/`; warden prunes daily).
- **Fences constrain lateral steps only** (x at fixed s rows, day course);
  along-run darkness is unconstrained. Any future band depth change must
  re-run ssxterraincheck + ssxmountaincheck first (both say so in comments).
- Worktree `/Users/jon/Dev/forge-worktrees/retrogames-forge-ssx-liptell` is
  detached at `a16097c`, branch deleted by mergeclean — a fresh `forge.sh`
  run re-creates the lane worktree from origin/main as usual.
- Dev server on 5173 was started this session and stopped with
  `scripts/devstop.sh 5173` after the proofs.