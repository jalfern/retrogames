// CRATER HOP — the sim (#7423, slice 1). Pure module: no React, no DOM, no
// Math.random() anywhere. Every tick is a function of (state, pad) alone, and
// all world randomness comes from the seed via mulberry32 — so a contract
// reset(seed) replays exactly, and the check script proves the laws offline.
//
// The Moon Patrol core, provably: the terrain is a seeded heightmap; pod
// blasts and UFO bombs CARVE it (craters change the next jump's takeoff);
// the jeep jumps a parabola and lands on the ground that exists under it.
// Slice 1 ships: jeep, carvable craters, erupting pods, one patrolling UFO,
// level-clear at the world end. Slice 2 ships the last law of the issue:
// the pods HATCH CRAWLERS — every pod fire tick releases one crawler (while
// the cap holds) that tracks the jeep over the heightmap and leaps at it on
// a cooldown; the leap is the same parabolic law as the jeep's, at its own
// velocity, and the check pins it with a literal number. Slice 3 ships the
// vent law (honest gap #1): the ground spawns on a clock of its own — vents
// warn 55 ticks ahead of the jeep, then erupt a crawler while the cap holds,
// so the first crawler is alive at tick 121, 65 ticks before the first pod
// fire. Vents never carve: the carve law belongs to blasts, not to openings.
// Slice 4 ships the escalation and the climb law: levelLaws(level) ramps the
// cap and both clocks per level (level 1 unchanged), a grounded crawler climbs
// rising ground at a capped rate instead of snapping it magnetically, the leap
// commits a stats.leaps counter for the shell's whoosh, a vent whose placement
// lands past the right edge spawns clamped into a 30 px band inside it, and
// the bomb-on-crawler law (airbursts ignore crawlers) is pinned by the check.

import { seedRng } from '../../utils/gameContract.js'

// ---- world ----
export const W = 320
export const H = 180
export const WORLD_W = 4096
export const H_STEP = 8 // heightmap sample spacing
export const N_SAMPLES = WORLD_W / H_STEP + 1
export const SKY_MIN = 24 // terrain can never rise above this
export const GROUND_MIN = 88 // and never below this (craters cut down to it)
export const GRAV = 0.12 // world units per tick^2
export const JUMP_V = 2.6 // takeoff velocity — the parabola is provable
export const MAX_RUN = 2.1
export const ACCEL = 0.045
export const BRAKE = 0.07
export const FRICTION = 0.02
export const MAX_FALL = 4.2
export const CLIMB_LIMIT = 1.6 // ground rising faster than this blocks the axle
export const JEEP_W = 18
export const JEEP_H = 10

export const FIXED_DT = 1000 / 60

// ---- scoring / schedule ----
export const POINTS = { pod: 100, ufo: 200, crawler: 150, clear: 500, dist: 1 }
export const START_LIVES = 3
export const POD_PERIOD = 420 // ticks between pod eruptions (deterministic)
export const UFO_PERIOD = 2400 // ticks between UFO passes (deterministic)
export const BOMB_DROP_Y = 46 // UFO releases when it descends past this

// ---- crawlers (slice 2: the pods' living cargo) ----
// Every pod fire tick hatches one crawler while the cap holds. A crawler
// tracks the jeep along the heightmap at CRAWL_SPEED and, when the jeep is
// within LEAP_RANGE and the cooldown is spent, commits to a leap: the SAME
// parabolic integration as the jeep's jump (vy set, then gravity each tick,
// then y += vy) at CRAWLER_JUMP_V — so its apex is a literal number too:
// sum(2.2 - 0.12*(k-1), k=1..19) = 21.28 px. Contact kills; the cannon kills.
export const CRAWL_SPEED = 0.9
export const CRAWLER_JUMP_V = 2.2
export const LEAP_RANGE = 56 // horizontal distance at which a crawler leaps
export const LEAP_CD = 54 // ticks between leaps
export const CRAWL_BIRTH = 20 // ticks of grace after hatching before it can leap
export const MAX_CRAWLERS = 4 // level-1 alive cap — the screen stays readable

