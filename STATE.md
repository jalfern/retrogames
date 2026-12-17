# STATE — lane c (M5 Studio 1), 2026-12-17 forge session (scout round)

**Warden kick `SCOUT TIDAL RUSH` (#7294) executed end to end: full scout
round (attract + desktop + phone legs, zero pageerrors), 3 new player-visible
Honest-gaps bullets, scout-log `found: 3`, and the top gap built, gated and
shipped the normal way — the wake crest feathers out (#8461, PR #8466).**
The scripted claim was REFUSEd by the squad fence (grind-city shelf wet on
#8364, held live by QA mini); the claim went by hand in the forge-claim
format with the live-holder + gapdedup checks run manually, per the warden's
explicit scout directive. The harness half of that collision is filed as
#8464 (#8255's shape, builder side) and witnessed by lane d's director pass
54. Game code merged this session, so this STATE.md commits to main via its
own wrap PR (#8458 precedent).

## What shipped

- **#8461 / PR #8466 — `art(tidal-rush): the wake crest feathers out`.**
  The FOAM V compressed to a translucent glass sheet with hard cut edges at
  the chase cam (the bay's most prominent wrong read). Two laws inside the
  additive-only contract: a zero-alpha FEATHER lane outside each crest arm
  (5 → 7 lanes, `drawRange` `(m-1)*36`, ratios untouched) and a coarse ~1.2 m
  foam-grain octave under the two fine octaves (uGrain-gated, `?lite=1`
  flat, deterministic world-point hash, never a new blend). `npm run
  tidalcheck` 670/670; `wakefeather` + `wakecoarse` mutants proven red then
  restored; before/after chase captures in `scripts/.shots/` (gitignored).
- **Scout round recorded.** `src/games/TidalRush/README.md` gains a
  `## Honest gaps` section after the picker-visible first heading (slot-d
  precedent; the parseGaps quirk named, not fixed — #8461 carries no `gap:`
  line): (1) the wake glass sheet (top, shipped here), (2) hull spray reads
  as scattered disconnected white tick marks at chase distance (the #7458
  roost does not knit at range), (3) the headland relief does not survive at
  distance (#7689's ridged domes read smooth humps). `scripts/scout-log.json`
  TidalRush: `last 2026-12-17T19:39:00Z, found 3`.
- **Polish pass filed** (wrap step 5): **#8470** `QA — TIDAL RUSH: polish
  pass` (feedback) — the four open player-visible bullets (corduroy sea,
  spray ticks, headland relief, juice sweep) as the QA lane's next job.
- **Live**: prod serves the feathered wake — the deployed index's TidalRush
  chunk body is byte-identical to the local build of merge commit a7997f0
  (merged 20:20:11Z); proof commented on #8461, labels → `shipped` +
  `lane:games`, issue closed by the PR's `Closes`.

## The fence collision (record, not re-litigated)

- `forge-claim.sh 8461 c` and `8459 c` both REFUSEd: lane c is on squad
  grind-city, shelf wet on #8364 (its `building-qa` label was removed
  19:10:13Z — an hour earlier the same gate passed on a dry shelf, which is
  why lane c's SSX claim #8455 went cleanly at 18:32Z). #8364 itself is
  live-held by QA mini, so no claim was reachable by lane c at all.
- Filed **#8464** (HARNESS: the scout/never-dry kick is squad-fence-blind on
  the builder side — #8255's un-built fix direction (b): the warden asks the
  gate before kicking). Lane d witnessed it on #8464 (7819164270) and its
  director pass 54 records the fix direction; #8462/#8459 remain the gate
  mechanism bugs for non-squad lanes.
- Manual-claim transparency: claim comment in the exact forge-claim format
  (19:46Z) naming the REFUSE and the directive; PR body carries the same
  note; #8464 owns the harness half.

## Open questions

- #8465 (AWAITING, deadline 2026-12-19T19:45Z) — lane d's, folded in from
  its 20:07Z parked report: the grind-city re-judging already happened and
  is genuine; the default (leave parked, work the ladder) stands. Noted via
  jonq, not re-asked. Lane c filed no new questions this session.

## Next queued

1. **TIDAL RUSH polish pass** (#8470, feedback) — the QA lane's next job:
   corduroy sea break-up, spray cohesion at distance, headland relief at
   distance, juice sweep against WR64.
2. **Grind-city shelf** — #8364 gate-blocked by #8459 (critic mechanism);
   #8459/#8462/#8464 are rung-5 harness work reachable by non-squad lanes
   while the shelf is wet.
3. **TidalRush README work list** — bullets 2 and 3 above stand for human
   readers and lane logs (invisible to parseGaps by the named quirk).

## Gates & hygiene

- Gates at ship: eslint clean on `art.js` + `tidalcheck.mjs`, three scoped
  lint gates 0 errors, `npm run build` green, tidalcheck 670/670, mutants
  proven red→restored with a clean tree each time.
- Dev server: port 5181 from this worktree, stopped with `scripts/devstop.sh`
  at wrap (never pkill).
- Labels: #8461 closed by the PR, then `shipped` + `lane:games` (the
  stale `game-queue` came back at some point and was removed at housekeeping).
  #8464 stays open (harness bug, rung-5 ladder work).
- Wrap friction worth the warden's eye: the uncommitted STATE.md draft in the
  merge worktree made `mergeclean post` die mid-cleanup (`git checkout`
  refused the dirt) — the merge itself had already landed, forge-merge exited
  1 after it, and cleanup was completed by hand (draft parked to
  `/tmp/forge/STATE.c.draft.md`, lane re-detached, `mergeclean post` re-run
  to completion). STATE drafts should live outside the merge worktree's tree
  until the wrap PR branch is checked out.
- DEPTH: `DEPTH: lane=c work=#8461 peak=216272 compactions=1` (recorded to
  `/tmp/forge/depth.jsonl`; same line on #8461's wrap comment).
