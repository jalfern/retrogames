// FIRE CREW — the pure heart (#1254). Grid world: fire spreads cell-by-cell
// biased by a shifting wind, floors burn out and collapse into holes, smoke
// swallows the interior, and the three seats see different things. Pure and
// seeded: mulberry32 lives here, every random the SIM consumes derives from
// the seed — Math.random() may never touch this file (determinism law).
//
// Seats: 1 HOSE (spray, hydrant, flare) · 2 RESCUE (grab, carry, climb)
//        · 3 LADDER (raise/lower the stick, brace in gales).
// Any seat can be human / cpu / model — the AI below is a deterministic pure
// function of (state, tick), which is also what makes the attract demo and the
// harness autopilot the same code path.

export const W = 30
export const H = 20
export const T = 16
export const CLOCK = 7200 // 2:00 of structure time
export const VICTIMS = 6

// tile kinds
export const EMPTY = 0 // walkable floor
export const WALL = 1 // structural — burns black, never collapses
export const FUEL = 2 // burnable furniture/floor — can collapse into a hole
export const OUT = 3 // solid wall, never burns
export const STREET = 4 // safe zone outside

export const LOFT_Y0 = 1
export const LOFT_Y1 = 4
export const LADDER_X = 15
export const HYDRANT = { x: 4, y: 17 }
export const AMBULANCE = { x0: 23, x1: 26, y0: 17, y1: 18 }
export const ENGINE = { x: 14, y: 17 }

const DIRS = [[1, 0], [0, 1], [-1, 0], [0, -1]] // E S W N
const CALM = -1
// What a pushed neighbour catches at: the cool branch bleeds 0.7 heat per
// half-tick and ignites above 60, so the handoff must clear the bar (#11953).
const IGNITE_HEAT = 66

export function mulberry32(a) {
    return function () {
        a |= 0; a = (a + 0x6D2B79F5) | 0
        let t = Math.imul(a ^ (a >>> 15), 1 | a)
        t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296
    }
}

// --- world generation -------------------------------------------------------

export function makeRun(seed) {
    const rng = mulberry32(seed >>> 0)
    const at = (x, y) => y * W + x
    const tile = new Array(W * H).fill(EMPTY)
    const cell = new Array(W * H).fill(null) // fire state for burnables

    // outer shell of the warehouse
    for (let x = 0; x < W; x++) { tile[at(x, 0)] = OUT; tile[at(x, 15)] = OUT }
    for (let y = 0; y <= 15; y++) { tile[at(0, y)] = OUT; tile[at(W - 1, y)] = OUT }
    // street
    for (let y = 16; y < H; y++) for (let x = 0; x < W; x++) tile[at(x, y)] = STREET

    // interior structural walls with doorways
    const wall = (x0, y0, x1, y1, gaps) => {
        for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
            if (!gaps.some(([gx, gy]) => gx === x && gy === y)) tile[at(x, y)] = WALL
        }
    }
    wall(9, 5, 9, 10, [[9, 7]])
    wall(20, 5, 20, 10, [[20, 8]])
    wall(9, 10, 20, 10, [[13, 10], [17, 10]])
    wall(5, 5, 5, 10, [[5, 8]])
    wall(24, 11, 24, 14, [[24, 13]])
    // front doorway (the way in/out)
    tile[at(14, 15)] = EMPTY
    tile[at(15, 15)] = EMPTY

    // loft floor is walkable above everything at rows LOFT_Y0..LOFT_Y1; a
    // handful of support pillars and scattered crates up there
    for (let x = 1; x < W - 1; x++) for (let y = LOFT_Y0; y <= LOFT_Y1; y++) {
        tile[at(x, y)] = FUEL // loft decking burns and can open holes
        cell[at(x, y)] = { fuel: 70, heat: 0, burning: false, out: false }
    }
    for (let x = 4; x < W - 1; x += 7) for (let y = LOFT_Y0 + 1; y <= LOFT_Y1 - 1; y += 2) tile[at(x, y)] = WALL

    // ground-floor furniture: seeded patches of fuel
    for (let x = 2; x < W - 2; x++) for (let y = LOFT_Y1 + 1; y <= 14; y++) {
        if (tile[at(x, y)] !== EMPTY) continue
        if (rng() < 0.16) {
            tile[at(x, y)] = FUEL
            cell[at(x, y)] = { fuel: 60 + Math.floor(rng() * 40), heat: 0, burning: false, out: false }
        }
    }

    // fire origins: 2-3 low on the ground floor, sometimes one in the loft
    const origins = []
    // #11953: an origin on a lone crate is a fire in a vacuum — no cell
    // neighbour to catch, so the cascade dies alone in ~4 s no matter what
    // the wind law says. Prefer an origin with fuel within reach (the spread
    // dice need neighbours), falling back to any FUEL tile.
    const cellNeighbours = (x, y) => DIRS.reduce(
        (n, d) => n + (cell[at(x + d[0], y + d[1])] && cell[at(x + d[0], y + d[1])].fuel > 0 ? 1 : 0), 0)
    const freeFloor = (y0, y1) => {
        let fallback = null
        for (let tries = 0; tries < 200; tries++) {
            const x = 2 + Math.floor(rng() * (W - 4))
            const y = y0 + Math.floor(rng() * (y1 - y0 + 1))
            if (tile[at(x, y)] !== FUEL || origins.some((o) => o.x === x && o.y === y)) continue
            if (!fallback) fallback = { x, y }
            if (cellNeighbours(x, y) >= 2 && !origins.some((o) => o.x === x && o.y === y)) return { x, y }
        }
        return fallback
    }
    origins.push(freeFloor(11, 14), freeFloor(6, 9))
    if (rng() < 0.7) origins.push({ x: 1 + Math.floor(rng() * (W - 2)), y: LOFT_Y0 + 1 + Math.floor(rng() * 2) })
    for (const o of origins) {
        if (!o) continue
        const c = cell[at(o.x, o.y)]
        if (c) { c.heat = 100; c.burning = true }
    }

    // victims: seeded spots, 1-2 of them in the loft so the ladder matters
    const victims = []
    const placeVictim = (loft) => {
        for (let tries = 0; tries < 400; tries++) {
            const x = 2 + Math.floor(rng() * (W - 4))
            const y = loft ? LOFT_Y0 + Math.floor(rng() * (LOFT_Y1 - LOFT_Y0 + 1)) : 6 + Math.floor(rng() * 9)
            const t = tile[at(x, y)]
            const c = cell[at(x, y)]
            if ((t === EMPTY || (t === FUEL && c && !c.burning && c.heat < 40)) &&
                !victims.some((v) => v.x === x && v.y === y)) { victims.push(victim(x, y)); return }
        }
    }
    placeVictim(true); placeVictim(rng() < 0.5)
    for (let i = victims.length; i < VICTIMS; i++) placeVictim(false)

    const wind = { dir: Math.floor(rng() * 4), gust: rng() < 0.3 ? 2 : rng() < 0.5 ? 1 : 0, next: 900 + Math.floor(rng() * 600) }

    const firefighter = (seat, x, y, kind) => ({
        seat, kind, x, y, fx: x, fy: y, face: 3, moving: 0, tank: 100, battery: 100, flareT: 0,
        knocks: 0, downT: 0, hurtT: 0, carrying: null, climbT: 0, invulnT: 90,
    })

    const g = {
        seed: seed >>> 0, tick: 0, rng: mulberry32((seed ^ 0x9e3779b9) >>> 0),
        tile, cell, victims, wind,
        smoke: new Float32Array(W * H), // advected density 0..1 (#1411) — seeded, never rng
        ladder: 0, // 0..1 raised fraction
        ladderX: LADDER_X, // mobile base column (#1424): seat 3's x while the loft line is clear
        ladderNeed: false, braceHeld: false, slipT: 0,
        crew: [firefighter(1, 14, 18, 'hose'), firefighter(2, 16, 18, 'rescue'), firefighter(3, LADDER_X, 18, 'ladder')],
        flares: [], drops: [], embers: [],
        rescued: 0, lost: 0, doused: 0, score: 0,
        searchSeen: new Set(),
        done: false, win: false, message: '', messageT: 0,
        tankStage: 0, // #2989 — the tank alarm's edge memory: 0 ok · 1 low · 2 dry
        collapses: 0, // scout r2 (#13510) — the structure's toll: tiles burned out and opened
        // radio (#1361): external calls, like pads — never from the rng.
        // sweep: the flashlight call lights one side (the lightAt rule finds
        // what it reveals); voiceLadder/radioHoldT drive the CPU seats.
        sweep: null, voiceLadder: null, radioHoldT: 0, radioDenyT: 0,
        players: 1, sources: ['human', 'cpu', 'cpu'],
    }
    return g
}

