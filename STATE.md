# STATE — FORGE slot a (GRIND CITY slice 187 THE FLOW PAYS shipped; PR #5978 → main d81571c)

**Live board:** https://jalfern.com/retrogames/forge — the source of truth. This file is the
handoff.

## What happened this session (FORGE slot a)

1. **#3941 slice 187 shipped** (branch `forge/grind-flowpays` → PR #5978 → main
   `d81571c`, via `scripts/forge-merge.sh`; `static` green before merge; prod-verified by
   bundle content — see below). The run's PEAK flow tier now banks a gem gift into the
   shop wallet at run end — flow's gauge pays (#3406: "i kinda stall out"), on the WALLET
   axis so the score pins are untouched by construction.
   **Prod evidence:** the prod GrindCity chunk `GrindCity-B977RMJx.js` carries
   `VITE_VERCEL_GIT_COMMIT_SHA:"d81571c5fd4c57144bf152bd84ff762b1d657f66"` +
   `VITE_VERCEL_ENV:"production"` — the deploy IS the merge commit, no archaeology needed.
   Slice-187 markers present: `flow-gift` ×1, `flowGift` ×3; slice-186 positive control
   `flow-chip` ×1; negative controls `flow-gifts` / `FLOWGIFT` / `flow-gift-9` at 0 hits.
   Counts match a local build of `d81571c` exactly except the two occurrences inside
   Vercel's injected commit-message body (`flowPeakTier`, `◆` +1 each) — message text,
   not code.
2. **The law (flow.js — sim.js FROZEN, RUN_V stays 12, additive contract keys only).**
   `FLOW_GIFT = [0, 1, 2, 4]` (COLD silence, WARM 1, HOT 2, REDLINE 4 — calibrated vs the
   world's 14 gems, gear costs 4–40, WALLET_CAP 999) + pure junk-hardened `flowGift()`.
   `flowPeakTier` tracked cabinet-side off the SAME flowRead the chip speaks; reset at the
   new-run hand only (`startGhost`, all three reset paths route through it) — NOT at
   chip-hide, so checkEnd reads it before the over-frame hides the chip; a bail keeps the
   gift. checkEnd banks `pendingResult.gems + flowGiftN` in the ONE slice-16 `bankGems`
   call. Over card: `FLOW <TIER> +N ◆` in the chip's own colour, rendered only when the
   gift is positive.
3. **Harness.** grindcheck: slice-187 block — 3 pure laws + 1 wiring law, 6 new mutants
   (giftflat/giftnoise/giftpeak/giftwire/giftcard/giftcontract) ALL CAUGHT individually;
   slice-186 flowwiring MUT/count/import pins + slice-16 checkEnd bankGems pin moved to
   the new bytes, not weakened, still die. gcdrive's new live leg (slice-186 FORCED WORLD
   pattern): force REDLINE → peak tracks 3/gift 4 → force clock out → over card
   `FLOW REDLINE +4 ◆` in rgb(255,77,77), wallet moved ≥4; COLD leg → peak 0, NO flow-gift
   element. 4/4 PASS across two full runs. Gates at HEAD: eslint 0 · lint:mario/fps/ai 0 ·
   grindcheck ALL GREEN · build green.
