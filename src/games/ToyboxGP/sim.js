// TOYBOX GP — the pure simulation. No DOM, no React: everything the rules
// need lives here so `scripts/toyboxcheck.mjs` can audit it in Node.
//
// The laws (the spec, to the bar of the classic in the title):
//   - top-down toy cars on a tiny track built from household things — the
//     roster is DATA (TRACKS): the kitchen-table circuit of slice 1 and the
//     bathroom of slice 2 (#7425); walls are the provable corridor edge on
//     every circuit (the table's clutter / the tub and its fixtures)
//   - turbo pickups: one bolt on the circuit; the boost is a pinned window
//     (TURBO_TICKS) and the bolt returns on a pinned clock (TURBO_RESPAWN)
//   - lap countdown: the clock runs only for YOU and resets only at the line;
//     let it die and the race is over
//   - bumping: cars trade impulses; the walls bite first
//   - 3…2…1…GO!: the countdown locks the grid (COUNT_TICKS)
//   - CPU rivals are the default (Jon's multiplayer rule); the rival's line
//     is a deterministic pure-pursuit drive, moods picked by the seed
//
// The proof (harness): corridor containment every tick, the racing line is a
// pure function of state, turbo timing is pinned to the tick, the countdown
// events land on their ticks, and an idle driver is eliminated by the clock.

export const W = 320
export const H = 200
export const FIXED_DT = 1000 / 60

// ---------------------------------------------------------------- the tracks
// Control points per circuit (clockwise from the start/finish straight).
// Catmull-Rom smoothed, then resampled to uniform ~6px spacing so one sample
// index == a fixed arc length: progress, laps and the AI's lookahead are all
// integer-index arithmetic. Slice 2 (#7425): the circuit is DATA — every law
// below reads the track the race was made on, never a global.
const KITCHEN_CTRL = [
    [58, 76], [150, 60], [238, 66], [284, 96], [268, 134],
    [206, 148], [158, 128], [110, 142], [64, 150], [40, 118], [42, 92],
]
// The bathroom: a tile floor around the tub — long straights, a sweeping
// right U, a left kink over the drain line; the infield is left to the
// bathtub (the art draws it there, clear of every corridor).
const BATH_CTRL = [
    [64, 168], [156, 174], [240, 166], [282, 138], [286, 104],
    [252, 80], [196, 74], [140, 86], [88, 74], [44, 88],
    [34, 124], [44, 154],
]

function cr2(p0, p1, p2, p3, t) {
    const t2 = t * t, t3 = t2 * t
    return {
        x: 0.5 * ((2 * p1.x) + (-p0.x + p2.x) * t + (2 * p0.x - 5 * p1.x + 4 * p2.x - p3.x) * t2 + (-p0.x + 3 * p1.x - 3 * p2.x + p3.x) * t3),
        y: 0.5 * ((2 * p1.y) + (-p0.y + p2.y) * t + (2 * p0.y - 5 * p1.y + 4 * p2.y - p3.y) * t2 + (-p0.y + 3 * p1.y - 3 * p2.y + p3.y) * t3),
    }
}

function buildTrack(ctrl) {
    const n = ctrl.length
    const cp = ctrl.map((c) => ({ x: c[0], y: c[1] }))
    const raw = []
    for (let i = 0; i < n; i++) {
        const p0 = cp[(i + n - 1) % n], p1 = cp[i], p2 = cp[(i + 1) % n], p3 = cp[(i + 2) % n]
        for (let j = 0; j < 20; j++) raw.push(cr2(p0, p1, p2, p3, j / 20))
    }
    // cumulative arc length around the closed loop
    let L = 0
    const cum = [0]
    for (let i = 1; i <= raw.length; i++) {
        const a = raw[i - 1], b = raw[i % raw.length]
        L += Math.hypot(b.x - a.x, b.y - a.y)
        cum.push(L)
    }
    const N = Math.max(96, Math.round(L / 6))
    const spacing = L / N
    const pts = []
    let seg = 0
    for (let i = 0; i < N; i++) {
        const target = i * spacing
        while (seg < raw.length - 1 && cum[seg + 1] < target) seg++
        const a = raw[seg % raw.length], b = raw[(seg + 1) % raw.length]
        const span = cum[seg + 1] - cum[seg]
        const t = span > 0 ? (target - cum[seg]) / span : 0
        pts.push({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t, hdg: 0 })
    }
    for (let i = 0; i < N; i++) {
        const a = pts[(i + N - 1) % N], b = pts[(i + 1) % N]
        pts[i].hdg = Math.atan2(b.y - a.y, b.x - a.x)
    }
    return { pts, N, spacing, L }
}

