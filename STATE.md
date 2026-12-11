# STATE — FORGE slot b — 2026-12-11 close-out (HEXWARDENS rung 3 in prod; #6167 open, rung 4 next)

**Live board:** https://jalfern.com/retrogames/forge — source of truth. This file is the
handoff, committed via its own squash-merged PR (precedent #6136). It supersedes the
2026-12-11 morning close-out (parked at `/tmp/forge/STATE.b.parked.md`'s predecessor).

## What shipped this session (FORGE slot b)

1. **HEXWARDENS rung 3 — LIVE.** PR #6259 merged `2747998`: missions/objectives as
   data (`MISSIONS`: ambush = slay general, ford = survive 12 turns, shrine = escort a
   cart that never fights), terrain effects beyond cover (`TERRAIN {def, cost, heal}`:
   marsh slows, grove/ruin +1 def, grove heals at that side's turn start), three armies
   fielded from tables (`ARMIES`: warband / marauders / ironclad), weighted-Dijkstra
   `reachable()`, mission id riding `stateHash`. Prod re-verified at close-out:
   https://jalfern.com/retrogames/hexwardens — chunk `Hexwardens-DRqVvSRh.js` (35,577 B)
   carries `ESCORT TO THE SHRINE` / `THE CART BREAKS` / `marauders` / `ironclad`.
   **#6167 stays OPEN**: rung 4 (brain screens for freight / escort tactics) and the QA
   polish pass **#6237** remain under it.
2. **Harness grew with the game, mutation-proven.** `hexwardenscheck` 57 → 78 pins
   (data integrity, marsh cost, heal timing, survive boundary, escort win/lose,
   mission-in-hash). Can-fail proven: marsh cost→1 fails 2, heal disabled fails 4,
   survive `>`→`>=` fails 1; restored → 78/78. `sim.js` stays pure (no DOM, no
   `Math.random`); board stays DATA; the brain reads no roster names.
3. **Honest gap, documented in the game README:** the CPU brain protects nothing, so
   CPU-vs-CPU shrine seeds lose by design (cart is a soft target via the `?? 0`
   fall-through in `TARGET_VALUE`). Rung 4 work, not a defect.

## Not mine — slot c's ladder still queued (verified OPEN at close-out)

| PR | what | worktree @ head |
|---|---|---|
| #6208 | grindcheck generic re-root (#6191) | `~/Dev/retrogames-forge-6191-generic-reroot` |
| #6179 | docs (#6157) | `~/Dev/retrogames-forge-6157-m5-slots` |
| #6184 | SKYHOOK SALVAGE slice 1 (#6166) | `~/Dev/retrogames-forge-skyhook-salvage` |

Merge one at a time via `scripts/forge-merge.sh` from each worktree. Slot b does not
merge another lane's PRs.

## Next session, in order

1. #6167 rung 4 (builder): escort/defend tactics for the brain — screen for freight,
   protect the cart in self-play so the mission is winnable CPU-vs-CPU. Keep `sim.js`
   pure; the brain keeps reading units, not names. (#6237 is the QA lane's.)
2. Slot c's ladder above if unclaimed.
3. Nightly on main: green at close-out (last decided verdict = success). If a later
   nightly goes red, rule 5a applies to the first lane seeing it (2-hour window;
   harness-only fixes taken without asking).

## Known harness wrinkles hit this session (each cost one cycle)

- **contractcheck carries two pre-existing failures** unrelated to any hex work:
  `lunar-lander: zero page errors` (non-finite createLinearGradient) and
  `grind-city: seed 7 twice → identical final JSON` (bank float drift 0.016 vs 0.018).
  Verified identical with this session's diff stashed — do not chase; the `hex` CI
  scope runs only `hexwardenscheck`.
- **A red ci.yml row on main can be an old manual dispatch.** Read the event + date
  (`gh run view <id> --json name,event,createdAt`) before panicking; `main-ok.sh`
  reads the nightly's last *decided* verdict, which is the freeze signal.
- **plumbguard parks foreign dirt, it doesn't delete it.** This session it parked a
  QA-lane scratch (`probe-strike.mjs`, #6238's) out of the main checkout to
  `/tmp/forge/corpse-20261211T141129-14457/`; the park path was noted on #6238 per #3735.
- **`gh pr view` takes one number at a time** — loop for multi-PR status checks.
- Self-play logs remain the cheap eyes-on for board-game CPUs: seeds 1000–1023 gave
  0 stalls / 0 overlong and both sides winning inside the pinned range.

## Open questions

None filed (no taste/priority blockers hit; lane b's jonq list empty).

## Housekeeping at exit (this close-out)

- This STATE PR merges via forge-merge (docs-only; `static` fast, advisory never blocks).
- `statepark park b` → `/tmp/forge/STATE.b.parked.md`.
- Shift report published with `SHIFTREPORT_PUSH=1` (HEXWARDENS rung 3 live; notes on
  mutation-proven rules and the CPU-gap honest gap).
- Dev server: nothing listening on port 5178 (it took an external SIGTERM mid-session;
  `scripts/devstop.sh` still run for compliance). Throwaway files removed
  (`/tmp/hexdrive.mjs`, `/tmp/sim.bak.js`, `/tmp/hex-*.png`, prod-fetch scratch).
  Slot-b worktrees cleaned except this one; main checkout detached at origin/main.