// OUT RUN — sim.js : the whole game as one pure function of (state, input).
// No DOM, no React, no canvas, no Math.random — a seeded state LCG only. This is
// the exact module scripts/outruncheck.mjs imports in Node, so what the harness
// proves winnable is the exact road the cabinet drives, tick for tick.
//
// THE CONTRACT (the arcade's, honoured):
// - THE TIMER IS THE ONLY KILLER. The clock drains every tick; each checkpoint
//   reached bankes time and opens the fork. There are no lives — you lose when
//   the clock hits zero, you win by crossing the depth-5 goal gantry alive.
// - GEARS. LOW pulls hardest and claws the hairpins (strong accel, low ceiling);
//   HIGH carries the real top end (weak low-end, big ceiling). Downshift to get
//   out of a corner, upshift on the straights — the gear is a two-state decision
//   the whole run turns on.
// - THE TACH AND THE REV-LAUNCH (#13350): the HUD's rev blocks (white/green/red)
//   read engine pressure — the green band is the cabinet's cue section. From a
//   dead stop the pedal winds the ENGINE; bank green time and the clutch pays a
//   launch boost (the manual's dead-stop rev law).
// - CENTRIFUGAL FORCE. A curve pushes you OUTWARD in proportion to speed; hold
//   the line or the road leaves you and you land in the grass (where it drags),
//   and off the tarmac the roadside props flip the car.
// - A ROADSIDE HIT FLIPS THE CAR (the couple tumble out) — a heavy penalty: the
//   car spins helplessly, you nearly stop, and you pay seconds. A traffic hit is
//   lighter — you bog down. Both cost time; only the clock can end the run.
// - THE FORK decides your column, and your column decides the country.
// - THE SCORE PAYS LIKE THE CABINET (#13341): it ticks with speed on the
//   tarmac, pays a fixed bonus per car cleanly overtaken, and pays nothing at
//   all while a wheel is off the road.

import { buildStage, SEG_LEN, ROAD_W, LANES, laneX } from './road.js'

export const W = 512
export const H = 288
export const HORIZON = Math.round(H * 0.42)

export const HIGH_TOP = 6000            // world z-units / second
export const LOW_TOP = 2600
export const ACCEL_LOW = 2600
export const ACCEL_HIGH = 1500
export const BRAKE = 5200
export const COAST = 550
export const OFFROAD_MAX = 1500
export const OFFROAD_DRAG = 2600
export const STEER = 2.4              // lateral fraction / second at full speed
export const CENTRIF = 0.5
export const KMH = (spd) => Math.round(spd / HIGH_TOP * 305)   // face plate: HIGH top ≈ 305 km/h

// THE SCORE LEGS (#13341). The cabinet's manual score table pays a fixed
// 20,000 per car overtaken — any vehicle type — and nothing at all while a
// wheel is off the tarmac. 20,000 rescaled to this build's face: the arcade's
// top-speed tick is 28,800/s, so 20,000 ≈ 0.7 s of wide-open driving; at this
// build's ~300/s top-speed tick that is 200. The off-road zero is literal.
export const OVERTAKE_BONUS = 200

// THE TACHOMETER + THE REV-LAUNCH (#13350). The cabinet's HUD carries a rev
// counter "measured by a set of blocks which will rise and fall according to
// your speed generated engine pressure", divided into white, green and red
// sections — and the green band IS the shift cue (~160 km/h, "three green
// bars"). The manual's start-line law: "Players can also 'rev' the engine
// from a dead stop to gain faster acceleration, provided they can keep the
// RPMs near the green section until the vehicle begins moving." So from rest
// the pedal winds the ENGINE (the clutch holds the car) until the revs pass
// the band top; green time banked at rest pays a launch boost, a flat-floor
// launch — which sweeps the band in ~0.13 s — pays nothing.
export const TACH = {
    idle: 0.1,          // revs at rest, pedal off
    wind: 1.5,          // revs/s the pedal winds the engine from rest
    decay: 0.55,        // revs/s the engine falls, pedal off at rest
    greenLo: 0.45,      // the green band — the cabinet's cue section
    greenHi: 0.65,      //   (brackets ~160 km/h on the HIGH face: 118–186)
    breakaway: 0.67,    // the clutch lets go the moment the revs pass the band top
    holdMin: 0.25,      // seconds of banked green time a launch must carry
    launchTicks: 45,    // the boost window off the line (0.75 s)
    launchMult: 1.5,    // acceleration multiplier inside the window
}

