// LODE RUNNER-LITE — runtime pixel art. No image assets, no Math.random:
// every sprite and tile is a fixed pixel map (or a few rects) painted into
// an offscreen 20x22 canvas at load, exactly the way the original shipped —
// low internal resolution, scaled crisply. sim.js and levels.js stay pure
// Node; this file is paint-only and the browser alone ever imports it.
//
//   CW x CH cell            runner frames     guard frames   ghost (dim copy)
//   brick / solid / rope /  stand runA runB   same set,      all runner frames
//   ladder / hole / crumble / climbA climbB   other palette  in spectral blue
//                 3 stages   hang  fall

export const CW = 20
export const CH = 22

// ------------------------------------------------------------- pixel maps ----
// '.' is transparent. Maps are bottom-anchored in the cell (feet on the floor
// line) and centered horizontally, so a shorter run frame bobs up and down
// against the taller stand frame — that is the run, not a bug.

// runner, facing right. w=cap/shirt, s=skin, b=overalls, k=dark (eyes, boots).
// #5209 shading language — one tone per volume edge, same in every frame:
// W=cap highlight (the light catches the crown), S=brim shadow on the face
// row (the cap's brim shades the eyes), X=shirt shadow flanking the arms
// (arm separates from torso), Y=overalls shadow (waist under the hem, and
// the lower leg). Shape is untouched: every '.' and every silhouette pixel
// stays exactly where the flat map had it — only the tone per pixel changes.
// #8197 motion depth: the headband scarf (`f`) is the Rule 2 trailing element —
// it streams level on runA, droops on runB, lifts on hang/fall, sways between
// the climb frames and settles to rest on stand, so the hero settles after the
// motion ends instead of snapping still. The scarf stays inside the runner's own
// hue family (a deeper teal in PALETTES.runner), so lodeplay's pinned window
// law (g >= b, no strong-blue) still reads the sprite as aqua. dieA/dieB are
// bar 2's die frames: a crumple to the knees, then flat — painted under the
// death card instead of a frozen body.
const RUNNER = {
    stand: [
        '...WWWW.....',
        '..WWWWWW....',
        '..fwwwwwww..',
        'ff.SSSSSS...',
        'f..ssskss...',
        '...wwwwww...',
        '..sXwwwwXs..',
        '..sXwwwwXs..',
        '...bbbbbb...',
        '...YYYYYY...',
        '...bb..bb...',
        '...YY..YY...',
        '..kk...kk...',
        '.kkk...kkk..',
    ],
    runA: [
        '...WWWW.....',
        '..WWWWWW....',
        'fffwwwwwww..',
        '.ffSSSkSS...',
        '...wwwwss...',
        '..sXwwwwXs..',
        '..sXwwwwXs..',
        '...bbbbbb...',
        '...YYYYYY...',
        '...bb..bb...',
        '..YY....YY..',
        '.kk......kk.',
    ],
    runB: [
        '...WWWW.....',
        '..WWWWWW....',
        '..fwwwwwww..',
        '.ffSSSkSS...',
        'f...wwwwww..',
        '..sXwwwwXs..',
        '..sXwwwwXs..',
        '...bbbbbb...',
        '...YYYYYY...',
        '....bbbb....',
        '....YYYY....',
        '...kk..kk...',
    ],
    climbA: [
        '.s........s.',
        '.s........s.',
        'f.s......s..',
        '.fWWWWWWWW..',
        '...SSSkSS...',
        '...wwwwww...',
        '...bbbbbb...',
        '...YYYYYY...',
        '..bb..bb....',
        '.kk...kk....',
    ],
    climbB: [
        '.s........s.',
        '..s......s..',
        '..s......s..',
        '.fWWWWWWWW..',
        'f..SSSkSS...',
        '...wwwwww...',
        '...bbbbbb...',
        '...YYYYYY...',
        '..bb..bb....',
        '..kk....kk..',
    ],
    hang: [
        '....s..s....',
        'ff..s..s....',
        '.f..s..s....',
        '..f.s..s....',
        '..fWWWWW....',
        '...SSSkSS...',
        '...wwwwww...',
        '..sXwwwwXs..',
        '...bbbbbb...',
        '...YYYYYY...',
        '...bb..bb...',
        '...YY..YY...',
    ],
    fall: [
        's.ff..ww....',
        's..fWWWWWW..',
        's...wwwwww..',
        's..SSSkSSS..',
        '....ssssss..',
        '....wwwwww..',
        '....bbbbbb..',
        '....YYYYYY..',
        '....bb..bb..',
        '....YY..YY..',
        '...kk...kk..',
    ],
    // bar 2 die frames (#8197): crumple to the knees, then flat on the back.
    dieA: [
        '............',
        '...WWWW.....',
        '..WWWWWW....',
        '.fwwwwwww...',
        '...ssskss...',
        '..sbbbbbs...',
        '...bb..bb...',
        '..kkk..kkk..',
    ],
    dieB: [
        '............',
        '.ffssskss...',
        '..bbbbbbbb..',
        '..YY....YY..',
        '.kkk....kkk.',
    ],
}

