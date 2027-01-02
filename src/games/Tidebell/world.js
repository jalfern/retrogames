// TIDEBELL — the ground. Pure data and pure functions, no three.js, no DOM.
//
// Height is counted in steps (one step = STEP world units). The sea is a height too, and it
// moves. Whether you can stand somewhere is always answered by comparing the two, so every
// puzzle in the game is the same sentence: where is the water now?
//
//   ebb   sea at 1.5   ground 2+ is dry, 1 is a wade, 0 and below is deep
//   flood sea at 3.5   ground 4+ is dry, 3 is a wade, 2 and below is deep
//   hush  sea at -9    the Great Ebb: the whole sea floor is dry (only after the third tongue)

export const STEP = 0.5
export const EBB = 0, FLOOD = 1, GREAT = 2
export const SEA = [1.5, 3.5, -9]
export const WALL = 14

// materials
export const MAT = { SAND: 0, GRASS: 1, ROCK: 2, PATH: 3, FLOOR: 4, SILT: 5, PLANK: 6, MOSS: 7, SLATE: 8, WALLS: 9, HEATH: 10 }

export function rng(seed) {
    let s = seed >>> 0
    return () => {
        s = (s + 0x6D2B79F5) >>> 0
        let t = s
        t = Math.imul(t ^ (t >>> 15), t | 1)
        t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296
    }
}
const h2 = (x, y, s = 0) => {
    let n = (Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263) + Math.imul(s | 0, 974634777)) | 0
    n = Math.imul(n ^ (n >>> 13), 1274126177)
    return ((n ^ (n >>> 16)) >>> 0) / 4294967296
}
export function noise(x, y, s = 0) {
    const xi = Math.floor(x), yi = Math.floor(y), fx = x - xi, fy = y - yi
    const u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy)
    const a = h2(xi, yi, s), b = h2(xi + 1, yi, s), c = h2(xi, yi + 1, s), d = h2(xi + 1, yi + 1, s)
    return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v
}
const fbm = (x, y, s) => noise(x, y, s) * 0.55 + noise(x * 2.1, y * 2.1, s + 7) * 0.3 + noise(x * 4.3, y * 4.3, s + 13) * 0.15

export class Grid {
    constructor(id, w, h, fill = WALL) {
        this.id = id; this.w = w; this.h = h
        this.H = new Int8Array(w * h).fill(fill)
        this.M = new Uint8Array(w * h)
        this.solid = new Uint8Array(w * h)   // 1 = something stands here (tree, wall, house)
        this.raft = new Uint8Array(w * h)    // 1 = a moored pontoon: rides the sea
        this.ents = []
        this.props = []
        this.areas = []
        this.spawn = [2, 2]
    }
    i(x, y) { return y * this.w + x }
    in(x, y) { return x >= 0 && y >= 0 && x < this.w && y < this.h }
    at(x, y) { return this.in(x, y) ? this.H[y * this.w + x] : WALL }
    // the height you stand at, with the sea at `sea`
    top(x, y, sea) {
        if (!this.in(x, y)) return WALL
        const k = y * this.w + x
        return this.raft[k] ? Math.max(this.H[k], sea) : this.H[k]
    }
    // corner height of tile (x,y) towards (cx,cy) in {0,1}: neighbours one step away blend into
    // a slope, anything steeper stays a cliff. What looks like a slope is walkable, always.
    // The four tiles round a corner fall into groups you can walk between; each group shares one
    // height there, so smooth ground has no seams and only real cliffs have edges.
    corner(x, y, cx, cy) {
        const h0 = this.at(x, y)
        if (this.raftAt(x, y)) return h0
        const X = x + cx - 1, Y = y + cy - 1, me = cy ? (cx ? 0 : 1) : (cx ? 3 : 2)
        const Q = [[X, Y], [X + 1, Y], [X + 1, Y + 1], [X, Y + 1]], v = Q.map(([a, b]) => (this.raftAt(a, b) ? 999 : this.at(a, b)))
        const joined = (i) => Math.abs(v[i] - v[(i + 1) % 4]) <= 1
        let s = h0, n = 1, i = me
        const seen = [false, false, false, false]; seen[me] = true
        while (joined(i) && !seen[(i + 1) % 4]) { i = (i + 1) % 4; seen[i] = true; s += v[i]; n++ }
        i = me
        while (joined((i + 3) % 4) && !seen[(i + 3) % 4]) { i = (i + 3) % 4; seen[i] = true; s += v[i]; n++ }
        return s / n
    }
    raftAt(x, y) { return this.in(x, y) ? this.raft[y * this.w + x] : 0 }
    ground(px, py, sea) {
        const x = Math.floor(px), y = Math.floor(py)
        if (this.raftAt(x, y)) return this.top(x, y, sea)
        const u = px - x, v = py - y
        const a = this.corner(x, y, 0, 0), b = this.corner(x, y, 1, 0), c = this.corner(x, y, 0, 1), d = this.corner(x, y, 1, 1)
        return (a * (1 - u) + b * u) * (1 - v) + (c * (1 - u) + d * u) * v
    }
}

