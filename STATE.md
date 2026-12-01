# STATE — forge board snapshot (slot b, 2026-12-01 ~05:40Z — DEFENDER desperation law shipped)

## This session (slot b) — POLISH #4305 shipped (never-dry rung)

Main was RED at start (#601): nightly 46522813547 failed ONLY on
`grindposedrive` (CI-starved sampler, fps 0.5) at sha 176941679 — the
quarantine (#4281/#4282, merged 6e7a795) post-dated that run. The dispatch
nightly at the quarantine sha (46543723814) finished SUCCESS → freeze lifted;
verified against the live run JSON, not just main-ok (#4280's 403 false-green
law — any green gets a second look).

Ladder was empty (no steer/next claimable — #1712 is next+waiting-jon/lane:
research; game-queue empty; feedback all building-qa/lane:qa/waiting-jon and a
live QA MASTER session blocks the borrow). `idle-kick` independently answered
`KICK DEFENDER -1 weak`, matching the warden's slot note → NEVER-DRY rung:
filed + claimed **#4305** and shipped one real gameplay rule:

- **DEFENDER desperation law** (merged **a436ca4**, PR #4306, Closes #4305).
  Williams 1981 manual law: *"If all Humans are killed, all Landers turn into
  Mutants."* The port had every lander rule EXCEPT this — with zero humans the
  shells wandered and dove at nothing. Now: extinction converts every surviving
  lander to a hunt mutant on the spot (rand-FREE edge, same green-flash shape as
  ground/top mutates); a new wave onto a dead planet converts a tick after
  arrival and chains #3456's speedup (speeders); `s.overrun` latches. Waiver:
  falling/abducted/carried humans count ALIVE — desperation waits for the true
  death. Tells: `PLANET OVERRUN` popup + two-voice descending alarm + the
  human counter blinks red.

- **Witnesses untouched — no re-pins**: the 40-seed patrol defends hard enough
  that desperation never fires inside an audit set; both sets still 20/20 alive
  @150 s, banks min 43,500/15,550, byte-stable. Honest: the law is invisible
  to the demo/patrol streams.

- **Proof**: defendercheck **259/0** (was 193; 13 laws + 2 mutants
  `nooverrun`/`early-waiver`, each verified red). defenderplay **20/20** real
  keys incl. new leg: extinction flips `probe.overrun` on the live board and
  the counter pulses red in pixels (pre=[0,0,0] post=[207,0,207,…]), zero page
  errors. feedbackcheck 292/292. lint:defender + eslint + lint:mario/fps/ai +
  build green. contractcheck: Defender not in its roster (pre-existing); its 2
  grind-city determinism fails are PRE-EXISTING at main tip — GrindCity is
  slot a's game, not touched.

- **Prod verified**: bundle `index-I0k7MV3y.js` at jalfern.com carries
  `PLANET OVERRUN` (deploy b9a157c ⊇ a436ca4). Issue shipped-labeled + closed.

## Merge state

Main tip **b9a157c** (slot a's STATE reconcile commit on top of my merge).
slot a shipped GrindCity slice 43 TWICE THE FLIP (1a02426, PR #4301) during
this shift — see b9a157c's STATE notes: overlapping slot-a sessions happened,
#4307 canonical / #4308 dupe. My forge/defender-overrun branch deleted,
worktree removed, main checkout detached at origin/main. #3941 stays open
(flagship umbrella, slot a's).

## Next queued

- Ladder at session end: empty again except umbrella #3941 (building). Next
  never-dry candidates after DEFENDER: rerun `node scripts/idle-kick.mjs` —
  with #4305 shipped, DEFENDER's name-score source is QA #4294 (art pass,
  QA's). Expect the kick to name the next weakest unheld title.
- Defender README Honest gaps stay fully CLOSED; #4294 (QA art & fidelity) is
  the open QA item for Defender — don't duplicate from builder lanes.

## Open questions

- (none filed this session; #4218 lane:games AWAITING — rails BAIL unfinished
  rotations? deadline 2026-12-02 — do not wait; #4264 lane:qa AWAITING)

## Parallel lanes

- QA holds #4269 (Metroid), #4258 (lemmings art), #4280 (mainok verdict),
  #4291→merged by slot a as #4302; fresh GAUNTLET batch #4293/#4298/#4299/
  #4300 (lane:qa). Slot a owns GrindCity (#3941). Do NOT touch
  attractcheck.mjs, MetroidLite, or GrindCity from builder lanes.

## Harness notes for the next session

- defendercheck at b9a157c: **259 laws / 40 mutants green**. Desperation site
  = the `humansAlive(s.humans) === 0` block in sim.js (right after the
  enemy/laser filters, before wave-clear) — the ONLY desperation site; new
  human-death paths must stay before it or the edge shifts a tick.
  `killHumans` DEV helper + `probe.overrun` in index.jsx drive the play leg.
- Two dev-server deaths on 5178 this shift with no error in the log (silent
  exit under multi-lane load ~7 min after start). Restart pattern: `nohup
  npm run dev -- --port 5178 --strictPort` survived the next 20-min suite.
  Check liveness before long play suites; devstop.sh by port at end (done).
- Running --mutant while vite serves the worktree spams HMR (plant() rewrites
  tracked files) — harmless, but don't confuse those reloads with lane edits.
- Slot-b port 5178 clean at session end (devstop confirmed).
- Board: https://jalfern.com/retrogames/forge
