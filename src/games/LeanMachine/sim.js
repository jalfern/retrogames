// LEAN MACHINE — the pure, audited simulation (#7424, slice 1).
// Deterministic: every random the sim consumes comes from the seed, and the
// state is JSON-copyable. The laws (the issue body is the spec): the lean IS
// the steering — lean angle drives lateral travel and the sprite banks with
// it; throttle/brake; traffic is a pinned, deterministic schedule — and a
// slice of it rides the WRONG WAY, cars coming AT you (#7486, oncoming
// traffic); checkpoint gates extend the countdown; the clock at zero ends the
// run. Stages ride the ramp — every 600 segments the traffic re-pins denser
// and faster AND the road re-cuts with the stage's own curve personality
// (#7486 gap 1). The strip also carries the HILLS (#7486): an elevation
// channel — crests hide the road beyond them, dips compress the rider — the
// read, not a new economy. All content ours — our rider, our road, our gates.
// Verify with `npm run leanmachinecheck` (Node, no browser).

export const W = 640
export const H = 360
export const FIXED_DT = 1000 / 60
const DT = 1 / 60

// ---- the road: a seeded curve strip, the same every run ------------------
export const SEG_LEN = 200 // world units per segment
export const SEGS = 1200 // the loop is 1200 segments
export const LOOP = SEGS * SEG_LEN // 240000 world units per lap
const CURVE_MAX = 4

// ---- the bike ------------------------------------------------------------
export const MAX_SPEED = 6000 // world units per second, wide open
const ACCEL = 2600
const BRAKE = 5200
const COAST = 900
const OFFROAD_MAX = 1400
const OFFROAD_DRAG = 3800
const LEAN_IN = 3.2 // lean per second while leaning into a hold
const LEAN_OUT = 4.2 // lean per second while settling back
const TURN = 1.7 // road-widths per second at full lean, full speed
const CENTRIFUGAL = 0.3 // outward push per curve unit at full speed

// ---- traffic: a pinned schedule ------------------------------------------
export const CAR_COUNT = 24
const CAR_SPEED_MIN = 2200
const CAR_SPEED_MAX = 3800
const LANES = [-0.62, -0.22, 0.22, 0.62]
const HIT_DZ = 260 // world units of overlap that counts as contact
const HIT_DX = 0.3 // road-widths of lateral overlap that counts as contact

// ---- the wrong-way lane (#7486, oncoming traffic) ---------------------------
// The original's two-way weave: a slice of the pinned schedule rides the loop
// BACKWARDS — cars coming AT you on the wrong side. The slice is a law of the
// schedule, not a draw (every fifth car, from index 2): the rng stream is
// untouched, so the pinned cars stay verbatim, and the rhythm is learnable.
// The wrong-way band is slower than the with-flow band — the closing speed is
// already head-on (you + it), and the eight-seed winnable proof arbitrates
// every knob below.
const ONCOMING_EVERY = 5
const ONCOMING_START = 2
const ONCOMING_SPEED_MIN = 1600
const ONCOMING_SPEED_MAX = 2800
const ONCOMING_SEE = 4600 // the autopilot reads wrong-way cars from here — a head-on has no rear-end margin

// ---- the clock and the gates ----------------------------------------------
export const TIME_START = 30 // seconds on the clock at the start
export const GATE_BONUS = 12 // seconds a gate adds
export const GATE_SEGS = [300, 650, 1000] // gate positions, in segments

// ---- the stages: the ramp is the race ---------------------------------------
export const STAGE_SEGS = 600 // a stage hop every 600 segments
export const STAGE_LEN = STAGE_SEGS * SEG_LEN // 120000 world units per stage
const STAGE_DENSITY = 8 // cars added per stage
const STAGE_DENSITY_CAP = 40
const STAGE_SPEED_SHIFT = 200 // u/s added to the traffic band per stage
const STAGE_SPEED_SHIFT_CAP = 600

// ---- the crash -------------------------------------------------------------
export const CRASH_SPEED = 600 // what contact costs you
export const CRASH_INVULN = 90 // ticks of mercy after a crash