// ---- the climb law (slice 4) ----
// A grounded crawler snaps exactly on flat ground and downhill (the dip law).
// On rising ground it climbs at CRAWL_CLIMB px/tick at most: the step ahead is
// scaled so the vertical rate is capped, with a 0.3 px/tick creep floor — a
// wall slows a chaser and reads as a scrabble, never a magnetic snap, and the
// crawler is never trapped (progress stays > 0). The jeep's own wall law
// (CLIMB_LIMIT) is untouched: the asymmetry is the design.
export const CRAWL_CLIMB = 1.4
export const CRAWL_CREEP = 0.3 // the floor: legs never stop, even on a cliff

// ---- vents (slice 3: the ground spawns on a clock of its own) ----
// Independent of the pod clock: the first vent WARNS at tick 48 (the jeep
// still has 138 ticks before the first pod shell), then every VENT_PERIOD.
// A vent warns for 55 ticks — bulge, crack, dust, readable — then erupts for
// 18 ticks and the crawler climbs out. Same off-by-one shape as the pod's
// hatch story (120 + 41 + 26 - 1 = 186): the first vent crawler is alive at
// 48 + 55 + 18 - 1 = tick 120. The cap law is honest: at warn-end, if
// MAX_CRAWLERS are alive the vent fizzles (no fifth crawler). Placement is
// arithmetic off ventSeq — 90..229 px ahead — so the schedule is deterministic
// without a new rng stream. Vents never carve.
export const VENT_PERIOD = 260
export const VENT_WARN = 54 // warn ends when v.t > VENT_WARN (55 warn ticks)
export const VENT_ERUPT = 17 // crawler is out when v.t > VENT_ERUPT (18 erupt ticks)

// ---- the fleet escalates (slice 4) ----
// The original ramps pressure per level; ours reset everything the same way.
// levelLaws(level) is the ramp, and it is arithmetic — no new rng, so the
// schedule stays literal and seed-independent. Level 1 is byte-identical to
// the pre-slice-4 game: cap MAX_CRAWLERS (4), vent VENT_PERIOD (260), pod
// POD_PERIOD (420). The floors keep the endgame playable: the cap never
// passes 6 (the screen stays readable) and the periods never pass 140/280.
export function levelLaws(level) {
    const L = Math.max(1, Math.floor(level) || 1)
    return {
        cap: Math.min(MAX_CRAWLERS + 2, MAX_CRAWLERS - 1 + L), // 4, 5, 6, 6, ...
        ventPeriod: Math.max(140, VENT_PERIOD - 30 * (L - 1)), // 260, 230, 200, 170, 140, ...
        podPeriod: Math.max(280, POD_PERIOD - 40 * (L - 1)), // 420, 380, 340, 300, 280, ...
    }
}

// ---- terrain: seeded sines with integer cycles, so the map tiles the world ----
function terrainBase(seed) {
    const rng = seedRng(seed >>> 0)
    const a1 = rng() * Math.PI * 2
    const a2 = rng() * Math.PI * 2
    const a3 = rng() * Math.PI * 2
    const hs = []
    for (let i = 0; i < N_SAMPLES; i++) {
        const x = i * H_STEP
        let y = 128
        y += 16 * Math.sin((x / WORLD_W) * Math.PI * 2 * 3 + a1)
        y += 9 * Math.sin((x / WORLD_W) * Math.PI * 2 * 7 + a2)
        y += 4 * Math.sin((x / WORLD_W) * Math.PI * 2 * 17 + a3)
        hs.push(Math.max(SKY_MIN, Math.min(GROUND_MIN + 24, y)))
    }
    return hs
}

// Carve a bowl into the heightmap (crater law: blasts change the ground).
export function carve(hs, cx, radius, depth) {
    const i0 = Math.max(0, Math.floor((cx - radius) / H_STEP))
    const i1 = Math.min(N_SAMPLES - 1, Math.ceil((cx + radius) / H_STEP))
    for (let i = i0; i <= i1; i++) {
        const dx = (i * H_STEP - cx) / radius
        if (dx * dx <= 1) {
            const bowl = Math.cos(dx * Math.PI * 0.5) // 1 at center, 0 at rim
            const cut = depth * bowl
            hs[i] = Math.max(GROUND_MIN, hs[i] + cut)
        }
    }
}

