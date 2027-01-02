// #11428 — the pad's verb glyphs: one glyph per registry verb, in the
// #885 glass language (bold filled silhouettes, 24x24 viewBox, currentColor —
// the IconFire family: no outlines, no gradients, zero assets).
//
// The law (vpadcheck-pinned, #11428 + #11444): a face wears the shape of its
// LIVE verb, never a shape it did not earn. FIRE is deliberately NOT here —
// the flame lives in VirtualControls (IconFire) and glyphPathsFor('FIRE') is
// null by design. An unmapped verb (a live situational verb from padVerbs, a
// future label) also resolves to null: the face goes word-only rather than
// lie. A glyph may only appear when it is true. #11444 extended the law to
// the B face: it wore a hardcoded bolt whatever the verb said — RUN, BLOCK,
// BOMB, DRIFT, POD, NUDGE all wore one — and a padVerbs swap left the bolt
// sitting on the wrong word. The B face now routes through the same AGlyph
// on its live label and the bolt is gone. Synonyms share one shape (TOSS
// throws like THROW; FAST/SPEED boost like BOOST): the shelf grows by law,
// not by copies.
//
// Pure data (no React, no DOM) so the harness can pin the whole shelf in
// plain Node. Readability is the bar: the glyph renders at 0.36x the button
// diameter (~20px on a phone) — bold shapes, at most three visual elements,
// no thin strokes, no two glyphs sharing a silhouette at a glance
// (docs/art/pad-verb-glyphs.md).

// The tap mark — abstract verbs (ACT, DO, USE, ITEM, AGAIN): a fingertip dot
// plus one ripple. It says "the action face" without claiming fire.
const TAP = [
    'M5.5 9 Q12 2.5 18.5 9 L16.3 11.2 Q12 7 7.7 11.2 Z',
    'M12 12.6 A3.4 3.4 0 1 1 12 19.4 A3.4 3.4 0 1 1 12 12.6 Z',
]

// The check — CONFIRM and the ✓ verb: the same promise, drawn once.
const CHECK = [
    'M9 16.17 L4.83 12 L3.41 13.41 L9 19 L21 7 L19.59 5.59 Z',
]

