// FIRE CREW — the Node gate (#1254). No browser, no dev server: it boots the
// sim from a seed, proves the five signature rules hold, proves a run can be
// WON, and proves the roster/registry wiring every harness reads. Run:
//   npm run firecrewcheck        — green
// Break any load-bearing line in sim.js and it must go red; see README.md.
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import path from 'node:path'
import {
    makeRun, step, state, setSources, ENGINE, mulberry32, windBias, CLOCK, T, W, H, LOFT_Y1, LADDER_X,
    FUEL, stepToward, lightAt, applyRadio, sweepCovers, SWEEP_COST, VOICE_DRIVE_TICKS, DENY_ECHO_TICKS, inLoft,
    windVoice, ladderCreak, windWhistle, crewTail, WIND_TELEGRAPH, TANK_LOW, tankAlarm,
    CRY_RANGE, CRY_BEATS, helpCry, cryAt, stateHash,
} from '../src/games/FireCrew/sim.js'
import { parseRadio, radioLabel } from '../src/games/FireCrew/voiceradio.js'
import { featurize, FEAT_NAMES, N_FEAT } from '../src/games/FireCrew/model.js'
import { parseGaps } from './lib/idle.mjs'
import {
    drawFire, drawCrew, drawLadderTruck, drawProps, COLLAPSE_WARN_FUEL, COLLAPSE_CRACK, COLLAPSE_RIM, EMBER_GALE,
    SMOKE_FIRE_DIM, FLAME, LADDER_TRUCK, TRUCK_BEACON_A, TRUCK_BEACON_B, BREATHE,
    drawHud, VH,
} from '../src/games/FireCrew/art.js'

const HERE = path.dirname(fileURLToPath(import.meta.url))
let passes = 0
let fails = 0
const ok = (cond, name, detail = '') => {
    if (cond) { passes++; console.log(`  ok   ${name}`) }
    else { fails++; console.log(`  FAIL ${name}${detail ? ` — ${detail}` : ''}`) }
}

const runTo = (seed, cap = CLOCK + 10) => {
    const g = setSources(makeRun(seed), ['cpu', 'cpu', 'cpu'])
    let n = 0
    while (!g.done && n++ < cap) step(g, {})
    return g
}

console.log('boots')
{
    const g = makeRun(7)
    ok(g.tick === 0 && !g.done, 'a fresh run is at tick 0')
    ok(g.victims.length === 6, 'six victims on every seed', `${g.victims.length}`)
    const burning = g.cell.filter((c) => c && c.burning).length
    ok(burning >= 2, 'the alarm starts with a real fire', `${burning} cells in flames`)
    ok(g.crew.length === 3 && g.crew.every((f) => f.y >= 16), 'all three seats start on the safe street')
    const s = state(g)
    ok(['tick', 'score', 'done', 'hash', 'seed'].every((k) => k in s), 'state carries tick/score/done/hash/seed')
}

console.log('rules — fire spreads with the wind')
{
    // the law itself: downwind ignites hardest, upwind barely tries
    ok(windBias({ wind: { dir: 0, gust: 0 } }, 1, 0) > 2, 'downwind spread bias exceeds 2x')
    ok(windBias({ wind: { dir: 0, gust: 2 } }, 1, 0) > windBias({ wind: { dir: 0, gust: 0 } }, 1, 0), 'a gale pushes the front harder')
    ok(windBias({ wind: { dir: 0, gust: 0 } }, -1, 0) < 0.5, 'upwind spread is smothered')
    const src = readFileSync(path.join(HERE, '../src/games/FireCrew/sim.js'), 'utf8')
    ok(/0\.0034 \* windBias\(g, d\[0\], d\[1\]\)/.test(src), 'the spread loop actually routes through the wind law')
    // live: the wind really shifts during a shift — keep the run alive with
    // one unreachable victim so the clock cannot end the test early
    const g = makeRun(5)
    g.victims.forEach((v) => { v.state = 'rescued' })
    const stuck = g.victims[0]
    stuck.loft = false
    stuck.state = 'hidden'
    stuck.x = 2; stuck.y = 7
    for (const [hx, hy] of [[2, 7], [2, 6], [2, 8], [1, 7], [3, 7]]) {
        const c = g.cell[hy * W + hx] || (g.cell[hy * W + hx] = { fuel: 1, heat: 0 })
        c.gone = true
    }
    let changed = false
    const w0 = `${g.wind.dir}/${g.wind.gust}`
    for (let n = 0; n < 4000 && !changed && !g.done; n++) { step(g, {}); if (`${g.wind.dir}/${g.wind.gust}` !== w0) changed = true }
    ok(changed, 'wind shifts during a run')
}

console.log('rules — the cascade lives (#11953 scout: it used to die with the alarm)')
{
    // The handoff must IGNITE. One 1-D fuel row (cells forced, so the front
    // has neighbours to catch), a steady east wind and an inexhaustible
    // source: the fire must grow. With the old heat-40 handoff the dice were
    // won but every winner cooled under the 60 bar — this gate is the
    // mutant-on-file: revert IGNITE_HEAT below 60 and it goes red.
    const rowLab = (seed) => {
        const gl = makeRun(seed)
        for (const c of gl.cell) if (c) { c.burning = false; c.heat = 0; c.out = true }
        gl.victims.forEach((v) => { v.state = 'rescued' })
        gl.victims[0].state = 'hidden'
        gl.victims[0].x = 1; gl.victims[0].y = 14 // the clock cannot end the lab early
        for (let x = 8; x <= 22; x++) gl.cell[12 * W + x] = { fuel: 9000, heat: 0, burning: false, out: false }
        return gl
    }
    const mech = rowLab(3)
    mech.wind = { dir: 0, gust: 0, next: 1e9 }
    mech.cell[12 * W + 15] = { fuel: 9000, heat: 100, burning: true, out: false }
    let peak = 0
    for (let n = 0; n < 3000 && !mech.done; n++) {
        step(mech, {})
        if (n % 6 === 0) {
            let b = 0
            for (const c of mech.cell) if (c && c.burning) b++
            peak = Math.max(peak, b)
        }
    }
    ok(peak >= 3, 'an inexhaustible source in a steady wind grows its fire (the handoff ignites)', `peak ${peak}`)

    // Steering on a living front: same lab, same seed, wind east vs west.
    const front = (dir) => {
        const gl = rowLab(3)
        gl.wind = { dir, gust: 0, next: 1e9 }
        gl.cell[12 * W + 15] = { fuel: 9000, heat: 100, burning: true, out: false }
        let east = 0, west = 0
        for (let n = 0; n < 2000 && !gl.done; n++) {
            step(gl, {})
            if (n % 6 === 0) for (let x = 0; x < W; x++) {
                const c = gl.cell[12 * W + x]
                if (c && (c.burning || c.gone)) { if (x > 15) east++; else if (x < 15) west++ }
            }
        }
        return { east, west }
    }
    const fe = front(0)
    const fw = front(2)
    ok(fe.east > fe.west, 'the front runs downwind (east lab)', JSON.stringify(fe))
    ok(fw.west > fw.east, 'against the wind the front stalls (west lab)', JSON.stringify(fw))

    // Living front on the alarm's OWN fire: named seeds, no hands on anything.
    // The fire must outlive its first cells on enough of them to be the
    // shift's threat at all (pre-fix every seed died 3-10 s in).
    const alive = [1, 7, 42, 99, 2026, 5, 11, 23, 77, 1234].filter((seed) => {
        const gl = makeRun(seed)
        let last = -1
        for (let n = 0; n < 3600; n++) {
            step(gl, {})
            for (const c of gl.cell) if (c && c.burning) { last = n; break }
        }
        return last >= 1200
    })
    ok(alive.length >= 3, 'the alarm fire is still alive at 20 s on enough named seeds', `alive on ${alive.join(',')}`)
}

console.log('rules — burned floors give way')
{
    const g = makeRun(7)
    const i = 12 * W + 12
    g.cell[i] = { fuel: 2, heat: 100, burning: true }
    for (let n = 0; n < 60 && !g.cell[i].gone; n++) step(g, {})
    ok(g.cell[i].gone, 'a fuel cell that burns out opens a hole')
    const nx = stepToward(g, 12, 11, 12, 13, false)
    ok(nx === null || !(nx.x === 12 && nx.y === 12), 'pathfinding refuses to route through the hole', JSON.stringify(nx))
}

console.log('rules — water beats fire')
{
    const g = setSources(makeRun(9), ['human', 'cpu', 'cpu'])
    const f = g.crew[0]
    // park the hose facing a hand-built fire and soak
    let target = null
    for (let n = 0; n < 600 && !target; n++) {
        step(g, {})
        for (let i = 0; i < W * H; i++) {
            const c = g.cell[i]
            const x = i % W; const y = (i / W) | 0
            if (c && c.burning && y > LOFT_Y1 && y < 14 && x > 8) { target = { x, y }; break }
        }
    }
    ok(!!target, 'there is fire to soak')
    if (target) {
        f.x = target.x; f.y = target.y + 2; f.fx = f.x; f.fy = f.y; f.face = 3; f.tank = 100
        const before = g.cell[target.y * W + target.x]
        for (let n = 0; n < 40; n++) step(g, { a: true })
        ok(!before.burning || before.heat < 100, 'spraying knocks a burning cell down', `heat ${before.heat}`)
        ok(g.doused >= 1, 'soaked cells count as doused', `${g.doused}`)
    }
}

console.log('rules — the information split')
{
    const g = makeRun(7)
    // deep store room, far from every light and not downwind of fire: dark
    const dark = !lightAt(g, 25, 13, 0) || lightAt(g, 25, 13, 0) < 0.5
    ok(dark, 'an unlit corner is genuinely dark')
    g.ladder = 1
    ok(lightAt(g, 15, 3, 3) > 0.8, 'the ladder seat sees the loft when the stick is up', `${lightAt(g, 15, 3, 3)}`)
    g.ladder = 0
    ok(lightAt(g, 15, 3, 1) < 0.5, 'the hose seat cannot see the loft', `${lightAt(g, 15, 3, 1)}`)
    g.flares.push({ x: 15, y: 10, t: 100 })
    ok(lightAt(g, 15, 6, 1) > 0.5, 'a flare punches light through the smoke')
}

console.log('rules — the loft needs the ladder')
{
    const g = makeRun(7)
    g.ladder = 0
    for (let n = 0; n < 60; n++) step(g, { up: true }) // a rescue walking up cannot clip into the loft
    ok(g.crew[1].y > LOFT_Y1, 'no loft without the stick')
}

