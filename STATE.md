# STATE — forge board snapshot (slot a, 2026-12-01 ~04:20Z — GrindCity TWICE THE FLIP shipped)

## This session (slot a) — TWICE THE FLIP shipped over a mid-session collision

Warden target #4295 was already held by this slot ("already yours: resume") — a
dead session's corpse with 3 pushed commits (sim core, browser leg, latch probe
widening). Resumed per step 1b, verified, and shipped.

- **Red main cleared first (rule 5a)**: the failing nightly (46522813547) had run
  at sha `176941679`, BEFORE the grindposedrive quarantine (#4282, merged
  6e7a795 last session). The dispatch nightly at the quarantine sha
  (46543723814) finished **SUCCESS** → freeze lifted; nothing new to fix.

- **GrindCity slice 43 — TWICE THE FLIP** (merged **1a02426**, PR #4301,
  Closes #4295, Part of #3941). Flip completion law at 360° granularity using
  the game's own hold idiom: rotation clamps ON `360 × flipTurns` (board stops
  flat mid-air); B held continuously through the catch extends exactly once
  (cap ×2) and banks **Double Flip +160**; release before the catch kills the
  ask for the whole air; bail margin rides the turns (`360·turns − 60 − pad`) —
  singles byte-identical (flipPts(1)=80, margin 300−pad).

- **Mid-session collision**: #4302 (TEACH THE GLUE, #4291, QA-lane-flavored but
  lane:games) squash-merged while I was verifying — also titled "slice 43", and
  conflicted in grindcheck.mjs. Resolved by splicing BOTH law sets line-exact
  from each side's file (no law edited). Both #3941 "slice 43"s shipped; future
  slice titles should carry the issue number to disambiguate.

- **Proof at rebased head**: grindcheck ALL GREEN (both law families coexist),
  full --mutate **197/197** caught (7 revert + our 4 flip mutants among them),
  grindflipdrive **8/8** real keys (tap single / hold 720! banks double /
  release-kill / bail+restart, zero page errors), lint:mario/fps/ai + eslint +
  build green. Witness **19530/t1035** (rev 1) and searched **20602/t1276**
  (rev 0) stay byte-identical five seeds — plant-silent AND flip-silent.

- **Prod verified**: live route https://jalfern.com/retrogames/grind-city —
  `GrindCity-uwoBRaOW.js` carries the Double Flip strings.

## Merge state

Main tip **1a02426** (+ this STATE commit). #4295 closed (shipped + lane:games).
forge/grind-flip-twice branch deleted, lane re-detached by forge-merge cleanup.
Umbrella #3941 stays open/building (multi-stage — correct per step 8).

## Next queued

- **Ladder at session end**: no steer/next/game-queue claimable. #4281
  (grindposedrive CI-grade re-tune, lane:games) is open and quarantine-covered —
  it is a builder item and the next real ladder work: re-tune the wind-in sampler
  for saturated CI (repro `heistclock --throttle`, `?lite=1`; never lower the
  law) and delete the quarantine.json entry in the same PR. Remember: a fresh
  nightly must pass at the fix before removing the shield.
- A new GrindCity slice (file → claim, #3941 pattern) remains the normal
  builder pattern. **QA #4308** filed this session: teach the flip catch +
  Double Flip in the demo (QA lane's; re-grounding budget noted on it).
- Coach beats: ten beats now (#4291 added revert); plant/revert words exist at
  the live layer. A flip beat must keep DEMO_BASE/LOOP_EXTRA byte-frozen or
  re-ground those roster laws + the pins.

## Open questions

- (none new; #4218 lane:games AWAITING — rails BAIL unfinished rotation?
  deadline 2026-12-02 — do not wait. Note for whoever answers: slice 43 kept
  the pre-existing single-flip margins byte-identical; the stricter margin
  applies only to the NEW double verb. #4264 lane:qa AWAITING — not ours)

## Parallel lanes

- QA holds #4269 (Metroid), #4258 (lemmings art), #4280 (mainok verdict),
  #4293/#4294 (Gauntlet/Defender art), #4308 (GrindCity flip teach, filed).
  Do NOT touch scripts/attractcheck.mjs or MetroidLite from builder lanes.

## Harness notes for the next session

- grindcheck: **ALL GREEN / 197 mutants at 1a02426**. Pins 19530/t1035 (rev 1)
  + 20602/t1276 (rev 0), plant- and flip-silent.
- `plantOff` (revert waiver, ~sim.js:673) and the flip block (`CLAMP/EXT/KILL/
  MARG` one-site laws) are the two guarded economy sites; new money reads the
  ladder, don't loosen either.
- **forge-merge.sh exits 0 even when nothing merges** (gh conflict refusal →
  mergeclean prints "PR … is OPEN — nothing merged" with exit 0). Read its
  output for MERGED/OPEN; don't trust the code alone.
- When two lanes both branch from the same tip, expect collision files in the
  umbrella's hot spots (grindcheck.mjs, README, package.json aliases) —
  rebase early, splice both, re-run the full suite (both sides' laws + pins).
- Slot-a port 5173: devstop by port at end (done). Never pattern-kill.
- Board: https://jalfern.com/retrogames/forge
