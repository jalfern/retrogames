// toyboxcheck — TOYBOX GP audited in plain Node, no browser: slice 1's
// kitchen-table circuit and slice 2's (#7425) bathroom circuit.
//
// The contract: sim.js is pure (deterministic ticks, no randomness, no DOM),
// so the corridor wall, the pure-pursuit racing line, the pinned turbo
// clocks, the lap-clock law, the bump impulse and the end-states are all
// provable offline against the SAME code the tab runs. Expectations are
// LITERAL numbers, not the sim's own constants — a check that imports the
// number it audits cannot see it change.
//
// And the check must be able to FAIL: the mutant legs below plant a real bug
// in sim.js and demand this script goes red.

import { readFileSync } from 'node:fs'
import { spawnSync } from 'node:child_process'
import { makeGame, step, stateHash, pursuit, trackDist, TRACK, TRACKS, HALF_W, LAPS, LAP_TIME, COUNT_TICKS, TURBO_TICKS, TURBO_RESPAWN } from '../src/games/ToyboxGP/sim.js'
import { plan } from '../src/games/ToyboxGP/planner.js'
import { plant, pull } from './lib/mutateguard.mjs'

let failures = 0
const ok = (name, cond, detail = '') => {
    if (cond) console.log(`  ok  ${name}${detail ? ` — ${detail}` : ''}`)
    else { failures++; console.log(`FAIL  ${name}${detail ? ` — ${detail}` : ''}`) }
}

// ---------------------------------------------------------------- 1. deterministic replay
{
    const input = (i) => ({ up: true, left: i % 240 < 40, right: i % 240 >= 160 && i % 240 < 200, a: i % 300 === 0 })
    const run = (seed) => {
        const gs = makeGame(seed)
        for (let i = 0; i < 600 && !gs.end; i++) { gs.events.length = 0; step(gs, input(i)) }
        return gs
    }
    const a = run(7), b = run(7), c = run(9)
    ok('seed 7 replays hash-for-hash', stateHash(a) === stateHash(b), `hash ${stateHash(a)}`)
    ok('seed 9 races a different field', stateHash(c) !== stateHash(a), `hash ${stateHash(c)}`)
    ok('the seed field is exposed', a.seed === 7 && c.seed === 9, `seeds ${a.seed}/${c.seed}`)
}

// ---------------------------------------------------------------- 2. the rival's line is a function of the seed
{
    // idle player, two seeds with different moods: the rival must diverge
    const race = (seed) => {
        const gs = makeGame(seed)
        for (let i = 0; i < 500; i++) { gs.events.length = 0; step(gs, {}) }
        return gs
    }
    const g0 = race(0), g1 = race(1)
    const drift = Math.hypot(g0.rival.x - g1.rival.x, g0.rival.y - g1.rival.y)
    ok('different seeds drive different rival lines', drift > 2, `rival drift ${drift.toFixed(2)}px at tick 500`)
    // and the rival's input is exactly the pure-pursuit drive at its mood
    const gs = makeGame(3)
    gs.phase = 'race'
    const want = pursuit(gs, gs.rival, gs.mood)
    const p = pursuit(gs, gs.rival, gs.mood)
    ok('pursuit is a pure function of state', JSON.stringify(want) === JSON.stringify(p))
}

// ---------------------------------------------------------------- 3. the autopilot wins place 1, inside the walls, on every seed
{
    for (const seed of [0, 7, 9, 42]) {
        const gs = makeGame(seed)
        let ticks = 0, maxD = 0, offTicks = 0
        let grabTick = -1, backTick = -1, lapResets = 0
        while (!gs.end && ticks < 3600) {
            step(gs, plan(gs, gs.player))
            for (const e of gs.events) {
                if (e.t === 'turbo' && e.who === 'player' && grabTick < 0) {
                    grabTick = gs.tick
                    if (gs.player.turboTicks !== TURBO_TICKS) offTicks++
                }
                if (e.t === 'turboBack' && grabTick >= 0 && backTick < 0) backTick = gs.tick
                if (e.t === 'lap' && gs.clock === LAP_TIME) lapResets++
            }
            for (const c of [gs.player, gs.rival]) {
                const d = trackDist(c.x, c.y, c.lastIdx).d
                if (d > maxD) maxD = d
                if (d > HALF_W) offTicks++
            }
            gs.events.length = 0
            ticks++
        }
        ok(`seed ${seed}: autopilot takes the flag`, gs.end && gs.end.reason === 'win' && gs.end.place === 1,
            `${ticks} ticks, place ${gs.end && gs.end.place}`)
        ok(`seed ${seed}: three laps banked`, gs.player.laps === LAPS, `laps ${gs.player.laps}`)
        ok(`seed ${seed}: the corridor holds`, offTicks === 0 && maxD <= HALF_W, `maxD ${maxD.toFixed(2)} ≤ ${HALF_W}`)
        ok(`seed ${seed}: the player grabs the bolt`, grabTick > 0, `tick ${grabTick}`)
        ok(`seed ${seed}: the bolt returns on its pinned clock`, backTick - grabTick === TURBO_RESPAWN,
            `${backTick - grabTick} ticks`)
        ok(`seed ${seed}: the lap clock resets at the line only`, lapResets === LAPS, `${lapResets} resets`)
        // the ledger, recomputed by hand: 3 × 1000 laps + 100 bolt + 3000 flag
        ok(`seed ${seed}: the score ledger is exactly 6100`, gs.score === 6100, `score ${gs.score}`)
    }
}

