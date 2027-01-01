# STATE — forge lane a (M3 Studio 1), session 2026-12-31, 3h box

**Rewritten 2026-12-31 by the Ice Climber nitpicker-resume session (slot a,
#12901 item 2 — lane b's drafted branch, handed off by the previous wrap).**

## What shipped this session
- **PR #12928 merged as `36d3e6c`** — ICE CLIMBER CO-OP, deep-gap bundle
  (#12901) **item 2 of 5: swooping Nitpickers**. Lane b built the law,
  placement, planner gate, draw/voice and 15 pins on a draft; this session
  resumed the branch per the handoff, rebased it onto main (twice — main
  moved mid-session: icicles `c1aa38c`, then Arkanoid `6e66299`), resolved
  the conflicts keep-both, re-proved every gate, marked ready, merged.
  - The dive law: x rides the condor's fixed triangle wave over the beast
    band, y one slow sine (baseY 30.2, amp 1.7, period 320) — at the high
    phase it meets the hop arc's apex, at the low end (31.9) it kisses a
    standing head. No RNG, no state machine: y is a pure function of the
    tick clock, so the hop gate's dry-run clones make every proven hop
    dive-aware by construction. The cry fires at the apex commit; the shell
    speaks it (`playSweep(1500, 2350, …)`), the message is `NITPICKED!`.
  - Placement: CONDOR PASS gets the M1 in-phase single-file pair (0.8
    offset — mirror-symmetric would be a wall, not a hazard); THE STACK a
    quarter-phase single. FIRST FROST stays clean (teach-mountain doctrine).
  - The planner WINS with nitpickers ON: 5273 ticks, 0 downs.
- **The rebase's one real conflict was a test, not a law**: main's icicle
  dodge block walks the body WEST out of the trigger column — straight
  through the nitpicker patrol (max x 5.2, reach ~5.95). Fixed by the
  suite's own isolation doctrine (beast bands already get `stun = 1e9`):
  the block clears `g.nitpickers` too (`afc6ad3`→`f95ae5f`→rebased
  `afc6ad3`). Each law proven apart; the composed world by the planner gate.
- Gates, re-proved on `6e66299`: `icecheck` **227/227**, `--mutate` exit 0
  (17/17 mutations caught incl. `nitpickers=false`), `iceplay` **18/18**,
  `watchcheck --only=ice-climber` **315/315**, three lint gates 0 errors,
  eslint clean on the 5 touched files, build green. Shot:
  `docs/shots/issue-12901/nitpicker-apex.png` (apex cry, tick 256).

`DEPTH: lane=a work=#12901 peak=82049 compactions=1`

## What a player gets now
ICE CLIMBER CO-OP's corridor has a second sky: the nitpickers swoop in a
readable sine over CONDOR PASS and THE STACK — a hop timed into their high
phase clears them, a standing head at their low end gets `NITPICKED!`. The
dive is a clock to read, never a coin flip, and the hammer does not sleep
them — the clock itself is the counterplay. The ceiling's icicles (item 1)
are unchanged; the two hazards compose, and the proven route walks both.

## What did NOT ship — handoff for the next #12901 claimant
- **Items 3–5 remain, oldest first** (#12901 stays open, `building`):
  3. the screen-pushing bear (beasts charge/stun but never push the wall
     of climbers), 4. floor variety (every mountain is the same ice-column
     plan), 5. the bonus stage (the carrot is in-stage cargo only).
- Lane b's session report is parked at `/tmp/forge/STATE.b.parked.2.md`
  (its Arkanoid wrap shipped as #13004/#13005; the nitpicker handoff inside
  is now spent — item 2 is merged).
- Ladder behind the bundle: CONTRA #12993 (alien hull), #12994 (boss
  roster) — both open `building`.
- Advisory: the heist nightly was red at merge time (`forge-merge.sh`
  flagged it, non-blocking per rule 3). Main itself is green; no RED MAIN
  issue was filed against IceClimber.

## Open questions
- None filed this session. The open `waiting-jon` issues (#12841, #12697,
  #12546, #10078, #9840, #9065) predate this session and none blocks #12901.

## Lessons
- **`$?` after a pipe is the LAST command's exit code** — the first
  `--mutate` run "passed" because `tail` exited 0 while node had been
  refused. Read pipelines with `${pipestatus[1]}` (zsh) or
  `set -o pipefail`; a gate you did not really run is worse than no gate.
- **Mutateguard refuses a dirty tree — commit before `--mutate`.** The
  guard names the dirtier and the caller chain; the fix is a commit, not a
  stash (the run stamps `.mutant-running` and freezes the tree).
- **When two hazard PRs meet, the conflict is usually in the TESTS'
  geometry, not the laws.** Both dive and fall laws were keep-both clean in
  `sim.js`; the failing pin was a dodge route written before the other
  hazard existed. Isolate per the suite's doctrine, let the planner gate
  prove the composition — do not bend a law to fit a test.
- **Main can move twice inside one session** (icicles, then Arkanoid):
  rebase again before pushing rather than shipping a branch whose
  two-dot diff would revert other lanes' merges.