console.log('rules — smoke drifts with the wind (#1411)')
{
    const src = readFileSync(path.join(HERE, '../src/games/FireCrew/sim.js'), 'utf8')
    ok(/advectSmoke\(g\)/.test(src), 'the step loop runs the smoke transport')
    // lab: one tough ignition mid-room, wind pinned (dir -1 = calm; next far out)
    const mkLab = (dir, gust) => {
        const g = makeRun(7)
        for (const c of g.cell) if (c) { c.burning = false; c.heat = 0; c.out = true }
        g.wind = { dir, gust, next: 1e9 }
        g.cell[13 * W + 5] = { fuel: 9000, heat: 100, burning: true, out: false }
        return g
    }
    const gale = mkLab(0, 2) // east gale — row 13 is the clear channel (the x=24 wall has its gap there)
    for (let n = 0; n < 120; n++) step(gale, {})
    ok(gale.smoke[13 * W + 5] > 0.2, 'fire seeds smoke at its source', `${gale.smoke[13 * W + 5]}`)
    ok(gale.smoke[13 * W + 9] > 0.02, 'the plume drifts downwind (east)', `${gale.smoke[13 * W + 9]}`)
    ok(gale.smoke[13 * W + 2] < gale.smoke[13 * W + 9], 'smoke is thicker downwind than upwind')
    ok(gale.smoke[13 * W + 25] > 0.05, 'a gale drives the plume across the whole floor', `${gale.smoke[13 * W + 25]}`)
    const calm = mkLab(0, 0) // same seed, no gust: same direction, slower and thinner
    for (let n = 0; n < 120; n++) step(calm, {})
    ok(calm.smoke[13 * W + 25] < 0.02, 'without the gale the plume never reaches the far wall', `${calm.smoke[13 * W + 25]}`)
    const holdGale = mkLab(-1, 2); const holdCalm = mkLab(-1, 0) // calm: decay only
    holdGale.smoke[13 * W + 5] = 0.6; holdCalm.smoke[13 * W + 5] = 0.6
    for (const c of holdGale.cell) if (c) { c.burning = false; c.heat = 0 }
    for (const c of holdCalm.cell) if (c) { c.burning = false; c.heat = 0 }
    for (let n = 0; n < 100; n++) { step(holdGale, {}); step(holdCalm, {}) }
    ok(holdGale.smoke[13 * W + 5] > holdCalm.smoke[13 * W + 5], 'a gale holds the smoke in thicker', `${holdGale.smoke[13 * W + 5]} vs ${holdCalm.smoke[13 * W + 5]}`)
    // smoke eats light — but only crew lamps and ambient, never a source
    const dim = makeRun(7)
    dim.smoke[12 * W + 20] = 1
    ok(lightAt(dim, 20, 12, 0) < lightAt(makeRun(7), 20, 12, 0), 'dense smoke deepens the dark')
    dim.crew[0].x = 20; dim.crew[0].y = 13; dim.crew[0].face = 3
    const withSmoke = lightAt(dim, 20, 12, 0)
    dim.smoke[12 * W + 20] = 0
    const clear = lightAt(dim, 20, 12, 0)
    ok(withSmoke < clear && withSmoke > 0.5, 'the hose cone still reaches through smoke, but fainter', `${withSmoke} vs ${clear}`)
    dim.smoke[12 * W + 20] = 1
    dim.flares.push({ x: 20, y: 12, t: 100 })
    ok(lightAt(dim, 20, 12, 0) > 0.9, 'a flare pierces the smoke untouched')
    dim.flares.length = 0
    dim.sweep = { side: 'east', t: 60 } // x=20 is the east half
    ok(lightAt(dim, 20, 12, 0) >= 0.6, 'the radio sweep floors light above the smoke')
}

console.log('rules — water pressure arcs with the tank (#1411)')
{
    const mkTarget = (tx, ty, tank) => {
        const g = setSources(makeRun(7), ['human', 'cpu', 'cpu'])
        for (const c of g.cell) if (c) { c.burning = false; c.heat = 0; c.out = true }
        g.cell[ty * W + tx] = { fuel: 9000, heat: 100, burning: true, out: false }
        const f = g.crew[0]
        f.x = 15; f.y = 12; f.fx = 15; f.fy = 12; f.face = 3 // facing north up the column
        f.tank = tank
        g.wind = { dir: -1, gust: 0, next: 1e9 }
        return { g, f, target: g.cell[ty * W + tx] }
    }
    const spray = (lab, tank, n) => { for (let i = 0; i < n; i++) { lab.f.tank = tank; step(lab.g, { a: true }) } }
    const full = mkTarget(15, 8, 100) // dead ahead, r = 4
    spray(full, 100, 6)
    ok(full.target.heat < 100, 'full pressure reaches four tiles out', `heat ${full.target.heat}`)
    const half = mkTarget(15, 8, 50)
    spray(half, 45, 6)
    ok(half.target.heat === 100, 'half pressure cannot reach the 4th tile', `heat ${half.target.heat}`)
    const low = mkTarget(15, 10, 8) // r = 2
    spray(low, 8, 6)
    ok(low.target.heat === 100, 'a nearly empty tank dribbles short', `heat ${low.target.heat}`)
    ok(low.target.burning, 'and the fire it cannot reach keeps burning')
    const fan = mkTarget(16, 11, 100) // beside the column — off the straight line
    spray(fan, 100, 6)
    ok(fan.target.heat < 100, 'full pressure fans wide at the nozzle', `heat ${fan.target.heat}`)
    const noFan = mkTarget(16, 11, 50)
    spray(noFan, 45, 6)
    ok(noFan.target.heat === 100, 'no fan below half pressure', `heat ${noFan.target.heat}`)
}

console.log('rules — the ladder is mobile (#1424)')
{
    // all-human lab: no autopilot, so the base law is what moves the base
    const g = setSources(makeRun(7), ['human', 'human', 'human'])
    for (const c of g.cell) if (c) { c.burning = false; c.heat = 0; c.out = true }
    g.wind = { dir: -1, gust: 0, next: 1e9 }
    g.ladder = 1
    const bx = g.ladderX
    const rf = g.crew[1]
    rf.x = bx; rf.y = LOFT_Y1; rf.fx = rf.x; rf.fy = rf.y // the rescue goes up
    for (let n = 0; n < 40; n++) step(g, {}, [{ right: true }, {}, { right: true }])
    ok(g.ladderX === bx, 'the base holds while the rescue is on the loft', `${bx} -> ${g.ladderX}`)
    ok(inLoft(rf.y), 'the rescue is still up there', `${rf.y}`)
    for (let n = 0; n < 60 && inLoft(rf.y); n++) step(g, {}, [{}, { down: true }, {}])
    ok(!inLoft(rf.y), 'the rescue comes back down through the gate', `${rf.x},${rf.y}`)
    const bx2 = g.ladderX
    for (let n = 0; n < 60; n++) step(g, {}, [{}, {}, { right: true }])
    ok(g.ladderX > bx2, 'the base follows seat 3 once the loft line is clear', `${bx2} -> ${g.ladderX}`)
    ok(!!stepToward(g, g.ladderX, LOFT_Y1 + 1, g.ladderX, LOFT_Y1, true), 'the climb gate rides the base', `x=${g.ladderX}`)
    ok(state(g).ladderX === g.ladderX, 'the state contract carries the base column')
}

console.log('rules — the ladder shaft carries water up (#1424)')
{
    const mkShaft = (ladder, hx) => {
        const g = setSources(makeRun(7), ['human', 'human', 'human'])
        for (const c of g.cell) if (c) { c.burning = false; c.heat = 0; c.out = true }
        g.wind = { dir: -1, gust: 0, next: 1e9 }
        g.ladderX = 20
        g.ladder = ladder
        const f = g.crew[0]
        f.x = hx; f.y = 9; f.fx = hx; f.fy = 9; f.face = 0 // facing east
        f.tank = 100
        // seat 3 stands under the base: the follow law holds the column put
        g.crew[2].x = 20; g.crew[2].fx = 20
        g.cell[LOFT_Y1 * W + 20] = { fuel: 9000, heat: 100, burning: true, out: false }
        return g
    }
    const soak = (g, n) => { for (let i = 0; i < n; i++) { g.crew[0].tank = 100; step(g, { a: true }) } }
    const up = mkShaft(1, 16) // column 20 is r=4 dead ahead — the stream crosses it
    soak(up, 12)
    const cu = up.cell[LOFT_Y1 * W + 20]
    ok(!cu.burning, 'the stream climbs the shaft and soaks the loft column', `heat ${cu.heat}`)
    ok(up.doused >= 1, 'a shaft-soaked cell counts as doused', `${up.doused}`)
    const down = mkShaft(0, 16)
    soak(down, 12)
    ok(down.cell[LOFT_Y1 * W + 20].burning, 'a lowered stick closes the shaft')
    const miss = mkShaft(1, 3) // column 20 is 17 tiles east — beyond any range
    soak(miss, 12)
    ok(miss.cell[LOFT_Y1 * W + 20].heat === 100, 'a stream that misses the column never touches the loft')
    // the vertical stance: standing IN the base column, aimed straight up
    const mkVert = (ladder) => {
        const g = mkShaft(ladder, 20)
        g.crew[0].face = 3 // in the column, facing up
        return g
    }
    const vert = mkVert(1)
    soak(vert, 12)
    ok(!vert.cell[LOFT_Y1 * W + 20].burning, 'a stream aimed up the base climbs the shaft', `heat ${vert.cell[LOFT_Y1 * W + 20].heat}`)
    const vertDown = mkVert(0)
    soak(vertDown, 12)
    ok(vertDown.cell[LOFT_Y1 * W + 20].burning, 'the vertical shaft closes with the stick down')
}

console.log('rules — the CPU bucket brigade douses the loft (#1424)')
{
    const g = setSources(makeRun(7), ['cpu', 'cpu', 'cpu'])
    for (const c of g.cell) if (c) { c.burning = false; c.heat = 0; c.out = true }
    g.wind = { dir: -1, gust: 0, next: 1e9 }
    g.cell[2 * W + 3] = { fuel: 9000, heat: 100, burning: true, out: false } // a lone loft fire, far from the base
    for (const v of g.victims) if (v.loft) v.state = 'rescued' // the fire is the ladder's only reason
    let n = 0
    while (!g.done && n++ < 4000 && g.cell[2 * W + 3].burning) step(g, {})
    ok(!g.cell[2 * W + 3].burning, 'the CPU douses a loft fire (the bucket brigade)', `tick ${g.tick}, heat ${g.cell[2 * W + 3].heat}`)
}

