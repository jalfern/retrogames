// sim.js — SKYHOOK SALVAGE slice 1: the pure, seeded sim.
//
// Flight over a stormy sea: one-stick controls with momentum, a hull the
// swells bite, and a survey loop — hold position over each seeded wreck site
// until its survey completes, clear the area, and the storm steps up. The
// run ends when the hull does.
//
// Determinism law: every random the sim consumes comes from the seed's rng
// (mulberry32). Presentation juice (particles, shake) may use Math.random —
// nothing here does. seed + pads ⇒ identical hashes.

import { makeSea, seaHeight } from './sea.js'

export function mulberry32(a) {
    return function () {
        a |= 0; a = (a + 0x6D2B79F5) | 0
        let t = Math.imul(a ^ (a >>> 15), 1 | a)
        t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296
    }
}

export const DT = 1 / 60

// — The ship —
export const HULL_MAX = 100
export const CRUISE = 24          // m/s horizontal cruise
export const LOITER = 6           // m/s — the survey field slows her to a work speed
export const SPEED_ACC = 12       // m/s² — she spools down/up between cruise and loiter
export const CLIMB_MAX = 11       // m/s climb at full stick
export const CLIMB_MAX_DOWN = 9   // m/s dive at full stick
export const CLIMB_ACC = 7        // m/s² — the ship has momentum, not a switch
export const YAW_MAX = 0.62       // rad/s at full turn input
export const YAW_ACC = 1.7        // rad/s² — yaw builds in, the bank rides it
export const BANK_MAX = 0.5       // rad of visual roll at full turn
export const CEIL = 210           // m — the storm ceiling; the sky is not the sea's place

// — The sea bites —
export const CONTACT_CLEAR = 2.2  // m of gondola clearance over the local water
export const HULL_BITE = 16       // hull per second per meter of submersion
export const WAVE_LIFT = 2.0      // m/s the crest pushes the gondola up (min)

// — The survey loop —
export const SURVEY_R = 24        // m horizontal ring around a wreck
export const SURVEY_ALT = 55      // m above the LOCAL water — low enough to see the deck
export const SURVEY_HOLD = 3      // s inside the ring to complete one
export const SURVEY_DECAY = 0.5   // progress bleed per second when outside
export const WRECKS_BASE = 5      // first area's wreck count
export const WRECK_AREA_STEP = 1  // +1 wreck per area beyond the first
export const SURVEY_PAY = 100     // base pay per wreck
export const AREA_PAY = 500       // × area number, on clearing an area

// — The weather turns —
export const STORM_START = 0.12
export const STORM_RAMP = 1 / 300 // passive rise per second
export const AREA_STORM_STEP = 0.16
export const STRIKE_MEAN = 9      // s between lightning at calm; the storm shortens it

const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v)

export function makeGame(seed) {
    const rng = mulberry32(seed >>> 0)
    const g = {
        seed: seed >>> 0,
        rng,
        sea: makeSea(rng),
        tick: 0,
        t: 0,
        ship: { x: 0, y: 42, z: 0, heading: 0, vy: 0, yaw: 0, roll: 0, speed: CRUISE },
        hull: HULL_MAX,
        score: 0,
        area: 1,
        storm: STORM_START,
        done: false,
        over: null,
        wrecks: [],
        nextStrike: STRIKE_MEAN * (0.5 + rng()),
        events: [],      // drained by the renderer every tick (presentation)
        splashCd: 0,     // rate-limits the splash event stream
        hash: 0,
    }
    spawnWrecks(g, WRECKS_BASE)
    g.hash = hashState(g)
    return g
}

function spawnWrecks(g, n) {
    for (let i = 0; i < n; i++) {
        let x = 0, z = 0
        for (let tries = 0; tries < 40; tries++) {
            const ang = g.rng() * Math.PI * 2
            const rad = 260 + g.rng() * 620 + (g.area - 1) * 70
            x = Math.sin(ang) * rad
            z = Math.cos(ang) * rad
            if (g.wrecks.every((w) => Math.hypot(w.x - x, w.z - z) > 190)) break
        }
        g.wrecks.push({
            x, z,
            surveyed: false,
            progress: 0,
            kind: Math.floor(g.rng() * 3),       // wreck silhouette variety
            tilt: (g.rng() - 0.5) * 0.55,        // how she lists
            mast: 0.6 + g.rng() * 0.8,           // mast height factor
        })
    }
}

