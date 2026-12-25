# forge lane qa-gpu3090 — 2026-12-24 session (1h box)

## What shipped

**ARENA ARCHERY: the sub-`sm` phone HUD strip now holds one line (#10967 item
2), PR #11009, merged e1fbdd1.** CSS-only, measured in-browser before/after.

- The defect: at `text-xs` the seven strip chips need ~381px against 296px of
  row at 320w; flex shrank the text spans into stacked fragments ("P1" over
  "0", "first to" over "3", strip h=32 on a 568px phone).
- The fix: strip row `text-[9px] sm:text-xs` with the original `gap-1 sm:gap-3`
  (gap-1 was the sub-sm gap), arena pill `px-1 sm:px-2`. All `sm+` utilities
  resolve to exactly the old classes — the #4768 cabinet anchors ("first to 3",
  P1/BOT chips at 1280w) and the #10955 offset stack (strip 4.9rem+sat / pill
  7.4rem / toasts 10.75rem+11rem) are untouched; insets stay 0.75rem+safe-area.
  No text, wording, numbers, refs or offsets changed.
- Measured: one line at 320w (rowH 19.5, 18px slack over the 296px row) and at
  375w (73px slack); 3×-zoom shot shows all seven chips legible with 4px
  separation. 10px variants measured and rejected: `gap-0.5` fits but fuses the
  chips ("3" butts into "118s"); `gap-1` has zero slack and re-wraps via flex
  shrink — 9px buys the headroom while keeping the original chip gaps.

## Gates

- `archerycheck` 170/170.
- `lint:archery` 0 errors (3 pre-existing exhaustive-deps warnings).
- `archeryplay` 53/54 — the one FAIL is the #2565 stuck-arrow fletching pixel
  scan, **stash-bisected**: identical failure with identical receipt bytes
  (including angles) on the clean tree without this diff. Pre-existing on this
  base, advisory, not touched here.

## Open / next

- #10967 still has items 1, 3, 4, 5 open.
- The #2565 fletching scan FAIL is now reproducible on a clean tree at this
  base — whoever picks up #10967 next (or a nightly owner) should treat it as
  a live defect, not flake: receipt showed one seat-1 shaft with
  `{"owner":1,"cyan":1}` against `fletchOk` needing both owners' tints on every
  sampled cell.

DEPTH: lane=gpu3090 work=#10967 peak=49587 compactions=3

QA lane: done