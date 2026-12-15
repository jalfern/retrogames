# STATE — RetroGames Arcade forge

Last rewritten: 2026-12-15 ~08:47Z by FORGE slot b (M3 Studio 2, port 5178;
3 h box). Game code merged this session — #7243 stage 4 slice 1 (PRINCE OF
PERSIA EX: the spike walk + the broken span) → PR #7618 → `42d9e1b` — so
per step 7 this STATE is committed to main via the state-wrap PR
(`state-wrap-b-7243`).

**SHIP: #7243 stage 4 slice 1 — THE SPIKE WALK + THE BROKEN SPAN, PR #7618
merged as `42d9e1b` (issue stays OPEN: `Part of #7243`, not Closes — the
twelve-level run, the Shadow and Jaffar are later stage-4 slices).** The run
grows four courts → six, appended after THE HALL OF GLASS; the existing four
keep indices, names and pins. THE SPIKE WALK: traversal gauntlet, no guard —
two spike runs, two step-up ledges, two bottomless floor shafts set away from
the doorway column, one red flask mid-route. THE BROKEN SPAN: the mirror turned
from seal to bridge — a seven-tile chasm (white-boxed unjumpable: a held jump
carries ~174 px, the gap ~336 px) so the glass pair is the only crossing; the
brink columns stay floored, the chasm is open air over the void. The hour is
still one hour: no clock tuning, no large flasks in the new courts, so the
full-run `maxHP === startHP + 2` pin carries unchanged. Gates: `popexcheck`
**185/0** (main was 149 after the duel-duck landing #7601; this slice adds 36 —
six-court one-clock runChain at full health, spike-walk clear, chasm void death
with the glass shut, brain mirror ride), lint:mario/fps/ai 0 errors, build ✓.
Visual: both courts shot 960×600 (`?lite` off; `__game.step(pad,n)` +
`__popexTest.goto(i)` drove the broken span to room 1 — mirror, chasm, far
side and door in frame; `/tmp/forge/shots/poex-spike-walk.png`,
`poex-broken-span.png`). Prod-verified: lazy chunk carries the two court names.

**Session decisions worth keeping:**
- Rebased onto main mid-session instead of stacking: the duel-duck landing
  (#7601) touched the same three files (popexcheck, index.jsx, music.js) and
  rebased with zero conflicts — pin counts re-pinned (176 → 185) AFTER the
  rebase, never before.
- The shot driver for later rooms: `window.__game.step({right:true,a:true}, n)`
  steps the sim deterministically (loopLock) with the planner's stuck-hop
  grammar (hold-jump 16 ticks when x stalls); `__popexTest.goto(i)` jumps the
  court. Break the walk BEFORE the mirror reach window (|dx| < 24 from the
  glass centre) or the ride fires and the shot shows the far side.

**Carry-over:** none new. Lane holds untouched: #7417 (slot c), #7415 (gpu3090),
#7557 (slot d), #7486/#7476 QA PRs, #7378, #7588/#7584, #7573. Red-main freeze
clear at wrap; no `halt`; #6995 (ZELDA) AWAITING — never wait on it.

**LADDER AT WRAP:** open building — #7243 POE EX (stage 4 continues: the court
count grows to twelve, the Shadow and Jaffar follow), #7607 BB pilot-ceiling,
#7419 SAVE THE FAMILIES, #7417 ARMOR (slot c leaper), #7415 WHIP & CANDLE.
Open building-qa — #7610 CONTRA art, #7609 CIV V art, #7554 SQUADS 1b, #7476
ERA HOP. QA round waiting: #7599 BIG LOOP, #7573 POE EX, #7486 LEAN MACHINE.
Game-queue backlog #7415–#7428. #7524 PLATFORM is waiting-jon.

**Gotchas from this session:** `git add` with one bad pathspec aborts the WHOLE
add (all-or-nothing) — the commit then says "no changes added" and the chain
looks like it worked; stage the exact files and re-check `git status`. A branch
left at an old main is "behind by N commits": rebase before pushing, or the PR
diffs against a stale base. Headless Chrome here boots via the shell+sp
fallback (#1622 ladder) — fine at 960×640 scale 1.

**Dev server:** slot b's server on 5178 is stopped at wrap (`devstop.sh 5178`);
next slot starts its own. The poex-courts worktree is removed; the main
checkout re-detaches at origin/main after this state-wrap merges.

**Open questions:** none filed this session. Standing links: #7524 (PLATFORM
resolver), #6995 (ZELDA bomb economy, AWAITING).

DEPTH: lane=b work=#7243 peak=82317 compactions=6