export function setSources(g, sources) {
    g.sources = sources.slice(0, 3)
    while (g.sources.length < 3) g.sources.push('cpu')
    return g
}

function victim(x, y) {
    return { x, y, loft: y <= LOFT_Y1, state: 'hidden', wave: 0, panic: 0, cried: false }
}

// --- helpers ---------------------------------------------------------------

export const inLoft = (y) => y <= LOFT_Y1

const walkable = (g, x, y, loftOK) => {
    if (x < 1 || y < 0 || x >= W - 1 || y >= H) return false
    const i = y * W + x
    if (g.cell[i] && g.cell[i].gone) return false // a collapsed hole swallows any tile
    if (y <= LOFT_Y1) {
        if (!loftOK) return false
        if (g.tile[i] === WALL || g.tile[i] === OUT) return false
        return true
    }
    if (y >= 16) return true // street always safe
    const t = g.tile[i]
    if (t === WALL || t === OUT) return false
    return true
}

const heatAt = (g, x, y) => {
    if (x < 0 || y < 0 || x >= W || y >= H) return 0
    const c = g.cell[y * W + x]
    return c ? c.heat : 0
}

const burningAt = (g, x, y) => {
    if (x < 0 || y < 0 || x >= W || y >= H) return false
    const c = g.cell[y * W + x]
    return !!c && c.burning
}

export function isDown(g, f) { return f.downT > 0 }

const seatPad = (pad, pads, seat) => (Array.isArray(pads) ? pads[seat - 1] || {} : seat === 1 ? pad || {} : {})

// BFS over the walkable grid avoiding fire (cost-weighted). Returns the next
// step toward the target, or null.
export function stepToward(g, x, y, tx, ty, loftOK) {
    if (x === tx && y === ty) return null
    const dist = new Int16Array(W * H).fill(-1)
    const q = [[tx, ty]]
    dist[ty * W + tx] = 0
    const back = new Int16Array(W * H).fill(-1)
    let head = 0
    const here = y * W + x
    while (head < q.length) {
        const [cx, cy] = q[head++]
        const ci = cy * W + cx
        for (const d of DIRS) {
            const nx = cx + d[0]; const ny = cy + d[1]
            if (!walkable(g, nx, ny, loftOK)) continue
            if (inLoft(cy) !== inLoft(ny) && !(nx === g.ladderX && g.ladder > 0.9)) continue
            const ni = ny * W + nx
            if (dist[ni] >= 0) continue
            const h = heatAt(g, nx, ny)
            if (h > 55) continue // crews will not walk into flame
            dist[ni] = dist[ci] + 1 + Math.floor(h / 8)
            back[ni] = ci
            q.push([nx, ny])
        }
    }
    if (dist[here] < 0) return null
    const p = back[here] // BFS grew from the target: the parent IS the next step
    if (p < 0) return null
    return { x: p % W, y: (p / W) | 0 }
}

// --- fire ------------------------------------------------------------------

function windBias(g, dx, dy) {
    if (g.wind.dir === CALM) return 1
    const d = DIRS[g.wind.dir]
    if (d[0] === dx && d[1] === dy) return 2.4 + g.wind.gust
    if (d[0] === -dx && d[1] === -dy) return 0.35
    return 1
}
export { windBias }