console.log('rules — the radio carries the split (#1361)')
{
    // the grammar: exact phrasings a crew would shout, and the honesty floor
    ok(JSON.stringify(parseRadio('victim on the left')) === JSON.stringify({ kind: 'spot', side: 'west' }), '"victim on the left" is a west spot call')
    ok(JSON.stringify(parseRadio('there is a person by the west crates')) === JSON.stringify({ kind: 'spot', side: 'west' }), 'a longer west spot call parses')
    ok(JSON.stringify(parseRadio("someone's trapped up there")) === JSON.stringify({ kind: 'spot', side: 'loft' }), '"up there" is the loft')
    ok(JSON.stringify(parseRadio('body in the back room')) === JSON.stringify({ kind: 'spot', side: 'back' }), 'a back spot call parses')
    ok(JSON.stringify(parseRadio('a man by the door')) === JSON.stringify({ kind: 'spot', side: 'front' }), 'a front spot call parses')
    ok(JSON.stringify(parseRadio('I see a body')) === JSON.stringify({ kind: 'spot', side: 'all' }), 'a spot call with no side sweeps everything')
    ok(JSON.stringify(parseRadio('ladder up')) === JSON.stringify({ kind: 'ladder', dir: 'up' }), '"ladder up" parses')
    ok(JSON.stringify(parseRadio('bring the ladder down')) === JSON.stringify({ kind: 'ladder', dir: 'down' }), '"bring the ladder down" parses')
    ok(JSON.stringify(parseRadio('hold the ladder')) === JSON.stringify({ kind: 'ladder', dir: 'brace' }), '"hold the ladder" is a brace, never a hold')
    ok(JSON.stringify(parseRadio('hold')) === JSON.stringify({ kind: 'hold' }), 'a bare "hold" stands the seat down')
    ok(parseRadio('fire on the left') === null, 'fire is visible — it is never the call')
    ok(parseRadio('the wind smells funny') === null, 'chatter is no call')
    ok(radioLabel({ kind: 'spot', side: 'west' }) === 'VICTIM WEST', 'the HUD label is short and unmistakable')

    // the honesty law: a shout is a flashlight sweep through the SAME light
    // rule that finds victims — it costs battery and cannot beat the dark
    const g = setSources(makeRun(7), ['human', 'cpu', 'cpu'])
    const v = g.victims.find((x) => !x.loft && x.state === 'hidden')
    v.x = 3; v.y = 12 // a dark corner (0.08) on the west side
    ok(lightAt(g, 3, 12, 0) < 0.5, 'the test corner is genuinely dark')
    g.crew[0].battery = 0
    const dead = applyRadio(g, { kind: 'spot', side: 'west' })
    ok(!dead.ok && dead.why === 'LIGHT DEAD', 'a sweep costs battery — dead light is refused')
    // #2985: the refusal is a STATE, not just a message — the featurizer's
    // radioDeny lane mirrors sweepLeft; an ok call leaves it silent.
    ok(g.radioDenyT === DENY_ECHO_TICKS, 'the refusal stamps its echo in the state', `${g.radioDenyT}`)
    const g5 = setSources(makeRun(7), ['human', 'cpu', 'cpu'])
    g5.crew[0].battery = 0
    applyRadio(g5, { kind: 'spot', side: 'west' })
    step(g5, {})
    ok(g5.radioDenyT === DENY_ECHO_TICKS - 1, 'the refusal echo counts down with the clock', `${g5.radioDenyT}`)
    for (let n = 0; n < DENY_ECHO_TICKS; n++) step(g5, {})
    ok(g5.radioDenyT === 0, 'the refusal echo wears off')
    const g6 = setSources(makeRun(7), ['human', 'cpu', 'cpu'])
    applyRadio(g6, { kind: 'spot', side: 'west' })
    ok(g6.radioDenyT === 0, 'an accepted call is not a refusal — the lane stays silent')
    g.crew[0].battery = 100
    const armed = applyRadio(g, { kind: 'spot', side: 'west' })
    ok(armed.ok && g.sweep && g.sweep.side === 'west', 'a spot call arms the flashlight sweep')
    ok(g.crew[0].battery === 100 - SWEEP_COST, 'the sweep spends the hose seat\'s battery', `${g.crew[0].battery}`)
    ok(lightAt(g, 3, 12, 0) >= 0.6, 'the sweep lights the named side')
    ok(lightAt(g, 26, 12, 0) < 0.6, 'the far side stays dark')
    for (let n = 0; n < 30 && v.state !== 'found'; n++) step(g, {})
    ok(v.state === 'found', 'the sweep finds the victim through the same light rule')

    const g2 = setSources(makeRun(7), ['human', 'cpu', 'cpu'])
    const v2 = g2.victims.find((x) => !x.loft && x.state === 'hidden')
    v2.x = 2; v2.y = 13
    g2.crew[0].battery = 100
    applyRadio(g2, { kind: 'spot', side: 'east' })
    for (let n = 0; n < 30; n++) step(g2, {})
    ok(v2.state === 'hidden', 'a sweep of the wrong side delivers nothing')
    ok(!sweepCovers('east', 2, 13) && sweepCovers('west', 2, 13), 'sweepCovers only covers the named side')

    // ladder and hold calls drive the CPU seats through their pads
    const g3 = setSources(makeRun(7), ['human', 'cpu', 'cpu'])
    for (const x of g3.victims) { x.loft = false; if (x.y <= LOFT_Y1) x.y = 12 } // nothing above: autopilot would lower
    g3.ladder = 0.5
    applyRadio(g3, { kind: 'ladder', dir: 'up' })
    step(g3, {})
    ok(g3.ladder > 0.5, 'a "ladder up" call drives the CPU ladder seat up', `${g3.ladder}`)
    for (let n = 0; n < VOICE_DRIVE_TICKS + 1 && !g3.done; n++) step(g3, {})
    ok(!g3.voiceLadder, 'the call wears off after its ticks')

    const g4 = setSources(makeRun(7), ['human', 'cpu', 'cpu'])
    for (let n = 0; n < 200 && !g4.done; n++) step(g4, {})
    const p0 = `${g4.crew[1].x},${g4.crew[1].y}`
    applyRadio(g4, { kind: 'hold' })
    for (let n = 0; n < 30 && !g4.done; n++) step(g4, {})
    ok(`${g4.crew[1].x},${g4.crew[1].y}` === p0 || !!g4.crew[1].carrying, 'a "hold" call stands the rescue seat down', p0)
}

console.log('wins')
{
    let wins = 0; const detail = []
    for (const seed of [1, 2, 3, 42, 777, 2026, 31337, 424242, 5150, 90210]) {
        const g = runTo(seed)
        if (g.rescued === 6) wins++
        detail.push(`${seed}:${g.rescued}/6`)
    }
    ok(wins >= 8, 'the autopilot rescues all six on at least 8/10 seeds', detail.join(' '))
}

console.log('determinism')
{
    const a = runTo(1234)
    const b = runTo(1234)
    ok(state(a).hash === state(b).hash && state(a).tick === state(b).tick, 'seed + autopilot replay identical')
    const rngA = mulberry32(7)(); const rngB = mulberry32(7)()
    ok(rngA === rngB, 'mulberry32 is deterministic per seed')
    let spread = 0
    const r = mulberry32(3)
    for (let i = 0; i < 500; i++) { const v = r(); if (v < 0 || v >= 1) spread++ }
    ok(spread === 0, 'rng stays in [0,1)')
}

console.log('the clock ends every shift')
{
    const g = makeRun(4242)
    let n = 0
    while (!g.done && n++ < CLOCK + 100) step(g, {})
    ok(g.done, 'no run exceeds the structure clock', `tick ${g.tick}`)
}

console.log('roster + registry wiring')
{
    const cc = readFileSync(path.join(HERE, 'lib/contractGames.mjs'), 'utf8')
    ok(/\{ id: 'fire-crew', path: '\/fire-crew' \}/.test(cc), 'contractGames lists fire-crew')
    ok(/'fire-crew': \(i\) =>/.test(cc), 'contractGames drives fire-crew')
    const nb = readFileSync(path.join(HERE, 'nightlybot.mjs'), 'utf8')
    ok(/\{ id: 'fire-crew', path: '\/fire-crew' \}/.test(nb), 'nightlybot soaks fire-crew')
    const cfg = readFileSync(path.join(HERE, '../src/config/games.js'), 'utf8')
    ok(/path: '\/fire-crew'/.test(cfg) && /label: 'FIRE CREW'/.test(cfg), 'registry routes /fire-crew')
    ok(/visibility: 'private'/.test(cfg.slice(cfg.indexOf(`path: '/fire-crew'`)).slice(0, 800)), 'registered private (#379)')
    const ac = readFileSync(path.join(HERE, 'attractcheck.mjs'), 'utf8')
    ok(/label: 'FIRE CREW'/.test(ac), 'attractcheck audits the attract')
    const idx = readFileSync(path.join(HERE, '../src/games/FireCrew/index.jsx'), 'utf8')
    ok(idx.includes('<AttractMessage className="mb-6 text-orange-100/80" messages={MESSAGES} />'), 'attract slot anchor present')
    ok(/id: 'fire-crew'/.test(idx), 'the contract id is wired in the shell')
    // radio wiring (#1361): consent before any mic, the mic never auto-asks
    ok(/import \{ parseRadio \} from '\.\/voiceradio\.js'/.test(idx), 'the shell parses radio calls')
    ok(/KeyV/.test(idx), 'the radio toggles on V')
    ok(idx.includes('askVoiceConsent') && idx.includes('startSpeechListen'), 'consent is asked before the mic opens')
    ok(idx.includes('createVoiceSession') && idx.includes('voiceExtra'), 'the raw mic track rides the recording')
    ok(idx.includes('recordVoiceCmd'), 'every spoken call banks into the recording')
    // #2985 polish: the span cap is NAMED, and the radio reuses the gate's
    // voice grant instead of re-showing the #1247 prompt.
    ok(/WATCH_SPAN_CAP = 64/.test(idx) && /watchOverflowRef\.current = true/.test(idx),
        'span banking STOPS at 64 and flags the overflow — no silent slice (#2985)')
    ok(/watchOverflow: '1'/.test(idx), 'an overflowed take names watchOverflow on its rules (#2985)')
    ok(idx.includes("hasAutoVoice() ? { consent: true"),
        'the radio reuses the auto gate\'s voice grant — one ask per person per device (#2985)')
    const sim = readFileSync(path.join(HERE, '../src/games/FireCrew/sim.js'), 'utf8')
    ok(/export function applyRadio/.test(sim), 'the sim owns the radio entry point')
    ok(/export const sweepCovers/.test(sim) && /g\.sweep && g\.sweep\.t > 0/.test(sim), 'the sweep rides the lightAt rule')
}

