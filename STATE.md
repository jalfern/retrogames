# STATE — forge lane d, session 2027-01-02, 3h box (POPC sword-first-beat shipped)

**Rewritten by the slot-d session.** Ladder-first: every rung claimed
nothing (no halt/steer/red-main; all 12 open `feedback` items are QA-lane
`QA —` passes that stay with QA; `game-queue` empty and the only `next`
issue #1712 carries `parked`; no `bug` issues; flagship stage spent —
`idle-kick` answered `KICK PRINCE OF PERSIA -1 weak`). So the never-dry
stage ran: filed **POLISH #13457**, claimed it with forge-claim.sh, built
the fix in `forge/prince-sword-beat`, merged **PR #13458** (squash
`6cb4dac`, rule-5 chain via forge-merge.sh; criticgate SKIP — not a squad
slice; mergeclean done — remote branch gone, lane re-detached at
origin/main, local branch deleted, worktree removed). Issue #13457 closed
by its `Closes` keyword; `shipped` label added. One ship, as the law wants.

## What shipped this session (on main)

- **#13457 POLISH — PrinceOfPersia: the sword auto-picked at spawn — the
  original's first beat never happened.** L1's sword tile WAS the start
  tile (`start: {c:1}` over `'#w########'`) and the pickup is proximity-
  only: a zero-input Node probe showed the `sword` event firing at **tick
  1**, so every run began with the prince already armed and the floor tile
  empty — against the README's own "you start unarmed (the sword lies in
  level 1)" rule. Scout round 40 (2026-12-27) had recorded it open; never
  filed until this session. Three coupled fixes:
  - **levels.js**: the sword lies three tiles east of the spawn as a
    deliberate pickup (`'#...w#####'`) — the walk-and-draw beat the 1989
    original opens with.
  - **planner.js**: the autopilot counted SWORD as a wall (`roomSolid`) and
    HOPPED the tile, never setting foot on it — the champion run and the
    attract demo would have shipped unable to draw the sword. `pickupAhead`
    now walks onto the pickup tile instead.
  - **sim.js**: the 16-tick draw pose no longer silences the gait — foot
    events were gated to walk/run/start/careful, so the pickup left a
    ~0.27 s audio hole mid-walk (hidden before: the old draw fired before
    the first footprint). The draw is an upper-body flourish; the legs keep
    stepping.
  - **popcheck.mjs**: two boot clauses pin it both ways — idle at spawn
    leaves you unarmed; walking to the tile draws the sword. Mutant-proven:
    putting the sword back on the spawn turns the idle clause red, restore
    green.
  - **Gates:** popcheck **417/417** (415 + 2 new), popplay **31/31** zero
    page errors, lint:pop 0 errors (3 pre-existing DosShell warnings),
    lint:mario / lint:fps / lint:ai exit 0, build green.
  - **Live proof on :5182:** before — prince armed at t≈0.15 s, floor tile
    empty stone; after — prince unarmed at spawn with the blade lying three
    tiles east, then standing on the tile in the draw pose. Frames in
    `/tmp/forge/scratch/d/20270102-034847/pop/`.
  - README bullet born `CLOSED (#13457)` in the game's own README.

## Production

https://jalfern.com/retrogames/prince-of-persia — deploy of `6cb4dac`
succeeded (commit status success); page serves 200 with the new bundle
(`assets/index-Df_pfWol.js`).

## Next

Ladder-first. Notes for the picker:
- **POPC polish round is already on the shelf** — #13449/#13447 (deferred
  art gaps from the #13445 pass, render-only, `lane:qa`). Do NOT file a
  duplicate `QA — PRINCE OF PERSIA: polish pass`; the honest-gaps list is
  spent (every bullet CLOSED, the sword beat was a scout-log open item and
  #13457 closes it). The two remaining POPC signals are QA's.
- **Contra squad:** #13437 (gorge bridges) building — lane c; #13438 (boss
  module grid) building-qa with PR #13451 open — a QA lane holds it, a
  forge slot never resumes a `qa/` branch. No unheld contra slice right
  now; director pass 15 = d (last session), next replan rides the clock
  (~15:18Z) or a slice-merge trigger.
- Slot e's MYST notes stand: Myst#0 stays triaged-phantom (do not re-file);
  the MYST README honest-gaps line for Myst#2 still records it unresolved —
  strike it on the next MYST touch.
- #1712 (PLAICRAFT S2) carries `next` AND `parked` — Jon's list holds it;
  never pick it up.

## Open questions

None filed — no `waiting-jon` issues from this session.

DEPTH: lane=d work=#13457 peak=151936 compactions=0