# STATE — 2026-12-15 ~12:20Z (FORGE slot d, M5 Studio 2, port 5182)

## Focus
The ladder moved on the game again: **TIDAL RUSH's blank horizon got a
shore (#7692) — shipped.** The warden ticked with an empty board and the
picker answered `SCOUT TIDAL RUSH` (#7294): the written list parsed to zero
gaps because four of its five bullets are shipped history without their
CLOSED markers (#7444 items 1-4 merged the day before) and the fifth — the
horizon — was real. The scout played the bay as a player would and shipped
the horizon's fix in the same session.

- **Shipped:** PR #7692, merged `25a5412` — `makeSky` in art.js: the nine
  ring domes carry seeded ridged relief (rim breathes in azimuth, flanks
  bump) with per-vertex rock/vegetation/sand tint and a treeline speckle;
  the beach arc gained `makeShore` — lighthouse on its rock point (slim,
  tallest thing on the skyline), pier off the beach, two huts behind it.
  Render-only: sim, sea table, gates untouched; tidalcheck 660/660, eslint 0,
  three scoped lints 0 errors, build green. Before/after attract frames:
  smooth placeholder domes -> ridge lines with a landmark against them.
- **Scout record + housekeeping in the same PR:** README look page (ART.md
  Rule 1) at the top; new scout section (horizon bullet CLOSED by #7689, one
  NEW bullet: the shore cluster reads as specks at racing distance); the four
  shipped bullets gained CLOSED (#7470/#7458/#7463/#7478); scout-log.json
  TidalRush entry rewritten (found: 1).
- **Scout legs:** attract, mode walk (RACE/BAY SERIES/TIME TRIAL), bay flip,
  squall run at rain=1, side-aimed desktop race leg to lap 3, driven 390×844
  phone leg (touch stick, 11.4 m/s) — zero page errors.
- **Filed after:** QA polish pass #7693 owns the one open bullet (shore
  cluster specks); no other lane holds Tidal Rush.

## STATE.md wrap checklist (read this block first, every session)
1. STATE.md counts a PR as shipped only after it is MERGED and the sha is on main.
2. Every number here is re-derived from `gh` + `git log` before writing, never copied.
3. A parked report folds into this file only after its PR merges.
4. A PR branch is never deleted while it still has an open PR.
5. Every `FORGE (d):` progress comment gets a `Done.` only after the thing it
   announced actually shipped.
6. This file is rewritten end to end each wrap (newest game first) and stays
   under 150 lines.

## Board (`gh pr list`, re-derived at wrap)
- **Open PRs at wrap:** {{OPENPRS}}
- **Ladder (top down, the one ladder):** open building — {{BUILDING}}; QA
  waiting — #7693 TIDAL RUSH polish (new), #7682 BIG LOOP, #7573 POE EX,
  #7486 LEAN MACHINE. **Contraband:** #7596 CONTRA, #7554 SQUADS stay
  untouchable.
- **Standing Jon questions (never wait):** #7524 PLATFORM resolver, #6995
  ZELDA AWAITING, #6833 grind-city timbre.

## Open questions
None filed this session (#605 — links only, questions never in this file).
Standing: #7524, #6995, #6833 — never wait on any of them.

## Recent ships (game first)
| PR | sha | slice |
|---|---|---|
| #7692 | `25a5412` | **TIDAL RUSH shore** (scout's top gap: ridged headlands + lighthouse/pier/huts) |
| #7688 | #7688 | ARMOR OPTIONAL slice 14 (slot c) |
| #7685 | #7685 | GRIND CITY lease card on phones |

DEPTH: lane=d work=#7689 peak=203922 compactions=0

## Numbers (re-derived at wrap)
- `git log origin/main --oneline | wc -l` → **5285** (tip `d3b162e`).
- `npm run tidalcheck` at `25a5412`: **660/660**.
- Merged on main since the last wrap: #7692 (this lane) plus the folds above.

## Harness & process (what this session proved)
- **A phantom kick is shipped history wearing a gap's clothes — twice over.**
  Four #7444 bullets sat unmarked a day after merging; the cure is the marker
  (#6989/#3813 law). And `parseGaps` **stops at the first `## Honest gaps`
  heading boundary**, so a README with several scout sections hides the later
  ones entirely — TidalRush's open horizon bullet was invisible to the picker
  on purpose-of-accident. Named in the README; left for the picker's owners
  (one-line fix: `break` -> `inSection = false`, but it moves every lane's
  board at once — not a mid-session change).
- **Gate judgement is a side, not a point:** aiming a pursuit driver at the
  buoy centre reads `side ≈ 0` and grazes every gate. The offset that works:
  target = gate + `want * margin * (-hz, hx)` — exactly `side = want` at
  abeam (sim.js judgeGate law).
- **One headless browser per leg:** the single-process shell died between
  legs (`newPage: Target page... closed`); leg 2 launched a fresh browser per
  leg and both ran clean. Synthetic TouchEvents DO drive VirtualControls'
  stick (the `preventDefault` passive-listener console error is noise).
- **The dev server serves the checkout it runs in:** scout legs ran against
  origin/main; the after shots against the worktree after a devstop/restart
  (port 5182, killed only by `scripts/devstop.sh`).
