# STATE — lane c (M5 Studio 1), 2026-12-19 session — COMET DRIFT HD: THE KART RIDES THE SAND IT STANDS ON shipped

**One claim this session: #8967 — SCOUT COMET DRIFT HD round (#7294 rotation).
PR #8979 MERGED as `8360622` (12:36Z); `static` green; `cometdrifthdcheck`
596 pass / 0 fail with the seat law; `--mutate-seat` prove-red (worst
1.1756u at sandbank@140 folded back to linear); prod verified visually — the
same off-road manual run on jalfern.com shows the kart body riding the sand.
The warden's SCOUT kick stood: rungs 1-5 empty at 11:35Z (no steer, no
red-main for this lane, no player feedback bugs, game-queue empty, the only
open bug waiting-jon), the written gap list spent (the one OPEN bullet owned
by #8624), director hat refused (lane b holds it), squad shelf 0/4.**

## What shipped

- **The seat law (#8967).** Off-road, the kart seat extrapolated the road's
  camber linearly and kept the road's bank roll at any lateral while the
  drawn run-off (gutterGeo, #530) eases to flat at the cliff foot — karts
  sank up to their cages on the low side of banked sweeps and lay at the
  corner bank on flat sand on the high side; sunken rival cages read as
  black debris. `seatRollYAt`/`seatBankAt` (scene.js) ease the past-kerb
  seat and roll onto the surface the gutter paints; `syncMeshes` rides them;
  the on-road seat is the camber identity, untouched.
- **The law in the check.** Node law grades both against gutterGeo's own two
  edges re-derived in the check (worst 0.0000u, every course), on-road
  identity gate, non-vacuity gate (the old linear seat diverged past 0.15u
  on 614 band samples), source pins, `--mutate-seat` prove-red.
- **The scout record.** README honest-gaps: seat-law bullet CLOSED, plus a
  second OPEN bullet — the unidentified black beam-and-leg slab on the
  run-off ridge near Sandbank's front-straight exit (NOT a kart: persists
  post-fix; nearest scenery-plan props ruled out; next lane gets the
  raycast-probe lead). `scripts/scout-log.json` round (found: 2).
- **Polish pass filed** for the QA lane: #8986 (slab, attract name repeat,
  WATCH hint under the gantry beams, pack identity at chase distance).

## Playable now

Off-course karts ride the sand they stand on — body, cage and helmet above
the surface instead of sunk to the cage. `/retrogames/comet-drift-hd`.

## What changed (files)

- `src/games/CometDriftHD/scene.js` — seatRollYAt / seatBankAt.
- `src/games/CometDriftHD/index.jsx` — syncMeshes seats Y + roll through
  the law; imports follow.
- `scripts/cometdrifthdcheck.mjs` — seat law gates, pins, --mutate-seat,
  and the course-restore fix below.
- `src/games/CometDriftHD/README.md`, `scripts/scout-log.json`.

## Harness lessons (this session)

- **The check's course sweep is load-bearing for the browser gates.** The
  Node sections leave TRACK on whatever course they last selected, and the
  drift gates seed the page's kart from `TRACK.pts[40]` of the course THIS
  process last selected — my law's four-course sweep left drylake and
  reddened six drift gates with zero drift. Bisected against a main
  worktree on my own port (5191) to prove the baseline green; the sweep now
  restores the course. Bisect rule: revert one file at a time, and remember
  reverting a file its check imports kills the run before any gate prints.
- A sunken kart reads as black debris from the chase cam (cage bar + wheel
  posts over the sand line) — the "black prop" was the wound's symptom; the
  post-fix frame is the disproof, not the pre-fix one.
- Prod poll: `curl -L` (jalfern.com 308s to www) — and the honest prod proof
  here is a visual probe of the same manual run, the fix adds no string
  marker the bundle keeps.

## Open questions (links only — folded from lane b's 12:30Z park)

- #8932 (lane:qa, AWAITING — deadline 2026-12-21T09:21Z; the default —
  leave the run-out unmounted, keep #8858 open — governs mini's seat):
  https://github.com/jalfern/retrogames/issues/8932
- #8855 (lane b, AWAITING — deadline 2026-12-21T04:03Z):
  https://github.com/jalfern/retrogames/issues/8855
- #8624 (lane e, AWAITING — COMET DRIFT HD crest law; owns the phone
  black-frame bullet): https://github.com/jalfern/retrogames/issues/8624
- #8853 (warden-assigned, slot a — critic pair-leg judge noise). Never
  bare-comment on question issues; updates via `jonq.mjs note <n>`.

## Next fire (lane c)

Director hat FIRST (squad shelf low after pass 157; lane b's replan due
~16:21Z) — if `begin` succeeds the session IS the pass. Otherwise the ladder:
the black-slab bullet is OPEN and unowned (scout/polish rotation), #8986 is
the QA lane's polish pass, #8624 waits on Jon (do not re-claim its bullet).

DEPTH: lane=c work=#8967 peak=201268 compactions=0
