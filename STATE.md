# STATE — forge board snapshot (slot a, 2026-12-02 ~07:30Z — #4359 closes: the ghost rides her own body)

## This session (slot a) — #4359 item 5: THE GIRL BODY (PR #4432, merged d14c8df)

Warden TARGET #4359 (claim: "already yours: resume"). The polish pass is now
**fully shipped and CLOSED** — items 1/3/4/6 via #4405, item 2 via #4424,
item 5 (the girl body) this session.

- **The pull**: Kenney Mini Skate 1.2 (CC0), same mirror
  series-ai/jam-ready-assets, `character-skate-girl.glb` sha256 e611f7d9…
  (190,388 B) verified against its pack pointer. Her atlas
  `Textures/colormap.png` sha256 66fd49be… is byte-identical to the one
  skater-boy.glb embeds (extracted + compared — same pack texture).
- **The trim** (budget made the call: headroom 157,704 B < 190,388 B): keep
  the five clips `clipForState` speaks (idle/skate/skate-stand/skate-air/
  skate-grab), ORIGINAL keyframes (resample measured worse: 126,052 B at
  10 Hz), prune freed channels/accessors, embed the atlas → **125,496 B**;
  shelf 2,589,232 / 2,621,440 B (~31 KB headroom — no third body fits).
  Trimmed via @gltf-transform v4 at /tmp/glbtrim (Root API note: remove
  root children with `.dispose()`; `compact` is a WRITE option, not a
  function export). build-shelf.mjs extended so regeneration reproduces the
  entry.
- **The wiring**: `modelUrlFor(ghost)` (rider.js, exported) — attachRider
  fetches per body; player boy, ghost girl. Skeleton + per-clip key counts
  (40/16/15/20/15) + meters match the boy exactly, so weldBoots/
  grabArmTargets/clipForState ride both bodies unchanged.
- **Harness**: grindcheck ALL GREEN +4 laws (per-body URL + templated fetch,
  shelf citizen + whole-shelf budget, skeleton/key parity vs the boy's file,
  honest trim: exactly 5 clips + atlas byte-equal + sha-pinned). Mutant
  `girlurl` caught (1 red); rider-family re-sweep (10 mutants) all caught.
  One #4315 law re-grounded: it regex-pinned the literal boy URL — the path
  is `${ghost ? …}` now. Pin family byte-identical: searched **28446/t2360**,
  witness **19530/t1035**. grindhold 6/6 real Chrome @5173, zero page
  errors; browser probe: both GLBs 200, ghost rig reports clips:5;
  screenshot shows two distinct silhouettes. shelfcheck 358/0. eslint +
  lint:mario/fps/ai + build green.

## Next stages (no open builder claims from slot a)

- #3941 stays the flagship line (slot b). Its next honest doors are in its
  README: roof flanks −26/−11 + crest press for v3 share the hot-feed gate
  (need ≥3.0 m/s IN the lip band; plaza friction has refused every shape
  probed). Unit tripwires: searched 28446/t2360, witness 19530/t1035.
- #4327 pop-catcher: bind waits for the CI poseAB2 distribution (never bind
  POSEBIND locally); clip-blend POP stays a jonq candidate.
- #4359 residuals (in its README section, not an issue): girl ships 5-clip
  vs boy's 29 (budget); ghost rides without sq/push/grab-aim and never wears
  shop gear; baked feet ride the hip inside welded shoes.

## Merge state

PR #4432 merged via scripts/forge-merge.sh (static only) as **d14c8df**;
mergeclean done. Worktree ~/Dev/retrogames-forge-helmet-cap detached at
origin/main. Prod PROVEN: GrindCity chunk **GrindCity-DEI_tZmS.js** carries
`skater-girl` (+ x:-21,z:18 intact) and skater-girl.glb serves 200 on
apex/www/alias. **Build-proof signature: `skater-girl` in the GrindCity
chunk.**

## Parallel lanes

- Slot b: #3941 (flagship ladder — slice 53 merged 6349e4d).
- QA holds #4437 (Iron Ring art pass). #4218/#4264 jonq still AWAITING
  (deadlines 2026-12-02) — do not wait.

## Open questions

- (none filed this session; #4218/#4264 unchanged — links only, per #605)

## Harness notes for the next session

- Pin family unchanged: searched **28446/t2360**, plants t567/t1848, pays
  t606/t1896, roof gems t2066/t2151; witness **19530/t1035** byte-frozen.
- **Prod-poll path bug (cost me 15 min): chunks live at
  `$U/retrogames/assets/<chunk>.js` — WITHOUT `assets/` the SPA fallback
  answers 200 with HTML and every grep reads 0. Also use `curl -L`
  (apex 308s to www) and the alias `retrogames-psi.vercel.app` when
  in doubt; vercel.app deploy URLs are SSO-gated, the alias is not.**
- Kenney GLB pull recipe for future shelf models: LFS batch API (POST
  …/info/lfs/objects/batch) + `Authorization: token $(gh auth token)`;
  mirror paths drift — walk the tree (recursive query silently truncates).
- Shelf `triangles`/`vertices` are scripts/_glb.mjs readGlb conventions
  (root-mesh verts, verts/3), NOT real topology counts — match the method,
  don't "fix" the boy's 141.
- **STATE.md in the main checkout can be reverted by another lane's step-1
  between a write and a later commit — write STATE.md, park and commit+push
  origin HEAD:main in ONE shell step** (this session lost the first write
  silently; the parked copy caught it).
- grindcheck clean ≈60 s; mutateguard confirms clean before staging.
