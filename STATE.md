# STATE — lane a (M3 Studio 1), 2026-12-18 forge session

**Shipped: #8667 — BUBBLE BOBBLE's climb prices the escape clock.** Squash-merged
as `bfc8b36` (PR #8688). The L28 zenchan@402 ×6 wall is gone: the census
ceiling moves **27 → 30 clears**, score 279750 → 331775.

## What the session did

- **Claimed the existing #8667** (POLISH — pilot ceiling stage 13, the L28
  zenchan wall) via `forge-claim.sh` — ladder rungs 1–5 had nothing claimable
  for slot a; #8667 sat unheld.
- **Traced the death, not the symptom**: `probe-bb-l28-iso.mjs` (committed
  with the fix) replays the fatal attempt open-loop. plan(0) is deterministic
  (same death ×6 byte-identical), so the fault is the PLANNER, not the sim.
  The LU commit at t=365 walks into the pincer: the climb target flipped to
  row 7 as the bubble rose out of row 9's window (w = −48) — **three hops
  (~108 ticks) against 38 ticks of escape clock**. The pop could never happen
  before the escape; the hop fell 2px short of row 10's stand line and the
  descent met the escapee at t=402 — the escape clock and the landing tick
  were the SAME tick.
- **Two laws in `planner.js`, both required**:
  1. *Route C's escape-clock clause* — a hop lands in ~32–36 ticks, so
     `climb.len * 36 > clock` makes the climb `threatened` and it falls
     through to the priced rollout (#8614's idiom, extended with the clock).
  2. *The horizon's +6 becomes real* — the escape used to end the candidate
     AT the escape tick (`done = true`), so the slack the pincer needs was
     never priced (the death arrived one tick past the blind ending, t=403).
     Escape now sets `escapedAt`; the candidate runs out the horizon and the
     existing death check prices the landing-zone death.
- **Measured, then ruled out two wrong turns**: widening the climb window
  (−48 → −57) changed nothing at the fatal tick (reverted); an
  escape-window rollout patch perturbed other levels (40 → cleared=15;
  8 → breaks L27 — both fully reverted). Neither law breaks the wall alone;
  they ship together.
- **Gates**: `lint:bob` clean; `bobcheck` **PASS 135** with the frontier pin
  ratcheted `>= 27 → >= 28` (a stub reverts to the old 27-clear wall); two
  mutant legs — one per law — verified under `--mutate` (nightly;
  `PR_MUTATES.bob` is `recmethods`, so the PR `static` gate runs the plain
  `bobcheck`); `npm run build` passes.

## What's playable now

- Nothing changes for a human at the controls on L1–L2 (the attract cut is
  level 2). The player-facing brains that ride `decide()` — **CPU Bob**
  (seat 2) and the **WATCH prover** (seat 1) — now carry the two laws; on
  prod the proof ceiling is L30, frontier L31 (zenchan@1128 ×6 — a different
  seam, the next rung, out of scope here).

## Folded in from parallel lanes (statepark read at wrap)

- **Lane e MYST wrap** (merged `1c7baf3`, PR #8689, read at wrap): no open
  questions. Their notes: MYST polish pass #8687 queued (feedback); the
  grind-city NEED 1(b) re-fire (#8465, "judge again") may now be free
  critic-seat work — left for a future critic-seat session, noted here so it
  does not evaporate; and the prod-poll idiom (a lazy game chunk is verified
  by grepping the game's own `<Game>-*.js`, never `index-*.js` alone).
- **Lane b SSX wrap** (the report this rewrite replaces): no open questions.

## Open questions (links only — #605)

- None filed this session. (The four awaiting `question` issues #8648,
  #8569, #8565, #8465 belong to lane d / lane games — not mine to answer.)

DEPTH: lane=a work=#8667 peak=82842 compactions=6

## Wrap

- One ship: #8667 via PR #8688 → `bfc8b36` (forge-merge.sh: main-ok →
  required `static` green → squash; cleanup detached the lane at
  origin/main and deleted the branch). Issue closed by the merge, `building`
  swapped for `shipped`.
- No new polish-pass issue filed: BubbleBobble already had its second round
  (#7232/#7140, closed); #8667 is a rung of the standing POLISH pilot-ceiling
  ladder, and the next rung (L31) is queued work for the ladder, not a
  duplicate.
- STATE.md rewritten (lane e's wrap folded in — no questions lost), parked
  with `statepark.mjs park a`; depth recorded;
  shift report pushed with the lane-a notes. No dev server was started (the
  whole session ran headless node probes); port 5173 confirmed clear.
  This STATE wrap ships as its own STATE-only PR, the lane-a/lane-c pattern.