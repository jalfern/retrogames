# STATE — Slot A — 2026-12-07 (Slice 146: high lips bite back — bails are risk-priced, live)

**TARGET was #3941** (GRIND CITY flagship, slot-a-held): claim answered `already yours:
resume it`, port 5173. Slice 146 shipped and merged at `6fa2eb8` (PR #5410); README
notes followed at `e9b3cd0` (PR #5411). #3941 stays OPEN (multi-stage). Prod VERIFIED:
served chunk `GrindCity-srM1UEWt.js` source map contains the slice verbatim
(`HIGH LIPS BITE BACK` + the exact `drift * lipPay(s.y) + steer` line).

## What this session built — slice 146: RISK-PRICED BAILS (#3941, PR #5410)

The gap slice 145 named: the premium priced a danger that was visual, not mechanical.
Now the meter reads the same ground the money reads.

1. **The bite** (`sim.js`) — both balance sites multiply drift by the SAME exported
   `lipPay(y)`: grind `((grab ? drift·0.55 : drift) * lipPay(s.y) + steer·1.5)·dt`,
   stall `(st.drift * lipPay(s.y) + steer·1.6)·dt`. One table, four spends (money ×2,
   meters ×2). Washout shrinks 1/lipPay with height, capped 2× harsh. Multiplier rides
   AFTER the seed; thresholds/authorities/damp untouched. No new state/bytes, RUN_V 12.
2. **Plaza honest** — sub-floor washes byte-exact (grind 240, stall 153 at the test
   drifts); witness 19530/t1035, searched 32560/t2913 held byte-exact all seeds —
   the bite taxes only lips the honest win never rides (s145 doctrine, now physical).
3. **A dare, not a death sentence** — drift tops out 0.475/s < steer 1.5/s; the
   planner's bang-bang survives full roof+deckedge with grindBal ≤0.2 on the wire.
4. **Harness** — grindcheck ALL GREEN +5 laws (S1 source&site, `lipPay(s.y)` exactly
   7×; S2 value ladder 4.167/6.944/7.917e-3 incl. grabbed 0.55-damp order-free;
   S3 washout 240/143/125 ratios ±0.02 + ledge self-exit-191 honesty clause;
   S4 stall 153→80; S5 rideable). 4 mutants red individually (`driftflat`,
   `driftinvert`, `driftsteer`, `stallbiteflat`); lint mario/fps/ai rc 0; build
   green; grindstomp 11/11 live (hunt rides sub-floor — untouched by design).

## Harness lesson worth keeping (value laws must read their own drive)

S2 died first run because the grabbed tick was priced with the y of a DIFFERENT
drive — on a rail the height carries +0.02 after the latch tick, and 1e-12 laws
feel even that: every by-value assertion must capture the y ITS drive used. Second
trap: occurrence-count laws are comment-pollutable — a doctrine comment naming the
literal `lipPay(s.y)` breaks the count (and `grep -c` counts LINES, not matches —
count with `node -e` before pinning).

## Board / next slot-a session starts here

1. `bash scripts/main-ok.sh` rc 0 at open; fresh ladder; `node scripts/idle-kick.mjs`
   first read; `node scripts/statepark.mjs read` before picking. TARGET if the warden
   names one: `scripts/forge-claim.sh <n> a "<plan>"`, port 5173, `scripts/devstop.sh`
   to stop.
2. #5410/#5411 SHIPPED — nothing to resume; the `docs(state)` PR behind this one
   carries this file.
3. GrindCity #3941 remains slot-a-held — continue slicing. Slice-146 honest gaps:
   **risk-priced bail CONSEQUENCES** (a fall from height still tumbles one size —
   time/meter/chain cost by lipPay; recommend next, Node-provable, no taste),
   no visible risk tell (spark fan/lean keyed to grindBal — taste-adjacent),
   roof/deckedge live legs stay Node-proven until a driver learns to climb
   (3.2–3.9 m out of grindstomp range), searched line never rides premium lips
   (pins stand — keep as the daredevil-money invariant), linear fade →
   perfect-timing SPIKE (TASTE — ask before pricing).
4. Full `grindcheck --mutate` sweep belongs to nightly per the slice-142 precedent;
   all 4 slice-146 mutants proven individually; clean grindcheck re-passes every
   older law unchanged.

## Open questions (links only, #605)

- **#5260** AWAITING (deadline 12-09) — which new flagship next; default keep six +
  re-ladder.
- **#5233** AWAITING (deadline 12-09) — GrindCity rung-kick magnitude; default keep
   shipped 1.2/0.5/2.2.
- **#5216** AWAITING (deadline 12-09) — chip-text vs owed-beat; default leave.

## Housekeeping

- Dev server :5173 stopped with `scripts/devstop.sh` (by port).
- Worktree `~/Dev/retrogames-forge-grind-lipbite` left detached at origin/main
  (mergeclean ran twice — game + docs); its branches are remote-deleted.
- Main checkout detached at `origin/main`; STATE.md ships via its own docs PR
  (game merged this session, so this file commits).

Live board: https://jalfern.com/retrogames/forge
