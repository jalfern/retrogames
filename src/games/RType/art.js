// art.js — R-TYPE S1+S2 look, designed from the 1987 Irem M-72 cabinet:
// deep indigo space under three parallax star layers, a chunky white-blue-red
// R-7C with a living engine flame, sickly green Bydo flesh, rust-armoured
// hull plates, the Phase-1 bio-ship whose maw glows when it gapes — and the
// S.E.E.D. force pod: a rotating cyan energy ball with a blue capsule seed.
// Everything generated in code; nothing borrowed. 320x224, no smoothing.

import { W, H, FIELD_TOP, FIELD_BOT, POD, CORE_Y, DOBK, snakeParts, CYST, CYST_SNAKE, WARSHIP, COMPILER, BELLMITE, BRONCO, bellmitePos, cystParts, cystRockEdge, DUEL, FINALE, GOND, PORTAL, CFG } from './sim.js'

// #7730 — seat two is keyboard-only by design (Jon's rule: no second
// on-screen pad), and a phone has no WASD to teach. The mid-run drop-in
// hint and the attract card's seat-two copy go touch-aware the way Contra's
// #2971 does: the touch copy says the wingman flies with the CPU instead of
// naming verbs a thumb cannot press. `?touch=1` forces the touch copy so the
// harness can pin it.
const URL_TOUCH = typeof window !== 'undefined' && /[?&]touch=1/.test(window.location.search)
const TOUCH = typeof window !== 'undefined' && (URL_TOUCH
    || (window.matchMedia?.('(pointer: coarse)')?.matches === true || 'ontouchstart' in window))

// ------------------------------------------------------------ pixel font ---
// 5x7 arcade-cube glyphs cut for this cabinet (rows: '#' = ink).
const G = {
    '0': '.###.|#...#|#..##|#.#.#|##..#|#...#|.###.',
    '1': '..#..|.##..|..#..|..#..|..#..|#.#..|.###.',
    '2': '.###.|#...#|....#|...#.|..#..|.#...|#####',
    '3': '####.|....#|....#|.###.|....#|#...#|.###.',
    '4': '..#..|..##.|.#.#.|#..#.|#####|...#.|...#.',
    '5': '#####|#....|####.|....#|....#|#...#|.###.',
    '6': '..##.|.#...|#....|####.|#...#|#...#|.###.',
    '7': '#####|....#|...#.|..#..|.#...|.#...|.#...',
    '8': '.###.|#...#|#...#|.###.|#...#|#...#|.###.',
    '9': '.###.|#...#|#...#|.####|....#|...#|.##..',
    A: '.###.|#...#|#...#|#####|#...#|#...#|#...#',
    B: '####.|#...#|#...#|####.|#...#|#...#|####.',
    C: '.###.|#...#|#....|#....|#....|#...#|.###.',
    D: '####.|#...#|#...#|#...#|#...#|#...#|####.',
    E: '#####|#....|#....|####.|#....|#....|#####',
    F: '#####|#....|#....|####.|#....|#....|#....',
    G: '.###.|#...#|#....|#.###|#...#|#...#|.###.',
    H: '#...#|#...#|#...#|#####|#...#|#...#|#...#',
    I: '.###.|..#..|..#..|..#..|..#..|..#..|.###.',
    J: '..###|...#.|...#.|...#.|...#.|#..#.|.##..',
    K: '#...#|#..#.|#.#..|##...|#.#..|#..#.|#...#',
    L: '#....|#....|#....|#....|#....|#....|#####',
    M: '#...#|##.##|#.#.#|#.#.#|#...#|#...#|#...#',
    N: '#...#|##..#|#.#.#|#..##|#...#|#...#|#...#',
    O: '.###.|#...#|#...#|#...#|#...#|#...#|.###.',
    P: '####.|#...#|#...#|####.|#....|#....|#....',
    Q: '.###.|#...#|#...#|#...#|#.#.#|#..#.|.##.#',
    R: '####.|#...#|#...#|####.|#.#..|#..#.|#...#',
    S: '.####|#....|#....|.###.|....#|....#|####.',
    T: '#####|..#..|..#..|..#..|..#..|..#..|..#..',
    U: '#...#|#...#|#...#|#...#|#...#|#...#|.###.',
    V: '#...#|#...#|#...#|#...#|#...#|.#.#.|..#..',
    W: '#...#|#...#|#...#|#.#.#|#.#.#|##.##|#...#',
    X: '#...#|#...#|.#.#.|..#..|.#.#.|#...#|#...#',
    Y: '#...#|#...#|.#.#.|..#..|..#..|..#..|..#..',
    Z: '#####|....#|...#.|..#..|.#...|#....|#####',
    ' ': '.....|.....|.....|.....|.....|.....|.....',
    '-': '.....|.....|.....|.###.|.....|.....|.....',
    '!': '..#..|..#..|..#..|..#..|.....|..#..|.....',
    ':': '.....|..#..|.....|.....|.....|..#..|.....',
    '.': '.....|.....|.....|.....|.....|.##..|.##..',
    '/': '....#|...#.|..#..|..#..|.#...|#....|#....',
    '+': '.....|..#..|..#..|#####|..#..|..#..|.....',
}

// 2 px letter-gap: 5-wide glyphs at a 7px advance sit a hair looser and read
// far better scaled up on phone screens (#2818: the cube font was a touch tight)
export function textWidth(s, sc = 1) { return s.length * 7 * sc - sc }

export function drawText(ctx, s, x, y, color, sc = 1) {
    ctx.fillStyle = color
    for (let i = 0; i < s.length; i++) {
        const g = G[s[i]] || G[' ']
        const rows = g.split('|')
        for (let r = 0; r < 7; r++) {
            for (let c = 0; c < 5; c++) {
                if (rows[r][c] === '#') ctx.fillRect(x + i * 7 * sc + c * sc, y + r * sc, sc, sc)
            }
        }
    }
}

// ------------------------------------------------------------ sprites -----
function makeSpr(w, h, paint) {
    const c = document.createElement('canvas')
    c.width = w; c.height = h
    const g = c.getContext('2d')
    paint(g)
    return c
}

const has = typeof document !== 'undefined'
const SPR = has ? {
    ship: [0, 1].map((f) => makeSpr(26, 16, (g) => {
        // swept wings
        g.fillStyle = '#5f7bb8'
        g.fillRect(6, 9, 12, 5); g.fillRect(9, 11, 14, 3)
        g.fillStyle = '#41568a'
        g.fillRect(6, 13, 10, 2)
        // fuselage: white-blue top, blue belly
        g.fillStyle = '#9db8e8'
        g.fillRect(2, 6, 22, 3)
        g.fillStyle = '#e8f0ff'
        g.fillRect(3, 4, 18, 2); g.fillRect(6, 3, 12, 1)
        g.fillStyle = '#5f7bb8'
        g.fillRect(2, 9, 20, 2)
        // nose + cockpit
        g.fillStyle = '#e03030'
        g.fillRect(22, 5, 3, 4)
        g.fillStyle = '#37d0ff'
        g.fillRect(14, 5, 4, 2)
        // engine block + flame
        g.fillStyle = '#2c3a5e'
        g.fillRect(0, 5, 4, 6)
        g.fillStyle = f ? '#ffd23c' : '#ff9a2a'
        g.fillRect(f ? -4 : -2, 7, f ? 4 : 2, 2)
        g.fillStyle = '#ff5a1e'
        g.fillRect(f ? -6 : -3, 7, 2, 2)
        // #4060 micro-detail at hull size: a fuselage panel line, a rim and
        // highlight on the cockpit glass, a nose-tip glint, a gun snout
        g.fillStyle = '#7d9acc'
        g.fillRect(9, 6, 5, 1)
        g.fillStyle = '#1e7098'
        g.fillRect(14, 7, 4, 1) // shadow under the glass
        g.fillStyle = '#a8ecff'
        g.fillRect(14, 5, 2, 1) // glass highlight
        g.fillStyle = '#ff8080'
        g.fillRect(22, 5, 2, 1) // nose-tip glint
        g.fillStyle = '#dfe8f8'
        g.fillRect(24, 7, 2, 1) // gun snout under the nose
    })),
    larva: [0, 1].map((f) => makeSpr(14, 10, (g) => {
        // #4060 the segmented body reads as plates, not a box: dark belly,
        // mid plating, lit spine, a seam at the plate join, stub legs that
        // shuffle with the animation frame — texture at bug size, same silhouette
        g.fillStyle = '#4a6a18'
        g.fillRect(1, 2, 12, 7)
        g.fillStyle = '#6f9a26'
        g.fillRect(1, 2, 12, 5)
        // #9805 the era's stroke language (the R-7C carries it): a 1px
        // under-shadow along the belly and a rim-light walking the top
        // contour — the same light the ships wear, same silhouette
        g.fillStyle = '#37501c'
        g.fillRect(1, 8, 12, 1) // under-shadow; the stub legs draw over it
        g.fillStyle = '#9ac93c'
        g.fillRect(0, 3, 6, 4)
        g.fillRect(2, 1, 8, 2)
        g.fillStyle = '#c2e86a'
        g.fillRect(2, 1, 8, 1) // spine highlight walking the back
        g.fillRect(10, 2, 3, 1) // rim-light off the head onto the rear plates
        g.fillStyle = '#37501c'
        g.fillRect(4 + (f ? 1 : 0), 3, 2, 4)
        g.fillRect(8 + (f ? 0 : 1), 3, 2, 4)
        g.fillRect(7, 2, 1, 5) // seam between the two plates
        g.fillStyle = '#52751e'
        g.fillRect(3 + (f ? 2 : 0), 8, 2, 1) // stub legs, shuffling
        g.fillRect(8 + (f ? -1 : 1), 8, 2, 1)
        g.fillStyle = '#ff5a2a' // eye, facing travel (left)
        g.fillRect(0, 4, 2, 2)
        g.fillStyle = '#ffd8a8'
        g.fillRect(0, 4, 1, 1) // eye glint
    })),
    pod: [0, 1].map((f) => makeSpr(16, 12, (g) => {
        // #4060 the sac rounds off: rim shade down the back-right, clipped
        // corners, a top-lit crown, and the core pulse drifts as it breathes
        g.fillStyle = '#7a3c96'
        g.fillRect(2, 1, 12, 10)
        g.fillStyle = '#5a2672'
        g.fillRect(3, 9, 11, 2); g.fillRect(12, 2, 2, 7) // rim shade
        g.clearRect(2, 1, 1, 1); g.clearRect(13, 1, 1, 1)
        g.clearRect(2, 10, 1, 1); g.clearRect(13, 10, 1, 1) // clipped corners
        g.fillStyle = '#b46ad0'
        g.fillRect(3, 2, 8, 6); g.fillRect(5, 1, 6, 2)
        g.fillStyle = '#d8a0f0'
        g.fillRect(5, 1, 4, 1) // top-lit crown
        g.fillStyle = '#2c1436' // nozzle faces left
        g.fillRect(0, 4, 3, 4)
        g.fillStyle = '#e090ff'
        g.fillRect(f ? 5 : 8, 3, 3, 3) // core pulse drifts with the animation
        g.fillStyle = '#f4d8ff'
        g.fillRect(f ? 5 : 10, 3, 1, 1) // core glint
    })),
    missile: [0, 1].map((f) => makeSpr(12, 6, (g) => {
        g.fillStyle = '#e8e8f0'
        g.fillRect(3, 2, 8, 2)
        g.fillStyle = '#d02020'
        g.fillRect(0, 1, 3, 4); g.fillRect(9, 0, 2, 2); g.fillRect(9, 4, 2, 2)
        g.fillStyle = f ? '#ffd23c' : '#ff9a2a'
        g.fillRect(11, 2, f ? 2 : 1, 2)
    })),
    bullet: makeSpr(4, 4, (g) => {
        g.fillStyle = '#37d0ff'
        g.fillRect(0, 1, 4, 2); g.fillRect(1, 0, 2, 4)
        g.fillStyle = '#eaffff'
        g.fillRect(1, 1, 2, 2)
    }),
    cap: [0, 1].map((f) => makeSpr(16, 10, (g) => {
        g.fillStyle = '#a04a00'
        g.fillRect(1, 1, 14, 8)
        g.fillStyle = '#ff9a1e'
        g.fillRect(2, 2, 12, 6)
        g.fillStyle = '#ffd23c'
        g.fillRect(f ? 4 : 6, 3, 4, 4)
        g.fillStyle = '#fff4c0'
        g.fillRect(f ? 5 : 7, 4, 2, 2)
    })),
    // S.E.E.D. force capsule: blue where the weapon capsule is orange,
    // with a white spark mark instead of the amber core
    fcap: [0, 1, 2].map((f) => makeSpr(16, 10, (g) => {
        g.fillStyle = '#0e3c78'
        g.fillRect(1, 1, 14, 8)
        g.fillStyle = '#2e7ad0'
        g.fillRect(2, 2, 12, 6)
        g.fillStyle = '#8ae0ff'
        g.fillRect(3 + (f === 1 ? 2 : 0), 3, 4, 4)
        g.fillStyle = '#eaffff'
        g.fillRect(4 + (f === 1 ? 2 : 0), 4, 2, 2)
        g.fillStyle = '#08284e' // capsule seam
        g.fillRect(7, 1, 2, 8)
    })),
    // #9855 the crystal ladder's capsules: the same blue S.E.E.D. case — the
    // case IS the identity — with the core stamped in the crystal inside.
    // Red is the default (a colorless legacy capsule climbs to red), yellow
    // is the heavy ground-breaker; blue keeps the set above.
    fcapR: [0, 1, 2].map((f) => makeSpr(16, 10, (g) => {
        g.fillStyle = '#0e3c78'
        g.fillRect(1, 1, 14, 8)
        g.fillStyle = '#2e7ad0'
        g.fillRect(2, 2, 12, 6)
        g.fillStyle = '#ff5a3c'
        g.fillRect(3 + (f === 1 ? 2 : 0), 3, 4, 4)
        g.fillStyle = '#ffc8b8'
        g.fillRect(4 + (f === 1 ? 2 : 0), 4, 2, 2)
        g.fillStyle = '#08284e' // capsule seam
        g.fillRect(7, 1, 2, 8)
    })),
    fcapY: [0, 1, 2].map((f) => makeSpr(16, 10, (g) => {
        g.fillStyle = '#0e3c78'
        g.fillRect(1, 1, 14, 8)
        g.fillStyle = '#2e7ad0'
        g.fillRect(2, 2, 12, 6)
        g.fillStyle = '#ffd23c'
        g.fillRect(3 + (f === 1 ? 2 : 0), 3, 4, 4)
        g.fillStyle = '#fff4c0'
        g.fillRect(4 + (f === 1 ? 2 : 0), 4, 2, 2)
        g.fillStyle = '#08284e' // capsule seam
        g.fillRect(7, 1, 2, 8)
    })),
    // BIT capsule (S3): the green drone-case — same silhouette, moss palette,
    // a white crystal shard stamped on it
    bcap: [0, 1, 2].map((f) => makeSpr(16, 10, (g) => {
        g.fillStyle = '#1c4a10'
        g.fillRect(1, 1, 14, 8)
        g.fillStyle = '#3e8c1e'
        g.fillRect(2, 2, 12, 6)
        g.fillStyle = '#7ad64a'
        g.fillRect(3 + (f === 2 ? 2 : 0), 3, 4, 4)
        g.fillStyle = '#e8ffe0'
        g.fillRect(4 + (f === 2 ? 2 : 0), 4, 2, 2)
        g.fillStyle = '#0e2c08' // capsule seam
        g.fillRect(7, 1, 2, 8)
    })),
    // #2915 DOUBLE pod: the arcade's red D-case — same silhouette, crimson
    // shell, a white twin-stamp marking (the paired stream it grants)
    dcap: [0, 1, 2].map((f) => makeSpr(16, 10, (g) => {
        g.fillStyle = '#6e1010'
        g.fillRect(1, 1, 14, 8)
        g.fillStyle = '#c83228'
        g.fillRect(2, 2, 12, 6)
        g.fillStyle = '#ffd0c8'
        g.fillRect(4 + (f === 1 ? 2 : 0), 3, 2, 4) // twin rounds, stacked
        g.fillRect(7 + (f === 1 ? 2 : 0), 3, 2, 4)
        g.fillStyle = '#4a0808' // capsule seam
        g.fillRect(10, 1, 2, 8)
    })),
    // #2915 SPEED UP pod: violet case with an arrow chevron walking forward
    scap: [0, 1, 2].map((f) => makeSpr(16, 10, (g) => {
        g.fillStyle = '#3c1070'
        g.fillRect(1, 1, 14, 8)
        g.fillStyle = '#7840d8'
        g.fillRect(2, 2, 12, 6)
        g.fillStyle = '#e4ccff'
        for (let i = 0; i < 3; i++) g.fillRect(4 + i * 2 + (f === 2 ? 2 : 0), 3 + Math.abs(i - 1), 2, 2) // chevron >
        g.fillStyle = '#260848' // capsule seam
        g.fillRect(7, 1, 2, 8)
    })),
    // #2919 OPTIONS pod: the arcade's O-case — bullion shell, white ring
    // stamp walking its shimmer (the pair of orbs it summons)
    ocap: [0, 1, 2].map((f) => makeSpr(16, 10, (g) => {
        g.fillStyle = '#6e4a10'
        g.fillRect(1, 1, 14, 8)
        g.fillStyle = '#c89228'
        g.fillRect(2, 2, 12, 6)
        g.fillStyle = '#fff0c8' // hollow O stamp
        const ox = 4 + (f === 1 ? 1 : 0)
        g.fillRect(ox, 3, 4, 1); g.fillRect(ox, 6, 4, 1)
        g.fillRect(ox, 3, 1, 4); g.fillRect(ox + 3, 3, 1, 4)
        g.fillStyle = '#4a3008' // capsule seam
        g.fillRect(10, 1, 2, 8)
    })),
    // #2922 HALF pod: the arcade's H-case — cold teal shell (the pod that
    // cools your guns), a white down-chevron stamp walking its shimmer
    hcap: [0, 1, 2].map((f) => makeSpr(16, 10, (g) => {
        g.fillStyle = '#0f4a44'
        g.fillRect(1, 1, 14, 8)
        g.fillStyle = '#1e8c7e'
        g.fillRect(2, 2, 12, 6)
        g.fillStyle = '#d8fff4' // ▼ stamp — the arm falls one step
        const ox = 4 + (f === 1 ? 1 : 0)
        g.fillRect(ox, 3, 4, 1)
        g.fillRect(ox + 1, 4, 2, 1)
        g.fillRect(ox + 1.5 | 0, 5, 1, 1)
        g.fillStyle = '#083028' // capsule seam
        g.fillRect(10, 1, 2, 8)
    })),
    // #8957 the M pod: the arcade's fourth item — an amber case with a dart
    // stamp walking its shimmer (the pair it arms, in flight)
    mcap: [0, 1, 2].map((f) => makeSpr(16, 10, (g) => {
        g.fillStyle = '#5a3008'
        g.fillRect(1, 1, 14, 8)
        g.fillStyle = '#c07018'
        g.fillRect(2, 2, 12, 6)
        g.fillStyle = '#fff2d0' // the dart: nose forward, exhaust behind
        const ox = 3 + (f === 1 ? 2 : f === 2 ? 4 : 0)
        g.fillRect(ox + 3, 4, 2, 2)
        g.fillRect(ox, 4, 3, 2)
        g.fillStyle = '#382004' // capsule seam
        g.fillRect(10, 1, 2, 8)
    })),
    // #8957 the pilot's missile in flight: the hunter's own silhouette turned
    // around — amber body, white nose, a two-frame exhaust flicker
    msl: [0, 1].map((f) => makeSpr(12, 6, (g) => {
        g.fillStyle = '#704010'
        g.fillRect(2, 1, 8, 4)
        g.fillStyle = '#d88018'
        g.fillRect(3, 2, 7, 2)
        g.fillStyle = '#fff2d0' // nose
        g.fillRect(9, 2, 2, 2)
        g.fillStyle = f === 1 ? '#ffd870' : '#ff9040' // exhaust
        g.fillRect(0, 2, 3, 2)
    })),
    // #2919 the option orb: a golden sphere with a rotating specular facet
    // (the seed's rotation discipline, in the arcade's bullion palette)
    opt: [0, 1, 2, 3].map((f) => makeSpr(8, 8, (g) => {
        g.fillStyle = '#8a5a10'
        g.fillRect(2, 0, 4, 8); g.fillRect(1, 1, 6, 6); g.fillRect(0, 2, 8, 4)
        g.fillStyle = '#d89a28'
        g.fillRect(2, 1, 4, 6); g.fillRect(1, 2, 6, 4)
        g.fillStyle = '#ffd870'
        const fx = 1 + (f % 3), fy = 1 + ((f + 1) % 3)
        g.fillRect(fx, fy, 3, 3)
        g.fillStyle = '#fff2c0'
        g.fillRect(fx + 1, fy + 1, 1, 1)
    })),
    // the bit drone (S3): a green crystal chip with a spinning facet
    bit: [0, 1, 2, 3].map((f) => makeSpr(10, 10, (g) => {
        g.fillStyle = '#1e5c14'
        g.fillRect(3, 0, 4, 10); g.fillRect(1, 2, 8, 6); g.fillRect(0, 3, 10, 4)
        g.fillStyle = '#46a02a'
        g.fillRect(3, 1, 4, 8); g.fillRect(2, 2, 6, 6)
        g.fillStyle = '#7ad64a'
        const fx = 2 + (f % 3), fy = 2 + ((f + 1) % 3)
        g.fillRect(fx, fy, 3, 3)
        g.fillStyle = '#e8ffe0'
        g.fillRect(fx + 1, fy + 1, 1, 1)
    })),
    // the force pod itself: an energy ball with a dark band rotating around it
    seed: [0, 1, 2, 3].map((f) => makeSpr(12, 12, (g) => {
        g.fillStyle = '#0e4a86'
        g.fillRect(2, 1, 8, 10); g.fillRect(1, 2, 10, 8); g.fillRect(0, 3, 12, 6)
        g.fillStyle = '#2e8ad8'
        g.fillRect(2, 2, 8, 8)
        g.fillStyle = '#8ae0ff'
        g.fillRect(3, 3, 6, 6)
        g.fillStyle = '#eaffff'
        g.fillRect(4, 3, 3, 2)
        g.fillStyle = '#083c6e' // equatorial band, walking down the ball to sell the spin
        const bandY = 5 + (f % 3)
        g.fillRect(1, bandY, 10, 1)
        g.fillRect(0, bandY + 1, 12, 1)
    })),
    // #9855 the crystal ladder's pod balls: the same spinning energy ball in
    // the attached crystal's color — red is the default face, yellow the
    // heavy one; blue keeps the set above.
    seedR: [0, 1, 2, 3].map((f) => makeSpr(12, 12, (g) => {
        g.fillStyle = '#8a2410'
        g.fillRect(2, 1, 8, 10); g.fillRect(1, 2, 10, 8); g.fillRect(0, 3, 12, 6)
        g.fillStyle = '#d8542e'
        g.fillRect(2, 2, 8, 8)
        g.fillStyle = '#ffa08a'
        g.fillRect(3, 3, 6, 6)
        g.fillStyle = '#fff0e8'
        g.fillRect(4, 3, 3, 2)
        g.fillStyle = '#6e1a08' // equatorial band, walking down the ball to sell the spin
        const bandY = 5 + (f % 3)
        g.fillRect(1, bandY, 10, 1)
        g.fillRect(0, bandY + 1, 12, 1)
    })),
    seedY: [0, 1, 2, 3].map((f) => makeSpr(12, 12, (g) => {
        g.fillStyle = '#8a6a10'
        g.fillRect(2, 1, 8, 10); g.fillRect(1, 2, 10, 8); g.fillRect(0, 3, 12, 6)
        g.fillStyle = '#d8b02e'
        g.fillRect(2, 2, 8, 8)
        g.fillStyle = '#ffe08a'
        g.fillRect(3, 3, 6, 6)
        g.fillStyle = '#fffce8'
        g.fillRect(4, 3, 3, 2)
        g.fillStyle = '#6e5408' // equatorial band, walking down the ball to sell the spin
        const bandY = 5 + (f % 3)
        g.fillRect(1, bandY, 10, 1)
        g.fillRect(0, bandY + 1, 12, 1)
    })),
    shipIcon: makeSpr(13, 8, (g) => {
        // #4060 content rides rows 2-5 so the HUD can hang the lives line
        // under the bottom hairline without clipping at the screen edge
        g.fillStyle = '#e8f0ff'
        g.fillRect(1, 2, 9, 2)
        g.fillStyle = '#5f7bb8'
        g.fillRect(4, 4, 6, 2)
        g.fillStyle = '#e03030'
        g.fillRect(10, 2, 2, 2)
    }),
    // seat two (S4): the 2P livery in the arcade two-player tradition — the
    // wing flips seat one's white/red scheme: deep blue hull, steel wings,
    // cyan nose-tip, amber cockpit, cool-blue exhaust. #9805: the hull sits
    // two luminance steps up from the old deep navy — at play distance the
    // old scheme read as a near-black smudge on the umber field; the wing
    // now sits in the player's blue family while keeping its own hue.
    wingShip: [0, 1].map((f) => makeSpr(26, 16, (g) => {
        g.fillStyle = '#4a7ac8'
        g.fillRect(6, 9, 12, 5); g.fillRect(9, 11, 14, 3)
        g.fillStyle = '#33589e'
        g.fillRect(6, 13, 10, 2)
        g.fillStyle = '#92c4f0'
        g.fillRect(2, 6, 22, 3)
        g.fillStyle = '#dceeff'
        g.fillRect(3, 4, 18, 2); g.fillRect(6, 3, 12, 1)
        g.fillStyle = '#4a7ac8'
        g.fillRect(2, 9, 20, 2)
        g.fillStyle = '#37d0ff'
        g.fillRect(22, 5, 3, 4)
        g.fillStyle = '#ffd23c'
        g.fillRect(14, 5, 4, 2)
        g.fillStyle = '#2c4678'
        g.fillRect(0, 5, 4, 6)
        g.fillStyle = f ? '#8ae0ff' : '#4aa8e0'
        g.fillRect(f ? -4 : -2, 7, f ? 4 : 2, 2)
        g.fillStyle = '#489ae0'
        g.fillRect(f ? -6 : -3, 7, 2, 2)
    })),
    shipIconP2: makeSpr(13, 8, (g) => {
        // #4060 rows 2-5, same shift as seat one's icon — #9805: wears the
        // lifted hull blue so the HUD chip matches the ship it stands for
        g.fillStyle = '#dceeff'
        g.fillRect(1, 2, 9, 2)
        g.fillStyle = '#4a7ac8'
        g.fillRect(4, 4, 6, 2)
        g.fillStyle = '#37d0ff'
        g.fillRect(10, 2, 2, 2)
    }),
} : {}

