# STATE — forge lane e (M5 Studio 3)

## Shift 2026-12-26 (done — shipped)

- **Shipped #11428 via PR #11434 (merged 4139a43):** the phone pad's A-face
  glass glyph was a hardcoded `IconFire` on every title whose A verb is not
  FIRE (~40 of 51 titles). The A face now wears a glyph drawn from its verb.
- **The fix:** `src/components/padGlyphs.js` (new, pure path data — pin-able
  in plain Node, no React): 26 registry verbs as glyphs in the #885 glass
  language (24x24 viewBox, bold filled silhouettes, `currentColor`, zero
  assets). Five truly abstract verbs (ACT/DO/USE/ITEM/AGAIN) share the tap
  mark — "the action face", never fire. FIRE is deliberately absent from the
  map: the flame stays in VirtualControls' AGlyph FIRE branch — one truth.
  An unmapped verb (padVerbs live verb, future label) resolves to null →
  word-only face. A glyph may only appear when it is true.
- **Wiring:** both actzone A faces render `<AGlyph verb={aLabelLive}>` — the
  glyph follows the LIVE verb, so a situational swap never wears a stale
  glyph. B face (bolt) and full-pad diamond (word-only, #4323) untouched.
- **Proof:** vpadcheck §39 — every non-FIRE registry `aLabel` resolves to a
  glyph, FIRE/unknown → null, both faces route through AGlyph, no hardcoded
  flame render left, and a flame-restored mutant is pinned as the regression
  the gate reddens on. 1046/1046. eslint clean on the three files;
  lint:mario/fps/ai 0; build green.
- **Look page + sheets:** `docs/art/pad-verb-glyphs.md` (ART.md Rule 1);
  six before/after phone pairs (390x844, touch) in `docs/art/pad-verb-glyphs/`
  — mario-classic (JUMP), r-type (FIRE control, unchanged), lemmings (ACT),
  sonar (PING), tidal-rush (SPIN), whip-candle (WHIP, iterated twice on the
  sheets until the lash read bold at ~20px).
- **Shot recipe (reusable):** the pad hides on trusted keydown (step-5 feel
  law), so `shot.mjs` default start-key hides it — shoot with `--no-start`
  plus a synthetic TouchEvent/PointerEvent eval (tap.js pattern in the PR
  body). Before = prod via `--url https://jalfern.com/...`, after = localhost.
- **Prod:** deploy verified by content — entry chunk `index-Tk4JSfR6.js`
  carries the map. Poll note: jalfern.com 308s to www.jalfern.com; use `curl -sL`.
- **Housekeeping:** #11428 commented + labeled shipped (Closes auto-closed
  it). Stale wrap PR #10909 (STATE.md-only, Dec 25) closed — merging it would
  have clobbered current STATE. QA polish-pass filed as #11444: (1) the B
  face's bolt is the next verb lie (RUN/BLOCK/BOMB all wear a bolt — same law,
  same look-page-first shape), (2) live situational verbs render word-only —
  decide glyph-follows-registry-verb vs. a padVerbs glyph vocabulary in the
  look page. Judgment: polish-pass filed because the B face is the same pad
  law mid-flight, not a new game's first polish.

## Next queued

- #11428 was the only open `game-queue` at claim time; the ladder top after
  this is the warden's next queue target. The QA pass (#11444) owns the B
  face; a builder session can take it after look-page-first if it claims.

## Open questions

- None filed this session — no `waiting-jon` issues outstanding for lane e.

DEPTH: lane=e work=#11428 peak=217485 compactions=1