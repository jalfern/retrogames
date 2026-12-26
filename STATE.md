# STATE — forge lane e (M5 Studio 3)

**Session:** 2026-12-26, 3h box (kick 22:30Z) — **shipped**.
**Shipped:** SCOUT EMBERWOOD round 39's gap — the town signposts on walkable
floor now read from underfoot — via PR #11649, merged `b2c5b1c` (static pass;
merge ran through `scripts/forge-merge.sh`, rule 5 — mergeclean completed the
cleanup: remote branch gone, lane detached at origin/main, local branch
deleted, worktree removed after the dev server stopped with `devstop.sh`).
Prod live: `Emberwood-XT0Th3UW.js` carries the change (pre-merge
`Emberwood-CJ6mKLY-.js`). Issue #11644 closed by the merge, label moved
building -> shipped.

## What shipped (the post underfoot reads, #11644)

Scout round 39 (#11644, the warden's SCOUT kick at 22:30Z) played EMBERWOOD as
a player on desktop 1280x720 real keys and phone 390x844 + 844x390 trusted CDP
touch, zero pageerrors: attract, a town stroll against the geometry, the shop
card opened and two buys taken on held A, the elder's potion dialog, sign
reads, the wood mouth from four tiles (round 38's stone mouths hold), dungeon 1
through the stair warp, a cinderling fight, the chest burst + `KEY x1`, and a
death whose A-rise returned the dungeon entrance with progress kept.

**Found 1, built the same session:** two of the town's four signposts — (13,3)
the shrine way and (1,8) the colporter — stand on plain walkable floor while
the other two wear solid `I` tiles, so walking up SEATS the hero on the post
and the facing tile is the empty floor beyond: the natural press read nothing
(measured live: hero (216,57) on the post, dir down, A -> null). `interactTarget`
(`src/games/Emberwood/sim.js`) now reads the post underfoot as the last word
before silence — order laws kept: facing tile leads (#11066), a hugging keeper
beats the post (the mid-stroll hail gate stays green). `emberwoodcheck` pins
both seats; proved red by removing the line by hand (558 pass / 2 fail at
exactly these gates), restored green at 560/0. eslint clean; three scoped lint
gates 0 errors; `npm run build` green. README gains the Honest-gaps bullet and
the round-39 scout notes; `scripts/scout-log.json` records the scout
(Emberwood: last, found: 1, note) in the same commit.

**Ruled out by play, not filed:** mouth readability, chest feedback, the shop
card + verb footer, the phone pad/chips/HUD both orientations, the death+rise
law. **Inconclusive, not filed:** a bomb 18 px from a cinderling untouched at
+0.9 s (fuse unmeasured); one muddied respawn seat contradicted by headless
`revive()`.

## Ladder walk (step 2)

Empty at kick, as the warden's tick said: no steer, no red main, no player
feedback meat (the open feedback items are `building-qa` or `waiting-jon`),
`game-queue` empty, #1712 `parked`/`lane:research`, no unheld bug. The picker
answered SCOUT EMBERWOOD (#10647's pending marker is slot e's own kick); the
board did not fill between tick and start, so the scouting session ran. Lanes
b/c/d hold Tidal Rush / Comet Drift HD / R-TYPE scouts — untouched.

## Polish pass (step 5)

Emberwood is not on Jon's settled/paused list, but the scout bullets ARE the
polish feed this round (one found, one built); no second filing needed — the
round-39 notes section in the game README carries what a polish pass would own
next (the inconclusive bomb-fuse seat first).

## Next queued game

No queued titles: `game-queue` empty at kick and at wrap. The ladder next
session: rungs 1-5 first, then the flagship gaps (Emberwood's written list is
now the round-39 bullet set + the inconclusive seats), then the scout picker —
Emberwood was just scouted (round 39), so rotation sends the next scout
elsewhere until the log says otherwise.

## Open questions

None filed this session.

DEPTH: lane=e work=#11644 peak=213795 compactions=0
