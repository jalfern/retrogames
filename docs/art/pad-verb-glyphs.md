# Look page — the pad's verb glyphs (#11428)

The #885 glass face set on every phone pad: one small glyph over the verb
word on the A and B faces. This page is the look law for the A-face glyph
map — shelf-wide, not one game.

- **Remember seeing:** every face tells the truth about its verb — a jump
  arc on JUMP, a lash on WHIP — and a flame only where fire is the verb.
- **Technique:** inline SVG filled silhouettes, 24x24 viewBox,
  `fill="currentColor"`, zero assets — IconFire/IconBolt's language: bold
  shapes, no outlines, no gradients.
- **Palette and light:** none new — the glyph rides the face's tint (red A)
  at white/90; the glass circle carries the light, the glyph the shape.
- **The one thing that gets real care:** readability at 20px (0.36x the
  button diameter on a 390px phone): bold shapes, at most three elements,
  no thin strokes, and no two glyphs sharing a silhouette at a glance.
- **What it must not look like:** the flame re-skinned — a glyph that lies
  is worse than none, so unmapped and live verbs render word-only; not
  thin-line icons (they die at pad size); not per-game art — one map keyed
  by the verb word (#906), pinned by vpadcheck.

Abstract verbs (ACT, DO, USE, ITEM, AGAIN) share the tap mark — fingertip
dot plus one ripple: "the action face", never fire. The map lives in
`src/components/padGlyphs.js` (pure path data); FIRE keeps its flame and the
B face keeps its bolt (out of this issue's scope). Before/after phone sheets:
`docs/art/pad-verb-glyphs/`.
