// levels.js — the seven paper dioramas of INKLET (#9714 stage 1, #9747 stage 2).
//
// World: 960x600 logical px, y down. Every level is a hand-built vignette:
// static geometry (ground / bounce / spike capsules), optional wind zones,
// a goal well, a kill line, an ink budget, star thresholds, and the RECIPES —
// candidate stroke sets the solver sim-verified, cheapest first. The recipes
// are the proof the level is winnable; the star thresholds are authored from
// the solver's own cost (inkletcheck pins budget >= cost + 60 slack margin).
//
// The verbs per level: draw strokes while the droplet waits pinned, then
// release it (tap the droplet / A / GO). Drawing stays live mid-flight.

export const LEVELS = [
    {
        name: 'FIRST STROKE',
        hint: 'Drag to draw a bridge across the gap. Then tap the droplet — or press A — to let it go.',
        ink: 400,
        spawn: { x: 100, y: 287 },
        well: { x: 800, y: 292, r: 26 },
        killY: 660,
        segs: [
            { x1: 30, y1: 296, x2: 380, y2: 320, r: 6, kind: 'ground' }, // left slope shelf
            { x1: 620, y1: 320, x2: 930, y2: 320, r: 6, kind: 'ground' }, // right shelf
        ],
        winds: [],
        stars: [300, 380],
        solutions: [
            { name: 'flush bridge', strokes: [[[370, 318], [630, 318]]] },
            { name: 'deep bridge', strokes: [[[365, 322], [635, 322]]] },
            { name: 'high bridge', strokes: [[[370, 312], [630, 312]]] },
        ],
    },
    {
        name: 'THE GAP',
        hint: 'Wider gap, spikes below. One strong stroke — or two shorter ones that meet.',
        ink: 520,
        spawn: { x: 90, y: 274 },
        well: { x: 830, y: 292, r: 26 },
        killY: 660,
        segs: [
            { x1: 30, y1: 280, x2: 360, y2: 320, r: 6, kind: 'ground' },
            { x1: 680, y1: 320, x2: 930, y2: 320, r: 6, kind: 'ground' },
            { x1: 360, y1: 556, x2: 680, y2: 556, r: 4, kind: 'spike' },
        ],
        winds: [],
        stars: [380, 470],
        solutions: [
            { name: 'long bridge', strokes: [[[350, 318], [690, 318]]] },
            { name: 'two bridges', strokes: [[[350, 318], [520, 318]], [[520, 318], [690, 318]]] },
            { name: 'sag bridge', strokes: [[[350, 316], [520, 326], [690, 316]]] },
        ],
    },
    {
        name: 'BANK SHOT',
        hint: 'The whole floor is spikes. Catch the fall with a slope that slides the droplet right — then let it fly.',
        ink: 560,
        spawn: { x: 70, y: 177 },
        well: { x: 800, y: 402, r: 26 },
        killY: 660,
        segs: [
            { x1: 30, y1: 180, x2: 180, y2: 215, r: 6, kind: 'ground' }, // high left ledge
            { x1: 180, y1: 565, x2: 930, y2: 565, r: 4, kind: 'spike' }, // spike bed
            { x1: 640, y1: 430, x2: 930, y2: 430, r: 6, kind: 'ground' }, // right pedestal
        ],
        winds: [],
        stars: [420, 520],
        solutions: [
            { name: 'long catch', strokes: [[[260, 360], [640, 425]]] },
            { name: 'mid catch', strokes: [[[300, 340], [640, 420]]] },
            { name: 'low catch', strokes: [[[240, 385], [640, 428]]] },
            { name: 'steep catch', strokes: [[[280, 330], [560, 430]]] },
        ],
    },
    {
        name: 'FUNNEL',
        hint: 'The droplet falls straight. Two slopes, a V: catch it, steer it right, walk it onto the pedestal.',
        ink: 640,
        spawn: { x: 480, y: 70 },
        well: { x: 850, y: 472, r: 26 },
        killY: 660,
        segs: [
            { x1: 300, y1: 570, x2: 740, y2: 570, r: 4, kind: 'spike' },
            { x1: 740, y1: 500, x2: 930, y2: 500, r: 6, kind: 'ground' }, // right pedestal
            { x1: 120, y1: 240, x2: 120, y2: 570, r: 6, kind: 'ground' }, // left wall
        ],
        winds: [],
        stars: [460, 570],
        solutions: [
            { name: 'wide V', strokes: [[[420, 250], [570, 330]], [[600, 395], [770, 455]]] },
            { name: 'narrow V', strokes: [[[440, 230], [560, 320]], [[590, 380], [760, 450]]] },
            { name: 'deep V', strokes: [[[430, 280], [580, 350]], [[610, 410], [780, 460]]] },
        ],
    },
    {
        name: 'THE FAN',
        hint: 'A column of lifted air. Ride it up — then draw a slope in its path to carry the droplet right, onto the high pedestal.',
        ink: 620,
        spawn: { x: 80, y: 243 },
        well: { x: 740, y: 392, r: 26 },
        killY: 660,
        segs: [
            { x1: 30, y1: 250, x2: 380, y2: 290, r: 6, kind: 'ground' }, // left slope shelf
            { x1: 30, y1: 575, x2: 400, y2: 575, r: 4, kind: 'spike' },
            { x1: 580, y1: 575, x2: 930, y2: 575, r: 4, kind: 'spike' },
            { x1: 620, y1: 420, x2: 930, y2: 420, r: 6, kind: 'ground' }, // right pedestal
        ],
        winds: [{ x: 400, y: 150, w: 180, h: 425, fx: -160, fy: -2000 }],
        stars: [168, 248],
        solutions: [
            { name: 'high deflector', strokes: [[[465, 205], [575, 140]]] },
            { name: 'mid deflector', strokes: [[[490, 190], [610, 110]]] },
            { name: 'low deflector', strokes: [[[490, 220], [610, 140]]] },
            { name: 'long deflector', strokes: [[[440, 220], [580, 130]]] },
        ],
    },
    {
        name: 'THE WELLHOUSE',
        hint: 'Everything at once: bridge the spikes into the fan, ride it up, catch it high, land the well. Take your time.',
        ink: 900,
        spawn: { x: 70, y: 246 },
        well: { x: 830, y: 272, r: 26 },
        killY: 660,
        segs: [
            { x1: 30, y1: 250, x2: 300, y2: 290, r: 6, kind: 'ground' }, // left slope shelf
            { x1: 240, y1: 575, x2: 930, y2: 575, r: 4, kind: 'spike' }, // spike floor
            { x1: 700, y1: 300, x2: 930, y2: 300, r: 6, kind: 'ground' }, // right pedestal
        ],
        winds: [{ x: 460, y: 160, w: 160, h: 415, fx: -160, fy: -2000 }],
        stars: [500, 620],
        solutions: [
            { name: 'bridge, deflector, catcher', strokes: [[[290, 284], [470, 296]], [[465, 115], [575, 75]], [[560, 230], [710, 255]]] },
            { name: 'bridge, high deflector, catcher', strokes: [[[290, 284], [470, 296]], [[440, 130], [550, 90]], [[560, 230], [710, 255]]] },
            { name: 'bridge, low deflector, catcher', strokes: [[[290, 286], [470, 298]], [[490, 145], [600, 105]], [[560, 230], [710, 255]]] },
        ],
    },
    {
        // Stage 2 (#9747): the rubber band. The sim's `bounce` material
        // (restitution 0.85) finally rides a diorama — the band gives the
        // droplet its energy back, and the ink's job is the last stretch.
        name: 'THE TRAMPOLINE',
        hint: 'The band gives back everything it catches. Let the droplet fall onto it — then draw a slide under the rebound to carry it onto the pedestal.',
        ink: 360,
        spawn: { x: 85, y: 140 },
        well: { x: 850, y: 352, r: 26 },
        killY: 660,
        segs: [
            { x1: 30, y1: 150, x2: 240, y2: 195, r: 6, kind: 'ground' }, // high left shelf
            { x1: 240, y1: 575, x2: 930, y2: 575, r: 4, kind: 'spike' }, // spike floor
            { x1: 300, y1: 440, x2: 640, y2: 520, r: 6, kind: 'bounce' }, // the rubber band, strung down-right
            { x1: 760, y1: 380, x2: 930, y2: 380, r: 6, kind: 'ground' }, // right pedestal
        ],
        winds: [],
        stars: [200, 280],
        solutions: [
            { name: 'early catcher', strokes: [[[585, 348], [750, 384]]] },
            { name: 'slide catcher', strokes: [[[600, 340], [770, 382]]] },
            { name: 'low catcher', strokes: [[[570, 356], [748, 386]]] },
        ],
    },
]