console.log('night art pass (#1440)')
{
    // A minimal recording 2D surface: drawFire only fills and strokeRects, so
    // the art pass is provable in plain Node — same law as the sim gates.
    const rec = () => {
        const ops = []
        return {
            ops,
            fillStyle: '#000', strokeStyle: '#000', lineWidth: 1, globalAlpha: 1,
            fillRect(x, y, w, h) { ops.push({ op: 'fill', style: this.fillStyle, x, y, w, h }) },
            strokeRect(x, y, w, h) { ops.push({ op: 'stroke', style: this.strokeStyle, x, y, w, h }) },
        }
    }
    // one named burning cell on a seed-7 layout, everything else cold
    const cellsWith = (spots) => {
        const g = makeRun(7)
        g.cell.forEach((c) => { if (c) { c.burning = false; c.heat = 0 } })
        for (const [x, y, fuel] of spots) {
            g.cell[y * W + x] = { fuel, heat: 100, burning: true }
        }
        return g
    }
    const styles = (r) => new Set(r.ops.map((o) => o.style))

    // flame character per fuel type
    const loft = rec(); drawFire(loft, cellsWith([[8, 2, 70]]), 0) // loft decking row
    const crate = rec(); drawFire(crate, cellsWith([[8, 12, 70]]), 0) // ground furniture
    ok(styles(loft).has('#c8371a') && !styles(loft).has('#e84a12'), 'loft decking burns heavy-timber amber')
    ok(styles(crate).has('#e84a12') && !styles(crate).has('#c8371a'), 'ground crates burn white-hot (distinct palette)')

    // collapse telegraph: a starving cell warns before the sim opens the hole
    const starv = rec(); drawFire(starv, cellsWith([[8, 12, COLLAPSE_WARN_FUEL - 13]]), 4)
    const healthy = rec(); drawFire(healthy, cellsWith([[8, 12, 70]]), 4)
    ok(starv.ops.some((o) => o.style === COLLAPSE_CRACK), 'a starving floor telegraphs sag cracks')
    ok(starv.ops.some((o) => o.op === 'stroke' && o.style === COLLAPSE_RIM), 'the hole-rim blinks before the drop')
    ok(!healthy.ops.some((o) => o.style === COLLAPSE_CRACK || o.style === COLLAPSE_RIM), 'a healthy floor shows no collapse warning')
    const baseOf = (r) => r.ops.find((o) => o.style === '#e84a12')
    ok(baseOf(starv).y > baseOf(healthy).y && baseOf(starv).h < baseOf(healthy).h, 'the flame sinks toward the joists as fuel starves')

    // gale embers: gust 2 throws bright streaks downwind; calm never does
    const gusted = cellsWith([[8, 12, 70]]); gusted.wind = { dir: 0, gust: 2, next: 9999 }
    const calm = cellsWith([[8, 12, 70]]); calm.wind = { dir: 0, gust: 0, next: 9999 }
    let galeSeen = false
    const calmOps = rec()
    for (let t = 0; t < 60; t++) {
        const r = rec(); drawFire(r, gusted, t)
        if (r.ops.some((o) => o.style === EMBER_GALE)) galeSeen = true
        drawFire(calmOps, calm, t)
    }
    ok(galeSeen, 'a gale strips ember streaks off the canopy')
    ok(!calmOps.ops.some((o) => o.style === EMBER_GALE), 'no gale streaks when the wind is not gusting')
    const streakRun = rec(); for (let t = 0; t < 60; t++) drawFire(streakRun, gusted, t)
    const gale = streakRun.ops.filter((o) => o.style === EMBER_GALE)
    ok(gale.length >= 3 && gale.some((o, i) => gale[i + 2] && gale[i + 1].x === o.x + 3 && gale[i + 2].x === o.x + 6 && gale[i + 1].y === o.y && gale[i + 2].y === o.y),
        'the streak runs downwind (E at dir 0), not at the player')
}

console.log('wind audio — seat 3 hears the gales (#1744)')
{
    // the pure voices the shell fires through playFilteredNoise/playSweep
    ok(windVoice(0).vol === 0, 'calm is silence (no bed)')
    ok(windVoice(0).vol < windVoice(1).vol && windVoice(1).vol < windVoice(2).vol,
        'the bed gets louder as the wind rises')
    ok(windVoice(2).freq > windVoice(1).freq && windVoice(2).dur > windVoice(1).dur,
        'a gale is brighter and longer than a breeze')
    ok(JSON.stringify(windVoice(2)) === JSON.stringify(windVoice(2)) && windVoice.length === 1,
        'the voice reads gust first, direction optional — rng-free, hashes untouched')
    ok(!!ladderCreak(2, 0.95) && !ladderCreak(1, 0.95) && !ladderCreak(2, 0.3) && !ladderCreak(0, 1),
        'the creak needs both gale load and an extended ladder')
    const cLow = ladderCreak(2, 0.9); const cHigh = ladderCreak(2, 1)
    ok(cHigh.vol > cLow.vol && cHigh.f1 < cHigh.f0,
        'the load moan deepens and thickens as the ladder tops out')
    const jsx = readFileSync(path.join(HERE, '../src/games/FireCrew/index.jsx'), 'utf8')
    ok(/const wv = windVoice\(g\.wind\.gust, g\.wind\.dir\)/.test(jsx) && /playFilteredNoise\(v\.dur, v\.vol, v\.freq\)/.test(jsx),
        'the shell routes the bed through the sim voice, not its own numbers')
    ok(/const cr = ladderCreak\(g\.wind\.gust, g\.ladder\)/.test(jsx) && /playSweep\(c\.f0, c\.f1, c\.dur, 'sawtooth', c\.vol\)/.test(jsx),
        'the shell routes the creak through the sim voice too')
}

console.log('wind direction, the pre-whistle, the tails (#1749)')
{
    // direction-biased bed: the compass leans the voice, the #1744 law holds
    ok(windVoice(1, -1).freq === 260 && !windVoice(1, -1).second, 'calm stays the centered voice')
    ok(windVoice(2, 0).freq === windVoice(2).freq + 30, 'an east gale lifts the bed a fixed amount')
    ok(windVoice(2, 2).freq === windVoice(2).freq - 30, 'a west gale sinks it the same amount')
    ok(windVoice(1, 0).freq > windVoice(1).freq && windVoice(1, 2).freq < windVoice(1).freq,
        'the tilt holds at breeze level too')
    const cross = windVoice(2, 1)
    ok(!!cross.second && cross.second.freq === cross.freq / 2 && cross.second.vol < cross.vol && cross.second.dur < cross.dur,
        'a cross-wind carries a quieter, shorter burst an octave lower')
    ok(!!windVoice(2, 3).second, 'a north cross-wind shadows too (both d[0]===0)')
    ok(!windVoice(2, 0).second && !windVoice(2, -1).second, 'on-axis and calm never get the shadow')
    ok(windVoice(0, 0).vol === 0 && windVoice(0, 3).vol === 0, 'a dead wind is silence whatever the compass says')

    // the vane pre-whistle: one f0, a climbing f1, and only in the window
    ok(WIND_TELEGRAPH === 60, 'the telegraph window is 60 ticks (one second)')
    ok(windWhistle(61) === null && windWhistle(0) === null && windWhistle(-3) === null && windWhistle(1e9) === null,
        'the whistle is silent outside the last 60 ticks')
    const early = windWhistle(60); const late = windWhistle(1)
    ok(!!early && !!late && early.f0 === 240 && late.f0 === 240 && early.f1 > early.f0,
        'one fixed start note, and even the first blast rises')
    ok(late.f1 - early.f1 >= 400 && late.vol > early.vol,
        'the figure climbs at least a fifth as the shift lands, and thickens')
    ok(late.f1 === 760, 'max urgency is pinned (f1 760)')

    // the tails: ducked under the jingles
    const tw = crewTail(true); const tl = crewTail(false)
    ok(tw.vol < 0.09 && tl.vol < 0.08, 'each tail ducks under its own jingle (win 0.09 / lose 0.08)')
    ok(tl.dur > tw.dur && tl.freq < tw.freq, 'the loss tail is darker and lingers longer')

    // shell wiring — the sim owns the voices, the shell only fires them
    const jsx = readFileSync(path.join(HERE, '../src/games/FireCrew/index.jsx'), 'utf8')
    ok(/windVoice\(g\.wind\.gust, g\.wind\.dir\)/.test(jsx), 'the shell passes the compass into the bed voice')
    ok(/if \(wv\.second\) sfx\.windBed2\(wv\.second\)/.test(jsx), 'the cross-wind shadow fires through the sim voice too')
    ok(/const ww = windWhistle\(g\.wind\.next - g\.tick\)/.test(jsx) && /playSweep\(w\.f0, w\.f1, w\.dur, 'triangle', w\.vol\)/.test(jsx),
        'the whistle schedules on the sim countdown and rides a rising sweep')
    ok(/sfx\.tail\(crewTail\(won\)\)/.test(jsx) && /playFilteredNoise\(t\.dur, t\.vol, t\.freq, 0\.1\)/.test(jsx),
        'the win/lose card ends on the ducked murmur')
}

