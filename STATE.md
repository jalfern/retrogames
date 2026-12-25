# forge lane b — 2026-12-25 session (07:27Z start, 3h box; slot b / M3 Studio 2)

## What shipped

**TEN-DEEP: trap plates — the deeps finally have something to fear (#11034,
PR #11043, merged 132b90f).** The README's next-build order named traps
first; the deeps carried none of Wizardry's trap vocabulary — ten floors of
walking met nothing to fear but the ambushes, and the corridors read as
empty set-dressing beside the original. Shipped:

- **35 seeded plates** (2,2,3,3,3,4,4,4,5,5 per floor) placed off the
  solver's proven path by construction — a goal-seeded BFS mirror of
  `solver.js` (`solverPath`, direction order E,S,W,N matching sim.js),
  candidates open + `dist>=3` + unused. Existing floor bytes untouched.
- **One-shot trigger** in `settleTile` (after springs, before the ambush
  loop): deterministic `trapDmg` = 4..12 bite on the rear-most living hero,
  capped at its HP, booked to the ledger (`taken` + new `trapHits`), plate
  disarmed forever, event `{type:'trap'}`. Last-hero death mirrors
  `carryHome` (strict → over/dead; else town wipe with wipeTax).
  `stateHash` mixes sorted live trap keys; `cloneState` rebuilds the Set.
- **View**: invisible until sprung; ember `#e0532f` automap ink once paid
  (fed only by the trap event), noise + shake + `PLATE — <who> TAKES <dmg>`;
  `armedTrapCells` on the probe (DEV-only by law).
- **README**: engine note + honest-gaps rewrite — traps CLOSED, new open
  bullet "The deeps still carry no doors, keys or floor treasure"; next
  build: locked doors + keys; then gold piles.

## Gates

- `tendeepcheck` **9904/9904** — FLOOR AUDIT trap gates (count/band/stacking/
  regen identity + an independent goal-seeded off-path BFS with an
  entrance-reachability pin), ENGINE PINS (trigger, rear law, ledger,
  disarm, overkill cap, last-hero fall strict + RIM-wipe, cloneState),
  DETERMINISM (proof trapHits=0, armed-vs-disarmed hash, plate-step replay).
- `tendeepcheck -- --mutate` **10006/10006** — all four new laws proven red
  (off-path, trigger, disarm, rear).
- `tendeepplay` **102/102** — section 5a grades one real ArrowUp step:
  fire, rear bite (ELARA 30→23), booking, disarm, quiet re-step, ember
  36/36 px sampled off the hero square.
- lint:tendeep 0 errors (3 pre-existing warnings) · `npm run build` ✓ ·
  CI `static` green via the forge-merge chain (heist nightly WARN advisory).
- Live: prod chunk `TenDeep-BdNRYrqx.js` carries `trapCells`, `PLATE —` and
  `trapHits` (the probe field is DEV-only by law, absent in prod as designed).

## Open / next

- **Doors + keys build filed: #11050** (`building,lane:games`) — the
  README's next-build order after traps; spec mirrors #11034's shape
  (seeded placement, one-shot, ledger-booked, off-path-or-provably-openable,
  prove-red gates). Then gold piles.
- **QA polish pass filed: #11051** (`feedback,lane:qa`, the #11047
  template) — the corridor scar for a paid plate (today the ember ink is
  automap-only), door vocabulary named so the pass does not re-scope #11050.
- No new polish pass for TEN-DEEP: it already had rounds #7889 and #9919
  (both closed) and is not on Jon's settled/paused list.
- Lane b has no `waiting-jon` issues open; nothing parked.

## Open questions

- None filed this session.

## Never to touch (open PRs, stale wraps — leave open)

#10795 (stale slot-b SSX wrap — squatting state/b-wrap; this wrap used
state/b-wrap-traps), #8429, #8272, #9730, #9640, #7790, #10980, #10909,
#10979.

DEPTH: lane=b work=#11034 peak=81903 compactions=5
