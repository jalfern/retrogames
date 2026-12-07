# STATE — Slot A — 2026-12-07 (Slice 148: the ground takes its cut — chain loss priced by lipPay, live)

**TARGET was #3941** (GRIND CITY flagship, slot-a-held): claim answered `already yours:
resume it`, port 5173. Slice 148 shipped and merged at `2626976` (PR #5430). #3941
stays OPEN (multi-stage). Prod VERIFIED: served chunk `GrindCity-Dfn7evoZ.js` carries
the `GROUND TAKES` bill.

## What this session built — slice 148: THE WIPE GETS PRICED (#3941, PR #5430)

The gap slice 147 named last: spark, meter and clock were priced, but the chain
wipe was one size. Now the fall bills the bank too, in the same money.

1. **The ground bills the difference** (`sim.js`) — `bail()` reads
   `cut = min(score, Math.round(chainPts · mult(s) · (rk − 1)))` BEFORE the
   wipe, rk = lipPay(s.y): plaza 0 (byte-exact), roof 67% of the killed
   line's bank-worth, deckedge 91%, cap rk 2 doubles it. The chain still
   dies whole anywhere — THPS law (slice-20) untouched.
2. **Honest money** — the min-clamp is the pack's own law (score ≥ 0); the
   byte speaks the CLAMPED number (`cut:10`, not the owed 272). `bank()`
   needs `chain.length > 0`, so ghosts/attract/searched lines pay zero —
   witnesses 32560/t2913 + 19530/t1035 byte-exact.
3. **The kit absorbs the bill** — save branch zeroes `fallCut`, no cut math,
   no byte (slice-20 doctrine extended to money).
4. **Every channel speaks it** — byte `cut:<n>` after `fall:<pct>`, wire
   `bailCut` (tumble-gated), pill `… ×1.7 — GROUND TAKES 202` (premium AND
   bill clauses conditional), red mirror flash `−n` (bank green wins an
   impossible overlap, color resets), cabinet plays the bank chord REVERSED
   (784→660→520, silent at n 0). RUN_V stays 12.
5. **Harness** — grindcheck ALL GREEN 1021→1026 (+5 laws: G1 sites incl.
   lipPay-count 8 stands and byte-after-premium; G2 value ladder 0/202/272
   for the same 300-worth line; G3 honest money floor/kit/clamp/cap/empty;
   G4 read=commit byte=drop=wire=pill=flash at 202/272/10/0; G5
   daredevil-money invariant). 7 mutants red individually: `cutflat`(4),
   `cutinvert`(4), `cutuncapped`(4), `cutblind`(4), `cutonsave`(2),
   `pillflat`(3), `cutmute`(1). Slice-147 S1 pill clause RE-ANCHORED to the
   bill branch (premium clause untouched). lint mario/fps/ai rc 0, eslint
   clean, build green.
6. **Live leg `npm run grindfallprice` 8/8** — DEV `armFall(id, fund)` now
   funds the till + seeds a two-name line; roof crash drops score by EXACTLY
   the wire's bailCut (505, pill names it), deckedge 661, funded plaza never
   dips, zero page errors.

## Harness lessons worth keeping

- **The bill must be read before the wipe** — chainPts and chain.length die in
  the same branch two lines below; compute `cut` first. The save branch's
  `s.chain = []` sits EARLIER in bail(), so a source-site law must search the
  wipe AFTER the cut (`indexOf('s.chain = []', iCut)`), not before it.
- **Static laws are regex mines: pin from a fixture, not from prose.** A pill
  re-anchor died twice on a dropped `\}` between `toFixed\(1\)` and the closing
  backtick — invisible in the ok() prose AND in a copy of the pattern typed by
  hand. Diagnose by extracting the pattern FROM the file (walk the `.match(/…/g)`
  span) and bisecting match-literal vs match-file; also beware probe scripts
  that `find` a phrase — the same phrase now lives in the law's own prose line.
- **`bank()` only fires off-ground when the chain has names** — an injected
  grind with a bare chain never banks, so score stays 0 and the new clamp
  (min(score,…)) keeps slice-147's drives byte-exact for free. That invariant
  (daredevil money) is what let the whole suite re-pass unchanged.
- **Sim comments are law-checked vocabulary** (slice-16 shop-privacy bans
  `wallet` et al. in sim.js) — write `till`/`purse` in GrindCity sim comments.

## Board / next slot-a session starts here

1. `bash scripts/main-ok.sh` rc 0 at open; fresh ladder; `node scripts/idle-kick.mjs`
   first read; `node scripts/statepark.mjs read` before picking. TARGET if the warden
   names one: `scripts/forge-claim.sh <n> a "<plan>"`, port 5173, `scripts/devstop.sh`
   to stop.
2. #5430 SHIPPED — nothing to resume; the `docs(state)` PR behind this one carries
   this file.
3. GrindCity #3941 remains slot-a-held — continue slicing. Slice-148 honest gaps:
   **no pre-crash risk tell** (spark fan / board lean keyed to grindBal × height —
   the cut lands with the pill; nothing warns BEFORE the wash; taste-adjacent but
   a Node-probable wiring: risk is already on the wire as grindRisk), the HUNT
   still never climbs premium lips (driver learning out of scope — live proof stays
   DEV-hook), and shop money is outside the till by design (score spent on gear is
   never billable — a future cut-of-the-geared could bite, needs Jon's taste).
4. Full `grindcheck --mutate` sweep belongs to nightly per the slice-142 precedent;
   all 7 slice-148 mutants proven individually; clean grindcheck re-passes every
   older law unchanged.

## Open questions (links only, #605)

- **#5260** AWAITING (deadline 12-09) — which new flagship next; default keep six +
  re-ladder.
- **#5233** AWAITING (deadline 12-09) — GrindCity rung-kick magnitude; default keep
  shipped 1.2/0.5/2.2.
- **#5216** AWAITING (deadline 12-09) — chip-text vs owed-beat; default leave.

## Housekeeping

- Dev server :5173 stopped with `scripts/devstop.sh` (by port).
- Worktree `~/Dev/retrogames-forge-grind-chainburn` swept after the docs PR
   (remote + local branch gone, lane detached at origin/main).
- Main checkout detached at `origin/main`; STATE.md ships via its own docs PR
  (game merged this session, so this file commits).

Live board: https://jalfern.com/retrogames/forge