// ------------------------------------------------------------------ the overworld
export const OW = 112
function overworld() {
    const g = new Grid('sea', OW, OW, -6)
    const S = 41
    g.outdoor = true
    // the sea floor: a plain with dunes and a trench where the Belfry went down
    for (let y = 0; y < OW; y++) for (let x = 0; x < OW; x++) {
        const k = g.i(x, y)
        let v = -4.6 + fbm(x * 0.07, y * 0.07, S) * 3.2
        const tr = Math.hypot(x - 84, y - 88)
        if (tr < 15) v = Math.min(v, -7 + Math.max(0, tr - 8) * 0.5)
        g.H[k] = Math.round(v); g.M[k] = MAT.SILT
    }
    // land: height climbs from the shore at a walkable pace, up to a cap
    const land = (cx, cy, rx, ry, cap, o = {}) => {
        const { wob = 0.3, mat = MAT.GRASS, slope = 0.95, seed = 0 } = o
        const R = Math.min(rx, ry)
        for (let y = Math.max(1, Math.floor(cy - ry - 9)); y < Math.min(OW - 1, cy + ry + 9); y++) for (let x = Math.max(1, Math.floor(cx - rx - 9)); x < Math.min(OW - 1, cx + rx + 9); x++) {
            const n = (fbm(x * 0.16, y * 0.16, S + seed) - 0.5) * 2 * wob
            const d = 1 - Math.hypot((x - cx) / rx, (y - cy) / ry) + n
            const D = d * R * slope
            const H = Math.min(cap, Math.floor(D))
            const k = g.i(x, y)
            if (H > g.H[k]) { g.H[k] = H; g.M[k] = H <= 3 ? MAT.SAND : mat }
        }
    }
    // a plateau: a flat top whose edge is a cliff
    const mesa = (cx, cy, rx, ry, h, mat = MAT.GRASS, wob = 0.18) => {
        for (let y = Math.floor(cy - ry - 2); y <= cy + ry + 2; y++) for (let x = Math.floor(cx - rx - 2); x <= cx + rx + 2; x++) {
            if (!g.in(x, y)) continue
            const n = (fbm(x * 0.3, y * 0.3, S + h) - 0.5) * 2 * wob
            if (Math.hypot((x - cx) / rx, (y - cy) / ry) + n < 1) { const k = g.i(x, y); if (g.H[k] < h) { g.H[k] = h; g.M[k] = mat } }
        }
    }
    const pad = (x0, y0, x1, y1, h, mat) => { for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) { const k = g.i(x, y); g.H[k] = h; if (mat != null) g.M[k] = mat } }
    // a road: a line of tiles eased from one height to another
    const road = (pts, w, mat = MAT.PATH) => {
        for (let s = 0; s + 1 < pts.length; s++) {
            const [x0, y0, a] = pts[s], [x1, y1, b] = pts[s + 1]
            const n = Math.ceil(Math.hypot(x1 - x0, y1 - y0) * 2)
            for (let i = 0; i <= n; i++) {
                const t = i / n, x = x0 + (x1 - x0) * t, y = y0 + (y1 - y0) * t, h = Math.round(a + (b - a) * t)
                for (let oy = 0; oy < w; oy++) for (let ox = 0; ox < w; ox++) {
                    const tx = Math.round(x - (w - 1) / 2 + ox), ty = Math.round(y - (w - 1) / 2 + oy)
                    if (g.in(tx, ty)) { const k = g.i(tx, ty); g.H[k] = h; g.M[k] = h <= 2 && mat === MAT.PATH ? MAT.SAND : mat }
                }
            }
        }
    }
    const raft = (x, y, base = 1) => { const k = g.i(x, y); g.raft[k] = 1; g.H[k] = base; g.M[k] = MAT.PLANK }

    // --- WICK ROCK, where you wake (south)
    land(55, 90, 10, 8, 5, { seed: 1, wob: 0.2 })
    pad(52, 87, 57, 91, 5, MAT.GRASS)
    // --- BELLHAVEN (centre)
    land(56, 58, 19, 16, 5, { seed: 2, wob: 0.22 })
    pad(47, 52, 65, 64, 5, MAT.GRASS)
    mesa(56, 47, 7, 4.6, 8, MAT.GRASS, 0.1)
    road([[56, 63, 5], [56, 55, 5]], 3); road([[49, 58, 5], [64, 58, 5]], 2)
    road([[61, 54, 5], [61, 51, 7], [58, 48, 8]], 2)
    road([[56, 63, 5], [55, 68, 4], [55, 71, 3], [55, 74, 2]], 2)
    // the tide road from Wick Rock: dry at ebb, gone at flood
    road([[55, 86, 5], [55, 83, 3], [55, 81, 2], [55, 73, 2]], 3, MAT.SAND)
    // --- SALTMARSH and BARNACLE KEEP (west)
    land(25, 62, 13, 12, 4, { seed: 3, mat: MAT.MOSS, wob: 0.4 })
    mesa(20, 60, 5.5, 5, 7, MAT.ROCK, 0.1)
    pad(19, 63, 22, 66, 4, MAT.PATH); pad(19, 60, 22, 62, 7, MAT.ROCK)
    road([[49, 58, 5], [42, 59, 4], [40, 59, 2], [36, 60, 2]], 2)
    road([[36, 60, 2], [34, 62, 3], [28, 65, 4], [21, 65, 4]], 2)
    // --- PINESCAR and the KELP CATHEDRAL (north): a chasm no tide will help with
    land(54, 21, 20, 14, 6, { seed: 4, mat: MAT.HEATH, wob: 0.25 })
    mesa(54, 15, 11, 6, 9, MAT.HEATH, 0.1)
    road([[56, 45, 8], [56, 43, 8]], 3)
    pad(54, 39, 58, 43, 8, MAT.ROCK)                       // the broken bridge, south stub
    for (let y = 33; y <= 38; y++) for (let x = 40; x <= 72; x++) { const k = g.i(x, y); if (g.H[k] > -3) { g.H[k] = -3; g.M[k] = MAT.SILT } }
    pad(54, 29, 58, 32, 7, MAT.ROCK)                       // north stub
    road([[56, 30, 7], [55, 25, 6], [54, 23, 6]], 3)
    road([[54, 23, 6], [48, 22, 6], [48, 19, 8], [51, 17, 9], [54, 16, 9]], 2)
    pad(52, 12, 56, 17, 9, MAT.PATH)
    // --- STORMGLASS HEAD (east): a strait too deep at any tide, until you can swim
    land(92, 40, 15, 17, 6, { seed: 5, mat: MAT.SLATE, wob: 0.3 })
    mesa(95, 34, 7.5, 7, 9, MAT.SLATE, 0.12)
    for (let y = 20; y <= 76; y++) for (let x = 74; x <= 77; x++) { const k = g.i(x, y); if (g.H[k] > -2) { g.H[k] = -2; g.M[k] = MAT.SILT } }
    road([[78, 47, 2], [82, 46, 4], [88, 46, 6]], 2)
    road([[88, 46, 6], [89, 42, 7], [92, 39, 9], [95, 37, 9]], 2)
    pad(93, 32, 98, 38, 9, MAT.PATH)
    // --- the landing on the village's east shore
    road([[64, 58, 5], [69, 57, 4], [72, 56, 2]], 2)
    // --- small places: things to find
    land(36, 88, 7, 6, 4, { seed: 6, wob: 0.3 })          // Gull Rock
    road([[46, 90, 3], [41, 89, 2]], 2, MAT.SAND)
    land(76, 68, 5, 5, 5, { seed: 7, wob: 0.2 })          // the lamp islet
    road([[66, 66, 4], [72, 68, 2], [74, 68, 4]], 2, MAT.SAND)
    land(33, 38, 8, 7, 5, { seed: 8, mat: MAT.HEATH, wob: 0.35 }) // Whistler's Cairn
    mesa(32, 36, 3, 2.6, 7, MAT.ROCK, 0)
    road([[45, 53, 5], [40, 47, 2], [37, 43, 2], [35, 40, 4]], 2, MAT.SAND)
    land(97, 66, 7, 6, 5, { seed: 9, wob: 0.3 })          // Farthing
    land(14, 26, 8, 8, 5, { seed: 10, mat: MAT.HEATH, wob: 0.3 }) // Widow's Holm
    land(18, 98, 6, 5, 4, { seed: 11, wob: 0.3 })         // Spill
    // --- THE DROWNED BELFRY, on the sea floor
    pad(80, 84, 88, 92, -7, MAT.FLOOR)
    road([[72, 56, 2], [75, 60, -1], [77, 66, -4], [80, 76, -6], [84, 85, -7]], 3, MAT.SILT)
    for (let y = 60; y < 66; y++) for (let x = 73; x < 79; x++) { const k = g.i(x, y); if (g.H[k] > 1) g.H[k] = 1 }

    // pontoons
    raft(33, 37, 1); raft(33, 38, 1)
    raft(28, 58, 1)

    // #13525 — Nell the postwoman's pier, past the east landing: a floating plank
    // walkway off the road, then four pontoons. Every top is max(base, sea) —
    // the landing (h 3) meets the walkway (base 2) and the deck (base 1) with
    // steps of at most 1 at ebb, flush at flood, and a step down at the hush —
    // so the pier is walkable in both directions at every tide, and Nell's deck
    // rides the sea under her at all of them.
    raft(71, 56, 2); raft(72, 56, 1); raft(73, 56, 1); raft(74, 56, 1); raft(75, 56, 1)

    // --- who and what is here
    const E = (type, id, x, y, o = {}) => { g.ents.push({ type, id, x, y, ...o }); return g.ents[g.ents.length - 1] }
    // people
    E('npc', 'marrow', 54, 88, { who: 'marrow' })
    E('npc', 'tansy', 52, 60, { who: 'tansy' }); E('npc', 'odd', 60, 60, { who: 'odd' })
    E('npc', 'quill', 50, 56, { who: 'quill' }); E('npc', 'bricket', 58, 65, { who: 'bricket' })
    E('npc', 'hob', 63, 56, { who: 'hob' }); E('npc', 'fenn', 70, 57, { who: 'fenn' })
    // #13525 — float x on purpose: the entAt index queries by floored tile, so a
    // float coordinate keeps Nell out of it — she never blocks a path.
    E('npc', 'nell', 72.1, 56, { who: 'nell' })
    E('npc', 'ione', 57, 25, { who: 'ione' })
    // doors into the deep places
    E('warp', 'w-keep', 20, 62, { to: 'keep', at: 'in', need: null, label: 'Barnacle Keep' }); g.H[g.i(20, 62)] = 4; g.H[g.i(21, 62)] = 4; g.solid[g.i(21, 62)] = 1
    E('warp', 'w-kelp', 54, 12, { to: 'kelp', at: 'in', label: 'The Kelp Cathedral' })
    E('warp', 'w-forge', 95, 32, { to: 'forge', at: 'in', label: 'Stormglass Foundry' })
    E('warp', 'w-belfry', 84, 84, { to: 'belfry', at: 'in', label: 'The Drowned Belfry' })
    // hook posts over the chasm
    E('post', 'p-n1', 56, 32, { land: [56, 31] }); E('post', 'p-s1', 56, 40, { land: [56, 41] })
    // save bells (rest here)
    E('rest', 'r-wick', 53, 91); E('rest', 'r-haven', 58, 56); E('rest', 'r-keep', 23, 65); E('rest', 'r-pine', 52, 24); E('rest', 'r-storm', 90, 45); E('rest', 'r-deep', 82, 86)
    // chests
    E('chest', 'c-wick', 57, 88, { gives: 'glim20' })
    E('chest', 'c-cairn', 32, 36, { gives: 'heart' })
    E('chest', 'c-gull', 36, 88, { gives: 'charm:feather' })
    E('chest', 'c-farthing', 97, 66, { gives: 'heart' })
    E('chest', 'c-holm', 14, 26, { gives: 'charm:pearl' })
    E('chest', 'c-spill', 18, 98, { gives: 'heart' })
    E('chest', 'c-marsh', 30, 56, { gives: 'ore' })
    E('chest', 'c-pine', 64, 20, { gives: 'ore' })
    E('chest', 'c-storm', 99, 48, { gives: 'ore', behind: 'boulder' })
    // bottles for Quill, all in places the flood hides
    E('bottle', 'b1', 55, 78); E('bottle', 'b2', 40, 60); E('bottle', 'b3', 43, 89); E('bottle', 'b4', 38, 44); E('bottle', 'b5', 70, 67)
    // the cat, and the three shore lamps
    E('cat', 'cat', 76, 67)
    E('lamp', 'l1', 47, 66); E('lamp', 'l2', 65, 52); E('lamp', 'l3', 34, 41)
    // boulders that only the anchor breaks
    E('crack', 'k-storm', 98, 48, {}); E('crack', 'k-storm2', 99, 47, {}); E('crack', 'k-storm3', 99, 49, {}); E('crack', 'k-storm4', 100, 48, {})
    // the locals
    const foe = (kind, ...ps) => ps.forEach(([x, y]) => E('foe', kind + '-' + x + '-' + y, x, y, { kind }))
    foe('crab', [54, 76], [56, 80], [38, 59], [30, 64], [26, 67], [42, 90], [70, 68], [39, 46], [80, 47], [96, 64])
    foe('drownling', [31, 60], [27, 61], [24, 68], [36, 42], [58, 28], [50, 26], [45, 22], [16, 28])
    foe('jaw', [58, 77], [52, 79], [38, 62], [66, 70], [45, 92])
    foe('gull', [60, 22], [50, 18], [35, 36], [88, 44], [92, 50], [38, 87], [98, 67])
    foe('jelly', [84, 45], [91, 41], [60, 17], [18, 96], [80, 78], [83, 81])
    foe('knight', [90, 38], [86, 82])
    foe('anemone', [27, 58], [35, 58], [64, 24], [94, 47])

    // --- buildings (solid boxes the renderer dresses)
    const house = (x, y, w, d, kind) => { g.props.push({ kind, x: x + w / 2, y: y + d / 2, w, d, h: g.at(x, y) }); for (let j = 0; j < d; j++) for (let i = 0; i < w; i++) g.solid[g.i(x + i, y + j)] = 1 }
    house(53, 85, 2, 2, 'cottage'); house(49, 53, 3, 2, 'house'); house(53, 53, 2, 2, 'house2'); house(63, 53, 2, 2, 'house2'); house(47, 60, 2, 3, 'house'); house(62, 62, 3, 2, 'house')
    house(55, 46, 3, 2, 'chapel'); house(51, 61, 3, 1, 'stall'); house(59, 61, 3, 1, 'smithy')
    house(19, 60, 4, 1, 'keepgate'); house(52, 11, 5, 1, 'kelpgate'); house(93, 31, 5, 1, 'forgegate'); house(82, 83, 2, 1, 'belfry'); house(85, 83, 2, 1, 'belfryR')
    house(58, 59, 1, 1, 'well')
    g.solid[g.i(54, 12)] = 0
    for (const [x, y] of [[20, 62], [54, 12], [95, 32], [84, 84]]) g.solid[g.i(x, y)] = 0

    // --- plants, rocks and wreckage. Trees and big rocks are solid; never on a road or near anyone.
    const busy = new Uint8Array(OW * OW)
    const keep = (x, y, r) => { for (let j = -r; j <= r; j++) for (let i = -r; i <= r; i++) if (g.in(x + i, y + j)) busy[g.i(x + i, y + j)] = 1 }
    for (const e of g.ents) keep(e.x, e.y, e.type === 'foe' ? 1 : 2)
    for (let k = 0; k < OW * OW; k++) if (g.M[k] === MAT.PATH || g.solid[k] || g.raft[k]) busy[k] = 1
    const R = rng(977)
    for (let y = 2; y < OW - 2; y++) for (let x = 2; x < OW - 2; x++) {
        const k = g.i(x, y), H = g.H[k], m = g.M[k]
        if (busy[k] || g.solid[k]) { R(); R(); continue }
        const r = R(), q = R(), cl = noise(x * 0.18, y * 0.18, 90)
        let steep = false
        for (const [i, j] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) if (Math.abs(g.at(x + i, y + j) - H) > 1) steep = true
        const put = (kind, solid) => { g.props.push({ kind, x: x + 0.3 + q * 0.4, y: y + 0.3 + ((q * 7) % 1) * 0.4, h: H, s: 0.8 + ((q * 13) % 1) * 0.5, r: q * 6.28 }); if (solid) g.solid[k] = 1 }
        if (H >= 4 && !steep) {
            const inTown = x > 45 && x < 67 && y > 50 && y < 66
            if (m === MAT.HEATH) { if (r < 0.05 + cl * 0.2) put('pine', 1); else if (r > 0.95) put('rock', 1); else if (r > 0.86) put('fern', 0) }
            else if (m === MAT.SLATE) { if (r < 0.05) put('spire', 1); else if (r < 0.1) put('rock', 1); else if (r > 0.95) put('crystal', 0) }
            else if (m === MAT.MOSS) { if (r < 0.06 + cl * 0.08) put('willow', 1); else if (r > 0.9) put('reed', 0) }
            else if (m === MAT.GRASS) { if (!inTown && r < 0.03 + cl * 0.16) put('tree', 1); else if (r > 0.97) put(inTown ? 'pot' : 'rock', 1); else if (r > 0.88) put('flower', 0) }
        } else if (H >= 1 && H <= 3 && !steep) { if (r < 0.03) put('rock', 1); else if (r < 0.1) put('shell', 0); else if (r > 0.95 && H <= 2) put('starfish', 0); else if (m === MAT.MOSS && r > 0.7) put('reed', 0) }
        else if (H < 1) { if (r < 0.05) put('coral', 0); else if (r < 0.09 + cl * 0.1) put('kelp', 0); else if (r < 0.196 && r > 0.19) put('bones', 0); else if (r > 0.985) put('rock', 0) }
    }
    for (const [x, y] of [[74, 80], [90, 80], [66, 84], [44, 76]]) g.props.push({ kind: 'wreck', x, y, h: g.at(x, y), s: 1, r: x })
    for (const [x, y] of [[53, 74], [73, 55], [57, 73]]) g.props.push({ kind: 'boat', x, y, h: g.at(x, y), s: 1, r: x * 1.7 })

    g.areas = [
        ['Wick Rock', 55, 89, 12], ['Bellhaven', 56, 57, 13], ['The Saltmarsh', 25, 62, 15], ['Pinescar', 54, 21, 18], ['Stormglass Head', 92, 41, 18],
        ['Gull Rock', 36, 88, 8], ['Lamp Islet', 76, 68, 6], ["Whistler's Cairn", 33, 38, 9], ['Farthing', 97, 66, 8], ["Widow's Holm", 14, 26, 9], ['Spill', 18, 98, 7], ['The Drowned Quarter', 84, 88, 14],
    ]
    g.spawn = [55, 90]
    return g
}