// #6304 mercy shield: the invuln ghost used to stroke a cyan marquee rectangle
// around the hull — the only vector shape in a pixel game, and on the attract
// card it read as a selection artifact. The shield is now the hull itself:
// pre-rendered cyan-tinted variants that blink in on ghost frames, so the mercy
// state reads as a shielded hull (never a dropped sprite, #2818) in the
// sprite's own pixel language.
if (has) {
    const shieldTint = (src) => {
        const c = document.createElement('canvas')
        c.width = src.width
        c.height = src.height
        const g = c.getContext('2d')
        g.drawImage(src, 0, 0)
        g.globalCompositeOperation = 'source-atop'
        g.fillStyle = 'rgba(120,224,255,0.55)'
        g.fillRect(0, 0, c.width, c.height)
        return c
    }
    SPR.shipShield = SPR.ship.map(shieldTint)
    SPR.wingShield = SPR.wingShip.map(shieldTint)
}

// #7022 pixel-language halos: the docked pod and the docked option used to lay
// a translucent fillRect square under themselves — over the navy field that
// desaturated to grey and read as a UI panel welded to the hardware, the last
// axis-aligned translucent squares left after #6304 outlawed the shield
// marquee. Halos are now baked pixel circles: same footprint, the sprite's
// own language.
if (has) {
    const glowSpr = (d, rgb, a) => makeSpr(d, d, (g) => {
        const r = d / 2
        g.fillStyle = `rgba(${rgb},${a})`
        for (let y = 0; y < d; y++) {
            const dy = y - r + 0.5
            const w = Math.round(Math.sqrt(r * r - dy * dy))
            if (w > 0) g.fillRect(Math.round(r - w), y, w * 2, 1)
        }
    })
    SPR.podHalo = glowSpr(14, '138,224,255', 0.22)
    SPR.optHalo = glowSpr(10, '255,216,112', 0.14)
}

// ----------------------------------------------------------- background ----
function mulberry(seed) {
    let a = seed >>> 0
    return () => {
        a |= 0; a = (a + 0x6D2B79F5) | 0
        let t = Math.imul(a ^ (a >>> 15), 1 | a)
        t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296
    }
}
// Phosphor bloom sprites, pre-rendered once (warm + cool): the brightest stars
// feather into the sky with a soft radial glow. The old 4x4 hard-alpha box read
// as a dirty pixel / debris at cabinet scale (#5447 critique).
const STARS = (() => {
    const r = mulberry(0xade17)
    const layers = []
    // counts grow toward the front, like a real sky — the far layer is sparse,
    // the near layer is the wall of light
    const COUNTS = [40, 58, 84, 104]
    for (let l = 0; l < 4; l++) {
        const arr = []
        for (let i = 0; i < COUNTS[l]; i++) arr.push({ x: r() * W, y: 18 + r() * (H - 22), b: r() })
        layers.push(arr)
    }
    return layers
})()

// #7372 item 3 — the world changes. The cabinet's areas have their own ground
// and biome; this rebuild fought every leg and every boss over one
// starfield-and-nebula gradient. Leg is area: leg 1 the colony interior
// (marrow umber, vein-glow nebulae, spore motes where the stars were —
// #8024: the cabinet's first area is the inside of the wound), leg 2 high
// orbit over the planet the fortress was cut from (steel sky, cold nebulae,
// the planet's dark limb under the field), leg 3 the descent to the Bydo
// bridgehead (ember sky, warm haze, a jagged crust on the horizon — the
// area's own ground). The loop drifts the sky one deterministic step (#7360
// gave the loop a voice; now it has a sky too), saturating at RAMP.cap = 3.
// Shared: the star layers, the sparkle, the vignette — only the world's
// paint changes. All original, all in code.
const WORLD = {
    1: {
        // #8024 the colony interior: marrow umber, vein-glow nebulae, and the
        // wound's spore motes. The open indigo sky belonged to a stage that
        // no longer exists — the wall bands carry the ground now.
        sky: ['#100503', '#1c0c07', '#28130b'],
        neb: [[122, 58, 44, 0.3], [86, 38, 58, 0.22], [168, 88, 56, 0.2]],
        haze: [170, 92, 60, 0.14],
        wash: [[150, 70, 45, 0.11], [110, 52, 70, 0.07]],
        edge: '#40201a',
        spore: true,
    },
    2: {
        sky: ['#05070d', '#0a1120', '#121b2b'],
        neb: [[70, 120, 165, 0.22], [30, 60, 120, 0.2], [150, 110, 60, 0.14]],
        haze: [125, 155, 190, 0.12],
        wash: [[95, 145, 190, 0.1], [56, 88, 128, 0.06]],
        edge: '#22304a',
    },
    3: {
        sky: ['#0d0407', '#1d0810', '#2b0d15'],
        neb: [[155, 40, 50, 0.26], [110, 30, 90, 0.2], [195, 95, 40, 0.16]],
        haze: [195, 115, 80, 0.13],
        wash: [[195, 95, 50, 0.1], [150, 50, 60, 0.07]],
        edge: '#3a1c22',
    },
    // #9596 the second road — ash-and-ember country beyond the wound: the
    // charcoal sky is the country the wound grew from, burnt down to embers.
    4: {
        sky: ['#0b0908', '#161110', '#221a15'],
        neb: [[190, 92, 42, 0.24], [122, 62, 32, 0.2], [212, 142, 72, 0.14]],
        haze: [182, 132, 92, 0.12],
        wash: [[162, 82, 42, 0.1], [92, 62, 46, 0.06]],
        edge: '#3a2a1c',
    },
}
// #8493 the hidden road's own sky: orbit's far side — bruised violets where the
// straight road keeps cold steel, the road's own atmosphere once the disc is
// taken. Same construction as its siblings: gradient, three nebulae, haze,
// wash, edge — only the palette is the road's own.
const SKY_ALT = {
    sky: ['#0a0512', '#150a20', '#221230'],
    neb: [[140, 70, 180, 0.22], [90, 40, 140, 0.2], [180, 90, 60, 0.12]],
    haze: [150, 100, 190, 0.12],
    wash: [[140, 90, 180, 0.1], [90, 60, 130, 0.06]],
    edge: '#3a2250',
}
// the loop's sky drift: loop 0 is the base sky; each loop tints it one step
// (cool → violet → ember), saturating at RAMP.cap — an endless loop keeps a
// steady sky rather than drifting forever
const LOOP_SKY = [null, 'rgba(70,110,170,0.05)', 'rgba(120,80,170,0.06)', 'rgba(185,80,60,0.07)']
// leg 3's horizon crust: a seeded jagged silhouette along the field floor —
// the bridgehead's own ground, dark against the ember sky, every crest wearing
// a 1px ember rim (hard pixels, the frame's one language)
const RIDGE = (() => {
    const r = mulberry(0xb71d5e)
    const pts = []
    for (let x = 0; x < W; x += 6) pts.push({ x, h: 5 + Math.round(r() * 18) })
    return pts
})()
// #8404 leg 1's mid-ground: the cabinet's signature parallax. The star layers
// and gradient washes alone faked depth — a real marrow has tissue at every
// distance. Seeded mounds rise off the field floor and vein-ribs hang from the
// ceiling, scrolling at 0.24× the camera and drifting with the tick, wrapping
// on a 640px period. Dark marrow umbers with one warm rim on each crest — the
// same pixel language as leg 3's RIDGE.
const MIDGROUND = (() => {
    const r = mulberry(0x8406)
    const items = []
    let x = 0
    while (x < 640) {
        const w = 26 + r() * 30
        items.push({ x, w, h: 26 + r() * 16, rib: r() > 0.6, rh: 26 + r() * 30 })
        x += w + 30 + r() * 70
    }
    return items
})()
// #11436 item 3 — leg 1's opening preview. The larvae-only first seconds had
// nothing but stars to read; the cabinet's own trick was a slab looming far
// ahead. Seeded silhouettes of the @300 floor slab (y0:130 → FIELD_BOT, the
// one #8024 set to ride the floor), painted dark against the far star layers
// at 0.1x parallax and faded out by camX 300 — the moment the real slab walks
// into frame, the preview has handed it off. Draw-only: zero sim surface, the
// wave rules stay as authored, and the #8024 teach-curve pins (measured with
// the scripted pilot, seed 1) see nothing new.
const OPENING_SILHOUETTES = (() => {
    const r = mulberry(0x11436)
    const items = []
    for (let x = 96; x < 300; x += 54) {
        items.push({
            x,
            w: 36 + Math.round(r() * 44),
            h: 34 + Math.round(r() * 26), // the real slab stands 84 (130→214)
            gun: r() > 0.45,
        })
    }
    return items
})()
// #12073 gap 3 (the fresh-eyes critique): the lane's own horizon. The mounds
// carried tissue at the floor and the vein-ribs at the ceiling, the motes and
// the washes carried light — but the middle third of the lane, where the
// pilot's eye lives, was dots over gradient: the flattest surface on the
// shelf (ART.md Rule 3, texture not flat fills). A distant ridge chain at
// 0.14x — slower than the mid-ground's 0.24x, so it reads as farther — gives
// the lane a horizon behind the action. Same atmospheric-perspective law as
// the #11436 preview: dark marrow against the sky, no warm rim and no lit
// core, so nothing here can be mistaken for collision geometry (#2938).
const MIDRIDGE = (() => {
    const r = mulberry(0x12073)
    const items = []
    let x = 0
    while (x < 640) {
        const w = 44 + r() * 52
        items.push({ x, w, h: 8 + r() * 12, spire: r() > 0.72, sh: 10 + r() * 10 })
        x += w + 26 + r() * 60
    }
    return items
})()
const rgba = (c, a) => `rgba(${c[0]},${c[1]},${c[2]},${a})`

export function drawBackground(ctx, camX, tick, leg = 1, loop = 0, routeSky = 0) {
    // #8493 the hidden road paints leg 2 its own sky — once the disc is taken
    // the world you fly through is the road's own, not the straight road's.
    // #8508 the road's sky rides through the bridgehead: the wound never
    // reverts, so the taken road's leg 3 wears the same violet as its leg 2.
    const biome = (routeSky === 1 && leg >= 2) ? SKY_ALT : (WORLD[leg] || WORLD[1])
    const grad = ctx.createLinearGradient(0, 0, 0, H)
    grad.addColorStop(0, biome.sky[0])
    grad.addColorStop(0.55, biome.sky[1])
    grad.addColorStop(1, biome.sky[2])
    ctx.fillStyle = grad
    ctx.fillRect(0, 0, W, H)
    // slow nebula bloomed behind the field — the biome's own colours
    const nx = ((-camX * 0.12) % (W * 2))
    const neb = ctx.createRadialGradient(nx + 230, 150, 10, nx + 230, 150, 130)
    neb.addColorStop(0, rgba(biome.neb[0], biome.neb[0][3]))
    neb.addColorStop(1, rgba(biome.neb[0], 0))
    ctx.fillStyle = neb
    ctx.fillRect(0, 0, W, H)
    const neb2 = ctx.createRadialGradient(((nx + 640) % (W * 2)) - 220, 70, 6, ((nx + 640) % (W * 2)) - 220, 70, 90)
    neb2.addColorStop(0, rgba(biome.neb[1], biome.neb[1][3]))
    neb2.addColorStop(1, rgba(biome.neb[1], 0))
    ctx.fillStyle = neb2
    ctx.fillRect(0, 0, W, H)
    const neb3 = ctx.createRadialGradient(W * 0.82 - (camX * 0.06) % 90, H * 0.62, 8, W * 0.82 - (camX * 0.06) % 90, H * 0.62, 64)
    neb3.addColorStop(0, rgba(biome.neb[2], biome.neb[2][3]))
    neb3.addColorStop(1, rgba(biome.neb[2], 0))
    ctx.fillStyle = neb3
    ctx.fillRect(0, 0, W, H)
    // the loop's drift: one deterministic tint step per loop, over the sky and
    // its nebulae — the stars stay crisp above it
    const drift = LOOP_SKY[Math.min(loop | 0, LOOP_SKY.length - 1)]
    if (drift) {
        ctx.fillStyle = drift
        ctx.fillRect(0, 0, W, H)
    }
    // faint distant haze along the field horizon — the biome's own atmosphere,
    // a soft band that gives the upper playfield depth instead of flat dark
    const haze = ctx.createLinearGradient(0, FIELD_TOP, 0, 68)
    haze.addColorStop(0, rgba(biome.haze, biome.haze[3]))
    haze.addColorStop(1, rgba(biome.haze, 0))
    ctx.fillStyle = haze
    ctx.fillRect(0, FIELD_TOP, W, 68 - FIELD_TOP)
    // a soft energy wash low in the field, behind the ship pool — a faint glow
    // that lifts the mid-field instead of a flat sky
    const wash = ctx.createRadialGradient(W * 0.5, FIELD_BOT + 14, 20, W * 0.5, FIELD_BOT + 14, 152)
    wash.addColorStop(0, rgba(biome.wash[0], biome.wash[0][3]))
    wash.addColorStop(0.55, rgba(biome.wash[1], biome.wash[1][3]))
    wash.addColorStop(1, rgba(biome.wash[1], 0))
    ctx.fillStyle = wash
    ctx.fillRect(0, 0, W, H)
    // #8024 the wound breathes: a slow membrane wash pulsing with the tick —
    // the interior's own tide, low behind the field
    if (leg === 1) {
        const br = 0.045 + 0.03 * Math.sin(tick * 0.018)
        const breath = ctx.createRadialGradient(W * 0.5, H * 0.52, 26, W * 0.5, H * 0.52, 190)
        breath.addColorStop(0, `rgba(168,88,56,${br.toFixed(3)})`)
        breath.addColorStop(1, 'rgba(168,88,56,0)')
        ctx.fillStyle = breath
        ctx.fillRect(0, 0, W, H)
    }
    // four parallax layers, far to near: far = sparse, small, dim blue-gray;
    // near = dense, large, bright white-cyan; about a third of the near
    // brightest burn warm. The colony's interior swaps the cold sky for the
    // wound's own motes — spore-light drifting in the marrow (#8024)
    // #9802 rung-7: the spore tiers sink two luminance steps below the star
    // ladder — the field reads as marrow depth behind the action, not a
    // confetti wall competing with threats; the far-to-near ramp and the
    // 1px/2px grammar are untouched, only the steps drop.
    const F = [0.13, 0.27, 0.46, 0.75]
    const spore = !!biome.spore
    for (let l = 0; l < 4; l++) {
        for (const st of STARS[l]) {
            const sx = ((st.x - camX * F[l] - tick * (0.012 + l * 0.009)) % W + W) % W
            const tw = st.b > 0.82 && ((tick >> 3) + (st.x | 0)) % 6 === 0 ? 1 : 0
            const warm = l === 3 && st.b > 0.74 && ((st.x | 0) % 3 === 0)
            // brightest stars get a hard-edged pixel sparkle: a dim 4-way plus
            // hugging the core — the feathered radial bloom this replaced (#5447)
            // read as lens bokeh at play scale; one chunky pixel language
            if (l >= 2 && st.b > 0.78) {
                ctx.fillStyle = spore ? 'rgba(255,190,110,0.14)' : warm ? 'rgba(255,190,110,0.28)' : 'rgba(150,180,215,0.24)'
                const bx = sx | 0, by = st.y | 0
                const sz = l === 3 ? 2 : 1
                ctx.fillRect(bx - 1, by, 1, sz)
                ctx.fillRect(bx + sz, by, 1, sz)
                ctx.fillRect(bx, by - 1, sz, 1)
                ctx.fillRect(bx, by + sz, sz, 1)
            }
            let fill
            if (l === 3)
                fill = tw ? (spore ? '#d9a878' : warm ? '#ffedd6' : '#ffffff') : (spore ? '#b9855c' : warm ? '#ffcf96' : '#c8dcff')
            else if (l === 2)
                fill = spore ? (st.b > 0.85 ? '#b08058' : '#8a5c3c') : (st.b > 0.85 ? '#c4dcf4' : '#89aed4')
            else if (l === 1)
                fill = spore ? '#5e3c28' : '#5e76a0'
            else
                fill = spore ? '#342014' : '#2a3a58'
            const sz = l === 3 ? 2 : l === 2 && st.b > 0.85 ? 2 : 1
            ctx.fillStyle = fill
            ctx.fillRect(sx | 0, st.y | 0, sz, sz)
        }
    }
    // #11436 item 3: the opening preview — the @300 floor slab's silhouette
    // looming in the far distance through the larvae-only first seconds.
    // Drawn BEFORE the mid-ground so the marrow mounds occlude it: it reads
    // as the farthest thing in the frame, and it fades as the real slab
    // arrives (camX 300) — the preview hands off, it never competes.
    if (leg === 1 && camX < 300) {
        const alpha = 0.5 * Math.min(1, (300 - camX) / 60)
        const off = camX * 0.1
        ctx.globalAlpha = alpha
        for (const s of OPENING_SILHOUETTES) {
            const sx = Math.round(s.x - off)
            if (sx + s.w < 0 || sx > W) continue
            const w = Math.round(s.w), h = Math.round(s.h)
            // the band: near-background umber with one shade-lighter seam —
            // atmospheric perspective, NOT the slab's own lit plate: a
            // silhouette the pilot could mistake for collision geometry is
            // the #2938 lip again, so no warm rim and no lit core here
            ctx.fillStyle = '#1a120c'
            ctx.fillRect(sx, FIELD_BOT - h, w, h)
            ctx.fillStyle = '#241a12'
            for (let px = 4; px < w - 6; px += 14) ctx.fillRect(sx + px, FIELD_BOT - h + 3, 10, Math.max(4, h - 6))
            // the gun: a housing on the top face, barrel pointed down the
            // lane the way the slab's turret will aim — same dark, no spark
            if (s.gun) {
                const gx = sx + Math.round(w / 2)
                ctx.fillStyle = '#241a12'
                ctx.fillRect(gx - 5, FIELD_BOT - h - 7, 10, 7)
                ctx.fillStyle = '#2e2216'
                ctx.fillRect(gx - 9, FIELD_BOT - h - 4, 4, 2)
            }
        }
        ctx.globalAlpha = 1
    }
    // #12073 gap 3: the lane's horizon — the distant ridge chain rides under
    // the mote tiers (it occludes them, the way the mid-ground will) and above
    // nothing else: the mounds and the ribs stay nearer, the ridge is farther.
    if (leg === 1) {
        const off = (camX * 0.14 + tick * 0.004) % 640
        for (const m of MIDRIDGE) {
            for (let k = -1; k <= 1; k++) {
                const bx = Math.round(m.x - off + k * 640)
                if (bx + m.w < 0 || bx > W) continue
                const mw = Math.round(m.w)
                const mh = Math.round(m.h)
                const by = 132 - mh
                // #13275 rung-7: the ridge wore the frame's darkest flat value —
                // a hole punched in the sky while the FARTHER opening silhouette
                // carried the lift (#1a120c + #241a12 seam). Atmospheric
                // perspective, restored: body one shade under the local sky
                // (#1c0c07 mid), the silhouette's own seam as the crest line on
                // an eroded 1px-notch profile so the top is not a UI slab,
                // seeded grain in the body, a crest rim at half the mounds'
                // strength (distance), and a base haze so the foot dissolves
                // into the atmosphere instead of ending on a hard line.
                const g0 = (m.x * 17 + mh * 5) | 0
                for (let px = 0; px < mw; px++) {
                    const drop = ((g0 + px * 7) % 11) < 2 ? 1 : 0
                    const top = by + drop
                    ctx.fillStyle = '#150a06'
                    ctx.fillRect(bx + px, top, 1, 132 - top)
                    ctx.fillStyle = drop ? '#1d1009' : '#241a12'
                    ctx.fillRect(bx + px, top, 1, 1)
                    if (!drop) {
                        ctx.fillStyle = 'rgba(198,90,45,0.3)'
                        ctx.fillRect(bx + px, top + 1, 1, 1)
                    }
                }
                // grain in the body: two far umbers, keyed in ridge-local coords
                // so the texture rides the scroll instead of shimmering (#11626)
                for (let px = 2; px < mw - 2; px += 3) {
                    const g = (px * 61 + g0) % 19
                    ctx.fillStyle = g % 2 ? '#1d1009' : '#100704'
                    ctx.fillRect(bx + px, by + 3 + ((g * 3) % Math.max(3, mh - 5)), 1, 1)
                }
                // base haze: the foot dissolves, a 2px veil of the sky's own air
                ctx.fillStyle = 'rgba(170,92,60,0.1)'
                ctx.fillRect(bx, 130, mw, 2)
                if (m.spire) {
                    const sh = Math.round(m.sh)
                    const sx = bx + Math.round(mw / 2)
                    ctx.fillStyle = '#150a06'
                    ctx.fillRect(sx, by - sh, 3, sh)
                    ctx.fillStyle = '#241a12'
                    ctx.fillRect(sx, by - sh, 1, sh)
                    ctx.fillStyle = 'rgba(198,90,45,0.3)'
                    ctx.fillRect(sx, by - sh, 2, 1)
                }
            }
        }
    }
    // #8404 leg 1's mid-ground: marrow mounds rising off the field floor and
    // vein-ribs hanging from the ceiling — a true middle layer between the
    // gradient wash and the spore field, scrolling slower than the near stars
    // (0.24× camX) and wrapping on a 640px period. The parallax signature the
    // wash alone could not carry. Drawn AFTER the mote layers (#9805): the
    // mid-ground occludes the spores the way legs 2/3's ground occludes their
    // stars — no mote lands on the corridor's own flesh.
    if (leg === 1) {
        const off = (camX * 0.24 + tick * 0.008) % 640
        for (const m of MIDGROUND) {
            for (let k = -1; k <= 1; k++) {
                const bx = Math.round(m.x - off + k * 640)
                if (bx + m.w < 0 || bx > W) continue
                const mw = Math.round(m.w)
                const mh = Math.round(m.h)
                // mound: stacked rects narrowing upward, three marrow umbers,
                // a 1px warm rim on the crest where the wound's light catches
                ctx.fillStyle = '#241009'
                ctx.fillRect(bx, FIELD_BOT - Math.round(mh * 0.55), mw, Math.round(mh * 0.55))
                ctx.fillStyle = '#2b140c'
                ctx.fillRect(bx + 3, FIELD_BOT - Math.round(mh * 0.8), mw - 6, Math.round(mh * 0.8) - Math.round(mh * 0.55))
                const cw = Math.max(4, mw - 12)
                const cx = bx + Math.round((mw - cw) / 2)
                ctx.fillStyle = '#331a10'
                ctx.fillRect(cx, FIELD_BOT - mh, cw, Math.round(mh * 0.2))
                // Tissue on every body (#11626): three flat umbers read as
                // value-matched boxes against the wash and the cabinet's
                // parallax signature vanished. Leg 3's crust language at
                // mid-ground strength — a visible 1px crest rim, seeded grain
                // and panel seams keyed in mound-local coords so the texture
                // rides the scroll instead of shimmering. Restraint holds:
                // nothing lighter than the cap umber, no lit core (#2938).
                const y1 = FIELD_BOT - Math.round(mh * 0.55)
                const g0 = (m.x * 31 + Math.round(mh) * 7) | 0
                for (let px = 2; px < mw - 2; px += 3) {
                    const g = (px * 73 + g0) % 23
                    ctx.fillStyle = g % 2 ? '#1a0b06' : '#331a10'
                    ctx.fillRect(bx + px, y1 + ((g * 5) % Math.max(4, FIELD_BOT - y1 - 2)), 1, 1)
                    const g2 = (px * 41 + g0 * 3) % 19
                    if (g2 < 8) {
                        const y2 = FIELD_BOT - Math.round(mh * 0.8)
                        if (y1 - y2 > 4) {
                            ctx.fillStyle = g2 % 2 ? '#241009' : '#331a10'
                            ctx.fillRect(bx + 3 + px, y2 + ((g2 * 7) % (y1 - y2 - 2)), 1, 1)
                        }
                    }
                }
                // panel seams: 1px darker columns marching up the lower body
                ctx.fillStyle = '#1a0b06'
                for (let px = 6; px < mw - 4; px += 9) ctx.fillRect(bx + px, y1 + 2, 1, Math.max(2, FIELD_BOT - y1 - 2))
                ctx.fillStyle = 'rgba(198,90,45,0.55)'
                ctx.fillRect(cx, FIELD_BOT - mh, cw, 1)
                // vein-rib: a 2px strand out of the ceiling flesh, its tip
                // glowing in the open corridor below the wall band
                if (m.rib) {
                    const rx = bx + Math.round(mw / 2)
                    const rh = Math.round(m.rh)
                    ctx.fillStyle = '#241009'
                    ctx.fillRect(rx, FIELD_TOP, 2, rh)
                    ctx.fillStyle = '#331a10'
                    ctx.fillRect(rx, FIELD_TOP, 1, rh)
                    ctx.fillStyle = 'rgba(255,138,80,0.45)'
                    ctx.fillRect(rx - 1, FIELD_TOP + rh, 4, 2)
                }
            }
        }
    }
    // the area's own ground — drawn over the stars so the horizon occludes
    // them: leg 2's planet limb, leg 3's crust. Leg 1 is the colony interior
    // — its ground is the wound's own bands, drawn with the field (#8024).
    if (leg === 2) {
        // high orbit — the planet's dark limb under the field, one cold rim
        // pixel where crust meets sky (the fortress was cut from this world)
        ctx.fillStyle = '#070c14'
        ctx.beginPath()
        ctx.arc(160, 568, 372, 0, Math.PI * 2)
        ctx.fill()
        ctx.strokeStyle = 'rgba(78,118,158,0.5)'
        ctx.lineWidth = 1
        ctx.beginPath()
        ctx.arc(160, 568, 372, 0, Math.PI * 2)
        ctx.stroke()
    } else if (leg === 3) {
        // the bridgehead — a seeded jagged crust along the field floor, dark
        // against the ember sky, every crest wearing a 1px ember rim.
        // #8508 on the taken road the crust is the wound's own: violet-dark
        // with a violet rim — the road never reverts to the straight road's
        // ground, from the sky down.
        const crustFill = routeSky === 1 ? '#120616' : '#150608'
        const crustRim = routeSky === 1 ? 'rgba(170,100,230,0.5)' : 'rgba(198,90,45,0.55)'
        ctx.fillStyle = crustFill
        ctx.beginPath()
        ctx.moveTo(-2, H + 2)
        for (const p of RIDGE) ctx.lineTo(p.x, FIELD_BOT - p.h)
        ctx.lineTo(W + 2, H + 2)
        ctx.closePath()
        ctx.fill()
        ctx.fillStyle = crustRim
        for (const p of RIDGE) ctx.fillRect(p.x, FIELD_BOT - p.h, 6, 1)
    }
    // CRT vignette: corners deepen the way a real cabinet's film does —
    // felt across the whole frame, no sprites involved
    const vin = ctx.createRadialGradient(W / 2, H / 2, H * 0.34, W / 2, H / 2, H * 0.98)
    vin.addColorStop(0, 'rgba(0,0,6,0)')
    vin.addColorStop(1, 'rgba(0,0,6,0.42)')
    ctx.fillStyle = vin
    ctx.fillRect(0, 0, W, H)
    // playfield boundary hairlines (cabinet framing) — the biome's own edge
    ctx.fillStyle = biome.edge
    ctx.fillRect(0, FIELD_TOP - 2, W, 1)
    ctx.fillRect(0, FIELD_BOT + 2, W, 1)
}