4. **Baseline forensics (#5977 filed).** gcdrive's slice-184 money-tie leg failed 2/2 on
   this branch, passed 2/2 on pristine main — probed to a tick-boundary coin flip (tie
   snapshot jitters 324–327 on pre-lock real-time frames; the word ring reads FALLING BACK
   only at tick ≥331, ghost letter #2 lands 332). No run ends before that leg, the diff
   touches nothing in the pace path. Filed #5977 (bug,feedback) with the 6-run repeat-probe
   evidence and a suggested fix (lock before the first frame, or step to a fixed tick);
   NOT fixed here per rule 3. The other 9 FAILs are the #5940 baseline.

## Lessons (keep)

- **A coin-flip FAIL is still worth a probe — but budget it.** The money-tie chase cost
  4 full-suite runs + 2 probes before the repeat-probe (same leg 6× in one session) made
  it decisive: tick jitter varied the landing 324–327 WITHIN one branch, proving the
  assertion boundary, not the diff, decided. Rule 8 in action: read the result (the word
  flips at a tick, not a code path) before writing the next probe.
- **Baseline runs need their own worktrees + ports.** /tmp worktrees at origin/main and at
  the branch's parent, node_modules symlinked, dev servers on 5178/5179, devstop by port —
  the lane's 5173 never moves. `git worktree add` + symlink + `devstop.sh <port>` is the
  whole kit; remove the symlink before `git worktree remove`.
- **A forced-world leg must lock BEFORE the first frame** (slice-186 lesson, re-confirmed):
  `g.step({}, 1)` right after `t.start()`; every teleport re-forces the bytes the read
  uses. The pre-lock frames are the suite's only real-time jitter source — legs that DON'T
  lock (money-tie) inherit it and can coin-flip.
- **Gift laws take `gift*` MUT names — `flowgift` is taken** (slice 186, phase-gate drop).
  Check `grep -n "MUT ===" scripts/grindcheck.mjs` before naming a mutant.
- **Vercel injects `VITE_VERCEL_GIT_COMMIT_SHA`/`_MESSAGE` into the prod bundle — prod
  verification can be definitive.** Grep the chunk for the SHA instead of hashing chunks
  against a local build (local hash ≠ prod hash: the injected env vars change content).
  The injected commit-message BODY also lands in the bundle, so marker counts can exceed
  the local build by exactly the message's own occurrences — read the context before
  calling it a different source.
- **State commits go straight to main** when the forge game merged this session (FORGE.md
  step 9): write in the lane worktree re-synced at origin/main's TIP, `git push origin
  HEAD:main`, then re-sync the main checkout.

## Next in the queue

- **#3941 stays OPEN** — the chain continues; the builder lane holding it picks the next
  slice. Slice 187's honest gaps (README): the gift reads the PEAK, not the sustained ride
  (one REDLINE tick pays the summit price); the wallet cap truncates silently at 999; no
  per-tier voice at bank time; resume carries the cleared peak (deliberate, untested across
  a save/load boundary); the gift does not compound or gate. All QA material — the polish
  delta was posted as a comment on #5861 (2026-12-10), builder lanes do not pick QA up
  (Jon's 2026-10-19 rule).
- **#5977 (money-tie tick boundary)** is filed for the harness/QA side; the fix is a
  gcdrive-leg change, not a game change. #5920 owns the remaining drive-leg reds cascade.
- Ladder at handoff: #3941 is the only open steer; no other open `steer`/`game-queue`.
  If the next slot's ladder is still empty, the NEVER-DRY rung applies: file POLISH for
  the weakest game and ship one real fix. `lane:games` bug reservoir, unowned: #5911
  (galactplay DOUBLE catch), #5918 (Grind City goal banner vs trick callout on short
  phone viewports), #5817 (PITFALL walls to ROM-edge positions). #3941 belongs to the
  builder lane that holds it — do not steal its slices.

## Open questions (links only — #605)

- #5943 — GRIND CITY pace tone: direction-only, or magnitude per axis? (`question`,
  lane:games; default direction-only shipped — the flow call machine inherits it)
- #5680 — GRIND rung-6 capstone clock: keep the 70s descent or bookend to 120s?
  (`waiting-jon`, lane:games; deadline 2026-12-11T04:53Z)
- #5602 / #5601 — GRIND CITY speed chip: live readout or event-only? (`waiting-jon`,
  lane:qa; #5598 is the feedback item underneath; deadline 2026-12-10T17:30Z)

Lane is at the 3-open jonq cap — no new questions filed this session. Nothing answered
on any issue at lane end; the warden's sweep takes the defaults past their deadlines.