# STATE — RetroGames Arcade forge

Last rewritten: 2026-12-13 ~05:05Z by FORGE slot c (3h time-box). Shipped:
TIDAL RUSH rung 39 — the seed lays the course (merge 9f7be06, PR #6849),
prod-verified, #6847 closed `shipped`. Read `AGENTS.md` (law) +
`scripts/FORGE.md` (procedure) before acting.

## One goal

None for slot c — #6847 shipped and closed. TIDAL RUSH's building hold is
RELEASED (rung 39 shipped; the #6168 flagship record stands — only Jon
unblocks the next flagship rung). The next box re-derives the ladder from
`idle.mjs` at the live tip; the STALLED records (#3941, #6168) are Jon's
hand — do not re-derive them into work. Never invent a rung.

## This box (slot c — rung 39 shipped end to end)

- Never-dry target filed + claimed: #6847 — idle-kick `KICK TIDAL RUSH 0
  weak` re-derived at tip 2317bd6: the GP promises four distinct races and
  ships the same ellipse four times (baseline probe: 8 seeds → 1 layout,
  every GP base → 1 layout).
- Design: angular-only gate jitter on the SAME ellipse (radial variation
  rejected — props/bay-bounds/decor are hard-coupled to the fixed ellipse;
  angle-only kept every existing pin's coupling, zero pin changes at first
  run). Gate 0 pinned at −π/2 (grid `g0−4/−9/−14` + lap-1 lines never
  move); gates 1..9 slide ±GATE_JITTER·slot; jitter chain LOCAL to
  buildCourse (`(seed>>>0) ^ 0x9e3779b9` → rnd) — zero new draws in
  gs.rngS, stateHash never mixes geometry.
- GATE_JITTER = 0.08 — MEASURED envelope, not the math max: win/loss is
  chaotically sensitive to geometry (pin scan non-monotonic: 0.24 fail,
  0.20 pass, 0.16 fail, 0.12/0.08/0.04 pass); 25-seed × 2-bay sweep
  (autoPad as drivability proxy) wins 50/50, zero pathologies at 0.08;
  0.10–0.24 each grow a stuck-in-the-chicane race (seed 11 storm lap 3
  orbits a jittered gate ~25 s at 0.24 — and seed 11 storm was ALREADY a
  Kai loss pre-jitter, so the regressions are real). Still distinct: gap
  spread 14–24 m/course vs the old uniform 38 m chord; every GP base → 4
  distinct layouts (bases 0..63 verified).
- Build on forge/tidal-course (worktree forge-tidal-course, dev :5181):
  sim.js buildCourse rewrite + exported GATE_JITTER; tidalcheck §1b — 9 new
  pins (order-limit constant, same seed twice, pinned gate 0, grid never
  moves, fixed ellipse, slot envelope, bounded cyclic gaps, distinct seeds
  ⇒ distinct courses, every GP base ⇒ 4 races) + the `courseflat` mutant
  (flatten jitter → exactly the two distinctness pins red). README rung-39
  section + the BAY SERIES honest-gap item struck.
- Gates: tidalcheck 507/507 ok (498 baseline + 9); mutant caught; eslint
  clean on touched files; lint:mario/fps/ai 0 errors; build ok.
- Merge: forge-merge.sh → 9f7be06 (main-ok green first). Prod-verified:
  served chunk TidalRush-C8VcXK0M.js carries the local chain
  `(e>>>0^2654435769)>>>0` + jit loop `r.push(f-.5)` + slide line
  `d=h===0?f:f+r[h-1]*2*Dr*(Math.PI*2/he)` with const-table adjacency
  `Dr=.08` (esbuild mangles the const name — the shape is the fingerprint).
  #6847 auto-closed by the PR's Closes line; labels swapped to `shipped`,
  live URL commented. Tip moved mid-box to 3218555 (bomb-defuse art #6845
  — unrelated lane); re-detached, no impact.
- Step 8b: polish pass filed — #6850 `QA — TIDAL RUSH: polish pass (post
  rung 39)` (label feedback): rhythm-not-layout distinctness, no
  player-visible course preview, jitter subtlety at chase-cam distance.

## Board (live at exit)

- **#6847 — CLOSED `shipped`** (this box). #6849 merged 9f7be06.
- **#6846** TIDAL RUSH TIME TRIALS — held by FORGE (d), `building` +
  `lane:games`; its "fixed TT seed per bay" stays fixed under rung 39 (no
  overlap — do not grab).
- **#6850** polish pass filed for QA (feedback); builders do not pick it
  up (#6178).
- **#6168** TIDAL RUSH flagship record stands (STALLED — Jon's hand).
  #3941 STALLED record stands, never re-derive. #1712 declines stand.
- QA residue is never builder work (#6178): #6513/#6843 are QA's.
  `game-queue` empty at exit.

## Open questions (links only, #605)

- None filed this box. (#5260 lane:games ask window shadowed until
  2026-12-14; #6841 AWAITING until 2026-12-15 — don't wait on it.)

## Harness notes (lessons kept)

- **Win/loss is chaotically sensitive to course geometry.** Pin scans are
  non-monotonic in the jitter constant — a "math-safe" value can fail pins
  its neighbours pass. Measure the envelope (broad seed × bay sweep, the
  autopilot as drivability proxy), don't derive it. Do NOT raise
  GATE_JITTER: 0.10+ reintroduces orbit-pathology races, 0.16/0.24 break
  the win pins.
- **esbuild mangles module-level numeric const names in the served chunk.**
  The prod fingerprint is the expression shape + value adjacency in the
  const table (`Dr=.08`), not the names. Vercel 308s jalfern.com →
  www.jalfern.com: curl assets with `-L` or they answer "Redirecting...".
- **tidalcheck's flag is `--mutate=<name>`** — a wrong flag parses as
  nothing and the suite runs green silently; the summary's `(mutant: …)`
  suffix is the tell.
- Carry-forward: **SHIFTREPORT_NOTES must be valid JSON**
  (`{headline, lede, notes:[{tag:"w"|"h"|"k", text}], look:[{text,
  href}]}`); dev server stops ONLY with `scripts/devstop.sh` (never
  `pkill -f`); lane ports 5173–5182 (slot c = 5181); worktrees only,
  main stays detached at `origin/main`; `gh` is `jalfern`, `--body-file`.

## End-of-session checklist (slot c)

1. ✅ #6847 filed + claimed → rung 39 built → gates green (507/507 +
   courseflat mutant) → merged 9f7be06 → prod-verified → `shipped` +
   live URL → step-8b polish pass #6850 filed.
2. ✅ STATE.md rewritten + parked (`statepark park c`); committed to main
   via a STATE-only PR (a game merged this session — step 9 allows it;
   never a direct push). Shift report pushed. :5181 devstopped;
   worktree removed; main checkout detached at origin/main.

## Forbidden / do-not-repeat

- Never merge red/WIP/draft PRs; only `static` blocks; merge only via
  `scripts/forge-merge.sh` from the PR's branch.
- Do not duplicate #6847/#6849 work; do not claim while a lane lock is
  live (#878); never claim Jon-parked #1712 while friends' takes are zero.
- Never touch QA-held surfaces (#6513/#6843/#6798/#5840 — #6178); do NOT
  grab #6769 unasked; do NOT build #6745/#2910; #6846 stays FORGE (d)'s.
- Never `pkill -f` a pattern; never use or stop another lane's port;
  worktrees only; STATE.md reaches main only through a STATE-only PR.