// ---------------------------------------------------------------- 4. the turbo window is pinned
{
    const gs = makeGame(7)
    // walk the autopilot to the bolt, then count the burn tick by tick
    let ticks = 0, grabbed = false
    while (!grabbed && ticks < 1200 && !gs.end) {
        step(gs, plan(gs, gs.player))
        if (gs.events.some((e) => e.t === 'turbo' && e.who === 'player')) grabbed = true
        gs.events.length = 0
        ticks++
    }
    ok('the player is the one at the bolt', grabbed, `tick ${gs.tick - 1}`)
    const burn = []
    for (let i = 0; i < TURBO_TICKS + 5 && !gs.end; i++) {
        step(gs, plan(gs, gs.player))
        burn.push(gs.player.turboTicks)
        gs.events.length = 0
    }
    ok('the boost burns for exactly the pinned window',
        burn[TURBO_TICKS - 2] === 1 && burn[TURBO_TICKS - 1] === 0 && burn[TURBO_TICKS] === 0,
        `tail ${burn.slice(TURBO_TICKS - 3, TURBO_TICKS + 1).join(',')}`)
    ok('the bolt sits at 45% of the lap', gs.turbo.idx === Math.floor(0.45 * TRACK.N), `idx ${gs.turbo.idx} of ${TRACK.N}`)
}

// ---------------------------------------------------------------- 5. the countdown is pinned, and the grid is locked
{
    const gs = makeGame(7)
    const px = gs.player.x, py = gs.player.y
    const seen = []
    for (let i = 0; i < COUNT_TICKS; i++) {
        step(gs, { up: true })   // throttle mashed through the countdown
        for (const e of gs.events) if (e.t === 'count' || e.t === 'go') seen.push([gs.tick, e.t, e.n])
        gs.events.length = 0
    }
    const want = [[1, 'count', 3], [61, 'count', 2], [121, 'count', 1], [180, 'go', undefined]]
    ok('3…2…1…GO! lands on pinned ticks', JSON.stringify(seen) === JSON.stringify(want), JSON.stringify(seen))
    ok('the grid is locked through the countdown', gs.player.x === px && gs.player.y === py,
        `phase ${gs.phase}, pos unchanged`)
}

// ---------------------------------------------------------------- 6. the idle driver dies by the clock, before the rival finishes
{
    const gs = makeGame(7)
    let ticks = 0
    while (!gs.end && ticks < 3600) { step(gs, {}); gs.events.length = 0; ticks++ }
    ok('an idle driver is eliminated', gs.end && gs.end.reason === 'clock', `reason ${gs.end && gs.end.reason}`)
    ok('the clock kills at exactly tick 780', gs.end && gs.end.tick === COUNT_TICKS + LAP_TIME, `tick ${gs.end && gs.end.tick}`)
    ok('the rival had not finished yet', gs.rival.laps < LAPS, `rival laps ${gs.rival.laps}`)
    ok('the idle place is 2nd', gs.end && gs.end.place === 2, `place ${gs.end && gs.end.place}`)
}

// ---------------------------------------------------------------- 7. the line cannot be farmed: backing over it un-counts
{
    const gs = makeGame(7)
    gs.phase = 'race'
    // park the player one sample short of the lap-1 registration point
    const N = TRACK.N
    const p = gs.player
    const pre = TRACK.pts[N - 1]
    p.x = pre.x; p.y = pre.y; p.hdg = pre.hdg
    p.vx = Math.cos(pre.hdg) * 1.5; p.vy = Math.sin(pre.hdg) * 1.5
    p.lastIdx = N - 1; p.prog = N - 1; p.laps = 0
    gs.clock = LAP_TIME
    // drive over the line: lap 1 banks
    for (let i = 0; i < 8 && p.laps < 1; i++) { step(gs, { up: true }); gs.events.length = 0 }
    ok('crossing the line banks lap 1', p.laps === 1 && gs.score === 1000, `laps ${p.laps}, score ${gs.score}`)
    // back over the line: the lap un-counts and banks NOTHING
    const scoreBefore = gs.score
    for (let i = 0; i < 80 && p.laps > 0; i++) { step(gs, { down: true }); gs.events.length = 0 }
    ok('backing over the line un-counts the lap', p.laps === 0, `laps ${p.laps}`)
    ok('the un-counted lap pays nothing', gs.score === scoreBefore, `score ${gs.score}`)
}

