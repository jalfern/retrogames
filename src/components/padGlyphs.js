// #11428 — the pad's verb glyphs: one glyph per registry A-face verb, in the
// #885 glass language (bold filled silhouettes, 24x24 viewBox, currentColor —
// the IconFire/IconBolt family: no outlines, no gradients, zero assets).
//
// The law (vpadcheck-pinned): the A face wears the shape of its verb, never a
// flame it did not earn. FIRE is deliberately NOT here — the flame lives in
// VirtualControls (IconFire) and glyphPathsFor('FIRE') is null by design. An
// unmapped verb (a live situational verb from padVerbs, a future label) also
// resolves to null: the face goes word-only rather than lie. A glyph may only
// appear when it is true.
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

    // — abstract verbs: the tap mark, never fire —
    ACT: TAP,
    DO: TAP,
    USE: TAP,
    ITEM: TAP,
    AGAIN: TAP,

    // — the promise verbs —
    '✓': CHECK,
    CONFIRM: CHECK,
}

// The glyph for a verb: an array of SVG path strings, or null when the verb
// has no honest glyph (FIRE keeps its flame in VirtualControls; an unmapped
// verb renders word-only). Never throws, never guesses.
export function glyphPathsFor(verb) {
    if (typeof verb !== 'string') return null
    const paths = VERB_GLYPH_PATHS[verb]
    return Array.isArray(paths) && paths.length ? paths : null
}
