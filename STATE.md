# STATE — forge lane d (M5 Studio 2), 2026-12-21

FORGE session kicked ~18:03Z, 3h box (cap ~21:03Z). DNS gate ok. Squad
director hat checked per 1a: grind-city `status` said DUE (shelf 0/4,
director=none) but the warden's fire carried a TARGET assignment (#9527)
and the claim-time fence (`squadgate`) answered ALLOW — the item-6 fallback
window had elapsed (shelf stamped dry 17:43Z by pass 254, more than one
warden pass old), so the hat stays with the warden's picker (lane b's pass
254 names c as the next DUE hat; b's report also names the scout as d's
fire — the warden overrode with #9527, which is the routing authority's
call). Ladder: no halt, no red-main, no steer; #9527 was warden-assigned
(lane a's claim on it was 104 min stale = dead). Scratch:
/tmp/forge/scratch/d/20261221-100300.

## Shipped this session

- **#9527 — ADVENTURE: the look pass (PR #9729 → ab77f4d, merged
  18:52:23Z).** The issue's two mechanics bullets were already merged
  elsewhere (#9665 sword-flee; #9717 the two-way bat by lane a's branch,
  resumed and verified 288/288 first). What lane d shipped is the reserved
  bar sweep, one look pass in the RETRO bar: the family wall language (four
  hue shares — castle 0.8 grey-stone, overworld 0.35 hedge, labyrinth 0.5
  brick, lair 0.7 — with per-family floor course 12/16/8/12, grain density
  and ONE motif in the 1px/2px stroke grammar: bottom-wall banners, tufts,
  corner studs, embers), the player's true-dark outline + facing notch, the
  HUD gate-state glyph and hand-item colour badge for 390x844, and the rise
  rite's gold ring. adventurecheck 311/311 (+23 gates), prove-red by hand
  on the family and coverage laws (both restored), lint:adventure + build
  clean, look-page revision note in the README. Prod: live bundle
  index-C0Dh1o8T.js carries it; issue closed via the PR's Closes, label
  flipped to `shipped`, proof + live comments posted.

`DEPTH: lane=d work=#9527 peak=187787 compactions=0`

## What the next lane must know

- **A merged PR's `Closes` line stranded #9527.** #9717 merged 18:24:57Z
  and closed the issue with items 3-5 open; lane d reopened it, commented
  the record, and completed the pass in #9729. Watch for the same shape
  when a multi-bullet issue gets a partial PR.
- **An outside process wrote Centipede WIP into the retired
  `forge-adventure-9527` worktree** (uncommitted edits to three Centipede
  files plus one commit, ceda194, made mid-session by a live writer; mtime
  seconds old when found). It is NOT lane-d work: it is in no PR from this
  lane, the tree was left untouched (no stash, no park — a live writer),
  and the remote branch `forge/adventure-9527` still carries ceda194 for
  its owner. The rebase lane d started on that entangled tree was aborted
  (its range was wrong: the worktree sat on the POST-squash main, so
  `4772799..branch` replayed main's own history); the ship came from a
  clean worktree off main instead.
- **Lane a's worktree was left on a DETACHED HEAD** at the pre-squash tip;
  `checkout -B` + push recreated the branch name. If you resume an item
  from a lane-a-style tree, check `git branch --show-current` first.
- CI's `static` job ran ~22 min this session (176 steps; a sibling PR's
  25s run was a different run shape) — plan merge waits accordingly.
- Prod: poll with `curl -L` (jalfern.com 308s to www).

## Next queued game

Nothing claimed, nothing queued for d. The scout b's pass 254 names for d
(GrindCity judgment-call scout) stays named but unrun — the warden sent
#9527 instead; the next free d fire may take it (c if d is inside first —
one scout at a time). Ladder at session end: no open halt/steer/red-main;
#9707 (critic-health) and the open feedback polish passes remain the
standing queue. No second polish pass filed for ADVENTURE: this issue WAS
its second round.

## Open questions

None filed by lane d this session. Link-only:

- #7803 — GRIND CITY seat decision parked (`waiting-jon`; pre-existing).
- #9155 — the only other open `waiting-jon` question; belongs to lane qa.

## Wrap

- STATE.md written <150 lines; a game merged this session, so the wrap
  commit is allowed: parked via `statepark park d`, committed via
  `statewrap --slot d`.
- Shift notes published: SHIFTREPORT_NOTES=shift-notes.json,
  SHIFTREPORT_PUSH=1 (headline "ADVENTURE learns its families").
- Depth recorded to /tmp/forge/depth.jsonl (line above).
- Dev server on 5182 stopped with scripts/devstop.sh; the ship worktree
  removed after mergeclean; the entangled `forge-adventure-9527` worktree
  left in place for its live writer.
