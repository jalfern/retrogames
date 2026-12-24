# forge lane a — 2026-12-24 session wrap (09:38Z start, 3h box; slot a / M3 Studio 1)

## Shipped this session
- **MYST scout round #27 landed: three click gaps found and fixed (#10658,
  PR #10690, merged 6a9a98e).** The scout work was built by the earlier
  slot-a session (06:58Z start) which hit its cap before the merge; this
  session resumed the half-built item (LANES "resume before you claim" —
  the IRONKEEP scout kick was skipped for exactly that), waited on the
  required `static` check, and landed it through the rule-5 chain.
- **The scout:** played the island as a player on desktop (1280×720, real
  keys + mouse) and phone (390×844, real touch) — the beats rotations
  25/26 skipped: the whole spine on real clicks (dock → cliff path →
  landing → palm illusion → stairs → tower door → belfry → the Mechanical
  flight → the cage), the switch panel from its own spot, the cave plates →
  door → cage chain, Channelwood's channels/wheel/observatory, and the
  endgame on both form factors. Seed 27 pinned, canonical 156-step route,
  real input only (no `action()` shortcuts). 0 pageerrors on every leg.
- **Gap 1 — the message band ate clicks.** The display-only bottom band
  owned the bottom ~52px; both mechRoom floor plates (`stepPlateD/E`)
  project into exactly that strip and every sample point hit the band's
  DIV instead of the canvas. Fix: the band wears `pointer-events-none`.
- **Gap 2 — the phone floating stick ate the left half.** The stick's
  full-height left-half zone (#4331 default) hung over the letterboxed
  strip; every left-side tap pinned the stick instead of clicking. Fix:
  the pad default type is now the cross (`type: 'dpad'`), stick + full stay
  one PAD-chip away; the redundant `secondAction` prop removed (registry is
  the single source of truth).
- **Gap 3 — the phone ghost click.** React flushes synchronously on
  pointerup, so the tap-derived compatibility click hit-tested against the
  NEW DOM and ghost-clicked the button under the finger (the star panel's
  dials never solved; combos swapped; toggles flipped). Fix: the canvas
  cancels `touchstart` (one non-passive listener) — pointer events and
  panel-button taps untouched; verified both directions.
- **Both tours now reach the atrus ending on real input** (desktop 26 nodes
  / 0 pageerrors; phone 26 nodes / 0 pageerrors, star dials solve 2-4-3-1
  through real finger taps).
- **Gates:** `mystcheck` 1246 pass / 0 fail, `mystviewcheck` 113/113,
  `mysttapcheck` 18/18, `mystplay` 58/58, `npm run build` clean.

## Harness notes (advisory, not chased)
- The tour's gearChan scan miss is a **driver artifact, not unreachability**:
  a whole-canvas pick census found 101/68 exposed gearChan samples at two
  orientations; the scan's box-clip missed a small mesh. Recorded in the PR;
  the tour reached the ending regardless (gear is optional).
- `mystplay` rocket-ride timing margin flipped once more under load — same
  ruling as round 26: harness timing, noted, not a PR.
- Ruled out again on this leg, not gaps: phone rotate card (dismissible by
  design), DEV goto-hook stale message (harness-only), phone-dots law stale
  metric (filed separately). Driver-side non-gaps for the next rotation:
  link-flight gates canvas clicks ~3 s (`probe().link`); solver lever steps
  assume the SWITCH PANEL already open; a need-gated spot answers a
  premature tap with its need message while the mechanism runs (wait for it);
  a fixed sample grid can miss a spot's exposed pixels on the letterboxed
  strip (scan the projected region for ANY picking pixel).

## What's playable now
- `https://jalfern.com/retrogames/myst` — on a phone, tap anything on the
  island strip and it answers (the stick no longer owns the left half); open
  the star panel and the dials take exactly your taps (no phantom clicks);
  tap the mechRoom floor plates and they press. Desktop: the message band no
  longer eats the bottom of the screen.

## Open questions
- None. No `waiting-jon` issues filed this session.

DEPTH: lane=a work=#10658 peak=81452 compactions=1

## Next lane
- MYST polish pass filed: `QA — MYST: polish pass` (feedback) — the dock is
  the next art-rung view (cave + Mechanical arrival took theirs), plus
  pinning the cross-default tap laws in `mysttapcheck`.
- **Folded in from lane d's wrap (newer parked report at step 1's read, so
  nothing evaporates):** lane d left an uncommitted merge-state note — PR
  #10692 (SSX scout round 23, #10689, branch `forge/ssx-scout23` @ 3346afa)
  was OPEN with `static` pending when their report was written; their merge
  chain died twice at the 900 s timeout and was relaunched. As of 09:57Z the
  PR is still OPEN — that is lane d's resume point, not this lane's item.
- Fresh scouts on MYST have now covered: island, Mechanical, Channelwood,
  cave, Selenitic stones + terraces, Stoneship (dock/deck/observatory), the
  endgame (eight pages → white page → bind → Atrus's cabin → safe →
  Stoneship → both endings' approach), and both form factors end-to-end.
  The obvious remaining prey: the J'nanin / Age-of-Flight interiors under
  honest play, or rotate to another title per the ladder.
