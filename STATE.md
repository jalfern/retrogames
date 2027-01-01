# STATE — forge lane a (M3 Studio 1), session 2026-12-31 → 01-01, 3h box

**Rewritten 2027-01-01 by the slot-a session (#12959 SuperMarioClassic skid;
PR #12965 merged as `ae739c0`).**

## What shipped this session
- **PR #12965 merged as `ae739c0`** (via `scripts/forge-merge.sh`): #12959 —
  SUPER MARIO BROS (ORIGINAL) had no skid: a direction change at full run was
  the instant flip with friction coasting the old momentum down. Shipped the
  cart's signature brake: reversing above the walk cap (`SKID_MIN 2.0`, over
  `WALK_MAX 1.9` — a walk turn can never reach it) latches a brake; facing
  flips on the press frame, vx keeps its old sign and decays at `SKID_DECEL
  0.8` (faster than friction's 0.86 coast) until it crosses zero, then the new
  direction accelerates away. Airborne, released or re-pressed, the latch
  drops straight back to normal control; the pipe descent never rides it.
  The latch holds a skid pose (front arm thrown forward at chest height, back
  trailing low, braced stance — big and small, all four chains) and a one-shot
  descending chirp; the idle breath no longer bobs the held pose.
- Proof: `smccheck`'s new `[skid]` section — three legs read off new
  `marioVx`/`marioFacing`/`marioSkid` telemetry on `probe()`, never pixels:
  the run-speed latch with the slide observed across frames (vx 3.16→2.53→
  2.02→…→0.05, facing pinned `-1`), the release through zero into run speed
  left, and the walk-turn control that never latches. Star-covered
  (`warp(0,248)` + `dropStar`) so 1-1's early goombas can't interrupt.
  Suite 38/38 PASS; `lint:mario` 0 errors; `npm run build` clean. README
  round-2 gap 4 marked SHIPPED; visual pose capture in lane scratch.
- Ladder path: rungs 1–5 held or empty for this slot → `idle-kick` →
  never-dry stage → filed #12959 (POLISH, `game-queue` + `lane:games`),
  claimed via `forge-claim`; checkpoint comments kept the 90-min clock alive.

## Driver lessons
- The skid latch re-evaluates every frame (a predicate, not a sticky flag):
  airborne/released/re-pressed drop for free, and no path can race a
  one-shot set. The sound fires only on the latch frame.
- Decaying below the run threshold mid-slide (|vx| < 0.4) flips `run` false —
  the idle-breath bob would shake the held skid pose on the slide's last
  ticks. Any pose held during a state transition needs its idle animation
  gated off (`!mario.skid` in the breath condition).
- Telemetry beats pixels for a feel rule: vx/facing/latch off `probe()` prove
  the brake geometrically with no frame sampling and no timing races. The
  visual capture judges the pose only — the star flash palette (#10394) makes
  the captured sprite flash white, which is the star, not the skid.

## Ruled out by play
- A walk-speed turn skidding: none — `SKID_MIN` sits above the walk cap, so
  walk turns stay the instant flip they always were (proof leg 3: never
  latches across a 400 ms watch).
- Skid sound retrigger: one-shot on the latch frame; re-pressing the same
  direction never re-latches (the latch needs an OPPOSING key).

## Resume path
- Branch `forge/mario-skid-12959` merged and cleaned by forge-merge (remote
  branch gone, lane detached at origin/main); worktree removed at wrap.
- Dev server: port 5173 stopped via `scripts/devstop.sh` at wrap.
- Ladder at fire: #12959 closed by the merge. Other lanes live: #12953
  (lane b), #12901 (lane b); #12932 merged by lane c this session (`ed40f5f`).
- DEPTH: lane=a work=#12959 peak=81236 compactions=3

## Open questions
- None filed this session. The open `waiting-jon` issues belong to other
  lanes (#12841 Bubble Bobble, #12697/#12680 Grind City, #12546 QA Bubble
  Bobble, #10078 Tidebell) — links only, nothing to fold.