// --------------------------------------------------------------- pieces ----
// #8493 the disc at the gate: the cabinet's hidden entrance, drawn in the
// frame's own language — hard rings, a dark eye, spokes that turn while it
// lives. Amber rim for the pull, violet core for the wrong-side hum; the
// pulse breathes at the cascade's tempo so it reads as alive, not decor.
export function drawPortal(ctx, portal, camX, tick) {
    const x = Math.round(portal.x - camX)
    const y = Math.round(portal.y)
    const r = PORTAL.r
    const pulse = 1 + Math.sin(tick * 0.12) * 0.08
    // outer ring — two hard rims, the turning teeth between them
    ctx.strokeStyle = '#d8a040'
    ctx.lineWidth = 2
    ctx.beginPath(); ctx.arc(x, y, r * pulse, 0, Math.PI * 2); ctx.stroke()
    ctx.strokeStyle = '#7c5820'
    ctx.lineWidth = 1
    ctx.beginPath(); ctx.arc(x, y, (r - 4) * pulse, 0, Math.PI * 2); ctx.stroke()
    // turning spokes — eight hard pixels' worth, the machine's own clockwork
    ctx.fillStyle = '#d8a040'
    for (let i = 0; i < 8; i++) {
        const a = tick * 0.03 + (i * Math.PI) / 4
        const rx = Math.round(x + Math.cos(a) * (r - 7))
        const ry = Math.round(y + Math.sin(a) * (r - 7))
        ctx.fillRect(rx - 1, ry - 1, 3, 3)
    }
    // the eye — dark, then the wrong-side hum at its heart
    ctx.fillStyle = '#0a0512'
    ctx.beginPath(); ctx.arc(x, y, (r - 9) * pulse, 0, Math.PI * 2); ctx.fill()
    ctx.fillStyle = tick % 24 < 14 ? '#b45ae0' : '#7838a8'
    ctx.beginPath(); ctx.arc(x, y, 4 + Math.round(pulse), 0, Math.PI * 2); ctx.fill()
    ctx.fillStyle = '#e8c8ff'
    ctx.fillRect(x - 1, y - 1, 2, 2)
}

export function drawShip(ctx, ship, camX) {
    if (ship.dead) return
    // mercy state reads as a SHIELD, not as a missing ship (#2818: full-invisible
    // flicker frames over a bright starfield looked like a dropped sprite).
    // #6304: the shield is the hull's own cyan tint blinking on the ghost frames —
    // the old strokeRect marquee read as a selection artifact on the attract card.
    const ghost = ship.inv > 0 && (ship.inv >> 2) % 2 === 0
    const f = (ship.anim >> 2) % 2
    const sx = Math.round(ship.x - camX) - 13, sy = Math.round(ship.y) - 8
    ctx.drawImage(ghost ? SPR.shipShield[f] : SPR.ship[f], sx, sy)
}

// seat two (S4): same silhouette in the 2P blue livery; a human at the seat
// gets a thin cyan halo so the takeover reads at a glance
export function drawShipWing(ctx, w, camX) {
    if (!w || w.dead || w.out) return
    // #6304: same shield-as-hull treatment as seat one (see drawShip)
    const ghost = w.inv > 0 && (w.inv >> 2) % 2 === 0
    const f = (w.anim >> 2) % 2
    const sx = Math.round(w.x - camX) - 13, sy = Math.round(w.y) - 8
    ctx.drawImage(ghost ? SPR.wingShield[f] : SPR.wingShip[f], sx, sy)
    if (w.human) {
        ctx.strokeStyle = 'rgba(138,224,255,0.35)'
        ctx.lineWidth = 1
        ctx.strokeRect(sx - 3.5, sy - 3.5, 33, 23)
    }
}

export function drawLarva(ctx, e, camX) {
    ctx.drawImage(SPR.larva[(e.anim >> 2) % 2], Math.round(e.x - camX) - 7, Math.round(e.y) - 5)
}

export function drawTurret(ctx, e, camX) {
    const x = Math.round(e.x - camX), y = Math.round(e.y)
    if (e.wall) {
        // #8024 the wound's own gun: a flesh socket set INTO the band, the
        // barrel riding the corridor's edge (aim points down the tunnel).
        // The socket stays inside the band; only the barrel clears the face —
        // a protruding housing is a lip the pilot must un-see (#2938).
        ctx.fillStyle = '#3a2418'
        ctx.fillRect(x - 6, y - 5, 12, 10)
        ctx.fillStyle = '#221410'
        ctx.fillRect(x - 4, y - 3, 8, 6)
        const a = e.aim || Math.PI
        ctx.strokeStyle = '#54301c'
        ctx.lineWidth = 2
        ctx.beginPath()
        ctx.moveTo(x, y)
        ctx.lineTo(x + Math.cos(a) * 8, y + Math.sin(a) * 8)
        ctx.stroke()
        if (e.anim < 5) { ctx.fillStyle = '#ff9a5c'; ctx.fillRect(x + Math.cos(a) * 8 - 1, y + Math.sin(a) * 8 - 1, 3, 3) }
        // the vein spark — the wound's lit core, warm where the field's is cyan
        ctx.fillStyle = '#ff8a50'
        ctx.fillRect(x - 1, y - 1, 2, 2)
        return
    }
    ctx.fillStyle = '#5a606c'
    ctx.fillRect(x - 7, y - 3, 14, 7)
    ctx.fillStyle = '#b8bec9'
    ctx.fillRect(x - 5, y - 6, 10, 4)
    ctx.fillStyle = '#8a929e'
    ctx.fillRect(x - 3, y - 8, 6, 2)
    // barrel tracks the ship
    const a = e.aim || Math.PI
    ctx.strokeStyle = '#d8dee8'
    ctx.lineWidth = 2
    ctx.beginPath()
    ctx.moveTo(x, y - 3)
    ctx.lineTo(x + Math.cos(a) * 8, y - 3 + Math.sin(a) * 8)
    ctx.stroke()
    if (e.anim < 5) { ctx.fillStyle = '#ffd23c'; ctx.fillRect(x + Math.cos(a) * 8 - 1, y - 3 + Math.sin(a) * 8 - 1, 3, 3) }
    ctx.fillStyle = '#37d0ff'
    ctx.fillRect(x - 1, y - 5, 2, 2)
}

export function drawPod(ctx, e, camX) {
    ctx.drawImage(SPR.pod[(e.anim >> 3) % 2], Math.round(e.x - camX) - 8, Math.round(e.y) - 6)
}

// #2835 bit carrier: an armoured ferry with a lit cargo bay — the bits glow
// behind the ribs, so the payload reads before the shot that frees it.
export function drawBitPod(ctx, e, camX) {
    const x = Math.round(e.x - camX), y = Math.round(e.y)
    ctx.fillStyle = '#20263c'
    ctx.fillRect(x - 13, y - 9, 26, 18)
    ctx.fillStyle = '#46506c'
    ctx.fillRect(x - 11, y - 7, 22, 14)
    ctx.fillStyle = '#5e6c8e'
    ctx.fillRect(x - 13, y - 9, 26, 2)
    ctx.fillRect(x - 13, y + 7, 26, 2)
    ctx.fillStyle = '#0c1018'
    ctx.fillRect(x - 8, y - 4, 16, 8) // cargo bay
    for (let i = 0; i < e.n; i++) {
        ctx.fillStyle = ((e.anim >> 3) % 2) ? '#c9ff5c' : '#9ac93c'
        ctx.fillRect(x - 6 + i * 5, y - 2, 4, 4)
    }
    ctx.fillStyle = '#7c8ab0'
    ctx.fillRect(x - 12, y - 3, 2, 2) // jaw rivets
    ctx.fillRect(x - 12, y + 1, 2, 2)
}

// #2934 the duelist: a crimson dart that faces its prey. The eye is the
// clock — gold while it reloads, a white-hot blink over the last window
// before the round (the sim's cd, read honestly); windup shudders the whole
// hull white; the dash drags a hot streak. Nothing here is state — e.cd and
// e.state are sim truth, the light is just telling you what they already say.
export function drawDuelist(ctx, e, camX) {
    const x = Math.round(e.x - camX), y = Math.round(e.y)
    if (e.state === 'dash') { // the pass leaves heat behind it — #2938: three rows
        // thick, not two, because 1.75 px/tick over a 2 px trail reads as a hair
        // line at phone scale; the streak is the "here it comes" and must be seen
        ctx.fillStyle = 'rgba(255,120,60,0.45)'
        ctx.fillRect(x + 8, y - 1, 7, 3)
        ctx.fillStyle = 'rgba(255,210,120,0.30)'
        ctx.fillRect(x + 15, y - 1, 5, 3)
    }
    if (e.state === 'dash' && e.flashT > 0) { // #2938 the release flash: the crouch
        ctx.fillStyle = e.flashT > 4 ? 'rgba(255,240,200,0.75)' : 'rgba(255,170,100,0.40)' // ends with a bang, not a whisper
        ctx.fillRect(x - 12, y - 4, 6, 8)
    }
    const shake = e.state === 'windup' && (e.anim >> 1) % 2 === 0 ? 1 : 0
    const sx = x + shake // the crouch trembles
    // swept-back wings (trailing right, nose at the prey's side)
    ctx.fillStyle = '#7a1430'
    ctx.fillRect(sx, y - 9, 7, 4)
    ctx.fillRect(sx, y + 5, 7, 4)
    // hull
    ctx.fillStyle = '#a81f42'
    ctx.fillRect(sx - 3, y - 5, 10, 10)
    ctx.fillStyle = e.state === 'windup' ? '#e0506e' : '#d43a5c'
    ctx.fillRect(sx - 1, y - 3, 7, 6)
    // nose-cannon — the gun is where the eye is
    ctx.fillStyle = '#5c1024'
    ctx.fillRect(sx - 8, y - 2, 5, 4)
    ctx.fillStyle = '#2a0810'
    ctx.fillRect(sx + 6, y - 4, 3, 8) // engine claw
    // the eye: gold on the cooldown, a searing blink at the shot's edge
    const hot = e.cd <= DUEL.warn
    ctx.fillStyle = hot && (e.anim >> 2) % 2 === 0 ? '#fff2b0' : '#ffd23c'
    ctx.fillRect(sx - 5, y - 1, 3, 2)
    if (hot) { // #2938 the warn halo widens as the round loads — a 2 px eye is
        // the whole warning at 320 px, so the light grows ahead of the nose and
        // the closer the shot, the wider it spills: phone-scale telegraph
        const grow = 1 - Math.max(0, Math.min(DUEL.warn, e.cd)) / DUEL.warn
        const hw = 10 + Math.round(4 * grow), hh = 8 + Math.round(2 * grow)
        ctx.fillStyle = 'rgba(255,242,176,0.15)'
        ctx.fillRect(sx - 3 - hw, y - hh, (hw + 5) * 2, hh * 2)
        ctx.fillStyle = 'rgba(255,242,176,0.38)'
        ctx.fillRect(sx - 8, y - 3, 8, 6)
    }
}

// #2937 the sting — the carrier's answer: a small hot cyan dart riding its
// committed line. The nose points down its own velocity; the line was aimed
// at launch and is never corrected, and the art says so honestly — a straight
// streak behind it, no rudder, no eye tracking you.
// #7981 Gondran — the Stage-1 ring: a master core wearing a turning circle of
// orbs. The orbs ride the house's enemy greens with a cold white band; the core
// is the hearts' Bydo red, and once the ring falls its rim opens white-hot —
// the exposed answer the cabinet asks for. The cascade collapses the circle
// inward under a flaring heart.
export function drawGond(ctx, e, camX) {
    const x = Math.round(e.x - camX), y = Math.round(e.y)
    const ring = e.orbs.some((o) => o.hp > 0)
    const k = e.dyingT > 0 ? e.dyingT / 46 : 1
    ctx.save()
    ctx.translate(x, y)
    // the tethers: faint energy lines core-to-orb while the circle turns
    if (e.dyingT === 0) {
        ctx.strokeStyle = 'rgba(120,220,255,0.16)'
        ctx.lineWidth = 1
        for (let i = 0; i < e.orbs.length; i++) {
            if (e.orbs[i].hp <= 0) continue
            const a = e.ang + (i * Math.PI * 2) / e.orbs.length
            ctx.beginPath()
            ctx.moveTo(0, 0)
            ctx.lineTo(Math.cos(a) * GOND.r * k, Math.sin(a) * GOND.r * k)
            ctx.stroke()
        }
    }
    // the orbs: shaded pods, one fill each voice of the larva family
    for (let i = 0; i < e.orbs.length; i++) {
        const o = e.orbs[i]
        if (o.hp <= 0) continue
        const a = e.ang + (i * Math.PI * 2) / e.orbs.length
        const ox = Math.round(Math.cos(a) * GOND.r * k), oy = Math.round(Math.sin(a) * GOND.r * k)
        ctx.fillStyle = '#3f6a1a'
        ctx.fillRect(ox - 4, oy - 3, 8, 6)
        ctx.fillRect(ox - 3, oy - 4, 6, 8)
        ctx.fillStyle = '#6f9a26'
        ctx.fillRect(ox - 3, oy - 3, 5, 5)
        ctx.fillStyle = '#c2e86a'
        ctx.fillRect(ox - 2, oy - 3, 3, 2) // top-lit shoulder
        ctx.fillStyle = '#e8fbff'
        ctx.fillRect(ox - 1, oy - 1, 2, 2) // the cold band
        if (o.flash > 0) {
            ctx.fillStyle = '#ffffff'
            ctx.fillRect(ox - 4, oy - 4, 8, 8)
        }
    }
    // the master core: the hearts' red, plus-shaded into a circle
    ctx.fillStyle = '#5a1420'
    ctx.fillRect(-8, -6, 16, 12); ctx.fillRect(-6, -8, 12, 16)
    ctx.fillStyle = '#a01828'
    ctx.fillRect(-6, -5, 12, 10); ctx.fillRect(-5, -6, 10, 12)
    ctx.fillStyle = '#e04050'
    ctx.fillRect(-3, -3, 6, 6)
    ctx.fillStyle = '#ffd0d0'
    ctx.fillRect(-2, -2, 2, 2) // the glint
    if (!ring && e.dyingT === 0) {
        // exposed: the rim opens white-hot on a slow pulse — the answer shows
        const pulse = 0.35 + 0.25 * Math.sin(e.t * 0.25)
        ctx.strokeStyle = `rgba(232,251,255,${pulse.toFixed(2)})`
        ctx.lineWidth = 2
        ctx.strokeRect(-10, -10, 20, 20)
    }
    if (e.dyingT > 0) {
        // the cascade: the heart flares and swallows the frame line
        const f = 1 - k
        ctx.fillStyle = `rgba(255,240,220,${(0.7 * (1 - f)).toFixed(2)})`
        ctx.fillRect(-14 * f - 2, -14 * f - 2, 28 * f + 4, 28 * f + 4)
    }
    ctx.restore()
}

export function drawSting(ctx, e, camX) {
    const x = Math.round(e.x - camX), y = Math.round(e.y)
    ctx.save()
    ctx.translate(x, y)
    ctx.rotate(Math.atan2(e.vy, e.vx))
    ctx.fillStyle = 'rgba(120,220,255,0.35)' // engine heat drags behind the flight line
    ctx.fillRect(-12, -1, 6, 2)
    ctx.fillStyle = 'rgba(232,251,255,0.30)'
    ctx.fillRect(-16, -1, 4, 2)
    ctx.fillStyle = '#12303c'
    ctx.fillRect(-6, -3, 12, 6)
    ctx.fillStyle = '#2ec4e6'
    ctx.fillRect(-4, -2, 9, 4)
    ctx.fillStyle = '#e8fbff'
    ctx.fillRect(4, -1, 3, 2) // the point that was aimed where you were
    ctx.restore()
}

// #8117 the crawler — the mob from BEHIND: a segmented Bydo crawler in the
// house enemy greens (the gond orbs' own family), three pairs of legs stepping
// on e.anim, and a gold gun-port that blinks before it speaks — the turret's
// telegraph language worn on the wrong end of the sky. It faces right: the
// edge it climbs in from is the one the nose-worn Force cannot answer.
export function drawCrawler(ctx, e, camX) {
    const x = Math.round(e.x - camX), y = Math.round(e.y)
    if (e.state === 'leave') { // the charge drags heat behind it, the duelist's own idiom
        ctx.fillStyle = 'rgba(194,232,106,0.30)'
        ctx.fillRect(x - 16, y - 2, 6, 3)
        ctx.fillStyle = 'rgba(194,232,106,0.16)'
        ctx.fillRect(x - 23, y - 1, 5, 2)
    }
    // legs first — they step UNDER the shell, three pairs, phase-offset so the
    // stride reads as legs and not as a sliding box
    ctx.fillStyle = '#2c4a12'
    for (let i = 0; i < 3; i++) {
        const lx = x - 6 + i * 5
        const step = Math.round(Math.sin(e.anim * 0.2 + i * 2.4) * 2)
        ctx.fillRect(lx - 1, y + 3, 2, 4)
        ctx.fillRect(lx - 1 + step, y + 6, 3, 2) // the foot plants ahead of the swing
    }
    // the carapace: three segments, dark shell / mid plate / top-lit shoulder,
    // seams between them dark as the gond orbs' shadow side
    ctx.fillStyle = '#3f6a1a'
    ctx.fillRect(x - 9, y - 4, 6, 8)   // abdomen
    ctx.fillRect(x - 3, y - 5, 6, 10)  // mid segment
    ctx.fillRect(x + 3, y - 4, 5, 8)   // head
    ctx.fillStyle = '#6f9a26'
    ctx.fillRect(x - 8, y - 3, 4, 5)
    ctx.fillRect(x - 2, y - 4, 4, 7)
    ctx.fillRect(x + 4, y - 3, 3, 5)
    ctx.fillStyle = '#c2e86a'
    ctx.fillRect(x - 8, y - 4, 4, 1)
    ctx.fillRect(x - 2, y - 5, 4, 1)
    ctx.fillRect(x + 4, y - 4, 3, 1)
    ctx.fillStyle = '#26400f'
    ctx.fillRect(x - 3, y - 4, 1, 8) // the seams
    ctx.fillRect(x + 3, y - 3, 1, 6)
    // the gun-port: dim gold at rest, and a searing blink as the round loads —
    // the duel's own law (gold on the cooldown, white-hot at the edge)
    const hot = e.state === 'hold' && e.cd <= 8
    ctx.fillStyle = '#5a606c'
    ctx.fillRect(x + 8, y - 1, 3, 3) // the barrel
    ctx.fillStyle = hot && (e.anim >> 2) % 2 === 0 ? '#fff2b0' : hot ? '#ffd23c' : '#7a5c14'
    ctx.fillRect(x + 9, y - 1, 2, 2) // the port that speaks
    if (hot) { // the halo widens ahead of the muzzle — seen from behind, in time
        ctx.fillStyle = 'rgba(255,210,60,0.18)'
        ctx.fillRect(x + 8, y - 4, 8, 8)
    }
}

export function drawMissile(ctx, m, camX) {    const x = Math.round(m.x - camX), y = Math.round(m.y)
    ctx.save()
    ctx.translate(x, y)
    ctx.rotate(m.a)
    ctx.drawImage(SPR.missile[(m.t >> 2) % 2], -6, -3)
    ctx.restore()
}

// #8957 the pilot's homing pair rides the shots array as kind 'm' — the same
// rotating silhouette language as the hunter's, in the M pod's amber
export function drawMsl(ctx, q, camX) {
    ctx.save()
    ctx.translate(Math.round(q.x - camX), Math.round(q.y))
    ctx.rotate(q.a)
    ctx.drawImage(SPR.msl[(q.id + Math.floor((q.t || 0) / 3)) % 2], -6, -3)
    ctx.restore()
}

// #9855 the crystal ladder's bolt — kind 'f'. Each crystal keeps its own
// silhouette: red is the fast dart (long, thin, hot tip), blue the rebounding
// wave-bead (a diamond with a tail that shows the bounce), yellow the heavy
// ground-breaker (a wide slab with a white-hot leading edge).
export function drawCrystalBolt(ctx, q, camX) {
    const x = Math.round(q.x - camX), y = Math.round(q.y)
    const cr = q.crystal ?? 'r'
    // scout r38 (#11790): a tail-worn bolt sails backwards — mirror the
    // silhouette so the head leads the flight instead of trailing it
    ctx.save()
    if (q.dir === -1) { ctx.translate(x, y); ctx.scale(-1, 1); ctx.translate(-x, -y) }
    if (cr === 'y') {
        ctx.fillStyle = '#8a6a10'
        ctx.fillRect(x - 3, y - 2, 7, 4)
        ctx.fillStyle = '#ffd23c'
        ctx.fillRect(x - 2, y - 1, 5, 2)
        ctx.fillStyle = '#fff4c0'
        ctx.fillRect(x + 2, y - 1, 2, 2)
    } else if (cr === 'b') {
        ctx.fillStyle = '#2e7ad0'
        ctx.fillRect(x - 2, y - 1, 4, 2); ctx.fillRect(x - 1, y - 2, 2, 4)
        ctx.fillStyle = '#8ae0ff'
        ctx.fillRect(x - 1, y - 1, 2, 2)
        ctx.fillStyle = '#eaffff'
        ctx.fillRect(x, y - 1, 1, 1)
        ctx.fillStyle = '#2e7ad0' // the tail points against the drift — the bounce reads
        ctx.fillRect(x - 1, y + (q.vy > 0 ? -3 : 2), 2, 1)
    } else {
        ctx.fillStyle = '#8a2410'
        ctx.fillRect(x - 4, y - 1, 3, 2)
        ctx.fillStyle = '#ff5a3c'
        ctx.fillRect(x - 1, y - 1, 4, 2)
        ctx.fillStyle = '#ffc8b8'
        ctx.fillRect(x + 3, y - 1, 2, 2)
    }
    ctx.restore()
}

export function drawBullet(ctx, b, camX) {
    if (b.dart) { // #2938 the duelist's own round: a crimson dart that reads as
        // ITS gun before your eye finds the shooter — hull colours, hot tip,
        // never the shared grey bullet the turrets and dreads spend.
        ctx.save()
        ctx.translate(Math.round(b.x - camX), Math.round(b.y))
        ctx.rotate(Math.atan2(b.vy, b.vx))
        ctx.fillStyle = '#7a1430'
        ctx.fillRect(-4, -1, 3, 2) // fletching, dark as the hunter's wings
        ctx.fillStyle = '#d43a5c'
        ctx.fillRect(-1, -1, 5, 2) // body, the hull's own red
        ctx.fillStyle = '#ff8aa0'
        ctx.fillRect(4, -1, 2, 2) // the hot point riding at you
        ctx.restore()
        return
    }
    if (b.warm) { // #8024 the wound's own tracer: an ember riding the corridor's
        // edge, where the field's bullets are cyan — the wall speaks in its
        // own colour before your eye finds the gun
        ctx.fillStyle = '#a85838'
        ctx.fillRect(Math.round(b.x - camX) - 2, Math.round(b.y) - 1, 4, 2)
        ctx.fillStyle = '#ff9a5c'
        ctx.fillRect(Math.round(b.x - camX), Math.round(b.y) - 1, 2, 2)
        return
    }
    if (b.wave) { // #9199 the gap wave's spore column: a violet stitch, the wall's own
        ctx.fillStyle = '#5c3a78'
        ctx.fillRect(Math.round(b.x - camX) - 1, Math.round(b.y) - 3, 2, 6)
        ctx.fillStyle = '#b070d0'
        ctx.fillRect(Math.round(b.x - camX) - 1, Math.round(b.y) - 1, 2, 2)
        return
    }
    if (b.lance) { // #9199 the aimed lance: a hot violet line riding its own aim
        ctx.save()
        ctx.translate(Math.round(b.x - camX), Math.round(b.y))
        ctx.rotate(Math.atan2(b.vy, b.vx))
        ctx.fillStyle = '#8a3378'
        ctx.fillRect(-6, -1, 6, 2)
        ctx.fillStyle = '#ff70c0'
        ctx.fillRect(0, -1, 4, 2)
        ctx.restore()
        return
    }
    if (b.ring) { // #9199 the heart's spore ring: a small hot bead
        ctx.fillStyle = '#a05090'
        ctx.fillRect(Math.round(b.x - camX) - 2, Math.round(b.y) - 2, 4, 4)
        ctx.fillStyle = '#ff90d0'
        ctx.fillRect(Math.round(b.x - camX) - 1, Math.round(b.y) - 1, 2, 2)
        return
    }
    ctx.drawImage(SPR.bullet, Math.round(b.x - camX) - 2, Math.round(b.y) - 2)
}

export function drawCap(ctx, c, camX) {
    const set = c.type === 'force' ? (c.color === 'b' ? SPR.fcap : c.color === 'y' ? SPR.fcapY : SPR.fcapR) // #9855: the core shows the crystal inside; colorless is red
        : c.type === 'bit' ? SPR.bcap
        : c.type === 'double' ? SPR.dcap : c.type === 'speed' ? SPR.scap
            : c.type === 'options' ? SPR.ocap : c.type === 'half' ? SPR.hcap
                : c.type === 'missile' ? SPR.mcap : SPR.cap
    const f = Math.floor(Date.now() / 250) % set.length
    ctx.drawImage(set[f], Math.round(c.x - camX) - 8, Math.round(c.y) - 5)
}