// ------------------------------------------------------------------ the deep places
// One character per tile. '#' wall · '.' floor 4 · ',' floor 2 (dry at ebb) · '~' always deep ·
// '=' pontoon · digits are heights. Letters come from the legend: a height and what stands there.
function dungeon(id, rows, legend, o = {}) {
    const w = rows[0].length, g = new Grid(id, w, rows.length)
    g.name = o.name; g.mood = o.mood; g.outdoor = false
    rows.forEach((row, y) => {
        if (row.length !== w) throw new Error(id + ' row ' + y + ' is ' + row.length + ' wide, not ' + w)
        for (let x = 0; x < w; x++) {
            const c = row[x], k = g.i(x, y)
            let h = WALL, m = MAT.WALLS
            if (c === '.') { h = 4; m = MAT.FLOOR } else if (c === ',') { h = 2; m = MAT.SILT } else if (c === '~') { h = -2; m = MAT.SILT } else if (c === '=') { h = 1; m = MAT.PLANK; g.raft[k] = 1 }
            else if (c >= '0' && c <= '9') { h = +c; m = h >= 3 ? MAT.FLOOR : MAT.SILT }
            else if (c !== '#') {
                const L = legend[c]
                if (!L) throw new Error(id + ': no legend for ' + c)
                h = L.h ?? 4; m = h >= 3 ? MAT.FLOOR : MAT.SILT
                const { h: _h, ...e } = L
                if (e.type) g.ents.push({ ...e, id: e.id || (e.kind || e.type) + '-' + id + '-' + x + '-' + y, x, y })
                if (e.type === 'warp') g.spawn = [x, y - 1]
            }
            g.H[k] = h; g.M[k] = m
        }
    })
    // Spawn a couple of steps clear of your own exit door: the first foe's
    // knockback must never drop the hero on the tile that throws them back
    // out of the room they just entered (#12715 scout — all four dungeons
    // spawned one tile from the door, and a south-facing knockback ejected).
    const door = g.ents.find((e) => e.type === 'warp' && e.id === 'out')
    if (door) for (const d of [2, 3]) {
        const sy = door.y - d
        if (g.at(door.x, sy) < WALL && !g.ents.some((e) => e.x === door.x && e.y === sy)) { g.spawn = [door.x, sy]; break }
    }
    // once the room's owner is gone, the way home opens at the back of it
    const boss = g.ents.find((e) => e.type === 'boss')
    if (boss) { let y = boss.y; while (g.at(boss.x, y - 1) !== WALL) y--; g.ents.push({ ...g.ents.find((e) => e.id === 'out'), id: 'out2', x: boss.x, y, after: boss.id }) }
    for (const e of g.ents) if (e.type === 'post' && e.dl) e.land = [e.x + e.dl[0], e.y + e.dl[1]]
    g.areas = (o.areas || []).map((a) => a)
    // dressing: pillars on corners, kelp in the wet, lamps on walls
    const R = rng(id.length * 977 + w)
    for (let y = 1; y < g.h - 1; y++) for (let x = 1; x < w - 1; x++) {
        const k = g.i(x, y), H = g.H[k]
        if (H === WALL) { if (g.at(x, y + 1) !== WALL && g.at(x, y + 1) >= 3 && (x * 7 + y * 3) % 6 === 0) g.props.push({ kind: 'sconce', x: x + 0.5, y: y + 1.02, h: g.at(x, y + 1), s: 1, r: 0 }); else if (g.at(x + 1, y) !== WALL && g.at(x + 1, y) >= 3 && (x * 3 + y * 5) % 7 === 0) g.props.push({ kind: 'sconce', x: x + 1.02, y: y + 0.5, h: g.at(x + 1, y), s: 1, r: Math.PI / 2 }); continue }
        const r = R(), taken = g.ents.some((e) => Math.abs(e.x - x) + Math.abs(e.y - y) < 1)
        if (taken || g.raft[k]) continue
        if (H <= 2 && r < 0.09) g.props.push({ kind: r < 0.045 ? 'kelp' : 'coral', x: x + 0.5, y: y + 0.5, h: H, s: 0.5 + R() * 0.25, r: R() * 6 })
        else if (H >= 3 && r < 0.05) g.props.push({ kind: r < 0.02 ? 'shell' : 'barnacle', x: x + 0.5, y: y + 0.5, h: H, s: 0.8 + R() * 0.5, r: R() * 6 })
    }
    return g
}
const foe = (kind, h = 4, o = {}) => ({ h, type: 'foe', kind, ...o })

