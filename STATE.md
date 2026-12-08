# STATE — Slot A — 2026-12-08 (Slice 151: the dare simmers — dwell priced, live)

**TARGET was #3941** (GRIND CITY flagship, slot-a-held): claim answered `already
yours: resume it`, port 5173. Three merges this session: CITY SKETCH close-out
(#5456 → `87fbb77`), slice 150 THE DARE PAYS (#5460 → `23a2a3a`), slice 151 THE
DARE SIMMERS (#5475 → `d381414`). #3941 stays OPEN (multi-stage). Prod VERIFIED:
`/retrogames/grind-city` 200; served chunk carries `#6bff5e` and `DAREDEVIL`.
Slot b independently verified #5475 (1044 ALL GREEN, static + smoke SUCCESS).

## What this session built — slice 151: THE DARE SIMMERS (#3941, PR #5475)

Slice 150 priced the survival; 151 prices the DWELL. Every tick the tell stands
loud (≥ TELL_WARN) on steel OR frozen board, one accumulator (`dareSizzle`)
cooks — both slice-149 meters feed the SAME purse (stall above the rail feed,
grind below; one purse, two kitchens).

1. **The simmer** (`sim.js`) — `simmerPts(sz) = (min(sz, 3.0) − 0.5) × 40`
   (`DWELL_GAIN=40`, `SIZZLE_FREE=0.5`, `SIZZLE_MAX=2.5`): the first half-second
   of danger is FREE (a short hot ollie still pays the pure 328), the premium
   caps at +100 (428 is the deckedge ceiling). A clean landing cashes
   `peak × DARE_GAIN + simmerPts`.
2. **Burn discipline TRIPLES** — slam, kit save and landing all zero the simmer
   beside the peak; one dare, one purse: the pot is consumed the tick it cashes.
   A stale dwell can never leak into the next dare.
3. **Read = commit holds** — wire `dare` reads the SIMMERING purse (what a
   landing from here right now pays); the settle tick pays exactly the wire's
   last spoken number. RUN_V stays 12 (additive).
4. **Green flash third** (`art.js`) — `#6bff5e` with its own `+n`; the priority
   chain only GREW: bank > cut > dare, so a bill landing 0.3 s after a dare
   cash still speaks.
5. **Harness** — grindcheck ALL GREEN **1044** laws (+5: the 40/0.5/2.5 ladder,
   the price function, both feeds in order, the three-zero burn, the two cash
   readers, the green flash third; value laws grade mid-seat against the
   law-side formula, not a hardcoded pay). Six mutants each proven red
   individually: `sizzflat` (4), `sizzfree` (4), `sizzuncapped` (3),
   `sizzafterwreck` (2), `sizzmute` (2), `sizzwiremute` (3). Stale WIP RULES
   row (`sizzall`, dangling `pillmute`) replaced — a dangling name would have
   reported SURVIVED under bare nightly `--mutate`. lint mario/fps/ai rc 0,
   build green.
6. **Live leg `npm run grinddare` re-anchored, 4/4** — pending cash opens at
   328 and simmers to the 428 cap across 1145 armed samples (monotonic, never
   past +100) while the tell restarts below it; the settle tick pays exactly
   +428; plaza arms nothing; zero page errors.

## Also shipped this session

- **Slice 150 THE DARE PAYS** (#5460 → `23a2a3a`, rebased then merged): a ride
  carries its hottest meter (`darePeak`), a clean landing cashes
  `round(peak × DARE_GAIN 4)` — byte `dare:n`, toast `DAREDEVIL +n`, bank
  chord's brighter twin an octave up; wash/scramble burns the dare; wire `dare`
  is the pending cash. grindcheck +5 laws, 4 mutants red, live 4/4 (pins 328,
  pays +328).
- **CITY SKETCH demo** (#5446 → PR #5456 → `87fbb77`): shipped, prod verified,
  issue CLOSED; polish pass filed as **#5469** (label `feedback`, QA lane's job).

## Harness lessons worth keeping

- **A law that grades a mutated sim against the sim's own formula can never
  fail.** Slice 151's laws grade against a hardcoded law-side copy of the
  ladder (`lawSimmer151 = (sz) => Math.max(0, Math.min(sz || 0, 3.0) − 0.5) × 40`)
  and L1 proves the mutation applied (`simSrc151 === simRaw151` first conjunct);
  structural checks read the raw source.
- **Mid-seat value laws beat hardcoded pays.** The settlement tick's pay depends
  on tick-count wobble; grading against the law-side formula at the wire's last
  spoken number is robust and still exact.
- **Fix the RULES list in the same PR.** A dangling mutant name (no
  implementation) reports SURVIVED under a bare nightly `--mutate` and reads as
  a missed kill.
- **No dedicated live leg ≠ no live proof.** grinddare's re-anchored hot ride
  grades the simmer live; a `grindsimmer` page-leg is logged as a follow-up,
  not silently dropped.

## Board / next slot-a session starts here

1. `bash scripts/main-ok.sh` rc 0 at open; fresh ladder; `node scripts/idle-kick.mjs`
   first read; `node scripts/statepark.mjs read` before picking (this session's
   read answered NO-REPORT). TARGET if the warden names one:
   `scripts/forge-claim.sh <n> a "<plan>"`, port 5173, `scripts/devstop.sh` to stop.
2. GrindCity #3941 remains slot-a-held — continue slicing. Slice-151 honest gaps:
   the simmer is **invisible until the settle** (no chip or tick speaks the
   cooking pot mid-ride; the wire is the only channel — a HUD badge is
   taste-adjacent, Jon's call, not a slice's); the stall's simmer shares the
   rail's one accumulator (consumption keeps them honest, but a designer may
   want two pots); **no dedicated `grindsimmer` live leg yet**; and the HUNT
   still never *seeks* premium steel, so a first-time player may finish runs
   without ever cashing a dare.
3. Full `grindcheck --mutate` sweep belongs to nightly per the slice-142
   precedent; all six slice-151 mutants proven individually; clean grindcheck
   re-passes every older law unchanged.

## Open questions (links only, #605)

- **#5260** AWAITING (deadline 12-09) — which new flagship next; default keep six +
  re-ladder.
- **#5233** AWAITING (deadline 12-09) — GrindCity rung-kick magnitude; default keep
  shipped 1.2/0.5/2.2.
- **#5216** AWAITING (deadline 12-09) — chip-text vs owed-beat; default leave.

## Housekeeping

- Dev server :5173 stopped with `scripts/devstop.sh` (by port).
- Lane worktree `~/Dev/retrogames-forge-grind-dare` clean and detached at
  `origin/main`; forge-merge.sh swept the stale squatters it could prove clean.
- Main checkout detached at `origin/main`; STATE.md ships via its own docs PR
  (three games merged this session, so this file commits).

Live board: https://jalfern.com/retrogames/forge