// the guard is the same body, olive kit — a silhouette you cannot mistake for
// the runner at the far end of a vault. o=cap/shirt, p=pants. Same #5209
// shading language as the runner, one kit over: W crown, S brim shadow,
// X arm separation, Y waist + lower leg. Shapes byte-identical to before.
const GUARD = {
    stand: [
        '...WWWW.....',
        '..WWWWWW....',
        '..oooooooo..',
        '...SSSSSS...',
        '...ssskss...',
        '...oooooo...',
        '..oXooooXo..',
        '..oXooooXo..',
        '...pppppp...',
        '...YYYYYY...',
        '...pp..pp...',
        '...YY..YY...',
        '..kk...kk...',
        '.kkk...kkk..',
    ],
    runA: [
        '...WWWW.....',
        '..WWWWWW....',
        '..oooooooo..',
        '...SSSkSS...',
        '...oooooo...',
        '..oXooooXo..',
        '..oXooooXo..',
        '...pppppp...',
        '...YYYYYY...',
        '...pp..pp...',
        '..YY....YY..',
        '.kk......kk.',
    ],
    runB: [
        '...WWWW.....',
        '..WWWWWW....',
        '..oooooooo..',
        '...SSSkSS...',
        '...oooooo...',
        '..oXooooXo..',
        '..oXooooXo..',
        '...pppppp...',
        '...YYYYYY...',
        '....pppp....',
        '....YYYY....',
        '...kk..kk...',
    ],
    climbA: [
        '.s........s.',
        '.s........s.',
        '..s......s..',
        '..WWWWWWWW..',
        '...SSSkSS...',
        '...oooooo...',
        '...pppppp...',
        '...YYYYYY...',
        '..pp..pp....',
        '.kk...kk....',
    ],
    climbB: [
        '.s........s.',
        '..s......s..',
        '..s......s..',
        '..WWWWWWWW..',
        '...SSSkSS...',
        '...oooooo...',
        '...pppppp...',
        '...YYYYYY...',
        '..pp..pp....',
        '..kk....kk..',
    ],
    hang: [
        '....s..s....',
        '....s..s....',
        '....s..s....',
        '....s..s....',
        '...WWWWWW...',
        '...SSSkSS...',
        '...oooooo...',
        '..oXooooXo..',
        '...pppppp...',
        '...YYYYYY...',
        '...pp..pp...',
        '...YY..YY...',
    ],
    fall: [
        's.....oo....',
        's...WWWWWW..',
        's...oooooo..',
        's..SSSkSSS..',
        '....ssssss..',
        '....oooooo..',
        '....pppppp..',
        '....YYYYYY..',
        '....pp..pp..',
        '....YY..YY..',
        '...kk...kk..',
    ],
}

