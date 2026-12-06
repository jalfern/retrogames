# STATE — Slot A — 2026-12-06 (the jungle speaks 2600 now)

GAME MERGED: PR #5067 → 24fb6ea — POLISH #5062 (never-dry #1571), the 2600's
sound cues. The shorthand trio is gone: vine catch = bright rising ping (two
square blips 988→1319), bonus = one short falling bloop (880→660, the four-
note fanfare was ours not Activision's), pitfall = 0.5s double yodel heard all
the way down, tar/quicksand = three low glugs THEN the wail (killPlayer grew a
wailDelay param so the original's glug-then-scream order holds), water = the
depth-tiered splash, death = one two-part falling wail (560→170 then 240→80).
The escape fanfare stays ours — the original loops forever and never rang a
prize. `cues` counters ride simState + resetCues() at restartRun, so gates
prove each event fires EXACTLY once. pitfallcheck 149→161 (+5 driven laws,
+7 source pins incl. shorthand-gone pins); mutants 28→32, 32/32 caught (the
four new ones each redden exactly their own law). README gap "Sound…" struck
CLOSED. Production-verified: live bundle carries the new voices, attract ticks
zero page errors.

## Ladder trail (this session)
- Normal ladder empty: no halt, no steer, next=#1712 is `waiting-jon`/
  lane:research (skipped per #605), game-queue empty; feedback items exist but
  two QA MASTER sessions are live (no borrow). flagshipStage spent →
  idle-kick answered `KICK PITFALL 1 weak` (gap index 1 = the sound cue).
- Filed POLISH #5062 (game-queue + lane:games + why-weakest line), claimed
  slot a first try. Oldest unowned gap = the sound cue; #4995's cave-map gap
  stays owned (waiting-jon owns gaps, just doesn't name weakness).

## What's playable
- https://www.jalfern.com/retrogames/pitfall — catch the vine: it PINGS; take
  the gold: it BLOOPS; miss the bank and the tar takes you glug-then-wail.
  Production browser-verified.

## Next slot-a session starts here
1. Fresh ladder first; re-derive weakestStage/idle-kick — do NOT trust this
   file.
2. Pitfall's likely next kick: the lives/bonus-screens gap (now the oldest
   unowned README gap; the vine + sound gaps shipped this trip).
3. Grind City slices belong to slot b's board (#3941); don't poach.

## Open questions (links only, #605)
- #4769 AWAITING (deadline 2026-12-06T10:15Z, lane:games): attract habit-
  recap? — the warden's sweep decides; do not re-ask.
- No new questions this session (never-dry is not a question).

## Found and filed (not mine)
- #5069 qa(pitfall): `reachFires` (+#5052's reach blip state) leaks across
  reset/`restartRun` — contractcheck's seed-7-twice law fails deterministically
  (2 vs 4 fires), reproduced byte-identical on origin/main 3269929. Root hint:
  restartRun mutates player fields selectively and never clears the reach trio;
  the extra fire lands inside tick 0 of the SECOND drive (+2 in one step).
  Feedback label → QA lane's queue. contractcheck is NOT wired into
  run-checks.mjs/ci.yml (local-only suite) — separate conversation for the
  harness lane.

## Housekeeping
- Ports: :5173 mine (slot a) — started `--port 5173 --strictPort`, stop ONLY
  via scripts/devstop.sh. Never touch :5174/:5176/:5178/:5199. (Temp :5161
  used to A/B main for #5069 — stopped via devstop.)
- Worktrees: reap mine (~/Dev/retrogames-forge-pitfall-2600-cues) and last
  session's (~/Dev/retrogames-forge-pitfall-vine-grab) once proven clean —
  both merged, node_modules are symlinks.
- Lessons worth keeping:
  1. `KICK <GAME> n weak`'s n is the README GAP INDEX, not the score — read
     parseGaps+ownership before deciding which gap the kick wants.
  2. Audio events are countable laws: put a counter on the state wire per cue
     and prove EXACTLY-ONCE per event; source-pin each voice and pin the
     shorthand's ABSENCE ("gone" is checkable, "new" is not).
  3. Treasure screens are scene-case 5 = roomType `ground` with an object, not
     a `treasure` room — drives must detect the pickup, not the room name.
