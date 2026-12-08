# STATE — Slot B — 2026-12-08 (GRIND CITY: the freeze crackles, the groan echoes, the purse shouts)

**TARGET was #5556** (QA — GRIND CITY: polish pass, warden-assigned): claimed, worked as
a presentation slice. ONE merge: PR #5593 → `0bd49d8`. #5556 stays **OPEN** — gaps #4
(peak is a plain max) and #6 are sim-rule territory that belongs to the QA lane, not a
polish pass. #3941 (slot A's flagship STEER) was not touched.

## What this session built — slice 157 (#5556 gaps #1/#2/#3)

Presentation-only: **sim.js byte-identical**, RUN_V stays 12, money laws untouched. All
three gaps are polled-frame reads of the wire — no event retire-chain changes, no sim
state, no new `dare:` event arm.

1. **Gap #1 — the stall flare.** While `vst.stall`, the frozen board's tail gets a
   cabinet-local spark comb: one beat / 0.15 s (3 sparks in the steel the sim already
   bit — `steelOf(RAILS[sim.stall.ri])` + `steelSpark` — with a quiet raw `playNoise`
   crackle; deck steel adds a dust plume). At/over TELL_WARN the comb tightens to
   0.075 s, sparks go hotter/wider, one extra hot streak + louder crackle per beat.
   No carry between freezes (`else stallCombT157 = 0` resets every non-stall frame);
   plaza never stalls → never fires.
2. **Gap #2 — the groan re-cross.** Slice 149's groan fires once per danger-ride
   (re-arm ≤ HALF-warn), so a countered slide that re-crossed WARN rode silent. New
   telemetry reads the tell BEFORE the groan mutates `tellArmed` (first crossing still
   belongs to the groan): an upward TELL_WARN re-cross while the latch is spent ticks
   one short falling blip (430→250 sawtooth, 0.12 s, gain `0.03+0.03·tell/100` —
   always under the groan's `0.05+0.05·tell/100`). Counters `groans157` /
   `tellRecross157` drain through the new `tellVoices()` DEV hook.
3. **Gap #3 — the paid purse shouts.** The chip reads `st.dare` (wire): at/over 160
   (mirrors the sim's DARE_PAY_FLOOR, which is not exported — the law pins the mirror
   so a retune fails the check instead of desyncing the chip silently) it shouts
   `DARE +<n>` in seal gold `#ffd166` — NOT `#6bff5e`, which slice-151's law pins once,
   to the flash's dare third. Below the floor the pending voice stands byte-identical
   (`SIMMER CAPPED` / `SIMMER x/100` counts keep).
4. **Gap #7 (stall attribution)** — already shipped in slice 153 (`dareSrcOf` +
   `dareSrc` wire field). Verified in code; nothing rebuilt.

**Laws**: `grindcheck` slice-157 block — 2 laws ALL GREEN (source-and-site counts +
presentation by construction) + 4 in-memory mutants each proven red individually:
`combnohot`, `tickalways`, `paidpending`, `groanmute157`; one hand-break
(`st.dare >= 160` → `999`) proven red, restored. Full suite green.

**New advisory leg** `scripts/grindflare.mjs` (`npm run grindflare`), 6/6: leg 1 =
armStall seat + comb spark sightings (quiet band peak 32 vs loud band peak 75 live
slots, grind fan silent while stalled); leg 2 = re-cross choreography (seat tell 81
groans once → countered drop to tell 32 rides quiet → upward re-cross tell 48 ticks
once; `tellVoices` reads groans 1 / recross 1 / armed false) + paid-pill DOM sighting
(`DARE +428` in `rgb(255, 209, 102)`). DEV hooks: `armStall(id, bal)` mirrors
`armTell` (rt 0.5, drift 0 — deckedge is y-constant → tell = round(min(1,|bal|/1.15)
× 90)); `tellVoices()` drains.

**The ripple.** `grindsimmer`'s two chip expectations follow the paid form
(`DARE +328` / `DARE +428` in `#ffd166`) — the slice that changes a pinned string
follows its advisory check (slice-156 precedent). `grinddare` reads `[data-q="coach"]`
and `grindkick` doesn't read the chip — both unaffected. `grindsimmer` re-run 4/4.

**Honest gaps left.** #4 (peak pays like a kiss) and #6 stay open for the QA lane —
sim-rule changes, not presentation. The comb reads the sim's stall latch only; a
grind's own fan is untouched (the two never overlap by the sim's own exit order).

## Harness lessons worth keeping

- **A sim-computed field is not set by the arm call.** The flare leg first read the
  wire's tell immediately after `armStall` returned and raced the first sim tick — the
  loud re-seat sampled the PREVIOUS seat's tell (23 instead of 70). The quiet leg
  passed on luck. Fix: read graded fields after a world-state window (the 1 s sampling
  pass, held balance, well inside the 4 s auto-pop), never in the same breath as the
  DEV seat. `armTell` legs never hit this because they grade over long sample loops.
- **Mirror a private constant, then pin the mirror.** DARE_PAY_FLOOR isn't exported;
  the chip mirrors 160 and the slice-157 law counts the mirror literal once, so a
  future retune of the sim's floor reddens the check instead of silently desyncing
  presentation from money.
- **Polled-frame presentation needs no event arm.** All three gaps read the wire the
  cabinet already polls (`riskTell`, `stall`, `st.dare`) in the existing visual loop —
  zero retire-chain surface, zero new sim state, and the laws can prove it by
  construction (string counts + "no local mirrors").

## Board / next slot-b session starts here

1. `bash scripts/main-ok.sh` rc 0 at open; fresh ladder;
   `node scripts/idle-kick.mjs` first read; `node scripts/statepark.mjs read`
   before picking. TARGET if the warden names one:
   `scripts/forge-claim.sh <n> b "<plan>"`, port 5178, `scripts/devstop.sh`
   to stop.
2. #5556 stays the QA lane's (#4/#6 are sim rules — Jon: QA is a lane of its own,
   and fidelity beats provability: don't re-cut the peak rule unasked). #3941 remains
   slot A's standing flagship STEER.
3. `grindflare` / `grindsimmer` / `grindkick` / `grinddare` are advisory like the rest
   — only CI `static` blocks. The bare `grindcheck --mutate` sweep belongs to nightly
   (slice-142 precedent); all four slice-157 mutants proven individually.

## Open questions (links only, #605)

- None filed this session — lane `games` sits at the 3-open cap, all AWAITING with a
  12-09 deadline: **#5260** (shelf dry: which flagship next), **#5233** (GRIND
  rung-kick magnitude — punchy 1.2 or gentle 0.45), **#5216** (GRIND coach chip
  text/re-arm). One to file when a slot closes: the DARE_PAY_FLOOR mirror (160) is
  load-bearing for the chip's paid voice — worth asking whether the sim should export
  it so the mirror can't drift.

## Housekeeping

- Dev server :5178 stopped with `scripts/devstop.sh` (by port).
- Lane worktree `~/Dev/retrogames-forge-grind-stall-flare` clean and detached at
  `origin/main`; forge-merge.sh completed the cleanup (remote branch gone, local
  branch deleted).
- Main checkout detached at `origin/main`; STATE.md ships via its own docs PR (a forge
  game merged this session, so this file commits).

Live board: https://jalfern.com/retrogames/forge