export const VERB_GLYPH_PATHS = {
    // — concrete verbs: the shape of what the button does —
    // a rising arc band with an arrowhead at the end of the trajectory
    JUMP: [
        'M3 19 Q3 5 17 5 L17 9 Q7 9 7 19 Z',
        'M16 1.5 L23 6 L16 10.5 Z',
    ],
    // start / advance: the play triangle
    GO: ['M8 4 L20 12 L8 20 Z'],
    // the bee's own lift (#12060 THRUST): body capsule flanked by two wing
    // sweeps — the shape of hold-to-fly. Distinct from BOOST's twin chevrons
    // (speed) and JUMP's arc+arrowhead (one rise): wings are sustained lift.
    THRUST: [
        'M12 3.2 A2.8 2.8 0 0 1 14.8 6 V18 A2.8 2.8 0 0 1 9.2 18 V6 A2.8 2.8 0 0 1 12 3.2 Z',
        'M9.6 8 Q4.5 4.5 2.2 7.2 Q3.4 11.6 9.4 11.8 Z',
        'M14.4 8 Q19.5 4.5 21.8 7.2 Q20.6 11.6 14.6 11.8 Z',
    ],
    // the tile lets go: two skid marks curving away
    DRIFT: [
        'M2 14.5 Q9.5 6.5 21 7.5 L20.6 11.5 Q11 10.5 5.6 17.5 Z',
        'M12 20 Q16.5 15.8 22 16.8 L21.6 20 Q17 19.4 14.4 22.4 Z',
    ],
    // the jab lands: a four-point impact burst
    PUNCH: ['M12 1.5 L14.9 9.1 L22.5 12 L14.9 14.9 L12 22.5 L9.1 14.9 L1.5 12 L9.1 9.1 Z'],
    // the sword: blade, crossguard, grip and pommel (grip+pommel one path)
    STRIKE: [
        'M10.3 2.5 H13.7 V12.8 L12 15.6 L10.3 12.8 Z',
        'M6.8 13.6 H17.2 V16.2 H6.8 Z',
        'M10.7 16.2 H13.3 V20.2 H10.7 Z M12 19.8 A1.8 1.8 0 1 1 12 23.4 A1.8 1.8 0 1 1 12 19.8 Z',
    ],
    // the projectile: a ball with its arc trail behind it
    THROW: [
        'M17.5 3.5 A3.2 3.2 0 1 1 17.5 9.9 A3.2 3.2 0 1 1 17.5 3.5 Z',
        'M3 19.5 Q5.5 11.5 13 8.8 L14.3 12.4 Q8.5 14.6 6.4 20.8 Z',
    ],
    // the lash: a bold tapering crescent with a crack-spark at the tip
    WHIP: [
        'M2.5 20 Q11.5 17.5 18 4 L22.5 6 Q16.5 18.5 6.5 24 Z',
        'M19.5 0.5 L21.3 3.3 L24 4.6 L21.3 5.9 L19.5 8.7 L17.7 5.9 L15 4.6 L17.7 3.3 Z',
    ],
    // the winch motor: a crank drum with its handle and knob
    WINCH: [
        'M9.5 7.3 A5.7 5.7 0 1 1 9.5 18.7 A5.7 5.7 0 1 1 9.5 7.3 Z',
        'M12.9 8.1 L18.9 4.6 L20.4 7.1 L14.4 10.6 Z',
        'M19.7 2.6 A2.1 2.1 0 1 1 19.7 6.8 A2.1 2.1 0 1 1 19.7 2.6 Z',
    ],
    // the plunger: knob, shaft, cup
    PULL: [
        'M12 2.2 A2.7 2.7 0 1 1 12 7.6 A2.7 2.7 0 1 1 12 2.2 Z',
        'M10.8 7.6 H13.2 V13.8 H10.8 Z',
        'M7 13.8 H17 L15.3 19.8 Q12 21.4 8.7 19.8 Z',
    ],
    // the handbrake (#11980): quadrant boot at the base, the lever leaning
    // back from it, the knob on top — pulled up and back, never pushed down;
    // the plunger above is a different meaning (a drop-cup), so it earns its
    // own silhouette (#11444: one shape per meaning)
    HANDBRAKE: [
        'M5.6 18.6 Q12 15.4 18.4 18.6 L18.4 21.4 H5.6 Z',
        'M10.6 12.6 L14.2 4.6 L16.1 5.5 L12.5 13.5 Z',
        'M15.2 2.4 A2.7 2.7 0 1 1 15.2 7.8 A2.7 2.7 0 1 1 15.2 2.4 Z',
    ],
    // the sonar: a contact dot inside one expanding ring
    PING: [
        'M12 10.7 A2.3 2.3 0 1 1 12 15.3 A2.3 2.3 0 1 1 12 10.7 Z',
        'M12 7 A6 6 0 1 1 12 19 A6 6 0 1 1 12 7 Z M12 8.5 A4.5 4.5 0 1 0 12 17.5 A4.5 4.5 0 1 0 12 8.5 Z',
    ],
    // the board: a kicked-end deck over two wheels
    OLLIE: [
        'M2.5 12.5 Q2.5 10.2 5.2 10.6 L18.8 10.6 Q21.5 10.2 21.5 12.5 Q21.5 14.6 18.8 14.4 L5.2 14.4 Q2.5 14.6 2.5 12.5 Z',
        'M7 16.6 A2 2 0 1 1 7 20.6 A2 2 0 1 1 7 16.6 Z',
        'M17 16.6 A2 2 0 1 1 17 20.6 A2 2 0 1 1 17 16.6 Z',
    ],
    // the moongate: an arch ring on its legs
    GATE: ['M5 21.5 V11 A7 7 0 0 1 19 11 V21.5 H15.5 V11 A3.5 3.5 0 0 0 8.5 11 V21.5 Z'],
    // the drawn bow: limb, string and a nocked arrow aimed right
    DRAW: [
        'M9.5 2.5 Q3 12 9.5 21.5 L12.2 21.5 Q6.6 12 12.2 2.5 Z',
        'M10.9 3.5 H12.1 V20.5 H10.9 Z',
        'M11.5 11.1 H17.8 V13.1 H11.5 Z M17.8 9 L23 12.1 L17.8 15.2 Z',
    ],
    // the shovel: T-grip over shaft and blade
    DIG: [
        'M8.5 2.5 H15.5 V5.1 H8.5 Z',
        'M10.9 5.1 H13.1 V13.5 H10.9 Z M7.9 13.5 H16.1 L15 19.6 Q12 22.2 9 19.6 Z',
    ],
    // the sprout: a stem with two leaves — the garden's own plant verb (#12067)
    PLANT: [
        'M11.3 21.5 V9.5 H12.7 V21.5 Z',
        'M11.3 14.8 Q4 15 3.2 7.8 Q10.6 8.2 11.3 14.8 Z',
        'M12.7 12.8 Q20 13 20.8 5.8 Q13.4 6.2 12.7 12.8 Z',
    ],
    // the hose opens: a water drop
    SOAK: ['M12 2.5 Q17.6 10.2 17.6 14.6 A5.6 5.6 0 0 1 6.4 14.6 Q6.4 10.2 12 2.5 Z'],
    // the bike: two wheel rings around one frame triangle
    RIDE: [
        'M6 13 A3.8 3.8 0 1 1 6 20.6 A3.8 3.8 0 1 1 6 13 Z M6 14.5 A2.3 2.3 0 1 0 6 19.1 A2.3 2.3 0 1 0 6 14.5 Z',
        'M18 13 A3.8 3.8 0 1 1 18 20.6 A3.8 3.8 0 1 1 18 13 Z M18 14.5 A2.3 2.3 0 1 0 18 19.1 A2.3 2.3 0 1 0 18 14.5 Z',
        'M6 16.8 L11 9.5 L18 16.8 Z M7.9 15.9 L11 11.4 L16.1 15.9 Z',
    ],
    // the corner: an elbow arrow bending down
    TURN: [
        'M3 7.5 H15.5 V16.5 H12.5 V10.5 H3 Z',
        'M9.5 16.5 H18.5 L14 22.5 Z',
    ],
    // the full turn: a loop arrow with its head at the gap
    ROTATE: [
        'M12 3.5 A8.5 8.5 0 1 0 20.5 12 L17.5 12 A5.5 5.5 0 1 1 12 6.5 Z',
        'M20.5 5 L24 12.5 L17 12.5 Z',
    ],
    // the pirouette: two comma blades a half-turn apart
    SPIN: [
        'M12 3.8 Q18.8 3.8 18.8 10.6 Q18.8 14.4 15 15.6 Q17.6 10.8 12 9.2 Z',
        'M12 20.2 Q5.2 20.2 5.2 13.4 Q5.2 9.6 9 8.4 Q6.4 13.2 12 14.8 Z',
    ],

    // — the B-face batch (#11444): the verbs the bolt used to wear —
    // the bomb: round body, capped neck, lit fuse and its spark
    BOMB: [
        'M10.5 8 A7 7 0 1 1 10.5 22 A7 7 0 1 1 10.5 8 Z',
        'M9.1 5.8 H11.9 V8.6 H9.1 Z',
        'M11.5 6.2 Q14.2 3.2 17.2 3.9 L16.6 6.3 Q14.6 5.9 12.9 7.9 Z',
        'M18.6 0.6 L19.7 2.7 L21.8 3.8 L19.7 4.9 L18.6 7 L17.5 4.9 L15.4 3.8 L17.5 2.7 Z',
    ],
    // the guard: a solid shield, one bold silhouette
    BLOCK: ['M12 2 L20.5 5.2 V11.6 Q20.5 18.6 12 22 Q3.5 18.6 3.5 11.6 V5.2 Z'],
    // the pincer: two talons curving together, tips almost meeting
    GRAB: [
        'M5.2 3.2 Q3.8 11 10.8 17.2 L12.9 14.8 Q7.8 10.2 8.8 3.8 Z',
        'M18.8 3.2 Q20.2 11 13.2 17.2 L11.1 14.8 Q16.2 10.2 15.2 3.8 Z',
    ],
    // the boot: tall shaft, foot reaching right, flat sole
    KICK: ['M6.8 2.6 H11.8 V11.8 Q11.8 13.8 13.6 14.6 L18.9 16.9 Q21 17.8 21 19.8 V21.4 H6.8 Q4.8 21.4 4.8 19.4 V4.6 Q4.8 2.6 6.8 2.6 Z'],
    // the wrench: an open C-jaw over its shaft
    TOOL: [
        'M16.85 5 A5.6 5.6 0 1 1 7.15 5 L9.49 6.35 A2.9 2.9 0 1 0 14.51 6.35 Z',
        'M10.6 12.4 H13.4 V21.4 H10.6 Z',
    ],
    // the drop lands in the tray: a fall, then a catch
    DROP: [
        'M12 2.8 Q16.2 8.9 16.2 11.9 A4.2 4.2 0 0 1 7.8 11.9 Q7.8 8.9 12 2.8 Z',
        'M3.5 17.6 H20.5 V18.9 Q20.5 21.6 17.8 21.6 H6.2 Q3.5 21.6 3.5 18.9 Z',
    ],
    // the double chevron: the fast-forward mark, twice
    BOOST: [
        'M2 5.4 L8.6 12 L2 18.6 L5.8 18.6 L12.4 12 L5.8 5.4 Z',
        'M11.6 5.4 L18.2 12 L11.6 18.6 L15.4 18.6 L22 12 L15.4 5.4 Z',
    ],
    // the running shoe with its speed bars trailing the heel
    RUN: [
        'M8.4 11.6 H11 Q13.4 11.6 15.3 13.3 L19.4 16.9 Q21.4 18.6 21.4 20.4 V21.4 H8.4 Q6.4 21.4 6.4 19.4 V13.6 Q6.4 11.6 8.4 11.6 Z',
        'M0.8 13.6 H4.6 V16 H0.8 Z',
        'M2.2 17.6 H4.6 V20 H2.2 Z',
    ],

    // — abstract verbs: the tap mark, never fire —
    ACT: TAP,
    DO: TAP,
    USE: TAP,
    ITEM: TAP,
    AGAIN: TAP,
    // #12766 scout r2 (OUTPOST): the face that commits the selected job —
    // the colony's one action verb, an abstract commit tap like ACT/DO, never
    // a fire it does not have.
    POST: TAP,

    // — the promise verbs —
    '✓': CHECK,
    CONFIRM: CHECK,
    // #13311 (Papers, Please-Min): ADMIT is the booth's yes — the same
    // promise CONFIRM wears; the check is the shape of letting a head pass.
    ADMIT: CHECK,
}

