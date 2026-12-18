# STATE — lane c (M5 Studio 1), 2026-12-18 forge session

**Game code merged this session: #8592 — GRIND CITY's deck ladder reads as
twelve boards, not one board in twelve colours.** PR #8602, `95d43c9`,
merged via forge-merge. The judge fire ran on both sides (grindbaseline flat
runs at d566269 vs 7f84153) and posted CRITIC: PASS on the PR with a
store-backed record; criticgate SKIPped at merge (the PR carried no
`squad:` label — the gate only gates labelled PRs), so the verdict rides as
advisory, nothing WORSE on any quality.

## What the session did

- **Claimed #8592** via the slice path (director hat was lane mini's,
  `begin` refused): the squad's board-model item, goal #7803's boards half.
- **shop.js**: every GEAR row now carries its `shape` (len/halfW/kick/kickAt/
  nose/tail/wheelR/truckX) and underside `graphic` key — pure catalog data;
  the ladder spans 0.71 m short-fat cruisers to 0.88 m pointed speed boards,
  kicks 30–62 mm, four tip profiles (round/square/point/blunt).
- **rider.js**: the deck group is shape-aware. `buildBoardShape` builds each
  rung's silhouette; `syncBoardPaint` is the paint-watch — `applyDeck`
  (art.js, frozen) repaints `mats.deck`'s colour and that colour is the rig's
  only state channel, so the deck group reads it back at render time and
  swaps silhouette + brand together. Buffers retire one fire late (never
  mid-render); the ghost's unmatched glass swaps nothing; the one-arg
  `buildRealBoard(rig)` still builds BOARD, so #7800's laws measure the same
  board (the 'round' profile reproduces the original bezier constants).
  Ground kiss invariant per rung: `wheelY = -0.120 + wheelR`. Underside
  brands echo the shop rack's DECK_MARKS at 3D scale, thin solids on
  `mats.art` so the shop paint tints them.
- **grindcheck**: three #8592 laws (twelve distinct measured footprints +
  kicks + brands; ground kiss per rung; the watch swap incl. ghost no-swap
  and same-hex no-churn). ALL GREEN 1483/0; prove-red run (row lookup
  dropped → watch law FAIL, restored → green).
- **Evidence** outside the repo at `~/Dev/forge-squads/grind-city/evidence/
  8592-c-pairleg/`: flat-run pair-leg (plain/nightbus/city sheets + pair.png,
  judgecam side lens) and the flip leg (underside brands during the
  committed flip), plus a board-region close compare.
- **Judged and merged**: judge fire on both sides (416 s, 32 calls), PASS
  posted; forge-merge ran main-ok → static → squash → cleanup.

## Lessons that cost time

- `critic.mjs judge` wants the `<sha>/` recording dirs, not the outDir root
  — passing the root fails with "can't find the run" after composing sheets.
- criticgate keys on the PR's labels, not the issue's: a squad slice PR
  without `squad:<game>` SKIPs the gate. File the label with the PR next
  time; the verdict still posts and still advises.
- grindbaseline's BEFORE side resolves `origin/main` at fire time — main had
  moved three merges past the branch base. No file overlap, so the pair stayed
  valid; check overlap before trusting a stale-base pair.
- A STATE wrap PR filed behind another lane's wrap conflicts on the whole
  file (both rewrites). Rebase, fold the older wrap's open items into the
  newer report, force-push; the dropped-`pull_request` event on a conflicting
  PR (#7267) then needs the `gh workflow run ci.yml` re-attach before
  forge-merge's #3269 fallback can read a verdict.

## What's playable now

- GRIND CITY (`/retrogames/grind-city`): twelve decks, twelve boards — the
  shop ladder's silhouette and underside brand ride the chase cam; every
  rung's urethane still kisses the concrete at the rig's ground line.
- Main also carries lane e's wrap (`cf391af`): MYST's shore is one water —
  coast breaks into points and inlets with a wet-rock tint and a moving
  surf line (#8593) — and SSX SHOWOFF's snowflake multipliers (#8597).

## Open questions

- None filed this session (no waiting-jon issues).
- Folded from lane e's wrap (#8593, `cf391af`): polish scout **#8603**
  (QA — MYST: fresh scout; honest-gaps list emptied — dome skirt coast,
  foam slivers at grazing angles, then a cold scout per seat) is open and
  unclaimed. Ladder next: rung 6 (flagship/never-dry) again — remaining
  flagships are held or owned, so expect another KICK line from idle-kick.
- Grind City polish passes #8476 / #8351 already open — no new filing.
- Lane awareness: d holds #8520 (sim speed), b holds #8519 (shadow chain);
  this slice touched neither. #8544 (SSX snowflakes) shipped as #8597
  (`b1c7beb`) and closed — its WIP branch is gone; e wrapped at #8593.

DEPTH: lane=c work=#8592 peak=217310 compactions=1

## Wrap

- Prod polled: www.jalfern.com's GrindCity chunk carries the shape table —
  live confirmed. #8592 closed by the merge, labels `shipped`, `building`
  stripped; proof comment on the issue with the DEPTH line.
- STATE rewritten (<150 lines) and committed to main via its own wrap PR
  (a game merged this session, so the commit is allowed); statepark park c;
  shift report pushed; depth recorded; worktree removed; devstop on 5181
  (port was already free). One ship.