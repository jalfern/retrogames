// leanmachinecheck — LEAN MACHINE (#7424, slice 1) audited in plain Node,
// no browser.
//
// The contract: sim.js is pure (deterministic ticks, all randomness from the
// seed, JSON-copyable state), so the lean-to-steer transfer, the throttle/
// brake laws, the pinned traffic schedule, the gate timer and the
// winnability proof are all provable offline against the SAME code the tab
// runs. Expectations are LITERAL numbers, not the sim's own constants — a
// check that imports the number it audits cannot see the number change. The
// attract autopilot IS the proof: plan() reaching the first gate clean is
// the traversability law.

import {
    makeGame, makeRoad, makeHills, step, stateHash, plan, debugPlace, relZ,
    W, H, FIXED_DT, SEG_LEN, SEGS, LOOP, MAX_SPEED,
    TIME_START, GATE_BONUS, GATE_SEGS, CAR_COUNT, CRASH_SPEED, CRASH_INVULN,
    STAGE_SEGS, STAGE_LEN,
} from '../src/games/LeanMachine/sim.js'
import { crestScan } from '../src/games/LeanMachine/art.js'
import { Report } from './lib/harness.mjs'
import { readFileSync } from 'node:fs'
import { spawnSync } from 'node:child_process'
import { plant, pull } from './lib/mutateguard.mjs'

const r = new Report('leanmachinecheck')

const NEUTRAL = {}
const DT = 1 / 60
const run = (s, pad, n) => { for (let i = 0; i < n; i++) step(s, pad) }

// ---- literal constants (the rules, not the constants) ---------------------
r.check('the frame is 640x360 at a fixed 60Hz step', W === 640 && H === 360 && FIXED_DT === 1000 / 60, `${W}x${H}`)
r.check('the loop is 1200 segments of 200 units (240000 per lap)', SEGS === 1200 && SEG_LEN === 200 && LOOP === 240000, `${SEGS}x${SEG_LEN}`)
r.check('top speed is 6000 u/s', MAX_SPEED === 6000, `${MAX_SPEED}`)
r.check('the clock starts at 30s and a gate buys 12s', TIME_START === 30 && GATE_BONUS === 12, `${TIME_START}/${GATE_BONUS}`)
r.check('there are three gates per lap, at segments 300/650/1000', GATE_SEGS.length === 3 && GATE_SEGS[0] === 300 && GATE_SEGS[1] === 650 && GATE_SEGS[2] === 1000, JSON.stringify(GATE_SEGS))
r.check('24 traffic cars, pinned speeds in [2200, 3800]', CAR_COUNT === 24, `${CAR_COUNT}`)
{
    const s = makeGame({ seed: 1 })
    r.check('a fresh run: tick 0, playing, stopped, centre, 30s on the clock',
        s.tick === 0 && s.phase === 'play' && s.speed === 0 && s.x === 0 && s.lean === 0 && s.timeLeft === 30 && s.score === 0 && s.checks === 0,
        JSON.stringify({ tick: s.tick, speed: s.speed, x: s.x, timeLeft: s.timeLeft }))
    r.check('the traffic schedule is pinned: 24 cars, with-flow in [2200, 3800], wrong-way in [1600, 2800], on-road lanes',
        s.cars.length === 24 && s.cars.every((c) => (c.oncoming ? c.speed >= 1600 && c.speed <= 2800 : c.speed >= 2200 && c.speed <= 3800) && Math.abs(c.x) <= 0.75),
        JSON.stringify(s.cars.map((c) => c.speed)))
}

// ---- the road is a deterministic curve strip --------------------------------
{
    const a = makeGame({ seed: 1 }).curve
    const b = makeGame({ seed: 1 }).curve
    const c = makeGame({ seed: 2 }).curve
    r.check('the same seed builds the same road, verbatim', JSON.stringify(a) === JSON.stringify(b))
    r.check('a different seed builds a different road', JSON.stringify(a) !== JSON.stringify(c))
    r.check('no curve exceeds the 4-unit law', a.every((v) => Math.abs(v) <= 4), String(Math.max(...a.map(Math.abs))))
    r.check('the wrap seam is straight at both ends', a[SEGS - 1] === 0 && a[0] === 0, `${a[SEGS - 1]},${a[0]}`)
}

