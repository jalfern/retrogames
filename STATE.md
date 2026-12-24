# forge lane a — 2026-12-24 session wrap (06:58Z start, 3h box; slot a / M3 Studio 1)

## Shipped this session
- **MYST scout round #27: three click gaps found and fixed (#10658,
  PR #10690 → 6a9a98e).** Played the island as a player on desktop
  (1280×720, real keys + mouse) and phone (390×844, real touch) — the beats
  rotations 25/26 skipped: the whole spine on real clicks (dock → cliff path →
  landing → palm illusion → stairs → tower door → belfry → the Mechanical
  flight → the cage), the switch panel from its own spot, the cave plates →
  door → cage chain, Channelwood's channels/wheel/observatory, and the
  endgame on both form factors. Seed 27 pinned, canonical 156-step route,
  real input only (no `action()` shortcuts). 0 pageerrors on every leg.
- **Gap 1 — the message band ate clicks.** The display-only bottom band
  (message + press/focus cue) owned the bottom ~52px; both mechRoom floor
  plates (`stepPlateD/E`) project into exactly that strip, and a probe found
  EVERY sample point of both plates hitting the band's DIV instead of the
  canvas. The plates → door → cage chain was keyboard-reachable but not by
  the #9859 point-and-click contract. **Fix:** the band wears
  `pointer-events-none`.
- **Gap 2 — the phone floating stick ate the left half.** The stick's
  full-height left-half zone (#4331 default) hung over the letterboxed
  strip: the dock's ring markers, the cliff path's markers and the beach's
  back path all project into the left half, and every tap there pinned the
  stick instead of clicking — against the game's own tap-first verb.
  **Fix:** pad default type is now the cross (`type: 'dpad'` on the #4331
  declaration, `supports: ['dpad','stick','full']`); stick + full stay one
  PAD-chip away. Redundant `secondAction` prop removed (VirtualControls
  resolves `secondActionProp || padButton(pad)` — the registry is the single
  source of truth).
- **Gap 3 — the phone ghost click.** Every tap that opened a panel also
  ghost-clicked the button under the finger: React flushes synchronously on
  pointerup (a discrete event), so the browser's tap-derived compatibility
  click (~15 ms later) hit-tested against the NEW DOM. The phone tour proved
  it on the star panel — all four dial clicks "landed" yet the puzzle never
  solved (the opening tap had already incremented dial 1); the event log
  showed the tap emitting `click` on a dial button (`firesTouch: true`, no
  pointer sequence). The same ghost click swaps the safe combo and flips
  switch toggles. **Fix:** the canvas cancels `touchstart` (one non-passive
  listener) — suppresses the whole compatibility mouse chain for
  canvas-originated touches; pointer events (drag cue, tap-to-commit) and
  panel-button taps are untouched. Verified both directions: canvas tap
  opens the panel with zero compat events and dials stay 0-0-0-0; a real
  finger tap on a dial button still increments it.
- **Both tours now reach the atrus ending on real input** (desktop 26 nodes
  / 0 pageerrors; phone 26 nodes / 0 pageerrors, star dials solve 2-4-3-1
  through real finger taps).
- **Gates:** `mystcheck` 1246 pass / 0 fail, `mystviewcheck` 113/113,
  `mysttapcheck` 18/18, `mystplay` 58/58 (one earlier run showed 56/58 —
  the known rocket-ride ~1 s timing margin, harness-side; clean rerun
  58/58), `npm run build` clean.

## Harness notes (advisory, not chased)
- The tour's gearChan scan miss (steps 108, both legs) is a **driver
  artifact, not unreachability**: a whole-canvas 3px pick census found 101
  exposed gearChan samples at one orientation and 68 at another with the red
  page present (592/605 after taking it) — the scan's box-clip / scale-timing
  missed a small mesh. Recorded in the PR body; the tour reached the ending
  regardless (the gear is an optional collectible). Filed as the polish
  pass's one honest item (#10698): the gear reads as decoration, not as a
  thing you can take.
- `mystplay` rocket-ride timing margin (round 26's note) flipped once more
  under load — same ruling: harness timing, noted, not a PR.
- Ruled out again on this leg, not gaps: phone rotate card (dismissible by
  design), DEV goto-hook stale message (harness-only), phone-dots law stale
  metric (filed separately). Driver-side non-gaps recorded for the next
  rotation: link-flight gates canvas clicks ~3 s (`probe().link`); solver
  lever steps assume the SWITCH PANEL already open.

## What's playable now
- `https://jalfern.com/retrogames/myst` — on a phone, tap anything on the
  island strip and it answers (the stick no longer owns the left half); open
  the star panel and the dials take exactly your taps (no phantom clicks);
  tap the mechRoom floor plates and they press. Desktop: the message band no
  longer eats the bottom of the screen.

## Open questions
- None. No `waiting-jon` issues filed this session.

DEPTH: lane=a work=#10658 peak=82361 compactions=7

## Next lane
- Fresh scouts on MYST have now covered: island, Mechanical, Channelwood,
  cave, Selenitic stones + terraces, Stoneship (dock/deck/observatory), the
  endgame (eight pages → white page → bind → Atrus's cabin → safe →
  Stoneship → both endings' approach), and both form factors end-to-end.
  The obvious remaining prey: the J'nanin / Age-of-Flight interiors under
  honest play, or rotate to another title per the ladder.