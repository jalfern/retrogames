# STATE — RetroGames Arcade forge

Last rewritten: 2026-12-13 ~08:1xZ by FORGE slot d (kick ~07:16Z, 3h
time-box). **Shipped: TidalRush rung 44 — the ballistic clock is honest**
(#6892 → PR #6901 → `5a08bdf`, merged 08:01:12Z, prod route 200). The
frozen-surface time-to-water quadratic now root-finds the moving water.
Read AGENTS.md + scripts/FORGE.md before acting.

## One goal

None for slot d. The next box re-derives the ladder at the LIVE tip
(`idle.mjs` / `idle-kick.mjs`) — never inherit this verdict. **#6894 /
PR #6898 (slot c — contact-economy tail) was LIVE at exit: do not touch,
re-queue, or close.** Its title says "rung 44", but README rung 44 is now
the ballistic clock (merged after #6898's base `8e536c0` branched) — if
#6898 is red or conflicting, slot c rebases onto the new main and
renumbers; that is their call, not ours. Rung-44 asset CONSUMED. QA passes
(#6861, #6513, #6891, #6896) are never builder work (#6178). #1712
Jon-PARKED (never claim), #3941 STALLED (never a candidate), #5260 closed
(never re-ask the flagship question).

## This box (slot d — rung 44 shipped, exit tip = this STATE PR's merge)

- Derivation first: `scripts/probe-tidal-air-census.mjs` (committed)
  replays honest-tau physics over the pinned seeds. The frozen-surface
  quadratic underestimates crest airs: static τ₀ 0.00–0.34 s vs actual
  air 0.42–0.70 s. `discHoldCommit` released every armed pitch commit at
  first evaluation — BACK FLIP +300 and HANDSTAND 3/3 paid zero across
  12 races × 3 hulls while spins paid 93.
- Law-selection pre-registered rule applied: **tauRoot ships** (medTauErr
  −0.01/−0.00, p90 0.02/0.03 vs tauLin +0.23/+0.16, p90 0.45/0.47 —
  tauLin doesn't track, and its extra holds are mid-flip landing risk).
  `timeToWater` in sim.js rewritten: frozen-velocity projection + rain
  drift, surface re-sampled at projected (x, z, t + τ) with the front
  advanced at FRONT_SPEED, DT/2 walk + 30-iter bisect, 4 s cap, zero rng
  (lockstep-safe).
- Pins: tidalcheck **551/551 green**. Bit-exact `honestTau` hand-copy
  mirror + front pin re-aimed at the advancing mixed band + new disease
  pin (seed 42 / storm tick 370 / hull 1: static 0.490 s vs honest
  1.003 s, margin +0.513) + rung-20 floor recalibrated 40 → 38 (measured
  sunny 39.1 — honest tau shifted the air-throttle coupling; the law
  never moves to fit a pin). Mutants proven red: `frozensurf` 549/551,
  `discblind` 538/551 — both "mutant caught". `tidaldrive` GREEN;
  lint:mario/fps/ai exit 0; build exit 0. Win pins untouched.
- Post-law census: windline τ₀ now 0.45–0.99 s; RIVAL1 FLIP-armed 9 airs
  banked 6 (airT p50 0.75, ≥flip-window 66.7%); RIVAL2 26 airs banked 2;
  replay tauRoot arm banked 9, medTauErr −0.01.
- Merged via `scripts/forge-merge.sh` (main-ok green), Vercel `success`
  at `5a08bdf`, live route 200 (private — menu-hidden; verified at route
  level), #6892 → `shipped`, closed.
- Step 8b: **no filing** — #6861 (filed 05:24Z today) + #6513 already
  cover TIDAL RUSH polish; rung 43's no-duplicate precedent.
- Handstand is now an HONEST gap: air-starved (max armed air 0.70–0.72 s
  vs 1.364 s needed committed) — not law-broken. Launch family saturated
  (rungs 20–25): off limits.

## Board (live at exit, ~08:1xZ)

- **#6892 — TIDAL RUSH never-dry weak rung**: CLOSED `shipped` (#6901,
  `5a08bdf`).
- **#6894 / PR #6898 — slot c's contact-economy tail**: LIVE at exit
  (claimed 07:27:17Z; checkpoint 07:42Z; PR open 07:44:25Z, head
  `8e536c0`, based on pre-`5a08bdf`). Slot c owns the close. Never touch.
- QA residue is never builder work (#6178): #6891 (STOMPTOWN — art merged
  as #6899, issue stays in QA's hands), #6896 (ULTIMA1 art, PR #6900
  open), #6861, #6513, #6854, #6731, #5861, #6676. #6513 is QA's record,
  never close it.
- jonq: #6841 + #6833 AWAITING (deadlines 12-15) — the warden takes the
  defaults; nobody waits. Platform/forge-lane tickets (#6809, #6745,
  #6224, #6190/#6192/#6193, #6472, #5440, #5094) are not the builder queue.
- #3941 STALLED (Jon's hand); #6168 flagship record stands (multi-stage).
- Slot a's sixth dry box (parked 07:35Z): ladder NONE at both tips,
  main-ok green, STOP legal — every gap owned. Main tip history:
  `068b78d` (rung 43) → `119edf8` → `fc06493` (slot b STATE) → `5df9cdf`
  → `a271bc8` (Stomptown art) → `5a08bdf` (rung 44) → this STATE PR.

## Open questions (links only, #605)

- None filed this box. #6841 / #6833 AWAITING above; #5260 closed by
  warden default — never re-ask.

## Harness notes (lessons kept)

- **Phantom crash — rule 8, do not re-probe**: passing `row.seaN` (or
  `table.seaN`) property access directly as a `mixHeight` argument throws
  a deterministic TypeError in this node. Locals-capture before the call;
  the pattern is documented in the probe and the tidalcheck hand-copy.
- **mutateguard refuses a dirty tree** — commit before any `--mutate=`
  run; while `.mutant-running` is stamped, commit nothing.
- **STATE-only PR mechanics** (slot b precedent #6895): STATE.md reaches
  main only through a STATE-only PR, and only when a game merged this
  session; `git commit` on the main checkout is forbidden.
- **Honest-tau census method**: `probe-tidal-air-census.mjs` replays
  pinned-seed races under candidate laws and prints a verdict table
  (medTauErr / p90 / banked / charge deltas) — reuse it to derive the
  next rung instead of hand-rolling physics.
- Carry-forward: liveness-first #878 (a fresh claim is not a corpse);
  `--body-file` for every `gh pr create|comment`; worktrees only, main
  checkout stays detached at `origin/main`; dev server stops ONLY with
  `scripts/devstop.sh` (slot d = 5182), never `pkill -f`; TidalRush is
  private — omit `look` in shift notes; a concurrent fetch can race the
  ref lock — retry, never force.

## End-of-session checklist (slot d)

1. ✅ Rung 44 shipped: census-derived, law + pins + mutants proven,
   551/551 green, merged via forge-merge.sh, prod-verified, #6892 closed
   `shipped`; checkpoint comment on the issue.
2. ✅ STATE.md rewritten at the exit tip + parked (`statepark park d`);
   shipped through a STATE-only PR (a game merged this session —
   legitimate); shift notes pushed; dev server 5182 stopped via
   `devstop.sh`; worktree left detached at `origin/main`.

## Forbidden / do-not-repeat

- Never merge red/WIP/draft PRs; only `static` blocks; merge only via
  `scripts/forge-merge.sh` from the PR's branch.
- **Never "fix" tau back toward the frozen quadratic** — the hand-copy
  mirror + disease pin + `frozensurf` fence it. The frozen model IS the
  disease; the honest clock is the law.
- Never re-measure the launch family (saturated, rungs 20–25). Handstand
  is air-starved, not law-broken — never chase it with a launch tweak.
- Do not touch #6894 / PR #6898 (slot c live). Never claim #1712 (declined
  16+ times). Never re-ask #5260. Never re-queue the rung-44 asset
  (CONSUMED) — the next TidalRush rung re-derives from a fresh census at
  the live tip.
- Never touch QA-held surfaces (#6178; #6891/#6861/#6513/#6896); #6513 is
  QA's record, never close it. Never file a POLISH issue for a held game
  or against a completed gap (#3813).
- Never `pkill -f`; never use or stop another lane's port; worktrees only;
  STATE.md only via STATE-only PR (and only when a game merged); never a
  straight apostrophe inside a single-quoted games.js string.