// ---- the second road: per-stage curve personality (#7486 gap 1) --------------
{
    // the pin: FNV-ish over the stage-1 strip, the same idiom as stateHash —
    // a literal number, so a re-cut of the stage-1 road cannot slip through
    const pin = (road) => {
        let h = 0x811c9dc5
        for (const v of road) h = Math.imul(h ^ (Math.round(v * 100) | 0), 0x01000193)
        return (h >>> 0).toString(16)
    }
    r.check('stage 1 keeps the slice-1 road verbatim — the pin survives the re-cut',
        pin(makeRoad(1, 1)) === 'a39be605' && pin(makeRoad(1)) === 'a39be605',
        pin(makeRoad(1, 1)))
    r.check('every later stage re-cuts a different road on the same seed',
        [2, 3, 4, 5, 6, 7].every((st) => JSON.stringify(makeRoad(5, st)) !== JSON.stringify(makeRoad(5, 1))))
    r.check('the character cycle re-salts: stage 6 rides the weave character again, but a new road',
        JSON.stringify(makeRoad(5, 6)) !== JSON.stringify(makeRoad(5, 2)))
    r.check('every stage obeys the 4-unit cap and the clean seam',
        [1, 2, 3, 4, 5, 6, 7, 8, 9, 10].every((st) => {
            const c = makeRoad(9, st)
            return c.length === SEGS && c.every((v) => Math.abs(v) <= 4) && c[SEGS - 1] === 0 && c[0] === 0
        }))
    // direction flips per strip: the characters are distinct personalities,
    // not one road with a label — the weave fights itself, the long dark runs
    const flips = (road) => {
        let n = 0, prev = 0
        for (const v of road) {
            const sg = Math.sign(v)
            if (sg !== 0 && sg !== prev) { if (prev !== 0) n++; prev = sg }
        }
        return n
    }
    r.check('the characters are distinct personalities: the weave flips far more than the long dark',
        flips(makeRoad(5, 2)) > flips(makeRoad(5, 4)) * 2,
        `${flips(makeRoad(5, 2))} vs ${flips(makeRoad(5, 4))}`)
}

// ---- the hills: elevation in the strip (#7486, hills and crests) -------------
{
    const a = makeHills(1)
    const b = makeHills(1)
    const c = makeHills(2)
    r.check('the same seed builds the same hills, verbatim', JSON.stringify(a) === JSON.stringify(b))
    r.check('a different seed builds different hills', JSON.stringify(a) !== JSON.stringify(c))
    r.check('the hills carry real height — the strip is not flat any more',
        Math.max(...a.map(Math.abs)) >= 200, String(Math.max(...a.map(Math.abs))))
    r.check('no hill exceeds the 900-unit cap and no grade the 150-units-per-segment law',
        a.length === SEGS && a.every((v) => Math.abs(v) <= 900) && a.every((v, i) => i === 0 || Math.abs(v - a[i - 1]) <= 150),
        `max ${Math.max(...a.map(Math.abs))}, max grade ${Math.max(...a.map((v, i) => i === 0 ? 0 : Math.abs(v - a[i - 1])))}`)
    r.check('the wrap seam is flat at both ends — no hump straddles it',
        a[SEGS - 1] === 0 && a[0] === 0 && a.slice(SEGS - 16).every((v) => v === 0))
    r.check('every stage re-cuts the hills and obeys the caps',
        [1, 2, 3, 4, 5, 6, 7].every((st) => {
            const e = makeHills(5, st)
            return e.length === SEGS && e.every((v) => Math.abs(v) <= 900) &&
                e.every((v, i) => i === 0 || Math.abs(v - e[i - 1]) <= 150) && e[SEGS - 1] === 0 && e[0] === 0
        }))
    r.check('the later stages ride different hill characters on the same seed',
        JSON.stringify(makeHills(5, 2)) !== JSON.stringify(makeHills(5, 1)) &&
        JSON.stringify(makeHills(5, 6)) !== JSON.stringify(makeHills(5, 2)))
    // the jump-crest read: the scan hides what the crest hides
    const flat = new Array(SEGS).fill(0)
    const flatHidden = crestScan(flat, 0, 0, 1000)
    let flatClear = true
    for (let n = 6; n < flatHidden.length; n++) if (flatHidden[n]) flatClear = false
    r.check('on flat ground the crest scan hides nothing on screen', flatClear)
    // a crest at segments 8-19 (600 high, sin²), flat valley beyond: from a
    // 1000-unit camera the crest hides the valley until the road climbs back
    const hilly = new Array(SEGS).fill(0)
    for (let k = 0; k < 12; k++) hilly[8 + k] = Math.round(600 * Math.sin((k / 11) * Math.PI) ** 2)
    const hidden = crestScan(hilly, 0, 0, 1000)
    r.check('the crest hides the valley beyond it — the jump-crest read',
        hidden[15] === 1 && hidden[17] === 1 && hidden[19] === 1,
        `hidden: ${Array.from(hidden, (v) => (v ? 'x' : '.')).join('')}`)
    r.check('the near side and the crest top are visible', hidden[8] === 0 && hidden[10] === 0 && hidden[13] === 0)
    r.check('the road beyond the valley climbs back into view', hidden[35] === 0)
}

