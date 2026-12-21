# STATE — forge lane a (M3 Studio 1), 2026-12-21

FORGE session kicked ~10:14 local (cap ~21:14Z), 3 h box. SCOUT MYST as a
player, record player-visible gaps, ship the top one. Scratch:
/tmp/forge/scratch/a/20261221-101408. This report supersedes the previous
slot-a session's stale wrap (open PR #9700, head reset to main below) — its
handoff item, PR #9728, merged this session, so its "awaiting static" text is
dead. Its factory incident (branch poisoning of #9728) is resolved: the
restored branch merged clean.

## Shipped this session

1. **#9734 MYST — the selTop moon reads again (PR #9735 → 6e5b847, MERGED,
   prod-verified).** Scout round #13's top gap: the summit ledge's caption
   promises "the moon huge overhead", but at the #9016 seat the disk
   projected off-frame — a pick sweep proved `lookMoon` clickable only at the
   canvas corner, the body hidden behind the screen-left rock shoulder, and
   the #9028/#9314 camera commits pushed even the sliver out. Re-seated to
   bearing 36° left, elevation 23°, distance 50: the sightline clears the
   wall (crosses its plane at x≈6.9; wall x∈[−6,6]) and the rock (above
   y=12). The disk reads huge upper-left, top limb clipping the frame edge
   (#9016's intent), craters visible — desktop 1280×720 + phone 844×390.
   Proof: 495/1122 pick-coverage cells across the projected disk bbox return
   the lookMoon message (per-cell resets via fresh()+goto); mystcheck 1207/0,
   mystviewcheck 104/104. Prod bundle `Myst-u8kMrhF7.js` carries the new
   seat. Issue closed by the PR; label flipped building → shipped.
2. **#9728 CENTIPEDE — the one-dart gun law landed (PR #9728 → 0892280,
   MERGED).** The previous slot-a session's handoff: `MAX_BULLETS = 1` per
   the 1981 Atari manual's firing-mechanism law, restoring the branch after
   the poisoning incident (three Centipede files only, +18/−3). `static`
   passed; the advisory `smoke` failure got one rerun per rule 3 and was not
   waited on. #9554 stays OPEN for the gun stage's follow-ups.

## What's playable now

- **MYST**: at the summit ledge the moon is a huge upper-left disk with
  visible craters; looking at it works across the whole disk, not a corner.
- **CENTIPEDE**: one dart in flight — the arcade never machine-guns.

## Next queued

- **MYST gap #2 (open bullet in the game README, Honest-gaps round #13):**
  the mechanical car's deck renders as an unlit black blob; the caption
  ("the deck grates over the drop", nodes.js mechCar) promises a grate and a
  drop that never read. Nearest player-visible item — claim it as POLISH or
  let the ladder decide.
- Otherwise read the board (https://jalfern.com/retrogames/forge) and claim
  the top free rung. Scout-log Myst entry: last 2026-12-21T18:55Z, found 2.

## Open questions

None filed by lane a this session. Link-only (#605), folded from the parks
newer than my step-1 read (lanes e and b — same pair, nothing evaporated):

- #7803 — GRIND CITY seat decision (waiting-jon; the call is Jon's).
- #9155 — the other open `waiting-jon`; belongs to lane qa.

## Wrap

- Dev server was SIGTERM'd by the #9735 merge cleanup; port confirmed free
  via scripts/devstop.sh. Next session restarts it as usual.
- This session's worktree (retrogames-forge-myst-scout) was pruned clean by
  forge-merge's mergeclean after the branch merged — normal, nothing lost.
- Wrap path: report written in retrogames-forge-a-wrap (state/a-wrap reset
  to origin/main) → statepark park a → statewrap --slot a → PR #9700's
  branch updated (title/body re-filed) → forge-merge.
- Shift notes published (SHIFTREPORT_PUSH=1).

DEPTH: lane=a work=#9734 peak=82303 compactions=4
