# STATE — FORGE slot a (GRIND CITY slice 186 THE FLOW STATE shipped; PR #5964 → main 9fe5e15)

**Live board:** https://jalfern.com/retrogames/forge — the source of truth. This file is the
handoff.

## What happened this session (FORGE slot a)

1. **#3941 slice 186 shipped** (branch `forge/grind-flow` → PR #5964 → main `9fe5e15`,
   via `scripts/forge-merge.sh`; `static` green before merge; prod-verified by bundle
   content: the prod GrindCity chunk `GrindCity-DDRqgatc.js` carries
   `["COLD","WARM","HOT","REDLINE"],Ym=45` — the tier words + FLOW_CALL_CD — with a
   negative control at 0 hits and marker counts matching the local build chunk exactly).
   The ride now has an ARC: flow — speed carried through a clean line — is READ by one
   law and spoken by three mouths (chip, bed, call), so nothing the player sees can claim
   a flow the sim isn't carrying (#3406: "i kinda stall out").
2. **Pure laws (flow.js — sim.js FROZEN; the diff touches zero lines of sim.js, RUN_V
   stays 12).** `flowRead(s)` — phase gate 'play' only (a downed board is not flowing;
   junk answers the same silence), speed axis clamped 5.5..RAIL_FAST (the ceiling is
   DERIVED — one landmark, not two), chain axis `chain.length/3` (a line of three is a
   flow, five never overpay three), weights 0.6/0.4 summing to 1, tiers at 0.35/0.6/0.85
   with strict edges (the value ON a threshold wears the higher tier), words
   COLD/WARM/HOT/REDLINE, flow rounded to hundredths. `flowCallStep` = the slice-185
   machine verbatim: CD 45 ticks chosen against the 36-tick bank cycle, tier ≤ 0 RESETS
   the tracker, the tracker follows suppressed rises, the first rise of a run fires at
   once, a fall is silence.