// The circuit roster: slice 2 (#7425) adds the bathroom. `id` keys the art
// (art.js LOOKS), `name` is the select screen's copy.
const TRACK_DEFS = [
    { id: 'kitchen', name: 'KITCHEN TABLE', ctrl: KITCHEN_CTRL },
    { id: 'bathroom', name: 'BATHROOM', ctrl: BATH_CTRL },
]
export const TRACKS = TRACK_DEFS.map((d) => ({ ...d, ...buildTrack(d.ctrl) }))
export const TRACK = TRACKS[0]   // the kitchen circuit — the default the
                                 // slice-1 audits know, and the trackDist fallback
export const HALF_W = 20        // corridor half-width: the provable wall
export const CAR_R = 5          // car radius against the wall

// ---------------------------------------------------------------- the laws
export const LAPS = 3
export const LAP_TIME = 10 * 60     // the countdown, in ticks (10s per lap);
                                    // tight enough that an idle driver dies
                                    // by the clock before the rival finishes
export const COUNT_TICKS = 180      // 3…2…1…GO! (3s, grid locked)
export const TURBO_TICKS = 90       // the boost window, pinned (1.5s)
export const TURBO_RESPAWN = 600    // the bolt returns, pinned (10s)
export const TURBO_R = 9            // grab radius

const ACC = 0.085
const TURBO_ACC = 0.13
const BRAKE = 0.13
const REV_ACC = 0.045
const REV_MAX = 0.9
const FWD_FRIC = 0.992
const LAT_GRIP = 0.80               // tile grip: lateral speed killed per tick
const DRIFT_GRIP = 0.945            // holding A: the tile lets go
const MAXV = 2.5
const TURBO_MAXV = 3.6
const TURN = 0.058
const TURN_DRIFT = 1.45
const BUMP_DIST = 11
const BUMP_E = 0.42

export const SCORE_LAP = 1000
export const SCORE_TURBO = 100
export const SCORE_WIN = 3000

// CPU moods — the seed picks the rival's line (lookahead, braking point,
// drift point). Pure function of the seed: the same seed always races the
// same rival.
const MOODS = [
    { look: 7, brake: 0.30, driftAt: 0.44 },
    { look: 6, brake: 0.24, driftAt: 0.36 },
    { look: 8, brake: 0.36, driftAt: 0.50 },
]
export const PLAYER_MOOD = { look: 7, brake: 0.27, driftAt: 0.38 }

// ---------------------------------------------------------------- geometry
// Nearest point on the centerline. `hint` is the last sample index (the cars
// move ~1 sample per tick, so a window search is exact; a full rescan is the
// safety net when a car is flung far from its hint). `track` defaults to the
// kitchen circuit so the slice-1 audits keep their 3-arg calls; every in-sim
// caller passes the race's own track. Returns distance, the nearest sample
// index, the closest point and the outward normal.
export function trackDist(x, y, hint = -1, track = TRACK) {
    const { pts, N } = track
    let best = Infinity, bi = 0
    const scan = (from, to) => {
        for (let i = from; i <= to; i++) {
            const idx = ((i % N) + N) % N
            const p = pts[idx]
            const d = (x - p.x) * (x - p.x) + (y - p.y) * (y - p.y)
            if (d < best) { best = d; bi = idx }
        }
    }
    if (hint >= 0) {
        scan(hint - 12, hint + 12)
        if (Math.sqrt(best) > HALF_W + 26) { best = Infinity; scan(0, N - 1) }
    } else {
        scan(0, N - 1)
    }
    best = Math.sqrt(best)
    // refine: project onto the two segments touching the nearest sample
    let cd = best, cx = pts[bi].x, cy = pts[bi].y
    for (const j of [bi - 1, bi]) {
        const a = pts[((j % N) + N) % N]
        const b = pts[(((j + 1) % N) + N) % N]
        const dx = b.x - a.x, dy = b.y - a.y
        const L2 = dx * dx + dy * dy
        let t = L2 > 0 ? ((x - a.x) * dx + (y - a.y) * dy) / L2 : 0
        t = Math.max(0, Math.min(1, t))
        const px = a.x + dx * t, py = a.y + dy * t
        const d = Math.hypot(x - px, y - py)
        if (d < cd) { cd = d; cx = px; cy = py }
    }
    const nx = cd > 1e-9 ? (x - cx) / cd : 0
    const ny = cd > 1e-9 ? (y - cy) / cd : -1
    return { d: cd, idx: bi, cx, cy, nx, ny }
}