// I. BARNACLE KEEP — the pontoon lesson, then the harpoon
const keep = () => dungeon('keep', [
    '#####################################',
    '#############...........#############',
    '###########...............###########',
    '###########..,,,,,,,,,,,..###########',
    '###########..,,,,,,,,,,,..###########',
    '###########..,,,,,Q,,,,,..###########',
    '###########..,,,,,,,,,,,..###########',
    '###########..,,,,,,,,,,,..###########',
    '###########..33333333333..###########',
    '###########...............###########',
    '##################X##################',
    '###########...............###########',
    '###########..p....r....p..###########',
    '#........##~~~~~~~~~~~~~~~###########',
    '#.,,,,,,.##~~~~~~~~~~~~~~~###########',
    '#.,,,a,,.##~~~~~~~~~~~~~~~###########',
    '#H3,,,,,3L..............c.###########',
    '#.,,a,,,.##..sd.......ds..###########',
    '#........##...............###########',
    '##################D##################',
    '########...................##########',
    '########.....c.......c.....##########',
    '########,,,,,,,,,,=,,,,,,,,##########',
    '#...#####,,,,,,,,,,,,,,,,,,#........#',
    '#B..#####,,j,,,,,,,,,,,,,,,#.,,,,,,.#',
    '#..o~~~.=,q,,,,,,,c,,,,,,,,,,,,d,,=K#',
    '#...#####,,,,,,,,,,,,,,,,j,#.,,d,,,.#',
    '#########,,,,,,,,,3,,,,,,,,#........#',
    '########..........4........##########',
    '########...................##########',
    '##################.##################',
    '#############...........#############',
    '#############..c.....c..#############',
    '#############...........#############',
    '#############..n.....r..#############',
    '#############...........#############',
    '##################S##################',
    '#####################################',
], {
    S: { type: 'warp', id: 'out', to: 'sea', at: 'w-keep' }, c: foe('crab'), d: foe('drownling', 4), a: foe('anemone', 2), j: foe('jaw', 2),
    n: { type: 'sign', id: 's-keep', text: 'The pontoons are moored to the floor. They go up when the sea does.' }, r: { type: 'rest' },
    K: { type: 'chest', id: 'key1', gives: 'key' }, D: { type: 'door', id: 'door1', lock: 'key' }, L: { type: 'gate', id: 'gate1', when: EBB },
    H: { type: 'chest', id: 'harpoon', gives: 'harpoon' }, B: { type: 'chest', id: 'bigkey1', gives: 'bigkey' }, X: { type: 'door', id: 'bossdoor1', lock: 'bigkey' },
    p: { type: 'post', dl: [0, -1] }, o: { type: 'post', id: 'p-w', dl: [-1, 0] }, q: { h: 2, type: 'post', id: 'p-we', dl: [-2, 0] }, s: { type: 'post', dl: [0, -1] }, Q: { h: 2, type: 'boss', id: 'pinch', kind: 'pinch' },
}, { name: 'Barnacle Keep', mood: 'keep' })