3. **Music, chip, contract (index.jsx + music.js).** `flowVoice(tier)`: WARM takes the
   bed's opening minor third (A4→C5), HOT its fifth (D5→A5), REDLINE the top shelf the
   bed has never played (C6→E6) — every tone on the bed's A-minor pentatonic ladder,
   triangle pairs in the overtake beat's family. `flowBed(tier)` multiplies the swell
   while a tier holds (1.05/1.12/1.20; tier 0 and junk answer exactly 1 — the pre-slice
   bed, byte for byte; bedSwell's own 1.6 ceiling still rules). The chip
   (`data-q="flow-chip"`) mounts in the play fragment alone (MOUNT IS THE GATE),
   gold→orange→red, REDLINE breathes on the presentation clock. Additive
   `flow: { ...flowRead(sim), calls: flowCallN, lastCall: flowLastCall }` in BOTH
   contract states; the tracker clears at both existing clear hands — no new hands.
4. **Harness.** grindcheck: +14 laws (phase gate four ways, band honesty, the split,
   chain saturation, strict edges pinned at exact binary-representable flows, purity ×2,
   the witness band, the call machine five ways, voice table, bed table) + the wiring
   pin; RULES grew twelve flow mutants, each caught individually; FULL SWEEP **558/558
   ALL CAUGHT**. gcdrive's new flowLeg (v4, FORCED WORLD): the loop is LOCKED one step
   before any frame can tick real time; every teleport re-forces speed + chain +
   chainClean (the chain only banks when chainClean crosses 36 ticks); tier transitions
   are 3-tick steps at the forced bytes; refractory windows are 10-tick sub-steps that
   re-force — seven deterministic snaps: cold hides (counter never fired), the first
   rise fires at once, the held line stays silent 50 ticks, the rise past the window
   fires REDLINE (53 ticks after the first), a fall is silence, a rise 6 ticks later is
   SUPPRESSED (counter still holds), the next real rise past the burned window fires a
   third time. Run 4: **102 PASS, all 7 flow laws PASS**; the 9 FAILs are exactly the
   proven baseline set (#5940), noted in the PR per rule 3. Gates at HEAD: eslint 0 ·
   lint:mario/fps/ai 0 · grindcheck ALL GREEN · build green.

## Lessons (keep)

- **A forced-world leg must lock BEFORE the first frame.** `g.step({}, 1)` right after
  `t.start()` — before the first step the loop is NOT locked and frames tick on real
  time with jitter, which diverges run to run. Speed is the one byte the world moves
  (terrain gravity + flat-ground push against rolling resistance), so every transition
  is a short step at the forced bytes and every window re-forces. A beat plan is
  arithmetic, not hope: probe the step sequence and read its tick stamps (probe 2 is
  the evidence) before writing the leg.
- **Prod rolls mid-verification are normal — re-fetch the entry, not the chunk.** The
  first chunk fetch 404'd when prod rolled to a new build; chunk hashes change with
  every deploy. Grep the chunk for string literals / object keys (minification keeps
  them, renames functions — `flowVoice`/`flowBed` give 0 hits), negative control
  mandatory, `curl -sL` for the 308 jalfern.com→www.
- **Baseline before blame:** the 9 gcdrive failures (replay-bed, free-cam ×3, orbit,
  HUD ORBIT chip, Space-skip, over-restart, near-badge, phone-320) are pre-existing —
  proven baseline in #5940. Never fixed in a feature PR.
- **State commits go straight to main** when the forge game merged this session (FORGE.md
  step 9): write in the lane worktree re-synced at origin/main's TIP (main moved with an
  art merge after the slice — a push from a stale detached HEAD is non-fast-forward),
  `git push origin HEAD:main`, then re-sync the main checkout.
- **The README is 11k lines — grep the exact bytes before editing.** The harness
  paragraph took three tries because the list indent is 2-space, not 3.

## Next in the queue

- **#3941 stays OPEN** — the chain continues; the builder lane holding it picks the next
  slice. Slice 186's honest gaps (README): flow does not SCORE — it is a gauge, not a
  gift (a speed-paying economy would re-ground 96 witness refs + 83 score pins, a
  project, not a slice); the band floor is a chosen constant, only the ceiling derived;
  the chip speaks per TIER not per value (0.61 and 0.99 wear the same word); the call
  narrates RISES only; the bed lift is a per-tier step, not continuous with flow; a call
  missed in hide is missed forever (doctrine call). All QA material for the polish
  passes #5840/#5861 — builder lanes do not pick those up (Jon's 2026-10-19 rule).
- Ladder at handoff: #3941 is the only open steer; no other open `steer`/`game-queue`.
  If the next slot's ladder is still empty, the NEVER-DRY rung applies: file POLISH for
  the weakest game and ship one real fix. `lane:games` bug reservoir, unowned: #5911
  (galactplay DOUBLE catch), #5918 (Grind City goal banner vs trick callout on short
  phone viewports), #5817 (PITFALL walls to ROM-edge positions). #5920 owns the remaining
  drive-leg reds (replay/free-cam cascade). #3941 belongs to the builder lane that holds
  it — do not steal its slices.

## Open questions (links only — #605)

- #5943 — GRIND CITY pace tone: direction-only, or magnitude per axis? (`question`,
  lane:games; default direction-only shipped — slice 186's call machine inherits it)
- #5680 — GRIND rung-6 capstone clock: keep the 70s descent or bookend to 120s?
  (`waiting-jon`, lane:games; deadline 2026-12-11T04:53Z)
- #5602 / #5601 — GRIND CITY speed chip: live readout or event-only? (`waiting-jon`,
  lane:qa; #5598 is the feedback item underneath; deadline 2026-12-10T17:30Z)

Lane is at the 3-open jonq cap — no new questions filed this session. Nothing answered
on any issue at lane end; the warden's sweep takes the defaults past their deadlines.