// #1744 — seat wind audio (README gap 1: "the ladder has no wind-noise cue
// yet: seat 3 reads gales from the HUD vane and the ladder physics, not from
// sound"). Pure voice specs so firecrewcheck can prove the bed in plain Node
// and the shell can never drift from the law. Rng-free: replays and state
// hashes are untouched. windVoice maps gust level to AudioController's
// lowpassed-noise bed (calm is silence, a gale is loud, deep and long —
// wind is heard before it is seen); ladderCreak is the load creak a gale
// puts on an extended ladder, the cue seat 3 needs without looking at the
// vane — null (silence) unless the wind load and the ladder both exist.
// #1749 — the wind has a DIRECTION, and the shift is telegraphed. The
// directional bed leans into the compass: a horizontal wind (E/W) tilts the
// bed's pitch by a fixed, honest amount (E lifts, W sinks), and a cross-wind
// (N/S) carries a second, quieter burst an octave lower — the mix has no pan,
// so the octave shadow is how a gale reads "from the other side". CALM
// (dir -1) or an omitted dir stays the centered voice, so the #1744 law
// (and every old gate) holds untouched. Still rng-free: replays, hashes and
// the autopilot are untouched.
const windVoice = (gust, dir = -1) => {
    const main = gust >= 2 ? { vol: 0.085, freq: 380, dur: 0.55 }
        : gust === 1 ? { vol: 0.04, freq: 260, dur: 0.5 }
            : { vol: 0, freq: 200, dur: 0.4 }
    if (main.vol === 0) return main
    if (!Number.isInteger(dir) || dir < 0 || dir > 3) return main
    const d = DIRS[dir]
    if (d[0] !== 0) return { ...main, freq: main.freq + d[0] * 30 }
    return { ...main, second: { vol: +(main.vol * 0.45).toFixed(4), freq: main.freq / 2, dur: +(main.dur * 0.8).toFixed(2) } }
}
const ladderCreak = (gust, ladder) => (
    gust >= 2 && ladder > 0.4
        ? { vol: 0.05 + Math.min(0.05, ladder * 0.05), f0: 140, f1: 70, dur: 0.22 }
        : null
)
// Vane pre-whistle: a rising figure in the last WIND_TELEGRAPH ticks before
// the wind turns — seat 3 hears the shift coming and braces instead of
// reacting (the sim already knows when the wind will change; now it is heard).
// The urgency is a pure function of the countdown: one fixed f0, a climbing
// f1, a voice that thickens as the shift lands.
export const WIND_TELEGRAPH = 60
const windWhistle = (remaining) => {
    if (!Number.isFinite(remaining) || remaining <= 0 || remaining > WIND_TELEGRAPH) return null
    const u = (WIND_TELEGRAPH - remaining + 1) / WIND_TELEGRAPH
    return { f0: 240, f1: 240 + Math.round(u * 520), dur: 0.6, vol: +(0.02 + u * 0.025).toFixed(4) }
}
// Win/lose tails: the original ends each screen with crowd/machinery
// ambience — a lowpassed murmur under the jingle, quieter than the jingle it
// rides (win arpeggio 0.09, lose descent 0.08).
const crewTail = (win) => (
    win ? { dur: 1.2, vol: 0.05, freq: 520 }
        : { dur: 1.8, vol: 0.06, freq: 300 }
)
// #2989 — the tank speaks (never-dry polish: the human hose heard its tank die
// only as silence). The pressure arc (#1411) shrinks the stream 4→3→2→1 as the
// tank drains and an empty seat cannot spray at all, and the CPU already knows
// (it drives to the hydrant under 25) — but a human hand had no cue: the spray
// mirror just went quiet mid-hose. tankAlarm is the arc's voice, pure and
// rng-free like windVoice: null while the line still has muscle, a two-tone
// caution at or below TANK_LOW whose pitch and weight climb with the drain,
// and a low dry-valve clunk at zero. The sim names each downward crossing for
// the hand on the pump; index.jsx fires these specs and art.js blinks the bar,
// so the tank is seen and heard before the stream fails. Replays, hashes and
// the autopilot are untouched.
export const TANK_LOW = 30 // the arc's first lost muscle: range 4 → 3 (#1411)
const tankAlarm = (level) => {
    if (!Number.isFinite(level) || level > TANK_LOW) return null
    if (level <= 0) return { kind: 'dry', vol: 0.06, f0: 170, f1: 85, dur: 0.16 }
    const drain = (TANK_LOW - level) / TANK_LOW // 0 at the threshold, →1 as it empties
    return {
        kind: 'low',
        vol: +(0.028 + drain * 0.022).toFixed(4),
        f0: 420 + Math.round(drain * 180),
        f1: 560 + Math.round(drain * 160),
        dur: 0.14,
    }
}
// Scout r2 (#13510) — the structure speaks. A tile that burns out opens into a
// hole (4-25 per run on the named seeds, first at 5-11 s), and until now that
// moment — the game's headline threat — was silent and wordless while every
// other event in the warehouse had a voice (wind #1744/#1749, tank #2989, cry
// #2994, radio #1361). collapseVoice is the answer: a bright debris crack over
// a low groan bending downward, the floor losing its fight. Pure and rng-free
// like windVoice, and the shell throttles it by COLLAPSE_VOICE_GAP — a run's
// collapses come in clusters and a groan per tile is a machine gun, not an
// alarm. The counter g.collapses rides the sim (the single `gone = true` site
// is the only writer) and is hash-invisible like battery and sweep: replays
// stay byte-equal.
export const COLLAPSE_VOICE_GAP = 90 // ticks between groans; a cluster stays one voice
export function collapseVoice() {
    return { dur: 0.5, vol: 0.1, f0: 185, f1: 70, crack: { dur: 0.09, vol: 0.12 } }
}
export { windVoice, ladderCreak, windWhistle, crewTail, tankAlarm }

// #2994 — voices in the smoke (never-dry polish: the lost had voices). FIRE
// CREW is the information split — every seat sees a different slice through
// lightAt — but a hidden victim could only ever be found where a light
// touched it: the flashlight cone reaches 6 in ONE direction, crew lamps 2–3.
// helpCry/cryAt are the law's mirror: sound is omni-directional and short. A
// victim still lost behind the smoke cries, and the cry carries across the
// floor the voice is on (the loft is the ladder seat's problem, #1424) up to
// CRY_RANGE tiles. Pure and rng-free like windVoice: replays, hashes and the
// autopilot are untouched — the cry is a sense, not a cheat. helpCry is the
// voice: null beyond the range, a two-syllable wail whose pitch and weight
// climb as the voice gets closer (5 is the faint far wall, 1 is right there).
// step() names a new voice once per victim for the human seats — cpu seats
// and a seated WATCH stay silent (#2989 law) — and the cry gives NO direction
// and no drawn marker: within-range is all it says, closing in is still the
// light's job.
export const CRY_RANGE = 5 // one carried call, in tiles, across one floor
export const CRY_BEATS = 30 // one syllable pair per half-second while audible
const helpCry = (dist) => {
    if (!Number.isFinite(dist) || dist > CRY_RANGE) return null
    const u = Math.max(0, (CRY_RANGE - Math.max(0, dist)) / CRY_RANGE) // 0 at the edge → 1 right there
    return {
        vol: +(0.022 + u * 0.028).toFixed(4),
        f0: 300 + Math.round(u * 120),
        f1: 460 + Math.round(u * 160),
        dur: 0.18,
    }
}
// The nearest voice still lost to this seat: hidden victims ONLY (found,
// carried, rescued, lost are silent — this is the locate-the-still-lost
// channel), on the same floor as the firefighter hearing it, within one
// carried call. A pure read: the cry never drives a cpu pad and never mixes
// into stateHash — like battery and sweep, it is a sense, not a state fork.
const cryAt = (g, seat) => {
    const f = g.crew[seat - 1]
    if (!f) return null
    const floor = inLoft(f.y)
    let best = null
    for (const v of g.victims) {
        if (v.state !== 'hidden') continue // the found no longer need shouting
        if (inLoft(v.y) !== floor) continue // no voice carries through the decking
        const d = Math.abs(v.x - f.x) + Math.abs(v.y - f.y)
        if (d <= CRY_RANGE && (!best || d < best.dist)) best = { dist: d, victim: v }
    }
    return best
}
export { helpCry, cryAt }

