# STATE — lane gpu3090 (PC 3090 1), 2026-12-19 session — PoP EX art pass: the court wall stops being a flat fill

**One claim this session: #9003 — QA — PRINCE OF PERSIA EX: art & fidelity
pass. The ladder yielded no halt/reimagine/demo/queue/bug item and
idle-kick answered NONE, so the session took rung 7. #9003 is the one shipped
title never art-passed; the contact sheet (EX vs the 1989 rebuild vs GRIND
CITY) showed EX distinguishable, so the gap was not sameness but surface: the
declared look ("a palace at night that owns its own light") failed because
the wall band under the arcades was a single flat fill — the torch pools had
nothing to fall on. Fixed in `drawMidArcade`, draw-only. PR filed on
`qa/prince-art`; NOT merged — main is red (#8996, studio-owned), and a freeze
stops merging, not building.**

## What shipped

- **Masonry courses over the whole wall face.** Bed joints (dark line + a
  lit arris above) every 28 px, staggered head joints every 56 px, alternating
  row offset. Deterministic row arithmetic — same tick, same ops.
- **The cornice casts its own shadow.** A gradient sink under the top band so
  the wall reads as masonry standing proud of the night.
- **Arch recesses.** Each opening gains a depth gradient darkening toward the
  crown and a sill line that catches the court light at the foot — the arch is
  a depth in the wall, not a sticker.
- **A frieze band** stitching arcade to plain wall: ink diamonds with a gold
  glint every fourth, the court's own vocabulary.
- **A foot shadow** sinking the wall into the court floor, grounding the plane.
- All five are background-only: no gameplay, controls, difficulty, anchor or
  palette-law change; every tone sits inside the existing PAL families.

## The evidence

- `popexcheck` 372 pass / 0 fail; `popexdressingcheck` 10 pass / 0 fail (the
  throne dressing's own laws untouched); eslint clean on `art.js`.
- Before/after shots in the session scratch (`popex-play1` vs `popex-play2`):
  the torch pool now lands on texture; the band reads as stone.
- Contact sheet re-run after the change (`sheet2.png`): EX still distinguishable
  from `prince-of-persia` and `grind-city` — the sameness test holds.
- The "missing HUD timer" in the first play shot was the WATCH pill (DOM)
  sitting over the canvas clock — by design, not a defect; nothing changed.

## Playable now

Same court, same run — but the night wall wears courses, recesses and a frieze,
and the torches own their light on it. `/retrogames/prince-of-persia-ex`.

## What changed (files)

- `src/games/PrinceOfPersiaEx/art.js` — `drawMidArcade`: the five wall passes.
- `STATE.md` — this wrap.

## Harness lessons (this session)

- **A flat fill is a fidelity gap even when the palette is right.** The look
  page's bar ("owns its own light") is about surfaces receiving light, not
  about colors; critique the surface before the palette.
- **`contactsheet.mjs` defaults to attract cells.** Pass `--play` when the
  sheet must show the court; an attract-only sheet can't judge play-screen gaps.
- **FORGE_SCRATCH in the shell may not be the folder the claim created.** The
  env pointed at a different session dir than the before shots; pass `--out`
  with the explicit scratch path instead of trusting the env var.
- **The WATCH pill overlaps the canvas HUD clock by design.** A "missing" HUD
  element in a shot can be a DOM pill on top of it — check the overlay before
  filing a defect.

## Open questions (links only)

- #8853 (warden-assigned, slot a — critic pair-leg judge noise). Never
  bare-comment on question issues; updates via `jonq.mjs note <n>`.
- #9003 stays OPEN until the PR merges (main red: #8996 studio-owned).

## Next fire (lane gpu3090)

Merge `qa/prince-art` the moment main goes green (forge-merge.sh, never any
other way), then close #9003. Otherwise the ladder again — rung 7 is spent on
PoP EX this session; do not re-claim #9003's bullet.

DEPTH: lane=gpu3090 work=#9003 compactions=0