// ---- the lean IS the steering (the contract) --------------------------------
{
    // spool up first: a bike that is not moving does not turn
    const s = makeGame({ seed: 1 })
    run(s, { up: true }, 90)
    r.check('throttle spools the bike up (90 ticks > 3500 u/s)', s.speed > 3500, `${Math.round(s.speed)}`)
    const x0 = s.x
    run(s, { up: true, right: true }, 6)
    r.check('early lean barely moves the bike — travel follows the ANGLE, not the key',
        s.lean > 0.25 && s.lean < 0.4 && s.x - x0 < 0.04, `lean ${s.lean.toFixed(3)}, dx ${(s.x - x0).toFixed(4)}`)
    run(s, { up: true, right: true }, 30)
    r.check('full right lean drives the bike right (x grows, lean pinned at 1)',
        s.lean === 1 && s.x > x0 + 0.15, `lean ${s.lean}, dx ${(s.x - x0).toFixed(3)}`)
    // mirror: the same hold left is the exact reflection (same seed, same
    // speed history — the only difference is the sign of the lean)
    const m = makeGame({ seed: 1 })
    run(m, { up: true }, 90)
    run(m, { up: true, left: true }, 36)
    r.check('left and right are exact mirrors (the transfer is symmetric)',
        m.lean === -1 && Math.abs(m.x - (2 * x0 - s.x)) < 1e-9, `L ${m.x.toFixed(4)} R ${s.x.toFixed(4)}`)
    // release settles the lean back to dead centre
    run(s, { up: true }, 20)
    r.check('a released lean settles to zero in 20 ticks', Math.abs(s.lean) < 0.01, `${s.lean.toFixed(4)}`)
}

// ---- throttle / brake --------------------------------------------------------
{
    // the speed laws are isolated from traffic (mercy ticks) and run from
    // the start straight, so the literal rates are exact
    const s = makeGame({ seed: 1 })
    s.invuln = 99999
    run(s, { up: true }, 30)
    r.check('throttle adds exactly 2600 u/s per second (30 ticks = +1300)', Math.abs(s.speed - 1300) < 1e-6, `${s.speed}`)
    debugPlace(s, 0, 0); s.speed = 5900
    run(s, { up: true }, 30)
    r.check('wide-open throttle pins at exactly the 6000 top speed', s.speed === 6000, `${s.speed}`)
    debugPlace(s, 0, 0); s.speed = 6000
    run(s, { down: true }, 30)
    r.check('brake sheds exactly 5200 u/s per second (30 ticks = -2600)', Math.abs(s.speed - 3400) < 1e-6, `${s.speed}`)
    debugPlace(s, 0, 0); s.speed = 1000
    run(s, { down: true }, 30)
    r.check('braking to a stop floors at exactly zero', s.speed === 0, `${s.speed}`)
    run(s, NEUTRAL, 120)
    r.check('a stopped bike stays stopped on neutral', s.speed === 0, `${s.speed}`)
    debugPlace(s, 0, 0); s.speed = 4000
    run(s, NEUTRAL, 45)
    r.check('coast bleeds exactly 900 u/s per second with no input', s.speed === 3325, `${s.speed}`)
}

