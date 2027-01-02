# Look page — the pad's verb glyphs (#11428, #11444)

The #885 glass face set on every phone pad: one small glyph over the verb
word on the A and B faces. This page is the look law for the verb-glyph
map — shelf-wide, not one game.

- **Remember seeing:** every face tells the truth about its verb — a jump
  arc on JUMP, a lash on WHIP — and a flame only where fire is the verb.
- **Technique:** inline SVG filled silhouettes, 24x24 viewBox,
  `fill="currentColor"`, zero assets — IconFire's language: bold
  shapes, no outlines, no gradients.
- **Palette and light:** none new — the glyph rides the face's tint (red A,
  orange B) at white/90; the glass circle carries the light, the glyph the
  shape.
- **The one thing that gets real care:** readability at 20px (0.36x the
  button diameter on a 390px phone): bold shapes, at most three elements,
  no thin strokes, and no two glyphs sharing a silhouette at a glance.
- **What it must not look like:** the flame re-skinned — a glyph that lies
  is worse than none, so unmapped verbs render word-only; not
  thin-line icons (they die at pad size); not per-game art — one map keyed
  by the verb word (#906), pinned by vpadcheck.

## The B face (#11444): the bolt is retired

The bolt was a placeholder for "an action face", not a verb — it lied on
every B word but the few it happens to fit (RUN, BLOCK, BOMB, DRIFT, POD,
NUDGE all wore it). Under this law a placeholder is exactly what may not
ship: **the B face now wears the same `VerbGlyph` as the A face** — the
glyph of the word it renders, word-only when the word has no honest shape.
FIRE on a B face (a declared `secondAction: FIRE`) wears the flame, same
as on A: one truth for one word. The facediamond skin stays word-only on
both faces — it never carried icons, and word-only is honest.

## The live-verb rule

The glyph follows the LIVE verb — the same word the face renders
(`padVerbs` situational verb if the game publishes one, else the registry
label). A glyph keyed to the registry verb while the word says GRIND is a
contradiction, so the map is keyed to the live word:

- Known situational verbs get glyphs when their shape is honest (GRAB's
  claw rides GrindCity's air moment).
- Publishers that emit words no fixed map can hold — TenDeep's battle
  spells are named by spell, not verb — resolve to null and render
  word-only. The law working is the set being incomplete, not a bug.
- Words with no honest drawn shape stay word-only until a shape earns
  one: letters and symbols (K, X, ↺, ✦, ⚔) already ARE the word — a
  drawn letter under the same letter is redundancy, and a drawn symbol is
  a font war.

## Synonyms share one shape

The tap mark serves the action family (ACT, DO, USE, ITEM, AGAIN, and POST
— #12766, the colony's commit tap: the face that posts the selected job); the
check serves the promise (✓, CONFIRM, and ADMIT — #13311: the booth's yes is
the same promise); the loop arrow serves the turning
family (ROT, ROTATE, TURN R — and CCW, #13128: the loop is already drawn
counter-clockwise and CCW is the name of that motion, so word and shape
agree on direction); the wing sweeps serve the sustained-lift family
(THRUST, and FLAP — #13317 item 5: Joust's wing-beat IS the lift THRUST
already draws, one meaning, one silhouette); the projectile serves both spellings of throwing
(THROW, TOSS); the speed chevrons serve the accelerate family (BOOST,
FAST, SPEED, and GAS — #13222: OutRun's throttle is the accelerate family,
so the chevrons serve it); the rising arc serves the leap family (JUMP, HOP — #11684:
a hop leaves the ground like a jump, the word carries the scale). Synonyms
sharing a silhouette is one shape for one meaning — the no-shared-silhouette
rule is about two DIFFERENT meanings.

## The C chip (#13128)

The pad bar's thirdAction chip is a face like any other: its live label
routes through the same AGlyph, so the shelf's mapped chips (THROW, PUNCH,
BOMB — and CCW via the loop arrow) carry their glyphs and the rest stay
word-only. The law reaches the bar, not just the actzone. The phosphor chip
(PONG) keeps its contrast contract: held, the amber ground carries a black
glyph with its black word; at rest, white on black glass like every other
face.

## The shelf (#11444 batch)

New this pass, all B-face vocabulary: the bomb (body, fuse, spark), the
shield (BLOCK), the claw (GRAB), the boot (KICK), the wrench (TOOL), the
drop-into-tray (DROP), the twin chevrons (BOOST/FAST/SPEED), the running
shoe with motion lines (RUN). Everything else on the B faces — BUB, BST,
CANCEL, EAT, FLAG, GEAR, HOLD, HYPERSPACE, LIFT, MSL, PAGE, PICK, POD,
PUMP, PULL (already mapped), RISE, SELECT, TAKE, TOOL (mapped), UNDO, UV,
ZOOM, and every letter/symbol — renders word-only. The map lives in
`src/components/padGlyphs.js` (pure path data); FIRE keeps its flame in
VirtualControls.

## The shelf (#12060)

THRUST wears wings — the bee's body capsule flanked by two wing sweeps, the
shape of hold-to-fly. It is not BOOST's twin chevrons (speed) and not JUMP's
arc+arrowhead (one rise): wings are sustained lift, and no two glyphs on the
shelf share a silhouette at a glance.