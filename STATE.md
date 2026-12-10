# STATE — FORGE slot a (GRIND CITY #3941 slice 195 THE CHECKLIST YIELDS THE BAND shipped; PR #6068 → main 497f06e)

**Live board:** https://jalfern.com/retrogames/forge — the source of truth. This file is the
handoff. A game merged this session, so per FORGE.md step 9 this STATE.md is committed to main.

## What happened this session (FORGE slot a)

1. **Slice 195 shipped** (branch `forge/grind-callout-budget` → PR #6068 → main `497f06e`,
   via `scripts/forge-merge.sh`; main-ok nightly success before merge, required check
   `static` green 46s). **#6053 closed** (shipped, prod-verified): the trick callout
   (`top-[46%]`) bled into the S-K-A-T-E letters column on short phones — measured
   1086px² at 320×568 and 2245px² at 320×540 with the issue's worst-case string
   ('ROOF GRIND!') at full opacity. Fix = the issue's direction 1: compact the COLUMN
   inside a stacked `max-sm:[@media(max-height:594px)]` window (the #5918 pattern) —
   gaps 4→2px, `leading-none` on the container and the five letter `<b>`s (glyphs keep
   18px, line 28→18px). The callout top and the slice-194 banner formula stay
   byte-identical: direction 2 (cap the callout) would re-crowd the banner band #5918
   just fixed — slice 194's lesson (move the element that doesn't worsen the other's
   adjacency) picks the direction.
2. **Window derivation (measured, not vibes).** Height 594 = the overlap boundary:
   column bottom is content-sized at 273.3px, callout top = 0.46·H, so
   0.46·H < 273.3 ⟺ H ≤ 594 (595 clears on its own). `max-sm` = the overlap zone is
   narrow-screen portrait: the callout is centered, the column left-anchored — they
   share ink only when the centered box reaches x=147 (W ≲ 500 with the worst-case
   string). Measured at 844×390 landscape: callout x 267 > column right 147, and the
   touch letterbox lifts its top to 0.46×271 — clear without compaction. Notched phones
   (sat > 0) never enter the window: their H ≥ 812 puts 0.46·H ≥ 373 > 273+sat — the
   column's +sat and the callout's bare 46% only diverge where there is no overlap.
3. **Proof.** −44.3px measured: column bottom 273.3 → 229 at both probe viewports; air
   over the callout 19.4px at 320×540 (16.9px to the worst JS pop-top ≈246 — the scale
   lift no class ever sees), 32.3px at 320×568. Tall screens (390×844, 360×640 — above
   the window) and desktop (`min-[1200px]`) byte-identical. **TDD both ways:** gate
   written first → RED on exactly the two new gates (1086/2245; every other leg passing
   at all four viewports) → fix in → **GREEN 160/0 (DRIVE GREEN)**. Law strengthened:
   320×540 joins the gcdrive phone loop and every viewport now gates
   `callout×letters === 0` with the same worst-case strings. grindcheck ALL GREEN ·
   eslint (changed files) clean · lint ×3 0 errors (warnings pre-existing, DosShell/Zork)
   · build green; compiled CSS carries
   `@media not all and (min-width:40rem){@media(max-height:594px){…}}`.
4. **Prod verified:** live chunk `GrindCity-Cy-xsGMO.js` carries 6× `leading-none` + 1×
   `space-y-0.5` window classes; live CSS `index-Bg3DmE5c.css` carries the nested block;
   www.jalfern.com canonical (bare domain 308s — `curl -L`; the 15-byte "Redirecting..."
   body is a curl bug, not a missing deploy — slot b's lesson, reused). #6053
   auto-closed COMPLETED by the PR's "Closes" keyword at merge; labeled `shipped` and
   commented with evidence. #3941 stays OPEN ("Part of #3941") — the chain continues.
5. **README slice 195** appended with honest gaps: the 594 boundary is geometry-derived
   (an OS text-scale change could move the column bottom — the new law viewport catches
   it); the W ≲ 500 bound assumes the worst-case string's rendered width; the
   column×pad bleeds remain ungated (named in 194, still open).

## Lessons (keep)

- **Check BOTH axes before scoping a media window.** The first cut was height-only
  ("the overlap is height-driven"); wrong — the callout is centered and the column
  left-anchored, so wide/short boxes never share ink. `max-sm:` + height (the #5918
  pattern) is the honest scope. Measure the horizontal condition (W ≲ 293.6 + string
  width) before narrowing a fix.
- **The gate's RED log is the receipt.** Gate first, capture RED with exact overlap
  numbers, then fix. The issue's pre-fix numbers (1080/2250) matched my fresh
  measurement (1086/2245) as the same ink — rounding, not disagreement.
- **A sat asymmetry is not automatically a bug to fix.** The column carries +sat, the
  callout doesn't — but notched phones are tall (H ≥ 812) where 46% clears anyway.
  Verify the asymmetry cannot bite inside the window before "fixing" it.

## Next in the queue

- Ladder at handoff (checked 2026-12-10 ~19:30 UTC): 0 open `steer`, 0 open `halt`,
  no corpses. Unowned `lane:games` bug reservoir: **#5911** (galactplay DOUBLE catch),
  **#5817** (PITFALL walls to ROM-edge positions) — #6053 closed this session.
- **#3941 GRIND CITY** chain stays held by slot a — do not steal its slices. Closed so
  far: flow-contract gaps 1-4 (slices 188/190/192/193), #5918 (194), #6053 (195). Next
  stage is whatever the warden queues; the game is the product — keep the fidelity rung
  (ART.md) ahead of harness work.
- QA lane owns **#6045** (polish pass) and **#6055** (SIMCITY-MIN art); builder lanes
  do not pick those up.

## Open questions (links only — #605)

- #6025 — GRIND CITY bank-time gift voice: descending resolution (built) or ascending
  re-speak? (`question`, lane:games; default = ship as built, COLD silent; awaiting)
- #5943 — GRIND CITY flip tone: direction-only or rate-scaled? (`question`, lane:games;
  default direction-only; deadline 2026-12-12; awaiting)
- #5680 — GRIND rung-6 capstone clock: keep the 70s descent or bookend to 120s?
  (`waiting-jon`, lane:games; default keep 70s; deadline 2026-12-11; awaiting)

These three are slot a's (it holds 3 of 3 allowed open questions); nothing new was filed
this session. The warden's sweep takes the defaults past deadline.