function spreadAndBurn(g) {
    const rng = g.rng
    if (g.tick % 2) return // fire chemistry runs at 30 Hz
    const next = []
    for (let i = 0; i < W * H; i++) {
        const c = g.cell[i]
        if (!c) continue
        if (c.burning) {
            // Burn rate: a cell used to take 0.6 + gust*0.15 per chemistry
            // tick — fuel 60-100 meant a 3-5 s life, and at 0.0034*windBias
            // the dice win barely once per cell: the front stalled at branch
            // 1 and died (measured, #11953). Halved, the front lives long
            // enough for the wind law to actually steer it; gales still burn
            // hot (0.46/tick) and a gale front still races downwind.
            c.fuel -= 0.3 + g.wind.gust * 0.08
            if (c.fuel <= 0) {
                c.burning = false; c.heat = 0; c.gone = true
                g.collapses += 1 // scout r2 (#13510) — the shell hears the floor give way
                g.tile[i] = g.tile[i] === FUEL ? EMPTY : g.tile[i]
            }
            const x = i % W; const y = (i / W) | 0
            for (const d of DIRS) {
                const nx = x + d[0]; const ny = y + d[1]
                if (nx < 1 || ny < 0 || nx >= W - 1 || ny > 14) continue
                const ni = ny * W + nx
                const n = g.cell[ni]
                if (!n || n.burning || n.gone || n.fuel <= 0) continue
                const p = 0.0034 * windBias(g, d[0], d[1]) * (n.fuel > 50 ? 1 : 1.4)
                if (rng() < p) next.push(ni)
            }
        } else if (c.heat > 0 && !c.out) {
            c.heat = Math.max(0, c.heat - 0.7)
            if (c.heat > 60 && c.fuel > 0) c.burning = true
        }
    }
    // The handoff has to be able to IGNITE. A pushed neighbour used to take
    // heat 40, and the cool branch below bleeds 0.7 per half-tick: 40 decays
    // to nothing under the 60 threshold, so every dice-roll the loop won
    // handed its winner a cold coal and the cascade died with the alarm's
    // first cells (#11953 scout: fire was gone 3-5 s into a 120 s shift, the
    // spread law had been dead code since the alarm was struck). IGNITE_HEAT
    // clears the 60 bar so a pushed cell catches on the next chemistry tick.
    for (const ni of next) { g.cell[ni].heat = Math.max(g.cell[ni].heat, IGNITE_HEAT) }
}

function doWind(g) {
    if (g.tick < g.wind.next) return
    const rng = g.rng
    g.wind.dir = rng() < 0.18 ? CALM : Math.floor(rng() * 4)
    g.wind.gust = rng() < 0.28 ? 2 : rng() < 0.5 ? 1 : 0
    g.wind.next = g.tick + 900 + Math.floor(rng() * 600)
}

// --- smoke (#1411): the wind made visible --------------------------------------
// Fire seeds smoke; the plume ADVECTS one tile downwind every few ticks —
// faster in a gale, a crawl when calm — pools against walls, and vents out the
// street doors. A gale both drives and holds the smoke (slower decay), so the
// gust cycle reads as thickening before the fire even moves. No rng: the field
// is a pure function of state, so replays and the autopilot stay identical.
export const SMOKE_DIM = 0.3 // light above 0.9 (fire, flares) pierces it untouched

function advectSmoke(g) {
    const sm = g.smoke
    const gust = g.wind.gust
    const decay = gust === 2 ? 0.9975 : 0.995 // a gale holds the smoke in
    for (let i = 0; i < W * H; i++) {
        const c = g.cell[i]
        if (c && c.burning) sm[i] = Math.min(1, sm[i] + 0.05 + gust * 0.015)
        sm[i] *= decay
        if (sm[i] < 0.004) sm[i] = 0
    }
    const period = g.wind.dir === CALM ? 14 : gust === 2 ? 5 : 9 // ticks per tile
    if (g.tick % period) return
    const d = g.wind.dir === CALM ? null : DIRS[g.wind.dir]
    const out = new Float32Array(W * H)
    for (let i = 0; i < W * H; i++) {
        const s = sm[i]
        if (s <= 0) continue
        if (!d) { out[i] = Math.min(1, out[i] + s); continue }
        const x = i % W; const y = (i / W) | 0
        const tx = x + d[0]; const ty = y + d[1]
        const open = tx >= 1 && tx < W - 1 && ty >= 0 && ty < 16 &&
            g.tile[ty * W + tx] !== WALL && g.tile[ty * W + tx] !== OUT
        if (!open) out[i] = Math.min(1, out[i] + s) // pooled against the wall (or venting out)
        else { out[ty * W + tx] = Math.min(1, out[ty * W + tx] + s * 0.85); out[i] = Math.min(1, out[i] + s * 0.15) }
    }
    // the flame column keeps its core even as the plume blows off (gales pin
    // ~0.45 at the fire, so a burning cell always reads as its own smoke source)
    for (let i = 0; i < W * H; i++) {
        const c = g.cell[i]
        if (c && c.burning) out[i] = Math.max(out[i], gust === 2 ? 0.45 : 0.55)
    }
    g.smoke = out
}
export { advectSmoke }

// --- visibility (the information split) --------------------------------------
// Returns a per-tile light value 0..1 for drawing AND for the rules that ask
// "could THIS seat see that?".
// Which side of the house a radio sweep lights (see applyRadio).
export const sweepCovers = (side, x, y) => {
    if (side === 'west') return x < W / 2
    if (side === 'east') return x >= W / 2
    if (side === 'back') return y > LOFT_Y1 && y <= 7
    if (side === 'front') return y >= 11
    if (side === 'loft') return inLoft(y)
    return true // 'all' — the whole house
}

export function lightAt(g, x, y, seat) {
    if (y >= 16) return 1
    let raw = lightAtRaw(g, x, y, seat)
    // advected smoke dims the ground floor (#1411) — but light above 0.9 is a
    // source (fire, flares) and pierces it, and the loft window rules are the
    // ladder seat's own, so only crew lamps and ambient dark get eaten.
    const s = g.smoke[y * W + x]
    if (s > 0 && y > LOFT_Y1 && raw < 0.9) raw *= 1 - SMOKE_DIM * s
    // the radio's flashlight sweep: light the side called out, through the
    // same rule that finds victims and draws the darkness
    if (g.sweep && g.sweep.t > 0 && sweepCovers(g.sweep.side, x, y)) return Math.max(0.6, raw)
    return raw
}

function lightAtRaw(g, x, y, seat) {
    const i = y * W + x
    if (g.tile[i] === WALL || g.tile[i] === OUT) return 0.5
    if (g.cell[i] && g.cell[i].burning) return 1
    const f = g.crew[Math.max(0, seat - 1)]
    if (seat === 3) {
        // the ladder seat owns the loft window: above, everything is visible
        if (inLoft(y)) return g.ladder > 0.4 ? 0.9 : 0.35
        return f ? (Math.abs(f.x - x) + Math.abs(f.y - y) <= 3 ? 0.8 : 0.15) : 0.2
    }
    const cf = g.crew[0]; const rf = g.crew[1]; const lf = g.crew[2]
    let best = 0.08
    for (const fl of g.flares) if (Math.abs(fl.x - x) + Math.abs(fl.y - y) <= 8) best = Math.max(best, 0.95)
    if (cf && cf.seat === 1 && Math.abs(cf.x - x) + Math.abs(cf.y - y) <= 2) best = Math.max(best, 0.5)
    if (cf && !isDown(g, cf)) {
        const d = DIRS[cf.face]
        if (Math.sign(x - cf.x) === d[0] && d[0] !== 0 && Math.abs(y - cf.y) <= 1 && Math.abs(x - cf.x) <= 6) best = Math.max(best, 0.85)
        if (Math.sign(y - cf.y) === d[1] && d[1] !== 0 && Math.abs(x - cf.x) <= 1 && Math.abs(y - cf.y) <= 6) best = Math.max(best, 0.85)
    }
    if (rf && !isDown(g, rf) && Math.abs(rf.x - x) + Math.abs(rf.y - y) <= 3) best = Math.max(best, 0.8)
    if (lf && Math.abs(lf.x - x) + Math.abs(lf.y - y) <= 2) best = Math.max(best, 0.6)
    if (inLoft(y) && g.ladder > 0.4) best = Math.max(best, 0.35)
    return best
}

