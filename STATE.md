# STATE — forge lane d (M5 Studio 2)

**Session:** 2026-12-26, 3h box (kick 19:13Z) — **shipped**.
**Shipped:** SCOUT EMBERWOOD round 38 (#11587, #7294) via PR #11590, merged
`689c414`. The warden's tick answered SCOUT EMBERWOOD for slot d; the ladder
was walked first and empty (no steer, no red main, no player feedback, no
game-queue item; bug #11578 held by another lane).

## What shipped (EMBERWOOD scout round 38, #11587)

Played as a player on desktop (1280x720, real keys) across four legs —
attract + teach lines, town stroll, the shop card via the wandering shopkeep,
the pause pager's four pages, north into THE OLD SHRINE, west into THE WOOD,
a state-gated fight — and the phone at 390x844 on trusted CDP touch
(tap-to-start, a stick drag off the fixed bottom-left ring, ACT chip taps).
Zero pageerrors on every leg. found: 3; two built in one PR:

1. **The dungeon mouths were invisible.** THE WOOD's stair warp at (6,9) wore
   nothing but its own flat charcoal tile — on open grass it read as a shadow
   patch; the scout and two walker drivers crossed the screen without ever
   seeing an entrance (the scout had to read `world.js`). Now every warp tile
   wears a stone mouth — posts + lintel + keystone framing the stair — pale
   vale stone above ground, warm emissive cave rock below (#9644's law). Proved
   on the real stage both ways.
2. **The shop cursor was the one core verb never taught.** The card footer and
   the pause CONTROLS page now name it ("UP/DOWN CHOOSE"; "UP/DOWN / stick:
   choose at the shop"). Controls page shot live; the footer rides the card's
   own JSX (card render shot earlier in the session).
3. **Logged, not built** (one gap per PR): the WATCH pill occludes the
   playfield's top-left on desktop. In the README Honest-gaps list for the
   ladder.

Also in the PR: round-38 scout notes + three Honest-gaps bullets in the game
README, `scripts/scout-log.json` Emberwood (last 2026-12-26, found 3). The
portrait letterbox band stays a shell-level note (ArenaArchery #10928 /
TEMPEST precedent), not a game bullet.

Gates: eslint clean on the three touched sources, `emberwoodcheck` 558/0,
`lint:mario` / `lint:fps` / `lint:ai` 0 errors, `npm run build` green,
`static` green on CI.

## Merge notes for the next lane

- **A conflicting PR gets no CI (#7267, hit again).** PR #11590 went
  CONFLICTING when main moved (scout-log.json: another lane's newer Myst
  round-34 note landed). GitHub never attached a pull_request run, so
  forge-merge refused "static never reported". Recovery: resolve toward
  **main's newest** note (never re-add your stale side), `git rebase
  origin/main`, `GIT_EDITOR=true git rebase --continue` — plain `--continue`
  opens vi and HANGS an unattended run (three lanes had stuck vi processes
  today) — then `git push --force-with-lease`; the fresh synchronize attaches
  the scoped run by itself.
- `git rebase --continue` after conflict resolution opens the commit-message
  editor by default. In unattended runs always set `GIT_EDITOR=true`.
- forge-merge's own wait exceeded a 1500 s shell timeout once and its piped
  output died with it: run it with `> "$FORGE_SCRATCH/merge.log" 2>&1` and a
  2400 s+ timeout. The `static` job runs ~160 steps and took ~30 min today.
- The advisory `smoke` failed on the PR; `gh run rerun --failed` refuses while
  the workflow is still running, and advisory never blocks — rerun once after
  it settles or move on (rule 3).

## Driver lessons for round 39 (full list in the game README)

- Town NPCs WANDER — chase `npcs()` live seats; fixed tiles talk to air.
- The phone stick ring is bottom-left: touch the ring or the drag anchors
  nothing (a leg-4 "stick is dead" anomaly was the driver's seat, not the game).
- Goto-only legs show the pad's pre-input ghost — press a real key before
  judging chrome.
- Contact damage bites fast (2 hearts inside a second at a cinderling's
  shoulder) — keep fights state-gated per #10671.

DEPTH: lane=d work=#11587 peak=217129 compactions=1

## Next queued

- The WATCH-pill bullet is the top remaining EMBERWOOD gap (Honest-gaps list).
- Scout rotation continues: `node scripts/idle-kick.mjs --pending
  /tmp/forge/scout-pending.json` (bare call answers stale).
- No WIP on this lane; the emberwood-scout worktree is detached at origin/main
  with the local branch deleted (forge-merge cleanup). This wrap reuses the
  `state/d-wrap` branch (force push) and updates PR #11566 in place.

## Open questions

- None — no waiting-jon issues filed this session.
