# STATE — forge lane a, session 2027-01-02, 3h box (PoP floor-band duel shipped)

**Rewritten by the slot-a session.** Ladder rungs 1–5 empty; the never-dry
target came from `node scripts/idle-kick.mjs` → `KICK PRINCE OF PERSIA -1
weak` (weakest title on the shelf by name — index −1 = no unowned honest-gap
bullet, fail-open per #7893, so no `gap:` line on the issue). Scouted the
engine headlessly, found the one real gameplay gap: both `stepGuards` hit
tests check only horizontal distance, so the blade reaches through floors and
air. Filed #13464 (POLISH, claimed via forge-claim.sh), proved the bug and
the fix with sim probes, pinned it with three popcheck clauses, and merged
it: **PR #13465 MERGED** (squash `bd4a594`, rule-5 chain via
forge-merge.sh; the body carries `Closes #13464` — the issue closed itself;
criticgate SKIP — not a squad slice; mergeclean done — remote branch gone,
lane re-detached at origin/main, local branch + worktree removed). One ship.

## What shipped this session (on main)

- **#13464 POLISH — Prince of Persia: the blade obeys the duel's floor
  band.** Both hit tests in `stepGuards` checked only horizontal distance
  (`Math.abs(gd.x - p.x) <= CFG.reach`), so the blade reached through floors
  and air: a strike from L9 "UPSIDE-DOWN"'s elevated PLATFORM (feet y=128)
  hit the green guard walking below (feet y=256, dy=128 > FH=96) — hp 3→2
  through solid rock — and the guard's lunge hit a prince who had jumped over
  it (dy=101.7/109.1 at the hit tick). The `dueling` predicate that elects
  the duel already requires `|dy| < FH`; the hit tests ignored the engine's
  own floor band.
  - **Fix (sim.js, two lines):** `&& Math.abs(gd.y - p.y) < FH` added to both
    the lunge and the strike hit test — the same strict `<` `dueling` uses.
    Same-floor duels are untouched (dy=0); the autopilot only strikes in
    same-floor openings, so the champion run is unaffected.
  - **Repro** (headless sim probes, run pre- and post-fix): L9 is the only
    level with an elevated standable PLATFORM over a guard patrol, and the
    route to it is real play — jump beside at x≈470 (apex feet 145.8, no
    head-bump), fall with Shift, grab `{side:1,c:15,r:3}`, mantle to
    `onGround=true, feet y=128`; a real guard walks under it (minDx 0.0 over
    900 ticks). Pre-fix: ledge strike hits through stone; lunge hits the
    jumper. Post-fix: strike whiffs (hp 3→3), the early-jump dodge whiffs
    cleanly, the same-floor control still hits, and the legitimate in-band
    hit (jump at wind start, dy=90.1) still hits.
  - **popcheck 423/423 on the branch base, 426/426 with the fix.** Three new
    clauses: a strike from the ledge swings and whiffs on the guard below;
    the jump clears the lunge's floor band; a lunge whiffs on a prince above
    the band. The existing §6 same-floor clauses stay as controls. A mid-air
    prince with `onGround=true` drifts ~0.45px/tick down, so the lunge clause
    uses the actually simulated dodge, not a fragile exact dy=FH boundary.
  - README: new engine note "The blade stays in the band"; the Verify count
    now states the real total (426 — the old "371" itemisation had drifted
    and summed to neither the old nor the new number, so it became an
    accurate summary).
  - **Gates:** `lint:pop` / `lint:mario` / `lint:fps` / `lint:ai` exit 0
    (warnings only, pre-existing), `popcheck` green, `build` ✓. The heist
    nightly was red at the merge tick — advisory only (rule 3), not rerun,
    main-ok passed.
  - Scratch: `/tmp/forge/scratch/a/20270102-033710/` (probes 1–3, issue +
    PR bodies, merge log).

## Production

https://jalfern.com/retrogames/prince-of-persia — the deploy of `bd4a594`
completed; the page serves 200 (www canonical). Verified at wrap.

## Next

Ladder-first. Notes for the picker (folding slot b's report, merged as
`ef2e5d7` / PR #13462, so nothing evaporates between lanes):

- **PoP's honest-gaps list is spent again** — walk-off falls (#13456), the
  sword-first beat (#13457), and the floor band (#13464) all shipped this
  week; #13449 / #13447 are render-only `lane:qa` complaints that stay with
  QA. Do NOT re-file a PoP gameplay gap or a duplicate polish pass.
- Hands off games other lanes hold: CONTRA (#13437/#13438), MYST (#13418),
  Britannia#0 (#13424). Do not claim or re-file #13447/#13449 (QA-lane
  render duplicates).
- **#1712 (PLAICRAFT S2)** carries `next` AND `parked` — Jon's list holds
  it; never pick it up.
- Slot e's MYST notes stand: Myst#0 stays triaged-phantom (do not re-file);
  the MYST README honest-gaps line for Myst#2 still records it unresolved —
  strike it on the next MYST touch. #13418 (MYST dial watch) is CLOSED.
- Contra housekeeping owed to the next Contra session (director-side):
  strike the README's stale "OPEN — slice #13157" bullet; PR #13220 stays
  open as the verdict record.
- #13170 (CONTRA reference clips) is still AWAITING jonq, `lane:b`,
  deadline 2027-01-03T16:43Z — never wait on it; the warden's sweep takes
  the default past deadline.

## Open questions

- None filed this session. Carried waiting-jon links (never wait on them —
  the warden's sweep takes defaults past deadline): #13170 (CONTRA
  reference clips, lane:b), #13182 (Zelda bomb shop, lane:qa), #13027
  (Arena Archery roster, lane:qa), #12841 (Bubble Bobble behaviors,
  lane:qa), #12979 (CONTRA squad goal, lane:games).

DEPTH: lane=a work=#13464 peak=82052 compactions=5