console.log('smoke, the ladder truck & the crew breath (#1766)')
{
    // Same recording-ctx pattern as the night-art pass (#1440): these three
    // polish bullets draw only fillRect/strokeRect, so they are provable in
    // plain Node — no browser, no dev server.
    const rec = () => {
        const ops = []
        return {
            ops,
            fillStyle: '#000', strokeStyle: '#000', lineWidth: 1, globalAlpha: 1,
            fillRect(x, y, w, h) { ops.push({ op: 'fill', style: this.fillStyle, x, y, w, h }) },
            strokeRect(x, y, w, h) { ops.push({ op: 'stroke', style: this.strokeStyle, x, y, w, h }) },
            beginPath() {}, moveTo() {}, lineTo() {}, arc() {}, fill() {}, stroke() {},
            createRadialGradient() { return { addColorStop() {} } },
            measureText() { return { width: 0 } },
        }
    }
    const styles = (r) => new Set(r.ops.map((o) => o.style))
    const rec2 = (fn, g, t) => { const r = rec(); fn(r, g, t); return r }
    const cellsWith = (spots) => {
        const g = makeRun(7)
        g.cell.forEach((c) => { if (c) { c.burning = false; c.heat = 0 } })
        for (const [x, y, fuel] of spots) g.cell[y * W + x] = { fuel, heat: 100, burning: true }
        return g
    }
    const artSrc = readFileSync(path.join(HERE, '../src/games/FireCrew/art.js'), 'utf8')

    // --- the ladder truck IS the base column (gap 1) ---
    const truckOps = (lx, t = 0) => { const r = rec(); drawLadderTruck(r, { ladderX: lx }, t); return r.ops }
    const body = (lx) => truckOps(lx).find((o) => o.style === LADDER_TRUCK)
    ok(!!body(15), 'a parked ladder truck sits at the base column')
    ok(body(20).x > body(15).x, 'the truck rides the base law — move g.ladderX and it moves')
    ok(Math.abs(body(15).x + body(15).w / 2 - (15 * T + 8)) < T, 'the truck is centred on the ladder column (seat 3 reads as a vehicle)')
    ok(styles(rec2((r, g, t) => drawLadderTruck(r, g, t), { ladderX: 15 }, 0)).has(TRUCK_BEACON_A)
        && styles(rec2((r, g, t) => drawLadderTruck(r, g, t), { ladderX: 15 }, 0)).has(TRUCK_BEACON_B),
        'the parked light bar shows both lenses')
    const litA0 = truckOps(15, 0).some((o) => o.style === TRUCK_BEACON_A && o.x < 15 * T)
    const litA1 = truckOps(15, 16).some((o) => o.style === TRUCK_BEACON_A && o.x < 15 * T)
    ok(litA0 !== litA1, 'the light bar alternates red/blue between frames (parked, lights on)')
    ok(/drawLadderTruck\(ctx, g, t\)\n    \/\/ engine \+ ladder/.test(artSrc), 'props parks the truck on the base column each frame')
    // --- the ladder is apparatus at every extension (#8631 gap 3) ---
    const propOps = (ladder) => { const r = rec(); drawProps(r, { ladderX: 15, ladder }, 0); return r.ops }
    ok(propOps(0).some((o) => o.op === 'fill' && o.style === '#aab4c2' && o.w === 38 && o.h === 3),
        'stowed, the ladder lies as a rung beam over the light bar — not a wall seam')
    ok(propOps(0).filter((o) => o.op === 'fill' && o.style === '#7e8a99' && o.w === 1 && o.h === 3).length >= 6,
        'the stowed beam carries rung ticks')
    const rails = propOps(1).filter((o) => o.op === 'fill' && o.style === '#aab4c2' && o.h > 100)
    ok(rails.length === 2, 'raised, the ladder is two rails reaching the loft line, not a bare 3px seam')
    ok(propOps(1).some((o) => o.op === 'fill' && o.style === '#7e8a99' && o.w === 7 && o.h === 1),
        'rungs run the raised rails')
    ok(propOps(0.02).some((o) => o.op === 'fill' && o.style === '#59616d' && o.y === 16 * T),
        'the pivot bracket anchors the pole from the first pixel up')

    // --- distant fire greys out behind dense smoke (gap 2) ---
    const clearG = cellsWith([[8, 12, 70]]) // smoke field default 0
    ok(styles(rec2(drawFire, clearG, 0)).has(FLAME.crate.base) && !styles(rec2(drawFire, clearG, 0)).has(FLAME.smoke.base),
        'clear air — a nearby crate keeps its white-hot core')
    const smoky = cellsWith([[8, 12, 70]]); smoky.smoke[12 * W + 8] = SMOKE_FIRE_DIM + 0.05 // g.smoke is a Float32Array: the exact threshold rounds below it
    ok(styles(rec2(drawFire, smoky, 0)).has(FLAME.smoke.base) && !styles(rec2(drawFire, smoky, 0)).has(FLAME.crate.base),
        'dense smoke strips the colour off the distant fire')
    const thin = cellsWith([[8, 12, 70]]); thin.smoke[12 * W + 8] = SMOKE_FIRE_DIM - 0.01
    ok(styles(rec2(drawFire, thin, 0)).has(FLAME.crate.base), 'thin smoke still lets the flame keep its colour (saturation dies first)')
    const mixg = cellsWith([[8, 12, 70], [10, 12, 70]]); mixg.smoke[12 * W + 8] = 1
    ok(styles(rec2(drawFire, mixg, 0)).has(FLAME.smoke.base) && styles(rec2(drawFire, mixg, 0)).has(FLAME.crate.base),
        'only the cell behind the smoke greys — its clear neighbour still burns')
    const loftsm = cellsWith([[8, 2, 70]]); loftsm.smoke[2 * W + 8] = 1
    ok(styles(rec2(drawFire, loftsm, 0)).has(FLAME.smoke.base) && !styles(rec2(drawFire, loftsm, 0)).has(FLAME.loft.base),
        'a loft fire behind dense smoke greys out too (distance, not fuel type)')
    ok(/g\.smoke\[i\] >= SMOKE_FIRE_DIM/.test(artSrc) && /smokey \? FLAME\.smoke/.test(artSrc),
        'drawFire routes the flame palette through the advected smoke field (the SMOKE_DIM law, drawn)')

    // --- an idle firefighter breathes (gap 3) ---
    const mk = (moving) => ({ x: 5, y: 12, seat: 1, face: 0, moving, downT: 0, hurtT: 0, carrying: false })
    const trimY = (f, t) => { const r = rec(); drawCrew(r, f, t); const o = r.ops.find((o) => o.style === '#c8ff32'); return o ? o.y : null }
    const legY = (f, t) => { const r = rec(); drawCrew(r, f, t); const o = r.ops.find((o) => o.style === '#141a22'); return o ? o.y : null }
    ok(trimY(mk(0), 0) !== null, 'an idle firefighter draws')
    ok(trimY(mk(0), 0) !== trimY(mk(0), BREATHE), 'an idle pose breathes — the coat rises and settles between moves')
    ok(trimY(mk(6), 0) === trimY(mk(6), BREATHE), 'a walking firefighter runs the step cycle, not the breath')
    ok(legY(mk(0), 0) === legY(mk(0), BREATHE), 'the feet stay planted — only the torso rides the breath')
    ok(/const breath = f\.moving \? 0 : Math\.floor\(t \/ BREATHE\) % 2/.test(artSrc), 'the breath gates on idle — never layered onto the step cycle')
}

// #1637 b28 — the WATCH seat for FIRE CREW is the SHEET flip itself: the sim
// owes the autopilot to every 'cpu' seat (the very route this harness wins
// with), so 'human' + empty pad must idle crew0 while 'cpu' + empty pad works.
// The seat chrome in index.jsx stakes everything on this one law.
console.log('seat (watch) — b28')
{
    const a = setSources(makeRun(77), ['cpu', 'cpu', 'cpu'])
    const b = setSources(makeRun(77), ['human', 'cpu', 'cpu'])
    const a0 = { x: a.crew[0].x, y: a.crew[0].y }
    const b0 = { x: b.crew[0].x, y: b.crew[0].y }
    for (let n = 0; n < 120 && !a.done; n++) { step(a, {}); step(b, {}) }
    ok(a.crew[0].x !== a0.x || a.crew[0].y !== a0.y,
        'a cpu sheet drives crew0 with an empty pad', `(${a0.x},${a0.y}) -> (${a.crew[0].x},${a.crew[0].y})`)
    ok(b.crew[0].x === b0.x && b.crew[0].y === b0.y,
        'a human sheet leaves crew0 to the player (the flip is the whole seat)', `(${b.crew[0].x},${b.crew[0].y})`)
    const det = []
    let wins = 0
    for (let i = 0; i < 24; i++) {
        const seed = 1 + i * 7919
        const g1 = runTo(seed)
        const g2 = runTo(seed)
        if (state(g1).hash === state(g2).hash && g1.tick === g2.tick) det.push(true)
        if (g1.rescued === 6) wins++
    }
    ok(det.length === 24, 'byte-equal (hash sampled) on the seated route across 24 seeds', `${det.length}/24`)
    ok(wins >= 18, 'the seated autopilot wins on at least 18 of 24 seeds (honest share — the 6/6 gate above keeps its own seeds)', `${wins}/24`)
}