// ---------------------------------------------------------------- the cars
function gridCar(slot, track = TRACK) {
    // slot 0 (player) starts on the pole, 4 samples behind the line;
    // slot 1 (rival) behind and to the other side
    const idx = (track.N - 4 - slot * 4 + track.N) % track.N
    const lat = slot === 0 ? -5 : 5
    const p = track.pts[idx]
    const lx = Math.sin(p.hdg), ly = -Math.cos(p.hdg)
    return {
        x: p.x + lx * lat, y: p.y + ly * lat, hdg: p.hdg,
        vx: 0, vy: 0,
        prog: idx - track.N, lastIdx: idx, laps: 0,
        turboTicks: 0, slide: 0, steer: 0, drift: false,
        wallT: 0, flashT: 0, stuckT: 0, reverseT: 0,
    }
}

export function makeGame(seed = 0, trackIdx = 0) {
    const s = seed >>> 0
    const track = TRACKS[((trackIdx % TRACKS.length) + TRACKS.length) % TRACKS.length]
    const ti = Math.floor(0.45 * track.N)   // the bolt: 45% around the lap
    const tp = track.pts[ti]
    return {
        seed: s, trackIdx: TRACKS.indexOf(track), track, tick: 0, phase: 'count', count: COUNT_TICKS, clock: LAP_TIME,
        score: 0, turbos: 0, place: 1, end: null,
        mood: MOODS[s % MOODS.length],
        player: gridCar(0, track), rival: gridCar(1, track),
        turbo: { idx: ti, x: tp.x, y: tp.y, alive: true, respawn: 0 },
        events: [],
    }
}

function endRace(gs, reason) {
    if (gs.end) return
    gs.phase = 'over'
    const place = reason === 'win' ? 1 : (gs.place || (gs.player.prog >= gs.rival.prog ? 1 : 2))
    if (reason === 'win') gs.score += SCORE_WIN
    gs.end = { reason, tick: gs.tick, place }
    gs.events.push({ t: 'end', reason })
}

// Pure pursuit: aim at the centerline `mood.look` samples ahead, ease off
// when the aim swings wide, drift when it swings wider. A pure function of
// state — the racing line is deterministic, which is half the proof.
export function pursuit(gs, car, mood) {
    const ti = (car.lastIdx + mood.look) % gs.track.N
    const t = gs.track.pts[ti]
    const want = Math.atan2(t.y - car.y, t.x - car.x)
    const diff = Math.atan2(Math.sin(want - car.hdg), Math.cos(want - car.hdg))
    const speed = Math.hypot(car.vx, car.vy)
    const ad = Math.abs(diff)
    return {
        up: !(ad > mood.brake && speed > 1.45),
        down: ad > mood.brake + 0.3 && speed > 2.0,
        left: diff < -0.055,
        right: diff > 0.055,
        a: ad > mood.driftAt && speed > 1.6,
    }
}

function rivalInput(gs, car, mood) {
    return pursuit(gs, car, mood)
}

// Wall law: the corridor edge is the wall. Push back inside, kill the outward
// velocity (a little bounce), scrub speed. A real hit (outward speed above
// the chatter threshold) reports a scrape; sliding along counts for nothing.
function wallResolve(gs, car, report) {
    const q = trackDist(car.x, car.y, car.lastIdx, gs.track)
    const lim = HALF_W - CAR_R
    if (q.d > lim) {
        const push = q.d - lim
        car.x -= q.nx * push
        car.y -= q.ny * push
        const vn = car.vx * q.nx + car.vy * q.ny
        if (vn > 0) {
            car.vx -= q.nx * vn * 1.3
            car.vy -= q.ny * vn * 1.3
            if (report && vn > 0.55) {
                gs.events.push({ t: 'scrape', v: vn, x: car.x, y: car.y })
                car.wallT = 4
            }
        }
        car.vx *= 0.9
        car.vy *= 0.9
    }
    if (car.wallT > 0) car.wallT--
}