// --- crew actions ----------------------------------------------------------

function faceFrom(pad) {
    if (pad.left) return 2
    if (pad.right) return 0
    if (pad.up) return 3
    if (pad.down) return 1
    return null
}

function moveCrew(g, f, pad) {
    if (isDown(g, f)) { f.downT--; return }
    const d = faceFrom(pad)
    if (d !== null) f.face = d
    if (f.climbT > 0) return // mid-climb, movement pauses one beat
    const v = f.carrying ? 0.11 : 0.16
    let mx = 0; let my = 0
    if (pad.left) mx = -1
    if (pad.right) mx = 1
    if (pad.up) my = -1
    if (pad.down) my = 1
    if (!mx && !my) { f.moving = 0; return }
    if (mx && my) my = 0 // keep it grid-friendly: prefer horizontal
    f.fx += mx * v; f.fy += my * v
    const nx = Math.round(f.fx); const ny = Math.round(f.fy)
    const loftOK = f.seat === 2 || g.sources[f.seat - 1] === 'cpu'
    const allowed = (tx, ty) => {
        if (!walkable(g, tx, ty, loftOK)) return false
        if (inLoft(f.y) !== inLoft(ty)) {
            // crossing the loft line only at the ladder column, only with the stick up
            if (tx !== g.ladderX || g.ladder < 0.9 || !loftOK) return false
        }
        return true
    }
    if (mx && allowed(nx, Math.round(f.fy))) f.x = nx
    else f.fx = f.x
    if (my && allowed(Math.round(f.fx), ny)) {
        f.y = ny
        if (inLoft(f.y) !== inLoft(ny)) f.climbT = 18 // animate the climb
    } else f.fy = f.y
    f.moving = (mx || my) ? f.moving + 1 : 0
    f.battery = Math.min(100, f.battery + 0.06)
    // fire damage
    if (burningAt(g, f.x, f.y) && f.invulnT <= 0) {
        f.hurtT = 20
        f.knocks++
        f.invulnT = 60
        if (f.knocks >= 3) {
            // #7001: four seconds — the dispatch card and the README both promise it; firecrewcheck pins the count
            f.downT = 240; f.knocks = 0; f.x = ENGINE.x; f.y = ENGINE.y + 1
            f.fx = f.x; f.fy = f.y; f.carrying = null; f.invulnT = 120
            g.message = `CREW DOWN - SEAT ${f.seat} DRAGGED OUT`; g.messageT = 150
        }
    } else f.hurtT = Math.max(0, f.hurtT - 1)
    f.invulnT = Math.max(0, f.invulnT - 1)
    // hole underfoot
    const ci = f.y * W + f.x
    if (g.tile[ci] === FUEL && g.cell[ci] && g.cell[ci].gone) {
        if (f.carrying) { f.carrying.state = 'lost'; g.lost++; f.carrying = null; g.message = 'VICTIM LOST THROUGH THE FLOOR'; g.messageT = 150 }
        f.x = ENGINE.x; f.y = ENGINE.y + 1; f.fx = f.x; f.fy = f.y
        f.knocks++; f.invulnT = 90
    }
}

function hydrantNear(f) { return Math.abs(f.x - HYDRANT.x) + Math.abs(f.y - HYDRANT.y) <= 1 }
function ambulanceAt(x, y) { return y >= AMBULANCE.y0 && y <= AMBULANCE.y1 && x >= AMBULANCE.x0 && x <= AMBULANCE.x1 }

function crewA(g, f, pad) {
    if (isDown(g, f)) return
    if (f.kind === 'hose' || f.seat === 1) {
        if (pad.a && f.tank > 0 && !hydrantNear(f)) {
            f.tank = Math.max(0, f.tank - 0.55)
            const d = DIRS[f.face]
            // pressure arc (#1411): the stream reaches by tank level and loses
            // muscle along its length; near-empty is a dribble at the nozzle.
            const range = f.tank > 90 ? 4 : f.tank > 30 ? 3 : f.tank > 12 ? 2 : 1
            const onLoft = inLoft(f.y)
            const cool = (x, y, strength, loftOK) => {
                if (x < 1 || x > W - 2 || y < 0 || y > 15) return
                if (inLoft(y) && !loftOK && !onLoft) return // a ground line never cheats the decking
                const c = g.cell[y * W + x]
                if (c && !c.gone && c.heat > 0) {
                    c.heat = Math.max(0, c.heat - strength)
                    if (c.burning && c.heat <= 25) { c.burning = false; c.out = true; g.doused++ }
                    if (!c.burning && c.heat <= 5) c.out = true
                }
            }
            for (let r = 1; r <= range; r++) {
                const x = f.x + d[0] * r; const y = f.y + d[1] * r
                cool(x, y, Math.max(6, 18 - 3 * r), onLoft)
                g.drops.push({ x, y, t: 8 })
            }
            // nozzle fan: full pressure sprays wide — the two cells beside the
            // first, perpendicular to the stream (d is axis-aligned)
            if (f.tank > 60) {
                cool(f.x + d[0] + d[1], f.y + d[1] + d[0], 8, onLoft)
                cool(f.x + d[0] - d[1], f.y + d[1] - d[0], 8, onLoft)
            }
            // the ladder shaft (#1424): a raised stick is a water column. A
            // stream crossing the base column — or the hose standing in the
            // column aimed straight up — climbs it and soaks the loft rows
            // above, one cell of run per loft row (the hose seat's way up).
            const soakShaft = () => {
                for (let k = 0; k < LOFT_Y1; k++) {
                    cool(g.ladderX, LOFT_Y1 - k, Math.max(6, 18 - 3 * k), true)
                    g.drops.push({ x: g.ladderX, y: LOFT_Y1 - k, t: 8 })
                }
            }
            if (d[0] !== 0 && g.ladder > 0.9) {
                for (let r = 1; r <= range; r++) if (f.x + d[0] * r === g.ladderX) { soakShaft(); break }
            }
            if (d[0] === 0 && d[1] < 0 && f.x === g.ladderX && g.ladder > 0.9) soakShaft()
        }
        if (hydrantNear(f)) f.tank = Math.min(100, f.tank + 1.4)
        if (pad.b && f.battery >= 30) { f.battery -= 30; g.flares.push({ x: f.x, y: f.y, t: 220 }) }
    }
    if (f.kind === 'rescue' || f.seat === 2) {
        if (pad.b && !f.carrying) {
            const v = g.victims.find((v) => v.state !== 'rescued' && v.state !== 'lost' && v.x === f.x && v.y === f.y)
            if (v) { v.state = 'carried'; f.carrying = v }
        }
        if (pad.b && f.carrying) {
            if (ambulanceAt(f.x, f.y)) { f.carrying.state = 'rescued'; g.rescued++; f.carrying = null; f.knocks = 0; g.message = 'VICTIM TO THE AMBULANCE +1000'; g.messageT = 90 }
            else { f.carrying.state = 'found'; f.carrying = null }
        }
    }
    if (f.kind === 'ladder' || f.seat === 3) {
        if (pad.a) g.ladder = Math.min(1, g.ladder + 0.02)
        if (pad.b) g.ladder = Math.max(0, g.ladder - 0.03)
        g.braceHeld = !!pad.a && g.wind.gust === 2
    }
}

