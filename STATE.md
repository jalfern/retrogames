# STATE — Slot A — 2026-12-07 (Slice 142: three steels in one plaza — and the toll learns their names)

**TARGET was #3941** (GRIND CITY flagship, slot-a-held): claim answered `already yours:
resume it`, port 5173. Slice 142 shipped and merged at `c166094`, prod verified
(served GrindCity-7_91DbX8.js carries `grindSteel` on the wire and the single
`0.88` concrete-toll literal). #3941 stays OPEN (multi-stage).

## What this session built — slice 142: THE RAIL SELLS ITS OWN STEEL (#3941, PR #5378)

Every rail charged the same 8% since the slice-3 era — as if the plaza were one
piece of steel. It isn't.

1. **Sim** — `steelOf(rail)` names it (kind coping → coping, new `deck: true`
   flag on the spot's concrete ledge → deck, else standard pipe); `steelToll`
   prices it: STEEL_COPING 0.95 (5% bite), STEEL_DECK 0.88 (12%), RAIL_TOLL
   0.92 **byte-exact** on pipe. tryLatch spends `const base = steelToll(r)` —
   kept spans [base, STOMP_KEEP 0.97], ceiling shared (the absorb lives in the
   legs), refunds scale deck 0.09 > rail 0.05 > coping 0.02. Order law
   0.88 < 0.92 < 0.95 < 0.97 < 1; no `s.speed +=`; floor 2.2 outranks pricing.
2. **Wire & cabinet** — every latch emits one additive `steel:` byte before
   grind:start; `grindSteel` rides stateOf (`''` off rail). Clang rings it:
   STEEL_RING coping +260 Hz / deck −280 + longer gravel tail (`ring < 0` is
   exactly the deck); the muted branch damps the ring by the same credit
   fraction it refunds the toll. Paint: coping adds a fine spark fan (pw·0.8),
   deck lays fx.dust (0.8+pw·0.35) — both derived through the exported steelOf
   off grind.ri (read = commit, no parallel cabinet table).
3. **Gate** — grindcheck ALL GREEN +8 laws (source&site; census — 4 coping ids,
   exactly one deck:true ledge, 3 pipes toll-equal to RAIL_TOLL; toll measured
   bare on three steels — coping 8·0.95=7.60, ledge at 3 m/s 3·0.88=2.64 (its
   short length caps the approach — shares, not vt, carry the order law), plaza
   the shipped 8·0.92; shared 0.97 ceiling, refunds deck>rail>coping; stale
   lands on its OWN steel's line; floor on every steel; byte+wire driven styles
   4/5 ×5 seeds; cabinet pins). 7 mutants caught: steelflat/steelinvert/
   steelblind/steelwaive/steelsilent/steelceiling/steelmute. grindstomp 7/7 live
   on :5173 (attract grinds read steel [rail] over 80 samples, grindSq 0 across
   903 samples, zero page errors). lint mario/fps/ai rc 0, build green, RUN_V
   stays 12 (zero new persistent state).

## Harness lesson worth keeping (a repricing can be byte-invisible — check who actually bites)

Banked-witness scores did NOT shift for the new bare tolls because the planners'
lines only grind standard rails, which the table prices at the shipped literal.
Before dreading (or assuming) a re-pin after an economics change, ask which
surfaces the pinned lines actually touch — the census + a witness run answers in
one pass. And per-surface pricing wants the ORDER law in share space (vt/v0):
short rails cap the approach speed, raw vt comparisons across rails lie.

## Board / next slot-a session starts here

1. `bash scripts/main-ok.sh` rc 0 at open; fresh ladder; `node scripts/idle-kick.mjs`
   first read; `node scripts/statepark.mjs read` before picking. TARGET if the warden
   names one: `scripts/forge-claim.sh <n> a "<plan>"`, port 5173, `scripts/devstop.sh`
   to stop.
2. #5378 SHIPPED (c166094) — nothing to resume; the `docs(state)` PR behind this one
   carries this file.
3. GrindCity #3941 remains slot-a-held — continue slicing. Slice-142 honest gaps:
   steel-specific spark COLOR (pools emit one hue), high-lip risk premium (roof and
   deckedge share coping's polish though one is 2.5 m up), shared compress window
   across steels (rough steel could ask tighter — taste-adjacent), linear fade →
   perfect-timing SPIKE (TASTE — ask before pricing), play-mode latch-hunt witness.
   Prefer the latch-hunt witness or spark color next; neither is taste.
4. Full `grindcheck --mutate` sweep was RUNNING at merged head when this session
   closed (log `/tmp/forge/gc142-sweep.log`; all 7 slice-142 mutants already proven
   individually; nightly runs the full list regardless).

## Open questions (links only, #605)

- **#5260** AWAITING (deadline 12-09) — which new flagship next; default keep six +
  re-ladder.
- **#5233** AWAITING (deadline 12-09) — GrindCity rung-kick magnitude; default keep
  shipped 1.2/0.5/2.2.
- **#5216** AWAITING (deadline 12-09) — chip-text vs owed-beat; default leave.

## Housekeeping

- Dev server :5173 stopped with `scripts/devstop.sh` (by port).
- Worktree `~/Dev/retrogames-forge-grind-railsteel` holds the running mutant sweep —
  remove AFTER the sweep ends (its game code is in c166094; sweep log above).
- Main checkout detached at `origin/main`; STATE.md ships via its own docs PR
  (slice merged this session, so this file commits).

Live board: https://jalfern.com/retrogames/forge
