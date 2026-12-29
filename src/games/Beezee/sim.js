// BEEZEE — the simulation. No three.js, no DOM, no React: plain Node can import
// this file, and `scripts/beecheck.mjs` does exactly that — it proves every garden
// is winnable (a deterministic autopilot flies it) before a browser is ever opened,
// in the spirit of heistcheck/zorkcheck.
//
// The rules that matter, and why each is the shape it is:
//
// - You are a honeybee leaving the hive to forage until sunset. Hover on a flower
//   center to drink nectar / dust pollen; carry up to CARRY nectar; dump the load
//   at the hive to bank it. The sun is the clock: deliver before it sets.
// - Wind is a real vector added to position each tick (a 2 g drift is metres a
//   second you must fly against). It exists so flower centers are hard to *hold*:
//   hovering is the game. `beecheck` pins the sign so an inverted wind cannot
//   silently ship as "a tailwind game".
// - UV vision is the issue's request made mechanical: deep-cup flowers present a
//   landing target a bee can see but humans cannot. Out of UV their effective
//   landing radius is a fraction of a metre — you must hover essentially dead
//   on center against the wind. In UV the bullseye opens the radius. The radius
//   rule is asserted both ways by beecheck; it is the load-bearing line.
// - Hazards are four, cheap, and each is *posed* where autopilot will meet one:
//   webs (stuck, the clock bleeds — but rhythm pays it down: shake-loose #6908),
//   wasps (patrol, aggro, sting), a bird
//   (commits its strike where a HIGH bee was — break away and it misses, and a
//   pass that finds no strike departs and returns; #6906), and a pet gecko on
//   the hive rock (tongue-lash if you linger under it while loading).
// - Everything random is mulberry32 off one seed: attract demo, harness and
//   player share one deterministic world per seed.

export const FIXED_DT = 1 / 60

export const CFG = {
    day: 100,            // seconds of sunlight
    radius: 60,          // garden half-width, metres
    skyMin: 0.45,        // you are a bee: the interesting stuff is knee-high
    skyMax: 11,
    thrust: 12,          // m/s^2
    sprintThrust: 21,
    maxSpeed: 9,
    sprintSpeed: 13,
    turnRate: 2.1,       // rad/s
    pitchRate: 1.6,
    bankMax: 0.12,       // rad of visual roll at full yaw — presentation only (#3150)
    drag: 3.2,           // per second, applied to velocity
    windGain: 1,         // metres/second added to *position* per wind m/s — full
    gustGain: 2.4,       // DEFAULT squall peak = this × ambient wind (#6939 — #81's "gentle OR
                         // violent"). A magnitude event: direction never changes, so the
                         // sign convention stays pinned. 1 = no squalls; --mutate must go red.
                         // Per-garden override: a GARDENS entry's own `gustGain` wins (#7298 —
                         // the first garden is the teaching garden, see CLOVER below).
    carry: 4,            // nectar capacity
    stingGrace: 1.5,     // s of invulnerability after a sting
    geckoSpillCool: 4,   // extra gecko cool after a lash that SPILLS a load (#8709 —
                         // the wasp "not a tax collector" law applied to the rock:
                         // one carelessness costs the trip, not the life. An empty
                         // bee is still taxed on the normal cadence, so the gecko
                         // stays a hazard. 0 = the repeat-lash execution spiral;
                         // beecheck --mutate must go red.
    health: 4,
    webStuck: 1.9,       // seconds tangled
    wiggleGain: 0.15,    // struggle per REAL yaw flip while tangled (#6908) — rhythm beats mashing
    uvBonus: 2.2,        // multiplier on a uvOnly flower's landing radius
    deliverRadius: 2.6,  // hive mouth
    nestValue: 25,       // points per delivered nectar
    pollenValue: 12,
    pollenDrop: 1,       // a sting drops THE load — pollen spills with nectar (#6932).
                         // 0 = the old clinging-dust bug; beecheck --mutate must catch it.
}