// the Apple II original's palette: an aqua runner, orange guards, grey
// rope and ladder on a dark navy vault. lodeplay pins each of these in
// pixels (a revert to the old white/olive/green/yellow read fails).
// #5209 adds the shading tones per kit — W crown highlight, S brim shadow,
// X arm separation, Y waist/leg shadow — each a step LIGHTER or DARKER
// inside the same hue family, so every pixel law still reads: the runner's
// window stays aqua (g >= b everywhere, no strong-blue), the guards' windows
// stay warm (r > g + 10), and the four kits stay distinct from each other.
const PALETTES = {
    // #8197: `f` is the headband scarf — one shade DEEPER in the same teal,
    // so the trailing element reads without leaving the pinned aqua window.
    runner: { w: '#98e8c8', s: '#84dcc0', b: '#3ec8b4', k: '#0e2a33',
        W: '#c8f6e4', S: '#63c4ae', X: '#6cc4ac', Y: '#2aa896', f: '#177f70' },
    // #8911: the warm window is pinned (r > g + 10, never olive), but the old
    // steps were ~15 luma apart — at 1x the hunter read as one orange column.
    // Widen the value spread INSIDE the family: brighter crown, deeper brim
    // shadow and pants/waist shadow, so cap / face / torso / legs read the way
    // the runner's kit does. Hue law untouched on every tone.
    guard: { o: '#f08434', s: '#f2b078', p: '#9c4e12', k: '#2a1808',
        W: '#ffd9a8', S: '#b06a34', X: '#c76a24', Y: '#7c3c0e' },
    // #1949: THE ROPE hunts with a pair (#1991), and two identical orange kits
    // side by side blur at phone scale. The original told its guards apart by
    // kit colour, so the second hunter wears a deeper red-orange: still warm,
    // still the original's family, but a one-glance read of "two guards".
    guard2: { o: '#e05030', s: '#eca470', p: '#8a2c10', k: '#2a1008',
        W: '#ffb894', S: '#a85028', X: '#b84020', Y: '#6c2008' },
    ghost: { w: '#b8c8dc', s: '#ccd8e8', b: '#5e7a9e', k: '#16202e',
        W: '#e4eef8', S: '#98aec8', X: '#8ea4c0', Y: '#4c688c', f: '#5e9e8e' },
}

function fromMap(map, pal) {
    const c = document.createElement('canvas')
    c.width = CW; c.height = CH
    const x = c.getContext('2d')
    const w = map[0].length
    const offX = (CW - w) >> 1
    const offY = CH - map.length - 1               // bottom-anchored
    x.fillStyle = 'transparent'
    for (let r = 0; r < map.length; r++) {
        for (let col = 0; col < w; col++) {
            const ch = map[r][col]
            if (ch === '.') continue
            x.fillStyle = pal[ch]
            x.fillRect(offX + col, offY + r, 1, 1)
        }
    }
    // a 1px dark rim around the silhouette: the maps have no outline of
    // their own, and a runner standing on a same-hued brick needs it
    const src = x.getImageData(0, 0, CW, CH)
    const dark = pal.k
    const put = (px, py) => {
        const i = (py * CW + px) * 4
        if (src.data[i + 3] === 0) {
            x.fillStyle = dark
            x.fillRect(px, py, 1, 1)
        }
    }
    for (let py = 0; py < CH; py++) {
        for (let px = 0; px < CW; px++) {
            const i = (py * CW + px) * 4
            if (src.data[i + 3] !== 0) continue
            const nb = (ox, oy) => {
                if (px + ox < 0 || py + oy < 0 || px + ox >= CW || py + oy >= CH) return false
                return src.data[((py + oy) * CW + px + ox) * 4 + 3] !== 0
            }
            if (nb(1, 0) || nb(-1, 0) || nb(0, 1) || nb(0, -1)) put(px, py)
        }
    }
    return c
}

// the gold: the original's nugget — a bright lump that blinks, not a chest.
// g=body, H=highlight crown (light from the top-left), D=shadowed lower-right
// facet, G=sparkle, f=base. Same #5209 doctrine as the kits: the silhouette
// is untouched — every '.' and every body pixel stays exactly where the flat
// map had it, only the tone per pixel changes. Two blink shades; every body
// and shadow tone stays inside lodeplay's warm-yellow window (r>150,
// g>110, b<140) so the pixel grader reads gold in EITHER phase — the bright
// frame's H/G are the white-hot exception, as the old sparkles always were.
const NUGGET = [
    '.....gggggg.....',
    '...HHHggggggg...',
    '..HHHggggggggg..',
    '.HHHggggggggDDD.',
    '.ggGgggggggggGD.',
    '.gggggggggggDDD.',
    '.gggggggggggDDD.',
    '.gggggggggDDDDD.',
    '..ffffffffffff..',
]

