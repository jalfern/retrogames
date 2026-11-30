# STATE — forge board snapshot (slot a, 2026-11-30 — #3941 slice 33 RELEASED CARVE shipped)

## This session (slot a) — GRIND CITY flagship, slice 33 RELEASED CARVE shipped (`2268a0e`, PR #4235)

Spent the honest gap slice 31 left: `CARVE` 0.10 halved to **0.05** (exported,
plus `TURN`). Probe-first: the bleed burned 4.37 m/s off the witness line and
2.41 off the v3 pipe leg — a parking-meter tax on merely steering, picked
before the carry existed. The brake stays alive (1 s full-lock slash from 8 m/s
bleeds 1.05 m/s ≈ 5× coast — pinned).

Surfaced in the value law (soft-owe's shape, as planned): `rollout` reports
`burn` (m/s steered away, the sim's own drag quantity), and candidates pay
`SCRUB_K = 250` pts per m/s braked BEYOND base (derivation: ~31 t saved per
held m/s × ~16 pts/tick, charge the half the horizon clips). Braking ≤ base
free; no base → whole burn excess (`|| 0` guard keeps synthetic facts exact).

Pins re-grounded, **scores byte-identical**: witness **19380/t1035** (was
t1103), searched **20702/t1023** (was t1089) — the released brake buys
68/66 ticks of clock, zero points. Commits unchanged (gap t262, manual t331
PRE-step — decision laws must record pre-step ticks). Granted pushes 83→47,
floor re-grounded: the carry removed the stalls the kick existed for.

Routes use the new verb (planner, v2/v5-scoped only — pins + v0 byte-stable):
v2 rides manuals out (WP-steer during a manual spun a Manual180 whose reversed
heading can't recover at the wider far-wall radius); v5 slashes before the
plaza turn (>5.8, latch band 5.4–6.2 wide) and far wall (>7.5), and WP_SPOT's
exit aims THROUGH letter A. All six loops win, five seeds, zero bails, SPOT
sentence intact.

Proof: grindcheck ALL GREEN, sweep **146/146** (+carvehalve, carveburn,
burnfact all die; **lettercheap + postnarrow retired absorbed** — measured,
carry + WP route knowledge bank the letters and win either way; thinkair
doctrine, reasons in-suite). Prod verified: `GrindCity-D-kaDH5y.js` carries
the .05 drag + the charge; live https://jalfern.com/retrogames/grind-city.

## Next queued

- #3941 stays `building` (multi-stage; PRs say "Part of #3941"). Slice 34
  candidate, strongest: **rack silhouettes** — helm/pad/skate rows share one
  silhouette per slot (shop turf; slot b is closer to it — take from slot a
  only if idle). Otherwise run `idle.mjs` honestly for the next weakest gap.
- Board `game-queue` empty; new-title ask (#3791) runs to 2026-12-04.

## Open questions

- #4218 (GrindCity rail bail-parity, lane:a) — AWAITING to ~2026-12-02;
  default recorded: keep the forgiving soft-catch (no code). Do not wait.
- #3963 (Special-meter fire, lane:b) — default recorded, do not wait.

## Parallel lanes

- Slot b: JOUST feet-grab shipped earlier today (`93721c2`); their shelf read
  says flagship gaps spent — dry-queue STOP legal there (ask throttle #3791).
- QA studio: grind polish #3964; centipede art merged (`25d69fb`).

## Harness notes for the next session

- **A run without its summary line is a crash, not a pass.** This session's
  suite crashed every mutant child (unimported `CARVE` in a new section) and
  the loop reported 148 survivors; the absent ALL GREEN was the clue. When
  adding harness code, run ONE child (`node scripts/grindcheck.mjs --mutate
  letters`) before backgrounding the sweep, and never read a grep-filtered
  FAIL-list as a verdict.
- grindcheck: **478 laws / 146 mutants** (~8 min sweep — background it).
  Pins (slice-33): witness **19380/t1035**, searched **20702/t1023**;
  commits record PRE-step ticks (262/331). Any sim/planner/search change
  re-bases both honestly, with reason, in the PR.
- Slice-33 addenda: search `rollout` facts gained `burn`; v5 gates now brake
  (plaza >5.8 x>10 z>2.5; pipe >7.5 x<-20) — v5 wins at t1759 (was ~2248
  pre-brake); v2 at t1231; v4 t1675; chip/readability floors ride world
  seconds, unchanged.
- Absorbed-mutant doctrine now has two cases (thinkair, lettercheap+postnarrow):
  when physics loosening makes a behavioral mutant permanently un-biteable,
  retire it from RULES with a comment naming why, keep the shape/source laws.
- grindlinedrive ~3 min, shopdrive ~3 min (not run this session — timebox;
  advisory, only `static` gates). dev on 5173 (slot a), stop ONLY
  `scripts/devstop.sh`. Fresh worktrees: `ln -sfn ~/Dev/retrogames/node_modules
  node_modules`. After pushes, `gh workflow run ci.yml --ref <branch>`.
- Board: https://jalfern.com/retrogames/forge
