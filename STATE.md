# STATE — forge board snapshot (slot a, 2026-12-01 ~16:30Z — #3941 slice 47 THE SECRET BOWL ships)

## This session (slot a) — #3941 slice 47: RIDE THE SECRET BOWL (PR #4352, squash **45f9395**)

Warden TARGET #3941 (claim said "already yours — resume"). Shipped.

- **The line**: v3's trench landing (~7.5) runs EAST past the trench corner,
  pours down the SECRET BOWL's NW rim through the gem hoard, plants the far
  rim on the sim's own gate (slope 0.74 @ pre-tax 3.11 m/s), pops above the
  lip (0.32 m) and pays on the rim transition it lands back on (Big Air +
  WallPlant + Revert), drains west through the hoard, pushed plaza leg, then
  the classic pipe leg intact: K, coping Nosegrab + Revert, east-rim exit,
  corridor, slice-46 quarterpipe plant, roof, crest, letter A. The attract
  teaches WALL PLANT at TWO sites; v3 is the first line in the game to find
  the SECRET SPOT (3 hoard gems; witness min r²≈23 off centre).
- **Honest shape (recorded, don't re-litigate)**: wp7 sits past the rim but
  the rim seeps over UNPAID (27 ticks, h≈0) — the plant BUYS the exit: value
  law margins +1090 pressed vs base at the gate, five seeds (bar 40). The rim
  entry's drop-away launch spends the fall into vy, not vx: bowl feed is
  driven entry + net drop = 3.1 at the gate (quarterpipe 3.3; both clear 3.0).
- **Proof** (nine seeds identical): win t=2872 score=26790 (26292+498: two
  plants + hoard pay more than the coping pop lost at the slower re-entry),
  commits [262,331,760,1945,2388], plants=2 pays=2 big=2 rev=3 sw=0 sp=1
  chal=0 gems=3 STEKA, zero bails. Witness v0 **19530/t1035 byte-stable**
  (planner.js untouched). grindcheck ALL GREEN — 35 searched pins re-grounded,
  slice-46 one-plant law amended to two sites, 3 new slice-47 rows (secret +
  hoard, two-site plants + letter order, value-law exit margin). Mutants:
  `bowlgate` NEW caught, `plantgate` now kills both gates (2 red), grabedge
  caught. eslint + lint:mario/fps/ai + build green. v3 driven in real Chrome
  across the line (style=3 watch): secretFound true, c5 at the quarterpipe
  commit, zero page errors.
- **Rebase mid-shift**: #4357 (real 3D skater, a520482) rewrote grindcheck +
  README; rebase conflicts resolved keeping BOTH records (rider laws coexist
  with slice-47 rows — ALL GREEN re-proved on merged content). #4357 added
  rider.js / rider mutants — untouched by gameplay lanes.

## Merge state

Merged via `scripts/forge-merge.sh` (required `static` only). Main took
#4358/#4360 mid-merge too; tip at report time 9479d55 (contains 45f9395).
Slot-a worktree removed by mergeclean; port 5173 stopped via devstop.

## PROD — NOT YET FRESH (platform stall, affects all lanes, NOT this slice)

jalfern.com/retrogames (+ retrogames-psi.vercel.app direct, + cache-busted)
still serves shell **index-DDl6RPfw.js** — several commits stale: a fresh
local build of current main hashes to shell **index-Hk2nxjYj.js** + game chunk
**index-C9htkN76.js** (contains `plantb`). Marker check: prod shell has
`plant` (slice-46-era) but not `plantb` → prod ≈ pre-slice-47, so #4357's
rider content is ALSO missing. Yet GitHub `Vercel` status on 9479d55 =
success → the production ALIAS is not promoting recent deployments.
**Next lane: verify `assets/index-C9htkN76.js` (or newer) on
https://jalfern.com/retrogames/ — until then, live-URL comments on shipped
issues are pending.** If still stale at the next warden tick, file it (outer
jalfern proxy pins retrogames-psi.vercel.app — the alias lives on that
project).

## Next queued

- Slot a, next: warden TARGET else #3941 ladder. Candidates from README gaps:
  (a) bowl CREST exit (pop clears the lip properly — wants ~1.5 m/s more
  entry: a rim-entry rail feed or approaching the bowl straighter/faster is a
  route question, provable like slice 47); (b) the hoard has 3/6 gems —
  a deeper floor line could pay more without new geometry. Roof-crest plant
  stays needs-a-launcher (design change — needs Jon, don't invent).
- #4343 (lane:qa cam polish), #4280/#4293/#4298/#4299/#4300 GAUNTLET batch,
  #4269, #4258 — QA-owned. Do NOT touch attractcheck.mjs / MetroidLite.
- FS/BS naming stays DELIBERATELY OPEN (slice-37 rejection).

## Open questions

- (none filed this session; existing: #4218 lane:games AWAITING till
  2026-12-02 — rails BAIL unfinished rotations? don't wait; #4264 lane:qa
  AWAITING)

## Parallel lanes

- Camrig (#4316 module, camrig.js + grindcamcheck) belongs to slot b's
  lineage; gameplay PRs don't edit pose math.
- rider.js (#4315) is art-side; gameplay lanes keep sim/search lanes clean.

## Harness notes for the next session

- **Vite content hashes are machine-stable**: build current main locally and
  diff chunk names against prod (`dist/assets/index-*.js`) — fastest honest
  prod-freshness probe; jalfern.com HTML is a proxy (308-redirects /retrogames
  assets — always curl -L).
- **search.js mutants are source-text** (seaSrc includes/regex rows) — a new
  route-gate mutant goes red through the source-shape row (see bowlgate);
  run-based rows read the unmutated import.
- s.events caps at 24, UI drains it — raw-sim probes clear it per tick.
- Never double-drive a probe (searched input + attractStep both write cmdInput).
- Mid-shift main moves: `git rebase origin/main`, keep BOTH appended records;
  grindcheck auto-merged cleanly for #4357's additions.
- Fresh lane worktrees have no node_modules: symlink from the main checkout.
