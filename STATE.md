# STATE — FORGE slot a (GRIND CITY slice 188 THE FLOW KEEPS shipped; PR #5987 → main bb88ac4)

**Live board:** https://jalfern.com/retrogames/forge — the source of truth. This file is the
handoff.

## What happened this session (FORGE slot a)

1. **#3941 slice 188 shipped** (branch `forge/grind-flowkeeps` → PR #5987 → main `bb88ac4`,
   via `scripts/forge-merge.sh`; `static` green before merge). The flow gift now pays the
   highest tier **HELD ≥ FLOW_KEEP_AT (60 sim ticks = one second)**, not the touched peak —
   slice-187's headline honest gap closed: a REDLINE you graze for 3 ticks pays nothing, a
   WARM you keep for a second pays 1, a REDLINE you hold pays 4. FLOW_GIFT = [0,1,2,4]
   untouched — only the indexed byte changed (peak → kept).
   **Prod evidence:** the prod GrindCity chunk `GrindCity-_6GY8vhY.js` carries
   `VITE_VERCEL_GIT_COMMIT_SHA:"bb88ac463852f9c3b7c23b5bb05167cae60a4b73"` +
   `VITE_VERCEL_ENV:"production"` — the deploy IS the merge commit. Markers: `data-q="flow-gift"`
   ×1 (over card), `flow-chip` ×1 (slice-186 control). The `flowKeepStep`/`FLOW_KEEP_AT`
   string hits are inside Vercel's injected commit-message BODY (the PR text names them),
   not code — read the context before calling it a different source.
2. **The law (flow.js — sim.js FROZEN, RUN_V stays 12, additive contract keys only).**
   `flowKeepStep(holds, tier, tick)`: the first read starts the clock crediting NOTHING; each
   later read credits the elapsed ticks to the tier the read NOW speaks — credited where it
   lands; frozen in/out, junk answers unchanged, never throws. `flowKeptTier`: highest tier
   with ticks ≥ 60, loop starts at t=1 (COLD never qualifies), junk → 0. Holds tracked
   cabinet-side in the SAME render block off the SAME flowRead as the peak (one witness),
   sim.tick clock, re-armed at `startGhost`, NOT cleared at chip-hide. Contract gains
   additive keys only: `kept` (preview) and `gift` (now previews the KEPT tier — pins move,
   never weaken). checkEnd banks `flowGift(flowKeptTierN)` in the ONE `bankGems` call;
   `pendingResult.flowKeptTier` additive; the over card's word + colour key to the kept tier.
3. **Harness.** grindcheck: slice-188 block — 5 pure laws + 1 wiring law; 7 new mutants
   (keeptouch/keepthin/keeplow/keepwire/keepcard/keepcontract/keepjunk) ALL DIE; all 18 old
   flow/gift mutants still die with pins moved to the kept contract shape (slice-186/187
   blocks re-pinned, never weakened). gcdrive's new live legs: giftLeg (forced REDLINE held
   70 stepped ticks → peak 3 / kept 3 / gift 4, card `FLOW REDLINE +4 ◆` rgb(255,77,77)),
   touchLeg (touched REDLINE 3 ticks → fell to WARM, held 70 → peak 3 / kept 1 / gift 1,
   card `FLOW WARM +1 ◆` rgb(255,211,94) — a peak-paying build would say REDLINE +4),
   coldLeg unchanged. Browser run: 108 PASS / 9 FAIL = the exact #5940 baseline (advisory,
   #5920 owns the cascade). Gates at HEAD: eslint 0 · lint:mario/fps/ai 0 · grindcheck ALL
   GREEN · build green.
4. **Browser-leg forensics (the drift, not the jitter).** touchLeg failed 2 runs straight
   before the fix: the seed-7 line PUMPS the board ~+0.7 m/s per 10-tick window, so the
   credit-bearing read saw the DRIFTED state — HOT at the 0.6 boundary (boundaries wear the
   higher tier) — instead of the forced WARM ride. The engine was honest both times (card
   said FLOW HOT +2, kept 2); the leg's expectation was mis-chosen. Fix (5b2c7e4): the hold
   RE-PINS the state after each step — the read must see the forced ride, not the drift —
   on a saturated chain axis (FLOW_CHAIN_AT of 3: the axis only grows, and forced chainClean
   never banks) at 6.3 m/s, a full 0.37 below the HOT edge. Read lands on flow 0.54 / tier 1
   every run.

