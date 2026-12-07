// throwaway sweep v2 — map sampled rise + outcome for the WP_AIR family
// gates 7..10 × aim 4.30..5.00 × steer-kill K ∈ {0,3,6,99(all leg-2 approach)}
import { makeGame, step, stateOf } from '../src/games/GrindCity/sim.js'
import { botPad, makeBot, WP_AIR } from '../src/games/GrindCity/probeplanner.js'

const drive = (seed, { gate, aim, kill }) => {
    globalThis.PG10 = 9
    globalThis.PG = gate
    globalThis.PKILL = kill
    WP_AIR[0].x = aim
    const s = makeGame(seed, 'run'); s.phase = 'play'
    const bot = makeBot(12)
    let t = 0, bail = false, rise = 0, vyAt = 0
    while (t < 7200 && !s.done) {
        const p = botPad(stateOf(s), bot)
        const bf = { air: s.air, launchY: s.launchY, airTop: s.airTop }
        if (p.a && !s.air && !s.grinding && !s.manual && vyAt === 0) vyAt = s.vy
        step(s, p)
        for (const e of s.events.splice(0, s.events.length)) {
            if (e === 'bail' || e.startsWith('bail:')) bail = true
        }
        if (!bf.air && s.air) rise = Math.max(rise, 0)
        if (bf.air && !s.air) rise = Math.max(rise, Math.round((bf.airTop - bf.launchY) * 100) / 100)
        t++
    }
    return { win: !!s.won, bail, rise, score: s.score, t, vy: Math.round(vyAt * 100) / 100 }
}

const rows = []
for (const gate of [7, 8, 9, 10]) {
    for (let aim = 4.3; aim <= 5.001; aim = Math.round((aim + 0.05) * 100) / 100) {
        for (const kill of [0, 3, 6, 99]) {
            const r = drive(7, { gate, aim, kill })
            if (r.rise >= 1.25) rows.push(`gate=${gate} aim=${aim.toFixed(2)} kill=${kill} vy=${r.vy} rise=${r.rise} win=${r.win} bail=${r.bail} score=${r.score} t=${r.t}`)
        }
    }
}
console.log(rows.join('\n'))
console.log('rows:', rows.length)