export function groundAt(hs, x) {
    if (x <= 0) return hs[0]
    if (x >= WORLD_W) return hs[N_SAMPLES - 1]
    const i = Math.floor(x / H_STEP)
    const t = (x - i * H_STEP) / H_STEP
    return hs[i] * (1 - t) + hs[Math.min(N_SAMPLES - 1, i + 1)] * t
}

// Slope of the ground under the axle (ground rises to the right = positive).
function slopeAt(hs, x) {
    return (groundAt(hs, x + 4) - groundAt(hs, x - 4)) / 8
}

// ---- entities ----
export function makeGame({ seed, level = 1 }) {
    const s = seed >>> 0
    const terrain = terrainBase(s)
    const laws = levelLaws(level)
    return {
        seed: s,
        tick: 0,
        phase: 'play', // play | dying | clear
        level,
        score: 0,
        lives: START_LIVES,
        done: false,
        terrain,
        cam: 0,
        cap: laws.cap, // slice 4: the alive cap is a law of the level, not a constant
        ventPeriod: laws.ventPeriod,
        podPeriod: laws.podPeriod,
        jeep: {
            x: 40, y: groundAt(terrain, 40), vy: 0, vx: 0,
            grounded: true, suspended: 0, // suspension wobble on landing
            dead: 0, invuln: 0, face: 1,
        },
        pods: [], podTimer: 120, podSeq: 0,
        ufo: null, ufoTimer: 600,
        vents: [], ventTimer: 48, ventSeq: 0, // slice 3: the ground's own clock
        shots: [], bombs: [], booms: [], crawlers: [],
        stats: { kills: 0, craters: 0, jumps: 0, hatched: 0, leaps: 0 }, // hatched: pods + vents; leaps: slice 4's whoosh edge
    }
}

function spawnPod(gs, x) {
    gs.pods.push({ x, phase: 'rise', t: 0, hp: 1, cooldown: 90 })
    gs.podSeq++
}

function spawnUfo(gs) {
    const y = 34 + (gs.podSeq % 3) * 6 // deterministic variation per pass
    gs.ufo = { x: gs.jeep.x + W + 40, y, dir: -1, dropped: 0 }
}

function boom(gs, x, y, r, depth, kind) {
    carve(gs.terrain, x, r, depth)
    gs.booms.push({ x, y, t: 0, kind })
    gs.stats.craters++
}

function killJeep(gs) {
    if (gs.jeep.invuln > 0 || gs.phase !== 'play') return
    gs.jeep.dead = 70
    gs.phase = 'dying'
    gs.lives--
    boom(gs, gs.jeep.x, gs.jeep.y - 4, 14, 8, 'death')
}