// ---- off-road drag -------------------------------------------------------------
{
    const s = makeGame({ seed: 1 })
    s.speed = 5000
    debugPlace(s, 5 * SEG_LEN, 1.5)
    run(s, NEUTRAL, 120)
    r.check('the dirt beyond the rumble drags the bike down', s.speed < 2000, `${Math.round(s.speed)}`)
}

// ---- traffic is pinned and moves at its own schedule ---------------------------
{
    const s = makeGame({ seed: 1 })
    const car = s.cars[0]
    const d0 = car.dist, v0 = car.speed
    step(s, NEUTRAL)
    r.check('a traffic car advances by exactly speed/60 per tick', Math.abs(((car.dist - d0 + LOOP) % LOOP) - v0 * DT) < 1e-6, `${car.dist - d0}`)
    const vBefore = s.cars.map((c) => c.speed)
    run(s, NEUTRAL, 600)
    r.check('traffic speeds never drift (the schedule is pinned)', s.cars.every((c, i) => c.speed === vBefore[i]), `${s.cars[0].speed}`)
}

// ---- the crash costs -----------------------------------------------------------
{
    const s = makeGame({ seed: 1 })
    const car = s.cars[0]
    debugPlace(s, car.dist - 100, car.x)
    s.speed = 3000
    let hit = false
    for (let i = 0; i < 60 && !hit; i++) { step(s, { up: true }); if (s.stats.crashes === 1) hit = true }
    r.check('contact with traffic happens', hit)
    r.check('a crash costs down to the 600 u/s floor and grants mercy',
        s.speed <= CRASH_SPEED && s.invuln >= CRASH_INVULN - 2 && s.stats.crashes === 1, `speed ${Math.round(s.speed)}, invuln ${s.invuln}`)
    // mercy holds: park on another car while invulnerable — no second crash
    const car2 = s.cars[1]
    debugPlace(s, car2.dist - 100, car2.x)
    run(s, { up: true }, 30)
    r.check('mercy ticks refuse a second crash', s.stats.crashes === 1 && s.invuln === 59, `${s.stats.crashes}, invuln ${s.invuln}`)
    // burn the mercy exactly down, then the next contact costs again
    run(s, { up: true }, 59)
    r.check('mercy expires to the tick', s.invuln === 0 && s.stats.crashes === 1, `invuln ${s.invuln}`)
    debugPlace(s, car2.dist - 100, car2.x)
    run(s, { up: true }, 30)
    r.check('after mercy, contact costs again', s.stats.crashes === 2, `${s.stats.crashes}`)
}

// ---- the wipeout: tumble + recovery beat (#7486, gap 2) ----------------------
{
    const s = makeGame({ seed: 1 })
    const car = s.cars[0]
    // build some lean first, so the lock has something to refuse
    run(s, { up: true }, 60)
    run(s, { up: true, right: true }, 20)
    r.check('the rider leans before the crash (the lock has work to do)', s.lean > 0.9, `${s.lean.toFixed(3)}`)
    // contact from right behind, throttle only — no drift off the car's flank
    debugPlace(s, car.dist - 100, car.x)
    let hit = false
    for (let i = 0; i < 60 && !hit; i++) { step(s, { up: true }); if (s.stats.crashes === 1) hit = true }
    r.check('the crash starts the wipeout', hit && s.wipe === 47, `wipe ${s.wipe}`) // the crash tick is tumble tick 1 of 48
    // hold right through the whole tumble — the bars are refused, the lean bleeds off
    run(s, { up: true, right: true }, 47)
    r.check('the tumble refuses steering (lean stays pinned near zero)', Math.abs(s.lean) < 0.02, `${s.lean.toFixed(4)}`)
    r.check('the wipeout bleeds to zero — the rider is back on the bars', s.wipe === 0, `${s.wipe}`)
    run(s, { up: true, right: true }, 15)
    r.check('after the recovery beat the lean answers again', s.lean > 0.5, `${s.lean.toFixed(3)}`)
}