// the force pod (S.E.E.D.): a live energy ball, brighter at the nose than parked
// #9855: the ball wears the attached crystal's color — red by default, blue
// keeps the original face, yellow is the heavy one
export function drawSeedPod(ctx, pod, camX, shipAlive) {
    const x = Math.round(pod.x - camX), y = Math.round(pod.y)
    const f = Math.floor(Date.now() / 90) % 4
    // #9855: the ball wears the attached crystal's color — red by default,
    // yellow is the heavy one; blue keeps the set above. A pod with no
    // crystal (a hand-built fixture) keeps the original face.
    const set = pod.crystal === 'b' ? SPR.seed : pod.crystal === 'y' ? SPR.seedY
        : pod.crystal === 'r' ? SPR.seedR : SPR.seed
    if (shipAlive) ctx.drawImage(SPR.podHalo, x - 7, y - 7) // pixel-circle halo while it plugs fire
    ctx.drawImage(set[f], x - 6, y - 6)
}

// #2919 option orb: home on its mount it keeps a quiet gold halo; on the
// fly-in it trails exhaust, so the arrival reads across the screen before
// the mount dings. px/py are sim-written — draw and fire never disagree.
export function drawOption(ctx, o, camX) {
    const x = Math.round(o.px - camX), y = Math.round(o.py)
    if (o.docked) {
        ctx.drawImage(SPR.optHalo, x - 5, y - 5) // pixel-circle halo on its mount
    } else if (o.fly) {
        // #2925 thrown drone: a hot exhaust burns AFT (the inbound trail is
        // ahead of the orb, home-bound; this one runs out at full throttle)
        ctx.fillStyle = 'rgba(255,240,170,0.55)'
        ctx.fillRect(x - 8, y - 1, 5, 2)
        ctx.fillStyle = 'rgba(255,120,40,0.30)'
        ctx.fillRect(x - 14, y - 1, 6, 2)
    } else {
        ctx.fillStyle = 'rgba(255,216,112,0.35)'
        ctx.fillRect(x + 4, y - 1, 6, 2)
        ctx.fillStyle = 'rgba(255,216,112,0.16)'
        ctx.fillRect(x + 10, y - 1, 4, 2)
    }
    ctx.drawImage(SPR.opt[Math.floor(Date.now() / 90) % 4], x - 4, y - 4)
}

// #2823: the S.E.E.D. force reads as a PAIR — a faint 1-px energy thread
// keeps shell and ship visually connected while the pod is out. Skipped when
// attached (the shell rides the nose) and while the pilot is down.
export function drawPodTether(ctx, pod, ship, camX, tick) {
    if (!ship || ship.dead || pod.state === 'attached') return
    const px = Math.round(pod.x - camX) + 0.5, py = Math.round(pod.y) + 0.5
    const sx = Math.round(ship.x - camX) + 12 + 0.5, sy = Math.round(ship.y) + 0.5
    const mx = Math.round((px + sx) / 2) + 0.5
    const my = Math.round((py + sy) / 2 + Math.sin(tick * 0.35) * 2.2) + 0.5
    ctx.strokeStyle = 'rgba(138,224,255,0.40)'
    ctx.lineWidth = 1
    ctx.beginPath()
    ctx.moveTo(sx, sy)
    ctx.quadraticCurveTo(mx, my, px, py)
    ctx.stroke()
}

// #2823: capture ceremony — the arcade flashes the pod into existence over
// the ship. k counts down from ~14: a white-hot seed and an expanding ring.
export function drawForceMerge(ctx, x, y, k) {
    const a = k / 14
    const r = Math.round(16 * (1 - a)) + 3
    ctx.strokeStyle = `rgba(138,224,255,${(a * 0.8).toFixed(2)})`
    ctx.lineWidth = 1
    ctx.beginPath()
    ctx.arc(x + 0.5, y + 0.5, r, 0, Math.PI * 2)
    ctx.stroke()
    if (k > 8) { ctx.fillStyle = '#eaffff'; ctx.fillRect(x - 2, y - 2, 5, 5) }
    if (k > 11) { ctx.fillStyle = 'rgba(234,255,255,0.5)'; ctx.fillRect(x - 5, y - 1, 11, 2); ctx.fillRect(x - 1, y - 5, 2, 11) }
}

// charge-and-release laser lance: length AND heat scale with the charge tier
// (#2823: the cabinet's beam thickens as it drinks — tier 0 a needle, tier 2
// a bar, with a brighter core and hot side-glow so tiers read at a glance)
export function drawLance(ctx, q, camX) {
    const x = Math.round(q.x - camX), y = Math.round(q.y)
    const len = POD.laserTiers[q.size]
    // #2831: bits riding the chain widen the lance (+1px half-height each,
    // cap 4) — the same spread the hit boxes use, drawn where it bites
    const hh = [2, 3, 4][q.size] + Math.min(4, q.wy ?? 0)
    const ch = [1, 1, 2][q.size] // core half-height
    if (q.size > 0) {
        ctx.fillStyle = q.size === 2 ? 'rgba(255,42,90,0.30)' : 'rgba(255,90,60,0.22)'
        ctx.fillRect(x, y - hh - 1, len, 1)
        ctx.fillRect(x, y + hh, len, 1)
    }
    ctx.fillStyle = q.size === 2 ? '#ff2a5a' : q.size === 1 ? '#ff5a3c' : '#ffb03c'
    ctx.fillRect(x, y - hh, len, hh * 2)
    ctx.fillStyle = q.size === 2 ? '#ffd0e0' : q.size === 1 ? '#ffe0c8' : '#fff0c0'
    ctx.fillRect(x, y - ch, len, ch * 2)
    ctx.fillStyle = '#ffffff'
    ctx.fillRect(x + len - 4, y - hh, 4, hh * 2)
}

// #7372 the charged vulcan round: a gold energy ball with a white heart —
// the cabinet's charge-and-release made visible, one size per charge tier
// (3/4/5 px) so the hold reads at a glance against the thin stream rounds.
// Two-frame flicker keeps it reading as live energy; Date.now never reaches
// the sim (draw-layer juice only).
export function drawCharged(ctx, q, camX) {
    const x = Math.round(q.x + 4 - camX), y = Math.round(q.y)
    const r = 3 + q.size
    const hot = (Math.floor(Date.now() / 90) % 2) === 0
    for (let dy = -r; dy <= r; dy++) {
        const hw = Math.floor(Math.sqrt(r * r - dy * dy))
        ctx.fillStyle = Math.abs(dy) <= 1 && hw >= 2 ? '#fff6d8' : hot ? '#ffd23c' : '#f0a020'
        ctx.fillRect(x - hw, y + dy, hw * 2 + 1, 1)
    }
}

export function drawWave(ctx, q, camX) {
    const x = Math.round(q.x - camX), y = Math.round(q.y)
    // #2831: bits broaden the crescent (+2px half-height each) — the sweep
    // the collision law grants is the sweep the player sees
    const hh = [9, 14, 20][q.size] + (q.hx ?? 0) * 2
    const cols = ['#eaffff', '#8ae8ff', '#37b8e8']
    for (let i = 0; i < 3; i++) {
        ctx.strokeStyle = cols[i]
        ctx.lineWidth = 2
        ctx.beginPath()
        for (let dy = -hh; dy <= hh; dy += 2) {
            const bulge = 6 + q.size * 2 - Math.abs(dy) * (0.14 + q.size * 0.03)
            ctx.lineTo(x + (i - 1) * 2 - bulge + 4, y + dy)
        }
        ctx.stroke()
    }
}

// armour hull-segment: riveted plates with a lit open-side edge
export function drawSeg(ctx, e, camX) {
    const x = Math.round(e.x - camX)
    if (e.wall) {
        // #8024 the colony's band: charred-umber flesh, not riveted plate —
        // the wound's own wall. The face rim breathes with the chunk's anim;
        // the growth nodes ride INSIDE the band and never protrude into the
        // lane (#2938's lesson: a lip the pilot must un-see is a death). The
        // paint clips to the field — the collision band reaches past the
        // hairlines, the pixels stop at them like every slab's.
        const y0 = Math.max(e.y0, FIELD_TOP)
        const y1 = Math.min(e.y1, FIELD_BOT)
        const h = y1 - y0
        const top = (e.y0 + e.y1) / 2 < 120 // the ceiling band: the lane hangs below
        ctx.fillStyle = '#221410'
        ctx.fillRect(x, y0, e.len, h)
        ctx.fillStyle = '#2e1c14'
        for (let px = 0; px < e.len - 4; px += 8) ctx.fillRect(x + px + 1, y0 + 1, 6, Math.max(3, h - 2))
        ctx.fillStyle = '#54301c'
        for (let px = 4; px < e.len - 4; px += 10) {
            const n = (e.id * 7 + px * 13) % 5
            ctx.fillRect(x + px, top ? y1 - 5 - n : y0 + 2 + n, 3, 3)
        }
        // the face: a vein rim on the lane side, pulsing across the chunks
        const pulse = (Math.sin((e.anim || 0) * 0.06 + x * 0.11) + 1) / 2
        ctx.fillStyle = '#7a4030'
        ctx.fillRect(x, top ? y1 - 2 : y0, e.len, 2)
        ctx.fillStyle = pulse > 0.55 ? '#a85838' : '#8a4c34'
        ctx.fillRect(x, top ? y1 - 1 : y0 + 1, e.len, 1)
        return
    }
    ctx.fillStyle = '#4a3c2c'
    ctx.fillRect(x, e.y0, e.len, e.y1 - e.y0)
    ctx.fillStyle = '#6a5a48'
    for (let px = 0; px < e.len - 6; px += 16) {
        ctx.fillRect(x + px + 2, e.y0 + 2, 12, Math.max(4, e.y1 - e.y0 - 4))
    }
    ctx.fillStyle = '#8a7a64'
    for (let px = 6; px < e.len; px += 16) {
        for (let py = e.y0 + 4; py < e.y1 - 2; py += 10) ctx.fillRect(x + px, py, 2, 2)
    }
    ctx.fillStyle = '#2c2418'
    ctx.fillRect(x - 2, e.y0, 2, e.y1 - e.y0)
    ctx.fillRect(x + e.len, e.y0, 2, e.y1 - e.y0)
    // lit edge facing the lane
    ctx.fillStyle = '#c8a050'
    if ((e.y0 + e.y1) / 2 < 120) ctx.fillRect(x, e.y1 - 1, e.len, 1)
    else ctx.fillRect(x, e.y0, e.len, 1)
}

// the Phase-1 bio-ship: plated dread mass with eyes and the maw
export function drawP1(ctx, p1, camX, tick) {
    // death roll (#2818): a stricken hull lurches, shudders and lists over
    const dying = p1.dyingT > 0
    const k = dying ? 170 - p1.dyingT : 0
    // #2901 desperation phase: a hot hull burns — the whole mass jitters an
    // impatient pixel, the plating flushes ember, and the maw rim glows hot.
    const hot = !!p1.hot && !dying
    ctx.save()
    if (dying) {
        const cx = Math.round(p1.x - camX) + 60, cy = 120
        ctx.translate(cx, cy)
        ctx.rotate(k * 0.0011)
        ctx.translate(-cx + (((tick * 13) % 3) - 1), -cy + (((tick * 7) % 3) - 1))
    } else if (hot) {
        ctx.translate((((tick * 11) % 3) - 1), (((tick * 5) % 3) - 1))
    } else if (p1.spasm > 0) {
        // #2906 telegraph: a hull about to panic twitches — a two-px vertical
        // kick on the marks, the dread testing its chains before it burns.
        ctx.translate(0, (tick & 1) ? -2 : 2)
    }
    const x = Math.round(p1.x - camX)
    const top = 34, bot = 200
    // body
    ctx.fillStyle = '#3a3226'
    ctx.fillRect(x - 4, top, W + 40, bot - top)
    ctx.fillStyle = '#564c38'
    ctx.fillRect(x + 2, top + 4, W + 30, bot - top - 8)
    ctx.fillStyle = '#7a6f58'
    for (let px = 0; px + x < W; px += 22) ctx.fillRect(x + px + 4, top + 8, 16, bot - top - 16)
    // ridge highlights + bio ribs
    ctx.fillStyle = '#9a8c6c'
    for (let px = 8; px + x < W; px += 22) ctx.fillRect(x + px, top + 6, 2, bot - top - 12)
    ctx.fillStyle = '#2a2018'
    for (let py = top + 12; py < bot - 8; py += 18) ctx.fillRect(x + 6, py, W, 2)
    if (hot) {
        // the flush: a low ember wash that breathes two-shades on a fast beat
        ctx.fillStyle = ((tick >> 2) % 2) ? 'rgba(255,70,30,0.14)' : 'rgba(255,110,40,0.08)'
        ctx.fillRect(x - 4, top, W + 40, bot - top)
        // #2906 travelling glint: a seam of light runs seam-to-rim and back
        // on pure tick arithmetic (no rng, like the S3 sway) — heat as
        // travelling light, so the panic feels alive at 320x224.
        const tp = (tick * 3) % 96
        const gx = x + 6 + (tp < 48 ? tp : 95 - tp) * 3
        ctx.fillStyle = 'rgba(255,224,130,0.32)'
        ctx.fillRect(gx, top + 8, 2, bot - top - 16)
    }
    // red eyes watching the lane
    for (const [ex, ey] of [[x + 14, top + 26], [x + 10, bot - 34], [x + 40, top + 14]]) {
        ctx.fillStyle = '#701414'
        ctx.fillRect(ex, ey, 6, 6)
        ctx.fillStyle = ((tick >> 4) % 9 === 0) ? '#ffa0a0' : '#e03030'
        ctx.fillRect(ex + 1, ey + 1, 4, 4)
    }
    // maw: armour lips part on the core column
    const mouthX = x + 2, coreY = 120
    if (p1.mouth === 'open' || p1.mouth === 'opening' || p1.mouth === 'closing') {
        const openAmt = p1.mouth === 'open' ? 16 : p1.mouth === 'opening' ? Math.round(16 * (1 - p1.mouthT / 30)) : Math.round(16 * (p1.mouthT / 30))
        // throat
        ctx.fillStyle = '#1a0808'
        ctx.fillRect(mouthX, coreY - openAmt, 30, openAmt * 2)
        // the core itself, pulsing
        const pulse = ((tick >> 3) % 3) * 2
        ctx.fillStyle = '#ff8a2a'
        ctx.fillRect(mouthX + 8, coreY - 8 + pulse / 2, 14, 16 - pulse)
        ctx.fillStyle = '#ffe080'
        ctx.fillRect(mouthX + 12, coreY - 4, 8, 8)
        // lip plates
        ctx.fillStyle = '#9a8c6c'
        ctx.fillRect(mouthX - 2, coreY - openAmt - 4, 34, 4)
        ctx.fillRect(mouthX - 2, coreY + openAmt, 34, 4)
        ctx.fillStyle = hot ? (((tick >> 1) % 2) ? '#ff7030' : '#ffb040') : '#d02020'
        ctx.fillRect(mouthX, coreY - openAmt - 1, 30, 1)
        ctx.fillRect(mouthX, coreY + openAmt, 30, 1)
    } else {
        // sealed: seam glow between crossing plates
        ctx.fillStyle = '#701414'
        ctx.fillRect(mouthX, coreY - 14, 30, 28)
        ctx.fillStyle = hot ? (((tick >> 1) % 2) ? '#ff7030' : '#ffb040') : '#d02020'
        ctx.fillRect(mouthX + 2, coreY - 1, 26, 2)
        ctx.fillStyle = '#9a8c6c'
        ctx.fillRect(mouthX - 2, coreY - 18, 34, 4)
        ctx.fillRect(mouthX - 2, coreY + 14, 34, 4)
    }
    if (hot) {
        // the maw wears an ember halo while the core panics
        ctx.fillStyle = ((tick >> 1) % 2) ? 'rgba(255,150,50,0.30)' : 'rgba(255,90,30,0.16)'
        ctx.fillRect(mouthX - 3, coreY - 21, 36, 42)
    }
    if (dying) {
        // breaking-up cascade: plates strobe hot and the maw spasms wide (#2818)
        if ((tick >> 1) % 3 !== 0) {
            ctx.fillStyle = 'rgba(255,150,40,0.16)'
            ctx.fillRect(x - 4, top, W + 40, bot - top)
        }
        ctx.fillStyle = '#ff8a2a'
        for (let i = 0; i < 4; i++) {
            const fx = x + 16 + ((k * 7 + i * 37) % 120)
            const fy = top + 10 + ((k * 5 + i * 53) % (bot - top - 20))
            ctx.fillRect(fx, fy, 3 + (k % 4), 3 + ((k >> 1) % 3))
        }
    }
    ctx.restore()
}

// the bit drone (S3): rides its slot; in shield orbit it wears a green sheen
export function drawBit(ctx, bt, camX, shielded, tick) {
    if (bt.px == null) return
    // #2831: a bit that just ate a round (or ground a body) flashes white and
    // shudders — the shield reads as work done, not a silent erase
    const fl = bt.flash ?? 0
    const jx = fl > 0 ? ((tick * 5 + bt.id) % 3) - 1 : 0
    const jy = fl > 0 ? ((tick * 7 + bt.id * 2) % 3) - 1 : 0
    const x = Math.round(bt.px - camX) + jx, y = Math.round(bt.py) + jy
    const f = Math.floor(Date.now() / 110) % SPR.bit.length
    if (shielded) { ctx.fillStyle = 'rgba(122,214,74,0.20)'; ctx.fillRect(x - 8, y - 8, 16, 16) }
    ctx.drawImage(SPR.bit[f], x - 5, y - 5)
    if (fl > 0) { ctx.fillStyle = `rgba(255,255,255,${(Math.min(1, fl / 8) * 0.85).toFixed(2)})`; ctx.fillRect(x - 5, y - 5, 10, 10) }
}

// the PHASE-2 fortress (S3): blue-black plating over the twin core ports —
// darker and colder than Phase-1's flesh, its two red eye-columns stacked
export function drawP2(ctx, p2, camX, tick) {
    const dying = p2.dyingT > 0
    const cs = p2.cascade || 190 // #2835: the twin-core death runs its own (double) length
    const k = dying ? cs - p2.dyingT : 0
    ctx.save()
    if (dying) {
        const cx = Math.round(p2.x - camX) + 60, cy = 120
        ctx.translate(cx, cy)
        ctx.rotate(-k * 0.0009)
        ctx.translate(-cx + (((tick * 11) % 3) - 1), -cy + (((tick * 17) % 3) - 1))
    }
    // #2835: the whole mass sways — the draw rides the sim's swayOff so the
    // picture and the hit windows never disagree
    ctx.translate(0, Math.round(p2.swayOff || 0))
    const x = Math.round(p2.x - camX)
    const top = 30, bot = 210
    ctx.fillStyle = '#20263c'
    ctx.fillRect(x - 4, top, W + 40, bot - top)
    ctx.fillStyle = '#323c58'
    ctx.fillRect(x + 2, top + 4, W + 30, bot - top - 8)
    ctx.fillStyle = '#4a5878'
    for (let px = 0; px + x < W; px += 24) ctx.fillRect(x + px + 4, top + 8, 16, bot - top - 16)
    ctx.fillStyle = '#5e6c8e'
    for (let px = 8; px + x < W; px += 24) ctx.fillRect(x + px, top + 6, 2, bot - top - 12)
    ctx.fillStyle = '#161b2c'
    for (let py = top + 14; py < bot - 8; py += 20) ctx.fillRect(x + 6, py, W, 2)
    // rivet rows along the face
    ctx.fillStyle = '#7c8ab0'
    for (let py = top + 6; py < bot - 4; py += 12) ctx.fillRect(x + 3, py, 2, 2)
    // twin eyes watching the lane, one per core column
    for (const cy of CORE_Y) {
        ctx.fillStyle = '#701414'
        ctx.fillRect(x + 34, cy - 3, 6, 6)
        ctx.fillStyle = ((tick >> 4) % 8 === 0) ? '#ffa0a0' : '#e03030'
        ctx.fillRect(x + 35, cy - 2, 4, 4)
    }
    // the two core ports: armour lips over a hot throat, on their own clocks
    for (const [ci, core] of p2.cores.entries()) {
        const py = CORE_Y[ci]
        const mouthX = x + 2
        if (core.hp <= 0) {
            // a burned-out port: a smoking hole, edges slagged
            ctx.fillStyle = '#0a0c14'
            ctx.fillRect(mouthX, py - 14, 30, 28)
            ctx.fillStyle = '#3a2018'
            ctx.fillRect(mouthX + 4, py - 10, 22, 20)
            if ((tick >> 1) % 3 !== 0) {
                ctx.fillStyle = tick % 4 < 2 ? '#ff8a2a' : '#7a3410'
                ctx.fillRect(mouthX + 8 + ((tick * 5) % 12), py - 6 + ((tick * 3) % 10), 3, 3)
            }
            continue
        }
        if (core.mouth === 'open' || core.mouth === 'opening' || core.mouth === 'closing') {
            const full = core.enraged ? 20 : 16
            const openAmt = core.mouth === 'open' ? full : core.mouth === 'opening'
                ? Math.round(full * (1 - core.mouthT / 30)) : Math.round(full * (core.mouthT / 30))
            ctx.fillStyle = '#12080c'
            ctx.fillRect(mouthX, py - openAmt, 30, openAmt * 2)
            const pulse = ((tick >> 3) % 3) * 2
            ctx.fillStyle = core.enraged ? '#ff2a3a' : '#ff8a2a'
            ctx.fillRect(mouthX + 8, py - 8 + pulse / 2, 14, 16 - pulse)
            ctx.fillStyle = core.enraged ? '#ffd0d8' : '#ffe080'
            ctx.fillRect(mouthX + 12, py - 4, 8, 8)
            ctx.fillStyle = '#5e6c8e'
            ctx.fillRect(mouthX - 2, py - openAmt - 4, 34, 4)
            ctx.fillRect(mouthX - 2, py + openAmt, 34, 4)
            ctx.fillStyle = core.enraged ? '#ff5a6a' : '#d02020'
            ctx.fillRect(mouthX, py - openAmt - 1, 30, 1)
            ctx.fillRect(mouthX, py + openAmt, 30, 1)
            // #2835: the port that holds the NEXT salvo glints while it gapes
            if (!dying && p2.port === ci) {
                ctx.fillStyle = (tick >> 2) % 2 ? '#ffd23c' : '#ff8a2a'
                ctx.fillRect(mouthX + 13, py - 1, 4, 2)
            }
        } else {
            ctx.fillStyle = '#4a1020'
            ctx.fillRect(mouthX, py - 14, 30, 28)
            ctx.fillStyle = core.enraged ? '#ff5a6a' : '#d02020'
            ctx.fillRect(mouthX + 2, py - 1, 26, 2)
            ctx.fillStyle = '#5e6c8e'
            ctx.fillRect(mouthX - 2, py - 18, 34, 4)
            ctx.fillRect(mouthX - 2, py + 14, 34, 4)
        }
    }
    if (dying) {
        if ((tick >> 1) % 3 !== 0) {
            ctx.fillStyle = 'rgba(160,190,255,0.12)'
            ctx.fillRect(x - 4, top, W + 40, bot - top)
        }
        // #2835 walking death: a hot seam crosses the face from the port that
        // fell last toward its twin, and whole rows of plating shed behind it.
        const lane = Math.max(0, p2.lastCore)
        const seamLane = k < cs / 2 ? lane : 1 - lane
        const sx = x + 10 + Math.floor(k * 0.3)
        const sy = CORE_Y[seamLane]
        ctx.fillStyle = 'rgba(255,140,60,0.30)'
        ctx.fillRect(sx - 4, sy - 18, 9, 36)
        ctx.fillStyle = '#ffd23c'
        ctx.fillRect(sx, sy - 6 + ((k * 13) % 7), 3, 3)
        ctx.fillStyle = '#ff8a2a'
        ctx.fillRect(sx - 6, sy + 8 - ((k * 7) % 9), 3, 3)
        for (let r = 0; r < 6; r++) {
            const rp = k - 12 - r * 22
            if (rp < 0 || rp > 64) continue
            const a = (1 - rp / 64) * 0.85
            ctx.fillStyle = `rgba(94,108,142,${a.toFixed(2)})`
            const ry = top + 10 + r * 28
            for (let c2 = 4; c2 + x < W; c2 += 26) ctx.fillRect(x + c2 + ((r * 7 + c2) % 5), ry + rp, 14, 5)
        }
    }
    ctx.restore()
}