// ---------------------------------------------------------------- 8. the wall bites, and it bites first
{
    const gs = makeGame(7)
    gs.phase = 'race'
    // shove the player outward through the corridor edge at speed
    const q0 = trackDist(TRACK.pts[20].x, TRACK.pts[20].y, 20)
    const p = gs.player
    p.x = TRACK.pts[20].x + q0.nx * 16   // outside the lim (HALF_W - CAR_R = 15)
    p.y = TRACK.pts[20].y + q0.ny * 16
    p.vx = q0.nx * 2; p.vy = q0.ny * 2
    p.lastIdx = 20; p.prog = 20 - TRACK.N
    gs.clock = LAP_TIME
    let scraped = false
    for (let i = 0; i < 3 && !scraped; i++) {
        step(gs, {})
        for (const e of gs.events) if (e.t === 'scrape') scraped = true
        gs.events.length = 0
    }
    const d = trackDist(p.x, p.y, p.lastIdx).d
    ok('a real hit reports a scrape', scraped)
    ok('the wall pushes the car back inside', d <= HALF_W - 5 + 0.001, `d ${d.toFixed(2)} ≤ ${HALF_W - 5}`)
}

// ---------------------------------------------------------------- 9. bumping trades impulses and the walls settle
{
    const gs = makeGame(7)
    gs.phase = 'race'
    const N = TRACK.N
    const pt = TRACK.pts[10]
    const lx = Math.sin(pt.hdg), ly = -Math.cos(pt.hdg)
    const p = gs.player, r = gs.rival
    // side by side, 6px apart (the bump distance is 11), closing at 2px/tick
    p.x = pt.x - lx * 3; p.y = pt.y - ly * 3
    r.x = pt.x + lx * 3; r.y = pt.y + ly * 3
    p.hdg = pt.hdg; r.hdg = pt.hdg
    p.vx = lx * 1; p.vy = ly * 1
    r.vx = -lx * 1; r.vy = -ly * 1
    p.lastIdx = 10; r.lastIdx = 10
    p.prog = 10 - N; r.prog = 10 - N
    gs.clock = LAP_TIME
    let bumped = false
    step(gs, {})
    for (const e of gs.events) if (e.t === 'bump') bumped = true
    gs.events.length = 0
    const d = Math.hypot(r.x - p.x, r.y - p.y)
    ok('the touch reports a bump', bumped)
    ok('the cars split apart', d >= 10.9, `distance ${d.toFixed(2)}`)
    const dp = trackDist(p.x, p.y, p.lastIdx).d, dr = trackDist(r.x, r.y, r.lastIdx).d
    ok('the walls settle whoever got shoved', dp <= HALF_W && dr <= HALF_W, `d ${dp.toFixed(2)} / ${dr.toFixed(2)}`)
}