// II. THE KELP CATHEDRAL — chimes, tide gates, then the cloak
const kelp = () => dungeon('kelp', [
    '#########################################',
    '#############...............#############',
    '############..,,,,,,,,,,,,,..############',
    '############..,,,,,,,,,,,,,..############',
    '############..,,,,,,,,,,,,,..############',
    '############..,,,,,,Q,,,,,,..############',
    '############..,,,,,,,,,,,,,..############',
    '############..,,,,,,,,,,,,,..############',
    '############..,,,,,,,,,,,,,..############',
    '#############......333......#############',
    '#############....r.....r....#############',
    '####################X####################',
    '#..........####...........####..........#',
    '#..e....e..####.~~~~~~~~~.####.~~~~~~~~.#',
    '#..........####.~~~~~~~~~.####.~~~~~~~~.#',
    '#....H.....####.~~~~~~~~~.~~~~~~~~~~~~~B#',
    '#..........####.~~~~~~~~~.####.~~~~~~~~.#',
    '#..e....e..####.~~~~~~~~~.####.~~~~~~~~.#',
    '#..........####.....y.....####..........#',
    '#####.#########...........###############',
    '#####M#########..e.....e..###############',
    '####...#########.........################',
    '####.4.##########..D..###################',
    '####3,3#########.......##################',
    '####,,,U,,,,,,,3...f...##################',
    '####,,,#########.......##################',
    '####=,,#########...r...3,,,,,,,,,,,#####',
    '####.###################,,,,,,,,,,,######',
    '####.###############.###,,a,,,,,a,,.K####',
    '####..............W....#,,,,,,,,,,,######',
    '###############......i.##################',
    '###############.......C##################',
    '###############..j....h##################',
    '###############........##################',
    '####################S####################',
    '#########################################',
].map((r) => r.padEnd(41, '#')), {
    S: { type: 'warp', id: 'out', to: 'sea', at: 'w-kelp' }, e: foe('jelly'), f: foe('knight'), a: foe('anemone', 2), j: foe('drownling'), i: foe('drownling'), h: foe('gull'),
    y: { type: 'sign', id: 's-kelp', text: 'Here the nave went under. Those who wore the seal walked on.' },
    r: { type: 'rest' }, C: { type: 'chime', id: 'chime1', when: FLOOD, opens: 'shut1' }, W: { type: 'shutter', id: 'shut1' },
    U: { h: 2, type: 'gate', id: 'gate2', when: EBB }, M: { type: 'gate', id: 'gate3', when: FLOOD },
    K: { type: 'chest', id: 'key2', gives: 'key' }, D: { type: 'door', id: 'door2', lock: 'key' },
    H: { type: 'chest', id: 'cloak', gives: 'cloak', clear: [0, 11, 12, 19] }, B: { type: 'chest', id: 'bigkey2', gives: 'bigkey' }, X: { type: 'door', id: 'bossdoor2', lock: 'bigkey' },
    Q: { h: 2, type: 'boss', id: 'choir', kind: 'choir' },
}, { name: 'The Kelp Cathedral', mood: 'kelp' })

