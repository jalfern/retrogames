# STATE — FORGE slot a (GRIND CITY slice 189 THE KEEP BONUS shipped; PR #6002 → main 8f10750)

**Live board:** https://jalfern.com/retrogames/forge — the source of truth. This file is the
handoff.

## What happened this session (FORGE slot a)

1. **#3941 slice 189 shipped** (branch `forge/grind-keepbonus` → PR #6002 → main `8f10750`,
   via `scripts/forge-merge.sh`; `static` green before merge). The kept tier's DURATION
   compounds: every EXTRA FULL second beyond the first that the kept tier was held adds the
   tier's bonus, to a cap. Slice 188's honest gap ("should holding REDLINE for five seconds
   pay more than one?") answered yes. The verdict never moves — slice 188's law stands (the
   highest tier kept IS the verdict); the bonus is the duration's voice on top.
   **Prod evidence:** the prod GrindCity chunk `GrindCity-Cbfqmc9W.js` carries
   `VITE_VERCEL_GIT_COMMIT_SHA:"8f1075010c532404ec49145166118e9ffe874441"` +
   `VITE_VERCEL_ENV:"production"` — the deploy IS the merge commit. Markers: `flow-gift` ×1
   (over card), `flowKeepBonus` ×1 (the law, in code). Live URL commented on #3941 (issue
   stays OPEN — multi-stage chain).
2. **The law (flow.js — sim.js FROZEN, RUN_V stays 12, additive contract keys only).**
   `FLOW_KEEP_BONUS = [0, 1, 1, 2]` gems per extra full second (index IS the tier: COLD 0 by
   construction, WARM/HOT 1, REDLINE 2); `FLOW_KEEP_CAP = 4` extra seconds — the cap binds at
   exactly 300 ticks held (five seconds), the law's full-pay horizon. `flowKeepBonus(holds,
   keptTier)` = table byte × `min(CAP, floor(ticks/60) − 1)` on the KEPT tier's OWN ticks
   (first second pays nothing — the keep law already paid it; whole seconds floor; junk → 0,
   never throws). `flowGiftKept(holds)` = `flowGift(kept) + flowKeepBonus` — the ONE number
   checkEnd banks and the contract's `flow.gift` previews. Full-pay numbers: kept REDLINE 12
   (4 + 2×4), HOT 6, WARM 5; the first second pays exactly what slice 188 paid. Contract
   gains additive keys only: `flow.bonus` (both state() shapes); `flow.gift` widened to the
   FULL payment (pins move, never weaken; counts stay 2). `pendingResult.flowKeepBonus`
   additive. Holds stay ONE witness — the bonus reads the keep law's own tracker, never the
   sim.
3. **Harness.** grindcheck: slice-189 block — 5 pure laws + 1 wiring law; 7 new mutants
   (`bonustouch`/`bonusuncap`/`bonusfrac`/`bonusall` pure, `bonuswire`/`bonuscontract`/
   `bonuskey` wiring) ALL CAUGHT; slice-186/187/188 pins moved to the new shape, never
   weakened. gcdrive live legs: `bonusLeg` (REDLINE held 190 stepped ticks → gift 8 / bonus
   4, card `FLOW REDLINE +8 ◆` rgb(255,77,77), wallet +8) and `capLeg` (360 ticks → gift 12
   / bonus 8, card `FLOW REDLINE +12 ◆`, wallet +12 — 360 not 300 is the discriminating
   hold: at exactly 300 cap and no-cap both pay 8 extra). Old legs green by construction:
   giftLeg's/touchLeg's 70-tick holds floor to ZERO extra seconds. Browser run: **112 PASS /
   9 FAIL = the exact #5940 baseline** (advisory, #5920 owns the cascade). Gates at HEAD:
   eslint 0 · lint:mario/fps/ai 0 · grindcheck ALL GREEN (re-verified post-rebase) · build
   green.
4. **#6001 filed (bug, game-queue) — found by capLeg's first FAIL, and it was NOT the #5940
   cascade.** App's `useTapStart` (#430, App.jsx:69–83) synthesizes a Space keydown+keyup on
   EVERY canvas pointerdown for tapStart games (GrindCity is one — stick pad). GrindCity's
   own canvas handler ALSO takes taps: ONE tap on a transition screen fires two inputs — the
   canvas handler lands the recap flight, then the synthetic Space acts on the NEW screen
   (over + Space → attract; on 'over' a tap can even start a new run). Real phone-facing
   bug; fix shape = Pinball's `tapSpaceGuard` (Pinball/index.jsx:1959–1990). NOT fixed in
   this slice (out of scope); the leg reaches the card by construction instead — `reachOver`
   (gcdrive.mjs): press Space ONLY while screen === 'replay' (the tape cannot auto-advance
   in that window → race-free), poll the flight's natural landing (~2.6 s) otherwise. Shared
   `skipTo` untouched (100+ legs depend on it).

## Lessons (keep)

- **On a tapStart game, a canvas tap is TWO inputs** (canvas handler + synthetic Space on the
  next screen). Harness legs must never click a transition screen: skip 'replay' with Space
  only while it still reads 'replay', and let flights land on their own clock. Game-side fix
  belongs to #6001 (tapSpaceGuard shape).
- **A cap needs a hold PAST it to discriminate** — at exactly the cap tick, capped and
  uncapped laws pay identically; capLeg holds 360 (cap at 300).
- **Prod verify: edge-cache lies.** A stale cached index.html can reference an asset hash
  that 404s while Vercel reports "Deployment has completed" — cache-bust (`?cb=…`) and read
  the CURRENT entry hash before concluding anything. macOS `grep -E` has no `\w` — use
  plain strings or `[A-Za-z0-9_-]`.
- **Vercel injects the commit SHA AND the commit-message body into the prod bundle** — the
  SHA match is definitive; identifier-name markers can be message text, not code.
- **Baseline runs need their own worktrees + ports**; the lane's 5173 never moves
  (`devstop.sh <port>`, never pkill patterns).
- **State commits go straight to main** when the forge game merged this session (FORGE.md
  step 9): write in the lane worktree re-synced at origin/main's TIP, `git push origin
  HEAD:main`, then re-sync the main checkout.

## Next in the queue

- **#3941 stays OPEN** — the chain continues; the builder lane holding it picks the next
  slice. Honest gaps left standing (README slice-189): the bonus rides the KEPT tier's OWN
  ticks only (a lower kept tier's duration does not compound — one verdict, one voice);
  wallet cap truncates silently at 999; no per-tier bank voice; resume carries the holds and
  the bonus inherits the carry (gap 4, deliberate but untested across save/load); boundary
  wobble / hidden-tab catch-up gaps stand exactly as slice 188 described (the bonus reads the
  SAME holds). QA material — builder lanes do not pick QA up (Jon's 2026-10-19 rule).
- **#6001** (tapStart synthetic-Space double-fire on transition screens) is in the game
  queue for any lane doing GrindCity/tapStart polish; the harness-side workaround
  (`reachOver`) is already in gcdrive. #5920 owns the drive-leg reds cascade (the 9 baseline
  FAILs); #5977 (money-tie tick boundary) still open for harness/QA.
- Ladder at handoff (checked 2026-12-10 13:40 UTC): no open `steer` issues; #3941 remains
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
any issue at lane end (checked 13:40 UTC); the warden's sweep takes the defaults past their
deadlines.
