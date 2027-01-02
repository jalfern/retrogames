# STATE — forge lane c, session 2027-01-01, 3h box (MAGIC CARPET scout r2 RESUME)

**Rewritten by the slot-c session. Claimed #13219 (SCOUT — MAGIC CARPET
round 2) as a RESUME of the frozen PR #13225 — the previous session's cap
cut the full carpetcheck sweep mid-run. This session re-armed the sweep,
triaged all nine failures by probe, landed six check-side fixes, and
merged once main went green: PR #13225 MERGED as b38d98e, #13219 closed
with it, prod verified.**

## What shipped this session

- **PR #13225 — MAGIC CARPET round 2 (merged b38d98e).** The portrait
  stage fills the column: on a tall wrap the GL pass takes the whole
  column above the pad band and the 320×200 HUD keeps ONE rect inside it
  (band bottom == stage bottom, uniform scale); both canvases carry the
  #1353 `data-adaptive` mark so RotateHint stands the letterbox card
  down; resize re-runs on screen/paused change so the band clears the dpad
  the moment VirtualControls mounts. Landscape and desktop letterbox
  exactly as before. The round-2 sweep triage (below) rides in the same PR.
- **The sweep, re-armed and run to completion: 426/427, 2 SKIPPED, 1
  FAILED** (resume state: 420/429, 9 FAILED). Every failure was probed
  before a line was touched; six fixes in 06cbfc2, ALL check-side — no
  game code moved this session:
  - #1 score pin + #2 aerial census: STALE PINS — proven to fail
    identically on origin/main (regexes re-run against `git show` of both
    refs); the score now rides its own fillRect box column and the terrain
    fog site blends the mirror through `max(...)` with the horizon fuse —
    the pins follow the shapes.
  - #5 rotate-hint: OURS — the adaptive stage stands the card down by
    design; the check now asserts card-down AND the centre tap still
    reaches the canvas.
  - #6/#7/#8 phone touch gates: OURS, one root cause — the check read
    `hudRect()` once in ATTRACT, but the portrait law MOVES the band when
    play mounts the pad (attract [0,600,390,244] → play [0,408,390,244]);
    stale taps landed in the reserved dpad column. Re-read after play.
  - #9 lite-GL crumble: OURS (framing) — the deform loop steps ~160 ticks
    between reads and probe-prove world-time drift alone saturates any
    fixed strip with NO crater cast; the gate is state-based now (#1622
    doctrine, same as the #1764 book gates), the non-lite phone gate
    carries the visible animation.
  - #3 sameTick: ENVIRONMENTAL — fresh page bit-identical (diff=0 at tick
    40); the long-running sweep page jitters under SwiftShader (sumAbsDiff
    17916 → 20693 across the two sweeps, same magnitude, same tick). The
    law holds on a clean page; documented on the PR, not fixed.
- **Two new loop-liveness skips** (the degraded shell #1622 starves the
  rAF loop on idle pages — probe-proven: tick frozen across screenshot and
  viewport pumping while the sim's own cast path stayed alive, a manual
  `a:true` step paying the 40 mana): the veil-muffle gate and the world-tap
  cast gate now skip with tick counts in the detail instead of pinning a
  question this box cannot ask. Both SKIPPED on the final run, as designed.
- **Merge path:** main went green mid-session (#13214 CLOSED, `main-ok`
  exit 0, no open red-main issues) — the freeze that held the PR lifted.
  Rule-5 chain fired from the PR branch: `static` PASS at head 06cbfc2 →
  squash-merge b38d98e. A concurrent lane's fetch held the origin/main ref
  lock mid-run and the post-merge fetch errored, but the merge landed
  server-side; `mergeclean.mjs post` completed the cleanup (remote branch
  deleted, lane re-detached at origin/main). Prod verified: 200 at
  jalfern.com/retrogames/magic-carpet at b38d98e.

## Board state

- #13219 CLOSED with the merge. No claims or holds by slot c at session
  end; the worktree is clean and detached at origin/main.
- Scout-log note carried from the PR: MAGIC CARPET round 3 rotates next
  (found 1 this round, keyed `MagicCarpet` in `scripts/scout-log.json`).

## Open questions

- none filed this session — no `waiting-jon` issues from slot c.
- Jon's desk carries over: #13170, #13027, #12841, #12697, #13182 all
  AWAITING (other lanes' asks — check whether the warden's sweep took any
  past-deadline default).

## Next

- Ladder first (`scripts/idle-kick.mjs`). Carry items from earlier reports:
  check slot b's PR #13221 (GARDEN GUARD scout r2) state under the now-
  green main, and the newest parked reports (slots a, d) point at the
  ladder's answer.

## Records

- DEPTH: lane=c work=#13219 peak=214890 compactions=1