// auto pickup/drop keeps phone play fluid (A is spray on the shared pad)
function autoCarry(g) {
    const rf = g.crew[1]
    if (isDown(g, rf) || rf.carrying) return
    const v = g.victims.find((v) => v.state === 'found' && v.x === rf.x && v.y === rf.y)
    if (v) { v.state = 'carried'; rf.carrying = v }
}
function autoDrop(g) {
    const rf = g.crew[1]
    if (rf.carrying && ambulanceAt(rf.x, rf.y)) { rf.carrying.state = 'rescued'; g.rescued++; rf.carrying = null; rf.knocks = 0; g.message = 'VICTIM TO THE AMBULANCE +1000'; g.messageT = 90 }
}

// --- deterministic CPU ------------------------------------------------------

function cpuHose(g) {
    const f = g.crew[0]
    const pad = {}
    const drive = (nx) => {
        if (!nx) return false
        if (nx.x < f.x) pad.left = true
        if (nx.x > f.x) pad.right = true
        if (nx.y < f.y) pad.up = true
        if (nx.y > f.y) pad.down = true
        return true
    }
    if (hydrantNear(f) && f.tank < 95) return pad // wait at the hydrant
    if (f.tank < 25) { drive(stepToward(g, f.x, f.y, HYDRANT.x, HYDRANT.y, inLoft(f.y))); return pad }
    // the bucket brigade (#1424): with the stick up, a loft fire is the hose
    // seat's job — climb the shaft, stand beside the flames, and spray.
    if (g.ladder > 0.9) {
        let fire = null; let bestD = 1e9
        for (let i = 0; i < W * H; i++) {
            const c = g.cell[i]
            if (!c || (!c.burning && c.heat < 30) || c.gone) continue
            const x = i % W; const y = (i / W) | 0
            if (!inLoft(y)) continue
            const d = Math.abs(f.x - x) + Math.abs(f.y - y)
            if (d < bestD) { bestD = d; fire = { x, y } }
        }
        if (fire) {
            const d = DIRS[f.face]
            const inFront = (tx, ty) => {
                const dx = tx - f.x; const dy = ty - f.y
                return Math.abs(dx) + Math.abs(dy) <= 3 &&
                    ((d[0] !== 0 && Math.sign(dx || d[0]) === d[0] && dy === 0) || (d[1] !== 0 && Math.sign(dy || d[1]) === d[1] && dx === 0))
            }
            if (inFront(fire.x, fire.y)) { pad.a = true; return pad }
            // walk to the best stand-and-spray cell beside the fire, on the deck
            let spot = null; let spotD = 1e9
            for (const dd of DIRS) {
                const sx = fire.x + dd[0]; const sy = fire.y + dd[1]
                if (!walkable(g, sx, sy, true) || burningAt(g, sx, sy)) continue
                const dd2 = Math.abs(f.x - sx) + Math.abs(f.y - sy)
                if (dd2 < spotD) { spotD = dd2; spot = { x: sx, y: sy } }
            }
            if (spot) drive(stepToward(g, f.x, f.y, spot.x, spot.y, true))
            return pad
        }
    }
    // nearest fire reachable on this floor
    let fire = null; let bestD = 1e9
    for (let i = 0; i < W * H; i++) {
        const c = g.cell[i]
        if (!c || (!c.burning && c.heat < 30) || c.gone) continue
        const x = i % W; const y = (i / W) | 0
        if (inLoft(y)) continue
        const d = Math.abs(f.x - x) + Math.abs(f.y - y)
        if (d < bestD) { bestD = d; fire = { x, y } }
    }
    if (!fire) return pad
    const d = DIRS[f.face]
    const inFront = (tx, ty) => {
        const dx = tx - f.x; const dy = ty - f.y
        return Math.abs(dx) + Math.abs(dy) <= 3 &&
            ((d[0] !== 0 && Math.sign(dx || d[0]) === d[0] && dy === 0) || (d[1] !== 0 && Math.sign(dy || d[1]) === d[1] && dx === 0))
    }
    if (inFront(fire.x, fire.y)) { pad.a = true; return pad }
    // walk to the best stand-and-spray cell beside the fire
    let spot = null; let spotD = 1e9
    for (const dd of DIRS) {
        const sx = fire.x + dd[0]; const sy = fire.y + dd[1]
        if (!walkable(g, sx, sy, false) || burningAt(g, sx, sy)) continue
        const dd2 = Math.abs(f.x - sx) + Math.abs(f.y - sy)
        if (dd2 < spotD) { spotD = dd2; spot = { x: sx, y: sy } }
    }
    if (spot) drive(stepToward(g, f.x, f.y, spot.x, spot.y, inLoft(f.y))) // #2178: from the deck the path must come down the ladder column
    return pad
}

