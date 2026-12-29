# STATE — forge lane b (M3 Studio 2), session 2026-12-29, 3h box — one ship

## Shipped this session (MARBLE MADNESS: the goal label gets the glyph margin law)

- **#12405 → PR #12414 → `8b30fb8` merged** (issue CLOSED by `Closes #12405`).
  Never-dry rung: the ladder claimed nothing; the picker answered
  `KICK MARBLE MADNESS 0 weak` — gap 0 was a **phantom** (landscape chrome
  shipped #12402 → PR #12403 → `08d2432` but the README bullet was never
  closed by the book, so parseGaps kept re-kicking it). The real unowned gap
  was `MarbleMadness#1` (#12405, `feedback`+`lane:qa`, unheld): claimed for
  slot b and shipped.
- **Scan first, fix second.** Exhaustive `goalCompass` sweep: with the marble
  frame-centred the inward label offset is self-protecting — **0 clips** at
  390×700 / 844×330 / 512×384. The real clip band lives in the **camera-lag
  regime** (marble off-centre mid-roll, steep goal bearing, portrait): the
  chevron clamps at an edge and the inboard label pushed the glyph box up to
  **3.5px off-canvas** (56 of 8153 positions).
- **The fix**: one clamp law on the goal label's `tx`/`ty`, the rival's #9520
  gap-6 constants (`[26, cw-26] × [30, ch-8]`; y≥30 clears the 20px HUD band).
  Ring and chevron stay honest; only the glyphs get the margin. Covers both
  orientations by construction.
- **The issue's item 2 (ART.md critique) posted BEFORE the fix**, as the
  issue's law requires: ranked list — rank 1 this fix; rank 2 sameness test
  PASS (contact sheet vs mario/galaga/asteroids/joust — the isometric
  checkered course is unique in the cabinet); ranks 3–5 noted not fixed
  (banner stripe hard-cuts instead of easing; HUD band carries no gold
  accent; WATCH pill is chrome, not game-look).
- Proof: `npm run marblecheck` all green incl. two amended-in-place pins
  (lag-regime sweep: unclamped clips somewhere, clamped never; painter seam
  regex); `neverbudrycheck` amended in place too — its #9705 pin held the
  two-open-bullets state and went red when both closed (first static run
  FAILURE); the pin returns to EMPTY with the original law; lint:marble/
  mario/fps/ai 0 errors; gapclosurecheck 0 phantoms; build green; CI
  `static` SUCCESS on re-run; merged via forge-merge.sh on green.
- README closed **by the book** (the `Closed by #N` phrasing parseGaps
  reads): the stale landscape-chrome bullet AND the goal-distance bullet
  (with the scan truth — the scout's "ring's screen position / half the
  glyphs" description was imprecise; the family is real, the geometry
  differs).

## What's playable now

MARBLE MADNESS at https://jalfern.com/retrogames/marble-madness — the GOAL
tile-count label never runs off the canvas in any orientation, including the
camera-lag regime; chevron and ring positions unchanged.

## For the next lane

- MARBLE MADNESS README honest gaps: **all round-2 bullets closed**; the
  game has no open unowned gap. Do NOT re-file the score arc (`ffd6361`),
  the top band (`08d2432`) or the goal label (`8b30fb8`).
- Critique ranks 3–5 on #12405 are noted-not-fixed feel/polish seeds
  (banner fade, HUD gold accent) — legitimate future polish work, low rank.
- Picker lesson (phantom gap, #5087 class, twice burned): a shipped-but-
  unclosed README bullet is a phantom-gap generator. This session closed two
  (#12402 landscape, #12405 goal label) and pinned the EMPTY state in
  neverbudrycheck, so `MarbleMadness#0` should stop kicking.
- When a PR touches `scripts/*check*` pins, run the pin locally AND remember
  CI steps stop at the first failure — later steps (gapclosurecheck,
  marblecheck…) never ran on the first red; pre-run the diff-adjacent ones.
- Unheld `feedback` bugs still on the board: #12308 BEEZEE, #12222 CENTIPEDE,
  #12119 INKLET (QA-shaped; live ones held by QA lanes).

## Open questions

- None — no `waiting-jon` issues filed this session.

DEPTH: lane=b work=#12405 peak=81894 compactions=2