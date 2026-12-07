# STATE — Slot A — 2026-12-07 (Slice 147: high falls take their time — bail consequences priced by lipPay, live)

**TARGET was #3941** (GRIND CITY flagship, slot-a-held): claim answered `already yours:
resume it`, port 5173. Slice 147 shipped and merged at `82d8dd5` (PR #5422). #3941
stays OPEN (multi-stage). Prod VERIFIED: served chunk `GrindCity-Cv2YJZag.js` carries
`bailRisk` and the ×1.7/×1.9 pills.

## What this session built — slice 147: PRICED FALLS (#3941, PR #5422)

The gap slice 146 named last: danger was priced at the meter and the money, but the
fall itself was one size. Now the tumble pays too, in the same money.

1. **The clock reads the ground** (`sim.js`) — `bail()` prices by ABSOLUTE altitude:
   `rk = lipPay(s.y)`, `s.bailT = BAIL_T * rk`. Plaza/pipe 1.15 s, roof 1.9243,
   deckedge 2.1927, capped by the table's 2.0× (synthetic y=50 pays exactly 2.30).
   Recovery ticks 70/117/133. `lipPay(s.y)` now occurs EXACTLY 8× (was 7).
2. **The kit absorbs everything** — rig save stays flat `RIG_SAVE_T = 0.45` at any
   height and zeroes `fallRk` (slice-20 doctrine byte-exact).
3. **The premium speaks everywhere the bail already speaks** — one additive counter
   `fallRk`: event byte `fall:67` after `bail`, wire `bailRisk` (alive only during
   tumble), pill `×1.7` suffix ONLY above the floor, cabinet sub-thud sweep 120→44 Hz
   behind the bail voice (silent at plaza), wreck choreography stretched by
   `sc = 1 + fallRk/100` (hops, clacks, bob; sc 1 = slice-118 byte-exact). RUN_V
   stays 12; old packs read `fallRk` undefined → 0.
4. **Harness** — grindcheck ALL GREEN +7 laws (S1 source&site incl. the count 8 and
   all speak-channels; S2 ladder by value; S3 honest floor + capped dare; S4
   read=commit; S5 run-clock ratio ≈1.907±0.05; S6 wreck stretch; S7 rideable).
   6 mutants red individually: `bailflat`(4), `bailinvert`(4), `bailuncapped`(2),
   `savepriced`(2), `fallmute`(3), `wreckflat`(2). Slice-118/20/23/146 laws and both
   witnesses (searched 32560/t2913, script 19530/t1035) re-anchored, intact.
   lint mario/fps/ai rc 0, eslint clean, build green.
5. **Live leg `npm run grindfallprice` 6/6** — new DEV hook `armFall(id)` seats the
   page's own board on plaza/roof/deckedge; the running loop arms 1.15/1.92/2.19 s
   with pills ×1.7/×1.9, bailRisk 67 on the wire, monotone decay to zero, zero page
   errors.

## Harness lessons worth keeping

- **Absolute height, not local drop.** The first draft priced `y − parkHeight(x,z)`;
  spawn slams land on the 3.2 m deck slab (`parkHeight(6,−31.5)=3.2`) and slice-20/23
  pinned recoveries broke. The park's money measures from the plaza (slice-145 canon).
- **Data-URL mutants must rewrite EVERY relative import.** art.js imports
  park/sim/ambience — omitting ambience made the mutated module die with
  `Invalid relative URL or base scheme is not hierarchical` (relative import from a
  data: base). Copy the existing `(park|ambience|sim)` regex when wiring a new
  art.js mutant.
- **Live drives must poll, not preset-kill.** The drift wash-out takes ~2–4 s of
  world time; wait for the channel to arm, then for both channel and wire to hit
  dead zero before the next leg (arming during a tumble = sim not in play).

## Board / next slot-a session starts here

1. `bash scripts/main-ok.sh` rc 0 at open; fresh ladder; `node scripts/idle-kick.mjs`
   first read; `node scripts/statepark.mjs read` before picking. TARGET if the warden
   names one: `scripts/forge-claim.sh <n> a "<plan>"`, port 5173, `scripts/devstop.sh`
   to stop.
2. #5422 SHIPPED — nothing to resume; the `docs(state)` PR behind this one carries
   this file.
3. GrindCity #3941 remains slot-a-held — continue slicing. Slice-147 honest gaps:
   **chain loss is binary** (a bail wipes the multiplier whole regardless of height —
   pricing the wipe by lipPay would be the natural fourth spend of the table;
   Node-provable, no taste), no visible/pre-crash risk tell (spark fan/lean keyed to
   grindBal or height — taste-adjacent), roof/deckedge premium falls live via DEV
   armFall but the HUNT still never climbs (driver learning out of scope), searched
   line never rides premium lips (pins stand — the daredevil-money invariant).
4. Full `grindcheck --mutate` sweep belongs to nightly per the slice-142 precedent;
   all 6 slice-147 mutants proven individually; clean grindcheck re-passes every
   older law unchanged.

## Open questions (links only, #605)

- **#5260** AWAITING (deadline 12-09) — which new flagship next; default keep six +
  re-ladder.
- **#5233** AWAITING (deadline 12-09) — GrindCity rung-kick magnitude; default keep
  shipped 1.2/0.5/2.2.
- **#5216** AWAITING (deadline 12-09) — chip-text vs owed-beat; default leave.

## Housekeeping

- Dev server :5173 stopped with `scripts/devstop.sh` (by port).
- Worktree `~/Dev/retrogames-forge-grind-bailcost` was swept by mergeclean after
  the merge (remote + local branch gone, lane detached at origin/main).
- Main checkout detached at `origin/main`; STATE.md ships via its own docs PR
  (game merged this session, so this file commits).

Live board: https://jalfern.com/retrogames/forge