// ------------------------------------------------ DOBKERATOPS (#2911) ----
// The arcade's Stage-2 gate that walks: a broad olive carapace over four
// stomping legs, a snouted head whose maw glows hot before every ricochet
// fan. Blaster scars accumulate as the flesh-armour spends; the wreck
// buckles front-to-back like the sim's boom train says it should.
// #9199 the wound beyond the road's gate: not a walker — a pinned mass of the
// wound's own flesh, sealed from sky to floor, breathing on its own clock.
// The palette is the taken road's grown deeper (the same violets, nearer the
// wound's heart); the maw's grammar is the fissure: rim glints on the open, a
// hot throat before the verb answers. Phase two (raged) burns hotter. Every
// pixel is a rect — the whole area speaks one language.
export function drawBeyond(ctx, dk, camX, tick) {
    const dying = dk.dyingT > 0
    const k = dying ? 240 - dk.dyingT : 0
    const x = Math.round(dk.x - camX)
    const top = dk.bodyTop, bot = dk.bodyBot
    const P = dk.raged ? {
        flesh: '#3a1030', fleshIn: '#521a44', ridge: '#6d2560', band: '#8a3378',
        seam: '#20081c', rivet: '#b05aa8', rim: '#ff30a0', hide: '#2a0c24',
        scar: '#140510', flash: 'rgba(255,200,255,0.20)', deathSeam: 'rgba(255,170,255,0.12)',
    } : {
        flesh: '#2a1832', fleshIn: '#3f2648', ridge: '#553260', band: '#6d4378',
        seam: '#20102a', rivet: '#8a5aa0', rim: '#b03080', hide: '#241430',
        scar: '#160b1c', flash: 'rgba(240,220,255,0.18)', deathSeam: 'rgba(220,190,255,0.10)',
    }
    ctx.save()
    if (dying) {
        const cx = x + 47, cy = (top + bot) / 2
        ctx.translate(cx, cy)
        ctx.rotate(k * 0.0009) // the mass lists into its own fire
        ctx.translate(-cx + (((tick * 13) % 3) - 1), -cy + (((tick * 7) % 3) - 1))
    }
    // the breath: the mass swells and slackens on its clock (walkT)
    const swell = Math.round(Math.sin(dk.walkT * 0.06) * 3)
    // back slab: the body of the wound, sky to floor
    ctx.fillStyle = P.flesh
    ctx.fillRect(x + 8 - swell, top, 88 + swell * 2, bot - top)
    ctx.fillStyle = P.fleshIn
    ctx.fillRect(x + 14 - swell, top + 6, 76 + swell * 2, bot - top - 12)
    // vertical ridges — the mass's own ribs
    ctx.fillStyle = P.ridge
    for (let rx = 0; rx < 4; rx++) ctx.fillRect(x + 20 + rx * 18 - swell, top + 8, 4, bot - top - 16)
    // horizontal bands — the seam grammar every body in the wound speaks
    ctx.fillStyle = P.band
    for (let by = top + 14; by < bot - 8; by += 18) ctx.fillRect(x + 12 - swell, by, 80 + swell * 2, 3)
    ctx.fillStyle = P.seam
    for (let by = top + 23; by < bot - 8; by += 18) ctx.fillRect(x + 12 - swell, by, 80 + swell * 2, 1)
    ctx.fillStyle = P.rivet
    for (let ry = top + 10; ry < bot - 6; ry += 24) { ctx.fillRect(x + 16, ry, 2, 2); ctx.fillRect(x + 88, ry, 2, 2) }
    // the face plate: the hide the fire meets — deeper than the gate's station
    ctx.fillStyle = P.hide
    ctx.fillRect(x, top, 12, bot - top)
    ctx.fillStyle = P.seam
    ctx.fillRect(x + 10, top, 2, bot - top)
    // the fissure — the maw's grammar, stood on end: rim glints on the open,
    // a hot throat before the verb answers
    const my = DOBK.mouthY
    if (dk.mouth === 'open' || dk.mouth === 'opening' || dk.mouth === 'closing') {
        const full = 34
        const amt = dk.mouth === 'open' ? full : dk.mouth === 'opening'
            ? Math.round(full * (1 - dk.mouthT / 26)) : Math.round(full * (dk.mouthT / 18))
        ctx.fillStyle = '#12080c'
        ctx.fillRect(x, my - amt, 12, amt * 2)
        const pulse = ((tick >> 3) % 3) * 2
        ctx.fillStyle = dk.raged ? '#ff5090' : '#ff8a2a'
        ctx.fillRect(x + 3, my - 10 + pulse / 2, 7, 20 - pulse)
        ctx.fillStyle = '#ffe080'
        ctx.fillRect(x + 5, my - 5, 4, 10)
        ctx.fillStyle = P.rim
        ctx.fillRect(x, my - amt - 1, 12, 1) // the rim glints — the telegraph
        ctx.fillRect(x, my + amt, 12, 1)
    } else {
        ctx.fillStyle = P.hide
        ctx.fillRect(x + 1, my - 16, 10, 32)
        ctx.fillStyle = P.seam
        ctx.fillRect(x + 1, my - 1, 10, 2) // the sealed seam
    }
    // accumulated fire: every spent notch of the pool leaves a blackened scar
    const spent = dk.max - dk.hp
    for (let ki = 0; ki < spent; ki++) {
        const sxp = x + 16 + ((ki * 53) % 72)
        const syp = top + 10 + ((ki * 37) % (bot - top - 20))
        ctx.fillStyle = P.scar
        ctx.fillRect(sxp, syp, 4, 3)
        ctx.fillStyle = '#5c3a1c'
        ctx.fillRect(sxp + 1, syp + 1, 2, 1)
    }
    if (dk.flashT > 0 && !dying) { // fresh hit: the whole mass blinks
        ctx.fillStyle = P.flash
        ctx.fillRect(x, top, 96, bot - top)
    }
    if (dying) {
        // the slackening: hot seams walk the flesh as the booms do
        if ((tick >> 1) % 3 !== 0) {
            ctx.fillStyle = P.deathSeam
            ctx.fillRect(x, top, 96, bot - top)
        }
    }
    ctx.restore()
}

export function drawDobk(ctx, dk, camX, tick, alt = 0) {
    if (dk.beyond) { drawBeyond(ctx, dk, camX, tick); return } // #9199: the mass beyond the gate is no walker
    // #8508 the road's gate wears the wound's own carapace — the grammar is
    // the same walker (#2911's legs, plates and maw), the palette is the taken
    // road's: violet plates, a violet-rimmed eye. The maw's ember stays hot —
    // fire is fire on every road.
    const P = alt ? {
        legA: '#40264a', legB: '#331e3c', claw: '#241430',
        shell: '#2a1832', inner: '#3f2648', ridge: '#553260', band: '#6d4378',
        seam: '#20102a', rivet: '#8a5aa0',
        head: '#341c3e', headIn: '#4a2a54', eyeRing: '#4a1040', eyeHot: '#f0a0ff', eyeCold: '#c040e0',
        rim: '#b03080', shut: '#301a38', shutSeam: '#8a5aa0',
        scar: '#160b1c', flash: 'rgba(240,220,255,0.18)', deathSeam: 'rgba(220,190,255,0.10)', plate: '85,50,96',
        // Round 18: the tenant wears the road's own flesh — violet meat, a
        // brighter crest, an ember eye like the gate's
        snake: '#4a1a4e', snakeRidge: '#9050a0', snakeEye: '#f0a0ff',
    } : {
        legA: '#3d4a26', legB: '#313d1e', claw: '#202814',
        shell: '#243018', inner: '#39492a', ridge: '#4b5d36', band: '#5e7242',
        seam: '#1a2210', rivet: '#71854e',
        head: '#2c381c', headIn: '#43542c', eyeRing: '#701414', eyeHot: '#ffa0a0', eyeCold: '#e03030',
        rim: '#d02020', shut: '#3d2416', shutSeam: '#6b8a3c',
        scar: '#10160b', flash: 'rgba(220,255,190,0.18)', deathSeam: 'rgba(190,220,150,0.10)', plate: '75,93,54',
        // Round 18: the tenant is no carapace — dark meat red against the
        // green dome, so the silhouette reads as a separate creature at a
        // glance (scout round 18's first pass nearly blended into the head)
        snake: '#5c2030', snakeRidge: '#a04058', snakeEye: '#ffd23c',
    }
    const dying = dk.dyingT > 0
    const k = dying ? 240 - dk.dyingT : 0
    const x = Math.round(dk.x - camX)
    const top = DOBK.bodyTop, bot = DOBK.bodyBot
    ctx.save()
    if (dying) {
        const cx = x + 60, cy = 120
        ctx.translate(cx, cy)
        ctx.rotate(k * 0.0012) // it lists bow-first into the fire
        ctx.translate(-cx + (((tick * 13) % 3) - 1), -cy + (((tick * 7) % 3) - 1))
    }
    // four legs — hip to a clawed foot at the field floor, swinging in pairs.
    // A foot lifts on its swing and throws dust as it lands (26-tick march).
    for (let li = 0; li < 4; li++) {
        const ph = dk.walkT * 0.12 + li * Math.PI
        const hx = x + 12 + li * 34
        const lift = dying ? Math.max(0, 14 - k * 0.2) * (li % 2) : Math.max(0, Math.sin(ph)) * 7
        const swx = Math.cos(ph) * 8
        const fy = FIELD_BOT - 4 - lift
        ctx.strokeStyle = li % 2 ? P.legA : P.legB
        ctx.lineWidth = 5
        ctx.beginPath()
        ctx.moveTo(hx, bot - 4)
        ctx.lineTo(hx + swx * 0.5, (bot + fy) / 2 + 4)
        ctx.lineTo(hx + swx, fy)
        ctx.stroke()
        ctx.fillStyle = P.claw
        ctx.fillRect(hx + swx - 5, fy, 12, 4) // claw plate
        const land = ((dk.walkT - li * 13) % 26)
        if (!dying && land < 5 && Math.sin(ph) < 0) {
            ctx.fillStyle = `rgba(150,140,110,${(0.5 - land * 0.1).toFixed(2)})`
            ctx.fillRect(hx + swx - 8 - land, fy + 2, 4, 2)
            ctx.fillRect(hx + swx + 9 + land, fy + 2, 4, 2)
        }
    }
    // carapace: stacked plates doming from the flanks to a ridge
    ctx.fillStyle = P.shell
    ctx.fillRect(x + 2, top, 134, bot - top)
    ctx.fillStyle = P.inner
    ctx.fillRect(x + 6, top + 6, 128, bot - top - 12)
    ctx.fillStyle = P.ridge
    ctx.fillRect(x + 14, top - 8, 110, 14)
    ctx.fillRect(x + 30, top - 14, 78, 10)
    ctx.fillStyle = P.band
    for (let px = 18; px < 128; px += 16) ctx.fillRect(x + px, top - 4, 8, 6)
    ctx.fillStyle = P.seam
    for (let py = top + 12; py < bot - 6; py += 16) ctx.fillRect(x + 8, py, 124, 2) // plate seams
    ctx.fillStyle = P.rivet
    for (let px = 10; px < 130; px += 22) ctx.fillRect(x + px, top + 4, 2, 2) // rivets
    // #9262 the tail: segmented, rooted in the carapace's right shoulder and
    // draped over the back, tip waving over the field on its own clock.
    // #10195 the tail BITES: the sim's whip cycle gives the chain a pose
    // clock — 'rear' cocks it taut and high over the dome (the telegraph,
    // talons lit), 'crack' slashes it to the impact column a hand's width
    // left of the hull face, 'set' drapes it home. Every phase blends from
    // the previous one's last pose, so the chain never jumps at a seam; the
    // idle wave below is the rest drape, and the wreck keeps only the drape.
    // Drawn over the dome (root plate sits on the shoulder ridge, so the
    // chain reads attached) and under the head, so the tip dips behind the
    // snout for depth. Eight plates shrink to a claw; the wave rides tick +
    // walkT so the march and the sway share one clock, and the wreck's list
    // drags it down. Every plate carries a seam halo and a lit band on its
    // back so the chain reads as separate segments, not one dark slab
    // (scout round 6's first pass blended into the carapace).
    const sway = dying ? Math.max(0, 1 - k / 200) : 1
    const droop = dying ? k * 0.22 : 0
    const whip = dying ? null : dk.whip
    const wRoot = { x: x + 126, y: top - 8 }
    const wCock = { x: x + 40, y: FIELD_TOP + 2 }
    const wHit = { x: x + DOBK.whipReachX, y: DOBK.whipY }
    const wDur = whip === 'rear' ? DOBK.whipRear : whip === 'crack' ? DOBK.whipCrack : DOBK.whipSet
    const wp = whip ? Math.min(1, Math.max(0, 1 - dk.whipT / wDur)) : 0
    const wLine = (to, t) => ({ x: wRoot.x + (to.x - wRoot.x) * t, y: wRoot.y + (to.y - wRoot.y) * t })
    // the cock is an ARC, not a rule: a sine lift over the middle plates so the
    // chain silhouettes above the ridge the way the cabinet's tail rears before
    // the strike (a straight cock line sat at drape height — scout round 17's
    // first pass read as the rest pose). Both rear and crack blend from this
    // line, so the seam at rear→crack stays whole.
    const wCockPt = (t) => { const q = wLine(wCock, t); return { x: q.x, y: q.y - Math.sin(t * Math.PI) * 10 } }
    for (let ti = 0; ti < 8; ti++) {
        const t = (ti + 1) / 8
        const wave = Math.sin(tick * 0.05 + ti * 0.7 + dk.walkT * 0.02) * (1 + ti * 1.1) * sway
        const restX = x + 126 - ti * 13
        const restY = Math.max(FIELD_TOP + 2, top - 12 - Math.sin(t * Math.PI) * 6 + t * t * 6 + wave + droop * t * 10)
        let px = restX, py = restY
        if (whip === 'rear') { const q = wCockPt(t); px = restX + (q.x - restX) * wp; py = restY + (q.y - restY) * wp }
        else if (whip === 'crack') { const a = wCockPt(t), b = wLine(wHit, t); px = a.x + (b.x - a.x) * wp; py = a.y + (b.y - a.y) * wp }
        else if (whip === 'set') { const q = wLine(wHit, t); px = q.x + (restX - q.x) * wp; py = q.y + (restY - q.y) * wp }
        const tw = 14 - ti // plate length shrinks to the claw
        const th = 12 - ti * 0.8 // taller than the dome's band tabs, so the
        // chain's silhouette breaks the ridge line instead of hiding between
        // the tabs (scout round 7: tab-height plates read as gaps)
        // Dark horn chain over the green dome: silhouette contrast does the
        // reading (the dome face is P.inner and the ridge carries bright band
        // tabs, so a same-family chain reads as more tabs, not a tail —
        // scout round 7). Near-black halo separates plates from each other,
        // a lit ridge line on each back keeps the segmentation, bone talons
        // close the tip.
        ctx.fillStyle = '#0c1107'
        ctx.fillRect(px - tw / 2 - 1, py - th / 2 - 1, tw + 2, th + 2) // seam halo
        ctx.fillStyle = P.claw
        ctx.fillRect(px - tw / 2, py - th / 2, tw, th) // horn plate
        ctx.fillStyle = P.ridge
        ctx.fillRect(px - tw / 2, py - th / 2, tw, 2) // lit crest on the back
        if (ti === 7) { // the claw: two bone talons closing at the tip
            ctx.fillStyle = '#0c1107'
            ctx.fillRect(px - tw / 2 - 6, py - 4, 6, 8) // socket shadow
            ctx.fillStyle = P.band
            ctx.fillRect(px - tw / 2 - 5, py - 3, 5, 3)
            ctx.fillRect(px - tw / 2 - 4, py + 1, 4, 3)
            // #10195 the telegraph: while the chain is cocked, the talons
            // carry the eye's own heat — the one bright thing on a dark
            // chain, pulsing on the same clock as the maw's eye ring
            if (whip === 'rear') {
                const g = 0.45 + 0.45 * Math.sin(tick * 0.45)
                ctx.fillStyle = P.eyeHot
                ctx.globalAlpha = g
                ctx.fillRect(px - tw / 2 - 7, py - 5, 8, 10)
                ctx.globalAlpha = 1
            }
        }
    }
    // head: a snout on the face of it, eye low and mean
    ctx.fillStyle = P.head
    ctx.fillRect(x, 60, 26, bot - 60)
    ctx.fillStyle = P.headIn
    ctx.fillRect(x + 2, 64, 22, bot - 68)
    ctx.fillStyle = P.eyeRing
    ctx.fillRect(x + 6, 70, 7, 6)
    ctx.fillStyle = ((tick >> 4) % 8 === 0) ? P.eyeHot : P.eyeCold
    ctx.fillRect(x + 7, 71, 5, 4)
    // the maw — the telegraph: rim glints on the open, throats hot before fire
    const my = DOBK.mouthY
    if (dk.mouth === 'open' || dk.mouth === 'opening' || dk.mouth === 'closing') {
        const full = 15
        const amt = dk.mouth === 'open' ? full : dk.mouth === 'opening'
            ? Math.round(full * (1 - dk.mouthT / 30)) : Math.round(full * (dk.mouthT / 30))
        ctx.fillStyle = '#12080c'
        ctx.fillRect(x, my - amt, 22, amt * 2)
        const pulse = ((tick >> 3) % 3) * 2
        ctx.fillStyle = '#ff8a2a'
        ctx.fillRect(x + 4, my - 8 + pulse / 2, 14, 16 - pulse)
        ctx.fillStyle = '#ffe080'
        ctx.fillRect(x + 8, my - 4, 7, 8)
        ctx.fillStyle = P.band
        ctx.fillRect(x - 2, my - amt - 4, 26, 4) // upper lip
        ctx.fillRect(x - 2, my + amt, 26, 4)     // lower jaw
        ctx.fillStyle = P.rim
        ctx.fillRect(x, my - amt - 1, 22, 1)
        ctx.fillRect(x, my + amt, 22, 1)
    } else {
        ctx.fillStyle = P.shut
        ctx.fillRect(x + 2, my - 10, 20, 20)
        ctx.fillStyle = P.shutSeam
        ctx.fillRect(x + 2, my - 1, 20, 2) // sealed seam
    }
    // Round 18 (#10225): the tenant — the snake in the throat. Drawn over the
    // maw so the root reads inside the throat and the head out in the field;
    // the sim's own geometry (snakeParts) is the one source of truth, so what
    // kills is what is drawn. Root first, head on top: halo, plate, lit crest
    // — the tail's idiom in the tenant's own flesh. The head carries the eye
    // and a fang; the plates taper into the pin. Sealed throat, empty field;
    // the wreck keeps no tenant (snakeParts answers [] for the falling).
    {
        const parts = snakeParts(dk)
        for (let i = parts.length - 1; i >= 0; i--) {
            const p = parts[i]
            const sx = Math.round(p.x - camX), sy = Math.round(p.y)
            const w = i === 0 ? 12 : 9 - Math.min(2, Math.floor(i / 5)) // the head a notch wider; plates taper to the pin
            const h = i === 0 ? 9 : 7 - Math.min(1, Math.floor(i / 6))
            ctx.fillStyle = '#0c0508'
            ctx.fillRect(sx - w / 2 - 1, sy - h / 2 - 1, w + 2, h + 2) // seam halo
            ctx.fillStyle = P.snake
            ctx.fillRect(sx - w / 2, sy - h / 2, w, h) // meat plate
            ctx.fillStyle = P.snakeRidge
            ctx.fillRect(sx - w / 2, sy - h / 2, w, 2) // lit crest on the back
            if (i === 0) { // the head: eye hot toward what it hunts, fang below
                ctx.fillStyle = P.snakeEye
                ctx.fillRect(sx - 3, sy - 2, 2, 2)
                ctx.fillStyle = '#e8d8c8'
                ctx.fillRect(sx - w / 2 - 2, sy + 1, 2, 2)
            }
        }
    }
    // accumulated fire: every spent notch of the pool leaves a blackened scar
    const spent = dk.max - dk.hp
    for (let ki = 0; ki < spent; ki++) {
        const sxp = x + 30 + ((ki * 53) % 92)
        const syp = top + 8 + ((ki * 37) % (bot - top - 16))
        ctx.fillStyle = P.scar
        ctx.fillRect(sxp, syp, 4, 3)
        ctx.fillStyle = '#5c3a1c'
        ctx.fillRect(sxp + 1, syp + 1, 2, 1)
    }
    if (dk.flashT > 0 && !dying) { // fresh hit: the whole slab blinks
        ctx.fillStyle = P.flash
        ctx.fillRect(x, top - 14, 134, bot - top + 14)
    }
    if (dying) {
        // the buckling wreck: hot seams walk the carapace as the booms do
        if ((tick >> 1) % 3 !== 0) {
            ctx.fillStyle = P.deathSeam
            ctx.fillRect(x, top - 14, 134, bot - top + 14)
        }
        const sxp = x + 12 + Math.floor(k * 0.35)
        ctx.fillStyle = 'rgba(255,140,60,0.30)'
        ctx.fillRect(sxp - 4, top + 10 + ((k * 11) % 70), 9, 26)
        ctx.fillStyle = '#ffd23c'
        ctx.fillRect(sxp, top + 16 + ((k * 17) % 60), 3, 3)
        // plates shed off the back as it goes under
        for (let r = 0; r < 5; r++) {
            const rp = k - 10 - r * 26
            if (rp < 0 || rp > 64) continue
            const a = (1 - rp / 64) * 0.8
            ctx.fillStyle = `rgba(${P.plate},${a.toFixed(2)})`
            ctx.fillRect(x + 120 - r * 22, top + 6 + r * 20 + rp, 14, 5)
        }
    }
    ctx.restore()
    // #9262 the wall mass: the gate's home is the cabinet's right wall — a
    // rooted membrane column at the field edge. Drawn last and outside the
    // list transform, so it never moves: the hull's right flank disappears
    // into it on the walk-in, and the wreck lists behind it when it falls.
    ctx.fillStyle = P.shell
    ctx.fillRect(W - 7, FIELD_TOP, 7, FIELD_BOT - FIELD_TOP)
    ctx.fillStyle = P.seam
    ctx.fillRect(W - 7, FIELD_TOP, 1, FIELD_BOT - FIELD_TOP) // shaded inner lip
    for (let wy = FIELD_TOP + 6; wy < FIELD_BOT - 4; wy += 18) ctx.fillRect(W - 5, wy, 4, 2) // seam ticks
    ctx.fillStyle = P.ridge
    for (let wy = FIELD_TOP + 14; wy < FIELD_BOT - 8; wy += 36) ctx.fillRect(W - 9, wy, 3, 6) // grip ridges
}

// #11116 stage 1 of the eight-boss roster: THE CYST — the cave wall on the
// hidden road's leg 2. A rock mass face-to-edge in the taken road's violet,
// four shafts in a row at the eye's height, the blue eye between shafts two
// and three (the strategy book's place), and the tenant that sorties from the
// shafts in rotation. The sim's geometry (cystParts) is the one source of
// truth: what kills is what is drawn. The lid's cycle is the telegraph — the
// socket seam heats, the bulb slides out of the face, and the open eye is the
// only door the rock answers to.
export function drawCyst(ctx, cyst, camX, tick) {
    // the hidden road's own rock: violet stone against the taken sky, the
    // tenant in the road's flesh (drawDobk's alt palette, the cave's dialect)
    const P = {
        rock: '#241430', rockIn: '#331e3c', ridge: '#40264a', band: '#553260',
        seam: '#160b1c', speck: '#6d4378', face: '#3f2648', faceSeam: '#8a5aa0',
        shaft: '#0c0510', shaftRim: '#553260',
        socket: '#12081c', socketRim: '#7a40a0', lidGlow: '#9050c0',
        eyeRing: '#2a1050', eyeIris: '#3050e0', eyeHot: '#80c0ff', eyePupil: '#0a0820',
        scar: '#160b1c', flash: 'rgba(240,220,255,0.18)', deathSeam: 'rgba(220,190,255,0.10)',
        snake: '#4a1a4e', snakeRidge: '#9050a0', snakeEye: '#f0a0ff',
        clock: '#9050c0', clockTrack: '#160b1c',
    }
    // a pixel disc — the cave's circles are rows, the frame's one language
    const disc = (cx, cy, r, col) => {
        ctx.fillStyle = col
        for (let dy = -r; dy <= r; dy++) {
            const w = Math.round(Math.sqrt(r * r - dy * dy))
            ctx.fillRect(cx - w, cy + dy, w * 2 + 1, 1)
        }
    }
    const x = Math.round(cyst.x - camX) // the face plane on screen (rock mass x..W)
    const top = FIELD_TOP, bot = FIELD_BOT
    const sy = CYST.shaftY // the shafts' row — and the eye's
    const dying = cyst.dyingT > 0
    const k = dying ? 240 - cyst.dyingT : 0
    ctx.save()
    if (dying) {
        const cx = x + 48, cy = 120
        ctx.translate(cx, cy)
        ctx.rotate(k * 0.0008) // the mass lists into its own fire
        ctx.translate(-cx + (((tick * 13) % 3) - 1), -cy + (((tick * 7) % 3) - 1))
    }
    // --- the rock mass: face to the cabinet's right edge, sky-floor to ceiling
    ctx.fillStyle = P.rock
    ctx.fillRect(x, top, W - x, bot - top)
    ctx.fillStyle = P.rockIn
    for (let by = top + 10; by < bot - 6; by += 22) ctx.fillRect(x + 4, by, W - x - 8, 8) // strata
    ctx.fillStyle = P.band
    for (let by = top + 18; by < bot - 6; by += 22) ctx.fillRect(x + 4, by, W - x - 8, 2)
    ctx.fillStyle = P.speck
    for (let px = 6; px < W - x - 6; px += 9) { // mineral specks — seeded by position, never a roll
        for (let py = top + 6; py < bot - 8; py += 14) {
            const n = (px * 7 + py * 13) % 11
            if (n < 4) ctx.fillRect(x + px + n, py + ((px * 3) % 5), 2, 2)
        }
    }
    // the face plate: the plane the shots meet — a lighter strip, seamed both sides
    ctx.fillStyle = P.face
    ctx.fillRect(x, top, 8, bot - top)
    ctx.fillStyle = P.faceSeam
    ctx.fillRect(x, top, 1, bot - top)
    ctx.fillStyle = P.seam
    ctx.fillRect(x + 7, top, 1, bot - top)
    // the cabinet's clock: a thin meter along the mass's crown — the timeout
    // is a law of the cave, and the cave shows its face
    const clk = Math.max(0, Math.min(1, cyst.t / CYST.timeout))
    ctx.fillStyle = P.clockTrack
    ctx.fillRect(x + 12, top + 4, W - x - 24, 2)
    ctx.fillStyle = P.clock
    ctx.fillRect(x + 12, top + 4, Math.round((W - x - 24) * clk), 2)
    // --- the four shafts: dark holes in a row, rims catching the light
    for (let si = 0; si < 4; si++) {
        const sx = x + CYST.shafts[si]
        disc(sx, sy, CYST.shaftR, P.shaft)
        ctx.fillStyle = P.shaftRim
        ctx.fillRect(sx - CYST.shaftR, sy - CYST.shaftR - 1, CYST.shaftR * 2 + 1, 1) // lit upper lip
        ctx.fillRect(sx - CYST.shaftR - 1, sy - 3, 1, 6) // left rim
    }
    // --- the eye socket: between shafts two and three, the strategy book's place
    const ex = x + CYST.eyeOff
    ctx.fillStyle = P.socket
    ctx.fillRect(ex - 7, sy - 7, 14, 14)
    ctx.fillStyle = P.socketRim
    ctx.fillRect(ex - 7, sy - 8, 14, 1)
    ctx.fillRect(ex - 7, sy + 7, 14, 1)
    ctx.fillRect(ex - 8, sy - 7, 1, 14)
    ctx.fillRect(ex + 7, sy - 7, 1, 14)
    // the lid's cycle: ext 0 = sealed, 1 = fully drawn out. The seam heats
    // through the opening (the telegraph), the bulb slides out of the face,
    // and the open eye is the only door.
    let ext = 0
    if (cyst.lid === 'opening') ext = 1 - cyst.lidT / CYST.lid.opening
    else if (cyst.lid === 'open') ext = 1
    else if (cyst.lid === 'closing') ext = cyst.lidT / CYST.lid.closing
    if (ext <= 0) {
        ctx.fillStyle = P.seam
        ctx.fillRect(ex - 6, sy - 1, 12, 2) // the sealed seam
        if (cyst.lid === 'opening') { // the seam heats violet before the bulb answers
            ctx.fillStyle = (tick >> 2) % 2 ? P.lidGlow : P.socketRim
            ctx.fillRect(ex - 6, sy - 1, 12, 1)
        }
    } else {
        // the socket seam gives way to the glow — the eye's home stays lit
        ctx.fillStyle = (tick >> 2) % 2 ? P.lidGlow : P.socketRim
        ctx.fillRect(ex - 6, sy - 1, 12, 2)
        // the bulb: centre offset eyeOut * ext — flush with the face at 0, ten
        // px proud at 1. Clipped at the face plane, so the part still inside
        // the rock stays hidden: it slides out from behind the wall.
        const bx = Math.round(x + CYST.eyeOut * ext)
        ctx.save()
        ctx.beginPath()
        ctx.rect(0, top, x + 2, bot - top)
        ctx.clip()
        disc(bx, sy, 9, P.eyeRing)
        disc(bx, sy, 6, P.eyeIris)
        disc(bx, sy, 3, P.eyePupil)
        ctx.fillStyle = P.eyeHot
        ctx.fillRect(bx - 4, sy - 4, 2, 2) // the glint — the eye looks back
        ctx.restore()
    }
    // --- the tenant: drawn over the rock and the eye, root last, head first.
    // The sim's own geometry is the one source of truth; plates deeper than
    // the sortie shaft's mouth stay in the rock and are not drawn — the rock
    // swallows them, exactly as the bite law counts them.
    {
        const inRock = cystRockEdge(cyst)
        const parts = cystParts(cyst)
        for (let i = parts.length - 1; i >= 0; i--) {
            const p = parts[i]
            if (p.x > inRock) continue
            const sx = Math.round(p.x - camX), spy = Math.round(p.y)
            const w = i === 0 ? 12 : 9 - Math.min(2, Math.floor(i / 5)) // the head a notch wider; plates taper to the pin
            const h = i === 0 ? 9 : 7 - Math.min(1, Math.floor(i / 6))
            ctx.fillStyle = '#0c0508'
            ctx.fillRect(sx - w / 2 - 1, spy - h / 2 - 1, w + 2, h + 2) // seam halo
            ctx.fillStyle = P.snake
            ctx.fillRect(sx - w / 2, spy - h / 2, w, h) // meat plate
            ctx.fillStyle = P.snakeRidge
            ctx.fillRect(sx - w / 2, spy - h / 2, w, 2) // lit crest on the back
            if (i === 0) { // the head: eye hot toward what it hunts, fang below
                ctx.fillStyle = P.snakeEye
                ctx.fillRect(sx - 3, spy - 2, 2, 2)
                ctx.fillStyle = '#e8d8c8'
                ctx.fillRect(sx - w / 2 - 2, spy + 1, 2, 2)
            }
        }
    }
    // accumulated fire: every spent notch of the pool leaves a blackened scar
    const spent = cyst.max - cyst.hp
    for (let ki = 0; ki < spent; ki++) {
        const sxp = x + 14 + ((ki * 53) % 80)
        const syp = top + 12 + ((ki * 37) % (bot - top - 24))
        ctx.fillStyle = P.scar
        ctx.fillRect(sxp, syp, 4, 3)
        ctx.fillStyle = '#3a2050'
        ctx.fillRect(sxp + 1, syp + 1, 2, 1)
    }
    if (cyst.flashT > 0 && !dying) { // fresh hit: the whole mass blinks
        ctx.fillStyle = P.flash
        ctx.fillRect(x, top, W - x, bot - top)
    }
    if (dying) {
        // the slackening: hot seams walk the rock as the booms do
        if ((tick >> 1) % 3 !== 0) {
            ctx.fillStyle = P.deathSeam
            ctx.fillRect(x, top, W - x, bot - top)
        }
        const sxp = x + 10 + Math.floor(k * 0.3)
        ctx.fillStyle = 'rgba(200,120,255,0.30)'
        ctx.fillRect(sxp - 4, top + 14 + ((k * 11) % 90), 9, 26)
        ctx.fillStyle = '#e0a0ff'
        ctx.fillRect(sxp, top + 20 + ((k * 17) % 80), 3, 3)
    }
    ctx.restore()
}

