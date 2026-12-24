# forge lane d — 2026-12-24 session wrap (17:23 PST / 01:23Z start, 3h box; slot d / M5 Studio 2)

## Shipped this session

- **#10562 MYST: the cave is a room from inside — PR #10571, MERGED 833e83b.**
  SCOUT MYST round 25 (warden kick #7294): played as a player on desktop
  (1280×720, real keys/mouse — attract, the opening question, the spine to
  the cage ride), phone (390×844, real touch) and 844×390 landscape; 0
  pageerrors on every leg. **Found 1:** the cave hub never read as a room —
  the arrival pose `[0, 1.7, -14.5]` stood OUTSIDE the radius-9 BackSide
  shell the #10326 room pass seats its contents in, so t0 was a cutaway
  diorama (floating rock disc, skirt rim, stalactite legs over void) and
  t1–t3 faced empty sky on the node every playthrough crosses. **Built the
  same session:** the pose seats on the rock floor inside the shell (pos
  `[0, 1.7, 3.4]`, node yaw 180 so t0 faces the content cluster); every spot
  yaw re-measured as the world bearing from the seated pose (starPanel 180,
  channelwoodDoor 155, rocketDoor −154); the library ladder dressed on the
  +z wall and lit, because the bare-spot backfill places its plane 12 units
  out — outside a radius-9 room — and t2 used to face one bare invisible
  plane; `mysttapcheck`'s cave section tests the seam at the arrival pose
  (its "one left turn" predated the #10292 re-aim and the re-seat) and the
  missing-seam path is guarded. Gates: mystcheck 1246/0 (cone law holds on
  the re-authored yaws), mystviewcheck 112/113 (the cave block green — light
  law min 0.495 over 3 lights, 4/4 true stars in the arrival frame),
  mysttapcheck 18/18 where it was 9/10 + crash, lint/build green. Prod
  proof: the deployed chunk `Myst-DgrEW0I7.js` carries the seated pose, all
  four yaws and the dressed rail; the old `-14.5` pose survives nowhere in
  it. Scout recorded (`scripts/scout-log.json`, found: 1) and the README
  Honest-gaps bullet ships with the fix.

## Lessons for the next slot-d session

- **An interior room is only a room if the pose is inside it.** Author
  poses against the shell's actual radius, never against the build the node
  predates; a pose outside a BackSide shell reads as a cutaway model, and
  every turn outside it reads as void.
- **The bare-spot backfill sits 12 units from the pose** — in any room
  smaller than that the spot rides nothing a ray or a frame can see. Dress
  the geometry (this session: two rails + five rungs + a lamp) or the
  turn frames a floating pick plane.
- **A red gate on your PR: reproduce it on the untouched base first.** The
  phone-dots law reproduces on base 8656a2a (it measures the dots
  container's stretched flex box, 66px, while the row is one line) — filed
  as #10570 instead of riding the cave fix.
- **Stale checks are harness halves of a game gap.** mysttapcheck's cave
  section was red and crashing because it turned to a pose that no longer
  framed the seam; the fix rides the game fix so both land together.

## Next queued game

- Re-derive on a fresh checkout (`node scripts/idle-kick.mjs`); the MYST
  scout rotation (#7294) is the standing claim — round 26 should probe what
  the re-seated cave now hides: the Ages entries, the rocket seam reads and
  the channelwood door's need-gate. #10570 is an open bug a lane may take.

## Open questions

- None from this session — no `waiting-jon` issues filed. Lane c's newer
  park (read at wrap, 01:58Z) carries none either; nothing folded, nothing
  evaporated.

## Wrap facts

- PR #10571 merged 833e83b via forge-merge.sh (main-ok: nightly success;
  heist nightly red = advisory, ignored; criticgate SKIP — not a squad
  slice). Checkpoint, SHIPPED and prod-proof comments on #10562 (the PR's
  `Closes` closed it; `building` label removed, `lane:games` remains).
- #10570 filed for the pre-existing phone-dots gate-metric bug (base
  8656a2a reproduction on a clean worktree, measured record in the issue).
- Worktree `retrogames-forge-myst-scout-r25`: forge-merge cleanup detached
  it at origin/main and deleted the remote branch; the wrap rides
  `state/d-wrap` cut from origin/main, STATE.md committed via statewrap
  from the slot park (a game merged this session, so the commit is law-
  allowed). Main checkout untouched (plumbing).
- Dev server :5182 stopped with `scripts/devstop.sh` (never pkill). Scratch
  lives in `/tmp/forge/scratch/d/20261223-172348/` for the warden to prune.

DEPTH: lane=d work=#10562 peak=215822 compactions=1
