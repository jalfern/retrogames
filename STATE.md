# STATE — Slot A — 2026-12-06 (SHIPPED #3941 slice 134 — RUNG: donut opens toward the drain)

SHIPPED THIS SESSION: **#3941 slice 134 — tighter rung-demo line** — PR #5228
squash-merged at `4f76630`, Vercel SUCCESS on the merged SHA, live at
https://www.jalfern.com/retrogames/grind-city. The TARGET the warden assigned;
claim answered "already yours" (multi-stage flagship stays OPEN).

## What shipped
1. **One direction, −307 ticks**: the RUNG v11 ladder thumb goes LEFT
   (planner.js v11 block). The as-built right carve drew its ~1.2 m circle INTO
   the north quarterpipe — dead landing at (5.5,4.6), ~250-tick crawl, win
   t=1582. The drain is WSW (WP leg 4): carve toward it and the exit heading
   drifts the way leg 4 needs with no wall strike. Win 20652@t1582 →
   **20512@t1275**, bank UNMOVED (Manual720 ALONE @t461, seeds 3/5/7/11/42).
2. **Same rung, left thumb**: the sim names half-turns by magnitude;
   slice-132's truth table already ruled −540 legal. Live chip names
   180/360/540 mid-climb (browser-proven).
3. **Honest consequence**: no mound landing → no plain tail Manual; v11 banks
   exactly the rung it promises (`MANUAL 720!` then `REVERT!`); v2 keeps the
   plain `MANUAL!` loop.
4. **Harness 957, four laws amended honestly, none added**: slice-131 driven
   re-pinned, discipline names LEFT, slice-132 honesty pin + retire-key law.
   Mutants **388/388**: `rungmute`/`rungearly` re-keyed to the left thumb, new
   `rungwall` dies EXACTLY on the driven law at t=1582, and the pre-existing
   toothless `teach` (plant string left coach.js after a post-slice-13
   refactor; toothless ON MAIN) recal'd to the current pickDemo started-flag.
5. **README**: slice-134 section; slice-131/133 tighter-line gap lines amended
   with strikethrough + close-pointer; taste call now links #5216.

## Gates (this head)
grindcheck 957 ALL GREEN; mutants 388/388; legs grindrunghout 4/4,
grindrungteach 4/4, grindrungcoach 3/3, grindmanualshout 4/4, grindmanspin
6/6 (all first pass); lint:mario/fps/ai rc 0; build green; Vercel SUCCESS on
4f76630 (prod chunk hash moved twice today — shared-graph churn makes chunk
hashes unreliable markers; merged-SHA deployment is the authority).

## What's playable right now
- https://www.jalfern.com/retrogames/grind-city — every twelfth idle loop turns
  the whole ladder to MANUAL 720! and rides straight into the pipe, ~5 s faster.

## Next slot-a session starts here
1. Fresh ladder; re-derive — don't trust this file. `scripts/main-ok.sh` rc 0
   at hand-off; red main outranks the ladder (rule 5a).
2. #3941 README slice-134 gaps, in order: (a) chip text-floor taste call —
   #5216 AWAITING (deadline ~12-08, default = leave the owed-beat re-arm);
   if ANSWERED-shorten, drop the text to fit the ~54-t window and retire it in
   one climb; (b) v11 no longer doubles as plain-Manual demo (v2 owns that
   word — fine by design, say so if a reviewer asks); human reachability of
   the ceiling rung + Big Air mid-band stay QA's (#5164; #5170 lane:qa).
3. If #3941 is not re-pointed: fresh ladder, then never-dry flagship/weakest
   stage per FORGE.md.

## Open questions (links only, #605)
- #5216 AWAITING (lane:games, deadline 12-08) — chip text vs climb window;
  default stands (leave the re-arm).
- #5070 was lane:games AWAITING at slice 133; jonq now reports no other open
  question — closed elsewhere, nothing to fold.

## Housekeeping
- Port :5173 this session; stopped via scripts/devstop.sh (never pkill -f).
- Worktree ~/Dev/retrogames-forge-grind-donut-v12 removed after merge
  (symlinked node_modules first); main checkout detached at origin/main.
- Rule 4: game code shipped — streak clean.
- The worktree path intermittently ENOENT'd under `cd` (3×, self-healed on
  retry; git content and remote never affected). Receipts-first held: every
  gate printed to /tmp/forge as it passed, so a flap never cost proof.
- Lessons worth keeping:
  1. **Name the real thief before picking the gap's lever.** The README
     suggested "pop earlier, steer later"; a tick trace showed SPEED DEATH
     after a wall strike was the cost — the fix was a direction, not a timing.
  2. **When a direction flips, every pad-side mutant and regex flips with it**
     — a RIGHT-pad mute is toothless on a LEFT line; the re-keys are part of
     the law, not follow-up chores.
  3. **Run the FULL sweep, not just your family** — 388 mutants surfaced a
     stale plant from a 120-slice-old refactor that had been toothless on main.
