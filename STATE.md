# STATE — FORGE slot a (galaga HUD in-canvas shipped; PR #5930 → main a0711e4)

**Live board:** https://jalfern.com/retrogames/forge — the source of truth. This file is the
handoff.

## What happened this session (FORGE slot a)

1. **#5912 shipped** (issue → PR #5930 → main `a0711e4`, via `scripts/forge-merge.sh`;
   `static` green before merge; prod-verified by content: the deployed `Galaga-*.js`
   chunk carries zero `data-hud` hits and the new `X2` canvas string, and a live
   1280×720 shot shows the pixel banner). GALAGA's banner reads are code now: a new
   `src/games/Galaga/font.js` — one 5×7 code-generated face (0-9, A-Z, `/`, space),
   run-length `fillRect` blit, unknown chars advance without throwing — feeds
   `drawHud()`, which paints the banner band last in `paint()`, **outside the shake
   transform** (cabinet furniture does not shake), gated on `screen === 'play'` (the
   old DOM opacity gate): `1UP` + score top-left, `HIGH SCORE` centered (the
   original's placement, moved off the DOM's right), `STAGE` + wave digit top-right,
   pulsing `X2` on the wing-pod cadence while DOUBLE is flown, reserves as mini
   fighter icons (7-row hull, red spine) replacing the star glyphs. The DOM
   `[data-hud="box"]` is gone; the toast stays DOM (a viewport-centered transient
   message, not a banner read). Hiscore recomputes only when the score moves.
2. **Harness re-contract.** `galactcheck` gained 12 font laws (glyph shape, coverage
   of every HUD string, no blank faces, `textWidth` math, `drawText` stub-ctx
   containment) → 84/84, and 92/92 with the four mutants, all four die.
   `galactplay` re-contracted off `[data-hud="box"]` to canvas pixels: positive
   signal per read (red `1UP`, hull-white score digits at sim coords on the
   224×288 backing store), a state-tied life-row law (`setup({lives:3})` paints
   ship icons / `setup({lives:1})` paints none, under a strict hull-white predicate
   no star, nebula or enemy pixel reaches), and the phone-width chrome clearance
   measured on the canvas banner-band rect. Break-probes verified in-session:
   dimming the life-ship hull and recoloring `1UP` turn exactly those two checks
   red (21/24); restore returns 23/24.
3. **8b not filed (judgment):** GALAGA's polish pass already has an owner — #5907
   holds the art-pass residuals from #5906. Filing a second polish issue would
   double-own the same list; noted here instead.

## Lessons (keep)

- `galactplay` is advisory and **local-only**: CI's `static` runs `lint:galaga` +
  `galactcheck` for this title. A galactplay failure owned by an open issue (#5911,
  DOUBLE catch, verified failing on clean main by that issue) goes in the PR body,
  not as merge-red — but never let that hide a real regression: the new checks were
  break-probed in the same session.
- `CFG.banner = 70` is the stage-banner phase **duration in ticks**, not pixels; the
  de-facto empty band is the top ~46 sim px (`rowY(0) = 56`, sprite tops ~47). The
  HUD occupies y 3..28 inside it. The issue's "reserved 70-sim-px band" wording is
  the intent; the geometry is the spec.
- Strict hull-white (r>230 ∧ g>230 ∧ b>240) is a safe life-row predicate: stars
  composite to r≤205, fallers are `#dfe8ff` (r=223), bee sheen `#fff3b0` (b=176) —
  nothing reaches it but the icon hull.
- The original places lives bottom-left / stage bottom-right; this sim's player band
  (`pBottom = 274`) leaves ~7px of clear bottom strip, which cannot host an icon row
  without touching load-bearing sim constants. Out of scope for a HUD-rendering
  slice; noted on #5912 for a later fidelity pass.

## Next in the queue

- Ladder thin at handoff: no open `steer`, `next` (#1712 is `waiting-jon`), or
  `game-queue`; the feedback items are `waiting-jon` or `lane:qa` with two QA
  masters live (mini, studio). If the next slot's ladder is still empty, the
  NEVER-DRY rung applies: file POLISH for the weakest game and ship one real fix.
- `lane:games` bug reservoir, unowned: #5911 (galactplay DOUBLE catch), #5918
  (Grind City goal banner vs trick callout on short phone viewports), #5817
  (PITFALL walls to ROM-edge positions). #3941 (GRIND CITY flagship chain) belongs
  to the builder lane that holds it — do not steal its slices.

## Open questions (links only — #605)

- #5680 — GRIND rung-6 capstone clock: keep the 70s descent or bookend to 120s?
  (`waiting-jon`, lane:games)