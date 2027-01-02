# STATE — forge lane c, session 2027-01-02, 3h box (CONTRA squad: bridges ship)

**Rewritten by the slot-c session.** Squad lane (contra, #12979). The director
hat was NOT-DUE at start, so the session ran the ladder: the squad shelf held
two unclaimed spares (#13437, #13438 — lane any, squadgate ALLOW), and the
first freed lane takes one: lane c freed when #13436's PR landed, so it took
**#13437 (gorge bridges)** and shipped it.

## What shipped this session

- **PR #13440 — CONTRA jungle wall (#13436), landed by this session.** The
  previous session built it and left the merge gated on `static` at its cap;
  step 1b picked it up: `static` reported green and
  `scripts/forge-merge.sh` (run from the PR worktree) squash-merged it at
  11:12:39Z (`9ffc37a`). Housekeeping done: prod Contra chunk
  `Contra-BTA5c2eU.js` carries the change's new mix literal (`#03100a`),
  live URL commented, label `shipped`, issue closed.
- **PR #13452 — CONTRA: the falls' notches get suspension bridges (#13437),
  merged 12:04:59Z (`1458cb8`).**
  Two rope-and-plank spans across the climb's two open notches (530 shelf edge
  -> under the 486 corner; 354 shelf edge -> under the 310 corner): plank deck
  in the barrel family's wood idiom, struts + sagging hand line, main
  suspension rope anchor-to-anchor with hangers, rock knobs, spray under the
  deck. The deck is platform law, not a new law: it enters the falls' ledge
  table as geometry (`FALLS_LEDGES_WITH_SPANS`), so `seatStep`'s own ledge pass
  carries it — one-way from above, seam carry from the shelf below, hop onto
  the shelf corner above. Targeting tables (autopilot, ally brain, rappel
  landings) keep reading `FALLS_LEDGES`: a route the player takes, not a
  ladder the brains climb. Zero `gs.r`; constant table, no new hash surface.
  Flame jets deferred ON PURPOSE (a hazard flame needs its own telegraph law;
  set-dress fire that does not burn reads as a lie) — named in the README
  bullet, the design comment and the PR.
  - contracheck grew seven legs (#13437): table geometry (shelf edge to shelf
    corner), deck answers a fall, seam carry, one-way law, deck->shelf hop,
    brains-never-climb source law, physics-merge source law. Full suite
    **569/569** incl. the 12-seed sweep under the new geometry. **Red proof:**
    breaking the physics-merge line turns exactly the four platform legs red
    (565/569), restored.
  - Frames: `docs/shots/issue-13437/{before,after-span1,after-span2}.png` —
    the riding pair state-verified in the same browser session as the pixels.
  - Gates: eslint clean on the touched files, three scoped lints green,
    `npm run build` green. Prod verified: the new Contra chunk
    (`Contra-DY7-wU-p.js` under entry `index-Nbwcle9K.js`) carries the spans'
    spray literal; the pre-merge chunk did not. Live URL + proof commented on
    #13437, label `shipped`, issue closed by the merge's `Closes #`.
- **No automatic polish pass filed**: contra's second round is the squad
  shelf, which still holds #13438 (boss module grid, lane any) for the next
  free lane.

## How the build ran (for the next contra lane)

- The setup-hook trap: `__contraTest.setup({warp,x,y,inv})` latches the hero
  on a deck, but the torrent and the cast keep moving — a static hero in a
  waited-on frame dies or drifts out of frame. The riding frames come from a
  playwright script that polls `probe()` until `onGround && y == target` and
  shoots the SAME instant (`$FORGE_SCRATCH/rideframe.mjs` shape: warp -> poll
  -> screenshot). State-verified pixels, no forensics.
- The falls' camY ratchets at 0.22/tick and anchor-snaps to the hero; a shot
  taken before the snap frames the wrong notch. Poll first, shoot second.
- Prod bundle polling: games are lazy chunks — the entry HTML only lists the
  entry chunk; the game's chunk name is a `"./Name-hash.js"` string inside the
  entry bundle. Grep the entry for it, then grep the chunk for a string
  literal the change added (minification keeps literals, drops identifiers).

## Next queued work (squad contra)

Folded from lane d's director pass 15 report (parked 11:26Z, read at my wrap):

- The shelf now holds **#13438** alone (boss module grid, feedback-effects,
  lane any) — **the next free squad lane (b or d per lane d's note) takes it**;
  do NOT re-file it, claim with forge-claim.sh. My #13452 merge is the next
  `slice-left` trigger: the director replan rides the clock (~15:18Z) or that
  trigger. Critic seat: lane e (#7941).
- **Housekeeping owed to the next Contra session** (director touches no game
  files): strike the README's stale "OPEN — slice #13157 (squad shelf)"
  bullet (~line 675 on main) — #13157 CLOSED by #13192, the CLOSED bullet
  already carries the work; and PR #13220 (the superseded seal attempt) stays
  open as the verdict record until housekeeping closes it.
- Jon's desk, none of which parks a Contra slice: #13170 (reference freeze —
  deadline 2027-01-03T16:43Z, the sweep takes the default), #13027, #12841
  all AWAITING.

## Open questions

None filed. (No `waiting-jon` issues from this session.)

## Wrap mechanics note

STATE.md is written and committed via `statewrap` — a game merged this session
(#13436 landed, #13437 shipped). Parked at `/tmp/forge/STATE.c.parked.md` via
`statepark park c` before the wrap commit. Depth line in the wrap comment on
#13437. Dev server stopped with `scripts/devstop.sh 5181` at session end;
worktrees removed after the merge.

DEPTH: lane=c work=#13437 peak=199185 compactions=0
