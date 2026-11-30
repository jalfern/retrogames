// throwaway probe for slice 27 — chain state at the SPOT payout
import { makeGame, step, stateOf } from '../src/games/GrindCity/sim.js'
import { parkHeight } from '../src/games/GrindCity/park.js'
import { RAILS } from '../src/games/GrindCity/park.js'

const IN = (a) => ({ left: false, right: false, up: false, down: false, a, b: false })

// canonical sentence drive (mirrors grindcheck spotDrive)
const spotDrive = (seed, opt = {}) => {
    const o = { manual: true, flip: false, waitBank: false, rearm: false, spell: false, stance: false, x: 15.6 }
    Object.assign(o, opt)
    const s = makeGame(seed, 'run'); s.phase = 'play'
    s.x = o.x; s.z = -10; s.y = parkHeight(o.x, -10); s.heading = Math.PI / 2; s.speed = 5
    if (o.spell) s.specialT = 3
    if (o.stance) s.sw = true
    let phase = 'roll', held = 0, grindTicks = 0, bail = false, railId = null
    const evs = []
    let paid = 0, delta = null, chainAt = null, multAt = null
    for (let t = 0; t < 1400 && !s.done; t++) {
        let a = false
        if (phase === 'roll') { if (s.z >= -2.45) { phase = 'pop'; held = 0 } }
        else if (phase === 'pop') { a = true; if (++held >= 4) phase = o.flip ? 'flip' : 'fly' }
        else if (phase === 'flip') { a = true; if (held++ >= 8) phase = 'fly' }
        else if (phase === 'fly') { if (s.grind) { phase = 'ride'; railId = RAILS[s.grind.ri].id } else if (!s.air) phase = 'missed' }
        else if (phase === 'ride') { grindTicks++; if (!s.grind) phase = 'drop' }
        else if (phase === 'drop') { if (!s.air) { phase = o.waitBank ? 'bankwait' : 'manual'; held = 0 } }
        else if (phase === 'bankwait') { if (evs.some((e) => e.startsWith('bank:'))) { phase = 'manual'; held = 0 } }
        else if (phase === 'manual') { a = true; if (++held >= 8) { phase = 'rel'; held = 0 } }
        else if (phase === 'rel') { if (++held >= 2) phase = 'done' }
        if (phase === 'done') break
        s.events.splice(0)
        const scoreBefore = s.score
        step(s, IN(a), 1 / 60)
        for (const e of s.events) {
            evs.push(e)
            if (e === 'spot:line') { paid++; delta = s.score - scoreBefore; chainAt = [...s.chain]; multAt = Math.min(s.chain.length + 1, 10) }
        }
        if (s.phase === 'tumble') bail = true
    }
    const j = stateOf(s)
    return { paid, delta, grindTicks, bail, railId, evs, chainAt, multAt, done: j.spotDone, score: s.score }
}

for (const sd of [5, 7, 11, 23, 42]) {
    const r = spotDrive(sd)
    console.log(`seed ${sd}: paid=${r.paid} delta=${r.delta} chain@pay=${JSON.stringify(r.chainAt)} rail=${r.railId} grindTicks=${r.grindTicks} bail=${r.bail} score=${r.score}`)
}

// deeper version: longer manual (chainClean tricks?) + re-press a second grab before manual?
// just check mult ceiling with an extra flip before landing:
for (const sd of [5, 7]) {
    const r = spotDrive(sd, { flip: true })
    console.log(`flip seed ${sd}: paid=${r.paid} delta=${r.delta} chain@pay=${JSON.stringify(r.chainAt)} bail=${r.bail}`)
}

// UNIQUE_MULT_CAP value
import { SPOT_LINE_PTS } from '../src/games/GrindCity/sim.js'
console.log('UNIQUE_MULT_CAP =', 'SPOT_LINE_PTS =', SPOT_LINE_PTS)
