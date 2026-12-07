# STATE — Slot A — 2026-12-07 (Slice 145: high lips pay for the drop)

**TARGET #3941** (GRIND CITY flagship, slot-a-held): claim answered `already yours:
resume it`, port 5173. Slice 145 shipped and merged at `3ec4a61` (PR #5405).
#3941 stays OPEN (multi-stage).

## What this session built — slice 145: HIGH LIPS PAY FOR THE DROP (#3941, PR #5405)

Spark trickle is priced by the drop. `LIP_PAY_FLOOR 1.2` / `LIP_PAY_K 3.0` /
`LIP_PAY_MAX 1.0` + exported `lipPay(y)` (sim.js, one table) spent at BOTH trickle
sites: grind `round((12|6)·lipPay(s.y))`, stall `round(8·lipPay(s.y))` — the
board's own height at the tick the spark flies. Plaza/stair/pipe/dropin-foot pay
old numbers BYTE-EXACT; ledge ×1.217, roof ×1.667, deckedge ×1.900, cap 2. Byte
`spark:<pct>` + additive wire `grindRisk` (read = commit). RUN_V stays 12
(economy, no state shape — slice-142 precedent). Cabinet: spark voice scales with
the byte, `pw=(1.3+4·jr)·(1+0.5·rk145)` (plaza byte-identical), PTS line wears
`RISK ×1.9` while the premium pays.

1. **Bank stands — the proof**: every searched pin unmoved (32560/t2913, witness
   19530/t1035, five seeds) — the banked line rides sub-floor steel; the premium
   is daredevil money, priced not aimed.
2. **Gate**: grindcheck ALL GREEN +4 laws (source&site incl. atomic-probe keys;
   ladder by value; driven witness 6/7/10/11 per spark, grabbed 12/20/23, stalls
   8/15; read=commit wire-vs-money exact + off-steel silence) +4 mutants caught
   (lipflat/lipinvert/lipfloorless/railsparkflat re-anchored). lint mario/fps/ai
   rc 0; build green; main-ok green at open and merge.
3. **Live leg** grindstomp +4e: signed probes now carry risk AND PTS-line text in
   ONE page-side call; a run caught deck@risk22 + `RISK ×1.2` atomically; wire-vs-y
   consistency held every run (bad 0/~80).

## Harness lessons worth keeping (pin what you mount, and probe atomically)

- The gold `speed-chip` element mounts on the REPLAY screen ONLY — first draft's
  pill wrote a dead element in play (the live leg caught it; wire was right, DOM
  was empty). The slice-136 rung-flash writes the same element behind a play-gate
  — **flag for QA: that tell likely never renders either.**
- Poll-latency (~300 ms) misses short grinds; the fix is widening the existing
  page-side probe (hue+steel already atomic — add risk+chip), not faster polling.

## Board / next slot-a session starts here

1. `bash scripts/main-ok.sh` rc 0 at open; fresh ladder; `node scripts/idle-kick.mjs`
   first read; `node scripts/statepark.mjs read` before picking. TARGET if the warden
   names one: `scripts/forge-claim.sh <n> a "<plan>"`, port 5173, `scripts/devstop.sh`
   to stop.
2. #5405 SHIPPED (3ec4a61) — nothing to resume; the `docs(state)` PR behind this
   one carries this file.
3. GrindCity #3941 remains slot-a-held — slice-145 honest gaps (README): premium
   is economy NOT mechanics (high lips bail on the flat drift window — asymmetric
   bail window is the natural next slice, mechanical, provable in Node); the
   searched line never rides a premium lip (deckedge 91/roof 67 stay Node-proven —
   a climb-capable hunt would close it); verify the slice-136 rung-flash renders at
   all (see lesson above — QA-worthy either way); spark brightness-by-steel and
   per-rail compress window stay taste-adjacent; linear→SPIKE fade is TASTE (ask).
4. grindstomp 4d/4e share a flake: the hunt's deck-latch spark-pool probe misses
   its ~0.6 s window on unlucky runs (deck n=0 while latches=1). One rerun clears
   it; if it hardens into a pattern, widen huntProbe (small, harness-only fix).

## Open questions (links only, #605)

- **#5260** AWAITING (deadline 12-09) — which new flagship next; default keep six +
  re-ladder.
- **#5233** AWAITING (deadline 12-09) — GrindCity rung-kick magnitude; default keep shipped 1.2/0.5/2.2.
- **#5216** AWAITING (deadline 12-09) — chip-text vs owed-beat; default leave.

## Housekeeping

- Dev server :5173 stopped with `scripts/devstop.sh` (by port).
- Worktree `~/Dev/retrogames-forge-grind-riskpremium` swept by forge-merge's
  mergeclean after the squash (its work is in 3ec4a61).
- Main checkout detached at `origin/main`; STATE.md ships via its own docs PR
  (slice merged this session, so this file commits).

Live board: https://jalfern.com/retrogames/forge