// #11116 the Warship — the loop's gate on both roads: a steel fortress against
// the loop's sky, the machine's dialect (hard seams, lit lips, amber tells)
// where the Cyst spoke in stone. Gunmetal plates, a violet bulb in the spout,
// blue flame curtains. Every timing here is the sim's own clock read through
// the same arithmetic — the muzzle bead lights on the tick the round leaves,
// the flame burns exactly while its band shields — what fires is what is drawn.
export function drawWarship(ctx, ws, camX, tick, fireMul = 1) {
    const P = {
        hull: '#3a4150', plate: '#4a5264', rib: '#2e3442', seam: '#161a24',
        rivet: '#5d6678', lip: '#6b7488',
        face: '#525c70', faceSeam: '#8a94a8',
        gun: '#2a303c', gunLit: '#788298', charge: '#ffb040',
        nozzle: '#232834',
        collar: '#59627a', collarLit: '#98a2b8', mouth: '#0c0e16', shut: '#333c4e',
        heat: '#ff9030', heatHot: '#ffd070',
        eyeRing: '#2a0f4a', eyeIris: '#8040e0', eyePupil: '#0a0820', eyeHot: '#d0a0ff',
        flameCore: '#cfeaff', flameMid: '#58a8ff', flameEdge: 'rgba(32,80,192,0.45)',
        scar: '#14161e', scarEmber: '#c06820',
        flash: 'rgba(220,235,255,0.16)', deathSeam: 'rgba(255,210,140,0.10)',
        clock: '#ffb040', clockTrack: '#161a24',
    }
    // a pixel disc — the frame's one language for circles (drawCyst's idiom)
    const disc = (cx, cy, r, col) => {
        ctx.fillStyle = col
        for (let dy = -r; dy <= r; dy++) {
            const w = Math.round(Math.sqrt(r * r - dy * dy))
            ctx.fillRect(cx - w, cy + dy, w * 2 + 1, 1)
        }
    }
    const x = Math.round(ws.x - camX) // the face plane on screen (hull mass x..W)
    const top = FIELD_TOP, bot = WARSHIP.belly
    const dying = ws.dyingT > 0
    const k = dying ? 240 - ws.dyingT : 0
    ctx.save()
    if (dying) {
        const cx = x + 48, cy = (top + bot) / 2
        ctx.translate(cx, cy)
        ctx.rotate(k * 0.0007) // the mass lists into its own fire — a shade slower than the rock's
        ctx.translate(-cx + (((tick * 13) % 3) - 1), -cy + (((tick * 7) % 3) - 1))
    }
    // --- the hull mass: face to the cabinet's right edge, crown to belly
    ctx.fillStyle = P.hull
    ctx.fillRect(x, top, W - x, bot - top)
    ctx.fillStyle = P.plate
    for (let by = top + 10; by < bot - 10; by += 22) ctx.fillRect(x + 4, by, W - x - 8, 8) // plates
    ctx.fillStyle = P.seam
    for (let by = top + 18; by < bot - 8; by += 22) ctx.fillRect(x + 4, by, W - x - 8, 2) // seams under the plates
    ctx.fillStyle = P.rib
    for (let px = x + 14; px < W - 6; px += 26) ctx.fillRect(px, top + 4, 2, bot - top - 8) // vertical ribs
    ctx.fillStyle = P.rivet
    for (let px = 8; px < W - x - 8; px += 13) { // rivets — seeded by position, never a roll
        for (let py = top + 8; py < bot - 8; py += 26) {
            const n = (px * 7 + py * 13) % 11
            if (n < 4) ctx.fillRect(x + px + n, py + ((px * 3) % 5), 2, 2)
        }
    }
    ctx.fillStyle = P.seam
    ctx.fillRect(x, top, W - x, 3) // crown shadow
    ctx.fillStyle = P.lip
    ctx.fillRect(x, bot - 2, W - x, 2) // belly lip — the pocket's lit ceiling
    ctx.fillStyle = P.seam
    ctx.fillRect(x, bot, W - x, 2) // the shadow under it — the low road opens beneath
    // the face plate: the plane the shots meet — a lighter strip, seamed both sides
    ctx.fillStyle = P.face
    ctx.fillRect(x, top, 8, bot - top)
    ctx.fillStyle = P.faceSeam
    ctx.fillRect(x, top, 1, bot - top)
    ctx.fillStyle = P.seam
    ctx.fillRect(x + 7, top, 1, bot - top)
    // the cabinet's clock: a thin meter along the mass's crown — the timeout
    // is a law of the machine, and the machine shows its face
    const clk = Math.max(0, Math.min(1, ws.t / WARSHIP.timeout))
    ctx.fillStyle = P.clockTrack
    ctx.fillRect(x + 12, top + 5, W - x - 24, 2)
    ctx.fillStyle = P.clock
    ctx.fillRect(x + 12, top + 5, Math.round((W - x - 24) * clk), 2)
    // --- the face guns: four mounts bracketing the spout, muzzles left. The
    // bead is honest: it rides the same clock the round does (cd scaled by
    // fireMul, the sim's own law), so it lights as the muzzle speaks.
    for (let i = 0; i < 4; i++) {
        const ry = WARSHIP.turret.rows[i]
        ctx.fillStyle = P.gun
        ctx.fillRect(x - 5, ry - 4, 8, 9)
        ctx.fillStyle = P.gunLit
        ctx.fillRect(x - 5, ry - 4, 8, 1) // lit upper lip
        ctx.fillStyle = P.seam
        ctx.fillRect(x - 6, ry - 1, 3, 3) // the muzzle
        const cd = Math.max(1, Math.round((WARSHIP.turret.gap + i * WARSHIP.turret.bump) / fireMul))
        if ((ws.turrets[i] + i * WARSHIP.turret.phase) % cd < 5) { // the flash — the five ticks after the round leaves
            ctx.fillStyle = (tick >> 1) % 2 ? P.charge : P.heatHot
            ctx.fillRect(x - 6, ry - 1, 2, 2)
        }
    }
    // --- the engine nozzles: two face mounts, rows from the sim's own law
    for (let i = 0; i < 2; i++) {
        const ry = WARSHIP.engine.rows[i]
        ctx.fillStyle = P.nozzle
        ctx.fillRect(x - 4, ry - 11, 6, 22)
        ctx.fillStyle = P.seam
        for (let v = 0; v < 3; v++) ctx.fillRect(x - 4, ry - 8 + v * 7, 6, 2) // vent slats
        ctx.fillStyle = P.gunLit
        ctx.fillRect(x - 4, ry - 11, 6, 1) // lit upper lip
    }
    // --- the spout: a collar on the face, the bulb's home. Shut is a sealed
    // iris; heating is the amber tell; open slides the bulb proud of the face
    // (clipped at the plane — the part still inside the hull stays hidden).
    const ey = WARSHIP.eyeY
    ctx.fillStyle = P.collar
    ctx.fillRect(x - 6, ey - 14, 10, 28)
    ctx.fillStyle = P.collarLit
    ctx.fillRect(x - 6, ey - 14, 10, 1) // lit upper lip
    ctx.fillRect(x - 7, ey - 14, 1, 28) // left rim
    ctx.fillStyle = P.mouth
    ctx.fillRect(x - 4, ey - 10, 8, 20)
    if (ws.spout === 'shut') {
        ctx.fillStyle = P.shut
        ctx.fillRect(x - 4, ey - 10, 8, 9) // the shutter's two plates
        ctx.fillRect(x - 4, ey + 1, 8, 9)
        ctx.fillStyle = P.seam
        ctx.fillRect(x - 4, ey - 1, 8, 2) // the sealed seam between them
    } else if (ws.spout === 'heating') {
        ctx.fillStyle = (tick >> 2) % 2 ? P.heat : P.collarLit // the seam heats amber before the bulb answers
        ctx.fillRect(x - 4, ey - 1, 8, 2)
        ctx.fillStyle = P.heatHot
        ctx.fillRect(x - 4, ey - 10, 8, 1) // the mouth's rims catch the heat
        ctx.fillRect(x - 4, ey + 9, 8, 1)
    } else {
        // open: the throat glows behind the bulb, and the bulb rides proud
        ctx.fillStyle = (tick >> 2) % 2 ? P.eyeIris : P.heat
        ctx.fillRect(x - 4, ey - 1, 8, 2)
        const bx = Math.round(x + WARSHIP.eyeOut)
        ctx.save()
        ctx.beginPath()
        ctx.rect(0, top, x + 2, bot - top)
        ctx.clip()
        disc(bx, ey, WARSHIP.eyeR, P.eyeRing)
        disc(bx, ey, 6, P.eyeIris)
        disc(bx, ey, 3, P.eyePupil)
        ctx.fillStyle = P.eyeHot
        ctx.fillRect(bx - 4, ey - 4, 2, 2) // the glint — the bulb looks back
        ctx.restore()
    }
    // --- the flame curtains: drawn last over the face — the shield IS the
    // fire, and the fire covers what it shields (the eye's own row hides the
    // bulb while its mount burns). The band is the sim's band, twice tall.
    for (let i = 0; i < 2; i++) {
        if ((ws.engines[i] + i * WARSHIP.engine.phase) % WARSHIP.engine.gap >= WARSHIP.engine.fire) continue
        const ry = WARSHIP.engine.rows[i]
        const len = WARSHIP.engine.jet + (((tick * 11 + i * 29) % 5) - 2) // a flicker of the jet's reach
        ctx.fillStyle = P.flameEdge
        ctx.fillRect(x - 4 - len, ry - WARSHIP.engine.band, len, WARSHIP.engine.band * 2)
        ctx.fillStyle = P.flameMid
        ctx.fillRect(x - 4 - Math.round(len * 0.7), ry - 5, Math.round(len * 0.7), 10)
        ctx.fillStyle = P.flameCore
        ctx.fillRect(x - 4 - Math.round(len * 0.38), ry - 2, Math.round(len * 0.38), 4)
    }
    // accumulated fire: every spent heart leaves a blackened scar with an ember
    const spent = ws.max - ws.hp
    for (let ki = 0; ki < spent; ki++) {
        const sxp = x + 14 + ((ki * 53) % 80)
        const syp = top + 12 + ((ki * 37) % (bot - top - 24))
        ctx.fillStyle = P.scar
        ctx.fillRect(sxp, syp, 4, 3)
        ctx.fillStyle = P.scarEmber
        ctx.fillRect(sxp + 1, syp + 1, 2, 1)
    }
    if (ws.flashT > 0 && !dying) { // fresh hit: the whole mass blinks
        ctx.fillStyle = P.flash
        ctx.fillRect(x, top, W - x, bot - top)
    }
    if (dying) {
        // the slackening: hot seams walk the hull as the booms do
        if ((tick >> 1) % 3 !== 0) {
            ctx.fillStyle = P.deathSeam
            ctx.fillRect(x, top, W - x, bot - top)
        }
        const sxp = x + 10 + Math.floor(k * 0.3)
        ctx.fillStyle = 'rgba(255,170,60,0.30)'
        ctx.fillRect(sxp - 4, top + 14 + ((k * 11) % 90), 9, 26)
        ctx.fillStyle = '#ffd070'
        ctx.fillRect(sxp, top + 20 + ((k * 17) % 80), 3, 3)
    }
    ctx.restore()
}

// #11116 the Compiler: a vertical stack of three organs pinned to the face
// plane — the road's escalator, and the one boss built as a machine instead of
// a beast. Graphite-green steel with an acid conduit running between the
// segments (the Warship is blue-grey garrison; this is a printer's brain).
// Every weak point the sim owns is drawn where the sim says it is: the lid's
// iris (top), the vent's iris (mid), the belly's heavy plating (bottom — the
// range law made visible), and the final core disc, which rides proud of the
// face only once top AND mid have fallen. The clock meter on the crown is the
// timeout law, the same meter the Warship wears.
export function drawCompiler(ctx, cp, camX, tick, fireMul = 1) {
    const P = {
        hull: '#333d38', plate: '#3f4a44', rib: '#28312c', seam: '#131814',
        rivet: '#57645c', lip: '#66746c',
        face: '#46544c', faceSeam: '#84948a',
        gun: '#222a25', gunLit: '#6e7e74', charge: '#b8ff50',
        conduit: '#9fff50', conduitDim: '#3f6b28', conduitDead: '#1c2418',
        iris: '#2c3630', irisLit: '#7c8c80', recess: '#0a0d0a',
        disc: '#d6ff90', discRing: '#5f9c30', discHot: '#ffffff',
        core: '#b8ff50', coreRing: '#7cd438', coreHot: '#eaffd0', coreDim: '#39511f',
        heat: '#ff9030', heatHot: '#ffd070',
        scar: '#0e120e', scarEmber: '#c06820',
        flash: 'rgba(220,255,220,0.16)', deathSeam: 'rgba(210,255,150,0.10)',
        clock: '#b8ff50', clockTrack: '#131814',
    }
    // a pixel disc — the frame's one language for circles (drawCyst's idiom)
    const disc = (cx, cy, r, col) => {
        ctx.fillStyle = col
        for (let dy = -r; dy <= r; dy++) {
            const w = Math.round(Math.sqrt(r * r - dy * dy))
            ctx.fillRect(cx - w, cy + dy, w * 2 + 1, 1)
        }
    }
    const x = Math.round(cp.x - camX) // the face plane on screen (hull mass x..W)
    const top = FIELD_TOP, bot = FIELD_BOT
    const C = COMPILER
    const dying = cp.dyingT > 0
    const k = dying ? 240 - cp.dyingT : 0
    ctx.save()
    if (dying) {
        const cx = x + 48, cy = (top + bot) / 2
        ctx.translate(cx, cy)
        ctx.rotate(k * 0.0007) // the stack lists into its own fire — the Warship's shade
        ctx.translate(-cx + (((tick * 13) % 3) - 1), -cy + (((tick * 7) % 3) - 1))
    }
    // --- the hull mass: face to the cabinet's right edge, crown to belly
    ctx.fillStyle = P.hull
    ctx.fillRect(x, top, W - x, bot - top)
    // the three organ frames: plates inside each segment's rows, a dark channel
    // between them with the acid conduit — the machine's own circulatory line
    const segs = [
        { y0: C.top.y0, y1: C.top.y1, hp: cp.top.hp, max: cp.top.max },
        { y0: C.mid.y0, y1: C.mid.y1, hp: cp.mid.hp, max: cp.mid.max },
        { y0: C.bottom.y0, y1: C.bottom.y1, hp: cp.bottom.hp, max: cp.bottom.max },
    ]
    for (const sg of segs) {
        ctx.fillStyle = P.plate
        for (let by = sg.y0 + 6; by < sg.y1 - 8; by += 18) ctx.fillRect(x + 10, by, W - x - 16, 7)
        ctx.fillStyle = P.seam
        for (let by = sg.y0 + 12; by < sg.y1 - 6; by += 18) ctx.fillRect(x + 10, by, W - x - 16, 2)
        ctx.fillStyle = P.rib
        for (let px = x + 18; px < W - 8; px += 24) ctx.fillRect(px, sg.y0 + 3, 2, sg.y1 - sg.y0 - 6)
        // the segment frame: lit lip above, shadow below
        ctx.fillStyle = P.lip
        ctx.fillRect(x + 8, sg.y0 - 2, W - x - 8, 2)
        ctx.fillStyle = P.seam
        ctx.fillRect(x + 8, sg.y1, W - x - 8, 2)
        // a dead segment is a hollow: blackened cells, embers still breathing
        if (sg.hp <= 0) {
            ctx.fillStyle = P.recess
            ctx.fillRect(x + 10, sg.y0 + 2, W - x - 16, sg.y1 - sg.y0 - 4)
            for (let ci = 0; ci < 14; ci++) {
                const cxp = x + 14 + ((ci * 47) % (W - x - 24))
                const cyp = sg.y0 + 5 + ((ci * 31) % (sg.y1 - sg.y0 - 10))
                ctx.fillStyle = ci % 3 ? P.scar : P.scarEmber
                ctx.fillRect(cxp, cyp, 3, 2)
            }
        }
    }
    // the channels between the organs: dark, with the conduit's live line
    for (const gy of [C.top.y1, C.mid.y1]) {
        const gh = gy === C.top.y1 ? C.mid.y0 - C.top.y1 : C.bottom.y0 - C.mid.y1
        ctx.fillStyle = P.seam
        ctx.fillRect(x, gy, W - x, gh)
        const live = gy === C.top.y1 ? cp.top.hp > 0 : cp.mid.hp > 0
        ctx.fillStyle = live ? (((tick >> 3) % 4) === 0 ? P.conduit : P.conduitDim) : P.conduitDead
        ctx.fillRect(x + 4, gy + 2, W - x - 8, 2)
    }
    // rivets — seeded by position, never a roll
    ctx.fillStyle = P.rivet
    for (let px = 10; px < W - x - 10; px += 13) {
        for (let py = top + 8; py < bot - 8; py += 26) {
            const n = (px * 7 + py * 13) % 11
            if (n < 4) ctx.fillRect(x + px + n, py + ((px * 3) % 5), 2, 2)
        }
    }
    // the face plate: the plane the shots meet — a lighter strip, seamed both sides
    ctx.fillStyle = P.face
    ctx.fillRect(x, top, 8, bot - top)
    ctx.fillStyle = P.faceSeam
    ctx.fillRect(x, top, 1, bot - top)
    ctx.fillStyle = P.seam
    ctx.fillRect(x + 7, top, 1, bot - top)
    // the cabinet's clock: a thin meter along the mass's crown — the timeout
    // is a law of the machine, and the machine shows its face
    const clk = Math.max(0, Math.min(1, cp.t / C.timeout))
    ctx.fillStyle = P.clockTrack
    ctx.fillRect(x + 12, top + 3, W - x - 24, 2)
    ctx.fillStyle = P.clock
    ctx.fillRect(x + 12, top + 3, Math.round((W - x - 24) * clk), 2)
    // --- the iris doors: the top's lid and the mid's vent. The opening is the
    // telegraph (the shutter slides), the open IS the only door (the disc rides
    // proud) — exactly the two states the shot law reads. A dead segment's
    // iris is gone with it.
    const iris = (cy, phase, phaseT, lengths, live) => {
        // the recess: the slot the shutter covers
        ctx.fillStyle = P.recess
        ctx.fillRect(x - 1, cy - 12, 10, 24)
        if (!live) { // the organ fell — the slot is a wound in the face
            ctx.fillStyle = P.scarEmber
            ctx.fillRect(x - 1, cy - 1, 3, 2)
            return
        }
        // the disc rides proud only while the door is fully open — the sim's law
        if (phase === 'open') {
            disc(x + (cy === C.top.coreY ? C.top.coreOut : C.mid.coreOut), cy, 9, P.discRing)
            disc(x + (cy === C.top.coreY ? C.top.coreOut : C.mid.coreOut), cy, 6, P.disc)
            ctx.fillStyle = ((tick >> 2) % 2) ? P.discHot : P.disc
            ctx.fillRect(x + (cy === C.top.coreY ? C.top.coreOut : C.mid.coreOut) - 1, cy - 1, 3, 3)
        }
        // the shutter: two plates that part as the door runs (progress 0..1)
        let p = 0
        if (phase === 'opening') p = 1 - phaseT / lengths.opening
        else if (phase === 'open') p = 1
        else if (phase === 'closing') p = phaseT / lengths.closing
        const slide = Math.round(p * 11)
        ctx.fillStyle = P.iris
        ctx.fillRect(x - 3, cy - 12 - slide, 8, 12)
        ctx.fillRect(x - 3, cy + slide, 8, 12)
        ctx.fillStyle = P.irisLit
        ctx.fillRect(x - 3, cy - 12 - slide, 8, 1) // lit lips — the plates' edges catch the light
        ctx.fillRect(x - 3, cy + 11 + slide, 8, 1)
    }
    iris(C.top.coreY, cp.top.lid, cp.top.lidT, C.top.lid, cp.top.hp > 0)
    iris(C.mid.coreY, cp.mid.vent, cp.mid.ventT, C.mid.vent, cp.mid.hp > 0)
    // --- the side cannons: two authored mounts per organ, muzzles left. The
    // bead is honest: it rides the same clock the round does (cd scaled by
    // fireMul, the sim's own law), so it lights as the muzzle speaks.
    const guns = (rows, turrets, tg) => {
        for (let i = 0; i < 2; i++) {
            const ry = rows[i]
            ctx.fillStyle = P.gun
            ctx.fillRect(x - 5, ry - 4, 8, 9)
            ctx.fillStyle = P.gunLit
            ctx.fillRect(x - 5, ry - 4, 8, 1) // lit upper lip
            ctx.fillStyle = P.seam
            ctx.fillRect(x - 6, ry - 1, 3, 3) // the muzzle
            const cd = Math.max(1, Math.round((tg.gap + i * tg.bump) / fireMul))
            if ((turrets[i] + i * tg.phase) % cd < 5) { // the flash — the five ticks after the round leaves
                ctx.fillStyle = (tick >> 1) % 2 ? P.charge : P.heatHot
                ctx.fillRect(x - 6, ry - 1, 2, 2)
            }
        }
    }
    if (cp.mid.hp > 0) guns(C.mid.turret.rows, cp.mid.turrets, C.mid.turret)
    if (cp.bottom.hp > 0) guns(C.bottom.turret.rows, cp.bottom.turrets, C.bottom.turret)
    // --- the belly: the close-range organ. Heavy plating and deflector ridges
    // — the range law made visible: the shots that turn off this plating only
    // arrive from inside the window, and the ridges say so.
    if (cp.bottom.hp > 0) {
        ctx.fillStyle = P.rib
        for (let by = C.bottom.y0 + 6; by < C.bottom.y1 - 6; by += 12) ctx.fillRect(x + 8, by, 6, 3) // deflector teeth on the face
        ctx.fillStyle = P.lip
        ctx.fillRect(x + 8, C.bottom.gunY - 1, W - x - 14, 3) // the gun row's rail
    }
    // --- the final core: exposed the tick top AND mid fall. It rides proud of
    // the face on the mid's row, facing left, and its light fades with its own
    // hearts — the charged-shot law's target, drawn as the only thing on the
    // board that answers to nothing but a charged shot.
    if (cp.coreAt && !dying) {
        const ex = x + C.core.out
        const frac = cp.coreMax > 0 ? cp.coreHp / cp.coreMax : 0
        const pulse = ((tick >> 2) % 2) === 0
        disc(ex, C.core.y, C.core.r, pulse ? P.coreRing : P.coreDim)
        disc(ex, C.core.y, 6, pulse ? P.core : P.coreRing)
        ctx.fillStyle = frac > 0.5 ? P.coreHot : P.core
        ctx.fillRect(ex - 2, C.core.y - 2, 4, 4)
        // its hearts: a thin meter under the disc — the last weak point shows
        // how much charge is left in it
        ctx.fillStyle = P.clockTrack
        ctx.fillRect(ex - 10, C.core.y + 14, 20, 2)
        ctx.fillStyle = P.core
        ctx.fillRect(ex - 10, C.core.y + 14, Math.round(20 * frac), 2)
    }
    // accumulated fire: every spent heart leaves a blackened scar with an ember
    for (let si = 0; si < segs.length; si++) {
        const sg = segs[si]
        const spent = sg.max - sg.hp
        for (let ki = 0; ki < spent; ki++) {
            const sxp = x + 14 + ((ki * 53 + si * 29) % (W - x - 28))
            const syp = sg.y0 + 6 + ((ki * 37 + si * 17) % (sg.y1 - sg.y0 - 12))
            ctx.fillStyle = P.scar
            ctx.fillRect(sxp, syp, 4, 3)
            ctx.fillStyle = P.scarEmber
            ctx.fillRect(sxp + 1, syp + 1, 2, 1)
        }
    }
    if (cp.flashT > 0 && !dying) { // fresh hit: the whole mass blinks
        ctx.fillStyle = P.flash
        ctx.fillRect(x, top, W - x, bot - top)
    }
    if (dying) { // the fire within: seams glow as the stack comes apart
        ctx.fillStyle = P.deathSeam
        ctx.fillRect(x, top, W - x, bot - top)
    }
    ctx.restore()
}