export function surveyedCount(g) {
    return g.wrecks.reduce((n, w) => n + (w.surveyed ? 1 : 0), 0)
}

// One fixed step. pad: { up, down, left, right, x, y } — the d-pad verbs or
// the analog stick (x/y, −1..1); the stick overrides when pushed past a thumb.
export function tickSim(g, pad = {}) {
    g.events.length = 0
    if (g.done) {
        // The sea goes on without you: time and weather keep moving behind
        // the over-card, the ship stays where she went down.
        g.t += DT
        g.tick++
        g.storm = Math.min(1, g.storm + STORM_RAMP * DT)
        g.hash = hashState(g)
        return g
    }
    const s = g.ship
    const dt = DT

    // — inputs —
    const up = !!(pad.up || pad.y > 0.25)
    const down = !!(pad.down || pad.y < -0.25)
    const turn = clamp((pad.right ? 1 : 0) - (pad.left ? 1 : 0) + (pad.x || 0), -1, 1)

    // — flight: momentum in both axes —
    const vyTarget = up ? CLIMB_MAX : down ? -CLIMB_MAX_DOWN : 0
    s.vy += clamp(vyTarget - s.vy, -CLIMB_ACC * dt, CLIMB_ACC * dt)
    const yawTarget = turn * YAW_MAX
    s.yaw += clamp(yawTarget - s.yaw, -YAW_ACC * dt, YAW_ACC * dt)
    // heading grows from +z toward +x, and +x is screen-LEFT under the chase cam
    // (three.js projection: at hdg 0 a +x landmark lands NDC.x<0). So a RIGHT
    // turn is a FALLING heading. The bank below already dips the right wing on
    // turn>0; this keeps the curve coordinated with it instead of mirrored.
    s.heading -= s.yaw * dt
    s.roll += (clamp(-turn, -1, 1) * BANK_MAX - s.roll) * Math.min(1, 4 * dt)

    // — the survey field slows her to a work speed —
    // inside an unsurveyed wreck's ring and under the survey altitude, the
    // scan tether pulls the throttle back so she can HOLD; outside, she spools
    // back to cruise. One stick, no brake button: the field IS the brake.
    const localPre = seaHeight(g.sea, s.x, s.z, g.t, g.storm)
    let fieldHot = false
    for (const w of g.wrecks) {
        if (w.surveyed) continue
        if (Math.hypot(w.x - s.x, w.z - s.z) < SURVEY_R && s.y - localPre < SURVEY_ALT) { fieldHot = true; break }
    }
    const speedTarget = fieldHot ? LOITER : CRUISE
    s.speed += clamp(speedTarget - s.speed, -SPEED_ACC * dt, SPEED_ACC * dt)

    s.x += Math.sin(s.heading) * s.speed * dt
    s.z += Math.cos(s.heading) * s.speed * dt
    s.y += s.vy * dt
    if (s.y > CEIL) { s.y = CEIL; s.vy = Math.min(0, s.vy) }

    g.t += dt
    g.tick++
    g.storm = Math.min(1, g.storm + STORM_RAMP * dt)

    // — the sea bites —
    const local = seaHeight(g.sea, s.x, s.z, g.t, g.storm)
    const clear = s.y - local
    if (clear < CONTACT_CLEAR) {
        const sub = CONTACT_CLEAR - clear
        g.hull -= sub * HULL_BITE * dt
        s.vy = Math.max(s.vy, WAVE_LIFT)   // the crest shoves the gondola up
        if (g.splashCd <= 0) {
            g.events.push({ type: 'splash', power: Math.min(1, sub / 4) })
            g.splashCd = 0.22
        }
        if (g.hull <= 0) {
            g.hull = 0
            g.done = true
            g.over = 'crash'
            g.events.push({ type: 'crash' })
        }
    }
    g.splashCd = Math.max(0, g.splashCd - dt)

    // — the survey loop —
    let allDone = g.wrecks.length > 0
    for (const w of g.wrecks) {
        if (w.surveyed) continue
        allDone = false
        const d = Math.hypot(w.x - s.x, w.z - s.z)
        if (d < SURVEY_R && s.y - local < SURVEY_ALT) {
            w.progress += dt
            if (w.progress >= SURVEY_HOLD) {
                w.surveyed = true
                g.score += SURVEY_PAY + (g.area - 1) * 50
                g.events.push({ type: 'ping', x: w.x, z: w.z })
            }
        } else if (w.progress > 0) {
            w.progress = Math.max(0, w.progress - SURVEY_DECAY * dt)
        }
    }
    if (allDone) {
        // Area clear: the storm steps up and a fresh field of wrecks lights.
        g.area++
        g.score += AREA_PAY * g.area
        g.storm = Math.min(1, g.storm + AREA_STORM_STEP)
        g.wrecks = []
        spawnWrecks(g, WRECKS_BASE + (g.area - 1) * WRECK_AREA_STEP)
        g.events.push({ type: 'clear', area: g.area })
    }

    // — the weather turns: lightning is seeded, so a replay sees the same strikes —
    g.nextStrike -= dt
    if (g.nextStrike <= 0) {
        g.events.push({ type: 'strike', power: 0.6 + g.rng() * 0.4 })
        g.nextStrike = (STRIKE_MEAN * (0.4 + g.rng() * 1.2)) / (0.5 + g.storm)
    }

    g.hash = hashState(g)
    return g
}