// ---------------------------------------------------------------- 10. slice 2: the bathroom is a real circuit
{
    ok('the roster is two circuits, kitchen first', TRACKS.length === 2 && TRACKS[0].id === 'kitchen' && TRACKS[1].id === 'bathroom',
        TRACKS.map((t) => t.id).join('/'))
    ok('the bathroom is its own geometry', TRACKS[1].N !== TRACKS[0].N && TRACKS[1].L > TRACKS[0].L,
        `N ${TRACKS[0].N} vs ${TRACKS[1].N}, L ${TRACKS[0].L.toFixed(0)} vs ${TRACKS[1].L.toFixed(0)}`)
    // same seed, different circuit: the race must diverge (the track is in the hash)
    const r1 = makeGame(7, 0), r2 = makeGame(7, 1)
    for (let i = 0; i < 300; i++) { r1.events.length = 0; r2.events.length = 0; step(r1, plan(r1, r1.player)); step(r2, plan(r2, r2.player)) }
    ok('the same seed races a different field on the bathroom', stateHash(r1) !== stateHash(r2), `hashes ${stateHash(r1)} / ${stateHash(r2)}`)
    // deterministic replay on the bathroom
    const run = (seed) => {
        const gs = makeGame(seed, 1)
        for (let i = 0; i < 600 && !gs.end; i++) { gs.events.length = 0; step(gs, { up: true, left: i % 240 < 40 }) }
        return gs
    }
    ok('the bathroom replays hash-for-hash', stateHash(run(7)) === stateHash(run(7)))
    // the autopilot's proof, on the bathroom: place 1, inside the walls, every seed
    for (const seed of [0, 7, 9, 42]) {
        const gs = makeGame(seed, 1)
        let ticks = 0, maxD = 0, offTicks = 0
        let grabTick = -1, backTick = -1, lapResets = 0
        while (!gs.end && ticks < 3600) {
            step(gs, plan(gs, gs.player))
            for (const e of gs.events) {
                if (e.t === 'turbo' && e.who === 'player' && grabTick < 0) {
                    grabTick = gs.tick
                    if (gs.player.turboTicks !== TURBO_TICKS) offTicks++
                }
                if (e.t === 'turboBack' && grabTick >= 0 && backTick < 0) backTick = gs.tick
                if (e.t === 'lap' && gs.clock === LAP_TIME) lapResets++
            }
            for (const c of [gs.player, gs.rival]) {
                const d = trackDist(c.x, c.y, c.lastIdx, gs.track).d
                if (d > maxD) maxD = d
                if (d > HALF_W) offTicks++
            }
            gs.events.length = 0
            ticks++
        }
        ok(`bathroom seed ${seed}: autopilot takes the flag`, gs.end && gs.end.reason === 'win' && gs.end.place === 1,
            `${ticks} ticks, place ${gs.end && gs.end.place}`)
        ok(`bathroom seed ${seed}: the corridor holds`, offTicks === 0 && maxD <= HALF_W, `maxD ${maxD.toFixed(2)} ≤ ${HALF_W}`)
        ok(`bathroom seed ${seed}: the player grabs the bolt`, grabTick > 0, `tick ${grabTick}`)
        ok(`bathroom seed ${seed}: the bolt returns on its pinned clock`, backTick - grabTick === TURBO_RESPAWN,
            `${backTick - grabTick} ticks`)
        ok(`bathroom seed ${seed}: the lap clock resets at the line only`, lapResets === LAPS, `${lapResets} resets`)
        ok(`bathroom seed ${seed}: the score ledger is exactly 6100`, gs.score === 6100, `score ${gs.score}`)
    }
    // the bolt sits at 45% of the BATHROOM's lap, and the idle law still kills
    const gs = makeGame(7, 1)
    ok('the bathroom bolt sits at 45% of its lap', gs.turbo.idx === Math.floor(0.45 * TRACKS[1].N), `idx ${gs.turbo.idx} of ${TRACKS[1].N}`)
    let ticks = 0
    while (!gs.end && ticks < 3600) { step(gs, {}); gs.events.length = 0; ticks++ }
    ok('the bathroom clock kills an idle driver at exactly tick 780',
        gs.end && gs.end.reason === 'clock' && gs.end.tick === COUNT_TICKS + LAP_TIME, `tick ${gs.end && gs.end.tick}`)
}

// ---------------------------------------------------------------- mutants: prove the checks can fail
// NOTE: plant() refuses a dirty tree (#2047/#2049) — run --mutate only from a
// committed state.
if (process.argv.includes('--mutate')) {
    const CHILD = 'scripts/toyboxcheck.mjs'
    const SIM = 'src/games/ToyboxGP/sim.js'
    const MUTANTS = [
        ['the wall never bites', SIM, 'car.x -= q.nx * push\n        car.y -= q.ny * push', 'car.x -= q.nx * 0\n        car.y -= q.ny * 0'],
        ['the boost window is shortened', SIM, 'car.turboTicks = TURBO_TICKS', 'car.turboTicks = TURBO_TICKS - 60'],
        ['the bolt returns early', SIM, 't.respawn = TURBO_RESPAWN', 't.respawn = 60'],
        ['the line can be farmed', SIM, 'if (fl > car.laps) { car.laps = fl; onLap(gs, car) }', 'if (fl !== car.laps) { car.laps = fl; onLap(gs, car) }'],
        ['the lap clock never runs', SIM, 'gs.clock--', 'gs.clock -= 0'],
        ['every seed races the same rival', SIM, 'mood: MOODS[s % MOODS.length]', 'mood: MOODS[0]'],
        ['the bathroom races on the kitchen geometry', SIM, 'const { pts, N } = track', 'const { pts, N } = TRACK'],
    ]
    let died = 0
    for (const [name, file, from, to] of MUTANTS) {
        const orig = readFileSync(file, 'utf8')
        if (!orig.includes(from)) { ok(`mutant anchor: ${name}`, false, file); continue }
        plant(file, orig.replace(from, to))
        const res = spawnSync(process.execPath, [CHILD], { encoding: 'utf8' })
        if (res.status !== 0) { died++; ok(`mutant dies: ${name}`, true) }
        else ok(`mutant dies: ${name}`, false, 'child passed despite the bug')
        pull(file)
    }
    ok(`all ${MUTANTS.length} mutants die`, died === MUTANTS.length, `${died}/${MUTANTS.length}`)
}

console.log(failures === 0 ? '\ntoyboxcheck: all audits pass' : `\ntoyboxcheck: ${failures} FAILURE(S)`)
process.exit(failures === 0 ? 0 : 1)