// ---- one tick ----
export function step(gs, pad) {
    if (gs.phase === 'clear' || gs.phase === 'dead') return
    gs.tick++
    const j = gs.jeep

    // --- jeep control ---
    const dir = (pad.right ? 1 : 0) - (pad.left ? 1 : 0)
    if (j.grounded) {
        if (dir > 0) j.vx = Math.min(MAX_RUN, j.vx + ACCEL)
        else if (dir < 0) j.vx = Math.max(-MAX_RUN * 0.6, j.vx - BRAKE)
        else j.vx *= 1 - FRICTION
        if (pad.a && j.vy === 0) {
            j.vy = -JUMP_V
            j.grounded = false
            gs.stats.jumps++
        }
    } else {
        if (dir > 0) j.vx = Math.min(MAX_RUN, j.vx + ACCEL * 0.5)
        if (dir < 0) j.vx = Math.max(-MAX_RUN, j.vx - ACCEL * 0.5)
        j.vy = Math.min(MAX_FALL, j.vy + GRAV)
    }

    j.x = Math.max(8, Math.min(WORLD_W - 8, j.x + j.vx))
    j.y += j.vy

    // --- terrain contact: snap, climb-rate limit, rim-launch ---
    const g = groundAt(gs.terrain, j.x)
    if (j.y >= g) {
        const rising = groundAt(gs.terrain, j.x + 6) - groundAt(gs.terrain, j.x - 6)
        if (j.vy > 0 && rising > CLIMB_LIMIT * 2 && !j.grounded) {
            // slammed into a crater wall mid-fall: die against it
            killJeep(gs)
        }
        j.y = g
        j.vy = 0
        if (!j.grounded) {
            j.grounded = true
            j.suspended = 6 // damped suspension wobble, cosmetic but deterministic
        }
    } else if (j.grounded) {
        // drove off a rim: launch with the slope's upward kick
        const sl = slopeAt(gs.terrain, j.x)
        j.grounded = false
        j.vy = Math.min(0, j.vx * sl) - 0.2
    }
    j.suspended = Math.max(0, j.suspended - 1)

    // --- pods: erupt on a deterministic schedule, shoot at the jeep ---
    if (--gs.podTimer <= 0) {
        gs.podTimer = gs.podPeriod // slice 4: the level's own clock
        const ahead = j.x + 120 + ((gs.podSeq * 137) % 160)
        if (ahead < WORLD_W - 60) spawnPod(gs, ahead)
    }
    for (const p of gs.pods) {
        p.t++
        if (p.phase === 'rise') {
            if (p.t > 40) { p.phase = 'aim'; p.t = 0 }
        } else if (p.phase === 'aim') {
            if (p.t > 25) {
                // fire one shot at the jeep's current position
                const px = j.x - p.x
                const py = (j.y - 4) - (groundAt(gs.terrain, p.x) - 14)
                const d = Math.hypot(px, py) || 1
                p.bx = p.x
                p.by = groundAt(gs.terrain, p.x) - 14
                p.vx = (px / d) * 2.2
                p.vy = (py / d) * 2.2
                p.shot = true
                // slice 2: the pod's living cargo — every fire tick releases
                // one crawler while the cap holds (deterministic: the fire
                // tick itself is the pod schedule's own number)
                if (gs.crawlers.length < gs.cap) { // slice 4: the level's cap
                    gs.crawlers.push({
                        x: p.x, y: groundAt(gs.terrain, p.x),
                        vx: 0, vy: 0, grounded: true,
                        leapCd: LEAP_CD, birth: 0, face: -1, dead: false,
                    })
                    gs.stats.hatched++
                }
                p.phase = 'cool'
                p.t = 0
            }
        } else if (p.phase === 'cool' && p.t > p.cooldown) { p.phase = 'rise'; p.t = 0 }
        if (p.shot) {
            p.bx += p.vx
            p.by += p.vy
            if (Math.abs(p.bx - j.x) < 10 && Math.abs(p.by - (j.y - 4)) < 9) {
                p.shot = false
                killJeep(gs)
            }
            if (p.by > groundAt(gs.terrain, p.bx)) {
                p.shot = false
                boom(gs, p.bx, p.by, 10, 6, 'podmiss')
            }
        }
    }

    // --- vents: the ground spawns on a clock of its own (slice 3) ---
    // Warn 55 ticks (readable: bulge, crack, dust), then erupt 18 and the
    // crawler climbs out — the same crawler laws from the same tick it is
    // born. The cap law is checked at warn-end: a full cap fizzles the vent
    // (no fifth crawler). Vents never carve — openings are not blasts.
    if (--gs.ventTimer <= 0) {
        gs.ventTimer = gs.ventPeriod // slice 4: the level's own clock
        const ahead = j.x + 90 + ((gs.ventSeq * 197) % 140)
        if (ahead < WORLD_W - 60) {
            // slice 4: the warn begins on-screen — a vent whose arithmetic
            // lands past the right edge spawns in a 30 px band inside it
            // (spread by seq, so two clamped vents never share a spot).
            // The idle-jeep placement (cam + 314 never binds below +229)
            // keeps the literal 130/187/244 schedule.
            const band = (gs.ventSeq * 61) % 30
            const x = Math.min(ahead, gs.cam + W - 6 - band)
            gs.vents.push({ x, phase: 'warn', t: 0 })
            gs.ventSeq++
        }
    }
    for (const v of gs.vents) {
        v.t++
        if (v.phase === 'warn') {
            if (v.t > VENT_WARN) {
                if (gs.crawlers.length < gs.cap) { v.phase = 'erupt'; v.t = 0 } // slice 4: the level's cap
                else v.done = true // fizzled: the ground holds its cargo
            }
        } else if (v.phase === 'erupt') {
            if (v.t > VENT_ERUPT) {
                gs.crawlers.push({
                    x: v.x, y: groundAt(gs.terrain, v.x),
                    vx: 0, vy: 0, grounded: true,
                    leapCd: LEAP_CD, birth: 0, face: -1, dead: false,
                })
                gs.stats.hatched++
                v.done = true
            }
        }
    }
    gs.vents = gs.vents.filter((v) => !v.done)

    // --- crawlers: track the jeep over the heightmap, leap at it (slice 2) ---
    for (const c of gs.crawlers) {
        c.birth++
        const dx = j.x - c.x
        const dir = dx === 0 ? c.face : Math.sign(dx)
        c.face = dir
        if (c.grounded) {
            // slice 4's climb law: flat and downhill keep the exact snap;
            // rising ground scales the step so the vertical climb rate is
            // capped — a wall slows the chaser and reads as a scrabble, and
            // the creep floor means progress never stops (never trapped).
            const gHere = groundAt(gs.terrain, c.x)
            const gNext = groundAt(gs.terrain, c.x + dir * CRAWL_SPEED)
            const rise = gHere - gNext // positive = the ground ahead rises
            const speed = rise > CRAWL_CLIMB
                ? Math.max(CRAWL_CREEP, (CRAWL_SPEED * CRAWL_CLIMB) / rise)
                : CRAWL_SPEED
            c.vx = dir * speed
            if (c.leapCd > 0) c.leapCd--
            else if (c.birth > CRAWL_BIRTH && Math.abs(dx) < LEAP_RANGE) {
                // commit to the arc — the jeep's own parabolic law at the
                // crawler's velocity: vy set here, gravity every tick after
                c.vy = -CRAWLER_JUMP_V
                c.grounded = false
                c.leapCd = LEAP_CD
                gs.stats.leaps++ // slice 4: the whoosh edge for the shell
            }
        } else {
            c.vy = Math.min(MAX_FALL, c.vy + GRAV)
        }
        c.x = Math.max(4, Math.min(WORLD_W - 4, c.x + c.vx))
        c.y += c.vy
        if (c.grounded) {
            c.y = groundAt(gs.terrain, c.x) // exact heightmap tracking — never floats over dips
        } else {
            const cg = groundAt(gs.terrain, c.x)
            if (c.y >= cg) { c.y = cg; c.vy = 0; c.grounded = true }
        }
        // contact detonates the crawler on the jeep — the bomb's own law
        if (!c.dead && Math.abs(c.x - j.x) < 9 && Math.abs(c.y - j.y) < 8) {
            c.dead = true
            killJeep(gs)
        }
    }

    // --- UFO: crosses on a deterministic schedule, bombs carve ---
    if (!gs.ufo && --gs.ufoTimer <= 0) {
        gs.ufoTimer = UFO_PERIOD
        spawnUfo(gs)
    }
    if (gs.ufo) {
        const u = gs.ufo
        u.x += u.dir * 1.4
        if (!u.dropped && u.y >= BOMB_DROP_Y) {
            u.dropped = 1
            gs.bombs.push({ x: u.x, y: u.y + 4, vy: 0 })
        }
        if (u.x < gs.cam - 60 || u.x > gs.cam + W + 80) gs.ufo = null
    }
    for (const b of gs.bombs) {
        b.vy = Math.min(MAX_FALL, b.vy + GRAV)
        b.y += b.vy
        if (Math.abs(b.x - j.x) < 10 && Math.abs(b.y - (j.y - 4)) < 9) {
            b.done = true
            killJeep(gs)
        }
        if (b.y >= groundAt(gs.terrain, b.x)) {
            b.done = true
            boom(gs, b.x, b.y, 13, 9, 'bomb')
        }
    }
    gs.bombs = gs.bombs.filter((b) => !b.done)

    // --- shots: the jeep's cannon kills pods and the UFO ---
    for (const sh of gs.shots) {
        sh.x += 3.4
        for (const p of gs.pods) {
            if (!p.dead && Math.abs(sh.x - p.x) < 8 && Math.abs(sh.y - (groundAt(gs.terrain, p.x) - 10)) < 14) {
                sh.done = true
                p.dead = true
                gs.score += POINTS.pod
                gs.stats.kills++
                boom(gs, p.x, groundAt(gs.terrain, p.x) - 8, 9, 6, 'pod')
            }
        }
        for (const c of gs.crawlers) {
            if (!c.dead && Math.abs(sh.x - c.x) < 8 && Math.abs(sh.y - (c.y - 5)) < 10) {
                sh.done = true
                c.dead = true
                gs.score += POINTS.crawler
                gs.stats.kills++
                // a crawler's death is a flash, not a blast — it does not
                // carve (the carve law belongs to pods, bombs and deaths)
                gs.booms.push({ x: c.x, y: c.y - 5, t: 0, kind: 'crawler' })
            }
        }
        if (gs.ufo && Math.abs(sh.x - gs.ufo.x) < 12 && Math.abs(sh.y - gs.ufo.y) < 8) {
            sh.done = true
            gs.ufo = null
            gs.score += POINTS.ufo
            gs.stats.kills++
            boom(gs, j.x + 60, 40, 8, 5, 'ufo')
        }
        if (sh.x > gs.cam + W + 20) sh.done = true
    }
    gs.shots = gs.shots.filter((sh) => !sh.done)
    gs.pods = gs.pods.filter((p) => !p.dead)
    gs.crawlers = gs.crawlers.filter((c) => !c.dead && c.x > gs.cam - 40 && c.x < gs.cam + W + 120)
    gs.booms = gs.booms.filter((b) => (b.t++, b.t < 26))

    // --- firing (B button, per the VirtualControls secondAction codec) ---
    if (pad.b && gs.tick % 6 === 0) {
        gs.shots.push({ x: j.x + JEEP_W, y: j.y - 5 })
    }

    // --- death / respawn / clear ---
    if (gs.phase === 'dying') {
        if (--j.dead <= 0) {
            if (gs.lives <= 0) {
                gs.phase = 'dead'
                gs.done = true
            } else {
                j.x = Math.max(40, j.x - 60)
                j.y = groundAt(gs.terrain, j.x)
                j.vy = 0; j.vx = 0
                j.grounded = true
                j.invuln = 120
                gs.phase = 'play'
            }
        }
    }
    j.invuln = Math.max(0, j.invuln - 1)

    if (j.x >= WORLD_W - 24) {
        gs.score += POINTS.clear
        gs.level++
        gs.phase = 'clear'
        gs.done = false // the shell advances to the next level
    }

    // --- camera: follow the jeep, never rewind ---
    const target = Math.max(0, Math.min(WORLD_W - W, j.x - W * 0.35))
    gs.cam = Math.max(gs.cam, target)

    // distance score, per whole unit traveled
    gs.score += j.vx > 0 ? POINTS.dist : 0
}

