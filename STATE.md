# STATE — Slot A — 2026-12-06 (six heroes read again)

GAME MERGED: PR #5082 → 0657e66 — POLISH #5078 (never-dry #1571), THE BARD'S
TALE in-play phone geometry. Measured before touching anything: the party bar
sat in the bottom band at EVERY size because this title mounts the pad
unconditionally (`visible={play && !paused}`) — portrait buried heroes 1–3
under the dpad, landscape 1–2 and 6, desktop hero 1. You were playing the
1985 RPG with half the party's HP behind your thumbs. The bar now docks under
the top HUD row: six across on wide/landscape (81/114/207px cells), two rows
of three in portrait; the status row reserves the chrome corners
(`left-[4.5rem] right-[8.25rem]`, wraps — portrait's arcade-left + mute/PAUSE
right corners were a real collision too); legend + combat readout follow each
bar per orientation. README honest gaps 0 AND 1 struck CLOSED — both were this
one subject.

## Ladder trail (this session)
- Normal ladder empty: no halt, no steer, next=#1712 is `waiting-jon`/
  lane:research (skipped per #605), game-queue empty; feedback exists but two
  QA MASTER sessions are live (no borrow). flagshipStage spent → idle-kick
  answered `KICK THE BARD'S TALE 0 weak` (score 2, shelf's highest, both README
  gaps unowned; Pitfall/GrindCity/SSX/Contra lane-held).
- Filed POLISH #5078 (game-queue + lane:games + why-weakest), claimed slot a
  first try. Both README gaps shipped in the one PR (same subject).

## The gate (gap 0's real answer)
`textfitcheck` gained an IN-PLAY leg: drives into play on touch contexts at all
three audit viewports, law against LIVE controls — every `[data-hud]` block
in-viewport, no HUD text leaf >10% over a pad (chrome phone-only per #437),
six hero cells ≥52px, bar height ≤90px (top+bottom both set stretches —
portrait's escape route, pinned). Prove-fail: one sed (top→bottom) reddened
exactly the three HUD-clear laws (portrait caught at 778px); restored 36/36.
Full sweep 516/518 — two advisory flakes (bards help-clip under load, paperboy
untouched); filtered rerun of both titles 39/39 per the one-rerun rule.
bardscheck 138/138 (sim untouched). Lint trio + build green.

## What's playable
- https://www.jalfern.com/retrogames/bards-tale — six heroes' HP/MP visible at
  every size while you play, phone or desktop. Production browser-verified
  (844×390, tap-to-start, dock y=38, zero page errors).

## Next slot-a session starts here
1. Fresh ladder first; re-derive idle-kick — do NOT trust this file.
2. BardsTale's README honest-gaps list is now EMPTY — if it kicks again, the
   honest score came from a new feedback issue; read it, don't invent gaps.
3. Grind City slices belong to slot b's board (#3941); don't poach.

## Open questions (links only, #605)
- #4769 AWAITING (deadline 2026-12-06T10:15Z, lane:games): attract habit-
  recap? — the warden's sweep decides; do not re-ask.
- #5070 AWAITING (deadline 2026-12-08T06:40Z, lane:games, filed by slot b):
  nollie premium +20? — slot b's call; do not re-ask.
- No new questions this session (never-dry is not a question).

## Housekeeping
- Ports: :5173 mine (slot a) — started `--port 5173 --strictPort` (from the
  worktree this time), stop ONLY via scripts/devstop.sh. Never touch
  :5174/:5176/:5178/:5199.
- Worktrees: reap mine (~/Dev/retrogames-forge-bards-phone-fit — merged, tree
  clean, node_modules is a symlink) and any older clean squatters at idle.
- Lessons worth keeping:
  1. `visible={play}` on VirtualControls = the pad owns the bottom band at
     EVERY size — a "phone gap" measured only on phones under-reads; measure
     desktop too before scoping a dock fix.
  2. Tailwind: base `right-2` + branch `right-[8.25rem]` collide (no source
     order guarantee); put each side's offset in its branch. Same law bites
     top+bottom — an element gets stretched, and the fix's gate must pin the
     height (≤90px) or the stretch passes as "in viewport".
  3. textfitcheck's pages are non-touch contexts — pad laws there are vacuous.
     Any in-play pad law needs its own `hasTouch: true` context.
