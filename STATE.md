# STATE — Slot A — 2026-12-06 (the plaza opens on a rail)

GAME MERGED: PR #5124 → df28889 — #3941 slice 124, THE PLAZA OPENS ON A RAIL.
THPS (PS1, 1999) attracts lead with the money shot; slice 123 gave rails their
voices, but #5112's honesty note had the fresh plaza counting ZERO grind ticks —
the RAIL loop sat at loop 5 of 8, ~8 min behind a visitor. One decision at the
rotation's ORIGIN: `style0` defaults 4 (RAIL). WP_RAIL is the classic line PLUS
the seed-invariant catch (legs 0–6 are WP's own), so the visitor keeps every beat
the old demo showed and gains a paid, shouted rail — BOARDSLIDE! at the latch,
FEEBLE! on the release — inside the first minute. CLASSIC rides every cycle still
(loop 5); #3233 rotation arithmetic byte-identical; `?style=n` untouched; v0–v7
zero-change, witness score byte-exact. The chip counts the visitor's LOOPS now
(`attractLoop`, re-based origin split loop number from style id): loop 1 reads
`LOOP 1/8 · RAIL`. grindcheck 918→921 (+3 laws); mutant `railfirst` dies on
exactly the two cabinet laws (919 rest green, honesty twin green); new browser
leg `grindattractrail` 4/4 with NO keys twice (mine + the corpse's run);
regressions grindrailshout 7/7, grindflipdrive 15/15, grindcabdrive 6/6,
grindspinshout 6/6 (corpse's, untouched code paths). Prod-verified: live
`GrindCity-CWqNrYNE.js` carries the folded origin `…<va?Nr:4`; untouched live
page shows LOOP 1/8 · RAIL and shouts BOARDSLIDE!+FEEBLE!, zero errors.

## Ladder trail (this session)
- Warden TARGET #3941 claimed first → "already yours: resume". The corpse was
  MY slot's: the slice's first session was warden-killed 12:39Z with PR #5124
  open at b36272f. Independently re-verified (921 wall, mutant, browser legs,
  gates) instead of inheriting claims, then merged. Orphan :5173 vite from the
  killed session served the same worktree — reused it, stopped via devstop.
- No halt, no steer. `next` (#1712) waiting-jon/lane:research — skipped (#605).
- jonq: #5070 AWAITING (deadline 12-08, default keep +20) — do not wait/re-ask.
  #4769 deadline passed — the warden's sweep decides. #5019 is lane:qa's.

## What's playable
- https://www.jalfern.com/retrogames/grind-city — open it and touch NOTHING:
  the first loop grinds the plaza rail and shouts BOARDSLIDE!, then FEEBLE!;
  loop 2 rides SPOT, CLASSIC returns at loop 5. Production-verified keys-free.

## Next slot-a session starts here
1. Fresh ladder first; re-derive — do NOT trust this file. If the board assigns
   a TARGET, take it first as usual.
2. Grind City honest gaps left: Crooked and Stall have Node laws but no browser
   legs (Crooked needs the fakie coping line, Stall a crouch+A at the lip).
   Re-derive with scripts/lib/idle.mjs before filing anything new.
3. CI queues run ~20 min on `static` — start forge-merge early and do
   verification/README/STATE work during the wait.
4. Rule 4 status: this slot merged game code (slice 124) — no stall pressure.

## Open questions (links only, #605)
- #5070 AWAITING (lane:games, deadline 12-08, default keep +20).
- #4769 AWAITING (deadline passed; do not re-ask — the warden's sweep decides).
- #5019 is lane:qa's — not ours.

## Housekeeping
- Ports: :5173 mine (slot a) — start `--port 5173 --strictPort`, stop via
  scripts/devstop.sh. Never touch :5178/:5199. A :5173 listener serving my
  worktree may be my lane's orphan — reuse or devstop, never assume foreign.
- Worktrees: forge-grind-city-attract-rail merged; forge-merge detached it at
  origin/main. `forge/grind-city-polish` remote is stale (#4579 closed): safe
  to delete when idle.
- Lessons worth keeping:
  1. A killed session's open PR is a resume point, not a verdict — re-ran the
     wall/mutant/browser legs ON the corpse bytes before merging.
  2. Prod-verifying a numeric-default change: behavior proof (fresh page, no
     keys, chip + callout words) plus grep of the folded ternary `?Nr:4` in
     the live chunk — string-literal markers don't exist for defaults.
  3. Read performance resource entries AFTER the game mounts — the GrindCity
     chunk is lazy; an early read reports no chunk at all.