function nugget(pal) {
    const c = document.createElement('canvas')
    c.width = CW; c.height = CH
    const x = c.getContext('2d')
    const w = NUGGET[0].length
    const offX = (CW - w) >> 1
    const offY = CH - NUGGET.length - 1
    for (let r = 0; r < NUGGET.length; r++) {
        for (let col = 0; col < w; col++) {
            const ch = NUGGET[r][col]
            if (ch === '.') continue
            x.fillStyle = pal[ch]
            x.fillRect(offX + col, offY + r, 1, 1)
        }
    }
    return c
}

// ----------------------------------------------------------------- tiles ----
function rect(x, px, py, w, h, color) {
    x.fillStyle = color
    x.fillRect(px, py, w, h)
}

// the three strata (#1959): the surface shelf is the sunlit warm mortar of
// the original; each layer down reads darker and coarser, so a player SEES
// there is more to dig. Hues stay warm (lodeplay's brick-vs-concrete grade
// samples row 17) — only value and grain change with depth. `speckle` is the
// count of extra grit flecks the tile carries.
const SHADES = [
    { base: '#b06a3f', mortar: '#714024', hi: '#c8845a', speckle: 0 },
    { base: '#9a5a34', mortar: '#5f3520', hi: '#b2714b', speckle: 5 },
    { base: '#84492b', mortar: '#4d2b1a', hi: '#9a5f3f', speckle: 9 },
]
// fixed grit positions — deterministic, no Math.random (the art contract)
const GRIT = [[2, 4], [8, 2], [15, 5], [18, 12], [5, 12], [12, 9], [17, 3], [1, 9], [9, 16], [14, 15], [6, 6], [16, 18]]

function brickTile(shade) {
    const c = document.createElement('canvas')
    c.width = CW; c.height = CH
    const x = c.getContext('2d')
    rect(x, 0, 0, CW, CH, shade.base)
    const mortar = shade.mortar
    const hi = shade.hi
    // three courses of brick, offset like masonry; 1px mortar between
    const courses = [[0, [9]], [7, [4, 15]], [14, [9]]]
    for (const [y, joints] of courses) {
        rect(x, 0, y, CW, 1, mortar)
        rect(x, 0, y + 1, CW, 1, hi)
        for (const jx of joints) rect(x, jx, y + 1, 2, 6, mortar)
    }
    rect(x, 0, 21, CW, 1, mortar)
    for (let s = 0; s < shade.speckle; s++) {
        const [gx, gy] = GRIT[s % GRIT.length]
        rect(x, gx, gy, 1, 1, s % 2 ? mortar : hi)
    }
    return c
}