// III. STORMGLASS FOUNDRY — the anchor, and floors that will not hold it
const forge = () => dungeon('forge', [
    '###########################################',
    '##############...............##############',
    '#############.................#############',
    '#############....,,,,,,,,,....#############',
    '#############...,,,,,,,,,,,...#############',
    '#############...,,,,,Q,,,,,...#############',
    '#############...,,,,,,,,,,,...#############',
    '#############....,,,,,,,,,....#############',
    '#############.......333.......#############',
    '##############.....r...r.....##############',
    '#####################X#####################',
    '#..........#####...........#####..........#',
    '#.k......k.#####..v.....v..#####..~~~~~~..#',
    '#..........#####...........#####..~~~~~~..#',
    '#....H.....z....~~~~~~~~~~~.....~~~~~~~~.B#',
    '#..........#####~~~~~~~~~~~#####..~~~~~~..#',
    '#.g......g.#####~~~~~~~~~~~#####..~~~~~~..#',
    '#..........#####...........#####..........#',
    '#####t##########...........################',
    '#####.##########..e.....e..################',
    '#####.###############D#####################',
    '#####.####.................################',
    '#####.####....k.......g....################',
    '#####.####,,,,,,,,,,,,,,,,,################',
    '#####..=..,,,,,,,,,,,,,,,,,===...##########',
    '#######.##,,,,,,,,3,,,,,,,,####..##########',
    '##########.................####..##########',
    '##########.................z.K...##########',
    '##########....r.......n....################',
    '#####################.#####################',
    '###############..g......g...###############',
    '###############.............###############',
    '###############.............###############',
    '#####################S#####################',
    '###########################################',
], {
    S: { type: 'warp', id: 'out', to: 'sea', at: 'w-forge' }, g: foe('gull'), k: foe('knight'), e: foe('jelly'), v: foe('jelly'),
    n: { type: 'sign', id: 's-forge', text: 'Stormglass rings before it breaks. Bring something heavy.' }, r: { type: 'rest' },
    z: { type: 'crack' }, t: { type: 'gate', id: 'gate4', when: FLOOD },
    K: { type: 'chest', id: 'key3', gives: 'key' }, D: { type: 'door', id: 'door3', lock: 'key' },
    H: { type: 'chest', id: 'anchor', gives: 'anchor', clear: [0, 10, 12, 18] }, B: { type: 'chest', id: 'bigkey3', gives: 'bigkey' }, X: { type: 'door', id: 'bossdoor3', lock: 'bigkey' },
    Q: { h: 2, type: 'boss', id: 'galvane', kind: 'galvane' },
}, { name: 'Stormglass Foundry', mood: 'forge' })