function cpuRescue(g) {
    const f = g.crew[1]
    const pad = {}
    const drive = (nx) => {
        if (!nx) return
        if (nx.x < f.x) pad.left = true
        if (nx.x > f.x) pad.right = true
        if (nx.y < f.y) pad.up = true
        if (nx.y > f.y) pad.down = true
    }
    if (g.radioHoldT > 0 && !f.carrying) return pad // radio hold: stand down
    if (f.carrying) {
        if (ambulanceAt(f.x, f.y)) { pad.b = true; return pad }
        drive(stepToward(g, f.x, f.y, AMBULANCE.x0 + 1, AMBULANCE.y0 + 1, inLoft(f.y)))
        return pad
    }
    const loftNeed = g.victims.some((v) => v.loft && v.state !== 'rescued' && v.state !== 'lost')
    g.ladderNeed = loftNeed
    let target = null; let bestD = 1e9
    for (const v of g.victims) {
        if (v.state !== 'found') continue
        if (v.loft && g.ladder < 0.9) continue
        const d = Math.abs(f.x - v.x) + Math.abs(f.y - v.y)
        if (d < bestD) { bestD = d; target = v }
    }
    if (!target) {
        if (loftNeed) {
            if (g.ladder < 0.9) { drive(stepToward(g, f.x, f.y, g.ladderX, LOFT_Y1 + 1, false)); return pad }
            let lv = null; let lvD = 1e9
            for (const v of g.victims) {
                if (!v.loft || v.state === 'rescued' || v.state === 'lost') continue
                const d = Math.abs(f.x - v.x) + Math.abs(f.y - v.y)
                if (d < lvD) { lvD = d; lv = v }
            }
            if (lv) { drive(stepToward(g, f.x, f.y, lv.x, lv.y, true)); pad.b = true }
            return pad
        }
        // nothing found, nothing above: search the smoke. Deterministic sweep
        // of the nearest not-yet-seen tile — a firefighter feeling their way.
        const seen = g.searchSeen
        let cellT = null; let cd = 1e9
        for (let y = LOFT_Y1 + 1; y <= 14; y++) {
            for (let x = 1; x < W - 1; x++) {
                const i = y * W + x
                if (seen.has(i) || !walkable(g, x, y, false) || burningAt(g, x, y)) continue
                const d = Math.abs(f.x - x) + Math.abs(f.y - y)
                if (d < cd) { cd = d; cellT = { x, y } }
            }
        }
        if (cellT) drive(stepToward(g, f.x, f.y, cellT.x, cellT.y, false))
        return pad
    }
    if (target.x === f.x && target.y === f.y) { pad.b = true; return pad }
    drive(stepToward(g, f.x, f.y, target.x, target.y, target.loft && g.ladder > 0.9))
    return pad
}

function loftGateX(g) {
    // the climbable loft column nearest the loft work: a victim first, else a
    // burning loft cell. Pillar lines are no-go — the deck is WALL there, and
    // the base must leave the gate walkable for whoever climbs. #2178: walkable
    // means BOTH sides of the loft line — a column whose ground cell (LOFT_Y1+1)
    // is pillar seals the deck even when the deck row itself is open, and the
    // autopilot marching the base there freezes the whole shift.
    const openCol = (x) => {
        if (x < 1 || x > W - 2) return false
        for (const y of [LOFT_Y1, LOFT_Y1 + 1]) {
            const i = y * W + x
            const t = g.tile[i]
            if (t === WALL || t === OUT) return false
            if (g.cell[i] && g.cell[i].gone) return false
        }
        return true
    }
    const nearestOpen = (x0) => {
        if (openCol(x0)) return x0
        for (let k = 1; k < W; k++) {
            if (openCol(x0 - k)) return x0 - k
            if (openCol(x0 + k)) return x0 + k
        }
        return null
    }
    let best = null; let bestD = 1e9
    const consider = (x) => {
        const x1 = nearestOpen(x)
        if (x1 === null) return
        const d = Math.abs(g.crew[1].x - x1)
        if (d < bestD) { bestD = d; best = x1 }
    }
    for (const v of g.victims) if (v.loft && v.state !== 'rescued' && v.state !== 'lost') consider(v.x)
    if (best === null) {
        for (let i = 0; i < W * H; i++) {
            const c = g.cell[i]
            if (!c || (!c.burning && c.heat < 30) || c.gone) continue
            const y = (i / W) | 0
            if (!inLoft(y)) continue
            consider(i % W)
        }
    }
    return best
}

function cpuLadder(g) {
    const pad = {}
    // the radio drives this seat: a human shout outranks the autopilot
    if (g.voiceLadder && g.voiceLadder.t > 0) {
        if (g.voiceLadder.dir === 'down') pad.b = true
        else pad.a = true // 'up' and 'brace' both hold U (raise and brace)
        return pad
    }
    const f = g.crew[2]
    const loftNeed = g.victims.some((v) => v.loft && v.state !== 'rescued' && v.state !== 'lost')
    let loftFire = false
    for (let i = 0; i < W * H; i++) {
        const c = g.cell[i]
        if (c && c.burning && inLoft((i / W) | 0)) { loftFire = true; break }
    }
    const someoneInLoft = g.crew.some((f) => inLoft(f.y))
    const waitingAtBase = g.crew[1].y === LOFT_Y1 + 1 && Math.abs(g.crew[1].x - g.ladderX) <= 1 && loftNeed
    // a burning loft cell is a ladder need too: the bucket brigade (#1424)
    const need = loftNeed || loftFire || someoneInLoft || waitingAtBase
    if (need) {
        pad.a = true // hold to raise; at full height under a gale this is the brace
        // base walk (#1424): march the base under the loft work — the follow
        // law in step() carries the column, and it holds while anyone is up.
        if (!someoneInLoft) {
            const gx = loftGateX(g)
            if (gx !== null) {
                if (gx < f.x) pad.left = true
                else if (gx > f.x) pad.right = true
            }
        }
    } else if (g.ladder > 0) pad.b = true
    return pad
}

// --- the step --------------------------------------------------------------

