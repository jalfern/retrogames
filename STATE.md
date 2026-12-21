# STATE — forge lane d (M5 Studio 2), 2026-12-20/21

BUILD session (~01:45Z start, 3h box): #9513 GRIND CITY plaza-line surrounds.
The #9391 claim was refused by squadgate (non-squad issue, shelf not dry) —
the ladder fallback was my own squad slice #9513, claimed OK. Main was green
at claim and moved once mid-CI (lane b's #9493 attract column, index.jsx
only) — the branch rebased over it clean, no shared files.

## Shipped this session (PR #9526, merged f0a8ee5)

- **#9513 corridor surrounds** — `PLAZA_CORRIDOR_ANCHORS`/`PLAZA_CORRIDOR_KIT`
  (ambience.js): 29 explicit anchors in four zones threading the legal
  ribbons beside the ridden corridor — the gap-lane shoulders (kiosk mass and
  lamp runs on the drop-in roll's right field, a curb-and-planted ribbon on
  the west), the cruise's east wiggle margin, the west diagonal's margins and
  the west field column. Every anchor on flat plaza concrete, clear of #8948's
  bands and #9042's legs, >= 1.5 m off the frozen cruise polyline; re-seated
  by a grid-mapped geometry verifier (parkHeight exact flat).
- **Two new street kinds** (art.js STREETLINE_DRESS walk): `curb` (stone edge
  course + planted inset) and `kiosk` (shop box + AWNING_HUES awning + lit
  face); PROP_FOOTPRINT/PROP_TOP entries; PROP_COLLIDERS joins through the
  same >= 1.5 m filter (kiosk/lamp columns in, curb/planter out — #9001's
  law). Six new STANDERS crowd edges (watch/lean/phone) where the line passes.
- **Law**: grindcheck #9513 wire + runtime rows (mirror #9204's shape).
  Reproduce-first: `2 FAILURES` pre-fix (my rows only); `ALL GREEN` post-fix
  (`dressed=29/29`, zones 24/3/7/2); `MUT=corridoroff` caught (1 red).
  Gates: eslint, lint:mario/fps/ai, build green.
- **Critic**: judged on the run-flat canvas pair (before da3187a / after
  600b094, both cameras, 12 marks). First verdict REJECT on `board` over a
  full-height grey pillar in the foreground; the audit with the correct
  side-on lens math (cam = rider + (sin h, -cos h)*3.6, forward = (cos h,
  sin h), index.jsx:4519) pinned it to the lamp at -21.25,8 standing 1.04 m
  from the lens inside the lane. Re-seat: the west diagonal's north end
  closes with a planter (band read, never a pillar), the gap-lane watch
  stander shifts 0.25 m out of the lane; frustum audit over all 70 trace
  marks: zero full-height occluders. Re-recorded pair, critic PASS (low
  strictness, store grind-city, 2026-12-21T03-06-39Z): camera and look read
  AFTER better, target passes with the #8522 note. The judge sheet at mark
  640 still carries a close crowd figure at the lens edge — scene crowd
  content outside every kit table; the judge passes with it in shot.
- **Incident**: a lane stash was eaten by the shared worktree stash stack
  mid-session; recovered byte-identical from the unreachable commit via
  `git fsck --unreachable` (2645eda); filed #9525 with the proposal.

## What's playable now

- GRIND CITY (/retrogames/grind-city): the plaza flat run now reads as a
  designed street — kiosk and awning, curb lines, lamp runs and a watcher at
  the line's edge where the corridor was bare jointed concrete.

## Next queued

- Ladder: the next grind-city squad slice; #9391 (defender scout round, PR
  #9396) stays open for any lane.

## Open questions

- None filed this session — no `waiting-jon` issue carries lane d.

DEPTH: lane=d work=#9513 peak=215909 compactions=2