// #7771: the side columns and head wall were a flat cool panel with a cross
// seam — a second material in a room whose back wall is dressed masonry
// (#4022/#7762). One room, one material language: the columns carry the SAME
// laid-course grammar as the hall wall — staggered courses, bed and head
// joints, catch-light top / shadowed bed and side per block, deterministic
// chisel pits — in the lit cool-stone family the graders pin (lodeplay 3b:
// blue-dominant, mean luminance sum > 150, brick stays warm). The hall then
// reads as one masonry at two depths: shadowed navy behind, lit dressed
// stone in front. Shade rides every channel equally, so b > r by ~20-40 at
// every step and the hue law never wobbles.
function solidTile() {
    const c = document.createElement('canvas')
    c.width = CW; c.height = CH
    const x = c.getContext('2d')
    const sh = (hex, d) => {
        const n = parseInt(hex.slice(1), 16)
        const cl = (v) => Math.max(0, Math.min(255, v + d))
        return '#' + ((cl((n >> 16) & 255) << 16) | (cl((n >> 8) & 255) << 8) | cl(n & 255)).toString(16).padStart(6, '0')
    }
    // face ladder per course — lighter reads closer, deeper reads further,
    // the same three-courses-down grammar as the hall wall
    const FACES = [
        ['#46516c', '#3f4a62', '#384258'],   // course A: 259 / 235 / 210
        ['#384258', '#323b50', '#2c3448'],   // course B: 210 / 189 / 168
        ['#2c3448', '#272e40', '#222838'],   // course C: 168 / 149 / 130
    ]
    const JOINT_H = '#1b2130'   // 105 — bed joints between courses
    const JOINT_V = '#171c29'   // 88 — head joints, the shadowed side seams
    const COURSES = [
        { y: 0,  h: 7, joints: [6, 13] },
        { y: 8,  h: 7, joints: [3, 10, 17] },
        { y: 16, h: 6, joints: [7, 14] },
    ]
    // block spans between a course's head joints, staggered course to course
    const spans = (joints) => {
        const out = []; let start = 0
        for (const j of joints) { out.push([start, j - 1]); start = j + 1 }
        out.push([start, CW - 1])
        return out
    }
    // deterministic pit selector: a chisel mark on some blocks, never random
    const pit = (px, py) => (px * 7 + py * 13 + px * py) % 5 < 2
    COURSES.forEach((course, ci) => {
        spans(course.joints).forEach(([x0, x1], bi) => {
            const face = FACES[ci][(bi + ci) % 3]
            rect(x, x0, course.y, x1 - x0 + 1, course.h, face)
            rect(x, x0, course.y, x1 - x0 + 1, 1, sh(face, 12))           // catch-light top
            rect(x, x0, course.y + course.h - 1, x1 - x0 + 1, 1, sh(face, -14))  // shadow bed
            rect(x, x1, course.y, 1, course.h, sh(face, -8))               // shadow side
            if (pit(x0, course.y)) rect(x, x0 + 2, course.y + 3, 1, 1, sh(face, -22))
            if (pit(x1 - 3, course.y + 2)) rect(x, x1 - 3, course.y + course.h - 3, 1, 1, sh(face, -18))
        })
        for (const j of course.joints) rect(x, j, course.y, 1, course.h, JOINT_V)
    })
    rect(x, 0, 7, CW, 1, JOINT_H)
    rect(x, 0, 15, CW, 1, JOINT_H)
    // grit on the bed joints — faint flecks, still below the face tone:
    // mid-course grit, never a bright spot the fixture reads could catch
    rect(x, 3, 7, 1, 1, '#242b3c')
    rect(x, 11, 15, 1, 1, '#242b3c')
    rect(x, 16, 7, 1, 1, '#262e40')
    return c
}

// #6746 — texture, not flat fills (ART.md bar 3): the rope is laid fibre and
// the ladder is wood, not wire. Both stay inside the ORIGINAL's one neutral
// light-grey family — lodeplay's bright-filtered window average pins r > 100
// with the channels within 30 of each other — so the twist/grain reads as
// shade, never as a new hue.
function ropeTile() {
    const c = document.createElement('canvas')
    c.width = CW; c.height = CH
    const x = c.getContext('2d')
    rect(x, 0, 8, CW, 1, '#e2e2ec')        // lit crown
    rect(x, 0, 9, CW, 1, '#c9c9d4')        // body
    rect(x, 0, 10, CW, 1, '#8f8fa6')       // belly shadow
    rect(x, 0, 11, CW, 1, '#66667c')       // under-shadow, the rope's own edge
    for (let px = 1; px < CW - 2; px += 3) {
        // twist chevrons: dark notch on the crown, light strand between, dark
        // valley on the belly — the laid-rope read at phone scale
        rect(x, px, 8, 1, 1, '#70708a')
        rect(x, px + 1, 9, 1, 1, '#a8a8be')
        rect(x, px + 2, 10, 1, 1, '#66667c')
    }
    return c
}

function ladderTile() {
    const c = document.createElement('canvas')
    c.width = CW; c.height = CH
    const x = c.getContext('2d')
    // rails: lit outer edge, mid inner edge — round wood, not flat stock
    rect(x, 5, 0, 1, CH, '#dfe3ee')
    rect(x, 6, 0, 1, CH, '#a8aec2')
    rect(x, 13, 0, 1, CH, '#a8aec2')
    rect(x, 14, 0, 1, CH, '#dfe3ee')
    for (const y of [4, 11, 18]) {
        rect(x, 5, y, 10, 1, '#dfe3ee')    // rung lit top
        rect(x, 5, y + 1, 10, 1, '#9aa2b8') // rung shadowed underside
        rect(x, 8, y + 1, 3, 1, '#7c849c')  // grain nick across the underside
    }
    rect(x, 5, 0, 10, 1, '#8890a4')
    return c
}