// Synonyms wear their head verb's shape — one truth per silhouette (#11444).
// #11468: TURN R turns like ROTATE — the loop arrow is the shape of turning
// (docs/art/pad-verb-glyphs.md: it serves both spellings of turning), and the
// word carries the direction. TURN L stays word-only by the #11444 law: an
// unmapped verb goes word-only rather than wear a shape it did not earn.
// #11684 scout r26: HOP leaps like JUMP — the rising arc is the shape of
// leaving the ground (TidalRush's water verb is a hop; one meaning, one
// silhouette, the word carries the scale).
// #13128 scout: CCW turns like ROTATE — the loop arrow is already drawn
// counter-clockwise (top → left → bottom → right, head rising at the right
// edge), and CCW is the name of that motion: word and shape agree on the
// direction, which is more than TURN L could claim (it stays word-only).
// #13222 scout: GAS accelerates like FAST/SPEED — the throttle IS the
// accelerate family (OutRun's A face: hold it and the car goes), so the
// speed chevrons serve it; a pedal silhouette would draw the instrument,
// not the meaning, and the accelerate family already has one shape.
// #13277 scout: SWING swings the sword — the blade IS the shape of the stroke
// (Gauntlet's A face: same stroke, same silhouette, #11444 one-truth law).
// #13317 item 5: FLAP beats the wings to climb — Joust's hold-to-flap IS the
// sustained-lift meaning THRUST's wing sweeps already draw (one meaning, one
// silhouette; the word carries the cabinet's verb, the shape the lift).
const SYNONYMS = { TOSS: 'THROW', FAST: 'BOOST', SPEED: 'BOOST', GAS: 'BOOST', 'TURN R': 'ROTATE', CCW: 'ROTATE', HOP: 'JUMP', 'END TURN': 'TURN', PICK: 'GRAB', TAKE: 'GRAB', SWING: 'STRIKE', FLAP: 'THRUST' }

// The glyph for a verb: an array of SVG path strings, or null when the verb
// has no honest glyph (FIRE keeps its flame in VirtualControls; an unmapped
// verb renders word-only). Never throws, never guesses.
export function glyphPathsFor(verb) {
    if (typeof verb !== 'string') return null
    const paths = VERB_GLYPH_PATHS[verb] || VERB_GLYPH_PATHS[SYNONYMS[verb]]
    return Array.isArray(paths) && paths.length ? paths : null
}
