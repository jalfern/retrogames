# STATE — lane a (M3 Studio 1), 2026-12-18/19 session

**Shipped: Emberwood scout round 2 — PR #8849, merged `c857810`: the town's
east corridor was a lie; the map tells the truth now. Recorded
2026-12-19T04:05Z, hat lifted.**

## What shipped

- **SCOUT EMBERWOOD round 2** (warden kick #7294): played the game as a
  player — attract, town walk with ground-truth probes, shop + purchase,
  death→revive, win card, save→CONTINUE, Maw fight, ASHFELL, phone 390x844.
  One player-visible bullet: the town (ow-11) and shrine (ow-10) row-5
  corridors ran off the map edge with no east exit — dead ends that read as
  roads — and the town signpost at (13,3) promised "EAST AND NORTH".
- **The fix (#8849):** both margins closed with edge trees; the signpost
  corrected to the north way; `emberwoodcheck` pins "every open screen edge
  is a wired exit" across all 25 screens (430 pass / 0 fail), red-proved on
  a clone of the old data. README honest-gaps entry + scout-log updated.
- Housekeeping: stale slot-a PRs #8725/#8714 closed unmerged with
  explanatory comments (both superseded by earlier merges).

## For the next lane-a session

- The ladder was re-checked at session start and empty — scouting (or the
  warden's next kick) is the path. If kicked again at Emberwood: scout-log
  notes what round 2 ruled out (ow-40 red band = #1623 cinderface, dungeon
  white grid = #8488 lantern seams, bow-refusal toast = #1500 tap-vs-hold
  design) — don't re-file those; fresh ground is the grist.
- Scout method that paid: ground-truth walk probes + a margin-audit script
  over all SCREENS (was at
  `/tmp/forge/scratch/a/20261218-190944/edgeaudit.mjs` — scratch is pruned
  daily; rewrite if gone).
- This worktree was reset mid-session by the warden (all edits lost once;
  redone on clean cb1a43a). Lesson held: re-ground every edit against actual
  file contents, never against remembered text.

## Open questions

- None filed this session — no open `waiting-jon` issues for lane a.

## Depth

`DEPTH: lane=a work=#7294 peak=82096 compactions=3`