// ---- the clock and the gates ---------------------------------------------------
{
    const s = makeGame({ seed: 1 })
    run(s, NEUTRAL, 1801)
    r.check('thirty seconds of doing nothing ends the run', s.phase === 'over' && s.done === true && s.timeLeft === 0, `${s.timeLeft}`)
    r.check('a dead run stays dead', (step(s, { up: true }), s.tick === 1801 && s.phase === 'over'))
}
{
    // the gate law, tick-exact: crossing adds exactly +12s minus the tick
    const s = makeGame({ seed: 1 })
    let crossed = null
    for (let i = 0; i < 3600 && !crossed; i++) {
        const t0 = s.timeLeft, c0 = s.checks
        step(s, plan(s))
        if (s.checks > c0) crossed = { d: s.timeLeft - t0, score0: s.score }
    }
    r.check('the autopilot reaches the first gate inside the clock', crossed !== null, `checks ${s.checks}, crashes ${s.stats.crashes}`)
    if (crossed) {
        r.check('a gate buys exactly +12s (minus the tick it landed on)', Math.abs(crossed.d - (GATE_BONUS - DT)) < 1e-9, `${crossed.d}`)
        r.check('the gate was reached with time in hand and clean', s.timeLeft > 5 && s.stats.crashes === 0, `timeLeft ${s.timeLeft.toFixed(1)}, crashes ${s.stats.crashes}`)
    }
    r.check('the winnable proof holds on eight seeds: the autopilot keeps the clock alive and keeps reaching gates', [1, 2, 3, 4, 5, 6, 7, 8].every((seed) => {
        const g = makeGame({ seed })
        for (let i = 0; i < 3600; i++) step(g, plan(g))
        return g.phase === 'play' && g.timeLeft > 3 && g.checks >= 2
    }))
}

// ---- the stages: the ramp is a law --------------------------------------------
{
    r.check('a stage hop every 600 segments (120000 units)', STAGE_SEGS === 600 && STAGE_LEN === 120000, `${STAGE_SEGS}x${STAGE_LEN}`)
    const s = makeGame({ seed: 1 })
    r.check('a fresh run starts on stage 1 with the 24-car schedule', s.stage === 1 && s.cars.length === 24, `stage ${s.stage}, cars ${s.cars.length}`)
    // put the bike just short of the first hop and ride over it — tick-exact
    s.dist = STAGE_LEN - 4000
    s.pos = s.dist % LOOP
    let hop = null
    for (let i = 0; i < 300 && !hop; i++) {
        const d0 = s.dist
        step(s, { up: true })
        if (s.stage === 2) hop = { prev: d0, now: s.dist }
    }
    r.check('the stage hops exactly across the stage length',
        hop !== null && hop.prev < STAGE_LEN && hop.now >= STAGE_LEN,
        hop ? `${Math.round(hop.prev)} -> ${Math.round(hop.now)}` : 'never hopped')
    r.check('stage 2 re-pins the schedule denser: 32 cars', s.cars.length === 32, `${s.cars.length}`)
    r.check('the hop re-cuts the road: stage 2 rides the stage-2 strip, verbatim',
        JSON.stringify(s.curve) === JSON.stringify(makeRoad(s.seed, 2)), 'the curve strip survived the hop unre-cut')
    r.check('the hop re-cuts the hills too: stage 2 rides the stage-2 elevation, verbatim',
        JSON.stringify(s.elev) === JSON.stringify(makeHills(s.seed, 2)), 'the elevation strip survived the hop unre-cut')
    let broke = -1
    for (let i = 0; i < 600; i++) {
        step(s, plan(s))
        if (s.stage !== 1 + Math.floor(s.dist / STAGE_LEN)) { broke = s.tick; break }
    }
    r.check('the stage never desyncs from the distance ridden', broke < 0, broke < 0 ? '' : `broke at tick ${broke}`)
}
{
    // the ramp is pinned, not random: the same seed hops to the same schedule
    const atHop = (seed) => {
        const g = makeGame({ seed })
        g.dist = STAGE_LEN - 2000
        g.pos = g.dist % LOOP
        run(g, { up: true }, 120)
        return g
    }
    const a = atHop(3)
    const b = atHop(3)
    const c = atHop(4)
    r.check('the stage-2 schedule is pinned: same seed, same cars', a.stage === 2 && JSON.stringify(a.cars) === JSON.stringify(b.cars), `stage ${a.stage}`)
    r.check('a different seed re-pins a different stage-2 schedule', JSON.stringify(a.cars) !== JSON.stringify(c.cars))
    const d = JSON.parse(JSON.stringify(a))
    d.stage = 3
    r.check('the stage is in the state hash', stateHash(d) !== stateHash(a))
}

