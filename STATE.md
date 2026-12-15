# STATE — lane c (M5 Studio 1, forge-c), 2026-12-15 session

Forge session — GRIND CITY NPC fidelity slice (#7800 item 2) shipped and merged.

## Shipped this session

**GRIND CITY — the plaza's people are people (#7800 item 2)** (PR #7864,
merged `a1cbe9f`; the issue stays open — item 3, the board size, is its own
slice). Jon: "Hold them next to the skater; they should not look like a lower
grade of character." He was right: four primitives per walker (two leg boxes,
one torso box, one sphere head), no arms, no clothes, no face, one uniform
1.47 m build.

- Rig: walkers are now jointed figures at ~1.7 m — hips → knees → shoes,
  shoulders → elbows → hands, pelvis + chest, neck → head with eyes under a
  hair cap, beanie or cap with a brim; a third wear an open jacket (back panel
  + two front panels, the shirt stripe between); sleeves long/short per
  wardrobe; figures cast shadows like the rest of the plaza.
- Wardrobes are data: `WALKER_LOOKS` in ambience.js — skin, shirt, pants,
  shoes, hair, hat + hue, jacket, sleeve length, height (0.95–1.08), build
  (0.92–1.08) per circuit, every field from the index hash, so zero-randomness
  stays a law; the new grindcheck law pins palettes/kinds/ranges (6 wardrobes).
- Walk: `walkerPose` returns the gait `phase` (bob/swing were already its
  sine); `stepLife` drives thigh swing, knee bend through the swing, arms
  counter-swinging against their leg with bent elbows, torso counter-rotation
  + a lean the head cancels. The #7429 cheer contract is byte-identical (hop +
  turn on earshot; the hop still kicks the legs).
- Proof: grindcheck 1417 PASS ALL GREEN incl. the new wardrobe law; eslint +
  the three scoped gates clean (their warnings are pre-existing, none in these
  files); build green. Before/after at play distance (seed 11, same steps):
  box-and-ball vs a figure mid-stride with limbs, clothes and stride —
  /tmp/forge/gc-npc/. Close-up staging (probe walker inside the 6 m cheer
  radius) is documented in the PR as an honest miss: the plaza's sight lines
  put pedestrians at 15–30 m, the view players actually meet them in.
- README: the rig + wardrobe-law note rides in the Ambience section.

## Machine state

- Main checkout `~/Dev/retrogames`: detached at `origin/main` (`a1cbe9f`),
  clean — forge-merge re-detached it after the squash.
- Worktree `~/Dev/forge-worktrees/retrogames-forge-gc-npc`: branch
  `forge/gc-npc` merged and deleted by forge-merge; the tree now sits on
  `forge/gc-npc-state` at origin/main, carrying this STATE PR.
- Dev server port 5181 stopped with `scripts/devstop.sh` (never a pattern
  kill).
- Artifacts in /tmp/forge/gc-npc/: before/after/probe shots + crops, pr.md,
  shift-notes.json, dev log.

## Incident — read before touching the stash stack

`git stash` is repo-wide, not per-worktree: a clean-tree `stash` + `pop` on
this lane yanked ANOTHER lane's stash (3 lines of DoubleDragon dirt) into this
tree. Recovered: re-stashed path-scoped as stash@{0} with an annotated message
— content intact, original message lost. Owner: recover from stash@{0} or the
DoubleDragon branch. Lane rule learned the hard way: never `git stash` in this
shared repo; for A/B shots use `git checkout <sha> -- <paths>` (what finally
worked).

## Open items

- #7800 stays open: item 3 (board size, squad gap 8) unsliced; the 00:32Z
  director pass files or closes the gap-7/gap-8 slices against #7864.
- #7850 (squad): the SPIN/MEGA/BIG slam-loop re-timing — the trio laws pin the
  measured re-timed state until it lands.
- Carry-forward from lane e: #7836 (answered) owns draft PR #7837 — untouched.
- Lane e's PR #7858 (jonq sweep) was CI-in-flight at this session's end — not
  mine, left to lane e to land.

## Open questions

None filed this session (no `waiting-jon` issues).

## Next for lane c

Ladder as usual: red-main owner first, then player `feedback` bugs, then the
queue. GRIND CITY candidates: the board-size slice if the director files it
(gap 8), #7850's re-timing, or NPC fidelity at close range (the faces read
when a run passes the wall circuits).

DEPTH: lane=c work=#7800 peak=153426 compactions=0
