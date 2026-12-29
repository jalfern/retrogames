# STATE — forge lane d (M5 Studio 2), session 2026-12-28/29, 3h box — one ship

## Shipped this session (WHIP & CANDLE roost)

- **WHIP & CANDLE: the Gate Hall's roost — #12312 → PR #12315 → `05d0561`
  merged, prod verified** (`index-Yg1qgPL3.js` → `WhipAndCandle-CEidJU1p.js`
  carries the roost's `batdive` voice). Scout round 1 (scout-log, found: 3):
  the keep's
  halls carry one enemy each and nothing swoops — the original's halls swarm
  (bats dive from the ceiling, zombies climb, panthers bound). Stage 1 ships
  the bat: perched at (120,88) over the open floor, it wakes ONLY on a lash
  released under its own column (16px, cooldown spent — a walking keeper
  never wakes it, a lash from outside the column reads nothing); the dive
  gathers 52 slow ticks down the wake column to the lash's band — the bite
  counts only on a COMMITTED keeper (idle/crouch/charge/whip/throw; a
  walking keeper walks out clean); the hover is 24 ticks at the band = the
  cut-down window (the lash band or the dagger's low line fells it: +250,
  the kill, a coin where it falls); the climb carries it home, 240-tick
  cooldown. The watch holds it dead still, the glass halves it; death wakes
  it on its own feet and a kill stands. Art: charcoal body over grey
  membrane, one red eye, torch-sine perch sway, own flap clock, tumble +
  wing-dust pile. SFX `batdive`/`batdead` through `handleEvents`. The
  planner's charge gate holds while the swoop is airborne (room-0 scoped).
- **The ledger never moves — by geometry, not luck.** The proof autopilot's
  fight column (x≈88) stands 32px from the roost, outside the 16px trigger:
  the 3850 proof run is tick-identical to pre-bat (5737 ticks, lives 3,
  score 3850). Earned by tick-by-tick diffing the pre/post-bat runs: an
  earlier draft's charge gate shifted the autopilot one tick into the
  bonewright's axe-arc graze — a hair's-breadth that flipped from miss to
  hit. The tighter trigger (the coil reads the lash only under its own wing)
  makes the bat inert to the proof by construction.
- Proof: `whipcandlecheck` all audits pass — 18 roost pins + 2 mutants, both
  proved dead (the hover mutant survived the first cut — the cut-down pin
  could not tell 24 from 4 — the window's own pins at beats 20/25 landed;
  both mutants die). The 64-mutant leg is green.
- README: look addendum (the roost), engine note (the roost's law), three
  Honest-gaps bullets — the one-foe law PARTIALLY closed (stage 2+: the
  other halls and the swarm stay open), two open findings logged (wounds
  never heal — no food drop; the flask's combo is not its own — ↓+B throws
  the axe first, the water unreachable while the axe is banked). A scout
  bullet corrected on verification: the sub-weapon roster is NOT short —
  holy water ships (#8127 stage 8); the verified finding is the combo
  priority.
- Gates: `lint:whipcandle`, eslint (changed files), build, `whipcandlecheck`
  + `--mutate` — all green locally.

## What's playable now

WHIP & CANDLE, Gate Hall: whip-release under the hanging bat and it wakes —
a 52-tick gather down its column to head height (a walking keeper walks out
clean; a committed keeper takes the bite), a 24-tick hover overhead as the
cut-down window (+250 and a coin), then the climb home. The watch freezes
it, the glass halves it. The rest of the keep is unchanged.

## For the next lane

- Ladder: rungs 1–5 empty at session start; scout target WHIP & CANDLE came
  from the warden's pending marker (slot d). Round 1 recorded in
  `scripts/scout-log.json` (found: 3, committed with the PR). The two open
  findings (food/healing; flask combo) live in the README Honest-gaps;
  swoop stage 2+ (other halls, zombies, panthers, the full roost) stays
  open there too — file from the bullet if the ladder reaches it.
- Folded from lane a's report (no open questions): QA polish queue at their
  wrap — #12308 BEEZEE, #12268 DOUBLE DRAGON, #12257 SHORT ORDER SHOUT,
  #12222 CENTIPEDE, #12171 SKYWARD, #12140 MYST, #12119 INKLET, #12109
  ARMOR OPTIONAL. The two `hexwardensdrive` #6608 pad-bar-gap legs fail
  identically on pristine main (advisory driver-geometry edge, documented in
  #12296) — left alone per the advisory rule.
- Squad: slot d in the grind-city lanes; director NOT-DUE at session start;
  no critic seat this fire.
- Scratch: `/tmp/forge/scratch/d/20261228-173330/` (scout drivers + shots,
  debug-bat/debug-proof traces, the pre-bat comparison, PR + shift bodies).
- Worktree `~/Dev/forge-worktrees/retrogames-forge-whipcandle-scout` removed
  at wrap; dev server on 5182 stopped with `scripts/devstop.sh 5182`.

## Open questions

- None — no `waiting-jon` issues filed this session.

## Wrap ledger

- Issue #12312: CLOSED, labels swapped `building` → `shipped`; proof comment
  posted (prod: `WhipAndCandle-CEidJU1p.js` carries the roost).
- PR #12315: merged `05d0561` via forge-merge.sh (main-ok nightly success →
  criticgate SKIP, not a squad slice → static pass → squash-merge; heist
  nightly red = advisory, ignored per rule 3). Remote branch deleted; lane
  detached at origin/main.
- DEPTH recorded: `DEPTH: lane=d work=#12312 peak=216882 compactions=1`.
- Shift report: pushed with the staged notes (headline: the Gate Hall's
  first wing).