// IV. THE DROWNED BELFRY — everything at once, then the quiet
const belfry = () => dungeon('belfry', [
    '#################################',
    '########.................########',
    '#######...................#######',
    '######....,,,,,,,,,,,,,....######',
    '######...,,,,,,,,,,,,,,,...######',
    '######...,,,,,,,,,,,,,,,...######',
    '######...,,,,,,,Q,,,,,,,...######',
    '######...,,,,,,,,,,,,,,,...######',
    '######...,,,,,,,,,,,,,,,...######',
    '######....,,,,,,,,,,,,,....######',
    '#######........333........#######',
    '########......r...r......########',
    '################X################',
    '###########...........###########',
    '###########..k.....k..###########',
    '###########...........###########',
    '################z################',
    '###########...p.......###########',
    '###########~~~~~~~~~~~###########',
    '###########~~~~~~~~~~~###########',
    '#B......3,,~~~~~~~~~~~###########',
    '###########~~~~~~~~~~~###########',
    '###########~~~~~~~~~~~###########',
    '###########...........###########',
    '###########..e.....e..###########',
    '###########...........###########',
    '################M################',
    '###########.....4.....###########',
    '###########,,,,,=,,,,,###########',
    '###########,,d,,,,,d,,###########',
    '###########,,,,,3,,,,,###########',
    '###########..r.s......###########',
    '################S################',
    '#################################',
], {
    S: { type: 'warp', id: 'out', to: 'sea', at: 'w-belfry' }, k: foe('knight'), e: foe('jelly'), d: foe('drownling', 2), r: { type: 'rest' }, z: { type: 'crack' },
    s: { type: 'sign', id: 's-belfry', text: 'Strikes slide off the quiet. It only hears the bell. Ring in its face, and strike while it screams.' },
    M: { type: 'gate', id: 'gate5', when: FLOOD }, p: { type: 'post', dl: [1, 0] },
    B: { type: 'chest', id: 'bigkey4', gives: 'bigkey' }, X: { type: 'door', id: 'bossdoor4', lock: 'bigkey' }, Q: { h: 2, type: 'boss', id: 'hush', kind: 'hush' },
}, { name: 'The Drowned Belfry', mood: 'belfry' })

const MAKE = { sea: overworld, keep, kelp, forge, belfry }
const cache = {}
export const MAPS = Object.keys(MAKE)
export function getMap(id) { return cache[id] || (cache[id] = MAKE[id]()) }