// The autopilot: the attract demo and the harness's win proof both fly it.
// Nose to the nearest unsurveyed wreck, hold a surveyable altitude band.
export function autopilotPad(g) {
    const s = g.ship
    let best = null, bd = Infinity
    for (const w of g.wrecks) {
        if (w.surveyed) continue
        const d = Math.hypot(w.x - s.x, w.z - s.z)
        if (d < bd) { bd = d; best = w }
    }
    if (!best) return {}
    const want = Math.atan2(best.x - s.x, best.z - s.z)
    let err = want - s.heading
    while (err > Math.PI) err -= Math.PI * 2
    while (err < -Math.PI) err += Math.PI * 2
    const local = seaHeight(g.sea, s.x, s.z, g.t, g.storm)
    const alt = s.y - local
    const pad = {}
    // heading falls on a right turn (see tickSim), so closing a POSITIVE heading
    // error — target bearing greater than ours — means pressing LEFT.
    if (err > 0.07) pad.left = true
    else if (err < -0.07) pad.right = true
    if (alt > 44) pad.down = true
    else if (alt < 30) pad.up = true
    return pad
}

// — state —
export function stateOf(g) {
    const s = g.ship
    return {
        tick: g.tick,
        t: Math.round(g.t * 100) / 100,
        seed: g.seed,
        score: g.score,
        hull: Math.round(g.hull * 10) / 10,
        area: g.area,
        storm: Math.round(g.storm * 1000) / 1000,
        done: g.done,
        over: g.over,
        surveyed: surveyedCount(g),
        wrecks: g.wrecks.length,
        ship: {
            x: Math.round(s.x * 100) / 100,
            y: Math.round(s.y * 100) / 100,
            z: Math.round(s.z * 100) / 100,
            heading: Math.round(s.heading * 1000) / 1000,
            vy: Math.round(s.vy * 100) / 100,
            speed: Math.round(s.speed * 10) / 10,
        },
        hash: g.hash,
    }
}

// FNV-1a over the quantized sim state — the replay's disagreement pointer.
export function hashState(g) {
    const s = g.ship
    let h = 2166136261
    const mix = (v) => { h ^= Math.round(v * 1000) | 0; h = Math.imul(h, 16777619) }
    mix(g.tick); mix(g.score); mix(g.hull); mix(g.area); mix(g.storm)
    mix(s.x); mix(s.y); mix(s.z); mix(s.heading); mix(s.vy); mix(s.yaw); mix(s.roll); mix(s.speed)
    for (const w of g.wrecks) {
        mix(w.x); mix(w.z); mix(w.progress); mix(w.surveyed ? 1 : 0); mix(w.tilt); mix(w.mast)
    }
    return h >>> 0
}
