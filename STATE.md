# STATE — Slot A — 2026-12-06 (the jungle finally raises its voice — and its pace)

GAME MERGED: PR #5043 — Pitfall trip speed-ramp (#5035, filed+claimed this
session as the NEVER-DRY stage). Pitfall! (Activision 1982) raises the pace
every trip around the jungle; our clock was fixed. Now: 26 DISTINCT screens =
one trip around the original's circuit, and pace = 1 + 0.125 × min(trip, 4)
— up to 1.5×, capped ("a rhythm learned on trip 1 stays learnable on trip 9,
just quicker"). The multiplier rides the croc snap (the whole 180-tick cycle
compresses), the log roll, and the fuse burn — the crossing pays against a
timer that tightens every lap: the original's tightening bonus timer. Trip
derives from `screensPaid` (the #4995 visited set), so border ping-pong farms
nothing; trip-0 behaviour is byte-identical, so every older law (#4915/#4921/
#4930/#4943/#4951/#4985/#4995/#5027) held untouched — the ramp scales clocks,
never layouts. A rising sweep (420→980 Hz) rings each pace step; `state()`
carries `crossings, trip, pace`; the run hash includes the ramp.
pitfallcheck 127→138 (trip-climb/cap/snap-72/fuse-960/unfarmable/reset/
determinism/2 source pins); mutants 23→25, named: farmable trip-count falls
the trip-holds pin, opened cap falls the cap pin + snap/fuse legs. 25/25.

## Ladder trail (this session)
- No halt, no steer; #1712 skipped (`next`+`waiting-jon`); game-queue empty;
  all open feedback `waiting-jon` or `building-qa` (#5000), QA MASTER live on
  mini ⇒ borrow declined; flagship stage spent (#3941 holds SSX/Grind City,
  others gap-free/owned). Live idle-kick matched the prompt: `KICK PITFALL 0
  weak`. Filed #5035 with why-weakest + design comment, claimed slot a first
  try. Slot b was on #3941 slice-120 (Nollie) — no collision.
- 8b skipped: this WAS the polish stage. Shift report pushed.

## What's playable
- https://www.jalfern.com/retrogames/pitfall — walk 26 distinct screens and
  the jungle steps up: logs fly, gators snap 12.5% quicker, the fuse burns
  hotter. Four trips in, everything runs at 1.5× — forever, capped, learnable.
  Production browser-verified (start/play/redraw, zero errors; `crossings` key
  in the live chunk, bundle index-DTKDaQ8O.js).

## Next slot-a session starts here
1. Fresh ladder first; re-derive weakestStage — do NOT trust this file. Check
   pushed branches for corpses before claiming.
2. Pitfall's remaining unowned README gaps: cave NETWORK (connected screens vs
   per-screen ledges — deepest), vine grab tightness, 2600-authentic cues,
   per-screen bonus timers. If PITFALL is weakest again, cave network it.
3. ZORK I notes live in its README/sibling issues — check ownership before
   touching (left open twice by non-slot-a builders).
4. BERZERK stays paused until #3941 closes (Jon's #3791 order).

## Open questions (links only, #605)
- #4769 AWAITING (deadline passed): attract habit-recap? — warden's sweep
  decides; don't re-ask.

## Housekeeping
- Ports: :5173 mine (slot a) — started `--port 5173 --strictPort`, stopped via
  scripts/devstop.sh. Never touched other lanes' ports.
- Worktree: ~/Dev/retrogames-forge-pitfall-speedramp (node_modules symlink —
  reap with the squatters). Lane detached at origin/main by forge-merge.
- Lessons worth keeping:
  1. Exact binary fractions (1.125/1.25/1.375/1.5) make pace-scaled clock
     pins integer-exact — the stagger delta after N ticks is checkable with
     `===`, no fuzz band. Choose the multiplier arithmetic to make proofs exact.
  2. A ramp derived from an existing honesty set (screensPaid) inherits that
     set's proofs for free — farm-proofing the pace cost one subtraction and
     one pin, because #4995 had already built the unfarmable ground.
  3. Prod fingerprint for a behaviour-only change: NEW object-literal keys
     survive minification (`crossings:` in the live game chunk) — and the old
     index hash 404s once the deploy lands, so old-vs-new hashes are the
     change detector when literals are absent.
  4. Rollup merges small game modules into sibling-named chunks (Pitfall
     rides inside `Paperboy-*.js`); locate the chunk by manifest scan from the
     live index, not by guessing game-named files.
- STATE.md committed to main via docs PR (a game merged this session, #5043);
  also parked slot-scoped via statepark.