// #11116 stage 4: BELLMITE — the heart's guard on the finale approach. A
// roaming Bydo flesh mass: no face plane, no door — the mass IS the boss, and
// it roams the locked field on its own erratic clock (bellmitePos — the one
// source of truth the collision law, the autopilot and this layer all read, so
// what kills is what is drawn). Crimson meat under chitin ribs with a pale
// nucleus pulsing at its centre: the nucleus IS the tell — when the mass coils
// it flares white and the sockets charge (the punish window made visible), and
// past half the pool the meat runs hotter and the pulse quickens (the rage).
// The clock meter above the mass is the timeout law — the same meter the
// Warship and the Compiler wear, but it rides with the roaming mass. The orbs
// need no art here: they ride the ricochet grammar's own trail (drawBullet).
export function drawBellmite(ctx, bm, camX, tick) {
    const rage = bm.raged ? 1 : 0
    const P = rage ? {
        flesh: '#5c1c28', plate: '#722838', rib: '#461420', seam: '#200810',
        lip: '#944054', chitin: '#84384c', chitinLit: '#b05870',
        coreDim: '#c05068', core: '#ff8098', coreHot: '#ffffff',
        socket: '#180608', socketLit: '#ff6080',
        clock: '#ff5070', clockTrack: '#200810',
        scar: '#180608', scarEmber: '#e05060',
        flash: 'rgba(255,210,220,0.18)', deathSeam: 'rgba(255,170,190,0.10)',
    } : {
        flesh: '#46181f', plate: '#582230', rib: '#341018', seam: '#180608',
        lip: '#743444', chitin: '#643040', chitinLit: '#8c4858',
        coreDim: '#904050', core: '#e06878', coreHot: '#ffe8ec',
        socket: '#120406', socketLit: '#ff5070',
        clock: '#ff4060', clockTrack: '#180608',
        scar: '#120406', scarEmber: '#c04050',
        flash: 'rgba(255,220,230,0.16)', deathSeam: 'rgba(255,180,200,0.10)',
    }
    // a pixel disc — the frame's one language for circles (drawCyst's idiom)
    const disc = (cx, cy, r, col) => {
        ctx.fillStyle = col
        for (let dy = -r; dy <= r; dy++) {
            const w = Math.round(Math.sqrt(r * r - dy * dy))
            ctx.fillRect(cx - w, cy + dy, w * 2 + 1, 1)
        }
    }
    const p = bellmitePos(bm)
    const x = Math.round(p.x - camX), y = Math.round(p.y)
    const dying = bm.dyingT > 0
    const k = dying ? 240 - bm.dyingT : 0
    const coil = bm.phase === 'coil' && !dying
    // the pulse: the nucleus breathes — slower calm, quicker rage
    const beat = 0.5 + 0.5 * Math.sin(tick * (rage ? 0.24 : 0.13))
    ctx.save()
    if (dying) {
        ctx.translate(x, y)
        ctx.rotate(k * 0.0009) // the mass lists into its own fire — the Compiler's shade
        ctx.translate(-x + (((tick * 13) % 3) - 1), -y + (((tick * 7) % 3) - 1))
    }
    // --- the mass: a bell of meat — dome above, flared skirt below. The hitbox
    //     is r 13; the visual shell runs ~17 so the drawn mass owns the strike
    const squeeze = coil ? 2 : 0 // the coil compresses the mass — the tell made flesh
    disc(x, y, 17 - squeeze, P.flesh)
    // the skirt: the bell's mouth, flared and seamed
    ctx.fillStyle = P.flesh
    ctx.fillRect(x - 15, y + 8, 30, 7)
    ctx.fillStyle = P.lip
    ctx.fillRect(x - 15, y + 8, 30, 1) // the skirt's lit hem
    ctx.fillStyle = P.seam
    ctx.fillRect(x - 15, y + 14, 30, 2)
    // --- chitin ribs: five plates across the dome, lit on the leading edge
    for (let i = 0; i < 5; i++) {
        const rx = x - 12 + i * 6
        ctx.fillStyle = P.chitin
        ctx.fillRect(rx, y - 14 + squeeze, 3, 22 - squeeze * 2)
        ctx.fillStyle = P.chitinLit
        ctx.fillRect(rx, y - 14 + squeeze, 1, 22 - squeeze * 2)
    }
    // the dome's crown seam
    ctx.fillStyle = P.seam
    ctx.fillRect(x - 10, y - 15 + squeeze, 20, 2)
    // --- the nucleus: the pulse at the centre. Calm is a slow red breath; the
    //     coil is the white flare (the tell AND the punish window); the burst's
    //     answer rides the sockets' own flash below.
    disc(x, y, 6, P.coreDim)
    const nr = coil ? 5 : 3 + Math.round(beat * 2)
    disc(x, y, nr, coil ? P.coreHot : P.core)
    if (coil) {
        disc(x, y, 7, 'rgba(255,240,245,0.35)') // the flare's halo
        ctx.fillStyle = P.coreHot
        ctx.fillRect(x - 8, y - 1, 16, 1) // the flare's crosshair
        ctx.fillRect(x - 1, y - 8, 1, 16)
    } else {
        ctx.fillStyle = P.coreHot
        ctx.fillRect(x - 1, y - 2, 2, 2) // the glint — the mass looks back
    }
    // --- the orb sockets: five recesses on the left rim (the firing side),
    //     charging with the coil, answering with the burst
    for (let i = 0; i < 5; i++) {
        const a = Math.PI + (i - 2) * 0.42
        const sxp = Math.round(x + Math.cos(a) * 14)
        const syp = Math.round(y + Math.sin(a) * 14)
        ctx.fillStyle = P.socket
        ctx.fillRect(sxp - 1, syp - 1, 3, 3)
        if (bm.phase === 'burst' && bm.flashT > 0) {
            ctx.fillStyle = P.socketLit
            ctx.fillRect(sxp - 1, syp - 1, 2, 2)
        } else if (coil) {
            ctx.fillStyle = P.socketLit
            ctx.fillRect(sxp, syp, 1, 1)
        }
    }
    // --- accumulated fire: every spent heart leaves a blackened scar with an
    //     ember still breathing (the Warship's law, on roaming flesh)
    const spent = bm.max - bm.hp
    for (let ki = 0; ki < spent; ki++) {
        const sxp = x - 10 + ((ki * 53) % 22)
        const syp = y - 10 + ((ki * 37) % 22)
        ctx.fillStyle = P.scar
        ctx.fillRect(sxp, syp, 3, 2)
        ctx.fillStyle = P.scarEmber
        ctx.fillRect(sxp + 1, syp + 1, 1, 1)
    }
    // --- the cabinet's clock: a thin meter above the mass, riding with it —
    //     the timeout is a law of the guard, and the guard shows its face
    const clk = Math.max(0, Math.min(1, bm.t / BELLMITE.timeout))
    const my = Math.max(FIELD_TOP + 2, Math.min(FIELD_BOT - 4, y - 24))
    ctx.fillStyle = P.clockTrack
    ctx.fillRect(x - 14, my, 28, 2)
    ctx.fillStyle = P.clock
    ctx.fillRect(x - 14, my, Math.round(28 * clk), 2)
    if (bm.flashT > 0 && !dying && bm.phase !== 'burst') { // fresh hit: the mass blinks
        ctx.fillStyle = P.flash
        ctx.fillRect(x - 17, y - 17, 34, 34)
    }
    if (dying) { // the fire within: seams glow as the mass comes apart
        if ((tick >> 1) % 3 !== 0) {
            ctx.fillStyle = P.deathSeam
            ctx.fillRect(x - 17, y - 17, 34, 34)
        }
        ctx.fillStyle = 'rgba(255,120,140,0.30)'
        ctx.fillRect(x - 6 + ((k * 11) % 12), y - 8 + ((k * 17) % 16), 5, 5)
        ctx.fillStyle = '#ffd0d8'
        ctx.fillRect(x - 2 + ((k * 23) % 8), y - 4 + ((k * 13) % 10), 3, 3)
    }
    ctx.restore()
}

// #11116 stage 5 — DOPS RUSH: the hulking cubes of the loop's leg-1 gate.
// The era's language for a machine body: a rust-umber plate box (leg 1's
// marrow umber), lit on the leading edges, seamed with Bydo green that
// breathes on the tick, riveted at the corners, a dark core recess at the
// knot. The beat is the strategy book's: the DROP rides in with its motion
// seam, the DANCE breathes, the TURN is the white flare + compression (DOBK's
// law — the tell AND the last kill window), and the HUNT burns the seams
// hot. Nearest-neighbour pixels, the frame's one language.
export function drawDops(ctx, dops, camX, tick) {
    const P = {
        body: '#6e4a2c', bodyLit: '#96683c', bodyDark: '#4a3018', seam: '#241408',
        bydo: '#3f7a34', bydoLit: '#68b048', bydoHot: '#a8e878',
        core: '#1a2a10', hot: '#fff3dc',
        flash: 'rgba(255,235,200,0.22)', drop: 'rgba(150,104,60,0.30)',
    }
    for (const c of dops.cubes) {
        if (c.hp <= 0 || c.phase === 'wait') continue // dead, or above the canvas — not yet entered
        const x = Math.round(c.x - camX), y = Math.round(c.y)
        const turn = c.phase === 'turn'
        const hunt = c.phase === 'hunt'
        const squeeze = turn ? 2 : 0 // the telegraph compresses the cube — the tell made flesh
        const s = 14 - squeeze        // the half-size; the hitbox is r 14, the visual owns the strike
        // the drop's motion seam — the entrance IS the drop
        if (c.phase === 'drop') {
            ctx.fillStyle = P.drop
            ctx.fillRect(x - 2, y - s - 12, 4, 9)
        }
        // the body: the rust-umber plate, lit top-left, shadowed bottom-right
        ctx.fillStyle = P.body
        ctx.fillRect(x - s, y - s, s * 2, s * 2)
        ctx.fillStyle = P.bodyLit
        ctx.fillRect(x - s, y - s, s * 2, 2)
        ctx.fillRect(x - s, y - s, 2, s * 2)
        ctx.fillStyle = P.bodyDark
        ctx.fillRect(x - s, y + s - 2, s * 2, 2)
        ctx.fillRect(x + s - 2, y - s, 2, s * 2)
        // the Bydo seams: the green flesh between the plates — it breathes on
        // the tick, and the hunt burns it hot
        ctx.fillStyle = hunt ? P.bydoHot : P.bydo
        ctx.fillRect(x - 1, y - s + 4, 2, s * 2 - 8)
        ctx.fillRect(x - s + 4, y - 1, s * 2 - 8, 2)
        const beat = 0.5 + 0.5 * Math.sin(tick * 0.09 + c.i * 1.3)
        if (!hunt && beat > 0.72) {
            ctx.fillStyle = P.bydoLit
            ctx.fillRect(x - 1, y - s + 4, 2, s * 2 - 8)
            ctx.fillRect(x - s + 4, y - 1, s * 2 - 8, 2)
        }
        // the core recess: the dark eye at the seam's knot, the glint in it
        ctx.fillStyle = P.core
        ctx.fillRect(x - 3, y - 3, 6, 6)
        ctx.fillStyle = hunt ? P.bydoHot : P.bydoLit
        ctx.fillRect(x - 1, y - 1, 2, 2)
        // the corner rivets — the plate's own hardware
        ctx.fillStyle = P.seam
        ctx.fillRect(x - s + 2, y - s + 2, 2, 2)
        ctx.fillRect(x + s - 4, y - s + 2, 2, 2)
        ctx.fillRect(x - s + 2, y + s - 4, 2, 2)
        ctx.fillRect(x + s - 4, y + s - 4, 2, 2)
        // the turn flare: the white tell — the rim lights and the crosshair
        // seam burns (DOBK's coil grammar, the cube's own)
        if (turn) {
            ctx.fillStyle = P.hot
            ctx.fillRect(x - s - 1, y - s - 1, s * 2 + 2, 1)
            ctx.fillRect(x - s - 1, y + s, s * 2 + 2, 1)
            ctx.fillRect(x - s - 1, y - s - 1, 1, s * 2 + 2)
            ctx.fillRect(x + s, y - s - 1, 1, s * 2 + 2)
            ctx.fillRect(x - 4, y, 8, 1)
            ctx.fillRect(x, y - 4, 1, 8)
        }
        // the hit flash — the plate answers the strike
        if (c.flashT > 0) {
            ctx.fillStyle = P.flash
            ctx.fillRect(x - s, y - s, s * 2, s * 2)
        }
    }
}

// ---------------------------------------------------------------- BRONCO ----
// #11116 stage 6: the second road's clear. The yellow trash chutes ride the
// field's top (the source's own: "the yellow trash chutes"), the chaff falls
// their columns as scrap plates, and the green boxes — "the one exception" —
// ride the wider net as hazard-plated crates. The mass stations at the right:
// rust-umber plate over Bydo flesh, a shutter over its core that runs the
// fight's beat (shut = dark, flare = the seam lights, open = the core shows
// and the flesh bleeds). Zero rng in the art: every variation is tick or
// position arithmetic.
export function drawBronco(ctx, bn, camX, tick) {
    const P = {
        chute: '#c8a028', chuteLit: '#e8c860', chuteDark: '#786018', chuteMouth: '#241c08',
        scrap: '#d8b840', scrapDark: '#685010', scrapGrey: '#908878',
        box: '#4a8a30', boxLit: '#78b848', boxDark: '#1c3810', boxFrame: '#102008', boxHazard: '#c8a028',
        body: '#6e4a2c', bodyLit: '#96683c', bodyDark: '#4a3018', seam: '#241408',
        bydo: '#3f7a34', bydoLit: '#68b048', bydoHot: '#a8e878',
        core: '#1a2a10', hot: '#fff3dc', ember: '#ff8040',
        flash: 'rgba(255,235,200,0.22)', shutter: '#3a2410',
    }
    // the chutes' mouths at the field's top — the columns the rain falls
    for (let ci = 0; ci < BRONCO.cols.length; ci++) {
        const cx = Math.round(BRONCO.cols[ci])
        const cy = FIELD_TOP
        ctx.fillStyle = P.chuteDark
        ctx.fillRect(cx - 9, cy - 10, 18, 10)
        ctx.fillStyle = P.chute
        ctx.fillRect(cx - 9, cy - 10, 18, 2)
        ctx.fillRect(cx - 9, cy - 10, 2, 10)
        ctx.fillRect(cx + 7, cy - 10, 2, 10)
        ctx.fillStyle = P.chuteLit
        ctx.fillRect(cx - 7, cy - 8, 14, 1)
        // the mouth: dark, and the warning seam breathes on the tick
        ctx.fillStyle = P.chuteMouth
        ctx.fillRect(cx - 6, cy - 6, 12, 6)
        const breathe = 0.5 + 0.5 * Math.sin(tick * 0.07 + ci * 1.7)
        if (breathe > 0.6) {
            ctx.fillStyle = P.chute
            ctx.fillRect(cx - 6, cy - 6, 12, 1)
        }
    }
    // the chaff — scrap plates tumbling down their columns (the tumble is
    // position arithmetic, never rng; the size varies on the scrap's own coords)
    for (const tr of bn.trash) {
        const x = Math.round(tr.x - camX), y = Math.round(tr.y)
        const kind = (Math.round(tr.x) + Math.round(tr.y)) % 3
        const s = kind === 0 ? 3 : kind === 1 ? 4 : 3
        const tilt = ((tr.y * 0.13) | 0) % 2
        ctx.fillStyle = kind === 2 ? P.scrapGrey : P.scrap
        ctx.fillRect(x - s, y - s + tilt, s * 2, s * 2 - tilt)
        ctx.fillStyle = P.scrapDark
        ctx.fillRect(x - s, y - s + tilt, s * 2, 1)
        ctx.fillRect(x - s + ((tr.y * 0.07) | 0) % 2, y - s + tilt + 1, 1, s * 2 - tilt - 1)
    }
    // the green boxes — the heavy fall: hazard-plated crates, frame and all
    // (the source's "large green boxes"; plated, not fleshy — they read as
    // "dodge these", never as "shoot these")
    for (const bx of bn.boxes) {
        const x = Math.round(bx.x - camX), y = Math.round(bx.y)
        const s = BRONCO.boxR
        ctx.fillStyle = P.boxFrame
        ctx.fillRect(x - s - 1, y - s - 1, s * 2 + 2, s * 2 + 2)
        ctx.fillStyle = P.box
        ctx.fillRect(x - s, y - s, s * 2, s * 2)
        ctx.fillStyle = P.boxLit
        ctx.fillRect(x - s, y - s, s * 2, 2)
        ctx.fillRect(x - s, y - s, 2, s * 2)
        ctx.fillStyle = P.boxDark
        ctx.fillRect(x - s, y + s - 2, s * 2, 2)
        ctx.fillRect(x + s - 2, y - s, 2, s * 2)
        // the cross-brace and the hazard notches — the crate's own hardware
        ctx.fillStyle = P.boxDark
        ctx.fillRect(x - s + 3, y - 1, s * 2 - 6, 2)
        ctx.fillRect(x - 1, y - s + 3, 2, s * 2 - 6)
        ctx.fillStyle = P.boxHazard
        ctx.fillRect(x - s + 2, y - s + 2, 3, 3)
        ctx.fillRect(x + s - 5, y - s + 2, 3, 3)
        ctx.fillRect(x - s + 2, y + s - 5, 3, 3)
        ctx.fillRect(x + s - 5, y + s - 5, 3, 3)
    }
    // the mass itself — the station's answer. The shutter runs the beat:
    // shut (dark, the plates together), flare (the seam lights — the tell),
    // open (the core shows, hot, and the flesh bleeds)
    if (bn.dyingT > 0) {
        // the fall: the mass collapses into its own rake — the plate darkens
        // and sinks as the booms cross the field
        const sink = (170 - bn.dyingT) * 0.12
        const x = Math.round(bn.x - camX), y = Math.round(BRONCO.openY + sink)
        const fade = Math.max(0, bn.dyingT / 170)
        ctx.globalAlpha = 0.3 + 0.7 * fade
        ctx.fillStyle = P.bodyDark
        ctx.fillRect(x - 18, y - 20, 36, 40)
        ctx.fillStyle = P.seam
        ctx.fillRect(x - 18, y - 20, 36, 3)
        ctx.fillRect(x - 18, y + 17, 36, 3)
        ctx.globalAlpha = 1
        return
    }
    const x = Math.round(bn.x - camX), y = Math.round(BRONCO.openY)
    const open = bn.phase === 'open'
    const flare = bn.phase === 'flare'
    // the mounting plate — the mass hangs at its station on hardware
    ctx.fillStyle = P.seam
    ctx.fillRect(x + 14, y - 26, 6, 52)
    ctx.fillStyle = P.bodyDark
    ctx.fillRect(x + 15, y - 24, 4, 48)
    // the body: the hulking plate, lit top-left, shadowed bottom-right
    ctx.fillStyle = P.body
    ctx.fillRect(x - 18, y - 22, 36, 44)
    ctx.fillStyle = P.bodyLit
    ctx.fillRect(x - 18, y - 22, 36, 2)
    ctx.fillRect(x - 18, y - 22, 2, 44)
    ctx.fillStyle = P.bodyDark
    ctx.fillRect(x - 18, y + 20, 36, 2)
    ctx.fillRect(x + 16, y - 22, 2, 44)
    // the Bydo seams — the green flesh between the plates; it breathes on the
    // tick, and burns hot in the flare (the tell made flesh)
    ctx.fillStyle = flare ? P.bydoHot : P.bydo
    ctx.fillRect(x - 18, y - 14, 3, 28)
    ctx.fillRect(x + 15, y - 14, 3, 28)
    const beat = 0.5 + 0.5 * Math.sin(tick * 0.08)
    if (!flare && beat > 0.72) {
        ctx.fillStyle = P.bydoLit
        ctx.fillRect(x - 18, y - 14, 3, 28)
        ctx.fillRect(x + 15, y - 14, 3, 28)
    }
    // the shutter: two plates over the core. Shut — together, dark. Flare —
    // parted by a hand's width, the seam lighting between. Open — parted wide,
    // the core shows and the kill window is the flesh's own.
    const part = open ? 9 : flare ? 3 : 0
    ctx.fillStyle = P.shutter
    ctx.fillRect(x - 13, y - 16, 12 - part, 32)
    ctx.fillRect(x + 1 + part, y - 16, 12 - part, 32)
    ctx.fillStyle = P.bodyDark
    ctx.fillRect(x - 13, y - 16, 12 - part, 2)
    ctx.fillRect(x + 1 + part, y - 16, 12 - part, 2)
    if (part > 0) {
        // the gap: the ember light between the plates — the flare's tell, and
        // the open window's invitation
        ctx.fillStyle = flare ? P.ember : P.hot
        ctx.fillRect(x - 1 - part, y - 14, part * 2, 28)
        if (open) {
            // the core: the dark eye in the light, the glint in it
            ctx.fillStyle = P.core
            ctx.fillRect(x - 4, y - 6, 8, 12)
            ctx.fillStyle = beat > 0.5 ? P.hot : P.ember
            ctx.fillRect(x - 2, y - 3, 4, 6)
        }
    }
    // the corner rivets — the plate's own hardware
    ctx.fillStyle = P.seam
    ctx.fillRect(x - 16, y - 20, 2, 2)
    ctx.fillRect(x + 14, y - 20, 2, 2)
    ctx.fillRect(x - 16, y + 18, 2, 2)
    ctx.fillRect(x + 14, y + 18, 2, 2)
    // the hit flash — the flesh answers the strike
    if (bn.flashT > 0) {
        ctx.fillStyle = P.flash
        ctx.fillRect(x - 18, y - 22, 36, 44)
    }
}

// ---------------------------------------------------------------- HUD ----
// #8854 the cabinet's second button: the burst. Two hard rims (the portal's
// own idiom) over a collapsing white core, gold teeth turning on the rim —
// the blast reads as Bydo-energy, not a clean circle, and it fades over the
// last few ticks instead of blinking out.
export function drawBlast(ctx, bl, camX) {
    const x = Math.round(bl.x - camX)
    const y = Math.round(bl.y)
    const fade = bl.age > CFG.bombT ? Math.max(0, 1 - (bl.age - CFG.bombT) / CFG.bombFade) : 1
    if (fade <= 0 || bl.r <= 0) return
    if (bl.age <= 5) { // the opening flash — the core collapses as the ring takes over
        ctx.fillStyle = `rgba(255,255,255,${(0.45 * (1 - bl.age / 6)).toFixed(2)})`
        ctx.beginPath(); ctx.arc(x, y, Math.max(2, bl.r * 0.65), 0, Math.PI * 2); ctx.fill()
    }
    ctx.strokeStyle = `rgba(240,248,255,${(0.9 * fade).toFixed(2)})`
    ctx.lineWidth = 2
    ctx.beginPath(); ctx.arc(x, y, bl.r, 0, Math.PI * 2); ctx.stroke()
    ctx.strokeStyle = `rgba(138,224,255,${(0.5 * fade).toFixed(2)})`
    ctx.lineWidth = 1
    ctx.beginPath(); ctx.arc(x, y, Math.max(1, bl.r - 3), 0, Math.PI * 2); ctx.stroke()
    ctx.strokeStyle = `rgba(255,210,60,${(0.7 * fade).toFixed(2)})`
    for (let i = 0; i < 8; i++) {
        const a = bl.age * 0.09 + (i * Math.PI) / 4
        ctx.beginPath()
        ctx.moveTo(Math.round(x + Math.cos(a) * (bl.r - 2)), Math.round(y + Math.sin(a) * (bl.r - 2)))
        ctx.lineTo(Math.round(x + Math.cos(a) * (bl.r + 3)), Math.round(y + Math.sin(a) * (bl.r + 3)))
        ctx.stroke()
    }
}

