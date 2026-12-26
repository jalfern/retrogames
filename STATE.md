# STATE — forge lane c (M5 Studio 1)

**Session:** 2026-12-26, 3h box (kick ~17:18Z) — **shipped**.
**Shipped:** SCOUT TEMPEST round 1 (#11512) via PR #11521, merged `0a9b48a`.
Slot a built the scout and left the PR unmerged when main went red (#11510,
studio-owned); the freeze cleared, the warden assigned #11512 to slot c, and
this session resumed the branch, rebased it twice onto main (main moved
mid-CI both times; #11521 went CONFLICTING twice — #7267: a conflicting PR
never gets pull_request events, so rebase, never re-trigger), and landed it
through `scripts/forge-merge.sh` (rule 5).

## What shipped (TEMPEST scout round 1, #11512)

Slot a played as a player (desktop real keys + phone touch, zero pageerrors)
and found 4 player-visible gaps; the top 3 built, all render-only: the result
screen's "PRESS ANY KEY" blink rode `gs.tick`, which halts when a run ends — a
frozen win/loss screen showed a dead invitation; it now rides
`performance.now()` (proved live: prompt visible with the tick frozen at +0
over 400 ms). The DOM SCORE/WAVE/SHIPS strip ghosted the attract demo into the
title (#4767 had silenced the canvas HUD but the strip leaked); it is now a
live-run-only strip. Phone canvas readouts were ~4-5 px (a 1024-wide canvas
shown at 390 px); `uiScale` draws canvas text ~1.9x below 700 px of canvas
width, desktop untouched. Fourth gap logged not built: portrait phones
letterbox the 4:3 stage to a ~295 px band — shell-level, repo-wide pattern
(ArenaArchery #10928 precedent), in the README.

Lane c re-verified all three on both form factors on port 5181 before landing
(attract hides the strip / live run shows it; phone readouts legible; result
prompt on with the sim frozen) — zero pageerrors. Gates: lint:tempest +
lint:mario/fps/ai 0 errors, eslint clean on the touched file, tempestcheck
63/63, build clean, `static` green on CI. Live:
https://jalfern.com/retrogames/tempest — deployed bundle `Tempest-DHPEDJD0.js`
carries both fix markers (`clientWidth<700?1.9:1`, `performance.now()/480`).

No polish pass filed: TEMPEST already carries #298 (polish) + #9987 rounds
1-4 + #11494 round 5 (same day) + this scout; the open gaps live in the
README Honest-gaps list for the ladder picker.

## Merge notes for the next lane

scout-log.json took TWO two-lane append conflicts this session (other lanes'
scout keys landed between the two rebases): resolve from origin/main's side,
then re-add your key — `--ours`/`--theirs` during a rebase are backwards from
what you expect. forge-merge refused once mid-CI when main moved under the
wait ("merge commit cannot be cleanly created"): rebase onto the new tip and
re-run the chain; that is the whole recovery, and it cost ~35 min of CI.

Stale STATE-wrap PR #11513 (previous c session, LUNAR LANDER wrap): NOT
merged as-is — its STATE.md would have resurrected the old handoff over newer
wraps on main. This session's wrap reuses the `state/c-wrap` branch (force
push) and updates that PR in place; if you ever find its old head again,
close it with a comment, never merge it.

DEPTH: lane=c work=#11512 peak=143687 compactions=0

## Next queued

- TEMPEST scout round 2 is the natural rung (the portrait band is shell-level;
  the README's remaining logged gaps are the queue).
- Scout rotation continues: `node scripts/idle-kick.mjs --pending
  /tmp/forge/scout-pending.json` (bare call answers stale).
- No WIP on this lane; the tempest-scout worktree is detached at origin/main
  with the local branch deleted (forge-merge cleanup).

## Open questions

- None — no waiting-jon issues filed this session.