// ---- the gearbox: the engine note's load layer (#7486 gap 2) ----------------
export const GEARS = 4 // the box has four gears
const GEAR_SPAN = MAX_SPEED / GEARS // world units of speed per gear band
const REV_UP = 0.94 // upshift past this rev fraction — and only ON throttle
const REV_DOWN = 0.22 // downshift below this rev fraction, only OFF throttle
const OVERRUN_SPEED = 2100 // coasting above this speed crackles off throttle
export const WIPE_TICKS = 48 // the wipeout: tumble + recovery beat (#7486 gap 2)
const WIPE_LEAN = 0.82 // mid-tumble the bars are refused — lean only bleeds off

function mulberry32(a) {
    return function () {
        a |= 0; a = (a + 0x6D2B79F5) | 0
        let t = Math.imul(a ^ (a >>> 15), 1 | a)
        t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296
    }
}

const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v)

// The curve strip: straight runs broken by eased curve runs, so the road
// never kinks. The strip is a loop — the tail is forced straight so the wrap
// seam is clean. Stage 1 is the slice-1 road VERBATIM (the pinned rng path —
// the attract run and the winnable proof ride it); every later stage re-cuts
// the strip with its own curve personality (#7486 gap 1, the second road):
// the rng is salted per stage the same way `makeCars` salts it, and the
// straight/run/mag knobs come from a character cycled by stage. Same eased
// vocabulary, same 4-unit cap, same forced-straight seam — a new road, not a
// new physics.
const STAGE_CHARACTERS = [
    { straight: [8, 20], run: [24, 40], mag: [2, 3], weave: true }, // THE WEAVE — short alternating esses
    { straight: [30, 70], run: [44, 72], mag: [1, 2] }, // SWEEPERS — long gentle arcs
    { straight: [70, 130], run: [30, 50], mag: [1, 2] }, // THE LONG DARK — highway straights
    { straight: [10, 22], run: [14, 26], mag: [3, 4], weave: true }, // CHICANE — tight fast opposite pairs
]

export function makeRoad(seed, stage = 1) {
    const rng = stage === 1
        ? mulberry32(seed)
        : mulberry32((seed ^ (0x9E3779B9 + Math.imul(stage - 1, 0x85EBCA6B))) >>> 0)
    const curve = new Array(SEGS).fill(0)
    if (stage === 1) {
        let i = 0
        while (i < SEGS) {
            i += 18 + Math.floor(rng() * 40) // a straight (curve stays 0)
            if (i >= SEGS) break
            const dir = rng() < 0.5 ? -1 : 1
            const mag = 1 + Math.floor(rng() * CURVE_MAX)
            const len = 24 + Math.floor(rng() * 30)
            const ramp = Math.min(8, Math.floor(len / 3))
            for (let k = 0; k < len && i < SEGS; k++, i++) {
                let c = dir * mag
                if (k < ramp) c = dir * mag * (k / ramp)
                else if (k > len - 1 - ramp) c = dir * mag * ((len - 1 - k) / ramp)
                curve[i] = Math.round(c * 100) / 100
            }
        }
    } else {
        const ch = STAGE_CHARACTERS[(stage - 2) % STAGE_CHARACTERS.length]
        const ri = ([lo, hi]) => lo + Math.floor(rng() * (hi - lo + 1))
        let i = 0
        let dir = rng() < 0.5 ? -1 : 1
        while (i < SEGS) {
            i += ri(ch.straight) // a straight (curve stays 0)
            if (i >= SEGS) break
            if (ch.weave) dir = -dir // the weave alternates — every run fights the last
            else dir = rng() < 0.5 ? -1 : 1 // the others re-draw direction per run, like the original
            const mag = ri(ch.mag)
            const len = ri(ch.run)
            const ramp = Math.min(8, Math.floor(len / 3))
            for (let k = 0; k < len && i < SEGS; k++, i++) {
                let c = dir * mag
                if (k < ramp) c = dir * mag * (k / ramp)
                else if (k > len - 1 - ramp) c = dir * mag * ((len - 1 - k) / ramp)
                curve[i] = Math.round(c * 100) / 100
            }
        }
    }
    for (let k = SEGS - 16; k < SEGS; k++) curve[k] = 0 // clean wrap seam
    return curve
}

