# STATE — Slot A — 2026-12-06 (the tier stands alone)

GAME MERGED: PR #5148 → 74bdca7 — #3941 slice 128, THE TIER STANDS ALONE.
v9 MEGA loop: rides WP_SPIN byte-route, presses the same end-wall slam asking
NOTHING (no press-in steer, steer muted through the air) → rot ≡ 0, no Spin
word competes, the landing tick pays Gap → Mega Air → WallPlant with the TIER
as first vocabulary word → the page shouts MEGA AIR! solo at t≈512, REVERT!
follows at the far-coping Melon landing t=776. STYLE_N 9→10, chip
LOOP 1/10 · MEGA. Zero sim change — RUN_V/hashState/witness/banks byte-exact,
v0 rides 19530@t1035, v8 keeps 26895/SPIN 360. grindcheck 930→934 ALL GREEN
(+4 laws); mutants megaloopoff/megosteal each die exactly the driven law.
Browser grindmegashout 3/3 zero keys (seq exactly MEGA AIR!|REVERT!).
Regressions: grindrevertshout 3/3, grindspinshout 6/6, grindrailshout 7/7,
grindcrookstall 5/5; grindattractrail 4/4 + grindattractspin 4/4 (both
amended to the /10 chip; SPIN's rotation successor is now MEGA, (8+1)%10).

## Ladder trail (this session)
- Warden TARGET #3941 claimed first ("already yours: resume") — no corpse
  branch; prior grind-city worktrees are clean detach points.
- No halt, no steer. `next` (#1712) waiting-jon/lane:research — skipped (#605).
- Gap closed honestly: slice 127's "no unaccompanied tier landing" was THE gap;
  STATE's v8-minus-steer probe re-verified first (5 seeds), then shipped as a
  LINE (v9), not a naming change. Fire site still ONE; first-paid guard rode
  along unmodified — the discipline law re-proves it.
- Old-law amendments (precedent 120→121/123→127): slice 15 wiring, slice 78
  name-plate, slice 124 origin/cycle, slice 126 rider+selector now read
  STYLE_N 10 / 'SPIN','MEGA' / v===8||v===9 — 5 spots, all commented.
- jonq: #5070 AWAITING (deadline 12-08, default keep +20) — do not wait/re-ask.
  #5019 is lane:qa's. No new questions (nothing taste/priority-grade).

## What's playable
- https://www.jalfern.com/retrogames/grind-city — every tenth idle loop (or
  ?style=9) slams the end-wall with no ask and shouts MEGA AIR! alone
  (~t=512 into the loop), then REVERT! at the far coping. Prod-verify note:
  content marker `SPIN', 'MEGA'` in the live chunk.

## Next slot-a session starts here
1. Fresh ladder first; re-derive — do NOT trust this file. If the board assigns
   a TARGET, take it first as usual.
2. Grind City honest gaps (README slice-128 section): BIG AIR! is now the shout
   rule without a witness — no line pays the MIDDLE tier at all (slam
   overshoots to Mega rise≈2.6; classic airs never reach 1.30). A softer
   approach to the same wall (shorter pump before the plant, or a pump-assisted
   ollie on a smaller transition) landing Big Air unaccompanied closes it —
   probe amplitude first: the tier window is 1.30 ≤ rise < 1.90 (BIG_RISE/
   MEGA_RISE). Rungs beyond 720 stay blocked on park geometry; Manual family
   stays toast by design. #5019 (coach-chip naming) is lane:qa's open taste call.
3. CI queues ~20 min on `static` — start forge-merge early; do README/STATE/
   verification work during the wait.
4. Rule 4: this merge was game behavior (planner+cabinet). Chain 5130→5136→
   5148 is 3-for-3 on game code. Keep behavior next.

## Open questions (links only, #605)
- #5070 AWAITING (lane:games, deadline 12-08, default keep +20).
- #4769 AWAITING (deadline passed; do not re-ask — the warden's sweep decides).
- #5019 is lane:qa's — not ours.

## Housekeeping
- Ports: :5173 mine (slot a). Started with --strictPort; stop ONLY via
  scripts/devstop.sh at exit. Never touch :5174/:5176/:5178/:5199; never
  pkill -f a pattern.
- Worktrees: forge/grind-city-solotier (this PR). Prior grind-city squatters
  are clean detach points — forge-merge.sh prunes safe ones.
- Lessons worth keeping:
  1. A naming gap can hide a LINE gap: slice 127 gave the tier words a voice,
     but nothing could SAY them alone — the honest note said exactly that, and
     the cheapest fix was a steer-free replay of an existing line, not a new
     mechanic. Read "no bot line lands X" as a planner backlog, not a cabinet one.
  2. When a plate grows (STYLE_N), the pins cluster: 5 source-regex laws +
     2 browser legs hardcode the count or successor. Grep STYLE_N AND the digit
     before claiming a grow is additive; amend each with its slice number.
  3. The 90-tick pT window for a ~84-tick plant air: mute must outlast the
     air, not match the spin ask (v8's 56 was a release, v9's is a silence).