export function step(g, pad, pads) {
    if (g.done) return g
    g.tick++
    spreadAndBurn(g)
    doWind(g)
    advectSmoke(g)
    // ladder physics: gales try to slip a raised, unbraced ladder with a climber
    if (g.wind.gust === 2 && g.ladder > 0.9 && !g.braceHeld) {
        g.slipT++
        if (g.slipT > 150) {
            g.ladder = 0; g.slipT = 0
            g.message = 'LADDER SLIPPED - BRACE IT!'
            g.messageT = 120
            const rf = g.crew[1]
            if (inLoft(rf.y)) { rf.y = LOFT_Y1 + 1; rf.fy = rf.y; rf.knocks++ }
            const cv = g.victims.find((v) => v.state === 'carried')
            if (cv) { /* carried victim falls with the rescuer — handled by hole/ground logic next tick */ }
        }
    } else g.slipT = 0
    // victims found when a light touches them
    for (const v of g.victims) {
        v.wave = (v.wave + 1) % 60
        // a light finds a victim; the loft window finds loft victims once the
        // stick is up — the ladder seat is the one who can see them (the split)
        if (v.state === 'hidden' && (lightAt(g, v.x, v.y, 0) > 0.5 || (v.loft && g.ladder > 0.9))) v.state = 'found'
    }
    for (const f of g.crew) {
        const p = seatPad(pad, pads, f.seat)
        const human = g.sources[f.seat - 1] === 'human'
        const driven = human ? p : f.seat === 1 ? cpuHose(g) : f.seat === 2 ? cpuRescue(g) : cpuLadder(g)
        moveCrew(g, f, driven)
        crewA(g, f, driven)
    }
    // the mobile ladder's follow law (#1424): seat 3's x IS the base column
    // while the loft line is clear; the base holds while anyone is up (a base
    // pulled out from under a climber would strand them).
    if (!g.crew.some((f) => inLoft(f.y))) g.ladderX = g.crew[2].x
    autoCarry(g); autoDrop(g)
    for (const f of g.crew) if (f.carrying) { f.carrying.x = f.x; f.carrying.y = f.y }
    const rf = g.crew[1]
    if (!isDown(g, rf)) g.searchSeen.add(rf.y * W + rf.x)
    g.flares = g.flares.filter((fl) => --fl.t > 0)
    g.drops = g.drops.filter((d) => --d.t > 0)
    if (g.sweep && !--g.sweep.t) g.sweep = null
    if (g.voiceLadder && !--g.voiceLadder.t) g.voiceLadder = null
    g.radioHoldT = Math.max(0, g.radioHoldT - 1)
    g.radioDenyT = Math.max(0, g.radioDenyT - 1)
    // #2989 — name the tank's downward crossings for the hand on the pump:
    // LOW when the arc loses its reach (TANK_LOW), DRY when the stream dies.
    // CPU seats know their own business (they refill at the hydrant) and a
    // seated WATCH drives nothing, so the stamp belongs to a human seat 1.
    // Refills are silent — the hydrant is never nagged — and re-crossing down
    // names itself again, so every fall is spoken once.
    const hoseStage = g.crew[0].tank <= 0 ? 2 : g.crew[0].tank <= TANK_LOW ? 1 : 0
    if (hoseStage > g.tankStage && g.sources[0] === 'human') {
        g.message = hoseStage === 2 ? 'TANK EMPTY - NO REACH' : 'TANK LOW - REFILL AT THE HYDRANT'
        g.messageT = 120
    }
    g.tankStage = hoseStage
    // #2994 — a new voice named once per lost: the first time a hidden victim
    // falls within one carried call of a human seat, the house says someone is
    // close. One naming per victim (the repeated locating cry is the audio
    // cadence, not message spam); cpu seats neither hear it nor spend the
    // naming, so the voice still lands if a human seat arrives later. Hash-
    // invisible like battery and sweep — the replay stays exact.
    for (let s = 1; s <= 3; s++) {
        if (g.sources[s - 1] !== 'human') continue
        const c = cryAt(g, s)
        if (c && !c.victim.cried) {
            c.victim.cried = true
            g.message = 'SOMEONE\'S IN THERE - LISTEN'; g.messageT = 120
            break
        }
    }
    g.messageT = Math.max(0, g.messageT - 1)
    g.score = g.rescued * 1000 + g.doused * 10 + (g.done && g.win ? Math.floor((CLOCK - g.tick) / 10) : 0)
    const unresolved = g.victims.filter((v) => v.state !== 'rescued' && v.state !== 'lost').length
    if (unresolved === 0) { g.done = true; g.win = g.rescued > 0 }
    if (g.tick >= CLOCK) { g.done = true; g.win = false; g.message = 'THE STRUCTURE CLOCK RAN OUT' }
    return g
}

// --- the radio (#1361) -------------------------------------------------------
// External input like the pads: the shell (mic) or the harness calls this with
// a parsed intent; it never reads the rng, so determinism holds.
//
// A spot call is a FLASHLIGHT SWEEP, not a cheat: it lights one side through
// the same lightAt rule that finds victims and draws the darkness, and it
// costs the hose seat's battery (15 — light is fuel, the flare's law). A shout
// about a corner the sweep cannot light delivers nothing but the echo.
// Ladder and hold calls drive the CPU seats through their pads; against a
// human seat they are an echo only — a human seat answers only to pads.
export const SWEEP_TICKS = 120
export const SWEEP_COST = 15
export const VOICE_DRIVE_TICKS = 90
export const DENY_ECHO_TICKS = 120 // the refusal's own echo (the message's length)

export function applyRadio(g, intent) {
    if (!g || g.done || !intent) return { ok: false, why: intent ? 'GAME OVER' : 'NO CALL', msg: '' }
    if (intent.kind === 'spot') {
        if (g.crew[0].battery < SWEEP_COST) {
            g.message = 'RADIO: LIGHT DEAD — NO BATTERY'; g.messageT = 120
            // #2985: the refusal lives in the state, not just the message — the
            // featurizer's radioDeny lane mirrors sweepLeft so a seat learning
            // to shout can see its shout FAILED. Hash-invisible like battery
            // and sweep (stateHash mixes neither), so the replay stays exact.
            g.radioDenyT = DENY_ECHO_TICKS
            return { ok: false, why: 'LIGHT DEAD', msg: g.message }
        }
        g.crew[0].battery -= SWEEP_COST
        g.sweep = { side: intent.side || 'all', t: SWEEP_TICKS }
        g.message = `RADIO: VICTIM ${intent.side === 'all' ? 'SPOTTED' : intent.side.toUpperCase()}`
        g.messageT = 120
        return { ok: true, side: intent.side || 'all', msg: g.message }
    }
    if (intent.kind === 'ladder') {
        const cpu = g.sources[2] !== 'human'
        g.voiceLadder = cpu ? { dir: intent.dir, t: VOICE_DRIVE_TICKS } : null
        g.message = `RADIO: LADDER ${intent.dir.toUpperCase()}${cpu ? '' : ' (SEAT 3)'}`
        g.messageT = 120
        return { ok: true, dir: intent.dir, drove: cpu, msg: g.message }
    }
    if (intent.kind === 'hold') {
        const cpu = g.sources[1] !== 'human'
        if (cpu) g.radioHoldT = VOICE_DRIVE_TICKS
        g.message = `RADIO: HOLD${cpu ? '' : ' (SEAT 2)'}`
        g.messageT = 120
        return { ok: true, drove: cpu, msg: g.message }
    }
    return { ok: false, why: 'NO CALL', msg: '' }
}

// --- state/hash for the harness ---------------------------------------------

export function stateHash(g) {
    let h = 0x811c9dc5
    const mix = (v) => { h ^= v | 0; h = Math.imul(h, 0x019d4d) >>> 0 }
    for (let i = 0; i < W * H; i += 1) {
        const c = g.cell[i]
        if (c) mix((c.burning ? 128 : 0) | (c.gone ? 64 : 0) | ((c.heat / 4) | 0))
        else mix(g.tile[i])
    }
    for (const f of g.crew) { mix(f.x); mix(f.y); mix(f.face); mix(f.knocks); mix((f.tank / 4) | 0) }
    for (const v of g.victims) { mix(v.x); mix(v.y); mix(v.state.length) }
    for (let i = 0; i < W * H; i += 7) mix((g.smoke[i] * 200) | 0) // coarse smoke field rides the hash
    mix(g.ladder * 50); mix(g.ladderX); mix(g.wind.dir + 4); mix(g.wind.gust); mix(g.tick); mix(g.rescued); mix(g.lost)
    return h >>> 0
}

export function state(g) {
    return {
        tick: g.tick, score: g.score, done: g.done, win: g.win, seed: g.seed,
        players: g.sources.filter((s) => s === 'human').length,
        rescued: g.rescued, lost: g.lost, doused: g.doused, collapses: g.collapses,
        wind: { dir: g.wind.dir, gust: g.wind.gust }, ladder: Math.round(g.ladder * 100) / 100, ladderX: g.ladderX,
        sweep: g.sweep ? g.sweep.side : null,
        tank: Math.round(g.crew[0].tank), battery: Math.round(g.crew[0].battery),
        hash: stateHash(g),
    }
}