// ---- the hills: elevation in the strip (#7486, hills and crests) -------------
// The road was flat — curves only. The strip now carries a height channel:
// flat runs broken by eased humps (crest up, dip down), sin²-shaped so every
// hump lands at zero height AND zero slope — no kinks, no drift, and the seam
// zone stays flat like the curve strip's. The physics stays flat: this is the
// read (the jump-crest visibility, the compression in the dips), not a new
// economy. Stage 1 rides the base rhythm; later stages cycle the character
// knobs, salted the same way the road is (#7486 gap 1).
export const ELEV_CAP = 900 // the tallest hump the strip may carry, world units
const ELEV_SEAM = 16 // the wrap seam stays flat — no hump straddles it
const HILL_CHARACTERS = [
    { flat: [8, 18], len: [20, 34], amp: [220, 520], weave: true }, // THE WEAVE — quick crests and dips
    { flat: [26, 60], len: [40, 70], amp: [300, 650] }, // SWEEPERS — long rollers
    { flat: [50, 100], len: [44, 80], amp: [350, 800] }, // THE LONG DARK — rare big rollers
    { flat: [6, 16], len: [18, 30], amp: [260, 600], weave: true }, // CHICANE — tight opposite pairs
]

export function makeHills(seed, stage = 1) {
    const rng = stage === 1
        ? mulberry32(seed)
        : mulberry32((seed ^ (0x9E3779B9 + Math.imul(stage - 1, 0x85EBCA6B))) >>> 0)
    const elev = new Array(SEGS).fill(0)
    const ch = stage === 1
        ? { flat: [14, 34], len: [22, 44], amp: [240, 620], weave: false }
        : HILL_CHARACTERS[(stage - 2) % HILL_CHARACTERS.length]
    const ri = ([lo, hi]) => lo + Math.floor(rng() * (hi - lo + 1))
    let dir = rng() < 0.5 ? -1 : 1
    let i = 0
    while (i < SEGS - ELEV_SEAM) {
        i += ri(ch.flat) // a flat run
        if (i >= SEGS - ELEV_SEAM) break
        if (ch.weave) dir = -dir // the weave alternates — every hump fights the last
        else dir = rng() < 0.5 ? -1 : 1
        const len = ri(ch.len)
        if (i + len > SEGS - ELEV_SEAM) break // the seam zone stays flat
        const amp = ri(ch.amp) * dir
        for (let k = 0; k < len; k++) {
            const u = k / (len - 1)
            const shape = Math.sin(u * Math.PI) ** 2 // zero height AND zero slope at both ends
            elev[i + k] = Math.round(amp * shape)
        }
        i += len
    }
    for (let k = SEGS - ELEV_SEAM; k < SEGS; k++) elev[k] = 0 // clean wrap seam, forced
    return elev
}

// The pinned schedule, per stage: stage 1 is the slice-1 schedule verbatim
// (the stage salt is 0 at stage 1), later stages re-pin it denser and faster.
// The wrong-way slice is a law of the schedule, not a draw — no extra rng —
// so the pinned cars stay verbatim and only their DIRECTION is new (#7486).
function makeCars(seed, stage = 1) {
    const rng = mulberry32((seed ^ (0x9E3779B9 + Math.imul(stage - 1, 0x85EBCA6B))) >>> 0)
    const count = Math.min(CAR_COUNT + (stage - 1) * STAGE_DENSITY, STAGE_DENSITY_CAP)
    const shift = Math.min((stage - 1) * STAGE_SPEED_SHIFT, STAGE_SPEED_SHIFT_CAP)
    const cars = []
    for (let i = 0; i < count; i++) {
        const dist = Math.floor((i + 0.35 + rng() * 0.3) * (LOOP / count))
        const oncoming = i % ONCOMING_EVERY === ONCOMING_START
        cars.push({
            dist,
            x: LANES[Math.floor(rng() * 4)] + (rng() - 0.5) * 0.12,
            speed: oncoming
                ? ONCOMING_SPEED_MIN + Math.floor(rng() * (ONCOMING_SPEED_MAX - ONCOMING_SPEED_MIN))
                : CAR_SPEED_MIN + shift + Math.floor(rng() * (CAR_SPEED_MAX - CAR_SPEED_MIN)),
            kind: Math.floor(rng() * 3),
            oncoming,
            ahead: dist < LOOP / 2, // relZ(pos=0, dist) > 0
        })
    }
    return cars
}