// ---- score and the overtake ------------------------------------------------------
{
    const s = makeGame({ seed: 4 })
    for (let i = 0; i < 2400; i++) step(s, plan(s))
    const expect = Math.floor(s.dist / 100) + s.stats.overtimes * 100 + s.checks * 500
    r.check('score is distance + passes + gates, verbatim', s.score === expect, `${s.score} vs ${expect}`)
    r.check('a full autopilot lap passes traffic', s.stats.overtimes >= 3, `${s.stats.overtimes}`)
}

// ---- the wrong-way lane: the two-way weave (#7486, oncoming traffic) ---------
{
    const s = makeGame({ seed: 1 })
    const wrongIdx = s.cars.map((c, i) => (c.oncoming ? i : -1)).filter((i) => i >= 0)
    r.check('the wrong-way slice is pinned: every fifth car, from index 2',
        s.cars.length === 24 && JSON.stringify(wrongIdx) === JSON.stringify([2, 7, 12, 17, 22]),
        wrongIdx.join(','))
    // direction is a law: with-flow advances, wrong-way retreats. The player
    // is parked (neutral: the coast clamps at zero), 30 ticks — a wrong-way
    // car covers at most ~1400 units, far inside the half-loop wrap margin.
    const before = s.cars.map((c) => c.dist)
    run(s, NEUTRAL, 30)
    const delta = (i) => {
        let d = s.cars[i].dist - before[i]
        if (d > LOOP / 2) d -= LOOP
        if (d < -LOOP / 2) d += LOOP
        return d
    }
    r.check('with-flow traffic advances along the loop', delta(0) > 0 && delta(1) > 0, `${delta(0)}, ${delta(1)}`)
    r.check('the wrong-way slice rides the loop backwards — it comes AT you',
        wrongIdx.every((i) => delta(i) < 0), wrongIdx.map((i) => Math.round(delta(i))).join(','))
    // the stage-2 re-pin keeps the slice: 32 cars, every fifth from index 2
    const g = makeGame({ seed: 1 })
    g.dist = STAGE_LEN - 2000
    g.pos = g.dist % LOOP
    for (let i = 0; i < 300 && g.stage === 1; i++) step(g, plan(g))
    const wrong2 = g.cars.map((c, i) => (c.oncoming ? i : -1)).filter((i) => i >= 0)
    r.check('the stage-2 re-pin keeps the wrong-way slice: 6 of 32',
        g.stage === 2 && JSON.stringify(wrong2) === JSON.stringify([2, 7, 12, 17, 22, 27]),
        `stage ${g.stage}, ${wrong2.join(',')}`)
}
{
    // head-on contact costs exactly what a rear-end costs — the crash economy
    // is symmetric: floor to CRASH_SPEED, mercy ticks, the tumble starts
    const s = makeGame({ seed: 1 })
    const car = s.cars.find((c) => c.oncoming)
    s.speed = 3000
    debugPlace(s, car.dist - 800, car.x) // the wrong-way car closes on us head-on
    let hit = false
    for (let i = 0; i < 90 && !hit; i++) { step(s, { up: true }); if (s.stats.crashes === 1) hit = true }
    r.check('a head-on contact crashes like any other',
        hit && s.speed <= CRASH_SPEED && s.invuln >= CRASH_INVULN - 2 && s.wipe === 47,
        `speed ${Math.round(s.speed)}, invuln ${s.invuln}, wipe ${s.wipe}`)
}

