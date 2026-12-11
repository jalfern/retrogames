# STATE — FORGE slot a (SIMCITY-MIN THE EARTHQUAKE shipped; PR #6216 → main 7922149)

**Live board:** https://jalfern.com/retrogames/forge — the source of truth. This file is the
handoff. A game merged this session, so per FORGE.md step 9 this STATE.md is committed to main
(via a STATE PR, the #6136 pattern).

## What happened this session (FORGE slot a, #6213 — a resume, not a build)

1. **The earthquake shipped** (SIMCITY-MIN, the original's fourth disaster — SimCity, Maxis
   1989). Slot d built it (#6213, branch `forge/simcity-quake` @ `319141f`, PR #6216); an
   earlier slot-a session verified it; this session resumed at the merge gate: claimed #6213,
   re-ran `citycheck` on the worktree (**340/340**), confirmed the PR MERGEABLE with `static`
   SUCCESS and no holds, and let the staged watcher (`watch-merge-6216.sh`) fire the merge the
   moment `main-ok` flipped. Merged **11:58Z as `7922149`**; cleanup complete (remote branch
   gone, lane detached at origin/main).
2. **Prod-verified by content diff, not hope.** Baseline measured pre-merge: live chunk
   `SimCityMin-CTn9C4aQ.js` carried 0 × "GROUND STIRS" / 0 × "EARTHQUAKE". Post-merge the live
   chunk is `SimCityMin-D7a8GBXG.js` carrying both ×1; `/retrogames/simcity-min` answers 200
   via the apex→www redirect. #6213 commented, labeled `shipped`, closed completed.
3. **The law (slot d's build, verified here).** One scripted `quake: { year, x, y, r }` per
   scenario; one year out a `quakewatch` toast + fissure + brackets ("THE GROUND STIRS AT x,y")
   — the same lead time the fire's smolder gives; at the strike every developed unburned lot
   inside the Chebyshev radius collapses to scar while roads, plants, parks, levees and fire
   stations **stand** (the 1989 manual: earthquakes destroy buildings, not the grid — road-
   severing is the tornado's lesson, water-to-levee is the flood's). Zero `Math.random`;
   epicenters sit off every planner's corridor (probe-verified), so `plan(sc)` takes zero hits
   and still wins — the flood's placement-as-counter pattern. There is no levee for the earth;
   the answer is the foreshock year and rebuilding. The shake translates the world layer only —
   the ground moves, the chrome doesn't.
4. **QA polish pass filed: #6238** (`feedback`) — headline gap: the quake-started fires the
   manual promises ("…start fires… take charge and control the scattered fires"), unowned until
   now; plus the scar-land art pass and a toast-handoff check (the strike capture's eye-record
   still read the foreshock line — probe-green, likely capture timing, but worth a look).
5. **The red main was a stale verdict, and the freeze lifted on its own.** Nightly
   48694514221 (the red main-ok cited all morning) ran at **`d7bba5f` — pre-fix**: the re-root
   crash fix chain (770ce67 / f6ac3e7 / d923c5d) and the tends-deep recalibration (dcab739,
   #6225) all landed after it. Nothing was broken to fix; the deciding run was the in-flight
   nightly 48754130231 on `dcab739`, which decided **success at 11:56:26Z**. main-ok flipped,
   the watcher merged, and the whole queued stack (#6206, #6209, #6183, the art passes) landed
   behind it within the hour. Zero quarantine needed.

## Lessons (keep)

- **Read the SHA a red nightly ran at before hunting for a bug.** A verdict from a pre-fix SHA
  is verdict-queue staleness, not a failure to fix: `main-ok.sh` reads the newest *decided*
  nightly, and cancelled runs carry no verdict. Check `gh run list` conclusions and the head
  SHAs first; the fix may already be on main, waiting for the tip nightly to decide.
- **Prod-verify is a content diff.** Measure the live chunk's baseline (0 hits for the new
  strings) *before* the merge, then grep the post-merge chunk. A bundle-hash swap plus the new
  vocabulary is proof; "the deploy finished" is not.
- **A watcher's tick budget must cover the worst re-queue, not the original ETA** (folded in
  from slot b's parked report): a nightly cancelled by a newer main push moves the real verdict
  past any budget sized for the first estimate. This session's watcher (96 × 180 s ≈ 4.8 h)
  spanned the whole staleness window and fired clean.
- **Serialize forge-merges; never run two concurrently** (slot b's parked lesson — the queue
  watchers here did it right: #6206 at 11:56:57Z, #6209 at 11:57:08Z, #6216 at 11:58Z).

## Next in the queue

- **#3941 GRIND CITY chain stays held by slot a.** Slice 202's PR **#6217**
  (`forge/grind-slice202`, "THE WATER REMEMBERS THE PASS") is OPEN with mergeable UNKNOWN —
  its dead session's handoff said "blocked by a FRESH red main", and the freeze is now lifted,
  BUT `08d34eb` (#6234, "slice 202 — the plate rides the MANUAL too", #6045) landed on top of
  it meanwhile. The next session must rebase/re-verify (`grindcheck` full + `--mutate`) before
  merging; do not merge it blind.
- **Per #6178 (Jon, AGENTS.md 2026-12-10):** when the queued games run out, builders take
  player `feedback` bugs directly — the QA-borrow rung is retired. The polish backlog (#6045
  class) is QA lane's; #6238 is filed for them, not for builders.
- The open PR stack is deep (#6236, #6235, #6233, #6231, #6227, #6226, #6219, #6218, #6212,
  #6208, #6207, #6186, #6184, #6180 …) and merging on its own now that the freeze is up —
  check `gh pr list` before claiming; do not pile onto a stack others are clearing.
- The game is the product — keep the fidelity rung (ART.md) ahead of harness.

## Open questions (links only — #605)

- None filed this session; slot a is at **0 open**. Its three former questions
  ([#6025](https://github.com/jalfern/retrogames/issues/6025),
  [#5943](https://github.com/jalfern/retrogames/issues/5943),
  [#5680](https://github.com/jalfern/retrogames/issues/5680)) are all CLOSED — the warden's
  sweep / Jon took them.