export function makeGame({ seed = 1 } = {}) {
    return {
        seed: seed >>> 0,
        tick: 0,
        phase: 'play', // 'play' | 'over'
        done: false,
        pos: 0, // camera position on the loop, [0, LOOP)
        dist: 0, // total distance ridden (never wraps — score and gates read it)
        x: 0, // lateral offset in road-widths (|x| > 1 is off the tarmac)
        lean: 0, // -1 .. 1; the lean IS the steering
        speed: 0,
        timeLeft: TIME_START,
        checks: 0,
        score: 0,
        invuln: 0,
        wipe: 0, // the crash tumble timer (0 = back on the bars)
        stage: 1, // the ramp: stage = 1 + floor(dist / STAGE_LEN)
        gear: 1, // the box: 1..GEARS; the chug's note rides the revs, not speed
        revs: 0, // 0..1 — position inside the current gear's speed band
        shifts: 0, // total gear changes (the audio edge trigger)
        shiftDir: 0, // +1 up, -1 down — the last shift's direction
        notches: 0, // speed-bar notch crossings, either direction (the chime edge)
        overrun: false, // coasting above OVERRUN_SPEED: the crackle is live
        // juice timers (cosmetic; derived, never gameplay)
        gateFlash: 0,
        stageFlash: 0,
        shake: 0,
        blip: 0,
        curve: makeRoad(seed),
        elev: makeHills(seed), // the height channel — the read, not the economy (#7486)
        cars: makeCars(seed, 1),
        stats: { crashes: 0, overtimes: 0 },
    }
}

// Signed forward distance from the camera to a world position on the loop.
export function relZ(pos, dist) {
    let r = (dist - pos) % LOOP
    if (r < 0) r += LOOP
    return r > LOOP / 2 ? r - LOOP : r
}

export function curveAt(s) {
    return s.curve[Math.floor(s.pos / SEG_LEN) % SEGS]
}