// ---- determinism: seed + pads => the same run ------------------------------------
{
    const pads = (i) => ({ up: true, right: i % 97 < 30, left: i % 97 >= 55 && i % 97 < 75, down: i % 131 === 0 })
    const a = makeGame({ seed: 7 })
    for (let i = 0; i < 600; i++) step(a, pads(i))
    const b = makeGame({ seed: 7 })
    for (let i = 0; i < 600; i++) step(b, pads(i))
    r.check('the same seed and pads hash equal, 600 ticks in', stateHash(a) === stateHash(b), `${stateHash(a)} vs ${stateHash(b)}`)
    const c = makeGame({ seed: 8 })
    for (let i = 0; i < 600; i++) step(c, pads(i))
    r.check('a different seed diverges', stateHash(c) !== stateHash(a))
    const j = JSON.parse(JSON.stringify(a))
    r.check('the state is JSON-copyable (snapshot law)', j.cars.length === 24 && j.curve.length === SEGS)
}

// ---- the gearbox: the engine note's load layer (#7486 gap 2) ----------------
// These laws run the box on an empty straight road — traffic and curves have
// laws of their own; here the gears must be provable tick-exact.
{
    const bench = () => {
        const s = makeGame({ seed: 1 })
        s.cars = [] // the gearbox is provable without traffic in the way
        s.curve = s.curve.map(() => 0) // and without the curve shoving x
        return s
    }
    const fresh = makeGame({ seed: 1 })
    r.check('the box starts in first: gear 1, no revs, no shifts, no overrun, no notches',
        fresh.gear === 1 && fresh.revs === 0 && fresh.shifts === 0 && fresh.overrun === false && fresh.notches === 0)

    // full throttle climbs all four gears: the bands are 1500 u/s wide and
    // the upshift fires past 0.94 of a band — gear 4 by tick 102, top by 240
    const climb = bench()
    run(climb, { up: true }, 240)
    r.check('full throttle climbs to top gear: gear 4, three shifts',
        climb.gear === 4 && climb.shifts === 3, `gear ${climb.gear}, shifts ${climb.shifts}`)
    r.check('wide open the revs sit at one full band', climb.revs === 1, `${climb.revs}`)

    // the revs ARE the gear-band position: gear 2 coasting from 2250 reads
    // (2250 - 15 - 1500) / 1500 = 0.49 after one tick
    const band = bench()
    band.gear = 2
    band.speed = 2250
    step(band, {})
    r.check('revs are the gear-band position, verbatim', band.revs === 0.49, `${band.revs}`)

    // off throttle the box falls one band at a time — no oscillation: the
    // downshift needs the throttle OFF, so landing at revs ~1.0 is stable
    const fall = bench()
    run(fall, { up: true }, 240) // gear 4, 6000 u/s
    run(fall, {}, 280) // coast: three downshifts, back to first
    r.check('coasting drops three gears back to first',
        fall.gear === 1 && fall.shifts === 6, `gear ${fall.gear}, shifts ${fall.shifts}`)

    // the overrun: coasting above 2100 u/s pops the cylinders; throttle or
    // brake cancels it, and below the speed there is no crackle at all
    const ov = bench()
    ov.speed = 3000
    step(ov, {})
    r.check('coasting above 2100 u/s is an overrun', ov.overrun === true)
    step(ov, { up: true })
    r.check('throttle cancels the overrun', ov.overrun === false)
    ov.speed = 3000
    step(ov, { down: true })
    r.check('braking is not an overrun', ov.overrun === false)
    ov.speed = 2000
    step(ov, {})
    r.check('below the crackle speed there is no overrun', ov.overrun === false)

    // ---- the speed-bar notches: the chime's edge (README gap 4) --------------
    // The notches are the gear-band edges — 1500/3000/4500 u/s — and the
    // counter ticks on every crossing, in either direction. A notch is a band
    // edge, NOT a shift: the box changes gear inside a band, the bar ticks on
    // the edge.
    r.check('the full-throttle climb ticks all three notches on the way up',
        climb.notches === 3, `notches ${climb.notches}`)
    const drop = bench()
    drop.speed = 6000
    run(drop, {}, 320) // coast 4800 u/s off: every notch ticks on the way down
    r.check('coasting from the top ticks all three notches on the way down',
        drop.notches === 3 && drop.speed < 1500, `notches ${drop.notches}, speed ${drop.speed}`)
    const nb = bench()
    nb.speed = 1450
    nb.gear = 2
    run(nb, { up: true }, 2) // 1450 -> 1493 -> 1537: the 1500 notch ticks once
    r.check('a notch crossing is not a gear shift',
        nb.notches === 1 && nb.shifts === 0 && nb.gear === 2,
        `notches ${nb.notches}, shifts ${nb.shifts}, gear ${nb.gear}`)

    // the box is gameplay, not juice: it rides in the state hash
    const ha = bench()
    const hb = JSON.parse(JSON.stringify(ha))
    hb.gear = 4
    r.check('the gear is in the state hash', stateHash(ha) !== stateHash(hb))
    const hc = JSON.parse(JSON.stringify(ha))
    hc.overrun = true
    r.check('the overrun flag is in the state hash', stateHash(ha) !== stateHash(hc))
    const hd = JSON.parse(JSON.stringify(ha))
    hd.notches = 1
    r.check('the notch counter is in the state hash', stateHash(ha) !== stateHash(hd))
}

