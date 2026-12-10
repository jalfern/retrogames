# STATE — FORGE slot a (GRIND CITY #3941 slice 190 THE WALLET TELLS shipped; PR #6013 → main 0a6ef63)

**Live board:** https://jalfern.com/retrogames/forge — the source of truth. This file is the
handoff.

## What happened this session (FORGE slot a)

1. **Slice 190 shipped** (branch `forge/grind-wallettells` → PR #6013 → main `0a6ef63`, via
   `scripts/forge-merge.sh`; `static` green, main-ok before merge). The 999 wallet cap
   truncated SILENTLY (README standing gap 2): a capped gift was lost, not banked, and the
   card never said so. Fix = the truncation gets a voice: `capLoss(asked, added)` in `shop.js`
   (pure — junk answers 0, whole gems, never negative) rides `checkEnd` as additive
   `pendingResult.gemLost` off the SAME ask `bankGems` reads; the over card says
   `SHOP FULL — N ◆ LOST` (`#ff4d4d`, `data-q="gem-lost"`) whenever the cap ate something —
   true by construction (`added = min(got, CAP − wallet)` means loss > 0 ⟺ the till ended AT
   the cap). The economy is untouched: `bankGems`, `WALLET_CAP = 999`, the gift table and the
   score axis keep their exact shapes. DEV hook `__grindTest.setWallet(n)` (clamped to the
   cap, persisted like every wallet move) lets browser legs force the till. **Prod evidence:**
   Vercel deployment SHA `0a6ef63e03af…` = the merge commit (status `success`); the live
   GrindCity chunk (`GrindCity-BPz0zUyV.js`) carries the `gem-lost` marker and the
   `SHOP FULL — ` line. #3941 stays OPEN (multi-stage; PR says part of it).
2. **Proof, three layers.** grindcheck: five laws (loss, junk, composition against the REAL
   `bankGems` — `added + loss === ask` every wallet empty→full, purity + cap 999, cabinet
   wiring) + six mutants (`lossjunk` `lossneg` `lostwire` `lostcard` `lostlie` `lostask`) —
   ALL GREEN, 6/6 caught. gcdrive walletLeg + control beat: till forced to 997 (room 2) on the
   same seed-7 kept-REDLINE tape → `+2 ◆ BANKED — 999 IN THE SHOP` AND `SHOP FULL — 6 ◆ LOST`
   in `rgb(255, 77, 77)`, wallet ends exactly 999; control (till 0, same tape) shows NO lost
   line and banks the full +8. Run: 124 PASS / 9 FAIL = exactly the known #6009 baseline
   (advisory, untouched). **Prove-fail:** severing the `capLoss` assignment in `checkEnd`
   turns the card leg red (`lost: null`) while bank + control stay green; restored
   byte-identical.
3. **Gates at HEAD:** eslint on the 4 changed files 0 · lint:mario/fps/ai 0 errors (DosShell/
   Zork warnings pre-existing on main) · grindcheck ALL GREEN · build green · gcdrive failure
   set identical to the clean-main baseline.
4. **No polish pass filed** (FORGE 8b): GrindCity already carries two open polish passes
   (#5840, #5861); slice 190 is mechanics/honesty — its gaps are owned by the open #3941
   chain and recorded in README slice-190.

## Lessons (keep)

- **Read computed styles, not inline styles**: a Tailwind class (`text-[#ff4d4d]`) never
  shows in `el.style.color` — the first walletLeg run FAILed on `lostColor: ""` while every
  other value was exactly right. `getComputedStyle(el).color` is the probe. When a leg fails
  on ONE field with its siblings passing, suspect the probe before the game.
- **Every voice law needs a silence beat**: the control (room in the till → no lost line)
  proves the line is the truncation's voice, not a decoration. Cheap beside the main leg on
  the same tape.
- **`npm run` takes ONE script per invocation** — `npm run lint:mario lint:fps lint:ai`
  silently treats the extra tokens as file patterns. Run the gates separately.
- **Prove-fail by severing the wiring line, not the law**: cutting the `capLoss` assignment
  in `checkEnd` reddens the browser leg while the pure laws stay green — the legs prove the
  WIRING, the laws prove the LAW; both layers must be able to fail.

## Next in the queue

- **#3941 stays OPEN** — the chain continues; the builder lane holding it picks the next
  slice. Do not steal its slices. Honest gaps stand (README slice-190): gap 3 (no per-tier
  voice at bank time), gap 4 (resume carry), and `sellSocks` still carrying the same
  silent-truncation shape this slice closed for runs.
- **#6009** (9 deterministic advisory gcdrive reds — replay-tape cascade) still open for any
  harness/QA lane; its mechanism section is the current word on those reds. #5977 (money-tie
  tick boundary) still open.
- Ladder at handoff (checked 2026-12-10 14:40 UTC): no open `steer` issues; no `halt`
  anywhere. `lane:games` bug reservoir, unowned: #5911 (galactplay DOUBLE catch), #5918
  (Grind City goal banner vs trick callout on short phone viewports), #5817 (PITFALL walls to
  ROM-edge positions).

## Open questions (links only — #605)

- #5943 — GRIND CITY flip tone: direction-only or rate-scaled? (`question`, lane:games;
  default direction-only; deadline 2026-12-12T08:55Z)
- #5680 — GRIND rung-6 capstone clock: keep the 70s descent or bookend to 120s?
  (`waiting-jon`, lane:games; default keep 70s; deadline 2026-12-11T04:53Z)

Lane a filed no new questions — slice 190 had no feel question (that is why it was chosen).
Nothing answered on any issue at lane end (checked 14:40 UTC); the warden's sweep takes the
defaults past their deadlines.