// ---- next-level handoff: same jeep, fresh terrain, keep score/lives ----
export function nextLevel(gs) {
    const s = (gs.seed + gs.level * 7919) >>> 0
    const kept = { score: gs.score, lives: gs.lives, level: gs.level, kills: gs.stats.kills }
    const g = makeGame({ seed: s, level: kept.level }) // slice 4: the laws ride along
    g.score = kept.score
    g.lives = kept.lives
    g.stats.kills = kept.kills
    return g
}

export function stateHash(gs) {
    const s = JSON.stringify({
        tick: gs.tick, phase: gs.phase, level: gs.level, score: gs.score, lives: gs.lives,
        jx: Math.round(gs.jeep.x * 100), jy: Math.round(gs.jeep.y * 100),
        jvy: Math.round(gs.jeep.vy * 100), jg: gs.jeep.grounded ? 1 : 0,
        cam: Math.round(gs.cam),
        pods: gs.pods.map((p) => `${Math.round(p.x)},${p.phase},${p.t}`),
        vents: gs.vents.map((v) => `${Math.round(v.x)},${v.phase},${v.t}`),
        crawlers: gs.crawlers.map((c) => `${Math.round(c.x)},${Math.round(c.y)},${c.grounded ? 1 : 0}`),
        ufo: gs.ufo ? `${Math.round(gs.ufo.x)},${Math.round(gs.ufo.y)},${gs.ufo.dropped}` : null,
        shots: gs.shots.length, bombs: gs.bombs.length, booms: gs.booms.length,
    })
    let h = 2166136261
    for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619) }
    return (h >>> 0).toString(16)
}