// ---- mutants: prove the checks can fail ------------------------------------------
if (process.argv.includes('--mutate')) {
    const CHILD = 'scripts/leanmachinecheck.mjs'
    const MUTANTS = [
        ['steering bypasses the lean', 'src/games/LeanMachine/sim.js', 's.x += s.lean * TURN * grip * DT', 's.x += target * TURN * grip * DT'],
        ['gates stop buying time', 'src/games/LeanMachine/sim.js', 's.timeLeft += GATE_BONUS', 's.timeLeft += 0'],
        ['the road ignores its seed', 'src/games/LeanMachine/sim.js', '? mulberry32(seed)', '? mulberry32(1)'],
        ['contact never costs', 'src/games/LeanMachine/sim.js', 'Math.abs(car.x - s.x) < HIT_DX', 'Math.abs(car.x - s.x) < -1'],
        ['the stage never ramps', 'src/games/LeanMachine/sim.js', 'if (ns > s.stage) {', 'if (false) {'],
        ['the wipeout never tumbles', 'src/games/LeanMachine/sim.js', 's.wipe = WIPE_TICKS', 's.wipe = 0'],
        ['the gearbox never upshifts', 'src/games/LeanMachine/sim.js', 'if (pad.up && s.revs > REV_UP && s.gear < GEARS) {', 'if (pad.up && s.revs > REV_UP && s.gear < 1) {'],
        ['the notches never tick', 'src/games/LeanMachine/sim.js', 's.notches += Math.abs(notchesAbove(s.speed) - notchesAbove(sp0))', 's.notches += 0'],
        ['the hop never re-cuts the road', 'src/games/LeanMachine/sim.js', 's.curve = makeRoad(s.seed, ns)', 's.curve = makeRoad(s.seed, 1)'],
        ['the wrong-way slice is unseeded', 'src/games/LeanMachine/sim.js', 'const oncoming = i % ONCOMING_EVERY === ONCOMING_START', 'const oncoming = false'],
        ['the wrong-way lane never comes at you', 'src/games/LeanMachine/sim.js', '((car.dist - car.speed * DT) % LOOP + LOOP) % LOOP', '((car.dist + car.speed * DT) % LOOP + LOOP) % LOOP'],
        ['the hills break the height cap', 'src/games/LeanMachine/sim.js', 'const amp = ri(ch.amp) * dir', 'const amp = ri(ch.amp) * dir * 3'],
        ['the crest never hides the valley', 'src/games/LeanMachine/art.js', 'if (yF >= maxy || yF >= yN) hidden[n] = 1', 'if (false) hidden[n] = 1'],
    ]
    let died = 0
    for (const [name, file, from, to] of MUTANTS) {
        const orig = readFileSync(file, 'utf8')
        if (!orig.includes(from)) { r.check(`mutant anchor: ${name}`, false, file); continue }
        plant(file, orig.replace(from, to))
        const res = spawnSync(process.execPath, [CHILD], { encoding: 'utf8' })
        if (res.status !== 0) { died++; r.check(`mutant dies: ${name}`, true) }
        else r.check(`mutant dies: ${name}`, false, 'child passed despite the bug')
        pull(file)
    }
    r.check(`all ${MUTANTS.length} mutants die`, died === MUTANTS.length, `${died}/${MUTANTS.length}`)
}

r.exit()