export const CFG = {
    START_TIME: 24,
    brake: true,
    centrifugal: true,               // curves push you outward
    offroadDrag: true,             // grass slows you
    trafficCrash: true,            // a rear-end bog is real
    flipCrash: true,               // hitting a roadside prop spins the car
    spinLock: true,                // you cannot steer mid-spin
    gearCeil: true,                // LOW genuinely caps your top speed
    revLaunch: true,               // the clutch winds the engine; banked green time pays (#13350)
    // switches the harness mutates to prove each rule is load-bearing; all true in play
}

const CAR_W = 0.42                  // traffic car half-width, in fractions of ROAD_W
const PROP_W = 0.26                 // roadside prop hit half-width
const VERGE = 2.4                 // hard edge of the drivable verge

const rand = (g) => { g._rs = (Math.imul(g._rs, 1664525) + 1013904223) >>> 0; return g._rs / 4294967296 }

export function push(g, e) { if (!g.search) g.events.push(e) }

function loadStage(g, depth, col) {
    const st = buildStage(depth, col)
    g.stage = st
    g.depth = depth
    g.col = col
    g.position = 0
    g.forkOpen = false
    g.spin = 0
    g.spinDir = 0
    g.flip = 0
    g._rs = (st.id * 2654435761 + 99991) >>> 0
    g.cars = st.cars.map((c) => ({ pos: c.f * st.length, lane: c.lane, spd: c.spd * HIGH_TOP, hue: c.hue, hit: false }))
    push(g, { type: 'stage', depth, col, id: st.id, name: st.theme.name, bonus: st.timeBonus })
}

export function makeGame(seed = 0) {
    const g = {
        seed, tick: 0,
        depth: 0, col: 0, stage: null,
        position: 0, speed: 0, playerX: 0, gear: 1,
        braking: false,
        rpm: TACH.idle, revHold: 0, launch: 0,
        timeLeft: CFG.START_TIME, score: 0, dist: 0, crashes: 0, distanceKm: 0,
        spin: 0, spinDir: 0, flip: 0, offroad: false,
        forkOpen: false, forkSide: 0, stagesDone: 0,
        end: null, win: false,
        cars: [], _rs: 1, events: [],
    }
    loadStage(g, 0, 0)
    return g
}

// the hash of everything a future branch could depend on — identical scripts on
// identical seeds MUST hash identical at every tick.
export function stateHash(g) {
    let h = 0x811c9dc5
    const add = (str) => { for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 0x01000193) } }
    add(`${g.tick}|${g.depth}|${g.col}|${g.position.toFixed(2)}|${g.speed.toFixed(2)}|${g.playerX.toFixed(3)}|${g.gear}|${g.timeLeft.toFixed(2)}|${g.score}|${g.crashes}|${g.spin}|${g.flip}|${g.offroad ? 1 : 0}|${g.forkSide}|${g.stagesDone}|${g._rs}|${g.end}|t${g.rpm.toFixed(3)}|${g.revHold.toFixed(2)}|${g.launch}`)
    for (const c of g.cars) add(`|c${c.pos.toFixed(1)},${c.lane},${c.spd.toFixed(1)},${c.hit ? 1 : 0}`)
    return (h >>> 0).toString(16)
}

// one crash. flip=true is a roadside tumble (hard); flip=false is a traffic bog.
function crash(g, what, flip) {
    if (g.spin > 0 || g.end) return
    g.crashes++
    if (flip && CFG.flipCrash) {
        g.speed *= 0.12
        g.spin = 54
        g.flip = 54
        g.spinDir = g.playerX >= 0 ? 1 : -1
        g.timeLeft -= 4
        g.position -= 120                       // shoved back off the prop
        push(g, { type: 'flip', what, x: g.playerX, t: g.tick })
    } else if (CFG.trafficCrash) {
        g.speed *= 0.34
        g.spin = 26
        g.spinDir = g.playerX >= 0 ? 1 : -1
        g.timeLeft -= 2
        push(g, { type: 'crash', what, x: g.playerX, t: g.tick })
    }
    if (g.timeLeft <= 0) endGame(g, false)
}