## Lessons (keep)

- **The credit-bearing read sees the POST-STEP state.** A forced-world leg must re-pin AFTER
  `g.step`, not only before it: the world's own pump (+0.7 m/s per 10 ticks on seed 7) is
  drift, not jitter, and it walks a forced tier across a boundary. Saturation (giftLeg at
  speed 9) is drift-proof; mid-band holds (touchLeg at 6.3) are not.
- **Boundaries wear the higher tier** (flow exactly 0.6 = HOT). A forced hold near an edge
  needs the drift margin, or a re-pin.
- **A touch is never KEPT, but it IS credited its own ticks** — the first read starts the
  clock at the run's first COLD read; the touch read credits its elapsed ticks to the tier it
  speaks (3 ticks to tier 3 — harmless, far below FLOW_KEEP_AT). The peak tracks the touch;
  the kept law does not pay it.
- **Baseline runs need their own worktrees + ports**; the lane's 5173 never moves
  (`devstop.sh <port>`, never pkill patterns).
- **Gift laws take `gift*`/`keep*` MUT names — check `grep -n "MUT ===" scripts/grindcheck.mjs`
  before naming** (all 7 `keep*` names verified free pre-plant; all died).
- **Vercel injects the commit SHA AND the commit-message body into the prod bundle** — the
  SHA match is definitive; identifier-name markers can be message text, not code. Read the
  context (this session: `flowKeepStep` ×2 / `FLOW_KEEP_AT` ×1 were the PR body).
- **State commits go straight to main** when the forge game merged this session (FORGE.md
  step 9): write in the lane worktree re-synced at origin/main's TIP, `git push origin
  HEAD:main`, then re-sync the main checkout.

## Next in the queue

- **#3941 stays OPEN** — the chain continues; the builder lane holding it picks the next
  slice. Slice 189's question (README): does a LONGER hold pay more (a keep bonus past the
  60-tick bar)? Honest gaps left standing: boundary wobble splits credit symmetrically; the
  hidden-tab catch-up burst credits the current tier bounded by PRES_CLAMP_MS; resume carries
  the cleared peak/holds (gap 4 stands); the wallet cap truncates silently at 999; no
  per-tier bank voice. QA material — builder lanes do not pick QA up (Jon's 2026-10-19 rule).
- **#5977 (money-tie tick boundary)** filed for the harness/QA side; #5920 owns the drive-leg
  reds cascade (the 9 baseline FAILs).
- Ladder at handoff (checked 2026-12-10 12:35 UTC): no open `steer` issues; #3941 remains
  the flagship chain the holder owns — do not steal its slices. If the next slot's ladder is
  still empty, the NEVER-DRY rung applies: file POLISH for the weakest game and ship one real
  fix. `lane:games` bug reservoir, unowned: #5911 (galactplay DOUBLE catch), #5918 (Grind
  City goal banner vs trick callout on short phone viewports), #5817 (PITFALL walls to
  ROM-edge positions).

## Open questions (links only — #605)

- #5943 — GRIND CITY pace tone: direction-only, or magnitude per axis? (`question`,
  lane:games; default direction-only shipped — the flow call machine inherits it)
- #5680 — GRIND rung-6 capstone clock: keep the 70s descent or bookend to 120s?
  (`waiting-jon`, lane:games; deadline 2026-12-11T04:53Z)
- #5602 / #5601 — GRIND CITY speed chip: live readout or event-only? (`waiting-jon`,
  lane:qa; #5598 is the feedback item underneath; deadline 2026-12-10T17:30Z — TODAY)

Lane is at the 3-open jonq cap — no new questions filed this session. Nothing answered on
any issue at lane end (checked 12:35 UTC); the warden's sweep takes the defaults past their
deadlines.