// Position-only settle after a bump shoved a car over the line (no event,
// no scrub): the containment audit stays tight.
function settleWalls(gs, car) {
    const q = trackDist(car.x, car.y, car.lastIdx, gs.track)
    const lim = HALF_W - CAR_R
    if (q.d > lim) {
        car.x -= q.nx * (q.d - lim)
        car.y -= q.ny * (q.d - lim)
        const vn = car.vx * q.nx + car.vy * q.ny
        if (vn > 0) { car.vx -= q.nx * vn; car.vy -= q.ny * vn }
    }
}

function onLap(gs, car) {
    if (car === gs.player) {
        gs.score += SCORE_LAP
        gs.clock = LAP_TIME            // the countdown resets ONLY at the line
        gs.events.push({ t: 'lap', lap: car.laps })
        if (car.laps >= LAPS) endRace(gs, 'win')
    } else {
        gs.events.push({ t: 'rlap', lap: car.laps })
        if (car.laps >= LAPS) endRace(gs, 'rival')
    }
}

function driveCar(gs, car, inp) {
    if (car.turboTicks > 0) car.turboTicks--
    const turbo = car.turboTicks > 0

    // steering — no spinning in place: the turn rate scales with speed
    const speed = Math.hypot(car.vx, car.vy)
    const sf = Math.min(1, Math.max(0.32, speed / 1.15))
    const drift = !!inp.a
    let turn = 0
    if (inp.left) turn -= 1
    if (inp.right) turn += 1
    car.steer = turn
    car.hdg += turn * TURN * sf * (drift ? TURN_DRIFT : 1)

    // unstick: nose planted against a wall for ~2s? back out, briefly
    if (car.reverseT > 0) {
        car.reverseT--
        inp = { up: false, down: true, left: turn > 0, right: turn < 0, a: false }
    } else if (speed < 0.18) {
        car.stuckT++
        if (car.stuckT > 110) { car.reverseT = 36; car.stuckT = 0 }
    } else {
        car.stuckT = 0
    }

    // forces in the car's frame: forward + lateral, grip eats the lateral
    const fx = Math.cos(car.hdg), fy = Math.sin(car.hdg)
    const lx = Math.sin(car.hdg), ly = -Math.cos(car.hdg)
    let vf = car.vx * fx + car.vy * fy
    let vl = car.vx * lx + car.vy * ly
    const maxV = turbo ? TURBO_MAXV : MAXV
    if (inp.up) vf += turbo ? TURBO_ACC : ACC
    if (inp.down) {
        if (vf > 0.25) vf -= BRAKE
        else vf = Math.max(vf - REV_ACC, -REV_MAX)
    }
    vf *= FWD_FRIC
    vl *= drift ? DRIFT_GRIP : LAT_GRIP
    if (vf > maxV) vf = maxV
    car.vx = fx * vf + lx * vl
    car.vy = fy * vf + ly * vl
    car.slide = Math.abs(vl)
    if (drift && !car.drift && speed > 1.2 && car.slide > 0.5) gs.events.push({ t: 'drift' })
    car.drift = drift

    // integrate, then the wall law
    car.x += car.vx
    car.y += car.vy
    wallResolve(gs, car, true)

    // progress: signed sample deltas, unwrapped — backing over the line
    // un-counts a lap, so the line cannot be farmed
    const q = trackDist(car.x, car.y, car.lastIdx, gs.track)
    let delta = q.idx - car.lastIdx
    if (delta > TRACK.N / 2) delta -= TRACK.N
    if (delta < -TRACK.N / 2) delta += TRACK.N
    car.lastIdx = q.idx
    car.prog += delta
    const fl = Math.max(0, Math.floor(car.prog / TRACK.N))
    if (fl > car.laps) { car.laps = fl; onLap(gs, car) }
    else if (fl < car.laps) car.laps = fl

    if (car.flashT > 0) car.flashT--
}

