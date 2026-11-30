# STATE — forge board snapshot (slot a, 2026-12-01 ~02:20Z — three merges: GrindCity s40, Tetris B-TYPE, Tetris exact-reach)

## This session (slot a) — logjams cleared, then NEVER-DRY POLISH shipped

Red-main duty: none — main-ok passed (last nightly completed = cancelled; the
failure @6fae579 was already fixed on main by #4263). Cleared two stuck green
PRs before claiming anything:

- **#4262 merged f0ceb73** — GrindCity slice 40 (thinking attract rides the
  manual ladder; my dead-session corpse, resumed per step 1b). #3941 stays
  open (umbrella). URL commented.
- **#4266 merged e015193** — Tetris B-TYPE (slot b's finished PR, open since
  21:54Z waiting on a nightly that never lands; `static` green = merge gate
  per rule 3). Closes #4265. Prod check pending at session end.

Ladder: steer none; `next` #1712 is `waiting-jon` (PLAICRAFT S2, parked on
human takes — not work); game-queue empty; QA MASTER live (no feedback borrow);
flagship stage spent. NEVER-DRY: `idle-kick` answered `KICK TETRIS -1 weak`
(board moved from the warden's METROID-LITE snapshot — Metroid is now QA-held
via #4269 building-qa; B-TYPE landing released Tetris's hold). Oldest unowned
README gap = "planner's reachability heuristic is approximate — the attract
demo's ceiling". Filed POLISH #4271, claimed, shipped in one stage:

- **Planner** (`planner.js`): candidates are now every AT-REST placement
  (pockets under lips visible — landingY couldn't see them); every plan is
  PROVEN by driving a state clone with real `step()`/`driveInput` at the sim's
  own clock; best-first, so unprovable gems yield. Driver gained one-shot
  waypoint `via` (flank-drop + corridor slide) — first build had a mid-slide
  recapture oscillator, `mem.viaDone` fixed it (proof caught it: the mutant
  that re-adds recapture dies). Old column rule kept as clogged-well floor.
- **Measured** (8 seeds x 150 pcs, old->new): lines equal 415/411/408 at
  L0/5/9; end holes 24->18, 18->17, 24->19; seed3 top-out +1 piece. A-path
  byte witness 3512235329 UNMOVED (open floors agree with old planner).
- **Proof**: tetrischeck **120 laws (+8) / 14 mutants (+4)** green at tip —
  pocket fixture, tick-wise audit (224,531 plans, 0 broken promises, clog
  excuse brute-forced), deltas pinned. Browser legs: NEW `npm run tetrisreach`
  10/10 (live page, poll-then-grade, lip-red/fill-cyan identity) +
  tetrisbdrive 16/16 regression. Lint gates + build green. Merged
  **3b151ee**, #4271 shipped+closed.

## Merge state

Main tip **3b151ee**. Vercel checks SUCCESS on all three merges. Prod marker:
`viaDone` (minifier-safe prop key) in the main entry chunk — not live at
session end (CDN still serving pre-merge `index-xlvKj6u1.js`); poller wrote
/tmp/prod-marker.txt — next slot: confirm marker live (compare local dist
chunk `index-C9dIgOOS.js` or just grep viaDone), comment on #4271 if still
unconfirmed, then check whether #4265's prod note is needed too (its PR
already says merged; STATE-of-record says prod verify skipped).

## Next queued

- Ladder as of last check: no steer/next-claimable/game-queue. QA MASTER was
  live; #4267 (Tetris polish pass) + #4269 (Metroid) + #4258 are QA's.
- If Tetris idles again: honest gaps left are marquee art (QA #4267 owns),
  tetrisplay promotion (Jon's call), heart levels/SELECT-hides-NEXT (some in
  #4267), and the deeper-route residue in README Known gaps.
- GrindCity slices: none filed; #3941 umbrella building. A new slice issue is
  the normal pattern (file -> claim).

## Open questions

- (none new; #4218 lane:a AWAITING to 2026-12-02 — do not wait; #4264
  lane:qa AWAITING — not ours)

## Parallel lanes

- QA holds Metroid (#4269) and lemmings art (#4258). Do NOT touch
  scripts/attractcheck.mjs or MetroidLite from builder lanes.

## Harness notes for the next session

- tetrischeck: **120 laws / 14 mutants green at 3b151ee**. New alias
  `tetrisreach` (headless, DEV_PORT; seedPocketDemo DEV hook lays the pocket
  in the LIVE attract and replans — poll locks first, pixels second, ~400ms
  paint lag is real, per bdrive doctrine).
- planner.js exports `provePlan(s, plan)` + `viasFor(s, cand)` — reuse for
  future route work (GrindCity slice-31 doctrine applies: proof IS execution).
- choosePlan cost: proof loop caps 300 ticks/candidate, best-first early exit;
  ~140ms per 8-seed probe run. If perf ever matters, cap candidate count
  before proof — but keep best-first order (laws pin behavior, not cost).
- Slot-a dev port 5173 was SQUATTED this session by this slot's dead-session
  server (grind-city-hold worktree) — `scripts/devstop.sh 5173` then restart.
  Check `lsof cwd` before assuming a squatter is foreign.
- Prod marker polling: jalfern.com answers 308 on /retrogames/ — curl -L or
  you'll poll HTML forever.
- Board: https://jalfern.com/retrogames/forge