export const mulberry32 = (a) => () => {
    a |= 0; a = (a + 0x6D2B79F5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
}

// ---------------------------------------------------------------- gardens --------
// A garden is a *seed*, not a hand-placed file: the same seed rebuilds the exact
// world in Node and in the browser. The layout must satisfy invariants beecheck
// enforces (every flower inside the ring, no flower inside a hazard, wasps not
// on the hive pad, at least one deep-cup and one web between hive and the far
// arc — a hazard that cannot be met is scenery, not a hazard).
export const GARDENS = [
    // #7298 slice 1 (Jon's answer on #6951): CLOVER is the TEACHING garden — its
    // squalls were "too harsh for a new player" (peak 9.6 m/s vs the bee's 3.75
    // cruise: upwind sprint was pushed BACKWARD ~3 m/s for the whole squall).
    // gustGain 1.5 → worst-case peak (2.4+1.6)×1.5 = 6.0 m/s: a player holding
    // sprint (airspeed 21/3.2 = 6.56) still makes headway upwind AT the peak,
    // cruise drift halves, and the squall still bites — gentler, never gentle.
    // The envelope, schedule and ambient sine are untouched: same seed rebuilds
    // the same meadow, same tells. beecheck pins the law (worst peak ≤ sprint
    // airspeed − 0.5, and softer than SUNNHY's).
    { name: 'CLOVER MEADOW', seed: 1337, windBase: 2.4, windGust: 1.6, flowers: 13, gustGain: 1.5 },
    // #6939: windBase 3.0, not 3.4. The bee's cruise airspeed is thrust/drag =
    // 3.75 m/s; a meadow whose CALM wind averages above that cannot be flown
    // upwind at all — every north patch was unreachable except in sine troughs,
    // and beecheck proved it (the autopilot banked 1 nectar in a whole day).
    // The violence now comes from the squalls (peak ≈ 13 m/s), not from a base
    // that makes the quiet half of the day unwinnable. SUNNHY stays the
    // windiest garden: biggest base, biggest sine swing, first squalls.
    // No gustGain here on purpose: it inherits the CFG default 2.4 — the hard
    // wind for later gardens (#7298), and the flatten-to-1 mutate rides it.
    { name: 'SUNNHY MEADOW', seed: 80421, windBase: 3.0, windGust: 2.4, flowers: 15 },
]

const kindFor = (rnd) => {
    const r = rnd()
    if (r < 0.34) return { kind: 'daisy', hide: 1.25, uv: false, nectar: 3 }
    if (r < 0.67) return { kind: 'tulip', hide: 0.85, uv: false, nectar: 4 }
    return { kind: 'deepcup', hide: 0.34, uv: true, nectar: 5 }
}

export function buildGarden(gardenIdx) {
    const g = GARDENS[gardenIdx % GARDENS.length]
    const rnd = mulberry32(g.seed)
    const R = CFG.radius

    const flowers = []
    let guard = 0
    while (flowers.length < g.flowers && guard++ < 600) {
        const a = rnd() * Math.PI * 2
        const d = 12 + rnd() * (R - 18)
        const x = Math.cos(a) * d
        const z = Math.sin(a) * d
        if (Math.hypot(x, z) < 11) continue                    // keep the hive pad clear
        if (flowers.some(f => Math.hypot(f.x - x, f.z - z) < 7)) continue
        const k = kindFor(rnd)
        // #10427 item 3: heads sat at 0.32-0.77 m, inside the knee-grass
        // silhouette, so at 30-80 m a flower read as a 2-4 px speck on the
        // grass line. Taller stems lift every head above the tuft tops; the
        // landing window and autopilot target y both derive from stemH, so
        // the mechanic follows the art instead of fighting it.
        flowers.push({ id: flowers.length, x, z, stemH: 0.55 + rnd() * 0.55, sway: rnd() * 6.28, ...k })
    }

    const webs = []
    guard = 0
    while (webs.length < 3 && guard++ < 600) {
        const a = rnd() * Math.PI * 2
        const d = 16 + rnd() * (R - 30)
        const x = Math.cos(a) * d
        const z = Math.sin(a) * d
        if (flowers.some(f => Math.hypot(f.x - x, f.z - z) < 3.4)) continue // webs hang ON flowers
        webs.push({ x, z, y: 0.8 + rnd() * 1.6, r: 1.5 })
    }
    // One web between the hive and the far arc, always: the route must pay.
    const far = flowers.reduce((b, f) => (Math.hypot(f.x, f.z) > Math.hypot(b.x, b.z) ? f : b), flowers[0])
    const fa = Math.atan2(far.z, far.x)
    webs[0] = { x: Math.cos(fa) * (Math.hypot(far.x, far.z) * 0.55), z: Math.sin(fa) * (Math.hypot(far.x, far.z) * 0.55), y: 1.1, r: 1.5 }

    // A web you cannot avoid on the way to a flower is not a hazard, it is a
    // tax on the level. Re-place any flower a web was strung on top of.
    for (const f of flowers) {
        const w = webs.find(w => Math.hypot(w.x - f.x, w.z - f.z) < 4.5)
        if (!w) continue
        let tries = 0
        do {
            const a = rnd() * Math.PI * 2
            f.x += Math.cos(a) * 3.2; f.z += Math.sin(a) * 3.2
            const d = Math.hypot(f.x, f.z)
            if (d > R - 4 || d < 11) { f.x *= 0.8; f.z *= 0.8 }
            tries++
        } while (tries < 40 && (webs.some(w => Math.hypot(w.x - f.x, w.z - f.z) < 4.5)
            || flowers.some(o => o !== f && Math.hypot(o.x - f.x, o.z - f.z) < 6.5)))
    }

    const wasps = []
    const waspN = 2 + (gardenIdx % 2)
    for (let i = 0; i < waspN; i++) {
        const a = rnd() * Math.PI * 2
        const d = 18 + rnd() * 24
        const x = Math.cos(a) * d, z = Math.sin(a) * d
        wasps.push({
            x, z, y: 1 + rnd(), home: { x, z }, r: 0.7,
            aggro: 9, speed: 3.6, orbit: rnd() * 6.28, wait: 0, stun: 0, retreat: 0,
        })
    }

    const gecko = { x: 4.6, z: 0.5, range: 1.9, cool: 1.5, lash: 0 }

    // #6939: the squall schedule — #81's "wind can be gentle OR violent". Its own
    // stream (never the world's rnd): flower/web/wasp placement is untouched, so
    // every filed seed still rebuilds the exact meadow it always did. Calm
    // stretches punctuated by squalls; each fits fully inside the day (a squall
    // that straddles sunset has no release tell).
    const grnd = mulberry32(g.seed ^ 0x5eab5eab)
    const gusts = []
    const RAMP = 1.5
    let s0 = 12 + grnd() * 6
    while (true) {
        const hold = 2.0 + grnd() * 1.4
        if (s0 + RAMP * 2 + hold > CFG.day - 2) break
        gusts.push({ s: s0, ramp: RAMP, hold })
        s0 += RAMP * 2 + hold + 11 + grnd() * 9
    }

    return {
        name: g.name, seed: g.seed, windBase: g.windBase, windGust: g.windGust,
        // #7298: the squall gain travels with the world — a garden may carry its
        // own (CLOVER), or inherit the CFG default (SUNNHY). windAt reads this,
        // never CFG, so the flatten-to-1 mutate still reaches every garden that
        // inherits (beecheck's mutation harness mutates CFG and rebuilds).
        gustGain: g.gustGain ?? CFG.gustGain,
        flowers, webs, wasps, gecko, gusts,
    }
}

// ------------------------------------------------------------------ new game -----
export function newGame(gardenIdx = 0, seedShift = 0) {
    const world = buildGarden(gardenIdx)
    if (seedShift) {
        const rnd = mulberry32(world.seed ^ seedShift)
        world.flowers.forEach(f => { f.nectar = Math.max(1, f.nectar - Math.floor(rnd() * 2)) })
    }
    return {
        world,
        t: 0,
        end: null,                       // 'sun' | 'stung' | 'delivered' | 'over'
        score: 0,
        delivered: 0,
        pollenDelivered: 0,              // #12306: banked pollen counted beside nectar —
                                         // it only ever rode inside the score (#81's board
                                         // asked for nectar AND pollen), so a run that
                                         // banked pollen read the same as one that did not.
        bee: { x: 0, y: 1.3, z: 5.5, yaw: Math.PI, pitch: 0, vx: 0, vy: 0, vz: 0, stuck: 0, grace: 0, nectar: 0, pollen: 0, wiggle: 0, wiggleDir: 0 },
        uv: false,
        gust: 0,                        // squall envelope this tick (#6939 — shell reads it)
        gustPrev: 0,                    // previous tick's, for the onset/release edge
        bank: 0,                        // visual bank target the shell rolls into (#3150)
        steerYaw: 0, steerPitch: 0,   // last steer input, for edge-detecting the tick
        health: CFG.health,
        scare: 0,
        goalId: -1,
        bird: { on: false, x: 0, y: 24, z: 0, mode: 'cruise', t: 0, sx: 0, sy: 0, sz: 0 },
        events: [],
        windSeed: mulberry32(world.seed ^ 0x9e3779b9),
    }
}

// Wind: a base direction with gusts layered on, deterministic in game time.
// Returns [wx, wz] m/s. The sign convention is load-bearing (see file header).
export function windAt(gs, t) {
    const base = gs.windBase
    const dir = (gs.seed % 7) / 7 * Math.PI * 2
    const gust = Math.sin(t * 0.35) * 0.5 + Math.sin(t * 0.11 + 2) * 0.5
    let m = Math.max(0, base + gust * gs.windGust)
    // #6939: squalls — the violent half of #81's clause. A MAGNITUDE event: the
    // direction never changes, so the sign convention above stays pinned, and the
    // autopilot's wind compensation (it subtracts windAt every tick) suffers the
    // squall exactly like the player, by construction.
    m *= 1 + (gs.gustGain - 1) * gustAt(gs, t)
    return [Math.cos(dir) * m, Math.sin(dir) * m]
}

/**
 * Squall envelope at time t: 0 in calm, up to 1 at a squall's peak (#6939).
 * Pure in (world, t) — smoothstep ramps in and out around a held peak, so a
 * squall is a swell the frame and the ears can read, never a step. The shell
 * and beecheck read this directly; `windAt` is the only place it moves a bee.
 */
export function gustAt(gs, t) {
    let e = 0
    for (const q of gs.gusts || []) {
        const end = q.s + q.ramp * 2 + q.hold
        if (t < q.s || t >= end) continue
        const u = t - q.s
        let v = u < q.ramp ? u / q.ramp
            : u < q.ramp + q.hold ? 1
                : 1 - (u - q.ramp - q.hold) / q.ramp
        v = v * v * (3 - 2 * v) // smoothstep: a swell, not a step
        if (v > e) e = v
    }
    return e
}

/**
 * Effective landing radius of a flower for the bee as it currently is configured.
 * THE load-bearing rule of the game (header): deep-cup centers only "open" in UV.
 */
export function landRadius(flower, uv) {
    return flower.uv && !uv ? flower.hide * 0.25 : flower.uv ? flower.hide * CFG.uvBonus : flower.hide
}

// -------------------------------------------------------------------- step -------
// One fixed tick. `input` = { yaw, pitch, thrust, sprint, uv } each clamped.
// Mutates g; pushes {type,...} to g.events for audio and the harness.
export function step(g, input = {}) {
    g.events.length = 0
    if (g.end) return g

    const dt = FIXED_DT
    const b = g.bee
    g.t += dt
    if (b.grace > 0) b.grace = Math.max(0, b.grace - dt)
    if (g.scare > 0) g.scare = Math.max(0, g.scare - dt)

    const uvOn = !!input.uv
    g.uv = uvOn

    // #6939: squall onset/release — the sim decides the edges (the #3150
    // doctrine): gustAt is pure in (world, t), so the tells are deterministic
    // per seed and beecheck can pin them. The shell only renders and plays.
    const gE = gustAt(g.world, g.t)
    g.gust = gE
    if (gE > 0.06 && g.gustPrev <= 0.06) g.events.push({ type: 'gust' })
    else if (gE <= 0.06 && g.gustPrev > 0.06) g.events.push({ type: 'gustEnd' })
    g.gustPrev = gE

    if (b.stuck > 0) {
        b.stuck = Math.max(0, b.stuck - dt)
        // Tangled: wind still shakes the web (and you with it) — the clock is the sting.
        const [wx, wz] = windAt(g.world, g.t)
        b.x += Math.sin(g.t * 6) * dt * 0.4 + wx * dt * 0.15
        b.z += Math.cos(g.t * 5) * dt * 0.4 + wz * dt * 0.15
        // Shake-loose (#6908): the web was the ONLY hazard with no counterplay —
        // a fixed webStuck passenger seat where every input was ignored, against
        // this game's own law that each threat has a skill answer. Now each REAL
        // yaw flip (a direction change; neutral holds and one-direction mashing
        // count for nothing) shakes the web: struggle fills, and a full bar snaps
        // you free early — the clock still taxes you, rhythm only pays it down.
        // The sim decides the struggle (the #3150 doctrine): a `wiggle` tick on
        // each flip, and the escape says whether it was earned. The autopilot
        // never flips, so the winnability proof is untouched by construction.
        const yIn = Math.max(-1, Math.min(1, input.yaw || 0))
        const dir = yIn === 0 ? 0 : Math.sign(yIn)
        if (dir !== 0) {
            if (b.wiggleDir !== 0 && dir !== b.wiggleDir) {
                b.wiggle += CFG.wiggleGain
                g.events.push({ type: 'wiggle' })
            }
            b.wiggleDir = dir
        }
        if (b.wiggle >= 1 - 1e-9) {
            b.stuck = 0
            b.wiggle = 0; b.wiggleDir = 0
            g.events.push({ type: 'freed', early: true })
        } else if (b.stuck === 0) {
            b.wiggle = 0; b.wiggleDir = 0
            g.events.push({ type: 'freed' })
        }
    } else {
        // #3150 steer tells: a bank target and a direction-flavored tick event on
        // each steer EDGE (hold = one tick; release = none). Presentation only —
        // physics reads neither — but the sim decides them, so beecheck can prove
        // a key press gets an answer.
        const yIn = Math.max(-1, Math.min(1, input.yaw || 0))
        const pIn = Math.max(-1, Math.min(1, input.pitch || 0))
        g.bank = yIn * CFG.bankMax
        if (yIn !== 0 && yIn !== g.steerYaw) g.events.push({ type: 'steer', axis: 'yaw', sign: yIn })
        if (pIn !== 0 && pIn !== g.steerPitch) g.events.push({ type: 'steer', axis: 'pitch', sign: pIn })
        g.steerYaw = yIn
        g.steerPitch = pIn
        const yaw = (input.yaw || 0) * CFG.turnRate * dt
        const pit = (input.pitch || 0) * CFG.pitchRate * dt
        b.yaw += yaw
        b.pitch = Math.max(-0.9, Math.min(0.9, b.pitch + pit))

        if (input.thrust) {
            const a = input.sprint ? CFG.sprintThrust : CFG.thrust
            const cy = Math.cos(b.pitch)
            b.vx += Math.sin(b.yaw) * cy * a * dt
            b.vy += Math.sin(b.pitch) * a * dt
            b.vz += Math.cos(b.yaw) * cy * a * dt
        }
        const k = Math.max(0, 1 - CFG.drag * dt)
        b.vx *= k; b.vy *= k; b.vz *= k

        const cap = input.sprint ? CFG.sprintSpeed : CFG.maxSpeed
        const sp = Math.hypot(b.vx, b.vy, b.vz)
        if (sp > cap) { const s = cap / sp; b.vx *= s; b.vy *= s; b.vz *= s }

        const [wx, wz] = windAt(g.world, g.t)
        b.x += (b.vx + wx * CFG.windGain) * dt
        b.z += (b.vz + wz * CFG.windGain) * dt
        b.y += b.vy * dt
    }

    // soft world ring: you are a bee over a meadow, not a missile — nudge back
    const d = Math.hypot(b.x, b.z)
    if (d > CFG.radius) {
        const s = CFG.radius / d
        b.x *= s; b.z *= s
        // #6939: cancel only the OUTWARD radial component. The old whole-velocity
        // flip (`*= -0.3`) was a trap the squalls exposed: the wind blows from one
        // fixed direction, so at the downwind boundary it pushes outward EVERY tick,
        // and a flip never let the bee build inward speed — pinned to the ring at
        // 0.1 m/s until sunset (SUNNHY's autopilot crawled 35 s of it; a player
        // blown there by a squall was pinned the same way). Radial-only cancel keeps
        // the bounce and the tangential slide, and inward thrust accumulates: the
        // boundary is a fight now, not a wall.
        const nx = b.x / CFG.radius, nz = b.z / CFG.radius
        const out = b.vx * nx + b.vz * nz // > 0 = moving outward
        if (out > 0) { b.vx -= out * nx * 1.3; b.vz -= out * nz * 1.3 }
        g.events.push({ type: 'edge' })
    }
    b.y = Math.max(CFG.skyMin, Math.min(CFG.skyMax, b.y))
    if (b.y === CFG.skyMin && b.vy < 0) b.vy = 0

    // ---- flowers: hover the center to drink ----
    if (b.stuck <= 0) {
        for (const f of g.world.flowers) {
            if (f.nectar <= 0) continue
            const dx = b.x - f.x, dz = b.z - f.z
            const horiz = Math.hypot(dx, dz)
            const vert = Math.abs(b.y - (f.stemH + 0.35))
            const r = landRadius(f, g.uv)
            if (horiz < r && vert < 0.9) {
                f.drink = (f.drink || 0) + dt
                if (f.drink >= 0.7) {
                    f.drink = 0
                    if (b.nectar < CFG.carry) {
                        f.nectar--
                        b.nectar++
                        b.pollen = Math.min(9, b.pollen + 1)
                        g.events.push({ type: 'collect', flower: f.id, kind: f.kind, uv: g.uv })
                    }
                }
            } else if (f.drink) f.drink = 0
        }
    }

    // ---- hive: dump the load ----
    const hd = Math.hypot(b.x, b.z)
    if (hd < CFG.deliverRadius && b.y < 3 && (b.nectar > 0 || b.pollen > 0)) {
        const pts = b.nectar * CFG.nestValue + b.pollen * CFG.pollenValue
        g.score += pts
        g.delivered += b.nectar
        g.pollenDelivered += b.pollen // #12306: the count the ledger row shows
        g.events.push({ type: 'deliver', points: pts, nectar: b.nectar, pollen: b.pollen })
        b.nectar = 0
        b.pollen = 0
    }

    // ---- webs ----
    if (b.stuck <= 0) {
        for (const w of g.world.webs) {
            if (Math.hypot(b.x - w.x, b.z - w.z) < w.r && Math.abs(b.y - w.y) < w.r) {
                b.stuck = CFG.webStuck
                b.wiggle = 0; b.wiggleDir = 0
                b.vx = b.vy = b.vz = 0
                g.events.push({ type: 'web' })
                break
            }
        }
    }

    // ---- wasps: lazy orbit at home, chase inside aggro AND on leash, sting on contact ----
    for (const wp of g.world.wasps) {
        if (wp.stun > 0) { wp.stun -= dt; continue }
        if (wp.retreat > 0) wp.retreat -= dt
        const homeD = Math.hypot(wp.x - wp.home.x, wp.z - wp.home.z)
        const bd = Math.hypot(b.x - wp.x, b.z - wp.z)
        // A wasp that just stung withdraws for a few seconds. A wasp that
        // re-aggros instantly is not a hazard, it is a tax collector.
        if (bd < wp.aggro && b.stuck <= 0 && homeD < 11 && wp.retreat <= 0) {
            const s = wp.speed * dt
            wp.x += (b.x - wp.x) / bd * s
            wp.z += (b.z - wp.z) / bd * s
            wp.y += ((b.y - wp.y) * 0.8 + Math.sin(g.t * 7 + wp.orbit) * 0.3) * dt
            wp.y = Math.max(0.4, Math.min(CFG.skyMax, wp.y))
        } else {
            wp.orbit += dt * 0.8
            wp.x += (wp.home.x + Math.cos(wp.orbit) * 4 - wp.x) * dt * 0.9
            wp.z += (wp.home.z + Math.sin(wp.orbit) * 4 - wp.z) * dt * 0.9
            wp.y += (1 + Math.sin(g.t * 2 + wp.orbit) * 0.4 - wp.y) * dt
        }
        if (bd < wp.r + 0.5 && b.grace <= 0 && b.stuck <= 0) {
            b.grace = CFG.stingGrace
            b.vx += (b.x - wp.x) * 4; b.vz += (b.z - wp.z) * 4; b.vy = 2
            wp.stun = 0.8
            wp.retreat = 5
            hurt(g, 'wasp')
        }
    }

    // ---- bird: cruises; commits a strike where the bee WAS, and re-arms ----
    // (#6906: two probes found this hazard dead in two directions. The old dive
    // re-homed on the bee's LIVE position every tick at 15 m/s — the bee tops
    // out at 13 sprinting — so once it triggered, a hit was certain: no
    // counterplay, against this game's own law ("a hazard that cannot be met is
    // scenery"). And the dive window (bird.t > 3) only opens for the first ~9 s
    // of a pass: miss it and the bird cruised on forever at 18 m as an inert
    // shadow (probe: bird.on=true, t=-18 at g.t=30). Now the strike LOCKS the
    // bee's position and flies it ballistically — break away and it misses —
    // and a pass whose window expires departs and returns on a timer.
    const bird = g.bird
    bird.t -= dt
    if (!bird.on && bird.t <= 0) {
        const a = Math.atan2(b.z, b.x) + (g.windSeed() - 0.5)
        bird.on = true
        bird.x = b.x - Math.cos(a) * 40
        bird.z = b.z - Math.sin(a) * 40
        bird.y = 22
        bird.mode = 'cruise'
        bird.t = 12
    }
    if (bird.on) {
        if (bird.mode === 'cruise') {
            const toB = Math.hypot(b.x - bird.x, b.z - bird.z)
            bird.x += (b.x - bird.x) / toB * 8 * dt
            bird.z += (b.z - bird.z) / toB * 8 * dt
            bird.y = 18 + Math.sin(g.t * 2) * 2
            if (toB < 14 && b.y > 2.2 && bird.t > 3) {
                bird.mode = 'dive'
                bird.sx = b.x; bird.sy = b.y; bird.sz = b.z
                g.events.push({ type: 'dive' })
            } else if (bird.t <= 0) {
                // window expired without a strike: the hawk loses interest and
                // repositions — it comes back on the timer, never a shadow.
                bird.on = false
                bird.t = 7 + g.windSeed() * 7
            }
        } else if (bird.mode === 'dive') {
            // committed: fly the LOCKED point, not the bee's new one
            const dx = bird.sx - bird.x, dy = bird.sy - bird.y, dz = bird.sz - bird.z
            const dd = Math.hypot(dx, dy, dz) || 1
            const s = 15 * dt
            bird.x += dx / dd * s; bird.y += dy / dd * s; bird.z += dz / dd * s
            // contact is still contact: fly INTO the strike path and it stings
            const bd = Math.hypot(b.x - bird.x, b.y - bird.y, b.z - bird.z)
            if (bd < 0.9 && b.grace <= 0 && b.stuck <= 0) {
                b.grace = CFG.stingGrace
                hurt(g, 'bird')
                bird.mode = 'pull'
                bird.t = 4
            } else if (dd < 0.6 || bird.y < CFG.skyMin + 0.5) {
                // struck where the bee WAS — miss, pull up, reposition
                bird.mode = 'pull'
                bird.t = 4
            }
        }
        if (bird.mode === 'pull') {
            bird.y += 10 * dt
            if (bird.y > 22) { bird.on = false; bird.t = 9 + g.windSeed() * 9 }
        }
    }

    // ---- pet gecko on the hive rock: tongue-lash if you linger loading ----
    const ge = g.world.gecko
    if (ge.cool > 0) ge.cool -= dt
    if (ge.lash > 0) ge.lash -= dt
    const gd = Math.hypot(b.x - ge.x, b.z - ge.z)
    const [gwx, gwz] = windAt(g.world, g.t)
    const gspd = Math.hypot(b.vx + gwx, b.vy, b.vz + gwz)
    // The gecko takes its time and snaps at whatever LOITERS by its rock.
    // Fly the hive approach fast and high and it never gets a shot.
    if (ge.cool <= 0 && gd < ge.range && b.y < 2.6 && gspd < 1.5) {
        ge.lash = 0.35
        ge.cool = 2.5 + g.windSeed() * 2
        if (b.grace <= 0) {
            // #8709: a lash that SPILLS gives the bee the trip-back window the
            // wasps give — hurt()'s own law ("the cost of carelessness is the
            // trip you just flew, not a life") made mechanical. The spilled bee
            // flies home unharried; a bee that lingers past the extended cool is
            // still taxed, so the rock stays a hazard.
            const spilled = b.nectar > 0 || b.pollen > 0
            b.grace = CFG.stingGrace
            hurt(g, 'gecko')
            if (spilled) ge.cool += CFG.geckoSpillCool
        }
    }

    // ---- sun ----
    if (g.t >= CFG.day) {
        g.end = 'sun'
        g.events.push({ type: 'sunset' })
    } else if (g.world.flowers.every(f => f.nectar <= 0)) {
        g.end = 'delivered'
        g.score += Math.max(0, Math.round((CFG.day - g.t) * 3))
        g.events.push({ type: 'cleared', bonus: Math.max(0, Math.round((CFG.day - g.t) * 3)) })
    }
    return g
}

function hurt(g, by) {
    g.health--
    g.events.push({ type: 'sting', by })
    // A bee swatted mid-load drops its load. The cost of carelessness is the
    // trip you just flew, not a life — that is what makes wasps tense, not unfair.
    // THE load is the whole trip: pollen rides on the nectar (collect adds one
    // of each per flower), so a sting spills both or it spills nothing of the
    // trip (#6932 — clinging dust made the pollen clause of the README a lie).
    if (g.bee.nectar > 0 || g.bee.pollen > 0) {
        g.events.push({ type: 'spill', lost: g.bee.nectar, pollen: CFG.pollenDrop ? g.bee.pollen : 0 })
        g.bee.nectar = 0
        if (CFG.pollenDrop) g.bee.pollen = 0
    }
    g.scare = 6
    if (g.health <= 0) {
        g.end = 'stung'
        g.events.push({ type: 'down' })
    }
}

/**
 * The attract-mode brain. Pure, deterministic, and deliberately NOT given the
 * answer: it steers with the same turn rates and suffers the same wind the
 * player does. beecheck runs it to prove each garden is winnable, so a level
 * design that only looks fun but cannot be *flown* cannot ship.
 */
export function autopilot(g) {
    const b = g.bee
    if (g.end) return { yaw: 0, pitch: 0, thrust: false, uv: g.uv }
    if (b.stuck > 0) return { yaw: 0, pitch: 0.3, thrust: true, uv: g.uv }

    const sunLeft = CFG.day - g.t
    const mustBank = b.nectar >= CFG.carry || sunLeft < 22 || g.scare > 0
    g.uvGoal = false
    let target = null

    // wasps nearer than 9 m (their aggro): run. A bee does not out-turn a wasp, it out-dashes it.
    for (const w of g.world.wasps) {
        const wd = Math.hypot(w.x - b.x, w.z - b.z)
        if (wd < 9 && Math.abs(w.y - b.y) < 3) {
            const ad = Math.hypot(b.x - w.x, b.z - w.z) || 1
            let fx = b.x + (b.x - w.x) / ad * 14, fz = b.z + (b.z - w.z) / ad * 14
            const fd = Math.hypot(fx, fz)
            if (fd > CFG.radius * 0.7) { const s = CFG.radius * 0.7 / fd; fx *= s; fz *= s }
            target = { x: fx, z: fz, y: Math.min(CFG.skyMax, b.y + 2), flee: true }
            break
        }
    }
    if (!target) {
        if (mustBank) target = { x: 0, z: 0, y: Math.hypot(b.x, b.z) > 7 ? 3.8 : 1.2, home: true }
        else {
            // Sticky goal: a bee works ONE flower until it is dry. "Nearest
            // nectar each tick" made the bot mill between two blooms and never
            // fill the carry — it starved with a full meadow around it.
            const safe = (pool) => pool.filter(f => !g.world.wasps.some(w => Math.hypot(w.home.x - f.x, w.home.z - f.z) < 12))
            const held = g.world.flowers.find(f => f.id === g.goalId && f.nectar > 0)
            // #6939: the sticky goal yields to a headwind. A squall can displace the
            // bee tens of metres downwind; the wind blows from ONE direction, and the
            // cruise airspeed (thrust/drag ≈ 3.75 m/s) cannot make headway into
            // SUNNHY's peaks. Holding a flower 25 m upwind is a starvation stall the
            // squalls exposed — the bee hovered 12 s at 0 m/s progress with a full
            // meadow around it. A real bee drops the patch the wind has taken; the
            // hold only survives while the goal is close or the wind is not against it.
            let heldOk = held && safe([held]).length
            if (heldOk) {
                const [hwx, hwz] = windAt(g.world, g.t)
                const hx = held.x - b.x, hz = held.z - b.z
                const hd = Math.hypot(hx, hz) || 1
                // windAt returns the direction the wind blows TOWARD, so a headwind
                // is a NEGATIVE dot with the bee→flower vector.
                const head = -(hwx * hx + hwz * hz) / hd // m/s the wind pushes against us
                if (hd > 14 && head > 3.2) heldOk = false
            }
            const pool = safe(g.world.flowers)
            let best = heldOk ? held : null
            if (!best) {
                // #6939: wind-aware foraging. The wind blows from one fixed
                // direction, and a flower more than cruise airspeed (3.75 m/s)
                // upwind is one the bee cannot fly to except in a lull — a
                // squall once threw the bot 30 m downwind and the nearest-flower
                // rule sent it after a flower 16 m further upwind: 30 s pinned
                // against the boundary ring, zero delivered. Real bees work the
                // patch the wind offers; the same rule here, priced in metres.
                const [wex, wez] = windAt(g.world, g.t)
                let bs = Infinity
                for (const f of (pool.length ? pool : g.world.flowers)) {
                    if (f.nectar <= 0) continue
                    const risk = g.world.webs.some(w => Math.hypot(w.x - f.x, w.z - f.z) < 2.5) ? 4 : 0
                    const df = Math.hypot(f.x - b.x, f.z - b.z) || 1
                    const head = -(wex * (f.x - b.x) + wez * (f.z - b.z)) / df // m/s headwind to reach it
                    const d = df + risk + Math.max(0, head - 2.5) * 2.0
                    if (d < bs) { bs = d; best = f }
                }
            }
            if (!best) target = { x: 0, z: 0, y: Math.hypot(b.x, b.z) > 7 ? 3.8 : 1.2, home: true }
            else {
                g.goalId = best.id
                target = { x: best.x, z: best.z, y: best.stemH + 0.4 }
                if (best.uv) g.uvGoal = true
            }
        }
    }
    g.uv = g.uvGoal

    // steer toward a target with an optional waypoint around a web
    let tx = target.x, tz = target.z
    const dist = Math.hypot(tx - b.x, tz - b.z)
    for (const w of g.world.webs) {
        if (Math.abs(w.y - (target.y || 1.5)) > w.r + 1) continue
        const t = ((w.x - b.x) * (tx - b.x) + (w.z - b.z) * (tz - b.z)) / (dist * dist || 1)
        if (t < 0.05 || t > 0.95) continue
        const px = b.x + (tx - b.x) * t, pz = b.z + (tz - b.z) * t
        const cross = (tx - b.x) * (w.z - b.z) - (tz - b.z) * (w.x - b.x)
        if (Math.hypot(w.x - px, w.z - pz) < w.r + 1.2) {
            const side = cross >= 0 ? 1 : -1
            const nx = -(tz - b.z) / dist, nz = (tx - b.x) / dist
            tx = px + nx * side * (w.r + 2.2)
            tz = pz + nz * side * (w.r + 2.2)
        }
    }

    // wanted AIR velocity: position error drive, minus the wind that carries us
    const k = dist < 2.5 ? 1.5 : 2.2
    const [wx, wz] = windAt(g.world, g.t)
    let avx = (tx - b.x) * k - wx
    let avz = (tz - b.z) * k - wz
    let avy = ((target.y || 1.5) - b.y) * 2.2
    const want = Math.hypot(avx, avy, avz)
    if (want > CFG.maxSpeed * 0.85) { const s = CFG.maxSpeed * 0.85 / want; avx *= s; avz *= s; avy *= s }

    const yawWant = Math.atan2(avx, avz)
    let dyaw = yawWant - b.yaw
    while (dyaw > Math.PI) dyaw -= Math.PI * 2
    while (dyaw < -Math.PI) dyaw += Math.PI * 2
    const pitchWant = Math.max(-0.8, Math.min(0.8, Math.asin(Math.max(-1, Math.min(1, avy / (want || 1))))))
    const close = dist < 1.4 && Math.abs(b.y - (target.y || 1.5)) < 0.8

    return {
        yaw: Math.max(-1, Math.min(1, dyaw * 2.6)),
        pitch: Math.max(-1, Math.min(1, (pitchWant - b.pitch) * 2.6)),
        thrust: want > 0.45 || (close && Math.abs(b.y - (target.y || 1.5)) > 0.3),
        sprint: (target.flee && dist > 4) || (!target.flee && dist > 16 && Math.abs(dyaw) < 0.6),
        uv: g.uv,
    }
}