function endGame(g, win) {
    if (g.end) return
    g.end = win ? 'win' : 'dead'
    g.win = win
    if (win) g.score += Math.round(g.timeLeft * 100)     // the arcade's big finisher bonus
    push(g, { type: win ? 'win' : 'over', score: g.score, timeLeft: Math.max(0, g.timeLeft) })
}

// inp = { steer: -1..1, gas: 0..1 (a bool is fine), brake: 0..1 (a bool is fine), gear: 0|1 }
export function step(g, inp = {}) {
    if (g.end) return
    const dt = 1 / 60
    g.tick++
    g.timeLeft -= dt

    // ---- longitudinal ----
    const wasRest = g.speed <= 0
    const top = (CFG.gearCeil && g.gear === 0) ? LOW_TOP : HIGH_TOP
    const accel = (g.gear === 0 ? ACCEL_LOW : ACCEL_HIGH) * (CFG.revLaunch && g.launch > 0 ? TACH.launchMult : 1)
    const locked = CFG.spinLock && g.spin > 0
    let gas = 0
    if (locked) {
        g.speed -= COAST * 3 * dt
        g.spin--
        if (g.flip > 0) g.flip--
        g.braking = false                      // mid-spin there is no driver on the pedals
    } else {
        g.gear = inp.gear === 0 ? 0 : 1
        // Gas/brake accept 0..1 (the trigger values, #290 step 4); booleans
        // are exactly 1, so the digital path is unchanged.
        gas = typeof inp.gas === 'number' ? inp.gas : (inp.gas ? 1 : 0)
        const brake = typeof inp.brake === 'number' ? inp.brake : (inp.brake ? 1 : 0)
        // #283 item 6: the brake light follows the PHYSICAL rule — lit while the
        // brake is applied to a moving car, out at rest and with the rule muted.
        // The renderer blits the glowing cluster off this flag.
        g.braking = brake > 0 && CFG.brake && g.speed > 0
        // #13350: from rest the pedal winds the ENGINE, not the wheels — the
        // clutch holds the car until the revs pass the top of the green band.
        const winding = CFG.revLaunch && g.speed <= 0 && gas > 0 && g.rpm < TACH.breakaway
        if (gas > 0 && !winding) g.speed += accel * dt * gas
        else if (gas <= 0) g.speed -= COAST * dt
        if (brake > 0 && CFG.brake) g.speed -= BRAKE * dt * brake
    }
    g.speed = Math.max(0, Math.min(top, g.speed))

    // ---- the tachometer (#13350 item 1): engine pressure, the cabinet's blocks ----
    // The bank must be captured BEFORE the rpm block: on the breakaway tick the
    // car is already moving, so the rolling branch below would zero the bank
    // before the breakaway check reads it.
    const banked = g.revHold
    if (!wasRest && g.speed <= 0) g.revHold = 0            // braked to a stop: the bank is gone
    if (locked) {
        g.rpm = Math.max(TACH.idle, g.rpm - 2 * dt)       // the engine bogs mid-spin
        g.revHold = 0
    } else if (g.speed <= 0) {
        if (gas > 0) g.rpm = Math.min(1, g.rpm + TACH.wind * gas * dt)
        else g.rpm = Math.max(TACH.idle, g.rpm - TACH.decay * dt)
        // green time at rest is the bank the manual's rev-launch law spends
        if (g.rpm >= TACH.greenLo && g.rpm <= TACH.greenHi) g.revHold += dt
    } else {
        // rolling: pressure tracks the road — redline at the face plate's top
        g.rpm = Math.min(1, TACH.idle + 0.9 * (g.speed / HIGH_TOP))
        g.revHold = 0
    }
    // the breakaway tick: the banked green time pays — or it paid for nothing
    if (wasRest && g.speed > 0) {
        if (CFG.revLaunch && banked >= TACH.holdMin) {
            g.launch = TACH.launchTicks
            push(g, { type: 'launch', t: g.tick })
        }
        g.revHold = 0
    }
    if (g.launch > 0) g.launch--

    // ---- lateral: steer against the centrifugal push of the curve ----
    const seg = g.stage.segs[Math.min(g.stage.segCount - 1, Math.floor(g.position / SEG_LEN))]
    const speedFrac = g.speed / HIGH_TOP
    if (!locked) g.playerX += (inp.steer || 0) * STEER * speedFrac * dt
    if (CFG.centrifugal) g.playerX -= seg.curve * speedFrac * CENTRIF * dt
    g.playerX = Math.max(-VERGE, Math.min(VERGE, g.playerX))

    // ---- off the tarmac the grass drags ----
    g.offroad = Math.abs(g.playerX) > 1
    if (g.offroad && CFG.offroadDrag && g.speed > OFFROAD_MAX) g.speed -= OFFROAD_DRAG * dt

    // ---- traffic ----
    for (const c of g.cars) {
        c.pos += c.spd * dt
        if (c.pos < g.position - 500) {          // fell behind: recycle to fresh traffic ahead
            c.pos = g.position + SEG_LEN * (140 + rand(g) * 90)
            c.lane = Math.floor(rand(g) * LANES)
            // the recycled car keeps the STAGE's pace band (#13283) — a deep
            // stage's traffic no longer flattens to the global crawl on recycle
            const b = g.stage.band
            c.spd = (b.lo + rand(g) * (b.hi - b.lo)) * HIGH_TOP
            c.hit = false
            c.passed = false                     // a fresh car ahead is payable again (#13341)
        }
        if (!c.hit && Math.abs(c.pos - g.position) < SEG_LEN && Math.abs(laneX(c.lane) - g.playerX) < CAR_W) {
            c.hit = true
            c.pos = g.position - 600
            crash(g, 'traffic', false)
        }
        // the cabinet's overtake leg (#13341): a car cleanly passed — you cross
        // it from ahead, it is not the one you hit — pays OVERTAKE_BONUS once;
        // the margin keeps the nose-at-the-bumper start line from paying.
        if (!c.hit && !c.passed && c.pos < g.position - 60) {
            c.passed = true
            g.score += OVERTAKE_BONUS
        }
    }

    // ---- roadside props (only bite when you are actually off the racing line) ----
    if (g.spin <= 0) {
        const i0 = Math.floor(g.position / SEG_LEN)
        for (let k = 0; k <= 1; k++) {
            const s = g.stage.segs[i0 + k]
            if (!s) continue
            for (const sp of s.sprites) {
                if (sp.type === 'goal') continue
                if (Math.abs(sp.offset - g.playerX) < PROP_W) {
                    const z = (i0 + k) * SEG_LEN
                    if (Math.abs(z - g.position) < SEG_LEN * 0.7) { crash(g, sp.type, true); break }
                }
            }
            if (g.spin > 0) break
        }
    }

    // ---- forward motion + score ----
    const move = g.speed * dt
    g.position += move
    g.dist += move
    g.distanceKm = g.dist / 100000
    // the cabinet's off-road leg (#13341): wheels off the tarmac score nothing
    // — the shortcut costs points, as the manual's score table law has it.
    g.score += g.offroad ? 0 : speedFrac * move * 0.05

    // ---- the fork island opens on the run-in to a checkpoint ----
    if (g.position > g.stage.forkFrom * SEG_LEN && g.depth < 4) g.forkOpen = true

    // ---- the checkpoint line ----
    if (g.position >= g.stage.length) {
        g.timeLeft += g.stage.timeBonus
        g.stagesDone++
        push(g, { type: 'checkpoint', depth: g.depth, col: g.col, bonus: g.stage.timeBonus, timeLeft: Math.round(g.timeLeft) })
        if (g.depth >= 4) {
            endGame(g, true)
        } else {
            g.forkSide = g.playerX < 0 ? 0 : 1        // LEFT keeps the column, RIGHT takes the harder one
            push(g, { type: 'fork', side: g.forkSide ? 'RIGHT' : 'LEFT', to: g.col + g.forkSide })
            loadStage(g, g.depth + 1, g.col + g.forkSide)
        }
    }

    if (g.timeLeft <= 0) endGame(g, false)
}