// #scout29 — the gear row lays out by a measured cursor, never by fixed
// columns. Every token advances the cursor by its own ink, so no two tokens
// share a column however the load stacks: on fixed columns a full bit chain
// printed SHIELD under the purse's B (the glyphs shared columns 284-285, the
// row read as one fused token) and a charge arm holding two orbs plus the M
// pod sat the amber bead inside the gauge's first box. The purse (B + sparks)
// stays pinned at the right edge; this returns where each token rides and
// where the left cluster's ink ends, so the draw and the harness law read the
// same numbers.
export function gearRowInk(weapon, optN, hasM, nBits) {
    const wl = weapon === 'wave' ? 'WAVE' : weapon === 'laser' ? 'LASER' : weapon === 'double' ? 'DOUBLE' : 'VULCAN'
    const gauged = weapon === 'wave' || weapon === 'laser' || weapon === 'vulcan'
    let x = 90 + textWidth(wl) + 8
    const optX = []
    for (let i = 0; i < optN; i++) { optX.push(x); x += 7 }
    const beadX = hasM ? x : -1
    if (hasM) x += 7
    const gaugeX = []
    if (gauged) { x += 3; for (let i = 0; i < 3; i++) { gaugeX.push(x); x += 10 } x += 1 }
    const bitX = []
    for (let i = 0; i < nBits; i++) { bitX.push(x); x += 10 }
    x += 2
    const shieldX = nBits === 4 ? x : -1
    if (shieldX >= 0) x += textWidth('SHIELD') + 4
    // the first column past the left cluster's ink (purse B rides at 284)
    const end = shieldX >= 0 ? shieldX + textWidth('SHIELD')
        : bitX.length ? bitX[bitX.length - 1] + 7
        : gaugeX.length ? gaugeX[gaugeX.length - 1] + 8
        : beadX >= 0 ? beadX + 4
        : optX.length ? optX[optX.length - 1] + 4
        : 90 + textWidth(wl)
    return { wl, optX, beadX, gaugeX, bitX, shieldX, end }
}

export function drawHud(ctx, gs) {
    drawText(ctx, '1UP', 8, 8, (gs.tick % 50) < 36 ? '#e03030' : '#601010')
    drawText(ctx, String(gs.score).padStart(7, '0'), 44, 8, '#f0f0f0')
    drawText(ctx, 'HI', 196, 8, '#37d0ff')
    drawText(ctx, String(Math.max(gs.hi, gs.score)).padStart(7, '0'), 220, 8, '#f0f0f0')
    // #2906 HUD ember voice: at ignition the panic names itself by the score
    // field for ~1 s (hotAnn is the sim's juice countdown) — a first-timer
    // learns the rules changed without ever opening the F1 panel.
    if (gs.p1 && gs.p1.hotAnn > 0) drawText(ctx, 'HOT', 120, 8, ((gs.tick >> 2) % 2) ? '#ff7030' : '#7c2810')
    // #4060 the whole bottom row hangs under the field hairline (rows 217-223):
    // score row on top, gear row below, the hairline never has ink on it
    for (let i = 0; i < Math.min(gs.lives - 1, 5); i++) ctx.drawImage(SPR.shipIcon, 8 + i * 15, H - 7)
    // #2980: seat one's own return spells itself over its lives line — the
    // wing carried the stage, the pilot came back with it (one free life)
    if (gs.seatAnn > 0 && gs.seatIn === 1) {
        const px = 8 + Math.min(Math.max(gs.lives - 1, 0), 5) * 15 + 6
        drawText(ctx, 'PILOT IN', px, H - 7, ((gs.tick >> 2) % 2) ? '#ffe066' : '#6b5a1a')
    }
    // #8757 (mirror of #2980): the seat that went dark says so — while the
    // wing carries the stage, a word blinks over the empty lives line
    // (PILOT OUT ↔ PILOT IN, the seats' own pairing). Only while there is
    // someone to carry: solo and both-dark runs go to the curtain, not here.
    else if (gs.ship.out && gs.wing && !gs.wing.out && gs.wing.lives > 0) {
        drawText(ctx, 'PILOT OUT', 8, H - 7, (gs.tick % 30) < 20 ? '#e03030' : '#701818')
    }
    const optN = (gs.ship.opts || []).filter((o) => o.docked).length
    // #scout29 the gear row rides one measured cursor (gearRowInk) — no two
    // tokens share a column however the load stacks
    const gear = gearRowInk(gs.ship.weapon, optN, !!gs.ship.missiles, gs.bits.length)
    const wl = gear.wl
    const wcol = gs.ship.weapon === 'wave' ? '#37d0ff' : gs.ship.weapon === 'laser' ? '#ff5a7a' : '#9ac93c'
    drawText(ctx, wl, 90, H - 7, wcol)
    // #2919 option pips: one gold bead per docked orb, riding right behind
    // the arm word — the shield-guns stay readable in the middle of a fight
    for (let i = 0; i < gear.optX.length; i++) {
        ctx.fillStyle = ((gs.tick >> 3) % 4) === 0 ? '#fff2c0' : '#ffd870'
        ctx.fillRect(gear.optX[i], H - 5, 4, 4)
    }
    // #8957 the M pod's arm: one amber bead behind the option beads — the
    // pair is aboard and riding the main shot
    if (gear.beadX >= 0) {
        ctx.fillStyle = ((gs.tick >> 3) % 4) === 0 ? '#ffe0b0' : '#d88018'
        ctx.fillRect(gear.beadX, H - 5, 4, 4)
    }
    // #2919 the summon names itself at the score field, ember-style (#2906)
    if (gs.optAnn > 0) drawText(ctx, 'OPTIONS', 108, 8, ((gs.tick >> 2) % 2) ? '#ffd870' : '#7c5a10')
    // #2952 the dodge pays: the near-miss bonus floats over the hull that
    // wasn't there — defender-era bonus text, brief and where the eyes already are
    if (gs.grazeAnn > 0) {
        const gx = Math.max(4, Math.min(W - 32, Math.round(gs.ship.x - gs.camX - 14)))
        drawText(ctx, `+${DUEL.grazeScore}`, gx, Math.max(FIELD_TOP, Math.round(gs.ship.y) - 16), ((gs.tick >> 2) % 2) ? '#7ad64a' : '#2c5018')
    }
    if (gs.pod) {
        // #9855: the HUD shell wears the attached crystal's color too, and the
        // ladder's rungs ride under it — one pip per level, in the crystal's
        // hue. A crystal-less pod (a hand-built fixture) keeps the original
        // face and no pips — the ladder's paint only rides a real capture.
        const cr = gs.pod.crystal
        const pdSet = cr === 'b' ? SPR.seed : cr === 'y' ? SPR.seedY : cr === 'r' ? SPR.seedR : SPR.seed
        ctx.drawImage(pdSet[Math.floor(Date.now() / 90) % 4], 302, 8) // #4060 the shell rides top-right, clear of the hairline
        if (cr) {
            ctx.fillStyle = cr === 'b' ? '#8ae0ff' : cr === 'y' ? '#ffd23c' : '#ff5a3c'
            for (let i = 0; i < (gs.pod.level ?? 1); i++) ctx.fillRect(302 + i * 5, 21, 3, 2)
        }
    }
    // bit pips (S3): one diamond per chained drone; the full chain spells SHIELD
    for (let i = 0; i < gear.bitX.length; i++) {
        const bx = gear.bitX[i], by = H - 6
        ctx.fillStyle = gs.bits.length === 4 ? '#7ad64a' : '#46a02a'
        ctx.fillRect(bx + 2, by, 4, 4); ctx.fillRect(bx + 1, by + 1, 6, 2); ctx.fillRect(bx + 3, by - 1, 2, 6)
    }
    if (gear.shieldX >= 0) drawText(ctx, 'SHIELD', gear.shieldX, H - 7, (gs.tick % 40) < 28 ? '#7ad64a' : '#2c5018')
    // #8854 the bomb purse: one gold spark per bomb in the bank, riding the
    // gear row's right end — spent bombs stay as dark sockets, so the purse
    // is never a mystery (the second button the cabinet always carried)
    drawText(ctx, 'B', 284, H - 7, gs.bombs > 0 ? '#ffd23c' : '#4a4434')
    for (let i = 0; i < CFG.bombs; i++) {
        const bx = 292 + i * 7
        ctx.fillStyle = i < gs.bombs ? ((gs.tick >> 3) % 4 === 0 ? '#fff2c0' : '#ffd23c') : '#3a3f4a'
        ctx.fillRect(bx + 1, H - 6, 2, 4); ctx.fillRect(bx, H - 5, 4, 2) // a small spark cross
    }
    if (gs.ship.weapon === 'wave' || gs.ship.weapon === 'laser' || gs.ship.weapon === 'vulcan') {
        // charge gauge: three tier boxes (gold-green for the charging vulcan
        // #7372, cyan for the crescent, hot for the lance) — #4060 shifted
        // right off the option pips onto clear ground; the first box lights
        // at the release minimum, so the gauge never promises a round the
        // trigger cannot loose
        const hot = gs.ship.weapon === 'laser'
        const warm = gs.ship.weapon === 'vulcan'
        for (let i = 0; i < gear.gaugeX.length; i++) {
            const lit = gs.ship.charge >= [10, 25, 50][i]
            ctx.fillStyle = lit ? (i === 2 ? (hot ? '#ffe8ee' : warm ? '#ffd23c' : '#eaffff') : hot ? '#ff8aa0' : warm ? '#9ac93c' : '#8ae8ff') : hot ? '#40121e' : warm ? '#243410' : '#1c2c44'
            ctx.fillRect(gear.gaugeX[i], H - 7, 8, 7)
        }
    }
    // dual pools (S4): seat two keeps its tickets in a blue row under 1UP
    if (gs.wing) {
        drawText(ctx, '2P', 8, 16, gs.wing.out ? '#4a5568' : '#2e8ad8')
        if (gs.seatAnn > 0 && gs.seatIn === 2) {
            // #2980: the seat that came back reclaims its dark-seat row — the
            // blue blinks warm, the darkness is over for another stage
            drawText(ctx, 'SEAT IN', 30, 16, ((gs.tick >> 2) % 2) ? '#37d0ff' : '#1a5a70')
        } else if (gs.wing.out) drawText(ctx, 'SEAT DARK', 30, 16, '#5a6478')
        else if (gs.wing.dead) drawText(ctx, 'DOWN', 30, 16, (gs.tick % 30) < 20 ? '#e03030' : '#701818')
        else for (let i = 0; i < Math.min(gs.wing.lives - 1, 5); i++) ctx.drawImage(SPR.shipIconP2, 30 + i * 15, 15)
        // #2841: the drop-in keys sit by the dual pools all flight — attract
        // says them once, but seat two is found mid-run, not from memory.
        // #7730: on a thumb-only screen the invitation names verbs that do
        // not exist — the pools stay, the hint does not.
        if (!TOUCH && !gs.wing.human && !gs.wing.out) drawText(ctx, 'SEAT 2 : WASD+F', 112, 16, '#3c5c80')
    }
}

// #12329 scout round 42: the main banner's lines, decided once. The under-pass
// (drawBanner) and the over-pass (bannerGroundOver) must never disagree about
// which voice is up, where it sits, or which colour it wears this tick — one
// decision, two passes over the same frame.
export function mainBannerCenter(gs) {
    if (gs.mode === 'clear') {
        return [
            { s: 'STAGE CLEAR', y: 96, col: '#37d0ff', sc: 2 },
            { s: String(gs.score).padStart(7, '0'), y: 124, col: '#f0f0f0', sc: 1 },
        ]
    }
    if (gs.loop > 0 && gs.tick - gs.loopAt < 130) {
        // #7360 the loop's voice: the fleet closes ranks — announced like every
        // other stage beat, one message at a time.
        return [{ s: `LOOP ${gs.loop} : THE FLEET CLOSES RANKS`, y: 100, col: '#ff9a3c', sc: 1 }]
    }
    if (gs.dobk && gs.dobk.beyond && gs.tick - gs.dobk.at < 170) {
        // #9199 the mass beyond the gate announces itself in its own colour —
        // the road's gate was violet; what grows behind it burns hotter.
        // #10652 the blink's dim phase used to sit on the mass's own flesh
        // (#701850 over the #2a0c24 hide bands — the mass is sealed sky to
        // floor, so the banner's ground IS the dark it blinked to): at phone
        // scale eight dim ticks of an eight-tick window read as the message
        // vanishing. The dim phase rides the mass's rivet grammar instead —
        // magenta clear of the hide bands — so the blink pulses without ever
        // dropping the line.
        return [{ s: 'BEYOND THE GATE : THE WOUND', y: 100, col: gs.tick % 20 < 12 ? '#ff30a0' : '#a82878', sc: 1 }]
    }
    if (gs.dobk && gs.tick - gs.dobk.at < 170) {
        // #8508: on the taken road the warning names the road's own gate —
        // violet, not ember; the walker is the same grammar, the road is not
        return [{
            s: gs.route === 1 ? "WARNING : THE ROAD'S GATE" : 'WARNING : DOBKERATOPS', y: 100,
            col: gs.route === 1 ? (gs.tick % 20 < 12 ? '#c07aff' : '#5c3080') : (gs.tick % 20 < 12 ? '#ff9a3c' : '#7c4010'),
            sc: 1,
        }]
    }
    if (gs.leg === 3 && gs.routeSky === 1 && gs.tick - gs.legAt < 130) {
        // #8508 the road's own bridgehead voice: the taken road announces
        // itself, in the road's own colour
        return [{ s: "THE ROAD'S BRIDGEHEAD", y: 100, col: '#c07aff', sc: 1 }]
    }
    if (gs.leg === 3 && gs.tick - gs.legAt < 130) {
        return [{ s: 'STAGE 2 : THE BRIDGEHEAD', y: 100, col: '#9ac93c', sc: 1 }]
    }
    if (gs.p2 && gs.tick - gs.p2.at < 150) {
        return [{ s: 'PHASE 2 : TWIN CORES', y: 100, col: gs.tick % 20 < 12 ? '#ff5a6a' : '#802030', sc: 1 }]
    }
    if (gs.leg === 2 && gs.routeSky === 1 && gs.tick - gs.legAt < 130) {
        // #8493 the road's own voice: once the disc is taken the leg opens on
        // the hidden road's name, not the straight road's
        return [{ s: 'THE ROAD BENDS : HIDDEN ROAD', y: 100, col: '#c07aff', sc: 1 }]
    }
    if (gs.leg === 2 && gs.tick - gs.legAt < 130) {
        return [{ s: 'THE CONVOY RESUMES', y: 100, col: '#9ac93c', sc: 1 }]
    }
    if (gs.tick < 140 && gs.mode === 'play') {
        return [{ s: 'STAGE 1  OUTER SPACE', y: 100, col: '#9ac93c', sc: 1 }]
    }
    return []
}

// The banner's own chip + glyphs, one line — the under-pass and the over-pass
// both speak through here, so a redraw can never drift from the original.
function bannerLine(ctx, s, y, col, sc = 1, back = true) {
    const w = textWidth(s, sc)
    const x = Math.round((W - w) / 2)
    if (back) {
        ctx.fillStyle = 'rgba(4,4,15,0.72)'
        ctx.fillRect(x - 3, y - 3, w + 6, 7 * sc + 6)
    }
    drawText(ctx, s, x, y, col, sc)
}

export function drawBanner(ctx, gs) {
    // #12073 rung-7 pass: the main banner's glyphs get their own ground — a
    // TEXT-WIDTH chip of the GAME OVER card's own slab (#12073 verified the
    // bright-pass sin: over a flash, a colony glow or a hull crossing the band
    // the 1 px-stroke letters had nothing under them). Text-width, not a
    // full-width band: the message reads as a deliberate chip and the field
    // stays legible outside it; the layer order is untouched (the banner still
    // rides UNDER the field, loot never eaten). The seat-two band below already
    // wears the full-width slab and opts out — no slab inside a slab.
    const center = (s, y, col, sc = 1, back = true) => bannerLine(ctx, s, y, col, sc, back)
    for (const l of mainBannerCenter(gs)) center(l.s, l.y, l.col, l.sc)
    // seat two banners (S4) take one message at a time, the cadence the attract
    // card already holds (docs/ART.md): they yield to whichever main banner owns
    // the screen and take the slot after it, never stacked over it (y=118 keeps
    // them off the main line when they do share the screen with hulls).
    if (gs.wing && gs.mode !== 'clear') {
        // the slot opens once and stays open: the seat-two message is pushed past
        // the absolute window of any main banner it would collide with, so it
        // never stacks (the old overlap) and never vanishes when the main banner
        // ends (start must not fall back under the slot it already earned)
        const len = gs.wing.out ? 110 : 130
        let start = Math.max(gs.wing.out ? (gs.wingLostAt || 0) : gs.wingAt, 40)
        const push = (s, e) => { if (start < e && s < start + len) start = e }
        if (gs.loop > 0) push(gs.loopAt, gs.loopAt + 130)
        if (gs.dobk) push(gs.dobk.at, gs.dobk.at + 170)
        else if (gs.leg === 3) push(gs.legAt, gs.legAt + 130)
        else if (gs.p2) push(gs.p2.at, gs.p2.at + 150)
        else if (gs.leg === 2) push(gs.legAt, gs.legAt + 130)
        else push(0, 140)
        if (gs.tick >= start && gs.tick - start < len) {
            // #9116 scout round 4: the line speaks from a dark card band, the
            // slab vocabulary the attract card and the GAME OVER card already
            // hold. The joining hull crosses y=118 on its entry path and ate
            // the headline's first glyphs — blue-on-hull-cyan reads as nothing
            // — so the band goes down before the text, never stacked over the
            // main line (the slot logic above still yields to it in time).
            ctx.fillStyle = 'rgba(4,4,15,0.72)' // the GAME OVER card's own slab
            ctx.fillRect(0, 112, W, 19)
            center(gs.wing.out ? 'PILOT TWO DOWN' : 'PILOT TWO JOINS THE FIGHT', 118,
                gs.wing.out ? '#8a98b8' : '#6fa8e8', 1, false) // the full-width slab above IS its backing
        }
    }
}

// #12329 scout round 42: the over-pass. A gate banner announces a mass that
// stands on the right of the screen — the WARNING's tail used to end one pixel
// before the hull face for the whole voice (measured on the unfixed build:
// glyph columns stopped at x=187, the planted face held x=188, and the chip
// ran to x=240). Round 40's law (#11993 — the banner rides UNDER the field, so
// loot and crossing hulls are never eaten) survives everywhere else: this
// redraw is clipped to the announcing mass's own rect, so the message reads
// over its subject, and nowhere near that rect does a sprite stop painting
// over the glyphs. Called inside the field's shake translate, after the last
// sprite, so the redraw rides the same frame as the mass it names.
export function bannerGroundOver(ctx, gs) {
    if (gs.mode === 'clear') return // STAGE CLEAR owns its own ceremony frame
    const lines = mainBannerCenter(gs)
    if (!lines.length) return
    const faces = []
    if (gs.dobk) faces.push(Math.round(gs.dobk.x - gs.camX) - 2) // the gate's own hull — walker, gate or wound
    if (gs.p2 && gs.tick - gs.p2.at < 150) faces.push(Math.round(gs.p2.x - gs.camX) - 6) // the fortress wall
    for (const fx of faces) {
        if (fx >= W) continue
        ctx.save()
        ctx.beginPath()
        ctx.rect(Math.max(fx, 0), 94, W, 19) // the main line's chip band (y 97..110) with margin
        ctx.clip()
        for (const l of lines) bannerLine(ctx, l.s, l.y, l.col, l.sc)
        ctx.restore()
    }
}

// #4060 the attract card: the demo flies above and below a dark message band,
// so no hull, larva or round ever shares a row with the attract text. Same
// slab vocabulary as the GAME OVER card — one message at a time (docs/ART.md).
const BAND = { top: 112, bot: 188 }
export function drawAttractPanel(ctx) {
    ctx.fillStyle = 'rgba(4,6,14,0.92)'
    ctx.fillRect(0, BAND.top, W, BAND.bot - BAND.top + 1)
    ctx.fillStyle = '#1c2440' // cabinet-hairline edges, same 1 px as the field
    ctx.fillRect(0, BAND.top, W, 1)
    ctx.fillRect(0, BAND.bot, W, 1)
    ctx.fillStyle = '#2c3c5e' // corner ticks frame the card
    ctx.fillRect(4, BAND.top + 3, 1, 3); ctx.fillRect(4, BAND.top + 3, 3, 1)
    ctx.fillRect(W - 5, BAND.top + 3, 1, 3); ctx.fillRect(W - 7, BAND.top + 3, 3, 1)
    ctx.fillRect(4, BAND.bot - 5, 1, 3); ctx.fillRect(4, BAND.bot - 3, 3, 1)
    ctx.fillRect(W - 5, BAND.bot - 5, 1, 3); ctx.fillRect(W - 7, BAND.bot - 3, 3, 1)
}

export function drawAttract(ctx, phase, tick) {
    // the logo: blocky cyan-blue with a white top edge
    const lx = Math.round((W - textWidth('R-TYPE', 5)) / 2)
    drawText(ctx, 'R-TYPE', lx + 3, 53, '#101830', 5)
    drawText(ctx, 'R-TYPE', lx, 50, '#37d0ff', 5)
    for (let i = 0; i < 'R-TYPE'.length; i++) {
        const g = G['R-TYPE'[i]].split('|')
        ctx.fillStyle = '#eaffff'
        for (let c = 0; c < 5; c++) if (g[0][c] === '#') ctx.fillRect(lx + i * 35 + c * 5, 50, 5, 5)
    }
    const center = (s, y, col, sc = 1) => drawText(ctx, s, Math.round((W - textWidth(s, sc)) / 2), y, col, sc)
    center('THE FIGHTING FANTASY', 92, '#8ae8ff')
    const msgs = [
        'ENEMY BIOMECHANICAL FLEET : BYDO',
        'WAVE CANNON : HOLD FIRE, RELEASE',
        'LASER : CHARGE THE LANCE, PIERCE THE LINE',
        'GREEN BIT CAPSULES : CHAIN FOUR FOR THE SHIELD',
        'PHASE 2 HAS TWO HEARTS : HUNT THE VENTS',
        'DOBKERATOPS WALKS THE BRIDGEHEAD : HIS FIRE BOUNCES',
        'SHOOT THE MAW WHEN IT GAPES',
        'THE FORCE POD : B DEPLOYS, B RETRIEVES',
        // #7730: the seat-two lines go touch-aware — a phone flies the wingman
        // with the CPU; it is not taught keys it cannot press.
        TOUCH ? 'PILOT TWO FLIES THE WING : THE CPU HOLDS SEAT TWO' : 'PILOT TWO FLIES FREE : WASD + F + G',
        TOUCH ? 'THE WINGMAN FLOWS WITH YOU : SEAT TWO AWAITS KEYS' : 'V RELIEVES SEAT TWO : WINGMAN BACK ON DUTY',
        'THE LEFT EDGE DOES NOT FORGIVE',
    ]
    center(msgs[phase % msgs.length], 124, '#f0f0f0')
    if ((tick >> 4) % 2 === 0) center('PUSH ANY KEY', 152, '#ffd23c')
    center('IREM-ERA CABINET, REBUILT IN CODE', 176, '#8a9ab8')
}

// #7717 the cabinet asks before it ends: a scrim over the frozen field, the
// countdown in the cabinet's own red over the take verb, one message stack in
// the ending card's language (docs/ART.md). The clock is the shell's (juice);
// the card reads the seconds and the sim's tick for the blink.
export function drawContinue(ctx, secs, tick) {
    ctx.fillStyle = 'rgba(4, 6, 14, 0.78)'
    ctx.fillRect(0, 0, W, H)
    const title = 'CONTINUE'
    drawText(ctx, title, Math.round((W - textWidth(title, 2)) / 2), 58, '#ffd98a', 2)
    const n = String(Math.max(0, Math.min(9, secs)))
    drawText(ctx, n, Math.round((W - textWidth(n, 4)) / 2), 88, ((tick >> 3) % 2) ? '#ff5a52' : '#a02824', 4)
    const hint = 'PUSH FIRE'
    drawText(ctx, hint, Math.round((W - textWidth(hint)) / 2), 154, (tick >> 4) % 2 ? '#f0f0f0' : '#7a86a8')
}

// #7372 item 4 — the curtain: the campaign's ending in the attract panel's
// own language (dark wash, hairline edges, corner ticks — one message stack,
// docs/ART.md). Three beats on the sim's clock (gs.finale.t, zero rng):
// the sky clears over the frozen field, the convoy rides home into the dawn,
// and the card takes the frame. All original, all in code, era palette —
// nothing borrowed.
export function drawEnding(ctx, gs) {
    const f = gs.finale
    if (!f) return
    const t = f.t
    const homeEnd = FINALE.clear + FINALE.home
    // beats 1-2 — a warm dawn wash lifts the bridgehead's ember dusk; the sky
    // is never a flat fill (ART.md): the gradient breathes with the clock.
    const warm = Math.min(1, t / FINALE.clear) * 0.16
    ctx.fillStyle = `rgba(255,170,80,${warm.toFixed(3)})`
    ctx.fillRect(0, 0, W, H)
    if (t > FINALE.clear && t <= homeEnd) {
        // riding home: ember motes stream past the hull — the world moves.
        // Deterministic positions (tick arithmetic), the same law as the gate.
        for (let i = 0; i < 14; i++) {
            const ex = W - ((t * 3 + i * 53) % (W + 40))
            const ey = 30 + ((i * 71 + ((t * 2 + i * 29) % 40)) % 160)
            ctx.fillStyle = i % 3 ? '#ff9a4a' : '#ffd23c'
            ctx.fillRect(ex, ey, 2, 2)
        }
    }
    // beat 3 — the card owns the frame: it fades up over a second, then the
    // message stack lands (one voice at a time — the attract's own discipline)
    if (t > homeEnd) {
        const a = Math.min(1, (t - homeEnd) / 60)
        ctx.fillStyle = `rgba(4,6,14,${(0.92 * a).toFixed(3)})`
        ctx.fillRect(0, 0, W, H)
        if (a >= 1) {
            const center = (s, y, col, sc = 1) => drawText(ctx, s, Math.round((W - textWidth(s, sc)) / 2), y, col, sc)
            center('THE BYDO HEART IS SILENT', 78, '#8ae8ff')
            center('THE CONVOY RIDES HOME', 96, '#f0f0f0')
            center(`SCORE ${gs.score}   HI ${gs.hi}`, 120, '#37d0ff')
            if ((gs.tick % 50) < 36) center('THE END', 142, '#ffd23c', 2)
            // hairline frame + corner ticks — the attract panel's own edges
            ctx.fillStyle = '#1c2440'
            ctx.fillRect(0, 0, W, 1); ctx.fillRect(0, H - 1, W, 1)
            ctx.fillStyle = '#2c3c5e'
            ctx.fillRect(4, 3, 1, 3); ctx.fillRect(4, 3, 3, 1)
            ctx.fillRect(W - 5, 3, 1, 3); ctx.fillRect(W - 7, 3, 3, 1)
            ctx.fillRect(4, H - 5, 1, 3); ctx.fillRect(4, H - 3, 3, 1)
            ctx.fillRect(W - 5, H - 5, 1, 3); ctx.fillRect(W - 7, H - 3, 3, 1)
        }
    }
}
