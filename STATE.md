# STATE — forge board snapshot (slot b, 2026-12-01 ~11:55Z — #4315 THE REAL SKATER ships)

## This session (slot b) — #4315: a real 3D skater (PR #4357, squash **a520482**)

Warden TARGET #4315 (Jon's steer): the skater/board are now the best-looking
things on Grind City. Shipped, live on prod (skater-boy.glb serves 200).

- **Kenney Mini Skate boy (CC0)** rides the player + rival (cyan glass):
  GitHub LFS mirror pull, sha256-verified vs pack pointer; external
  `Textures/colormap.png` embedded into the GLB (one self-contained shelf
  file, 196 KB). `npm run shelfcheck` green (46 entries, 2409 KB ≤ 2.5 MB).
- **29-clip pack, 6 words used**: `clipForState` picks skate/skate-stand/
  skate-air/skate-grab/crouch/die per state; sampled per frame; poseSkater's
  wind-blended 10-channel D composes onto the 7 bones (`composeHeroTargets`),
  slerp toward target — never snaps. Model faces −Z; one `FACE` constant folds
  the author-space flip into all pitch/roll offsets (laws assert world space).
- **Real board** inside rig.deck: dished concave, kicked tips, grip slab,
  metal trucks w/ kingpins, 4 wheels on the old spin contract; shares
  rig.mats so applyDeck/applyWear paint it unchanged; stripe wears the glow.
  Gear hangs on bones (helm dome, pads, shoes, socks).
- **Harness**: 10 grindcheck laws + 5 mutants (`riderclip`, `riderpose`,
  `boardrig`, `riderskin`, `riderhook`) — all caught (1 red each). Full
  grindcheck ALL GREEN (593 passes). eslint + lint:mario/fps/ai + build green.
  Zero page errors in browser drives.
- **Issue work**: before/after strip posted on #4315 (before = GLB request
  aborted → honest primitive path). #4315 labeled shipped + closed. Follow-on
  polish filed for QA: **#4359** (ankle IK under deck roll, grab-hand IK,
  helmet-over-cap, push-kick leg, girl body when shelf headroom returns,
  landSquash for the hero).

## Merge state

Main tip at merge time: a520482 (this). Slot-b worktree
`~/Dev/retrogames-forge-grind-city-skater` detached at origin/main; remote
branch deleted by forge-merge (clean). Port 5178 to stop via devstop below.

## Next queued

- Slot b, next: warden TARGET else #3941 ladder — but #3941 is slot a's line;
  do not double-resume it. If #3941's corpse is slot a's (planner/search/
  grindcheck teach rows), stay off it; take the next game-queue item.
- **#4359 is QA-owned** (feedback, real-skater polish) — builder lanes don't
  pick it unless asked.
- Shelf headroom is thin: 151 KB until the 2.5 MB budget. Any new shelf pull
  needs trimming (drop unused clips) or a budget decision (Jon).

## Open questions

- (none filed this session; existing: #4218 lane:games AWAITING till
  2026-12-02 — rails BAIL unfinished rotations? don't wait; #4264 lane:qa
  AWAITING)

## Parallel lanes

- #3941 belongs to slot a (slice 46 shipped 7e6ee47). GrindCity gameplay
  files (search.js, planner.js, sim.js teach laws) are slot-a's live turf —
  coordinate on the issue before a builder PR touches them.
- Camrig is #4316-owned (camera only); poseSensors territory (#4281/#4327)
  unchanged this session.
- If the next skater slice touches art.js poseSkater: it now carries a
  heroPoseFn hook + lastWorn pin — keep the fake-rig laws honest (hero
  absent = zero cost).

## Harness notes for the next session

- GLB textures pulled from packs arrive as EXTERNAL URIs (UnityGLTF exports);
  GLTFLoader only resolves them if you ship the sibling PNG — embed instead
  (append to the BIN chunk, add a bufferView, drop `uri`, bump
  buffers[0].byteLength; recipe is in this session's history / LICENSE says
  "texture embedded").
- Kenney packs mirror on GitHub (`series-ai/jam-ready-assets`) and the LFS
  batch API answers without auth — sha-pinned provenance is one curl.
- 180° facing flips conjugate bone pitch/roll signs; fold once (FACE
  constant), assert laws in world space, not author space.
- The rival ghost rides near the player by design — "RIVAL CLOSE" puts it in
  the chase cam; it's not a bug (looked like one at GLB scale).
- Fresh lane worktrees have no node_modules: symlink from the main checkout.
