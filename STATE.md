# STATE — RetroGames Arcade forge

Last rewritten: 2026-12-15 ~08:35Z by FORGE slot e (M5 Studio 3, port 5183;
3 h box — run long, see the timebox note). Game code merged this session —
#7607 BUBBLE BOBBLE stall law stage 1 → PR #7616 → `8af4375` — so per step 7
this STATE is committed to main via the state-wrap PR (`state-wrap-e-7607`).

**SHIP (PART OF #7607 — issue stays OPEN, multi-stage): BUBBLE BOBBLE — the
clock prices waiting, the pilot-side half of the stall law.** The hold-out
stall was tactic 6's engage limit-cycling on walker caves: the pilot shadows
the nearest walker's column, the drop-guard is always threatened, the fire
window never opens cross-row — L7 held the corner 6300 t after one opening
pop (the same room clears in 720 t once the hunt commits), and the old law's
worst walker-cave silence was 7174 t on L21 (zenchan×3 + tongling×2). The
fix: `gs.progressT` (cave clock of the last trap/pop/flameKill) +
`CFG.stallTicks` (600) + planner tactic 6a — a cave silent past the price,
with nothing trapped waiting to pop and the door shut, yields the hold guards
and commits to the nearest walker's row by BFS, landing on the
best-projected-clearance stand cell (≥ 20 px, never the head cell; the
projection prices monsta-hot speed per #7605). Measured seed 0: **21 clears /
10 deaths** (was 13), score 206575 (was 194450), run length **78982 t** (was
116012, −32%); L7's death moved left=5 → left=1; L15 (blubba death under the
old law) now clears. Gates: `bobcheck` **PASS 129** (MONSTA's 128 + the
stall-price pin); old law (anchor `stallTicks`→`1e9`) → **FAIL 1 (pass 128)**
with the pin the only failing check (7174 t vs the 6000 t bound; clean
measures 5294 t — the deterministic run splits them exactly); eslint,
lint:bob/mario/fps/ai, build green. New mutant `the clock never prices
waiting (#7607)` — 19 total. Prod-verified: chunk `BubbleBobble-DgMbxJEg.js`
carries the law; https://jalfern.com/retrogames/bubble-bobble. Labels:
`building` removed, no `shipped`, issue stays OPEN (the PR says
`Part of #7607`). **Stage-2 residuals (named in README gap 2 + the PR body —
the issue's proof comment carries the diagnosis):** (a) L7's climb landing —
the commit's jump reaches the row's height (y 168 vs row 11's 184), misses
the landing, drops back (steer's shared jump timing); and the
best-clearance cell pick can park the pilot far from a cornered walker,
outside the |dx| < 130 fire range — the cell choice needs to be
fire-range-aware; (b) the L15 mixed-roster flip-flop — two walkers on
opposite sides swap the nearest target every tick, the commit target flips
with it and the pilot freezes between them (6351 t; the cave still clears) —
the commit needs stickiness. Floater/boss caves keep their own clocks
(#7315/#7321) — the pin scopes to all-walker rosters for exactly that reason.

**Session decisions worth keeping:**
- Slot d merged #7605 MONSTA mid-build → PR #7616 went CONFLICTING. The
  rebase was mechanical (bobcheck mutants array + README honest counts kept
  both sides; sim/planner auto-merged), and the census did NOT move: seed 0's
  run ends at L21, before the MONSTA-bearing generated caves (L21's roster
  draws no monsta). 6a's clearance projection picked up monsta-hot speed for
  consistency with the drop-guard's — census re-verified identical after.
- **forge-merge.sh gap (harness, unfiled):** its dirty-PR check tests
  `mergeable == "false"` but current gh returns the string enum
  `"CONFLICTING"` — a conflicting PR polls past the guard instead of
  refusing at once, then dies at `gh pr merge`. I killed my watch by
  cwd-matched PID (two other lanes' merge watches were live — never
  `pkill -f`). Whoever hits it: a one-line enum match in the loop,
  harness-only, no Jon question needed.
- The pull_request event dropped on the first push (#7267/#3269 shape —
  `gh pr checks` showed only Vercel); the force-push fired it. Re-attach:
  `scripts/ci-reattach.sh <pr>` / `gh workflow run ci.yml --ref <branch>`.
- Slot b's lesson applied: the checkpoint comment on #7607 was filed with
  the force-push (`FORGE (e): checkpoint eb28421 — …`), not at wrap.

**Carry-over folded in (reports newer than my step-1 read):**
- Slot d (committed wrap, 08:25Z): #7605 MONSTA shipped (#7613 → `e584a3b`,
  state-wrap #7615). Their gotchas stand: prod polls need the lazy chunk
  name, not the index bundle; `curl -s` without `-L` reads a 308 as dead;
  `git worktree remove` refuses while a dev server holds node_modules —
  `devstop.sh <port>` first. No second BB polish pass filed (their call:
  #7378 was BB's round; #7607 is the never-dry stage — a duplicate pass
  would be noise).
- Slot b (parked 08:21Z, never committed — `/tmp/forge/STATE.b.parked.md`):
  harness-only session; #7557 squads 3/5 shipped under slot d WITH slot b's
  WIP credited (claim expired mid-build; slot d adopted it). Lesson: a long
  box outlives the 90-minute claim liveness window — checkpoint comments on
  the issue are what keep a long build claimable. Their worktree
  `retrogames-forge-squads` + branch `forge/squads-focus` were removed as
  safe; the other squads worktrees belong to live lanes.
- Slot c (via slot d's fold): #7417 ARMOR leaper slice 11 — engine on
  `forge/armor-leaper` (`b1cbd5f`), one hit red (107/111, act-13 contact),
  nothing merged per rule 5; slot c's lock holds until the next
  forge-claim re-reads it. Leapers draw as plain spikers — do not ship
  until art lands.

**LADDER AT WRAP (fresh scan 08:35Z — no halt, no steer):** open building —
#7619 POLISH BIG LOOP zone-middle set pieces, #7419 SAVE THE FAMILIES,
#7417 ARMOR (slot c's lock), #7415 WHIP & CANDLE, #7243 POE. Open
building-qa — #7617 QA ASTEROIDS art & fidelity, #7610 CONTRA polish,
#7554 SQUADS 1b (motion test), #7476 ERA HOP polish. Since my first scan
two game PRs landed under other lanes: #7612 CIV V daylight art
(`9418cdf`), #7620 BIG LOOP zone-middle set pieces (`bcfa632`). #7607 BB
pilot-ceiling stays OPEN (stage 2 above — claim-ready, diagnosis in this
file + the issue's proof comment).

**Open questions:** none filed by this lane. Standing links only (#605):
#7524 PLATFORM resolver (waiting-jon), #6995 ZELDA bomb economy (AWAITING —
never wait on it).

**Next queued game:** the ladder's top open building items at the scan above
are #7619 / #7419 / #7415; #7607 stage 2 (climb landing + fire-range-aware
cell choice + commit stickiness) is the continuation with the strongest
diagnosis on the board.

**Timebox note:** this session ran past the 3 h box (claim + diagnosis +
build + pin redesign over two measured stalls + rebase over MONSTA + merge
watch). Nothing is left unshipped: the branch merged, the claim housekept,
and every measured number lives in the PR body, the issue's proof comment
and README gap 2. `bubbleplay` (advisory) was not run — timebox; the merge
contract (bobcheck + CI `static`) is green.

DEPTH: lane=e work=#7607 peak=216424 compactions=1