function holeTile() {
    const c = document.createElement('canvas')
    c.width = CW; c.height = CH
    const x = c.getContext('2d')
    rect(x, 0, 0, CW, CH, '#0d0805')
    rect(x, 0, 0, CW, 2, '#1f130c')
    rect(x, 0, CH - 1, CW, 1, '#241a10')
    return c
}

// digging: the brick breaks in three falling stages over the anim window
function crumbleTiles(shade) {
    const pit = holeTile()
    const out = []
    const shards = [
        [[3, 2, 5, 3], [11, 4, 5, 3], [6, 9, 4, 3]],
        [[5, 7, 5, 3], [12, 10, 4, 3]],
        [[7, 15, 4, 3]],
    ]
    for (const s of shards) {
        const c = document.createElement('canvas')
        c.width = CW; c.height = CH
        const x = c.getContext('2d')
        x.drawImage(pit, 0, 0)
        for (const [px, py, w, h] of s) {
            rect(x, px, py, w, h, shade.base)
            rect(x, px, py + h - 1, w, 1, shade.mortar)
        }
        out.push(c)
    }
    return out
}

// refilling: the brick grows back out of a dark gap, closing to whole
function rebuildTiles(shade, brick) {
    const out = []
    const gaps = [6, 2, 0]
    for (const gap of gaps) {
        const c = document.createElement('canvas')
        c.width = CW; c.height = CH
        const x = c.getContext('2d')
        x.drawImage(brick, 0, 0)
        if (gap > 0) {
            const gx = (CW - gap) >> 1
            rect(x, gx, 0, gap, CH, '#0d0805')
            rect(x, gx, 2, Math.max(1, gap - 2), 3, shade.base)     // a chunk
            rect(x, gx, CH - 6, Math.max(1, gap - 2), 3, shade.base) // half grown back
        }
        out.push(c)
    }
    return out
}