// One fixed tick. `pad` = { left, right, up, down, a }.
export function step(s, pad) {
    if (s.phase !== 'play') return s
    s.tick++

    // -- the lean: input ramps it, release settles it back ------------------
    // (mid-wipeout the bars are refused: the lean only bleeds off)
    if (s.wipe > 0) {
        s.lean *= WIPE_LEAN
    } else {
        const target = (pad.right ? 1 : 0) - (pad.left ? 1 : 0)
        const rate = target === 0 ? LEAN_OUT : LEAN_IN
        s.lean += clamp(target - s.lean, -rate * DT, rate * DT)
    }

    // -- throttle / brake ----------------------------------------------------
    const sp0 = s.speed
    if (pad.up) s.speed += ACCEL * DT
    else if (pad.down) s.speed -= BRAKE * DT
    else s.speed -= COAST * DT
    if (Math.abs(s.x) > 1.05 && s.speed > OFFROAD_MAX) s.speed -= OFFROAD_DRAG * DT
    s.speed = clamp(s.speed, 0, MAX_SPEED)

    // -- the speed-bar notches: the gear-band edges at 1500/3000/4500 u/s -----
    // A notch is a band boundary, NOT a shift: an early climb past 1500 with
    // the revs still low crosses a notch without the box changing gear. Count
    // crossings in either direction; per-tick speed change is ~40 u/s, so at
    // most one boundary can move per tick.
    const notchesAbove = (v) => Math.min(3, Math.floor(v / GEAR_SPAN))
    s.notches += Math.abs(notchesAbove(s.speed) - notchesAbove(sp0))

    // -- the gearbox: the revs ride the gear band, the note follows the revs --
    // Upshift needs the throttle held; downshift needs it OFF. The two rules
    // together kill the oscillation: a downshift lands the revs near 1.0 and
    // only throttle would ever ask for the gear back.
    s.revs = clamp((s.speed - (s.gear - 1) * GEAR_SPAN) / GEAR_SPAN, 0, 1)
    if (pad.up && s.revs > REV_UP && s.gear < GEARS) {
        s.gear++
        s.shifts++
        s.shiftDir = 1
    } else if (!pad.up && s.revs < REV_DOWN && s.gear > 1) {
        s.gear--
        s.shifts++
        s.shiftDir = -1
    }
    s.overrun = !pad.up && !pad.down && s.speed > OVERRUN_SPEED

    // -- the lean IS the steering ---------------------------------------------
    // lateral travel is the lean angle times speed — a bike that is not
    // moving does not turn, and the road's curve shoves you outward.
    const grip = s.speed / MAX_SPEED
    s.x += s.lean * TURN * grip * DT
    s.x -= curveAt(s) * CENTRIFUGAL * grip * grip * DT
    s.x = clamp(s.x, -2.2, 2.2)

    // -- forward ----------------------------------------------------------------
    const prevDist = s.dist
    s.pos = (s.pos + s.speed * DT) % LOOP
    s.dist += s.speed * DT

    // -- the gates: crossing one extends the clock ------------------------------
    for (let gi = 0; gi < GATE_SEGS.length; gi++) {
        const g = GATE_SEGS[gi] * SEG_LEN
        if (Math.floor((s.dist - g) / LOOP) > Math.floor((prevDist - g) / LOOP)) {
            s.checks++
            s.timeLeft += GATE_BONUS
            s.gateFlash = 70
        }
    }

    // -- the stages: distance rides the ramp — a hop re-pins a denser schedule --
    const ns = 1 + Math.floor(s.dist / STAGE_LEN)
    if (ns > s.stage) {
        s.stage = ns
        s.cars = makeCars(s.seed, ns)
        s.curve = makeRoad(s.seed, ns) // the hop re-cuts the road: the stage's own personality (#7486 gap 1)
        s.elev = makeHills(s.seed, ns) // and the hills ride the same character (#7486)
        s.stageFlash = 150
    }

    // -- traffic: the pinned schedule moves, contact costs speed ----------------
    // With-flow cars advance; the wrong-way slice rides the loop BACKWARDS —
    // the closing speed is head-on (you + it), which is the whole point (#7486).
    for (const car of s.cars) {
        car.dist = car.oncoming
            ? ((car.dist - car.speed * DT) % LOOP + LOOP) % LOOP
            : (car.dist + car.speed * DT) % LOOP
        const rel = relZ(s.pos, car.dist)
        const ahead = rel > 0
        if (car.ahead && !ahead) {
            s.stats.overtimes++ // we passed it — score it
            s.blip = 8
        }
        car.ahead = ahead
        if (s.invuln <= 0 && rel > -60 && rel < HIT_DZ && Math.abs(car.x - s.x) < HIT_DX) {
            s.speed = Math.min(s.speed, CRASH_SPEED)
            s.invuln = CRASH_INVULN
            s.wipe = WIPE_TICKS
            s.stats.crashes++
            s.shake = 20
        }
    }
    if (s.invuln > 0) s.invuln--
    if (s.wipe > 0) s.wipe--

    // -- the clock ----------------------------------------------------------------
    s.timeLeft -= DT
    if (s.timeLeft <= 0) {
        s.timeLeft = 0
        s.phase = 'over'
        s.done = true
    }

    s.score = Math.floor(s.dist / 100) + s.stats.overtimes * 100 + s.checks * 500
    if (s.gateFlash > 0) s.gateFlash--
    if (s.stageFlash > 0) s.stageFlash--
    if (s.shake > 0) s.shake--
    if (s.blip > 0) s.blip--
    return s
}