// Bumping: equal masses trade a normal impulse; the overlap splits; the walls
// settle whoever got shoved.
function bumpCars(gs) {
    const p = gs.player, r = gs.rival
    const dx = r.x - p.x, dy = r.y - p.y
    const d = Math.hypot(dx, dy)
    if (d >= BUMP_DIST || d < 1e-6) return
    const nx = dx / d, ny = dy / d
    const ov = (BUMP_DIST - d) / 2
    p.x -= nx * ov; p.y -= ny * ov
    r.x += nx * ov; r.y += ny * ov
    const rel = (r.vx - p.vx) * nx + (r.vy - p.vy) * ny
    if (rel < 0) {
        const j = -(1 + BUMP_E) * rel / 2
        p.vx -= j * nx; p.vy -= j * ny
        r.vx += j * nx; r.vy += j * ny
        p.vx *= 0.94; p.vy *= 0.94
        r.vx *= 0.94; r.vy *= 0.94
        p.flashT = 4; r.flashT = 4
        gs.events.push({ t: 'bump', v: -rel, x: (p.x + r.x) / 2, y: (p.y + r.y) / 2 })
    }
    settleWalls(gs, p)
    settleWalls(gs, r)
}

// The bolt: one on the circuit, grabbed by whoever touches it first; the
// boost and the return are both pinned clocks.
function turboCheck(gs) {
    const t = gs.turbo
    if (!t.alive) {
        t.respawn--
        if (t.respawn <= 0) { t.alive = true; gs.events.push({ t: 'turboBack' }) }
        return
    }
    for (const car of [gs.player, gs.rival]) {
        if (Math.hypot(car.x - t.x, car.y - t.y) < TURBO_R) {
            t.alive = false
            t.respawn = TURBO_RESPAWN
            car.turboTicks = TURBO_TICKS
            gs.events.push({ t: 'turbo', who: car === gs.player ? 'player' : 'rival', x: t.x, y: t.y })
            if (car === gs.player) { gs.turbos++; gs.score += SCORE_TURBO }
            break
        }
    }
}

export function step(gs, input = {}) {
    if (gs.end) return gs
    gs.tick++

    if (gs.phase === 'count') {
        // 3…2…1…GO! — the grid is locked; the beeps land on pinned ticks
        if (gs.count === COUNT_TICKS) gs.events.push({ t: 'count', n: 3 })
        else if (gs.count === 120) gs.events.push({ t: 'count', n: 2 })
        else if (gs.count === 60) gs.events.push({ t: 'count', n: 1 })
        gs.count--
        if (gs.count <= 0) { gs.phase = 'race'; gs.clock = LAP_TIME; gs.events.push({ t: 'go' }) }
        return gs
    }
    if (gs.phase !== 'race') return gs

    gs.clock--
    driveCar(gs, gs.player, {
        up: !!input.up, down: !!input.down,
        left: !!input.left, right: !!input.right, a: !!input.a,
    })
    if (gs.end) return gs
    driveCar(gs, gs.rival, rivalInput(gs, gs.rival, gs.mood))
    if (gs.end) return gs
    bumpCars(gs)
    turboCheck(gs)
    gs.place = gs.player.prog >= gs.rival.prog ? 1 : 2
    if (gs.clock <= 0) endRace(gs, 'clock')
    return gs
}

// ---------------------------------------------------------------- the hash
export function stateHash(gs) {
    let h = 2166136261
    const put = (v) => { h ^= Math.round((v || 0) * 100); h = Math.imul(h, 16777619) }
    put(gs.seed)
    put(gs.trackIdx || 0)
    put(gs.tick)
    put(gs.phase === 'count' ? 1 : gs.phase === 'race' ? 2 : 3)
    put(gs.clock); put(gs.count); put(gs.score); put(gs.turbos); put(gs.place)
    for (const c of [gs.player, gs.rival]) {
        put(c.x); put(c.y); put(c.hdg); put(c.vx); put(c.vy)
        put(c.prog); put(c.laps); put(c.turboTicks); put(c.slide); put(c.steer)
        put(c.drift ? 1 : 0); put(c.wallT); put(c.flashT)
    }
    put(gs.turbo.alive ? 1 : 0); put(gs.turbo.respawn)
    put(gs.end ? gs.end.reason.length * 31 + gs.end.place : 0)
    return h >>> 0
}