// the vault's back wall (#4022): the hall was a flat navy fill — ART.md says
// texture, not flat fills. Dressed as dark masonry: the shadowed stone behind
// the gilded fixtures. Deterministic course/joint math, no Math.random.
// #7762: the first dressing's faces were 60/58/50 — two points apart, so the
// hall still read as a void at play scale. The ladder now spans the whole ≤60
// window: course faces run 60→22 (lighter reads closer, deeper reads further),
// joints 12–16, and every block carries a catch-light top edge (+9, clamped at
// 60), a shadow bottom (−11) and right (−7) edge, so laid courses and block
// relief survive the upscale at a glance (#12597: the old Δ4 ramp read flat)
// the upscale. Two rules keep it honest with the pixel graders: EVERY pixel
// stays ≤ the navy's luminance sum (#0a0e24 = 60), so no bright-filtered read
// of a fixture (grey, aqua, warm) can ever pick the wall up; and the hue stays
// blue-dominant (shifts ride the blue channel only), so a cell of pure wall
// still reads the original navy.
function vaultWallTile() {
    const c = document.createElement('canvas')
    c.width = CW; c.height = CH
    const x = c.getContext('2d')
    // shade by d on the blue channel only: keeps the hue blue-dominant and
    // the sum law clamped at the navy's 60
    const sh = (hex, d) => {
        const n = parseInt(hex.slice(1), 16)
        const r = (n >> 16) & 255, g = (n >> 8) & 255, b = n & 255
        const nb = Math.max(0, Math.min(b + d, 60 - r - g))
        return '#' + ((r << 16) | (g << 8) | nb).toString(16).padStart(6, '0')
    }
    // face ladder per course — three tones each, seeded per block below.
    // The ramp is wide (Δ8-9 inside a course, Δ6 between): at sums this dark a
    // Δ4 step is invisible at 1x, and the laid courses must read at a glance
    // (the #12597 critique's top gap — the hall was one dead navy field).
    const FACES = [
        ['#0a0e24', '#090d1e', '#080c18'],   // course A: 60 / 52 / 44
        ['#080c1a', '#070b16', '#070a11'],   // course B: 46 / 40 / 34
        ['#060a10', '#06090c', '#050809'],   // course C: 32 / 27 / 22
    ]
    const JOINT_H = '#030508'   // 16 — bed joints between courses
    const JOINT_V = '#020406'   // 12 — head joints, the shadowed side seams
    const COURSES = [
        { y: 0,  h: 7, joints: [6, 13] },
        { y: 8,  h: 7, joints: [3, 10, 17] },
        { y: 16, h: 6, joints: [7, 14] },
    ]
    // block spans between a course's head joints, staggered course to course
    const spans = (joints) => {
        const out = []; let start = 0
        for (const j of joints) { out.push([start, j - 1]); start = j + 1 }
        out.push([start, CW - 1])
        return out
    }
    // deterministic pit selector: a chisel mark on some blocks, never random
    const pit = (px, py) => (px * 7 + py * 13 + px * py) % 5 < 2
    COURSES.forEach((course, ci) => {
        spans(course.joints).forEach(([x0, x1], bi) => {
            const face = FACES[ci][(bi + ci) % 3]
            rect(x, x0, course.y, x1 - x0 + 1, course.h, face)
            rect(x, x0, course.y, x1 - x0 + 1, 1, sh(face, 9))           // catch-light top
            rect(x, x0, course.y + course.h - 1, x1 - x0 + 1, 1, sh(face, -11)) // shadow bed
            rect(x, x1, course.y, 1, course.h, sh(face, -7))             // shadow side
            if (pit(x0, course.y)) rect(x, x0 + 2, course.y + 3, 1, 1, sh(face, -18))
            if (pit(x1 - 3, course.y + 2)) rect(x, x1 - 3, course.y + course.h - 3, 1, 1, sh(face, -15))
        })
        for (const j of course.joints) rect(x, j, course.y, 1, course.h, JOINT_V)
    })
    rect(x, 0, 7, CW, 1, JOINT_H)
    rect(x, 0, 15, CW, 1, JOINT_H)
    // grit on the bed joints — faint lighter-than-mortar pixels, still ≤ the
    // face and below the navy's sum: mid-course tone, never brighter than the face
    rect(x, 3, 7, 1, 1, '#070a14')
    rect(x, 11, 15, 1, 1, '#060910')
    rect(x, 16, 7, 1, 1, '#040609')
    return c
}

// ------------------------------------------------------------------ build ----
export function buildArt() {
    const frames = (maps, pal) => {
        const out = {}
        for (const name of Object.keys(maps)) out[name] = fromMap(maps[name], pal)
        return out
    }
    const runner = frames(RUNNER, PALETTES.runner)
    const guard = frames(GUARD, PALETTES.guard)
    const guard2 = frames(GUARD, PALETTES.guard2)   // #1949: the wing guard's kit
    const ghost = frames(RUNNER, PALETTES.ghost)
    const art = {
        runner, guard, guard2, ghost,
        // #5754: faceted nugget — H crown, D lower-right facet, per blink phase;
        // body + shadow stay in the warm-yellow window in both phases
        gold: [nugget({ g: '#ffd23e', H: '#ffec9e', D: '#e0a428', G: '#fff6c8', f: '#8a6a1c' }),
            nugget({ g: '#b8922e', H: '#c9a83e', D: '#9a7820', G: '#d8bc6e', f: '#6e5213' })],
        brick: brickTile(SHADES[0]),
        bricks: SHADES.map((s) => brickTile(s)),   // one tile per stratum: deeper reads darker/coarser
        solid: solidTile(),
        rope: ropeTile(),
        ladder: ladderTile(),
        hole: holeTile(),
        wall: vaultWallTile(),   // #4022: the hall's back wall, dark masonry
    }
    art.crumble = SHADES.map((s) => crumbleTiles(s))
    art.rebuild = SHADES.map((s, d) => rebuildTiles(s, art.bricks[d]))
    return art
}