// The attract autopilot AND the winnability proof: lean into the curve,
// hold the centre line, give traffic room — and when a car is genuinely on
// top of us, brake instead of weaving. Avoidance OVERRIDES line-holding:
// the centre line is a luxury, the car is not. Deterministic — the same
// seed flies the same line every run.
export function plan(s) {
    const c = curveAt(s)
    const threats = []
    let panic = false
    for (const car of s.cars) {
        const rel = relZ(s.pos, car.dist)
        // a wrong-way car closes at you + it — the autopilot reads it from
        // further out, and panics earlier: a head-on has no rear-end margin
        const horizon = car.oncoming ? ONCOMING_SEE : 3200
        if (rel > 40 && rel < horizon && Math.abs(car.x - s.x) < 1.6) {
            threats.push({ rel, x: car.x, oncoming: car.oncoming })
            if (rel < (car.oncoming ? 1300 : 900) && Math.abs(car.x - s.x) < 0.5) panic = true
        }
    }
    // gap choice: sweep candidate lines and keep the one whose worst
    // clearance from every threat is best — picking "the nearest car" alone
    // could steer straight into the next one (#7424 seeds 1/3/8/10)
    let xTarget = 0
    if (threats.length) {
        let nearest = threats[0]
        for (const t of threats) if (t.rel < nearest.rel) nearest = t
        let best = -Infinity
        for (let cx = -0.9; cx <= 0.901; cx += 0.15) {
            let m = Infinity
            for (const t of threats) {
                let d = Math.abs(cx - t.x) - 0.42 + (t.rel < 1200 ? 0 : 0.3)
                // a wrong-way car wants a wider berth — it arrives in a
                // fraction of the time a with-flow threat takes
                if (t.oncoming) d -= 0.25
                // crossing penalty: reaching cx by passing through the
                // NEAREST threat's lane is not a gap, it is a head-on
                if (t === nearest && (t.x - s.x) * (cx - t.x) > 0) d -= 0.8
                m = Math.min(m, d)
            }
            const score = m - Math.abs(cx - s.x) * 0.08 - Math.abs(cx) * 0.03
            if (score > best) { best = score; xTarget = cx }
        }
    }
    const leanCmd = clamp((xTarget - s.x) * 2.0 + c * 0.32, -1, 1)
    const err = leanCmd - s.lean
    return {
        right: err > 0.1,
        left: err < -0.1,
        up: !panic && s.speed < MAX_SPEED * (1 - Math.abs(c) * 0.05),
        down: panic && s.speed > 2600,
    }
}

// Test hook: put the bike at a literal spot on the loop (the crash laws use
// it to place a hit deterministically).
export function debugPlace(s, dist, x) {
    s.pos = ((dist % LOOP) + LOOP) % LOOP
    s.x = x
}

// FNV-ish state hash over the gameplay fields (juice timers excluded — they
// are cosmetic and derived).
export function stateHash(s) {
    let h = 0x811c9dc5
    const put = (v) => { h = Math.imul(h ^ (Math.round(v * 100) | 0), 0x01000193) }
    put(s.tick); put(s.pos); put(s.x); put(s.lean); put(s.speed)
    put(s.timeLeft); put(s.checks); put(s.score); put(s.invuln); put(s.stage); put(s.wipe)
    put(s.gear); put(s.revs); put(s.overrun ? 1 : 0); put(s.notches)
    put(s.stats.crashes); put(s.stats.overtimes)
    h = Math.imul(h ^ (s.phase === 'over' ? 31 : 17), 0x01000193)
    for (const car of s.cars) {
        put(car.dist); put(car.x); put(car.speed); put(car.ahead ? 1 : 0)
        put(car.oncoming ? 1 : 0) // the direction is gameplay: it decides where the car goes next
    }
    return h >>> 0
}