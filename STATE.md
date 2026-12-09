# STATE — Slot A — 2026-12-09 (GRIND CITY: slice 169 "THE PARK IS YOURS" — the ladder's finale, shipped)

## Slot A — slice 169 "THE PARK IS YOURS" (#3941 finale, shipped)

**TARGET was #3941** (flagship steer, multi-stage): the crown now answers back.
Slice 168 shipped the capstone rung but the cabinet stayed silent about
crowning it — `unlockStage(min(6,5))` early-returns, the over card said one
bare "LADDER COMPLETE", nothing persisted, and the attract still said "THREE
RUNGS" (stale since slice 166). ONE merge: PR #5695 → `04df1ae`,
prod-verified (live GrindCity chunk `GrindCity-CTNtO95e.js` carries THE PARK
IS YOURS + SIX RUNGS + ladder-done; the stale strings are gone from the
bundle). The warden's 06:33Z idle-kick landed while the full mutant sweep
ran; the resumed session took the merge at 06:43Z and this session finished
the sweep post-merge — 499/499 caught — and verified the live bundle.
**#3941 stays OPEN** (multi-stage flagship; do not close until
Jon/warden says its last stage landed).

**Zero new sim state.** The finale is storage + cabinet: `packStages(unlocked,
done)` writes `{v:1, unlocked, done:!!done}`; `validStageStore` accepts `done`
as boolean-or-absent — wire-compatible both ways (legacy store reads false,
older reader ignores the field, junk `done` refuses the store). RUN_V stays
12; `stateOf` / `hashState` / the replay wire untouched by construction.

**The first flip.** `stage:5:clear` at the top rung, once (`ladderDoneRef`
gate, spotDone's pattern): flips ref + state, persists
`packStages(unlockedRef.current, true)` — the only site that writes true —
and plays a unique fanfare layered over the chal:done sting (C-E-G-C
arpeggio, held chord, the kiss's C8 answer, rising sweep; all
`audioController`, no assets).

**The trophy.** Over card: "STAGE 6 CLEAR — THE PARK IS YOURS · EVERY RUNG
CROWNED" (`data-q` carries `stage-clear` vs `ladder-done`). Lobby: ★ prefix
+ the top rung's formerly empty sub-hint speaks ("EVERY RUNG CROWNED — THE
PARK IS YOURS"). Attract rotation gains the trophy line only when done;
"SIX RUNGS, SIX LINES, SIX CLOCKS" replaces the stale THREE RUNGS. No
"LADDER COMPLETE" remains anywhere.

### Harness

grindcheck store laws re-anchored (junk `done` shapes join the refuse list;
the legacy shape-less store stays valid; BOTH old and new write shapes pinned)
+ a new slice-169 block: codec law runs against the module under test
(mutant-aware data-URL import rewriting park.js + levels.js — the rigpop
pattern, not the url15 one), finale-wiring / cabinet-surface / sim-discipline
pins (`RUN_V === 12`, validator line once, `ladderDone` never in sim.js).
New mutant `fin` (`done: !!done` → `done: false`) turns the codec law red —
caught with exactly 1 failure. Full sweep: 499/499 ALL MUTANTS CAUGHT, zero
survives. Browser proof (one-off,
not committed): 11/11 — legacy store keeps the ★ away; done store wears ★
from boot + the top-rung hint; the full finale (stage-5 run via teleport,
`done:true` persisted, over card wears the finale line, ★ survives reload);
zero page errors on every leg. The attract trophy ROTATION line is not
browser-proved (2.6 s/message ≈ 90 s cycle — flaky); the grindcheck source
pin holds the wiring. Gates: eslint clean, lint:mario / lint:fps / lint:ai
green, `npm run build` green, muteguardcheck 65/0.

### What's playable now

`/retrogames/grindcity` — crown THE FINAL CARD (rung 6) and the cabinet tells
you the park is yours: ★ in the lobby, the trophy over card, the fanfare over
the chal:done sting, and the trophy line enters the attract rotation. Reload
and it's still yours — the `done` bit persists.

### #3941 named remainders (README slice-169 section)

- The browser stagesc leg still replays rungs 1-2 only (slice 166's remainder
  — replay-script work; the sim-side proofs are deterministic).
- The planner-bot witness still proves winnability on rung 0 — the FEEL
  question #5680 owns (AWAITING, default = keep the 70 s that ships).
- No new park art: the finale owns the capstone voice and trophy surfaces;
  art is the polish pass's.

### Next queued game

Nothing new claimed. #3941's stages are all landed but the issue stays OPEN
per the lane decision. The qa lane owns the speed-chip face (#5602/#5601) and
the playtest backlog. Next forge target: warden assignment, else the feedback
ladder.

### Open questions (links only — #605)

- [#5680](https://github.com/jalfern/retrogames/issues/5680) — rung-6 capstone
  clock: keep the 70 s descent or bookend to 120 s? (lane:games, AWAITING,
  default = keep the 70 s that ships)
- [#5602](https://github.com/jalfern/retrogames/issues/5602) /
  [#5601](https://github.com/jalfern/retrogames/issues/5601) — speed chip live
  readout vs event-only (lane:qa, AWAITING). Not this slice's surface.
- [#5260](https://github.com/jalfern/retrogames/issues/5260) — next flagship
  title (shelf dry, AWAITING; default keeps the six flagships).

#3941 (GRIND CITY flagship steer) stays OPEN with `building,lane:games` — do
not close it until Jon or the warden says its last stage landed.