// #2029 — watch-seat polish: seated radio hint, the losing-route tell, and the
// FLARE-on-takeover ruling. The tell separates honestly on the proven seats:
// losing autopilot seeds light at tick 6601 (10 s before expiry); winning
// seeds finish clear of it — nothing lights on a clean shift.
console.log('watch-seat polish — #2029')
{
    const srcIdx = readFileSync(path.join(HERE, '../src/games/FireCrew/index.jsx'), 'utf8')
    const srcArt = readFileSync(path.join(HERE, '../src/games/FireCrew/art.js'), 'utf8')

    // the mic out-ranks the autopilot: seated, a shout still spends battery
    // and lights the sweep — radio is coaching a seated seat, not the wheel.
    const g = setSources(makeRun(77), ['cpu', 'cpu', 'cpu'])
    const b0 = g.crew[0].battery
    const res = applyRadio(g, parseRadio('victim on the left'))
    ok(res.ok && g.crew[0].battery === b0 - SWEEP_COST && !!g.sweep,
        'a shout steers a seated crew — the sweep lands while the autopilot drives')

    // V stays a coach key at the shell: toggled before any takeover read.
    ok(/if \(e\.code === 'KeyV'\) \{ e\.preventDefault\(\); voiceToggle\(\); return \}/.test(srcIdx),
        'V never counts as a takeover key (early return before the seat logic)')

    // FLARE ruling, decided once (#2029): B is NOT exempted — the seated B
    // releases AND flares the same press. Source order is the ruling: the
    // release line must run before keys land in keys1 below it.
    ok(/if \(watchingRef\.current && isTakeoverKey\(e\)\) release\(\)\s*\n\s*const maps = MAPS\(\)/.test(srcIdx),
        'FLARE is not exempted — seated B releases first, then flares (pinned ruling)')

    // the seat tells the watcher the mic is live (the hidden mode is visible)
    ok(srcIdx.includes('V RADIO — SHOUTS STILL STEER THE CREW'),
        'seated chrome names the live radio')
    ok((srcIdx.match(/\{watching && /g) || []).length >= 2,
        'the radio hint rides the watching flag — never always-on copy')

    // the crew picker says the truth about who seats
    ok(/WATCH \(Y OR PILL\) STEPS ASIDE/.test(srcIdx) && /PARTNERS STAY HUMAN/.test(srcIdx),
        'the picker names the HOSE seat as the watched seat and partners as staying human')

    // the losing-route tell: ember edges on a red-zone clock (or a lost life)
    // with people still inside — and only then.
    ok(/g\.lost \|\| \(left < 600 && g\.rescued \+ g\.lost < 6\)/.test(srcArt) && /rgba\(255,64,40,/.test(srcArt),
        'the screen edges take ember light on the losing route')
    const tell = (gg) => gg.lost > 0 || (CLOCK - gg.tick < 600 && gg.rescued + gg.lost < 6)
    let litAt = null
    {
        // #2178: seed 1 used to "lose" because a pillar column sealed the loft and
        // the autopilot froze 3 victims short — that was the bug, not the game.
        // The losing route is nobody showing up: empty seats, the clock runs out.
        const s = setSources(makeRun(1), ['human', 'human', 'human'])
        while (!s.done) { step(s, {}); if (litAt == null && !s.done && tell(s)) litAt = s.tick }
    }
    ok(litAt === 6601, 'an unmanned shift lights the tell at tick 6601 — 600 ticks before expiry', String(litAt))
    let cleanLit = 0
    for (const sd of [77, 15839]) {
        const s = setSources(makeRun(sd), ['cpu', 'cpu', 'cpu'])
        while (!s.done) { step(s, {}); if (!s.done && tell(s)) cleanLit++ }
    }
    ok(cleanLit === 0, 'winning seeds finish clear — the tell never lights on a clean shift')
}

console.log('loft-gate pillar fix — #2178 (nightly resume freeze)')
{
    const src = readFileSync(path.join(HERE, '../src/games/FireCrew/sim.js'), 'utf8')
    ok(/for \(const y of \[LOFT_Y1, LOFT_Y1 \+ 1\]\)/.test(src),
        'loftGateX walks BOTH sides of the loft line before offering a column')
    ok(/stepToward\(g, f\.x, f\.y, HYDRANT\.x, HYDRANT\.y, inLoft\(f\.y\)\)/.test(src),
        'the hoseman paths to the hydrant with its OWN floor (deck escape)')
    ok(/drive\(stepToward\(g, f\.x, f\.y, spot\.x, spot\.y, inLoft\(f\.y\)\)\)/.test(src),
        'the hoseman paths to ground fires with its OWN floor (deck escape)')
    // seed 1: victim column x=20 is a pillar line below the deck — the base
    // marched under it, the sealed deck froze the rescue, and the shift died at
    // 3/6 with fires out and crew standing still (watchcheck resume FAIL family).
    const g = runTo(1)
    ok(g.done && g.rescued === 6 && !g.lost, 'seed 1 (the pillar seed) finishes the shift 6/6',
        `rescued ${g.rescued}, lost ${g.lost}, tick ${g.tick}`)
    // the frozen signature is rescue-dead: hundreds of ticks with no victim
    // resolving while the shift is open. Sweep probes must never go silent.
    let dead = 0
    for (const sd of [1, 2, 3, 5, 7, 9, 77, 15839]) {
        const s = setSources(makeRun(sd), ['cpu', 'cpu', 'cpu'])
        let last = -1; let quiet = 0; let worst = 0; let n = 0
        while (!s.done && n++ < CLOCK + 10) {
            step(s, {})
            const r = s.rescued + s.lost
            if (r !== last) { last = r; quiet = 0 } else if (++quiet > worst) worst = quiet
        }
        if (worst > 1600) dead++
    }
    ok(dead === 0, 'no probed seed goes rescue-dead (>1600 ticks without a resolve)', `${dead} silent seeds`)
}

// --- #1712 S2: the model.js featurizer (dataset seat-senses) -----------------
{
    ok(N_FEAT === FEAT_NAMES.length && FEAT_NAMES.length === 67, 'model: 67 named features, N_FEAT agrees', `${FEAT_NAMES.length}`)
    const g = setSources(makeRun(96), ['human', 'cpu', 'cpu'])
    const f1 = featurize(g, 0, {})
    const f2 = featurize(g, 0, {})
    ok(f1.length === N_FEAT && f1.every((v) => Number.isFinite(v)) && f1.join() === f2.join(),
        'model: featurize is finite and pure — the same state yields the same vector', '')
    // honest zero at seed-birth: nothing found, no sweep, no cmd
    const vIdx = FEAT_NAMES.indexOf('v1')
    const sIdx = FEAT_NAMES.indexOf('sweepW')
    const dIdx = FEAT_NAMES.indexOf('radioDeny')
    ok(g.victims.every((v) => v.state === 'hidden') && f1.slice(vIdx, vIdx + 8).every((x) => x === 0)
        && f1.slice(sIdx, sIdx + 7).every((x) => x === 0) && f1[dIdx] === 0 && f1[dIdx + 1] === 0,
        'model: seed-birth reads honest zeros (no victims in the light, radio silent, no refusal)', '')
    // a spot call lights the radio lane AND the shared fire reading survives
    applyRadio(g, { kind: 'spot', side: 'west' })
    const f3 = featurize(g, 0, {})
    ok(f3[sIdx] === 1 && f3[sIdx + 6] > 0, 'model: an applied sweep call lights its one-hot + countdown lane', `${f3.slice(sIdx, sIdx + 7).join('')}`)
    // #2985: a FAILED shout lights the refusal lane (+ its countdown) — the
    // seat must see it shouted and got nothing.
    g.crew[0].battery = 5
    const deadRes = applyRadio(g, { kind: 'spot', side: 'east' })
    const f3d = featurize(g, 0, {})
    ok(!deadRes.ok && f3d[dIdx] === 1 && f3d[dIdx + 1] > 0,
        'model: a refused spot call lights radioDeny + its countdown lane', `${f3d.slice(dIdx, dIdx + 2).join(',')}`)
    // the split survives the featurizer: the loft law finds loft victims for
    // the LADDER seat (the window), while the hose's own view keeps them dark
    // — a dark found victim named in a v-lane would be the silent-teacher leak.
    const gl = setSources(makeRun(96), ['human', 'cpu', 'cpu'])
    gl.ladder = 1
    for (let t = 0; t < 6; t++) step(gl, {})
    const fAfter = featurize(gl, 0, {})
    const darkFound = gl.victims.filter((v) => v.state === 'found' && lightAt(gl, v.x, v.y, 1) <= 0.5)
    const noLeak = darkFound.every((v) => {
        for (let i = 0; i < 2; i++) {
            if (fAfter[vIdx + i * 4] !== 1) continue
            const vx = Math.round(gl.crew[0].x + fAfter[vIdx + i * 4 + 1] * (W - 1))
            const vy = Math.round(gl.crew[0].y + fAfter[vIdx + i * 4 + 2] * (H - 1))
            if (vx === v.x && vy === v.y) return false
        }
        return true
    })
    ok(darkFound.length > 0 && noLeak, 'model: the loft-found victim stays dark to the hose — no unseen victim is named in the v-lanes (the lightAt law IS the split)', `darkFound=${darkFound.length}`)
}

console.log('#2989 — the tank speaks (never-dry polish)')
{
    // The pressure arc (#1411) shrinks the stream 4→3→2→1 as the tank drains,
    // and an empty seat cannot spray — but the human hose only ever heard its
    // own spray stop. tankAlarm is the arc's voice (pure, rng-free, windVoice
    // pattern); step() names each downward crossing for the hand on the pump;
    // art.js blinks the bar. One law, seen and heard before the stream fails.

    // --- the pure voice ---
    ok(tankAlarm(TANK_LOW + 0.01) === null && tankAlarm(100) === null,
        'a line with muscle is silence — the alarm never nags a full tank')
    ok(tankAlarm(TANK_LOW).kind === 'low',
        'the threshold itself speaks (range already dropped to 3 at TANK_LOW)')
    ok(tankAlarm(0).kind === 'dry' && tankAlarm(-5).kind === 'dry',
        'at zero and below the dry valve clunks')
    let mono = true
    for (let l = TANK_LOW; l > 1; l--) {
        const a = tankAlarm(l); const b = tankAlarm(l - 1)
        if (!(b.f0 >= a.f0 && b.f1 >= a.f1 && b.vol >= a.vol)) mono = false
    }
    ok(mono, 'the caution climbs with the drain — pitch and weight rise as the tank empties')
    ok(tankAlarm(0).f1 < tankAlarm(0).f0 && tankAlarm(1).vol < tankAlarm(0).vol,
        'the dry clunk falls and weighs more than any low caution')
    ok(JSON.stringify(tankAlarm(12)) === JSON.stringify(tankAlarm(12))
        && tankAlarm(NaN) === null && tankAlarm(undefined) === null,
        'rng-free and honest about nonsense — the same level is always the same voice')

    // --- the sim names crossings for the hand on the pump ---
    const hg = setSources(makeRun(7), ['human', 'cpu', 'cpu'])
    hg.crew[0].tank = 20; hg.tankStage = 0
    step(hg, {})
    ok(hg.tankStage === 1 && /TANK LOW/.test(hg.message) && hg.messageT > 100,
        'a human seat crossing LOW is named once, with the cure in the name (refill at the hydrant)')
    const dg = setSources(makeRun(7), ['human', 'cpu', 'cpu'])
    dg.crew[0].tank = 0; dg.tankStage = 0
    step(dg, {})
    ok(dg.tankStage === 2 && /TANK EMPTY/.test(dg.message),
        'crossing EMPTY is named too — NO REACH says what the arc took')
    const cg = setSources(makeRun(7), ['cpu', 'cpu', 'cpu'])
    cg.crew[0].tank = 20; cg.tankStage = 0
    step(cg, {})
    ok(cg.tankStage === 1 && !/TANK/.test(cg.message),
        'a cpu seat tracks its stage silently — the autopilot refills and needs no shout')
    const rg = setSources(makeRun(7), ['human', 'cpu', 'cpu'])
    rg.crew[0].tank = 5; step(rg, {})
    const msgAfterLow = rg.message
    rg.crew[0].tank = 100; step(rg, {})
    ok(rg.tankStage === 0 && rg.message === msgAfterLow,
        'the refill is silent — the hydrant is never nagged')
    rg.crew[0].tank = 12; step(rg, {})
    ok(rg.tankStage === 1 && /TANK LOW/.test(rg.message) && rg.messageT > 100,
        'falling again names again — every crossing is spoken once, not once per run')
    ok(/hoseStage > g\.tankStage && g\.sources\[0\] === 'human'/.test(
        readFileSync(path.join(HERE, '../src/games/FireCrew/sim.js'), 'utf8')),
        'src pin: crossings stamp only for the human seat 1 — the seat whose hand owns the pump')

    // --- the shell routes through the sim voice, never its own numbers ---
    const jsx = readFileSync(path.join(HERE, '../src/games/FireCrew/index.jsx'), 'utf8')
    ok(/const tv = tankAlarm\(g\.crew\[0\]\.tank\)/.test(jsx) && /sfx\.tankLow\(tv\)/.test(jsx),
        'src pin: the LOW chirp plays the tankAlarm spec, not shell numbers')
    ok(/p\.tank > TANK_LOW && g\.crew\[0\]\.tank <= TANK_LOW && g\.crew\[0\]\.tank > 0/.test(jsx)
        && /p\.tank > 0 && g\.crew\[0\]\.tank <= 0/.test(jsx),
        'src pin: the shell fires on arc thresholds (TANK_LOW / zero), never invented levels')
    ok(/sfx\.tankDry\(tankAlarm\(0\)\)/.test(jsx),
        'src pin: the dry clunk (crossing and held-dry) is the sim voice at zero')
    ok(/!watchingRef\.current && p\.tank > TANK_LOW/.test(jsx),
        'src pin: a seated WATCH hears nothing — the alarm belongs to the hand on the pump')

    // --- the HUD bar blinks the arc (recording-ctx, #1440 pattern) ---
    const recHud = () => {
        const ops = []
        return {
            ops,
            fillStyle: '#000', strokeStyle: '#000', lineWidth: 1, globalAlpha: 1, font: '',
            fillRect(x, y, w, h) { ops.push({ style: this.fillStyle, x, y, w, h }) },
            strokeRect() {}, beginPath() {}, moveTo() {}, lineTo() {}, stroke() {},
            fillText() {}, measureText() { return { width: 0 } },
            createLinearGradient() { return { addColorStop() {} } },
        }
    }
    const hudG = (tank, tick) => {
        const g = makeRun(7)
        g.crew[0].tank = tank
        g.tick = tick
        return g
    }
    const bar = (tank, tick) => {
        const r = recHud(); drawHud(r, hudG(tank, tick), CLOCK)
        const at = r.ops.filter((o) => o.x === 6 && o.y === VH - 10)
        return at[at.length - 1] // the tray sits here too — the fill is the last op at the spot
    }
    ok(bar(80, 0).style === '#39d7ff' && bar(80, 10).style === '#39d7ff',
        'a healthy tank keeps the calm cyan — no blink, no drama')
    ok(bar(80, 0).w === (60 * 80) / 100, 'a full bar still shows how much water rides (old law untouched)')
    ok(bar(20, 0).style === '#ff8a5a' && bar(20, 10).style === '#ffd24a',
        'under TANK_LOW the bar blinks amber/ember — the drain is visible in the periphery')
    ok(bar(20, 0).w === (60 * 20) / 100, 'the blinking bar still measures (teaches amount, does not hide it)')
    ok(bar(0, 0).style === '#7a1d1d' && bar(0, 10).style === '#ff3b30' && bar(0, 0).w === 2,
        'dry, the empty bar keeps a red stub — invisible-zero becomes the loudest thing on the gauge')
    ok(/g\.crew\[0\]\.tank <= TANK_LOW/.test(readFileSync(path.join(HERE, '../src/games/FireCrew/art.js'), 'utf8')),
        'src pin: art blinks at the arc threshold itself — one number, drawn once')
}

console.log('#2994 — voices in the smoke (never-dry polish)')
{
    // FIRE CREW's law is the information split — lightAt decides what each seat
    // sees — but the lost were silent: a hidden victim was only ever found where
    // a light touched it. helpCry/cryAt are the mirror law (#1744/#2989 voice
    // pattern): sound is omni-directional and short. A still-hidden victim cries
    // across its own floor up to CRY_RANGE tiles; step() names a new voice once
    // per victim for human seats; cpu seats and a seated WATCH stay silent.
    // Pure and rng-free — stateHash, replays and the autopilot are untouched.

    // --- the pure voice ---
    ok(CRY_RANGE === 5 && CRY_BEATS === 30,
        'one carried call is five tiles, one syllable pair per half-second — omni-directional, short, unlike the 6-tile light cone')
    ok(helpCry(CRY_RANGE + 1) === null && helpCry(NaN) === null && helpCry(undefined) === null,
        'beyond the reach and nonsense are silence — the cry never telegraphs across the house')
    ok(helpCry(CRY_RANGE) !== null && helpCry(0) !== null,
        'the edge of the carry still hears, and a voice right there reaches the ear')
    let cMono = true
    for (let d = CRY_RANGE; d > 0; d--) {
        const a = helpCry(d); const b = helpCry(d - 1)
        if (!(b.f0 >= a.f0 && b.f1 >= a.f1 && b.vol >= a.vol)) cMono = false
    }
    ok(cMono, 'the wail climbs as it nears — pitch and weight rise tile by tile, so closeness reads by ear')
    ok(helpCry(0).vol < 0.09 && helpCry(CRY_RANGE).vol > 0,
        'even the nearest wail yields to the alarm mix — ducked like the tails ride under the jingles')
    ok(JSON.stringify(helpCry(3)) === JSON.stringify(helpCry(3)),
        'rng-free — the same distance is always the same cry')

    // --- the geometry law: hidden voices only, across one floor ---
    const cg = setSources(makeRun(7), ['human', 'cpu', 'cpu'])
    // #11953: the cascade is alive now, so the cry lab controls its own world
    // the way the smoke lab does — quench the alarm's fire (a live front
    // blocks the lab's walk) and park every other hidden voice out of earshot
    // (the shifted seed can seat one inside the band and answer for the
    // moved victim). The geometry measured here is the cry's, not the alarm's.
    for (const c of cg.cell) if (c) { c.burning = false; c.heat = 0; c.out = true }
    let drive = 0
    while (cg.crew[0].y > 12 && drive++ < 200) step(cg, { up: true })
    for (const v of cg.victims) {
        if (v.state !== 'hidden') continue
        if (inLoft(v.y) !== inLoft(cg.crew[0].y)) continue
        if (Math.abs(v.x - cg.crew[0].x) + Math.abs(v.y - cg.crew[0].y) <= CRY_RANGE) { v.x = 1; v.y = 14 }
    }
    const darkInReach = []
    for (let y = 5; y <= 14; y++) {
        for (let x = 1; x <= W - 2; x++) {
            const c = cg.cell[y * W + x]
            if (c && (c.burning || c.heat > 55)) continue
            if (lightAt(cg, x, y, 0) > 0.5) continue
            const dd = Math.abs(x - cg.crew[0].x) + Math.abs(y - cg.crew[0].y)
            if (dd <= CRY_RANGE) darkInReach.push({ x, y, dd })
        }
    }
    ok(darkInReach.length > 0,
        'the audible band is real geometry — cells inside earshot that the light law denies (the sense has a job)')
    darkInReach.sort((a, b) => b.dd - a.dd)
    const pick = darkInReach[0]
    const lostV = cg.victims.find((v) => v.state === 'hidden' && v.y > 4)
    lostV.x = pick.x; lostV.y = pick.y
    ok(cryAt(cg, 1) && cryAt(cg, 1).dist === pick.dd,
        'the nearest hidden voice measures in carried tiles — heard though no light has reached it', `dd=${pick.dd}`)
    let hiddenOnly = true
    for (const st of ['found', 'carried', 'rescued', 'lost']) {
        lostV.state = st
        if (cryAt(cg, 1) !== null) hiddenOnly = false
    }
    lostV.state = 'hidden'
    ok(hiddenOnly && cryAt(cg, 1) !== null,
        'only the still-lost cry — found, carried, saved and gone are silent (the channel locates the missing)')
    // nearest of several voices wins (cryAt is per-seat; other seats' lamps
    // never leak into a seat's own earshot)
    const other = cg.victims.find((v) => v !== lostV && v.state === 'hidden' && v.y > 4)
    other.x = cg.crew[0].x; other.y = cg.crew[0].y - 3
    ok(cryAt(cg, 1).dist === 3,
        'two voices carry, the nearer answers — one seat hears the closest, not the sum')
    // the decking law: no voice crosses the loft line
    const deckF = cg.crew[0]
    const keepY = deckF.y; const keepFy = deckF.fy
    deckF.y = LOFT_Y1 - 1; deckF.fy = deckF.y
    other.y = LOFT_Y1 + 1 // same column, two tiles below the deck: near, but a floor down
    ok(cryAt(cg, 1) === null,
        'a voice under the decking is not the deck\u2019s to hear — sound does not cheat the loft line (mirror of the water law)')
    other.y = LOFT_Y1 // now on the same deck, one tile away
    ok(cryAt(cg, 1) && cryAt(cg, 1).dist === 1,
        'a voice on the same deck carries as plain distance')
    deckF.y = keepY; deckF.fy = keepFy; other.y = keepY - 3 // restore the stand
    // pure read: the sense never forks the world
    const preHash = stateHash(cg)
    cryAt(cg, 1); cryAt(cg, 2); cryAt(cg, 3)
    ok(stateHash(cg) === preHash,
        'listening is free — cryAt touches nothing the hash can see (a sense, like battery and sweep)')

    // --- step() names a new voice once per lost, for the hand on it ---
    const ng = setSources(makeRun(7), ['human', 'cpu', 'cpu'])
    // #11953: same lab control as the geometry lab above — a live cascade and
    // a seeded voice inside earshot would answer for the moved victim here too
    for (const c of ng.cell) if (c) { c.burning = false; c.heat = 0; c.out = true }
    let nd = 0
    while (ng.crew[0].y > 12 && nd++ < 200) step(ng, { up: true })
    for (const v of ng.victims) {
        if (v.state !== 'hidden') continue
        if (inLoft(v.y) !== inLoft(ng.crew[0].y)) continue
        if (Math.abs(v.x - ng.crew[0].x) + Math.abs(v.y - ng.crew[0].y) <= CRY_RANGE) { v.x = 1; v.y = 14 }
    }
    const nDark = []
    for (let y = 5; y <= 14; y++) {
        for (let x = 1; x <= W - 2; x++) {
            const c = ng.cell[y * W + x]
            if (c && (c.burning || c.heat > 55)) continue
            if (lightAt(ng, x, y, 0) > 0.5) continue
            if (Math.abs(x - ng.crew[1].x) + Math.abs(y - ng.crew[1].y) <= 4) continue
            const dd = Math.abs(x - ng.crew[0].x) + Math.abs(y - ng.crew[0].y)
            if (dd <= CRY_RANGE) nDark.push({ x, y, dd })
        }
    }
    const np = nDark.sort((a, b) => b.dd - a.dd)[0]
    const nv = ng.victims.find((v) => v.state === 'hidden' && v.y > 4)
    nv.x = np.x; nv.y = np.y
    step(ng, { up: true })
    ok(/SOMEONE'S IN THERE - LISTEN/.test(ng.message) && ng.messageT > 100 && nv.cried === true,
        'a human seat arriving within one carried call names the voice once, with the instruction in the name')
    ng.message = ''; ng.messageT = 0
    step(ng, { up: true }); step(ng, { up: true })
    ok(ng.message === '' && ng.messageT === 0,
        'one naming per victim — the repeated locating cry is audio cadence, not message spam')
    const qg = setSources(makeRun(7), ['cpu', 'cpu', 'cpu'])
    const qv = qg.victims.find((v) => v.state === 'hidden' && v.y > 4)
    qg.crew[0].x = 12; qg.crew[0].y = 9; qg.crew[0].fx = 12; qg.crew[0].fy = 9
    qv.x = 16; qv.y = 9
    step(qg, {})
    ok(!/SOMEONE/.test(qg.message) && qv.cried === false,
        'cpu seats mind their own business — voices among machines name nothing and spend nothing')
    qg.sources[0] = 'human'
    step(qg, {})
    ok(/SOMEONE'S IN THERE - LISTEN/.test(qg.message) && qv.cried === true,
        'the same arrival under a human hand names it — cpu silence never spent the naming')

    // --- the hash and the autopilot never felt it ---
    const h1 = makeRun(9); const h2 = makeRun(9)
    for (const v of h1.victims) v.cried = true
    ok(stateHash(h1) === stateHash(h2),
        'the cry\u2019s memory is hash-invisible — replay-verify stays byte-exact (like battery and sweep)')
    const r1 = makeRun(4); const r2 = makeRun(4)
    for (let i = 0; i < 300; i++) {
        step(r1, { up: i % 7 === 0, right: i % 5 === 0 })
        step(r2, { up: i % 7 === 0, right: i % 5 === 0 })
    }
    ok(stateHash(r1) === stateHash(r2),
        'seeded replay byte-equal across 300 ticks with the cry law live — the autopilot drives untouched')

    // --- the shell routes through the sim law, never its own numbers ---
    const fcJsx = readFileSync(path.join(HERE, '../src/games/FireCrew/index.jsx'), 'utf8')
    ok(/cryAt\(g, s\)/.test(fcJsx) && /sfx\.cry\(cv\)/.test(fcJsx),
        'src pin: the shell listens through cryAt and fires through sfx.cry — no invented geometry upstairs')
    ok(/helpCry\(nearestCry\.dist\)/.test(fcJsx),
        'src pin: the wail plays the helpCry spec — pitch and weight come from the sim')
    ok(/g\.sources\[s - 1\] !== 'human'/.test(fcJsx),
        'src pin: cpu seats and a seated WATCH listen to nothing (#2989 law: hands off, ears off)')
    ok(/g\.tick \+ CRY_BEATS/.test(fcJsx),
        'src pin: the cadence rides the sim constant, not a shell timer')
    const fcSim = readFileSync(path.join(HERE, '../src/games/FireCrew/sim.js'), 'utf8')
    ok(/if \(v\.state !== 'hidden'\) continue/.test(fcSim) && /if \(inLoft\(v\.y\) !== floor\) continue/.test(fcSim),
        'src pin: cryAt filters to hidden voices on one floor — the law lives in sim.js, where the splits live')
    ok(/if \(g\.sources\[s - 1\] !== 'human'\) continue/.test(fcSim.slice(fcSim.indexOf('export function step(g'))),
        'src pin: step\u2019s naming loop skips non-human seats inside the sim — the stamp belongs to hands-on seats')

    // --- #7001: the down-time law — three knocks drag a seat out for FOUR seconds ---
    // The dispatch card ("three knocks drag a firefighter out for four seconds")
    // and the README ("for 4 s") both promise four seconds; the sim's downT
    // constant is the one that executes it. This pin walks the real damage path
    // — a human seat-1 standing on burning loft decking, its push rounding back
    // onto the same tile, so the fire branch runs under its own feet — and
    // counts the ticks of the drag, so the constant cannot drift from the cards
    // again.
    {
        const g = setSources(makeRun(7), ['human', 'cpu', 'cpu'])
        const f = g.crew[0]
        f.x = 5; f.y = LOFT_Y1; f.fx = 5; f.fy = LOFT_Y1 // loft decking: every loft cell carries a fire cell
        const ci = f.y * W + f.x
        ok(g.tile[ci] === FUEL && g.cell[ci] && g.cell[ci].burning === false,
            'pin setup: seat 1 stands on loft decking with an unlit fire cell')
        g.cell[ci].burning = true
        // Stack the three knocks through the real branch (the invuln window is
        // not the law under test — the 3-knock count and the drag length are).
        for (let knock = 0; knock < 3; knock++) {
            f.invulnT = 0
            step(g, { down: true })
        }
        ok(f.downT === 240 && f.knocks === 0 && f.x === ENGINE.x && f.y === ENGINE.y + 1,
            'three knocks drag the seat to the engine for 240 ticks — four seconds at the 60 Hz shell, as both cards promise')
        for (let i = 0; i < 239; i++) step(g, {})
        ok(f.downT === 1, 'still down at tick +239 — the drag is not a tap')
        step(g, {})
        ok(f.downT === 0, 'back on their feet at tick +240 — the sim finally agrees with the card')
    }

    // --- #13514: the mid-run tell — the pips count what the third knock does ---
    // The rule was pinned (#7001) but silent: mid-run the player saw a 0.33 s
    // blink and heard a thud, and the three-knock law lived only on the card.
    // This gate pins the tell to the knock counter: the crossing names itself
    // at the second knock through the real damage path, every knock path drags
    // at three, and the HUD pips draw the same number the sim counts.
    {
        const recTell = () => {
            const ops = []
            return {
                ops,
                fillStyle: '#000', strokeStyle: '#000', lineWidth: 1, globalAlpha: 1, font: '',
                fillRect(x, y, w, h) { ops.push({ style: this.fillStyle, x, y, w, h }) },
                strokeRect() {}, beginPath() {}, moveTo() {}, lineTo() {}, stroke() {},
                fillText() {}, measureText() { return { width: 0 } },
                createLinearGradient() { return { addColorStop() {} } },
            }
        }
        // the fire path: seat 1 on burning loft decking — the #7001 walk
        const g = setSources(makeRun(7), ['human', 'cpu', 'cpu'])
        const f = g.crew[0]
        f.x = 5; f.y = LOFT_Y1; f.fx = 5; f.fy = LOFT_Y1
        const ci = f.y * W + f.x
        g.cell[ci].burning = true
        f.invulnT = 0; step(g, { down: true })
        ok(f.knocks === 1 && !/ONE HIT LEFT/.test(g.message),
            'the first knock is silent — the tell starts at the second, when the drag is one hit away')
        f.invulnT = 0; step(g, { down: true })
        ok(f.knocks === 2 && /ONE HIT LEFT/.test(g.message) && g.messageT > 100,
            'the second knock is named — ONE HIT LEFT on the card, the tank alarm\'s own crossing pattern (#2989)')
        f.invulnT = 0; step(g, { down: true })
        ok(f.downT === 240 && f.knocks === 0 && /CREW DOWN - SEAT 1 DRAGGED OUT/.test(g.message),
            'the third knock is the drag — the card names it, so the pips never have to show three')

        // the hole path: the README's promise is unconditional — the floor
        // opening underfoot counts the same, and drags at three. moveCrew only
        // runs its damage branches while the seat pushes (the #7001 walk), so
        // the seat stands on loft decking at the loft's bottom row and steps
        // down: the loft edge rounds the push back onto the same tile, the one
        // the fire has eaten — the hole branch runs under its own feet.
        const h = setSources(makeRun(7), ['human', 'cpu', 'cpu'])
        const hf = h.crew[0]
        let hi = -1
        for (let i = 0; i < h.tile.length; i++) {
            if (h.tile[i] === FUEL && h.cell[i] && !h.cell[i].burning && !h.cell[i].gone
                && Math.floor(i / W) === LOFT_Y1) { hi = i; break }
        }
        ok(hi >= 0, 'tell setup: an unlit fuel tile exists on the loft\'s bottom row — the hole path has a floor to open')
        const holeKnock = () => {
            hf.x = hi % W; hf.y = Math.floor(hi / W); hf.fx = hf.x; hf.fy = hf.y
            h.cell[hi].gone = true
            step(h, { down: true })
        }
        holeKnock()
        ok(hf.knocks === 1 && hf.x === ENGINE.x && hf.y === ENGINE.y + 1,
            'a hole underfoot counts — the fall is a knock, and it lands the seat at the engine')
        holeKnock()
        ok(hf.knocks === 2 && /ONE HIT LEFT/.test(h.message),
            'the hole\'s second knock names the crossing too — the tell follows the count, not the path')
        holeKnock()
        ok(hf.downT === 240 && hf.knocks === 0,
            'three hole-falls drag the seat out — the law does not depend on which door delivered it')

        // the pips: three slots by the WATER label, lit count = crew[0].knocks
        const pips = (knocks, tick) => {
            const p = makeRun(7)
            p.crew[0].knocks = knocks
            p.tick = tick
            const r = recTell()
            drawHud(r, p, CLOCK)
            return r.ops.filter((o) => o.y === VH - 17 && o.h === 4 && o.x >= 38 && o.x <= 52)
        }
        ok(pips(0, 0).length === 3 && pips(0, 0).every((o) => o.style === '#20242e'),
            'three dark slots ride the strip at zero knocks — the counter is visible before the first hit')
        ok(pips(1, 0).filter((o) => o.style === '#ffd24a').length === 1,
            'one knock: the first slot lit amber, the rest dark — the count reads at a glance')
        const twoA = pips(2, 0)
        const twoB = pips(2, 10)
        ok(twoA.filter((o) => o.style === '#ffd24a').length === 1
            && twoA[1].style === '#ff8a5a' && twoB[1].style === '#ff3b30'
            && twoA[2].style === '#20242e',
            'two knocks: the second slot blinks ember↔red on the tank bar\'s cadence — one hit left, visibly — and the third slot stays dark: the pips count DOWN to the drag')
        ok(twoA.every((o) => o.x === 38 || o.x === 45 || o.x === 52),
            'the pips sit between the WATER and LIGHT labels — beside the bar they count for')

        // src pins: one law in one place, one seat on the strip
        const fcSim = readFileSync(path.join(HERE, '../src/games/FireCrew/sim.js'), 'utf8')
        const fcArt = readFileSync(path.join(HERE, '../src/games/FireCrew/art.js'), 'utf8')
        ok((fcSim.match(/f\.knocks\+\+/g) || []).length === 1,
            'src pin: one place counts a knock — the law lives in knockHit, not in three branches')
        ok(/knockHit\(g, rf\)/.test(fcSim),
            'src pin: the slipping ladder\'s fall routes through the same law')
        ok(/g\.crew\[0\]\.knocks/.test(fcArt),
            'src pin: the pips count the seat the HUD speaks for — crew[0], the tank bar\'s own seat')
    }

    // --- README doctrine: the decided marker, honestly shaped ---
    const fcReadme = readFileSync(path.join(HERE, '../src/games/FireCrew/README.md'), 'utf8')
    ok(/- \*\*DISCLAIMER\*\* —/.test(fcReadme),
        'the #1712 prod-line bullet carries the exact doctrine marker — **DISCLAIMER** is the shape parseGaps declines (#2488)')
    ok(parseGaps(fcReadme).length === 0,
        'FireCrew\u2019s honest gaps score nothing on the shelf — decided or closed; the never-dry kick stops landing here')
}

console.log(`\n${passes} passed, ${fails} failed`)
process.exit(fails ? 1 : 0)
