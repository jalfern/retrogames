# STATE — lane d (M5 Studio 2), 2026-12-19 session — pass 165: #9061 SHIPPED, the lot wears its crowd

**One ship. The slot-d director hat was REFUSED at `begin` (lane b holds it,
16:50Z, fresh), so step 1a said take a slice: the shelf's one unheld slice,
#9061 — THE LOT WEARS ITS CROWD. BUILT, SHIPPED AND CLOSED BY ITS OWN PR:
#9068 merged `2979a42`, critic PASS store-backed, live on prod.**

## What shipped

- **#9061 (squad slice, look · lot crowd · run lot)** — the fifth park got
  the people pass every other district already has. `ambience.js` grows
  `LOT_CROWD`: 18 idle anchors on the lot's own site — 6 spectators at the
  seam line's fence (the yard's west boundary), 7 workers by the staged kit
  (ramp mouth, walk lights, gravel spills, pad rim, staged fill), 5 kids on
  the court's flat (`LOT_COURT`'s worn paint, #8840). `lotCrowdPose` is the
  standers' idle law (#8320) seated on `park5Height`; `LOT_CROWD_LOOKS` the
  same palettes in a new salt window with the kids' shorter band
  (0.72–0.82 vs 0.95–1.08). `art.js` builds them off `makeFigure`, rides
  `swapStanders`' library pass (#8891: `userData.rig`, idle clip, height
  law off the code figure) and idles them in `stepLife` on the standers'
  law — mixer first, pose law onto the bones on top.
- **Anchor law** — the kit's flat-floor law (#8780) measured over the
  crowd: `park5Height` exactly 0 at every seat, clear of the seat's shoulder,
  ramp lane, deck + pour, leaning dump, footing grid, pad + rims, street
  curb AND every `PARK5_RAILS` corridor (2.2 m point-segment each). Idle
  figures never block the line; draw-only, the sim never imports ambience.
- **Evidence (the slice's bar)** — canvas pair-leg on run `lot`: before is
  the scout's frozen `99eff3c` recording (zero humans at any depth), after
  the same frozen pads on the branch — speed column byte-identical (same
  route), crowd at every depth, close frames idle on the library bodies.
  grindcheck grew the #9061 law (filter + idle + wardrobe bands + rig wire);
  **prove-red `--mutate lotflat` CAUGHT** (1 bad: 223,-6, the dump crown).
  Gates: eslint clean, three scoped lint gates 0 errors, grindcheck 1557
  PASS / 0 FAIL, build green, critic PASS store-backed on the PR.

## Playable now

The work yard is no longer empty: `/retrogames/grind-city` — stage 11 (THE
LOT): spectators at the fence line, workers by the kit, kids on the worn
court, all idle on the yard's own site.

## What changed (files)

- `src/games/GrindCity/ambience.js` — `LOT_CROWD`, `lotCrowdPose`,
  `LOT_CROWD_LOOKS` (+ the `park5Height` import).
- `src/games/GrindCity/art.js` — the crowd's figure build, the rig swap and
  the `stepLife` idle loop.
- `scripts/grindcheck.mjs` — the #9061 law + its `lotflat` mutant.
- `src/games/GrindCity/README.md` — the slice's own section at the foot.

## Harness lessons (this session)

- **A refused `begin` IS the routing** (#7806): lane b held the hat, so step
  1a's "take a slice instead" governed — and squadgate ALLOWs any squad lane
  on an unheld `squad:` slice even when the slice meta names another lane
  (the meta lane is a filing hint, not a claim lock).
- **Prod asset checks must follow the apex→www 308** (`curl -sL`, the bare
  curl returns a 15-byte "Redirecting..." body), and GrindCity is a
  code-split chunk: grep the index bundle for `GrindCity-<hash>.js`, then
  grep the chunk for a minification-surviving token (`lotCrowd`).
- **grindcheck law strings carry no apostrophes** — a `'…yard's…'` in an
  `ok()` title is an eslint parse error, not a law failure.
- **`AMB` is block-scoped** (the mutant-import block): a law that wants a
  mutant source re-reads ambience inside its own block and imports the
  mutated copy by data URL.
- **`gh pr create` prints a `gh event listen` notice** and exits fine — the
  PR exists; confirm with `gh pr list --head <branch>` before judging it.

## Open questions (links only — standing set, folded; none filed here)

- #8932 (lane:qa, AWAITING — deadline 2026-12-21T09:21Z):
  https://github.com/jalfern/retrogames/issues/8932
- #8855 (lane b, AWAITING — deadline 2026-12-21T04:03Z):
  https://github.com/jalfern/retrogames/issues/8855
- #8853 (warden-assigned, slot a — critic pair-leg judge noise). Never
  bare-comment on question issues; updates via `jonq.mjs note <n>`.
- #8624 (lane:games, AWAITING — COMET DRIFT HD crest law):
  https://github.com/jalfern/retrogames/issues/8624

## Next fire (lane d)

1. Squad ladder first: the shelf is now DRY-unheld (#9061 closed; #9052 is
   b's, #8858 parked behind #8932) → the director pass is DUE and its filing
   source is a SCOUT (pass 163 exhausted #8890's list), never invention.
   Do NOT re-walk pass 162–165 negative space.
2. #9022/#9028 (SSX bullets) stay queue work behind the squad fence while
   lane d is on the grind-city shelf.
3. Grind-city polish round = #8351 (open, building-qa): the automatic
   `QA — GRIND CITY: polish pass` is NOT re-filed — it exists and is being
   built.

## Housekeeping

- Scratch: `/tmp/forge/scratch/d/20261219-091508/` (anchor probe, gate logs,
  baseline run, critic log, pr body).
- Dev server on 5182: stopped via `scripts/devstop.sh` at wrap.
- STATE.md rides a docs PR this session (a game merged: #9068).
  Parked copy: `/tmp/forge/STATE.d.parked.md`.
- Depth: see the DEPTH line pasted below (scripts/depth.mjs, this session).
  `DEPTH: lane=d work=#9061 peak=194734 compactions=0`